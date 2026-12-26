variable "zone_id" {
  description = "ID of the Cloudflare zone that holds the domain."
  type        = string
  nullable    = false

  validation {
    condition     = can(regex("^[0-9a-f]{32}$", var.zone_id))
    error_message = "A zone ID is 32 characters from 0-9 and a-f. It is on the overview page of the domain in Cloudflare."
  }
}

variable "domain" {
  description = "The domain after the @ sign, such as `example.com`. A subdomain that has mail of its own, such as `news.example.com`, works too."
  type        = string
  nullable    = false

  validation {
    condition     = can(regex("^([A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?\\.)+[A-Za-z0-9-]{2,63}\\.?$", var.domain))
    error_message = "The domain must be a full name such as example.com, with an international name in its xn-- form."
  }
}

variable "no_mail" {
  description = "Set to true for a domain that neither sends nor receives mail. It gets a null MX, `v=spf1 -all`, an empty DKIM key for every selector, and a DMARC policy of `reject`."
  type        = bool
  default     = false
  nullable    = false

  validation {
    condition     = !var.no_mail || length(var.mx) + length(var.spf) + length(var.dkim) + length(var.dkim_cnames) == 0
    error_message = "With no_mail the domain has no mail at all, so leave out mx, spf, dkim and dkim_cnames."
  }

  validation {
    condition     = !var.no_mail || var.mta_sts == null
    error_message = "MTA-STS protects the mail a domain receives, so it does not go together with no_mail."
  }
}

variable "mx" {
  description = "Mail servers and their priorities, such as `{ \"smtp.google.com\" = 1 }`. The lowest number is tried first."
  type        = map(number)
  default     = {}
  nullable    = false

  validation {
    condition     = alltrue([for host in keys(var.mx) : can(regex("^([A-Za-z0-9_-]{1,63}\\.)+[A-Za-z0-9-]*[A-Za-z][A-Za-z0-9-]*\\.?$", host))])
    error_message = "An MX record takes the name of a server, such as mail.example.com. It cannot hold an IP address or a web address."
  }

  validation {
    condition     = alltrue([for priority in values(var.mx) : priority >= 0 && priority <= 65535 && floor(priority) == priority])
    error_message = "A priority is a whole number from 0 to 65535."
  }
}

variable "spf" {
  description = "The SPF records your senders told you to publish, one string for each, pasted as they are. They are merged into one record, because a domain with two SPF records fails SPF."
  type        = list(string)
  default     = []
  nullable    = false

  validation {
    condition     = alltrue([for record in var.spf : can(regex("(?i)^[\\s\"]*v=spf1([\\s\"]|$)", record))])
    error_message = "Every SPF record begins with v=spf1."
  }

  validation {
    condition     = !can(regex("(?i)redirect=", join(" ", var.spf)))
    error_message = "A merged record ends in \"all\", and receivers ignore redirect= in such a record. Write include: with the same domain instead."
  }

  validation {
    condition = alltrue([
      for term in flatten([for record in var.spf : regexall("[^\\s\"]+", replace(record, "/\"\\s*\"/", ""))]) :
      can(regex("(?i)^(v=spf1|[-+~?]?(all|include:[^\\s:/]+|exists:[^\\s:/]+|(a|mx)(:[^\\s:/]+)?(/[0-9]{1,2})?(//[0-9]{1,3})?|ptr(:[^\\s:/]+)?|ip4:[0-9.]+(/[0-9]{1,2})?|ip6:[0-9a-f:.]+(/[0-9]{1,3})?)|exp=\\S+)$", term))
    ])
    error_message = "One of the SPF records has a term that SPF does not know. The terms are all, include:, a, mx, ip4:, ip6:, exists:, ptr and exp=, with no space after the colon."
  }

  validation {
    condition = alltrue([
      for address in flatten([for record in var.spf : regexall("(?i)ip[46]:([0-9a-f:.]+(?:/[0-9]+)?)", record)]) :
      can(cidrhost(strcontains(address, "/") ? address : format("%s/%d", address, strcontains(address, ":") ? 128 : 32), 0))
    ])
    error_message = "One of the ip4: or ip6: terms does not hold a valid address or range."
  }
}

variable "spf_all" {
  description = "What the SPF record says about every other server: `~all` (suspicious) or `-all` (not allowed). It replaces the ending of the records in `spf`."
  type        = string
  default     = "~all"
  nullable    = false

  validation {
    condition     = contains(["~all", "-all", "?all"], var.spf_all)
    error_message = "Use ~all, -all or ?all. With +all anybody may send as your domain."
  }
}

variable "dkim" {
  description = "DKIM keys by selector. The value is the whole record (`v=DKIM1; k=rsa; p=...`), only the key, or a public key in PEM form."
  type        = map(string)
  default     = {}
  nullable    = false

  validation {
    condition     = alltrue([for selector in keys(var.dkim) : can(regex("^[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?$", selector)) && !can(regex("(?i)_domainkey", selector))])
    error_message = "Write only the selector, such as google or s1, without ._domainkey and the domain."
  }

  validation {
    condition     = alltrue([for value in values(var.dkim) : trimspace(value) != "" && !strcontains(value, "PRIVATE KEY")])
    error_message = "One of the DKIM values is empty or a private key. The private key stays on the mail server: publish the public key."
  }

  validation {
    condition = alltrue([
      for value in values(var.dkim) :
      can(regex("^([A-Za-z0-9+/]{4})+([A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$", replace(
        try(regex("(?:^|;)p=([^;]*)", replace(value, "/[\\s\"]+/", ""))[0], replace(value, "/-----[A-Z ]+-----|[\\s\"]+/", "")), "/^$/", "AAAA"
      )))
    ])
    error_message = "One of the DKIM keys is not complete base64. Copy the record again, from the first character to the last."
  }
}

variable "dkim_cnames" {
  description = "DKIM selectors that point to your sender's own record, by selector, such as `{ s1 = \"s1.domainkey.u123.wl.sendgrid.net\" }`."
  type        = map(string)
  default     = {}
  nullable    = false

  validation {
    condition     = alltrue([for selector in keys(var.dkim_cnames) : !contains(keys(var.dkim), selector)])
    error_message = "A selector is either in dkim or in dkim_cnames, not in both."
  }
}

variable "dmarc" {
  description = <<-EOT
    The DMARC policy. The default publishes `p=none`, which changes nothing for your mail. Set to null to publish no DMARC record.

    - `policy`: `none`, `quarantine` or `reject`. The default is `none`, and `reject` with `no_mail`.
    - `subdomain_policy`: the policy of subdomains, when it differs.
    - `nonexistent_subdomain_policy`: the policy of names that do not exist in DNS.
    - `testing`: true asks receivers to report without applying the policy.
    - `reports_to`: addresses that receive the daily reports.
    - `failures_to`: addresses that receive reports about single messages. Few receivers send them.
    - `strict_dkim`, `strict_spf`: true accepts only the exact domain, not its subdomains.
  EOT
  type = object({
    policy                       = optional(string)
    subdomain_policy             = optional(string)
    nonexistent_subdomain_policy = optional(string)
    testing                      = optional(bool, false)
    reports_to                   = optional(list(string), [])
    failures_to                  = optional(list(string), [])
    strict_dkim                  = optional(bool, false)
    strict_spf                   = optional(bool, false)
  })
  default = {}

  validation {
    condition = var.dmarc == null ? true : alltrue([
      for policy in compact([var.dmarc.policy, var.dmarc.subdomain_policy, var.dmarc.nonexistent_subdomain_policy]) :
      contains(["none", "quarantine", "reject"], policy)
    ])
    error_message = "A DMARC policy is none, quarantine or reject."
  }

  validation {
    condition = var.dmarc == null ? true : alltrue([
      for address in concat(var.dmarc.reports_to, var.dmarc.failures_to) : can(regex("^[^@\\s,;!:]+@[^@\\s,;!]+\\.[^@\\s,;!.]+$", address))
    ])
    error_message = "reports_to and failures_to take plain addresses such as dmarc@example.com, without mailto:."
  }
}

variable "dmarc_reports_from" {
  description = "Other domains whose DMARC reports arrive at an address of this domain. Receivers send them only when this domain agrees, so each gets a `_report._dmarc` record here."
  type        = set(string)
  default     = []
  nullable    = false
}

variable "mta_sts" {
  description = <<-EOT
    MTA-STS, which asks other mail servers to deliver only over a checked TLS connection. It needs a file on your web server too: see the outputs `mta_sts_policy` and `mta_sts_url`.

    - `mode`: `testing` (default), `enforce` or `none`.
    - `max_age`: how long senders remember the policy, in seconds. The default is a week.
  EOT
  type = object({
    mode    = optional(string, "testing")
    max_age = optional(number, 604800)
  })
  default = null

  validation {
    condition     = var.mta_sts == null ? true : contains(["testing", "enforce", "none"], var.mta_sts.mode)
    error_message = "The MTA-STS mode is testing, enforce or none."
  }

  validation {
    condition     = var.mta_sts == null ? true : var.mta_sts.max_age >= 86400 && var.mta_sts.max_age <= 31557600
    error_message = "max_age is between 86400 (a day) and 31557600 (a year) seconds."
  }

  validation {
    condition     = var.mta_sts == null || length(var.mx) > 0
    error_message = "The MTA-STS policy lists the mail servers, so fill in mx as well."
  }
}

variable "tls_reports_to" {
  description = "Addresses, or https:// URLs, that receive the daily reports about failed TLS connections (TLS-RPT)."
  type        = list(string)
  default     = []
  nullable    = false

  validation {
    condition     = alltrue([for target in var.tls_reports_to : can(regex("^(https://[^\\s,;!]+|[^@\\s,;!:]+@[^@\\s,;!]+\\.[^@\\s,;!.]+)$", target))])
    error_message = "tls_reports_to takes plain addresses such as tls@example.com, or https:// URLs."
  }
}

variable "ttl" {
  description = "Time to live of the records in seconds, from 60 to 86400. 1 lets Cloudflare choose."
  type        = number
  default     = 1
  nullable    = false

  validation {
    condition     = var.ttl == 1 || (var.ttl >= 60 && var.ttl <= 86400)
    error_message = "The TTL is 1 for automatic, or between 60 and 86400 seconds."
  }
}

variable "comment" {
  description = "A comment on every record, which Cloudflare shows in its dashboard and leaves out of DNS."
  type        = string
  default     = null
}
