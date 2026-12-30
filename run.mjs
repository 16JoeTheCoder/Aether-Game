// Starts the game (see package.json). Godot is found through $GODOT, then ~/tools, then PATH.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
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
// Every part plays in its own process and its own user:// folder, so they can run side by side and never touch the profile.
const check = (name, scene, ...extra) => new Promise((done) => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'aether-check-'));
  const p = spawn(godot, ['--path', GAME, '--headless', `res://tools/${scene}.tscn`, '--', ...extra], { env: { ...process.env, XDG_DATA_HOME: home, APPDATA: home } });
  let out = '';
  p.stdout.on('data', (d) => { out += d; });
  p.stderr.on('data', (d) => { out += d; });
  p.on('close', (code) => {
    fs.rmSync(home, { recursive: true, force: true });
    console.log(`=== ${name}: ${code === 0 ? 'ok' : `FAILED (${code})`}\n${out}`);
    done(code === 0);
  });
});
if (args[0] === 'islands') {
  // 500 seeds over eight processes: every rule of IslandPlan.problems().
  const ok = (await Promise.all([0, 1, 2, 3, 4, 5, 6, 7].map((i) => check(`islands ${i}`, 'island_check', `--from=${i * 63}`, '--count=63')))).every(Boolean);
  console.log(ok ? 'ISLANDS PASSED' : 'ISLANDS FAILED');
  process.exit(ok ? 0 : 1);
}
if (args[0] === 'check') {
  const ok = (await Promise.all([
    check('parse check', 'parse_check'),
    check('rules', 'survival_sim'),
    ...['lobby', 'world', 'fight', 'saves', 'plane', 'ends'].map((part) => check(`smoke ${part}`, 'smoke_test', `--part=${part}`)),
  ])).every(Boolean);
  console.log(ok ? 'CHECK PASSED' : 'CHECK FAILED');
  process.exit(ok ? 0 : 1);
}
if (args[0] === 'server-build') {
  // The dedicated server for Linux x86_64, into build/server/. See SERVER.md.
  const out = path.join(ROOT, 'build', 'server');
  fs.mkdirSync(out, { recursive: true });
  process.exit(run(['--headless', '--export-release', 'Linux Server', path.join(out, 'aether_server.x86_64')]));
}
if (args[0] === 'server-test') process.exit(spawnSync('node', [path.join(GAME, 'tools', 'server_test.mjs'), ...args.slice(1)], { stdio: 'inherit' }).status ?? 1);
process.exit(run(args.length ? ['--', ...args] : []));
