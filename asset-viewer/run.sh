#!/usr/bin/env bash
# Build (release) and run the Aether Asset Viewer. Extra arguments are passed through.
# Keeps the caller's working directory so the default --root (cwd) is the repo checkout
# you invoke it from (e.g. `./asset-viewer/run.sh` from the Aether-Game repo root).
set -euo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
exec cargo run --release --manifest-path "$DIR/Cargo.toml" -- "$@"
