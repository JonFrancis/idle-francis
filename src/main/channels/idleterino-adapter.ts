import { app, BrowserWindow, ipcMain, Notification, session, shell } from "electron";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { sumWorkingSetMiB } from "../process-memory.js";

type Platform = "twitch" | "kick";
type ChannelModule = {
  start(): void;
  stop(): void;
  loadConfig(): void;
  setupSession(): void;
  setMain(window: BrowserWindow): void;
  snapshot(): unknown;
  partition: string;
};
type ChannelConfig = { enabled: Record<Platform, boolean>; accounts: Record<Platform, number> };

const defaults: ChannelConfig = { enabled: { twitch: true, kick: true }, accounts: { twitch: 1, kick: 1 } };
const platforms: Platform[] = ["twitch", "kick"];
const accountCount = (value: unknown) => Math.max(1, Math.min(4, Number.isFinite(Number(value)) ? Math.floor(Number(value)) : 1));

export class IdleterinoChannels {
  private readonly modules = new Map<string, ChannelModule>();
  private readonly trusted = new Map<string, (url: string) => boolean>();
  private readonly configPath = join(app.getPath("userData"), "channels.json");
  private config: ChannelConfig = structuredClone(defaults);
  private window: BrowserWindow | undefined;
  private quitting = false;
  private queue: Promise<unknown> = Promise.resolve();
  private memoryMetrics: ReturnType<typeof app.getAppMetrics> = [];
  private memoryMetricsAt = 0;

  constructor(private readonly originalUserAgent: string, private readonly isOpenAtLogin: () => boolean, private readonly updateTray: () => void) {}

  async initialize(): Promise<void> {
    try {
      const saved = JSON.parse(await readFile(this.configPath, "utf8")) as Partial<ChannelConfig>;
      for (const platform of platforms) {
        this.config.enabled[platform] = saved.enabled?.[platform] !== false;
        this.config.accounts[platform] = accountCount(saved.accounts?.[platform]);
      }
    } catch { /* First run uses Idleterino defaults. */ }

    app.on("web-contents-created", (_event, contents) => {
      const entry = () => [...this.trusted.entries()].find(([partition]) => contents.session === session.fromPartition(partition));
      contents.setWindowOpenHandler(({ url }) => {
        const match = entry();
        return match?.[1](url) ? {
          action: "allow",
          overrideBrowserWindowOptions: { width: 600, height: 760, autoHideMenuBar: true, webPreferences: { partition: match[0] } },
        } : { action: "deny" };
      });
      contents.on("will-navigate", (event, url) => {
        const match = entry();
        if (match && !match[1](url)) event.preventDefault();
      });
    });

    ipcMain.handle("channels:summary", () => this.summary());
    ipcMain.handle("channels:configure", async (_event, platform: Platform, changes: { enabled?: boolean; accounts?: number }) => {
      if (!platforms.includes(platform) || !changes || typeof changes !== "object") throw new Error("Configuração de canal inválida.");
      if (changes.enabled !== undefined && typeof changes.enabled !== "boolean") throw new Error("Estado inválido.");
      if (changes.accounts !== undefined && (!Number.isInteger(changes.accounts) || changes.accounts < 1 || changes.accounts > 4)) throw new Error("Use de 1 a 4 contas.");
      this.config.enabled[platform] = changes.enabled ?? this.config.enabled[platform];
      this.config.accounts[platform] = changes.accounts ?? this.config.accounts[platform];
      await this.save();
      this.reconcile(platform);
      return this.summary();
    });

    for (const platform of platforms) this.reconcile(platform);
  }

  private async save(): Promise<void> {
    await mkdir(app.getPath("userData"), { recursive: true });
    await writeFile(this.configPath, JSON.stringify(this.config, null, 2));
  }

  private create(platform: Platform, account: number): ChannelModule {
    const namespace = account === 1 ? platform : `${platform}${account}`;
    const existing = this.modules.get(namespace);
    if (existing) return existing;
    const common = {
      send: (channel: string, payload: unknown) => {
        if (this.window && !this.window.isDestroyed()) this.window.webContents.send(channel, payload);
      },
      notify: (title: string, body: string, onClick?: () => void) => {
        if (!Notification.isSupported()) return;
        const notice = new Notification({ title, body });
        if (onClick) notice.on("click", onClick);
        notice.show();
      },
      showMain: () => this.open(),
      quit: () => app.quit(),
      updateTray: () => this.updateTray(),
      isOpenAtLogin: () => this.isOpenAtLogin(),
      registerTrust: (partition: string, check: (url: string) => boolean) => this.trusted.set(partition, check),
      openOutside: (url: string) => { if (url.startsWith("https://")) void shell.openExternal(url); },
      originalUA: this.originalUserAgent,
      aoCelular: {},
      celularAtivo: () => false,
      umPorVez: <T>(action: () => Promise<T>): Promise<T> => {
        const result = this.queue.then(action, action);
        this.queue = result.catch(() => {});
        return result;
      },
      conta: account,
      memoryForWindows: (windows: BrowserWindow[]) => {
        if (Date.now() - this.memoryMetricsAt >= 1000) {
          this.memoryMetrics = app.getAppMetrics();
          this.memoryMetricsAt = Date.now();
        }
        const processIds = windows.filter((window) => !window.isDestroyed())
          .map((window) => window.webContents.getOSProcessId());
        return sumWorkingSetMiB(this.memoryMetrics, processIds);
      },
    };
    // The vendored modules register their own namespaced IPC handlers.
    const factory = require(join(app.getAppPath(), "src", "vendor", "idleterino", "platforms", `${platform}.js`)) as (context: typeof common) => ChannelModule;
    const module = factory(common);
    module.loadConfig();
    module.setupSession();
    if (platform === "kick") session.fromPartition(module.partition).setUserAgent(this.originalUserAgent);
    if (this.window) module.setMain(this.window);
    this.modules.set(namespace, module);
    return module;
  }

  private reconcile(platform: Platform): void {
    for (let account = 1; account <= this.config.accounts[platform]; account++) {
      const module = this.create(platform, account);
      if (this.config.enabled[platform]) module.start();
      else module.stop();
    }
    for (let account = this.config.accounts[platform] + 1; account <= 4; account++) {
      this.modules.get(`${platform}${account}`)?.stop();
    }
    this.updateTray();
  }

  summary() {
    return {
      config: this.config,
      states: Object.fromEntries([...this.modules].filter(([name]) => {
        const platform = name.startsWith("twitch") ? "twitch" : "kick";
        const account = Number(name.slice(platform.length)) || 1;
        return account <= this.config.accounts[platform];
      }).map(([name, module]) => [name, module.snapshot()])),
    };
  }

  open(): void {
    if (this.window && !this.window.isDestroyed()) {
      this.window.show();
      this.window.focus();
      return;
    }
    const window = new BrowserWindow({
      width: 1150, height: 780, minWidth: 800, minHeight: 600, autoHideMenuBar: true,
      backgroundColor: "#101319",
      webPreferences: { preload: join(__dirname, "channels-preload.js"), contextIsolation: true, nodeIntegration: false, sandbox: true },
    });
    window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    window.webContents.on("will-navigate", (event, url) => {
      if (!url.startsWith("file://")) event.preventDefault();
    });
    window.on("close", (event) => { if (!this.quitting) { event.preventDefault(); window.hide(); } });
    window.once("closed", () => { if (this.window === window) this.window = undefined; });
    this.window = window;
    for (const module of this.modules.values()) module.setMain(window);
    void window.loadFile(join(app.getAppPath(), "src", "channels", "index.html"));
  }

  dispose(): void {
    this.quitting = true;
    for (const module of this.modules.values()) module.stop();
  }
}
