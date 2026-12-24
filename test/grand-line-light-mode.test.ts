import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import test from "node:test";
import { grandLineLightModeScript } from "../src/main/games/grand-line-light-mode.js";

test("Grand Line Light mode waits for controls mounted after the background transition", () => {
  const timers = new Map<number, () => void>();
  const observers: Array<{ active: boolean; trigger: () => void }> = [];
  let nextTimerId = 0;
  let totalClicks = 0;
  let button: { clickCount: number; selected: boolean } | undefined;
  const window = {
    getComputedStyle: () => ({ display: "block", visibility: "visible", opacity: "1" }),
    setTimeout(callback: () => void) { const id = ++nextTimerId; timers.set(id, callback); return id; },
    clearTimeout(id: number) { timers.delete(id); },
  };
  class FakeMutationObserver {
    readonly #record: { active: boolean; trigger: () => void };
    #active = true;
    constructor(private readonly callback: () => void) {
      this.#record = { active: true, trigger: () => { if (this.#active) this.callback(); } };
      observers.push(this.#record);
    }
    observe() {}
    disconnect() { this.#active = false; this.#record.active = false; }
  }
  const document = {
    documentElement: {},
    querySelectorAll(selector: string) {
      if (selector === "select") return [];
      if (!button) return [];
      const current = button;
      return [{
        textContent: "Modo Light",
        className: "",
        parentElement: null,
        matches: (query: string) => current.selected && query.includes("aria-pressed"),
        closest: () => null,
        getBoundingClientRect: () => ({ width: 100, height: 20 }),
        click: () => { current.clickCount += 1; totalClicks += 1; current.selected = true; },
      }];
    },
  };

  runInNewContext(grandLineLightModeScript(true), {
    document,
    window,
    MutationObserver: FakeMutationObserver,
  });
  assert.equal(timers.size, 1);
  assert.equal(button, undefined);

  button = { clickCount: 0, selected: false };
  observers[0]?.trigger();
  const retryId = [...timers.keys()][0];
  const retry = retryId === undefined ? undefined : timers.get(retryId);
  assert.ok(retry);
  if (retryId !== undefined) timers.delete(retryId);
  retry();

  assert.ok(button);
  assert.equal(button.clickCount, 1);
  assert.equal(totalClicks, 1);
  assert.equal(timers.size, 0);
  assert.equal(observers[0]?.active, true);

  observers[0]?.trigger();
  const selectedRetryId = [...timers.keys()][0];
  const selectedRetry = selectedRetryId === undefined ? undefined : timers.get(selectedRetryId);
  assert.ok(selectedRetry);
  if (selectedRetryId !== undefined) timers.delete(selectedRetryId);
  selectedRetry();

  button = { clickCount: 0, selected: false };
  observers[0]?.trigger();
  const nextRetryId = [...timers.keys()][0];
  const nextRetry = nextRetryId === undefined ? undefined : timers.get(nextRetryId);
  assert.ok(nextRetry);
  if (nextRetryId !== undefined) timers.delete(nextRetryId);
  nextRetry();
  assert.equal(button.clickCount, 1);
  assert.equal(totalClicks, 2);
});

test("disabling Grand Line background automation cancels pending retries", () => {
  const timers = new Map<number, () => void>();
  const observers: Array<{ trigger: () => void }> = [];
  let nextTimerId = 0;
  let clickCount = 0;
  let controlsAvailable = false;
  const window = {
    getComputedStyle: () => ({ display: "block", visibility: "visible", opacity: "1" }),
    setTimeout(callback: () => void) { const id = ++nextTimerId; timers.set(id, callback); return id; },
    clearTimeout(id: number) { timers.delete(id); },
  };
  class FakeMutationObserver {
    #active = true;
    constructor(private readonly callback: () => void) { observers.push({ trigger: () => { if (this.#active) this.callback(); } }); }
    observe() {}
    disconnect() { this.#active = false; }
  }
  const document = {
    documentElement: {},
    querySelectorAll(selector: string) {
      if (selector === "select") return [];
      if (!controlsAvailable) return [];
      return [{
        textContent: "Modo Light", className: "", parentElement: null,
        matches: () => false, closest: () => null,
        getBoundingClientRect: () => ({ width: 100, height: 20 }),
        click: () => { clickCount += 1; },
      }];
    },
  };

  runInNewContext(grandLineLightModeScript(true), { document, window, MutationObserver: FakeMutationObserver });
  runInNewContext(grandLineLightModeScript(false), { document, window, MutationObserver: FakeMutationObserver });
  controlsAvailable = true;
  observers[0]?.trigger();

  assert.equal(timers.size, 0);
  assert.equal(clickCount, 0);
});
