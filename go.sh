mkdir -p report
for p in ab ah; do
  ( cd $p; echo "== $p"; npm install --no-audit --no-fund --silent 2>&1 | tail -5; cp package-lock.json ../report/$p-package-lock.json
    npm run -s build > b.txt 2>&1; echo "build $?"; tail -30 b.txt; ls -la main.js; npm test 2>&1 | grep -E "^# (pass|fail)|not ok"
    npx eslint src > ../report/$p-lint.txt 2>&1; echo "lint $?"; tail -4 ../report/$p-lint.txt; cp main.js ../report/$p-main.js; npm ls --depth 0 2>/dev/null )
done
V=1.16.2; curl -sL -o o.tgz https://github.com/obsidianmd/obsidian-releases/releases/download/v$V/obsidian-$V.tar.gz; mkdir app; tar xzf o.tgz -C app --strip-components 1; ls app | head -3
rm -rf vault; mkdir -p vault/.obsidian/plugins/{franco-to-arabic,arabic-text-repair} ~/.config/obsidian
cp ab/{main.js,manifest.json,styles.css} vault/.obsidian/plugins/franco-to-arabic/; cp ah/{main.js,manifest.json,styles.css} vault/.obsidian/plugins/arabic-text-repair/
echo '["franco-to-arabic","arabic-text-repair"]' > vault/.obsidian/community-plugins.json
echo "{\"vaults\":{\"a1b2c3d4e5f60718\":{\"path\":\"$PWD/vault\",\"ts\":1700000000000,\"open\":true}}}" > ~/.config/obsidian/obsidian.json
node files.mjs
npm init -y > /dev/null; npm install --silent --no-audit --no-fund playwright-core
xvfb-run -a -s "-screen 0 1280x860x24" app/obsidian --no-sandbox --disable-gpu --remote-debugging-port=9222 > obsidian.log 2>&1 &
sleep 12; node live.mjs 2>&1 | tee report/sum.txt; tail -5 obsidian.log
