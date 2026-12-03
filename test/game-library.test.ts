import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { GameLibrary } from "../src/main/games/game-library.js";

test("game groups keep one URL and persist multiple independent accounts", async () => {
  const directory = await mkdtemp(join(tmpdir(), "idle-francis-library-"));

  try {
    const library = new GameLibrary(join(directory, "games.json"));
    await library.load();
    const group = await library.createGroup("PokéIdle", "https://example.com/game");
    const first = await library.createAccount(group.id, "Conta principal");
    const second = await library.createAccount(group.id, "Conta secundária");

    const reloaded = new GameLibrary(join(directory, "games.json"));
    await reloaded.load();

    assert.deepEqual(reloaded.snapshot(), [{ ...group, accounts: [first, second] }]);
    assert.notEqual(first.id, second.id);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("game groups reject non-web addresses and account updates stay within their group", async () => {
  const directory = await mkdtemp(join(tmpdir(), "idle-francis-library-"));

  try {
    const library = new GameLibrary(join(directory, "games.json"));
    await library.load();
    await assert.rejects(library.createGroup("Jogo", "file:///tmp/game.html"), /http or https/);

    const group = await library.createGroup("Idleverse", "https://example.com");
    const account = await library.createAccount(group.id, "Conta A");
    const renamed = await library.renameAccount(group.id, account.id, "Conta B");

    assert.equal(renamed.name, "Conta B");
    await assert.rejects(library.renameAccount("missing", account.id, "Invasão"), /not found/);
    await library.deleteGroup(group.id);
    assert.deepEqual(library.snapshot(), []);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("PokéIdle background mode is stored with its account", async () => {
  const directory = await mkdtemp(join(tmpdir(), "idle-francis-library-"));

  try {
    const library = new GameLibrary(join(directory, "games.json"));
    await library.load();
    const group = await library.createGroup("PokéIdle", "https://pokeidle.io/app");
    const account = await library.createAccount(group.id, "Principal");
    assert.equal(account.backgroundMode, "ultra");
    await library.setBackgroundMode(group.id, account.id, "economy");

    const reloaded = new GameLibrary(join(directory, "games.json"));
    await reloaded.load();
    assert.equal(reloaded.snapshot()[0]?.accounts[0]?.backgroundMode, "economy");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
