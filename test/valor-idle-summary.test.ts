import assert from "node:assert/strict";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { valorIdleSummaryScript } from "../src/main/games/valor-idle-summary.js";

test("Valor Idle reports a login-required state instead of waiting forever on the entry screen", () => {
  const summaries: unknown[] = [];
  const statuses: unknown[] = [];
  let pageText = "Continuar com o Google Entrar com e-mail";
  let buttonTexts = ["Entrar"];
  let intervalCallback: (() => void) | undefined;
  const window = {
    setInterval(callback: () => void) { intervalCallback = callback; return 1; },
    clearInterval() {},
    idleFrancisValorIdleSummary: {
      reportSummary: (summary: unknown) => summaries.push(summary),
      reportStatus: (status: unknown) => statuses.push(status),
    },
  };
  const context: Record<string, unknown> = {
    window,
    document: {
      get body() { return { innerText: pageText }; },
      querySelectorAll: () => buttonTexts.map((innerText) => ({
        innerText,
        textContent: innerText,
        getClientRects: () => [1],
      })),
    },
    S: null,
    heroMap: new Map(),
    AGENTS: {},
    CHEST_KEYS: [],
  };

  runInNewContext(valorIdleSummaryScript(), context);
  assert.deepEqual(statuses, ["login-required"]);

  pageText = "Conectado como jogador";
  buttonTexts = [];
  context.S = {
    party: [1],
    heroes: [{ id: 1, a: "mage", lv: 9 }],
    chests: { common: 2 },
    dchests: [],
  };
  context.heroMap = new Map([[1, { a: "mage", lv: 9 }]]);
  context.AGENTS = { mage: { name: "Herói" } };
  context.CHEST_KEYS = ["common"];
  intervalCallback?.();

  assert.deepEqual(statuses, ["login-required", null]);
  assert.deepEqual(JSON.parse(JSON.stringify(summaries[0])), {
    heroes: [{ name: "Herói", level: 9 }],
    chestCount: 2,
  });
});
