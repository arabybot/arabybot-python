"""Tells people on WhatsApp what a batch of SNS messages says, with one approved template.

A batch comes from SQS and may hold one CloudWatch alarm or hundreds. It becomes one message for each phone. When a
message cannot be sent the function fails, SQS brings the batch back, and after the last try keeps it in another queue.
"""

import hashlib
import http.client
import json
import os
import re
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor

import boto3
from botocore.exceptions import BotoCoreError, ClientError

API = "https://app.arabybot.com/api/v1/messages/template"
TITLE, DETAILS = 120, 600  # the longest values of the two variables; WhatsApp allows 1024 for the whole text


class Refused(Exception):
    """ArabyBot said no, and a second try right away would end the same."""


class NotNow(Exception):
    """No answer, or one that asks to come back later."""


class NoRedirects(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *_args):
        return None  # the send key goes to ArabyBot and nowhere else


opener = urllib.request.build_opener(NoRedirects)


def handler(event, _context):
    """Entry point: one SQS batch in, one WhatsApp message for each phone out."""
    notes = {}
    for record in event["Records"]:
        note = read(record["body"])
        notes[note["id"]] = note  # SQS may deliver one message twice
    title, details = write(latest(notes.values()))
    batch = digest(*sorted(notes))

    number = count(batch)
    limit = int(os.environ["MAX_MESSAGES_PER_HOUR"])
    if number is None:
        print(f"Held back, the limit of {limit} messages in this hour is reached: {title}")
        return {"sent": 0}
    if number == limit:
        details = cut(details, DETAILS - 90) + " (Limit of this hour reached: further alarms are only in CloudWatch until the next hour)"

    key, phones = read_key(os.environ["KEY_ARN"]), os.environ["PHONES"].split(",")
    with ThreadPoolExecutor(len(phones)) as pool:
        results = list(pool.map(lambda phone: deliver(key, phone, title, details, batch), phones))
    failed = [result for result in results if result]
    if failed:
        # Those who have the message do not get it again: ArabyBot knows the reference of each.
        raise RuntimeError(f"{len(failed)} of {len(phones)} messages were not sent: {'; '.join(sorted(set(failed)))}")
    return {"sent": len(phones)}


def read(body):
    """Return what an SNS message says: an alarm of CloudWatch, or any other text."""
    envelope = as_object(body)
    text = envelope.get("Message", body)
    note = {
        "id": envelope.get("MessageId") or digest(body),
        "time": envelope.get("Timestamp", ""),
        "state": "",
        "name": one_line(envelope.get("Subject") or "Message from SNS"),
        "text": one_line(text),
    }
    alarm = as_object(text)
    if "AlarmName" in alarm and "NewStateValue" in alarm:
        reason = re.sub(r" \(minimum \d+ datapoints? for .*?\)", "", alarm.get("NewStateReason") or "")
        moment = re.sub(r"T(\d\d:\d\d).*", r" \1 UTC", alarm.get("StateChangeTime") or "")
        parts = (alarm.get("AlarmDescription"), reason, " ".join(filter(None, (alarm.get("Region"), moment))))
        note.update(
            time=alarm.get("StateChangeTime") or note["time"],
            state=alarm["NewStateValue"],
            name=one_line(alarm["AlarmName"]),
            text="; ".join(one_line(part).rstrip(".") for part in parts if part),
        )
    return note


def latest(notes):
    """Keep the last state of each alarm, alarms before recoveries."""
    last = {}
    for note in sorted(notes, key=lambda note: note["time"]):
        last[(note["name"], "") if note["state"] else (note["name"], note["id"])] = note
    return sorted(last.values(), key=lambda note: (note["state"] != "ALARM", note["name"]))


def write(notes):
    """Return the headline and the details."""
    names = [cut(f"{note['state']} {note['name']}".strip(), TITLE) for note in notes]
    if len(notes) == 1:
        return names[0], cut(notes[0]["text"] or "-", DETAILS)
    states = [note["state"] or "message" for note in notes]
    title = ", ".join(f"{states.count(state)} {state}" for state in dict.fromkeys(states))
    details = ""
    for place, name in enumerate(names):
        rest = f" and {len(names) - place} more"
        if len(details) + len(name) + 2 > DETAILS - len(rest):
            return cut(title, TITLE), details + rest
        details += ("; " if details else "") + name
    return cut(title, TITLE), details


def count(batch):
    """Return which message of this hour the batch is, or None when the hour has had its share."""
    now = int(time.time())
    try:
        answer = boto3.client("dynamodb").update_item(
            TableName=os.environ["TABLE"],
            Key={"hour": {"S": time.strftime("%Y-%m-%dT%H", time.gmtime(now))}},
            # A batch that comes back after a failure is in the set already, so it does not count twice.
            UpdateExpression="ADD batches :one SET expires = :expires",
            ConditionExpression="attribute_not_exists(batches) OR size(batches) < :limit OR contains(batches, :batch)",
            ExpressionAttributeValues={
                ":one": {"SS": [batch]},
                ":batch": {"S": batch},
                ":expires": {"N": str(now + 7200)},
                ":limit": {"N": os.environ["MAX_MESSAGES_PER_HOUR"]},
            },
            ReturnValues="UPDATED_NEW",
        )
        return len(answer["Attributes"]["batches"]["SS"])
    except (BotoCoreError, ClientError) as error:
        if getattr(error, "response", {}).get("Error", {}).get("Code") == "ConditionalCheckFailedException":
            return None
        print(f"The messages of this hour could not be counted, so this one is sent: {error}")
        return 0


def read_key(arn):
    """Read the send key from Secrets Manager or from the SSM parameter store."""
    if ":secretsmanager:" in arn:
        key = boto3.client("secretsmanager").get_secret_value(SecretId=arn)["SecretString"]
    else:
        key = boto3.client("ssm").get_parameter(Name=arn, WithDecryption=True)["Parameter"]["Value"]
    if not re.fullmatch(r"abk_\S+", key.strip()):
        raise RuntimeError(f"{arn} must hold one ArabyBot send key as plain text. It begins with abk_")
    return key.strip()


def deliver(key, phone, title, details, batch):
    """Send to one phone, with a second try after a hiccup. Return the reason when it fails."""
    data = {
        "to": phone,
        "template": os.environ["TEMPLATE"],
        "language": os.environ["LANGUAGE"],
        "variables": [title, details],
        "reference": "aws-" + digest(phone, batch)[:32],
    }
    if os.environ.get("SENDER"):
        data["from"] = os.environ["SENDER"]
    shown = f"{phone[:4]}...{phone[-3:]}"
    for last in (False, True):
        try:
            print(f"{shown}: {post(key, data)}: {title}")
            return None
        except NotNow as error:
            if last:
                print(f"{shown}: not sent: {error}")
                return str(error)
            time.sleep(2)
        except Refused as error:
            print(f"{shown}: not sent: {error}")
            return str(error)


def post(key, data):
    headers = {"Authorization": f"Bearer {key}", "Content-Type": "application/json", "User-Agent": "terraform-aws-whatsapp-alarm"}
    request = urllib.request.Request(os.environ.get("API", API), json.dumps(data).encode(), headers)
    try:
        with opener.open(request, timeout=10) as answer:
            # 202: WhatsApp did not confirm in time. The message may have arrived, so it must not go again.
            return "sent" if answer.status == 200 else "handed over, not confirmed yet"
    except urllib.error.HTTPError as error:
        answer = as_object(error.read().decode("utf-8", "replace"))
        reason = f"{answer['error_code']}: {answer.get('message_en', '')}" if "error_code" in answer else f"HTTP {error.code}"
        raise (NotNow if error.code == 429 or error.code >= 500 else Refused)(reason) from None
    except (OSError, http.client.HTTPException) as error:
        raise NotNow(f"no answer from ArabyBot ({getattr(error, 'reason', error)})") from None


def as_object(text):
    try:
        value = json.loads(text)
    except (TypeError, ValueError):
        return {}
    return value if isinstance(value, dict) else {}


def one_line(text):
    """WhatsApp refuses line breaks, tabs and long runs of spaces inside a variable."""
    return re.sub(r"\s+", " ", str(text)).strip()


def cut(text, longest):
    return text if len(text) <= longest else text[: longest - 1].rstrip() + "\u2026"


def digest(*parts):
    return hashlib.sha256("\0".join(parts).encode()).hexdigest()
