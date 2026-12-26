#!/bin/bash
# copia a simulação e os testes para DIR e injeta o medidor de gols esperados
SRC=$1; DIR=$2
rm -rf "$DIR"; mkdir -p "$DIR/js"
cp -r "$SRC/js/sim" "$DIR/js/sim"; cp -r "$SRC/tests" "$DIR/tests"
bash "$(dirname "$0")"/hook.sh "$DIR"
