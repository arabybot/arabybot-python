# Lineage name (nasab) for webtrees

In Arabic a person is known by the fathers above: **محمود بن حسن بن علي السلحدار**, Mahmoud, son of Hassan, son of Ali, of the Silahdar family. This module for [webtrees](https://webtrees.net) 2.2 writes that name out of the tree and shows it beside every person.

![A person's page in Arabic, with the lineage name in the sidebar](docs/nasab.png)

- **بن** for a son and **بنت** for a daughter. Names in Latin letters get *bin / bint*, *ibn / bint*, *ben / bent* or *ould / mint*, as you choose.
- Every father in the name is a link to his page.
- One button copies the whole name.
- You choose how many fathers it names, and whether it ends with the family or tribe name.

## What it takes care of

- **Names that already hold the father's name.** Many Arabic trees write three names in the field for given names: `حسن محمود علي` for Hassan, son of Mahmoud, son of Ali. When Mahmoud is in the tree too, he is not named twice. أحمد and احمد, or مصطفى and مصطفي, count as the same name.
- **Names of two words.** `عبد الرحمن` and `محمد علي` stay whole.
- **Adoption.** Arabic lineage runs through the father by birth. A family marked as adoptive or foster in the tree is not used.
- **Privacy.** The name stops at the first person the visitor may not see.

## Install

1. Download `webtrees-nasab.zip` from [the latest release](https://github.com/arabyhost/webtrees-nasab/releases/latest).
2. Unpack it into the folder `modules_v4` of webtrees, so that `modules_v4/webtrees-nasab/module.php` exists.
3. Open the page of a person whose father is in the tree. The settings are in **Control panel → Modules → All modules → Lineage name**.

webtrees 2.2 with PHP 8.3 or newer. How to start a family tree in Arabic, from the installation to Hijri dates: [arabyhost.com/en/hosting/webtrees](https://arabyhost.com/en/hosting/webtrees/).

## Languages

Arabic, Dutch, English, French, German, Spanish. A new one is one file in `resources/lang`.

## Tests

```sh
php tests/run.php                     # how names are read and written, and the translations
bash tests/site.sh path/to/webtrees   # a real webtrees with SQLite, as a visitor and as the owner
```

Both run every week on the newest webtrees 2.2.

## Licence

GPL-3.0-or-later, like webtrees.

Made by [ArabyHost](https://arabyhost.com/en/), web hosting in Arabic and English. Written with the help of an AI assistant.
