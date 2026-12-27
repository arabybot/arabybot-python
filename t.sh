set -x
O=$PWD/../out; R=$PWD; git clone -q https://github.com/openobserve/openobserve-docs.git /tmp/d; cd /tmp/d; git checkout -q 8de5aa4; git config user.name x; git config user.email x@example.com; git am $R/oo.patch 2>&1 | tail -1
npm i -g pnpm@11.9.0 2>&1 | tail -1; pnpm install --frozen-lockfile 2>&1 | tail -3
pnpm check:seo 2>&1 | tail -5; echo "seo ${PIPESTATUS[0]}"
( time pnpm build ) 2>&1 | tail -25; echo "build ${PIPESTATUS[0]}"
F=$(find out -path '*whatsapp-alerts*' -name '*.html' | head -1); echo "$F"; cp $F $O/wa.html
python3 - "$F" <<'P'
import re,sys
s=open(sys.argv[1]).read(); print(len(s),re.findall('<title>[^<]*',s)[:1],re.findall('<meta name="description"[^>]*>',s)[:1])
for a in re.findall(r'<a [^>]*href="https://(?:arabybot|developers\.facebook)[^>]*>',s): print(a[:200])
P
npx -y playwright@1.61 install --with-deps chromium 2>&1 | tail -1
( cd out; mkdir -p /tmp/w && ln -s $PWD /tmp/w/docs; cd /tmp/w; python3 -m http.server 8099 >/dev/null 2>&1 & ); sleep 2
cat > /tmp/s.mjs <<'P'
import {chromium} from 'playwright'; const b=await chromium.launch(); for(const [n,w] of [['wide',1280],['phone',390]]){const p=await b.newPage({viewport:{width:w,height:1000}}); await p.goto('http://127.0.0.1:8099/docs/user-guide/account-administration/management/whatsapp-alerts/'); await p.waitForTimeout(2500); if(n==='wide'){ await p.getByRole('tab',{name:'ArabyBot'}).first().click().catch(e=>console.log(String(e).slice(0,100)));} await p.screenshot({path:process.env.O+'/'+n+'.png',fullPage:true}); await p.close()} await b.close()
P
mkdir -p /tmp/pw; cd /tmp/pw; npm i playwright@1.61 2>&1 | tail -1; cp /tmp/s.mjs .; O=$O node s.mjs
