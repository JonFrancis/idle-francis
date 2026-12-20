"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.bindGameViewLifetime = bindGameViewLifetime;
exports.createGameViewFactory = createGameViewFactory;
const node_path_1 = require("node:path");
const electron_1 = require("electron");
const integrations_js_1 = require("./integrations.js");
const extension_catalog_js_1 = require("./extension-catalog.js");
const load_game_page_js_1 = require("./load-game-page.js");
const valor_idle_auto_enter_js_1 = require("./valor-idle-auto-enter.js");
const grand_line_auto_enter_js_1 = require("./grand-line-auto-enter.js");
const pokeidle_pass_automation_js_1 = require("./pokeidle-pass-automation.js");
const pokeidle_hunt_automation_js_1 = require("./pokeidle-hunt-automation.js");
const pokeidle_summary_js_1 = require("./pokeidle-summary.js");
const grand_line_summary_js_1 = require("./grand-line-summary.js");
const valor_idle_summary_js_1 = require("./valor-idle-summary.js");
function isPokeIdleUrl(url) {
    return (0, integrations_js_1.getGameIntegration)(url)?.id === "pokeidle";
}
function isValorIdleUrl(url) {
    return (0, integrations_js_1.getGameIntegration)(url)?.id === "valor-idle";
}
const POKEIDLE_MODE_FLAGS = {
    scene: { "cfg-otimizado": "0", "cfg-economia": "0", "cfg-ultra": "0" },
    optimized: { "cfg-otimizado": "1", "cfg-economia": "0", "cfg-ultra": "0" },
    economy: { "cfg-otimizado": "0", "cfg-economia": "1", "cfg-ultra": "0" },
    ultra: { "cfg-otimizado": "0", "cfg-economia": "0", "cfg-ultra": "1" },
};
function grandLineLightModeScript(enabled) {
    return `(() => {
    const key = "__idleFrancisGrandLineLightMode";
    const previous = window[key];
    if (previous?.timer) window.clearTimeout(previous.timer);
    const state = { enabled: ${JSON.stringify(enabled)}, attempts: 0, timer: 0 };
    window[key] = state;
    if (!state.enabled) return false;

    const normalize = (value) => String(value ?? "").replace(/\\s+/g, " ").trim().toLowerCase();
    const visible = (element) => {
      const style = window.getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return style.display !== "none" && style.visibility !== "hidden" && Number(style.opacity) !== 0 && rect.width > 0 && rect.height > 0;
    };
    const selected = (element) => {
      for (let current = element; current; current = current.parentElement) {
        if (current.matches('[aria-checked="true"], [aria-pressed="true"], [aria-selected="true"], [data-state="checked"], input:checked')) return true;
        const classes = typeof current.className === "string" ? current.className : current.className?.baseVal ?? "";
        if (/(^|[-_\\s])(active|selected|checked)([-_\\s]|$)/i.test(classes)) return true;
      }
      return false;
    };
    const activate = () => {
      if (!state.enabled || window[key] !== state) return false;

      for (const select of document.querySelectorAll("select")) {
        const option = Array.from(select.options).find((item) => normalize(item.textContent) === "modo light");
        if (!option) continue;
        if (select.value !== option.value) {
          select.value = option.value;
          select.dispatchEvent(new Event("input", { bubbles: true }));
          select.dispatchEvent(new Event("change", { bubbles: true }));
        }
        return true;
      }

      const candidates = Array.from(document.querySelectorAll("button, [role], [tabindex], label, div, span"))
        .filter((element) => normalize(element.textContent) === "modo light" && visible(element));
      for (const candidate of candidates) {
        const target = candidate.closest('button, [role="button"], [role="radio"], [role="option"], [role="menuitemradio"], [tabindex]') ?? candidate;
        if (!visible(target)) continue;
        if (selected(target)) return true;
        target.click();
        return true;
      }

      state.attempts += 1;
      if (state.attempts < 20) state.timer = window.setTimeout(activate, 500);
      return false;
    };

    return activate();
  })()`;
}
function guardGameNavigation(contents, gameUrl) {
    const guard = (event, targetUrl) => {
        if (!(0, integrations_js_1.isAllowedGameNavigation)(targetUrl, gameUrl))
            event.preventDefault();
    };
    contents.on("will-navigate", guard);
    contents.on("will-redirect", guard);
}
function configureGamePopups(contents, owner, gameUrl, partition, popups) {
    guardGameNavigation(contents, gameUrl);
    contents.setWindowOpenHandler(({ url }) => {
        if (!(0, integrations_js_1.isAllowedGamePopup)(url, gameUrl))
            return { action: "deny" };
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
function bindGameViewLifetime(owner, sessions) {
    owner.on("close", (event) => {
        if (!event.defaultPrevented)
            sessions.dispose();
    });
    owner.once("closed", () => sessions.dispose());
}
function createGameViewFactory(owner, getBounds, grandLineSessionVault, extensionManager, findGroup) {
    return {
        create({ accountId, groupId, partition, url, onClosed }) {
            if (owner.isDestroyed())
                throw new Error("A janela do aplicativo já foi encerrada.");
            const isGrandLine = (0, integrations_js_1.getGameIntegration)(url)?.id === "grand-line-idleverse";
            const isPokeIdle = (0, integrations_js_1.getGameIntegration)(url)?.id === "pokeidle";
            const isValorIdle = isValorIdleUrl(url);
            const view = new electron_1.WebContentsView({
                webPreferences: {
                    partition,
                    contextIsolation: true,
                    nodeIntegration: false,
                    sandbox: true,
                    backgroundThrottling: true,
                    ...(isPokeIdle ? {
                        preload: (0, node_path_1.join)(__dirname, "pokeidle-automation-preload.js"),
                        additionalArguments: [`--idle-francis-group-id=${groupId}`, `--idle-francis-account-id=${accountId}`],
                    } : {}),
                    ...(isGrandLine && grandLineSessionVault ? {
                        preload: (0, node_path_1.join)(__dirname, "grand-line-session-preload.js"),
                        additionalArguments: [`--idle-francis-account-id=${accountId}`],
                    } : {}),
                    ...(isValorIdle ? {
                        preload: (0, node_path_1.join)(__dirname, "valor-idle-session-preload.js"),
                        additionalArguments: [`--idle-francis-account-id=${accountId}`],
                    } : {}),
                },
            });
            const contents = view.webContents;
            if (isGrandLine)
                grandLineSessionVault?.trackWebContents(contents, accountId);
            let attached = false;
            const isAlive = () => !owner.isDestroyed() && !contents.isDestroyed();
            const popups = new Set();
            contents.session.setPermissionRequestHandler((_contents, permission, callback) => {
                callback(["fullscreen", "clipboard-sanitized-write"].includes(permission));
            });
            contents.session.setPermissionCheckHandler((_contents, permission) => ["fullscreen", "clipboard-sanitized-write"].includes(permission));
            contents.session.setDevicePermissionHandler(() => false);
            let gameMode;
            let backgroundThrottlingEnabled = true;
            let pokeIdleBackgroundModeEnabled = false;
            let pokeIdleModeReloadPending = false;
            let pokeIdleModeNeedsReload = false;
            let pokeIdleModeApplying = false;
            let pokeIdleModeRequested = false;
            let grandLineLightModeEnabled = false;
            let grandLineAutoEnterEnabled = false;
            let pokeIdleAutoHuntMode = "xp";
            let pokeIdleHuntAutomationInjected = false;
            const applyPokeIdleMode = () => {
                pokeIdleModeRequested = true;
                if (pokeIdleModeApplying || pokeIdleModeReloadPending)
                    return;
                pokeIdleModeApplying = true;
                void (async () => {
                    while (pokeIdleModeRequested && !pokeIdleModeReloadPending) {
                        pokeIdleModeRequested = false;
                        if (!isAlive() || (!pokeIdleBackgroundModeEnabled && gameMode !== "scene") || !isPokeIdleUrl(contents.getURL()) || !(0, integrations_js_1.isPokeIdleMode)(gameMode))
                            return;
                        const flags = POKEIDLE_MODE_FLAGS[gameMode];
                        const changed = await contents.executeJavaScript(`(() => {
              const wanted = ${JSON.stringify(flags)};
              let changed = false;
              for (const [key, value] of Object.entries(wanted)) {
                if (localStorage.getItem(key) !== value) { localStorage.setItem(key, value); changed = true; }
              }
              return changed;
            })()`);
                        if (changed)
                            pokeIdleModeNeedsReload = true;
                        if (pokeIdleModeRequested)
                            continue;
                        if (!pokeIdleModeNeedsReload || (!pokeIdleBackgroundModeEnabled && gameMode !== "scene") || !isAlive())
                            return;
                        pokeIdleModeReloadPending = true;
                        pokeIdleModeNeedsReload = false;
                        contents.reload();
                    }
                })().catch(() => { }).finally(() => {
                    pokeIdleModeApplying = false;
                    if (pokeIdleModeRequested && !pokeIdleModeReloadPending)
                        applyPokeIdleMode();
                });
            };
            const applyGrandLineLightMode = (enabled) => {
                grandLineLightModeEnabled = enabled;
                if (!isAlive() || !isGrandLine)
                    return;
                void contents.executeJavaScript(grandLineLightModeScript(enabled)).catch(() => { });
            };
            const applyGrandLineAutoEnter = (enabled) => {
                grandLineAutoEnterEnabled = enabled;
                if (!isAlive() || !isGrandLine)
                    return;
                void contents.executeJavaScript((0, grand_line_auto_enter_js_1.grandLineAutoEnterScript)(enabled)).catch(() => { });
            };
            const resumeValorIdle = () => {
                if (!isAlive() || !isValorIdleUrl(contents.getURL()))
                    return;
                void contents.executeJavaScript((0, valor_idle_auto_enter_js_1.valorIdleAutoEnterScript)()).catch(() => { });
            };
            const applyPokeIdleAutoHuntMode = (mode) => {
                pokeIdleAutoHuntMode = mode;
                if (!isAlive() || !isPokeIdleUrl(contents.getURL()))
                    return;
                const group = findGroup?.(groupId);
                const extensionEnabled = group?.extensionIds?.includes(extension_catalog_js_1.POKEIDLE_HUNT_EXTENSION_ID) ?? false;
                if (!extensionEnabled && !pokeIdleHuntAutomationInjected)
                    return;
                pokeIdleHuntAutomationInjected = extensionEnabled;
                void contents.executeJavaScript((0, pokeidle_hunt_automation_js_1.pokeIdleHuntAutomationScript)(extensionEnabled ? mode : "manual")).catch(() => { });
            };
            view.setBackgroundColor("#101319");
            configureGamePopups(contents, owner, url, partition, popups);
            contents.once("destroyed", onClosed);
            contents.on("did-finish-load", () => {
                if (pokeIdleModeReloadPending) {
                    pokeIdleModeReloadPending = false;
                    if (pokeIdleModeRequested)
                        applyPokeIdleMode();
                    return;
                }
                applyPokeIdleMode();
            });
            contents.on("did-finish-load", () => {
                if (grandLineLightModeEnabled)
                    applyGrandLineLightMode(true);
            });
            contents.on("did-finish-load", () => applyGrandLineAutoEnter(grandLineAutoEnterEnabled));
            contents.on("did-finish-load", resumeValorIdle);
            contents.on("did-finish-load", () => applyPokeIdleAutoHuntMode(pokeIdleAutoHuntMode));
            contents.on("did-finish-load", () => {
                if (!isAlive() || !isPokeIdleUrl(contents.getURL()))
                    return;
                void contents.executeJavaScript((0, pokeidle_summary_js_1.pokeIdleSummaryScript)()).catch(() => { });
            });
            contents.on("did-finish-load", () => {
                if (!isAlive() || !isGrandLine || (0, integrations_js_1.getGameIntegration)(contents.getURL())?.id !== "grand-line-idleverse")
                    return;
                void contents.executeJavaScript((0, grand_line_summary_js_1.grandLineSummaryScript)()).catch(() => { });
            });
            contents.on("did-finish-load", () => {
                if (!isAlive() || !isValorIdle || (0, integrations_js_1.getGameIntegration)(contents.getURL())?.id !== "valor-idle")
                    return;
                void contents.executeJavaScript((0, valor_idle_summary_js_1.valorIdleSummaryScript)()).catch(() => { });
            });
            const group = findGroup?.(groupId);
            const extensionSetup = group && extensionManager
                ? extensionManager.applyToSession(group, accountId, contents.session)
                : Promise.resolve();
            const ready = extensionSetup
                .catch((error) => { console.warn(`Extensões de ${group?.name ?? "grupo"}:`, error); })
                .then(() => (0, load_game_page_js_1.loadGamePage)(contents, url));
            void ready.catch(() => { });
            let closePromise;
            return {
                ready,
                getProcessId: () => isAlive() ? contents.getOSProcessId() : null,
                getWebContentsId: () => isAlive() ? contents.id : null,
                show: () => {
                    if (!isAlive())
                        return;
                    if (!attached) {
                        owner.contentView.addChildView(view);
                        attached = true;
                    }
                    view.setBounds(getBounds(owner));
                },
                hide: () => {
                    if (attached && isAlive()) {
                        owner.contentView.removeChildView(view);
                    }
                    attached = false;
                },
                focus: () => { if (isAlive())
                    contents.focus(); },
                claimPokeIdlePass: async (keepPassOpen) => {
                    if (!isAlive() || !isPokeIdleUrl(contents.getURL()))
                        return "not-ready";
                    contents.setBackgroundThrottling(false);
                    try {
                        return await contents.executeJavaScript((0, pokeidle_pass_automation_js_1.pokeIdlePassClaimScript)(keepPassOpen));
                    }
                    finally {
                        if (isAlive())
                            contents.setBackgroundThrottling(backgroundThrottlingEnabled);
                    }
                },
                setPokeIdleAutoHuntMode: (mode) => applyPokeIdleAutoHuntMode(mode),
                setGrandLineAutoEnter: (enabled) => applyGrandLineAutoEnter(enabled),
                close: () => {
                    if (closePromise)
                        return closePromise;
                    for (const popup of popups)
                        if (!popup.isDestroyed())
                            popup.destroy();
                    if (attached && !owner.isDestroyed())
                        owner.contentView.removeChildView(view);
                    attached = false;
                    if (contents.isDestroyed())
                        return Promise.resolve();
                    closePromise = new Promise((resolve, reject) => {
                        contents.once("destroyed", resolve);
                        try {
                            contents.close({ waitForBeforeUnload: false });
                        }
                        catch (error) {
                            contents.removeListener("destroyed", resolve);
                            reject(error);
                        }
                    });
                    return closePromise;
                },
                setBackgroundThrottling: (enabled) => {
                    if (!isAlive())
                        return;
                    const enteredBackground = enabled && !pokeIdleBackgroundModeEnabled;
                    backgroundThrottlingEnabled = enabled;
                    contents.setBackgroundThrottling(enabled);
                    if (isPokeIdleUrl(url))
                        pokeIdleBackgroundModeEnabled = enabled;
                    // The game may have changed its own settings since the last background visit.
                    if (isPokeIdleUrl(url) && enteredBackground)
                        applyPokeIdleMode();
                    if (isGrandLine && !enabled)
                        applyGrandLineLightMode(false);
                },
                setBounds: (bounds) => { if (isAlive())
                    view.setBounds(bounds); },
                setGameMode: (mode) => {
                    if (!isAlive())
                        return;
                    if (isPokeIdleUrl(url) && (0, integrations_js_1.isPokeIdleMode)(mode)) {
                        if (gameMode === mode) {
                            if (pokeIdleModeNeedsReload && pokeIdleBackgroundModeEnabled)
                                applyPokeIdleMode();
                            return;
                        }
                        // The manager sends a mode only after this session leaves the foreground.
                        gameMode = mode;
                        if (pokeIdleBackgroundModeEnabled || mode === "scene")
                            applyPokeIdleMode();
                        return;
                    }
                    if (isGrandLine && mode === "light")
                        applyGrandLineLightMode(true);
                },
            };
        },
    };
}
//# sourceMappingURL=game-view-factory.js.map