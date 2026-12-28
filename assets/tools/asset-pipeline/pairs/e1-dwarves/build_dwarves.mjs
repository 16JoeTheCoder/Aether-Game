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
// the warped rig: stock UAL pelvis drops no longer match the shortened leg reach, so feet sank
// 5 cm (idle) to 35 cm (cower/death). Constant lifts centre the stride dip; envelopes match the
// kneel / lie-down windows. Pose-delta curves only — no skinning or rest-pose changes.
const smooth01 = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const CLIP_LIFT = {
  idle: () => 0.045, talk: () => 0.045, cheer: () => 0.045, hit: () => 0.05, mine: () => 0.05,
  walk: () => 0.12, carry: () => 0.12, run: () => 0.16, attack: () => 0.15,
  cower: () => 0.33,
  repair: (t) => 0.29 * smooth01(0.35, 0.75, t) * (1 - smooth01(4.5, 5.15, t)),
  death: (t) => 0.34 * smooth01(0.55, 1.15, t),
};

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
  miner: { skin: [1.0, 0.95, 0.88], eyes: '#3a5a8a', tunic: '#9a5a2a', pants: '#4a3a2c', boot: '#3a2a1c', leather: '#2e2218', brass: '#c8963c', iron: '#565b63', glow: '#ffb347', hot: '#ffe2a8', beard: '#b4642c', cap: '#5c5a52' },
  smith: { skin: [0.92, 0.84, 0.76], eyes: '#4a3a2a', apron: '#5a3d26', leather: '#3a2c20', pants: '#2e2c2c', boot: '#2c221a', glove: '#6a4a30', iron: '#4c5158', steel: '#7c838c', brass: '#c8963c', ember: '#ff7a2a', hot: '#ffd9a0', beard: '#3a2f2b' },
  elder: { skin: [0.98, 0.93, 0.88], eyes: '#5a7a9a', robe: '#3b4660', pants: '#2e3444', boot: '#3a2e22', shawl: '#8a7454', beard: '#d2d0c8', wood: '#7a5a36', brass: '#b99048', gem: '#6ad0e8' },
  guard: { skin: [1.0, 0.94, 0.86], eyes: '#3a5a8a', tunic: '#34506e', pants: '#3a3f48', boot: '#2e2a28', glove: '#5a4a3a', steel: '#8a93a0', steelD: '#5c6470', brass: '#c8963c', beard: '#6b4526', plume: '#a83a2c' },
  farmer: { skin: [1.0, 0.96, 0.9], eyes: '#4a7a4a', tunic: '#6b8a3a', pants: '#8a7a4a', boot: '#4a3626', apron: '#c9b98a', straw: '#d9b85a', strawD: '#b08e3a', ribbon: '#b04a3a', beard: '#a8642e' },
  matron: { skin: [0.99, 0.94, 0.88], eyes: '#5a5a8a', robe: '#6e2f44', glove: '#4a2636', pants: '#4a2636', boot: '#3a2a22', shawl: '#c9a14a', apron: '#d8cfc0', gold: '#d8b04c', gem: '#46c8d8', beard: '#d8d4ca' },
};

// Wear lists: [partName, paletteKey, params?]. Cloth parts use clothPaint; skin comes from the base body.
export const LOOKS = {
  miner: {
    id: 'dwarf_miner', scene: 'DwarfMiner', display: 'Dwarf Miner', role: 'miner', female: false,
    bodyKeep: { feet: false, legs: false, torso: false, hands: true, arms: true },
    outfit: [
      ['Male_Peasant_Body', 'tunic', { k: 3.0, base: 0.34 }], ['Male_Peasant_Legs', 'pants', { k: 4.5, base: 0.42 }], ['Male_Peasant_Feet', 'boot', { k: 4.2, base: 0.42 }],
    ],
    hair: [['Hair_Beard', 'beard', { k: 2.6, base: 0.44 }], ['Hair_Buzzed', 'beard', { k: 2.2, base: 0.38 }]],
    bolts: 'miner',
  },
  smith: {
    id: 'dwarf_smith', scene: 'DwarfSmith', display: 'Dwarf Smith', role: 'smith', female: false,
    bodyKeep: { feet: false, legs: false, torso: false, hands: false, arms: false },
    outfit: [
      ['Male_Ranger_Body', 'apron', { k: 5.0, base: 0.42 }], ['Male_Ranger_Arms', 'glove', { k: 4.2, base: 0.44 }], ['Male_Peasant_Legs', 'pants', { k: 4.5, base: 0.46 }],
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
    hair: [['Hair_Beard', 'beard', { k: 2.6, base: 0.46 }], ['Hair_SimpleParted', 'beard', { k: 2.2, base: 0.4 }]],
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
  /** Miner: hard cap with a front brim and headlamp, leather belt with two pouches, one left shoulder guard, knee patches. */
  miner({ m, S, P, w, J }) {
    const H = S.HEAD, T = S.TORSO, A = S.ARM, L = S.LEG;
    const top = w(1.80), brow = w(1.70);
    // cap crown + brim
    ring(m, 'Head', H, (brow + 0.01 + top - 0.01) / 2, (top - 0.01 - brow - 0.01) / 2, 0.03, P.cap, { nu: 14, nt: 5, edge: hex('#7a776c'), base: -0.012 });
    panel(m, 'Head', H, -100, 100, w(1.688), w(1.712), 0.075, P.cap, { nu: 8, nt: 2, edge: hex('#7a776c') });
    ring(m, 'Head', H, brow + 0.012, 0.014, 0.04, P.leather, { nu: 14, nt: 1 });
    // headlamp on the forehead
    const lp = H.point(0, w(1.745), 0.052);
    boss(m, 'Head', [lp[0], lp[1], lp[2] - 0.012], Z, [[-0.02, 0.034, P.iron], [0.006, 0.04, P.brass], [0.022, 0.034, P.iron], [0.02, 0.026, P.iron]], 10);
    boss(m, 'Head', [lp[0], lp[1], lp[2] + 0.016], Z, [[0, 0.027, P.glow], [0.008, 0.02, P.hot], [0.012, 0.008, P.hot]], 10);
    // belt + buckle + two hip pouches
    const beltY = w(1.13);
    ring(m, 'pelvis', T, beltY, 0.034, 0.03, P.leather, { nu: 24, nt: 2 });
    panel(m, 'pelvis', T, -7, 7, beltY - 0.04, beltY + 0.04, 0.04, P.brass, { nu: 2, nt: 2, edge: P.hot });
    for (const u of [-58, 64]) pouch(m, 'pelvis', T, u, beltY - 0.055, 0.03, [0.046, 0.058, 0.03], 0.012, P.leather, P.brass);
    // left shoulder guard (mirrored): compact cap on the shoulder ball, skinned to clavicle so it
    // stays seated in every clip (arm-sleeve wraps authored on the bind arm floated at head height)
    const shp = J.get('upperarm_l'), from = m.faces.length;
    m.begin('clavicle_l').box([shp[0] * 0.94, shp[1] + 0.035, shp[2]], [0.085, 0.05, 0.105], 0.028, P.leather, [X, Y, Z], P.brass);
    m.begin('clavicle_l').box([shp[0] * 0.94, shp[1] + 0.075, shp[2]], [0.07, 0.028, 0.085], 0.02, P.iron, [X, Y, Z], P.brass);
    m.mirror(from);
    // knee patches on the leggings (mirror ONLY the patches, not the whole bolt set)
    const kf = m.faces.length;
    for (const [u0, u1] of [[-34, 34]]) panel(m, 'calf_l', L, u0, u1, w(0.40), w(0.56), 0.02, P.leather, { nu: 5, nt: 3 });
    m.mirror(kf);
  },

  /** Smith: heavy leather apron bib with chest strap, thick leather gloves cuffs, forehead goggles, single left iron pauldron, belt with tongs loop. */
  smith({ m, S, P, w, J }) {
    const H = S.HEAD, T = S.TORSO, A = S.ARM;
    const chest = w(1.40), waist = w(1.08), belly = w(0.98);
    panel(m, 'spine_03', T, -30, 30, w(1.20), chest + 0.01, 0.036, P.apron, { nu: 6, nt: 5, edge: hex('#8a6440') });
    panel(m, 'spine_01', T, -34, 34, belly, w(1.19), 0.04, P.apron, { nu: 6, nt: 5, edge: hex('#8a6440') });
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
    // left iron pauldron: compact layered cap on the shoulder ball (clavicle-skinned, pose-stable)
    const shp = J.get('upperarm_l'), from = m.faces.length;
    m.begin('clavicle_l').box([shp[0] * 0.94, shp[1] + 0.035, shp[2]], [0.09, 0.05, 0.11], 0.028, P.iron, [X, Y, Z], P.steel);
    m.begin('clavicle_l').box([shp[0] * 0.94, shp[1] + 0.078, shp[2]], [0.075, 0.03, 0.09], 0.022, P.steel, [X, Y, Z], P.brass);
    m.mirror(from);
    // gloved cuff rings (thick leather bands round the upper arm surface is not possible on ARM for forearms, so use wrist-wraps on the torso-free arm via lathe on hand/lowerarm bones)
    const lh = J.get('lowerarm_l'), rh = J.get('lowerarm_r');
    for (const [bone, p, d] of [['lowerarm_l', [lh[0] + 0.06, lh[1], lh[2]], X], ['lowerarm_r', [rh[0] - 0.06, rh[1], rh[2]], [-1, 0, 0]]]) {
      m.begin(bone).lathe(p, d, [[-0.055, 0.062, P.apron], [-0.045, 0.072, P.leather], [0.01, 0.072, P.leather], [0.02, 0.064, P.apron]], 10);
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

  /** Guard: steel skull helm with brow band and nasal bar, twin layered pauldrons, breastplate with brass crest, heavy belt + tassets, knee cops. */
  guard({ m, S, P, w, J }) {
    const H = S.HEAD, T = S.TORSO, A = S.ARM, L = S.LEG;
    const top = w(1.80);
    // skull helm + brass brow band + nasal bar + cheek plates
    ring(m, 'Head', H, (w(1.675) + top - 0.005) / 2, (top - 0.005 - w(1.675)) / 2, 0.036, P.steel, { nu: 16, nt: 6, edge: P.steelD, base: -0.012 });
    ring(m, 'Head', H, w(1.675), 0.016, 0.048, P.brass, { nu: 16, nt: 1 });
    const np = H.point(0, w(1.66), 0.05);
    m.begin('Head').box([0, np[1] - 0.045, np[2]], [0.016, 0.07, 0.013], 0.006, P.steel, [X, Y, Z], P.steelD);
    const crest = H.point(0, w(1.795), 0.0);
    m.begin('Head').box([0, crest[1], crest[2]], [0.016, 0.028, 0.075], 0.01, P.plume, [X, Y, Z], P.brass);
    // twin layered pauldrons (mirrored): compact caps on the shoulder balls, clavicle-skinned
    const shp = J.get('upperarm_l'), from = m.faces.length;
    m.begin('clavicle_l').box([shp[0] * 0.94, shp[1] + 0.03, shp[2]], [0.095, 0.045, 0.115], 0.028, P.steel, [X, Y, Z], P.brass);
    m.begin('clavicle_l').box([shp[0] * 0.94, shp[1] + 0.068, shp[2]], [0.08, 0.03, 0.095], 0.022, P.steelD, [X, Y, Z], P.steel);
    m.begin('clavicle_l').box([shp[0] * 0.94, shp[1] + 0.096, shp[2]], [0.06, 0.022, 0.07], 0.018, P.brass, [X, Y, Z], P.brass);
    m.mirror(from);
    // breastplate front + back plate with brass crest
    panel(m, 'spine_03', T, -52, 52, w(1.20), w(1.43), 0.03, P.steel, { nu: 9, nt: 6, bevel: 0.07, edge: P.steelD });
    panel(m, 'spine_03', T, -9, 9, w(1.24), w(1.40), 0.042, P.brass, { nu: 2, nt: 5, bevel: 0.1, edge: P.brass });
    panel(m, 'spine_02', T, -46, 46, w(1.12), w(1.215), 0.032, P.steelD, { nu: 8, nt: 3, bevel: 0.08, edge: P.steel });
    panel(m, 'spine_03', T, 132, 228, w(1.20), w(1.43), 0.03, P.steel, { nu: 7, nt: 6, bevel: 0.07, edge: P.steelD });
    // heavy belt, buckle, tassets (left then mirror)
    const beltY = w(1.095);
    ring(m, 'pelvis', T, beltY, 0.04, 0.036, P.glove, { nu: 24, nt: 2, edge: P.brass });
    panel(m, 'pelvis', T, -8, 8, beltY - 0.046, beltY + 0.046, 0.046, P.brass, { nu: 2, nt: 2, edge: P.brass });
    const tf = m.faces.length;
    m.begin('thigh_l').wrap(L, [[14, w(1.03)], [78, w(1.03)], [72, w(0.78)], [22, w(0.78)]], 0.03, P.steel, { nu: 5, nt: 5, bevel: 0.1, edge: P.brass });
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
    // beard braid rings
    const chinY = w(1.59), chin = H.point(0, chinY, 0.012);
    for (const t of [0.03, 0.075]) m.begin('Head').lathe([0, chinY - t, chin[2] + 0.012 * t * 4], [0, -1, 0.1], [[-0.012, 0.07 - t * 0.3, P.gold], [0, 0.078 - t * 0.3, P.gold], [0.012, 0.07 - t * 0.3, P.gold]], 10);
    // shawl collar + fur trim across shoulders: partial drape, sloped hem, hugs the body
    m.begin('spine_03').wrap(T, [[-160, w(1.515)], [160, w(1.515)], [160, w(1.36)], [-160, w(1.42)]], 0.022, P.shawl, { nu: 20, nt: 4, bevel: 0.06, edge: hex('#e8c878') });
    m.begin('spine_03').wrap(T, [[-150, w(1.50)], [150, w(1.50)], [128, w(1.25)], [-128, w(1.25)]], 0.026, P.apron, { nu: 14, nt: 6, bevel: 0.07, edge: hex('#f2ead8') });
    const bp = T.point(0, w(1.46), 0.052);
    boss(m, 'spine_03', [bp[0], bp[1], bp[2] - 0.012], Z, [[-0.008, 0.04, P.gold], [0.01, 0.044, P.gold], [0.016, 0.03, P.gold]], 12);
    boss(m, 'spine_03', [bp[0], bp[1], bp[2] + 0.004], Z, [[0, 0.024, P.gem], [0.012, 0.012, P.gem], [0.018, 0.004, hex('#d8f4ff')]], 8);
    // apron with gold trim
    panel(m, 'pelvis', T, -26, 26, w(0.95), w(1.1), 0.048, P.apron, { nu: 6, nt: 5, edge: P.gold });
    panel(m, 'spine_01', T, -22, 22, w(1.08), w(1.3), 0.042, P.apron, { nu: 6, nt: 4, edge: P.gold });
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
  rig.clipLift = CLIP_LIFT;
  const w = (origY) => rig.warp.warp([0, origY, 0])[1];
  const deform = (file) => loadWarped(rig, file);

  // pack parts in dwarf space
  const bodyParts = await deform(bodyPath(look.female));
  const [baseHair, eyes, skin] = bodyParts;
  const worn = [];
  const m = new Merge();
  const skinP = skinPaint(pal.skin);
  m.body(skin, (v) => (inGroup(v, look.bodyKeep) ? skinP(v) : null));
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
