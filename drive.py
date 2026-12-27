import json,time,urllib.request,urllib.parse,sys
B='http://127.0.0.1:12345/dolphinscheduler/'; S={}
def call(m,p,d=None,q=None):
    u=B+p+('?'+urllib.parse.urlencode(q) if q else ''); r=urllib.request.Request(u,urllib.parse.urlencode(d).encode() if d is not None else None,method=m,headers=S)
    try: x=urllib.request.urlopen(r,timeout=130)
    except urllib.error.HTTPError as e: return {'http':e.code,'b':e.read()[:300].decode('utf8','replace')}
    return json.loads(x.read())
for i in range(60):
    try:
        x=call('POST','login',{'userName':'admin','userPassword':'dolphinscheduler123'})
        if x.get('success') or x.get('code')==0: break
    except Exception as e: pass
    time.sleep(4)
S['sessionId']=x['data']['sessionId']; print('logged in after',i*4,'s')
pl=call('GET','ui-plugins/query-by-type',q={'pluginType':'ALERT'})['data']; http=[p for p in pl if p['pluginName']=='Http'][0]; print('plugins',[p['pluginName'] for p in pl])
params=json.loads(call('GET',f"ui-plugins/{http['id']}")['data']['pluginParams']); print('fields',[(p['field'],p.get('value')) for p in params])
TEXT='DolphinScheduler: ${msg}'
meta={'url':'https://graph.facebook.com/v26.0/106540352242922/messages','h':{'Authorization':'Bearer EAA_right'},'b':json.load(open('meta.json'))}
ar={'url':'https://app.arabybot.com/api/v1/messages/template','h':{'Authorization':'Bearer abk_right'},'b':json.load(open('araby.json'))}
bad=dict(ar,h={'Authorization':'Bearer abk_wrong'})
def inst(c):
    v={'url':c['url'],'requestType':'POST','headerParams':json.dumps(c['h']),'bodyParams':json.dumps(c['b']),'contentType':'application/json','timeout':30}; o=json.loads(json.dumps(params))
    for p in o: p['value']=v.get(p['field'],p.get('value'))
    return json.dumps(o)
ids=[]
for n,c in(('meta',meta),('araby',ar),('wrong key',bad)):
    print('TEST',n,json.dumps(call('POST','alert-plugin-instances/test-send',{'pluginDefineId':http['id'],'pluginInstanceParams':inst(c)}))[:400])
    if n!='wrong key': ids.append(call('POST','alert-plugin-instances',{'pluginDefineId':http['id'],'instanceName':'wa '+n,'pluginInstanceParams':inst(c)})['data']['id'])
g=call('POST','alert-groups',{'groupName':'wa','description':'x','alertInstanceIds':','.join(map(str,ids))}); print('group',str(g)[:200]); gid=g['data']['id']
pr=call('POST','projects',{'projectName':'demo','description':''}); pc=pr['data']['code']; print('project',pc)
tc=call('GET',f'projects/{pc}/task-definition/gen-task-codes',q={'genNum':1})['data'][0]
task=[{'code':tc,'delayTime':'0','description':'','environmentCode':-1,'failRetryInterval':'1','failRetryTimes':'0','flag':'YES','isCache':'NO','name':'load_orders','taskParams':{'localParams':[],'rawScript':'echo "no file"; exit 1','resourceList':[]},'taskPriority':'MEDIUM','taskType':'SHELL','timeout':0,'timeoutFlag':'CLOSE','timeoutNotifyStrategy':'','workerGroup':'default','cpuQuota':-1,'memoryMax':-1,'taskExecuteType':'BATCH'}]
rel=[{'name':'','preTaskCode':0,'preTaskVersion':0,'postTaskCode':tc,'postTaskVersion':0,'conditionType':'NONE','conditionParams':{}}]
w=call('POST',f'projects/{pc}/workflow-definition',{'name':'daily_import','taskRelationJson':json.dumps(rel),'taskDefinitionJson':json.dumps(task),'locations':json.dumps([{'taskCode':tc,'x':10,'y':10}]),'executionType':'PARALLEL'}); print('workflow',str(w)[:200]); wc=w['data']['code']
print('release',str(call('POST',f'projects/{pc}/workflow-definition/{wc}/release',{'releaseState':'ONLINE'}))[:160])
t=time.strftime('%Y-%m-%d 00:00:00')
print('start',str(call('POST',f'projects/{pc}/executors/start-workflow-instance',{'workflowDefinitionCode':wc,'scheduleTime':json.dumps({'complementStartDate':t,'complementEndDate':t}),'failureStrategy':'CONTINUE','warningType':'ALL','warningGroupId':gid,'workerGroup':'default','tenantCode':'default'}))[:300])
time.sleep(75)
print('instances',str([(x['name'],x['state']) for x in call('GET',f'projects/{pc}/workflow-instances',q={'pageNo':1,'pageSize':5})['data']['totalList']])[:300])
