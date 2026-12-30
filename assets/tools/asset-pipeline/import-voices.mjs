#!/usr/bin/env node
// Voice booth -> game.
//   node import-voices.mjs --cues                      rebuild aether/data/voice_cues.json from the booth tables
//   node import-voices.mjs <export.zip|folder> [--out <dir>]   copy the recordings into aether/assets/voice/
// The booth's tables are the only source of ids: anything else in an export is refused.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const booth = path.join(root, 'voice-booth/index.html');
const cuesPath = path.join(root, 'aether/data/voice_cues.json');

// cue id -> [priority, cooldown s, chance]. Higher priority cuts a lower line of the same speaker off.
const RULES = {
  downed: [100, 6, 1], crash: [90, 20, 1], finale: [85, 60, 1], last_stand: [85, 60, 1], revived: [80, 6, 1],
  hit_big: [70, 8, 0.8], low: [70, 30, 1], boss_wake: [65, 20, 1], boss_down: [65, 20, 1], supercharged_boss: [65, 20, 1],
  raid: [65, 40, 1], respawn: [60, 10, 1], village: [60, 45, 1], ultimate: [55, 8, 1], punted: [55, 10, 0.8],
  cooked_crispy: [55, 12, 1], cooked_charred: [52, 12, 0.9], cooked_welldone: [50, 12, 0.8], cooked_medium: [45, 15, 0.6],
  help: [60, 20, 1], flee: [50, 20, 0.7], boss: [65, 60, 1], elder: [45, 90, 1], report_roast: [60, 30, 1],
  pick: [50, 3, 1], start: [50, 30, 1], revive: [50, 8, 1], moon: [40, 300, 1], jump: [50, 10, 1], plane: [40, 30, 1],
  kill_big: [35, 15, 0.7], super_splat: [40, 12, 0.7], bowling_strike: [40, 15, 1], punt: [40, 10, 0.8],
  plate_lost: [45, 8, 1], fastball_throw: [40, 8, 0.8], fastball_ride: [42, 8, 0.8], air_catch: [40, 12, 0.8],
  faceplant: [45, 15, 0.7], landing: [30, 20, 0.5], cheer: [45, 30, 1], happy: [30, 60, 0.6], thanks: [45, 20, 1],
  greet: [30, 60, 0.7], sad: [35, 90, 0.8], ability_q: [25, 12, 0.35], ability_e: [25, 12, 0.35], move: [20, 30, 0.3],
  kill: [20, 14, 0.25], attack: [10, 4, 0.12], hit: [15, 4, 0.35], idle: [5, 60, 0.6], work: [5, 45, 0.3],
  rest: [5, 60, 0.3],
};
const COMPANION_RULE = [50, 20, 1];

function tables() {
  const html = fs.readFileSync(booth, 'utf8');
  const from = html.indexOf('const CUES');
  const to = html.indexOf('const $ =');
  if (from < 0 || to < from) throw new Error('The booth tables were not found.');
  return vm.runInNewContext(`${html.slice(from, to)};LIST`);
}

function writeCues() {
  const cues = [];
  for (const [character, ch] of Object.entries(tables())) {
    for (const c of ch.cues) {
      if (!c.text) throw new Error(`${character}/${c.id} has no line.`);
      const [priority, cooldown, chance] = RULES[c.id] ?? COMPANION_RULE;
      cues.push({ id: c.id, character, text: c.text, subtitle: c.sub || c.text, priority, cooldown, chance });
    }
  }
  fs.writeFileSync(cuesPath, `{"cues":[\n${cues.map((c) => JSON.stringify(c)).join(',\n')}\n]}\n`);
  console.log(`${cues.length} cues -> ${path.relative(root, cuesPath)}`);
}

// Stored (uncompressed) entries only, which is what the booth writes.
function readZip(file) {
  const u = fs.readFileSync(file);
  const out = new Map();
  let o = 0;
  while (o + 30 <= u.length && u.readUInt32LE(o) === 0x04034b50) {
    if (u.readUInt16LE(o + 8) !== 0) throw new Error('The zip was re-compressed: use the file as the booth exported it.');
    const size = u.readUInt32LE(o + 18);
    const n = u.readUInt16LE(o + 26);
    const start = o + 30 + n + u.readUInt16LE(o + 28);
    if (start + size > u.length) throw new Error('The zip is cut short.');
    out.set(u.toString('utf8', o + 30, o + 30 + n), u.subarray(start, start + size));
    o = start + size;
  }
  if (!out.size) throw new Error('Not a booth zip.');
  return out;
}

function readFolder(dir) {
  const out = new Map();
  const walk = (rel) => {
    for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
      const name = `${rel}/${e.name}`;
      if (e.isDirectory()) walk(name);
      else if (e.isFile()) out.set(name, fs.readFileSync(path.join(dir, name)));
      else throw new Error(`Refused (not a plain file): ${name}`);
    }
  };
  walk('voice');
  return out;
}

function importExport(source, outDir) {
  const files = fs.statSync(source).isDirectory() ? readFolder(source) : readZip(source);
  const list = tables();
  const known = (character, id) => Object.hasOwn(list, character) && list[character].cues.some((c) => c.id === id);
  const manifest = JSON.parse(files.get('voice/manifest.json')?.toString('utf8') ?? 'null');
  if (!Array.isArray(manifest)) throw new Error('voice/manifest.json is missing.');
  // Everything is checked before anything is written.
  const listed = new Map();
  for (const e of manifest) {
    if (!known(e?.character, e?.id)) throw new Error(`Unknown cue in the manifest: ${e?.character}/${e?.id}`);
    listed.set(`voice/${e.character}/${e.id}.wav`, e);
  }
  const wanted = [];
  for (const [name, data] of files) {
    if (name.includes('..') || name.includes('\\') || path.isAbsolute(name)) throw new Error(`Refused path: ${name}`);
    if (name === 'voice/manifest.json' || name.startsWith('raw/')) continue;
    const m = /^voice\/([a-z_]+)\/([a-z_]+)\.wav$/.exec(name);
    if (!m || !known(m[1], m[2])) throw new Error(`Refused file: ${name}`);
    if (!listed.has(name)) throw new Error(`Not in the manifest: ${name}`);
    if (data.toString('latin1', 0, 4) !== 'RIFF' || data.toString('latin1', 8, 12) !== 'WAVE') throw new Error(`Not a wav: ${name}`);
    wanted.push([listed.get(name), data]);
  }
  const manifestPath = path.join(outDir, 'manifest.json');
  const merged = new Map();
  if (fs.existsSync(manifestPath)) for (const e of JSON.parse(fs.readFileSync(manifestPath, 'utf8'))) merged.set(`${e.character}/${e.id}`, e);
  for (const [e, data] of wanted) {
    fs.mkdirSync(path.join(outDir, e.character), { recursive: true });
    fs.writeFileSync(path.join(outDir, e.character, `${e.id}.wav`), data);
    merged.set(`${e.character}/${e.id}`, { character: e.character, id: e.id, text: String(e.text ?? ''), subtitle: String(e.subtitle ?? ''), seconds: Number(e.seconds) || 0 });
  }
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(manifestPath, `${JSON.stringify([...merged.values()], null, 1)}\n`);
  console.log(`${wanted.length} recordings -> ${outDir}\nNow run: godot --headless --path aether --import`);
}

try {
  const args = process.argv.slice(2);
  const at = args.indexOf('--out');
  const outDir = at >= 0 ? path.resolve(args.splice(at, 2)[1]) : path.join(root, 'aether/assets/voice');
  if (args[0] === '--cues') writeCues();
  else if (args[0]) importExport(path.resolve(args[0]), outDir);
  else throw new Error('Usage: node import-voices.mjs --cues | <export.zip|folder> [--out <dir>]');
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
