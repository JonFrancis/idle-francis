import assert from "node:assert/strict";
import test from "node:test";
import { nextPokeIdlePassRun } from "../src/main/games/pokeidle-pass-schedule.js";

test("schedules the pass run at 16:30 Sao Paulo time", () => {
  const beforeRun = new Date("2026-12-10T19:29:59.000Z");
  assert.equal(nextPokeIdlePassRun(beforeRun).toISOString(), "2026-12-10T19:30:00.000Z");
});

test("schedules the next day after today's 16:30 run has passed", () => {
  const afterRun = new Date("2026-12-10T19:30:01.000Z");
  assert.equal(nextPokeIdlePassRun(afterRun).toISOString(), "2026-12-11T19:30:00.000Z");
});
