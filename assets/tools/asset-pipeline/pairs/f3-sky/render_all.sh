#!/usr/bin/env bash
# render_all.sh — render quad views (LOD0 + LOD1) and optional hero views for every f3-sky asset.
# Pure vertex-colour assets use --vcol; assets with the documented emissive accent render native.
# Each viewer runs through the shared gdq queue (GDQ_PROJECT=aether-game, gpu-light, pausable batch still).
# Usage (from the worktree root): bash assets/tools/asset-pipeline/pairs/f3-sky/render_all.sh [id ...]
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(cd "$HERE/../../../../.." && pwd)"
OUT="$HERE/renders"
mkdir -p "$OUT"
ALL="rift_moon moon_eclipse sky_rift_tear sky_cloud_bank sky_cloud_storm sky_cloud_lenticular sky_floating_isle sky_aurora_arc sky_constellation_shards"
IDS="${*:-$ALL}"
vcol_flag() {
  case "$1" in
    sky_cloud_bank|sky_cloud_storm|sky_cloud_lenticular|sky_floating_isle) echo "--vcol" ;;
    *) echo "" ;;
  esac
}
render() { # model out camera [extra flags...]
  local model="$1" out="$2" cam="$3"; shift 3
  for attempt in 1 2 3; do
    if GDT=150 GDQ_PROJECT=aether-game GDQ_CLASS=gpu-light GDQ_PAUSABLE=1 gdq --path "$ROOT/aether" res://tools/viewer.tscn -- --model "$model" --camera "$cam" "$@" --out "$out" 2>&1 | grep -q "VIEWER screenshot="; then
      echo "rendered $(basename "$out")"
      return 0
    fi
    echo "retry $attempt for $(basename "$out")"; sleep 4
  done
  echo "FAILED $(basename "$out")"; return 1
}
for id in $IDS; do
  vf="$(vcol_flag "$id")"
  render "res://assets/models/pairs/f3-sky/$id/${id}_lod0.glb" "$OUT/${id}_quad.png" quad $vf
  render "res://assets/models/pairs/f3-sky/$id/${id}_lod1.glb" "$OUT/${id}_lod1_quad.png" quad $vf
done
