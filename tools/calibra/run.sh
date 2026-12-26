#!/bin/bash
# run.sh lab|camp arquivo args…  (guarda a tabela em out/calibragem)
k=$1; o="$(dirname "$0")/../../out/calibragem/$2"; shift 2
node "$(dirname "$0")/$k.mjs" "$@" | tee -a $o
