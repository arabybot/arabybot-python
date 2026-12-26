# Error codes

```{eval-rst}
.. autoexception:: arabybot.ArabyBotError
   :no-members:
```

## From the client itself

These come without an answer of the API, or because of a strange one:

```{own-codes}
NO_KEY: The key for this part was not given and is not in the environment
MISSING_PARAMETER: A value that is needed is empty
BAD_OPTION: The `http` option is not a function
TIMEOUT: No answer within `timeout` seconds
NETWORK: The server could not be reached
BAD_RESPONSE: The answer was not JSON, for example the error page of a proxy
BAD_SIGNATURE: A webhook has no signature or a wrong one
STALE_TIMESTAMP: A webhook is older than `tolerance` seconds
BAD_BODY: A webhook has the right signature, and its body is not JSON
```

An answer without a code of its own gets `HTTP_` and the status, such as `HTTP_429`.

## From the WhatsApp API

| Status | `code` | What to do |
| --- | --- | --- |
| 401 | `NO_KEY`, `INVALID_KEY` | The key is missing, wrong or was revoked. Make a new one under *Developer tools* |
| 402 | `SUBSCRIPTION_EXPIRED` | The account's subscription has ended |
| 402 | `MONTHLY_LIMIT` | The plan's sending limit for this month is reached |
| 403 | `NOT_IN_PLAN` | The plan does not include the API |
| 404 | `TEMPLATE_NOT_FOUND` | No template with this name and language on this number |
| 404 | `NOT_FOUND` | No message with this id |
| 409 | `TEMPLATE_NOT_APPROVED` | The template is in review, rejected or paused. `body["template_status"]` says which |
| 409 | `NO_NUMBER` | No WhatsApp number is connected, or the one in `from_` is not yours |
| 409 | `OPTED_OUT` | The customer turned off marketing messages. Do not try again |
| 422 | `NO_TEMPLATE`, `NO_TEXT` | The template name or the text is empty |
| 422 | `BAD_VALUES` | A value is missing, or does not fit the template |
| 422 | `BAD_PHONE` | Write the number with its country code |
| 422 | `TEXT_TOO_LONG` | A text has up to 4,096 characters |
| 422 | `META_REFUSED` | WhatsApp refused the message. The reason is in `body["meta_message"]` |
| 429 | | More than 600 requests a minute with one key |
| 500 | `SERVER` | An error at ArabyBot. Try again |
| 503 | `TRY_AGAIN` | Send the same request with the same `reference` after a minute |

## From verification codes

| Status | `code` | What to do |
| --- | --- | --- |
| 401 | `invalid_key` | The public key is not known |
| 401 | `invalid_code` | The code is wrong. `attempts_remaining` says how many tries are left |
| 402 | `insufficient_balance` | The balance does not cover a code from the shared number |
| 403 | `origin_blocked` | The request came from a browser on a site that your app does not allow |
| 404 | `not_found` | This app has no such `request_id` |
| 410 | `expired` | The code is too old. Send a new one |
| 422 | `invalid_phone` | Not a valid phone number |
| 429 | `cooldown` | A code was just sent to this phone. Wait `retry_after` seconds |
| 429 | `too_many_attempts` | Too many wrong codes. Send a new one |
| 502 | `wa_send_failed` | WhatsApp refused the message |
| 503 | `pool_unavailable` | The shared number is not available at the moment |

## From the store

| Status | `code` | What to do |
| --- | --- | --- |
| 401 | `unauthorized` | The key is missing, wrong or was revoked |
| 402 | `store_plan_closed` | The store's plan has ended |
| 403 | `read_only_key` | Make a key with write access in the store's settings |
| 404 | `not_found` | No such order, product or variant in this store |
| 409 | `transition_not_allowed` | The order cannot go from its status to this one. See [the moves](../howto/store.md#move-an-order-on) |
| 409 | `out_of_stock`, `stock_back_gone` | The stock does not allow the change |
| 409 | `variant_required` | The product has sizes or colours: give `variant_id` |
| 422 | `bad_status`, `bad_since`, `bad_url`, `bad_price`, `bad_stock`, `stock_required` | The value cannot be used |
| 429 | | More than 120 requests a minute |
| 500 | `server_error` | An error at ArabyBot. Try again |
