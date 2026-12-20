const assert = require('node:assert/strict');
const { join } = require('node:path');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const asar = require('@electron/asar');

function loadSessionManager(archivePath) {
  if (!archivePath) return require('../dist/main/games/game-session-manager.js').GameSessionManager;
  const directory = mkdtempSync(join(tmpdir(), 'idle-francis-focus-check-'));
  process.once('exit', () => rmSync(directory, { recursive: true, force: true }));
  asar.extractAll(archivePath, directory);
  return require(join(directory, 'dist', 'main', 'games', 'game-session-manager.js')).GameSessionManager;
}

const GameSessionManager = loadSessionManager(process.argv[2]);
const modeChanges = [];
const modes = new Map();
const factory = {
  create({ accountId, onClosed }) {
    modes.set(accountId, 'scene');
    return {
      show() {},
      hide() {},
      focus() {},
      close: onClosed,
      setBackgroundThrottling() {},
      setBounds() {},
      setGameMode(nextMode) {
        const previous = modes.get(accountId);
        if (previous === nextMode) return;
        modes.set(accountId, nextMode);
        modeChanges.push({ accountId, from: previous, to: nextMode });
      },
    };
  },
};

const sessions = new GameSessionManager(factory);
const groupId = 'pokeidle';
const accountA = { id: 'pokeidle-a', name: 'Conta A' };
const accountB = { id: 'pokeidle-b', name: 'Conta B' };
const gameUrl = 'https://pokeidle.io/app';

sessions.start(groupId, accountA, gameUrl);
assert.equal(modeChanges.length, 0, 'a focused PokéIdle account must not receive a background mode');
sessions.start(groupId, accountB, gameUrl);
assert.equal(modes.get(accountA.id), 'ultra', 'the backgrounded account must receive its selected mode');
const changesBeforeReturningToA = modeChanges.length;
sessions.start(groupId, accountA, gameUrl);
const accountAModeChanges = modeChanges.slice(changesBeforeReturningToA).filter(({ accountId }) => accountId === accountA.id);
const returnedToScene = accountAModeChanges.some(({ to }) => to === 'scene');
assert.deepEqual(accountAModeChanges, [],
  `selecting a backgrounded account must not reapply its mode while focused: ${JSON.stringify(accountAModeChanges)}`);
assert.equal(modes.get(accountA.id), 'ultra', 'returning to the account must preserve the mode applied in the background');
sessions.dispose();

assert.equal(returnedToScene, false,
  `selecting a backgrounded PokéIdle account resets its mode to scene: ${JSON.stringify(accountAModeChanges)}`);
console.log('PASS: PokéIdle economy is applied only in the background and stays set when focused again');
