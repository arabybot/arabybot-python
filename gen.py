# one valid zone and one file per mistake
import os,json
B='''$ORIGIN example.com.
$TTL 3600
@        IN SOA   ns1.example.com. hostmaster.example.com. 2026122701 7200 3600 1209600 3600
@        IN NS    ns1.example.com.
@        IN NS    ns2.example.com.
ns1      IN A     192.0.2.1
ns2      IN A     192.0.2.2
@        IN A     192.0.2.10
@        IN AAAA  2001:db8::10
www      IN CNAME example.com.
@        IN MX    10 mail.example.com.
mail     IN A     192.0.2.20
@        IN TXT   "v=spf1 mx -all"
_dmarc   IN TXT   "v=DMARC1; p=reject; rua=mailto:dmarc@example.com"
s1._domainkey IN TXT ( "v=DKIM1; k=rsa; p=@@K1" "@@K2" )
'''
K=open('key.txt').read().strip(); B=B.replace('@@K1',K[:200]).replace('@@K2',K[200:])
def r(a,b): assert B.count(a)==1,(a,B.count(a)); return B.replace(a,b)
def add(x): return B+x+'\n'
Z=[('ok','no mistake',B),
('mx-dot','MX target without its last dot',r('10 mail.example.com.','10 mail.example.com')),
('ns-dot','NS target without its last dot',r('@        IN NS    ns2.example.com.','@        IN NS    ns2.example.com')),
('cname-dot','CNAME target without its last dot',add('shop     IN CNAME shops.example.net')),
('cname-other','CNAME beside an MX record',add('shop     IN CNAME shops.example.net.\nshop     IN MX    10 mail.example.com.')),
('cname-two','two CNAME records on one name',add('shop     IN CNAME a.example.net.\nshop     IN CNAME b.example.net.')),
('cname-self','CNAME that points to itself',add('shop     IN CNAME shop.example.com.')),
('cname-url','a web address as CNAME target',add('shop     IN CNAME https://shops.example.net/.')),
('mx-ip','MX that names an IP address',r('10 mail.example.com.','10 192.0.2.20')),
('mx-cname','MX that names a CNAME',add('mx2      IN CNAME mail.example.com.\n@        IN MX    20 mx2.example.com.')),
('mx-none','MX that names a host without address',add('@        IN MX    20 mx9.example.com.')),
('ns-cname','NS that names a CNAME',add('ns3      IN CNAME ns1.example.com.\n@        IN NS    ns3.example.com.')),
('ns-glue','NS in the zone without address',add('@        IN NS    ns4.example.com.')),
('srv-ip','SRV that names an IP address',add('_sip._tcp IN SRV  10 5 5060 192.0.2.20')),
('txt-semi','DMARC record without quotation marks',r('"v=DMARC1; p=reject; rua=mailto:dmarc@example.com"','v=DMARC1; p=reject; rua=mailto:dmarc@example.com')),
('txt-space','SPF record without quotation marks',r('"v=spf1 mx -all"','v=spf1 mx -all')),
('txt-255','a text longer than 255 bytes in one string',add('long     IN TXT   "'+'a'*300+'"')),
('spf-two','two SPF records on one name',add('@        IN TXT   "v=spf1 include:_spf.example.net ~all"')),
('spf-ten','SPF with twelve lookups',r('"v=spf1 mx -all"','"v=spf1 '+' '.join(f'include:s{i}.example.net' for i in range(12))+' -all"')),
('spf-plus','SPF that allows everybody (+all)',r('"v=spf1 mx -all"','"v=spf1 mx +all"')),
('spf-word','SPF with a word that does not exist (ipv4:)',r('"v=spf1 mx -all"','"v=spf1 ipv4:192.0.2.0/24 -all"')),
('spf-join','SPF in two strings without the space between',r('"v=spf1 mx -all"','"v=spf1 mx" "ip4:192.0.2.0/24 -all"')),
('dkim-cut','DKIM key with its end missing',r(K[200:],K[200:260])),
('dmarc-place','DMARC record on the domain itself',r('_dmarc   IN TXT','@        IN TXT')),
('dmarc-value','DMARC with a policy that does not exist',r('p=reject;','p=block;')),
('a-private','A record with a private address',add('app      IN A     10.0.0.5')),
('a-v6','A record with an IPv6 address',add('app      IN A     2001:db8::5')),
('ttl-two','two lifetimes in one set of records',add('app 300  IN A     192.0.2.30\napp 7200 IN A     192.0.2.31')),
('twice','the same record twice',add('mail     IN A     192.0.2.20')),
('soa-short','SOA with a value missing',r('2026122701 7200 3600 1209600 3600','2026122701 7200 3600 1209600')),
('caa-tag','CAA with a misspelled tag',add('@        IN CAA   0 isue "letsencrypt.org"')),
('host-under','underscore in a host name with an address',add('my_app   IN A     192.0.2.40')),
('idn','a name in Arabic letters',add('متجر     IN A     192.0.2.41')),
]
os.makedirs('z',exist_ok=True)
for n,t,z in Z: open(f'z/{n}.zone','w',encoding='utf8').write(z)
json.dump([(n,t) for n,t,z in Z],open('list.json','w'),ensure_ascii=False)
