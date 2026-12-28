# lib.py: starts the test network and offers small helpers. Runs on a throwaway GitHub machine only.
import json, os, secrets, base64, subprocess, sys, time

HOST = 'netbird.example.org'


def sh(*a, t=60, quiet=False):
    try:
        r = subprocess.run([str(x) for x in a], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, timeout=t)
        o = r.stdout.strip()
    except subprocess.TimeoutExpired:
        o = f'(no end after {t} s)'
    if not quiet:
        print(o, flush=True)
    return o


def api(method, path, body=None, token=None):
    a = ['curl', '-s', '--cacert', 'ca.pem', '--resolve', f'{HOST}:443:198.51.100.10', '-X', method, f'https://{HOST}{path}', '-H', 'Content-Type: application/json']
    if token:
        a += ['-H', 'Authorization: Token ' + token]
    if body is not None:
        a += ['-d', json.dumps(body)]
    o = subprocess.run(a, stdout=subprocess.PIPE, text=True, timeout=40).stdout
    try:
        return json.loads(o)
    except ValueError:
        return {'raw': o[:300]}


def title(s):
    print('\n== ' + s, flush=True)


def start():
    s = open('config.yaml').read()
    b = lambda n: base64.b64encode(secrets.token_bytes(n)).decode()
    s = s.replace('RELAYSECRET', secrets.token_hex(24)).replace('COOKIEKEY', b(32)).replace('STOREKEY', b(32))
    open('config.yaml', 'w').write(s)
    os.environ['COMPOSE_PROJECT_NAME'] = 'nbt'
    sh('docker', 'compose', 'up', '-d', '--quiet-pull', t=240, quiet=True)
    time.sleep(12)
    sh('docker', 'compose', 'ps', '--format', '{{.Service}} {{.State}}')
    sh('docker', 'compose', 'logs', '--no-log-prefix', 'homerouter', 'caferouter')
    c = sh('docker', 'compose', 'ps', '-q', 'caddy', quiet=True)
    sh('docker', 'cp', f'{c}:/data/caddy/pki/authorities/local/root.crt', 'ca.pem', quiet=True)
    for _ in range(12):
        r = api('GET', '/api/instance')
        if 'raw' not in r:
            break
        time.sleep(3)
    print('instance', r)
    pw = secrets.token_urlsafe(18)
    d = api('POST', '/api/setup', dict(email='admin@example.org', name='Admin', password=pw, create_pat=True, pat_expire_in=1))
    print('setup answers', sorted(d))
    return pw, d.get('personal_access_token', '')


def peer(name, net, ip, router, *extra):
    os.makedirs('w', exist_ok=True)
    open('w/index.html', 'w').write('files at home\n')
    here = os.getcwd()
    return sh('docker', 'run', '-d', '--name', name, '--hostname', name, '--network', 'nbt_' + net, '--ip', ip, '--cap-add', 'NET_ADMIN', '--cap-add', 'SYS_ADMIN', '--cap-add', 'SYS_RESOURCE',
              '--device', '/dev/net/tun', '--add-host', f'{HOST}:198.51.100.10', '-v', f'{here}/ca.pem:/ca.pem:ro', '-v', f'{here}/w:/w:ro', '-v', f'{here}/start-peer.sh:/start-peer.sh:ro',
              '-e', 'SSL_CERT_FILE=/ca.pem', *extra, '--entrypoint', 'sh', 'netbirdio/netbird:latest', '/start-peer.sh', router, t=120, quiet=True)[-12:]


def on(name, *cmd, t=40, quiet=False):
    return sh('docker', 'exec', name, *cmd, t=t, quiet=quiet)


def join(name, key):
    return on(name, 'netbird', 'up', '--management-url', f'https://{HOST}', '--setup-key', key, t=90)


def router(which, *rule):
    return sh('docker', 'compose', 'exec', '-T', which, 'iptables', *rule)
