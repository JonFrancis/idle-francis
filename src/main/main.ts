import { app, BrowserWindow, WebContentsView, ipcMain, type WebContents } from "electron";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { hostLabel, identifyHost } from "./host-kind.js";
import { GameLibrary } from "./games/game-library.js";
import { GameSessionManager, type GameViewBounds, type GameWindowFactory } from "./games/game-session-manager.js";
import { assertAccountCapacity, assertGroupAccountCapacity, getGameIntegration, isAllowedGameNavigation, isAllowedGamePopup, isPokeIdleMode } from "./games/integrations.js";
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

function isPokeIdleUrl(url: string): boolean {
  return getGameIntegration(url)?.id === "pokeidle";
}

const POKEIDLE_MODE_FLAGS = {
  scene: { "cfg-otimizado": "0", "cfg-economia": "0", "cfg-ultra": "0" },
  optimized: { "cfg-otimizado": "1", "cfg-economia": "0", "cfg-ultra": "0" },
  economy: { "cfg-otimizado": "0", "cfg-economia": "1", "cfg-ultra": "0" },
  ultra: { "cfg-otimizado": "0", "cfg-economia": "0", "cfg-ultra": "1" },
} as const;

const GAME_VIEW_X = 286;
const GAME_VIEW_Y = 381;

function gameViewBounds(window: BrowserWindow): GameViewBounds {
  const [width = 1040, height = 720] = window.getContentSize();
  return {
    x: GAME_VIEW_X,
    y: GAME_VIEW_Y,
    width: Math.max(100, width - GAME_VIEW_X - 42),
    height: Math.max(100, height - GAME_VIEW_Y - 4),
  };
}

function guardGameNavigation(contents: WebContents, gameUrl: string): void {
  const guard = (event: Electron.Event, targetUrl: string) => {
    if (!isAllowedGameNavigation(targetUrl, gameUrl)) event.preventDefault();
  };
  contents.on("will-navigate", guard);
  contents.on("will-redirect", guard);
}

function createGameViewFactory(owner: BrowserWindow): GameWindowFactory {
  return {
    create({ partition, url, onClosed }) {
      const view = new WebContentsView({
        webPreferences: {
          partition,
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: true,
          backgroundThrottling: true,
        },
      });
      let attached = false;
      let gameMode = "scene";
      const applyPokeIdleMode = () => {
        if (view.webContents.isDestroyed() || !isPokeIdleUrl(view.webContents.getURL()) || !isPokeIdleMode(gameMode)) return;
        const flags = POKEIDLE_MODE_FLAGS[gameMode as keyof typeof POKEIDLE_MODE_FLAGS];
        void view.webContents.executeJavaScript(`(() => {
          const wanted = ${JSON.stringify(flags)};
          let changed = false;
          for (const [key, value] of Object.entries(wanted)) {
            if (localStorage.getItem(key) !== value) { localStorage.setItem(key, value); changed = true; }
          }
          if (changed) location.reload();
        })()`).catch(() => {});
      };
      view.setBackgroundColor("#101319");
      guardGameNavigation(view.webContents, url);
      view.webContents.setWindowOpenHandler(({ url: targetUrl }) => {
        if (!isAllowedGamePopup(targetUrl, url)) return { action: "deny" };
        return {
          action: "allow",
          overrideBrowserWindowOptions: {
            parent: owner,
            width: 520,
            height: 720,
            autoHideMenuBar: true,
            webPreferences: {
              partition,
              contextIsolation: true,
              nodeIntegration: false,
              sandbox: true,
              backgroundThrottling: true,
            },
          },
        };
      });
      view.webContents.on("did-create-window", (popup) => {
        guardGameNavigation(popup.webContents, url);
        popup.webContents.setWindowOpenHandler(({ url: nestedUrl }) =>
          isAllowedGamePopup(nestedUrl, url) ? { action: "allow" } : { action: "deny" },
        );
      });
      view.webContents.once("destroyed", onClosed);
      view.webContents.on("did-finish-load", applyPokeIdleMode);
      void view.webContents.loadURL(url);

      return {
        show: () => {
          if (!attached) {
            owner.contentView.addChildView(view);
            attached = true;
          }
          view.setBounds(gameViewBounds(owner));
        },
        hide: () => {
          if (attached) {
            owner.contentView.removeChildView(view);
            attached = false;
          }
        },
        focus: () => view.webContents.focus(),
        close: () => {
          if (attached) owner.contentView.removeChildView(view);
          attached = false;
          view.webContents.close();
        },
        setBackgroundThrottling: (enabled) => view.webContents.setBackgroundThrottling(enabled),
        setBounds: (bounds) => view.setBounds(bounds),
        setGameMode: (mode) => {
          if (!isPokeIdleUrl(url) || !isPokeIdleMode(mode)) return;
          gameMode = mode;
          applyPokeIdleMode();
        },
      };
    },
  };
}

function createWindow(): BrowserWindow {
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

  window.on("resize", () => gameSessions?.updateBounds(gameViewBounds(window)));
  return window;
}

ipcMain.handle("runtime:snapshot", () => ({
  ...runtime.snapshot(),
  hostLabel: hostLabel(host),
  runtimeStatus: "ready",
}));

ipcMain.handle("library:snapshot", () => ({
  groups: library.snapshot().map((group) => ({ ...group, integration: getGameIntegration(group.url) ?? null })),
  sessions: runtime.snapshot().sessions.filter((session) => session.status === "running"),
  globalEconomy: gameSessions.globalEconomyEnabled(),
}));
ipcMain.handle("group:select", (_event, id: string) => gameSessions.selectGroup(id));
ipcMain.handle("economy:set", (_event, enabled: boolean) => gameSessions.setGlobalEconomy(enabled));
ipcMain.handle("group:create", async (_event, name: string, url: string) => library.createGroup(name, url));
ipcMain.handle("group:update", async (_event, id: string, name: string, url: string) => {
  assertGroupAccountCapacity(library.snapshot(), id, url);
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
  assertAccountCapacity(library.snapshot(), groupId);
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
ipcMain.handle("account:set-background-mode", async (_event, groupId: string, accountId: string, mode: string) => {
  const { group, account } = findGameAccount(accountId);
  if (group.id !== groupId || !getGameIntegration(group.url)?.supportsBackgroundModes || !isPokeIdleMode(mode)) {
    throw new Error("This game does not support that background mode.");
  }
  const updated = await library.setBackgroundMode(groupId, accountId, mode);
  gameSessions.setBackgroundMode(accountId, mode);
  return updated;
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
  const mainWindow = createWindow();
  gameSessions = new GameSessionManager(createGameViewFactory(mainWindow), (accountId) => runtime?.markStoppedExternally(accountId));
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
  void mainWindow.loadFile(join(app.getAppPath(), "src", "renderer", "index.html"));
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
