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
import struct
import subprocess
import time
from urllib.parse import parse_qs, urljoin, urlparse

state = json.loads(subprocess.check_output(['tailscale', 'status', '--json']))
host = state['Self']['DNSName'].rstrip('.')
address = state['Self']['TailscaleIPs'][0]
context = ssl.create_default_context()

def connect():
    return context.wrap_socket(socket.create_connection((address, 8443), timeout=10), server_hostname=host)

def get(path, headers=None):
    connection = http.client.HTTPSConnection(host, 8443, timeout=10, context=context)
    connection.sock = connect()
    connection.request('GET', path, headers=headers or {})
    response = connection.getresponse()
    result = response.status, response.headers, response.read()
    connection.close()
    return result

def status():
    code, _, payload = get('/api/status')
    assert code == 200, code
    return json.loads(payload)

assert not status()['viewing'], 'Disconnect existing viewers before this test'
page_code, _, page = get('/', {
    'Sec-Fetch-Site': 'cross-site',
    'Sec-Fetch-Mode': 'navigate',
    'Sec-Fetch-Dest': 'document',
})
assert page_code == 200, page_code
assert b'<link rel="manifest" href="/manifest.webmanifest"' in page
assert b'<iframe id="desktop" src="/desktop/vnc.html?' in page, 'Panel must open the Ubuntu app directly'
assert b'id="host-control"' in page, 'Missing active-computer controls'
for label in ("Abrir aplicativo", "Para conferir", "Em transição", "Páginas abertas", "Visão das sessões"):
    assert label.encode() not in page, f"Obsolete session section is still served: {label}"
manifest_code, manifest_headers, manifest_body = get('/manifest.webmanifest')
assert manifest_code == 200, manifest_code
assert manifest_headers.get_content_type() == 'application/manifest+json', manifest_headers.get('Content-Type')
manifest = json.loads(manifest_body)
assert manifest.get('id') == '/' and manifest.get('start_url') == '/', manifest
assert manifest.get('display') == 'standalone', manifest
assert manifest.get('prefer_related_applications') is False, manifest
icons = {icon.get('sizes'): icon for icon in manifest.get('icons', [])}
for size in (192, 512):
    icon = icons.get(f'{size}x{size}')
    assert icon and icon.get('type') == 'image/png' and icon.get('src', '').startswith('/'), icon
    icon_code, icon_headers, image = get(icon['src'])
    assert icon_code == 200, icon_code
    assert icon_headers.get_content_type() == 'image/png', icon_headers.get('Content-Type')
    assert image.startswith(b'\x89PNG\r\n\x1a\n'), f'Invalid PNG icon: {icon["src"]}'
    assert struct.unpack('>II', image[16:24]) == (size, size), f'Unexpected icon dimensions: {icon["src"]}'
assert 'maskable' in icons['512x512'].get('purpose', ''), icons['512x512']
# Read the viewer URL from the iframe loaded with the panel document.
panel_source = (pathlib.Path(__file__).resolve().parents[2] / 'src/panel/index.html').read_text()
viewer_path = re.search(r'<iframe id="desktop" src="([^"]+)"', panel_source).group(1).replace('&amp;', '&')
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
print('PASS: private HTTPS, direct Ubuntu viewer, install manifest/icons, WebSocket/VNC and background after disconnect')
