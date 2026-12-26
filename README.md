# Storybook addon: RTL side by side

Shows each story left to right and right to left at the same time, and lists what did not mirror.

![One story in both directions, with the CSS that kept its place listed below](assets/panel-light.png)

It follows Storybook's [dark theme](assets/panel-dark.png) too.

Changing the direction shows you a mirrored page. It does not tell you what should have moved and did not. This addon lays the story out both ways, compares the two, and names the rule, the icon or the box, with the property to use instead.

## Install

```sh
npx storybook add storybook-addon-rtl-side-by-side
```

Or by hand:

```sh
npm install --save-dev storybook-addon-rtl-side-by-side
```

```ts
// .storybook/main.ts
export default {
  addons: ['storybook-addon-rtl-side-by-side'],
};
```

It needs Storybook 11 and was tried with React, Vue, Svelte, Preact and HTML, all on Vite.

## The two frames

The second frame is the same story in the other direction, with the same controls and the same viewport. The button in the toolbar hides it, and your browser remembers the choice.

`dir` is set on the page. If your stories take their language from a toolbar, give the right-to-left frame the values it needs, and it shows real Arabic, Hebrew or Farsi text:

```ts
// .storybook/preview.ts
export default {
  parameters: {
    rtlSideBySide: { rtlGlobals: { locale: 'ar' } },
  },
};
```

In a decorator, the direction is there as `context.globals.direction`, `ltr` or `rtl`. Use it for component libraries that want to be told.

## The panel

| Part | What it lists |
| --- | --- |
| CSS that names a side | Rules with `margin-left`, `padding-right`, `left`, `border-left`, `text-align: left`, `float`, corners, backgrounds and more that held an element in place, each with its logical property. For a Tailwind class, the class to use: `ml-2` becomes `ms-2` |
| Icons | Arrows, chevrons, back, next and reply icons that point the same way in both directions |
| Too wide | What scrolls the page sideways, is lost past an edge, or is wider than its own box, per direction |
| Stayed on the same side | Boxes that did not move although no rule explains it, often because of a transform or a script |

Press a row to outline its elements in both frames.

A rule is listed only when it made a difference. `margin: 0 8px`, a centred `left: 50%`, a rule you already correct under `[dir="rtl"]`, and anything inside an element with a `dir` of its own, such as a phone number or a piece of code, are left out. Check marks, play buttons and clocks are not taken for arrows.

## Settings

For the project, a component or a story:

```ts
parameters: {
  rtlSideBySide: {
    rules: { css: false }, // also: icon, overflow, position
    // disable: true,
  },
}
```

If a tool turns your CSS around when the direction changes, such as `stylis-plugin-rtl` in a theme provider, switch `css` off. The two frames are real pages and still show what your users get. Tools that write `[dir="rtl"]` rules at build time, such as `postcss-rtlcss`, need no setting.

## In a test

`compareDirections` returns the same lists to a play function, so a story can fail in [Storybook's tests](https://storybook.js.org/docs/writing-tests):

```tsx
import { expect } from 'storybook/test';
import { compareDirections } from 'storybook-addon-rtl-side-by-side';

export const Mirrors = {
  play: async ({ canvasElement }) => {
    const { css, icon, overflow } = compareDirections(canvasElement);
    await expect([...css, ...icon, ...overflow]).toEqual([]);
  },
};
```

## Other addons for right to left

[storybook-addon-rtl](https://www.npmjs.com/package/storybook-addon-rtl) and its relatives add a button that changes the direction of the one frame. If that is all you need, they are smaller. This one keeps both directions in view and finds what to change.

## Good to know

- The frames are two separate pages. A play function runs in both, and a click in one does nothing in the other. A changed control loads the second frame again.
- Stylesheets from another site cannot be read by a page. The panel names them.
- Web components are compared from the outside. What is inside a shadow root is shown in both frames and not checked.
- Everything runs in your browser. The addon sends nothing anywhere.

## Working on it

```sh
npm install
npm run build
npm run storybook
npm test && npm run build-storybook && npm run test:storybook
```

Which properties turn around by themselves, and which icons to mirror, is explained in a free lesson: [CSS for Arabic](https://arabyhost.com/en/courses/accessible-arabic-websites/rtl-css/). Made by [ArabyHost](https://arabyhost.com/en/), web hosting and domains, Cairo. Questions and missed cases: [open an issue](https://github.com/arabyhost/storybook-addon-rtl-side-by-side/issues). MIT licence.
