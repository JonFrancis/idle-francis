import assert from "node:assert/strict";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { grandLineDailyChestClaimScript } from "../src/main/games/grand-line-daily-chest-automation.js";
import {
  GRAND_LINE_DAILY_CHEST_MAX_ATTEMPTS,
  GRAND_LINE_DAILY_CHEST_RETRY_MS,
  grandLineDailyChestDateKey,
  grandLineDailyChestRetryDelayMs,
  nextGrandLineDailyChestRun,
} from "../src/main/games/grand-line-daily-chest-schedule.js";

interface ChestButton {
  tagName?: string;
  className?: string;
  innerText: string;
  textContent: string;
  disabled: boolean;
  hidden: boolean;
  parentElement?: ChestContainer;
  click(): void;
  getAttribute(name: string): string | null;
  getBoundingClientRect(): { width: number; height: number };
  getClientRects(): number[];
}

interface ChestContainer {
  className?: string;
  innerText: string;
  textContent: string;
  parentElement?: ChestContainer;
  getAttribute(name: string): string | null;
  getBoundingClientRect(): { width: number; height: number };
  getClientRects(): number[];
}

function makeButton(label = "ABRIR - DIA 2") {
  const button: ChestButton = {
    tagName: "BUTTON",
    className: "gla-rota-btn gla-rota-abrir",
    innerText: label,
    textContent: label,
    disabled: false,
    hidden: false,
    getAttribute: () => null,
    getBoundingClientRect: () => ({ width: 120, height: 30 }),
    getClientRects: () => button.hidden ? [] : [1],
    click: () => { button.hidden = true; },
  };
  const body: ChestContainer = {
    innerText: "",
    textContent: "",
    getAttribute: () => null,
    getBoundingClientRect: () => ({ width: 800, height: 600 }),
    getClientRects: () => [1],
  };
  const route: ChestContainer = {
    className: "gla-rota",
    innerText: "Rota diária: 750 Berries. Outras recompensas podem usar chaves ou exigir escolha.",
    textContent: "Rota diária: 750 Berries. Outras recompensas podem usar chaves ou exigir escolha.",
    parentElement: body,
    getAttribute: () => null,
    getBoundingClientRect: () => ({ width: 500, height: 400 }),
    getClientRects: () => [1],
  };
  const container: ChestContainer = {
    className: "gla-rota-pe",
    innerText: `Baú Diário 750 Berries ${label}`,
    textContent: `Baú Diário 750 Berries ${label}`,
    parentElement: route,
    getAttribute: () => null,
    getBoundingClientRect: () => ({ width: 200, height: 120 }),
    getClientRects: () => [1],
  };
  button.parentElement = container;
  return { button, container, route };
}

function runClaim(buttons: ChestButton[], containers: ChestContainer[], priorAttempt?: { date: string; label: string }, bodyText = "") {
  const values = new Map<string, string>();
  if (priorAttempt) values.set("idle-francis:grandline:daily-chest:last-attempt:v1", JSON.stringify(priorAttempt));
  const body = containers[0]?.parentElement?.parentElement ?? { innerText: bodyText, textContent: bodyText };
  if (bodyText) {
    body.innerText = bodyText;
    body.textContent = bodyText;
  }
  const document = {
    body,
    querySelectorAll: (selector: string) => selector.includes("button") ? buttons : [],
  };
  const window = {
    location: { href: "https://grandline.idleverse.online/play/index.html", origin: "https://grandline.idleverse.online" },
    getComputedStyle: () => ({ display: "block", visibility: "visible", opacity: "1" }),
  };
  const localStorage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  };
  const result = runInNewContext(grandLineDailyChestClaimScript(), {
    window, document, localStorage, URL, Intl, Date,
    setTimeout: (callback: () => void) => { callback(); return 1; },
    Promise,
  });
  return { result, values, containers };
}

test("Grand Line daily chest opens only the visible free daily reward", async () => {
  const { button, container } = makeButton();
  const page = runClaim([button], [container]);

  assert.equal(await page.result, "claimed");
  assert.equal(button.hidden, true);
});

test("Grand Line chest automation skips other chests, costs, and ambiguous choices", async () => {
  const paid = makeButton("ABRIR BAÚ");
  const paidPage = runClaim([paid.button], [paid.container]);
  assert.equal(await paidPage.result, "unavailable:no-visible-daily-target");
  assert.equal(paid.button.hidden, false);

  const costly = makeButton();
  costly.container.innerText = "Baú Diário 750 Berries Custo 1 chave ABRIR - DIA 2";
  costly.container.textContent = costly.container.innerText;
  const costlyPage = runClaim([costly.button], [costly.container]);
  assert.equal(await costlyPage.result, "unavailable:cost-or-choice:custo,chave:ancestors=0:gla-rota-btn.gla-rota-abrir:--:-/1:gla-rota-pe:db:custo,chave/2:gla-rota:-b:chaves,escolha");
  assert.equal(costly.button.hidden, false);

  const first = makeButton();
  const second = makeButton("ABRIR - DIA 3");
  second.button.parentElement = first.container;
  second.container = first.container;
  const ambiguousPage = runClaim([first.button, second.button], [first.container]);
  assert.equal(await ambiguousPage.result, "unavailable:multiple-daily-targets");
  assert.equal(first.button.hidden, false);
  assert.equal(second.button.hidden, false);
});

test("Grand Line reports visible daily context and related labels when its control is unrecognized", async () => {
  const unrecognized = makeButton("ABRIR BAÚ");
  const page = runClaim([unrecognized.button], [unrecognized.container], undefined, "Baú Diário 750 Berries Abrir Baú");
  assert.equal(await page.result, "unavailable:no-visible-daily-target:daily-text=true:berries-text=true:controls=abrir bau:contexts=none");
  assert.equal(unrecognized.button.hidden, false);
});

test("Grand Line daily button remains eligible when its card shows berries without a heading", async () => {
  const { button, container } = makeButton();
  container.innerText = "750 Berries ABRIR · DIA 2";
  container.textContent = container.innerText;
  const page = runClaim([button], [container]);
  assert.equal(await page.result, "claimed");
  assert.equal(button.hidden, true);
});

test("Grand Line chest automation retries an unchanged daily reward after a failed click", async () => {
  const { button, container } = makeButton();
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const today = ["year", "month", "day"].map((type) => parts.find((part) => part.type === type)?.value).join("-");
  const page = runClaim([button], [container], { date: today, label: "abrir - dia 2" });

  assert.equal(await page.result, "claimed");
  assert.equal(button.hidden, true);
});

test("Grand Line chest automation releases a failed marker when the button stays available", async () => {
  const { button, container } = makeButton();
  button.click = () => {};
  const page = runClaim([button], [container]);

  assert.equal(await page.result, "unavailable:button-unchanged");
  assert.equal(page.values.has("idle-francis:grandline:daily-chest:last-attempt:v1"), false);
});

test("Grand Line daily chest accepts only an internal daily reward link", async () => {
  const internal = makeButton();
  internal.button.tagName = "A";
  internal.button.getAttribute = (name) => name === "href" ? "/play/index.html?daily=2" : null;
  const internalPage = runClaim([internal.button], [internal.container]);
  assert.equal(await internalPage.result, "claimed");

  const external = makeButton();
  external.button.tagName = "A";
  external.button.getAttribute = (name) => name === "href" ? "https://example.com/claim" : null;
  const externalPage = runClaim([external.button], [external.container]);
  assert.equal(await externalPage.result, "unavailable:no-visible-daily-target");
  assert.equal(external.button.hidden, false);
});

test("Grand Line daily chest retries at five-minute intervals up to ten sweeps", () => {
  assert.equal(GRAND_LINE_DAILY_CHEST_RETRY_MS, 5 * 60 * 1000);
  assert.equal(GRAND_LINE_DAILY_CHEST_MAX_ATTEMPTS, 10);
  assert.equal(grandLineDailyChestRetryDelayMs(1_000, new Date(181_000)), 120_000);
  assert.equal(grandLineDailyChestRetryDelayMs(1_000, new Date(400_000)), 0);
});

test("Grand Line daily schedule uses 00:05 São Paulo after the game's midnight reset", () => {
  const beforeReset = new Date("2026-12-11T02:59:00.000Z");
  const afterReset = new Date("2026-12-11T03:06:00.000Z");

  assert.equal(grandLineDailyChestDateKey(beforeReset), "2026-12-10");
  assert.equal(nextGrandLineDailyChestRun(beforeReset).toISOString(), "2026-12-11T03:05:00.000Z");
  assert.equal(nextGrandLineDailyChestRun(afterReset).toISOString(), "2026-12-12T03:05:00.000Z");
});
