// Starts the game (see package.json). Godot is found through $GODOT, then ~/tools, then PATH.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url)), GAME = path.join(ROOT, 'aether');
const local = path.join(os.homedir(), 'tools', 'godot-4.8', 'Godot_v4.8-stable_win64_console.exe');
const godot = process.env.GODOT ?? (fs.existsSync(local) ? local : 'godot');
const run = (args) => {
  const r = spawnSync(godot, ['--path', GAME, ...args], { stdio: 'inherit' });
  if (r.error) { console.error(`Godot 4.8 was not found (${godot}). Set the GODOT environment variable to its path.`); process.exit(1); }
  return r.status ?? 1;
};

const args = process.argv.slice(2);
if (!fs.existsSync(path.join(GAME, '.godot', 'imported'))) {
  console.log('First start: importing assets, this takes a few minutes.');
  run(['--headless', '--import']);
}
if (args[0] === 'check') process.exit(run(['--headless', 'res://tools/parse_check.tscn']) || run(['--headless', 'res://tools/smoke_test.tscn']));
process.exit(run(args.length ? ['--', ...args] : []));
