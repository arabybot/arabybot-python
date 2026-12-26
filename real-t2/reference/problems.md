# Problems and their sentences

After `check_dns()`, `domain.problems` is a list such as `[{"code": "other_server", "found": ["192.0.2.7"]}]`, and `domain.messages` has a
sentence for each of them. Use the codes in your program and the sentences for people.

## What the DNS check finds

```{from-the-code} problems Code | What the customer reads | What happened
not_registered: Nobody owns the domain, or it has no nameservers yet. There are no records to show, because nobody could add them.
no_record: The name has neither an address nor a CNAME.
other_server: The name leads to addresses that are not yours. They are in `found`.
old_address_left: Your address is there, and another one next to it. Some visitors reach the other server.
old_ipv6_left: The A or CNAME record is right, and a forgotten AAAA record still sends visitors with IPv6 to the old server.
behind_cloudflare: The addresses belong to Cloudflare's proxy, so nobody outside can see where the name leads. If the domain is served through Cloudflare on purpose, this check cannot confirm it.
proof_missing: There is no TXT record at `_verify` and the name.
proof_differs: There is one, with another value. Often a part was left out when it was copied, or it belongs to an earlier try.
certificate_blocked: A CAA record, sometimes on the parent domain, names other certificate authorities than yours. Only with the option `CERTIFICATE_AUTHORITY`.
```

A domain can have several at once, for example `other_server` and `proof_missing`.

## Why a name is not accepted

The [form field](model.md#fields-for-your-own-forms) refuses a name with one of these codes in the `ValidationError`:

```{from-the-code} names Code | What the customer reads | An example
empty: Only spaces, or an address without a name
address: `203.0.113.10`
one_label: `myshop`
private: `shop.local`, `shop.test`, `shop.example`
invalid: `my shop.com`, `-shop.com`
reserved: Your own names: everything under `OWN` and `TARGET`
```

## In another language

The sentences are in English and Arabic, and follow the language that is active in Django. For another one, write them in your own project.
Create `locale/fr/LC_MESSAGES/django.po` in your app, with the English sentence as `msgid`:

% skip: a fragment
```po
msgid "Add the TXT record below, to show that %(name)s is yours."
msgstr "Ajoutez l'enregistrement TXT ci-dessous pour prouver que %(name)s vous appartient."
```

Then run `python manage.py compilemessages`. Keep `%(name)s` and `%(found)s` as they are.

You can also ignore the sentences, and write your own for each code.
