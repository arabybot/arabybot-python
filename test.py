import io,contextlib,subprocess,sys,traceback
from pathlib import Path
import dns.zone,dns.rdatatype,dns.name
import libcloud, dns_backup as B
from libcloud.dns.providers import get_driver
from libcloud.dns.types import Provider,RecordType
from fake import DKIM
print('libcloud',libcloud.__version__,'python',sys.version.split()[0])
SOA='$ORIGIN example.com.\n$TTL 3600\n@ IN SOA ns1.example.net. h.example.net. 1 3600 600 604800 300\n@ IN NS ns1.example.net.\n'
def check(text,tag):
    f=Path(f'../out/{tag}.zone'); f.write_text(text)
    r=subprocess.run(['named-checkzone','-i','local','example.com',str(f)],capture_output=True,text=True); print(f'[{tag}] named-checkzone exit {r.returncode}:',(r.stdout+r.stderr).strip()[:900])
    r=subprocess.run(['dns-zone-check',str(f)],capture_output=True,text=True); print(f'[{tag}] dns-zone-check exit {r.returncode}:',(r.stdout+r.stderr).strip()[:1500])
cf=get_driver(Provider.CLOUDFLARE)('token',host='127.0.0.1',port=8099,secure=False); do=get_driver(Provider.DIGITAL_OCEAN)('token'); do.connection.host='127.0.0.1'; do.connection.port=8099; do.connection.secure=0; do.connection.connect()
for tag,d in (('cloudflare',cf),('digitalocean',do)):
    try: z=d.list_zones()[0]
    except Exception: traceback.print_exc(); continue
    print('=====',tag,'built-in export'); 
    try: t=z.export_to_bind_format(); print(t[:2600]); check(t,tag+'-builtin'); check(SOA+'\n'.join(l for l in t.split('\n') if not l.startswith('$TTL')),tag+'-builtin-soa')
    except Exception as e: print('EXC',type(e).__name__,e)
    if tag=='cloudflare':
        try:
            keep=[l for l in z.export_to_bind_format().split('\n') if 'TXT' in l and '_domainkey' not in l]; q=dns.zone.from_text(SOA+'\n'.join(l.replace('example.com.example.com.','example.com.').replace('\tNone\t','\t3600\t') for l in keep),'example.com',relativize=False)
            for n in ('example.com','_dmarc.example.com','old.example.com'): print('BUILTIN VALUE',n,[b''.join(r.strings).decode() for r in q.get_rdataset(dns.name.from_text(n),'TXT')])
        except Exception as e: print('EXC',type(e).__name__,e)
    print('=====',tag,'dns_backup'); F=Path(f'../out/b-{tag}'); F.mkdir(exist_ok=True); B.save(z,F); t=(F/'example.com.zone').read_text(); check(SOA+t,tag+'-ours')
    o=io.StringIO()
    with contextlib.redirect_stdout(o): B.save(z,F)
    old=z.list_records
    z2=d.list_zones()[0]; R=z2.list_records()
    class Z: domain=z2.domain; list_records=staticmethod(lambda: [r for r in R if not (str(r.type)=='MX' and '20' in str((r.extra or {}).get('priority')))]) 
    o2=io.StringIO()
    with contextlib.redirect_stdout(o2): B.save(Z,F)
    print('after one MX was deleted:'); print(o2.getvalue()); print(sorted(p.name for p in F.iterdir()))
    class E0: domain=z2.domain; list_records=staticmethod(lambda: [])
    B.save(E0,F); print('after an empty answer the file has',len((F/'example.com.zone').read_text().splitlines()),'lines')
    print('second run prints',repr(o.getvalue()),sorted(p.name for p in F.iterdir()))
    q=dns.zone.from_text(SOA+t,'example.com',relativize=False)
    def rd(n,k): return sorted(r.to_text() for r in q.get_rdataset(dns.name.from_text(n),k))
    if tag=='cloudflare':
        E={('example.com','MX'):['10 mx1.example.net.','20 mx2.example.net.'],('_dmarc.example.com','TXT'):['"v=DMARC1;p=reject;rua=mailto:d@example.com"'],('_sip._tcp.example.com','SRV'):['10 5 5060 sip.example.com.'],('shop.example.com','CNAME'):['stores.example.net.'],('example.com','CAA'):['0 issue "letsencrypt.org"'],('example.com','TXT'):['"v=spf1 include:_spf.example.net ~all"'],('old.example.com','TXT'):['"v=spf1 -all"'],('quoted.example.com','TXT'):['"already in quotes; yes"'],('sub.example.com','NS'):['ns1.example.org.'],('*.dev.example.com','CNAME'):['example.com.']}
        for k,v in E.items(): print('OK ' if rd(*k)==v else 'BAD',k,rd(*k))
        dk=b''.join(list(q.get_rdataset(dns.name.from_text('sel._domainkey.example.com'),'TXT'))[0].strings).decode(); print('DKIM',dk==DKIM,len(dk)); nt=b''.join(list(q.get_rdataset(dns.name.from_text('note.example.com'),'TXT'))[0].strings).decode(); print('note',nt=='He said "hi" \\ مرحبا',nt)
    else:
        E={('www.example.com','CNAME'):['example.com.'],('example.com','MX'):['10 mx1.example.net.','20 mx2.example.net.'],('_sip._tcp.example.com','SRV'):['10 5 5060 sip.example.com.'],('_dmarc.example.com','TXT'):['"v=DMARC1;p=reject"']}
        for k,v in E.items(): print('OK ' if rd(*k)==v else 'BAD',k,rd(*k))
print('===== PowerDNS, a real server')
p=get_driver(Provider.POWERDNS)('testkey',host='127.0.0.1',port=8081,secure=False,api_version='v1')
z=p.create_zone('example.org.',extra={'nameservers':['ns1.example.org.','ns2.example.org.']}); print(z)
z=p.get_zone('example.org.'); 
for n,k,v in (('example.org.','A','192.0.2.7'),('example.org.','MX','10 mx1.example.net.'),('_dmarc.example.org.','TXT','"v=DMARC1;p=reject"')): p.create_record(n,z,k,v,{'ttl':300})
p.create_record('example.org.',z,'MX','20 mx2.example.net.',{'ttl':300})
for r in p.list_records(z): print('  ',r.name,r.type,r.data,r.ttl if hasattr(r,'ttl') else '')
try: print(z.export_to_bind_format())
except Exception as e: print('built-in export: EXC',type(e).__name__,e)
F=Path('../out/b-pdns'); F.mkdir(exist_ok=True); B.save(z,F)
subprocess.run('dig +short @127.0.0.1 -p 5300 example.org MX; pdnsutil --version | head -1',shell=True)
