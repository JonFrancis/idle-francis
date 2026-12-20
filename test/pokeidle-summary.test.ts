import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { runInNewContext } from "node:vm";
import { pokeIdleSummaryScript, sanitizePokeIdleSummary } from "../src/main/games/pokeidle-summary.js";

test("PokéIdle summary keeps a compact active Pokémon with its inline sprite", () => {
  const summary = sanitizePokeIdleSummary({
    huntState: "hunting",
    activePokemon: { name: "Pikachu", sprite: "data:image/png;base64,aGVsbG8=" },
  });

  assert.equal(summary?.activePokemon?.name, "Pikachu");
  assert.equal(summary?.activePokemon?.sprite, "data:image/png;base64,aGVsbG8=");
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
  let reported: { sessionStartedAt: number; huntState: string } | undefined;
  const window = {
    __pokeidleHunt: { calculo: { eu: () => ({ nick: "Test", huntSlug: "forest" }) } },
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
  assert.ok(Math.abs((reported?.sessionStartedAt ?? 0) - (now - 8_130_000)) <= 5_000);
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
