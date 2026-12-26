# Troubleshooting

## My own site answers `Unknown domain`

The name in the browser is not in `OWN`. Add it. While `DEBUG` is off, `localhost` and `127.0.0.1` are not yours either, unless you add
them: a health check or Caddy's question often comes under one of these.

A health check of a load balancer that uses the server's number as the host needs that number in `OWN`.

## A connected domain answers `Unknown domain`

- It was connected less than `CACHE_SECONDS` ago, and this server process still remembers that nobody had it. See
  [several server processes](install.md#several-server-processes).
- The customer connected `shop.example.com` and opens `www.shop.example.com`. Each name is a domain of its own. For `example.com` and
  `www.example.com`, the customer connects both.
- A proxy in front of Django replaces the `Host` header. Print `request.get_host()` to see what arrives.

## Every page gives `400 Bad Request`

`ALLOWED_HOSTS` does not hold `"*"`. `python manage.py check` says so with the code `customer_domains.W002`.

## The records are there, and the check does not see them

- Ask what the internet sees: `https://dns.google/resolve?name=shop.example.com&type=CNAME`. The check asks Cloudflare first and Google when
  Cloudflare does not answer.
- A resolver remembers an old answer until its TTL ends, and the answer "there is no such record" too. That is minutes for some domains and
  hours for others.
- Many DNS providers add the domain to the host by themselves. Somebody who types `_verify.shop.example.com` there gets
  `_verify.shop.example.com.example.com`. The short form in `record.host` is meant for them.

## The customer uses Cloudflare

With the orange cloud on, Cloudflare answers with its own addresses, and the code is `behind_cloudflare`. The customer sets the record to
"DNS only". They can turn the proxy on again later. The daily check then finds the problem again, and after `RELEASE_AFTER` the domain is
released, so tell them to leave it off.

## `CSRF verification failed` on the customers' domains

Django does not know that the visitor used HTTPS. Set `SECURE_PROXY_SSL_HEADER`, as in
[sign-in and forms](howto/customer-pages.md#sign-in-and-forms).

## `CUSTOMER_DOMAINS["MODEL"] is missing`

The setting is empty, or your tests use other settings that do not have it. If the model is there and Django cannot find it, the part before
the dot has to be the label of the app, which is its last name: `"shops.ShopDomain"` for an app in `apps/shops`.

## `UNIQUE constraint failed` on `name`

Two rows with the same connected domain are not possible. Your code set `connected_at` itself, or saved a copy of a row. Let `check_dns()`
connect domains: it releases the row that had the domain before.

## Something else

Please [open an issue](https://github.com/arabyhost/django-customer-domains/issues) with the value of `domain.problems`, `domain.records`
and the versions of Django and Python. Leave out real domains if they are not yours to show.
