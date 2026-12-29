import hashlib
import hmac
import time
import unittest

from arabybot import ArabyBotError, verify_otp_webhook, verify_store_webhook

SECRET = "whsec_test"
BODY = '{"event":"order.created","order":{"number":"1042","total":249,"currency":"SAR","customer":{"name":"سارة"}}}'.encode()


def sign(ts, body=BODY, secret=SECRET):
    return hmac.new(secret.encode(), ts.encode() + b"." + body, hashlib.sha256).hexdigest()


class WebhookTest(unittest.TestCase):
    def test_a_store_webhook_with_the_right_signature_is_accepted(self):
        ts = str(int(time.time()))
        event = verify_store_webhook(BODY, SECRET, {"X-ArabyBot-Signature": sign(ts), "x-arabybot-timestamp": [ts]})
        self.assertEqual("order.created", event["event"])
        self.assertEqual("سارة", event["order"]["customer"]["name"])

    def test_a_str_body_a_prefix_and_upper_case_hex_are_accepted(self):
        ts = "1767225600"
        event = verify_store_webhook(BODY.decode(), SECRET, signature="sha256=" + sign(ts).upper(), timestamp=ts,
                                     now=1767225700)
        self.assertEqual("1042", event["order"]["number"])

    def test_a_changed_body_is_refused(self):
        ts = str(int(time.time()))
        with self.assertRaises(ArabyBotError) as ctx:
            verify_store_webhook(BODY.replace(b"249", b"1"), SECRET, signature=sign(ts), timestamp=ts)
        self.assertEqual("BAD_SIGNATURE", ctx.exception.code)

    def test_an_old_timestamp_is_refused_unless_the_check_is_off(self):
        ts = "1767225600"
        with self.assertRaises(ArabyBotError) as ctx:
            verify_store_webhook(BODY, SECRET, signature=sign(ts), timestamp=ts, now=1767225600 + 301)
        self.assertEqual("STALE_TIMESTAMP", ctx.exception.code)
        self.assertEqual("order.created",
                         verify_store_webhook(BODY, SECRET, signature=sign(ts), timestamp=ts, tolerance=0, now=1)["event"])

    def test_missing_headers_and_an_empty_secret_are_refused(self):
        with self.assertRaises(ArabyBotError) as ctx:
            verify_store_webhook(BODY, SECRET, {})
        self.assertEqual("BAD_SIGNATURE", ctx.exception.code)
        with self.assertRaises(ArabyBotError) as ctx:
            verify_store_webhook(BODY, "", signature="x", timestamp="1")
        self.assertEqual("MISSING_PARAMETER", ctx.exception.code)

    def test_an_otp_webhook_is_signed_over_the_body_only(self):
        body = b'{"event":"otp.verified","request_id":"req_9","phone":"966501234567"}'
        sig = "sha256=" + hmac.new(b"sk_otp_test", body, hashlib.sha256).hexdigest()
        self.assertEqual("req_9", verify_otp_webhook(body, "sk_otp_test", {"X-ArabyBot-Signature": sig})["request_id"])
        with self.assertRaises(ArabyBotError):
            verify_otp_webhook(body, "another_secret", {"X-ArabyBot-Signature": sig})

    def test_a_body_that_is_not_json_is_refused_after_the_signature(self):
        sig = hmac.new(b"sk_otp_test", b"not json", hashlib.sha256).hexdigest()
        with self.assertRaises(ArabyBotError) as ctx:
            verify_otp_webhook(b"not json", "sk_otp_test", signature=sig)
        self.assertEqual("BAD_BODY", ctx.exception.code)


if __name__ == "__main__":
    unittest.main()
