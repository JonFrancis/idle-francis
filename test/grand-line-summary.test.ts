import assert from "node:assert/strict";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { grandLineSummaryScript, sanitizeGrandLineSummary } from "../src/main/games/grand-line-summary.js";

test("Grand Line summary keeps only a bounded account level and hunt state", () => {
  assert.deepEqual(sanitizeGrandLineSummary({ accountLevel: 97, huntState: "hunting", berries: 5000 }), {
    accountLevel: 97,
    huntState: "hunting",
  });
  assert.deepEqual(sanitizeGrandLineSummary({ accountLevel: "120", huntState: "idle" }), {
    accountLevel: 120,
    huntState: "idle",
  });
});

test("Grand Line summary rejects invalid levels and unsupported state values", () => {
  assert.deepEqual(sanitizeGrandLineSummary({ accountLevel: -1, huntState: "unknown-from-game" }), {
    accountLevel: null,
    huntState: "unknown",
  });
  assert.equal(sanitizeGrandLineSummary(null), null);
  assert.equal(sanitizeGrandLineSummary([]), null);
});

test("Grand Line summary reads the game HUD without collecting unrelated stats", () => {
  const script = grandLineSummaryScript();
  assert.doesNotThrow(() => new Function(script));
  assert.match(script, /\.gla-hud-level/);
  assert.match(script, /\.gla-hud-state/);
  assert.match(script, /reportSummary/);
  assert.doesNotMatch(script, /berries|kills|experience|damage/i);
});

test("Grand Line summary maps the HUD hunting state and account level", () => {
  const collect = (levelText: string, stateText: string) => {
    const reports: string[] = [];
    const stateElement = { getAttribute: (name: string) => name === "data-state" ? stateText : null };
    const stateContainer = { querySelector: () => stateElement };
    const document = {
      querySelector: (selector: string) => selector === ".gla-hud-level"
        ? { textContent: levelText }
        : selector === ".gla-hud-state" ? stateContainer : null,
    };
    const window = {
      idleFrancisGrandLineSummary: { reportSummary: (summary: unknown) => reports.push(JSON.stringify(summary)) },
      clearInterval: () => {},
      setInterval: () => 1,
    };
    runInNewContext(grandLineSummaryScript(), { window, document });
    return reports.map((summary) => JSON.parse(summary));
  };

  assert.deepEqual(collect("Nv. 97", "caçando").at(-1), { accountLevel: 97, huntState: "hunting" });
  assert.deepEqual(collect("Nv. 120", "em refúgio").at(-1), { accountLevel: 120, huntState: "idle" });
  assert.deepEqual(collect("", "").at(-1), { accountLevel: null, huntState: "unknown" });
});
