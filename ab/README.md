# companion-module-arabybot-messaging

Connects [Bitfocus Companion](https://bitfocus.io/companion) to the [ArabyBot API](https://arabybot.com/developers?lang=en) and sends messages through it. An ArabyBot account and its API key are required; this is not a general WhatsApp connection.

See [HELP.md](./companion/HELP.md) and [LICENSE](./LICENSE)

## Development

```
yarn install
yarn build
yarn test
```

`src/message.ts` holds what goes to ArabyBot and what comes back, and knows nothing about Companion. The tests run the built module against a small stand-in for Companion and send nothing.
