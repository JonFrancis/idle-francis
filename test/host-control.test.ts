import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  HostControlFileStore,
  UbuntuHostControlCoordinator,
  WindowsHostControlAgent,
  type HostControlActions,
  type HostControlStatus,
  type HostControlTransport,
} from "../src/main/runtime/host-control.js";

function status(input: Partial<HostControlStatus> = {}): HostControlStatus {
  return {
    connected: true,
    activeHost: "ubuntu",
    phase: "active",
    transition: null,
    hosts: { ubuntu: true, windows: false },
    error: null,
    ...input,
  };
}

function actions(calls: string[]): HostControlActions {
  return {
    async stopAllGameSessions() { calls.push("stop"); },
    async startAllGameSessions() { calls.push("start"); },
  };
}

test("Hunt criteria are shared per account without overwriting other accounts or stale local defaults", async () => {
  const directory = await mkdtemp(join(tmpdir(), "idle-francis-global-hunt-"));
  const path = join(directory, "host-control.json");
  const first = `h:${"a".repeat(64)}`;
  const second = `h:${"b".repeat(64)}`;
  let applied: Record<string, string> = {};
  const coordinator = new UbuntuHostControlCoordinator(
    new HostControlFileStore(path), actions([]), Date.now, () => [], (modes) => { applied = modes; },
    () => [{ key: first, mode: "outland" }, { key: second, mode: "xp" }],
  );
  let windowsModes: Record<string, string> = {};
  const transport: HostControlTransport = {
    async poll(_keys, accounts) { return coordinator.pollWindows([], accounts); },
    async setPokeIdleAutoHuntMode(key, mode) { return coordinator.setPokeIdleAutoHuntMode(key, mode); },
    async requestSwitch(target) { return coordinator.requestSwitch(target); },
    async acknowledgeStopped(id) { return coordinator.acknowledgeStopped("windows", id); },
    async acknowledgeStarted(id) { return coordinator.acknowledgeStarted("windows", id); },
  };
  const windows = new WindowsHostControlAgent(transport, actions([]), false, 2_000, Date.now,
    () => [], (modes) => { windowsModes = modes; }, () => [{ key: first, mode: "xp" }, { key: second, mode: "outland" }]);
  try {
    await coordinator.initialize(false);
    await windows.synchronize();
    assert.deepEqual(windowsModes, { [first]: "outland", [second]: "xp" });
    await windows.setPokeIdleAutoHuntMode(second, "gold");
    assert.equal(applied[second], "gold");
    assert.equal(applied[first], "outland");
    await coordinator.setPokeIdleAutoHuntMode(first, "manual");
    await windows.synchronize();
    assert.deepEqual(windowsModes, { [first]: "manual", [second]: "gold" });
    assert.deepEqual((await new HostControlFileStore(path).load()).pokeIdleHuntModes, windowsModes);
  } finally {
    windows.stop();
    coordinator.stop();
    await rm(directory, { recursive: true, force: true });
  }
});

test("host control persists a two-step handoff and rejects stale acknowledgements", async () => {
  const directory = await mkdtemp(join(tmpdir(), "idle-francis-host-control-"));
  try {
    const filePath = join(directory, "host-control.json");
    const store = new HostControlFileStore(filePath);
    assert.deepEqual(await store.load(), {
      version: 2, revision: 1, phase: "active", activeHost: "ubuntu", transition: null, lastTransitionId: null, lastTransitionHost: null,
      gameHosts: {}, gameKeys: { ubuntu: [], windows: [] }, knownHosts: { ubuntu: true, windows: false }, batch: null,
    });

    const [first, repeated] = await Promise.all([store.requestSwitch("windows"), store.requestSwitch("windows")]);
    assert.equal(first.phase, "stopping");
    assert.equal(repeated.transition?.id, first.transition?.id);
    assert.equal(store.canStartSessions("ubuntu"), false);
    assert.equal(store.canStartSessions("windows"), false);
    const transitionId = first.transition!.id;
    await assert.rejects(store.acknowledgeStopped("windows", transitionId), /confirmação de parada/);

    const starting = await store.acknowledgeStopped("ubuntu", transitionId);
    assert.equal(starting.phase, "starting");
    assert.equal(starting.activeHost, "windows");
    assert.equal(store.canStartSessions("windows"), false);
    assert.equal((await store.acknowledgeStopped("ubuntu", transitionId)).phase, "starting");

    const active = await store.acknowledgeStarted("windows", transitionId);
    assert.equal(active.phase, "active");
    assert.equal(active.activeHost, "windows");
    assert.equal(store.canStartSessions("windows"), true);
    await assert.rejects(store.acknowledgeStarted("ubuntu", transitionId), /confirmação de inicialização/);
    const reloaded = new HostControlFileStore(filePath);
    assert.deepEqual(await reloaded.load(), active);
    assert.deepEqual(JSON.parse(await readFile(filePath, "utf8")), active);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("legacy host-control files migrate without changing the default computer", async () => {
  const directory = await mkdtemp(join(tmpdir(), "idle-francis-host-control-"));
  try {
    const filePath = join(directory, "host-control.json");
    await writeFile(filePath, JSON.stringify({
      version: 1, revision: 8, phase: "active", activeHost: "windows", transition: null, lastTransitionId: "old-transition",
    }));
    const store = new HostControlFileStore(filePath);
    const migrated = await store.load();
    assert.equal(migrated.version, 2);
    assert.equal(migrated.activeHost, "windows");
    assert.deepEqual(migrated.gameHosts, {});
    assert.equal(migrated.lastTransitionHost, "windows");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("moving one game keeps the other on its computer and confirms stop before start", async () => {
  const directory = await mkdtemp(join(tmpdir(), "idle-francis-host-control-"));
  const firstGame = `g:${"a".repeat(64)}`;
  const secondGame = `g:${"b".repeat(64)}`;
  let now = 10_000;
  const ubuntuCalls: string[] = [];
  const windowsCalls: string[] = [];
  const groupActions = (calls: string[]): HostControlActions => ({
    async stopAllGameSessions() { calls.push("stop-all"); },
    async startAllGameSessions() { calls.push("start-all"); },
    async stopGameGroupSessions(gameKey) { calls.push(`stop:${gameKey}`); },
    async startGameGroupSessions(gameKey) { calls.push(`start:${gameKey}`); },
  });
  const coordinator = new UbuntuHostControlCoordinator(
    new HostControlFileStore(join(directory, "host-control.json")), groupActions(ubuntuCalls), () => now,
    () => [firstGame, secondGame],
  );
  try {
    await coordinator.initialize(false);
    await coordinator.reportWindowsGameKeys([firstGame, secondGame]);
    const pending = await coordinator.requestGameSwitch(firstGame, "windows");
    assert.equal(pending.phase, "starting");
    assert.equal(pending.activeHost, "ubuntu");
    assert.equal(pending.transition?.gameKey, firstGame);
    assert.equal(pending.gameHosts?.[firstGame], "windows");
    assert.equal(pending.gameHosts?.[secondGame], "ubuntu");
    assert.deepEqual(ubuntuCalls, [`stop:${firstGame}`]);

    const transport: HostControlTransport = {
      async poll(gameKeys) { return coordinator.pollWindows(gameKeys); },
      async requestSwitch(target) { return coordinator.requestSwitch(target); },
      async requestGameSwitch(gameKey, target) { return coordinator.requestGameSwitch(gameKey, target); },
      async acknowledgeStopped(id) { return coordinator.acknowledgeStopped("windows", id); },
      async acknowledgeStarted(id) { return coordinator.acknowledgeStarted("windows", id); },
    };
    const windows = new WindowsHostControlAgent(transport, groupActions(windowsCalls), false, 2_000, () => now,
      () => [firstGame, secondGame]);
    await windows.start();
    windows.stop();
    assert.deepEqual(windowsCalls, [`start:${firstGame}`]);
    assert.equal(coordinator.snapshot().phase, "active");
    assert.equal(coordinator.snapshot().activeHost, "ubuntu");
    assert.equal(windows.canStartSessions(firstGame), true);
    assert.equal(windows.canStartSessions(secondGame), false);
    assert.equal(coordinator.canStartSessions("ubuntu", secondGame), true);
  } finally {
    coordinator.stop();
    await rm(directory, { recursive: true, force: true });
  }
});

test("global host change moves registered games one at a time after each stop confirmation", async () => {
  const directory = await mkdtemp(join(tmpdir(), "idle-francis-host-control-"));
  const gameKeys = [`g:${"a".repeat(64)}`, `g:${"b".repeat(64)}`];
  const store = new HostControlFileStore(join(directory, "host-control.json"));
  try {
    await store.load();
    await store.reportGameKeys("ubuntu", gameKeys);
    await store.reportGameKeys("windows", gameKeys);
    let state = await store.requestSwitch("windows");
    assert.equal(state.phase, "stopping");
    for (const gameKey of gameKeys) {
      assert.equal(state.transition?.gameKey, gameKey);
      state = await store.acknowledgeStopped("ubuntu", state.transition!.id);
      assert.equal(state.phase, "starting");
      assert.equal(state.gameHosts[gameKey], "windows");
      state = await store.acknowledgeStarted("windows", state.transition!.id);
    }
    assert.equal(state.phase, "active");
    assert.equal(state.activeHost, "windows");
    assert.deepEqual(state.gameHosts, {});
    assert.equal(state.batch, null);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("Ubuntu stops before yielding and restores all local accounts when it becomes active again", async () => {
  const directory = await mkdtemp(join(tmpdir(), "idle-francis-host-control-"));
  const calls: string[] = [];
  const coordinator = new UbuntuHostControlCoordinator(
    new HostControlFileStore(join(directory, "host-control.json")), actions(calls), () => 10_000,
  );
  try {
    await coordinator.initialize(false);
    assert.equal(coordinator.canStartSessions("ubuntu"), true);
    let state = await coordinator.requestSwitch("windows");
    assert.equal(state.phase, "starting");
    assert.equal(state.activeHost, "windows");
    assert.deepEqual(calls, ["stop"]);
    const windowsTransition = state.transition!.id;
    state = await coordinator.acknowledgeStarted("windows", windowsTransition);
    assert.equal(state.phase, "active");

    state = await coordinator.requestSwitch("ubuntu");
    assert.equal(state.phase, "stopping");
    assert.equal(coordinator.canStartSessions("ubuntu"), false);
    const transitionId = state.transition!.id;
    state = await coordinator.acknowledgeStopped("windows", transitionId);
    assert.equal(state.phase, "active");
    assert.equal(state.activeHost, "ubuntu");
    assert.deepEqual(calls, ["stop", "start"]);
    assert.equal(coordinator.canStartSessions("ubuntu"), true);
  } finally {
    coordinator.stop();
    await rm(directory, { recursive: true, force: true });
  }
});

test("Windows fails closed offline and expires a stale active-host confirmation", async () => {
  let now = 10_000;
  let calls: string[] = [];
  const offline: HostControlTransport = {
    async poll() { throw new Error("offline"); },
    async requestSwitch() { throw new Error("offline"); },
    async acknowledgeStopped() { throw new Error("offline"); },
    async acknowledgeStarted() { throw new Error("offline"); },
  };
  const blocked = new WindowsHostControlAgent(offline, actions(calls), true, 2_000, () => now);
  await blocked.start();
  try {
    assert.equal(blocked.snapshot().connected, false);
    assert.equal(blocked.canStartSessions(), false);
    assert.deepEqual(calls, []);
  } finally { blocked.stop(); }

  const active = status({ activeHost: "windows", hosts: { ubuntu: true, windows: true } });
  const connected: HostControlTransport = {
    async poll() { return active; },
    async requestSwitch() { return active; },
    async acknowledgeStopped() { return active; },
    async acknowledgeStarted() { return active; },
  };
  calls = [];
  const agent = new WindowsHostControlAgent(connected, actions(calls), false, 2_000, () => now);
  await agent.start();
  try {
    assert.equal(agent.canStartSessions(), true);
    now += 3_000;
    assert.equal(agent.snapshot().connected, false);
    assert.equal(agent.canStartSessions(), false);
    assert.deepEqual(calls, []);
  } finally { agent.stop(); }
});

test("Windows starts all accounts for an explicit handoff regardless of startup preference", async () => {
  const transition = { id: "handoff-1", fromHost: "ubuntu" as const, toHost: "windows" as const };
  let current = status({
    activeHost: "windows",
    phase: "starting",
    transition,
    hosts: { ubuntu: true, windows: true },
  });
  const calls: string[] = [];
  const transport: HostControlTransport = {
    async poll() { return current; },
    async requestSwitch() { return current; },
    async acknowledgeStopped() { return current; },
    async acknowledgeStarted(id) {
      assert.equal(id, transition.id);
      calls.push("ack-started");
      current = status({ activeHost: "windows", hosts: { ubuntu: true, windows: true } });
      return current;
    },
  };
  const agent = new WindowsHostControlAgent(transport, actions(calls), true);
  await agent.start();
  try {
    await agent.synchronize();
    assert.deepEqual(calls, ["start", "ack-started"]);
    assert.equal(agent.snapshot().phase, "active");
  } finally { agent.stop(); }
});

test("normal Windows startup restores only when its local preference is enabled", async () => {
  const current = status({ activeHost: "windows", hosts: { ubuntu: true, windows: true } });
  const transport: HostControlTransport = {
    async poll() { return current; },
    async requestSwitch() { return current; },
    async acknowledgeStopped() { return current; },
    async acknowledgeStarted() { return current; },
  };
  const disabledCalls: string[] = [];
  const disabled = new WindowsHostControlAgent(transport, actions(disabledCalls), false);
  await disabled.start();
  disabled.stop();
  assert.deepEqual(disabledCalls, []);

  const enabledCalls: string[] = [];
  const enabled = new WindowsHostControlAgent(transport, actions(enabledCalls), true);
  await enabled.start();
  enabled.stop();
  assert.deepEqual(enabledCalls, ["start"]);
});
