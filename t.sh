O=$PWD/../out; mkdir -p $O/s; cd "$(dirname "$0")"; export W=$HOME/edition; mkdir -p $W; cp sayings.xml bad.xml $W/
mkdir -p $W/.vscode; echo '{"editor.unicodeHighlight.ambiguousCharacters": false, "editor.minimap.enabled": false, "chat.disableAIFeatures": true, "editor.wordWrap": "on"}' > $W/.vscode/settings.json
( curl -sL -o code.tgz 'https://update.code.visualstudio.com/latest/server-linux-x64-web/stable' -w '%{http_code} %{size_download}\n'; mkdir vs; tar xzf code.tgz -C vs --strip-components=1; ls vs vs/bin; vs/bin/code-server --version; vs/bin/code-server --accept-server-license-terms --install-extension raffazizzi.sxml ) > $O/sum.txt 2>&1
npm i playwright > /dev/null 2>&1; npx playwright install --with-deps chromium > /dev/null 2>&1; sudo apt-get install -y -qq fonts-noto-core > /dev/null 2>&1
( nohup vs/bin/code-server --accept-server-license-terms --without-connection-token --host 127.0.0.1 --port 8001 > srv.log 2>&1 < /dev/null & ); sleep 6
node shot.mjs >> $O/sum.txt 2>&1; tail -5 srv.log >> $O/sum.txt; true
