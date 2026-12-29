mkdir -p ../out
npm init -y >/dev/null; npm pkg set type=module; npm i datocms-plugin-sdk@3.1.0 esbuild@0.28.2 penpal@4.1.1 playwright fix-arabic-text >/dev/null 2>&1; npm ls 2>&1 | head -9
( cd b && node --test --test-reporter=tap test/*.test.js | grep -E '^not ok|^# (pass|fail)'; npx esbuild src/main.js --bundle --minify --format=esm --target=es2022 --outdir=dist && cp index.html dist/ ) 2>&1
( cd h && node --test --test-reporter=tap test/*.test.js | grep -E '^not ok|^# (pass|fail)'; npx esbuild src/main.js --bundle --minify --format=esm --target=es2022 --outdir=dist && cp index.html dist/ ) 2>&1
npx esbuild host/host.js --bundle --format=iife --outfile=host/host.bundle.js 2>&1 | tail -2
timeout 200 npx playwright install --with-deps chromium firefox >/dev/null 2>&1; sudo apt-get install -y fonts-inter fonts-noto-core >/dev/null 2>&1; mkdir -p ~/.config/fontconfig; printf '<?xml version="1.0"?><fontconfig><alias binding="strong"><family>system-ui</family><prefer><family>Inter</family><family>Noto Sans Arabic</family></prefer></alias></fontconfig>' > ~/.config/fontconfig/fonts.conf; fc-match system-ui
timeout 240 node t.mjs
mkdir -p ../out/b ../out/h; node art.mjs; cp b/dist/* ../out/b/; cp h/dist/* ../out/h/; ls -la b/dist h/dist
true
