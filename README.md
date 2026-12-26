# ArabyBot WhatsApp for help desks

A panel for Zoho Desk and Zendesk that sends WhatsApp messages from the ticket: the agent picks an
approved template, fills in its values, reads it as the customer will, and sends it. Delivered and
read marks come back to the ticket. English, Arabic and French.

![A ticket about an order. Beside it the panel holds the customer's number, a template with its values, and the finished message.](art/screenshot-0.png)

It needs an [ArabyBot](https://arabybot.com/?lang=en) account with a WhatsApp Business number, on a
plan that includes Developer tools. ArabyBot is a paid service.

## Where it stands

| | |
|---|---|
| Zoho Desk | runs in a real Zoho Desk account; a message sent from a ticket reached the phone, and its delivered mark came back. Not in Zoho Marketplace yet. |
| Zendesk | passes the same tests in a browser with a stand-in for Zendesk. Not tried in a real Zendesk account yet, and not in its marketplace. |

[How it works in Zoho Desk, step by step](https://arabybot.com/integrations/zoho-desk?lang=en), also in
Arabic and French.

## Build

```sh
python3 build.py
```

writes `dist/arabybot-zoho-desk.zip` and `dist/arabybot-zendesk.zip`. Python 3.8 or later, nothing
else.

| Folder | |
|---|---|
| `panel/` | the panel itself, the same for both help desks |
| `zoho/`, `zendesk/` | the manifest and the few lines that talk to each help desk |
| `translations/panel.json` | every text, in three languages |

## Test

```sh
npm install playwright && npx playwright install chromium
node tests/panel.mjs
```

opens both packages in a real browser with a stand-in for each help desk and for ArabyBot's
[send API](https://arabybot.com/developers), and uses the panel the way an agent does.

## Good to know

- The send key is kept by the help desk as a secure setting. Its server adds the key to each call;
  the page holds only a placeholder.
- If the connection drops while a message is being sent, pressing Send again uses the same
  reference, and ArabyBot sends nothing twice.
- Templates with cards, a countdown, a map or an appointment are left out: a ticket has nothing to
  fill them with.
- The panel does not read the conversation of the ticket.

MIT licence.
