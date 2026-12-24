export type GrandLineHuntState = "hunting" | "idle" | "unknown";

export const MAX_GRAND_LINE_DAILY_MISSIONS = 20;
const MAX_MISSION_LABEL_LENGTH = 80;
const MAX_MISSION_PROGRESS = 1_000_000_000;

export interface GrandLineDailyMissionSummary {
  label: string;
  current: number | null;
  target: number | null;
  done: boolean | null;
  rewardCollected: boolean | null;
}

export interface GrandLineSummaryPayload {
  accountLevel: number | null;
  huntState: GrandLineHuntState;
  missions: GrandLineDailyMissionSummary[];
}

const HUNT_STATES = new Set<GrandLineHuntState>(["hunting", "idle", "unknown"]);

function sanitizeMissionLabel(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 160) return null;
  const label = value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, MAX_MISSION_LABEL_LENGTH).trim();
  return label || null;
}

function missionLabelKey(value: string): string {
  return value.normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, "");
}

function safeMissionProgress(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= MAX_MISSION_PROGRESS
    ? value
    : null;
}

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

  const missions: GrandLineDailyMissionSummary[] = [];
  const seenLabels = new Set<string>();
  const rawMissions = Array.isArray(input.missions) ? input.missions.slice(0, MAX_GRAND_LINE_DAILY_MISSIONS * 4) : [];
  for (const rawMission of rawMissions) {
    if (!rawMission || typeof rawMission !== "object" || Array.isArray(rawMission)) continue;
    const mission = rawMission as Record<string, unknown>;
    const label = sanitizeMissionLabel(mission.label);
    if (!label) continue;
    const key = missionLabelKey(label);
    if (!key || seenLabels.has(key)) continue;
    seenLabels.add(key);
    missions.push({
      label,
      current: safeMissionProgress(mission.current),
      target: safeMissionProgress(mission.target),
      done: typeof mission.done === "boolean" ? mission.done : null,
      rewardCollected: typeof mission.rewardCollected === "boolean" ? mission.rewardCollected : null,
    });
    if (missions.length >= MAX_GRAND_LINE_DAILY_MISSIONS) break;
  }

  return { accountLevel, huntState, missions };
}

/** Passively reads the Grand Line HUD and mounted daily mission cards without opening or activating game UI. */
export function grandLineSummaryScript(reportEveryTime = false): string {
  return `(() => {
    const reportEveryTime = ${JSON.stringify(reportEveryTime)};
    const key = "__idleFrancisGrandLineSummary";
    const previous = window[key];
    if (previous?.timer) window.clearInterval(previous.timer);
    const state = { lastPayload: "", timer: 0 };
    window[key] = state;

    const dailyMissionCardSelector = 'section.gla-window[data-janela="missoes-diarias"] .gla-md-mi[data-semanal="false"]';
    const maxDailyMissions = 20;
    const normalizeLabel = (value) => String(value ?? "").normalize("NFD")
      .replace(/[\\u0300-\\u036f]/g, "")
      .toLowerCase()
      .replace(/[\\s\\p{P}\\p{S}]+/gu, "");

    const parseProgress = (value) => {
      const text = String(value ?? "").trim();
      const match = text.match(/^(\\d{1,10})\\s*\\/\\s*(\\d{1,10})$/);
      if (!match) return { current: null, target: null };
      const current = Number(match[1]);
      const target = Number(match[2]);
      return Number.isSafeInteger(current) && Number.isSafeInteger(target) && current <= 1_000_000_000 && target <= 1_000_000_000
        ? { current, target }
        : { current: null, target: null };
    };

    const readDailyMissions = () => {
      let cards = [];
      try { cards = Array.from(document.querySelectorAll(dailyMissionCardSelector)).slice(0, maxDailyMissions); } catch { /* DOM not ready */ }
      const missions = [];
      const seenLabels = new Set();
      for (const card of cards) {
        const titleElement = card.querySelector(".gla-md-mi-titulo");
        let titleNodes = [];
        try { titleNodes = Array.from(titleElement?.childNodes ?? []); } catch { /* Sem título renderizado */ }
        const rawLabel = titleNodes.filter((node) => node?.nodeType === 3).map((node) => String(node.textContent ?? "")).join(" ");
        const label = String(rawLabel).replace(/[\\u0000-\\u001f\\u007f]/g, " ").replace(/\\s+/g, " ").trim().slice(0, 80).trim();
        const labelKey = normalizeLabel(label);
        if (!label || !labelKey || seenLabels.has(labelKey)) continue;
        seenLabels.add(labelKey);

        const progress = parseProgress(card.querySelector(".gla-md-barra .num")?.textContent);
        const rawState = card.getAttribute("data-estado");
        const missionState = typeof rawState === "string" ? rawState.trim().toLowerCase() : "";
        let done = null;
        let rewardCollected = null;
        if (missionState === "andamento") {
          done = false;
        } else if (missionState === "pronta") {
          done = true;
          rewardCollected = false;
        } else if (missionState === "coletada") {
          done = true;
          rewardCollected = true;
        } else if (!missionState && progress.current !== null && progress.target !== null && progress.target > 0) {
          done = progress.current >= progress.target;
        }
        missions.push({ label, current: progress.current, target: progress.target, done, rewardCollected });
        if (missions.length >= maxDailyMissions) break;
      }
      return missions;
    };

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
        const rawState = String(stateElement?.getAttribute("data-state") ?? stateElement?.textContent ?? "").normalize("NFD")
          .replace(/[\\u0300-\\u036f]/g, "").trim().toLowerCase().replace(/[\\s_-]+/g, "");
        const huntState = ["cacando", "hunting", "active", "emcombate"].includes(rawState)
          ? "hunting"
          : ["parado", "parada", "recuando", "emrefugio", "retreating", "sheltered", "idle", "stopped"].includes(rawState)
            ? "idle"
            : "unknown";
        const payload = { accountLevel, huntState, missions: readDailyMissions() };
        const serialized = JSON.stringify(payload);
        const bridge = window.idleFrancisGrandLineSummary;
        if (bridge?.reportSummary && (reportEveryTime || serialized !== state.lastPayload)) {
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
