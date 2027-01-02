#!/usr/bin/env bash
# qc_batch.sh — batched QC renderer: ONE Godot launch renders a whole job list through the machine-wide gdq queue.
#
# Usage (from repo root):
#   assets/tools/generated-pipeline/qc_batch.sh --final   <jobs.tsv>   # Vulkan 1280x960 (cell 640x480)
#   assets/tools/generated-pipeline/qc_batch.sh --preview <jobs.tsv>   # OpenGL 960x720 preview (cell 480x360)
#
# jobs.tsv: one job per line, TAB separated:  <glb_path>\t<out_png_path>\t<label>
#   glb_path accepts res://assets/... or an absolute filesystem path; out_png absolute or res://.
#   Lines starting with # and blank lines are skipped.
# Render concurrency is decided by the system-wide gdq queue from real GPU/VRAM/RAM/CPU room (no fixed
# slots): launch every batch together and let gdq run as many as fit. GDT sets the timeout (default 1800).
# If gdq is not installed (e.g. Windows), falls back to running godot directly with --disable-vsync.
set -u
MODE="${1:-}"
JOBS="${2:-}"
if [ "$MODE" != "--final" ] && [ "$MODE" != "--preview" ]; then
  echo "usage: qc_batch.sh --final|--preview <jobs.tsv>" >&2; exit 2
fi
if [ -z "$JOBS" ] || [ ! -f "$JOBS" ]; then echo "qc_batch: job list not found: $JOBS" >&2; exit 2; fi
if [ ! -s "$JOBS" ]; then echo "qc_batch: empty job list: $JOBS" >&2; exit 2; fi

REPO="$(cd "$(dirname "$0")/../../.." && pwd)"
ABS_JOBS="$JOBS"
case "$ABS_JOBS" in /*) ;; *) ABS_JOBS="$REPO/$JOBS" ;; esac

if [ "$MODE" = "--preview" ]; then
  DRIVER="opengl3"; RES="960x720"; export QC_CELL_W="${QC_CELL_W:-480}"; export QC_CELL_H="${QC_CELL_H:-360}"
else
  DRIVER="vulkan"; RES="1280x960"; export QC_CELL_W="${QC_CELL_W:-640}"; export QC_CELL_H="${QC_CELL_H:-480}"
fi
export QC_JOBS="$ABS_JOBS"
export GDT="${GDT:-1800}"
# Frame-stepped batch render: no fps cap (a 12-job final Vulkan batch is 4.0 s vs 5.3 s at 60 fps).
export GDQ_FPS="${GDQ_FPS:-0}"
# Project/class/pausable for the gdq daemon (env vars work with old Python gdq and the Rust CLI).
export GDQ_PROJECT="${GDQ_PROJECT:-aether-game}"
export GDQ_CLASS="${GDQ_CLASS:-gpu-light}"
export GDQ_PAUSABLE="${GDQ_PAUSABLE:-1}"

if command -v gdq >/dev/null 2>&1; then
  # Prefer the Rust CLI's batch mode (manifest progress, retries, warm workers, render cache): it is
  # an ELF binary, while the legacy Python fallback is a script. Keep the legacy path for rollback.
  if [ "$(head -c 2 "$(command -v gdq)" 2>/dev/null || true)" != "#!" ]; then
    cache_args=()
    if [ "${GDQ_NO_CACHE:-0}" != "1" ]; then
      cache_args+=(--cache --cache-adapter aether_qc
        --cache-input "$ABS_JOBS"
        --cache-input "$REPO/aether/project.godot"
        --cache-input "$REPO/aether/scripts"
        --cache-input "$REPO/aether/data"
        --cache-input "$REPO/aether/tools/generated_qc")
      engine="$("${GDQ_GODOT:-godot}" --version 2>/dev/null | head -1 || true)"
      [ -n "$engine" ] && cache_args+=(--cache-param "engine=$engine")
      gpu="$(nvidia-smi --query-gpu=name,driver_version --format=csv,noheader 2>/dev/null | head -1 | tr -d ' ' || true)"
      [ -n "$gpu" ] && cache_args+=(--cache-param "gpu=$gpu")
      while IFS=$'\t' read -r glb out _rest || [ -n "${glb:-}" ]; do
        case "${glb:-}" in ""|\#*) continue ;; esac
        case "$glb" in res://*) glb="$REPO/aether/${glb#res://}" ;; esac
        case "${out:-}" in res://*) out="$REPO/aether/${out#res://}" ;; esac
        [ -n "$glb" ] && cache_args+=(--cache-input "$glb")
        [ -n "${out:-}" ] && cache_args+=(--cache-output "$out")
      done < "$ABS_JOBS"
    fi
    exec gdq batch gpu --manifest "$ABS_JOBS" --adapter aether_qc --class gpu-light --engine godot \
      --project aether-game --pausable "${cache_args[@]}" -- \
      "${GDQ_GODOT:-godot}" --path "$REPO/aether" --disable-vsync --max-fps 0 \
      --rendering-driver "$DRIVER" --resolution "$RES" res://tools/generated_qc/qc_batch.tscn
  fi
  exec gdq --path "$REPO/aether" --rendering-driver "$DRIVER" --resolution "$RES" res://tools/generated_qc/qc_batch.tscn
fi

FALLBACK_ARGS=(--path "$REPO/aether" --disable-vsync --max-fps 0 --rendering-driver "$DRIVER" --resolution "$RES" res://tools/generated_qc/qc_batch.tscn)
if [ -z "${DISPLAY:-}" ] && [ -z "${WAYLAND_DISPLAY:-}" ] && command -v xvfb-run >/dev/null 2>&1; then
  timeout "${GDT}" xvfb-run -a godot "${FALLBACK_ARGS[@]}"
else
  timeout "${GDT}" godot "${FALLBACK_ARGS[@]}"
fi
exit $?
