# Contributing

Thank you for helping. A registry that is read wrongly is the most useful report: write the ending and, if you can, what its WHOIS or RDAP server answers for a well-known name.

## Building

You need Node.js 24, Go 1.27 and [Mage](https://magefile.org/).

```sh
npm install
npm run build
mage -v build:linux
docker compose up
```

Grafana then runs on http://localhost:3000 with a sample data source, a dashboard and an alert rule from the folder `provisioning`.

## Tests

```sh
go test ./...        # the lookups, without the network
npm run test:ci      # the editors
npm run typecheck && npm run lint
npm run e2e          # in a real Grafana, which must be running
```

`pkg/registry/testdata/whois.json` holds real answers of country registries. A new way of writing a date gets a line there.
