import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { huntAccountKey } from "../src/main/games/pokeidle-hunt-sync.js";
import { HostControlFileStore } from "../src/main/runtime/host-control.js";

test("removing an obsolete global Hunt criterion preserves account criteria", async () => {
  const directory = await mkdtemp(join(tmpdir(), "idle-francis-hunt-migration-"));
  const path = join(directory, "host-control.json");
  try {
    const record = await new HostControlFileStore(path).load();
    const modes = { [huntAccountKey("Conta A")]: "outland", [huntAccountKey("Conta B")]: "gold" };
    await writeFile(path, JSON.stringify({ ...record, pokeIdleAutoHuntMode: "manual", pokeIdleHuntModes: modes }));
    const migrated = await new HostControlFileStore(path).load();
    assert.deepEqual(migrated.pokeIdleHuntModes, modes);
    assert.equal("pokeIdleAutoHuntMode" in migrated, false);
    assert.equal("pokeIdleAutoHuntMode" in await new HostControlFileStore(path).load(), false);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
