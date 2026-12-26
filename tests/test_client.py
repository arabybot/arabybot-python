import hashlib
import hmac
import json
import os
import unittest

from arabybot import ArabyBot, ArabyBotError, TransportError, __version__


class FakeHttp:
    """Answers from a queue and keeps every request it was given."""

    def __init__(self):
        self.requests = []
        self.queue = []

    def reply(self, status, body=None, headers=None):
        raw = json.dumps(body).encode() if isinstance(body, (dict, list)) else (body or "").encode()
        self.queue.append((status, headers or {}, raw))
        return self

    def fail(self, timed_out=False):
        self.queue.append(TransportError("timed out" if timed_out else "could not resolve host", timed_out))
        return self

    def __call__(self, method, url, headers, body, timeout):
        self.requests.append({"method": method, "url": url, "headers": headers, "body": body, "timeout": timeout})
        if not self.queue:
            raise AssertionError("no answer queued for " + method + " " + url)
        nxt = self.queue.pop(0)
        if isinstance(nxt, Exception):
            raise nxt
        return nxt

    @property
    def last(self):
        return self.requests[-1]

    def last_json(self):
        return json.loads(self.last["body"].decode("utf-8"))


class ClientTest(unittest.TestCase):
    def setUp(self):
        self.http = FakeHttp()
        self.slept = []
        for name in ("ARABYBOT_SEND_KEY", "ARABYBOT_STORE_KEY", "ARABYBOT_OTP_PUBLIC_KEY", "ARABYBOT_OTP_SECRET"):
            os.environ.pop(name, None)

    def client(self, **options):
        base = dict(send_key="abk_test", store_key="abst_test", otp_public_key="ab_otp_test", otp_secret="sk_otp_test",
                    http=self.http, sleep=self.slept.append)
        base.update(options)
        return ArabyBot(**base)

    def test_send_template_carries_the_key_and_the_body(self):
        self.http.reply(202, {"success": True, "id": 9183, "status": "accepted"})
        res = self.client().whatsapp.send_template(to="966501234567", template="order_shipped", language="ar",
                                                   variables=["سارة", "1042"], reference="order-1042-shipped")
        self.assertEqual(9183, res["id"])
        req = self.http.last
        self.assertEqual("POST", req["method"])
        self.assertEqual("https://app.arabybot.com/api/v1/messages/template", req["url"])
        self.assertEqual("Bearer abk_test", req["headers"]["Authorization"])
        self.assertEqual("application/json", req["headers"]["Content-Type"])
        self.assertTrue(req["headers"]["User-Agent"].startswith("arabybot-python/" + __version__))
        self.assertEqual(["سارة", "1042"], self.http.last_json()["variables"])
        self.assertIn("سارة".encode("utf-8"), req["body"], "Arabic is sent as is, not escaped")
        self.assertNotIn("header", self.http.last_json(), "arguments not given are not sent")

    def test_keys_fall_back_to_environment_variables(self):
        os.environ["ARABYBOT_SEND_KEY"] = "abk_from_env"
        try:
            self.http.reply(200, {"success": True})
            ArabyBot(http=self.http).whatsapp.me()
            self.assertEqual("Bearer abk_from_env", self.http.last["headers"]["Authorization"])
        finally:
            os.environ.pop("ARABYBOT_SEND_KEY", None)

    def test_a_missing_key_raises_before_anything_is_sent(self):
        with self.assertRaises(ArabyBotError) as ctx:
            ArabyBot(http=self.http).store.orders()
        self.assertEqual("NO_KEY", ctx.exception.code)
        self.assertEqual([], self.http.requests)

    def test_required_parameters_are_checked(self):
        with self.assertRaises(ArabyBotError) as ctx:
            self.client().whatsapp.send_template(to="966501234567", template=" ")
        self.assertEqual("MISSING_PARAMETER", ctx.exception.code)
        self.assertEqual("template is required.", ctx.exception.message)

    def test_an_error_answer_becomes_an_exception(self):
        self.http.reply(409, {"success": False, "error_code": "TEMPLATE_NOT_APPROVED", "message": "Not approved yet."})
        with self.assertRaises(ArabyBotError) as ctx:
            self.client().whatsapp.send_template(to="966501234567", template="welcome")
        e = ctx.exception
        self.assertEqual((409, "TEMPLATE_NOT_APPROVED", "Not approved yet."), (e.status, e.code, e.message))
        self.assertEqual("TEMPLATE_NOT_APPROVED", e.body["error_code"])
        self.assertEqual(1, len(self.http.requests), "a refused send is never repeated")

    def test_success_false_on_a_200_is_still_an_error(self):
        self.http.reply(200, {"success": False, "error": "invalid_code", "message": "Wrong code.", "attempts_remaining": 2})
        with self.assertRaises(ArabyBotError) as ctx:
            self.client().otp.verify("req_1", "000000")
        self.assertEqual("invalid_code", ctx.exception.code)
        self.assertEqual(2, ctx.exception.attempts_remaining)

    def test_an_answer_that_is_not_json_is_a_bad_response(self):
        self.http.reply(500, "<html>oops</html>")
        with self.assertRaises(ArabyBotError) as ctx:
            self.client().whatsapp.send_text(to="201001234567", text="Hi")
        self.assertEqual(("BAD_RESPONSE", 500), (ctx.exception.code, ctx.exception.status))

    def test_a_429_with_a_short_wait_is_tried_again(self):
        self.http.reply(429, {"success": False, "error_code": "RATE_LIMITED", "retry_after": 2})
        self.http.reply(202, {"success": True, "id": 1})
        self.assertEqual(1, self.client().whatsapp.send_template(to="966501234567", template="welcome")["id"])
        self.assertEqual([2.0], self.slept)

    def test_a_429_with_a_long_wait_is_returned_at_once(self):
        self.http.reply(429, {"success": False, "error_code": "MONTHLY_LIMIT"}, {"Retry-After": "3600"})
        with self.assertRaises(ArabyBotError) as ctx:
            self.client().whatsapp.send_template(to="966501234567", template="welcome")
        self.assertEqual(("MONTHLY_LIMIT", 3600), (ctx.exception.code, ctx.exception.retry_after))
        self.assertEqual([], self.slept)

    def test_a_code_limit_is_never_retried(self):
        self.http.reply(429, {"success": False, "error": "cooldown", "retry_after": 30})
        with self.assertRaises(ArabyBotError) as ctx:
            self.client().otp.send(phone="966501234567")
        self.assertEqual(("cooldown", 30), (ctx.exception.code, ctx.exception.retry_after))
        self.assertEqual(1, len(self.http.requests))

    def test_reads_are_tried_again_after_a_503(self):
        self.http.reply(503, {"success": False}).reply(200, {"success": True, "name": "Shop"})
        self.assertEqual("Shop", self.client().store.info()["name"])
        self.assertEqual(2, len(self.http.requests))

    def test_a_send_without_a_reference_is_not_repeated_after_a_503(self):
        self.http.reply(503, {"success": False, "error_code": "UNAVAILABLE"})
        with self.assertRaises(ArabyBotError):
            self.client().whatsapp.send_text(to="201001234567", text="Hi")
        self.assertEqual(1, len(self.http.requests))

    def test_a_send_with_a_reference_is_repeated_after_a_lost_answer(self):
        self.http.fail().reply(202, {"success": True, "id": 7, "duplicate": True})
        self.assertTrue(self.client().whatsapp.send_text(to="201001234567", text="Hi", reference="ref-1")["duplicate"])
        self.assertEqual(2, len(self.http.requests))

    def test_no_answer_becomes_network_or_timeout(self):
        self.http.fail(timed_out=True)
        with self.assertRaises(ArabyBotError) as ctx:
            self.client(max_retries=0).store.info()
        self.assertEqual(("TIMEOUT", 0), (ctx.exception.code, ctx.exception.status))
        self.http.fail()
        with self.assertRaises(ArabyBotError) as ctx:
            self.client(max_retries=0).store.info()
        self.assertEqual("NETWORK", ctx.exception.code)

    def test_otp_requests_are_signed_over_the_exact_body(self):
        self.http.reply(200, {"success": True, "request_id": "req_9"})
        self.assertEqual("req_9", self.client().otp.send(phone="966501234567", lang="ar")["request_id"])
        req = self.http.last
        self.assertEqual("https://app.arabybot.com/wa_otp_api/send", req["url"])
        self.assertEqual("ab_otp_test", req["headers"]["X-Public-Key"])
        want = "sha256=" + hmac.new(b"sk_otp_test", req["body"], hashlib.sha256).hexdigest()
        self.assertEqual(want, req["headers"]["X-Signature"])

    def test_otp_without_a_secret_is_not_signed_and_paths_are_encoded(self):
        self.http.reply(200, {"success": True, "status": "pending"})
        self.client(otp_secret="").otp.status("req 1/2")
        self.assertNotIn("X-Signature", self.http.last["headers"])
        self.assertEqual("https://app.arabybot.com/wa_otp_api/status/req%201%2F2", self.http.last["url"])

    def test_store_queries_drop_empty_filters(self):
        self.http.reply(200, {"success": True, "orders": [], "has_more": False})
        self.client().store.orders(status="new", page=2)
        self.assertEqual("https://app.arabybot.com/store_api/v1/orders?status=new&page=2", self.http.last["url"])
        self.assertEqual("Bearer abst_test", self.http.last["headers"]["Authorization"])

    def test_each_order_walks_every_page(self):
        self.http.reply(200, {"success": True, "orders": [{"number": "1"}, {"number": "2"}], "has_more": True})
        self.http.reply(200, {"success": True, "orders": [{"number": "3"}], "has_more": False})
        numbers = [o["number"] for o in self.client().store.each_order(status="confirmed")]
        self.assertEqual(["1", "2", "3"], numbers)
        self.assertTrue(self.http.last["url"].endswith("?status=confirmed&page=2"))

    def test_a_none_compare_at_price_is_sent_as_null_to_clear_it(self):
        self.http.reply(200, {"success": True}).reply(200, {"success": True})
        self.client().store.update_price(311, 249, compare_at_price=None)
        self.assertEqual('{"price":249,"compare_at_price":null}', self.http.last["body"].decode())
        self.client().store.update_price(311, 249)
        self.assertEqual('{"price":249}', self.http.last["body"].decode())

    def test_tracking_sends_the_number_field(self):
        self.http.reply(200, {"success": True})
        self.client().store.add_tracking("1042", carrier="Aramex", tracking_number="3456789012")
        self.assertTrue(self.http.last["url"].endswith("/store_api/v1/orders/1042/tracking"))
        self.assertEqual({"carrier": "Aramex", "number": "3456789012"}, self.http.last_json())

    def test_update_stock_needs_stock_or_delta(self):
        with self.assertRaises(ArabyBotError) as ctx:
            self.client().store.update_stock(311, variant_id=87)
        self.assertEqual("stock or delta is required.", ctx.exception.message)

    def test_options_reach_the_request(self):
        self.http.reply(200, {"success": True})
        self.client(base_url="https://example.test/", timeout=1.5, app_info="my-shop/2.1").whatsapp.me()
        self.assertEqual("https://example.test/api/v1/me", self.http.last["url"])
        self.assertEqual(1.5, self.http.last["timeout"])
        self.assertTrue(self.http.last["headers"]["User-Agent"].endswith(" my-shop/2.1"))


if __name__ == "__main__":
    unittest.main()
