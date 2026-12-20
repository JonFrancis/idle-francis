import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { pokeIdleXpHuntAutomationScript } from "../src/main/games/pokeidle-xp-hunt-automation.js";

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

  setAttribute(name: string, value: string) { this.attributes.set(name, value); }
  getAttribute(name: string) { return this.attributes.get(name) ?? null; }
  getBoundingClientRect() { return { width: 120 }; }
  getClientRects() { return [{}]; }
  closest() { return null; }
  click() { this.onClick?.(); }
  onClick?: () => void;
}

function makeScenario() {
  let now = 1_000_000;
  let nextTimer = 0;
  const timers = new Map<number, { at: number; callback: () => void }>();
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
  const eu = { huntSlug: "wrong-hunt", noCentro: false };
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
  const clearTimeoutFake = (id: number) => { timers.delete(id); };
  const window: Record<string, any> = {
    localStorage: { getItem: () => null, setItem: () => {} },
    setTimeout: setTimeoutFake,
    clearTimeout: clearTimeoutFake,
    setInterval: setTimeoutFake,
    clearInterval: clearTimeoutFake,
    addEventListener: () => {},
    removeEventListener: () => {},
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
      contexto: () => ({}),
    },
    carregarJogo: async () => ({}),
    engine: {
      analisar: () => ({ linhas: [{ slug: "best-hunt", hunt: {}, regiao: "region-1", liberada: true, inviavel: false }] }),
      regiaoDoMapa: () => "region-1",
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
      timers.delete(id);
      now = timer.at;
      timer.callback();
      for (let i = 0; i < 8; i += 1) await Promise.resolve();
    }
    now = target;
    for (let i = 0; i < 8; i += 1) await Promise.resolve();
  };

  vm.runInNewContext(pokeIdleXpHuntAutomationScript(true), {
    window,
    document,
    Date: { now: () => now },
  });
  return {
    advance,
    get rowClicks() { return rowClicks; },
    get mapOpens() { return mapOpens; },
    get mapVisible() { return !modal.classList.contains("hidden"); },
    emit(event: string, payload?: unknown) {
      for (const callback of handlers.get(event) ?? []) callback(payload);
    },
  };
}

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
