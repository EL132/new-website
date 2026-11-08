"""Receive dev-only browser asset exports on localhost, then run the Blender importer.

  python3 design/makers-workshop/receive_interactive_assets.py

Visit a hardware/craft URL with ?authoring=1 on localhost:3002 and press the
export control. Only these two GLBs can be written; no remote clients bind here.
"""
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

DESTINATION = Path(__file__).resolve().parent / 'exports'
ALLOWED_ORIGINS = {'http://localhost:3002', 'http://127.0.0.1:3002'}

class AssetReceiver(BaseHTTPRequestHandler):
    def cors_headers(self):
        origin = self.headers.get('Origin')
        if origin in ALLOWED_ORIGINS:
            self.send_header('Access-Control-Allow-Origin', origin)
        self.send_header('Vary', 'Origin')
        self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')

    def do_OPTIONS(self):
        self.send_response(204)
        self.cors_headers()
        self.end_headers()

    def do_POST(self):
        kind = self.path.strip('/')
        length = int(self.headers.get('Content-Length', 0))
        if self.headers.get('Origin') not in ALLOWED_ORIGINS or kind not in {'hardware', 'craft'} or not 0 < length < 50_000_000:
            self.send_error(400)
            return
        data = self.rfile.read(length)
        if len(data) != length or data[:4] != b'glTF':
            self.send_error(400)
            return
        DESTINATION.mkdir(exist_ok=True)
        (DESTINATION / f'{kind}.glb').write_bytes(data)
        self.send_response(200)
        self.cors_headers()
        self.end_headers()
        self.wfile.write(b'export saved')

if __name__ == '__main__':
    HTTPServer(('127.0.0.1', 3004), AssetReceiver).serve_forever()
