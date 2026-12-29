# ArabyBot WhatsApp Connector for Camunda

Send WhatsApp messages from a Camunda process, from your own business number, and read whether they arrived. A message goes out once, even when a job is retried or a process runs again.

The connector is one element template on top of Camunda's own REST connector. There is nothing to install or host next to your cluster.

![The connector in the Modeler's properties panel](images/properties-panel.png)

| Operation | What it does |
|---|---|
| **Send a template message** | Sends a template that Meta has approved: an order confirmation, an invoice, a reminder. It can go out at any time. |
| **Send a text message** | Sends free text. WhatsApp delivers it only within 24 hours after the customer's last message. |
| **Read the status of a message** | Returns `accepted`, `queued`, `sent`, `delivered`, `read`, `failed` or `unknown`. |

## What you need

- Camunda 8.8 or newer, SaaS or Self-Managed, with Connectors.
- An [ArabyBot](https://arabybot.com/?lang=en) account whose plan includes *Developer tools*, with your WhatsApp number connected.
- For the first operation, an approved template. [How a template is written and sent through the API](https://arabybot.com/guides/api-send-whatsapp-template?lang=en)

## Install

1. In ArabyBot, open *Developer tools* and create a sending key. It starts with `abk_`.
2. Save it as a secret named `ARABYBOT_SEND_KEY`: in SaaS under your cluster's *Connector secrets*, in Self-Managed as an environment variable of the connector runtime. From Camunda 8.9 on, that variable needs the prefix `SECRET_`, so `SECRET_ARABYBOT_SEND_KEY`, unless your runtime sets a prefix of its own in `CAMUNDA_CONNECTOR_SECRETPROVIDER_ENVIRONMENT_PREFIX`. The template stays the same.
3. Add the template:
   - **Web Modeler:** upload [`arabybot-whatsapp-connector.json`](element-templates/arabybot-whatsapp-connector.json) to your project and publish it.
   - **Desktop Modeler:** put the file into the folder `resources/element-templates` and start the Modeler again.
4. Append a task, choose **ArabyBot WhatsApp Connector** and fill in the fields.

## Fields

| Field | Example | Notes |
|---|---|---|
| Recipient | `=customerPhone` | Country code first, digits only: `966501234567` |
| Template name | `order_confirmed` | Exactly as in your account |
| Template language | `en` | |
| Template variables | `=[customerName, string(orderNumber)]` | The values of `{{1}}`, `{{2}}` in their order |
| Template header | `={link: "https://example.com/invoice.pdf", filename: "Invoice.pdf"}` | Only for a template with a header |
| Template buttons | `=["1042"]` | Only for a template with variable buttons |
| Message text | `="Your table for " + string(guests) + " is ready"` | For a text message, up to 4,096 characters |
| Reference | `="order-" + string(orderNumber) + "-confirmed"` | Your own ID for this message, up to 100 characters |
| Send from | `966500000000` | Only when your account has several numbers |
| Message ID | `=whatsapp.id` | For reading the status |

**The reference is what keeps a message from going out twice.** Build it from the event, never from the time or a random number. When the same reference comes again, nothing is sent and the first message comes back with `duplicate: true`.

## Result

The answer is stored in the process variable `whatsapp`:

```json
{ "id": 512, "status": "accepted", "duplicate": false, "errorCode": null }
```

`accepted` means that WhatsApp took the message. Whether it arrived is known later: wait a few minutes and read its status.

## When something goes wrong

| What happened | What the connector does |
|---|---|
| This customer cannot be reached: the number is not valid, the customer turned off marketing messages, or WhatsApp refused the message | BPMN error `WHATSAPP_NOT_SENT`. The reason is in `whatsapp.errorCode`: `BAD_PHONE`, `OPTED_OUT` or `META_REFUSED` |
| WhatsApp stopped answering after the message left, so it may have arrived | BPMN error `WHATSAPP_UNCERTAIN`. `whatsapp.id` is set: read the status before you send again |
| Something in the setup is wrong: the key, the plan, the template's name, an unapproved template, a missing value | An incident at once, with the reason in plain words. No retries |
| A busy moment: too many requests, a server that does not answer | Up to three attempts, one minute apart. You can change both numbers |

Catch the two BPMN errors with boundary events, as in the example. To use `whatsapp.id` or `whatsapp.errorCode` after a boundary event, add an output mapping to that event: variable `whatsapp`, value `=whatsapp`. Without it, Camunda keeps the error's variables inside the event.

## Example

[`examples/order-confirmation.bpmn`](examples/order-confirmation.bpmn) confirms an order on WhatsApp, waits ten minutes and reads the status. When the message did not arrive, a person gets the task to call the customer.

![The example process](images/example.png)

Start it with these variables, and use the name of one of your own templates:

```json
{ "customerPhone": "966501234567", "customerName": "Sara", "orderNumber": 1042 }
```

## Tests

`test/run.mjs` deploys the connector to a real Camunda and calls a stand-in for ArabyBot's API, so no message is sent. Start Camunda and the connector runtime with the secret `ARABYBOT_SEND_KEY` set to `abk_test`, then:

```bash
node test/mock-api.mjs &
node test/run.mjs
```

Version 1 was tested this way on Camunda 8.8, 8.9 and 8.10.

## Support

Questions and faults: open an [issue](https://github.com/arabybot/camunda-whatsapp-connector/issues) or write to support@arabybot.com. The API behind the connector is described at [arabybot.com/developers](https://arabybot.com/developers?lang=en).

## License

[MIT](LICENSE.md)
