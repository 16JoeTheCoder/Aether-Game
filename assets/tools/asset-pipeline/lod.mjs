#!/usr/bin/env node
// lod.mjs — run gltfpack with Bevy 0.20.1-safe flags and validate the LOD outputs.
//
// gltfpack is used ONLY as a mesh simplifier here. gltfpack quantizes by default
// (KHR_mesh_quantization) and -c/-cc/-cz add EXT_meshopt_compression; bevy_gltf
// 0.20.1 supports neither extension. Therefore the flags are frozen to:
//
//     -i <in> -o <out> -noq -kn -km -si <ratio>
//
// No -c, -cc or -cz. Ever.
//
// Usage:
//   node tools/asset-pipeline/lod.mjs --in models/<id>/baked.glb --out-dir models/<id> --id <id>
//        [--ratios 1.0,0.5,0.25] [--gltfpack gltfpack] [--allow-missing-color0]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { readGlb, validateGlb } from './lib/glb.mjs';

const SAFE_FLAGS = ['-noq', '-kn', '-km'];
const USAGE = `lod.mjs — Bevy 0.20.1-safe gltfpack simplification (LOD0/1/2)

USAGE:
  node tools/asset-pipeline/lod.mjs --in <baked.glb> [OPTIONS]

OPTIONS:
  --in <path>              Input GLB (normally models/<id>/<something>_baked.glb)
  --out-dir <dir>          Output directory (default: directory of --in)
  --id <asset_id>          Output base name -> <id>_lod0.glb, <id>_lod1.glb, ... (default: derived from --in)
  --ratios <r0,r1,r2>      Simplify ratios (default: 1.0,0.5,0.25)
  --gltfpack <cmd>         gltfpack executable (default: gltfpack on PATH)
  --allow-missing-color0   Downgrade missing COLOR_0 to a warning (draft only)
  -h, --help               Show this help

For each ratio R this runs exactly:
  gltfpack -i <in> -o <out> -noq -kn -km -si R
(-noq disables KHR_mesh_quantization; omitting -c/-cc/-cz avoids EXT_meshopt_compression;
 -kn/-km keep named joints and materials.) Every output is then validated with the same
checks as verify-glb.mjs, and its skin joint names must match the input rig.`;

function parseArgs(argv) {
  const opts = {
    input: null,
    outDir: null,
    id: null,
    ratios: [1.0, 0.5, 0.25],
    gltfpack: 'gltfpack',
    requireColor0: true,
    help: false,
  };
  const next = (i, arg) => {
    const value = argv[i];
    if (value === undefined) throw new Error(`missing value for ${arg}`);
    return value;
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--allow-missing-color0') opts.requireColor0 = false;
    else if (arg === '--in') opts.input = next(++i, arg);
    else if (arg === '--out-dir') opts.outDir = next(++i, arg);
    else if (arg === '--id') opts.id = next(++i, arg);
    else if (arg === '--gltfpack') opts.gltfpack = next(++i, arg);
    else if (arg === '--ratios') {
      opts.ratios = next(++i, arg).split(',').map((s) => Number(s.trim()));
    } else throw new Error(`unknown argument '${arg}'`);
  }
  return opts;
}

function defaultId(inputPath) {
  return path
    .basename(inputPath, path.extname(inputPath))
    .replace(/[_-](baked|raw|skinned|final)$/i, '');
}

/** Joint names of the largest skin, or [] when the model is unskinned. */
function primarySkinJointNames(json) {
  const nodes = json.nodes ?? [];
  let best = null;
  for (const skin of json.skins ?? []) {
    if (!best || (skin.joints ?? []).length > (best.joints ?? []).length) best = skin;
  }
  if (!best) return [];
  return (best.joints ?? []).map((nodeIndex) => nodes[nodeIndex]?.name ?? `#${nodeIndex}`);
}

function sameNameSet(a, b) {
  if (a.length !== b.length) return false;
  const setB = new Set(b);
  return a.every((name) => setB.has(name));
}

function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`lod: ${err.message}\n\n${USAGE}`);
    process.exit(2);
  }
  if (opts.help) {
    console.log(USAGE);
    return;
  }
  if (!opts.input) {
    console.error(`lod: --in <baked.glb> is required\n\n${USAGE}`);
    process.exit(2);
  }
  if (opts.ratios.length === 0 || opts.ratios.some((r) => !Number.isFinite(r) || r <= 0 || r > 1)) {
    console.error('lod: --ratios values must be numbers in (0, 1]');
    process.exit(2);
  }
  if (opts.ratios.length > 6) {
    console.error('lod: at most 6 LOD ratios are supported');
    process.exit(2);
  }

  const inputPath = path.resolve(process.cwd(), opts.input);
  if (!fs.existsSync(inputPath)) {
    console.error(`lod: input not found: ${inputPath}`);
    process.exit(1);
  }
  const outDir = path.resolve(process.cwd(), opts.outDir ?? path.dirname(inputPath));
  fs.mkdirSync(outDir, { recursive: true });
  const id = opts.id ?? defaultId(inputPath);
  if (!/^[A-Za-z0-9_.-]+$/.test(id)) {
    console.error(`lod: --id '${id}' contains unsupported characters (use letters, digits, _ . -)`);
    process.exit(2);
  }

  let inputJson;
  let inputBin;
  try {
    const glb = readGlb(inputPath);
    inputJson = glb.json;
    inputBin = glb.bin;
  } catch (err) {
    console.error(`lod: cannot read input: ${err.message}`);
    process.exit(1);
  }
  const inputPrecheck = validateGlb(inputJson, inputBin, { requireColor0: opts.requireColor0 });
  if (!inputPrecheck.ok) {
    console.error('lod: input already fails the asset contract; fix it before running gltfpack:');
    for (const error of inputPrecheck.errors) console.error(`  - ${error}`);
    process.exit(1);
  }
  const inputJoints = primarySkinJointNames(inputJson);
  const inputClipNames = (inputJson.animations ?? []).map((a) => a.name).filter((n) => typeof n === 'string');

  console.log(`input : ${inputPath}`);
  console.log(`id    : ${id}`);
  console.log(`flags : ${SAFE_FLAGS.join(' ')} -si <ratio>   (never -c / -cc / -cz)`);
  console.log(`joints: ${inputJoints.length === 0 ? 'unskinned' : inputJoints.length}`);
  console.log(`clips : ${inputClipNames.length === 0 ? '(none)' : inputClipNames.join(', ')}\n`);

  let failed = 0;
  for (const [index, ratio] of opts.ratios.entries()) {
    const outPath = path.join(outDir, `${id}_lod${index}.glb`);
    const args = ['-i', inputPath, '-o', outPath, ...SAFE_FLAGS, '-si', String(ratio)];
    const run = spawnSync(opts.gltfpack, args, { encoding: 'utf8', windowsHide: true });

    if (run.error) {
      if (run.error.code === 'ENOENT') {
        console.error(
          `gltfpack not found ('${opts.gltfpack}'). Install it from ` +
            'https://github.com/zeux/meshoptimizer/releases (gltfpack-*.zip) and put it on PATH.',
        );
        process.exit(127);
      }
      console.error(`lod: failed to execute gltfpack: ${run.error.message}`);
      process.exit(1);
    }
    if (run.status !== 0) {
      console.error(`lod${index} (si=${ratio}): gltfpack exited with ${run.status}`);
      if (run.stdout) console.error(run.stdout.trim());
      if (run.stderr) console.error(run.stderr.trim());
      failed += 1;
      continue;
    }
    if (run.stderr && run.stderr.trim()) {
      console.warn(`gltfpack[${index}] stderr: ${run.stderr.trim()}`);
    }
    if (!fs.existsSync(outPath)) {
      console.error(`lod${index}: gltfpack reported success but ${outPath} was not written`);
      failed += 1;
      continue;
    }

    let result;
    let outJson;
    try {
      const glb = readGlb(outPath);
      outJson = glb.json;
      result = validateGlb(outJson, glb.bin, { requireColor0: opts.requireColor0 });
    } catch (err) {
      result = { ok: false, errors: [`cannot read output: ${err.message}`], warnings: [], summary: null };
    }

    // Rig contract: gltfpack must not drop or rename the target skeleton's joints.
    const outJoints = outJson ? primarySkinJointNames(outJson) : [];
    if (inputJoints.length > 0) {
      if (outJoints.length === 0) {
        result.errors.push('output lost its skin/skeleton (input had joints)');
      } else if (!sameNameSet(inputJoints, outJoints)) {
        const missing = inputJoints.filter((n) => !outJoints.includes(n));
        const added = outJoints.filter((n) => !inputJoints.includes(n));
        result.errors.push(
          `skin joint names changed (missing: [${missing.slice(0, 8).join(', ')}], added: [${added.slice(0, 8).join(', ')}])`,
        );
      }
      result.ok = result.errors.length === 0;
    }
    // Animations: LOD0 should keep every clip; LOD1+ missing clips are a warning.
    if (outJson) {
      const outClips = new Set((outJson.animations ?? []).map((a) => a.name).filter(Boolean));
      const missingClips = inputClipNames.filter((name) => !outClips.has(name));
      if (missingClips.length > 0) {
        const note = `clips missing from output: ${missingClips.join(', ')}`;
        if (index === 0) {
          result.errors.push(`LOD0 must keep all clips: ${note}`);
          result.ok = false;
        } else {
          result.warnings.push(note);
        }
      }
    }

    const sizeKb = fs.existsSync(outPath) ? (fs.statSync(outPath).size / 1024).toFixed(1) : '?';
    const counts = result.summary?.counts;
    console.log(
      `${result.ok ? 'PASS' : 'FAIL'}  lod${index}  si=${ratio}  -> ${path.relative(process.cwd(), outPath).replace(/\\/g, '/')}  ` +
        `(${sizeKb} KB${counts ? `, prims ${counts.primitivesWithColor0}/${counts.primitives} COLOR_0, ${counts.animations} clip(s)` : ''})`,
    );
    for (const warning of result.warnings) console.log(`      warning: ${warning}`);
    for (const error of result.errors) console.error(`      ERROR: ${error}`);
    if (!result.ok) failed += 1;
  }

  console.log(failed === 0 ? '\nall LODs passed.' : `\n${failed} LOD(s) failed.`);
  process.exit(failed === 0 ? 0 : 1);
}

main();
