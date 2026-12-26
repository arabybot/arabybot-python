"""apply.py <nango checkout> <brand folder> <provider id>: puts one provider into a checkout of NangoHQ/nango"""
import sys,os,re,shutil,json
R,B,P=sys.argv[1:4]
shutil.copytree(B+'/docs/api-integrations',R+'/docs/api-integrations',dirs_exist_ok=True)
shutil.copy(B+'/%s.svg'%P,R+'/packages/webapp/public/images/template-logos/%s.svg'%P)
f=R+'/packages/providers/providers.yaml'; t=open(f,encoding='utf-8').read(); m=re.search(r'^archera:\n',t,re.M); t=t[:m.start()]+open(B+'/provider.yaml').read()+'\n'+t[m.start():]; open(f,'w',encoding='utf-8').write(t)
f=R+'/docs/docs.json'; t=open(f,encoding='utf-8').read(); L=re.findall(r'^( *)"api-integrations/([^"/]+)",?\n',t,re.M); nx=next(n for _,n in L if n>P and n[0]=='a' and n[1]>='r'); print('before',nx)
m=re.search(r'^( *)"api-integrations/%s"'%re.escape(nx),t,re.M); t=t[:m.start()]+m.group(1)+'"api-integrations/%s",\n'%P+t[m.start():]; json.loads(t); open(f,'w',encoding='utf-8').write(t)
