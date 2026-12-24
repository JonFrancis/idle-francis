import assert from "node:assert/strict";
import test from "node:test";
import { GameSessionManager, type GameWindowFactory, type GameWindowHandle } from "../src/main/games/game-session-manager.js";

test("account sessions stay running while group focus hides them and global economy throttles inactive views", async () => {
  const created: Array<{ accountId: string; groupId: string; partition: string; url: string }> = [];
  const handles = new Map<string, { visible: boolean; throttled: boolean; mode: string; handle: GameWindowHandle }>();
  const factory: GameWindowFactory = {
    create(input) {
      created.push({ accountId: input.accountId, groupId: input.groupId, partition: input.partition, url: input.url });
      const state = { visible: false, throttled: true, mode: "", handle: undefined as unknown as GameWindowHandle };
      state.handle = {
        show() { state.visible = true; },
        hide() { state.visible = false; },
        focus() {},
        close: input.onClosed,
        setBackgroundThrottling(enabled) { state.throttled = enabled; },
        setBounds() {},
        setGameMode(mode) { state.mode = mode; },
      };
      handles.set(input.accountId, state);
      return state.handle;
    },
  };
  const sessions = new GameSessionManager(factory);
  assert.equal(sessions.selectedAccountId(), null);

  sessions.start("group-1", { id: "account-1", name: "Main" }, "https://example.com");
  sessions.start("group-2", { id: "account-2", name: "Alt" }, "https://example.com");
  assert.equal(sessions.selectedAccountId(), "account-2");
  sessions.selectGroup("group-1");
  assert.equal(sessions.selectedAccountId(), "account-1");

  assert.equal(created.length, 2);
  const [first, second] = created;
  assert.ok(first && second);
  assert.notEqual(first.partition, second.partition);
  assert.deepEqual(sessions.snapshot(), [
    { accountId: "account-1", groupId: "group-1", status: "running" },
    { accountId: "account-2", groupId: "group-2", status: "running" },
  ]);
  assert.equal(handles.get("account-1")?.visible, true);
  assert.equal(handles.get("account-2")?.visible, false);
  assert.equal(handles.get("account-2")?.throttled, true);
  assert.equal(handles.get("account-1")?.mode, "ultra");
  assert.equal(handles.get("account-2")?.mode, "ultra");

  sessions.start("group-2", { id: "account-2", name: "Alt" }, "https://example.com");
  assert.equal(sessions.selectedAccountId(), "account-2");
  sessions.start("group-1", { id: "account-1", name: "Main" }, "https://example.com");
  assert.equal(sessions.selectedAccountId(), "account-1");
  assert.equal(created.length, 2);
  assert.equal(handles.get("account-1")?.mode, "ultra");

  sessions.setOccluded(true);
  assert.equal(handles.get("account-1")?.visible, false);
  assert.equal(handles.get("account-1")?.mode, "ultra");
  sessions.setOccluded(false);
  assert.equal(handles.get("account-1")?.visible, true);

  sessions.setBackgrounded(true);
  assert.equal(sessions.selectedAccountId(), null);
  assert.equal(handles.get("account-1")?.visible, false);
  assert.equal(handles.get("account-1")?.mode, "ultra");
  sessions.setBackgrounded(false);
  assert.equal(sessions.selectedAccountId(), "account-1");
  assert.equal(handles.get("account-1")?.visible, true);

  sessions.setGlobalEconomy(false);
  assert.equal(handles.get("account-2")?.throttled, false);
  assert.equal(handles.get("account-2")?.mode, "ultra");

  await sessions.stop("account-1");
  assert.equal(sessions.selectedAccountId(), null);
  assert.equal(sessions.status("account-1"), "stopped");
  assert.equal(sessions.status("account-2"), "running");
  assert.equal(handles.size, 2);
  sessions.selectGroup("group-2");
  assert.equal(sessions.selectedAccountId(), "account-2");
  sessions.dispose();
  assert.equal(sessions.selectedAccountId(), null);
});

test("an occluded selected account receives its background economy mode", () => {
  const state = { visible: false, throttled: false, mode: "" };
  const modeChanges: string[] = [];
  const sessions = new GameSessionManager({
    create() {
      return {
        show() { state.visible = true; },
        hide() { state.visible = false; },
        focus() {},
        close() {},
        setBackgroundThrottling(enabled) { state.throttled = enabled; },
        setBounds() {},
        setGameMode(mode) { state.mode = mode; modeChanges.push(mode); },
      };
    },
  });

  sessions.start("pokeidle", { id: "pokeidle-account", name: "Principal", backgroundMode: "economy" }, "https://pokeidle.io/");
  assert.equal(state.visible, true);
  assert.equal(state.mode, "");
  assert.deepEqual(modeChanges, []);

  sessions.setOccluded(true);

  assert.equal(state.visible, false);
  assert.equal(state.throttled, true);
  assert.equal(state.mode, "economy");
  assert.deepEqual(modeChanges, ["economy"]);

  sessions.setOccluded(false);
  assert.equal(state.visible, true);
  assert.equal(state.throttled, false);
  assert.equal(state.mode, "economy");
  assert.deepEqual(modeChanges, ["economy"]);
  sessions.dispose();
});

test("Grand Line accounts receive Light each time they leave the foreground", () => {
  const modes: string[] = [];
  const sessions = new GameSessionManager({
    create() {
      return {
        show() {}, hide() {}, focus() {}, close() {},
        setBackgroundThrottling() {}, setBounds() {}, setGameMode(mode) { modes.push(mode); },
      };
    },
  });
  sessions.start("grand-line", { id: "grand-line-account", name: "Principal" }, "https://grandline.idleverse.online/play/");
  assert.deepEqual(modes, []);

  sessions.setWindowFocused(false);
  sessions.setWindowFocused(true);
  sessions.setWindowFocused(false);
  assert.deepEqual(modes, ["light", "light"]);
  sessions.dispose();
});

test("audio mute is independent per account and is restored when its session starts", () => {
  const muted = new Map<string, boolean>();
  const sessions = new GameSessionManager({
    create(input) {
      return {
        show() {}, hide() {}, focus() {}, close() {},
        setBackgroundThrottling() {}, setBounds() {}, setGameMode() {},
        setAudioMuted(value) { muted.set(input.accountId, value); },
      };
    },
  });
  sessions.setAccountAudioMuted("muted-account", true);
  sessions.start("group", { id: "muted-account", name: "Mutada" }, "https://example.com");
  sessions.start("group", { id: "audible-account", name: "Com som" }, "https://example.com");
  assert.equal(sessions.isAccountAudioMuted("muted-account"), true);
  assert.equal(muted.get("muted-account"), true);
  assert.equal(muted.get("audible-account"), false);

  sessions.setAccountAudioMuted("muted-account", false);
  assert.equal(sessions.isAccountAudioMuted("muted-account"), false);
  assert.equal(muted.get("muted-account"), false);
  sessions.dispose();
});

test("the chosen PokéIdle Hunt criterion reaches a running account session", () => {
  const modes: string[] = [];
  const sessions = new GameSessionManager({
    create() {
      return {
        show() {},
        hide() {},
        focus() {},
        close() {},
        setBackgroundThrottling() {},
        setBounds() {},
        setGameMode() {},
        setPokeIdleAutoHuntMode(mode) { modes.push(mode); },
      };
    },
  });

  sessions.setPokeIdleAutoHuntModes(new Map([["pokeidle-account", "outland"]]));
  sessions.start(
    "pokeidle-group",
    { id: "pokeidle-account", name: "Outland", autoHuntMode: "outland" },
    "https://pokeidle.io/",
  );
  sessions.setPokeIdleAutoHuntModes(new Map([["another-account", "gold"]]));
  sessions.setPokeIdleAutoHuntModes(new Map([["pokeidle-account", "manual"]]));

  assert.deepEqual(modes, ["outland", "manual"]);
  sessions.dispose();
});

test("daily checks temporarily run background PokéIdle sessions in scene mode", () => {
  const state = { throttled: true, mode: "", focused: false };
  const sessions = new GameSessionManager({
    create() {
      return {
        show() {}, hide() {}, focus() { state.focused = true; }, close() {},
        setBackgroundThrottling(value) { state.throttled = value; },
        setBounds() {}, setGameMode(value) { state.mode = value; },
      };
    },
  });
  sessions.setBackgrounded(true);
  sessions.setHuntCheckActive("account", true);
  sessions.start("group", { id: "account", name: "Account" }, "https://pokeidle.io/");
  assert.deepEqual(state, { throttled: false, mode: "scene", focused: false });
  sessions.setHuntCheckActive("account", false);
  assert.deepEqual(state, { throttled: true, mode: "ultra", focused: false });
  sessions.dispose();
});

test("Valor Idle login status is scoped to its session and cleared when a summary arrives", () => {
  const handle: GameWindowHandle = {
    getWebContentsId: () => 42,
    show() {},
    hide() {},
    focus() {},
    close() {},
    setBackgroundThrottling() {},
    setBounds() {},
    setGameMode() {},
  };
  const sessions = new GameSessionManager({ create: () => handle });
  sessions.start("valor-group", { id: "valor-account", name: "Valor" }, "https://valoridle.com.br/");

  assert.equal(sessions.reportValorIdleStatus("valor-account", 42, "login-required"), true);
  assert.equal(sessions.valorIdleStatus("valor-account"), "login-required");
  assert.equal(sessions.reportValorIdleSummary("valor-account", 42, {
    heroes: [],
    chests: [
      { type: "branco", count: 0 },
      { type: "azul", count: 0 },
      { type: "dourado", count: 0 },
      { type: "vermelho", count: 0 },
      { type: "masmorra", count: 0 },
    ],
  }), true);
  assert.equal(sessions.valorIdleStatus("valor-account"), null);

  sessions.dispose();
});
