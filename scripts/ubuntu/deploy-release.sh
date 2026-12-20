#!/usr/bin/env bash
set -euo pipefail
umask 077
[[ $(hostname) == jonfrancisserver && $(id -un) == jonfrancis ]] || exit 1
base="$HOME/idle-francis"
release=$(realpath -- "${1:?Pass the prepared release directory}")
[[ "$release" == "$base/releases/"* && -f "$release/package-lock.json" ]] || exit 1
export PATH="$base/runtime/node-v24.19.0-linux-x64/bin:$PATH"
cd "$release"
version=$(node -p 'require("electron/package.json").version')
sandbox="/usr/local/lib/idle-francis/chrome-sandbox-$version"
[[ -f "$sandbox" && $(stat -c '%u:%a' "$sandbox") == 0:4755 ]] || {
  printf 'Prepare the sandbox for Electron %s before deploying.\n' "$version" >&2; exit 1;
}
cmp --silent node_modules/electron/dist/chrome-sandbox "$sandbox"
ln -sfn "$sandbox" node_modules/electron/dist/chrome-sandbox
chmod 700 scripts/ubuntu/*.sh
npm test
npm run typecheck
xvfb-run -a npm run test:game-load
xvfb-run -a npm run test:game-shutdown
test "$(loginctl show-user "$(id -u)" --property=Linger --value)" = yes
test -s "$base/config/panel.env"
mkdir -p "$base/data" "$HOME/.config/systemd/user"
chmod 700 "$base/data" "$base/config"
# Keep identity/origin and existing preferences; only add the managed data path.
python3 - "$base" <<'PY'
import json,os,pathlib,sys
base=pathlib.Path(sys.argv[1]); env=base/'config/panel.env'
lines=[s for s in env.read_text().splitlines() if not s.startswith('IDLE_FRANCIS_DATA_DIR=')]
temp=env.with_suffix('.tmp'); temp.write_text('\n'.join(lines)+'\nIDLE_FRANCIS_DATA_DIR='+str(base/'data')+'\n')
temp.chmod(0o600); temp.replace(env)
settings=base/'data/settings.json'
if not settings.exists():
    settings.write_text(json.dumps(dict(launchAtSystemStartup=True,restoreGameSessions=False,globalEconomy=True))+'\n')
    settings.chmod(0o600)
PY
unit="$HOME/.config/systemd/user/idle-francis.service"
old_release=$(readlink -f "$base/current" || true)
old_enabled=$(systemctl --user is-enabled idle-francis.service 2>/dev/null || true)
was_active=$(systemctl --user is-active idle-francis.service 2>/dev/null || true)
unit_backup="$(mktemp)"
had_unit=false
if [[ -f "$unit" ]]; then cp "$unit" "$unit_backup"; had_unit=true; fi
rollback() {
  systemctl --user stop idle-francis.service || true
  if [[ -n "$old_release" && -d "$old_release" ]]; then ln -sfn "$old_release" "$base/current"; fi
  if "$had_unit"; then cp "$unit_backup" "$unit"; else rm -f "$unit"; fi
  systemctl --user daemon-reload
  if [[ "$old_enabled" != enabled ]]; then systemctl --user disable idle-francis.service || true; fi
  if [[ "$was_active" == active ]]; then systemctl --user start idle-francis.service || true; fi
  rm -f "$unit_backup"
}
trap rollback ERR
node - "$base" "$unit" <<'JS'
const [base,unit]=process.argv.slice(2);
const {writeFileSync}=require('node:fs');
const {buildUbuntuUserService}=require('./dist/main/runtime/startup-manager.js');
writeFileSync(unit,buildUbuntuUserService('',base+'/current',false,
  base+'/current/scripts/ubuntu/run-service.sh',base+'/config/panel.env'),{mode:0o600});
JS
ln -sfn "$release" "$base/current.next"
mv -Tf "$base/current.next" "$base/current"
systemctl --user daemon-reload
systemctl --user enable idle-francis.service
systemctl --user restart idle-francis.service
ready=false
for attempt in {1..180}; do
  if curl --fail --silent http://127.0.0.1:43178/health >/dev/null; then ready=true; break; fi
  sleep 1
done
"$ready"
systemctl --user is-active --quiet idle-francis.service
trap - ERR
rm -f "$unit_backup"
printf 'Deployment healthy: %s\n' "$release"
