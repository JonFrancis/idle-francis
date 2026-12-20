import assert from "node:assert/strict";
import test from "node:test";
import { huntAccountKey, huntAccounts } from "../src/main/games/pokeidle-hunt-sync.js";

test("Hunt identity follows the normalized account name or explicit synchronization name", () => {
  assert.equal(huntAccountKey("  PlayerOne "), huntAccountKey("playerone"));
  assert.notEqual(huntAccountKey("PlayerA"), huntAccountKey("PlayerB"));
  const groups = [{
    id: "group", name: "PokéIdle", url: "https://pokeidle.io/",
    accounts: [
      { id: "1", name: "LocalA", huntSyncName: "PlayerA", autoHuntMode: "outland" as const },
      { id: "2", name: "PlayerB", autoHuntMode: "xp" as const },
      { id: "3", name: "Duplicate" }, { id: "4", name: "duplicate" },
    ],
  }];
  const accounts = huntAccounts(groups);
  assert.deepEqual(accounts.map(({ key, mode }) => ({ key, mode })), [
    { key: huntAccountKey("PlayerA"), mode: "outland" },
    { key: huntAccountKey("PlayerB"), mode: "xp" },
  ]);
});
