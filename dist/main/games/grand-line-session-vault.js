"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GrandLineSessionVault = exports.GRAND_LINE_TOKEN_CHANNEL = void 0;
exports.isGrandLineUrl = isGrandLineUrl;
const node_crypto_1 = require("node:crypto");
const promises_1 = require("node:fs/promises");
const node_path_1 = require("node:path");
exports.GRAND_LINE_TOKEN_CHANNEL = "grand-line:read-session-token";
const GRAND_LINE_HOST = "grandline.idleverse.online";
const TOKEN_KEY = "gla.token";
const TOKEN_FILE_HEADER = Buffer.from("IFGL1\0", "ascii");
const MAX_TOKEN_LENGTH = 16_384;
const MAX_TOKEN_FILE_SIZE = 32_768;
const TOKEN_POLL_INTERVAL_MS = 2_000;
const STORAGE_PROBE_TIMEOUT_MS = 5_000;
function isGrandLineUrl(url) {
    try {
        const parsed = new URL(url);
        return parsed.protocol === "https:" && parsed.hostname.toLowerCase() === GRAND_LINE_HOST;
    }
    catch {
        return false;
    }
}
function isSafeAccountId(accountId) {
    return /^[A-Za-z0-9_-]{1,128}$/.test(accountId);
}
function isSessionToken(value) {
    return typeof value === "string" && value.length > 0 && value.length <= MAX_TOKEN_LENGTH;
}
async function withTimeout(promise, timeoutMs) {
    let timer;
    try {
        return await Promise.race([
            promise,
            new Promise((resolve) => {
                timer = setTimeout(() => resolve(undefined), timeoutMs);
            }),
        ]);
    }
    finally {
        if (timer)
            clearTimeout(timer);
    }
}
class GrandLineSessionVault {
    #directory;
    #storage;
    #platform;
    #tokens = new Map();
    #unsavedTokens = new Set();
    #warnedSaveFailures = new Set();
    #accountByWebContents = new Map();
    #pollByWebContents = new Map();
    #polling = new Set();
    #available = false;
    constructor(directory, storage, platform = process.platform) {
        this.#directory = directory;
        this.#storage = storage;
        this.#platform = platform;
    }
    async initialize(accountIds) {
        if (this.#platform === "linux") {
            try {
                if (this.#storage.getSelectedStorageBackend() !== "gnome_libsecret")
                    return false;
            }
            catch {
                return false;
            }
        }
        try {
            const encryptionAvailable = await withTimeout(this.#storage.isAsyncEncryptionAvailable(), STORAGE_PROBE_TIMEOUT_MS);
            if (encryptionAvailable !== true)
                return false;
            const probe = `idle-francis-grand-line-${(0, node_crypto_1.randomUUID)()}`;
            const encryptedProbe = await withTimeout(this.#storage.encryptStringAsync(probe), STORAGE_PROBE_TIMEOUT_MS);
            if (!Buffer.isBuffer(encryptedProbe) || encryptedProbe.length === 0)
                return false;
            const decryptedProbe = await withTimeout(this.#storage.decryptStringAsync(encryptedProbe), STORAGE_PROBE_TIMEOUT_MS);
            if (decryptedProbe?.result !== probe)
                return false;
        }
        catch {
            return false;
        }
        try {
            await (0, promises_1.mkdir)(this.#directory, { recursive: true, mode: 0o700 });
            if (this.#platform !== "win32")
                await (0, promises_1.chmod)(this.#directory, 0o700);
        }
        catch {
            return false;
        }
        this.#available = true;
        for (const accountId of accountIds) {
            if (!isSafeAccountId(accountId))
                continue;
            const token = await this.#readToken(accountId);
            if (token)
                this.#tokens.set(accountId, token);
        }
        return true;
    }
    tokenForDocument(webContentsId, accountId, documentUrl) {
        if (!this.#available || this.#accountByWebContents.get(webContentsId) !== accountId || !isGrandLineUrl(documentUrl)) {
            return undefined;
        }
        return this.#tokens.get(accountId);
    }
    trackWebContents(contents, accountId) {
        if (!isSafeAccountId(accountId))
            return;
        this.#accountByWebContents.set(contents.id, accountId);
        const timer = setInterval(() => { void this.#captureToken(contents, accountId); }, TOKEN_POLL_INTERVAL_MS);
        timer.unref?.();
        this.#pollByWebContents.set(contents.id, timer);
        contents.once("destroyed", () => this.#untrackWebContents(contents.id));
    }
    async saveToken(accountId, token) {
        if (!this.#available || !isSafeAccountId(accountId) || !isSessionToken(token))
            return false;
        const saved = await this.#writeToken(accountId, token);
        this.#tokens.set(accountId, token);
        if (saved) {
            this.#unsavedTokens.delete(accountId);
            this.#warnedSaveFailures.delete(accountId);
        }
        else
            this.#unsavedTokens.add(accountId);
        return saved;
    }
    async forgetToken(accountId) {
        if (!isSafeAccountId(accountId))
            return;
        this.#tokens.delete(accountId);
        this.#unsavedTokens.delete(accountId);
        this.#warnedSaveFailures.delete(accountId);
        try {
            await (0, promises_1.rm)(this.#filePath(accountId), { force: true });
        }
        catch {
            // Manual game login remains available if this encrypted file cannot be removed.
        }
    }
    #filePath(accountId) {
        if (!isSafeAccountId(accountId))
            throw new Error("Invalid game account ID");
        return (0, node_path_1.join)(this.#directory, `${accountId}.enc`);
    }
    async #readToken(accountId) {
        let contents;
        try {
            contents = await (0, promises_1.readFile)(this.#filePath(accountId));
        }
        catch {
            return undefined;
        }
        if (contents.length <= TOKEN_FILE_HEADER.length || contents.length > MAX_TOKEN_FILE_SIZE
            || !contents.subarray(0, TOKEN_FILE_HEADER.length).equals(TOKEN_FILE_HEADER))
            return undefined;
        try {
            const decrypted = await this.#storage.decryptStringAsync(contents.subarray(TOKEN_FILE_HEADER.length));
            const payload = JSON.parse(decrypted.result);
            if (payload.version !== 1 || payload.accountId !== accountId || !isSessionToken(payload.token))
                return undefined;
            if (decrypted.shouldReEncrypt)
                void this.#writeToken(accountId, payload.token);
            return payload.token;
        }
        catch {
            return undefined;
        }
    }
    async #writeToken(accountId, token) {
        let encrypted;
        try {
            encrypted = await this.#storage.encryptStringAsync(JSON.stringify({ version: 1, accountId, token }));
        }
        catch {
            return false;
        }
        if (!Buffer.isBuffer(encrypted) || encrypted.length === 0)
            return false;
        const destination = this.#filePath(accountId);
        const temporary = `${destination}.${(0, node_crypto_1.randomUUID)()}.tmp`;
        try {
            await (0, promises_1.mkdir)(this.#directory, { recursive: true, mode: 0o700 });
            if (this.#platform !== "win32")
                await (0, promises_1.chmod)(this.#directory, 0o700);
            await (0, promises_1.writeFile)(temporary, Buffer.concat([TOKEN_FILE_HEADER, encrypted]), { flag: "wx", mode: 0o600 });
            if (this.#platform !== "win32")
                await (0, promises_1.chmod)(temporary, 0o600);
            await (0, promises_1.rename)(temporary, destination);
            return true;
        }
        catch {
            await (0, promises_1.rm)(temporary, { force: true }).catch(() => { });
            return false;
        }
    }
    async #captureToken(contents, accountId) {
        if (!this.#available || contents.isDestroyed() || this.#polling.has(contents.id))
            return;
        if (!isGrandLineUrl(contents.getURL()))
            return;
        this.#polling.add(contents.id);
        try {
            const token = await contents.executeJavaScript(`(() => {
        try { return window.sessionStorage.getItem(${JSON.stringify(TOKEN_KEY)}); }
        catch { return null; }
      })()`);
            if (contents.isDestroyed() || !isGrandLineUrl(contents.getURL()))
                return;
            if (isSessionToken(token)) {
                if (this.#tokens.get(accountId) !== token || this.#unsavedTokens.has(accountId)) {
                    const saved = await this.saveToken(accountId, token);
                    if (!saved && !this.#warnedSaveFailures.has(accountId)) {
                        this.#warnedSaveFailures.add(accountId);
                        console.warn("Grand Line session could not be saved in the secure key store.");
                    }
                }
            }
            else if (this.#tokens.has(accountId)) {
                await this.forgetToken(accountId);
            }
        }
        catch {
            // Navigation and renderer shutdown can interrupt a poll; the next poll retries.
        }
        finally {
            this.#polling.delete(contents.id);
        }
    }
    #untrackWebContents(webContentsId) {
        const timer = this.#pollByWebContents.get(webContentsId);
        if (timer)
            clearInterval(timer);
        this.#pollByWebContents.delete(webContentsId);
        this.#accountByWebContents.delete(webContentsId);
        this.#polling.delete(webContentsId);
    }
}
exports.GrandLineSessionVault = GrandLineSessionVault;
//# sourceMappingURL=grand-line-session-vault.js.map