# Settings

All options are keys of one dictionary, `CUSTOMER_DOMAINS`. `MODEL`, `OWN`, and `TARGET` or `ADDRESSES` are what a project needs. The rest
has a default:

```{from-the-code} settings Option | Default | What it is
MODEL: Your model, as `"app.Model"`. It inherits from [`CustomerDomain`](model.md).
TARGET: What a customer's subdomain points to with a CNAME record.
ADDRESSES: The IPv4 and IPv6 addresses of your server, for domains without a subdomain. Records that lead to them count as right for subdomains too.
OWN: Your own names. Each one stands for itself and everything under it.
URLCONF: The module with the pages of the customers' domains. Without it they use `ROOT_URLCONF`.
PROOF_LABEL: The name in front of the domain where the TXT record is looked for.
CERTIFICATE_AUTHORITY: Who creates your certificates, such as `"letsencrypt.org"`. With it, the check finds CAA records that do not allow this. Several names can be given as a list, and one allowed name is enough.
RELEASE_AFTER: How long a connected domain may have a problem before it is no longer served. A `datetime.timedelta`.
CACHE_SECONDS: How long the answer to "whose domain is this?" is remembered, in your default cache. `0` asks the database each time.
RESOLVERS: Where the DNS is asked, over HTTPS, in the JSON form of Cloudflare and Google. The next one is asked when one does not answer.
TIMEOUT: How many seconds each resolver has for one question.
```

`TARGET`, `OWN` and `CERTIFICATE_AUTHORITY` can be one name or a list of names. With several targets the first one is what customers are told
to use.

An unknown key is an error that `manage.py check` reports, so a misspelled option cannot go unnoticed.

## Settings of Django

`ALLOWED_HOSTS`
: Has to be `["*"]`, because the names of your customers are not known when the site starts. The middleware refuses unknown hosts.

`MIDDLEWARE`
: `"customer_domains.middleware.CustomerDomainMiddleware"` has to be the first one.

`DEBUG`
: While it is on, `localhost`, `127.0.0.1` and `[::1]` count as your own names.

`USE_X_FORWARDED_HOST`
: Turn it on only if a proxy of your own replaces the `Host` header and sends the original in `X-Forwarded-Host`. If visitors can send that
  header themselves, they can choose whose page they see.

`CACHES`
: Several server processes should share a cache. See [several server processes](../install.md#several-server-processes).
