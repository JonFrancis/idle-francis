import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer, request } from "node:http";
import { connect } from "node:net";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";
import test from "node:test";
import { startUbuntuPanel } from "../src/main/remote/ubuntu-panel.js";

const origin = "https://idle.example.ts.net";
const ownerHeaders = { "tailscale-user-login": "owner@example.com" };

test("opening the remote viewer resolves noVNC to the authorized WebSocket path", async () => {
  const elements = new Map<string, { click?: () => void; src?: string; hidden?: boolean; addEventListener(event: string, callback: () => void): void }>();
  function element(id: string) {
    if (!elements.has(id)) elements.set(id, { addEventListener(event, callback) { if (event === "click") this.click = callback; } });
    return elements.get(id)!;
  }
  runInNewContext(await readFile("src/panel/panel.js", "utf8"), {
    document: { getElementById: element }, fetch: () => new Promise(() => {}), setInterval() {},
  });
  element("connect").click!();
  const viewer = new URL(element("desktop").src!, `${origin}:8443`);
  // noVNC resolves its path option relative to vnc.html when host is unset.
  const socket = new URL(viewer.searchParams.get("path")!, viewer);
  assert.equal(socket.pathname, "/desktop/websockify");
  assert.equal(socket.host, viewer.host);
});

function get(port: number, path: string, headers: Record<string, string> = {}): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const req = request({ host: "127.0.0.1", port, path, headers }, response => {
      let body = "";
      response.setEncoding("utf8");
      response.on("data", chunk => { body += chunk; });
      response.on("end", () => resolve({ status: response.statusCode ?? 0, body }));
    });
    req.on("error", reject);
    req.end();
  });
}

test("the Ubuntu panel only exposes local account status to the configured Tailscale owner", async () => {
  const panel = await startUbuntuPanel({ port: 0, origin, ownerLogin: "owner@example.com", desktopPort: 6089,
    assets: new Map([["/", { contentType: "text/html", body: "<h1>Ubuntu</h1>" }]]),
    snapshot: () => ({ host: "ubuntu", groups: [], sessions: [] }), onViewingChanged() {},
  });
  try {
    const address = panel.address;
    assert.ok(address && typeof address !== "string");
    assert.equal(address.address, "127.0.0.1");
    assert.equal((await get(address.port, "/api/status")).status, 403);
    assert.equal((await get(address.port, "/api/status", { "tailscale-user-login": "someone@example.com" })).status, 403);
    assert.equal((await get(address.port, "/api/status", { ...ownerHeaders, origin: "https://untrusted.example" })).status, 403);
    assert.equal((await get(address.port, "/api/status", { ...ownerHeaders, host: "untrusted.example" })).status, 403);
    const navigation = await get(address.port, "/", { ...ownerHeaders, "sec-fetch-site": "cross-site",
      "sec-fetch-mode": "navigate", "sec-fetch-dest": "document" });
    assert.equal(navigation.status, 200);
    assert.equal(navigation.body, "<h1>Ubuntu</h1>");
    assert.equal((await get(address.port, "/api/status", { ...ownerHeaders, "sec-fetch-site": "cross-site",
      "sec-fetch-mode": "cors", "sec-fetch-dest": "empty" })).status, 403);
    assert.equal((await get(address.port, "/", { ...ownerHeaders, "sec-fetch-site": "cross-site",
      "sec-fetch-mode": "navigate", "sec-fetch-dest": "iframe" })).status, 403);
    const status = await get(address.port, "/api/status", ownerHeaders);
    assert.equal(status.status, 200);
    assert.equal(JSON.parse(status.body).runtime.host, "ubuntu");
    assert.deepEqual(JSON.parse((await get(address.port, "/health")).body), { status: "ready" });
  } finally { await panel.close(); }
});

test("desktop assets stay behind panel authorization and do not receive identity or cookies", async () => {
  let forwarded = 0;
  const desktop = createServer((req, res) => {
    forwarded++;
    res.end(JSON.stringify({ path: req.url, login: req.headers["tailscale-user-login"] ?? null, cookie: req.headers.cookie ?? null }));
  });
  desktop.listen(0, "127.0.0.1");
  await once(desktop, "listening");
  const desktopAddress = desktop.address();
  assert.ok(desktopAddress && typeof desktopAddress !== "string");
  const panel = await startUbuntuPanel({ port: 0, origin, ownerLogin: "owner@example.com", desktopPort: desktopAddress.port,
    assets: new Map(), snapshot: () => ({}), onViewingChanged() {},
  });
  try {
    const address = panel.address;
    assert.ok(address && typeof address !== "string");
    assert.equal((await get(address.port, "/desktop/vnc.html")).status, 403);
    assert.equal(forwarded, 0);
    const result = await get(address.port, "/desktop/vnc.html?resize=scale", { ...ownerHeaders, cookie: "private=fixture" });
    assert.deepEqual(JSON.parse(result.body), { path: "/vnc.html?resize=scale", login: null, cookie: null });
  } finally {
    await panel.close();
    await new Promise<void>(resolve => desktop.close(() => resolve()));
  }
});

test("an authorized desktop connection activates viewing and disconnect returns it to economy", { timeout: 5000 }, async () => {
  const changes: boolean[] = [];
  let disconnected = () => {};
  const noViewers = new Promise<void>(resolve => { disconnected = resolve; });
  const desktop = createServer();
  desktop.on("upgrade", (_request, socket) => {
    socket.write("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n");
    socket.on("data", chunk => socket.write(chunk));
    socket.on("end", () => socket.destroy());
  });
  desktop.listen(0, "127.0.0.1");
  await once(desktop, "listening");
  const desktopAddress = desktop.address();
  assert.ok(desktopAddress && typeof desktopAddress !== "string");
  const panel = await startUbuntuPanel({ port: 0, origin, ownerLogin: "owner@example.com", desktopPort: desktopAddress.port,
    assets: new Map(), snapshot: () => ({}), onViewingChanged(value) { changes.push(value); if (!value) disconnected(); },
  });
  const address = panel.address;
  assert.ok(address && typeof address !== "string");
  const socket = connect(address.port, "127.0.0.1");
  try {
    await once(socket, "connect");
    const received = once(socket, "data");
    socket.write(`GET /desktop/websockify HTTP/1.1\r\nHost: idle.example.ts.net\r\nOrigin: ${origin}\r\nTailscale-User-Login: owner@example.com\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\n`);
    const [data] = await received;
    assert.match(data.toString(), /101 Switching Protocols/);
    assert.deepEqual(changes, [true]);
    const echoed = once(socket, "data");
    socket.write("fixture");
    assert.equal((await echoed)[0].toString(), "fixture");
    socket.destroy();
    await noViewers;
    assert.deepEqual(changes, [true, false]);
  } finally {
    socket.destroy();
    await panel.close();
    await new Promise<void>(resolve => desktop.close(() => resolve()));
  }
});


