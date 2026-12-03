import { app, BrowserWindow, ipcMain } from "electron";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { hostLabel, identifyHost } from "./host-kind.js";
import { GameLibrary } from "./games/game-library.js";
import { GameSessionManager, type GameWindowFactory } from "./games/game-session-manager.js";
import { RuntimeCoordinator, type SessionDefinition } from "./runtime/runtime-coordinator.js";

const host = identifyHost();
let runtime: RuntimeCoordinator;
let library: GameLibrary;
let gameSessions: GameSessionManager;
app.setName("Idle Francis");

function definitionFor(groupName: string, accountName: string, accountId: string): SessionDefinition {
  return { id: accountId, kind: "game", label: `${groupName} · ${accountName}` };
}

function findGameAccount(accountId: string) {
  for (const group of library.snapshot()) {
    const account = group.accounts.find((candidate) => candidate.id === accountId);
    if (account) return { group, account };
  }
  throw new Error(`Game account ${accountId} not found`);
}

const gameWindowFactory: GameWindowFactory = {
  create({ partition, url, onClosed }) {
    const window = new BrowserWindow({
      width: 1120,
      height: 760,
      show: false,
      webPreferences: {
        partition,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      backgroundThrottling: true,
      },
    });
    window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    window.webContents.on("will-navigate", (event, target) => {
      if (!target.startsWith("https://") && !target.startsWith("http://")) event.preventDefault();
    });
    window.on("closed", onClosed);
    void window.loadURL(url);
    return {
      show: () => window.show(),
      hide: () => window.hide(),
      focus: () => window.focus(),
      close: () => window.close(),
      setBackgroundThrottling: (enabled) => window.webContents.setBackgroundThrottling(enabled),
    };
  },
};

function createWindow(): void {
  const window = new BrowserWindow({
    width: 1040,
    height: 720,
    minWidth: 760,
    minHeight: 560,
    backgroundColor: "#101319",
    webPreferences: {
      preload: join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith("file://")) {
      event.preventDefault();
    }
  });

  void window.loadFile(join(app.getAppPath(), "src", "renderer", "index.html"));
}

ipcMain.handle("runtime:snapshot", () => ({
  ...runtime.snapshot(),
  hostLabel: hostLabel(host),
  runtimeStatus: "ready",
}));

ipcMain.handle("library:snapshot", () => ({
  groups: library.snapshot(),
  sessions: runtime.snapshot().sessions.filter((session) => session.status === "running"),
  globalEconomy: gameSessions.globalEconomyEnabled(),
}));
ipcMain.handle("group:select", (_event, id: string) => gameSessions.selectGroup(id));
ipcMain.handle("economy:set", (_event, enabled: boolean) => gameSessions.setGlobalEconomy(enabled));
ipcMain.handle("group:create", async (_event, name: string, url: string) => library.createGroup(name, url));
ipcMain.handle("group:update", async (_event, id: string, name: string, url: string) => {
  const group = await library.updateGroup(id, name, url);
  for (const account of group.accounts) {
    runtime.updateSession(definitionFor(group.name, account.name, account.id));
  }
  return group;
});
ipcMain.handle("group:delete", async (_event, id: string) => {
  const group = library.snapshot().find((item) => item.id === id);
  if (!group) throw new Error(`Game group ${id} not found`);
  for (const account of group.accounts) {
    await runtime.stopSession(account.id);
    runtime.unregisterSession(account.id);
  }
  await library.deleteGroup(id);
});
ipcMain.handle("account:create", async (_event, groupId: string, name: string) => {
  const account = await library.createAccount(groupId, name);
  const group = library.snapshot().find((item) => item.id === groupId);
  if (!group) throw new Error(`Game group ${groupId} not found`);
  runtime.registerSession(definitionFor(group.name, account.name, account.id));
  return account;
});
ipcMain.handle("account:rename", async (_event, groupId: string, accountId: string, name: string) => {
  const account = await library.renameAccount(groupId, accountId, name);
  const group = library.snapshot().find((item) => item.id === groupId);
  if (!group) throw new Error(`Game group ${groupId} not found`);
  runtime.updateSession(definitionFor(group.name, account.name, account.id));
  return account;
});
ipcMain.handle("account:delete", async (_event, groupId: string, accountId: string) => {
  await runtime.stopSession(accountId);
  runtime.unregisterSession(accountId);
  await library.deleteAccount(groupId, accountId);
});
ipcMain.handle("account:start", (_event, _groupId: string, accountId: string) => runtime.startSession(accountId));
ipcMain.handle("account:stop", (_event, accountId: string) => runtime.stopSession(accountId));

app.whenReady().then(async () => {
  const userData = app.getPath("userData");
  await mkdir(userData, { recursive: true });
  library = new GameLibrary(join(userData, "games.json"));
  await library.load();
  gameSessions = new GameSessionManager(gameWindowFactory, (accountId) => runtime?.markStoppedExternally(accountId));
  runtime = new RuntimeCoordinator(host, {
    async start(session) {
      const { group, account } = findGameAccount(session.id);
      gameSessions.start(group.id, account, group.url);
    },
    async stop(session) {
      gameSessions.stop(session.id);
    },
  });
  for (const group of library.snapshot()) {
    for (const account of group.accounts) {
      runtime.registerSession(definitionFor(group.name, account.name, account.id));
    }
  }
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
