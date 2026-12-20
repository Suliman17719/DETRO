#!/usr/bin/env bash
# One-time setup: vendors the LibreDWG WebAssembly reader so DETRO can open .dwg files.
# Requires Node.js. Run from the repo root, then commit the new "vendor" folder.
# NOTE: LibreDWG is GPL-3.0 licensed; see vendor/libredwg/NOTICE.txt.
set -e
VER=0.9.0
rm -rf vendor/libredwg .tmp-dwg && mkdir -p vendor/libredwg .tmp-dwg
(cd .tmp-dwg && npm init -y >/dev/null && npm install @mlightcad/libredwg-web@$VER)
PKG=.tmp-dwg/node_modules/@mlightcad/libredwg-web
cp -r $PKG/dist vendor/libredwg/dist
cp -r $PKG/wasm vendor/libredwg/wasm
ENTRY=$(node -e "const p=require('./$PKG/package.json');console.log((p.module||p.main||'dist/libredwg-web.js').replace(/^\.\//,''))")
echo "export * from './$ENTRY';" > vendor/libredwg/loader.js
cp $PKG/LICENSE* vendor/libredwg/ 2>/dev/null || true
echo "Contains @mlightcad/libredwg-web $VER (based on GNU LibreDWG, GPL-3.0). Source: https://github.com/mlightcad/libredwg-web" > vendor/libredwg/NOTICE.txt
rm -rf .tmp-dwg
echo "Done. Commit the vendor/ folder."
