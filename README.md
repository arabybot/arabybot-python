# Domain Expiry for Joplin

A [Joplin](https://joplinapp.org/) plugin that keeps a to-do for each of your domains, due some days before the domain expires.

![The result of a check: five domains, the day each one expires and the days left](images/result.png)

You give it the names. It asks the registry of each domain for the date, writes the to-do and sets its due date, 30 days before the end unless you choose another number.

- **The reminder is Joplin's own alarm.** To-dos synchronize, so the alarm also reaches the Joplin app on your phone, where the plugin itself does not run.
- **Renew, and the to-do moves on.** The next check sees the later date, sets the new due date and opens the to-do again if you had ticked it off.
- **It tells you when something is wrong:** a domain that was stopped by its registrar, that expired and was taken down, or that its registry no longer knows. The to-do then falls due the next morning.
- **Your own words stay.** Write the client, the login or the price under the facts. Only the plugin's lines change.

## Install

In Joplin open **Tools > Options > Plugins**, search for *Domain Expiry* and press **Install**, then restart Joplin.

## Use

1. Open the notebook that should hold your domains.
2. Choose **Tools > Domain expiry > Add domains to watch…** and paste your domains, one on each line. Whole addresses work too: `https://www.example.com/shop` becomes `example.com`.
3. That is all. While Joplin is open the dates are checked once a day. **Check all domains now** does it at once and lists every domain with its days left.

Every watched to-do has the tag `domain-expiry` and the domain in its title. So you can also start from a note you already have: put the domain in its title, for example `example.com, the bakery`, and give it the tag. Take the tag off, or delete the note, and the plugin forgets the domain.

The number of days and the daily check are under **Tools > Options > Domain expiry**.

## What leaves your computer

- Only the names of the watched domains, over HTTPS. `example.com` goes to the registry of `.com`, as with any WHOIS lookup, and that registry sees your IP address. The list of registries comes from [IANA](https://data.iana.org/rdap/dns.json).
- There is no server of ours in between, no account and no key.
- What the last check found is kept with the note, so your other computers do not start from zero.

## Which endings have a date

The plugin asks over [RDAP](https://about.rdap.org/), the successor of WHOIS. `.com`, `.net`, `.org` and nearly all new endings publish the date. Many countries' endings do not, `.eg`, `.sa` and `.de` among them. The to-do then says so and has no due date, and you can set one yourself.

It is made for Joplin on the desktop, version 3.0 or newer. In an Arabic Joplin it speaks Arabic.

## Build and test

```bash
npm install
npm run dist    # publish/com.arabyhost.joplin.domain-expiry.jpl
npm test        # the rules
npm run test:joplin -- /path/to/joplin    # the packed plugin inside the real Joplin, with made-up registries
```

GitHub runs both for every change, with the oldest and a current version of Joplin.

MIT licence. Made by [ArabyHost](https://arabyhost.com/en/guides/domain-expiry-monitoring/), where the other ways to watch a domain are described. Questions: support@arabyhost.com
