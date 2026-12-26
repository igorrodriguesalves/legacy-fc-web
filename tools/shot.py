#!/usr/bin/env python3
"""Abre uma pagina do projeto num Chrome headless com tela de celular, executa acoes,
tira prints e mostra os erros do console. As libs da CDN (jsdelivr) sao servidas de
tools/node_modules, porque o ambiente de teste nao tem acesso a CDN.

Uso:
  python3 tools/shot.py                                  # abre index.html, salva out/shot.png
  python3 tools/shot.py --path dev/scene.html --out out/scene.png --wait 2000
  python3 tools/shot.py --desktop                        # 1280x800 em vez de 390x844
  python3 tools/shot.py --actions '[{"click":"#start"},{"wait":800},{"shot":"out/a.png"}]'

Acoes (lista JSON, em ordem):
  {"eval": "codigo JS"}          roda na pagina; se retornar valor, imprime
  {"click": "seletor CSS"}       clica (falha com mensagem se nao achar)
  {"fill": ["seletor", "txt"]}   preenche um campo
  {"wait": 500}                  espera em ms
  {"waitFor": "seletor"}         espera o elemento aparecer (ate 10 s)
  {"resize": [880, 600]}         troca o tamanho da janela com a pagina aberta (abrir, fechar ou girar o aparelho)
  {"shot": "out/nome.png"}       tira print
  {"save": ["out/a.wav", "JS"]}  grava em arquivo o que o JS devolver em base64 (aceita Promise); serve para
                                 exportar audio renderizado com OfflineAudioContext e analisar com ffmpeg
Saida: imprime CONSOLE/PAGEERROR/REQFAILED e termina com codigo 1 se houve erro de pagina.
"""
import argparse, json, os, re, sys, threading, mimetypes
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fila import vaga  # fila de navegadores da máquina (ver tools/fila.py)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NODE = os.path.join(ROOT, "tools", "node_modules")
CDN = re.compile(r"^https://cdn\.jsdelivr\.net/npm/(@?[^@/]+(?:/[^@/]+)?)@[^/]+/(.+)$")


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def _mata_filhos(pid):
    """Encerra os processos que este abriu (motor do Playwright e Chrome), dos netos para os filhos."""
    import signal
    try:
        filhos = {}
        for d in os.listdir("/proc"):
            if d.isdigit():
                try:
                    with open(f"/proc/{d}/stat") as f:
                        pp = int(f.read().rsplit(")", 1)[1].split()[1])
                    filhos.setdefault(pp, []).append(int(d))
                except (OSError, ValueError, IndexError):
                    pass
        pilha, todos = [pid], []
        while pilha:
            for c in filhos.get(pilha.pop(), []):
                todos.append(c); pilha.append(c)
        for c in reversed(todos):
            try:
                os.kill(c, signal.SIGKILL)
            except OSError:
                pass
    except OSError:
        pass


def _vigia():
    """Nenhuma captura segura a vaga da fila para sempre: passou de SHOT_MAX segundos (padrão 600; 0 desliga), encerra e libera."""
    lim = float(os.environ.get("SHOT_MAX", "600"))
    if lim <= 0:
        return
    def estoura():
        print(f"[fila] esta captura passou de {lim:.0f} s com a vaga e foi encerrada para liberar a fila. "
              "Use quadro menor, qualidade baixa ou menos ações; se for mesmo preciso, SHOT_MAX=<segundos>.", file=sys.stderr, flush=True)
        _mata_filhos(os.getpid())
        os._exit(124)
    t = threading.Timer(lim, estoura); t.daemon = True; t.start()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--path", default="index.html")
    ap.add_argument("--out", default="out/shot.png")
    ap.add_argument("--w", type=int, default=390)
    ap.add_argument("--h", type=int, default=844)
    ap.add_argument("--desktop", action="store_true")
    ap.add_argument("--wait", type=int, default=1500)
    ap.add_argument("--actions", default="")
    ap.add_argument("--scale", type=float, default=2)
    a = ap.parse_args()
    if a.desktop:
        a.w, a.h, a.scale = 1280, 800, 1

    srv = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=ROOT))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{srv.server_port}/"
    errors = []

    def cdn(route):
        m = CDN.match(route.request.url)
        if m:
            f = os.path.join(NODE, m.group(1), m.group(2))
            if os.path.isfile(f):
                ct = mimetypes.guess_type(f)[0] or "application/javascript"
                if f.endswith(".js") or f.endswith(".mjs"):
                    ct = "application/javascript"
                return route.fulfill(path=f, content_type=ct, headers={"access-control-allow-origin": "*"})
        print("REQBLOCKED", route.request.url)
        errors.append("blocked " + route.request.url)
        route.abort()

    def shot(page, name):
        p = os.path.join(ROOT, name)
        os.makedirs(os.path.dirname(p), exist_ok=True)
        page.screenshot(path=p)
        print("SHOT", name)

    _vaga = vaga()  # espera a vez: no máximo 3 navegadores abertos ao mesmo tempo na máquina
    _vigia()        # e ninguém fica com a vaga por mais de 10 minutos
    with sync_playwright() as pw:
        br = pw.chromium.launch(
            executable_path="/usr/bin/google-chrome",
            headless=True,
            args=["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
                  "--ignore-gpu-blocklist", "--enable-webgl", "--autoplay-policy=no-user-gesture-required"],
        )
        ctx = br.new_context(viewport={"width": a.w, "height": a.h}, device_scale_factor=a.scale,
                             is_mobile=not a.desktop, has_touch=not a.desktop)
        page = ctx.new_page()
        page.route(re.compile(r"^https?://(?!127\.0\.0\.1)"), cdn)
        page.on("console", lambda m: m.type in ("error", "warning") and print("CONSOLE", m.type, m.text[:500]))
        page.on("pageerror", lambda e: (print("PAGEERROR", str(e)[:800]), errors.append(str(e))))
        page.on("requestfailed", lambda r: print("REQFAILED", r.url))
        page.goto(base + a.path)
        page.wait_for_timeout(a.wait)
        for act in (json.loads(a.actions) if a.actions else []):
            try:
                if "eval" in act:
                    r = page.evaluate(act["eval"])
                    if r is not None:
                        print("EVAL", json.dumps(r, ensure_ascii=False)[:2000])
                elif "click" in act:
                    page.click(act["click"], timeout=5000)
                elif "fill" in act:
                    page.fill(act["fill"][0], act["fill"][1], timeout=5000)
                elif "wait" in act:
                    page.wait_for_timeout(act["wait"])
                elif "waitFor" in act:
                    page.wait_for_selector(act["waitFor"], timeout=10000)
                elif "resize" in act:
                    page.set_viewport_size({"width": act["resize"][0], "height": act["resize"][1]})
                    page.wait_for_timeout(350)
                elif "shot" in act:
                    shot(page, act["shot"])
                elif "save" in act:
                    import base64
                    data = page.evaluate(act["save"][1])
                    dest = os.path.join(ROOT, act["save"][0])
                    os.makedirs(os.path.dirname(dest), exist_ok=True)
                    with open(dest, "wb") as fh:
                        fh.write(base64.b64decode(data or ""))
                    print("SAVED", act["save"][0], os.path.getsize(dest), "bytes")
            except Exception as e:
                print("ACTIONFAILED", json.dumps(act, ensure_ascii=False), str(e)[:300])
                errors.append(str(e))
        shot(page, a.out)
        br.close()
    srv.shutdown()
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    main()
