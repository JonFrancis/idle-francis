import assert from "node:assert/strict";
import { test } from "node:test";
import { RuntimeCoordinator } from "../src/main/runtime/runtime-coordinator.js";

test("starting a registered game session reports it as running on its host", async () => {
  const startedSessionIds: string[] = [];
  const coordinator = new RuntimeCoordinator("windows", {
    start: async (session) => {
      startedSessionIds.push(session.id);
    },
    stop: async () => {},
  });

  coordinator.registerSession({
    id: "pokeidle-main",
    kind: "game",
    label: "PokéIdle principal",
  });

  await coordinator.startSession("pokeidle-main");

  assert.deepEqual(startedSessionIds, ["pokeidle-main"]);
  assert.deepEqual(coordinator.snapshot(), {
    host: "windows",
    sessions: [
      {
        id: "pokeidle-main",
        kind: "game",
        label: "PokéIdle principal",
        status: "running",
      },
    ],
  });
});
