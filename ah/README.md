# Domain Expiry for Strapi

A box on the Strapi homepage that says when your domain names expire. The people who write the site's content see a renewal coming before the site disappears.

![The box on the homepage](https://raw.githubusercontent.com/arabyhost/strapi-plugin-domain-expiry/main/docs/home.png)

- **Nearest first.** Each domain with its registrar, its date and how long is left. A domain close to its date, already expired, put on hold or not registered comes on top in another colour.
- **From the source.** The dates are read from the registry of each domain over RDAP, the public service that replaced WHOIS. No account, no key, and no other company in between.
- **Quiet.** Registries are asked twice a day at most, and only when somebody opens the page. When one does not answer, the last known date stays.
- **Your team decides.** Two permissions: who sees the dates and who chooses the domains.
- In English, Arabic and French, in the light and dark themes.

## Install

```bash
npm install strapi-plugin-domain-expiry
npm run build
```

Restart Strapi. It works with Strapi 5.13 and newer, the first version whose homepage takes boxes from plugins.

## Use

Open **Settings → Domain expiry**, write your domain names, one on each line, and save. Links work too: `https://www.example.com/shop` is read as `example.com`.

![The settings page](https://raw.githubusercontent.com/arabyhost/strapi-plugin-domain-expiry/main/docs/settings.png)

**Warn before** is how many days ahead a domain moves to the top and changes colour. The box shows the four domains that need a look first, and the settings page shows them all, with **Check now**. Up to 50 domains can be watched.

Give other roles access in **Settings → Roles → Plugins → Domain expiry**: "See when the domains expire" shows the box, and "Choose the domains" opens the settings page.

## Good to know

- **Some registries publish no date.** `.eg`, `.de` and a few other country endings do not show it to the public, so those domains say "No date published". Read their date at your registrar.
- Your server needs to reach `data.iana.org` and the registries over HTTPS. What it sends them is the domain name, as any lookup does. Nothing is sent to us, and nothing is tracked.
- The names and the last answers are kept in Strapi's own store. No table or content type is added to your project.
- The dates are shown in the admin panel. The plugin sends no e-mail, and adds nothing to your public API.

## بالعربية

صندوق في الصفحة الرئيسية للوحة Strapi يعرض متى تنتهي دوميناتك، الأقرب أولًا، مع الشركة المسجل لديها كل دومين.

- التواريخ من السجل المسؤول عن كل دومين مباشرة، دون حساب ولا مفتاح.
- الدومين الذي اقترب موعده أو انتهى أو توقف يظهر أولًا بلون مختلف.
- بعض السجلات مثل `.eg` لا تنشر التاريخ، فيظهر معها «التاريخ غير منشور».

التثبيت: `npm install strapi-plugin-domain-expiry` ثم `npm run build` وأعد تشغيل Strapi، وبعدها اكتب أسماء الدومينات في الإعدادات ← انتهاء الدومينات. يعمل مع Strapi 5.13 وما بعده.

## Help

A date looks wrong, or a domain is not found? [Open an issue](https://github.com/arabyhost/strapi-plugin-domain-expiry/issues) with the ending of the domain and your Strapi version. To see what a registry says about any domain without Strapi, there is a [domain expiry checker](https://arabyhost.com/en/tools/domain-expiry-checker/) on our site.

Made by [ArabyHost](https://arabyhost.com/en/), a hosting and domains company. The plugin works with domains bought anywhere.

[MIT](LICENSE). This plugin is not made or endorsed by Strapi.
