import assert from "node:assert/strict";
import test from "node:test";
import { POKEIDLE_PASS_MAX_ATTEMPTS, POKEIDLE_PASS_RETRY_DELAY_MS, shouldRetryPokeIdlePassRun } from "../src/main/games/pokeidle-pass-retry.js";

test("retries unresolved pass claims every five minutes, up to ten attempts", () => {
  assert.equal(POKEIDLE_PASS_RETRY_DELAY_MS, 5 * 60 * 1000);
  assert.equal(POKEIDLE_PASS_MAX_ATTEMPTS, 10);
  assert.equal(shouldRetryPokeIdlePassRun(["claim-sent", "unavailable"]), true);
});

test("stops retrying after all claims are confirmed or the per-account limit is reached", () => {
  assert.equal(shouldRetryPokeIdlePassRun(["claimed", "already-claimed"]), false);
  assert.equal(shouldRetryPokeIdlePassRun(["max-attempts"]), false);
});
