# ArabyBot (WhatsApp)

<https://arabybot.com/>

[ArabyBot](https://arabybot.com/) is a hosted service that sends WhatsApp messages through the official WhatsApp Business API. It has no Shoutrrr service of its own, so it is used through the [generic webhook](./generic.md).

You need an ArabyBot account with a WhatsApp number connected to it.

## URL Format

<span class="bk">generic://app.arabybot.com/api/v1/messages/template?template=json&titlekey=header&messagekey=variables&@authorization=Bearer+**`sendkey`**&$to=**`number`**&$template=**`name`**&$language=**`code`**</span>

## Values to replace

- **SendKey** - The send key, created under Developer tools in the ArabyBot dashboard. It starts with `abk_`. (**Required**)

- **Number** - The WhatsApp number that receives the alerts, with its country code and without `+`, e.g. `14155550123` (**Required**)

- **Name** - The name of your WhatsApp template (**Required**)

- **Code** - The language code of that template, e.g. `en` (**Required**)

Leave the other parts of the URL as they are. To notify several numbers, add one URL for each.

## Getting Started

WhatsApp only delivers a message at any time of day if it uses a template that Meta has approved.

1. In the ArabyBot dashboard, create a template with one variable in the header and one in the body, for example:

   | Part   | Text                                              |
   | ------ | ------------------------------------------------- |
   | Header | <span v-pre>`{{1}}`</span>                        |
   | Body   | <span v-pre>`Beszel: {{1}} Please check it.`</span> |

   Beszel puts the alert's title in the header, and its message and link in the body.

2. Wait until the template is approved.
3. Create a send key and fill in the URL above.
4. Use the **Test URL** button in Beszel's notification settings.

## Example

::: tip Common usage
<span class="bk">generic://app.arabybot.com/api/v1/messages/template?template=json&titlekey=header&messagekey=variables&@authorization=Bearer+**`abk_xxxxx`**&$to=**`14155550123`**&$template=**`server_alert`**&$language=**`en`**</span>
:::
