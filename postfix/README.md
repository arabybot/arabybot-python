# postfix-whatsapp

Mail that arrives for an address such as `oncall@whatsapp.example.com` goes out as a WhatsApp message.

For everything that can only send mail: cron, RAID controllers, printers, backup programs, old monitoring systems. Postfix does the queueing and tries again, this delivery agent does the rest. One Python file, no other packages, Python 3.6 or newer.

Page with pictures and questions: https://arabybot.com/integrations/postfix?lang=en

## Set it up

You need an [ArabyBot](https://arabybot.com) account with a WhatsApp number, a send key (Developer tools, Keys) and a template that Meta approved, with two variables: the subject and the text. For example `{{1}}` in bold, and `{{2}}` under it.

1. Put the program and its configuration in place, and give it a user of its own:

   ```sh
   curl -fsSLo /usr/local/bin/postfix-whatsapp https://raw.githubusercontent.com/arabybot/arabybot-python/main/postfix/postfix-whatsapp
   curl -fsSLo /etc/postfix/whatsapp.ini https://raw.githubusercontent.com/arabybot/arabybot-python/main/postfix/whatsapp.ini
   useradd --system --no-create-home --shell /usr/sbin/nologin wamail
   chmod 755 /usr/local/bin/postfix-whatsapp
   chown root:wamail /etc/postfix/whatsapp.ini
   chmod 640 /etc/postfix/whatsapp.ini
   ```

2. Write the key, the template and the people in `/etc/postfix/whatsapp.ini`.

3. Tell Postfix about it, in `/etc/postfix/master.cf`:

   ```
   whatsapp  unix  -  n  n  -  5  pipe
     flags=q user=wamail argv=/usr/local/bin/postfix-whatsapp
     --sender ${sender} --client ${client_address} --queue ${queue_id} ${recipient}
   ```

   and send one domain to it. The domain does not have to exist:

   ```sh
   echo 'whatsapp.example.com whatsapp:' >> /etc/postfix/transport
   postmap /etc/postfix/transport
   postconf -e transport_maps=hash:/etc/postfix/transport whatsapp_destination_recipient_limit=1
   postfix reload
   ```

   If `transport_maps` already names a table on your server, add the line to that table instead.

4. Try it:

   ```sh
   echo 'The disk of web1 is at 93%.' | mail -s 'Disk almost full' oncall@whatsapp.example.com
   ```

To see what a mail turns into without sending anything:

```sh
postfix-whatsapp --dry-run oncall@whatsapp.example.com < some-mail.eml
```

## What becomes of a mail

- The subject and the text go out, up to 120 and 600 characters. The signature after `-- ` is left out, HTML becomes plain text, and attached files are named but not sent.
- Without a `template` a plain text goes out instead, up to 4,000 characters. WhatsApp delivers it only to people who wrote to your number in the last 24 hours.
- An address can stand for several phones. If one of them fails, Postfix tries again, and those who have the message already do not get it twice.

| What happened | What Postfix does |
| --- | --- |
| ArabyBot does not answer, is busy, or refuses the key | keeps the mail and tries again |
| The configuration is missing or wrong | keeps the mail and tries again |
| The template does not exist, or the person opted out | returns the mail to its sender, with the reason |
| Nobody is listed under that name | returns the mail to its sender |
| The mail comes from another machine | returns the mail to its sender |

The reason is in the mail log, with phone numbers shortened. The text of a mail is never written to a log.

## Who may send

A WhatsApp message costs money and reaches a person at once, so the gateway stays closed to strangers:

- Do not add the domain to `relay_domains`, `mydestination` or `virtual_mailbox_domains`. As long as it is in none of them, Postfix itself refuses mail for it from outside.
- The program looks once more: it takes mail only from this server and from the networks under `clients`. `senders` narrows it further.
- It refuses to work while every user of the server can read the file with the key.

## Tests

`python3 tests/test_postfix_whatsapp.py` runs without a network. Each change is also tried with a real Postfix on Ubuntu, against a stand-in for ArabyBot's API.

MIT licence. Made by [ArabyBot](https://arabybot.com), which is not affiliated with Postfix, WhatsApp or Meta. Part of the code was written with an AI assistant.
