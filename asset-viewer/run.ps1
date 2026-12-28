#!/usr/bin/env pwsh
# Build (release) and run the Aether Asset Viewer. Extra arguments are passed through.
# Keeps the caller's working directory so the default --root (cwd) is the repo checkout
# you invoke it from (e.g. `.\asset-viewer\run.ps1` from the Aether-Game repo root).
cargo run --release --manifest-path (Join-Path $PSScriptRoot 'Cargo.toml') -- @args
exit $LASTEXITCODE
