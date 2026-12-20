const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { mkdtemp, writeFile, rm } = require('node:fs/promises');
const { createServer, request } = require('node:http');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');

// Launch the real bootstrap with fixture accounts in a temporary profile.
// No user profile, public game, keyboard or pointer is accessed.
async function listen(server) {
  await new Promise((done, fail) => { server.once('error', fail); server.listen(0, '127.0.0.1', done); });
  return server.address().port;
}
function snapshot(port) {
  return new Promise((done, fail) => {
    const req = request({ host: '127.0.0.1', port, path: '/api/status',
      headers: { 'tailscale-user-login': 'fixture@example.com' }, timeout: 1000 }, response => {
      let body = '';
      response.on('data', chunk => { body += chunk; });
      response.on('end', () => {
        try { assert.equal(response.statusCode, 200); done(JSON.parse(body)); } catch (error) { fail(error); }
      });
    });
    req.on('timeout', () => req.destroy(new Error('Panel request timed out')));
    req.on('error', fail);
    req.end();
  });
}
async function run() {
  const profile = await mkdtemp(join(tmpdir(), 'idle-francis-startup-check-'));
  let visits = 0;
  const game = createServer((req, res) => {
    if (req.url === '/fail') { res.destroy(); return; }
    visits++;
    res.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-store' });
    res.end('<!doctype html><title>Isolated startup fixture</title><p>Running</p>');
  });
  let child;
  let exited;
  let logs = '';
  async function stop() {
    if (!child) return;
    child.kill();
    const ended = await Promise.race([exited.then(() => true), delay(5000).then(() => false)]);
    if (!ended) { child.kill('SIGKILL'); await exited; }
    child = undefined;
  }
  try {
    const gamePort = await listen(game);
    const base = `http://127.0.0.1:${gamePort}`;
    const groups = [
      { id: 'one', name: 'One', url: base + '/game', accounts: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }] },
      { id: 'broken', name: 'Broken', url: base + '/fail', accounts: [{ id: 'c', name: 'C' }] },
      { id: 'last', name: 'Last', url: base + '/other', accounts: [{ id: 'd', name: 'D' }] },
    ];
    await writeFile(join(profile, 'games.json'), JSON.stringify(groups));
    for (const restore of [true, false, true]) {
      const reservation = createServer();
      const panelPort = await listen(reservation);
      await new Promise(done => reservation.close(done));
      await writeFile(join(profile, 'settings.json'), JSON.stringify({
        launchAtSystemStartup: false, restoreGameSessions: restore, globalEconomy: true,
      }));
      visits = 0;
      logs = '';
      child = spawn(require('electron'), [resolve('.')], {
        windowsHide: true,
        env: { ...process.env, IDLE_FRANCIS_DATA_DIR: profile, IDLE_FRANCIS_BACKGROUND: '1',
          IDLE_FRANCIS_PANEL_ORIGIN: 'https://fixture.ts.net', IDLE_FRANCIS_PANEL_USER: 'fixture@example.com',
          IDLE_FRANCIS_PANEL_PORT: String(panelPort) },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      exited = new Promise((done, fail) => { child.once('exit', done); child.once('error', fail); });
      child.stdout.on('data', data => { logs = (logs + data).slice(-6000); });
      child.stderr.on('data', data => { logs = (logs + data).slice(-6000); });
      const deadline = Date.now() + 20_000;
      let result;
      while (Date.now() < deadline) {
        if (child.exitCode !== null || child.signalCode !== null) throw new Error(`Bootstrap exited: ${logs}`);
        try {
          result = await snapshot(panelPort);
          const sessions = result.runtime.sessions;
          if (!restore || (sessions.filter(s => s.status === 'running').length === 3
            && sessions.find(s => s.id === 'c')?.status === 'failed')) break;
        } catch { /* Wait for initial panel availability. */ }
        await delay(100);
      }
      assert.ok(result, `Panel did not become ready: ${logs}`);
      assert.equal(result.runtime.host, 'ubuntu');
      assert.equal(result.viewing, false);
      assert.equal(result.runtime.groups.length, 3);
      assert.equal(result.runtime.preferences.restoreGameSessions, restore);
      if (restore) {
        assert.deepEqual(result.runtime.sessions.map(s => [s.id, s.status]),
          [['a', 'running'], ['b', 'running'], ['c', 'failed'], ['d', 'running']]);
        assert.ok(visits >= 3);
      } else {
        await delay(500);
        assert.equal(visits, 0, 'Restoration off must not request any game page');
        assert.ok((await snapshot(panelPort)).runtime.sessions.every(s => s.status === 'stopped'));
      }
      await stop();
      console.log(`PASS: real Ubuntu bootstrap restores ${restore ? 'all accounts, continuing after failure' : 'no accounts'} in an isolated profile`);
    }
  } finally {
    await stop();
    game.closeAllConnections();
    await new Promise(done => game.close(done));
    await rm(profile, { recursive: true, force: true });
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
