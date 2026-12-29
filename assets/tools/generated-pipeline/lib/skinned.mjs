// Assembles skinned, vertex-colored GLBs on the exact 65-joint UAL skeleton (rig-ref/humanoid_base.glb).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { readGlb, writeGlb, getAccessorRows } from './glb.mjs';
import { qFromAxisAngle, qMul } from './rig.mjs';
import { cross, dot, mul, norm, sub } from './meshkit.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPELINE = path.resolve(HERE, '..');
const ROOT = path.resolve(PIPELINE, '..', '..', '..');
const RAW = path.join(ROOT, 'assets', 'fresh untouched assets');
const RIG_REF = path.join(ROOT, 'assets', 'rig-ref');
const UAL2 = path.join(RAW, 'Character Animations + Rig', 'Universal Animation Library 2', 'Unreal-Godot', 'UAL2_Standard.glb');

/** Runs `script --level N --out file` for each level and packs every result with lod.mjs at ratio 1. */
export function buildLevels(script, id, levels) {
  const run = (args) => { const r = spawnSync(process.execPath, args, { cwd: ROOT, stdio: 'inherit' }); if (r.status !== 0) process.exit(r.status ?? 1); };
  const outDir = path.join(ROOT, 'models', id), tmp = fs.mkdtempSync(path.join(os.tmpdir(), `${id}_`));
  fs.mkdirSync(outDir, { recursive: true });
  levels.forEach((_, level) => {
    const source = path.join(tmp, `source${level}.glb`);
    run([script, '--level', String(level), '--out', source]);
    run([path.join(PIPELINE, 'lod.mjs'), '--in', source, '--id', 'packed', '--out-dir', tmp, '--ratios', '1.0']);
    fs.copyFileSync(path.join(tmp, 'packed_lod0.glb'), path.join(outDir, `${id}_lod${level}.glb`));
  });
  fs.rmSync(tmp, { recursive: true });
}

function quatFromAxes(x, y, z) { // columns -> quaternion
  const t = x[0] + y[1] + z[2];
  const q = t > 0 ? [y[2] - z[1], z[0] - x[2], x[1] - y[0], 1 + t]
    : x[0] > y[1] && x[0] > z[2] ? [1 + x[0] - y[1] - z[2], x[1] + y[0], z[0] + x[2], y[2] - z[1]]
      : y[1] > z[2] ? [x[1] + y[0], 1 - x[0] + y[1] - z[2], y[2] + z[1], z[0] - x[2]]
        : [z[0] + x[2], y[2] + z[1], 1 - x[0] - y[1] + z[2], x[1] - y[0]];
  const l = Math.hypot(...q);
  return q.map((v) => v / l);
}
const conj = (q) => [-q[0], -q[1], -q[2], q[3]];

export const jointPositions = () => {
  const rig = readGlb(path.join(RIG_REF, 'humanoid_base.glb')), skin = rig.json.skins[0];
  return new Map(getAccessorRows(rig.json, rig.bin, skin.inverseBindMatrices).map((m, i) => {
    const R = [[m[0], m[4], m[8]], [m[1], m[5], m[9]], [m[2], m[6], m[10]]];
    return [rig.json.nodes[skin.joints[i]].name, [0, 1, 2].map((k) => -(R[0][k] * m[12] + R[1][k] * m[13] + R[2][k] * m[14]))];
  }));
};

/**
 * meshes: [[name, Model], ...]; sockets: [[name, bone, worldPos, worldDir], ...] (local -Z = dir)
 * clips: { gameName: [library 1|2, sourceClip] }
 * rigFile: a GLB whose skeleton replaces the UAL one (gear for a pack creature; no clips then)
 * pose: { bone: [worldAxis, degrees] } added to every clip key (bind-space approximation), to hunch or spread a body.
 */
export function writeCharacter(file, { name, meshes, sockets, clips, pose = {}, roughness = 0.8, rigFile = null }) {
  const chunks = [];
  let binLength = 0;
  const out = {
    asset: { version: '2.0', generator: 'skinned.mjs' }, scene: 0, scenes: [], nodes: [], meshes: [], skins: [], animations: [],
    materials: [{ name: `${name}_VertexColor`, pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: roughness } }],
    accessors: [], bufferViews: [], buffers: [{ byteLength: 0 }],
  };
  const push = (typed, type, componentType, target, minMax) => {
    const comps = { SCALAR: 1, VEC3: 3, VEC4: 4, MAT4: 16 }[type];
    const buf = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength), pad = (4 - (buf.length % 4)) % 4;
    out.bufferViews.push({ buffer: 0, byteOffset: binLength, byteLength: buf.length, ...(target ? { target } : {}) });
    chunks.push(buf, Buffer.alloc(pad));
    binLength += buf.length + pad;
    const acc = { bufferView: out.bufferViews.length - 1, componentType, count: typed.length / comps, type };
    if (minMax) {
      acc.min = Array(comps).fill(Infinity); acc.max = Array(comps).fill(-Infinity);
      typed.forEach((v, i) => { acc.min[i % comps] = Math.min(acc.min[i % comps], v); acc.max[i % comps] = Math.max(acc.max[i % comps], v); });
    }
    return out.accessors.push(acc) - 1;
  };
  const floats = (rows) => new Float32Array(rows.flat());

  const libs = { 1: readGlb(rigFile ?? path.join(RIG_REF, 'humanoid_base.glb')), 2: readGlb(UAL2) };
  const rig = libs[1], skin = rig.json.skins[0];
  const nodeMap = new Map(), parentName = new Map();
  for (const src of skin.joints) {
    const n = rig.json.nodes[src];
    nodeMap.set(src, out.nodes.push({ name: n.name, ...(n.translation && { translation: n.translation }), ...(n.rotation && { rotation: n.rotation }), ...(n.scale && { scale: n.scale }) }) - 1);
  }
  for (const src of skin.joints) {
    const kids = (rig.json.nodes[src].children ?? []).filter((c) => nodeMap.has(c));
    for (const c of kids) parentName.set(rig.json.nodes[c].name, rig.json.nodes[src].name);
    if (kids.length) out.nodes[nodeMap.get(src)].children = kids.map((c) => nodeMap.get(c));
  }
  const ibm = getAccessorRows(rig.json, rig.bin, skin.inverseBindMatrices);
  const jointIndex = new Map(skin.joints.map((src, i) => [rig.json.nodes[src].name, i]));
  const bind = new Map(skin.joints.map((src, i) => {
    const m = ibm[i], R = [[m[0], m[4], m[8]], [m[1], m[5], m[9]], [m[2], m[6], m[10]]];
    return [rig.json.nodes[src].name, { R, p: [0, 1, 2].map((k) => -(R[0][k] * m[12] + R[1][k] * m[13] + R[2][k] * m[14])) }];
  }));
  out.skins.push({ name: 'Armature', joints: skin.joints.map((s) => nodeMap.get(s)), inverseBindMatrices: push(floats(ibm), 'MAT4', 5126), skeleton: nodeMap.get(skin.joints[0]) });

  const meshNodes = meshes.map(([meshName, model]) => {
    const b = model.bake(jointIndex);
    const attributes = {
      POSITION: push(floats(b.pos), 'VEC3', 5126, 34962, true), NORMAL: push(floats(b.nor), 'VEC3', 5126, 34962), TANGENT: push(floats(b.tan), 'VEC4', 5126, 34962),
      COLOR_0: push(floats(b.col), 'VEC4', 5126, 34962), JOINTS_0: push(new Uint16Array(b.joints.flat()), 'VEC4', 5123, 34962), WEIGHTS_0: push(floats(b.weights), 'VEC4', 5126, 34962),
    };
    out.meshes.push({ name: meshName, primitives: [{ attributes, indices: push(new Uint32Array(b.idx), 'SCALAR', 5125, 34963), material: 0 }] });
    console.log(`  ${meshName.padEnd(28)} ${String(b.idx.length / 3).padStart(6)} tris`);
    return out.nodes.push({ name: meshName, mesh: out.meshes.length - 1, skin: 0 }) - 1;
  });
  for (const [socket, bone, pos, dir] of sockets) {
    const b = bind.get(bone), local = (v) => b.R.map((row) => dot(row, v));
    const z = mul(dir, -1), x = norm(cross(Math.abs(dir[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0], z)), y = cross(z, x);
    const id = out.nodes.push({ name: socket, translation: local(sub(pos, b.p)), rotation: quatFromAxes(local(x), local(y), local(z)) }) - 1;
    const parent = out.nodes[out.skins[0].joints[jointIndex.get(bone)]];
    parent.children = [...(parent.children ?? []), id];
  }
  out.nodes.push({ name: 'Armature', children: [nodeMap.get(skin.joints[0]), ...meshNodes] });
  out.scenes.push({ name, nodes: [out.nodes.length - 1] });

  const outNode = new Map(out.nodes.map((n, i) => [n.name, i]));
  for (const [clipName, [lib, source]] of Object.entries(clips)) {
    const { json, bin } = libs[lib];
    const src = json.animations.find((a) => a.name === source);
    if (!src) throw new Error(`clip ${source} not found in UAL${lib}`);
    const clip = { name: clipName, samplers: [], channels: [] }, inputs = new Map();
    for (const ch of src.channels) {
      const bone = json.nodes[ch.target.node].name, s = src.samplers[ch.sampler];
      let rows = getAccessorRows(json, bin, s.output);
      if (ch.target.path === 'scale' && rows.every((r) => r.every((v) => Math.abs(v - 1) < 1e-3))) continue;
      if (ch.target.path === 'rotation' && pose[bone]) {
        const P = quatFromAxes(...bind.get(parentName.get(bone)).R), Q = qFromAxisAngle(pose[bone][0], (pose[bone][1] * Math.PI) / 180);
        const local = qMul(qMul(conj(P), Q), P);
        rows = rows.map((r) => qMul(local, r));
      }
      if (!inputs.has(s.input)) inputs.set(s.input, push(floats(getAccessorRows(json, bin, s.input)), 'SCALAR', 5126, undefined, true));
      clip.samplers.push({ input: inputs.get(s.input), output: push(floats(rows), ch.target.path === 'rotation' ? 'VEC4' : 'VEC3', 5126), interpolation: s.interpolation ?? 'LINEAR' });
      clip.channels.push({ sampler: clip.samplers.length - 1, target: { node: outNode.get(bone), path: ch.target.path } });
    }
    out.animations.push(clip);
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const bytes = writeGlb(file, out, Buffer.concat(chunks));
  console.log(`wrote ${file}: ${(bytes / 1024).toFixed(0)} KB`);
}
