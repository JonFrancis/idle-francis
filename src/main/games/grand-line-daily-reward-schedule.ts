export interface GrandLineDailyRewardSchedule {
  enabled: boolean;
  time: string;
}

export const DEFAULT_GRAND_LINE_DAILY_REWARD_SCHEDULE: GrandLineDailyRewardSchedule = {
  enabled: true,
  time: "01:00",
};

export function isGrandLineDailyRewardSchedule(value: unknown): value is GrandLineDailyRewardSchedule {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.enabled === "boolean" && typeof candidate.time === "string"
    && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(candidate.time);
}

const localParts = (date: Date) => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(date);
  return Object.fromEntries(parts.map(({ type, value }) => [type, value]));
};

function zonedDate(year: number, month: number, day: number, hour: number, minute: number): Date {
  const desired = Date.UTC(year, month - 1, day, hour, minute);
  const approximate = new Date(desired);
  const parts = localParts(approximate);
  const represented = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day),
    Number(parts.hour ?? "0"), Number(parts.minute ?? "0"));
  const offset = represented - desired;
  return new Date(desired - offset);
}

export function nextGrandLineDailyRewardRun(now: Date, time = DEFAULT_GRAND_LINE_DAILY_REWARD_SCHEDULE.time): Date {
  if (!/^\d{2}:\d{2}$/.test(time)) throw new Error("Horário do Grand Line inválido.");
  const [hour, minute] = time.split(":").map(Number);
  const parts = localParts(now);
  const today = zonedDate(Number(parts.year), Number(parts.month), Number(parts.day), hour!, minute!);
  if (today.getTime() > now.getTime()) return today;
  const tomorrow = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day) + 1));
  return zonedDate(tomorrow.getUTCFullYear(), tomorrow.getUTCMonth() + 1, tomorrow.getUTCDate(), hour!, minute!);
}
