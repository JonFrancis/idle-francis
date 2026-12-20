import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

test("Idle Francis does not expose or package the retired channel integration", () => {
  const read = (path: string) => readFileSync(path, "utf8");
  assert.doesNotMatch(read("src/renderer/index.html"), /data-nav="(?:twitch|kick)"|id="open-channels"|Streams &amp; Drops/i);
  assert.doesNotMatch(read("src/renderer/renderer.js"), /openChannels|case "(?:twitch|kick)"/);
  assert.doesNotMatch(read("src/main/preload.ts"), /channels:open|openChannels/);
  assert.doesNotMatch(read("src/main/main.ts"), /IdleterinoChannels|channels:open/);
  assert.doesNotMatch(read("scripts/package-windows.mjs"), /"src", "(?:channels|vendor)"/);
  for (const path of ["src/channels", "src/main/channels", "src/vendor/idleterino"]) {
    assert.equal(existsSync(path), false, path);
  }
});
