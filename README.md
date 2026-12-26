# WhatsApp notifications for Redmine

[![Tests](https://github.com/arabybot/redmine_whatsapp_notifications/actions/workflows/tests.yml/badge.svg)](https://github.com/arabybot/redmine_whatsapp_notifications/actions/workflows/tests.yml)

A [Redmine](https://www.redmine.org) plugin that sends issue updates and due date reminders to WhatsApp from your own business number. It goes through [ArabyBot](https://arabybot.com/integrations/redmine?lang=en) and Meta's official WhatsApp Business API, so there is no phone to keep connected and no browser session that logs out.

- **Each person** writes their own number and picks how much to get, in *My account*: nothing, what is assigned to them or names them, or everything Redmine emails them about.
- New issues, changes, notes, mentions and **due date reminders**.
- In the language of the person who receives it, with a link to the issue. Private notes and fields go only to people who may see them.
- When a message is refused, work in Redmine goes on and the reason is in its log.
- Settings in English, Arabic and French.

What arrives:

> Issue update: Website: Bug #12 Fix the checkout
> Details: Issue #12 has been updated by Sara: Status changed from New to Resolved "Fixed in the last release" https://redmine.example.com/issues/12#change-48
> Sent by your Redmine.

## Requirements

Redmine 6.0 or newer. Every change is tested on a running Redmine 6.0, 6.1 and 7.0.

## Install

Download `redmine_whatsapp_notifications-….zip` from the [latest release](https://github.com/arabybot/redmine_whatsapp_notifications/releases/latest) and unpack it in Redmine's `plugins` folder, so that you have `plugins/redmine_whatsapp_notifications/init.rb`. Then restart Redmine. There is no gem to install and no database migration to run.

## Set it up

**1. In ArabyBot.** Connect your WhatsApp number, then create a send key under *Developer tools*. It starts with `abk_`. ArabyBot is a paid service; Meta charges template messages by the recipient's country.

**2. The template.** WhatsApp delivers a business message at any hour only when it uses a template Meta approved. Create one named `redmine_issue` in the *utility* category, with two variables:

> Issue update: {{1}}
> Details: {{2}}
> Sent by your Redmine.

**3. In Redmine**, as an administrator, open *Administration → Plugins → WhatsApp notifications → Configure* and write the key. If your template has another name or language, write those too. Check *Administration → Settings → General → Host name and path* as well: the links in the messages start with it.

**4. People.** Each person opens *My account*, writes their number with the country code (`+201001234567`) and chooses under **WhatsApp notifications**. An administrator can do it for them on the user's page.

**5. Try it.** Press **Send a test to my number** in the plugin's settings. Redmine can be set not to notify you of your own changes, so this is the quick way to see one arrive.

For due date reminders, Redmine's own task must run every day: `bundle exec rake redmine:send_reminders days=3 RAILS_ENV=production`. See [Redmine's documentation](https://www.redmine.org/projects/redmine/wiki/RedmineReminderEmails).

## Who gets what

Redmine decides who hears about an issue, by the choice under *Email notifications* and by watching. The plugin starts from the same list and sends to those who turned WhatsApp on. It sends nothing where Redmine itself is told to send nothing, such as a project copied without notifications.

News, documents, forums and wiki pages stay with email.

## Keep the key out of the database

Write it in Redmine's `config/configuration.yml`, and the field in the settings disappears:

```yaml
production:
  whatsapp_arabybot_key: "abk_…"
```

If you keep it in the settings, set Redmine's `database_cipher_key` in the same file before you save the key, and it is encrypted in the database.

## When a message does not arrive

Look in `log/production.log` for lines that start with `WhatsApp:`. They show the first and last digits of the number and the reason. They never show the key.

- *HTTP 401 or 403*: the key is wrong or was turned off.
- *HTTP 404 or 422*: the template's name or language is not the one Meta approved.
- *Nothing in the log*: the person has WhatsApp off, made the change themselves, or would not have had an email either.

## What leaves your server

For each message: the phone number, the project's name, the issue's title and number, what happened and by whom, up to 300 characters of the note or description, and the link. Nothing is sent for people who did not turn it on.

## Remove it

Delete `plugins/redmine_whatsapp_notifications` and restart Redmine. It makes no tables. The numbers stay in people's preferences, and the settings in Redmine's settings table under `plugin_redmine_whatsapp_notifications`.

## Tests

`python3 tests/e2e.py 7.0` starts that version of Redmine in Docker, signs in, fills in the plugin's pages and works on issues as several people, with a stand-in for the API.

---

Redmine is Jean-Philippe Lang's project. This plugin is made by [ArabyBot](https://arabybot.com/?lang=en) and is not part of Redmine. WhatsApp is a trademark of Meta. MIT licence.
