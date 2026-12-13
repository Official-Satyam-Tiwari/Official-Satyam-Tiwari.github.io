#!/bin/sh
# Concatenate the numbered feature files into js/bundle.js (loaded by index.html).
# Run after editing any js/NN-*.js file:  sh js/build.sh
cd "$(dirname "$0")" && for f in [0-9][0-9]-*.js; do cat "$f"; printf ';\n'; done > bundle.js
