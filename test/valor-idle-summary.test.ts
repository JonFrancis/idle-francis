import assert from "node:assert/strict";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { valorIdleSummaryScript } from "../src/main/games/valor-idle-summary.js";

test("Valor Idle reports the active team and every chest type from its live data shape", () => {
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
    AGENTS: [],
    CHEST_KEYS: [],
    CHESTS: {},
  };

  runInNewContext(valorIdleSummaryScript(), context);
  assert.deepEqual(statuses, ["login-required"]);

  pageText = "Conectado como jogador";
  buttonTexts = [];
  const party = [
    { id: 1, a: "kael", lv: 32 },
    { id: 2, a: "thorum", lv: 55 },
    { id: 3, a: "karen", lv: 52 },
    { id: 4, a: "corrupt", lv: 32 },
    { id: 5, a: "mirelle", lv: 50 },
  ];
  context.S = {
    party: party.map((hero) => hero.id),
    heroes: party,
    chests: { branco: 118, azul: 15, dourado: 6, vermelho: 2 },
    dchests: Array.from({ length: 12 }, (_, id) => ({ id })),
  };
  context.heroMap = new Map(party.map((hero) => [hero.id, hero]));
  context.AGENTS = party.map((hero) => ({ id: hero.a, name: hero.a }));
  context.CHEST_KEYS = ["branco", "azul", "dourado", "vermelho"];
  context.CHESTS = {
    branco: { name: "Baú Branco" },
    azul: { name: "Baú Azul" },
    dourado: { name: "Baú Dourado" },
    vermelho: { name: "Baú Vermelho" },
  };
  intervalCallback?.();

  assert.deepEqual(statuses, ["login-required", null]);
  assert.deepEqual(JSON.parse(JSON.stringify(summaries[0])), {
    heroes: [
      { name: "kael", level: 32 },
      { name: "thorum", level: 55 },
      { name: "karen", level: 52 },
      { name: "corrupt", level: 32 },
      { name: "mirelle", level: 50 },
    ],
    chests: [
      { type: "branco", count: 118 },
      { type: "azul", count: 15 },
      { type: "dourado", count: 6 },
      { type: "vermelho", count: 2 },
      { type: "masmorra", count: 12 },
    ],
  });
});
