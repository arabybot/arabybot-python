# CloudWatch alarm -> topic -> queue -> function -> WhatsApp. The queue groups what arrives together and keeps what
# could not be sent; the table counts the messages of the hour.

locals {
  topics      = merge({ this = aws_sns_topic.this.arn }, var.extra_topics)
  key_actions = strcontains(var.key_arn, ":secretsmanager:") ? ["secretsmanager:GetSecretValue"] : ["ssm:GetParameter"]
}

resource "aws_sns_topic" "this" {
  name              = var.name
  kms_master_key_id = var.topic_kms_key_id
  tags              = var.tags
}

resource "aws_sqs_queue" "this" {
  name                       = var.name
  sqs_managed_sse_enabled    = true
  message_retention_seconds  = 86400
  visibility_timeout_seconds = 180 # six times the timeout of the function, as AWS advises
  tags                       = var.tags

  redrive_policy = jsonencode({
    deadLetterTargetArn = aws_sqs_queue.failed.arn
    maxReceiveCount     = 4
  })
}

resource "aws_sqs_queue" "failed" {
  name                      = "${var.name}-failed"
  sqs_managed_sse_enabled   = true
  message_retention_seconds = 1209600 # 14 days, the longest SQS allows
  tags                      = var.tags
}

data "aws_iam_policy_document" "queue" {
  statement {
    actions   = ["sqs:SendMessage"]
    resources = [aws_sqs_queue.this.arn]

    principals {
      type        = "Service"
      identifiers = ["sns.amazonaws.com"]
    }

    condition {
      test     = "ArnEquals"
      variable = "aws:SourceArn"
      values   = values(local.topics)
    }
  }
}

resource "aws_sqs_queue_policy" "this" {
  queue_url = aws_sqs_queue.this.id
  policy    = data.aws_iam_policy_document.queue.json
}

resource "aws_sns_topic_subscription" "this" {
  for_each = local.topics

  topic_arn = each.value
  protocol  = "sqs"
  endpoint  = aws_sqs_queue.this.arn
}

# One item for each hour, removed by DynamoDB when it is old.
resource "aws_dynamodb_table" "hours" {
  name         = "${var.name}-hours"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "hour"
  tags         = var.tags

  attribute {
    name = "hour"
    type = "S"
  }

  ttl {
    attribute_name = "expires"
    enabled        = true
  }
}

data "aws_iam_policy_document" "assume" {
  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

data "aws_iam_policy_document" "function" {
  statement {
    sid       = "Log"
    actions   = ["logs:CreateLogStream", "logs:PutLogEvents"]
    resources = ["${aws_cloudwatch_log_group.this.arn}:*"]
  }

  statement {
    sid       = "Queue"
    actions   = ["sqs:ReceiveMessage", "sqs:DeleteMessage", "sqs:GetQueueAttributes"]
    resources = [aws_sqs_queue.this.arn]
  }

  statement {
    sid       = "Count"
    actions   = ["dynamodb:UpdateItem"]
    resources = [aws_dynamodb_table.hours.arn]
  }

  statement {
    sid       = "ReadKey"
    actions   = local.key_actions
    resources = [var.key_arn]
  }

  dynamic "statement" {
    for_each = var.kms_key_arn == null ? [] : [var.kms_key_arn]

    content {
      sid       = "DecryptKey"
      actions   = ["kms:Decrypt"]
      resources = [statement.value]
    }
  }
}

resource "aws_iam_role" "this" {
  name               = var.name
  assume_role_policy = data.aws_iam_policy_document.assume.json
  tags               = var.tags
}

resource "aws_iam_role_policy" "this" {
  name   = var.name
  role   = aws_iam_role.this.id
  policy = data.aws_iam_policy_document.function.json
}

resource "aws_cloudwatch_log_group" "this" {
  name              = "/aws/lambda/${var.name}"
  retention_in_days = var.log_retention_days
  tags              = var.tags
}

data "archive_file" "function" {
  type        = "zip"
  source_file = "${path.module}/lambda/index.py"
  output_path = "${path.module}/builds/${var.name}.zip"
}

resource "aws_lambda_function" "this" {
  function_name    = var.name
  description      = "Sends CloudWatch alarms and SNS messages to WhatsApp"
  role             = aws_iam_role.this.arn
  runtime          = "python3.13"
  handler          = "index.handler"
  filename         = data.archive_file.function.output_path
  source_code_hash = data.archive_file.function.output_base64sha256
  memory_size      = 128
  timeout          = 30
  tags             = var.tags

  environment {
    variables = {
      PHONES                = join(",", sort(var.phones))
      TEMPLATE              = var.template
      LANGUAGE              = var.language
      SENDER                = var.sender == null ? "" : var.sender
      KEY_ARN               = var.key_arn
      TABLE                 = aws_dynamodb_table.hours.name
      MAX_MESSAGES_PER_HOUR = var.max_messages_per_hour
    }
  }

  depends_on = [aws_cloudwatch_log_group.this, aws_iam_role_policy.this]
}

resource "aws_lambda_event_source_mapping" "this" {
  event_source_arn                   = aws_sqs_queue.this.arn
  function_name                      = aws_lambda_function.this.arn
  batch_size                         = 1000
  maximum_batching_window_in_seconds = var.group_seconds
  tags                               = var.tags

  scaling_config {
    maximum_concurrency = 2
  }
}

resource "aws_cloudwatch_metric_alarm" "failed" {
  count = length(var.failure_actions) > 0 ? 1 : 0

  alarm_name          = "${var.name}-failed"
  alarm_description   = "Alarms could not be sent to WhatsApp. They wait in the queue ${aws_sqs_queue.failed.name}, and the reason is in the log ${aws_cloudwatch_log_group.this.name}."
  namespace           = "AWS/SQS"
  metric_name         = "ApproximateNumberOfMessagesVisible"
  statistic           = "Maximum"
  period              = 300
  evaluation_periods  = 1
  threshold           = 0
  comparison_operator = "GreaterThanThreshold"
  treat_missing_data  = "notBreaching"
  alarm_actions       = var.failure_actions
  tags                = var.tags

  dimensions = {
    QueueName = aws_sqs_queue.failed.name
  }
}
