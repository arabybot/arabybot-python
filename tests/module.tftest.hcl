mock_provider "archive" {
  mock_data "archive_file" {
    defaults = { output_base64sha256 = "c2hh" }
  }
}

mock_provider "aws" {
  mock_resource "aws_sns_topic" {
    defaults = { arn = "arn:aws:sns:eu-west-1:123456789012:whatsapp-alarm" }
  }
  mock_resource "aws_sqs_queue" {
    defaults = {
      arn = "arn:aws:sqs:eu-west-1:123456789012:whatsapp-alarm"
      id  = "https://sqs.eu-west-1.amazonaws.com/123456789012/whatsapp-alarm"
      url = "https://sqs.eu-west-1.amazonaws.com/123456789012/whatsapp-alarm"
    }
  }
  mock_resource "aws_iam_role" {
    defaults = { arn = "arn:aws:iam::123456789012:role/whatsapp-alarm" }
  }
  mock_resource "aws_lambda_function" {
    defaults = { arn = "arn:aws:lambda:eu-west-1:123456789012:function:whatsapp-alarm" }
  }
  mock_resource "aws_cloudwatch_log_group" {
    defaults = { arn = "arn:aws:logs:eu-west-1:123456789012:log-group:/aws/lambda/whatsapp-alarm" }
  }
  mock_resource "aws_dynamodb_table" {
    defaults = { arn = "arn:aws:dynamodb:eu-west-1:123456789012:table/whatsapp-alarm-hours" }
  }
  mock_data "aws_iam_policy_document" {
    defaults = { json = "{}" }
  }
}

variables {
  phones   = ["966501234567", "201001234567"]
  template = "server_alert"
  key_arn  = "arn:aws:ssm:eu-west-1:123456789012:parameter/arabybot/send-key"
}

run "defaults" {
  assert {
    condition = aws_lambda_function.this.environment[0].variables == tomap({
      PHONES                = "201001234567,966501234567"
      TEMPLATE              = "server_alert"
      LANGUAGE              = "en"
      SENDER                = ""
      KEY_ARN               = "arn:aws:ssm:eu-west-1:123456789012:parameter/arabybot/send-key"
      TABLE                 = "whatsapp-alarm-hours"
      MAX_MESSAGES_PER_HOUR = "10"
    })
    error_message = "The function gets the ARN of the key, never the key."
  }

  assert {
    condition     = aws_lambda_event_source_mapping.this.maximum_batching_window_in_seconds == 30 && aws_lambda_event_source_mapping.this.batch_size == 1000
    error_message = "Alarms are collected for 30 seconds."
  }

  assert {
    condition     = jsondecode(aws_sqs_queue.this.redrive_policy).maxReceiveCount == 4 && aws_sqs_queue.failed.message_retention_seconds == 1209600
    error_message = "After four tries a message waits for 14 days."
  }

  assert {
    condition     = aws_sqs_queue.this.visibility_timeout_seconds >= 6 * aws_lambda_function.this.timeout
    error_message = "The queue has to wait six times as long as the function may run."
  }

  assert {
    condition     = length(aws_cloudwatch_metric_alarm.failed) == 0 && keys(aws_sns_topic_subscription.this) == tolist(["this"])
    error_message = "Without failure_actions and extra_topics there is one subscription and no alarm."
  }

  assert {
    condition     = output.topic_arn == "arn:aws:sns:eu-west-1:123456789012:whatsapp-alarm"
    error_message = "The topic is not in the outputs."
  }
}

run "role_can_read_the_parameter_and_little_else" {
  assert {
    condition = { for statement in data.aws_iam_policy_document.function.statement : statement.sid => sort(statement.actions) } == {
      Log     = tolist(["logs:CreateLogStream", "logs:PutLogEvents"])
      Queue   = tolist(["sqs:DeleteMessage", "sqs:GetQueueAttributes", "sqs:ReceiveMessage"])
      Count   = tolist(["dynamodb:UpdateItem"])
      ReadKey = tolist(["ssm:GetParameter"])
    }
    error_message = jsonencode(data.aws_iam_policy_document.function.statement)
  }

  assert {
    condition     = !anytrue([for statement in data.aws_iam_policy_document.function.statement : contains(statement.resources, "*")])
    error_message = "No statement may reach every resource."
  }
}

run "secrets_manager_with_a_key_of_ones_own" {
  variables {
    key_arn     = "arn:aws:secretsmanager:eu-west-1:123456789012:secret:arabybot-AbCdEf"
    kms_key_arn = "arn:aws:kms:eu-west-1:123456789012:key/11111111-2222-3333-4444-555555555555"
  }

  assert {
    condition = { for statement in data.aws_iam_policy_document.function.statement : statement.sid => [sort(statement.actions), sort(statement.resources)] if contains(["ReadKey", "DecryptKey"], statement.sid) } == {
      ReadKey    = [tolist(["secretsmanager:GetSecretValue"]), tolist(["arn:aws:secretsmanager:eu-west-1:123456789012:secret:arabybot-AbCdEf"])]
      DecryptKey = [tolist(["kms:Decrypt"]), tolist(["arn:aws:kms:eu-west-1:123456789012:key/11111111-2222-3333-4444-555555555555"])]
    }
    error_message = jsonencode(data.aws_iam_policy_document.function.statement)
  }
}

run "all_settings" {
  variables {
    name                  = "on-call"
    language              = "ar"
    sender                = "201112223334"
    group_seconds         = 120
    max_messages_per_hour = 4
    extra_topics          = { billing = "arn:aws:sns:eu-west-1:123456789012:billing" }
    failure_actions       = ["arn:aws:sns:eu-west-1:123456789012:email"]
    tags                  = { team = "web" }
  }

  assert {
    condition     = keys(aws_sns_topic_subscription.this) == tolist(["billing", "this"]) && aws_sns_topic_subscription.this["billing"].topic_arn == "arn:aws:sns:eu-west-1:123456789012:billing"
    error_message = "The other topic is not connected."
  }

  assert {
    condition     = contains(flatten([for statement in data.aws_iam_policy_document.queue.statement : [for condition in statement.condition : condition.values]]), "arn:aws:sns:eu-west-1:123456789012:billing")
    error_message = "The queue refuses the other topic."
  }

  assert {
    condition     = aws_cloudwatch_metric_alarm.failed[0].dimensions.QueueName == "on-call-failed" && aws_cloudwatch_metric_alarm.failed[0].tags.team == "web"
    error_message = "There should be an alarm on the queue of failed messages."
  }

  assert {
    condition     = aws_lambda_function.this.environment[0].variables.SENDER == "201112223334" && aws_lambda_event_source_mapping.this.maximum_batching_window_in_seconds == 120
    error_message = "The settings did not reach the function."
  }
}

run "phone_with_plus" {
  command         = plan
  variables { phones = ["+201001234567"] }
  expect_failures = [var.phones]
}

run "phone_without_country_code" {
  command         = plan
  variables { phones = ["01001234567"] }
  expect_failures = [var.phones]
}

run "nobody" {
  command         = plan
  variables { phones = [] }
  expect_failures = [var.phones]
}

run "key_instead_of_its_arn" {
  command         = plan
  variables { key_arn = "abk_example" }
  expect_failures = [var.key_arn]
}

run "limit_of_zero" {
  command         = plan
  variables { max_messages_per_hour = 0 }
  expect_failures = [var.max_messages_per_hour]
}

run "no_grouping" {
  command         = plan
  variables { group_seconds = 0 }
  expect_failures = [var.group_seconds]
}
