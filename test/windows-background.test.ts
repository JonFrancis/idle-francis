import assert from "node:assert/strict";
import test from "node:test";
import { bindWindowsBackgroundBehavior } from "../src/main/runtime/windows-background.js";

test("Windows minimize and restore update background mode, and close hides until an explicit quit", () => {
  const listeners = new Map<string, (...args: never[]) => void>();
  let hideCount = 0;
  let quitting = false;
  const backgroundStates: boolean[] = [];
  bindWindowsBackgroundBehavior({
    minimize(listener) { listeners.set("minimize", listener as (...args: never[]) => void); },
    restore(listener) { listeners.set("restore", listener as (...args: never[]) => void); },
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
