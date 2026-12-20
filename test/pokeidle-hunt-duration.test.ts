import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { runInNewContext } from "node:vm";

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
