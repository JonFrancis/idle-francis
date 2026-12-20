import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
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
    await library.setPokeIdleAutoHuntMode(group.id, account.id, "gold");

    const reloaded = new GameLibrary(join(directory, "games.json"));
    await reloaded.load();
    assert.equal(reloaded.snapshot()[0]?.accounts[0]?.backgroundMode, "economy");
    assert.equal(reloaded.snapshot()[0]?.accounts[0]?.autoHuntMode, "gold");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("legacy XP Hunt preferences migrate to manual or XP while newer criteria remain intact", async () => {
  const directory = await mkdtemp(join(tmpdir(), "idle-francis-library-"));
  const filePath = join(directory, "games.json");
  try {
    await writeFile(filePath, JSON.stringify([{
      id: "pokeidle-group",
      name: "PokéIdle",
      url: "https://pokeidle.io/",
      accounts: [
        { id: "legacy-enabled", name: "XP", autoXpHunt: true },
        { id: "legacy-disabled", name: "Manual", autoXpHunt: false },
        { id: "legacy-unset", name: "Default" },
        { id: "new-outland", name: "Outland", autoHuntMode: "outland", autoXpHunt: false },
      ],
    }]));

    const library = new GameLibrary(filePath);
    await library.load();
    assert.deepEqual(
      library.snapshot()[0]?.accounts.map(({ name, autoHuntMode }) => [name, autoHuntMode]),
      [["XP", "xp"], ["Manual", "manual"], ["Default", "xp"], ["Outland", "outland"]],
    );
    const persisted = JSON.parse(await readFile(filePath, "utf8"));
    assert.equal(persisted[0].accounts.every((account: Record<string, unknown>) => !("autoXpHunt" in account)), true);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("an invalid group update preserves the saved name and address", async () => {
  const directory = await mkdtemp(join(tmpdir(), "idle-francis-library-"));
  try {
    const library = new GameLibrary(join(directory, "games.json"));
    const group = await library.createGroup("Original", "https://example.com");
    await assert.rejects(library.updateGroup(group.id, "Alterado", "file:///game"));
    assert.deepEqual(library.snapshot(), [group]);
    const reloaded = new GameLibrary(join(directory, "games.json"));
    await reloaded.load();
    assert.deepEqual(reloaded.snapshot(), [group]);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("concurrent account creation never bypasses the game limit or loses persisted accounts", async () => {
  const directory = await mkdtemp(join(tmpdir(), "idle-francis-library-"));
  try {
    const library = new GameLibrary(join(directory, "games.json"));
    const group = await library.createGroup("PokéIdle", "https://pokeidle.io");
    const attempts = await Promise.allSettled(Array.from({ length: 5 }, (_, index) => library.createAccount(group.id, `Conta ${index}`)));
    assert.equal(attempts.filter((result) => result.status === "fulfilled").length, 4);
    assert.equal(attempts.filter((result) => result.status === "rejected").length, 1);
    const reloaded = new GameLibrary(join(directory, "games.json"));
    await reloaded.load();
    assert.equal(reloaded.snapshot()[0]?.accounts.length, 4);
    assert.deepEqual(reloaded.snapshot(), library.snapshot());
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
