#!/bin/sh
# Renders staged views of the real game. Usage: shot.sh <shots,comma,separated> <quality 0-2> <out folder>
G=/c/Users/Josef/tools/godot-4.8/Godot_v4.8-stable_win64_console.exe
cd "$(dirname "$0")/../../aether" && timeout 115 "$G" --path . --resolution 1600x900 res://tools/shot.tscn -- --shots "$1" --quality "$2" --out "$3" 2>&1 | grep -A6 "^SHOT\|ERROR" | grep -v "^--" | grep "^SHOT\|ERROR" | head -${4:-40}
