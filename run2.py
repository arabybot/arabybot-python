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

title('B: how long is the gap when the cafe starts to block UDP')
log = open('ping.log', 'w')
pp = subprocess.Popen(['docker', 'exec', 'laptop', 'ping', '-c', '90', '-W', '1', ip], stdout=log, stderr=log)
time.sleep(10)
router('caferouter', '-I', 'FORWARD', '-p', 'udp', '-j', 'DROP')
t0 = time.time()
pp.wait(120)
s = open('ping.log').read()
seen = [int(x) for x in re.findall(r'seq=(\d+)', s)]
print('answers', len(seen), 'of 90, missing numbers', [i for i in range(90) if i not in seen][:60])
print(s.strip().split('\n')[-1])
print(state())
print('page:', get(f'http://{ip}:8080/'))
router('caferouter', '-D', 'FORWARD', '-p', 'udp', '-j', 'DROP')
time.sleep(60)
print('a minute after UDP is allowed again:', state())

title('C: only packets that look like WireGuard are dropped; NetBird started anew')
router('caferouter', '-I', 'FORWARD', '-p', 'udp', '-m', 'u32', '--u32', '0>>22&0x3C@8=0x01000000:0x04000000', '-j', 'DROP')
on('laptop', 'netbird', 'down')
time.sleep(2)
on('laptop', 'netbird', 'up')
t0 = time.time()
while time.time() - t0 < 90:
    r = get(f'http://{ip}:8080/')
    if 'files' in r:
        break
    time.sleep(1)
print('first page after', round(time.time() - t0, 1), 's:', r)
print(state())
time.sleep(45)
print('later:', state(), '|', get(f'http://{ip}:8080/'))
router('caferouter', '-vnL', 'FORWARD')
router('caferouter', '-D', 'FORWARD', '-p', 'udp', '-m', 'u32', '--u32', '0>>22&0x3C@8=0x01000000:0x04000000', '-j', 'DROP')

title('D: a printer without NetBird, reached through home-pc')
peers = {p['name']: p['id'] for p in api('GET', '/api/peers', token=tok)}
print('before:', get('http://192.168.1.50/'))
n = api('POST', '/api/networks', dict(name='Home', description=''), tok)
res = gid('Printer')
r = api('POST', f'/api/networks/{n["id"]}/resources', dict(name='printer', address='192.168.1.50/32', enabled=True, groups=[res]), tok)
print(flat(r))
print(flat(api('POST', f'/api/networks/{n["id"]}/routers', dict(peer=peers['home-pc'], metric=9999, masquerade=True, enabled=True), tok)))
print(flat(api('POST', '/api/policies', dict(name='Team to printer', enabled=True, rules=[dict(name='Team to printer', enabled=True, action='accept', bidirectional=False, protocol='tcp', ports=['80'], sources=[team], destinations=[res])]), tok)))
time.sleep(10)
on('laptop', 'netbird', 'networks', 'list')
print('after:', get('http://192.168.1.50/'))

title('E: the website that lets only one address into its admin pages')
for u in ('/', '/wp-login.html', '/wp-admin/'):
    print('from the cafe', u, get(SITE + u))
print(flat(api('POST', '/api/routes', dict(description='Office exit', network_id='office-exit', enabled=True, peer=peers['vps'], network='0.0.0.0/0', metric=9999, masquerade=True, groups=[team], keep_route=False, skip_auto_apply=True), tok)))
time.sleep(10)
on('laptop', 'netbird', 'networks', 'list')
on('laptop', 'netbird', 'networks', 'select', 'office-exit')
time.sleep(8)
for u in ('/', '/wp-login.html', '/wp-admin/'):
    print('through the exit node', u, get(SITE + u))
on('laptop', 'netbird', 'networks', 'deselect', 'office-exit')
time.sleep(5)
print('switched off again', get(SITE + '/wp-admin/'))
sh('docker', 'compose', 'logs', '--no-log-prefix', 'website')

title('F: what the dashboard API calls exit nodes today')
for p in ('/api/exit-nodes', '/api/routes'):
    print(p, flat(api('GET', p, token=tok)))
print(json.dumps(api('GET', '/api/policies', token=tok))[:1500])
