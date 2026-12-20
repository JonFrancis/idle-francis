import assert from "node:assert/strict";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { grandLineAutoEnterScript } from "../src/main/games/grand-line-auto-enter.js";

interface Candidate {
  tagName: "A" | "BUTTON";
  href?: string;
  target?: string;
  innerText: string;
  textContent: string;
  disabled: boolean;
  insideAuthForm: boolean;
  clicks: number;
}

function candidate(tagName: Candidate["tagName"], text: string, href?: string): Candidate {
  return {
    tagName,
    ...(href === undefined ? {} : { href }),
    innerText: text,
    textContent: text,
    disabled: false,
    insideAuthForm: false,
    clicks: 0,
  };
}

function runAutoEnter(candidates: Candidate[], token: string | null, authFormVisible = false) {
  let interval: (() => void) | undefined;
  const authForm = authFormVisible ? {
    disabled: false,
    getAttribute: () => null,
    getBoundingClientRect: () => ({ width: 100, height: 40 }),
    getClientRects: () => [1],
  } : null;
  const window = {
    location: {
      href: "https://grandline.idleverse.online/",
      origin: "https://grandline.idleverse.online",
    },
    sessionStorage: { getItem: (key: string) => key === "gla.token" ? token : null },
    getComputedStyle: () => ({ display: "block", visibility: "visible", opacity: "1" }),
    setInterval: (callback: () => void) => { interval = callback; return 1; },
    clearInterval: () => { interval = undefined; },
  };
  const document = {
    querySelector: () => authForm,
    querySelectorAll: (selector: string) => candidates.filter((item) =>
      item.tagName === "A" ? selector.includes("a[href]") : selector.includes("button")
    ).map((item) => ({
      ...item,
      getAttribute: () => null,
      getBoundingClientRect: () => ({ width: 40, height: 20 }),
      getClientRects: () => [1],
      closest: () => item.insideAuthForm ? authForm : null,
      click: () => { item.clicks += 1; },
    })),
  };
  const result = runInNewContext(grandLineAutoEnterScript(true), { window, document, URL });
  return { result, candidates, tick: () => interval?.() };
}

test("Grand Line auto-entry clicks the exact internal Jogar link after session restoration", () => {
  const jogar = candidate("A", "JOGAR", "/play/index.html");
  const jogarAgora = candidate("A", "JOGAR AGORA", "/play/index.html");
  const page = runAutoEnter([jogar, jogarAgora], "restored-session");

  assert.equal(page.result, true);
  assert.equal(jogar.clicks, 1);
  assert.equal(jogarAgora.clicks, 0);
});

test("Grand Line auto-entry waits for a visible entry link and never clicks login UI", () => {
  const jogar = candidate("A", "Jogar", "/play/index.html");
  const page = runAutoEnter([jogar], "restored-session", true);

  assert.equal(page.result, false);
  page.tick();
  assert.equal(jogar.clicks, 0);
});

test("Grand Line auto-entry does not click an external Jogar link", () => {
  const external = candidate("A", "Jogar", "https://example.com/play/index.html");
  const page = runAutoEnter([external], "restored-session");

  assert.equal(page.result, false);
  page.tick();
  assert.equal(external.clicks, 0);
});
