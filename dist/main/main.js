"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
const node_child_process_1 = require("node:child_process");
const promises_1 = require("node:fs/promises");
const node_path_1 = require("node:path");
const node_util_1 = require("node:util");
const host_kind_js_1 = require("./host-kind.js");
const game_view_factory_js_1 = require("./games/game-view-factory.js");
const game_control_key_js_1 = require("./games/game-control-key.js");
const grand_line_session_vault_js_1 = require("./games/grand-line-session-vault.js");
const game_library_js_1 = require("./games/game-library.js");
const pokeidle_hunt_sync_js_1 = require("./games/pokeidle-hunt-sync.js");
const game_extension_manager_js_1 = require("./games/game-extension-manager.js");
const extension_catalog_js_1 = require("./games/extension-catalog.js");
const game_session_manager_js_1 = require("./games/game-session-manager.js");
const integrations_js_1 = require("./games/integrations.js");
const app_preferences_js_1 = require("./runtime/app-preferences.js");
const runtime_coordinator_js_1 = require("./runtime/runtime-coordinator.js");
const host_control_js_1 = require("./runtime/host-control.js");
const remote_host_control_js_1 = require("./runtime/remote-host-control.js");
const startup_manager_js_1 = require("./runtime/startup-manager.js");
const windows_background_js_1 = require("./runtime/windows-background.js");
const restore_game_sessions_js_1 = require("./runtime/restore-game-sessions.js");
const ubuntu_panel_js_1 = require("./remote/ubuntu-panel.js");
const mobile_push_js_1 = require("./remote/mobile-push.js");
const mobile_game_notifications_js_1 = require("./remote/mobile-game-notifications.js");
const idleterino_adapter_js_1 = require("./channels/idleterino-adapter.js");
const process_memory_js_1 = require("./process-memory.js");
const pokeidle_pass_schedule_js_1 = require("./games/pokeidle-pass-schedule.js");
const daily_game_check_js_1 = require("./runtime/daily-game-check.js");
const host = (0, host_kind_js_1.identifyHost)();
let runtime;
let library;
let gameExtensions;
let gameSessions;
let preferences;
let mainWindow;
let tray;
let reportedGameBounds;
let ubuntuPanel;
let mobilePush;
let mobileGameNotificationMonitor;
let mobileNotificationTimer;
let grandLineSessionVault;
let channels;
let ubuntuHostControl;
let windowsHostControl;
const rotomCockpitWindows = new Map();
let isQuitting = false;
let showWindowWhenReady = false;
let pokeIdlePassTimer;
let dailyGameCheck;
const checkedAccounts = new Map();
const backgroundLaunch = process.env.IDLE_FRANCIS_BACKGROUND === "1" || process.argv.includes("--background");
const execFileAsync = (0, node_util_1.promisify)(node_child_process_1.execFile);
const originalUserAgent = electron_1.app.userAgentFallback;
electron_1.app.userAgentFallback = originalUserAgent.replace(/ (Electron|idle-francis|IdleFrancis)\/\S+/g, "");
electron_1.app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required");
electron_1.app.commandLine.appendSwitch("disable-background-media-suspend");
if (process.platform === "linux")
    electron_1.app.commandLine.appendSwitch("password-store", "gnome-libsecret");
electron_1.app.setName("Idle Francis");
if (process.env.IDLE_FRANCIS_DATA_DIR)
    electron_1.app.setPath("userData", (0, node_path_1.resolve)(process.env.IDLE_FRANCIS_DATA_DIR));
const ownsSingleInstance = electron_1.app.requestSingleInstanceLock();
if (!ownsSingleInstance)
    electron_1.app.quit();
function definitionFor(groupName, accountName, accountId) {
    return { id: accountId, kind: "game", label: `${groupName} · ${accountName}` };
}
function findGameAccount(accountId) {
    for (const group of library.snapshot()) {
        const account = group.accounts.find((candidate) => candidate.id === accountId);
        if (account)
            return { group, account };
    }
    throw new Error(`Game account ${accountId} not found`);
}
function currentHostControlStatus() {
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
function canStartGameSessions(gameKey) {
    return host === "ubuntu"
        ? ubuntuHostControl?.canStartSessions(host, gameKey) === true
        : windowsHostControl?.canStartSessions(gameKey) === true;
}
function localHuntAccounts() {
    return (0, pokeidle_hunt_sync_js_1.huntAccounts)(library.snapshot()).map(({ key, mode }) => ({ key, mode }));
}
function applySharedHuntModes(modes) {
    const byAccount = new Map();
    for (const group of library.snapshot()) {
        if ((0, integrations_js_1.getGameIntegration)(group.url)?.id !== "pokeidle")
            continue;
        for (const account of group.accounts)
            byAccount.set(account.id, account.autoHuntMode ?? "xp");
    }
    for (const { account, key, mode } of (0, pokeidle_hunt_sync_js_1.huntAccounts)(library.snapshot())) {
        byAccount.set(account.id, modes[key] ?? mode);
    }
    gameSessions.setPokeIdleAutoHuntModes(byAccount);
}
function mobilePanelSnapshot() {
    const hostControl = currentHostControlStatus();
    const metrics = electron_1.app.getAppMetrics();
    const bindings = gameSessions.processBindings();
    const bindingByAccount = new Map(bindings.map((binding) => [binding.accountId, binding]));
    const metricPids = new Set(metrics.map((metric) => metric.pid));
    const memoryForBindings = (groupBindings) => {
        if (groupBindings.length === 0)
            return 0;
        if (groupBindings.some((binding) => binding.processId === null || !metricPids.has(binding.processId)))
            return null;
        return (0, process_memory_js_1.sumWorkingSetMiB)(metrics, groupBindings.map((binding) => binding.processId));
    };
    const sessions = runtime.snapshot().sessions.map((session) => {
        const processId = bindingByAccount.get(session.id)?.processId;
        const hasMetric = processId !== undefined && processId !== null && metricPids.has(processId);
        return {
            accountId: session.id,
            status: session.status,
            memoryMiB: session.status === "stopped" ? 0 : hasMetric ? (0, process_memory_js_1.sumWorkingSetMiB)(metrics, [processId]) : null,
            pokeIdleSummary: gameSessions.pokeIdleSummary(session.id),
            grandLineSummary: gameSessions.grandLineSummary(session.id),
            valorIdleSummary: gameSessions.valorIdleSummary(session.id),
            valorIdleStatus: gameSessions.valorIdleStatus(session.id),
        };
    });
    const groups = library.snapshot().map((group) => {
        const controlKey = (0, game_control_key_js_1.gameControlKey)(group);
        const groupBindings = bindings.filter((binding) => binding.groupId === group.id);
        return {
            id: group.id,
            name: group.name,
            controlKey,
            executionHost: hostControl.gameHosts?.[controlKey] ?? hostControl.activeHost,
            integrationId: (0, integrations_js_1.getGameIntegration)(group.url)?.id ?? null,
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
function mobileNotificationAccounts() {
    const sessionById = new Map(runtime.snapshot().sessions.map((item) => [item.id, item]));
    return library.snapshot().flatMap((group) => {
        const integrationId = (0, integrations_js_1.getGameIntegration)(group.url)?.id;
        if (integrationId !== "pokeidle" && integrationId !== "grand-line-idleverse")
            return [];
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
function schedulePokeIdlePassAutomation() {
    if (isQuitting)
        return;
    if (pokeIdlePassTimer)
        clearTimeout(pokeIdlePassTimer);
    const now = new Date();
    const next = (0, pokeidle_pass_schedule_js_1.nextPokeIdlePassRun)(now);
    pokeIdlePassTimer = setTimeout(() => {
        pokeIdlePassTimer = undefined;
        void runPokeIdlePassAutomation().catch((error) => {
            console.error("Falha na automação diária do Passe grátis do PokéIdle:", error);
        }).finally(schedulePokeIdlePassAutomation);
    }, next.getTime() - Date.now());
    pokeIdlePassTimer.unref?.();
}
async function runPokeIdlePassAutomation() {
    const accounts = library.snapshot()
        .filter((group) => (0, integrations_js_1.getGameIntegration)(group.url)?.id === "pokeidle")
        .filter((group) => canStartGameSessions((0, game_control_key_js_1.gameControlKey)(group)))
        .flatMap((group) => group.accounts.map((account) => ({ group: group.name, ...account })));
    if (accounts.length === 0)
        return;
    for (const account of accounts) {
        let result;
        try {
            result = await gameSessions.claimPokeIdlePass(account.id);
        }
        catch (error) {
            result = `failed: ${error instanceof Error ? error.message : String(error)}`;
        }
        console.info(`Passe diário PokéIdle · ${account.group} · ${account.name}: ${result}`);
        await new Promise((resolve) => setTimeout(resolve, 500));
    }
}
function finishAccountCheck(accountId) {
    const check = checkedAccounts.get(accountId);
    if (!check)
        return;
    if (check.timer)
        clearTimeout(check.timer);
    checkedAccounts.delete(accountId);
    gameSessions.setHuntCheckActive(accountId, false);
}
async function runDailyGameCheck() {
    const accounts = library.snapshot()
        .filter((group) => canStartGameSessions((0, game_control_key_js_1.gameControlKey)(group)))
        .flatMap((group) => group.accounts.map((account) => ({ group, account })));
    await Promise.all(accounts.map(async ({ group, account }) => {
        if (checkedAccounts.has(account.id) || !canStartGameSessions((0, game_control_key_js_1.gameControlKey)(group)))
            return;
        const status = runtime.snapshot().sessions.find((session) => session.id === account.id)?.status;
        const check = { opened: status !== "running" && status !== "starting", timer: undefined };
        checkedAccounts.set(account.id, check);
        gameSessions.setHuntCheckActive(account.id, true);
        try {
            if (check.opened)
                await runtime.startSession(account.id);
            if (checkedAccounts.get(account.id) !== check)
                return;
            check.timer = setTimeout(() => {
                if (checkedAccounts.get(account.id) !== check)
                    return;
                const close = check.opened;
                finishAccountCheck(account.id);
                if (close)
                    void runtime.stopSession(account.id).catch(console.error);
            }, 5 * 60_000);
            check.timer.unref?.();
        }
        catch (error) {
            console.error(`Falha na verificação diária de ${group.name} · ${account.name}:`, error);
            if (checkedAccounts.get(account.id) !== check)
                return;
            finishAccountCheck(account.id);
            if (check.opened)
                await runtime.stopSession(account.id).catch(console.error);
        }
    }));
}
function gameHostActions() {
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
            await (0, restore_game_sessions_js_1.restoreGameSessions)(true, library.snapshot().filter((group) => currentHostControlStatus().gamePower?.[(0, game_control_key_js_1.gameControlKey)(group)]?.enabled !== false), (id) => runtime.startSession(id));
        },
        async stopGameGroupSessions(controlKey) {
            const groups = library.snapshot().filter((group) => (0, game_control_key_js_1.gameControlKey)(group) === controlKey);
            if (groups.length === 0)
                throw new Error("Este jogo não está cadastrado neste computador.");
            const accountIds = groups.flatMap((group) => group.accounts.map((account) => account.id));
            for (const id of accountIds)
                finishAccountCheck(id);
            const results = await Promise.allSettled(accountIds.map((id) => runtime.stopSession(id)));
            const failed = results.flatMap((result, index) => result.status === "rejected" ? [accountIds[index]] : []);
            const stillActive = accountIds.filter((id) => runtime.snapshot().sessions.find((session) => session.id === id)?.status !== "stopped");
            if (failed.length > 0 || stillActive.length > 0) {
                throw new Error(`Não foi possível confirmar a parada de ${new Set([...failed, ...stillActive]).size} conta(s) deste jogo.`);
            }
        },
        async startGameGroupSessions(controlKey) {
            if (currentHostControlStatus().gamePower?.[controlKey]?.enabled === false)
                return;
            const groups = library.snapshot().filter((group) => (0, game_control_key_js_1.gameControlKey)(group) === controlKey);
            if (groups.length === 0)
                throw new Error("Este jogo não está cadastrado neste computador.");
            const accountIds = groups.flatMap((group) => group.accounts.map((account) => account.id));
            const results = await Promise.allSettled(accountIds.map((id) => runtime.startSession(id)));
            const failed = results.flatMap((result, index) => result.status === "rejected" ? [accountIds[index]] : []);
            if (failed.length > 0)
                throw new Error(`Não foi possível abrir ${failed.length} conta(s) deste jogo.`);
        },
        async startAssignedGameSessions(targetHost) {
            const status = currentHostControlStatus();
            const assigned = library.snapshot().filter((group) => {
                const key = (0, game_control_key_js_1.gameControlKey)(group);
                return (status.gameHosts?.[key] ?? status.activeHost) === targetHost && status.gamePower?.[key]?.enabled !== false;
            });
            await (0, restore_game_sessions_js_1.restoreGameSessions)(true, assigned, (id) => runtime.startSession(id));
        },
    };
}
async function reloadUbuntuAccounts() {
    if (host !== "ubuntu" || !ubuntuHostControl)
        throw new Error("O painel não está conectado à instalação Ubuntu.");
    const control = ubuntuHostControl.snapshot();
    if (!control.connected || !control.activeHost)
        throw new Error("O computador ativo ainda não foi confirmado.");
    const allGamesOnUbuntu = control.allGamesOnHost?.ubuntu ?? control.activeHost === "ubuntu";
    if (control.phase !== "active" || !allGamesOnUbuntu) {
        const hostControl = await ubuntuHostControl.requestSwitch("ubuntu");
        return { mode: "switching", hostControl, started: 0, reloaded: 0, failed: [] };
    }
    if (!ubuntuHostControl.canStartSessions("ubuntu"))
        throw new Error("O Ubuntu ainda não pode iniciar contas.");
    const runningIds = new Set(runtime.snapshot().sessions
        .filter((session) => session.kind === "game" && session.status === "running")
        .map((session) => session.id));
    let started = 0;
    let reloaded = 0;
    const failed = [];
    for (const group of library.snapshot()) {
        if (control.gamePower?.[(0, game_control_key_js_1.gameControlKey)(group)]?.enabled === false)
            continue;
        for (const account of group.accounts) {
            if (runningIds.has(account.id)) {
                try {
                    if (!gameSessions.reload(account.id))
                        throw new Error("A página não está disponível para recarga.");
                    reloaded++;
                }
                catch {
                    failed.push(`${group.name} · ${account.name}`);
                }
                continue;
            }
            try {
                const session = await runtime.startSession(account.id);
                if (session.status === "running")
                    started++;
                else
                    failed.push(`${group.name} · ${account.name}`);
            }
            catch {
                failed.push(`${group.name} · ${account.name}`);
            }
        }
    }
    return { mode: "complete", hostControl: ubuntuHostControl.snapshot(), started, reloaded, failed };
}
async function restartRunningGroupSessions(groupId) {
    const group = library.snapshot().find((candidate) => candidate.id === groupId);
    if (!group)
        throw new Error("O grupo de jogo não foi encontrado.");
    const runningIds = new Set(runtime.snapshot().sessions
        .filter((session) => session.kind === "game" && session.status === "running")
        .map((session) => session.id));
    const runningAccounts = group.accounts.filter((account) => runningIds.has(account.id));
    const errors = [];
    for (const account of runningAccounts) {
        try {
            await runtime.stopSession(account.id);
        }
        catch (error) {
            errors.push(`${account.name}: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    for (const account of runningAccounts) {
        if (runtime.snapshot().sessions.find((session) => session.id === account.id)?.status !== "stopped")
            continue;
        try {
            await runtime.startSession(account.id);
        }
        catch (error) {
            errors.push(`${account.name}: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    if (errors.length > 0) {
        throw new Error(`As extensões foram salvas, mas algumas contas não reiniciaram: ${errors.join("; ")}`);
    }
}
const GAME_VIEW_X = 286;
const GAME_VIEW_Y = 381;
function gameViewBounds(window) {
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
function showMainWindow() {
    if (!mainWindow || mainWindow.isDestroyed()) {
        showWindowWhenReady = true;
        return;
    }
    gameSessions?.setBackgrounded(false);
    if (mainWindow.isMinimized())
        mainWindow.restore();
    else
        mainWindow.show();
    mainWindow.focus();
}
function createWindowsTray() {
    if (host !== "windows")
        return;
    const icon = electron_1.nativeImage.createFromPath((0, node_path_1.join)(electron_1.app.getAppPath(), "src", "assets", "idle-francis-tray.png"));
    tray = new electron_1.Tray(icon);
    tray.setToolTip("Idle Francis — sessões de jogo em segundo plano");
    tray.setContextMenu(electron_1.Menu.buildFromTemplate([
        { label: "Abrir Idle Francis", click: showMainWindow },
        { type: "separator" },
        { label: "Sair", click: () => electron_1.app.quit() },
    ]));
    tray.on("click", showMainWindow);
    tray.on("double-click", showMainWindow);
}
function createWindow() {
    const window = new electron_1.BrowserWindow({
        width: 1040,
        height: 720,
        minWidth: 760,
        minHeight: 560,
        autoHideMenuBar: true,
        show: !backgroundLaunch,
        backgroundColor: "#101319",
        webPreferences: {
            preload: (0, node_path_1.join)(__dirname, "preload.js"),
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
        (0, windows_background_js_1.bindWindowsBackgroundBehavior)({
            minimize: (listener) => window.on("minimize", listener),
            restore: (listener) => window.on("restore", listener),
            close: (listener) => window.on("close", listener),
            hide: () => window.hide(),
        }, (backgrounded) => gameSessions?.setBackgrounded(backgrounded), () => isQuitting);
    }
    window.once("closed", () => {
        if (mainWindow === window)
            mainWindow = undefined;
    });
    return window;
}
electron_1.ipcMain.handle("runtime:snapshot", () => ({
    ...runtime.snapshot(),
    hostLabel: (0, host_kind_js_1.hostLabel)(host),
    runtimeStatus: "ready",
    hostControl: currentHostControlStatus(),
}));
electron_1.ipcMain.handle("host-control:snapshot", () => currentHostControlStatus());
electron_1.ipcMain.handle("host-control:switch", async (_event, target) => {
    if (!(0, host_control_js_1.isHostKind)(target))
        throw new Error("Selecione Windows ou Ubuntu.");
    if (host === "ubuntu") {
        if (!ubuntuHostControl)
            throw new Error("O controle do computador ativo ainda não está pronto.");
        return ubuntuHostControl.requestSwitch(target);
    }
    if (!windowsHostControl)
        throw new Error("O controle do computador ativo ainda não está pronto.");
    return windowsHostControl.requestSwitch(target);
});
electron_1.ipcMain.handle("host-control:game-power", async (_event, groupId, enabled) => {
    if (typeof groupId !== "string" || typeof enabled !== "boolean")
        throw new Error("Jogo ou estado inválido.");
    const group = library.snapshot().find((item) => item.id === groupId);
    if (!group)
        throw new Error("O jogo não está cadastrado nesta instalação.");
    const control = host === "ubuntu" ? ubuntuHostControl : windowsHostControl;
    if (!control)
        throw new Error("O controle dos computadores ainda não está pronto.");
    return control.setGamePower((0, game_control_key_js_1.gameControlKey)(group), enabled);
});
electron_1.ipcMain.handle("host-control:game-switch", async (_event, groupId, target) => {
    if (typeof groupId !== "string" || !(0, host_control_js_1.isHostKind)(target))
        throw new Error("Selecione um jogo e Windows ou Ubuntu.");
    const group = library.snapshot().find((candidate) => candidate.id === groupId);
    if (!group)
        throw new Error("O jogo não está cadastrado nesta instalação.");
    const controlKey = (0, game_control_key_js_1.gameControlKey)(group);
    if (host === "ubuntu") {
        if (!ubuntuHostControl)
            throw new Error("O controle dos computadores ainda não está pronto.");
        return ubuntuHostControl.requestGameSwitch(controlKey, target);
    }
    if (!windowsHostControl)
        throw new Error("O controle dos computadores ainda não está pronto.");
    return windowsHostControl.requestGameSwitch(controlKey, target);
});
electron_1.ipcMain.on(grand_line_session_vault_js_1.GRAND_LINE_TOKEN_CHANNEL, (event, accountId) => {
    event.returnValue = typeof accountId === "string"
        ? grandLineSessionVault?.tokenForDocument(event.sender.id, accountId, event.sender.getURL()) ?? null
        : null;
});
electron_1.ipcMain.on("pokeidle:summary", (event, accountId, summary) => {
    if (typeof accountId !== "string" || (0, integrations_js_1.getGameIntegration)(event.sender.getURL())?.id !== "pokeidle")
        return;
    gameSessions?.reportPokeIdleSummary(accountId, event.sender.id, summary);
});
electron_1.ipcMain.on("grandline:summary", (event, accountId, summary) => {
    if (typeof accountId !== "string" || (0, integrations_js_1.getGameIntegration)(event.sender.getURL())?.id !== "grand-line-idleverse")
        return;
    gameSessions?.reportGrandLineSummary(accountId, event.sender.id, summary);
});
electron_1.ipcMain.on("valoridle:summary", (event, accountId, summary) => {
    if (typeof accountId !== "string" || (0, integrations_js_1.getGameIntegration)(event.sender.getURL())?.id !== "valor-idle")
        return;
    gameSessions?.reportValorIdleSummary(accountId, event.sender.id, summary);
});
electron_1.ipcMain.on("valoridle:status", (event, accountId, status) => {
    if (typeof accountId !== "string" || (0, integrations_js_1.getGameIntegration)(event.sender.getURL())?.id !== "valor-idle")
        return;
    gameSessions?.reportValorIdleStatus(accountId, event.sender.id, status);
});
electron_1.ipcMain.handle("library:snapshot", () => {
    const metrics = electron_1.app.getAppMetrics();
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
            memoryMiB: session.status === "stopped" ? 0 : hasMetric ? (0, process_memory_js_1.sumWorkingSetMiB)(metrics, [processId]) : null,
            pokeIdleSummary: gameSessions.pokeIdleSummary(session.id),
            grandLineSummary: gameSessions.grandLineSummary(session.id),
            valorIdleSummary: gameSessions.valorIdleSummary(session.id),
            valorIdleStatus: gameSessions.valorIdleStatus(session.id),
        };
    });
    const hostControl = currentHostControlStatus();
    const groups = library.snapshot().map((group) => {
        const running = bindings.filter((binding) => binding.groupId === group.id);
        const processIds = running.map((binding) => binding.processId);
        const allMetricsAvailable = processIds.every((processId) => processId !== null && metricPids.has(processId));
        return {
            ...group,
            controlKey: (0, game_control_key_js_1.gameControlKey)(group),
            executionHost: hostControl.gameHosts?.[(0, game_control_key_js_1.gameControlKey)(group)] ?? hostControl.activeHost,
            integration: (0, integrations_js_1.getGameIntegration)(group.url) ?? null,
            memoryMiB: allMetricsAvailable ? (0, process_memory_js_1.sumWorkingSetMiB)(metrics, processIds) : null,
        };
    });
    return {
        groups,
        sessions,
        globalEconomy: gameSessions.globalEconomyEnabled(),
        selectedAccountId: gameSessions.selectedAccountId(),
    };
});
electron_1.ipcMain.handle("extensions:snapshot", () => gameExtensions.snapshot());
electron_1.ipcMain.handle("extensions:set-group", async (_event, groupId, extensionIds) => {
    if (typeof groupId !== "string" || !Array.isArray(extensionIds)
        || extensionIds.some((extensionId) => typeof extensionId !== "string" || !gameExtensions.isKnownExtensionId(extensionId))) {
        throw new Error("Selecione extensões instaladas e um grupo de jogo válido.");
    }
    await library.setGroupExtensions(groupId, extensionIds);
    await restartRunningGroupSessions(groupId);
    return gameExtensions.snapshot();
});
electron_1.ipcMain.handle("extensions:import", async (_event, groupId, sourceKind) => {
    if (typeof groupId !== "string" || (sourceKind !== "folder" && sourceKind !== "file")) {
        throw new Error("Selecione o grupo e a origem da extensão.");
    }
    const group = library.snapshot().find((candidate) => candidate.id === groupId);
    if (!group)
        throw new Error("O grupo de jogo não foi encontrado.");
    if (!mainWindow || mainWindow.isDestroyed())
        throw new Error("A janela do aplicativo está indisponível.");
    const selection = await electron_1.dialog.showOpenDialog(mainWindow, sourceKind === "folder"
        ? { title: "Selecionar pasta da extensão", properties: ["openDirectory"] }
        : { title: "Selecionar extensão", properties: ["openFile"], filters: [{ name: "Extensão Chrome", extensions: ["crx", "zip"] }] });
    if (selection.canceled || selection.filePaths.length === 0)
        return gameExtensions.snapshot();
    const imported = await gameExtensions.importLocalExtension(selection.filePaths[0], sourceKind);
    await library.setGroupExtensions(groupId, [...(group.extensionIds ?? []), imported.id]);
    await restartRunningGroupSessions(groupId);
    return gameExtensions.snapshot();
});
electron_1.ipcMain.handle("extensions:open-store", async (_event, extensionId) => {
    const extension = extension_catalog_js_1.POKEIDLE_EXTENSIONS.find((candidate) => candidate.id === extensionId);
    if (!extension)
        throw new Error("A extensão selecionada não tem uma página da Chrome Web Store cadastrada.");
    await electron_1.shell.openExternal(extension.storeUrl);
});
electron_1.ipcMain.handle("extensions:open-rotom-cockpit", async (_event, groupId) => {
    if (typeof groupId !== "string")
        throw new Error("Selecione um grupo PokéIdle para abrir o Rotom Sniper.");
    const accountId = gameSessions.selectedAccountId();
    if (!accountId)
        throw new Error("Abra e selecione uma conta PokéIdle para abrir o Rotom Sniper.");
    const { group } = findGameAccount(accountId);
    if (group.id !== groupId || (0, integrations_js_1.getGameIntegration)(group.url)?.id !== "pokeidle"
        || !group.extensionIds?.includes(extension_catalog_js_1.ROTOM_SNIPER_EXTENSION_ID)) {
        throw new Error("Ative o Rotom Sniper nas extensões deste grupo PokéIdle.");
    }
    if (gameSessions.status(accountId) !== "running") {
        throw new Error("Abra a sessão desta conta PokéIdle antes de abrir o Cockpit do Rotom.");
    }
    const accountSession = electron_1.session.fromPartition((0, game_session_manager_js_1.partitionForAccount)(accountId));
    await gameExtensions.applyToSession(group, accountId, accountSession);
    const extension = accountSession.extensions.getExtension(extension_catalog_js_1.ROTOM_SNIPER_EXTENSION_ID);
    if (!extension)
        throw new Error("O Rotom Sniper não carregou na sessão desta conta.");
    const cockpitUrl = new URL("cockpit.html", extension.url).toString();
    const existing = rotomCockpitWindows.get(accountId);
    if (existing && !existing.isDestroyed()) {
        existing.show();
        existing.focus();
        return;
    }
    const cockpitWindow = new electron_1.BrowserWindow({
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
        if (!url.startsWith(extension.url))
            event.preventDefault();
    });
    cockpitWindow.once("closed", () => {
        if (rotomCockpitWindows.get(accountId) === cockpitWindow)
            rotomCockpitWindows.delete(accountId);
    });
    try {
        await cockpitWindow.loadURL(cockpitUrl);
        if (!cockpitWindow.isDestroyed()) {
            cockpitWindow.show();
            cockpitWindow.focus();
        }
    }
    catch (error) {
        if (!cockpitWindow.isDestroyed())
            cockpitWindow.destroy();
        throw new Error(`Não foi possível abrir o Cockpit do Rotom: ${error instanceof Error ? error.message : String(error)}`);
    }
});
electron_1.ipcMain.handle("preferences:snapshot", () => preferences.snapshot());
electron_1.ipcMain.handle("channels:open", () => channels?.open());
electron_1.ipcMain.handle("integration:for-url", (_event, url) => (0, integrations_js_1.getGameIntegration)(url) ?? null);
electron_1.ipcMain.handle("preferences:update", async (_event, changes) => {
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
electron_1.ipcMain.handle("group:select", (_event, id) => {
    gameSessions.selectGroup(id);
    return gameSessions.selectedAccountId();
});
electron_1.ipcMain.handle("game-view:layout", (_event, bounds, occluded) => {
    if (!mainWindow || !bounds || ![bounds.x, bounds.y, bounds.width, bounds.height].every(Number.isFinite)
        || bounds.x < 0 || bounds.y < 0 || bounds.width < 1 || bounds.height < 1 || typeof occluded !== "boolean")
        return;
    reportedGameBounds = { x: Math.round(bounds.x), y: Math.round(bounds.y), width: Math.round(bounds.width), height: Math.round(bounds.height) };
    gameSessions.updateBounds(gameViewBounds(mainWindow));
    gameSessions.setOccluded(occluded);
});
electron_1.ipcMain.handle("economy:set", async (_event, enabled) => {
    if (typeof enabled !== "boolean")
        throw new Error("Invalid economy preference.");
    await preferences.update({ globalEconomy: enabled });
    gameSessions.setGlobalEconomy(enabled);
});
electron_1.ipcMain.handle("group:create", async (_event, name, url) => library.createGroup(name, url));
electron_1.ipcMain.handle("group:update", async (_event, id, name, url) => {
    const current = library.snapshot().find((group) => group.id === id);
    if (current && current.url !== new URL(url).toString()
        && current.accounts.some((account) => gameSessions.status(account.id) === "running")) {
        throw new Error("Feche as sessões deste grupo antes de mudar o endereço do jogo.");
    }
    const group = await library.updateGroup(id, name, url);
    if (current && (0, integrations_js_1.getGameIntegration)(current.url)?.id === "grand-line-idleverse"
        && (0, integrations_js_1.getGameIntegration)(group.url)?.id !== "grand-line-idleverse") {
        for (const account of group.accounts)
            await grandLineSessionVault?.forgetToken(account.id);
    }
    for (const account of group.accounts) {
        runtime.updateSession(definitionFor(group.name, account.name, account.id));
    }
    return group;
});
electron_1.ipcMain.handle("group:delete", async (_event, id) => {
    const group = library.snapshot().find((item) => item.id === id);
    if (!group)
        throw new Error(`Game group ${id} not found`);
    for (const account of group.accounts) {
        await runtime.stopSession(account.id);
        runtime.unregisterSession(account.id);
        if ((0, integrations_js_1.getGameIntegration)(group.url)?.id === "grand-line-idleverse") {
            await grandLineSessionVault?.forgetToken(account.id);
        }
    }
    await library.deleteGroup(id);
});
electron_1.ipcMain.handle("account:create", async (_event, groupId, name) => {
    const account = await library.createAccount(groupId, name);
    const group = library.snapshot().find((item) => item.id === groupId);
    if (!group)
        throw new Error(`Game group ${groupId} not found`);
    runtime.registerSession(definitionFor(group.name, account.name, account.id));
    return account;
});
electron_1.ipcMain.handle("account:rename", async (_event, groupId, accountId, name) => {
    const account = await library.renameAccount(groupId, accountId, name);
    const group = library.snapshot().find((item) => item.id === groupId);
    if (!group)
        throw new Error(`Game group ${groupId} not found`);
    runtime.updateSession(definitionFor(group.name, account.name, account.id));
    return account;
});
electron_1.ipcMain.handle("account:set-background-mode", async (_event, groupId, accountId, mode) => {
    const { group, account } = findGameAccount(accountId);
    if (group.id !== groupId || !(0, integrations_js_1.getGameIntegration)(group.url)?.supportsBackgroundModes || !(0, integrations_js_1.isPokeIdleMode)(mode)) {
        throw new Error("This game does not support that background mode.");
    }
    const updated = await library.setBackgroundMode(groupId, accountId, mode);
    gameSessions.setBackgroundMode(accountId, mode);
    return updated;
});
electron_1.ipcMain.handle("account:set-pokeidle-hunt-mode", async (_event, groupId, accountId, mode) => {
    if (typeof groupId !== "string" || typeof accountId !== "string" || !(0, game_library_js_1.isPokeIdleAutoHuntMode)(mode)) {
        throw new Error("Selecione uma conta PokéIdle e um critério de troca de Hunt válido.");
    }
    const { group } = findGameAccount(accountId);
    if (group.id !== groupId || (0, integrations_js_1.getGameIntegration)(group.url)?.id !== "pokeidle") {
        throw new Error("A troca automática de Hunt só está disponível em contas PokéIdle.");
    }
    const match = (0, pokeidle_hunt_sync_js_1.huntAccounts)(library.snapshot()).find((item) => item.account.id === accountId);
    if (!match)
        throw new Error("O nome de sincronização desta conta está duplicado.");
    const control = host === "ubuntu" ? ubuntuHostControl : windowsHostControl;
    if (!control)
        throw new Error("O controle compartilhado de Hunt está indisponível.");
    if (!control.snapshot().pokeIdleHuntModes?.[match.key])
        await control.synchronize();
    const status = await control.setPokeIdleAutoHuntMode(match.key, mode);
    applySharedHuntModes(status.pokeIdleHuntModes ?? {});
    await library.setPokeIdleAutoHuntMode(groupId, accountId, mode);
    return mode;
});
electron_1.ipcMain.handle("account:set-hunt-sync-name", async (_event, groupId, accountId, name) => {
    const account = await library.setHuntSyncName(groupId, accountId, name);
    const control = host === "ubuntu" ? ubuntuHostControl : windowsHostControl;
    await control?.synchronize();
    return account;
});
electron_1.ipcMain.handle("account:delete", async (_event, groupId, accountId) => {
    const { group } = findGameAccount(accountId);
    await runtime.stopSession(accountId);
    runtime.unregisterSession(accountId);
    await library.deleteAccount(groupId, accountId);
    if (group.id === groupId && (0, integrations_js_1.getGameIntegration)(group.url)?.id === "grand-line-idleverse") {
        await grandLineSessionVault?.forgetToken(accountId);
    }
});
electron_1.ipcMain.handle("account:start", (_event, groupId, accountId) => {
    const { group, account } = findGameAccount(accountId);
    if (group.id !== groupId)
        throw new Error("Account does not belong to this game group.");
    if (currentHostControlStatus().gamePower?.[(0, game_control_key_js_1.gameControlKey)(group)]?.enabled === false)
        throw new Error("Ligue este jogo antes de abrir uma conta.");
    if (gameSessions.status(accountId) !== "running" && !canStartGameSessions((0, game_control_key_js_1.gameControlKey)(group))) {
        const status = currentHostControlStatus();
        throw new Error(status.connected
            ? `Este jogo está atribuído ao ${(0, host_kind_js_1.hostLabel)(status.gameHosts?.[(0, game_control_key_js_1.gameControlKey)(group)] ?? status.activeHost ?? "ubuntu")}; ele não será aberto neste computador.`
            : "Sem conexão com o controle privado do Ubuntu; as contas não serão abertas.");
    }
    if (gameSessions.status(accountId) === "running")
        gameSessions.start(group.id, account, group.url);
    const check = checkedAccounts.get(accountId);
    if (check)
        check.opened = false;
    return runtime.startSession(accountId);
});
async function setLaunchAtSystemStartup(enabled) {
    if (host === "windows") {
        electron_1.app.setLoginItemSettings({
            openAtLogin: enabled,
            path: process.execPath,
            args: enabled ? (electron_1.app.isPackaged ? ["--background"] : [electron_1.app.getAppPath(), "--background"]) : [],
        });
        return;
    }
    const xvfbRun = "/usr/bin/xvfb-run";
    if (enabled)
        await (0, promises_1.access)(xvfbRun).catch(() => {
            throw new Error("Ubuntu Server precisa do pacote xvfb para iniciar as sessões sem uma tela conectada.");
        });
    if (enabled) {
        const { stdout } = await execFileAsync("loginctl", ["show-user", String(process.getuid?.()), "--property=Linger", "--value"]);
        if (stdout.trim() !== "yes") {
            throw new Error("O Ubuntu precisa manter o serviço do usuário ativo após o boot. Prepare o servidor conforme docs/UBUNTU.md antes de ativar esta opção.");
        }
    }
    const unitDirectory = (0, node_path_1.join)(electron_1.app.getPath("home"), ".config", "systemd", "user");
    const unitPath = (0, node_path_1.join)(unitDirectory, "idle-francis.service");
    await (0, promises_1.mkdir)(unitDirectory, { recursive: true });
    await (0, promises_1.writeFile)(unitPath, (0, startup_manager_js_1.buildUbuntuUserService)(process.execPath, electron_1.app.getAppPath(), electron_1.app.isPackaged, process.env.IDLE_FRANCIS_SERVICE_LAUNCHER, process.env.IDLE_FRANCIS_SERVICE_ENV), { mode: 0o600 });
    await execFileAsync("systemctl", ["--user", "daemon-reload"]);
    await execFileAsync("systemctl", ["--user", enabled ? "enable" : "disable", "idle-francis.service"]);
}
if (ownsSingleInstance)
    electron_1.app.whenReady().then(async () => {
        const userData = electron_1.app.getPath("userData");
        await (0, promises_1.mkdir)(userData, { recursive: true });
        if (host === "ubuntu" && process.env.IDLE_FRANCIS_PANEL_ORIGIN) {
            try {
                mobilePush = await mobile_push_js_1.MobilePushService.open((0, node_path_1.join)(userData, "mobile-notifications"), process.env.IDLE_FRANCIS_PANEL_ORIGIN);
            }
            catch (error) {
                console.warn("Notificações móveis indisponíveis:", error instanceof Error ? error.message : String(error));
            }
        }
        preferences = new app_preferences_js_1.AppPreferencesStore((0, node_path_1.join)(userData, "settings.json"), process.platform, host === "windows" && electron_1.app.isPackaged);
        const appPreferences = await preferences.load();
        if (host === "windows" && electron_1.app.isPackaged)
            await setLaunchAtSystemStartup(appPreferences.launchAtSystemStartup);
        library = new game_library_js_1.GameLibrary((0, node_path_1.join)(userData, "games.json"));
        await library.load();
        gameExtensions = new game_extension_manager_js_1.GameExtensionManager((0, node_path_1.join)(userData, "extensions"));
        void gameExtensions.preloadGroups(library.snapshot());
        if (host === "ubuntu" || host === "windows") {
            const grandLineAccountIds = library.snapshot()
                .filter((group) => (0, integrations_js_1.getGameIntegration)(group.url)?.id === "grand-line-idleverse")
                .flatMap((group) => group.accounts.map((account) => account.id));
            const vault = new grand_line_session_vault_js_1.GrandLineSessionVault((0, node_path_1.join)(userData, "secure-sessions", "grand-line"), electron_1.safeStorage, process.platform);
            let secureStorageReady = process.platform === "win32";
            if (process.platform === "linux") {
                try {
                    const { stdout } = await execFileAsync("busctl", ["--user", "list", "--no-pager"]);
                    secureStorageReady = stdout.split(/\r?\n/).some((line) => line.trimStart().startsWith("org.freedesktop.secrets "));
                }
                catch {
                    // Manual login remains available if the user's Secret Service is not running.
                }
            }
            if (secureStorageReady && await vault.initialize(grandLineAccountIds)) {
                grandLineSessionVault = vault;
                console.info("Grand Line secure session restoration is available.");
            }
            else
                console.warn("Grand Line session restoration is unavailable because secure storage is not ready.");
        }
        createWindowsTray();
        channels = new idleterino_adapter_js_1.IdleterinoChannels(originalUserAgent, () => preferences.snapshot().launchAtSystemStartup, () => {
            const states = channels?.summary().states ?? {};
            const active = Object.entries(states).filter(([, state]) => state.farming).length;
            tray?.setToolTip(`Idle Francis — ${active} conta(s) de canal acompanhadas`);
        });
        await channels.initialize();
        mainWindow = createWindow();
        gameSessions = new game_session_manager_js_1.GameSessionManager((0, game_view_factory_js_1.createGameViewFactory)(mainWindow, gameViewBounds, grandLineSessionVault, gameExtensions, (groupId) => library.snapshot().find((group) => group.id === groupId), host === "ubuntu"), (accountId) => runtime?.markStoppedExternally(accountId));
        (0, game_view_factory_js_1.bindGameViewLifetime)(mainWindow, gameSessions);
        gameSessions.setGlobalEconomy(backgroundLaunch || appPreferences.globalEconomy);
        gameSessions.setBackgrounded(backgroundLaunch || (host === "windows" && (!mainWindow.isVisible() || mainWindow.isMinimized())));
        runtime = new runtime_coordinator_js_1.RuntimeCoordinator(host, {
            async start(session) {
                const { group, account } = findGameAccount(session.id);
                if (currentHostControlStatus().gamePower?.[(0, game_control_key_js_1.gameControlKey)(group)]?.enabled === false)
                    throw new Error("Este jogo está desligado.");
                gameSessions.start(group.id, account, group.url);
                try {
                    await gameSessions.waitUntilLoaded(account.id);
                }
                catch (error) {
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
            mobileGameNotificationMonitor = new mobile_game_notifications_js_1.MobileGameNotificationMonitor((message) => mobilePush.send(message));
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
            ubuntuHostControl = new host_control_js_1.UbuntuHostControlCoordinator(new host_control_js_1.HostControlFileStore((0, node_path_1.join)(userData, "host-control.json")), hostActions, Date.now, () => library.snapshot().map(game_control_key_js_1.gameControlKey), applySharedHuntModes, localHuntAccounts);
        }
        else {
            windowsHostControl = new host_control_js_1.WindowsHostControlAgent(new remote_host_control_js_1.HttpHostControlClient(), hostActions, appPreferences.restoreGameSessions, 2_000, Date.now, () => library.snapshot().map(game_control_key_js_1.gameControlKey), applySharedHuntModes, localHuntAccounts);
        }
        await mainWindow.loadFile((0, node_path_1.join)(electron_1.app.getAppPath(), "src", "renderer", "index.html"));
        if (showWindowWhenReady) {
            showWindowWhenReady = false;
            showMainWindow();
        }
        if (host === "ubuntu") {
            if (!process.env.IDLE_FRANCIS_PANEL_ORIGIN)
                throw new Error("IDLE_FRANCIS_PANEL_ORIGIN é obrigatório no Ubuntu.");
            await ubuntuHostControl.initialize(appPreferences.restoreGameSessions);
            const assets = new Map();
            for (const [path, file, contentType] of [["/", "index.html", "text/html; charset=utf-8"], ["/panel.js", "panel.js", "text/javascript; charset=utf-8"], ["/panel.css", "panel.css", "text/css; charset=utf-8"], ["/manifest.webmanifest", "manifest.webmanifest", "application/manifest+json; charset=utf-8"]]) {
                assets.set(path, { contentType: contentType, body: await (0, promises_1.readFile)((0, node_path_1.join)(electron_1.app.getAppPath(), "src", "panel", file), "utf8") });
            }
            assets.set("/service-worker.js", {
                contentType: "text/javascript; charset=utf-8",
                body: await (0, promises_1.readFile)((0, node_path_1.join)(electron_1.app.getAppPath(), "src", "panel", "service-worker.js"), "utf8"),
            });
            for (const file of ["inter-latin.woff2", "silkscreen-regular-latin.woff2"]) {
                assets.set(`/fonts/${file}`, { contentType: "font/woff2", body: await (0, promises_1.readFile)((0, node_path_1.join)(electron_1.app.getAppPath(), "src", "renderer", "fonts", file)) });
            }
            for (const [path, file] of [["/icon-192.png", "icon-192.png"], ["/icon-512.png", "icon-512.png"]]) {
                assets.set(path, { contentType: "image/png", body: await (0, promises_1.readFile)((0, node_path_1.join)(electron_1.app.getAppPath(), "src", "panel", file)) });
            }
            ubuntuPanel = await (0, ubuntu_panel_js_1.startUbuntuPanel)({
                port: Number(process.env.IDLE_FRANCIS_PANEL_PORT ?? "43178"),
                origin: process.env.IDLE_FRANCIS_PANEL_ORIGIN,
                ownerLogin: process.env.IDLE_FRANCIS_PANEL_USER ?? "",
                desktopPort: Number(process.env.IDLE_FRANCIS_DESKTOP_PORT ?? "6089"),
                assets,
                hostControl: ubuntuHostControl,
                snapshot: mobilePanelSnapshot,
                reloadAllAccounts: reloadUbuntuAccounts,
                ...(mobilePush ? { pushNotifications: mobilePush } : {}),
                onPushSubscriptionAdded: () => mobileGameNotificationMonitor?.subscriptionAdded(),
                onViewingChanged(viewing) {
                    if (!mainWindow || mainWindow.isDestroyed())
                        return;
                    gameSessions.setBackgrounded(!viewing);
                    if (viewing) {
                        mainWindow.setBounds({ x: 0, y: 0, width: 1440, height: 900 });
                        mainWindow.show();
                    }
                    else
                        mainWindow.hide();
                },
            });
        }
        else {
            void windowsHostControl.start();
        }
        schedulePokeIdlePassAutomation();
        dailyGameCheck = new daily_game_check_js_1.DailyGameCheck((0, node_path_1.join)(userData, "daily-game-check.txt"), () => {
            const status = currentHostControlStatus();
            return status.connected && status.phase === "active" && status.pokeIdleHuntModes !== undefined;
        }, runDailyGameCheck);
        void dailyGameCheck.start().catch((error) => console.error("Falha ao iniciar a verificação diária:", error));
        electron_1.app.on("activate", () => {
            if (electron_1.BrowserWindow.getAllWindows().length === 0) {
                mainWindow = createWindow();
            }
            else if (host === "windows")
                showMainWindow();
        });
    });
electron_1.app.on("second-instance", () => {
    if (host === "windows")
        showMainWindow();
});
const appEvents = electron_1.app;
appEvents.on("query-session-end", () => {
    isQuitting = true;
});
appEvents.on("session-end", () => {
    isQuitting = true;
});
electron_1.app.on("before-quit", () => {
    isQuitting = true;
    dailyGameCheck?.stop();
    for (const check of checkedAccounts.values())
        if (check.timer)
            clearTimeout(check.timer);
    checkedAccounts.clear();
    if (pokeIdlePassTimer)
        clearTimeout(pokeIdlePassTimer);
    pokeIdlePassTimer = undefined;
    if (mobileNotificationTimer)
        clearInterval(mobileNotificationTimer);
    mobileNotificationTimer = undefined;
    tray?.destroy();
    tray = undefined;
    gameSessions?.dispose();
    ubuntuHostControl?.stop();
    windowsHostControl?.stop();
    channels?.dispose();
    void ubuntuPanel?.close().catch(() => { });
});
electron_1.app.on("window-all-closed", () => {
    if (host === "windows")
        return;
    if (process.platform !== "darwin") {
        electron_1.app.quit();
    }
});
//# sourceMappingURL=main.js.map