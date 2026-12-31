import sys, re, json, threading, socket, os, time, base64, hashlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
C, R = sys.argv[1:]; st = {}
def load():
    m = 0
    while True:
        try:
            k = os.path.getmtime(R)
            if k != m: m = k; t = open(C).read(); st.update(p=int(re.search(r'^announce_wss_port *= *(\d+)', t, re.M)[1]), h=re.search(r"^hostname *= *'(.*)'", t, re.M)[1])
        except Exception: pass
        time.sleep(.2)
class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def do_GET(self):
        b = {'roles': {'gateway_enabled': True}, 'mixnet-websockets': {'ws_port': 19000, 'wss_port': st.get('p') or None}, 'host-information': {'data': {'hostname': st.get('h') or None}}}[self.path.split('/')[-1]]
        b = json.dumps(b, separators=(',', ':')).encode(); self.send_response(200); self.end_headers(); self.wfile.write(b)
class W(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def log_message(self, *a): pass
    def do_GET(self):
        if self.headers.get('Upgrade', '').lower() != 'websocket': self.send_error(400); return
        k = base64.b64encode(hashlib.sha1((self.headers['Sec-WebSocket-Key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').encode()).digest()).decode()
        self.send_response(101); self.send_header('Upgrade', 'websocket'); self.send_header('Connection', 'Upgrade'); self.send_header('Sec-WebSocket-Accept', k); self.end_headers(); self.wfile.flush(); time.sleep(6)
threading.Thread(target=load, daemon=True).start(); threading.Thread(target=ThreadingHTTPServer(('127.0.0.1', 19000), W).serve_forever, daemon=True).start(); ThreadingHTTPServer(('127.0.0.1', 18080), H).serve_forever()
