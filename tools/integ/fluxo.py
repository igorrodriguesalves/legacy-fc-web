#!/usr/bin/env python3
"""Fluxo real do jogo (index.html com a cena 3D) para a frente INTEGRAÇÃO.

  python3 tools/integ/fluxo.py --w 416 --h 537 --ate fim            # serve a raiz do repositório onde este arquivo está
  python3 tools/integ/fluxo.py --root /outra/copia --w 932 --h 640 --ate abas
  --estado arquivo.json   pacote de js/save.js (v, savedAt, json) plantado no localStorage; entra por Continuar
  --ate titulo|clube|abas|jogo|intervalo|fim
  --base http://...       usa um servidor já no ar em vez de servir --root (para testar dist/)
Imprime CONSOLE/PAGEERROR/REQFAILED/HTTP e termina com 1 se houve erro.
"""
import argparse, json, mimetypes, os, re, sys, threading, time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import Error as PWError, sync_playwright

ap = argparse.ArgumentParser()
ap.add_argument("--root", default=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
ap.add_argument("--w", type=int, default=416)
ap.add_argument("--h", type=int, default=537)
ap.add_argument("--scale", type=float, default=1.5)
ap.add_argument("--out", default="")
ap.add_argument("--ate", default="fim")
ap.add_argument("--estado", default="")
ap.add_argument("--base", default="")
ap.add_argument("--ritmo", type=int, default=4)
ap.add_argument("--limite", type=int, default=1500, help="segundos para a partida inteira")
ap.add_argument("--tutorial", default="pular", help="pular (Já sei jogar) ou seguir (acompanha o Seu Nivaldo passo a passo)")
ap.add_argument("--obra", default="", help="abre a ficha desta obra na aba Clube (ex.: stadium) e fotografa; com 'Ver de perto'")
ap.add_argument("--construir", action="store_true", help="na ficha da obra, toca no botão de construir e fotografa")
ap.add_argument("--memoria", action="store_true", help="depois da rodada: página do caderno do pai (se vier) e a folha Memória abrindo e fechando")
ap.add_argument("--dispensa", action="store_true", help="abre o contrato de quem chegou sem clube (player.freeAgent) e fotografa ficha, pergunta do auxiliar e confirmação, sem confirmar")
ap.add_argument("--solo", action="store_true", help="na partida, liga o 'só o jogo' aos 8 minutos e confere que intervalo e apito final trazem o painel de volta")
ap.add_argument("--simular", action="store_true", help="depois da rodada jogada, mede quanto leva o botão Simular até o relatório")
ap.add_argument("--forte", action="store_true", help="antes da partida, sobe a força do elenco (só para o teste ver uma vitória)")
ap.add_argument("--nivel", type=int, default=-1, help="antes da partida, põe o estádio neste nível (só para o teste jogar em casa nele)")
ap.add_argument("--sem-abas", dest="sem_abas", action="store_true", help="pula o passeio pelas abas e Ajustes")
ap.add_argument("--ceu", default="", help="hora da maquete do clube: manha, tarde ou noite (a preferência de Ajustes → Tela); vazio = relógio do aparelho")
ap.add_argument("--query", default="", help="parâmetros do endereço, ex.: cena=0 (só a interface, sem a cena 3D)")
ap.add_argument("--mede-simular", dest="mede", action="store_true", help="antes de sair (em --ate abas), mede dentro da página o tempo do toque em Simular até o relatório")
ap.add_argument("--confusao", default="", help="força briga no jogo e confusão no apito final deste tamanho: small, mid, big ou all (constantes de js/sim/fight-data.js, só na página do teste)")
ap.add_argument("--nomods", action="store_true", help="página sem tools/ (dist): não instala o gancho de estado")
a = ap.parse_args()

ROOT = a.root
NODE = os.path.join(ROOT, "tools", "node_modules")      # cópias locais das bibliotecas (numa candidata, um atalho para as da pasta de trabalho)
sys.path.insert(0, os.path.join(ROOT, "tools"))
from fila import chrome, vaga  # noqa: E402

OUT = a.out or os.path.join(ROOT, "out", "integracao", f"{a.w}x{a.h}")
os.makedirs(OUT, exist_ok=True)
CDN = re.compile(r"^https://cdn\.jsdelivr\.net/npm/(@?[^@/]+(?:/[^@/]+)?)@[^/]+/(.+)$")
KEY = "legacyfc.save.v1"
QUIET = re.compile(r"GL Driver Message|GPU stall|swiftshader|software WebGL|GroupMarkerNotSet|Automatic fallback to software", re.I)
PATIENT = """(() => { const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => st(f, ms === 12000 ? 200000 : ms, ...a); })()"""
SEED = """(() => { if (sessionStorage.getItem('integ-seed')) return; sessionStorage.setItem('integ-seed', '1'); localStorage.setItem(%s, %s); })()"""
HOOK = r"""async () => {
  const at = (p) => import(new URL(p, location.href).href);
  const E = window.__e2e = { ctx: null, last: null, screen: null };
  const [{ save }, sim] = await Promise.all([at('js/save.js'), at('js/sim/index.js')]);
  E.sim = sim;
  const write = save.write;
  save.write = function (s) { E.last = s; return write.call(save, s); };
  for (const id of ['club', 'squad', 'match', 'league', 'market']) {
    const screen = (await at(`js/ui/screens/${id}.js`)).default, mount = screen.mount;
    screen.mount = function (root, ctx) { E.ctx = ctx; E.screen = id; return mount.call(screen, root, ctx); };
  }
  E.state = () => (E.ctx ? E.ctx.state : E.last);
}"""
LIVE = r"""() => { const q = (x) => document.querySelector(x), s = window.__e2e && window.__e2e.state && window.__e2e.state(), m = s && s.match;
  const sheet = [...document.querySelectorAll('.sheet-layer:not(.is-closing) .sheet')].pop();
  return { relogio: q('.board__clock strong')?.textContent || null, placar: [...document.querySelectorAll('.board .score b')].map((b) => b.textContent),
    lances: document.querySelectorAll('.feed .ev').length, gols: document.querySelectorAll('.feed .ev--goal').length, legenda: q('.board__cap')?.textContent || '',
    folha: sheet ? sheet.querySelector('.sheet__title')?.textContent || '?' : null, fim: !!q('[data-act="close"]'), intervalo: !!q('[data-act="second"]'),
    corte: q('.cine:not(.is-out)')?.getAttribute('aria-label') || null, eventos: m ? m.events.length : -1, minuto: m ? m.minute : -1, vivo: !!q('.board'),
    placarSim: m ? m.score : null, nivel: m ? m.venueLevel : null, casa: m ? m.isHome : null }; }"""
WHY = r"""(sel) => { let all; try { all = [...document.querySelectorAll(sel)]; } catch { return 'seletor inválido'; }
  if (!all.length) return 'não existe na tela';
  const vis = all.filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }));
  if (!vis.length) return 'existe, mas está escondido';
  const el = vis[0]; if (el.disabled) return 'está desabilitado';
  const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return `está fora da janela (${Math.round(x)},${Math.round(y)} em ${innerWidth}×${innerHeight})`;
  const h = document.elementFromPoint(x, y); if (h && !el.contains(h)) return `está coberto por <${h.tagName.toLowerCase()} class="${h.getAttribute('class') || ''}" id="${h.id}">`;
  return 'visível, mas o toque não completou'; }"""

errors, notes = [], []
T0 = time.time()


def say(*x):
    print(f"[{time.time() - T0:6.0f}s]", *x, flush=True)


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *x):
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def main():
    base = a.base
    srv = None
    if not base:
        srv = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=ROOT))
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        base = f"http://127.0.0.1:{srv.server_port}/"

    def cdn(route):
        m = CDN.match(route.request.url)
        f = os.path.join(NODE, m.group(1), m.group(2)) if m else ""
        if os.path.isfile(f):
            ct = "application/javascript" if f.endswith((".js", ".mjs")) else mimetypes.guess_type(f)[0]
            return route.fulfill(path=f, content_type=ct, headers={"access-control-allow-origin": "*"})
        say("REQBLOCKED", route.request.url)
        errors.append("endereço externo: " + route.request.url)
        route.abort()

    n = [0]

    def shot(page, name):
        n[0] += 1
        f = os.path.join(OUT, f"{n[0]:02d}-{name}.png")
        try:
            page.screenshot(path=f, timeout=120000)
            say("SHOT", f)
        except PWError as e:
            say("SHOTFAILED", name, str(e)[:200])

    _vaga = vaga()
    with sync_playwright() as pw:
        br = pw.chromium.launch(executable_path=chrome(), headless=True,
                                args=["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--enable-webgl",
                                      "--autoplay-policy=no-user-gesture-required", "--mute-audio"])
        mobile = a.w < 1200
        ctx = br.new_context(viewport={"width": a.w, "height": a.h}, device_scale_factor=a.scale, is_mobile=mobile, has_touch=mobile, locale="pt-BR")
        ctx.add_init_script(PATIENT)
        if a.estado:
            ctx.add_init_script(SEED % (json.dumps(KEY), json.dumps(open(a.estado).read())))
        if a.ceu:
            ctx.add_init_script("try { localStorage.setItem('legacyfc.ceu.v1', JSON.stringify({ mode: %s })); } catch {}" % json.dumps(a.ceu))
        page = ctx.new_page()
        page.set_default_timeout(30000)
        ctx.route(re.compile(r"^https?://(?!127\.0\.0\.1|localhost)"), cdn)

        def on_console(m):
            if m.type in ("error", "warning") and not QUIET.search(m.text):
                say("CONSOLE", m.type, m.text[:600])
                if m.type == "error":
                    errors.append("console: " + m.text[:300])
            elif m.type == "info" and re.search(r"Sem cena 3D|Consulta .* falhou|indisponível|Save ilegível|não abre", m.text):
                say("CONSOLE info", m.text[:400]); errors.append("info: " + m.text[:300])
        page.on("console", on_console)
        page.on("pageerror", lambda e: (say("PAGEERROR", str(e)[:400], (getattr(e, "stack", "") or "")[:900]), errors.append("pageerror: " + str(e)[:300])))
        page.on("requestfailed", lambda r: "ERR_ABORTED" not in (r.failure or "") and (say("REQFAILED", r.url, r.failure), errors.append("reqfailed: " + r.url)))
        page.on("response", lambda r: r.status >= 400 and "favicon.ico" not in r.url and (say("HTTP", r.status, r.url), errors.append(f"http {r.status}: {r.url}")))

        js = page.evaluate

        def has(sel):
            return page.locator(sel).locator("visible=true").count() > 0

        def dilema():
            aviso = '.sheet-layer--alert:not(.is-closing) .sheet__actions .btn:not([disabled])'      # o auxiliar avisa antes da escolha cara: segue mesmo assim
            if has(aviso) and has("#event-option-0"):
                page.locator(aviso).locator("visible=true").first.click(timeout=5000); page.wait_for_timeout(900)
                if has('.sheet__actions .btn:has-text("Continuar")'):
                    page.locator('.sheet__actions .btn:has-text("Continuar")').locator("visible=true").last.click(); page.wait_for_timeout(600)
                return True
            if not has("#event-option-0"):
                return False
            t = js("() => [...document.querySelectorAll('.sheet-layer:not(.is-closing) .sheet')].pop()?.querySelector('.sheet__title')?.textContent")
            shot(page, "dilema")
            try:
                clicar(page.locator("#event-option-0"), 15000)
            except PWError:
                page.locator('[id^="event-option-"]:not([disabled])').first.click(timeout=5000)
            page.wait_for_timeout(900)
            if has('.sheet__actions .btn:has-text("Continuar")'):
                page.locator('.sheet__actions .btn:has-text("Continuar")').locator("visible=true").last.click()
                page.wait_for_timeout(600)
            notes.append(f"dilema respondido: {t}")
            return True

        def clicar(loc, ms):
            """Numa máquina cheia o toque pode estourar o tempo depois de entrar: aí vale como feito."""
            js("() => { window.__toque = false; }")      # a marca do toque anterior não pode valer por este
            try:
                loc.evaluate("(el) => { window.__toque = false; el.addEventListener('click', () => { window.__toque = true; }, { capture: true, once: true }); }", timeout=ms)
                (loc.tap if mobile else loc.click)(timeout=ms)      # no celular, toque de dedo: sem as dicas do mouse
            except PWError:
                if not js("() => window.__toque === true"):
                    raise
                js("() => { window.__toque = false; }")

        def tap(sel, que=None, limite=60, must=True):
            fim = time.time() + limite
            while True:
                try:
                    clicar(page.locator(sel).locator("visible=true").first, 15000)
                    return True
                except PWError:
                    pass
                if dilema():
                    continue
                if has(".cine:not(.is-out)"):
                    try:
                        page.locator(".cine:not(.is-out)").first.click(timeout=1500)
                    except PWError:
                        pass
                    continue
                if time.time() > fim:
                    why = js(WHY, sel)
                    say("TAPFAILED", que or sel, "→", why)
                    if must:
                        errors.append(f"toque falhou: {que or sel}: {why}")
                        shot(page, "falha-toque")
                    return False

        def wait(fn, limite, que, arg=None):
            try:
                page.wait_for_function(fn, arg=arg, timeout=limite * 1000)
                return True
            except PWError:
                say("WAITFAILED", que)
                errors.append("espera falhou: " + que)
                shot(page, "falha-espera")
                return False

        def fechar_folhas():
            for _ in range(5):
                if dilema():
                    continue
                if not js("() => document.querySelectorAll('.sheet-layer:not(.is-closing)').length"):
                    return
                sel = '.sheet-layer:not(.is-closing) .sheet__head [aria-label="Fechar"]'
                if has(sel):
                    page.locator(sel).locator("visible=true").last.click()
                else:
                    page.keyboard.press("Escape")
                page.wait_for_timeout(500)

        def fim(code=None):
            shot(page, "final")
            st = js("() => { const s = window.__e2e && window.__e2e.state && window.__e2e.state(); return s ? { rodada: s.season.round, divisao: s.season.division, caixa: s.club.money, estadio: s.buildings.stadium.level, partida: !!s.match, semCena: document.documentElement.classList.contains('no-scene') } : null; }") if not a.nomods else None
            say("ESTADO", json.dumps(st, ensure_ascii=False))
            if a.base:
                try:
                    sw = js("""async () => { if (!('serviceWorker' in navigator)) return { sw: false }; const reg = await navigator.serviceWorker.getRegistration(); const keys = await caches.keys(); const n = {}; for (const k of keys) n[k] = (await (await caches.open(k)).keys()).length;
                      return { sw: !!reg, ativo: !!(reg && reg.active), escopo: reg && reg.scope, caches: n, manifesto: document.querySelector('link[rel="manifest"]')?.href || null, controlada: !!navigator.serviceWorker.controller }; }""")
                    say("SW", json.dumps(sw, ensure_ascii=False))
                except PWError as e:
                    say("SW falhou", str(e)[:200])
            br.close()
            if srv:
                srv.shutdown()
            for x in notes:
                say("NOTA", x)
            say("ERROS", len(errors))
            for e in errors:
                say("  -", e)
            sys.exit(1 if errors else 0)

        # ---------- título ----------
        page.goto(base + ("index.html" if not a.base else "") + ("?" + a.query if a.query else ""))
        if not wait("() => document.querySelector('#btn-new')", 90, "a tela de título não apareceu"):
            fim()
        if not a.nomods:
            js(HOOK)
        page.wait_for_timeout(2500)
        shot(page, "titulo")
        if a.ate == "titulo":
            fim()

        # ---------- jogo novo ou continuar ----------
        if a.estado:
            tap("#btn-continue", "Continuar")
        else:
            tap("#btn-new", "Novo jogo")
            page.wait_for_timeout(1200)
            shot(page, "carta")
            tap("#btn-letter-next", "seguir da carta")
            page.wait_for_timeout(900)
            page.locator("#club-name").fill("Ribeirão das Antas", timeout=60000)
            page.wait_for_timeout(500)
            shot(page, "fundar")
            tap("#btn-found", "Fundar o clube")
        ok = wait("() => document.querySelector('.shell:not([hidden]) .panel__root > *')", 240, "o jogo não abriu depois do título")
        if not ok:
            fim()
        say("no clube; sem cena:", js("() => document.documentElement.classList.contains('no-scene')"))
        if js("() => document.documentElement.classList.contains('no-scene')") and "cena=0" not in a.query:
            errors.append("a cena 3D não carregou (no-scene)")
        page.wait_for_timeout(7000)
        shot(page, "clube-chegada")

        def tutor_passo():
            """Um passo do tutorial: devolve o título do cartão, ou None se não há cartão na tela."""
            return js("() => { const c = document.querySelector('.tt-layer:not(.is-away) .tt-card'); return c && c.checkVisibility() ? (c.querySelector('#tt-title')?.textContent || '?') + ' | ' + (c.querySelector('.tt-card__w')?.textContent || '') : null; }")

        def tutor_seguir(maximo, prefixo):
            ultimo, repetido = None, 0
            for i in range(maximo):
                t = tutor_passo()
                if not t:
                    page.wait_for_timeout(1500)
                    t = tutor_passo()
                    if not t:
                        return
                repetido = repetido + 1 if t == ultimo else 0
                ultimo = t
                if repetido == 0:
                    page.wait_for_timeout(900)
                    shot(page, f"{prefixo}-{i:02d}")
                    cob = js("""() => { const c = document.querySelector('.tt-layer:not(.is-away) .tt-card'), r = c.getBoundingClientRect(), ring = document.querySelector('.tt-ring'), q = ring && ring.checkVisibility() ? ring.getBoundingClientRect() : null;
                      const fora = r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1;
                      const sobre = q && q.width > 2 && !(q.right <= r.left || q.left >= r.right || q.bottom <= r.top || q.top >= r.bottom);
                      return { fora, sobre: !!sobre, cartao: [r.left, r.top, r.right, r.bottom].map(Math.round), anel: q ? [q.left, q.top, q.right, q.bottom].map(Math.round) : null }; }""")
                    say("TUTOR", t, json.dumps(cob))
                    if cob["fora"]:
                        errors.append(f"tutorial: cartão fora da janela no passo '{t}' {cob['cartao']}")
                    if cob["sobre"]:
                        notes.append(f"tutorial: cartão por cima do alvo no passo '{t}' cartão {cob['cartao']} anel {cob['anel']}")
                if repetido > 6:
                    notes.append(f"tutorial: passo '{t}' não andou; pulei")
                    if not tap('[data-act="tour-skip"]', "Pular", limite=8, must=False):
                        tap('[data-act="tour-pause"]', "Parar o tutorial", limite=8, must=False)
                        return
                    continue
                for sel in ('[data-act="tour-ok"]', '[data-act="tour-show"]', '[data-act="tour-skip"]'):
                    if has(sel):
                        tap(sel, sel, limite=20, must=False)
                        break
                else:
                    page.wait_for_timeout(1200)
                page.wait_for_timeout(1300)
                if js("() => !!document.querySelector('.board')"):
                    return

        if tutor_passo():
            if a.tutorial == "seguir":
                tutor_seguir(40, "tutor")
            else:
                tap('[data-act="tour-out"]', "Já sei jogar")
                page.wait_for_timeout(1500)
                shot(page, "clube-sem-tutorial")
        else:
            notes.append("o tutorial não abriu na chegada")
        if a.ate == "clube":
            fim()

        em_jogo = js("() => !!document.querySelector('.board')")
        # ---------- abas ----------
        for aba in ([] if em_jogo or a.sem_abas else ("squad", "match", "league", "market", "club")):
            fechar_folhas()
            if tap("#tab-" + aba, "aba " + aba):
                wait("(id) => document.querySelector('#tab-' + id)?.getAttribute('aria-current') === 'page' && document.querySelector('.panel__root > *')", 20, f"a aba {aba} não abriu", aba)
                page.wait_for_timeout(1800)
                shot(page, "aba-" + aba)
        # Ajustes e uma obra
        fechar_folhas()
        if not em_jogo and not a.sem_abas and tap("#hud-settings", "Ajustes", must=False):
            page.wait_for_timeout(1200); shot(page, "ajustes"); fechar_folhas()
        if a.dispensa and not em_jogo:
            fechar_folhas()
            alvo = js("() => { const s = __e2e.state(), p = s.squad.find((x) => x.freeAgent); return p ? { id: p.id, nick: p.nick, valor: p.value, venda: __e2e.sim.sellPrice(s, p.id), texto: __e2e.sim.contractInfo(s, p.id)?.text } : null; }")
            say("DISPENSA alvo:", json.dumps(alvo, ensure_ascii=False))
            if not alvo:
                errors.append("o estado não tem jogador que chegou sem clube")
            else:
                js("async (id) => { const { goTo } = await import(new URL('js/ui/screens/guide.js', location.href).href); await goTo(__e2e.ctx, `player:${id}:contrato`); }", alvo["id"])
                page.wait_for_timeout(1800)
                shot(page, "dispensa-ficha")
                js("() => { const s = [...document.querySelectorAll('.sheet-layer:not(.is-closing) .sheet__body')].pop(); if (s) s.scrollTop = s.scrollHeight; }")
                page.wait_for_timeout(500)
                shot(page, "dispensa-ficha-fim")
                ficha = js("() => { const s = [...document.querySelectorAll('.sheet-layer:not(.is-closing) .sheet')].pop(); return s ? { botoes: [...s.querySelectorAll('.sheet__actions .btn')].map((b) => b.innerText.trim()), semValor: !!s.querySelector('#no-resale'), texto: s.innerText.replace(/\\s+/g, ' ').slice(-420) } : null; }")
                say("DISPENSA ficha:", json.dumps(ficha, ensure_ascii=False))
                if not ficha or ficha["botoes"] != ["Dispensar"] or not ficha["semValor"]:
                    errors.append(f"ficha de quem chegou sem clube: esperava o botão Dispensar e 'Sem valor de revenda'; veio {ficha}")
                tap('.sheet-layer:not(.is-closing) .sheet__actions .btn', "Dispensar")
                page.wait_for_timeout(1600)
                shot(page, "dispensa-pergunta")
                txt = js("() => { const s = [...document.querySelectorAll('.sheet-layer:not(.is-closing) .sheet')].pop(); return s ? s.innerText.replace(/\\s+/g, ' ').slice(0, 600) : null; }")
                say("DISPENSA pergunta:", json.dumps(txt, ensure_ascii=False))
                if txt and "Vender" in txt:
                    errors.append("a pergunta da dispensa ainda fala em Vender: " + txt[:200])
                # se a pergunta foi a do auxiliar, seguir para a confirmação final sem confirmar a dispensa
                if has('.sheet-layer:not(.is-closing) .btn:has-text("Dispensar mesmo assim")'):
                    tap('.sheet-layer:not(.is-closing) .btn:has-text("Dispensar mesmo assim")', "Dispensar mesmo assim", must=False)
                    page.wait_for_timeout(1400); shot(page, "dispensa-confirmacao")
                page.keyboard.press("Escape"); page.wait_for_timeout(600)
                fechar_folhas()
                r = js("() => { const s = __e2e.state(); return s.squad.some((x) => x.freeAgent); }")
                say("DISPENSA ainda no elenco (não confirmei):", r)
        if a.obra and not em_jogo:
            fechar_folhas()
            tap("#tab-club", "aba Clube")
            page.wait_for_timeout(1500)
            info = js("(id) => { const s = __e2e.state(), i = __e2e.sim.buildingInfo(s, id); return { nivel: i.level, max: i.maxLevel, prox: i.next && { level: i.next.level, nome: i.next.levelName, custo: i.next.cost, semanas: i.next.weeks, efeito: i.next.effectText }, pode: i.canUpgrade, capacidade: __e2e.sim.stadiumCapacity(s), divisao: s.season.division, caixa: s.club.money }; }", a.obra)
            say("OBRA", json.dumps(info, ensure_ascii=False))
            js("(id) => document.querySelector('#work-' + id)?.scrollIntoView({ block: 'center' })", a.obra)
            page.wait_for_timeout(900)
            shot(page, "obras-lista")
            if tap("#work-" + a.obra, "obra " + a.obra):
                page.wait_for_timeout(1600)
                shot(page, "obra-ficha")
                say("FICHA", json.dumps(js("() => { const s = [...document.querySelectorAll('.sheet-layer:not(.is-closing) .sheet')].pop(); return s ? s.innerText.replace(/\\s+/g, ' ').slice(0, 900) : null; }"), ensure_ascii=False))
                js("() => { const s = [...document.querySelectorAll('.sheet-layer:not(.is-closing) .sheet__body')].pop(); if (s) s.scrollTop = s.scrollHeight; }")
                page.wait_for_timeout(500)
                shot(page, "obra-ficha-fim")
                if a.construir:
                    antes = js("() => __e2e.state().club.money")
                    botoes = js("() => [...document.querySelectorAll('.sheet-layer:not(.is-closing) .sheet__actions .btn')].map((b) => b.innerText.trim() + (b.disabled ? ' (travado)' : ''))")
                    say("BOTOES", json.dumps(botoes, ensure_ascii=False))
                    try:
                        clicar(page.locator('.sheet-layer:not(.is-closing) .sheet__actions .btn--primary').locator("visible=true").last, 15000)
                        page.wait_for_timeout(1500)
                        shot(page, "obra-depois-de-construir")
                        for _ in range(2):      # confirmação, se houver
                            alerta = page.locator('.sheet-layer--alert:not(.is-closing) .btn--primary').locator("visible=true")
                            if alerta.count():
                                shot(page, "obra-confirmacao")
                                clicar(alerta.last, 15000)
                                page.wait_for_timeout(1500)
                        depois = js("() => { const s = __e2e.state(); return { caixa: s.club.money, obra: s.buildings.stadium }; }")
                        say("CONSTRUIR", antes, "→", json.dumps(depois, ensure_ascii=False))
                        shot(page, "obra-em-andamento")
                    except PWError as e:
                        say("construir falhou", str(e)[:200]); errors.append("não deu para tocar em construir")
                elif has("#see-close"):
                    tap("#see-close", "Ver de perto")
                    page.wait_for_timeout(6000)
                    shot(page, "obra-de-perto")
                    tap("#watch-back", "Voltar", must=False)
                    page.wait_for_timeout(2500)
                fechar_folhas()
        if a.mede and not em_jogo:
            MEDE = r"""async () => {
  const b = document.querySelector('[data-act="sim"]');
  if (!b || b.disabled) return { erro: 'sem botão Simular livre' };
  const E = window.__e2e, s = E.state(), st = E.sim.matchStakes ? E.sim.matchStakes(s) : null, sky = E.sim.clubSky ? E.sim.clubSky(s) : null;
  const nap = (n) => new Promise((r) => setTimeout(r, n));
  const fr = []; await new Promise((done) => { let n = 0, last = 0; const f = (t) => { if (last) fr.push(t - last); last = t; if (++n > 8) done(); else requestAnimationFrame(f); }; requestAnimationFrame(f); });
  const longs = []; let po = null; try { po = new PerformanceObserver((l) => { for (const e of l.getEntries()) longs.push([e.startTime, e.duration]); }); po.observe({ entryTypes: ['longtask'] }); } catch {}
  let frames = 0, on = true; const raf = () => { frames++; if (on) requestAnimationFrame(raf); }; requestAnimationFrame(raf);
  const t0 = performance.now(); b.click();
  while (!document.querySelector('[data-act="continue"]')) {
    if (performance.now() - t0 > 90000) { on = false; return { erro: 'o relatório não abriu em 90 s', folhas: [...document.querySelectorAll('.sheet-layer:not(.is-closing) .sheet__title')].map((x) => x.textContent) }; }
    await nap(5);
  }
  const t1 = performance.now(); on = false; await nap(80); if (po) po.disconnect();
  const mine = longs.filter(([a]) => a >= t0 - 5 && a <= t1);
  return { ms: Math.round(t1 - t0), quadros: frames, quadroAntesMs: Math.round(fr.reduce((a, c) => a + c, 0) / (fr.length || 1)), tarefasLongas: mine.length, somaLongasMs: Math.round(mine.reduce((a, [, d]) => a + d, 0)), maiorLongaMs: Math.round(Math.max(0, ...mine.map(([, d]) => d))),
    classico: !!(st && (st.derby || st.decisive)), maquete: sky ? { tempo: sky.weather && sky.weather.kind, jogo: sky.kickoff && sky.kickoff.label } : null, horaDoAparelho: new Date().getHours(), ceu: localStorage.getItem('legacyfc.ceu.v1'), semCena: document.documentElement.classList.contains('no-scene') };
}"""
            LIVRE = "() => { const b = document.querySelector('[data-act=\"sim\"]'); return !!b && !b.disabled; }"
            fechar_folhas()
            tap("#tab-match", "aba Jogo"); page.wait_for_timeout(1500)
            for _ in range(3):
                if not dilema():
                    break
            if js("() => __e2e.sim.lineupIssues(__e2e.state()).length"):
                js("() => { __e2e.sim.autoLineup(__e2e.state()); __e2e.ctx.commit(); }"); page.wait_for_timeout(800)
            for k in range(2):      # duas rodadas seguidas: a primeira pode ser clássico (rufo inteiro)
                if not wait(LIVRE, 60, "o botão Simular não ficou livre na aba Jogo"):      # com a cena por software a troca de aba demora
                    break
                page.wait_for_timeout(1500)      # a cena assenta antes da medida
                try:
                    r = js(MEDE)
                except PWError as e:
                    r = {"erro": str(e)[:200]}
                say(f"SIMULAR (medido na página) rodada {k + 1}:", json.dumps(r, ensure_ascii=False))
                if "erro" in r:
                    errors.append("medida do Simular: " + r["erro"]); shot(page, "simular-falhou"); break
                page.wait_for_timeout(500)
                shot(page, f"simulada-{k + 1}")
                tap('[data-act="continue"]', "Continuar"); page.wait_for_timeout(1800)
                for _ in range(4):
                    if not dilema():
                        break
                fechar_folhas()
                if has('[data-act="page-later"]'):
                    tap('[data-act="page-later"]', "Depois", must=False)
                tap("#tab-match", "aba Jogo", must=False); page.wait_for_timeout(1200)
                if js("() => __e2e.sim.lineupIssues(__e2e.state()).length"):
                    js("() => { __e2e.sim.autoLineup(__e2e.state()); __e2e.ctx.commit(); }"); page.wait_for_timeout(800)
        if a.ate == "abas":
            fim()

        # ---------- partida ----------
        if not em_jogo:
            fechar_folhas()
            tap("#tab-match", "aba Jogo")
            page.wait_for_timeout(1000)
            if not a.nomods and js("() => __e2e.sim.lineupIssues(__e2e.state()).length"):
                js("() => { __e2e.sim.autoLineup(__e2e.state()); __e2e.ctx.commit(); }")
                page.wait_for_timeout(600)
            if a.nivel >= 0:
                js("(n) => { const s = __e2e.state(); s.buildings.stadium = { ...s.buildings.stadium, level: n, buildWeeksLeft: 0 }; const t = __e2e.sim.playerTeam(s); if ('stadiumLevel' in t) t.stadiumLevel = n; __e2e.ctx.commit(); }", a.nivel)
                page.wait_for_timeout(6000)
                tap("#tab-club", "aba Clube", must=False); page.wait_for_timeout(5000)
                shot(page, f"clube-nivel{a.nivel}")
                tap("#tab-match", "aba Jogo"); page.wait_for_timeout(1200)
            if a.forte:
                js("() => { const s = __e2e.state(); for (const p of s.squad) { p.ovr = Math.max(p.ovr, 64); p.pot = Math.max(p.pot, p.ovr); p.energy = 95; } __e2e.sim.autoLineup(s); __e2e.ctx.commit(); }")
                page.wait_for_timeout(700)
            if a.confusao:
                js("""async (tam) => { const m = await import(new URL('js/sim/fight-data.js', location.href).href); m.FIGHT.base = 30; m.FIGHT.cap = 1; m.STORM.base = 1000; m.STORM.cap = 1;
                  for (const k of Object.keys(m.STORM.sizes)) m.STORM.sizes[k][0] = k === tam ? 1 : 0; }""", a.confusao)
            shot(page, "pre-jogo")
            if not tap('[data-act="play"], [data-act="resume"]', "Jogar ou voltar para o jogo"):
                fim()
        if not wait("() => document.querySelector('.board') && document.querySelector('.livebar')", 60, "a partida não abriu"):
            fim()
        say("partida aberta", json.dumps(js(LIVE), ensure_ascii=False))
        page.wait_for_timeout(5000)
        shot(page, "partida-entrada")
        page.wait_for_timeout(9000)
        shot(page, "partida-1x")
        if a.tutorial == "seguir" and tutor_passo():
            tutor_seguir(14, "tutor-jogo")
            if tutor_passo():
                tap('[data-act="tour-pause"]', "Parar o tutorial", limite=10, must=False)
            js("""() => { const b = document.querySelector('.livebar [data-act="pause"]'); if (b && b.getAttribute('aria-label') === 'Continuar') b.click(); }""")
        if a.ate == "jogo":
            fim()
        tap(f'[data-speed="{a.ritmo}"]', f"ritmo {a.ritmo}×", must=False)

        viu = {"corte": 0, "gol": 0, "meio": 0, "t2": 0}
        vistos = set()
        BOLA = "() => { const b = __e2e.ctx?.scene?.match?.ballMesh; if (!b || !b.mesh) return null; const q = b.mesh.quaternion; return { held: !!b.held, q: [q.x, q.y, q.z, q.w].map((v) => +v.toFixed(4)) }; }"
        SOLO = "() => { const f = document.querySelector('[data-solo]'), bar = document.querySelector('.solobar'), pn = document.querySelector('.panel'); return { solo: f ? f.dataset.solo : null, barra: !!bar && bar.checkVisibility(), painel: pn ? pn.dataset.pos : null, livre: __e2e.ctx?.scene?.match?.rig?.free ? (() => { const r = __e2e.ctx.scene.match.rig.free(); return [Math.round(r.w), Math.round(r.h)]; })() : null }; }"
        bola = {"segura": 0, "girou": 0, "antes": None}
        solo = {"ligado": False, "t2": False}
        fim_t = time.time() + a.limite
        sinal, desde = None, time.time()
        while True:
            v = js(LIVE)
            agora = (v["relogio"], v["lances"], v["eventos"], v["corte"], v["folha"], v["legenda"])
            if agora != sinal:
                sinal, desde = agora, time.time()
            mnt = int(re.match(r"(\d+)", v["relogio"]).group(1)) if v["relogio"] and re.match(r"\d+", v["relogio"]) else -1
            if not a.nomods:
                b = js("""() => { const E = __e2e; if (!E.vigia) {      /* quadro a quadro, dentro da página: entre duas leituras de fora a bola pode ter sido solta e pega de novo */
                  E.vigia = { segura: 0, girou: 0 }; let antes = null; const passo = () => { const m = E.ctx?.scene?.match?.ballMesh; if (m && m.held && m.mesh) { const q = m.mesh.quaternion, k = [q.x, q.y, q.z, q.w].map((v) => v.toFixed(5)).join(); E.vigia.segura++; if (antes && antes !== k) E.vigia.girou++; antes = k; } else antes = null; requestAnimationFrame(passo); }; requestAnimationFrame(passo); }
                  return E.vigia; }""")
                bola["segura"], bola["girou"] = b["segura"], b["girou"]
            if v["fim"]:
                break
            if v["corte"]:
                if a.confusao and v["corte"] not in vistos and mnt != 0:      # briga, confusão e apito: três quadros de cada cena
                    vistos.add(v["corte"]); say("CORTE", v["corte"])
                    for q in range(3):
                        page.wait_for_timeout(1400)
                        if not js("() => !!document.querySelector('.cine:not(.is-out)')"):
                            break
                        shot(page, f"cena-{len(vistos)}-{q + 1}")
                elif viu["corte"] < 3:
                    viu["corte"] += 1
                    page.wait_for_timeout(1500)
                    shot(page, f"corte-{viu['corte']}")
                try:
                    page.locator(".cine:not(.is-out)").first.click(timeout=1500)
                except PWError:
                    pass
            elif v["folha"]:
                t = v["folha"]
                if t == "Intervalo":
                    page.wait_for_timeout(1200)
                    if a.solo:
                        say("SOLO no intervalo:", json.dumps(js(SOLO)))
                    if not a.nomods:      # no intervalo a bola fica na mão do árbitro: parada
                        qs = []
                        for _ in range(8):
                            b = js(BOLA); qs.append(b); page.wait_for_timeout(300)
                        seg = [b for b in qs if b and b["held"]]
                        say("BOLA no intervalo:", len(seg), "de", len(qs), "leituras com a bola segura; giros diferentes:", len({tuple(b["q"]) for b in seg}))
                        if len({tuple(b["q"]) for b in seg}) > 1:
                            errors.append("a bola girou na mão durante o intervalo")
                        if not seg:
                            notes.append("no intervalo a bola não estava marcada como segura (held) em nenhuma leitura")
                    shot(page, "intervalo")
                    js("() => { const s = [...document.querySelectorAll('.sheet-layer:not(.is-closing) .sheet__body')].pop(); if (s) s.scrollTop = s.scrollHeight; }")
                    page.wait_for_timeout(400)
                    shot(page, "intervalo-fim-da-folha")
                    if a.ate == "intervalo":
                        fim()
                    try:
                        clicar(page.locator('.sheet-layer:not(.is-closing) .sheet__actions .btn:has-text("Começar o 2º tempo")').locator("visible=true").last, 20000)
                    except PWError as e:
                        say("intervalo: botão não tocou", str(e)[:200]); errors.append("intervalo: Começar o 2º tempo não tocou")
                        shot(page, "falha-intervalo")
                        break
                    page.wait_for_timeout(800)
                elif "machucou" in t:
                    shot(page, "lesao")
                    notes.append("lesão no jogo: " + t)
                    try:
                        page.locator(".sheet .cand[data-player]").locator("visible=true").first.click(timeout=5000)
                        page.wait_for_timeout(500)
                        page.locator('[data-act="swap-ok"]').locator("visible=true").first.click(timeout=5000)
                    except PWError:
                        try:
                            page.locator(".sheet-layer:not(.is-closing) .sheet button:not([disabled])").locator("visible=true").last.click(timeout=4000)
                        except PWError:
                            page.keyboard.press("Escape")
                    page.wait_for_timeout(800)
                else:
                    shot(page, "folha-no-jogo")
                    notes.append("folha durante o jogo: " + t)
                    if not dilema():
                        try:
                            page.locator(".sheet-layer:not(.is-closing) .sheet button:not([disabled])").locator("visible=true").last.click(timeout=4000)
                        except PWError:
                            page.keyboard.press("Escape")
                    page.wait_for_timeout(600)
            elif v["intervalo"]:
                tap('[data-act="second"]', "Começar o 2º tempo", must=False)
            else:
                if a.solo and not solo["ligado"] and mnt >= 8:
                    solo["ligado"] = True
                    antes = js(SOLO)
                    if tap('[data-act="solo"]', "Só o jogo", limite=25):
                        page.wait_for_timeout(2500)
                        depois = js(SOLO)
                        say("SOLO ligado:", json.dumps(antes), "→", json.dumps(depois))
                        shot(page, "solo-ligado")
                        if depois["solo"] != "on" or not depois["barra"]:
                            # a sugestão do auxiliar, o intervalo e o tutorial trazem o painel de volta na hora: não é defeito
                            (notes if js("() => !!document.querySelector('.sheet-layer:not(.is-closing), .advice, [data-act=\"advice-swap\"]')") else errors).append(f"só o jogo não ficou ligado: {depois}")
                        elif tap('[data-act="solo-pause"]', "pausa da barra mínima", limite=8, must=False):
                            page.wait_for_timeout(900); shot(page, "solo-pausado")
                            say("SOLO pausado pela barra:", json.dumps(js("() => document.querySelector('[data-act=\"solo-pause\"]')?.getAttribute('aria-label')")))
                            tap('[data-act="solo-pause"]', "continuar da barra mínima", limite=8, must=False); page.wait_for_timeout(600)
                        js("""() => { const b = document.querySelector('.livebar [data-act="pause"]'); if (b && b.getAttribute('aria-label') === 'Continuar') b.click(); }""")      # nunca deixa o jogo pausado pelo teste
                    sinal, desde = None, time.time()
                    continue      # as leituras de antes do bloco já estão velhas
                elif a.solo and solo["ligado"] and not solo["t2"] and mnt >= 55:
                    solo["t2"] = True
                    say("SOLO no 2º tempo:", json.dumps(js(SOLO)))
                    shot(page, "solo-segundo-tempo")
                if v["gols"] > viu["gol"] and viu["gol"] < 2:
                    viu["gol"] = v["gols"]; shot(page, f"depois-do-gol-{v['gols']}")
                if mnt >= 25 and not viu["meio"]:
                    viu["meio"] = 1; shot(page, "jogo-25min")
                if mnt >= 65 and not viu["t2"]:
                    viu["t2"] = 1; shot(page, "jogo-65min")
            if not v["vivo"]:
                errors.append("o placar da partida sumiu da tela"); shot(page, "falha-sem-placar"); break
            if time.time() - desde > 240:
                errors.append(f"a partida travou aos {v['relogio']} ({json.dumps(v, ensure_ascii=False)})"); shot(page, "falha-travou"); break
            if time.time() > fim_t:
                errors.append(f"a partida não terminou em {a.limite} s; parou aos {v['relogio']}"); shot(page, "falha-limite"); break
            page.wait_for_timeout(250)

        v = js(LIVE)
        say("BOLA na mão:", json.dumps(bola["segura"]), "quadros; girou em", bola["girou"])
        if bola["girou"]:
            errors.append(f"a bola girou na mão em {bola['girou']} de {bola['segura']} quadros")
        if a.solo and v["fim"]:
            fimsolo = js(SOLO); fimsolo["fechar"] = has('[data-act="close"]')
            say("SOLO no apito final:", json.dumps(fimsolo))
            if not fimsolo["fechar"]:
                errors.append(f"com o só o jogo ligado, o apito final não trouxe o botão de fechar a rodada: {fimsolo}")
        say("apito final", json.dumps(v, ensure_ascii=False))
        if a.confusao:
            say("CONFUSAO", json.dumps(js("() => { const m = __e2e.state().match; return { incidentes: m.incidents.filter((i) => String(i.kind).startsWith('fight:')).map((i) => ({ min: i.minute, tipo: i.kind, tam: i.size, n: i.cards.length, texto: i.text })) }; }"), ensure_ascii=False))
        page.wait_for_timeout(2500)
        shot(page, "apito-final")
        if v["fim"]:
            cartao = js("() => [...document.querySelectorAll('.hero .score b')].map((b) => +b.textContent)")
            if v["placarSim"] and cartao and cartao != v["placarSim"]:
                errors.append(f"placar do cartão final {cartao} diferente da simulação {v['placarSim']}")
            say("placar", cartao, v["placarSim"], "gols na lista:", v["gols"])
            tap('[data-act="close"]', "Fechar a rodada")
            if wait("() => document.querySelector('[data-act=\"continue\"]')", 40, "o relatório da rodada não abriu"):
                page.wait_for_timeout(1500)
                shot(page, "relatorio")
                js("() => { const s = document.querySelector('.panel__scroll'); if (s) s.scrollTop = s.scrollHeight; }")
                page.wait_for_timeout(500)
                shot(page, "relatorio-fim")
                tap('[data-act="continue"]', "Continuar")
                page.wait_for_timeout(3000)
                for _ in range(4):
                    if not dilema():
                        break
                shot(page, "depois-da-rodada")
                if a.memoria:
                    titulo = lambda: js("() => [...document.querySelectorAll('.sheet-layer:not(.is-closing) .sheet')].pop()?.querySelector('.sheet__title')?.textContent ?? null")
                    pagina = False
                    for _ in range(14):      # a página espera a tela ficar livre
                        if titulo() == "Caderno do pai":
                            pagina = True; break
                        dilema(); page.wait_for_timeout(700)
                    say("MEMORIA página nova abriu sozinha:", pagina, "| resultado:", json.dumps(js("() => { const s = __e2e.state(), w = s.finance.history[0]; return { vitorias: s.stats.won ?? s.stats.wins ?? null, jogos: s.stats.played }; }")))
                    if pagina:
                        page.wait_for_timeout(1200); shot(page, "caderno-lacrado")
                        for act in ("page-open", "page-keep"):
                            if has(f'[data-act="{act}"]'):
                                tap(f'[data-act="{act}"]', act); page.wait_for_timeout(1500); shot(page, "caderno-" + act)
                        page.wait_for_timeout(800)
                        if titulo() == "Caderno do pai":
                            fechar_folhas()
                    else:
                        notes.append("a página do caderno não abriu sozinha depois da rodada")
                    fechar_folhas()
                    tap("#tab-club", "aba Clube", must=False); page.wait_for_timeout(1500)
                    js("() => document.querySelector('#open-legacy')?.scrollIntoView({ block: 'center' })"); page.wait_for_timeout(700)
                    shot(page, "clube-cartao-memoria")
                    if tap("#open-legacy", "Memória"):
                        page.wait_for_timeout(1800)
                        t = titulo(); say("MEMORIA folha:", t)
                        if t == "Caderno do pai":      # com página por ler, o cartão abre a página
                            shot(page, "memoria-pagina")
                            for act in ("page-open", "page-keep", "page-close"):
                                if has(f'[data-act="{act}"]'):
                                    tap(f'[data-act="{act}"]', act); page.wait_for_timeout(1200)
                            fechar_folhas()
                            tap("#open-legacy", "Memória"); page.wait_for_timeout(1800)
                        shot(page, "memoria")
                        abas = js("() => [...document.querySelectorAll('.sheet-layer:not(.is-closing) button[data-aba]')].map((b) => b.dataset.aba)")
                        say("MEMORIA abas:", abas)
                        for aba in abas:
                            if tap(f'.sheet-layer:not(.is-closing) button[data-aba="{aba}"]', "Memória > " + aba, must=False):
                                page.wait_for_timeout(1300); shot(page, "memoria-" + aba)
                        fechar_folhas()
                        aberta = js("() => document.querySelectorAll('.sheet-layer:not(.is-closing)').length")
                        if aberta:
                            errors.append("a folha Memória não fechou")
                        say("MEMORIA fechou:", not aberta)
                if a.simular:
                    fechar_folhas()
                    tap("#tab-match", "aba Jogo"); page.wait_for_timeout(1200)
                    for _ in range(3):
                        if not dilema():
                            break
                    if js("() => __e2e.sim.lineupIssues(__e2e.state()).length"):
                        js("() => { __e2e.sim.autoLineup(__e2e.state()); __e2e.ctx.commit(); }"); page.wait_for_timeout(600)
                    t0 = time.time()
                    if tap('[data-act="sim"]', "Simular"):
                        ok = wait("() => document.querySelector('[data-act=\"continue\"]')", 60, "o relatório da rodada simulada não abriu")
                        say("SIMULAR até o relatório:", round(time.time() - t0, 1), "s", "(com o toque)")
                        if ok:
                            shot(page, "simulada-relatorio")
                            tap('[data-act="continue"]', "Continuar"); page.wait_for_timeout(2500)
                            for _ in range(3):
                                if not dilema():
                                    break
                fechar_folhas()
                tap("#tab-club", "aba Clube", must=False)
                page.wait_for_timeout(4000)
                shot(page, "clube-depois")
        fim()


if __name__ == "__main__":
    main()
