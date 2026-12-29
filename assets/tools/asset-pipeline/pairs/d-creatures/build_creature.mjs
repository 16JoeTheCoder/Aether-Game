#!/usr/bin/env node
// build_creature.mjs — Wave-1 worker D (Creatures): mutated BULL / STAG / FOX / HUSKY, 3 stages each.
// Built on the pack's own Ultimate Animal Pack glTF (own skeleton, own skin weights, own clips kept —
// no retarget, no remesh, no subdivision). One generic, data-driven pipeline (adapted from the gate
// wolf builder): body -> vertex colours, bone-welded mutation pieces, 9 gameplay clips, region split +
// stump caps + dismemberment proof + static limbs, far LOD, Godot scene, JSON metadata.
//
//   node assets/tools/asset-pipeline/pairs/d-creatures/build_creature.mjs --species bull|stag|fox|husky|all [--stage 1|2|3|all] [--no-lod]
//
// STAGE SCHEME (escalating mutation):
//   s1 "touched"   3 dorsal scutes, 1 small crystal cluster (3 shards), 1 tail scute, 1 scar, small eyes glow
//   s2 "marked"    5 scutes, shoulder crystal cluster (5) + rump cluster (2), head crown (1), 2 rib plates,
//                  2 tail scutes, foreleg spurs, claws/fangs for canines, 2 scars, brighter glow
//   s3 "ascendant" 7 larger scutes, shoulder cluster (7, longer) + rump (3) + head crown (3),
//                  2 rib plates per side, 3 tail scutes, foreleg + hock spurs, bigger claws/fangs, 3 scars, strongest glow
//
// WHERE TO EDIT (Qwen: looks live here): SPECIES (fur/crystal palettes, emissive, howl/prowl factors), bodyColour(),
// buildGrowth() (all mutation shapes + anchors), CAPS_RATIO + cap colours in addCapMesh(), buildClips() deltas.
// DO NOT EDIT: REGIONS/CUTS derivation, scale targets, LBS proof, GLB writers, colliders, scene/metadata writers.
import fs from 'node:fs';
import path from 'node:path';
import {
  HERE as GATE_HERE, WORKTREE, writeColourGlb, gltfpack, ColourMesh, addBox, addBeam, addBlob, addSpike, addCrystal,
  hex, mixc, scalec, clampc, hash3, vadd, vsub, vmul, vlen, vnorm, vcross, vdot, eulerBasis, writeGlb, readGlb, DEG,
} from '../../gate/lib_gate.mjs';

const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const ASSETS = path.resolve(HERE, '..', '..', '..', '..');                 // .../assets
const SRC_DIR = path.join(ASSETS, 'fresh untouched assets', 'ultimate animal pack');
const L1_ROOT = path.join(ASSETS, 'models', 'pairs', 'd-creatures');
const GODOT_ROOT = path.join(WORKTREE, 'aether', 'assets', 'models', 'pairs', 'd-creatures');
const FPS = 30;
const ARGS = process.argv.slice(2);
const argVal = (flag, def) => { const i = ARGS.indexOf(flag); return i >= 0 ? ARGS[i + 1] : def; };
const NO_LOD = ARGS.includes('--no-lod');

// ═════════════════════════════════════════════════════════════════════════════════════════════
// SPECIES CONFIG (palettes are sRGB hex -> linear; crystal = [dark, mid, light, tip])
// ═════════════════════════════════════════════════════════════════════════════════════════════
const SPECIES = {
  bull: {
    src: 'Bull.gltf', label: 'Mutated bull', targetH: 1.85, region: 'temperate_village',
    matClass: { Main: 'main', Main_Light: 'light', Hooves: 'hoof', Muzzle: 'dark', Eye_Black: 'eye', Eye_White: 'eyeWhite', Horns: 'horn' },
    fur: { dark: '#2b1d16', mid: '#4f3626', light: '#8a6749', pale: '#b89b7c', paw: '#1c1614', tailTip: '#221712', accent: '#6b2c1c' },
    bone: { base: '#463c34', mid: '#6e604d', edge: '#b5a386', tip: '#ddcfb2' },
    crystal: ['#3a1408', '#7a2c0c', '#a84410', '#c85a18'], emissive: [0.4, 0.06, 0.02], glowCol: '#ffb25a', eyeCol: '#d9862e',
    hornTint: hex('#d8c9a6'),
    bellyTop: 0.36, bellyBand: 0.52, bellyPale: 0.28, facets: true,
    hackles: false, claws: false, fangs: false, hooves: true,
    heavy: 0.75, howl: 0.74, prowl: 0.72, chargeFrom: 'Attack_Headbutt', chargeKind: 'reused Attack_Headbutt (head-down rush)',
  },
  stag: {
    src: 'Stag.gltf', label: 'Mutated stag', targetH: 2.25, region: 'temperate_village',
    matClass: { Material: 'main', 'Material.003': 'light', 'Material.001': 'dark', 'Material.010': 'hoof', 'Material.011': 'eye' },
    fur: { dark: '#2f2219', mid: '#573e2c', light: '#8f7152', pale: '#c4ad8b', paw: '#1d1714', tailTip: '#d8cdbd', accent: '#6e4a2a' },
    bone: { base: '#463d33', mid: '#6f6250', edge: '#b7a78a', tip: '#e0d3b6' },
    crystal: ['#05241f', '#0a6554', '#10937b', '#1bb898'], emissive: [0.05, 0.30, 0.24], glowCol: '#8ff5dc',
    hackles: false, claws: false, fangs: false, hooves: true,
    heavy: 0.82, howl: 0.86, prowl: 0.8, chargeFrom: 'Attack_Headbutt', chargeKind: 'reused Attack_Headbutt (antler charge)',
  },
  fox: {
    src: 'Fox.gltf', label: 'Mutated fox', targetH: 1.05, region: 'temperate_village',
    matClass: { Main: 'main', Main_Light: 'light', Black: 'dark', Grey: 'grey', Eyes: 'eye' },
    fur: { dark: '#3a1f14', mid: '#9c461b', light: '#db883c', pale: '#efdcc0', paw: '#261812', tailTip: '#efe4d2', accent: '#c85a1e' },
    bone: { base: '#4a4038', mid: '#6f6250', edge: '#b3a386', tip: '#dccfb4' },
    crystal: ['#1a143d', '#241a6e', '#30208a', '#3e2aa8'], emissive: [0.085, 0.05, 0.30], glowCol: '#9ff2ff',
    hackles: true, claws: true, fangs: true, hooves: false,
    heavy: 1.12, howl: 1.12, prowl: 1.1, chargeFrom: null, chargeKind: 'derived Gallop (head low/forward, tail streaming)',
  },
  husky: {
    src: 'Husky.gltf', label: 'Mutated husky', targetH: 1.45, region: 'temperate_village',
    matClass: { Material: 'main', 'Material.001': 'light', 'Material.006': 'dark', 'Material.002': 'eye', 'Material.003': 'eyeWhite' },
    fur: { dark: '#262b31', mid: '#565e67', light: '#b4bcc3', pale: '#e4e5e4', paw: '#1e2227', tailTip: '#eceff0', accent: '#3a424c' },
    bone: { base: '#4a4440', mid: '#71675c', edge: '#b9ad96', tip: '#e2d8c2' },
    crystal: ['#0f3348', '#16608a', '#1c78a2', '#2a90c0'], emissive: [0.04, 0.18, 0.42], glowCol: '#aef0ff',
    hackles: true, claws: true, fangs: true, hooves: false,
    heavy: 1.04, howl: 1.08, prowl: 1.05, chargeFrom: null, chargeKind: 'derived Gallop (head low/forward, tail streaming)',
  },
};
const STAGE_GROW = { 1: 0.72, 2: 1.0, 3: 1.32 };   // overall mutation scale

// ═════════════════════════════════════════════════════════════════════════════════════════════
// MATH HELPERS
// ═════════════════════════════════════════════════════════════════════════════════════════════
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qconj = (q) => [-q[0], -q[1], -q[2], q[3]];
const qnorm = (q) => { const l = Math.hypot(...q) || 1; return q.map((v) => v / l); };
const qaxis = (ax, deg) => { const h = (deg * DEG) / 2, s = Math.sin(h), l = Math.hypot(...ax) || 1; return [(ax[0] / l) * s, (ax[1] / l) * s, (ax[2] / l) * s, Math.cos(h)]; };
const qslerp = (a, b, t) => {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; let bb = b;
  if (d < 0) { bb = b.map((v) => -v); d = -d; }
  if (d > 0.9995) return qnorm(a.map((v, i) => v + (bb[i] - v) * t));
  const th = Math.acos(Math.min(1, d)), s = Math.sin(th), wa = Math.sin((1 - t) * th) / s, wb = Math.sin(t * th) / s;
  return a.map((v, i) => v * wa + bb[i] * wb);
};
const pitch = (deg) => [[1, 0, 0], -deg];
const roll = (deg) => [[0, 0, 1], deg];
const yaw = (deg) => [[0, 1, 0], deg];
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function trsMatrix(t, q, s) {
  const [x, y, z, w] = q; const xx = x * x, yy = y * y, zz = z * z, xy = x * y, xz = x * z, yz = y * z, wx = w * x, wy = w * y, wz = w * z;
  return [
    [(1 - 2 * (yy + zz)) * s[0], (2 * (xy - wz)) * s[1], (2 * (xz + wy)) * s[2], t[0]],
    [(2 * (xy + wz)) * s[0], (1 - 2 * (xx + zz)) * s[1], (2 * (yz - wx)) * s[2], t[1]],
    [(2 * (xz - wy)) * s[0], (2 * (yz + wx)) * s[1], (1 - 2 * (xx + yy)) * s[2], t[2]],
    [0, 0, 0, 1],
  ];
}
const matMul = (A, B) => A.map((row) => [0, 1, 2, 3].map((j) => row[0] * B[0][j] + row[1] * B[1][j] + row[2] * B[2][j] + row[3] * B[3][j]));
const matVec = (M, p) => [M[0][0] * p[0] + M[0][1] * p[1] + M[0][2] * p[2] + M[0][3], M[1][0] * p[0] + M[1][1] * p[1] + M[1][2] * p[2] + M[1][3], M[2][0] * p[0] + M[2][1] * p[1] + M[2][2] * p[2] + M[2][3]];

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
    const comps = { SCALAR: 1, VEC3: 3, VEC4: 4, MAT4: 16 }[type];
    this.json.accessors.push({ bufferView: this.json.bufferViews.length - 1, componentType, count: data.length / comps, type, ...extra });
    return this.json.accessors.length - 1;
  }
  write(file) { writeGlb(file, this.json, Buffer.concat(this.chunks)); }
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// ONE ASSET = species + stage
// ═════════════════════════════════════════════════════════════════════════════════════════════
function buildAsset(cfg, speciesKey, stage) {
  const assetId = `${speciesKey}_mutated_s${stage}`;
  const g = JSON.parse(fs.readFileSync(path.join(SRC_DIR, cfg.src), 'utf8'));
  const gbin = Buffer.from(g.buffers[0].uri.split(',')[1], 'base64');
  const TYPE_N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
  const acc = (index) => {
    const a = g.accessors[index], view = g.bufferViews[a.bufferView], n = TYPE_N[a.type];
    const size = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }[a.componentType];
    const stride = view.byteStride || n * size, base = (view.byteOffset || 0) + (a.byteOffset || 0);
    const rd = { 5120: (o) => gbin.readInt8(o), 5121: (o) => gbin.readUInt8(o), 5122: (o) => gbin.readInt16LE(o), 5123: (o) => gbin.readUInt16LE(o), 5125: (o) => gbin.readUInt32LE(o), 5126: (o) => gbin.readFloatLE(o) }[a.componentType];
    const out = new Array(a.count);
    for (let i = 0; i < a.count; i += 1) { const row = new Array(n); for (let c = 0; c < n; c += 1) row[c] = rd(base + i * stride + c * size); out[i] = row; }
    return out;
  };
  const NODES = g.nodes;
  const SKIN_JOINTS = g.skins[0].joints.slice();
  const JOINT_INDEX = new Map(SKIN_JOINTS.map((node, i) => [NODES[node].name, i]));
  const NAME_TO_NODE = new Map(NODES.map((n, i) => [n.name, i]));
  const PARENT = {}; NODES.forEach((n, i) => (n.children || []).forEach((c) => { PARENT[c] = i; }));
  const SCENE_NODES = g.scenes[0].nodes.slice();
  // source bbox -> scale
  const srcMin = [Infinity, Infinity, Infinity], srcMax = [-Infinity, -Infinity, -Infinity];
  for (const m of g.meshes) for (const p of m.primitives) { const a = g.accessors[p.attributes.POSITION]; for (let k = 0; k < 3; k += 1) { srcMin[k] = Math.min(srcMin[k], a.min[k]); srcMax[k] = Math.max(srcMax[k], a.max[k]); } }
  const Hs = srcMax[1] - srcMin[1];
  const S = cfg.targetH / Hs;
  const U = Hs / 2.68;                 // size unit: 1.0 = wolf source height (mutation sizes scale with body)
  const US = U * S;                    // size unit in scaled metres
  const REST = NODES.map((n) => ({ t: (n.translation || [0, 0, 0]).map((v) => v * S), q: n.rotation || [0, 0, 0, 1], s: n.scale || [1, 1, 1] }));
  const worldRestMatrices = (override = {}) => {
    const out = new Array(NODES.length).fill(null);
    const visit = (i) => { if (out[i]) return out[i]; const r = REST[i]; const local = trsMatrix(r.t, r.q, override[i] || r.s); out[i] = PARENT[i] === undefined ? local : matMul(visit(PARENT[i]), local); return out[i]; };
    for (let i = 0; i < NODES.length; i += 1) visit(i);
    return out;
  };
  const worldRestQ = (() => { const cache = new Array(NODES.length).fill(null); const visit = (i) => { if (cache[i]) return cache[i]; const q = REST[i].q; cache[i] = PARENT[i] === undefined ? q : qmul(visit(PARENT[i]), q); return cache[i]; }; for (let i = 0; i < NODES.length; i += 1) visit(i); return cache; })();
  const restWorld = worldRestMatrices();
  const jointPos = (name) => { const M = restWorld[NAME_TO_NODE.get(name)]; return [M[0][3], M[1][3], M[2][3]]; };

  // ── regions + cut table (same rig family as the gate wolf) ──────────────────────────────
  const jointNames = SKIN_JOINTS.map((n) => NODES[n].name);
  const tailBones = jointNames.filter((n) => /^Tail\d+$/.test(n)).sort((a, b) => +a.slice(4) - +b.slice(4));
  const REGIONS = {
    head: ['Neck3', 'Head', ...jointNames.filter((n) => /^Ear\d+\.[LR]$/.test(n))],
    tail: tailBones,
    leg_front_l: ['FrontShoulder.L', 'FrontUpperLeg.L', 'FrontLowerLeg.L', 'IKFrontLeg.L', 'FF.L'],
    leg_front_r: ['FrontShoulder.R', 'FrontUpperLeg.R', 'FrontLowerLeg.R', 'IKFrontLeg.R', 'FF.R'],
    leg_back_l: ['BackShoulder.L', 'BackLeg.L', 'BackUpperLeg.L', 'BackLowerLeg.L', 'IKBackLeg.L', 'FFB.L'],
    leg_back_r: ['BackShoulder.R', 'BackLeg.R', 'BackUpperLeg.R', 'BackLowerLeg.R', 'IKBackLeg.R', 'FFB.R'],
    body: ['Body', 'Back', 'Torso', 'Torso2', 'Torso3', 'Neck1', 'Neck2', 'PoleTargetBack.L', 'PoleTarget.L', 'PoleTargetBack.R', 'PoleTarget.R'],
  };
  const REGION_OF_BONE = {};
  for (const [region, bones] of Object.entries(REGIONS)) for (const b of bones) REGION_OF_BONE[b] = region;
  const CUT_SCALE = 0.02;
  const CUTS = {
    head: { cutBones: ['Neck3'], parentBone: 'Neck2', collapsible: REGIONS.head },
    tail: { cutBones: ['Tail1'], parentBone: 'Back', collapsible: REGIONS.tail },
    leg_front_l: { cutBones: ['FrontShoulder.L', 'IKFrontLeg.L'], parentBone: 'Torso2', collapsible: REGIONS.leg_front_l },
    leg_front_r: { cutBones: ['FrontShoulder.R', 'IKFrontLeg.R'], parentBone: 'Torso2', collapsible: REGIONS.leg_front_r },
    leg_back_l: { cutBones: ['BackShoulder.L', 'IKBackLeg.L'], parentBone: 'Back', collapsible: REGIONS.leg_back_l },
    leg_back_r: { cutBones: ['BackShoulder.R', 'IKBackLeg.R'], parentBone: 'Back', collapsible: REGIONS.leg_back_r },
  };
  const IK_BONES = new Set(['IKFrontLeg.L', 'FF.L', 'IKFrontLeg.R', 'FF.R', 'IKBackLeg.L', 'FFB.L', 'IKBackLeg.R', 'FFB.R']);
  // convert helper: pre-scale coords -> scaled
  const sc = (p) => vmul(p, S);

  // ── palettes ─────────────────────────────────────────────────────────────────────────────
  const W = {
    furDark: hex(cfg.fur.dark), furMid: hex(cfg.fur.mid), furLight: hex(cfg.fur.light), furPale: hex(cfg.fur.pale), paw: hex(cfg.fur.paw), tailTip: hex(cfg.fur.tailTip), accent: hex(cfg.fur.accent),
    nose: hex('#1b1717'), eyeGlow: hex(cfg.eyeCol || cfg.glowCol), eyeWhite: hex('#e9e4d6'),
    boneBase: hex(cfg.bone.base), boneMid: hex(cfg.bone.mid), boneEdge: hex(cfg.bone.edge), boneTip: hex(cfg.bone.tip),
    ivory: hex('#c9bea3'), ivoryTip: hex('#efe7d2'), claw: hex('#2b2725'), clawTip: hex('#6f665c'),
    hackle: mixc(hex(cfg.fur.dark), hex('#141211'), 0.4), hackleTip: mixc(hex(cfg.fur.mid), hex('#9a9288'), 0.3),
    scar: hex('#c8aa9f'), scarEdge: hex('#8a6c64'),
    gore: hex('#8a2228'), goreDark: hex('#4a1114'), goreRim: hex('#a8423a'),
    horn: cfg.hornTint || hex(cfg.bone.edge),
  };
  const CRYSTAL = cfg.crystal.map((h) => hex(h));

  // ── body colour painting ────────────────────────────────────────────────────────────────
  const bodyColour = (matName, p) => {
    const cls = cfg.matClass[matName] || 'main';
    const h = hash3(p[0] * 9.1, p[1] * 9.7, p[2] * 9.3) - 0.5;
    const top = clampc([(p[1] - srcMin[1] - 0.44 * Hs) / (0.40 * Hs)])[0];     // 0 belly .. 1 spine
    const low = 1 - clampc([(p[1] - srcMin[1] - 0.06 * Hs) / (0.22 * Hs)])[0];
    let col;
    if (cls === 'eye') return W.eyeGlow;
    if (cls === 'eyeWhite') return scalec(W.eyeWhite, 1 + h * 0.1);
    if (cls === 'horn') col = mixc(W.horn, W.boneEdge, clampc([top * 0.4])[0]);
    else if (cls === 'hoof') col = mixc(W.paw, W.boneBase, 0.25);
    else if (cls === 'dark') col = mixc(W.paw, W.nose, 0.5);
    else if (cls === 'light') { col = mixc(W.furLight, W.furPale, clampc([(1 - top) * 1.1 + h * 0.7])[0]); col = mixc(col, W.furMid, low * 0.5); col = mixc(col, W.furMid, clampc([(top - 0.7) / 0.3])[0] * 0.6); }
    else if (cls === 'grey') { col = mixc(W.furMid, W.accent, clampc([top + 0.2 + h * 0.4])[0]); col = mixc(col, W.paw, low * 0.75); }
    else {
      col = mixc(W.furMid, W.furDark, clampc([top * 1.3 + 0.08])[0]);
      col = mixc(col, W.accent, clampc([0.25 + h * 0.9])[0] * 0.45 * (1 - top * 0.5));
      // belly/flank light band + darker dorsal saddle so the coat reads in >=3 tones
      const bTop = cfg.bellyTop ?? 0.3, bBand = cfg.bellyBand ?? 0.4, bPale = cfg.bellyPale ?? 0;
      if (top < bTop) col = mixc(col, W.furLight, ((bTop - top) / bTop) * bBand);
      if (bPale > 0 && top < bTop * 0.42) col = mixc(col, W.furPale, ((bTop * 0.42 - top) / (bTop * 0.42)) * bPale);
      if (top > 0.85) col = mixc(col, scalec(W.furDark, 0.8), ((top - 0.85) / 0.15) * 0.5);
      if (cls === 'main' && cfg.fur.maskHead && p[2] > srcMax[2] * 0.62 && p[1] > srcMin[1] + 0.68 * Hs) col = mixc(col, W.furDark, 0.35);
      col = mixc(col, W.paw, low * 0.8);
    }
    if (p[2] < srcMin[2] + 0.18 * (srcMax[2] - srcMin[2])) col = mixc(col, W.tailTip, 0.65 * (1 - (p[2] - srcMin[2]) / (0.18 * (srcMax[2] - srcMin[2]))));
    return clampc(scalec(col, 1 + h * 0.16));
  };

  // ── load body (pack skin untouched) ─────────────────────────────────────────────────────
  const store = { verts: [], tris: [] };
  for (const prim of g.meshes[0].primitives) {
    const pos = acc(prim.attributes.POSITION), nor = acc(prim.attributes.NORMAL), jj = acc(prim.attributes.JOINTS_0), ww = acc(prim.attributes.WEIGHTS_0);
    const idx = acc(prim.indices).map((r) => r[0]);
    const mat = g.materials[prim.material].name;
    const cls = cfg.matClass[mat] || 'main';
    const base = store.verts.length;
    for (let i = 0; i < pos.length; i += 1) {
      const p = pos[i];
      let b = 0; for (let c = 1; c < 4; c += 1) if (ww[i][c] > ww[i][b]) b = c;
      const bn = NODES[SKIN_JOINTS[jj[i][b]]].name;
      store.verts.push({ p: p.map((v) => v * S), n: vnorm(nor[i]), c: bodyColour(mat, p), j: jj[i].slice(), w: ww[i].slice(), region: REGION_OF_BONE[bn] || 'body', glow: cls === 'eye', attachment: false, pre: p });
    }
    for (let i = 0; i < idx.length; i += 3) store.tris.push({ v: [base + idx[i], base + idx[i + 1], base + idx[i + 2]], glow: cls === 'eye' });
  }
  const bodyTriCount = store.tris.length;
  // ── CUT FACE CROSS-SECTIONS: measured from the existing region seam (shape only) ──────────
  // The region split itself is untouched; we only read the closed loop of vertices where the
  // body-side and limb-side triangles meet so each cut face is a membrane conformal to that
  // loop (fur/skin rim -> torn gore -> clotted dark centre) instead of a generic ovoid blob.
  const bodyTriRegions = store.tris.slice(0, bodyTriCount).map((t) => {
    const c = {}; for (const vi of t.v) { const r = store.verts[vi].region; c[r] = (c[r] || 0) + 1; }
    let best = 'body', n = 0; for (const [r, k] of Object.entries(c)) if (k > n) { best = r; n = k; }
    return best;
  });
  const seamLoopOf = (region) => {
    const pkey = (vi) => { const q = store.verts[vi].pre; return `${Math.round(q[0] * 1e3)},${Math.round(q[1] * 1e3)},${Math.round(q[2] * 1e3)}`; };
    const edges = new Map(); const byKey = new Map();
    for (let ti = 0; ti < bodyTriCount; ti += 1) {
      const v = store.tris[ti].v, tr = bodyTriRegions[ti];
      for (let k = 0; k < 3; k += 1) {
        const ia = v[k], ib = v[(k + 1) % 3];
        const ka = pkey(ia), kb = pkey(ib);
        if (!byKey.has(ka)) byKey.set(ka, store.verts[ia]);
        if (!byKey.has(kb)) byKey.set(kb, store.verts[ib]);
        const key = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
        const e = edges.get(key); if (e) e.regions.add(tr); else edges.set(key, { ka, kb, regions: new Set([tr]) });
      }
    }
    const adj = new Map();
    for (const e of edges.values()) {
      if (!(e.regions.size === 2 && e.regions.has(region))) continue;
      if (!adj.has(e.ka)) adj.set(e.ka, []); if (!adj.has(e.kb)) adj.set(e.kb, []);
      adj.get(e.ka).push(e.kb); adj.get(e.kb).push(e.ka);
    }
    if (!adj.size) return [];
    // walk the closed loop
    const start = adj.keys().next().value; const order = [start]; const seen = new Set([start]);
    let prev = null, cur = start;
    for (let guard = 0; guard < adj.size + 4; guard += 1) {
      const nexts = (adj.get(cur) || []).filter((k) => k !== prev && (!seen.has(k) || (k === start && order.length > 2)));
      if (!nexts.length) break;
      const nx = nexts.find((k) => !seen.has(k)) ?? nexts[0];
      if (nx === start) break;
      order.push(nx); seen.add(nx); prev = cur; cur = nx;
    }
    return order.map((k) => byKey.get(k));
  };
  const NEXT_JOINT = { head: 'Head', tail: 'Tail2', leg_front_l: 'FrontUpperLeg.L', leg_front_r: 'FrontUpperLeg.R', leg_back_l: 'BackLeg.L', leg_back_r: 'BackLeg.R' };
  const CAPS = {};
  for (const region of Object.keys(CUTS)) {
    const cut = CUTS[region];
    const sv = seamLoopOf(region);
    const pts = sv.map((v) => v.pre);
    const c0 = pts.reduce((acc, q) => vadd(acc, q), [0, 0, 0]).map((x) => x / pts.length);
    const sock = vmul(jointPos(cut.cutBones[0]), 1 / S);
    const nj = NEXT_JOINT[region];
    let axis = JOINT_INDEX.has(nj) ? vsub(vmul(jointPos(nj), 1 / S), sock) : (region === 'head' ? [0, 0, 1] : region === 'tail' ? [0, 0, -1] : [0, -1, 0]);
    if (vlen(axis) < 1e-5) axis = [0, 0, 1];
    const nrm = vnorm(axis);
    const ref = Math.abs(nrm[1]) < 0.85 ? [0, 1, 0] : [1, 0, 0];
    const u0 = vnorm(vcross(ref, nrm)); const v0 = vcross(nrm, u0);
    const proj = pts.map((q) => { const d = vsub(q, c0); return [vdot(d, u0), vdot(d, v0)]; });
    let saa = 0, sbb = 0, sab = 0; for (const [a, b] of proj) { saa += a * a; sbb += b * b; sab += a * b; }
    const phi = 0.5 * Math.atan2(2 * sab, saa - sbb);
    const e1 = vnorm(vadd(vmul(u0, Math.cos(phi)), vmul(v0, Math.sin(phi))));
    const e2 = vnorm(vadd(vmul(u0, -Math.sin(phi)), vmul(v0, Math.cos(phi))));
    let r1 = 0, r2 = 0; for (const q of pts) { const d = vsub(q, c0); r1 = Math.max(r1, Math.abs(vdot(d, e1))); r2 = Math.max(r2, Math.abs(vdot(d, e2))); }
    const rimCol = sv.reduce((acc, v) => vadd(acc, v.c), [0, 0, 0]).map((x) => x / sv.length);
    const q2 = pts.map((q) => { const d = vsub(q, c0); return [vdot(d, e1), vdot(d, e2)]; });
    const lc = q2.reduce((acc, q) => [acc[0] + q[0] / q2.length, acc[1] + q[1] / q2.length], [0, 0]);
    CAPS[region] = { bone: cut.parentBone, center: c0, e1, e2, n: nrm, r1, r2, rimCol, socket: sock, q2, lc, loopCols: sv.map((v) => v.c) };
  }
  // Conformal cut faces. Head & tail use the actual seam loop projected onto its cut plane, so
  // the fur/skin rim follows the true body cross-section; leg sockets use a flat ellipse sized
  // to the stump radius (flush, never a bulbous teardrop). Smooth per-vertex wound gradient:
  // clotted dark-red centre -> gore -> bright torn rim -> fur/skin rim (no radial spokes / grey
  // fan / red cherry), with angular clump noise and two tiny clot lumps so the centre reads
  // clotted, not as a target ring.
  const buildCutFace = (region, { limb = false } = {}) => {
    const cap = CAPS[region]; const m = new ColourMesh();
    const isLeg = region.startsWith('leg_');
    const minR = Math.min(cap.r1, cap.r2);
    const clotC = mixc(W.goreDark, hex('#2b0709'), 0.55);
    const goreMid = mixc(W.gore, W.goreDark, 0.28);
    const goreRimD = mixc(W.goreRim, W.gore, 0.45);
    const fur = mixc(cap.rimCol, W.goreDark, 0.1);
    const colAt = (k, noise) => {
      if (k < 0.26) return mixc(clotC, W.goreDark, (k / 0.26) * 0.85);
      if (k < 0.5) return mixc(W.goreDark, goreMid, (k - 0.26) / 0.24);
      if (k < 0.68) return mixc(goreMid, goreRimD, (k - 0.5) / 0.18);
      if (k < 0.8) return mixc(goreRimD, fur, (k - 0.68) / 0.12);
      return mixc(fur, cap.rimCol, clampc([(k - 0.8) / 0.2 + (noise - 0.5) * 0.35])[0]);
    };
    const mottle = (c, k, th, h1, h2) => {
      const bl = hash3(Math.cos(th) * 2.6 + k * 6, Math.sin(th) * 2.6, k * 3 + h1);
      const clump = hash3(Math.round(Math.cos(th) * 3) * 0.7 + 2, Math.round(Math.sin(th) * 3) * 0.9, k * 2.2 + h2);
      let out = c;
      if (k < 0.7) out = mixc(out, clotC, 0.75 * clampc([Math.max(bl - 0.15, clump - 0.55) * 1.4])[0] * (1 - smooth(0.58, 0.74, k)));
      if (k > 0.18 && k < 0.78) out = mixc(out, mixc(goreMid, W.gore, clump), 0.42 * clampc([clump - 0.45])[0] * smooth(0.18, 0.34, k) * (1 - smooth(0.62, 0.78, k)));
      if (k >= 0.4 && k < 0.78) out = mixc(out, mixc(W.goreDark, clotC, 0.35), 0.45 * clampc([0.42 - clump])[0] * (1 - smooth(0.62, 0.78, k)));
      return out;
    };
    const lobe = (O, c1, c2, n, a1, b1, c1h, cc) => {
      const pts = [vadd(O, vmul(c1, a1)), vadd(O, vmul(c1, -a1)), vadd(O, vmul(c2, b1)), vadd(O, vmul(c2, -b1)), vadd(O, vmul(n, c1h)), vadd(O, vmul(n, -c1h * 0.15))];
      for (const [i, j, k] of [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [2, 0, 5], [1, 2, 5], [3, 1, 5], [0, 3, 5]]) {
        const p0 = pts[i], p1 = pts[j], p2 = pts[k]; const cen = vmul(vadd(vadd(p0, p1), p2), 1 / 3);
        if (vdot(vcross(vsub(p1, p0), vsub(p2, p0)), vsub(cen, O)) < 0) m.tri(p0, p2, p1, cc); else m.tri(p0, p1, p2, cc);
      }
    };
    if (!isLeg) {
      // loop-conformal cap (head / tail): rim follows the ordered seam polygon
      const N = cap.q2.length;
      const rimScale = limb ? 1.015 : (region === 'tail' ? 0.93 : 0.972);
      const nOff = limb ? 0.004 * minR * 2 : (region === 'tail' ? -0.22 : -0.07) * minR;
      const O = vadd(cap.center, vmul(cap.n, nOff));
      const kList = [0.2, 0.38, 0.55, 0.7, 0.85, 1.0];
      const pt = (k, i) => {
        const q = cap.q2[i]; const th = Math.atan2(q[1], q[0]) + 2.4;
        const noise = hash3(i * 1.37 + k * 5.1 + cap.r1 * 7, k * 3.7 + cap.r2 * 5, i * 0.71);
        const sc = k * rimScale * (k > 0.86 ? 1 + (noise - 0.5) * 0.06 : 1);
        const px = cap.lc[0] + (q[0] - cap.lc[0]) * sc, py = cap.lc[1] + (q[1] - cap.lc[1]) * sc;
        const p = vadd(O, vadd(vmul(cap.e1, px), vmul(cap.e2, py)));
        let c;
        if (k >= 1.0) c = mixc(cap.loopCols[i], W.goreDark, 0.14 + 0.1 * noise);
        else c = mottle(colAt(k, noise), k, th, cap.r1, cap.r2);
        return { p, c };
      };
      const emit = (a, b, c) => {
        const nc = vcross(vsub(b.p, a.p), vsub(c.p, a.p));
        if (vdot(nc, cap.n) < 0) m.tri(a.p, c.p, b.p, [a.c, c.c, b.c]); else m.tri(a.p, b.p, c.p, [a.c, b.c, c.c]);
      };
      const centerPt = { p: O, c: clotC };
      const ringPts = kList.map((k) => Array.from({ length: N }, (_, i) => pt(k, i)));
      for (let i = 0; i < N; i += 1) emit(centerPt, ringPts[0][i], ringPts[0][(i + 1) % N]);
      for (let r = 0; r + 1 < ringPts.length; r += 1) for (let i = 0; i < N; i += 1) {
        const j = (i + 1) % N;
        emit(ringPts[r][i], ringPts[r + 1][i], ringPts[r + 1][j]);
        emit(ringPts[r][i], ringPts[r + 1][j], ringPts[r][j]);
      }
      lobe(O, cap.e1, cap.e2, cap.n, -0.10 * cap.r1 * 0.9, 0.1 * cap.r2 * 0.9, 0.045 * minR, mixc(clotC, W.goreDark, 0.35));
      lobe(O, cap.e1, cap.e2, cap.n, 0.12 * cap.r1 * 0.8, -0.11 * cap.r2 * 0.8, 0.035 * minR, clotC);
      return m;
    }
    // leg socket: flat ellipse disc sized to the stump radius
    const scale = limb ? 0.72 : 0.62;
    const r1 = cap.r1 * scale, r2 = cap.r2 * scale;
    const nOff = limb ? 0.004 * (cap.r1 + cap.r2) / 2 : -0.12 * Math.min(r1, r2);
    const O = vadd(cap.center, vmul(cap.n, nOff));
    const seg = 16;
    const ringsK = [0.2, 0.36, 0.52, 0.66, 0.8, 1.0];
    const ptAt = (k, i) => {
      const th = (i / seg) * Math.PI * 2;
      const noise = hash3(Math.cos(th) * 2.3 + k * 5.1 + cap.r1 * 7, Math.sin(th) * 2.3, k * 3.7 + cap.r2 * 5);
      const torn = 1 + (noise - 0.5) * 0.16 * smooth(0.68, 1.0, k) + 0.035 * Math.sin(th * 5 + cap.r1);
      const rr = k * torn;
      const p = vadd(O, vadd(vmul(cap.e1, Math.cos(th) * rr * r1), vmul(cap.e2, Math.sin(th) * rr * r2)));
      const c = k >= 1.0 ? mixc(fur, cap.rimCol, 0.4 + 0.3 * (noise - 0.5)) : mottle(colAt(k, noise), k, th, cap.r1, cap.r2);
      return { p, c };
    };
    const emit = (a, b, c) => {
      const nc = vcross(vsub(b.p, a.p), vsub(c.p, a.p));
      if (vdot(nc, cap.n) < 0) m.tri(a.p, c.p, b.p, [a.c, c.c, b.c]); else m.tri(a.p, b.p, c.p, [a.c, b.c, c.c]);
    };
    const centerPt = { p: O, c: clotC };
    const ringPts = ringsK.map((k) => Array.from({ length: seg }, (_, i) => ptAt(k, i)));
    for (let i = 0; i < seg; i += 1) emit(centerPt, ringPts[0][i], ringPts[0][(i + 1) % seg]);
    for (let r = 0; r + 1 < ringPts.length; r += 1) for (let i = 0; i < seg; i += 1) {
      const j = (i + 1) % seg;
      emit(ringPts[r][i], ringPts[r + 1][i], ringPts[r + 1][j]);
      emit(ringPts[r][i], ringPts[r + 1][j], ringPts[r][j]);
    }
    lobe(O, cap.e1, cap.e2, cap.n, -0.10 * r1, 0.10 * r2, 0.045 * minR * scale, mixc(clotC, W.goreDark, 0.35));
    lobe(O, cap.e1, cap.e2, cap.n, 0.12 * r1, -0.12 * r2, 0.035 * minR * scale, clotC);
    return m;
  };

  // per-bone vertex boxes (pre-scale) of the body → automatic anchors for mutation pieces
  const boxOf = (bones) => {
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity]; let n = 0;
    const set = new Set(bones);
    for (const v of store.verts) {
      if (v.attachment) continue; let b = 0; for (let c = 1; c < 4; c += 1) if (v.w[c] > v.w[b]) b = c;
      if (!set.has(NODES[SKIN_JOINTS[v.j[b]]].name)) continue;
      n += 1; for (let k = 0; k < 3; k += 1) { mn[k] = Math.min(mn[k], v.pre[k]); mx[k] = Math.max(mx[k], v.pre[k]); }
    }
    if (!n) return null;
    return { mn, mx, c: mn.map((v, k) => (v + mx[k]) / 2), size: mx.map((v, k) => v - mn[k]) };
  };
  const topYIn = (bones, { xAbs = Infinity, zMin = -Infinity, zMax = Infinity } = {}) => {
    const set = new Set(bones); let best = -Infinity, bp = null;
    for (const v of store.verts) {
      if (v.attachment) continue; let b = 0; for (let c = 1; c < 4; c += 1) if (v.w[c] > v.w[b]) b = c;
      if (!set.has(NODES[SKIN_JOINTS[v.j[b]]].name)) continue;
      if (Math.abs(v.pre[0]) > xAbs || v.pre[2] < zMin || v.pre[2] > zMax) continue;
      if (v.pre[1] > best) { best = v.pre[1]; bp = v.pre; }
    }
    return bp ? { y: best, p: bp } : null;
  };
  const present = (bones) => bones.filter((b) => JOINT_INDEX.has(b) && boxOf([b]));
  const addAttachment = (mesh, bone, { glow = false } = {}) => {
    const region = REGION_OF_BONE[bone]; const ji = JOINT_INDEX.get(bone);
    for (const t of mesh.tris) {
      const ids = [];
      for (let k = 0; k < 3; k += 1) { ids.push(store.verts.length); store.verts.push({ p: vmul(t.v[k], S), n: t.n[k], c: t.c[k], j: [ji, 0, 0, 0], w: [1, 0, 0, 0], region, glow, attachment: true, bone }); }
      store.tris.push({ v: ids, glow, region, bone });
    }
  };

  // ── MUTATION GROWTH (shapes + stage escalation; edit here for looks) ────────────────────
  const G = STAGE_GROW[stage];
  const bone = W;
  const emit = (list, opts = {}) => { for (const [mesh, bn] of list) addAttachment(mesh, bn, opts); };
  let attTris = 0;
  const add = (list, opts = {}) => { for (const [m] of list) attTris += m.tris.length; emit(list, opts); };

  // Rigid extra mesh nodes (Stag_Horns): weld to their parent joint as head-region verts (rigid
  // single-joint weights, same as the pack's own skin) so the antlers survive the far LOD, travel
  // with the head limb and stay out of the body-box anchors. Graded 3-tone horn colour.
  {
    const qrot = (q, v) => {
      const [x, y, z, w] = q, [vx, vy, vz] = v;
      const ix = w * vx + y * vz - z * vy, iy = w * vy + z * vx - x * vz, iz = w * vz + x * vy - y * vx, iw = -x * vx - y * vy - z * vz;
      return [ix * w + iw * -x + iy * -z - iz * -y, iy * w + iw * -y + iz * -x - ix * -z, iz * w + iw * -z + ix * -y - iy * -x];
    };
    for (let ni = 0; ni < NODES.length; ni += 1) {
      const n = NODES[ni];
      if (n.mesh === undefined || n.skin !== undefined) continue;
      const pn = PARENT[ni] !== undefined && NODES[PARENT[ni]].name;
      if (!pn || !JOINT_INDEX.has(pn)) continue;
      const ji = JOINT_INDEX.get(pn);
      const q = n.rotation || [0, 0, 0, 1], tr = n.translation || [0, 0, 0];
      // node TRS is parent-local: lift into pre-scale bind world through the parent's rest world
      const pw = restWorld[PARENT[ni]];
      const pR = [[pw[0][0], pw[0][1], pw[0][2]], [pw[1][0], pw[1][1], pw[1][2]], [pw[2][0], pw[2][1], pw[2][2]]];
      const pT = [pw[0][3] / S, pw[1][3] / S, pw[2][3] / S];
      const m3v = (R, v) => [R[0][0] * v[0] + R[0][1] * v[1] + R[0][2] * v[2], R[1][0] * v[0] + R[1][1] * v[1] + R[1][2] * v[2], R[2][0] * v[0] + R[2][1] * v[1] + R[2][2] * v[2]];
      for (const prim of g.meshes[n.mesh].primitives) {
        const pos = acc(prim.attributes.POSITION), nor = acc(prim.attributes.NORMAL);
        const idx = acc(prim.indices).map((r) => r[0]);
        const base = store.verts.length;
        for (let i = 0; i < pos.length; i += 1) {
          // antlers authored at 70% about their socket: full pack antlers push the stag past the
          // 3.2 m size envelope; the scaled rack still carries the silhouette
          const pp = vadd(m3v(pR, vadd(qrot(q, vmul(pos[i], 0.7)), tr)), pT);
          const g0 = clampc([(pp[1] - srcMin[1] - 0.5 * Hs) / (0.5 * Hs)])[0];
          const c = scalec(mixc(mixc(W.boneBase, W.horn, 0.65), W.boneEdge, g0 * 0.85), 0.9 + 0.2 * hash3(pp[0] * 7.1, pp[1] * 7.3, pp[2] * 7.7));
          store.verts.push({ p: vmul(pp, S), n: vnorm(m3v(pR, qrot(q, nor[i]))), c, j: [ji, 0, 0, 0], w: [1, 0, 0, 0], region: REGION_OF_BONE[pn] || 'head', glow: false, attachment: true, pre: pp });
        }
        for (let i = 0; i < idx.length; i += 3) store.tris.push({ v: [base + idx[i], base + idx[i + 1], base + idx[i + 2]], glow: false });
        attTris += idx.length / 3;
      }
    }
  }

  // 1. dorsal bone scutes + back-swept spurs along the spine
  {
    const list = [];
    const spine = present(['Torso3', 'Torso2', 'Torso', 'Back']);
    const n = [3, 5, 7][stage - 1];
    if (spine.length >= 2) {
      const zb = spine.map((b) => ({ b, z: boxOf([b]).c[2], box: boxOf([b]) })).sort((a, b) => b.z - a.z); // front -> back
      const z0 = zb[0].z, z1 = zb.at(-1).z - 0.04 * U;
      for (let i = 0; i < n; i += 1) {
        const t = n === 1 ? 0.5 : i / (n - 1);
        const z = z0 + (z1 - z0) * t;
        let near = zb[0]; for (const q of zb) if (Math.abs(q.z - z) < Math.abs(near.z - z)) near = q;
        const tb = topYIn([near.b], { xAbs: 0.22 * U, zMin: z - 0.35 * U, zMax: z + 0.35 * U }) || { y: near.box.mx[1] };
        const k = (0.86 + 0.16 * (1 - Math.abs(t - 0.5) * 2)) * G;
        const m = new ColourMesh();
        addBox(m, { center: [0, tb.y + 0.03 * U * k, z], size: [0.26 * U * k, 0.072 * U * k, 0.20 * U * k], bevel: 0.028 * U * k, color: bone.boneBase, edgeColor: bone.boneEdge, basis: eulerBasis([-10, 0, 0]) });
        addBox(m, { center: [0, tb.y + 0.015 * U * k, z + 0.085 * U * k], size: [0.18 * U * k, 0.05 * U * k, 0.07 * U * k], bevel: 0.02 * U * k, color: bone.boneMid, edgeColor: bone.boneEdge, basis: eulerBasis([18, 0, 0]) });
        addSpike(m, { at: [0, tb.y + 0.055 * U, z - 0.04 * U * k], dir: [0, 0.78, -0.63], len: 0.20 * U * k, r: 0.055 * U * k, sides: 5, color: bone.boneMid, tipColor: bone.boneTip });
        list.push([m, near.b]);
      }
    }
    add(list);
  }
  // 2. hackle mane (canines only): fur spikes from crown to shoulders
  if (cfg.hackles) {
    const list = [];
    const neck = present(['Head', 'Neck3', 'Neck2', 'Neck1', 'Torso3']).map((b) => ({ b, z: boxOf([b]).c[2], box: boxOf([b]) })).sort((a, b) => b.z - a.z);
    const n = [4, 7, 10][stage - 1];
    if (neck.length >= 2) {
      const z0 = neck[0].z - 0.22 * U, z1 = neck.at(-1).z + 0.02 * U;
      for (let i = 0; i < n; i += 1) {
        const t = n === 1 ? 0 : i / (n - 1);
        const z = z0 + (z1 - z0) * t;
        let near = neck[0]; for (const q of neck) if (Math.abs(q.z - z) < Math.abs(near.z - z)) near = q;
        const x = (i % 2 ? 1 : -1) * (0.05 + 0.05 * ((i * 7) % 3) / 2) * U;
        const tb = topYIn([near.b], { xAbs: 0.18 * U, zMin: z - 0.3 * U, zMax: z + 0.3 * U }) || { y: near.box.mx[1] };
        const m = new ColourMesh();
        const len = (0.26 + 0.12 * (i % 3) / 2) * U * G;
        addSpike(m, { at: [x, tb.y - 0.03 * U, z], dir: [x * 0.8 / (0.1 * U), 0.74, -0.67], len, r: 0.060 * U * (0.8 + 0.2 * G), sides: 5, color: W.hackle, tipColor: W.hackleTip, phase: 0.3 });
        list.push([m, near.b]);
      }
    }
    add(list);
  }
  // 3. shoulder rib plates
  if (stage >= 2) {
    const list = [];
    const rb = stage === 2 ? ['Torso3'] : ['Torso3', 'Torso2'];
    for (const bn of rb) {
      const bx = boxOf([bn]); if (!bx) continue;
      for (const sx of [1, -1]) {
        const m = new ColourMesh();
        const xIn = sx > 0 ? bx.mx[0] : bx.mn[0];
        const y = bx.c[1] + 0.16 * bx.size[1], z = bx.c[2] + (bn === 'Torso2' ? 0.06 * U : 0);
        addBox(m, { center: [xIn - sx * 0.06 * U, y, z], size: [0.07 * U * G, 0.24 * U * G, 0.21 * U * G], bevel: 0.028 * U * G, color: bone.boneBase, edgeColor: bone.boneEdge, basis: eulerBasis([16, 0, sx * -28]) });
        addSpike(m, { at: [xIn + sx * 0.02 * U, y - 0.07 * U, z - 0.06 * U], dir: [sx * 0.62, -0.2, -0.76], len: 0.16 * U * G, r: 0.048 * U * G, sides: 5, color: bone.boneMid, tipColor: bone.boneTip });
        list.push([m, bn]);
      }
    }
    add(list);
  }
  // 4. tail scutes
  {
    const list = [];
    const tb = present(tailBones);
    const idxs = [[Math.min(2, tb.length - 1)], [1, Math.min(4, tb.length - 1)], [1, Math.min(3, tb.length - 1), Math.min(5, tb.length - 1)]][stage - 1].filter((v, i, a) => tb[v] && a.indexOf(v) === i);
    for (const ti of idxs) {
      const bn = tb[ti]; const bx = boxOf([bn]);
      const k = (0.82 - 0.08 * ti) * G;
      const m = new ColourMesh();
      addBox(m, { center: [bx.c[0], bx.mx[1] + 0.01 * U * k, bx.c[2]], size: [0.17 * U * k, 0.058 * U * k, 0.15 * U * k], bevel: 0.024 * U * k, color: bone.boneBase, edgeColor: bone.boneEdge, basis: eulerBasis([-8, 0, 0]) });
      addSpike(m, { at: [bx.c[0], bx.mx[1] + 0.02 * U, bx.c[2] - 0.02 * U], dir: [0, 0.8, -0.6], len: 0.15 * U * k, r: 0.045 * U * k, sides: 5, color: bone.boneMid, tipColor: bone.boneTip });
      list.push([m, bn]);
    }
    add(list);
  }
  // 5. aether crystal growths (emissive primitive): left shoulder cluster, rump cluster, head crown
  {
    const list = [];
    const push = (bn, at, dir, len, r) => { const m = new ColourMesh(); addCrystal(m, { at, dir, len, r, sides: 6, colors: CRYSTAL, phase: 0.2, taper: 0.66 }); list.push([m, bn]); };
    const t3 = boxOf(['Torso3']), bk = boxOf(['Back']), hd = boxOf(['Head']);
    if (t3) {
      const base = [t3.mx[0] * 0.52, t3.mx[1] - 0.16 * U, t3.c[2] + 0.02 * U];
      const dirs = [[0.42, 0.82, -0.38], [0.62, 0.66, -0.42], [0.18, 0.90, -0.40], [0.76, 0.42, 0.32], [0.30, 0.72, 0.45], [0.85, 0.50, -0.10], [0.10, 0.95, 0.15]];
      const lf = [1, 0.68, 0.54, 0.42, 0.46, 0.36, 0.40];
      const offs = [[0, 0, 0], [0.07, -0.06, -0.08], [-0.07, 0.02, 0.10], [0.08, -0.08, 0.10], [-0.06, -0.04, -0.06], [0.10, -0.02, 0.0], [-0.02, 0.06, -0.04]];
      const n = [3, 5, 7][stage - 1];
      const mainLen = [0.47, 0.56, 0.70][stage - 1] * U * G;
      const bnP = JOINT_INDEX.has('Torso2') && stage >= 2 && offs[1][2] < 0 ? 'Torso3' : 'Torso3';
      for (let i = 0; i < n && i < dirs.length; i += 1) push(i < 2 ? bnP : (JOINT_INDEX.has('Torso2') && i >= 3 ? 'Torso2' : bnP), vadd(base, vmul(offs[i], U)), dirs[i], mainLen * lf[i], mainLen * lf[i] * 0.152);
    }
    if (bk && stage >= 2) {
      const base = [bk.c[0] - 0.12 * U, bk.mx[1] - 0.14 * U, bk.c[2] - 0.06 * U];
      const n = stage === 2 ? 2 : 3;
      const spec = [[[-0.02, 0, 0], [-0.25, 0.85, -0.46], 0.40], [[-0.10, -0.02, -0.06], [-0.52, 0.70, -0.48], 0.28], [[0.08, 0.03, 0.08], [0.12, 0.90, -0.42], 0.24]];
      for (let i = 0; i < n; i += 1) { const [o, d, l] = spec[i]; push('Back', vadd(base, vmul(o, U)), d, l * U * G, l * U * G * 0.15); }
    }
    if (hd && stage >= 2) {
      const hw = hd.size[0];
      const topC = topYIn(['Head'], { xAbs: 0.22 * U, zMin: hd.mn[2] + 0.2 * hd.size[2], zMax: hd.mx[2] }) || { y: hd.c[1] + 0.2 * hd.size[1] };
      const y0 = topC.y - 0.10 * U, z0 = hd.mn[2] + 0.45 * hd.size[2];
      const n = stage === 2 ? 1 : 3;
      const spec = [[[0.0, 0, 0], [0.0, 0.86, -0.50], 0.34], [[0.16 * U + 0.08 * hw, -0.04 * U, 0.02 * U], [0.42, 0.78, -0.46], 0.27], [[-0.16 * U - 0.08 * hw, -0.04 * U, 0.02 * U], [-0.42, 0.78, -0.46], 0.27]];
      for (let i = 0; i < n; i += 1) { const [o, d, l] = spec[i]; push('Head', [o[0], y0 + o[1], z0 + o[2]], d, l * U * G, l * U * G * 0.15); }
    }
    add(list, { glow: true });
  }
  // 6. fangs (canines), claws (canines), foreleg + hock spurs
  {
    const list = [];
    if (cfg.fangs) {
      const hd = boxOf(['Head']);
      if (hd) {
        const m = new ColourMesh();
        const k = stage === 1 ? 0.72 : stage === 2 ? 0.9 : 1.08;
        for (const sx of [1, -1]) {
          addSpike(m, { at: [sx * 0.095 * U, hd.c[1] - 0.05 * U, hd.mx[2] - 0.21 * U], dir: [sx * 0.04, -0.93, 0.36], len: 0.26 * U * k, r: 0.034 * U * k, sides: 5, color: W.ivory, tipColor: W.ivoryTip });
          addSpike(m, { at: [sx * 0.066 * U, hd.c[1] - 0.085 * U, hd.mx[2] - 0.14 * U], dir: [sx * 0.02, 0.95, 0.30], len: 0.10 * U * k, r: 0.021 * U * k, sides: 4, color: W.ivory, tipColor: W.ivoryTip });
        }
        list.push([m, 'Head']);
      }
    }
    if (cfg.claws) {
      for (const [sx, bn] of [[1, 'FF.L'], [-1, 'FF.R']]) {
        const bx = boxOf([bn]); if (!bx) continue;
        const m = new ColourMesh();
        const xs = [bx.mn[0] + 0.22 * bx.size[0], bx.c[0], bx.mx[0] - 0.22 * bx.size[0]];
        for (const x of xs) addSpike(m, { at: [x, bx.mn[1] + 0.075 * U, bx.mx[2] - 0.05 * U], dir: [-sx * 0.04, -0.32, 1.0], len: (0.12 + 0.02 * stage) * U, r: 0.028 * U, sides: 4, color: W.claw, tipColor: W.clawTip });
        list.push([m, bn]);
      }
    }
    if (stage >= 2) {
      for (const [sx, bn] of [[1, 'FrontUpperLeg.L'], [-1, 'FrontUpperLeg.R']]) {
        const bx = boxOf([bn]); if (!bx) continue;
        const m = new ColourMesh();
        const xo = sx > 0 ? bx.mx[0] : bx.mn[0];
        addSpike(m, { at: [xo - sx * 0.03 * U, bx.c[1] + 0.02 * U, bx.c[2] + 0.04 * U], dir: [sx * 0.68, 0.24, -0.69], len: 0.19 * U * G, r: 0.052 * U * G, sides: 5, color: bone.boneBase, tipColor: bone.boneTip });
        if (stage === 3) addSpike(m, { at: [xo - sx * 0.05 * U, bx.c[1] - 0.16 * U, bx.c[2] + 0.02 * U], dir: [sx * 0.76, -0.12, -0.64], len: 0.15 * U * G, r: 0.044 * U * G, sides: 5, color: bone.boneBase, tipColor: bone.boneEdge });
        list.push([m, bn]);
      }
      if (stage === 3) for (const [sx, bn] of [[1, 'BackUpperLeg.L'], [-1, 'BackUpperLeg.R']]) {
        const bx = boxOf([bn]); if (!bx) continue;
        const m = new ColourMesh();
        const xo = sx > 0 ? bx.mx[0] : bx.mn[0];
        addSpike(m, { at: [xo - sx * 0.04 * U, bx.c[1] + 0.04 * U, bx.c[2] - 0.04 * U], dir: [sx * 0.55, 0.30, -0.78], len: 0.18 * U, r: 0.050 * U, sides: 5, color: bone.boneBase, tipColor: bone.boneTip });
        list.push([m, bn]);
      }
    }
    add(list);
  }
  // 6b. shoulder/haunch facet planes (bull): flat angular hide facets on both sides, fur-toned
  if (cfg.facets) {
    const list = [];
    for (const [bn, zShift, sK] of [['Torso3', 0.02, 1.0], ['Back', -0.03, 0.88]]) {
      const bx = boxOf([bn]); if (!bx) continue;
      for (const sx of [1, -1]) {
        const m = new ColourMesh();
        const xOut = sx > 0 ? bx.mx[0] : bx.mn[0];
        const cx = xOut - sx * 0.006 * U, cy = bx.c[1] + 0.04 * U, cz = bx.c[2] + zShift * U;
        const a = 0.17 * U * sK, b = 0.27 * U * sK, bulge = 0.045 * U * sK;
        const pts = [[cx + sx * bulge * 0.35, cy + a, cz], [cx + sx * bulge, cy + 0.01 * U, cz + b], [cx + sx * bulge * 0.35, cy - a, cz], [cx + sx * bulge * 0.3, cy - 0.01 * U, cz - b]];
        const ctr = [cx + sx * bulge * 1.15, cy, cz + 0.03 * U];
        const cA = mixc(W.furLight, W.furMid, 0.3), cB = mixc(W.furMid, W.furDark, 0.32), cC = mixc(W.furLight, W.furMid, 0.55);
        const cols = [cA, cB, cB, cC];
        const outDir = [sx, 0, 0];
        for (let k = 0; k < 4; k += 1) {
          const p0 = pts[k], p1 = pts[(k + 1) % 4];
          const nv = vcross(vsub(p1, p0), vsub(ctr, p0));
          if (vdot(nv, outDir) < 0) m.tri(p0, p1, ctr, cols[k]); else m.tri(p0, ctr, p1, cols[k]);
        }
        list.push([m, bn]);
      }
    }
    add(list);
  }
  // 7. scars on the right flank (Torso2)
  {
    const list = [];
    const bx = boxOf(['Torso2']) || boxOf(['Torso']);
    if (bx) {
      const m = new ColourMesh();
      const n = [1, 2, 3][stage - 1];
      const spec = [[0.0, 0.02, 0.08, 0.30, 34], [-0.04, 0.06, -0.12, 0.22, 30], [0.02, -0.08, 0.26, 0.20, -24]];
      for (let i = 0; i < n; i += 1) {
        const [dy, dz2, dpz, len, tilt] = spec[i];
        addBox(m, { center: [bx.mn[0] - 0.004 * U, bx.c[1] + (0.06 + dy) * U, bx.c[2] + (dpz + dz2) * U], size: [0.045 * U, 0.03 * U, len * U], bevel: 0.011 * U, color: W.scar, edgeColor: W.scarEdge, basis: eulerBasis([tilt, 0, 0]) });
      }
      list.push([m, 'Torso2']);
    }
    add(list);
  }

  // ── STUMP CAPS welded to the parent bones (hidden inside the intact body) ────────────────
  // body-side cut faces (conformal to the seam, fur/skin rim blended into the coat)
  for (const [region, cap] of Object.entries(CAPS)) { const m = buildCutFace(region, { limb: false }); attTris += m.tris.length; addAttachment(m, cap.bone); }

  // ═════════════════════════════════════════════════════════════════════════════════════════
  // CLIPS: reuse pack clips first, derive / author what is missing
  // ═════════════════════════════════════════════════════════════════════════════════════════
  const SRC_CLIP = {};
  for (const anim of g.animations) {
    const ch = {};
    for (const c of anim.channels) { const nm = NODES[c.target.node].name; const s = anim.samplers[c.sampler]; (ch[nm] ??= {})[c.target.path] = { times: acc(s.input).map((r) => r[0]), values: acc(s.output) }; }
    SRC_CLIP[anim.name] = ch;
  }
  const clipDur = (name) => { const a = g.animations.find((x) => x.name === name); let d = 0; for (const s of a.samplers) { const t = acc(s.input); d = Math.max(d, t.at(-1)[0]); } return d; };
  const sampleChannel = (ch, t, path) => {
    const { times, values } = ch;
    if (t <= times[0]) return values[0].slice();
    const last = times.length - 1;
    if (t >= times[last]) return values[last].slice();
    let i = 0; while (i + 2 < times.length && times[i + 1] < t) i += 1;
    const u = (t - times[i]) / (times[i + 1] - times[i]);
    if (path === 'rotation') return qslerp(values[i], values[i + 1], u);
    return values[i].map((v, k) => v + (values[i + 1][k] - v) * u);
  };
  const makeClip = (name, base, dur, { timeFn = (t) => t, rot = {}, trans = {} } = {}) => {
    const n = Math.round(dur * FPS), step = dur / n;
    const times = Array.from({ length: n + 1 }, (_, i) => +(i * step).toFixed(6));
    const channels = {};
    for (const node of SKIN_JOINTS) {
      const nm = NODES[node].name, src = base[nm] || {}, P = worldRestQ[PARENT[node]];
      const tOut = [], rOut = [], sOut = [];
      for (const t of times) {
        const bt = timeFn(t);
        const tv = src.translation ? sampleChannel(src.translation, bt, 'translation') : REST[node].t.map((v) => v / S);
        let tr = tv.map((v) => v * S); if (trans[nm]) tr = vadd(tr, trans[nm](t)); tOut.push(tr);
        const rv = src.rotation ? sampleChannel(src.rotation, bt, 'rotation') : REST[node].q;
        let q = rv;
        if (rot[nm]) {
          let Q = [0, 0, 0, 1];
          for (const [ax, deg] of (rot[nm](t) || [])) if (ax && Math.abs(deg) > 1e-4) Q = qmul(qaxis(ax, deg), Q);
          q = qnorm(qmul(qmul(qmul(qconj(P), Q), P), rv));
        }
        rOut.push(q);
        sOut.push(src.scale ? sampleChannel(src.scale, bt, 'scale') : REST[node].s);
      }
      channels[nm] = { translation: tOut, rotation: rOut, scale: sOut };
    }
    return { name, dur, times, channels };
  };
  const hv = cfg.heavy, wh = cfg.howl, wp = cfg.prowl;
  const clips = [];
  const clipInfo = {};
  const addReused = (name, srcName, kind = 'reused') => { const d = clipDur(srcName); clips.push(makeClip(name, SRC_CLIP[srcName], d)); clipInfo[name] = { source: srcName, kind, loop: ['idle', 'stalk', 'run', 'charge'].includes(name), duration: +d.toFixed(3), keys: Math.round(d * FPS) + 1 }; };
  addReused('idle', 'Idle');
  addReused('run', 'Gallop');
  addReused('pounce', 'Gallop_Jump');
  addReused('hit', 'Idle_HitReact1');
  addReused('death', 'Death');
  // stalk: Walk + lowered prowling head/neck, crouch, low tail
  {
    const d = clipDur('Walk');
    clips.push(makeClip('stalk', SRC_CLIP.Walk, d, {
      rot: {
        Neck1: () => [pitch(-10 * wp)], Neck2: () => [pitch(-8 * wp)], Neck3: () => [pitch(-5 * wp)], Head: () => [pitch(8 * wp)],
        Tail1: () => [pitch(-11 * wp)], Tail2: () => [pitch(-7 * wp)], Tail3: () => [pitch(-5 * wp)],
        ...(cfg.hackles ? { 'Ear1.L': () => [pitch(-12 * wp)], 'Ear1.R': () => [pitch(-12 * wp)] } : {}),
      },
      trans: { Body: () => [0, -0.035 * S * U, 0] },
    }));
    clipInfo.stalk = { source: 'Walk', kind: 'derived (Walk + lowered head/neck, crouch, low tail)', loop: true, duration: +d.toFixed(3), keys: Math.round(d * FPS) + 1 };
  }
  // charge: hoofed species reuse Attack_Headbutt; canines use Gallop + head low/forward
  if (cfg.chargeFrom) {
    addReused('charge', cfg.chargeFrom, cfg.chargeKind);
  } else {
    const d = clipDur('Gallop');
    clips.push(makeClip('charge', SRC_CLIP.Gallop, d, {
      rot: {
        Torso2: () => [pitch(-4 * hv)], Neck1: () => [pitch(-14 * hv)], Neck2: () => [pitch(-9 * hv)], Neck3: () => [pitch(-4 * hv)], Head: () => [pitch(9 * hv)],
        Tail1: () => [pitch(16 * hv)], Tail2: () => [pitch(9 * hv)], Tail3: () => [pitch(5 * hv)],
        ...(cfg.hackles ? { 'Ear1.L': () => [pitch(-26)], 'Ear1.R': () => [pitch(-26)] } : {}),
      },
      trans: { Body: () => [0, -0.05 * S * U, 0.03 * S * U] },
    }));
    clipInfo.charge = { source: 'Gallop', kind: cfg.chargeKind, loop: true, duration: +d.toFixed(3), keys: Math.round(d * FPS) + 1 };
  }
  // howl: authored on Idle base (chest up, neck/head thrown skyward, tremor hold, settle)
  {
    const dur = 3.2;
    const env = (t) => smooth(0.28, 0.95, t) * (1 - smooth(2.42, 3.05, t));
    const hold = (t) => smooth(0.85, 1.05, t) * (1 - smooth(2.3, 2.56, t));
    const trem = (t) => Math.sin(t * Math.PI * 2 * 5.5) * 1.2 * hold(t) * wh;
    clips.push(makeClip('howl', SRC_CLIP.Idle, dur, {
      rot: {
        Torso2: (t) => [pitch(3 * env(t) * wh)],
        Torso3: (t) => [pitch(5 * env(t) * wh)],
        Neck1: (t) => [pitch(15 * env(t) * wh)],
        Neck2: (t) => [pitch(19 * env(t) * wh), yaw(Math.sin(t * 1.9) * 2.2 * hold(t))],
        Neck3: (t) => [pitch(13 * env(t) * wh)],
        Head: (t) => [pitch(27 * env(t) * wh + trem(t)), roll(Math.sin(t * 1.4) * 3 * hold(t))],
        Tail1: (t) => [pitch(-15 * env(t) * wh)],
        Tail2: (t) => [pitch(-8 * env(t) * wh)],
        ...(cfg.hackles ? { 'Ear1.L': (t) => [pitch(-24 * env(t))], 'Ear1.R': (t) => [pitch(-24 * env(t))] } : {}),
      },
      trans: { Body: (t) => [0, 0.035 * S * U * env(t) + 0.007 * S * U * Math.sin(t * 2.6) * hold(t), -0.035 * S * U * env(t)] },
    }));
    clipInfo.howl = { source: 'Idle base', kind: 'authored (chest/neck/head skyward curve, tremor hold, settle)', loop: false, duration: dur, keys: Math.round(dur * FPS) + 1 };
  }
  // knockdown: authored from Death (faster collapse, then downed-alive head lift)
  {
    const dur = 1.6, dDeath = clipDur('Death');
    const lift = (t) => smooth(0.82, 1.06, t) * (1 - smooth(1.16, 1.52, t));
    clips.push(makeClip('knockdown', SRC_CLIP.Death, dur, {
      timeFn: (t) => Math.min(t * 1.45, dDeath),
      rot: {
        Neck2: (t) => [pitch(9 * lift(t))], Neck3: (t) => [pitch(7 * lift(t))], Head: (t) => [pitch(17 * lift(t)), yaw(6 * lift(t))],
        ...(cfg.hackles ? { 'Ear1.L': (t) => [pitch(-16 * lift(t))], 'Ear1.R': (t) => [pitch(-16 * lift(t))] } : {}),
        Tail1: (t) => [pitch(-8 * lift(t))],
      },
      trans: { Body: (t) => [0, 0.015 * S * U * lift(t), 0] },
    }));
    clipInfo.knockdown = { source: 'Death', kind: 'authored from Death (speed x1.45, downed-alive head lift)', loop: false, duration: dur, keys: Math.round(dur * FPS) + 1 };
  }

  // ═════════════════════════════════════════════════════════════════════════════════════════
  // GLB WRITER (skinned; primitive 0 = wolf_vcol-style body, primitive 1 = emissive glow)
  // ═════════════════════════════════════════════════════════════════════════════════════════
  const makePrimitive = (verts, trisList, maxJoint) => {
    const seen = new Map(); const pos = [], nor = [], tan = [], col = [], joints = [], weights = [], idx = [];
    for (const t of trisList) for (const gi of t.v) {
      const v = verts[gi];
      const key = `${v.p.map((x) => x.toFixed(5)).join(',')}|${v.n.map((x) => x.toFixed(3)).join(',')}|${v.c.map((x) => x.toFixed(3)).join(',')}|${v.j.join(',')}|${v.w.map((x) => x.toFixed(4)).join(',')}`;
      let id = seen.get(key);
      if (id === undefined) {
        id = pos.length / 3; seen.set(key, id);
        const c = clampc(v.c); const tg = vnorm(vcross(Math.abs(v.n[1]) < 0.99 ? [0, 1, 0] : [1, 0, 0], v.n));
        pos.push(...v.p); nor.push(...v.n); tan.push(tg[0], tg[1], tg[2], 1); col.push(...c, 1);
        const ws = v.w.map((x) => Math.max(0, x)); const sw = ws.reduce((a, b) => a + b, 0) || 1;
        joints.push(...v.j.map((x) => Math.min(maxJoint - 1, x))); weights.push(...ws.map((x) => x / sw));
      }
      idx.push(id);
    }
    const positions = new Float32Array(pos); const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    positions.forEach((x, i) => { min[i % 3] = Math.min(min[i % 3], x); max[i % 3] = Math.max(max[i % 3], x); });
    return { positions, normals: new Float32Array(nor), tangents: new Float32Array(tan), colors: new Float32Array(col), joints: new Uint16Array(joints), weights: new Float32Array(weights), indices: new Uint32Array(idx), min, max };
  };
  const meshNodeIdx = NODES.findIndex((n) => n.mesh !== undefined);
  const writeSkinned = (file, { verts, tris, clips: cl, generator }) => {
    const bodyTris = tris.filter((t) => !t.glow), glowTris = tris.filter((t) => t.glow);
    const p0 = makePrimitive(verts, bodyTris, SKIN_JOINTS.length), p1 = makePrimitive(verts, glowTris, SKIN_JOINTS.length);
    const out = new GlbOut(generator); const J = out.json;
    J.materials.push({ name: `${speciesKey}_vcol`, pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 0.78 } });
    J.materials.push({ name: `${speciesKey}_glow`, pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 0.6 }, emissiveFactor: cfg.emissive.map((v) => +Math.min(1, v * (0.75 + 0.25 * stage)).toFixed(3)) });
    const pj = (p, mat) => ({
      attributes: {
        POSITION: out.accessor(p.positions, 'VEC3', 5126, 34962, { min: p.min, max: p.max }), NORMAL: out.accessor(p.normals, 'VEC3', 5126, 34962),
        TANGENT: out.accessor(p.tangents, 'VEC4', 5126, 34962), COLOR_0: out.accessor(p.colors, 'VEC4', 5126, 34962),
        JOINTS_0: out.accessor(p.joints, 'VEC4', 5123, 34962), WEIGHTS_0: out.accessor(p.weights, 'VEC4', 5126, 34962),
      }, indices: out.accessor(p.indices, 'SCALAR', 5125, 34963), material: mat,
    });
    J.meshes.push({ name: `${assetId}_mesh`, primitives: [pj(p0, 0), pj(p1, 1)] });
    const meshName = NODES[meshNodeIdx].name;
    for (let i = 0; i < NODES.length; i += 1) {
      const src = NODES[i];
      if (i === meshNodeIdx) { J.nodes.push({ name: `${speciesKey}_mutated_s${stage}`, mesh: 0, skin: 0 }); continue; }
      const node = { name: src.name, translation: REST[i].t }; if (src.rotation) node.rotation = src.rotation; if (src.scale) node.scale = src.scale; if (src.children) node.children = src.children.slice();
      J.nodes.push(node);
    }
    J.scenes[0].nodes = SCENE_NODES.slice();
    const IBM = restWorld.map((M) => {
      const r3 = [[M[0][0], M[0][1], M[0][2]], [M[1][0], M[1][1], M[1][2]], [M[2][0], M[2][1], M[2][2]]]; const t = [M[0][3], M[1][3], M[2][3]];
      const tl = [-(r3[0][0] * t[0] + r3[1][0] * t[1] + r3[2][0] * t[2]), -(r3[0][1] * t[0] + r3[1][1] * t[1] + r3[2][1] * t[2]), -(r3[0][2] * t[0] + r3[1][2] * t[1] + r3[2][2] * t[2])];
      return [[r3[0][0], r3[1][0], r3[2][0], tl[0]], [r3[0][1], r3[1][1], r3[2][1], tl[1]], [r3[0][2], r3[1][2], r3[2][2], tl[2]], [0, 0, 0, 1]];
    });
    const ibmData = new Float32Array(SKIN_JOINTS.length * 16);
    SKIN_JOINTS.forEach((node, j) => { const M = IBM[node]; for (let c = 0; c < 4; c += 1) for (let r = 0; r < 4; r += 1) ibmData[j * 16 + c * 4 + r] = M[r][c]; });
    J.skins.push({ name: 'AnimalArmature', joints: SKIN_JOINTS.slice(), inverseBindMatrices: out.accessor(ibmData, 'MAT4', 5126, undefined) });
    for (const clip of cl) {
      const tAcc = out.accessor(new Float32Array(clip.times), 'SCALAR', 5126, undefined, { min: [clip.times[0]], max: [clip.times[clip.times.length - 1]] });
      const samplers = [], channels = [];
      for (const node of SKIN_JOINTS) {
        const nm = NODES[node].name, ch = clip.channels[nm];
        for (const [pn, rows, type] of [['translation', ch.translation, 'VEC3'], ['rotation', ch.rotation, 'VEC4'], ['scale', ch.scale, 'VEC3']]) {
          const comps = type === 'VEC4' ? 4 : 3; const flat = new Float32Array(rows.length * comps); rows.forEach((r, i) => flat.set(r, i * comps));
          samplers.push({ input: tAcc, output: out.accessor(flat, type, 5126, undefined), interpolation: 'LINEAR' });
          channels.push({ sampler: samplers.length - 1, target: { node, path: pn } });
        }
      }
      J.animations.push({ name: clip.name, samplers, channels });
    }
    out.write(file);
    return { bodyTris: bodyTris.length, glowTris: glowTris.length, mn: [0, 1, 2].map((k) => Math.min(p0.min[k], p1.min[k])), mx: [0, 1, 2].map((k) => Math.max(p0.max[k], p1.max[k])), meshName };
  };

  // ---- write skinned GLB + far LOD ----
  const outG = path.join(GODOT_ROOT, assetId), outL1 = path.join(L1_ROOT, assetId);
  fs.mkdirSync(outG, { recursive: true }); fs.mkdirSync(outL1, { recursive: true });
  const info = writeSkinned(path.join(outG, `${assetId}_lod0.glb`), { verts: store.verts, tris: store.tris, clips, generator: 'aether d-creatures build_creature' });
  fs.copyFileSync(path.join(outG, `${assetId}_lod0.glb`), path.join(outL1, `${assetId}_lod0.glb`));
  let trisLod1 = null;
  if (!NO_LOD) {
    // far LOD keeps the emissive crystal signature (same look-dev decision as the gate wolf) plus
    // rigid head-region verts (antlers); scutes/caps/spurs drop out
    const lodStore = { verts: store.verts, tris: store.tris.filter((t) => !t.bone || t.glow) };
    const rawLod = path.join(outL1, `${assetId}_lod1_raw.glb`);
    writeSkinned(rawLod, { verts: lodStore.verts, tris: lodStore.tris, clips, generator: 'aether d-creatures LOD1' });
    gltfpack(rawLod, path.join(outG, `${assetId}_lod1.glb`), 0.72);
    fs.copyFileSync(path.join(outG, `${assetId}_lod1.glb`), path.join(outL1, `${assetId}_lod1.glb`));
    const j1 = readGlb(path.join(outG, `${assetId}_lod1.glb`)).json;
    trisLod1 = j1.meshes.reduce((s, m) => s + m.primitives.reduce((q, p) => q + j1.accessors[p.indices].count / 3, 0), 0);
  }

  // ═════════════════════════════════════════════════════════════════════════════════════════
  // DISMEMBERMENT: region split, LBS proof, stump caps, static limbs
  // ═════════════════════════════════════════════════════════════════════════════════════════
  const triRegion = store.tris.map((t) => {
    if (t.bone) return REGION_OF_BONE[t.bone];
    const c = {}; for (const vi of t.v) { const r = store.verts[vi].region; c[r] = (c[r] || 0) + 1; }
    let best = 'body', n = 0; for (const [r, k] of Object.entries(c)) if (k > n) { best = r; n = k; }
    return best;
  });
  const override = {};
  for (const cut of Object.values(CUTS)) for (const bn of cut.cutBones) override[NAME_TO_NODE.get(bn)] = [CUT_SCALE, CUT_SCALE, CUT_SCALE];
  const poseWorld = worldRestMatrices(override);
  const skinMat = poseWorld.map((M, i) => matMul(M, IBM0(i)));
  function IBM0(i) {
    const M = restWorld[i]; const r3 = [[M[0][0], M[0][1], M[0][2]], [M[1][0], M[1][1], M[1][2]], [M[2][0], M[2][1], M[2][2]]]; const t = [M[0][3], M[1][3], M[2][3]];
    const tl = [-(r3[0][0] * t[0] + r3[1][0] * t[1] + r3[2][0] * t[2]), -(r3[0][1] * t[0] + r3[1][1] * t[1] + r3[2][1] * t[2]), -(r3[0][2] * t[0] + r3[1][2] * t[1] + r3[2][2] * t[2])];
    return [[r3[0][0], r3[1][0], r3[2][0], tl[0]], [r3[0][1], r3[1][1], r3[2][1], tl[1]], [r3[0][2], r3[1][2], r3[2][2], tl[2]], [0, 0, 0, 1]];
  }
  const skinVert = (v) => {
    const p = [v.p[0], v.p[1], v.p[2], 1]; const o = [0, 0, 0];
    for (let k = 0; k < 4; k += 1) { if (v.w[k] === 0) continue; const q = matVec(skinMat[SKIN_JOINTS[v.j[k]]], p); o[0] += q[0] * v.w[k]; o[1] += q[1] * v.w[k]; o[2] += q[2] * v.w[k]; }
    return o;
  };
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
        const v = store.verts[vi]; const p = skinVert(v); const domBone = NODES[SKIN_JOINTS[v.j[0]]].name;
        if (IK_BONES.has(domBone) && ikOrigin) { ikMax = Math.max(ikMax, vlen(vsub(p, ikOrigin))); ikVerts += 1; }
        else if (collapsible.has(domBone)) { chainMax = Math.max(chainMax, vlen(vsub(p, origin))); chainVerts += 1; }
        else seamVerts += 1;
      }
    });
    proof[region] = { chain_max: +chainMax.toFixed(4), chain_verts: chainVerts, seam_verts: seamVerts, ik_max: +ikMax.toFixed(4), ik_verts: ikVerts, ik_center: ikOrigin ? ikOrigin.map((x) => +x.toFixed(3)) : null, dist: ikOrigin ? +vlen(vsub(ikOrigin, origin)).toFixed(3) : 0 };
  }
  const limbs = {};
  for (const region of Object.keys(CUTS)) {
    const mesh = new ColourMesh();
    store.tris.forEach((t, ti) => {
      if (triRegion[ti] !== region) return;
      const vs = t.v.map((vi) => store.verts[vi]);
      mesh.tri(vs[0].p, vs[1].p, vs[2].p, [vs[0].c, vs[1].c, vs[2].c]);
    });
    const capMesh = buildCutFace(region, { limb: true });
    for (const t of capMesh.tris) mesh.tris.push({ v: t.v.map((p) => vmul(p, S)), n: t.n, c: t.c });
    const sock = jointPos(CUTS[region].cutBones[0]);
    limbs[region] = { mesh, socket: sock };
  }
  // limbs GLB: 6 nodes at origin, pivot at cut socket
  const limbParts = Object.keys(CUTS).map((region) => {
    const { mesh, socket } = limbs[region]; const local = new ColourMesh();
    for (const t of mesh.tris) local.tris.push({ v: t.v.map((p) => vsub(p, socket)), n: t.n, c: t.c });
    return { name: `limb_${region}`, mesh: local };
  });
  writeColourGlb(path.join(outG, `${assetId}_limbs.glb`), `${assetId}_limbs`, limbParts, { roughness: 0.78, generator: 'aether d-creatures limbs' });
  fs.copyFileSync(path.join(outG, `${assetId}_limbs.glb`), path.join(outL1, `${assetId}_limbs.glb`));
  // proof GLB: LBS-collapsed body + limbs laid on the ground around it
  const proofBody = new ColourMesh();
  store.tris.forEach((t, ti) => { if (triRegion[ti] !== 'body') return; const vs = t.v.map((vi) => store.verts[vi]); proofBody.tri(skinVert(vs[0]), skinVert(vs[1]), skinVert(vs[2]), [vs[0].c, vs[1].c, vs[2].c]); });
  // seat the trunk chunk on the ground (belly/chest down) so it lies flat instead of hovering at
  // its standing height with the leg sockets in mid-air
  {
    let bodyMinY = Infinity; for (const t of proofBody.tris) for (const p of t.v) bodyMinY = Math.min(bodyMinY, p[1]);
    const dyBody = 0.02 - bodyMinY; for (const t of proofBody.tris) for (const p of t.v) p[1] += dyBody;
  }
  const proofParts = [{ name: 'body_dismembered', mesh: proofBody }];
  const Lz = srcMax[2] - srcMin[2], Ls = Lz * S;
  // limbs laid flat around the trunk: rot = [rx, ry, yaw], with Rz rolling the limb from its
  // hanging -Y axis onto the ground so every piece lies on its side (cut faces up/out)
  const LAY = {
    head: { at: [0.34 * Ls, 0, 0.18 * Ls], rot: [0, 26, 78] },
    tail: { at: [-0.26 * Ls, 0, 0.02 * Ls], rot: [0, 152, 86] },
    leg_front_l: { at: [0.34 * Ls, 0, 0.02 * Ls], rot: [0, -24, 88] },
    leg_front_r: { at: [-0.34 * Ls, 0, 0.06 * Ls], rot: [0, -152, 88] },
    leg_back_l: { at: [0.24 * Ls, 0, -0.30 * Ls], rot: [0, 30, 88] },
    leg_back_r: { at: [-0.26 * Ls, 0, -0.36 * Ls], rot: [0, 152, 88] },
  };
  for (const region of Object.keys(CUTS)) {
    const { mesh, socket } = limbs[region]; const lay = LAY[region]; const B = eulerBasis(lay.rot);
    // standard basis * local (B rows), so Rz(88) really rolls the hanging limb axis horizontal
    const rot = (t, lift) => t.v.map((p) => { const l = vsub(p, socket); return [
      lay.at[0] + B[0][0] * l[0] + B[0][1] * l[1] + B[0][2] * l[2],
      lift + B[1][0] * l[0] + B[1][1] * l[1] + B[1][2] * l[2],
      lay.at[2] + B[2][0] * l[0] + B[2][1] * l[1] + B[2][2] * l[2]]; });
    let minY = Infinity; for (const t of mesh.tris) for (const p of rot(t, 0)) minY = Math.min(minY, p[1]);
    const lift = 0.02 - minY; const local = new ColourMesh();
    for (const t of mesh.tris) { const pts = rot(t, lift); local.tri(pts[0], pts[1], pts[2], t.c); }
    proofParts.push({ name: `limb_${region}`, mesh: local });
  }
  // turn the whole proof layout 90 deg about Y so the trunk chunk lies sideways: front/back quads
  // show the anatomical profile, side quads look straight at the neck/tail cut faces
  {
    const a90 = 90 * DEG, ca = Math.cos(a90), sa = Math.sin(a90);
    for (const part of proofParts) for (const t of part.mesh.tris) for (const q of t.v) { const nx = q[0] * ca + q[2] * sa, nz = -q[0] * sa + q[2] * ca; q[0] = nx; q[2] = nz; }
  }
  writeColourGlb(path.join(outG, `${assetId}_dismembered.glb`), `${assetId}_dismembered_proof`, proofParts, { roughness: 0.78, generator: 'aether d-creatures proof' });
  fs.copyFileSync(path.join(outG, `${assetId}_dismembered.glb`), path.join(outL1, `${assetId}_dismembered.glb`));

  // ═════════════════════════════════════════════════════════════════════════════════════════
  // COLLIDERS + SCENE + METADATA
  // ═════════════════════════════════════════════════════════════════════════════════════════
  const colliders = [];
  const pushBox = (bones, opts = {}) => {
    const b = boxOf(bones); if (!b) return;
    let mn = b.mn.map((v, k) => v * S + (opts.pad?.[k] ?? 0.01) * -1), mx = b.mx.map((v, k) => v * S + (opts.pad?.[k] ?? 0.01));
    if (opts.yMin !== undefined) mn[1] = Math.max(mn[1], opts.yMin); if (opts.yMax !== undefined) mx[1] = Math.min(mx[1], opts.yMax);
    colliders.push({ type: 'box', center: mn.map((v, k) => +((v + mx[k]) / 2).toFixed(3)), size: mx.map((v, k) => +(mx[k] - mn[k]).toFixed(3)) });
  };
  pushBox(['Torso3', 'Torso2']);
  pushBox(['Back', 'Torso']);
  pushBox(['Neck3', 'Head'], { yMax: headColliderTop() });
  pushBox(['FrontShoulder.L', 'FrontUpperLeg.L', 'FrontLowerLeg.L', 'IKFrontLeg.L', 'FF.L']);
  pushBox(['FrontShoulder.R', 'FrontUpperLeg.R', 'FrontLowerLeg.R', 'IKFrontLeg.R', 'FF.R']);
  pushBox(['BackShoulder.L', 'BackLeg.L', 'BackUpperLeg.L', 'BackLowerLeg.L', 'IKBackLeg.L', 'FFB.L']);
  pushBox(['BackShoulder.R', 'BackLeg.R', 'BackUpperLeg.R', 'BackLowerLeg.R', 'IKBackLeg.R', 'FFB.R']);
  function headColliderTop() { const h = boxOf(['Head']); return h ? (h.mn[1] + 0.62 * h.size[1]) * S : undefined; }
  const tscn = () => {
    const shapes = colliders.map((c, i) => `[sub_resource type="BoxShape3D" id="BoxShape3D_${i}"]\nsize = Vector3(${c.size.join(', ')})\n`).join('\n');
    const cols = colliders.map((c, i) => `[node name="Collider${i}" type="CollisionShape3D" parent="StaticBody3D"]\ntransform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, ${c.center.join(', ')})\nshape = SubResource("BoxShape3D_${i}")\n`).join('\n');
    const rootName = assetId.split('_').map((s) => s[0].toUpperCase() + s.slice(1)).join('');
    return `[gd_scene load_steps=${colliders.length + 3} format=3]

[ext_resource type="PackedScene" path="res://assets/models/pairs/d-creatures/${assetId}/${assetId}_lod0.glb" id="1_lod0"]
[ext_resource type="PackedScene" path="res://assets/models/pairs/d-creatures/${assetId}/${assetId}_lod1.glb" id="2_lod1"]

${shapes}
[node name="${rootName}" type="Node3D"]

[node name="LOD0" parent="." instance=ExtResource("1_lod0")]

[node name="LOD1" parent="." instance=ExtResource("2_lod1")]
visibility_range_begin = 38.0

[node name="StaticBody3D" type="StaticBody3D" parent="."]

${cols}`;
  };
  const totalTris = info.bodyTris + info.glowTris;
  const dismember = {
    shrink_scale: CUT_SCALE,
    method: 'Scale each limb cut bone (plus the IK bones weighted to that paw) to shrink_scale on Skeleton3D; the limb collapses to the cut-bone origin(s) behind a stump cap welded to the parent bone. Spawn the matching static limb from *_limbs.glb at socket_local and give it a physics impulse.',
    note_godot: 'The pack clips contain scale tracks (value 1) for every joint, so an active AnimationPlayer overwrites a pose scale set once; set cut-bone scales after animation or strip/ignore the scale tracks.',
    limbs_glb: `res://assets/models/pairs/d-creatures/${assetId}/${assetId}_limbs.glb`,
    proof_glb: `res://assets/models/pairs/d-creatures/${assetId}/${assetId}_dismembered.glb`,
    limbs: {},
  };
  for (const [region, cut] of Object.entries(CUTS)) {
    const p = proof[region];
    dismember.limbs[region] = {
      cut_bones: cut.cutBones, parent_bone: cut.parentBone, cap_bone: CAPS[region].bone,
      socket_local: limbs[region].socket.map((x) => +x.toFixed(3)), triangles: limbs[region].mesh.tris.length,
      chain_max_collapsed_offset_m: p.chain_max, ik_paw_max_collapsed_offset_m: p.ik_max, ik_paw_speck_center: p.ik_center,
      distance_socket_to_ik_speck_m: p.dist, collapsed_verts: p.chain_verts + p.ik_verts, seam_verts: p.seam_verts,
      cap_radius_m: [CAPS[region].r1 * S, CAPS[region].r2 * S, Math.min(CAPS[region].r1, CAPS[region].r2) * S].map((x) => +x.toFixed(3)),
    };
  }
  const meta = {
    asset_id: assetId, name: `${cfg.label} (stage ${stage})`, kind: 'creature', species: speciesKey, stage,
    source: `ultimate animal pack/${cfg.src} (Quaternius, CC0) — original ${SKIN_JOINTS.length}-joint skeleton, skin weights and pack clips kept; no retarget, no remesh, no subdivision`,
    scale_applied: +S.toFixed(4), units: 'metres, +Y up, forward = +Z', pivot: 'ground between the paws/hooves, footprint centre',
    footprint: { width: +(info.mx[0] - info.mn[0]).toFixed(2), depth: +(info.mx[2] - info.mn[2]).toFixed(2), height: +(info.mx[1] - info.mn[1]).toFixed(2), note: 'bind-pose bounds incl. mutation pieces; body width/height without growths is smaller' },
    bounds_min: info.mn.map((v) => +v.toFixed(3)), bounds_max: info.mx.map((v) => +v.toFixed(3)),
    region_tag: cfg.region,
    material: { path: 'custom vertex-colour GLB (profile vcol) + one emissive accent material', materials: 2, emissive_primitive: `${speciesKey}_glow (crystals + eyes)`, emissive_factor: cfg.emissive },
    scene: `res://assets/models/pairs/d-creatures/${assetId}/${assetId}.tscn`,
    glb_lod0: `res://assets/models/pairs/d-creatures/${assetId}/${assetId}_lod0.glb`, glb_lod1: `res://assets/models/pairs/d-creatures/${assetId}/${assetId}_lod1.glb`,
    lod1_begin_distance_m: 38.0,
    triangles_lod0: totalTris, triangles_body: info.bodyTris, triangles_glow: info.glowTris, triangles_attachments: attTris, triangles_lod1: trisLod1,
    bones: SKIN_JOINTS.length,
    mutation_stage: { stage, scheme: ['touched: 3 scutes, 3-shard crystal, 1 tail scute, 1 scar', 'marked: 5 scutes, shoulder+rump+head crystals, rib plates, spurs, 2 scars', 'ascendant: 7 scutes, full crystal growths, 2 rib plates/side, hock spurs, 3 scars'][stage - 1] },
    colliders,
    clips: clipInfo,
    dismemberment: dismember,
  };
  const metaText = JSON.stringify(meta, null, 2) + '\n';
  fs.writeFileSync(path.join(outG, `${assetId}.json`), metaText); fs.writeFileSync(path.join(outL1, `${assetId}.json`), metaText);
  fs.writeFileSync(path.join(outG, `${assetId}.tscn`), tscn()); fs.copyFileSync(path.join(outG, `${assetId}.tscn`), path.join(outL1, `${assetId}.tscn`));
  console.log(`${assetId}: tris ${totalTris} (body ${info.bodyTris} / glow ${info.glowTris}; growth+caps ${attTris})  lod1 ${trisLod1 ?? '-'}  bones ${SKIN_JOINTS.length}  size ${(info.mx[0] - info.mn[0]).toFixed(2)} x ${(info.mx[1] - info.mn[1]).toFixed(2)} x ${(info.mx[2] - info.mn[2]).toFixed(2)} m  clips ${clips.map((c) => c.name).join(',')}`);
  return meta;
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// CLI
// ═════════════════════════════════════════════════════════════════════════════════════════════
fs.mkdirSync(L1_ROOT, { recursive: true }); fs.mkdirSync(GODOT_ROOT, { recursive: true });
const whichSp = argVal('--species', 'all');
const whichSt = argVal('--stage', 'all');
const speciesList = whichSp === 'all' ? Object.keys(SPECIES) : whichSp.split(',');
const stageList = whichSt === 'all' ? [1, 2, 3] : whichSt.split(',').map(Number);
const built = [];
for (const sp of speciesList) {
  if (!SPECIES[sp]) throw new Error(`unknown species ${sp}`);
  for (const st of stageList) built.push(buildAsset(SPECIES[sp], sp, st));
}
fs.writeFileSync(path.join(L1_ROOT, 'build_manifest.json'), JSON.stringify({ built: built.map((m) => ({ asset_id: m.asset_id, triangles_lod0: m.triangles_lod0, triangles_lod1: m.triangles_lod1, footprint: m.footprint, clips: Object.keys(m.clips) })) }, null, 2) + '\n');
