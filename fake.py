# stands in for app.arabybot.com and graph.facebook.com: checks key, path and the text of the variable
import json,ssl
from http.server import BaseHTTPRequestHandler,HTTPServer
class H(BaseHTTPRequestHandler):
    def do_POST(s):
        raw=s.rfile.read(int(s.headers['Content-Length'])); host=s.headers['Host']; key=s.headers['Authorization']
        try: d=json.loads(raw)
        except Exception as e: d=None
        meta=host.startswith('graph'); code=200
        if d is None: code,b=400,{'error':'not JSON'}
        elif key!=('Bearer EAA_right' if meta else 'Bearer abk_right'): code,b=401,{'error':'wrong key'}
        elif meta:
            v=d['template']['components'][0]['parameters'][0]['text']; b={'messaging_product':'whatsapp','contacts':[{'input':d['to'],'wa_id':d['to']}],'messages':[{'id':'wamid.x'}]}
            if not v.strip() or '\n' in v: code,b=400,{'error':'bad variable'}
        else:
            v=d['variables'][0]; b={'success':True,'id':1}
            if not v.strip() or '\n' in v: code,b=422,{'success':False}
        print(host,s.path,code,json.dumps(b),raw.decode().replace('\n',' ') if d is None else json.dumps(d),flush=True)
        o=json.dumps(b).encode(); s.send_response(code); s.send_header('Content-Type','application/json'); s.send_header('Content-Length',str(len(o))); s.end_headers(); s.wfile.write(o)
    def log_message(*a): pass
h=HTTPServer(('0.0.0.0',443),H); c=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); c.load_cert_chain('/tmp/t/c.pem','/tmp/t/k.pem'); h.socket=c.wrap_socket(h.socket,server_side=True); h.serve_forever()
