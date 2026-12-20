const assert = require('node:assert/strict');
const { mkdtempSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { randomUUID } = require('node:crypto');
const { createServer } = require('node:http');
const { app, BrowserWindow } = require('electron');
const { createGameViewFactory } = require('../dist/main/games/game-view-factory.js');
const { GameSessionManager } = require('../dist/main/games/game-session-manager.js');
const { RuntimeCoordinator } = require('../dist/main/runtime/runtime-coordinator.js');

// The real Electron view loads a loopback fixture, never user data.
app.setPath('userData', mkdtempSync(join(tmpdir(), 'idle-francis-load-check-')));
app.disableHardwareAcceleration();
const live = process.argv.includes('--live');
const timeout = setTimeout(() => { console.error('FAIL: navigation did not finish'); app.exit(1); }, live ? 45000 : 15000);
const cancelled = process.argv.includes('--cancel');
const networkFailure = process.argv.includes('--network');

app.whenReady().then(async () => {
  const owner = new BrowserWindow({ show: false, webPreferences: { sandbox: true } });
  const id = `load-check-${randomUUID()}`;
  const server = createServer((request, response) => {
    if (networkFailure) { response.destroy(); return; }
    response.writeHead(200, { 'Content-Type': 'text/html', 'Cache-Control': 'no-store' });
    if (request.url === '/app') {
      response.write('<!doctype html><html><head>' + ' '.repeat(4096));
      setTimeout(() => response.end('</head><body>Initial document</body></html>'), 700);
    } else {
      response.end('<!doctype html><title>Game fixture loaded</title><p>Login fixture</p>');
    }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = live ? 'https://pokeidle.io/app' : `http://127.0.0.1:${server.address().port}/app`;
  const manager = new GameSessionManager(createGameViewFactory(owner, () => ({ x: 0, y: 0, width: 800, height: 600 })));
  const runtime = new RuntimeCoordinator('windows', {
    async start() {
      manager.start('group', { id, name: 'Fixture' }, url);
      const contents = owner.contentView.children[0].webContents;
      if (!live) server.once('request', () => {
        if (cancelled) contents.stop();
        else void contents.loadURL(url.replace('/app', '/login')).catch(() => {});
      });
      try { await manager.waitUntilLoaded(id); }
      catch (error) { manager.stop(id); throw error; }
    },
    async stop() { manager.stop(id); },
  });
  runtime.registerSession({ id, kind: 'game', label: 'Fixture' });
  try {
    if (cancelled || networkFailure) {
      await assert.rejects(runtime.startSession(id), cancelled ? /ERR_ABORTED|ERR_FAILED|cancelado|\(-3\)/ : /ERR_EMPTY_RESPONSE|ERR_CONNECTION_RESET/);
      assert.equal(runtime.snapshot().sessions[0].status, 'failed');
      assert.equal(manager.status(id), 'stopped');
      console.log(`PASS: ${cancelled ? 'cancelled navigation without a replacement' : 'network failure'} does not appear as an open account`);
    } else {
      await runtime.startSession(id);
      assert.equal(runtime.snapshot().sessions[0].status, 'running');
      if (!live) assert.equal(new URL(owner.contentView.children[0].webContents.getURL()).pathname, '/login');
      console.log(live ? 'PASS: public PokéIdle entry loaded in an isolated browser (no login performed)' : 'PASS: account:start survives a replaced navigation and keeps the final page open');
    }
  } finally {
    manager.stop(id);
    owner.destroy();
    server.close();
    clearTimeout(timeout);
  }
}).then(() => app.exit(0)).catch((error) => {
  console.error(`FAIL: account:start: ${error.message}`);
  clearTimeout(timeout);
  app.exit(1);
});
