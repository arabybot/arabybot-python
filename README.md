# chatlinks

WhatsApp and other chat links, and the telephone numbers in them, for SWI-Prolog.

A link such as `https://wa.me/201001234567` opens a chat only when the number in it has its country code and is written
the way WhatsApp reads it. This pack writes such links, reads them back, says what is wrong with one and offers the
number that was meant.

```prolog
?- pack_install(chatlinks).
?- use_module(library(chatlinks)).

?- whatsapp_link('+20 100 123 4567', 'Is it still available?', Link).
Link = 'https://wa.me/201001234567?text=Is%20it%20still%20available%3F'.

?- whatsapp_link(Number, Message, 'https://wa.me/201001234567?text=%D9%85%D8%B1%D8%AD%D8%A8%D8%A7').
Number = '201001234567', Message = 'مرحبا'.

?- link_fault('https://wa.me/01001234567', Fault).
Fault = no_country_code([eg]).

?- repaired_link('https://api.whatsapp.com/send?phone=0100-123-4567', Country, Good).
Country = eg, Good = 'https://wa.me/201001234567'.
```

A number that people write without its country code can belong to more than one country. Every answer comes on
backtracking, and a country can be asked for:

```prolog
?- phone_number('٠٥٠ ١٢٣ ٤٥٦٧', Country, Number).
Country = sa, Number = '966501234567' ;
Country = ae, Number = '971501234567' ;
Country = sy, Number = '963501234567'.

?- phone_number('0501234567', ae, Number).
Number = '971501234567'.
```

## Predicates

| Predicate | |
|---|---|
| `chat_link(?Service, ?Contact, ?Link)` | links for `whatsapp`, `telegram`, `signal`, `messenger`, `instagram`, `sms` and `call`, written and read |
| `whatsapp_link(?Number, ?Message, ?Link)` | a WhatsApp link with a message; reads `wa.me`, `api.whatsapp.com`, `web.whatsapp.com` and `whatsapp:` |
| `phone_number(+Written, ?Country, -Number)` | the international form of a number as somebody wrote it |
| `link_fault(+Link, -Fault)` | why a WhatsApp link opens nothing, or not everywhere |
| `repaired_link(+Link, ?Country, -Good)` | the link that was meant, with the same message |

The faults are `no_number`, `no_country_code(Countries)`, `no_such_number`, `marks`, `plus`, `address`, `zero`,
`computer_only` and `app_only`; the documentation in the source says what each one is.

## What it knows about numbers

The mobile and land line numbers of the 22 Arab countries are known by their own rules, those of all other countries by
their length. The rules come from [libphonenumber](https://github.com/google/libphonenumber) (Apache License 2.0),
December 2026. Whether a number is in use, or has WhatsApp, only WhatsApp knows.

## Tests

```shell
swipl -p library=prolog -g "load_files('tests/test_chatlinks.pl', []), run_tests" -t halt
```

They run on SWI-Prolog 9.0, 9.2, 10.0 and the latest release.

## Who makes this

[ArabyBot](https://arabybot.com/?lang=en), a messaging platform for business from Cairo. For one link at a time there
is a [WhatsApp link checker](https://arabybot.com/tools/whatsapp-link-checker?lang=en) in the browser. The pack is
written with the help of an AI assistant (Claude). Questions and faults:
[open an issue](https://github.com/arabybot/chatlinks-prolog/issues).

MIT License. It has no connection with the companies behind the apps, whose names belong to them.
