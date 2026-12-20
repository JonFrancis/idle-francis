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
    #preferences = { ...DEFAULT_PREFERENCES };
    #pending = Promise.resolve();
    constructor(filePath) {
        this.filePath = filePath;
    }
    async load() {
        try {
            const parsed = JSON.parse(await (0, promises_1.readFile)(this.filePath, "utf8"));
            const stored = typeof parsed === "object" && parsed !== null ? { ...DEFAULT_PREFERENCES, ...parsed } : parsed;
            if (!isAppPreferences(stored))
                throw new Error("Stored app preferences have an invalid format");
            this.#preferences = stored;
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
            await (0, promises_1.mkdir)((0, node_path_1.dirname)(this.filePath), { recursive: true });
            const temporaryPath = `${this.filePath}.${(0, node_crypto_1.randomUUID)()}.tmp`;
            await (0, promises_1.writeFile)(temporaryPath, `${JSON.stringify(updated, null, 2)}\n`, { mode: 0o600 });
            await (0, promises_1.rename)(temporaryPath, this.filePath);
            this.#preferences = updated;
            return this.snapshot();
        });
        this.#pending = pending.catch(() => { });
        return pending;
    }
}
exports.AppPreferencesStore = AppPreferencesStore;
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