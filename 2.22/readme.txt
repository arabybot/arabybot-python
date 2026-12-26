$ ansible-playbook site.yml --check --diff
/opt/hostedtoolcache/Python/3.13.18/x64/lib/python3.13/site-packages/ansible/_internal/_ssh/_ssh_agent.py:17: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
[WARNING]: No inventory was parsed, only implicit localhost is available
[WARNING]: provided hosts list is empty, only localhost is available. Note that the implicit localhost does not match 'all'

PLAY [The website of example.com] **********************************************

TASK [Pack what was built] *****************************************************
ok: [localhost]

TASK [Put it online] ***********************************************************
changed: [localhost]

TASK [Point the shop to its own server] ****************************************
--- before
+++ after
@@ -0,0 +1 @@
+shop.example.com. 14400 A 203.0.113.10

changed: [localhost]

TASK [Look for certificates that nobody renewed] *******************************
ok: [localhost]

TASK [Name them] ***************************************************************
ok: [localhost] => (item=old.example.com) => {
    "msg": "-3 days left"
}
ok: [localhost] => (item=shop.example.com) => {
    "msg": "5 days left"
}

PLAY RECAP *********************************************************************
localhost                  : ok=5    changed=2    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   

exit 0
$ ansible-playbook site.yml --diff
/opt/hostedtoolcache/Python/3.13.18/x64/lib/python3.13/site-packages/ansible/_internal/_ssh/_ssh_agent.py:17: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
[WARNING]: No inventory was parsed, only implicit localhost is available
[WARNING]: provided hosts list is empty, only localhost is available. Note that the implicit localhost does not match 'all'

PLAY [The website of example.com] **********************************************

TASK [Pack what was built] *****************************************************
ok: [localhost]

TASK [Put it online] ***********************************************************
changed: [localhost]

TASK [Point the shop to its own server] ****************************************
--- before
+++ after
@@ -0,0 +1 @@
+shop.example.com. 14400 A 203.0.113.10

changed: [localhost]

TASK [Look for certificates that nobody renewed] *******************************
ok: [localhost]

TASK [Name them] ***************************************************************
ok: [localhost] => (item=old.example.com) => {
    "msg": "-3 days left"
}
ok: [localhost] => (item=shop.example.com) => {
    "msg": "5 days left"
}

PLAY RECAP *********************************************************************
localhost                  : ok=5    changed=2    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   

exit 0
$ ansible-playbook site.yml 
/opt/hostedtoolcache/Python/3.13.18/x64/lib/python3.13/site-packages/ansible/_internal/_ssh/_ssh_agent.py:17: CryptographyDeprecationWarning: DSA is deprecated and support will be removed in a future release. Use a more modern signature algorithm.
  from cryptography.hazmat.primitives.asymmetric.dsa import (
[WARNING]: No inventory was parsed, only implicit localhost is available
[WARNING]: provided hosts list is empty, only localhost is available. Note that the implicit localhost does not match 'all'

PLAY [The website of example.com] **********************************************

TASK [Pack what was built] *****************************************************
ok: [localhost]

TASK [Put it online] ***********************************************************
ok: [localhost]

TASK [Point the shop to its own server] ****************************************
ok: [localhost]

TASK [Look for certificates that nobody renewed] *******************************
ok: [localhost]

TASK [Name them] ***************************************************************
ok: [localhost] => (item=old.example.com) => {
    "msg": "-3 days left"
}
ok: [localhost] => (item=shop.example.com) => {
    "msg": "5 days left"
}

PLAY RECAP *********************************************************************
localhost                  : ok=5    changed=0    unreachable=0    failed=0    skipped=0    rescued=0    ignored=0   

exit 0
home/public_html/index.html
home/public_html/css/site.css
home/.ansible-cpanel/public_html-7a10a5.json
home/.ansible-cpanel/public_html-7a10a5-20261226-070604.tar.gz
