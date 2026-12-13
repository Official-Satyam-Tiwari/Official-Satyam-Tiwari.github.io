#!/bin/sh
# Concatenate source files into the bundles the pages load. Run after editing any of them:
#   sh js/build.sh
cd "$(dirname "$0")/.." || exit 1
cat_js() { out=$1; shift; for f in "$@"; do cat "$f"; printf ';\n'; done > "$out"; }
cat_js js/bundle.js js/[0-9][0-9]-*.js
cat_js papers/ds/bundle.js papers/ds/physics.js papers/ds/page.js js/13-theme-panel.js
cat_js papers/dsmlaa/bundle.js papers/dsmlaa/explain.js papers/dsmlaa/viz.js papers/dsmlaa/page.js js/13-theme-panel.js
# js/bundle.js        -> index.html
# papers/ds/bundle.js -> papers/ds-coincidences.html (ds/worker.js stays separate)
# papers/dsmlaa/bundle.js -> papers/ds-mlaa.html (loaded with defer, after KaTeX)
