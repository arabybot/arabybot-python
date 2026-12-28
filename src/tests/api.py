"""Stands in for app.arabybot.com: answers in the documented format and writes down what it was sent."""
import http.server, json, ssl, sys
LOG = open('/tmp/api.log', 'a', buffering=1)
seen = {}
class H(http.server.BaseHTTPRequestHandler):
    def do_POST(self):
        b = self.rfile.read(int(self.headers.get('Content-Length', 0))).decode()
        try: d = json.loads(b)
        except ValueError as e: d = {'NOT JSON': b, 'why': str(e)}
        to = str(d.get('to', '')); n = seen[to] = seen.get(to, 0) + 1
        LOG.write(json.dumps({'path': self.path, 'key ok': self.headers.get('Authorization') == 'Bearer abk_test_0123456789', 'type': self.headers.get('Content-Type'), **d}, ensure_ascii=False) + '\n')
        if self.headers.get('Authorization') != 'Bearer abk_test_0123456789': c, a = 401, {'success': False, 'error_code': 'INVALID_KEY', 'message': 'المفتاح', 'message_en': 'This key was revoked.'}
        elif to.endswith('0503') and n < 3: c, a = 503, {'success': False, 'error_code': 'TRY_AGAIN', 'message_en': 'busy'}
        elif to.endswith('0202'): c, a = 202, {'success': False, 'error_code': 'UNCERTAIN', 'message_en': 'not known'}
        elif to.endswith('0409'): c, a = 409, {'success': False, 'error_code': 'TEMPLATE_NOT_APPROVED', 'message': 'القالب', 'message_en': 'The template is in review.'}
        else: c, a = 200, {'success': True, 'id': 'm1', 'message_id': 'wamid.x', 'status': 'accepted', 'to': to}
        a = json.dumps(a, ensure_ascii=False).encode()
        self.send_response(c); self.send_header('Content-Type', 'application/json'); self.send_header('Content-Length', str(len(a))); self.end_headers(); self.wfile.write(a)
    def log_message(self, *a): pass
s = http.server.ThreadingHTTPServer(('127.0.0.1', 443), H)
c = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); c.load_cert_chain('/tmp/srv.pem', '/tmp/srv.key'); s.socket = c.wrap_socket(s.socket, server_side=True); s.serve_forever()
