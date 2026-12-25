import assert from "node:assert/strict";
import test from "node:test";
import { HttpHostControlClient } from "../src/main/runtime/remote-host-control.js";

test("accepts a game-specific transition while the default host stays unchanged", async () => {
  const gameKey = `g:${"a".repeat(64)}`;
  const status = {
    connected: true,
    activeHost: "ubuntu",
    phase: "starting",
    transition: { id: "game-transition", fromHost: "ubuntu", toHost: "windows", gameKey },
    hosts: { ubuntu: true, windows: true },
    error: null,
    gameHosts: { [gameKey]: "windows" },
    gameKeys: { ubuntu: [gameKey], windows: [gameKey] },
    allGamesOnHost: { ubuntu: false, windows: false },
  };
  const client = new HttpHostControlClient("https://idle-francis.test.ts.net", async () =>
    new Response(JSON.stringify(status), { status: 200, headers: { "content-type": "application/json" } }));

  assert.deepEqual(await client.requestGameSwitch(gameKey, "windows"), status);
});

test("sends the shared pass schedule to the Ubuntu authority", async () => {
  let requestUrl = "";
  let requestBody = "";
  const status = {
    connected: true,
    activeHost: "ubuntu",
    phase: "active",
    transition: null,
    hosts: { ubuntu: true, windows: true },
    error: null,
    pokeIdlePassSchedule: { enabled: false, time: "18:45" },
  };
  const client = new HttpHostControlClient("https://idle-francis.test.ts.net", async (input, init) => {
    requestUrl = String(input);
    requestBody = String(init?.body ?? "");
    return new Response(JSON.stringify(status), { status: 200, headers: { "content-type": "application/json" } });
  });

  assert.deepEqual(await client.setPokeIdlePassSchedule({ enabled: false, time: "18:45" }), status);
  assert.equal(requestUrl, "https://idle-francis.test.ts.net/api/host-control/pokeidle-pass");
  assert.deepEqual(JSON.parse(requestBody), { schedule: { enabled: false, time: "18:45" } });
});

test("sends the Grand Line daily reward schedule to the Ubuntu authority", async () => {
  let requestUrl = "";
  let requestBody = "";
  const status = {
    connected: true, activeHost: "ubuntu", phase: "active", transition: null,
    hosts: { ubuntu: true, windows: true }, error: null,
    grandLineDailyRewardSchedule: { enabled: true, time: "01:00" },
  };
  const client = new HttpHostControlClient("https://idle-francis.test.ts.net", async (input, init) => {
    requestUrl = String(input);
    requestBody = String(init?.body ?? "");
    return new Response(JSON.stringify(status), { status: 200, headers: { "content-type": "application/json" } });
  });
  assert.deepEqual(await client.setGrandLineDailyRewardSchedule({ enabled: true, time: "01:00" }), status);
  assert.equal(requestUrl, "https://idle-francis.test.ts.net/api/host-control/grandline-daily-reward");
  assert.deepEqual(JSON.parse(requestBody), { schedule: { enabled: true, time: "01:00" } });
});
