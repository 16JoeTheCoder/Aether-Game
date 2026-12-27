#!/usr/bin/env node
// build_iron_man.mjs — armored hero on the exact 65-joint UAL skeleton (rig-ref/humanoid_base.glb).
//
// Output: models/iron_man/raw.glb with skinned meshes IronMan_Body, MkI_ScrapPlates, MkII_ShoulderPods and
// Omega_WingFlaps_ChestAperture, 9 sockets under their joints, and 14 clips copied from UAL1/UAL2.
// Vertex colors only. The left half is modeled in the T-pose (+X = character left, +Z = front) and mirrored.
//
// Usage (from ASSETS): node tools/asset-pipeline/build_iron_man.mjs      -> raw.glb + iron_man_lod0/1/2.glb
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
const OUT_DIR = path.join(ASSETS, 'models', 'iron_man');
const LEVELS = [{ detail: 0.5, simple: false }, { detail: 0.48, simple: true }, { detail: 0.24, simple: true }];

const run = (args) => {
  const r = spawnSync(process.execPath, args, { cwd: ASSETS, stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status ?? 1);
};
if (!process.argv.includes('--level')) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'iron_man_'));
  const lodTool = path.join(ASSETS, 'tools', 'asset-pipeline', 'lod.mjs');
  LEVELS.forEach((_, level) => {
    const source = level === 0 ? path.join(OUT_DIR, 'raw.glb') : path.join(tmp, `source${level}.glb`);
    run([fileURLToPath(import.meta.url), '--level', String(level), '--out', source]);
    run([lodTool, '--in', source, '--id', 'packed', '--out-dir', tmp, '--ratios', '1.0']);
    fs.copyFileSync(path.join(tmp, 'packed_lod0.glb'), path.join(OUT_DIR, `iron_man_lod${level}.glb`));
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
  unibeam_brace: [1, 'Spell_Simple_Shoot'],
  slam_dive: [2, 'NinjaJump_Start'],
  slam_impact_pose: [2, 'NinjaJump_Land'],
  air_brake_flip: [1, 'Roll'],
  stall_tumble: [2, 'Hit_Knockback'],
  aerial_exec_grab: [2, 'Melee_Hook'],
};

const RED = hex('#960f18'), RED_D = hex('#650a12'), GOLD = hex('#cc9022'), GOLD_D = hex('#8f6012');
const DARK = hex('#1d2026'), GUN = hex('#3b404a'), STEEL = hex('#98a2b2');
const CYAN = hex('#35e0ff'), CYAN_HOT = hex('#c9f8ff'), AMBER = hex('#ffb02e');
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
const HELM = new Surface([0, 0, 0.004], Y, Z, X, [
  [1.535, 0.05, 0.07, 0.056, 2.2], [1.56, 0.07, 0.1, 0.076, 2.4], [1.6, 0.083, 0.113, 0.094, 2.6], [1.66, 0.091, 0.114, 0.111, 2.6],
  [1.71, 0.094, 0.115, 0.119, 2.5], [1.76, 0.089, 0.105, 0.113, 2.4], [1.8, 0.071, 0.08, 0.089, 2.2], [1.826, 0.042, 0.045, 0.053, 2], [1.838, 0.004, 0.004, 0.004, 2],
]);
const NECK = new Surface([0, 0, -0.012], Y, Z, X, [[1.47, 0.066, 0.058, 0.066], [1.52, 0.055, 0.05, 0.056], [1.6, 0.052, 0.05, 0.054]]);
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

function buildBody() {
  const m = new Model(LEVEL.detail, LEVEL.simple);
  // ---- centre-line parts ----
  m.begin(spineBlend).skin(TORSO, 0.84, 1.525, (u, t) => (Math.floor(t * 40) % 2 ? DARK : GUN), { segs: 30, rows: 24 });
  m.begin('neck_01').skin(NECK, 1.47, 1.6, (u, t) => (Math.floor((t - 1.47) / 0.0163) % 2 ? GUN : DARK), { segs: 16, rows: 8 });
  m.begin('Head').skin(HELM, 1.535, 1.838, DARK, { segs: 24, rows: 12 });

  // helmet: gold faceplate, red shell, eye slits
  const face = m.begin('Head');
  face.wrap(HELM, [[-40, 1.748], [40, 1.748], [47, 1.66], [-47, 1.66]], 0.009, GOLD, { nu: 10, nt: 3, bevel: 0.05 });
  m.begin('Head').wrap(HELM, [[-13, 1.676], [13, 1.676], [15, 1.6], [-15, 1.6]], 0.0135, GOLD, { nu: 4, nt: 3, bevel: 0.1 });
  m.begin('Head').wrap(HELM, [[-24, 1.592], [24, 1.592], [17, 1.549], [-17, 1.549]], 0.013, GOLD_D, { nu: 6, nt: 2, bevel: 0.1 });
  m.begin('Head').wrap(HELM, [[-17, 1.604], [17, 1.604], [17, 1.595], [-17, 1.595]], 0.008, DARK, { nu: 4, nt: 1, bevel: 0.1 });
  m.begin('Head').wrap(HELM, [[-13, 1.83], [13, 1.83], [15, 1.752], [-15, 1.752]], 0.0125, RED, { nu: 4, nt: 5, bevel: 0.08 });
  m.begin('Head').wrap(HELM, [[165, 1.822], [195, 1.822], [196, 1.6], [164, 1.6]], 0.012, RED, { nu: 4, nt: 7, bevel: 0.08 });

  // chest reactor
  const reactorZ = TORSO.point(0, 1.372)[2];
  m.begin(S3).lathe([0, 1.372, reactorZ - 0.02], Z, [
    [0, 0.064, GUN], [0.028, 0.062, STEEL], [0.036, 0.056, GOLD], [0.036, 0.047, DARK], [0.028, 0.044, CYAN], [0.031, 0.03, STEEL], [0.034, 0.027, CYAN_HOT], [0.037, 0.018, CYAN_HOT], [0.039, 0, CYAN_HOT],
  ], 24);
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * 2 * Math.PI, d = [Math.cos(a), Math.sin(a), 0];
    m.begin(S3).box(add([0, 1.372, reactorZ + 0.0105], mul(d, 0.0375)), [0.0085, 0.0028, 0.003], 0.001, GUN, [d, [-d[1], d[0], 0], Z]);
  }
  // sternum, collar, spine ridge, belt, cod plate
  m.begin(S3).wrap(TORSO, [[-9, 1.3], [9, 1.3], [5, 1.205], [-5, 1.205]], 0.014, GOLD, { nu: 3, nt: 3, bevel: 0.12 });
  for (let i = 0; i < 8; i += 1) m.begin(S3).wrap(TORSO, [[i * 45 + 2, 1.522], [i * 45 + 43, 1.522], [i * 45 + 43, 1.496], [i * 45 + 2, 1.496]], 0.012, i % 4 === 0 ? GOLD : RED_D, { nu: 4, nt: 1, bevel: 0.08 });
  for (let i = 0; i < 9; i += 1) {
    const y = 1.06 + i * 0.045;
    m.begin((p) => spineBlend([0, y, 0])).wrap(TORSO, [[170, y + 0.017], [190, y + 0.017], [188, y - 0.017], [172, y - 0.017]], 0.02, i % 2 ? GUN : GOLD_D, { nu: 2, nt: 1, bevel: 0.15 });
  }
  m.begin('pelvis').wrap(TORSO, [[-12, 1.045], [12, 1.045], [9, 0.985], [-9, 0.985]], 0.02, GOLD, { nu: 3, nt: 2, bevel: 0.12 });
  m.begin('pelvis').wrap(TORSO, [[-24, 0.978], [24, 0.978], [16, 0.85], [-16, 0.85]], 0.014, RED, { nu: 5, nt: 4, bevel: 0.08 });
  m.begin('pelvis').wrap(TORSO, [[160, 0.99], [200, 0.99], [196, 0.87], [164, 0.87]], 0.014, RED_D, { nu: 4, nt: 4, bevel: 0.08 });

  // ---- left half, mirrored at the end ----
  const from = m.faces.length;
  // helmet sides + eyes
  m.begin('Head').wrap(HELM, [[17, 1.827], [80, 1.822], [56, 1.755], [18, 1.755]], 0.0105, RED, { nu: 5, nt: 4, bevel: 0.06 });
  m.begin('Head').wrap(HELM, [[84, 1.822], [160, 1.822], [160, 1.722], [60, 1.722]], 0.0105, RED, { nu: 7, nt: 4, bevel: 0.05 });
  m.begin('Head').wrap(HELM, [[62, 1.715], [160, 1.715], [158, 1.605], [66, 1.612]], 0.0095, RED, { nu: 8, nt: 4, bevel: 0.05 });
  m.begin('Head').wrap(HELM, [[50, 1.752], [57, 1.75], [62, 1.61], [54, 1.61]], 0.0085, GUN, { nu: 1, nt: 5, bevel: 0.12 });
  m.begin('Head').wrap(HELM, [[17, 1.652], [48, 1.652], [48, 1.612], [17, 1.6]], 0.0085, GOLD, { nu: 4, nt: 2, bevel: 0.09 });
  m.begin('Head').wrap(HELM, [[27, 1.596], [58, 1.605], [48, 1.56], [21, 1.552]], 0.0085, RED, { nu: 4, nt: 2, bevel: 0.1 });
  m.begin('Head').wrap(HELM, [[66, 1.6], [156, 1.598], [148, 1.562], [58, 1.562]], 0.008, RED_D, { nu: 6, nt: 2, bevel: 0.08 });
  m.begin('Head').wrap(HELM, [[10, 1.688], [41, 1.698], [39, 1.668], [13, 1.67]], 0.0115, DARK, { nu: 4, nt: 1, bevel: 0.08, edge: DARK });
  m.begin('Head').wrap(HELM, [[13.5, 1.6835], [38, 1.691], [36.5, 1.674], [16, 1.6745]], 0.0145, CYAN_HOT, { nu: 4, nt: 1, bevel: 0.12, edge: CYAN, wall: CYAN });
  m.begin('Head').lathe([0.088, 1.668, 0.0], X, [[0, 0.034, GUN], [0.02, 0.031, GOLD], [0.025, 0.025, GOLD], [0.025, 0.018, DARK], [0.019, 0.015, GUN], [0.022, 0, GUN]], 18);

  // chest: pecs, ribs, flanks, shoulder yoke, back
  m.begin(S3).wrap(TORSO, [[24, 1.452], [76, 1.44], [78, 1.32], [27, 1.315]], 0.02, RED, { nu: 7, nt: 6, bevel: 0.06 });
  m.begin(S3).wrap(TORSO, [[4, 1.478], [26, 1.474], [21, 1.44], [4, 1.446]], 0.016, RED, { nu: 3, nt: 2, bevel: 0.12 });
  m.begin(S3).wrap(TORSO, [[13, 1.306], [58, 1.308], [50, 1.262], [10, 1.25]], 0.017, GOLD, { nu: 5, nt: 2, bevel: 0.09 });
  m.begin(S3).wrap(TORSO, [[9, 1.24], [48, 1.252], [40, 1.205], [7, 1.2]], 0.013, RED_D, { nu: 5, nt: 2, bevel: 0.1 });
  m.begin(S3).wrap(TORSO, [[62, 1.308], [112, 1.308], [104, 1.215], [54, 1.232]], 0.013, RED, { nu: 6, nt: 4, bevel: 0.07 });
  m.begin(S3).wrap(TORSO, [[82, 1.385], [108, 1.385], [108, 1.318], [82, 1.318]], 0.012, GOLD_D, { nu: 3, nt: 3, bevel: 0.1 });
  m.begin(S3).wrap(TORSO, [[28, 1.492], [82, 1.49], [80, 1.452], [28, 1.462]], 0.014, RED_D, { nu: 5, nt: 2, bevel: 0.1 });
  m.begin(S3).wrap(TORSO, [[112, 1.462], [167, 1.476], [166, 1.345], [114, 1.328]], 0.02, RED, { nu: 6, nt: 6, bevel: 0.06 });
  m.begin(S3).wrap(TORSO, [[118, 1.318], [166, 1.335], [164, 1.235], [112, 1.235]], 0.015, RED_D, { nu: 5, nt: 4, bevel: 0.07 });
  m.begin(S3).wrap(TORSO, [[100, 1.49], [166, 1.494], [166, 1.482], [100, 1.47]], 0.012, GOLD, { nu: 5, nt: 1, bevel: 0.08 });
  // dorsal thruster nozzle, recessed cyan
  const nozzle = TORSO.point(148, 1.41, 0.014);
  m.begin(S3).lathe(nozzle, norm([0.25, -0.35, -1]), [[0, 0.03, GUN], [0.026, 0.026, STEEL], [0.03, 0.021, DARK], [0.016, 0.016, CYAN], [0.018, 0, CYAN_HOT]], 14);

  // abdomen: segmented abs + obliques follow the spine
  [[1.188, 1.142, 'spine_02'], [1.134, 1.092, 'spine_01'], [1.084, 1.05, 'spine_01']].forEach(([hi, lo, bone], i) => {
    m.begin(bone).wrap(TORSO, [[4, hi], [37 - i * 3, hi], [34 - i * 3, lo], [4, lo]], 0.011, i % 2 ? RED_D : RED, { nu: 4, nt: 2, bevel: 0.11 });
    m.begin(bone).wrap(TORSO, [[43 - i * 3, hi], [94, hi + 0.012], [94, lo + 0.006], [40 - i * 3, lo]], 0.009, i % 2 ? GUN : GOLD_D, { nu: 5, nt: 2, bevel: 0.1 });
    m.begin(bone).wrap(TORSO, [[102, hi + 0.01], [164, hi], [164, lo], [102, lo + 0.005]], 0.009, i % 2 ? RED_D : GUN, { nu: 5, nt: 2, bevel: 0.1 });
  });
  m.begin('pelvis').wrap(TORSO, [[16, 1.038], [92, 1.038], [92, 0.998], [14, 0.992]], 0.013, GOLD, { nu: 7, nt: 2, bevel: 0.08 });
  m.begin('pelvis').wrap(TORSO, [[98, 1.038], [170, 1.038], [170, 1.0], [98, 0.998]], 0.013, GOLD_D, { nu: 6, nt: 2, bevel: 0.08 });
  m.begin('pelvis').wrap(TORSO, [[66, 0.99], [118, 0.99], [112, 0.905], [76, 0.905]], 0.022, RED, { nu: 5, nt: 4, bevel: 0.08 });
  m.begin('pelvis').lathe(TORSO.point(90, 0.955, 0.018), X, [[0, 0.024, GUN], [0.01, 0.021, GOLD], [0.013, 0.015, CYAN], [0.015, 0, CYAN_HOT]], 14);
  m.begin('pelvis').wrap(TORSO, [[122, 0.99], [158, 0.99], [160, 0.885], [128, 0.89]], 0.012, RED_D, { nu: 4, nt: 4, bevel: 0.08 });

  // leg
  m.begin('thigh_l').sphere([0.089, 0.925, 0], [0.078, 0.07, 0.088], DARK, 14, 8);
  m.begin('thigh_l').skin(THIGH, -0.01, 0.4, (u, t) => (t > 0.36 ? GUN : DARK), { segs: 16, rows: 8 });
  m.begin('thigh_l').wrap(THIGH, [[-52, 0.05], [48, 0.03], [44, 0.3], [-40, 0.3]], 0.016, RED, { nu: 7, nt: 7, bevel: 0.06 });
  m.begin('thigh_l').wrap(THIGH, [[54, 0.045], [118, 0.05], [108, 0.31], [50, 0.31]], 0.012, GOLD, { nu: 5, nt: 6, bevel: 0.08 });
  m.begin('thigh_l').wrap(THIGH, [[124, 0.075], [214, 0.085], [204, 0.31], [116, 0.31]], 0.014, RED_D, { nu: 7, nt: 6, bevel: 0.06 });
  m.begin('thigh_l').wrap(THIGH, [[222, 0.1], [300, 0.09], [312, 0.3], [214, 0.31]], 0.009, GUN, { nu: 6, nt: 5, bevel: 0.07 });
  m.begin('thigh_l').wrap(THIGH, [[-60, 0.315], [60, 0.315], [54, 0.358], [-54, 0.358]], 0.018, GOLD, { nu: 7, nt: 2, bevel: 0.09 });
  m.begin('calf_l').sphere([0.089, 0.532, 0], [0.052, 0.054, 0.058], GUN, 14, 8);
  m.begin('calf_l').skin(SHIN, 0, 0.425, DARK, { segs: 16, rows: 9 });
  m.begin('calf_l').wrap(SHIN, [[-34, -0.018], [34, -0.018], [30, 0.066], [-30, 0.066]], 0.028, RED, { nu: 5, nt: 4, bevel: 0.12 });
  m.begin('calf_l').lathe([0.143, 0.53, 0], X, [[0, 0.03, GUN], [0.012, 0.027, GOLD], [0.016, 0.019, DARK], [0.012, 0, DARK]], 14);
  m.begin('calf_l').wrap(SHIN, [[-48, 0.078], [48, 0.078], [38, 0.33], [-38, 0.33]], 0.016, RED, { nu: 7, nt: 8, bevel: 0.05 });
  m.begin('calf_l').wrap(SHIN, [[-7, 0.1], [7, 0.1], [5, 0.32], [-5, 0.32]], 0.0215, GOLD, { nu: 1, nt: 6, bevel: 0.12 });
  m.begin('calf_l').wrap(SHIN, [[55, 0.07], [112, 0.06], [106, 0.31], [46, 0.32]], 0.012, GOLD_D, { nu: 4, nt: 6, bevel: 0.08 });
  m.begin('calf_l').wrap(SHIN, [[118, 0.05], [242, 0.05], [230, 0.3], [130, 0.3]], 0.015, RED, { nu: 8, nt: 7, bevel: 0.05 });
  m.begin('calf_l').wrap(SHIN, [[250, 0.07], [306, 0.07], [314, 0.32], [238, 0.31]], 0.01, GUN, { nu: 4, nt: 6, bevel: 0.08 });
  for (let i = 0; i < 4; i += 1) m.begin('calf_l').wrap(SHIN, [[i * 90 + 3, 0.338], [i * 90 + 87, 0.338], [i * 90 + 87, 0.41], [i * 90 + 3, 0.41]], 0.015, i % 2 ? RED : GOLD, { nu: 6, nt: 3, bevel: 0.07 });
  for (const s of [-1, 1]) { // calf boosters
    const c = add(SHIN.point(180 + s * 27, 0.27, 0.016), [0, 0, 0]);
    m.begin('calf_l').lathe(c, norm([0, -0.86, -0.5]), [[-0.03, 0.006, GUN], [-0.012, 0.018, STEEL], [0.026, 0.019, GOLD], [0.029, 0.014, DARK], [0.017, 0.012, CYAN], [0.019, 0, CYAN_HOT]], 12);
  }
  // boot
  m.begin('foot_l').sphere([0.089, 0.1, -0.033], [0.05, 0.045, 0.054], GUN, 12, 7);
  m.begin('foot_l').skin(FOOT, -0.105, 0.112, (u) => (Math.abs(((u + 180) % 360) - 180) > 100 ? GUN : DARK), { segs: 20, rows: 9 });
  m.begin('foot_l').wrap(FOOT, [[-58, 0.012], [58, 0.012], [62, 0.1], [-62, 0.1]], 0.012, RED, { nu: 7, nt: 4, bevel: 0.08 });
  m.begin('foot_l').wrap(FOOT, [[58, -0.092], [100, -0.098], [100, 0.1], [66, 0.1]], 0.01, GOLD, { nu: 3, nt: 6, bevel: 0.08 });
  m.begin('foot_l').wrap(FOOT, [[-100, -0.098], [-58, -0.092], [-66, 0.1], [-100, 0.1]], 0.01, GOLD_D, { nu: 3, nt: 6, bevel: 0.08 });
  m.begin('foot_l').box([0.092, 0.05, -0.108], [0.03, 0.034, 0.014], 0.008, RED);
  m.begin('foot_l').lathe([0.092, 0.006, -0.035], NY, [[0, 0.036, STEEL], [0.005, 0.034, STEEL], [0.006, 0.028, CYAN], [0.004, 0.014, CYAN_HOT], [0.004, 0, CYAN_HOT]], 16);
  m.begin('ball_l').skin(FOOT, 0.112, 0.205, (u) => (Math.abs(((u + 180) % 360) - 180) > 100 ? GUN : DARK), { segs: 20, rows: 5 });
  m.begin('ball_l').wrap(FOOT, [[-74, 0.118], [74, 0.118], [66, 0.196], [-66, 0.196]], 0.012, RED, { nu: 8, nt: 4, bevel: 0.08 });
  m.begin('ball_l').lathe([0.092, 0.003, 0.14], NY, [[0, 0.022, STEEL], [0.003, 0.016, CYAN], [0.003, 0, CYAN_HOT]], 12);

  // arm
  m.begin('clavicle_l').sphere([0.165, 1.44, -0.055], [0.055, 0.056, 0.066], DARK, 14, 8);
  m.begin('upperarm_l').skin(PAULDRON, 0.004, 0.175, DARK, { segs: 18, rows: 7 });
  for (const [u0, u1, c] of [[-62, 62, RED], [66, 122, RED], [-122, -66, RED]]) m.begin('upperarm_l').wrap(PAULDRON, [[u0, 0.012], [u1, 0.012], [u1, 0.124], [u0, 0.124]], 0.012, c, { nu: Math.round((u1 - u0) / 16), nt: 5, bevel: 0.06 });
  for (const [u0, u1] of [[-122, -42], [-38, 38], [42, 122]]) m.begin('upperarm_l').wrap(PAULDRON, [[u0, 0.13], [u1, 0.13], [u1, 0.17], [u0, 0.17]], 0.013, GOLD, { nu: 5, nt: 2, bevel: 0.08 });
  m.begin('upperarm_l').lathe(PAULDRON.point(0, 0.07, 0.01), Y, [[0, 0.026, GUN], [0.006, 0.022, GOLD], [0.009, 0.014, CYAN], [0.01, 0, CYAN_HOT]], 14);
  m.begin('upperarm_l').skin(UPARM, 0.1, 0.245, DARK, { segs: 14, rows: 5 });
  for (const [u0, u1, c] of [[-70, 70, RED], [76, 166, GOLD_D], [172, 284, GUN]]) m.begin('upperarm_l').wrap(UPARM, [[u0, 0.128], [u1, 0.128], [u1, 0.226], [u0, 0.226]], 0.01, c, { nu: 6, nt: 3, bevel: 0.08 });
  m.begin('lowerarm_l').sphere([0.466, 1.441, -0.069], 0.045, GUN, 14, 8);
  m.begin('lowerarm_l').lathe([0.466, 1.479, -0.069], Y, [[0, 0.028, GUN], [0.01, 0.025, GOLD], [0.013, 0.016, DARK], [0.01, 0, DARK]], 14);
  m.begin('lowerarm_l').skin(FOREARM, 0.02, 0.262, DARK, { segs: 16, rows: 7 });
  m.begin('lowerarm_l').wrap(FOREARM, [[-64, 0.05], [64, 0.05], [58, 0.205], [-58, 0.205]], 0.014, RED, { nu: 7, nt: 6, bevel: 0.06 });
  m.begin('lowerarm_l').wrap(FOREARM, [[72, 0.055], [156, 0.06], [152, 0.205], [66, 0.205]], 0.012, GOLD, { nu: 5, nt: 5, bevel: 0.07 });
  m.begin('lowerarm_l').wrap(FOREARM, [[164, 0.065], [288, 0.055], [294, 0.205], [160, 0.205]], 0.012, RED_D, { nu: 7, nt: 5, bevel: 0.06 });
  for (let i = 0; i < 4; i += 1) m.begin('lowerarm_l').wrap(FOREARM, [[i * 90 + 3, 0.212], [i * 90 + 87, 0.212], [i * 90 + 87, 0.257], [i * 90 + 3, 0.257]], 0.014, i % 2 ? GOLD : RED, { nu: 5, nt: 2, bevel: 0.08 });
  m.begin('lowerarm_l').box([0.59, 1.52, -0.068], [0.05, 0.009, 0.02], 0.005, GUN);
  for (const z of [-0.078, -0.058]) m.begin('lowerarm_l').box([0.6, 1.53, z], [0.035, 0.005, 0.006], 0.002, GOLD);

  // hand: glove, back plate, palm repulsor
  m.begin('hand_l').sphere([0.741, 1.441, -0.066], [0.03, 0.03, 0.036], GUN, 12, 7);
  m.begin('hand_l').box([0.803, 1.441, -0.069], [0.053, 0.018, 0.045], 0.012, DARK);
  m.begin('hand_l').box([0.8, 1.461, -0.069], [0.045, 0.007, 0.038], 0.005, RED);
  m.begin('hand_l').box([0.8, 1.469, -0.069], [0.024, 0.004, 0.012], 0.003, GOLD);
  m.begin('hand_l').lathe([0.8, 1.425, -0.067], NY, [[0, 0.031, STEEL], [0.006, 0.028, GOLD], [0.008, 0.022, CYAN], [0.006, 0.012, CYAN_HOT], [0.007, 0, CYAN_HOT]], 16);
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
      if (i < 3 && !LEVEL.simple) m.begin(bone).box(add(add(a, mul(d, len * 0.5)), mul(up, r * 0.75)), [r * 0.92, r * 0.5, len * 0.36], r * 0.25, i === 2 ? GOLD : RED, [side, up, d]);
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
  m.begin('clavicle_l').lathe([c[0] - 0.03, 1.538, c[2] - 0.01], X, [[0, 0.02, STEEL], [0.06, 0.02, STEEL], [0.063, 0.012, GOLD], [0.063, 0, GOLD]], 12);
  m.begin('clavicle_l').box(c, [0.05, 0.038, 0.088], 0.012, RED);
  m.begin('clavicle_l').box(add(c, [0, 0.037, -0.012]), [0.034, 0.006, 0.055], 0.004, GOLD);
  m.begin('clavicle_l').box(add(c, [0.05, 0, -0.01]), [0.006, 0.022, 0.05], 0.004, GUN);
  m.begin('clavicle_l').box(add(c, [0, 0, 0.086]), [0.043, 0.031, 0.008], 0.004, DARK);
  for (const x of [-0.027, 0, 0.027]) for (const y of [-0.0145, 0.0145]) {
    m.begin('clavicle_l').lathe(add(c, [x, y, 0.09]), Z, [[0, 0.0125, STEEL], [0.012, 0.0125, STEEL], [0.012, 0.0095, DARK], [0.003, 0.0085, AMBER], [0.014, 0, AMBER]], 10);
  }
  m.begin('clavicle_l').lathe(add(c, [0, 0, -0.088]), NZ, [[0, 0.028, GUN], [0.016, 0.024, STEEL], [0.018, 0.018, DARK], [0.008, 0.014, CYAN], [0.01, 0, CYAN_HOT]], 14);
  m.mirror(0);
  return m;
}

function buildOmega() {
  const m = new Model(LEVEL.detail, LEVEL.simple);
  // three swept dorsal blades per side
  const root = TORSO.point(150, 1.42, 0.02);
  m.begin(S3).box(TORSO.point(152, 1.4, 0.022), [0.028, 0.075, 0.016], 0.006, GUN);
  [[62, 0.4, 0.075, 1.455], [28, 0.36, 0.07, 1.405], [-8, 0.28, 0.06, 1.355]].forEach(([deg, len, w, y], i) => {
    const a = (deg * Math.PI) / 180;
    const u = norm([Math.cos(a), Math.sin(a), -0.55]);
    const v = norm(sub(mul(Y, 1), mul(u, dot(u, Y))));
    const o = [root[0] - 0.005, y, root[2] - 0.004 - i * 0.006];
    const shape = [[0, -w * 0.32], [len * 0.62, -w * 0.55], [len, w * 0.1], [len * 0.72, w * 0.5], [0, w * 0.36]];
    m.begin(S3).plate(o, u, v, shape, 0.014, 0.006, i === 1 ? RED_D : RED, GOLD);
    const n = norm(cross(u, v));
    for (const s of [-1, 1]) m.begin(S3).plate(add(o, mul(n, s * 0.0078)), u, v, [[len * 0.14, -w * 0.1], [len * 0.68, -w * 0.13], [len * 0.8, w * 0.04], [len * 0.64, w * 0.12], [len * 0.14, w * 0.1]], 0.005, 0.0015, CYAN, CYAN_HOT);
    m.begin(S3).lathe(add(o, mul(v, -w * 0.4)), v, [[0, 0.014, STEEL], [w * 0.8, 0.014, GOLD], [w * 0.8, 0, GOLD]], 10);
  });
  m.mirror(0);
  // chest aperture: gold ring with six iris blades around the reactor
  const c = [0, 1.372, TORSO.point(0, 1.372)[2] + 0.012];
  m.begin(S3).lathe(c, Z, [[-0.022, 0.084, GUN], [0.004, 0.084, GOLD], [0.012, 0.078, GOLD], [0.012, 0.07, CYAN], [0.008, 0.066, CYAN], [0.01, 0.061, GOLD_D], [-0.004, 0.058, DARK], [-0.022, 0.058, DARK]], 30);
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * 2 * Math.PI + 0.26, d = [Math.cos(a), Math.sin(a), 0], s = [-d[1], d[0], 0];
    m.begin(S3).plate(add(c, add(mul(d, 0.078), [0, 0, 0.013])), s, d, [[-0.019, -0.014], [0.015, -0.018], [0.02, 0.016], [-0.014, 0.022]], 0.01, 0.003, i % 2 ? RED : STEEL, GOLD);
  }
  return m;
}

// ---------------------------------------------------------------------------------------------
// GLB assembly
// ---------------------------------------------------------------------------------------------
const chunks = [];
let binLength = 0;
const out = {
  asset: { version: '2.0', generator: 'build_iron_man.mjs' }, scene: 0, scenes: [], nodes: [], meshes: [], skins: [], animations: [],
  materials: [{ name: 'IronMan_VertexColor', pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 0.6 } }],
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
  addMesh('IronMan_Body', body, jointIndex),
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
out.scenes.push({ name: 'IronMan', nodes: [out.nodes.length - 1] });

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
