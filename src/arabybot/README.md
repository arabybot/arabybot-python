# arabybot

WhatsApp messages and sign-in codes for Ruby and Rails. Messages leave from your own business number through [ArabyBot](https://arabybot.com/?lang=en) and Meta's official WhatsApp Business API, so there is no phone to keep connected. The gem has no dependencies.

```ruby
gem 'arabybot'
```

## Send a message

```ruby
client = Arabybot::Client.new(ENV.fetch('ARABYBOT_KEY'))

client.send_template(
  to: '966501234567',
  template: 'order_shipped',
  language: 'en',
  variables: ['Sara', '1042'],
  reference: 'order-1042-shipped'
)
# => { "success" => true, "id" => 9183, "status" => "accepted", … }
```

A `reference` is your own name for the message. When the same one is sent again, ArabyBot answers with the first message and `"duplicate" => true`, and your customer gets nothing twice. With a reference the gem also tries again by itself after a lost answer.

In Rails a job is the right place for it:

```ruby
class ShippedNoticeJob < ApplicationJob
  retry_on Arabybot::Error, wait: 1.minute, attempts: 5

  def perform(order)
    Arabybot::Client.new.send_template(
      to: order.phone, template: 'order_shipped', variables: [order.name, order.number],
      reference: "order-#{order.id}-shipped"
    )
  rescue Arabybot::Error => e
    raise if e.temporary?

    Rails.logger.error("WhatsApp notice for order #{order.id}: #{e.code}, #{e.message}")
  end
end
```

| Method | What it does |
| --- | --- |
| `send_template(to:, template:, …)` | Sends a template that Meta approved, at any hour. Also takes `language`, `variables` (a list, or a hash by name), `header`, `buttons`, `from` and `reference` |
| `send_text(to:, text:, …)` | Sends a text. WhatsApp delivers it only within 24 hours of the person's last message to you |
| `message(id)` | Where a message is now: `queued`, `accepted`, `sent`, `delivered`, `read` or `failed` |
| `templates` | Your templates, each with its state and an example request |
| `me` | The key's name and the numbers it sends from |

## Sign-in codes

ArabyBot makes the code, sends it over WhatsApp and checks it. Your database never holds one.

```ruby
otp = Arabybot::Otp.new # reads ARABYBOT_OTP_PUBLIC_KEY and ARABYBOT_OTP_SECRET

session[:code_request] = otp.deliver(phone: '966501234567', lang: 'en')['request_id']

# When the person has typed the code:
if otp.valid?(session[:code_request], params[:code])
  sign_in(user)
else
  flash[:alert] = 'That code is not right.'
end
```

`verify` does the same and raises an error with `attempts_remaining` when the code is wrong. `resend(request_id)` sends the code again. A limit, such as asking for a new code too soon, is raised with `retry_after` in seconds and never waited out silently.

## Keys

| Key | Where to get it | Environment variable |
| --- | --- | --- |
| Send key, `abk_…` | *Developer tools* in ArabyBot | `ARABYBOT_KEY` |
| Public key `ab_otp_…` and secret `sk_otp_…` | *OTP*, then your app | `ARABYBOT_OTP_PUBLIC_KEY`, `ARABYBOT_OTP_SECRET` |

[Create an account](https://arabybot.com/?lang=en) and connect your WhatsApp Business number first. ArabyBot is a paid service, and Meta charges template messages by the recipient's country. Keep the keys on your server.

## When something goes wrong

Every failure is an `Arabybot::Error`:

```ruby
rescue Arabybot::Error => e
  e.code        # "TEMPLATE_NOT_APPROVED"
  e.message     # "The template is in review …"
  e.status      # 409
  e.temporary?  # false: the same request will not work later either
  e.retry_after # seconds, when ArabyBot asked to wait
  e.body        # the whole answer
end
```

A send whose answer has `"uncertain" => true` left for WhatsApp, which then stopped answering. It may have arrived, so ask `message(id)` before you send it again.

Every field and every refusal is in the [API description](https://arabybot.com/openapi-send.json), and the [developer page](https://arabybot.com/developers?lang=en) shows the same calls in other languages.

## Options

```ruby
Arabybot::Client.new(key, timeout: 30, retries: 2, agent: 'my-shop/2.1')
```

MIT license.
