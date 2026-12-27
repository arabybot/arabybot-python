# the two configurations exactly as the page prints them, with the placeholders filled in
import re
s=open('docs/crowdsec-docs/docs/local_api/notification_plugins/whatsapp.md',encoding='utf8').read()
b=[x for x in re.findall(r'```yaml\n(.*?)```',s,re.S) if 'type: http' in x]; assert len(b)==2
for n,x in zip(('meta','araby'),b):
    x=x.replace('XXXXXXXXXXX','14155550123').replace('<PHONE_NUMBER_ID>','106540352242922').replace('<ACCESS_TOKEN>','EAA_right').replace('<SEND_KEY>','abk_right')
    open(f'/tmp/t/{n}.yaml','w').write(x)
p=[x for x in re.findall(r'```yaml\n(.*?)```',s,re.S) if 'default_ip_remediation' in x][0]
open('/tmp/t/profiles.yaml','w').write(re.sub(r'#highlight-next-line\n','',p))
