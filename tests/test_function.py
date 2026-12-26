"""python3 -m unittest discover tests. Needs boto3: its stubs check every request against the real shape of the AWS API."""

import contextlib
import io
import json
import os
import pathlib
import sys
import unittest
from unittest import mock

import boto3
from botocore.stub import ANY, Stubber

sys.path[:0] = [str(pathlib.Path(__file__).parent), str(pathlib.Path(__file__).parents[1] / "lambda")]
import index  # noqa: E402
from arabybot import KEY, ArabyBot  # noqa: E402

SSM = "arn:aws:ssm:eu-west-1:123456789012:parameter/arabybot/send-key"
SECRET = "arn:aws:secretsmanager:eu-west-1:123456789012:secret:arabybot-AbCdEf"
REASON = "Threshold Crossed: 1 out of the last 1 datapoints [12.0 (26/12/26 14:02:00)] was greater than the threshold (5.0) (minimum 1 datapoint for OK -> ALARM transition)."


def alarm(name, state="ALARM", minute=3, **more):
    return json.dumps({"AlarmName": name, "AlarmDescription": None, "NewStateValue": state, "NewStateReason": REASON,
                       "StateChangeTime": f"2026-12-26T14:{minute:02}:07.123+0000", "Region": "EU (Ireland)", **more})


def record(message, number=1, subject=None):
    return {"messageId": f"sqs-{number}", "body": json.dumps({"Type": "Notification", "MessageId": f"sns-{number}", "Subject": subject,
                                                              "Message": message, "Timestamp": "2026-12-26T14:03:08.000Z"})}


class FunctionTest(unittest.TestCase):
    def setUp(self):
        self.bot = ArabyBot()
        self.addCleanup(self.bot.close)
        environment = {"PHONES": "201001234567", "TEMPLATE": "server_alert", "LANGUAGE": "en", "SENDER": "", "KEY_ARN": SSM,
                       "TABLE": "hours", "MAX_MESSAGES_PER_HOUR": "10", "API": self.bot.url, "AWS_DEFAULT_REGION": "eu-west-1",
                       "AWS_ACCESS_KEY_ID": "x", "AWS_SECRET_ACCESS_KEY": "x"}
        for patch in (mock.patch.dict(os.environ, environment), mock.patch.object(index.time, "sleep")):
            patch.start()
            self.addCleanup(patch.stop)
        self.clients = {name: boto3.client(name) for name in ("dynamodb", "ssm", "secretsmanager")}
        self.stubs = {name: Stubber(client) for name, client in self.clients.items()}
        for stub in self.stubs.values():
            stub.activate()
        patch = mock.patch.object(index.boto3, "client", self.clients.__getitem__)
        patch.start()
        self.addCleanup(patch.stop)

    def run_batch(self, *records, count=1, key=KEY):
        if count == "full":
            self.stubs["dynamodb"].add_client_error("update_item", "ConditionalCheckFailedException")
        elif count == "down":
            self.stubs["dynamodb"].add_client_error("update_item", "ProvisionedThroughputExceededException")
        else:
            self.stubs["dynamodb"].add_response("update_item", {"Attributes": {"batches": {"SS": [str(n) for n in range(count)]}}},
                                                {"TableName": "hours", "Key": {"hour": {"S": ANY}}, "UpdateExpression": ANY,
                                                 "ConditionExpression": ANY, "ExpressionAttributeValues": ANY, "ReturnValues": "UPDATED_NEW"})
        if count != "full":
            if os.environ["KEY_ARN"] == SSM:
                self.stubs["ssm"].add_response("get_parameter", {"Parameter": {"Value": key}}, {"Name": SSM, "WithDecryption": True})
            else:
                self.stubs["secretsmanager"].add_response("get_secret_value", {"SecretString": key}, {"SecretId": SECRET})
        self.log = io.StringIO()
        with contextlib.redirect_stdout(self.log):
            return index.handler({"Records": list(records)}, None)

    def variables(self):
        return self.bot.asked[-1]["variables"]

    def test_one_alarm(self):
        self.assertEqual({"sent": 1}, self.run_batch(record(alarm("checkout-5xx", AlarmDescription="Look at the\n load balancer."))))
        self.assertEqual([{
            "to": "201001234567", "template": "server_alert", "language": "en", "reference": mock.ANY,
            "variables": ["ALARM checkout-5xx",
                          "Look at the load balancer; Threshold Crossed: 1 out of the last 1 datapoints [12.0 (26/12/26 14:02:00)] was "
                          "greater than the threshold (5.0); EU (Ireland) 2026-12-26 14:03 UTC"],
        }], self.bot.asked)
        self.assertIn("2010...567: sent: ALARM checkout-5xx", self.log.getvalue())
        self.assertNotIn("201001234567", self.log.getvalue())
        self.assertNotIn(KEY, self.log.getvalue())

    def test_a_storm_is_one_message(self):
        self.run_batch(*(record(alarm(f"service-{n:03}-errors"), n) for n in range(400)))
        self.assertEqual(1, len(self.bot.asked))
        title, details = self.variables()
        self.assertEqual("400 ALARM", title)
        self.assertTrue(details.startswith("ALARM service-000-errors; ALARM service-001-errors; "))
        named = details.count("ALARM")
        self.assertTrue(details.endswith(f" and {400 - named} more"))
        self.assertLessEqual(len(details), 600)

    def test_last_state_counts(self):
        self.run_batch(record(alarm("db-cpu", "OK", 5), 1), record(alarm("db-cpu", "ALARM", 3), 2), record(alarm("queue-age"), 3))
        self.assertEqual(["1 ALARM, 1 OK", "ALARM queue-age; OK db-cpu"], self.variables())

    def test_one_very_long_name_among_others(self):
        self.run_batch(record(alarm("x" * 700), 1), record(alarm("y"), 2))
        self.assertEqual("ALARM " + "x" * 113 + "\u2026; ALARM y", self.variables()[1])

    def test_other_messages(self):
        self.run_batch(record("Your budget\tis at 80 %.\n\nSee the console.", subject="AWS Budgets"))
        self.assertEqual(["AWS Budgets", "Your budget is at 80 %. See the console."], self.variables())
        self.run_batch(record('{"source": "aws.ec2"}'))
        self.assertEqual(["Message from SNS", '{"source": "aws.ec2"}'], self.variables())
        self.run_batch({"messageId": "1", "body": "raw text, not from SNS"})
        self.assertEqual(["Message from SNS", "raw text, not from SNS"], self.variables())

    def test_long_reason_is_cut(self):
        self.run_batch(record(alarm("web", NewStateReason="r" * 3000)))
        self.assertEqual(600, len(self.variables()[1]))

    def test_same_delivery_twice_in_a_batch(self):
        self.run_batch(record("Hello", 7, "Backup"), record("Hello", 7, "Backup"))
        self.assertEqual(["Backup", "Hello"], self.variables())

    def test_every_phone_and_the_sender(self):
        os.environ.update(PHONES="201001234567,966501234567", SENDER="201112223334", LANGUAGE="ar")
        self.assertEqual({"sent": 2}, self.run_batch(record(alarm("web"))))
        self.assertEqual({"201001234567", "966501234567"}, {data["to"] for data in self.bot.asked})
        self.assertEqual({"201112223334"}, {data["from"] for data in self.bot.asked})
        self.assertEqual(2, len(self.bot.sent))

    def test_one_phone_fails_and_the_others_get_no_second_message(self):
        os.environ["PHONES"] = "201001234567,966501234567"
        refused = {"success": False, "error_code": "INVALID_RECIPIENT", "message_en": "This phone is not on WhatsApp."}
        self.bot.answers = [(422, refused)]
        with self.assertRaisesRegex(RuntimeError, "1 of 2 messages were not sent: INVALID_RECIPIENT: This phone is not on WhatsApp"):
            self.run_batch(record(alarm("web")))
        self.assertEqual({"sent": 2}, self.run_batch(record(alarm("web"))))
        self.assertEqual(4, len(self.bot.asked))
        self.assertEqual(2, len(self.bot.sent))

    def test_a_hiccup_gets_a_second_try(self):
        self.bot.answers = [(503, b"<html>busy</html>")]
        self.assertEqual({"sent": 1}, self.run_batch(record(alarm("web"))))
        self.assertEqual(2, len(self.bot.asked))

    def test_failures_bring_the_batch_back(self):
        for answers, reason in (([(503, b"")] * 2, "HTTP 503"), ([(429, {"error_code": "RATE_LIMITED", "message_en": "Later."})] * 2, "RATE_LIMITED: Later."),
                                ([(302, b"")], "HTTP 302"), ([(404, {"error_code": "TEMPLATE_NOT_FOUND"})], "TEMPLATE_NOT_FOUND")):
            with self.subTest(reason):
                self.bot.answers = answers
                with self.assertRaisesRegex(RuntimeError, reason):
                    self.run_batch(record(alarm("web")))

    def test_nobody_answers(self):
        os.environ["API"] = "http://127.0.0.1:9/"
        with self.assertRaisesRegex(RuntimeError, "no answer from ArabyBot"):
            self.run_batch(record(alarm("web")))

    def test_an_unconfirmed_message_does_not_go_again(self):
        self.bot.answers = [(202, {"success": True, "id": 1, "status": "queued"})]
        self.assertEqual({"sent": 1}, self.run_batch(record(alarm("web"))))
        self.assertIn("not confirmed yet", self.log.getvalue())

    def test_the_last_message_of_the_hour_says_so(self):
        self.run_batch(record(alarm("web", NewStateReason="r" * 3000)), count=10)
        self.assertTrue(self.variables()[1].endswith("(Limit of this hour reached: further alarms are only in CloudWatch until the next hour)"))
        self.assertLessEqual(len(self.variables()[1]), 620)

    def test_above_the_limit_nothing_is_sent(self):
        self.assertEqual({"sent": 0}, self.run_batch(record(alarm("web")), count="full"))
        self.assertEqual([], self.bot.asked)
        self.assertIn("Held back, the limit of 10 messages in this hour is reached: ALARM web", self.log.getvalue())

    def test_a_broken_counter_does_not_stop_an_alarm(self):
        self.assertEqual({"sent": 1}, self.run_batch(record(alarm("web")), count="down"))

    def test_the_key_from_secrets_manager(self):
        os.environ["KEY_ARN"] = SECRET
        self.assertEqual({"sent": 1}, self.run_batch(record(alarm("web")), key=KEY + "\n"))

    def test_a_secret_that_is_not_a_key_is_not_printed(self):
        with self.assertRaises(RuntimeError) as caught:
            self.run_batch(record(alarm("web")), key='{"key": "abk_test"}')
        self.assertNotIn("abk_test", str(caught.exception))


if __name__ == "__main__":
    unittest.main()
