# Sample data for trying the plugin

`docker compose up` starts a Grafana with

- a data source with a few well-known names, one of which has a certificate that expired on purpose,
- the dashboard "Domains and certificates",
- an alert rule that fires for everything that ends within 14 days.
