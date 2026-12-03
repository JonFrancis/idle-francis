import { app, BrowserWindow, ipcMain } from "electron";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { hostLabel, identifyHost } from "./host-kind.js";
import { GameLibrary } from "./games/game-library.js";
import { GameSessionManager, type GameWindowFactory } from "./games/game-session-manager.js";
import { RuntimeCoordinator, type SessionDriver } from "./runtime/runtime-coordinator.js";

class UnavailableSessionDriver implements SessionDriver {
  async start(): Promise<void> {
    throw new Error("No game or channel integration is installed yet");
  }

  async stop(): Promise<void> {
    throw new Error("No game or channel integration is installed yet");
  }
}

const host = identifyHost();
const runtime = new RuntimeCoordinator(host, new UnavailableSessionDriver());
let library: GameLibrary;
let gameSessions: GameSessionManager;
app.setName("Idle Francis");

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
      focus: () => window.focus(),
      close: () => window.close(),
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
  sessions: gameSessions.snapshot(),
}));
ipcMain.handle("group:create", (_event, name: string, url: string) => library.createGroup(name, url));
ipcMain.handle("group:update", (_event, id: string, name: string, url: string) => library.updateGroup(id, name, url));
ipcMain.handle("group:delete", async (_event, id: string) => {
  const group = library.snapshot().find((item) => item.id === id);
  if (!group) throw new Error(`Game group ${id} not found`);
  for (const account of group.accounts) gameSessions.stop(account.id);
  await library.deleteGroup(id);
});
ipcMain.handle("account:create", (_event, groupId: string, name: string) => library.createAccount(groupId, name));
ipcMain.handle("account:rename", (_event, groupId: string, accountId: string, name: string) =>
  library.renameAccount(groupId, accountId, name));
ipcMain.handle("account:delete", async (_event, groupId: string, accountId: string) => {
  gameSessions.stop(accountId);
  await library.deleteAccount(groupId, accountId);
});
ipcMain.handle("account:start", (_event, groupId: string, accountId: string) => {
  const group = library.snapshot().find((item) => item.id === groupId);
  if (!group) throw new Error(`Game group ${groupId} not found`);
  const account = group.accounts.find((item) => item.id === accountId);
  if (!account) throw new Error(`Account ${accountId} not found in game group ${groupId}`);
  return gameSessions.start(account, group.url);
});
ipcMain.handle("account:stop", (_event, accountId: string) => gameSessions.stop(accountId));

app.whenReady().then(async () => {
  const userData = app.getPath("userData");
  await mkdir(userData, { recursive: true });
  library = new GameLibrary(join(userData, "games.json"));
  gameSessions = new GameSessionManager(gameWindowFactory);
  await library.load();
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
