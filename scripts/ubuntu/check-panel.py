#!/usr/bin/env python3
"""Verify the actual private HTTPS gateway and VNC greeting, without sending input."""
import base64
import http.client
import json
import os
import pathlib
import re
import socket
import ssl
import subprocess
import time
from urllib.parse import parse_qs, urljoin, urlparse

state = json.loads(subprocess.check_output(['tailscale', 'status', '--json']))
host = state['Self']['DNSName'].rstrip('.')
address = state['Self']['TailscaleIPs'][0]
context = ssl.create_default_context()

def connect():
    return context.wrap_socket(socket.create_connection((address, 8443), timeout=10), server_hostname=host)

def status():
    connection = http.client.HTTPSConnection(host, 8443, timeout=10, context=context)
    connection.sock = connect()
    connection.request('GET', '/api/status')
    response = connection.getresponse()
    assert response.status == 200, response.status
    result = json.loads(response.read())
    connection.close()
    return result

assert not status()['viewing'], 'Disconnect existing viewers before this test'
# Follow the viewer URL emitted by the panel instead of testing a separate hardcoded endpoint.
panel_source = (pathlib.Path(__file__).resolve().parents[2] / 'src/panel/panel.js').read_text()
viewer_path = re.search(r'byId\("desktop"\)\.src = "([^"]+)"', panel_source).group(1)
viewer_url = urljoin(f'https://{host}:8443/', viewer_path)
websocket_path = urlparse(urljoin(viewer_url, parse_qs(urlparse(viewer_url).query)['path'][0])).path
assert websocket_path == '/desktop/websockify', f'Unexpected noVNC destination: {websocket_path}'
with connect() as stream:
    key = base64.b64encode(os.urandom(16)).decode()
    stream.sendall((f'GET {websocket_path} HTTP/1.1\r\nHost: {host}:8443\r\n'
        f'Origin: https://{host}:8443\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n'
        f'Sec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n').encode())
    received = b''
    while b'\r\n\r\n' not in received:
        chunk = stream.recv(4096)
        assert chunk, 'Disconnected before WebSocket upgrade'
        received += chunk
    headers, payload = received.split(b'\r\n\r\n', 1)
    assert b'101 Switching Protocols' in headers, headers.splitlines()[0]
    while b'RFB 003.' not in payload:
        chunk = stream.recv(4096)
        assert chunk, 'No VNC protocol greeting'
        payload += chunk
    assert status()['viewing'], 'Viewer did not activate'
    # A masked WebSocket Close frame; no keyboard, pointer or framebuffer request.
    stream.sendall(b'\x88\x80' + os.urandom(4))
for _ in range(50):
    if not status()['viewing']:
        break
    time.sleep(0.1)
else:
    raise AssertionError('Disconnect did not return the app to background mode')
print('PASS: private HTTPS authentication, WebSocket/VNC greeting and background after disconnect')
