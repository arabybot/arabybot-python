locals {
  domain = lower(trimsuffix(var.domain, "."))

  # SPF: the terms of all records together, each once, without their own v=spf1 and "all". "+a" is the same as "a".
  spf_terms = distinct([
    for term in flatten([for record in var.spf : regexall("[^\\s\"]+", replace(record, "/\"\\s*\"/", ""))]) :
    trimprefix(term, "+") if !can(regex("(?i)^(v=spf1|[-+~?]?all)$", term))
  ])
  spf = var.no_mail ? "v=spf1 -all" : join(" ", concat(["v=spf1"], local.spf_terms, [var.spf_all]))

  # Each of these makes the receiver ask DNS again. RFC 7208 allows ten in one check.
  spf_lookups = length([for term in local.spf_terms : term if can(regex("(?i)^[-~?]?(include:|exists:|(a|mx|ptr)([:/]|$))", term))])

  # DKIM: a value with a p= in it is a record already, anything else is the bare key.
  dkim_clean = { for selector, value in var.dkim : lower(selector) => trimspace(replace(replace(value, "/-----[A-Z ]+-----/", ""), "/\"\\s*\"/", "")) }
  dkim = { for selector, value in local.dkim_clean : selector => can(regex("(^|[;\\s\"])p\\s*=", value)) ?
    trim(replace(value, "/\\s+/", " "), "\" ;") : "v=DKIM1; k=rsa; p=${replace(value, "/[\\s\"]+/", "")}"
  }

  dmarc_policy = var.dmarc == null ? null : coalesce(var.dmarc.policy, var.no_mail ? "reject" : "none")
  dmarc = var.dmarc == null ? null : join("; ", compact([
    "v=DMARC1",
    "p=${local.dmarc_policy}",
    var.dmarc.subdomain_policy == null ? "" : "sp=${var.dmarc.subdomain_policy}",
    var.dmarc.nonexistent_subdomain_policy == null ? "" : "np=${var.dmarc.nonexistent_subdomain_policy}",
    var.dmarc.testing ? "t=y" : "",
    length(var.dmarc.reports_to) == 0 ? "" : "rua=${join(",", formatlist("mailto:%s", var.dmarc.reports_to))}",
    length(var.dmarc.failures_to) == 0 ? "" : "ruf=${join(",", formatlist("mailto:%s", var.dmarc.failures_to))}",
    var.dmarc.strict_dkim ? "adkim=s" : "",
    var.dmarc.strict_spf ? "aspf=s" : "",
  ]))

  mx = { for host, priority in var.mx : lower(trimsuffix(host, ".")) => priority }

  mta_sts_policy = var.mta_sts == null ? null : join("\n", concat(
    ["version: STSv1", "mode: ${var.mta_sts.mode}"],
    [for host in sort(keys(local.mx)) : "mx: ${host}"],
    ["max_age: ${var.mta_sts.max_age}", ""],
  ))

  text = merge(
    var.no_mail || length(var.spf) > 0 ? { spf = { name = local.domain, value = local.spf } } : {},
    var.no_mail ? { "dkim/*" = { name = "*._domainkey.${local.domain}", value = "v=DKIM1; p=" } } : {},
    { for selector, value in local.dkim : "dkim/${selector}" => { name = "${selector}._domainkey.${local.domain}", value = value } },
    local.dmarc == null ? {} : { dmarc = { name = "_dmarc.${local.domain}", value = local.dmarc } },
    { for name in var.dmarc_reports_from : "dmarc-reports/${lower(name)}" => { name = "${lower(name)}._report._dmarc.${local.domain}", value = "v=DMARC1" } },
    # The id has to change with the policy: a new id is how senders notice it.
    var.mta_sts == null ? {} : { mta-sts = { name = "_mta-sts.${local.domain}", value = "v=STSv1; id=${substr(sha256(local.mta_sts_policy), 0, 32)}" } },
    length(var.tls_reports_to) == 0 ? {} : { tls-rpt = {
      name  = "_smtp._tls.${local.domain}"
      value = "v=TLSRPTv1; rua=${join(",", [for target in var.tls_reports_to : startswith(target, "https://") ? target : "mailto:${target}"])}"
    } },
  )

  records = merge(
    var.no_mail ? { "mx/null" = { name = local.domain, type = "MX", content = ".", priority = 0 } } : {},
    { for host, priority in local.mx : "mx/${host}" => { name = local.domain, type = "MX", content = host, priority = priority } },
    { for selector, target in var.dkim_cnames : "dkim/${lower(selector)}" => {
      name = "${lower(selector)}._domainkey.${local.domain}", type = "CNAME", content = lower(trimsuffix(target, ".")), priority = null
    } },
    # One string of a TXT record holds 255 bytes, so a longer value becomes several strings, which receivers join again.
    { for key, record in local.text : key => {
      name = record.name, type = "TXT", content = join(" ", formatlist("\"%s\"", regexall(".{1,255}", record.value))), priority = null
    } },
  )
}

resource "cloudflare_dns_record" "mail" {
  for_each = local.records

  zone_id  = var.zone_id
  name     = each.value.name
  type     = each.value.type
  content  = each.value.content
  priority = each.value.priority
  ttl      = var.ttl
  proxied  = false
  comment  = var.comment

  lifecycle {
    precondition {
      condition     = each.key != "spf" || local.spf_lookups <= 10
      error_message = "The merged SPF record needs ${local.spf_lookups} DNS lookups and 10 are allowed, so receivers would answer permerror. Remove senders you no longer use, or give one of them a subdomain of its own."
    }
  }
}
