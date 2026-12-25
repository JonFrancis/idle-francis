import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer, request } from "node:http";
import { connect } from "node:net";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { huntAccountKey } from "../src/main/games/pokeidle-hunt-sync.js";
import { startUbuntuPanel, type UbuntuPanelOptions } from "../src/main/remote/ubuntu-panel.js";

const origin = "https://idle.example.ts.net";
const ownerHeaders = { "tailscale-user-login": "owner@example.com" };

function hostControlStub(): UbuntuPanelOptions["hostControl"] {
  const status = {
    connected: true,
    activeHost: "ubuntu" as const,
    phase: "active" as const,
    transition: null,
    hosts: { ubuntu: true, windows: false },
    error: null,
  };
  return {
    snapshot: () => status,
    async requestSwitch() { return status; },
    async pollWindows() { return status; },
    async acknowledgeStopped() { return status; },
    async acknowledgeStarted() { return status; },
  };
}

test("the mobile panel opens the account menu without a remote game viewer", async () => {
  const html = await readFile("src/panel/index.html", "utf8");
  assert.match(html, /id="home-screen"/);
  assert.match(html, /id="group-list"/);
  assert.match(html, /id="settings-screen"/);
  assert.match(html, /id="open-settings"/);
  assert.match(html, /data-host-target="ubuntu"/);
  assert.match(html, /data-host-target="windows"/);
  assert.match(html, /id="notification-toggle"/);
  assert.match(html, /id="notification-test"/);
  assert.doesNotMatch(html, /<iframe|\/desktop\//i);
  assert.doesNotMatch(html, /Abrir aplicativo|Para conferir|Visão das sessões/i);
  const script = await readFile("src/panel/panel.js", "utf8");
  assert.match(script, /\/api\/notifications\/test/);
  const serviceWorker = await readFile("src/panel/service-worker.js", "utf8");
  assert.match(serviceWorker, /showNotification/);
});

test("mobile account titles omit status text and show game-specific status", async () => {
  const source = await readFile("src/panel/panel.js", "utf8");
  const render = runInNewContext(`${source.slice(0, source.indexOf("function renderGroups("))}; renderAccount`) as
    (account: object, group: object, sessions: Map<string, object>) => string;
  const cases = [
    { integrationId: "pokeidle", session: { status: "running", pokeIdleSummary: { huntState: "hunting" } }, indicator: "active" },
    { integrationId: "pokeidle", session: { status: "running", pokeIdleSummary: { huntState: "outside" } }, indicator: "inactive" },
    { integrationId: "grand-line-idleverse", session: { status: "running", grandLineSummary: { huntState: "hunting", accountLevel: 12 } }, label: "Caçando" },
    { integrationId: "valor-idle", session: { status: "running", valorIdleSummary: { heroes: [], chests: [] } }, label: "Página aberta" },
    { integrationId: "other", session: { status: "running" }, label: "Página aberta" },
    { integrationId: "pokeidle", session: { status: "failed" }, label: "Jogo sem conexão" },
  ];
  for (const { integrationId, session, label, indicator } of cases) {
    const html = render({ id: "a", name: "Conta" }, { integrationId }, new Map([["a", session]]));
    const title = html.match(/<div class="account-title">([\s\S]*?)<\/div>/)?.[1];
    assert.ok(title, integrationId);
    if (indicator) {
      assert.ok(!title.includes("Hunt ativa"), integrationId);
      assert.match(html, new RegExp(`pokeidle-hunt-indicator ${indicator}`));
    } else {
      assert.ok(label, integrationId);
      assert.ok(!title.includes(label), integrationId);
      const visibleText = html.replace(/<[^>]*>/g, "");
      assert.equal(visibleText.split(label).length - 1, 1, integrationId);
    }
  }
});

test("the mobile panel includes a Chrome-installable manifest and correctly sized PNG icons", async () => {
  const html = await readFile("src/panel/index.html", "utf8");
  const manifest = JSON.parse(await readFile("src/panel/manifest.webmanifest", "utf8"));
  assert.match(html, /<link rel="manifest" href="\/manifest\.webmanifest"/);
  assert.equal(manifest.name, "Idle Francis · Painel móvel");
  assert.equal(manifest.short_name, "Idle Francis");
  assert.equal(manifest.id, "/");
  assert.equal(manifest.start_url, "/");
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.theme_color, "#130A14");
  assert.equal(manifest.background_color, "#130A14");
  assert.equal(manifest.prefer_related_applications, false);
  for (const size of [192, 512]) {
    const icon = await readFile(`src/panel/icon-${size}.png`);
    assert.equal(icon.readUInt32BE(16), size);
    assert.equal(icon.readUInt32BE(20), size);
    assert.ok(manifest.icons.some((entry: { src: string; sizes: string; type: string }) =>
      entry.src === `/icon-${size}.png` && entry.sizes === `${size}x${size}` && entry.type === "image/png"));
  }
  assert.ok(manifest.icons.some((entry: { purpose?: string }) => entry.purpose?.includes("maskable")));
});

function get(port: number, path: string, headers: Record<string, string> = {}): Promise<{
  status: number; body: string; contentType: string | undefined; headers: import("node:http").IncomingHttpHeaders;
}> {
  return new Promise((resolve, reject) => {
    const req = request({ host: "127.0.0.1", port, path, headers }, response => {
      let body = "";
      response.setEncoding("utf8");
      response.on("data", chunk => { body += chunk; });
      response.on("end", () => resolve({ status: response.statusCode ?? 0, body,
        contentType: response.headers["content-type"], headers: response.headers }));
    });
    req.on("error", reject);
    req.end();
  });
}

function postJson(port: number, path: string, body: unknown, headers: Record<string, string> = {}): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const req = request({
      host: "127.0.0.1", port, path, method: "POST",
      headers: { "content-type": "application/json", ...headers },
    }, response => {
      let result = "";
      response.setEncoding("utf8");
      response.on("data", chunk => { result += chunk; });
      response.on("end", () => resolve({ status: response.statusCode ?? 0, body: result }));
    });
    req.on("error", reject);
    req.end(typeof body === "string" ? body : JSON.stringify(body));
  });
}

test("the Ubuntu panel only exposes local account status to the configured Tailscale owner", async () => {
  const assets = new Map<string, { contentType: string; body: string | Uint8Array }>([
    ["/", { contentType: "text/html", body: "<h1>Ubuntu</h1>" }],
    ["/manifest.webmanifest", { contentType: "application/manifest+json; charset=utf-8", body: await readFile("src/panel/manifest.webmanifest", "utf8") }],
    ["/icon-192.png", { contentType: "image/png", body: await readFile("src/panel/icon-192.png") }],
    ["/icon-512.png", { contentType: "image/png", body: await readFile("src/panel/icon-512.png") }],
  ]);
  const panel = await startUbuntuPanel({ port: 0, origin, ownerLogin: "owner@example.com", desktopPort: 6089,
    assets,
    hostControl: hostControlStub(),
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
    assert.match(String(navigation.headers["content-security-policy"]), /img-src 'self' data:/);
    assert.equal((await get(address.port, "/api/status", { ...ownerHeaders, "sec-fetch-site": "cross-site",
      "sec-fetch-mode": "cors", "sec-fetch-dest": "empty" })).status, 403);
    assert.equal((await get(address.port, "/", { ...ownerHeaders, "sec-fetch-site": "cross-site",
      "sec-fetch-mode": "navigate", "sec-fetch-dest": "iframe" })).status, 403);
    assert.equal((await get(address.port, "/manifest.webmanifest")).status, 403);
    const manifest = await get(address.port, "/manifest.webmanifest", ownerHeaders);
    assert.equal(manifest.status, 200);
    assert.equal(manifest.contentType, "application/manifest+json; charset=utf-8");
    assert.equal(JSON.parse(manifest.body).display, "standalone");
    for (const path of ["/icon-192.png", "/icon-512.png"]) {
      const icon = await get(address.port, path, ownerHeaders);
      assert.equal(icon.status, 200);
      assert.equal(icon.contentType, "image/png");
      assert.equal((await get(address.port, path)).status, 403);
    }
    const status = await get(address.port, "/api/status", ownerHeaders);
    assert.equal(status.status, 200);
    assert.equal(JSON.parse(status.body).runtime.host, "ubuntu");
    assert.deepEqual(JSON.parse((await get(address.port, "/health")).body), { status: "ready" });
  } finally { await panel.close(); }
});

test("notification test sends only to the registered phone through the owner-authorized panel", async () => {
  const sentEndpoints: string[] = [];
  let testResult: "sent" | "not-subscribed" | "rate-limited" | "failed" = "sent";
  const pushNotifications: NonNullable<UbuntuPanelOptions["pushNotifications"]> = {
    publicKey: "A".repeat(88),
    subscriptionCount: 1,
    async addSubscription() {},
    async removeSubscription() {},
    async sendTest(endpoint) { sentEndpoints.push(String(endpoint)); return testResult; },
  };
  const panel = await startUbuntuPanel({ port: 0, origin, ownerLogin: "owner@example.com", desktopPort: 6089,
    assets: new Map(), hostControl: hostControlStub(), pushNotifications, snapshot: () => ({}), onViewingChanged() {},
  });
  try {
    const address = panel.address;
    assert.ok(address && typeof address !== "string");
    const config = await get(address.port, "/api/notifications/config", ownerHeaders);
    assert.equal(config.status, 200);
    assert.equal(JSON.parse(config.body).available, true);
    assert.equal((await postJson(address.port, "/api/notifications/test", { endpoint: "https://fcm.googleapis.com/device-a" })).status, 403);
    assert.equal((await postJson(address.port, "/api/notifications/test", { endpoint: "https://fcm.googleapis.com/device-a" }, {
      ...ownerHeaders, "sec-fetch-site": "cross-site",
    })).status, 403);
    assert.equal((await postJson(address.port, "/api/notifications/test", { endpoint: 12 }, ownerHeaders)).status, 400);

    const accepted = await postJson(address.port, "/api/notifications/test", {
      endpoint: "https://fcm.googleapis.com/device-a",
    }, ownerHeaders);
    assert.equal(accepted.status, 202);
    assert.deepEqual(sentEndpoints, ["https://fcm.googleapis.com/device-a"]);
    testResult = "rate-limited";
    assert.equal((await postJson(address.port, "/api/notifications/test", {
      endpoint: "https://fcm.googleapis.com/device-a",
    }, ownerHeaders)).status, 429);
  } finally { await panel.close(); }
});

test("host-control routes require the panel owner and expose polling, switching and acknowledgements", async () => {
  const calls: string[] = [];
  const stub = hostControlStub();
  const hostControl: UbuntuPanelOptions["hostControl"] = {
    snapshot: stub.snapshot,
    async requestSwitch(target) { calls.push(`switch:${target}`); return stub.snapshot(); },
    async pollWindows() { calls.push("poll:windows"); return stub.snapshot(); },
    async acknowledgeStopped(host, transitionId) { calls.push(`stopped:${host}:${transitionId}`); return stub.snapshot(); },
    async acknowledgeStarted(host, transitionId) { calls.push(`started:${host}:${transitionId}`); return stub.snapshot(); },
  };
  const panel = await startUbuntuPanel({ port: 0, origin, ownerLogin: "owner@example.com", desktopPort: 6089,
    assets: new Map(), hostControl, snapshot: () => ({}), onViewingChanged() {},
  });
  try {
    const address = panel.address;
    assert.ok(address && typeof address !== "string");
    assert.equal((await get(address.port, "/api/host-control?host=windows")).status, 403);
    assert.equal((await postJson(address.port, "/api/host-control/switch", { target: "windows" })).status, 403);
    assert.equal((await postJson(address.port, "/api/host-control/switch", { target: "windows" }, {
      ...ownerHeaders, "sec-fetch-site": "cross-site",
    })).status, 403);

    const invalidPoll = await get(address.port, "/api/host-control?host=ubuntu", ownerHeaders);
    assert.equal(invalidPoll.status, 400);
    const poll = await get(address.port, "/api/host-control?host=windows", ownerHeaders);
    assert.equal(poll.status, 200);
    assert.equal(JSON.parse(poll.body).activeHost, "ubuntu");

    const switched = await postJson(address.port, "/api/host-control/switch", { target: "windows" }, ownerHeaders);
    assert.equal(switched.status, 200);
    assert.equal((await postJson(address.port, "/api/host-control/switch", { target: "mac" }, ownerHeaders)).status, 400);
    assert.equal((await postJson(address.port, "/api/host-control/stopped", {
      host: "ubuntu", transitionId: "transition-1",
    }, ownerHeaders)).status, 400);
    assert.equal((await postJson(address.port, "/api/host-control/stopped", {
      host: "windows", transitionId: "transition-1",
    }, ownerHeaders)).status, 200);
    assert.equal((await postJson(address.port, "/api/host-control/started", {
      host: "windows", transitionId: "transition-1",
    }, ownerHeaders)).status, 200);
    assert.equal((await postJson(address.port, "/api/host-control/switch", { target: "windows" }, {
      ...ownerHeaders, "content-type": "text/plain",
    })).status, 415);
    assert.deepEqual(calls, [
      "poll:windows", "switch:windows", "stopped:windows:transition-1", "started:windows:transition-1",
    ]);
  } finally { await panel.close(); }
});

test("the Hunt endpoint requires an account key and changes only that account", async () => {
  const first = huntAccountKey("Conta A");
  const second = huntAccountKey("Conta B");
  const modes: Record<string, "xp" | "outland" | "gold" | "manual"> = { [first]: "xp", [second]: "xp" };
  const stub = hostControlStub();
  const snapshot = () => ({ ...stub.snapshot(), pokeIdleHuntModes: { ...modes } });
  const hostControl: UbuntuPanelOptions["hostControl"] = {
    ...stub, snapshot,
    async setPokeIdleAutoHuntMode(key, value) { modes[key] = value; return snapshot(); },
  };
  const panel = await startUbuntuPanel({ port: 0, origin, ownerLogin: "owner@example.com", desktopPort: 6089,
    assets: new Map(), hostControl, snapshot: () => ({}), onViewingChanged() {},
  });
  try {
    const address = panel.address;
    assert.ok(address && typeof address !== "string");
    for (const criterion of ["outland", "gold", "manual", "xp"] as const) {
      const response = await postJson(address.port, "/api/host-control/hunt", { key: first, mode: criterion }, ownerHeaders);
      assert.equal(response.status, 200);
      assert.deepEqual(JSON.parse(response.body).pokeIdleHuntModes, { [first]: criterion, [second]: "xp" });
    }
    assert.equal((await postJson(address.port, "/api/host-control/hunt", { mode: "gold" }, ownerHeaders)).status, 400);
    assert.equal((await postJson(address.port, "/api/host-control/hunt", { mode: "invalid" }, ownerHeaders)).status, 400);
  } finally { await panel.close(); }
});

test("the shared PokéIdle pass endpoint validates and stores the enabled state and time", async () => {
  let schedule = { enabled: true, time: "16:00" };
  const stub = hostControlStub();
  const snapshot = () => ({ ...stub.snapshot(), pokeIdlePassSchedule: schedule });
  const hostControl: UbuntuPanelOptions["hostControl"] = {
    ...stub, snapshot,
    async setPokeIdlePassSchedule(next) { schedule = next; return snapshot(); },
  };
  const panel = await startUbuntuPanel({ port: 0, origin, ownerLogin: "owner@example.com", desktopPort: 6089,
    assets: new Map(), hostControl, snapshot: () => ({}), onViewingChanged() {},
  });
  try {
    const address = panel.address;
    assert.ok(address && typeof address !== "string");
    const response = await postJson(address.port, "/api/host-control/pokeidle-pass", {
      schedule: { enabled: false, time: "18:45" },
    }, ownerHeaders);
    assert.equal(response.status, 200);
    assert.deepEqual(JSON.parse(response.body).pokeIdlePassSchedule, { enabled: false, time: "18:45" });
    assert.equal((await postJson(address.port, "/api/host-control/pokeidle-pass", {
      schedule: { enabled: true, time: "24:00" },
    }, ownerHeaders)).status, 400);
  } finally { await panel.close(); }
});

test("the shared Grand Line daily reward endpoint validates its schedule", async () => {
  let schedule = { enabled: true, time: "01:00" };
  const stub = hostControlStub();
  const hostControl: UbuntuPanelOptions["hostControl"] = {
    ...stub,
    snapshot: () => ({ ...stub.snapshot(), grandLineDailyRewardSchedule: schedule }),
    async setGrandLineDailyRewardSchedule(next) { schedule = next; return { ...stub.snapshot(), grandLineDailyRewardSchedule: schedule }; },
  };
  const panel = await startUbuntuPanel({ port: 0, origin, ownerLogin: "owner@example.com", desktopPort: 6089,
    assets: new Map(), hostControl, snapshot: () => ({}), onViewingChanged() {},
  });
  try {
    const address = panel.address;
    assert.ok(address && typeof address !== "string");
    const response = await postJson(address.port, "/api/host-control/grandline-daily-reward", {
      schedule: { enabled: true, time: "01:00" },
    }, ownerHeaders);
    assert.equal(response.status, 200);
    assert.deepEqual(JSON.parse(response.body).grandLineDailyRewardSchedule, { enabled: true, time: "01:00" });
    assert.equal((await postJson(address.port, "/api/host-control/grandline-daily-reward", {
      schedule: { enabled: true, time: "25:00" },
    }, ownerHeaders)).status, 400);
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
    assets: new Map(), hostControl: hostControlStub(), snapshot: () => ({}), onViewingChanged() {},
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
    assets: new Map(), hostControl: hostControlStub(), snapshot: () => ({}), onViewingChanged(value) { changes.push(value); if (!value) disconnected(); },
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



test("library synchronization requires the owner and validates revisions and payloads", async () => {
  const { libraryRevision } = await import("../src/main/runtime/game-library-sync.js");
  let groups = [{ id: "g", name: "Jogo", url: "https://example.com/", accounts: [{ id: "a", name: "Conta" }] }];
  const panel = await startUbuntuPanel({ port: 0, origin, ownerLogin: "owner@example.com", desktopPort: 6089,
    assets: new Map(), hostControl: hostControlStub(), snapshot: () => ({}), onViewingChanged() {},
    librarySync: {
      snapshot: () => groups,
      async apply(revision, next) {
        if (revision !== libraryRevision(groups)) throw new Error("Revisão desatualizada.");
        groups = next; return groups;
      },
    },
  });
  try {
    const address = panel.address;
    assert.ok(address && typeof address !== "string");
    assert.equal((await get(address.port, "/api/library-sync")).status, 403);
    assert.equal((await postJson(address.port, "/api/library-sync", {})).status, 403);
    const initial = JSON.parse((await get(address.port, "/api/library-sync", ownerHeaders)).body);
    assert.equal(initial.revision, libraryRevision(groups));
    assert.equal((await postJson(address.port, "/api/library-sync", { revision: "0".repeat(64), groups }, ownerHeaders)).status, 409);
    assert.equal((await postJson(address.port, "/api/library-sync", { revision: initial.revision, groups: [{}] }, ownerHeaders)).status, 409);
    const updated = await postJson(address.port, "/api/library-sync", { revision: initial.revision,
      groups: [{ ...groups[0], accounts: [...groups[0]!.accounts, { id: "b", name: "Outra" }] }] }, ownerHeaders);
    assert.equal(updated.status, 200);
    assert.equal(JSON.parse(updated.body).groups[0].accounts.length, 2);
    assert.equal((await postJson(address.port, "/api/library-sync", { revision: initial.revision, groups }, ownerHeaders)).status, 409);
  } finally { await panel.close(); }
});
