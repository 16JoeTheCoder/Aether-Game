#!/usr/bin/env node
// build_dwarves.mjs — Pair E, Wave 1: six dwarf looks (miner, smith, elder, guard, farmer, matron).
//
// DeepSeek pass: proportions (spatial warp of the stock 65-joint UAL rig + all pack parts), part selection,
// bolt-on placement, skinning, clip mapping, GLB/tscn/JSON output. Qwen pass: edit PALETTES, PROFILES and the
// bolt-on shape functions below (named `bolts_*`), then re-run:
//   (from assets/) node tools/asset-pipeline/pairs/e1-dwarves/build_dwarves.mjs [--only <look>]
//   (from assets/) node tools/asset-pipeline/pairs/e1-dwarves/validate_dwarves.mjs
//
// Sources (never modified): Quaternius Universal Base Characters (male / female body, eyes, beard, hair) and
// Modular Character Outfits - Fantasy (Peasant / Ranger parts), UAL1/UAL2 clips, all CC0, 65-joint UAL rig.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Model, hex, norm, cross } from '../../lib/meshkit.mjs';
import { BodySurface, Merge, loadBody } from '../../lib/bodykit.mjs';
import { readGlb } from '../../lib/glb.mjs';
import { ASSETS, SRC, makeDwarfRig, jointFrames, loadWarped, writeDwarfCharacter } from './lib_dwarves.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const BASE = path.join(SRC, 'Universal Base Characters', 'Base Characters', 'Godot - UE');
const HAIR = path.join(SRC, 'Universal Base Characters', 'Hairstyles', 'Rigged to Head Bone', 'glTF (Godot -Unreal)');
const OUTFIT = path.join(SRC, 'Modular Character Outfits - Fantasy', 'Exports', 'glTF (Godot-Unreal)', 'Modular Parts');
const OUT_ROOT = path.join(ASSETS, 'models', 'pairs', 'e1-dwarves');
const GODOT_ROOT = path.resolve(ASSETS, '..', 'aether', 'assets', 'models', 'pairs', 'e1-dwarves');
const TARGET_TRIS = 11300; // LOD0 simplification target (budget 12000, headroom for rounding)

// ---- clip table: game name -> [UAL library, source clip, loop?] ------------------------------------
export const CLIPS = {
  idle: [1, 'Idle_Loop', true], walk: [1, 'Walk_Loop', true], run: [1, 'Jog_Fwd_Loop', true],
  mine: [2, 'TreeChopping_Loop', true], carry: [2, 'Walk_Carry_Loop', true], cower: [1, 'Crouch_Idle_Loop', true],
  cheer: [2, 'Yes', false], repair: [1, 'Fixing_Kneeling', false], talk: [1, 'Idle_Talking_Loop', true],
  attack: [2, 'Sword_Regular_A', false], hit: [1, 'Hit_Chest', false], death: [1, 'Death01', false],
};
const CLIP_TRACKS = Object.fromEntries(Object.entries(CLIPS).map(([k, [lib, src]]) => [k, [lib, src]]));

// Authored ground-contact pose deltas (pelvis Y lift per clip time), measured with probe_pose.mjs on
// the warped rig using the corrected rotation matrix (the earlier linear-quaternion probe over-lifted
// every clip: idle/cower hovered 4/20 cm above the floor). Tables are sampled from the unlifted
// lowest-vertex height over each clip and lift the pelvis just enough that the planted foot touches
// the floor (stance foot at ~0, natural flight kept in run). Repair/death are scaled per look because
// the different leg warps settle at different heights. Pose-delta curves only — no skinning changes.
const tbl = (ts, vs) => (t) => {
  if (t <= ts[0]) return vs[0];
  if (t >= ts[ts.length - 1]) return vs[vs.length - 1];
  let i = 0; while (i + 2 < ts.length && ts[i + 1] < t) i += 1;
  const u = (t - ts[i]) / (ts[i + 1] - ts[i]);
  return vs[i] + (vs[i + 1] - vs[i]) * u;
};
export const CLIP_LIFT = {
  idle: () => 0.010, talk: () => 0.010, cheer: () => 0.010, hit: () => 0.010, mine: () => 0.019,
  cower: () => 0.137, run: () => 0.118,
  walk: tbl([0, 0.03, 0.07, 0.1, 0.14, 0.17, 0.2, 0.24, 0.27, 0.31, 0.34, 0.38, 0.41, 0.44, 0.48, 0.51, 0.55, 0.58, 0.61, 0.65, 0.68, 0.72, 0.75, 0.79, 0.82, 0.85, 0.89, 0.92, 0.96, 0.99, 1.03, 1.06, 1.09, 1.13, 1.16, 1.2, 1.23, 1.26, 1.3, 1.33], [0.036, 0.045, 0.063, 0.088, 0.108, 0.119, 0.118, 0.109, 0.098, 0.086, 0.077, 0.069, 0.055, 0.038, 0.026, 0.024, 0.028, 0.033, 0.037, 0.04, 0.046, 0.059, 0.077, 0.097, 0.112, 0.117, 0.114, 0.104, 0.092, 0.082, 0.073, 0.062, 0.046, 0.029, 0.021, 0.021, 0.023, 0.026, 0.03, 0.036]),
  carry: tbl([0, 0.05, 0.1, 0.15, 0.2, 0.26, 0.31, 0.36, 0.41, 0.46, 0.51, 0.56, 0.61, 0.67, 0.72, 0.77, 0.82, 0.87, 0.92, 0.97, 1.03, 1.08, 1.13, 1.18, 1.23, 1.28, 1.33, 1.39, 1.44, 1.49, 1.54, 1.59, 1.64, 1.69, 1.74, 1.79, 1.85, 1.9, 1.95, 2], [0.035, 0.047, 0.065, 0.088, 0.108, 0.121, 0.126, 0.124, 0.117, 0.11, 0.103, 0.093, 0.077, 0.052, 0.03, 0.021, 0.024, 0.031, 0.037, 0.044, 0.051, 0.062, 0.078, 0.096, 0.112, 0.122, 0.126, 0.124, 0.118, 0.11, 0.102, 0.088, 0.067, 0.042, 0.024, 0.018, 0.02, 0.025, 0.029, 0.035]),
  attack: tbl([0, 0.01, 0.02, 0.03, 0.04, 0.06, 0.07, 0.08, 0.09, 0.1, 0.11, 0.12, 0.13, 0.14, 0.16, 0.17, 0.18, 0.19, 0.2, 0.21, 0.22, 0.23, 0.24, 0.26, 0.27, 0.28, 0.29, 0.3, 0.31, 0.32, 0.33, 0.34, 0.36, 0.37, 0.38, 0.39, 0.4, 0.41, 0.42, 0.43], [0.009, 0.015, 0.016, 0.018, 0.023, 0.029, 0.036, 0.045, 0.055, 0.064, 0.074, 0.083, 0.09, 0.096, 0.099, 0.099, 0.096, 0.09, 0.084, 0.08, 0.08, 0.083, 0.089, 0.092, 0.091, 0.089, 0.087, 0.085, 0.084, 0.085, 0.086, 0.087, 0.089, 0.09, 0.092, 0.094, 0.095, 0.096, 0.096, 0.096]),
  repair: tbl([0, 0.13, 0.27, 0.4, 0.53, 0.67, 0.8, 0.93, 1.07, 1.2, 1.33, 1.47, 1.6, 1.73, 1.87, 2, 2.13, 2.27, 2.4, 2.53, 2.67, 2.8, 2.93, 3.07, 3.2, 3.33, 3.47, 3.6, 3.73, 3.87, 4, 4.13, 4.27, 4.4, 4.53, 4.67, 4.8, 4.93, 5.07, 5.2], [0.008, 0.079, 0.158, 0.22, 0.253, 0.271, 0.278, 0.279, 0.277, 0.277, 0.277, 0.277, 0.277, 0.278, 0.278, 0.279, 0.28, 0.28, 0.28, 0.28, 0.28, 0.28, 0.279, 0.278, 0.278, 0.278, 0.278, 0.278, 0.278, 0.278, 0.279, 0.278, 0.266, 0.238, 0.195, 0.136, 0.074, 0.032, 0.016, 0.01]),
  death: tbl([0, 0.06, 0.12, 0.18, 0.25, 0.31, 0.37, 0.43, 0.49, 0.55, 0.61, 0.68, 0.74, 0.8, 0.86, 0.92, 0.98, 1.05, 1.11, 1.17, 1.23, 1.29, 1.35, 1.42, 1.48, 1.54, 1.6, 1.66, 1.72, 1.78, 1.85, 1.91, 1.97, 2.03, 2.09, 2.15, 2.21, 2.28, 2.34, 2.4], [0.012, 0.016, 0.019, 0.023, 0.026, 0.028, 0.029, 0.03, 0.031, 0.032, 0.033, 0.033, 0.038, 0.066, 0.138, 0.233, 0.296, 0.315, 0.318, 0.327, 0.339, 0.346, 0.348, 0.346, 0.345, 0.345, 0.346, 0.347, 0.348, 0.348, 0.349, 0.349, 0.349, 0.349, 0.349, 0.349, 0.349, 0.349, 0.349, 0.349]),
};
// Per-look scale for the kneel plateau (repair) and the lying rest height (death): each warp's leg
// reach settles at a slightly different height (unlifted plateau -0.25..-0.32 m).
const LIFT_SCALE = {
  miner: { repair: 1.134, death: 0.928 }, smith: { repair: 0.960, death: 1.040 },
  guard: { repair: 1.079, death: 1.069 }, farmer: { repair: 0.928, death: 0.946 },
  elder: { repair: 0.909, death: 1.014 }, matron: { repair: 0.991, death: 1.003 },
};
export function makeClipLift(key) {
  const sc = LIFT_SCALE[key] || {};
  const out = {};
  for (const [clip, fn] of Object.entries(CLIP_LIFT)) out[clip] = sc[clip] ? (t) => fn(t) * sc[clip] : fn;
  return out;
}

// ---- shared helpers ---------------------------------------------------------------------------------
const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
const lum = (c) => c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1;
const tone = (color, k) => [...color.map((v) => Math.min(1, v * k)), 1];
const WARM_WHITE = hex('#e8e4da');

/** Skin from the pack texture, linearised + slightly tinted. */
export const skinPaint = (tint = [1, 0.96, 0.9]) => (v) => [...v.tex.map((c, k) => Math.min(0.55, c * [1.02, 0.93, 0.86][k] * tint[k])), 1];
export const eyePaint = (iris = '#3a5a8a') => (v) => (lum(v.tex) > 0.22 ? [...WARM_WHITE, 1] : tone(hex(iris), 0.9));
/** Outfit cloth/leather: the pack textures are dark, so lift them into a readable vertex-colour tone. */
export const clothPaint = (color, k = 5.5, base = 0.36) => (v) => tone(color, base + lum(v.tex) * k);
/** Beard / hair strands. */
export const hairPaint = (color, k = 2.6, base = 0.42) => (v) => tone(color, base + lum(v.tex) * k);

const KEEP_GROUPS = [['feet', /^(foot|ball)/], ['legs', /^(thigh|calf)/], ['torso', /^(spine|pelvis)/], ['hands', /^(hand|index|middle|ring|pinky|thumb)/], ['arms', /^(upperarm|lowerarm)/]];
const HAND_RE = /^(hand|index|middle|ring|pinky|thumb)/;

/** Pack part paths. */
const outfitPath = (n) => path.join(OUTFIT, `${n}.gltf`);
const hairPath = (n) => path.join(HAIR, `${n}.gltf`);
const bodyPath = (female) => path.join(BASE, female ? 'Superhero_Female_FullBody.gltf' : 'Superhero_Male_FullBody.gltf');

// ---- body-part wrapping helpers (all coordinates are DWARF space; use w(origY) to place from UAL y) ----
/** Full 360 ring (belt / band / hat crown). */
function ring(m, bone, S, y, h, lift, color, opt = {}) {
  m.begin(bone).wrap(S, [[-180, y + h], [180, y + h], [180, y - h], [-180, y - h]], lift, color, { nu: 24, nt: 2, bevel: 0.06, ...opt });
}
/** Partial front plate (bib / apron / brow). u0..u1 in degrees, y0 bottom, y1 top. */
function panel(m, bone, S, u0, u1, y0, y1, lift, color, opt = {}) {
  m.begin(bone).wrap(S, [[u0, y1], [u1, y1], [u1, y0], [u0, y0]], lift, color, { nu: 6, nt: 5, bevel: 0.08, ...opt });
}
/** Bevelled pouch / plaque stuck on a surface at (u, y). half = [along, up, out]. */
function pouch(m, bone, S, u, y, lift, half, chamfer, color, edge) {
  const p = S.point(u, y, lift), n = S.outward(u, y), t = norm(cross(Y, n));
  m.begin(bone).box(p, half, chamfer, color, [t, Y, n], edge ?? color.map((v) => Math.min(1, v * 1.35)));
}
/** Lathe boss / lamp / lens pointing along a direction. */
function boss(m, bone, p, dir, profile, seg = 10) { m.begin(bone).lathe(p, dir, profile, seg); }

// ---- looks ------------------------------------------------------------------------------------------
// Every look: profile (warp), palette, body wear spec + bolts() bolt-on shapes. Qwen: edit freely.

export const PROFILES = {
  // stocky miner: short legs, barrel chest, slight belly
  miner: { legY: 0.68, torsoY: 0.78, headY: 1.05, sxFoot: 1.12, sxLeg: 1.10, sxHip: 1.15, sxChest: 1.22, sxShoulder: 1.25, sxHead: 1.13, szLeg: 1.08, szHip: 1.16, szChest: 1.19, szShoulder: 1.17, szHead: 1.12, armX: 0.88, armThick: 1.18, belly: 0.018, hunch: 0.012 },
  // smith: widest shoulders and arms, thick chest
  smith: { legY: 0.66, torsoY: 0.78, headY: 1.03, sxFoot: 1.14, sxLeg: 1.14, sxHip: 1.18, sxChest: 1.27, sxShoulder: 1.32, sxHead: 1.15, szLeg: 1.10, szHip: 1.19, szChest: 1.23, szShoulder: 1.21, szHead: 1.14, armX: 0.92, armThick: 1.27, belly: 0.02, hunch: 0.014 },
  // elder: a touch shorter and more stooped
  elder: { legY: 0.66, torsoY: 0.76, headY: 1.02, sxFoot: 1.08, sxLeg: 1.06, sxHip: 1.12, sxChest: 1.18, sxShoulder: 1.21, sxHead: 1.12, szLeg: 1.06, szHip: 1.14, szChest: 1.17, szShoulder: 1.16, szHead: 1.12, armX: 0.86, armThick: 1.13, belly: 0.012, hunch: 0.03 },
  // guard: upright, broad, square shoulders
  guard: { legY: 0.72, torsoY: 0.80, headY: 1.04, sxFoot: 1.13, sxLeg: 1.12, sxHip: 1.15, sxChest: 1.23, sxShoulder: 1.28, sxHead: 1.13, szLeg: 1.09, szHip: 1.16, szChest: 1.18, szShoulder: 1.18, szHead: 1.12, armX: 0.92, armThick: 1.2, belly: 0.008, hunch: 0.008 },
  // farmer: rounder, softer, slightly shorter arms
  farmer: { legY: 0.70, torsoY: 0.78, headY: 1.05, sxFoot: 1.10, sxLeg: 1.10, sxHip: 1.17, sxChest: 1.21, sxShoulder: 1.22, sxHead: 1.12, szLeg: 1.08, szHip: 1.19, szChest: 1.21, szShoulder: 1.17, szHead: 1.11, armX: 0.86, armThick: 1.15, belly: 0.03, hunch: 0.01 },
  // matron: stately, upright, broad hips
  matron: { legY: 0.72, torsoY: 0.80, headY: 1.05, sxFoot: 1.10, sxLeg: 1.10, sxHip: 1.18, sxChest: 1.21, sxShoulder: 1.23, sxHead: 1.12, szLeg: 1.08, szHip: 1.19, szChest: 1.2, szShoulder: 1.18, szHead: 1.12, armX: 0.88, armThick: 1.16, belly: 0.02, hunch: 0.008 },
};

export const PALETTES = {
  miner: { skin: [1.0, 0.95, 0.88], eyes: '#3a5a8a', tunic: '#3a4d5e', pants: '#3a332c', boot: '#2e241c', leather: '#2e2218', apron: '#4a3322', leatherL: '#6e5134', glove: '#33281f', brass: '#c8963c', iron: '#565b63', glow: '#ffb347', hot: '#ffe2a8', beard: '#8a4a22', cap: '#4e4c46' },
  smith: { skin: [0.92, 0.84, 0.76], eyes: '#4a3a2a', shirt: '#3b3835', apron: '#b8925a', leather: '#3a2c20', pants: '#28292c', boot: '#2c221a', glove: '#2e2e30', iron: '#444a52', steel: '#5a6168', brass: '#c8963c', ember: '#ff7a2a', hot: '#ffd9a0', beard: '#3a2f2b' },
  elder: { skin: [0.98, 0.93, 0.88], eyes: '#5a7a9a', robe: '#3b4660', pants: '#2e3444', boot: '#3a2e22', shawl: '#8a7454', beard: '#d2d0c8', wood: '#7a5a36', brass: '#b99048', gem: '#6ad0e8' },
  guard: { skin: [1.0, 0.94, 0.86], eyes: '#3a5a8a', tunic: '#2f4763', pants: '#343a44', boot: '#2a2624', glove: '#4a3e34', steel: '#858071', steelD: '#55504a', steelL: '#a39d8b', brass: '#b8862e', beard: '#5a3118', plume: '#9e3428' },
  farmer: { skin: [1.0, 0.96, 0.9], eyes: '#4a7a4a', tunic: '#6b8a3a', pants: '#8a7a4a', boot: '#4a3626', apron: '#c9b98a', straw: '#d9b85a', strawD: '#b08e3a', ribbon: '#b04a3a', beard: '#a8642e' },
  matron: { skin: [0.99, 0.94, 0.88], eyes: '#5a5a8a', robe: '#6e2f44', glove: '#4a2636', pants: '#4a2636', boot: '#3a2a22', shawl: '#c9a14a', apron: '#c2b498', apronD: '#978a70', apronL: '#d8cdb4', gold: '#d8b04c', gem: '#46c8d8', beard: '#d8d4ca' },
};

// Wear lists: [partName, paletteKey, params?]. Cloth parts use clothPaint; skin comes from the base body.
export const LOOKS = {
  miner: {
    id: 'dwarf_miner', scene: 'DwarfMiner', display: 'Dwarf Miner', role: 'miner', female: false,
    bodyKeep: { feet: false, legs: false, torso: false, hands: true, arms: true },
    outfit: [
      ['Male_Peasant_Body', 'tunic', { k: 4.6, base: 0.42 }], ['Male_Peasant_Legs', 'pants', { k: 4.2, base: 0.40 }], ['Male_Peasant_Feet', 'boot', { k: 4.2, base: 0.42 }],
    ],
    hair: [['Hair_Beard', 'beard', { k: 2.4, base: 0.42 }], ['Hair_Buzzed', 'beard', { k: 2.2, base: 0.38 }]],
    glove: ['glove', { k: 3.2, base: 0.46 }],
    bolts: 'miner',
  },
  smith: {
    id: 'dwarf_smith', scene: 'DwarfSmith', display: 'Dwarf Smith', role: 'smith', female: false,
    bodyKeep: { feet: false, legs: false, torso: false, hands: false, arms: false },
    outfit: [
      ['Male_Ranger_Body', 'shirt', { k: 4.4, base: 0.36 }], ['Male_Ranger_Arms', 'glove', { k: 4.0, base: 0.38 }], ['Male_Peasant_Legs', 'pants', { k: 4.2, base: 0.40 }],
      ['Male_Peasant_Feet', 'boot', { k: 4.2, base: 0.44 }],
    ],
    hair: [['Hair_Beard', 'beard', { k: 3.0, base: 0.5 }], ['Hair_Buzzed', 'beard', { k: 2.4, base: 0.42 }]],
    bolts: 'smith',
  },
  elder: {
    id: 'dwarf_elder', scene: 'DwarfElder', display: 'Dwarf Elder', role: 'elder', female: false,
    bodyKeep: { feet: false, legs: false, torso: false, hands: true, arms: true },
    outfit: [
      ['Male_Ranger_Head_Hood', 'robe', { k: 4.8, base: 0.46 }], ['Male_Ranger_Body', 'robe', { k: 4.8, base: 0.46 }], ['Male_Ranger_Legs', 'pants', { k: 4.5, base: 0.44 }],
      ['Male_Peasant_Feet', 'boot', { k: 4.2, base: 0.44 }],
    ],
    hair: [['Hair_Beard', 'beard', { k: 2.2, base: 0.55 }]],
    bolts: 'elder',
  },
  guard: {
    id: 'dwarf_guard', scene: 'DwarfGuard', display: 'Dwarf Guard', role: 'guard', female: false,
    bodyKeep: { feet: false, legs: false, torso: false, hands: false, arms: false },
    outfit: [
      ['Male_Ranger_Body', 'tunic', { k: 5.0, base: 0.46 }], ['Male_Ranger_Arms', 'glove', { k: 4.2, base: 0.42 }], ['Male_Ranger_Legs', 'pants', { k: 4.5, base: 0.46 }],
      ['Male_Peasant_Feet', 'boot', { k: 4.2, base: 0.42 }],
    ],
    hair: [['Hair_Beard', 'beard', { k: 2.2, base: 0.40 }], ['Hair_SimpleParted', 'beard', { k: 2.0, base: 0.36 }]],
    bolts: 'guard',
  },
  farmer: {
    id: 'dwarf_farmer', scene: 'DwarfFarmer', display: 'Dwarf Farmer', role: 'farmer', female: true,
    bodyKeep: { feet: false, legs: false, torso: false, hands: true, arms: true },
    outfit: [
      ['Female_Peasant_Body', 'tunic', { k: 5.2, base: 0.46 }], ['Female_Peasant_Legs', 'pants', { k: 4.6, base: 0.46 }], ['Female_Peasant_Feet', 'boot', { k: 4.2, base: 0.44 }],
    ],
    hair: [['Hair_Beard', 'beard', { k: 2.6, base: 0.46 }], ['Hair_BuzzedFemale', 'beard', { k: 2.2, base: 0.4 }]],
    bolts: 'farmer',
  },
  matron: {
    id: 'dwarf_matron', scene: 'DwarfMatron', display: 'Dwarf Matron', role: 'matron', female: true,
    bodyKeep: { feet: false, legs: false, torso: false, hands: false, arms: false },
    outfit: [
      ['Female_Ranger_Body', 'robe', { k: 5.0, base: 0.46 }], ['Female_Ranger_Arms', 'glove', { k: 4.2, base: 0.44 }], ['Female_Ranger_Legs', 'pants', { k: 4.6, base: 0.44 }],
      ['Female_Peasant_Feet', 'boot', { k: 4.2, base: 0.44 }],
    ],
    hair: [['Hair_Beard', 'beard', { k: 2.2, base: 0.56 }], ['Hair_BuzzedFemale', 'beard', { k: 2.0, base: 0.52 }]],
    bolts: 'matron',
  },
};

// ---- bolt-on shapes: ONE function per look, dwarf space. ----------------------------------------------
// ctx: { m (Model), S (surfaces), P (palette hex->linear), w(origY)->dwarfY, J (joint positions), rig }

export const BOLTS = {
  /** Miner: hard cap with a front brim and large brass headlamp, authored leather apron vest over a
   *  slate tunic (covers the torso front and back) with shoulder straps + brass rivets, belt with
   *  buckle and two pouches, leather/iron shoulder guards, leather gloves with cuffs, knee patches. */
  miner({ m, S, P, w, J }) {
    const H = S.HEAD, T = S.TORSO, A = S.ARM, L = S.LEG;
    const top = w(1.80), brow = w(1.70);
    // cap crown + brim
    ring(m, 'Head', H, (brow + 0.01 + top - 0.01) / 2, (top - 0.01 - brow - 0.01) / 2, 0.03, P.cap, { nu: 14, nt: 5, edge: hex('#7a776c'), base: -0.012 });
    panel(m, 'Head', H, -100, 100, w(1.688), w(1.712), 0.075, P.cap, { nu: 8, nt: 2, edge: hex('#7a776c') });
    ring(m, 'Head', H, brow + 0.012, 0.014, 0.04, P.leather, { nu: 14, nt: 1 });
    // larger brass headlamp on the forehead: iron back, brass housing, glow lens + hot core
    const lp = H.point(0, w(1.745), 0.052);
    boss(m, 'Head', [lp[0], lp[1], lp[2] - 0.018], Z, [[-0.024, 0.042, P.iron], [0.004, 0.052, P.brass], [0.03, 0.05, P.brass], [0.036, 0.038, P.iron]], 10);
    boss(m, 'Head', [lp[0], lp[1], lp[2] + 0.02], Z, [[0, 0.04, P.glow], [0.012, 0.03, P.hot], [0.02, 0.01, P.hot]], 10);
    // authored leather apron/vest covering the torso (front bib, back panel, hanging skirt panel)
    panel(m, 'spine_03', T, -46, 46, w(1.15), w(1.44), 0.036, P.apron, { nu: 7, nt: 5, edge: P.leatherL });
    panel(m, 'pelvis', T, -48, 48, w(0.96), w(1.13), 0.038, P.apron, { nu: 7, nt: 4, edge: P.leatherL });
    panel(m, 'spine_03', T, 138, 222, w(1.12), w(1.42), 0.034, P.apron, { nu: 7, nt: 5, edge: P.leatherL });
    panel(m, 'spine_03', T, -16, 16, w(1.22), w(1.34), 0.052, hex('#5c422b'), { nu: 3, nt: 3, edge: hex('#7a5a3a') });
    // shoulder straps joining the front bib to the back panel, with brass rivets
    for (const sx of [-1, 1]) {
      const u0 = sx * 34;
      m.begin('spine_03').wrap(T, [[u0 - 4, w(1.43)], [u0 + 4, w(1.43)], [u0 + 4 + sx * 18, w(1.54)], [u0 - 4 + sx * 18, w(1.54)]], 0.032, P.leather, { nu: 1, nt: 4, bevel: 0.05, edge: P.leatherL });
      pouch(m, 'spine_03', T, u0, w(1.38), 0.042, [0.018, 0.018, 0.012], 0.006, P.brass, P.hot);
    }
    // belt + brass buckle + two hip pouches
    const beltY = w(1.115);
    ring(m, 'pelvis', T, beltY, 0.032, 0.046, P.leather, { nu: 24, nt: 2, edge: P.leatherL });
    panel(m, 'pelvis', T, -8, 8, beltY - 0.038, beltY + 0.038, 0.056, P.brass, { nu: 2, nt: 2, edge: P.hot });
    for (const u of [-60, 62]) pouch(m, 'pelvis', T, u, beltY - 0.06, 0.052, [0.048, 0.06, 0.032], 0.012, P.leather, P.brass);
    // leather/iron shoulder guards (mirrored), seated low on the shoulder caps, clavicle-skinned
    const shp = J.get('upperarm_l'), from = m.faces.length;
    m.begin('clavicle_l').box([shp[0] * 0.94, shp[1] + 0.022, shp[2]], [0.082, 0.044, 0.10], 0.026, P.apron, [X, Y, Z], P.leatherL);
    m.begin('clavicle_l').box([shp[0] * 0.94, shp[1] + 0.06, shp[2]], [0.066, 0.026, 0.08], 0.02, P.iron, [X, Y, Z], hex('#8a9098'));
    m.mirror(from);
    // leather glove cuffs near both wrists
    const lh = J.get('lowerarm_l'), rh = J.get('lowerarm_r');
    for (const [bone, p, d] of [['lowerarm_l', [lh[0] + 0.155, lh[1], lh[2]], X], ['lowerarm_r', [rh[0] - 0.155, rh[1], rh[2]], [-1, 0, 0]]]) {
      m.begin(bone).lathe(p, d, [[-0.04, 0.056, P.leather], [0.018, 0.066, P.leatherL], [0.05, 0.066, P.leatherL], [0.058, 0.058, P.leather]], 10);
    }
    // knee patches on the leggings (mirror ONLY the patches, not the whole bolt set)
    const kf = m.faces.length;
    for (const [u0, u1] of [[-34, 34]]) panel(m, 'calf_l', L, u0, u1, w(0.40), w(0.56), 0.02, P.leather, { nu: 5, nt: 3 });
    m.mirror(kf);
  },

  /** Smith: heavy leather apron bib with chest strap, thick leather gloves cuffs, forehead goggles, single left iron pauldron, belt with tongs loop. */
  smith({ m, S, P, w, J }) {
    const H = S.HEAD, T = S.TORSO, A = S.ARM;
    const chest = w(1.40), waist = w(1.08), belly = w(0.98);
    panel(m, 'spine_03', T, -30, 30, w(1.20), chest + 0.01, 0.036, P.apron, { nu: 6, nt: 5, edge: hex('#d8ba82') });
    panel(m, 'spine_01', T, -34, 34, belly, w(1.19), 0.04, P.apron, { nu: 6, nt: 5, edge: hex('#d8ba82') });
    // apron chest pouch + brass bib rivets on the buff leather
    panel(m, 'spine_03', T, -13, 13, w(1.24), w(1.34), 0.05, hex('#96764a'), { nu: 3, nt: 3, edge: hex('#d8ba82') });
    ring(m, 'pelvis', T, waist, 0.03, 0.05, P.leather, { nu: 24, nt: 2 });
    panel(m, 'pelvis', T, -7, 7, waist - 0.036, waist + 0.036, 0.06, P.brass, { nu: 2, nt: 2, edge: P.hot });
    // apron straps over the shoulders (front to back on the torso surface)
    for (const u0 of [-18, 18]) {
      m.begin('spine_03').wrap(T, [[u0 - 4, chest], [u0 + 4, chest], [u0 + 4 + Math.sign(u0) * 30, w(1.52)], [u0 - 4 + Math.sign(u0) * 30, w(1.52)]], 0.028, P.leather, { nu: 1, nt: 4, bevel: 0.05 });
    }
    // goggles pushed up on the forehead + strap
    const gy = w(1.706);
    ring(m, 'Head', H, gy, 0.013, 0.026, P.leather, { nu: 14, nt: 1 });
    for (const sx of [-1, 1]) {
      const c = H.point(sx * 24, gy, 0.036), p = [c[0] + sx * 0.018, c[1], c[2]];
      boss(m, 'Head', [p[0], p[1], p[2] - 0.022], Z, [[-0.008, 0.034, P.iron], [0.01, 0.038, P.brass], [0.024, 0.032, P.iron], [0.022, 0.026, hex('#31485a')], [0.027, 0.012, P.ember]], 10);
    }
    // left and right iron pauldrons: compact layered caps on the shoulder balls (clavicle-skinned, pose-stable)
    const shp = J.get('upperarm_l'), from = m.faces.length;
    m.begin('clavicle_l').box([shp[0] * 0.94, shp[1] + 0.022, shp[2]], [0.088, 0.044, 0.108], 0.026, P.iron, [X, Y, Z], P.steel);
    m.begin('clavicle_l').box([shp[0] * 0.94, shp[1] + 0.06, shp[2]], [0.072, 0.028, 0.088], 0.022, P.steel, [X, Y, Z], P.brass);
    m.mirror(from);
    // gloved cuff rings near both wrists (leather bands with brass edge)
    const lh = J.get('lowerarm_l'), rh = J.get('lowerarm_r');
    for (const [bone, p, d] of [['lowerarm_l', [lh[0] + 0.15, lh[1], lh[2]], X], ['lowerarm_r', [rh[0] - 0.15, rh[1], rh[2]], [-1, 0, 0]]]) {
      m.begin(bone).lathe(p, d, [[-0.04, 0.058, P.leather], [0.018, 0.068, P.leather], [0.05, 0.068, P.leather], [0.058, 0.06, P.leather]], 10);
    }
    // belt pouch + small ember crystal charm at the hip
    pouch(m, 'pelvis', T, 58, waist - 0.07, 0.05, [0.045, 0.055, 0.03], 0.012, P.leather, P.brass);
  },

  /** Elder: long silver beard extension with two brass rings, hood shadow trim, shawl mantle over the shoulders, gem clasp, belt with book pouch, wooden staff-holder loop. */
  elder({ m, S, P, w, J }) {
    const H = S.HEAD, T = S.TORSO, A = S.ARM;
    // long beard hanging from the chin (lathe cone pointing down-forward)
    const chinY = w(1.585), chin = H.point(0, chinY, 0.01);
    m.begin('Head').lathe([0, chinY + 0.02, chin[2] - 0.01], [0, -1, 0.14], [[0, 0.07, P.beard], [0.07, 0.08, P.beard], [0.15, 0.066, P.beard], [0.24, 0.04, P.beard], [0.31, 0.016, P.beard], [0.34, 0.004, P.beard]], 10);
    for (const t of [0.09, 0.18]) m.begin('Head').lathe([0, chinY + 0.02 - t * 0.99, chin[2] - 0.01 + t * 0.14], [0, -1, 0.14], [[-0.012, 0.086 - t * 0.1, P.brass], [0, 0.092 - t * 0.1, P.brass], [0.012, 0.086 - t * 0.1, P.brass]], 10);
    // braid groove bands between the brass rings so the cone reads as a braided beard
    for (const [t, r] of [[0.13, 0.076], [0.22, 0.052]]) m.begin('Head').lathe([0, chinY + 0.02 - t * 0.99, chin[2] - 0.01 + t * 0.14], [0, -1, 0.14], [[-0.008, r, P.beard.map((v) => v * 0.55)], [0.008, r, P.beard.map((v) => v * 0.55)]], 10);
    // shawl / mantle over the shoulders and upper back: partial drape with a sloped hem, not a barrel ring
    const sh = w(1.50);
    m.begin('spine_03').wrap(T, [[-150, sh], [150, sh], [150, w(1.30)], [-150, w(1.38)]], 0.02, P.shawl, { nu: 20, nt: 4, bevel: 0.06, edge: hex('#b09a74') });
    m.begin('spine_03').wrap(T, [[-44, w(1.47)], [44, w(1.47)], [26, w(1.25)], [-26, w(1.25)]], 0.038, P.shawl, { nu: 8, nt: 5, bevel: 0.08, edge: hex('#b09a74') });
    // gem clasp
    const cp = T.point(0, w(1.455), 0.05);
    boss(m, 'spine_03', [cp[0], cp[1], cp[2] - 0.012], Z, [[-0.008, 0.036, P.brass], [0.008, 0.04, P.brass], [0.014, 0.03, P.brass]], 10);
    boss(m, 'spine_03', [cp[0], cp[1], cp[2] + 0.006], Z, [[0, 0.022, P.gem], [0.012, 0.012, P.gem], [0.016, 0.004, hex('#d8f4ff')]], 8);
    // hood rim trim around the face opening
    ring(m, 'Head', H, w(1.70), 0.018, 0.04, P.shawl, { nu: 14, nt: 1, edge: hex('#b09a74') });
    // belt with pouch + scroll case
    const beltY = w(1.12);
    ring(m, 'pelvis', T, beltY, 0.032, 0.05, P.leather ?? hex('#3a2c1e'), { nu: 24, nt: 2 });
    panel(m, 'pelvis', T, -6, 6, beltY - 0.034, beltY + 0.034, 0.06, P.brass, { nu: 2, nt: 2, edge: P.gem });
    pouch(m, 'pelvis', T, -58, beltY - 0.06, 0.05, [0.044, 0.06, 0.03], 0.012, hex('#3a2c1e'), P.brass);
    // left shoulder capelet: small robe cap on the shoulder ball (clavicle-skinned, pose-stable)
    const shp = J.get('upperarm_l');
    const from = m.faces.length; m.begin('clavicle_l').box([shp[0] * 0.94, shp[1] + 0.04, shp[2]], [0.085, 0.045, 0.1], 0.026, P.robe, [X, Y, Z], P.shawl); m.mirror(from);
  },

  /** Guard: open-face steel skull cap with brass brow band, nasal bar and red crest (eyes, brows and
   *  beard clear), twin layered pauldrons, two-tone warm-grey/cream breastplate with darker lower
   *  third and brass crest, heavy belt + tassets, knee cops. */
  guard({ m, S, P, w, J }) {
    const H = S.HEAD, T = S.TORSO, A = S.ARM, L = S.LEG;
    const top = w(1.80), browY = w(1.73);
    // open-face skull cap: brow ring sits above the eyes (eyes are at y 1.32-1.36), leaves face, mouth and beard clear
    ring(m, 'Head', H, (browY + top - 0.006) / 2, (top - 0.006 - browY) / 2, 0.036, P.steel, { nu: 16, nt: 5, edge: P.steelD, base: -0.012 });
    ring(m, 'Head', H, browY + 0.004, 0.012, 0.048, P.brass, { nu: 16, nt: 1 });
    // helmet side/back skirt: open at the face (u 62..298), from jaw to brow, so the helm reads as a proper skull cap
    m.begin('Head').wrap(H, [[62, browY], [298, browY], [298, w(1.58)], [62, w(1.58)]], 0.031, P.steel, { nu: 12, nt: 4, bevel: 0.06, edge: P.steelD });
    const np = H.point(0, browY - 0.055, 0.05);
    m.begin('Head').box([0, np[1], np[2]], [0.013, 0.062, 0.012], 0.005, P.steel, [X, Y, Z], P.steelD);
    m.begin('Head').box([0, top - 0.004 + 0.026, -0.02], [0.013, 0.032, 0.088], 0.01, P.plume, [X, Y, Z], P.brass);
    // twin layered pauldrons (mirrored): compact caps on the shoulder balls, clavicle-skinned
    const shp = J.get('upperarm_l'), from = m.faces.length;
    m.begin('clavicle_l').box([shp[0] * 0.94, shp[1] + 0.02, shp[2]], [0.092, 0.042, 0.112], 0.026, P.steel, [X, Y, Z], P.steelD);
    m.begin('clavicle_l').box([shp[0] * 0.94, shp[1] + 0.055, shp[2]], [0.078, 0.028, 0.094], 0.02, P.steelD, [X, Y, Z], P.steel);
    m.begin('clavicle_l').box([shp[0] * 0.94, shp[1] + 0.082, shp[2]], [0.058, 0.02, 0.07], 0.016, P.brass, [X, Y, Z], P.brass);
    m.mirror(from);
    // two-tone breastplate: warm grey/cream base, raised bevel ridge, darker lower third, brass crest;
    // abdomen plate below and matching dark-lower back plate
    panel(m, 'spine_03', T, -52, 52, w(1.20), w(1.43), 0.03, P.steel, { nu: 9, nt: 6, bevel: 0.07, edge: P.steelL });
    panel(m, 'spine_03', T, -50, 50, w(1.20), w(1.30), 0.036, P.steelD, { nu: 9, nt: 3, bevel: 0.09, edge: P.steel });
    panel(m, 'spine_03', T, -16, 16, w(1.28), w(1.415), 0.046, P.steelL, { nu: 4, nt: 5, bevel: 0.12, edge: P.steel });
    panel(m, 'spine_03', T, -5, 5, w(1.24), w(1.385), 0.056, P.brass, { nu: 2, nt: 4, bevel: 0.1, edge: P.hot });
    panel(m, 'spine_02', T, -46, 46, w(1.12), w(1.215), 0.032, P.steelD, { nu: 8, nt: 3, bevel: 0.08, edge: P.steel });
    panel(m, 'spine_03', T, 132, 228, w(1.20), w(1.43), 0.03, P.steel, { nu: 7, nt: 6, bevel: 0.07, edge: P.steelL });
    panel(m, 'spine_03', T, 134, 226, w(1.20), w(1.30), 0.036, P.steelD, { nu: 7, nt: 3, bevel: 0.09, edge: P.steel });
    // heavy belt, buckle, tassets (left then mirror)
    const beltY = w(1.095);
    ring(m, 'pelvis', T, beltY, 0.04, 0.036, P.glove, { nu: 24, nt: 2, edge: P.brass });
    panel(m, 'pelvis', T, -8, 8, beltY - 0.046, beltY + 0.046, 0.046, P.brass, { nu: 2, nt: 2, edge: P.hot });
    const tf = m.faces.length;
    m.begin('thigh_l').wrap(L, [[14, w(1.03)], [78, w(1.03)], [72, w(0.78)], [22, w(0.78)]], 0.03, P.steel, { nu: 5, nt: 5, bevel: 0.1, edge: P.steelD });
    m.begin('calf_l').wrap(L, [[24, w(0.56)], [66, w(0.56)], [62, w(0.42)], [30, w(0.42)]], 0.028, P.brass, { nu: 4, nt: 3, bevel: 0.12, edge: P.brass });
    m.mirror(tf);
  },

  /** Farmer: wide-brim straw hat with ribbon, front apron panel, belt with seed pouch, rolled neck kerchief, one patched hip pocket. */
  farmer({ m, S, P, w, J }) {
    const H = S.HEAD, T = S.TORSO;
    const top = w(1.80), crown = w(1.71);
    ring(m, 'Head', H, (crown + top - 0.015) / 2, (top - 0.015 - crown) / 2, 0.034, P.straw, { nu: 14, nt: 5, edge: P.strawD, base: -0.012 });
    ring(m, 'Head', H, crown, 0.016, 0.04, P.ribbon, { nu: 16, nt: 1 });
    ring(m, 'Head', H, (crown + w(1.695)) / 2, 0.012, 0.115, P.straw, { nu: 18, nt: 2, edge: P.strawD, base: -0.02 });
    // kerchief round the neck
    ring(m, 'spine_03', T, w(1.50), 0.032, 0.035, P.ribbon, { nu: 16, nt: 2 });
    // apron front from waist to above the knee
    panel(m, 'pelvis', T, -30, 30, w(0.96), w(1.10), 0.045, P.apron, { nu: 6, nt: 5, edge: hex('#e6dab4') });
    panel(m, 'spine_01', T, -26, 26, w(1.09), w(1.28), 0.04, P.apron, { nu: 6, nt: 4, edge: hex('#e6dab4') });
    // halter straps from the apron corners to the neck + a hem band: authored garment, not a stuck plate
    for (const sx of [-1, 1]) m.begin('spine_01').wrap(T, [[sx * 20 - 3, w(1.28)], [sx * 20 + 3, w(1.28)], [sx * 8 + 3, w(1.44)], [sx * 8 - 3, w(1.44)]], 0.03, P.apron, { nu: 1, nt: 3, bevel: 0.04, edge: hex('#e6dab4') });
    panel(m, 'pelvis', T, -30, 30, w(0.96), w(0.99), 0.05, hex('#b09a6a'), { nu: 6, nt: 1, edge: hex('#e6dab4') });
    const beltY = w(1.115);
    ring(m, 'pelvis', T, beltY, 0.03, 0.055, hex('#5a4028'), { nu: 24, nt: 2 });
    pouch(m, 'pelvis', T, 60, beltY - 0.07, 0.055, [0.05, 0.06, 0.032], 0.014, hex('#7a6a3a'), P.straw);
    // little shoulder cape / sun shawl at the back: sloped hem so it drapes, not a plank
    m.begin('spine_03').wrap(T, [[112, w(1.49)], [248, w(1.49)], [236, w(1.28)], [124, w(1.34)]], 0.022, P.straw, { nu: 8, nt: 4, bevel: 0.08, edge: P.strawD });
  },

  /** Matron: braided silver beard rings, gold circlet with gem, fur-trimmed shawl collar, cream apron with gold trim, wide belt + brooch, hip satchel. */
  matron({ m, S, P, w, J }) {
    const H = S.HEAD, T = S.TORSO;
    // circlet + brow gem
    ring(m, 'Head', H, w(1.712), 0.014, 0.03, P.gold, { nu: 16, nt: 1, edge: P.gem });
    const gp = H.point(0, w(1.712), 0.046);
    boss(m, 'Head', [gp[0], gp[1], gp[2] - 0.012], Z, [[-0.006, 0.03, P.gold], [0.01, 0.034, P.gold], [0.014, 0.022, P.gold]], 10);
    boss(m, 'Head', [gp[0], gp[1], gp[2] + 0.004], Z, [[0, 0.018, P.gem], [0.012, 0.008, P.gem]], 8);
    // beard braid rings: compact gold bands hugging the lower beard tip (flush inside the beard/chin silhouette)
    for (const [y, z, r] of [[1.152, 0.099, 0.036], [1.186, 0.097, 0.041]]) {
      m.begin('Head').lathe([0, y, z], [0, -1, 0.12], [[-0.009, r - 0.004, P.gold], [-0.004, r + 0.004, P.gold], [0.004, r + 0.004, P.gold], [0.009, r - 0.004, P.gold]], 10);
    }
    // shawl collar + fur trim across shoulders: partial drape, sloped hem, hugs the body
    m.begin('spine_03').wrap(T, [[-160, w(1.515)], [160, w(1.515)], [160, w(1.36)], [-160, w(1.42)]], 0.022, P.shawl, { nu: 20, nt: 4, bevel: 0.06, edge: hex('#e8c878') });
    // bodice: warm off-white upper drape + darker lower third (keeps the 3-tone grading; no clipped white)
    m.begin('spine_03').wrap(T, [[-150, w(1.505)], [150, w(1.505)], [136, w(1.37)], [-136, w(1.37)]], 0.026, P.apron, { nu: 14, nt: 4, bevel: 0.07, edge: P.apronL });
    m.begin('spine_03').wrap(T, [[-140, w(1.375)], [140, w(1.375)], [128, w(1.25)], [-128, w(1.25)]], 0.026, P.apronD, { nu: 14, nt: 3, bevel: 0.07, edge: P.apron });
    const bp = T.point(0, w(1.46), 0.052);
    boss(m, 'spine_03', [bp[0], bp[1], bp[2] - 0.012], Z, [[-0.008, 0.04, P.gold], [0.01, 0.044, P.gold], [0.016, 0.03, P.gold]], 12);
    boss(m, 'spine_03', [bp[0], bp[1], bp[2] + 0.004], Z, [[0, 0.024, P.gem], [0.012, 0.012, P.gem], [0.018, 0.004, hex('#d8f4ff')]], 8);
    // apron with gold trim
    panel(m, 'pelvis', T, -26, 26, w(0.95), w(1.1), 0.048, P.apron, { nu: 6, nt: 5, edge: P.gold });
    panel(m, 'spine_01', T, -22, 22, w(1.08), w(1.3), 0.042, P.apron, { nu: 6, nt: 4, edge: P.gold });
    panel(m, 'pelvis', T, -26, 26, w(0.95), w(0.985), 0.054, P.apronD, { nu: 6, nt: 1, edge: P.gold });
    const beltY = w(1.12);
    ring(m, 'pelvis', T, beltY, 0.032, 0.05, P.gold, { nu: 24, nt: 2, edge: hex('#f0d080') });
    panel(m, 'pelvis', T, -6, 6, beltY - 0.036, beltY + 0.036, 0.06, P.gem, { nu: 2, nt: 2, edge: P.gold });
    pouch(m, 'pelvis', T, -60, beltY - 0.065, 0.05, [0.046, 0.06, 0.032], 0.012, hex('#4a2636'), P.gold);
  },
};

// ---- assembly ----------------------------------------------------------------------------------------
function inGroup(v, keep) {
  for (const [k, re] of KEEP_GROUPS) if (re.test(v.bone)) return keep[k];
  return true;
}

async function buildLook(key) {
  const look = LOOKS[key], prof = PROFILES[key], pal = PALETTES[key];
  const P = Object.fromEntries(Object.entries(pal).filter(([, v]) => typeof v === 'string').map(([k, v]) => [k, hex(v)]));
  const dir = path.join(OUT_ROOT, look.id); fs.mkdirSync(dir, { recursive: true });
  const rigPath = path.join(dir, 'dwarf_rig.glb');
  const rig = makeDwarfRig(prof, rigPath);
  rig.clipLift = makeClipLift(key);
  const w = (origY) => rig.warp.warp([0, origY, 0])[1];
  const deform = (file) => loadWarped(rig, file);

  // pack parts in dwarf space
  const bodyParts = await deform(bodyPath(look.female));
  const [baseHair, eyes, skin] = bodyParts;
  const worn = [];
  const m = new Merge();
  const skinP = skinPaint(pal.skin);
  // optional leather glove paint on the base-body hand vertices (miner): no extra geometry needed
  const gloveP = look.glove ? clothPaint(P[look.glove[0]], look.glove[1].k, look.glove[1].base) : null;
  m.body(skin, (v) => (inGroup(v, look.bodyKeep) ? (gloveP && HAND_RE.test(v.bone) ? gloveP(v) : skinP(v)) : null));
  m.body(eyes, eyePaint(pal.eyes));
  for (const [name, key2, opt] of look.outfit) {
    for (const part of await deform(outfitPath(name))) { worn.push(part); m.body(part, clothPaint(P[key2], opt.k, opt.base)); }
  }
  const hairParts = [];
  for (const [name, key2, opt] of look.hair) for (const part of await deform(hairPath(name))) { hairParts.push(part); m.body(part, hairPaint(P[key2], opt.k, opt.base)); }

  // surfaces + bolt-ons (outer shell = worn outfit parts if any, plus skin / hair for the head)
  const J = jointFrames(rig);
  const all = [...worn, skin, ...hairParts];
  const S = {
    J,
    TORSO: new BodySurface(all, /^(pelvis|spine|clavicle|neck)/, [0, 0, -0.02], Y, Z, X, 0.42),
    HEAD: new BodySurface(all, /^(Head|neck)/, [0, 0, 0.0], Y, Z, X, 0.28),
    ARM: new BodySurface(all, /^(upperarm_l|clavicle_l|lowerarm_l)$/, [0, J.get('upperarm_l')[1], J.get('upperarm_l')[2]], X, Y, Z, 0.16), // reach 0.16: keep T-pose arm rays off the hand
    LEG: new BodySurface(all, /^(thigh_l|calf_l|pelvis)$/, [J.get('thigh_l')[0], 0, 0], Y, Z, X, 0.22),
  };
  const model = new Model(1);
  BOLTS[look.bolts]({ m: model, S, P, w, J, rig });
  m.model(model);
  const merged = m.bake(new Map([...J.keys()].map((n, i) => [n, i])));

  // raw GLB (full detail) -> simplify to budget -> LODs
  const raw = path.join(dir, 'raw.glb');
  writeDwarfCharacter(raw, { name: look.scene, meshes: [[`${look.scene}_Body`, m]], clips: CLIP_TRACKS, rig });
  const rawTris = merged.idx.length / 3;
  let source = raw;
  const ratio = Math.min(1, TARGET_TRIS / rawTris);
  if (ratio < 0.999) {
    source = path.join(dir, 'opt.glb');
    const r = spawnSync('gltfpack', ['-i', raw, '-o', source, '-noq', '-kn', '-km', '-si', ratio.toFixed(4)], { encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`gltfpack simplify failed: ${r.stderr || r.stdout}`);
  }
  const runLod = spawnSync(process.execPath, [path.join(ASSETS, 'tools', 'asset-pipeline', 'lod.mjs'), '--in', source, '--out-dir', dir, '--id', look.id, '--ratios', '1.0,0.62,0.25'], { encoding: 'utf8' });
  process.stdout.write(runLod.stdout || ''); if (runLod.status !== 0) { process.stderr.write(runLod.stderr || ''); throw new Error(`lod.mjs failed for ${look.id}`); }

  // sync to Godot (validated copy)
  const godotDir = path.join(GODOT_ROOT, look.id); fs.mkdirSync(godotDir, { recursive: true });
  const files = ['lod0', 'lod1', 'lod2'].map((l) => path.join(dir, `${look.id}_${l}.glb`));
  const sync = spawnSync(process.execPath, [path.join(ASSETS, 'tools', 'asset-pipeline', 'sync-to-godot.mjs'), ...files.flatMap((f) => ['--file', f]), '--out-dir', godotDir], { encoding: 'utf8' });
  process.stdout.write(sync.stdout || ''); if (sync.status !== 0) { process.stderr.write(sync.stderr || ''); throw new Error(`sync-to-godot failed for ${look.id}`); }

  // scene + metadata
  const res = `res://assets/models/pairs/e1-dwarves/${look.id}`;
  const tscn = `[gd_scene load_steps=4 format=3]\n\n[ext_resource type="PackedScene" path="${res}/${look.id}_lod0.glb" id="1_lod0"]\n[ext_resource type="PackedScene" path="${res}/${look.id}_lod1.glb" id="2_lod1"]\n[ext_resource type="PackedScene" path="${res}/${look.id}_lod2.glb" id="3_lod2"]\n\n[node name="${look.scene}" type="Node3D"]\n\n[node name="LOD0" parent="." instance=ExtResource("1_lod0")]\n\n[node name="LOD1" parent="." instance=ExtResource("2_lod1")]\nvisibility_range_begin = 22.0\nvisibility_range_end = 45.0\n\n[node name="LOD2" parent="." instance=ExtResource("3_lod2")]\nvisibility_range_begin = 45.0\n`;
  fs.writeFileSync(path.join(godotDir, `${look.id}.tscn`), tscn);

  // measured facts
  const glbs = {}; const tris = { raw: rawTris, simplify_ratio: Number(ratio.toFixed(4)) };
  for (const l of ['lod0', 'lod1', 'lod2']) {
    const f = path.join(dir, `${look.id}_${l}.glb`), { json, bin } = readGlb(f);
    let t = 0; const mn = [9, 9, 9], mx = [-9, -9, -9];
    for (const mesh of json.meshes) for (const prim of mesh.primitives) {
      const ia = json.accessors[prim.indices], pa = json.accessors[prim.attributes.POSITION];
      t += ia.count / 3; for (let k = 0; k < 3; k += 1) { mn[k] = Math.min(mn[k], pa.min[k]); mx[k] = Math.max(mx[k], pa.max[k]); }
    }
    glbs[l] = { file: `${look.id}_${l}.glb`, tris: t, bytes: fs.statSync(f).size, min: mn.map((v) => +v.toFixed(3)), max: mx.map((v) => +v.toFixed(3)) };
  }
  const l0 = readGlb(files[0]);
  const clipsOut = {};
  for (const a of l0.json.animations) {
    const dur = Math.max(...a.samplers.map((s) => { const acc = l0.json.accessors[s.input]; return acc.max ? acc.max[0] : 0; }));
    const src = Object.entries(CLIPS).find(([k]) => k === a.name);
    clipsOut[a.name] = { ual_library: `UAL${src[1][0]}`, ual_clip: src[1][1], loop: src[1][2], duration_s: +dur.toFixed(3), authored: false };
  }
  const meta = {
    asset_id: look.id, display_name: look.display, role: look.role, pair: 'e1-dwarves', wave: 1,
    rig: { skeleton: 'Quaternius UAL 65-joint (warped rest proportions, stock joint names/rotations)', joints: 65, clips_embedded: Object.keys(clipsOut).length },
    proportions: { height_m: +(glbs.lod0.max[1] - glbs.lod0.min[1]).toFixed(3), shoulder_width_m: +((J.get('upperarm_l')[0] - J.get('upperarm_r')[0]) + 0.2).toFixed(3), warp_profile: prof },
    footprint: { width_m: +(glbs.lod0.max[0] - glbs.lod0.min[0]).toFixed(3), depth_m: +(glbs.lod0.max[2] - glbs.lod0.min[2]).toFixed(3), height_m: +(glbs.lod0.max[1] - glbs.lod0.min[1]).toFixed(3) },
    pivot: 'ground between the feet', facing: '+Z', door_direction: null, region_tag: 'dwarf_village',
    colliders: { type: 'capsule (gameplay CharacterBody3D, not embedded)', radius_m: 0.36, height_m: +(glbs.lod0.max[1] - glbs.lod0.min[1] - 0.1).toFixed(2) },
    materials: { count: 1, name: `${look.scene}_VertexColor`, baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 0.8, profile: 'vcol' },
    triangles: { lod0: glbs.lod0.tris, lod1: glbs.lod1.tris, lod2: glbs.lod2.tris, budget: 12000, raw_before_simplify: rawTris, simplify_ratio: tris.simplify_ratio },
    lod_begin_distance_m: { lod1: 22.0, lod2: 45.0 },
    bounds: { lod0_min: glbs.lod0.min, lod0_max: glbs.lod0.max, lod1_tris: glbs.lod1.tris, lod2_tris: glbs.lod2.tris },
    clips: clipsOut,
    creature_anims_fallback: { Idle: 'Idle_Loop', Walk: 'Walk_Loop', Mine: 'TreeChopping_Loop', Carry: 'Walk_Carry_Loop', Cower: 'Crouch_Idle_Loop', Cheer: 'Yes', Repair: 'Fixing_Kneeling' },
    sources: { body: look.female ? 'Universal Base Characters/Superhero_Female_FullBody' : 'Universal Base Characters/Superhero_Male_FullBody', outfit: look.outfit.map((o) => o[0]), hair: look.hair.map((o) => o[0]), clips: 'UAL1 + UAL2 (CC0)' },
    files: { scene: `${res}/${look.id}.tscn`, lod0: `${res}/${look.id}_lod0.glb`, lod1: `${res}/${look.id}_lod1.glb`, lod2: `${res}/${look.id}_lod2.glb`, metadata: `${res}/${look.id}.json` },
  };
  fs.writeFileSync(path.join(godotDir, `${look.id}.json`), JSON.stringify(meta, null, 2) + '\n');
  fs.writeFileSync(path.join(dir, `${look.id}.json`), JSON.stringify(meta, null, 2) + '\n');
  console.log(`DONE ${look.id}: raw ${rawTris} -> lod0 ${glbs.lod0.tris} (ratio ${ratio.toFixed(3)}), lod1 ${glbs.lod1.tris}, lod2 ${glbs.lod2.tris}, height ${meta.proportions.height_m} m, clips ${Object.keys(clipsOut).length}`);
  return meta;
}

const onlyArg = process.argv.indexOf('--only');
const keys = onlyArg > 0 ? [process.argv[onlyArg + 1]] : Object.keys(LOOKS);
for (const k of keys) {
  if (!LOOKS[k]) throw new Error(`unknown look '${k}' (have: ${Object.keys(LOOKS).join(', ')})`);
  console.log(`\n=== ${k} ===`);
  await buildLook(k);
}
