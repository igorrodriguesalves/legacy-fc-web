// Tela "Memória" (js/ui/screens/legacy.js) sem navegador: uma página de mentira, pequena, só com o que a tela usa.
// Pega o que quebraria a folha num save qualquer (campo que falta, texto com "undefined"), a ordem das páginas do caderno,
// o rito de guardar, aposentar e entregar a 10, e as regras do momento da página nova. Leiaute e desenho ficam com tools/shot.py.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';

// ---------- página de mentira ----------
const camel = (k) => k.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
class FakeNode {
  parentNode = null;
  get isConnected() { let n = this; while (n.parentNode) n = n.parentNode; return n === globalThis.document; }
  remove() { const p = this.parentNode; if (p && p.childNodes) { const i = p.childNodes.indexOf(this); if (i >= 0) p.childNodes.splice(i, 1); } this.parentNode = null; }
}
class FakeText extends FakeNode {
  constructor(text) { super(); this.data = String(text); }
  get textContent() { return this.data; }
}
class FakeElement extends FakeNode {
  constructor(tag) {
    super();
    this.localName = String(tag).toLowerCase(); this.tagName = this.localName.toUpperCase();
    this.childNodes = []; this.attributes = new Map(); this.dataset = new Proxy({}, { set: (t, k, v) => { t[k] = String(v); return true; } }); this.listeners = new Map(); this.hidden = false; this.disabled = false; this.scrollTop = 0; this.html = '';
    const props = new Map(), self = this;
    this.style = new Proxy({ setProperty: (k, v) => props.set(k, String(v)), getPropertyValue: (k) => props.get(k) ?? '', removeProperty: (k) => props.delete(k) }, { set: (t, k, v) => { props.set(k, String(v)); return true; }, get: (t, k) => (k in t ? t[k] : props.get(k) ?? '') });
    const list = () => (self.attributes.get('class') ?? '').split(/\s+/).filter(Boolean), put = (l) => self.attributes.set('class', l.join(' '));
    this.classList = { contains: (c) => list().includes(c), add: (...c) => put([...new Set([...list(), ...c])]), remove: (...c) => put(list().filter((x) => !c.includes(x))), toggle: (c, on = !list().includes(c)) => { put(on ? [...new Set([...list(), c])] : list().filter((x) => x !== c)); return on; } };
  }
  get children() { return this.childNodes.filter((n) => n instanceof FakeElement); }
  get firstChild() { return this.childNodes[0] ?? null; }
  get className() { return this.attributes.get('class') ?? ''; }
  set className(v) { this.attributes.set('class', String(v)); }
  get id() { return this.attributes.get('id') ?? ''; }
  set id(v) { this.attributes.set('id', String(v)); }
  setAttribute(k, v) { if (k.startsWith('data-')) this.dataset[camel(k.slice(5))] = String(v); else if (k === 'hidden' || k === 'disabled') this[k] = true; else this.attributes.set(k, String(v)); }
  getAttribute(k) { if (k.startsWith('data-')) return this.dataset[camel(k.slice(5))] ?? null; if (k === 'hidden' || k === 'disabled') return this[k] ? '' : null; return this.attributes.get(k) ?? null; }
  hasAttribute(k) { return this.getAttribute(k) !== null; }
  removeAttribute(k) { if (k.startsWith('data-')) delete this.dataset[camel(k.slice(5))]; else if (k === 'hidden' || k === 'disabled') this[k] = false; else this.attributes.delete(k); }
  adopt(n) { const node = n instanceof FakeNode ? n : new FakeText(n); node.remove(); node.parentNode = this; return node; }
  append(...nodes) { for (const n of nodes) this.childNodes.push(this.adopt(n)); }
  appendChild(n) { this.append(n); return n; }
  insertBefore(n, ref) { const node = this.adopt(n), i = ref ? this.childNodes.indexOf(ref) : -1; if (i < 0) this.childNodes.push(node); else this.childNodes.splice(i, 0, node); return node; }
  before(...nodes) { for (const n of nodes) this.parentNode.insertBefore(n, this); }
  replaceChildren(...nodes) { for (const c of this.childNodes) c.parentNode = null; this.childNodes = []; this.append(...nodes); }
  contains(n) { for (let x = n; x; x = x.parentNode) if (x === this) return true; return false; }
  get textContent() { return this.childNodes.map((n) => n.textContent).join(''); }
  set textContent(v) { this.replaceChildren(String(v)); }
  get innerHTML() { return this.html; }
  set innerHTML(v) { this.html = String(v); }
  addEventListener(type, fn) { if (!this.listeners.has(type)) this.listeners.set(type, []); this.listeners.get(type).push(fn); }
  removeEventListener(type, fn) { const l = this.listeners.get(type); if (l && l.includes(fn)) l.splice(l.indexOf(fn), 1); }
  dispatchEvent(ev) { ev.target ??= this; for (let n = this; n && n.listeners; n = n.parentNode) for (const fn of [...(n.listeners.get(ev.type) ?? [])]) fn.call(n, ev); return true; }
  click() { if (!this.disabled) this.dispatchEvent({ type: 'click', timeStamp: Date.now(), preventDefault() {}, stopPropagation() {} }); }
  focus() { globalThis.document.activeElement = this; }
  blur() {}
  matches(sel) { return matchList(this, sel); }
  closest(sel) { for (let n = this; n instanceof FakeElement; n = n.parentNode) if (n.matches(sel)) return n; return null; }
  querySelectorAll(sel) { const out = []; const walk = (el) => { for (const c of el.children) { if (c.matches(sel)) out.push(c); walk(c); } }; walk(this); return out; }
  querySelector(sel) { return this.querySelectorAll(sel)[0] ?? null; }
  getBoundingClientRect() { return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }; }
  get offsetParent() { return this.parentNode; }
  getAnimations() { return []; }
  setPointerCapture() {}
  scrollIntoView() {}
}

// Seletores que a interface usa: tag, .classe, #id, [attr], [attr="v"], [attr$="v"], :not(...), :disabled, espaço, ">" e vírgula.
function parse(compound) {
  const tests = [];
  let rest = compound.trim();
  const take = (re, fn) => { const m = re.exec(rest); if (!m) return false; rest = rest.slice(m[0].length); tests.push(fn(m)); return true; };
  while (rest) {
    if (take(/^\*/, () => () => true)) continue;
    if (take(/^[a-zA-Z][\w-]*/, (m) => (el) => el.localName === m[0].toLowerCase())) continue;
    if (take(/^#([\w-]+)/, (m) => (el) => el.id === m[1])) continue;
    if (take(/^\.([\w-]+)/, (m) => (el) => el.classList.contains(m[1]))) continue;
    if (take(/^\[([\w-]+)(?:([$^*]?=)["']?([^"'\]]*)["']?)?\]/, (m) => (el) => { const v = el.getAttribute(m[1]); return v !== null && (!m[2] || (m[2] === '=' ? v === m[3] : m[2] === '$=' ? v.endsWith(m[3]) : m[2] === '^=' ? v.startsWith(m[3]) : v.includes(m[3]))); })) continue;
    if (take(/^:not\(([^()]*(?:\([^()]*\))?[^()]*)\)/, (m) => (el) => !matchList(el, m[1]))) continue;
    if (take(/^:disabled/, () => (el) => !!el.disabled)) continue;
    throw new Error(`seletor que a página de mentira não conhece: "${compound}"`);
  }
  return (el) => tests.every((t) => t(el));
}
function matchChain(el, selector) {
  const parts = selector.trim().replace(/\s*>\s*/g, ' > ').split(/\s+/);
  const go = (node, i) => {
    if (!(node instanceof FakeElement) || !parse(parts[i])(node)) return false;
    if (i === 0) return true;
    if (parts[i - 1] === '>') return go(node.parentNode, i - 2);
    for (let up = node.parentNode; up instanceof FakeElement; up = up.parentNode) if (go(up, i - 1)) return true;
    return false;
  };
  return go(el, parts.length - 1);
}
const matchList = (el, sel) => sel.split(/,(?![^()]*\))/).some((one) => matchChain(el, one));

const html = new FakeElement('html'), head = new FakeElement('head'), body = new FakeElement('body');
html.append(head, body);
const document = {
  documentElement: html, head, body, activeElement: null, listeners: new Map(),
  createElement: (tag) => new FakeElement(tag), createElementNS: (_, tag) => new FakeElement(tag), createTextNode: (t) => new FakeText(t),
  querySelector: (sel) => html.querySelector(sel), querySelectorAll: (sel) => html.querySelectorAll(sel), getAnimations: () => [],
  addEventListener(type, fn) { if (!this.listeners.has(type)) this.listeners.set(type, []); this.listeners.get(type).push(fn); }, removeEventListener() {},
};
html.parentNode = document;
Object.assign(globalThis, {
  document, Node: FakeNode, Element: FakeElement, CSS: { escape: (x) => String(x) }, location: { search: '', href: 'http://teste.local/index.html' },
  matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }), addEventListener() {}, removeEventListener() {},
  getComputedStyle: () => ({ getPropertyValue: () => '' }),
});
// O desktop.css já está na página: a folha do legado, pendurada pela própria tela, tem de entrar antes dele.
const desk = new FakeElement('link'); desk.setAttribute('rel', 'stylesheet'); desk.setAttribute('href', 'css/desktop.css'); head.append(desk);

// O som e o leiaute não entram: no lugar deles, o mínimo que a tela pede.
const heard = (globalThis.heardCues = []);
const stubs = {
  '/js/audio/index.js': 'export const audio = { cue(c) { globalThis.heardCues.push(c); }, ui() {}, commit() {} };',
  '/js/ui/layout.js': 'export const view = { split: "folha" }; export const isSheet = () => true; export const onLayout = () => () => {}; export const setScreen = () => {};',
};
register('data:text/javascript,' + encodeURIComponent(`
  const stubs = ${JSON.stringify(stubs)};
  export async function resolve(spec, ctx, next) {
    const r = await next(spec, ctx);
    for (const key of Object.keys(stubs)) if (r.url.endsWith(key)) return { url: 'data:text/javascript,' + encodeURIComponent(stubs[key]), shortCircuit: true };
    return r;
  }`));

const sim = await import('../js/sim/index.js');
const { MANAGERS } = await import('./managers.mjs');
const legacy = await import('../js/ui/screens/legacy.js');
const kit = await import('../js/ui/kit.js');

// ---------- ajudas ----------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (test, ms = 4000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const v = test(); if (v) return v; await sleep(40); } return test(); };
const all = (sel, root = body) => root.querySelectorAll(sel);
const one = (sel, root = body) => root.querySelector(sel);
const sheets = () => all('.sheet-layer').filter((l) => !l.classList.contains('is-closing'));
const top = () => sheets().at(-1) ?? null;
const BROKEN = /undefined|NaN|Infinity|\[object|\bnull\b|[{}]/;
const DASH = /[\u2012-\u2015]/;
function texts(el, out = []) { for (const n of el.childNodes ?? []) { if (n instanceof FakeText) { if (n.data.trim()) out.push(n.data.trim()); } else texts(n, out); } return out; }
function sound(el, label) {
  for (const t of texts(el)) { assert.doesNotMatch(t, BROKEN, `${label}: "${t}"`); assert.doesNotMatch(t, DASH, `${label}: "${t}"`); }
  const walk = (x) => { for (const c of x.children) { const a = c.getAttribute('aria-label'); if (a) assert.doesNotMatch(a, BROKEN, `${label}: rótulo "${a}"`); walk(c); } };
  walk(el);
  assert.equal(all('.empty', el).filter((e) => /Esta parte não abriu/.test(e.textContent)).length, 0, `${label}: a aba caiu no aviso de erro`);
}
async function closeAll() { for (let i = 0; i < 8 && sheets().length; i++) { one('[aria-label="Fechar"]', top())?.click(); await sleep(20); } await sleep(260); assert.equal(kit.openSheetCount(), 0, 'folha que não fechou'); }
function ctxOf(state) { const ctx = { state, sim, commits: 0, commit() { JSON.stringify(state); ctx.commits += 1; }, go() {}, setPanel() {} }; return ctx; }
const start = (seed) => sim.newGame({ clubName: 'Teste FC', shortName: 'TST', colors: { primary: '#112233', secondary: '#ffffff' }, seed });
function play(state, seasons, rounds, profile = 'dedicado') {
  const boss = MANAGERS[profile];
  for (let n = 0; n < seasons; n++) { while (!state.season.over) assert.equal(boss.week(state).ok, true); boss.turn?.(state); assert.equal(sim.startNextSeason(state).ok, true); }
  for (let i = 0; i < rounds && !state.season.over; i++) assert.equal(boss.week(state).ok, true);
  state.pendingEvent = null;
  return state;
}
const TABS = ['tempo', 'trofeus', 'idolos', 'recordes', 'caderno'];

// ---------- testes ----------
test('a folha de estilo entra sozinha, antes da do computador', () => {
  const links = all('link', head).map((l) => l.getAttribute('href'));
  assert.equal(links.length, 2);
  assert.match(links[0], /\/css\/legado\.css$/);
  assert.equal(links[1], 'css/desktop.css');
});

test('as cinco abas abrem em qualquer save: novo, no meio, rico, antigo e sem memória', async () => {
  const saves = JSON.parse(readFileSync(new URL('./saves/antigos.json', import.meta.url), 'utf8'));
  const cases = [
    ['novo', start('ui-novo')],
    ['meio', play(start('ui-meio'), 1, 6)],
    ['rico', play(start('ui-rico'), 4, 3)],
    ...saves.map((x, i) => [`antigo ${i}`, sim.migrate(JSON.parse(JSON.stringify(x.state)))]),
  ];
  for (const [name, state] of cases) {
    const ctx = ctxOf(state), before = JSON.stringify(state);
    const card = legacy.legacyCard(ctx);
    assert.ok(card && card.id === 'open-legacy', `${name}: cartão do Clube`);
    sound(card, `${name}: cartão`);
    const door = legacy.legacyDoor(ctx);
    assert.ok(door && door.label === 'Memória' && typeof door.open === 'function' && !BROKEN.test(door.text));
    for (const aba of TABS) {
      const sheet = legacy.openLegacy(ctx, aba);
      assert.ok(sheet, `${name}: a folha abriu em ${aba}`);
      assert.equal(sheet.el.dataset.memoria, aba);
      assert.equal(all('[data-aba]', sheet.el).length, 5, 'cinco abas');
      assert.equal(one('[aria-pressed="true"]', one('.lg-tabs', sheet.el)).dataset.aba, aba);
      sound(sheet.el, `${name}, aba ${aba}`);
      assert.ok(texts(sheet.body).length >= 2, `${name}, aba ${aba}: conteúdo vazio`);
      if (aba === 'caderno') {
        const book = sim.notebook(state);
        assert.equal(all('.lg-page', sheet.el).length, 20, 'o caderno mostra as vinte páginas');
        assert.equal(all('[data-page]', sheet.el).length, book.found);
        assert.equal(all('[data-sealed]', sheet.el).length, 20 - book.found);
        for (const el of all('[data-sealed]', sheet.el)) assert.match(el.textContent, /^(Abra |Veio )/, 'página fechada mostra o selo');
        assert.deepEqual(all('.lg-who__p', sheet.el).map((x) => x.dataset.who), ['bar', 'pensao', 'roupeiro', 'porteiro'], 'os três das lembranças e o porteiro da Gente do clube');
        assert.equal(all('.lg-who .rf', sheet.el).length, 4, 'cada um com o rosto dele');
        assert.match(one('[data-who="porteiro"]', sheet.el).textContent, /Abriu o portão para o seu pai/);
      }
      if (aba === 'trofeus') assert.equal(all('.lg-piece', sheet.el).length, sim.trophyRoom(state).pieces.length);
      if (aba === 'recordes') assert.equal(all('[data-record]', sheet.el).length, sim.clubRecords(state).records.length);
      if (aba === 'idolos') assert.equal(all('[data-idol]', sheet.el).length, sim.clubIdols(state).idols.length);
      if (aba === 'tempo') assert.equal(all('.lg-season', sheet.el).length, Math.min(8, sim.clubTimeline(state).seasons.length));
      await closeAll();
    }
    assert.equal(JSON.stringify(state), before, `${name}: abrir a memória não mexe no estado`);
    assert.equal(ctx.commits, 0);
  }
  // Save sem memória (simulação antiga): nada de cartão, nada de folha, nada de erro.
  const bare = ctxOf(start('ui-sem'));
  delete bare.state.legacy;
  assert.equal(legacy.legacyCard(bare), null);
  assert.equal(legacy.legacyDoor(bare), null);
  assert.equal(legacy.openLegacy(bare), null);
  assert.equal(await legacy.newPageMoment(bare), false);
  assert.equal(await legacy.newPageMoment({ ...bare, sim: {} }), false);
});

test('trocar de aba, abrir a ficha do pai e escolher uma taça redesenham no lugar', async () => {
  const state = play(start('ui-abas'), 2, 2), ctx = ctxOf(state);
  const sheet = legacy.openLegacy(ctx, 'tempo');
  for (const aba of ['trofeus', 'idolos', 'recordes', 'caderno', 'tempo']) {
    one(`[data-aba="${aba}"]`, sheet.el).click();
    assert.equal(sheet.el.dataset.memoria, aba);
    assert.ok(sheet.el.classList.contains('lg-enter'), 'troca de aba anima a entrada');
    sound(sheet.el, `aba ${aba}`);
  }
  one('[data-aba="caderno"]', sheet.el).click();
  assert.equal(one('.lg-father__b', sheet.el), null);
  one('[data-act="father"]', sheet.el).click();
  assert.ok(one('.lg-father__b', sheet.el), 'a ficha do pai abre');
  assert.ok(!sheet.el.classList.contains('lg-enter'), 'redesenho no lugar não repete a animação');
  assert.equal(all('.lg-career li', sheet.el).length, 4);
  assert.match(one('.lg-father', sheet.el).textContent, new RegExp(sim.fatherInfo(state).nick));
  one('[data-aba="trofeus"]', sheet.el).click();
  const pieces = all('.lg-piece', sheet.el);
  assert.ok(pieces.length >= 1, 'duas temporadas do dedicado deixam peça na estante');
  pieces[0].click();
  assert.equal(all('.lg-piece', sheet.el)[0].getAttribute('aria-pressed'), 'true');
  assert.match(one('.lg-plaque', sheet.el).textContent, new RegExp(sim.trophyRoom(state).pieces[0].label));
  assert.ok(heard.some((c) => c.type === 'legacy' && c.what === 'trophy') && heard.some((c) => c.type === 'legacy' && c.what === 'page'));
  await closeAll();
});

test('ler e guardar: página nova pede "Guardar no caderno"; página guardada folheia para os lados', async () => {
  const state = play(start('ui-ler'), 1, 2), ctx = ctxOf(state);
  const unread = sim.notebook(state).pages.filter((p) => p.found && !p.read).map((p) => p.id);
  assert.ok(unread.length >= 3, `páginas por ler: ${unread.join(', ')}`);
  const sheet = legacy.openLegacy(ctx);
  assert.equal(sheet.el.dataset.memoria, 'caderno', 'com página por ler, a memória abre no caderno');
  assert.equal(all('.lg-page.is-new', sheet.el).length, unread.length);
  // Abre a primeira: papel, selo, título, parágrafos, assinatura e um botão só.
  one(`[data-page="${unread[0]}"]`, sheet.el).click();
  const read = top();
  assert.ok(read.classList.contains('sheet-layer--legado'));
  const page = sim.notebook(state).pages.find((p) => p.id === unread[0]);
  assert.equal(one('.lg-paper h3', read).textContent, page.title);
  assert.equal(all('.lg-paper p', read).length, page.paragraphs.length);
  assert.equal(one('.lg-paper__sign', read).textContent, 'Seu pai');
  sound(read, 'leitura');
  const actions = all('.sheet__actions .btn', read);
  assert.deepEqual(actions.map((b) => [b.dataset.act, b.textContent, b.dataset.key]), [['page-keep', 'Guardar no caderno', 'next']]);
  actions[0].click();
  await sleep(260);
  assert.equal(sim.notebook(state).pages.find((p) => p.id === unread[0]).read, true);
  assert.equal(ctx.commits, 1, 'guardar salva o jogo');
  assert.equal(kit.openSheetCount(), 1, 'a leitura fechou e a memória ficou');
  assert.equal(all('.lg-page.is-new', sheet.el).length, unread.length - 1, 'a lista se redesenha');
  assert.ok(heard.some((c) => c.what === 'letter'));
  // Guarda mais uma e reabre a primeira: agora há Anterior, Fechar e Próxima, e as setas do teclado viram a folha.
  one(`[data-page="${unread[1]}"]`, sheet.el).click();
  one('[data-act="page-keep"]', top()).click();
  await sleep(260);
  const kept = sim.notebook(state).pages.filter((p) => p.found && p.read).map((p) => p.id);
  one(`[data-page="${kept[0]}"]`, sheet.el).click();
  const again = top();
  assert.deepEqual(all('.sheet__actions .btn', again).map((b) => b.dataset.act), ['page-prev', 'page-close', 'page-next']);
  assert.equal(one('[data-act="page-prev"]', again).disabled, true, 'na primeira página não há anterior');
  const title = () => one('.lg-paper h3', top()).textContent, first = title();
  one('[data-act="page-next"]', again).click();
  assert.notEqual(title(), first, 'Próxima vira a folha sem fechar');
  assert.equal(kit.openSheetCount(), 2);
  one('.sheet', again).dispatchEvent({ type: 'keydown', key: 'ArrowLeft', preventDefault() {} });
  assert.equal(title(), first, 'seta para a esquerda volta');
  await closeAll();
});

test('o momento da página nova: espera a tela livre, uma por rodada, e "Depois" não insiste', async () => {
  const state = play(start('ui-momento'), 0, 0), ctx = ctxOf(state);
  assert.equal(await legacy.newPageMoment(ctx), false, 'jogo novo: a carta espera sem alarde');
  // Joga até aparecerem duas páginas por ler.
  for (let i = 0; i < 30 && state.legacy.notebook.filter((p) => !p.read && !p.q).length < 2; i++) MANAGERS.dedicado.week(state);
  state.pendingEvent = null;
  const first = sim.nextPage(state).id, second = sim.nextPage(state, [first]).id;
  // Tela ocupada (relatório em tela cheia): nada abre.
  const shell = new FakeElement('div'); shell.className = 'shell is-immersive'; body.append(shell);
  const moment = legacy.newPageMoment(ctx);
  assert.equal(legacy.newPageMoment(ctx), moment, 'chamadas repetidas (uma por commit) viram uma espera só');
  await sleep(1500);
  assert.equal(kit.openSheetCount(), 0, 'com a tela ocupada a página espera');
  // Dilema na mesa, tutorial em curso e folha aberta também seguram.
  shell.className = 'shell';
  state.pendingEvent = { title: 'x' };
  await sleep(700);
  assert.equal(kit.openSheetCount(), 0, 'dilema primeiro');
  state.pendingEvent = null;
  const tutor = new FakeElement('div'); tutor.className = 'tt-layer is-away'; body.append(tutor);
  await sleep(700);
  assert.equal(kit.openSheetCount(), 0, 'tutorial em curso, mesmo recolhido, segura a página');
  tutor.remove();
  // Livre: o envelope lacrado, com o selo da página mais importante.
  const sealed = await until(() => one('[data-act="page-open"]'));
  assert.ok(sealed, 'a página chegou');
  assert.equal(one('.lg-sealed strong', top()).textContent, sim.nextPage(state).seal);
  assert.equal(one('.lg-paper', top()), null, 'lacrada: o texto ainda não aparece');
  assert.deepEqual(all('.sheet__actions .btn', top()).map((b) => b.dataset.act), ['page-later', 'page-open']);
  sound(top(), 'envelope');
  // Depois: fecha sem guardar. Na mesma rodada não volta; na seguinte, quem pede a vez é a outra página.
  one('[data-act="page-later"]', top()).click();
  assert.equal(await moment, false, 'adiada não conta como guardada');
  await sleep(260);
  assert.equal(sim.nextPage(state).id, first, 'a página continua por ler');
  assert.equal(await legacy.newPageMoment(ctx), false, 'uma página por rodada');
  assert.ok(legacy.legacyCard(ctx).classList.contains('lg-card--new'), 'o cartão do Clube fica dourado');
  state.season.round += 0; MANAGERS.dedicado.week(state); state.pendingEvent = null;
  const next = legacy.newPageMoment(ctx);
  await until(() => one('[data-act="page-open"]'));
  assert.notEqual(one('.lg-sealed strong', top()).textContent, sim.notebook(state).pages.find((p) => p.id === first).seal, 'a adiada não é oferecida de novo sozinha');
  // Abrir e guardar.
  one('[data-act="page-open"]', top()).click();
  assert.ok(one('.lg-paper', top()), 'o papel aparece');
  const shown = one('.lg-paper', top()).dataset.page;
  assert.ok(shown === second || state.legacy.notebook.some((p) => p.id === shown && !p.read));
  one('[data-act="page-keep"]', top()).click();
  assert.equal(await next, true);
  assert.equal(state.legacy.notebook.find((p) => p.id === shown).read, 1);
  await sleep(260);
  // O toque no cartão abre na hora a mais importante das que ficaram, mesmo adiada.
  const card = legacy.legacyCard(ctx);
  card.click();
  assert.equal(one('.lg-sealed strong', top())?.textContent, sim.nextPage(state).seal, 'pelo cartão, a adiada volta');
  one('[data-act="page-open"]', top()).click();
  one('[data-act="page-keep"]', top()).click();
  await sleep(260);
  assert.equal(state.legacy.notebook.find((p) => p.id === first).read, 1);
  shell.remove();
  await closeAll();
});

test('entregar a 10 e aposentar a camisa pela tela: efeito dito, estado mudado e a página do dia', async () => {
  const state = play(start('ui-dez'), 0, 3), ctx = ctxOf(state);
  for (let p; (p = sim.nextPage(state));) sim.keepPage(state, p.id);
  const sheet = legacy.openLegacy(ctx, 'idolos');
  assert.match(one('.lg-ten', sheet.el).textContent, /Guardada na rouparia/);
  one('[data-act="give-ten"]', sheet.el).click();
  const rows = all('[data-ten]', top());
  assert.equal(rows.length, sim.tenCandidates(state).length);
  const who = rows[0].dataset.ten;
  rows[0].click();
  assert.equal(sim.shirtNumber(state, who), 10);
  assert.equal(ctx.commits, 1);
  // A página "A minha 10" abre na hora, por cima da memória, sem esperar a tela ficar livre.
  const open = await until(() => one('[data-act="page-open"]'));
  assert.ok(open, 'a página da 10 chegou');
  assert.equal(one('.lg-sealed strong', top()).textContent, 'Abra quando entregar a minha 10 a alguém');
  open.click();
  assert.equal(one('.lg-paper', top()).dataset.page, 'dez');
  assert.match(one('.lg-paper', top()).textContent, new RegExp(sim.clubIdols(state).ten.nick));
  one('[data-act="page-keep"]', top()).click();
  await sleep(260);
  assert.match(one('.lg-ten', sheet.el).textContent, new RegExp(`Nas costas de ${sim.clubIdols(state).ten.nick}`));
  await closeAll();
  // Um ídolo que se despediu: o botão aposenta a camisa depois da confirmação.
  const L = state.legacy, star = state.squad.find((p) => p.pos === 'ATT' && sim.shirtNumber(state, p.id) !== 10), e = L.players[star.id];
  Object.assign(e, { a: 160, g: 70, c: 5, w: [1, 2, 1, 2, 3] });
  L.idols.push({ id: star.id, n: e.n, f: star.name, lv: 1, at: [1, 2] });
  const number = sim.shirtNumber(state, star.id), mood = state.club.fansMood;
  const again = legacy.openLegacy(ctx, 'idolos');
  assert.equal(one('[data-act="retire"]', again.el), null, 'ídolo que ainda veste a camisa não tem o botão');
  await closeAll();
  assert.equal(sim.sellPlayer(state, star.id).ok, true);
  const gone = legacy.openLegacy(ctx, 'idolos');
  const button = one('[data-act="retire"]', gone.el);
  assert.ok(button && !button.disabled, 'ídolo que saiu pode ter a camisa aposentada');
  button.click();
  await sleep(30);
  assert.match(top().textContent, new RegExp(`Aposentar a ${number}\\?`));
  assert.match(top().textContent, /humor da torcida \+3/);
  all('.sheet__actions .btn', top()).at(-1).click();
  await until(() => L.retired.length === 1);
  assert.deepEqual([L.retired[0].no, state.club.fansMood], [number, Math.min(100, mood + 3)]);
  assert.ok(await until(() => one('.lg-idol--retired', gone.el)), 'o cartão vira moldura');
  assert.equal(all('.lg-frame', gone.el).length, 1, 'a camisa vai para a parede');
  await until(() => one('[data-act="page-open"]'));
  assert.equal(one('.lg-sealed strong', top()).textContent, 'Abra quando aposentar uma camisa');
  await closeAll();
});

test('linha do tempo comprida: oito temporadas à vista e um botão para as outras', async () => {
  const state = play(start('ui-longa'), 0, 2), ctx = ctxOf(state);
  const row = (n) => ({ n, d: n % 6, pos: 1 + (n % 9), of: 10, pts: 30 + n, w: 9, e: 3, l: 6, gf: 30, ga: 20, ...(n % 4 === 0 ? { champ: 1 } : {}), ...(n % 3 === 0 ? { up: 1 } : {}), ...(n % 7 === 0 ? { down: 1 } : {}), top: ['Fulano', 12], star: ['Beltrano', 71], crowd: [1200, 3, 'Rival FC'], work: ['stadium', 2], buy: ['Reforço', 250000], sale: ['Vendido', 1250000] });
  for (let n = 1; n <= 12; n++) state.legacy.seasons.push(row(n));
  state.season.number = 13;
  const sheet = legacy.openLegacy(ctx, 'tempo');
  const more = () => one('[data-act="more-seasons"]', sheet.el);
  assert.equal(all('.lg-season', sheet.el).length, 8);
  assert.equal(more().textContent, 'Ver as 5 temporadas anteriores');
  more().click();
  assert.equal(all('.lg-season', sheet.el).length, 13);
  assert.equal(more().textContent, 'Mostrar só as últimas');
  sound(sheet.el, 'linha do tempo inteira');
  // Cada cartão diz o que a temporada foi: campeão com acesso, acesso, queda, ou só a posição.
  const text = (n) => one(`[data-season="${n}"] header strong`, sheet.el).textContent;
  assert.equal(text(12), 'Campeão da Várzea, com acesso ao Estadual');
  assert.equal(text(8), 'Campeão da Série D');
  assert.equal(text(9), '1º lugar e acesso à Série B');
  assert.equal(text(7), '8º lugar e queda para a Várzea');
  assert.equal(text(5), '6º lugar na Série A');
  assert.match(one('[data-season="12"]', sheet.el).textContent, /Maior venda.*R\$\s1,3\smi/);
  more().click();
  assert.equal(all('.lg-season', sheet.el).length, 8);
  // Sala de troféus com muita peça e recordes em dinheiro no formato redondo.
  one('[data-aba="trofeus"]', sheet.el).click();
  assert.equal(all('.lg-piece', sheet.el).length, 7);
  state.legacy.records.sale = { who: 'Vendido', n: 12700000, s: 9, to: 'Frevo EC' };
  state.legacy.records.buy = { who: 'Reforço', n: 950, s: 2 };
  one('[data-aba="recordes"]', sheet.el).click();
  assert.equal(one('[data-record="sale"] strong', sheet.el).textContent.replace(/\s/g, ' '), 'R$ 12,7 mi');
  assert.match(one('[data-record="sale"]', sheet.el).textContent, /Vendido, para o Frevo EC/);
  assert.equal(one('[data-record="buy"] strong', sheet.el).textContent.replace(/\s/g, ' '), 'R$ 950');
  await closeAll();
});

test('álbum de figurinhas: abre pelo cartão da temporada, folheia e mostra brilhantes e vagas', async () => {
  const state = play(start('ui-album'), 2, 3), ctx = ctxOf(state), before = JSON.stringify(state);
  const sheet = legacy.openLegacy(ctx, 'tempo');
  const doors = all('[data-act="album"]', sheet.el);
  assert.equal(doors.length, legacy.ALBUM_DOOR ? 3 : 0, 'com a porta ligada, a temporada em curso e as duas encerradas têm álbum');
  if (legacy.ALBUM_DOOR) {
    assert.match(doors[0].textContent, /Álbum de figurinhas\d+ de \d+ coladas/);
    assert.match(doors[1].textContent, /Completo: \d+ figurinhas/);
  }
  // Em curso: coladas e vagas.
  if (legacy.ALBUM_DOOR) doors[0].click(); else legacy.openAlbum(ctx, 3);
  const album = top(), live = sim.seasonAlbum(state);
  assert.equal(one('.sheet__title', album).textContent, 'Álbum de figurinhas');
  assert.equal(all('.lg-fig', album).length, live.total);
  assert.equal(all('.lg-fig--empty', album).length, live.missing);
  assert.ok(live.missing > 0, 'na terceira rodada ainda falta gente estrear');
  assert.equal(all('.lg-fig:not(.lg-fig--empty) .rf', album).length, live.filled, 'figurinha colada tem rosto');
  assert.equal(all('.lg-fig--empty .rf', album).length, 0, 'vaga não tem rosto');
  assert.match(one('.lg-album__t', album).textContent, new RegExp(`Temporada 3${live.filled} de ${live.total} figurinhas coladas`));
  assert.equal(one('[data-act="album-next"]', album).disabled, true);
  sound(album, 'álbum em curso');
  for (const el of all('.lg-fig', album)) assert.ok(el.getAttribute('aria-label').length > 12);
  // Volta uma temporada: álbum completo, com a brilhante do craque e a do artilheiro.
  one('[data-act="album-prev"]', album).click();
  const past = sim.seasonAlbum(state, 2);
  assert.match(one('.lg-album__t', album).textContent, /Temporada 2Álbum completo: \d+ figurinhas, [12] brilhantes?/);
  assert.equal(all('.lg-fig', album).length, past.total);
  assert.equal(all('.lg-fig--empty', album).length, 0);
  assert.equal(all('.lg-fig--shiny', album).length, past.stickers.filter((x) => x.shiny).length);
  assert.deepEqual(all('.lg-fig__star', album).map((x) => x.textContent).sort(), past.stickers.filter((x) => x.shiny).map((x) => (x.star ? 'Craque' : 'Artilheiro')).sort());
  assert.deepEqual(all('.lg-album__s .lg-sub', album).map((x) => x.textContent), ['Goleiros', 'Defesa', 'Meio-campo', 'Ataque']);
  sound(album, 'álbum fechado');
  one('[data-act="album-prev"]', album).click();
  assert.match(one('.lg-album__t', album).textContent, /Temporada 1/);
  assert.equal(one('[data-act="album-prev"]', album).disabled, true);
  await closeAll();
  // Direto, por número; temporada sem álbum cai na mais nova que tem; save sem álbum nenhum não abre nada.
  assert.match(one('.lg-album__t', legacy.openAlbum(ctx, 1).el).textContent, /Temporada 1/);
  await closeAll();
  assert.match(one('.lg-album__t', legacy.openAlbum(ctx, 99).el).textContent, /Temporada 3/);
  await closeAll();
  assert.equal(JSON.stringify(state), before, 'o álbum não mexe no estado');
  const bare = ctxOf(start('ui-album-sem'));
  delete bare.state.legacy;
  assert.equal(legacy.openAlbum(bare, 1), null);
});

test('a memória como tela inteira (contrato 6.3) monta, atualiza e não deixa erro', () => {
  const state = play(start('ui-tela'), 1, 1), ctx = ctxOf(state), root = new FakeElement('div');
  body.append(root);
  const screen = legacy.default;
  assert.deepEqual([screen.id, screen.label, screen.icon], ['legacy', 'Memória', 'book-heart']);
  const view = screen.mount(root, ctx);
  assert.equal(all('[data-aba]', root).length, 5);
  for (const aba of TABS) { one(`[data-aba="${aba}"]`, root).click(); sound(root, `tela, aba ${aba}`); }
  view.update();
  view.unmount();
  root.remove();
});
