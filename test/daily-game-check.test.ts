import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { dailyGameCheckDate, DailyGameCheck } from "../src/main/runtime/daily-game-check.js";

test("daily checks use 18:00 in Sao Paulo and persist across restarts", async () => {
  assert.equal(dailyGameCheckDate(new Date("2026-12-17T20:59:59Z")), null);
  assert.equal(dailyGameCheckDate(new Date("2026-12-17T21:00:00Z")), "2026-12-17");
  const directory = await mkdtemp(join(tmpdir(), "idle-francis-daily-check-"));
  let now = new Date("2026-12-17T21:00:00Z");
  let ready = false;
  let runs = 0;
  const make = () => new DailyGameCheck(join(directory, "check.txt"), () => ready,
    async () => { runs++; }, () => now);
  const first = make();
  const second = make();
  try {
    await first.start();
    assert.equal(runs, 0);
    ready = true;
    await Promise.all([first.tick(), first.tick()]);
    assert.equal(runs, 1);
    first.stop();
    await second.start();
    assert.equal(runs, 1);
    now = new Date("2026-12-18T21:05:00Z");
    await second.tick();
    assert.equal(runs, 2);
  } finally {
    first.stop();
    second.stop();
    await rm(directory, { recursive: true, force: true });
  }
});
