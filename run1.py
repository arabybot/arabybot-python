import json, time, re
from lib import *

pw, tok = start()
k = api('POST', '/api/setup-keys', dict(name='Servers', type='reusable', expires_in=86400, auto_groups=[], usage_limit=0), tok)
key = k.pop('key', '')
print('setup key', k.get('name'), k.get('type'), bool(key), k if not key else '')
print(peer('home-pc', 'home', '192.168.1.10', '192.168.1.1'), peer('laptop', 'cafe', '10.20.0.10', '10.20.0.1'), peer('laptop-relay', 'cafe', '10.20.0.12', '10.20.0.1', '-e', 'NB_FORCE_RELAY=true'))
time.sleep(5)
title('join')
join('home-pc', key)
join('laptop', key)
time.sleep(15)

title('A: both behind a router, nothing opened')
on('laptop', 'netbird', 'status')
d = on('laptop', 'netbird', 'status', '-d')
ip = re.search(r'NetBird IP: *([0-9.]+)', on('home-pc', 'netbird', 'status', quiet=True))[1]
print('home-pc is', ip)


def reach(who='laptop'):
    print('page:', on(who, 'wget', '-qO-', '-T', '8', f'http://{ip}:8080/', quiet=True), '| ping:', on(who, 'ping', '-c', '3', '-W', '3', ip, quiet=True).split('\n')[-1])


def state(who='laptop'):
    s = on(who, 'netbird', 'status', '-d', quiet=True)
    print(' ; '.join(' '.join(x.split()) for x in s.split('\n') if re.search(r'Connection type|Last WireGuard|^ *Status:|Relay server|Latency|Peers count', x)))


reach()
on('laptop', 'wget', '-qO-', '-T', '8', 'http://home-pc.netbird.selfhosted:8080/')
on('laptop', 'cat', '/etc/resolv.conf')

title('B: the cafe blocks all UDP')
router('caferouter', '-I', 'FORWARD', '-p', 'udp', '-j', 'DROP')
for _ in range(4):
    time.sleep(20)
    print(time.strftime('%T'))
    state()
    reach()

title('C: UDP passes, but packets that look like WireGuard are dropped')
router('caferouter', '-D', 'FORWARD', '-p', 'udp', '-j', 'DROP')
router('caferouter', '-I', 'FORWARD', '-p', 'udp', '-m', 'u32', '--u32', '0>>22&0x3C@8=0x01000000:0x04000000', '-j', 'DROP')
on('laptop', 'netbird', 'down')
time.sleep(3)
on('laptop', 'netbird', 'up')
for _ in range(6):
    time.sleep(20)
    print(time.strftime('%T'))
    state()
    reach()
router('caferouter', '-vnL', 'FORWARD')

title('D: the same network, NB_FORCE_RELAY=true')
join('laptop-relay', key)
time.sleep(20)
state('laptop-relay')
reach('laptop-relay')

title('events')
for e in api('GET', '/api/events/audit', token=tok)[:14]:
    print({x: e.get(x) for x in ('timestamp', 'activity', 'activity_code', 'initiator_name', 'initiator_email', 'target_id', 'meta')})
title('peer as the API shows it')
p = api('GET', '/api/peers', token=tok)
print(json.dumps(p[0], indent=1)[:2500])
on('laptop', 'netbird', 'version')
sh('docker', 'image', 'ls', '--format', '{{.Repository}}:{{.Tag}} {{.Size}}')
print(sh('docker', 'logs', '--tail', '15', 'netbird-server', quiet=True)[:2500])
