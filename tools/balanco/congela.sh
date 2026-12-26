#!/bin/bash
# Congela js/sim e tests numa pasta, para medir sem que a edição de outra frente mude o lote no meio.
#   bash tools/balanco/congela.sh . /tmp/balanco/antes
SRC=$1; DIR=$2
rm -rf "$DIR"; mkdir -p "$DIR/js"
cp -r "$SRC/js/sim" "$DIR/js/sim"; cp -r "$SRC/tests" "$DIR/tests"
echo "congelado em $DIR: $(cat "$DIR"/js/sim/*.js | md5sum | cut -c1-8)"
