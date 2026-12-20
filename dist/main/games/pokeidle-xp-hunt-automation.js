"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.pokeIdleXpHuntAutomationScript = pokeIdleXpHuntAutomationScript;
/** Installs the per-session XP hunt switcher in a PokéIdle page. */
function pokeIdleXpHuntAutomationScript(enabled) {
    return `(() => {
    const key = "__idleFrancisPokeIdleXpHunt";
    const previous = window[key];
    previous?.dispose?.();
    const state = {
      enabled: ${JSON.stringify(enabled)},
      subscriptions: [],
      evaluationTimer: 0,
      retryTimer: 0,
      periodicTimer: 0,
      evaluating: false,
      rerun: false,
      generation: 0,
      lastEvaluationAt: 0,
      lastFingerprint: "",
      failedFingerprint: "",
      pending: null,
      lastActionAt: 0,
      ownsMap: false,
      changedMapMode: false,
      previousMapMode: "",
      mapOpenedAt: 0,
      setupAttempts: 0,
      retryEvaluationAfter: 0,
      disposed: false,
    };
    window[key] = state;

    const extension = () => window.__pokeidleHunt;
    const clearTimer = (name) => {
      if (state[name]) window.clearTimeout(state[name]);
      state[name] = 0;
    };
    const scheduleEvaluation = (delay = 350) => {
      if (!state.enabled || state.disposed) return;
      if (state.evaluationTimer) return;
      const throttle = state.lastEvaluationAt
        ? Math.max(0, 15000 - (Date.now() - state.lastEvaluationAt))
        : 0;
      state.evaluationTimer = window.setTimeout(() => {
        state.evaluationTimer = 0;
        void evaluate();
      }, Math.max(delay, throttle));
    };
    const scheduleRetry = (delay = 900) => {
      if (!state.enabled || state.disposed || state.retryTimer) return;
      state.retryTimer = window.setTimeout(() => {
        state.retryTimer = 0;
        if (state.pending) void attemptSwitch();
      }, delay);
    };
    const closeOwnedMap = () => {
      if (state.ownsMap) {
        const modal = document.querySelector("#modal .modal-caixa");
        if (modal?.dataset.modal === "mapa") document.getElementById("modal-fechar")?.click();
      }
      state.ownsMap = false;
      state.changedMapMode = false;
      state.previousMapMode = "";
    };
    const dispose = () => {
      if (state.disposed) return;
      state.disposed = true;
      clearTimer("evaluationTimer");
      clearTimer("retryTimer");
      if (state.periodicTimer) window.clearInterval(state.periodicTimer);
      state.periodicTimer = 0;
      for (const unsubscribe of state.subscriptions) {
        try { unsubscribe?.(); } catch { /* the extension may already have unloaded */ }
      }
      state.subscriptions.length = 0;
      closeOwnedMap();
    };
    state.dispose = dispose;
    if (!state.enabled) return true;

    const snapshot = (eu, pokemon) => JSON.stringify([
      eu?.huntSlug ?? null,
      eu?.noCentro ?? null,
      eu?.activeId ?? null,
      eu?.level ?? null,
      eu?.diaSazonal?.tipo ?? null,
      eu?.bonusXp ?? null,
      eu?.bicicleta?.equipadaRar ?? null,
      eu?.loja?.boosts ?? null,
      eu?.prey ?? null,
      eu?.automation?.prey ?? null,
      eu?.guildBonusPct ?? null,
      pokemon?.id ?? null,
      pokemon?.level ?? null,
      pokemon?.stats ?? null,
      pokemon?.tipos ?? null,
      pokemon?.tmAoe ?? null,
      extension()?.medidas?.versao?.() ?? null,
    ]);
    const inSpecialActivity = (eu) => Boolean(
      eu?.casa?.dentro || eu?.boss?.arena || eu?.mistico || eu?.safari?.dentro || eu?.torre,
    );
    const combatIsClear = (eu) => {
      if (!eu?.huntSlug || eu.noCentro || inSpecialActivity(eu)) return false;
      const exitPanel = document.getElementById("hunt-saida");
      if (!exitPanel || exitPanel.classList.contains("hidden")) return false;
      const buttons = [document.getElementById("ir-centro"), document.getElementById("eco-ir-centro")]
        .filter((button) => button && !button.classList.contains("hidden"));
      return buttons.some((button) => !button.disabled);
    };
    const modalIsOpen = () => {
      const modal = document.getElementById("modal");
      return Boolean(modal && !modal.classList.contains("hidden"));
    };
    const modalIsMap = () => document.querySelector("#modal .modal-caixa")?.dataset.modal === "mapa";
    const mapMode = () => {
      const selected = document.querySelector("#mapa-modo [data-modo].on");
      return selected?.dataset.modo ?? "mapa";
    };
    const restoreMapMode = () => {
      if (!state.changedMapMode || !state.previousMapMode || !modalIsMap()) return;
      const button = [...document.querySelectorAll("#mapa-modo [data-modo]")]
        .find((candidate) => candidate.dataset.modo === state.previousMapMode);
      button?.click();
      state.changedMapMode = false;
      state.previousMapMode = "";
    };
    const rememberMapMode = () => {
      if (!state.previousMapMode) state.previousMapMode = mapMode();
    };
    const openMapIfNeeded = () => {
      if (modalIsOpen()) return modalIsMap() && state.ownsMap;
      const button = document.querySelector('.menu-topo button[data-modal="mapa"]');
      if (!button) return false;
      state.previousMapMode = "";
      state.changedMapMode = false;
      button.click();
      state.ownsMap = modalIsOpen() && modalIsMap();
      state.mapOpenedAt = state.ownsMap ? Date.now() : 0;
      scheduleRetry(600);
      return false;
    };
    const markActionSent = (from, to) => {
      state.pending = {
        ...state.pending,
        from,
        to,
        since: state.pending?.since ?? Date.now(),
        sentAt: Date.now(),
      };
      state.lastActionAt = Date.now();
      state.ownsMap = false;
      state.changedMapMode = false;
      state.previousMapMode = "";
      scheduleRetry(12000);
    };
    const clickHuntAction = (from, to) => {
      const action = document.querySelector("#hunt-analyser .ha-cacar");
      if (!action || action.disabled || action.closest(".hidden") || action.getClientRects().length === 0) return false;
      action.click();
      markActionSent(from, to);
      return true;
    };
    const chooseHunt = (eu, target) => {
      const currentMode = mapMode();
      if (currentMode === "lista") {
        const row = [...document.querySelectorAll("#ml-corpo .ml-linha[data-slug]")]
          .find((candidate) => candidate.dataset.slug === target.to);
        if (!row || row.disabled) return false;
        row.click();
        if (clickHuntAction(eu.huntSlug, target.to)) return true;
        // On desktop, selecting a list row is the game's own hunt action.
        restoreMapMode();
        markActionSent(eu.huntSlug, target.to);
        return true;
      }

      const marker = [...document.querySelectorAll("#mapa-tela .marcador[data-slug]")]
        .find((candidate) => candidate.dataset.slug === target.to && candidate.dataset.travado !== "1");
      if (!marker) return false;
      marker.click();
      if (clickHuntAction(eu.huntSlug, target.to)) return true;

      // The desktop map uses hover details; its accessible list row is the normal click target.
      const listButton = [...document.querySelectorAll("#mapa-modo [data-modo]")]
        .find((candidate) => candidate.dataset.modo === "lista");
      if (!listButton) return false;
      rememberMapMode();
      state.changedMapMode = true;
      listButton.click();
      scheduleRetry(500);
      return false;
    };
    const attemptSwitch = async () => {
      if (!state.enabled || state.disposed || !state.pending) return;
      const api = extension();
      const eu = api?.calculo?.eu?.();
      if (!eu) { scheduleRetry(1500); return; }
      const pending = state.pending;
      if (eu.huntSlug === pending.to) { state.pending = null; closeOwnedMap(); return; }
      if (eu.huntSlug !== pending.from || inSpecialActivity(eu)) { state.pending = null; closeOwnedMap(); return; }
      if (Date.now() - pending.since > 30 * 60 * 1000) { state.pending = null; closeOwnedMap(); return; }
      if (pending.sentAt) {
        if (Date.now() - pending.sentAt < 12000) { scheduleRetry(12000); return; }
        state.failedFingerprint = state.lastFingerprint;
        state.pending = null;
        closeOwnedMap();
        return;
      }
      if (Date.now() - state.lastActionAt < 12000) { scheduleRetry(12000); return; }
      if (!combatIsClear(eu)) { scheduleRetry(750); return; }

      if (modalIsOpen() && (!modalIsMap() || !state.ownsMap)) {
        scheduleRetry(2500);
        return;
      }
      if (!openMapIfNeeded()) return;

      const regions = [...document.querySelectorAll("#f-regiao [data-regiao]")];
      const targetRegion = String(pending.region ?? "");
      if (targetRegion && regions.length) {
        const button = regions.find((candidate) => candidate.dataset.regiao === targetRegion);
        if (!button || button.disabled) { closeOwnedMap(); state.pending = null; return; }
        const selected = button.getAttribute("aria-pressed") === "true"
          || button.getAttribute("aria-selected") === "true"
          || button.classList.contains("on");
        if (!selected) {
          button.click();
          scheduleRetry(650);
          return;
        }
      }
      if (!chooseHunt(eu, pending)) {
        if (state.ownsMap && state.mapOpenedAt && Date.now() - state.mapOpenedAt > 20000) {
          closeOwnedMap();
          state.pending = null;
          state.retryEvaluationAfter = Date.now() + 60000;
          return;
        }
        scheduleRetry(650);
      }
    };
    const evaluate = async () => {
      if (!state.enabled || state.disposed) return;
      if (state.evaluating) { state.rerun = true; return; }
      const api = extension();
      const calc = api?.calculo;
      if (!api?.engine?.analisar || !calc?.pronto?.()) {
        scheduleRetry(1500);
        return;
      }
      const eu = calc.eu?.();
      const pokemon = calc.pkAtivo?.();
      if (!eu || !pokemon?.stats) return;
      const fingerprint = snapshot(eu, pokemon);
      if (state.pending?.sentAt) {
        if (eu.huntSlug === state.pending.to) {
          state.pending = null;
          closeOwnedMap();
        } else if (eu.huntSlug === state.pending.from) {
          state.lastFingerprint = fingerprint;
          void attemptSwitch();
          return;
        } else {
          state.pending = null;
          closeOwnedMap();
        }
      }
      if (fingerprint === state.failedFingerprint) return;
      state.failedFingerprint = "";
      if (fingerprint === state.lastFingerprint) {
        if (state.pending) void attemptSwitch();
        else if (Date.now() < state.retryEvaluationAfter) return;
        else state.lastFingerprint = "";
      }
      state.lastFingerprint = fingerprint;
      const generation = ++state.generation;
      if (!eu.huntSlug || eu.noCentro || inSpecialActivity(eu)) {
        state.pending = null;
        closeOwnedMap();
        return;
      }

      state.evaluating = true;
      state.lastEvaluationAt = Date.now();
      try {
        const game = await api.carregarJogo();
        if (!state.enabled || state.disposed || generation !== state.generation) return;
        const latestEu = calc.eu?.();
        const latestPokemon = calc.pkAtivo?.();
        if (!latestEu || latestEu.huntSlug !== eu.huntSlug || latestPokemon?.id !== pokemon.id) return;
        const options = calc.opcoes?.() ?? {};
        const context = calc.contexto(game, latestPokemon);
        const result = api.engine.analisar(latestPokemon, context, {
          ...options,
          ordem: "xp",
          soLiberadas: true,
        });
        const best = result?.linhas?.find((line) => line.liberada && !line.inviavel && line.slug);
        if (!best || best.slug === latestEu.huntSlug) {
          state.pending = null;
          closeOwnedMap();
          return;
        }
        const pending = state.pending;
        state.pending = {
          from: latestEu.huntSlug,
          to: best.slug,
          region: best.regiao ?? api.engine.regiaoDoMapa?.(best.hunt) ?? "",
          since: pending?.from === latestEu.huntSlug ? pending.since : Date.now(),
          ...(pending?.sentAt && pending.to === best.slug ? { sentAt: pending.sentAt } : {}),
        };
        void attemptSwitch();
      } catch (error) {
        state.lastError = String(error?.message ?? error);
        state.lastFingerprint = "";
        scheduleEvaluation(5000);
      } finally {
        state.evaluating = false;
        if (state.rerun) {
          state.rerun = false;
          scheduleEvaluation(150);
        }
      }
    };

    const bind = () => {
      if (!state.enabled || state.disposed) return;
      const api = extension();
      if (!api?.on || !api?.calculo || !api?.engine?.analisar) {
        state.setupAttempts += 1;
        if (state.setupAttempts < 60) state.retryTimer = window.setTimeout(() => { state.retryTimer = 0; bind(); }, 1200);
        return;
      }
      state.subscriptions.push(api.on("welcome", () => scheduleEvaluation()));
      state.subscriptions.push(api.on("estado", () => scheduleEvaluation()));
      state.periodicTimer = window.setInterval(() => {
        state.lastFingerprint = "";
        scheduleEvaluation(0);
      }, 60000);
      scheduleEvaluation(0);
    };
    bind();
    return true;
  })()`;
}
//# sourceMappingURL=pokeidle-xp-hunt-automation.js.map