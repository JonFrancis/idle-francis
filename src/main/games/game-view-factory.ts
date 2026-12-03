import { BrowserWindow, WebContentsView, type WebContents } from "electron";
import type { GameViewBounds, GameWindowFactory } from "./game-session-manager.js";
import { getGameIntegration, isAllowedGameNavigation, isAllowedGamePopup, isPokeIdleMode } from "./integrations.js";
import { loadGamePage } from "./load-game-page.js";

function isPokeIdleUrl(url: string): boolean {
  return getGameIntegration(url)?.id === "pokeidle";
}

const POKEIDLE_MODE_FLAGS = {
  scene: { "cfg-otimizado": "0", "cfg-economia": "0", "cfg-ultra": "0" },
  optimized: { "cfg-otimizado": "1", "cfg-economia": "0", "cfg-ultra": "0" },
  economy: { "cfg-otimizado": "0", "cfg-economia": "1", "cfg-ultra": "0" },
  ultra: { "cfg-otimizado": "0", "cfg-economia": "0", "cfg-ultra": "1" },
} as const;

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

export function createGameViewFactory(owner: BrowserWindow, getBounds: (window: BrowserWindow) => GameViewBounds): GameWindowFactory {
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
      const ready = loadGamePage(view.webContents, url);
      void ready.catch(() => {});

      return {
        ready,
        show: () => {
          if (!attached) {
            owner.contentView.addChildView(view);
            attached = true;
          }
          view.setBounds(getBounds(owner));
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

