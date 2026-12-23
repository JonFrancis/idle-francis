import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pokeIdleSummaryScript, sanitizePokeIdleSummary } from "../src/main/games/pokeidle-summary.js";

test("PokéIdle summary keeps a compact active Pokémon with its inline sprite", () => {
  const summary = sanitizePokeIdleSummary({
    huntState: "hunting",
    ultraBalls: 37,
    goldenPotions: 12,
    activePokemon: { name: "Pikachu", sprite: "data:image/png;base64,aGVsbG8=" },
  });

  assert.equal(summary?.activePokemon?.name, "Pikachu");
  assert.equal(summary?.activePokemon?.sprite, "data:image/png;base64,aGVsbG8=");
  assert.equal(summary?.ultraBalls, 37);
  assert.equal(summary?.goldenPotions, 12);
  assert.equal(sanitizePokeIdleSummary({ ultraBalls: -1, goldenPotions: "invalid" })?.ultraBalls, 0);
  assert.equal(sanitizePokeIdleSummary({ ultraBalls: -1, goldenPotions: "invalid" })?.goldenPotions, 0);
});

test("PokéIdle summary rejects remote or oversized active Pokémon images", () => {
  const remote = sanitizePokeIdleSummary({
    activePokemon: { name: "Pikachu", sprite: "https://example.com/pikachu.png" },
  });
  const oversized = sanitizePokeIdleSummary({
    activePokemon: { name: "Pikachu", sprite: `data:image/png;base64,${"a".repeat(40_001)}` },
  });

  assert.equal(remote?.activePokemon?.sprite, null);
  assert.equal(oversized?.activePokemon?.sprite, null);
});

test("PokéIdle summary injection script is valid JavaScript", () => {
  assert.doesNotThrow(() => new Function(pokeIdleSummaryScript()));
});

test("PokéIdle reads the game's session clock for the active hunt", async () => {
  const now = 1_800_000_000_000;
  let reported: { sessionStartedAt: number; huntState: string; ultraBalls: number; goldenPotions: number } | undefined;
  const window = {
    __pokeidleHunt: { calculo: { eu: () => ({ nick: "Test", huntSlug: "forest", balls: { 4: 37, 1: 900 }, items: { 70070: 12, 204: 5 } }) } },
    localStorage: { getItem: (key: string) => key === "sessao-hunt:test" ? JSON.stringify({ ms: 8_130_000 }) : null },
    idleFrancisPokeIdleAutomation: { reportSummary: (value: typeof reported) => { reported = value; } },
    setInterval: () => 1,
  };
  const document = { querySelector: (selector: string) => selector === "#eco-placar .eco-tempo"
    ? { textContent: "02:15:30" } : null };
  class FixedDate extends Date { static now() { return now; } }
  runInNewContext(pokeIdleSummaryScript(), { window, document, Date: FixedDate });
  await new Promise<void>(resolve => setImmediate(resolve));
  assert.equal(reported?.huntState, "hunting");
  assert.equal(reported?.ultraBalls, 37);
  assert.equal(reported?.goldenPotions, 12);
  assert.ok(Math.abs((reported?.sessionStartedAt ?? 0) - (now - 8_130_000)) <= 5_000);
});

test("PokéIdle home and panel summaries show Hunt status before low-stock inventory", async () => {
  const loadFunction = async (path: string, name: string, globals: Record<string, unknown>) => {
    const source = await readFile(resolve(__dirname, path), "utf8");
    const start = source.indexOf(`function ${name}(`);
    const end = source.indexOf("\nfunction ", start + 1);
    assert.ok(start >= 0 && end > start, name);
    return runInNewContext(`(${source.slice(start, end).trim()})`, globals) as (...args: unknown[]) => string;
  };
  const escapeHtml = (value: unknown) => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
  const renderName = await loadFunction("../src/renderer/renderer.js", "renderPokeIdleAccountName", { escapeHtml });
  const renderSummary = await loadFunction("../src/renderer/renderer.js", "renderPokeIdleAccountSummary", {
    escapeHtml,
    formatPokeIdleHuntDuration: () => "",
  });
  const pokeIdleState = () => "hunting";
  const statusPresentation = (session: { status?: string; pokeIdleSummary?: { huntState?: string } }, integrationId: string) => {
    if (integrationId !== "pokeidle") return { label: "Hunt ativa", tone: "good" };
    if (session.status === "failed" || session.pokeIdleSummary?.huntState === "disconnected") {
      return { label: "Jogo sem conexão", tone: "error" };
    }
    if (session.pokeIdleSummary?.huntState === "outside") return { label: "Sem Hunt", tone: "error" };
    if (session.pokeIdleSummary?.huntState === "idle") return { label: "Sem ganho recente de XP", tone: "warning" };
    if (session.pokeIdleSummary?.huntState === "hunting") return { label: "Caçando", tone: "good" };
    return { label: "Verificando Hunt…", tone: "warning" };
  };
  const renderPanelSummary = await loadFunction("../src/panel/panel.js", "renderPokeIdleSummary", {
    escapeHtml,
    formatPokeIdleHuntDuration: () => "",
    pokeIdleState,
    statusPresentation,
  });
  const summary = sanitizePokeIdleSummary({
    trainerLevel: 42,
    ultraBalls: 37,
    goldenPotions: 12,
    huntState: "hunting",
    activePokemon: { name: "Pikachu", sprite: "data:image/png;base64,aGVsbG8=" },
    shiniesSeen: 14,
    shiniesCaught: 3,
    rareDrops: [{ field: "fragShiny", name: "Shiny Stone Fragment", count: 2 }],
    bestPokemon: { name: "Pikachu", shiny: true, note: 8.6254 },
  });
  assert.ok(summary);
  assert.match(renderName("Conta Teste", summary), /Conta Teste.*Nv\. 42/);

  const standard = renderSummary(summary, "hunting", "xp");
  const standardText = standard.replace(/<[^>]*>/g, "");
  assert.ok(standardText.indexOf("Pokébolas: 37") < standardText.indexOf("Poções: 12"));
  assert.ok(standard.indexOf("pokeidle-summary-huntline") < standard.indexOf("pokeidle-inventory-line"));
  assert.ok(standard.indexOf("pokeidle-inventory-line") < standard.indexOf("Shiny:"));
  assert.match(standard, /pokeidle-hunt-indicator active/);
  assert.match(standard, /src="data:image\/png;base64,aGVsbG8="/);
  assert.match(standard, /pokeidle-inventory-line low-stock/);
  assert.doesNotMatch(standard, /Hunt ativa/);
  assert.match(standardText, /Shiny: 14\/3/);
  assert.match(standardText, /Pikachu · 8,625/);
  assert.doesNotMatch(standardText, /Destaque|nota|Drops raros/);

  const stocked = renderSummary({ ...summary, ultraBalls: 1000, goldenPotions: 1000 }, "hunting", "xp");
  assert.match(stocked, /Pokébolas: 1000 · Poções: 1000/);
  assert.doesNotMatch(stocked, /pokeidle-inventory-line low-stock/);
  const lowPotions = renderSummary({ ...summary, ultraBalls: 1000, goldenPotions: 999 }, "hunting", "xp");
  assert.match(lowPotions, /pokeidle-inventory-line low-stock/);

  const standardPanelText = renderPanelSummary(summary, { status: "running" }, "xp").replace(/<[^>]*>/g, "");
  assert.match(standardPanelText, /Pokébolas: 37[\s\S]*Poções: 12[\s\S]*Shiny: 14\/3/);
  assert.doesNotMatch(standardPanelText, /Destaque|nota|Drops raros/);
  const standardPanel = renderPanelSummary(summary, { status: "running" }, "xp");
  assert.match(standardPanel, /pokeidle-hunt-indicator active/);
  assert.match(standardPanel, /src="data:image\/png;base64,aGVsbG8="/);
  assert.match(standardPanel, /pokeidle-inventory-line low-stock/);
  assert.doesNotMatch(standardPanel, /Hunt ativa/);

  const outland = renderSummary(summary, "hunting", "outland");
  const outlandText = outland.replace(/<[^>]*>/g, "");
  assert.ok(outlandText.indexOf("Pokébolas: 37") < outlandText.indexOf("Poções: 12"));
  assert.doesNotMatch(outlandText, /Shiny:/);
  assert.match(outlandText, /Drops raros:[\s\S]*2× Shiny Stone Fragment/);

  const outlandPanelText = renderPanelSummary(summary, { status: "running" }, "outland").replace(/<[^>]*>/g, "");
  assert.doesNotMatch(outlandPanelText, /Shiny:/);
  assert.match(outlandPanelText, /Drops raros:[\s\S]*2× Shiny Stone Fragment/);

  const renderAccount = await loadFunction("../src/panel/panel.js", "renderAccount", {
    escapeHtml,
    statusPresentation,
    formatMemory: () => "0 MiB",
    renderPokeIdleSummary: renderPanelSummary,
    renderGrandLineSummary: () => "",
    renderValorIdleSummary: () => "",
  });
  const accountHtml = renderAccount(
    { id: "account-id", name: "Conta Teste", autoHuntMode: "outland" },
    { integrationId: "pokeidle" },
    new Map([["account-id", { status: "running", pokeIdleSummary: summary, memoryMiB: 0 }]]),
  );
  assert.match(accountHtml, /Conta Teste.*Nv\. 42/);
});

test("both summaries show total hours and minutes only for an active hunt with a known clock", async () => {
  for (const path of ["src/renderer/renderer.js", "src/panel/panel.js"]) {
    const source = await readFile(path, "utf8");
    const start = source.indexOf("function formatPokeIdleHuntDuration(");
    const end = source.indexOf("\nfunction ", start + 1);
    assert.ok(start >= 0 && end > start, path);
    const format = runInNewContext(`${source.slice(start, end)}; formatPokeIdleHuntDuration`) as
      (summary: { sessionStartedAt: number | null }, state: string, now: number) => string;
    assert.equal(format({ sessionStartedAt: 0 }, "hunting", 91_800_000), "25h 30min");
    assert.equal(format({ sessionStartedAt: 0 }, "hunting", 59_999), "0h 00min");
    assert.equal(format({ sessionStartedAt: null }, "hunting", 60_000), "");
    assert.equal(format({ sessionStartedAt: 0 }, "idle", 60_000), "");
  }
});
