"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MobilePushService = void 0;
const promises_1 = require("node:fs/promises");
const node_crypto_1 = require("node:crypto");
const node_path_1 = require("node:path");
const web_push_1 = require("web-push");
const MAX_SUBSCRIPTIONS = 10;
const PUSH_TIMEOUT_MS = 8_000;
class MobilePushService {
    filePath;
    subject;
    keys;
    publicKey;
    #subscriptions = new Map();
    #writeQueue = Promise.resolve();
    constructor(filePath, subject, keys, subscriptions) {
        this.filePath = filePath;
        this.subject = subject;
        this.keys = keys;
        this.publicKey = keys.publicKey;
        for (const subscription of subscriptions)
            this.#subscriptions.set(subscription.endpoint, subscription);
        (0, web_push_1.setVapidDetails)(subject, keys.publicKey, keys.privateKey);
    }
    static async open(directory, subject) {
        const filePath = (0, node_path_1.join)(directory, "push-state.json");
        await (0, promises_1.mkdir)(directory, { recursive: true, mode: 0o700 });
        await (0, promises_1.chmod)(directory, 0o700);
        let state;
        try {
            const parsed = JSON.parse(await (0, promises_1.readFile)(filePath, "utf8"));
            if (!isStoredPushState(parsed))
                throw new Error("Mobile push state file is invalid.");
            state = parsed;
            state.subscriptions = state.subscriptions.filter(isPushSubscription).slice(0, MAX_SUBSCRIPTIONS);
        }
        catch (error) {
            if (isFileMissing(error)) {
                state = { version: 1, keys: (0, web_push_1.generateVAPIDKeys)(), subscriptions: [] };
            }
            else
                throw error;
        }
        const service = new MobilePushService(filePath, subject, state.keys, state.subscriptions);
        if (!await fileExists(filePath))
            await service.#save();
        return service;
    }
    get subscriptionCount() {
        return this.#subscriptions.size;
    }
    async addSubscription(value) {
        if (!isPushSubscription(value))
            throw new Error("Assinatura de notificação inválida.");
        if (!this.#subscriptions.has(value.endpoint) && this.#subscriptions.size >= MAX_SUBSCRIPTIONS) {
            throw new Error("Limite de celulares inscritos atingido.");
        }
        this.#subscriptions.set(value.endpoint, value);
        await this.#save();
    }
    async removeSubscription(endpoint) {
        if (typeof endpoint !== "string" || !isAllowedPushEndpoint(endpoint)) {
            throw new Error("Assinatura de notificação inválida.");
        }
        if (!this.#subscriptions.delete(endpoint))
            return;
        await this.#save();
    }
    async send(message) {
        const payload = JSON.stringify({
            title: message.title.slice(0, 100),
            body: message.body.slice(0, 240),
            tag: message.tag.slice(0, 32),
        });
        const subscriptions = [...this.#subscriptions.values()];
        if (subscriptions.length === 0)
            return false;
        const results = await Promise.allSettled(subscriptions.map(async (subscription) => {
            try {
                await (0, web_push_1.sendNotification)(subscription, payload, {
                    TTL: 1_800,
                    urgency: "high",
                    timeout: PUSH_TIMEOUT_MS,
                    vapidDetails: { subject: this.subject, ...this.keys },
                });
                return { accepted: true, expired: false };
            }
            catch (error) {
                const status = typeof error === "object" && error !== null && "statusCode" in error
                    ? Number(error.statusCode)
                    : null;
                if (status === 404 || status === 410)
                    return { accepted: false, expired: true };
                console.warn(`Falha ao enviar notificação móvel (HTTP ${status ?? "indisponível"}).`);
                return { accepted: false, expired: false };
            }
        }));
        const expired = results.flatMap((result, index) => result.status === "fulfilled" && result.value.expired
            ? [subscriptions[index]?.endpoint]
            : []).filter((endpoint) => typeof endpoint === "string");
        if (expired.length > 0) {
            for (const endpoint of expired)
                this.#subscriptions.delete(endpoint);
            await this.#save();
        }
        return results.some((result) => result.status === "fulfilled" && result.value.accepted);
    }
    async #save() {
        const snapshot = {
            version: 1,
            keys: this.keys,
            subscriptions: [...this.#subscriptions.values()],
        };
        const operation = this.#writeQueue.then(async () => {
            const temporaryPath = `${this.filePath}.${(0, node_crypto_1.randomUUID)()}.tmp`;
            try {
                await (0, promises_1.writeFile)(temporaryPath, `${JSON.stringify(snapshot, null, 2)}\n`, { mode: 0o600 });
                await (0, promises_1.chmod)(temporaryPath, 0o600);
                await (0, promises_1.rename)(temporaryPath, this.filePath);
            }
            finally {
                await (0, promises_1.rm)(temporaryPath, { force: true }).catch(() => { });
            }
        });
        this.#writeQueue = operation.catch(() => { });
        await operation;
    }
}
exports.MobilePushService = MobilePushService;
function isStoredPushState(value) {
    if (!value || typeof value !== "object" || Array.isArray(value))
        return false;
    const state = value;
    if (state.version !== 1 || !state.keys || typeof state.keys !== "object")
        return false;
    const keys = state.keys;
    if (!isVapidKey(keys.publicKey, 80, 100) || !isVapidKey(keys.privateKey, 40, 60))
        return false;
    return Array.isArray(state.subscriptions);
}
function isVapidKey(value, minimum, maximum) {
    return typeof value === "string" && value.length >= minimum && value.length <= maximum
        && /^[A-Za-z0-9_-]+$/.test(value);
}
function isPushSubscription(value) {
    if (!value || typeof value !== "object" || Array.isArray(value))
        return false;
    const subscription = value;
    if (typeof subscription.endpoint !== "string" || !isAllowedPushEndpoint(subscription.endpoint))
        return false;
    if (!subscription.keys || typeof subscription.keys !== "object" || Array.isArray(subscription.keys))
        return false;
    const keys = subscription.keys;
    return typeof keys.p256dh === "string" && /^[A-Za-z0-9_-]{40,120}$/.test(keys.p256dh)
        && typeof keys.auth === "string" && /^[A-Za-z0-9_-]{16,80}$/.test(keys.auth);
}
function isAllowedPushEndpoint(value) {
    try {
        const endpoint = new URL(value);
        if (endpoint.protocol !== "https:" || endpoint.username || endpoint.password || endpoint.port)
            return false;
        const host = endpoint.hostname.toLowerCase();
        return host === "fcm.googleapis.com"
            || host === "web.push.apple.com"
            || host === "push.services.mozilla.com"
            || host.endsWith(".push.services.mozilla.com");
    }
    catch {
        return false;
    }
}
function isFileMissing(error) {
    return typeof error === "object" && error !== null && "code" in error
        && error.code === "ENOENT";
}
async function fileExists(path) {
    try {
        await (0, promises_1.readFile)(path);
        return true;
    }
    catch (error) {
        if (isFileMissing(error))
            return false;
        throw error;
    }
}
//# sourceMappingURL=mobile-push.js.map