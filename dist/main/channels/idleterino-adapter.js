"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.IdleterinoChannels = void 0;
const electron_1 = require("electron");
const promises_1 = require("node:fs/promises");
const node_path_1 = require("node:path");
const process_memory_js_1 = require("../process-memory.js");
const defaults = { enabled: { twitch: true, kick: true }, accounts: { twitch: 1, kick: 1 } };
const platforms = ["twitch", "kick"];
const accountCount = (value) => Math.max(1, Math.min(4, Number.isFinite(Number(value)) ? Math.floor(Number(value)) : 1));
class IdleterinoChannels {
    originalUserAgent;
    isOpenAtLogin;
    updateTray;
    modules = new Map();
    trusted = new Map();
    configPath = (0, node_path_1.join)(electron_1.app.getPath("userData"), "channels.json");
    config = structuredClone(defaults);
    window;
    quitting = false;
    queue = Promise.resolve();
    memoryMetrics = [];
    memoryMetricsAt = 0;
    constructor(originalUserAgent, isOpenAtLogin, updateTray) {
        this.originalUserAgent = originalUserAgent;
        this.isOpenAtLogin = isOpenAtLogin;
        this.updateTray = updateTray;
    }
    async initialize() {
        try {
            const saved = JSON.parse(await (0, promises_1.readFile)(this.configPath, "utf8"));
            for (const platform of platforms) {
                this.config.enabled[platform] = saved.enabled?.[platform] !== false;
                this.config.accounts[platform] = accountCount(saved.accounts?.[platform]);
            }
        }
        catch { /* First run uses Idleterino defaults. */ }
        electron_1.app.on("web-contents-created", (_event, contents) => {
            const entry = () => [...this.trusted.entries()].find(([partition]) => contents.session === electron_1.session.fromPartition(partition));
            contents.setWindowOpenHandler(({ url }) => {
                const match = entry();
                return match?.[1](url) ? {
                    action: "allow",
                    overrideBrowserWindowOptions: { width: 600, height: 760, autoHideMenuBar: true, webPreferences: { partition: match[0] } },
                } : { action: "deny" };
            });
            contents.on("will-navigate", (event, url) => {
                const match = entry();
                if (match && !match[1](url))
                    event.preventDefault();
            });
        });
        electron_1.ipcMain.handle("channels:summary", () => this.summary());
        electron_1.ipcMain.handle("channels:configure", async (_event, platform, changes) => {
            if (!platforms.includes(platform) || !changes || typeof changes !== "object")
                throw new Error("Configuração de canal inválida.");
            if (changes.enabled !== undefined && typeof changes.enabled !== "boolean")
                throw new Error("Estado inválido.");
            if (changes.accounts !== undefined && (!Number.isInteger(changes.accounts) || changes.accounts < 1 || changes.accounts > 4))
                throw new Error("Use de 1 a 4 contas.");
            this.config.enabled[platform] = changes.enabled ?? this.config.enabled[platform];
            this.config.accounts[platform] = changes.accounts ?? this.config.accounts[platform];
            await this.save();
            this.reconcile(platform);
            return this.summary();
        });
        for (const platform of platforms)
            this.reconcile(platform);
    }
    async save() {
        await (0, promises_1.mkdir)(electron_1.app.getPath("userData"), { recursive: true });
        await (0, promises_1.writeFile)(this.configPath, JSON.stringify(this.config, null, 2));
    }
    create(platform, account) {
        const namespace = account === 1 ? platform : `${platform}${account}`;
        const existing = this.modules.get(namespace);
        if (existing)
            return existing;
        const common = {
            send: (channel, payload) => {
                if (this.window && !this.window.isDestroyed())
                    this.window.webContents.send(channel, payload);
            },
            notify: (title, body, onClick) => {
                if (!electron_1.Notification.isSupported())
                    return;
                const notice = new electron_1.Notification({ title, body });
                if (onClick)
                    notice.on("click", onClick);
                notice.show();
            },
            showMain: () => this.open(),
            quit: () => electron_1.app.quit(),
            updateTray: () => this.updateTray(),
            isOpenAtLogin: () => this.isOpenAtLogin(),
            registerTrust: (partition, check) => this.trusted.set(partition, check),
            openOutside: (url) => { if (url.startsWith("https://"))
                void electron_1.shell.openExternal(url); },
            originalUA: this.originalUserAgent,
            aoCelular: {},
            celularAtivo: () => false,
            umPorVez: (action) => {
                const result = this.queue.then(action, action);
                this.queue = result.catch(() => { });
                return result;
            },
            conta: account,
            memoryForWindows: (windows) => {
                if (Date.now() - this.memoryMetricsAt >= 1000) {
                    this.memoryMetrics = electron_1.app.getAppMetrics();
                    this.memoryMetricsAt = Date.now();
                }
                const processIds = windows.filter((window) => !window.isDestroyed())
                    .map((window) => window.webContents.getOSProcessId());
                return (0, process_memory_js_1.sumWorkingSetMiB)(this.memoryMetrics, processIds);
            },
        };
        // The vendored modules register their own namespaced IPC handlers.
        const factory = require((0, node_path_1.join)(electron_1.app.getAppPath(), "src", "vendor", "idleterino", "platforms", `${platform}.js`));
        const module = factory(common);
        module.loadConfig();
        module.setupSession();
        if (platform === "kick")
            electron_1.session.fromPartition(module.partition).setUserAgent(this.originalUserAgent);
        if (this.window)
            module.setMain(this.window);
        this.modules.set(namespace, module);
        return module;
    }
    reconcile(platform) {
        for (let account = 1; account <= this.config.accounts[platform]; account++) {
            const module = this.create(platform, account);
            if (this.config.enabled[platform])
                module.start();
            else
                module.stop();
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
    open() {
        if (this.window && !this.window.isDestroyed()) {
            this.window.show();
            this.window.focus();
            return;
        }
        const window = new electron_1.BrowserWindow({
            width: 1150, height: 780, minWidth: 800, minHeight: 600, autoHideMenuBar: true,
            backgroundColor: "#101319",
            webPreferences: { preload: (0, node_path_1.join)(__dirname, "channels-preload.js"), contextIsolation: true, nodeIntegration: false, sandbox: true },
        });
        window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
        window.webContents.on("will-navigate", (event, url) => {
            if (!url.startsWith("file://"))
                event.preventDefault();
        });
        window.on("close", (event) => { if (!this.quitting) {
            event.preventDefault();
            window.hide();
        } });
        window.once("closed", () => { if (this.window === window)
            this.window = undefined; });
        this.window = window;
        for (const module of this.modules.values())
            module.setMain(window);
        void window.loadFile((0, node_path_1.join)(electron_1.app.getAppPath(), "src", "channels", "index.html"));
    }
    dispose() {
        this.quitting = true;
        for (const module of this.modules.values())
            module.stop();
    }
}
exports.IdleterinoChannels = IdleterinoChannels;
//# sourceMappingURL=idleterino-adapter.js.map