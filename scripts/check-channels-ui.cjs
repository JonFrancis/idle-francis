const assert = require('node:assert/strict');
const { mkdtempSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { app, BrowserWindow, ipcMain } = require('electron');

const root = path.resolve(__dirname, '..');
const profile = mkdtempSync(path.join(tmpdir(), 'idle-francis-channels-ui-'));
app.setPath('userData', profile);

const sample = {
  loggedIn: true, username: 'Conta de teste', channels: [{ slug: 'canalteste', displayName: 'Canal Teste', live: true, watching: true, points: 400, gained: 20 }],
  favorites: [], farming: true, maxWatchers: 2, lowQuality: true, rotation: true, bonusTarget: 'xp:1',
  bonusOptions: [{ value: 'xp:1', kind: 'xp', hours: 1, cost: 300 }],
  autoBonus: { on: true, bonus: [{ kind: 'xp', nome: 'XP', ligado: true, horas: 1, preco: 300, motivo: 'Ativo' }] },
  redeem: { auto: { on: false } }, limitTest: null, limitResult: null, memoryMB: 100,
};
const summary = { config: { enabled: { twitch: true, kick: true }, accounts: { twitch: 1, kick: 1 } }, states: { twitch: sample, kick: sample } };
ipcMain.handle('channels:summary', () => summary);
ipcMain.handle('channels:configure', () => summary);

async function waitFor(window, expression) {
  for (let attempt = 0; attempt < 50; attempt++) {
    if (await window.webContents.executeJavaScript(expression)) return;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Timed out waiting for ${expression}`);
}

app.whenReady().then(async () => {
  const window = new BrowserWindow({ show: false, width: 1150, height: 780, webPreferences: {
    preload: path.join(root, 'dist', 'main', 'channels', 'channels-preload.js'),
    contextIsolation: true, nodeIntegration: false, sandbox: true,
  } });
  await window.loadFile(path.join(root, 'src', 'channels', 'index.html'));
  await waitFor(window, "document.querySelectorAll('#channel-list .channel').length === 1");
  const first = await window.webContents.executeJavaScript("document.getElementById('account').textContent");
  assert.match(first, /Conta de teste/);
  assert.match(first, /Resgate automático de bônus/);
  await window.webContents.executeJavaScript("document.querySelectorAll('#platforms button')[1].click()");
  const second = await window.webContents.executeJavaScript("document.querySelector('#platforms button.active').textContent");
  assert.equal(second, 'Kick');
  console.log('PASS: channel controls render and switch platforms with isolated fixture data');
  app.exit(0);
}).catch((error) => { console.error(error); app.exit(1); });
