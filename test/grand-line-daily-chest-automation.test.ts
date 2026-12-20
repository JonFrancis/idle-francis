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

class FakeGameElement {
  tagName: string;
  className: string;
  disabled = false;
  hidden: boolean;
  noBox = false;
  parentElement?: FakeGameElement;
  dataset: Record<string, string> = {};
  attributes = new Map<string, string>();
  children: FakeGameElement[] = [];
  ownText: string;
  onClick: () => void = () => {};

  constructor(tagName: string, className = "", text = "", hidden = false) {
    this.tagName = tagName.toUpperCase();
    this.className = className;
    this.ownText = text;
    this.hidden = hidden;
  }

  get innerText(): string {
    if (this.hidden) return "";
    return [this.ownText, ...this.children.filter((child) => !child.hidden).map((child) => child.innerText)]
      .filter(Boolean).join(" ");
  }

  set innerText(value: string) { this.ownText = value; }

  get textContent(): string {
    return [this.ownText, ...this.children.map((child) => child.textContent)].filter(Boolean).join(" ");
  }

  set textContent(value: string) { this.ownText = value; }

  getAttribute(name: string): string | null { return this.attributes.get(name) ?? null; }

  setAttribute(name: string, value: string): void { this.attributes.set(name, value); }

  getBoundingClientRect(): { width: number; height: number } {
    return this.hidden || this.noBox ? { width: 0, height: 0 } : { width: 120, height: 36 };
  }

  getClientRects(): number[] { return this.hidden || this.noBox ? [] : [1]; }

  append(child: FakeGameElement): void {
    child.parentElement = this;
    this.children.push(child);
  }

  click(): void { if (!this.disabled && !this.hidden) this.onClick(); }

  querySelectorAll(selector: string): FakeGameElement[] {
    const selectors = selector.split(",").map((item) => item.trim());
    const descendants = this.children.flatMap((child) => [child, ...child.querySelectorAll("*" )]);
    return descendants.filter((element) => selectors.some((item) => matchesFakeSelector(element, item)));
  }

  querySelector(selector: string): FakeGameElement | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }
}

function matchesFakeSelector(element: FakeGameElement, selector: string): boolean {
  if (selector === "*") return true;
  if (selector === "button") return element.tagName === "BUTTON";
  if (selector === '[role="button"]') return element.getAttribute("role") === "button";
  if (selector === "a[href]") return element.tagName === "A" && element.getAttribute("href") !== null;
  if (selector === "[tabindex]") return element.getAttribute("tabindex") !== null;
  const classMatch = /^\.([\w-]+)$/.exec(selector);
  const className = classMatch?.[1];
  return className ? element.className.split(/\s+/).includes(className) : false;
}

interface DailyRewardHarnessOptions {
  startAtChest?: boolean;
  label?: string;
  tagName?: string;
  href?: string;
  openOnRouteClick?: boolean;
  rewardKind?: "berries" | "choice";
  cardText?: string;
  previousAttempt?: { date: string; label: string };
  extraDailyButtons?: string[];
  orphanDailyButton?: boolean;
  cardHasNoBox?: boolean;
  openOnDayTileClick?: boolean;
  dayTileHasNoBox?: boolean;
}

function runClaimWithDailyReward(rewardText: string, optionsOrStartAtChest: DailyRewardHarnessOptions | boolean = {}) {
  const options = typeof optionsOrStartAtChest === "boolean"
    ? { startAtChest: optionsOrStartAtChest }
    : optionsOrStartAtChest;
  const state = { routeClicks: 0, chestClicks: 0, collectClicks: 0, claimed: false };
  const body = new FakeGameElement("body");
  const route = new FakeGameElement("div", "gla-rota");
  const summary = new FakeGameElement("div", "gla-rota-texto", rewardText);
  const footer = new FakeGameElement("div", "gla-rota-pe");
  footer.noBox = Boolean(options.cardHasNoBox);
  const footerInner = new FakeGameElement("div", "gla-rota-pe-in");
  const cardDescription = new FakeGameElement("div", "gla-rota-card-text", options.cardText ?? "");
  const routeButton = new FakeGameElement(options.tagName ?? "button", "gla-rota-btn gla-rota-abrir", options.label ?? "ABRIR · DIA 2");
  const dayTile = new FakeGameElement("div", "gla-rota-d hoje clicavel", "Dia 2");
  dayTile.noBox = Boolean(options.dayTileHasNoBox);
  dayTile.dataset.d = "2";
  if (options.href) routeButton.setAttribute("href", options.href);
  const extraButtons = (options.extraDailyButtons ?? []).map((label) =>
    new FakeGameElement("button", "gla-rota-btn gla-rota-abrir", label));
  const modal = new FakeGameElement("div", "gla-rota-r", "", !options.startAtChest);
  const title = new FakeGameElement("div", "gla-rota-r-titulo", "Baú do Dia");
  const hint = new FakeGameElement("div", "gla-rota-r-dica", "Clique no baú para abrir");
  const chest = new FakeGameElement("button", "gla-rota-r-bau", "");
  const prizes = new FakeGameElement("div", "gla-rota-r-premios", "", true);
  const tile = new FakeGameElement("div", "gla-rota-r-tile", options.rewardKind === "choice" ? "5 Fragmentos" : "750 Berries", true);
  tile.dataset.k = options.rewardKind === "choice" ? "fragmentos" : "berries";
  const actions = new FakeGameElement("div", "gla-rota-r-acoes", "", true);
  const collect = new FakeGameElement("button", options.rewardKind === "choice" ? "gla-rota-btn azul" : "gla-rota-btn", options.rewardKind === "choice" ? "Escolher" : "Coletar", true);
  actions.append(collect);
  prizes.append(tile);
  modal.append(title);
  modal.append(chest);
  modal.append(hint);
  modal.append(prizes);
  modal.append(actions);
  route.append(summary);
  route.append(dayTile);
  footer.append(cardDescription);
  footerInner.append(routeButton);
  for (const extraButton of extraButtons) footerInner.append(extraButton);
  footer.append(footerInner);
  route.append(footer);
  route.hidden = Boolean(options.startAtChest);
  if (options.orphanDailyButton) body.append(routeButton);
  else body.append(route);
  body.append(modal);

  routeButton.onClick = () => {
    state.routeClicks += 1;
    if (options.openOnRouteClick !== false) {
      modal.hidden = false;
      route.hidden = true;
    }
  };
  dayTile.onClick = () => {
    if (options.openOnDayTileClick) {
      modal.hidden = false;
      route.hidden = true;
    }
  };
  chest.onClick = () => {
    state.chestClicks += 1;
    chest.disabled = true;
    hint.hidden = true;
    prizes.hidden = false;
    tile.hidden = false;
    actions.hidden = false;
    collect.hidden = false;
  };
  collect.onClick = () => {
    state.collectClicks += 1;
    state.claimed = true;
    modal.hidden = true;
    route.hidden = false;
    routeButton.innerText = "Coletado";
    routeButton.disabled = true;
  };

  const document = { body, querySelectorAll: (selector: string) => body.querySelectorAll(selector) };
  const window = {
    location: { href: "https://grandline.idleverse.online/play/index.html", origin: "https://grandline.idleverse.online" },
    getComputedStyle: (element: FakeGameElement) => ({ display: element.hidden ? "none" : "block", visibility: "visible", opacity: "1" }),
  };
  const values = new Map<string, string>();
  if (options.previousAttempt) {
    values.set("idle-francis:grandline:daily-chest:last-attempt:v1", JSON.stringify(options.previousAttempt));
  }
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
  return { result, state };
}

function runClaimOnPageWithoutDailyReward(bodyText: string, pageTitle: string) {
  const body = { innerText: bodyText, textContent: bodyText };
  const document = { body, title: pageTitle, querySelectorAll: () => [] };
  const window = {
    location: { href: "https://grandline.idleverse.online/play/index.html", origin: "https://grandline.idleverse.online" },
  };
  const localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  return runInNewContext(grandLineDailyChestClaimScript(), { window, document, localStorage, URL, Intl, Date, Promise });
}

test("Grand Line daily reward automation opens the chest and confirms collection", async () => {
  const page = runClaimWithDailyReward("Baú do Dia 750 Berries");

  assert.equal(await page.result, "claimed");
  assert.deepEqual(page.state, { routeClicks: 1, chestClicks: 1, collectClicks: 1, claimed: true });
});

test("Grand Line allows a visible daily button inside a layout-only reward container", async () => {
  const page = runClaimWithDailyReward("750 Berries", { cardHasNoBox: true });
  assert.equal(await page.result, "claimed");
  assert.deepEqual(page.state, { routeClicks: 1, chestClicks: 1, collectClicks: 1, claimed: true });
});

test("Grand Line daily reward automation resumes an already-open chest", async () => {
  const page = runClaimWithDailyReward("Baú do Dia 750 Berries", true);

  assert.equal(await page.result, "claimed");
  assert.deepEqual(page.state, { routeClicks: 0, chestClicks: 1, collectClicks: 1, claimed: true });
});

test("Grand Line daily reward automation skips rewards that require keys or a choice", async () => {
  const page = runClaimWithDailyReward("750 Berries", { cardText: "custo 1 chave · escolha um personagem" });

  assert.equal(await page.result, "unavailable:cost-or-choice:custo,chave,escolha");
  assert.deepEqual(page.state, { routeClicks: 0, chestClicks: 0, collectClicks: 0, claimed: false });

  const choice = runClaimWithDailyReward("750 Berries", { cardText: "escolha um personagem" });
  assert.equal(await choice.result, "unavailable:cost-or-choice:escolha");
  assert.equal(choice.state.routeClicks, 0);

  const otherRewardChoice = runClaimWithDailyReward("750 Berries · outros dias exigem fragmentos à escolha");
  assert.equal(await otherRewardChoice.result, "claimed");
});

test("Grand Line skips other chest controls and multiple daily targets", async () => {
  const otherChest = runClaimWithDailyReward("Baú do Dia 750 Berries", { label: "ABRIR BAÚ" });
  assert.match(await otherChest.result, /^unavailable:no-visible-daily-target/);
  assert.equal(otherChest.state.routeClicks, 0);

  const ambiguous = runClaimWithDailyReward("Baú do Dia 750 Berries", {
    extraDailyButtons: ["ABRIR · DIA 3"],
  });
  assert.equal(await ambiguous.result, "unavailable:multiple-daily-targets");
  assert.equal(ambiguous.state.routeClicks, 0);
});

test("Grand Line reports visible daily context and related labels when its control is unrecognized", async () => {
  const page = runClaimWithDailyReward("Baú do Dia 750 Berries", { label: "ABRIR BAÚ" });
  assert.match(await page.result, /^unavailable:no-visible-daily-target/);
  assert.equal(page.state.routeClicks, 0);
});

test("Grand Line reports the button ancestry when its daily control is outside the reward route", async () => {
  const page = runClaimWithDailyReward("Baú do Dia 750 Berries", { orphanDailyButton: true });
  assert.equal(
    await page.result,
    "unavailable:no-visible-daily-target:button=abrir · dia 2:ancestors=0:gla-rota-btn.gla-rota-abrir:abrir · dia 2:diagnostic=card=missing",
  );
  assert.equal(page.state.routeClicks, 0);
});

test("Grand Line reports a short page diagnostic when no daily reward text is visible", async () => {
  assert.equal(
    await runClaimOnPageWithoutDailyReward("Entre no jogo para continuar", "Grand Line"),
    "unavailable:no-visible-daily-target:path=/play/index.html:title=grand line:text=entre no jogo para continuar:controls=none",
  );
});

test("Grand Line daily button remains eligible when its card shows berries without a heading", async () => {
  const page = runClaimWithDailyReward("750 Berries");
  assert.equal(await page.result, "claimed");
  assert.equal(page.state.claimed, true);
});

test("Grand Line chest automation retries an unchanged daily reward after a failed click", async () => {
  const page = runClaimWithDailyReward("Baú do Dia 750 Berries", { openOnRouteClick: false });

  assert.equal(await page.result, "unavailable:button-unchanged");
  assert.equal(page.state.chestClicks, 0);
});

test("Grand Line opens the daily reward from its clickable current-day tile when the footer button does not respond", async () => {
  const page = runClaimWithDailyReward("750 Berries", {
    openOnRouteClick: false,
    openOnDayTileClick: true,
    dayTileHasNoBox: true,
  });
  assert.equal(await page.result, "claimed");
  assert.deepEqual(page.state, { routeClicks: 1, chestClicks: 1, collectClicks: 1, claimed: true });
});

test("Grand Line daily chest accepts only an internal daily reward link", async () => {
  const internalPage = runClaimWithDailyReward("Baú do Dia 750 Berries", {
    tagName: "a", href: "/play/index.html?daily=2",
  });
  assert.equal(await internalPage.result, "claimed");

  const externalPage = runClaimWithDailyReward("Baú do Dia 750 Berries", {
    tagName: "a", href: "https://example.com/claim",
  });
  assert.match(await externalPage.result, /^unavailable:no-visible-daily-target/);
  assert.equal(externalPage.state.routeClicks, 0);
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
