import http.server, json, sys
seen, fails = {}, {"201000000500": 1, "201000000401": 1}
class H(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_POST(self):
        d = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        code, body = 200, {"success": True}
        if self.headers["Authorization"] != "Bearer abk_trial": code, body = 401, {"error_code": "invalid_key", "message_en": "The send key is not valid."}
        elif fails.get(d["to"], 0) > 0: fails[d["to"]] -= 1; code, body = 500, {"error_code": "server_error", "message_en": "Try again."}
        elif d["to"] == "201000000422": code, body = 422, {"error_code": "template_not_found", "message_en": "No approved template has this name."}
        again = d["reference"] in seen; 
        if code == 200: seen[d["reference"]] = 1
        with open("/tmp/api.jsonl", "a") as f: f.write(json.dumps({"path": self.path, "code": code, "again": again, **d}, ensure_ascii=False) + "\n")
        b = json.dumps(body).encode(); self.send_response(code); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
http.server.ThreadingHTTPServer(("127.0.0.1", 8099), H).serve_forever()
