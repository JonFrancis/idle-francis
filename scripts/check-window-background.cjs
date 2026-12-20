const assert = require('node:assert/strict');
const { accessSync } = require('node:fs');
const { join } = require('node:path');
const { app, BrowserWindow, Menu, Tray, nativeImage } = require('electron');
const { bindWindowsBackgroundBehavior } = require('../dist/main/runtime/windows-background.js');
const { bindGameViewLifetime } = require('../dist/main/games/game-view-factory.js');
const { GameSessionManager } = require('../dist/main/games/game-session-manager.js');

const profile = process.env.IDLE_FRANCIS_TEST_PROFILE;
if (!profile) throw new Error('IDLE_FRANCIS_TEST_PROFILE is required');
accessSync(profile);
app.setPath('userData', profile);
app.disableHardwareAcceleration();
app.on('window-all-closed', () => {});

const timeout = setTimeout(() => {
  console.error('FAIL: Windows background check timed out');
  app.exit(1);
}, 15000);
let quitting = false;
let tray;
app.on('before-quit', () => { quitting = true; });

const waitFor = (emitter, event) => new Promise(resolve => emitter.once(event, (...args) => resolve(args)));

app.whenReady().then(async () => {
  const icon = nativeImage.createFromPath(join(__dirname, '..', 'src', 'assets', 'idle-francis-tray.png'));
  assert.equal(icon.isEmpty(), false, 'tray icon should load');
  tray = new Tray(icon);
  tray.setToolTip('Idle Francis — sessões de jogo em segundo plano');
  tray.setContextMenu(Menu.buildFromTemplate([{ label: 'Abrir Idle Francis' }, { label: 'Sair' }]));

  const window = new BrowserWindow({ show: false });
  const backgroundStates = [];
  bindWindowsBackgroundBehavior({
    minimize: listener => window.on('minimize', listener),
    restore: listener => window.on('restore', listener),
    close: listener => window.on('close', listener),
    hide: () => window.hide(),
  }, backgrounded => backgroundStates.push(backgrounded), () => quitting);
  const sessionManager = new GameSessionManager({
    create({ onClosed }) {
      return {
        show() {},
        hide() {},
        focus() {},
        close: onClosed,
        setBackgroundThrottling() {},
        setBounds() {},
        setGameMode() {},
      };
    },
  });
  const account = { id: 'background-test-account', name: 'Conta de teste' };
  sessionManager.start('background-test-group', account, 'https://example.com');
  bindGameViewLifetime(window, sessionManager);

  window.show();
  const minimized = waitFor(window, 'minimize');
  window.minimize();
  await minimized;
  assert.equal(backgroundStates.at(-1), true, 'minimizing should put game views in background mode');

  const restored = waitFor(window, 'restore');
  window.restore();
  await restored;
  assert.equal(backgroundStates.at(-1), false, 'restoring should return game views to foreground mode');

  const closed = waitFor(window, 'close');
  window.close();
  await closed;
  assert.equal(window.isDestroyed(), false, 'closing the window should keep the app alive');
  assert.equal(window.isVisible(), false, 'closing the window should hide it');
  assert.equal(backgroundStates.at(-1), true, 'hiding the window should put game views in background mode');
  assert.equal(sessionManager.status(account.id), 'running', 'closing to tray should preserve game sessions');

  sessionManager.setBackgrounded(false);
  window.show();
  window.focus();
  assert.equal(sessionManager.selectedAccountId(), account.id, 'reopening should restore the selected account');
  assert.equal(sessionManager.start('background-test-group', account, 'https://example.com').status, 'running',
    'the account selection action should still work after reopening');

  clearTimeout(timeout);
  console.log('PASS: tray icon loads; minimize, restore, close, reopen, and account selection preserve sessions');
  tray.destroy();
  app.quit();
}).catch(error => {
  console.error(`FAIL: ${error.stack}`);
  clearTimeout(timeout);
  tray?.destroy();
  app.exit(1);
});
