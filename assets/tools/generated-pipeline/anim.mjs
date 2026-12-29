#!/usr/bin/env node
// anim.mjs — bake humanoid animation clips directly into an asset GLB.
//
// Why baked glTF clips (and not procedural Rust overrides):
//   * deterministic, inspectable, and portable across Bevy versions;
//   * plays through Bevy's normal AnimationGraph/AnimationPlayer path;
//   * Bevy 0.20 core has no built-in IK, so foot-grounding and the
//     hold-then-snap head/spine jerk are solved here once, at bake time.
//
// Usage:
//   node tools/asset-pipeline/anim.mjs --in models/<id>/raw.glb [--out <baked.glb>]
//        [--clips idle,lurch,hold_then_snap] [--only] [--no-ground]
//        [--manifest rig-ref/rig-manifest.json]
//   node tools/asset-pipeline/anim.mjs --list
//
// Pose values are `[degX, degY, degZ]` rotations about the bone's own rest-pose
// local X/Y/Z axes, applied as restRotation * delta. Tune signs/axes for the
// actual rig after inspecting a frozen pose in asset_viewer.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readGlb, validateGlb, writeGlb } from './lib/glb.mjs';
import {
  IDENTITY_MAT4,
  ROLE_KEYS,
  buildParentMap,
  composeTRS,
  deltaQuatFromDegrees,
  mat4Mul,
  nodeRestLocal,
  qMul,
  qNormalize,
  r6,
  resolveBoneRoles,
} from './lib/rig.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '..', '..');
const DEFAULT_MANIFEST = path.join(REPO_ROOT, 'rig-ref', 'rig-manifest.json');

const TYPE_COMPONENTS = { SCALAR: 1, VEC3: 3, VEC4: 4 };
const ALL_ROLES = new Set(ROLE_KEYS);

const USAGE = `anim.mjs — bake foot-grounded, hold-then-snap clips into an asset GLB

USAGE:
  node tools/asset-pipeline/anim.mjs --in <raw.glb> [OPTIONS]
  node tools/asset-pipeline/anim.mjs --list

OPTIONS:
  --in <path>            Input GLB (skinned mesh + skeleton matching rig-manifest.json)
  --out <path>           Output GLB (default: <input> with _baked suffix, e.g. raw_baked.glb)
  --manifest <path>      rig-manifest.json (default: rig-ref/rig-manifest.json)
  --clips <a,b,c>        Presets to bake (default: all). Use --list to see them.
  --only                 Drop every pre-existing animation before baking
  --no-ground            Disable foot-grounding (hips height corrections)
  --list                 List clip presets and exit
  -h, --help             Show this help

CONTRACT:
  * Input skeleton node names must match rig-ref/rig-manifest.json (run extract-rig.mjs).
  * New clips are named exactly like their presets; clips with the same name are replaced.
  * Output is a self-contained, uncompressed, vertex-colored GLB (validated on write).
  * Foot-grounding shifts Hips at each key so the lowest foot/toe joint returns to its
    rest-pose world Y. It is joint-based, not mesh-skin IK.`;

// ---------------------------------------------------------------------------
// Clip presets. Poses are full poses for the roles they mention; roles omitted
// from a key use their rest rotation (delta zero) at that key.
// ---------------------------------------------------------------------------

const POSE_HOLD = {
  hips: [0, 10, 0],
  spine: [-6, 22, 8],
  chest: [-4, 14, 6],
  neck: [4, 20, 8],
  head: [8, 38, 14],
  leftUpperArm: [14, 0, 10],
  rightUpperArm: [-10, 0, -8],
  leftThigh: [-6, 0, 0],
  rightThigh: [6, 0, 0],
  leftShin: [-10, 0, 0],
  rightShin: [-6, 0, 0],
};

const POSE_SNAP = {
  hips: [0, -8, 0],
  spine: [14, -20, -8],
  chest: [10, -14, -6],
  neck: [6, -16, -8],
  head: [14, -42, -16],
  leftUpperArm: [-24, 0, 22],
  rightUpperArm: [18, 0, -18],
  leftThigh: [8, 0, 0],
  rightThigh: [-6, 0, 0],
  leftShin: [-16, 0, 0],
  rightShin: [-8, 0, 0],
};

const PRESETS = {
  idle: {
    description:
      'Looping 2.4 s breathing/sway loop. Micro-motion in spine/chest/neck/head and arms; feet stay planted.',
    duration: 2.4,
    loop: true,
    keys: [
      { t: 0.0, pose: { chest: [0, 0, 0], spine: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0], leftUpperArm: [0, 0, 0], rightUpperArm: [0, 0, 0] } },
      { t: 0.6, pose: { chest: [-1.5, 0, 0], spine: [0, 2, 0], neck: [1, -2, 0], head: [1.5, -5, 0], leftUpperArm: [2, 0, 0], rightUpperArm: [-1.5, 0, 0] } },
      { t: 1.2, pose: { chest: [2.0, 0, 0], spine: [0, 0, 0], neck: [0, 0, 0], head: [-1, 2, 0], leftUpperArm: [0, 0, 0], rightUpperArm: [2, 0, 0] } },
      { t: 1.8, pose: { chest: [-1.0, 0, 0], spine: [0, -2, 0], neck: [-1, 2, 0], head: [1, 6, 0], leftUpperArm: [-1, 0, 0], rightUpperArm: [1, 0, 0] } },
      { t: 2.4, pose: { chest: [0, 0, 0], spine: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0], leftUpperArm: [0, 0, 0], rightUpperArm: [0, 0, 0] } },
    ],
  },
  lurch: {
    description:
      'Looping 1.2 s shamble. Alternating thigh swing + knee bend, counter-swinging arms, forward lean. Hips height is baked per key so the lowest foot/toe joint stays on the rest ground level.',
    duration: 1.2,
    loop: true,
    keys: [
      {
        t: 0.0,
        pose: {
          hips: [0, 4, 0], spine: [8, 0, 0], chest: [4, 6, 0], neck: [-2, 0, 0], head: [-6, -4, 0],
          leftThigh: [24, 0, 0], leftShin: [-8, 0, 0], rightThigh: [-16, 0, 0], rightShin: [-28, 0, 0],
          leftUpperArm: [-20, 0, 0], rightUpperArm: [18, 0, 0],
        },
      },
      {
        t: 0.3,
        pose: {
          hips: [0, 0, 0], spine: [9, 0, 0], chest: [4, 0, 0], neck: [-2, 0, 0], head: [-7, 0, 0],
          leftThigh: [4, 0, 0], leftShin: [-4, 0, 0], rightThigh: [-2, 0, 0], rightShin: [-38, 0, 0],
          leftUpperArm: [-6, 0, 0], rightUpperArm: [4, 0, 0],
        },
      },
      {
        t: 0.6,
        pose: {
          hips: [0, -4, 0], spine: [8, 0, 0], chest: [4, -6, 0], neck: [-2, 0, 0], head: [-6, 4, 0],
          rightThigh: [24, 0, 0], rightShin: [-8, 0, 0], leftThigh: [-16, 0, 0], leftShin: [-28, 0, 0],
          rightUpperArm: [-20, 0, 0], leftUpperArm: [18, 0, 0],
        },
      },
      {
        t: 0.9,
        pose: {
          hips: [0, 0, 0], spine: [9, 0, 0], chest: [4, 0, 0], neck: [-2, 0, 0], head: [-7, 0, 0],
          rightThigh: [4, 0, 0], rightShin: [-4, 0, 0], leftThigh: [-2, 0, 0], leftShin: [-38, 0, 0],
          rightUpperArm: [-6, 0, 0], leftUpperArm: [4, 0, 0],
        },
      },
      {
        t: 1.2,
        pose: {
          hips: [0, 4, 0], spine: [8, 0, 0], chest: [4, 6, 0], neck: [-2, 0, 0], head: [-6, -4, 0],
          leftThigh: [24, 0, 0], leftShin: [-8, 0, 0], rightThigh: [-16, 0, 0], rightShin: [-28, 0, 0],
          leftUpperArm: [-20, 0, 0], rightUpperArm: [18, 0, 0],
        },
      },
    ],
  },
  hold_then_snap: {
    description:
      'Non-looping 2.2 s jerky scare: ramps 0-0.22 s into an off-axis head/spine twist, holds it until 1.58 s, snaps to the opposite twist + forward jolt in 0.12 s (LINEAR keys), then holds. Foot-grounding keeps the feet planted through the twist.',
    duration: 2.2,
    loop: false,
    keys: [
      { t: 0.0, pose: {} },
      { t: 0.22, pose: POSE_HOLD },
      { t: 0.9, pose: POSE_HOLD },
      { t: 1.58, pose: POSE_HOLD },
      { t: 1.7, pose: POSE_SNAP },
      { t: 2.2, pose: POSE_SNAP },
    ],
  },
};

const PRESET_ORDER = ['idle', 'lurch', 'hold_then_snap'];

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

function parseArgs(argv) {
  const opts = {
    input: null,
    out: null,
    manifest: DEFAULT_MANIFEST,
    clips: null,
    only: false,
    ground: true,
    list: false,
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
    else if (arg === '--list') opts.list = true;
    else if (arg === '--only') opts.only = true;
    else if (arg === '--no-ground') opts.ground = false;
    else if (arg === '--in') opts.input = next(++i, arg);
    else if (arg === '--out') opts.out = next(++i, arg);
    else if (arg === '--manifest') opts.manifest = next(++i, arg);
    else if (arg === '--clips') opts.clips = next(++i, arg).split(',').map((s) => s.trim()).filter(Boolean);
    else throw new Error(`unknown argument '${arg}'`);
  }
  return opts;
}

function printPresetList() {
  console.log('Clip presets (baked by anim.mjs):');
  for (const name of PRESET_ORDER) {
    const preset = PRESETS[name];
    console.log(`\n  ${name}  (${preset.duration}s, ${preset.loop ? 'loop' : 'one-shot'})`);
    console.log(`    ${preset.description}`);
    console.log(`    roles: ${[...new Set(preset.keys.flatMap((k) => Object.keys(k.pose)))].join(', ')}`);
  }
  console.log('\nRoles are resolved heuristically from rig-manifest.json bone names (Hips, Spine, Chest, Neck, Head,');
  console.log('Left/Right UpperArm, Thigh/UpLeg, Shin/Leg, Foot, Toe; Mixamo and Quaternius naming supported).');
}

// ---------------------------------------------------------------------------
// Rig context
// ---------------------------------------------------------------------------

function loadManifest(manifestPath) {
  if (!fs.existsSync(manifestPath)) {
    throw new Error(
      `manifest not found: ${manifestPath}\nRun: node tools/asset-pipeline/extract-rig.mjs  (with the target .glb in rig-ref/)`,
    );
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  if (!Array.isArray(manifest.joints) || manifest.joints.length === 0) {
    throw new Error(`${manifestPath}: manifest has no joints[]; re-run extract-rig.mjs`);
  }
  return manifest;
}

function resolveInputRig(doc, manifest) {
  const nodes = doc.nodes ?? [];
  const nodesByName = new Map();
  nodes.forEach((node, index) => {
    if (typeof node.name === 'string' && !nodesByName.has(node.name)) nodesByName.set(node.name, index);
  });
  const lowerByName = new Map();
  for (const [name, index] of nodesByName) {
    const lower = name.toLowerCase();
    if (!lowerByName.has(lower)) lowerByName.set(lower, index);
  }

  const joints = [];
  const missing = [];
  for (const joint of manifest.joints) {
    let nodeIndex = nodesByName.get(joint.name);
    if (nodeIndex === undefined) nodeIndex = lowerByName.get(String(joint.name).toLowerCase());
    if (nodeIndex === undefined) missing.push(joint.name);
    else joints.push({ name: joint.name, node: nodeIndex });
  }
  if (missing.length > 0) {
    throw new Error(
      `input skeleton does not match rig-ref manifest: missing node names [${missing.slice(0, 12).join(', ')}` +
        `${missing.length > 12 ? ', ...' : ''}]. Build the mesh/skin from the target rig, or re-run extract-rig.mjs.`,
    );
  }

  const { roles, names, unresolved } = resolveBoneRoles(joints);
  const parentOf = buildParentMap(nodes);
  const restLocal = nodes.map(nodeRestLocal);

  const dedupe = (list) => [...new Set(list.filter((n) => n !== null && n !== undefined))];
  let groundJoints = dedupe([roles.leftToe, roles.rightToe, roles.leftFoot, roles.rightFoot]);
  if (groundJoints.length === 0) groundJoints = dedupe([roles.leftShin, roles.rightShin]);

  const ctx = { nodes, parentOf, restLocal, roles, names, unresolved, groundJoints, hipsNode: roles.hips ?? null, groundY: 0 };
  if (ctx.hipsNode !== null && groundJoints.length > 0) {
    const rest = computeWorldMatrices(ctx, { quats: new Map(), hips: null });
    ctx.groundY = Math.min(...groundJoints.map((node) => rest.resolve(node)[13]));
  }
  return ctx;
}

/**
 * Compute world matrices for every node under a pose.
 * overrides.quats: Map<nodeIndex, quat> local rotation overrides
 * overrides.hips:  { node, translation } local translation override for the hips bone
 */
function computeWorldMatrices(ctx, overrides) {
  const world = new Array(ctx.nodes.length);
  const visiting = new Set();

  const resolve = (index) => {
    if (world[index]) return world[index];
    if (visiting.has(index)) throw new Error(`node hierarchy contains a cycle at node ${index}`);
    visiting.add(index);
    const rest = ctx.restLocal[index];
    const rotation = overrides.quats.get(index) ?? rest.rotation;
    const translation =
      overrides.hips && overrides.hips.node === index ? overrides.hips.translation : rest.translation;
    const local = composeTRS(translation, rotation, rest.scale);
    const parent = ctx.parentOf[index] ?? -1;
    world[index] = parent >= 0 ? mat4Mul(resolve(parent), local) : local;
    visiting.delete(index);
    return world[index];
  };

  return { world, resolve };
}

function poseQuats(ctx, pose) {
  const quats = new Map();
  for (const [role, degrees] of Object.entries(pose)) {
    const node = ctx.roles[role];
    if (node === null || node === undefined) continue;
    quats.set(node, qNormalize(qMul(ctx.restLocal[node].rotation, deltaQuatFromDegrees(degrees))));
  }
  return quats;
}

/**
 * Foot-grounding: for every key, shift the hips' local translation so that the lowest
 * foot/toe joint sits at its rest-pose world Y. Handles rotated/scaled armature parents
 * by converting the world-space Y shift through the parent's inverse rotation.
 */
function groundKeys(ctx, keys, options) {
  const restHipsT = ctx.hipsNode !== null ? [...ctx.restLocal[ctx.hipsNode].translation] : [0, 0, 0];
  const results = keys.map((key) => ({ t: key.t, translation: [...restHipsT], applied: false, magnitude: 0 }));
  if (!options.ground || ctx.hipsNode === null || ctx.groundJoints.length === 0) {
    return { results, maxCorrection: 0, enabled: false };
  }

  const hipsNode = ctx.hipsNode;
  const hipsParent = ctx.parentOf[hipsNode] ?? -1;
  let maxCorrection = 0;

  keys.forEach((key, keyIndex) => {
    const quats = poseQuats(ctx, key.pose);
    const localCorr = [0, 0, 0];
    for (let iteration = 0; iteration < 4; iteration += 1) {
      const hipsT = [restHipsT[0] + localCorr[0], restHipsT[1] + localCorr[1], restHipsT[2] + localCorr[2]];
      const { resolve } = computeWorldMatrices(ctx, { quats, hips: { node: hipsNode, translation: hipsT } });
      let minY = Infinity;
      for (const joint of ctx.groundJoints) minY = Math.min(minY, resolve(joint)[13]);
      const deltaY = ctx.groundY - minY;
      if (Math.abs(deltaY) < 1e-6) break;

      const parentWorld = hipsParent >= 0 ? resolve(hipsParent) : IDENTITY_MAT4;
      const c0 = [parentWorld[0], parentWorld[1], parentWorld[2]];
      const c1 = [parentWorld[4], parentWorld[5], parentWorld[6]];
      const c2 = [parentWorld[8], parentWorld[9], parentWorld[10]];
      const denom = (c) => Math.max(c[0] * c[0] + c[1] * c[1] + c[2] * c[2], 1e-12);
      localCorr[0] += (c0[1] * deltaY) / denom(c0);
      localCorr[1] += (c1[1] * deltaY) / denom(c1);
      localCorr[2] += (c2[1] * deltaY) / denom(c2);
    }
    const magnitude = Math.hypot(localCorr[0], localCorr[1], localCorr[2]);
    results[keyIndex] = {
      t: key.t,
      translation: [restHipsT[0] + localCorr[0], restHipsT[1] + localCorr[1], restHipsT[2] + localCorr[2]],
      applied: magnitude > 1e-6,
      magnitude,
    };
    maxCorrection = Math.max(maxCorrection, magnitude);
  });

  return { results, maxCorrection, enabled: true };
}

// ---------------------------------------------------------------------------
// GLB animation writer
// ---------------------------------------------------------------------------

function createGlbWriter(doc, originalBin) {
  if (!Array.isArray(doc.buffers) || doc.buffers.length === 0 || doc.buffers[0].uri !== undefined) {
    throw new Error('expected a self-contained GLB with one embedded buffer (no buffers[0].uri)');
  }
  if (doc.buffers.length > 1) {
    throw new Error('expected exactly one embedded buffer; multi-buffer GLBs are not supported');
  }
  doc.bufferViews ??= [];
  doc.accessors ??= [];

  let base = Buffer.from(originalBin);
  const alignPad = (4 - (base.length % 4)) % 4;
  if (alignPad) base = Buffer.concat([base, Buffer.alloc(alignPad, 0)]);

  const chunks = [];
  let extraLength = 0;

  function addFloatAccessor(values, type, { minMax = false } = {}) {
    const comps = TYPE_COMPONENTS[type];
    if (!comps) throw new Error(`internal: unsupported accessor type ${type}`);
    if (values.length % comps !== 0) throw new Error('internal: accessor value count mismatch');
    const f32 = values.map((v) => Math.fround(v));
    const buf = Buffer.alloc(f32.length * 4);
    for (let i = 0; i < f32.length; i += 1) buf.writeFloatLE(f32[i], i * 4);

    const byteOffset = base.length + extraLength;
    const viewIndex = doc.bufferViews.length;
    doc.bufferViews.push({ buffer: 0, byteOffset, byteLength: buf.length });
    chunks.push(buf);
    extraLength += buf.length;

    const count = f32.length / comps;
    const accessor = { bufferView: viewIndex, componentType: 5126, count, type };
    if (minMax) {
      const min = new Array(comps).fill(Infinity);
      const max = new Array(comps).fill(-Infinity);
      for (let i = 0; i < count; i += 1) {
        for (let c = 0; c < comps; c += 1) {
          const value = f32[i * comps + c];
          if (value < min[c]) min[c] = value;
          if (value > max[c]) max[c] = value;
        }
      }
      accessor.min = min;
      accessor.max = max;
    }
    doc.accessors.push(accessor);
    return doc.accessors.length - 1;
  }

  function finishBin() {
    return chunks.length > 0 ? Buffer.concat([base, ...chunks]) : base;
  }

  return { addFloatAccessor, finishBin };
}

function bakeClip(doc, ctx, name, preset, writer, options) {
  const keys = [...preset.keys].sort((a, b) => a.t - b.t).map((key) => ({ t: key.t, pose: key.pose ?? {} }));
  if (keys.length < 2) throw new Error(`preset '${name}' needs at least two keys`);
  if (Math.abs(keys[0].t) > 1e-9) throw new Error(`preset '${name}': first key must be at t=0`);
  for (let i = 1; i < keys.length; i += 1) {
    if (!(keys[i].t > keys[i - 1].t)) throw new Error(`preset '${name}': key times must strictly increase`);
  }
  if (Math.abs(keys[keys.length - 1].t - preset.duration) > 1e-6) {
    throw new Error(`preset '${name}': last key must land exactly on duration ${preset.duration}`);
  }
  for (const key of keys) {
    for (const role of Object.keys(key.pose)) {
      if (!ALL_ROLES.has(role)) throw new Error(`preset '${name}': unknown bone role '${role}'`);
      const value = key.pose[role];
      if (!Array.isArray(value) || value.length !== 3 || value.some((v) => !Number.isFinite(v))) {
        throw new Error(`preset '${name}': role '${role}' must be [degX, degY, degZ] at t=${key.t}`);
      }
    }
  }

  const clipRoles = new Set();
  for (const key of keys) {
    for (const role of Object.keys(key.pose)) {
      if (ctx.roles[role] !== null && ctx.roles[role] !== undefined) clipRoles.add(role);
    }
  }
  const orderedRoles = ROLE_KEYS.filter((role) => clipRoles.has(role));
  const ground = groundKeys(ctx, keys, options);

  const samplers = [];
  const channels = [];
  const times = keys.map((key) => key.t);
  const inputAccessor = writer.addFloatAccessor(times, 'SCALAR', { minMax: true });

  for (const role of orderedRoles) {
    const node = ctx.roles[role];
    const restRotation = ctx.restLocal[node].rotation;
    const values = [];
    for (const key of keys) {
      const q = qNormalize(qMul(restRotation, deltaQuatFromDegrees(key.pose[role] ?? [0, 0, 0])));
      values.push(q[0], q[1], q[2], q[3]);
    }
    const output = writer.addFloatAccessor(values, 'VEC4');
    samplers.push({ input: inputAccessor, output, interpolation: 'LINEAR' });
    channels.push({ sampler: samplers.length - 1, target: { node, path: 'rotation' } });
  }

  const hipsTranslated = ctx.hipsNode !== null && ground.results.some((result) => result.applied);
  if (hipsTranslated) {
    const values = [];
    for (const result of ground.results) values.push(...result.translation);
    const output = writer.addFloatAccessor(values, 'VEC3');
    samplers.push({ input: inputAccessor, output, interpolation: 'LINEAR' });
    channels.push({ sampler: samplers.length - 1, target: { node: ctx.hipsNode, path: 'translation' } });
  }

  if (channels.length === 0) {
    const requested = [...new Set(keys.flatMap((key) => Object.keys(key.pose)))];
    throw new Error(
      `preset '${name}' produced no channels: none of its roles [${requested.join(', ')}] resolved on this rig ` +
        `(resolved roles: ${orderedRoles.length})`,
    );
  }

  const animation = { name, channels, samplers };
  doc.animations ??= [];
  doc.animations = doc.animations.filter((existing) => existing.name !== name);
  doc.animations.push(animation);

  return {
    name,
    duration: preset.duration,
    loop: preset.loop,
    keys: keys.length,
    channels: channels.length,
    rotatedBones: orderedRoles.map((role) => `${role}=${ctx.names[role]}`),
    groundApplied: hipsTranslated,
    groundedKeys: ground.results.filter((result) => result.applied).length,
    maxGroundCorrection: r6(ground.maxCorrection),
  };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`anim: ${err.message}\n\n${USAGE}`);
    process.exit(2);
  }
  if (opts.help) {
    console.log(USAGE);
    return;
  }
  if (opts.list) {
    printPresetList();
    return;
  }
  if (!opts.input) {
    console.error(`anim: --in <raw.glb> is required (or use --list)\n\n${USAGE}`);
    process.exit(2);
  }

  const inputPath = path.resolve(process.cwd(), opts.input);
  if (!fs.existsSync(inputPath)) {
    console.error(`anim: input not found: ${inputPath}`);
    process.exit(1);
  }
  if (path.extname(inputPath).toLowerCase() !== '.glb') {
    console.error(`anim: input must be a binary .glb (got ${path.basename(inputPath)})`);
    process.exit(1);
  }
  const outPath = opts.out
    ? path.resolve(process.cwd(), opts.out)
    : path.join(path.dirname(inputPath), `${path.basename(inputPath, path.extname(inputPath))}_baked.glb`);

  const selected = opts.clips ?? PRESET_ORDER;
  for (const name of selected) {
    if (!Object.prototype.hasOwnProperty.call(PRESETS, name)) {
      console.error(`anim: unknown clip preset '${name}'. Available: ${PRESET_ORDER.join(', ')}`);
      process.exit(2);
    }
  }
  if (selected.length === 0) {
    console.error('anim: --clips resolved to an empty list');
    process.exit(2);
  }

  let manifest;
  let ctx;
  let writer;
  let reports = [];
  let doc;
  try {
    manifest = loadManifest(path.resolve(process.cwd(), opts.manifest));
    const glb = readGlb(inputPath);
    doc = glb.json;
    ctx = resolveInputRig(doc, manifest);
    writer = createGlbWriter(doc, glb.bin);

    if (opts.only) doc.animations = [];

    console.log(`rig: ${manifest.source} (${manifest.joints.length} joints)`);
    const resolved = ROLE_KEYS.filter((role) => ctx.roles[role] !== null).map(
      (role) => `${role}=${ctx.names[role]}`,
    );
    console.log(`resolved roles: ${resolved.length > 0 ? resolved.join(', ') : '(none)'}`);
    if (ctx.unresolved.length > 0) console.log(`unresolved roles: ${ctx.unresolved.join(', ')}`);
    if (ctx.hipsNode === null) console.warn('warning: no Hips/Pelvis bone resolved; foot-grounding disabled');
    else if (ctx.groundJoints.length === 0) console.warn('warning: no foot/toe joints resolved; foot-grounding disabled');
    else if (!opts.ground) console.log('foot-grounding: disabled (--no-ground)');
    else console.log(`foot-grounding: on (${ctx.groundJoints.length} ground joints, rest ground Y=${r6(ctx.groundY)})`);

    for (const name of selected) {
      const report = bakeClip(doc, ctx, name, PRESETS[name], writer, { ground: opts.ground });
      reports.push(report);
    }
  } catch (err) {
    console.error(`anim: ${err.message}`);
    process.exit(1);
  }

  const newBin = writer.finishBin();
  writeGlb(outPath, doc, newBin);
  const validation = validateGlb(doc, newBin, { requireColor0: true });

  console.log(`\nbaked ${reports.length} clip(s) -> ${outPath}`);
  for (const report of reports) {
    console.log(
      `  ${report.name}: ${report.duration}s ${report.loop ? 'loop' : 'one-shot'}, ${report.keys} keys, ` +
        `${report.channels} channels` +
        (report.groundApplied
          ? `, hips grounded on ${report.groundedKeys}/${report.keys} keys (max correction ${report.maxGroundCorrection} local units)`
          : ', no hips translation channel'),
    );
    console.log(`    bones: ${report.rotatedBones.join(', ')}`);
  }
  console.log(`  clips now in file: ${(doc.animations ?? []).map((a) => a.name ?? '(unnamed)').join(', ') || '(none)'}`);

  if (validation.warnings.length > 0) {
    for (const warning of validation.warnings) console.warn(`validation warning: ${warning}`);
  }
  if (validation.ok) {
    console.log('validation: PASS (COLOR_0 on every primitive, texture-free, Bevy 0.20.1-safe extensions)');
  } else {
    console.error('validation: FAIL');
    for (const error of validation.errors) console.error(`  - ${error}`);
    process.exit(1);
  }
}

main();
