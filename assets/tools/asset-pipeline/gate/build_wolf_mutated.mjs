#!/usr/bin/env node
// build_wolf_mutated.mjs — mutated wolf (stage 1) from the Ultimate Animal Pack "Wolf.gltf".
// Keeps the pack's own 51-joint skeleton and animation data (no retarget, no remesh, no subdivision):
//   * body: source skinned mesh re-skinned to vertex colours (fur gradient + grime + glowing eyes)
//   * mutations: bone plates, hackle mane tufts, aether crystal growths (emissive material), sabre
//     fangs, claws, foreleg bone spurs, flank scars — all separate rigid pieces welded to one bone
//   * clips: idle, stalk, run, howl, charge, pounce, hit, knockdown, death (reused / derived / authored)
//   * dismemberment: region split by bone weight, stump caps welded to the parent bone, cut table,
//     shrunk-cut-bone proof (linear-blend skinning evaluated in this script) and static throwable limbs
//   * far LOD (body only, gltfpack -noq -kn -km -si R), Godot scene + box colliders, JSON metadata.
//
//   Usage (anywhere):  node assets/tools/asset-pipeline/gate/build_wolf_mutated.mjs  [--no-lod]
//
// ── WHERE TO EDIT (Qwen: looks live here) ────────────────────────────────────────────────────
//   * PALETTE / COLORS ........... W (wolf colours) + CRYSTAL / BONE palettes below
//   * body fur painting .......... bodyColour() (gradient, grime, tail, muzzle, noise)
//   * mutation shapes ............ buildBoneArmor(), buildCrystals(), buildFangsAndClaws(),
//                                  buildScars(), buildHackles()
//   * stump caps ................. CAPS table (position, radius, colours) + addCap()
//   * clip motion ................ buildClips() (env curves / deltas for stalk, charge, howl, knockdown)
// ── DO NOT EDIT (DeepSeek math: everything below regenerates from the script) ───────────────
//   scale S, region table REGIONS, dismemberment cut table CUTS, skinning/LBS, GLB writers,
//   gltfpack call, scene + metadata writers.
import fs from 'node:fs';
import path from 'node:path';
import {
  HERE, GATE_MODELS, GODOT_MODELS, SOURCE_WOLF, LOD, writeColourGlb, gltfpack, ColourMesh, addBox, addBeam, addBlob, addSpike, addCrystal, addTube,
  hex, mixc, scalec, clampc, hash3, vadd, vsub, vmul, vlen, vnorm, vcross, vdot, eulerBasis, writeGlb, readGlb, DEG,
} from './lib_gate.mjs';

const ASSET_ID = 'wolf_mutated';
const NO_LOD = process.argv.includes('--no-lod');
const OUT_L1 = path.join(GATE_MODELS, ASSET_ID);
const OUT_GODOT = path.join(GODOT_MODELS, ASSET_ID);

// The pack wolf is 2.68 m tall at the ear tips / 5.55 m long (pre-scale). Stage-1 mutated wolf is
// scaled to S = 0.62 -> 1.66 m ear height, ~3.44 m nose-to-tail (shoulder ~1.15 m).
const S = 0.62;
const FPS = 30;

// ── PALETTES (sRGB hex → linear) ─────────────────────────────────────────────────────────────
const W = {
  furDark: hex('#211d1b'), furMid: hex('#544a41'), furLight: hex('#a89a86'), furPale: hex('#cfc4ad'),
  furRust: hex('#6b4f3a'), nose: hex('#1e1a1a'), paw: hex('#262220'), tailTip: hex('#231f1d'),
  eyeGlow: hex('#8ff0ff'),
  boneBase: hex('#57493c'), boneMid: hex('#84745c'), boneEdge: hex('#c4b291'), boneTip: hex('#e8dcc0'),
  ivory: hex('#c9bea3'), ivoryTip: hex('#efe7d2'),
  claw: hex('#2b2725'), clawTip: hex('#8a8072'),
  hackle: hex('#221f1e'), hackleTip: hex('#6e5c4c'),
  scar: hex('#c8aa9f'), scarEdge: hex('#8a6c64'),
  gore: hex('#7a1f24'), goreDark: hex('#3c0d11'), goreRim: hex('#a8423a'),
};
const CRYSTAL = [hex('#241c4e'), hex('#5b49b8'), hex('#9d86f2'), hex('#d9ccff')];

// ═════════════════════════════════════════════════════════════════════════════════════════════
// SOURCE LOADING
// ═════════════════════════════════════════════════════════════════════════════════════════════
const gj = JSON.parse(fs.readFileSync(SOURCE_WOLF, 'utf8'));
const gbin = Buffer.from(gj.buffers[0].uri.split(',')[1], 'base64');
const TYPE_N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function acc(index) {
  const a = gj.accessors[index];
  const view = gj.bufferViews[a.bufferView];
  const n = TYPE_N[a.type];
  const size = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }[a.componentType];
  const stride = view.byteStride || n * size;
  const base = (view.byteOffset || 0) + (a.byteOffset || 0);
  const rd = { 5120: (o) => gbin.readInt8(o), 5121: (o) => gbin.readUInt8(o), 5122: (o) => gbin.readInt16LE(o), 5123: (o) => gbin.readUInt16LE(o), 5125: (o) => gbin.readUInt32LE(o), 5126: (o) => gbin.readFloatLE(o) }[a.componentType];
  const out = new Array(a.count);
  for (let i = 0; i < a.count; i += 1) { const row = new Array(n); for (let c = 0; c < n; c += 1) row[c] = rd(base + i * stride + c * size); out[i] = row; }
  return out;
}

const SRC_NODES = gj.nodes;                          // 0..50 joints, 51 mesh, 52 armature
const SKIN_JOINTS = gj.skins[0].joints.slice();      // node indices, original order
const JOINT_INDEX = new Map(SKIN_JOINTS.map((node, i) => [SRC_NODES[node].name, i]));
const NAME_TO_NODE = new Map(SRC_NODES.map((n, i) => [n.name, i]));
const PARENT = {};
SRC_NODES.forEach((n, i) => (n.children || []).forEach((c) => { PARENT[c] = i; }));
const SCENE_NODES = gj.scenes[0].nodes;              // [52]

// rest local TRS scaled by S
const REST = SRC_NODES.map((n) => ({
  t: (n.translation || [0, 0, 0]).map((v) => v * S),
  q: n.rotation || [0, 0, 0, 1],
  s: n.scale || [1, 1, 1],
}));

// ── quaternion + matrix helpers ──────────────────────────────────────────────────────────────
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qconj = (q) => [-q[0], -q[1], -q[2], q[3]];
const qnorm = (q) => { const l = Math.hypot(...q) || 1; return q.map((v) => v / l); };
const qaxis = (ax, deg) => { const h = (deg * DEG) / 2, s = Math.sin(h), l = Math.hypot(...ax) || 1; return [(ax[0] / l) * s, (ax[1] / l) * s, (ax[2] / l) * s, Math.cos(h)]; };
const qslerp = (a, b, t) => {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  let bb = b; if (d < 0) { bb = b.map((v) => -v); d = -d; }
  if (d > 0.9995) return qnorm(a.map((v, i) => v + (bb[i] - v) * t));
  const th = Math.acos(Math.min(1, d)), s = Math.sin(th), wa = Math.sin((1 - t) * th) / s, wb = Math.sin(t * th) / s;
  return a.map((v, i) => v * wa + bb[i] * wb);
};
const qrot = (q, v) => {
  const [x, y, z, w] = q, [vx, vy, vz] = v;
  const ix = w * vx + y * vz - z * vy, iy = w * vy + z * vx - x * vz, iz = w * vz + x * vy - y * vx, iw = -x * vx - y * vy - z * vz;
  return [ix * w + iw * -x + iy * -z - iz * -y, iy * w + iw * -y + iz * -x - ix * -z, iz * w + iw * -z + ix * -y - iy * -x];
};
/** world-space delta rotation helpers: pitch(+deg) = nose up, roll(+deg) = left side up / right side down, yaw(+deg) = nose left */
const pitch = (deg) => [[1, 0, 0], -deg];
const roll = (deg) => [[0, 0, 1], deg];
const yaw = (deg) => [[0, 1, 0], deg];

function trsMatrix(t, q, s) {
  const [x, y, z, w] = q;
  const xx = x * x, yy = y * y, zz = z * z, xy = x * y, xz = x * z, yz = y * z, wx = w * x, wy = w * y, wz = w * z;
  return [
    [(1 - 2 * (yy + zz)) * s[0], (2 * (xy - wz)) * s[1], (2 * (xz + wy)) * s[2], t[0]],
    [(2 * (xy + wz)) * s[0], (1 - 2 * (xx + zz)) * s[1], (2 * (yz - wx)) * s[2], t[1]],
    [(2 * (xz - wy)) * s[0], (2 * (yz + wx)) * s[1], (1 - 2 * (xx + yy)) * s[2], t[2]],
    [0, 0, 0, 1],
  ];
}
const matMul = (A, B) => A.map((row) => [0, 1, 2, 3].map((j) => row[0] * B[0][j] + row[1] * B[1][j] + row[2] * B[2][j] + row[3] * B[3][j]));
const matVec = (M, p) => [M[0][0] * p[0] + M[0][1] * p[1] + M[0][2] * p[2] + M[0][3], M[1][0] * p[0] + M[1][1] * p[1] + M[1][2] * p[2] + M[1][3], M[2][0] * p[0] + M[2][1] * p[1] + M[2][2] * p[2] + M[2][3]];
function worldRestMatrices(override = {}) {
  const out = new Array(SRC_NODES.length).fill(null);
  const visit = (i) => {
    if (out[i]) return out[i];
    const r = REST[i];
    const local = trsMatrix(r.t, r.q, override[i] || r.s);
    out[i] = PARENT[i] === undefined ? local : matMul(visit(PARENT[i]), local);
    return out[i];
  };
  for (let i = 0; i < SRC_NODES.length; i += 1) visit(i);
  return out;
}
const worldRestQ = (() => {
  const cache = new Array(SRC_NODES.length).fill(null);
  const visit = (i) => {
    if (cache[i]) return cache[i];
    const q = REST[i].q;
    cache[i] = PARENT[i] === undefined ? q : qmul(visit(PARENT[i]), q);
    return cache[i];
  };
  for (let i = 0; i < SRC_NODES.length; i += 1) visit(i);
  return cache;
})();
const restWorld = worldRestMatrices();
// Inverse bind matrices = inverse of the rest world matrix. Every joint in this rig has rest scale 1,
// so the 3x3 part is a pure rotation and the inverse is its transpose with -R^T t.
const IBM = restWorld.map((M) => {
  const r3 = [[M[0][0], M[0][1], M[0][2]], [M[1][0], M[1][1], M[1][2]], [M[2][0], M[2][1], M[2][2]]];
  const t = [M[0][3], M[1][3], M[2][3]];
  const tl = [-(r3[0][0] * t[0] + r3[1][0] * t[1] + r3[2][0] * t[2]), -(r3[0][1] * t[0] + r3[1][1] * t[1] + r3[2][1] * t[2]), -(r3[0][2] * t[0] + r3[1][2] * t[1] + r3[2][2] * t[2])];
  return [[r3[0][0], r3[1][0], r3[2][0], tl[0]], [r3[0][1], r3[1][1], r3[2][1], tl[1]], [r3[0][2], r3[1][2], r3[2][2], tl[2]], [0, 0, 0, 1]];
});

// ═════════════════════════════════════════════════════════════════════════════════════════════
// PARTS OF THE WOLF: body vertices + attachments, regions, caps
// ═════════════════════════════════════════════════════════════════════════════════════════════
/** Region = dismemberment limb; every bone belongs to exactly one region. */
const REGIONS = {
  head: ['Neck3', 'Head', 'Ear1.L', 'Ear2.L', 'Ear3.L', 'Ear4.L', 'Ear1.R', 'Ear2.R', 'Ear3.R', 'Ear4.R'],
  tail: ['Tail1', 'Tail2', 'Tail3', 'Tail4', 'Tail5', 'Tail6', 'Tail7', 'Tail8'],
  leg_front_l: ['FrontShoulder.L', 'FrontUpperLeg.L', 'FrontLowerLeg.L', 'IKFrontLeg.L', 'FF.L'],
  leg_front_r: ['FrontShoulder.R', 'FrontUpperLeg.R', 'FrontLowerLeg.R', 'IKFrontLeg.R', 'FF.R'],
  leg_back_l: ['BackShoulder.L', 'BackLeg.L', 'BackUpperLeg.L', 'BackLowerLeg.L', 'IKBackLeg.L', 'FFB.L'],
  leg_back_r: ['BackShoulder.R', 'BackLeg.R', 'BackUpperLeg.R', 'BackLowerLeg.R', 'IKBackLeg.R', 'FFB.R'],
  body: ['Body', 'Back', 'Torso', 'Torso2', 'Torso3', 'Neck1', 'Neck2', 'PoleTargetBack.L', 'PoleTarget.L', 'PoleTargetBack.R', 'PoleTarget.R'],
};
const REGION_OF_BONE = {};
for (const [region, bones] of Object.entries(REGIONS)) for (const b of bones) REGION_OF_BONE[b] = region;
/**
 * Dismemberment cut table. Cut bones are scaled to CUT_SCALE on the rig; the limb collapses to the
 * cut bone origin(s) behind a stump cap welded to the parent bone. Limb root chain + IK bones
 * weighted to that limb (this rig skins paws to IKFrontLeg.L/FF.L and IKBackLeg.L/FFB.L, which are
 * children of the armature, so they must be scaled with the limb or the paw would stay behind).
 */
const CUT_SCALE = 0.02;
const CUTS = {
  head: { cutBones: ['Neck3'], parentBone: 'Neck2', collapsible: ['Neck3', 'Head', 'Ear1.L', 'Ear2.L', 'Ear3.L', 'Ear4.L', 'Ear1.R', 'Ear2.R', 'Ear3.R', 'Ear4.R'] },
  tail: { cutBones: ['Tail1'], parentBone: 'Back', collapsible: ['Tail1', 'Tail2', 'Tail3', 'Tail4', 'Tail5', 'Tail6', 'Tail7', 'Tail8'] },
  leg_front_l: { cutBones: ['FrontShoulder.L', 'IKFrontLeg.L'], parentBone: 'Torso2', collapsible: ['FrontShoulder.L', 'FrontUpperLeg.L', 'FrontLowerLeg.L', 'IKFrontLeg.L', 'FF.L'] },
  leg_front_r: { cutBones: ['FrontShoulder.R', 'IKFrontLeg.R'], parentBone: 'Torso2', collapsible: ['FrontShoulder.R', 'FrontUpperLeg.R', 'FrontLowerLeg.R', 'IKFrontLeg.R', 'FF.R'] },
  leg_back_l: { cutBones: ['BackShoulder.L', 'IKBackLeg.L'], parentBone: 'Back', collapsible: ['BackShoulder.L', 'BackLeg.L', 'BackUpperLeg.L', 'BackLowerLeg.L', 'IKBackLeg.L', 'FFB.L'] },
  leg_back_r: { cutBones: ['BackShoulder.R', 'IKBackLeg.R'], parentBone: 'Back', collapsible: ['BackShoulder.R', 'BackLeg.R', 'BackUpperLeg.R', 'BackLowerLeg.R', 'IKBackLeg.R', 'FFB.R'] },
};
/** Stump caps (pre-scale coordinates, scaled by S on emit). `at` is the limb's collapse socket. */
const CAPS = {
  head: { bone: 'Neck2', at: [0, 2.00, 1.51], radius: [0.31, 0.26, 0.095], rot: [-22, 0, 0] },
  tail: { bone: 'Back', at: [0, 1.88, -0.83], radius: [0.23, 0.22, 0.09], rot: [8, 0, 0] },
  leg_front_l: { bone: 'Torso2', at: [0.235, 1.44, 0.93], radius: [0.09, 0.22, 0.21], rot: [0, 0, 0] },
  leg_front_r: { bone: 'Torso2', at: [-0.235, 1.44, 0.93], radius: [0.09, 0.22, 0.21], rot: [0, 0, 0] },
  leg_back_l: { bone: 'Back', at: [0.21, 1.74, -0.63], radius: [0.115, 0.27, 0.25], rot: [0, 0, 0] },
  leg_back_r: { bone: 'Back', at: [-0.21, 1.74, -0.63], radius: [0.115, 0.27, 0.25], rot: [0, 0, 0] },
};
/** Static limb layout for the dismemberment proof picture (pre-scale-free: scaled space placement). */
const PROOF_LAYOUT = {
  head: { at: [0.82, 0, 1.05], rot: [8, 30, 74] },
  tail: { at: [-0.88, 0, 0.82], rot: [0, 22, 86] },
  leg_front_l: { at: [1.02, 0, -0.05], rot: [0, 68, 88] },
  leg_front_r: { at: [1.22, 0, -0.62], rot: [0, 104, 90] },
  leg_back_l: { at: [-0.82, 0, -0.52], rot: [0, -62, 88] },
  leg_back_r: { at: [-1.04, 0, -1.08], rot: [0, -98, 90] },
};

// ── body colour painting (pre-scale source position p, source material, source normal) ──────
function bodyColour(matName, p) {
  const h = hash3(p[0] * 9.1, p[1] * 9.7, p[2] * 9.3) - 0.5;   // deterministic fur grain
  const top = clampc([(p[1] - 1.25) / 0.95])[0];                // 0 belly .. 1 spine
  const low = 1 - clampc([(p[1] - 0.18) / 0.55])[0];            // 1 at the paws
  let col;
  if (matName === 'Eyes_Black') return W.eyeGlow;
  if (matName === 'Nose') return scalec(W.nose, 1 + h * 0.2);
  if (matName === 'Main_Light') {
    col = mixc(W.furLight, W.furPale, clampc([(1 - top) * 1.2 + h * 0.7])[0]);
    col = mixc(col, W.furMid, low * 0.65);                      // dirty lower legs
  } else {
    col = mixc(W.furMid, W.furDark, clampc([top * 1.3 + 0.05])[0]);
    col = mixc(col, W.furRust, clampc([0.25 + h * 0.9])[0] * 0.62 * (1 - top * 0.5));
    // worn guard-hair sheen along the spine (3rd tone above the dark dorsal base)
    if (top > 0.86) col = mixc(col, scalec(W.furMid, 1.4), 0.22);
    // darker mask around the eyes / muzzle top (mutated brow), paler throat
    if (p[2] > 1.95 && p[1] > 2.02) col = mixc(col, W.furDark, 0.4);
    if (p[1] < 1.75 && p[2] > 0.5) col = mixc(col, W.furLight, clampc([(1.75 - p[1]) * 0.5])[0] * 0.55);
    col = mixc(col, W.paw, low * 0.85);
  }
  if (p[2] < -2.35) col = mixc(col, W.tailTip, clampc([(-2.35 - p[2]) / 0.45])[0] * 0.85);
  return clampc(scalec(col, 1 + h * 0.22));
}

function loadBody() {
  // returns vertex list + triangle list (global vertex ids): {p (scaled), n, c, j:[idx], w:[w], tri:[a,b,c]}
  const verts = [];
  const tris = [];
  for (const prim of gj.meshes[0].primitives) {
    const pos = acc(prim.attributes.POSITION), nor = acc(prim.attributes.NORMAL), jj = acc(prim.attributes.JOINTS_0), ww = acc(prim.attributes.WEIGHTS_0);
    const idx = acc(prim.indices).map((r) => r[0]);
    const mat = gj.materials[prim.material].name;
    const base = verts.length;
    for (let i = 0; i < pos.length; i += 1) {
      const p = pos[i];
      verts.push({
        p: p.map((v) => v * S), n: vnorm(nor[i]), c: bodyColour(mat, p),
        j: jj[i].slice(), w: ww[i].slice(), mat,
        region: REGION_OF_BONE[SRC_NODES[SKIN_JOINTS[jj[i][ww[i].indexOf(Math.max(...ww[i]))]]].name],
        glow: mat === 'Eyes_Black', attachment: false,
      });
    }
    for (let i = 0; i < idx.length; i += 3) tris.push({ v: [base + idx[i], base + idx[i + 1], base + idx[i + 2]], glow: mat === 'Eyes_Black' });
  }
  return { verts, tris };
}

/** Add an attachment ColourMesh (authored pre-scale) rigidly to `bone`. */
function addAttachment(store, mesh, bone, { glow = false } = {}) {
  const region = REGION_OF_BONE[bone];
  const ji = JOINT_INDEX.get(bone);
  for (const t of mesh.tris) {
    const ids = [];
    for (let k = 0; k < 3; k += 1) {
      ids.push(store.verts.length);
      store.verts.push({ p: vmul(t.v[k], S), n: t.n[k], c: t.c[k], j: [ji, 0, 0, 0], w: [1, 0, 0, 0], region, glow, attachment: true, bone });
    }
    store.tris.push({ v: ids, glow, region, bone });
  }
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// MUTATION GEOMETRY (authored in pre-scale wolf coordinates: +Z forward, +Y up, +X = wolf's left)
// ═════════════════════════════════════════════════════════════════════════════════════════════

/** Row of bone scutes + back-swept spurs along the spine (Torso3 -> Back). */
function buildBoneArmor() {
  const out = [];
  // [z, yOnRidge, bone, scale]
  const plates = [[0.96, 2.25, 'Torso3', 0.88], [0.66, 2.21, 'Torso2', 0.98], [0.34, 2.16, 'Torso2', 1.06], [0.02, 2.18, 'Torso', 1.05], [-0.28, 2.25, 'Back', 0.97], [-0.52, 2.27, 'Back', 0.86]];
  for (const [z, y, bone, k] of plates) {
    const m = new ColourMesh();
    const c = W.boneBase;
    // chunky keeled scute: base plate + raised keel + forward lip + swept-back spur
    addBox(m, { center: [0, y + 0.045, z], size: [0.34 * k, 0.11, 0.28 * k], bevel: 0.04, color: c, edgeColor: W.boneEdge, basis: eulerBasis([-10, 0, 0]) });
    addBox(m, { center: [0, y + 0.115, z - 0.02], size: [0.16 * k, 0.06, 0.16 * k], bevel: 0.025, color: W.boneMid, edgeColor: W.boneTip, basis: eulerBasis([-14, 0, 0]) });
    addBox(m, { center: [0, y + 0.03, z + 0.115 * k], size: [0.24 * k, 0.07, 0.09], bevel: 0.024, color: W.boneMid, edgeColor: W.boneEdge, basis: eulerBasis([18, 0, 0]) });
    addSpike(m, { at: [0, y + 0.09, z - 0.06], dir: [0, 0.78, -0.63], len: 0.30 * k, r: 0.075 * k, sides: 6, color: W.boneMid, tipColor: W.boneTip });
    out.push([m, bone]);
  }
  // shoulder rib plates (2 per side, hugging the upper ribcage)
  for (const sx of [1, -1]) {
    for (const [y, z, rz, s, bone] of [[2.02, 0.86, -26, 1.0, 'Torso3'], [1.95, 0.62, -32, 0.9, 'Torso2']]) {
      const m = new ColourMesh();
      addBox(m, { center: [sx * 0.36, y, z], size: [0.09, 0.34 * s, 0.28 * s], bevel: 0.032, color: W.boneBase, edgeColor: W.boneEdge, basis: eulerBasis([16, 0, sx * rz]) });
      addSpike(m, { at: [sx * 0.40, y - 0.08, z - 0.08], dir: [sx * 0.62, -0.2, -0.76], len: 0.20 * s, r: 0.06 * s, sides: 6, color: W.boneMid, tipColor: W.boneTip });
      out.push([m, bone]);
    }
  }
  // tail scutes (thinner, shrinking toward the tip)
  for (const [z, y, bone, k] of [[-1.08, 2.15, 'Tail2', 0.85], [-1.62, 2.11, 'Tail4', 0.72], [-2.18, 2.10, 'Tail6', 0.62], [-2.62, 2.13, 'Tail7', 0.52]]) {
    const m = new ColourMesh();
    addBox(m, { center: [0, y + 0.025, z], size: [0.21 * k, 0.075, 0.19 * k], bevel: 0.028, color: W.boneBase, edgeColor: W.boneEdge, basis: eulerBasis([-8, 0, 0]) });
    addSpike(m, { at: [0, y + 0.045, z - 0.02], dir: [0, 0.8, -0.6], len: 0.19 * k, r: 0.055 * k, sides: 5, color: W.boneMid, tipColor: W.boneTip });
    out.push([m, bone]);
  }
  return out;
}

/** Raised hackle mane: thick recurved fur tufts from the crown down the neck to the shoulders. */
function buildHackles() {
  const out = [];
  // [x, y, z, len, bone]
  const tufts = [
    [0.0, 2.44, 1.86, 0.26, 'Head'], [0.07, 2.36, 1.74, 0.30, 'Head'], [-0.07, 2.34, 1.68, 0.28, 'Head'],
    [0.0, 2.29, 1.50, 0.34, 'Neck3'], [0.09, 2.27, 1.40, 0.36, 'Neck2'], [-0.09, 2.27, 1.36, 0.34, 'Neck2'],
    [0.0, 2.26, 1.26, 0.40, 'Neck1'], [0.10, 2.24, 1.16, 0.40, 'Neck1'], [-0.10, 2.25, 1.14, 0.38, 'Neck1'],
    [0.0, 2.27, 1.04, 0.42, 'Torso3'], [0.12, 2.22, 0.94, 0.38, 'Torso3'], [-0.12, 2.22, 0.92, 0.36, 'Torso3'],
  ];
  for (const [x, y, z, len, bone] of tufts) {
    const m = new ColourMesh();
    const L = len * 1.18;
    // main tuft: thick base, swept back over the neck
    addSpike(m, { at: [x, y - 0.03, z], dir: [x * 0.7, 0.62, -0.79], len: L, r: 0.088, sides: 6, color: W.hackle, tipColor: W.hackleTip, phase: 0.3 });
    // side flick so each tuft reads as a fur clump, not a thorn
    addSpike(m, { at: [x + 0.05, y - 0.05, z + 0.03], dir: [x * 0.5 + 0.35, 0.55, -0.76], len: L * 0.62, r: 0.055, sides: 5, color: mixc(W.hackle, W.hackleTip, 0.3), tipColor: W.hackleTip, phase: 0.8 });
    out.push([m, bone]);
  }
  // second, lower row along the neck sides for a fuller mane silhouette
  const row2 = [
    [0.16, 2.18, 1.42, 0.26, 'Neck2'], [-0.16, 2.18, 1.38, 0.26, 'Neck2'],
    [0.18, 2.14, 1.18, 0.30, 'Neck1'], [-0.18, 2.14, 1.14, 0.30, 'Neck1'],
    [0.20, 2.12, 0.98, 0.30, 'Torso3'], [-0.20, 2.12, 0.94, 0.30, 'Torso3'],
  ];
  for (const [x, y, z, len, bone] of row2) {
    const m = new ColourMesh();
    addSpike(m, { at: [x, y, z], dir: [x * 1.6, 0.5, -0.8], len, r: 0.07, sides: 5, color: W.hackle, tipColor: W.hackleTip, phase: 0.5 });
    out.push([m, bone]);
  }
  return out;
}

/** Aether crystal growths (emissive primitive): left shoulder cluster + rump cluster. */
function buildCrystals() {
  const out = [];
  // [x, y, z, dx, dy, dz, len, r, bone]
  const list = [
    [0.20, 2.08, 0.86, 0.42, 0.82, -0.38, 0.62, 0.090, 'Torso3'],
    [0.27, 2.00, 0.70, 0.62, 0.66, -0.42, 0.42, 0.066, 'Torso2'],
    [0.12, 2.13, 0.68, 0.18, 0.90, -0.40, 0.33, 0.054, 'Torso2'],
    [0.31, 1.94, 0.94, 0.76, 0.42, 0.32, 0.26, 0.046, 'Torso3'],
    [0.30, 1.98, 0.80, 0.70, 0.50, 0.20, 0.16, 0.030, 'Torso3'],
    [0.16, 2.02, 0.98, 0.30, 0.80, 0.45, 0.14, 0.028, 'Torso3'],
    [-0.10, 2.17, -0.42, -0.25, 0.85, -0.46, 0.46, 0.068, 'Back'],
    [-0.18, 2.15, -0.56, -0.52, 0.70, -0.48, 0.31, 0.052, 'Back'],
    [0.02, 2.21, -0.30, 0.12, 0.90, -0.42, 0.24, 0.042, 'Back'],
  ];
  for (const [x, y, z, dx, dy, dz, len, r, bone] of list) {
    const m = new ColourMesh();
    addCrystal(m, { at: [x, y, z], dir: [dx, dy, dz], len, r, sides: 6, colors: CRYSTAL, phase: 0.2, taper: 0.66 });
    out.push([m, bone]);
  }
  return out;
}

/** Sabre fangs, toe claws and foreleg bone spurs. */
function buildFangsAndClaws() {
  const out = [];
  // sabre fangs (Head)
  {
    const m = new ColourMesh();
    for (const sx of [1, -1]) {
      addSpike(m, { at: [sx * 0.10, 2.04, 2.33], dir: [sx * 0.04, -0.93, 0.36], len: 0.36, r: 0.046, sides: 6, color: W.ivory, tipColor: W.ivoryTip });
      addSpike(m, { at: [sx * 0.068, 2.005, 2.40], dir: [sx * 0.02, 0.95, 0.30], len: 0.14, r: 0.026, sides: 4, color: W.ivory, tipColor: W.ivoryTip });
    }
    out.push([m, 'Head']);
  }
  // front paw claws
  for (const [sx, bone] of [[1, 'FF.L'], [-1, 'FF.R']]) {
    const m = new ColourMesh();
    for (const off of [0.25, 0.33, 0.41]) addSpike(m, { at: [sx * off, 0.075, 1.33], dir: [-sx * 0.04, -0.32, 1.0], len: 0.18, r: 0.034, sides: 4, color: W.claw, tipColor: W.clawTip });
    out.push([m, bone]);
  }
  // back paw claws
  for (const [sx, bone] of [[1, 'FFB.L'], [-1, 'FFB.R']]) {
    const m = new ColourMesh();
    for (const off of [0.28, 0.36, 0.44]) addSpike(m, { at: [sx * off, 0.07, -0.80], dir: [0, -0.32, 1.0], len: 0.15, r: 0.03, sides: 4, color: W.claw, tipColor: W.clawTip });
    out.push([m, bone]);
  }
  // foreleg bone spurs (outer side of the upper foreleg)
  for (const [sx, bone] of [[1, 'FrontUpperLeg.L'], [-1, 'FrontUpperLeg.R']]) {
    const m = new ColourMesh();
    addSpike(m, { at: [sx * 0.48, 1.52, 1.04], dir: [sx * 0.68, 0.24, -0.69], len: 0.20, r: 0.055, sides: 5, color: W.boneBase, tipColor: W.boneTip });
    addSpike(m, { at: [sx * 0.45, 1.30, 1.06], dir: [sx * 0.76, -0.12, -0.64], len: 0.15, r: 0.045, sides: 5, color: W.boneBase, tipColor: W.boneEdge });
    out.push([m, bone]);
  }
  return out;
}

/** Raised scar ridges on the right flank (Torso2). */
function buildScars() {
  const m = new ColourMesh();
  addBox(m, { center: [-0.355, 1.50, 0.44], size: [0.045, 0.032, 0.34], bevel: 0.012, color: W.scar, edgeColor: W.scarEdge, basis: eulerBasis([34, 0, 0]) });
  addBox(m, { center: [-0.345, 1.585, 0.24], size: [0.045, 0.028, 0.22], bevel: 0.011, color: W.scar, edgeColor: W.scarEdge, basis: eulerBasis([30, 0, 0]) });
  addBox(m, { center: [-0.45, 1.44, 0.85], size: [0.045, 0.03, 0.20], bevel: 0.011, color: W.scar, edgeColor: W.scarEdge, basis: eulerBasis([-24, 0, 0]) });
  return [[m, 'Torso2']];
}

/** Stump cap: shaped wound (clotted centre -> gore -> bright torn rim) + a torn-fur ruff welded
 *  rigidly to the parent bone; hidden inside the intact body, exposed when the cut bones shrink. */
function buildCap(region) {
  // authored in PRE-scale wolf coordinates; addAttachment()/the limb builder scale by S
  const cap = CAPS[region];
  const m = new ColourMesh();
  const centre = cap.at;
  const r = cap.radius;
  addBlob(m, {
    center: centre, radii: r, seg: 12, rings: 6, rot: cap.rot, color: W.gore,
    jitter: (x, y, z) => 0.9 + 0.18 * hash3(x * 5.1 + centre[0], y * 5.7 + centre[1], z * 5.3 + centre[2]),
    colorFn: (p, n) => {
      // graded wound: darkest clotted centre, mid gore, bright torn flesh at the rim
      const d = Math.hypot((p[0] - centre[0]) / r[0], (p[1] - centre[1]) / r[1], (p[2] - centre[2]) / r[2]);
      const crevice = 1 - 0.25 * Math.min(1, Math.max(0, Math.abs(n[1]) * 0.6));
      if (d < 0.42) return scalec(mixc(W.goreDark, W.gore, (d / 0.42) * 0.5), crevice);
      if (d < 0.78) return scalec(mixc(W.gore, scalec(W.gore, 1.15), (d - 0.42) / 0.36), crevice);
      return scalec(mixc(scalec(W.gore, 1.15), W.goreRim, (d - 0.78) / 0.22), crevice);
    },
  });
  // torn-fur ruff around the wound rim: masks the LBS collapse edge, reads as ripped hide
  const B = eulerBasis(cap.rot);
  const flat = r[0] < r[2] ? 0 : 2;                 // collapse axis = smallest radius
  const [i1, i2] = flat === 0 ? [1, 2] : [0, 1];
  const toWorld = (l) => vadd(centre, [B[0][0] * l[0] + B[1][0] * l[1] + B[2][0] * l[2], B[0][1] * l[0] + B[1][1] * l[1] + B[2][1] * l[2], B[0][2] * l[0] + B[1][2] * l[1] + B[2][2] * l[2]]);
  const n = 10;
  const rk = flat === 2 ? 0.75 : 0.9;   // head/tail ruff stays inside the neck/rump mass
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2 + 0.3;
    const l = [0, 0, 0];
    l[i1] = Math.cos(a) * r[i1] * rk;
    l[i2] = Math.sin(a) * r[i2] * rk;
    const dl = [l[0] * 0.55, l[1] * 0.55, l[2] * 0.55];
    dl[flat] = 0.42;
    addSpike(m, { at: toWorld(l), dir: vnorm([B[0][0] * dl[0] + B[1][0] * dl[1] + B[2][0] * dl[2], B[0][1] * dl[0] + B[1][1] * dl[1] + B[2][1] * dl[2], B[0][2] * dl[0] + B[1][2] * dl[1] + B[2][2] * dl[2]]), len: 0.10 + (i % 3) * 0.035, r: 0.048, sides: 4, color: W.hackle, tipColor: W.hackleTip, phase: i * 0.7 });
  }
  return m;
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// CLIPS: reuse pack clips first, derive / author what is missing
// ═════════════════════════════════════════════════════════════════════════════════════════════
const SRC_CLIP = {};
for (const anim of gj.animations) {
  const ch = {};
  for (const c of anim.channels) {
    const nm = SRC_NODES[c.target.node].name;
    const s = anim.samplers[c.sampler];
    (ch[nm] ??= {})[c.target.path] = { times: acc(s.input).map((r) => r[0]), values: acc(s.output) };
  }
  SRC_CLIP[anim.name] = ch;
}
function sampleChannel(ch, t, path) {
  const { times, values } = ch;
  if (t <= times[0]) return values[0].slice();
  const last = times.length - 1;
  if (t >= times[last]) return values[last].slice();
  let i = 0;
  while (i + 2 < times.length && times[i + 1] < t) i += 1;
  const u = (t - times[i]) / (times[i + 1] - times[i]);
  if (path === 'rotation') return qslerp(values[i], values[i + 1], u);
  return values[i].map((v, k) => v + (values[i + 1][k] - v) * u);
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * Build an output clip sampled at 30 fps over [0, dur].
 * base      : source channel map
 * timeFn    : output time -> base clip time
 * rot       : { nodeName: (t) => [[axis, deg], ...] }  world-space delta rotations
 * trans     : { nodeName: (t) => [dx, dy, dz] }        additive armature-space translation (scaled metres)
 * skipNodes : node names forced to rest (not needed here)
 */
function makeClip(name, base, dur, { timeFn = (t) => t, rot = {}, trans = {} } = {}) {
  const n = Math.round(dur * FPS);
  const step = dur / n;
  const times = Array.from({ length: n + 1 }, (_, i) => +(i * step).toFixed(6));
  const rotWorld = {};
  for (const [bone, fn] of Object.entries(rot)) { rotWorld[bone] = fn; if (!JOINT_INDEX.has(bone)) throw new Error(`rot delta for unknown joint ${bone}`); }
  const channels = {};
  for (const node of SKIN_JOINTS) {
    const nm = SRC_NODES[node].name;
    const src = base[nm] || {};
    const P = worldRestQ[PARENT[node]];
    const tOut = [], rOut = [], sOut = [];
    for (const t of times) {
      const bt = timeFn(t);
      // translation (scaled) + armature-space offset
      const tv = src.translation ? sampleChannel(src.translation, bt, 'translation') : REST[node].t.map((v) => v / S);
      let tr = tv.map((v) => v * S);
      if (trans[nm]) tr = vadd(tr, trans[nm](t));
      tOut.push(tr);
      // rotation: localDelta = conj(P) * Qworld * P
      const rv = src.rotation ? sampleChannel(src.rotation, bt, 'rotation') : REST[node].q;
      let q = rv;
      if (rotWorld[nm]) {
        const specs = rotWorld[nm](t) || [];
        let Q = [0, 0, 0, 1];
        for (const [ax, deg] of specs) if (ax && Math.abs(deg) > 1e-4) Q = qmul(qaxis(ax, deg), Q);
        const local = qmul(qmul(qconj(P), Q), P);
        q = qnorm(qmul(local, rv));
      }
      rOut.push(q);
      // scale (pack clips drive scale = [1,1,1]; keep it explicit)
      const sv = src.scale ? sampleChannel(src.scale, bt, 'scale') : REST[node].s;
      sOut.push(sv);
    }
    channels[nm] = { translation: tOut, rotation: rOut, scale: sOut };
  }
  return { name, dur, times, channels };
}

function buildClips() {
  const clips = [];
  // --- reused straight from the pack (renamed to the gameplay API) ---
  clips.push(makeClip('idle', SRC_CLIP.Idle, 100 / FPS));
  clips.push(makeClip('run', SRC_CLIP.Gallop, 17 / FPS));
  clips.push(makeClip('pounce', SRC_CLIP.Gallop_Jump, 28 / FPS));
  clips.push(makeClip('hit', SRC_CLIP.Idle_HitReact1, 20 / FPS));
  clips.push(makeClip('death', SRC_CLIP.Death, 32 / FPS));

  // --- stalk: Walk + lowered prowling head/neck, crouched body, lowered tail ---
  clips.push(makeClip('stalk', SRC_CLIP.Walk, 32 / FPS, {
    rot: {
      Neck1: () => [pitch(-10)], Neck2: () => [pitch(-8)], Neck3: () => [pitch(-5)], Head: () => [pitch(8)],
      Tail1: () => [pitch(-44)], Tail2: () => [pitch(-36)], Tail3: () => [pitch(-30)], Tail4: () => [pitch(-26)], Tail5: () => [pitch(-22)], Tail6: () => [pitch(-24)], Tail7: () => [pitch(-20)], Tail8: () => [pitch(-16)],
      'Ear1.L': () => [pitch(-12)], 'Ear1.R': () => [pitch(-12)],
    },
    trans: { Body: () => [0, -0.055, 0.01] },
  }));

  // --- charge: Gallop + head down and thrust forward, tail streaming, shoulders driving ---
  clips.push(makeClip('charge', SRC_CLIP.Gallop, 17 / FPS, {
    rot: {
      Torso2: () => [pitch(-4)], Neck1: () => [pitch(-14)], Neck2: () => [pitch(-9)], Neck3: () => [pitch(-4)], Head: () => [pitch(9)],
      Tail1: () => [pitch(16)], Tail2: () => [pitch(9)], Tail3: () => [pitch(5)],
      'Ear1.L': () => [pitch(-26)], 'Ear1.R': () => [pitch(-26)],
    },
    trans: { Body: () => [0, -0.05, 0.03] },
  }));

  // --- howl: authored on the Idle base: brace, lift chest, throw head to the sky, hold with tremor, settle ---
  {
    const dur = 3.2;
    const env = (t) => smooth(0.28, 0.95, t) * (1 - smooth(2.42, 3.05, t));
    const hold = (t) => smooth(0.85, 1.05, t) * (1 - smooth(2.3, 2.56, t));
    const trem = (t) => Math.sin(t * Math.PI * 2 * 5.5) * 1.3 * hold(t);
    clips.push(makeClip('howl', SRC_CLIP.Idle, dur, {
      rot: {
        Torso2: (t) => [pitch(3 * env(t))],
        Torso3: (t) => [pitch(5 * env(t))],
        Neck1: (t) => [pitch(15 * env(t))],
        Neck2: (t) => [pitch(19 * env(t)), yaw(Math.sin(t * 1.9) * 2.2 * hold(t))],
        Neck3: (t) => [pitch(13 * env(t))],
        Head: (t) => [pitch(27 * env(t) + trem(t)), roll(Math.sin(t * 1.4) * 3 * hold(t))],
        Tail1: (t) => [pitch(-15 * env(t))],
        Tail2: (t) => [pitch(-8 * env(t))],
        'Ear1.L': (t) => [pitch(-24 * env(t))], 'Ear1.R': (t) => [pitch(-24 * env(t))],
      },
      trans: { Body: (t) => [0, 0.035 * env(t) + 0.007 * Math.sin(t * 2.6) * hold(t), -0.035 * env(t)] },
    }));
  }

  // --- knockdown: authored from the Death collapse (faster), ends downed-but-alive with a weak head lift ---
  {
    const dur = 1.6;
    const lift = (t) => smooth(0.78, 1.0, t) * (1 - smooth(1.24, 1.56, t));
    clips.push(makeClip('knockdown', SRC_CLIP.Death, dur, {
      timeFn: (t) => Math.min(t * 1.45, 32 / FPS),
      rot: {
        Neck2: (t) => [pitch(14 * lift(t))],
        Neck3: (t) => [pitch(11 * lift(t))],
        Head: (t) => [pitch(24 * lift(t)), yaw(8 * lift(t))],
        'Ear1.L': (t) => [pitch(-18 * lift(t))], 'Ear1.R': (t) => [pitch(-18 * lift(t))],
        Tail1: (t) => [pitch(-10 * lift(t))],
      },
      trans: { Body: (t) => [0, 0.025 * lift(t), 0] },
    }));
  }
  return clips;
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// GLB WRITERS
// ═════════════════════════════════════════════════════════════════════════════════════════════
class GlbOut {
  constructor(generator) {
    this.chunks = []; this.offset = 0;
    this.json = { asset: { version: '2.0', generator }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: [], skins: [], animations: [], accessors: [], bufferViews: [], buffers: [{ byteLength: 0 }] };
  }
  _align() { const pad = (4 - (this.offset % 4)) % 4; if (pad) { this.chunks.push(Buffer.alloc(pad)); this.offset += pad; } }
  accessor(data, type, componentType, target, extra = {}) {
    this._align();
    const buf = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
    this.json.bufferViews.push({ buffer: 0, byteOffset: this.offset, byteLength: buf.length, target });
    this.chunks.push(buf); this.offset += buf.length;
    const comps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type];
    this.json.accessors.push({ bufferView: this.json.bufferViews.length - 1, componentType, count: data.length / comps, type, ...extra });
    return this.json.accessors.length - 1;
  }
  write(file) { writeGlb(file, this.json, Buffer.concat(this.chunks)); }
}

function facingTangent(n) {
  const t = vnorm(vcross(Math.abs(n[1]) < 0.99 ? [0, 1, 0] : [1, 0, 0], n));
  return [t[0], t[1], t[2], 1];
}

/** Build one indexed primitive from triangle records {v:[global vertex ids]} over the vertex store. */
function makePrimitive(verts, trisList) {
  const seen = new Map();
  const pos = [], nor = [], tan = [], col = [], joints = [], weights = [], idx = [];
  for (const t of trisList) for (const gi of t.v) {
    const v = verts[gi];
    if (!v) throw new Error(`bad vertex id ${gi} (store ${verts.length}) in tri ${JSON.stringify(t)}`);
    const key = `${v.p.map((x) => x.toFixed(5)).join(',')}|${v.n.map((x) => x.toFixed(3)).join(',')}|${v.c.map((x) => x.toFixed(3)).join(',')}|${v.j.join(',')}|${v.w.map((x) => x.toFixed(4)).join(',')}`;
    let id = seen.get(key);
    if (id === undefined) {
      id = pos.length / 3; seen.set(key, id);
      const c = clampc(v.c);
      pos.push(...v.p); nor.push(...v.n); tan.push(...facingTangent(v.n)); col.push(...c, 1);
      const ws = v.w.map((x) => Math.max(0, x)); const sw = ws.reduce((a, b) => a + b, 0) || 1;
      joints.push(...v.j.map((x) => Math.min(50, x))); weights.push(...ws.map((x) => x / sw));
    }
    idx.push(id);
  }
  const positions = new Float32Array(pos);
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  positions.forEach((x, i) => { min[i % 3] = Math.min(min[i % 3], x); max[i % 3] = Math.max(max[i % 3], x); });
  return {
    positions, normals: new Float32Array(nor), tangents: new Float32Array(tan), colors: new Float32Array(col),
    joints: new Uint16Array(joints), weights: new Float32Array(weights), indices: new Uint32Array(idx), min, max,
  };
}

function writeSkinnedWolf(file, { verts, tris, includeAttachments = true, includeCaps = true, caps, clips, generator }) {
  // split triangles into body primitive and glow primitive
  const bodyTris = [], glowTris = [];
  for (const t of tris) (t.glow ? glowTris : bodyTris).push(t);
  const primBody = makePrimitive(verts, bodyTris);
  const primGlow = makePrimitive(verts, glowTris);
  const out = new GlbOut(generator);
  const J = out.json;
  // materials: 0 shared vertex-colour PBR, 1 emissive glow
  J.materials.push({ name: 'wolf_vcol', pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 0.78 } });
  J.materials.push({ name: 'wolf_glow', pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 0.6 }, emissiveFactor: [0.28, 0.24, 0.7] });
  // mesh primitives
  const primJson = (prim, mat) => ({
    attributes: {
      POSITION: out.accessor(prim.positions, 'VEC3', 5126, 34962, { min: prim.min, max: prim.max }),
      NORMAL: out.accessor(prim.normals, 'VEC3', 5126, 34962),
      TANGENT: out.accessor(prim.tangents, 'VEC4', 5126, 34962),
      COLOR_0: out.accessor(prim.colors, 'VEC4', 5126, 34962),
      JOINTS_0: out.accessor(prim.joints, 'VEC4', 5123, 34962),
      WEIGHTS_0: out.accessor(prim.weights, 'VEC4', 5126, 34962),
    },
    indices: out.accessor(prim.indices, 'SCALAR', 5125, 34963),
    material: mat,
  });
  J.meshes.push({ name: 'WolfMutated_mesh', primitives: [primJson(primBody, 0), primJson(primGlow, 1)] });
  // nodes: keep source indices 0..52 (51 = mesh node, 52 = armature root)
  for (let i = 0; i < 53; i += 1) {
    const src = SRC_NODES[i];
    if (i === 51) { J.nodes.push({ name: 'WolfMutated', mesh: 0, skin: 0 }); continue; }
    const node = { name: src.name, translation: REST[i].t };
    if (src.rotation) node.rotation = src.rotation;
    if (src.scale) node.scale = src.scale;
    if (src.children) node.children = src.children.slice();
    J.nodes.push(node);
  }
  J.scenes[0].nodes = SCENE_NODES.slice();
  // skin + IBM (column-major MAT4 floats in skin.joints order)
  const ibmData = new Float32Array(SKIN_JOINTS.length * 16);
  SKIN_JOINTS.forEach((node, j) => { const M = IBM[node]; for (let c = 0; c < 4; c += 1) for (let r = 0; r < 4; r += 1) ibmData[j * 16 + c * 4 + r] = M[r][c]; });
  const ibmAcc = out.accessor(ibmData, 'MAT4', 5126, undefined);
  J.skins.push({ name: 'AnimalArmature', joints: SKIN_JOINTS.slice(), inverseBindMatrices: ibmAcc });
  // animations
  for (const clip of clips) {
    const tAcc = out.accessor(new Float32Array(clip.times), 'SCALAR', 5126, undefined, { min: [clip.times[0]], max: [clip.times[clip.times.length - 1]] });
    const samplers = [], channels = [];
    for (const node of SKIN_JOINTS) {
      const nm = SRC_NODES[node].name; const ch = clip.channels[nm];
      const specs = [['translation', ch.translation, 'VEC3'], ['rotation', ch.rotation, 'VEC4'], ['scale', ch.scale, 'VEC3']];
      for (const [pathName, rows, type] of specs) {
        const flat = new Float32Array(rows.length * (type === 'VEC4' ? 4 : 3));
        rows.forEach((r, i) => flat.set(r, i * (type === 'VEC4' ? 4 : 3)));
        samplers.push({ input: tAcc, output: out.accessor(flat, type, 5126, undefined), interpolation: 'LINEAR' });
        channels.push({ sampler: samplers.length - 1, target: { node, path: pathName } });
      }
    }
    J.animations.push({ name: clip.name, samplers, channels });
  }
  out.write(file);
  const mn = [0, 1, 2].map((k) => Math.min(primBody.min[k], primGlow.min[k]));
  const mx = [0, 1, 2].map((k) => Math.max(primBody.max[k], primGlow.max[k]));
  return { bodyTris: bodyTris.length, glowTris: glowTris.length, verts: verts.length, mn, mx };
}

/** Static limbs + dismemberment proof (linear blend skinning evaluated in the build script). */
function buildDismemberment(store, clips) {
  // tag body triangles with region (majority of vertex regions; ties -> body)
  const triRegion = store.tris.map((t) => {
    if (t.bone) return REGION_OF_BONE[t.bone];          // attachments
    const c = {};
    for (const vi of t.v) { const r = store.verts[vi].region; c[r] = (c[r] || 0) + 1; }
    let best = 'body', n = 0;
    for (const [r, k] of Object.entries(c)) if (k > n) { best = r; n = k; }
    return best;
  });

  // ---- linear blend skinning with cut bones scaled to CUT_SCALE ----
  const override = {};
  for (const [region, cut] of Object.entries(CUTS)) for (const bn of cut.cutBones) override[NAME_TO_NODE.get(bn)] = [CUT_SCALE, CUT_SCALE, CUT_SCALE];
  const poseWorld = worldRestMatrices(override);
  const skinMat = poseWorld.map((M, i) => matMul(M, IBM[i]));
  const skinVert = (v) => {
    const p = [v.p[0], v.p[1], v.p[2], 1];
    const out = [0, 0, 0];
    for (let k = 0; k < 4; k += 1) {
      if (v.w[k] === 0) continue;
      const node = SKIN_JOINTS[v.j[k]];
      const q = matVec(skinMat[node], p);
      out[0] += q[0] * v.w[k]; out[1] += q[1] * v.w[k]; out[2] += q[2] * v.w[k];
    }
    return out;
  };

  // ---- proof numbers: where every limb vertex collapses to when the cut bones are scaled ----
  const IK_BONES = new Set(['IKFrontLeg.L', 'FF.L', 'IKFrontLeg.R', 'FF.R', 'IKBackLeg.L', 'FFB.L', 'IKBackLeg.R', 'FFB.R']);
  const proof = {};
  for (const [region, cut] of Object.entries(CUTS)) {
    const chainNode = NAME_TO_NODE.get(cut.cutBones[0]);
    const origin = [poseWorld[chainNode][0][3], poseWorld[chainNode][1][3], poseWorld[chainNode][2][3]];
    const ikCut = cut.cutBones.slice(1).map((bn) => NAME_TO_NODE.get(bn)).filter((n) => n !== undefined);
    const ikOrigin = ikCut.length ? [poseWorld[ikCut[0]][0][3], poseWorld[ikCut[0]][1][3], poseWorld[ikCut[0]][2][3]] : null;
    let chainMax = 0, ikMax = 0, chainVerts = 0, ikVerts = 0, seamVerts = 0;
    const collapsible = new Set(cut.collapsible);
    store.tris.forEach((t, ti) => {
      if (triRegion[ti] !== region) return;
      for (const vi of t.v) {
        const v = store.verts[vi]; const p = skinVert(v);
        const domBone = SRC_NODES[SKIN_JOINTS[v.j[0]]].name;   // source weights are stored in descending order
        if (IK_BONES.has(domBone) && ikOrigin) { ikMax = Math.max(ikMax, vlen(vsub(p, ikOrigin))); ikVerts += 1; }
        else if (collapsible.has(domBone)) { chainMax = Math.max(chainMax, vlen(vsub(p, origin))); chainVerts += 1; }
        else seamVerts += 1;                                   // blended boundary vertex that keeps following the body
      }
    });
    proof[region] = {
      cutBones: cut.cutBones, collapseOrigin: origin.map((x) => +x.toFixed(4)),
      chain_max_offset_m: +chainMax.toFixed(4), chain_verts: chainVerts, seam_verts: seamVerts,
      ik_max_offset_m: +ikMax.toFixed(4), ik_verts: ikVerts, ik_speck_center: ikOrigin ? ikOrigin.map((x) => +x.toFixed(3)) : null,
      distance_socket_to_ik_speck_m: ikOrigin ? +vlen(vsub(ikOrigin, origin)).toFixed(3) : 0,
    };
  }

  // ---- static limb meshes: region triangles at rest pose, pivot at the cut socket, + gore cap ----
  const limbs = {};
  for (const region of Object.keys(CUTS)) {
    const mesh = new ColourMesh();
    store.tris.forEach((t, ti) => {
      if (triRegion[ti] !== region) return;
      // rest pose positions are the vertex bind positions
      const vs = t.v.map((vi) => store.verts[vi]);
      mesh.tri(vs[0].p, vs[1].p, vs[2].p, [vs[0].c, vs[1].c, vs[2].c]);
    });
    // limb-side cap at the cut socket, scaled space
    const capMesh = buildCap(region);
    for (const t of capMesh.tris) mesh.tris.push({ v: t.v.map((p) => vmul(p, S)), n: t.n, c: t.c });
    // pivot = cut socket (cut bone origin in rest space)
    const socket = [restWorld[NAME_TO_NODE.get(CUTS[region].cutBones[0])][0][3], restWorld[NAME_TO_NODE.get(CUTS[region].cutBones[0])][1][3], restWorld[NAME_TO_NODE.get(CUTS[region].cutBones[0])][2][3]];
    limbs[region] = { mesh, socket };
  }

  return { triRegion, skinVert, proof, limbs };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// GODOT SCENE + METADATA
// ═════════════════════════════════════════════════════════════════════════════════════════════
function wolfScene(colliders) {
  const shapes = colliders.map((c, i) => `[sub_resource type="BoxShape3D" id="BoxShape3D_${i}"]\nsize = Vector3(${c.size.map((v) => +v.toFixed(3)).join(', ')})\n`).join('\n');
  const cols = colliders.map((c, i) => `[node name="Collider${i}" type="CollisionShape3D" parent="StaticBody3D"]\ntransform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, ${c.center.map((v) => +v.toFixed(3)).join(', ')})\nshape = SubResource("BoxShape3D_${i}")\n`).join('\n');
  return `[gd_scene load_steps=${colliders.length + 3} format=3]

[ext_resource type="PackedScene" path="res://assets/models/pairs/gate/wolf_mutated/wolf_mutated_lod0.glb" id="1_lod0"]
[ext_resource type="PackedScene" path="res://assets/models/pairs/gate/wolf_mutated/wolf_mutated_lod1.glb" id="2_lod1"]

${shapes}
[node name="WolfMutated" type="Node3D"]

[node name="LOD0" parent="." instance=ExtResource("1_lod0")]

[node name="LOD1" parent="." instance=ExtResource("2_lod1")]
visibility_range_begin = 38.0

[node name="StaticBody3D" type="StaticBody3D" parent="."]

${cols}`;
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// MAIN
// ═════════════════════════════════════════════════════════════════════════════════════════════
function main() {
  fs.mkdirSync(OUT_L1, { recursive: true });
  fs.mkdirSync(OUT_GODOT, { recursive: true });

  // ---- assemble the skinned store: body verts + body tris, then attachments and caps ----
  const store = loadBody();
  let attTris = 0;
  const attach = (list, opts = {}) => { for (const [mesh, bone] of list) { attTris += mesh.tris.length; addAttachment(store, mesh, bone, opts); } };
  attach(buildBoneArmor());
  attach(buildHackles());
  attach(buildFangsAndClaws());
  attach(buildScars());
  attach(buildCrystals(), { glow: true });
  // stump caps welded to the parent bone (hidden inside the intact body; exposed when cut bones shrink)
  for (const [region, cap] of Object.entries(CAPS)) {
    const m = buildCap(region);
    attTris += m.tris.length;
    addAttachment(store, m, cap.bone);
  }
  const clips = buildClips();
  const lod0File = path.join(OUT_GODOT, `${ASSET_ID}_lod0.glb`);
  const info = writeSkinnedWolf(lod0File, { verts: store.verts, tris: store.tris, clips, generator: 'aether gate build_wolf_mutated' });
  fs.copyFileSync(lod0File, path.join(OUT_L1, `${ASSET_ID}_lod0.glb`));

  // ---- far LOD: body + emissive crystals (stage signature stays readable at distance), packed by gltfpack ----
  let trisLod1 = null;
  const lod1File = path.join(OUT_GODOT, `${ASSET_ID}_lod1.glb`);
  if (!NO_LOD) {
    const lodStore = { verts: store.verts, tris: store.tris.filter((t) => !t.bone || t.glow) };
    const rawLod = path.join(OUT_L1, `${ASSET_ID}_lod1_raw.glb`);
    writeSkinnedWolf(rawLod, { verts: lodStore.verts, tris: lodStore.tris, clips, generator: 'aether gate build_wolf_mutated LOD1' });
    gltfpack(rawLod, lod1File, 0.72);
    fs.copyFileSync(lod1File, path.join(OUT_L1, `${ASSET_ID}_lod1.glb`));
    const j1 = readGlb(lod1File).json;
    trisLod1 = j1.meshes.reduce((s, m) => s + m.primitives.reduce((q, p) => q + j1.accessors[p.indices].count / 3, 0), 0);
  }

  // ---- dismemberment proof + static limbs ----
  const dm = buildDismemberment(store, clips);
  // limbs.glb: 6 static limb nodes, each pivot at its cut socket, all at origin
  const limbParts = Object.keys(CUTS).map((region) => {
    const { mesh, socket } = dm.limbs[region];
    const local = new ColourMesh();
    for (const t of mesh.tris) local.tris.push({ v: t.v.map((p) => vsub(p, socket)), n: t.n, c: t.c });
    return { name: `limb_${region}`, mesh: local };
  });
  writeColourGlb(path.join(OUT_GODOT, `${ASSET_ID}_limbs.glb`), 'wolf_mutated_limbs', limbParts, { roughness: 0.78, generator: 'aether gate build_wolf_mutated limbs' });
  fs.copyFileSync(path.join(OUT_GODOT, `${ASSET_ID}_limbs.glb`), path.join(OUT_L1, `${ASSET_ID}_limbs.glb`));

  // dismembered proof GLB: body with cut bones collapsed to 2% (LBS evaluated) + the 6 static limbs laid out on the ground
  const proofBody = new ColourMesh();
  store.tris.forEach((t, ti) => {
    if (dm.triRegion[ti] !== 'body') return;
    const vs = t.v.map((vi) => store.verts[vi]);
    const p0 = dm.skinVert(vs[0]), p1 = dm.skinVert(vs[1]), p2 = dm.skinVert(vs[2]);
    proofBody.tri(p0, p1, p2, [vs[0].c, vs[1].c, vs[2].c]);
  });
  const proofParts = [{ name: 'wolf_body_dismembered', mesh: proofBody }];
  for (const region of Object.keys(CUTS)) {
    const { mesh, socket } = dm.limbs[region];
    const lay = PROOF_LAYOUT[region];
    const B = eulerBasis(lay.rot);
    const rotated = (t, lift) => t.v.map((p) => {
      const l = vsub(p, socket);
      return [lay.at[0] + B[0][0] * l[0] + B[1][0] * l[1] + B[2][0] * l[2], lift + B[0][1] * l[0] + B[1][1] * l[1] + B[2][1] * l[2], lay.at[2] + B[0][2] * l[0] + B[1][2] * l[1] + B[2][2] * l[2]];
    });
    // drop each limb onto the ground: lift = 0.02 - lowest rotated vertex
    let minY = Infinity;
    for (const t of mesh.tris) for (const p of rotated(t, 0)) minY = Math.min(minY, p[1]);
    const lift = 0.02 - minY;
    const local = new ColourMesh();
    for (const t of mesh.tris) { const pts = rotated(t, lift); local.tri(pts[0], pts[1], pts[2], t.c); }
    proofParts.push({ name: `limb_${region}`, mesh: local });
  }
  writeColourGlb(path.join(OUT_GODOT, `${ASSET_ID}_dismembered.glb`), 'wolf_mutated_dismembered_proof', proofParts, { roughness: 0.78, generator: 'aether gate build_wolf_mutated dismembered proof' });
  fs.copyFileSync(path.join(OUT_GODOT, `${ASSET_ID}_dismembered.glb`), path.join(OUT_L1, `${ASSET_ID}_dismembered.glb`));

  // ---- metadata ----
  const colliders = [
    { center: [0, 0.72, 0.0], size: [0.62, 0.72, 1.5] },     // chest + barrel
    { center: [0, 0.78, -0.62], size: [0.58, 0.62, 0.75] },  // hindquarters
    { center: [0, 1.24, 0.98], size: [0.42, 0.46, 0.62] },   // neck + head
    { center: [0.2, 0.3, 0.62], size: [0.2, 0.62, 0.3] },    // front-left leg
    { center: [-0.2, 0.3, 0.62], size: [0.2, 0.62, 0.3] },   // front-right leg
    { center: [0.22, 0.3, -0.62], size: [0.2, 0.62, 0.34] }, // back-left leg
    { center: [-0.22, 0.3, -0.62], size: [0.2, 0.62, 0.34] },// back-right leg
  ];
  const totalTris = info.bodyTris + info.glowTris;
  const clipMeta = {
    idle: { source: 'Idle', kind: 'reused', loop: true },
    stalk: { source: 'Walk', kind: 'derived (Walk + lowered head/neck, crouch, low tail)', loop: true },
    run: { source: 'Gallop', kind: 'reused', loop: true },
    howl: { source: 'Idle base', kind: 'authored (chest/neck/head skyward curve, tremor hold, settle)', loop: false },
    charge: { source: 'Gallop', kind: 'derived (Gallop + head low/forward, tail streaming)', loop: true },
    pounce: { source: 'Gallop_Jump', kind: 'reused', loop: false },
    hit: { source: 'Idle_HitReact1', kind: 'reused', loop: false },
    knockdown: { source: 'Death', kind: 'authored from Death (speed x1.45, downed-alive head lift)', loop: false },
    death: { source: 'Death', kind: 'reused', loop: false },
  };
  for (const clip of clips) { clipMeta[clip.name].duration = +clip.dur.toFixed(3); clipMeta[clip.name].keys = Math.round(clip.dur * FPS) + 1; }
  const dismember = {
    shrink_scale: CUT_SCALE,
    method: 'Scale each limb cut bone (and the IK bones weighted to that limb) to shrink_scale on Skeleton3D; the limb collapses to the cut-bone origin behind a stump cap welded to the parent bone. Spawn the matching static limb from wolf_mutated_limbs.glb at the socket and give it a physics impulse.',
    note_godot: 'The glTF clips contain scale tracks (value 1) for every joint, so an active AnimationPlayer would overwrite a pose scale set once; set the cut bone scales after animation or disable the scale tracks / remove the limbs via a separate mesh instance if your animation layer cannot be overridden.',
    limbs: {},
    proof_glb: `res://assets/models/pairs/gate/wolf_mutated/${ASSET_ID}_dismembered.glb`,
    limbs_glb: `res://assets/models/pairs/gate/wolf_mutated/${ASSET_ID}_limbs.glb`,
  };
  for (const [region, cut] of Object.entries(CUTS)) {
    const p = dm.proof[region];
    dismember.limbs[region] = {
      cut_bones: cut.cutBones, parent_bone: cut.parentBone, cap_bone: CAPS[region].bone,
      socket_local: dm.limbs[region].socket.map((x) => +x.toFixed(3)),
      triangles: dm.limbs[region].mesh.tris.length,
      chain_max_collapsed_offset_m: p.chain_max_offset_m,
      ik_paw_max_collapsed_offset_m: p.ik_max_offset_m,
      ik_paw_speck_center: p.ik_speck_center,
      distance_socket_to_ik_speck_m: p.distance_socket_to_ik_speck_m,
      collapsed_verts: p.chain_verts + p.ik_verts, seam_verts: p.seam_verts,
      cap_radius_m: CAPS[region].radius.map((x) => +(x * S).toFixed(3)),
    };
  }
  const meta = {
    asset_id: ASSET_ID, name: 'Mutated wolf (stage 1)', kind: 'creature', stage: 1,
    source: 'ultimate animal pack/Wolf.gltf (Quaternius, CC0) — original 51-joint skeleton, skin weights and pack clips kept; no retarget, no remesh, no subdivision',
    scale_applied: S,
    units: 'metres, +Y up, forward = +Z',
    pivot: 'ground between the paws, footprint centre',
    footprint: { width: +(info.mx[0] - info.mn[0]).toFixed(2), depth: +(info.mx[2] - info.mn[2]).toFixed(2), height: +(info.mx[1] - info.mn[1]).toFixed(2), body_width: 0.66, note: 'body 0.66 m wide; shoulder crystals widen the bind-pose box; ear tips 1.66 m; nose-to-tail 3.44 m' },
    bounds_min: info.mn.map((v) => +v.toFixed(3)), bounds_max: info.mx.map((v) => +v.toFixed(3)),
    region_tag: 'temperate_village',
    material: { path: 'custom vertex-colour GLB (profile vcol) + one emissive accent material', materials: 2, note: 'primitives: wolf_vcol (body, fur, bone plates, caps) and wolf_glow (crystals + eyes, emissiveFactor [0.28,0.24,0.7])' },
    scene: `res://assets/models/pairs/gate/wolf_mutated/${ASSET_ID}.tscn`,
    glb_lod0: `res://assets/models/pairs/gate/wolf_mutated/${ASSET_ID}_lod0.glb`,
    glb_lod1: `res://assets/models/pairs/gate/wolf_mutated/${ASSET_ID}_lod1.glb`,
    lod1_begin_distance_m: 38.0,
    triangles_lod0: totalTris, triangles_body: info.bodyTris, triangles_glow: info.glowTris, triangles_attachments: attTris, triangles_lod1: trisLod1,
    bones: SKIN_JOINTS.length,
    colliders: colliders.map((c) => ({ type: 'box', center: c.center, size: c.size })),
    clips: clipMeta,
    dismemberment: dismember,
  };
  const metaText = JSON.stringify(meta, null, 2) + '\n';
  fs.writeFileSync(path.join(OUT_GODOT, `${ASSET_ID}.json`), metaText);
  fs.writeFileSync(path.join(OUT_L1, `${ASSET_ID}.json`), metaText);
  fs.writeFileSync(path.join(OUT_GODOT, `${ASSET_ID}.tscn`), wolfScene(colliders));
  fs.copyFileSync(path.join(OUT_GODOT, `${ASSET_ID}.tscn`), path.join(OUT_L1, `${ASSET_ID}.tscn`));

  console.log('wolf_mutated built:');
  console.log(`  triangles lod0 ${totalTris} (body ${info.bodyTris} / glow ${info.glowTris}; attachments+caps ${attTris})  lod1 ${trisLod1 ?? '-'}  budget 15000`);
  console.log(`  clips: ${clips.map((c) => `${c.name}@${c.dur.toFixed(2)}`).join(', ')}`);
  for (const [region, p] of Object.entries(dm.proof)) console.log(`  cut ${region.padEnd(12)} bones ${CUTS[region].cutBones.join('+')} -> chain collapse ${p.chain_max_offset_m.toFixed(3)} m, IK speck ${p.ik_max_offset_m.toFixed(3)} m @ ${(p.distance_socket_to_ik_speck_m).toFixed(2)} m from socket, limb tris ${dm.limbs[region].mesh.tris.length}`);
}

main();
