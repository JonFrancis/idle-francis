const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const Module = require("node:module");
const vm = require("node:vm");
const { join } = require("node:path");
const { tmpdir } = require("node:os");
const { mkdtempSync, rmSync } = require("node:fs");

const views = [];
class Contents extends EventEmitter {
  constructor() {
    super();
    this.url = "";
    this.storage = new Map();
    this.runtimeUltra = false;
    this.reloads = 0;
    this.session = { setPermissionRequestHandler() {}, setPermissionCheckHandler() {}, setDevicePermissionHandler() {} };
  }
  isDestroyed() { return false; }
  getURL() { return this.url; }
  isLoadingMainFrame() { return false; }
  setWindowOpenHandler() {}
  setBackgroundThrottling() {}
  focus() {}
  loadURL(url) {
    this.url = url;
    this.runtimeUltra = this.storage.get("cfg-ultra") === "1";
    this.emit("did-finish-load");
    return Promise.resolve();
  }
  executeJavaScript(script) {
    if (!script.includes("const wanted =")) return Promise.resolve(null);
    const storage = this.storage;
    const changed = vm.runInNewContext(script, { localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
    } });
    if (this.holdResult) return new Promise((resolve) => { this.releaseResult = () => resolve(changed); });
    return Promise.resolve(changed);
  }
  reload() {
    this.reloads++;
    this.runtimeUltra = this.storage.get("cfg-ultra") === "1";
    this.emit("did-finish-load");
  }
  close() { this.emit("destroyed"); }
}
class View {
  constructor() { this.webContents = new Contents(); views.push(this); }
  setBackgroundColor() {}
  setBounds() {}
}
const originalLoad = Module._load;
Module._load = function (request, ...args) {
  if (request === "electron") return { WebContentsView: View };
  return originalLoad.call(this, request, ...args);
};
let gamesDirectory = join(__dirname, "..", "dist", "main", "games");
if (process.argv[2]) {
  const directory = mkdtempSync(join(tmpdir(), "idle-francis-background-check-"));
  process.once("exit", () => rmSync(directory, { recursive: true, force: true }));
  require("@electron/asar").extractAll(process.argv[2], directory);
  gamesDirectory = join(directory, "dist", "main", "games");
}
const { createGameViewFactory } = require(join(gamesDirectory, "game-view-factory.js"));
const { GameSessionManager } = require(join(gamesDirectory, "game-session-manager.js"));
const owner = {
  isDestroyed: () => false,
  contentView: { addChildView() {}, removeChildView() {} },
};
const manager = new GameSessionManager(createGameViewFactory(owner, () => ({ x: 0, y: 0, width: 800, height: 600 })));

(async () => {
  const url = "https://pokeidle.io/app";
  manager.start("group", { id: "a", name: "A" }, url);
  await manager.waitUntilLoaded("a");
  const a = views[0].webContents;
  a.holdResult = true;
  manager.start("group", { id: "b", name: "B" }, url);
  assert.equal(a.storage.get("cfg-ultra"), "1");
  assert.ok(a.releaseResult);
  manager.start("group", { id: "a", name: "A" }, url);
  a.holdResult = false;
  a.releaseResult();
  await new Promise(setImmediate);
  manager.start("group", { id: "b", name: "B" }, url);
  await new Promise(setImmediate);
  assert.equal(a.runtimeUltra, true, "a background account must actually run in Ultra after a rapid focus change");
  console.log("PASS: background PokéIdle enters Ultra after rapid focus changes");
  manager.dispose();
})().catch((error) => { console.error(error); process.exitCode = 1; });
