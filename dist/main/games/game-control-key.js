"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.gameControlKey = gameControlKey;
const node_crypto_1 = require("node:crypto");
const integrations_js_1 = require("./integrations.js");
/** Stable across installations whose local group and account IDs differ. */
function gameControlKey(game) {
    const integration = (0, integrations_js_1.getGameIntegration)(game.url);
    const identity = integration
        ? `integration:${integration.id}`
        : customGameIdentity(game.url);
    return `g:${(0, node_crypto_1.createHash)("sha256").update(identity).digest("hex")}`;
}
function customGameIdentity(url) {
    const parsed = new URL(url);
    const path = parsed.pathname.replace(/\/+$/, "") || "/";
    return `url:${parsed.origin.toLowerCase()}${path}`;
}
//# sourceMappingURL=game-control-key.js.map