# WhatsApp Link for Strapi

A custom field for Strapi 5. The editor writes a phone number and, if they like, a message. The field saves a ready link that opens a WhatsApp chat with that number, with the message already written in it.

![The field in an entry](https://raw.githubusercontent.com/arabybot/strapi-plugin-whatsapp-link/main/docs/field.png)

It suits contact pages, branches, sales people, products with an "Ask about this" button: anything whose visitors would rather write than call.

- **Numbers as people write them.** `0100 123 4567`, `+20 100 123 4567`, `0020…`, with spaces, dashes or brackets, and in Arabic or Persian digits (`٠١٠٠ ١٢٣ ٤٥٦٧`). Each number is checked against the lengths and prefixes of its country.
- **A wrong number is said while it is typed**, and an entry cannot be published with it. The API refuses it too.
- **Messages in any language**, with line breaks and emoji. The field encodes them.
- **One plain string in the database**, so your site needs no code of ours: it prints the link.
- The admin panel texts are in English, Arabic and French, and follow the light and dark themes.

The plugin asks for no account and no key. It works in the browser and on your server alone: no number or message is sent anywhere, and nothing is tracked.

## Install

```bash
npm install strapi-plugin-whatsapp-link
npm run build
```

Restart Strapi. There is nothing to configure. It works with Strapi 5.13 and newer.

## Use

1. In the **Content-Type Builder**, add a field, open the **Custom** tab and choose **WhatsApp link**.
2. **Country of the numbers**: choose the country whose numbers your editors write without `+`. With Egypt chosen, `0100 123 4567` is read as `+20 100 123 4567`. Numbers of other countries still work when they start with `+` or `00`. Without a country, every number starts with `+`.
3. Save. The field appears in the entry with a place for the number, one for the message, and a link that opens the chat to try it.

![Adding the field in the Content-Type Builder](https://raw.githubusercontent.com/arabybot/strapi-plugin-whatsapp-link/main/docs/builder.png)

The same field in a `schema.json`:

```json
"chat": {
  "type": "customField",
  "customField": "plugin::whatsapp-link.link",
  "options": { "country": "EG" }
}
```

### On your site

The API gives the link as text:

```json
{ "name": "Nile Candles", "chat": "https://wa.me/201001234567?text=Hello" }
```

```jsx
{contact.chat && <a href={contact.chat}>Chat on WhatsApp</a>}
```

`https://wa.me/` is WhatsApp's own address for [click to chat](https://faq.whatsapp.com/5913398998672934). It opens the app on phones and computers, and WhatsApp Web where there is no app.

### Writing entries through the API

Send the link itself. Anything that is not `https://wa.me/`, 7 to 15 digits and an optional encoded `?text=`, is refused with a validation error when the entry is published. Drafts are not checked, as with every other field of Strapi. To accept something else in one content type, give the attribute a `regex` of its own.

## Good to know

- The field checks that a number is well formed for its country. It cannot tell whether the number has WhatsApp.
- After a reload the number is shown with its country code: only the link is saved, not the way the number was typed.
- The rules of phone numbers come from Google's [libphonenumber](https://github.com/google/libphonenumber), reduced to what this field needs.

## بالعربية

حقل مخصص لنظام Strapi 5: يكتب المحرر رقم الهاتف ورسالة إن أراد، ويحفظ الحقل رابطًا جاهزًا يفتح محادثة واتساب مع هذا الرقم والرسالة مكتوبة فيها.

- يقبل الرقم كما يكتبه الناس: `0100 123 4567` أو `+20 100 123 4567`، وبالأرقام العربية `٠١٠٠ ١٢٣ ٤٥٦٧`.
- ينبه إلى الرقم الناقص أو الخطأ أثناء الكتابة، ولا يُحفظ المحتوى به.
- لا يحتاج إلى حساب ولا مفتاح، ولا يرسل أي رقم أو رسالة إلى أي جهة.

التثبيت: `npm install strapi-plugin-whatsapp-link` ثم `npm run build` وأعد تشغيل Strapi. بعدها أضف حقلًا من تبويب «مخصص» في منشئ أنواع المحتوى، واختر «رابط واتساب» ودولة الأرقام.

## Help

Something does not work, or a number of your country is refused? [Open an issue](https://github.com/arabybot/strapi-plugin-whatsapp-link/issues) with the number's shape (replace its last digits) and your Strapi version.

Made by [ArabyBot](https://arabybot.com/?lang=en), which answers customers on WhatsApp, Messenger and Instagram for shops that write in Arabic. The plugin does not need it.

[MIT](LICENSE). WhatsApp is a trademark of its owner. This plugin is not made or endorsed by WhatsApp or Strapi.
