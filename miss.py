# What happens to sign-ins when the flow has our step but the container lost the file. Uses only Keycloak's admin REST API.
import json,re,html,sys,urllib.request,urllib.parse,urllib.error,http.cookiejar
B='http://localhost:8180'
def tok():
    d=urllib.parse.urlencode(dict(grant_type='password',client_id='admin-cli',username='admin',password='adminpw')).encode()
    return json.load(urllib.request.urlopen(B+'/realms/master/protocol/openid-connect/token',d))['access_token']
def api(m,p,b=None):
    r=urllib.request.Request(B+'/admin/realms'+urllib.parse.quote(p,safe='/?=&'),method=m,data=None if b is None else json.dumps(b).encode(),headers={'Authorization':'Bearer '+tok(),'Content-Type':'application/json'})
    try:
        with urllib.request.urlopen(r) as a:
            t=a.read(); return json.loads(t) if t else None
    except urllib.error.HTTPError as e: print('API',m,p,e.code,e.read()[:200]); raise
def rows(f): return api('GET','/ucs/authentication/flows/%s/executions'%f)
def put(f,prov,req):
    r=[x for x in rows(f) if x.get('providerId')==prov][-1]; r['requirement']=req; api('PUT','/ucs/authentication/flows/%s/executions'%f,r); return r['id']
def part(f): return [x['displayName'] for x in rows(f) if x['displayName'].endswith('Browser - Conditional 2FA')][0]
def setup():
    api('POST','',dict(realm='ucs',enabled=True,loginTheme='UCS',internationalizationEnabled=True,supportedLocales=['en','de'],defaultLocale='en',displayName='example.org'))
    api('POST','/ucs/roles',dict(name='2FA role'))
    for u in('member','other'): api('POST','/ucs/users',dict(username=u,enabled=True,email=u+'@example.org',firstName=u,lastName=u,credentials=[dict(type='password',value='pw')]))
    m=api('GET','/ucs/users?username=member')[0]['id']; api('POST','/ucs/users/%s/role-mappings/realm'%m,[api('GET','/ucs/roles/2FA role')])
    api('POST','/ucs/clients',dict(clientId='app',publicClient=True,redirectUris=['http://localhost:9999/x']))
    api('POST','/ucs/authentication/flows/browser/copy',dict(newName='2fa-browser'))
    api('POST','/ucs/authentication/flows/%s/executions/execution'%part('2fa-browser'),dict(provider='conditional-user-role'))
    i=put('2fa-browser','conditional-user-role','REQUIRED'); put('2fa-browser','auth-otp-form','REQUIRED'); put('2fa-browser','conditional-user-configured','DISABLED')
    api('POST','/ucs/authentication/executions/%s/config'%i,dict(alias='2fa-role-mapping',config=dict(condUserRole='2FA role',negate='')))
    api('POST','/ucs/authentication/flows/2fa-browser/copy',dict(newName='whatsapp-2fa')); put('whatsapp-2fa','auth-otp-form','DISABLED')
    api('POST','/ucs/authentication/flows/%s/executions/execution'%part('whatsapp-2fa'),dict(provider='arabybot-whatsapp-otp')); put('whatsapp-2fa','arabybot-whatsapp-otp','REQUIRED')
    for a in api('GET','/ucs/authentication/unregistered-required-actions'):
        if 'arabybot' in a['providerId'].lower(): api('POST','/ucs/authentication/register-required-action',a)
    bind('whatsapp-2fa')
def bind(f): api('PUT','/ucs',dict(browserFlow=f)); print('bound',f)
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,hdrs,new):
        if new.startswith('http://localhost:9999'): raise urllib.error.HTTPError(new,code,'signed in',hdrs,fp)
        return super().redirect_request(req,fp,code,msg,hdrs,new)
def login(u):
    jar=http.cookiejar.CookieJar(policy=http.cookiejar.DefaultCookiePolicy(secure_protocols=('https','http','wss')))
    o=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar),NoRedirect())
    try:
        s=o.open(B+'/realms/ucs/protocol/openid-connect/auth?client_id=app&response_type=code&scope=openid&redirect_uri=http://localhost:9999/x').read().decode()
        a=html.unescape(re.search(r'action="([^"]+)"',s)[1])
        s=o.open(a,urllib.parse.urlencode(dict(username=u,password='pw')).encode()).read().decode()
        st=200
    except urllib.error.HTTPError as e:
        if e.msg=='signed in': print('LOGIN',u,'-> signed in'); return
        st=e.code; s=e.read().decode(errors='replace')
    t=html.unescape(re.sub(r'\s+',' ',re.sub('<[^>]+>',' ',re.sub(r'(?is)<(script|style)\b.*?</\1>','',s))))
    print('LOGIN',u,'->',st,t[-230:])
def console():
    print('admin REST in master works:',bool(tok()))
for a in sys.argv[1:]:
    if a=='setup': setup()
    elif a.startswith('bind='): bind(a[5:])
    elif a=='login': login('other'); login('member')
    elif a=='console': console()
