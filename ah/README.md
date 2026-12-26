# Nix packages of ArabyHost

Our open-source programs for people who look after websites, packaged for Nix and listed in [NUR](https://github.com/nix-community/NUR), the Nix User Repository.

| Package | What it is |
| --- | --- |
| `dns-zone-check` | [Finds the mistakes in a DNS zone file](https://arabyhost.com/en/tools/zone-file-checker/) before they are live |
| `website-sbom` | [SPDX document and known vulnerabilities](https://arabyhost.com/en/tools/sbom-generator/) of a PHP, Node.js or WordPress site |
| `check-cpanel` | [Nagios and Icinga plugin](https://arabyhost.com/en/guides/monitor-cpanel-account/) for one cPanel account |
| `cpanel-exporter` | Prometheus exporter for cPanel accounts |
| `rack-kufi` | [Square Kufic typeface](https://arabyhost.com/en/tools/kufi-text/) drawn like the units of a server rack |

```console
$ nix run github:arabyhost/nur-packages#dns-zone-check -- example.com.zone
$ nix run github:arabyhost/nur-packages#website-sbom -- composer.lock
```

On NixOS:

```nix
environment.systemPackages = [ pkgs.nur.repos.arabyhost.dns-zone-check ];
```

Every package is built on the unstable and the stable channel once a week and after every change. The packaging is under the MIT licence; each program has its own, named in its `meta.license`. Written with an AI assistant. Problems: [issues](https://github.com/arabyhost/nur-packages/issues) or support@arabyhost.com.
