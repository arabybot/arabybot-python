# WhatsApp Notifications

Passes on what appears under the bell in Nextcloud to the WhatsApp of the person it is for: a reminder of the meeting in 15 minutes, a mention in a comment, a card that was assigned, a file you asked to be reminded of.

![The settings of one person: the number, and the apps that may write to it](screenshots/personal.png)

- **Each person decides.** They write their number, confirm it from the phone, and pick the apps that may write to them.
- **"Do not disturb" is respected**, and each message is in the language of the person who gets it.
- **The administrator chooses** which groups may use it, and the most messages a day for one person.
- **Nothing slows down.** Messages wait in the background jobs. A busy moment is tried again after one minute, ten minutes and an hour, and never sent twice.

For Nextcloud 33, 34 and 35.

## What you need

Messages go out from your own business number over the official WhatsApp Business API, through [ArabyBot](https://arabybot.com/integrations/nextcloud), a paid service with a free trial. Meta charges template messages by the country of the recipient.

There is no phone to keep connected and no QR code to scan again.

## For administrators

1. Install **WhatsApp Notifications** from the Apps page.
2. In ArabyBot, create this message template. The category is **Utility**, the language is English, and it needs WhatsApp's approval, which usually takes minutes.

   | | |
   |---|---|
   | Name | `nextcloud_notification` |
   | Body | `Nextcloud: {{1}}`<br>`Details: {{2}}`<br>`Sent by your Nextcloud.` |

   `{{1}}` is the title of the notification. `{{2}}` holds the rest of it and the link. For another language, create the same template in it and choose the language on the settings page.
3. In ArabyBot, open **Developer tools** and make a **send key**.
4. In Nextcloud, open **Administration settings > Notifications**, paste the key, and choose **Save and check**. The page says whether the key works and whether the template is approved.

![The administrator's settings](screenshots/admin.png)

Background jobs should run by [cron](https://docs.nextcloud.com/server/latest/admin_manual/configuration_server/background_jobs_configuration.html), every five minutes. A message waits for the next run.

### Numbers the company already knows

```shell
occ notifications_whatsapp:number sara "+20 100 123 4567"   # sets it, already confirmed
occ notifications_whatsapp:number sara                      # shows it
occ notifications_whatsapp:number sara --delete
```

This is also the way when phones cannot open the address of your Nextcloud, for example inside an office network. Tell people before you set their number.

## For each person

1. Open **Personal settings > Notifications** and write your number with its country code.
2. A message arrives on that phone. Open its link and choose **Yes, send them here**. The link works once, for one day.
3. Untick the apps that should stay silent. Talk is off at first, because its messages are many.

**Delete** on the same page removes your number and stops everything at once.

## What leaves your server

For each message: the phone number, the text of the notification and its link. They go to ArabyBot and from there to WhatsApp. Nothing is sent for people who did not confirm a number, for apps they turned off, or while their status is "Do not disturb".

The key is stored encrypted. The log never holds the key, a text or a whole number.

## When a message does not arrive

What does not appear under the bell does not come to WhatsApp either. New shares, for example, appear there only after you turn them on in **Personal settings > Notifications**, in the table of activities.

- **The page says the template is not approved.** WhatsApp is still looking at it, or refused it. ArabyBot shows which.
- **Nothing arrives for anybody.** Look at **Administration settings > Basic settings**: when did the background jobs run last?
- **Nothing arrives for one person.** The day's most messages may be reached, or the status is "Do not disturb", or the app that sent the notification is not ticked.
- Anything that was given up is in the log, with ArabyBot's answer.

## Tests

`python3 tests/e2e.py 35` starts a real Nextcloud in Docker and goes through all of this as an administrator, two people and a phone, with a stand-in for ArabyBot's API. `python3 tests/l10n.py` checks the translations.

## Licence

[AGPL-3.0-or-later](LICENSE). Made by [ArabyBot](https://arabybot.com/integrations/nextcloud). Not affiliated with Nextcloud GmbH, WhatsApp or Meta.
