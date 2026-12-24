import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { AppPreferencesStore } from "../src/main/runtime/app-preferences.js";

test("new packaged Windows preferences enable login startup by default", async () => {
  const directory = await mkdtemp(join(tmpdir(), "idle-francis-windows-preferences-"));
  try {
    const store = new AppPreferencesStore(join(directory, "settings.json"), "win32", true);
    assert.deepEqual(await store.load(), {
      launchAtSystemStartup: true,
      restoreGameSessions: false,
      globalEconomy: true,
      mutedAccountIds: [],
    });
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test("existing packaged Windows preferences migrate once and retain later opt-out", async () => {
  const directory = await mkdtemp(join(tmpdir(), "idle-francis-windows-migration-"));
  try {
    const filePath = join(directory, "settings.json");
    await writeFile(filePath, JSON.stringify({
      launchAtSystemStartup: false,
      restoreGameSessions: true,
      globalEconomy: false,
    }));
    const upgraded = new AppPreferencesStore(filePath, "win32", true);
    assert.deepEqual(await upgraded.load(), {
      launchAtSystemStartup: true,
      restoreGameSessions: true,
      globalEconomy: false,
      mutedAccountIds: [],
    });
    assert.equal(JSON.parse(await readFile(filePath, "utf8")).settingsVersion, 2);

    await upgraded.update({ launchAtSystemStartup: false, mutedAccountIds: ["muted-account"] });
    const restarted = new AppPreferencesStore(filePath, "win32", true);
    assert.deepEqual(await restarted.load(), {
      launchAtSystemStartup: false,
      restoreGameSessions: true,
      globalEconomy: false,
      mutedAccountIds: ["muted-account"],
    });
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test("Ubuntu preserves the startup preference from an older settings file", async () => {
  const directory = await mkdtemp(join(tmpdir(), "idle-francis-linux-migration-"));
  try {
    const filePath = join(directory, "settings.json");
    await writeFile(filePath, JSON.stringify({
      launchAtSystemStartup: false,
      restoreGameSessions: true,
      globalEconomy: true,
    }));
    const store = new AppPreferencesStore(filePath, "linux");
    assert.equal((await store.load()).launchAtSystemStartup, false);
    assert.equal(JSON.parse(await readFile(filePath, "utf8")).settingsVersion, 2);
  } finally { await rm(directory, { recursive: true, force: true }); }
});
