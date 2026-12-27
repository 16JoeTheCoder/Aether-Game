#!/usr/bin/env bash
# lod.sh — convenience wrapper around lod.mjs (Bevy 0.20.1-safe gltfpack LODs).
# Works from any directory: resolves the script location, then forwards all args.
#
#   bash tools/asset-pipeline/lod.sh --in models/<id>/baked.glb --id <id>
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
exec node "${SCRIPT_DIR}/lod.mjs" "$@"
