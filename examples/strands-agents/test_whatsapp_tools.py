"""Runs the example in a real Strands agent loop, with a scripted model and a stand-in for ArabyBot's API.

    pip install "strands-agents>=1.20,<2" arabybot pytest
    pytest

No model key, no ArabyBot account and no message is needed.
"""
import json
import os
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import pytest

os.environ.setdefault("ARABYBOT_SEND_KEY", "abk_test")

import agent as example
import whatsapp_tools as tools
from arabybot import ArabyBot
from strands import Agent
from strands.models import Model

SHIPPED = {"name": "order_shipped", "language": "en", "category": "UTILITY", "status": "APPROVED",
           "body": "Hello {{1}}, your order {{2}} is on its way.", "example": {}}
SHIPPED_AR = {**SHIPPED, "language": "ar", "body": "أهلًا {{1}}، طلبك {{2}} في الطريق."}
DRAFT = {**SHIPPED, "name": "new_offer", "status": "PENDING", "body": "Hello"}


class Api:
    """The two addresses of the send API that the example calls, as https://arabybot.com/openapi-send.json describes them."""

    def __init__(self):
        self.templates = [SHIPPED, SHIPPED_AR, DRAFT]
        self.sends, self.messages, self.failures = [], {}, []
        api = self

        class Handler(BaseHTTPRequestHandler):
            def answer(self, status, body):
                raw = json.dumps(body, ensure_ascii=False).encode()
                self.send_response(status)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(raw)))
                self.end_headers()
                self.wfile.write(raw)

            def allowed(self):
                if self.headers.get("Authorization") == "Bearer abk_test":
                    return True
                self.answer(401, {"success": False, "error_code": "INVALID_KEY", "message_en": "The key is wrong or was revoked."})

            def do_GET(self):
                if self.allowed():
                    assert self.path == "/api/v1/templates"
                    self.answer(200, {"success": True, "templates": api.templates})

            def do_POST(self):
                body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
                if not self.allowed():
                    return
                assert self.path == "/api/v1/messages/template"
                api.sends.append(body)
                known = body["reference"] in api.messages
                message = api.messages.setdefault(body["reference"], 9000 + len(api.messages))
                if api.failures:
                    status, failure = api.failures.pop(0)
                    if status != 503:
                        del api.messages[body["reference"]]
                    return self.answer(status, failure)
                self.answer(200, {"success": True, "id": message, "status": "accepted", "to": body["to"], **({"duplicate": True} if known else {})})

            def log_message(self, *_):
                pass

        self.server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.url = f"http://127.0.0.1:{self.server.server_port}"
        threading.Thread(target=self.server.serve_forever, daemon=True).start()


class ScriptedModel(Model):
    """Plays the model's part from a list: a dict is a tool call, a text ends the turn."""

    def __init__(self, *turns):
        self.turns, self.seen, self.offered = list(turns), [], []

    def update_config(self, **_):
        pass

    def get_config(self):
        return {}

    def structured_output(self, *_, **__):
        raise NotImplementedError

    async def stream(self, messages, tool_specs=None, system_prompt=None, **_):
        self.seen.append(json.loads(json.dumps(messages, default=str)))
        self.offered = [spec["name"] for spec in tool_specs or []]
        turn = self.turns.pop(0)
        yield {"messageStart": {"role": "assistant"}}
        if isinstance(turn, str):
            yield {"contentBlockStart": {"start": {}}}
            yield {"contentBlockDelta": {"delta": {"text": turn}}}
        else:
            name, arguments = next(iter(turn.items()))
            yield {"contentBlockStart": {"start": {"toolUse": {"name": name, "toolUseId": f"call_{len(self.seen)}"}}}}
            yield {"contentBlockDelta": {"delta": {"toolUse": {"input": json.dumps(arguments)}}}}
        yield {"contentBlockStop": {}}
        yield {"messageStop": {"stopReason": "end_turn" if isinstance(turn, str) else "tool_use"}}

    def told(self):
        """What the last tool call gave back to the model."""
        return self.seen[-1][-1]["content"][0]["toolResult"]


def sending(**changes):
    return {"send_whatsapp_template": {"to": "+966 50 123 4567", "template": "order_shipped", "language": "en", "values": ["Sara", "1042"], **changes}}


@pytest.fixture
def api(monkeypatch):
    api = Api()
    monkeypatch.setattr(tools, "whatsapp", ArabyBot(send_key="abk_test", base_url=api.url, sleep=lambda _: None).whatsapp)
    yield api
    api.server.shutdown()


@pytest.fixture
def run(monkeypatch):
    """The example's own agent and loop, with the scripted model and a typed answer in place of the keyboard."""
    def start(*turns, answers=()):
        model, typed = ScriptedModel(*turns), list(answers)
        monkeypatch.setattr(example, "agent", Agent(model=model, tools=[tools.whatsapp_templates, tools.send_whatsapp_template], callback_handler=None))
        monkeypatch.setattr("builtins.input", lambda _: typed.pop(0))
        result = example.ask("Tell Sara, +966 50 123 4567, that her order 1042 has left.")
        assert not typed, "every answer was asked for"
        return model, result
    return start


def test_the_agent_reads_the_templates_asks_a_person_and_sends_once(api, run, capsys):
    model, result = run({"whatsapp_templates": {}}, sending(), "Sara knows.", answers=["y"])
    assert model.offered == ["whatsapp_templates", "send_whatsapp_template"]
    listed = model.seen[1][-1]["content"][0]["toolResult"]["content"][0]["text"]
    assert "order_shipped" in listed and "new_offer" not in listed, "only approved templates are listed"
    assert "To 966501234567:\nHello Sara, your order 1042 is on its way." in capsys.readouterr().out
    assert len(api.sends) == 1
    sent = api.sends[0]
    assert len(sent.pop("reference")) == 72
    assert sent == {"to": "966501234567", "template": "order_shipped", "language": "en", "variables": ["Sara", "1042"]}
    assert model.told()["status"] == "success" and "9000" in model.told()["content"][0]["text"]
    assert result.stop_reason == "end_turn" and str(result).strip() == "Sara knows."


def test_nothing_leaves_before_the_answer(api):
    agent = Agent(model=ScriptedModel(sending(), "Done."), tools=[tools.whatsapp_templates, tools.send_whatsapp_template], callback_handler=None)
    result = agent("Tell Sara")
    assert result.stop_reason == "interrupt" and api.sends == []
    assert result.interrupts[0].reason == {"to": "966501234567", "text": "Hello Sara, your order 1042 is on its way."}


@pytest.mark.parametrize("answer", ["n", "", "not yet", "yes please"])
def test_only_a_plain_yes_sends(api, run, answer):
    model, _ = run(sending(), "I did not send it.", answers=[answer])
    assert api.sends == [] and "said no" in model.told()["content"][0]["text"]


def test_a_number_outside_the_list_is_refused_without_a_question(api, run):
    model, _ = run(sending(to="+20 100 123 4567"), "I may not write there.")
    assert model.told()["status"] == "error" and "may not write to 201001234567" in model.told()["content"][0]["text"]
    assert api.sends == []


def test_the_model_can_correct_itself(api, run):
    model, _ = run(sending(template="order_left"), sending(template="new_offer", values=[]), sending(values=["Sara"]), sending(), "Sent.", answers=["Y"])
    told = [turn[-1]["content"][0]["toolResult"] for turn in model.seen[1:]]
    assert [t["status"] for t in told] == ["error", "error", "error", "success"]
    assert "Call whatsapp_templates" in told[0]["content"][0]["text"] and "Call whatsapp_templates" in told[1]["content"][0]["text"]
    assert "needs 2 values, not 1: Hello {{1}}" in told[2]["content"][0]["text"]
    assert len(api.sends) == 1


def test_arabybots_refusal_reaches_the_model_in_words(api, run):
    api.failures = [(402, {"success": False, "error_code": "MONTHLY_LIMIT", "message_en": "The account reached its plan's monthly sending limit."})]
    model, _ = run(sending(), "The limit is reached.", answers=["y"])
    assert model.told()["status"] == "error" and "monthly sending limit" in model.told()["content"][0]["text"]


def test_a_lost_answer_does_not_send_twice(api, run):
    api.failures = [(503, {"success": False, "error_code": "TRY_AGAIN", "message_en": "Try again."})]
    model, _ = run(sending(), "Sent.", answers=["y"])
    assert len(api.sends) == 2 and api.sends[0]["reference"] == api.sends[1]["reference"]
    assert len(api.messages) == 1 and model.told()["status"] == "success"


def test_a_yes_does_not_cover_another_text(api):
    model = ScriptedModel(sending(), "Sent.")
    agent = Agent(model=model, tools=[tools.whatsapp_templates, tools.send_whatsapp_template], callback_handler=None)
    first = agent("Tell Sara")
    api.templates = [{**SHIPPED, "body": "Hello {{1}}, your order {{2}} is late."}]
    second = agent([{"interruptResponse": {"interruptId": first.interrupts[0].id, "response": "y"}}])
    assert second.stop_reason == "interrupt" and api.sends == []
    assert [i.reason["text"] for i in second.interrupts][-1] == "Hello Sara, your order 1042 is late."


def test_the_tool_called_without_the_agent_sends_nothing(api):
    agent = Agent(model=ScriptedModel(), tools=[tools.send_whatsapp_template], callback_handler=None)
    with pytest.raises(RuntimeError, match="direct tool call"):
        agent.tool.send_whatsapp_template(**sending()["send_whatsapp_template"])
    assert api.sends == []


@pytest.mark.parametrize("typed", ["966501234567", "+966 50 123 4567", "00966-50-123-4567", "(966) 501234567", "٩٦٦٥٠١٢٣٤٥٦٧"])
def test_numbers_as_people_type_them(typed):
    assert tools.clean_number(typed) == "966501234567"


@pytest.mark.parametrize("typed", ["0501234567", "12345", "", "Sara", "9665012345678901"])
def test_numbers_without_a_country_code_are_refused(typed):
    with pytest.raises(ValueError, match="country code"):
        tools.clean_number(typed)


def test_the_preview_puts_each_value_in_its_place():
    assert tools.fill("{{2}} for {{1}}, {{1}}!", ["Sara", "1042"]) == "1042 for Sara, Sara!"
    assert tools.fill("Hi {{ name }}, {{order}}", ["Sara", "{{name}}"]) == "Hi Sara, {{name}}"
    assert tools.fill("No values", []) == "No values"
