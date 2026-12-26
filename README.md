# Storybook addon: Arabic text

Checks the Arabic text of every story and lists what is wrong with it, with the reason, the fix and an outline around each element.

![A story with an Arabic order card, and the panel that lists its problems](assets/panel-light.png)

It follows Storybook's [dark theme](assets/panel-dark.png) too.

For teams whose interface exists in Arabic and who do not all read it. A comma that curves the wrong way, a word whose dots are cut off or a font without Arabic letters is easy to miss when you cannot read the text.

## Install

```sh
npx storybook add storybook-addon-arabic-text
```

Or by hand:

```sh
npm install --save-dev storybook-addon-arabic-text
```

```ts
// .storybook/main.ts
export default {
  addons: ['storybook-addon-arabic-text'],
};
```

Open a story that has Arabic text and choose the **Arabic text** panel. Stories without Arabic are left alone.

It needs Storybook 11 and was tried with React, Vue, Svelte, Preact and HTML, all on Vite.

## What it finds

| Rule | | What is wrong |
| --- | --- | --- |
| `direction` | error | Arabic laid out left to right, so full stops, numbers and Latin words land in the wrong place |
| `font` | error | No font in `font-family` has the letters, so every device picks one of its own |
| `cut-text` | error | Dots, tails or whole words hidden by the height or the width of a box |
| `tight-lines` | error | Letters of one line reach into the next one |
| `letter-spacing` | error | `letter-spacing` on joined letters |
| `language` | warning | No `lang`, or the `lang` of another language |
| `punctuation` | warning | `,` `;` `?` where Arabic has its own marks, shown with the corrected text |
| `digits` | warning | ٠١٢٣ and 0123 in one text |
| `italic` | warning | Slanted letters, which Arabic type does not have |
| `case` | warning | `text-transform: uppercase` or small capitals, which do nothing to Arabic |
| `justify` | warning | Justified text, which only widens the spaces |

Some of these are measured and not guessed. `cut-text` and `tight-lines` compare where the ink of each word is with the box and the next line. `font` tries every letter of the text in every font of the list.

About `letter-spacing`: we measured the word «المنتجات» with 6px of spacing in three browsers in December 2026. In Chromium 161 and Firefox 162 it kept its width. In WebKit 27.2, the engine of Safari, it grew from 149 to 197 pixels.

Code, addresses and product names in Latin letters, text for screen readers only, lines that end in an ellipsis on purpose and boxes that scroll are not reported.

## Settings

Switch one rule off, or the whole check, for the project, a component or a story:

```ts
// .storybook/preview.ts
export default {
  parameters: {
    arabicText: {
      rules: { digits: false },
      // disable: true,
    },
  },
};
```

If your stories take their language from a toolbar, set `lang` and `dir` on the page or in a decorator as the real application does. Otherwise `language` and `direction` are reported, and rightly so.

## In a test

`checkArabicText` returns the same findings to a play function, so a story can fail in [Storybook's tests](https://storybook.js.org/docs/writing-tests):

```tsx
import { expect } from 'storybook/test';
import { checkArabicText } from 'storybook-addon-arabic-text';

export const InArabic = {
  play: async ({ canvasElement }) => {
    await expect(await checkArabicText(canvasElement)).toEqual([]);
  },
};
```

It takes the same settings as a second argument: `checkArabicText(element, { rules: { digits: false } })`.

## Good to know

- Everything runs in your browser. The addon sends nothing anywhere.
- Farsi, Urdu and other languages in Arabic letters are accepted in `lang`, but the rules were written with Arabic in mind.
- Text inside the shadow root of a web component is not checked.
- It does not check spelling or grammar. For that there is a free [Arabic proofreader](https://arabybot.com/tools/arabic-proofreader?lang=en), also as a [text box for your own page](https://github.com/arabybot/textarea-proofreader).
- Storybook 11.1 draws no outline around elements that a story puts straight into the body of the page, such as some dialogs. The panel lists them all the same.

## Working on it

```sh
npm install
npm run build
npm run storybook
npm test && npm run build-storybook && npm run test:storybook
```

Made by [ArabyBot](https://arabybot.com/?lang=en), which answers customers in Arabic on WhatsApp, Messenger and Instagram. Questions and missed cases: [open an issue](https://github.com/arabybot/storybook-addon-arabic-text/issues). MIT licence.
