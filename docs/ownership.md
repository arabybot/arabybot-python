# Who gets a domain, and until when

A domain is worth something, and a customer can type any name. These are the rules the package follows, with what you see at each step.

## Typing a domain gives nobody a right to it

Two customers may type the same domain. Both rows are kept, each with its own proof, and neither is served:

% run: bash $TRY/tutorial_state.sh
% cd: saas
% env: DJANGO_SETTINGS_MODULE=saas.settings
% start: python pretend_dns.py
```pycon
>>> from shops.models import Shop, ShopDomain
>>> sara, omar = Shop.objects.create(title="Sara"), Shop.objects.create(title="Omar")
>>> of_sara = ShopDomain.objects.create(shop=sara, name="shop.example.com")
>>> of_omar = ShopDomain.objects.create(shop=omar, name="shop.example.com")
>>> of_sara.proof == of_omar.proof
False
>>> ShopDomain.objects.serving("shop.example.com")
```

So a customer who types `their-competitor.com` blocks nobody.

## The proof decides

The domain goes to the one whose TXT record is found next to a record that leads to you. Only somebody who controls the DNS of the domain can
write that record:

```pycon
>>> def in_the_dns(*records):
...     with open("records.txt", "w") as file:
...         print("shop.example.com CNAME customers.yoursaas.example", *records, sep="\n", file=file)
>>> in_the_dns(f"_verify.shop.example.com TXT {of_sara.proof}")
>>> of_sara.check_dns(), of_omar.check_dns()
(True, False)
>>> of_omar.messages
['The TXT record of shop.example.com holds another value. Copy the one below again.']
>>> ShopDomain.objects.serving("shop.example.com").shop
<Shop: Sara>
```

After that Sara may delete the TXT record. A connected domain is not asked for its proof again.

## A later proof wins

Sara sells the domain to Omar. He puts his own proof in the DNS, and the domain moves to him, without a request to you:

```pycon
>>> in_the_dns(f"_verify.shop.example.com TXT {of_omar.proof}")
>>> of_omar.check_dns()
True
>>> of_sara.refresh_from_db()
>>> of_sara.is_connected
False
```

This is safe, because the newest proof shows who controls the DNS today. Sara's row gets a new proof at that moment, so an old TXT record that
somebody forgot in the DNS cannot bring it back.

## Another name is another domain

If a row gets another name, everything starts again: it is not connected any more, and it needs a new proof. It makes no difference whether the
name was changed in a form of yours, in the admin or with `update()`:

```pycon
>>> of_omar.name = "bank.example.com"
>>> of_omar.save()
>>> of_omar.is_connected
False
>>> ShopDomain.objects.serving("bank.example.com")
>>> ShopDomain.objects.serving("shop.example.com")
```

Otherwise somebody could prove a domain of their own, change the name in the row, and be served under a name that they never proved. Version
1.0.2 closed this. If your customers can change the name of an existing row, do not use an older one.

## A connected domain that stops leading to you

Records get deleted by mistake, and DNS providers move. So nothing happens at once:

| When | What happens |
| --- | --- |
| A check finds a problem | The domain is still served. `failing_since` gets the time, and the signal `domain_failing` is sent once |
| A later check is fine again | `failing_since` is empty again |
| 14 days after the first problem | The domain is released: not served any more, with a new proof, and the signal `domain_released` is sent |

```pycon
>>> domain = ShopDomain.objects.create(shop=omar, name="shop.example.com")
>>> in_the_dns(f"_verify.shop.example.com TXT {domain.proof}")
>>> domain.check_dns()
True
>>> open("records.txt", "w").close()
>>> domain.check_dns()
True
>>> domain.failing_since is not None, domain.messages
(True, ['shop.example.com has no record yet. Add the one below at your DNS provider.'])
```

The 14 days are the option `RELEASE_AFTER`. When the DNS does not answer at all, `check_dns()` raises
[`DNSUnavailable`](reference/model.md#the-dns-did-not-answer) and changes nothing, because silence says nothing about the domain.

## When your customer leaves

`domain.release()` stops serving a domain at once, for example when a subscription ends. `domain.delete()` does the same and removes the
row. If you delete a customer and the rows go with them through `on_delete=models.CASCADE`, Django does not call `delete()` for each one, so
the domain can be remembered for up to `CACHE_SECONDS`. Even then nothing is served: the row is looked up again, and it is gone.
