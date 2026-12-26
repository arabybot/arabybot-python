# ArabyBot UI

Chat and phone components for [shadcn/ui](https://ui.shadcn.com) projects that have Arabic in them. React, Tailwind CSS v4, TypeScript. They work left to right and right to left, in Arabic, English and French.

![The demo page: one conversation in English and in Arabic, side by side](docs/demo.png)

See every component live, in both directions: **[arabybot.com/ui](https://arabybot.com/ui/)**

## Components

| Name | What it does |
| --- | --- |
| `phone-input` | Mobile numbers of the 22 Arab League countries. The number stays left to right inside Arabic, `٠١٠٠` is read like `0100`, a pasted number picks its own country. The value is E.164. |
| `otp-input` | One real field under the boxes, so the phone can fill it in. Takes Arabic digits, and finds the code in a whole pasted message. |
| `chat-thread` | Customer, bot, person and team notes in one conversation. Every message keeps its own direction. |
| `template-preview` | A WhatsApp template from the JSON of Meta's Graph API, with its variables filled in and a list of what Meta would refuse. |
| `window-countdown` | What is left of the 24-hour customer service window, one cell for each hour. |
| `chat-button` | Opens a chat on WhatsApp, Messenger or Instagram. |
| `verify-phone` | Number, code, resend and errors in one form. You give it two functions. |

Helpers, installed with them or alone: `arabic-text`, `arab-phone`, `message-text`, `whatsapp-template`, `chat-link`. They are plain TypeScript functions, `message-text` returns React nodes.

## Install

One component:

```bash
npx shadcn@latest add https://arabybot.com/ui/r/phone-input.json
```

Or give the registry a name once, and use short names after that:

```bash
npx shadcn@latest registry add @arabybot=https://arabybot.com/ui/r/{name}.json
npx shadcn@latest add @arabybot/phone-input @arabybot/otp-input
```

The files land in your project and are yours to change. Radix, Base UI and React Aria projects all work: the only shadcn/ui component used is the style of your own `Button`. The one package added is `lucide-react`, which shadcn/ui projects have already.

## Use

```tsx
import { PhoneInput } from "@/components/ui/phone-input"

<label htmlFor="phone">رقم المحمول</label>
<PhoneInput
  id="phone"
  name="phone"
  locale="ar"
  defaultCountry="SA"
  onValueChange={(e164, phone) => console.log(e164, phone.problem)}
/>
```

```tsx
import { TemplatePreview } from "@/components/ui/template-preview"

// `template` as Meta's API returns it
<TemplatePreview template={template} values={{ body: ["Salma", "1024"] }} locale="ar" />
```

The [demo page](https://arabybot.com/ui/) has the code of each one.

- Put `dir="rtl"` and `lang="ar"` on the page or on any part of it. The components follow the direction of where they stand.
- `locale` is `"en"`, `"ar"` or `"fr"`. Every word can be replaced through `labels`.
- `digits="arab"` shows ٠١٢٣. Values are always `0-9`.

## Good to know

- The phone input checks the shape of a number: the length and the first digits of mobile numbers in each country. It cannot know whether the number is in use.
- `template-preview` checks the rules Meta documents: lengths, order of variables, buttons. Meta also reads the text, and that review is theirs alone.
- Nothing here calls a server. Sending a code or a message is up to your own functions.
- If you want the look of WhatsApp itself, take [WA UI](https://ui.meta-cloud-api.site). If you need Persian and Iranian formats, take [PersianLabs UI](https://ui.persian-labs.ir). If you need Hijri dates and Gulf money, take [DualKit](https://dualkit.dev). This registry is about Arabic, mixed conversations, and the tools around a business inbox.

WhatsApp, Messenger and Instagram are names of Meta, which has no part in this library. Their icons come from [Simple Icons](https://simpleicons.org) (CC0).

## Work on it

```bash
npm install
npm run dev        # the demo page, live
npm test           # unit tests
npm run registry   # writes r/
npm run demo       # writes site/
```

The tests on GitHub also add every item to new Vite and Next.js projects with the shadcn CLI, then check the types and build them.

## Licence

MIT. Made by [ArabyBot](https://arabybot.com/?lang=en), an inbox for WhatsApp, Instagram and Messenger.
