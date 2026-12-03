#!/usr/bin/env bash
set -euo pipefail
project_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd -P)
export PATH="$HOME/idle-francis/runtime/node-v24.19.0-linux-x64/bin:$PATH"
export IDLE_FRANCIS_BACKGROUND=1
export IDLE_FRANCIS_SERVICE_LAUNCHER="$HOME/idle-francis/current/scripts/ubuntu/run-service.sh"
export IDLE_FRANCIS_SERVICE_ENV="$HOME/idle-francis/config/panel.env"
exec /usr/bin/xvfb-run -a -s '-screen 0 1440x900x24 -nolisten tcp' "$project_dir/scripts/ubuntu/run-display-session.sh"
