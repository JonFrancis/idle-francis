import { app, BrowserWindow, ipcMain, Menu, nativeImage, safeStorage, Tray } from "electron";
import { execFile } from "node:child_process";
import type { EventEmitter } from "node:events";
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { hostLabel, identifyHost } from "./host-kind.js";
import { bindGameViewLifetime, createGameViewFactory } from "./games/game-view-factory.js";
import { GRAND_LINE_TOKEN_CHANNEL, GrandLineSessionVault } from "./games/grand-line-session-vault.js";
import { GameLibrary } from "./games/game-library.js";
import { GameSessionManager, type GameViewBounds } from "./games/game-session-manager.js";
import { getGameIntegration, isPokeIdleMode } from "./games/integrations.js";
import { AppPreferencesStore } from "./runtime/app-preferences.js";
import { RuntimeCoordinator, type SessionDefinition } from "./runtime/runtime-coordinator.js";
import { buildUbuntuUserService } from "./runtime/startup-manager.js";
import { bindWindowsBackgroundBehavior } from "./runtime/windows-background.js";
import { restoreGameSessions } from "./runtime/restore-game-sessions.js";
import { startUbuntuPanel } from "./remote/ubuntu-panel.js";
import { IdleterinoChannels } from "./channels/idleterino-adapter.js";

const host = identifyHost();
let runtime: RuntimeCoordinator;
let library: GameLibrary;
let gameSessions: GameSessionManager;
let preferences: AppPreferencesStore;
let mainWindow: BrowserWindow | undefined;
let tray: Tray | undefined;
let reportedGameBounds: GameViewBounds | undefined;
let ubuntuPanel: Awaited<ReturnType<typeof startUbuntuPanel>> | undefined;
let grandLineSessionVault: GrandLineSessionVault | undefined;
let channels: IdleterinoChannels | undefined;
let isQuitting = false;
let showWindowWhenReady = false;
const backgroundLaunch = process.env.IDLE_FRANCIS_BACKGROUND === "1";
const execFileAsync = promisify(execFile);
const originalUserAgent = app.userAgentFallback;
app.userAgentFallback = originalUserAgent.replace(/ (Electron|idle-francis|IdleFrancis)\/\S+/g, "");
app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required");
app.commandLine.appendSwitch("disable-background-media-suspend");
if (process.platform === "linux") app.commandLine.appendSwitch("password-store", "gnome-libsecret");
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

function showMainWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed()) {
    showWindowWhenReady = true;
    return;
  }
  gameSessions?.setBackgrounded(false);
  if (mainWindow.isMinimized()) mainWindow.restore();
  else mainWindow.show();
  mainWindow.focus();
}

function createWindowsTray(): void {
  if (host !== "windows") return;
  const icon = nativeImage.createFromPath(join(app.getAppPath(), "src", "assets", "idle-francis-tray.png"));
  tray = new Tray(icon);
  tray.setToolTip("Idle Francis — sessões de jogo em segundo plano");
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: "Abrir Idle Francis", click: showMainWindow },
    { type: "separator" },
    { label: "Sair", click: () => app.quit() },
  ]));
  tray.on("click", showMainWindow);
  tray.on("double-click", showMainWindow);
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
  if (host === "windows") {
    bindWindowsBackgroundBehavior({
      minimize: (listener) => window.on("minimize", listener),
      restore: (listener) => window.on("restore", listener),
      close: (listener) => window.on("close", listener),
      hide: () => window.hide(),
    }, (backgrounded) => gameSessions?.setBackgrounded(backgrounded), () => isQuitting);
  }
  window.once("closed", () => {
    if (mainWindow === window) mainWindow = undefined;
  });
  return window;
}

ipcMain.handle("runtime:snapshot", () => ({
  ...runtime.snapshot(),
  hostLabel: hostLabel(host),
  runtimeStatus: "ready",
}));

ipcMain.on(GRAND_LINE_TOKEN_CHANNEL, (event, accountId: unknown) => {
  event.returnValue = typeof accountId === "string"
    ? grandLineSessionVault?.tokenForDocument(event.sender.id, accountId, event.sender.getURL()) ?? null
    : null;
});

ipcMain.handle("library:snapshot", () => ({
  groups: library.snapshot().map((group) => ({ ...group, integration: getGameIntegration(group.url) ?? null })),
  sessions: runtime.snapshot().sessions.map((session) => ({ ...session, accountId: session.id })),
  globalEconomy: gameSessions.globalEconomyEnabled(),
  selectedAccountId: gameSessions.selectedAccountId(),
}));
ipcMain.handle("preferences:snapshot", () => preferences.snapshot());
ipcMain.handle("channels:open", () => channels?.open());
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
ipcMain.handle("group:select", (_event, id: string) => {
  gameSessions.selectGroup(id);
  return gameSessions.selectedAccountId();
});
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
  if (current && getGameIntegration(current.url)?.id === "grand-line-idleverse"
    && getGameIntegration(group.url)?.id !== "grand-line-idleverse") {
    for (const account of group.accounts) await grandLineSessionVault?.forgetToken(account.id);
  }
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
    if (getGameIntegration(group.url)?.id === "grand-line-idleverse") {
      await grandLineSessionVault?.forgetToken(account.id);
    }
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
ipcMain.handle("account:delete", async (_event, groupId: string, accountId: string) => {
  const { group } = findGameAccount(accountId);
  await runtime.stopSession(accountId);
  runtime.unregisterSession(accountId);
  await library.deleteAccount(groupId, accountId);
  if (group.id === groupId && getGameIntegration(group.url)?.id === "grand-line-idleverse") {
    await grandLineSessionVault?.forgetToken(accountId);
  }
});
ipcMain.handle("account:start", (_event, groupId: string, accountId: string) => {
  const { group, account } = findGameAccount(accountId);
  if (group.id !== groupId) throw new Error("Account does not belong to this game group.");
  if (gameSessions.status(accountId) === "running") gameSessions.start(group.id, account, group.url);
  return runtime.startSession(accountId);
});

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
  await writeFile(unitPath, buildUbuntuUserService(process.execPath, app.getAppPath(), app.isPackaged,
    process.env.IDLE_FRANCIS_SERVICE_LAUNCHER, process.env.IDLE_FRANCIS_SERVICE_ENV), { mode: 0o600 });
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
  if (host === "ubuntu") {
    const grandLineAccountIds = library.snapshot()
      .filter((group) => getGameIntegration(group.url)?.id === "grand-line-idleverse")
      .flatMap((group) => group.accounts.map((account) => account.id));
    const vault = new GrandLineSessionVault(join(userData, "secure-sessions", "grand-line"), safeStorage, process.platform);
    let secretServiceReady = false;
    try {
      const { stdout } = await execFileAsync("busctl", ["--user", "list", "--no-pager"]);
      secretServiceReady = stdout.split(/\r?\n/).some((line) => line.trimStart().startsWith("org.freedesktop.secrets "));
    } catch {
      // Manual login remains available if the user's Secret Service is not running.
    }
    if (secretServiceReady && await vault.initialize(grandLineAccountIds)) {
      grandLineSessionVault = vault;
      console.info("Grand Line secure session restoration is available.");
    } else console.warn("Grand Line session restoration is unavailable because the secure system key store is not ready.");
  }
  createWindowsTray();
  channels = new IdleterinoChannels(originalUserAgent, () => preferences.snapshot().launchAtSystemStartup, () => {
    const states = channels?.summary().states ?? {};
    const active = Object.entries(states).filter(([, state]) => (state as { farming?: boolean }).farming).length;
    tray?.setToolTip(`Idle Francis — ${active} conta(s) de canal acompanhadas`);
  });
  await channels.initialize();
  mainWindow = createWindow();
  gameSessions = new GameSessionManager(
    createGameViewFactory(mainWindow, gameViewBounds, grandLineSessionVault),
    (accountId) => runtime?.markStoppedExternally(accountId),
  );
  bindGameViewLifetime(mainWindow, gameSessions);
  gameSessions.setGlobalEconomy(backgroundLaunch || appPreferences.globalEconomy);
  gameSessions.setBackgrounded(backgroundLaunch || (host === "windows" && (!mainWindow.isVisible() || mainWindow.isMinimized())));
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
  await mainWindow.loadFile(join(app.getAppPath(), "src", "renderer", "index.html"));
  if (showWindowWhenReady) {
    showWindowWhenReady = false;
    showMainWindow();
  }
  if (host === "ubuntu" && process.env.IDLE_FRANCIS_PANEL_ORIGIN) {
    const assets = new Map<string, { contentType: string; body: string | Uint8Array }>();
    for (const [path, file, contentType] of [["/", "index.html", "text/html; charset=utf-8"], ["/panel.js", "panel.js", "text/javascript; charset=utf-8"], ["/panel.css", "panel.css", "text/css; charset=utf-8"], ["/manifest.webmanifest", "manifest.webmanifest", "application/manifest+json; charset=utf-8"]]) {
      assets.set(path!, { contentType: contentType!, body: await readFile(join(app.getAppPath(), "src", "panel", file!), "utf8") });
    }
    for (const [path, file] of [["/icon-192.png", "icon-192.png"], ["/icon-512.png", "icon-512.png"]]) {
      assets.set(path!, { contentType: "image/png", body: await readFile(join(app.getAppPath(), "src", "panel", file!)) });
    }
    ubuntuPanel = await startUbuntuPanel({
      port: Number(process.env.IDLE_FRANCIS_PANEL_PORT ?? "43178"),
      origin: process.env.IDLE_FRANCIS_PANEL_ORIGIN,
      ownerLogin: process.env.IDLE_FRANCIS_PANEL_USER ?? "",
      desktopPort: Number(process.env.IDLE_FRANCIS_DESKTOP_PORT ?? "6089"),
      assets,
      snapshot: () => ({ host, groups: library.snapshot(), sessions: runtime.snapshot().sessions, preferences: preferences.snapshot() }),
      onViewingChanged(viewing) {
        if (!mainWindow || mainWindow.isDestroyed()) return;
        gameSessions.setBackgrounded(!viewing);
        if (viewing) {
          mainWindow.setBounds({ x: 0, y: 0, width: 1440, height: 900 });
          mainWindow.show();
        } else mainWindow.hide();
      },
    });
  }
  await restoreGameSessions(appPreferences.restoreGameSessions, library.snapshot(), (id) => runtime.startSession(id));
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      mainWindow = createWindow();
    } else if (host === "windows") showMainWindow();
  });
});

app.on("second-instance", () => {
  if (host === "windows") showMainWindow();
});

const appEvents = app as unknown as EventEmitter;
appEvents.on("query-session-end", () => {
  isQuitting = true;
});

appEvents.on("session-end", () => {
  isQuitting = true;
});

app.on("before-quit", () => {
  isQuitting = true;
  tray?.destroy();
  tray = undefined;
  gameSessions?.dispose();
  channels?.dispose();
  void ubuntuPanel?.close().catch(() => {});
});

app.on("window-all-closed", () => {
  if (host === "windows") return;
  if (process.platform !== "darwin") {
    app.quit();
  }
});
