exec 2>&1
set -x
cd "$GITHUB_WORKSPACE" 2>/dev/null; W=$PWD
git clone -q https://github.com/CrazyChaoz/coco-r-js /tmp/coco && cd /tmp/coco && git checkout -q 4957cffc1dc8c92293c67f8da61f200fc826b287
sed -i 's/Int8Array/Uint8Array/g' Scanner.ts
npm install --silent --no-audit --no-fund 2>&1 | tail -2
npx tsc -v; npx tsc 2>&1 | head -5
cd $W; set +x
echo "== Coco/R for TypeScript"
node /tmp/coco/Coco.js ./src/Amount.atg -frames ./frames -o ./src
ls -la src
echo "== compile"
/tmp/coco/node_modules/.bin/tsc --target es2020 --module commonjs --lib es2020 --outDir js src/*.ts 2>&1 | head -30
echo "== tests"
[ -f js/Words.js ] && node test/run.js 2>&1 | head -120
mkdir -p ../out/src; cp src/Parser.ts src/Scanner.ts ../out/src/ 2>/dev/null; cp -r js ../out/js 2>/dev/null
echo "== the grammar with the original Coco/R for Java"
curl -s -o /tmp/Coco.jar https://ssw.jku.at/Research/Projects/Coco/Java/Coco.jar; curl -s -o /tmp/Scanner.frame https://ssw.jku.at/Research/Projects/Coco/Java/Scanner.frame; curl -s -o /tmp/Parser.frame https://ssw.jku.at/Research/Projects/Coco/Java/Parser.frame
mkdir -p /tmp/j && (printf '\xef\xbb\xbf'; cat src/Amount.atg) > /tmp/j/Amount.atg; java -jar /tmp/Coco.jar /tmp/j/Amount.atg -frames /tmp | tail -20
exit 0
