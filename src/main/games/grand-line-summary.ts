export type GrandLineHuntState = "hunting" | "idle" | "unknown";

export interface GrandLineSummaryPayload {
  accountLevel: number | null;
  huntState: GrandLineHuntState;
}

const HUNT_STATES = new Set<GrandLineHuntState>(["hunting", "idle", "unknown"]);

export function sanitizeGrandLineSummary(value: unknown): GrandLineSummaryPayload | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  const rawLevel = input.accountLevel == null || input.accountLevel === "" ? null : Number(input.accountLevel);
  const accountLevel = rawLevel != null && Number.isSafeInteger(rawLevel) && rawLevel >= 1 && rawLevel <= 1_000_000
    ? rawLevel
    : null;
  const huntState = typeof input.huntState === "string" && HUNT_STATES.has(input.huntState as GrandLineHuntState)
    ? input.huntState as GrandLineHuntState
    : "unknown";
  return { accountLevel, huntState };
}

/** Reads only the account level and live hunt state exposed by Grand Line's game HUD. */
export function grandLineSummaryScript(): string {
  return `(() => {
    const key = "__idleFrancisGrandLineSummary";
    const previous = window[key];
    if (previous?.timer) window.clearInterval(previous.timer);
    const state = { lastPayload: "", timer: 0 };
    window[key] = state;

    const normalize = (value) => Array.from(String(value ?? "").normalize("NFD"))
      .filter((character) => {
        const codePoint = character.codePointAt(0) ?? 0;
        return codePoint < 0x300 || codePoint > 0x36f;
      })
      .join("").trim().toLowerCase().replace(/[\\s_-]+/g, "");

    const publish = () => {
      if (window[key] !== state) return;
      try {
        const levelText = document.querySelector(".gla-hud-level")?.textContent ?? "";
        const levelMatch = levelText.match(/\\d+/);
        const parsedLevel = levelMatch ? Number(levelMatch[0]) : null;
        const accountLevel = Number.isSafeInteger(parsedLevel) && parsedLevel >= 1 && parsedLevel <= 1_000_000
          ? parsedLevel
          : null;

        const stateContainer = document.querySelector(".gla-hud-state");
        const stateElement = stateContainer?.querySelector("[data-state]") ?? stateContainer;
        const rawState = normalize(stateElement?.getAttribute("data-state") ?? stateElement?.textContent);
        const huntState = ["cacando", "hunting", "active", "emcombate"].includes(rawState)
          ? "hunting"
          : ["parado", "parada", "recuando", "emrefugio", "retreating", "sheltered", "idle", "stopped"].includes(rawState)
            ? "idle"
            : "unknown";
        const payload = { accountLevel, huntState };
        const serialized = JSON.stringify(payload);
        const bridge = window.idleFrancisGrandLineSummary;
        if (bridge?.reportSummary && serialized !== state.lastPayload) {
          state.lastPayload = serialized;
          bridge.reportSummary(payload);
        }
      } catch { /* Não afeta a sessão de jogo se a leitura do resumo falhar. */ }
    };

    publish();
    state.timer = window.setInterval(publish, 5000);
    return true;
  })()`;
}
