import json,time,urllib.request,base64
B='http://127.0.0.1:5080/api/'; H={'Authorization':'Basic '+base64.b64encode(b'root@example.com:Complexpass#123').decode(),'Content-Type':'application/json'}
def call(m,p,d=None):
    r=urllib.request.Request(B+p,json.dumps(d).encode() if d is not None else None,H,method=m)
    try: x=urllib.request.urlopen(r,timeout=60); return x.status,x.read().decode()[:700]
    except urllib.error.HTTPError as e: return e.code,e.read().decode()[:700]
def logs(n): return call('POST','default/app/_json',[{'level':'error','log':'payment "gateway" timeout','code':500+i} for i in range(n)])
print('logs',logs(7))
P={'meta':('https://graph.facebook.com/v26.0/106540352242922/messages','Bearer EAA_right','meta.json'),'araby':('https://app.arabybot.com/api/v1/messages/template','Bearer abk_right','araby.json'),'wrong':('https://app.arabybot.com/api/v1/messages/template','Bearer abk_wrong','araby.json')}
for n,(u,k,f) in P.items():
    print('template',n,call('POST','default/alerts/templates',{'name':'wa_'+n,'type':'http','title':'','body':open(f).read()}))
    if n=='araby':
        print('secret',call('POST','default/secrets',{'name':'whatsapp_key','value':k}))
    print('destination',n,call('POST','default/alerts/destinations',{'name':'WhatsApp_'+n,'type':'http','url':u,'method':'post','skip_tls_verify':False,'template':'wa_'+n,'headers':{'Authorization':k}}))
def alert(n,dest,**q):
    d={'name':n,'stream_type':'logs','stream_name':'app','is_real_time':False,'enabled':True,'destinations':dest,'row_template':'{level}: {log}',
       'query_condition':{'type':'sql','sql':"SELECT level, log FROM app WHERE level = 'error'",'conditions':None},
       'trigger_condition':{'period':10,'operator':'>=','threshold':3,'frequency':1,'frequency_type':'minutes','silence':10,'cron':'','timezone':'UTC'}}
    return call('POST','v2/default/alerts?folder=default',d)
print('alert',alert('payment_errors',['WhatsApp_meta','WhatsApp_araby']))
print('alert wrong key',alert('wrong_key',['WhatsApp_wrong']))
for i in range(20):
    time.sleep(10); logs(2)
