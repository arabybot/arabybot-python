import json, re, subprocess, threading, time
from lib import *

pw, tok = start()
SITE = 'http://198.51.100.40'
groups = {g['name']: g['id'] for g in api('GET', '/api/groups', token=tok)}
print('groups', list(groups))
mk = lambda name, auto: api('POST', '/api/setup-keys', dict(name=name, type='reusable', expires_in=86400, auto_groups=auto, usage_limit=0), tok)['key']
gid = lambda name: api('POST', '/api/groups', dict(name=name, peers=[]), tok)['id']
team, gate = gid('Team'), gid('Gateway')
print(peer('home-pc', 'home', '192.168.1.10', '192.168.1.1', '--sysctl', 'net.ipv4.ip_forward=1'), peer('laptop', 'cafe', '10.20.0.10', '10.20.0.1'),
      peer('vps', 'inet', '198.51.100.30', '198.51.100.1', '--sysctl', 'net.ipv4.ip_forward=1'))
sh('docker', 'run', '-d', '--name', 'files', '--network', 'container:home-pc', '-v', os.path.abspath('w') + ':/w:ro', 'python:3-alpine', 'python', '-m', 'http.server', '8080', '-d', '/w', t=90, quiet=True)
time.sleep(5)
join('home-pc', mk('home', [team]))
join('laptop', mk('team', [team]))
join('vps', mk('gate', [gate]))
time.sleep(12)
ip = re.search(r'NetBird IP: *([0-9.]+)', on('home-pc', 'netbird', 'status', quiet=True))[1]
print('home-pc is', ip)


def get(url, who='laptop'):
    o = on(who, 'wget', '-qO-', '-T', '6', url, quiet=True)
    return ' '.join(o.split())[:110]


def state(peer='home-pc', who='laptop'):
    s = on(who, 'netbird', 'status', '-d', quiet=True)
    b = s[s.find(' ' + peer + '.netbird'):]
    b = b[:b.find('Latency') + 30]
    return ' ; '.join(' '.join(x.split()) for x in b.split('\n') if re.search(r'Connection type|candidate endpoints|^ *Status:|Latency', x))


def flat(d):
    return json.dumps(d)[:300]


title('A: both behind a router, nothing opened')
print('by address:', get(f'http://{ip}:8080/'))
print('by name:', get('http://home-pc.netbird.selfhosted:8080/'))
time.sleep(4)
print(state())
on('laptop', 'ping', '-c', '5', ip)


peers = {p['name']: p['id'] for p in api('GET', '/api/peers', token=tok)}
title('E1: only the traffic to the website goes through the VPS (a domain resource)')
S = 'http://shop.example.org'
print('vps resolves:', on('vps', 'nslookup', 'shop.example.org', quiet=True).replace('\n', ' ')[:200])
n = api('POST', '/api/networks', dict(name='Website', description=''), tok)
res = gid('Website admin')
print(flat(api('POST', f'/api/networks/{n["id"]}/resources', dict(name='shop', address='shop.example.org', enabled=True, groups=[res]), tok)))
print(flat(api('POST', f'/api/networks/{n["id"]}/routers', dict(peer=peers['vps'], metric=9999, masquerade=True, enabled=True), tok)))
print(flat(api('POST', '/api/policies', dict(name='Team to website', enabled=True, rules=[dict(name='Team to website', enabled=True, action='accept', bidirectional=False, protocol='tcp', ports=['80', '443'], sources=[team], destinations=[res])]), tok)))
time.sleep(12)
on('laptop', 'netbird', 'networks', 'list')
for u in ('/', '/wp-login.html', '/wp-admin/'):
    print('by name through the vps', u, get(S + u))
for u in ('/wp-admin/',):
    print('by address, not through the vps', u, get(SITE + u))
print('another website (the netbird server) sees', on('laptop', 'ip', 'route', 'get', '198.51.100.11', quiet=True)[:120])
on('laptop', 'netbird', 'networks', 'list')

title('E2: with an exit node made the new way')
d = api('GET', '/api/exit-nodes', token=tok)
print(d)
x = api('POST', '/api/exit-nodes', dict(name='Office', description='', enabled=True, auto_apply=False, peers=[dict(peer=peers['vps'], metric=100, enabled=True)]), tok)
print(flat(x))
sh('docker', 'compose', 'logs', '--no-log-prefix', 'website')
