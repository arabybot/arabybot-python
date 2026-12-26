# Placeholder and Link Check for Penpot

Finds what should not go live with a [Penpot](https://penpot.app) design: leftover placeholder text, web and email addresses with mistakes, and damaged Arabic.

![The findings beside a draft of a bakery's home page](docs/plugin.png)

## What it finds

| Group | Examples |
| --- | --- |
| Placeholders | lorem ipsum (also «لوريم إيبسوم»), "Your text here", TODO notes, John Doe, 123 Main Street, unfilled `{{name}}` fields, XX instead of a value, a layer that still says "Heading" |
| Links | `htp://`, `www.site,com`, `name@gmial.com`, example.com, localhost and private addresses, preview addresses, links without https, prototype links that open nothing, one domain spelled two ways |
| Arabic | text pasted as ready-made letter shapes, text read in the wrong encoding, Latin commas and question marks, an Arabic sentence set left to right |
| Details | an old copyright year, two spaces in a row |

"Fix" means almost surely wrong. "Look" means that a person should decide.

## What you can do with a finding

- **Show** selects the layer and brings it into view, on whatever page it is.
- **Change to …** writes the correction, for one layer or for all that share the mistake. Undo works as usual. A layer that mixes several styles is only selected, because writing into it would flatten them, and a text that changed after the check is never overwritten.
- **Ignore** is remembered in the file, so your team sees the same list.
- **Copy as a list** gives a plain text for a task or a message.

The **Domains** tab lists every domain in the design. On request it asks whether each one exists, has a website address and, where an email is shown, a mail server.

![The domains of the design, and which of them exist](docs/domains.png)

## Install

In Penpot open the plugin manager (`Ctrl/Cmd` + `Alt` + `P`) and paste

```
https://arabyhost.com/penpot/placeholder-check/manifest.json
```

It works on penpot.app and on a Penpot of your own. The panel speaks English and Arabic.

## Privacy

The text of your design is read and judged in your browser and goes nowhere. If you press "See whether they exist", your browser sends the domain names, and nothing else, to [Google Public DNS](https://developers.google.com/speed/public-dns/docs/doh/json). There is no account and no server of ours in between.

## What it cannot know

It does not open the addresses, so a page that has moved is not noticed. Prices, names, dates and claims still need a reader. The word lists cover English and Arabic.

## Work on it

The plugin is the folder `public/`: plain files, no build. The rules are in [`public/rules.js`](public/rules.js), the sentences in [`public/words.js`](public/words.js).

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

[ArabyHost](https://arabyhost.com/en/), web hosting and domains for Egypt and the Arab world. What else to look at on the day a site opens is in our [checklist before launch](https://arabyhost.com/en/guides/checklist-before-launch/). Written with the help of an AI assistant and tested in Penpot 2.20. [MIT licence](LICENSE).
