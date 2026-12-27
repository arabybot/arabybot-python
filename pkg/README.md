# Turnstile and hCaptcha for OpenCart

[![Tests](https://github.com/arabyhost/opencart-turnstile-hcaptcha/actions/workflows/tests.yml/badge.svg)](https://github.com/arabyhost/opencart-turnstile-hcaptcha/actions/workflows/tests.yml)

A free captcha extension for OpenCart 4 and OpenCart 3. New accounts, contact messages, reviews and returns are accepted only after [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/) or [hCaptcha](https://www.hcaptcha.com/) has checked the visitor.

- Both services in one extension. You choose one and can change it later.
- It uses OpenCart's own captcha setting, so no store file is changed and any theme that shows OpenCart's captcha shows this one.
- A customer who mistyped a field corrects it and sends the form again without another check.
- The visitor's address is not sent by your server. If the service does not answer, the form is held back with a clear message and a line goes to the store's error log.
- Arabic, English and French, in the shop and in the admin.

Guide with pictures: https://arabyhost.com/guides/opencart-captcha/

## Install

1. Download the file for your version from the [releases](https://github.com/arabyhost/opencart-turnstile-hcaptcha/releases), or make it with `bash build.sh`. **On OpenCart 4 keep the file name** `turnstile_hcaptcha.ocmod.zip`: OpenCart takes the folder's name from it.
2. In the admin open **Extensions → Installer** and upload it. On OpenCart 4 also press the green install button in the list.
3. Open **Extensions → Extensions → Captchas**, install *Turnstile and hCaptcha* and press edit.
4. Paste the site key and the secret key, turn the status on and save. Keys are free: [Turnstile](https://dash.cloudflare.com/?to=/:account/turnstile), [hCaptcha](https://dashboard.hcaptcha.com/).
5. Open **System → Settings → your store → Option → Captcha**, choose *Turnstile and hCaptcha*, tick the pages and save.

## Tested on

Each version runs as a real store: the extension is uploaded through the admin, then a visitor registers, writes a review and sends a message in a browser.

| OpenCart | PHP |
|---|---|
| 4.1.0.4 | 8.3 |
| 4.0.2.3 | 8.1 |
| 3.0.5.1 | 8.3 |
| 3.0.3.9 | 8.1 |

The files for OpenCart 3 are written for PHP 7.4 and later.

In OpenCart 4.0.2.3 the review form itself does not work, with or without a captcha: it loads a model that is not there. Later versions repaired it.

## Good to know

- A token that passed is accepted from the same visitor for four more sends within five minutes. This is what spares a customer a second check after a typing mistake.
- The admin login is not covered. OpenCart has no place for a captcha there.
- To try the extension without an account, use the public test keys. Turnstile: `1x00000000000000000000AA` and `1x0000000000000000000000000000000AA`. hCaptcha: `10000000-ffff-ffff-ffff-000000000001` and `0x0000000000000000000000000000000000000000`. They let everybody through, so change them before you open the store.

## Remove

Choose another captcha under **System → Settings → your store → Option**, then uninstall the extension under **Extensions → Extensions → Captchas**.

## Tests

```sh
npm ci && bash build.sh
CHROME=/path/to/chrome bash test/store.sh 4.1.0.4 8.3   # needs Docker
```

Made by [ArabyHost](https://arabyhost.com/en/), web hosting for Egypt and the Arab world. MIT licence. Not affiliated with OpenCart, Cloudflare or hCaptcha.
