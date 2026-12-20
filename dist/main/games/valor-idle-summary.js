"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sanitizeValorIdleSummary = sanitizeValorIdleSummary;
exports.valorIdleSummaryScript = valorIdleSummaryScript;
function sanitizeValorIdleSummary(value) {
    if (!value || typeof value !== "object" || Array.isArray(value))
        return null;
    const input = value;
    if (!Array.isArray(input.heroes) || input.heroes.length > 5)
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
    const chestCount = Number(input.chestCount);
    if (!Number.isSafeInteger(chestCount) || chestCount < 0 || chestCount > 1_000_000)
        return null;
    return { heroes, chestCount };
}
/** Reads only the active team and total owned chests from Valor Idle's in-memory game state. */
function valorIdleSummaryScript() {
    return `(() => {
    const key = "__idleFrancisValorIdleSummary";
    const previous = window[key];
    if (previous?.timer) window.clearInterval(previous.timer);
    const state = { lastPayload: "", timer: 0 };
    window[key] = state;

    const publish = () => {
      if (window[key] !== state) return;
      try {
        if (typeof S !== "object" || !S || !Array.isArray(S.party) || !Array.isArray(S.heroes)
          || !S.chests || typeof S.chests !== "object" || !Array.isArray(S.dchests)
          || typeof heroMap === "undefined" || typeof AGENTS === "undefined" || typeof CHEST_KEYS === "undefined") return;

        const heroes = S.party.map((heroId) => {
          if (!heroId) return null;
          const hero = heroMap.get(heroId);
          const agent = hero && AGENTS[hero.a];
          const level = Number(hero?.lv);
          if (!hero || !agent || typeof agent.name !== "string" || !Number.isSafeInteger(level) || level < 1 || level > 1_000_000) return null;
          return { name: agent.name, level };
        }).filter(Boolean);
        if (S.party.some(Boolean) && heroes.length === 0) return;

        const chestCount = CHEST_KEYS.reduce((total, key) => {
          const count = Number(S.chests[key]);
          return Number.isSafeInteger(count) && count > 0 ? total + count : total;
        }, 0) + S.dchests.length;
        if (!Number.isSafeInteger(chestCount) || chestCount < 0) return;

        const payload = { heroes, chestCount };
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