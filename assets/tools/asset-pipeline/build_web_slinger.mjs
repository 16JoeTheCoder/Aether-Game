#!/usr/bin/env node
// build_web_slinger.mjs — SKEIN, the Loom-Line Slinger (hero slot 3, internal id WEB_SLINGER).
//
// Reused, not modelled: the Quaternius Superhero female body and the Ranger hood, bracers, boots, knee pads and belts
// (all CC0), moved onto the 65-joint UAL rig with their textures baked to vertex colour. Clips come from UAL1/UAL2.
// Added: eight-lens goggles, wrapped line bands and one harness per origin act, plus three attachments that the game
// hangs on sockets: wrist spinnerets, chest emblem and the jointed loom leg (four of them in Act 3).
//
// Usage (from ASSETS): node tools/asset-pipeline/build_web_slinger.mjs
//   -> models/web_slinger/web_slinger_lod0/1/2.glb, wrist_spinneret_lod0.glb, chest_emblem_lod0.glb, loom_leg_lod0.glb
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Model, hex, norm } from './lib/meshkit.mjs';
import { BodySurface, Merge, fitOver, loadBody } from './lib/bodykit.mjs';
import { jointPositions, writeCharacter } from './lib/skinned.mjs';
import { Part, writeProp } from './lib/props.mjs';

const ASSETS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = path.join(ASSETS, 'fresh untouched assets', '3D Models'), OUT = path.join(ASSETS, 'models', 'web_slinger');
const RANGER = path.join(SRC, 'Modular Character Outfits - Fantasy', 'Exports', 'glTF (Godot-Unreal)', 'Modular Parts');
const BODY = path.join(SRC, 'Universal Base Characters', 'Base Characters', 'Godot - UE', 'Superhero_Female_FullBody.gltf');
const outfit = (name) => loadBody(path.join(RANGER, `${name}.gltf`));

const CLIPS = {
  idle_grounded: [1, 'Idle_Loop'], run_sprint: [1, 'Sprint_Loop'], mortal_sprint: [1, 'Jog_Fwd_Loop'], hover_idle: [2, 'NinjaJump_Idle_Loop'],
  flight_cruise: [2, 'NinjaJump_Idle_Loop'], flight_boost: [2, 'Slide_Loop'], stall_tumble: [2, 'Hit_Knockback'], air_brake_flip: [1, 'Roll'],
  slam_dive: [2, 'Slide_Loop'], slam_impact_pose: [2, 'NinjaJump_Land'], aerial_exec_grab: [2, 'Melee_Hook'], keelbeam_brace: [1, 'Spell_Simple_Shoot'],
  web_shot: [1, 'Spell_Simple_Shoot'], web_throw: [2, 'OverhandThrow'], web_yank: [2, 'Melee_Hook'], wall_cling: [1, 'Crouch_Idle_Loop'],
  leap_launch: [2, 'NinjaJump_Start'], jab: [1, 'Punch_Jab'], cross: [1, 'Punch_Cross'], blitz_dash: [2, 'Sword_Dash'], sense: [1, 'Spell_Simple_Enter'],
};

// Class colours of hero_armor.gdshader: navy = paint, bone = accent, tangerine = lantern. Alpha below 1 = cloth and skin.
const NAVY = hex('#24486e'), NAVY_D = hex('#152b46'), BONE = hex('#b9b2a0'), BONE_D = hex('#8d8877'), GUN = hex('#3a424d'), DARK = hex('#191d24'), INK = hex('#2b303b');
const GLOW = hex('#ff8a2b'), HOT = hex('#ffdca0');
const lum = (c) => c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1;
const tone = (color, k, a = 1) => [...color.map((v) => Math.min(1, v * k)), a];

const [, , skin] = loadBody(BODY);
const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], NY = [0, -1, 0];
const J = jointPositions(), at = (b) => J.get(b);
const TORSO = new BodySurface([skin], /^(pelvis|spine|clavicle|neck)/, [0, 0, -0.02], Y, Z, X, 0.32);
const HEAD = new BodySurface([skin], /^(Head|neck)/, [0, 0, 0.0], Y, Z, X, 0.2);
const ARM = new BodySurface([skin], /^(upperarm_l|clavicle_l|lowerarm_l|hand_l)$/, [0, at('upperarm_l')[1], at('upperarm_l')[2]], X, Y, Z, 0.16);
const THIGH = new BodySurface([skin], /^(thigh_l|pelvis)$/, [at('thigh_l')[0], 0, 0], Y, Z, X, 0.2);
const ACC = /^(clavicle|upperarm|thigh)/;

function body() {
  const m = new Merge();
  m.body(skin, (v) => {
    if (/^(foot|ball)/.test(v.bone)) return null;
    const l = 0.7 + lum(v.tex) * 1.2, side = Math.abs(v.p[0]);
    if (/^(Head|neck)/.test(v.bone)) return tone(DARK, l, 0.45); // full mask
    if (/^(hand|index|middle|ring|pinky|thumb|lowerarm)/.test(v.bone)) return tone(NAVY, l, 0.55);
    if (ACC.test(v.bone) && (side > 0.13 || v.p[1] < 0.9)) return tone(INK, l * 0.9, 0.55);
    if (/^(spine|pelvis)/.test(v.bone) && side > 0.1 && v.p[1] < 1.2) return tone(INK, l * 0.9, 0.55);
    return tone(NAVY, l, 0.55);
  }, (v) => (/^calf/.test(v.bone) && v.p[1] < 0.42 ? -0.012 : 0.002));
  const wear = (name, paint, inflate) => { for (const part of outfit(name)) m.body(fitOver(part, [skin], 0.006), paint, inflate); };
  wear('Female_Ranger_Head_Hood', (v) => tone(NAVY_D, 0.7 + lum(v.tex) * 5.0, 0.35), 0.006);
  wear('Female_Ranger_Feet_Boots', (v) => tone(NAVY, 0.45 + lum(v.tex) * 4.5, 0.55), 0.006);
  wear('Female_Ranger_Feet_Kneepads', (v) => tone(GUN, 0.6 + lum(v.tex) * 4.0), 0.012);
  wear('Female_Ranger_Arms_Bracer', (v) => tone(GUN, 0.5 + lum(v.tex) * 4.0), 0.006);
  return m.model(harness());
}

/** Shared by every act: goggles, wound bands on the limbs, a sash and the emblem's bed. */
function harness() {
  const m = new Model(1);
  // jumping-spider goggles: two big lenses, one small pair outside, one above
  const lens = (x, y, r, tilt) => {
    const z = HEAD.point((Math.atan2(x, 0.09) * 180) / Math.PI, y)[2] + 0.004, d = norm([tilt, 0.02, 1]);
    m.begin('Head').lathe([x, y, z], d, [[-0.03, r * 1.28, DARK], [0.006, r * 1.3, GUN], [0.014, r * 1.12, BONE], [0.011, r, HOT], [0.017, 0, GLOW]], r > 0.02 ? 14 : 8);
  };
  const from0 = m.faces.length;
  lens(0.032, 1.675, 0.024, 0.16); lens(0.071, 1.692, 0.011, 0.7); lens(0.027, 1.72, 0.009, 0.1);
  m.mirror(from0);
  m.begin('Head').wrap(HEAD, [[-60, 1.625], [60, 1.625], [40, 1.572], [-40, 1.572]], 0.012, GUN, { nu: 8, nt: 4, bevel: 0.12, edge: BONE_D }); // breather
  for (const u of [-14, 0, 14]) m.begin('Head').wrap(HEAD, [[u - 2.5, 1.612], [u + 2.5, 1.612], [u + 2.5, 1.585], [u - 2.5, 1.585]], 0.0165, GLOW, { nu: 1, nt: 1, bevel: 0.1 });
  m.begin('spine_03').wrap(TORSO, [[-17, 1.405], [17, 1.405], [9, 1.275], [-9, 1.275]], 0.014, DARK, { nu: 5, nt: 5, bevel: 0.1, edge: BONE });
  m.begin('pelvis').wrap(TORSO, [[-180, 1.045], [180, 1.045], [180, 0.99], [-180, 0.99]], 0.015, DARK, { nu: 36, nt: 2, bevel: 0.03 });
  for (const u of [-46, 0, 46]) m.begin('pelvis').wrap(TORSO, [[u - 9, 1.055], [u + 9, 1.055], [u + 7, 0.98], [u - 7, 0.98]], 0.03, u ? GUN : BONE, { nu: 3, nt: 3, bevel: 0.14, edge: BONE });
  const from = m.faces.length;
  // line wound round the limbs: three turns on the arm, three on the thigh, two on the ribs
  for (const [t, bone] of [[0.26, 'upperarm_l'], [0.3, 'upperarm_l'], [0.34, 'upperarm_l'], [0.52, 'lowerarm_l']]) for (let i = 0; i < 6; i += 1) m.begin(bone).wrap(ARM, [[i * 60, t + 0.004 * i], [i * 60 + 60, t + 0.004 * (i + 1)], [i * 60 + 60, t + 0.004 * (i + 1) + 0.013], [i * 60, t + 0.004 * i + 0.013]], 0.007, BONE, { nu: 3, nt: 1, bevel: 0.02 });
  for (const t of [0.84, 0.79, 0.74]) for (let i = 0; i < 8; i += 1) m.begin('thigh_l').wrap(THIGH, [[i * 45, t - 0.004 * i], [i * 45 + 45, t - 0.004 * (i + 1)], [i * 45 + 45, t - 0.004 * (i + 1) - 0.014], [i * 45, t - 0.004 * i - 0.014]], 0.007, BONE, { nu: 3, nt: 1, bevel: 0.02 });
  m.begin('thigh_l').wrap(THIGH, [[62, 0.83], [112, 0.83], [106, 0.7], [68, 0.7]], 0.03, GUN, { nu: 5, nt: 5, bevel: 0.1, edge: BONE }); // cartridge case
  for (let i = 0; i < 3; i += 1) m.begin('thigh_l').wrap(THIGH, [[74 + i * 11, 0.81], [79 + i * 11, 0.81], [79 + i * 11, 0.73], [74 + i * 11, 0.73]], 0.034, GLOW, { nu: 1, nt: 3, bevel: 0.1 });
  // chest lines running from emblem to shoulder and hip
  m.begin('spine_03').wrap(TORSO, [[16, 1.4], [40, 1.47], [44, 1.45], [16, 1.375]], 0.007, BONE, { nu: 5, nt: 1, bevel: 0.03 });
  m.begin('spine_02').wrap(TORSO, [[10, 1.275], [44, 1.12], [48, 1.13], [13, 1.29]], 0.007, BONE, { nu: 6, nt: 1, bevel: 0.03 });
  m.mirror(from);
  return m;
}

function act1() { // patched canvas: one shoulder guard, a coil of line across the back
  const m = new Model(1);
  m.begin('clavicle_l').wrap(ARM, [[-60, 0.15], [80, 0.15], [66, 0.235], [-46, 0.235]], 0.02, BONE_D, { nu: 7, nt: 4, bevel: 0.1, edge: BONE });
  for (let i = 0; i < 4; i += 1) m.begin('spine_03').wrap(TORSO, [[140 + i * 3, 1.44 - i * 0.035], [220 - i * 3, 1.44 - i * 0.035], [220 - i * 3, 1.418 - i * 0.035], [140 + i * 3, 1.418 - i * 0.035]], 0.03, i % 2 ? BONE : BONE_D, { nu: 8, nt: 2, bevel: 0.05 });
  return m;
}

function act2() { // fitted loom harness: two layered shoulder guards and a line reel on the back
  const m = new Model(1);
  m.begin('clavicle_l').wrap(ARM, [[-80, 0.13], [90, 0.13], [70, 0.225], [-60, 0.225]], 0.03, NAVY, { nu: 8, nt: 5, bevel: 0.1, edge: BONE });
  m.begin('upperarm_l').wrap(ARM, [[-60, 0.2], [76, 0.2], [58, 0.27], [-42, 0.27]], 0.02, BONE_D, { nu: 7, nt: 4, bevel: 0.1, edge: BONE });
  m.begin('spine_03').wrap(TORSO, [[52, 1.45], [100, 1.44], [104, 1.33], [60, 1.32]], 0.012, BONE_D, { nu: 5, nt: 5, bevel: 0.08, edge: BONE });
  m.mirror(0);
  reel(m, 0.052);
  return m;
}

function reel(m, r) {
  const p = TORSO.point(180, 1.34, 0.045);
  m.begin('spine_03').lathe([-0.07, p[1], p[2]], X, [[0, 0, GUN], [0, r * 1.25, GUN], [0.012, r * 1.25, BONE], [0.016, r, BONE], [0.124, r, BONE_D], [0.128, r * 1.25, BONE], [0.14, r * 1.25, GUN], [0.14, 0, GUN]], 14);
  for (const x of [-0.078, 0.072]) m.begin('spine_03').lathe([x, p[1], p[2]], X, [[0, r * 0.5, GLOW], [0.006, r * 0.5, HOT]], 8);
}

function act3() { // the same harness with the mount for four loom legs and a lit spine
  const m = act2(), from = m.faces.length;
  m.begin('upperarm_l').wrap(ARM, [[-40, 0.255], [56, 0.255], [44, 0.305], [-28, 0.305]], 0.016, NAVY, { nu: 6, nt: 3, bevel: 0.1, edge: BONE });
  m.begin('clavicle_l').wrap(ARM, [[-6, 0.14], [16, 0.14], [10, 0.21], [0, 0.21]], 0.035, GLOW, { nu: 2, nt: 3, bevel: 0.1 });
  m.begin('spine_03').wrap(TORSO, [[146, 1.45], [166, 1.45], [166, 1.24], [150, 1.24]], 0.03, GUN, { nu: 3, nt: 6, bevel: 0.1, edge: BONE });
  m.begin('spine_02').wrap(TORSO, [[14, 1.22], [60, 1.25], [62, 1.19], [16, 1.165]], 0.012, NAVY, { nu: 6, nt: 3, bevel: 0.1, edge: BONE });
  m.mirror(from);
  return m;
}

const hand = at('hand_l'), foot = at('foot_l');
const flip = (p) => [-p[0], p[1], p[2]];
const chest = TORSO.point(0, 1.345, 0.016);
const sockets = [
  ['Socket_ChestCore', 'spine_03', chest, Z], ['Socket_HeadVisor', 'Head', [0, 1.68, 0.12], Z], ['Socket_BackFlaps', 'spine_03', [0, 1.34, -0.16], [0, 0, -1]],
  ['Socket_PalmL', 'hand_l', [hand[0] + 0.08, hand[1] - 0.03, hand[2]], NY], ['Socket_PalmR', 'hand_r', flip([hand[0] + 0.08, hand[1] - 0.03, hand[2]]), NY],
  ['Socket_WristL', 'lowerarm_l', [hand[0] - 0.05, hand[1], hand[2]], X], ['Socket_WristR', 'lowerarm_r', flip([hand[0] - 0.05, hand[1], hand[2]]), [-1, 0, 0]],
  ['Socket_ShoulderPodL', 'clavicle_l', [0.17, 1.53, -0.06], Z], ['Socket_ShoulderPodR', 'clavicle_r', [-0.17, 1.53, -0.06], Z],
  ['Socket_BootJetL', 'foot_l', [foot[0], 0.02, 0], NY], ['Socket_BootJetR', 'foot_r', [-foot[0], 0.02, 0], NY],
];

// ---- attachments: front -Z, mount point at the origin ------------------------------------------

const P = { primary: '#24486e', accent: '#b9b2a0', dark: '#20242b', gun: '#3a3f4a', glow: '#35e0ff', brass: '#8f7038' };
const spin = (r, a, z) => [r * Math.sin((a * Math.PI) / 180), r * Math.cos((a * Math.PI) / 180), z];

/** Cuff with four line drums and a nozzle that points along the fingers. */
function spinneret() {
  const p = new Part('wrist_spinneret');
  p.ring({ rot: [90, 0, 0], R: 0.052, section: [[-0.004, -0.03], [0.012, -0.022], [0.012, 0.022], [-0.004, 0.03]], seg: 10, color: P.gun });
  for (const a of [-60, -20, 20, 60]) {
    const c = spin(0.071, a, 0);
    p.lathe({ rot: [90, 0, 0], at: [c[0], c[1], 0], seg: 8, profile: [[0.014, -0.03], [0.014, -0.024], [0.009, -0.022], [0.009, 0.022], [0.014, 0.024], [0.014, 0.03]], color: (f) => ([0, 1, 3, 4].includes(f.band) ? P.brass : P.accent) });
  }
  p.box({ size: [0.044, 0.018, 0.07], bevel: 0.005, at: [0, 0.066, -0.045], color: P.primary });
  p.lathe({ rot: [-90, 0, 0], at: [0, 0.068, -0.078], seg: 8, profile: [[0.014, 0], [0.011, 0.02], [0.006, 0.03]], color: P.dark });
  p.lathe({ rot: [-90, 0, 0], at: [0, 0.068, -0.106], seg: 6, profile: [[0.006, 0], [0.004, 0.008]], color: P.glow });
  return [p];
}

/** Eight-pointed knot on a spindle: Skein's own mark. */
function emblem() {
  const p = new Part('chest_emblem');
  p.lathe({ rot: [-90, 0, 0], seg: 8, phase: 22.5, profile: [[0.034, 0], [0.03, 0.012], [0.016, 0.016]], color: P.gun });
  for (let i = 0; i < 8; i += 1) {
    const a = i * 45, long = i % 4 === 0 ? 0.085 : i % 2 === 0 ? 0.058 : 0.05;
    p.tube({ points: [spin(0.026, a, -0.007), spin(long * 0.72, a + (i % 2 ? 9 : -9), -0.013), spin(long, a, -0.004)], radii: [0.007, 0.0065, 0.001], seg: 4, color: P.accent });
  }
  p.lathe({ rot: [-90, 0, 0], at: [0, 0, -0.015], seg: 8, profile: [[0.017, 0], [0.013, 0.008], [0, 0.011]], color: P.glow });
  return [p];
}

/** One jointed loom leg. Origin = hip joint, rises along +Y; the Shin node bends at the knee, Claw at the ankle. */
function loomLeg() {
  const hip = new Part('loom_leg'), shin = new Part('Shin', [0, 0.52, 0]), claw = new Part('Claw', [0, 1.12, 0]);
  hip.ico({ r: 0.045, detail: 1, color: P.gun });
  hip.tube({ points: [[0, 0.01, 0], [0, 0.12, 0.012], [0, 0.42, 0.012], [0, 0.5, 0]], radii: [0.022, 0.034, 0.024, 0.02], seg: 6, color: (f) => (f.span === 1 ? P.primary : P.gun) });
  hip.tube({ points: [[0, 0.14, -0.026], [0, 0.42, -0.018]], radii: 0.007, seg: 4, color: P.glow });
  shin.ico({ r: 0.034, detail: 1, at: [0, 0.52, 0], color: P.brass });
  shin.tube({ points: [[0, 0.53, 0], [0, 0.66, 0.008], [0, 1.0, 0.006], [0, 1.1, 0]], radii: [0.015, 0.025, 0.016, 0.014], seg: 6, color: (f) => (f.span === 1 ? P.primary : P.gun) });
  shin.extrude({ poly: [[-0.004, 0.62], [0.05, 0.6], [0.022, 0.92], [-0.004, 0.96]], depth: 0.008, bevel: 0.002, rot: [0, 90, 0], color: P.accent });
  claw.ico({ r: 0.022, detail: 0, at: [0, 1.12, 0], color: P.brass });
  claw.tube({ points: [[0, 1.12, 0], [0, 1.26, -0.02], [0, 1.46, -0.085]], radii: [0.013, 0.019, 0.001], seg: 4, color: (f) => (f.span ? P.accent : P.gun) });
  claw.tube({ points: [[0, 1.2, -0.03], [0, 1.4, -0.082]], radii: [0.004, 0.002], seg: 4, color: P.glow });
  return [hip, shin, claw];
}

fs.mkdirSync(OUT, { recursive: true });
const raw = path.join(OUT, 'raw.glb');
writeCharacter(raw, { name: 'Skein', meshes: [['Skein_Body', body()], ['Act1_PatchHarness', act1()], ['Act2_LoomHarness', act2()], ['Act3_LoomMount', act3()]], sockets, clips: CLIPS });
const r = spawnSync(process.execPath, [path.join(ASSETS, 'tools', 'asset-pipeline', 'lod.mjs'), '--in', raw, '--out-dir', OUT, '--id', 'web_slinger'], { stdio: 'inherit' });
for (const [name, parts] of [['wrist_spinneret', spinneret()], ['chest_emblem', emblem()], ['loom_leg', loomLeg()]]) {
  writeProp(path.join(OUT, `${name}_lod0.glb`), name, parts);
  console.log(`${name} tris=${parts.reduce((n, p) => n + p.tris.length, 0)}`);
}
process.exit(r.status ?? 1);
