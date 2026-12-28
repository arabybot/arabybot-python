# Answers like the documented APIs of Cloudflare and DigitalOcean, for one zone with the records that usually go wrong
import json,hashlib
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
DKIM='v=DKIM1; k=rsa; p='+'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8A'+'Qx7'*110+'IDAQAB'
CF=[dict(type='A',name='example.com',content='192.0.2.10',ttl=1,proxied=True),dict(type='A',name='www.example.com',content='192.0.2.10',ttl=300),dict(type='AAAA',name='example.com',content='2001:db8::10',ttl=1),
 dict(type='CNAME',name='shop.example.com',content='stores.example.net',ttl=1),dict(type='CNAME',name='*.dev.example.com',content='example.com',ttl=1),
 dict(type='MX',name='example.com',content='mx1.example.net',priority=10,ttl=3600),dict(type='MX',name='example.com',content='mx2.example.net',priority=20,ttl=3600),
 dict(type='TXT',name='example.com',content='"v=spf1 include:_spf.example.net ~all"',ttl=3600),dict(type='TXT',name='_dmarc.example.com',content='"v=DMARC1;p=reject;rua=mailto:d@example.com"',ttl=3600),dict(type='TXT',name='old.example.com',content='v=spf1 -all',ttl=3600),
 dict(type='TXT',name='sel._domainkey.example.com',content='"'+DKIM[:255]+'" "'+DKIM[255:]+'"',ttl=3600),dict(type='TXT',name='quoted.example.com',content='"already in quotes; yes"',ttl=3600),dict(type='TXT',name='note.example.com',content='He said "hi" \\ مرحبا',ttl=3600),
 dict(type='SRV',name='_sip._tcp.example.com',content='5 5060 sip.example.com',priority=10,ttl=3600),dict(type='CAA',name='example.com',content='0 issue "letsencrypt.org"',ttl=3600),dict(type='NS',name='sub.example.com',content='ns1.example.org',ttl=3600)]
DO=[dict(type='SOA',name='@',data='1800',ttl=1800),dict(type='NS',name='@',data='ns1.digitalocean.com',ttl=1800),dict(type='A',name='@',data='192.0.2.10',ttl=1800),dict(type='CNAME',name='www',data='@',ttl=43200),dict(type='MX',name='@',data='mx1.example.net',priority=10,ttl=14400),
 dict(type='MX',name='@',data='mx2.example.net',priority=20,ttl=14400),dict(type='TXT',name='_dmarc',data='v=DMARC1;p=reject',ttl=3600),dict(type='SRV',name='_sip._tcp',data='sip.example.com',priority=10,weight=5,port=5060,ttl=43200)]
class H(BaseHTTPRequestHandler):
    def log_message(self,*a): pass
    def do_GET(self):
        p=self.path.split('?')[0]
        if p.endswith('/zones'): o=dict(success=True,errors=[],messages=[],result=[dict(id='z1',name='example.com',type='full',status='active')],result_info=dict(page=1,per_page=50,total_pages=1,count=1,total_count=1))
        elif p.endswith('/dns_records'): o=dict(success=True,errors=[],messages=[],result=[dict({'proxied':False},**r,id=hashlib.md5(b'rec%d'%i).hexdigest()) for i,r in enumerate(CF,1)],result_info=dict(page=1,per_page=100,total_pages=1,count=len(CF),total_count=len(CF)))
        elif p.endswith('/v2/domains'): o=dict(domains=[dict(name='example.com',ttl=1800,zone_file='')],links={},meta=dict(total=1))
        elif p.endswith('/records'): o=dict(domain_records=[{**dict(priority=None,port=None,weight=None,flags=None,tag=None),**r,'id':i} for i,r in enumerate(DO,1)],links={},meta=dict(total=len(DO)))
        else: self.send_response(404); self.end_headers(); return
        b=json.dumps(o).encode(); self.send_response(200); self.send_header('Content-Type','application/json'); self.send_header('Content-Length',str(len(b))); self.end_headers(); self.wfile.write(b)
if __name__=='__main__': ThreadingHTTPServer(('127.0.0.1',8099),H).serve_forever()
