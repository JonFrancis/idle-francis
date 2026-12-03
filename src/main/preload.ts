import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("idleFrancis", {
  getRuntimeSnapshot: () => ipcRenderer.invoke("runtime:snapshot"),
  getLibrarySnapshot: () => ipcRenderer.invoke("library:snapshot"),
  getGameIntegration: (url: string) => ipcRenderer.invoke("integration:for-url", url),
  updateGameViewLayout: (bounds: { x: number; y: number; width: number; height: number }, occluded: boolean) =>
    ipcRenderer.invoke("game-view:layout", bounds, occluded),
  getPreferences: () => ipcRenderer.invoke("preferences:snapshot"),
  updatePreferences: (changes: { launchAtSystemStartup?: boolean; restoreGameSessions?: boolean }) =>
    ipcRenderer.invoke("preferences:update", changes),
  selectGroup: (id: string) => ipcRenderer.invoke("group:select", id),
  setGlobalEconomy: (enabled: boolean) => ipcRenderer.invoke("economy:set", enabled),
  createGroup: (name: string, url: string) => ipcRenderer.invoke("group:create", name, url),
  updateGroup: (id: string, name: string, url: string) => ipcRenderer.invoke("group:update", id, name, url),
  deleteGroup: (id: string) => ipcRenderer.invoke("group:delete", id),
  createAccount: (groupId: string, name: string) => ipcRenderer.invoke("account:create", groupId, name),
  renameAccount: (groupId: string, accountId: string, name: string) =>
    ipcRenderer.invoke("account:rename", groupId, accountId, name),
  setAccountBackgroundMode: (groupId: string, accountId: string, mode: string) =>
    ipcRenderer.invoke("account:set-background-mode", groupId, accountId, mode),
  setAccountRestore: (groupId: string, accountId: string, enabled: boolean) =>
    ipcRenderer.invoke("account:set-restore", groupId, accountId, enabled),
  deleteAccount: (groupId: string, accountId: string) => ipcRenderer.invoke("account:delete", groupId, accountId),
  startAccount: (groupId: string, accountId: string) => ipcRenderer.invoke("account:start", groupId, accountId),
  stopAccount: (accountId: string) => ipcRenderer.invoke("account:stop", accountId),
});
