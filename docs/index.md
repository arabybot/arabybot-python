# django-customer-domains

Your customers build a shop, a booking page or a blog on your Django site. One day they ask for `shop.example.com` in place of an
address that ends with your name. This package does the part between that question and a page that opens under their name:

- It reads the name the way people type it, `https://Shop.Example.com/cart` included, and keeps `shop.example.com`.
- It asks the DNS and says in one sentence which record is missing or wrong, in English or Arabic.
- It asks for a TXT record as proof, so nobody can take the domain of another customer.
- It tells Caddy which certificates it may create.
- It finds the customer behind each request.

It depends on Django alone, and needs no account and no key.

## Where to begin

- New here: the [tutorial](tutorial.md) connects a customer's domain to a small project on your own computer. You need no domain and
  no server for it.
- You have a project: [install](install.md) the package, then build [the page where customers connect a domain](howto/connect-page.md).
- Before you go live: [certificates with Caddy](howto/caddy.md), [emails to the customer](howto/emails.md) and
  [who gets a domain, and until when](ownership.md).
- You look for one name: [settings](reference/settings.md), [problems](reference/problems.md), [the model](reference/model.md),
  [commands and checks](reference/commands.md).
- Something does not work: [troubleshooting](troubleshooting.md).

The subject itself, whichever language your site is written in: [custom domains for SaaS, step by
step](https://arabyhost.com/en/guides/custom-domains-for-saas/).

Made by [ArabyHost](https://arabyhost.com/en/), a web host and domain seller in Cairo. MIT licence.

```{toctree}
:hidden:

tutorial
install
ownership
```

```{toctree}
:hidden:
:caption: Guides

howto/connect-page
howto/customer-pages
howto/caddy
howto/emails
howto/admin
howto/testing
```

```{toctree}
:hidden:
:caption: Reference

reference/settings
reference/problems
reference/model
reference/commands
troubleshooting
changelog
```
