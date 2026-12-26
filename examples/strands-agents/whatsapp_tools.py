import hashlib
import json
import os
import re

from arabybot import ArabyBot
from strands import ToolContext, tool

whatsapp = ArabyBot(send_key=os.environ["ARABYBOT_SEND_KEY"]).whatsapp

# Who the agent may write to. In code, no chat message can change it.
ALLOWED = {"966501234567"}

SLOT = re.compile(r"\{\{\s*(\w+)\s*\}\}")


def clean_number(phone: str) -> str:
    """+966 50 123 4567 and 00966501234567 become 966501234567."""
    digits = "".join(str(int(c)) for c in phone if c.isdecimal())
    digits = digits.removeprefix("00")
    if not re.fullmatch(r"[1-9][0-9]{7,14}", digits):
        raise ValueError(f"{phone!r} needs its country code: 966501234567")
    return digits


def fill(body: str, values: list[str]) -> str:
    """The text as the customer will read it."""
    slots = list(dict.fromkeys(SLOT.findall(body)))
    if all(slot.isdigit() for slot in slots):
        slots.sort(key=int)
    if len(slots) != len(values):
        raise ValueError(
            f"The template needs {len(slots)} values, not {len(values)}: {body}"
        )
    filled = dict(zip(slots, values))
    return SLOT.sub(lambda match: filled[match[1]], body)


@tool
def whatsapp_templates() -> list[dict]:
    """List the approved WhatsApp templates: name, language and text.

    {{1}} and {{2}} in a text are the values to give, in that order.
    """
    return [
        {"name": t["name"], "language": t["language"], "body": t["body"]}
        for t in whatsapp.templates()["templates"]
        if t["status"] == "APPROVED"
    ]


@tool(context=True)
def send_whatsapp_template(
    to: str,
    template: str,
    language: str,
    values: list[str],
    tool_context: ToolContext,
) -> dict:
    """Send one approved WhatsApp template to a customer.

    Args:
        to: The phone number with its country code.
        template: The template's name, from whatsapp_templates.
        language: The template's language, such as ar or en.
        values: The values of {{1}}, {{2}} and so on, or an empty list.
    """
    number = clean_number(to)
    if number not in ALLOWED:
        raise ValueError(f"This agent may not write to {number}.")

    texts = {(t["name"], t["language"]): t["body"] for t in whatsapp_templates()}
    if (template, language) not in texts:
        raise ValueError(
            "No approved template has this name and language. "
            "Call whatsapp_templates and use one of those."
        )
    text = fill(texts[template, language], values)

    # One reference for this call and this text. ArabyBot never sends the
    # same reference twice, even when an answer is lost on the way.
    call = [tool_context.tool_use["toolUseId"], number, template, language, text]
    reference = "strands-" + hashlib.sha256(json.dumps(call).encode()).hexdigest()

    # The agent stops here until a person has read the finished message.
    answer = tool_context.interrupt(reference, reason={"to": number, "text": text})
    if str(answer).strip().lower() not in ("y", "yes"):
        return {"sent": False, "reason": "A person read the message and said no."}

    sent = whatsapp.send_template(
        to=number,
        template=template,
        language=language,
        variables=values or None,
        reference=reference,
    )
    return {"sent": True, "id": sent["id"], "status": sent["status"]}
