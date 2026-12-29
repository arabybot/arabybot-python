import sys,json,re,time
from playwright.sync_api import sync_playwright as P
out='out/'
def info(p,n):
    d=p.evaluate("""()=>({dir:getComputedStyle(document.body).direction,html:document.documentElement.dir,lang:document.documentElement.lang,title:document.title,t:document.body.innerText})""")
    t=d.pop('t'); a=len(re.findall('[\u0600-\u06ff]+',t)); e=len(re.findall('[A-Za-z]{3,}',t)); d.update(ar=a,en=e,english=sorted(set(re.findall('[A-Za-z]{3,}',t)))[:40])
    print(n,json.dumps(d,ensure_ascii=False),flush=True); p.screenshot(path=out+n+'.png')
with P() as pw:
    b=pw.chromium.launch(); which=sys.argv[1]
    c=b.new_context(viewport={'width':1360,'height':860},locale='ar-EG',device_scale_factor=1.5); p=c.new_page(); p.set_default_timeout(45000)
    def go(u,n):
        try: p.goto(u,wait_until='networkidle'); info(p,n)
        except Exception as x: print(n,'FAILED',str(x)[:300],flush=True)
    if which=='doli':
        B='http://localhost:8081'
        go(B+'/','doli-login'); p.fill('input[name=username]','admin'); p.fill('input[name=password]','Trial12345'); p.click('input[type=submit]'); p.wait_for_load_state('networkidle'); info(p,'doli-home')
        go(B+'/compta/facture/card.php?facid=1','doli-invoice'); go(B+'/compta/facture/list.php','doli-list'); go(B+'/product/list.php','doli-products'); go(B+'/societe/list.php?type=c','doli-customers')
    if which=='aka':
        B='http://localhost:8082'
        go(B+'/auth/login','aka-login'); p.fill('input[name=email]','admin@example.com'); p.fill('input[name=password]','Trial12345'); p.click('button[type=submit]'); p.wait_for_timeout(9000); print(p.url); info(p,'aka-home')
        for u,n in (('/1','aka-dash'),('/1/sales/invoices','aka-invoices'),('/1/sales/invoices/create','aka-new'),('/1/common/items','aka-items'),('/1/common/reports','aka-reports')): go(B+u,n)
        try:
            go(B+'/1/sales/invoices','aka-invoices'); ids=p.evaluate("()=>[...document.querySelectorAll('a,tr')].map(e=>e.getAttribute('href')||e.getAttribute('data-href')||'').filter(h=>/invoices\\/\\d+$/.test(h)).slice(0,3)"); print(ids)
            if ids:
                u=ids[0] if ids[0].startswith('http') else B+ids[0]; go(u,'aka-invoice'); r=c.request.get(u+'/pdf'); print('pdf',r.status,r.headers.get('content-type')); open(out+'aka.pdf','wb').write(r.body())
        except Exception as x: print('aka pdf',str(x)[:300])
    if which=='ospos':
        B='http://localhost:80'
        go(B+'/login','ospos-login')
        if p.locator('text=Initialize').count(): p.click('button:has-text("Initialize"), a:has-text("Initialize"), input[value=Initialize]'); p.wait_for_timeout(45000); go(B+'/login','ospos-login')
        p.fill('input[name=username]','admin'); p.fill('input[name=password]','pointofsale'); p.click('button[name=login-button], button[type=submit], input[type=submit]'); p.wait_for_timeout(8000); print(p.url); info(p,'ospos-home')
        if 'login' in p.url:
            go(B+'/login','ospos-login2'); p.fill('input[name=username]','admin'); p.fill('input[name=password]','pointofsale'); p.click('button[name=login-button], button[type=submit], input[type=submit]'); p.wait_for_timeout(8000); print(p.url); info(p,'ospos-home')
        for u,n in (('/sales','ospos-sales'),('/items','ospos-items'),('/customers','ospos-customers'),('/reports','ospos-reports'),('/config','ospos-config')): go(B+u,n)
        try:
            go(B+'/sales','ospos-sales'); p.click('#item'); p.keyboard.type('1001',delay=60); p.wait_for_timeout(1500); p.keyboard.press('Enter'); p.wait_for_timeout(3000); info(p,'ospos-cart')
            p.click('#add_payment_button'); p.wait_for_timeout(3000); info(p,'ospos-paid'); p.click('#finish_sale_button, #finish_invoice_quote_button'); p.wait_for_timeout(4000); info(p,'ospos-receipt')
        except Exception as x: print('sale',str(x)[:400])
    b.close()
