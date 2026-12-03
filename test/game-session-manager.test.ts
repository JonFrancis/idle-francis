import assert from "node:assert/strict";
import test from "node:test";
import { GameSessionManager, type GameWindowFactory, type GameWindowHandle } from "../src/main/games/game-session-manager.js";

test("each game account gets its own persistent browser session and stays open independently", () => {
  const created: Array<{ accountId: string; partition: string; url: string }> = [];
  const handles: GameWindowHandle[] = [];
  const factory: GameWindowFactory = {
    create(input) {
      created.push({ accountId: input.accountId, partition: input.partition, url: input.url });
      const handle = { show() {}, focus() {}, close: input.onClosed };
      handles.push(handle);
      return handle;
    },
  };
  const sessions = new GameSessionManager(factory);

  sessions.start({ id: "account-1", name: "Main" }, "https://example.com");
  sessions.start({ id: "account-2", name: "Alt" }, "https://example.com");
  sessions.start({ id: "account-1", name: "Main" }, "https://example.com");

  assert.equal(created.length, 2);
  const [first, second] = created;
  assert.ok(first && second);
  assert.notEqual(first.partition, second.partition);
  assert.deepEqual(sessions.snapshot(), [
    { accountId: "account-1", status: "running" },
    { accountId: "account-2", status: "running" },
  ]);

  sessions.stop("account-1");
  assert.equal(sessions.status("account-1"), "stopped");
  assert.equal(sessions.status("account-2"), "running");
  assert.equal(handles.length, 2);
});
