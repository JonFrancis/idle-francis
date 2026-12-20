import { join } from "node:path";
import { BrowserWindow, WebContentsView, type WebContents } from "electron";
import type { GameSessionManager, GameViewBounds, GameWindowFactory } from "./game-session-manager.js";
import { getGameIntegration, isAllowedGameNavigation, isAllowedGamePopup, isPokeIdleMode } from "./integrations.js";
import type { GrandLineSessionVault } from "./grand-line-session-vault.js";
import type { GameGroup, PokeIdleAutoHuntMode } from "./game-library.js";
import { GameExtensionManager, type ExtensionSessionLike } from "./game-extension-manager.js";
import { POKEIDLE_HUNT_EXTENSION_ID } from "./extension-catalog.js";
import { loadGamePage } from "./load-game-page.js";
import { valorIdleAutoEnterScript } from "./valor-idle-auto-enter.js";
import { grandLineAutoEnterScript } from "./grand-line-auto-enter.js";
import { pokeIdlePassClaimScript } from "./pokeidle-pass-automation.js";
import { pokeIdleHuntAutomationScript } from "./pokeidle-hunt-automation.js";
import { pokeIdleSummaryScript } from "./pokeidle-summary.js";
import { grandLineSummaryScript } from "./grand-line-summary.js";
import { valorIdleSummaryScript } from "./valor-idle-summary.js";

function isPokeIdleUrl(url: string): boolean {
  return getGameIntegration(url)?.id === "pokeidle";
}

function isValorIdleUrl(url: string): boolean {
  return getGameIntegration(url)?.id === "valor-idle";
}

const POKEIDLE_MODE_FLAGS = {
  scene: { "cfg-otimizado": "0", "cfg-economia": "0", "cfg-ultra": "0" },
  optimized: { "cfg-otimizado": "1", "cfg-economia": "0", "cfg-ultra": "0" },
  economy: { "cfg-otimizado": "0", "cfg-economia": "1", "cfg-ultra": "0" },
  ultra: { "cfg-otimizado": "0", "cfg-economia": "0", "cfg-ultra": "1" },
} as const;

function grandLineLightModeScript(enabled: boolean): string {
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

export function bindGameViewLifetime(owner: BrowserWindow, sessions: GameSessionManager): void {
  owner.on("close", (event) => {
    if (!event.defaultPrevented) sessions.dispose();
  });
  owner.once("closed", () => sessions.dispose());
}

export function createGameViewFactory(
  owner: BrowserWindow,
  getBounds: (window: BrowserWindow) => GameViewBounds,
  grandLineSessionVault?: GrandLineSessionVault,
  extensionManager?: GameExtensionManager,
  findGroup?: (groupId: string) => GameGroup | undefined,
): GameWindowFactory {
  return {
    create({ accountId, groupId, partition, url, onClosed }) {
      if (owner.isDestroyed()) throw new Error("A janela do aplicativo já foi encerrada.");
      const isGrandLine = getGameIntegration(url)?.id === "grand-line-idleverse";
      const isPokeIdle = getGameIntegration(url)?.id === "pokeidle";
      const isValorIdle = isValorIdleUrl(url);
      const view = new WebContentsView({
        webPreferences: {
          partition,
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: true,
          backgroundThrottling: true,
          ...(isPokeIdle ? {
            preload: join(__dirname, "pokeidle-automation-preload.js"),
            additionalArguments: [`--idle-francis-group-id=${groupId}`, `--idle-francis-account-id=${accountId}`],
          } : {}),
          ...(isGrandLine && grandLineSessionVault ? {
            preload: join(__dirname, "grand-line-session-preload.js"),
            additionalArguments: [`--idle-francis-account-id=${accountId}`],
          } : {}),
          ...(isValorIdle ? {
            preload: join(__dirname, "valor-idle-session-preload.js"),
            additionalArguments: [`--idle-francis-account-id=${accountId}`],
          } : {}),
        },
      });
      const contents = view.webContents;
      if (isGrandLine) grandLineSessionVault?.trackWebContents(contents, accountId);
      let attached = false;
      const isAlive = () => !owner.isDestroyed() && !contents.isDestroyed();
      const popups = new Set<BrowserWindow>();
      contents.session.setPermissionRequestHandler((_contents, permission, callback) => {
        callback(["fullscreen", "clipboard-sanitized-write"].includes(permission));
      });
      contents.session.setPermissionCheckHandler((_contents, permission) => ["fullscreen", "clipboard-sanitized-write"].includes(permission));
      contents.session.setDevicePermissionHandler(() => false);
      let gameMode: string | undefined;
      let backgroundThrottlingEnabled = true;
      let pokeIdleBackgroundModeEnabled = false;
      let pokeIdleModeReloadPending = false;
      let pokeIdleModeNeedsReload = false;
      let pokeIdleModeApplying = false;
      let pokeIdleModeRequested = false;
      let grandLineLightModeEnabled = false;
      let grandLineAutoEnterEnabled = false;
      let pokeIdleAutoHuntMode: PokeIdleAutoHuntMode = "xp";
      let pokeIdleHuntAutomationInjected = false;
      const applyPokeIdleMode = () => {
        pokeIdleModeRequested = true;
        if (pokeIdleModeApplying || pokeIdleModeReloadPending) return;
        pokeIdleModeApplying = true;
        void (async () => {
          while (pokeIdleModeRequested && !pokeIdleModeReloadPending) {
            pokeIdleModeRequested = false;
            if (!isAlive() || (!pokeIdleBackgroundModeEnabled && gameMode !== "scene") || !isPokeIdleUrl(contents.getURL()) || !isPokeIdleMode(gameMode)) return;
            const flags = POKEIDLE_MODE_FLAGS[gameMode];
            const changed = await contents.executeJavaScript(`(() => {
              const wanted = ${JSON.stringify(flags)};
              let changed = false;
              for (const [key, value] of Object.entries(wanted)) {
                if (localStorage.getItem(key) !== value) { localStorage.setItem(key, value); changed = true; }
              }
              return changed;
            })()`);
            if (changed) pokeIdleModeNeedsReload = true;
            if (pokeIdleModeRequested) continue;
            if (!pokeIdleModeNeedsReload || (!pokeIdleBackgroundModeEnabled && gameMode !== "scene") || !isAlive()) return;
            pokeIdleModeReloadPending = true;
            pokeIdleModeNeedsReload = false;
            contents.reload();
          }
        })().catch(() => {}).finally(() => {
          pokeIdleModeApplying = false;
          if (pokeIdleModeRequested && !pokeIdleModeReloadPending) applyPokeIdleMode();
        });
      };
      const applyGrandLineLightMode = (enabled: boolean) => {
        grandLineLightModeEnabled = enabled;
        if (!isAlive() || !isGrandLine) return;
        void contents.executeJavaScript(grandLineLightModeScript(enabled)).catch(() => {});
      };
      const applyGrandLineAutoEnter = (enabled: boolean) => {
        grandLineAutoEnterEnabled = enabled;
        if (!isAlive() || !isGrandLine) return;
        void contents.executeJavaScript(grandLineAutoEnterScript(enabled)).catch(() => {});
      };
      const resumeValorIdle = () => {
        if (!isAlive() || !isValorIdleUrl(contents.getURL())) return;
        void contents.executeJavaScript(valorIdleAutoEnterScript()).catch(() => {});
      };
      const applyPokeIdleAutoHuntMode = (mode: PokeIdleAutoHuntMode) => {
        pokeIdleAutoHuntMode = mode;
        if (!isAlive() || !isPokeIdleUrl(contents.getURL())) return;
        const group = findGroup?.(groupId);
        const extensionEnabled = group?.extensionIds?.includes(POKEIDLE_HUNT_EXTENSION_ID) ?? false;
        if (!extensionEnabled && !pokeIdleHuntAutomationInjected) return;
        pokeIdleHuntAutomationInjected = extensionEnabled;
        void contents.executeJavaScript(pokeIdleHuntAutomationScript(extensionEnabled ? mode : "manual")).catch(() => {});
      };
      view.setBackgroundColor("#101319");
      configureGamePopups(contents, owner, url, partition, popups);
      contents.once("destroyed", onClosed);
      contents.on("did-finish-load", () => {
        if (pokeIdleModeReloadPending) {
          pokeIdleModeReloadPending = false;
          if (pokeIdleModeRequested) applyPokeIdleMode();
          return;
        }
        applyPokeIdleMode();
      });
      contents.on("did-finish-load", () => {
        if (grandLineLightModeEnabled) applyGrandLineLightMode(true);
      });
      contents.on("did-finish-load", () => applyGrandLineAutoEnter(grandLineAutoEnterEnabled));
      contents.on("did-finish-load", resumeValorIdle);
      contents.on("did-finish-load", () => applyPokeIdleAutoHuntMode(pokeIdleAutoHuntMode));
      contents.on("did-finish-load", () => {
        if (!isAlive() || !isPokeIdleUrl(contents.getURL())) return;
        void contents.executeJavaScript(pokeIdleSummaryScript()).catch(() => {});
      });
      contents.on("did-finish-load", () => {
        if (!isAlive() || !isGrandLine || getGameIntegration(contents.getURL())?.id !== "grand-line-idleverse") return;
        void contents.executeJavaScript(grandLineSummaryScript()).catch(() => {});
      });
      contents.on("did-finish-load", () => {
        if (!isAlive() || !isValorIdle || getGameIntegration(contents.getURL())?.id !== "valor-idle") return;
        void contents.executeJavaScript(valorIdleSummaryScript()).catch(() => {});
      });
      const group = findGroup?.(groupId);
      const extensionSetup = group && extensionManager
        ? extensionManager.applyToSession(group, accountId, contents.session as unknown as ExtensionSessionLike)
        : Promise.resolve();
      const ready = extensionSetup
        .catch((error) => { console.warn(`Extensões de ${group?.name ?? "grupo"}:`, error); })
        .then(() => loadGamePage(contents, url));
      void ready.catch(() => {});
      let closePromise: Promise<void> | undefined;

      return {
        ready,
        getProcessId: () => isAlive() ? contents.getOSProcessId() : null,
        getWebContentsId: () => isAlive() ? contents.id : null,
        show: () => {
          if (!isAlive()) return;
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
        focus: () => { if (isAlive()) contents.focus(); },
        claimPokeIdlePass: async (keepPassOpen) => {
          if (!isAlive() || !isPokeIdleUrl(contents.getURL())) return "not-ready";
          contents.setBackgroundThrottling(false);
          try {
            return await contents.executeJavaScript(pokeIdlePassClaimScript(keepPassOpen));
          } finally {
            if (isAlive()) contents.setBackgroundThrottling(backgroundThrottlingEnabled);
          }
        },
        setPokeIdleAutoHuntMode: (mode) => applyPokeIdleAutoHuntMode(mode),
        setGrandLineAutoEnter: (enabled) => applyGrandLineAutoEnter(enabled),
        close: () => {
          if (closePromise) return closePromise;
          for (const popup of popups) if (!popup.isDestroyed()) popup.destroy();
          if (attached && !owner.isDestroyed()) owner.contentView.removeChildView(view);
          attached = false;
          if (contents.isDestroyed()) return Promise.resolve();
          closePromise = new Promise<void>((resolve, reject) => {
            contents.once("destroyed", resolve);
            try { contents.close({ waitForBeforeUnload: false }); }
            catch (error) {
              contents.removeListener("destroyed", resolve);
              reject(error);
            }
          });
          return closePromise;
        },
        setBackgroundThrottling: (enabled) => {
          if (!isAlive()) return;
          const enteredBackground = enabled && !pokeIdleBackgroundModeEnabled;
          backgroundThrottlingEnabled = enabled;
          contents.setBackgroundThrottling(enabled);
          if (isPokeIdleUrl(url)) pokeIdleBackgroundModeEnabled = enabled;
          // The game may have changed its own settings since the last background visit.
          if (isPokeIdleUrl(url) && enteredBackground) applyPokeIdleMode();
          if (isGrandLine && !enabled) applyGrandLineLightMode(false);
        },
        setBounds: (bounds) => { if (isAlive()) view.setBounds(bounds); },
        setGameMode: (mode) => {
          if (!isAlive()) return;
          if (isPokeIdleUrl(url) && isPokeIdleMode(mode)) {
            if (gameMode === mode) {
              if (pokeIdleModeNeedsReload && pokeIdleBackgroundModeEnabled) applyPokeIdleMode();
              return;
            }
            // The manager sends a mode only after this session leaves the foreground.
            gameMode = mode;
            if (pokeIdleBackgroundModeEnabled || mode === "scene") applyPokeIdleMode();
            return;
          }
          if (isGrandLine && mode === "light") applyGrandLineLightMode(true);
        },
      };
    },
  };
}

