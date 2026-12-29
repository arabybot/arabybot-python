# companion-module-arabybot-whatsapp

Send WhatsApp messages from [Bitfocus Companion](https://bitfocus.io/companion) through [ArabyBot](https://arabybot.com/developers?lang=en).

See [HELP.md](./companion/HELP.md) and [LICENSE](./LICENSE)

## Development

```
yarn install
yarn build
yarn test
```

`src/message.ts` holds what goes to ArabyBot and what comes back, and knows nothing about Companion. The tests run the built module against a small stand-in for Companion and send nothing.
