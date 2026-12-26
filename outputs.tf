output "records" {
  description = "Every record by its key, with its name, type, content and priority."
  value       = local.records
}

output "spf_lookups" {
  description = "How many of the ten DNS lookups the SPF record uses by itself. What the included records look up comes on top."
  value       = local.spf_lookups
}

output "mta_sts_policy" {
  description = "The text of the MTA-STS policy file, or null."
  value       = local.mta_sts_policy
}

output "mta_sts_url" {
  description = "The address where the MTA-STS policy file has to answer, or null."
  value       = var.mta_sts == null ? null : "https://mta-sts.${local.domain}/.well-known/mta-sts.txt"
}
