const TIME_ZONE = "America/Sao_Paulo";

export interface PokeIdlePassSchedule {
  enabled: boolean;
  time: string;
}

export const DEFAULT_POKEIDLE_PASS_SCHEDULE: PokeIdlePassSchedule = {
  enabled: true,
  time: "16:00",
};

export function isPokeIdlePassSchedule(value: unknown): value is PokeIdlePassSchedule {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.enabled === "boolean"
    && typeof candidate.time === "string"
    && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(candidate.time);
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

export function nextPokeIdlePassRun(now: Date, time = DEFAULT_POKEIDLE_PASS_SCHEDULE.time): Date {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new Error("Horário do Passe inválido.");
  const runHour = Number(time.slice(0, 2));
  const runMinute = Number(time.slice(3, 5));
  const parts = timeZoneParts(now);
  let next = timeZoneInstant(Number(parts.year), Number(parts.month), Number(parts.day), runHour, runMinute);
  if (next.getTime() <= now.getTime()) {
    const tomorrow = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day) + 1));
    next = timeZoneInstant(tomorrow.getUTCFullYear(), tomorrow.getUTCMonth() + 1, tomorrow.getUTCDate(), runHour, runMinute);
  }
  return next;
}
