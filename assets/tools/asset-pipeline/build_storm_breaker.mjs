#!/usr/bin/env node
// build_storm_breaker.mjs — TEMPEST, the Thunderhead Brawler (hero slot 2, internal id STORM_BREAKER).
//
// Reused, not modelled: the Quaternius Superhero male body, eyes, brows, beard and buzz cut, and the Ranger boots,
// bracers and knee pads (all CC0), moved onto the 65-joint UAL rig with their textures baked to vertex colour.
// Added: storm armour plates fitted to that body, one sub-mesh per origin act. Clips come from UAL1/UAL2.
//
// Usage (from ASSETS): node tools/asset-pipeline/build_storm_breaker.mjs   -> models/storm_breaker/storm_breaker_lod0/1/2.glb
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Model, hex, norm } from './lib/meshkit.mjs';
import { BodySurface, Merge, loadBody } from './lib/bodykit.mjs';
import { jointPositions, writeCharacter } from './lib/skinned.mjs';

const ASSETS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = path.join(ASSETS, 'fresh untouched assets', '3D Models'), OUT = path.join(ASSETS, 'models', 'storm_breaker');
const RANGER = path.join(SRC, 'Modular Character Outfits - Fantasy', 'Exports', 'glTF (Godot-Unreal)', 'Modular Parts');
const base = path.join(SRC, 'Universal Base Characters');
const find = (dir, name) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? find(path.join(dir, e.name), name) : e.name === name ? [path.join(dir, e.name)] : []));
const rigged = (name) => find(path.join(base, 'Hairstyles'), name).find((f) => JSON.parse(fs.readFileSync(f)).skins);
const outfit = (name) => loadBody(path.join(RANGER, `${name}.gltf`))[0];

const CLIPS = {
  idle_grounded: [1, 'Idle_Loop'], run_sprint: [1, 'Sprint_Loop'], mortal_sprint: [1, 'Jog_Fwd_Loop'], hover_idle: [1, 'Jump_Loop'],
  flight_cruise: [1, 'Jump_Loop'], flight_boost: [1, 'Jump_Loop'], stall_tumble: [2, 'Hit_Knockback'], air_brake_flip: [1, 'Roll'],
  slam_dive: [2, 'NinjaJump_Idle_Loop'], slam_impact_pose: [2, 'NinjaJump_Land'], aerial_exec_grab: [2, 'Melee_Hook'], keelbeam_brace: [1, 'Spell_Simple_Shoot'],
  swing_a: [2, 'Sword_Regular_A'], swing_b: [2, 'Sword_Regular_B'], swing_heavy: [2, 'Sword_Heavy_Combo'], hammer_throw: [2, 'OverhandThrow'],
  leap_charge: [1, 'Crouch_Idle_Loop'], leap_launch: [2, 'NinjaJump_Start'], body_check: [2, 'Shield_Dash'], call_storm: [1, 'Spell_Simple_Enter'], block: [2, 'Sword_Block'],
};

// Class colours of hero_armor.gdshader: navy = paint, bone = accent, tangerine = lantern. Alpha 0 = skin, hair, cloth, leather.
const NAVY = hex('#24486e'), NAVY_D = hex('#152b46'), BONE = hex('#b9b2a0'), BONE_D = hex('#8d8877'), GUN = hex('#3a424d'), DARK = hex('#191d24');
const GLOW = hex('#ff8a2b'), HOT = hex('#ffdca0');
const lum = (c) => c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1;
const tone = (color, k, a = 1) => [...color.map((v) => Math.min(1, v * k)), a];

const [brows, eyes, skin] = loadBody(path.join(base, 'Base Characters', 'Godot - UE', 'Superhero_Male_FullBody.gltf'));
const SUIT = /^(pelvis|spine_0[123]|thigh_[lr]|calf_[lr])$/;
const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], NY = [0, -1, 0];
const J = jointPositions();
const TORSO = new BodySurface([skin], /^(pelvis|spine|clavicle|neck)/, [0, 0, -0.02], Y, Z, X, 0.32);
const at = (b) => J.get(b);
const ARM = new BodySurface([skin], /^(upperarm_l|clavicle_l|lowerarm_l)$/, [0, at('upperarm_l')[1], at('upperarm_l')[2]], X, Y, Z, 0.16);
const THIGH = new BodySurface([skin], /^(thigh_l|pelvis)$/, [at('thigh_l')[0], 0, 0], Y, Z, X, 0.2);

function body() {
  const m = new Merge();
  m.body(skin, (v) => {
    if (/^(foot|ball)/.test(v.bone)) return null;
    const l = lum(v.tex);
    if (SUIT.test(v.bone) || (/^clavicle/.test(v.bone) && v.p[1] < 1.47)) return tone(l < 0.07 ? GUN : NAVY_D, 0.55 + l * 1.7, 0.45);
    return [...v.tex.map((c, k) => Math.min(0.42, c * [1.02, 0.92, 0.9][k])), 0];
  }, (v) => (/^calf/.test(v.bone) && v.p[1] < 0.42 ? -0.012 : 0));
  m.body(brows, () => tone(hex('#c9d2da'), 0.8, 0));
  m.body(eyes, (v) => (lum(v.tex) > 0.25 ? tone(hex('#dfe8ee'), 0.8, 0) : [...HOT, 1]));
  for (const hair of ['Hair_Beard.gltf', 'Hair_Buzzed.gltf']) for (const part of loadBody(rigged(hair))) m.body(part, (v) => tone(hex('#c9d2da'), hair === 'Hair_Beard.gltf' ? 0.45 + lum(v.tex) * 2.2 : 0.5, 0), 0.002);
  m.body(outfit('Male_Ranger_Feet_Boots'), (v) => tone(GUN, 0.35 + lum(v.tex) * 5.0, 0.4), 0.012);
  m.body(outfit('Male_Ranger_Feet_KneePads'), (v) => tone(BONE_D, 0.5 + lum(v.tex) * 3.0), 0.018);
  m.body(outfit('Male_Ranger_Arms_Bracer'), (v) => tone(NAVY, 0.45 + lum(v.tex) * 4.0), 0.014);
  return m.model(harness());
}

/** Plates every act shares: anvil breastplate, storm core, belt, tassets, back spine and rune veins. */
function harness() {
  const m = new Model(1);
  const S3 = 'spine_03';
  m.begin(S3).wrap(TORSO, [[-13, 1.44], [13, 1.44], [10, 1.2], [-10, 1.2]], 0.032, GUN, { nu: 4, nt: 8, bevel: 0.1, edge: BONE });
  // the core is a forked bolt, not a disc
  const z = TORSO.point(0, 1.34)[2] + 0.034;
  m.begin(S3).plate([0, 1.345, z], X, Y, [[-0.005, 0.085], [0.026, 0.085], [0.012, 0.02], [0.028, 0.02], [-0.014, -0.095], [-0.002, -0.012], [-0.024, -0.012]], 0.012, 0.003, HOT, GLOW);
  m.begin('pelvis').wrap(TORSO, [[-180, 1.06], [180, 1.06], [180, 0.995], [-180, 0.995]], 0.017, DARK, { nu: 36, nt: 2, bevel: 0.02 });
  m.begin('pelvis').wrap(TORSO, [[-17, 1.075], [17, 1.075], [13, 0.975], [-13, 0.975]], 0.034, BONE, { nu: 4, nt: 3, bevel: 0.12 });
  m.begin('pelvis').wrap(TORSO, [[-6, 1.05], [6, 1.05], [2, 0.995], [-2, 0.995]], 0.041, GLOW, { nu: 1, nt: 2, bevel: 0.1 });
  for (let i = 0; i < 6; i += 1) m.begin(i < 3 ? S3 : 'spine_02').wrap(TORSO, [[168, 1.45 - i * 0.055], [192, 1.45 - i * 0.055], [188, 1.41 - i * 0.055], [172, 1.41 - i * 0.055]], 0.026, i % 2 ? BONE_D : GUN, { nu: 3, nt: 2, bevel: 0.14 });
  const from = m.faces.length;
  // pectoral anvil wings and two rib bands
  m.begin(S3).wrap(TORSO, [[15, 1.45], [66, 1.44], [58, 1.33], [13, 1.29]], 0.024, NAVY, { nu: 8, nt: 7, bevel: 0.07, edge: BONE });
  m.begin(S3).wrap(TORSO, [[13, 1.275], [60, 1.315], [62, 1.275], [12, 1.232]], 0.018, BONE, { nu: 8, nt: 3, bevel: 0.09 });
  m.begin('spine_02').wrap(TORSO, [[14, 1.215], [74, 1.255], [76, 1.205], [14, 1.165]], 0.015, NAVY_D, { nu: 8, nt: 3, bevel: 0.09, edge: BONE_D });
  m.begin(S3).wrap(TORSO, [[108, 1.44], [164, 1.46], [164, 1.3], [112, 1.29]], 0.022, NAVY, { nu: 8, nt: 7, bevel: 0.07, edge: BONE });
  // tassets hang from the belt and follow the thigh
  for (const [u0, u1, len, c] of [[-8, 34, 0.19, NAVY], [40, 82, 0.22, NAVY_D], [88, 130, 0.2, NAVY]]) {
    m.begin('thigh_l').wrap(THIGH, [[u0, 0.965], [u1, 0.965], [u1 - 7, 0.965 - len], [u0 + 7, 0.965 - len]], 0.026, c, { nu: 6, nt: 6, bevel: 0.08, edge: BONE });
    m.begin('thigh_l').wrap(THIGH, [[(u0 + u1) / 2 - 3, 0.93], [(u0 + u1) / 2 + 3, 0.93], [(u0 + u1) / 2 + 1, 0.83], [(u0 + u1) / 2 - 1, 0.83]], 0.0305, GLOW, { nu: 1, nt: 4, bevel: 0.1 });
  }
  // lightning scars: jagged veins from shoulder to elbow
  for (const [u, sway] of [[60, 24], [-20, -20]]) for (let i = 0; i < 6; i += 1) {
    const t = 0.245 + i * 0.034, a = u + (i % 2 ? sway : 0), b = u + (i % 2 ? 0 : sway);
    m.begin('upperarm_l').wrap(ARM, [[a - 3, t], [a + 3, t], [b + 3, t + 0.036], [b - 3, t + 0.036]], 0.0025, GLOW, { nu: 1, nt: 3, bevel: 0.02 });
  }
  m.mirror(from);
  return m;
}

const cap = (m, rows) => { // overlapping cloud-bank plates round the shoulder
  rows.forEach(([t0, t1, lift, u0, u1, n], r) => {
    for (let i = 0; i < n; i += 1) {
      const w = (u1 - u0) / n, a = u0 + i * w;
      m.begin(r ? 'upperarm_l' : 'clavicle_l').wrap(ARM, [[a + 1.5, t0], [a + w - 1.5, t0], [a + w - 6, t1], [a + 6, t1]], lift, (i + r) % 2 ? NAVY : NAVY_D, { nu: 5, nt: 5, bevel: 0.12, edge: BONE });
    }
  });
};

function act1() { // one salvaged shoulder plate and a leather baldric
  const m = new Model(1);
  cap(m, [[0.16, 0.225, 0.028, -70, 80, 2], [0.215, 0.29, 0.02, -60, 70, 2]]);
  for (let i = 0; i < 9; i += 1) {
    const u = 38 - i * 11, y = 1.47 - i * 0.045;
    m.begin('spine_03').wrap(TORSO, [[u, y + 0.03], [u + 12, y + 0.075], [u + 12, y + 0.025], [u, y - 0.02]], 0.036, DARK, { nu: 2, nt: 2, bevel: 0.03 });
  }
  return m;
}

function act2() { // full storm mantle
  const m = new Model(1);
  cap(m, [[0.12, 0.215, 0.05, -100, 110, 4], [0.195, 0.27, 0.042, -88, 96, 4], [0.255, 0.33, 0.028, -76, 84, 3]]);
  for (let i = 0; i < 3; i += 1) m.begin('spine_03').wrap(TORSO, [[24 + i * 46, 1.5], [66 + i * 46, 1.505], [62 + i * 46, 1.45], [28 + i * 46, 1.445]], 0.04, i % 2 ? NAVY_D : NAVY, { nu: 5, nt: 3, bevel: 0.1, edge: BONE });
  m.mirror(0);
  return m;
}

function act3() { // the mantle again, crowned with lightning rods
  const m = act2(), from = m.faces.length;
  for (const [u, len] of [[-52, 0.2], [-14, 0.27], [24, 0.2]]) {
    const p = ARM.point(u, 0.18, 0.04), d = norm([0.35, Math.cos((u * Math.PI) / 180), Math.sin((u * Math.PI) / 180) * 0.8]);
    m.begin('clavicle_l').lathe(p, d, [[-0.02, 0.022, GUN], [0.02, 0.019, BONE], [0.03, 0.012, GUN], [len * 0.7, 0.008, GUN], [len * 0.7, 0.013, GLOW], [len, 0, HOT]], 8);
  }
  m.begin('spine_03').wrap(TORSO, [[20, 1.425], [54, 1.42], [50, 1.41], [20, 1.415]], 0.031, GLOW, { nu: 5, nt: 1, bevel: 0.1 });
  const mirrored = m.faces.length;
  m.mirror(from);
  return mirrored ? m : m;
}

const hand = at('hand_l'), foot = at('foot_l');
const flip = (p) => [-p[0], p[1], p[2]];
const sockets = [
  ['Socket_ChestCore', 'spine_03', [0, 1.345, 0.2], Z], ['Socket_HeadVisor', 'Head', [0, 1.7, 0.12], Z], ['Socket_BackFlaps', 'spine_03', [0, 1.4, -0.2], [0, 0, -1]],
  ['Socket_PalmL', 'hand_l', [hand[0] + 0.08, hand[1] - 0.03, hand[2]], NY], ['Socket_PalmR', 'hand_r', flip([hand[0] + 0.08, hand[1] - 0.03, hand[2]]), NY],
  ['Socket_ShoulderPodL', 'clavicle_l', [0.17, 1.58, -0.06], Z], ['Socket_ShoulderPodR', 'clavicle_r', [-0.17, 1.58, -0.06], Z],
  ['Socket_BootJetL', 'foot_l', [foot[0], 0.02, 0], NY], ['Socket_BootJetR', 'foot_r', [-foot[0], 0.02, 0], NY],
  // the maul crosses the closed fist: its shaft (+Y) points out of the front of the T-pose hand
  ['Socket_HandR', 'hand_r', flip([hand[0] + 0.085, hand[1] - 0.035, hand[2] + 0.005]), NY],
];

fs.mkdirSync(OUT, { recursive: true });
const raw = path.join(OUT, 'raw.glb');
writeCharacter(raw, { name: 'Tempest', meshes: [['Tempest_Body', body()], ['Act1_SalvageBaldric', act1()], ['Act2_StormMantle', act2()], ['Act3_RodMantle', act3()]], sockets, clips: CLIPS });
const r = spawnSync(process.execPath, [path.join(ASSETS, 'tools', 'asset-pipeline', 'lod.mjs'), '--in', raw, '--out-dir', OUT, '--id', 'storm_breaker'], { stdio: 'inherit' });
process.exit(r.status ?? 1);
