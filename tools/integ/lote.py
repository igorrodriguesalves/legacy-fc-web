#!/usr/bin/env python3
"""Roda vários comandos de navegador em fila, um de cada vez, segurando UMA vaga da fila da máquina o tempo todo.
  python3 tools/integ/lote.py <raiz-com-tools/fila.py> <arquivo.json>      arquivo: [{"nome": "...", "cmd": [...], "log": "caminho", "limite": 1800, "cwd": "..."}]
Cada comando roda com SHOT_VAGAS=0 (a vaga é a deste processo). Grava o código de saída no fim de cada log e um resumo em <arquivo>.resumo."""
import json, os, subprocess, sys, time
sys.path.insert(0, os.path.join(sys.argv[1], "tools"))
from fila import vaga
jobs = json.load(open(sys.argv[2]))
t0 = time.time()
_v = vaga()
print(f"[lote] vaga depois de {time.time() - t0:.0f} s", flush=True)
env = dict(os.environ, SHOT_VAGAS="0")
out = []
for j in jobs:
    t = time.time()
    os.makedirs(os.path.dirname(j["log"]), exist_ok=True)
    with open(j["log"], "w") as f:
        try:
            code = subprocess.call(j["cmd"], stdout=f, stderr=subprocess.STDOUT, env=env, cwd=j.get("cwd"), timeout=j.get("limite", 1800))
        except subprocess.TimeoutExpired:
            code = "tempo esgotado"
            subprocess.call(["pkill", "-f", "--", " ".join(j["cmd"][:3])])
        f.write(f"exit {code}\n")
    line = f"{j['nome']}: saída {code}, {time.time() - t:.0f} s"
    out.append(line); print("[lote]", line, flush=True)
    open(sys.argv[2] + ".resumo", "w").write("\n".join(out) + "\n")
