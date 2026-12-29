"""Practice server: answers like ArabyBot's API, sends nothing, and needs no account.

    python practice.py

It knows a template, a store with three orders and two products, and verification codes that are always 482913. It
takes any key that begins like a real one, and prints each request.
"""

import json
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import parse_qs, urlsplit

messages, codes = {}, {}
templates = [{"name": "order_shipped", "language": "en", "category": "UTILITY", "status": "APPROVED",
              "body": "Hello {{1}}, your order {{2}} is on its way."}]
products = {
    88: {"id": 88, "name": "Linen shirt", "sku": "LS", "price": 240.0, "compare_at_price": None, "stock": 14,
         "variants": [{"id": 301, "sku": "LS-M", "option1": "M", "stock": 6}, {"id": 302, "sku": "LS-L", "option1": "L", "stock": 8}]},
    89: {"id": 89, "name": "Canvas bag", "sku": "CB", "price": 120.0, "compare_at_price": None, "stock": 40, "variants": []},
}
orders = {
    number: {"id": 9000 + int(number), "number": number, "status": status, "total": total, "currency": "EGP",
             "customer": {"name": name, "phone": phone}, "tracking": {"carrier": None, "number": None, "url": None},
             "items": [{"product_id": 89, "variant_id": None, "name": "Canvas bag", "sku": "CB", "qty": 1, "line_total": 120.0}]}
    for number, status, total, name, phone in (
        ("1042", "confirmed", 170.0, "Sara", "+201000000001"),
        ("1041", "new", 290.0, "Omar", "+201000000002"),
        ("1040", "delivered", 410.0, "Mona", "+201000000003"))
}
MOVES = {"new": ("confirmed", "cancelled"), "confirmed": ("preparing", "shipped", "cancelled"), "preparing": ("shipped", "cancelled"),
         "shipped": ("delivered", "returned"), "delivered": ("returned",), "cancelled": ("new",), "returned": ()}


def refused(status, code, text, **more):
    return status, {"success": False, "error_code": code, "message": text, "message_en": text, **more}


def whatsapp(path, data):
    if path == ["me"]:
        return 200, {"success": True, "key": "practice", "numbers": [{"number": "966500000000", "name": "My shop", "default": True}]}
    if path == ["templates"]:
        return 200, {"success": True, "templates": templates}
    if path[0] == "messages" and path[1] in messages:
        message = messages[path[1]]
        steps = ["accepted", "sent", "delivered", "read"]
        message["status"] = steps[min(steps.index(message["status"]) + 1, 3)]  # a step further each time you ask
        return 200, {"success": True, **message}
    if path == ["messages", "template"] or path == ["messages", "text"]:
        if not str(data["to"]).isdigit() or len(str(data["to"])) < 10:
            return refused(422, "BAD_PHONE", "The recipient number is not valid; write it with the country code.")
        if path[1] == "template":
            template = next((t for t in templates if t["name"] == data["template"]), None)
            if template is None:
                return refused(404, "TEMPLATE_NOT_FOUND", "No template with this name on the number.")
            if len(data.get("variables", [])) != 2:
                return refused(422, "BAD_VALUES", "The template needs 2 variables.")
        same = next((m for m in messages.values() if data.get("reference") and m["reference"] == data["reference"]), None)
        message = same or {"id": 512 + len(messages), "to": data["to"], "status": "accepted", "reference": data.get("reference")}
        messages[str(message["id"])] = message
        return 200, {"success": True, "duplicate": bool(same), **message}
    return refused(404, "NOT_FOUND", "No message with this id on this account.")


def otp(path, data):
    if path == ["send"]:
        request_id = f"5f1c2b9e-8a41-4c7a-9d0e-{len(codes) + 1:012}"
        codes[request_id] = {"phone": data["phone"], "status": "pending", "left": 3}
        return 200, {"success": True, "request_id": request_id, "expires_in": 300, "expires_at": "2027-01-10 10:05:00"}
    request_id = path[1] if path[0] == "status" else data.get("request_id")
    if request_id not in codes:
        return refused(404, "not_found", "No request with this request_id for this app.")
    code = codes[request_id]
    if path[0] == "status":
        return 200, {"success": True, "request_id": request_id, "status": code["status"]}
    if path == ["resend"]:
        return refused(429, "cooldown", "A code was sent to this phone moments ago.", retry_after=42)
    if data["code"] == "482913" and code["left"]:
        code["status"] = "verified"
        return 200, {"success": True, "request_id": request_id, "phone": code["phone"], "verified_at": "2027-01-10 10:01:12"}
    if code["left"] == 0:
        return refused(429, "too_many_attempts", "The wrong code was entered too many times.")
    code["left"] -= 1
    return refused(401, "invalid_code", "The code is wrong.", attempts_remaining=code["left"])


def store(path, data, query):
    if path == ["store"]:
        return 200, {"ok": True, "id": 12, "name": "My shop", "currency": "EGP", "country": "EG", "status": "active"}
    if path == ["orders"]:
        wanted = query.get("status", [None])[0]
        found = [o for o in orders.values() if wanted in (None, o["status"])]
        return 200, {"ok": True, "orders": found, "page": 1, "has_more": False}
    if path == ["products"]:
        return 200, {"ok": True, "products": list(products.values()), "page": 1, "has_more": False}
    if path[0] == "orders" and path[1] in orders:
        order = orders[path[1]]
        if path[2:] == ["status"]:
            if data["status"] not in (*MOVES[order["status"]], order["status"]):
                return 409, {"ok": False, "error": "transition_not_allowed"}
            order["status"] = data["status"]
        elif path[2:] == ["tracking"]:
            order["tracking"] = {"carrier": data.get("carrier"), "number": data.get("number"), "url": data.get("url")}
        return 200, {"ok": True, "order": order}
    if path[0] == "products" and int(path[1]) in products:
        product = products[int(path[1])]
        thing = next((v for v in product["variants"] if v["id"] == data.get("variant_id")), product)
        if path[2] == "price":
            thing.update({k: data[k] for k in ("price", "compare_at_price") if k in data})
        elif product["variants"] and thing is product:
            return 409, {"ok": False, "error": "variant_required"}
        else:
            thing["stock"] = data.get("stock", thing["stock"] + data.get("delta", 0))
            product["stock"] = sum(v["stock"] for v in product["variants"]) or product["stock"]
        return 200, {"ok": True, "product": product}
    return 404, {"ok": False, "error": "not_found"}


class Practice(BaseHTTPRequestHandler):
    def do_GET(self):
        self.do_POST()

    def do_POST(self):
        address = urlsplit(self.path)
        data = json.loads(self.rfile.read(int(self.headers.get("Content-Length") or 0)) or "{}")
        area, _, rest = address.path.lstrip("/").replace("api/v1/", "api/", 1).replace("store_api/v1/", "store_api/", 1).partition("/")
        path, key = rest.split("/"), self.headers.get("Authorization", "")
        if area == "wa_otp_api":
            good = self.headers.get("X-Public-Key", "").startswith("ab_otp_")
            status, answer = otp(path, data) if good else refused(401, "invalid_key", "The public key is unknown.")
        elif area == "store_api":
            good = key.startswith("Bearer abst_")
            status, answer = store(path, data, parse_qs(address.query)) if good else (401, {"ok": False, "error": "unauthorized"})
        else:
            good = key.startswith("Bearer abk_")
            status, answer = whatsapp(path, data) if good else refused(401, "INVALID_KEY", "The key is wrong or was revoked.")
        body = json.dumps(answer, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)
        print(self.command, address.path, status, json.dumps(data, ensure_ascii=False) if data else "", flush=True)

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    print("Practising on http://127.0.0.1:8090", flush=True)
    HTTPServer(("127.0.0.1", 8090), Practice).serve_forever()
