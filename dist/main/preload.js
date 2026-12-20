"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
electron_1.contextBridge.exposeInMainWorld("idleFrancis", {
    getRuntimeSnapshot: () => electron_1.ipcRenderer.invoke("runtime:snapshot"),
    getHostControlSnapshot: () => electron_1.ipcRenderer.invoke("host-control:snapshot"),
    setHuntSyncName: (groupId, accountId, name) => electron_1.ipcRenderer.invoke("account:set-hunt-sync-name", groupId, accountId, name),
    requestHostSwitch: (target) => electron_1.ipcRenderer.invoke("host-control:switch", target),
    setGamePower: (groupId, enabled) => electron_1.ipcRenderer.invoke("host-control:game-power", groupId, enabled),
    requestGameHostSwitch: (groupId, target) => electron_1.ipcRenderer.invoke("host-control:game-switch", groupId, target),
    getLibrarySnapshot: () => electron_1.ipcRenderer.invoke("library:snapshot"),
    getExtensionsSnapshot: () => electron_1.ipcRenderer.invoke("extensions:snapshot"),
    setGroupExtensions: (groupId, extensionIds) => electron_1.ipcRenderer.invoke("extensions:set-group", groupId, extensionIds),
    importGameExtension: (groupId, sourceKind) => electron_1.ipcRenderer.invoke("extensions:import", groupId, sourceKind),
    openExtensionStore: (extensionId) => electron_1.ipcRenderer.invoke("extensions:open-store", extensionId),
    openRotomCockpit: (groupId) => electron_1.ipcRenderer.invoke("extensions:open-rotom-cockpit", groupId),
    getGameIntegration: (url) => electron_1.ipcRenderer.invoke("integration:for-url", url),
    updateGameViewLayout: (bounds, occluded) => electron_1.ipcRenderer.invoke("game-view:layout", bounds, occluded),
    getPreferences: () => electron_1.ipcRenderer.invoke("preferences:snapshot"),
    updatePreferences: (changes) => electron_1.ipcRenderer.invoke("preferences:update", changes),
    selectGroup: (id) => electron_1.ipcRenderer.invoke("group:select", id),
    setGlobalEconomy: (enabled) => electron_1.ipcRenderer.invoke("economy:set", enabled),
    createGroup: (name, url) => electron_1.ipcRenderer.invoke("group:create", name, url),
    updateGroup: (id, name, url) => electron_1.ipcRenderer.invoke("group:update", id, name, url),
    deleteGroup: (id) => electron_1.ipcRenderer.invoke("group:delete", id),
    createAccount: (groupId, name) => electron_1.ipcRenderer.invoke("account:create", groupId, name),
    renameAccount: (groupId, accountId, name) => electron_1.ipcRenderer.invoke("account:rename", groupId, accountId, name),
    setAccountBackgroundMode: (groupId, accountId, mode) => electron_1.ipcRenderer.invoke("account:set-background-mode", groupId, accountId, mode),
    deleteAccount: (groupId, accountId) => electron_1.ipcRenderer.invoke("account:delete", groupId, accountId),
    startAccount: (groupId, accountId) => electron_1.ipcRenderer.invoke("account:start", groupId, accountId),
    openChannels: () => electron_1.ipcRenderer.invoke("channels:open"),
});
//# sourceMappingURL=preload.js.map