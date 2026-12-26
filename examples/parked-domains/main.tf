# Domains that are registered and carry no mail. Nobody should be able to send as them.

terraform {
  required_version = ">= 1.9"

  required_providers {
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = ">= 5.0, < 6.0"
    }
  }
}

variable "parked" {
  description = "Zone IDs by domain."
  type        = map(string)
}

variable "main_zone_id" {
  description = "Zone ID of example.com, whose mailbox receives the reports of all of them."
  type        = string
}

module "parked" {
  source   = "../.."
  for_each = var.parked

  zone_id = each.value
  domain  = each.key
  no_mail = true
  dmarc   = { reports_to = ["dmarc@example.com"] }
}

module "main" {
  source = "../.."

  zone_id = var.main_zone_id
  domain  = "example.com"
  mx      = { "mail.example.com" = 10 }
  spf     = ["v=spf1 mx -all"]
  spf_all = "-all"
  dmarc   = { reports_to = ["dmarc@example.com"] }

  # Without this, receivers do not send the reports of the parked domains to example.com.
  dmarc_reports_from = keys(var.parked)
}
