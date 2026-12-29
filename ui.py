# the module as a person sees it: the settings, the messages, the button, the log, in three languages
import subprocess,sys,re
from playwright.sync_api import sync_playwright
V=sys.argv[1]; B='http://localhost:80'+V; C='d'+V
def sh(*a): return subprocess.run(['docker','exec','-u','www-data',C,'php','/tmp/ui.php',*a],capture_output=True,text=True).stdout
ids=re.findall(r'invoice (\d+)',sh()); print('drafts',ids)
S=B+'/custom/arabybotwhatsapp/admin/setup.php'
def shown(p): return ' / '.join(x.strip() for x in p.locator('.jnotify-message, .ok, .error, .warning, .jGrowl-message').all_inner_texts() if x.strip())[:400]
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome'); x=b.new_context(viewport={'width':1360,'height':1000}); p=x.new_page(); errs=[]; p.on('pageerror',lambda e:errs.append(str(e)[:200]))
    p.goto(B+'/index.php'); p.fill('#username','admin'); p.fill('#password','Trial12345'); p.click('input[type=submit]'); p.wait_for_load_state(); print('in',p.title())
    p.goto(S); p.screenshot(path=f'out/{V}-1-start.png',full_page=True)
    p.fill('input[name=api_key]','wrong'); p.click('input[name=save]'); p.wait_for_load_state(); print('bad key:',shown(p))
    p.fill('input[name=api_key]','abk_not_this_one'); p.fill('input[name=hours]','0-24'); p.click('input[name=save]'); p.wait_for_load_state(); print('unknown key:',p.locator('body').inner_text().count('The send key is not right.'))
    p.fill('input[name=api_key]','abk_for_the_trial'); p.fill('input[name=before]','5, 2'); p.click('input[name=save]'); p.wait_for_load_state(); print('saved:',shown(p),'| days',p.input_value('input[name=before]'),'| key box',repr(p.input_value('input[name=api_key]')),p.get_attribute('input[name=api_key]','placeholder')); p.screenshot(path=f'out/{V}-2-connected.png',full_page=True)
    p.goto(S+'?tab=messages'); print('chosen by themselves',p.input_value('select[name=invoice_new_ar]'),p.input_value('select[name=shipment_new_en]'),'| fields',[p.input_value(f'select[name=invoice_new_f{i}]') for i in range(4) if p.locator(f'select[name=invoice_new_f{i}]').count()])
    for e in ('invoice_new','invoice_reminder','invoice_overdue','invoice_paid','proposal_new'): p.check(f'input[name={e}_on]')
    p.click('input[name=save]'); p.wait_for_load_state(); print('rules:',shown(p),'| on',p.locator('input[type=checkbox]:checked').count())
    p.fill('input[name=phone]','+212 6 00 00 00 01'); p.click('input[type=submit].small'); p.wait_for_load_state(); print('test:',shown(p))
    for i,n in zip(ids,('good','refused')):
        p.goto(f'{B}/compta/facture/card.php?facid={i}'); p.locator('a.butAction',has_text=re.compile('^\\s*(Valider|Validate)\\s*$',re.I)).first.click(); p.wait_for_load_state(); p.wait_for_timeout(900); p.screenshot(path=f'out/{V}-3-{n}-valid.png')
        p.locator('.ui-dialog-buttonset button').first.click(); p.wait_for_load_state(); p.wait_for_timeout(2500); print('validated:',shown(p),'|',p.locator('.refid').first.inner_text().split('\n')[0]); p.goto(f'{B}/compta/facture/card.php?facid={i}')
        g=p.locator('a[href*="action=arabybotsend"]'); print(n,'button',g.count()); p.screenshot(path=f'out/{V}-4-{n}-card.png',full_page=True)
        g.first.click(); p.wait_for_load_state(); p.wait_for_timeout(800); print('asks:',p.locator('.ui-dialog, .confirmmessage, .confirmquestions, table.valid').first.inner_text().replace('\n',' ')[:260]); p.screenshot(path=f'out/{V}-5-{n}-ask.png')
        p.locator('.ui-dialog-buttonset button').first.click(); p.wait_for_load_state(); p.wait_for_timeout(1500); print('after:',shown(p)); p.screenshot(path=f'out/{V}-6-{n}-after.png')
    for l in ('en_US','fr_FR','ar_SA'):
        sh('lang',l)
        for t in ('settings','messages','log'):
            p.goto(S+'?tab='+t); 
            if t=='messages': p.locator('summary').first.click()
            p.wait_for_timeout(400); p.screenshot(path=f'out/{V}-7-{l}-{t}.png',full_page=True)
            w=p.evaluate('document.documentElement.scrollWidth-innerWidth'); m=re.findall(r'ArabyBot[A-Z]\w+',p.locator('#id-right').inner_text()); print(l,t,'overflow',w,'untranslated',m)
        p.goto(B+'/compta/facture/card.php?facid='+ids[0]); p.screenshot(path=f'out/{V}-8-{l}-card.png',full_page=True); print('button',p.locator('a[href*="action=arabybotsend"]').first.inner_text()); p.goto(B+'/admin/modules.php?search_keyword=arabybot'); p.wait_for_timeout(400); p.screenshot(path=f'out/{V}-8-{l}-module.png')
    x2=b.new_context(viewport={'width':390,'height':800}); p2=x2.new_page(); p2.goto(B+'/index.php'); p2.fill('#username','admin'); p2.fill('#password','Trial12345'); p2.click('input[type=submit]'); p2.wait_for_load_state()
    for t in ('settings','messages','log'): p2.goto(S+'?tab='+t); p2.screenshot(path=f'out/{V}-9-phone-{t}.png',full_page=True); print('phone',t,p2.evaluate('document.documentElement.scrollWidth-innerWidth'))
    print('page errors',errs); b.close()
