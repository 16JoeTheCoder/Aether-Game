#!/usr/bin/env node
// smoke-test.mjs — structural self-test of the pipeline with a synthetic 20-joint rig.
//
// Creates a throwaway skinned GLB in the OS temp directory (never touches rig-ref/ or
// models/), then runs verify -> extract-rig -> anim -> verify -> grounding re-check, and
// optionally gltfpack LODs when gltfpack is on PATH. The synthetic bind matrices are
// identity, so the file is for pipeline verification only, not viewer/visual use.
//
// Usage: node tools/asset-pipeline/smoke-test.mjs [--keep]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readGlb, summarizeGlb, validateGlb, writeGlb } from './lib/glb.mjs';
import { buildParentMap, composeTRS, mat4Mul, nodeRestLocal } from './lib/rig.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const keep = process.argv.includes('--keep');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'asset-pipeline-smoke-'));
let failures = 0;

function check(label, condition, detail = '') {
  console.log(`${condition ? 'ok  ' : 'FAIL'}  ${label}${detail ? `  ${detail}` : ''}`);
  if (!condition) failures += 1;
}

function run(script, args) {
  const result = spawnSync(process.execPath, [path.join(HERE, script), ...args], { encoding: 'utf8' });
  return { status: result.status, out: result.stdout ?? '', err: result.stderr ?? '' };
}

// ---- synthetic skinned rig -----------------------------------------------------------------
const JOINTS = [
  ['Root', null, [0, 0, 0]],
  ['Hips', 'Root', [0, 1.0, 0]],
  ['Spine', 'Hips', [0, 0.22, 0]],
  ['Chest', 'Spine', [0, 0.2, 0]],
  ['Neck', 'Chest', [0, 0.18, 0]],
  ['Head', 'Neck', [0, 0.12, 0]],
  ['LeftUpperArm', 'Chest', [0.18, 0.14, 0]],
  ['LeftForeArm', 'LeftUpperArm', [0, 0.28, 0]],
  ['LeftHand', 'LeftForeArm', [0, 0.26, 0]],
  ['RightUpperArm', 'Chest', [-0.18, 0.14, 0]],
  ['RightForeArm', 'RightUpperArm', [0, 0.28, 0]],
  ['RightHand', 'RightForeArm', [0, 0.26, 0]],
  ['LeftUpLeg', 'Hips', [0.1, -0.05, 0]],
  ['LeftLeg', 'LeftUpLeg', [0, -0.42, 0]],
  ['LeftFoot', 'LeftLeg', [0, -0.42, 0]],
  ['LeftToeBase', 'LeftFoot', [0, -0.06, 0.12]],
  ['RightUpLeg', 'Hips', [-0.1, -0.05, 0]],
  ['RightLeg', 'RightUpLeg', [0, -0.42, 0]],
  ['RightFoot', 'RightLeg', [0, -0.42, 0]],
  ['RightToeBase', 'RightFoot', [0, -0.06, 0.12]],
];

function buildSyntheticGlb(file) {
  const nodes = JOINTS.map(([name, , translation]) => ({ name, translation }));
  const indexByName = new Map(JOINTS.map(([name], i) => [name, i]));
  JOINTS.forEach(([, parent], i) => {
    if (parent !== null) (nodes[indexByName.get(parent)].children ??= []).push(i);
  });

  let bin = Buffer.alloc(0);
  const views = [];
  const accessors = [];
  const append = (buf, target) => {
    const pad = (4 - (bin.length % 4)) % 4;
    if (pad) bin = Buffer.concat([bin, Buffer.alloc(pad, 0)]);
    const byteOffset = bin.length;
    bin = Buffer.concat([bin, buf]);
    views.push({ buffer: 0, byteOffset, byteLength: buf.length, ...(target ? { target } : {}) });
    return views.length - 1;
  };
  const f32 = (arr) => {
    const buf = Buffer.alloc(arr.length * 4);
    arr.forEach((v, i) => buf.writeFloatLE(v, i * 4));
    return buf;
  };
  const u16 = (arr) => {
    const buf = Buffer.alloc(arr.length * 2);
    arr.forEach((v, i) => buf.writeUInt16LE(v, i * 2));
    return buf;
  };
  const floatAccessor = (arr, type, comps, extra = {}, target) => {
    accessors.push({
      bufferView: append(f32(arr), target),
      componentType: 5126,
      count: arr.length / comps,
      type,
      ...extra,
    });
    return accessors.length - 1;
  };
  const u16Accessor = (arr, type, comps, target) => {
    accessors.push({ bufferView: append(u16(arr), target), componentType: 5123, count: arr.length / comps, type });
    return accessors.length - 1;
  };

  const attributes = {
    POSITION: floatAccessor([0, 0, 0, 1, 0, 0, 0, 1, 0], 'VEC3', 3, { min: [0, 0, 0], max: [1, 1, 0] }, 34962),
    NORMAL: floatAccessor([0, 0, 1, 0, 0, 1, 0, 0, 1], 'VEC3', 3, {}, 34962),
    COLOR_0: floatAccessor([0.8, 0.2, 0.2, 1, 0.2, 0.8, 0.2, 1, 0.2, 0.2, 0.8, 1], 'VEC4', 4, {}, 34962),
    JOINTS_0: u16Accessor([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 'VEC4', 4, 34962),
    WEIGHTS_0: floatAccessor([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 'VEC4', 4, {}, 34962),
  };
  const indices = u16Accessor([0, 1, 2], 'SCALAR', 1, 34963);
  const ibm = [];
  for (let i = 0; i < JOINTS.length; i += 1) ibm.push(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1);
  const inverseBindMatrices = floatAccessor(ibm, 'MAT4', 16);

  const times = floatAccessor([0, 1], 'SCALAR', 1, { min: [0], max: [1] });
  const restRot = floatAccessor([0, 0, 0, 1, 0, 0, 0, 1], 'VEC4', 4);
  const bodyNode = nodes.length;
  nodes.push({ name: 'Body', mesh: 0, skin: 0 });

  const json = {
    asset: { version: '2.0', generator: 'asset-pipeline smoke-test' },
    scene: 0,
    scenes: [{ nodes: [0, bodyNode] }],
    nodes,
    meshes: [{ name: 'BodyMesh', primitives: [{ attributes, indices, material: 0 }] }],
    materials: [{ name: 'BodyMat', pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 0.8 } }],
    skins: [{ name: 'SyntheticRig', joints: JOINTS.map((_, i) => i), skeleton: 0, inverseBindMatrices }],
    animations: [{
      name: 'Preexisting',
      channels: [{ sampler: 0, target: { node: 2, path: 'rotation' } }],
      samplers: [{ input: times, output: restRot, interpolation: 'LINEAR' }],
    }],
    accessors,
    bufferViews: views,
    buffers: [{ byteLength: bin.length }],
  };
  writeGlb(file, json, bin);
}

function accessorFloats(json, bin, accessorIndex) {
  const acc = json.accessors[accessorIndex];
  const view = json.bufferViews[acc.bufferView];
  const comps = { SCALAR: 1, VEC3: 3, VEC4: 4, MAT4: 16 }[acc.type];
  const base = (view.byteOffset ?? 0) + (acc.byteOffset ?? 0);
  const values = [];
  for (let i = 0; i < acc.count * comps; i += 1) values.push(bin.readFloatLE(base + i * 4));
  return { comps, count: acc.count, values };
}

/** Re-evaluate baked clips independently and measure foot-grounding error at every key. */
function groundingResidual(file, clipNames) {
  const { json, bin } = readGlb(file);
  const nodes = json.nodes;
  const parentOf = buildParentMap(nodes);
  const restLocal = nodes.map(nodeRestLocal);
  const groundNodes = ['LeftFoot', 'RightFoot', 'LeftToeBase', 'RightToeBase'].map((name) =>
    nodes.findIndex((node) => node.name === name),
  );
  const hipsNode = nodes.findIndex((node) => node.name === 'Hips');
  const worldAt = (rotations, hipsTranslation) => {
    const memo = new Array(nodes.length);
    const resolve = (index) => {
      if (memo[index]) return memo[index];
      const rest = restLocal[index];
      const local = composeTRS(
        index === hipsNode && hipsTranslation ? hipsTranslation : rest.translation,
        rotations.get(index) ?? rest.rotation,
        rest.scale,
      );
      const parent = parentOf[index];
      memo[index] = parent >= 0 ? mat4Mul(resolve(parent), local) : local;
      return memo[index];
    };
    return resolve;
  };
  const restResolve = worldAt(new Map(), null);
  const restGround = Math.min(...groundNodes.map((node) => restResolve(node)[13]));
  const results = {};
  for (const anim of json.animations) {
    if (!clipNames.includes(anim.name)) continue;
    if (!anim.channels.some((channel) => channel.target.path === 'translation')) {
      results[anim.name] = 0;
      continue;
    }
    const channels = anim.channels.map((channel) => {
      const sampler = anim.samplers[channel.sampler];
      return {
        path: channel.target.path,
        node: channel.target.node,
        input: accessorFloats(json, bin, sampler.input).values,
        output: accessorFloats(json, bin, sampler.output),
      };
    });
    let worst = 0;
    for (let keyIndex = 0; keyIndex < channels[0].input.length; keyIndex += 1) {
      const rotations = new Map();
      let hipsTranslation = null;
      for (const channel of channels) {
        if (channel.path === 'rotation') {
          rotations.set(channel.node, channel.output.values.slice(keyIndex * 4, keyIndex * 4 + 4));
        } else if (channel.path === 'translation') {
          hipsTranslation = channel.output.values.slice(keyIndex * 3, keyIndex * 3 + 3);
        }
      }
      const resolve = worldAt(rotations, hipsTranslation);
      const lowest = Math.min(...groundNodes.map((node) => resolve(node)[13]));
      worst = Math.max(worst, Math.abs(lowest - restGround));
    }
    results[anim.name] = worst;
  }
  return results;
}

// ---- run -----------------------------------------------------------------------------------
try {
  const rigFile = path.join(work, 'rig.glb');
  const manifestFile = path.join(work, 'rig-manifest.json');
  const bakedFile = path.join(work, 'baked.glb');
  buildSyntheticGlb(rigFile);

  let runResult = run('verify-glb.mjs', [rigFile]);
  check('verify-glb accepts the synthetic rig', runResult.status === 0);

  runResult = run('extract-rig.mjs', [rigFile, '-o', manifestFile]);
  const manifest = fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, 'utf8')) : null;
  check(
    'extract-rig writes a 20-joint manifest with hierarchy',
    runResult.status === 0 && manifest?.joints?.length === 20 && manifest.joints[1].parent === 0,
    manifest ? `roots=[${manifest.skeleton.rootJoints.join(',')}]` : runResult.err.trim(),
  );

  runResult = run('anim.mjs', ['--in', rigFile, '--out', bakedFile, '--manifest', manifestFile]);
  check('anim bakes idle, lurch, hold_then_snap and validates the output', runResult.status === 0, runResult.status !== 0 ? runResult.err.trim() : '');

  if (fs.existsSync(bakedFile)) {
    const { json, bin } = readGlb(bakedFile);
    const names = (json.animations ?? []).map((anim) => anim.name);
    const clips = summarizeGlb(json, bin).animations;
    check('existing clips are preserved', names.includes('Preexisting'));
    check('baked clip names and durations are exact', ['idle', 'lurch', 'hold_then_snap'].every((name) => names.includes(name))
      && clips.find((c) => c.name === 'idle')?.duration === 2.4
      && clips.find((c) => c.name === 'hold_then_snap')?.duration === 2.2);

    const residuals = groundingResidual(bakedFile, ['idle', 'lurch', 'hold_then_snap']);
    check(
      'foot-grounding residual < 1e-4 on every key',
      Object.values(residuals).every((value) => value < 1e-4),
      Object.entries(residuals).map(([name, value]) => `${name}=${value.toExponential(1)}`).join(' '),
    );

    const bad = validateGlb({ ...json, extensionsUsed: ['KHR_mesh_quantization'] }, bin);
    check('validator rejects KHR_mesh_quantization', bad.ok === false);

    const packed = run('lod.mjs', ['--in', bakedFile, '--out-dir', path.join(work, 'lod'), '--id', 'smoke']);
    if (packed.status === 127) {
      console.log('skip  gltfpack not on PATH (LOD smoke skipped)');
    } else {
      check('lod.mjs produces three validated Bevy-safe LODs via real gltfpack', packed.status === 0, packed.status !== 0 ? packed.err.trim() : '');
    }
  }
} finally {
  if (keep) {
    console.log(`kept: ${work}`);
  } else {
    fs.rmSync(work, { recursive: true, force: true });
  }
}

console.log(failures === 0 ? '\nSMOKE TEST PASS' : `\nSMOKE TEST FAIL (${failures} failure(s))`);
process.exit(failures === 0 ? 0 : 1);
