#!/usr/bin/env bash
# qc_run.sh — run ONE Godot visual QC render through the machine-wide gdq queue.
#
# Usage (from repo root):
#   QC_GLB=res://assets/models/generated/<folder>/<name>/<name>_lod0.glb \
#   QC_OUT=/home/main/Documents/Aether-Game/_work/generated_assets/<folder>/<name>_qc.png \
#   QC_LABEL=<name> \
#   assets/tools/generated-pipeline/qc_run.sh --path aether --rendering-driver vulkan --resolution 1280x960 \
#       res://tools/generated_qc/qc_turntable.tscn
#
# gdq (~/.local/bin/gdq, system-wide) admits jobs by real GPU/VRAM/RAM/CPU room, always adds
# --disable-vsync + --max-fps 60, and runs independent renders together — there is no fixed slot count
# to wait for. Start every independent render at once; `gdq status` shows the queue.
# GDT sets the timeout in seconds (default 180 here).
# If gdq is not installed (e.g. Windows), falls back to running godot directly with --disable-vsync.
set -u
export GDT="${GDT:-180}"
# Frame-stepped single-shot render: no fps cap, no v-sync (gdq adds --disable-vsync; GDQ_FPS=0 drops --max-fps).
export GDQ_FPS="${GDQ_FPS:-0}"
# Project/class/pausable for the gdq daemon (env vars work with old Python gdq and the Rust CLI).
export GDQ_PROJECT="${GDQ_PROJECT:-aether-game}"
export GDQ_CLASS="${GDQ_CLASS:-gpu-light}"
export GDQ_PAUSABLE="${GDQ_PAUSABLE:-1}"
if command -v gdq >/dev/null 2>&1; then
  exec gdq "$@"
fi
args=("$@")
case " ${args[*]} " in
  *" --disable-vsync "*) ;;
  *) args=(--disable-vsync "${args[@]}") ;;
esac
if [ -z "${DISPLAY:-}" ] && [ -z "${WAYLAND_DISPLAY:-}" ] && command -v xvfb-run >/dev/null 2>&1; then
  timeout "${GDT}" xvfb-run -a godot "${args[@]}"
else
  timeout "${GDT}" godot "${args[@]}"
fi
exit $?
