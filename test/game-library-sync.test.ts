import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { GameLibrary, type GameGroup } from "../src/main/games/game-library.js";
import { libraryRevision, materializeLocal, mergeLibraries, parseSharedLibrary, projectLocal,
  readLibrarySyncState, writeLibrarySyncState } from "../src/main/runtime/game-library-sync.js";

const empty = { base: [], groups: {}, accounts: {} };
const group = (id: string, accounts: string[]): GameGroup => ({
  id, name: "Jogo", url: "https://example.com/", accounts: accounts.map(name => ({ id: name, name })), extensionIds: [],
});

test("initial sync matches local IDs without changing browser partitions and imports missing accounts", () => {
  const remote = [group("ubuntu", ["Ana", "Bia"])];
  const local = [group("windows", ["ana", "Caio"])];
  const projection = projectLocal(local, remote, empty);
  const merged = mergeLibraries([], projection.projected, remote);
  const result = materializeLocal(merged, projection);
  assert.equal(result.local[0]?.id, "windows");
  assert.deepEqual(result.local[0]?.accounts.map(a => a.id), ["ana", "Bia", "Caio"]);
  assert.equal(result.accounts.ana, "Ana");
  assert.equal(merged[0]?.id, "ubuntu");
});

test("new accounts and games propagate in either direction, including after renaming", () => {
  const base = [group("g", ["a"])];
  const local = [group("g", ["a", "b"])];
  const remote = [group("g", ["a", "c"]), { ...group("g2", []), url: "https://other.example/" }];
  const merged = mergeLibraries(base, local, remote);
  assert.deepEqual(merged[0]?.accounts.map(a => a.id), ["a", "c", "b"]);
  assert.equal(merged[1]?.id, "g2");
  const renamed = structuredClone(merged);
  renamed[0]!.accounts[0]!.name = "Novo nome";
  assert.equal(mergeLibraries(merged, renamed, merged)[0]?.accounts[0]?.name, "Novo nome");
});

test("deletions propagate when unchanged and conflicting edits stop the merge", () => {
  const base = [group("g", ["a", "b"])];
  const removed = [group("g", ["a"])];
  assert.deepEqual(mergeLibraries(base, removed, base)[0]?.accounts.map(a => a.id), ["a"]);
  const changed = structuredClone(base);
  changed[0]!.accounts[1]!.name = "Alterada";
  assert.throws(() => mergeLibraries(base, removed, changed), /simultâneas/);
  assert.throws(() => mergeLibraries(base, [], changed), /simultâneas/);
});

test("wire format excludes unknown fields and rejects unsafe URLs, duplicate IDs and game limits", () => {
  const raw = [{ ...group("g", ["a"]), password: "discard", accounts: [{ id: "a", name: "A", token: "discard" }] }];
  const parsed = parseSharedLibrary(raw);
  assert.equal(JSON.stringify(parsed).includes("discard"), false);
  assert.equal(libraryRevision(parsed), libraryRevision(parseSharedLibrary(parsed)));
  assert.throws(() => parseSharedLibrary([{ ...group("g", ["a"]), url: "https://user:pass@example.com/" }]));
  assert.throws(() => parseSharedLibrary([group("g", ["a", "a"])]));
  assert.throws(() => parseSharedLibrary([{ ...group("g", ["a", "b", "c", "d", "e"]), url: "https://pokeidle.io/" }]));
});

test("library replacement rejects stale snapshots and sync mapping survives restart", async () => {
  const dir = await mkdtemp(join(tmpdir(), "idle-sync-test-"));
  try {
    const library = new GameLibrary(join(dir, "games.json"));
    await library.load();
    await library.createGroup("Original", "https://example.com/");
    const snapshot = library.snapshot();
    await library.createGroup("Outro", "https://other.example/");
    await assert.rejects(library.replaceFromSync(snapshot, []), /mudou/);
    assert.equal(library.snapshot().length, 2);
    const state = { base: [group("g", ["a"])], groups: { local: "g" }, accounts: { localA: "a" } };
    await writeLibrarySyncState(join(dir, "state.json"), state);
    assert.deepEqual(await readLibrarySyncState(join(dir, "state.json")), state);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
