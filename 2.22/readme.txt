# ansible.cfg
[defaults]
callbacks_enabled = arabybot.notify.whatsapp

[callback_arabybot_whatsapp]
api_key_file = ~/.arabybot.key
phones = 201001234567, 966501234567
template = server_alert
# group_vars/all.yml
whatsapp_api_key: "{{ vault_arabybot_key }}"
whatsapp_phones: ['201001234567', '966501234567']
vault_arabybot_key: abk_test
ansible_connection: local
shop_version: 2.4.0
whatsapp_api_url: http://127.0.0.1:28099/
$ ansible-playbook -i hosts fails.yml
/opt/hostedtoolcache/Python/3.13.18/x64/lib/python3.13/site-packages/ansible/_internal/_ssh/_ssh_agent.py:17: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Try the message] *********************************************************

TASK [Restart nginx] ***********************************************************
[ERROR]: Task failed: Action failed: Unable to start service nginx: the port 80 is taken
Origin: /tmp/readme/fails.yml:6:7

4   gather_facts: false
5   tasks:
6     - name: Restart nginx
        ^ column 7

fatal: [web1]: FAILED! => {"changed": false, "msg": "Unable to start service nginx: the port 80 is taken"}
fatal: [web2]: FAILED! => {"changed": false, "msg": "Unable to start service nginx: the port 80 is taken"}
fatal: [web3]: FAILED! => {"changed": false, "msg": "Unable to start service nginx: the port 80 is taken"}
fatal: [web4]: FAILED! => {"changed": false, "msg": "Unable to start service nginx: the port 80 is taken"}

PLAY RECAP *********************************************************************
web1                       : ok=0    changed=0    unreachable=0    failed=1    skipped=0    rescued=0    ignored=0   
web2                       : ok=0    changed=0    unreachable=0    failed=1    skipped=0    rescued=0    ignored=0   
web3                       : ok=0    changed=0    unreachable=0    failed=1    skipped=0    rescued=0    ignored=0   
web4                       : ok=0    changed=0    unreachable=0    failed=1    skipped=0    rescued=0    ignored=0   

exit 2
{"answered": 200, "to": "201001234567", "template": "server_alert", "language": "en", "variables": ["fails.yml failed on 4 of 4 hosts", "web1, web2, web3 and 1 more: Restart nginx: Unable to start service nginx: the port 80 is taken"], "reference": "ansible-31a7aae00e7e4eb0be5c1626c14752b6-201001234567"}
{"answered": 200, "to": "966501234567", "template": "server_alert", "language": "en", "variables": ["fails.yml failed on 4 of 4 hosts", "web1, web2, web3 and 1 more: Restart nginx: Unable to start service nginx: the port 80 is taken"], "reference": "ansible-31a7aae00e7e4eb0be5c1626c14752b6-966501234567"}
$ ansible-playbook -i hosts release.yml --check
/opt/hostedtoolcache/Python/3.13.18/x64/lib/python3.13/site-packages/ansible/_internal/_ssh/_ssh_agent.py:17: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Release the shop] ********************************************************

TASK [Install the new version] *************************************************
ok: [web1] => {
    "msg": "your own tasks"
}
ok: [web2] => {
    "msg": "your own tasks"
}
ok: [web3] => {
    "msg": "your own tasks"
}
ok: [web4] => {
    "msg": "your own tasks"
}

TASK [arabybot.notify.whatsapp : Validating arguments against arg spec 'main' - Send an approved WhatsApp template to every phone in a list, once for the play] ***
ok: [web1]
ok: [web3]
ok: [web2]
ok: [web4]

TASK [arabybot.notify.whatsapp : Give this message a name] *********************
ok: [web1]

TASK [arabybot.notify.whatsapp : Send the template to every phone] *************
skipping: [web1] => (item=(censored due to no_log)) 
skipping: [web1] => (item=(censored due to no_log)) 
skipping: [web1]

TASK [arabybot.notify.whatsapp : Remember what became of each message] *********
skipping: [web1] => (item=(censored due to no_log)) 
skipping: [web1] => (item=(censored due to no_log)) 
skipping: [web1]

TASK [arabybot.notify.whatsapp : Say why a message was not sent] ***************
skipping: [web1]

PLAY RECAP *********************************************************************
web1                       : ok=3    changed=0    unreachable=0    failed=0    skipped=3    rescued=0    ignored=0   
web2                       : ok=2    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web3                       : ok=2    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web4                       : ok=2    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   

exit 0
cat: calls: No such file or directory
$ ansible-playbook -i hosts release.yml
/opt/hostedtoolcache/Python/3.13.18/x64/lib/python3.13/site-packages/ansible/_internal/_ssh/_ssh_agent.py:17: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Release the shop] ********************************************************

TASK [Install the new version] *************************************************
ok: [web1] => {
    "msg": "your own tasks"
}
ok: [web2] => {
    "msg": "your own tasks"
}
ok: [web3] => {
    "msg": "your own tasks"
}
ok: [web4] => {
    "msg": "your own tasks"
}

TASK [arabybot.notify.whatsapp : Validating arguments against arg spec 'main' - Send an approved WhatsApp template to every phone in a list, once for the play] ***
ok: [web1]
ok: [web2]
ok: [web3]
ok: [web4]

TASK [arabybot.notify.whatsapp : Give this message a name] *********************
ok: [web1]

TASK [arabybot.notify.whatsapp : Send the template to every phone] *************
changed: [web1 -> localhost] => (item=(censored due to no_log))
changed: [web1 -> localhost] => (item=(censored due to no_log))

TASK [arabybot.notify.whatsapp : Remember what became of each message] *********
ok: [web1] => (item=(censored due to no_log))
ok: [web1] => (item=(censored due to no_log))

TASK [arabybot.notify.whatsapp : Say why a message was not sent] ***************
ok: [web1]

PLAY RECAP *********************************************************************
web1                       : ok=6    changed=1    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=2    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web3                       : ok=2    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web4                       : ok=2    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   

exit 0
{"answered": 200, "to": "201001234567", "template": "deployment_finished", "language": "en", "variables": ["2.4.0", "4"], "reference": "ansible-1c6bac53d5f3342108fda91b5b70ac30"}
{"answered": 200, "to": "966501234567", "template": "deployment_finished", "language": "en", "variables": ["2.4.0", "4"], "reference": "ansible-c4b93f9cda4a5b13a5527b8d6f9f52d5"}
$ ansible-playbook -i hosts release.yml
/opt/hostedtoolcache/Python/3.13.18/x64/lib/python3.13/site-packages/ansible/_internal/_ssh/_ssh_agent.py:17: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (

PLAY [Release the shop] ********************************************************

TASK [Install the new version] *************************************************
ok: [web1] => {
    "msg": "your own tasks"
}
ok: [web2] => {
    "msg": "your own tasks"
}
ok: [web3] => {
    "msg": "your own tasks"
}
ok: [web4] => {
    "msg": "your own tasks"
}

TASK [arabybot.notify.whatsapp : Validating arguments against arg spec 'main' - Send an approved WhatsApp template to every phone in a list, once for the play] ***
ok: [web1]
ok: [web2]
ok: [web3]
ok: [web4]

TASK [arabybot.notify.whatsapp : Give this message a name] *********************
ok: [web1]

TASK [arabybot.notify.whatsapp : Send the template to every phone] *************
ok: [web1 -> localhost] => (item=(censored due to no_log))
ok: [web1 -> localhost] => (item=(censored due to no_log))

TASK [arabybot.notify.whatsapp : Remember what became of each message] *********
ok: [web1] => (item=(censored due to no_log))
ok: [web1] => (item=(censored due to no_log))

TASK [arabybot.notify.whatsapp : Say why a message was not sent] ***************
ok: [web1]

PLAY RECAP *********************************************************************
web1                       : ok=6    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web2                       : ok=2    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web3                       : ok=2    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   
web4                       : ok=2    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   

exit 0
{"answered": 200, "to": "201001234567", "template": "deployment_finished", "language": "en", "variables": ["2.4.0", "4"], "reference": "ansible-1c6bac53d5f3342108fda91b5b70ac30"}
{"answered": 200, "to": "966501234567", "template": "deployment_finished", "language": "en", "variables": ["2.4.0", "4"], "reference": "ansible-c4b93f9cda4a5b13a5527b8d6f9f52d5"}
