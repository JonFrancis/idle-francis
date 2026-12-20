"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sanitizeValorIdleSummary = sanitizeValorIdleSummary;
exports.valorIdleSummaryScript = valorIdleSummaryScript;
const VALOR_IDLE_CHEST_TYPES = ["branco", "azul", "dourado", "vermelho", "masmorra"];
function sanitizeValorIdleSummary(value) {
    if (!value || typeof value !== "object" || Array.isArray(value))
        return null;
    const input = value;
    if (!Array.isArray(input.heroes) || input.heroes.length > 5)
        return null;
    if (!Array.isArray(input.chests) || input.chests.length !== VALOR_IDLE_CHEST_TYPES.length)
        return null;
    const heroes = [];
    for (const value of input.heroes) {
        if (!value || typeof value !== "object" || Array.isArray(value))
            return null;
        const hero = value;
        const name = typeof hero.name === "string" ? hero.name.trim() : "";
        const level = Number(hero.level);
        if (!name || name.length > 80 || !Number.isSafeInteger(level) || level < 1 || level > 1_000_000)
            return null;
        heroes.push({ name, level });
    }
    const chests = [];
    const seenChestTypes = new Set();
    for (const value of input.chests) {
        if (!value || typeof value !== "object" || Array.isArray(value))
            return null;
        const chest = value;
        const type = typeof chest.type === "string" ? chest.type : null;
        const count = Number(chest.count);
        if (!type || !VALOR_IDLE_CHEST_TYPES.includes(type) || seenChestTypes.has(type)
            || !Number.isSafeInteger(count) || count < 0 || count > 1_000_000)
            return null;
        seenChestTypes.add(type);
        chests.push({ type, count });
    }
    if (seenChestTypes.size !== VALOR_IDLE_CHEST_TYPES.length)
        return null;
    return { heroes, chests };
}
/** Reads only the active team and owned chest counts from Valor Idle's in-memory game state. */
function valorIdleSummaryScript() {
    return `(() => {
    const key = "__idleFrancisValorIdleSummary";
    const previous = window[key];
    if (previous?.timer) window.clearInterval(previous.timer);
    const state = { lastPayload: "", lastStatus: null, timer: 0 };
    window[key] = state;

    const setStatus = (status) => {
      const bridge = window.idleFrancisValorIdleSummary;
      if (!bridge?.reportStatus || state.lastStatus === status) return;
      state.lastStatus = status;
      bridge.reportStatus(status);
    };

    const publish = () => {
      if (window[key] !== state) return;
      try {
        const bodyText = document.body?.innerText ?? "";
        const authenticated = /Conectado\\s+como\\s+\\S+/i.test(bodyText);
        const entryLabels = bodyText.includes("Continuar com o Google") && bodyText.includes("Entrar com e-mail");
        const visibleEnterButton = [...document.querySelectorAll('button,[role="button"]')].some((candidate) =>
          candidate.getClientRects().length > 0
            && (candidate.innerText || candidate.textContent || "").trim().toLowerCase() === "entrar");
        if (!authenticated && entryLabels && visibleEnterButton) {
          setStatus("login-required");
          return;
        }
        if (authenticated && state.lastStatus === "login-required") setStatus(null);

        if (typeof S !== "object" || !S || !Array.isArray(S.party) || !Array.isArray(S.heroes)
          || !S.chests || typeof S.chests !== "object" || !Array.isArray(S.dchests)
          || typeof heroMap === "undefined" || !heroMap || typeof heroMap.get !== "function"
          || typeof AGENTS === "undefined" || !Array.isArray(AGENTS)
          || typeof CHEST_KEYS === "undefined" || !Array.isArray(CHEST_KEYS)) return;

        const heroes = S.party.map((heroId) => {
          if (!heroId) return null;
          const hero = heroMap.get(heroId);
          const agent = hero && AGENTS.find((candidate) => candidate?.id === hero.a);
          const level = Number(hero?.lv);
          if (!hero || !agent || typeof agent.name !== "string" || !Number.isSafeInteger(level) || level < 1 || level > 1_000_000) return null;
          return { name: agent.name, level };
        }).filter(Boolean);
        if (heroes.length !== S.party.filter(Boolean).length) return;

        const chestTypes = ["branco", "azul", "dourado", "vermelho"];
        if (CHEST_KEYS.length !== chestTypes.length || CHEST_KEYS.some((type, index) => type !== chestTypes[index])) return;
        const chests = CHEST_KEYS.map((type) => ({ type, count: Number(S.chests[type]) }));
        if (chests.some((chest) => !Number.isSafeInteger(chest.count) || chest.count < 0 || chest.count > 1_000_000)) return;
        chests.push({ type: "masmorra", count: S.dchests.length });

        const payload = { heroes, chests };
        const serialized = JSON.stringify(payload);
        const bridge = window.idleFrancisValorIdleSummary;
        if (bridge?.reportSummary && serialized !== state.lastPayload) {
          state.lastPayload = serialized;
          bridge.reportSummary(payload);
        }
      } catch { /* Não afeta a sessão se a leitura do resumo falhar. */ }
    };

    publish();
    state.timer = window.setInterval(publish, 5000);
    return true;
  })()`;
}
//# sourceMappingURL=valor-idle-summary.js.map