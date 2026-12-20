import assert from "node:assert/strict";
import test from "node:test";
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
