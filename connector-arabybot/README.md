# ArabyBot connector

The official Logto connector for [ArabyBot](https://arabybot.com). It sends the verification code on WhatsApp, from your own number, through the official WhatsApp Business Platform.

**Table of contents**

- [ArabyBot connector](#arabybot-connector)
  - [Before you start](#before-you-start)
  - [Create the code message](#create-the-code-message)
  - [Create a send key](#create-a-send-key)
  - [Compose the connector JSON](#compose-the-connector-json)
    - [Send the code in the visitor's language](#send-the-code-in-the-visitors-language)
    - [Test ArabyBot connector](#test-arabybot-connector)
    - [Config types](#config-types)
  - [Errors](#errors)
  - [Reference](#reference)

## Before you start

You need an ArabyBot account with a WhatsApp number connected to it. ArabyBot is a paid service, and Meta charges for each authentication message at the rate of the recipient's country.

If you would rather call Meta's API directly, with a Meta app and a system user token of your own, use the [WhatsApp connector](../connector-whatsapp).

## Create the code message

WhatsApp delivers a code only with a template that Meta has approved in the **Authentication** category. Meta writes the text of these templates itself, so there is no content to fill in here.

In the ArabyBot dashboard open **OTP** and create the login-code message in Arabic, English or French. Its name is `arabybot_login_code`. You can also use an authentication template with a "Copy code" button that you made in Meta's WhatsApp Manager.

## Create a send key

In the ArabyBot dashboard open **Developer tools** and create a send key. It starts with `abk_`. Fill it in as `sendKey`.

A test key can't be used here: it sends templates of the Utility category only.

## Compose the connector JSON

- `sendKey`: the key from the step above.
- `from`: leave it empty, unless more than one WhatsApp number is connected to your account.
- `templates`: which template to use for which case. Templates with the usage types `Register`, `SignIn`, `ForgotPassword` and `Generic` are required. The same template can serve all of them.

```json
[
  { "usageType": "SignIn", "templateName": "arabybot_login_code", "language": "en" },
  { "usageType": "Register", "templateName": "arabybot_login_code", "language": "en" },
  { "usageType": "ForgotPassword", "templateName": "arabybot_login_code", "language": "en" },
  { "usageType": "Generic", "templateName": "arabybot_login_code", "language": "en" }
]
```

### Send the code in the visitor's language

List a usage type once for each language you have, with the default language first. The connector picks the one that matches the language of the sign-in page, and the first one when there is no match.

```json
[
  { "usageType": "SignIn", "templateName": "arabybot_login_code", "language": "en" },
  { "usageType": "SignIn", "templateName": "arabybot_login_code", "language": "ar" }
]
```

### Test ArabyBot connector

You can enter a phone number and click on "Send" to see whether the settings work before "Save and Done".

That's it. Don't forget to [Enable connector in sign-in experience](https://docs.logto.io/docs/recipes/configure-connectors/sms-connector/enable-SMS-sign-in/).

### Config types

| Name      | Type        | Required |
| --------- | ----------- | -------- |
| sendKey   | string      | Yes      |
| from      | string      | No       |
| templates | Templates[] | Yes      |

| Template Properties | Type        | Enum values                                             |
| ------------------- | ----------- | ------------------------------------------------------- |
| usageType           | enum string | 'Register' \| 'SignIn' \| 'ForgotPassword' \| 'Generic' |
| templateName        | string      | N/A                                                     |
| language            | string      | N/A                                                     |

## Errors

A refusal carries ArabyBot's `error_code` and a sentence that says what to do, for example `TEMPLATE_NOT_FOUND` or `TEMPLATE_NOT_APPROVED`.

The connector sends each message once and never retries by itself, because a second attempt could deliver and charge a second message. If WhatsApp takes the message but its answer is lost, the connector doesn't report an error, since the code has probably arrived.

## Reference

- [Send a WhatsApp template with the ArabyBot API](https://arabybot.com/guides/api-send-whatsapp-template?lang=en)
- [Authentication templates in Meta's documentation](https://developers.facebook.com/docs/whatsapp/business-management-api/authentication-templates)
