# WhatsApp messages for pretix

[![Tests](https://github.com/arabybot/pretix-arabybot/actions/workflows/tests.yml/badge.svg)](https://github.com/arabybot/pretix-arabybot/actions/workflows/tests.yml)

A plugin for [pretix](https://pretix.eu) that sends buyers the link to their tickets by WhatsApp when the order is paid, and a reminder before the event. The messages go out from your own WhatsApp number, over the official WhatsApp Business API, through [ArabyBot](https://arabybot.com/?lang=en).

- **Only for buyers who ask for it.** The checkout gets a checkbox next to the phone number. It is not ticked in advance, and without it nothing is sent.
- **One confirmation and one reminder per order.** Changing or paying an order again does not send a second one. In an event series, every date has its own reminder.
- **Your words.** The text is your own WhatsApp template. You choose which of pretix's placeholders fill it: name, event, ticket link, start time, total and so on, in the buyer's language.
- **Mistakes show up when you save.** The plugin asks ArabyBot whether the key works, the template is approved and the number of values fits.
- **You can see what happened.** Each message, or the reason why it could not be sent, is in the order's history.

E-mails from pretix stay as they are.

## Install

For pretix 2025.7 or newer, in the same Python environment as pretix:

```bash
pip install pretix-arabybot
python -m pretix migrate
python -m pretix rebuild
```

Then restart pretix, its web workers and its background workers. The reminders need pretix's [cron job](https://docs.pretix.eu/self-hosting/), which every installation should have already.

## Set it up

1. In the ArabyBot dashboard, open Developer tools and create a send key. It starts with `abk_`.
2. Create your templates, category Utility, and wait until WhatsApp has approved them. For example:

   `ticket_ready`: Your tickets for {{1}} are ready: {{2}} See you there!

   `see_you_soon`: A reminder: {{1}} starts on {{2}}. Your tickets: {{3}} See you soon!

3. In pretix, open your event, then Settings, Plugins, and switch on "WhatsApp messages (ArabyBot)".
4. Under Settings, General, let the event ask for a phone number.
5. Under Settings, WhatsApp, enter the key and the names of the templates. "Values" says what fills `{{1}}`, `{{2}}` and so on, one per line. For the two templates above:

   ```text
   {event}
   {url}
   ```

   ```text
   {event}
   {start}
   {url}
   ```

`{start}` is the date and time the event, or the date of a series, begins. The settings page lists all placeholders. A value that turns out empty is sent as "-", so use `{name}` only if the event asks for names.

To try it, put the event into test mode and buy a ticket with your own number.

## Good to know

- Somebody who buys after the reminder was due gets the confirmation only.
- A cancelled or unpaid order gets no reminder.
- If ArabyBot cannot be reached, the plugin tries again for about half an hour. A repeated try never becomes a second message.
- A template with a value in its header or in a button is not supported.
- The plugin stores no personal data of its own. The number stays in the order, so pretix's data shredder covers it. When a message is sent, ArabyBot and WhatsApp get the phone number and the values you chose: mention both in your privacy policy.
- WhatsApp charges for template messages. See [ArabyBot's prices](https://arabybot.com/pricing?lang=en).

## Development

```bash
pip install pretix pytest pytest-django
pip install -e .
pytest tests
```

The tests need neither a network nor an account.

Please report security problems to support@arabybot.com, not in a public issue.

## License

MIT
