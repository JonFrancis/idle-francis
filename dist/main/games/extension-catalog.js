"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.POKEIDLE_EXTENSIONS = exports.POKEIDLE_HUNT_EXTENSION_ID = exports.ROTOM_SNIPER_EXTENSION_ID = void 0;
exports.defaultExtensionIdsForGame = defaultExtensionIdsForGame;
exports.isStoreExtensionForGame = isStoreExtensionForGame;
exports.ROTOM_SNIPER_EXTENSION_ID = "olccbpdjdkbfgondiiaicmlifhbcggmk";
exports.POKEIDLE_HUNT_EXTENSION_ID = "mhnplloljgchpfpcpbhmcokmnefodjnh";
exports.POKEIDLE_EXTENSIONS = [
    {
        id: exports.POKEIDLE_HUNT_EXTENSION_ID,
        name: "/hunt for PokeIdle",
        storeUrl: "https://chromewebstore.google.com/detail/hunt-for-pokeidle/mhnplloljgchpfpcpbhmcokmnefodjnh",
        gameId: "pokeidle",
    },
    {
        id: exports.ROTOM_SNIPER_EXTENSION_ID,
        name: "Rotom Sniper - Assistente PokéIdle",
        storeUrl: "https://chromewebstore.google.com/detail/rotom-sniper-assistente-p/olccbpdjdkbfgondiiaicmlifhbcggmk",
        gameId: "pokeidle",
    },
];
function defaultExtensionIdsForGame(gameId) {
    return gameId === "pokeidle" ? exports.POKEIDLE_EXTENSIONS.map((extension) => extension.id) : [];
}
function isStoreExtensionForGame(extensionId, gameId) {
    const extension = exports.POKEIDLE_EXTENSIONS.find((candidate) => candidate.id === extensionId);
    return Boolean(extension && extension.gameId === gameId);
}
//# sourceMappingURL=extension-catalog.js.map