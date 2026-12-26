# A server that stops answering tells two people, and so does its recovery.

terraform {
  required_version = ">= 1.9"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = ">= 5.80, < 7.0"
    }
  }
}

variable "instance_id" {
  description = "The EC2 instance to watch."
  type        = string
}

variable "phones" {
  description = "Phone numbers with their country codes, digits only."
  type        = set(string)
}

variable "key_arn" {
  description = "ARN of the SSM parameter or the secret that holds the send key."
  type        = string
}

module "whatsapp_alarm" {
  source = "../.."

  phones   = var.phones
  template = "server_alert"
  key_arn  = var.key_arn

  failure_actions = [aws_sns_topic.email.arn]
}

# When WhatsApp cannot be reached, an email says so. Add your address to this topic.
resource "aws_sns_topic" "email" {
  name = "whatsapp-alarm-failed-email"
}

resource "aws_cloudwatch_metric_alarm" "status" {
  alarm_name          = "web-1-status"
  alarm_description   = "web-1 does not answer. Restart it, then look at the disk."
  namespace           = "AWS/EC2"
  metric_name         = "StatusCheckFailed"
  statistic           = "Maximum"
  period              = 60
  evaluation_periods  = 2
  threshold           = 0
  comparison_operator = "GreaterThanThreshold"

  dimensions = {
    InstanceId = var.instance_id
  }

  alarm_actions = [module.whatsapp_alarm.topic_arn]
  ok_actions    = [module.whatsapp_alarm.topic_arn]
}

output "topic_arn" {
  description = "Other alarms can use the same topic."
  value       = module.whatsapp_alarm.topic_arn
}

output "failed_queue_url" {
  description = "What could not be sent waits here."
  value       = module.whatsapp_alarm.failed_queue_url
}

output "function_name" {
  description = "The function that sends."
  value       = module.whatsapp_alarm.function_name
}
