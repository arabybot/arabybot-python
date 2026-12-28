# Arabic Search for Eclipse

The same Arabic word is written in many ways: `أحمد`, `احمد`, `أَحْمَد`. In source files it often is not written in letters at all: a properties file says `\u0623\u062D\u0645\u062F`, an HTML page says `&#1571;&#1581;&#1605;&#1583;`. Eclipse's own search finds only the form you type. This plug-in adds a page to the search dialog that finds all of them.

![The Arabic Search page of Eclipse's search dialog](docs/dialog.png)

Type `متاخر` and the search also finds:

| In the file | Why |
|---|---|
| `متأخر`, `مُتأخِّر`, `متـــأخر` | hamza, vowel signs and tatweel do not count |
| `\u0645\u062A\u0623\u062E\u0631` | escapes of Java, properties, JSON and JavaScript, `\u{623}` too |
| `&#1605;&#1578;&#1571;&#1582;&#1585;`, `&#x645;…` | character references of HTML and XML |
| `ﻣﺘﺄﺧﺮ` | joined shapes that old programs and PDF files leave behind |

Letters that people swap count as one: `أ إ آ ٱ ا`, `ى ئ ي`, `ؤ و`, `ة ه`, and the Persian `ک ی`. Digits match in any form: `123`, `١٢٣`, `۱۲۳`. The results open in Eclipse's Search view with the place marked, and "Replace All…" works on them. It writes letters, not escapes, so a `.properties` file needs UTF-8 as its encoding first.

## Install

Needs Eclipse 2022-12 (4.26) or later. In Eclipse:

1. *Help > Install New Software…*, and paste this into *Work with*:

   ```
   https://arabybot.com/eclipse/
   ```

2. Tick *Arabic Search* and follow the steps. The plug-in is not signed, so Eclipse asks whether you trust it.
3. Restart Eclipse.

## Use

Open *Search > Arabic Text…*, or press Ctrl+H and choose the *Arabic Search* tab.

- **Also with other spellings** is on. Without it only your spelling is found, still with or without vowel signs, in letters and in escapes.
- **Whole words only** leaves out longer words: `حمد` no longer finds `أحمد` or `حمدي`. The article counts as part of the word, so `طلب` does not find `الطلب`.
- **File name patterns** and the scope at the bottom work as on Eclipse's File Search page.

Select a word in the editor first and it is already in the box, in letters, even when the file has it in escapes.

The page speaks English, Arabic and French, after the language of Eclipse.

## What it does not do

It compares letters and knows no grammar: `كتاب` does not find `كتب`. It reads a file in the encoding Eclipse has set for it, so a file in the wrong encoding has no Arabic to find. Nothing leaves your computer.

## Build and test

```bash
mvn verify                                                          # Eclipse 2022-12, with Java 21
mvn verify -Declipse.release=2026-12 -Declipse.java=JavaSE-25       # with Java 25
```

Maven 3.9 builds it. The tests start a real Eclipse, open the dialog, type, tick and press Search, so on a server run them under `xvfb-run`. The update site is then in `com.arabybot.eclipse.search.site/target/repository`.

MIT licence. Made by [ArabyBot](https://arabybot.com/?lang=en), Arabic customer service on WhatsApp, Instagram and Messenger. Eclipse is a trademark of the Eclipse Foundation; this plug-in is not affiliated with it.
