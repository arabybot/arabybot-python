# Arabic Search for Joplin

A [Joplin](https://joplinapp.org/) plugin that finds notes in Arabic, however the word was typed.

![The panel beside a note: "kahraba" finds the electricity bill, whose title is in Arabic](images/franco.png)

To Joplin's own search الاهلى and الأهلي are two different words. This plugin adds a panel where they are one.

| You type | It finds |
|---|---|
| `الاهلى` | البنك الأهلي: one spelling for hamza, teh marbuta, alef maksura, vowel signs, tatweel and Arabic digits |
| `هندسين` | المهندسين: a part of a word is enough |
| `kahraba`, `madrasa`, `7esab` | الكهرباء, المدرسة, حساب: Arabic in Latin letters (Franco, Arabizi) |
| `hgfk;` | البنك: the word you meant, with the keyboard still in English. The other way round works too |
| `"اولياء الامور"` | the two words next to each other. Without the quotes they can be anywhere in the note |

The words you were looking for are marked in the title and in a line from the note. Notes with the word in their title come first, then the newest.

## Install

In Joplin open **Tools > Options > Plugins**, search for *Arabic Search* and press **Install**, then restart Joplin.

Open the panel with **Ctrl+Shift+A** (**Cmd+Shift+A** on a Mac), with the button above the note, or under **Edit > Arabic search**. Enter opens the first note, the arrow keys move through the others, and Escape closes the panel. In an Arabic Joplin the panel is in Arabic too.

It is made for Joplin on the desktop, version 3.0 or newer. Joplin's phone apps are not supported.

## Your notes stay where they are

- Nothing is sent anywhere. The plugin has no network code.
- It only reads. Your notes are not changed and nothing is saved next to them.
- The words of your notes are kept in memory while Joplin is open. They are read when you first open the panel, and after that only what changed.
- Notes in the trash, conflicts and notes that are still encrypted are left out. So are the texts inside attached files.

## How Franco is read

The Arabic word is already in your notes, so the plugin does not guess what you meant. It asks whether the Latin letters can spell the Arabic word, using the letter tables of ArabyBot's [Franco converter](https://arabybot.com/tools/franco-to-arabic?lang=en). `masraf`, `massraf` and `masraaf` all spell مصرف.

## Build and test

```bash
npm install
npm run dist    # publish/com.arabybot.joplin.arabic-search.jpl
npm test        # the search
npm run test:joplin -- /path/to/joplin    # the packed plugin inside the real Joplin
```

GitHub runs both for every change, with the oldest and a current version of Joplin. `src/franco-table.js` is made by `tools/franco-table.js`.

MIT licence. Made by [ArabyBot](https://arabybot.com/tools/joplin-arabic-search?lang=en). Questions: support@arabybot.com
