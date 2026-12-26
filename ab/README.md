# Franco to Arabic

Write Arabic on a Latin keyboard, the way people do in chats (`ezayak ya sa7by`), and get Arabic letters in your notes: إزيك يا صاحبي. A plugin for Obsidian by [ArabyBot](https://arabybot.com).

![The list of Arabic spellings that opens while typing 3aref](images/typing.png)

## What it does

- **While you type.** A small list shows the Arabic spellings of the word before the cursor. Space, a comma or Enter takes the marked one. The arrow keys choose another. Escape leaves the word in Latin letters.
- **In text you already have.** Select a paragraph and choose **Convert to Arabic** in the right-click menu, or run the command **Convert selection or line to Arabic**.
- **Your Markdown stays as it is.** Code, links, tags, tasks, properties, math, HTML and block IDs are not touched. The text of a link is converted, its address is not.
- **Names in capitals stay.** `ab3at el PDF` keeps `PDF`. You can turn this off.
- **Every word is a choice.** Franco has no fixed spelling, so one Latin word can stand for several Arabic ones: `sa7by` is صاحبي or سحبي. The list puts the more usual one first, and a word list of 36,000 words decides which that is.

It knows the numbers people use for Arabic letters (2, 3, 5, 6, 7, 8, 9 and `3'`, `7'`), the article joined or apart (`el makan`, `elmakan`), and colloquial words of Egypt first.

## Start

1. Install **Franco to Arabic** from **Settings → Community plugins** and turn it on.
2. Run the command **Turn suggestions while typing on or off**, or press the button in the ribbon. The status bar shows `Franco ← ع` while it is on.
3. Write `sabah el5eir`.

There is no default hotkey. You can set one for each command under **Settings → Hotkeys**.

To try the conversion without installing anything, use the [Franco to Arabic converter](https://arabybot.com/tools/franco-to-arabic?lang=en) in the browser.

## Your notes stay with you

The plugin works offline. It makes no network requests, collects nothing, needs no account and costs nothing. It changes a note only when you type, accept a spelling or run a command, and undo brings the Latin text back.

## Where it can go wrong

- English words inside a Franco sentence are read as Franco too. Press Escape, or choose the last line of the list, to keep them.
- Vowels are often left out in Franco. Check names of people and places.
- On phones the list opens as well. Tap a spelling, because the space bar of a phone keyboard cannot choose it.

## Build it yourself

```sh
npm ci
npm test
npm run build
```

`main.js`, `manifest.json` and `styles.css` go into `<your vault>/.obsidian/plugins/franco-to-arabic/`. The releases are built by GitHub Actions from this code.

## Licence

The code is under the [MIT licence](LICENSE). The word list `src/words.txt` is under [CC BY-SA 4.0](NOTICE.md).

Found a word that comes out wrong? [Open an issue](https://github.com/arabybot/obsidian-franco-to-arabic/issues) with the Latin word and the Arabic one you meant.
