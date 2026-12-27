import json,time,urllib.request,uuid,sys
def seg(ms):
    t=int(time.time()*1000)-ms-50; i=uuid.uuid4().hex
    return {'traceId':i,'traceSegmentId':i+'.1','service':'orders','serviceInstance':'orders-1','isSizeLimited':False,'spans':[{'operationName':'/checkout','startTime':t,'endTime':t+ms,'spanId':0,'parentSpanId':-1,'spanType':'Entry','spanLayer':'Http','componentId':1,'isError':False,'tags':[],'logs':[],'peer':'','skipAnalysis':False,'refs':[]}]}
end=time.time()+float(sys.argv[2]); n=0; c=None
while time.time()<end:
    try: c=urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:12800/v3/segments',json.dumps([seg(int(sys.argv[1])) for _ in range(5)]).encode(),{'Content-Type':'application/json'}),timeout=10).status; n+=1
    except Exception as e: c=str(e)[:120]
    time.sleep(3)
print('sent',n,'last',c)
