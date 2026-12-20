"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.bindGameViewLifetime = bindGameViewLifetime;
exports.createGameViewFactory = createGameViewFactory;
const node_path_1 = require("node:path");
const electron_1 = require("electron");
const integrations_js_1 = require("./integrations.js");
const load_game_page_js_1 = require("./load-game-page.js");
const valor_idle_auto_enter_js_1 = require("./valor-idle-auto-enter.js");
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
function createGameViewFactory(owner, getBounds, grandLineSessionVault) {
    return {
        create({ accountId, partition, url, onClosed }) {
            if (owner.isDestroyed())
                throw new Error("A janela do aplicativo já foi encerrada.");
            const isGrandLine = (0, integrations_js_1.getGameIntegration)(url)?.id === "grand-line-idleverse";
            const view = new electron_1.WebContentsView({
                webPreferences: {
                    partition,
                    contextIsolation: true,
                    nodeIntegration: false,
                    sandbox: true,
                    backgroundThrottling: true,
                    ...(isGrandLine && grandLineSessionVault ? {
                        preload: (0, node_path_1.join)(__dirname, "grand-line-session-preload.js"),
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
            let gameMode = "scene";
            const applyPokeIdleMode = () => {
                if (!isAlive() || !isPokeIdleUrl(contents.getURL()) || !(0, integrations_js_1.isPokeIdleMode)(gameMode))
                    return;
                const flags = POKEIDLE_MODE_FLAGS[gameMode];
                void contents.executeJavaScript(`(() => {
          const wanted = ${JSON.stringify(flags)};
          let changed = false;
          for (const [key, value] of Object.entries(wanted)) {
            if (localStorage.getItem(key) !== value) { localStorage.setItem(key, value); changed = true; }
          }
          if (changed) location.reload();
        })()`).catch(() => { });
            };
            const resumeValorIdle = () => {
                if (!isAlive() || !isValorIdleUrl(contents.getURL()))
                    return;
                void contents.executeJavaScript((0, valor_idle_auto_enter_js_1.valorIdleAutoEnterScript)()).catch(() => { });
            };
            view.setBackgroundColor("#101319");
            configureGamePopups(contents, owner, url, partition, popups);
            contents.once("destroyed", onClosed);
            contents.on("did-finish-load", applyPokeIdleMode);
            contents.on("did-finish-load", resumeValorIdle);
            const ready = (0, load_game_page_js_1.loadGamePage)(contents, url);
            void ready.catch(() => { });
            let closePromise;
            return {
                ready,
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
                setBackgroundThrottling: (enabled) => { if (isAlive())
                    contents.setBackgroundThrottling(enabled); },
                setBounds: (bounds) => { if (isAlive())
                    view.setBounds(bounds); },
                setGameMode: (mode) => {
                    if (!isAlive() || !isPokeIdleUrl(url) || !(0, integrations_js_1.isPokeIdleMode)(mode) || mode === gameMode)
                        return;
                    gameMode = mode;
                    applyPokeIdleMode();
                },
            };
        },
    };
}
//# sourceMappingURL=game-view-factory.js.map