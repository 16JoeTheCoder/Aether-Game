#!/usr/bin/env node
// sync-to-godot.mjs — verify final GLB outputs and copy them into the Godot project.
//
// The engine-agnostic pipeline writes to models/<asset_id>/ at the repo root. Godot's
// `res://` needs them inside ../aether/assets/models/ (copies, not symlinks — symlinks are
// unreliable on Windows). This tool validates every selected GLB with the same rules as
// verify-glb.mjs (COLOR_0, texture-free, Bevy/Godot-safe: no EXT_meshopt_compression or
// KHR_mesh_quantization) and only then copies it.
//
// Usage (from repo root):
//   node tools/asset-pipeline/sync-to-godot.mjs --file models/demo_mannequin/demo_mannequin_lod0.glb
//   node tools/asset-pipeline/sync-to-godot.mjs --id demo_mannequin     # all <id>_lod*.glb
//   node tools/asset-pipeline/sync-to-godot.mjs                         # every models/**/*_lod*.glb
//   node tools/asset-pipeline/sync-to-godot.mjs --id demo_mannequin --out-dir ../aether/assets/models
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readGlb, validateGlb } from './lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '..', '..');
const MODELS_DIR = path.join(REPO_ROOT, 'models');
const DEFAULT_OUT_DIR = path.resolve(REPO_ROOT, '..', 'aether', 'assets', 'models');

const USAGE = `sync-to-godot.mjs — verify final GLBs and copy them into ../aether/assets/models/

USAGE (from repo root):
  node tools/asset-pipeline/sync-to-godot.mjs [OPTIONS]

OPTIONS:
  --file <glb>             Copy one specific GLB (repeatable). Relative paths resolve from cwd, then repo root.
  --id <asset_id>          Copy <asset_id>_lod*.glb from models/ (e.g. demo_mannequin)
  --all                    Copy every models/**/*_lod*.glb (default when no --file/--id is given)
  --out-dir <dir>          Destination (default: ../aether/assets/models)
  --allow-missing-color0   Downgrade missing COLOR_0 to a warning (draft only; not for synced assets)
  -h, --help               Show this help

Only final *_lod<N>.glb files are selected by --id/--all; raw and _baked intermediates stay out of
../aether/assets/models/. Every selected file must pass validation or nothing is copied.`;

function parseArgs(argv) {
  const opts = { files: [], id: null, all: false, outDir: DEFAULT_OUT_DIR, requireColor0: true, help: false };
  const next = (i, arg) => {
    const value = argv[i];
    if (value === undefined) throw new Error(`missing value for ${arg}`);
    return value;
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--all') opts.all = true;
    else if (arg === '--allow-missing-color0') opts.requireColor0 = false;
    else if (arg === '--file') opts.files.push(next(++i, arg));
    else if (arg === '--id') opts.id = next(++i, arg);
    else if (arg === '--out-dir') opts.outDir = next(++i, arg);
    else throw new Error(`unknown argument '${arg}'`);
  }
  return opts;
}

function collectLodGlbs(dir, out) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectLodGlbs(full, out);
    else if (entry.isFile() && /_lod\d+\.glb$/i.test(entry.name)) out.push(full);
  }
}

function resolveFile(raw) {
  const fromCwd = path.resolve(process.cwd(), raw);
  if (fs.existsSync(fromCwd)) return fromCwd;
  const fromRoot = path.resolve(REPO_ROOT, raw);
  if (fs.existsSync(fromRoot)) return fromRoot;
  return fromCwd;
}

function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`sync-to-godot: ${err.message}\n\n${USAGE}`);
    process.exit(2);
  }
  if (opts.help) {
    console.log(USAGE);
    return;
  }

  let sources = [];
  if (opts.files.length > 0) {
    sources = opts.files.map(resolveFile);
  } else {
    const all = [];
    collectLodGlbs(MODELS_DIR, all);
    if (opts.id) {
      sources = all.filter((file) => path.basename(file).startsWith(`${opts.id}_lod`));
      if (sources.length === 0) {
        const ids = [...new Set(all.map((file) => path.basename(file).replace(/_lod\d+\.glb$/i, '')))];
        console.error(
          `sync-to-godot: no ${opts.id}_lod*.glb under models/. Available ids: ${ids.length > 0 ? ids.join(', ') : '(none — build an asset first)'}`,
        );
        process.exit(1);
      }
    } else {
      sources = all;
      if (sources.length === 0) {
        console.error('sync-to-godot: no models/**/*_lod*.glb found. Build an asset (or --file <glb>) first.');
        process.exit(1);
      }
    }
  }
  sources.sort();

  // Validate everything before copying anything.
  const planned = [];
  let failed = 0;
  for (const source of sources) {
    if (!fs.existsSync(source)) {
      console.error(`sync-to-godot: source not found: ${source}`);
      failed += 1;
      continue;
    }
    try {
      const { json, bin } = readGlb(source);
      const result = validateGlb(json, bin, { requireColor0: opts.requireColor0 });
      if (!result.ok) {
        console.error(`sync-to-godot: FAIL ${source}`);
        for (const error of result.errors) console.error(`  - ${error}`);
        failed += 1;
        continue;
      }
      planned.push({ source, dest: path.join(opts.outDir, path.basename(source)), result });
    } catch (err) {
      console.error(`sync-to-godot: FAIL ${source}: ${err.message}`);
      failed += 1;
    }
  }
  if (failed > 0) {
    console.error(`sync-to-godot: ${failed} file(s) failed validation; nothing was copied.`);
    process.exit(1);
  }

  fs.mkdirSync(opts.outDir, { recursive: true });
  for (const { source, dest, result } of planned) {
    fs.copyFileSync(source, dest);
    const c = result.summary.counts;
    console.log(
      `synced  ${path.relative(REPO_ROOT, source).replace(/\\/g, '/')} -> ${path.relative(REPO_ROOT, dest).replace(/\\/g, '/')}  ` +
        `(${(fs.statSync(dest).size / 1024).toFixed(1)} KB, prims ${c.primitivesWithColor0}/${c.primitives} COLOR_0, ` +
        `${c.skins} skin(s), ${c.animations} clip(s))`,
    );
    for (const warning of result.warnings) console.log(`  warning: ${warning}`);
  }
  console.log(`\n${planned.length} file(s) copied to ${path.relative(REPO_ROOT, opts.outDir).replace(/\\/g, '/')}/`);
  console.log('Godot will import them under res://assets/models/. Example:');
  console.log(
    `  godot --path ../aether res://tools/viewer.tscn -- --model res://assets/models/${path.basename(planned[0].dest)} --clip idle --time 0.5 --camera iso --out <abs>.png`,
  );
}

main();
