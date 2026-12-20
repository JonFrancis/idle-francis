export interface ValorIdleHeroSummary {
  name: string;
  level: number;
}

export type ValorIdleChestType = "branco" | "azul" | "dourado" | "vermelho" | "masmorra";

export interface ValorIdleChestSummary {
  type: ValorIdleChestType;
  count: number;
}

export interface ValorIdleSummaryPayload {
  heroes: ValorIdleHeroSummary[];
  chests: ValorIdleChestSummary[];
}

const VALOR_IDLE_CHEST_TYPES: readonly ValorIdleChestType[] = ["branco", "azul", "dourado", "vermelho", "masmorra"];

export function sanitizeValorIdleSummary(value: unknown): ValorIdleSummaryPayload | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  if (!Array.isArray(input.heroes) || input.heroes.length > 5) return null;
  if (!Array.isArray(input.chests) || input.chests.length !== VALOR_IDLE_CHEST_TYPES.length) return null;

  const heroes: ValorIdleHeroSummary[] = [];
  for (const value of input.heroes) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const hero = value as Record<string, unknown>;
    const name = typeof hero.name === "string" ? hero.name.trim() : "";
    const level = Number(hero.level);
    if (!name || name.length > 80 || !Number.isSafeInteger(level) || level < 1 || level > 1_000_000) return null;
    heroes.push({ name, level });
  }

  const chests: ValorIdleChestSummary[] = [];
  const seenChestTypes = new Set<ValorIdleChestType>();
  for (const value of input.chests) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    const chest = value as Record<string, unknown>;
    const type = typeof chest.type === "string" ? chest.type as ValorIdleChestType : null;
    const count = Number(chest.count);
    if (!type || !VALOR_IDLE_CHEST_TYPES.includes(type) || seenChestTypes.has(type)
      || !Number.isSafeInteger(count) || count < 0 || count > 1_000_000) return null;
    seenChestTypes.add(type);
    chests.push({ type, count });
  }
  if (seenChestTypes.size !== VALOR_IDLE_CHEST_TYPES.length) return null;
  return { heroes, chests };
}

/** Reads only the active team and owned chest counts from Valor Idle's in-memory game state. */
export function valorIdleSummaryScript(): string {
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

    const readInternalSummary = () => {
      try {
        if (typeof S !== "object" || !S || !Array.isArray(S.party) || !Array.isArray(S.heroes)
          || !S.chests || typeof S.chests !== "object" || !Array.isArray(S.dchests)
          || typeof heroMap === "undefined" || !heroMap || typeof heroMap.get !== "function"
          || typeof AGENTS === "undefined" || !Array.isArray(AGENTS)
          || typeof CHEST_KEYS === "undefined" || !Array.isArray(CHEST_KEYS)) return null;

        const heroes = S.party.map((heroId) => {
          if (!heroId) return null;
          const hero = heroMap.get(heroId);
          const agentIndex = typeof hero?.a === "number" ? hero.a
            : typeof hero?.a === "string" && /^\\d+$/.test(hero.a) ? Number(hero.a)
              : -1;
          const agent = hero && (Number.isSafeInteger(agentIndex) && agentIndex >= 0
            ? AGENTS[agentIndex]
            : AGENTS.find((candidate) => candidate?.id === hero.a));
          const level = Number(hero?.lv);
          if (!hero || !agent || typeof agent.name !== "string" || !Number.isSafeInteger(level) || level < 1 || level > 1_000_000) return null;
          return { name: agent.name, level };
        }).filter(Boolean);
        if (heroes.length !== S.party.filter(Boolean).length) return null;

        const chestTypes = ["branco", "azul", "dourado", "vermelho"];
        if (CHEST_KEYS.length !== chestTypes.length || CHEST_KEYS.some((type, index) => type !== chestTypes[index])) return null;
        const chests = CHEST_KEYS.map((type) => ({ type, count: Number(S.chests[type]) }));
        if (chests.some((chest) => !Number.isSafeInteger(chest.count) || chest.count < 0 || chest.count > 1_000_000)) return null;
        chests.push({ type: "masmorra", count: S.dchests.length });
        return { heroes, chests };
      } catch { return null; }
    };

    const readVisibleSummary = () => {
      try {
        if (typeof document.querySelectorAll !== "function") return null;
        const heroes = [...document.querySelectorAll("#partyBar button")].map((button) => {
          const title = button.getAttribute?.("title") || "";
          const ariaLabel = button.getAttribute?.("aria-label") || "";
          const visibleText = button.innerText || button.textContent || "";
          const combined = [title, ariaLabel, visibleText].join(" ").replace(/\\s+/g, " ").trim();
          const namePattern = /^\\s*(.+?)\\s*·\\s*(?:Comum|Incomum|Raro|Épico|Lendário|Mítico)\\b/i;
          const nameFromDescription = [title, ariaLabel].map((value) => value.match(namePattern)?.[1]?.trim()).find(Boolean);
          const nameAndLevel = visibleText.match(/TIRAR DA EQUIPE\\s+(.+?)\\s+(?:Comum|Incomum|Raro|Épico|Lendário|Mítico)\\s+Nv\\.?\\s*(\\d+)/i);
          const level = Number(combined.match(/\\bNv\\.?\\s*(\\d+)\\b/i)?.[1] || nameAndLevel?.[2]);
          const name = nameFromDescription || nameAndLevel?.[1]?.trim();
          if (!name || !Number.isSafeInteger(level) || level < 1 || level > 1_000_000) return null;
          return { name, level };
        }).filter(Boolean);
        if (!heroes.length || heroes.length > 5) return null;

        const chestTypes = ["branco", "azul", "dourado", "vermelho", "masmorra"];
        const chestPatterns = {
          branco: /Baú\\s+Branco\\s*:\\s*([\\d.,]+)\\s+para\\s+abrir/i,
          azul: /Baú\\s+Azul\\s*:\\s*([\\d.,]+)\\s+para\\s+abrir/i,
          dourado: /Baú\\s+Dourado\\s*:\\s*([\\d.,]+)\\s+para\\s+abrir/i,
          vermelho: /Baú\\s+Vermelho\\s*:\\s*([\\d.,]+)\\s+para\\s+abrir/i,
          masmorra: /Baús?\\s+de\\s+masmorra\\s*:\\s*([\\d.,]+)\\s+para\\s+abrir/i,
        };
        const counts = new Map();
        for (const button of document.querySelectorAll("#hudTray button")) {
          const text = [button.getAttribute?.("title"), button.getAttribute?.("aria-label"), button.innerText, button.textContent]
            .filter(Boolean).join(" ").replace(/\\s+/g, " ");
          for (const type of chestTypes) {
            const rawCount = text.match(chestPatterns[type])?.[1];
            if (rawCount !== undefined) counts.set(type, Number(rawCount.replace(/\\D/g, "")));
          }
        }
        if (!counts.size) return null;
        const chests = chestTypes.map((type) => ({ type, count: counts.get(type) ?? 0 }));
        if (chests.some((chest) => !Number.isSafeInteger(chest.count) || chest.count < 0 || chest.count > 1_000_000)) return null;
        return { heroes, chests };
      } catch { return null; }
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
        const gameUiReady = document.querySelectorAll("#partyBar button").length >= 5
          && document.querySelectorAll("#hudTray button").length >= 5;
        if (!authenticated && !gameUiReady && entryLabels && visibleEnterButton) {
          setStatus("login-required");
          return;
        }
        if ((authenticated || gameUiReady) && state.lastStatus === "login-required") setStatus(null);

        const payload = readVisibleSummary() || readInternalSummary();
        if (!payload) return;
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
