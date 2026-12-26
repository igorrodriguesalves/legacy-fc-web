// Save do jogo: grava no aparelho (localStorage) na hora e, quando a pagina roda como artefato
// do Claude com o recurso `db`, tambem na nuvem, numa pasta privada de quem esta jogando.
// Nada aqui pode quebrar o jogo: toda falha vira "so no aparelho".

const KEY = 'legacyfc.save.v1';
const COPY = 'legacyfc.copia.v1|'; // cópias de segurança: COPY + motivo + '|' + hora → o save como estava, sem mexer
const LINK = 'legacyfc.nuvem.v1'; // { at, sending }: savedAt do último save da nuvem que este aparelho gravou ou abriu
const CLOUD_DELAY = 2500; // ms de espera antes de mandar para a nuvem
const CLOUD_TIMEOUT = 8000;
const CLOUD_FRESH = 20000; // ms que uma leitura da nuvem vale antes de conferir de novo
const CLOUD_RETRY = 30000;
const ROTATE = 2; // cópias do próprio jogo, uma por rodada
const ASIDE = 3; // jogos trocados por outro. As que não abrem ('ruim') não são apagadas nunca

let status = 'local';
const listeners = new Set();
const conflictListeners = new Set();
let cloudDoc = null; // promessa do documento na nuvem, ou null se indisponivel
let seen = null; // última leitura confirmada da nuvem: { at, entry, raw }
let pending = null; // ultimo pacote esperando envio
let timer = 0;
let writing = false;
let kept = true; // a última gravação no aparelho deu certo?
let lastRaw = null; // o que esta página gravou por último: se o guardado for outro, veio de outra aba
let lastAt = 0;
let openedAt = 0; // até que save este jogo dá conta: a nuvem com algo depois disso não é nossa
let conflict = null; // { cloud, raw }: há outro jogo na nuvem esperando a escolha do jogador
let link = null;
let round = null; // ponto da campanha na última gravação, para girar as cópias
const born = new WeakMap(); // estado → savedAt do save de onde ele veio
const fromCloud = new WeakSet();
let badRaw = null; // o save guardado que inspect() viu que não abre
const whole = ({ state }) => !!state.season && Array.isArray(state.teams) && Array.isArray(state.squad); // tem o mínimo, sem precisar da simulação
const idle = () => (conflict ? (kept ? 'conflict' : 'memory') : kept ? 'local' : 'memory');

function setStatus(s) {
  if (s === status) return;
  status = s;
  listeners.forEach((cb) => {
    try { cb(s); } catch { /* ouvinte com erro nao derruba o save */ }
  });
}

function unpack(p) {
  if (!p || typeof p.json !== 'string') return null;
  try {
    const state = JSON.parse(p.json);
    if (!state || typeof state !== 'object' || !state.club) return null;
    const savedAt = Number(p.savedAt) || 0;
    born.set(state, savedAt);
    return { state, savedAt };
  } catch {
    return null;
  }
}
function unpackRaw(raw) { try { return unpack(JSON.parse(raw)); } catch { return null; } }

/** O estado passa no migrate e tem com o que jogar? Devolve o estado pronto ou lança um Error com a frase para o jogador. */
export function playable(sim, state) {
  let st = null;
  try { st = sim.migrate(state); } catch { /* fica null */ }
  if (!st || !st.club || !st.season) throw new Error('O progresso veio inteiro, mas não dá para abrir nesta versão do jogo.');
  const { season, teams, squad, buildings, lineup, match } = st;
  const list = (x) => Array.isArray(x) && x.length > 0;
  const lack = !list(teams) || !teams.some((t) => t.isPlayer) ? 'os times' : !Array.isArray(squad) || squad.some((p) => !p || !sim.POSITIONS.includes(p.pos)) ? 'o elenco'
    : !list(season.fixtures) ? 'a tabela de jogos' : !buildings || !buildings.stadium ? 'as obras' : !lineup || !Array.isArray(lineup.starters) ? 'a escalação'
      : !sim.DIVISIONS[season.division] ? 'a divisão' : '';
  let ok = !lack;
  if (ok) try { sim.leagueTable(st); ok = !!match || season.over || !!sim.nextFixture(st); } catch { ok = false; }
  if (!ok) throw new Error(`Este progresso está incompleto: não dá para ler ${lack || 'a temporada'}. O jogo não abre assim.`);
  return st;
}

function timeout(ms) {
  return new Promise((resolve) => setTimeout(() => resolve(null), ms));
}

// ---------- comparação: de qual jogo se trata e quem está na frente ----------
const sameClub = (a, b) => a.club.name === b.club.name && (a.sim?.seed ?? '') === (b.sim?.seed ?? '');
const progress = ({ season, match }) => (season?.number ?? 1) * 1000 + (season?.round ?? 0) + (season?.over ? 0.5 : 0) + (match ? 0.25 : 0);
const ahead = (a, b) => sameClub(a, b) && progress(a) >= progress(b);

// ---------- aparelho ----------
function read(key) { try { return localStorage.getItem(key); } catch { return null; } }
function put(key, text) {
  try { localStorage.setItem(key, text); return localStorage.getItem(key) === text; } catch { return false; }
}
function drop(key) { try { localStorage.removeItem(key); } catch { /* nada a limpar */ } }

/** Da mais nova para a mais velha: [{ key, why, at }]. */
function copyKeys() {
  const out = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(COPY)) { const [why, at] = key.slice(COPY.length).split('|'); out.push({ key, why, at: Number(at) || 0 }); }
    }
  } catch { /* sem armazenamento */ }
  return out.sort((a, b) => b.at - a.at);
}
const dropRotation = () => copyKeys().filter((c) => c.why === 'rodada').forEach((c) => drop(c.key));

/** Guarda uma cópia. why: 'rodada' | 'trocado' | 'nuvem' | 'ruim'. Devolve se ficou guardada. */
function setAside(raw, why) {
  if (!raw) return true;
  const all = copyKeys();
  if (all.some((c) => (c.why !== 'rodada' || why === 'rodada') && read(c.key) === raw)) return true;
  let at = Date.now();
  while (all.some((c) => c.at === at)) at++;
  const key = `${COPY}${why}|${at}`;
  let ok = put(key, raw);
  if (!ok && why !== 'rodada') { dropRotation(); ok = put(key, raw); }
  if (!ok) { drop(key); return false; }
  const group = (c) => (why === 'rodada' ? c.why === 'rodada' : c.why === 'trocado' || c.why === 'nuvem');
  if (why !== 'ruim') copyKeys().filter(group).slice(why === 'rodada' ? ROTATE : ASIDE).forEach((c) => drop(c.key));
  return true;
}

function linked() {
  try { link = JSON.parse(read(LINK)) || link || {}; } catch { link = link || {}; } // relê sempre: outra aba pode ter gravado
  return link;
}
function setLink(next) { link = next; put(LINK, JSON.stringify(next)); }

// ---------- progresso em texto, para levar de um lugar a outro ----------
// LEGACYFC1.<z|t>.<conferência>.<base64>.fim   z = comprimido, t = puro (navegador sem CompressionStream)
const TEXT_MARK = 'LEGACYFC';
const TEXT_MAX = 8e6; // caracteres
const DAMAGED = 'O texto está incompleto ou foi alterado no caminho. Copie de novo, do começo ao fim.';

function crc32(bytes) {
  let c = -1;
  for (const b of bytes) {
    c ^= b;
    for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return ((c ^ -1) >>> 0).toString(16).padStart(8, '0');
}

async function through(bytes, stream) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
}

function toBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s).replace(/=+$/, '');
}

/** Lê e confere o texto. Devolve { state, savedAt } ou lança um Error com a frase para o jogador. */
async function parseText(text) {
  const file = /^\s*\{"v":/.test(String(text || '')) && unpackRaw(text); // arquivo de um save que não abria, tirado da tela de recuperação
  if (file) return { state: playable(await import('./sim/index.js'), file.state), savedAt: file.savedAt };
  const clean = String(text || '').replace(/[\s\u200b-\u200d\ufeff]+/g, ''); // mensageiros quebram linha e enfiam espaço
  if (!clean) throw new Error('Cole o texto do progresso primeiro.');
  const from = clean.indexOf(TEXT_MARK);
  const m = from >= 0 && clean.length < TEXT_MAX && /^LEGACYFC(\d+)\.([a-z])\.([0-9a-f]{8})\.([A-Za-z0-9+/]+)\.fim/.exec(clean.slice(from));
  if (!m) throw new Error(from >= 0 ? DAMAGED : 'Este texto não é um progresso do Legacy FC. Ele começa com LEGACYFC.');
  if (m[1] !== '1') throw new Error('Este progresso veio de uma versão mais nova do jogo. Atualize o jogo aqui e tente de novo.');
  let data;
  try {
    let bytes = Uint8Array.from(atob(m[4]), (c) => c.charCodeAt(0));
    if (m[2] === 'z') bytes = await through(bytes, new DecompressionStream('deflate'));
    if (crc32(bytes) !== m[3]) throw new Error('conferência');
    data = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new Error(m[2] === 'z' && typeof DecompressionStream !== 'function' ? 'Este navegador é antigo demais para ler o progresso. Atualize o navegador.' : DAMAGED);
  }
  const state = playable(await import('./sim/index.js'), data && data.state);
  return { state, savedAt: Number(data.savedAt) || 0 };
}

async function openCloud() {
  try {
    const use = window.claude && window.claude.use;
    if (typeof use !== 'function') return null;
    const [db, user] = await Promise.all([use('db'), use('user')]);
    if (!db || !user) return null;
    const id = await user.id();
    if (!id) return null;
    return db.doc('data/users/' + id + '/save');
  } catch {
    return null;
  }
}

function cloud() {
  if (!cloudDoc) cloudDoc = Promise.race([openCloud(), timeout(CLOUD_TIMEOUT)]);
  return cloudDoc;
}

/** Lê a nuvem, ou usa a leitura de há pouco. null: não deu para confirmar o que há lá, então ninguém grava. */
async function readCloud(doc) {
  if (seen && Date.now() - seen.at < CLOUD_FRESH) return seen;
  try {
    const snap = await Promise.race([doc.get(), timeout(CLOUD_TIMEOUT)]);
    if (!snap || (snap.metadata && snap.metadata.fromCache)) return null;
    const data = snap.exists ? snap.data() : null, got = unpack(data), entry = got && whole(got) ? got : null;
    if (entry) fromCloud.add(entry.state);
    seen = { at: Date.now(), entry, raw: data ? JSON.stringify(data) : null };
    return seen;
  } catch {
    return null;
  }
}

/** A nuvem guarda um jogo que o deste aparelho não contém? `since`: até que save o daqui dá conta. */
function differs(cloudEntry, state, since) {
  if (!cloudEntry) return false;
  const { savedAt } = cloudEntry, { at, sending } = linked();
  if (since >= savedAt && (savedAt === at || savedAt === sending)) return false; // fomos nós que gravamos, ou partimos dele
  if (since >= savedAt && !at && ahead(state, cloudEntry.state)) return false; // de antes de haver registro: mesmo clube, mais velho
  return !(sameClub(state, cloudEntry.state) && JSON.stringify(state) === JSON.stringify(cloudEntry.state));
}

function later(ms) { clearTimeout(timer); timer = setTimeout(flush, ms); }

async function flush() {
  if (writing || !pending) return;
  writing = true;
  let again = 0;
  try {
    const doc = await cloud();
    if (!doc) { pending = null; setStatus(idle()); return; }
    const now = await readCloud(doc);
    if (!now) { setStatus(idle()); again = CLOUD_RETRY; return; }
    const p = pending;
    if (!p) return;
    if (differs(now.entry, JSON.parse(p.json), openedAt)) {
      const told = conflict && conflict.cloud.savedAt === now.entry.savedAt;
      conflict = { cloud: now.entry, raw: now.raw };
      setStatus(idle());
      if (!told) conflictListeners.forEach((cb) => { try { cb(); } catch { /* idem */ } });
      return;
    }
    conflict = null;
    if (now.raw && !now.entry && !setAside(now.raw, 'ruim')) { setStatus(idle()); return; } // ilegível e sem onde guardar: não apaga
    setStatus('syncing');
    setLink({ ...linked(), sending: p.savedAt });
    const sent = await Promise.race([doc.set(p).then(() => true), timeout(CLOUD_TIMEOUT * 2)]);
    if (!sent) throw new Error('a nuvem não respondeu');
    setLink({ at: p.savedAt });
    openedAt = Math.max(openedAt, p.savedAt);
    seen = { at: Date.now(), entry: unpack(p), raw: JSON.stringify(p) };
    if (pending === p) { pending = null; setStatus('cloud'); } else again = CLOUD_DELAY;
  } catch {
    seen = null;
    setStatus(idle());
    again = CLOUD_RETRY;
  } finally {
    writing = false;
    if (again && pending) later(again);
  }
}

export const save = {
  /** Save do aparelho, ou null. */
  load() {
    return unpackRaw(read(KEY));
  },

  /** O save do aparelho, conferido: null se não há; { ok: true, state, savedAt }; ou { ok: false, raw, reason } se não abre. */
  inspect(sim) {
    const raw = read(KEY);
    if (!raw) return null;
    const entry = unpackRaw(raw);
    try {
      if (!entry) throw new Error('O arquivo do jogo está danificado.');
      return { ok: true, state: playable(sim, entry.state), savedAt: entry.savedAt };
    } catch (err) {
      badRaw = raw;
      return { ok: false, raw, reason: err.message, guarded: setAside(raw, 'ruim') };
    }
  },

  /**
   * Grava no aparelho agora e agenda o envio para a nuvem. opening: o jogo só está sendo aberto (não vira "mais novo" por isso).
   * O que estava guardado e não é este jogo vai antes para as cópias de segurança. Devolve se ficou gravado no aparelho.
   */
  write(state, { opening = false } = {}) {
    let p;
    const from = opening ? born.get(state) : undefined;
    try { p = { v: 1, savedAt: from ?? Math.max(Date.now(), lastAt + 1), json: JSON.stringify(state) }; } catch { kept = false; setStatus(idle()); return false; }
    const old = read(KEY), foreign = !!old && (opening || old !== lastRaw), prev = foreign ? unpackRaw(old) : null;
    let safe = true;
    if (foreign && (!prev || old === badRaw || !whole(prev))) safe = setAside(old, 'ruim');
    else if (foreign && JSON.stringify(prev.state) !== p.json) {
      const mine = prev.savedAt === from || (ahead(state, prev.state) && (from === undefined || from >= prev.savedAt));
      const stored = setAside(old, mine ? 'rodada' : 'trocado');
      // o jogo que estava aqui continua neste, ou ficou guardado: este dá conta dele
      if (opening && (mine || stored)) openedAt = Math.max(from ?? 0, prev.savedAt); else if (opening) openedAt = from ?? 0;
    } else if (opening) openedAt = Math.max(from ?? 0, prev ? prev.savedAt : 0);
    else if (old && round !== null && round !== Math.floor(progress(state))) setAside(old, 'rodada');
    round = Math.floor(progress(state));
    if (opening && fromCloud.has(state)) { setLink({ at: p.savedAt }); openedAt = Math.max(openedAt, p.savedAt); }
    const raw = JSON.stringify(p);
    kept = safe && put(KEY, raw);
    if (safe && !kept) { dropRotation(); kept = put(KEY, raw); }
    if (kept) lastRaw = raw;
    lastAt = Math.max(lastAt, p.savedAt);
    born.set(state, p.savedAt);
    if (opening) conflict = null;
    pending = p;
    setStatus(idle());
    later(CLOUD_DELAY);
    return kept;
  },

  reset() {
    setAside(read(KEY), 'trocado');
    drop(KEY);
    lastRaw = null;
    pending = null;
    clearTimeout(timer);
  },

  /** Save da nuvem, ou null se nao houver, nao der ou demorar demais. */
  async cloudLatest() {
    const doc = await cloud();
    const now = doc && await readCloud(doc);
    if (pending) flush();
    return now ? now.entry : null;
  },

  /** Confere um save lido (nuvem, por exemplo): { state, savedAt } pronto para abrir, ou null. */
  usable(sim, entry) {
    try { return entry && { state: playable(sim, entry.state), savedAt: entry.savedAt }; } catch (err) { console.info('Save que não abre:', err && err.message); return null; }
  },

  /** O save da nuvem traz algo que o deste aparelho (load ou inspect) não tem? */
  cloudDiffers(cloudEntry, local) {
    return !!cloudEntry && (!local || differs(cloudEntry, local.state, local.savedAt));
  },

  /** cb() quando a nuvem guarda outro jogo e é preciso perguntar. Nada sobe para a nuvem até settle(). */
  onConflict(cb) { conflictListeners.add(cb); return () => conflictListeners.delete(cb); },
  /** { mine, cloud }, cada um { state, savedAt }, ou null. */
  get conflict() { return conflict && pending ? { mine: { state: JSON.parse(pending.json), savedAt: pending.savedAt }, cloud: conflict.cloud } : null; },

  /**
   * Escolha do jogador: 'mine' (o da nuvem vira cópia de segurança e este sobe) ou 'cloud' (o daqui vira cópia; devolve o da nuvem para abrir).
   * → { ok: true, state? } | { ok: false }: não coube a cópia de segurança e nada foi trocado.
   */
  settle(keep) {
    if (!conflict || !pending) return { ok: false };
    const { cloud: other, raw } = conflict;
    if (!setAside(keep === 'mine' ? raw : JSON.stringify(pending), keep === 'mine' ? 'nuvem' : 'trocado')) return { ok: false };
    conflict = null;
    if (keep !== 'mine') { pending = null; clearTimeout(timer); return { ok: true, state: other.state }; }
    setLink({ at: other.savedAt });
    openedAt = Math.max(openedAt, other.savedAt);
    lastAt = Math.max(lastAt, other.savedAt);
    pending = { ...pending, savedAt: Math.max(pending.savedAt, other.savedAt + 1) };
    if (put(KEY, JSON.stringify(pending))) lastRaw = JSON.stringify(pending);
    setStatus(idle());
    seen = null; // confere a nuvem mais uma vez antes de gravar por cima
    flush();
    return { ok: true };
  },

  /** Cópias de segurança deste aparelho, da mais nova para a mais velha: { key, why, at, raw, state | null, savedAt }. */
  copies(sim) {
    return copyKeys().map((c) => {
      const raw = read(c.key), entry = unpackRaw(raw);
      let state = null;
      try { if (entry) state = playable(sim, entry.state); } catch { /* não abre: fica só o texto bruto */ }
      return { ...c, raw, state, savedAt: entry ? entry.savedAt : 0 };
    });
  },
  /** Guarda um estado que não abriu, do jeito que veio. */
  keepBad(state) {
    try { const raw = JSON.stringify({ v: 1, savedAt: Date.now(), json: JSON.stringify(state) }); setAside(raw, 'ruim'); return raw; } catch { return null; }
  },

  onStatus(cb) {
    listeners.add(cb);
    try { cb(status); } catch { /* idem */ }
    return () => listeners.delete(cb);
  },

  /** Republicar a pagina recarrega quem esta com ela aberta: guarda o estado em memoria para voltar igual. */
  registerHot(getState) {
    try {
      const hot = window.claude && window.claude.hot;
      if (hot && hot.snapshot) hot.snapshot(() => ({ state: getState() || null }));
    } catch { /* sem recarga a quente */ }
  },

  /** O progresso em texto, para colar em outro aparelho ou no site. Sem `state`, vale o que está salvo. Sem save, null. */
  async exportText(state) {
    const entry = state ? { state, savedAt: Date.now() } : this.load();
    if (!entry) return null;
    const plain = new TextEncoder().encode(JSON.stringify({ savedAt: entry.savedAt, state: entry.state }));
    const zip = typeof CompressionStream === 'function';
    const body = zip ? await through(plain, new CompressionStream('deflate')) : plain;
    return `${TEXT_MARK}1.${zip ? 'z' : 't'}.${crc32(plain)}.${toBase64(body)}.fim`;
  },

  /**
   * Traz o progresso de um texto de exportText: confere, passa por sim.migrate e grava por cima do atual.
   * → { ok: true, state, savedAt, kept } | { ok: false, reason }. Com { dry: true } só confere, sem gravar.
   * Texto com defeito nunca encosta no save. kept = false: o navegador não deixou guardar, vale só até fechar.
   */
  async importText(text, { dry = false } = {}) {
    let entry;
    try { entry = await parseText(text); } catch (err) { return { ok: false, reason: err.message }; }
    if (dry) return { ok: true, ...entry, kept: false };
    return { ok: true, ...entry, kept: this.write(entry.state, { opening: true }) };
  },

  /** Inicia o jogo: start({ state }) se houver estado de antes de uma republicacao, senao start({}). */
  boot(start) {
    const hot = window.claude && window.claude.hot;
    if (hot && hot.ready) hot.ready((data) => start(data || {}));
    else start((hot && hot.data) || {});
  },
};
