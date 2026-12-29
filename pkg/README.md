# ArabyBot WhatsApp for OpenCart

Confirms each order to your customer on WhatsApp, tells them every new status and tracking number, and alerts you to new orders, from your store's own official number. For **OpenCart 3 and 4**.

[العربية](#بالعربية) · [Français](#en-français)

| When | Who gets it | What it says |
| --- | --- | --- |
| An order is placed | The customer | Order number, store, total and payment method |
| Its status changes | The customer | The new status: processing, shipped, delivered… |
| You write a comment with the status | The customer | The status and your note, such as a tracking number |
| An order is placed | You, on up to five numbers | Number, total, payment method and products |

Every message is off until you switch it on, and each one goes out in the language of the order.

![Choosing the messages and their templates in the store's admin](docs/settings-en.png)

## What you need

- OpenCart 3.0.3 or later, or 4.0.2 or later, on PHP 7.4 or later.
- An [ArabyBot](https://arabybot.com/?lang=en) account with an official WhatsApp number, on a plan with Developer tools. [Plans and prices](https://arabybot.com/pricing?lang=en).
- Templates approved by Meta. The texts are ready on the settings page in Arabic, English and French: copy, paste, submit.
- A checkout that asks for a phone number. OpenCart 4 can hide it; the settings page tells you when it does.

Meta charges for template messages by the customer's country. The extension is free.

## Install

1. Download the file for your version: [OpenCart 4](https://github.com/arabybot/opencart-whatsapp/raw/refs/heads/main/dist/arabybot_whatsapp.ocmod.zip) or [OpenCart 3](https://github.com/arabybot/opencart-whatsapp/raw/refs/heads/main/dist/arabybot_whatsapp-opencart3.ocmod.zip). Do not rename the one for OpenCart 4: the store takes the extension's folder from the file's name.
2. In your store's admin open **Extensions → Installer** and upload it. In OpenCart 4 press the green install button beside it.
3. Open **Extensions → Extensions**, choose **Modules**, install **ArabyBot WhatsApp** and press the pencil.
4. In ArabyBot, open **Developer tools** and make a send key. Paste it in the extension and press **Check the connection**. The page answers with your number.
5. Under each message there is a ready text: make that template in ArabyBot with the name written there and the category Utility. A template with that name is chosen by itself.
6. Send yourself a test, switch on the messages you want, tick **Send messages** and save.

The same steps with answers to common questions: [arabybot.com/integrations/opencart](https://arabybot.com/integrations/opencart?lang=en).

## How it behaves

- **It never stops an order.** Whatever happens at WhatsApp or ArabyBot, the order goes through.
- **It does not change OpenCart's files.** It listens through OpenCart's own events, so it does not clash with your theme or with other extensions.
- **The customer does not wait** on hosting that runs PHP as FPM or LiteSpeed: the page is answered first and the message leaves afterwards. On other servers the time of sending is added to the last step, and after five seconds whatever is left waits for the next order.
- **Never twice.** Each message has one reference, in the store and at ArabyBot. If the answer to a message was lost, it is marked "Not certain" and is not sent again by itself.
- **It waits when it has to.** A message that cannot leave now is tried again for up to 36 hours: with the next order, when you press **Send what waits now**, or when your hosting opens the address shown under the log.
- **Quiet when you want.** By default a new status is only told when **Notify Customer** is ticked in the order, as with OpenCart's own emails. You can also choose the statuses that count.
- **The right phone.** `0100 123 4567` becomes `+20 100 123 4567` by the country of the address. Arabic digits are read too. A number that cannot be right is skipped and written in the log.
- **Only those who agreed**, if you want: make a checkbox in OpenCart's custom fields, choose it in the settings, and nobody without a tick is written to.

## Your own values

Each place of a template is filled with a value you choose: customer, order number, store, total, payment method, shipping method, products, status, your note, city or the customer's phone.

## What leaves your store

The recipient's number and the values you put in the template. Nothing else is read or sent, and there is no tracking. The send key is kept with OpenCart's other settings; the page shows only its last four characters. The log keeps the order's number and the result, not the text and not the phone.

## Limits

- It sends; it does not receive. Customers' answers reach your ArabyBot inbox, where your team or an AI agent answers them. An answer does not change the order's status.
- Templates with a picture, a file or a changing button are not listed.
- There is no abandoned cart reminder.
- Tested with cash on delivery and OpenCart's own checkout, not with every payment and one-page checkout extension. Any of them that adds the order to OpenCart's history in the usual way starts the messages.

## Tests

`npm install && bash build.sh && php test/unit.php` checks numbers, values and texts. `bash test/store.sh 4.1.0.4 8.3` starts a real store in Docker with a stand-in for ArabyBot, and goes through it in a browser as its owner and as a customer: install, connect, buy as a guest, change the status, lose the connection, uninstall. The [workflow](.github/workflows/tests.yml) does it in OpenCart 3.0.3.9, 3.0.5.1, 4.0.2.3 and 4.1.0.4.

`src/` holds what the two generations share; `opencart-3/` and `opencart-4/` hold their controllers. `build.sh` makes the two files in `dist/`.

## بالعربية

إضافة لمتاجر أوبن كارت 3 و4. تؤكد الطلب للعميل على واتساب فور إتمامه، وتبلغه بكل حالة جديدة ومعها ملاحظتك أو رقم التتبع، وتنبهك أنت بكل طلب جديد، من رقم متجرك الرسمي وبلغة الطلب: العربية أو الإنجليزية أو الفرنسية.

نصوص القوالب جاهزة داخل صفحة الإعدادات. كل رسالة متوقفة حتى تشغّلها أنت، ولا تصل الرسالة مرتين. وإن لم يرد واتساب في لحظة الطلب، يكتمل الطلب كالمعتاد وتنتظر الرسالة دورها. ولا تعدّل الإضافة أي ملف من ملفات أوبن كارت.

![إعدادات الإضافة بالعربية داخل لوحة المتجر](docs/settings-ar.png)

**التثبيت:** حمّل ملف [أوبن كارت 4](https://github.com/arabybot/opencart-whatsapp/raw/refs/heads/main/dist/arabybot_whatsapp.ocmod.zip) أو [أوبن كارت 3](https://github.com/arabybot/opencart-whatsapp/raw/refs/heads/main/dist/arabybot_whatsapp-opencart3.ocmod.zip)، ولا تغيّر اسمه. ارفعه من Extensions ← Installer، ثم ثبّت ArabyBot WhatsApp من Extensions ← Extensions ← Modules وافتح إعداداته. أنشئ مفتاح إرسال من «أدوات المطورين» في عربي بوت والصقه هناك، ثم انسخ النصوص الجاهزة إلى قوالبك، وجرّب على رقمك أولًا.

الشرح الكامل: [ربط أوبن كارت بواتساب](https://arabybot.com/integrations/opencart). تحتاج إلى باقة فيها أدوات المطورين: [الباقات والأسعار](https://arabybot.com/pricing).

## En français

Une extension pour OpenCart 3 et 4. Elle confirme la commande au client sur WhatsApp dès qu'elle est passée, lui annonce chaque nouvel état avec votre note ou le numéro de suivi, et vous prévient de chaque nouvelle commande, depuis le numéro officiel de votre boutique et dans la langue de la commande : arabe, anglais ou français.

Les textes des modèles sont prêts dans la page de réglages. Chaque message est coupé tant que vous ne l'activez pas, et aucun ne part deux fois. Si WhatsApp ne répond pas au moment de la commande, celle-ci passe comme d'habitude et le message attend son tour. Aucun fichier d'OpenCart n'est modifié.

**Installation :** téléchargez le fichier pour [OpenCart 4](https://github.com/arabybot/opencart-whatsapp/raw/refs/heads/main/dist/arabybot_whatsapp.ocmod.zip) ou [OpenCart 3](https://github.com/arabybot/opencart-whatsapp/raw/refs/heads/main/dist/arabybot_whatsapp-opencart3.ocmod.zip) sans le renommer, déposez-le dans Extensions → Installer, puis installez ArabyBot WhatsApp dans Extensions → Extensions → Modules. Créez une clé d'envoi dans les outils pour développeurs d'ArabyBot et collez-la dans les réglages.

Le guide complet : [OpenCart et WhatsApp](https://arabybot.com/integrations/opencart?lang=fr).

## Licence

GPL-3.0-or-later. Made by [ArabyBot](https://arabybot.com/?lang=en). Questions: support@arabybot.com. ArabyBot is not affiliated with OpenCart, WhatsApp or Meta.
