#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

FILES="manifest.json content.js shared.js popup.html popup.css popup.js icons fonts"
rm -rf dist build
mkdir -p dist build/firefox build/chromium

cp -r $FILES build/firefox/
cp -r $FILES build/chromium/

python3 - <<'PY'
import json
p = 'build/chromium/manifest.json'
m = json.load(open(p))
m.pop('browser_specific_settings', None)
json.dump(m, open(p, 'w'), indent=2)
PY

(cd build/firefox && zip -qr ../../dist/chess-arrows-plus-firefox.zip .)
(cd build/chromium && zip -qr ../../dist/chess-arrows-plus-chromium.zip .)
rm -rf build
echo "Built dist/chess-arrows-plus-firefox.zip and dist/chess-arrows-plus-chromium.zip"
