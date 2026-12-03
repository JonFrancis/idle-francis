import { app, BrowserWindow, ipcMain } from "electron";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { hostLabel, identifyHost } from "./host-kind.js";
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
app.setName("Idle Francis");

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

app.whenReady().then(async () => {
  await mkdir(app.getPath("userData"), { recursive: true });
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
