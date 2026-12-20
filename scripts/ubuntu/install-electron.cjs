// Use Ubuntu's unzip: the bundled native extractor crashes on this host's CPU.
// @electron/get still verifies the downloaded archive against the pinned package checksums.
const { downloadArtifact } = require('@electron/get');
const { execFileSync } = require('node:child_process');
const { mkdirSync, writeFileSync } = require('node:fs');
const { dirname, join } = require('node:path');

async function install() {
  const electronDirectory = dirname(require.resolve('electron/package.json'));
  const archive = await downloadArtifact({ version: require('electron/package.json').version,
    artifactName: 'electron', platform: 'linux', arch: 'x64', checksums: require('electron/checksums.json') });
  const destination = join(electronDirectory, 'dist');
  mkdirSync(destination, { recursive: true });
  execFileSync('/usr/bin/unzip', ['-oq', archive, '-d', destination]);
  writeFileSync(join(electronDirectory, 'path.txt'), 'electron');
}
install().catch(error => { console.error(error); process.exitCode = 1; });
