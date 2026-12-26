"""Applies the example with the real AWS provider against Moto, a stand-in for AWS, and lets an alarm travel through it.

An alarm is published to the topic, taken from the queue, and handled by the function with the rights of its own role,
which Moto checks. ArabyBot is a stand-in too. Usage: python3 tests/end_to_end.py [tofu|terraform]
"""

import json
import os
import pathlib
import subprocess
import sys
import urllib.request

import boto3

ROOT = pathlib.Path(__file__).parents[1]
sys.path[:0] = [str(ROOT / "tests"), str(ROOT / "lambda")]
import index  # noqa: E402
from arabybot import KEY, ArabyBot  # noqa: E402
from test_function import alarm  # noqa: E402

MOTO = os.environ.get("MOTO", "http://127.0.0.1:5000")
CLI = sys.argv[1] if len(sys.argv) > 1 else "tofu"
EXAMPLE = ROOT / "examples" / "ec2-status"
SERVICES = "cloudwatch dynamodb events iam lambda logs sns sqs ssm sts".split()

os.environ.update(AWS_ENDPOINT_URL=MOTO, AWS_DEFAULT_REGION="eu-west-1", AWS_ACCESS_KEY_ID="test", AWS_SECRET_ACCESS_KEY="test")


def tofu(*arguments, codes=(0,)):
    done = subprocess.run([CLI, *arguments, "-no-color"], cwd=EXAMPLE, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    if done.returncode not in codes:
        sys.exit(f"{arguments[0]} ended with {done.returncode}:\n{done.stdout}")
    return done.stdout


def plain(values):
    """Read the JSON inside the attributes of a resource, so that spaces do not count."""
    return values and {name: index.as_object(value) or value for name, value in values.items()}


def check_rights_after(requests):
    """Tell Moto after how many requests it checks the policies of who asks."""
    urllib.request.urlopen(urllib.request.Request(MOTO + "/moto-api/reset-auth", requests, {"Content-Type": "text/plain"}, method="POST"))


def take(url):
    return [{"messageId": m["MessageId"], "body": m["Body"]}
            for m in boto3.client("sqs").receive_message(QueueUrl=url, MaxNumberOfMessages=10).get("Messages", [])]


ssm = boto3.client("ssm")
ssm.put_parameter(Name="/arabybot/send-key", Type="SecureString", Value=KEY, Overwrite=True)
key_arn = ssm.get_parameter(Name="/arabybot/send-key")["Parameter"]["ARN"]
instance = "i-0123456789abcdef0"
(EXAMPLE / "test.auto.tfvars.json").write_text(json.dumps({"phones": ["201001234567", "966501234567"], "key_arn": key_arn, "instance_id": instance}))

tofu("init", "-input=false")
tofu("apply", "-auto-approve", "-input=false")
print("ok: applied")
tofu("plan", "-input=false", "-out=test.tfplan")
for change in json.loads(tofu("show", "-json", "test.tfplan"))["resource_changes"]:
    before, after = plain(change["change"]["before"]), plain(change["change"]["after"])
    # What Moto gives back has other spaces in the JSON of the redrive policy, and what depends on that queue is unknown.
    wanted = {name: value for name, value in (after or {}).items() if (before or {}).get(name) != value}
    assert change["mode"] == "data" or not wanted, (change["address"], wanted)
print("ok: a second plan has no changes")
assert KEY not in (EXAMPLE / "terraform.tfstate").read_text(), "the send key is in the state"
print("ok: the send key is not in the state")

outputs = {name: output["value"] for name, output in json.loads(tofu("output", "-json")).items()}
boto3.client("sns").publish(TopicArn=outputs["topic_arn"], Subject="ALARM: web-1-status", Message=alarm("web-1-status"))
queue = boto3.client("sqs").get_queue_url(QueueName="whatsapp-alarm")["QueueUrl"]
records = take(queue)
assert len(records) == 1, records
print("ok: the alarm went from the topic to the queue")

function = boto3.client("lambda").get_function_configuration(FunctionName=outputs["function_name"])
bot = ArabyBot()
os.environ.update(function["Environment"]["Variables"], API=bot.url)
role = boto3.client("sts").assume_role(RoleArn=function["Role"], RoleSessionName="test")["Credentials"]
os.environ.update(AWS_ACCESS_KEY_ID=role["AccessKeyId"], AWS_SECRET_ACCESS_KEY=role["SecretAccessKey"], AWS_SESSION_TOKEN=role["SessionToken"])
boto3.setup_default_session()
# From here on Moto checks the policies of the role for every request.
check_rights_after(b"0")
try:
    boto3.client("sqs").list_queues()
    sys.exit("the role may list all queues")
except Exception as error:  # noqa: BLE001
    assert "AccessDenied" in str(error), error
    print("ok: the role may not list the queues of the account")

assert index.handler({"Records": records}, None) == {"sent": 2}
assert sorted(data["to"] for data in bot.sent.values()) == ["201001234567", "966501234567"]
print("ok: with the rights of its role the function read the key, counted and sent:", bot.asked[0]["variables"][0])

# The counter works against a real table, not only against a stub.
for n in range(2, 13):
    index.handler({"Records": [{"messageId": str(n), "body": json.dumps({"MessageId": f"m-{n}", "Subject": "Job", "Message": str(n)})}]}, None)
assert len(bot.sent) == 20, len(bot.sent)
assert "Limit of this hour" in bot.asked[-1]["variables"][1]
print("ok: twelve batches in an hour are ten messages for each phone")

check_rights_after(b"Infinity")
os.environ.update(AWS_ACCESS_KEY_ID="test", AWS_SECRET_ACCESS_KEY="test")
os.environ.pop("AWS_SESSION_TOKEN")
tofu("destroy", "-auto-approve", "-input=false")
for name in ("test.auto.tfvars.json", "test.tfplan"):
    (EXAMPLE / name).unlink()
print("ok: destroyed")
