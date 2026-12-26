#!/usr/bin/env python3
"""Roda as cenas de corte (dev/cenas.html) ou os lances decisivos (dev/lances.html) num nível de estádio, com avanço manual.

  python3 -I tools/integ/cenas.py cenas  /home/claude/lfc-release 6 [416 537] [só=goal,card]
  python3 -I tools/integ/cenas.py lances /home/claude/lfc-release 4 [416 537]
Usa o tools/shot.py da própria raiz (fila de navegadores, cópias locais das libs, erros de console). Prints em <raiz>/out/integracao/<modo>-nivel<N>-<w>x<h>/.
"""
import json, os, subprocess, sys

mode, root, level = sys.argv[1], sys.argv[2], int(sys.argv[3])
w, h = (int(sys.argv[4]), int(sys.argv[5])) if len(sys.argv) > 5 else (416, 537)
only = sys.argv[6].split("=")[1].split(",") if len(sys.argv) > 6 else None
home = "fora" not in sys.argv
out = f"out/integracao/{mode}-nivel{level}{'' if home else '-fora'}-{w}x{h}"
A = [{"eval": "(async () => { for (let i = 0; i < 600 && !window.ready; i++) await new Promise((r) => setTimeout(r, 200)); return { ready: !!window.ready }; })()"}]
NAP = "await new Promise((r) => setTimeout(r, 0));"

if mode == "cenas":
    scenes = [("entrance", "{}"), ("goal", "{}"), ("goal-fence", "{ style: 'fence', score: [2, 1] }"), ("goal-pile", "{ style: 'pile', score: [2, 1] }"), ("goal-airplane", "{ style: 'airplane', score: [2, 1] }"),
              ("goal-knees", "{ style: 'knees', score: [2, 1] }"), ("goal-badge", "{ style: 'badge', score: [2, 1] }"), ("goal-dance", "{ style: 'dance', score: [2, 1] }"), ("goal-bench", "{ style: 'bench', score: [2, 1] }"),
              ("goal-foe", "{ side: 'away' }" if home else "{ side: 'home' }"), ("substitution", "{}"), ("crowd", "{}"), ("card", "{}"), ("card-red", "{ color: 'red' }"), ("injury", "{}"), ("halftime", "{}"),
              ("fulltime-W", "{ result: 'W' }"), ("fulltime-D", "{ result: 'D' }"), ("fulltime-L", "{ result: 'L' }"), ("fulltime-party", "{ result: 'W', party: true }")]
    for name, data in scenes:
        if only and not any(name.startswith(o) for o in only):
            continue
        base = name.split("-")[0] if name.split("-")[0] in ("goal", "card", "fulltime") else name
        # monta, dispara e anda até a cena estar no ar há uns segundos
        A.append({"eval": f"""(async () => {{ window.__err = window.__err || []; if (!window.__h) {{ window.__h = 1; addEventListener('error', (e) => __err.push(String(e.message))); addEventListener('unhandledrejection', (e) => __err.push('rejeição: ' + String(e.reason && e.reason.stack || e.reason).slice(0, 300))); }}
          setup({{ level: {level}, home: {str(home).lower()} }}); scene.step(0.3); {NAP} fire('{base}', {data}); {NAP} const t0 = toStart(30); scene.step({'6' if base in ('entrance', 'fulltime') else '2.5'}); {NAP}
          return {{ cena: '{name}', nivel: scene.match.level, comecou: t0, legenda: document.querySelector('#cap').textContent }}; }})()"""})
        A.append({"shot": f"{out}/{name}-a.png"})
        A.append({"eval": f"""(async () => {{ let t = 0; const t0 = performance.now(); while (!window.done && t < 90) {{ scene.step(0.5); t += 0.5; {NAP} if (Math.abs(t - 4) < 0.01) window.__meio = 1; }}
          return {{ cena: '{name}', terminou: !!window.done, segundos: t, ms: Math.round(performance.now() - t0), erros: (window.__err || []).splice(0) }}; }})()"""})
        A.append({"shot": f"{out}/{name}-b.png"})
else:
    # um lance de cada tipo que desce ao gramado, mais as defesas
    A.append({"eval": "(async () => { const { KEY } = await import('../js/scene/director/keyrule.js'); window.__KEY = KEY; return { always: Object.fromEntries(Object.entries(KEY.always).map(([t, k]) => [t, Object.keys(k)])), saves: Object.keys(KEY.saves) }; })()"})
    plays = [("goal", "penalty"), ("goal", "free-kick"), ("goal", "header"), ("save", "one-on-one"), ("save", "penalty"), ("miss", "penalty-post")]
    if only:
        plays = [tuple(o.split("/")) for o in only]
    A.append({"eval": f"(async () => {{ window.__err = []; addEventListener('error', (e) => __err.push(String(e.message))); addEventListener('unhandledrejection', (e) => __err.push('rejeição: ' + String(e.reason && e.reason.stack || e.reason).slice(0, 300))); setup({{ level: {level}, home: {str(home).lower()} }}); await warm(); return {{ nivel: scene.match.level }}; }})()"})
    for typ, kind in plays:
        A.append({"eval": f"""(async () => {{ const K = window.__KEY, has = (K.always['{typ}'] && '{kind}' in K.always['{typ}']) || ('{typ}' === 'save' && '{kind}' in K.saves);
          setup({{ level: {level}, home: {str(home).lower()} }}); scene.step(0.5); {NAP} fire('{typ}', '{kind}', {{ seed: 3 }}); {NAP} const t0 = toStart(30); scene.step(1.2); {NAP}
          return {{ lance: '{typ}/{kind}', naTabela: !!has, entrou: window.on, comecou: t0, cam: scene.debugMatch().cam, legenda: document.querySelector('#cap').textContent }}; }})()"""})
        A.append({"shot": f"{out}/{typ}-{kind}-a.png"})
        A.append({"eval": f"""(async () => {{ let t = 0, cams = new Set(); const t0 = performance.now(); while (window.on === 'lance' && t < 4) {{ scene.step(0.25); t += 0.25; cams.add(scene.debugMatch().cam); {NAP} }} return {{ lance: '{typ}/{kind}', cams: [...cams] }}; }})()"""})
        A.append({"shot": f"{out}/{typ}-{kind}-b.png"})
        A.append({"eval": f"""(async () => {{ let t = 0; const t0 = performance.now(), cams = new Set(); while (!window.done && t < 90) {{ scene.step(0.5); t += 0.5; cams.add(scene.debugMatch().cam); {NAP} }}
          return {{ lance: '{typ}/{kind}', terminou: !!window.done, segundos: t, ms: Math.round(performance.now() - t0), cams: [...cams], placar: state.match.score, erros: (window.__err || []).splice(0) }}; }})()"""})
        A.append({"shot": f"{out}/{typ}-{kind}-c.png"})

path = ("dev/cenas.html" if mode == "cenas" else "dev/lances.html") + f"?level={level}" + ("" if home else "&fora") + "&limpo"
cmd = ["python3", os.path.join(root, "tools", "shot.py"), "--path", path, "--w", str(w), "--h", str(h), "--scale", "1.5", "--wait", "3000", "--out", f"{out}/zz-fim.png", "--actions", json.dumps(A)]
sys.exit(subprocess.call(cmd, cwd=root))
