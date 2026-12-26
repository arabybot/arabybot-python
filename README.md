# Mail DNS records for Cloudflare

All the mail records of a domain in one block, for OpenTofu and Terraform: MX, SPF, DKIM, DMARC, MTA-STS and TLS-RPT. A domain that carries no mail gets the records that say so.

It does the parts that usually go wrong:

- **Two senders, one SPF record.** Every mail service asks you to publish an SPF record, and a domain with two of them fails SPF. Paste them all, and the module publishes one.
- **More than ten lookups are refused at plan time**, before receivers answer `permerror`.
- **Long DKIM keys** are cut into strings of 255 bytes. A key that lost a character on the way, or a private key, is refused.
- **DMARC starts at `p=none`**, which changes nothing for your mail until you decide.

## Use

```hcl
module "mail_dns" {
  source  = "arabyhost/mail-dns/cloudflare"
  version = "~> 1.0"

  zone_id = var.zone_id
  domain  = "example.com"

  mx = { "smtp.google.com" = 1 }

  # Two help pages, two records. The module publishes one.
  spf = [
    "v=spf1 include:_spf.google.com ~all",
    "v=spf1 include:spf.brevo.com mx ~all",
  ]

  dkim        = { google = var.google_dkim } # the value as Google Admin shows it
  dkim_cnames = { brevo1 = "b1.example-com.dkim.brevo.com" }

  dmarc = { reports_to = ["dmarc@example.com"] }
}
```

The provider needs a Cloudflare API token with the permission *DNS: Edit* for the zone, in `CLOUDFLARE_API_TOKEN`. Without a registry, use `source = "github.com/arabyhost/terraform-cloudflare-mail-dns?ref=v1.0.0"`.

This is the zone that [the first example](examples/google-workspace) makes, with the key shortened:

```
example.com                   MX    1 smtp.google.com.
example.com                   TXT   "v=spf1 include:_spf.google.com include:spf.brevo.com mx ~all"
google._domainkey.example.com TXT   "v=DKIM1; k=rsa; p=MIIBIjANBgkqh...5H84C" "u2iHc4QxI5QZz...QIDAQAB"
brevo1._domainkey.example.com CNAME b1.example-com.dkim.brevo.com.
brevo2._domainkey.example.com CNAME b2.example-com.dkim.brevo.com.
_dmarc.example.com            TXT   "v=DMARC1; p=none; rua=mailto:dmarc@example.com"
_mta-sts.example.com          TXT   "v=STSv1; id=e3c954d4082d93b34410a2386dd61429"
_smtp._tls.example.com        TXT   "v=TLSRPTv1; rua=mailto:tls@example.com"
```

New to these records? [Set up SPF, DKIM and DMARC](https://arabyhost.com/en/guides/setup-spf-dkim-dmarc/) explains each one, and how to go from `p=none` to `p=reject` without losing mail.

### A domain without mail

Parked domains are what forged mail likes to use, because nobody looks after them.

```hcl
module "parked" {
  source   = "arabyhost/mail-dns/cloudflare"
  version  = "~> 1.0"
  for_each = { "example.net" = var.net_zone_id, "example.org" = var.org_zone_id }

  zone_id = each.value
  domain  = each.key
  no_mail = true
  dmarc   = { reports_to = ["dmarc@example.com"] }
}
```

Each gets a null MX ([RFC 7505](https://www.rfc-editor.org/rfc/rfc7505)), `v=spf1 -all`, an empty DKIM key for every selector and `p=reject`. Receivers send the reports to `example.com` only when `example.com` agrees: list the parked domains in its own `dmarc_reports_from`, as [the second example](examples/parked-domains) does.

## Inputs

| Name | Default | What it is |
| --- | --- | --- |
| `zone_id` | | ID of the Cloudflare zone |
| `domain` | | The domain after the @ sign. A subdomain with mail of its own works too |
| `mx` | `{}` | Mail servers and their priorities |
| `spf` | `[]` | The SPF records your senders gave you, one string for each |
| `spf_all` | `"~all"` | The ending of the merged record: `~all`, `-all` or `?all` |
| `dkim` | `{}` | DKIM keys by selector: the whole record, only the key, or a public key in PEM form |
| `dkim_cnames` | `{}` | DKIM selectors that point to your sender's own record |
| `dmarc` | `{}` | `policy`, `subdomain_policy`, `nonexistent_subdomain_policy`, `testing`, `reports_to`, `failures_to`, `strict_dkim`, `strict_spf`. `null` publishes none |
| `dmarc_reports_from` | `[]` | Other domains whose DMARC reports arrive here |
| `mta_sts` | `null` | `mode` (`testing`) and `max_age` (a week) |
| `tls_reports_to` | `[]` | Addresses for TLS-RPT reports |
| `no_mail` | `false` | The domain neither sends nor receives mail |
| `ttl` | `1` | Seconds, or 1 to let Cloudflare choose |
| `comment` | `null` | A comment on every record in the Cloudflare dashboard |

## Outputs

| Name | What it is |
| --- | --- |
| `records` | Every record by its key, with name, type, content and priority |
| `spf_lookups` | How many of the ten lookups the SPF record uses by itself |
| `mta_sts_policy` | The text of the policy file |
| `mta_sts_url` | The address where that file has to answer |

## Good to know

- **Lookups inside an include are not counted.** The module asks no DNS server, so it knows that `include:` costs one lookup and not what the other record looks up in its turn. The limit it checks is the lowest your record can cost.
- **`redirect=` is refused** in `spf`, because receivers ignore it in a record that ends in `all`. Write `include:` with the same domain.
- **MTA-STS needs a web server.** Publish the text of `mta_sts_policy` at `mta_sts_url`, with a valid certificate. The id of the DNS record follows the text, so senders notice every change. Begin with `testing`.
- **The DMARC tag `pct` is gone.** [RFC 9989](https://www.rfc-editor.org/rfc/rfc9989) replaced it with the test mode, which is `testing = true` here.
- **Records you already have** can come in without a gap. Cloudflare refuses a second identical record, so import the old one first:

  ```hcl
  import {
    to = module.mail_dns.cloudflare_dns_record.mail["dmarc"]
    id = "<zone id>/<record id>"
  }
  ```

  The keys are `spf`, `dmarc`, `mta-sts`, `tls-rpt`, `mx/<server>` and `dkim/<selector>`. A record that is not in this module, such as a second SPF record made by hand, is not touched: delete it yourself.

## Requirements

OpenTofu or Terraform 1.9 or newer, and version 5 of the [Cloudflare provider](https://github.com/cloudflare/terraform-provider-cloudflare).

## Tests

`tofu test` plans 32 cases with a mocked provider, wrong input included. `tests/apply.sh` applies both examples with the real provider against a small stand-in for Cloudflare's API, plans again to see that nothing changes, and has BIND's `named-checkzone` read the zone. Every push runs both on OpenTofu and Terraform. The tests do not use a Cloudflare account.

Made by [ArabyHost](https://arabyhost.com/en/), web hosting and domains for Egypt and the Arab world. MIT licence. Not affiliated with Cloudflare.
