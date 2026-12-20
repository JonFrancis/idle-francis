import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { GameLibrary } from "../src/main/games/game-library.js";
import { AppPreferencesStore } from "../src/main/runtime/app-preferences.js";
import { restoreGameSessions } from "../src/main/runtime/restore-game-sessions.js";
import { RuntimeCoordinator } from "../src/main/runtime/runtime-coordinator.js";
import { buildUbuntuUserService } from "../src/main/runtime/startup-manager.js";

test("global restoration opens all accounts across groups, or none when disabled, ignoring legacy account flags", async () => {
  const directory = await mkdtemp(join(tmpdir(), "idle-francis-restore-"));
  try {
    const preferences = new AppPreferencesStore(join(directory, "settings.json"));
    assert.deepEqual(await preferences.load(), { launchAtSystemStartup: false, restoreGameSessions: false, globalEconomy: true });
    await preferences.update({ restoreGameSessions: true });
    const reloaded = new AppPreferencesStore(join(directory, "settings.json"));
    assert.deepEqual(await reloaded.load(), { launchAtSystemStartup: false, restoreGameSessions: true, globalEconomy: true });

    const library = new GameLibrary(join(directory, "games.json"));
    const group = await library.createGroup("Jogo", "https://example.com");
    const first = await library.createAccount(group.id, "Primeira");
    const second = await library.createAccount(group.id, "Segunda");
    const otherGroup = await library.createGroup("Outro jogo", "https://example.org");
    const third = await library.createAccount(otherGroup.id, "Terceira");
    const legacyGroups = library.snapshot().map((item) => ({
      ...item, accounts: item.accounts.map((account) => ({ ...account, restoreOnLaunch: false })),
    }));
    await writeFile(join(directory, "games.json"), JSON.stringify(legacyGroups));
    const reloadedLibrary = new GameLibrary(join(directory, "games.json"));
    await reloadedLibrary.load();
    const started: string[] = [];
    await restoreGameSessions(false, reloadedLibrary.snapshot(), async (id) => { started.push(id); });
    assert.equal(started.length, 0);
    await restoreGameSessions(true, reloadedLibrary.snapshot(), async (id) => { started.push(id); });
    assert.deepEqual(started, [first.id, second.id, third.id]);
    assert.notEqual(first.id, second.id);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("one failed restored account is reported without preventing the remaining accounts from starting", async () => {
  const runtime = new RuntimeCoordinator("ubuntu", {
    async start(session) { if (session.id === "failed") throw new Error("Network unavailable"); },
    async stop() {},
  });
  for (const id of ["failed", "working", "another"]) runtime.registerSession({ id, kind: "game", label: id });
  await restoreGameSessions(true, [{
    id: "group", name: "Jogo", url: "https://example.com",
    accounts: [
      { id: "failed", name: "Falha" },
      { id: "working", name: "Funciona" },
      { id: "another", name: "Outra conta" },
    ],
  }], (id) => runtime.startSession(id));
  const sessions = runtime.snapshot().sessions;
  assert.equal(sessions[0]?.status, "failed");
  assert.equal(sessions[0]?.error, "Network unavailable");
  assert.equal(sessions[1]?.status, "running");
  assert.equal(sessions[2]?.status, "running");
});

test("Ubuntu startup quotes paths and escapes systemd specifiers", () => {
  const unit = buildUbuntuUserService("/home/player/Idle Francis/electron", "/home/player/100% games", false);
  assert.ok(unit.includes('ExecStart=/usr/bin/xvfb-run -a "/home/player/Idle Francis/electron" "/home/player/100%% games"'));
  assert.ok(unit.includes("Environment=IDLE_FRANCIS_BACKGROUND=1"));
  const managed = buildUbuntuUserService("", "/home/player/app", false,
    "/home/player/current/scripts/ubuntu/run-service.sh", "/home/player/config/panel.env");
  assert.ok(managed.includes("EnvironmentFile=/home/player/config/panel.env\n"));
  assert.ok(managed.includes('ExecStart="/home/player/current/scripts/ubuntu/run-service.sh"'));
  assert.throws(() => buildUbuntuUserService("", "", false, "/launcher", "/config\nOther=value"));
});

test("concurrent local preferences keep both changes after restarting the store", async () => {
  const directory = await mkdtemp(join(tmpdir(), "idle-francis-preferences-"));
  try {
    const store = new AppPreferencesStore(join(directory, "settings.json"));
    await store.load();
    await Promise.all([store.update({ restoreGameSessions: true }), store.update({ globalEconomy: false })]);
    const reloaded = new AppPreferencesStore(join(directory, "settings.json"));
    assert.deepEqual(await reloaded.load(), { launchAtSystemStartup: false, restoreGameSessions: true, globalEconomy: false });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
