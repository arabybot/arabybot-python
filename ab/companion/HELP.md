## ArabyBot Messaging

**This connection talks to the ArabyBot API and needs an ArabyBot account and its API key.** It is not a general WhatsApp connection: it does not work with the WhatsApp app or with another provider's account.

Press a button and your crew, your speakers or your guests get a WhatsApp message: "Doors in five minutes", "Speaker 3 to the stage", "The stream is down". The messages leave from your own business number through [ArabyBot](https://arabybot.com/?lang=en) and Meta's official WhatsApp Business API, so no phone has to stay connected.

### Before you start

1. Connect a WhatsApp Business number to ArabyBot. ArabyBot is a paid service, and Meta charges for messages by the recipient's country.
2. In ArabyBot open _Developer tools_ and create a send key. It starts with `abk_`.
3. Paste the key in the settings of this connection. Companion keeps it apart from the other settings and can leave it out when you export them.

[WhatsApp for businesses with ArabyBot](https://arabybot.com/solutions/whatsapp?lang=en) shows what the number can do besides, such as answering customers by itself. Developers find the same send key in the [API documentation](https://arabybot.com/developers?lang=en).

### Text or template?

WhatsApp decides who a business may write to:

- **Send a text** reaches people who wrote to your number in the last 24 hours. For a crew this is easy: everybody sends one message to the number in the morning.
- **Send an approved template** reaches everybody at any time. You write the template once in ArabyBot, Meta approves it, and the button fills in its values.

### Settings

- **Send key**: the key from ArabyBot.
- **Usual recipients**: numbers with their country code, such as `+44 7700 900123, +20 100 123 4567`. An action without recipients uses these.
- **Send from**: only when your ArabyBot account has more than one number.

### Actions

- **Send a text**: the recipients and the text, up to 20 numbers. Variables work in both.
- **Send an approved template**: the template's name, its language and up to five values. Variables work in all of them, so a template can say which camera or which room it is about.

### Feedbacks

- **Message is on its way**
- **Message was sent**: for as many seconds as you like
- **Message was not sent**

Each one can look at the last message from its own button or from any button.

### Variables

- `last_result`: `sending`, `sent`, `unsure` or `failed`. `unsure` means that WhatsApp has the message and has not confirmed it yet.
- `last_error`: why the last message did not go out
- `last_time`: when the last message ended
- `sent` and `failed`: how many since the connection started

### Good to know

- When the internet drops for a moment the module tries twice more. The same press never sends the same message twice.
- The log shows the beginning and the end of a number, never the whole number and never the text.
