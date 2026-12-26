"""Fila de navegadores da máquina de desenvolvimento.

A máquina tem 2 núcleos e desenha o 3D por software. Com muitas frentes abrindo o Chrome ao mesmo tempo, todas ficam
lentas e a memória acaba. `vaga()` espera uma das N vagas e a segura até o processo terminar (a vaga se solta sozinha,
mesmo se o processo for morto). Uso:

    from fila import vaga
    _vaga = vaga()          # antes de abrir o navegador; guarde a referência até o fim

SHOT_VAGAS=0 desliga a fila; SHOT_VAGAS=6 muda o número de vagas.
"""
import fcntl, os, sys, time


def vaga(n=3):
    n = int(os.environ.get("SHOT_VAGAS", n))
    if n <= 0:
        return None
    t0, avisou = time.time(), False
    while True:
        for i in range(n):
            f = open(f"/tmp/legacyfc-navegador-{i}.lock", "w")
            try:
                fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
                if avisou:
                    print(f"[fila] vaga {i} depois de {time.time() - t0:.0f} s", file=sys.stderr, flush=True)
                return f
            except OSError:
                f.close()
        if not avisou:
            print(f"[fila] {n} navegadores já abertos na máquina; esperando a vez (rode com tempo limite folgado, 600 s)...", file=sys.stderr, flush=True)
            avisou = True
        time.sleep(1.5)
