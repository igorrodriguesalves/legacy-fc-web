#!/bin/bash
grep -q __xg "$1/js/sim/engine.js" || sed -i 's|^export function resolvePossession(rng, sides, injuryFactor = \[1, 1\].*) {|&\n  if (arguments.length > 2 \&\& globalThis.__xg) globalThis.__xg(sides);|' "$1/js/sim/engine.js"
grep -c __xg "$1/js/sim/engine.js"
