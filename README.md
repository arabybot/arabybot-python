# Barqiya · برقية

[![Tests](https://github.com/arabybot/wp-barqiya/actions/workflows/tests.yml/badge.svg)](https://github.com/arabybot/wp-barqiya/actions/workflows/tests.yml)

A block theme for [WordPress](https://wordpress.org/) in the shape of a telegram, for short writing and small businesses. *Barqiya* is Arabic for telegram. The newest post opens the front page as a form with four boxes (from, to, sent, length), its title stands on strips of paper tape, and a stamp carries the date.

**[About the theme](https://arabybot.com/themes/barqiya?lang=en)** · [بالعربية](https://arabybot.com/themes/barqiya) · [Download](https://github.com/arabybot/wp-barqiya/releases/latest/download/barqiya.zip)

![The front page in Arabic: a green telegram form with the title on white strips of tape and a violet date stamp](screenshot.png)

## What it does

- **The head of the form fills itself in** from the author, the date and the length of the post.
- **Both directions from one stylesheet.** The language of the site turns the page. An Arabic translation is included, for the site and for the editor.
- **Patterns for a small shop**: a WhatsApp contact card, opening hours, a price list, an announcement, questions with answers, and a page that holds them all.
- **Five colour sets**, one of them dark. The build stops if any text falls below a contrast of 4.5 to 1.
- **Small habits of the telegraph.** A sticky post is marked URGENT, a separator becomes the word STOP (قف in Arabic), and a missing page was returned to its sender.
- No JavaScript of its own, no settings page, no request to another server. Open typefaces (Kawkab Mono, IBM Plex) come with it.

WordPress 6.9 or later, PHP 7.4 or later.

## Install

1. Download [`barqiya.zip`](https://github.com/arabybot/wp-barqiya/releases/latest/download/barqiya.zip).
2. In the dashboard open **Appearance → Themes → Add Theme → Upload Theme**, choose the file and activate it.
3. For Arabic, open **Settings → General → Site Language**.

Colours are under **Appearance → Editor → Styles**. For the WhatsApp card, add the pattern "Contact on WhatsApp" and change the link of its button to `https://wa.me/` followed by your number with the country code.

## Change it

`theme.json`, the colour sets in `styles/` and the templates are written by `build/make.py`, the patterns by `build/patterns.py`, and the translation by `build/languages.py` from `build/ar.txt`. Change those files, not their results, then run:

```sh
bash build.sh
```

It makes `dist/barqiya.zip` and needs Python 3 and gettext. The look is one file, `style.css`.

`bash tests/start.sh <folder>` starts an Arabic and an English site with demo posts on a machine with PHP and MySQL, and `node tests/site.mjs <folder>` opens their pages at six widths, takes pictures, and asks the editor whether every template and pattern is valid. Every push runs both on WordPress 6.9 and on the latest version, together with WordPress.org's [Theme Check](https://wordpress.org/plugins/theme-check/).

## بالعربية

قالب مكوّنات لووردبريس شكله من نموذج البرقية: من وإلى والتاريخ والطول في رأس المقال، والعنوان على قصاصات من الورق، وبجواره ختم بالتاريخ. فيه مقاطع جاهزة لمحل صغير: بطاقة واتساب، وقائمة أسعار، ومواعيد عمل، وإعلان، وأسئلة. ويعمل بالعربية والإنجليزية بالملفات نفسها.

للتركيب: نزّل [`barqiya.zip`](https://github.com/arabybot/wp-barqiya/releases/latest/download/barqiya.zip)، ثم افتح **المظهر ← قوالب ← إضافة قالب ← رفع قالب**.

## Credits

Made by the [ArabyBot](https://arabybot.com/?lang=en) team in Cairo. The theme is free software under the [GPL, version 2 or later](LICENSE). The typefaces keep their own licence, the [SIL Open Font License](assets/fonts/OFL.txt). The pictures of the demo are from the [Smithsonian Open Access collection](tests/demo/images/CREDITS.md) and are not part of the theme, except in its screenshot. The same look for Ghost: [ghost-barqiya](https://github.com/arabybot/ghost-barqiya).
