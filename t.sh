mkdir -p ../out
( cd p && npm pack >/dev/null 2>&1 ); npm init -y >/dev/null; npm pkg set type=module; npm i typedoc typescript playwright ./p/typedoc-plugin-arabic-1.0.0.tgz >/dev/null 2>&1; npm ls typedoc typescript 2>&1 | tail -6
for l in ar en; do printf '{"compilerOptions":{"target":"es2022","module":"nodenext","strict":true,"skipLibCheck":true},"include":["index.ts"]}' > $l/tsconfig.json; done
npx typedoc --plugin typedoc-plugin-arabic --lang ar --name "متجر" --tsconfig ar/tsconfig.json --out d-ar ar/index.ts
npx typedoc --plugin typedoc-plugin-arabic --name "Shop" --tsconfig en/tsconfig.json --out d-en en/index.ts
npx typedoc --plugin typedoc-plugin-arabic --lang ar-EG --name "Shop" --tsconfig en/tsconfig.json --out d-eg en/index.ts
npx typedoc --lang ar --name "متجر" --tsconfig ar/tsconfig.json --out d-base ar/index.ts 2>&1 | tail -3
grep -o '<html[^>]*>' d-ar/index.html d-en/index.html d-eg/index.html; grep -o '<[a-z0-9]* dir="[a-z]*"' d-en/index.html d-ar/index.html | sort | uniq -c
timeout 100 npx playwright install --with-deps chromium >/dev/null 2>&1; timeout 120 node shot.mjs
cp d-ar/classes/LimitedCache.html ../out/cache.html; cp d-en/index.html ../out/index-en.html; diff <(sed "s/<link rel=.stylesheet. href=.assets.arabic.css.>//" d-en/assets/style.css) d-base/assets/style.css >/dev/null && echo style-same
true
