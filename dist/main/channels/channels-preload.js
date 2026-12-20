"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
const actions = new Set([
    "state:get", "login:show", "login:cancel", "logout", "channels:add", "channels:remove", "favorite:toggle",
    "farming:set", "maxWatchers:set", "rotation:set", "lowQuality:set", "bonusTarget:set",
    "autoChest:set", "autoBonus:set", "autoRedeem:set", "refresh", "channel:show", "store:open",
    "redeem:run", "limitTest:start", "limitTest:stop", "sleepMode:set", "notifyBonus:set",
]);
electron_1.contextBridge.exposeInMainWorld("idleChannels", {
    summary: () => electron_1.ipcRenderer.invoke("channels:summary"),
    configure: (platform, changes) => electron_1.ipcRenderer.invoke("channels:configure", platform, changes),
    invoke: (namespace, action, ...args) => {
        if (!/^(twitch|kick)[2-4]?$/.test(namespace) || !actions.has(action))
            throw new Error("Ação de canal inválida.");
        return electron_1.ipcRenderer.invoke(`${namespace}:${action}`, ...args);
    },
});
//# sourceMappingURL=channels-preload.js.map