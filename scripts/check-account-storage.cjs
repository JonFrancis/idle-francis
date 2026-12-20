const assert = require('node:assert/strict');
const { join } = require('node:path');
const accounts = [
  { id: 'storage-a', group: 'first' },
  { id: 'storage-b', group: 'first' },
  { id: 'storage-c', group: 'second' },
];

// Use the real session manager and view factory against a loopback login fixture.
// Both Electron launches are hidden and share only their temporary test profile.
async function worker() {
  const { app, BrowserWindow } = require('electron');
  const { readFile, writeFile } = require('node:fs/promises');
  const { createGameViewFactory, bindGameViewLifetime } = require('../dist/main/games/game-view-factory.js');
  const { GameSessionManager } = require('../dist/main/games/game-session-manager.js');
  const { mode, profile, url, expectedPath } = JSON.parse(process.env.IDLE_FRANCIS_STORAGE_CHECK);
  assert.ok(['seed', 'verify'].includes(mode));
  app.setPath('userData', profile);
  app.disableHardwareAcceleration();
  const timeout = setTimeout(() => { console.error('FAIL: account storage timed out'); app.exit(1); }, 20_000);
  await app.whenReady();
  const owner = new BrowserWindow({ show: false, webPreferences: { sandbox: true } });
  const manager = new GameSessionManager(createGameViewFactory(owner,
    () => ({ x: 0, y: 0, width: 800, height: 600 })));
  bindGameViewLifetime(owner, manager);
  const expected = mode === 'verify' ? JSON.parse(await readFile(expectedPath, 'utf8')) : {};
  try {
    for (const account of mode === 'seed' ? accounts : [...accounts].reverse()) {
      manager.start(account.group, { id: account.id, name: account.id }, url);
      await manager.waitUntilLoaded(account.id);
      const contents = owner.contentView.children[0].webContents;
      const state = await contents.executeJavaScript(`(async () => {
        const database = await new Promise((resolve, reject) => {
          const opening = indexedDB.open('fixture-login', 1);
          opening.onupgradeneeded = () => opening.result.createObjectStore('login');
          opening.onsuccess = () => resolve(opening.result);
          opening.onerror = () => reject(opening.error);
        });
        const stored = await new Promise((resolve, reject) => {
          const reading = database.transaction('login').objectStore('login').get('token');
          reading.onsuccess = () => resolve(reading.result ?? null);
          reading.onerror = () => reject(reading.error);
        });
        const result = { cookie: window.fixtureToken, local: localStorage.getItem('fixture-login'), indexed: stored };
        if (${JSON.stringify(mode)} === 'seed') {
          localStorage.setItem('fixture-login', window.fixtureToken);
          await new Promise((resolve, reject) => {
            const transaction = database.transaction('login', 'readwrite');
            transaction.objectStore('login').put(window.fixtureToken, 'token');
            transaction.oncomplete = resolve;
            transaction.onerror = () => reject(transaction.error);
          });
        }
        database.close();
        return result;
      })()`);
      if (mode === 'seed') {
        assert.equal(state.local, null, 'New account inherited another account localStorage');
        assert.equal(state.indexed, null, 'New account inherited another account IndexedDB');
        assert.ok(!Object.values(expected).includes(state.cookie), 'Accounts shared a login cookie');
        expected[account.id] = state.cookie;
      } else {
        assert.deepEqual(state, { cookie: expected[account.id], local: expected[account.id], indexed: expected[account.id] },
          `Account ${account.id} lost or exchanged its stored login after restart`);
      }
    }
    // Switching and entering background mode must keep every account alive.
    manager.start(accounts[0].group, { id: accounts[0].id, name: 'First' }, url);
    assert.equal(await owner.contentView.children[0].webContents.executeJavaScript('localStorage.getItem("fixture-login")'), expected[accounts[0].id]);
    const currentPage = owner.contentView.children[0].webContents;
    await currentPage.executeJavaScript('sessionStorage.setItem("reload-fixture", "kept")');
    const reloaded = new Promise(resolve => currentPage.once('did-finish-load', resolve));
    currentPage.reload();
    await reloaded;
    assert.equal(await currentPage.executeJavaScript('sessionStorage.getItem("reload-fixture")'), 'kept',
      'Reloading the same game view lost tab-scoped sessionStorage');
    console.log('PASS: reloading one game view keeps its tab-scoped sessionStorage');
    manager.setBackgrounded(true);
    assert.equal(owner.contentView.children.length, 0);
    assert.ok(manager.snapshot().every(account => account.status === 'running'));
    manager.setBackgrounded(false);
    assert.equal(manager.selectedAccountId(), accounts[0].id);
    if (mode === 'seed') await writeFile(expectedPath, JSON.stringify(expected), { mode: 0o600 });
    owner.close();
    clearTimeout(timeout);
    console.log(`PASS: ${mode === 'seed' ? 'three same-origin accounts keep separate cookies, localStorage and IndexedDB' : 'cookies, localStorage and IndexedDB survive a fresh Electron process for every account'}`);
    // Normal Electron shutdown, without test-only cookie/storage flushing.
    app.quit();
  } catch (error) {
    console.error(error);
    clearTimeout(timeout);
    manager.dispose();
    owner.destroy();
    app.exit(1);
  }
}

async function run() {
  const { mkdtemp, rm, mkdir } = require('node:fs/promises');
  const { tmpdir } = require('node:os');
  const { createServer } = require('node:http');
  const { randomUUID } = require('node:crypto');
  const { spawn } = require('node:child_process');
  const folder = await mkdtemp(join(tmpdir(), 'idle-francis-storage-check-'));
  const profile = join(folder, 'profile');
  await mkdir(profile);
  const server = createServer((req, res) => {
    const token = req.headers.cookie?.match(/(?:^|;\s*)fixture_login=([a-z0-9-]+)/)?.[1] ?? randomUUID();
    res.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store',
      'set-cookie': `fixture_login=${token}; Path=/; Max-Age=3600; HttpOnly; SameSite=Lax` });
    res.end(`<!doctype html><title>Local login fixture</title><script>window.fixtureToken=${JSON.stringify(token)}</script>`);
  });
  try {
    await new Promise((done, fail) => { server.once('error', fail); server.listen(0, '127.0.0.1', done); });
    const url = `http://127.0.0.1:${server.address().port}/game`;
    for (const mode of ['seed', 'verify']) {
      await new Promise((done, fail) => {
        // On Windows Chromium can interpret URL arguments before the script starts.
        // Keep the local fixture URL out of the Electron command line.
        const child = spawn(require('electron'), [__filename],
          { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, IDLE_FRANCIS_DATA_DIR: profile,
            IDLE_FRANCIS_STORAGE_CHECK: JSON.stringify({ mode, profile, url, expectedPath: join(folder, 'expected.json') }) } });
        child.stdout.pipe(process.stdout);
        child.stderr.pipe(process.stderr);
        child.once('error', fail);
        child.once('exit', (code, signal) => code === 0 ? done() : fail(new Error(`Storage check exited: ${code ?? signal}`)));
      });
    }
  } finally {
    server.closeAllConnections();
    await new Promise(done => server.close(done));
    await rm(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
}
(process.versions.electron ? worker() : run()).catch(error => {
  console.error(error);
  if (process.versions.electron) require('electron').app.exit(1);
  else process.exitCode = 1;
});
