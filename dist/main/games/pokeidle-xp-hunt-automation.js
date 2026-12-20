"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.pokeIdleXpHuntAutomationScript = pokeIdleXpHuntAutomationScript;
/** Installs the per-session XP hunt switcher in a PokéIdle page. */
function pokeIdleXpHuntAutomationScript(enabled) {
    return `(() => {
    const key = "__idleFrancisPokeIdleXpHunt";
    const preferenceKey = "idle-francis:auto-xp-hunt-enabled";
    const previous = window[key];
    previous?.dispose?.();
    let storedEnabled = null;
    try { storedEnabled = window.localStorage.getItem(preferenceKey); } catch { /* use the account default */ }
    const initialEnabled = storedEnabled === "true" ? true
      : storedEnabled === "false" ? false
        : ${JSON.stringify(enabled)};
    const state = {
      enabled: initialEnabled,
      subscriptions: [],
      evaluationTimer: 0,
      retryTimer: 0,
      periodicTimer: 0,
      evaluating: false,
      bound: false,
      rerun: false,
      generation: 0,
      lastEvaluationAt: 0,
      lastFingerprint: "",
      failedFingerprint: "",
      pending: null,
      lastActionAt: 0,
      huntChangeBlockedUntil: 0,
      ownsMap: false,
      changedMapMode: false,
      previousMapMode: "",
      mapOpenedAt: 0,
      setupAttempts: 0,
      retryEvaluationAfter: 0,
      domObserver: null,
      resizeObserver: null,
      resizeObserverTarget: null,
      resizeHandler: null,
      toggleObserverFrame: 0,
      toggle: null,
      toggleInput: null,
      toggleMark: null,
      toggleStyle: null,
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
        else if (state.enabled && state.bound) scheduleEvaluation(0);
        else if (state.enabled) bind();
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
    const stopAutomation = () => {
      clearTimer("evaluationTimer");
      clearTimer("retryTimer");
      if (state.periodicTimer) window.clearInterval(state.periodicTimer);
      state.periodicTimer = 0;
      state.generation += 1;
      state.evaluating = false;
      state.rerun = false;
      state.bound = false;
      state.pending = null;
      for (const unsubscribe of state.subscriptions) {
        try { unsubscribe?.(); } catch { /* the extension may already have unloaded */ }
      }
      state.subscriptions.length = 0;
      closeOwnedMap();
    };
    const dispose = () => {
      if (state.disposed) return;
      state.disposed = true;
      stopAutomation();
      state.domObserver?.disconnect();
      state.resizeObserver?.disconnect();
      if (state.resizeHandler) window.removeEventListener("resize", state.resizeHandler);
      if (state.toggleObserverFrame) window.cancelAnimationFrame(state.toggleObserverFrame);
      document.querySelector(".pih-btn.pih-barra")?.classList.remove("idle-francis-xp-hunt-with-toggle");
      state.toggle?.remove();
      state.toggleStyle?.remove();
      state.toggle = null;
      state.toggleInput = null;
      state.toggleMark = null;
    };
    state.dispose = dispose;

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
    const markActionSent = (from, to, actionKind) => {
      state.pending = {
        ...state.pending,
        from,
        to,
        since: state.pending?.since ?? Date.now(),
        sentAt: Date.now(),
        actionKind,
        selectionAttempts: (state.pending?.selectionAttempts ?? 0) + 1,
      };
      state.lastActionAt = Date.now();
      state.changedMapMode = false;
      state.previousMapMode = "";
      scheduleRetry(actionKind === "row" ? 3500 : 12000);
    };
    const clickHuntAction = (from, to) => {
      const action = document.querySelector("#hunt-analyser .ha-cacar");
      if (!action || action.disabled || action.closest(".hidden") || action.getClientRects().length === 0) return false;
      action.click();
      markActionSent(from, to, "analyser");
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
        // A desktop row click can send hunt.select. If the game rejects it (for example,
        // during its hunt-change cooldown), the list stays open; keep ownership and retry.
        markActionSent(eu.huntSlug, target.to, "row");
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
    const updateToggleTitle = () => {
      if (!state.toggle || !state.toggleInput) return;
      state.toggleInput.checked = state.enabled;
      if (state.toggleMark) state.toggleMark.hidden = !state.enabled;
      state.toggle.title = state.enabled
        ? "Desativar a troca automática para a Hunt de melhor XP"
        : "Ativar a troca automática para a Hunt de melhor XP";
    };
    const persistEnabled = (enabled) => {
      state.enabled = enabled;
      try { window.localStorage.setItem(preferenceKey, String(enabled)); } catch { /* keep the current session preference */ }
      updateToggleTitle();
      if (enabled) {
        state.setupAttempts = 0;
        bind();
      } else {
        stopAutomation();
      }
      const bridge = window.idleFrancisPokeIdleAutomation;
      if (typeof bridge?.setEnabled === "function") {
        Promise.resolve(bridge.setEnabled(enabled)).catch((error) => {
          state.lastError = String(error?.message ?? error);
        });
      }
    };
    const installToggleStyle = () => {
      if (state.toggleStyle?.isConnected) return;
      const style = document.createElement("style");
      style.id = "idle-francis-xp-hunt-toggle-style";
      style.textContent = [
        ".pih-btn.pih-barra.idle-francis-xp-hunt-with-toggle { display: inline-block !important; margin: 0 0 8px 0 !important; vertical-align: middle; }",
        ".pih-btn.idle-francis-xp-hunt-toggle { position: relative; display: inline-flex; box-sizing: border-box; width: 22px; height: 22px; align-items: center; justify-content: center; margin: 0 6px 8px 0; padding: 0; vertical-align: middle; }",
        ".idle-francis-xp-hunt-toggle input { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; border: 0; }",
        ".idle-francis-xp-hunt-toggle span { color: #000; font: 700 13px/1 Tahoma, Verdana, 'Segoe UI', sans-serif; pointer-events: none; }",
        ".idle-francis-xp-hunt-toggle:focus-within { outline: 2px solid var(--mad-luz, #f1d3b7); outline-offset: 2px; }",
      ].join("\\n");
      (document.head ?? document.documentElement).append(style);
      state.toggleStyle = style;
    };
    const mountToggle = () => {
      const button = document.querySelector("#p-ativo .pih-btn.pih-barra, .pih-btn.pih-barra");
      if (!button?.parentElement) return false;
      installToggleStyle();
      if (!state.toggle) {
        const label = document.createElement("label");
        label.className = "pih-btn idle-francis-xp-hunt-toggle";
        label.title = "Troca automática para a Hunt de melhor XP";
        const input = document.createElement("input");
        input.type = "checkbox";
        input.setAttribute("aria-label", "Troca automática para a Hunt de melhor XP");
        const mark = document.createElement("span");
        mark.textContent = "✓";
        mark.setAttribute("aria-hidden", "true");
        input.addEventListener("click", (event) => event.stopPropagation());
        input.addEventListener("change", () => persistEnabled(input.checked));
        label.addEventListener("click", (event) => event.stopPropagation());
        label.append(input, mark);
        state.toggle = label;
        state.toggleInput = input;
        state.toggleMark = mark;
      }
      const parent = button.parentElement;
      if (state.toggle.parentElement !== parent || state.toggle.nextElementSibling !== button) {
        parent.insertBefore(state.toggle, button);
      }
      button.classList.add("idle-francis-xp-hunt-with-toggle");
      const buttonWidth = button.getBoundingClientRect().width || parent.clientWidth * 0.55;
      const leftMargin = Math.max(0, Math.floor((parent.clientWidth - buttonWidth - 28) / 2));
      state.toggle.style.marginLeft = String(leftMargin) + "px";
      updateToggleTitle();
      if (typeof ResizeObserver === "function") {
        if (!state.resizeObserver) state.resizeObserver = new ResizeObserver(() => mountToggle());
        if (state.resizeObserverTarget !== parent) {
          state.resizeObserver.disconnect();
          state.resizeObserver.observe(parent);
          state.resizeObserver.observe(button);
          state.resizeObserverTarget = parent;
        }
      }
      return true;
    };
    const observeToggle = () => {
      const root = document.body ?? document.documentElement;
      if (root && typeof MutationObserver === "function") {
        state.domObserver = new MutationObserver(() => {
          if (state.toggleObserverFrame) return;
          state.toggleObserverFrame = window.requestAnimationFrame(() => {
            state.toggleObserverFrame = 0;
            mountToggle();
          });
        });
        state.domObserver.observe(root, { childList: true, subtree: true });
      }
      state.resizeHandler = () => mountToggle();
      window.addEventListener("resize", state.resizeHandler);
      mountToggle();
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
        const elapsed = Date.now() - pending.sentAt;
        const mapStillOwned = state.ownsMap && modalIsOpen() && modalIsMap();
        const retryAfter = pending.actionKind === "row" ? 3500 : 12000;
        if (elapsed < retryAfter) { scheduleRetry(retryAfter - elapsed); return; }
        if (mapStillOwned) {
          if ((pending.selectionAttempts ?? 0) >= 6) {
            state.pending = null;
            closeOwnedMap();
            state.failedFingerprint = "";
            state.retryEvaluationAfter = Date.now() + 15000;
            return;
          }
          // The map did not close and the game did not change hunts, so the click was rejected
          // or only selected a row. Let the normal checks run and try the same target again.
          pending.sentAt = 0;
          pending.actionKind = "";
        } else if (elapsed < 12000) {
          scheduleRetry(12000 - elapsed);
          return;
        } else {
          state.failedFingerprint = state.lastFingerprint;
          state.pending = null;
          closeOwnedMap();
          return;
        }
      }
      if (Date.now() - state.lastActionAt < 3500) {
        scheduleRetry(3500 - (Date.now() - state.lastActionAt));
        return;
      }
      const huntChangeWait = state.huntChangeBlockedUntil - Date.now();
      if (huntChangeWait > 0) { scheduleRetry(Math.min(1000, huntChangeWait + 100)); return; }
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
        const samePending = pending?.from === latestEu.huntSlug && pending.to === best.slug;
        state.pending = {
          from: latestEu.huntSlug,
          to: best.slug,
          region: best.regiao ?? api.engine.regiaoDoMapa?.(best.hunt) ?? "",
          since: samePending ? pending.since : Date.now(),
          ...(samePending ? {
            selectionAttempts: pending.selectionAttempts ?? 0,
            ...(pending.sentAt ? { sentAt: pending.sentAt, actionKind: pending.actionKind } : {}),
          } : {}),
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
      if (!state.enabled || state.disposed || state.bound) return;
      const api = extension();
      if (!api?.on || !api?.calculo || !api?.engine?.analisar) {
        state.setupAttempts += 1;
        if (state.setupAttempts < 60) state.retryTimer = window.setTimeout(() => { state.retryTimer = 0; bind(); }, 1200);
        return;
      }
      state.bound = true;
      state.subscriptions.push(api.on("welcome", () => scheduleEvaluation()));
      state.subscriptions.push(api.on("estado", () => scheduleEvaluation()));
      state.subscriptions.push(api.on("hunt", (event) => {
        const blockedUntil = Number(event?.trocaLivreEm);
        if (Number.isFinite(blockedUntil)) state.huntChangeBlockedUntil = Math.max(state.huntChangeBlockedUntil, blockedUntil);
      }));
      state.periodicTimer = window.setInterval(() => {
        state.lastFingerprint = "";
        scheduleEvaluation(0);
      }, 60000);
      scheduleEvaluation(0);
    };
    observeToggle();
    if (state.enabled) bind();
    return true;
  })()`;
}
//# sourceMappingURL=pokeidle-xp-hunt-automation.js.map