#!/usr/bin/env bash
set -euo pipefail
project_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd -P)
cd "$project_dir"
# The browser already sends the letter case. Do not toggle Caps Lock again on X11.
x11vnc -display "$DISPLAY" -auth "$XAUTHORITY" -localhost -rfbport 5909 -nopw -forever -shared -xkb -skip_lockkeys -noxdamage -quiet &
vnc_pid=$!
websockify --web /usr/share/novnc 127.0.0.1:6089 127.0.0.1:5909 &
web_pid=$!
app_pid=""
cleanup() {
  [[ -z "$app_pid" ]] || kill "$app_pid" 2>/dev/null || true
  kill "$web_pid" "$vnc_pid" 2>/dev/null || true
  wait 2>/dev/null || true
}
trap cleanup EXIT
trap 'exit 143' TERM INT
node_modules/electron/dist/electron "$project_dir" &
app_pid=$!
wait "$app_pid"
