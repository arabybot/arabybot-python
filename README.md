# Barqiya · برقية

[![Tests](https://github.com/arabybot/ghost-barqiya/actions/workflows/tests.yml/badge.svg)](https://github.com/arabybot/ghost-barqiya/actions/workflows/tests.yml)

A newsletter theme for [Ghost](https://ghost.org/) in the shape of a telegram. *Barqiya* is Arabic for telegram. Every issue opens with four boxes (from, to, sent, words), its title stands on strips of paper tape, and a stamp carries the date. Readers can answer on WhatsApp.

**[See it in Arabic](https://arabybot.com/demo/barqiya/)** · [in English](https://arabybot.com/demo/barqiya/en/) · [Download](https://github.com/arabybot/ghost-barqiya/releases/latest/download/barqiya.zip)

![The front page in Arabic: a green telegram form with the title on white strips of tape and a violet date stamp](docs/home-ar.jpg)

## What it does

- **The head of the form fills itself in.** "To" follows the access setting of the post (all readers, members, paid members), and the number of words is counted as the page opens.
- **WhatsApp, if you want it.** Write your number in the settings and each post gets a "Reply on WhatsApp" button that starts with the title of the post. Readers can forward a post, and you can add the link of your channel under the subscription form.
- **Both directions from one stylesheet.** The language of the site turns the page: Arabic, Persian, Urdu, Hebrew and Kurdish (Sorani) run from the right.
- **Small habits of the telegraph.** A featured post is stamped URGENT, a divider becomes the word STOP (قف in Arabic), and a missing page was returned to its sender.
- Light, dark, or as the reader's device says. Four papers and four inks.
- Members, paid posts, comments, search, recommendations, tag and author pages, and every card of the editor.
- Interface texts in Arabic, English and French. Open typefaces (Kawkab Mono, IBM Plex) served from your own site. Ghost's own font setting works as well.
- 3 KB of JavaScript, no build step. Every page can be read without the script.

Ghost 5 and 6. Each push is tested on both, in Arabic and in English, from a phone's width to a desktop's.

## Install

1. Download [`barqiya.zip`](https://github.com/arabybot/ghost-barqiya/releases/latest/download/barqiya.zip).
2. In Ghost Admin open **Settings → Design & branding → Change theme → Upload theme**.
3. For Arabic, open **Settings → General → Publication language** and write `ar`.

## Settings

All are under **Settings → Design & branding → Theme**.

| Setting | What it changes |
|---|---|
| Colour scheme, form paper, stamp ink | The look |
| WhatsApp number | The reply button. Any way of writing the number works, with the country code |
| WhatsApp channel | A link under the subscription form |
| Forward button | Forwarding a post on WhatsApp |
| From line | Who the telegrams are from. Empty: the author of each post |
| Date stamp, end mark | The stamp, and the word that closes a post |
| List heading, list pictures | The list on the front page |
| Subscribe heading, subscribe text | The words above the subscription form |
| Show author, more from topic | Parts of the post page |

## Change it

The theme is plain Handlebars, one stylesheet and one script. Colours and sizes are the first lines of `assets/css/screen.css`. To add a language, copy `locales/en.json` under its code and translate the right side of each line.

`bash tests/start.sh` starts an Arabic and an English Ghost with the demo posts in Docker, and `bash build.sh` makes the ZIP file.

## بالعربية

قالب نشرة بريدية لمنصة Ghost شكله من نموذج البرقية: من وإلى والتاريخ وعدد الكلمات في رأس كل عدد، والعنوان على قصاصات من الورق، وبجواره ختم بالتاريخ. اكتب رقم واتساب في الإعدادات فيظهر زر «رد على واتساب» تحت كل عدد. يعمل بالعربية والإنجليزية والفرنسية بالملفات نفسها.

للتركيب: نزّل [`barqiya.zip`](https://github.com/arabybot/ghost-barqiya/releases/latest/download/barqiya.zip)، ثم ارفعه من **Settings ← Design & branding ← Change theme**، واكتب `ar` في **Publication language**.

## Credits

Made by the [ArabyBot](https://arabybot.com/?lang=en) team in Cairo. MIT licence. The typefaces keep their own licence, the [SIL Open Font License](assets/fonts/OFL.txt). The pictures of the demo are from the [Smithsonian Open Access collection](demo/images/CREDITS.md).

Questions and faults: [open an issue](https://github.com/arabybot/ghost-barqiya/issues) or write to support@arabybot.com.
