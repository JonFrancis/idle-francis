import { contextBridge, ipcRenderer } from "electron";

const actions = new Set([
  "state:get", "login:show", "login:cancel", "logout", "channels:add", "channels:remove", "favorite:toggle",
  "farming:set", "maxWatchers:set", "rotation:set", "lowQuality:set", "bonusTarget:set",
  "autoChest:set", "autoBonus:set", "autoRedeem:set", "refresh", "channel:show", "store:open",
  "redeem:run", "limitTest:start", "limitTest:stop", "sleepMode:set", "notifyBonus:set",
]);

contextBridge.exposeInMainWorld("idleChannels", {
  summary: () => ipcRenderer.invoke("channels:summary"),
  configure: (platform: string, changes: unknown) => ipcRenderer.invoke("channels:configure", platform, changes),
  invoke: (namespace: string, action: string, ...args: unknown[]) => {
    if (!/^(twitch|kick)[2-4]?$/.test(namespace) || !actions.has(action)) throw new Error("Ação de canal inválida.");
    return ipcRenderer.invoke(`${namespace}:${action}`, ...args);
  },
});
