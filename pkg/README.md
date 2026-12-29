# ArabyBot WhatsApp for PrestaShop

Confirms each order to your customer on WhatsApp, tells them every new status and the tracking number, and alerts you to new orders, from your store's own official number. For **PrestaShop 1.7.8, 8 and 9**.

[Français](#en-français) · [العربية](#بالعربية)

| When | Who gets it | What it says |
| --- | --- | --- |
| An order is placed | The customer | Order number, store, total and payment method |
| Its status changes | The customer | The new status: processing, shipped, delivered… |
| You add a tracking number | The customer | The carrier and the number |
| An order is placed | You, on up to five numbers | Number, total, payment method and products |

Every message is off until you switch it on, and each one goes out in the language of the order.

![Choosing the messages and their templates in the back office](docs/settings-en.png)

## What you need

- PrestaShop 1.7.8, 8 or 9, on PHP 7.2 or later.
- An [ArabyBot](https://arabybot.com/?lang=en) account with an official WhatsApp number, on a plan with Developer tools. [Plans and prices](https://arabybot.com/pricing?lang=en).
- Templates approved by Meta. The texts are ready on the settings page in English, French and Arabic: copy, paste, submit.
- A phone number from the customer. PrestaShop leaves it optional; the settings page tells you when it is, and where to make it required.

Meta charges for template messages by the customer's country. The module is free.

## Install

1. Download [arabybotwhatsapp.zip](https://github.com/arabybot/prestashop-whatsapp/raw/refs/heads/main/dist/arabybotwhatsapp.zip), one file for every version.
2. In your back office open **Modules → Module Manager**, press **Upload a module** and choose the file. Then press **Configure**.
3. In ArabyBot, open **Developer tools** and make a send key. Paste it in the module and press **Check the connection**. The page answers with your number.
4. Under each message there is a ready text: make that template in ArabyBot with the name written there and the category Utility. A template with that name is chosen by itself.
5. Send yourself a test, switch on the messages you want, tick **Send messages** and save.

The same steps with answers to common questions: [arabybot.com/integrations/prestashop](https://arabybot.com/integrations/prestashop?lang=en).

## How it behaves

- **It never stops an order.** Whatever happens at WhatsApp or ArabyBot, the order goes through.
- **It does not change PrestaShop's files.** It listens to two of PrestaShop's own hooks, `actionOrderHistoryAddAfter` and `actionObjectOrderCarrierUpdateAfter`, and adds one table.
- **The customer does not wait** on hosting that runs PHP as FPM or LiteSpeed: the page is answered first and the message leaves afterwards. On other servers the time of sending is added to the last step, and after five seconds whatever is left waits for the next order.
- **Never twice.** Each message has one reference, in the store and at ArabyBot. If the answer to a message was lost, it is marked "Not certain" and is not sent again by itself.
- **It waits when it has to.** A message that cannot leave now is tried again for up to 36 hours: with the next order, when you press **Send what waits now**, or when your hosting opens the address shown under the log.
- **Quiet when you want.** By default a new status is told only when PrestaShop would email the customer about it. You can also choose the statuses that count.
- **The right phone.** `06 12 34 56 78` becomes `+33 6 12 34 56 78` or `+212 6 12 34 56 78` by the country of the address. Arabic digits are read too. A number that cannot be right is skipped and written in the log.
- **Several shops in one installation** each keep their own settings, with PrestaShop's multistore selector.

## Your own values

Each place of a template is filled with a value you choose: customer, order number, store, total, payment method, products, status, carrier, tracking number, tracking page, city or the customer's phone.

## What leaves your store

The recipient's number and the values you put in the template. Nothing else is read or sent, and there is no tracking. The send key is kept with PrestaShop's other settings; the page shows only its last four characters. The log keeps the order and the result, not the text and not the phone.

## Limits

- It sends; it does not receive. Customers' answers reach your ArabyBot inbox, where your team or an AI agent answers them. An answer does not change the order's status.
- Templates with a picture, a file or a changing button are not listed.
- There is no abandoned cart reminder, and no consent box at the checkout: if your country asks for one, add it before you switch the messages on.
- Tested in new shops with a payment method that comes with PrestaShop, not with every payment and one-page checkout module. Any of them that gives the order its status in the usual way starts the messages.
- Multistore was written for, but has not been tried in a shop with several stores yet.

## Tests

`php test/unit.php` checks numbers, values, answers and texts. `npm install && bash build.sh && bash test/store.sh 9.2.x-8.4-apache` starts a real shop from PrestaShop's own Docker image with a stand-in for ArabyBot, and goes through it in a browser as its owner and as a customer: upload, connect, buy as a guest, change the status, add a tracking number, lose the connection, uninstall. The [workflow](.github/workflows/tests.yml) does it in three versions.

## En français

Un module pour PrestaShop 1.7.8, 8 et 9. Il confirme la commande au client sur WhatsApp dès qu'elle est passée, lui annonce chaque nouvel état et le numéro de suivi avec le nom du transporteur, et vous prévient de chaque nouvelle commande, depuis le numéro officiel de votre boutique et dans la langue de la commande : français, arabe ou anglais.

Les textes des modèles sont prêts dans la page de réglages. Chaque message est coupé tant que vous ne l'activez pas, et aucun ne part deux fois. Si WhatsApp ne répond pas au moment de la commande, celle-ci passe comme d'habitude et le message attend son tour. Aucun fichier de PrestaShop n'est modifié.

**Installation :** téléchargez [arabybotwhatsapp.zip](https://github.com/arabybot/prestashop-whatsapp/raw/refs/heads/main/dist/arabybotwhatsapp.zip), déposez-le dans Modules → Gestionnaire de modules → Installer un module, puis cliquez sur Configurer. Créez une clé d'envoi dans les outils pour développeurs d'ArabyBot, collez-la dans les réglages, copiez les textes prêts dans vos modèles et essayez d'abord sur votre propre numéro.

Le guide complet : [PrestaShop et WhatsApp](https://arabybot.com/integrations/prestashop?lang=fr). Il faut une formule avec les outils pour développeurs : [formules et prix](https://arabybot.com/pricing?lang=fr).

## بالعربية

وحدة لمتاجر بريستاشوب 1.7.8 و8 و9. تؤكد الطلب للعميل على واتساب فور إتمامه، وتبلغه بكل حالة جديدة وبرقم التتبع مع اسم شركة الشحن، وتنبهك أنت بكل طلب جديد، من رقم متجرك الرسمي وبلغة الطلب: العربية أو الفرنسية أو الإنجليزية.

نصوص القوالب جاهزة داخل صفحة الإعدادات. كل رسالة متوقفة حتى تشغّلها أنت، ولا تصل الرسالة مرتين. وإن لم يرد واتساب في لحظة الطلب، يكتمل الطلب كالمعتاد وتنتظر الرسالة دورها. ولا تعدّل الوحدة أي ملف من ملفات بريستاشوب.

![إعدادات الوحدة بالعربية داخل لوحة المتجر](docs/settings-ar.png)

**التثبيت:** حمّل ملف [arabybotwhatsapp.zip](https://github.com/arabybot/prestashop-whatsapp/raw/refs/heads/main/dist/arabybotwhatsapp.zip)، وارفعه من Modules ← Module Manager ← Upload a module، ثم اضغط Configure. أنشئ مفتاح إرسال من «أدوات المطورين» في عربي بوت والصقه هناك، ثم انسخ النصوص الجاهزة إلى قوالبك، وجرّب على رقمك أولًا.

الشرح الكامل: [ربط بريستاشوب بواتساب](https://arabybot.com/integrations/prestashop). تحتاج إلى باقة فيها أدوات المطورين: [الباقات والأسعار](https://arabybot.com/pricing).

## Licence

GPL-3.0-or-later. Made by [ArabyBot](https://arabybot.com/?lang=en). Questions: support@arabybot.com. ArabyBot is not affiliated with PrestaShop, WhatsApp or Meta.
