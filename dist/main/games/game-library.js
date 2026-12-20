"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GameLibrary = void 0;
const node_crypto_1 = require("node:crypto");
const promises_1 = require("node:fs/promises");
const node_path_1 = require("node:path");
const integrations_js_1 = require("./integrations.js");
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
            this.#groups = parsed;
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
        }));
    }
    async createGroup(name, url) {
        const group = {
            id: (0, node_crypto_1.randomUUID)(),
            name: requireName(name, "Game group name"),
            url: normalizeGameUrl(url),
            accounts: [],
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
        const account = { id: (0, node_crypto_1.randomUUID)(), name: requireName(name, "Account name"), backgroundMode: "ultra" };
        return this.#change((draft) => {
            (0, integrations_js_1.assertAccountCapacity)(draft, groupId);
            this.#requireGroup(draft, groupId).accounts.push(account);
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
        return { ...group, accounts: group.accounts.map((account) => ({ ...account })) };
    }
    #change(mutate) {
        const operation = this.#pending.then(async () => {
            const draft = this.snapshot();
            const result = mutate(draft);
            await (0, promises_1.mkdir)((0, node_path_1.dirname)(this.filePath), { recursive: true });
            const temporaryPath = `${this.filePath}.${(0, node_crypto_1.randomUUID)()}.tmp`;
            await (0, promises_1.writeFile)(temporaryPath, `${JSON.stringify(draft, null, 2)}\n`, { mode: 0o600 });
            await (0, promises_1.rename)(temporaryPath, this.filePath);
            this.#groups = draft;
            return result;
        });
        this.#pending = operation.catch(() => { });
        return operation;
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
            && Array.isArray(candidate.accounts)
            && candidate.accounts.every((account) => {
                if (typeof account !== "object" || account === null)
                    return false;
                const item = account;
                return typeof item.id === "string"
                    && typeof item.name === "string"
                    && (item.backgroundMode === undefined || (0, integrations_js_1.isPokeIdleMode)(item.backgroundMode));
            });
    });
}
//# sourceMappingURL=game-library.js.map