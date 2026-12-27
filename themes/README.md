# Sutoor (سطور)

A Typora theme for people who write Arabic and English in the same document. Every line starts from its own side: an Arabic paragraph from the right, an English one from the left, and the same for headings, list items, check boxes, quotes and table cells. There is nothing to switch.

![Sutoor by day](docs/day.png)

![Sutoor by night](docs/night.png)

[بالعربية](README.ar.md) · Page with pictures and download: https://arabybot.com/tools/typora-arabic-theme

## Install

1. Download `sutoor-theme.zip` and unpack it.
2. In Typora: Preferences > Appearance > Open Theme Folder.
3. Copy `sutoor.css`, `sutoor-night.css` and the folder `sutoor` (the fonts) into it.
4. Restart Typora and choose **Sutoor** or **Sutoor Night** from the Themes menu.

## What it does

- **Direction by line.** The first letter of a line decides, which is the rule Unicode gives for paragraphs. The bullet, the number or the check box moves to that side as well.
- **Code and formulas stay left to right**, also in the middle of an Arabic sentence.
- **Tables** run from the left. Right-align the first column in the Markdown (`| ---: |`) and the columns run from the right.
- **One font family for both scripts.** IBM Plex Sans Arabic and IBM Plex Sans are drawn to go together, so a mixed line keeps one height and one weight. The fonts are in the folder, nothing is loaded from the internet.
- **Day and night**, and a print style for PDF export.

## Only the direction, with the theme you already use

`direction-only.css` has the direction part and no colours or fonts. Paste it into `base.user.css` in the theme folder, and your present theme does the same.

## Good to know

- A line that opens with a word of the other language goes to that word's side. To hold an Arabic line on the right, begin it with `&rlm;`.
- Lists are indented on both sides, because either side may need room for the bullet.
- Source code mode stays left to right. The editor there works out the cursor's place by itself, and turning the lines would put it in the wrong spot.
- Tried in Typora 1.14.9 on Linux. The direction rules also run in WebKit, the engine Typora uses on a Mac, but we haven't tried the Mac program itself.

## Build

`sh build.sh` puts the themes together from `src/` into `dist/`.

## Licence

MIT for the theme. The fonts are IBM Plex, under the SIL Open Font License 1.1 (`sutoor/IBM-Plex-LICENSE.txt`).

Made by [ArabyBot](https://arabybot.com), a WhatsApp and Messenger bot for Arabic shops.
