# Contributing

Thank you for helping. Another language is one object in `src/words.ts`: the twelve months, the occasions and three short words.

## Building

You need Node.js 24.

```sh
npm install
npm run build
docker compose up
```

Grafana then runs on http://localhost:3000 with a sample dashboard in English and one in Arabic.

## Tests

```sh
npm run test:ci      # dates, words and views
npm run typecheck && npm run lint
npm run e2e          # in a real Grafana, which must be running
```
