import assert from "node:assert/strict";
import test from "node:test";
import { nextPokeIdlePassRun } from "../src/main/games/pokeidle-pass-schedule.js";

test("schedules the pass run at the configured Sao Paulo time", () => {
  const beforeRun = new Date("2026-12-10T18:59:59.000Z");
  assert.equal(nextPokeIdlePassRun(beforeRun, "16:00").toISOString(), "2026-12-10T19:00:00.000Z");
});

test("schedules the next day after today's configured run has passed", () => {
  const afterRun = new Date("2026-12-10T19:00:01.000Z");
  assert.equal(nextPokeIdlePassRun(afterRun, "16:00").toISOString(), "2026-12-11T19:00:00.000Z");
});

test("rejects invalid pass times", () => {
  assert.throws(() => nextPokeIdlePassRun(new Date("2026-12-10T12:00:00.000Z"), "24:00"), /Horário do Passe inválido/);
});
