import assert from "node:assert/strict";
import test from "node:test";
import {
  createPokeIdlePassValidation,
  reportPokeIdlePassResult,
  summarizePokeIdlePassValidation,
  type PokeIdlePassValidation,
} from "../src/main/games/pokeidle-pass-validation.js";

const schedule = { enabled: true, time: "01:00" };
const accounts = [{ id: "acct-one", name: "Conta Um" }, { id: "acct-two", name: "Conta Dois" }];
const now = Date.parse("2026-12-10T03:30:00.000Z");

test("starts a seven-day monitoring window at the next scheduled Brasília run", () => {
  const validation = createPokeIdlePassValidation(schedule, accounts, now);
  assert.ok(validation);
  assert.equal(validation.firstRunAt, Date.parse("2026-12-10T04:00:00.000Z"));
  assert.equal(validation.expiresAt, validation.firstRunAt + 7 * 24 * 60 * 60 * 1000);
  assert.deepEqual(validation.expectedAccountIds, ["acct-one", "acct-two"]);
  assert.equal(summarizePokeIdlePassValidation(validation, schedule, now).state, "monitoring");
});

test("reports validation only after seven days and every expected account run succeeds", () => {
  let validation = createPokeIdlePassValidation(schedule, accounts, now)!;
  for (let day = 0; day < 7; day += 1) {
    for (const account of accounts) {
      validation = reportPokeIdlePassResult(validation, {
        scheduledFor: validation.firstRunAt + day * 24 * 60 * 60 * 1000,
        accountId: account.id,
        accountName: account.name,
        result: "claimed",
      })!;
    }
  }
  assert.equal(summarizePokeIdlePassValidation(validation, schedule, validation.expiresAt - 1).state, "monitoring");
  const summary = summarizePokeIdlePassValidation(validation, schedule, validation.expiresAt);
  assert.equal(summary.state, "validated");
  assert.equal(summary.expected, 14);
  assert.equal(summary.succeeded, 14);
  assert.equal(summary.missing, 0);
});

test("shows a warning for a failed result and does not mark an incomplete week validated", () => {
  let validation = createPokeIdlePassValidation(schedule, accounts, now)!;
  validation = reportPokeIdlePassResult(validation, {
    scheduledFor: validation.firstRunAt,
    accountId: "acct-one",
    accountName: "Conta Um",
    result: "not-running",
  })!;
  assert.equal(summarizePokeIdlePassValidation(validation, schedule, now).state, "warning");
  assert.match(summarizePokeIdlePassValidation(validation, schedule, now).message, /Conta Um/);
  const expired = summarizePokeIdlePassValidation(validation, schedule, validation.expiresAt);
  assert.equal(expired.state, "warning");
  assert.equal(expired.missing, 13);
});

test("disabled monitoring is not considered validated", () => {
  const validation: PokeIdlePassValidation | undefined = undefined;
  assert.equal(summarizePokeIdlePassValidation(validation, { enabled: false, time: "01:00" }, now).state, "disabled");
});

test("does not mark an empty account list validated after one week", () => {
  const validation = createPokeIdlePassValidation(schedule, [], now)!;
  assert.equal(summarizePokeIdlePassValidation(validation, schedule, validation.expiresAt + 1).state, "waiting");
});
