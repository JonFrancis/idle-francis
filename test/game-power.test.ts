import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { HostControlFileStore, UbuntuHostControlCoordinator, WindowsHostControlAgent, type HostControlActions, type HostControlTransport } from "../src/main/runtime/host-control.js";

const ubuntuGame = `g:${"a".repeat(64)}`;
const windowsGame = `g:${"b".repeat(64)}`;

test("power stops only the selected game, persists across restart and explicitly resumes", async () => {
  const directory = await mkdtemp(join(tmpdir(), "idle-francis-power-"));
  const file = join(directory, "host-control.json");
  const calls: string[] = [];
  const actions: HostControlActions = {
    async stopAllGameSessions() { throw new Error("unexpected"); },
    async startAllGameSessions() { throw new Error("unexpected"); },
    async stopGameGroupSessions(key) { calls.push("stop:" + key); },
    async startGameGroupSessions(key) { calls.push("start:" + key); },
    async startAssignedGameSessions() {},
  };
  const store = new HostControlFileStore(file);
  const coordinator = new UbuntuHostControlCoordinator(store, actions, Date.now, () => [ubuntuGame, windowsGame]);
  try {
    await coordinator.initialize(false);
    await coordinator.pollWindows([ubuntuGame, windowsGame]);
    await store.requestGameSwitch(windowsGame, "windows");
    const transition = store.snapshot().transition!;
    await store.acknowledgeStopped("ubuntu", transition.id);
    await store.acknowledgeStarted("windows", transition.id);
    await coordinator.setGamePower(ubuntuGame, false);
    await coordinator.synchronize();
    assert.deepEqual(calls, ["stop:" + ubuntuGame]);
    assert.equal(store.canStartSessions("ubuntu", ubuntuGame), false);
    assert.equal(store.canStartSessions("windows", windowsGame), true);
    const reloaded = new HostControlFileStore(file);
    await reloaded.load();
    assert.equal(reloaded.canStartSessions("ubuntu", ubuntuGame), false);
    assert.equal(reloaded.snapshot().gamePower?.[ubuntuGame]?.pending, false);
    await coordinator.setGamePower(ubuntuGame, true);
    await coordinator.synchronize();
    assert.deepEqual(calls, ["stop:" + ubuntuGame, "start:" + ubuntuGame]);
    assert.equal(store.canStartSessions("ubuntu", ubuntuGame), true);
  } finally {
    coordinator.stop();
    await rm(directory, { recursive: true, force: true });
  }
});

test("Windows applies and acknowledges power commands only for its assigned games", async () => {
  const directory = await mkdtemp(join(tmpdir(), "idle-francis-power-"));
  const store = new HostControlFileStore(join(directory, "host-control.json"));
  const calls: string[] = [];
  const actions: HostControlActions = {
    async stopAllGameSessions() {}, async startAllGameSessions() {},
    async stopGameGroupSessions(key) { calls.push("stop:" + key); },
    async startGameGroupSessions(key) { calls.push("start:" + key); },
  };
  const coordinator = new UbuntuHostControlCoordinator(store, actions, Date.now, () => [ubuntuGame, windowsGame]);
  let agent: WindowsHostControlAgent | undefined;
  try {
    await coordinator.initialize(false);
    await coordinator.pollWindows([ubuntuGame, windowsGame]);
    await store.requestGameSwitch(windowsGame, "windows");
    const transition = store.snapshot().transition!;
    await store.acknowledgeStopped("ubuntu", transition.id);
    await store.acknowledgeStarted("windows", transition.id);
    const transport: HostControlTransport = {
      async poll() { return coordinator.snapshot(); },
      async requestSwitch(target) { return coordinator.requestSwitch(target); },
      async setGamePower(key, enabled) { return coordinator.setGamePower(key, enabled); },
      async acknowledgeGamePower(key, id) { return coordinator.acknowledgeGamePower("windows", key, id); },
      async acknowledgeStopped(id) { return coordinator.acknowledgeStopped("windows", id); },
      async acknowledgeStarted(id) { return coordinator.acknowledgeStarted("windows", id); },
    };
    agent = new WindowsHostControlAgent(transport, actions, false);
    await agent.synchronize();
    await agent.setGamePower(windowsGame, false);
    assert.deepEqual(calls, ["stop:" + windowsGame]);
    assert.equal(agent.canStartSessions(windowsGame), false);
    assert.equal(store.snapshot().gamePower?.[windowsGame]?.pending, false);
    await agent.setGamePower(windowsGame, true);
    assert.deepEqual(calls, ["stop:" + windowsGame, "start:" + windowsGame]);
    assert.equal(agent.canStartSessions(windowsGame), true);
  } finally {
    agent?.stop();
    coordinator.stop();
    await rm(directory, { recursive: true, force: true });
  }
});


test("a pending power command can be reversed and stale acknowledgements are rejected", async () => {
  const directory = await mkdtemp(join(tmpdir(), "idle-francis-power-"));
  try {
    const store = new HostControlFileStore(join(directory, "host-control.json"));
    await store.load();
    await store.reportGameKeys("ubuntu", [ubuntuGame]);
    await store.setGamePower(ubuntuGame, false);
    const stopId = store.snapshot().gamePower![ubuntuGame]!.id;
    await store.acknowledgeGamePower("ubuntu", ubuntuGame, stopId);
    await store.setGamePower(ubuntuGame, true);
    const startId = store.snapshot().gamePower![ubuntuGame]!.id;
    await store.setGamePower(ubuntuGame, false);
    await assert.rejects(store.acknowledgeGamePower("ubuntu", ubuntuGame, startId));
    assert.equal(store.canStartSessions("ubuntu", ubuntuGame), false);
  } finally { await rm(directory, { recursive: true, force: true }); }
});
