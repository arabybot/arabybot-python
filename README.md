# ArabyBot WhatsApp for Dolibarr

Sends your invoices, quotes, orders, shipments and payment reminders on WhatsApp, from your company's own official number, in Arabic, French or English.

[العربية](#بالعربية) · [Français](#en-français)

| When | What the customer gets |
| --- | --- |
| You validate an invoice | The invoice's number, total and due date, with its PDF |
| Days before the due date | A reminder with what is left to pay, only if it is not paid |
| Days after the due date | A second reminder, on the days you choose |
| The invoice is classified as paid | A line saying the payment arrived |
| You validate a quote | Its number, total and last day, with its PDF |
| You validate an order | The order is confirmed, with its PDF |
| You validate a shipment | The carrier and the tracking number |

Every message is off until you turn it on. There is also a **Send on WhatsApp** button on the invoice, quote, order and shipment cards, for the people you allow.

## What you need

- Dolibarr 18 or later (tested on 18 and 24) and PHP 7.4 or later.
- An [ArabyBot](https://arabybot.com/?lang=en) account with an official WhatsApp number, on a plan with Developer tools. [Plans and prices](https://arabybot.com/pricing?lang=en).
- Templates approved by Meta. The texts are ready inside the module in the three languages: copy, paste, submit.
- For the PDF: a Dolibarr that opens over https from the internet, because WhatsApp fetches the file itself.
- For the reminders: Dolibarr's **Scheduled jobs** module, run by your server every five minutes.

Meta charges for template messages by the customer's country. The module itself is free.

## Install

1. Download [`module_arabybotwhatsapp-1.0.0.zip`](https://github.com/arabybot/dolibarr-whatsapp/raw/refs/heads/main/dist/module_arabybotwhatsapp-1.0.0.zip).
2. In Dolibarr: **Home → Setup → Modules/Applications → Deploy/install external app/module**, and choose the file. Or unzip it into `htdocs/custom/`.
3. Turn on **ArabyBot WhatsApp** in the list of modules and open its settings.
4. In ArabyBot, open **Developer tools**, make a send key, and paste it in the **Connection** tab.
5. In the **Messages** tab, open **Ready text** under a message, create that template in ArabyBot, and come back when Meta has approved it. A template with the suggested name is chosen by itself.
6. Send a test to your own number, then tick the messages you want.

A picture of each step: [arabybot.com/integrations/dolibarr](https://arabybot.com/integrations/dolibarr?lang=en).

## How it behaves

- **It never holds up Dolibarr.** Validating an invoice only puts a message in a queue. It goes when the page has been written, or at the next scheduled job.
- **Never twice.** Each message has one reference, here and at ArabyBot. If the answer to a message was lost, it is marked "not certain" and is not sent again.
- **It checks again before sending.** An invoice that was paid, cancelled or turned back to draft while its message waited gets no message. Credit notes never do.
- **Only at decent hours.** Invoices, quotes and reminders wait for 9 to 21 on your server's clock, or the hours you set.
- **Your customer's language.** Taken from the third party's language: Arabic, French or English, and English for the others.
- **The right phone.** The billing contact's mobile first (the shipping contact's for a shipment), then the third party's own numbers. Local numbers get the code of the customer's country.
- **Only those who agreed**, if you want: choose a yes/no attribute of the third party and nobody without a tick is written to.
- **A record.** Each message is in the module's log, and in the events of the invoice, order or quote.

## What leaves your server

The customer's number and the values you put in the template (name, number, total, date), and the public link of the PDF: Dolibarr's own share link, which anyone who has the message can open. Your send key is stored encrypted, in the way Dolibarr stores its own keys. No other data is read or sent, and there is no tracking.

## Limits

- It sends; it does not receive. Customers' answers reach your ArabyBot inbox.
- Templates with a picture, a video or a changing button are not listed.
- Not tested with several currencies on one invoice, nor with the multicompany module.

## Tests

`php tests/run.php` needs nothing but PHP. The [workflow](.github/workflows/tests.yml) also installs Dolibarr 18 and 24 with MariaDB, turns the module on, validates real invoices, quotes, orders and shipments, and reads what would have been sent to a stand-in for the service.

## بالعربية

وحدة لنظام دوليبار ترسل الفاتورة على واتساب ومعها ملف PDF لحظة اعتمادها، وتذكّر العميل قبل موعد السداد وبعده، وتخبره حين تصل دفعته. وترسل كذلك عروض الأسعار وتأكيد الطلبات والشحنات، من رقم شركتك الرسمي، بالعربية أو الفرنسية أو الإنجليزية حسب لغة العميل.

نصوص القوالب جاهزة داخل الوحدة باللغات الثلاث. كل رسالة متوقفة حتى تشغّلها أنت، والتذكير يتوقف وحده عند السداد، ولا تصل الرسالة مرتين.

الشرح خطوة بخطوة: [arabybot.com/integrations/dolibarr](https://arabybot.com/integrations/dolibarr).

## En français

Un module pour Dolibarr qui envoie la facture sur WhatsApp, avec son PDF, dès sa validation, relance le client avant et après l'échéance, et le prévient quand son paiement est arrivé. Il envoie aussi les devis, les commandes confirmées et les expéditions, depuis le numéro officiel de votre société, en français, en arabe ou en anglais selon la langue du client.

Les textes des modèles sont prêts dans le module, dans les trois langues. Chaque message est désactivé tant que vous ne l'activez pas, les relances s'arrêtent d'elles-mêmes au paiement, et aucun message ne part deux fois.

## License

GPL-3.0-or-later, like Dolibarr. Made by [ArabyBot](https://arabybot.com/?lang=en). Questions: support@arabybot.com or an issue here.
