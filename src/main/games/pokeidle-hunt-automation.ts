import type { PokeIdleAutoHuntMode } from "./game-library.js";

function activePokeIdleXpEventKey(player: unknown, now = Date.now()): string {
  if (!player || typeof player !== "object" || Array.isArray(player)) return "";
  const event = (player as Record<string, unknown>).evento;
  if (!event || typeof event !== "object" || Array.isArray(event)) return "";
  const details = event as Record<string, unknown>;
  const endsAt = Number(details.terminaEm);
  if (!Number.isFinite(endsAt) || endsAt <= now) return "";
  const grantsXpBonus = [details.xpTreinadorPct, details.xpPokemonPct].some((value) => {
    if (typeof value !== "number" && typeof value !== "string") return false;
    const percentage = Number(value);
    return Number.isFinite(percentage) && percentage >= 50;
  });
  return grantsXpBonus ? String(endsAt) : "";
}

/** Returns whether the live PokeIdle event grants at least 50% XP and has not expired. */
export function hasActivePokeIdleXpEvent(player: unknown, now = Date.now()): boolean {
  return activePokeIdleXpEventKey(player, now) !== "";
}

/** Installs the per-session Hunt selector and applies its chosen criterion. */
export function pokeIdleHuntAutomationScript(mode: PokeIdleAutoHuntMode): string {
  const defaultModeJson = JSON.stringify(mode);
  return `(() => {
    const getActiveXpEventKey = ${activePokeIdleXpEventKey.toString()};
    const key = "__idleFrancisPokeIdleHunt";
    const preferenceKey = "idle-francis:auto-hunt-mode";
    const legacyPreferenceKey = "idle-francis:auto-xp-hunt-enabled";
    const validModes = new Set(["manual", "xp", "outland", "gold"]);
    const isMode = (value) => validModes.has(value);
    const previous = window[key];
    previous?.dispose?.();
    // The shared coordinator owns the criterion. Browser storage must never override it.
    const initialMode = __IDLE_FRANCIS_DEFAULT_HUNT_MODE__;
    const state = {
      mode: initialMode,
      subscriptions: [],
      evaluationTimer: 0,
      retryTimer: 0,
      periodicTimer: 0,
      eventWatchTimer: 0,
      eventSubscriptions: [],
      eventWatcherBound: false,
      eventXpOverride: false,
      dismissedXpEventKey: "",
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
      selectorObserverFrame: 0,
      modeSelect: null,
      modeStyle: null,
      disposed: false,
    };
    window[key] = state;

    const extension = () => window.__pokeidleHunt;
    const isAutomatic = () => state.eventXpOverride || state.mode !== "manual";
    const clearTimer = (name) => {
      if (state[name]) window.clearTimeout(state[name]);
      state[name] = 0;
    };
    const scheduleEvaluation = (delay = 350) => {
      if (!isAutomatic() || state.disposed) return;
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
      if (!isAutomatic() || state.disposed || state.retryTimer) return;
      state.retryTimer = window.setTimeout(() => {
        state.retryTimer = 0;
        if (state.pending) void attemptSwitch();
        else if (isAutomatic() && state.bound) scheduleEvaluation(0);
        else if (isAutomatic()) bind();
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
      if (state.eventWatchTimer) window.clearInterval(state.eventWatchTimer);
      state.eventWatchTimer = 0;
      for (const unsubscribe of state.eventSubscriptions) {
        try { unsubscribe?.(); } catch { /* a extensão pode já ter sido descarregada */ }
      }
      state.eventSubscriptions.length = 0;
      if (state.resizeHandler) window.removeEventListener("resize", state.resizeHandler);
      if (state.selectorObserverFrame) window.cancelAnimationFrame(state.selectorObserverFrame);
      document.querySelector(".pih-btn.pih-barra")?.classList.remove("idle-francis-hunt-mode-before");
      state.modeSelect?.remove();
      state.modeStyle?.remove();
      state.modeSelect = null;
      state.modeStyle = null;
    };
    state.dispose = dispose;

    const snapshot = (eu, pokemon) => JSON.stringify([
      eu?.huntSlug ?? null,
      eu?.noCentro ?? null,
      eu?.activeId ?? null,
      eu?.level ?? null,
      eu?.diaSazonal?.tipo ?? null,
      eu?.bonusXp ?? null,
      eu?.evento?.xpTreinadorPct ?? null,
      eu?.evento?.xpPokemonPct ?? null,
      eu?.evento?.terminaEm ?? null,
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
    const updateModeSelector = () => {
      if (!state.modeSelect) return;
      state.modeSelect.value = state.eventXpOverride ? "xp" : state.mode;
      const xpOption = Array.from(state.modeSelect.children).find((option) => option.value === "xp");
      if (xpOption) xpOption.textContent = state.eventXpOverride ? "XP (evento)" : "XP";
      state.modeSelect.title = state.eventXpOverride
        ? "Evento ativo com bônus de XP de 50% ou mais: as Hunts estão usando XP até o evento acabar."
        : state.mode === "manual"
          ? "Escolher a Hunt manualmente"
          : state.mode === "xp" ? "Trocar para a Hunt liberada de maior XP"
            : state.mode === "outland" ? "Trocar para a Hunt de maior XP em Outland"
              : "Trocar para a Hunt liberada de maior ouro por hora";
    };
    const bindEventWatcher = () => {
      if (state.eventWatcherBound || state.disposed) return;
      const api = extension();
      if (!api?.on || !api?.calculo) return;
      state.eventWatcherBound = true;
      const onGameEventChanged = () => syncEventXpOverride();
      state.eventSubscriptions.push(api.on("welcome", onGameEventChanged));
      state.eventSubscriptions.push(api.on("estado", onGameEventChanged));
    };
    const syncEventXpOverride = () => {
      if (state.disposed) return;
      bindEventWatcher();
      const api = extension();
      let eu = null;
      try { eu = api?.calculo?.eu?.() ?? null; } catch { /* O estado do jogo pode estar carregando. */ }
      const eventKey = getActiveXpEventKey(eu, Date.now());
      if (!eventKey || (state.dismissedXpEventKey && state.dismissedXpEventKey !== eventKey)) {
        state.dismissedXpEventKey = "";
      }
      const active = Boolean(eventKey && eventKey !== state.dismissedXpEventKey);
      if (active === state.eventXpOverride) return;
      state.eventXpOverride = active;
      state.lastFingerprint = "";
      state.failedFingerprint = "";
      updateModeSelector();
      if (active) {
        state.setupAttempts = 0;
        bind();
        scheduleEvaluation(0);
      } else if (!isAutomatic()) {
        stopAutomation();
      } else {
        scheduleEvaluation(0);
      }
    };
    const persistMode = (mode, options = {}) => {
      if (!isMode(mode)) return;
      const previousMode = state.mode;
      const previousEventXpOverride = state.eventXpOverride;
      const previousDismissedXpEventKey = state.dismissedXpEventKey;
      if (options.dismissXpEventKey) {
        state.dismissedXpEventKey = options.dismissXpEventKey;
        state.eventXpOverride = false;
      }
      state.mode = mode;
      try {
        window.localStorage.setItem(preferenceKey, mode);
        window.localStorage.removeItem(legacyPreferenceKey);
      } catch { /* keep the current session preference */ }
      updateModeSelector();
      stopAutomation();
      state.lastFingerprint = "";
      state.lastEvaluationAt = 0;
      if (isAutomatic()) {
        state.setupAttempts = 0;
        bind();
      }
      const bridge = window.idleFrancisPokeIdleAutomation;
      if (typeof bridge?.setMode === "function") {
        Promise.resolve(bridge.setMode(mode)).catch((error) => {
          state.lastError = String(error?.message ?? error);
          if (state.disposed || state.mode !== mode) return;
          state.mode = previousMode;
          state.eventXpOverride = previousEventXpOverride;
          state.dismissedXpEventKey = previousDismissedXpEventKey;
          updateModeSelector();
          stopAutomation();
          state.lastFingerprint = "";
          if (isAutomatic()) { state.setupAttempts = 0; bind(); }
          syncEventXpOverride();
        });
      }
    };
    const installModeStyle = () => {
      if (state.modeStyle?.isConnected) return;
      const style = document.createElement("style");
      style.id = "idle-francis-hunt-mode-style";
      style.textContent = [
        ".pih-btn.pih-barra.idle-francis-hunt-mode-before { display: inline-block !important; margin: 0 0 8px 0 !important; vertical-align: middle; }",
        ".pih-btn.idle-francis-hunt-mode { display: inline-block; box-sizing: border-box; width: 116px; height: 22px; margin: 0 6px 8px 0; padding: 0 4px; vertical-align: middle; cursor: pointer; font: 11px Tahoma, Verdana, 'Segoe UI', sans-serif; }",
        ".pih-btn.idle-francis-hunt-mode:focus-visible { outline: 2px solid var(--mad-luz, #f1d3b7); outline-offset: 2px; }",
      ].join("\\n");
      (document.head ?? document.documentElement).append(style);
      state.modeStyle = style;
    };
    const mountModeSelector = () => {
      const button = document.querySelector("#p-ativo .pih-btn.pih-barra, .pih-btn.pih-barra");
      if (!button?.parentElement) return false;
      installModeStyle();
      if (!state.modeSelect) {
        const selector = document.createElement("select");
        selector.className = "pih-btn idle-francis-hunt-mode";
        selector.setAttribute("aria-label", "Critério da troca automática de Hunt");
        for (const [value, label] of [
          ["manual", "Nenhum (manual)"],
          ["xp", "XP"],
          ["outland", "Outland"],
          ["gold", "Ouro"],
        ]) {
          const option = document.createElement("option");
          option.value = value;
          option.textContent = label;
          selector.append(option);
        }
        selector.addEventListener("click", (event) => event.stopPropagation());
        selector.addEventListener("change", () => {
          const mode = selector.value;
          let eu = null;
          try { eu = extension()?.calculo?.eu?.() ?? null; } catch { /* O estado do jogo pode estar carregando. */ }
          const eventKey = getActiveXpEventKey(eu, Date.now());
          if (eventKey && mode !== "xp" && eventKey !== state.dismissedXpEventKey) {
            const confirmed = window.confirm(
              "Estamos no evento de XP. A troca automática está priorizando Hunts com XP enquanto este evento durar. "
              + "Trocar pode fazer você ganhar menos XP durante o evento. "
              + "Se continuar, sua escolha será salva e essa prioridade de XP ficará pausada até o fim do evento atual. "
              + "Tem certeza que quer trocar?",
            );
            if (!confirmed) {
              updateModeSelector();
              return;
            }
            persistMode(mode, { dismissXpEventKey: eventKey });
            return;
          }
          persistMode(mode);
        });
        state.modeSelect = selector;
      }
      const parent = button.parentElement;
      if (state.modeSelect.parentElement !== parent || state.modeSelect.nextElementSibling !== button) {
        parent.insertBefore(state.modeSelect, button);
      }
      button.classList.add("idle-francis-hunt-mode-before");
      const buttonWidth = button.getBoundingClientRect().width || parent.clientWidth * 0.55;
      const selectorWidth = state.modeSelect.getBoundingClientRect().width || 116;
      const leftMargin = Math.max(0, Math.floor((parent.clientWidth - buttonWidth - selectorWidth - 6) / 2));
      state.modeSelect.style.marginLeft = String(leftMargin) + "px";
      updateModeSelector();
      if (typeof ResizeObserver === "function") {
        if (!state.resizeObserver) state.resizeObserver = new ResizeObserver(() => mountModeSelector());
        if (state.resizeObserverTarget !== parent) {
          state.resizeObserver.disconnect();
          state.resizeObserver.observe(parent);
          state.resizeObserver.observe(button);
          state.resizeObserverTarget = parent;
        }
      }
      return true;
    };
    const observeModeSelector = () => {
      const root = document.body ?? document.documentElement;
      if (root && typeof MutationObserver === "function") {
        state.domObserver = new MutationObserver(() => {
          if (state.selectorObserverFrame) return;
          state.selectorObserverFrame = window.requestAnimationFrame(() => {
            state.selectorObserverFrame = 0;
            mountModeSelector();
          });
        });
        state.domObserver.observe(root, { childList: true, subtree: true });
      }
      state.resizeHandler = () => mountModeSelector();
      window.addEventListener("resize", state.resizeHandler);
      mountModeSelector();
    };
    const attemptSwitch = async () => {
      if (!isAutomatic() || state.disposed || !state.pending) return;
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
      if (!isAutomatic() || state.disposed) return;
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
        if (!isAutomatic() || state.disposed || generation !== state.generation) return;
        const latestEu = calc.eu?.();
        const latestPokemon = calc.pkAtivo?.();
        if (!latestEu || latestEu.huntSlug !== eu.huntSlug || latestPokemon?.id !== pokemon.id) return;
        const options = calc.opcoes?.() ?? {};
        const context = calc.contexto(game, latestPokemon);
        const effectiveMode = state.eventXpOverride ? "xp" : state.mode;
        const order = effectiveMode === "gold" ? "ouro" : "xp";
        const analysisContext = effectiveMode === "outland"
          ? {
            ...context,
            hunts: (context?.hunts ?? []).filter((hunt) => {
              const region = api.engine.regiaoDoMapa?.(hunt) ?? hunt?.regiao ?? hunt?.area;
              return region === "outland";
            }),
          }
          : context;
        const result = api.engine.analisar(latestPokemon, analysisContext, {
          ...options,
          ordem: order,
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
      if (!isAutomatic() || state.disposed || state.bound) return;
      const api = extension();
      if (!api?.on || !api?.calculo || !api?.engine?.analisar) {
        state.setupAttempts += 1;
        if (state.setupAttempts < 60) state.retryTimer = window.setTimeout(() => { state.retryTimer = 0; bind(); }, 1200);
        return;
      }
      state.bound = true;
      const onGameStateChanged = () => {
        syncEventXpOverride();
        scheduleEvaluation();
      };
      state.subscriptions.push(api.on("welcome", onGameStateChanged));
      state.subscriptions.push(api.on("estado", onGameStateChanged));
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
    observeModeSelector();
    state.eventWatchTimer = window.setInterval(syncEventXpOverride, 5000);
    syncEventXpOverride();
    if (isAutomatic()) bind();
    return true;
  })()`.replace("__IDLE_FRANCIS_DEFAULT_HUNT_MODE__", defaultModeJson);
}
