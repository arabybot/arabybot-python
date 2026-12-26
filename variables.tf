variable "name" {
  description = "Name of the topic, the queues, the function, the table and the role. A second copy of the module in the same account needs another one."
  type        = string
  default     = "whatsapp-alarm"
  nullable    = false

  validation {
    condition     = can(regex("^[A-Za-z0-9_-]{3,48}$", var.name))
    error_message = "The name has 3 to 48 letters, digits, hyphens or underscores."
  }
}

variable "phones" {
  description = "Who gets the messages: up to 20 phone numbers with their country codes, digits only, such as `201001234567`. Each person must have agreed to receive them."
  type        = set(string)
  nullable    = false

  validation {
    condition     = length(var.phones) >= 1 && length(var.phones) <= 20
    error_message = "Give 1 to 20 phone numbers."
  }

  validation {
    condition     = alltrue([for phone in var.phones : can(regex("^[1-9][0-9]{7,14}$", phone))])
    error_message = "Write each phone as digits only and begin with the country code, such as 201001234567: no +, no 00 and no spaces."
  }
}

variable "template" {
  description = "Name of the approved WhatsApp template. Its text has two variables: the headline and the details."
  type        = string
  nullable    = false

  validation {
    condition     = can(regex("^[a-z0-9_]{1,512}$", var.template))
    error_message = "A template name has lowercase letters, digits and underscores."
  }
}

variable "language" {
  description = "Language of the template, such as `en`, `ar` or `en_US`."
  type        = string
  default     = "en"
  nullable    = false
}

variable "sender" {
  description = "The number to send from, when the ArabyBot account has more than one."
  type        = string
  default     = null
}

variable "key_arn" {
  description = "ARN of the Secrets Manager secret, or of the SSM parameter (SecureString), that holds the ArabyBot send key as plain text. Create it outside of this configuration, so that the key never enters the state."
  type        = string
  nullable    = false

  validation {
    condition     = can(regex("^arn:[a-z-]+:(secretsmanager:[a-z0-9-]+:[0-9]{12}:secret:.+|ssm:[a-z0-9-]+:[0-9]{12}:parameter/.+)$", var.key_arn))
    error_message = "key_arn is the ARN of a Secrets Manager secret or of an SSM parameter. The key itself does not belong here."
  }
}

variable "kms_key_arn" {
  description = "ARN of the KMS key that encrypts the secret or the parameter, when it is one of your own. The AWS managed keys need nothing here."
  type        = string
  default     = null
}

variable "group_seconds" {
  description = "How long the function collects alarms before it sends one message about all of them, from 1 to 300 seconds."
  type        = number
  default     = 30
  nullable    = false

  validation {
    condition     = var.group_seconds >= 1 && var.group_seconds <= 300
    error_message = "group_seconds is between 1 and 300."
  }
}

variable "max_messages_per_hour" {
  description = "The most messages one person gets in a clock hour. The last one says that it is the last. Later alarms of that hour are written to the log and not sent."
  type        = number
  default     = 10
  nullable    = false

  validation {
    condition     = var.max_messages_per_hour >= 1 && var.max_messages_per_hour <= 100 && floor(var.max_messages_per_hour) == var.max_messages_per_hour
    error_message = "max_messages_per_hour is a whole number from 1 to 100."
  }
}

variable "extra_topics" {
  description = "ARNs of SNS topics you already have in the same region, by a name of your choice, such as `{ billing = aws_sns_topic.billing.arn }`."
  type        = map(string)
  default     = {}
  nullable    = false
}

variable "topic_kms_key_id" {
  description = "KMS key for the topic of this module. CloudWatch can publish to an encrypted topic only with a customer managed key whose policy allows it."
  type        = string
  default     = null
}

variable "failure_actions" {
  description = "ARNs that CloudWatch notifies when messages could not be sent, such as an SNS topic with an email subscription. Do not use the topic of this module."
  type        = list(string)
  default     = []
  nullable    = false
}

variable "log_retention_days" {
  description = "How long CloudWatch Logs keeps the log of the function."
  type        = number
  default     = 30
  nullable    = false
}

variable "tags" {
  description = "Tags for every resource."
  type        = map(string)
  default     = {}
  nullable    = false
}
