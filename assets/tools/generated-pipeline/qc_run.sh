#!/usr/bin/env bash
# qc_run.sh — run ONE Godot visual QC render through the shared 3-slot QC queue.
#
# Usage (from repo root):
#   QC_GLB=res://assets/models/generated/<folder>/<name>/<name>_lod0.glb \
#   QC_OUT=/home/main/Documents/Aether-Game/_work/generated_assets/<folder>/<name>_qc.png \
#   QC_LABEL=<name> \
#   assets/tools/generated-pipeline/qc_run.sh --path aether --rendering-driver vulkan --resolution 1280x960 \
#       res://tools/generated_qc/qc_turntable.tscn
#
# Slots: /tmp/aether_qc_1.lock, _2.lock, _3.lock (atomic mkdir; never more than 3 Vulkan windows).
# Set QC_SLOTS=2 to drop to two slots if the driver/VRAM objects.
# Exits with the Godot exit code (or 124 on the 180 s per-render timeout).
set -u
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
    # Stale lock cleanup: only when the recorded owner pid is gone.
    owner="$(cat "$d/pid" 2>/dev/null || true)"
    if [ -n "$owner" ] && ! kill -0 "$owner" 2>/dev/null; then
      age=$(( $(date +%s) - $(stat -c %Y "$d" 2>/dev/null || date +%s) ))
      if [ "$age" -gt 15 ]; then
        rm -rf "$d" 2>/dev/null || true
      fi
    fi
  done
  [ -n "$MY_LOCK" ] || sleep 0.25
done

echo "QC slot ${MY_LOCK##*_}" >&2
if [ -z "${DISPLAY:-}" ] && [ -z "${WAYLAND_DISPLAY:-}" ] && command -v xvfb-run >/dev/null 2>&1; then
  timeout 180 xvfb-run -a godot "$@"
else
  timeout 180 godot "$@"
fi
exit $?
