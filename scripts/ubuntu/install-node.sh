#!/usr/bin/env bash
set -euo pipefail
node_version=24.19.0
runtime_dir="$HOME/idle-francis/runtime"
node_dir="$runtime_dir/node-v${node_version}-linux-x64"
mkdir -p "$runtime_dir"
if [[ -x "$node_dir/bin/node" ]]; then
  "$node_dir/bin/node" --version
  exit 0
fi
archive="node-v${node_version}-linux-x64.tar.xz"
curl --fail --silent --show-error --location "https://nodejs.org/dist/v${node_version}/$archive" -o "$runtime_dir/$archive"
curl --fail --silent --show-error --location "https://nodejs.org/dist/v${node_version}/SHASUMS256.txt" -o "$runtime_dir/SHASUMS256.txt"
cd "$runtime_dir"
grep -F "  $archive" SHASUMS256.txt | sha256sum --check -
tar --extract --xz --file "$archive" --no-same-owner --no-same-permissions
"$node_dir/bin/node" --version
