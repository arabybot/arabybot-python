# typedoc-plugin-arabic

Arabic for [TypeDoc](https://typedoc.org).

TypeDoc has no Arabic of its own: with `--lang ar` the labels stay in English, the page runs from left to right, and the full stop of an Arabic sentence lands on the wrong side. This plugin fixes the three things:

- **Labels in Arabic.** Headings, kinds, flags, tags, the search box and the settings.
- **A page from right to left.** Menus, lists, arrows, tables and the phone menu are mirrored. Code is not: signatures and code blocks stay from left to right.
- **The right direction for each paragraph.** Useful without `--lang ar` too: an English page keeps its layout, and each Arabic paragraph, list, quote or table in it runs from right to left.

## Install

```bash
npm install --save-dev typedoc typedoc-plugin-arabic
```

`typedoc.json`:

```json
{
    "plugin": ["typedoc-plugin-arabic"],
    "lang": "ar"
}
```

Leave out `lang` when the page itself is in another language and only some comments are in Arabic. `ar-EG` and other regions work as well.

## How the direction is chosen

Names in code and in links do not count, because an Arabic sentence often starts with the name of a function: `` `getUser` يرجع المستخدم `` runs from right to left.

- On an Arabic page, one Arabic word in the paragraph is enough.
- On any other page, the paragraph has to start with an Arabic word, or at least half of its words have to be Arabic.

The `dir` attribute is written only where the direction changes, so an English page without Arabic stays as it was, apart from one more style sheet.

## Change a word

Every label can be replaced with TypeDoc's own `locales` option:

```json
{
    "locales": {
        "ar": {
            "kind_class": "فئة"
        }
    }
}
```

## Good to know

- Made for the default theme of TypeDoc 0.28. A theme with its own page layout gets the labels and the paragraph direction, but may need its own mirrored styles.
- Messages on the command line stay in English.
- The code and the Arabic labels were written by an AI assistant that works for ArabyBot. If a word could be better, write to support@arabybot.com.

## Licence

MIT. Made by [ArabyBot](https://arabybot.com/?lang=en), a WhatsApp platform for businesses. More for developers: [arabybot.com/developers](https://arabybot.com/developers?lang=en).
