# arabic-ocr

Arabic text from a picture, inside the browser. [Tesseract](https://github.com/tesseract-ocr/tesseract) reads the letters, through [tesseract.js](https://github.com/naptha/tesseract.js); this package does what Arabic needs around it. No server, no key, and the picture never leaves the device.

Try it on your own picture: **[Arabic image to text](https://arabybot.com/tools/arabic-image-to-text?lang=en)**, the page this was written for.

## What it adds to Tesseract

- **The digits ٠١٢٣٤٥٦٧٨٩.** Tesseract's Arabic models often drop them or take them for letters. Here every number is cut out of the picture and read by a small network of its own (32 KB), trained on open Arabic typefaces.
- **Pictures as people have them.** Small screenshots are enlarged, dark screens are turned over, shadows and coloured backgrounds are evened out.
- **English inside Arabic.** Words and numbers in Latin letters get a second reading with the English model.
- **Lines that were passed over.** Ink that no word covers is read again.
- **Honest answers.** Every word comes with its place in the picture and how sure the reader is, so you can mark what needs a look.

## How well it reads

The 80 pictures in [test/pictures](test/pictures) are ten short texts in eight looks: five typefaces, small letters, a dark screen and a chat bubble. `npm test` reads them in Chromium and compares every character:

| | |
|---|---|
| Characters wrong | 2.1 % |
| Numbers right | 157 of 176 |
| Time | about 0.6 seconds a picture on a server |

They are drawn, not photographed, so read this as clean screenshots. It is **not made for** handwriting, decorative scripts such as Nastaliq, or very faint and crowded scans. Vowel marks are not counted in the test and are often lost.

## Install

```sh
npm install github:arabybot/arabic-ocr#v1.0.0
npx arabic-ocr-files public/ocr
```

The second command fills one folder of your site with everything the reader loads: the scripts, Tesseract's WebAssembly, and its models `ara`, `Arabic` and `eng` from [tessdata_fast](https://github.com/tesseract-ocr/tessdata_fast) 4.1.0, checked against their known sums. A visitor's browser fetches about 6 MB of it once for a picture in Arabic, 8 MB when there is English in it, if your server compresses JavaScript.

## Use

```js
import { read } from 'arabic-ocr';

const picture = await createImageBitmap(file);
const { text, lines, sure } = await read(picture, picture.width, picture.height, { base: '/ocr/' });

for (const line of lines)
  for (const word of line.words)
    if (word.sure < 80) console.log('worth a look:', word.text, word.box);
```

Without a bundler, load three files and use `ArabicOcr`:

```html
<script src="/ocr/tesseract.min.js"></script>
<script src="/ocr/arabic-digits.js"></script>
<script src="/ocr/arabic-ocr.js"></script>
```

[demo/index.html](demo/index.html) is a complete page of this kind: `npm install && npm run files`, then open `demo/` through any local web server.

### `read(source, width, height, options)`

`source` is anything a canvas can draw: an image, an `ImageBitmap`, a canvas, a video frame.

| Option | |
|---|---|
| `base` | The folder from the second command, ending with a slash. |
| `layout` | Tesseract's page segmentation mode. `3` (default) finds the layout by itself, `6` is one block, `7` one line. |
| `lane` | To read several pictures side by side, give each a lane of its own: `0`, `1`, `2`. Each lane needs memory for its own reader. |
| `latin` | `false` leaves out the second reading of Latin words. |
| `again` | `false` leaves out the second look at lines that were passed over. |
| `progress` | `(part, stage) => {}`, with `part` from 0 to 1. |

The answer holds `text`, `lines`, `sure` (the average, 0 to 100) and `prepared`. The boxes are pixels of `prepared.canvas`; a place in your own picture is `(box - prepared.margin) / prepared.scale`.

Also there: `prepare()`, the cleaning of the picture alone; `repair(text)`, which puts right what the Arabic models get wrong the same way every time and also helps with text from another Tesseract; `close()`, which ends the readers and frees their memory.

## The digits reader

`src/digits.json` can be rebuilt from nothing with the three scripts in [training](training):

```sh
node training/fonts.mjs          # 73 files of open Arabic typefaces (SIL Open Font License), from Google Fonts
node training/draw.mjs           # draws numbers, blurs them, adds noise, and cuts them into signs
node training/train.mjs --hold   # keeps seven typefaces out of the lesson and tells how well they are read
node training/train.mjs          # learns from all of them and writes src/digits.json
```

It knows the ten digits, the Persian forms ۴۵۶, the separators `/ . - ٫` and the percent sign. On seven typefaces it had never seen it named 98 % of the signs rightly; of those it was sure about, 1 in 190 was wrong. Whatever it is not sure of stays as Tesseract read it.

## Related

[Searchable Arabic PDF](https://arabyhost.com/en/tools/searchable-arabic-pdf/) uses the same reader to put a text layer over scanned PDF pages.

## Licence

MIT, © [ArabyBot](https://arabybot.com/?lang=en). Tesseract, tesseract.js and the models are Apache-2.0 and are fetched, not included. Mistakes and pictures that are read badly are welcome as [issues](https://github.com/arabybot/arabic-ocr/issues); please leave out pictures with other people's private data.
