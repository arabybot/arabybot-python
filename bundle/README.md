# WhatsApp for Contao

A gateway for the [Notification Center](https://extensions.contao.org/?p=terminal42/notification_center) that sends its notifications as WhatsApp messages, over the official WhatsApp Business API. A form that was filled in, a new member, an order in Isotope: whatever the Notification Center can tell you by email, it can now tell you, or your customer, on WhatsApp.

Two ways to send:

- **Straight to Meta**, with your own app and phone number ID. Nothing else is needed and no other company sees the message.
- **Through [ArabyBot](https://arabybot.com/?lang=en)**, when your WhatsApp number is connected there and your team answers customers from its inbox. ArabyBot is a paid service with a trial period.

Meta charges for template messages by the receiver's country, whichever way you choose.

![The gateway in the Contao back end](https://raw.githubusercontent.com/arabybot/contao-whatsapp/main/.github/gateway.png)

## Installation

In the Contao Manager, search for `arabybot/contao-whatsapp`, or on the command line:

```bash
composer require arabybot/contao-whatsapp
vendor/bin/contao-console contao:migrate
```

It needs Contao 5.3 or later 5.x, PHP 8.2 or later and Notification Center 2.

## Setting it up

**1. A template.** WhatsApp lets a business write first only with a template that Meta has approved. Create one in the WhatsApp Manager, in the category *Utility*. This one works for a contact form:

> Hello {{1}}, we have received your message about {{2}} and will answer you soon.

**2. The gateway.** Under *Notification Center > Gateways*, create a gateway of the type *WhatsApp*.

| Field | What goes in it |
| --- | --- |
| Send through | Meta or ArabyBot |
| Phone number ID | Only for Meta: the long number under *WhatsApp > API Setup* |
| Access token | For Meta, the token of a system user with the permission `whatsapp_business_messaging`. For ArabyBot, a send key from *Developer tools* |
| Country code for local numbers | `49` turns `030 1234567` into a number WhatsApp accepts. Without it, numbers need their own country code |

**3. The message.** In your notification, add a message with this gateway and a language, and fill in:

| Field | Example |
| --- | --- |
| Recipients | `##form_phone##`, or your own number, or several separated by commas |
| Template name | `enquiry_received` |
| Template language | `en` |
| Variables | One line for each variable: `##form_name##` on the first line fills `{{1}}`, `##form_subject##` on the second fills `{{2}}` |

![The message in the Contao back end](https://raw.githubusercontent.com/arabybot/contao-whatsapp/main/.github/message.png)

When a message cannot be sent, the reason is in *System > System log*, with the phone number shortened.

## Good to know

**Limits.** A form is open to anyone and every message costs money. The gateway sends at most 3 messages a day to a number that a visitor typed, and at most 60 messages an hour in all. Both numbers can be changed in the gateway, and 0 switches a limit off. Your own number, written in the recipients, has no daily limit.

**What visitors type** is only ever text. A visitor cannot add a second recipient, a second variable or an insert tag. Line breaks and long gaps, which WhatsApp refuses in a variable, become a single space.

**The token** is shown as dots and left out of the version history. To keep it out of the database, leave the field empty and write it in `.env.local`:

```dotenv
WHATSAPP_ACCESS_TOKEN=…
```

**Consent.** Meta asks for the person's agreement before you write to them on WhatsApp. A checkbox next to the phone field is the simple way to have it.

**What leaves your server** is the phone number, the template's name and language, and the variables. They go to Meta, or to ArabyBot, which passes them to Meta.

## Help

Questions and faults: [issues](https://github.com/arabybot/contao-whatsapp/issues) or support@arabybot.com. The [guide with pictures](https://arabybot.com/integrations/contao?lang=en) is also in Arabic and French.

Made by [ArabyBot](https://arabybot.com/?lang=en), a business messaging platform from Cairo. Not made or endorsed by the Contao Association, terminal42 or WhatsApp. MIT licence.
