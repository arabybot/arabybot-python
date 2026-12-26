# What the module does not let through.

mock_provider "cloudflare" {}

variables {
  zone_id = "023e105f4ecef8ad9ca31a8372d0c353"
  domain  = "example.com"
}

run "zone_name_instead_of_id" {
  command         = plan
  variables { zone_id = "example.com" }
  expect_failures = [var.zone_id]
}

run "domain_with_scheme" {
  command         = plan
  variables { domain = "https://example.com" }
  expect_failures = [var.domain]
}

run "mx_with_address" {
  command         = plan
  variables { mx = { "192.0.2.1" = 10 } }
  expect_failures = [var.mx]
}

run "mx_with_wrong_priority" {
  command         = plan
  variables { mx = { "mx.example.net" = 70000 } }
  expect_failures = [var.mx]
}

run "spf_without_version" {
  command         = plan
  variables { spf = ["include:_spf.google.com ~all"] }
  expect_failures = [var.spf]
}

run "spf_with_redirect" {
  command         = plan
  variables { spf = ["v=spf1 redirect=_spf.example.net"] }
  expect_failures = [var.spf]
}

run "spf_with_a_space_after_the_colon" {
  command         = plan
  variables { spf = ["v=spf1 include: _spf.google.com ~all"] }
  expect_failures = [var.spf]
}

run "spf_with_a_name_in_ip4" {
  command         = plan
  variables { spf = ["v=spf1 ip4:mail.example.com ~all"] }
  expect_failures = [var.spf]
}

run "spf_with_an_impossible_address" {
  command         = plan
  variables { spf = ["v=spf1 ip4:203.0.113.300 ~all"] }
  expect_failures = [var.spf]
}

run "spf_open_to_everybody" {
  command         = plan
  variables { spf_all = "+all" }
  expect_failures = [var.spf_all]
}

run "dkim_selector_with_domain" {
  command         = plan
  variables { dkim = { "google._domainkey.example.com" = "AAAA" } }
  expect_failures = [var.dkim]
}

run "dkim_cut_in_the_middle" {
  command         = plan
  variables { dkim = { google = "v=DKIM1; k=rsa; p=MIIBIjANBgkqhkiG9w0B" } }
  assert {
    condition     = output.records["dkim/google"].content == "\"v=DKIM1; k=rsa; p=MIIBIjANBgkqhkiG9w0B\""
    error_message = "A length that base64 allows passes: the module cannot know the rest."
  }
}

run "dkim_with_a_lost_character" {
  command         = plan
  variables { dkim = { google = "v=DKIM1; k=rsa; p=MIIBIjANBgkqhkiG9w0" } }
  expect_failures = [var.dkim]
}

run "dkim_private_key" {
  command         = plan
  variables { dkim = { google = "-----BEGIN PRIVATE KEY-----\nAAAA\n-----END PRIVATE KEY-----" } }
  expect_failures = [var.dkim]
}

run "dkim_selector_twice" {
  command = plan
  variables {
    dkim        = { s1 = "AAAA" }
    dkim_cnames = { s1 = "s1.example.net" }
  }
  expect_failures = [var.dkim_cnames]
}

run "dmarc_with_unknown_policy" {
  command         = plan
  variables { dmarc = { policy = "block" } }
  expect_failures = [var.dmarc]
}

run "dmarc_with_mailto" {
  command         = plan
  variables { dmarc = { reports_to = ["mailto:dmarc@example.com"] } }
  expect_failures = [var.dmarc]
}

run "mta_sts_without_mx" {
  command         = plan
  variables { mta_sts = {} }
  expect_failures = [var.mta_sts]
}

run "no_mail_with_mail_servers" {
  command = plan
  variables {
    no_mail = true
    mx      = { "mx.example.net" = 10 }
  }
  expect_failures = [var.no_mail]
}

run "ttl_too_short" {
  command         = plan
  variables { ttl = 30 }
  expect_failures = [var.ttl]
}
