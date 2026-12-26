#!/usr/bin/env python3
"""Varredura das regras do projeto: python3 -I tools/integ/regras.py /home/claude/lfc-release"""
import os, re, sys

ROOT = sys.argv[1]
os.chdir(ROOT)


def files(dirs, exts):
    out = []
    for d in dirs:
        if os.path.isfile(d):
            out.append(d); continue
        for base, _, names in os.walk(d):
            for n in names:
                if n.endswith(exts):
                    out.append(os.path.join(base, n))
    return sorted(out)


GAME = files(["index.html", "404.html", "sw.js", "manifest.webmanifest", "css", "js"], (".js", ".css", ".html", ".webmanifest", ".json", ".svg"))
print(f"== {len(GAME)} arquivos do jogo lidos")

# 1. endereços de fora
print("\n== 1. Endereços externos (fora three@0.170.0 e lucide@0.460.0 na jsdelivr e namespaces do W3C)")
OK = re.compile(r"^https://cdn\.jsdelivr\.net/npm/(three@0\.170\.0|lucide@0\.460\.0)/|^http://www\.w3\.org/(2000/svg|1999/xhtml|1999/xlink|1998/Math/MathML)")
seen = {}
for f in GAME:
    for i, line in enumerate(open(f, encoding="utf8", errors="replace"), 1):
        for u in re.findall(r"""(?:https?:)?//[A-Za-z0-9.-]+\.[a-z]{2,}[^\s'"`)<>\\]*""", line):
            if u.startswith("//") and not re.search(r"""['"`(]\s*//""", line):
                continue
            if not OK.match(u):
                seen.setdefault(u, []).append(f"{f}:{i}")
for u, w in sorted(seen.items()):
    print(f"  {u}   ← {', '.join(w[:4])}{' …' if len(w) > 4 else ''}")
if not seen:
    print("  nenhum")
for f in GAME:
    t = open(f, encoding="utf8", errors="replace").read()
    for m in re.finditer(r"""@import\s+url|fonts\.googleapis|fonts\.gstatic|unpkg\.com|cdnjs|esm\.sh|skypack|googletagmanager|google-analytics""", t):
        print("  SUSPEITO", f, m.group(0))
vers = set()
for f in GAME:
    for m in re.finditer(r"cdn\.jsdelivr\.net/npm/([a-z@/-]+)@([0-9.]+)", open(f, encoding="utf8", errors="replace").read()):
        vers.add(m.group(1) + "@" + m.group(2))
print("  versões da CDN citadas:", sorted(vers))

# 2. emoji
print("\n== 2. Emoji em js/ui, css, js/sim, js/audio, index.html (fora comentários não é distinguido)")
EMO = re.compile("[\U0001F000-\U0001FAFF\U00002600-\U000027BF\U00002B00-\U00002BFF\U0000FE0F\U0000200D\U00002300-\U000023FF\U00003030\U0000303D\U00003297\U00003299\U000025A0-\U000025FF\U00002190-\U000021FF\U00002900-\U0000297F]")
count = {}
for f in files(["js/ui", "css", "js/sim", "js/audio", "js/scene", "index.html", "404.html", "js/main.js", "js/pwa.js", "js/save.js", "sw.js"], (".js", ".css", ".html")):
    for i, line in enumerate(open(f, encoding="utf8", errors="replace"), 1):
        for ch in EMO.findall(line):
            count.setdefault(ch, []).append(f"{f}:{i}")
for ch, w in sorted(count.items(), key=lambda x: -len(x[1])):
    print(f"  U+{ord(ch):04X} {ch!r} × {len(w)}: {', '.join(w[:5])}{' …' if len(w) > 5 else ''}")
if not count:
    print("  nenhum")

# 3. nomes reais (amostra)
print("\n== 3. Nomes reais (amostra) em js/, css/, index.html, manifest")
REAL = ["Flamengo", "Corinthians", "Palmeiras", "Vasco", "Grêmio", "Gremio", "Cruzeiro", "Botafogo", "Fluminense", "Atlético Mineiro", "Atlético-MG", "Galo", "Internacional", "São Paulo FC", "Santos FC", "Bahia", "Fortaleza", "Sport Recife", "Coritiba", "Athletico", "Chapecoense", "Ponte Preta", "Guarani", "Bragantino", "Red Bull",
        "Maracanã", "Maracana", "Mineirão", "Mineirao", "Morumbi", "Pacaembu", "Allianz", "Neo Química", "Itaquera", "Beira-Rio", "Arena da Baixada", "Lusail", "Wembley", "Camp Nou", "Bernabéu", "Al Bayt",
        "Neymar", "Pelé", "Pele ", "Romário", "Ronaldinho", "Ronaldo", "Zico", "Garrincha", "Messi", "Cristiano", "Vini Jr", "Vinícius Júnior", "Kaká", "Rivaldo", "Sócrates", "Tite", "Felipão", "Abel Ferreira", "Galvão",
        "Libertadores", "Brasileirão", "Copa do Brasil", "Sul-Americana", "Champions", "Copa do Mundo", "Mundial de Clubes", "CBF", "FIFA", "CONMEBOL", "Conmebol", "UEFA", "Paulistão", "Carioca", "Premier League", "La Liga",
        "Nike", "Adidas", "Puma", "Umbro", "Penalty", "Topper", "Coca-Cola", "Coca Cola", "Pepsi", "Brahma", "Skol", "Itaipava", "Heineken", "Budweiser", "Itaú", "Bradesco", "Santander", "Nubank", "Caixa Econômica", "Banco do Brasil", "Petrobras", "Bet365", "Betano", "Sportingbet", "Pixbet", "Globo", "SporTV", "ESPN", "Record", "Band ", "SBT", "YouTube", "Twitch", "Instagram", "WhatsApp", "Facebook", "TikTok", "Twitter", "Google", "Apple", "Samsung", "Microsoft", "Uber", "iFood", "Mercado Livre", "Magazine Luiza", "Casas Bahia", "Havan", "Unimed", "Crefisa", "Vivo", "Claro", "TIM ", "Motorsport Manager", "Football Manager", "Brasfoot", "Elifoot", "Cartola"]
hits = {}
for f in files(["js", "css", "index.html", "404.html", "manifest.webmanifest", "sw.js"], (".js", ".css", ".html", ".webmanifest", ".json")):
    for i, line in enumerate(open(f, encoding="utf8", errors="replace"), 1):
        for name in REAL:
            if re.search(r"(?<![A-Za-zÀ-ÿ])" + re.escape(name.strip()) + r"(?![A-Za-zÀ-ÿ])", line):
                hits.setdefault(name.strip(), []).append((f, i, line.strip()[:170]))
for name, w in sorted(hits.items()):
    print(f"  {name} × {len(w)}")
    for f, i, l in w[:4]:
        print(f"      {f}:{i}: {l}")
if not hits:
    print("  nenhum")

# 4. pureza da simulação
print("\n== 4. js/sim sem DOM nem Three")
n = 0
for f in files(["js/sim"], (".js",)):
    code = re.sub(r"/\*.*?\*/", "", open(f, encoding="utf8").read(), flags=re.S)
    for i, line in enumerate(code.split("\n"), 1):
        l = re.sub(r"//.*$", "", line)
        l2 = re.sub(r"'(?:[^'\\]|\\.)*'|\"(?:[^\"\\]|\\.)*\"|`(?:[^`\\]|\\.)*`", "''", l)
        if re.search(r"\b(document|window|localStorage|sessionStorage|navigator|globalThis|requestAnimationFrame|HTMLElement)\b|from\s+'[^']*three|Math\.random\(|Date\.now\(|new Date\(|performance\.now", l2) or re.search(r"from\s+['\"][^'\"]*(three|/scene/|/ui/|/audio/)", l):
            n += 1; print(f"  {f}:{i}: {line.strip()[:200]}")
if not n:
    print("  limpo")

# 5. console.log e debugger
print("\n== 5. console.log / debugger em js/ e sw.js")
n = 0
for f in files(["js", "sw.js"], (".js",)):
    for i, line in enumerate(open(f, encoding="utf8"), 1):
        if re.search(r"\bconsole\.(log|debug|table|trace|time)\b|\bdebugger\b", re.sub(r"^\s*(//|\*).*$", "", line)):
            n += 1; print(f"  {f}:{i}: {line.strip()[:200]}")
if not n:
    print("  nenhum")
print("\n== console.info/warn/error por arquivo (para saber o que pode aparecer)")
c = {}
for f in files(["js", "sw.js"], (".js",)):
    k = len(re.findall(r"\bconsole\.(info|warn|error)\b", open(f, encoding="utf8").read()))
    if k:
        c[f] = k
print("  ", sum(c.values()), "chamadas em", len(c), "arquivos")
