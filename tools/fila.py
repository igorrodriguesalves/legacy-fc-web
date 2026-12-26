"""Fila de navegadores da máquina de desenvolvimento.

A máquina tem 2 núcleos e desenha o 3D por software. Com muitas frentes abrindo o Chrome ao mesmo tempo, todas ficam
lentas e a memória acaba. `vaga()` espera uma das N vagas e a segura até o processo terminar (a vaga se solta sozinha,
mesmo se o processo for morto). Uso:

    from fila import vaga
    _vaga = vaga()          # antes de abrir o navegador; guarde a referência até o fim

A fila é JUSTA: cada um pega um bilhete ao chegar e entra por ordem de chegada (antes, quem perguntava primeiro levava).
Quem está fechando uma publicação passa na frente (FILA_PRIO=publicar no ambiente), mas ocupa no máximo N-1 vagas
enquanto houver outra frente esperando, para ninguém ficar parado.

SHOT_VAGAS=0 desliga a fila; SHOT_VAGAS=6 muda o número de vagas. FILA_BASE muda o lugar dos arquivos (para teste).
"""
import fcntl, os, sys, time

BASE = os.environ.get("FILA_BASE", "/tmp/legacyfc")
DIR = BASE + "-fila"


def _tranca(i):
    return f"{BASE}-navegador-{i}.lock"


def _vivo(pid):
    try:
        os.kill(pid, 0)
    except ProcessLookupError:
        return False
    except OSError:
        return True
    try:                                   # processo que já terminou e só espera o pai recolher não segura vaga
        with open(f"/proc/{pid}/stat") as f:
            return f.read().rsplit(")", 1)[1].split()[0] != "Z"
    except (OSError, IndexError):
        return True


def _prio():
    return 0 if os.environ.get("FILA_PRIO", "").strip().lower() in ("0", "publicar", "alta") else 1


def _bilhetes():
    """Quem está esperando, em ordem (prioridade, chegada). Apaga o bilhete de processo que morreu."""
    out = []
    try:
        nomes = os.listdir(DIR)
    except OSError:
        return out
    for nm in nomes:
        p = nm.split("-")
        if len(p) != 4 or p[0] != "b":
            continue
        try:
            pr, pid = int(p[1]), int(p[3])
        except ValueError:
            continue
        if not _vivo(pid):
            try:
                os.unlink(os.path.join(DIR, nm))
            except OSError:
                pass
            continue
        out.append((pr, p[2], pid, nm))
    out.sort()
    return out


def _com_a_publicacao(n):
    """Quantas vagas estão agora com processos de prioridade (vivos)."""
    k = 0
    for i in range(n):
        try:
            with open(os.path.join(DIR, f"vaga-{i}")) as g:
                pr, pid = g.read().split()
            if int(pr) == 0 and _vivo(int(pid)):
                k += 1
        except (OSError, ValueError):
            pass
    return k


def vaga(n=3):
    n = int(os.environ.get("SHOT_VAGAS", n))
    if n <= 0:
        return None
    os.makedirs(DIR, exist_ok=True)
    pr = _prio()
    eu = f"b-{pr}-{time.time_ns():020d}-{os.getpid()}"
    bilhete = os.path.join(DIR, eu)
    open(bilhete, "w").close()
    t0, avisou = time.time(), False
    try:
        while True:
            fila = _bilhetes()
            if not any(b[3] == eu for b in fila):      # limparam o meu bilhete: refaz e volta para a fila
                open(bilhete, "w").close()
                fila = _bilhetes()
            outros = any(b[0] != 0 for b in fila)      # há frente comum esperando?
            cheia = _com_a_publicacao(n) >= n - 1
            vez = None
            for b in fila:
                if b[0] == 0 and cheia and outros:     # a publicação não leva a última vaga com gente esperando
                    continue
                vez = b
                break
            if vez is not None and vez[3] == eu:
                for i in range(n):
                    f = open(_tranca(i), "w")
                    try:
                        fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
                    except OSError:
                        f.close()
                        continue
                    try:
                        with open(os.path.join(DIR, f"vaga-{i}"), "w") as g:
                            g.write(f"{pr} {os.getpid()}")
                    except OSError:
                        pass
                    if avisou:
                        print(f"[fila] vaga {i} depois de {time.time() - t0:.0f} s", file=sys.stderr, flush=True)
                    return f
            if not avisou:
                na_frente = sum(1 for b in fila if b[3] != eu and (b[0], b[1]) < (pr, eu.split('-')[2]))
                print(f"[fila] {n} navegadores na máquina e {na_frente} na sua frente; esperando a vez, por ordem de chegada "
                      "(rode com tempo limite folgado)...", file=sys.stderr, flush=True)
                avisou = True
            time.sleep(1.0)
    finally:
        try:
            os.unlink(bilhete)
        except OSError:
            pass


def chrome():
    """Chrome a usar nos testes: a variável CHROME, senão o do sistema, senão None (o Chromium do próprio Playwright)."""
    c = os.environ.get("CHROME")
    if c:
        return c
    return "/usr/bin/google-chrome" if os.path.exists("/usr/bin/google-chrome") else None
