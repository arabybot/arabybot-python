# the settings are taken from the guide itself, only the dummies are replaced
import re,sys
s=open(sys.argv[1],encoding='utf8').read(); s=s[s.index('### WhatsApp\n'):s.index('### HTTP delivery timeout')]
b=re.findall(r'```yml\n(.*?)```',s,re.S); assert len(b)==2
def body(x,name,tok): 
    x=x.split('\n',1)[1].replace('  default:','  '+name+':',1).replace('dummy_phone_number_id','106540352242922').replace('dummy_token',tok).replace('dummy_send_key',tok); return x
o='''rules:
  service_resp_time_rule:
    expression: sum(service_resp_time > 100) >= 1
    period: 2
    silence-period: 10
    message: "Response time of service {name} is more than 100ms in 1 minutes of last 2 minutes."
hooks:
  whatsapp:
'''+''.join('  '+l+'\n' if l else '\n' for l in (body(b[0],'default','EAA_right')+body(b[1],'araby','abk_right')).split('\n'))
open('/tmp/t/alarm-settings.yml','w').write(o); print(o)
