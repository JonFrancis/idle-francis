"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.POKEIDLE_EXTENSIONS = void 0;
exports.defaultExtensionIdsForGame = defaultExtensionIdsForGame;
exports.isStoreExtensionForGame = isStoreExtensionForGame;
exports.POKEIDLE_EXTENSIONS = [
    {
        id: "mhnplloljgchpfpcpbhmcokmnefodjnh",
        name: "/hunt for PokeIdle",
        storeUrl: "https://chromewebstore.google.com/detail/hunt-for-pokeidle/mhnplloljgchpfpcpbhmcokmnefodjnh",
        gameId: "pokeidle",
    },
    {
        id: "olccbpdjdkbfgondiiaicmlifhbcggmk",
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