import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { hasActivePokeIdleXpEvent, pokeIdleHuntAutomationScript } from "../src/main/games/pokeidle-hunt-automation.js";

class FakeClassList {
  private readonly values = new Set<string>();
  contains(value: string) { return this.values.has(value); }
  add(value: string) { this.values.add(value); }
  remove(value: string) { this.values.delete(value); }
}

class FakeElement {
  classList = new FakeClassList();
  dataset: Record<string, string> = {};
  style: Record<string, string> = {};
  disabled = false;
  clientWidth = 300;
  parentElement: FakeElement | null = null;
  children: FakeElement[] = [];
  textContent = "";
  type = "";
  hidden = false;
  title = "";
  checked = false;
  value = "";
  isConnected = true;
  private readonly attributes = new Map<string, string>();
  private readonly listeners = new Map<string, Array<(event: any) => void>>();

  constructor(public id = "", public className = "") {
    for (const value of className.split(/\s+/).filter(Boolean)) this.classList.add(value);
  }

  get nextElementSibling(): FakeElement | null {
    if (!this.parentElement) return null;
    const index = this.parentElement.children.indexOf(this);
    return this.parentElement.children[index + 1] ?? null;
  }

  append(...elements: FakeElement[]) {
    for (const element of elements) {
      element.parentElement = this;
      this.children.push(element);
    }
  }

  insertBefore(element: FakeElement, reference: FakeElement) {
    const existing = this.children.indexOf(element);
    if (existing >= 0) this.children.splice(existing, 1);
    const index = this.children.indexOf(reference);
    element.parentElement = this;
    this.children.splice(index < 0 ? this.children.length : index, 0, element);
  }

  remove() {
    if (this.parentElement) {
      this.parentElement.children = this.parentElement.children.filter((child) => child !== this);
      this.parentElement = null;
    }
    this.isConnected = false;
  }

  addEventListener(type: string, callback: (event: any) => void) {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), callback]);
  }

  dispatch(type: string) {
    for (const callback of this.listeners.get(type) ?? []) callback({ stopPropagation() {} });
  }

  setAttribute(name: string, value: string) { this.attributes.set(name, value); }
  getAttribute(name: string) { return this.attributes.get(name) ?? null; }
  getBoundingClientRect() { return { width: 120 }; }
  getClientRects() { return [{}]; }
  closest() { return null; }
  click() { this.onClick?.(); }
  onClick?: () => void;
}

function makeScenario(initialMode: "manual" | "xp" | "outland" | "gold" = "xp", includeBest = true, legacyPreference: string | null = null) {
  let now = 1_000_000;
  let nextTimer = 0;
  const timers = new Map<number, { at: number; callback: () => void; interval?: number }>();
  const storedPreferences = new Map<string, string>();
  if (legacyPreference != null) storedPreferences.set("idle-francis:auto-xp-hunt-enabled", legacyPreference);
  const analysisCalls: Array<{ context: any; options: any }> = [];
  const bridgeModes: string[] = [];
  const confirmMessages: string[] = [];
  const confirmResponses: boolean[] = [];
  let rowClicks = 0;
  let mapOpens = 0;
  let mapMode: "mapa" | "lista" = "mapa";

  const huntParent = new FakeElement("hunt-parent");
  const huntButton = new FakeElement("hunt-button", "pih-btn pih-barra");
  huntParent.append(huntButton);
  const modal = new FakeElement("modal");
  modal.classList.add("hidden");
  const mapBox = new FakeElement("map-box");
  mapBox.dataset.modal = "mapa";
  const mapClose = new FakeElement("modal-fechar");
  mapClose.onClick = () => modal.classList.add("hidden");
  const mapOpen = new FakeElement("map-open");
  mapOpen.onClick = () => {
    mapOpens += 1;
    modal.classList.remove("hidden");
  };
  const mapModeButton = new FakeElement("map-mode-map");
  mapModeButton.dataset.modo = "mapa";
  mapModeButton.onClick = () => { mapMode = "mapa"; };
  const listModeButton = new FakeElement("map-mode-list");
  listModeButton.dataset.modo = "lista";
  listModeButton.onClick = () => { mapMode = "lista"; };
  const regionButton = new FakeElement("region");
  regionButton.dataset.regiao = "region-1";
  regionButton.setAttribute("aria-pressed", "true");
  const eu: Record<string, any> = { huntSlug: "wrong-hunt", noCentro: false };
  const marker = new FakeElement("best-hunt-marker");
  marker.dataset.slug = "best-hunt";
  marker.dataset.travado = "0";
  const huntRow = new FakeElement("best-hunt-row");
  huntRow.dataset.slug = "best-hunt";
  huntRow.onClick = () => {
    rowClicks += 1;
    if (rowClicks === 2) {
      eu.huntSlug = "best-hunt";
      modal.classList.add("hidden");
    }
  };
  const exitPanel = new FakeElement("hunt-saida");
  const exitButton = new FakeElement("ir-centro");

  const querySelector = (selector: string) => {
    switch (selector) {
      case "#p-ativo .pih-btn.pih-barra, .pih-btn.pih-barra": return huntButton;
      case "#modal": return modal;
      case "#modal .modal-caixa": return mapBox;
      case "#modal-fechar": return mapClose;
      case '.menu-topo button[data-modal="mapa"]': return mapOpen;
      case "#mapa-modo [data-modo].on": return mapMode === "lista" ? listModeButton : mapModeButton;
      case "#hunt-analyser .ha-cacar": return null;
      default: return null;
    }
  };
  const querySelectorAll = (selector: string) => {
    switch (selector) {
      case "#f-regiao [data-regiao]": return [regionButton];
      case "#mapa-modo [data-modo]": return [mapModeButton, listModeButton];
      case "#mapa-tela .marcador[data-slug]": return [marker];
      case "#ml-corpo .ml-linha[data-slug]": return [huntRow];
      default: return [];
    }
  };
  const document = {
    body: new FakeElement("body"),
    head: new FakeElement("head"),
    documentElement: new FakeElement("html"),
    createElement: (tag: string) => new FakeElement("", tag),
    querySelector,
    querySelectorAll,
    getElementById: (id: string) => ({
      "modal": modal,
      "modal-fechar": mapClose,
      "hunt-saida": exitPanel,
      "ir-centro": exitButton,
      "eco-ir-centro": null,
    } as Record<string, FakeElement | null>)[id] ?? null,
  };
  const setTimeoutFake = (callback: () => void, delay = 0) => {
    const id = ++nextTimer;
    timers.set(id, { at: now + delay, callback });
    return id;
  };
  const setIntervalFake = (callback: () => void, delay = 0) => {
    const id = ++nextTimer;
    timers.set(id, { at: now + delay, callback, interval: delay });
    return id;
  };
  const clearTimeoutFake = (id: number) => { timers.delete(id); };
  const storage = {
    getItem: (key: string) => storedPreferences.get(key) ?? null,
    setItem: (key: string, value: string) => { storedPreferences.set(key, value); },
    removeItem: (key: string) => { storedPreferences.delete(key); },
  };
  const window: Record<string, any> = {
    localStorage: storage,
    idleFrancisPokeIdleAutomation: {
      setMode: (mode: string) => { bridgeModes.push(mode); },
    },
    setTimeout: setTimeoutFake,
    clearTimeout: clearTimeoutFake,
    setInterval: setIntervalFake,
    clearInterval: clearTimeoutFake,
    addEventListener: () => {},
    removeEventListener: () => {},
    confirm: (message: string) => {
      confirmMessages.push(message);
      return confirmResponses.shift() ?? false;
    },
  };
  const pokemon = { id: 25, stats: {} };
  const handlers = new Map<string, Array<(event?: any) => void>>();
  window.__pokeidleHunt = {
    on(event: string, callback: (event?: any) => void) {
      handlers.set(event, [...(handlers.get(event) ?? []), callback]);
      return () => {};
    },
    calculo: {
      pronto: () => true,
      eu: () => eu,
      pkAtivo: () => pokemon,
      opcoes: () => ({}),
      contexto: () => ({
        hunts: [
          { slug: "regular-hunt", regiao: "kanto" },
          { slug: "outland-hunt", regiao: "outland" },
        ],
      }),
    },
    carregarJogo: async () => ({}),
    engine: {
      analisar: (_pokemon: unknown, context: any, options: any) => {
        analysisCalls.push({ context, options });
        return {
          linhas: includeBest
            ? [{ slug: "best-hunt", hunt: {}, regiao: "region-1", liberada: true, inviavel: false }]
            : [],
        };
      },
      regiaoDoMapa: (hunt: any) => hunt.regiao ?? hunt.area,
    },
  };

  const advance = async (milliseconds: number) => {
    const target = now + milliseconds;
    for (;;) {
      const next = [...timers.entries()]
        .filter(([, timer]) => timer.at <= target)
        .sort((left, right) => left[1].at - right[1].at)[0];
      if (!next) break;
      const [id, timer] = next;
      if (timer.interval) timers.set(id, { ...timer, at: timer.at + timer.interval });
      else timers.delete(id);
      now = timer.at;
      timer.callback();
      for (let i = 0; i < 8; i += 1) await Promise.resolve();
    }
    now = target;
    for (let i = 0; i < 8; i += 1) await Promise.resolve();
  };

  vm.runInNewContext(pokeIdleHuntAutomationScript(initialMode), {
    window,
    document,
    Date: { now: () => now },
  });
  return {
    advance,
    mode: () => window.__idleFrancisPokeIdleHunt.mode as string,
    selectedMode: () => (window.__idleFrancisPokeIdleHunt.modeSelect as FakeElement).value,
    modeOptions: () => window.__idleFrancisPokeIdleHunt.modeSelect.children.map((option: FakeElement) => ({ value: option.value, label: option.textContent })),
    confirmMessages,
    confirm(result: boolean) { confirmResponses.push(result); },
    selectMode(mode: string) {
      const selector = window.__idleFrancisPokeIdleHunt.modeSelect as FakeElement;
      selector.value = mode;
      selector.dispatch("change");
    },
    analysisCalls,
    bridgeModes,
    storedPreferences,
    eventXpOverride: () => window.__idleFrancisPokeIdleHunt.eventXpOverride as boolean,
    setEvent(event: unknown) { eu.evento = event; },
    get rowClicks() { return rowClicks; },
    get mapOpens() { return mapOpens; },
    get mapVisible() { return !modal.classList.contains("hidden"); },
    emit(event: string, payload?: unknown) {
      for (const callback of handlers.get(event) ?? []) callback(payload);
    },
  };
}

test("recognizes only live PokeIdle events with at least 50% XP", () => {
  const now = 1_000;
  assert.equal(hasActivePokeIdleXpEvent({ evento: { terminaEm: 1_001, xpTreinadorPct: 50 } }, now), true);
  assert.equal(hasActivePokeIdleXpEvent({ evento: { terminaEm: 1_001, xpPokemonPct: 125 } }, now), true);
  assert.equal(hasActivePokeIdleXpEvent({ evento: { terminaEm: 1_001, xpTreinadorPct: 49, xpPokemonPct: 49 } }, now), false);
  assert.equal(hasActivePokeIdleXpEvent({ evento: { terminaEm: 1_000, xpTreinadorPct: 100 } }, now), false);
  assert.equal(hasActivePokeIdleXpEvent({ evento: { xpTreinadorPct: 100 } }, now), false);
  assert.equal(hasActivePokeIdleXpEvent(null, now), false);
});

test("the selector persists each criterion and applies XP, Outland, and gold ordering", async () => {
  const scenario = makeScenario("xp", false);
  assert.deepEqual(scenario.modeOptions(), [
    { value: "manual", label: "Nenhum (manual)" },
    { value: "xp", label: "XP" },
    { value: "outland", label: "Outland" },
    { value: "gold", label: "Ouro" },
  ]);

  await scenario.advance(0);
  assert.equal(scenario.analysisCalls[0]?.options.ordem, "xp");
  assert.deepEqual(scenario.analysisCalls[0]?.context.hunts.map((hunt: any) => hunt.slug), ["regular-hunt", "outland-hunt"]);

  scenario.selectMode("outland");
  await scenario.advance(0);
  assert.equal(scenario.analysisCalls[1]?.options.ordem, "xp");
  assert.deepEqual(scenario.analysisCalls[1]?.context.hunts.map((hunt: any) => hunt.slug), ["outland-hunt"]);

  scenario.selectMode("gold");
  await scenario.advance(0);
  assert.equal(scenario.analysisCalls[2]?.options.ordem, "ouro");
  assert.deepEqual(scenario.analysisCalls[2]?.context.hunts.map((hunt: any) => hunt.slug), ["regular-hunt", "outland-hunt"]);

  scenario.selectMode("manual");
  await scenario.advance(0);
  assert.equal(scenario.mode(), "manual");
  assert.equal(scenario.analysisCalls.length, 3);
  assert.equal(scenario.storedPreferences.get("idle-francis:auto-hunt-mode"), "manual");
  assert.equal(scenario.storedPreferences.has("idle-francis:auto-xp-hunt-enabled"), false);
  assert.deepEqual(scenario.bridgeModes, ["outland", "gold", "manual"]);
});

test("local browser preferences cannot override the shared Hunt criterion", async () => {
  const scenario = makeScenario("xp", false, "false");
  assert.equal(scenario.mode(), "xp");
  await scenario.advance(0);
  assert.equal(scenario.analysisCalls.length, 1);
  assert.equal(scenario.mode(), "xp");
});

test("retries a rejected XP Hunt choice while the automation still owns the map", async () => {
  const scenario = makeScenario();
  await scenario.advance(0);
  assert.equal(scenario.mapOpens, 1);

  await scenario.advance(1_100);
  assert.equal(scenario.rowClicks, 1);
  assert.equal(scenario.mapVisible, true);

  await scenario.advance(3_500);
  assert.equal(scenario.rowClicks, 2);
  assert.equal(scenario.mapVisible, false);
});

test("waits for the game's known Hunt-change cooldown before opening the map", async () => {
  const scenario = makeScenario();
  scenario.emit("hunt", { trocaLivreEm: 1_005_000 });

  await scenario.advance(0);
  assert.equal(scenario.mapOpens, 0);

  await scenario.advance(4_900);
  assert.equal(scenario.mapOpens, 0);

  await scenario.advance(1_100);
  assert.equal(scenario.mapOpens, 1);
});

test("a qualifying live XP event temporarily overrides manual Hunt mode", async () => {
  const scenario = makeScenario("manual", false);
  await scenario.advance(0);
  assert.equal(scenario.analysisCalls.length, 0);

  scenario.setEvent({ terminaEm: 1_100_000, xpTreinadorPct: 49, xpPokemonPct: 0 });
  await scenario.advance(5_000);
  assert.equal(scenario.eventXpOverride(), false);
  assert.equal(scenario.analysisCalls.length, 0);

  scenario.setEvent({ terminaEm: 1_100_000, xpTreinadorPct: 0, xpPokemonPct: 50 });
  scenario.emit("estado");
  await scenario.advance(0);
  assert.equal(scenario.eventXpOverride(), true);
  assert.equal(scenario.analysisCalls.at(-1)?.options.ordem, "xp");
  assert.equal(scenario.mode(), "manual");
  assert.equal(scenario.storedPreferences.has("idle-francis:auto-hunt-mode"), false);
  assert.deepEqual(scenario.bridgeModes, []);

  scenario.setEvent(null);
  scenario.emit("estado");
  await scenario.advance(0);
  assert.equal(scenario.eventXpOverride(), false);
  assert.equal(scenario.analysisCalls.length, 1);
});

test("canceling an event XP warning keeps the XP priority active", async () => {
  const scenario = makeScenario("outland", false);
  scenario.setEvent({ terminaEm: 1_100_000, xpTreinadorPct: 100, xpPokemonPct: 0 });
  scenario.emit("estado");
  await scenario.advance(0);
  assert.equal(scenario.eventXpOverride(), true);
  assert.equal(scenario.selectedMode(), "xp");
  assert.deepEqual(scenario.modeOptions()[1], { value: "xp", label: "XP (evento)" });

  scenario.confirm(false);
  scenario.selectMode("gold");

  assert.match(scenario.confirmMessages.join(" "), /evento de XP/);
  assert.match(scenario.confirmMessages.join(" "), /pode fazer você ganhar menos XP/);
  assert.match(scenario.confirmMessages.join(" "), /pausada até o fim do evento atual/);
  assert.equal(scenario.mode(), "outland");
  assert.equal(scenario.selectedMode(), "xp");
  assert.equal(scenario.eventXpOverride(), true);
  assert.equal(scenario.storedPreferences.has("idle-francis:auto-hunt-mode"), false);
  assert.deepEqual(scenario.bridgeModes, []);
});

test("confirming a mode change pauses event XP until it ends and resets for a later event", async () => {
  const scenario = makeScenario("outland", false);
  scenario.setEvent({ terminaEm: 1_100_000, xpTreinadorPct: 0, xpPokemonPct: 50 });
  scenario.emit("estado");
  await scenario.advance(0);
  assert.equal(scenario.eventXpOverride(), true);

  scenario.confirm(true);
  scenario.selectMode("gold");
  await scenario.advance(0);
  assert.equal(scenario.mode(), "gold");
  assert.equal(scenario.selectedMode(), "gold");
  assert.equal(scenario.eventXpOverride(), false);
  assert.equal(scenario.storedPreferences.get("idle-francis:auto-hunt-mode"), "gold");
  assert.deepEqual(scenario.bridgeModes, ["gold"]);

  await scenario.advance(5_000);
  assert.equal(scenario.eventXpOverride(), false);
  assert.equal(scenario.analysisCalls.at(-1)?.options.ordem, "ouro");

  await scenario.advance(95_000);
  assert.equal(scenario.eventXpOverride(), false);
  assert.equal(scenario.mode(), "gold");

  scenario.setEvent({ terminaEm: 1_200_000, xpTreinadorPct: 75, xpPokemonPct: 0 });
  scenario.emit("estado");
  await scenario.advance(0);
  assert.equal(scenario.eventXpOverride(), true);
  assert.equal(scenario.mode(), "gold");
  assert.equal(scenario.analysisCalls.at(-1)?.options.ordem, "xp");
});

test("returns to the saved Hunt criterion after the XP event ends", async () => {
  const scenario = makeScenario("gold", false);
  await scenario.advance(0);
  assert.equal(scenario.analysisCalls.at(-1)?.options.ordem, "ouro");

  scenario.setEvent({ terminaEm: 1_100_000, xpTreinadorPct: 50, xpPokemonPct: 0 });
  scenario.emit("estado");
  await scenario.advance(15_000);
  assert.equal(scenario.eventXpOverride(), true);
  assert.equal(scenario.analysisCalls.at(-1)?.options.ordem, "xp");

  scenario.setEvent(null);
  scenario.emit("estado");
  await scenario.advance(15_000);
  assert.equal(scenario.eventXpOverride(), false);
  assert.equal(scenario.analysisCalls.at(-1)?.options.ordem, "ouro");
});
