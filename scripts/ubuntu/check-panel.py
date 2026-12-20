#!/usr/bin/env python3
"""Verify the actual private HTTPS gateway and VNC greeting, without sending input."""
import base64
import http.client
import json
import os
import socket
import ssl
import struct
import subprocess
import time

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

initial_status = status()
assert not initial_status['viewing'], 'Disconnect existing viewers before this test'
runtime = initial_status.get('runtime')
assert isinstance(runtime, dict), 'Missing account overview'
assert isinstance(runtime.get('groups'), list), 'Missing game groups'
assert isinstance(runtime.get('sessions'), list), 'Missing account sessions'
assert isinstance(runtime.get('globalEconomy'), bool), 'Missing economy state'
for group in runtime['groups']:
    assert isinstance(group.get('controlKey'), str) and group['controlKey'].startswith('g:'), group
    assert group.get('executionHost') in ('ubuntu', 'windows'), group
page_code, _, page = get('/', {
    'Sec-Fetch-Site': 'cross-site',
    'Sec-Fetch-Mode': 'navigate',
    'Sec-Fetch-Dest': 'document',
})
assert page_code == 200, page_code
assert b'<link rel="manifest" href="/manifest.webmanifest"' in page
assert b'id="home-screen"' in page and b'id="settings-screen"' in page, 'Missing mobile menu screens'
assert b'<iframe' not in page, 'Mobile menu must not open game accounts through a remote desktop'
script_code, _, panel_script = get('/panel.js')
assert script_code == 200 and b'data-game-host-target' in panel_script, 'Missing per-game computer controls'
assert b'/api/host-control/game' in panel_script, 'Missing per-game host-control handler'
for path, content_type in [('/panel.js', 'text/javascript'), ('/panel.css', 'text/css'),
                           ('/fonts/inter-latin.woff2', 'font/woff2'),
                           ('/fonts/silkscreen-regular-latin.woff2', 'font/woff2')]:
    asset_code, asset_headers, asset_body = get(path)
    assert asset_code == 200 and asset_body, path
    assert asset_headers.get_content_type() == content_type, (path, asset_headers.get('Content-Type'))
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
# Keep the private VNC gateway health check independent from the mobile screen.
websocket_path = '/desktop/websockify'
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
print('PASS: private HTTPS, mobile overview assets, install manifest/icons, private WebSocket/VNC gateway and background after disconnect')
