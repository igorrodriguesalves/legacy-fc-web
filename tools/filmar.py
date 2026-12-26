#!/usr/bin/env python3
"""Filma o jogo em clipes curtos de video, quadro a quadro, sem depender da velocidade da maquina.

O estudio (dev/filmar.html) troca o relogio do navegador por um que so anda quando este script manda: 1/30 s por
quadro, para o 3D e para a interface. Aqui cada quadro vira um JPEG e o ffmpeg monta o filme no fim. Sem som.

USO CURTO (estavel):
  python3 tools/filmar.py CENA [--tamanho 416x537] [--dura 12] [--saida out/filmes/x.mp4] [--legenda "Texto"]

  CENA e o nome de uma tomada (sem argumento, lista todas), "tudo", ou "lance" com --lance:
  python3 tools/filmar.py lance --lance '{"type":"goal","kind":"penalty","side":"home"}' --dura 12 --saida out/filmes/penalti.mp4
      --lance     evento no formato de docs/CONTRATO.md 9.1 (type, kind, side, minute, text, incident) mais pos ("ATT", "MID", "DEF")
      --nivel 0-5 estadio (padrao 4)   --placar 1x1   --apos 2.5 pula o comeco da jogada   --sem-interface so a cena 3D
  --tomadas dev/minhas.js   traz tomadas de outro arquivo: export default (ajuda) => ({ "nome": { pagina, dura, legenda, preparar, cortes, fim } })

Outros modos:
  --deitado        932x640 em vez de 416x537 (o nome ganha "-deitado")
  --previa 16      anda a tomada as cegas e pinta so 16 quadros: folha em <quadros>/<cena>-previa/folha.jpg, sem video. Comece por aqui
  --so-montar      refaz video, legenda e folha com os quadros ja filmados
  --teto 3         tamanho maximo em MB (o crf sobe ate caber)   --crf 24   --escala 2   --quadros /tmp/filmes   --limpar
Saida: out/filmes/<cena>.mp4 e out/filmes/folha-<cena>.jpg. Posicao de cada ator, bola e camera por quadro: <quadros>/<cena>/dados.json.
"""
import argparse, base64, json, mimetypes, os, re, shutil, subprocess, sys, threading, time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NODE = os.path.join(ROOT, "tools", "node_modules")
SAIDA = os.path.join(ROOT, "out", "filmes")
FPS, QUALIDADE = 30, 0.92
CDN = re.compile(r"^https://cdn\.jsdelivr\.net/npm/(@?[^@/]+(?:/[^@/]+)?)@[^/]+/(.+)$")
FONTE = "/usr/share/fonts/opentype/inter/Inter-SemiBold.otf"
FFMPEG = "/usr/local/bin/ffmpeg" if os.path.exists("/usr/local/bin/ffmpeg") else "ffmpeg"
DEITADAS = ("2-jogo-corrido", "3-gol")


class Quieto(SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def fonte(px):
    from PIL import ImageFont
    try:
        return ImageFont.truetype(FONTE, px)
    except OSError:
        return ImageFont.load_default(px)


def etiqueta(texto, escala, destino):
    """Plaquinha translucida da legenda, em PNG, para o ffmpeg colar por cima."""
    from PIL import Image, ImageDraw
    f, px, py = fonte(round(11.5 * escala)), round(9 * escala), round(5 * escala)
    texto += "  ·  sem som"
    x0, y0, x1, y1 = f.getbbox(texto)
    alt = f.getbbox("Ágç")
    w, h = x1 - x0 + 2 * px, alt[3] - alt[1] + 2 * py
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, w - 1, h - 1), h // 2, fill=(12, 20, 26, 178))
    d.text((px - x0, py - alt[1]), texto, font=f, fill=(255, 255, 255, 235))
    im.save(destino)


def folha(arquivos, destino, n=12, rotulos=None, colunas=None, largura=1680):
    from PIL import Image, ImageDraw
    esc = [arquivos[round(i * (len(arquivos) - 1) / max(1, n - 1))] for i in range(min(n, len(arquivos)))]
    a = Image.open(esc[0])
    deitado = a.width > a.height
    colunas = colunas or (4 if deitado else 6)
    w = largura // colunas
    h = round(w * a.height / a.width)
    out = Image.new("RGB", (w * colunas, h * -(-len(esc) // colunas)), "#111")
    d, f = ImageDraw.Draw(out), fonte(15)
    for i, q in enumerate(esc):
        x, y = i % colunas * w, i // colunas * h
        out.paste(Image.open(q).resize((w, h), Image.LANCZOS), (x, y))
        k = int(os.path.splitext(os.path.basename(q))[0])
        t = f"{k / FPS:.1f}s" + (f" {rotulos.get(k, '')}" if rotulos else "")
        b = d.textbbox((0, 0), t, font=f)
        d.rectangle((x, y, x + b[2] + 12, y + 22), fill="#000")
        d.text((x + 6, y + 2), t, font=f, fill="#fff")
    out.save(destino, quality=88)


class Estudio:
    """Servidor local, Chrome sem janela e a pagina do estudio."""

    def __init__(self, w, h, escala):
        from playwright.sync_api import sync_playwright
        self.srv = ThreadingHTTPServer(("127.0.0.1", 0), partial(Quieto, directory=ROOT))
        threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        from fila import vaga                      # fila de navegadores da máquina (tools/fila.py): por ordem de chegada
        self._vaga = vaga()
        self.pw = sync_playwright().start()
        self.br = self.pw.chromium.launch(executable_path="/usr/bin/google-chrome", headless=True, args=[
            "--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--enable-webgl", "--mute-audio"])
        ctx = self.br.new_context(viewport={"width": w, "height": h}, device_scale_factor=escala, is_mobile=True, has_touch=True)
        self.p = p = ctx.new_page()
        p.set_default_timeout(240000)
        p.route(re.compile(r"^https?://(?!127\.0\.0\.1)"), self.cdn)
        p.on("console", lambda m: m.type in ("error", "warning") and "GPU stall" not in m.text and print("CONSOLE", m.type, m.text[:400], flush=True))
        p.on("pageerror", lambda e: print("PAGEERROR", str(e)[:800], flush=True))
        self.cdp = ctx.new_cdp_session(p)
        p.goto(f"http://127.0.0.1:{self.srv.server_port}/dev/filmar.html" + ("?escala=" + os.environ["ESCALA"] if os.environ.get("ESCALA") else ""), timeout=240000)  # ESCALA=real liga a proporcao real (docs/ESCALA.md)
        for _ in range(2400):
            if p.evaluate("!!window.pronto"):
                break
            p.evaluate("Relogio.quadro(33, { cego: true })")
            time.sleep(0.1)
        else:
            raise SystemExit("O estudio nao abriu: veja os erros acima.")

    @staticmethod
    def cdn(route):
        m = CDN.match(route.request.url)
        f = m and os.path.join(NODE, m.group(1), m.group(2))
        if f and os.path.isfile(f):
            ct = "application/javascript" if f.endswith((".js", ".mjs")) else mimetypes.guess_type(f)[0] or "application/octet-stream"
            return route.fulfill(path=f, content_type=ct, headers={"access-control-allow-origin": "*"})
        print("BLOQUEADO", route.request.url, flush=True)
        route.abort()

    def foto(self):
        r = self.cdp.send("Page.captureScreenshot", {"format": "jpeg", "quality": round(QUALIDADE * 100), "optimizeForSpeed": True})
        return base64.b64decode(r["data"])

    def fechar(self):
        for f in (self.br.close, self.pw.stop, self.srv.shutdown):
            try:
                f()
            except Exception:
                pass


def filmar(nome, a, deitado):
    """Roda uma tomada. Na previa, so pinta alguns quadros. Devolve a pasta dos quadros."""
    w, h = map(int, a.tamanho.lower().split("x")) if a.tamanho else (932, 640) if deitado else (416, 537)
    escala = a.escala or (1.5 if w * h > 4e5 else 2)
    chave = nome + ("-deitado" if deitado else "")
    pasta = os.path.join(a.quadros, chave + ("-previa" if a.previa else ""))
    shutil.rmtree(pasta, ignore_errors=True)
    os.makedirs(pasta)
    est = Estudio(w, h, escala)
    try:
        for f in a.modulos:
            est.p.evaluate("(f) => Estudio.trazer(f)", os.path.relpath(os.path.abspath(f), ROOT))
        lista = est.p.evaluate("Estudio.lista()")
        if nome not in lista:
            raise SystemExit(f"Tomada desconhecida: {nome}. Existem: {', '.join(lista)}")
        T, t0 = lista[nome], time.time()
        print(f"[{chave}] preparando", flush=True)
        pedido = {"dura": a.dura or None, "legenda": a.legenda or None, "lance": json.loads(a.lance) if a.lance else None, "nivel": a.nivel, "apos": a.apos,
                  "placar": [int(x) for x in a.placar.lower().split("x")] if a.placar else None, "semInterface": a.sem_interface}
        est.p.evaluate("([n, o]) => Estudio.preparar(n, o)", [nome, {k: v for k, v in pedido.items() if v not in (None, False)}])
        print(f"[{chave}] no ponto em {time.time() - t0:.0f} s", flush=True)
        t0, i, dados, info, passo = time.time(), 0, [], {}, 0
        if a.previa:
            passo = max(1, round(min(a.dura or T["dura"], a.ate or 999) * FPS / a.previa))
        while True:
            cego = bool(a.previa) and i % passo != 0
            r = est.p.evaluate("([c, q]) => Estudio.quadro(c, q)", [cego, QUALIDADE])
            if r.get("fim"):
                info = r
                break
            if not cego:
                img = base64.b64decode(r["img"].split(",")[1]) if r.get("img") else est.foto()
                with open(os.path.join(pasta, f"{i:05d}.jpg"), "wb") as fh:
                    fh.write(img)
            dados.append(r.get("d"))
            i += 1
            if i % 60 == 0:
                print(f"[{chave}] {i} quadros, {(time.time() - t0) / i:.2f} s por quadro", flush=True)
            if a.ate and i >= a.ate * FPS:
                info = est.p.evaluate("({ legendas: Estudio.legendas, cortes: Estudio.cortes, erros: Relogio.erros })")
                break
        meta = {"nome": nome, "deitado": deitado, "w": w, "h": h, "escala": escala, "n": i,
                "legendas": info.get("legendas"), "cortes": info.get("cortes"), "erros": info.get("erros")}
        json.dump(meta, open(os.path.join(pasta, "meta.json"), "w"), ensure_ascii=False)
        json.dump(dados, open(os.path.join(pasta, "dados.json"), "w"))
        if meta["erros"]:
            print(f"[{chave}] ERROS NA PAGINA:", meta["erros"][:3], flush=True)
        print(f"[{chave}] {i} quadros ({i / FPS:.1f} s) em {time.time() - t0:.0f} s; legendas {meta['legendas']}", flush=True)
    finally:
        est.fechar()
    return pasta


def montar(chave, a):
    """Do monte de JPEG ao MP4 com legenda e a folha de contato."""
    pasta = os.path.join(a.quadros, chave)
    meta = json.load(open(os.path.join(pasta, "meta.json")))
    fotos = sorted(os.path.join(pasta, f) for f in os.listdir(pasta) if f.endswith(".jpg"))
    os.makedirs(SAIDA, exist_ok=True)
    e, L, n = meta["escala"], meta["legendas"], len(fotos)
    ent, filtro, atual = [], [], "[0:v]"
    m, y = round(10 * e), f"H-h-{round(6 * e)}"      # canto de baixo: cai na tarja das cenas de corte e na beira do painel, sem tapar placar nem campo
    for i, l in enumerate(L):
        png = os.path.join(pasta, f"legenda{i}.png")
        etiqueta(l["texto"], e, png)
        ate = L[i + 1]["n"] - 1 if i + 1 < len(L) else n
        ent += ["-i", png]
        filtro.append(f"{atual}[{i + 1}:v]overlay={m}:{y}:enable='between(n,{l['n']},{ate})'[v{i}]")
        atual = f"[v{i}]"
    filtro.append(f"{atual}scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p[fim]")
    tmp, dest = os.path.join(SAIDA, chave + ".parcial.mp4"), os.path.abspath(a.saida) if a.saida else os.path.join(SAIDA, chave + ".mp4")
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    crf = a.crf
    while True:
        subprocess.run([FFMPEG, "-y", "-v", "error", "-framerate", str(FPS), "-i", os.path.join(pasta, "%05d.jpg"), *ent, "-filter_complex", ";".join(filtro),
                        "-map", "[fim]", "-an", "-c:v", "libx264", "-preset", "medium", "-crf", str(crf), "-profile:v", "high", "-pix_fmt", "yuv420p",
                        "-movflags", "+faststart", "-metadata", "title=Legacy FC: " + L[0]["texto"] + " (sem som)", tmp], check=True)
        mb = os.path.getsize(tmp) / 1e6
        if mb <= a.teto or crf >= 34:
            break
        crf += 2 if mb < a.teto * 1.4 else 4
    os.replace(tmp, dest)
    folha(fotos, os.path.join(os.path.dirname(dest), "folha-" + os.path.basename(dest)[:-4] + ".jpg"))
    print(f"[{chave}] {os.path.relpath(dest, ROOT)}: {n / FPS:.1f} s, {mb:.1f} MB (crf {crf})", flush=True)
    if a.limpar:
        shutil.rmtree(pasta)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("cenas", nargs="*")
    ap.add_argument("--deitado", action="store_true")
    ap.add_argument("--tamanho", default="")
    ap.add_argument("--dura", type=float, default=0)
    ap.add_argument("--saida", default="")
    ap.add_argument("--legenda", default="")
    ap.add_argument("--lance", default="")
    ap.add_argument("--nivel", type=int)
    ap.add_argument("--placar", default="")
    ap.add_argument("--apos", type=float, default=0)
    ap.add_argument("--sem-interface", action="store_true")
    ap.add_argument("--tomadas", dest="modulos", action="append", default=[], metavar="ARQUIVO.js")
    ap.add_argument("--previa", type=int, default=0)
    ap.add_argument("--ate", type=float, default=0, help="para aos tantos segundos (teste)")
    ap.add_argument("--so-montar", action="store_true")
    ap.add_argument("--escala", type=float, default=0)
    ap.add_argument("--quadros", default="/tmp/filmes")
    ap.add_argument("--limpar", action="store_true")
    ap.add_argument("--crf", type=int, default=24)
    ap.add_argument("--teto", type=float, default=3.0, help="tamanho maximo do clipe, em MB")
    a = ap.parse_args()
    if not a.cenas or a.cenas == ["tudo"]:
        html = open(os.path.join(ROOT, "dev", "filmar.html"), encoding="utf-8").read()
        nomes = re.findall(r"^  '(\d[\w-]+)': \{", html, re.M)
        if not a.cenas:
            print("Tomadas:", *nomes, sep="\n  ")
            return
        fila = [(n, False) for n in nomes] + [(n, True) for n in DEITADAS]
    else:
        fila = [(n, a.deitado) for n in a.cenas]
    ruins = []
    for nome, deitado in fila:
        chave = nome + ("-deitado" if deitado else "")
        for vez in (1, 2):             # maquina cheia: a segunda tentativa vem antes de chamar de defeito
            try:
                if not a.so_montar:
                    pasta = filmar(nome, a, deitado)
                    if a.previa:
                        fotos = sorted(os.path.join(pasta, f) for f in os.listdir(pasta) if f.endswith(".jpg"))
                        d = json.load(open(os.path.join(pasta, "dados.json")))
                        folha(fotos, os.path.join(pasta, "folha.jpg"), n=len(fotos), rotulos={k: (v or {}).get("cam", "") for k, v in enumerate(d)})
                        print("folha:", os.path.join(pasta, "folha.jpg"), flush=True)
                        break
                montar(chave, a)
                break
            except Exception as e:
                print(f"[{chave}] tentativa {vez} falhou: {str(e)[:700]}", flush=True)
                if vez == 2 or a.so_montar:
                    ruins.append(chave)
                    break
                time.sleep(20)
    if ruins:
        sys.exit("Nao saiu: " + ", ".join(ruins))


if __name__ == "__main__":
    main()
