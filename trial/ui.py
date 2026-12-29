# the module as a person sees it: settings, messages, the button, the log, in three languages
import sys,json,re,time
from playwright.sync_api import sync_playwright
V=sys.argv[1]; N=float(V); B='http://localhost:8069'; P=json.loads(open('prep.json').read()); A=P['a']
def url(a,i=None,m=None):
    if N<18: return f'{B}/web#action={a}'+(f'&id={i}&model={m}&view_type=form' if i else '')
    return f'{B}/odoo/action-{a}'+(f'/{i}' if i else '')
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome'); x=b.new_context(viewport={'width':1360,'height':950},timezone_id='Africa/Cairo'); p=x.new_page(); p.set_default_timeout(20000); errs=[]; p.on('pageerror',lambda e:errs.append(str(e)[:300]))
    shot=lambda n,**k:p.screenshot(path=f'up/{V}-{n}.png',**k)
    def go(u,w='.o_action_manager .o_view_controller, .o_action_manager .o_form_view, .o_list_view'):
        p.goto('about:blank'); p.goto(u); p.wait_for_selector(w,timeout=60000); p.wait_for_timeout(1200)
    def rpc(model,method,args,kw={}):
        return p.evaluate('''async([m,f,a,k])=>{const r=await fetch('/web/dataset/call_kw/'+m+'/'+f,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',method:'call',params:{model:m,method:f,args:a,kwargs:k}})});return await r.json()}''',[model,method,args,kw])
    def said(): return ' / '.join(t.strip().replace('\n',' ') for t in p.locator('.o_notification, .modal .o_error_dialog, .modal-body').all_inner_texts() if t.strip())[:300]
    def wide(): return p.evaluate('document.documentElement.scrollWidth-innerWidth')
    def step(name,f):
        try: f()
        except Exception as e: print('!!',name,str(e).split('\n')[0][:260]); shot('x-'+name)
    p.goto(B+'/web/login'); p.fill('input[name=login]','admin'); p.fill('input[name=password]','admin'); p.click('button[type=submit]'); p.wait_for_selector('.o_main_navbar',timeout=60000); print('in')
    def settings():
        go(url(A['settings'])); shot('1-settings'); k=p.locator('[name=arabybot_key] input').first; save=lambda:(p.locator('button[name=execute], .o_control_panel button.o_form_button_save').first.click(),p.wait_for_timeout(3500))
        k.fill('abk_not_this_one'); save(); print('wrong key:',said()); shot('1-wrong'); p.keyboard.press('Escape')
        go(url(A['settings'])); p.locator('[name=arabybot_key] input').first.fill('abk_for_the_trial')
        for n,v in (('arabybot_hour_from','0'),('arabybot_hour_to','0')): p.locator(f'[name={n}] input').first.fill(v)
        save(); print('right key:',said()); go(url(A['settings'])); print('connected:',p.locator('[name=arabybot_number]').first.inner_text(),'| time zone',p.locator('[name=arabybot_tz]').first.inner_text()[:60]); shot('2-connected')
    step('settings',settings)
    def rules():
        go(url(A['rules'])); print('rules:',p.locator('.o_data_row').all_inner_texts()); shot('3-rules')
        ids=rpc('arabybot.whatsapp.rule','search_read',[[],['event','template_id']])['result']; print(ids)
        r=rpc('arabybot.whatsapp.rule','write',[[i['id'] for i in ids if i['event'] in('invoice_new','invoice_paid','invoice_overdue','order_new')],{'enabled':True}]); print('on',r.get('result'),r.get('error',{}).get('data',{}).get('message'))
        go(url(A['rules'],ids[0]['id'],'arabybot.whatsapp.rule')); shot('3-rule'); t=p.locator('.o_notebook .nav-link'); print('tabs',t.all_inner_texts()); t.last.click(); p.wait_for_timeout(500); shot('3-ready')
    step('rules',rules)
    def move(i,n,hand=True):
        go(url(A['move'],i,'account.move')); p.locator('button[name=action_post]').first.click(); p.wait_for_timeout(3500); print(n,'posted',said()); w=p.locator('button[name=action_arabybot_whatsapp]'); print('button',w.count()); shot(f'4-{n}')
        if hand and w.count():
            w.first.click(); p.wait_for_selector('.modal .o_form_view'); p.wait_for_timeout(1200); shot(f'5-{n}-ask'); print('asks:',re.sub(r'\s+',' ',p.locator('.modal-body').inner_text())[:400]); print('phone',p.locator('.modal [name=phone] input').input_value())
            p.locator('.modal button[name=action_send]').click(); p.wait_for_timeout(2500); print('after:',said())
        p.wait_for_timeout(9000); go(url(A['move'],i,'account.move')); print('notes:',[re.sub(r'\s+',' ',t)[:240] for t in p.locator('.o-mail-Message-body').all_inner_texts()[:4]]); shot(f'6-{n}-after')
    for i,n in zip(P['moves'],('good','refused','arabic')): step(n,lambda:move(i,n,n!='arabic'))
    def order():
        go(url(A['order'],P['order'],'sale.order')); print('order button',p.locator('button[name=action_arabybot_whatsapp]').count()); p.locator('button[name=action_confirm]:visible').first.click(); p.wait_for_timeout(9000); go(url(A['order'],P['order'],'sale.order')); print('order notes:',[re.sub(r'\s+',' ',t)[:200] for t in p.locator('.o-mail-Message-body').all_inner_texts()[:3]]); shot('7-order')
    step('order',order)
    c=rpc('res.company','search',[[]])['result'][0]; print('hours',rpc('res.company','write',[[c],{'arabybot_hour_from':9,'arabybot_hour_to':21}]).get('result'), 'zone',rpc('res.company','read',[[c],['arabybot_tz']]).get('result'))
    for l in ('en_US','fr_FR','ar_001'):
        def lang():
            rpc('res.users','write',[[P['user']],{'lang':l}])
            for s in ('settings','rules','messages','templates'): go(url(A[s])); shot(f'8-{l}-{s}'); print(l,s,'overflow',wide(),'|',re.sub(r'\s+',' ',p.locator('.o_action_manager').inner_text())[:330])
            i=rpc('arabybot.whatsapp.rule','search',[[]])['result'][0]; go(url(A['rules'],i,'arabybot.whatsapp.rule')); shot(f'8-{l}-rule'); p.locator('.o_notebook .nav-link').last.click(); p.wait_for_timeout(400); shot(f'8-{l}-ready')
            m=rpc('arabybot.whatsapp.message','search',[[]])['result'][-1]; go(url(A['messages'],m,'arabybot.whatsapp.message')); shot(f'8-{l}-message')
            go(url(A['move'],P['show'][l],'account.move')); p.locator('button[name=action_arabybot_whatsapp]').first.click(); p.wait_for_selector('.modal .o_form_view'); p.wait_for_timeout(900); p.locator('.modal-header').click(); p.wait_for_timeout(300); shot(f'8-{l}-ask')
        step('lang-'+l,lang)
    x2=b.new_context(viewport={'width':390,'height':800},timezone_id='Africa/Cairo',storage_state=x.storage_state()); q=p; p=x2.new_page(); p.set_default_timeout(20000); p.on('pageerror',lambda e:errs.append('phone '+str(e)[:200]))
    def phone():
        for s in ('settings','rules','messages'): 
            p.goto(url(A[s])); p.wait_for_timeout(4500); shot(f'9-phone-{s}'); print('phone',s,wide())
    step('phone',phone)
    print('page errors',errs); b.close()
