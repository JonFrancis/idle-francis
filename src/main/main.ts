import { app, BrowserWindow, WebContentsView, ipcMain, type WebContents } from "electron";
import { execFile } from "node:child_process";
import { access, mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { hostLabel, identifyHost } from "./host-kind.js";
import { GameLibrary } from "./games/game-library.js";
import { GameSessionManager, type GameViewBounds, type GameWindowFactory } from "./games/game-session-manager.js";
import { getGameIntegration, isAllowedGameNavigation, isAllowedGamePopup, isPokeIdleMode } from "./games/integrations.js";
import { AppPreferencesStore } from "./runtime/app-preferences.js";
import { RuntimeCoordinator, type SessionDefinition } from "./runtime/runtime-coordinator.js";
import { buildUbuntuUserService } from "./runtime/startup-manager.js";
import { restoreGameSessions } from "./runtime/restore-game-sessions.js";

const host = identifyHost();
let runtime: RuntimeCoordinator;
let library: GameLibrary;
let gameSessions: GameSessionManager;
let preferences: AppPreferencesStore;
let mainWindow: BrowserWindow | undefined;
let reportedGameBounds: GameViewBounds | undefined;
const backgroundLaunch = process.env.IDLE_FRANCIS_BACKGROUND === "1";
const execFileAsync = promisify(execFile);
app.setName("Idle Francis");
if (process.env.IDLE_FRANCIS_DATA_DIR) app.setPath("userData", resolve(process.env.IDLE_FRANCIS_DATA_DIR));
const ownsSingleInstance = app.requestSingleInstanceLock();
if (!ownsSingleInstance) app.quit();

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
  if (reportedGameBounds) {
    const x = Math.min(reportedGameBounds.x, width - 1);
    const y = Math.min(reportedGameBounds.y, height - 1);
    return { x, y, width: Math.min(reportedGameBounds.width, width - x), height: Math.min(reportedGameBounds.height, height - y) };
  }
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

function configureGamePopups(contents: WebContents, owner: BrowserWindow, gameUrl: string, partition: string, popups: Set<BrowserWindow>): void {
  guardGameNavigation(contents, gameUrl);
  contents.setWindowOpenHandler(({ url }) => {
    if (!isAllowedGamePopup(url, gameUrl)) return { action: "deny" };
    return {
      action: "allow",
      overrideBrowserWindowOptions: {
        parent: owner, width: 520, height: 720, autoHideMenuBar: true,
        webPreferences: { partition, contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: true },
      },
    };
  });
  contents.on("did-create-window", (popup) => {
    popups.add(popup);
    popup.once("closed", () => popups.delete(popup));
    configureGamePopups(popup.webContents, owner, gameUrl, partition, popups);
  });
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
      const popups = new Set<BrowserWindow>();
      view.webContents.session.setPermissionRequestHandler((_contents, permission, callback) => {
        callback(["fullscreen", "clipboard-sanitized-write"].includes(permission));
      });
      view.webContents.session.setPermissionCheckHandler((_contents, permission) => ["fullscreen", "clipboard-sanitized-write"].includes(permission));
      view.webContents.session.setDevicePermissionHandler(() => false);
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
      configureGamePopups(view.webContents, owner, url, partition, popups);
      view.webContents.once("destroyed", onClosed);
      view.webContents.on("did-finish-load", applyPokeIdleMode);
      const ready = view.webContents.loadURL(url);
      void ready.catch(() => {});

      return {
        ready,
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
          for (const popup of popups) if (!popup.isDestroyed()) popup.destroy();
          if (attached) owner.contentView.removeChildView(view);
          attached = false;
          if (!view.webContents.isDestroyed()) view.webContents.close({ waitForBeforeUnload: false });
        },
        setBackgroundThrottling: (enabled) => view.webContents.setBackgroundThrottling(enabled),
        setBounds: (bounds) => view.setBounds(bounds),
        setGameMode: (mode) => {
          if (!isPokeIdleUrl(url) || !isPokeIdleMode(mode) || mode === gameMode) return;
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
    autoHideMenuBar: true,
    show: !backgroundLaunch,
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
  sessions: runtime.snapshot().sessions.map((session) => ({ ...session, accountId: session.id })),
  globalEconomy: gameSessions.globalEconomyEnabled(),
}));
ipcMain.handle("preferences:snapshot", () => preferences.snapshot());
ipcMain.handle("integration:for-url", (_event, url: string) => getGameIntegration(url) ?? null);
ipcMain.handle("preferences:update", async (_event, changes: { launchAtSystemStartup?: boolean; restoreGameSessions?: boolean }) => {
  if (!changes || typeof changes !== "object"
    || Object.keys(changes).some((key) => !["launchAtSystemStartup", "restoreGameSessions"].includes(key))
    || Object.values(changes).some((value) => typeof value !== "boolean")) {
    throw new Error("Invalid startup preferences.");
  }
  if (changes.launchAtSystemStartup !== undefined) {
    await setLaunchAtSystemStartup(changes.launchAtSystemStartup);
  }
  return preferences.update(changes);
});
ipcMain.handle("group:select", (_event, id: string) => gameSessions.selectGroup(id));
ipcMain.handle("game-view:layout", (_event, bounds: GameViewBounds, occluded: boolean) => {
  if (!mainWindow || !bounds || ![bounds.x, bounds.y, bounds.width, bounds.height].every(Number.isFinite)
    || bounds.x < 0 || bounds.y < 0 || bounds.width < 1 || bounds.height < 1 || typeof occluded !== "boolean") return;
  reportedGameBounds = { x: Math.round(bounds.x), y: Math.round(bounds.y), width: Math.round(bounds.width), height: Math.round(bounds.height) };
  gameSessions.updateBounds(gameViewBounds(mainWindow));
  gameSessions.setOccluded(occluded);
});
ipcMain.handle("economy:set", async (_event, enabled: boolean) => {
  if (typeof enabled !== "boolean") throw new Error("Invalid economy preference.");
  await preferences.update({ globalEconomy: enabled });
  gameSessions.setGlobalEconomy(enabled);
});
ipcMain.handle("group:create", async (_event, name: string, url: string) => library.createGroup(name, url));
ipcMain.handle("group:update", async (_event, id: string, name: string, url: string) => {
  const current = library.snapshot().find((group) => group.id === id);
  if (current && current.url !== new URL(url).toString()
    && current.accounts.some((account) => gameSessions.status(account.id) === "running")) {
    throw new Error("Feche as sessões deste grupo antes de mudar o endereço do jogo.");
  }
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
ipcMain.handle("account:set-background-mode", async (_event, groupId: string, accountId: string, mode: string) => {
  const { group, account } = findGameAccount(accountId);
  if (group.id !== groupId || !getGameIntegration(group.url)?.supportsBackgroundModes || !isPokeIdleMode(mode)) {
    throw new Error("This game does not support that background mode.");
  }
  const updated = await library.setBackgroundMode(groupId, accountId, mode);
  gameSessions.setBackgroundMode(accountId, mode);
  return updated;
});
ipcMain.handle("account:set-restore", async (_event, groupId: string, accountId: string, enabled: boolean) => {
  if (typeof enabled !== "boolean") throw new Error("Restore preference must be a boolean.");
  return library.setRestoreOnLaunch(groupId, accountId, enabled);
});
ipcMain.handle("account:delete", async (_event, groupId: string, accountId: string) => {
  await runtime.stopSession(accountId);
  runtime.unregisterSession(accountId);
  await library.deleteAccount(groupId, accountId);
});
ipcMain.handle("account:start", (_event, groupId: string, accountId: string) => {
  const { group, account } = findGameAccount(accountId);
  if (group.id !== groupId) throw new Error("Account does not belong to this game group.");
  if (gameSessions.status(accountId) === "running") gameSessions.start(group.id, account, group.url);
  return runtime.startSession(accountId);
});
ipcMain.handle("account:stop", (_event, accountId: string) => runtime.stopSession(accountId));

async function setLaunchAtSystemStartup(enabled: boolean): Promise<void> {
  if (host === "windows") {
    app.setLoginItemSettings({
      openAtLogin: enabled,
      path: process.execPath,
      args: app.isPackaged ? [] : [`"${app.getAppPath()}"`],
    });
    return;
  }

  const xvfbRun = "/usr/bin/xvfb-run";
  if (enabled) await access(xvfbRun).catch(() => {
    throw new Error("Ubuntu Server precisa do pacote xvfb para iniciar as sessões sem uma tela conectada.");
  });
  if (enabled) {
    const { stdout } = await execFileAsync("loginctl", ["show-user", String(process.getuid?.()), "--property=Linger", "--value"]);
    if (stdout.trim() !== "yes") {
      throw new Error("O Ubuntu precisa manter o serviço do usuário ativo após o boot. Prepare o servidor conforme docs/UBUNTU.md antes de ativar esta opção.");
    }
  }
  const unitDirectory = join(app.getPath("home"), ".config", "systemd", "user");
  const unitPath = join(unitDirectory, "idle-francis.service");
  await mkdir(unitDirectory, { recursive: true });
  await writeFile(unitPath, buildUbuntuUserService(process.execPath, app.getAppPath(), app.isPackaged), { mode: 0o600 });
  await execFileAsync("systemctl", ["--user", "daemon-reload"]);
  await execFileAsync("systemctl", ["--user", enabled ? "enable" : "disable", "idle-francis.service"]);
}

if (ownsSingleInstance) app.whenReady().then(async () => {
  const userData = app.getPath("userData");
  await mkdir(userData, { recursive: true });
  preferences = new AppPreferencesStore(join(userData, "settings.json"));
  const appPreferences = await preferences.load();
  library = new GameLibrary(join(userData, "games.json"));
  await library.load();
  mainWindow = createWindow();
  gameSessions = new GameSessionManager(createGameViewFactory(mainWindow), (accountId) => runtime?.markStoppedExternally(accountId));
  gameSessions.setGlobalEconomy(backgroundLaunch || appPreferences.globalEconomy);
  gameSessions.setBackgrounded(backgroundLaunch);
  runtime = new RuntimeCoordinator(host, {
    async start(session) {
      const { group, account } = findGameAccount(session.id);
      gameSessions.start(group.id, account, group.url);
      try {
        await gameSessions.waitUntilLoaded(account.id);
      } catch (error) {
        gameSessions.stop(account.id);
        throw error;
      }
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
  await restoreGameSessions(appPreferences.restoreGameSessions, library.snapshot(), (id) => runtime.startSession(id));
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
