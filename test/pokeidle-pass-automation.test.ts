import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { pokeIdlePassClaimScript } from "../src/main/games/pokeidle-pass-automation.js";

function createHarness(claimOnClick: boolean, initialValues: Record<string, string> = {}) {
  const values = new Map(Object.entries(initialValues));
  let claimed = false;
  let clickCount = 0;
  const button = {
    disabled: false,
    getAttribute: () => null,
    classList: { contains: (value: string) => value === "vip" && claimed },
    click() {
      clickCount += 1;
      claimed = claimOnClick;
    },
  };
  const modal = {
    classList: { contains: () => false },
    querySelector: (selector: string) => selector === "#ps-corpo" ? {} : null,
  };
  const context = {
    location: { origin: "https://pokeidle.io", pathname: "/app" },
    localStorage: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { values.set(key, value); },
    },
    document: {
      getElementById: (id: string) => id === "modal" ? modal : null,
      querySelector: (selector: string) => selector === "#ps-corpo #ps-resgatar" ? button : null,
    },
    setTimeout: (callback: () => void) => { callback(); return 0; },
  };
  return {
    async run() {
      return await vm.runInNewContext(pokeIdlePassClaimScript(false), context) as string;
    },
    values,
    clickCount: () => clickCount,
  };
}

test("confirms the claim and does not click again after the game marks the pass claimed", async () => {
  const harness = createHarness(true);
  assert.equal(await harness.run(), "claimed");
  assert.equal(await harness.run(), "already-claimed");
  assert.equal(harness.clickCount(), 1);
  const state = JSON.parse(harness.values.get("idle-francis:pokeidle:free-pass:retry-state:v2")!);
  assert.equal(state.claimed, true);
  assert.equal(state.attempts, 1);
});

test("retries an unconfirmed claim after the five-minute delay rather than treating a click as success", async () => {
  const harness = createHarness(false);
  assert.equal(await harness.run(), "claim-sent");
  assert.equal(await harness.run(), "retry-too-soon");
  assert.equal(harness.clickCount(), 1);
});
