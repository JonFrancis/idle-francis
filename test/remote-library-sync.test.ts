import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { GameLibrary, type GameGroup } from "../src/main/games/game-library.js";
import { libraryRevision } from "../src/main/runtime/game-library-sync.js";
import { RemoteLibrarySync } from "../src/main/runtime/remote-library-sync.js";

test("a Windows client imports Ubuntu data and propagates new accounts in both directions", async () => {
  const dir = await mkdtemp(join(tmpdir(), "idle-sync-client-"));
  const statePath = join(dir, "state.json");
  let remote: GameGroup[] = [{ id: "ubuntu-game", name: "Jogo", url: "https://example.com/",
    accounts: [{ id: "ubuntu-account", name: "Principal" }], extensionIds: [] }];
  const fetcher: typeof fetch = async (_url, init) => {
    if (init?.method === "POST") {
      const body = JSON.parse(String(init.body)) as { revision: string; groups: GameGroup[] };
      if (body.revision !== libraryRevision(remote)) return Response.json({ error: "Revisão inválida" }, { status: 409 });
      remote = body.groups;
    }
    return Response.json({ groups: remote, revision: libraryRevision(remote) });
  };
  const local = new GameLibrary(join(dir, "games.json"));
  await local.load();
  const sync = new RemoteLibrarySync(statePath, () => local.snapshot(),
    (expected, next) => local.replaceFromSync(expected, next), "https://test.ts.net", fetcher);
  async function cycle(accounts: number) {
    sync.start();
    try {
      for (let i = 0; i < 150; i++) {
        await new Promise(resolve => setTimeout(resolve, 20));
        try {
          const state = JSON.parse(await readFile(statePath, "utf8")) as { base: GameGroup[] };
          if (state.base[0]?.accounts.length === accounts && local.snapshot()[0]?.accounts.length === accounts
            && remote[0]?.accounts.length === accounts) return;
        } catch { /* The first cycle may still be writing the state. */ }
      }
      throw new Error("Sincronização não terminou: " + sync.status());
    } finally { sync.stop(); }
  }
  try {
    await cycle(1);
    await local.createAccount("ubuntu-game", "Windows");
    await cycle(2);
    remote = structuredClone(remote);
    remote[0]!.accounts.push({ id: "ubuntu-new", name: "Ubuntu" });
    await cycle(3);
    assert.deepEqual(local.snapshot()[0]?.accounts.map(a => a.name), ["Principal", "Windows", "Ubuntu"]);
  } finally { sync.stop(); await rm(dir, { recursive: true, force: true }); }
});
