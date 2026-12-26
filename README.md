# CloudWatch alarms on WhatsApp

An OpenTofu and Terraform module for AWS that sends CloudWatch alarms, and anything else that is published to an SNS topic, to the phones of your team as WhatsApp messages.

> Server alert: **ALARM checkout-5xx**
> Details: **Look at the load balancer; Threshold Crossed: 1 out of the last 1 datapoints [12.0 (26/12/26 14:02:00)] was greater than the threshold (5.0); EU (Ireland) 2026-12-26 14:03 UTC**
> Sent by your monitoring system.

- **A storm is one message.** Alarms that arrive within 30 seconds go out together: `400 ALARM`, the first names, and how many more there are. Nobody gets more than 10 messages in an hour. Both numbers are yours to set.
- **The send key never enters the state.** The module knows only where the key is kept, and the function reads it there.
- **A message that cannot be sent is not lost.** The queue tries again, then keeps the alarm for 14 days, and a second alarm can say so by email.
- **A role that can do five things:** write its log, read its queue, count, read that one key and, if you use your own KMS key, decrypt with it.

```
alarms -> SNS topic -> SQS queue -> Lambda function -> ArabyBot -> WhatsApp
                           |              |
                    failed queue    DynamoDB table (messages of the hour)
```

Messages go out from your own business number over the official WhatsApp Business API, through [ArabyBot](https://arabybot.com/?lang=en). You need an ArabyBot account with a connected number and a send key, which begins with `abk_`.

## Before the first run

**1. A template.** WhatsApp delivers a business message at any hour only when it uses a template that Meta approved. Make one in ArabyBot under WhatsApp templates, in the *utility* category, with two variables:

> Server alert: {{1}}
> Details: {{2}}
> Sent by your monitoring system.

**2. The key**, in the parameter store or in Secrets Manager, as plain text. Put it in a file first, so that it does not stay in the history of your shell:

```console
$ aws ssm put-parameter --name /arabybot/send-key --type SecureString --value file://send-key.txt
$ aws ssm get-parameter --name /arabybot/send-key --query Parameter.ARN --output text
arn:aws:ssm:eu-west-1:123456789012:parameter/arabybot/send-key
```

Do this by hand and not with an `aws_ssm_parameter` resource: OpenTofu and Terraform write the values of such resources into the state, where everybody who can read the state can read them.

## Use

```hcl
module "whatsapp_alarm" {
  source  = "arabybot/whatsapp-alarm/aws"
  version = "~> 1.0"

  phones   = ["201001234567", "966501234567"]
  template = "server_alert"
  key_arn  = "arn:aws:ssm:eu-west-1:123456789012:parameter/arabybot/send-key"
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
  ok_actions    = [module.whatsapp_alarm.topic_arn] # tells about the recovery too
}
```

Without a registry, use `source = "github.com/arabybot/terraform-aws-whatsapp-alarm?ref=v1.0.0"`. [The example](examples/ec2-status) adds the email that says when WhatsApp cannot be reached.

The alarm's description is the first thing in the message, so write there what the person who wakes up has to do.

Try it without waiting for an incident:

```console
$ aws sns publish --topic-arn "$(tofu output -raw topic_arn)" --subject "Test" --message "Hello from SNS"
```

### Topics you already have

```hcl
  extra_topics = {
    billing = "arn:aws:sns:eu-west-1:123456789012:billing"
  }
```

A message that is not an alarm of CloudWatch becomes its subject and its text.

## Inputs

| Name | Default | What it is |
| --- | --- | --- |
| `phones` | | Who gets the messages: 1 to 20 phones with their country codes, digits only. Each person must have agreed to receive them |
| `template` | | Name of the approved template, with two variables |
| `key_arn` | | ARN of the SSM parameter or the secret that holds the send key |
| `language` | `"en"` | Language of the template |
| `sender` | `null` | The number to send from, when the account has more than one |
| `group_seconds` | `30` | How long alarms are collected before one message tells about them, 1 to 300 |
| `max_messages_per_hour` | `10` | The most messages one person gets in a clock hour, 1 to 100 |
| `extra_topics` | `{}` | ARNs of SNS topics you already have in the same region |
| `failure_actions` | `[]` | ARNs that CloudWatch notifies when messages could not be sent |
| `kms_key_arn` | `null` | Your own KMS key, when it encrypts the parameter or the secret |
| `topic_kms_key_id` | `null` | KMS key for the topic. CloudWatch needs a customer managed key whose policy allows it |
| `log_retention_days` | `30` | How long the log is kept |
| `name` | `"whatsapp-alarm"` | Name of every resource. A second copy in the same account needs another one |
| `tags` | `{}` | Tags for every resource |

## Outputs

| Name | What it is |
| --- | --- |
| `topic_arn` | The topic, for `alarm_actions` and `ok_actions` |
| `failed_queue_url` | The queue with what could not be sent |
| `function_name` | The Lambda function |
| `log_group_name` | The log that says what was sent, held back or refused. Phones are shortened there |

## Good to know

- **When the limit of the hour is reached**, the last message says so. Later alarms of that hour, recoveries too, are written to the log and not sent. If the counter itself does not work, alarms are sent.
- **An alarm that fires and recovers within `group_seconds`** arrives as its last state only.
- **A second try reaches nobody twice.** The function tries again after two seconds, and the queue brings the alarms back three more times, three minutes apart. ArabyBot recognises a message it already has. The exception is a retry that the queue mixes with new alarms: that is a new message.
- **What failed for good** waits in the queue `<name>-failed`. After you fixed the reason, *Start DLQ redrive* in the SQS console sends it.
- **A new send key** needs no deployment, because the function reads the key at every run.
- **Costs:** every service here bills by use, and Lambda asks the queue for messages also when there are none. WhatsApp charges for template messages.
- **An important alarm deserves a second way.** Add an email or a phone call to the same alarm. WhatsApp, like every messenger, has outages too.

## Requirements

OpenTofu or Terraform 1.9 or newer, version 5.80 or newer or version 6 of the AWS provider, and the `archive` provider. The function runs on Python 3.13 without dependencies. Its source is [one file](lambda/index.py).

## Tests

What is tested, on every push:

- The function alone: 18 tests with a stand-in for ArabyBot and boto3's own stubs, which check each request against the shape of the AWS API.
- The module: `tofu test` and `terraform test` with a mocked provider, wrong input included.
- Both together: `tests/end_to_end.py` applies the example with the real AWS provider to [Moto](https://github.com/getmoto/moto), a stand-in for AWS. It looks for the key in the state, publishes alarms to the topic, takes them from the queue, runs the function on them, and compares every request it makes to AWS with the policy of its role.

What is not tested: the module was not applied to a real AWS account. Four things therefore rest on the documentation of AWS and not on a test: that CloudWatch publishes to the topic, that Lambda collects the messages for `group_seconds`, that the failed ones come back three minutes later, and that IAM reads the policies the way we do. Publish the test message above before you rely on it, and [open an issue](https://github.com/arabybot/terraform-aws-whatsapp-alarm/issues) if something differs.

Made by [ArabyBot](https://arabybot.com/developers?lang=en), WhatsApp for business teams. MIT licence. Not affiliated with Amazon Web Services or with WhatsApp.
