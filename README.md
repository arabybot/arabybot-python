# ClamAV alerts on WhatsApp

When ClamAV finds something on your server, `clamav-whatsapp` tells you on WhatsApp: which server, what was found and in which file. Messages leave from your own business number through [ArabyBot](https://arabybot.com/integrations/clamav?lang=en) and Meta's official WhatsApp Business API, so there is no phone to keep connected.

- **One Python file** and nothing to install beside it. Python 3.6 or newer.
- **The scan does not wait.** clamd holds a scan until its alert command has ended. This one writes the find down, ends at once and sends in the background.
- **A hundred infected files are one message.** Finds that come together are gathered, and at most one message goes in ten minutes.
- **No find is lost.** When a message cannot be sent, its finds stay on the server and go with the next one.
- **File names are only text.** A stranger chooses the name of the file they send you. It is never part of a command, and it cannot bring a link into your message.

What arrives:

> ClamAV on web1
> Found: 3 files: Win.Test.EICAR_HDB-1
> Where: /srv/www/uploads/invoice.zip, and 2 more

## Set it up

**1. In ArabyBot.** Connect your WhatsApp number, then create a send key under *Developer tools*. It starts with `abk_`. ArabyBot is a paid service; Meta charges template messages by the recipient's country.

**2. The template.** WhatsApp delivers a business message at any hour only when it uses a template Meta approved. Create one named `clamav_find` in the *utility* category, with three variables:

> ClamAV on {{1}}
> Found: {{2}}
> Where: {{3}}
> Sent by your server.

**3. The program, its key and its folder.** As root, where `clamav` is the user clamd runs as (`User` in its settings; `clamscan` on Fedora, Rocky and AlmaLinux):

```
install -m 755 clamav-whatsapp /usr/local/bin/
install -m 640 -g clamav /dev/null /etc/clamav-whatsapp.key
install -d -m 750 -o clamav -g clamav /var/spool/clamav-whatsapp
```

Then write the key into `/etc/clamav-whatsapp.key` with an editor.

**4. Try it** with your own phone:

```
sudo -u clamav clamav-whatsapp test --to 201001234567 --template clamav_find
```

**5. Tell clamd.** One line in `/etc/clamav/clamd.conf` (`/etc/clamd.d/scan.conf` on Fedora, Rocky and AlmaLinux):

```
VirusEvent /usr/local/bin/clamav-whatsapp --to 201001234567 --template clamav_find
```

**6. On Ubuntu and Debian: AppArmor.** There clamd runs in an AppArmor profile that forbids it to start any program, and an alert command of any kind does nothing. Add the lines of [`apparmor/usr.sbin.clamd`](apparmor/usr.sbin.clamd), which allow this one program:

```
cat apparmor/usr.sbin.clamd >> /etc/apparmor.d/local/usr.sbin.clamd
apparmor_parser -r /etc/apparmor.d/usr.sbin.clamd
```

**7. Restart clamd** and scan the [EICAR test file](https://www.eicar.org/download-anti-malware-testfile/), which is harmless and which every scanner finds:

```
systemctl restart clamav-daemon
clamdscan --fdpass eicar.com
```

## Scans that do not go through clamd

`VirusEvent` belongs to clamd, so it covers `clamdscan`, mail filters, upload checks and on-access scanning. A nightly `clamscan` does not use clamd. Give its output to the program instead:

```
clamscan --recursive --infected /srv/www | clamav-whatsapp report --to 201001234567 --template clamav_find
```

Nothing is sent when nothing was found.

## Options

| Option | What it is |
|---|---|
| `--to` | The phone with its country code, or several with commas between them. |
| `--template`, `--language` | The approved template and its language, such as `en`, `ar` or `fr`. The few words the program adds itself exist in these three. Without a template a plain text goes out, which WhatsApp delivers only within 24 hours of that person's last message to your number. |
| `--from` | The number to send from, when your account has more than one. |
| `--name` | The server's name in the message. Its host name by default. |
| `--gather` | Seconds to wait for more finds before a message goes. 15 by default. |
| `--every` | At most one message in this many seconds. 600 by default. |
| `--key-file`, `--folder` | Other places for the key and for the finds that wait. |

## When a message does not arrive

Run step 4: the program says what went wrong. What happens when clamd starts it is in the system's log: `journalctl -t clamav-whatsapp`.

| What you see | What to do |
|---|---|
| Nothing at all in the log | clamd could not start the program. On Ubuntu and Debian that is AppArmor, step 6: `journalctl -k \| grep DENIED`. |
| `cannot be written by the user clamd runs as` | The owner of `/var/spool/clamav-whatsapp`, step 3. |
| `INVALID_KEY` | The key is wrong or was revoked. |
| `no answer from ArabyBot` | The server must be able to open `https://app.arabybot.com`. |
| Another code | It is described in the [send API guide](https://arabybot.com/guides/whatsapp-send-api-reference?lang=en). |

## What it does not do

It tells; it does not delete, move or clean a file. The file's name and folder are sent, never its content. A program that hands clamd a file through a socket gives no path, and then the message says so. SELinux in enforcing mode was not tried.

## Tests

`python3 tests/test_program.py` runs the program against a stand-in for the API. `tests/e2e.py` installs it beside a real clamd by the steps above, scans infected files and reads what is sent. It passes on Ubuntu 26.04 with AppArmor (ClamAV 1.5.5), Debian 13 and 12 (1.4.6) and Rocky Linux 9.

Also from ArabyBot: alerts on WhatsApp from [Nagios and Icinga](https://github.com/arabybot/nagios-whatsapp), [Checkmk](https://github.com/arabybot/checkmk-whatsapp), [Zabbix](https://github.com/arabybot/zabbix-whatsapp), and [Prometheus Alertmanager and Grafana](https://github.com/arabybot/arabybot-go#alerts-on-whatsapp).

<div dir="rtl">

## بالعربي

`clamav-whatsapp` ملف واحد يرسل إلى واتساب حين يجد ClamAV شيئًا على سيرفرك: اسم السيرفر، وما وُجد، وفي أي ملف. تخرج الرسالة من رقم شركتك عبر عربي بوت والواجهة الرسمية من ميتا. لا ينتظره الفحص، ولا يرسل مئة رسالة لمئة ملف، ولا يضيع ما وُجد إن تعذّر الإرسال. [الشرح كامل بالعربية](https://arabybot.com/integrations/clamav).

</div>

MIT licence. ClamAV is a trademark of Cisco Systems, Inc.; this project is not affiliated with it.
