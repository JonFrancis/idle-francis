import { libraryRevision } from "./runtime/game-library-sync.js";
import { RemoteLibrarySync } from "./runtime/remote-library-sync.js";
import type { GameGroup } from "./games/game-library.js";
import { app, BrowserWindow, dialog, ipcMain, Menu, nativeImage, safeStorage, session, shell, Tray } from "electron";
import { execFile } from "node:child_process";
import type { EventEmitter } from "node:events";
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { hostLabel, identifyHost } from "./host-kind.js";
import { bindGameViewLifetime, createGameViewFactory } from "./games/game-view-factory.js";
import { gameControlKey } from "./games/game-control-key.js";
import { GRAND_LINE_TOKEN_CHANNEL, GrandLineSessionVault } from "./games/grand-line-session-vault.js";
import { GameLibrary, isPokeIdleAutoHuntMode, type PokeIdleAutoHuntMode } from "./games/game-library.js";
import { huntAccounts } from "./games/pokeidle-hunt-sync.js";
import type { HuntModes } from "./runtime/host-control.js";
import { GameExtensionManager, type ExtensionSessionLike } from "./games/game-extension-manager.js";
import { POKEIDLE_EXTENSIONS, ROTOM_SNIPER_EXTENSION_ID } from "./games/extension-catalog.js";
import { GameSessionManager, partitionForAccount, type GameViewBounds } from "./games/game-session-manager.js";
import { getGameIntegration, isPokeIdleMode } from "./games/integrations.js";
import { AppPreferencesStore } from "./runtime/app-preferences.js";
import { RuntimeCoordinator, type SessionDefinition } from "./runtime/runtime-coordinator.js";
import { HostControlFileStore, UbuntuHostControlCoordinator, WindowsHostControlAgent, isHostKind, type HostControlActions, type HostControlStatus } from "./runtime/host-control.js";
import { HttpHostControlClient } from "./runtime/remote-host-control.js";
import { buildUbuntuUserService } from "./runtime/startup-manager.js";
import { bindWindowsBackgroundBehavior } from "./runtime/windows-background.js";
import { restoreGameSessions } from "./runtime/restore-game-sessions.js";
import { startUbuntuPanel } from "./remote/ubuntu-panel.js";
import { MobilePushService } from "./remote/mobile-push.js";
import { MobileGameNotificationMonitor, type MobileNotificationAccount } from "./remote/mobile-game-notifications.js";
import { sumWorkingSetMiB } from "./process-memory.js";
import { DEFAULT_POKEIDLE_PASS_SCHEDULE, isPokeIdlePassSchedule, nextPokeIdlePassRun, type PokeIdlePassSchedule } from "./games/pokeidle-pass-schedule.js";
import { DailyGameCheck } from "./runtime/daily-game-check.js";
import { DEFAULT_GRAND_LINE_DAILY_REWARD_SCHEDULE, isGrandLineDailyRewardSchedule, nextGrandLineDailyRewardRun, type GrandLineDailyRewardSchedule } from "./games/grand-line-daily-reward-schedule.js";
import type { GrandLineDailyRewardResult } from "./games/grand-line-daily-reward-validation.js";

const host = identifyHost();
let runtime: RuntimeCoordinator;
let library: GameLibrary;
let remoteLibrarySync: RemoteLibrarySync | undefined;
let gameExtensions: GameExtensionManager;
let gameSessions: GameSessionManager;
let preferences: AppPreferencesStore;
let mainWindow: BrowserWindow | undefined;
let tray: Tray | undefined;
let reportedGameBounds: GameViewBounds | undefined;
let ubuntuPanel: Awaited<ReturnType<typeof startUbuntuPanel>> | undefined;
let mobilePush: MobilePushService | undefined;
let mobileGameNotificationMonitor: MobileGameNotificationMonitor | undefined;
let mobileNotificationTimer: ReturnType<typeof setInterval> | undefined;
let grandLineSessionVault: GrandLineSessionVault | undefined;
let ubuntuHostControl: UbuntuHostControlCoordinator | undefined;
let windowsHostControl: WindowsHostControlAgent | undefined;
const rotomCockpitWindows = new Map<string, BrowserWindow>();
let isQuitting = false;
let showWindowWhenReady = false;
let pokeIdlePassTimer: ReturnType<typeof setTimeout> | undefined;
let pokeIdlePassSchedule: PokeIdlePassSchedule = { ...DEFAULT_POKEIDLE_PASS_SCHEDULE };
let grandLineDailyRewardSchedule: GrandLineDailyRewardSchedule = { ...DEFAULT_GRAND_LINE_DAILY_REWARD_SCHEDULE };
let grandLineDailyRewardTimer: ReturnType<typeof setTimeout> | undefined;
let dailyGameCheck: DailyGameCheck | undefined;
const checkedAccounts = new Map<string, { opened: boolean; timer: ReturnType<typeof setTimeout> | undefined }>();
const backgroundLaunch = process.env.IDLE_FRANCIS_BACKGROUND === "1" || process.argv.includes("--background");
const execFileAsync = promisify(execFile);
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

function currentHostControlStatus(): HostControlStatus {
  if (host === "ubuntu") {
    return ubuntuHostControl?.snapshot() ?? {
      connected: false, activeHost: null, phase: "unknown", transition: null,
      hosts: { ubuntu: true, windows: false }, error: "Carregando o controle do computador ativo…",
    };
  }
  return windowsHostControl?.snapshot() ?? {
    connected: false, activeHost: null, phase: "unknown", transition: null,
    hosts: { ubuntu: false, windows: true }, error: "Conectando ao controle privado do Ubuntu…",
  };
}

function canStartGameSessions(gameKey?: string): boolean {
  return host === "ubuntu"
    ? ubuntuHostControl?.canStartSessions(host, gameKey) === true
    : windowsHostControl?.canStartSessions(gameKey) === true;
}

/** Apply metadata while preserving local browser partitions and active sessions. */
async function applySharedLibrary(expected: GameGroup[], next: GameGroup[]): Promise<void> {
  const oldAccounts = new Map(expected.flatMap(g => g.accounts.map(a => [a.id, { group: g, account: a }] as const)));
  const newAccounts = new Map(next.flatMap(g => g.accounts.map(a => [a.id, { group: g, account: a }] as const)));
  const active = new Set(runtime.snapshot().sessions.filter(s => s.status !== "stopped").map(s => s.id));
  for (const [id, previous] of oldAccounts) {
    const updated = newAccounts.get(id);
    if (active.has(id) && (!updated || updated.group.id !== previous.group.id || updated.group.url !== previous.group.url)) {
      throw new Error("Feche a sessão afetada antes de sincronizar sua remoção ou endereço.");
    }
  }
  await library.replaceFromSync(expected, next);
  for (const [id] of oldAccounts) {
    if (!newAccounts.has(id)) runtime.unregisterSession(id);
  }
  for (const [id, { group, account }] of newAccounts) {
    const definition = definitionFor(group.name, account.name, id);
    if (oldAccounts.has(id)) runtime.updateSession(definition);
    else runtime.registerSession(definition);
  }
  void gameExtensions.preloadGroups(library.snapshot());
}

function localHuntAccounts() {
  return huntAccounts(library.snapshot()).map(({ key, mode }) => ({ key, mode }));
}

function applySharedHuntModes(modes: HuntModes): void {
  const byAccount = new Map<string, PokeIdleAutoHuntMode>();
  for (const group of library.snapshot()) {
    if (getGameIntegration(group.url)?.id !== "pokeidle") continue;
    for (const account of group.accounts) byAccount.set(account.id, account.autoHuntMode ?? "xp");
  }
  for (const { account, key, mode } of huntAccounts(library.snapshot())) {
    byAccount.set(account.id, modes[key] ?? mode);
  }
  gameSessions.setPokeIdleAutoHuntModes(byAccount);
}

function mobilePanelSnapshot() {
  const hostControl = currentHostControlStatus();
  const metrics = app.getAppMetrics();
  const bindings = gameSessions.processBindings();
  const bindingByAccount = new Map(bindings.map((binding) => [binding.accountId, binding]));
  const metricPids = new Set(metrics.map((metric) => metric.pid));
  const memoryForBindings = (groupBindings: typeof bindings): number | null => {
    if (groupBindings.length === 0) return 0;
    if (groupBindings.some((binding) => binding.processId === null || !metricPids.has(binding.processId))) return null;
    return sumWorkingSetMiB(metrics, groupBindings.map((binding) => binding.processId as number));
  };
  const sessions = runtime.snapshot().sessions.map((session) => {
    const processId = bindingByAccount.get(session.id)?.processId;
    const hasMetric = processId !== undefined && processId !== null && metricPids.has(processId);
    return {
      accountId: session.id,
      status: session.status,
      memoryMiB: session.status === "stopped" ? 0 : hasMetric ? sumWorkingSetMiB(metrics, [processId]) : null,
      pokeIdleSummary: gameSessions.pokeIdleSummary(session.id),
      grandLineSummary: gameSessions.grandLineSummary(session.id),
      valorIdleSummary: gameSessions.valorIdleSummary(session.id),
      valorIdleStatus: gameSessions.valorIdleStatus(session.id),
    };
  });
  const groups = library.snapshot().map((group) => {
    const controlKey = gameControlKey(group);
    const groupBindings = bindings.filter((binding) => binding.groupId === group.id);
    return {
      id: group.id,
      name: group.name,
      controlKey,
      executionHost: hostControl.gameHosts?.[controlKey] ?? hostControl.activeHost,
      integrationId: getGameIntegration(group.url)?.id ?? null,
      memoryMiB: memoryForBindings(groupBindings),
      accounts: group.accounts.map((account) => ({ id: account.id, name: account.name })),
    };
  });

  return {
    host,
    groups,
    sessions,
    globalEconomy: gameSessions.globalEconomyEnabled(),
    memoryMiB: memoryForBindings(bindings),
  };
}

function mobileNotificationAccounts(): MobileNotificationAccount[] {
  const sessionById = new Map(runtime.snapshot().sessions.map((item) => [item.id, item]));
  return library.snapshot().flatMap((group) => {
    const integrationId = getGameIntegration(group.url)?.id;
    if (integrationId !== "pokeidle" && integrationId !== "grand-line-idleverse") return [];
    return group.accounts.map((account) => ({
      id: account.id,
      groupName: group.name,
      accountName: account.name,
      integrationId,
      status: sessionById.get(account.id)?.status ?? "stopped",
      summaryObservedAt: gameSessions.summaryObservedAt(account.id),
      pokeIdleSummary: integrationId === "pokeidle" ? gameSessions.pokeIdleSummary(account.id) : null,
      grandLineSummary: integrationId === "grand-line-idleverse" ? gameSessions.grandLineSummary(account.id) : null,
    }));
  });
}

function schedulePokeIdlePassAutomation(): void {
  if (isQuitting) return;
  if (pokeIdlePassTimer) clearTimeout(pokeIdlePassTimer);
  pokeIdlePassTimer = undefined;
  if (!pokeIdlePassSchedule.enabled) return;
  const now = new Date();
  const next = nextPokeIdlePassRun(now, pokeIdlePassSchedule.time);
  pokeIdlePassTimer = setTimeout(() => {
    pokeIdlePassTimer = undefined;
    void runPokeIdlePassAutomation().catch((error) => {
      console.error("Falha na automação diária do Passe grátis do PokéIdle:", error);
    }).finally(schedulePokeIdlePassAutomation);
  }, next.getTime() - Date.now());
  pokeIdlePassTimer.unref?.();
}

function applyPokeIdlePassSchedule(schedule: PokeIdlePassSchedule): void {
  if (!isPokeIdlePassSchedule(schedule)) return;
  if (pokeIdlePassSchedule.enabled === schedule.enabled && pokeIdlePassSchedule.time === schedule.time) return;
  pokeIdlePassSchedule = { ...schedule };
  schedulePokeIdlePassAutomation();
}

function scheduleGrandLineDailyReward(): void {
  if (isQuitting) return;
  if (grandLineDailyRewardTimer) clearTimeout(grandLineDailyRewardTimer);
  grandLineDailyRewardTimer = undefined;
  if (!grandLineDailyRewardSchedule.enabled) return;
  const next = nextGrandLineDailyRewardRun(new Date(), grandLineDailyRewardSchedule.time);
  grandLineDailyRewardTimer = setTimeout(() => {
    grandLineDailyRewardTimer = undefined;
    void runGrandLineDailyReward(next.getTime()).catch((error) => console.error("Falha na Recompensa Diária do Grand Line:", error))
      .finally(scheduleGrandLineDailyReward);
  }, Math.max(0, next.getTime() - Date.now()));
  grandLineDailyRewardTimer.unref?.();
}

function applyGrandLineDailyRewardSchedule(schedule: GrandLineDailyRewardSchedule): void {
  if (!isGrandLineDailyRewardSchedule(schedule)) return;
  if (grandLineDailyRewardSchedule.enabled === schedule.enabled && grandLineDailyRewardSchedule.time === schedule.time) return;
  grandLineDailyRewardSchedule = { ...schedule };
  scheduleGrandLineDailyReward();
}

async function runGrandLineDailyReward(scheduledFor: number): Promise<void> {
  if (!grandLineDailyRewardSchedule.enabled) return;
  const groups = library.snapshot().filter((group) => getGameIntegration(group.url)?.id === "grand-line-idleverse")
    .filter((group) => canStartGameSessions(gameControlKey(group)));
  const accounts = groups.flatMap((group) => group.accounts.map((account) => ({ group: group.name, ...account })));
  for (const account of accounts) {
    if (!grandLineDailyRewardSchedule.enabled) break;
    let result: GrandLineDailyRewardResult;
    try { result = await gameSessions.claimGrandLineDailyReward(account.id); }
    catch (error) { result = `failed:${error instanceof Error ? error.message : "automation-error"}`; }
    console.info(`Recompensa Diária Grand Line · ${account.group} · ${account.name}: ${result}`);
    if (host === "ubuntu" && ubuntuHostControl) {
      const failureCode = result.startsWith("failed:")
        ? result.slice("failed:".length).toLowerCase().replace(/[^a-z0-9-]/g, "-").slice(0, 80) || "automation-error"
        : "automation-error";
      await ubuntuHostControl.reportGrandLineDailyReward({ accountId: account.id, accountName: account.name,
        scheduledFor, completedAt: Date.now(), result: result === "claimed" || result === "already-claimed"
          ? result : `failed:${failureCode}` });
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
}

async function runPokeIdlePassAutomation(): Promise<void> {
  if (!pokeIdlePassSchedule.enabled) return;
  const accounts = library.snapshot()
    .filter((group) => getGameIntegration(group.url)?.id === "pokeidle")
    .filter((group) => canStartGameSessions(gameControlKey(group)))
    .flatMap((group) => group.accounts.map((account) => ({ group: group.name, ...account })));

  for (const account of accounts) {
    if (!pokeIdlePassSchedule.enabled) break;
    let result: string;
    try {
      result = await gameSessions.claimPokeIdlePass(account.id);
    } catch (error) {
      result = `failed: ${error instanceof Error ? error.message : String(error)}`;
    }
    console.info(`Passe diário PokéIdle · ${account.group} · ${account.name}: ${result}`);
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
}

function finishAccountCheck(accountId: string): void {
  const check = checkedAccounts.get(accountId);
  if (!check) return;
  if (check.timer) clearTimeout(check.timer);
  checkedAccounts.delete(accountId);
  gameSessions.setHuntCheckActive(accountId, false);
}

async function runDailyGameCheck(): Promise<void> {
  const accounts = library.snapshot()
    .filter((group) => canStartGameSessions(gameControlKey(group)))
    .flatMap((group) => group.accounts.map((account) => ({ group, account })));
  await Promise.all(accounts.map(async ({ group, account }) => {
    if (checkedAccounts.has(account.id) || !canStartGameSessions(gameControlKey(group))) return;
    const status = runtime.snapshot().sessions.find((session) => session.id === account.id)?.status;
    const check = { opened: status !== "running" && status !== "starting", timer: undefined as ReturnType<typeof setTimeout> | undefined };
    checkedAccounts.set(account.id, check);
    gameSessions.setHuntCheckActive(account.id, true);
    try {
      if (check.opened) await runtime.startSession(account.id);
      if (checkedAccounts.get(account.id) !== check) return;
      check.timer = setTimeout(() => {
        if (checkedAccounts.get(account.id) !== check) return;
        const close = check.opened;
        finishAccountCheck(account.id);
        if (close) void runtime.stopSession(account.id).catch(console.error);
      }, 5 * 60_000);
      check.timer.unref?.();
    } catch (error) {
      console.error(`Falha na verificação diária de ${group.name} · ${account.name}:`, error);
      if (checkedAccounts.get(account.id) !== check) return;
      finishAccountCheck(account.id);
      if (check.opened) await runtime.stopSession(account.id).catch(console.error);
    }
  }));
}

function gameHostActions(): HostControlActions {
  return {
    async stopAllGameSessions() {
      const accountIds = runtime.snapshot().sessions.map((session) => session.id);
      const results = await Promise.allSettled(accountIds.map((id) => runtime.stopSession(id)));
      const failed = results.flatMap((result, index) => result.status === "rejected" ? [accountIds[index]] : []);
      const stillActive = runtime.snapshot().sessions.filter((session) => session.status !== "stopped");
      if (failed.length > 0 || stillActive.length > 0) {
        const names = [...new Set([...failed, ...stillActive.map((session) => session.id)])];
        throw new Error(`Não foi possível confirmar a parada de ${names.length} conta(s).`);
      }
    },
    async startAllGameSessions() {
      await restoreGameSessions(true, library.snapshot().filter((group) => currentHostControlStatus().gamePower?.[gameControlKey(group)]?.enabled !== false), (id) => runtime.startSession(id));
    },
    async stopGameGroupSessions(controlKey) {
      const groups = library.snapshot().filter((group) => gameControlKey(group) === controlKey);
      if (groups.length === 0) throw new Error("Este jogo não está cadastrado neste computador.");
      const accountIds = groups.flatMap((group) => group.accounts.map((account) => account.id));
      for (const id of accountIds) finishAccountCheck(id);
      const results = await Promise.allSettled(accountIds.map((id) => runtime.stopSession(id)));
      const failed = results.flatMap((result, index) => result.status === "rejected" ? [accountIds[index]] : []);
      const stillActive = accountIds.filter((id) => runtime.snapshot().sessions.find((session) => session.id === id)?.status !== "stopped");
      if (failed.length > 0 || stillActive.length > 0) {
        throw new Error(`Não foi possível confirmar a parada de ${new Set([...failed, ...stillActive]).size} conta(s) deste jogo.`);
      }
    },
    async startGameGroupSessions(controlKey) {
      if (currentHostControlStatus().gamePower?.[controlKey]?.enabled === false) return;
      const groups = library.snapshot().filter((group) => gameControlKey(group) === controlKey);
      if (groups.length === 0) throw new Error("Este jogo não está cadastrado neste computador.");
      const accountIds = groups.flatMap((group) => group.accounts.map((account) => account.id));
      const results = await Promise.allSettled(accountIds.map((id) => runtime.startSession(id)));
      const failed = results.flatMap((result, index) => result.status === "rejected" ? [accountIds[index]] : []);
      if (failed.length > 0) throw new Error(`Não foi possível abrir ${failed.length} conta(s) deste jogo.`);
    },
    async startAssignedGameSessions(targetHost) {
      const status = currentHostControlStatus();
      const assigned = library.snapshot().filter((group) => {
        const key = gameControlKey(group);
        return (status.gameHosts?.[key] ?? status.activeHost) === targetHost && status.gamePower?.[key]?.enabled !== false;
      });
      await restoreGameSessions(true, assigned, (id) => runtime.startSession(id));
    },
  };
}

async function restartRunningGroupSessions(groupId: string): Promise<void> {
  const group = library.snapshot().find((candidate) => candidate.id === groupId);
  if (!group) throw new Error("O grupo de jogo não foi encontrado.");
  const runningIds = new Set(runtime.snapshot().sessions
    .filter((session) => session.kind === "game" && session.status === "running")
    .map((session) => session.id));
  const runningAccounts = group.accounts.filter((account) => runningIds.has(account.id));
  const errors: string[] = [];
  for (const account of runningAccounts) {
    try {
      await runtime.stopSession(account.id);
    } catch (error) {
      errors.push(`${account.name}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  for (const account of runningAccounts) {
    if (runtime.snapshot().sessions.find((session) => session.id === account.id)?.status !== "stopped") continue;
    try {
      await runtime.startSession(account.id);
    } catch (error) {
      errors.push(`${account.name}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  if (errors.length > 0) {
    throw new Error(`As extensões foram salvas, mas algumas contas não reiniciaram: ${errors.join("; ")}`);
  }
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
      focus: (listener) => window.on("focus", listener),
      blur: (listener) => window.on("blur", listener),
      close: (listener) => window.on("close", listener),
      hide: () => window.hide(),
    }, (backgrounded) => gameSessions?.setBackgrounded(backgrounded), () => isQuitting,
    (focused) => gameSessions?.setWindowFocused(focused));
  }
  window.once("closed", () => {
    if (mainWindow === window) mainWindow = undefined;
  });
  return window;
}

ipcMain.handle("app:version", () => app.getVersion());
ipcMain.handle("runtime:snapshot", () => ({
  ...runtime.snapshot(),
  hostLabel: hostLabel(host),
  runtimeStatus: "ready",
  hostControl: currentHostControlStatus(),
}));

ipcMain.handle("host-control:snapshot", () => currentHostControlStatus());
ipcMain.handle("host-control:pokeidle-pass", async (_event, schedule: unknown) => {
  if (!isPokeIdlePassSchedule(schedule)) throw new Error("Defina se a automação está ativa e escolha um horário válido.");
  const control = host === "ubuntu" ? ubuntuHostControl : windowsHostControl;
  if (!control) throw new Error("A configuração compartilhada do Passe ainda não está disponível.");
  return control.setPokeIdlePassSchedule(schedule);
});
ipcMain.handle("host-control:grandline-daily-reward", async (_event, schedule: unknown) => {
  if (!isGrandLineDailyRewardSchedule(schedule)) throw new Error("Defina se a Recompensa Diária está ativa e escolha um horário válido.");
  const control = host === "ubuntu" ? ubuntuHostControl : windowsHostControl;
  if (!control) throw new Error("A configuração compartilhada do Grand Line ainda não está disponível.");
  return control.setGrandLineDailyRewardSchedule(schedule);
});
ipcMain.handle("host-control:switch", async (_event, target: unknown) => {
  if (!isHostKind(target)) throw new Error("Selecione Windows ou Ubuntu.");
  if (host === "ubuntu") {
    if (!ubuntuHostControl) throw new Error("O controle do computador ativo ainda não está pronto.");
    return ubuntuHostControl.requestSwitch(target);
  }
  if (!windowsHostControl) throw new Error("O controle do computador ativo ainda não está pronto.");
  return windowsHostControl.requestSwitch(target);
});
ipcMain.handle("host-control:game-power", async (_event, groupId: unknown, enabled: unknown) => {
  if (typeof groupId !== "string" || typeof enabled !== "boolean") throw new Error("Jogo ou estado inválido.");
  const group = library.snapshot().find((item) => item.id === groupId);
  if (!group) throw new Error("O jogo não está cadastrado nesta instalação.");
  const control = host === "ubuntu" ? ubuntuHostControl : windowsHostControl;
  if (!control) throw new Error("O controle dos computadores ainda não está pronto.");
  return control.setGamePower(gameControlKey(group), enabled);
});
ipcMain.handle("host-control:game-switch", async (_event, groupId: unknown, target: unknown) => {
  if (typeof groupId !== "string" || !isHostKind(target)) throw new Error("Selecione um jogo e Windows ou Ubuntu.");
  const group = library.snapshot().find((candidate) => candidate.id === groupId);
  if (!group) throw new Error("O jogo não está cadastrado nesta instalação.");
  const controlKey = gameControlKey(group);
  if (host === "ubuntu") {
    if (!ubuntuHostControl) throw new Error("O controle dos computadores ainda não está pronto.");
    return ubuntuHostControl.requestGameSwitch(controlKey, target);
  }
  if (!windowsHostControl) throw new Error("O controle dos computadores ainda não está pronto.");
  return windowsHostControl.requestGameSwitch(controlKey, target);
});

ipcMain.on(GRAND_LINE_TOKEN_CHANNEL, (event, accountId: unknown) => {
  event.returnValue = typeof accountId === "string"
    ? grandLineSessionVault?.tokenForDocument(event.sender.id, accountId, event.sender.getURL()) ?? null
    : null;
});

ipcMain.on("pokeidle:summary", (event, accountId: unknown, summary: unknown) => {
  if (typeof accountId !== "string" || getGameIntegration(event.sender.getURL())?.id !== "pokeidle") return;
  gameSessions?.reportPokeIdleSummary(accountId, event.sender.id, summary);
});

ipcMain.on("grandline:summary", (event, accountId: unknown, summary: unknown) => {
  if (typeof accountId !== "string" || getGameIntegration(event.sender.getURL())?.id !== "grand-line-idleverse") return;
  gameSessions?.reportGrandLineSummary(accountId, event.sender.id, summary);
});

ipcMain.on("valoridle:summary", (event, accountId: unknown, summary: unknown) => {
  if (typeof accountId !== "string" || getGameIntegration(event.sender.getURL())?.id !== "valor-idle") return;
  gameSessions?.reportValorIdleSummary(accountId, event.sender.id, summary);
});

ipcMain.on("valoridle:status", (event, accountId: unknown, status: unknown) => {
  if (typeof accountId !== "string" || getGameIntegration(event.sender.getURL())?.id !== "valor-idle") return;
  gameSessions?.reportValorIdleStatus(accountId, event.sender.id, status);
});

ipcMain.handle("library:snapshot", () => {
  const metrics = app.getAppMetrics();
  const bindings = gameSessions.processBindings();
  const bindingByAccount = new Map(bindings.map((binding) => [binding.accountId, binding]));
  const metricPids = new Set(metrics.map((metric) => metric.pid));
  const runtimeSessions = runtime.snapshot().sessions;
  const sessions = runtimeSessions.map((session) => {
    const processId = bindingByAccount.get(session.id)?.processId;
    const hasMetric = processId !== undefined && processId !== null && metricPids.has(processId);
    return {
      ...session,
      accountId: session.id,
      memoryMiB: session.status === "stopped" ? 0 : hasMetric ? sumWorkingSetMiB(metrics, [processId]) : null,
      pokeIdleSummary: gameSessions.pokeIdleSummary(session.id),
      grandLineSummary: gameSessions.grandLineSummary(session.id),
      valorIdleSummary: gameSessions.valorIdleSummary(session.id),
      valorIdleStatus: gameSessions.valorIdleStatus(session.id),
    };
  });
  const groups = library.snapshot().map((group) => {
    const running = bindings.filter((binding) => binding.groupId === group.id);
    const processIds = running.map((binding) => binding.processId);
    const allMetricsAvailable = processIds.every((processId) => processId !== null && metricPids.has(processId));
    return {
      ...group,
      controlKey: gameControlKey(group),
      executionHost: currentHostControlStatus().gameHosts?.[gameControlKey(group)] ?? currentHostControlStatus().activeHost,
      integration: getGameIntegration(group.url) ?? null,
      accounts: group.accounts.map((account) => ({
        ...account,
        audioMuted: gameSessions.isAccountAudioMuted(account.id),
      })),
      memoryMiB: allMetricsAvailable ? sumWorkingSetMiB(metrics, processIds as number[]) : null,
    };
  });
  return {
    groups,
    sessions,
    globalEconomy: gameSessions.globalEconomyEnabled(),
    selectedAccountId: gameSessions.selectedAccountId(),
    librarySyncStatus: remoteLibrarySync?.status() ?? null,
  };
});
ipcMain.handle("extensions:snapshot", () => gameExtensions.snapshot());
ipcMain.handle("extensions:set-group", async (_event, groupId: unknown, extensionIds: unknown) => {
  if (typeof groupId !== "string" || !Array.isArray(extensionIds)
    || extensionIds.some((extensionId) => typeof extensionId !== "string" || !gameExtensions.isKnownExtensionId(extensionId))) {
    throw new Error("Selecione extensões instaladas e um grupo de jogo válido.");
  }
  await library.setGroupExtensions(groupId, extensionIds as string[]);
  await restartRunningGroupSessions(groupId);
  return gameExtensions.snapshot();
});
ipcMain.handle("extensions:import", async (_event, groupId: unknown, sourceKind: unknown) => {
  if (typeof groupId !== "string" || (sourceKind !== "folder" && sourceKind !== "file")) {
    throw new Error("Selecione o grupo e a origem da extensão.");
  }
  const group = library.snapshot().find((candidate) => candidate.id === groupId);
  if (!group) throw new Error("O grupo de jogo não foi encontrado.");
  if (!mainWindow || mainWindow.isDestroyed()) throw new Error("A janela do aplicativo está indisponível.");
  const selection = await dialog.showOpenDialog(mainWindow, sourceKind === "folder"
    ? { title: "Selecionar pasta da extensão", properties: ["openDirectory"] }
    : { title: "Selecionar extensão", properties: ["openFile"], filters: [{ name: "Extensão Chrome", extensions: ["crx", "zip"] }] });
  if (selection.canceled || selection.filePaths.length === 0) return gameExtensions.snapshot();
  const imported = await gameExtensions.importLocalExtension(selection.filePaths[0]!, sourceKind);
  await library.setGroupExtensions(groupId, [...(group.extensionIds ?? []), imported.id]);
  await restartRunningGroupSessions(groupId);
  return gameExtensions.snapshot();
});
ipcMain.handle("extensions:open-store", async (_event, extensionId: unknown) => {
  const extension = POKEIDLE_EXTENSIONS.find((candidate) => candidate.id === extensionId);
  if (!extension) throw new Error("A extensão selecionada não tem uma página da Chrome Web Store cadastrada.");
  await shell.openExternal(extension.storeUrl);
});
ipcMain.handle("extensions:open-rotom-cockpit", async (_event, groupId: unknown) => {
  if (typeof groupId !== "string") throw new Error("Selecione um grupo PokéIdle para abrir o Rotom Sniper.");
  const accountId = gameSessions.selectedAccountId();
  if (!accountId) throw new Error("Abra e selecione uma conta PokéIdle para abrir o Rotom Sniper.");
  const { group } = findGameAccount(accountId);
  if (group.id !== groupId || getGameIntegration(group.url)?.id !== "pokeidle"
    || !group.extensionIds?.includes(ROTOM_SNIPER_EXTENSION_ID)) {
    throw new Error("Ative o Rotom Sniper nas extensões deste grupo PokéIdle.");
  }
  if (gameSessions.status(accountId) !== "running") {
    throw new Error("Abra a sessão desta conta PokéIdle antes de abrir o Cockpit do Rotom.");
  }

  const accountSession = session.fromPartition(partitionForAccount(accountId));
  await gameExtensions.applyToSession(group, accountId, accountSession as unknown as ExtensionSessionLike);
  const extension = accountSession.extensions.getExtension(ROTOM_SNIPER_EXTENSION_ID);
  if (!extension) throw new Error("O Rotom Sniper não carregou na sessão desta conta.");
  const cockpitUrl = new URL("cockpit.html", extension.url).toString();

  const existing = rotomCockpitWindows.get(accountId);
  if (existing && !existing.isDestroyed()) {
    existing.show();
    existing.focus();
    return;
  }

  const cockpitWindow = new BrowserWindow({
    width: 1160,
    height: 760,
    minWidth: 900,
    minHeight: 600,
    autoHideMenuBar: true,
    show: false,
    backgroundColor: "#101319",
    webPreferences: {
      session: accountSession,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  rotomCockpitWindows.set(accountId, cockpitWindow);
  cockpitWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  cockpitWindow.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith(extension.url)) event.preventDefault();
  });
  cockpitWindow.once("closed", () => {
    if (rotomCockpitWindows.get(accountId) === cockpitWindow) rotomCockpitWindows.delete(accountId);
  });
  try {
    await cockpitWindow.loadURL(cockpitUrl);
    if (!cockpitWindow.isDestroyed()) {
      cockpitWindow.show();
      cockpitWindow.focus();
    }
  } catch (error) {
    if (!cockpitWindow.isDestroyed()) cockpitWindow.destroy();
    throw new Error(`Não foi possível abrir o Cockpit do Rotom: ${error instanceof Error ? error.message : String(error)}`);
  }
});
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
ipcMain.handle("account:set-audio-muted", async (_event, groupId: unknown, accountId: unknown, muted: unknown) => {
  if (typeof groupId !== "string" || typeof accountId !== "string" || typeof muted !== "boolean") {
    throw new Error("Selecione uma conta e um estado de áudio válido.");
  }
  const { group } = findGameAccount(accountId);
  if (group.id !== groupId) throw new Error("A conta não pertence a este jogo.");
  const mutedAccountIds = new Set(preferences.snapshot().mutedAccountIds);
  if (muted) mutedAccountIds.add(accountId);
  else mutedAccountIds.delete(accountId);
  await preferences.update({ mutedAccountIds: [...mutedAccountIds] });
  gameSessions.setAccountAudioMuted(accountId, muted);
  return muted;
});
ipcMain.handle("account:set-pokeidle-hunt-mode", async (_event, groupId: unknown, accountId: unknown, mode: unknown) => {
  if (typeof groupId !== "string" || typeof accountId !== "string" || !isPokeIdleAutoHuntMode(mode)) {
    throw new Error("Selecione uma conta PokéIdle e um critério de troca de Hunt válido.");
  }
  const { group } = findGameAccount(accountId);
  if (group.id !== groupId || getGameIntegration(group.url)?.id !== "pokeidle") {
    throw new Error("A troca automática de Hunt só está disponível em contas PokéIdle.");
  }
  const match = huntAccounts(library.snapshot()).find((item) => item.account.id === accountId);
  if (!match) throw new Error("O nome de sincronização desta conta está duplicado.");
  const control = host === "ubuntu" ? ubuntuHostControl : windowsHostControl;
  if (!control) throw new Error("O controle compartilhado de Hunt está indisponível.");
  if (!control.snapshot().pokeIdleHuntModes?.[match.key]) await control.synchronize();
  const status = await control.setPokeIdleAutoHuntMode(match.key, mode);
  applySharedHuntModes(status.pokeIdleHuntModes ?? {});
  await library.setPokeIdleAutoHuntMode(groupId, accountId, mode);
  return mode;
});
ipcMain.handle("account:set-hunt-sync-name", async (_event, groupId: string, accountId: string, name: string) => {
  const account = await library.setHuntSyncName(groupId, accountId, name);
  const control = host === "ubuntu" ? ubuntuHostControl : windowsHostControl;
  await control?.synchronize();
  return account;
});
ipcMain.handle("account:delete", async (_event, groupId: string, accountId: string) => {
  const { group } = findGameAccount(accountId);
  await runtime.stopSession(accountId);
  runtime.unregisterSession(accountId);
  await library.deleteAccount(groupId, accountId);
  gameSessions.setAccountAudioMuted(accountId, false);
  await preferences.update({ mutedAccountIds: preferences.snapshot().mutedAccountIds.filter((id) => id !== accountId) });
  if (group.id === groupId && getGameIntegration(group.url)?.id === "grand-line-idleverse") {
    await grandLineSessionVault?.forgetToken(accountId);
  }
});
ipcMain.handle("account:start", (_event, groupId: string, accountId: string) => {
  const { group, account } = findGameAccount(accountId);
  if (group.id !== groupId) throw new Error("Account does not belong to this game group.");
  if (currentHostControlStatus().gamePower?.[gameControlKey(group)]?.enabled === false) throw new Error("Ligue este jogo antes de abrir uma conta.");
  if (gameSessions.status(accountId) !== "running" && !canStartGameSessions(gameControlKey(group))) {
    const status = currentHostControlStatus();
    throw new Error(status.connected
      ? `Este jogo está atribuído ao ${hostLabel(status.gameHosts?.[gameControlKey(group)] ?? status.activeHost ?? "ubuntu")}; ele não será aberto neste computador.`
      : "Sem conexão com o controle privado do Ubuntu; as contas não serão abertas.");
  }
  if (gameSessions.status(accountId) === "running") gameSessions.start(group.id, account, group.url);
  const check = checkedAccounts.get(accountId);
  if (check) check.opened = false;
  return runtime.startSession(accountId);
});

async function setLaunchAtSystemStartup(enabled: boolean): Promise<void> {
  if (host === "windows") {
    app.setLoginItemSettings({
      openAtLogin: enabled,
      path: process.execPath,
      args: enabled ? (app.isPackaged ? ["--background"] : [app.getAppPath(), "--background"]) : [],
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
  if (host === "ubuntu" && process.env.IDLE_FRANCIS_PANEL_ORIGIN) {
    try {
      mobilePush = await MobilePushService.open(
        join(userData, "mobile-notifications"),
        process.env.IDLE_FRANCIS_PANEL_ORIGIN,
      );
    } catch (error) {
      console.warn("Notificações móveis indisponíveis:", error instanceof Error ? error.message : String(error));
    }
  }
  preferences = new AppPreferencesStore(join(userData, "settings.json"), process.platform, host === "windows" && app.isPackaged);
  const appPreferences = await preferences.load();
  if (host === "windows" && app.isPackaged) await setLaunchAtSystemStartup(appPreferences.launchAtSystemStartup);
  library = new GameLibrary(join(userData, "games.json"));
  await library.load();
  gameExtensions = new GameExtensionManager(join(userData, "extensions"));
  void gameExtensions.preloadGroups(library.snapshot());
  if (host === "ubuntu" || host === "windows") {
    const grandLineAccountIds = library.snapshot()
      .filter((group) => getGameIntegration(group.url)?.id === "grand-line-idleverse")
      .flatMap((group) => group.accounts.map((account) => account.id));
    const vault = new GrandLineSessionVault(join(userData, "secure-sessions", "grand-line"), safeStorage, process.platform);
    let secureStorageReady = process.platform === "win32";
    if (process.platform === "linux") {
      try {
        const { stdout } = await execFileAsync("busctl", ["--user", "list", "--no-pager"]);
        secureStorageReady = stdout.split(/\r?\n/).some((line) => line.trimStart().startsWith("org.freedesktop.secrets "));
      } catch {
        // Manual login remains available if the user's Secret Service is not running.
      }
    }
    if (secureStorageReady && await vault.initialize(grandLineAccountIds)) {
      grandLineSessionVault = vault;
      console.info("Grand Line secure session restoration is available.");
    } else console.warn("Grand Line session restoration is unavailable because secure storage is not ready.");
  }
  createWindowsTray();
  mainWindow = createWindow();
  gameSessions = new GameSessionManager(
    createGameViewFactory(mainWindow, gameViewBounds, grandLineSessionVault, gameExtensions,
      (groupId) => library.snapshot().find((group) => group.id === groupId), host === "ubuntu"),
    (accountId) => runtime?.markStoppedExternally(accountId),
  );
  for (const accountId of appPreferences.mutedAccountIds) gameSessions.setAccountAudioMuted(accountId, true);
  bindGameViewLifetime(mainWindow, gameSessions);
  gameSessions.setGlobalEconomy(backgroundLaunch || appPreferences.globalEconomy);
  gameSessions.setBackgrounded(backgroundLaunch || (host === "windows" && (!mainWindow.isVisible() || mainWindow.isMinimized())));
  if (host === "windows") gameSessions.setWindowFocused(mainWindow.isFocused());
  runtime = new RuntimeCoordinator(host, {
    async start(session) {
      const { group, account } = findGameAccount(session.id);
      if (currentHostControlStatus().gamePower?.[gameControlKey(group)]?.enabled === false) throw new Error("Este jogo está desligado.");
      gameSessions.start(group.id, account, group.url);
      try {
        await gameSessions.waitUntilLoaded(account.id);
      } catch (error) {
        await gameSessions.stop(account.id);
        throw error;
      }
    },
    async stop(session) {
      finishAccountCheck(session.id);
      await gameSessions.stop(session.id);
    },
  });
  for (const group of library.snapshot()) {
    for (const account of group.accounts) {
      runtime.registerSession(definitionFor(group.name, account.name, account.id));
    }
  }
  if (host === "ubuntu" && mobilePush) {
    mobileGameNotificationMonitor = new MobileGameNotificationMonitor((message) => mobilePush!.send(message));
    const refreshMobileNotifications = () => {
      mobileGameNotificationMonitor?.update(mobileNotificationAccounts());
      mobileGameNotificationMonitor?.retryPendingNotifications();
    };
    mobileNotificationTimer = setInterval(refreshMobileNotifications, 5_000);
    mobileNotificationTimer.unref?.();
    refreshMobileNotifications();
  }
  const hostActions = gameHostActions();
  if (host === "ubuntu") {
    ubuntuHostControl = new UbuntuHostControlCoordinator(
      new HostControlFileStore(join(userData, "host-control.json")),
      hostActions,
      Date.now,
      () => library.snapshot().map(gameControlKey),
      applySharedHuntModes,
      localHuntAccounts,
      applyPokeIdlePassSchedule,
      applyGrandLineDailyRewardSchedule,
    );
  } else {
    windowsHostControl = new WindowsHostControlAgent(new HttpHostControlClient(), hostActions, appPreferences.restoreGameSessions,
      2_000, Date.now, () => library.snapshot().map(gameControlKey),
      applySharedHuntModes, localHuntAccounts, applyPokeIdlePassSchedule, applyGrandLineDailyRewardSchedule);
  }
  await mainWindow.loadFile(join(app.getAppPath(), "src", "renderer", "index.html"));
  if (showWindowWhenReady) {
    showWindowWhenReady = false;
    showMainWindow();
  }
  if (host === "ubuntu") {
    if (!process.env.IDLE_FRANCIS_PANEL_ORIGIN) throw new Error("IDLE_FRANCIS_PANEL_ORIGIN é obrigatório no Ubuntu.");
    await ubuntuHostControl!.initialize(appPreferences.restoreGameSessions);
    const assets = new Map<string, { contentType: string; body: string | Uint8Array }>();
    for (const [path, file, contentType] of [["/", "index.html", "text/html; charset=utf-8"], ["/panel.js", "panel.js", "text/javascript; charset=utf-8"], ["/panel.css", "panel.css", "text/css; charset=utf-8"], ["/manifest.webmanifest", "manifest.webmanifest", "application/manifest+json; charset=utf-8"]]) {
      assets.set(path!, { contentType: contentType!, body: await readFile(join(app.getAppPath(), "src", "panel", file!), "utf8") });
    }
    assets.set("/service-worker.js", {
      contentType: "text/javascript; charset=utf-8",
      body: await readFile(join(app.getAppPath(), "src", "panel", "service-worker.js"), "utf8"),
    });
    for (const file of ["inter-latin.woff2", "silkscreen-regular-latin.woff2"]) {
      assets.set(`/fonts/${file}`, { contentType: "font/woff2", body: await readFile(join(app.getAppPath(), "src", "renderer", "fonts", file)) });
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
      hostControl: ubuntuHostControl!,
      librarySync: {
        snapshot: () => library.snapshot(),
        async apply(revision, next) {
          const expected = library.snapshot();
          if (libraryRevision(expected) !== revision) throw new Error("A biblioteca mudou durante a sincronização.");
          await applySharedLibrary(expected, next);
          return library.snapshot();
        },
      },
      snapshot: mobilePanelSnapshot,
      ...(mobilePush ? { pushNotifications: mobilePush } : {}),
      onPushSubscriptionAdded: () => mobileGameNotificationMonitor?.subscriptionAdded(),
      onViewingChanged(viewing) {
        if (!mainWindow || mainWindow.isDestroyed()) return;
        gameSessions.setBackgrounded(!viewing);
        if (viewing) {
          mainWindow.setBounds({ x: 0, y: 0, width: 1440, height: 900 });
          mainWindow.show();
        } else mainWindow.hide();
      },
    });
  } else {
    void windowsHostControl!.start();
    remoteLibrarySync = new RemoteLibrarySync(join(userData, "library-sync-state.json"),
      () => library.snapshot(), applySharedLibrary);
    remoteLibrarySync.start();
  }
  applyPokeIdlePassSchedule(currentHostControlStatus().pokeIdlePassSchedule ?? DEFAULT_POKEIDLE_PASS_SCHEDULE);
  schedulePokeIdlePassAutomation();
  applyGrandLineDailyRewardSchedule(currentHostControlStatus().grandLineDailyRewardSchedule ?? DEFAULT_GRAND_LINE_DAILY_REWARD_SCHEDULE);
  scheduleGrandLineDailyReward();
  dailyGameCheck = new DailyGameCheck(
    join(userData, "daily-game-check.txt"),
    () => {
      const status = currentHostControlStatus();
      return status.connected && status.phase === "active" && status.pokeIdleHuntModes !== undefined;
    },
    runDailyGameCheck,
  );
  void dailyGameCheck.start().catch((error) => console.error("Falha ao iniciar a verificação diária:", error));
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
  dailyGameCheck?.stop();
  for (const check of checkedAccounts.values()) if (check.timer) clearTimeout(check.timer);
  checkedAccounts.clear();
  if (pokeIdlePassTimer) clearTimeout(pokeIdlePassTimer);
  pokeIdlePassTimer = undefined;
  if (mobileNotificationTimer) clearInterval(mobileNotificationTimer);
  mobileNotificationTimer = undefined;
  tray?.destroy();
  tray = undefined;
  gameSessions?.dispose();
  ubuntuHostControl?.stop();
  windowsHostControl?.stop();
  remoteLibrarySync?.stop();
  void ubuntuPanel?.close().catch(() => {});
});

app.on("window-all-closed", () => {
  if (host === "windows") return;
  if (process.platform !== "darwin") {
    app.quit();
  }
});
