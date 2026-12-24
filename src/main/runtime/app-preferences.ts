import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

export interface AppPreferences {
  launchAtSystemStartup: boolean;
  restoreGameSessions: boolean;
  globalEconomy: boolean;
  mutedAccountIds: string[];
}

interface StoredAppPreferences extends AppPreferences {
  settingsVersion: 2;
}

const DEFAULT_PREFERENCES: AppPreferences = {
  launchAtSystemStartup: false,
  restoreGameSessions: false,
  globalEconomy: true,
  mutedAccountIds: [],
};

export class AppPreferencesStore {
  #preferences: AppPreferences;
  #pending: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly filePath: string,
    private readonly platform: NodeJS.Platform = process.platform,
    private readonly enableWindowsStartupDefault = false,
  ) {
    this.#preferences = defaultPreferences(enableWindowsStartupDefault);
  }

  async load(): Promise<AppPreferences> {
    try {
      const parsed: unknown = JSON.parse(await readFile(this.filePath, "utf8"));
      if (typeof parsed !== "object" || parsed === null) throw new Error("Stored app preferences have an invalid format");
      const raw = parsed as Record<string, unknown>;
      if (raw.settingsVersion !== undefined && raw.settingsVersion !== 1 && raw.settingsVersion !== 2) {
        throw new Error("Stored app preferences use an unsupported version");
      }
      const storedVersion = raw.settingsVersion === 2 ? 2 : raw.settingsVersion === 1 ? 1 : 0;
      const defaults = defaultPreferences(this.enableWindowsStartupDefault);
      const stored = {
        launchAtSystemStartup: raw.launchAtSystemStartup === undefined ? defaults.launchAtSystemStartup : raw.launchAtSystemStartup,
        restoreGameSessions: raw.restoreGameSessions === undefined ? defaults.restoreGameSessions : raw.restoreGameSessions,
        globalEconomy: raw.globalEconomy === undefined ? defaults.globalEconomy : raw.globalEconomy,
        mutedAccountIds: raw.mutedAccountIds === undefined ? defaults.mutedAccountIds : raw.mutedAccountIds,
      };
      if (this.platform === "win32" && this.enableWindowsStartupDefault && storedVersion < 1) {
        stored.launchAtSystemStartup = true;
      }
      if (!isAppPreferences(stored)) throw new Error("Stored app preferences have an invalid format");
      this.#preferences = stored;
      if (storedVersion < 2 || raw.mutedAccountIds === undefined) await this.#persist(stored);
    } catch (error) {
      if (!isMissingFile(error)) throw error;
    }
    return this.snapshot();
  }

  snapshot(): AppPreferences {
    return { ...this.#preferences, mutedAccountIds: [...this.#preferences.mutedAccountIds] };
  }

  update(changes: Partial<AppPreferences>): Promise<AppPreferences> {
    const pending = this.#pending.then(async () => {
      const updated = { ...this.#preferences, ...changes };
      updated.mutedAccountIds = [...new Set(updated.mutedAccountIds)];
      if (!isAppPreferences(updated)) throw new Error("Invalid app preferences");
      await this.#persist(updated);
      this.#preferences = updated;
      return this.snapshot();
    });
    this.#pending = pending.catch(() => {});
    return pending;
  }

  async #persist(preferences: AppPreferences): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true });
    const temporaryPath = `${this.filePath}.${randomUUID()}.tmp`;
    const stored: StoredAppPreferences = { ...preferences, mutedAccountIds: [...preferences.mutedAccountIds], settingsVersion: 2 };
    await writeFile(temporaryPath, `${JSON.stringify(stored, null, 2)}\n`, { mode: 0o600 });
    await rename(temporaryPath, this.filePath);
  }
}

function defaultPreferences(windowsStartupDefault: boolean): AppPreferences {
  return { ...DEFAULT_PREFERENCES, launchAtSystemStartup: windowsStartupDefault };
}

function isAppPreferences(value: unknown): value is AppPreferences {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.launchAtSystemStartup === "boolean"
    && typeof candidate.restoreGameSessions === "boolean"
    && typeof candidate.globalEconomy === "boolean"
    && Array.isArray(candidate.mutedAccountIds)
    && candidate.mutedAccountIds.every((id) => typeof id === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(id));
}

function isMissingFile(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT";
}
