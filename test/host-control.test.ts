import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { huntAccountKey } from "../src/main/games/pokeidle-hunt-sync.js";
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

test("upgrading removes the obsolete global Hunt setting and preserves individual criteria", async () => {
  const directory = await mkdtemp(join(tmpdir(), "idle-francis-hunt-upgrade-"));
  const path = join(directory, "host-control.json");
  try {
    const record = await new HostControlFileStore(path).load();
    const first = huntAccountKey("Conta A");
    const second = huntAccountKey("Conta B");
    const previousRecord: Record<string, unknown> = { ...record, pokeIdleAutoHuntMode: "manual", pokeIdleHuntModes: {
      [first]: "outland",
      [second]: "xp",
    } };
    delete previousRecord.pokeIdlePassSchedule;
    await writeFile(path, JSON.stringify(previousRecord));
    const coordinator = new UbuntuHostControlCoordinator(new HostControlFileStore(path), actions([]));
    try {
      assert.deepEqual((await coordinator.initialize(false)).pokeIdleHuntModes, { [first]: "outland", [second]: "xp" });
      assert.deepEqual(coordinator.snapshot().pokeIdlePassSchedule, { enabled: true, time: "16:00" });
      assert.deepEqual((await coordinator.setPokeIdleAutoHuntMode(first, "gold")).pokeIdleHuntModes, { [first]: "gold", [second]: "xp" });
      const stored = await new HostControlFileStore(path).load();
      assert.deepEqual(stored.pokeIdleHuntModes, { [first]: "gold", [second]: "xp" });
      assert.equal("pokeIdleAutoHuntMode" in stored, false);
    } finally { coordinator.stop(); }
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test("preserves the configured shared pass time when the Ubuntu control service restarts", async () => {
  const directory = await mkdtemp(join(tmpdir(), "idle-francis-pass-schedule-"));
  const path = join(directory, "host-control.json");
  const original = new HostControlFileStore(path);
  const coordinator = new UbuntuHostControlCoordinator(original, actions([]));
  try {
    await original.load();
    await original.setPokeIdlePassSchedule({ enabled: true, time: "20:00" });
    await coordinator.initialize(false);
    assert.deepEqual(coordinator.snapshot().pokeIdlePassSchedule, { enabled: true, time: "20:00" });
    assert.deepEqual((await new HostControlFileStore(path).load()).pokeIdlePassSchedule, { enabled: true, time: "20:00" });
  } finally {
    coordinator.stop();
    await rm(directory, { recursive: true, force: true });
  }
});

test("each Hunt criterion is persisted on Ubuntu and propagated to Windows on polling", async () => {
  const directory = await mkdtemp(join(tmpdir(), "idle-francis-global-hunt-"));
  const path = join(directory, "host-control.json");
  const first = huntAccountKey("Conta A");
  const second = huntAccountKey("Conta B");
  const accounts = () => [{ key: first, mode: "outland" as const }, { key: second, mode: "xp" as const }];
  let applied = {};
  const coordinator = new UbuntuHostControlCoordinator(
    new HostControlFileStore(path), actions([]), Date.now, () => [], (modes) => { applied = modes; }, accounts,
  );
  let windowsModes = {};
  let windowsPassSchedule = { enabled: true, time: "16:00" };
  const transport: HostControlTransport = {
    async poll() { return coordinator.pollWindows([], accounts()); },
    async setPokeIdleAutoHuntMode(key, mode) { return coordinator.setPokeIdleAutoHuntMode(key, mode); },
    async setPokeIdlePassSchedule(schedule) { return coordinator.setPokeIdlePassSchedule(schedule); },
    async requestSwitch(target) { return coordinator.requestSwitch(target); },
    async acknowledgeStopped(id) { return coordinator.acknowledgeStopped("windows", id); },
    async acknowledgeStarted(id) { return coordinator.acknowledgeStarted("windows", id); },
  };
  const windows = new WindowsHostControlAgent(transport, actions([]), false, 2_000, Date.now,
    () => [], (modes) => { windowsModes = modes; }, accounts,
    (schedule) => { windowsPassSchedule = schedule; });
  try {
    await coordinator.initialize(false);
    await windows.synchronize();
    assert.deepEqual(windowsModes, { [first]: "outland", [second]: "xp" });
    assert.deepEqual(windowsPassSchedule, { enabled: true, time: "16:00" });
    await windows.setPokeIdlePassSchedule({ enabled: false, time: "17:45" });
    assert.deepEqual(windowsPassSchedule, { enabled: false, time: "17:45" });
    await coordinator.setPokeIdlePassSchedule({ enabled: true, time: "18:10" });
    await windows.synchronize();
    assert.deepEqual(windowsPassSchedule, { enabled: true, time: "18:10" });
    await windows.setPokeIdleAutoHuntMode(first, "gold");
    assert.deepEqual(applied, { [first]: "gold", [second]: "xp" });
    assert.deepEqual(windowsModes, applied);
    await coordinator.setPokeIdleAutoHuntMode(second, "manual");
    await windows.synchronize();
    assert.deepEqual(windowsModes, { [first]: "gold", [second]: "manual" });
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
      pokeIdlePassSchedule: { enabled: true, time: "16:00" },
      grandLineDailyRewardSchedule: { enabled: true, time: "01:00" },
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

test("Ubuntu completes a Windows handoff when Windows is offline", async () => {
  const directory = await mkdtemp(join(tmpdir(), "idle-francis-host-offline-"));
  const calls: string[] = [];
  let now = 10_000;
  const coordinator = new UbuntuHostControlCoordinator(
    new HostControlFileStore(join(directory, "host-control.json")), actions(calls), () => now,
  );
  try {
    await coordinator.initialize(false);
    await coordinator.pollWindows([]);
    now += UbuntuHostControlCoordinator.WINDOWS_OFFLINE_TIMEOUT_MS;
    const state = await coordinator.requestSwitch("windows");
    assert.equal(state.phase, "starting");
    assert.equal(state.activeHost, "windows");
    assert.deepEqual(calls, ["stop"]);
  } finally {
    coordinator.stop();
    await rm(directory, { recursive: true, force: true });
  }
});

test("Ubuntu does not auto-complete a handoff while Windows is still online", async () => {
  const directory = await mkdtemp(join(tmpdir(), "idle-francis-host-online-"));
  let now = 10_000;
  const coordinator = new UbuntuHostControlCoordinator(
    new HostControlFileStore(join(directory, "host-control.json")), actions([]), () => now,
  );
  try {
    await coordinator.initialize(false);
    await coordinator.pollWindows([]);
    let state = await coordinator.requestSwitch("windows");
    state = await coordinator.acknowledgeStarted("windows", state.transition!.id);
    assert.equal(state.phase, "active");
    await coordinator.pollWindows([]);
    state = await coordinator.requestSwitch("ubuntu");
    assert.equal(state.phase, "stopping");
    now += UbuntuHostControlCoordinator.WINDOWS_OFFLINE_TIMEOUT_MS - 1;
    assert.equal((await coordinator.synchronize()).phase, "stopping");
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
