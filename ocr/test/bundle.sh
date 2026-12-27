#!/bin/bash
# Installs the packed package in an empty project, builds a page with Vite and checks the types.
set -euo pipefail
pack="$PWD/$(npm pack --silent)"; trap 'rm -f "$pack"' EXIT
folder=$(mktemp -d); cd "$folder"
npm init -y > /dev/null; npm pkg set type=module > /dev/null
npm install --silent --no-fund --no-audit "$pack" vite@7 typescript@5
npx arabic-ocr-files public/ocr
echo '<!doctype html><script type="module" src="/main.ts"></script>' > index.html
cat > main.ts <<'TS'
import { read, type Result } from 'arabic-ocr';
const picture = document.querySelector('img')!;
const result: Result = await read(picture, picture.naturalWidth, picture.naturalHeight, { base: '/ocr/' });
document.body.append(result.text);
TS
npx tsc --noEmit --strict --target es2022 --module esnext --moduleResolution bundler --lib es2022,dom main.ts
npx vite build --target es2022 --logLevel warn
ls dist/ocr dist/assets
node -e "import('arabic-ocr').then((m) => { if (typeof m.read !== 'function') process.exit(1); console.log('imports on a server too'); })"
