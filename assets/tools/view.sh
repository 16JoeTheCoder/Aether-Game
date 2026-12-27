#!/bin/sh
# Quad render of one model. Usage: view.sh <res:// model> <out.png> [viewer args...]
G=/c/Users/Josef/tools/godot-4.8/Godot_v4.8-stable_win64_console.exe
M=$1; O=$2; shift 2
cd "$(dirname "$0")/../../aether" && timeout 60 "$G" --path . res://tools/viewer.tscn -- --model "$M" --camera quad --out "$O" "$@" 2>&1 | grep -i "error\|fail\|miss" | head
