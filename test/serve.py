"""The project folder on 127.0.0.1:4173. Python's own list of file types may lack .mjs, and a browser refuses a module without one."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class Handler(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript", ".mjs": "text/javascript"}

    def log_message(self, *args):
        pass


ThreadingHTTPServer(("127.0.0.1", 4173), Handler).serve_forever()
