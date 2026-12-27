# searchable-arabic-pdf

Makes a scanned Arabic PDF searchable, inside the browser. [Tesseract](https://github.com/tesseract-ocr/tesseract) reads the pages, an invisible text layer is laid over them, and the pages keep their look. No server, and the file never leaves the device.

Try it on your own file: **[Searchable Arabic PDF](https://arabyhost.com/en/tools/searchable-arabic-pdf/)**, the page this was written for.

## What it does

- Opens a PDF, or photos of pages (JPG, PNG, WebP) as one document.
- Leaves pages that already have text as they are, and reads the rest: one to three pages at a time, by what the device can carry.
- Writes every word where it stands, along the slant of the line when the page went into the scanner crooked.
- Keeps Arabic in the order PDF readers expect, so that words are found and copied the right way round, with numbers and English inside.
- Tells for every page how sure the reading is. A person can then see which pages need a look.
- Can be stopped at any time; the pages that are finished are kept.

The letters are read by [arabic-ocr](https://github.com/arabybot/arabic-ocr), which adds to Tesseract what Arabic needs, the digits ٠-٩ above all.

## How well it works

Measured by looking up the words in the finished file with Chrome's PDF engine:

| Pages | Words found | Numbers found |
|---|---|---|
| 24 office pages (letters, contracts, minutes, reports), drawn and then made to look scanned | 97 % | 76 of 78 |
| 21 pages of old printed books from Wikisource | 63 %, from 31 % to 100 % by the page | |

A clear office scan is worth it; an old, worn book often is not, and the certainty of the page says so. Handwriting is not read. A page takes one to two seconds on a computer, and the file grows by less than 2 %.

Finding and copying were checked with the engine of Chrome and Edge (pdfium) and with the one of Firefox (pdf.js). In Firefox, brackets come out the wrong way round when copied, and words around numbers can change places.

`npm test` does the same with four of the office pages in Chromium, and also checks that the finished pages look exactly like the original ones, pixel for pixel.

## Install

```sh
npm install github:arabyhost/searchable-arabic-pdf#v1.0.0
npx searchable-arabic-pdf-files public/pdf
```

The second command fills one folder of your site with everything the tool loads: the scripts, pdf.js, pdf-lib, Tesseract and its models, 22 MB in all. A visitor's browser fetches 7 to 9 MB of it once, if your server compresses JavaScript. Files ending in `.mjs` must be served as `text/javascript`.

## Use

```js
import { open, make } from 'searchable-arabic-pdf';

const base = '/pdf/';
const file = await open(input.files, { base });
const pdf = await make(file, {
  base,
  done: (page, finished, all) => console.log(`page ${page.page}: ${page.own ? 'has text' : `${Math.round(page.sure)} % sure`}, ${finished} of ${all}`),
});
link.href = URL.createObjectURL(pdf);
```

Without a bundler, load `/pdf/searchable-pdf.js` with a script tag and use `SearchablePdf.open` and `SearchablePdf.make`. It loads the rest by itself when it is needed. [demo/index.html](demo/index.html) is a complete page: `npm install && npm run files`, then open `demo/` through any local web server.

| Option of `make` | |
|---|---|
| `base` | The folder from the second command, ending with a slash. |
| `lanes` | Pages read at the same time. By default 1 to 3. |
| `page` | `(page, part) => {}` while a page is read, `part` from 0 to 1. |
| `done` | `(result, finished, all) => {}` when a page is finished: its text, its words with their places, and how sure the reading is. |
| `stop` | A function that returns `true` when the person wants to stop. |

Errors carry a `code`: `password` (locked, or not allowed to be changed), `broken` (not a PDF or picture the browser can open), `one` (more than one PDF, or a PDF together with photos).

Also there: `text(file)`, the text of all pages; `draw(page, longest)`, for a preview; `lanes()`, what would be chosen on this device.

## Licence

MIT, © [ArabyHost](https://arabyhost.com/en/). Tesseract, tesseract.js, its models and pdf.js are Apache-2.0, pdf-lib is MIT; they are fetched, not included. The empty font in the text layer is Tesseract's `pdf.ttf` (Apache-2.0). Files that go wrong are welcome as [issues](https://github.com/arabyhost/searchable-arabic-pdf/issues); please leave out documents with other people's private data.
