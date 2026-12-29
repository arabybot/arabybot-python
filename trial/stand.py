# a stand-in for ArabyBot's send API: it answers like the real one and sends nothing
import http.server, json, re, ast
T=[]; FILE={'link':'https://example.com/file.pdf','filename':'file.pdf'}
def events(p,name):
    t=open(p,encoding='utf-8').read(); i=t.index(name+' = {'); return ast.literal_eval(t[i+len(name)+3:t.index('\n}\n',i)+2])
E={**events('b/arabybot_whatsapp/models/rule.py','INVOICE'),**events('b/arabybot_whatsapp_sale/models/sale_order.py','EVENTS'),**events('b/arabybot_whatsapp_stock/models/stock_picking.py','EVENTS')}
for e,a in E.items():
    for l in ('ar','fr','en'):
        x={'to':'20XXXXXXXXXX','template':'odoo_'+e,'language':l,'variables':['VALUE_%d'%(i+1) for i in range(len(a['values']))]}
        if a['file']: x['header']=FILE
        T.append({'name':'odoo_'+e,'language':l,'status':'PENDING' if e=='delivery_done' and l=='en' else 'APPROVED','category':'UTILITY','body':a[l],'example':x})
class H(http.server.BaseHTTPRequestHandler):
    def say(s,c,o):
        b=json.dumps(o,ensure_ascii=False).encode(); s.send_response(c); s.send_header('Content-Type','application/json'); s.send_header('Content-Length',str(len(b))); s.end_headers(); s.wfile.write(b)
    def ok(s):
        if s.headers.get('Authorization')!='Bearer abk_for_the_trial': s.say(401,{'success':False,'error_code':'INVALID_KEY','message':'المفتاح غير صحيح.','message_en':'The send key is not right.'}); return False
        return True
    def do_GET(s):
        if not s.ok(): return
        if s.path.endswith('/me'): return s.say(200,{'success':True,'key':'Odoo','numbers':[{'number':'201000000000','name':'Nile Office','default':True}]})
        s.say(200,{'success':True,'templates':T})
    def do_POST(s):
        b=json.loads(s.rfile.read(int(s.headers['Content-Length'])))
        if not s.ok(): return
        print('SENT',json.dumps(b,ensure_ascii=False),flush=True)
        if b['to'].endswith('0009'): return s.say(422,{'success':False,'error_code':'BAD_PHONE','message':'الرقم غير صحيح.','message_en':'The number is not right.'})
        s.say(200,{'success':True,'id':501,'message_id':'wamid.x','status':'accepted','to':b['to']})
    def log_message(s,*a): pass
http.server.ThreadingHTTPServer(('0.0.0.0',8099),H).serve_forever()
