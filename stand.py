# a stand-in for ArabyBot's send API over https: it answers like the real one and sends nothing
import http.server, json, ssl
T=[]
FILE={'link':'https://example.com/file.pdf','filename':'file.pdf'}
N={'invoice_new':(4,1),'invoice_reminder':(4,0),'invoice_overdue':(4,0),'invoice_paid':(3,0),'proposal_new':(4,1),'order_new':(3,1),'shipment_new':(4,0)}
import re,sys
src=open('/work/arabybotwhatsapp/class/arabybotevents.class.php',encoding='utf-8').read()
for e in N:
    b=src[src.index("'"+e+"' => array("):]; n=len(re.findall(r"'\w+'",re.search(r"'fields' => array\(([^)]*)\)",b).group(1))); f="'file' => true" in b[:400]
    for l in ('ar','fr','en'):
        x={'to':'20XXXXXXXXXX','template':'dolibarr_'+e,'language':l,'variables':['VALUE_%d'%(i+1) for i in range(n)]}
        if f: x['header']=FILE
        T.append({'name':'dolibarr_'+e,'language':l,'status':'PENDING' if e=='shipment_new' and l=='en' else 'APPROVED','category':'UTILITY','body':'','example':x})
class H(http.server.BaseHTTPRequestHandler):
    def say(s,c,o):
        b=json.dumps(o,ensure_ascii=False).encode(); s.send_response(c); s.send_header('Content-Type','application/json'); s.send_header('Content-Length',str(len(b))); s.end_headers(); s.wfile.write(b)
    def ok(s):
        if s.headers.get('Authorization')!='Bearer abk_for_the_trial': s.say(401,{'success':False,'error_code':'INVALID_KEY','message':'المفتاح غير صحيح.','message_en':'The send key is not right.'}); return False
        return True
    def do_GET(s):
        if not s.ok(): return
        if s.path.endswith('/me'): return s.say(200,{'success':True,'key':'Dolibarr','numbers':[{'id':1,'number':'212600000000','name':'Atlas Bureau'}]})
        s.say(200,{'success':True,'templates':T})
    def do_POST(s):
        b=json.loads(s.rfile.read(int(s.headers['Content-Length'])))
        if not s.ok(): return
        print('SENT',json.dumps(b,ensure_ascii=False),flush=True)
        if b['to'].endswith('0009'): return s.say(422,{'success':False,'error_code':'BAD_PHONE','message':'الرقم غير صحيح.','message_en':'The number is not right.'})
        s.say(200,{'success':True,'id':501,'message_id':'wamid.x','status':'accepted','to':b['to']})
    def log_message(s,*a): pass
h=http.server.ThreadingHTTPServer(('',443),H); c=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); c.load_cert_chain('/work/c.pem','/work/k.pem'); h.socket=c.wrap_socket(h.socket,server_side=True); h.serve_forever()
