// Starts the game (see package.json). Godot is found through $GODOT, then ~/tools, then PATH.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url)), GAME = path.join(ROOT, 'aether');
const local = path.join(os.homedir(), 'tools', 'godot-4.8', 'Godot_v4.8-stable_win64_console.exe');
const godot = process.env.GODOT ?? (fs.existsSync(local) ? local : 'godot');
// Without the queue (another computer) Godot runs directly; both take the same arguments.
const onPath = (name) => (process.env.PATH ?? '').split(path.delimiter).some((d) => d && fs.existsSync(path.join(d, name)));
const GDQ = process.env.GDQ ?? (onPath('gdq') ? 'gdq' : godot);
const GDQ_ENV = { ...process.env, GDQ_PROJECT: 'aether-game' };
const gdq = (args, extra = {}) => {
  const r = spawnSync(GDQ, ['--path', GAME, ...args], { stdio: 'inherit', env: { ...GDQ_ENV, ...extra } });
  if (r.error) { console.error(`gdq was not found (${GDQ}). Install it or set GDQ to its path.`); process.exit(1); }
  return r.status ?? 1;
};
const run = (args) => {
  const r = spawnSync(godot, ['--path', GAME, ...args], { stdio: 'inherit' });
  if (r.error) { console.error(`Godot 4.8 was not found (${godot}). Set the GODOT environment variable to its path.`); process.exit(1); }
  return r.status ?? 1;
};

const args = process.argv.slice(2);
if (!fs.existsSync(path.join(GAME, '.godot', 'imported'))) {
  console.log('First start: importing assets, this takes a few minutes.');
  gdq(['--headless', '--import'], { GDQ_CLASS: 'cpu' });
}
// Every part plays in its own process and its own user:// folder, so they can run side by side and never touch the profile.
const check = (name, scene, ...extra) => new Promise((done) => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'aether-check-'));
  const p = spawn(GDQ, ['--path', GAME, '--headless', `res://tools/${scene}.tscn`, '--', ...extra], { env: { ...GDQ_ENV, GDQ_CLASS: 'cpu', XDG_DATA_HOME: home, APPDATA: home } });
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
  // Run in bounded waves: parse check fails fast, lobby gets the machine to itself because it times
  // world generation, then the rest run two at a time so timing budgets are never starved.
  const pool = async (jobs, limit) => {
    const results = [];
    let next = 0;
    const worker = async () => {
      while (next < jobs.length) {
        const index = next++;
        results[index] = await jobs[index]();
      }
    };
    await Promise.all(Array.from({ length: Math.min(limit, jobs.length) }, worker));
    return results;
  };
  let ok = await check('parse check', 'parse_check');
  if (ok) {
    ok = await check('smoke lobby', 'smoke_test', '--part=lobby');
  }
  if (ok) {
    const rest = [
      () => check('rules', 'survival_sim'),
      ...['world', 'fight', 'saves', 'plane', 'ends'].map((part) => () => check(`smoke ${part}`, 'smoke_test', `--part=${part}`)),
    ];
    ok = (await pool(rest, 2)).every(Boolean);
  }
  console.log(ok ? 'CHECK PASSED' : 'CHECK FAILED');
  process.exit(ok ? 0 : 1);
}
if (args[0] === 'server-build') {
  // The dedicated server for Linux x86_64, into build/server/. See SERVER.md.
  const out = path.join(ROOT, 'build', 'server');
  fs.mkdirSync(out, { recursive: true });
  process.exit(gdq(['--headless', '--export-release', 'Linux Server', path.join(out, 'aether_server.x86_64')], { GDQ_CLASS: 'cpu' }));
}
if (args[0] === 'server-test') process.exit(spawnSync('node', [path.join(GAME, 'tools', 'server_test.mjs'), ...args.slice(1)], { stdio: 'inherit' }).status ?? 1);
process.exit(run(args.length ? ['--', ...args] : []));
