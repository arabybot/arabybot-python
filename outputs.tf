output "topic_arn" {
  description = "The SNS topic. Use it in `alarm_actions` and `ok_actions` of your alarms."
  value       = aws_sns_topic.this.arn
}

output "failed_queue_url" {
  description = "The queue that holds what could not be sent, for 14 days."
  value       = aws_sqs_queue.failed.url
}

output "function_name" {
  description = "Name of the Lambda function."
  value       = aws_lambda_function.this.function_name
}

output "log_group_name" {
  description = "Name of the log group that says what was sent, held back or refused."
  value       = aws_cloudwatch_log_group.this.name
}
