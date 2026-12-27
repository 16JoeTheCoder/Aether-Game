#!/usr/bin/env node
// godot-import.mjs — run `godot --headless --path aether --import` under a machine-wide lock so
// parallel builders never import at the same time, and report only the lines that matter.
//
// Usage: node tools/asset-pipeline/godot-import.mjs [--parse]     (--parse also runs parse_check.tscn)
// Exit 0 only when no error line was printed (and parse_check reports failed=0).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const LOCK = path.join(os.tmpdir(), 'aether-godot-import.lock');
const STALE_MS = 20 * 60 * 1000;
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

function acquire() {
  for (;;) {
    try {
      fs.writeFileSync(LOCK, String(process.pid), { flag: 'wx' });
      return;
    } catch (err) {
      if (err.code !== 'EEXIST') throw err;
      try {
        if (Date.now() - fs.statSync(LOCK).mtimeMs > STALE_MS) fs.rmSync(LOCK, { force: true });
      } catch { /* the holder just released it */ }
      sleep(1000);
    }
  }
}

/** `godot` on this host is a .cmd shim, which spawn cannot run directly: use the console exe beside it. */
function findGodot() {
  if (process.env.GODOT) return process.env.GODOT;
  const shim = execSync('where godot', { encoding: 'utf8' }).split(/\r?\n/)[0].trim();
  const dir = path.dirname(shim);
  const exe = fs.readdirSync(dir).find((f) => /_console\.exe$/i.test(f));
  return exe ? path.join(dir, exe) : shim;
}

function run(args) {
  const r = spawnSync(findGodot(), ['--headless', '--path', path.join(ROOT, 'aether'), ...args], { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.error) throw r.error;
  return { status: r.status, lines: `${r.stdout}\n${r.stderr}`.replace(/\u001b\[[0-9;]*m/g, '').split(/\r?\n/) };
}

acquire();
let failed = false;
try {
  const imported = run(['--import']);
  const errors = imported.lines.filter((l) => /ERROR|Parse Error|Failed|failed to/i.test(l));
  for (const line of errors) console.log(line);
  console.log(`IMPORT exit=${imported.status} error_lines=${errors.length}`);
  failed = imported.status !== 0 || errors.length > 0;
  if (process.argv.includes('--parse')) {
    const parsed = run(['res://tools/parse_check.tscn']);
    for (const line of parsed.lines) if (/PARSE|ERROR/i.test(line)) console.log(line);
    failed ||= parsed.status !== 0;
  }
} finally {
  fs.rmSync(LOCK, { force: true });
}
process.exit(failed ? 1 : 0);
