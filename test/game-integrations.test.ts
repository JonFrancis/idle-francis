import assert from "node:assert/strict";
import test from "node:test";
import { assertAccountCapacity, assertGroupAccountCapacity, getGameIntegration, isAllowedGameNavigation, isAllowedGamePopup, isPokeIdleMode } from "../src/main/games/integrations.js";

test("recognizes PokéIdle hostnames without matching unrelated lookalike domains", () => {
  assert.equal(getGameIntegration("https://pokeidle.io/app")?.id, "pokeidle");
  assert.equal(getGameIntegration("https://www.pokeidle.io/app")?.id, "pokeidle");
  assert.equal(getGameIntegration("https://valoridle.com.br/")?.id, "valor-idle");
  assert.equal(getGameIntegration("https://pokeidle.io.attacker.example")?.id, undefined);
  assert.equal(getGameIntegration("not a URL"), undefined);
});

test("accepts only the published PokéIdle economy modes", () => {
  assert.equal(isPokeIdleMode("ultra"), true);
  assert.equal(isPokeIdleMode("economy"), true);
  assert.equal(isPokeIdleMode("turbo"), false);
  assert.equal(isPokeIdleMode(null), false);
});

test("allows only secure game and PokéIdle login destinations in embedded navigation", () => {
  const pokeIdle = "https://pokeidle.io/";
  assert.equal(isAllowedGamePopup("https://accounts.google.com/", pokeIdle), true);
  assert.equal(isAllowedGamePopup("https://accounts.google.com.br/", pokeIdle), true);
  assert.equal(isAllowedGamePopup("https://login.kick.com/", pokeIdle), true);
  assert.equal(isAllowedGameNavigation("https://www.pokeidle.io/app", pokeIdle), true);
  assert.equal(isAllowedGameNavigation("http://self-hosted-game.local/", "http://self-hosted-game.local/"), true);
  assert.equal(isAllowedGamePopup("http://accounts.google.com/", pokeIdle), false);
  assert.equal(isAllowedGamePopup("https://google.com.attacker.example/", pokeIdle), false);
  assert.equal(isAllowedGamePopup("https://accounts.google.com/", "https://example.com/"), false);
  assert.equal(isAllowedGamePopup("https://external.example/", pokeIdle), false);
  assert.equal(isAllowedGamePopup("https://accounts.google.com/", "https://grandline.idleverse.online/play/"), true);
  assert.equal(isAllowedGamePopup("https://discord.com/", "https://grandline.idleverse.online/play/"), false);
});

test("enforces the four-account PokéIdle cap across groups on this installation", () => {
  const groups = [
    { id: "poke", name: "PokéIdle", url: "https://pokeidle.io/app", accounts: [{ id: "1", name: "A" }, { id: "2", name: "B" }] },
    { id: "other", name: "Outro endereço", url: "https://www.pokeidle.io/app", accounts: [{ id: "3", name: "C" }, { id: "4", name: "D" }] },
  ];

  assert.throws(() => assertAccountCapacity(groups, "poke"), /até 4 contas/i);
  assert.doesNotThrow(() => assertAccountCapacity(groups, "missing"));
});

test("prevents changing a game group URL to PokéIdle when it would exceed the cap", () => {
  const groups = [
    { id: "poke", name: "PokéIdle", url: "https://pokeidle.io/app", accounts: [{ id: "1", name: "A" }, { id: "2", name: "B" }, { id: "3", name: "C" }] },
    { id: "other", name: "Outro", url: "https://example.com", accounts: [{ id: "4", name: "D" }, { id: "5", name: "E" }] },
  ];

  assert.throws(() => assertGroupAccountCapacity(groups, "other", "https://pokeidle.io/app"), /limite de 4 contas/i);
});

test("recognizes Grand Line IdleVerse and enforces its two-account terms across groups", () => {
  const game = getGameIntegration("https://grandline.idleverse.online/play/index.html");
  assert.equal(game?.id, "grand-line-idleverse");
  assert.equal(game?.accountLimit, 2);
  assert.equal(game?.supportsBackgroundModes, false);

  const groups = [
    { id: "grand-line", name: "Grand Line", url: "https://grandline.idleverse.online/play/", accounts: [{ id: "1", name: "Principal" }, { id: "2", name: "Alt" }] },
  ];
  assert.throws(() => assertAccountCapacity(groups, "grand-line"), /até 2 contas/i);
});
