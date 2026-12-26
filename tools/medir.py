#!/usr/bin/env python3
"""Mede o custo de verdade do jogo num Chrome sem placa de vídeo: tempo de PROCESSADOR da linha principal (não de relógio), que quase
não muda com a máquina cheia. Quadros por segundo daqui não valem; ver docs/DESEMPENHO.md.

  python3 tools/medir.py menus   --estado x.json [--cena] [--voltas 5]     # troca de abas: script, leiaute, pintura e até o primeiro quadro
  python3 tools/medir.py partida --estado x.json [--ritmos 1,4]            # por quadro: script por parte, lixo, chamadas, triângulos, sombra
  python3 tools/medir.py abertura [--estado x.json]                        # título e maquete: arquivos, bytes, processador
  python3 tools/medir.py vazamento --estado x.json --partidas 10           # memória, geometrias, texturas, nós e ouvintes a cada partida
  --raiz /outra/copia   mede outra árvore (antes e depois)      --json saida.json   guarda os números
O estado é um pacote de js/save.js (tools/fixtures/preparar.mjs <tipo> > x.json).
"""
import argparse, json, mimetypes, os, re, statistics, sys, threading, time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, AQUI)
from fila import chrome, vaga  # noqa: E402

ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("oque", choices=["menus", "partida", "abertura", "vazamento", "medidor"])
ap.add_argument("--raiz", default=os.path.dirname(AQUI))
ap.add_argument("--estado", default="")
ap.add_argument("--w", type=int, default=416)
ap.add_argument("--h", type=int, default=537)
ap.add_argument("--escala", type=float, default=1)
ap.add_argument("--cena", action="store_true", help="menus: com a cena 3D ligada (padrão: só a interface)")
ap.add_argument("--voltas", type=int, default=5)
ap.add_argument("--ritmos", default="1,4")
ap.add_argument("--quadros", type=int, default=240)
ap.add_argument("--passos", type=int, default=6, help="partida: quadros de 1/60 s por quadro do navegador")
ap.add_argument("--nivel", type=int, default=-1, help="partida: nível do estádio do clube")
ap.add_argument("--linhas", type=int, default=30)
ap.add_argument("--partidas", type=int, default=10)
ap.add_argument("--consulta", default="")
ap.add_argument("--perfil", action="store_true", help="junta o perfil por função (Profiler do V8)")
ap.add_argument("--json", default="")
ap.add_argument("--print", dest="foto", default="", help="prefixo de prints ao longo do caminho")
a = ap.parse_args()

NODE = os.path.join(a.raiz, "tools", "node_modules")
CDN = re.compile(r"^https://cdn\.jsdelivr\.net/npm/(@?[^@/]+(?:/[^@/]+)?)@[^/]+/(.+)$")
KEY = "legacyfc.save.v1"
SEED = """(() => { if (sessionStorage.getItem('medir')) return; sessionStorage.setItem('medir', '1'); localStorage.setItem(%s, %s);
  localStorage.setItem('legacyfc.ceu.v1', JSON.stringify({ mode: 'tarde' })); })()"""
PATIENT = """(() => { const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => st(f, ms === 12000 ? 200000 : ms, ...a); })()"""
QUIET = re.compile(r"GL Driver Message|GPU stall|swiftshader|software WebGL|GroupMarkerNotSet|Automatic fallback|willReadFrequently", re.I)
T0 = time.time()
say = lambda *x: print(f"[{time.time() - T0:5.0f}s]", *x, flush=True)


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *x): pass
    def end_headers(self):
        self.send_header("Cache-Control", "no-store"); super().end_headers()


# ---------- leitura do rastro ----------
GRUPO = {"Layout": "leiaute", "UpdateLayoutTree": "estilo", "RecalculateStyles": "estilo", "PrePaint": "pintura", "Paint": "pintura", "Layerize": "pintura", "Commit": "pintura", "UpdateLayerTree": "pintura",
         "MinorGC": "lixo", "MajorGC": "lixo", "V8.GCScavenger": "lixo", "V8.GC_MC_INCREMENTAL": "lixo", "FunctionCall": "script", "EvaluateScript": "script", "v8.run": "script", "v8.callFunction": "script", "TimerFire": "script", "FireAnimationFrame": "script",
         "EventDispatch": "script", "RunMicrotasks": "script", "v8.compile": "compilar", "v8.compileModule": "compilar", "v8.evaluateModule": "script", "ParseHTML": "script", "HitTest": "leiaute", "IntersectionObserverController::computeIntersections": "leiaute"}


def ler(eventos):
    """[{ts, dur, cpu, nome, grupo}] da linha principal, com tempo próprio de processador por grupo, e as marcas."""
    pids = {}
    for e in eventos:
        if e.get("name") == "thread_name" and e["args"].get("name") == "CrRendererMain":
            pids[(e["pid"], e["tid"])] = 0
    for e in eventos:
        k = (e.get("pid"), e.get("tid"))
        if k in pids and e.get("ph") == "X":
            pids[k] += e.get("tdur", 0)
    if not pids: return [], []
    # Um processo auxiliar do navegador pode gastar mais CPU durante uma compilação.
    # Quando houver marcas, meça o processo que de fato executou o ensaio.
    marcados = {(e.get("pid"), e.get("tid")) for e in eventos
                if "blink.user_timing" in e.get("cat", "") and str(e.get("name", "")).startswith("m:")}
    main = max(marcados.intersection(pids) or pids, key=pids.get)
    ev = sorted((e for e in eventos if (e.get("pid"), e.get("tid")) == main and e.get("ph") == "X"), key=lambda e: (e["ts"], -e.get("dur", 0)))
    marcas = [(e["ts"], e["name"]) for e in eventos if (e.get("pid"), e.get("tid")) == main and "blink.user_timing" in e.get("cat", "") and str(e.get("name", "")).startswith("m:")]
    pilha, out = [], []
    for e in ev:
        fim = e["ts"] + e.get("dur", 0)
        while pilha and pilha[-1][0] <= e["ts"]: pilha.pop()
        me = {"ts": e["ts"], "fim": fim, "nome": e["name"], "cpu": e.get("tdur", 0), "prop": e.get("tdur", 0), "raiz": not pilha, "args": e.get("args", {}), "pai": pilha[-1][1] if pilha else None}
        if pilha: pilha[-1][1]["prop"] -= me["cpu"]
        pilha.append((fim, me)); out.append(me)
    return out, sorted(marcas)


def grupo(e):
    while e:
        g = GRUPO.get(e["nome"])
        if g: return g
        e = e["pai"]
    return "outros"


def soma(ev, t0, t1):
    r = {}
    for e in ev:
        if t0 <= e["ts"] < t1:
            g = grupo(e); r[g] = r.get(g, 0) + e["prop"] / 1000
    r["total"] = sum(r.values())
    r["maior"] = max([e["cpu"] / 1000 for e in ev if e["raiz"] and t0 <= e["ts"] < t1] or [0])
    return r


class Rastro:
    CATS = "devtools.timeline,blink.user_timing,v8,v8.execute,disabled-by-default-devtools.timeline,toplevel"
    def __init__(self, cdp): self.cdp, self.ev = cdp, []; cdp.on("Tracing.dataCollected", lambda p: self.ev.extend(p["value"]))
    def liga(self): self.ev.clear(); self.cdp.send("Tracing.start", {"transferMode": "ReportEvents", "traceConfig": {"recordMode": "recordAsMuchAsPossible", "includedCategories": self.CATS.split(","), "excludedCategories": ["*"]}})
    def desliga(self, page):
        fim = []; self.cdp.once("Tracing.tracingComplete", lambda p: fim.append(1)); self.cdp.send("Tracing.end")
        while not fim: page.wait_for_timeout(50)
        return ler(self.ev)


def med(L): return statistics.median(L) if L else 0


def perfil(prof, n=45):
    """Tempo próprio por função (ms), do Profiler."""
    nos = {x["id"]: x for x in prof["nodes"]}; t = {}
    for i, s in enumerate(prof["samples"]): t[s] = t.get(s, 0) + prof["timeDeltas"][i] / 1000
    f = {}
    for i, ms in t.items():
        c = nos[i]["callFrame"]; k = f"{c['functionName'] or '(anônima)'} {c['url'].split('/')[-1]}:{c['lineNumber'] + 1}"; f[k] = f.get(k, 0) + ms
    return sorted(f.items(), key=lambda x: -x[1])[:n]


def main():
    srv = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=a.raiz)); threading.Thread(target=srv.serve_forever, daemon=True).start()
    base, erros, res = f"http://127.0.0.1:{srv.server_port}/", [], {}

    def cdn(route):
        m = CDN.match(route.request.url); f = os.path.join(NODE, m.group(1), m.group(2)) if m else ""
        if os.path.isfile(f):
            return route.fulfill(path=f, content_type="application/javascript" if f.endswith((".js", ".mjs")) else mimetypes.guess_type(f)[0], headers={"access-control-allow-origin": "*"})
        erros.append("externo: " + route.request.url); route.abort()

    _v = vaga()
    with sync_playwright() as pw:
        br = pw.chromium.launch(executable_path=chrome(), headless=True, args=["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--enable-webgl",
                                "--autoplay-policy=no-user-gesture-required", "--mute-audio", "--js-flags=--expose-gc", "--enable-precise-memory-info"])
        ctx = br.new_context(viewport={"width": a.w, "height": a.h}, device_scale_factor=a.escala, is_mobile=a.w < 1200, has_touch=a.w < 1200, locale="pt-BR")
        ctx.add_init_script(PATIENT)
        if a.estado: ctx.add_init_script(SEED % (json.dumps(KEY), json.dumps(open(a.estado).read())))
        page = ctx.new_page(); page.set_default_timeout(120000); ctx.route(re.compile(r"^https?://(?!127\.0\.0\.1)"), cdn)
        page.on("console", lambda m: m.type in ("error", "warning") and not QUIET.search(m.text) and (say("CONSOLE", m.type, m.text[:400]), m.type == "error" and erros.append(m.text[:200])))
        page.on("pageerror", lambda e: (say("PAGEERROR", str(e)[:600]), erros.append(str(e)[:200])))
        cdp = ctx.new_cdp_session(page); cdp.send("Performance.enable"); rastro = Rastro(cdp)
        q = [x for x in [a.consulta, "" if a.cena or a.oque != "menus" else "cena=0"] if x]
        globals()[a.oque](page, cdp, rastro, base + "index.html" + ("?" + "&".join(q) if q else ""), res, erros)
        br.close()
    srv.shutdown()
    if a.json:
        os.makedirs(os.path.dirname(os.path.abspath(a.json)), exist_ok=True); json.dump(res, open(a.json, "w"), ensure_ascii=False, indent=1)
    say("ERROS", len(erros), *erros[:5]); sys.exit(1 if erros else 0)


def entrar(page, url):
    """Título → Continuar → clube, com o tutorial e os dilemas fora do caminho."""
    page.goto(url); page.wait_for_selector("#btn-new, #btn-continue", timeout=120000); page.wait_for_timeout(1500)
    page.locator("#btn-continue").first.click(); page.wait_for_function("() => document.querySelector('.shell:not([hidden]) .panel__root > *')", timeout=240000)
    page.wait_for_timeout(3500); livrar(page)


def livrar(page):
    for _ in range(8):
        page.wait_for_timeout(400)
        n = page.evaluate("""() => { for (const s of ['[data-act="tour-skip"]', '[data-act="tour-pause"]', '#event-option-0', '.sheet-layer:not(.is-closing) .sheet__actions .btn', '.sheet-layer:not(.is-closing) [aria-label="Fechar"]', '.lg-page [data-act]', '.cine:not(.is-out)']) {
          const e = [...document.querySelectorAll(s)].find((x) => x.checkVisibility()); if (e) { e.click(); return s; } } return ''; }""")
        if not n: return


# ---------- menus ----------
def menus(page, cdp, rastro, url, res, erros):
    entrar(page, url); say("no clube, cena:", a.cena)
    if a.foto: page.screenshot(path=a.foto + "clube.png")
    ordem = ["squad", "match", "league", "market", "club"]; dados = {}
    for volta in range(a.voltas + 1):
        if a.perfil and volta == 1: cdp.send("Profiler.enable"); cdp.send("Profiler.setSamplingInterval", {"interval": 200}); cdp.send("Profiler.start")
        rastro.liga()
        for t in ordem:
            page.evaluate("(t) => { performance.mark('m:' + t); document.querySelector('#tab-' + t).click(); }", t)
            page.wait_for_timeout(1100); livre = page.evaluate("() => { performance.mark('m:fim'); return document.querySelectorAll('.sheet-layer:not(.is-closing)').length; }")
            if livre: livrar(page)
            if a.foto and volta == 0: page.screenshot(path=f"{a.foto}{t}.png")
        ev, marcas = rastro.desliga(page)
        for i, (ts, nome) in enumerate(marcas):
            if nome == "m:fim": continue
            fim = next((x for x, n in marcas[i + 1:] if n == "m:fim"), ts + 1e6); r = soma(ev, ts - 50, fim)
            quadro = next((e["fim"] for e in ev if e["nome"] == "Commit" and e["ts"] > ts and any(p["nome"] == "Paint" and ts < p["ts"] < e["ts"] for p in ev)), None)
            r["ate1"] = soma(ev, ts - 50, quadro)["total"] if quadro else 0; r["rel1"] = (quadro - ts) / 1000 if quadro else 0
            dados.setdefault(nome[2:] + (" (primeira vez)" if volta == 0 else ""), []).append(r)
    if a.perfil:
        for k, ms in perfil(cdp.send("Profiler.stop")["profile"]): print(f"  {ms / a.voltas:7.1f} ms/volta  {k}")
    print(f"{'aba':24} {'total':>7} {'script':>7} {'estilo':>7} {'leiaute':>7} {'pintura':>7} {'compilar':>8} {'lixo':>6} {'maior':>7} {'até 1º':>7}   (ms de processador, mediana de {a.voltas})")
    for k, L in dados.items():
        m = {c: med([x.get(c, 0) for x in L]) for c in ("total", "script", "estilo", "leiaute", "pintura", "compilar", "lixo", "maior", "ate1")}; res[k] = m
        print(f"{k:24} {m['total']:7.0f} {m['script']:7.0f} {m['estilo']:7.0f} {m['leiaute']:7.0f} {m['pintura']:7.0f} {m['compilar']:8.0f} {m['lixo']:6.0f} {m['maior']:7.0f} {m['ate1']:7.0f}")



def jogar(page, segundos=60):
    """Da aba Jogo até a bola rolar."""
    page.evaluate("() => document.querySelector('#tab-match').click()"); fim = time.time() + segundos
    while time.time() < fim:
        page.wait_for_timeout(700)
        s = page.evaluate("""() => { if (document.querySelector('.cine:not(.is-out)')) { document.querySelector('.cine:not(.is-out)').click(); return 'cena'; } if (document.querySelector('.board')) return 'jogo';
          for (const q of ['.sheet-layer:not(.is-closing) .sheet__actions .btn--primary', '[data-act="play"]']) { const e = [...document.querySelectorAll(q)].find((x) => x.checkVisibility() && !x.disabled); if (e) { e.click(); return q; } } return ''; }""")
        if s == "jogo": return True
    return False



HOOK = r"""async () => { const M = window.__m = { ctx: null }; for (const id of ['club', 'squad', 'match', 'league', 'market']) {
    const s = (await import(new URL(`js/ui/screens/${id}.js`, location.href).href)).default, mount = s.mount; s.mount = function (root, ctx) { M.ctx = ctx; return mount.call(s, root, ctx); }; } }"""
# Sonda: desenha N passos fixos de 1/60 s por quadro do navegador, num alvo minúsculo (o que se mede é a linha principal), e junta chamadas, triângulos e sombra.
SONDA = r"""(o) => { const M = window.__m, sc = M.ctx.scene; M.n = 0; M.want = o.n; M.on = false; M.calls = []; M.tris = []; M.sombra = 0; M.low = 0; M.kinds = {}; M.erros = 0;
  sc.setProbe({ shadow() { if (M.on) M.sombra++; }, frame(draw, dt, r) { M.r = r; if (!M.pequeno) { M.pequeno = 1; r.setDrawingBufferSize(o.w, o.h, 1); } r.info.autoReset = false;
    for (let k = 0; k < o.k; k++) { r.info.reset(); draw(1 / 60); if (!M.on) continue; M.n++; M.calls.push(r.info.render.calls); M.tris.push(r.info.render.triangles); const kd = sc.match?.tv?.kind || '-'; M.kinds[kd] = (M.kinds[kd] || 0) + 1; if (M.n >= M.want) { M.on = false; performance.mark('m:fim'); } } } }); }"""


def inclusivo(prof, nomes):
    """ms por parte (inclusive o que ela chama), para as funções `nome arquivo` pedidas; cada amostra conta para a mais de fora."""
    nos = {x["id"]: x for x in prof["nodes"]}; pai = {c: x["id"] for x in prof["nodes"] for c in x.get("children", [])}; t = {}; r = {}
    for i, s in enumerate(prof["samples"]): t[s] = t.get(s, 0) + prof["timeDeltas"][i] / 1000
    for i, ms in t.items():
        achou, k = None, i
        while k:
            c = nos[k]["callFrame"]; chave = f"{c['functionName']} {c['url'].split('/')[-1]}"
            if chave in nomes: achou = nomes[chave]
            k = pai.get(k)
        r[achou or "resto"] = r.get(achou or "resto", 0) + ms
    return r


PARTES = {"update match.js": "partida (diretor, atores, câmera)", "update crowd-real.js": "torcida", "update crowd.js": "torcida", "update city.js": "cidade", "update sky.js": "céu", "proportion index.js": "proporção", "render three.js": "desenho (Three)", "WebGLRenderer.render three.module.js": "desenho (Three)", "render three.module.js": "desenho (Three)", "closeUp index.js": "sombra e perto", "(garbage collector) ": "lixo", "update camera.js": "câmera", "update life.js": "cotidiano"}
DENTRO = {"update director.js": "diretor", "step director.js": "diretor", "update actors.js": "atores", "update tv.js": "câmera de TV", "update replay.js": "replay", "pressDo match.js": "imprensa", "dayDo match.js": "recesso", "renderObjects three.module.js": "desenhar", "projectObject three.module.js": "percorrer a cena", "updateMatrixWorld three.module.js": "matrizes", "ShadowMap.render three.module.js": "sombra"}


def partida(page, cdp, rastro, url, res, erros):
    entrar(page, url); page.evaluate(HOOK); page.evaluate("() => document.querySelector('#tab-squad').click()"); page.wait_for_timeout(1500)
    if a.nivel >= 0: page.evaluate("(n) => { window.__m.ctx.state.buildings.stadium.level = n; }", a.nivel)
    if not jogar(page, 200): raise RuntimeError("a partida não começou")
    say("bola rolando"); page.evaluate("(f) => { const m = window.__m.ctx.scene.match; m.scenes = false; }", 0)
    page.evaluate(SONDA, {"n": a.quadros, "k": a.passos, "w": 64, "h": 82}); page.wait_for_timeout(6000)
    for ritmo in [int(x) for x in a.ritmos.split(",")]:
        page.evaluate("(n) => { const b = document.querySelector(`.live__controls [data-speed=\"${n}\"]`); b ? b.click() : window.__m.ctx.scene.setMatchPace(n); }", ritmo); page.wait_for_timeout(3000)
        ligar = "() => { const M = window.__m; M.n = 0; M.calls = []; M.tris = []; M.sombra = 0; M.kinds = {}; globalThis.gc?.(); performance.mark('m:ini'); M.on = true; }"; pronto = "() => !window.__m.on"
        rastro.liga(); page.evaluate(ligar); page.wait_for_function(pronto, timeout=400000); ev, marcas = rastro.desliga(page)
        t0 = next(t for t, n in marcas if n == "m:ini"); t1 = next(t for t, n in marcas if n == "m:fim" and t > t0)
        cpu = sum(e["prop"] for e in ev if t0 <= e["ts"] < t1) / 1000; quadros = sorted(e["cpu"] / 1000 / a.passos for e in ev if e["nome"] == "FireAnimationFrame" and t0 <= e["ts"] < t1 and e["cpu"] > 3000)
        lixo = soma(ev, t0, t1).get("lixo", 0); M = page.evaluate("() => { const M = window.__m, s = (L) => L.slice().sort((a, b) => a - b); return { n: M.n, c: s(M.calls), t: s(M.tris), sombra: M.sombra, kinds: M.kinds, i: M.ctx.scene.info(), geo: M.r.info.memory }; }")
        p = lambda L, q: L[min(len(L) - 1, int(len(L) * q))] if L else 0
        total = None
        if a.perfil:
            # perfil e alocação, em voltas separadas para não pesar na medida
            cdp.send("Profiler.enable"); cdp.send("Profiler.setSamplingInterval", {"interval": 250}); cdp.send("Profiler.start"); page.evaluate(ligar); page.wait_for_function(pronto, timeout=400000); prof = cdp.send("Profiler.stop")["profile"]
            cdp.send("HeapProfiler.enable"); cdp.send("HeapProfiler.startSampling", {"samplingInterval": 4096, "includeObjectsCollectedByMajorGC": True, "includeObjectsCollectedByMinorGC": True}); page.evaluate(ligar); page.wait_for_function(pronto, timeout=400000); al = cdp.send("HeapProfiler.stopSampling")["profile"]
            aloc = {}
            def anda(no):
                c = no["callFrame"]; k = f"{c['functionName'] or '(anônima)'} {c['url'].split('/')[-1]}:{c['lineNumber'] + 1}"; aloc[k] = aloc.get(k, 0) + no["selfSize"]
                for f in no["children"]: anda(f)
            anda(al["head"]); total = sum(aloc.values()) / a.quadros / 1024
        print(f"\n== estádio {M['i'] and page.evaluate('() => window.__m.ctx.scene.match.level')}, ritmo {ritmo}x, {M['n']} quadros de 1/60 s; câmera {M['kinds']}")
        print(f"   processador por quadro: {cpu / M['n']:.2f} ms (mediana {p(quadros, .5):.2f}, 95% {p(quadros, .95):.2f}); lixo {lixo / M['n']:.3f} ms")
        print(f"   chamadas {p(M['c'], .5)} (máx {M['c'][-1]}), triângulos {p(M['t'], .5)} (máx {M['t'][-1]}), sombra refeita em {M['sombra']} de {M['n']}; geometrias {M['geo']['geometries']}, texturas {M['geo']['textures']}")
        if a.perfil:
            print(f"   aloca {total:.1f} KB por quadro")
            for titulo, mapa in (("partes", PARTES), ("dentro", DENTRO)):
                I = inclusivo(prof, mapa); s = sum(v for k, v in I.items()) or 1; ocio = 0
                print(f"   {titulo}: " + ", ".join(f"{k} {v / M['n']:.2f}" for k, v in sorted(I.items(), key=lambda x: -x[1])))
            print("   funções (ms por quadro):"); [print(f"     {ms / M['n']:7.3f}  {k}") for k, ms in perfil(prof, a.linhas)]
            print("   alocação (bytes por quadro):"); [print(f"     {b / a.quadros:8.0f}  {k}") for k, b in sorted(aloc.items(), key=lambda x: -x[1])[:a.linhas]]
        res[f"{ritmo}x"] = {"cpu": cpu / M["n"], "p95": p(quadros, .95), "lixo": lixo / M["n"], "kb": total, "chamadas": p(M["c"], .5), "tris": p(M["t"], .5), "sombra": M["sombra"], "n": M["n"]}


# ---------- abertura a frio ----------
def abertura(page, cdp, rastro, url, res, erros):
    # O CDP também conta Three e Lucide, cujos bytes o Resource Timing oculta por serem de outra origem.
    arquivos = {}
    cdp.send("Network.enable")
    cdp.on("Network.loadingFinished", lambda p: arquivos.update({p["requestId"]: p["encodedDataLength"]}))

    def cpu():
        return next(x["value"] for x in cdp.send("Performance.getMetrics")["metrics"] if x["name"] == "ThreadTime")

    def ponto(nome):
        ms = round((cpu() - base) * 1000, 1)
        res[nome] = {"arquivos": len(arquivos), "bytes": int(sum(arquivos.values())), "cpu": ms}
        say(nome, res[nome], "(acumulado, CPU em ms)")

    base = cpu()
    page.goto(url, wait_until="commit")
    page.wait_for_selector("#btn-new")
    ponto("titulo")
    page.wait_for_selector("#scene[data-engine][width][height], html.no-scene", state="attached")
    if page.locator("html.no-scene").count(): raise RuntimeError("a maquete não abriu em WebGL")
    page.wait_for_load_state("networkidle", timeout=120000)
    page.evaluate("() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done())))")
    ponto("maquete")
    if a.foto: page.screenshot(path=a.foto + "maquete.png")


# ---------- vazamento na troca de cena ----------
def vazamento(page, cdp, rastro, url, res, erros):
    """Repete a mesma partida para não confundir crescimento do save ou mudança de estádio com vazamento."""
    if not a.estado or a.partidas < 1: raise ValueError("informe --estado antes da partida e --partidas positivo")
    entrar(page, url)
    page.evaluate(HOOK)
    page.locator("#tab-squad").click()
    page.wait_for_function("() => !!window.__m.ctx")
    page.evaluate("""n => {
      const { scene, state } = window.__m.ctx;
      if (!scene.step || state.match) throw Error('Use uma cena WebGL e um save antes da partida');
      const base = window.__m.base = structuredClone(state);
      if (n >= 0) base.buildings.stadium.level = n;
      scene.sync(base); scene.step(0.1);
    }""", a.nivel)
    for i in range(a.partidas + 1):
        if i:
            # A simulação joga todos os lances. Desenha a entrada, o intervalo, o apito e a volta ao clube.
            page.evaluate("""() => {
              const { scene, sim } = window.__m.ctx, s = structuredClone(window.__m.base);
              const check = r => { if (!r.ok) throw Error(r.reason); };
              check(sim.startMatch(s)); scene.sync(s); scene.setMode('match'); scene.step(0.2);
              if (scene.info().mode !== 'match') throw Error('A cena não entrou na partida');
              while (!s.match.finished) {
                const e = sim.stepMatch(s, true);
                scene.sync(s);
                if (e?.type === 'halftime' || s.match.finished) scene.step(0.2);
              }
              check(sim.finishMatch(s)); scene.setMode('club'); scene.sync(window.__m.base); scene.step(0.2);
            }""")
        page.evaluate("() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done())))")
        cdp.send("HeapProfiler.collectGarbage")
        heap = cdp.send("Runtime.getHeapUsage")
        dom = cdp.send("Memory.getDOMCounters")
        cena = page.evaluate("() => window.__m.ctx.scene.info()")
        if cena["mode"] != "club": raise RuntimeError("a cena não voltou ao clube")
        res[i] = {"geometrias": cena["geos"], "texturas": cena["texs"], "programas": cena["progs"],
                  "heap": heap["usedSize"], "buffers": heap.get("backingStorageSize"),
                  "nos": dom["nodes"], "ouvintes": dom["jsEventListeners"]}
        say(i, res[i])


# ---------- o medidor do dono (?medidor=1) ----------
def medidor(page, cdp, rastro, url, res, erros):
    page.context.grant_permissions(["clipboard-read", "clipboard-write"])
    entrar(page, url + "?medidor=1"); page.wait_for_selector("#medidor"); page.wait_for_timeout(4000); foto = a.foto or "/tmp/medidor-"
    page.screenshot(path=foto + "clube.png")
    for t in ("squad", "club"): page.locator("#tab-" + t).tap(); page.wait_for_timeout(2500)
    say("partida:", jogar(page, 120)); page.wait_for_timeout(15000); page.screenshot(path=foto + "partida.png")
    page.locator("#medidor-copiar").tap(); page.wait_for_timeout(800); print(page.evaluate("() => navigator.clipboard.readText()"))
    page.locator('#medidor [aria-label="Recolher ou abrir o medidor"]').tap(); page.wait_for_timeout(1200); page.screenshot(path=foto + "recolhido.png")
    page.locator('#medidor [aria-label="Fechar o medidor"]').tap(); page.wait_for_timeout(300)
    if page.locator("#medidor").count(): erros.append("o medidor não fechou")
    # toque longo na engrenagem, no clube, sem o endereço
    entrar(page, url); g = page.locator("#hud-settings").bounding_box(); x, y = g["x"] + g["width"] / 2, g["y"] + g["height"] / 2
    if page.locator("#medidor").count(): erros.append("medidor aberto sem ser pedido")
    if page.evaluate("() => performance.getEntriesByType('resource').some((r) => r.name.endsWith('/medidor.js'))"): erros.append("medidor baixado sem ser pedido")
    cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": x, "y": y}]}); page.wait_for_timeout(1000); cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []}); page.wait_for_timeout(1200)
    say("toque longo abre:", page.locator("#medidor").count() == 1, "| Ajustes não abriu junto:", page.locator(".sheet-layer:not(.is-closing)").count() == 0)
    if page.locator("#medidor").count() != 1 or page.locator(".sheet-layer:not(.is-closing)").count(): erros.append("toque longo na engrenagem")
    page.locator("#hud-settings").tap(); page.wait_for_timeout(900)
    if not page.locator(".sheet-layer:not(.is-closing)").count(): erros.append("depois do toque longo, o toque simples não abre Ajustes")


if __name__ == "__main__":
    main()
