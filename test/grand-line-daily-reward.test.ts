import assert from "node:assert/strict";
import test from "node:test";
import { grandLineDailyRewardClaimScript } from "../src/main/games/grand-line-daily-reward-automation.js";
import { DEFAULT_GRAND_LINE_DAILY_REWARD_SCHEDULE, isGrandLineDailyRewardSchedule, nextGrandLineDailyRewardRun } from "../src/main/games/grand-line-daily-reward-schedule.js";
import { getGrandLineDailyRewardValidationState, recordGrandLineDailyRewardReport, type GrandLineDailyRewardValidation } from "../src/main/games/grand-line-daily-reward-validation.js";

const day = 24 * 60 * 60_000;

test("Grand Line default is enabled at 01:00 Brasília and next-run respects its timezone", () => {
  assert.deepEqual(DEFAULT_GRAND_LINE_DAILY_REWARD_SCHEDULE, { enabled: true, time: "01:00" });
  assert.equal(isGrandLineDailyRewardSchedule({ enabled: true, time: "23:59" }), true);
  assert.equal(isGrandLineDailyRewardSchedule({ enabled: true, time: "24:00" }), false);
  assert.equal(nextGrandLineDailyRewardRun(new Date("2026-12-25T02:00:00.000Z")).toISOString(), "2026-12-25T04:00:00.000Z");
  assert.equal(nextGrandLineDailyRewardRun(new Date("2026-12-25T03:30:00.000Z")).toISOString(), "2026-12-25T04:00:00.000Z");
});

test("validation warns after grace, accepts claimed/already-claimed, and validates seven complete days", () => {
  const startedAt = Date.UTC(2026, 0, 1, 4);
  let validation: GrandLineDailyRewardValidation = { startedAt, accountIds: ["a", "b"], reports: [] };
  assert.equal(getGrandLineDailyRewardValidationState(validation, startedAt + 15 * 60_000), "warning");
  for (let dayIndex = 0; dayIndex < 7; dayIndex += 1) {
    for (const [accountId, result] of [["a", "claimed"], ["b", "already-claimed"]] as const) {
      validation = recordGrandLineDailyRewardReport(validation, {
        accountId, accountName: accountId, scheduledFor: startedAt + dayIndex * day,
        completedAt: startedAt + dayIndex * day + 1_000, result,
      });
    }
  }
  assert.equal(getGrandLineDailyRewardValidationState(validation, startedAt + 6 * day + 30 * 60_000), "monitoring");
  assert.equal(getGrandLineDailyRewardValidationState(validation, startedAt + 7 * day), "validated");
  validation.reports = validation.reports.filter((report) => report.accountId !== "b" || report.scheduledFor !== startedAt + 3 * day);
  assert.equal(getGrandLineDailyRewardValidationState(validation, startedAt + 7 * day), "warning");
});

test("injected reward flow defers fragment assignment and does not select a character", () => {
  const script = grandLineDailyRewardClaimScript();
  assert.doesNotThrow(() => new Function(`return ${script}`));
  assert.match(script, /escolher quem recebe/);
  assert.match(script, /escolher depois/);
  assert.match(script, /guardado na mochila/);
  assert.doesNotMatch(script, /selecionar personagem|escolher personagem/);
});
