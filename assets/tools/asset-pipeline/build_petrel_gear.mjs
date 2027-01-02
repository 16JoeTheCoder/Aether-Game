#!/usr/bin/env node
// build_petrel_gear.mjs — what comes out of Petrel's suit in a fight. Code only: vertex colour, no textures, no Blender.
//
//   petrel_unibooster_lod0.glb   ring drive that closes round both straight legs. Axis +Y (thrust leaves along -Y).
//                                Nodes: petrel_unibooster (glowing inner race) > HalfL, HalfR (armoured shells with
//                                three nozzles each, they slide in from the sides).
//   petrel_hatch_lod0.glb        flush missile hatch for one shoulder. +Y leaves the suit, +Z is the hinge side.
//                                Nodes: petrel_hatch (rim and two launch tubes) > Lid (pivot in the hinge).
//   petrel_refocuser_lod0.glb    eight-blade arc fan worn on the spine. +Z leaves the back, +Y up, about 1.7 m wide.
//                                Nodes: petrel_refocuser > Hub, Blade01..04 (+X, top to bottom), Blade05..08 (-X).
//                                A blade's node sits in its hinge and is turned to the deployed pose: the blade runs
//                                along the node's own +Y, its outer face looks along +Z. Each has an Emit at the tip.
//
// Usage (from ASSETS): node tools/asset-pipeline/build_petrel_gear.mjs
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DEG, Part, V, norm, writeProp } from './lib/props.mjs';
import { readGlb, writeGlb } from './lib/glb.mjs';

const ASSETS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ASSETS, 'models', 'petrel');
// Navy = paint, bone = accent, tangerine = lantern: hero_armor.gdshader recolours them with the livery.
const NAVY = '#1b3c66', NAVY_D = '#142d4d', BONE = '#d6cdb0', STEEL = '#59616c', DARK = '#23272d', GLOW = '#ff8a3a';
// Refocuser extras: silver bare metal (left as-is by the shader) and ice = cool mint emitter glow.
const NAVY_L = '#22497c', SILVER = '#a9b1bc', ICE = '#5fe6ff';
const R = 0.275;

function unibooster() {
  const race = new Part('race');
  race.ring({ R: R - 0.028, seg: 36, section: [[-0.008, -0.02], [0.008, -0.02], [0.008, 0.02], [-0.008, 0.02]], color: GLOW });
  const halves = [[1, 'HalfL'], [-1, 'HalfR']].map(([side, name]) => {
    const p = new Part(name);
    const mid = side * 90; // angle 0 looks along +Z, 90 along +X (his left)
    const arc = (r, section, color, a = 84, seg = 14) => p.ring({ R: r, seg, a0: mid - a, a1: mid + a, section, color });
    arc(R, [[-0.016, -0.055], [0.026, -0.045], [0.04, 0.0], [0.026, 0.05], [-0.016, 0.06]], ({ side: s }) => (s === 1 || s === 2 ? NAVY : DARK));
    arc(R + 0.03, [[-0.012, 0.018], [0.014, 0.012], [0.014, -0.012], [-0.012, -0.018]], BONE, 60, 10);
    arc(R + 0.008, [[-0.02, 0.052], [0.02, 0.047], [0.012, 0.066], [-0.014, 0.07]], STEEL, 82, 14);
    for (const a of [-56, 0, 56]) {
      const t = ((mid + a) * Math.PI) / 180;
      const at = [Math.sin(t) * (R + 0.014), 0, Math.cos(t) * (R + 0.014)];
      p.lathe({ at, seg: 10, profile: [[0.02, -0.06], [0.044, -0.13], [0.05, -0.13], [0.043, -0.04], [0.036, 0.045], [0.02, 0.075], [0, 0.08]].slice(0, 7), color: ({ band }) => (band <= 0 ? GLOW : band <= 2 ? STEEL : NAVY_D) });
      // Clamp arm towards the leg.
      const inner = [Math.sin(t) * 0.17, 0, Math.cos(t) * 0.17];
      p.tube({ points: [[at[0] * 0.95, 0.01, at[2] * 0.95], [inner[0], 0.02, inner[2]]], radii: [0.018, 0.011], seg: 5, color: STEEL });
    }
    return p;
  });
  return [race, ...halves];
}

function hatch() {
  const rim = new Part('rim');
  for (const [size, at] of [[[0.014, 0.016, 0.16], [0.061, 0, 0]], [[0.014, 0.016, 0.16], [-0.061, 0, 0]], [[0.108, 0.016, 0.014], [0, 0, 0.073]], [[0.108, 0.016, 0.014], [0, 0, -0.073]]]) {
    rim.box({ size, at, bevel: 0.004, color: STEEL });
  }
  rim.box({ size: [0.108, 0.006, 0.132], at: [0, -0.008, 0], color: DARK });
  for (const x of [-0.027, 0.027]) {
    for (const z of [-0.032, 0.03]) {
      rim.ring({ at: [x, 0.0, z], R: 0.018, seg: 10, section: [[-0.003, -0.008], [0.004, -0.008], [0.004, 0.006], [-0.003, 0.006]], color: DARK });
      rim.lathe({ at: [x, -0.006, z], seg: 8, profile: [[0.014, 0], [0.012, 0.006], [0, 0.009]], color: GLOW });
    }
  }
  const lid = new Part('Lid', [0, 0.008, 0.066]);
  lid.extrude({ poly: [[-0.055, -0.066], [0.055, -0.066], [0.055, 0.048], [0.043, 0.066], [-0.043, 0.066], [-0.055, 0.048]], depth: 0.012, bevel: 0.004, rot: [90, 0, 0], at: [0, 0.014, 0], color: NAVY });
  lid.box({ size: [0.05, 0.004, 0.02], at: [0, 0.0205, -0.042], bevel: 0.0015, color: BONE });
  return [rim, lid];
}

// --- Arc Refocuser ---------------------------------------------------------------------------------
// Each blade is authored upright at the origin (+Y = length, +Z = outer face); its node carries the hinge position
// and the deployed rotation, so the animator folds a blade by turning its node.
const REF_TILT = 15; // degrees the fan is cupped away from the back
const REF_TWIST = 13; // degrees every blade is feathered about its own length, like turbine vanes
// [angle from +Y outward, length] from the top blade to the bottom one
const REF_BLADES = [[19, 0.82], [45, 0.90], [73, 0.78], [102, 0.58]];

/** Closed skin over stations along the blade. stations: [[[x, y, z], ...same count], ...]. */
function loft(part, stations, color) {
  const n = stations[0].length;
  const tris = [];
  for (let s = 0; s + 1 < stations.length; s += 1) {
    for (let k = 0; k < n; k += 1) {
      const l = (k + 1) % n;
      const [a, b] = [stations[s], stations[s + 1]];
      tris.push([a[k], a[l], b[l]], [a[k], b[l], b[k]]);
    }
  }
  for (let k = 1; k + 1 < n; k += 1) {
    tris.push([stations[0][0], stations[0][k + 1], stations[0][k]], [stations.at(-1)[0], stations.at(-1)[k], stations.at(-1)[k + 1]]);
  }
  return part.solid(tris, color, {}, 'loft');
}

function refocuserBlade(name, side, L) {
  const p = new Part(name);
  const top = (v) => -side * v; // the leading edge looks up on both sides of the fan
  // The blade bows: the tip sweeps up and a little further out.
  const bend = ([x, y, z]) => { const t = Math.max(0, y / L - 0.25); return [x + top(0.085 * L * t * t), y, z + 0.06 * L * t * t]; };
  // Outline: [share of the length, leading half width, trailing half width, half thickness]
  const inner = [[0.15, 0.018, 0.020, 0.010], [0.21, 0.036, 0.052, 0.018], [0.40, 0.042, 0.070, 0.020], [0.50, 0.040, 0.026, 0.014]];
  const outer = [[0.43, 0.028, 0.030, 0.010], [0.53, 0.040, 0.064, 0.017], [0.74, 0.033, 0.044, 0.014], [0.93, 0.016, 0.014, 0.008], [0.975, 0.006, 0.004, 0.004]];
  const scale = 0.96 + 0.30 * (L / 0.9);
  const shell = (rows, lift) => loft(p, rows.map(([t, a, b, h]) => [
    [top(a), 0], [top(a * 0.62), h], [top(-b * 0.18), h * 1.45], [top(-b), h * 0.25], [top(-b), -h * 0.25], [top(-b * 0.18), -h * 1.3], [top(a * 0.62), -h],
  ].map(([x, z]) => bend([x * scale, t * L, z + lift]))), ({ n }) => (n[0] * top(1) > 0.12 ? NAVY_L : n[0] * top(1) < -0.3 ? NAVY_D : NAVY));
  shell(inner, 0);
  shell(outer, 0.007);
  // Flat ribbon that follows an edge: x0/x1 as functions of a row, h = half thickness.
  const ribbon = (rows, x0, x1, h, lift, color) => loft(p, rows.map((r) => [[x0(r), -h], [x1(r), -h], [x1(r), h], [x0(r), h]]
    .map(([x, z]) => bend([top(x * scale), r[0] * L, z + lift]))), color);
  // Gold leading rail over the full length, dark frame behind the trailing edge, light along its rim.
  const lead = [[0.17, 0.020], [0.22, 0.037], [0.42, 0.043], [0.53, 0.041], [0.74, 0.034], [0.93, 0.017], [1.0, 0.004]];
  ribbon(lead, (r) => r[1] - 0.005, (r) => r[1] + 0.011, 0.0125, 0.003, BONE);
  for (const rows of [inner.slice(1), outer.slice(1, 4)]) {
    const lift = rows.length === 3 && rows[0][0] < 0.3 ? 0 : 0.007;
    ribbon(rows, (r) => -r[2] * 0.8, (r) => -r[2] - 0.006, 0.0075, lift, DARK);
    ribbon(rows, (r) => -r[2] - 0.005, (r) => -r[2] - 0.0115, 0.0055, lift, ICE);
  }
  // Recessed light channel on both faces of the outer plate.
  const slot = [[0.57, 0.010], [0.74, 0.009], [0.90, 0.005]];
  for (const face of [-1, 1]) {
    const z = (r) => face * (r[0] < 0.6 ? 0.0205 : r[0] < 0.8 ? 0.0178 : 0.0108) + 0.007;
    const strip = (half, h, color) => loft(p, slot.map((r) => [[-half(r), -h], [half(r), -h], [half(r), h], [-half(r), h]].map(([x, dz]) => bend([top((x - 0.004) * scale), r[0] * L, z(r) + dz]))), color);
    strip((r) => r[1], 0.0035, DARK);
    strip((r) => r[1] * 0.45, 0.0052, ICE);
    // Cooling slats cut into the inner plate.
    for (const t of [0.27, 0.325, 0.38]) {
      p.box({ size: [0.040 * scale, 0.013, 0.008], at: bend([top(-0.036 * scale), t * L, face * 0.0165]), rot: [0, face * side * -16, side * 24], bevel: 0.002, color: DARK });
    }
  }
  // Arm: knuckle, strut and a silver ram beside it.
  p.lathe({ rot: [90, 0, 0], seg: 12, profile: [[0.018, -0.030], [0.030, -0.024], [0.030, 0.024], [0.018, 0.030]], color: SILVER });
  p.lathe({ rot: [90, 0, 0], seg: 8, profile: [[0.014, -0.034], [0.014, 0.034]], color: BONE });
  p.box({ size: [0.034, 0.22 * L, 0.022], at: [0, 0.11 * L, 0], bevel: 0.005, color: DARK });
  p.tube({ points: [[top(-0.026), 0.012, 0.004], [top(-0.026), 0.12 * L, 0.004], [top(-0.026), 0.20 * L, 0.002]], radii: [0.0095, 0.0095, 0.0055], seg: 6, color: STEEL });
  // Forked emitter at the tip.
  for (const s of [-1, 1]) {
    loft(p, [[0.94, 0.010, 0.006], [1.0, 0.013, 0.006], [1.055, 0.009, 0.002]].map(([t, x, h]) => [[s * x - 0.004, -h], [s * x + 0.004, -h], [s * x + 0.004, h], [s * x - 0.004, h]].map(([a, z]) => bend([a, t * L, z + 0.006]))), SILVER);
  }
  const lens = bend([0, 1.012 * L, 0.006]);
  p.ico({ r: 0.0115, detail: 1, scale: [1, 1.9, 1], at: lens, color: ICE });
  return { part: p, tip: bend([0, 1.06 * L, 0.006]) };
}

function refocuser() {
  const hub = new Part('petrel_refocuser');
  // Spine plate: a long armoured hexagon with a silver rim and red wings, close to the back.
  const hex = (w, h, neck) => [[-neck, -h], [neck, -h], [w, -h * 0.42], [w, h * 0.42], [neck, h], [-neck, h], [-w, h * 0.42], [-w, -h * 0.42]];
  hub.extrude({ poly: hex(0.098, 0.205, 0.040), depth: 0.026, bevel: 0.007, at: [0, 0, -0.030], color: DARK });
  hub.extrude({ poly: hex(0.088, 0.190, 0.034), depth: 0.022, bevel: 0.007, at: [0, 0, -0.012], color: SILVER });
  for (const s of [-1, 1]) {
    hub.extrude({ poly: [[-0.026, s * 0.108], [0.026, s * 0.108], [0.030, s * 0.136], [0.016, s * 0.178], [-0.016, s * 0.178], [-0.030, s * 0.136]], depth: 0.020, bevel: 0.006, at: [0, 0, 0.006], color: NAVY });
    hub.box({ size: [0.006, 0.040, 0.008], at: [0, s * 0.142, 0.017], bevel: 0.002, color: ICE });
  }
  // Turbine: silver housing, gold ring, light behind dark vanes, silver boss with a bright pupil.
  hub.lathe({ rot: [90, 0, 0], at: [0, 0, -0.004], seg: 24, profile: [[0.098, 0], [0.100, 0.014], [0.092, 0.030], [0.078, 0.034], [0.074, 0.016], [0, 0.016]], color: ({ band }) => (band === 3 ? DARK : band >= 4 ? ICE : SILVER) });
  hub.ring({ rot: [90, 0, 0], at: [0, 0, 0.030], R: 0.079, seg: 24, section: [[-0.006, -0.006], [0.006, -0.006], [0.004, 0.006], [-0.004, 0.006]], color: BONE });
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2;
    hub.box({ size: [0.013, 0.050, 0.012], at: [Math.sin(a) * 0.053, Math.cos(a) * 0.053, 0.018], rot: [0, 0, (-a * 180) / Math.PI + 16], bevel: 0.003, color: DARK });
  }
  hub.lathe({ rot: [90, 0, 0], at: [0, 0, 0.010], seg: 16, profile: [[0.036, 0], [0.036, 0.018], [0.027, 0.028], [0.021, 0.028], [0.019, 0.022], [0, 0.022]], color: ({ band }) => (band >= 4 ? ICE : SILVER) });

  const parts = [hub];
  const pivots = [];
  for (const side of [1, -1]) {
    REF_BLADES.forEach(([deg, L], i) => {
      const name = `Blade0${(side > 0 ? 1 : 5) + i}`;
      const { part, tip } = refocuserBlade(name, side, L);
      const seat = [26, 62, 98, 134][i] * DEG;
      const [a, c, w] = [deg * DEG, REF_TILT * DEG, side * REF_TWIST * DEG];
      // Out along the fan and cupped back; then feathered about the blade's own length.
      const y = [side * Math.sin(a) * Math.cos(c), Math.cos(a) * Math.cos(c), Math.sin(c)];
      const x0 = V.cross(y, [0, 0, 1]);
      const x1 = norm(x0);
      const z1 = V.cross(x1, y);
      const x = V.add(V.mul(x1, Math.cos(w)), V.mul(z1, -Math.sin(w)));
      parts.push(part);
      pivots.push({ at: [side * Math.sin(seat) * 0.112, Math.cos(seat) * 0.128, 0.002 + (i % 2) * 0.012], turn: quat(x, y, V.cross(x, y)), tip });
    });
  }
  return { parts, pivots };
}

/** Rotation with the given axes as columns -> glTF quaternion. */
function quat(x, y, z) {
  const t = x[0] + y[1] + z[2];
  let q;
  if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]; }
  else if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2; q = [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]; }
  else if (y[1] > z[2]) { const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2; q = [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s]; }
  else { const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2; q = [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s]; }
  return q.map((v) => Number(v.toFixed(7)));
}

/** gltfpack flattens the scene: put Hub, the turned blades and their emitters back under one root. */
function nestRefocuser(file, pivots) {
  const { json, bin } = readGlb(file);
  const meshOf = (name) => json.nodes.find((n) => n.name === name && n.mesh !== undefined).mesh;
  const nodes = [{ name: 'petrel_refocuser', children: [] }];
  const hang = (parent, node) => { nodes.push(node); (nodes[parent].children ??= []).push(nodes.length - 1); return nodes.length - 1; };
  hang(0, { name: 'Hub', mesh: meshOf('petrel_refocuser') });
  pivots.forEach(({ at, turn, tip }, i) => {
    const blade = hang(0, { name: `Blade0${i + 1}`, mesh: meshOf(`Blade0${i + 1}`), translation: at, rotation: turn });
    hang(blade, { name: 'Emit', translation: tip });
  });
  Object.assign(json, { nodes, scenes: [{ nodes: [0] }], scene: 0 });
  writeGlb(file, json, bin);
}

const LOD = path.join(ASSETS, 'tools', 'asset-pipeline', 'lod.mjs');
const VERIFY = path.join(ASSETS, 'tools', 'asset-pipeline', 'verify-glb.mjs');
const fan = refocuser();
fs.mkdirSync(OUT, { recursive: true });
let failed = false;
for (const [id, parts] of [['petrel_unibooster', unibooster()], ['petrel_hatch', hatch()], ['petrel_refocuser', fan.parts]]) {
  const raw = path.join(OUT, `raw_${id}.glb`);
  writeProp(raw, id, parts);
  const r = spawnSync(process.execPath, [LOD, '--in', raw, '--out-dir', OUT, '--id', id, '--ratios', '1.0'], { stdio: 'inherit' });
  failed ||= r.status !== 0;
  fs.rmSync(raw, { force: true });
}
if (!failed) {
  const out = path.join(OUT, 'petrel_refocuser_lod0.glb');
  nestRefocuser(out, fan.pivots);
  failed = spawnSync(process.execPath, [VERIFY, '--profile', 'vcol', out], { stdio: 'inherit' }).status !== 0;
}
process.exit(failed ? 1 : 0);
