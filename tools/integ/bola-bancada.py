#!/usr/bin/env python3
"""A bola na mão não gira, conferido na cena de verdade (dev/cenas.html): em cada cena de corte, anda em passos de 0,5 s e compara o giro da bola
enquanto ela está segura (ballMesh.held).   python3 -I tools/integ/bola-bancada.py <raiz> [nível=4] [416 537]"""
import json, os, subprocess, sys
root = sys.argv[1]; level = int(sys.argv[2]) if len(sys.argv) > 2 else 4
w, h = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (416, 537)
out = f"out/integracao/bola-nivel{level}-{w}x{h}"
JS = """(async () => {
  for (let i = 0; i < 600 && !window.ready; i++) await new Promise((r) => setTimeout(r, 200));
  const nap = () => new Promise((r) => setTimeout(r, 0)), res = {}, err = [];
  addEventListener('error', (e) => err.push(String(e.message))); addEventListener('unhandledrejection', (e) => err.push('rejeição: ' + String(e.reason && e.reason.message || e.reason).slice(0, 200)));
  for (const [name, data] of [['entrance', {}], ['halftime', {}], ['fulltime', { result: 'D' }], ['card', {}], ['goal', {}]]) {
    setup({ level: %d }); scene.step(0.3); await nap(); fire(name, data); await nap(); const t0 = toStart(30);
    const b = scene.match.ballMesh; let held = 0, spun = 0, n = 0, last = null, t = 0, moved = 0, lastP = null;
    while (!window.done && t < 45) {
      scene.step(0.5); t += 0.5; n++; const q = b.mesh.quaternion, p = b.mesh.position, key = [q.x, q.y, q.z, q.w].map((v) => v.toFixed(4)).join();
      if (b.held) { held++; if (last !== null && key !== last) spun++; if (lastP !== null && Math.hypot(p.x - lastP[0], p.y - lastP[1], p.z - lastP[2]) > 0.05) moved++; last = key; lastP = [p.x, p.y, p.z]; } else { last = null; lastP = null; }
      if (n %% 4 === 0) await nap();
    }
    res[name] = { comecou: t0, passos: n, terminou: !!window.done, bolaSegura: held, andouSegura: moved, girouSegura: spun };
  }
  return { nivel: scene.match.level, temHeld: 'held' in scene.match.ballMesh, cenas: res, erros: err };
})()""" % level
A = [{"eval": JS}]
cmd = ["python3", os.path.join(root, "tools", "shot.py"), "--path", f"dev/cenas.html?level={level}&limpo", "--w", str(w), "--h", str(h), "--scale", "1", "--wait", "3000", "--out", f"{out}/fim.png", "--actions", json.dumps(A)]
sys.exit(subprocess.call(cmd, cwd=root))
