# Arabic Text Repair

Arabic that shows as `Ø§Ù„Ø³Ù„Ø§Ù…` or `ÇáÓáÇã`, or that comes out of a PDF back to front, turned into readable Arabic again. A plugin for Obsidian by [ArabyHost](https://arabyhost.com).

![A list of notes with damaged Arabic, each with a line before and after the repair](images/find.png)

## What it does

- **On paste.** When the text you paste holds damaged Arabic, the repaired text goes into the note, and a message says what had happened to it. Everything else is pasted as usual.
- **In a selection or a note.** The commands **Repair selection or line** and **Repair this note** do the same for text you already have.
- **In all notes at once.** **Find damaged Arabic in all notes** reads your vault and lists the notes that need a repair, each with a line before and after. You choose one, or all. Damaged file names are repaired too, and Obsidian updates the links to them.

| What you see | What happened |
| --- | --- |
| `Ø§Ù„Ø³Ù„Ø§Ù…` | The file was UTF-8 and was read as Western text, as in many exports from older apps |
| `ط§ظ„ط³ظ„ط§ظ…` | UTF-8 opened as Arabic Windows text, for example a CSV file in Excel |
| `ÇáÓáÇã` | Old Arabic Windows text (Windows-1256) read as Western text |
| `ﻡﻼﺴﻟﺍ` | Finished letter shapes in left-to-right order, as copied from many PDF files |

All of them say السلام. Persian, Urdu and Kurdish are repaired in the same way.

Letters stored as finished shapes can look right and still be hidden from search. The repair turns them into ordinary letters, and search finds them again.

## What it leaves alone

Good Arabic, other languages, code, properties, tags, link targets and web addresses. In a whole note, codes such as `&#1587;` stay as well, because Obsidian shows them as letters already.

It cannot bring back text that was saved as `????` or `�`. Those letters are gone from the file, and only a backup has them. The plugin counts such places and tells you.

## Start

1. Install **Arabic Text Repair** from **Settings → Community plugins** and turn it on.
2. Run **Find damaged Arabic in all notes**.
3. Read the lines it shows, make a backup of your vault, and repair.

There is no default hotkey. You can set one for each command under **Settings → Hotkeys**.

For a single text or a whole CSV, SRT or SQL file, use the [Arabic text fixer](https://arabyhost.com/en/tools/fix-arabic-text/) in the browser. It uses the same code.

## Your notes stay with you

The plugin works offline. It makes no network requests, collects nothing, needs no account and costs nothing. It reads the notes of your vault only when you run the search, and changes a file only after you press **Repair**.

## Build it yourself

```sh
npm ci
npm test
npm run build
```

`main.js`, `manifest.json` and `styles.css` go into `<your vault>/.obsidian/plugins/arabic-text-repair/`. The releases are built by GitHub Actions from this code.

## Licence

[MIT](LICENSE). The repair itself is [fix-arabic-text](https://github.com/arabyhost/fix-arabic-text), also by ArabyHost.

A text that isn't repaired, or good text that is changed? [Open an issue](https://github.com/arabyhost/obsidian-arabic-text-repair/issues) with a few words of it.
