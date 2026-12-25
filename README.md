# textarea-proofreader

Spelling and grammar check for any `<textarea>`, with [LanguageTool](https://languagetool.org) and a layer for everyday Arabic.

A "Check the text" button appears under the text box. Words that need a look get a line under them, inside the box, and one press puts each right. Try it: [Arabic proofreader](https://arabybot.com/tools/arabic-proofreader?lang=en) on arabybot.com.

![Arabic text with underlined words and the corrections below](docs/screenshot.png)

## Add it to a page

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/arabybot/textarea-proofreader@1/dist/textarea-proofreader.css">
<textarea data-proofreader="ar"></textarea>
<script src="https://cdn.jsdelivr.net/gh/arabybot/textarea-proofreader@1/dist/textarea-proofreader.js" defer></script>
```

No dependencies, 10 KB compressed. Every `textarea[data-proofreader]` on the page gets the button.

| Attribute | |
| --- | --- |
| `data-proofreader` | Language of the text: `ar`, `en-US`, `fr` or any code LanguageTool knows. Empty: it is detected. |
| `data-proofreader-dialect` | Egyptian, Gulf, Levantine and Maghrebi words such as عايز, أبغى, بدي are not marked. |
| `data-proofreader-server` | Address of your own LanguageTool server, such as `https://lt.example.com/v2`. |
| `data-proofreader-ui` | Language of the button and the list: `ar`, `en` or `fr`. Without it, the language of the page. |

From a script:

```js
import {attach} from "./src/index.js"; // or window.TextareaProofreader

const box = attach(document.querySelector("#reply"), {language: "ar", dialect: true});
await box.check();   // the list of remarks
box.destroy();
```

The text box sends an `input` event after every correction, so frameworks notice it, and `proofreader:done` with the list after every check.

## What it adds for Arabic

LanguageTool finds misspelled Arabic words, but the first suggestion is often a different word. For «هذة» it offers «هدة» before «هذه». This package:

- knows 200 of the most common misspellings (انشاء الله, لاكن, هذة, إستلام, الان) and puts the right word first, with و or ف in front too;
- chooses between إن and أن by the place in the sentence;
- finds Latin commas, semicolons and question marks inside Arabic text;
- drops suggestions that only move a space, and marks one word where the service marks two;
- leaves dialect words alone when you ask for it.

These work without a server, so they are still shown when the service is busy or out of reach.

What it does not do: turn dialect into formal Arabic, or find most mistakes of agreement. «المنتج جديدة» passes.

## Where the text goes

Nothing is sent while someone types. When the button is pressed, the browser sends the text and the language to LanguageTool's [public service](https://dev.languagetool.org/public-http-api), which allows 20 requests a minute for one address and no automated use, and asks for the visible link that stands beside the button: please keep it. Tell your visitors about it.

For a team, or for text that must stay inside, run [your own LanguageTool server](https://dev.languagetool.org/http-server) and set `data-proofreader-server`.

## Tests

`npm test` runs the checks in Node.js and in Chromium, Firefox and WebKit. The service is replaced by a stand-in; no text leaves the test machine.

This project is not part of LanguageTool. MIT, by [ArabyBot](https://arabybot.com/?lang=en).
