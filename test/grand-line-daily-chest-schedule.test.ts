import assert from "node:assert/strict";
import test from "node:test";
import {
  grandLineDailyChestScheduleDelayMs,
  shouldResetGrandLineDailyChestState,
  type GrandLineDailyChestScheduleState,
} from "../src/main/games/grand-line-daily-chest-schedule.js";

const pausedState: GrandLineDailyChestScheduleState = {
  date: "2026-12-10",
  attempts: 10,
  lastAttemptAt: Date.parse("2026-12-10T21:54:50Z"),
  status: "paused",
  outcomes: { mAin: "unavailable:button-unchanged", JaoFrango: "unavailable:no-visible-daily-target" },
};

test("Grand Line preserves a paused daily chest batch across the date reset", () => {
  assert.equal(shouldResetGrandLineDailyChestState(pausedState, "2026-12-11"), false);
  assert.equal(grandLineDailyChestScheduleDelayMs(pausedState, new Date("2026-12-11T03:05:00Z")), undefined);
});

test("Grand Line still resets an exhausted daily chest batch on a new date", () => {
  const exhaustedState = { ...pausedState, status: "exhausted" as const };
  assert.equal(shouldResetGrandLineDailyChestState(exhaustedState, "2026-12-11"), true);
  assert.equal(
    grandLineDailyChestScheduleDelayMs(exhaustedState, new Date("2026-12-10T21:55:00Z")),
    Date.parse("2026-12-11T03:05:00Z") - Date.parse("2026-12-10T21:55:00Z"),
  );
});
