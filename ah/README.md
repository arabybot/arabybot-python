# companion-module-arabyhost-domain-expiry

Shows in [Bitfocus Companion](https://bitfocus.io/companion) how many days your domains and TLS certificates have left. Written by [ArabyHost](https://arabyhost.com/en/domains/).

See [HELP.md](./companion/HELP.md) and [LICENSE](./LICENSE)

## Development

```
yarn install
yarn build
yarn test
```

- `src/registry.ts` asks a domain's own registry, first over RDAP and for the country endings that have none over WHOIS.
- `src/certificate.ts` looks at a site's certificate.
- `src/watch.ts` decides what is due, what ends first and what counts as trouble. None of the three knows about Companion.

The tests run the built module against a small stand-in for Companion and do not need the internet.
