#!/usr/bin/env bash
# Reference Godot wrapper. Every Godot launch of this project goes through the machine-wide gdq queue.
# Class/pausable/project travel as environment variables, so this works with both the old Python gdq
# during cutover and the Rust CLI. GDQ_CLASS defaults to gpu-light; frame-stepped batch stills set
# GDQ_PAUSABLE=1 (never reels, imports, tests or timing runs).
set -euo pipefail

export GDQ_PROJECT="${GDQ_PROJECT:-aether-game}"
export GDQ_CLASS="${GDQ_CLASS:-gpu-light}"

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
GODOT_PROJECT="${GDQ_GODOT_PROJECT:-}"
if [ -z "$GODOT_PROJECT" ]; then
  if [ -f "$ROOT/project.godot" ]; then
    GODOT_PROJECT="$ROOT"
  else
    for d in "$ROOT"/*/; do
      if [ -f "${d}project.godot" ]; then
        GODOT_PROJECT="${d%/}"
        break
      fi
    done
  fi
fi
if [ -z "$GODOT_PROJECT" ]; then
  echo "gdq.sh: no project.godot under $ROOT (set GDQ_GODOT_PROJECT)" >&2
  exit 2
fi

exec gdq --path "$GODOT_PROJECT" "$@"
