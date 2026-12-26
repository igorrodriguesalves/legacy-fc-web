"""Compara CPU da cena com a mesma semente, câmera e passos de 1/30 s.
   CHROME=... python3 tools/medir-plano.py /caminho/antes /caminho/depois
   Para medir a interface, use medir.py. Para FPS e temperatura, use o aparelho.
"""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from statistics import median
from threading import Thread
import json
import sys
import os

from playwright.sync_api import sync_playwright
from shot import CDN, Quiet
from fila import chrome, vaga


def medir(br, raiz, nivel):
    base = Path(raiz).resolve()
    srv = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(base)))
    Thread(target=srv.serve_forever, daemon=True).start()
    ctx = br.new_context(viewport=dict(width=104, height=134), is_mobile=True, has_touch=True)
    try:
        def local(route):
            m = CDN.match(route.request.url)
            route.fulfill(path=base / 'tools/node_modules' / m[1] / m[2],
                          content_type='application/javascript', headers={'access-control-allow-origin': '*'})
        ctx.route(CDN, local)
        p = ctx.new_page()
        erros = []
        p.on('pageerror', lambda e: erros.append(str(e)))
        p.on('console', lambda m: erros.append(m.text) if m.type == 'error' else None)
        p.set_default_timeout(240000)
        p.goto(f'http://127.0.0.1:{srv.server_port}/dev/escala.html?parado&limpo&escala=real')
        p.wait_for_function('() => window.ready')
        # Câmera, céu e cidade precisam existir desde o primeiro quadro nas duas árvores.
        p.evaluate("""async () => {
          await Promise.all(['city', 'sky', 'life', 'dog', 'mascot-club'].map(k =>
            import(new URL('../js/scene/' + k + '.js', location.href).href)));
          await new Promise(resolve => requestAnimationFrame(resolve));
        }""")
        p.evaluate("""n => {
          E.jogo(n, true, 1);
          scene.setSky({hour:21.5, kind:'rain', wet:.79, wind:.58}, true);
          scene.step(1);
          if (scene.skyInfo()?.kind !== "rain" || !scene.getLife()) throw Error("cenário incompleto");
          window.lote = () => {
            const r = [];
            for (let i=0; i<12; i++) {
              scene.step(1/30);
              const q = scene.info();
              r.push([q.calls, q.tris, scene.match.tv.kind]);
            }
            return r;
          };
          lote(); lote();
        }""", nivel)
        cdp = ctx.new_cdp_session(p)
        cdp.send('Performance.enable', {'timeDomain': 'threadTicks'})

        def cpu():
            return next(m['value'] for m in cdp.send('Performance.getMetrics')['metrics'] if m['name'] == 'ThreadTime')

        # Nas primeiras passagens o navegador ainda compila materiais e otimiza JS.
        # Separe o aquecimento do período sustentado sem descartar lotes dentro deste.
        longo = os.environ.get('SUSTENTADO') == '1'
        if longo:
            for _ in range(6):
                p.evaluate('lote()')
        quadros, tempos = [], []
        for _ in range(16 if longo else 8):
            t = cpu()
            r = p.evaluate('lote()')
            tempos.append((cpu() - t) * 1000 / len(r))
            quadros.extend(r)
        if erros or p.evaluate('E.erros'):
            raise RuntimeError((erros, p.evaluate('E.erros')))
        return dict(raiz=raiz, nivel=nivel, aquecimento=96 if longo else 24, n=len(quadros), ms=round(median(tempos), 3),
                    lotes=[round(t, 3) for t in tempos], chamadas=median(x[0] for x in quadros),
                    triangulos=median(x[1] for x in quadros), planos=sorted(set(x[2] for x in quadros)))
    finally:
        ctx.close()
        srv.shutdown()
        srv.server_close()


if __name__ == '__main__':
    reserva = vaga()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=chrome(), args=['--enable-unsafe-swiftshader', '--no-sandbox'])
        locais = sys.argv[1:] or ['.']
        for lv in (5, 6):
            for local in (locais if lv == 5 else reversed(locais)):
                print(json.dumps(medir(browser, local, lv)), flush=True)
        browser.close()
