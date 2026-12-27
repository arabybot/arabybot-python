# WhatsApp for webtrees

Families talk on WhatsApp. This module for [webtrees](https://webtrees.net) 2.2 adds two small things to a family tree:

- **Send a page.** The “Share” window of a person gets a button that opens WhatsApp with the name, the years and the address of the page. You choose who gets it.
- **Open a chat.** A mobile number in the tree gets a WhatsApp link after it.

![The Share window of a person, with the button “Send on WhatsApp”](docs/share.png)

## Privacy

- The message is made in your browser and opens in your own WhatsApp. The module sends nothing to anybody by itself, loads nothing from other sites and needs no key.
- What a visitor of your site may not see does not go in the message. For a living person whose page is private, the message holds only the address, without the name, and the window says that people need an account to open it.
- Phone numbers show where webtrees shows them, to the people who may see them.

## Install

1. Download `webtrees-whatsapp.zip` from [the latest release](https://github.com/arabybot/webtrees-whatsapp/releases/latest).
2. Unpack it into the folder `modules_v4` of webtrees, so that `modules_v4/webtrees-whatsapp/module.php` exists.
3. In webtrees open **Control panel → Modules → All modules → WhatsApp** and choose your country.

webtrees 2.2 with PHP 8.3 or newer. The same steps with pictures, in Arabic and English: [arabybot.com/guides/webtrees-whatsapp](https://arabybot.com/guides/webtrees-whatsapp?lang=en).

## Which numbers get a link

WhatsApp needs a number with its country code, and people write them in many ways:

| In the tree | Country in the settings | Opens |
| --- | --- | --- |
| `+966 50 123 4567` | any | 966501234567 |
| `0100 123 4567` | Egypt | 201001234567 |
| `٠١٠٠ ١٢٣ ٤٥٦٧` | Egypt | 201001234567 |
| `0100 123 4567` | not set | no link |
| `02 2735 1234` (a land line) | Egypt | no link |

The rules of each country come from Google's [libphonenumber](https://github.com/google/libphonenumber). A link means that the number is a possible mobile number, not that its owner uses WhatsApp.

On right-to-left pages the module also keeps the groups of a number in order. Without it, webtrees shows `0100 123 4567` as `4567 123 0100` on an Arabic page.

## Languages

Arabic, Dutch, English, French, German, Spanish. A new one is one file in `resources/lang`.

## Tests

```sh
php tests/run.php                     # numbers of every country, and the translations
bash tests/site.sh path/to/webtrees   # a real webtrees with SQLite, as a visitor and as the owner
```

Both run every week on the newest webtrees 2.2.

## Licence

GPL-3.0-or-later, like webtrees. `resources/data/regions.json` and `tests/examples.json` come from libphonenumber (Apache License 2.0).

Made by [ArabyBot](https://arabybot.com/?lang=en), whose AI agent answers customers on WhatsApp. Written with the help of an AI assistant. WhatsApp is a trademark of Meta, which has no part in this module.
