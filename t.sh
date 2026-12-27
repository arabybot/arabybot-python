npm i --no-audit --no-fund @keymanapp/kmc@18.0.255 playwright 2>&1 | tail -2
npx kmc --version
npx kmc build arabizi/arabizi.kpj 2>&1 | tail -40
ls -l arabizi/build
mkdir -p ../out/build; cp arabizi/build/* ../out/build/
npx playwright install --with-deps chromium > /dev/null 2>&1
node test.mjs
