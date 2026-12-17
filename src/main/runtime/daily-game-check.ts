import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

const clock = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Sao_Paulo",
  year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23",
});

export function dailyGameCheckDate(now: Date): string | null {
  const parts = Object.fromEntries(clock.formatToParts(now).map((part) => [part.type, part.value]));
  return Number(parts.hour) >= 18 ? `${parts.year}-${parts.month}-${parts.day}` : null;
}

/** Checks once per São Paulo calendar day, including after an app restart. */
export class DailyGameCheck {
  #timer: ReturnType<typeof setInterval> | undefined;
  #busy = false;
  #lastDate: string | null = null;

  constructor(
    private readonly filePath: string,
    private readonly ready: () => boolean,
    private readonly run: () => Promise<void>,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async start(): Promise<void> {
    try { this.#lastDate = (await readFile(this.filePath, "utf8")).trim(); }
    catch (error) {
      if (!(typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT")) throw error;
    }
    this.#timer = setInterval(() => { void this.tick().catch(console.error); }, 30_000);
    this.#timer.unref?.();
    await this.tick();
  }

  stop(): void {
    if (this.#timer) clearInterval(this.#timer);
    this.#timer = undefined;
  }

  async tick(): Promise<void> {
    const date = dailyGameCheckDate(this.now());
    if (!date || date === this.#lastDate || this.#busy || !this.ready()) return;
    this.#busy = true;
    try {
      await mkdir(dirname(this.filePath), { recursive: true });
      const temporary = `${this.filePath}.${randomUUID()}.tmp`;
      await writeFile(temporary, date, { mode: 0o600 });
      await rename(temporary, this.filePath);
      this.#lastDate = date;
      await this.run();
    } finally {
      this.#busy = false;
    }
  }
}
