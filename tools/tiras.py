"""Converte as tiras cruas de tools/tiras.mjs em JPEG com legenda e monta folhas para olhar várias de uma vez (folha-N.jpg na pasta temporária)."""
import os, sys
from PIL import Image, ImageDraw, ImageFont
tmp, out, por, nomes = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4:]
try:
    f = ImageFont.truetype("/usr/share/fonts/opentype/inter/Inter-SemiBold.otf", 15)
except OSError:
    f = ImageFont.load_default(15)
tiras = []
for n in nomes:
    im = Image.open(f"{tmp}/{n}.ppm").convert("RGB")
    d = ImageDraw.Draw(im)
    d.text((7, 7), n, font=f, fill=(255, 255, 255), stroke_width=2, stroke_fill=(20, 40, 30))
    im.save(os.path.join(out, n + ".jpg"), quality=88)
    tiras.append(im)
for a in os.listdir(tmp):
    if a.startswith("folha-"):
        os.unlink(os.path.join(tmp, a))
for k in range(0, len(tiras), por):
    g = tiras[k:k + por]
    fo = Image.new("RGB", (g[0].width, sum(i.height for i in g) + 6 * (len(g) - 1)), "white")
    y = 0
    for i in g:
        fo.paste(i, (0, y))
        y += i.height + 6
    fo.save(f"{tmp}/folha-{k // por + 1}.jpg", quality=86)
    print(f"{tmp}/folha-{k // por + 1}.jpg", fo.size)
