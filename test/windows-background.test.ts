import assert from "node:assert/strict";
import test from "node:test";
import { bindWindowsBackgroundBehavior } from "../src/main/runtime/windows-background.js";
import { GameSessionManager } from "../src/main/games/game-session-manager.js";

test("losing Windows focus applies Ultra to the visible PokéIdle session", () => {
  const listeners = new Map<string, () => void>();
  let mode = "";
  let visible = false;
  const sessions = new GameSessionManager({
    create() {
      return {
        show() { visible = true; }, hide() { visible = false; }, focus() {}, close() {},
        setBackgroundThrottling() {}, setBounds() {}, setGameMode(value) { mode = value; },
      };
    },
  });
  bindWindowsBackgroundBehavior({
    minimize(listener) { listeners.set("minimize", listener); },
    restore(listener) { listeners.set("restore", listener); },
    focus(listener) { listeners.set("focus", listener); },
    blur(listener) { listeners.set("blur", listener); },
    close() {}, hide() {},
  }, (value) => sessions.setBackgrounded(value), () => false, (value) => sessions.setWindowFocused(value));
  sessions.start("group", { id: "account", name: "Conta" }, "https://pokeidle.io/app");
  listeners.get("blur")?.();
  assert.equal(mode, "ultra");
  assert.equal(visible, true);
  listeners.get("focus")?.();
  assert.equal(visible, true);
  sessions.dispose();
});

test("Windows minimize and restore update background mode, and close hides until an explicit quit", () => {
  const listeners = new Map<string, (...args: never[]) => void>();
  let hideCount = 0;
  let quitting = false;
  const backgroundStates: boolean[] = [];
  bindWindowsBackgroundBehavior({
    minimize(listener) { listeners.set("minimize", listener as (...args: never[]) => void); },
    restore(listener) { listeners.set("restore", listener as (...args: never[]) => void); },
    focus() {}, blur() {},
    close(listener) { listeners.set("close", listener as (...args: never[]) => void); },
    hide() { hideCount += 1; },
  }, (backgrounded) => backgroundStates.push(backgrounded), () => quitting);

  listeners.get("minimize")?.();
  listeners.get("restore")?.();
  assert.deepEqual(backgroundStates, [true, false]);

  let closePrevented = false;
  listeners.get("close")?.({ preventDefault() { closePrevented = true; } } as never);
  assert.equal(closePrevented, true);
  assert.equal(hideCount, 1);
  assert.equal(backgroundStates.at(-1), true);

  quitting = true;
  closePrevented = false;
  listeners.get("close")?.({ preventDefault() { closePrevented = true; } } as never);
  assert.equal(closePrevented, false);
  assert.equal(hideCount, 1);
});
