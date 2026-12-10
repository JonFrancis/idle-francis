const TIME_ZONE = "America/Sao_Paulo";
export const GRAND_LINE_DAILY_CHEST_RETRY_MS = 5 * 60 * 1000;
export const GRAND_LINE_DAILY_CHEST_MAX_ATTEMPTS = 10;
export const GRAND_LINE_DAILY_CHEST_INITIAL_DELAY_MS = 5 * 60 * 1000;

export type GrandLineDailyChestScheduleStatus = "pending" | "complete" | "exhausted" | "paused";

export interface GrandLineDailyChestScheduleState {
  date: string;
  attempts: number;
  lastAttemptAt: number | null;
  status: GrandLineDailyChestScheduleStatus;
  outcomes: Record<string, string>;
}

const timeFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function timeZoneParts(date: Date): Record<string, string> {
  return Object.fromEntries(timeFormatter.formatToParts(date)
    .filter((part) => part.type !== "literal")
    .map((part) => [part.type, part.value]));
}

function timeZoneInstant(year: number, month: number, day: number, hour: number, minute: number): Date {
  const targetAsUtc = Date.UTC(year, month - 1, day, hour, minute);
  let guess = targetAsUtc;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const parts = timeZoneParts(new Date(guess));
    const observedAsUtc = Date.UTC(
      Number(parts.year), Number(parts.month) - 1, Number(parts.day),
      Number(parts.hour), Number(parts.minute), Number(parts.second),
    );
    const adjustment = targetAsUtc - observedAsUtc;
    if (adjustment === 0) break;
    guess += adjustment;
  }
  return new Date(guess);
}

export function grandLineDailyChestDateKey(date: Date): string {
  const parts = timeZoneParts(date);
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/** The recurring daily check starts five minutes after the game's midnight reset. */
export function nextGrandLineDailyChestRun(now: Date): Date {
  const parts = timeZoneParts(now);
  let next = timeZoneInstant(Number(parts.year), Number(parts.month), Number(parts.day), 0, 5);
  if (next.getTime() <= now.getTime()) {
    const tomorrow = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day) + 1));
    next = timeZoneInstant(tomorrow.getUTCFullYear(), tomorrow.getUTCMonth() + 1, tomorrow.getUTCDate(), 0, 5);
  }
  return next;
}

export function grandLineDailyChestRetryDelayMs(lastAttemptAt: number, now: Date): number {
  return Math.max(0, GRAND_LINE_DAILY_CHEST_RETRY_MS - (now.getTime() - lastAttemptAt));
}

export function shouldResetGrandLineDailyChestState(
  state: GrandLineDailyChestScheduleState,
  today: string,
): boolean {
  return state.date !== today && state.status !== "paused";
}

export function grandLineDailyChestScheduleDelayMs(
  state: GrandLineDailyChestScheduleState,
  now: Date,
): number | undefined {
  if (state.status === "paused") return undefined;
  if (state.status !== "pending") return nextGrandLineDailyChestRun(now).getTime() - now.getTime();
  if (state.attempts === 0) return GRAND_LINE_DAILY_CHEST_INITIAL_DELAY_MS;
  return grandLineDailyChestRetryDelayMs(state.lastAttemptAt ?? now.getTime(), now);
}
