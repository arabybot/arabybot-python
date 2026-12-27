# Domain expiry for Convex

[![Tests](https://github.com/arabyhost/convex-domain-expiry/actions/workflows/tests.yml/badge.svg)](https://github.com/arabyhost/convex-domain-expiry/actions/workflows/tests.yml) [![npm](https://img.shields.io/npm/v/convex-domain-expiry)](https://www.npmjs.com/package/convex-domain-expiry)

A [Convex component](https://www.convex.dev/components) that watches domain names and calls your app before they expire. For apps whose users bring their own domain: when `shop.example.com` stops working because somebody forgot to renew `example.com`, you know first.

![Domain names with the days left until each one expires](https://raw.githubusercontent.com/arabyhost/convex-domain-expiry/main/docs/thumbnail.png)

```ts
await domains.watch(ctx, "shop.example.com", { owner: teamId });

// 30, 7 and 1 days before the date, the component calls a mutation of yours:
// { domain: "example.com", daysLeft: 7, expiresOn: "2027-03-14", owner: teamId, … }
```

- **From the registry itself.** Dates are read over [RDAP](https://about.rdap.org/), the public service that replaced WHOIS. No key and no account.
- **Finds the domain in what users type.** `https://shop.example.co.uk/cart` is watched as `example.co.uk`.
- **More than dates.** It also warns when a domain is on hold, was not renewed, is about to be deleted or is not registered.
- **Each warning once**, and again after a renewal, for the next date.
- **Gentle.** A domain that is years away is asked about once a week, one that is close every day.

## Install

```bash
npm install convex-domain-expiry
```

Add it in `convex/convex.config.ts`, with the mutation to call and the days to call it on:

```ts
import domainExpiry from "convex-domain-expiry/convex.config.js";
import { defineApp } from "convex/server";
import { internal } from "./_generated/api.js";

const app = defineApp();
app.use(domainExpiry, { env: { ON_DUE: internal.domains.onDue, WARN_DAYS: "30,7,1" } });

export default app;
```

Both are optional: without `ON_DUE` the component only keeps the dates, and `30,7,1` is what it uses by itself. It needs Convex 1.52 or newer.

## Watch and warn

```ts
import { DomainExpiry, domainValidator, onDueArgs } from "convex-domain-expiry";
import { v } from "convex/values";
import { components } from "./_generated/api.js";
import { internalMutation, mutation, query } from "./_generated/server.js";

const domains = new DomainExpiry(components.domainExpiry);

export const list = query({
  args: {},
  returns: v.array(domainValidator),
  handler: async (ctx) => domains.list(ctx, { owner: await teamOf(ctx) }),
});

export const onDue = internalMutation({
  args: onDueArgs,
  returns: v.null(),
  handler: async (ctx, { notice }) => {
    // Schedule your e-mail or message here. notice.owner says whose domain it is.
    return null;
  },
});
```

| Method | |
| --- | --- |
| `watch(ctx, name, { owner })` | Starts watching. The first answer comes a moment later, and queries that show it update by themselves. Text that is not a domain name throws. |
| `unwatch(ctx, name, { owner })` | Stops watching. |
| `check(ctx, name, { owner })` | Asks the registry again now, at most once a minute. For a "Check again" button. |
| `get(ctx, name, { owner })` | One name, or `null`. |
| `list(ctx, { owner, limit })` | An owner's names, the nearest date first. |
| `daysUntil(expiresOn)` | Whole days until a date, for the browser. |

`owner` is any text of yours: a user, a team, a shop. Without it the names belong to the app itself, which suits your own domains.

## What a domain can be

| `status` | |
| --- | --- |
| `checking` | Not asked about yet. |
| `ok` | Registered. `expiresOn` and `registrar` are filled in when the registry gives them. |
| `expired` | The date has passed. Most registrars still renew it for some weeks. |
| `on_hold` | Switched off by its registrar or registry: the site and the mail do not work. |
| `redemption` | It was not renewed. Its registrar can usually still bring it back, for a higher price. |
| `pending_delete` | It will be free for anybody within days. |
| `not_found` | Nobody has registered it. |
| `no_date` | Its registry publishes no date. Many country endings do not, `.eg` and `.io` among them. |
| `unreachable` | The registry did not answer. The last known date is kept, and it is asked again soon. |

Your mutation is called for every status that means trouble, and for `ok` when one of your days is reached.

## Test your app

```ts
import { convexTest } from "convex-test";
import domainExpiry from "convex-domain-expiry/test";

const t = convexTest(schema, modules);
domainExpiry.register(t);
```

## What leaves your deployment

The domain name goes to the registry of its ending, for example Verisign for `.com`. The list of registries comes from IANA. Owners and everything else stay in your deployment.

## Development

`npm install`, `npx convex init`, `npm run build:codegen`, then `npm test`. [`example/convex`](example/convex) is a small app with teams and their domains. The workflow of this repository runs it on a local Convex deployment and asks real registries.

---

Made by [ArabyHost](https://arabyhost.com/en/), a hosting and domains company, with an AI assistant. The component works with domains bought anywhere. To look at one domain without code, there is a [domain expiry checker](https://arabyhost.com/en/tools/domain-expiry-checker/) on our site. Not affiliated with Convex. [MIT licence](LICENSE). Mistakes and wishes: [issues](https://github.com/arabyhost/convex-domain-expiry/issues) or support@arabyhost.com.
