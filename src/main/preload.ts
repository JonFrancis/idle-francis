import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("idleFrancis", {
  getAppVersion: () => ipcRenderer.invoke("app:version"),
  getRuntimeSnapshot: () => ipcRenderer.invoke("runtime:snapshot"),
  getHostControlSnapshot: () => ipcRenderer.invoke("host-control:snapshot"),
  setPokeIdlePassSchedule: (schedule: { enabled: boolean; time: string }) =>
    ipcRenderer.invoke("host-control:pokeidle-pass", schedule),
  setGrandLineDailyRewardSchedule: (schedule: { enabled: boolean; time: string }) =>
    ipcRenderer.invoke("host-control:grandline-daily-reward", schedule),
  setHuntSyncName: (groupId: string, accountId: string, name: string) =>
    ipcRenderer.invoke("account:set-hunt-sync-name", groupId, accountId, name),
  requestHostSwitch: (target: "windows" | "ubuntu") => ipcRenderer.invoke("host-control:switch", target),
  setGamePower: (groupId: string, enabled: boolean) => ipcRenderer.invoke("host-control:game-power", groupId, enabled),
  requestGameHostSwitch: (groupId: string, target: "windows" | "ubuntu") => ipcRenderer.invoke("host-control:game-switch", groupId, target),
  getLibrarySnapshot: () => ipcRenderer.invoke("library:snapshot"),
  getExtensionsSnapshot: () => ipcRenderer.invoke("extensions:snapshot"),
  setGroupExtensions: (groupId: string, extensionIds: string[]) =>
    ipcRenderer.invoke("extensions:set-group", groupId, extensionIds),
  importGameExtension: (groupId: string, sourceKind: "folder" | "file") =>
    ipcRenderer.invoke("extensions:import", groupId, sourceKind),
  openExtensionStore: (extensionId: string) => ipcRenderer.invoke("extensions:open-store", extensionId),
  openRotomCockpit: (groupId: string) => ipcRenderer.invoke("extensions:open-rotom-cockpit", groupId),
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
  setAccountAudioMuted: (groupId: string, accountId: string, muted: boolean) =>
    ipcRenderer.invoke("account:set-audio-muted", groupId, accountId, muted),
  deleteAccount: (groupId: string, accountId: string) => ipcRenderer.invoke("account:delete", groupId, accountId),
  startAccount: (groupId: string, accountId: string) => ipcRenderer.invoke("account:start", groupId, accountId),
});
