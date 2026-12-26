# A company on Google Workspace that also sends its newsletter with Brevo.

terraform {
  required_version = ">= 1.9"
}

variable "zone_id" {
  description = "ID of the Cloudflare zone."
  type        = string
}

variable "google_dkim" {
  description = "The TXT record value that Google Admin shows under Apps > Google Workspace > Gmail > Authenticate email."
  type        = string
}

module "mail_dns" {
  source = "../.."

  zone_id = var.zone_id
  domain  = "example.com"

  mx = { "smtp.google.com" = 1 }

  # Two help pages, two records. The module publishes one.
  spf = [
    "v=spf1 include:_spf.google.com ~all",
    "v=spf1 include:spf.brevo.com mx ~all",
  ]

  dkim = { google = var.google_dkim }

  dkim_cnames = {
    brevo1 = "b1.example-com.dkim.brevo.com"
    brevo2 = "b2.example-com.dkim.brevo.com"
  }

  dmarc = { reports_to = ["dmarc@example.com"] }

  mta_sts        = { mode = "testing" }
  tls_reports_to = ["tls@example.com"]
}

output "spf" {
  description = "The one SPF record."
  value       = module.mail_dns.records["spf"].content
}

output "spf_lookups" {
  description = "DNS lookups in that record itself, of ten."
  value       = module.mail_dns.spf_lookups
}

output "mta_sts_policy" {
  description = "Put this text in a file that answers at the address in mta_sts_url."
  value       = module.mail_dns.mta_sts_policy
}

output "mta_sts_url" {
  description = "Where the policy file has to answer."
  value       = module.mail_dns.mta_sts_url
}
