# cPanel accounts with Ansible

The collection `arabyhost.cpanel` manages an ordinary cPanel hosting account from a playbook: its DNS records, its certificates and the files of its websites. It uses cPanel's own API with an API token, so it works without root, without SSH and without WHM, at any hosting company that lets its customers create API tokens.

| Module | What it does |
| --- | --- |
| `dns_record` | Adds, changes and removes A, AAAA, CAA, CNAME, MX, SRV and TXT records |
| `ssl_info` | Tells when each certificate of the account expires, who issued it and whether AutoSSL renews it |
| `deploy_files` | Uploads an archive, keeps a copy of the folder as it was, and unpacks the archive there |

All of them support check mode, and a second run changes nothing.

## Install

```console
$ ansible-galaxy collection install arabyhost.cpanel
```

It needs ansible-core 2.18 or newer and no other Python packages. From the source: `ansible-galaxy collection install git+https://github.com/arabyhost/ansible-collection-cpanel.git,v1.0.0`.

Then create a token in cPanel under **Security › Manage API Tokens**. A token can do everything the account can do, so keep it in a vault, or give it to Ansible in the environment variable `CPANEL_API_TOKEN`, as the example below does.

## Use

```yaml
# site.yml
- name: The website of example.com
  hosts: localhost
  gather_facts: false
  module_defaults:
    group/arabyhost.cpanel.cpanel:
      host: server.example.net # the server's own name, not a website behind a proxy
      username: demo

  tasks:
    - name: Pack what was built
      ansible.builtin.command: tar -czf site.tar.gz -C dist .
      changed_when: false
      check_mode: false # a dry run compares this archive too

    - name: Put it online
      arabyhost.cpanel.deploy_files:
        src: site.tar.gz
        dest: public_html

    - name: Point the shop to its own server
      arabyhost.cpanel.dns_record:
        zone: example.com
        name: shop
        type: A
        value: 203.0.113.10
        exclusive: true

    - name: Look for certificates that nobody renewed
      arabyhost.cpanel.ssl_info:
        expiring_within: 14
      register: ssl

    - name: Name them
      ansible.builtin.debug:
        msg: "{{ item.days_left }} days left"
      loop: "{{ ssl.certificates }}"
      loop_control:
        label: "{{ item.name }}"
```

The first run, with `--diff`:

```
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
```

The second run ends with `changed=0`. With `--check` nothing is uploaded or changed, and the output says what would be.

`ansible-doc arabyhost.cpanel.dns_record` prints every option with more examples, and so on for the other modules.

## Good to know

**DNS**

- The records are those of the hosting company's nameservers. When the domain uses the nameservers of another company, nobody sees them.
- `exclusive: true` replaces what the name had. Without it a value is added beside the others, which is right for TXT and rarely right for A.
- Take care with `exclusive` and TXT on the domain itself: the SPF record lives there too.
- When somebody else edits the zone at the same moment, cPanel refuses the change and the task fails. Nothing is overwritten. Run it again.

**Files**

- The archive is unpacked over the folder. Files that are only on the server, such as uploads of your visitors, stay.
- The copy goes to `.ansible-cpanel` in the home of the account, outside the website. The last three are kept, and `backup_file` in the result names the new one. To go back, unpack it in cPanel's File Manager.
- The module remembers the checksum of what it deployed and does nothing when the same files come again. If somebody changed the files on the server, use `force: true`.

Without Ansible, the same upload runs as a step of GitHub Actions or GitLab CI. [Deploy from GitHub to cPanel](https://arabyhost.com/en/guides/deploy-from-github/) compares the ways.

## Tests

Every push runs `ansible-test sanity`, the unit tests and an integration test on ansible-core 2.18, 2.20 and 2.22. The integration test talks over TLS to [a stand-in](tests/integration/targets/cpanel/files/standin.py) that answers in the words of cPanel's API, keeps one zone in memory and really packs and unpacks the files. The tests do not use a real cPanel account.

Made by [ArabyHost](https://arabyhost.com/en/), web hosting and domains for Egypt and the Arab world. GPL-3.0-or-later, the licence that Ansible asks of modules. Not affiliated with cPanel, L.L.C. or with Red Hat.
