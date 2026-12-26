mock_provider "cloudflare" {}

variables {
  zone_id = "023e105f4ecef8ad9ca31a8372d0c353"
  domain  = "Example.com."
}

run "the_default_is_harmless" {
  command = plan

  assert {
    condition     = keys(output.records) == tolist(["dmarc"])
    error_message = "Only the DMARC record should exist."
  }

  assert {
    condition     = cloudflare_dns_record.mail["dmarc"].content == "\"v=DMARC1; p=none\"" && cloudflare_dns_record.mail["dmarc"].name == "_dmarc.example.com"
    error_message = "The default DMARC record is p=none on _dmarc.example.com."
  }
}

run "mx" {
  command = plan

  variables {
    mx  = { "MX1.example.net." = 10, "mx2.example.net" = 20 }
    ttl = 3600
  }

  assert {
    condition = alltrue([
      cloudflare_dns_record.mail["mx/mx1.example.net"].content == "mx1.example.net",
      cloudflare_dns_record.mail["mx/mx1.example.net"].priority == 10,
      cloudflare_dns_record.mail["mx/mx2.example.net"].priority == 20,
      cloudflare_dns_record.mail["mx/mx2.example.net"].type == "MX",
      cloudflare_dns_record.mail["mx/mx2.example.net"].name == "example.com",
      cloudflare_dns_record.mail["mx/mx2.example.net"].ttl == 3600,
    ])
    error_message = "MX records are not as given."
  }
}

run "spf_records_become_one" {
  command = plan

  variables {
    spf = [
      "v=spf1 include:_spf.google.com ~all",
      "\"v=spf1 +a +mx ip4:203.0.113.10  include:_spf.google.com ?all\"",
      "V=SPF1 a ip6:2001:db8::/32 -all",
    ]
    spf_all = "-all"
  }

  assert {
    condition     = output.records["spf"].content == "\"v=spf1 include:_spf.google.com a mx ip4:203.0.113.10 ip6:2001:db8::/32 -all\""
    error_message = "Got ${output.records["spf"].content}"
  }

  assert {
    condition     = output.spf_lookups == 3
    error_message = "include, a and mx are three lookups, not ${output.spf_lookups}."
  }
}

run "spf_split_by_a_dns_tool" {
  command = plan

  variables {
    spf = ["\"v=spf1 include:_spf.goo\" \"gle.com include:spf.brevo.com ~all\""]
  }

  assert {
    condition     = output.records["spf"].content == "\"v=spf1 include:_spf.google.com include:spf.brevo.com ~all\""
    error_message = "Got ${output.records["spf"].content}"
  }
}

run "spf_ten_lookups_pass" {
  command = plan

  variables {
    spf = [join(" ", concat(["v=spf1"], [for n in range(8) : "include:s${n}.example.net"], ["a:web.example.net/28", "exists:%%{i}.example.net", "ip4:192.0.2.0/24", "-all"]))]
  }

  assert {
    condition     = output.spf_lookups == 10
    error_message = "Expected ten lookups, got ${output.spf_lookups}."
  }
}

run "spf_eleven_lookups_are_refused" {
  command = plan

  variables {
    spf = [join(" ", concat(["v=spf1"], [for n in range(10) : "include:s${n}.example.net"], ["~all"])), "v=spf1 mx ~all"]
  }

  expect_failures = [cloudflare_dns_record.mail["spf"]]
}

run "long_spf_is_split" {
  command = plan

  variables {
    spf = [join(" ", concat(["v=spf1"], [for n in range(30) : "ip4:198.51.100.${n}"], ["~all"]))]
  }

  assert {
    condition     = alltrue([for part in regexall("\"([^\"]*)\"", output.records["spf"].content) : length(part[0]) <= 255]) && length(regexall("\" \"", output.records["spf"].content)) == 2
    error_message = "The record should be three strings of at most 255 bytes."
  }
}

run "dkim_forms" {
  command = plan

  variables {
    dkim = {
      whole = "v=DKIM1; k=ed25519; p=11qYAYKxCrfVS/7TyWQHOg7hcvPapiMlrwIaaPcHURo=;"
      Bare  = "11qYAYKxCrfVS/7TyWQHOg7hcvPapiMlrwIaaPcHURo="
      pem   = "-----BEGIN PUBLIC KEY-----\n${join("\n", [for n in range(5) : join("", [for i in range(16) : "Ab1+"])])}\nQAB=\n-----END PUBLIC KEY-----\n"
      split = "\"v=DKIM1; k=rsa; p=AAAABBBB\" \"CCCCDDDD\""
      gone  = "v=DKIM1; p="
    }
    dkim_cnames = { s1 = "S1.domainkey.u123.wl.sendgrid.net." }
  }

  assert {
    condition = alltrue([
      output.records["dkim/whole"].content == "\"v=DKIM1; k=ed25519; p=11qYAYKxCrfVS/7TyWQHOg7hcvPapiMlrwIaaPcHURo=\"",
      output.records["dkim/bare"].content == "\"v=DKIM1; k=rsa; p=11qYAYKxCrfVS/7TyWQHOg7hcvPapiMlrwIaaPcHURo=\"",
      output.records["dkim/bare"].name == "bare._domainkey.example.com",
      output.records["dkim/split"].content == "\"v=DKIM1; k=rsa; p=AAAABBBBCCCCDDDD\"",
      output.records["dkim/gone"].content == "\"v=DKIM1; p=\"",
      output.records["dkim/s1"].type == "CNAME",
      output.records["dkim/s1"].content == "s1.domainkey.u123.wl.sendgrid.net",
    ])
    error_message = jsonencode(output.records)
  }

  assert {
    condition     = [for part in regexall("\"([^\"]*)\"", output.records["dkim/pem"].content) : length(part[0])] == [255, 86] && replace(output.records["dkim/pem"].content, "\" \"", "") == "\"v=DKIM1; k=rsa; p=${join("", [for i in range(80) : "Ab1+"])}QAB=\""
    error_message = "The PEM key should be one key again, in strings of 255 and 86 bytes: ${output.records["dkim/pem"].content}"
  }
}

run "dmarc_in_full" {
  command = plan

  variables {
    dmarc = {
      policy                       = "reject"
      subdomain_policy             = "quarantine"
      nonexistent_subdomain_policy = "reject"
      testing                      = true
      reports_to                   = ["dmarc@example.com", "rua@reports.example.net"]
      failures_to                  = ["ruf@example.com"]
      strict_dkim                  = true
      strict_spf                   = true
    }
    dmarc_reports_from = ["Example.net"]
  }

  assert {
    condition     = output.records["dmarc"].content == "\"v=DMARC1; p=reject; sp=quarantine; np=reject; t=y; rua=mailto:dmarc@example.com,mailto:rua@reports.example.net; ruf=mailto:ruf@example.com; adkim=s; aspf=s\""
    error_message = "Got ${output.records["dmarc"].content}"
  }

  assert {
    condition     = output.records["dmarc-reports/example.net"] == { name = "example.net._report._dmarc.example.com", type = "TXT", content = "\"v=DMARC1\"", priority = null }
    error_message = "The domain should agree to receive the reports of example.net."
  }
}

run "without_dmarc" {
  command = plan

  variables {
    dmarc = null
  }

  assert {
    condition     = length(output.records) == 0
    error_message = "dmarc = null publishes nothing."
  }
}

run "mta_sts_and_tls_reports" {
  command = plan

  variables {
    mx             = { "mx2.example.net" = 20, "mx1.example.net" = 10 }
    mta_sts        = { mode = "enforce" }
    tls_reports_to = ["tls@example.com", "https://reports.example.net/tls"]
  }

  assert {
    condition     = output.mta_sts_policy == "version: STSv1\nmode: enforce\nmx: mx1.example.net\nmx: mx2.example.net\nmax_age: 604800\n"
    error_message = "Got ${output.mta_sts_policy}"
  }

  assert {
    condition = alltrue([
      output.mta_sts_url == "https://mta-sts.example.com/.well-known/mta-sts.txt",
      output.records["mta-sts"].name == "_mta-sts.example.com",
      can(regex("^\"v=STSv1; id=[0-9a-f]{32}\"$", output.records["mta-sts"].content)),
      output.records["tls-rpt"].name == "_smtp._tls.example.com",
      output.records["tls-rpt"].content == "\"v=TLSRPTv1; rua=mailto:tls@example.com,https://reports.example.net/tls\"",
    ])
    error_message = jsonencode(output.records)
  }
}

run "another_policy_has_another_id" {
  command = plan

  variables {
    mx      = { "mx2.example.net" = 20, "mx1.example.net" = 10 }
    mta_sts = { mode = "testing" }
  }

  assert {
    condition     = output.records["mta-sts"].content != run.mta_sts_and_tls_reports.records["mta-sts"].content
    error_message = "Senders notice a new policy only by its id."
  }
}

run "a_domain_without_mail" {
  command = plan

  variables {
    no_mail = true
    dmarc   = { reports_to = ["dmarc@example.net"] }
  }

  assert {
    condition = output.records == {
      "mx/null" = { name = "example.com", type = "MX", content = ".", priority = 0 }
      spf       = { name = "example.com", type = "TXT", content = "\"v=spf1 -all\"", priority = null }
      "dkim/*"  = { name = "*._domainkey.example.com", type = "TXT", content = "\"v=DKIM1; p=\"", priority = null }
      dmarc     = { name = "_dmarc.example.com", type = "TXT", content = "\"v=DMARC1; p=reject; rua=mailto:dmarc@example.net\"", priority = null }
    }
    error_message = jsonencode(output.records)
  }
}
