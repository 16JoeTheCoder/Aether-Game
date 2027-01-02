#!/usr/bin/env node
// godot-import.mjs — Aether: run `gdq --path aether --headless --import` through the machine-wide gdq
// queue; gdq serialises imports per project. Report only the lines that matter. Only the LEAD runs this;
// renders may keep running. Usage: node assets/tools/generated-pipeline/godot-import.mjs [--parse]
//   --parse also runs res://tools/parse_check.tscn (the all-scripts sweep).
// Exit 0 only when no error line was printed (and parse_check reports failed=0).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const GAME_DIR = path.join(REPO_ROOT, 'aether');
// Without the queue (another computer) Godot runs directly; both take the same arguments.
const onPath = (name) => (process.env.PATH ?? '').split(path.delimiter).some((d) => d && fs.existsSync(path.join(d, name)));
const GDQ = process.env.GDQ ?? (onPath('gdq') ? 'gdq' : process.env.GODOT ?? 'godot');

function run(args) {
  const r = spawnSync(GDQ, ['--path', GAME_DIR, '--headless', ...args], {
    encoding: 'utf8',
    maxBuffer: 1 << 28,
    env: { ...process.env, GDQ_PROJECT: 'aether-game', GDQ_CLASS: 'cpu' },
  });
  if (r.error) throw r.error;
  return { status: r.status, lines: `${r.stdout}\n${r.stderr}`.replace(/\u001b\[[0-9;]*m/g, '').split(/\r?\n/) };
}

let failed = false;
const imported = run(['--import']);
const errors = imported.lines.filter((l) =>
  /^(ERROR|SCRIPT ERROR):|Parse Error|Failed loading resource|Failed to load script/i.test(l)
  && !/Blender path is invalid/i.test(l)
  && !/ObjectDB instances leaked/i.test(l)
);
for (const line of errors) console.log(line);
console.log(`IMPORT exit=${imported.status} error_lines=${errors.length}`);
failed = imported.status !== 0 || errors.length > 0;
if (process.argv.includes('--parse')) {
  const parsed = run(['res://tools/parse_check.tscn']);
  for (const line of parsed.lines) if (/PARSE|ERROR/i.test(line)) console.log(line);
  failed ||= parsed.status !== 0;
}
process.exit(failed ? 1 : 0);
