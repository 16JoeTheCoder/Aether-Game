#!/usr/bin/env node
// build_petrel.mjs — PETREL, an original storm-seabird flight suit, on the exact 65-joint UAL skeleton (rig-ref/humanoid_base.glb).
//
// Output: models/petrel/raw.glb with skinned meshes Petrel_Body, MkI_ScrapPlates, MkII_ShoulderPods and
// Omega_WingFlaps_ChestAperture, 9 sockets under their joints, and 14 clips copied from UAL1/UAL2.
// Vertex colors only. The left half is modeled in the T-pose (+X = character left, +Z = front) and mirrored.
//
// Usage (from ASSETS): node tools/asset-pipeline/build_petrel.mjs      -> raw.glb + petrel_lod0/1/2.glb
// gltfpack cannot simplify many small hard-edged plates, so each LOD is generated at its own mesh detail and
// then passed through lod.mjs (frozen gltfpack flags) at ratio 1.0. Do not run lod.mjs on raw.glb by hand.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readGlb, writeGlb, getAccessorRows } from './lib/glb.mjs';
import { qFromAxisAngle, qMul, qNormalize } from './lib/rig.mjs';
import { Model, Surface, add, cross, dot, hex, mul, norm, sub } from './lib/meshkit.mjs';

const ASSETS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC_ANIM = path.join(ASSETS, 'fresh untouched assets', 'Character Animations + Rig');
const OUT_DIR = path.join(ASSETS, 'models', 'petrel');
const LEVELS = [{ detail: 0.5, simple: false }, { detail: 0.48, simple: true }, { detail: 0.24, simple: true }];

const run = (args) => {
  const r = spawnSync(process.execPath, args, { cwd: ASSETS, stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status ?? 1);
};
if (!process.argv.includes('--level')) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'petrel_'));
  const lodTool = path.join(ASSETS, 'tools', 'asset-pipeline', 'lod.mjs');
  LEVELS.forEach((_, level) => {
    const source = level === 0 ? path.join(OUT_DIR, 'raw.glb') : path.join(tmp, `source${level}.glb`);
    run([fileURLToPath(import.meta.url), '--level', String(level), '--out', source]);
    run([lodTool, '--in', source, '--id', 'packed', '--out-dir', tmp, '--ratios', '1.0']);
    fs.copyFileSync(path.join(tmp, 'packed_lod0.glb'), path.join(OUT_DIR, `petrel_lod${level}.glb`));
  });
  fs.rmSync(tmp, { recursive: true });
  process.exit(0);
}
const LEVEL = LEVELS[Number(process.argv[process.argv.indexOf('--level') + 1])];
const OUT = path.resolve(process.argv[process.argv.indexOf('--out') + 1]);

// game clip -> [library, source clip, edit]; see ASSET_AUDIT.md section 2. Two flight clips differ from its
// suggestion because the suggested sources read as a jump and a crouched lunge, not as flight:
//   window/duration = ping-pong a slice of the source into a seamless loop; pitch = lean the pelvis forward
//   (degrees); lift = raise the pelvis (m) so a prone source stays at standing hip height.
const CLIPS = {
  idle_grounded: [1, 'Idle_Loop'],
  run_sprint: [1, 'Sprint_Loop'],
  mortal_sprint: [1, 'Jog_Fwd_Loop'],
  hover_idle: [2, 'Idle_Shield_Loop'],
  flight_cruise: [1, 'Jump_Loop', { pitch: 32 }],
  flight_boost: [1, 'Swim_Fwd_Loop', { window: [0.36, 0.54], duration: 1.2, lift: 0.95 }],
  repulsor_aim_r: [1, 'Pistol_Aim_Neutral'],
  repulsor_dual_fire: [1, 'Pistol_Shoot'],
  keelbeam_brace: [1, 'Spell_Simple_Shoot'],
  slam_dive: [2, 'NinjaJump_Start'],
  slam_impact_pose: [2, 'NinjaJump_Land'],
  air_brake_flip: [1, 'Roll'],
  stall_tumble: [2, 'Hit_Knockback'],
  aerial_exec_grab: [2, 'Melee_Hook'],
};

// Petrel palette is PAINT CLASSES decoded by hero_armor.gdshader, not literal colours:
//   NAVY/NAVY_D  blue-dominant  -> primary paint  (kit primary, red #b32024)
//   BONE/BONE_D  mid r/b ratio  -> accent paint   (kit accent, gold #e2b43c)
//   GLOW/GLOW_HOT high red, low blue -> lantern emission (kit emissive, cyan-white #9fe8ff)
//   DARK/GUN/STEEL bare metal joints, undersuit and trim (recolour-independent)
const NAVY = hex('#24486e'), NAVY_D = hex('#152b46'), BONE = hex('#d8d0ba'), BONE_D = hex('#8d8877');
const DARK = hex('#191d24'), GUN = hex('#3a424d'), STEEL = hex('#8b98a8');
const GLOW = hex('#ff8a2b'), GLOW_HOT = hex('#ffdca0'), AMBER = hex('#18e0ff');
const RUST = hex('#8a4a22'), SCRAP = hex('#6f6a62'), SCRAP_D = hex('#47433e');

const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], NY = [0, -1, 0], NZ = [0, 0, -1];

// ---------------------------------------------------------------------------------------------
// Body surfaces: t is absolute (world y or x) for the torso, or distance from the joint for limbs.
// ---------------------------------------------------------------------------------------------
const TORSO = new Surface([0, 0, -0.008], Y, Z, X, [
  [0.83, 0.07, 0.07, 0.08, 2.4], [0.88, 0.125, 0.095, 0.115, 2.4], [0.95, 0.142, 0.1, 0.122, 2.4], [1.02, 0.126, 0.098, 0.104, 2.4],
  [1.09, 0.112, 0.098, 0.092, 2.4], [1.16, 0.124, 0.108, 0.1, 2.5], [1.24, 0.152, 0.13, 0.122, 2.6], [1.33, 0.176, 0.152, 0.142, 2.7],
  [1.41, 0.178, 0.148, 0.146, 2.6], [1.47, 0.148, 0.112, 0.126, 2.4], [1.51, 0.095, 0.072, 0.092, 2.2], [1.53, 0.072, 0.056, 0.074, 2],
]);
// Helmet: an egg-free skull, chin to temple by hand, then an analytic dome so the crown stays round at any row count.
const DOME_Y = 1.748, DOME_H = 0.104;
const HELM = new Surface([0, 0, -0.005], Y, Z, X, [
  [1.548, 0.054, 0.046, 0.056, 2.0], [1.572, 0.063, 0.070, 0.066, 2.1], [1.596, 0.070, 0.089, 0.076, 2.3], [1.625, 0.078, 0.096, 0.088, 2.4],
  [1.665, 0.086, 0.098, 0.098, 2.4], [1.708, 0.091, 0.100, 0.105, 2.35], [DOME_Y, 0.093, 0.101, 0.108, 2.3],
  ...[0.3, 0.5, 0.66, 0.79, 0.89, 0.95, 0.985, 1].map((k) => {
    const r = Math.max(0.02, (1 - k ** 2.25) ** (1 / 2.25));
    return [DOME_Y + DOME_H * k, 0.093 * r, 0.101 * r, 0.108 * r, 2.3 - 0.3 * k];
  }),
]);
const NECK = new Surface([0, 0, -0.012], Y, Z, X, [[1.47, 0.066, 0.058, 0.066], [1.52, 0.058, 0.053, 0.058], [1.6, 0.055, 0.052, 0.056]]);
const THIGH = new Surface([0.089, 0.932, 0.001], NY, Z, X, [
  [-0.05, 0.05, 0.06, 0.07, 2.2], [0, 0.074, 0.086, 0.09, 2.3], [0.1, 0.08, 0.092, 0.092, 2.4], [0.24, 0.07, 0.08, 0.078, 2.4], [0.34, 0.06, 0.067, 0.064, 2.3], [0.4, 0.054, 0.06, 0.058, 2.2],
]);
const SHIN = new Surface([0.089, 0.532, -0.001], norm([0, -0.428, -0.035]), norm(cross(X, norm([0, -0.428, -0.035]))).map((v) => -v), X, [
  [-0.02, 0.05, 0.056, 0.055, 2.2], [0.04, 0.058, 0.066, 0.066, 2.4], [0.12, 0.065, 0.069, 0.082, 2.4], [0.21, 0.062, 0.064, 0.08, 2.4], [0.31, 0.052, 0.057, 0.06, 2.4], [0.37, 0.058, 0.064, 0.064, 2.5], [0.42, 0.06, 0.068, 0.066, 2.5],
]);
const FOOT = new Surface([0.092, 0.018, 0], Z, Y, X, [
  [-0.105, 0.036, 0.045, 0.016, 3], [-0.08, 0.046, 0.075, 0.018, 3], [-0.03, 0.05, 0.095, 0.018, 3], [0.03, 0.052, 0.08, 0.018, 3], [0.08, 0.056, 0.058, 0.018, 3], [0.12, 0.057, 0.046, 0.018, 3], [0.17, 0.052, 0.036, 0.018, 3], [0.205, 0.036, 0.022, 0.016, 2.6],
]);
const PAULDRON = new Surface([0.135, 1.449, -0.066], X, Y, Z, [
  [0, 0.05, 0.05, 0.04, 2.2], [0.02, 0.08, 0.074, 0.062, 2.4], [0.065, 0.1, 0.092, 0.078, 2.4], [0.11, 0.1, 0.09, 0.08, 2.4], [0.155, 0.084, 0.076, 0.07, 2.4], [0.175, 0.066, 0.06, 0.056, 2.3],
]);
const UPARM = new Surface([0.192, 1.441, -0.066], X, Y, Z, [[0, 0.054, 0.052, 0.05], [0.1, 0.055, 0.052, 0.052, 2.3], [0.17, 0.052, 0.049, 0.05, 2.3], [0.235, 0.044, 0.042, 0.042, 2.2]]);
const FOREARM = new Surface([0.466, 1.441, -0.068], X, Y, Z, [
  [0.02, 0.042, 0.042, 0.042, 2.2], [0.06, 0.058, 0.055, 0.055, 2.5], [0.13, 0.064, 0.06, 0.06, 2.6], [0.2, 0.056, 0.052, 0.053, 2.6], [0.235, 0.054, 0.05, 0.051, 2.6], [0.262, 0.056, 0.051, 0.052, 2.6],
]);
const S3 = 'spine_03';

const spineBlend = (p) => {
  const stops = [['pelvis', 1.0], ['spine_01', 1.09], ['spine_02', 1.18], ['spine_03', 1.28]];
  if (p[1] <= stops[0][1]) return [['pelvis', 1]];
  for (let i = 0; i < 3; i += 1) {
    const [a, b] = [stops[i], stops[i + 1]];
    if (p[1] <= b[1]) { const w = (p[1] - a[1]) / (b[1] - a[1]); return [[a[0], 1 - w], [b[0], w]]; }
  }
  return [['spine_03', 1]];
};

// ---- Helmet ---------------------------------------------------------------------------------------
const bell = (v) => Math.exp(-v * v);
const ramp = (v, a, b) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const pick = (table, v) => { // linear table lookup, rows [key, value] with rising keys
  let i = 0;
  while (i + 2 < table.length && v > table[i + 1][0]) i += 1;
  const [[a, p], [b, q]] = [table[i], table[i + 1]];
  return p + (q - p) * Math.max(0, Math.min(1, (v - a) / (b - a)));
};
// Half width of the gold mask over its height: squared chin, drawn-in cheeks, wide temples, clipped brow corners.
const MASK_W = [[1.590, 0.030], [1.606, 0.040], [1.640, 0.047], [1.672, 0.055], [1.694, 0.069], [1.728, 0.074], [1.752, 0.070], [1.774, 0.056], [1.790, 0.040]];
const BROW = (x) => 1.7165 + 0.19 * x; // underside of the brow: low at the nose, rising to the temple

/** Relief of the mask in metres, x = distance from the middle. */
function relief(x, y) {
  const eye = ramp(x, 0.008, 0.016) * (1 - ramp(x, 0.056, 0.066));
  return -0.0085 * eye * bell((y - BROW(x) + 0.009) / 0.0095)
    + 0.0065 * bell((y - BROW(x) - 0.009) / 0.0085) * (1 - ramp(x, 0.05, 0.072))
    + 0.0060 * bell(x / 0.0095) * ramp(y, 1.650, 1.668) * (1 - ramp(y, 1.700, 1.726))
    + 0.0040 * bell((y - 1.692) / 0.011) * bell((x - 0.044) / 0.018)
    - 0.0050 * bell((y - 1.660) / 0.014) * bell((x - 0.042) / 0.013)
    + 0.0035 * bell((y - 1.653) / 0.008) * bell(x / 0.026)
    - 0.0035 * bell((y - 1.6385) / 0.0065) * bell(x / 0.030)
    + 0.0080 * bell((y - 1.612) / 0.014) * bell(x / 0.030);
}

/** Point on the mask; `off` lifts it along the helmet's own surface. */
function maskPoint(x, y, off) {
  let lo = 0, hi = 90;
  for (let i = 0; i < 22; i += 1) { const mid = (lo + hi) / 2; if (HELM.raw(mid, y)[0] < Math.abs(x)) lo = mid; else hi = mid; }
  const p = HELM.point(lo, y, 0.0055 + off);
  return [Math.sign(x) * p[0] || 0, p[1], p[2] + relief(Math.abs(x), y)];
}

function buildHelmet(m) {
  const [rows, cols, around] = LEVEL.simple ? (LEVEL.detail < 0.3 ? [9, 8, 14] : [18, 12, 22]) : [40, 26, 40];
  // Shell. It sinks behind the mask so the eye sockets have room.
  const ys = [1.548, 1.572, 1.596, 1.625, 1.665, 1.708, DOME_Y];
  const crown = LEVEL.simple ? 4 : 9;
  for (let i = 1; i <= crown; i += 1) ys.push(DOME_Y + DOME_H * Math.sin((i / crown) * Math.PI * 0.5));
  const shell = (i, y) => {
    const u = (i / around) * 360;
    const [x, , z] = HELM.raw(u, y);
    const inside = z > 0 ? Math.min(pick(MASK_W, y) - Math.abs(x), (1.788 - y) * 1.2, (y - 1.590) * 1.5) : -1;
    return HELM.point(u, y, -0.018 * ramp(inside, 0.004, 0.016));
  };
  m.begin('Head');
  for (let j = 0; j + 1 < ys.length; j += 1) for (let i = 0; i < around; i += 1) {
    const u = ((i + 0.5) / around) * 360, y = (ys[j] + ys[j + 1]) / 2;
    m.face([shell(i, ys[j]), shell(i + 1, ys[j]), shell(i + 1, ys[j + 1]), shell(i, ys[j + 1])], y < 1.585 ? DARK : NAVY, HELM.outward(u, y));
  }
  m.face(Array.from({ length: around }, (_, i) => shell(i, ys.at(-1))), NAVY, Y);
  m.face(Array.from({ length: around }, (_, i) => shell(i, ys[0])), DARK, NY);

  // Mask: one relief surface, a dark wall down to the shell and a dark seam round it.
  const at = (s, r, off, grow = 0) => {
    const y = (1.590 + 0.012 * s * s - grow) + (0.198 - 0.022 * s * s + 2 * grow) * r;
    return maskPoint(s * (pick(MASK_W, y) + grow), y, off);
  };
  m.begin('Head');
  for (let j = 0; j < rows; j += 1) for (let i = 0; i < cols; i += 1) {
    const [s0, s1, r0, r1] = [(i / cols) * 2 - 1, ((i + 1) / cols) * 2 - 1, j / rows, (j + 1) / rows];
    m.face([at(s0, r0, 0), at(s1, r0, 0), at(s1, r1, 0), at(s0, r1, 0)], BONE, Z);
  }
  const rim = [];
  for (let i = 0; i < cols; i += 1) rim.push([(i / cols) * 2 - 1, 0]);
  for (let j = 0; j < rows; j += 1) rim.push([1, j / rows]);
  for (let i = cols; i > 0; i -= 1) rim.push([(i / cols) * 2 - 1, 1]);
  for (let j = rows; j > 0; j -= 1) rim.push([-1, j / rows]);
  const middle = [0, 1.695, 0.06];
  m.begin('Head');
  rim.forEach((a, i) => {
    const b = rim[(i + 1) % rim.length];
    const out = sub(mul(add(at(...a, 0), at(...b, 0)), 0.5), middle);
    m.face([at(...a, 0), at(...b, 0), at(...b, -0.012), at(...a, -0.012)], BONE_D, out);
    if (!LEVEL.simple) m.face([at(...a, -0.0035), at(...b, -0.0035), at(...b, -0.0035, 0.0032), at(...a, -0.0035, 0.0032)], DARK, add(out, [0, 0, 0.05]));
  });

  // Decals that follow the relief: eye slits, the mouth seam and two jaw seams. corners run round the quad.
  const decal = (corners, off, color, n, k = 1) => {
    m.begin('Head');
    const q = (a, b) => [0, 1].map((k) => (corners[0][k] * (1 - a) + corners[1][k] * a) * (1 - b) + (corners[3][k] * (1 - a) + corners[2][k] * a) * b);
    for (let j = 0; j < k; j += 1) for (let i = 0; i < n; i += 1) {
      const pts = [[i / n, j / k], [(i + 1) / n, j / k], [(i + 1) / n, (j + 1) / k], [i / n, (j + 1) / k]].map(([a, b]) => maskPoint(...q(a, b), off));
      m.face(pts, color, Z);
    }
  };
  for (const s of [-1, 1]) {
    const eye = (g) => [[0.0135 - g, 1.7085 - g], [0.0585 + g, 1.7150 - g], [0.0605 + g, 1.7255 + g], [0.0150 - g, 1.7160 + g]].map(([x, y]) => [x * s, y]);
    decal(eye(0.0028), 0.0012, DARK, LEVEL.simple ? 2 : 6, LEVEL.simple ? 1 : 4);
    decal(eye(0), LEVEL.simple ? 0.0062 : 0.0032, GLOW_HOT, LEVEL.simple ? 2 : 6, LEVEL.simple ? 1 : 3);
    if (LEVEL.simple) continue;
    decal([[0, 1.6372], [0.027, 1.6372], [0.027, 1.6398], [0, 1.6398]].map(([x, y]) => [x * s, y]), 0.0012, DARK, 4);
    decal([[0.0255, 1.6385], [0.033, 1.604], [0.0355, 1.604], [0.0280, 1.6398]].map(([x, y]) => [x * s, y]), 0.0012, DARK, 5);
  }
}

function buildBody() {
  const m = new Model(LEVEL.detail, LEVEL.simple);
  // ---- centre-line parts ----
  m.begin(spineBlend).skin(TORSO, 0.84, 1.525, (u, t) => (Math.floor(t * 40) % 2 ? DARK : GUN), { segs: 30, rows: 24 });
  m.begin('neck_01').skin(NECK, 1.47, 1.6, (u, t) => (t > 1.545 ? DARK : GUN), { segs: 16, rows: 8 });
  buildHelmet(m);
  // armoured gorget: three stacked rings between collar and jaw
  for (const [y, r] of [[1.521, 0.073], [1.538, 0.070], [1.555, 0.067]]) m.begin('neck_01').lathe([0, y, -0.012], Y, [[0, r - 0.010, DARK], [0.002, r, GUN], [0.011, r, GUN], [0.0145, r - 0.010, DARK]], 32);

  // round glowing chest reactor: dark housing, steel bezel, concentric cyan-white lens
  const reactorZ = TORSO.point(0, 1.372)[2];
  m.begin(S3).lathe([0, 1.372, reactorZ - 0.004], Z, [
    [0, 0.068, DARK], [0.006, 0.072, GUN], [0.012, 0.068, STEEL], [0.017, 0.061, DARK], [0.019, 0.054, GLOW],
    [0.023, 0.048, GLOW], [0.027, 0.038, GLOW_HOT], [0.025, 0.014, GLOW_HOT], [0.023, 0, GLOW_HOT],
  ], 22);
  // sternum, collar, spine ridge, belt, cod plate
  for (let i = 0; i < 8; i += 1) m.begin(S3).wrap(TORSO, [[i * 45 + 2, 1.522], [i * 45 + 43, 1.522], [i * 45 + 43, 1.496], [i * 45 + 2, 1.496]], 0.012, i % 4 === 0 ? BONE_D : NAVY_D, { nu: 4, nt: 1, bevel: 0.08 });
  for (let i = 0; i < 9; i += 1) {
    const y = 1.06 + i * 0.045;
    m.begin((p) => spineBlend([0, y, 0])).wrap(TORSO, [[170, y + 0.017], [190, y + 0.017], [188, y - 0.017], [172, y - 0.017]], 0.02, i % 2 ? GUN : NAVY_D, { nu: 2, nt: 1, bevel: 0.15 });
  }
  m.begin('pelvis').wrap(TORSO, [[-12, 1.045], [12, 1.045], [9, 0.985], [-9, 0.985]], 0.02, BONE_D, { nu: 3, nt: 2, bevel: 0.12 });
  m.begin('pelvis').wrap(TORSO, [[-24, 0.978], [24, 0.978], [16, 0.85], [-16, 0.85]], 0.014, NAVY, { nu: 5, nt: 4, bevel: 0.08 });
  m.begin('pelvis').wrap(TORSO, [[160, 0.99], [200, 0.99], [196, 0.87], [164, 0.87]], 0.014, NAVY_D, { nu: 4, nt: 4, bevel: 0.08 });

  // ---- left half, mirrored at the end ----
  const from = m.faces.length;
  m.begin('Head').wrap(HELM, [[70, 1.742], [152, 1.742], [146, 1.800], [78, 1.800]], 0.0045, NAVY, { nu: 10, nt: 5, bevel: 0.06 });
  // helmet sides: jaw guard from the ear to the chin, temple plate, nape plate and the ear disc
  m.begin('Head').wrap(HELM, [[51, 1.664], [97, 1.668], [104, 1.586], [37, 1.580]], 0.0075, NAVY, { nu: 9, nt: 5, bevel: 0.07 });
  m.begin('Head').wrap(HELM, [[116, 1.690], [172, 1.690], [172, 1.592], [122, 1.598]], 0.006, NAVY_D, { nu: 8, nt: 5, bevel: 0.07 });
  m.begin('Head').lathe([0.084, 1.694, -0.010], X, [
    [0, 0.031, DARK], [0.008, 0.031, NAVY_D], [0.013, 0.027, BONE], [0.0145, 0.019, DARK], [0.012, 0.0185, GUN], [0.0155, 0.009, STEEL], [0.0165, 0, STEEL],
  ], 32);

  // chest: red pecs and flanks, dark shoulder yoke, gold-trimmed collar, back plates
  for (let r = 0; r < 5; r += 1) {
    const y = 1.462 - r * 0.05;
    m.begin(S3).wrap(TORSO, [[17 - r, y + 0.016], [60, y + 0.024], [52, y - 0.05], [12 - r, y - 0.036]], 0.024 - r * 0.0025, r % 2 ? NAVY_D : NAVY, { nu: 5, nt: 2, bevel: 0.1 });
    m.begin(S3).wrap(TORSO, [[58, y + 0.024], [106, y + 0.012], [98, y - 0.044], [50, y - 0.05]], 0.021 - r * 0.002, r % 2 ? NAVY : NAVY_D, { nu: 5, nt: 2, bevel: 0.1 });
  }
  m.begin(S3).wrap(TORSO, [[112, 1.462], [167, 1.476], [166, 1.345], [114, 1.328]], 0.02, NAVY, { nu: 6, nt: 6, bevel: 0.06 });
  m.begin(S3).wrap(TORSO, [[118, 1.318], [166, 1.335], [164, 1.235], [112, 1.235]], 0.015, NAVY_D, { nu: 5, nt: 4, bevel: 0.07 });
  m.begin(S3).wrap(TORSO, [[108, 1.49], [166, 1.494], [166, 1.482], [108, 1.47]], 0.012, GUN, { nu: 5, nt: 1, bevel: 0.08 });
  // dorsal thruster nozzle, recessed cyan
  const nozzle = TORSO.point(148, 1.41, 0.014);
  m.begin(S3).lathe(nozzle, norm([0.25, -0.35, -1]), [[0, 0.03, GUN], [0.026, 0.026, STEEL], [0.03, 0.021, DARK], [0.016, 0.016, GLOW], [0.018, 0, GLOW_HOT]], 14);

  // abdomen: segmented red abs + obliques follow the spine, dark gaps between plates
  [[1.188, 1.142, 'spine_02'], [1.134, 1.092, 'spine_01'], [1.084, 1.05, 'spine_01']].forEach(([hi, lo, bone], i) => {
    m.begin(bone).wrap(TORSO, [[4, hi], [37 - i * 3, hi], [34 - i * 3, lo], [4, lo]], 0.011, i % 2 ? NAVY_D : NAVY, { nu: 4, nt: 2, bevel: 0.11 });
    m.begin(bone).wrap(TORSO, [[43 - i * 3, hi], [94, hi + 0.012], [94, lo + 0.006], [40 - i * 3, lo]], 0.009, i % 2 ? GUN : NAVY_D, { nu: 5, nt: 2, bevel: 0.1 });
    m.begin(bone).wrap(TORSO, [[102, hi + 0.01], [164, hi], [164, lo], [102, lo + 0.005]], 0.009, i % 2 ? NAVY_D : GUN, { nu: 5, nt: 2, bevel: 0.1 });
  });
  m.begin('pelvis').wrap(TORSO, [[16, 1.038], [92, 1.038], [92, 0.998], [14, 0.992]], 0.013, NAVY, { nu: 7, nt: 2, bevel: 0.08 });
  m.begin('pelvis').wrap(TORSO, [[98, 1.038], [170, 1.038], [170, 1.0], [98, 0.998]], 0.013, NAVY_D, { nu: 6, nt: 2, bevel: 0.08 });
  m.begin('pelvis').wrap(TORSO, [[66, 0.99], [118, 0.99], [112, 0.905], [76, 0.905]], 0.022, NAVY, { nu: 5, nt: 4, bevel: 0.08 });
  m.begin('pelvis').wrap(TORSO, [[122, 0.99], [158, 0.99], [160, 0.885], [128, 0.89]], 0.012, NAVY_D, { nu: 4, nt: 4, bevel: 0.08 });

  // leg
  m.begin('thigh_l').sphere([0.089, 0.925, 0], [0.078, 0.07, 0.088], DARK, 14, 8);
  m.begin('thigh_l').skin(THIGH, -0.01, 0.4, (u, t) => (t > 0.36 ? GUN : DARK), { segs: 16, rows: 8 });
  // thigh: gold front panel, red outer/back shell, dark inner joint, gold-trimmed knee
  m.begin('thigh_l').wrap(THIGH, [[-52, 0.05], [48, 0.03], [44, 0.3], [-40, 0.3]], 0.016, BONE, { nu: 7, nt: 7, bevel: 0.06 });
  m.begin('thigh_l').wrap(THIGH, [[54, 0.045], [118, 0.05], [108, 0.31], [50, 0.31]], 0.012, NAVY, { nu: 5, nt: 6, bevel: 0.08 });
  m.begin('thigh_l').wrap(THIGH, [[124, 0.075], [214, 0.085], [204, 0.31], [116, 0.31]], 0.014, NAVY_D, { nu: 7, nt: 6, bevel: 0.06 });
  m.begin('thigh_l').wrap(THIGH, [[222, 0.1], [300, 0.09], [312, 0.3], [214, 0.31]], 0.009, GUN, { nu: 6, nt: 5, bevel: 0.07 });
  m.begin('thigh_l').wrap(THIGH, [[-60, 0.315], [60, 0.315], [54, 0.358], [-54, 0.358]], 0.018, BONE_D, { nu: 7, nt: 2, bevel: 0.09 });
  m.begin('calf_l').sphere([0.089, 0.532, 0], [0.052, 0.054, 0.058], GUN, 14, 8);
  m.begin('calf_l').skin(SHIN, 0, 0.425, DARK, { segs: 16, rows: 9 });
  m.begin('calf_l').wrap(SHIN, [[-34, -0.018], [34, -0.018], [30, 0.066], [-30, 0.066]], 0.028, NAVY, { nu: 5, nt: 4, bevel: 0.12 });
  m.begin('calf_l').wrap(SHIN, [[-48, 0.078], [48, 0.078], [38, 0.33], [-38, 0.33]], 0.016, NAVY, { nu: 7, nt: 8, bevel: 0.05 });
  m.begin('calf_l').wrap(SHIN, [[-7, 0.1], [7, 0.1], [5, 0.32], [-5, 0.32]], 0.0215, BONE_D, { nu: 1, nt: 6, bevel: 0.12 });
  m.begin('calf_l').wrap(SHIN, [[55, 0.07], [112, 0.06], [106, 0.31], [46, 0.32]], 0.012, NAVY_D, { nu: 4, nt: 6, bevel: 0.08 });
  m.begin('calf_l').wrap(SHIN, [[118, 0.05], [242, 0.05], [230, 0.3], [130, 0.3]], 0.015, NAVY_D, { nu: 8, nt: 7, bevel: 0.05 });
  m.begin('calf_l').wrap(SHIN, [[250, 0.07], [306, 0.07], [314, 0.32], [238, 0.31]], 0.01, GUN, { nu: 4, nt: 6, bevel: 0.08 });
  for (let i = 0; i < 4; i += 1) m.begin('calf_l').wrap(SHIN, [[i * 90 + 3, 0.338], [i * 90 + 87, 0.338], [i * 90 + 87, 0.41], [i * 90 + 3, 0.41]], 0.015, i % 2 ? NAVY_D : NAVY, { nu: 6, nt: 3, bevel: 0.07 });
  for (const s of [-1, 1]) { // calf boosters
    const c = add(SHIN.point(180 + s * 27, 0.27, 0.016), [0, 0, 0]);
    m.begin('calf_l').lathe(c, norm([0, -0.86, -0.5]), [[-0.03, 0.006, GUN], [-0.012, 0.018, STEEL], [0.026, 0.019, BONE], [0.029, 0.014, DARK], [0.017, 0.012, GLOW], [0.019, 0, GLOW_HOT]], 12);
  }
  // boot
  m.begin('foot_l').sphere([0.089, 0.1, -0.033], [0.05, 0.045, 0.054], GUN, 12, 7);
  m.begin('foot_l').skin(FOOT, -0.105, 0.112, (u) => (Math.abs(((u + 180) % 360) - 180) > 100 ? GUN : DARK), { segs: 20, rows: 9 });
  m.begin('foot_l').wrap(FOOT, [[-58, 0.012], [58, 0.012], [62, 0.1], [-62, 0.1]], 0.012, NAVY, { nu: 7, nt: 4, bevel: 0.08 });
  m.begin('foot_l').wrap(FOOT, [[58, -0.092], [100, -0.098], [100, 0.1], [66, 0.1]], 0.01, NAVY_D, { nu: 3, nt: 6, bevel: 0.08 });
  m.begin('foot_l').wrap(FOOT, [[-100, -0.098], [-58, -0.092], [-66, 0.1], [-100, 0.1]], 0.01, NAVY_D, { nu: 3, nt: 6, bevel: 0.08 });
  m.begin('foot_l').box([0.092, 0.05, -0.108], [0.03, 0.034, 0.014], 0.008, NAVY);
  m.begin('foot_l').lathe([0.092, 0.006, -0.035], NY, [[0, 0.036, STEEL], [0.005, 0.034, STEEL], [0.006, 0.028, GLOW], [0.004, 0.014, GLOW_HOT], [0.004, 0, GLOW_HOT]], 16);
  m.begin('ball_l').skin(FOOT, 0.112, 0.205, (u) => (Math.abs(((u + 180) % 360) - 180) > 100 ? GUN : DARK), { segs: 20, rows: 5 });
  m.begin('ball_l').wrap(FOOT, [[-74, 0.118], [74, 0.118], [66, 0.196], [-66, 0.196]], 0.012, NAVY, { nu: 8, nt: 4, bevel: 0.08 });
  m.begin('ball_l').lathe([0.092, 0.003, 0.14], NY, [[0, 0.022, STEEL], [0.003, 0.016, GLOW], [0.003, 0, GLOW_HOT]], 12);

  // arm
  m.begin('clavicle_l').sphere([0.165, 1.44, -0.055], [0.055, 0.056, 0.066], DARK, 14, 8);
  m.begin('upperarm_l').skin(PAULDRON, 0.004, 0.175, DARK, { segs: 18, rows: 7 });
  // shoulders: solid rounded red pauldron with a dark rim (no feathers)
  m.begin('upperarm_l').wrap(PAULDRON, [[-86, 0.008], [86, 0.008], [72, 0.168], [-72, 0.168]], 0.030, NAVY_D, { nu: 9, nt: 6, bevel: 0.07 });
  m.begin('upperarm_l').wrap(PAULDRON, [[-58, 0.026], [58, 0.026], [46, 0.130], [-46, 0.130]], 0.042, NAVY, { nu: 7, nt: 4, bevel: 0.10 });
  m.begin('upperarm_l').wrap(PAULDRON, [[-78, 0.112], [78, 0.112], [64, 0.166], [-64, 0.166]], 0.034, GUN, { nu: 7, nt: 2, bevel: 0.10 });
  m.begin('upperarm_l').skin(UPARM, 0.1, 0.245, DARK, { segs: 14, rows: 5 });
  for (const [u0, u1, c] of [[-70, 70, NAVY], [76, 166, NAVY_D], [172, 284, GUN]]) m.begin('upperarm_l').wrap(UPARM, [[u0, 0.128], [u1, 0.128], [u1, 0.226], [u0, 0.226]], 0.01, c, { nu: 6, nt: 3, bevel: 0.08 });
  m.begin('lowerarm_l').sphere([0.466, 1.441, -0.069], 0.045, GUN, 14, 8);
  m.begin('lowerarm_l').skin(FOREARM, 0.02, 0.262, DARK, { segs: 16, rows: 7 });
  // gauntlet: gold front panel, red outer shell, dark inner joint, gold-cuffed wrist (no fins)
  m.begin('lowerarm_l').wrap(FOREARM, [[-64, 0.05], [64, 0.05], [58, 0.205], [-58, 0.205]], 0.015, BONE, { nu: 7, nt: 6, bevel: 0.06 });
  m.begin('lowerarm_l').wrap(FOREARM, [[72, 0.055], [156, 0.06], [152, 0.205], [66, 0.205]], 0.013, NAVY, { nu: 5, nt: 5, bevel: 0.07 });
  m.begin('lowerarm_l').wrap(FOREARM, [[164, 0.065], [288, 0.055], [294, 0.205], [160, 0.205]], 0.012, NAVY_D, { nu: 7, nt: 5, bevel: 0.06 });
  for (let i = 0; i < 4; i += 1) m.begin('lowerarm_l').wrap(FOREARM, [[i * 90 + 3, 0.212], [i * 90 + 87, 0.212], [i * 90 + 87, 0.257], [i * 90 + 3, 0.257]], 0.014, i % 2 ? BONE : NAVY, { nu: 5, nt: 2, bevel: 0.08 });

  // hand: glove, back plate, palm repulsor
  m.begin('hand_l').sphere([0.741, 1.441, -0.066], [0.03, 0.03, 0.036], GUN, 12, 7);
  m.begin('hand_l').box([0.803, 1.441, -0.069], [0.053, 0.018, 0.045], 0.012, DARK);
  m.begin('hand_l').box([0.8, 1.461, -0.069], [0.045, 0.007, 0.038], 0.005, NAVY);
  m.begin('hand_l').box([0.8, 1.469, -0.069], [0.024, 0.004, 0.012], 0.003, BONE);
  m.begin('hand_l').lathe([0.8, 1.425, -0.067], NY, [[0, 0.031, STEEL], [0.006, 0.028, BONE], [0.008, 0.022, GLOW], [0.006, 0.012, GLOW_HOT], [0.007, 0, GLOW_HOT]], 16);
  return { m, from };
}

/** Finger segments need the real joint positions, so they are added from the rig. */
function addFingers(m, joint) {
  for (const f of ['index', 'middle', 'ring', 'pinky', 'thumb']) {
    for (let i = 1; i <= 3; i += 1) {
      const bone = `${f}_0${i}_l`;
      const a = joint.get(bone), b = joint.get(i === 3 ? `${f}_04_leaf_l` : `${f}_0${i + 1}_l`);
      const d = norm(sub(b, a)), len = Math.hypot(...sub(b, a));
      const side = norm(cross(Math.abs(d[1]) > 0.9 ? X : Y, d)), up = cross(d, side);
      const r = (f === 'thumb' ? 0.0125 : f === 'pinky' ? 0.0088 : 0.0102) * (1 - 0.08 * i);
      m.begin(bone).box(add(a, mul(d, len * 0.5)), [r, r, len * 0.52], r * 0.4, i === 3 ? GUN : DARK, [side, up, d]);
      if (i < 3 && !LEVEL.simple) m.begin(bone).box(add(add(a, mul(d, len * 0.5)), mul(up, r * 0.75)), [r * 0.92, r * 0.5, len * 0.36], r * 0.25, i === 2 ? BONE : NAVY, [side, up, d]);
    }
  }
}

function bolt(m, S, u, t, off, r = 0.0065) {
  m.lathe(S.point(u, t, off), S.outward(u, t), [[-0.004, r, SCRAP_D], [0.004, r * 0.9, STEEL], [0.006, r * 0.5, STEEL], [0.006, 0, STEEL]], 6);
}

/** Deliberately asymmetric salvage armor. */
function buildMk1() {
  const m = new Model(LEVEL.detail, LEVEL.simple);
  const slab = (bone, S, q, lift, color, bolts = true) => {
    m.begin(bone).wrap(S, q, lift, color, { nu: 5, nt: 4, bevel: 0.05, base: lift * 0.45, edge: STEEL, wall: SCRAP_D });
    if (!bolts) return;
    const c = [0, 1].map((k) => q.reduce((s, p) => s + p[k] / 4, 0));
    for (const p of q) { m.begin(bone); bolt(m, S, c[0] + (p[0] - c[0]) * 0.78, c[1] + (p[1] - c[1]) * 0.76, lift); }
  };
  slab(S3, TORSO, [[29, 1.462], [70, 1.43], [74, 1.345], [34, 1.33]], 0.034, SCRAP);
  slab(S3, TORSO, [[-66, 1.4], [-24, 1.33], [-14, 1.25], [-62, 1.28]], 0.03, RUST);
  slab(S3, TORSO, [[120, 1.44], [160, 1.45], [156, 1.36], [124, 1.35]], 0.032, RUST);
  slab(S3, TORSO, [[200, 1.42], [238, 1.44], [244, 1.3], [204, 1.28]], 0.032, SCRAP);
  slab('pelvis', TORSO, [[56, 1.03], [88, 1.03], [84, 0.94], [60, 0.93]], 0.036, SCRAP_D);
  slab('upperarm_l', PAULDRON, [[-55, 0.02], [58, 0.012], [46, 0.15], [-60, 0.135]], 0.026, SCRAP);
  slab('thigh_l', THIGH, [[60, 0.08], [112, 0.07], [104, 0.27], [66, 0.24]], 0.024, RUST);
  slab('calf_l', SHIN, [[-34, 0.1], [36, 0.12], [30, 0.24], [-30, 0.26]], 0.03, SCRAP);
  slab('lowerarm_l', FOREARM, [[80, 0.07], [150, 0.075], [140, 0.18], [86, 0.19]], 0.022, SCRAP);
  // right side: mirrored surfaces, different pieces
  const from = m.faces.length;
  slab('thigh_l', THIGH, [[-40, 0.1], [40, 0.12], [34, 0.26], [-36, 0.24]], 0.028, SCRAP);
  slab('lowerarm_l', FOREARM, [[-50, 0.065], [46, 0.07], [50, 0.19], [-44, 0.18]], 0.026, RUST);
  slab('calf_l', SHIN, [[56, 0.09], [106, 0.08], [100, 0.22], [60, 0.25]], 0.022, RUST);
  const left = m.faces.slice(from);
  m.mirror(from);
  m.faces = m.faces.filter((f) => !left.includes(f));
  // amber weld seams and a hose from the reactor to the hip
  for (const [u0, t0, u1, t1] of [[30, 1.398, 71, 1.388], [-62, 1.338, -21, 1.292]]) {
    m.begin(S3).wrap(TORSO, [[u0, t0 + 0.004], [u1, t1 + 0.004], [u1, t1 - 0.004], [u0, t0 - 0.004]], 0.0375, AMBER, { nu: 6, nt: 1, base: 0.03, bevel: 0.1, wall: RUST });
  }
  const hose = [[-20, 1.33], [-30, 1.25], [-42, 1.17], [-50, 1.09], [-54, 1.02]].map(([u, t]) => TORSO.point(u, t, 0.03));
  for (let i = 0; i + 1 < hose.length; i += 1) {
    m.begin((p) => spineBlend(p));
    m.lathe(hose[i], sub(hose[i + 1], hose[i]), [[0, 0.0095, i % 2 ? GUN : SCRAP_D], [Math.hypot(...sub(hose[i + 1], hose[i])), 0.0095, GUN]], 8);
    m.sphere(hose[i + 1], 0.0125, STEEL, 8, 5);
  }
  return m;
}

const POD = [0.158, 1.592, -0.085];
function buildMk2() {
  const m = new Model(LEVEL.detail, LEVEL.simple);
  const c = POD;
  m.begin('clavicle_l').box([c[0], 1.525, c[2] - 0.01], [0.018, 0.035, 0.026], 0.006, GUN);
  m.begin('clavicle_l').lathe([c[0] - 0.03, 1.538, c[2] - 0.01], X, [[0, 0.02, STEEL], [0.06, 0.02, STEEL], [0.063, 0.012, BONE_D], [0.063, 0, BONE_D]], 12);
  // sleek twin shoulder thruster nacelles (red shell, gold collar, glowing exhaust) - no quills
  {
    const d = norm([0.16, 0.14, -1]), p = add(c, [0, 0.022, -0.02]);
    m.begin('clavicle_l').lathe(p, d, [
      [-0.052, 0.016, DARK], [-0.038, 0.032, STEEL], [-0.022, 0.042, NAVY], [0.028, 0.044, NAVY], [0.060, 0.040, NAVY_D],
      [0.078, 0.034, BONE], [0.090, 0.026, GUN], [0.096, 0.016, GLOW], [0.102, 0, GLOW_HOT],
    ], 14);
  }
  m.mirror(0);
  return m;
}

function buildOmega() {
  const m = new Model(LEVEL.detail, LEVEL.simple);
  // Chest aperture: a raised red/gold bezel ring around the round reactor (no kite, no feathers).
  const z = TORSO.point(0, 1.372)[2];
  m.begin(S3).lathe([0, 1.372, z - 0.002], Z, [
    [0.000, 0.088, DARK], [0.012, 0.088, GUN], [0.022, 0.085, BONE_D], [0.028, 0.080, BONE_D], [0.030, 0.076, GUN],
    [0.020, 0.073, NAVY_D], [0.006, 0.070, DARK],
  ], 22);
  return m;
}

// ---------------------------------------------------------------------------------------------
// GLB assembly
// ---------------------------------------------------------------------------------------------
const chunks = [];
let binLength = 0;
const out = {
  asset: { version: '2.0', generator: 'build_petrel.mjs' }, scene: 0, scenes: [], nodes: [], meshes: [], skins: [], animations: [],
  materials: [{ name: 'Petrel_VertexColor', pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 0.6 } }],
  accessors: [], bufferViews: [], buffers: [{ byteLength: 0 }],
};

function pushAccessor(typed, type, componentType, target, minMax) {
  const comps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[type];
  const buf = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength);
  const pad = (4 - (buf.length % 4)) % 4;
  out.bufferViews.push({ buffer: 0, byteOffset: binLength, byteLength: buf.length, ...(target ? { target } : {}) });
  chunks.push(buf, Buffer.alloc(pad));
  binLength += buf.length + pad;
  const acc = { bufferView: out.bufferViews.length - 1, componentType, count: typed.length / comps, type };
  if (minMax) {
    acc.min = Array(comps).fill(Infinity); acc.max = Array(comps).fill(-Infinity);
    typed.forEach((v, i) => { acc.min[i % comps] = Math.min(acc.min[i % comps], v); acc.max[i % comps] = Math.max(acc.max[i % comps], v); });
  }
  return out.accessors.push(acc) - 1;
}
const floats = (rows) => new Float32Array(rows.flat());

function addMesh(name, model, jointIndex) {
  const b = model.bake(jointIndex);
  const attributes = {
    POSITION: pushAccessor(floats(b.pos), 'VEC3', 5126, 34962, true),
    NORMAL: pushAccessor(floats(b.nor), 'VEC3', 5126, 34962),
    TANGENT: pushAccessor(floats(b.tan), 'VEC4', 5126, 34962),
    COLOR_0: pushAccessor(floats(b.col), 'VEC4', 5126, 34962),
    JOINTS_0: pushAccessor(new Uint16Array(b.joints.flat()), 'VEC4', 5123, 34962),
    WEIGHTS_0: pushAccessor(floats(b.weights), 'VEC4', 5126, 34962),
  };
  out.meshes.push({ name, primitives: [{ attributes, indices: pushAccessor(new Uint32Array(b.idx), 'SCALAR', 5125, 34963), material: 0 }] });
  out.nodes.push({ name, mesh: out.meshes.length - 1, skin: 0 });
  console.log(`  ${name.padEnd(32)} ${String(b.idx.length / 3).padStart(6)} tris  ${b.pos.length} verts`);
  return out.nodes.length - 1;
}

const libs = {
  1: readGlb(path.join(ASSETS, 'rig-ref', 'humanoid_base.glb')),
  2: readGlb(path.join(SRC_ANIM, 'Universal Animation Library 2', 'Unreal-Godot', 'UAL2_Standard.glb')),
};
const rig = libs[1];
const skin = rig.json.skins[0];
if (skin.joints.length !== 65) throw new Error(`expected 65 joints, got ${skin.joints.length}`);

// Skeleton nodes are copied verbatim; joints keep their source order and inverse binds.
const nodeMap = new Map();
for (const src of skin.joints) {
  const { name, translation, rotation, scale } = rig.json.nodes[src];
  nodeMap.set(src, out.nodes.push({ name, ...(translation && { translation }), ...(rotation && { rotation }), ...(scale && { scale }) }) - 1);
}
for (const src of skin.joints) {
  const kids = (rig.json.nodes[src].children ?? []).map((c) => nodeMap.get(c)).filter((c) => c !== undefined);
  if (kids.length) out.nodes[nodeMap.get(src)].children = kids;
}
const ibm = getAccessorRows(rig.json, rig.bin, skin.inverseBindMatrices);
const jointIndex = new Map(skin.joints.map((src, i) => [rig.json.nodes[src].name, i]));
const bind = new Map(skin.joints.map((src, i) => {
  const m = ibm[i], R = [[m[0], m[4], m[8]], [m[1], m[5], m[9]], [m[2], m[6], m[10]]]; // rows = bone axes in world space
  return [rig.json.nodes[src].name, { R, p: [0, 1, 2].map((k) => -(R[0][k] * m[12] + R[1][k] * m[13] + R[2][k] * m[14])) }];
}));
const jointPos = new Map([...bind].map(([n, b]) => [n, b.p]));
out.skins.push({ name: 'Armature', joints: skin.joints.map((s) => nodeMap.get(s)), inverseBindMatrices: pushAccessor(floats(ibm), 'MAT4', 5126), skeleton: nodeMap.get(skin.joints[0]) });

const { m: body, from } = buildBody();
addFingers(body, jointPos);
body.mirror(from);
const meshNodes = [
  addMesh('Petrel_Body', body, jointIndex),
  addMesh('MkI_ScrapPlates', buildMk1(), jointIndex),
  addMesh('MkII_ShoulderPods', buildMk2(), jointIndex),
  addMesh('Omega_WingFlaps_ChestAperture', buildOmega(), jointIndex),
];

// Sockets: local -Z points along the emission direction in the bind pose (Godot forward).
const reactor = [0, 1.372, TORSO.point(0, 1.372)[2] + 0.03];
const flip = (p) => [-p[0], p[1], p[2]];
const SOCKETS = [
  ['Socket_PalmL', 'hand_l', [0.8, 1.412, -0.067], NY], ['Socket_PalmR', 'hand_r', [-0.8, 1.412, -0.067], NY],
  ['Socket_ChestCore', 'spine_03', reactor, Z],
  ['Socket_ShoulderPodL', 'clavicle_l', add(POD, [0, 0, 0.11]), Z], ['Socket_ShoulderPodR', 'clavicle_r', flip(add(POD, [0, 0, 0.11])), Z],
  ['Socket_BootJetL', 'foot_l', [0.092, -0.004, -0.035], NY], ['Socket_BootJetR', 'foot_r', [-0.092, -0.004, -0.035], NY],
  ['Socket_BackFlaps', 'spine_03', [0, 1.41, TORSO.point(180, 1.41)[2] - 0.05], NZ],
  ['Socket_HeadVisor', 'Head', [0, 1.683, HELM.point(0, 1.683)[2] + 0.03], Z],
];
function quatFromAxes(x, y, z) { // columns -> quaternion
  const t = x[0] + y[1] + z[2];
  const q = t > 0 ? [y[2] - z[1], z[0] - x[2], x[1] - y[0], 1 + t]
    : x[0] > y[1] && x[0] > z[2] ? [1 + x[0] - y[1] - z[2], x[1] + y[0], z[0] + x[2], y[2] - z[1]]
      : y[1] > z[2] ? [x[1] + y[0], 1 - x[0] + y[1] - z[2], y[2] + z[1], z[0] - x[2]]
        : [z[0] + x[2], y[2] + z[1], 1 - x[0] - y[1] + z[2], x[1] - y[0]];
  const l = Math.hypot(...q);
  return q.map((v) => v / l);
}
for (const [name, bone, pos, dir] of SOCKETS) {
  const b = bind.get(bone), local = (v) => b.R.map((row) => dot(row, v));
  const z = mul(dir, -1), y0 = Math.abs(dir[1]) > 0.9 ? Z : Y, x = norm(cross(y0, z)), y = cross(z, x);
  const id = out.nodes.push({ name, translation: local(sub(pos, b.p)), rotation: quatFromAxes(local(x), local(y), local(z)) }) - 1;
  const parent = out.nodes[nodeMap.get(skin.joints[jointIndex.get(bone)])];
  parent.children = [...(parent.children ?? []), id];
}
out.nodes.push({ name: 'Armature', children: [nodeMap.get(skin.joints[0]), ...meshNodes] });
out.scenes.push({ name: 'Petrel', nodes: [out.nodes.length - 1] });

/** Resample a time window forward and back with cosine easing, so the clip loops without a seam. */
function pingPong(times, rows, { window: [a, b], duration }, isRotation) {
  const steps = 24;
  const at = (t) => {
    let i = 0;
    while (i + 2 < times.length && times[i + 1] < t) i += 1;
    const w = Math.max(0, Math.min(1, (t - times[i]) / (times[i + 1] - times[i]))), p = rows[i], q = rows[i + 1];
    const sign = isRotation && p.reduce((s, v, k) => s + v * q[k], 0) < 0 ? -1 : 1;
    const r = p.map((v, k) => v * (1 - w) + q[k] * sign * w);
    return isRotation ? qNormalize(r) : r;
  };
  const keys = Array.from({ length: steps + 1 }, (_, k) => k / steps);
  return [keys.map((k) => [k * duration]), keys.map((k) => at(a + (b - a) * (0.5 - 0.5 * Math.cos(2 * Math.PI * k))))];
}

// Clips: raw keyframes copied by joint name. Constant scale tracks (always 1) are dropped.
const outNode = new Map(out.nodes.map((n, i) => [n.name, i]));
for (const [name, [lib, source, edit = {}]] of Object.entries(CLIPS)) {
  const { json, bin } = libs[lib];
  const src = json.animations.find((a) => a.name === source);
  if (!src) throw new Error(`clip ${source} not found in UAL${lib}`);
  const clip = { name, samplers: [], channels: [] };
  const inputs = new Map();
  for (const ch of src.channels) {
    const bone = json.nodes[ch.target.node].name;
    if (!jointIndex.has(bone)) throw new Error(`${source}: channel targets non-joint ${bone}`);
    const s = src.samplers[ch.sampler];
    let rows = getAccessorRows(json, bin, s.output);
    if (ch.target.path === 'scale' && rows.every((r) => r.every((v) => Math.abs(v - 1) < 1e-3))) continue;
    let times = getAccessorRows(json, bin, s.input);
    if (edit.window) [times, rows] = pingPong(times.flat(), rows, edit, ch.target.path === 'rotation');
    if (bone === 'pelvis' && ch.target.path === 'rotation' && edit.pitch) {
      const q = qFromAxisAngle(X, (edit.pitch * Math.PI) / 180);
      rows = rows.map((r) => qMul(q, r));
    }
    if (bone === 'pelvis' && ch.target.path === 'translation' && edit.lift) rows = rows.map((r) => [r[0], r[1], r[2] + edit.lift]);
    if (!inputs.has(s.input)) inputs.set(s.input, pushAccessor(floats(times), 'SCALAR', 5126, undefined, true));
    clip.samplers.push({ input: inputs.get(s.input), output: pushAccessor(floats(rows), ch.target.path === 'rotation' ? 'VEC4' : 'VEC3', 5126), interpolation: s.interpolation ?? 'LINEAR' });
    clip.channels.push({ sampler: clip.samplers.length - 1, target: { node: outNode.get(bone), path: ch.target.path } });
  }
  if (clip.channels.length === 0) throw new Error(`${name}: empty clip`);
  out.animations.push(clip);
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
const bytes = writeGlb(OUT, out, Buffer.concat(chunks));
console.log(`wrote ${path.relative(ASSETS, OUT)}: ${(bytes / 1024).toFixed(0)} KB, ${skin.joints.length} joints, ${SOCKETS.length} sockets, ${out.animations.length} clips`);
