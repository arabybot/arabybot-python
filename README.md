# ArabyBot Chat for WhatsApp

A Joomla plugin with two parts. You can use either one alone.

- **A button** in the corner of your site that opens a WhatsApp chat with you. It needs no account, loads no script and sets no cookie.
- **A WhatsApp message to you for each contact form**, beside the e-mail Joomla already sends. It goes through WhatsApp's official Business API.

Joomla 5.4 and 6, PHP 8.1 or newer. English, Arabic and French.

![A Joomla site of an oud workshop, with the green WhatsApp button in its corner that says when they answer next](docs/button.png)

## Install

1. Download `plg_system_arabybotchat-1.0.1.zip` from the [latest release](https://github.com/arabybot/joomla-whatsapp-chat/releases/latest).
2. In Joomla, open **System, Install, Extensions** and upload it.
3. Open **System, Manage, Plugins**, find *System - ArabyBot Chat for WhatsApp*, write your WhatsApp number with its country code, and enable the plugin.

Joomla tells you about new versions by itself.

## The button

| Setting | What it does |
| --- | --- |
| Your WhatsApp number | With the country code first, such as `+20 100 123 4567`. The button shows once a full number is there. |
| The first message | Already written when the chat opens. `{title}` is the name of the page the visitor is on, `{url}` its address. |
| The words on the button | On a phone only the WhatsApp mark shows; screen readers still read the words. |
| Corner, color | The corner follows the language: right, and left on an Arabic page. The words turn white or black, whichever is easier to read on your color. |
| Not on these pages | The menu items where the button should not show, such as the checkout. |
| When you answer | Days and hours, in your site's time zone. Outside them the button can stay, hide, or say when you open again. |

Leave the words empty and each visitor reads them in the language of the page. For your own words in several languages, make a [language override](https://docs.joomla.org/J4.x:Language_Overrides_in_Joomla) and write its name in the setting.

## A message for each contact form

WhatsApp takes a business message at any hour only when it uses a template that Meta approved. Make one in the *Utility* category with two variables, for example:

> New message on the website from {{1}}.
> {{2}}
> You can answer them now.

`{{1}}` is the visitor's name. `{{2}}` is their e-mail address, the subject and what they wrote, on one line.

Then choose how it is sent:

- **Meta's Cloud API**, with your own access token and phone number ID. Meta charges template messages.
- **ArabyBot**, with a send key from **Developer tools** in a paid [ArabyBot](https://arabybot.com/?lang=en) account.

A form is open to anyone, so there is a limit of messages in an hour (60 unless you change it). When a message does not go, the visitor's form still does, and the reason is written in `administrator/logs/plg_system_arabybotchat.php`, without the number, the key or the message.

## Privacy

The button is a plain link to `wa.me`. Nothing is sent anywhere until a visitor presses it. The contact form part sends the visitor's name, e-mail address, subject and message to Meta or to ArabyBot, whichever you chose. Say so in your privacy policy.

## Documentation and help

- Guide with pictures: [arabybot.com/integrations/joomla](https://arabybot.com/integrations/joomla?lang=en)
- Questions and faults: [issues](https://github.com/arabybot/joomla-whatsapp-chat/issues) or support@arabybot.com

## Tests

`php tests/support.php` checks numbers, hours and colors. The workflow in `.github/workflows/test.yml` installs a new Joomla on Apache, sets the plugin up in a browser as an owner would, and visits the site, on Joomla 5.4 and 6 with PHP 8.1 to 8.5.

## License

GNU General Public License version 2 or later, see [LICENSE](LICENSE). WhatsApp is a trademark of its owner; this plugin is made by ArabyBot and not by WhatsApp or Meta.
