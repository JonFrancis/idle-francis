"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppPreferencesStore = void 0;
const node_crypto_1 = require("node:crypto");
const promises_1 = require("node:fs/promises");
const node_path_1 = require("node:path");
const DEFAULT_PREFERENCES = {
    launchAtSystemStartup: false,
    restoreGameSessions: false,
    globalEconomy: true,
};
class AppPreferencesStore {
    filePath;
    platform;
    enableWindowsStartupDefault;
    #preferences;
    #pending = Promise.resolve();
    constructor(filePath, platform = process.platform, enableWindowsStartupDefault = false) {
        this.filePath = filePath;
        this.platform = platform;
        this.enableWindowsStartupDefault = enableWindowsStartupDefault;
        this.#preferences = defaultPreferences(enableWindowsStartupDefault);
    }
    async load() {
        try {
            const parsed = JSON.parse(await (0, promises_1.readFile)(this.filePath, "utf8"));
            if (typeof parsed !== "object" || parsed === null)
                throw new Error("Stored app preferences have an invalid format");
            const raw = parsed;
            if (raw.settingsVersion !== undefined && raw.settingsVersion !== 1) {
                throw new Error("Stored app preferences use an unsupported version");
            }
            const storedVersion = raw.settingsVersion === 1 ? 1 : 0;
            const defaults = defaultPreferences(this.enableWindowsStartupDefault);
            const stored = {
                launchAtSystemStartup: raw.launchAtSystemStartup === undefined ? defaults.launchAtSystemStartup : raw.launchAtSystemStartup,
                restoreGameSessions: raw.restoreGameSessions === undefined ? defaults.restoreGameSessions : raw.restoreGameSessions,
                globalEconomy: raw.globalEconomy === undefined ? defaults.globalEconomy : raw.globalEconomy,
            };
            if (this.platform === "win32" && this.enableWindowsStartupDefault && storedVersion < 1) {
                stored.launchAtSystemStartup = true;
            }
            if (!isAppPreferences(stored))
                throw new Error("Stored app preferences have an invalid format");
            this.#preferences = stored;
            if (storedVersion < 1)
                await this.#persist(stored);
        }
        catch (error) {
            if (!isMissingFile(error))
                throw error;
        }
        return this.snapshot();
    }
    snapshot() {
        return { ...this.#preferences };
    }
    update(changes) {
        const pending = this.#pending.then(async () => {
            const updated = { ...this.#preferences, ...changes };
            if (!isAppPreferences(updated))
                throw new Error("Invalid app preferences");
            await this.#persist(updated);
            this.#preferences = updated;
            return this.snapshot();
        });
        this.#pending = pending.catch(() => { });
        return pending;
    }
    async #persist(preferences) {
        await (0, promises_1.mkdir)((0, node_path_1.dirname)(this.filePath), { recursive: true });
        const temporaryPath = `${this.filePath}.${(0, node_crypto_1.randomUUID)()}.tmp`;
        const stored = { ...preferences, settingsVersion: 1 };
        await (0, promises_1.writeFile)(temporaryPath, `${JSON.stringify(stored, null, 2)}\n`, { mode: 0o600 });
        await (0, promises_1.rename)(temporaryPath, this.filePath);
    }
}
exports.AppPreferencesStore = AppPreferencesStore;
function defaultPreferences(windowsStartupDefault) {
    return { ...DEFAULT_PREFERENCES, launchAtSystemStartup: windowsStartupDefault };
}
function isAppPreferences(value) {
    if (typeof value !== "object" || value === null)
        return false;
    const candidate = value;
    return typeof candidate.launchAtSystemStartup === "boolean"
        && typeof candidate.restoreGameSessions === "boolean"
        && typeof candidate.globalEconomy === "boolean";
}
function isMissingFile(error) {
    return typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT";
}
//# sourceMappingURL=app-preferences.js.map