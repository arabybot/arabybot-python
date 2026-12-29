set -x
cd /usr/src/app
npm install --no-save /p/nodebb-plugin-arabybot-1.0.0.tgz /p/nodebb-plugin-fix-arabic-text-1.0.0.tgz 2>&1 | tail -3
./nodebb setup 2>&1 | tail -4
node -e 'const f=require("fs"),c=JSON.parse(f.readFileSync("config.json"));c.arabybot={api:"http://127.0.0.1:9000/"};f.writeFileSync("config.json",JSON.stringify(c))'
./nodebb activate nodebb-plugin-arabybot; ./nodebb activate nodebb-plugin-fix-arabic-text
./nodebb build 2>&1 | tail -4
exec node app.js
