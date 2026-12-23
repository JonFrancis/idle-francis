import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import { runInNewContext } from "node:vm";
import {
  grandLineSummaryScript,
  MAX_GRAND_LINE_DAILY_MISSIONS,
  sanitizeGrandLineSummary,
} from "../src/main/games/grand-line-summary.js";
import { GameSessionManager, type GameWindowHandle } from "../src/main/games/game-session-manager.js";

const DAILY_MISSION_SELECTOR = 'section.gla-window[data-janela="missoes-diarias"] .gla-md-mi[data-semanal="false"]';

function dailyMission(label: string, current: number | null, target: number | null, done: boolean | null, rewardCollected: boolean | null) {
  return { label, current, target, done, rewardCollected };
}

function makeMissionCard(input: {
  label: string;
  progress: string;
  state?: string | null;
  weekly?: boolean;
  mountedHidden?: boolean;
  group?: string;
  time?: string;
}) {
  const title = {
    textContent: `${input.label}${input.group ?? ""}${input.time ?? ""}`,
    childNodes: [
      { nodeType: 3, textContent: input.label },
      ...(input.group ? [{ nodeType: 1, textContent: input.group }] : []),
      ...(input.time ? [{ nodeType: 1, textContent: input.time }] : []),
    ],
  };
  const progress = { textContent: input.progress };
  return {
    panel: "daily",
    weekly: input.weekly === true,
    mountedHidden: input.mountedHidden === true,
    getClientRects: () => [],
    querySelector(selector: string) {
      if (selector === ".gla-md-mi-titulo") return title;
      if (selector === ".gla-md-barra .num") return progress;
      return null;
    },
    getAttribute(name: string) {
      if (name === "data-semanal") return input.weekly === true ? "true" : "false";
      if (name === "data-estado") return input.state ?? null;
      return null;
    },
  };
}

function collectSummary(cards: ReturnType<typeof makeMissionCard>[], resourceCounter = "Pedras do Despertar hoje: 1/50") {
  const requestedSelectors: string[] = [];
  const reports: Array<Record<string, unknown>> = [];
  const stateElement = { getAttribute: (name: string) => name === "data-state" ? "caçando" : null, textContent: "caçando" };
  const stateContainer = { querySelector: () => stateElement, textContent: "caçando" };
  const document = {
    querySelector: (selector: string) => selector === ".gla-hud-level"
      ? { textContent: "Nv. 97" }
      : selector === ".gla-hud-state" ? stateContainer : null,
    querySelectorAll: (selector: string) => {
      requestedSelectors.push(selector);
      if (selector === DAILY_MISSION_SELECTOR) {
        return cards.filter((card) => card.panel === "daily" && card.getAttribute("data-semanal") === "false");
      }
      if (selector === 'section.gla-window[data-janela="missoes-diarias"] .gla-md-mi') {
        return cards.filter((card) => card.panel === "daily");
      }
      if (selector === ".gla-md-faixa-sub.gla-md-pedras-hoje") return [{ textContent: resourceCounter }];
      return [];
    },
  };
  const window = {
    idleFrancisGrandLineSummary: { reportSummary: (summary: Record<string, unknown>) => reports.push(JSON.parse(JSON.stringify(summary))) },
    clearInterval: () => {},
    setInterval: () => 1,
  };
  runInNewContext(grandLineSummaryScript(), { window, document });
  return {
    reports: reports as Array<{ accountLevel: number | null; huntState: string; missions: Array<Record<string, unknown>> }>,
    requestedSelectors,
  };
}

function loadFunction(path: string, functionName: string, globals: Record<string, unknown>) {
  const source = readFileSync(resolve(__dirname, path), "utf8");
  const start = source.indexOf(`function ${functionName}(`);
  assert.notEqual(start, -1, `missing ${functionName} in ${path}`);
  const end = source.indexOf("\nfunction ", start + 1);
  assert.notEqual(end, -1, `could not find the end of ${functionName} in ${path}`);
  return runInNewContext(`(${source.slice(start, end).trim()})`, globals) as (...args: unknown[]) => string;
}

const escapeHtml = (value: unknown) => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");

const observedMissions = [
  dailyMission("Voyage: Open Sea", 30, 30, false, null),
  dailyMission("Double Route", 200, 400, true, false),
  dailyMission("Tailor's Delivery", 0, 80, true, true),
  dailyMission("Light Bag", 0, 5, null, null),
  dailyMission("Arena <Daily>", 0, 3, false, null),
];

test("Grand Line summary sanitizes dynamic labels, deduplicates, and caps mission fields", () => {
  const uniqueMissions = Array.from({ length: MAX_GRAND_LINE_DAILY_MISSIONS + 3 }, (_, index) => ({
    label: `Mission ${index + 1}`,
    current: index,
    target: 100,
    done: false,
    rewardCollected: null,
  }));
  const summary = sanitizeGrandLineSummary({
    accountLevel: 97,
    huntState: "hunting",
    missions: [
      { label: "  Rota   de  \nMar ", current: 1, target: 3, done: false },
      { label: "Rota-de Mar", current: 2, target: 3, done: false },
      { label: "<img src=x onerror=alert(1)>", current: 1, target: 1, done: true },
      { label: "\u0000", current: 0, target: 1 },
      ...uniqueMissions,
      { label: "x".repeat(200), current: 0, target: 1 },
    ],
  });
  assert.ok(summary);
  assert.equal(summary.accountLevel, 97);
  assert.equal(summary.huntState, "hunting");
  assert.equal(summary.missions.length, MAX_GRAND_LINE_DAILY_MISSIONS);
  assert.equal(summary.missions[0]?.label, "Rota de Mar");
  assert.equal(summary.missions[1]?.label, "<img src=x onerror=alert(1)>");
  assert.equal(summary.missions[2]?.label, "Mission 1");
  assert.equal(summary.missions.at(-1)?.label, `Mission ${MAX_GRAND_LINE_DAILY_MISSIONS - 2}`);
  assert.equal(sanitizeGrandLineSummary({ accountLevel: 1, huntState: "idle" })?.missions.length, 0);
  assert.equal(sanitizeGrandLineSummary(null), null);
  assert.equal(sanitizeGrandLineSummary([]), null);
});

test("Grand Line summary sanitizes malformed progress and keeps unknown state unknown", () => {
  const summary = sanitizeGrandLineSummary({
    accountLevel: -1,
    huntState: "unknown-from-game",
    missions: [
      { label: "Progress", current: -2, target: "30", done: "yes", rewardCollected: 1 },
      { label: "Unknown", current: 200, target: 400, done: null, rewardCollected: null },
    ],
  });
  assert.deepEqual(summary, {
    accountLevel: null,
    huntState: "unknown",
    missions: [
      dailyMission("Progress", null, null, null, null),
      dailyMission("Unknown", 200, 400, null, null),
    ],
  });
});

test("Grand Line script queries the exact daily-card selector and maps data-estado", () => {
  const cards = [
    makeMissionCard({ label: "Caça Dirigida", progress: "30/30", state: "andamento", mountedHidden: true, group: "Fixa", time: "Caça~61 min" }),
    makeMissionCard({ label: "Double Route", progress: "200/400", state: "pronta", mountedHidden: true }),
    makeMissionCard({ label: "Tailor's Delivery", progress: "0/80", state: "coletada", mountedHidden: true }),
    makeMissionCard({ label: "Unknown Status", progress: "12/13", state: "future-state", mountedHidden: true }),
    makeMissionCard({ label: "Weekly Only", progress: "1/2", state: "coletada", weekly: true, mountedHidden: true }),
  ];
  const { reports, requestedSelectors } = collectSummary(cards);
  assert.deepEqual(requestedSelectors, [DAILY_MISSION_SELECTOR]);
  assert.equal(reports.length, 1);
  assert.deepEqual(reports[0]?.missions, [
    dailyMission("Caça Dirigida", 30, 30, false, null),
    dailyMission("Double Route", 200, 400, true, false),
    dailyMission("Tailor's Delivery", 0, 80, true, true),
    dailyMission("Unknown Status", 12, 13, null, null),
  ]);
  assert.equal(JSON.stringify(reports[0]?.missions).includes("Weekly Only"), false);
  assert.equal(JSON.stringify(reports[0]?.missions).includes("Pedras do Despertar"), false);
  assert.equal(JSON.stringify(reports[0]?.missions).includes("Caça DirigidaFixa"), false);
  assert.equal(JSON.stringify(reports[0]?.missions).includes("Caça~61 min"), false);
});

test("Grand Line reads hidden-but-mounted daily cards and reports no cards as unobserved", () => {
  const hiddenCards = [makeMissionCard({ label: "Hidden Daily", progress: "4/8", state: "andamento", mountedHidden: true })];
  const observed = collectSummary(hiddenCards);
  assert.deepEqual(observed.reports[0]?.missions, [dailyMission("Hidden Daily", 4, 8, false, null)]);
  const empty = collectSummary([]);
  assert.deepEqual(empty.reports[0]?.missions, []);
});

test("Grand Line injected summary script is valid and does not activate game controls", () => {
  const script = grandLineSummaryScript();
  assert.doesNotThrow(() => new Function(script));
  assert.match(script, /\.gla-hud-level/);
  assert.match(script, /\.gla-hud-state/);
  assert.match(script, /section\.gla-window\[data-janela=\\?"missoes-diarias/);
  assert.match(script, /\.gla-md-mi-titulo/);
  assert.match(script, /\.gla-md-barra \.num/);
  assert.match(script, /data-estado/);
  assert.doesNotMatch(script, /\.click\(|dispatchEvent|showModal/);
});

test("Grand Line home and panel render dynamic mission labels, progress, status, and safe HTML", () => {
  const summary = sanitizeGrandLineSummary({ accountLevel: 97, huntState: "hunting", missions: observedMissions });
  assert.ok(summary);
  const mainRender = loadFunction("../src/renderer/renderer.js", "renderGrandLineAccountSummary", { escapeHtml });
  const panelRender = loadFunction("../src/panel/panel.js", "renderGrandLineSummary", {
    escapeHtml,
    grandLineState: (session: { grandLineSummary?: { huntState?: string } }) => session.grandLineSummary?.huntState ?? "unknown",
  });
  const homeHtml = mainRender(summary, "hunting");
  const panelHtml = panelRender(summary, { status: "running", grandLineSummary: summary });
  for (const html of [homeHtml, panelHtml]) {
    for (const mission of observedMissions) assert.ok(html.includes(escapeHtml(mission.label)), `render omitted ${mission.label}`);
    const visibleText = html.replace(/<[^>]*>/g, "");
    assert.match(visibleText, /30\/30/);
    assert.match(html, /0\/5/);
    assert.match(html, /0\/3/);
    assert.match(visibleText, /Em andamento/);
    assert.match(html, /role="img" aria-label="Missão concluída">✓/);
    assert.match(html, /role="img" aria-label="Recompensa pendente">!/);
    assert.doesNotMatch(visibleText, /200\/400|0\/80|Concluída|recompensa pendente|recompensa coletada/);
    assert.doesNotMatch(html, /<img src=x/);
  }
  assert.match(mainRender({ accountLevel: null, huntState: "unknown", missions: [] }, "unknown"), /Missões não observadas/);
  assert.match(panelRender({ accountLevel: null, huntState: "unknown", missions: [] }, { status: "running" }), /Missões não observadas/);
});

test("Grand Line home and panel replace claimed missions with one completion message", () => {
  const mainRender = loadFunction("../src/renderer/renderer.js", "renderGrandLineAccountSummary", { escapeHtml });
  const panelRender = loadFunction("../src/panel/panel.js", "renderGrandLineSummary", {
    escapeHtml,
    grandLineState: (session: { grandLineSummary?: { huntState?: string } }) => session.grandLineSummary?.huntState ?? "unknown",
  });
  const allClaimed = sanitizeGrandLineSummary({
    accountLevel: 97,
    huntState: "hunting",
    missions: [dailyMission("Missão um", 10, 10, true, true), dailyMission("Missão dois", 5, 5, true, true)],
  });
  assert.ok(allClaimed);
  const completeHtml = [
    mainRender(allClaimed, "hunting"),
    panelRender(allClaimed, { status: "running", grandLineSummary: allClaimed }),
  ];
  for (const html of completeHtml) {
    const visibleText = html.replace(/<[^>]*>/g, "");
    assert.match(visibleText, /Todas as missões estão completas\./);
    assert.doesNotMatch(visibleText, /Missão um|Missão dois/);
  }

  const unclaimed = sanitizeGrandLineSummary({
    accountLevel: 97,
    huntState: "hunting",
    missions: [dailyMission("Recompensa disponível", 5, 5, true, false)],
  });
  assert.ok(unclaimed);
  for (const html of [
    mainRender(unclaimed, "hunting"),
    panelRender(unclaimed, { status: "running", grandLineSummary: unclaimed }),
  ]) {
    assert.doesNotMatch(html, /Todas as missões estão completas/);
    assert.match(html, /Recompensa disponível/);
    assert.match(html, /Recompensa pendente/);
  }
});

test("Grand Line session manager retains sanitized dynamic mission cards", () => {
  const handle: GameWindowHandle = {
    getWebContentsId: () => 75,
    show() {},
    hide() {},
    focus() {},
    close() {},
    setBackgroundThrottling() {},
    setBounds() {},
    setGameMode() {},
  };
  const manager = new GameSessionManager({ create: () => handle });
  manager.start("group", { id: "grandline-account", name: "Main" }, "https://grandline.idleverse.online/");
  assert.equal(manager.reportGrandLineSummary("grandline-account", 75, {
    accountLevel: 97,
    huntState: "idle",
    missions: observedMissions,
  }), true);
  assert.deepEqual(manager.grandLineSummary("grandline-account")?.missions, observedMissions);
  manager.dispose();
});
