#!/usr/bin/env bash
# Fila de trabalhos pesados da máquina de desenvolvimento (2 núcleos): bateria de testes inteira, lotes de campanha,
# harness longo. No máximo N ao mesmo tempo (VEZ_VAGAS, padrão 2), com prioridade baixa. A vaga se solta sozinha quando
# o comando termina (ou é morto). Uso:
#     tools/vez.sh node --test tests/
#     tools/vez.sh node tests/batch.mjs 24 9
N=${VEZ_VAGAS:-2}
[ "$#" -gt 0 ] || { echo "uso: tools/vez.sh <comando> [argumentos]" >&2; exit 2; }
avisou=
while true; do
  for i in $(seq 0 $((N - 1))); do
    exec {fd}>"/tmp/legacyfc-pesado-$i.lock"
    if flock -n "$fd"; then
      [ -n "$avisou" ] && echo "[fila] vaga $i liberada, começando" >&2
      exec nice -n 10 "$@"
    fi
    exec {fd}>&-
  done
  if [ -z "$avisou" ]; then echo "[fila] $N trabalhos pesados já rodando na máquina; esperando a vez (rode com tempo limite folgado)..." >&2; avisou=1; fi
  sleep 2
done
