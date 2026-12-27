# Domain Expiry

When does each of your domain names end, and when does the certificate of each site end? This data source asks the registries and the sites themselves and shows both on one dashboard. Alert rules can warn long before a date passes.

![A dashboard with the days left of eight domains and certificates](https://raw.githubusercontent.com/arabyhost/grafana-domain-expiry/main/src/img/dashboard.png)

- **No account and no key.** The dates of domains come from the registry of each ending, over RDAP, the public service that replaced WHOIS, and over WHOIS for the country endings that have no RDAP.
- **The certificate too.** It is read from the site itself, on port 443 or on any other TLS port, such as the one of a mail server.
- **More than the date.** A domain that was put on hold, is in its redemption period or is about to be deleted is shown as such, even when its date still looks fine.
- **Made for alert rules.** One number for each name, with labels.
- **Names in every script**, such as `münchen.example` or `موقع.مصر`.

## Requirements

- Grafana 12.3 or later.
- The Grafana server needs outgoing HTTPS. For country endings without RDAP it also needs outgoing connections to port 43. Where a firewall closes that port, these domains show "No answer" and everything else works.

## Getting started

1. Under **Connections > Data sources**, add the data source **Domain Expiry**.
2. Write your domains and sites under **Names to watch**, one on each line, and choose **Save & test**.
3. Open the tab **Dashboards** of the data source and import **Domains and certificates**.

![The settings of the data source](https://raw.githubusercontent.com/arabyhost/grafana-domain-expiry/main/src/img/settings.png)

## Queries

| Option    | What it does                                                                                                                                                                     |
| --------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Check** | The domain, the certificate of the site, or both                                                                                                                                 |
| **Show**  | **Table** gives the dates, the days left, the state and the registrar or issuer. **Days left** gives one number for each name, for Stat and Bar gauge panels and for alert rules |
| **Names** | The names of this query, separated by commas, blanks or new lines. Variables work too. Leave it empty to use the list in the settings                                            |

![The query editor](https://raw.githubusercontent.com/arabyhost/grafana-domain-expiry/main/src/img/query.png)

You can write names as you have them: `example.com`, `https://shop.example.co.uk/page` or `mail.example.org:465`. For the domain, the registered part is looked up, so `shop.example.co.uk` shows when `example.co.uk` ends.

## Alert rules

Create an alert rule on this data source, leave **Names** empty, and add the condition **IS BELOW 14**. Each name becomes its own alert with the labels `name` and `check`, so a message can say:

```
The {{ $labels.check }} of {{ $labels.name }} has {{ $values.A.Value }} days left.
```

Once an hour is often enough for such a rule. A name that nobody owns any more, or that is about to be deleted, counts as 0 days.

## What the states mean

| State            | Meaning                                                                                             |
| ---------------- | --------------------------------------------------------------------------------------------------- |
| OK               | Registered, or a certificate that browsers accept                                                   |
| Expired          | The date has passed                                                                                 |
| On hold          | The registry or the registrar stopped the name, so its site and mail do not work                    |
| In redemption    | The name was lost. For a short time its last owner can still get it back through the registrar      |
| Being deleted    | Within days the name is free for everybody                                                          |
| Not registered   | Nobody owns this name                                                                               |
| Date not public  | Registered, but its registry does not publish the date. Germany and the Netherlands are examples    |
| For another name | The site shows a certificate that was made for another name                                         |
| Not trusted      | The issuer of the certificate is not known to the Grafana server, or a part of the chain is missing |
| Internal address | The name leads to a private address, and the settings do not allow to read certificates there       |
| No answer        | The registry or the site did not answer. The next try is after ten minutes                          |

## What leaves your server

The names you write are sent to the registries that are responsible for them, the list of registries is read from IANA, and a TLS connection is opened to the sites whose certificate you ask for. Nothing is sent to us or to anybody else, and the plugin does not count its use.

Answers are kept for six hours, so a dashboard that refreshes often does not ask the registries often. When a registry does not answer, the last answer stays for up to 14 days, and the column **Checked** tells its age.

## Help

Questions and problems are welcome in the [issues](https://github.com/arabyhost/grafana-domain-expiry/issues). The [documentation](https://arabyhost.com/grafana/) has more examples. Written by [ArabyHost](https://arabyhost.com/en/) and published under the Apache License 2.0.
