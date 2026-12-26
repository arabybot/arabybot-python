# Certificates with Caddy

Every customer's domain needs a certificate of its own. [Caddy](https://caddyserver.com/) can create one when the first visitor arrives, and
asks your site first whether the domain is one of yours. Without that question, anybody could point a thousand names at your server and use up
the number of certificates that a certificate authority gives you.

## The address Caddy asks

% run: bash $TRY/tutorial_state.sh
% cd: saas
% run: python $TRY/connected.py
```{code-block} python
:caption: saas/urls.py

from customer_domains.views import caddy_ask
from django.urls import path

from shops.views import home

urlpatterns = [
    path("", home),
    path("caddy/ask", caddy_ask),
]
```

It answers `200` for a connected domain, and `404` for every other name. Caddy asks under the name `localhost`, so make it one of your own
names. The middleware would refuse it otherwise:

% run: printf '\nCUSTOMER_DOMAINS["OWN"] = ["yoursaas.example", "localhost"]\n' >> saas/settings.py
% skip: written above
```python
CUSTOMER_DOMAINS = {
    # ...
    "OWN": ["yoursaas.example", "localhost"],
    "CERTIFICATE_AUTHORITY": "letsencrypt.org",
}
```

With `CERTIFICATE_AUTHORITY` the DNS check also reads the CAA records of the customer. They can forbid your certificate authority to issue a
certificate, and without this check you would learn it from Caddy's log.

## The Caddyfile

```{code-block} caddyfile
:caption: Caddyfile

{
	on_demand_tls {
		ask http://localhost:8000/caddy/ask
	}
}

yoursaas.example {
	reverse_proxy localhost:8000
}

https:// {
	tls {
		on_demand
	}
	reverse_proxy localhost:8000
}
```

The last block has no name, so it takes every host that no other block takes. Caddy passes the original `Host` on to Django, which is what
the middleware reads.

% start: python manage.py runserver --noreload
% run: caddy adapt > /dev/null
## Try it on your own computer

`example.com` is not yours, so no authority gives you a certificate for it. Add two lines to the first block. With
`local_certs` Caddy signs them itself, and with `skip_install_trust` it leaves the list of trusted authorities of your computer alone:

% run: sed -i '0,/^{/s//{\n\tlocal_certs\n\tskip_install_trust/' Caddyfile
% skip: written above
```caddyfile
{
	local_certs
	skip_install_trust
	on_demand_tls {
		ask http://localhost:8000/caddy/ask
	}
}
```

Start your site and Caddy, and ask for a domain that is connected and for one that is not:

% start: sudo caddy run
```console
$ curl -sk --resolve shop.example.com:443:127.0.0.1 https://shop.example.com/
Welcome to Sara's bookshop
$ curl -sk --resolve other.example.com:443:127.0.0.1 https://other.example.com/; echo "curl ended with $?"
curl ended with 35
```

35 means that there was no secure connection: Caddy asked, got `404`, and created nothing.

## On a real server

- Take the two lines out again.
- Ports 80 and 443 have to be open, because the certificate authority visits your server.
- `caddy/ask` can be open to everybody. All it tells is whether a domain is connected.
- Let a customer's domain connect before you print its `https://` address anywhere. The first visit creates the certificate, which takes
  some seconds.

Another server than Caddy works as well. It needs a way to get certificates for names that it learns while it runs. The signal
[`domain_connected`](emails.md) is a good place to start your own script for that.
