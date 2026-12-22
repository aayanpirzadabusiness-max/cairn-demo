#!/bin/sh
# Builds the 3D viewer (three.js r188, tree-shaken) into site/vendor/cairn3d.js.
# Needs a folder with three@0.188.0 and esbuild installed: BUILD_DIR (default /tmp/build).
set -e
B=${BUILD_DIR:-/tmp/build}; HERE=$(cd "$(dirname "$0")" && pwd); OUT="$HERE/../../site/vendor/cairn3d.js"
mkdir -p "$(dirname "$OUT")"; cp "$HERE/cairn3d.src.js" "$B/cairn3d.src.js"
cd "$B" && npx esbuild cairn3d.src.js --bundle --format=esm --minify --target=es2019 --legal-comments=none --outfile="$OUT" --log-level=warning
ls -la "$OUT"
