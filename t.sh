mkdir -p ../out
echo "== C sharp"; docker run -v "$PWD:/w" -w /w/cs mcr.microsoft.com/dotnet/sdk:8.0 dotnet run 2>&1 | tail -12
echo "== web engines"; npm init -y >/dev/null 2>&1; npm i phaser@3 pixi.js@8 playwright 2>&1 | tail -2; npx playwright install --with-deps chromium 2>&1 | tail -1; timeout 120 node web.mjs
echo "== LOVE"; sudo apt-get install -y love xvfb libgl1-mesa-dri libasound2-dev libx11-dev libxrandr-dev libxi-dev libgl1-mesa-dev libglu1-mesa-dev libxcursor-dev libxinerama-dev libwayland-dev libxkbcommon-dev 2>&1 | tail -1
cp arabic_line.lua title.fnt title.png pixel.fnt pixel.png lv/; timeout 60 xvfb-run -a -s "-screen 0 800x600x24" love lv 2>&1 | tail -5; find ~/.local/share/love -name '*.png' -exec cp {} ../out/ \;
echo "== raylib"; curl -sL -o r.tgz https://github.com/raysan5/raylib/releases/download/5.5/raylib-5.5_linux_amd64.tar.gz; tar xzf r.tgz; gcc -std=c99 -Wall ray.c -I raylib-5.5_linux_amd64/include raylib-5.5_linux_amd64/lib/libraylib.a -lm -lpthread -ldl -lGL -lX11 -o ray 2>&1 | tail -5; timeout 60 xvfb-run -a -s "-screen 0 800x600x24" ./ray 2>&1 | grep -iE 'raylib [0-9]|FONT|error|warn' | tail -12; cp raylib.png ../out/
ls -la ../out
true
