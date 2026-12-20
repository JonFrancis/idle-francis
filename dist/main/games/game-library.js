"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GameLibrary = void 0;
const node_crypto_1 = require("node:crypto");
const promises_1 = require("node:fs/promises");
const node_path_1 = require("node:path");
const integrations_js_1 = require("./integrations.js");
const extension_catalog_js_1 = require("./extension-catalog.js");
class GameLibrary {
    filePath;
    #groups = [];
    #pending = Promise.resolve();
    constructor(filePath) {
        this.filePath = filePath;
    }
    async load() {
        try {
            const stored = await (0, promises_1.readFile)(this.filePath, "utf8");
            const parsed = JSON.parse(stored);
            if (!isGameGroups(parsed)) {
                throw new Error("Stored game library has an invalid format");
            }
            let migrated = false;
            this.#groups = parsed.map((group) => {
                const gameId = (0, integrations_js_1.getGameIntegration)(group.url)?.id;
                const storedIds = Array.isArray(group.extensionIds)
                    ? group.extensionIds
                    : (0, extension_catalog_js_1.defaultExtensionIdsForGame)(gameId);
                const extensionIds = storedIds.filter((id) => !(0, extension_catalog_js_1.isStoreExtensionForGame)(id, "pokeidle") || gameId === "pokeidle");
                if (!Array.isArray(group.extensionIds) || extensionIds.length !== storedIds.length)
                    migrated = true;
                const accounts = group.accounts.map((account) => {
                    const cleanAccount = { ...account };
                    if ("pokeBallsPromotionPurchasedAt" in cleanAccount) {
                        delete cleanAccount.pokeBallsPromotionPurchasedAt;
                        migrated = true;
                    }
                    return cleanAccount;
                });
                return { ...group, accounts, extensionIds };
            });
            if (migrated)
                await this.#persist(this.#groups);
        }
        catch (error) {
            if (isMissingFile(error))
                return;
            throw error;
        }
    }
    snapshot() {
        return this.#groups.map((group) => ({
            ...group,
            accounts: group.accounts.map((account) => ({ ...account })),
            extensionIds: [...(group.extensionIds ?? [])],
        }));
    }
    async createGroup(name, url) {
        const group = {
            id: (0, node_crypto_1.randomUUID)(),
            name: requireName(name, "Game group name"),
            url: normalizeGameUrl(url),
            accounts: [],
            extensionIds: (0, extension_catalog_js_1.defaultExtensionIdsForGame)((0, integrations_js_1.getGameIntegration)(url)?.id),
        };
        return this.#change((draft) => {
            draft.push(group);
            return this.#copyGroup(group);
        });
    }
    async updateGroup(id, name, url) {
        const validName = requireName(name, "Game group name");
        const validUrl = normalizeGameUrl(url);
        return this.#change((draft) => {
            (0, integrations_js_1.assertGroupAccountCapacity)(draft, id, validUrl);
            const group = this.#requireGroup(draft, id);
            if ((0, integrations_js_1.getGameIntegration)(group.url)?.id === "pokeidle" && (0, integrations_js_1.getGameIntegration)(validUrl)?.id !== "pokeidle") {
                group.extensionIds = (group.extensionIds ?? []).filter((extensionId) => !(0, extension_catalog_js_1.isStoreExtensionForGame)(extensionId, "pokeidle"));
                for (const account of group.accounts)
                    delete account.autoXpHunt;
            }
            if ((0, integrations_js_1.getGameIntegration)(validUrl)?.id !== "grand-line-idleverse") {
                for (const account of group.accounts)
                    delete account.autoGrandLineEnter;
            }
            group.name = validName;
            group.url = validUrl;
            return this.#copyGroup(group);
        });
    }
    async deleteGroup(id) {
        return this.#change((draft) => {
            this.#requireGroup(draft, id);
            draft.splice(draft.findIndex((group) => group.id === id), 1);
        });
    }
    async createAccount(groupId, name) {
        return this.#change((draft) => {
            (0, integrations_js_1.assertAccountCapacity)(draft, groupId);
            const group = this.#requireGroup(draft, groupId);
            const account = {
                id: (0, node_crypto_1.randomUUID)(),
                name: requireName(name, "Account name"),
                backgroundMode: "ultra",
                ...((0, integrations_js_1.getGameIntegration)(group.url)?.id === "pokeidle" ? { autoXpHunt: true } : {}),
                ...((0, integrations_js_1.getGameIntegration)(group.url)?.id === "grand-line-idleverse" ? { autoGrandLineEnter: false } : {}),
            };
            group.accounts.push(account);
            return { ...account };
        });
    }
    async renameAccount(groupId, accountId, name) {
        const validName = requireName(name, "Account name");
        return this.#change((draft) => {
            const account = this.#requireAccount(draft, groupId, accountId);
            account.name = validName;
            return { ...account };
        });
    }
    async setBackgroundMode(groupId, accountId, backgroundMode) {
        return this.#change((draft) => {
            const account = this.#requireAccount(draft, groupId, accountId);
            account.backgroundMode = backgroundMode;
            return { ...account };
        });
    }
    async setAutoXpHunt(groupId, accountId, enabled) {
        if (typeof enabled !== "boolean")
            throw new Error("XP hunt automation must be enabled or disabled");
        return this.#change((draft) => {
            const group = this.#requireGroup(draft, groupId);
            if ((0, integrations_js_1.getGameIntegration)(group.url)?.id !== "pokeidle") {
                throw new Error("XP hunt automation is only available for PokéIdle accounts");
            }
            const account = this.#requireAccount(draft, groupId, accountId);
            account.autoXpHunt = enabled;
            return { ...account };
        });
    }
    async setAutoGrandLineEnter(groupId, accountId, enabled) {
        if (typeof enabled !== "boolean")
            throw new Error("Grand Line entry automation must be enabled or disabled");
        return this.#change((draft) => {
            const group = this.#requireGroup(draft, groupId);
            if ((0, integrations_js_1.getGameIntegration)(group.url)?.id !== "grand-line-idleverse") {
                throw new Error("Automatic entry is only available for Grand Line accounts");
            }
            const account = this.#requireAccount(draft, groupId, accountId);
            account.autoGrandLineEnter = enabled;
            return { ...account };
        });
    }
    async setGroupExtensions(groupId, extensionIds) {
        if (!Array.isArray(extensionIds) || extensionIds.some((id) => typeof id !== "string" || !id.trim())) {
            throw new Error("A lista de extensões do grupo é inválida.");
        }
        const uniqueIds = [...new Set(extensionIds)];
        return this.#change((draft) => {
            const group = this.#requireGroup(draft, groupId);
            const gameId = (0, integrations_js_1.getGameIntegration)(group.url)?.id;
            if (uniqueIds.some((id) => (0, extension_catalog_js_1.isStoreExtensionForGame)(id, "pokeidle") && gameId !== "pokeidle")) {
                throw new Error("Estas extensões só podem ser usadas em um grupo do PokéIdle.");
            }
            group.extensionIds = uniqueIds;
            return this.#copyGroup(group);
        });
    }
    async deleteAccount(groupId, accountId) {
        return this.#change((draft) => {
            const group = this.#requireGroup(draft, groupId);
            this.#requireAccount(draft, groupId, accountId);
            group.accounts = group.accounts.filter((account) => account.id !== accountId);
        });
    }
    #requireGroup(groups, id) {
        const group = groups.find((candidate) => candidate.id === id);
        if (!group)
            throw new Error(`Game group ${id} not found`);
        return group;
    }
    #requireAccount(groups, groupId, accountId) {
        const account = this.#requireGroup(groups, groupId).accounts.find((candidate) => candidate.id === accountId);
        if (!account)
            throw new Error(`Account ${accountId} not found in game group ${groupId}`);
        return account;
    }
    #copyGroup(group) {
        return { ...group, accounts: group.accounts.map((account) => ({ ...account })), extensionIds: [...(group.extensionIds ?? [])] };
    }
    #change(mutate) {
        const operation = this.#pending.then(async () => {
            const draft = this.snapshot();
            const result = mutate(draft);
            await this.#persist(draft);
            this.#groups = draft;
            return result;
        });
        this.#pending = operation.catch(() => { });
        return operation;
    }
    async #persist(groups) {
        await (0, promises_1.mkdir)((0, node_path_1.dirname)(this.filePath), { recursive: true });
        const temporaryPath = `${this.filePath}.${(0, node_crypto_1.randomUUID)()}.tmp`;
        await (0, promises_1.writeFile)(temporaryPath, `${JSON.stringify(groups, null, 2)}\n`, { mode: 0o600 });
        await (0, promises_1.rename)(temporaryPath, this.filePath);
    }
}
exports.GameLibrary = GameLibrary;
function requireName(value, label) {
    const name = value.trim();
    if (!name)
        throw new Error(`${label} cannot be empty`);
    if (name.length > 80)
        throw new Error(`${label} must be 80 characters or fewer`);
    return name;
}
function normalizeGameUrl(value) {
    let url;
    try {
        url = new URL(value.trim());
    }
    catch {
        throw new Error("Game address must be a valid http or https URL");
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") {
        throw new Error("Game address must use http or https");
    }
    return url.toString();
}
function isMissingFile(error) {
    return typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT";
}
function isGameGroups(value) {
    return Array.isArray(value) && value.every((group) => {
        if (typeof group !== "object" || group === null)
            return false;
        const candidate = group;
        return typeof candidate.id === "string"
            && typeof candidate.name === "string"
            && typeof candidate.url === "string"
            && (candidate.extensionIds === undefined || (Array.isArray(candidate.extensionIds) && candidate.extensionIds.every((id) => typeof id === "string")))
            && Array.isArray(candidate.accounts)
            && candidate.accounts.every((account) => {
                if (typeof account !== "object" || account === null)
                    return false;
                const item = account;
                return typeof item.id === "string"
                    && typeof item.name === "string"
                    && (item.backgroundMode === undefined || (0, integrations_js_1.isPokeIdleMode)(item.backgroundMode))
                    && (item.autoXpHunt === undefined || typeof item.autoXpHunt === "boolean")
                    && (item.autoGrandLineEnter === undefined || typeof item.autoGrandLineEnter === "boolean");
            });
    });
}
//# sourceMappingURL=game-library.js.map