#!/usr/bin/env node
// verify-glb.mjs — enforce the Bevy 0.20.1 + vertex-color-only GLB contract.
//
// Usage:
//   node tools/asset-pipeline/verify-glb.mjs <file.glb | directory> [...]
//        [--profile vcol|pack] [--allow-missing-color0] [--json]
//
// Checks (errors):
//   * no EXT_meshopt_compression / KHR_mesh_quantization (bevy_gltf 0.20.1 rejects them)
//   * self-contained single-buffer GLB, no external URIs
//   * texture-free: zero images / textures / samplers, no baseColorTexture
//   * every primitive has COLOR_0 (unless --allow-missing-color0)
//   * POSITION / NORMAL / TANGENT accessors are FLOAT (not quantized)
//   * JOINTS_0 and WEIGHTS_0 come together; skin joints in range
//   * animation channels reference valid nodes and samplers
//
// Warnings (contract advice): baseColorFactor tinting COLOR_0, missing NORMAL,
// no skins, no animations, non-white baseColorFactor, etc.
import fs from 'node:fs';
import path from 'node:path';
import { readGlb, validateGlb, validatePackGlb, validateVcolProfile } from './lib/glb.mjs';

const USAGE = `verify-glb.mjs — enforce the Bevy 0.20.1 vertex-color-only GLB contract

USAGE:
  node tools/asset-pipeline/verify-glb.mjs <file.glb | directory> [...] [OPTIONS]

OPTIONS:
      --profile <vcol|pack>    vcol: strict custom GLBs (white factor, skin ranges; skins optional)
                               pack: third-party GLBs (textures allowed, must be self-contained)
      --allow-missing-color0   Treat a missing COLOR_0 as a warning (draft meshes only)
      --json                   Print machine-readable JSON
  -h, --help                   Show this help

A directory argument verifies every *.glb inside it (recursively). Exit code 1 on any failure.`;

function parseArgs(argv) {
  const opts = { targets: [], requireColor0: true, profile: null, json: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--allow-missing-color0') opts.requireColor0 = false;
    else if (arg === '--json') opts.json = true;
    else if (arg === '--profile') opts.profile = argv[++i];
    else if (arg.startsWith('--profile=')) opts.profile = arg.slice('--profile='.length);
    else if (arg.startsWith('-')) throw new Error(`unknown option '${arg}'`);
    else opts.targets.push(arg);
  }
  if (opts.profile !== null && !['vcol', 'pack'].includes(opts.profile)) throw new Error('--profile must be vcol or pack');
  return opts;
}

function collectGlbs(dir, out) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectGlbs(full, out);
    else if (entry.isFile() && entry.name.toLowerCase().endsWith('.glb')) out.push(full);
  }
}

function summarizeForLine(result, filePath) {
  const { summary } = result;
  const sizeKb = (fs.statSync(filePath).size / 1024).toFixed(1);
  const c = summary.counts;
  const anims = summary.animations.map((a) => `${a.name ?? '#' + a.index}@${a.duration}s`).join(', ') || 'none';
  const skins = summary.skins.map((s) => `${s.joints}j`).join(', ') || 'none';
  return (
    `${sizeKb} KB | prims ${c.primitivesWithColor0}/${c.primitives} COLOR_0 | ` +
    `skins ${skins} | anims: ${anims} | exts [${summary.extensionsUsed.join(', ')}]`
  );
}

function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`verify-glb: ${err.message}\n\n${USAGE}`);
    process.exit(2);
  }
  if (opts.help) {
    console.log(USAGE);
    return;
  }
  if (opts.targets.length === 0) {
    console.error(`verify-glb: no input files\n\n${USAGE}`);
    process.exit(2);
  }

  const files = [];
  for (const target of opts.targets) {
    const resolved = path.resolve(process.cwd(), target);
    if (!fs.existsSync(resolved)) {
      console.error(`verify-glb: not found: ${target}`);
      process.exit(2);
    }
    if (fs.statSync(resolved).isDirectory()) collectGlbs(resolved, files);
    else files.push(resolved);
  }
  files.sort();
  if (files.length === 0) {
    console.error('verify-glb: no *.glb files found in the given targets');
    process.exit(2);
  }

  const results = [];
  let failed = 0;
  for (const file of files) {
    let result;
    try {
      const { json, bin } = readGlb(file);
      if (opts.profile === 'pack') {
        result = validatePackGlb(json, bin);
      } else {
        result = validateGlb(json, bin, { requireColor0: opts.requireColor0 });
        if (opts.profile === 'vcol') {
          result.errors.push(...validateVcolProfile(json, bin));
          result.ok = result.errors.length === 0;
        }
      }
    } catch (err) {
      result = { ok: false, errors: [err.message], warnings: [], summary: null };
    }
    results.push({ file, ...result });
    if (!result.ok) failed += 1;

    if (!opts.json) {
      const rel = path.relative(process.cwd(), file).replace(/\\/g, '/') || file;
      console.log(`${result.ok ? 'PASS' : 'FAIL'}  ${rel}`);
      if (result.summary) console.log(`      ${summarizeForLine(result, file)}`);
      for (const warning of result.warnings) console.log(`      warning: ${warning}`);
      for (const error of result.errors) console.error(`      ERROR: ${error}`);
    }
  }

  if (opts.json) {
    console.log(JSON.stringify(results.map(({ summary, ...rest }) => ({ ...rest, counts: summary?.counts ?? null })), null, 2));
  } else {
    console.log(`\n${files.length - failed}/${files.length} file(s) passed the asset contract.`);
  }
  process.exit(failed === 0 ? 0 : 1);
}

main();
