# Chat Message Templates for Penpot

Write a WhatsApp-style message template inside [Penpot](https://penpot.app), check it against the limits Meta documents, and place it on the canvas as ordinary layers you can edit.

![The plugin beside a message it placed: header, body with bold text, footer and two buttons](docs/plugin.png)

## What it does

- **Write**: a header (text or picture), a body with variables such as `{{1}}` and a sample value for each, a footer, and up to three buttons (reply, link, call). `*bold*`, `_italic_` and `~struck~` are drawn as styles.
- **Check**: lengths (header 60, body 1,024, footer 60, button label 40 characters), variables at the start or the end, gaps in their numbers, uneven braces, missing samples, marks in the header, variables in the footer, the number and order of buttons, shortened links. Each finding is a sentence that says what to change.
- **Place**: the message alone, or a chat screen of 360 × 720 around it. Text is text, buttons are boards with a layout, the bubble grows with its content.
- **Edit again**: select a message that was made here and press "Edit it". The update takes the place of the old one.
- **Two directions**: Arabic text gives a mirrored bubble with right-to-left layers. The panel itself speaks English and Arabic.

![An Arabic chat screen with an appointment reminder and three reply buttons](docs/arabic.png)

The bubble, the icons and the colours were drawn for this plugin. They are neutral on purpose: no app's logo or screen is copied.

## Install

In Penpot open the plugin manager (`Ctrl/Cmd` + `Alt` + `P`) and paste

```
https://arabybot.com/penpot/message-templates/manifest.json
```

It works on penpot.app and on a Penpot of your own. The plugin asks for two permissions: to read the content (to find a message made before) and to change it (to draw).

## Privacy

There is no account and no request to a server while you work. The draft is kept in the message's own layer data, inside your Penpot file, so a colleague can edit it again. Your language is remembered by your browser.

## What the check cannot know

Whether Meta approves a template depends on its category and wording, and is decided after you submit it. A clean check means that the documented limits are kept. They were read on 26 December 2026 in Meta's pages on [components](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/components) and [review](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-review).

Three buttons can be drawn because WhatsApp itself folds the rest behind "See all options".

## Work on it

The plugin is the folder `public/`: plain files, no build.

```
npm install
npm test          # the rules, with Node only
npm run types     # plugin.js against Penpot's published types
npm run serve     # http://localhost:4400/public/manifest.json for your own Penpot
npm run penpot    # the whole plugin in a real Penpot at http://localhost:9001
```

The last one needs a running Penpot with the profile named in [`tests/workspace.mjs`](tests/workspace.mjs). [The workflow](.github/workflows/tests.yml) starts one from Penpot's own compose file.

To host it yourself, serve `public/` with `Access-Control-Allow-Origin: *` and without `X-Frame-Options`. [`public/.htaccess`](public/.htaccess) does so for Apache and LiteSpeed.

## Made by

[ArabyBot](https://arabybot.com/?lang=en), a platform for customer conversations in Arabic and English. Written with the help of an AI assistant and tested in Penpot 2.20. [MIT licence](LICENSE). WhatsApp is a trademark of its owner; this plugin is not affiliated with it.
