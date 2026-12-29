#!/usr/bin/env bash
# qc_batch.sh — batched QC renderer: ONE Godot launch renders a whole job list (3-slot queue, lock held once).
#
# Usage (from repo root):
#   assets/tools/generated-pipeline/qc_batch.sh --final   <jobs.tsv>   # Vulkan 1280x960 (cell 640x480)
#   assets/tools/generated-pipeline/qc_batch.sh --preview <jobs.tsv>   # OpenGL 960x720 preview (cell 480x360)
#
# jobs.tsv: one job per line, TAB separated:  <glb_path>\t<out_png_path>\t<label>
#   glb_path accepts res://assets/... or an absolute filesystem path; out_png absolute or res://.
#   Lines starting with # and blank lines are skipped.
# Slots: /tmp/aether_qc_{1..3}.lock (QC_SLOTS=2 to drop to two). Polls every 0.25 s, holds the slot only
# for this batch, releases on exit, and cleans only stale locks whose recorded pid is gone.
set -u
MODE="${1:-}"
JOBS="${2:-}"
if [ "$MODE" != "--final" ] && [ "$MODE" != "--preview" ]; then
  echo "usage: qc_batch.sh --final|--preview <jobs.tsv>" >&2; exit 2
fi
if [ -z "$JOBS" ] || [ ! -f "$JOBS" ]; then echo "qc_batch: job list not found: $JOBS" >&2; exit 2; fi
if [ ! -s "$JOBS" ]; then echo "qc_batch: empty job list: $JOBS" >&2; exit 2; fi

REPO="$(cd "$(dirname "$0")/../../.." && pwd)"
SLOTS="${QC_SLOTS:-3}"
LOCK_PREFIX="${QC_LOCK_PREFIX:-/tmp/aether_qc_}"
MY_LOCK=""
cleanup() { if [ -n "$MY_LOCK" ]; then rm -rf "$MY_LOCK" 2>/dev/null || true; fi; }
trap cleanup EXIT INT TERM

while [ -z "$MY_LOCK" ]; do
  for i in $(seq 1 "$SLOTS"); do
    d="${LOCK_PREFIX}${i}.lock"
    if mkdir "$d" 2>/dev/null; then
      echo "$$" > "$d/pid" 2>/dev/null || true
      MY_LOCK="$d"
      break
    fi
    owner="$(cat "$d/pid" 2>/dev/null || true)"
    if [ -n "$owner" ] && ! kill -0 "$owner" 2>/dev/null; then
      age=$(( $(date +%s) - $(stat -c %Y "$d" 2>/dev/null || date +%s) ))
      if [ "$age" -gt 15 ]; then rm -rf "$d" 2>/dev/null || true; fi
    fi
  done
  [ -n "$MY_LOCK" ] || sleep 0.25
done
echo "QC batch slot ${MY_LOCK##*_}" >&2

ABS_JOBS="$JOBS"
case "$ABS_JOBS" in /*) ;; *) ABS_JOBS="$REPO/$JOBS" ;; esac

if [ "$MODE" = "--preview" ]; then
  DRIVER="opengl3"; RES="960x720"; export QC_CELL_W="${QC_CELL_W:-480}"; export QC_CELL_H="${QC_CELL_H:-360}"
else
  DRIVER="vulkan"; RES="1280x960"; export QC_CELL_W="${QC_CELL_W:-640}"; export QC_CELL_H="${QC_CELL_H:-480}"
fi

export QC_JOBS="$ABS_JOBS"
if [ -z "${DISPLAY:-}" ] && [ -z "${WAYLAND_DISPLAY:-}" ] && command -v xvfb-run >/dev/null 2>&1; then
  timeout 1800 xvfb-run -a godot --path "$REPO/aether" --rendering-driver "$DRIVER" --resolution "$RES" res://tools/generated_qc/qc_batch.tscn
else
  timeout 1800 godot --path "$REPO/aether" --rendering-driver "$DRIVER" --resolution "$RES" res://tools/generated_qc/qc_batch.tscn
fi
exit $?
