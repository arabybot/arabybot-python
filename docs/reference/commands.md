# Commands, checks and views

## `check_customer_domains`

Asks the DNS about every domain that is due:

- The ones that wait for their records, each time, until they are 30 days old.
- The connected ones, when the last answer is older than 24 hours.

% run: bash $TRY/tutorial_state.sh
% cd: saas
```console
$ python manage.py check_customer_domains --help | head -12
usage: ...
Checks the domains that wait for their records and the connected ones. Run it every few minutes.

options:
  -h, --help            show this help message and exit
  --waiting-days WAITING_DAYS
                        Leave a domain alone after so many days (30).
  --connected-hours CONNECTED_HOURS
                        Look at a connected domain so often (24).
```

It prints a line for each domain that was connected or released, and writes to the error output when the DNS did not answer for one. Then it
goes on with the next.

A domain that was typed by mistake is left alone after 30 days, and the row stays. If the customer comes back later, `check_dns()` on
your page still works.

## System checks

`python manage.py check` looks at the settings. These are the codes you can meet:

```{from-the-code} checks Code | What to do
E001: `CUSTOMER_DOMAINS` has an option that does not exist. Look for a typing mistake.
E002: Write your model in `MODEL`, such as `"shops.ShopDomain"`.
E003: Set `TARGET`, `ADDRESSES`, or both. Otherwise there is nothing a customer could point their domain to.
E004: Set `OWN`. Without it the middleware takes your own site for an unknown domain.
W001: Move the middleware to the first place. Another one before it may use a host name that is not checked yet.
W002: Set `ALLOWED_HOSTS = ["*"]`, or Django answers `400` on the domains of your customers.
W003: `ALLOWED_HOSTS` is `["*"]` and the middleware is missing, so your site answers under any name.
```

The full code is `customer_domains.` and the one in the table.

## `caddy_ask`

`customer_domains.views.caddy_ask` is a view for `GET` and `HEAD`. It reads the parameter `domain`, and answers `200` when the domain is
connected and `404` when it is not. See [Certificates with Caddy](../howto/caddy.md).

## `CustomerDomainMiddleware`

`customer_domains.middleware.CustomerDomainMiddleware` puts the row into `request.customer_domain`, sets the pages from `URLCONF`, and answers
`404` on unknown hosts. It asks the cache for each request on a customer's domain, and then reads the row with one query by its primary key.
On your own names it asks nothing.

It has no asynchronous version of its own. Under ASGI, Django runs it in a thread.
