#!/usr/bin/env python3
"""Teste de ponta a ponta do Legacy FC Web: joga pela interface, como uma pessoa, e diz se o jogo está jogável.

Uso:
  python3 tools/e2e.py                          # todos os cenários, quatro tamanhos, sem WebGL (--fast)
  python3 tools/e2e.py partida save             # só estes cenários
  python3 tools/e2e.py --size 416x537 --gl      # um tamanho, com a cena 3D
  python3 tools/e2e.py clube financas --encadear    # na mesma página, um depois do outro
  python3 tools/e2e.py --lista                  # o que cada cenário faz
  python3 tools/e2e.py preso --temporadas 3 --passos --sem-repetir   # rodada longa: cada passo aparece na hora em que termina
  python3 tools/e2e.py lances clima --gl --size 416x537              # o que só existe com a cena 3D
  python3 tools/e2e.py novo --juntar            # soma ao relatório do disco (várias rodadas ao mesmo tempo podem usar)

A bateria pega vaga na fila de navegadores da máquina (tools/fila.py) antes de abrir o Chrome.

O tutorial faz parte do jogo. Cada cenário joga de um dos dois jeitos (Jogo.tutor_modo): "pular", como quem já sabe (toca em
"Já sei jogar" ou na pausa do cartão), ou "seguir", como jogador novo (toca no que o auxiliar aponta, em Entendi ou em Me mostra).
Aviso do auxiliar antes de decisão cara, dilema, decisão do mundo, cena de corte e página do caderno do pai são respondidos por
Jogo.frente() sempre que um toque esbarra neles. Pergunta de sim ou não só é respondida onde o roteiro pede (Jogo.efeito).

Saída em out/e2e/: relatorio.json, uma folha de contato por cenário e tamanho, prints das falhas em falhas/.
Termina com código 1 se houver falha confirmada, 2 se o próprio roteiro não rodou. Guia: docs/TESTES.md.

O projeto é copiado para uma pasta temporária antes de começar (as frentes mexem nos arquivos o tempo todo); --vivo serve
a pasta do projeto direto. Nada do jogo é editado: o estado é lido embrulhando, de dentro da página, o save.write e o
mount das telas.
"""
import argparse, contextlib, hashlib, io, json, mimetypes, os, re, shutil, socket, subprocess, sys, tempfile, threading, time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from PIL import Image, ImageDraw, ImageFont, ImageStat
from playwright.sync_api import Error as PWError, sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fila import vaga  # fila de navegadores da máquina (tools/fila.py): no máximo 3 abertos ao mesmo tempo

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NODE = os.path.join(ROOT, "tools", "node_modules")
OUT = os.path.join(ROOT, "out", "e2e")
CDN = re.compile(r"^https://cdn\.jsdelivr\.net/npm/(@?[^@/]+(?:/[^@/]+)?)@[^/]+/(.+)$")
KEY = "legacyfc.save.v1"
SIZES = {"416x537": "dobrável fechado", "932x640": "dobrável aberto", "390x844": "celular", "1280x800": "computador"}
CHROME = ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--enable-webgl",
          "--autoplay-policy=no-user-gesture-required", "--mute-audio", "--disable-background-networking", "--disable-component-update", "--no-first-run"]

# O que o console diz e o que isso significa aqui.
QUIET_FAST = re.compile(r"Error creating WebGL context|Sem cena 3D")
QUIET_GL = re.compile(r"GL Driver Message|GPU stall|swiftshader|software WebGL|GroupMarkerNotSet", re.I)
LOUD_INFO = re.compile(r"Consulta .* falhou|Tela \".*\" indisponível|Save ilegível")     # o jogo engole o erro e só avisa


class Falha(Exception):
    """Algo que deveria acontecer no jogo não aconteceu."""


# ---------------------------------------------------------------- código que roda na página
NO_GL = """(() => { const g = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/i.test(t) ? null : g.call(this, t, ...a); }; })()"""
# main.js desiste da cena em 12 s; com WebGL por software numa máquina cheia isso é pouco. Só o teste espera mais.
PATIENT = """(() => { const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => st(f, ms === 12000 ? 150000 : ms, ...a); })()"""
# dentro de um iframe sem permissão, tocar em localStorage já lança erro
NO_DISK = """Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('acesso negado', 'SecurityError'); } })"""
SEED = """(() => { if (sessionStorage.getItem('e2e-seed')) return; sessionStorage.setItem('e2e-seed', '1');
  localStorage.setItem(%s, %s); })()"""

HOOK = r"""async () => {
  const at = (p) => import(new URL(p, location.href).href);
  const E = window.__e2e = { ctx: null, last: null, marca: Math.random(), writes: 0 };
  const [{ save }, sim, { varrer }, kit] = await Promise.all([at('js/save.js'), at('js/sim/index.js'), at('tools/fixtures/varredura.mjs'), at('js/ui/kit.js')]);
  Object.assign(E, { sim, varrer, kit });
  const write = save.write;
  save.write = function (s) { E.last = s; E.writes++; return write.call(save, s); };
  for (const id of ['club', 'squad', 'match', 'league', 'market']) {
    const screen = (await at(`js/ui/screens/${id}.js`)).default, mount = screen.mount;
    screen.mount = function (root, ctx) { E.ctx = ctx; E.screen = id; return mount.call(screen, root, ctx); };
  }
  E.state = () => (E.ctx ? E.ctx.state : E.last);
  try { E.tutor = await at('js/ui/screens/tutor.js'); } catch { E.tutor = null; }      // anotações do tutorial (trilha feita, parada, dispensada)
  E.memo = () => { try { return E.tutor && E.ctx ? JSON.parse(JSON.stringify(E.tutor.tutorMemo(E.ctx))) : null; } catch { return null; } };
}"""

SETTLE = r"""async (ms) => { const t0 = performance.now(), nap = (n) => new Promise((r) => setTimeout(r, n));
  await nap(40);
  while (performance.now() - t0 < ms) {
    const busy = document.getAnimations().some((a) => a.playState === 'running' && a.effect && a.effect.getComputedTiming().endTime !== Infinity
      && !a.effect.target?.closest?.('.toasts, .confetti, .wipe, .board, .cine'));
    if (!busy) return true;
    await nap(40);
  }
  return false; }"""

# Olha a tela: o que não dá para tocar, o que vazou, o que está escrito errado. Não deixa rastro (devolve a rolagem).
AUDIT = r"""() => {
  const W = innerWidth, H = innerHeight, out = { fora: [], coberto: [], rolagem: [], texto: [], cortado: [], pequeno: [] };
  const label = (el) => { const t = (el.getAttribute('aria-label') || el.innerText || el.value || '').trim().replace(/\s+/g, ' ').slice(0, 44);
    const d = Object.entries(el.dataset || {})[0]; const cls = typeof el.className === 'string' ? el.className.split(/\s+/)[0] : el.getAttribute('class') || '';
    return (el.id ? '#' + el.id : d ? `[data-${d[0].replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())}="${d[1]}"]` : el.tagName.toLowerCase() + (cls ? '.' + cls : '')) + (t ? ` "${t}"` : ''); };
  const visible = (el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const layers = [...document.querySelectorAll('.sheet-layer:not(.is-closing)')], top = layers[layers.length - 1] || null;
  const cine = document.querySelector('.cine:not(.is-out)');
  const tour = document.querySelector('.tt-layer:not(.is-away)');      // tutorial na tela: o resto está escurecido de propósito
  const scope = tour || top || document.body;
  const auto = /auto|scroll/;
  const chain = (el) => { const list = []; for (let p = el.parentElement; p && p !== document.documentElement; p = p.parentElement) { const c = getComputedStyle(p); list.push([p, auto.test(c.overflowX), auto.test(c.overflowY)]); if (c.position === 'fixed') break; } return list; };
  const kept = new Map();
  /** Traz para o meio só pelos roladores que uma pessoa consegue rolar. */
  const bring = (el) => { for (const [p, x, y] of chain(el)) { if (!x && !y) continue; if (!kept.has(p)) kept.set(p, [p.scrollLeft, p.scrollTop, p.style.scrollBehavior]);
    p.style.scrollBehavior = 'auto'; const a = el.getBoundingClientRect(), b = p.getBoundingClientRect();
    if (y && p.scrollHeight > p.clientHeight) p.scrollTop += a.top + a.height / 2 - (b.top + p.clientHeight / 2);
    if (x && p.scrollWidth > p.clientWidth) p.scrollLeft += a.left + a.width / 2 - (b.left + p.clientWidth / 2); } };
  const peek = document.querySelector('.panel')?.dataset.pos === 'peek' && !document.querySelector('.is-immersive .panel');
  const taps = [...scope.querySelectorAll('button, a[href], input, select, textarea, [role="button"], [role="switch"], [tabindex="0"]')];
  if (!cine) for (const el of taps) {
    if (!visible(el)) continue;
    if (peek && el.closest('.panel__scroll')) continue;           // painel recolhido de propósito
    if (el.closest('[inert]')) continue;                          // "só o jogo": o painel está fora de alcance de propósito
    let r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    if (!tour) bring(el);
    r = el.getBoundingClientRect();
    if (Math.min(r.width, r.height) < 32) {     // o toque pode pegar além do desenho (::after): mede com a ponta do dedo
      const x = r.left + r.width / 2, y = r.top + r.height / 2, mine = (a, b) => { const e = document.elementFromPoint(a, b); return e && (e === el || el.contains(e)); };
      const reach = (dx, dy) => { let n = 0; while (n < 24 && mine(x + dx * (n + 1), y + dy * (n + 1))) n++; return n; };
      const w = Math.max(r.width, reach(-1, 0) + reach(1, 0) + 1), t = r.height >= 32 ? r.height : reach(0, -1) + reach(0, 1) + 1;
      if (mine(x, y) && Math.min(w, t) < 32) out.pequeno.push(`${label(el)} pega ${Math.round(w)}×${Math.round(t)}`);
    }
    if (r.left < -1.5 || r.top < -1.5 || r.right > W + 1.5 || r.bottom > H + 1.5) {
      const box = chain(el).find(([, x, y]) => x || y)?.[0], big = r.height > (box ? box.clientHeight : H) * 0.9 || r.width > W;     // mais alto que a área rolável: basta o centro receber o toque
      if (!big) { out.fora.push(`${label(el)} em ${Math.round(r.left)},${Math.round(r.top)} até ${Math.round(r.right)},${Math.round(r.bottom)} (janela ${W}×${H})`); continue; }
    }
    const cx = Math.min(W - 1, Math.max(0, r.left + r.width / 2)), cy = Math.min(H - 1, Math.max(0, r.top + r.height / 2)), hit = document.elementFromPoint(cx, cy);
    if (hit && (el === hit || el.contains(hit) || (hit.closest('label') && hit.closest('label').contains(el)))) continue;
    if (hit && hit.closest('.toasts')) continue;
    if (hit && hit.closest('.tt-fab, .tt-mini') && !el.closest('.sheet__head')) { out.pequeno.push(`${label(el)} fica embaixo do rosto do auxiliar`); continue; }
    out.coberto.push(`${label(el)} embaixo de ${hit ? label(hit) : 'nada'}`);
  }
  for (const [p, [x, y, b]] of kept) { p.scrollLeft = x; p.scrollTop = y; p.style.scrollBehavior = b; }

  // rolagem de lado
  const page = document.scrollingElement;
  if (page.scrollWidth > W + 1) out.rolagem.push(`a página tem ${page.scrollWidth} px de largura numa janela de ${W}`);
  if (page.scrollHeight > H + 1 && getComputedStyle(page).overflowY !== 'hidden' && getComputedStyle(document.body).overflowY !== 'hidden') out.rolagem.push(`a página inteira rola na vertical: ${page.scrollHeight} px em ${H}`);
  for (const el of document.querySelectorAll('.panel__scroll, .sheet__body, .intro__scroll')) {
    if (visible(el) && el.scrollWidth > el.clientWidth + 1) {
      const lim = el.getBoundingClientRect().left + el.clientWidth;
      const who = [...el.querySelectorAll('*')].filter((x) => visible(x) && x.getBoundingClientRect().right > lim + 1).sort((a, b) => b.getBoundingClientRect().right - a.getBoundingClientRect().right)[0];
      out.rolagem.push(`${label(el).split(' ')[0]} rola de lado (${el.scrollWidth} px em ${el.clientWidth})${who ? ', por causa de ' + label(who) : ''}`);
    }
  }

  // texto quebrado, texto vazando da janela, botão que não cabe
  const broken = /\b(undefined|NaN|Infinity)\b|\[object |\$\{|(^|[\s(])null([\s,.)]|$)/;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const p = n.parentElement, t = n.textContent.trim();
    if (!t || !p || p.closest('script, style, noscript') || !visible(p)) continue;
    if (broken.test(t)) out.texto.push(`"${t.slice(0, 80)}" em ${label(p.closest('button, .card, .row') || p)}`);
    else if (/\d{11,}|\d[.,]\d{5,}|R\$\s*-?0[.,]00\d|−−|--\d/.test(t) && !p.closest('textarea, input, #backup-text')) out.texto.push(`número estranho "${t.slice(0, 80)}" em ${label(p.closest('button, .card, .row') || p)}`);
    if (p.closest('svg, .confetti, .wipe, .toasts')) continue;
    const g = document.createRange(); g.selectNodeContents(n);
    const r = g.getBoundingClientRect();
    if (r.width && (r.right > W + 2 || r.left < -2) && !chain(p).some(([q, x]) => x && q.scrollWidth > q.clientWidth)) out.cortado.push(`"${t.slice(0, 40)}" passa da janela (${Math.round(r.left)} a ${Math.round(r.right)} em ${W})`);
  }
  for (const el of scope.querySelectorAll('[aria-label]')) if (visible(el) && broken.test(el.getAttribute('aria-label'))) out.texto.push(`rótulo "${el.getAttribute('aria-label').slice(0, 80)}"`);
  for (const el of scope.querySelectorAll('.btn, .chip, .segmented > button')) if (visible(el) && el.scrollWidth > el.clientWidth + 2) out.cortado.push(`o texto não cabe em ${label(el)} (${el.scrollWidth} px em ${el.clientWidth})`);
  if (top && !tour) {      // toda folha precisa de uma saída à vista: fechar, um botão do rodapé ou uma resposta
    const exits = [...top.querySelectorAll('.sheet__head [aria-label="Fechar"], .sheet__actions .btn, [id^="event-option-"], [data-act="event-later"], [data-talk], [data-answer], .swap__f .btn')].filter((b) => !b.disabled && visible(b));
    if (!exits.length) out.coberto.push(`folha "${top.querySelector('.sheet__title')?.textContent || '?'}" sem nenhum botão de saída`);
  }
  for (const el of document.querySelectorAll('.panel__scroll, .sheet-layer:not(.is-closing) .sheet__body')) {      // conteúdo maior que a caixa e a caixa não rola
    if (!visible(el) || el.scrollHeight <= el.clientHeight + 6) continue;
    const oy = getComputedStyle(el).overflowY;
    if (!auto.test(oy)) { const inner = [...el.querySelectorAll('*')].some((x) => x.scrollHeight > x.clientHeight + 6 && auto.test(getComputedStyle(x).overflowY)); if (!inner) out.rolagem.push(`${label(el).split(' ')[0]} tem ${el.scrollHeight} px de conteúdo em ${el.clientHeight} e não rola (overflow-y: ${oy})`); }
  }
  if (tour) {      // o cartão do auxiliar precisa caber na janela e ter por onde sair
    const c = tour.querySelector('.tt-card').getBoundingClientRect();
    if (c.left < -1 || c.top < -1 || c.right > W + 1 || c.bottom > H + 1) out.fora.push(`cartão do tutorial em ${Math.round(c.left)},${Math.round(c.top)} até ${Math.round(c.right)},${Math.round(c.bottom)} (janela ${W}×${H})`);
    if (!tour.querySelector('.tt-card button:not(:disabled)')) out.coberto.push('cartão do tutorial sem nenhum botão: trilha sem saída');
  }
  for (const k of Object.keys(out)) out[k] = [...new Set(out[k])];
  return out;
}"""

# O estado contra ele mesmo, contra o save e contra o que a barra do topo mostra.
STATE = r"""() => {
  const E = window.__e2e, s = E && E.state && E.state();
  if (!s) return { bad: [], warn: [] };
  const r = E.varrer(s), json = JSON.stringify(s);
  // a varredura (tools/fixtures/varredura.mjs) ainda conhece o estádio só até o nível 5; vale o teto que a simulação informa
  r.bad = r.bad.filter((t) => { const m = /obra (\w+) fora da faixa 0 a \d+: (\d+)/.exec(t); if (!m) return true; let b = null; try { b = E.sim.listBuildings(s).find((x) => x.id === m[1]); } catch { /* fica null */ } return !(b && +m[2] <= b.maxLevel); });
  let saved = null, disk = true;
  try { disk = !!window.localStorage; } catch { disk = false; }      // o teste sem armazenamento
  if (!disk) return r;
  try { saved = JSON.parse(localStorage.getItem('legacyfc.save.v1')).json; } catch { /* fica null */ }
  if (!saved) r.bad.push('o save do aparelho sumiu ou está ilegível');
  else if (saved !== json && !document.querySelector('.is-immersive')) {
    const a = JSON.parse(saved), b = JSON.parse(json), diff = [];
    const cmp = (x, y, p) => { if (diff.length > 5 || Object.is(x, y)) return; if (x && y && typeof x === 'object' && typeof y === 'object') { for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) cmp(x[k], y[k], p ? p + '.' + k : k); } else diff.push(p); };
    cmp(a, b, '');
    if (diff.length) r.bad.push(`mudança que não foi salva: ${diff.slice(0, 5).join(', ')}`);
  }
  const hud = document.querySelector('.hud__money strong');
  if (hud && hud.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && hud.textContent !== E.kit.money(s.club.money)) r.bad.push(`a barra mostra ${hud.textContent} e o caixa é ${E.kit.money(s.club.money)}`);
  return r;
}"""

LIVE = r"""() => { const q = (x) => document.querySelector(x), s = window.__e2e.state(), m = s.match;
  const sheet = [...document.querySelectorAll('.sheet-layer:not(.is-closing) .sheet')].pop();
  return { relogio: q('.board__clock strong')?.textContent || null, placar: [...document.querySelectorAll('.board .score b')].map((b) => b.textContent),
    lances: document.querySelectorAll('.feed .ev').length, gols: document.querySelectorAll('.feed .ev--goal').length, legenda: q('.board__cap')?.textContent || '',
    folha: sheet ? sheet.querySelector('.sheet__title')?.textContent || '?' : null, fim: !!q('[data-act="close"]'), intervalo: !!q('[data-act="second"]'),
    corte: q('.cine:not(.is-out)')?.getAttribute('aria-label') || null, eventos: m ? m.events.length : -1, minuto: m ? m.minute : -1, vivo: !!q('.board'),
    troca: !!q('.sheet-layer--swap:not(.is-closing)'), aviso: !!q('.sheet-layer--alert:not(.is-closing)'), tutor: !!q('.tt-layer:not(.is-away)'), fala: !!q('.sheet-layer--talk:not(.is-closing)'),
    pausa: q('.livebar [data-act="pause"]')?.getAttribute('aria-label') === 'Continuar' }; }"""

# O cartão do auxiliar (tutor.js): o que ele pede e onde uma pessoa tocaria.
TUTOR = r"""() => { const l = document.querySelector('.tt-layer'); if (!l || l.classList.contains('is-away')) return null;
  const box = l.querySelector('.tt-card'), ring = l.querySelector('.tt-ring'), spot = l.dataset.mode === 'spot', r = ring.getBoundingClientRect(), W = innerWidth, H = innerHeight;
  const acts = [...box.querySelectorAll('button[data-act]')].filter((b) => !b.disabled && b.checkVisibility()).map((b) => b.dataset.act);
  let alvo = null;
  if (spot) for (const e of document.querySelectorAll('button:not(:disabled), [role="button"], [role="switch"], a[href]')) {
    if (e.closest('.tt-layer') || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
    const b = e.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
    if (b.width < 3 || b.height < 3 || x < r.left || x > r.right || y < r.top || y > r.bottom || x < 0 || y < 0 || x > W || y > H) continue;
    const hit = document.elementFromPoint(x, y);
    if (hit && (hit === e || e.contains(hit))) { alvo = [x, y, (e.getAttribute('aria-label') || e.innerText || e.id || '').trim().replace(/\s+/g, ' ').slice(0, 40)]; break; }
  }
  const c = box.getBoundingClientRect();
  return { modo: spot ? 'spot' : 'card', titulo: box.querySelector('h2')?.textContent || '', passo: box.querySelector('.tt-card__w')?.textContent || '', texto: box.querySelector('#tt-text')?.textContent || '', acts, alvo,
    furo: spot ? [r.left, r.top, r.right, r.bottom].map(Math.round) : null, cartao: [c.left, c.top, c.right, c.bottom].map(Math.round), fora: c.left < -1 || c.top < -1 || c.right > W + 1 || c.bottom > H + 1 }; }"""

# A folha de aviso que está por cima (pergunta de sim ou não, ou o auxiliar antes de uma decisão cara).
AVISO = r"""() => { const l = [...document.querySelectorAll('.sheet-layer:not(.is-closing)')].pop(); if (!l || !l.classList.contains('sheet-layer--alert')) return null;
  const b = [...l.querySelectorAll('.sheet__actions .btn')].filter((x) => !x.disabled);
  return { titulo: l.querySelector('.sheet__title')?.textContent || '', auxiliar: !!l.querySelector('.tt-gate'), texto: (l.querySelector('.sheet__body')?.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 200), botoes: b.map((x) => x.innerText.trim()) }; }"""

WHY = r"""(sel) => { let all; try { all = [...document.querySelectorAll(sel)]; } catch { return 'seletor inválido'; }
  if (!all.length) return 'não existe na tela';
  const vis = all.filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
  if (!vis.length) return 'existe, mas está escondido';
  const el = vis[0]; if (el.disabled) return 'está desabilitado';
  const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return `está fora da janela (${Math.round(x)},${Math.round(y)} em ${innerWidth}×${innerHeight})`;
  const h = document.elementFromPoint(x, y); if (h && !el.contains(h)) return `está coberto por <${h.tagName.toLowerCase()} class="${h.getAttribute('class') || ''}">`;
  return 'está visível, mas o toque não completou (animação sem fim ou página travada)'; }"""


# ---------------------------------------------------------------- servidor e cópia do projeto
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_GET(self):
        if self.path.startswith("/favicon"):
            self.send_response(204); self.end_headers(); return
        try:
            super().do_GET()
        except (BrokenPipeError, ConnectionResetError):
            pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


PARSE = r"""import { readFileSync } from 'node:fs'; import vm from 'node:vm';
const bad = []; for (const f of process.argv.slice(1)) { try { new vm.SourceTextModule(readFileSync(f, 'utf8')); } catch (e) { bad.push(f + ': ' + e.message); } }
console.log(JSON.stringify(bad));"""


def snapshot(vivo):
    """Copia o jogo para uma pasta temporária e confere se nenhum arquivo foi pego no meio de uma edição."""
    for tent in range(8):
        dest = ROOT if vivo else tempfile.mkdtemp(prefix="legacyfc-e2e-")
        if not vivo:
            for d in ("js", "css", "assets", "icons", "tools/fixtures", "dev"):
                if os.path.isdir(os.path.join(ROOT, d)):
                    shutil.copytree(os.path.join(ROOT, d), os.path.join(dest, d))
            for f in ("index.html", "sw.js", "manifest.webmanifest"):
                if os.path.isfile(os.path.join(ROOT, f)):
                    shutil.copy(os.path.join(ROOT, f), dest)
        js = sorted(os.path.join(b, f) for b, _, fs in os.walk(os.path.join(dest, "js")) for f in fs if f.endswith(".js"))
        r = subprocess.run(["node", "--experimental-vm-modules", "--no-warnings", "--input-type=module", "-e", PARSE, *js], capture_output=True, text=True)
        bad = json.loads(r.stdout or "[]")
        if not bad:
            liga = os.path.join(ROOT, "tools", "check-imports.mjs")
            if os.path.isfile(liga):
                sw = os.path.join(dest, "sw.js")
                r = subprocess.run(["node", liga, os.path.join(dest, "js"), *([sw] if os.path.isfile(sw) else [])], capture_output=True, text=True)
                if r.returncode:
                    bad = [l.strip() for l in (r.stdout + r.stderr).splitlines() if "ERRO" in l] or [(r.stdout + r.stderr).strip()[-400:]]
        if not bad:
            sig = hashlib.sha1()
            for f in js + sorted(os.path.join(dest, "css", c) for c in os.listdir(os.path.join(dest, "css"))):
                sig.update(open(f, "rb").read())
            return dest, sig.hexdigest()[:10], []
        print(f"  arquivo ou import quebrado (edição no meio?), tento de novo em 15 s: {bad[0].replace(dest + '/', '')}")
        if tent < 7:
            if not vivo:
                shutil.rmtree(dest, ignore_errors=True)
            time.sleep(15)
    return dest, "quebrado", [b.replace(dest + "/", "") for b in bad]


# ---------------------------------------------------------------- uma pessoa jogando
class Jogo:
    def __init__(self, run, size, cenario):
        self.run, self.size, self.cenario = run, size, cenario
        self.w, self.h = map(int, size.split("x"))
        self.base, self.sem_rede = run.base, False
        self.k = run.a.devagar * (4 if run.gl else 1)       # folga dos limites de tempo
        self.passos, self.fotos, self.notas, self.log = [], [], [], []
        self.ctx = self.page = None
        self.lido = 0
        self.dilemas = 0
        self.corrente = None
        self.flagras = []
        self.caderno = True            # página nova do caderno do pai: frente() abre e guarda
        self.tutor_modo = "pular"      # "pular": dispensa o auxiliar como quem já sabe jogar; "seguir": faz o que ele pede, como jogador novo
        self.tutor_visto = {}
        self.trilha = []               # passos do tutorial que apareceram, na ordem
        self.avisos_aux = []           # avisos do auxiliar antes de decisão cara
        self.respostas = []            # tudo o que o jogo perguntou e foi respondido (dilema, aviso, coletiva…)

    # ---------- página ----------
    def abrir(self, estado=None, continuar=True, sem_disco=False, sem_som=False, titulo=True):
        """Abre o jogo numa página nova. estado: tipo de preparar.mjs, pacote pronto (str JSON) ou None para começar sem save."""
        if self.ctx:
            self.ctx.close()
        mobile = self.w < 1200
        self.ctx = self.run.browser.new_context(viewport={"width": self.w, "height": self.h}, device_scale_factor=self.run.a.scale, is_mobile=mobile, has_touch=mobile, locale="pt-BR",
                                                reduced_motion="reduce" if self.run.a.calmo else "no-preference")
        self.ctx.add_init_script(PATIENT if self.run.gl else NO_GL)
        if sem_som:
            self.ctx.route("**/assets/audio/**", lambda r: r.abort())
        if sem_disco:
            self.ctx.add_init_script(NO_DISK)
        if estado:
            pack = estado if estado.startswith("{") else self.run.estado(estado)
            self.ctx.add_init_script(SEED % (json.dumps(KEY), json.dumps(pack)))
        p = self.page = self.ctx.new_page()
        p.set_default_timeout(15000 * self.k)
        self.ctx.route(re.compile(r"^https?://(?!127\.0\.0\.1|localhost)"), self.cdn)      # no contexto: pega também o service worker
        p.on("console", self.on_console)
        p.on("pageerror", lambda e: self.log.append(("erro", "erro de página", self.limpa(f"{e}\n{getattr(e, 'stack', '') or ''}"))))
        p.on("requestfailed", lambda r: "ERR_ABORTED" not in (r.failure or "") and not self.sem_rede and not (sem_som and "/assets/audio/" in r.url) and self.log.append(("erro", "arquivo não carregou", f"{self.limpa(r.url)} {r.failure}")))
        p.on("response", lambda r: r.status >= 400 and "favicon.ico" not in r.url and self.log.append(("erro", "arquivo não carregou", f"{self.limpa(r.url)} HTTP {r.status}")))
        p.on("crash", lambda: self.log.append(("erro", "página", "a aba caiu")))
        p.goto(self.base + ("index.html" if self.base == self.run.base else "") + self.run.a.consulta)      # --consulta '?escala=real' liga uma chave do endereço
        if titulo:      # titulo=False: o roteiro espera outra tela (save que não abre)
            self.titulo(bool(estado) and continuar)

    def titulo(self, continuar):
        self.espera("() => document.querySelector('#btn-new')", 40, "a tela de título não apareceu")
        self.page.evaluate(HOOK)
        if continuar:
            self.tap("#btn-continue", "Continuar")
            self.no_clube()

    def recarregar(self, continuar=True):
        self.page.reload()
        self.titulo(continuar)

    def no_clube(self):
        self.espera("() => window.__e2e.ctx && document.querySelector('.shell:not([hidden]) .panel__root > *')", 170 if self.run.gl else 40, "o jogo não abriu depois do título")
        if self.run.gl and self.page.evaluate("() => document.documentElement.classList.contains('no-scene')"):
            raise Falha("a cena 3D não carregou e o jogo caiu na reserva sem WebGL")

    def cdn(self, route):
        if self.sem_rede:
            return route.abort()
        m = CDN.match(route.request.url)
        f = os.path.join(NODE, m.group(1), m.group(2)) if m else ""
        if os.path.isfile(f):
            ct = "application/javascript" if f.endswith((".js", ".mjs")) else mimetypes.guess_type(f)[0]
            return route.fulfill(path=f, content_type=ct, headers={"access-control-allow-origin": "*"})
        self.log.append(("erro", "endereço externo", "o jogo pediu " + route.request.url))
        route.abort()

    def limpa(self, t):
        return re.sub(r"\?[^\s:)]*", "", str(t).replace(self.base, "")).strip()[:700]

    def on_console(self, m):
        t = m.text
        if (QUIET_GL if self.run.gl else QUIET_FAST).search(t) or "Failed to load resource" in t:
            return
        loc = m.location or {}
        onde = f"  @ {self.limpa(loc.get('url', ''))}:{loc.get('lineNumber', 0) + 1}" if loc.get("url") else ""
        if m.type == "error" or LOUD_INFO.search(t):
            self.log.append(("erro", "console", self.limpa(t) + onde))
        elif m.type == "warning":
            self.log.append(("aviso", "console", self.limpa(t) + onde))

    # ---------- olhos ----------
    def js(self, code, arg=None):
        return self.page.evaluate(code, arg)

    def S(self, expr):
        """Expressão sobre o estado vivo: S('s.season.round'). `sim` também está disponível."""
        return self.page.evaluate("(x) => new Function('s', 'sim', 'ctx', 'return (' + x + ')')(__e2e.state(), __e2e.sim, __e2e.ctx)", expr)

    def tem(self, sel):
        return self.page.locator(sel).locator("visible=true").count() > 0

    def texto(self, sel):
        return re.sub(r"\s+", " ", self.page.locator(sel).locator("visible=true").first.inner_text()).strip()

    def espera(self, cond, limite=15, senao="condição não aconteceu", arg=None):
        """Espera uma função JS dar verdadeiro. limite em segundos, já com a folga do modo."""
        fim = time.time() + limite * (self.k if limite < 100 else 1)
        while True:
            try:
                r = self.page.evaluate(cond, arg)
            except PWError as e:
                if "Execution context" not in str(e) and "navigat" not in str(e):
                    raise
                r = None
            if r:
                return r
            if time.time() > fim:
                raise Falha(senao)
            self.page.wait_for_timeout(80)

    def igual(self, a, b, que):
        if a != b:
            raise Falha(f"{que}: esperava {b!r}, veio {a!r}")

    def confere(self, cond, que):
        if not cond:
            raise Falha(que)

    def nota(self, t):
        if t not in self.notas:
            self.notas.append(t)

    # ---------- mãos ----------
    def clicar(self, loc, ms):
        """Toque do Playwright. Numa máquina cheia ele pode estourar o tempo DEPOIS de o toque entrar: aí vale como feito, para não tocar duas vezes."""
        try:
            loc.evaluate("(el) => { window.__toque = false; el.addEventListener('click', () => { window.__toque = true; }, { capture: true, once: true }); }", timeout=ms)
            loc.click(timeout=ms)
        except PWError:
            if not self.js("() => window.__toque === true"):
                raise
            self.js("() => { window.__toque = false; }")

    def tap(self, sel, que=None, limite=14):
        """Toca de verdade (visível, parado, sem nada por cima). Dilema que abrir no meio é respondido antes."""
        fim = time.time() + limite * self.k
        while True:
            try:
                self.clicar(self.page.locator(sel).locator("visible=true").first, 3500 * self.k)
                return
            except PWError:
                pass
            if self.frente():
                continue
            if time.time() > fim:
                raise Falha(f"não deu para tocar em {que or sel}: {self.js(WHY, sel)}")

    def assentar(self, ms=1300):
        self.js(SETTLE, int(ms * self.k))

    def pular(self):
        try:
            self.page.locator(".cine:not(.is-out)").first.click(timeout=1500 * self.k)
            return True
        except PWError:
            return False

    def folha(self):
        """Título da folha aberta em cima de tudo, ou None."""
        return self.js("() => [...document.querySelectorAll('.sheet-layer:not(.is-closing) .sheet')].pop()?.querySelector('.sheet__title')?.textContent ?? null")

    def abre_folha(self, titulo=None, limite=8):
        ver = "(t) => { const s = [...document.querySelectorAll('.sheet-layer:not(.is-closing) .sheet')].pop(), x = s && (s.querySelector('.sheet__title')?.textContent || '?'); return x && (!t || x.toLowerCase().includes(t.toLowerCase())) && x; }"
        try:       # com outra folha já aberta embaixo, é preciso esperar pelo título certo
            for _ in range(4):      # o auxiliar pode avisar antes de a folha pedida abrir
                self.page.wait_for_timeout(250)
                if not (self.js(AVISO) or {}).get("auxiliar") or (titulo and titulo.lower() in (self.folha() or "").lower()) or not self.aviso():
                    break
            t = self.espera(ver, limite, "", titulo)
        except Falha:
            t = self.folha()
            if t is None:
                raise Falha(f"a folha {titulo or ''} não abriu")
        if titulo and titulo.lower() not in t.lower():
            raise Falha(f'esperava a folha "{titulo}" e abriu "{t}"')
        self.assentar()
        return t

    def fecha_folha(self):
        antes = self.js("() => document.querySelectorAll('.sheet-layer:not(.is-closing)').length")
        if not antes:
            return
        sel = '.sheet-layer:not(.is-closing) .sheet__head [aria-label="Fechar"]'
        if self.tem(sel):
            self.page.locator(sel).locator("visible=true").last.click()
        else:
            self.page.keyboard.press("Escape")
        self.espera("(n) => document.querySelectorAll('.sheet-layer:not(.is-closing)').length < n", 6, "a folha não fechou", antes)

    def acao(self, rotulo, limite=14):
        """Botão do rodapé da folha de cima, pelo texto."""
        sel = f'.sheet-layer:not(.is-closing) .sheet__actions .btn:has-text("{rotulo}")'
        fim = time.time() + limite * self.k
        while True:
            try:
                self.clicar(self.page.locator(sel).locator("visible=true").last, 3000 * self.k)
                return
            except PWError:
                if time.time() > fim:
                    raise Falha(f'não deu para tocar em "{rotulo}" na folha "{self.folha()}": {self.js(WHY, ".sheet-layer:not(.is-closing) .sheet__actions .btn")}')

    # ---------- o que o jogo põe na frente ----------
    def tutor(self):
        """O cartão do auxiliar que está na tela, ou None."""
        return self.js(TUTOR)

    def tutor_passo(self, modo=None):
        """Auxiliar apontando: segue o que ele pede (jogador novo) ou dispensa (quem já sabe). Devolve True se mexeu."""
        t = self.js(TUTOR)
        if not t:
            return False
        modo = modo or self.tutor_modo
        nome = f"{t['passo']}: {t['titulo']}"
        if nome not in self.trilha:
            self.trilha.append(nome)
        if t["fora"]:
            self.problema("fora da janela", f"cartão do tutorial \"{t['titulo']}\" em {t['cartao']} numa janela de {self.w}×{self.h}")
        if not t["acts"]:
            raise Falha(f"tutorial sem saída: o cartão \"{t['titulo']}\" não tem botão nenhum")
        card = ".tt-layer:not(.is-away) .tt-card "
        def bot(act):
            self.page.locator(f'{card}[data-act="{act}"]').first.click(timeout=4000 * self.k)
        if modo == "pular":
            act = "tour-out" if "tour-out" in t["acts"] else "tour-pause"
            bot(act)
            self.espera("() => !document.querySelector('.tt-layer:not(.is-away)')", 6, f"o tutorial não saiu da tela depois de \"{'Já sei jogar' if act == 'tour-out' else 'Parar o tutorial'}\"")
            self.nota(f"tutorial dispensado em \"{t['titulo']}\" ({'Já sei jogar' if act == 'tour-out' else 'pausa'})")
            return True
        n = self.tutor_visto[nome] = self.tutor_visto.get(nome, 0) + 1
        if n > 9:
            raise Falha(f"tutorial sem saída: o passo \"{nome}\" não anda nem tocando no alvo, nem em Me mostra, nem em Pular")
        try:
            if "tour-ok" in t["acts"]:
                bot("tour-ok")
            elif t["alvo"] and n <= 3:
                self.page.mouse.click(t["alvo"][0], t["alvo"][1])       # o dedo no lugar que o auxiliar aponta
            elif "tour-show" in t["acts"] and n <= 5:
                if n == 4:
                    self.nota(f"tutorial \"{nome}\": tocar no alvo ({(t['alvo'] or ['', '', 'sem botão no recorte'])[2]}) não avançou; usei Me mostra")
                bot("tour-show")
            elif "tour-skip" in t["acts"]:
                self.nota(f"tutorial \"{nome}\": não avançou com o toque; pulei o passo")
                bot("tour-skip")
            else:
                bot("tour-pause")
        except PWError as e:
            if n > 6:
                raise Falha(f"tutorial: não deu para tocar no cartão \"{nome}\": {str(e).splitlines()[0][:160]}")
        fim = time.time() + 1.6 * min(self.k, 3)      # uma pessoa espera o cartão mudar antes de tocar de novo
        while time.time() < fim:
            self.page.wait_for_timeout(120)
            d = self.js("() => { const l = document.querySelector('.tt-layer'); return !l || l.classList.contains('is-away') ? '' : (l.querySelector('.tt-card__w')?.textContent || '') + ': ' + (l.querySelector('h2')?.textContent || ''); }")
            if d != nome:
                break
        return True

    def problema(self, tipo, texto):
        """Anota uma falha no passo corrente sem interromper."""
        if self.corrente is not None:
            self.corrente["falhas"].append({"tipo": tipo, "texto": texto})
        else:
            self.nota(f"{tipo}: {texto}")

    def aviso(self, seguir=True, confirmar=None):
        """Folha de aviso por cima: o auxiliar antes da decisão cara (segue mesmo assim, ou aceita o atalho) ou pergunta de sim/não.
        confirmar: None deixa a pergunta de sim/não para o roteiro; True confirma; False cancela. Devolve True se respondeu."""
        a = self.js(AVISO)
        if not a:
            return False
        if not a["botoes"]:
            raise Falha(f'aviso "{a["titulo"]}" sem botão: tela sem saída')
        if a["auxiliar"]:
            self.avisos_aux.append(a["titulo"]); self.respostas.append(f'aviso do auxiliar: {a["titulo"]}')
            self.nota(f'aviso do auxiliar: "{a["titulo"]}" ({a["botoes"][0]} / {a["botoes"][-1]})')
            if self.corrente is not None:
                self.assentar(); self.vistoria(f'aviso "{a["titulo"]}"')
            qual = 0 if seguir else len(a["botoes"]) - 1
        elif confirmar is None:
            return False
        else:
            self.respostas.append(f'pergunta: {a["titulo"]}')
            qual = len(a["botoes"]) - 1 if confirmar else 0
        self.js("() => { const l = [...document.querySelectorAll('.sheet-layer--alert:not(.is-closing)')].pop(); if (l) l.dataset.e2eAviso = '1'; }")      # outra folha pode abrir assim que esta fechar
        self.page.locator('.sheet-layer--alert[data-e2e-aviso="1"]:not(.is-closing) .sheet__actions .btn:not([disabled])').nth(qual).click(timeout=5000 * self.k)
        self.espera("() => !document.querySelector('.sheet-layer--alert[data-e2e-aviso=\"1\"]:not(.is-closing)')", 8, f'o aviso "{a["titulo"]}" não fechou')
        self.page.wait_for_timeout(int(300 * min(self.k, 2)))
        return True

    def efeito(self, cond, arg=None, limite=12, que="o toque não teve efeito"):
        """Espera o efeito de um toque (JS verdadeiro), respondendo ao aviso do auxiliar (segue mesmo assim) e à pergunta de sim ou não (confirma) que ele abrir."""
        fim = time.time() + limite * self.k
        while not self.page.evaluate(cond, arg):
            if not self.aviso(confirmar=True) and time.time() > fim:
                raise Falha(que)
            self.page.wait_for_timeout(120)

    def frente(self):
        """Resolve o que estiver por cima da tela e não foi o roteiro que abriu: aviso do auxiliar, tutorial, dilema, cena de corte."""
        try:
            if self.aviso():
                return True
            if self.tutor_passo():
                return True
        except PWError:
            return False
        if self.dilema():
            return True
        if self.pagina():
            return True
        return bool(self.tem(".cine:not(.is-out)") and self.pular())

    def pagina(self):
        """Página nova do caderno do pai (js/ui/screens/legacy.js): abre o envelope e guarda a página. Uma etapa por chamada."""
        if not self.caderno:
            return False
        for act in ("page-open", "page-keep"):
            b = self.page.locator(f'.sheet-layer--legado:not(.is-closing) [data-act="{act}"]').locator("visible=true")
            if b.count():
                if self.corrente is not None:
                    self.assentar(); self.vistoria("caderno do pai: " + ("página lacrada" if act == "page-open" else "página aberta"))
                try:
                    b.first.click(timeout=3000 * self.k)
                except PWError:
                    return False
                self.page.wait_for_timeout(350)
                if act == "page-keep":
                    self.respostas.append("caderno do pai: página guardada"); self.nota("caderno do pai: página nova aberta e guardada")
                return True
        return False

    def dilema(self, qual=None):
        """Responde a decisão aberta (dilema da história ou do mundo), se houver. Alterna as opções; a travada pelo caixa não conta."""
        if not self.page.locator(".sheet-layer:not(.is-closing) #event-option-0").locator("visible=true").count():
            return False
        titulo = self.folha()
        eid = self.S("s.pendingEvent ? String(s.pendingEvent.id) : ''")
        self.seguidas = getattr(self, "seguidas", [])
        self.seguidas = (self.seguidas + [titulo])[-6:]
        if len(self.seguidas) == 6 and len(set(self.seguidas)) == 1:
            raise Falha(f'a decisão "{titulo}" reabre sem parar: apareceu seis vezes seguidas')
        ops = self.js("() => [...document.querySelectorAll('.sheet-layer:not(.is-closing) [id^=\"event-option-\"]')].map((b) => [b.id, b.disabled, b.innerText.trim().replace(/\\s+/g, ' ').slice(0, 70)])")
        livres = [o for o in ops if not o[1]]
        self.assentar()
        self.vistoria(f'dilema "{titulo}"')
        self.dilemas += 1
        fechou = "() => { const s = [...document.querySelectorAll('.sheet-layer:not(.is-closing) .sheet')].pop(); return !s || !s.querySelector('#event-option-0'); }"
        if not livres:      # nada cabe no caixa: tem que existir "Decidir depois"
            if not self.tem('[data-act="event-later"]'):
                raise Falha(f'dilema "{titulo}": todas as {len(ops)} opções travadas e nenhum "Decidir depois": tela sem saída')
            self.page.locator('[data-act="event-later"]').click()
            self.espera(fechou, 8, f'o dilema "{titulo}" não fechou em "Decidir depois"')
            self.nota(f'dilema adiado (nada cabia no caixa): "{titulo}"'); self.respostas.append(f"dilema adiado: {titulo}")
            self.adiados = getattr(self, "adiados", 0) + 1
            return True
        o = livres[(self.dilemas if qual is None else qual) % len(livres)]
        self.page.locator("#" + o[0]).click()
        fim = time.time() + 10 * self.k
        while not self.js(fechou):      # o auxiliar pode avisar antes de a escolha valer
            if not self.aviso() and time.time() > fim:
                raise Falha(f'o dilema "{titulo}" não fechou depois da escolha "{o[2]}"')
            self.page.wait_for_timeout(120)
        self.page.wait_for_timeout(int(450 * min(self.k, 2)))
        self.respostas.append(f"dilema [{eid}]: {titulo} ({len(ops)} opções)")
        if self.S("!!s.pendingEvent") and self.S("s.pendingEvent.title") == titulo and not self.tem(".sheet-layer:not(.is-closing)"):
            aviso = self.js("() => [...document.querySelectorAll('.toast')].pop()?.innerText || ''")
            self.nota(f'dilema "{titulo}": a opção "{o[2]}" foi recusada ({aviso.strip()}) e a pergunta sumiu da tela sem resposta')
            self.js("() => __e2e.ctx.askPending ? __e2e.ctx.askPending() : __e2e.ctx.commit()")
            self.espera("() => document.querySelector('.sheet-layer:not(.is-closing) #event-option-0')", 8, f'o dilema "{titulo}" ficou pendente e não voltou à tela')
            return True
        if self.tem('.sheet-layer:not(.is-closing) .sheet__actions .btn:has-text("Continuar")'):
            self.vistoria(f'resultado de "{titulo}"', estado=False)      # a escolha só é gravada quando esta folha fecha
            self.acao("Continuar")
            self.espera("() => !document.querySelector('.sheet-layer:not(.is-closing)')", 6, f'o resultado do dilema "{titulo}" não fechou')
        self.nota(f'dilema respondido: "{titulo}" ({len(ops)} opções{", " + str(len(ops) - len(livres)) + " travada(s)" if len(livres) < len(ops) else ""})')
        return True

    def livre(self):
        """Tela livre: dispensa (ou segue) o tutorial, responde avisos e dilemas pendentes (eles abrem 350 ms depois do commit) e fecha o que sobrou."""
        for _ in range(12):
            if self.S("!!s.pendingEvent") and not self.tem(".is-immersive") and not getattr(self, "adiados", 0):
                try:
                    self.espera("() => document.querySelector('.sheet-layer:not(.is-closing) #event-option-0') || document.querySelector('.tt-layer:not(.is-away)')", 4)
                except Falha:
                    pass
            if not self.frente():
                break
        for _ in range(5):
            if self.folha() is None:
                break
            if not self.frente():
                self.fecha_folha()
        self.adiados = 0
        self.frente()
        if self.caderno:      # página nova do caderno do pai: chega sozinha 1,3 s depois de a tela ficar livre. Espera por ela uma vez por rodada, para não aparecer no meio do passo seguinte
            try:
                bat = self.S("(typeof sim.legacyInfo === 'function' && sim.legacyInfo(s) && sim.legacyInfo(s).page && !s.match) ? [s.club.name, s.season.number, s.season.round, s.season.over ? 1 : 0].join('|') : ''")
            except PWError:
                bat = ""
            if bat and bat != getattr(self, "_batida", None) and not self.tem(".is-immersive") and not self.js(TUTOR):
                self._batida = bat
                try:
                    self.espera("() => document.querySelector('.sheet-layer--legado:not(.is-closing)')", 3)
                except Falha:
                    pass
                for _ in range(3):
                    if not self.pagina():
                        break

    def aba(self, id_):
        self.livre()
        self.tap("#tab-" + id_, "aba " + id_)
        self.espera("(id) => document.querySelector('#tab-' + id)?.getAttribute('aria-current') === 'page' && document.querySelector('.panel__root > *') && __e2e.screen === id", 15, f"a aba {id_} não abriu", id_)
        self.assentar()

    # ---------- segurar a bola ----------
    def segurar(self):
        """Pausa a partida para olhar a tela com calma. Devolve True se fui eu que pausei."""
        return self.js("""() => { const b = document.querySelector('.livebar [data-act="pause"]'), open = document.querySelector('.sheet-layer:not(.is-closing)');
          if (!b || open || b.getAttribute('aria-label') === 'Continuar') return false; b.click(); return true; }""")

    def soltar(self):
        self.js("""() => { const b = document.querySelector('.livebar [data-act="pause"]'); if (b && b.getAttribute('aria-label') === 'Continuar') b.click(); }""")

    # ---------- passos ----------
    def vistoria(self, onde=None, estado=True):
        """Tudo o que se confere em qualquer tela. Acha e anota; não interrompe. estado=False: só a tela (o jogo ainda vai gravar)."""
        st = self.corrente
        if st is None:
            return
        pre = f"{onde}: " if onde else ""
        self.assentar(5000)          # medir folha subindo acusaria botão fora da janela; parada, volta na hora
        a = self.js(AUDIT)
        if a["fora"] or a["coberto"]:      # uma folha pode ter começado a subir bem na hora da medida (a página do caderno chega sozinha): só vale o que continuar assim
            self.page.wait_for_timeout(900); self.assentar(5000)
            a = self.js(AUDIT)
        for k, nome in (("fora", "fora da janela"), ("coberto", "não dá para tocar"), ("rolagem", "rolagem de lado"), ("texto", "texto quebrado")):
            for t in a[k][:6]:
                st["falhas"].append({"tipo": nome, "texto": pre + t})
        for t in a["cortado"][:6]:
            st["avisos"].append({"tipo": "texto cortado", "texto": pre + t})
        for t in a["pequeno"][:4]:
            st["avisos"].append({"tipo": "alvo pequeno", "texto": pre + t})
        e = self.js(STATE) if estado else {"bad": [], "warn": []}
        if any("não foi salva" in t or "a barra mostra" in t for t in e["bad"]):      # a tela pode estar no meio de uma reação (a conversa grava 1,2 s depois da fala): só vale se continuar assim
            self.page.wait_for_timeout(1900); self.assentar(2500)
            e = self.js(STATE)
        for t in e["bad"][:8]:
            st["falhas"].append({"tipo": "estado", "texto": pre + t})
        for t in e["warn"][:4]:
            st["avisos"].append({"tipo": "estado", "texto": t})
        if (any(a[k] for k in ("fora", "coberto", "rolagem", "texto")) or e["bad"]) and len(self.flagras) < 14:      # o print da hora, não o do fim do passo
            nome = f"{self.cenario}-{self.size}-{self.run.modo}-flagra-{len(self.flagras) + 1:02d}-{slug(onde or st['nome'])}.jpg"
            try:
                d = os.path.join(OUT, "falhas"); os.makedirs(d, exist_ok=True)
                self.page.screenshot(path=os.path.join(d, nome), type="jpeg", quality=85, timeout=30000 * self.k)
                self.flagras.append(nome); st.setdefault("flagras", []).append("out/e2e/falhas/" + nome)
            except PWError:
                pass

    def console(self):
        novos, self.lido = self.log[self.lido:], len(self.log)
        for grau, tipo, t in novos:
            self.corrente["falhas" if grau == "erro" else "avisos"].append({"tipo": tipo, "texto": t})

    def foto(self, nome, ok=True):
        try:
            img = Image.open(io.BytesIO(self.page.screenshot(type="jpeg", quality=82, timeout=60000 * self.k))).convert("RGB")
        except PWError as e:
            self.nota(f"sem print de {nome}: {str(e).splitlines()[0]}")
            return None
        self.fotos.append((nome, ok, img))
        return img

    @contextlib.contextmanager
    def passo(self, nome, essencial=False, vistoria=True, foto=True):
        """Um passo do roteiro: mede o tempo, olha a tela, junta erros de console e tira print. Falha comum não para o cenário."""
        st = self.corrente = {"nome": nome, "ok": True, "ms": 0, "falhas": [], "avisos": []}
        t0, parou, preso = time.time(), None, False
        try:
            yield st
            preso = self.segurar()
            self.assentar()
            if vistoria:
                self.vistoria()
        except Falha as e:
            st["falhas"].append({"tipo": "passo", "texto": str(e)}); parou = e
        except PWError as e:
            st["falhas"].append({"tipo": "passo", "texto": "navegador: " + str(e).splitlines()[0][:300]}); parou = e
        except (KeyError, TypeError, ValueError, IndexError, AttributeError) as e:      # erro do próprio roteiro: anota e segue
            import traceback
            onde = [f"{f.lineno} {f.name}" for f in traceback.extract_tb(e.__traceback__)][-3:]
            st["falhas"].append({"tipo": "roteiro", "texto": f"ERRO DA FERRAMENTA (não é defeito do jogo): {type(e).__name__}: {str(e)[:200]} em {' > '.join(onde)}"}); parou = Falha(str(e))
        st["ms"] = round((time.time() - t0) * 1000)
        self.console()
        for k in ("falhas", "avisos"):
            vistos = set()
            st[k] = [f for f in st[k] if not ((f["tipo"], f["texto"]) in vistos or vistos.add((f["tipo"], f["texto"])))]
        st["ok"] = not st["falhas"]
        if foto or not st["ok"]:
            img = self.foto(nome, st["ok"])
            if img and not st["ok"]:
                d = os.path.join(OUT, "falhas"); os.makedirs(d, exist_ok=True)
                f = f"{self.cenario}-{self.size}-{self.run.modo}-{slug(nome)}.jpg"
                img.save(os.path.join(d, f), quality=88); st["print"] = "out/e2e/falhas/" + f
        self.passos.append(st)
        self.corrente = None
        if self.run.a.passos:      # rodada longa: o que já aconteceu, sem esperar o cenário acabar
            print(f"      {time.strftime('%H:%M:%S')} {'ok' if st['ok'] else 'X '} {nome} ({st['ms'] / 1000:.0f} s)" + "".join(f"\n          {f['tipo']}: {f['texto'][:240]}" for f in st["falhas"][:4]), flush=True)
        if preso:
            self.soltar()
        if parou is not None:
            if essencial:
                raise Parou(nome) from parou
            self.recuperar()

    def recuperar(self):
        """Depois de uma falha, volta para um lugar conhecido, para o resto do cenário ainda valer."""
        try:
            for _ in range(6):
                if self.folha() is None and not self.js(TUTOR):
                    break
                if not self.frente() and not self.aviso(confirmar=False):
                    self.fecha_folha()
            if self.tem("#watch-back"):
                self.tap("#watch-back")
        except (Falha, PWError):
            pass

    # ---------- partida ----------
    def jogar_ate(self, alvo, limite=None, pular=True):
        """Assiste até 'gol', 'intervalo', 'fim' ou um minuto. Acusa partida travada quando nada anda na tela."""
        g0 = self.js(LIVE)["gols"]
        self.soltar()
        if isinstance(alvo, int):      # em 4× um minuto dura 32 ms: quem segura no minuto certo é a própria página
            self.js("""(m) => { const id = setInterval(() => { const c = parseInt(document.querySelector('.board__clock strong')?.textContent), b = document.querySelector('.livebar [data-act="pause"]');
              if (!document.querySelector('.board')) clearInterval(id); else if (c >= m && b) { clearInterval(id); if (b.getAttribute('aria-label') !== 'Continuar') b.click(); } }, 25); }""", alvo)
        fim = time.time() + (limite or (900 if self.run.gl else 150)) * self.run.a.devagar
        trava = (150 if self.run.gl else 25) * self.run.a.devagar
        sinal, desde, maior, troca_desde = None, time.time(), 0, None
        while True:
            v = self.js(LIVE)
            if not v["troca"]:
                troca_desde = None
            agora = (v["relogio"], v["lances"], v["eventos"], v["corte"], v["folha"], v["legenda"])
            if agora != sinal:
                sinal, desde = agora, time.time()
            m = re.match(r"(\d+)(?:\+(\d+))?'", v["relogio"] or "")
            if m:
                minuto = int(m.group(1)) + int(m.group(2) or 0)
                if minuto < maior and not (maior >= 45 and minuto == 45):
                    raise Falha(f"o relógio voltou de {maior}' para {minuto}'")
                maior = minuto
                if isinstance(alvo, int) and minuto >= alvo:
                    return v
            if v["fim"]:
                if alvo == "fim":
                    return v
                raise Falha(f"a partida acabou antes de chegar em {alvo}")
            if alvo == "gol" and v["gols"] > g0 and not v["corte"]:
                return v
            if v["corte"] and pular:
                self.pular()
            elif v["tutor"] and self.tutor_passo():      # o auxiliar também fala durante o jogo (trilha "O primeiro jogo")
                desde = time.time()
            elif v["aviso"]:
                if not self.aviso(confirmar=True):
                    raise Falha(f'aviso sem resposta possível durante o jogo: "{v["folha"]}"')
            elif v["troca"]:      # lesão em campo abre a troca já no passo "quem entra"; na trilha do primeiro jogo, é o auxiliar que manda abrir
                if troca_desde is None:
                    troca_desde = time.time()
                if self.tutor_modo == "seguir" and time.time() - troca_desde < 6 * self.k and self.js("() => !!(__e2e.tutor && __e2e.tutor.tutorBusy())"):
                    self.page.wait_for_timeout(200); desde = time.time(); continue      # o cartão dele some enquanto a folha sobe: espera ele apontar dentro dela
                lesao = self.js("() => document.querySelector('.sheet-layer--swap:not(.is-closing) .swap')?.dataset.step") == "in"
                self.nota(f"lesão no jogo aos {v['relogio']}: a folha de troca abriu sozinha" if lesao else f"folha de troca aberta aos {v['relogio']} sem o auxiliar apontar: fiz a troca")
                self.assentar(); self.vistoria("troca por lesão" if lesao else "troca"); self.trocar(machucado=lesao)
                troca_desde = None
            elif v["fala"]:
                self.falar_ao_time()
            elif v["folha"]:
                t = v["folha"]
                if t == "Intervalo":
                    if alvo == "intervalo":
                        self.assentar(); return v
                    if self.tutor_modo == "seguir" and not self.S("!!s.match.teamTalk?.half") and self.tem('.sheet [data-act="team-talk"]'):
                        self.page.wait_for_timeout(1200)      # dá ao auxiliar a vez de apontar a conversa do intervalo
                        if self.js(TUTOR):
                            continue
                    self.acao("Começar o 2º tempo")
                else:
                    self.nota(f'folha durante o jogo: "{t}"')
                    self.assentar(); self.vistoria(f'folha "{t}"')
                    if not self.dilema():
                        self.fecha_folha()
            elif v["intervalo"]:
                self.tap('[data-act="second"]', "Começar o 2º tempo")
            if not v["vivo"]:
                raise Falha("o placar da partida sumiu da tela")
            if time.time() - desde > trava:
                raise Falha(f"a partida travou aos {v['relogio']} por {trava:.0f} s ({v['eventos']} lances na simulação, {v['lances']} na tela, corte: {v['corte']}, folha: {v['folha']}, legenda: {v['legenda']!r})")
            if time.time() > fim:
                raise Falha(f"a partida não chegou em {alvo} dentro do limite; parou aos {v['relogio']}")
            self.page.wait_for_timeout(160)

    def falar_ao_time(self, tom=None):
        """Cena da preleção ou da conversa do intervalo aberta: escolhe um tom, vê o grupo reagir e volta. Devolve o tom."""
        self.espera("() => document.querySelector('.sheet-layer--talk:not(.is-closing) .tk-room')", 8, "a cena da preleção não abriu")
        self.assentar()
        tons = self.js("() => [...document.querySelectorAll('.sheet-layer--talk:not(.is-closing) [data-talk]')].map((b) => b.dataset.talk)")
        self.confere(tons, "a preleção abriu sem nenhum tom para escolher")
        tom = tom if tom in tons else tons[0]
        self.vistoria("preleção")
        self.tap(f'.sheet-layer--talk:not(.is-closing) [data-talk="{tom}"]', "tom " + tom)
        self.espera("() => document.querySelector('.sheet-layer--talk:not(.is-closing) .tk-after') && document.querySelector('.sheet-layer--talk:not(.is-closing) .tk-room')?.dataset.state === 'done'", 10, "o grupo não reagiu à fala")
        self.assentar(); self.vistoria("reação do grupo")
        self.confere(self.js("() => document.querySelectorAll('.sheet-layer--talk:not(.is-closing) .sheet__actions .btn').length") == 1, "depois da fala a cena não oferece um botão de volta")
        n = self.js("() => document.querySelectorAll('.sheet-layer:not(.is-closing)').length")
        self.page.locator(".sheet-layer--talk:not(.is-closing) .sheet__actions .btn").first.click()
        self.espera("(n) => document.querySelectorAll('.sheet-layer:not(.is-closing)').length < n", 6, "a cena da preleção não fechou", n)
        return tom

    def trocar(self, machucado=False, sai=None, conferir=False):
        """Folha de substituição aberta (swap.js): toca em quem sai, vê os reservas da posição, confirma. Devolve (sai, entra)."""
        topo = ".sheet-layer--swap:not(.is-closing) "
        self.espera("() => document.querySelector('.sheet-layer--swap:not(.is-closing) .swap')", 8, "a folha de troca não abriu")
        self.assentar()
        antes = self.S("[s.match.subsLeft, s.match.onPitch.slice()]")
        passo = self.js("() => document.querySelector('.sheet-layer--swap:not(.is-closing) .swap').dataset.step")
        if passo != "in":
            self.confere(not machucado, "com jogador machucado a folha deveria abrir já em \"quem entra\"")
            if sai is None:      # alguém de linha que tenha reserva da mesma posição no banco
                sai = self.S("(() => { const b = s.match.bench.map((id) => sim.playerById(s, id)).filter(Boolean), v = sim.pitchSlots(s).filter((x) => x.id), c = v.filter((x) => x.pos !== 'GK' && b.some((p) => p.pos === x.pos)); return (c[c.length - 1] || v[v.length - 1]).id; })()")
            self.tap(f'{topo}.ftok[data-out="{sai}"]', "quem sai")
            self.espera("() => document.querySelector('.sheet-layer--swap:not(.is-closing) .swap').dataset.step === 'in'", 6, "tocar em quem sai não levou a \"quem entra\"")
            self.assentar()
        sai = self.js("() => document.querySelector('.sheet-layer--swap:not(.is-closing) .ftok[aria-pressed=\"true\"]')?.dataset.out") or sai
        self.confere(sai, "a folha de troca não marca quem sai")
        lista = self.js("""(sai) => { const E = __e2e, s = E.state(), vaga = E.sim.pitchSlots(s).find((x) => x.id === sai), pane = document.querySelector('.sheet-layer--swap:not(.is-closing) .swap__p--in');
          const pos = (el) => E.sim.playerById(s, el.dataset.player)?.pos;
          return { vaga: vaga?.pos, mesma: [...pane.querySelectorAll(':scope > .cand[data-player]')].map(pos), outra: [...pane.querySelectorAll('.wild .cand[data-player]')].map(pos), improviso: !!pane.querySelector('[data-act="improvise"]'), aberto: pane.querySelector('[data-act="improvise"]')?.getAttribute('aria-expanded') === 'true',
            sem: !!pane.querySelector('.swap__none'), banco: s.match.bench.map((id) => E.sim.playerById(s, id)?.pos), placa: !!pane.querySelector('.plate'), titulo: document.querySelector('.sheet-layer--swap:not(.is-closing) .sheet__title')?.innerText.trim() }; }""", sai)
        if conferir or True:
            errados = [x for x in lista["mesma"] if x != lista["vaga"]]
            self.confere(not errados, f"reservas de outra posição ({errados}) na lista principal de quem entra no lugar de um {lista['vaga']}")
            quer = sum(1 for x in lista["banco"] if x == lista["vaga"])
            self.igual(len(lista["mesma"]), quer, f"reservas da posição {lista['vaga']} listados")
            self.confere(lista["placa"], "a folha de troca não mostra a placa de quem sai e quem entra")
            if not quer:
                self.confere(lista["sem"], "sem reserva da posição, a folha não avisa")
        if not self.tem(f'{topo}.cand[aria-pressed="true"]'):
            if not self.tem(f"{topo}.cand[data-player]") and self.tem(f'{topo}[data-act="improvise"]'):
                self.tap(f'{topo}[data-act="improvise"]', "Improvisar")
            self.tap(f"{topo}.cand[data-player]", "quem entra")
        entra = self.page.locator(f'{topo}.cand[aria-pressed="true"]').first.get_attribute("data-player")
        rot = self.texto(f'{topo}[data-act="swap-ok"]')
        self.confere(rot.startswith("Sai ") and "entra" in rot, f'o botão de confirmar não diz a troca inteira: "{rot}"')
        self.tap(f'{topo}[data-act="swap-ok"]', "confirmar a troca")
        fim = time.time() + 10 * self.k
        while not self.page.evaluate("(id) => __e2e.state().match.onPitch.includes(id)", entra):
            if not self.aviso() and time.time() > fim:
                raise Falha("a troca não entrou em campo")
            self.page.wait_for_timeout(120)
        self.espera("() => !document.querySelector('.sheet-layer--swap:not(.is-closing)')", 6, "a folha de troca não fechou depois da troca")
        campo = self.S("[s.match.subsLeft, s.match.onPitch.slice()]")
        self.confere(sai not in campo[1], "quem saiu continua em campo")
        self.igual(campo[0], antes[0] - 1, "trocas restantes")
        return sai, entra

    def pausada(self):
        return self.js("() => document.querySelector('.livebar [data-act=\"pause\"]')?.getAttribute('aria-label') === 'Continuar'")

    def ritmo(self, n):
        self.tap(f'[data-speed="{n}"]', f"velocidade {n}×")
        self.espera("(n) => document.querySelector(`[data-speed=\"${n}\"]`)?.getAttribute('aria-pressed') === 'true'", 6, f"o ritmo {n}× não ligou", str(n))

    def escalar(self):
        """Time sem pendência para jogar (pela simulação, como o botão Automática faz)."""
        if self.S("sim.lineupIssues(s).length"):
            self.S("(sim.autoLineup(s), ctx.commit(), 1)"); self.assentar()

    def simular(self):
        """Uma rodada pelo botão Simular, até voltar ao pré-jogo ou ao fim da temporada."""
        r0 = self.S("s.season.round")
        self.livre()
        if self.S("sim.lineupIssues(s).length"):
            self.tap("#tab-squad"); self.assentar()
            self.tap('.segwrap [data-seg="lineup"]'); self.tap('[data-act="auto"]', "Automática")
            self.livre(); self.tap("#tab-match")
        self.tap('[data-act="sim"]', "Simular")
        fim = time.time() + 20 * self.k
        while not self.js("() => !!document.querySelector('[data-act=\"continue\"]')"):
            if not self.frente() and time.time() > fim:
                raise Falha("o relatório da rodada não abriu depois de Simular")
            self.page.wait_for_timeout(120)
        self.igual(self.S("s.season.round"), r0 + 1, "rodada depois de simular")
        self.tap('[data-act="continue"]', "Continuar")
        self.espera("() => !document.querySelector('.is-immersive')", 10, "a tela não voltou do relatório")
        self.livre()

    def jogar(self):
        """Toca em Jogar e espera a partida abrir; o auxiliar pode avisar antes."""
        self.tap('[data-act="play"]', "Jogar")
        fim = time.time() + 30 * self.k
        while not self.js("() => !!(__e2e.state().match && document.querySelector('.board') && document.querySelector('.livebar, [data-act=\"second\"], [data-act=\"close\"]'))"):
            if not self.frente() and time.time() > fim:
                raise Falha("a partida não abriu depois de Jogar")
            self.page.wait_for_timeout(120)


class Parou(Exception):
    """Um passo essencial falhou: o resto do cenário não tem como valer."""


def slug(t):
    import unicodedata
    t = unicodedata.normalize("NFD", t).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-")[:48]


# ---------------------------------------------------------------- cenários
CENARIOS = {}


def cenario(nome, faz):
    def deco(f):
        CENARIOS[nome] = (f, faz)
        return f
    return deco


def comeca(j, estado):
    """Página nova com o estado pedido; encadeado, segue da página onde o cenário anterior parou."""
    with j.passo("abrir o jogo", essencial=True):
        if j.page and j.run.a.encadear and j.js("() => !!(window.__e2e && __e2e.ctx)"):
            j.livre()
            if j.tem(".is-immersive"):
                j.recarregar()
            j.aba("club")
        else:
            j.abrir(estado)
            j.livre()


@cenario("novo", "jogo novo: título, carta do pai, validação do formulário, fundação e chegada ao clube; desistir de um novo jogo volta ao save")
def c_novo(j):
    with j.passo("título", essencial=True):
        j.abrir(None)
        j.confere(not j.tem("#btn-continue"), "sem save, o título não pode oferecer Continuar")
    with j.passo("carta do pai", essencial=True):
        j.tap("#btn-new", "Novo jogo")
        j.espera("() => document.querySelector('.letter')", 8, "a carta não apareceu")
    with j.passo("fundar sem nome é barrado", essencial=True):
        j.tap("#btn-letter-next", "Aceitar o terreno")
        j.espera("() => document.querySelector('#club-name')", 8, "a fundação não abriu")
        j.tap("#btn-found", "Fundar o clube")
        j.espera("() => document.querySelector('#err-name')?.textContent.trim()", 5, "fundar sem nome não mostrou erro")
    with j.passo("cores iguais são barradas"):
        j.page.locator("#club-name").fill("União da Serra")
        j.confere(re.fullmatch(r"[A-Z]{3}", j.page.locator("#club-short").input_value()), "a sigla não saiu do nome")
        j.tap("#color-primary-1", "Vermelho"); j.tap("#color-secondary-3", "Vermelho")
        j.tap("#btn-found")
        j.espera("() => document.querySelector('#err-color')?.textContent.trim()", 5, "duas cores iguais não mostraram erro")
        j.confere(j.tem("#club-name"), "o clube foi fundado com duas cores iguais")
    with j.passo("fundar o clube", essencial=True):
        j.tap("#color-secondary-1", "Branco")
        j.tap("#btn-found", "Fundar o clube")
        j.no_clube()
        j.igual(j.S("[s.club.name, s.club.colors.primary, s.season.round, s.season.division, s.match, s.stats.played]"),
                ["União da Serra", "#c62832", 0, 0, None, 0], "o clube novo")
        j.confere(j.S("s.squad.length >= 14 && s.club.money > 0 && s.news.length > 0"), "clube novo sem elenco, caixa ou notícia")
        j.confere("União da Serra" in j.texto(".club-head"), "o cabeçalho não mostra o nome do clube")
    with j.passo("desistir de outro novo jogo"):
        j.livre()
        j.tap("#hud-settings", "Ajustes"); j.abre_folha("Ajustes")
        j.tap("#new-game", "Novo jogo")
        j.abre_folha("Começar de novo")
        j.acao("Novo jogo")
        j.espera("() => document.querySelector('.letter')", 8, "o novo jogo não abriu a carta")
        j.tap("#btn-back", "Voltar")
        j.confere("União da Serra" in j.texto("#btn-continue"), "o save anterior sumiu ao desistir")
        j.tap("#btn-continue"); j.espera("() => document.querySelector('.shell:not([hidden]) .club-head')", 30, "não voltou ao clube")
    if j.run.a.encadear:
        return
    with j.passo("sem armazenamento e com o nome no limite"):
        j.abrir(None, sem_disco=True)
        j.tap("#btn-new"); j.tap("#btn-letter-next")
        j.page.locator("#club-name").fill("W" * 40)
        n = len(j.page.locator("#club-name").input_value())
        j.nota(f"o campo aceita até {n} letras")
        j.page.locator("#club-name").fill("Associação Mirantemonense"[:n]); j.page.locator("#club-short").fill("WMW")
        j.tap("#btn-found"); j.no_clube(); j.livre()
        for aba in ("squad", "league", "market", "match"):
            j.aba(aba); j.vistoria(aba); j.foto(f"nome no limite: {aba}")
        j.simular()
        j.igual(j.S("s.season.round"), 1, "rodada jogada sem armazenamento")


@cenario("ajustes", "som, volume e as quatro divisões de tela (Automático, Celular, Dois painéis, Mesa) em cada aba")
def c_ajustes(j):
    comeca(j, "rico")
    with j.passo("som e volume"):
        j.tap("#hud-settings", "Ajustes"); j.abre_folha("Ajustes")
        chaves = j.page.locator('.sheet [role="switch"]').locator("visible=true")
        for i in range(chaves.count()):
            c = chaves.nth(i); a = c.get_attribute("aria-checked"); c.click(); b = c.get_attribute("aria-checked"); c.click()
            j.confere(a != b, f"o botão {c.get_attribute('aria-label')} não liga nem desliga")
            j.igual(c.get_attribute("aria-checked"), a, f"{c.get_attribute('aria-label')} depois de dois toques")
        faixas = j.page.locator('.sheet input[type="range"]').locator("visible=true")
        for i in range(faixas.count()):
            faixas.nth(i).fill("50")
        j.nota(f"{chaves.count()} chaves e {faixas.count()} volumes em Ajustes")
    with j.passo("qualidade gráfica"):
        if j.folha() != "Ajustes":
            j.livre(); j.tap("#hud-settings"); j.abre_folha("Ajustes")
        for q in ("alta", "media", "baixa", "auto"):
            if not j.tem("#gfx-" + q):
                j.problema("passo", f"Ajustes > Qualidade gráfica não tem a opção {q} (#gfx-{q})"); continue
            j.tap("#gfx-" + q, "qualidade " + q)
            j.igual(j.page.locator("#gfx-" + q).get_attribute("aria-pressed"), "true", "qualidade " + q)
        j.vistoria("Ajustes, qualidade gráfica")
    for nome, ids in (("nitidez", ("sharp-maxima", "sharp-equilibrada", "sharp-economica", "sharp-auto")), ("placar na partida", ("score-sempre", "score-lances"))):
        with j.passo(nome):
            if j.folha() != "Ajustes":
                j.livre(); j.tap("#hud-settings"); j.abre_folha("Ajustes")
            for q in ids:
                j.tap("#" + q, q)
                j.igual(j.page.locator("#" + q).get_attribute("aria-pressed"), "true", q)
            j.vistoria("Ajustes, " + nome); j.foto("Ajustes: " + nome)
    with j.passo("proporção do campo: desistir, trocar, recarregar e voltar"):
        if j.folha() != "Ajustes":
            j.livre(); j.tap("#hud-settings"); j.abre_folha("Ajustes")
        marca = "[s.club.name, s.season.number, s.season.round, s.club.money, s.squad.length, JSON.stringify(s.lineup.starters)].join('|')"
        antes = j.S(marca)
        apertado = lambda k: j.page.locator("#field-" + k).get_attribute("aria-pressed") == "true"
        medida = "async () => { const m = await import(new URL('js/scene/scale.js', location.href).href); return m.scale.real; }"
        j.confere(apertado("real") and j.js(medida) is True, "quem nunca escolheu deveria estar na proporção Real")
        j.tap("#field-antiga", "Clássica"); j.abre_folha("Recarregar o jogo?"); j.assentar(); j.vistoria("pergunta antes de recarregar"); j.foto("proporção: pergunta antes de recarregar")
        j.aviso(confirmar=False); j.assentar()
        j.confere(apertado("real") and j.js("() => localStorage.getItem('legacyfc.escala')") is None, "desistir de recarregar não devolveu a escolha antiga")
        j.vistoria("Ajustes depois de desistir"); j.foto("Ajustes: proporção do campo")
        for k, real in (("antiga", False), ("real", True)):
            j.js("() => { window.__velha = true; }")
            j.tap("#field-" + k, "proporção " + k); j.abre_folha("Recarregar o jogo?")
            j.page.locator(".sheet-layer--alert:not(.is-closing) .sheet__actions .btn").last.click(no_wait_after=True)
            j.espera("() => !window.__velha && document.querySelector('#btn-new')", 40, f"escolher {k} e confirmar não recarregou a página")
            j.titulo(True); j.livre()
            j.igual(j.js(medida), real, f"proporção em uso depois de recarregar em {k}")
            j.igual(j.S(marca), antes, f"jogo salvo depois de recarregar em {k}")
            j.tap("#hud-settings", "Ajustes"); j.abre_folha("Ajustes")
            j.confere(apertado(k), f"depois de recarregar, Ajustes não marca {k}")
        j.nota("proporção do campo: Real → Clássica → Real, recarregando nas duas, com o mesmo jogo salvo")
    for modo in ("celular", "duplo", "mesa", "auto"):
        with j.passo(f"tela no modo {modo}"):
            if j.folha() != "Ajustes":
                j.livre(); j.tap("#hud-settings"); j.abre_folha("Ajustes")
            j.tap("#screen-" + modo)
            j.igual(j.page.locator("#screen-" + modo).get_attribute("aria-pressed"), "true", f"modo {modo}")
            j.vistoria("Ajustes")
            j.fecha_folha(); j.assentar()
            for aba in ("squad", "match", "club"):
                j.aba(aba); j.vistoria(aba)
            j.nota(f"modo {modo}: " + j.js("() => { const d = document.documentElement.dataset; return `leiaute ${d.layout}, divisão ${d.split}`; }"))


@cenario("clube", "folha de cada obra, ver de perto e voltar, preço do ingresso, começar uma obra")
def c_clube(j):
    comeca(j, "rico")
    for id_, nome in j.S("sim.listBuildings(s).map((b) => [b.id, b.name])"):
        with j.passo(f"obra: {nome}"):
            j.livre()
            j.tap("#work-" + id_, nome)
            j.abre_folha(nome)
            j.vistoria("folha"); j.foto(f"folha: {nome}")
            if j.tem("#see-close"):
                j.tap("#see-close", "Ver de perto")
                j.espera("() => document.querySelector('#watch-back')", 8, "Ver de perto não abriu")
                j.assentar(); j.vistoria("de perto")
                if j.run.gl:
                    j.page.wait_for_timeout(2500); j.foto(f"{nome} de perto")
                j.tap("#watch-back", "Voltar")
                j.espera("() => !document.querySelector('.watch')", 6, "a visão de perto não fechou")
                j.confere(j.js("() => document.querySelector('.panel').dataset.pos") != "peek", "o painel ficou recolhido depois de voltar")
            else:
                j.fecha_folha()
    with j.passo("ver de perto pelo Hoje no clube"):
        j.tap('[id^="today-"]', "primeira linha do Hoje no clube")
        j.espera("() => document.querySelector('#watch-back')", 8, "a visão de perto não abriu")
        j.assentar(); j.vistoria("de perto")
        j.tap("#watch-back", "Voltar")
        j.espera("() => !document.querySelector('.watch')", 6, "a visão de perto não fechou")
    with j.passo("preço do ingresso"):
        j.tap("#work-stadium"); j.abre_folha()
        p = j.S("s.club.ticketPrice")
        j.tap("#ticket-plus", "subir o ingresso"); j.confere(j.S("s.club.ticketPrice") > p, "o ingresso não subiu")
        j.tap("#ticket-minus", "baixar o ingresso"); j.confere(j.S("s.club.ticketPrice") <= p, "o ingresso não baixou")
        j.fecha_folha()
    with j.passo("começar uma obra"):
        j.livre()
        op = j.S("sim.listBuildings(s).filter((b) => b.canUpgrade.ok).map((b) => [b.id, b.next.cost, b.name])")
        if not op:
            j.nota("nenhuma obra cabia no caixa: passo pulado")
        else:
            id_, custo, nome = op[0]
            antes = j.S("s.club.money")
            j.tap("#work-" + id_); j.abre_folha(nome)
            j.tap(".sheet-layer:not(.is-closing) .sheet__actions .btn--primary", "Construir")
            j.efeito("(id) => __e2e.state().buildings[id].buildWeeksLeft > 0", id_, 8, "a obra não começou")
            j.igual(j.S("s.club.money"), antes - custo, "caixa depois de pagar a obra")
            j.espera("(id) => /Em obra/.test(document.querySelector('#work-' + id)?.innerText)", 6, "a lista não mostra a obra em andamento", id_)
    with j.passo("ir para o jogo pelo cartão"):
        j.livre(); j.tap("#go-match", "Preparar a partida")
        j.espera("() => __e2e.screen === 'match' && document.querySelector('[data-act=\"play\"]')", 10, "o cartão não levou ao pré-jogo")


@cenario("financas", "Finanças e segmentos; aceitar patrocínio, contraproposta, mensalidade do sócio, campanha e negócios")
def c_financas(j):
    comeca(j, "patrocinio")
    with j.passo("abrir Finanças", essencial=True):
        j.livre(); j.tap("#hud-money", "caixa"); j.abre_folha("Finanças")
        j.confere(j.S("s.finance.history.length > 0") or not j.run.a.encadear, "sem histórico")
    segs = j.js("() => [...document.querySelectorAll('.com-seg [data-seg]')].map((b) => b.dataset.seg)")
    for s in segs:
        with j.passo(f"segmento {s}"):
            j.tap(f'.com-seg [data-seg="{s}"]')
            j.espera("(s) => document.querySelector(`.com-seg [data-seg=\"${s}\"]`)?.getAttribute('aria-pressed') === 'true'", 5, "o segmento não trocou", s)
            j.confere(not j.tem('.sheet :text("Esta parte não abriu")'), "a parte quebrou por dentro")
    if "patrocinios" not in segs:
        j.nota("PULADO: patrocínios, sócios e negócios ainda não aparecem (js/sim/index.js não exporta as consultas comerciais)")
        with j.passo("fechar Finanças"):
            j.fecha_folha()
        return
    with j.passo("aceitar um patrocínio"):
        j.tap('.com-seg [data-seg="patrocinios"]'); j.assentar()
        ok = j.page.locator('.sheet [data-k^="ok-"]:not([disabled])')
        if not ok.count():
            j.nota("nenhuma proposta de patrocínio aberta para assinar: passo pulado")
        else:
            oid = ok.first.get_attribute("data-k")[3:]
            marca = j.page.evaluate("(id) => __e2e.sim.sponsorOffers(__e2e.state()).find((o) => o.id === id).brand.id", oid)
            j.tap(f'.sheet [data-k="ok-{oid}"]', "Assinar")
            j.efeito("(m) => Object.values(__e2e.state().sponsors.slots).flat().some((d) => d && d.brand.id === m)", marca, 10, "o contrato assinado não entrou no clube")
            j.assentar()
    with j.passo("contraproposta"):
        co = j.page.locator('.sheet [data-k^="counter-"]:not([disabled])').locator("visible=true")
        if not co.count():
            j.nota("nenhuma proposta aceitava contraproposta: passo pulado")
        else:
            oid = co.first.get_attribute("data-k")[8:]
            j.tap(f'.sheet [data-k="counter-{oid}"]'); j.abre_folha("Contraproposta"); j.vistoria("contraproposta")
            j.tap(".sheet [data-ask]:not([disabled])", "primeiro pedido")
            j.espera("() => document.querySelector('.cm-verdict')", 8, "a marca não respondeu à contraproposta")
            j.assentar(); j.vistoria("resposta da marca")
            j.confere(j.page.evaluate("(id) => { const o = __e2e.state().sponsors.offers.find((x) => x.id === id); return !o || o.countered; }", oid), "a proposta ficou aberta para negociar de novo")
            j.foto("resposta da marca")
            j.fecha_folha()
    with j.passo("mensalidade do sócio"):
        if j.folha() is None:
            j.tap("#hud-money"); j.abre_folha()
        j.tap('.com-seg [data-seg="socios"]'); j.assentar()
        p = j.S("s.members.price")
        mais = '.sheet [data-k="more"]:not([disabled])'
        j.tap(mais if j.tem(mais) else '.sheet [data-k="less"]')
        j.tap("#member-price-ok", "confirmar a mensalidade")
        j.espera("(p) => __e2e.state().members.price !== p", 6, "a mensalidade não mudou", p)
    with j.passo("campanha de sócios"):
        if j.tem("#member-campaign:not([disabled])"):
            n, c = j.S("[s.members.campaigns, s.club.money]")
            j.tap("#member-campaign")
            j.efeito("(n) => __e2e.state().members.campaigns > n", n, 8, "a campanha não foi lançada")
            j.confere(j.S("s.club.money") < c, "a campanha saiu de graça")
        else:
            j.nota("campanha de sócios indisponível neste estado")
    with j.passo("negócios do clube"):
        j.tap('.com-seg [data-seg="negocios"]'); j.assentar(); j.vistoria("lista")
        b = j.page.locator('.sheet [data-k^="build-"]:not([disabled])').locator("visible=true")
        if b.count():
            vid = b.first.get_attribute("data-k")[6:]
            j.tap(f'.sheet [data-k="build-{vid}"]')
            j.efeito("(id) => __e2e.state().ventures[id].buildWeeksLeft > 0", vid, 8, "o negócio não começou")
        else:
            j.nota("nenhum negócio liberado neste estado")
        j.livre()
    if not j.run.a.encadear:
        troca_de_marca(j)


def troca_de_marca(j):
    """Proposta que troca de marca com multa maior que o caixa: o botão tem que vir travado, com o motivo (docs/UX.md)."""
    with j.passo("troca de marca com multa e sem caixa"):
        j.abrir("trocamarca"); j.livre()
        o = j.S("(sim.sponsorOffers(s) || []).filter((x) => x.replaces && x.penalty > s.club.money).map((x) => [x.id, x.penalty, x.blocked || '', x.brand.name])[0]")
        j.confere(o, "o estado preparado não tem proposta com multa maior que o caixa")
        j.tap("#hud-money", "caixa"); j.abre_folha("Finanças")
        j.tap('.com-seg [data-seg="patrocinios"]', "Patrocínios"); j.assentar()
        b = j.page.locator(f'.sheet [data-k="ok-{o[0]}"]')
        j.confere(b.count() == 1, f"a proposta de {o[3]} não aparece em Patrocínios")
        b.scroll_into_view_if_needed(); j.assentar(); j.foto("troca de marca sem caixa para a multa")
        cartao = j.js("(id) => document.querySelector(`.sheet [data-offer=\"${id}\"]`)?.innerText.replace(/\\s+/g, ' ') || ''", o[0])
        if b.is_disabled():
            j.confere("Falta caixa" in cartao, f"o botão Assinar está travado, mas o cartão não diz por quê: \"{cartao[-160:]}\"")
            j.nota(f"troca de marca com multa de {o[1]} e caixa {j.S('s.club.money')}: Assinar travado, com o motivo no cartão")
        else:
            antes = j.S("JSON.stringify(s.sponsors.slots)")
            b.click(); j.page.wait_for_timeout(400)
            pediu = bool(j.js(AVISO))
            for _ in range(3):
                if not j.aviso(confirmar=True):
                    break
                j.page.wait_for_timeout(300)
            disse = j.js("() => [...document.querySelectorAll('.toast')].map((t) => t.innerText.trim()).join(' | ')")
            j.igual(j.S("JSON.stringify(s.sponsors.slots)"), antes, "contratos depois de tentar assinar sem caixa para a multa")
            j.problema("regra de UX", f"troca de marca com multa de {o[1]} e caixa {j.S('s.club.money')}: o botão Assinar aceita o toque{', pede confirmação' if pediu else ''} e só depois recusa (\"{disse[:120]}\")")
        j.vistoria("patrocínios com multa sem caixa")
        j.fecha_folha()


@cenario("elenco", "melhor time, trocar titular, formação, tática, capitão, treino, ficha, conversa, status e renovação; resolver um desfalque")
def c_elenco(j):
    comeca(j, "rico")
    seg = lambda s: j.tap(f'.segwrap [data-seg="{s}"]', "seção " + s)
    with j.passo("escalação automática", essencial=True):
        j.aba("squad"); seg("lineup")
        j.tap('[data-act="auto"]', "Melhor time")
        j.igual(j.S("sim.lineupIssues(s)"), [], "problemas na escalação automática")
        j.igual(j.page.locator(".pitch .tok").count(), 11, "jogadores no campinho")
    with j.passo("trocar um titular"):
        antes = j.S("s.lineup.starters.slice()")
        j.tap('.pitch [data-slot="9"]', "vaga de ataque"); j.abre_folha("Escolher"); j.vistoria("folha da vaga")
        novo = j.page.evaluate("(t) => [...document.querySelectorAll('.sheet .cand[data-player]')].map((b) => b.dataset.player).find((id) => !t.includes(id))", antes)
        j.confere(novo, "nenhum reserva para pôr no time")
        j.tap(f'.sheet .cand[data-player="{novo}"]', "reserva")
        j.espera("(id) => __e2e.state().lineup.starters[9] === id", 6, "o reserva não entrou na vaga", novo)
        if j.tem(DESFAZER):      # a escalação muda no toque e oferece Desfazer
            j.tap(DESFAZER, "Desfazer")
            j.espera("(a) => JSON.stringify(__e2e.state().lineup.starters) === a", 6, "Desfazer não devolveu a escalação", json.dumps(antes, separators=(",", ":")))
            j.nota("trocar titular: Desfazer devolveu a escalação")
        else:
            j.nota("trocar titular: o aviso com Desfazer não apareceu (ou já tinha saído)")
        j.livre()
    with j.passo("formação"):
        for f in ("4-3-3", "3-5-2", "5-3-2", "4-5-1", "4-4-2"):
            j.tap(f'.panel [data-formation="{f}"]', f)
            j.igual(j.S("s.lineup.formation"), f, "formação")
            j.vistoria(f)
        j.tap('[data-act="auto"]')
    with j.passo("tática"):
        seg("tactics"); j.assentar(); j.vistoria("tática")
        for par in ("style-counter", "pressing-high", "line-deep", "tempo-fast"):
            j.tap(f'.panel [data-tactic="{par}"]', par)
            k, v = par.split("-")
            j.igual(j.S(f"s.lineup.tactics.{k}"), v, k)
        j.tap('.panel [data-seg="attacking"]', "Pra cima"); j.igual(j.S("s.lineup.mentality"), "attacking", "mentalidade")
        if j.tem('[data-act="scout-plan"]'):
            j.tap('[data-act="scout-plan"]', "sugestão do olheiro")
            j.confere(j.S("(() => { const p = sim.scoutReport(s).suggestion.tactics || {}; return Object.keys(p).every((k) => s.lineup.tactics[k] === p[k]); })()"), "a sugestão do olheiro não foi aplicada")
    with j.passo("vestiário e capitão"):
        seg("locker"); j.assentar(); j.vistoria("vestiário")
        cap = j.S("s.lineup.captainId")
        j.tap('[data-act="captain"]', "Trocar o capitão"); j.abre_folha("braçadeira")
        novo = j.page.evaluate("(c) => [...document.querySelectorAll('.sheet [data-captain]')].map((b) => b.dataset.captain).find((id) => id !== c)", cap)
        j.tap(f'.sheet [data-captain="{novo}"]')
        j.espera("(id) => __e2e.state().lineup.captainId === id", 6, "o capitão não trocou", novo)
        j.assentar()
        if j.tem(".smap [data-node]"):
            j.tap(".smap [data-node]", "um jogador no mapa de relações"); j.tap('[data-act="open-node"]', "Ver ficha"); j.abre_folha(); j.fecha_folha()
    with j.passo("treino"):
        seg("training"); j.assentar()
        for f in ("physical", "technical", "rest", "balanced"):
            j.tap(f'.panel [data-focus="{f}"]'); j.igual(j.S("s.training.focus"), f, "foco do treino")
        for i in ("hard", "light", "normal"):
            j.tap(f'.panel [data-intensity="{i}"]'); j.igual(j.S("s.training.intensity"), i, "intensidade")
    with j.passo("ficha de um jogador"):
        seg("list"); j.assentar(); j.vistoria("lista")
        j.igual(j.page.locator(".panel .prow").count(), j.S("s.squad.length"), "linhas na lista do elenco")
        j.tap(".panel .prow:nth-child(4)", "quarto da lista"); j.abre_folha()
        for s in ("body", "deal", "bond"):
            j.tap(f'.sheet .segmented [data-seg="{s}"]'); j.assentar(500); j.vistoria("ficha " + s)
    with j.passo("conversar com um jogador"):
        if j.folha() is None:
            j.tap(".panel .prow:nth-child(4)"); j.abre_folha()
        j.tap('.sheet .segmented [data-seg="bond"]'); j.assentar(500)
        j.confere(not j.tem(".sheet [data-talk]"), "os tons aparecem antes de chamar o jogador para a conversa")
        if j.tem('.sheet [data-act="talk"]'):
            conversar(j)
            j.page.locator(".sheet-layer--talk:not(.is-closing) .sheet__actions .btn").first.click()
            j.espera("() => !document.querySelector('.sheet-layer--talk:not(.is-closing)')", 6, "a cena da conversa não fechou")
            j.confere(j.folha() is not None, "fechar a conversa fechou também a ficha do jogador")
        else:
            j.nota("o quarto da lista não tinha conversa disponível")
    with j.passo("status combinado e renovação"):
        if j.tem('.sheet [data-role][aria-pressed="false"]'):
            alvo = j.page.locator('.sheet [data-role][aria-pressed="false"]').first.get_attribute("data-role")
            j.tap(f'.sheet [data-role="{alvo}"]')
            j.espera("(r) => document.querySelector(`.sheet [data-role=\"${r}\"]`)?.getAttribute('aria-pressed') === 'true'", 6, "o status não mudou", alvo)
        j.tap('.sheet .segmented [data-seg="deal"]')
        if j.tem('.sheet [data-act="renew"]:not([disabled])'):
            j.tap('.sheet [data-act="renew"]', "Renovar"); j.assentar()
        else:
            j.nota("o quarto da lista não quis renovar")
        j.livre()
    with j.passo("filtros e ordem da lista"):
        for f in ("unhappy", "tired", "contract", "all"):
            if j.tem(f'.panel [data-filter="{f}"]'):
                j.tap(f'.panel [data-filter="{f}"]'); j.vistoria("filtro " + f)
        for o in ("ovr", "age", "pos"):
            j.tap(f'.panel [data-sort="{o}"]')
    if not j.run.a.encadear:
        with j.passo("resolver um desfalque"):
            j.abrir("desfalque"); j.livre(); j.aba("match")
            j.confere(j.S("sim.lineupIssues(s).length") > 0, "o estado preparado não tem desfalque")
            j.confere(j.page.locator('[data-act="play"]').is_disabled(), "dá para jogar com titular lesionado")
            j.vistoria("pré-jogo com desfalque")
            j.tap('[data-act="fix"]', "Escalar")
            j.espera("() => __e2e.screen === 'squad'", 8, "o aviso não levou ao Elenco")
            j.tap('[data-act="fix"]', "Resolver")
            j.igual(j.S("sim.lineupIssues(s)"), [], "problemas depois de resolver")


DESFAZER = ".toasts .toast:last-child .toast__act"      # o Desfazer do aviso mais novo: pode haver outro, mais velho, ainda na tela


def conversar(j, tom=None):
    """Com a ficha aberta e o botão de chamar à vista: abre a cena, escolhe um tom, confere reação e moral. Devolve (moral antes, moral depois, tom)."""
    usados = j.S("s.talks.used")
    j.tap('.sheet [data-act="talk"]', "Chamar para conversar")
    j.espera("() => document.querySelector('.sheet-layer--talk:not(.is-closing) .tk-stage')", 8, "a cena da conversa não abriu")
    j.assentar()
    j.igual(j.js("() => document.querySelector('.sheet-layer--talk:not(.is-closing) .tk-stage').dataset.state"), "idle", "estado da cena antes de falar")
    j.confere(j.texto(".sheet-layer--talk:not(.is-closing) .tk-bubble"), "o jogador não diz nada ao chegar")
    j.confere(j.tem('.sheet-layer--talk:not(.is-closing) [data-tutor="conversa"]'), "a lista de tons não tem a âncora data-tutor=conversa")
    tons = j.js("() => [...document.querySelectorAll('.sheet-layer--talk:not(.is-closing) [data-talk]')].map((b) => b.dataset.talk)")
    j.confere(tons, "a conversa abriu sem nenhum tom")
    j.vistoria("conversa"); j.foto("conversa: antes de falar")
    nome = j.texto(".sheet-layer--talk:not(.is-closing) .sheet__title")
    antes = j.js("() => +document.querySelector('.sheet-layer--talk:not(.is-closing) .tk-moral strong').textContent")
    tom = tom if tom in tons else tons[0]
    j.tap(f'.sheet-layer--talk:not(.is-closing) [data-talk="{tom}"]', "tom " + tom)
    j.espera("() => { const s = document.querySelector('.sheet-layer--talk:not(.is-closing) .tk-stage'); return s && ['glad', 'hurt', 'same'].includes(s.dataset.state) && document.querySelector('.sheet-layer--talk:not(.is-closing) .tk-after'); }", 10, "o jogador não reagiu à fala")
    j.assentar(2500)
    estado = j.js("() => document.querySelector('.sheet-layer--talk:not(.is-closing) .tk-stage').dataset.state")
    j.igual(j.S("s.talks.used"), usados + 1, "conversas usadas")
    depois = j.js("() => +document.querySelector('.sheet-layer--talk:not(.is-closing) .tk-moral strong').textContent")
    j.confere(j.texto(".sheet-layer--talk:not(.is-closing) .tk-bubble"), "o jogador não respondeu nada")
    if estado == "glad":
        j.confere(depois >= antes, f"ele gostou, mas a moral caiu de {antes} para {depois}")
    if estado == "hurt":
        j.confere(depois <= antes, f"não caiu bem, mas a moral subiu de {antes} para {depois}")
    j.confere(not j.tem(".sheet-layer--talk:not(.is-closing) [data-talk]"), "depois da fala os tons continuam na tela")
    j.vistoria("reação"); j.foto("conversa: reação")
    j.nota(f"conversa com {nome}: tom {tom}, reação {estado}, moral {antes:.0f} para {depois:.0f}")
    bots = j.js("() => [...document.querySelectorAll('.sheet-layer--talk:not(.is-closing) .sheet__actions .btn')].map((b) => b.innerText.trim())")
    j.confere(bots, "depois da conversa a cena não tem botão de saída")
    return antes, depois, tom, bots


@cenario("partida", "preleção, partida inteira em 4× com pausa, troca e intervalo, fechar a rodada e ler o relatório; e uma vez em 1× até o primeiro gol")
def c_partida(j):
    comeca(j, "rico")
    with j.passo("pré-jogo e olheiro", essencial=True):
        j.aba("match")
        if j.S("sim.lineupIssues(s).length"):
            j.S("(sim.autoLineup(s), ctx.commit(), 1)")
        j.confere(j.tem('[data-act="play"]'), "o pré-jogo não oferece Jogar")
        j.confere(j.tem(".scout"), "sem relatório do olheiro")
    with j.passo("preleção"):
        j.confere(not j.tem(".panel [data-talk]"), "os tons da preleção aparecem antes de abrir a cena")
        if j.tem('.panel [data-act="team-talk"]'):
            j.tap('.panel [data-act="team-talk"]', "Falar com o time")
            j.falar_ao_time()
            j.espera("() => document.querySelector('.panel .bubble')", 6, "o pré-jogo não mostra o que foi dito na preleção")
            j.confere(not j.tem('.panel [data-act="team-talk"]'), "depois da preleção ainda dá para falar de novo")
            j.assentar(); j.tap('[data-act="talk-ok"]', "Entendido")
        else:
            j.nota("sem preleção disponível")
    r0, caixa0 = j.S("[s.season.round, s.club.money]")
    with j.passo("apito inicial", essencial=True):
        j.jogar()
        j.confere(not j.tem(".tabbar"), "a barra de abas continua na partida")
        alvo = j.js("""() => { const el = document.querySelector('[data-act="round"]'); if (!el || !el.checkVisibility()) return null; const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
          const mine = (a, b) => { const e = document.elementFromPoint(a, b); return e && (e === el || el.contains(e)); }, reach = (dx, dy) => { let n = 0; while (n < 40 && mine(x + dx * (n + 1), y + dy * (n + 1))) n++; return n; };
          return [Math.max(Math.round(r.width), reach(-1, 0) + reach(1, 0) + 1), reach(0, -1) + reach(0, 1) + 1]; }""")
        if alvo:      # item 5b do arquivo de defeitos: docs/UX.md pede 44 x 44
            j.nota(f'faixa "Ver a rodada": o toque pega {alvo[0]}×{alvo[1]} px' + (" (abaixo dos 44 de docs/UX.md, item 5b)" if min(alvo) < 44 else " (item 5b em ordem)"))
    if j.run.gl:
        with j.passo("a cena aparece"):
            j.page.wait_for_timeout(6000); viva(j)
    with j.passo("primeiro tempo em 4×", essencial=True):
        j.ritmo(4); j.jogar_ate(18)
    with j.passo("pausar e continuar"):
        j.confere(j.pausada(), "a partida não estava segura aos 18 minutos")
        j.tap('[data-act="pause"]', "Continuar"); j.confere(not j.pausada(), "o toque em Continuar não soltou o jogo")
        a = j.js(LIVE)
        j.espera("(e) => document.querySelector('.board__clock strong').textContent !== e || document.querySelector('.sheet-layer')", 8, "o relógio não andou depois de Continuar", a["relogio"])
        j.tap('[data-act="pause"]', "Pausar"); j.page.wait_for_timeout(400)
        a = j.js(LIVE); j.page.wait_for_timeout(1500); b = j.js(LIVE)
        j.igual((b["relogio"], b["eventos"]), (a["relogio"], a["eventos"]), "relógio com o jogo pausado")
    with j.passo("substituição"):
        j.tap('[data-act="sub"]', "Trocar"); j.abre_folha(); j.vistoria("folha de troca"); j.foto("folha de troca")
        sai, entra = j.trocar()
        nomes = j.page.evaluate("([a, b]) => [a, b].map((id) => { const p = __e2e.sim.playerById(__e2e.state(), id); return p.nick || p.name; })", [sai, entra])
        j.espera("(n) => [...document.querySelectorAll('.feed .ev--sub')].some((e) => e.innerText.includes(n[0]) && e.innerText.includes(n[1]))", 6, f"a troca (sai {nomes[0]}, entra {nomes[1]}) não apareceu nos lances", nomes)
        j.confere(j.tem(".board__cap .subboard"), "a placa de substituição não apareceu no placar")
    with j.passo("mentalidade, som e câmera"):
        j.tap('.live [data-seg="attacking"]', "Pra cima"); j.igual(j.S("s.lineup.mentality"), "attacking", "mentalidade")
        for b in ("sound", "camera", "replays", "scenes"):
            for _ in range(2):
                if j.tem(f'[data-act="{b}"]'):
                    j.tap(f'[data-act="{b}"]')
    with j.passo("intervalo", essencial=True):
        j.jogar_ate("intervalo"); j.vistoria("folha do intervalo"); j.foto("folha do intervalo")
        if j.tem('.sheet [data-act="team-talk"]'):
            j.tap('.sheet [data-act="team-talk"]', "conversa do intervalo"); j.falar_ao_time()
            j.confere(j.S("!!s.match.teamTalk?.half"), "a conversa do intervalo não ficou registrada na partida")
            j.igual(j.folha(), "Intervalo", "folha depois da conversa do intervalo")
        else:
            j.nota("sem conversa de intervalo disponível")
        j.tap('.sheet [data-seg="balanced"]', "Equilibrado"); j.igual(j.S("s.lineup.mentality"), "balanced", "mentalidade no intervalo")
        if j.tem('.sheet [data-act="halfsub"]:not([disabled])'):
            j.tap('.sheet [data-act="halfsub"]', "Ver o time todo"); j.trocar(); j.assentar()
            j.igual(j.folha(), "Intervalo", "folha depois da troca no intervalo")
        j.acao("Começar o 2º tempo")
    with j.passo("segundo tempo", essencial=True):
        v = j.jogar_ate("fim")
        placar = j.S("s.match.score")
        j.igual(j.S("s.match.finished"), True, "partida encerrada")
        j.igual(j.js("() => [...document.querySelectorAll('.hero .score b')].map((b) => +b.textContent)"), placar, "placar do cartão final")
        j.igual(v["gols"], sum(placar), "gols na lista de lances")
    with j.passo("fechar a rodada", essencial=True):
        j.tap('[data-act="close"]', "Fechar a rodada")
        j.espera("() => document.querySelector('[data-act=\"continue\"]')", 12, "o relatório não abriu")
        j.igual(j.S("[s.season.round, s.match]"), [r0 + 1, None], "rodada fechada")
        w = j.S("s.finance.history[0]")
        j.igual(w["balance"], j.S("s.club.money"), "caixa do relatório")
        if not j.dilemas:
            j.igual(w["balance"] - caixa0, w["net"], "resultado da semana contra a diferença de caixa")
        t = j.texto(".panel__root")
        for parte in ("Finanças da semana", "Outros resultados", "Colocação", "Público"):
            j.confere(parte.lower() in t.lower(), f'o relatório não traz "{parte}"')
    with j.passo("voltar do relatório"):
        j.tap('[data-act="continue"]', "Continuar")
        j.espera("() => !document.querySelector('.is-immersive') && document.querySelector('[data-act=\"play\"], [data-act=\"next\"]')", 10, "não voltou ao pré-jogo")
        j.livre()
    if j.run.a.encadear:
        return
    with j.passo("1× até o primeiro gol"):
        j.abrir("gol"); j.livre(); j.aba("match")
        j.jogar()
        j.ritmo(1)
        t0 = time.time()
        v = j.jogar_ate("gol", pular=False)
        j.nota(f"primeiro gol aos {v['relogio']} depois de {time.time() - t0:.0f} s em 1×")
        j.igual(sum(int(x) for x in v["placar"]), 1, "placar depois do primeiro gol")
        if j.run.gl:
            viva(j)


@cenario("temporada", "avançar até virar a temporada pela interface; acesso, queda e título, com a liga nova conferida")
def c_temporada(j):
    def virar(rotulo, passo):
        with j.passo(f"{rotulo}: fim da temporada"):
            j.aba("match")
            while not j.S("s.season.over"):
                j.simular()
            j.espera("() => document.querySelector('.finale')", 10, "o fim da temporada não apareceu")
            sm = j.S("s.season.summary")
            quer = "Campeão" if sm["champion"] else "Subiu" if sm["promoted"] else "Caiu" if sm["relegated"] else "Fim de temporada"
            j.confere(quer in j.texto(".finale"), f'o cartão final diz "{j.texto(".finale")}" e o resumo pede "{quer}"')
            cob = j.js("() => { const h = document.querySelector('.finale h2'), b = document.querySelector('[data-act=\"next\"]'); if (!h || !b) return null; const r = h.getBoundingClientRect(), q = b.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), Math.round(q.top), Math.round(q.bottom), r.bottom > q.top + 2 && r.top < q.bottom - 2 && r.right > q.left && r.left < q.right]; }")
            if cob and cob[4]:      # item 5a do arquivo de defeitos
                st_ = j.corrente; st_["avisos"].append({"tipo": "estético", "texto": f'fim de temporada: o botão "Começar a próxima temporada" ({cob[2]} a {cob[3]} px) cobre o título "{quer}" ({cob[0]} a {cob[1]} px)'})
                j.nota(f"{rotulo}: o botão fixo cobre o título do fim de temporada (item 5a)")
            elif cob:
                j.nota(f"{rotulo}: título do fim de temporada livre do botão (item 5a)")
            passo["antes"] = [j.S("s.season.division"), j.S("s.season.number"), sm, j.S("s.club.money")]
            j.nota(f"{rotulo}: {sm['position']}º, {quer.lower()}")
        with j.passo(f"{rotulo}: temporada nova"):
            div, num, sm, caixa = passo["antes"]
            j.tap('[data-act="next"]', "Começar a próxima temporada")
            j.abre_folha(f"Temporada {num + 1}"); j.vistoria("resumo da virada"); j.foto(f"{rotulo}: virada")
            j.acao("Vamos lá"); j.livre()
            nova = div + (1 if sm["promoted"] else -1 if sm["relegated"] else 0)
            j.igual(j.S("[s.season.number, s.season.division, s.season.round, s.season.over]"), [num + 1, nova, 0, False], "temporada nova")
            j.igual(j.S("s.teams.length"), j.S(f"sim.DIVISIONS[{nova}].teams"), "times na liga nova")
            j.confere(j.S(f"sim.DIVISIONS[{nova}].name") in j.texto(".hud__season"), "a barra do topo não mostra a divisão nova")
            j.aba("league")
            j.tap('.panel [data-seg="table"]')
            j.igual(j.page.locator(".trow[data-pos]").count(), j.S("s.teams.length"), "linhas da tabela nova")
            j.confere(j.S("sim.leagueTable(s).every((r) => r.p === 0 && r.pts === 0)"), "a tabela nova já começa com pontos")
            j.vistoria("tabela nova")
            j.aba("match"); j.simular(); j.aba("club")

    comeca(j, "rico")
    virar("temporada inteira pela interface", {})
    if j.run.a.encadear:
        return
    for estado, rotulo, campo in (("acesso", "acesso", "promoted"), ("queda", "queda", "relegated"), ("titulo", "título da divisão mais alta", "champion")):
        p = {}
        with j.passo(f"{rotulo}: abrir", essencial=False):
            j.abrir(estado); j.livre()
        virar(rotulo, p)
        with j.passo(f"{rotulo}: conferir", vistoria=False, foto=False):
            j.confere(p.get("antes") and p["antes"][2][campo], f"o resumo não marcou {campo}")
        if estado == "acesso":
            with j.passo("segunda temporada pela simulação dentro da página"):
                n = j.js("""() => { const { sim, ctx } = __e2e, s = ctx.state; let n = 0;
                  while (!s.season.over && n < 80) { while (s.pendingEvent && s.pendingEvent.options.some((_, i) => sim.resolveEvent(s, i).ok)); sim.autoLineup(s); const r = sim.quickSim(s); if (!r.ok) return r.reason; n++; }
                  while (s.pendingEvent && s.pendingEvent.options.some((_, i) => sim.resolveEvent(s, i).ok)); ctx.commit(); return n; }""")
                j.confere(isinstance(n, int), f"a simulação parou: {n}")
                j.nota(f"{n} rodadas jogadas pela API (sim.quickSim) na liga nova")
                j.livre()
            virar("depois do acesso", {})


@cenario("mercado", "filtrar, contratar e vender pela interface, responder à proposta de outro clube")
def c_mercado(j):
    comeca(j, "rico")
    with j.passo("filtros do mercado", essencial=True):
        j.aba("market")
        for f in ("GK", "DEF", "MID", "ATT", "all"):
            j.tap(f'.panel .segmented [data-seg="{f}"]'); j.vistoria("filtro " + f)
        j.igual(j.page.locator(".panel [data-listing]").count(), j.S("s.market.listings.length"), "jogadores na lista")
    with j.passo("contratar"):
        op = j.S("s.market.listings.filter((l) => l.price <= s.club.money).sort((a, b) => a.price - b.price).map((l) => [l.id, l.player.id, l.price])[0]")
        if not op or j.S("s.squad.filter((p) => !p.temp).length >= sim.squadLimits(s).max"):
            j.nota("nada para contratar com este caixa: passo pulado")
        else:
            lid, pid, preco = op
            antes = j.S("s.club.money")
            j.tap(f'.panel [data-listing="{lid}"]', "jogador à venda"); j.abre_folha(); j.vistoria("ficha do mercado"); j.foto("ficha do mercado")
            j.tap(".sheet-layer:not(.is-closing) .sheet__actions .btn--primary", "Contratar")
            j.efeito("(id) => __e2e.state().squad.some((p) => p.id === id)", pid, 10, "o contratado não chegou ao elenco")
            j.igual(j.S("s.club.money"), antes - preco, "caixa depois da contratação")
            j.abre_folha("Contrato assinado"); j.assentar()      # a contratação é uma cena (signing.js); a compra já valeu antes dela
            nick = j.page.evaluate("(id) => { const p = __e2e.sim.playerById(__e2e.state(), id); return p.nick || p.name; }", pid)
            j.confere(nick in j.texto(".sheet-layer:not(.is-closing) .sg-stage"), f"a cena da contratação não diz quem chegou ({nick})")
            j.vistoria("contratação como cena"); j.foto("contratação como cena")
            j.acao("Bem-vindo ao clube"); j.espera("() => !document.querySelector('.sg-stage')", 6, "a cena da contratação não fechou")
            j.confere(not j.tem(f'.panel [data-listing="{lid}"]'), "o contratado continua à venda")
    with j.passo("vender"):
        j.livre(); j.tap('.panel [data-act="sell"]', "Vender alguém do elenco")
        j.espera("() => __e2e.screen === 'squad' && document.querySelector('.panel .prow')", 10, "não abriu a lista do elenco")
        pid = j.S("s.squad.filter((p) => !p.temp && !s.lineup.starters.includes(p.id) && p.id !== s.lineup.captainId).sort((a, b) => a.ovr - b.ovr)[0].id")
        antes, preco = j.page.evaluate("(id) => [__e2e.state().club.money, __e2e.sim.sellPrice(__e2e.state(), id)]", pid)
        j.tap(f'.panel .prow[data-player="{pid}"]'); j.abre_folha()
        if j.tem('.sheet .segmented [data-seg="deal"]'):
            j.tap('.sheet .segmented [data-seg="deal"]'); j.assentar()
        j.acao("Vender"); j.page.wait_for_timeout(500); j.assentar()
        j.confere(j.js(AVISO), "vender não pediu confirmação nem aviso do auxiliar")
        j.vistoria("confirmação da venda")
        j.efeito("(id) => !__e2e.state().squad.some((p) => p.id === id)", pid, 10, "o vendido continua no elenco")
        j.igual(j.S("s.club.money"), antes + preco, "caixa depois da venda")
        j.confere(j.page.evaluate("(id) => !__e2e.state().lineup.starters.includes(id)", pid), "o vendido continua escalado")
        j.livre()
    if j.run.a.encadear:
        return
    for sim_, act in ((False, "refuse"), (True, "accept")):
        with j.passo("proposta de outro clube: " + ("aceitar" if sim_ else "recusar")):
            j.abrir("oferta"); j.livre(); j.aba("market")
            if not j.S("s.offers.length"):
                j.nota("a proposta venceu antes de chegar à tela"); continue
            oid, pid, preco, antes = j.S("[s.offers[0].id, s.offers[0].playerId, s.offers[0].price, s.club.money]")
            j.vistoria("proposta na mesa")
            j.tap(f'.panel [data-offer="{oid}"] [data-act="{act}"]')
            j.efeito("(id) => !__e2e.state().offers.some((o) => o.id === id)", oid, 10, "a proposta continua na mesa")
            j.igual(j.page.evaluate("(id) => __e2e.state().squad.some((p) => p.id === id)", pid), not sim_, "jogador no elenco")
            j.igual(j.S("s.club.money"), antes + (preco if sim_ else 0), "caixa")


@cenario("liga", "tabela, ficha de um rival, rodadas passadas e futuras, relatório do olheiro")
def c_liga(j):
    comeca(j, "rico")
    with j.passo("tabela", essencial=True):
        j.aba("league"); j.tap('.panel [data-seg="table"]')
        tela = j.js("() => [...document.querySelectorAll('.trow[data-pos] [data-team]')].map((b) => b.dataset.team)")
        j.igual(tela, j.S("sim.leagueTable(s).map((r) => r.teamId)"), "ordem da tabela")
    with j.passo("ficha de um rival"):
        j.tap('.trow:not(.trow--me) [data-team]', "um rival"); j.abre_folha(); j.vistoria("ficha do rival"); j.foto("ficha do rival"); j.fecha_folha()
    with j.passo("ficha do próprio clube"):
        j.tap('.trow--me [data-team]', "o próprio clube"); j.abre_folha(); j.vistoria("ficha do clube"); j.fecha_folha()
    with j.passo("rodadas"):
        j.tap('.panel [data-seg="rounds"]'); j.assentar()
        n = j.S("s.season.totalRounds")
        for passo, sel in ((-1, '[data-nav="-1"]'), (1, '[data-nav="1"]')):
            for _ in range(n + 2):
                if not j.tem(sel + ":not([disabled])"):
                    break
                j.tap(sel)
            j.confere(f"Rodada {1 if passo < 0 else n}" in j.texto(".roundnav"), f"não chegou à ponta das rodadas: {j.texto('.roundnav')}")
            j.vistoria("ponta das rodadas")
        j.tap('.panel [data-seg="table"]')
    with j.passo("relatório do olheiro"):
        j.aba("match")
        j.confere(j.tem(".scout"), "sem relatório do olheiro no pré-jogo")
        nome = j.S("sim.nextFixture(s).opponent.name")
        j.confere(nome.split()[-1] in j.texto(".scout"), f"o olheiro fala de outro time, não de {nome}")
        if j.tem('[data-act="apply-scout"]'):
            j.tap('[data-act="apply-scout"]', "Aplicar")
            j.espera("() => /armado assim/.test(document.querySelector('.scout')?.innerText || '')", 6, "aplicar a sugestão não mudou o quadro")


@cenario("save", "recarregar na gestão, no meio do jogo e no intervalo; saves de versões antigas abrem e jogam uma rodada")
def c_save(j):
    cmp = """(antes) => { const a = JSON.parse(antes), b = __e2e.state(), d = []; (function f(x, y, p) { if (d.length > 6 || Object.is(x, y)) return;
      if (x && y && typeof x === 'object' && typeof y === 'object') { for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) f(x[k], y[k], p ? p + '.' + k : k); } else d.push(`${p}: ${JSON.stringify(x)?.slice(0, 40)} virou ${JSON.stringify(y)?.slice(0, 40)}`); })(a, b, ''); return d; }"""
    disco = "() => JSON.parse(localStorage.getItem('legacyfc.save.v1')).json"
    comeca(j, "rico")
    with j.passo("recarregar na gestão"):
        j.aba("squad"); j.tap('.segwrap [data-seg="lineup"]'); j.tap('.panel [data-formation="3-5-2"]')
        antes = j.S("JSON.stringify(s)")
        j.recarregar()
        dif = j.js(cmp, antes)
        j.confere(not dif, "o estado voltou diferente: " + "; ".join(dif))
        j.igual(j.S("s.lineup.formation"), "3-5-2", "formação depois de recarregar")
        j.livre()
    with j.passo("recarregar no meio do jogo"):
        j.aba("match")
        j.escalar()
        j.jogar()
        j.ritmo(4); v = j.jogar_ate(25)
        salvo = j.js(disco)
        j.recarregar()
        dif = j.js(cmp, salvo)
        j.confere(not dif, "a partida voltou diferente do que foi salvo: " + "; ".join(dif))
        j.confere(j.S("!!s.match"), "a partida sumiu ao recarregar")
        j.confere("Partida em andamento" in j.texto(".panel__root"), "não avisa que há partida em andamento")
        j.vistoria("partida em andamento"); j.foto("partida em andamento")
        j.tap('[data-act="resume"]', "Voltar para o jogo")
        j.espera("() => document.querySelector('.livebar')", 30, "a partida não reabriu")
        d = j.js(LIVE)
        j.confere(d["lances"] >= 1, "os lances anteriores não voltaram")
        j.nota(f"parou aos {v['relogio']}, voltou aos {d['relogio']}")
    with j.passo("recarregar no intervalo"):
        j.ritmo(4); j.jogar_ate("intervalo")
        j.recarregar(); j.tap('[data-act="resume"]', "Voltar para o jogo")
        j.abre_folha("Intervalo", 30); j.vistoria("intervalo reaberto")
        j.fecha_folha(); j.assentar(); j.vistoria("intervalo sem a folha")
        j.tap('.live [data-act="second"]', "Começar o 2º tempo pelo painel"); j.ritmo(4)
        j.jogar_ate("fim")
    with j.passo("recarregar no apito final"):
        r = j.S("s.season.round")
        j.recarregar(); j.tap('[data-act="resume"]', "Ver o resultado")
        j.tap('[data-act="close"]', "Fechar a rodada", 30)
        j.espera("() => document.querySelector('[data-act=\"continue\"]')", 12, "o relatório não abriu")
        j.igual(j.S("s.season.round"), r + 1, "rodada fechada depois de recarregar")
    if j.run.a.encadear:
        return
    for nome, pack in j.run.antigos():
        with j.passo(f"save {nome}"):
            j.abrir(pack)
            m, over, r, num = j.S("[!!s.match, s.season.over, s.season.round, s.season.number]")
            if m:
                j.tap('[data-act="resume"]', "Voltar para o jogo")
                j.espera("() => document.querySelector('.board')", 30, "a partida salva não reabriu")
                if j.tem(".livebar"):
                    j.ritmo(4)
                j.jogar_ate("fim")
                j.tap('[data-act="close"]', "Fechar a rodada")
                j.espera("() => document.querySelector('[data-act=\"continue\"]')", 12, "o relatório não abriu")
                j.igual(j.S("s.season.round"), r + 1, "rodada")
            else:
                j.livre(); j.vistoria("clube"); j.aba("match")
                if over:
                    j.tap('[data-act="next"]', "Começar a próxima temporada"); j.abre_folha("Temporada"); j.acao("Vamos lá"); j.livre()
                    j.igual(j.S("s.season.number"), num + 1, "temporada")
                j.simular()


# ---------------------------------------------------------------- cenários das telas novas
EXTRA = r"""// Estados a mais para tools/e2e.py (telas novas). Mesmo formato de tools/fixtures/preparar.mjs.
import { resolve } from 'node:path'; import { pathToFileURL } from 'node:url';
const [kind, root = '.'] = process.argv.slice(2);
const sim = await import(pathToFileURL(resolve(root, 'js/sim/index.js')).href);
const club = { clubName: 'União da Serra', shortName: 'UNS', colors: { primary: '#c62832', secondary: '#ffffff' } };
const start = (seed) => sim.newGame({ ...club, seed });
function answer(s, pick = 0) { for (let g = 0; g < 6 && s.pendingEvent; g++) { const n = s.pendingEvent.options.length; let ok = false; for (let i = 0; i < n && !ok; i++) ok = sim.resolveEvent(s, (i + pick) % n).ok; if (!ok) break; } }
function week(s, pick) { answer(s, pick); sim.autoLineup(s); const r = sim.quickSim(s); if (!r.ok) throw new Error(r.reason); }
function hunt(what, make, tries = 200) { for (let k = 1; k <= tries; k++) { const s = make(`e2e-${what}-${k}`); if (s) return s; } throw new Error(`nenhuma semente chegou em "${what}"`); }
const KINDS = {
  // proposta de TV na mesa e coletiva esperando, sem decisão pendente
  imprensa: () => hunt('imprensa', (seed) => { const s = start(seed); for (let i = 0; i < 12 && !s.season.over; i++) { week(s); answer(s); if (!s.pendingEvent && sim.tvOffer(s) && sim.conferenceInfo(s)?.remaining > 0 && sim.pressActions(s)?.exclusive?.ok) { s.club.money = Math.max(s.club.money, 60000); return s; } } return null; }, 120),
  // multa do tribunal no extrato da última semana
  multa: () => hunt('multa', (seed) => { const s = start(seed); for (let i = 0; i < 13 && !s.season.over; i++) { week(s, 0); answer(s, 0); if (s.finance.history[0]?.expense?.fines > 0 && !s.pendingEvent) return s; } return null; }, 150),
  // portões fechados em vigor
  portoes: () => hunt('portoes', (seed) => { const s = start(seed); for (let i = 0; i < 13 && !s.season.over; i++) { week(s, 0); answer(s, 0); if (sim.disciplineInfo(s)?.closedDoors > 0 && !s.pendingEvent && !s.season.over) return s; } return null; }, 150),
  // decisão do mundo (torcida, juiz, tribunal, política) esperando resposta
  mundo: () => hunt('mundo', (seed) => { const s = start(seed); for (let i = 0; i < 13 && !s.season.over; i++) { week(s); if (s.pendingEvent && String(s.pendingEvent.id).includes(':')) return s; answer(s); } return null; }, 120),
  // time muito forte na estreia: a primeira vitória (e a página do caderno do pai) vem no primeiro jogo
  estreia: () => hunt('estreia', (seed) => { const s = start(seed); for (const p of s.squad) { p.ovr = 80; p.pot = Math.max(p.pot || 0, 80); p.energy = 96; } sim.autoLineup(s);
    const t = JSON.parse(JSON.stringify(s)), r = sim.quickSim(t); return r.ok && sim.recentForm(t, sim.playerTeam(t).id, 1)[0] === 'W' && !t.pendingEvent ? s : null; }, 40),
  // proposta que troca de marca com multa, e o caixa abaixo da multa
  trocamarca: () => hunt('trocamarca', (seed) => { const s = start(seed);
    for (let i = 0; i < 13 && !s.season.over; i++) { week(s); answer(s);
      for (const o of sim.sponsorOffers(s).filter((o) => !o.blocked && !o.replaces)) sim.acceptSponsor(s, o.id);
      const o = sim.sponsorOffers(s).find((o) => o.replaces && o.penalty > 0 && !o.blocked);
      if (o && !s.pendingEvent) { s.club.money = Math.max(0, o.penalty - 100); return s; } }
    return null; }, 60),
  // próximo jogo à noite e com chuva (aceita a TV de horário noturno quando aparece)
  noitechuva: () => hunt('noitechuva', (seed) => { if (!sim.matchSky) return start(seed); const s = start(seed);
    for (let i = 0; i < 13 && !s.season.over; i++) { week(s); answer(s); if (s.season.over) break;
      const tv = sim.tvOffer(s); if (tv && /(19|20|21|22)h/.test(tv.kickoff)) sim.respondTv(s, true);
      const q = sim.matchSky(s); if (q && q.night && q.raining && !s.pendingEvent) { s.club.money = Math.max(s.club.money, 50000); return s; } }
    return null; }, 80),
  // partida em que um jogador nosso se machuca no segundo tempo (sem nenhuma troca antes): a folha de troca abre sozinha
  lesao2t: () => hunt('lesao2t', (seed) => { const s = start(seed); week(s); week(s); answer(s); if (s.pendingEvent) return null; sim.autoLineup(s);
    const t = JSON.parse(JSON.stringify(s)); if (!sim.startMatch(t).ok) return null; const mine = t.match.isHome ? 'home' : 'away'; let first = null;
    for (let e = sim.stepMatch(t); e; e = sim.stepMatch(t)) if (e.type === 'injury' && e.side === mine && !first) first = [e.minute, t.match.onPitch.includes(e.playerId) && t.match.subsLeft > 0 && t.match.bench.length > 0];
    return first && first[0] >= 52 && first[0] <= 84 && first[1] ? s : null; }, 120),
  // vestiário: três insatisfeitos, quatro titulares no bagaço, caixa folgado
  vestiario: () => { const s = start('e2e-vestiario'); for (let i = 0; i < 4; i++) week(s); answer(s); sim.autoLineup(s); s.club.money = 200000;
    const out = s.squad.filter((p) => !p.temp && !s.lineup.starters.includes(p.id)).slice(0, 3); out.forEach((p, i) => { p.morale = 22 + i * 6; });
    s.lineup.starters.slice(1, 5).forEach((id, i) => { const p = s.squad.find((x) => x.id === id); p.energy = 28 + i * 4; });
    for (const p of s.squad) if (!s.lineup.starters.includes(p.id)) p.energy = Math.max(p.energy, 92);
    return s; },
  // elenco titular cansado, banco inteiro: o auxiliar tem troca para fazer
  cansado: () => { const s = start('e2e-cansado'); for (let i = 0; i < 3; i++) week(s); answer(s); sim.autoLineup(s);
    for (const p of s.squad) { p.injuredWeeks = 0; if ('suspended' in p) p.suspended = 0; p.energy = s.lineup.starters.includes(p.id) ? 46 : 96; } sim.autoLineup(s);
    for (const p of s.squad) p.energy = s.lineup.starters.includes(p.id) ? 44 : 96;
    return s; },
};
if (!KINDS[kind]) { console.error('Tipos: ' + Object.keys(KINDS).join(', ')); process.exit(2); }
const state = KINDS[kind]();
process.stdout.write(JSON.stringify({ v: 1, savedAt: Date.now(), json: JSON.stringify(state) }));
"""


def fundar(j, nome="Atlético Campo Belo"):
    """Jogo novo pela interface, do título ao clube."""
    j.abrir(None)
    j.tap("#btn-new", "Novo jogo")
    j.espera("() => document.querySelector('.letter')", 8, "a carta não apareceu")
    j.tap("#btn-letter-next", "Aceitar o terreno")
    j.espera("() => document.querySelector('#club-name')", 8, "a fundação não abriu")
    j.page.locator("#club-name").fill(nome)
    j.tap("#btn-found", "Fundar o clube")
    j.page.wait_for_timeout(400)
    if j.js("() => !!document.querySelector('#err-color')?.textContent.trim()"):
        j.tap("#color-primary-1"); j.tap("#color-secondary-2"); j.tap("#btn-found", "Fundar o clube")
    j.no_clube()


def conduzir(j, pronto, limite, que):
    """Segue o que o jogo põe na frente (auxiliar, avisos, perguntas de sim ou não, dilemas) até `pronto` (JS) dar verdadeiro."""
    fim, parado = time.time() + limite * j.run.a.devagar, time.time()
    while not j.js(pronto):
        if j.aviso(confirmar=True) or j.tutor_passo() or j.dilema() or j.pagina():
            parado = time.time(); continue
        j.page.wait_for_timeout(150)
        ocupado = j.js("() => !!(__e2e.tutor && __e2e.tutor.tutorBusy())")
        if ocupado and time.time() - parado > 7 * j.k and j.folha() is not None and not j.js(AVISO):
            j.nota(f'tutorial calado com a folha "{j.folha()}" aberta por cima: fechei a folha, como o jogador faria'); j.fecha_folha(); parado = time.time()
        if not ocupado and time.time() - parado > 3 * j.k:
            return False       # o auxiliar foi embora sem chegar lá: o roteiro decide
        if time.time() > fim:
            raise Falha(f"{que}: não chegou dentro do limite; último cartão do auxiliar: {j.trilha[-1] if j.trilha else 'nenhum'}")
    return True


@cenario("primeira", "primeira vez: jogo novo seguindo o auxiliar pela primeira semana e pelo primeiro jogo até o fim; depois perguntar ao auxiliar; outro jogo novo dispensando o tutorial; e parar no meio e retomar")
def c_primeira(j):
    j.tutor_modo = "seguir"
    with j.passo("fundar e receber o auxiliar", essencial=True):
        fundar(j)
        j.espera("() => document.querySelector('.tt-layer:not(.is-away)')", 8, "clube novo: o auxiliar não apareceu sozinho")
        t = j.tutor()
        j.confere("tour-out" in t["acts"], 'o primeiro cartão do tutorial não oferece "Já sei jogar"')
        j.confere("tour-pause" in t["acts"], "o cartão do tutorial não tem o botão de parar")
    with j.passo("seguir a primeira semana até o apito", essencial=True):
        chegou = conduzir(j, "() => !!__e2e.state().match", 300, "primeira semana com o auxiliar")
        if not chegou:
            j.nota(f"o auxiliar saiu antes do jogo (último cartão: {j.trilha[-1] if j.trilha else 'nenhum'}); fui ao jogo sozinho")
            j.livre(); j.aba("match"); j.escalar(); j.jogar()
        m = j.js("() => __e2e.memo()") or {}
        j.confere(m.get("done", {}).get("semana"), f"a trilha da primeira semana não ficou marcada como feita (anotações: {json.dumps(m)[:160]})")
        j.nota(f"primeira semana: {len(j.trilha)} cartões do auxiliar vistos; patrocínios assinados: {j.S('(sim.sponsorSlots(s) || []).reduce((n, x) => n + x.deals.length, 0)')}")
    with j.passo("primeiro jogo com o auxiliar", essencial=True):
        j.jogar_ate("fim", limite=400)
        j.confere(j.S("s.match.finished"), "a partida não terminou")
    with j.passo("fechar a rodada com o auxiliar", essencial=True):
        ok = conduzir(j, "() => !document.querySelector('.is-immersive') && !__e2e.state().match && !(__e2e.tutor && __e2e.tutor.tutorBusy())", 120, "fechar a primeira rodada")
        if not ok or j.S("!!s.match") or j.tem(".is-immersive"):
            if j.tem('[data-act="close"]'):
                j.tap('[data-act="close"]', "Fechar a rodada")
            j.espera("() => document.querySelector('[data-act=\"continue\"]')", 12, "o relatório não abriu")
            j.tap('[data-act="continue"]', "Continuar")
            conduzir(j, "() => !document.querySelector('.is-immersive') && !(__e2e.tutor && __e2e.tutor.tutorBusy())", 60, "voltar do relatório")
        j.igual(j.S("[s.season.round, !!s.match]"), [1, False], "rodada depois do primeiro jogo")
        m = j.js("() => __e2e.memo()") or {}
        j.confere(m.get("done", {}).get("jogo"), f"a trilha do primeiro jogo não ficou marcada como feita (anotações: {json.dumps(m)[:200]})")
        j.confere(not j.js("() => !!document.querySelector('.tt-layer')"), "a camada do tutorial continua na página depois de a trilha acabar")
        j.nota("cartões do auxiliar, na ordem: " + " | ".join(j.trilha)[:900])
    with j.passo("depois do tutorial, tudo livre"):
        j.tutor_modo = "pular"
        j.livre()
        for aba in ("club", "squad", "league", "market", "match"):
            j.aba(aba); j.vistoria(aba)
        j.confere(not j.js("() => !!document.querySelector('.tt-layer:not(.is-away)')"), "sobrou cartão do tutorial na tela")
    with j.passo("perguntar ao auxiliar"):
        j.aba("club")
        j.confere(j.tem("#ask-assistant"), "o rosto do auxiliar não está na tela do Clube")
        j.tap("#ask-assistant", "rosto do auxiliar"); j.abre_folha("Pergunte")
        j.vistoria("auxiliar"); j.foto("auxiliar aberto")
        j.confere(len(j.texto(".sheet .tt-now .tt-say p")) > 10, "o auxiliar abriu sem dizer o que faria")
        n = j.page.locator(".sheet .tt-chip[data-ask]").count()
        j.confere(n > 0, "o auxiliar não oferece nenhuma pergunta pronta")
        rot = j.texto(".sheet .tt-chip[data-ask]")
        j.tap(".sheet .tt-chip[data-ask]", "pergunta pronta")
        j.espera("() => (document.querySelector('.sheet .tt-thread .tt-turn .tt-say p')?.textContent.trim().length || 0) > 10", 10, f'a pergunta pronta "{rot}" ficou sem resposta')
        j.vistoria("resposta pronta")
        j.page.locator("#tt-question").fill("Como eu ganho mais dinheiro?")
        j.page.locator('.sheet .tt-form button[type="submit"]').click()
        j.espera("() => { const t = document.querySelector('.sheet .tt-thread .tt-turn'); return t && /dinheiro/.test(t.querySelector('.tt-q')?.textContent || '') && (t.querySelector('.tt-say p')?.textContent.trim().length || 0) > 10 && !t.querySelector('[data-act=\"ask-stop\"]'); }", 30, "a pergunta escrita ficou sem resposta")
        j.nota(f'{n} perguntas prontas; "Como eu ganho mais dinheiro?" respondeu: ' + j.texto(".sheet .tt-thread .tt-turn .tt-say p")[:140])
        j.vistoria("resposta escrita"); j.foto("auxiliar respondeu")
        j.fecha_folha()
        j.confere(j.folha() is None, "a folha do auxiliar não fechou")
    if j.run.a.encadear:
        return
    with j.passo("outro jogo novo, dispensando o tutorial", essencial=True):
        fundar(j, "Esporte Clube Aurora")
        j.espera("() => document.querySelector('.tt-layer:not(.is-away)')", 8, "clube novo: o auxiliar não apareceu sozinho")
        j.vistoria("primeiro cartão"); j.foto("primeiro cartão")
        j.tutor_modo = "pular"
        j.confere(j.tutor_passo(), "não deu para dispensar o tutorial")
        j.confere(not j.js("() => !!document.querySelector('.tt-layer')"), '"Já sei jogar" deixou a camada do tutorial na página')
        m = j.js("() => __e2e.memo()") or {}
        j.confere(m.get("off", {}).get("semana") and not m.get("active"), f"dispensar não ficou anotado: {json.dumps(m)[:160]}")
        for aba in ("squad", "league", "market", "match", "club"):
            j.aba(aba); j.vistoria(aba)
        j.aba("match"); j.simular()
        j.igual(j.S("s.season.round"), 1, "rodada jogada depois de dispensar o tutorial")
        j.confere(not j.js("() => !!document.querySelector('.tt-layer:not(.is-away)')"), "o tutorial voltou sozinho depois de dispensado")
        j.recarregar(); j.livre()
        j.confere(not j.js("() => !!document.querySelector('.tt-layer:not(.is-away)')"), "o tutorial voltou sozinho depois de recarregar a página")
    with j.passo("parar no meio e retomar pelo Clube"):
        fundar(j, "Sociedade Boa Vista")
        j.tutor_modo = "seguir"
        j.espera("() => document.querySelector('.tt-layer:not(.is-away)')", 8, "o auxiliar não apareceu")
        for _ in range(8):       # até o caixa aberto
            if j.folha() is not None:
                break
            j.aviso(confirmar=True) or j.tutor_passo()
        j.espera("() => document.querySelector('.tt-layer:not(.is-away)')", 8, "o auxiliar não apontou nada dentro da folha do caixa")
        j.page.locator('.tt-layer:not(.is-away) [data-act="tour-pause"]').click()
        j.espera("() => !document.querySelector('.tt-layer')", 6, "parar o tutorial não tirou a camada da tela")
        j.vistoria("depois de parar"); j.fecha_folha(); j.aba("squad"); j.aba("club")
        j.confere(j.tem('.tt-offer [data-act="trail-go"]'), 'o Clube não mostra o convite "Parou no meio" para continuar o tutorial')
        j.vistoria("convite para continuar"); j.foto("parou no meio")
        j.tap('.tt-offer [data-act="trail-go"]', "Continuar o tutorial")
        j.espera("() => document.querySelector('.tt-layer:not(.is-away)')", 8, "Continuar não trouxe o tutorial de volta")
        j.confere("2 de" in j.tutor()["passo"] or "3 de" in j.tutor()["passo"] or "4 de" in j.tutor()["passo"], f"o tutorial não retomou de onde parou: {j.tutor()['passo']}")
        j.page.keyboard.press("Escape")
        j.espera("() => !document.querySelector('.tt-layer')", 6, "Esc não parou o tutorial")
        j.aba("squad"); j.aba("club")
        j.tap('.tt-offer [data-act="trail-no"]', "Agora não")
        j.confere(not j.tem(".tt-offer[data-trail=\"semana\"]"), '"Agora não" não tirou o convite da tela')
        j.tutor_modo = "pular"; j.aba("match"); j.simular()


@cenario("troca", "substituição nova: tocar em quem sai, reservas da posição, placa; Auxiliar troca sozinho numa partida inteira, com as trocas dele nos lances; e desligar no meio")
def c_troca(j):
    feitas = "s.match.events.filter((e) => e.type === 'sub' && e.auto).map((e) => [e.minute, e.outId, e.inId, e.tag || ''])"
    with j.passo("abrir a partida", essencial=True):
        j.abrir("cansado"); j.livre(); j.aba("match"); j.escalar(); j.jogar()
        j.confere(j.tem('[data-act="auto-subs"]'), 'a partida não mostra a chave "Auxiliar troca sozinho"')
        j.igual(j.page.locator('[data-act="auto-subs"]').get_attribute("aria-checked"), "false", "a chave do auxiliar no começo")
    with j.passo("trocar na mão: quem sai, reservas da posição, placa"):
        j.ritmo(2); j.jogar_ate(8)
        j.tap('[data-act="sub"]', "Trocar"); j.abre_folha()
        j.igual(j.js("() => document.querySelector('.sheet-layer--swap .swap').dataset.step"), "out", "passo inicial da folha de troca")
        j.confere(j.page.locator(".sheet-layer--swap .ftok[data-out]").count() == j.S("s.match.onPitch.length"), "o campinho da troca não mostra todos os que estão em campo")
        j.vistoria("quem sai"); j.foto("troca: quem sai")
        sai = j.S("(() => { const b = s.match.bench.map((id) => sim.playerById(s, id)).filter(Boolean), v = sim.pitchSlots(s).filter((x) => x.id && x.pos === 'MID' && b.some((p) => p.pos === 'MID')); return v.length ? v[0].id : null; })()")
        j.tap(f'.sheet-layer--swap .ftok[data-out="{sai}"]' if sai else ".sheet-layer--swap .ftok[data-out]", "quem sai")
        j.espera("() => document.querySelector('.sheet-layer--swap .swap').dataset.step === 'in'", 6, 'tocar em quem sai não levou a "quem entra"')
        j.assentar(); j.vistoria("quem entra"); j.foto("troca: quem entra")
        j.confere(j.tem('.sheet-layer--swap .cand[aria-pressed="true"]'), "o melhor reserva da posição não vem marcado")
        j.tap('.sheet-layer--swap [data-act="swap-prev"]', "voltar para quem sai")
        j.espera("() => document.querySelector('.sheet-layer--swap .swap').dataset.step === 'out'", 6, "voltar não devolveu ao passo de quem sai")
        sai, entra = j.trocar(sai=sai)
        nomes = j.page.evaluate("([a, b]) => [a, b].map((id) => { const p = __e2e.sim.playerById(__e2e.state(), id); return p.nick || p.name; })", [sai, entra])
        placa = j.js("() => document.querySelector('.board__cap .subboard')?.getAttribute('aria-label') || ''")
        j.confere(nomes[0] in placa and nomes[1] in placa, f'a placa de substituição diz "{placa}" e a troca foi sai {nomes[0]}, entra {nomes[1]}')
        j.confere(j.js("(n) => [...document.querySelectorAll('.feed .ev--sub')].some((e) => e.innerText.includes(n[0]) && e.innerText.includes(n[1]))", nomes), "a troca feita na mão não apareceu nos lances")
        j.foto("placa de substituição")
    with j.passo("ligar o Auxiliar troca sozinho e jogar até o fim", essencial=True):
        j.tap('[data-act="auto-subs"]', "Auxiliar troca sozinho")
        j.igual(j.page.locator('[data-act="auto-subs"]').get_attribute("aria-checked"), "true", "a chave depois do toque")
        j.confere(j.S("sim.autoSubs(s)"), "a chave ligou na tela, mas a simulação não sabe")
        j.confere(not j.tem('[data-act="advice-swap"]'), "com o auxiliar trocando, a sugestão de troca continua na tela")
        j.vistoria("chave ligada"); j.foto("auxiliar ligado")
        j.ritmo(4)
        j.jogar_ate("intervalo")
        j.confere(not j.tem(".sheet-layer--swap"), "com o auxiliar ligado a folha de troca abriu sozinha")
        j.acao("Começar o 2º tempo")
        j.jogar_ate("fim")
        autos = j.S(feitas)
        j.nota(f"trocas do auxiliar na partida: {len(autos)} " + "; ".join(f"{a[0]}' {a[3]}" for a in autos))
        j.confere(len(autos) > 0, "partida inteira com titulares em 44 de energia e o auxiliar ligado: ele não fez nenhuma troca")
        tela = j.js("() => [...document.querySelectorAll('.feed .ev')].map((e) => e.innerText.replace(/\\s+/g, ' '))")
        for minuto, o, i, tag in autos:
            a, b = j.page.evaluate("([a, b]) => [a, b].map((id) => { const p = __e2e.sim.playerById(__e2e.state(), id); return p.nick || p.name; })", [o, i])
            j.confere(any("O auxiliar mexeu" in t and a in t and b in t for t in tela), f"a troca do auxiliar aos {minuto}' (sai {a}, entra {b}) não aparece nos lances")
        j.igual(j.S("s.match.subsLeft"), 5 - 1 - len(autos), "trocas restantes no fim (uma na mão e as do auxiliar)")
    with j.passo("fechar e abrir a rodada seguinte"):
        j.tap('[data-act="close"]', "Fechar a rodada")
        j.espera("() => document.querySelector('[data-act=\"continue\"]')", 12, "o relatório não abriu")
        j.tap('[data-act="continue"]', "Continuar"); j.livre()
        j.S("(s.squad.forEach((p) => { p.energy = s.lineup.starters.includes(p.id) ? 44 : 96; }), ctx.commit(), 1)")      # preparo do teste: titulares cansados de novo
        j.aba("match"); j.escalar(); j.jogar()
        ligado = j.page.locator('[data-act="auto-subs"]').get_attribute("aria-checked")
        j.nota(f"na partida seguinte a chave do auxiliar começa {'ligada' if ligado == 'true' else 'desligada'}")
        j.igual(ligado == "true", j.S("!!sim.autoSubs(s)"), "a chave na tela contra a simulação, na partida seguinte")
        if ligado != "true":
            j.tap('[data-act="auto-subs"]', "Auxiliar troca sozinho")
    with j.passo("desligar no meio", essencial=True):
        j.ritmo(4); j.jogar_ate(52)
        antes = j.S(feitas)
        j.tap('[data-act="auto-subs"]', "desligar o auxiliar")
        j.igual(j.page.locator('[data-act="auto-subs"]').get_attribute("aria-checked"), "false", "a chave depois de desligar")
        j.confere(not j.S("sim.autoSubs(s)"), "a chave desligou na tela, mas a simulação continua trocando")
        j.vistoria("chave desligada")
        j.jogar_ate("fim")
        depois = j.S(feitas)
        j.igual(len(depois), len(antes), "trocas do auxiliar depois de desligado")
        j.nota(f"segunda partida: {len(antes)} trocas do auxiliar até os 52', nenhuma depois de desligar")
        j.tap('[data-act="close"]', "Fechar a rodada"); j.espera("() => document.querySelector('[data-act=\"continue\"]')", 12, "o relatório não abriu")
        j.tap('[data-act="continue"]', "Continuar"); j.livre()


@cenario("conversa", "conversa com jogador insatisfeito (tom, reação, moral, chamar o próximo), recado do auxiliar, preleção antes do jogo, rodízio de um toque com Desfazer e um por um")
def c_conversa(j):
    comeca(j, "vestiario")
    seg = lambda s: j.tap(f'.segwrap [data-seg="{s}"]', "seção " + s)
    with j.passo("achar o insatisfeito", essencial=True):
        j.aba("squad"); seg("list"); j.assentar()
        tristes = j.S("s.squad.filter((p) => !p.temp && p.morale < 42).sort((a, b) => a.morale - b.morale).map((p) => p.id)")
        j.confere(len(tristes) >= 2, "o estado preparado não tem dois insatisfeitos")
        if j.tem('.panel [data-filter="unhappy"]'):
            j.tap('.panel [data-filter="unhappy"]', "filtro Insatisfeitos"); j.assentar()
            j.igual(j.page.locator(".panel .prow").count(), len(tristes), "linhas no filtro de insatisfeitos")
        j.tap(f'.panel .prow[data-player="{tristes[0]}"]', "o mais insatisfeito"); j.abre_folha()
        j.tap('.sheet .segmented [data-seg="bond"]'); j.assentar(600); j.vistoria("ficha: vínculo")
        j.confere(j.tem('.sheet [data-act="talk"]'), "a ficha do insatisfeito não oferece a conversa")
    with j.passo("conversa: tom, reação e moral"):
        pid = tristes[0]
        m0 = j.page.evaluate("(id) => __e2e.sim.playerById(__e2e.state(), id).morale", pid)
        antes, depois, tom, bots = conversar(j)
        m1 = j.page.evaluate("(id) => __e2e.sim.playerById(__e2e.state(), id).morale", pid)
        j.igual(round(m1), round(depois), "moral na cena contra a moral no estado")
        j.confere(round(m0) == round(antes), f"a cena abriu mostrando moral {antes} e o jogador tinha {m0:.1f}")
        j.confere(m1 != m0 or j.js("() => document.querySelector('.sheet-layer--talk .tk-stage').dataset.state") == "same", "a moral não mudou e a cena não diz que ele ficou igual")
    with j.passo("chamar o próximo"):
        bots = j.js("() => [...document.querySelectorAll('.sheet-layer--talk:not(.is-closing) .sheet__actions .btn')].map((b) => b.innerText.trim())")
        chama = [b for b in bots if b.startswith("Chamar")]
        if not chama:
            j.nota(f"a cena não ofereceu chamar o próximo (botões: {bots}): a fila só existe quando a conversa abre pelo recado do auxiliar")
        else:
            nome0 = j.texto(".sheet-layer--talk .sheet__title")
            j.page.locator(".sheet-layer--talk:not(.is-closing) .sheet__actions .btn", has_text="Chamar").click()
            j.espera("(n) => document.querySelector('.sheet-layer--talk .sheet__title')?.textContent !== n && document.querySelector('.sheet-layer--talk [data-talk]')", 8, "chamar o próximo não trocou o jogador da cena", nome0)
            j.assentar(); j.vistoria("próximo da fila"); j.foto("conversa: o próximo")
        j.page.locator(".sheet-layer--talk:not(.is-closing) .sheet__actions .btn").first.click() if j.js("() => document.querySelectorAll('.sheet-layer--talk:not(.is-closing) .sheet__actions .btn').length") else j.fecha_folha()
        j.espera("() => !document.querySelector('.sheet-layer--talk:not(.is-closing)')", 6, "a cena da conversa não fechou")
        j.livre()
    with j.passo("recado do auxiliar leva à conversa"):
        alerta = '.panel [data-alert]:has(.alert__go:text("Conversar"))'
        for s_ in ("locker", "lineup", "list", "training"):
            seg(s_); j.assentar()
            if s_ == "locker":
                j.vistoria("vestiário")
            if j.tem(alerta):
                j.nota(f"recado \"Conversar\" do auxiliar encontrado em Elenco > {s_}"); break
        if not j.tem(alerta):
            j.aba("club"); j.assentar()
        if j.tem(alerta):
            n = j.S("s.talks.used")
            j.tap(alerta, "recado do auxiliar"); j.page.wait_for_timeout(700)
            if j.tem(".sheet-layer--talk"):
                j.assentar(); j.vistoria("conversa pelo recado")
                tons = j.js("() => [...document.querySelectorAll('.sheet-layer--talk [data-talk]')].map((b) => b.dataset.talk)")
                if tons:
                    j.tap(f'.sheet-layer--talk [data-talk="{tons[-1]}"]', "tom " + tons[-1])
                    j.espera("() => document.querySelector('.sheet-layer--talk .tk-after')", 10, "o jogador não reagiu")
                    j.igual(j.S("s.talks.used"), n + 1, "conversas usadas pelo recado")
                    bots = j.js("() => [...document.querySelectorAll('.sheet-layer--talk:not(.is-closing) .sheet__actions .btn')].map((b) => b.innerText.trim())")
                    j.nota(f"conversa aberta pelo recado do auxiliar; botões no fim: {bots}")
                    if any(b.startswith("Chamar") for b in bots):
                        nome0 = j.texto(".sheet-layer--talk .sheet__title")
                        j.page.locator(".sheet-layer--talk:not(.is-closing) .sheet__actions .btn", has_text="Chamar").click()
                        j.espera("(n) => document.querySelector('.sheet-layer--talk .sheet__title')?.textContent !== n", 8, "Chamar o próximo não trocou o jogador", nome0)
                        j.assentar(); j.vistoria("próximo pelo recado")
            else:
                j.nota(f"o recado do auxiliar abriu \"{j.folha()}\", não a conversa")
        else:
            j.nota("NÃO TESTADO: chamar o próximo. Nenhum recado \"Conversar\" do auxiliar na tela (Elenco e Clube), com três jogadores de moral abaixo de 35")
        j.livre()
        for _ in range(3):
            if j.folha() is None:
                break
            j.fecha_folha()
    with j.passo("rodízio de um toque e Desfazer"):
        j.aba("squad"); seg("lineup"); j.assentar()
        j.confere(j.tem('[data-act="rotate"]'), "com quatro titulares no bagaço, a Escalação não mostra o cartão do rodízio")
        j.vistoria("cartão do rodízio"); j.foto("cartão do rodízio")
        antes = j.S("s.lineup.starters.slice()")
        j.tap('[data-act="rotate"]', "Rodar o time")
        j.espera("(a) => JSON.stringify(__e2e.state().lineup.starters) !== a", 6, "Rodar o time não mexeu na escalação", json.dumps(antes, separators=(",", ":")))
        mudou = sum(1 for a, b in zip(antes, j.S("s.lineup.starters.slice()")) if a != b)
        j.confere(j.tem(DESFAZER), "o rodízio não oferece Desfazer")
        j.tap(DESFAZER, "Desfazer")
        j.espera("(a) => JSON.stringify(__e2e.state().lineup.starters) === a", 6, "Desfazer não devolveu a escalação", json.dumps(antes, separators=(",", ":")))
        j.nota(f"rodízio de um toque: {mudou} trocas, desfeitas com Desfazer")
        j.assentar(); j.vistoria("depois de desfazer")
    with j.passo("rodízio um por um"):
        j.confere(j.tem('[data-act="rotation"]'), 'o cartão do rodízio sumiu depois de desfazer')
        j.tap('[data-act="rotation"]', "Um por um"); j.abre_folha("Rodízio"); j.vistoria("folha do rodízio"); j.foto("rodízio um por um")
        linhas = j.page.locator('.sheet .rot[data-rot]').count()
        j.confere(linhas > 0, "a folha do rodízio abriu sem ninguém para poupar")
        antes = j.S("s.lineup.starters.slice()")
        quem = j.page.locator(".sheet .rot[data-rot]").first.get_attribute("data-rot")
        j.tap('.sheet .rot [data-act="spare"]', "Poupar")
        j.espera("(id) => !__e2e.state().lineup.starters.includes(id)", 6, "Poupar não tirou o jogador do time", quem)
        j.espera("(id) => !document.querySelector(`.sheet .rot[data-rot=\"${id}\"]`)", 6, "a linha de quem foi poupado continua na folha", quem)
        j.confere(j.tem(DESFAZER), "poupar não oferece Desfazer")
        j.tap(DESFAZER, "Desfazer")
        j.espera("(a) => JSON.stringify(__e2e.state().lineup.starters) === a", 6, "Desfazer não devolveu o poupado", json.dumps(antes, separators=(",", ":")))
        j.espera("(id) => document.querySelector(`.sheet .rot[data-rot=\"${id}\"]`)", 6, "depois de Desfazer a linha não voltou para a folha", quem)
        j.assentar()
        j.tap('.sheet [data-act="rotate-all"]', "Rodar o time")
        j.espera("(a) => JSON.stringify(__e2e.state().lineup.starters) !== a", 6, "Rodar o time, na folha, não mexeu na escalação", json.dumps(antes, separators=(",", ":")))
        j.assentar(1800); j.vistoria("depois de rodar tudo")
        j.fecha_folha()
    with j.passo("preleção antes do jogo"):
        j.aba("match"); j.escalar()
        if j.tem('.panel [data-act="team-talk"]'):
            j.tap('.panel [data-act="team-talk"]', "Falar com o time")
            tom = j.falar_ao_time()
            j.espera("() => document.querySelector('.panel .bubble')", 6, "o pré-jogo não mostra o que foi dito")
            j.nota(f"preleção: tom {tom}")
        else:
            j.problema("passo", "o pré-jogo não oferece a preleção")


@cenario("preso", "ninguém fica preso: temporadas seguidas pela interface no modo rápido, respondendo a tudo o que aparece (dilema, mundo, coletiva, TV, patrocínio, renovação, proposta, obra, dívida, acesso e queda); toda tela precisa de saída; mede o tempo de uma rodada")
def c_preso(j):
    n_temp = j.run.a.temporadas
    tempos = {"simular": [], "voltar": [], "aba": [], "ao_vivo": []}
    visto = {}
    vez = {"n": 0}

    def conta(k, n=1):
        visto[k] = visto.get(k, 0) + n

    def alterna():
        vez["n"] += 1
        return vez["n"] % 2 == 1

    def aba(id_):
        t = time.time(); j.aba(id_); tempos["aba"].append(time.time() - t)

    def some(cond, arg=None, limite=12, que="a ação não teve efeito"):
        j.efeito(cond, arg, limite, que)

    def fecha_tudo():
        for _ in range(6):
            if j.folha() is None:
                break
            if not j.frente() and not j.aviso(confirmar=False):
                j.fecha_folha()
        if j.tem("#watch-back"):
            j.tap("#watch-back", "Voltar")

    def atalhos():
        aba("club")
        for sel in ("#open-goal", "#open-works", "#open-sponsors", "#open-press", "#open-supporters", "#open-world", "#open-court", "#open-staff", "#open-legacy", "#more-news"):
            if not j.tem(sel):
                continue
            j.tap(sel, sel); j.page.wait_for_timeout(500); j.assentar()
            t = j.folha()
            j.vistoria(f"{sel}" + (f' "{t}"' if t else ""))
            if t and sel == "#open-press":
                for a in j.js("() => [...document.querySelectorAll('.sheet-layer:not(.is-closing) button[data-aba]')].map((b) => b.dataset.aba)"):      # a própria folha também leva data-aba
                    j.tap(f'.sheet-layer:not(.is-closing) button[data-aba="{a}"]', "aba " + a); j.assentar(); j.vistoria(f"imprensa > {a}")
            if t and sel == "#open-legacy" and not j.tem(".sheet-layer--legado:not(.is-closing)"):
                for a in j.js("() => [...document.querySelectorAll('.sheet-layer:not(.is-closing) button[data-aba]')].map((b) => b.dataset.aba)"):
                    j.tap(f'.sheet-layer:not(.is-closing) button[data-aba="{a}"]', "aba " + a); j.assentar(); j.vistoria(f"memória > {a}")
            if t and sel == "#open-supporters":
                for a in j.js("() => [...document.querySelectorAll('.sheet-layer:not(.is-closing) button[data-seg]')].map((b) => b.dataset.seg)"):
                    j.tap(f'.sheet-layer:not(.is-closing) button[data-seg="{a}"]', "seção " + a); j.assentar(); j.vistoria(f"torcida > {a}")
            fecha_tudo()
            if j.js("() => __e2e.screen") != "club":
                aba("club")

    def patrocinio():
        todas = j.S("(sim.sponsorOffers(s) || []).map((o) => [o.id, o.blocked || '', o.replaces ? o.penalty || 0 : 0])")
        ofs = [o[0] for o in todas if not o[1]]
        if not todas:
            return
        j.livre(); j.tap("#hud-money", "caixa"); j.abre_folha("Finanças")
        j.tap('.com-seg [data-seg="patrocinios"]', "Patrocínios"); j.assentar(); j.vistoria("patrocínios")
        for oid, motivo, _ in todas:      # proposta travada pela simulação: o botão vem travado e o cartão diz por quê (docs/UX.md)
            b = j.page.locator(f'.sheet [data-k="ok-{oid}"]')
            if motivo and b.count():
                cartao = j.js("(id) => document.querySelector(`.sheet [data-offer=\"${id}\"]`)?.innerText.replace(/\\s+/g, ' ') || ''", oid)
                j.confere(b.first.is_disabled(), f'a simulação trava a proposta ("{motivo}") e o botão Assinar está liberado')
                j.confere(motivo[:24] in cartao, f'proposta travada ("{motivo}") e o cartão não diz por quê')
                conta("patrocínio travado, com o motivo no cartão")
        if not ofs:
            fecha_tudo(); return
        oid = ofs[0]
        multa = next(o[2] for o in todas if o[0] == oid)
        if multa > 0 and multa > j.S("s.club.money"):      # troca de marca com multa que o caixa não paga e a proposta não veio travada: a simulação recusa; o jogo tem que dizer por quê
            j.tap(f'.sheet [data-k="ok-{oid}"]', "Assinar")
            disse, fim = False, time.time() + 8 * j.k
            while time.time() < fim and not disse:
                j.aviso(confirmar=True)
                disse = j.js("() => [...document.querySelectorAll('.toast')].some((t) => /Falta caixa/.test(t.innerText))")
                j.page.wait_for_timeout(150)
            j.confere(disse, "assinar um patrocínio com multa que o caixa não paga não fez nada e não disse por quê")
            j.corrente["avisos"].append({"tipo": "regra de UX", "texto": f"patrocínio que troca de marca com multa de {multa} e caixa {j.S('s.club.money')}: o botão Assinar aceita o toque, pede confirmação e só então recusa (\"Falta caixa para a multa\")"})
            conta("patrocínio com multa sem caixa: recusado depois do toque e da confirmação")
        elif alterna():
            j.tap(f'.sheet [data-k="ok-{oid}"]', "Assinar")
            some("(id) => !(__e2e.sim.sponsorOffers(__e2e.state()) || []).some((o) => o.id === id)", oid, que="assinar o patrocínio não tirou a proposta da mesa")
            conta("patrocínio assinado")
        else:
            j.tap(f'.sheet [data-k="no-{oid}"]', "Recusar")
            some("(id) => !(__e2e.sim.sponsorOffers(__e2e.state()) || []).some((o) => o.id === id) || !document.querySelector(`.sheet [data-k=\"no-${id}\"]`)", oid, que="recusar o patrocínio não tirou a proposta da tela")
            conta("patrocínio recusado")
        j.assentar(); j.vistoria("patrocínios depois da resposta")
        for s in ("socios", "negocios", "resumo"):
            if j.tem(f'.com-seg [data-seg="{s}"]'):
                j.tap(f'.com-seg [data-seg="{s}"]', s); j.assentar(); j.vistoria("finanças > " + s)
        fecha_tudo()

    def obra():
        op = j.S("sim.listBuildings(s).filter((b) => b.canUpgrade.ok && b.next.cost * 3 < s.club.money && !(b.buildWeeksLeft > 0)).map((b) => [b.id, b.name])[0]")
        if not op:
            return
        aba("club"); j.tap("#work-" + op[0], op[1]); j.abre_folha(); j.vistoria("folha da obra")
        j.tap(".sheet-layer:not(.is-closing) .sheet__actions .btn--primary", "Construir")
        some("(id) => __e2e.state().buildings[id].buildWeeksLeft > 0", op[0], que=f"a obra {op[1]} não começou")
        conta("obra começada"); fecha_tudo()

    def mercado():
        aba("market"); j.vistoria("mercado")
        ofs = j.S("(s.offers || []).map((o) => o.id)")
        if ofs:
            oid, sim_ = ofs[0], alterna()
            j.tap(f'.panel [data-offer="{oid}"] [data-act="{"accept" if sim_ else "refuse"}"]', "proposta por jogador")
            some("(id) => !(__e2e.state().offers || []).some((o) => o.id === id)", oid, que="a proposta por jogador continua na mesa depois da resposta")
            conta("proposta por jogador " + ("aceita" if sim_ else "recusada")); j.assentar(); j.vistoria("mercado depois da proposta")
        if j.tem(".panel .pr-rumor [data-opt]"):
            n = j.S("(s.press?.rumors || []).length")
            j.tap(".panel .pr-rumor [data-opt]", "resposta ao boato"); j.page.wait_for_timeout(500); j.assentar(); j.vistoria("boato respondido"); conta("boato respondido")
        falta = j.S("sim.squadLimits(s).max - s.squad.filter((p) => !p.temp).length")
        op = j.S("s.market.listings.filter((l) => l.price * 4 < s.club.money).sort((a, b) => b.player.ovr - a.player.ovr).map((l) => [l.id, l.player.id])[0]")
        if op and falta > 2 and j.S("s.squad.filter((p) => !p.temp).length") < 20 and alterna():
            j.tap(f'.panel [data-listing="{op[0]}"]', "jogador à venda"); j.abre_folha(); j.vistoria("ficha do mercado")
            j.tap(".sheet-layer:not(.is-closing) .sheet__actions .btn--primary", "Contratar")
            some("(id) => __e2e.state().squad.some((p) => p.id === id)", op[1], que="o contratado não chegou ao elenco")
            conta("contratação"); fecha_tudo()

    def renovar():
        aba("squad"); j.tap('.segwrap [data-seg="list"]', "lista"); j.assentar()
        if not j.tem('.panel [data-filter="contract"]'):
            return
        j.tap('.panel [data-filter="contract"]', "Contrato no fim"); j.assentar(); j.vistoria("contratos no fim")
        ids = j.js("() => [...document.querySelectorAll('.panel .prow[data-player]')].map((r) => r.dataset.player)")[:3]
        for pid in ids:
            if not j.tem(f'.panel .prow[data-player="{pid}"]'):
                continue
            j.tap(f'.panel .prow[data-player="{pid}"]', "jogador no fim do contrato"); j.abre_folha()
            j.tap('.sheet .segmented [data-seg="deal"]', "Contrato"); j.assentar(600); j.vistoria("ficha: contrato")
            if j.tem('.sheet [data-act="renew"]:not([disabled])'):
                antes = j.page.evaluate("(id) => __e2e.sim.playerById(__e2e.state(), id).contract?.seasons", pid)
                j.tap('.sheet [data-act="renew"]', "Renovar")
                some("([id, a]) => __e2e.sim.playerById(__e2e.state(), id).contract?.seasons > a", [pid, antes], que="Renovar não aumentou o contrato")
                conta("renovação")
            else:
                conta("renovação recusada pelo jogador")
            fecha_tudo()
        if j.tem('.panel [data-filter="all"]'):
            j.tap('.panel [data-filter="all"]', "Todos")

    def escalar():
        aba("squad"); j.tap('.segwrap [data-seg="lineup"]', "Escalação"); j.assentar()
        if j.tem('[data-act="rotate"]:not([disabled])') and alterna():
            j.tap('[data-act="rotate"]', "Rodar o time"); conta("rodízio"); j.assentar()
        elif j.tem('[data-act="auto"]'):
            j.tap('[data-act="auto"]', "Automática"); j.assentar()
        presos = j.S("(sim.lineupProblems(s) || []).filter((x) => x.blocking).length")
        if presos and j.tem('[data-act="fix"]'):
            j.tap('[data-act="fix"]', "Resolver"); j.assentar(); conta("pendência resolvida pelo botão")
        j.vistoria("escalação")
        presos = j.S("(sim.lineupProblems(s) || []).filter((x) => x.blocking).map((x) => x.kind + ': ' + (x.text || ''))")
        j.confere(not presos, f"PRESO: a escalação tem pendência que nem Automática nem Resolver tiram: {presos}")

    def coletiva(onde):
        if not j.tem("#open-conference"):
            return
        if not alterna() and j.tem('[data-act="skip-conf"]'):
            j.tap('[data-act="skip-conf"]', "Sair sem falar")
            j.confere(j.aviso(confirmar=True), 'sair sem falar não pediu confirmação')
            j.page.wait_for_timeout(500)
            if j.folha():
                j.assentar(); j.vistoria(f'"{j.folha()}"'); fecha_tudo()
            conta("coletiva: saiu calado"); return
        j.tap("#open-conference", "Falar"); j.abre_folha(); j.vistoria("coletiva " + onde)
        for k in range(8):
            if j.tem(".sheet-layer:not(.is-closing) [data-answer]"):
                r = j.js("() => [...document.querySelectorAll('.sheet-layer:not(.is-closing) [data-answer]')].map((b) => b.dataset.answer)")
                j.tap(f'.sheet-layer:not(.is-closing) [data-answer="{r[(k + vez["n"]) % len(r)]}"]', "resposta")
                some("() => !document.querySelector('.sheet-layer:not(.is-closing) [data-answer]')", que="a resposta da coletiva não teve efeito")
                j.assentar(); j.vistoria("coletiva: consequência"); conta("pergunta de coletiva respondida")
            bots = j.js("() => [...document.querySelectorAll('.sheet-layer:not(.is-closing) .sheet__actions .btn')].map((b) => b.innerText.trim())")
            if not bots:
                raise Falha("PRESO: a coletiva ficou sem botão para seguir")
            ult = bots[-1]
            j.page.locator(".sheet-layer:not(.is-closing) .sheet__actions .btn").last.click(); j.page.wait_for_timeout(350)
            if ult == "Sair da sala":
                break
        j.espera("() => !document.querySelector('.pr-sheet--conf')?.closest('.sheet-layer:not(.is-closing)')", 6, "a sala da coletiva não fechou")
        conta("coletiva")

    def pre_jogo(r):
        aba("match"); j.vistoria("pré-jogo")
        if j.tem('[data-act="tv-yes"]'):
            sim_ = alterna()
            j.tap('[data-act="tv-yes"]' if sim_ else '[data-act="tv-no"]', "proposta de TV")
            some("() => !document.querySelector('[data-act=\"tv-yes\"]')", que="a resposta à TV não mudou o cartão")
            j.igual(j.S("s.press.tv?.accepted"), sim_, "resposta à TV no estado")
            conta("TV " + ("aceita" if sim_ else "recusada")); j.assentar(); j.vistoria("TV respondida")
        coletiva("antes do jogo")
        if r % 4 == 1 and j.tem('.panel [data-act="team-talk"]'):
            j.tap('.panel [data-act="team-talk"]', "Falar com o time"); j.falar_ao_time(); conta("preleção")
            if j.tem('[data-act="talk-ok"]'):
                j.tap('[data-act="talk-ok"]', "Entendido")

    def rodada(ao_vivo):
        r0 = j.S("s.season.round")
        j.confere(not j.page.locator('[data-act="play"]').is_disabled(), "PRESO: Jogar está desabilitado no pré-jogo: " + j.js("() => document.querySelector('.fixes')?.innerText.replace(/\\s+/g, ' ').slice(0, 200) || 'sem cartão de pendência na tela'"))
        t0 = time.time()
        if ao_vivo:
            j.jogar(); j.ritmo(4)
            if j.tem('[data-act="auto-subs"]') and j.page.locator('[data-act="auto-subs"]').get_attribute("aria-checked") != "true" and alterna():
                j.tap('[data-act="auto-subs"]', "Auxiliar troca sozinho")
            j.jogar_ate("fim")
            inc = j.S("s.match.events.filter((e) => e.type === 'incident').map((e) => e.incident?.kind || '?')")
            if inc:
                conta("incidente em campo", len(inc)); j.nota("incidentes ao vivo: " + ", ".join(sorted(set(inc))))
            conta("troca do auxiliar", j.S("s.match.events.filter((e) => e.type === 'sub' && e.auto).length"))
            j.vistoria("apito final")
            tempos["ao_vivo"].append(time.time() - t0)
            j.tap('[data-act="close"]', "Fechar a rodada")
        else:
            j.tap('[data-act="sim"]', "Simular")
        fim = time.time() + 30 * j.k
        while not j.js("() => !!document.querySelector('[data-act=\"continue\"]')"):
            if not j.frente() and time.time() > fim:
                raise Falha("PRESO: o relatório da rodada não abriu")
            j.page.wait_for_timeout(60)
        t1 = time.time()
        j.igual(j.S("s.season.round"), r0 + 1, "rodada depois de jogar")
        j.assentar(); j.vistoria("relatório")
        if j.S("s.finance.history[0].expense.fines") > 0:
            conta("multa no extrato"); j.confere("Multas" in j.texto(".panel__root"), "a semana teve multa e o relatório não mostra a linha Multas")
        if j.S("s.club.money") < 0:
            conta("rodada fechada no vermelho")
        coletiva("depois do jogo")
        if j.tem(".panel .mw-choice #event-option-0"):      # decisão do árbitro dentro do relatório: responde aqui ou deixa para o diálogo da saída
            if alterna():
                ops = j.js("() => [...document.querySelectorAll('.panel .mw-choice [id^=\"event-option-\"]')].filter((b) => !b.disabled).map((b) => b.id)")
                if ops:
                    j.tap(".panel .mw-choice #" + ops[vez["n"] % len(ops)], "decisão do árbitro no relatório")
                    j.efeito("() => !document.querySelector('.panel .mw-choice #event-option-0')", None, 10, "a decisão do árbitro respondida no relatório continua na tela")
                    j.confere(not j.S("/^juiz:/.test(s.pendingEvent?.id || '')"), "a decisão do árbitro respondida no relatório continua pendente")
                    conta("decisão do árbitro respondida no relatório"); j.assentar(); j.vistoria("relatório depois da decisão do árbitro")
                elif j.tem('.panel .mw-choice [data-act="event-later"]'):
                    j.tap('.panel .mw-choice [data-act="event-later"]', "Decidir depois")
                else:
                    j.problema("coberto", "decisão do árbitro no relatório com todas as opções travadas e sem Decidir depois")
            else:
                conta("decisão do árbitro deixada para a saída do relatório")
        t2 = time.time()
        j.tap('[data-act="continue"]', "Continuar")
        j.espera("() => !document.querySelector('.is-immersive')", 12, "PRESO: a tela não voltou do relatório")
        t3 = time.time()
        if not ao_vivo:
            tempos["simular"].append(t1 - t0); tempos["voltar"].append(t3 - t2)
        j.livre()

    def virada(t):
        aba("match")
        j.espera("() => document.querySelector('.finale')", 10, "o fim da temporada não apareceu")
        sm = j.S("s.season.summary"); div0, num0 = j.S("[s.season.division, s.season.number]")
        j.vistoria("fim da temporada"); j.foto(f"fim da temporada {t}")
        conta("acesso" if sm["promoted"] else "queda" if sm["relegated"] else "permanência")
        if sm["champion"]:
            conta("título")
        j.nota(f"temporada {num0}: {sm['position']}º na divisão {sm['divisionName']}, caixa {j.S('s.club.money')}")
        aba("club"); j.vistoria("clube com a temporada encerrada")
        renovar(); mercado(); aba("match")
        j.tap('[data-act="next"]', "Começar a próxima temporada")
        j.abre_folha(f"Temporada {num0 + 1}"); j.vistoria("resumo da virada"); j.foto(f"virada para a temporada {num0 + 1}")
        j.acao("Vamos lá"); j.livre()
        j.igual(j.S("[s.season.number, s.season.round, s.season.over]"), [num0 + 1, 0, False], "temporada nova")
        j.igual(j.S("s.season.division"), div0 + (1 if sm["promoted"] else -1 if sm["relegated"] else 0), "divisão nova")

    bloco = os.path.join(OUT, f"preso-bloco-{j.size}.json")      # o jogo como ficou no fim: o bloco seguinte continua daqui (--continuar)
    with j.passo("continuar do bloco anterior" if j.run.a.continuar else "fundar o clube e dispensar o tutorial", essencial=True):
        if j.run.a.encadear and j.page and j.js("() => !!(window.__e2e && __e2e.ctx)"):
            j.livre(); aba("club")
        elif j.run.a.continuar:
            j.confere(os.path.isfile(bloco), f"--continuar pede o arquivo do bloco anterior ({os.path.relpath(bloco, ROOT)}), e ele não existe")
            j.abrir(open(bloco, encoding="utf8").read().strip()); j.livre()
            j.nota(f"continuando do bloco anterior: temporada {j.S('s.season.number')}, rodada {j.S('s.season.round') + 1}, divisão {j.S('sim.DIVISIONS[s.season.division].name')}, caixa {j.S('s.club.money')}")
        else:
            fundar(j); j.livre()
        j.confere(not j.js("() => !!document.querySelector('.tt-layer:not(.is-away)')"), "o tutorial continua na tela depois de dispensado")
    for _ in range(n_temp):
        t = j.S("s.season.number")
        total = j.S("s.season.totalRounds")
        tent = {}
        while not j.S("s.season.over"):
            r = j.S("s.season.round") + 1
            tent[r] = tent.get(r, 0) + 1
            if tent[r] > 1:      # a rodada não saiu com o passeio completo: tenta só o essencial; se nem assim, o jogador está preso
                with j.passo(f"T{t} rodada {r}: só escalar e simular", essencial=True):
                    j.recuperar(); fecha_tudo(); j.livre()
                    j.confere(tent[r] < 3, f"PRESO: a rodada {r} da temporada {t} não foi jogada nem só com Automática e Simular")
                    escalar(); aba("match"); rodada(False)
                continue
            with j.passo(f"T{t} rodada {r}", foto=(r % 3 == 1)):
                j.livre()
                if t == 2 and r == 4:      # preparo do teste: caixa no vermelho, para ver o que o jogo faz com a dívida
                    j.S("(s.club.money = -Math.max(4000, Math.round(Math.abs(s.club.money) * 0.2)), ctx.commit(), 1)"); j.nota(f"T2 rodada 4: caixa posto em {j.S('s.club.money')} pelo teste, para ver a dívida"); j.livre()
                    j.tap("#hud-money", "caixa"); j.abre_folha("Finanças"); j.vistoria("finanças no vermelho"); j.foto("finanças no vermelho"); fecha_tudo(); conta("dívida forçada pelo teste")
                if r % 3 == 1:
                    atalhos()
                else:
                    aba("club"); j.vistoria("clube")
                patrocinio()
                if r % 2 == 0:
                    obra()
                if r % 3 == 0 or j.S("(s.offers || []).length"):
                    mercado()
                if r >= total - 2:
                    renovar()
                if r % 5 == 2:
                    aba("league"); j.vistoria("liga")
                escalar()
                pre_jogo(r)
                rodada(ao_vivo=(r in (3, 9)))
        with j.passo(f"T{t}: virar a temporada", essencial=True):
            virada(t)
    try:      # guarda o jogo para o bloco seguinte
        pack = j.js("() => localStorage.getItem('legacyfc.save.v1')")
        if pack:
            with open(bloco, "w", encoding="utf8") as fh:
                fh.write(pack)
            j.nota(f"jogo guardado para o bloco seguinte em {os.path.relpath(bloco, ROOT)} (rode de novo com --continuar)")
    except (PWError, OSError):
        pass
    med = lambda v: sorted(v)[len(v) // 2] if v else 0
    j.nota(f"TEMPO DE UMA RODADA no modo mais rápido (Simular): {med(tempos['simular']):.1f} s do toque até o relatório e {med(tempos['voltar']):.1f} s do Continuar até o pré-jogo (medianas de {len(tempos['simular'])} rodadas; pior: {max(tempos['simular'] or [0]):.1f} s e {max(tempos['voltar'] or [0]):.1f} s; carga da máquina {os.getloadavg()[0]:.1f})")
    j.nota(f"partida ao vivo em 4×, do toque em Jogar ao apito final: mediana {med(tempos['ao_vivo']):.0f} s em {len(tempos['ao_vivo'])} partidas")
    j.nota(f"troca de aba: mediana {med(tempos['aba']):.2f} s, pior {max(tempos['aba'] or [0]):.2f} s em {len(tempos['aba'])} trocas")
    j.nota("apareceu e foi respondido: " + ", ".join(f"{k} {v}" for k, v in sorted(visto.items()) if v))
    tipos = {}
    for x in j.respostas:
        k = x.split(":")[0] if not x.startswith("dilema [") else "decisão " + x[8:].split("]")[0].split(":")[0]
        tipos[k] = tipos.get(k, 0) + 1
    j.nota("perguntas do jogo: " + ", ".join(f"{k} {v}" for k, v in sorted(tipos.items())))


@cenario("imprensa", "imprensa e mundo: proposta de TV aceita com o horário do jogo mudando e a cota no extrato, coletiva respondida até o fim, exclusiva dada; decisão do mundo respondida; multa do tribunal e portões fechados aparecendo no extrato e no jogo")
def c_imprensa(j):
    with j.passo("proposta de TV", essencial=True):
        j.abrir("imprensa"); j.livre(); j.aba("match")
        tv = j.S("sim.tvOffer(s)")
        j.confere(tv and j.tem('[data-act="tv-yes"]'), "o estado preparado tem proposta de TV e o pré-jogo não mostra o cartão")
        j.vistoria("proposta de TV"); j.foto("proposta de TV")
        cartao = j.texto(".pr-offer")
        m = re.search(r"(\d{1,2})h(\d{2})?", tv["kickoff"])
        hora = f"{m.group(1)}:{m.group(2) or '00'}" if m else ""
        j.confere(hora and hora in cartao, f'o cartão da TV não mostra o horário novo ({tv["kickoff"]}): "{cartao[:120]}"')
        j.tap('[data-act="tv-yes"]', "Aceitar")
        j.espera("() => document.querySelector('.pr-offer.is-on')", 6, "aceitar a TV não mudou o cartão")
        j.igual(j.S("s.press.tv.accepted"), True, "proposta de TV no estado")
        j.confere("Jogo na TV" in j.texto(".pr-offer") and hora in j.texto(".pr-offer"), "depois de aceitar, o cartão não diz Jogo na TV com o horário")
        j.assentar(); j.vistoria("TV aceita"); j.foto("TV aceita")
    with j.passo("coletiva até o fim"):
        c0 = j.S("sim.conferenceInfo(s)")
        j.confere(c0 and j.tem("#open-conference"), "o estado preparado tem coletiva e o pré-jogo não mostra o convite")
        p0 = j.S("JSON.stringify([s.press.pressure, s.press.hype, s.press.outlets, s.board, s.supporters?.mood])")
        j.tap("#open-conference", "Falar"); j.abre_folha(); j.vistoria("sala da coletiva"); j.foto("coletiva: pergunta")
        respondidas = 0
        for k in range(10):
            if j.tem(".sheet-layer:not(.is-closing) [data-answer]"):
                r = j.js("() => [...document.querySelectorAll('.sheet-layer:not(.is-closing) [data-answer]')].map((b) => b.dataset.answer)")
                j.tap(f'.sheet-layer:not(.is-closing) [data-answer="{r[k % len(r)]}"]', "resposta " + r[k % len(r)])
                j.efeito("() => !document.querySelector('.sheet-layer:not(.is-closing) [data-answer]')", None, 10, "a resposta da coletiva não teve efeito")
                respondidas += 1
                j.assentar(); j.vistoria("consequência da resposta")
                j.confere(j.tem(".sheet-layer:not(.is-closing) .pr-mine"), "a coletiva não mostra o que você disse")
                if respondidas == 1:
                    j.foto("coletiva: consequência")
            bots = j.js("() => [...document.querySelectorAll('.sheet-layer:not(.is-closing) .sheet__actions .btn')].map((b) => b.innerText.trim())")
            j.confere(bots, "a coletiva ficou sem botão para seguir")
            j.page.locator(".sheet-layer:not(.is-closing) .sheet__actions .btn").last.click(); j.page.wait_for_timeout(400)
            if bots[-1] == "Sair da sala":
                break
        j.espera("() => !document.querySelector('.pr-sheet--conf')?.closest('.sheet-layer:not(.is-closing)')", 6, "a sala da coletiva não fechou")
        j.igual(respondidas, c0["remaining"], "perguntas respondidas na coletiva")
        j.confere(not (j.S("sim.conferenceInfo(s)") or {}).get("remaining"), "a coletiva respondida continua pendente")
        j.confere(not j.tem("#open-conference"), "o convite da coletiva continua no pré-jogo depois de respondida")
        j.confere(j.S("JSON.stringify([s.press.pressure, s.press.hype, s.press.outlets, s.board, s.supporters?.mood])") != p0, "as respostas da coletiva não mexeram em pressão, badalação, veículos, diretoria nem torcida")
        j.nota(f"coletiva: {respondidas} perguntas respondidas")
    with j.passo("dar uma exclusiva"):
        j.livre(); j.aba("club")
        j.tap("#open-press", "Imprensa"); j.abre_folha("Imprensa"); j.vistoria("imprensa"); j.foto("imprensa")
        abas = j.js("() => [...document.querySelectorAll('.sheet-layer:not(.is-closing) button[data-aba]')].map((b) => b.dataset.aba)")
        for a in abas:
            if j.tem('.sheet-layer:not(.is-closing) [data-act="exclusive"]:not([disabled])'):
                break
            j.tap(f'.sheet-layer:not(.is-closing) button[data-aba="{a}"]', "aba " + a); j.assentar(); j.vistoria("imprensa > " + a)
        j.confere(j.tem('.sheet-layer:not(.is-closing) [data-act="exclusive"]:not([disabled])'), f"a simulação diz que dá para dar exclusiva e nenhuma aba da Imprensa ({abas}) mostra o botão")
        n0 = j.S("sim.pressActions(s).exclusive.left")
        j.tap('.sheet-layer:not(.is-closing) [data-act="exclusive"]:not([disabled])', "Dar exclusiva")
        j.page.wait_for_timeout(500)
        a = j.js(AVISO)
        j.confere(a and "Exclusiva" in a["titulo"], f"dar exclusiva não pediu confirmação (folha por cima: {j.folha()})")
        j.vistoria("confirmar exclusiva")
        j.efeito("(n) => __e2e.sim.pressActions(__e2e.state()).exclusive.left < n", n0, 10, "a exclusiva confirmada não foi descontada")
        j.assentar(); j.vistoria("depois da exclusiva"); j.foto("exclusiva dada")
        j.nota(f"exclusivas na temporada: {n0} para {j.S('sim.pressActions(s).exclusive.left')}")
        for _ in range(3):
            if j.folha() is None:
                break
            j.fecha_folha()
    with j.passo("jogo na TV: horário e cota"):
        j.aba("match"); j.escalar(); j.jogar()
        k = j.S("s.match.kickoff || null")
        if k is None:
            j.nota("NÃO TESTADO: a partida não guarda o horário (state.match.kickoff não existe nesta versão); o horário novo só aparece no cartão da TV")
        else:
            j.igual([k.get("label"), k.get("tv")], [tv["kickoff"], True], "horário da partida depois de aceitar a TV")
        j.ritmo(4); j.jogar_ate("fim")
        j.tap('[data-act="close"]', "Fechar a rodada"); j.espera("() => document.querySelector('[data-act=\"continue\"]')", 12, "o relatório não abriu")
        w = j.S("s.finance.history[0]")
        j.igual(w["income"].get("tv"), tv["fee"], "cota de TV no extrato da semana")
        t = j.texto(".panel__root")
        valor = re.sub(r"\s+", " ", j.js("(v) => __e2e.kit.signed ? __e2e.kit.signed(v) : String(v)", tv["fee"]))      # o dinheiro vem com espaço que não quebra
        j.confere(valor in t, f"o relatório da semana não mostra a cota de TV ({valor})")
        linha = j.js("(v) => [...document.querySelectorAll('.fins .fin')].map((f) => f.innerText.replace(/\\s+/g, ' ')).find((x) => x.includes(v)) || ''", valor)
        j.nota(f'cota de TV no relatório: "{linha}"')
        if "TV" not in linha and "ransmiss" not in linha:
            j.problema("texto", f'a cota de TV entra no relatório da semana como "{linha}", sem dizer que é da TV')
        j.vistoria("relatório com TV"); j.foto("relatório com a cota de TV")
        j.tap('[data-act="continue"]', "Continuar"); j.livre()
    if j.run.a.encadear:
        return
    with j.passo("decisão do mundo"):
        try:
            j.abrir("mundo", continuar=False)
        except Falha as e:
            j.nota(f"NÃO TESTADO: decisão do mundo ({e})"); raise
        j.tap("#btn-continue", "Continuar"); j.no_clube()
        j.espera("() => document.querySelector('#event-option-0')", 10, "a decisão pendente não abriu ao carregar")
        ev = j.S("[String(s.pendingEvent.id), s.pendingEvent.title, s.pendingEvent.options.length]")
        j.assentar(); j.vistoria("decisão do mundo"); j.foto("decisão do mundo")
        j.confere(j.tem(".sheet-layer:not(.is-closing) .mw-ask"), f"a decisão {ev[0]} não abriu com a cara do mundo vivo (quem pergunta)")
        if j.tem(".sheet-layer:not(.is-closing) .tt-mini"):      # o auxiliar explica cada saída
            j.tap(".sheet-layer:not(.is-closing) .tt-mini", "auxiliar na decisão"); j.abre_folha("Pergunte"); j.vistoria("auxiliar explica a decisão")
            j.confere(j.page.locator(".sheet .tt-opt").count() == ev[2], "o auxiliar não explica todas as saídas da decisão")
            j.fecha_folha()
        caixa = j.S("s.club.money")
        j.confere(j.dilema(qual=0), "não deu para responder a decisão do mundo")
        j.confere(not j.S("s.pendingEvent && String(s.pendingEvent.id)") == ev[0], "a decisão respondida continua pendente")
        j.nota(f"decisão do mundo {ev[0]} \"{ev[1]}\" ({ev[2]} saídas): caixa {caixa} para {j.S('s.club.money')}")
        j.livre()
    for tipo, que in (("multa", "multa do tribunal no extrato"), ("portoes", "portões fechados")):
        with j.passo(que):
            try:
                j.abrir(tipo)
            except Falha as e:
                j.nota(f"NÃO TESTADO: {que}: nenhuma semente chegou lá ({str(e)[:120]})"); continue
            j.livre()
            d = j.S("sim.disciplineInfo(s)")
            if tipo == "multa":
                w = j.S("s.finance.history[0]")
                j.tap("#hud-money", "caixa"); j.abre_folha("Finanças"); j.assentar()
                t = j.texto(".sheet-layer:not(.is-closing) .sheet__body")
                j.vistoria("finanças com multa"); j.foto("extrato com multa")
                valor = j.js("(v) => __e2e.kit.moneyFull(v)", w["expense"]["fines"])
                tem = "Multa" in t
                if not tem:
                    for s_ in j.js("() => [...document.querySelectorAll('.com-seg [data-seg]')].map((b) => b.dataset.seg)"):
                        j.tap(f'.com-seg [data-seg="{s_}"]'); j.assentar()
                        if "Multa" in j.texto(".sheet-layer:not(.is-closing) .sheet__body"):
                            tem = True; j.nota(f"a multa aparece em Finanças > {s_}"); break
                j.confere(tem, f"a semana teve {valor} de multa do tribunal e Finanças não mostra a linha Multas em nenhum segmento")
                j.fecha_folha()
                if j.tem("#open-court"):
                    j.aba("club"); j.tap("#open-court", "Tribunal"); j.abre_folha(); j.vistoria("tribunal"); j.foto("tribunal"); j.fecha_folha()
                j.nota(f"multa de {valor} na última semana; tribunal: {d['lines'][:1]}")
            else:
                j.aba("club")
                if j.tem("#open-court"):
                    j.tap("#open-court", "Tribunal"); j.abre_folha(); j.vistoria("tribunal com portões fechados"); j.foto("tribunal: portões fechados")
                    j.confere("fechad" in j.texto(".sheet-layer:not(.is-closing) .sheet__body").lower(), "o tribunal não fala dos portões fechados")
                    j.fecha_folha()
                else:
                    j.problema("passo", f"há {d['closedDoors']} jogo(s) de portões fechados e o Clube não mostra o atalho do tribunal")
                casa = None
                for _ in range(4):      # joga até o primeiro jogo em casa com os portões fechados
                    fx = j.S("sim.nextFixture(s)")
                    if j.S("s.season.over") or not j.S("sim.disciplineInfo(s).closedDoors"):
                        break
                    j.aba("match"); j.vistoria("pré-jogo com portões fechados")
                    if fx["isHome"]:
                        pre = j.texto(".panel__root")
                        j.confere("fechad" in pre.lower(), "jogo em casa com portões fechados e o pré-jogo não avisa")
                        j.foto("pré-jogo: portões fechados")
                        j.simular()
                        casa = j.S("s.finance.history[0]")
                        break
                    j.simular()
                if casa is None:
                    j.nota("NÃO TESTADO: não houve jogo em casa com portões fechados dentro de quatro rodadas")
                else:
                    j.igual(casa["income"]["tickets"], 0, "bilheteria com portões fechados")
                    j.nota(f"portões fechados: bilheteria {casa['income']['tickets']} na rodada em casa")


@cenario("lances", "lances decisivos com a cena 3D (só com --gl): bancada dev/lances.html com pênalti, falta e cruzamento de escanteio, em casa e fora, sem erro de console e sem tela preta")
def c_lances(j):
    if not j.run.gl:
        j.nota("PULADO: os lances decisivos só existem com a cena 3D; rode com --gl"); return
    lances = (("goal", "penalty", "pênalti convertido"), ("save", "penalty", "pênalti defendido"), ("miss", "penalty-post", "pênalti na trave"), ("goal", "free-kick", "gol de falta"), ("goal", "header", "cabeçada em cruzamento (escanteio)"), ("goal", "cross-volley", "de primeira em cruzamento"))
    with j.passo("abrir a bancada", essencial=True, vistoria=False):
        if j.ctx:
            j.ctx.close()
        mobile = j.w < 1200
        j.ctx = j.run.browser.new_context(viewport={"width": j.w, "height": j.h}, device_scale_factor=1, is_mobile=mobile, has_touch=mobile, locale="pt-BR")
        p = j.page = j.ctx.new_page()
        p.set_default_timeout(60000 * j.k)
        j.ctx.route(re.compile(r"^https?://(?!127\.0\.0\.1|localhost)"), j.cdn)
        p.on("console", j.on_console)
        p.on("pageerror", lambda e: j.log.append(("erro", "erro de página", j.limpa(f"{e}\n{getattr(e, 'stack', '') or ''}"))))
        p.on("response", lambda r: r.status >= 400 and "favicon.ico" not in r.url and j.log.append(("erro", "arquivo não carregou", f"{j.limpa(r.url)} HTTP {r.status}")))
        p.goto(j.base + "dev/lances.html?level=2&pace=2&limpo" + j.run.a.consulta.replace("?", "&"))
        j.espera("() => window.ready === true", 240, "a bancada dos lances não ficou pronta")
        j.js("() => window.warm()")

    def cor():
        img = Image.open(io.BytesIO(j.page.screenshot(timeout=180000))).convert("RGB")
        w, h = img.size
        meio = img.crop((0, int(h * 0.15), w, int(h * 0.8)))
        return sum(ImageStat.Stat(meio).stddev) / 3, sum(ImageStat.Stat(meio).mean) / 3, img

    # WebGL por software dá poucos quadros por segundo: o tempo do lance anda pela lógica (sem desenhar) e só os quadros olhados são pintados
    j.js("""() => { window.__lance = {
      comeca(t, k, casa) { setup({ home: casa }); scene.step(0.5); this.fim = false; this.erro = null; this.n = 0; this.i0 = -1;
        fire(t, k, { mine: true, seed: 5 }).then(() => { this.fim = true; }, (e) => { this.erro = String(e && e.message || e); this.fim = true; }); },
      async anda(quadros, ateEntrar) { const m = scene.match;
        for (let i = 0; i < quadros && !this.fim; i++) { m.update(1 / 30); m.atmo?.update(1 / 30); this.n++;
          if (window.on === 'lance' && this.i0 < 0) { this.i0 = this.n; if (ateEntrar) break; }
          if (i % 6 === 5) await new Promise((r) => setTimeout(r, 0)); }
        await new Promise((r) => setTimeout(r, 0));
        return { fim: this.fim, erro: this.erro, n: this.n, i0: this.i0, on: window.on }; },
      pinta() { drawNow(); return true; } }; }""")
    for casa in (True, False):
        for tipo, kind, nome in lances:
            with j.passo(f"{nome}, {'em casa' if casa else 'fora'}", vistoria=False, foto=False):
                j.js("([t, k, c]) => window.__lance.comeca(t, k, c)", [tipo, kind, casa])
                st = j.js("() => window.__lance.anda(1200, true)")
                j.confere(st["i0"] > 0, f"o lance não entrou na sequência dentro do campo em {st['n'] / 30:.0f} s de jogo (a câmera não desceu); cena de corte: {st['on']}")
                pior, visto = 999.0, 0
                for quadros in (20, 70, 110):
                    st = j.js("(q) => window.__lance.anda(q, false)", quadros)
                    if st["fim"] or st["on"] != "lance":
                        break
                    j.js("() => window.__lance.pinta()")
                    dev, luz, img = cor(); visto += 1; pior = min(pior, dev)
                    if visto == 1:
                        j.fotos.append((f"{nome}, {'em casa' if casa else 'fora'}", dev > 6 and luz > 8, img))
                    j.confere(dev > 6 and luz > 8, f"tela preta ou vazia no meio do lance, {st['n'] / 30:.1f} s depois do começo (variação de cor {dev:.1f}, brilho {luz:.0f})")
                st = j.js("() => window.__lance.anda(3000, false)")
                j.confere(st["fim"], f"o lance não terminou em {st['n'] / 30:.0f} s de jogo: a cena de corte não devolveu o controle (cena: {st['on']})")
                j.confere(not st["erro"], f"o lance terminou com erro: {st['erro']}")
                j.confere(j.js("() => window.on === false"), "o lance acabou e a cena de corte continua ligada")
                j.confere(visto > 0, "o lance acabou antes de dar para olhar um quadro")
                j.nota(f"{nome} {'em casa' if casa else 'fora'}: {st['n'] / 30:.0f} s de jogo, entrou aos {st['i0'] / 30:.1f} s, {visto} quadros olhados, variação de cor mínima {pior:.0f}")


@cenario("trilhas", "as trilhas do tutorial, uma a uma, pela lista Aprender jogando: cada uma é seguida até o fim (tocando no que o auxiliar aponta) e não pode deixar cartão, parede ou folha presa na tela")
def c_trilhas(j):
    comeca(j, "patrocinio")
    with j.passo("abrir a lista Aprender jogando", essencial=True):
        j.aba("club")
        j.tap("#ask-assistant", "rosto do auxiliar"); j.abre_folha("Pergunte")
        j.tap("#ask-trails", "Aprender jogando"); j.abre_folha("Aprender"); j.vistoria("lista de trilhas"); j.foto("lista de trilhas")
        ids = j.js("() => [...document.querySelectorAll('.tt-trails [data-trail]')].map((b) => [b.dataset.trail, b.disabled, b.querySelector('.row__title')?.textContent || ''])")
        j.confere(len(ids) >= 10, f"a lista Aprender jogando só tem {len(ids)} trilhas")
        j.nota(f"{len(ids)} trilhas na lista: " + ", ".join(i[0] for i in ids))
        j.fecha_folha(); j.fecha_folha()
    feitas, paradas = [], []
    for tid, off, titulo in ids:
        if tid == "semana":      # leva ao primeiro jogo e emenda na trilha da partida: é o cenário "primeira" inteiro
            j.nota('trilha semana ("Sua primeira semana") e a da partida: seguidas até o fim no cenário primeira, não aqui'); continue
        with j.passo(f"trilha {tid}: {titulo}", foto=False):
            j.tutor_modo = "pular"; j.livre()
            for _ in range(3):
                if j.folha() is None:
                    break
                j.fecha_folha()
            if j.js("() => __e2e.screen") != "club":
                j.aba("club")
            j.tutor_modo = "seguir"; j.trilha = []; j.tutor_visto = {}
            j.tap("#ask-assistant", "rosto do auxiliar"); j.abre_folha("Pergunte")
            j.tap("#ask-trails", "Aprender jogando"); j.abre_folha("Aprender")
            if j.page.locator(f'.tt-trails [data-trail="{tid}"]').is_disabled():
                j.nota(f"trilha {tid}: desabilitada na lista agora"); j.fecha_folha(); j.fecha_folha(); continue
            j.tap(f'.tt-trails [data-trail="{tid}"]', titulo)
            try:
                j.espera("() => document.querySelector('.tt-layer:not(.is-away)')", 8, f'a trilha "{titulo}" não mostrou nenhum cartão depois de escolhida na lista')
            except Falha:
                if not j.js("() => __e2e.tutor.tutorBusy()"):
                    raise
            j.foto(f"trilha {tid}: primeiro cartão")
            conduzir(j, "() => !__e2e.tutor.tutorBusy() || !!__e2e.state().match", 150, f'trilha "{titulo}"')
            if j.S("!!s.match"):      # a trilha levou a uma partida: joga até o fim e fecha a rodada, para as próximas poderem começar
                j.nota(f"trilha {tid}: terminou dentro de uma partida; joguei até o fim")
                j.jogar_ate("fim", limite=400)
                conduzir(j, "() => !document.querySelector('.is-immersive') && !__e2e.state().match && !__e2e.tutor.tutorBusy()", 60, "fechar a rodada depois da trilha")
                if j.tem('[data-act="close"]'):
                    j.tap('[data-act="close"]', "Fechar a rodada")
                if j.S("!!s.match") or j.tem(".is-immersive"):
                    j.espera("() => document.querySelector('[data-act=\"continue\"]')", 12, "o relatório não abriu"); j.tap('[data-act="continue"]', "Continuar")
                    conduzir(j, "() => !document.querySelector('.is-immersive') && !__e2e.tutor.tutorBusy()", 60, "voltar do relatório")
            m = j.js("() => __e2e.memo()") or {}
            if m.get("done", {}).get(tid):
                feitas.append(tid)
            else:
                paradas.append(tid)
                j.problema("passo", f'a trilha "{titulo}" saiu da tela sem ficar marcada como feita (ativa: {m.get("active")}, cartões vistos: {" | ".join(j.trilha)[-300:]})')
            j.confere(not j.js("() => !!document.querySelector('.tt-layer')"), f'a trilha "{titulo}" acabou e a camada do tutorial continua na página')
            j.nota(f"trilha {tid}: {len(j.trilha)} cartões")
            j.tutor_modo = "pular"
            for _ in range(4):
                if j.folha() is None:
                    break
                if not j.frente() and not j.aviso(confirmar=False):
                    j.fecha_folha()
            if j.tem("#watch-back"):
                j.tap("#watch-back", "Voltar")
            j.assentar(); j.vistoria(f"depois da trilha {tid}")
    with j.passo("depois de todas as trilhas, o jogo segue"):
        j.tutor_modo = "pular"; j.livre(); j.aba("match"); j.simular()
    j.nota(f"trilhas seguidas até o fim: {len(feitas)} de {len(ids)} ({', '.join(feitas)})" + (f"; não terminaram: {', '.join(paradas)}" if paradas else ""))


MEDE_ABA = r"""async (id) => { const b = document.querySelector('#tab-' + id), t0 = performance.now(); b.click();
  const pronto = () => b.getAttribute('aria-current') === 'page' && __e2e.screen === id && document.querySelector('.panel__root > *') && !document.querySelector('.panel__root > .skel');
  while (!pronto() && performance.now() - t0 < 15000) await new Promise((r) => requestAnimationFrame(r));
  const t1 = performance.now(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  return [Math.round(t1 - t0), Math.round(performance.now() - t0)]; }"""
MEDE_FOLHA = r"""async ([sel, titulo]) => { const b = document.querySelector(sel), t0 = performance.now(); b.click();
  const pronto = () => { const s = [...document.querySelectorAll('.sheet-layer:not(.is-closing) .sheet')].pop(); return s && (!titulo || (s.querySelector('.sheet__title')?.textContent || '').includes(titulo)) && s.querySelector('.sheet__body > *'); };
  while (!pronto() && performance.now() - t0 < 15000) await new Promise((r) => requestAnimationFrame(r));
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  return Math.round(performance.now() - t0); }"""
MEDE_RODADA = r"""async () => { const quadro = () => new Promise((r) => requestAnimationFrame(r)), t0 = performance.now(); let avisos = 0;
  document.querySelector('[data-act="sim"]').click();
  while (!document.querySelector('[data-act="continue"]') && performance.now() - t0 < 30000) {
    const g = document.querySelector('.sheet-layer--alert:not(.is-closing) .tt-gate');
    if (g) { avisos++; g.closest('.sheet-layer').querySelector('.sheet__actions .btn').click(); }
    await quadro(); }
  if (!document.querySelector('[data-act="continue"]')) return null;
  await quadro(); await quadro();
  const t1 = performance.now(); document.querySelector('[data-act="continue"]').click();
  while (document.querySelector('.is-immersive') && performance.now() - t1 < 30000) await quadro();
  await quadro(); await quadro();
  return [Math.round(t1 - t0), Math.round(performance.now() - t1), avisos]; }"""


@cenario("ritmo", "tempo de menu medido dentro da página (sem a espera do roteiro): troca de aba, abrir Finanças e a ficha de um jogador, Simular até o relatório e Continuar até o pré-jogo")
def c_ritmo(j):
    med = lambda v: sorted(v)[len(v) // 2] if v else 0
    comeca(j, "rico")
    with j.passo("troca de aba", vistoria=False):
        j.livre()
        t = {}
        for volta in range(4):
            for id_ in ("squad", "match", "league", "market", "club"):
                a, b = j.js(MEDE_ABA, id_)
                if volta:      # a primeira volta carrega o módulo da tela: conta à parte
                    t.setdefault(id_, []).append(b)
                else:
                    t.setdefault("primeira vez", []).append(b)
                j.page.wait_for_timeout(450)
        nomes = {"squad": "Elenco", "match": "Jogo", "league": "Liga", "market": "Mercado", "club": "Clube"}
        tudo = [x for k, v in t.items() if k != "primeira vez" for x in v]
        j.nota("TROCA DE ABA (do toque à tela desenhada, dois quadros depois): mediana " + f"{med(tudo)} ms, pior {max(tudo)} ms; por aba: " + ", ".join(f"{nomes[k]} {med(v)}" for k, v in t.items() if k in nomes) + f"; primeira abertura de cada aba: {sorted(t['primeira vez'])} ms; carga da máquina {os.getloadavg()[0]:.1f}")
        j.confere(max(tudo) < 4000 * j.k, f"trocar de aba levou {max(tudo)} ms")
    with j.passo("abrir folhas", vistoria=False):
        f = {"Finanças": [], "Ajustes": [], "ficha do jogador": []}
        for _ in range(3):
            f["Finanças"].append(j.js(MEDE_FOLHA, ["#hud-money", "Finanças"])); j.fecha_folha(); j.page.wait_for_timeout(400)
            f["Ajustes"].append(j.js(MEDE_FOLHA, ["#hud-settings", "Ajustes"])); j.fecha_folha(); j.page.wait_for_timeout(400)
        j.aba("squad"); j.tap('.segwrap [data-seg="list"]', "lista"); j.assentar()
        for i in range(3):
            f["ficha do jogador"].append(j.js(MEDE_FOLHA, [f".panel .prow:nth-child({i + 2})", ""])); j.fecha_folha(); j.page.wait_for_timeout(400)
        j.nota("ABRIR FOLHA (do toque ao conteúdo na tela; a subida da folha, de uns 300 ms, não entra): " + ", ".join(f"{k} mediana {med(v)} ms (pior {max(v)})" for k, v in f.items()))
    with j.passo("rodada no modo mais rápido", vistoria=False):
        sim_, volta, avisos = [], [], 0
        for _ in range(6):
            if j.S("s.season.over"):
                break
            j.livre(); j.aba("match"); j.escalar(); j.assentar()
            r0 = j.S("s.season.round")
            m = j.js(MEDE_RODADA)
            j.confere(m, "Simular não chegou ao relatório em 30 s")
            j.igual(j.S("s.season.round"), r0 + 1, "rodada depois de Simular")
            sim_.append(m[0]); volta.append(m[1]); avisos += m[2]
        j.livre()
        j.nota(f"RODADA NO MODO MAIS RÁPIDO (Simular): {med(sim_)} ms do toque em Simular até o relatório na tela (pior {max(sim_)}), {med(volta)} ms do toque em Continuar até o pré-jogo (pior {max(volta)}); {len(sim_)} rodadas, {avisos} com aviso do auxiliar respondido na hora; carga da máquina {os.getloadavg()[0]:.1f}")
        mudo = j.js("async () => { try { const { audio } = await import(new URL('js/audio/index.js', location.href).href); audio.setMuted(true); return !!audio.muted; } catch (e) { return String(e); } }")
        if mudo is True:      # o rufo de tambor antes do resultado segura o Simular; sem som, o jogo diz que segue na hora
            sem = []
            for _ in range(3):
                if j.S("s.season.over"):
                    break
                j.livre(); j.aba("match"); j.escalar(); j.assentar()
                m = j.js(MEDE_RODADA)
                if m:
                    sem.append(m[0])
            if sem:
                j.nota(f"RODADA COM O SOM DESLIGADO: {med(sem)} ms do toque em Simular até o relatório (pior {max(sem)}), em {len(sem)} rodadas. A diferença para o som ligado é o rufo de tambor que o jogo espera antes de mostrar o resultado (audio.roll, js/audio/index.js)")
            j.livre()
        else:
            j.nota(f"não deu para desligar o som pela página para comparar ({mudo})")
        if j.run.gl:
            j.nota("medido com a cena 3D por software: no aparelho a cena usa a placa de vídeo, e estes números não valem como fluidez")


@cenario("memoria", "memória do clube (só onde a tela está ligada): a página lacrada do caderno do pai chega depois da primeira vitória, abre e é guardada; \"Depois\" deixa a página no cartão do Clube; a tela Memória abre, troca de aba e fecha")
def c_memoria(j):
    lacre = ".sheet-layer--legado:not(.is-closing)"
    with j.passo("abrir na estreia", essencial=True):
        j.caderno = False      # aqui a página é o assunto: o roteiro abre, não o frente()
        j.abrir("estreia"); j.livre(); j.aba("club")
    if not j.js("() => !!document.querySelector('#open-legacy')"):
        j.nota("PULADO: esta versão não tem a Memória ligada na tela (o Clube não mostra #open-legacy)"); return
    with j.passo("primeira vitória: a página chega lacrada", essencial=True):
        p0 = j.S("sim.legacyInfo(s).pages")
        j.aba("match"); j.escalar()
        j.tap('[data-act="sim"]', "Simular")
        j.efeito("() => !!document.querySelector('[data-act=\"continue\"]')", None, 20, "o relatório não abriu")
        j.confere(j.S("sim.recentForm(s, sim.playerTeam(s).id, 1)[0]") == "W", "o estado preparado não venceu a estreia")
        j.confere(not j.tem(lacre), "a página do caderno abriu por cima do relatório da rodada")
        j.tap('[data-act="continue"]', "Continuar")
        j.espera("() => !document.querySelector('.is-immersive')", 10, "a tela não voltou do relatório")
        fim = time.time() + 12 * j.k
        while not j.tem(lacre):      # dilema ou aviso vêm antes; a página espera a tela livre
            if not (j.aviso() or j.tutor_passo() or j.dilema()) and time.time() > fim:
                raise Falha("a página nova do caderno não apareceu depois da primeira vitória, com a tela livre")
            j.page.wait_for_timeout(150)
        j.assentar()
        j.igual(j.js("() => document.querySelector('.sheet-layer--legado:not(.is-closing) .sheet').dataset.state"), "sealed", "estado da página ao chegar")
        j.confere(j.tem(f'{lacre} [data-act="page-later"]') and j.tem(f'{lacre} [data-act="page-open"]'), 'a página lacrada não oferece "Depois" e "Abrir a página"')
        j.vistoria("página lacrada"); j.foto("caderno: página lacrada")
    with j.passo("Depois: a página fica no cartão do Clube"):
        j.tap(f'{lacre} [data-act="page-later"]', "Depois")
        j.espera("() => !document.querySelector('.sheet-layer--legado:not(.is-closing)')", 6, '"Depois" não fechou a página')
        j.page.wait_for_timeout(2500)
        j.confere(not j.tem(lacre), 'depois de "Depois", a página voltou sozinha na mesma rodada')
        j.aba("squad"); j.aba("club"); j.assentar()
        j.confere(not j.tem(lacre), 'depois de "Depois", a página voltou sozinha ao trocar de aba')
        j.confere(j.tem("#open-legacy"), "o cartão da Memória sumiu do Clube")
        j.vistoria("clube com página nova"); j.foto("clube: página nova no cartão")
        j.tap("#open-legacy", "cartão da Memória")
        j.espera("() => document.querySelector('.sheet-layer--legado:not(.is-closing)')", 8, "o cartão do Clube não trouxe a página de volta")
    with j.passo("abrir e guardar a página", essencial=True):
        j.tap(f'{lacre} [data-act="page-open"]', "Abrir a página")
        j.espera("() => document.querySelector('.sheet-layer--legado:not(.is-closing) .sheet').dataset.state === 'open' && document.querySelector('.sheet-layer--legado .lg-paper')", 6, "Abrir a página não mostrou o papel")
        j.assentar(2500)
        j.confere(len(j.texto(f"{lacre} .lg-paper")) > 60, "a página aberta está em branco")
        j.vistoria("página aberta"); j.foto("caderno: página aberta")
        j.tap(f'{lacre} [data-act="page-keep"]', "Guardar no caderno")
        j.espera("() => !document.querySelector('.sheet-layer--legado:not(.is-closing)')", 6, "Guardar no caderno não fechou a página")
        p1 = j.S("sim.legacyInfo(s).pages")
        j.confere(p1["found"] >= p0["found"] and not j.S("!!sim.legacyInfo(s).page"), f"guardar não tirou a página da fila (antes {p0}, depois {p1})")
        j.nota(f"caderno do pai: páginas {p0} para {p1}")
        j.page.wait_for_timeout(2200)
        if j.tem(lacre):
            j.nota("outra página chegou logo depois de guardar a primeira"); j.caderno = True; j.pagina(); j.pagina(); j.caderno = False
    with j.passo("tela Memória"):
        j.livre(); j.aba("club")
        j.tap("#open-legacy", "Memória"); j.abre_folha("Memória"); j.vistoria("Memória"); j.foto("Memória")
        abas = j.js("() => [...document.querySelectorAll('.sheet-layer:not(.is-closing) button[data-aba]')].map((b) => b.dataset.aba)")
        j.confere(abas, "a tela Memória abriu sem abas")
        for a in abas:
            j.tap(f'.sheet-layer:not(.is-closing) button[data-aba="{a}"]', "aba " + a); j.assentar(); j.vistoria("Memória > " + a)
        j.nota("abas da Memória: " + ", ".join(abas))
        j.fecha_folha()
        j.confere(j.folha() is None, "a tela Memória não fechou")
    with j.passo("o jogo segue"):
        j.caderno = True; j.aba("match"); j.simular()
        j.igual(j.S("s.season.round"), 2, "rodada depois da Memória")


def viva_noite(j, onde):
    """A cena à noite: não pode estar preta nem chapada. Limites mais baixos que os do dia."""
    img = Image.open(io.BytesIO(j.page.screenshot(timeout=180000))).convert("RGB")
    w, h = img.size
    meio = img.crop((0, int(h * 0.14), w, int(h * 0.55)))
    dev, luz = sum(ImageStat.Stat(meio).stddev) / 3, sum(ImageStat.Stat(meio).mean) / 3
    j.fotos.append((onde, dev > 3.5 and luz > 5, img))
    j.nota(f"{onde}: variação de cor {dev:.1f}, brilho médio {luz:.0f}")
    j.confere(dev > 3.5 and luz > 5, f"{onde}: a cena parece preta ou vazia (variação de cor {dev:.1f}, brilho {luz:.0f})")


@cenario("clima", "hora e clima (onde estiver ligado): selo no pré-jogo, no placar e no relatório igual ao da simulação; partida à noite e na chuva até o fim (com --gl: cena viva e sem erro de console); hora do dia em Ajustes > Tela")
def c_clima(j):
    with j.passo("pré-jogo com o selo de hora e tempo", essencial=True):
        j.abrir("noitechuva"); j.livre(); j.aba("match")
        q = j.S("typeof sim.matchSky === 'function' ? sim.matchSky(s) : null")
        if q:
            j.confere(q["night"] and q["raining"], f"o estado preparado não é de noite com chuva: {q['label']}")
            hora = q["kickoff"]["label"].split(", ")[1]
            if j.tem(".prematch .hero__a"):
                j.igual(j.texto(".prematch .hero__a"), q["label"], "selo do pré-jogo contra a simulação")
            else:      # tela baixa (416×537): o selo inteiro some e a hora vai, com o ícone do tempo, no meio do confronto
                meio = j.texto(".prematch .face__x")
                j.confere(hora in meio, f'o pré-jogo não mostra nem o selo de hora e tempo ("{q["label"]}") nem a hora no meio do confronto ("{meio}")')
                j.confere(j.js("() => !!document.querySelector('.prematch .face__k svg, .prematch .face__k i[data-lucide]')"), "tela baixa: a hora aparece no meio do confronto, mas sem o ícone do tempo")
                j.nota(f'tela baixa: em vez do selo inteiro ("{q["label"]}"), o pré-jogo mostra "{meio}" no meio do confronto; a palavra do tempo (chuva) só aparece no ícone')
            j.vistoria("pré-jogo com selo"); j.foto("pré-jogo: " + q["label"])
    if not q:
        j.nota("PULADO: esta versão não tem hora e clima ligados (sim.matchSky não existe)"); return
    with j.passo("placar com o selo", essencial=True):
        j.escalar(); j.jogar()
        j.espera("() => { const e = document.querySelector('.board__sky'); return e && !e.hidden && e.textContent.trim(); }", 10, "o placar da partida não mostra o selo de hora e tempo")
        vivo = j.S("sim.matchSky(s)")
        j.igual(j.js("() => document.querySelector('.board__sky').getAttribute('aria-label')"), vivo["label"], "selo do placar contra a simulação")
        if j.js("() => document.querySelector('.board').dataset.score === 'lances'"):      # placar só nos lances: hora e tempo vêm por extenso no pontapé inicial
            tarja = j.espera("() => { const b = document.querySelector('.board'); return b.dataset.why === 'start' && b.dataset.bug === 'on' && b.querySelector('.bug__tag').textContent.replace(/\\s+/g, ' ').trim(); }", 15, "o placar do começo não apareceu com a hora e o tempo")
            j.igual(tarja, re.sub(r"\s+", " ", vivo["label"]), "tarja do pontapé inicial contra a simulação")
        else:
            j.confere(q["kickoff"]["label"].split(", ")[1] in j.texto(".board__sky"), f'o selo do placar não mostra a hora do jogo ({q["kickoff"]["label"]}): "{j.texto(".board__sky")}"')
        j.vistoria("placar com selo"); j.foto("placar: " + vivo["label"])
        if j.run.gl:
            j.page.wait_for_timeout(8000); viva_noite(j, "partida à noite com chuva, começo")
    with j.passo("partida à noite e na chuva até o fim", essencial=True):
        j.ritmo(2 if j.run.gl else 4)
        j.jogar_ate("intervalo")
        if j.run.gl:
            viva_noite(j, "partida à noite com chuva, intervalo")
        j.acao("Começar o 2º tempo"); j.jogar_ate("fim")
        j.confere(j.S("s.match.finished"), "a partida à noite não terminou")
    with j.passo("relatório com o selo"):
        j.tap('[data-act="close"]', "Fechar a rodada"); j.espera("() => document.querySelector('[data-act=\"continue\"]')", 12, "o relatório não abriu")
        selos = j.js("() => [...document.querySelectorAll('.hero .hero__a')].map((e) => e.innerText.trim().replace(/\\s+/g, ' '))")
        dia = q["kickoff"]["label"][0].upper() + q["kickoff"]["label"][1:]
        j.confere(any(dia in t for t in selos), f'o relatório não mostra o selo do jogo ("{dia} · …"); linhas do cartão: {selos}')
        j.vistoria("relatório com selo"); j.foto("relatório com o selo")
        j.nota("selo no relatório: " + next((t for t in selos if dia in t), "não achei"))
        j.tap('[data-act="continue"]', "Continuar"); j.livre()
    with j.passo("hora do dia em Ajustes > Tela"):
        j.aba("club"); j.tap("#hud-settings", "Ajustes"); j.abre_folha("Ajustes")
        if not j.tem("#sky-auto"):
            j.problema("passo", "Ajustes > Tela não tem a escolha da hora do dia (#sky-auto, #sky-manha, #sky-tarde, #sky-noite)")
        else:
            for k in ("manha", "tarde", "noite", "auto"):
                j.tap("#sky-" + k, "hora " + k)
                j.igual(j.page.locator("#sky-" + k).get_attribute("aria-pressed"), "true", "hora do dia " + k)
                j.vistoria("Ajustes, hora " + k)
                if j.run.gl:
                    j.fecha_folha(); j.page.wait_for_timeout(5000)
                    (viva_noite(j, "clube com a hora " + k) if k == "noite" else viva(j))
                    j.tap("#hud-settings", "Ajustes"); j.abre_folha("Ajustes")
            j.recarregar(); j.livre(); j.tap("#hud-settings", "Ajustes"); j.abre_folha("Ajustes")
            j.igual(j.page.locator("#sky-auto").get_attribute("aria-pressed"), "true", "hora do dia depois de recarregar")
        j.fecha_folha()


@cenario("semsave", "sem armazenamento e sem nuvem: a faixa nova de aviso não tapa nada, recolhe no X e vira o ponto vermelho na engrenagem, Exportar agora abre o texto, Ajustes diz que não está salvando; e o jogo segue")
def c_semsave(j):
    with j.passo("fundar sem armazenamento", essencial=True):
        j.abrir(None, sem_disco=True)
        j.tap("#btn-new", "Novo jogo"); j.tap("#btn-letter-next", "Aceitar o terreno")
        j.page.locator("#club-name").fill("Clube Sem Gaveta"); j.tap("#btn-found", "Fundar o clube"); j.no_clube(); j.livre()
        j.espera("() => document.querySelector('#save-warning') || document.querySelector('#save-seal')", 12, "sem armazenamento, o jogo não avisou que não está salvando (nem faixa, nem ponto na engrenagem)")
    novo = j.js("() => !!document.querySelector('#save-seal') || !!document.querySelector('#save-warning-close')")
    if not novo:
        j.nota("esta versão tem a faixa antiga (sem X e sem ponto na engrenagem): defeito 1 do arquivo de defeitos")
    with j.passo("a faixa não tapa nada em nenhuma aba"):
        for aba in ("club", "squad", "league", "market", "match"):
            j.aba(aba); j.assentar(); j.vistoria("aba " + aba + (" com a faixa" if j.tem("#save-warning") else " sem a faixa"))
        j.foto("sem armazenamento: aba Jogo")
    if not novo:
        return
    with j.passo("recolher no X e ponto vermelho na engrenagem"):
        j.aba("club")
        if not j.tem("#save-warning"):      # a faixa volta a cada rodada fechada
            j.aba("match"); j.simular(); j.aba("club")
            j.espera("() => document.querySelector('#save-warning')", 8, "a faixa não voltou depois de fechar uma rodada")
        j.assentar(); j.vistoria("faixa no Clube"); j.foto("faixa de aviso no Clube")
        j.confere("Não consegui salvar" in j.texto("#save-warning"), "a faixa não diz que não conseguiu salvar")
        j.tap("#save-warning-close", "recolher o aviso")
        j.espera("() => !document.querySelector('#save-warning')", 5, "o X não recolheu a faixa")
        j.confere(j.tem("#save-seal"), "com a faixa recolhida, a engrenagem não ficou com o ponto vermelho")
        j.confere("não está salvando" in (j.page.locator("#hud-settings").get_attribute("aria-label") or ""), "o rótulo da engrenagem não diz que o navegador não está salvando")
        j.vistoria("faixa recolhida"); j.foto("ponto vermelho na engrenagem")
    with j.passo("Ajustes diz e exporta"):
        j.tap("#hud-settings", "Ajustes"); j.abre_folha("Ajustes")
        j.confere("não está salvando" in j.texto("#save-status"), f'Ajustes não diz que o navegador não está salvando: "{j.texto("#save-status")}"')
        j.vistoria("Ajustes sem save")
        j.tap("#save-status", "linha do save"); j.abre_folha("Exportar")
        j.confere(j.page.locator("#backup-text").input_value().startswith("LEGACYFC"), "o texto exportado não começa com LEGACYFC")
        j.vistoria("exportar"); j.fecha_folha()
        for _ in range(2):
            if j.folha() is None:
                break
            j.fecha_folha()
    with j.passo("a faixa volta na rodada seguinte, e Exportar agora abre o texto"):
        j.aba("match"); j.simular()
        j.espera("() => document.querySelector('#save-warning')", 10, "a faixa não voltou depois de fechar a rodada")
        j.assentar(); j.vistoria("faixa depois da rodada")
        j.tap("#save-warning-export", "Exportar agora"); j.abre_folha("Exportar")
        j.confere(j.page.locator("#backup-text").input_value().startswith("LEGACYFC"), "Exportar agora não trouxe o texto do progresso")
        j.fecha_folha()
        j.confere(j.tem("#save-seal"), "depois de exportar, o ponto vermelho sumiu sem o jogo ter salvado")
        for aba in ("squad", "club"):
            j.aba(aba); j.vistoria("aba " + aba)


@cenario("gente", "gente do clube (onde estiver ligada): cartão na aba Clube, folha com cada pessoa, recados com rosto")
def c_gente(j):
    comeca(j, "vestiario")
    with j.passo("cartão e folha Gente do clube", essencial=True):
        j.aba("club")
        tem = j.tem("#open-staff")
        if tem:
            j.tap("#open-staff", "Gente do clube"); j.abre_folha("Gente do clube"); j.vistoria("Gente do clube"); j.foto("Gente do clube")
            n, quer = j.page.locator(".sheet .rf-who[data-staff]").count(), j.S("(sim.staffInfo(s)?.people || []).length")
            j.igual(n, quer, "pessoas na folha Gente do clube")
            vazios = j.js("() => [...document.querySelectorAll('.sheet .rf-who')].filter((a) => a.innerText.trim().length < 20).length")
            j.confere(not vazios, f"{vazios} cartões de gente do clube sem texto")
            j.nota(f"Gente do clube: {n} pessoas")
            j.fecha_folha(); j.confere(j.folha() is None, "a folha Gente do clube não fechou")
    if not tem:
        j.nota("PULADO: esta versão não mostra o cartão Gente do clube (#open-staff) na aba Clube"); return
    with j.passo("recados com rosto"):
        j.aba("squad")
        achou = 0
        for s_ in ("locker", "lineup", "list", "training"):
            j.tap(f'.segwrap [data-seg="{s_}"]', "seção " + s_); j.assentar()
            achou += j.page.locator(".panel .alert__i--who").count()
            j.vistoria("Elenco > " + s_)
        j.aba("club"); achou += j.page.locator(".panel .alert__i--who").count()
        j.nota(f"recados com rosto de alguém do clube: {achou} (Elenco e Clube)")
        j.confere(achou > 0, "com três insatisfeitos e quatro titulares no bagaço, nenhum recado veio com o rosto de quem avisa")


@cenario("estadio", "estádio no último nível (o de 100 mil, se a obra do nível 6 estiver liberada), na divisão mais alta: ficha da obra, construir, obra pronta, jogo em casa; com --gl a maquete aparece")
def c_estadio(j):
    avanca = """() => { const { sim, ctx } = __e2e, s = ctx.state; let n = 0;
      const ans = () => { for (let g = 0; g < 6 && s.pendingEvent; g++) if (!s.pendingEvent.options.some((_, i) => sim.resolveEvent(s, i).ok)) break; };
      while (s.buildings.stadium.buildWeeksLeft > 0 && n < 40) { ans(); if (s.season.over) { const r = sim.startNextSeason(s); if (!r.ok) return 'virada: ' + r.reason; ans(); }
        sim.autoLineup(s); const r = sim.quickSim(s); if (!r.ok) return r.reason; n++; }
      ans(); if (s.season.over) { const r = sim.startNextSeason(s); if (!r.ok) return 'virada: ' + r.reason; ans(); } ctx.commit(); return n; }"""
    comeca(j, "titulo")
    with j.passo("preparo: divisão mais alta, estádio no penúltimo nível", essencial=True):
        topo = j.S("sim.listBuildings(s).find((b) => b.id === 'stadium').maxLevel")
        j.S(f"(s.buildings.stadium.level = {topo - 1}, s.buildings.stadium.buildWeeksLeft = 0, s.club.money = 9e8, ctx.commit(), 1)"); j.livre()
        b = j.S("sim.listBuildings(s).find((b) => b.id === 'stadium')")
        j.nota(f"nível máximo do estádio nesta versão: {topo}" + ("" if topo >= 6 else " (a obra do nível 6, de 100 mil, NÃO está liberada: o teste vai até o nível 5)"))
        j.nota(f"divisão {j.S('sim.DIVISIONS[s.season.division].name')}; penúltimo nível: {b['levelName']} ({b['effectText']}); próximo: {b['next']['levelName']} ({b['next']['effectText']}), custo {b['next']['cost']}, {b['next']['weeks']} semanas; liberado: {b['canUpgrade']}")
    with j.passo("ficha da obra oferece o último nível"):
        j.aba("club"); j.tap("#work-stadium", "Estádio"); j.abre_folha(); j.vistoria("ficha do estádio"); j.foto("ficha do estádio, último nível")
        t = j.texto(".sheet-layer:not(.is-closing) .sheet")
        j.confere(b["next"]["levelName"] in t, f'a ficha não oferece o nível "{b["next"]["levelName"]}"')
        if not b["canUpgrade"]["ok"]:
            j.confere(b["canUpgrade"]["reason"][:20] in t, f'a obra está travada ({b["canUpgrade"]["reason"]}) e a ficha não diz por quê')
            j.nota(f'NÃO TESTADO: construir o último nível. A obra está travada neste estado: {b["canUpgrade"]["reason"]}'); j.fecha_folha(); return
        j.tap(".sheet-layer:not(.is-closing) .sheet__actions .btn--primary", "Construir")
        j.efeito("() => __e2e.state().buildings.stadium.buildWeeksLeft > 0", None, 10, "a obra do último nível não começou")
        j.livre(); j.aba("club"); j.assentar(); j.vistoria("clube com o estádio em obra"); j.foto("estádio em obra")
    with j.passo("obra pronta (semanas jogadas pela simulação dentro da página)", essencial=True):
        n = j.js(avanca)
        j.confere(isinstance(n, int), f"a simulação parou antes de a obra acabar: {n}")
        j.livre()
        j.igual(j.S("s.buildings.stadium.level"), topo, "nível do estádio depois da obra")
        cap = j.S("sim.stadiumCapacity(s)")
        j.nota(f"estádio no nível {topo} depois de {n} rodadas: capacidade {cap}")
        j.aba("club"); j.assentar(); j.vistoria("clube com o estádio novo"); j.foto("clube com o estádio no último nível")
        if j.run.gl:
            j.page.wait_for_timeout(8000); viva(j)
        j.tap("#work-stadium", "Estádio"); j.abre_folha(); j.vistoria("ficha no último nível"); j.foto("ficha do estádio pronto")
        t = j.texto(".sheet-layer:not(.is-closing) .sheet")
        j.confere(f"{cap:,}".replace(",", ".") in t or str(cap) in t, f"a ficha do estádio pronto não mostra a capacidade {cap}")
        if j.tem("#see-close"):
            j.tap("#see-close", "Ver de perto"); j.espera("() => document.querySelector('#watch-back')", 8, "Ver de perto não abriu")
            j.assentar(); j.vistoria("estádio de perto")
            if j.run.gl:
                j.page.wait_for_timeout(5000); viva(j)
            j.tap("#watch-back", "Voltar")
        else:
            j.fecha_folha()
    with j.passo("jogo em casa no estádio novo"):
        for _ in range(3):
            if j.S("s.season.over") or j.S("sim.nextFixture(s).isHome"):
                break
            j.aba("match"); j.simular()
        if j.S("s.season.over") or not j.S("sim.nextFixture(s).isHome"):
            j.nota("NÃO TESTADO: jogo em casa no estádio novo (não houve jogo em casa em três rodadas)")
        else:
            j.aba("match"); j.escalar(); j.jogar(); j.ritmo(4)
            if j.run.gl:
                j.page.wait_for_timeout(8000); viva(j)
            j.jogar_ate("fim")
            m = j.S("[s.match.attendance, s.match.capacity]")
            j.confere(0 <= m[0] <= m[1] == cap, f"público {m[0]} e capacidade {m[1]} na partida; o estádio tem {cap}")
            j.tap('[data-act="close"]', "Fechar a rodada"); j.espera("() => document.querySelector('[data-act=\"continue\"]')", 12, "o relatório não abriu")
            j.vistoria("relatório no estádio novo"); j.nota(f"jogo em casa: público {m[0]} de {m[1]}")
            j.tap('[data-act="continue"]', "Continuar"); j.livre()


@cenario("recupera", "tela de saves: save que não abre leva à recuperação (nunca tela em branco), com exportar, importar e novo jogo; cópias de segurança em Ajustes abrem um jogo guardado; novo jogo por cima guarda o clube anterior")
def c_recupera(j):
    def copias():
        j.livre(); j.tap("#hud-settings", "Ajustes"); j.abre_folha("Ajustes")
        j.tap("#backup-copies", "Cópias de segurança"); j.abre_folha("Cópias"); j.assentar()
        return j.js("() => [...document.querySelectorAll('.sheet-layer:not(.is-closing) .savecard, .sheet-layer:not(.is-closing) .row--tap')].map((c) => c.innerText.trim().replace(/\\s+/g, ' ').slice(0, 90))")

    for nome, json_ in (("texto cortado no meio", '{"club":{"name":"Clube Quebrado","short":"QBR"},"season":{"number":2,'), ("estado sem pé nem cabeça", '{"club":{"name":"Clube Torto","short":"TRT","colors":{"primary":"#123456","secondary":"#ffffff"}},"season":"ontem","squad":17}')):
        with j.passo(f"save que não abre: {nome}"):
            j.abrir(json.dumps({"v": 1, "savedAt": int(time.time() * 1000), "json": json_}), titulo=False)
            j.espera("() => document.querySelector('#recovery') || document.querySelector('#btn-new')", 40, "com um save que não abre, nem a recuperação nem o título apareceram (tela em branco)")
            j.page.evaluate(HOOK)
            if not j.tem("#recovery"):
                continua = j.tem("#btn-continue")
                j.nota(f"{nome}: o jogo abriu o título direto" + (" e ofereceu Continuar" if continua else ", sem Continuar"))
                if continua:
                    j.tap("#btn-continue", "Continuar"); j.page.wait_for_timeout(2500)
                    j.confere(j.tem("#recovery") or j.js("() => !!(window.__e2e && __e2e.ctx)"), "Continuar com o save estragado deixou a tela sem jogo e sem recuperação")
                if not j.tem("#recovery"):
                    continue
            j.assentar(); j.vistoria("recuperação"); j.foto("recuperação: " + nome)
            for sel in ("#recovery-new", "#recovery-import"):
                j.confere(j.tem(sel), f"a tela de recuperação não tem {sel}")
            if j.tem("#recovery-export"):
                with j.page.expect_download(timeout=15000 * j.k) as d:
                    j.tap("#recovery-export", "Exportar o save")
                j.confere(d.value.suggested_filename, "Exportar o save não baixou arquivo")
            else:
                j.nota(f"{nome}: a recuperação não oferece exportar o save bruto")
            j.tap("#recovery-import", "Importar progresso"); j.abre_folha("Importar"); j.vistoria("importar na recuperação"); j.fecha_folha()
            j.tap("#recovery-new", "Novo jogo")
            j.espera("() => document.querySelector('.letter')", 10, "Novo jogo, na recuperação, não abriu a carta")
            j.tap("#btn-letter-next", "Aceitar o terreno"); j.page.locator("#club-name").fill("Fênix do Vale"); j.tap("#btn-found", "Fundar o clube")
            j.no_clube(); j.livre()
            j.confere(not j.tem("#recovery"), "a tela de recuperação continua por cima do jogo novo")
            j.aba("match"); j.simular()
            j.recarregar(continuar=False)
            j.confere(j.tem("#btn-continue") and "Fênix do Vale" in j.texto("#btn-continue"), "depois da recuperação e de um jogo novo, recarregar não oferece continuar o clube novo")
            j.tap("#btn-continue", "Continuar"); j.no_clube(); j.livre()
            lista = copias()
            j.confere(any("não abre" in t for t in lista), f"o save que não abria não ficou guardado nas cópias de segurança: {lista}")
            j.vistoria("cópias com o save que não abre")
            j.fecha_folha(); j.fecha_folha()
    with j.passo("cópias de segurança: voltar uma rodada", essencial=True):
        j.abrir("rico"); j.livre(); j.aba("match")
        r0 = j.S("s.season.round")
        j.simular(); j.simular()
        lista = copias()
        j.confere(len(lista) >= 1, "depois de duas rodadas não há nenhuma cópia de segurança")
        j.vistoria("cópias de segurança"); j.foto("cópias de segurança")
        j.tap(".sheet-layer:not(.is-closing) .savecard", "primeira cópia")
        a = j.js(AVISO)
        j.confere(a and a["titulo"].startswith("Abrir"), f"abrir uma cópia não pediu confirmação (por cima: {j.folha()})")
        j.vistoria("confirmar a cópia")
        j.efeito("(r) => !document.querySelector('.sheet-layer:not(.is-closing)') && __e2e.ctx && __e2e.ctx.state.season.round < r", r0 + 2, 40, "a cópia confirmada não abriu um jogo de rodada anterior")
        j.livre()
        j.nota(f"cópia aberta: rodada {j.S('s.season.round')} (o jogo estava na {r0 + 2}); cópias antes: {len(lista)}")
        j.vistoria("jogo da cópia"); j.aba("match"); j.simular()
    with j.passo("novo jogo por cima guarda o clube anterior"):
        j.livre(); j.tap("#hud-settings", "Ajustes"); j.abre_folha("Ajustes")
        j.tap("#new-game", "Novo jogo"); j.confere(j.aviso(confirmar=True), "Novo jogo não pediu confirmação")
        j.espera("() => document.querySelector('.letter')", 10, "o novo jogo não abriu a carta")
        j.tap("#btn-letter-next", "Aceitar o terreno"); j.page.locator("#club-name").fill("Segundo Tempo FC"); j.tap("#btn-found", "Fundar o clube")
        j.no_clube(); j.livre()
        lista = copias()
        j.confere(any("União da Serra" in t for t in lista), f"o clube anterior não foi para as cópias de segurança: {lista}")
        j.page.locator(".sheet-layer:not(.is-closing) .savecard", has_text="União da Serra").first.click()
        j.efeito("() => !document.querySelector('.sheet-layer:not(.is-closing)') && __e2e.ctx && __e2e.ctx.state.club.name === 'União da Serra'", None, 40, "a cópia do clube anterior não abriu")
        j.livre(); j.vistoria("clube anterior de volta")
        j.confere(any("Segundo Tempo" in t for t in copias()), "ao voltar para o clube anterior, o clube novo não ficou nas cópias")
        j.fecha_folha(); j.fecha_folha()


@cenario("solo", "ver só o jogo (onde existir): recolher o painel, pausa e velocidade pela barra mínima, o intervalo traz o painel de volta, segundo tempo recolhido, troca forçada por lesão abre por cima, o apito final devolve o painel; a escolha vale para a partida seguinte")
def c_solo(j):
    solo = "() => document.querySelector('.shell')?.dataset.solo || ''"
    barra = lambda act: f'.solobar [data-act="{act}"]'

    def veloz(n):
        for _ in range(4):
            if j.texto(barra("solo-speed")).startswith(str(n)):
                return
            j.tap(barra("solo-speed"), "velocidade pela barra")
        raise Falha(f"a barra mínima não chegou à velocidade {n}×: mostra {j.texto(barra('solo-speed'))}")

    with j.passo("abrir a partida", essencial=True):
        j.abrir("lesao2t"); j.livre(); j.aba("match"); j.escalar(); j.jogar()
        tem = j.tem('[data-act="solo"]')
    if not tem:
        j.nota('PULADO: esta versão não tem o "ver só o jogo" (sem [data-act="solo"] no painel da partida)'); return
    with j.passo("recolher o painel", essencial=True):
        j.ritmo(2); j.jogar_ate(4)
        j.tap('[data-act="solo"]', "Só o jogo")
        j.espera("() => document.querySelector('.shell')?.dataset.solo === 'on' && document.querySelector('.solobar')", 6, "tocar em Só o jogo não recolheu o painel")
        j.assentar()
        j.confere(j.js("() => document.querySelector('.panel').inert === true"), "com o painel recolhido ele não ficou inerte")
        j.espera("() => document.querySelector('.board')?.dataset.bug !== 'on'", 12, "o placar do começo não saiu")      # com ele na tela, o toque dispensa em vez de chamar
        j.tap(barra("solo-score"), "minuto da barra: chama o placar")      # placar só nos lances: com o painel recolhido ele vem quando se pede
        j.espera("() => document.querySelector('.board')?.dataset.bug === 'on' && document.querySelector('.board__main').checkVisibility({ opacityProperty: true, visibilityProperty: true })", 5, "tocar no minuto da barra mínima não trouxe o placar")
        for act in ("solo-score", "solo-pause", "solo-speed", "solo-off"):
            j.confere(j.tem(barra(act)), f"a barra mínima não tem [data-act={act}]")
        j.confere(j.js("() => { const p = document.querySelector('.livebar [data-act=\"pause\"]'); if (!p) return true; const r = p.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !e || !p.contains(e); }"), "com o painel recolhido os botões dele continuam recebendo toque")
        j.vistoria("só o jogo"); j.foto("só o jogo: painel recolhido")
    with j.passo("pausa e velocidade pela barra mínima"):
        j.confere(j.pausada(), "o jogo deveria estar pausado aos 4 minutos")
        j.igual(j.page.locator(barra("solo-pause")).get_attribute("aria-label"), "Continuar", "rótulo da pausa na barra com o jogo parado")
        a = j.js(LIVE)
        j.tap(barra("solo-pause"), "continuar pela barra")
        j.espera("(e) => document.querySelector('.board__clock strong').textContent !== e || document.querySelector('.sheet-layer:not(.is-closing)')", 10, "Continuar, na barra mínima, não soltou o relógio", a["relogio"])
        j.tap(barra("solo-pause"), "pausar pela barra"); j.page.wait_for_timeout(400)
        j.confere(j.pausada(), "Pausar, na barra mínima, não parou o jogo")
        a = j.js(LIVE); j.page.wait_for_timeout(1500); b = j.js(LIVE)
        j.igual((b["relogio"], b["eventos"]), (a["relogio"], a["eventos"]), "relógio com o jogo pausado pela barra")
        visto = []
        for _ in range(3):
            j.tap(barra("solo-speed"), "velocidade pela barra"); visto.append(j.texto(barra("solo-speed")))
        j.confere(sorted(visto) == ["1×", "2×", "4×"], f"a velocidade da barra não passa por 1×, 2× e 4×: {visto}")
        veloz(4)
        j.igual(j.js("() => document.querySelector('[data-speed=\"4\"]')?.getAttribute('aria-pressed')"), "true", "velocidade do painel depois de mexer na barra")
        j.vistoria("barra mínima")
    with j.passo("intervalo: o painel volta sozinho", essencial=True):
        j.jogar_ate("intervalo")
        j.igual(j.js(solo), "off", "painel no intervalo")
        j.confere(j.js("() => document.querySelector('.panel').inert !== true") and not j.tem(".solobar"), "no intervalo o painel continua inerte ou a barra mínima continua na tela")
        j.vistoria("intervalo com o painel de volta"); j.foto("só o jogo: intervalo")
        j.acao("Começar o 2º tempo")
        j.espera("() => document.querySelector('.shell')?.dataset.solo === 'on'", 8, "no segundo tempo o painel não voltou a recolher (a escolha era Só o jogo)")
    with j.passo("segundo tempo recolhido, com troca forçada por lesão", essencial=True):
        t0 = len(j.notas)
        j.jogar_ate("fim")
        houve = any("lesão no jogo" in n for n in j.notas[t0:])
        j.confere(houve, "o estado preparado tinha uma lesão nossa no segundo tempo e a folha de troca não abriu por cima do painel recolhido")
        j.igual(j.S("s.match.subsLeft"), 4, "trocas restantes depois da troca forçada")
    with j.passo("apito final devolve o painel", essencial=True):
        j.igual(j.js(solo), "off", "painel no apito final")
        j.confere(j.tem('[data-act="close"]') and not j.tem(".solobar"), "no apito final o botão Fechar a rodada não está à vista ou a barra mínima continua")
        j.vistoria("apito final"); j.foto("só o jogo: apito final")
        j.tap('[data-act="close"]', "Fechar a rodada"); j.espera("() => document.querySelector('[data-act=\"continue\"]')", 12, "o relatório não abriu")
        j.vistoria("relatório"); j.tap('[data-act="continue"]', "Continuar"); j.livre()
        j.confere(not j.tem(".solobar") and not j.js("() => document.querySelector('.panel').inert === true"), "fora da partida o painel ficou inerte ou a barra mínima sobrou")
        for aba in ("club", "squad", "match"):
            j.aba(aba); j.vistoria("aba " + aba + " depois de Só o jogo")
    with j.passo("a escolha vale na partida seguinte, e Menu traz o painel"):
        j.escalar(); j.jogar()
        j.espera("() => document.querySelector('.shell')?.dataset.solo === 'on'", 8, "na partida seguinte o painel não começou recolhido")
        j.vistoria("partida seguinte recolhida")
        j.tap(barra("solo-off"), "Menu")
        j.espera("() => document.querySelector('.shell')?.dataset.solo === 'off' && !document.querySelector('.solobar')", 6, "Menu não trouxe o painel de volta")
        j.confere(j.js("() => document.querySelector('.panel').inert !== true"), "o painel voltou, mas continua inerte")
        j.assentar(); j.vistoria("painel de volta"); j.ritmo(4); j.jogar_ate("fim")
        j.tap('[data-act="close"]', "Fechar a rodada"); j.espera("() => document.querySelector('[data-act=\"continue\"]')", 12, "o relatório não abriu")
        j.tap('[data-act="continue"]', "Continuar"); j.livre()
        j.recarregar(); j.livre(); j.aba("match"); j.escalar(); j.jogar()
        j.page.wait_for_timeout(1200)
        j.confere(j.js(solo) != "on" and not j.tem(".solobar") and j.js("() => document.querySelector('.panel').inert !== true"), "depois de Menu e de recarregar, a partida seguinte começou com o painel recolhido")      # sem nunca ter ligado, a casca nem leva data-solo
        j.ritmo(4); j.jogar_ate("fim"); j.tap('[data-act="close"]', "Fechar a rodada"); j.espera("() => document.querySelector('[data-act=\"continue\"]')", 12, "o relatório não abriu"); j.tap('[data-act="continue"]', "Continuar"); j.livre()


@cenario("confusao", "briga entre jogadores e confusão no apito final, forçadas pelas constantes da simulação: expulsos nos lances, dilema, gancho com motivo na escalação seguinte, onze para escalar, e as rodadas de depois até todo mundo cumprir")
def c_confusao(j):
    MOTIVO = "(id) => { const i = __e2e.sim.suspensionInfo(__e2e.state(), id); return i ? i.text : ''; }"
    FORA = "s.squad.filter((p) => p.suspended > 0).map((p) => p.id)"
    for tam in ("mid", "all"):
        with j.passo(f"{tam}: abrir e preparar a briga", essencial=True):
            j.abrir("rico"); j.livre()
            j.js("""async (tam) => { const m = await import(new URL('js/sim/fight-data.js', location.href).href); window.__fd = m; m.FIGHT.base = 30; m.FIGHT.cap = 1; m.STORM.base = 1000; m.STORM.cap = 1;
              for (const k of Object.keys(m.STORM.sizes)) m.STORM.sizes[k][0] = k === tam ? 1 : 0; }""", tam)
            j.aba("match"); j.escalar(); r0 = j.S("s.season.round"); j.jogar()
        with j.passo(f"{tam}: partida até o apito, com a briga", essencial=True):
            j.js("""() => { let visto = null; window.__preso = null; window.__paradas = 0; const id = setInterval(() => { const b = document.querySelector('.board'); if (!b) { clearInterval(id); return; }
              const n = b.querySelector('.mw-stop'), t = b.querySelector('.board__clock strong').textContent; if (!n) { visto = null; return; }
              if (!visto || visto[0] !== n) { visto = [n, t]; window.__paradas++; } else if (parseInt(t) > parseInt(visto[1]) + 1) window.__preso = `${visto[1]} até ${t}`; }, 30); }""")
            j.ritmo(4); j.jogar_ate("fim", limite=240)
            j.nota(f"{tam}: avisos de jogo parado vistos: {j.js('() => window.__paradas')}")
            m = j.S("({ brigas: s.match.events.filter((e) => e.incident && String(e.incident.kind).startsWith('fight:') && e.incident.kind !== 'fight:final').map((e) => [e.minute, e.text]), fim: s.match.incidents.filter((i) => i.kind === 'fight:final').map((i) => [i.size, i.count, i.text])[0] || null, placar: s.match.score, cartoes: sim.matchCards(s).filter((c) => c.color === 'red').length })")
            j.confere(not j.js("() => !!window.__preso"), f"o aviso de jogo parado ficou na tela com o relógio andando: {j.js('() => window.__preso')}")
            j.confere(m["fim"] and m["fim"][0] == tam, f"a confusão no apito não veio no tamanho pedido ({tam}): {m['fim']}")
            if not m["brigas"]:
                j.nota(f"{tam}: nenhuma briga no meio do jogo nesta partida (não houve fagulha)")
            for _, texto in m["brigas"]:
                j.confere(j.js("(t) => [...document.querySelectorAll('.feed .ev')].some((e) => e.innerText.replace(/\\s+/g, ' ').includes(t))", re.sub(r"\s+", " ", texto)), f"a briga não está nos lances: {texto[:80]}")
            j.confere(j.js("(t) => document.querySelector('.feed')?.innerText.replace(/\\s+/g, ' ').includes(t)", re.sub(r"\s+", " ", m["fim"][2])), "a confusão no apito não está nos lances")
            j.igual(j.js("() => [...document.querySelectorAll('.hero .score b')].map((b) => +b.textContent)"), m["placar"], "placar do cartão final depois da confusão")
            j.nota(f"{tam}: {len(m['brigas'])} briga(s) no jogo; confusão com {m['fim'][1]} expulsos; {m['cartoes']} vermelhos no total")
            j.vistoria("apito final com confusão"); j.foto(f"confusão {tam}: apito final")
        with j.passo(f"{tam}: fechar a rodada", essencial=True):
            j.tap('[data-act="close"]', "Fechar a rodada"); j.espera("() => document.querySelector('[data-act=\"continue\"]')", 12, "o relatório não abriu")
            j.assentar(); j.vistoria("relatório com confusão"); j.foto(f"confusão {tam}: relatório")
            j.igual(j.S("s.season.round"), r0 + 1, "rodada fechada")
            j.tap('[data-act="continue"]', "Continuar"); j.espera("() => !document.querySelector('.is-immersive')", 10, "a tela não voltou do relatório"); j.livre()
            j.js("() => { const m = window.__fd; m.FIGHT.base = 0; m.STORM.base = 0; }")
        with j.passo(f"{tam}: coletiva, tribunal e escalação com os ganchos", essencial=True):
            fora = j.S(FORA)
            j.confere(fora, "depois da confusão ninguém ficou suspenso")
            j.aba("club")
            if j.tem("#open-court"):
                j.tap("#open-court", "tribunal"); j.assentar(); j.vistoria("tribunal"); j.foto(f"confusão {tam}: tribunal"); j.livre()
            else:
                j.nota(f"{tam}: sem processo no tribunal nesta rodada")
            j.tap("#open-press", "Imprensa"); j.assentar(); j.vistoria("Imprensa depois da confusão"); j.foto(f"confusão {tam}: Imprensa"); j.livre()
            j.aba("squad"); j.tap('.segwrap [data-seg="lineup"]'); j.assentar(); j.vistoria("escalação com suspensos"); j.foto(f"confusão {tam}: escalação")
            if j.tem('[data-act="fix"]'):
                j.tap('[data-act="fix"]', "Resolver"); j.livre(); j.assentar()
            if j.S("sim.lineupIssues(s).length"):
                j.tap('[data-act="auto"]', "Automática"); j.livre(); j.assentar()
            j.igual(j.S("sim.lineupIssues(s)"), [], "problemas na escalação depois da confusão")
            j.igual(j.S("s.lineup.starters.filter(Boolean).length"), 11, "titulares depois da confusão")
            j.igual(j.S(f"s.lineup.starters.filter((id) => ({FORA}).includes(id)).length"), 0, "suspensos escalados")
            j.nota(f"{tam}: {len(fora)} suspensos agora, {j.S('(s.sim.fights?.queue || []).length')} na fila para cumprir depois; disponíveis: {j.S('s.squad.filter((p) => !p.temp && !(p.suspended > 0) && !(p.injuredWeeks > 0)).length')}")
            j.tap('.segwrap [data-seg="list"], .segwrap [data-seg="squad"], .segwrap [data-seg="roster"]', "lista do elenco"); j.assentar()
            quem = fora[0]; texto = j.js(MOTIVO, quem)
            j.confere(texto and ("confusão" in texto or "briga" in texto), f'o gancho não diz o motivo: "{texto}"')
            j.tap(f'.panel .prow[data-player="{quem}"]', "ficha do suspenso"); j.abre_folha(); j.assentar()
            j.confere(texto in j.texto(".sheet-layer:not(.is-closing) .sheet"), f'a ficha do suspenso não mostra "{texto}"')
            j.vistoria("ficha do suspenso"); j.foto(f"confusão {tam}: ficha do suspenso"); j.livre()
        with j.passo(f"{tam}: as rodadas seguintes, até todo mundo cumprir", essencial=True):
            for k in range(7):
                if j.S("s.season.over") or (not j.S(FORA) and not j.S("(s.sim.fights?.queue || []).length")):
                    break
                j.aba("match")
                if k == 0:      # a primeira depois da confusão é jogada ao vivo
                    j.escalar(); j.jogar(); j.igual(j.S("s.match.onPitch.filter(Boolean).length"), 11, "jogadores em campo na rodada seguinte"); j.ritmo(4); j.jogar_ate("fim")
                    j.tap('[data-act="close"]', "Fechar a rodada"); j.espera("() => document.querySelector('[data-act=\"continue\"]')", 12, "o relatório não abriu"); j.tap('[data-act="continue"]', "Continuar"); j.espera("() => !document.querySelector('.is-immersive')", 10, "a tela não voltou do relatório"); j.livre()
                else:
                    j.simular()
            motivos = [t for t in (j.js(MOTIVO, i) for i in j.S(FORA)) if "confusão" in t]
            j.igual(motivos, [], f"ganchos da confusão ainda valendo depois de {k} rodadas")
            j.nota(f"{tam}: ganchos da confusão cumpridos em {k} rodada(s)")


@cenario("placar", "placar só nos lances: some depois do apito, entra no gol com quem marcou, toque no campo mostra e dispensa, e a escolha 'Sempre visível'")
def c_placar(j):
    BUG = "() => { const b = document.querySelector('.board'), m = b.querySelector('.board__main'); return { bug: b.dataset.bug, why: b.dataset.why || '', vis: m.checkVisibility({ opacityProperty: true, visibilityProperty: true }), tag: b.querySelector('.bug__tag')?.innerText.replace(/\\s+/g, ' ').trim() || '' }; }"
    with j.passo("começo do jogo mostra e some", essencial=True):
        j.abrir("gol"); j.livre(); j.aba("match"); j.escalar(); j.jogar(); j.ritmo(1)
        j.espera("() => document.querySelector('.board')?.dataset.bug === 'on'", 15, "o placar não entrou no começo do jogo")
        j.espera("() => ['off', 'hint'].includes(document.querySelector('.board')?.dataset.bug)", 12, "o placar do começo não saiu sozinho")
        j.confere(not j.js(BUG)["vis"], "o placar continua visível depois de sair")
        j.confere(j.tem(".livehead .score"), "com o placar escondido, a linha do painel não mostra o placar")
    with j.passo("gol traz o placar com o autor", essencial=True):
        j.jogar_ate("gol", pular=False)
        v = j.espera("() => { const b = document.querySelector('.board'); return b.dataset.why === 'goal' && b.dataset.bug === 'on' && b.querySelector('.bug__tag').innerText.replace(/\\s+/g, ' ').trim(); }", 5, "o gol não trouxe o placar")
        g = j.S("s.match.events.findLast((e) => e.type === 'goal')")
        j.confere((g.get("playerName") or "") in v and str(g["minute"]) in v, f'a tarja do gol diz "{v}" e o lance foi de {g.get("playerName")} aos {g["minute"]}')
        j.segurar(); j.assentar(); j.vistoria("placar do gol"); j.foto("placar do gol")
        j.espera("() => document.querySelector('.board')?.dataset.bug === 'off'", 12, "o placar do gol não saiu sozinho")
    with j.passo("toque no campo mostra e dispensa"):
        y = j.js("() => { const p = document.querySelector('.panel').getBoundingClientRect(); return Math.round(Math.max(120, p.top * 0.7)); }")
        j.page.mouse.click(j.w // 3, y)
        j.espera("() => document.querySelector('.board')?.dataset.bug === 'on'", 4, "o toque no campo não mostrou o placar"); j.foto("placar chamado pelo toque")
        j.page.wait_for_timeout(700); j.page.mouse.click(j.w // 3, max(y, 150))
        j.espera("() => ['out', 'off'].includes(document.querySelector('.board')?.dataset.bug)", 2, "o segundo toque não dispensou o placar")
    with j.passo("intervalo e apito final", essencial=True):
        j.ritmo(2); j.jogar_ate("intervalo"); j.acao("Começar o 2º tempo"); j.ritmo(4); j.jogar_ate("fim")
        j.igual(j.js("() => document.querySelector('.board').dataset.why"), "end", "motivo do placar no apito final")
        j.igual(j.js("() => [...document.querySelectorAll('.board .score b')].map((b) => +b.textContent)"), j.S("s.match.score"), "placar no apito final")      # a linha do painel dá lugar ao cartão do resultado
        j.igual(j.js("() => [...document.querySelectorAll('.hero .score b')].map((b) => +b.textContent)"), j.S("s.match.score"), "placar do cartão final")
        j.tap('[data-act="close"]', "Fechar a rodada"); j.espera("() => document.querySelector('[data-act=\"continue\"]')", 12, "o relatório não abriu")
    with j.passo("fechamento da rodada em sequência", essencial=True):
        for k in ("table", "income", "note"):
            j.confere(j.js("(k) => !!document.querySelector(`[data-rnd=\"${k}\"]`)", k), f"o relatório não tem a parte {k}")
        j.confere(j.tem('[data-act="continue"]'), "o Continuar não está à vista durante a sequência")
        j.espera("() => [...document.querySelectorAll('[data-rnd]')].every((e) => e.classList.contains('is-in'))", 6, "a sequência do relatório não terminou")
        eu = j.S("[sim.leagueTable(s).findIndex((r) => r.teamId === sim.playerTeam(s).id) + 1, sim.leagueTable(s).find((r) => r.teamId === sim.playerTeam(s).id).pts]")
        j.page.wait_for_timeout(700)
        j.igual(j.js("() => [document.querySelector('.rnd-row--me .rnd-row__p'), document.querySelector('.rnd-row--me .rnd-row__s')].map((e) => parseInt(e.textContent))"), eu, "colocação e pontos na tabela do relatório")
        j.vistoria("relatório em sequência"); j.foto("relatório em sequência")
        j.tap('[data-act="continue"]', "Continuar"); j.livre()
    with j.passo("um toque adianta a sequência"):
        j.aba("match"); j.escalar(); j.tap('[data-act="sim"]', "Simular"); j.efeito("() => !!document.querySelector('[data-act=\"continue\"]')", None, 20, "o relatório não abriu depois de Simular")
        j.page.wait_for_timeout(500)      # o painel ainda está subindo para a tela cheia
        r = j.js("() => { const r = document.querySelector('.panel .hero').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }")
        j.page.mouse.click(r[0], r[1])
        j.espera("() => [...document.querySelectorAll('[data-rnd]')].every((e) => e.classList.contains('is-in'))", 1, "o toque não mostrou o relatório inteiro")
        j.tap('[data-act="continue"]', "Continuar"); j.livre()
    with j.passo("Sempre visível"):
        j.tap("#hud-settings", "Ajustes"); j.abre_folha("Ajustes"); j.tap("#score-sempre", "Sempre visível"); j.livre()
        j.aba("match"); j.escalar(); j.jogar(); j.ritmo(4); j.jogar_ate(20); j.assentar()
        j.confere(j.js(BUG)["vis"] and not j.tem(".livehead"), "com Sempre visível o placar não ficou na tela, ou a linha do painel ficou repetida")
        j.vistoria("placar sempre visível"); j.foto("placar sempre visível")
        j.jogar_ate("fim"); j.tap('[data-act="close"]', "Fechar a rodada"); j.espera("() => document.querySelector('[data-act=\"continue\"]')", 12, "o relatório não abriu"); j.tap('[data-act="continue"]', "Continuar"); j.livre()


@cenario("vitrine", "vitrine de patrocínio: sem a cena valem os cartões de sempre; com --gl a câmera voa até a placa, compara, recusa, negocia, assina, passa para a próxima, fecha e devolve a folha de Finanças; e o jogo segue")
def c_vitrine(j):
    comeca(j, "patrocinio")
    camada = ".sheet-layer--vitrine:not(.is-closing) "
    ofertas = lambda: j.S("sim.sponsorOffers(s).map((o) => [o.id, o.blocked || '', o.brand.id, o.brand.name, o.slot])")

    def lista():
        if j.folha() != "Finanças":
            j.livre(); j.tap("#hud-money", "caixa"); j.abre_folha("Finanças")
        j.tap('.com-seg [data-seg="patrocinios"]', "Patrocínios"); j.assentar()

    def abrir_vitrine(oid):
        j.tap(f'.vt-row[data-offer="{oid}"]', "linha da proposta")
        j.espera("() => document.querySelector('.sheet-layer--vitrine:not(.is-closing) .vt-stage')", 10, "a vitrine não abriu")

    def parada(limite=20):
        j.espera("() => document.querySelector('.sheet-layer--vitrine:not(.is-closing) .vt-stage')?.dataset.state === 'still'", limite, "a câmera da vitrine não chegou à placa")

    with j.passo("lista de propostas", essencial=True):
        lista(); ofs = ofertas()
        j.confere(len(ofs) >= 2, f"o estado preparado tem {len(ofs)} proposta(s); preciso de duas")
        linhas = j.page.locator(".sheet .vt-row").count()
        j.vistoria("propostas"); j.foto("propostas de patrocínio")
        if not j.run.gl:
            j.igual(linhas, 0, "linhas da vitrine sem a cena 3D")
            j.igual(j.page.locator(".sheet .cm-offer[data-offer]").count(), len(ofs), "cartões de proposta no formato antigo")
    if not j.run.gl:
        with j.passo("formato antigo: recusar e assinar", essencial=True):
            oid = ofs[-1][0]
            j.tap(f'.sheet [data-k="no-{oid}"]', "Recusar"); j.efeito("(id) => !__e2e.sim.sponsorOffers(__e2e.state()).some((o) => o.id === id)", oid, 10, "recusar não tirou a proposta da mesa")
            livre = next((o for o in ofertas() if not o[1]), None)
            if livre:
                j.tap(f'.sheet [data-k="ok-{livre[0]}"]', "Assinar"); j.efeito("(m) => Object.values(__e2e.state().sponsors.slots).flat().some((d) => d && d.brand.id === m)", livre[2], 10, "o contrato não entrou no clube")
            j.assentar(); j.vistoria("depois de assinar no formato antigo"); j.livre()
        return
    with j.passo("a câmera voa até a placa", essencial=True):
        j.igual(linhas, len(ofs), "linhas de proposta para a vitrine")
        abrir_vitrine(ofs[0][0])
        j.confere(j.js("() => document.documentElement.classList.contains('has-vitrine')"), "a casca não entrou no modo vitrine")
        j.confere(j.tem(f'{camada}[data-k="no-{ofs[0][0]}"]'), "durante o voo o cartão não tem Recusar")
        parada(); j.vistoria("vitrine parada na placa"); j.foto("vitrine: como fica"); viva(j)
        j.tap(f'{camada}[data-side="now"]', "Como está"); j.page.wait_for_timeout(1200); j.foto("vitrine: como está")
        j.igual(j.page.locator(f'{camada}[data-side="now"]').get_attribute("aria-pressed"), "true", "Como está")
        j.tap(f'{camada}[data-act="vt-more"]', "Detalhes"); j.assentar(); j.vistoria("vitrine com detalhes"); j.foto("vitrine: detalhes")
    with j.passo("próxima proposta, com o voo pulado", essencial=True):
        j.tap(f'{camada}[data-act="vt-next"]', "Próxima"); j.page.wait_for_timeout(300)
        j.page.mouse.click(j.w // 2, 150); parada(12)
        j.vistoria("segunda proposta"); j.foto("vitrine: segunda proposta")
        oid = j.page.locator(".sheet-layer--vitrine .sheet").get_attribute("data-offer")
        j.igual(oid, ofs[1][0], "proposta à vista depois de Próxima")
    with j.passo("contraproposta pela vitrine"):
        if j.tem(f'{camada}[data-k^="counter-"]:not([disabled])'):
            j.tap(f'{camada}[data-k^="counter-"]', "Contraproposta"); j.abre_folha("Contraproposta"); j.vistoria("contraproposta sobre a vitrine")
            j.tap(".sheet [data-ask]:not([disabled])", "primeiro pedido"); j.espera("() => document.querySelector('.cm-verdict')", 8, "a marca não respondeu")
            j.assentar(); j.foto("vitrine: resposta da marca"); j.fecha_folha(); j.page.wait_for_timeout(900)
        else:
            j.nota("esta proposta não aceita contraproposta")
    with j.passo("assinar e recusar", essencial=True):
        if not j.tem(".sheet-layer--vitrine:not(.is-closing)"):
            lista(); abrir_vitrine(ofertas()[0][0])
        parada()
        livre = next((o for o in ofertas() if not o[1]), None); j.confere(livre, "nenhuma proposta livre para assinar")
        for _ in range(len(ofs)):
            if j.page.locator(".sheet-layer--vitrine .sheet").get_attribute("data-offer") == livre[0]:
                break
            j.tap(f'{camada}[data-act="vt-next"]', "Próxima"); parada()
        j.tap(f'{camada}[data-k="ok-{livre[0]}"]', "Assinar")
        j.efeito("(m) => Object.values(__e2e.state().sponsors.slots).flat().some((d) => d && d.brand.id === m)", livre[2], 12, "o contrato assinado pela vitrine não entrou no clube")
        j.page.wait_for_timeout(1500); j.assentar(); j.vistoria("contrato assinado"); j.foto("vitrine: contrato assinado")
        if j.tem(f'{camada}[data-act="vt-after"]'):
            j.tap(f'{camada}[data-act="vt-after"]', "Próxima proposta"); parada()
            resto = j.page.locator(".sheet-layer--vitrine .sheet").get_attribute("data-offer")
            j.tap(f'{camada}[data-k="no-{resto}"]', "Recusar"); j.efeito("(id) => !__e2e.sim.sponsorOffers(__e2e.state()).some((o) => o.id === id)", resto, 12, "recusar pela vitrine não tirou a proposta da mesa")
            j.page.wait_for_timeout(900)
    with j.passo("fechar devolve a tela", essencial=True):
        if j.tem(".sheet-layer--vitrine:not(.is-closing)"):
            j.tap(f'{camada}[aria-label="Fechar"]', "Fechar")
        j.espera("() => !document.querySelector('.sheet-layer--vitrine') && !document.documentElement.classList.contains('has-vitrine')", 8, "a vitrine não fechou")
        j.assentar(); j.igual(j.folha(), "Finanças", "folha depois de fechar a vitrine")
        j.confere(not j.js("() => !!document.querySelector('.is-under')"), "a folha de Finanças continua escondida")
        j.vistoria("Finanças depois da vitrine"); j.livre()
        for aba in ("squad", "club"):
            j.aba(aba); j.vistoria(aba + " depois da vitrine")
        j.page.wait_for_timeout(2500); j.foto("clube depois da vitrine"); viva(j)
    with j.passo("espaço do desenho e partida depois da vitrine"):
        j.aba("match"); j.escalar(); j.jogar(); j.page.wait_for_timeout(2500); viva(j); j.ritmo(4); j.jogar_ate(10); j.foto("partida depois da vitrine")


@contextlib.contextmanager
def servidor(pasta):
    """python3 -m http.server, como num site estático qualquer. Devolve (porta, processo)."""
    with socket.socket() as k:
        k.bind(("", 0)); porta = k.getsockname()[1]
    pr = subprocess.Popen([sys.executable, "-m", "http.server", str(porta), "--directory", pasta], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(100):
            with contextlib.suppress(OSError), socket.create_connection(("localhost", porta), 1):
                break
            time.sleep(0.1)
        yield porta, pr
    finally:
        pr.kill(); pr.wait()


@cenario("site", "o jogo como site estático (python3 -m http.server), na raiz e numa subpasta: joga, salva, recarrega, abre sem internet; exportar num aparelho e importar em outro")
def c_site(j):
    texto = None
    if j.run.a.encadear:
        j.nota("PULADO: o cenário site abre o próprio servidor e não encadeia"); return
    pai = tempfile.mkdtemp(prefix="legacyfc-site-")
    os.symlink(j.run.dir, os.path.join(pai, "legacyfc"))
    try:
        for onde, pasta, sub in (("raiz", j.run.dir, ""), ("subpasta", pai, "legacyfc/")):
            with servidor(pasta) as (porta, pr):
                j.base = f"http://localhost:{porta}/{sub}"
                with j.passo(f"{onde}: abrir e jogar", essencial=True):
                    j.abrir("rico"); j.livre()
                    j.confere(j.js("() => !window.claude"), "a página tem window.claude: não é o caso do site")
                    j.aba("match"); j.simular()
                with j.passo(f"{onde}: salvar e recarregar"):
                    antes = j.S("JSON.stringify(s)")
                    j.recarregar()
                    j.confere(j.S("JSON.stringify(s)") == antes, "o estado voltou diferente depois de recarregar")
                    j.livre()
                with j.passo(f"{onde}: Ajustes do site"):
                    j.tap("#hud-settings"); j.abre_folha("Ajustes")
                    j.confere(j.tem("#pwa-card"), "sem o cartão de instalar o jogo")
                    man = j.js("async () => { const l = document.querySelector('link[rel=manifest]'); if (!l) return null; const r = await fetch(l.href), m = await r.json(); return [r.ok, ...(await Promise.all(m.icons.map(async (i) => (await fetch(new URL(i.src, l.href))).ok)))]; }")
                    j.confere(man and all(man), f"manifesto ou ícone não carrega: {man}")
                if onde == "raiz" and j.js("() => !!document.querySelector('#backup-export')"):
                    with j.passo("exportar o progresso"):
                        if j.folha() != "Ajustes":
                            j.livre(); j.tap("#hud-settings"); j.abre_folha("Ajustes")
                        j.tap("#backup-export", "Exportar progresso"); j.abre_folha("Exportar")
                        texto = j.page.locator("#backup-text").input_value(); rodada = j.S("[s.club.name, s.season.round, s.club.money]")
                        j.confere(texto.startswith("LEGACYFC"), "o texto exportado não começa com LEGACYFC")
                        j.nota(f"progresso exportado: {len(texto) / 1024:.0f} KB de texto")
                with j.passo(f"{onde}: gravações de som"):
                    j.livre()
                    som = j.js("""async () => { const at = new URL('assets/audio/', location.href), r = await fetch(new URL('manifesto.json', at)); if (!r.ok) return ['manifesto.json ' + r.status];
                      const nomes = new Set(); (function f(v) { if (typeof v === 'string' && /\\.(mp3|ogg|m4a|wav)$/.test(v)) nomes.add(v); else if (v && typeof v === 'object') Object.values(v).forEach(f); })(await r.json());
                      const bad = []; for (const n of nomes) { const x = await fetch(new URL(n, at)); if (x.status !== 200 || !(await x.arrayBuffer()).byteLength) bad.push(n + ' ' + x.status); } return [nomes.size, ...bad]; }""")
                    j.confere(isinstance(som[0], int) and som[0] > 0 and len(som) == 1, f"gravações que não respondem: {som}")
                    j.nota(f"{onde}: manifesto e {som[0]} gravações respondem 200")
                with j.passo(f"{onde}: sem internet"):
                    j.livre()
                    j.espera("async () => { const r = await navigator.serviceWorker?.getRegistration(); if (!r?.active) return false; const { port1, port2 } = new MessageChannel(); return new Promise((ok) => { port1.onmessage = (e) => ok(e.data.ready); setTimeout(() => ok(false), 3000); r.active.postMessage({ type: 'estado' }, [port2]); }); }", 90, "o jogo não ficou pronto para abrir sem internet")
                    j.page.wait_for_timeout(3000)
                    pr.kill(); pr.wait(); j.sem_rede = True
                    j.recarregar(); j.livre()
                    for aba in ("squad", "league", "market", "match"):
                        j.aba(aba)
                    j.simular()
                j.sem_rede = False
        with servidor(pai) as (porta, pr):
            j.base = f"http://localhost:{porta}/legacyfc/"
            with j.passo("com as gravações bloqueadas"):
                j.abrir("rico", sem_som=True); j.livre(); j.aba("match")
                j.escalar()
                j.jogar()
                j.ritmo(4); j.jogar_ate("fim")
        if texto:
            with servidor(j.run.dir) as (porta, pr):
                j.base = f"http://localhost:{porta}/"
                with j.passo("importar em outro aparelho"):
                    j.abrir(None)
                    j.tap("#btn-import", "Importar progresso"); j.abre_folha("Importar")
                    j.page.locator("#backup-paste").fill(texto[:-40]); j.acao("Continuar")
                    j.espera("() => document.querySelector('#backup-error')?.textContent.trim()", 10, "texto cortado foi aceito sem aviso")
                    j.vistoria("texto cortado"); j.foto("texto cortado")
                    j.page.locator("#backup-paste").fill("\n".join(texto[i:i + 70] for i in range(0, len(texto), 70)))
                    j.acao("Continuar"); j.abre_folha("Trazer"); j.vistoria("confirmação"); j.acao("Trazer")
                    j.no_clube()
                    j.igual(j.S("[s.club.name, s.season.round, s.club.money]"), rodada, "progresso importado")
                    j.livre(); j.recarregar()
                    j.igual(j.S("s.season.round"), rodada[1], "rodada depois de importar e recarregar")
        else:
            j.nota("exportar e importar ainda não aparecem em Ajustes")
    finally:
        j.base = j.run.base
        shutil.rmtree(pai, ignore_errors=True)


@cenario("nervoso", "toque duplo no que gasta, joga ou assina, e dilema cuja opção o caixa não paga")
def c_nervoso(j):
    def duplo(sel, que):
        """Dois toques em 60 ms, no mesmo ponto da tela, como dedo nervoso."""
        j.page.locator(sel).locator("visible=true").first.scroll_into_view_if_needed()
        j.assentar()
        b = j.page.locator(sel).locator("visible=true").first.bounding_box()
        j.confere(b, f"{que} não está na tela")
        x, y = b["x"] + b["width"] / 2, b["y"] + b["height"] / 2
        j.page.mouse.click(x, y); j.page.wait_for_timeout(60); j.page.mouse.click(x, y)
        j.page.wait_for_timeout(700); j.assentar()
        a = j.js(AVISO)
        if a and a["auxiliar"]:      # item 5c do arquivo de defeitos
            j.nota(f'toque duplo em {que}: o aviso do auxiliar "{a["titulo"]}" ficou na tela esperando resposta (item 5c em ordem)')
        for _ in range(3):      # aviso do auxiliar ou confirmação: uma resposta só
            if not j.aviso(confirmar=True):
                break
            j.page.wait_for_timeout(400)

    topo = ".sheet-layer:not(.is-closing) .sheet__actions .btn--primary"
    comeca(j, "rico")
    with j.passo("toque duplo em construir"):
        j.livre()
        op = j.S("sim.listBuildings(s).filter((b) => b.canUpgrade.ok).map((b) => [b.id, b.next.cost])[0]")
        if op:
            antes = j.S("s.club.money"); j.tap("#work-" + op[0]); j.abre_folha(); duplo(topo, "Construir")
            j.igual(j.S("s.club.money"), antes - op[1], "caixa depois do toque duplo"); j.livre()
    with j.passo("toque duplo em contratar"):
        j.aba("market")
        op = j.S("s.market.listings.filter((l) => l.price <= s.club.money).map((l) => [l.id, l.price])[0]")
        if op:
            n, antes = j.S("[s.squad.length, s.club.money]"); j.tap(f'.panel [data-listing="{op[0]}"]'); j.abre_folha(); duplo(topo, "Contratar")
            j.igual(j.S("[s.squad.length, s.club.money]"), [n + 1, antes - op[1]], "elenco e caixa depois do toque duplo"); j.livre()
    with j.passo("toque duplo em simular"):
        j.aba("match")
        if j.S("sim.lineupIssues(s).length"):
            j.S("(sim.autoLineup(s), ctx.commit(), 1)"); j.assentar()
        r = j.S("s.season.round"); duplo('[data-act="sim"]', "Simular")
        try:
            j.espera("() => document.querySelector('[data-act=\"continue\"]')", 5)
        except Falha:      # o segundo toque caiu fora do aviso do auxiliar e o fechou: nada aconteceu, e o jogador toca de novo
            j.confere(j.S("s.season.round") == r and not j.S("!!s.match"), "o toque duplo em Simular deixou o jogo no meio do caminho")
            j.nota("toque duplo em Simular: o segundo toque fechou o aviso do auxiliar sem jogar; toquei de novo")
            j.tap('[data-act="sim"]', "Simular")
            j.efeito("() => !!document.querySelector('[data-act=\"continue\"]')", None, 20, "o relatório não abriu depois de Simular")
        j.igual(j.S("s.season.round"), r + 1, "rodada depois do toque duplo")
        if j.tem('[data-act="continue"]'):
            duplo('[data-act="continue"]', "Continuar")
        j.igual(j.S("[s.season.round, !!s.match]"), [r + 1, False], "rodada depois do toque duplo em Continuar")
        j.livre()
    with j.passo("toque duplo em jogar"):
        j.escalar()
        duplo('[data-act="play"]', "Jogar")
        if not j.S("!!s.match"):
            j.nota("toque duplo em Jogar: o segundo toque fechou o aviso do auxiliar sem começar; toquei de novo")
            j.jogar()
        j.espera("() => document.querySelector('.livebar')", 20, "a partida não abriu depois do toque duplo")
        j.confere(j.tem(".livebar") and j.S("!!s.match"), "a partida não abriu depois do toque duplo")
        j.igual(j.page.locator(".board").count(), 1, "placares na tela")
    if j.run.a.encadear:
        j.ritmo(4); j.jogar_ate("fim"); j.tap('[data-act="close"]'); j.tap('[data-act="continue"]'); j.livre()
        return
    with j.passo("dilema que o caixa não paga"):
        j.abrir("duro")
        j.espera("() => document.querySelector('#event-option-0')", 10, "o dilema pendente não abriu ao carregar")
        j.assentar(); j.foto("dilema sem caixa")
        titulo = j.folha()
        cara = j.S("s.pendingEvent.options.findIndex((_, k) => !sim.resolveEvent(JSON.parse(JSON.stringify(s)), k).ok)")
        if j.page.locator(f"#event-option-{cara}").is_disabled():
            j.nota("a opção sem caixa aparece desabilitada")
        else:
            j.tap(f"#event-option-{cara}", "opção que custa dinheiro"); j.page.wait_for_timeout(2500)
            j.confere(j.S("!!s.pendingEvent"), "a opção foi aceita sem caixa")
            j.confere(j.tem("#event-option-0"), f'"{titulo}": escolher a opção que o caixa não paga fecha a pergunta sem resposta; ela só volta na próxima ação do jogador')


@cenario("dobra", "abrir e fechar o aparelho no pré-jogo, com a bola rolando, com folhas abertas, no intervalo e no relatório")
def c_dobra(j):
    fechado, aberto, empe = (416, 537), (932, 640), (640, 880)
    leva = []

    def vira(tam, onde):
        ev, marca = j.js("() => [__e2e.state().match?.events.length ?? -1, __e2e.marca]")
        t = time.time()
        j.page.set_viewport_size({"width": tam[0], "height": tam[1]})
        quer = "compacto" if tam[0] < 600 else "duplo"
        j.espera("([w, q]) => innerWidth === w && document.documentElement.dataset.layout === q", 6, f"{onde}: o leiaute não virou {quer} em {tam[0]}×{tam[1]}", [tam[0], quer])
        leva.append(time.time() - t)
        preso = j.segurar()          # vira com a bola rolando, olha com ela parada
        j.assentar(); j.vistoria(f"{onde}, {tam[0]}×{tam[1]}")
        j.igual(j.js("() => __e2e.marca"), marca, "a página recarregou ao dobrar")
        ev2 = j.js("() => __e2e.state().match?.events.length ?? -1")
        j.confere(ev2 >= ev, f"{onde}: lances sumiram ao dobrar ({ev} para {ev2})")
        if j.run.gl:
            c = j.js("() => { const c = document.querySelector('#scene'); return [c.clientWidth, c.clientHeight, c.width / c.height, innerWidth, innerHeight]; }")
            j.confere(c[0] == c[3] and c[1] == c[4], f"{onde}: a cena tem {c[0]}×{c[1]} numa janela de {c[3]}×{c[4]}")
            j.espera("() => { const c = document.querySelector('#scene'); return Math.abs(c.width / c.height - innerWidth / innerHeight) < 0.03; }", 10, f"{onde}: a imagem da cena ficou esticada")
        if preso:
            j.soltar()

    with j.passo("abrir o jogo", essencial=True):
        j.abrir("rico"); j.livre()
        j.page.set_viewport_size({"width": fechado[0], "height": fechado[1]}); j.assentar()
    with j.passo("nas abas"):
        for i, aba in enumerate(("club", "squad", "league", "market", "match")):
            j.aba(aba); vira(aberto if i % 2 == 0 else fechado, aba); vira(fechado if i % 2 == 0 else aberto, aba)
    with j.passo("com Finanças aberta"):
        j.livre(); j.tap("#hud-money"); j.abre_folha(); vira(aberto, "Finanças"); j.foto("Finanças aberta"); vira(fechado, "Finanças"); j.fecha_folha()
    with j.passo("bola rolando", essencial=True):
        j.aba("match")
        j.escalar()
        j.jogar()
        for i in range(3):
            vira(aberto, f"jogo, {i + 1}ª volta"); j.foto(f"jogo aberto {i + 1}"); j.page.wait_for_timeout(250)
            vira(fechado, f"jogo, {i + 1}ª volta"); j.page.wait_for_timeout(250)
        vira(empe, "jogo, aberto em pé"); j.foto("jogo aberto em pé"); vira(fechado, "jogo")
    with j.passo("com a folha de troca aberta"):
        j.tap('[data-act="sub"]', "Trocar"); j.abre_folha()
        sai = j.S("(() => { const b = s.match.bench.map((id) => sim.playerById(s, id)).filter(Boolean), v = sim.pitchSlots(s).filter((x) => x.id && x.pos !== 'GK' && b.some((p) => p.pos === x.pos)); return v[v.length - 1].id; })()")
        j.tap(f'.sheet-layer--swap .ftok[data-out="{sai}"]', "quem sai, fechado")
        vira(aberto, "troca"); j.foto("troca aberta")
        j.igual(j.js("() => document.querySelector('.sheet-layer--swap .ftok[aria-pressed=\"true\"]')?.dataset.out"), sai, "quem sai, depois de abrir o aparelho no meio da escolha")
        j.confere(j.js("() => { const a = document.querySelector('.swap__p--out').getBoundingClientRect(), b = document.querySelector('.swap__p--in').getBoundingClientRect(); return a.width > 40 && b.width > 40 && Math.abs(a.top - b.top) < 40; }"), "aberto, os dois passos da troca não ficam lado a lado")
        j.trocar(); vira(fechado, "depois da troca")
    with j.passo("no intervalo"):
        j.ritmo(4); j.jogar_ate("intervalo"); vira(aberto, "intervalo"); j.foto("intervalo aberto"); vira(fechado, "intervalo"); j.acao("Começar o 2º tempo")
    with j.passo("segundo tempo dobrando sem parar", essencial=True):
        for i in range(4):
            j.page.set_viewport_size(dict(zip(("width", "height"), aberto if i % 2 == 0 else fechado))); j.page.wait_for_timeout(350)
        j.jogar_ate("fim"); vira(aberto, "apito final"); vira(fechado, "apito final")
    with j.passo("no relatório"):
        j.tap('[data-act="close"]', "Fechar a rodada"); j.espera("() => document.querySelector('[data-act=\"continue\"]')", 12, "o relatório não abriu")
        vira(aberto, "relatório"); j.foto("relatório aberto"); vira(fechado, "relatório")
        j.tap('[data-act="continue"]', "Continuar"); j.livre()
    j.nota(f"{len(leva)} viradas; o leiaute trocou em {1000 * sorted(leva)[len(leva) // 2]:.0f} ms na mediana e {1000 * max(leva):.0f} ms na pior (máquina de teste)")


LISTAR = r"""([limite, nao]) => { const layers = [...document.querySelectorAll('.sheet-layer:not(.is-closing)')], scope = layers.pop() || document.body, count = {}, deny = new RegExp(nao, 'i'), out = [];
  for (const el of scope.querySelectorAll('button, [role="button"], .cm-spot rect')) {
    if (el.disabled || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    if (el.closest('.tabbar, .hud') || el.matches('.panel__handle, [aria-label="Fechar"]')) continue;
    const text = (el.getAttribute('aria-label') || el.innerText || el.closest('[data-slot]')?.dataset.slot || '').trim().replace(/\s+/g, ' ').slice(0, 50);
    if (deny.test(text)) continue;
    const cls = (el.getAttribute('class') || '').split(/\s+/).filter((c) => !/^(is-|on$)/.test(c)).sort().join('.'), group = el.tagName + cls + Object.keys(el.dataset).filter((k) => k !== 'e2e').join();
    const key = group + '|' + (el.id || text.replace(/\d+/g, '#'));
    count[group] = (count[group] || 0) + 1;
    const turn = !!el.closest('.segmented, .segwrap, .chips');      // troca de seção: todas contam, e por último, para esgotar antes a seção aberta
    if (!el.id && !turn && count[group] > limite) continue;
    el.dataset.e2e = key; out.push([key, text || el.id || cls, turn]);
  } return out.sort((a, b) => a[2] - b[2]); }"""


@cenario("explorar", "toca em tudo o que aparece nas cinco abas e dentro das folhas (menos o que joga, vende ou apaga), atrás de erro que ninguém previu")
def c_explorar(j):
    nao = r"^(jogar|simular|vender|novo jogo|come[çc]ar|fechar a rodada|aceitar|rescindir|assinar|fundar|tela cheia|baixar|usar o da nuvem|trazer|dar a bra|recarregar|cl[áa]ssica$|real$)"      # a proporção do campo recarrega a página: quem confere é o cenário ajustes

    def toca(chave, texto, onde):
        antes = len(j.log)
        try:
            j.clicar(j.page.locator(f"[data-e2e={json.dumps(chave, ensure_ascii=False)}]").locator("visible=true").first, 3000 * j.k)
        except PWError:
            if not j.frente():
                j.corrente["avisos"].append({"tipo": "toque", "texto": f'{onde}: não deu para tocar em "{texto}": {j.js(WHY, f"[data-e2e={json.dumps(chave, ensure_ascii=False)}]")}'})
            return False
        j.page.wait_for_timeout(200)
        try:      # o que o toque pôs por cima: aviso do auxiliar ou trilha do tutorial
            j.aviso(); j.tutor_passo()
        except (Falha, PWError) as e:
            j.corrente["falhas"].append({"tipo": "toque", "texto": f'depois de tocar em "{texto}" ({onde}): {str(e).splitlines()[0][:200]}'})
        j.vistoria(f'{onde} > {texto}')
        if any(g == "erro" for g, _, _ in j.log[antes:]):
            j.corrente["falhas"].append({"tipo": "toque", "texto": f'erro depois de tocar em "{texto}" ({onde})'})
        return True

    comeca(j, "patrocinio")
    total = []
    for id_, nome in (("club", "Clube"), ("squad", "Elenco"), ("match", "Jogo"), ("league", "Liga"), ("market", "Mercado"), ("money", "Finanças"), ("settings", "Ajustes")):
        with j.passo(f"tocar em tudo: {nome}"):
            def entra():
                j.livre()
                if id_ in ("money", "settings"):
                    j.tap("#hud-" + id_); j.abre_folha()
                elif j.js("() => __e2e.screen") != id_:
                    j.aba(id_)
            entra()
            visto, fila, n = set(), True, 0
            base = 1 if id_ in ("money", "settings") else 0
            while fila and n < 90:
                fila = [x for x in j.js(LISTAR, [3, nao]) if x[0] not in visto]
                if not fila:
                    break
                chave, texto = fila[0][:2]
                visto.add(chave); n += 1
                if not toca(chave, texto, nome):
                    continue
                # abriu uma folha: toca em até oito coisas dentro dela e fecha
                dentro = set()
                while j.js("() => document.querySelectorAll('.sheet-layer:not(.is-closing)').length") > base and len(dentro) < 8:
                    if j.frente():
                        continue
                    itens = [x for x in j.js(LISTAR, [2, nao + "|cancelar"]) if x[0] not in dentro and x[0] not in visto]
                    if not itens:
                        break
                    dentro.add(itens[0][0]); n += 1
                    toca(itens[0][0], itens[0][1], f"{nome} > {texto}")
                for _ in range(4):
                    if j.js("() => document.querySelectorAll('.sheet-layer:not(.is-closing)').length") <= base:
                        break
                    if not j.frente() and not j.aviso(confirmar=False):
                        j.fecha_folha()
                if j.tem("#watch-back"):
                    j.tap("#watch-back")
                if base and j.folha() is None or not base and j.js("() => __e2e.screen") != id_:
                    entra()
            total.append(f"{nome} {n}")
            j.livre()
    j.nota("toques: " + ", ".join(total))


SABOTAGEM = [   # (o que se estraga, tipo que a vistoria precisa acusar, como estragar, como desfazer)
    ("botão fora da janela", "fora da janela", "document.body.insertAdjacentHTML('beforeend', '<button id=\"sab\" style=\"position:fixed;left:-60px;top:100px;width:50px;height:50px;z-index:99\">x</button>')", "document.querySelector('#sab').remove()"),
    ("botão coberto", "não dá para tocar", "document.body.insertAdjacentHTML('beforeend', '<div id=\"sab\" style=\"position:fixed;inset:auto 0 0 0;height:90px;z-index:999\"></div>')", "document.querySelector('#sab').remove()"),
    ("painel que rola de lado", "rolagem de lado", "document.querySelector('.panel__root').insertAdjacentHTML('beforeend', '<div id=\"sab\" style=\"width:3000px;height:9px\"></div>')", "document.querySelector('#sab').remove()"),
    ("texto undefined", "texto quebrado", "document.querySelector('.club-head__name').append(' undefined')", "document.querySelector('.club-head__name').lastChild.remove()"),
    ("caixa NaN", "estado", "(window.sab = __e2e.state().club.money, __e2e.state().club.money = NaN)", "__e2e.state().club.money = window.sab"),
    ("jogador repetido", "estado", "__e2e.state().squad.push(__e2e.state().squad[0])", "__e2e.state().squad.pop()"),
    ("mudança que não foi salva", "estado", "__e2e.state().club.fans += 7", "__e2e.state().club.fans -= 7"),
    ("topo atrasado", "estado", "document.querySelector('.hud__money strong').append('!')", "document.querySelector('.hud__money strong').lastChild.remove()"),
    ("erro no console", "console", "console.error('sabotagem')", "0"),
    ("erro de página", "erro de página", "setTimeout(() => { throw new Error('sabotagem'); }, 0)", "0"),
    ("consulta engolida pela interface", "console", "console.info('Consulta x falhou: sabotagem')", "0"),
]


def autoteste(run):
    """O detector detecta? Estraga a página de propósito, um defeito por vez, e exige que a vistoria acuse cada um."""
    j = Jogo(run, "416x537", "autoteste")
    with j.passo("abrir", essencial=True):
        j.abrir("rico"); j.livre()
        j.page.wait_for_timeout(2600); j.livre()      # a página do caderno do pai chega 1,3 s depois de a tela ficar livre: com ela aberta, a vistoria só olharia a folha
    erros = [] if j.passos[-1]["ok"] else ["a página limpa já acusa: " + str(j.passos[-1]["falhas"])]
    for nome, tipo, faz, desfaz in SABOTAGEM:
        with j.passo(nome, foto=False):
            j.js("(c) => { (0, eval)(c); }", faz); j.page.wait_for_timeout(120)
        achou = [f for f in j.passos[-1]["falhas"] if f["tipo"] == tipo]
        j.js("(c) => { (0, eval)(c); }", desfaz)
        print(f"  {'ok   ' if achou else 'FALHA'} {nome}: {achou[0]['texto'][:110] if achou else 'passou batido'}")
        if not achou:
            erros.append(nome)
    with j.passo("limpa de novo", foto=False):
        pass
    if not j.passos[-1]["ok"]:
        erros.append("depois de desfazer tudo ainda acusa: " + str(j.passos[-1]["falhas"])[:300])
    j.ctx.close()
    for d in os.listdir(os.path.join(OUT, "falhas")) if os.path.isdir(os.path.join(OUT, "falhas")) else []:
        if d.startswith("autoteste-"):
            os.remove(os.path.join(OUT, "falhas", d))
    print("autoteste: " + ("todos os defeitos plantados foram pegos" if not erros else "; ".join(erros)))
    return 1 if erros else 0


def viva(j):
    """A cena 3D está desenhando alguma coisa? Mede variedade de cor na parte livre da tela."""
    img = Image.open(io.BytesIO(j.page.screenshot(timeout=120000))).convert("RGB")
    w, h = img.size
    r = j.js("() => { const b = document.querySelector('.panel').getBoundingClientRect(); return [b.left / innerWidth, b.top / innerHeight]; }")
    livre = img.crop((0, int(h * 0.14), w if r[0] < 0.1 else max(40, int(w * r[0])), max(int(h * 0.14) + 40, int(h * r[1])) if r[0] < 0.1 else h))
    dev = sum(ImageStat.Stat(livre).stddev) / 3
    q = j.js("""async () => { let n = 0; const t = performance.now(); await new Promise((ok) => { (function f() { n++; if (performance.now() - t > 3000) ok(); else requestAnimationFrame(f); })(); }); return n / 3; }""")
    j.nota(f"cena: variação de cor {dev:.0f}, {q:.1f} quadros por segundo (WebGL por software)")
    j.confere(dev > 9, f"a cena parece vazia (variação de cor {dev:.1f})")


# ---------------------------------------------------------------- rodada
class Run:
    def __init__(self, a, modo):
        self.a, self.modo, self.gl = a, modo, modo == "gl"
        self.estados = {}

    def estado(self, tipo):
        if tipo not in self.estados:
            roteiro = os.path.join(self.dir, "tools/fixtures/preparar.mjs")
            if re.search(rf"^  {tipo}: ", EXTRA, re.M):      # estados das telas novas: o gerador mora aqui e é escrito numa pasta temporária
                roteiro = os.path.join(tempfile.gettempdir(), f"legacyfc-e2e-extra-{os.getpid()}.mjs")
                with open(roteiro, "w", encoding="utf8") as fh:
                    fh.write(EXTRA)
            # segundos de node, com prioridade baixa. Não vai pela fila de trabalho pesado (tools/vez.sh): a bateria já segura uma vaga de navegador e não pode ficar parada atrás de um lote longo
            r = subprocess.run(["nice", "-n", "10", "node", roteiro, tipo, self.dir], capture_output=True, text=True, timeout=420)
            if r.returncode:
                raise Falha(f"não deu para preparar o estado {tipo}: {(r.stderr.strip().splitlines() or ['?'])[-1][:300]} | {next((l for l in r.stderr.splitlines() if 'Error' in l), '')[:300]}")
            self.estados[tipo] = r.stdout
        return self.estados[tipo]

    def antigos(self):
        d = os.path.join(self.dir, "tools/fixtures/saves")
        nomes = sorted(f[:-5] for f in os.listdir(d) if f.endswith(".json"))
        if self.a.saves == "poucos":   # um de cada situação difícil, cobrindo todas as versões
            quer = ("v1.0--partida", "v1.0--acesso", "v1.1-ligas--meio", "v1.1-ligas--fim", "v2.0--meio", "v2.0--primeiro-tempo", "v2.0--intervalo", "v2.0--segundo-tempo", "v2.0--apito")
            nomes = [n for n in nomes if n in quer]
        for n in nomes:
            yield n, open(os.path.join(d, n + ".json"), encoding="utf8").read().strip()


def contato(j, caminho):
    """Folha de contato: todos os prints do cenário, com o nome do passo; vermelho onde falhou."""
    if not j.fotos:
        return None
    alto = 330
    larg = max(150, round(alto * j.w / j.h))
    cols = max(3, min(8, 1500 // (larg + 14)))
    linhas = (len(j.fotos) + cols - 1) // cols
    img = Image.new("RGB", (cols * (larg + 14) + 14, linhas * (alto + 40) + 14), "#10181c")
    d = ImageDraw.Draw(img)
    try:
        f = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 12)
    except OSError:
        f = ImageFont.load_default()
    for i, (nome, ok, foto) in enumerate(j.fotos):
        x, y = 14 + (i % cols) * (larg + 14), 14 + (i // cols) * (alto + 40)
        foto = foto.copy(); foto.thumbnail((larg, alto), Image.LANCZOS)
        img.paste(foto, (x, y))
        if not ok:
            d.rectangle((x - 3, y - 3, x + foto.width + 2, y + foto.height + 2), outline="#ff453a", width=3)
        t = f"{i + 1}. {nome}"
        while d.textlength(t, font=f) > larg and len(t) > 6:
            t = t[:-2]
        d.text((x, y + alto + 6), t, fill="#ff8a80" if not ok else "#d7e3e8", font=f)
    img.save(caminho, quality=84)
    return os.path.relpath(caminho, ROOT)


FIRME = {"console", "erro de página", "arquivo não carregou", "endereço externo", "página", "estado", "texto quebrado"}


def chave(p, f):
    return (p, f["tipo"], re.sub(r"\d+", "#", f["texto"])[:120])


def jogar(run, nome, size, pagina=None):
    """Roda um cenário. Se algo falhar, repete uma vez: o que se repete é falha; o que some vira instável, menos erro de console e de estado."""
    tentativas = []
    with contextlib.suppress(FileNotFoundError):      # prints de falha de rodadas anteriores enganam
        for f in os.listdir(os.path.join(OUT, "falhas")):
            if f.startswith(f"{nome}-{size}-{run.modo}-"):
                os.remove(os.path.join(OUT, "falhas", f))
    for t in range(1 if run.a.sem_repetir or run.a.encadear else 2):
        j = pagina or Jogo(run, size, nome)
        if pagina:
            j.cenario, j.passos, j.fotos, j.notas = nome, [], [], []
        t0, quebra = time.time(), None
        try:
            CENARIOS[nome][0](j)
        except Parou as e:
            quebra = str(e)
        except (Falha, PWError) as e:
            quebra = "fora de um passo"
            j.passos.append({"nome": "roteiro", "ok": False, "ms": 0, "avisos": [], "falhas": [{"tipo": "passo", "texto": str(e).splitlines()[0][:400]}]})
        except Exception as e:      # erro do próprio roteiro: não derruba os outros cenários
            import traceback
            quebra = "erro do roteiro"
            onde = [f"{os.path.basename(f.filename)}:{f.lineno} {f.name}" for f in traceback.extract_tb(e.__traceback__)][-3:]
            j.passos.append({"nome": "roteiro", "ok": False, "ms": 0, "avisos": [], "falhas": [{"tipo": "roteiro", "texto": f"ERRO DA FERRAMENTA (não é defeito do jogo): {type(e).__name__}: {str(e)[:200]} em {' > '.join(onde)}"}]})
        ms = round((time.time() - t0) * 1000)
        folha = contato(j, os.path.join(OUT, f"{nome}-{size}-{run.modo}.jpg"))
        if not run.a.encadear and j.ctx:
            try:
                j.ctx.close()
            except PWError:
                pass
        tentativas.append((j, ms, quebra, folha))
        if all(p["ok"] for p in j.passos):
            break
        if t == 0 and not (run.a.sem_repetir or run.a.encadear):
            print(f"    falhou em {sum(not p['ok'] for p in j.passos)} passo(s); segunda tentativa")
    j, ms, quebra, folha = tentativas[-1]
    if len(tentativas) == 2:
        a, b = ({chave(p["nome"], f) for p in x[0].passos for f in p["falhas"]} for x in tentativas)
        rodou = {p["nome"] for p in j.passos}
        for p in j.passos:      # só na segunda: também é instável
            firmes = [f for f in p["falhas"] if chave(p["nome"], f) in a or f["tipo"] in FIRME]
            p["avisos"] += [{"tipo": "instável", "texto": f["texto"]} for f in p["falhas"] if f not in firmes]
            p["falhas"] = firmes
        for p in tentativas[0][0].passos:      # só na primeira
            for f in p["falhas"]:
                if chave(p["nome"], f) in b:
                    continue
                alvo = next((q for q in j.passos if q["nome"] == p["nome"]), None) or j.passos[-1]
                if f["tipo"] in FIRME or p["nome"] not in rodou:
                    alvo["falhas"].append({**f, "texto": f["texto"] + " (só na 1ª tentativa)"})
                else:
                    alvo["avisos"].append({"tipo": "instável", "texto": f["texto"]})
        for p in j.passos:
            p["ok"] = not p["falhas"]
    ok = all(p["ok"] for p in j.passos)
    return {"cenario": nome, "tamanho": size, "modo": run.modo, "ok": ok, "ms": ms, "tentativas": len(tentativas), "parou_em": quebra if not ok else None,
            "contato": folha, "notas": j.notas, "passos": j.passos}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("cenarios", nargs="*", help="quais cenários (padrão: todos)")
    ap.add_argument("--size", action="append", help="LxA; pode repetir. Padrão: " + ", ".join(SIZES))
    ap.add_argument("--fast", action="store_true", help="sem WebGL, pela reserva sem cena (padrão)")
    ap.add_argument("--gl", action="store_true", help="com a cena 3D por software (lento)")
    ap.add_argument("--encadear", action="store_true", help="todos na mesma página, um seguindo do outro")
    ap.add_argument("--saves", choices=("poucos", "todos"), default="poucos", help="quantos saves antigos o cenário save abre (check-saves.mjs cobre todos)")
    ap.add_argument("--sem-repetir", action="store_true", help="não faz a segunda tentativa")
    ap.add_argument("--juntar", action="store_true", help="soma ao relatório que já existe em vez de começar outro")
    ap.add_argument("--calmo", action="store_true", help="com 'reduzir movimento' ligado no aparelho")
    ap.add_argument("--vivo", action="store_true", help="serve a pasta do projeto direto, sem copiar antes")
    ap.add_argument("--devagar", type=float, default=1.0, help="multiplica os limites de tempo (máquina cheia: 2 ou 3)")
    ap.add_argument("--scale", type=float, default=1, help="densidade da tela nos prints")
    ap.add_argument("--temporadas", type=int, default=3, help="quantas temporadas o cenário preso joga")
    ap.add_argument("--continuar", action="store_true", help="o cenário preso continua do jogo que o bloco anterior deixou em out/e2e/preso-bloco-<tamanho>.json (temporadas em blocos, para não segurar a vaga do navegador)")
    ap.add_argument("--consulta", default="", help="texto posto depois de index.html em toda abertura do jogo, por exemplo '?escala=real'")
    ap.add_argument("--passos", action="store_true", help="mostra cada passo na hora em que termina (rodadas longas)")
    ap.add_argument("--autoteste", action="store_true", help="planta defeitos na página e confere se a vistoria pega todos")
    ap.add_argument("--lista", action="store_true", help="mostra os cenários e sai")
    a = ap.parse_args()
    if a.lista:
        for n, (_, faz) in CENARIOS.items():
            print(f"{n:10} {faz}")
        return 0
    errados = [c for c in a.cenarios if c not in CENARIOS]
    if errados or any(not re.fullmatch(r"\d+x\d+", s) for s in a.size or []):
        ap.error(f"não conheço {errados or a.size}; cenários: {', '.join(CENARIOS)}")
    nomes = a.cenarios or list(CENARIOS)
    sizes = a.size or list(SIZES)
    modos = (["fast"] if a.fast or not a.gl else []) + (["gl"] if a.gl else [])
    os.makedirs(OUT, exist_ok=True)

    print("copiando o projeto…" if not a.vivo else "servindo a pasta do projeto")
    pasta, versao, quebrados = snapshot(a.vivo)
    if quebrados:      # nem abre a página: a ligação entre os módulos está quebrada
        print("O jogo não abre. Conserte antes de testar:")
        for b in quebrados[:12]:
            print("  x " + b)
        json.dump({"quando": time.strftime("%Y-%m-%d %H:%M"), "versao": versao, "arquivos_quebrados": quebrados, "resumo": {"ok": False}, "rodadas": []},
                  open(os.path.join(OUT, "relatorio.json"), "w", encoding="utf8"), ensure_ascii=False, indent=1)
        if not a.vivo:
            shutil.rmtree(pasta, ignore_errors=True)
        return 1
    srv = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=pasta))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    rel = {"quando": time.strftime("%Y-%m-%d %H:%M"), "versao": versao, "arquivos_quebrados": quebrados, "rodadas": []}
    destino = os.path.join(OUT, "relatorio.json")
    if a.juntar and os.path.isfile(destino):
        rel["rodadas"] = json.load(open(destino, encoding="utf8"))["rodadas"]

    def grava():
        if a.juntar and os.path.isfile(destino):      # outra rodada pode estar gravando no mesmo relatório: junta com o que está no disco agora
            try:
                meus = {(x["cenario"], x["tamanho"], x["modo"]) for x in novas}
                disco = json.load(open(destino, encoding="utf8"))["rodadas"]
                rel["rodadas"] = [x for x in disco if (x["cenario"], x["tamanho"], x["modo"]) not in meus] + novas
            except (ValueError, KeyError, OSError):
                pass
        r = rel["rodadas"]
        rel["resumo"] = {"ok": not quebrados and all(x["ok"] for x in r), "cenarios": len(r), "falharam": sum(not x["ok"] for x in r), "passos": sum(len(x["passos"]) for x in r),
                         "falhas": sum(len(p["falhas"]) for x in r for p in x["passos"]), "avisos": sum(len(p["avisos"]) for x in r for p in x["passos"]), "minutos": round(sum(x["ms"] for x in r) / 60000, 1)}
        tmp = destino + f".{os.getpid()}.tmp"
        with open(tmp, "w", encoding="utf8") as fh:
            json.dump(rel, fh, ensure_ascii=False, indent=1)
        os.replace(tmp, destino)

    novas = []
    _vaga = vaga()      # espera a vez; a vaga se solta sozinha quando o processo termina
    try:
        with sync_playwright() as pw:
            for modo in modos:
                run = Run(a, modo)
                run.dir, run.base = pasta, f"http://127.0.0.1:{srv.server_port}/"
                run.browser = pw.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True, args=CHROME)
                if a.autoteste:
                    return autoteste(run)
                feitos = set()
                for size in sizes:
                    pagina = Jogo(run, size, "") if a.encadear else None
                    for nome in nomes:
                        if nome in ("dobra", "site"):       # um muda de tamanho sozinho, o outro não depende dele: basta uma vez por modo
                            if nome in feitos:
                                continue
                            feitos.add(nome)
                        print(f"\n{nome} {size} {modo}  (carga {os.getloadavg()[0]:.1f})", flush=True)
                        r = jogar(run, nome, size, pagina)
                        r["versao"] = versao
                        rel["rodadas"] = [x for x in rel["rodadas"] if (x["cenario"], x["tamanho"], x["modo"]) != (nome, size, modo)] + [r]
                        novas.append(r)
                        grava()
                        for p in r["passos"]:
                            if p["falhas"]:
                                print(f"    x {p['nome']}")
                                for f in p["falhas"][:6]:
                                    print(f"        {f['tipo']}: {f['texto'][:260]}")
                        for n in r["notas"][:14]:
                            print("    . " + n[:220])
                        print(f"  {'ok' if r['ok'] else 'FALHOU'} em {r['ms'] / 1000:.0f} s, {len(r['passos'])} passos, {sum(len(p['avisos']) for p in r['passos'])} avisos", flush=True)
                        if not run.browser.is_connected():
                            run.browser = pw.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True, args=CHROME)
                run.browser.close()
    finally:
        srv.shutdown()
        if not a.vivo:
            shutil.rmtree(pasta, ignore_errors=True)
    if novas:
        grava()
    ruins = [r for r in novas if not r["ok"]]
    print(f"\n{len(novas) - len(ruins)} de {len(novas)} passaram. Relatório: out/e2e/relatorio.json (versão {versao})")
    for r in ruins:
        print(f"  FALHOU {r['cenario']} {r['tamanho']} {r['modo']}: " + ", ".join(p["nome"] for p in r["passos"] if not p["ok"])[:200])
    return 1 if ruins or quebrados else 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except KeyboardInterrupt:
        sys.exit(130)
