#!/usr/bin/env node
// examples/placeholder/build-rig.mjs — generate a 53-joint reference-style skeleton GLB.
//
// This is a PLACEHOLDER target rig for exercising the whole pipeline before the real
// reference art is supplied. It has no meshes: it only defines joints, hierarchy, rest
// transforms, and inverse bind matrices so extract-rig.mjs can produce a manifest.
//
// Usage (from repo root):
//   node examples/placeholder/build-rig.mjs
//   node tools/asset-pipeline/extract-rig.mjs examples/placeholder/rig.glb -o examples/placeholder/rig-manifest.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeGlb } from '../../tools/asset-pipeline/lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, 'rig.glb');

const FINGERS = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];
const fingerOffsets = {
  // local offset from the hand joint, in T-pose (+X = out along the arm, +Z = thumb side/front)
  Thumb: [[0.035, -0.01, 0.06], [0.035, 0, 0], [0.03, 0, 0]],
  Index: [[0.085, 0, -0.038], [0.038, 0, 0], [0.032, 0, 0]],
  Middle: [[0.09, 0, -0.012], [0.042, 0, 0], [0.036, 0, 0]],
  Ring: [[0.086, 0, 0.014], [0.038, 0, 0], [0.032, 0, 0]],
  Pinky: [[0.08, 0, 0.04], [0.032, 0, 0], [0.028, 0, 0]],
};

/** @type {{name: string, parent: string | null, local: [number, number, number]}[]} */
const JOINTS = [];
const add = (name, parent, local) => JOINTS.push({ name, parent, local });

add('Root', null, [0, 0, 0]);
add('Hips', 'Root', [0, 1.0, 0]);
add('Spine', 'Hips', [0, 0.12, 0]);
add('Spine1', 'Spine', [0, 0.16, 0]);
add('Spine2', 'Spine1', [0, 0.16, 0]);
add('Neck', 'Spine2', [0, 0.1, 0]);
add('Head', 'Neck', [0, 0.08, 0]);

for (const [side, sign] of [['Left', 1], ['Right', -1]]) {
  add(`${side}Shoulder`, 'Spine2', [0.08 * sign, 0.02, 0]);
  add(`${side}UpperArm`, `${side}Shoulder`, [0.12 * sign, 0, 0]);
  add(`${side}LowerArm`, `${side}UpperArm`, [0.28 * sign, 0, 0]);
  add(`${side}Hand`, `${side}LowerArm`, [0.26 * sign, 0, 0]);
  for (const finger of FINGERS) {
    fingerOffsets[finger].forEach((offset, segment) => {
      const name = `${side}${finger}${segment + 1}`;
      const parent = segment === 0 ? `${side}Hand` : `${side}${finger}${segment}`;
      add(name, parent, [offset[0] * sign, offset[1], offset[2]]);
    });
  }
}

for (const [side, sign] of [['Left', 1], ['Right', -1]]) {
  add(`${side}UpperLeg`, 'Hips', [0.1 * sign, -0.06, 0]);
  add(`${side}LowerLeg`, `${side}UpperLeg`, [0, -0.42, 0]);
  add(`${side}Foot`, `${side}LowerLeg`, [0, -0.42, 0]);
  add(`${side}ToeBase`, `${side}Foot`, [0, -0.06, 0.13]);
}

if (JOINTS.length !== 53) throw new Error(`expected 53 joints, built ${JOINTS.length}`);

const indexByName = new Map(JOINTS.map((joint, index) => [joint.name, index]));
const nodes = JOINTS.map((joint) => ({ name: joint.name, translation: joint.local }));
for (const [index, joint] of JOINTS.entries()) {
  if (joint.parent !== null) {
    const parent = indexByName.get(joint.parent);
    if (parent === undefined) throw new Error(`unknown parent ${joint.parent}`);
    (nodes[parent].children ??= []).push(index);
  }
}

// World rest translations (all rest rotations are identity, so world = sum of local translations).
const world = JOINTS.map(() => [0, 0, 0]);
for (const [index, joint] of JOINTS.entries()) {
  const base = joint.parent === null ? [0, 0, 0] : world[indexByName.get(joint.parent)];
  world[index] = [base[0] + joint.local[0], base[1] + joint.local[1], base[2] + joint.local[2]];
}

// Inverse bind matrices = inverse(world rest) = translate(-world) for this identity-rotation rig.
const ibm = [];
for (const [x, y, z] of world) {
  ibm.push(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -x, -y, -z, 1);
}
const ibmBuffer = Buffer.alloc(ibm.length * 4);
ibm.forEach((value, i) => ibmBuffer.writeFloatLE(value, i * 4));

const json = {
  asset: { version: '2.0', generator: 'examples/placeholder/build-rig.mjs (placeholder 53-joint rig)' },
  scene: 0,
  scenes: [{ name: 'PlaceholderRig53', nodes: [0] }],
  nodes,
  skins: [{
    name: 'PlaceholderRig53',
    joints: JOINTS.map((_, index) => index),
    skeleton: 0,
    inverseBindMatrices: 0,
  }],
  accessors: [{ bufferView: 0, componentType: 5126, count: JOINTS.length, type: 'MAT4' }],
  bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: ibmBuffer.length }],
  buffers: [{ byteLength: ibmBuffer.length }],
};

writeGlb(OUT, json, ibmBuffer);
console.log(`wrote ${OUT}`);
console.log(`  joints: ${JOINTS.length}`);
console.log(`  roots : [0] (Root), Head at world ${world[indexByName.get('Head')].join(', ')}`);
console.log('  next  : node tools/asset-pipeline/extract-rig.mjs examples/placeholder/rig.glb -o examples/placeholder/rig-manifest.json');
