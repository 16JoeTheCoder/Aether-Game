#!/usr/bin/env node
// examples/placeholder/build-mannequin.mjs — procedural demo asset for the pipeline self-test.
//
// Builds a rounded, rigidly-skinned, vertex-colored "clay mannequin" against the placeholder
// 53-joint manifest, writing models/demo_mannequin/raw.glb. It is intentionally simple:
//   * every piece is a smooth ellipsoid or rounded capsule, rigidly weighted to one joint
//     (overlapping capsules hide joints without needing IK or blend weights);
//   * palette is authored in sRGB and converted to linear for COLOR_0;
//   * materials are plain white PBR, zero textures/images;
//   * POSITION/NORMAL are FLOAT, inverse bind matrices are computed from the manifest rest pose.
//
// Usage (from repo root):
//   node examples/placeholder/build-mannequin.mjs
//   node tools/asset-pipeline/anim.mjs --in models/demo_mannequin/raw.glb --out models/demo_mannequin/demo_mannequin_baked.glb
//   node tools/asset-pipeline/lod.mjs --in models/demo_mannequin/demo_mannequin_baked.glb --id demo_mannequin
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeGlb } from '../../tools/asset-pipeline/lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '..', '..');
const MANIFEST_PATH = path.join(HERE, 'rig-manifest.json');
const OUT_PATH = path.join(REPO_ROOT, 'models', 'demo_mannequin', 'raw.glb');

// ---------------------------------------------------------------------------
// Palette (sRGB hex -> linear COLOR_0)
// ---------------------------------------------------------------------------
const PALETTE_SRGB = {
  skin: '#b98a6e',
  skinLight: '#c99c80',
  skinDark: '#a57860',
  shirt: '#3f6e8c',
  trousers: '#2f3a45',
  trousersDark: '#27313a',
  boot: '#3a2c25',
  eye: '#14181c',
};

function hexToLinear(hex) {
  const value = hex.replace('#', '');
  const channels = [0, 2, 4].map((offset) => parseInt(value.slice(offset, offset + 2), 16) / 255);
  return channels.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
}

const PALETTE = Object.fromEntries(
  Object.entries(PALETTE_SRGB).map(([name, hex]) => [name, hexToLinear(hex)]),
);

function shade(color, y) {
  // Subtle vertical grime gradient: feet darker, head brighter.
  const t = Math.max(0, Math.min(1, y / 1.95));
  const factor = 0.84 + 0.16 * t;
  return [color[0] * factor, color[1] * factor, color[2] * factor];
}

// ---------------------------------------------------------------------------
// Vector helpers
// ---------------------------------------------------------------------------
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const length = (a) => Math.hypot(a[0], a[1], a[2]);
const normalize = (a) => {
  const len = length(a) || 1;
  return [a[0] / len, a[1] / len, a[2] / len];
};

// ---------------------------------------------------------------------------
// Mesh accumulator
// ---------------------------------------------------------------------------
class MeshBuilder {
  constructor() {
    this.positions = [];
    this.normals = [];
    this.colors = [];
    this.joints = [];
    this.weights = [];
    this.indices = [];
  }

  addVertex(position, normal, color, joint) {
    const index = this.positions.length / 3;
    this.positions.push(position[0], position[1], position[2]);
    this.normals.push(normal[0], normal[1], normal[2]);
    this.colors.push(color[0], color[1], color[2], 1);
    this.joints.push(joint, 0, 0, 0);
    this.weights.push(1, 0, 0, 0);
    return index;
  }

  /** Emit a lat/long grid: rows of ring vertices, with optional pole rows at each end. */
  emitGrid(rows, segments, color, joint) {
    const ringIndices = [];
    for (const row of rows) {
      if (row.pole) {
        ringIndices.push([this.addVertex(row.pole.pos, row.pole.normal, shade(color, row.pole.pos[1]), joint)]);
      } else {
        ringIndices.push(row.map((p) => this.addVertex(p.pos, p.normal, shade(color, p.pos[1]), joint)));
      }
    }
    for (let r = 0; r < rows.length - 1; r += 1) {
      const upper = ringIndices[r];
      const lower = ringIndices[r + 1];
      const upperPole = rows[r].pole;
      const lowerPole = rows[r + 1].pole;
      for (let j = 0; j < segments; j += 1) {
        const j2 = (j + 1) % segments;
        if (upperPole) {
          this.indices.push(upper[0], lower[j2], lower[j]);
        } else if (lowerPole) {
          this.indices.push(lower[0], upper[j], upper[j2]);
        } else {
          const A = upper[j];
          const B = upper[j2];
          const C = lower[j];
          const D = lower[j2];
          this.indices.push(A, B, C, B, D, C);
        }
      }
    }
  }
}

/** Smooth ellipsoid; rows run north (+Y) to south (-Y), matching outward winding. */
function addEllipsoid(mesh, center, radii, color, joint, segments = 20, rings = 14) {
  const [rx, ry, rz] = radii;
  const rows = [];
  rows.push({ pole: { pos: add(center, [0, ry, 0]), normal: [0, 1, 0] } });
  for (let i = 1; i < rings; i += 1) {
    const theta = (Math.PI * i) / rings;
    const st = Math.sin(theta);
    const ct = Math.cos(theta);
    const row = [];
    for (let j = 0; j < segments; j += 1) {
      const phi = (2 * Math.PI * j) / segments;
      const ux = st * Math.cos(phi);
      const uy = ct;
      const uz = st * Math.sin(phi);
      row.push({
        pos: [center[0] + rx * ux, center[1] + ry * uy, center[2] + rz * uz],
        normal: normalize([ux / rx, uy / ry, uz / rz]),
      });
    }
    rows.push(row);
  }
  rows.push({ pole: { pos: add(center, [0, -ry, 0]), normal: [0, -1, 0] } });
  mesh.emitGrid(rows, segments, color, joint);
}

/** Rounded tapered capsule from p0 to p1 with hemisphere caps of radius r0 / r1. */
function addCapsule(mesh, p0, p1, r0, r1, color, joint, segments = 14, capRings = 4, cylRings = 3) {
  const axis = sub(p1, p0);
  const L = length(axis);
  if (L < 1e-6) {
    addEllipsoid(mesh, p0, [r0, r0, r0], color, joint, segments, 10);
    return;
  }
  const d = scale(axis, 1 / L);
  const helper = Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const u = normalize(cross(d, helper));
  const v = cross(d, u); // u x v = d

  const ring = (fn) => {
    const row = [];
    for (let j = 0; j < segments; j += 1) {
      const phi = (2 * Math.PI * j) / segments;
      const radial = add(scale(u, Math.cos(phi)), scale(v, Math.sin(phi)));
      row.push(fn(radial));
    }
    return row;
  };

  const rows = [];
  rows.push({ pole: { pos: sub(p0, scale(d, r0)), normal: scale(d, -1) } });

  // start hemisphere (without the pole and without the equator ring, added next)
  for (let i = 1; i < capRings; i += 1) {
    const beta = -Math.PI / 2 + (Math.PI / 2) * (i / capRings);
    const cb = Math.cos(beta);
    const sb = Math.sin(beta);
    rows.push(ring((radial) => ({
      pos: add(add(p0, scale(d, r0 * sb)), scale(radial, r0 * cb)),
      normal: normalize(add(scale(radial, cb), scale(d, sb))),
    })));
  }
  // equator ring at p0
  rows.push(ring((radial) => ({ pos: add(p0, scale(radial, r0)), normal: radial })));
  // tapered cylinder
  const slope = (r0 - r1) / L;
  for (let k = 1; k < cylRings; k += 1) {
    const t = k / cylRings;
    const center = add(p0, scale(d, L * t));
    const radius = r0 + (r1 - r0) * t;
    rows.push(ring((radial) => ({
      pos: add(center, scale(radial, radius)),
      normal: normalize(add(radial, scale(d, slope))),
    })));
  }
  // equator ring at p1
  rows.push(ring((radial) => ({ pos: add(p1, scale(radial, r1)), normal: radial })));
  // end hemisphere
  for (let i = 1; i < capRings; i += 1) {
    const beta = (Math.PI / 2) * (i / capRings);
    const cb = Math.cos(beta);
    const sb = Math.sin(beta);
    rows.push(ring((radial) => ({
      pos: add(add(p1, scale(d, r1 * sb)), scale(radial, r1 * cb)),
      normal: normalize(add(scale(radial, cb), scale(d, sb))),
    })));
  }
  rows.push({ pole: { pos: add(p1, scale(d, r1)), normal: d } });

  mesh.emitGrid(rows, segments, color, joint);
}

// ---------------------------------------------------------------------------
// Manifest -> joint helpers
// ---------------------------------------------------------------------------
const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
if (manifest.schema !== 'rig-manifest/1') throw new Error(`unexpected manifest schema ${manifest.schema}`);
const joints = [...manifest.joints].sort((a, b) => a.index - b.index);
const jointIndex = new Map(joints.map((joint) => [joint.name, joint.index]));

// The placeholder rig has identity rest rotations and unit scale; validate that before using
// simple translation accumulation for world rest positions and inverse bind matrices.
for (const joint of joints) {
  const [qx, qy, qz, qw] = joint.rest.rotation;
  const isIdentity = Math.abs(qx) < 1e-5 && Math.abs(qy) < 1e-5 && Math.abs(qz) < 1e-5 && Math.abs(Math.abs(qw) - 1) < 1e-5;
  const isUnitScale = joint.rest.scale.every((s) => Math.abs(s - 1) < 1e-5);
  if (!isIdentity || !isUnitScale) {
    throw new Error(`joint ${joint.name}: this demo builder expects identity rest rotations and unit scale`);
  }
}

const world = new Array(joints.length);
for (const joint of joints) {
  const parent = joint.parent === null ? [0, 0, 0] : world[joint.parent];
  world[joint.index] = add(parent, joint.rest.translation);
}

const W = (name) => {
  const index = jointIndex.get(name);
  if (index === undefined) throw new Error(`manifest is missing joint '${name}'`);
  return world[index];
};
const J = (name) => {
  const index = jointIndex.get(name);
  if (index === undefined) throw new Error(`manifest is missing joint '${name}'`);
  return index;
};

// ---------------------------------------------------------------------------
// Build the mannequin
// ---------------------------------------------------------------------------
const mesh = new MeshBuilder();

// ---- torso ---------------------------------------------------------------------------------
addEllipsoid(mesh, add(W('Hips'), [0, -0.01, 0]), [0.19, 0.15, 0.14], PALETTE.trousers, J('Hips'));
addEllipsoid(mesh, add(W('Spine'), [0, 0.03, 0]), [0.165, 0.145, 0.125], PALETTE.shirt, J('Spine'));
addEllipsoid(mesh, W('Spine1'), [0.19, 0.135, 0.13], PALETTE.shirt, J('Spine1'));
addEllipsoid(mesh, W('Spine2'), [0.215, 0.115, 0.13], PALETTE.shirt, J('Spine2'));

// ---- neck / head ----------------------------------------------------------------------------
addCapsule(mesh, add(W('Spine2'), [0, 0.025, 0]), add(W('Head'), [0, -0.045, 0]), 0.062, 0.056, PALETTE.skin, J('Neck'));
const headCenter = add(W('Head'), [0, 0.155, 0.01]);
addEllipsoid(mesh, headCenter, [0.13, 0.16, 0.145], PALETTE.skinLight, J('Head'), 24, 16);
addEllipsoid(mesh, add(W('Head'), [0, 0.13, 0.145]), [0.03, 0.035, 0.045], PALETTE.skinDark, J('Head'), 14, 10);
for (const sign of [-1, 1]) {
  addEllipsoid(mesh, add(W('Head'), [0.05 * sign, 0.185, 0.132]), [0.024, 0.03, 0.022], PALETTE.eye, J('Head'), 14, 10);
}

// ---- arms + fingers -------------------------------------------------------------------------
for (const side of ['Left', 'Right']) {
  const sign = side === 'Left' ? 1 : -1;
  const shoulder = W(`${side}UpperArm`);
  const elbow = W(`${side}LowerArm`);
  const wrist = W(`${side}Hand`);

  addEllipsoid(mesh, lerp(W(`${side}Shoulder`), shoulder, 0.7), [0.085, 0.085, 0.085], PALETTE.shirt, J(`${side}UpperArm`), 18, 12);
  addCapsule(mesh, shoulder, elbow, 0.068, 0.056, PALETTE.shirt, J(`${side}UpperArm`));
  addCapsule(mesh, elbow, wrist, 0.056, 0.044, PALETTE.skin, J(`${side}LowerArm`));
  addEllipsoid(mesh, add(wrist, [0.065 * sign, 0, 0]), [0.075, 0.048, 0.062], PALETTE.skin, J(`${side}Hand`));

  for (const finger of ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']) {
    const p1 = W(`${side}${finger}1`);
    const p2 = W(`${side}${finger}2`);
    const p3 = W(`${side}${finger}3`);
    const end = add(p3, sub(p3, p2));
    addCapsule(mesh, p1, p2, 0.019, 0.017, PALETTE.skin, J(`${side}${finger}1`), 10, 3, 2);
    addCapsule(mesh, p2, p3, 0.017, 0.015, PALETTE.skin, J(`${side}${finger}2`), 10, 3, 2);
    addCapsule(mesh, p3, end, 0.015, 0.011, PALETTE.skin, J(`${side}${finger}3`), 10, 3, 2);
  }
}

// ---- legs + boots ---------------------------------------------------------------------------
for (const side of ['Left', 'Right']) {
  const hip = W(`${side}UpperLeg`);
  const knee = W(`${side}LowerLeg`);
  const ankle = W(`${side}Foot`);
  const toe = W(`${side}ToeBase`);

  addCapsule(mesh, hip, knee, 0.092, 0.07, PALETTE.trousers, J(`${side}UpperLeg`), 16, 4, 3);
  addCapsule(mesh, knee, ankle, 0.07, 0.05, PALETTE.trousersDark, J(`${side}LowerLeg`), 16, 4, 3);
  addCapsule(
    mesh,
    [ankle[0], 0.06, ankle[2] + 0.01],
    [toe[0], 0.054, toe[2] - 0.005],
    0.058,
    0.052,
    PALETTE.boot,
    J(`${side}Foot`),
    16,
    4,
    3,
  );
  addCapsule(
    mesh,
    [toe[0], 0.052, toe[2]],
    [toe[0], 0.054, toe[2] + 0.075],
    0.05,
    0.042,
    PALETTE.boot,
    J(`${side}ToeBase`),
    16,
    4,
    3,
  );
}

// ---------------------------------------------------------------------------
// Geometry QA: winding, bounds, joint indices
// ---------------------------------------------------------------------------
const vertexCount = mesh.positions.length / 3;
const triangleCount = mesh.indices.length / 3;
if (vertexCount > 65535) throw new Error(`too many vertices for u16 indices: ${vertexCount}`);

let badWinding = 0;
const sampleDot = (a, b, c) => {
  const pa = mesh.positions.slice(a * 3, a * 3 + 3);
  const pb = mesh.positions.slice(b * 3, b * 3 + 3);
  const pc = mesh.positions.slice(c * 3, c * 3 + 3);
  const face = cross(sub(pb, pa), sub(pc, pa));
  if (length(face) < 1e-12) return 1;
  const avg = [0, 1, 2].map((k) =>
    (mesh.normals[a * 3 + k] + mesh.normals[b * 3 + k] + mesh.normals[c * 3 + k]) / 3,
  );
  return face[0] * avg[0] + face[1] * avg[1] + face[2] * avg[2];
};
for (let t = 0; t < mesh.indices.length; t += 3) {
  if (sampleDot(mesh.indices[t], mesh.indices[t + 1], mesh.indices[t + 2]) < 0) badWinding += 1;
}
if (badWinding > 0) throw new Error(`${badWinding} triangle(s) have inward-facing winding`);

const posMin = [Infinity, Infinity, Infinity];
const posMax = [-Infinity, -Infinity, -Infinity];
for (let i = 0; i < mesh.positions.length; i += 3) {
  for (let k = 0; k < 3; k += 1) {
    posMin[k] = Math.min(posMin[k], mesh.positions[i + k]);
    posMax[k] = Math.max(posMax[k], mesh.positions[i + k]);
  }
}
for (let i = 0; i < mesh.joints.length; i += 4) {
  if (mesh.joints[i] >= joints.length) throw new Error(`joint index ${mesh.joints[i]} out of range`);
}
console.log(`mannequin: ${vertexCount} vertices, ${triangleCount} triangles`);
console.log(`  bounds: [${posMin.map((v) => v.toFixed(3)).join(', ')}] .. [${posMax.map((v) => v.toFixed(3)).join(', ')}]`);
console.log(`  winding QA: ${badWinding} bad triangles`);

// ---------------------------------------------------------------------------
// Pack GLB
// ---------------------------------------------------------------------------
let bin = Buffer.alloc(0);
const bufferViews = [];
const accessors = [];

function appendBuffer(buffer, target) {
  const pad = (4 - (bin.length % 4)) % 4;
  if (pad) bin = Buffer.concat([bin, Buffer.alloc(pad, 0)]);
  const byteOffset = bin.length;
  bin = Buffer.concat([bin, buffer]);
  bufferViews.push({ buffer: 0, byteOffset, byteLength: buffer.length, ...(target ? { target } : {}) });
  return bufferViews.length - 1;
}
function floatBuffer(values) {
  const buffer = Buffer.alloc(values.length * 4);
  values.forEach((value, i) => buffer.writeFloatLE(value, i * 4));
  return buffer;
}
function u16Buffer(values) {
  const buffer = Buffer.alloc(values.length * 2);
  values.forEach((value, i) => buffer.writeUInt16LE(value, i * 2));
  return buffer;
}
function addAccessor(buffer, target, componentType, count, type, extra = {}) {
  accessors.push({ bufferView: appendBuffer(buffer, target), componentType, count, type, ...extra });
  return accessors.length - 1;
}

const positionAccessor = addAccessor(floatBuffer(mesh.positions), 34962, 5126, vertexCount, 'VEC3', { min: posMin, max: posMax });
const normalAccessor = addAccessor(floatBuffer(mesh.normals), 34962, 5126, vertexCount, 'VEC3');
const colorAccessor = addAccessor(floatBuffer(mesh.colors), 34962, 5126, vertexCount, 'VEC4');
const jointsAccessor = addAccessor(u16Buffer(mesh.joints), 34962, 5123, vertexCount, 'VEC4');
const weightsAccessor = addAccessor(floatBuffer(mesh.weights), 34962, 5126, vertexCount, 'VEC4');
const indexAccessor = addAccessor(u16Buffer(mesh.indices), 34963, 5123, triangleCount, 'SCALAR');

// Inverse bind matrices: inverse(world rest); world rest is pure translation for this rig.
const ibm = [];
for (const joint of joints) {
  const [x, y, z] = world[joint.index];
  ibm.push(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -x, -y, -z, 1);
}
const ibmAccessor = addAccessor(floatBuffer(ibm), undefined, 5126, joints.length, 'MAT4');

const nodes = joints.map((joint) => ({
  name: joint.name,
  translation: joint.rest.translation,
}));
for (const joint of joints) {
  if (joint.parent !== null) (nodes[joint.parent].children ??= []).push(joint.index);
}
const meshNodeIndex = nodes.length;
nodes.push({ name: 'Mannequin', mesh: 0, skin: 0 });

const json = {
  asset: { version: '2.0', generator: 'examples/placeholder/build-mannequin.mjs' },
  scene: 0,
  scenes: [{ name: 'DemoMannequin', nodes: [0, meshNodeIndex] }],
  nodes,
  meshes: [{
    name: 'MannequinMesh',
    primitives: [{
      attributes: {
        POSITION: positionAccessor,
        NORMAL: normalAccessor,
        COLOR_0: colorAccessor,
        JOINTS_0: jointsAccessor,
        WEIGHTS_0: weightsAccessor,
      },
      indices: indexAccessor,
      material: 0,
      mode: 4,
    }],
  }],
  materials: [{
    name: 'MannequinMat',
    pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.0, roughnessFactor: 0.82 },
  }],
  skins: [{
    name: 'PlaceholderRig53',
    joints: joints.map((joint) => joint.index),
    skeleton: manifest.skeleton.rootJoints[0] ?? 0,
    inverseBindMatrices: ibmAccessor,
  }],
  accessors,
  bufferViews,
  buffers: [{ byteLength: bin.length }],
};

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
writeGlb(OUT_PATH, json, bin);
console.log(`wrote ${OUT_PATH}`);
console.log('next: node tools/asset-pipeline/verify-glb.mjs models/demo_mannequin/raw.glb');
console.log('      node tools/asset-pipeline/anim.mjs --in models/demo_mannequin/raw.glb --out models/demo_mannequin/demo_mannequin_baked.glb');
console.log('      node tools/asset-pipeline/lod.mjs --in models/demo_mannequin/demo_mannequin_baked.glb --id demo_mannequin');
