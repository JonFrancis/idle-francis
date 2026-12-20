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
