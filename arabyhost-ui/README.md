# ArabyHost UI

Components for hosting, domain and developer panels in [shadcn/ui](https://ui.shadcn.com) projects. React, Tailwind CSS v4, TypeScript. They work left to right and right to left, in Arabic, English and French.

![The demo page: a domain panel with usage and DNS records](docs/demo.png)

See every component live, in both directions: **[arabyhost.com/ui](https://arabyhost.com/ui/)**

## Components

| Name | What it does |
| --- | --- |
| `domain-search` | A search box for names, with your own check behind it. Reads Arabic names, shows their `xn--` form, and says why a name cannot be a domain. |
| `dns-records-table` | Records with type badges and copy buttons, or all of them as a zone file. Left to right in Arabic pages too. |
| `domain-expiry-badge` | "Expires in 17 days", in the words of the language, louder as the day comes near. |
| `usage-meter` | Disk, mailboxes, traffic: how much, of how much, filled by what. |
| `plan-comparison` | Plans side by side with a monthly and yearly switch. One plan at a time on a phone. |
| `code-block` | Code with Arabic comments that stay in place, terminals that copy only the commands, and hidden direction characters made visible. |
| `copy-button` | Copies, and says so to screen readers. |
| `domain-panel` | One domain on one card, made of the parts above. |

Helpers, installed with them or alone: `domain-name` (reading, punycode and back) and `dns-zone` (zone file lines). Plain TypeScript, no packages.

## Install

One component:

```bash
npx shadcn@latest add https://arabyhost.com/ui/r/domain-search.json
```

Or give the registry a name once, and use short names after that:

```bash
npx shadcn@latest registry add @arabyhost=https://arabyhost.com/ui/r/{name}.json
npx shadcn@latest add @arabyhost/domain-search @arabyhost/usage-meter
```

The files land in your project and are yours to change. Radix, Base UI and React Aria projects all work: the only shadcn/ui component used is the style of your own `Button`. The one package added is `lucide-react`, which shadcn/ui projects have already.

## Use

```tsx
import { DomainSearch } from "@/components/ui/domain-search"

<DomainSearch
  tlds={["com", "net", "store"]}
  check={async (domains, signal) => {
    // Names as DNS writes them: ["xn--pgbep1f.com", ...]
    const answer = await fetch("/api/domains?" + new URLSearchParams({ q: domains.join() }), { signal })
    return answer.json() // [{ domain, status: "available" | "taken" | "unknown", price? }]
  }}
  onChoose={({ domain }) => router.push("/order/" + domain)}
/>
```

The [demo page](https://arabyhost.com/ui/) has the code of each one.

- Put `dir="rtl"` and `lang="ar"` on the page or on any part of it. The components follow the direction of where they stand. Domains, records and code stay left to right.
- `locale` is `"en"`, `"ar"` or `"fr"`. Every word can be replaced through `labels`.
- `digits="arab"` shows ٠١٢٣.

## Good to know

- Nothing here calls a server. `domain-search` asks the function you give it: your registrar's API, or RDAP, on your own server.
- `domain-name` encodes with the browser's own rules and refuses Arabic and Latin letters mixed in one name. Registries have further rules about which letters they accept.
- `dns-records-table` shows records, it does not edit them.
- The demo page is written in Thmanyah Sans, which its licence does not let us pass on. The components use the font of your project.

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

MIT. Made by [ArabyHost](https://arabyhost.com/en/), web hosting and domains for Egypt and the Arab world.
