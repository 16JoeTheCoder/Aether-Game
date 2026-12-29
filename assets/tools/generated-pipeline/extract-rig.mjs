#!/usr/bin/env node
// extract-rig.mjs — read a reference skeleton GLB (read-only) and emit rig-manifest.json.
//
// Usage:
//   node tools/asset-pipeline/extract-rig.mjs [rig-ref/target.glb] [-o <manifest.json>] [--skin <index|name>]
//
// With no input and exactly one .glb in rig-ref/, that file is used automatically.
// The reference GLB is never modified; only the JSON manifest is written.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { animationDuration, readGlb } from './lib/glb.mjs';
import { nodeRestLocal, r6, roundArray } from './lib/rig.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '..', '..', '..');
const RIG_DIR = path.join(REPO_ROOT, 'assets', 'rig-ref');

const USAGE = `extract-rig.mjs — build rig-ref/rig-manifest.json from the target skeleton GLB

USAGE:
  node tools/asset-pipeline/extract-rig.mjs [input.glb] [OPTIONS]

OPTIONS:
  -o, --out <path>       Output manifest path (default: rig-manifest.json next to the input)
      --skin <idx|name>  Skin to use when the GLB contains more than one skin
  -h, --help             Show this help

With no input, the single *.glb file in rig-ref/ is used. The GLB is never modified.`;

function parseArgs(argv) {
  const opts = { input: null, out: null, skin: null, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') {
      opts.help = true;
    } else if (arg === '-o' || arg === '--out') {
      opts.out = argv[++i];
      if (!opts.out) throw new Error(`missing value for ${arg}`);
    } else if (arg === '--skin') {
      opts.skin = argv[++i];
      if (!opts.skin) throw new Error('missing value for --skin');
    } else if (arg.startsWith('-')) {
      throw new Error(`unknown option '${arg}'`);
    } else if (opts.input === null) {
      opts.input = arg;
    } else {
      throw new Error(`unexpected extra argument '${arg}'`);
    }
  }
  return opts;
}

function listRigGlbs() {
  if (!fs.existsSync(RIG_DIR)) return [];
  return fs
    .readdirSync(RIG_DIR)
    .filter((name) => name.toLowerCase().endsWith('.glb'))
    .sort();
}

function findParentNode(nodes) {
  const parent = new Array(nodes.length).fill(-1);
  nodes.forEach((node, index) => {
    for (const child of node.children ?? []) {
      if (Number.isInteger(child) && child >= 0 && child < nodes.length) parent[child] = index;
    }
  });
  return parent;
}

function selectSkin(skins, selector) {
  if (selector === null) {
    let best = 0;
    for (let i = 1; i < skins.length; i += 1) {
      if ((skins[i].joints ?? []).length > (skins[best].joints ?? []).length) best = i;
    }
    return best;
  }
  if (/^\d+$/.test(selector)) {
    const index = Number(selector);
    if (index >= skins.length) throw new Error(`--skin ${index} out of range (GLB has ${skins.length} skin(s))`);
    return index;
  }
  const index = skins.findIndex((skin) => skin.name === selector);
  if (index < 0) {
    throw new Error(
      `--skin '${selector}' not found; skins: ${skins
        .map((skin, i) => `${i}:${skin.name ?? '(unnamed)'}`)
        .join(', ')}`,
    );
  }
  return index;
}

function buildManifest(inputPath, skinSelector) {
  const { json, bin } = readGlb(inputPath);
  const nodes = json.nodes ?? [];
  const skins = json.skins ?? [];
  const warnings = [];

  if (nodes.length === 0) throw new Error('GLB has no nodes');
  if (skins.length === 0) {
    throw new Error(
      'GLB has no skins. The reference file must contain the skinned skeleton (export the armature + mesh with skinning).',
    );
  }
  if (skins.length > 1) {
    warnings.push(`${skins.length} skins found; selected skin ${skinSelector ?? 'with the most joints'} (override with --skin)`);
  }

  const skinIndex = selectSkin(skins, skinSelector);
  const skin = skins[skinIndex];
  const jointNodes = skin.joints ?? [];
  if (jointNodes.length === 0) throw new Error(`skin ${skinIndex} has no joints`);

  const parentOf = findParentNode(nodes);
  const jointIndexByNode = new Map(jointNodes.map((node, index) => [node, index]));
  const joints = [];
  const boneIndexByName = {};
  const duplicateNames = new Set();

  jointNodes.forEach((nodeIndex, index) => {
    const node = nodes[nodeIndex];
    if (!node) throw new Error(`skin ${skinIndex} joint ${index} references missing node ${nodeIndex}`);
    const name = node.name ?? `joint_${index}`;
    if (Object.prototype.hasOwnProperty.call(boneIndexByName, name)) {
      duplicateNames.add(name);
    } else {
      boneIndexByName[name] = index;
    }

    let parentJoint = null;
    let cursor = parentOf[nodeIndex] ?? -1;
    while (cursor !== -1 && !jointIndexByNode.has(cursor)) cursor = parentOf[cursor] ?? -1;
    if (cursor !== -1) parentJoint = jointIndexByNode.get(cursor);

    const rest = nodeRestLocal(node);
    joints.push({
      index,
      name,
      node: nodeIndex,
      parent: parentJoint,
      rest: {
        translation: roundArray(rest.translation),
        rotation: roundArray(rest.rotation),
        scale: roundArray(rest.scale),
      },
    });
  });

  for (const name of duplicateNames) {
    delete boneIndexByName[name];
    warnings.push(`duplicate joint name '${name}': omitted from boneIndexByName (use joints[].index)`);
  }

  const clips = (json.animations ?? []).map((animation, index) => ({
    index,
    name: animation.name ?? `clip_${index}`,
    duration: r6(animationDuration(json, animation, bin)),
    channels: (animation.channels ?? []).length,
  }));
  const clipNames = new Set();
  for (const clip of clips) {
    if (clipNames.has(clip.name)) warnings.push(`duplicate animation name '${clip.name}' (Bevy named_animations keeps one handle)`);
    clipNames.add(clip.name);
  }

  const relSource = path.relative(REPO_ROOT, inputPath).replace(/\\/g, '/');
  const source = relSource.startsWith('..') || path.isAbsolute(relSource) ? inputPath.replace(/\\/g, '/') : relSource;

  return {
    schema: 'rig-manifest/1',
    generatedBy: 'tools/asset-pipeline/extract-rig.mjs',
    source,
    unit: 'glTF native (meters, +Y up, right-handed)',
    skeleton: {
      skinIndex,
      skinName: skin.name ?? null,
      skinCount: skins.length,
      jointCount: joints.length,
      rootJoints: joints.filter((joint) => joint.parent === null).map((joint) => joint.index),
      skeletonNode: skin.skeleton ?? null,
      jointIndexOrder: 'skin.joints order',
    },
    joints,
    boneIndexByName,
    clips,
    warnings,
  };
}

function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`extract-rig: ${err.message}\n\n${USAGE}`);
    process.exit(2);
  }
  if (opts.help) {
    console.log(USAGE);
    return;
  }

  let inputPath;
  if (opts.input) {
    inputPath = path.resolve(process.cwd(), opts.input);
  } else {
    const candidates = listRigGlbs();
    if (candidates.length === 0) {
      console.error(
        `extract-rig: no target .glb found in ${RIG_DIR}\n` +
          `Drop the reference rig GLB into rig-ref/ (keep it read-only), then re-run.`,
      );
      process.exit(1);
    }
    if (candidates.length > 1) {
      console.error(
        `extract-rig: multiple .glb files in rig-ref/:\n  ${candidates.join('\n  ')}\n` +
          `Pass the target explicitly: node tools/asset-pipeline/extract-rig.mjs rig-ref/<file>.glb`,
      );
      process.exit(1);
    }
    inputPath = path.join(RIG_DIR, candidates[0]);
  }

  if (!fs.existsSync(inputPath)) {
    console.error(`extract-rig: input not found: ${inputPath}`);
    process.exit(1);
  }

  let manifest;
  try {
    manifest = buildManifest(inputPath, opts.skin);
  } catch (err) {
    console.error(`extract-rig: ${err.message}`);
    process.exit(1);
  }

  const outPath = opts.out ? path.resolve(process.cwd(), opts.out) : path.join(path.dirname(inputPath), 'rig-manifest.json');
  fs.writeFileSync(outPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

  console.log(`rig manifest written: ${outPath}`);
  console.log(`  source : ${manifest.source}`);
  console.log(
    `  skeleton: ${manifest.skeleton.jointCount} joints, roots [${manifest.skeleton.rootJoints.join(', ')}], skin ${manifest.skeleton.skinIndex}`,
  );
  console.log(
    `  clips  : ${manifest.clips.length === 0 ? '(none)' : manifest.clips.map((c) => `${c.name} (${c.duration}s)`).join(', ')}`,
  );
  if (manifest.warnings.length > 0) {
    for (const warning of manifest.warnings) console.warn(`  warning: ${warning}`);
  }
  console.log('  next   : node tools/asset-pipeline/anim.mjs --list   # see the built-in clip presets');
}

main();
