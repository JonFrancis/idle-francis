import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

export interface AppPreferences {
  launchAtSystemStartup: boolean;
  restoreGameSessions: boolean;
  globalEconomy: boolean;
}

const DEFAULT_PREFERENCES: AppPreferences = {
  launchAtSystemStartup: false,
  restoreGameSessions: false,
  globalEconomy: true,
};

export class AppPreferencesStore {
  #preferences: AppPreferences = { ...DEFAULT_PREFERENCES };
  #pending: Promise<unknown> = Promise.resolve();

  constructor(private readonly filePath: string) {}

  async load(): Promise<AppPreferences> {
    try {
      const parsed: unknown = JSON.parse(await readFile(this.filePath, "utf8"));
      const stored = typeof parsed === "object" && parsed !== null ? { ...DEFAULT_PREFERENCES, ...parsed } : parsed;
      if (!isAppPreferences(stored)) throw new Error("Stored app preferences have an invalid format");
      this.#preferences = stored;
    } catch (error) {
      if (!isMissingFile(error)) throw error;
    }
    return this.snapshot();
  }

  snapshot(): AppPreferences {
    return { ...this.#preferences };
  }

  update(changes: Partial<AppPreferences>): Promise<AppPreferences> {
    const pending = this.#pending.then(async () => {
      const updated = { ...this.#preferences, ...changes };
      if (!isAppPreferences(updated)) throw new Error("Invalid app preferences");
      await mkdir(dirname(this.filePath), { recursive: true });
      const temporaryPath = `${this.filePath}.${randomUUID()}.tmp`;
      await writeFile(temporaryPath, `${JSON.stringify(updated, null, 2)}\n`, { mode: 0o600 });
      await rename(temporaryPath, this.filePath);
      this.#preferences = updated;
      return this.snapshot();
    });
    this.#pending = pending.catch(() => {});
    return pending;
  }
}

function isAppPreferences(value: unknown): value is AppPreferences {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.launchAtSystemStartup === "boolean"
    && typeof candidate.restoreGameSessions === "boolean"
    && typeof candidate.globalEconomy === "boolean";
}

function isMissingFile(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT";
}
