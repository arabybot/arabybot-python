sudo apt-get update -q >/dev/null 2>&1; sudo apt-get install -y fonts-noto-core 2>&1 | tail -1
for f in NotoNaskhArabic NotoSansArabic NotoKufiArabic; do cp "$(find /usr/share/fonts -name "$f-Regular.ttf" | head -1)" $f.ttf; done; ls -la *.ttf
npm init -y >/dev/null 2>&1; npm i playwright 2>&1 | tail -1; npx playwright install --with-deps chromium 2>&1 | tail -1; timeout 100 node a.mjs
true
