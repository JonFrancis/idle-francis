import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const renderer = readFileSync(join(process.cwd(), "src/renderer/styles.css"), "utf8");
const home = readFileSync(join(process.cwd(), "src/renderer/home.css"), "utf8");

test("the game view follows the shared responsive account-header height", () => {
  assert.match(renderer, /:root\s*\{[^}]*--launcher-header-height:\s*66px;/s);
  assert.match(home, /@media\s*\(max-width:\s*1536px\)\s*\{\s*:root\s*\{\s*--launcher-header-height:\s*110px;\s*\}/);
  assert.match(home, /\.shell\.game-mode\s*\{[^}]*height:\s*calc\(100vh\s*-\s*var\(--launcher-header-height,\s*66px\)\);[^}]*margin-top:\s*var\(--launcher-header-height,\s*66px\);/s);
  assert.match(home, /#home-screen\.header-only\s*\{(?:(?!\}).)*\}/s);
  assert.doesNotMatch(home.match(/#home-screen\.header-only\s*\{(?:(?!\}).)*\}/s)?.[0] ?? "", /--launcher-header-height:/);
});
