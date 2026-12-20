const assert = require('node:assert/strict');
const { mkdtempSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { app, BrowserWindow } = require('electron');
const { createServer } = require('node:http');
const { createGameViewFactory, bindGameViewLifetime } = require('../dist/main/games/game-view-factory.js');
const { GameSessionManager } = require('../dist/main/games/game-session-manager.js');

app.setPath('userData', mkdtempSync(join(tmpdir(), 'idle-francis-shutdown-check-')));
app.disableHardwareAcceleration();
const duringLoad = process.argv.includes('--during-load');
const forceDestroy = process.argv.includes('--force-destroy');
app.on('window-all-closed', () => {});
const timeout = setTimeout(() => { console.error('FAIL: shutdown timed out'); app.exit(1); }, 15000);
process.once('uncaughtException', (error) => {
  console.error(`FAIL: ${error.stack}`);
  app.exit(1);
});

app.whenReady().then(async () => {
  const server = createServer((_request, response) => response.end('<!doctype html><title>Fixture</title>'));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = `http://127.0.0.1:${server.address().port}/`;
  const owner = new BrowserWindow({ show: false });
  const handles = [];
  const realFactory = createGameViewFactory(owner, () => ({ x: 0, y: 0, width: 800, height: 600 }));
  const manager = new GameSessionManager({
    create(input) {
      const handle = realFactory.create(input);
      handles.push(handle);
      return handle;
    },
  });
  bindGameViewLifetime(owner, manager);
  manager.start('group', { id: 'shutdown-first', name: 'First' }, url);
  manager.start('group', { id: 'shutdown-second', name: 'Second' }, url);
  const loads = ['shutdown-first', 'shutdown-second'].map(id => manager.waitUntilLoaded(id));
  const loadingResults = Promise.allSettled(loads);
  if (!duringLoad) await Promise.all(loads);
  const activeContents = owner.contentView.children[0].webContents;
  if (forceDestroy) owner.destroy();
  else owner.close();
  if (!activeContents.isDestroyed()) activeContents.close({ waitForBeforeUnload: false });
  await new Promise(resolve => setTimeout(resolve, 100));
  const results = await loadingResults;
  if (duringLoad) assert.equal(results.every(result => result.status === 'rejected'), true);
  for (const handle of handles) {
    handle.show();
    handle.hide();
    handle.focus();
    handle.setBounds({ x: 0, y: 0, width: 600, height: 400 });
    handle.setBackgroundThrottling(true);
    handle.close();
  }
  assert.deepEqual(manager.snapshot(), []);
  manager.dispose();
  manager.selectGroup('group');
  manager.updateBounds({ x: 0, y: 0, width: 600, height: 400 });
  assert.throws(() => manager.start('group', { id: 'late-start', name: 'Late' }, url), /encerrado/);
  assert.equal(owner.isDestroyed(), true);
  server.close();
  clearTimeout(timeout);
  console.log(`PASS: ${duringLoad ? 'closing while loading' : forceDestroy ? 'destroying the window' : 'closing loaded sessions'} does not access destroyed objects`);
}).then(() => app.exit(0)).catch(error => {
  console.error(`FAIL: ${error.stack}`);
  clearTimeout(timeout);
  app.exit(1);
});
