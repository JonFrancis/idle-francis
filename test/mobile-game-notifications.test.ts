import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import test from "node:test";
import { grandLineSummaryScript, sanitizeGrandLineSummary } from "../src/main/games/grand-line-summary.js";
import { sanitizePokeIdleSummary } from "../src/main/games/pokeidle-summary.js";
import { MobileGameNotificationMonitor, type MobileNotificationAccount } from "../src/main/remote/mobile-game-notifications.js";

test("no-hunt reminders wait five minutes and require fresh game summaries", async () => {
  let now = 1_800_000_000_000;
  const messages: Array<{ title: string; body: string; tag: string }> = [];
  const monitor = new MobileGameNotificationMonitor(async message => {
    messages.push(message);
    return true;
  }, () => now);
  const account: MobileNotificationAccount = {
    id: "poke-idle-account",
    groupName: "PokéIdle",
    accountName: "Teste",
    integrationId: "pokeidle",
    status: "running",
    summaryObservedAt: now,
    pokeIdleSummary: sanitizePokeIdleSummary({ huntState: "outside" }),
    grandLineSummary: null,
  };

  monitor.update([account]);
  now += 4 * 60_000;
  monitor.update([{ ...account, summaryObservedAt: now }]);
  assert.equal(messages.length, 0);

  now += 60_000;
  monitor.update([{ ...account, summaryObservedAt: now }]);
  await new Promise<void>(resolve => setImmediate(resolve));
  assert.equal(messages.length, 1);
  assert.equal(messages[0]?.title, "Conta sem Hunt há 5 minutos");

  now += 5_000;
  monitor.update([{ ...account, summaryObservedAt: now }]);
  await new Promise<void>(resolve => setImmediate(resolve));
  assert.equal(messages.length, 1);
});

test("the Ubuntu Grand Line summary reports an unchanged state as a heartbeat", () => {
  let publish: (() => void) | undefined;
  let count = 0;
  const window = {
    idleFrancisGrandLineSummary: { reportSummary: () => { count += 1; } },
    __idleFrancisGrandLineSummary: { reportSummary: () => { count += 1; } },
    setInterval: (callback: () => void) => { publish = callback; return 1; },
    clearInterval() {},
  };
  const document = {
    querySelector: () => null,
    querySelectorAll: () => [],
  };

  runInNewContext(grandLineSummaryScript(true), { window, document });
  assert.equal(count, 1);
  publish?.();
  assert.equal(count, 2);

  const summary = sanitizeGrandLineSummary({ huntState: "idle" });
  assert.equal(summary?.huntState, "idle");
});
