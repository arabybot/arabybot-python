# fastlane-plugin-arabybot

[![fastlane Plugin Badge](https://rawcdn.githack.com/fastlane/fastlane/master/fastlane/assets/plugin-badge.svg)](https://rubygems.org/gems/fastlane-plugin-arabybot)

Tells your team on WhatsApp that a build is ready, was released or failed. The message comes from your own business number through [ArabyBot](https://arabybot.com/?lang=en) and Meta's official WhatsApp Business API.

```bash
fastlane add_plugin arabybot
```

## Example

```ruby
lane :beta do
  build_app
  upload_to_testflight
  arabybot_whatsapp(
    to: ["201001234567", "966501234567"],
    template: "build_result",
    variables: ["Nile Shop #{lane_context[SharedValues::VERSION_NUMBER]} is on TestFlight", last_git_commit[:message]]
  )
end

error do |lane, exception|
  arabybot_whatsapp(
    to: "201001234567",
    template: "build_result",
    variables: ["#{lane} failed", exception.message]
  )
end
```

## Set up

1. **Your number.** [Create an ArabyBot account](https://arabybot.com/?lang=en) and connect your WhatsApp Business number. Under *Developer tools* create a send key, which starts with `abk_`, and keep it in the environment variable `ARABYBOT_KEY`. ArabyBot is a paid service, and Meta charges template messages by the recipient's country.
2. **The template.** WhatsApp delivers a business message at any hour only when it uses a template Meta approved. Create one in the *utility* category and put its name in `template`. The one for the example above:

   > Build result: {{1}}
   > Details: {{2}}
   > Sent by your build system.

## Options

| Option | Environment variable | What it is |
| --- | --- | --- |
| `api_key` | `ARABYBOT_KEY` | The send key |
| `to` | `ARABYBOT_TO` | The phones to write to, with their country codes |
| `template` | `ARABYBOT_TEMPLATE` | The name of an approved template |
| `variables` | `ARABYBOT_VARIABLES` | The values of the template, in order |
| `language` | `ARABYBOT_LANGUAGE` | The template's language, such as `en` or `ar` |
| `from` | `ARABYBOT_FROM` | The number to send from, when the account has more than one |
| `reference` | `ARABYBOT_REFERENCE` | Your own name for this message, such as `ios-2.4.0`. The same one never sends twice, also when the lane runs again |
| `fail_on_error` | `ARABYBOT_FAIL_ON_ERROR` | Stop the lane when a message cannot be sent. Off by default: the reason is in the log and the lane goes on |

The action returns the id of the message for each phone, also as `lane_context[SharedValues::ARABYBOT_WHATSAPP_MESSAGES]`. Phones are shortened in the log.

MIT license.
