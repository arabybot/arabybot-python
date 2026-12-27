# a stand-in for app.arabybot.com: checks the key, keeps a reference once, writes what it got
import json,ssl,sys
from http.server import BaseHTTPRequestHandler,HTTPServer
seen={}; fail={'n':int(sys.argv[1]) if len(sys.argv)>1 else 0}
class H(BaseHTTPRequestHandler):
    def do_POST(s):
        d=json.loads(s.rfile.read(int(s.headers['Content-Length']))); code,b=200,{'success':True,'id':len(seen)+1}
        if s.headers['Authorization']!='Bearer abk_right': code,b=401,{'success':False,'error_code':'INVALID_KEY','message_en':'This key does not work.'}
        elif fail['n']>0: fail['n']-=1; code,b=503,{'success':False,'error_code':'TRY_AGAIN'}
        elif d.get('reference') and d['reference'] in seen: b={'success':True,'duplicate':True,'id':seen[d['reference']]}
        else: seen[d.get('reference') or len(seen)]=len(seen)+1
        print(s.path,code,json.dumps(b),json.dumps(d,ensure_ascii=False),flush=True)
        o=json.dumps(b).encode(); s.send_response(code); s.send_header('Content-Type','application/json'); s.send_header('Content-Length',str(len(o))); s.end_headers(); s.wfile.write(o)
    def log_message(*a): pass
h=HTTPServer((sys.argv[2] if len(sys.argv)>2 else '0.0.0.0',443),H); c=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); c.load_cert_chain('/tmp/t/c.pem','/tmp/t/k.pem'); h.socket=c.wrap_socket(h.socket,server_side=True); h.serve_forever()
