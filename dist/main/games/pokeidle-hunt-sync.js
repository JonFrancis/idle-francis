"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.huntAccountKey = huntAccountKey;
exports.isHuntAccountKey = isHuntAccountKey;
exports.huntAccounts = huntAccounts;
const node_crypto_1 = require("node:crypto");
const integrations_js_1 = require("./integrations.js");
function huntAccountKey(name) {
    const normalized = name.trim().normalize("NFC").toLocaleLowerCase("pt-BR");
    return `h:${(0, node_crypto_1.createHash)("sha256").update(`pokeidle:${normalized}`).digest("hex")}`;
}
function isHuntAccountKey(value) {
    return typeof value === "string" && /^h:[a-f0-9]{64}$/.test(value);
}
/** Ambiguous local names must never share a preference. */
function huntAccounts(groups) {
    const accounts = groups.filter((group) => (0, integrations_js_1.getGameIntegration)(group.url)?.id === "pokeidle")
        .flatMap((group) => group.accounts.map((account) => ({
        account, group, key: huntAccountKey(account.huntSyncName || account.name),
        mode: account.autoHuntMode ?? "xp",
    })));
    const counts = new Map();
    for (const { key } of accounts)
        counts.set(key, (counts.get(key) ?? 0) + 1);
    return accounts.filter(({ key }) => counts.get(key) === 1);
}
//# sourceMappingURL=pokeidle-hunt-sync.js.map