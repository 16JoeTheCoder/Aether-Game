#!/usr/bin/env node
// build_loom_limb.mjs — Skein's articulated "Loom Limbs" and their back harness mount.
//
// Built from code only (lib/props.mjs Part geometry + vertex colour only, no textures, no Blender).
//   loom_limb_lod0.glb    node chain Hip > Upper > Fore > Blade, every node's origin in its joint,
//                         rest pose straight along +Y, straight reach 2.10 m (0.72 + 0.78 + 0.60).
//                         Dark forged alloy segments, steel pistons, crimson silk wraps at each joint,
//                         a narrow tapering blade with one notch and a very thin dull ember seam.
//   back_mount_lod0.glb   harness plate between the shoulder blades with four socket cups at the hip points.
//
// Usage (from ASSETS): node tools/asset-pipeline/build_loom_limb.mjs
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { writeGlb } from './lib/glb.mjs';
import { Part } from './lib/props.mjs';

const ASSETS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ASSETS, 'models', 'web_slinger');
const L1 = 0.72, L2 = 0.78, L3 = 0.60;

// sRGB palette. Alpha below 1 marks cloth / organic for hero_armor.gdshader (silk is not bare metal).
const ALLOY_D = '#262b33', ALLOY = '#39404c', ALLOY_L = '#525b69';
const STEEL = '#8b929c', STEEL_D = '#444a54';
const CRIMSON = '#7a131d', CRIMSON_A = '#7a131dc0', CRIMSON_D = '#560d15';
const EMBER = '#ff6a32';

// ---- nested GLB writer (one mesh per node, geometry rebased onto each joint) -----------------------
function writeChain(file, nodes) {
  const chunks = [];
  let offset = 0;
  const json = {
    asset: { version: '2.0', generator: 'aether build_loom_limb' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [],
    meshes: [],
    materials: [{ name: 'vcol', pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 0.75 } }],
    accessors: [],
    bufferViews: [],
    buffers: [{ byteLength: 0 }],
  };
  const accessor = (data, type, componentType, target, extra = {}) => {
    const buf = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
    json.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: buf.length, target });
    chunks.push(buf);
    offset += buf.length;
    const comps = { SCALAR: 1, VEC3: 3, VEC4: 4 }[type];
    json.accessors.push({ bufferView: json.bufferViews.length - 1, componentType, count: data.length / comps, type, ...extra });
    return json.accessors.length - 1;
  };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const linear = (hex) => {
    const a = hex.length >= 9 ? parseInt(hex.slice(7, 9), 16) / 255 : 1;
    const rgb = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return [...rgb, a];
  };
  for (const node of nodes) {
    const seen = new Map();
    const pos = []; const nrm = []; const tan = []; const col = []; const indices = [];
    for (const t of node.tris) {
      const n = norm(cross(sub(t.v[1], t.v[0]), sub(t.v[2], t.v[0])));
      const tg = norm(cross(Math.abs(n[1]) < 0.99 ? [0, 1, 0] : [1, 0, 0], n));
      const c = linear(t.c);
      for (const world of t.v) {
        const p = sub(world, node.pivot);
        const key = [...p, ...n, ...c].map((x) => Math.round(x * 1e5)).join(',');
        if (!seen.has(key)) {
          seen.set(key, pos.length / 3);
          pos.push(...p); nrm.push(...n); tan.push(...tg, 1); col.push(...c);
        }
        indices.push(seen.get(key));
      }
    }
    const positions = new Float32Array(pos);
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    positions.forEach((x, i) => { min[i % 3] = Math.min(min[i % 3], x); max[i % 3] = Math.max(max[i % 3], x); });
    const attributes = {
      POSITION: accessor(positions, 'VEC3', 5126, 34962, { min, max }),
      NORMAL: accessor(new Float32Array(nrm), 'VEC3', 5126, 34962),
      TANGENT: accessor(new Float32Array(tan), 'VEC4', 5126, 34962),
      COLOR_0: accessor(new Float32Array(col), 'VEC4', 5126, 34962),
    };
    const meshIndex = json.meshes.length;
    json.meshes.push({ name: `${node.name}_mesh`, primitives: [{ attributes, indices: accessor(new Uint32Array(indices), 'SCALAR', 5125, 34963), material: 0 }] });
    json.nodes.push({ name: node.name, mesh: meshIndex });
    node._meshIndex = meshIndex;
    node._parsedPositions = { min, max };
  }
  // hierarchy: translation of each node relative to its parent's pivot
  for (const [i, node] of nodes.entries()) {
    const parent = node.parent === undefined ? -1 : node.parent;
    const base = parent < 0 ? [0, 0, 0] : nodes[parent].pivot;
    const tr = sub(node.pivot, base);
    if (Math.hypot(...tr) > 1e-7) json.nodes[i].translation = tr;
    const kids = nodes.map((n, k) => (n.parent === i ? k : -1)).filter((k) => k >= 0);
    if (kids.length) json.nodes[i].children = kids;
    if (parent < 0) json.nodes[i].name = node.name;
  }
  json.scenes[0].nodes = nodes.map((n, i) => (n.parent === undefined ? i : -1)).filter((i) => i >= 0);
  writeGlb(file, json, Buffer.concat(chunks));
}

// ---- small reusable shapes ------------------------------------------------------------------------
function knuckle(p, at, r, color, detail = 0) {
  p.ico({ r, detail, at, color });
}
function hinge(p, at, r, half, color) {
  p.lathe({ rot: [0, 0, 90], at, seg: 6, profile: [[0, -half], [r, -half * 0.8], [r, half * 0.8], [0, half]], color });
}
function silkWrap(p, atY, R, color = CRIMSON_A) {
  // Two wound bands: a broad silk torus and a thinner band tilted across it.
  p.ring({ at: [0, atY, 0], R, seg: 8, section: [[-0.008, -0.018], [0.012, -0.010], [0.012, 0.010], [-0.008, 0.018]], color });
  p.ring({
    at: [0, atY, 0], R: R + 0.003, seg: 8, rot: [7, 0, 11],
    section: [[-0.003, -0.008], [0.009, 0.0], [-0.003, 0.008]], color: CRIMSON,
  });
}

// ---- articulated limb: Hip > Upper > Fore > Blade ------------------------------------------------
function loomLimb() {
  const hip = new Part('Hip');
  const upper = new Part('Upper');
  const fore = new Part('Fore');
  const blade = new Part('Blade');

  // Hip: forged socket collar plus the silk wrap at the base joint.
  hip.lathe({
    seg: 8,
    profile: [[0, -0.070], [0.058, -0.063], [0.082, -0.026], [0.082, 0.026], [0.060, 0.060], [0, 0.066]],
    color: (f) => ([0, 4].includes(f.band) ? ALLOY_D : f.band === 2 ? STEEL_D : ALLOY),
  });
  silkWrap(hip, 0, 0.082);
  hip.box({ size: [0.12, 0.06, 0.04], bevel: 0.006, at: [0, 0, 0.044], color: ALLOY_D }); // mounting lug toward the plate

  // Upper: hexagonal beam, armour cowl, piston + rod, silk tendon and a thin ember seam.
  upper.tube({
    points: [[0, 0.040, 0], [0, 0.16, 0.010], [0, 0.50, 0.012], [0, 0.71, 0]],
    radii: [0.040, 0.064, 0.052, 0.034], seg: 6, phase: 0,
    color: (f) => (f.span === 1 ? ALLOY : ALLOY_D),
  });
  upper.tube({
    points: [[0, 0.11, 0.010], [0, 0.34, 0.016], [0, 0.60, 0.008]],
    radii: [0.075, 0.071, 0.058], seg: 6, phase: 0,
    color: (f) => (f.span === 0 ? ALLOY_L : ALLOY),
  });
  upper.tube({ points: [[0, 0.09, -0.078], [0, 0.34, -0.068]], radii: [0.020, 0.020], seg: 4, color: STEEL_D });
  upper.tube({ points: [[0, 0.34, -0.068], [0, 0.66, -0.048]], radii: [0.010, 0.010], seg: 4, color: STEEL });
  upper.tube({ points: [[0.048, 0.07, 0.026], [0.056, 0.36, 0.036], [0.038, 0.67, 0.014]], radii: 0.010, seg: 4, color: CRIMSON });
  upper.tube({ points: [[-0.042, 0.12, 0.062], [-0.036, 0.58, 0.050]], radii: 0.0038, seg: 4, color: EMBER });

  // Fore: elbow hinge, silk wrap, beam, side shroud plate, piston + rod, tendon and ember seam.
  hinge(fore, [0, 0, 0], 0.042, 0.062, STEEL_D);
  silkWrap(fore, 0, 0.068);
  fore.tube({
    points: [[0, 0.06, 0], [0, 0.20, 0.008], [0, 0.58, 0.010], [0, 0.77, 0]],
    radii: [0.034, 0.052, 0.042, 0.030], seg: 6, phase: 0,
    color: (f) => (f.span === 1 ? ALLOY : ALLOY_D),
  });
  fore.extrude({
    poly: [[-0.040, 0.14], [0.036, 0.19], [0.062, 0.45], [0.008, 0.64], [-0.056, 0.58], [-0.064, 0.22]],
    depth: 0.030, bevel: 0, rot: [0, 90, 0], at: [0.006, 0, 0], color: (f) => (f.c[1] > 0.5 ? ALLOY_L : ALLOY),
  });
  fore.tube({ points: [[0, 0.08, -0.066], [0, 0.30, -0.058]], radii: [0.018, 0.018], seg: 4, color: STEEL_D });
  fore.tube({ points: [[0, 0.30, -0.058], [0, 0.72, -0.040]], radii: [0.009, 0.009], seg: 4, color: STEEL });
  fore.tube({ points: [[-0.044, 0.075, 0.018], [-0.048, 0.38, 0.024], [-0.028, 0.72, 0.010]], radii: 0.009, seg: 4, color: CRIMSON });
  fore.tube({ points: [[0.032, 0.11, 0.056], [0.026, 0.70, 0.044]], radii: 0.0036, seg: 4, color: EMBER });

  // Blade: wrist hinge + silk wrap, ferrule, notched tapering blade, steel spine and ember seam.
  knuckle(blade, [0, 0, 0], 0.052, STEEL_D, 0);
  silkWrap(blade, 0, 0.064);
  blade.tube({
    points: [[0, 0.04, 0], [0, 0.17, 0]],
    radii: [0.048, 0.032], seg: 6, phase: 0,
    color: (f) => (f.span === 0 ? ALLOY_D : ALLOY),
  });
  blade.extrude({
    poly: [[-0.046, 0.10], [0.046, 0.10], [0.066, 0.17], [0.046, 0.34], [0.012, 0.375], [0.039, 0.405], [0.0, 0.60], [-0.044, 0.36], [-0.062, 0.17]],
    depth: 0.030, bevel: 0, color: (f) => (f.c[1] > 0.42 && f.c[1] < 0.46 ? STEEL : f.c[1] > 0.5 ? STEEL_D : ALLOY_L),
  });
  blade.tube({
    points: [[0, 0.12, 0], [0, 0.34, 0.005], [0, 0.57, 0]],
    radii: [0.024, 0.016, 0.003], seg: 4, color: (f) => (f.span === 0 ? STEEL_D : STEEL),
  });
  blade.tube({ points: [[0.028, 0.15, 0.0165], [0.020, 0.46, 0.0165]], radii: 0.0034, seg: 4, color: EMBER });

  return [
    { name: 'Hip', pivot: [0, 0, 0], tris: hip.tris },
    { name: 'Upper', pivot: [0, 0, 0], parent: 0, tris: upper.tris },
    { name: 'Fore', pivot: [0, L1, 0], parent: 1, tris: fore.tris.map((t) => ({ ...t, v: t.v.map((p) => [p[0], p[1] + L1, p[2]]) })) },
    { name: 'Blade', pivot: [0, L1 + L2, 0], parent: 2, tris: blade.tris.map((t) => ({ ...t, v: t.v.map((p) => [p[0], p[1] + L1 + L2, p[2]]) })) },
  ];
}

// ---- back harness plate with four socket cups ----------------------------------------------------
export const HIP_OFFSETS = [
  [-0.130,  0.066, -0.060], [ 0.130,  0.066, -0.060],
  [-0.106, -0.074, -0.060], [ 0.106, -0.074, -0.060],
];

function backMount() {
  const p = new Part('back_mount');
  // Plate between the shoulder blades, sitting behind the loom reel.
  p.extrude({
    poly: [[-0.125, -0.155], [0.125, -0.155], [0.172, -0.055], [0.140, 0.115], [0.064, 0.162], [-0.064, 0.162], [-0.140, 0.115], [-0.172, -0.055]],
    depth: 0.032, bevel: 0.006, at: [0, 0, -0.030],
    color: (f) => (f.c[1] > 0.10 ? ALLOY_L : ALLOY),
  });
  // Spine bar, crimson silk binding and crossed straps over it.
  p.tube({ points: [[0, -0.138, -0.054], [0, 0.142, -0.054]], radii: [0.030, 0.024], seg: 4, color: ALLOY_D });
  p.ring({ at: [0, 0.015, -0.056], R: 0.032, seg: 8, section: [[-0.007, -0.016], [0.010, -0.009], [0.010, 0.009], [-0.007, 0.016]], rot: [90, 0, 0], color: CRIMSON_A });
  for (const s of [-1, 1]) {
    p.box({ size: [0.30, 0.024, 0.010], bevel: 0, at: [0, 0.005, -0.051], rot: [0, 0, s * 36], color: CRIMSON_A });
  }
  // Four socket cups facing back (-Z), at the limb hip points.
  for (const [x, y, z] of HIP_OFFSETS) {
    p.lathe({
      rot: [-90, 0, 0], at: [x, y, -0.036], seg: 6,
      profile: [[0, 0.0], [0.036, 0.0], [0.056, 0.022], [0.054, 0.044], [0.042, 0.050], [0, 0.054]],
      color: (f) => (f.band === 2 ? STEEL_D : f.band === 4 ? ALLOY_D : ALLOY),
    });
    p.ring({
      at: [x, y, z + 0.020], R: 0.050, seg: 6, rot: [90, 0, 0],
      section: [[-0.006, -0.012], [0.009, -0.007], [0.009, 0.007], [-0.006, 0.012]], color: ALLOY_L,
    });
  }
  // Two shoulder straps reaching forward over the collarbone line.
  for (const s of [-1, 1]) {
    p.extrude({
      poly: [[0.0, -0.024], [0.094, -0.020], [0.090, 0.032], [0.0, 0.028]],
      depth: 0.020, bevel: 0, rot: [0, 90, 0], at: [s * 0.108, 0.126, 0.014], color: ALLOY_D,
    });
  }
  return [{ name: 'back_mount', pivot: [0, 0, 0], tris: p.tris }];
}

// ---- build, pack, verify --------------------------------------------------------------------------
fs.mkdirSync(OUT, { recursive: true });
const jobs = [
  ['loom_limb', loomLimb()],
  ['back_mount', backMount()],
];
let failed = false;
for (const [id, nodes] of jobs) {
  const raw = path.join(OUT, `raw_${id}.glb`);
  writeChain(raw, nodes);
  const tris = nodes.reduce((n, p) => n + p.tris.length, 0);
  console.log(`${id}: raw tris=${tris}`);
  const r = spawnSync(process.execPath, [path.join(ASSETS, 'tools', 'asset-pipeline', 'lod.mjs'), '--in', raw, '--out-dir', OUT, '--id', id, '--ratios', '1.0'], { stdio: 'inherit' });
  if ((r.status ?? 1) !== 0) failed = true;
  try { fs.unlinkSync(raw); } catch { /* keep going */ }
}
process.exit(failed ? 1 : 0);
