# Domain expiry for Contao

A website whose domain or SSL certificate has run out is offline, or behind a browser warning, for every visitor. This extension reads both dates for all the websites of your Contao installation, shows them in the back end and sends an email before they arrive.

There is nothing to register for and no key to enter: domains are read from their own registries over RDAP, the public service that replaced WHOIS, and certificates from the websites themselves.

![The list in the Contao back end](https://raw.githubusercontent.com/arabyhost/contao-domain-expiry/main/.github/list.png)

## What it does

- **A list** under *System > Domain expiry*: each address, when its domain expires and when its certificate does. The domains of your website roots are added by themselves, and you can add any other address.
- **A line on the start page** of the back end for every date that is close.
- **An email before it happens**: 30, 14, 7, 3 and 1 days before a domain expires, and 7, 3 and 1 days before a certificate does. Each one is sent once.
- **A command** for your own scripts.

The back end texts and the emails are in English, German and French.

## Installation

In the Contao Manager, search for `arabyhost/contao-domain-expiry`, or on the command line:

```bash
composer require arabyhost/contao-domain-expiry
vendor/bin/contao-console contao:migrate
```

It needs Contao 5.3 or later, including Contao 6, and PHP 8.2 or later.

The dates are read by [Contao's cron](https://docs.contao.org/manual/en/performance/cronjobs/), once a day. The email goes to the administrator address in *System > Settings*, in the language of the back end user who has that address.

## Settings

The defaults suit most sites. To change them, add this to `config/config.yaml` and clear the cache:

```yaml
domain_expiry:
    days: [60, 30, 14, 7, 3, 1]   # days before a domain expires
    certificate_days: [7, 3, 1]   # days before a certificate expires
    to: webmaster@example.org     # empty means the administrator address
```

Most certificates renew by themselves about a month before they expire, so a large number in `certificate_days` would worry you for nothing.

## On the command line

```bash
vendor/bin/contao-console domain-expiry:check
```

```text
 ----------------- ------------ ----------------------- -----------------------
  Address           Domain       Domain expires          Certificate expires
 ----------------- ------------ ----------------------- -----------------------
  docs.github.com   github.com   2027-10-09 (284 days)   2027-03-02 (63 days)
 ----------------- ------------ ----------------------- -----------------------
```

- `--mail` also sends the email, when a date reached one of your days.
- `--fail-under=14` ends with exit code 1 when a date is closer than 14 days, for a monitoring tool or a deploy script.

## Good to know

- **Some registries publish no date**, `.de` and `.eu` among them. The list says so, and the certificate is watched all the same.
- A name under a domain is enough: `shop.example.co.uk` is read as `example.co.uk`.
- Domain names leave your server only as questions to their registries, and to IANA's public list of registries once a week. No other service is involved.

More about watching expiry dates without an extension: [Domain expiry monitoring](https://arabyhost.com/en/guides/domain-expiry-monitoring/).

## Help

Questions and faults: [issues](https://github.com/arabyhost/contao-domain-expiry/issues) or support@arabyhost.com.

Made by [ArabyHost](https://arabyhost.com/en/), a hosting company from Cairo. Not made or endorsed by the Contao Association. MIT licence.
