mkdir -p ../out
sudo apt-get install -y fonts-noto-core 2>&1 | tail -1
npm init -y >/dev/null 2>&1; npm i phaser@latest playwright 2>&1 | tail -2; npx playwright install --with-deps chromium 2>&1 | tail -1; timeout 120 node web.mjs
ls -la ../out
true
