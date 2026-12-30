// build_wave3_village_upgrades.mjs — Wave 3 Lane W3-N (village_upgrades, 8 service upgrade props).
// Deterministic generator: authored LOD0 + authored LOD1 per asset, packed with lod.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds, rng, DEG } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');
const REPO = path.resolve(PIPE, '../../..');
const FOLDER = 'village_upgrades';
const RAW = path.join(REPO, '_work/generated_assets', FOLDER, 'raw');
const OUT = path.join(REPO, 'aether/assets/models/generated', FOLDER);

// ---------------------------------------------------------------------------
// palette (all hex muted to HSV saturation <= 0.60 for the 0.62 world limit)
// ---------------------------------------------------------------------------
function mute(hex, maxS = 0.6) {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  if (mx <= 0 || (mx - mn) / mx <= maxS) return hex.toUpperCase();
  const k = (mx - mx * (1 - maxS)) / (mx - mn);
  const f = (c) => Math.max(0x22, Math.min(0xf2, Math.round((mx - (mx - c) * k) * 255)));
  const out = [f(r), f(g), f(b)].map((v) => v.toString(16).padStart(2, '0')).join('');
  return `#${out}`.toUpperCase();
}
const C = Object.fromEntries(Object.entries({
  timber: '#6B4A32', timberDark: '#4E3625', timberLight: '#86623F', timberMid: '#7A5639',
  stone: '#8A8172', stoneDark: '#696254', stoneLight: '#A39A89',
  teal: '#395463', tealDark: '#2B3E4A', tealLight: '#517184',
  brass: '#B68B46', brassDark: '#8F6C36', brassLight: '#C9A35C',
  linen: '#D9C9A8', linenDark: '#BFAE8C', linenLight: '#E6DAC0',
  moss: '#5D744A', mossDark: '#475C39', mossLight: '#78905F', rootGreen: '#6FA347',
  orange: '#E8782E', red: '#D94B3D', ember: '#F2B37A',
  earth: '#6B5A48', earthDark: '#4A3E34', char: '#2E3136', dark: '#252A30',
  rope: '#9C8B68', hay: '#C9A758', woodEnd: '#B59668', clay: '#B0765A', hemp: '#B7A47C',
}).map(([k, v]) => [k, mute(v)]));

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------
const rad = (d) => d * DEG;

function warp(part, { rot = [0, 0, 0], at = [0, 0, 0], pivot = [0, 0, 0], scale = [1, 1, 1] } = {}) {
  const cx = Math.cos(rad(rot[0])), sx = Math.sin(rad(rot[0]));
  const cz = Math.cos(rad(rot[2])), sz = Math.sin(rad(rot[2]));
  const cy = Math.cos(rad(rot[1])), sy = Math.sin(rad(rot[1]));
  for (const t of part.tris) {
    t.v = t.v.map((p) => {
      let x = (p[0] - pivot[0]) * scale[0];
      let y = (p[1] - pivot[1]) * scale[1];
      let z = (p[2] - pivot[2]) * scale[2];
      [y, z] = [y * cx - z * sx, y * sx + z * cx];
      [x, y] = [x * cz - y * sz, x * sz + y * cz];
      [x, z] = [x * cy + z * sy, -x * sy + z * cy];
      return [x + pivot[0] + at[0], y + pivot[1] + at[1], z + pivot[2] + at[2]];
    });
  }
  return part;
}
const merge = (dst, src) => { dst.tris.push(...src.tris); return dst; };

function finish(parts) {
  const b = bounds(parts);
  const dx = -(b.min[0] + b.max[0]) / 2;
  const dz = -(b.min[2] + b.max[2]) / 2;
  const dy = -b.min[1];
  for (const part of parts) {
    for (const t of part.tris) t.v = t.v.map((v) => [v[0] + dx, v[1] + dy, v[2] + dz]);
  }
  for (let i = 1; i < parts.length; i += 1) {
    parts[i].pivot = [parts[i].pivot[0] + dx, parts[i].pivot[1] + dy, parts[i].pivot[2] + dz];
  }
  return parts;
}

const box = (p, size, at, color, { bevel = 0, rot = [0, 0, 0], scale = [1, 1, 1] } = {}) =>
  p.box({ size, at, bevel, rot, scale, color });
const tube = (p, points, radii, color, seg = 5, phase = 45) =>
  p.tube({ points, radii, seg, phase, color });
const lathe = (p, profile, seg, color, opts = {}) =>
  p.lathe({ profile, seg, phase: opts.phase ?? 0, color, at: opts.at ?? [0, 0, 0], rot: opts.rot ?? [0, 0, 0], scale: opts.scale ?? [1, 1, 1] });
const ringR = (dr, dy) => [[-dr, -dy], [dr, -dy], [dr, dy], [-dr, dy]];
const ring = (p, R, dr, dy, at, color, { seg = 10, rot = [0, 0, 0], scale = [1, 1, 1] } = {}) =>
  p.ring({ R, section: ringR(dr, dy), seg, at, rot, scale, color });

function rock(p, x, y, z, r, color, { detail = 1, scale = [1, 1, 1], rot = [0, 0, 0], seed = 1, rough = 0.16 } = {}) {
  const radius = (d) => r * (1
    + rough * Math.sin(d[0] * 4.3 * seed + d[1] * 3.1 + 0.7)
    + rough * 0.7 * Math.cos(d[2] * 3.9 * seed - d[0] * 2.1)
    + rough * 0.5 * Math.sin(d[1] * 6.1 + d[2] * 4.7 * seed));
  p.ico({ r: 1, detail, radius, at: [x, y, z], scale, rot, color });
}

const leafPoly = [[-0.5, 0], [0.5, 0], [0.42, 0.55], [0, 1], [-0.42, 0.55]];
function leaf(p, { at, yaw = 0, tilt = -55, len = 0.3, wid = 0.13, color, depth = 0.035 }) {
  const poly = leafPoly.map(([x, y]) => [x * wid, y * len]);
  p.extrude({ poly, depth, bevel: 0, at, rot: [tilt, yaw, 0], color });
}

function starPts(n, rOut, rIn, phase = 90) {
  const pts = [];
  for (let i = 0; i < n * 2; i += 1) {
    const a = rad(phase + (i * 180) / n);
    const r = i % 2 === 0 ? rOut : rIn;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

function flower(p, x, y, z, r, petal, center, lod, n = 4) {
  const cnt = lod ? 2 : Math.min(3, n);
  for (let k = 0; k < cnt; k += 1) {
    const a = rad((k * 360) / cnt + 15);
    p.ico({
      r, detail: 0, at: [x + Math.cos(a) * r * 1.15, y + 0.025, z + Math.sin(a) * r * 1.15],
      scale: [1.35, 0.55, 0.85], rot: [0, -k * 90, 0], color: petal,
    });
  }
  p.ico({ r: r * 0.72, detail: 0, at: [x, y + 0.045, z], scale: [1, 0.75, 1], color: center });
}

// ---------------------------------------------------------------------------
// 1. upgrade_forge_bellows — twin-chamber bellows + stone hearth with emissive embers
// ---------------------------------------------------------------------------
function buildForgeBellows(lod) {
  const p = new Part('forge_bellows');
  const ember = new Part('emissive_slot', [0.6, 0.4, -0.02]);
  // hearth firebox (x +0.58)
  box(p, [0.94, 0.2, 0.9], [0.58, 0.1, 0], C.stoneDark, { bevel: 0.035 });
  if (lod) {
    box(p, [0.88, 0.44, 0.22], [0.58, 0.42, 0.34], C.stone, { bevel: 0.03 });
    box(p, [0.22, 0.44, 0.9], [0.16, 0.42, 0], C.stone, { bevel: 0.03 });
    box(p, [0.22, 0.44, 0.9], [1.0, 0.42, 0], C.stoneDark, { bevel: 0.03 });
    box(p, [0.88, 0.18, 0.2], [0.58, 0.3, -0.36], C.stoneLight, { bevel: 0.025 });
    box(p, [0.84, 0.14, 0.3], [0.58, 0.7, 0.28], C.stoneLight, { bevel: 0.025 });
  } else {
    box(p, [0.9, 0.44, 0.22], [0.58, 0.42, 0.34], C.stone, { bevel: 0.035 });
    box(p, [0.24, 0.44, 0.42], [0.17, 0.42, 0.22], C.stone, { bevel: 0.03 });
    box(p, [0.24, 0.44, 0.42], [0.17, 0.42, -0.22], C.stoneDark, { bevel: 0.03 });
    box(p, [0.24, 0.44, 0.42], [0.99, 0.42, 0.22], C.stoneDeep ?? C.stoneDark, { bevel: 0.03 });
    box(p, [0.24, 0.44, 0.42], [0.99, 0.42, -0.22], C.stoneLight, { bevel: 0.03 });
    box(p, [0.9, 0.18, 0.2], [0.58, 0.3, -0.36], C.stoneLight, { bevel: 0.03 });
    box(p, [0.84, 0.16, 0.32], [0.58, 0.71, 0.27], C.stoneLight, { bevel: 0.03 });
    for (const [x, z] of [[0.42, -0.4], [0.74, -0.4], [0.42, 0.4], [0.74, 0.4]]) {
      box(p, [0.09, 0.08, 0.09], [x, 0.71, z], C.brass, { bevel: 0.015 });
    }
    box(p, [0.06, 0.34, 0.7], [1.125, 0.45, 0], C.tealDark, { bevel: 0.015 });
  }
  // ash bed + coals
  box(p, [0.66, 0.08, 0.68], [0.58, 0.24, 0], C.char);
  rock(p, 0.42, 0.33, -0.2, 0.13, C.char, { detail: 0, seed: 1.2 });
  rock(p, 0.76, 0.33, 0.12, 0.14, C.dark, { detail: 0, seed: 2.1 });
  rock(p, 0.52, 0.35, 0.26, 0.12, C.char, { detail: 0, seed: 3.4 });
  if (!lod) {
    rock(p, 0.82, 0.34, -0.22, 0.11, C.dark, { detail: 0, seed: 4.2 });
    rock(p, 0.36, 0.36, 0.1, 0.1, C.char, { detail: 0, seed: 5.1 });
  }
  // emissive ember bed (child node)
  const emberDefs = lod
    ? [[[0.58, 0.39, -0.04], 0.2, [1.45, 0.42, 1.05], C.ember], [[0.44, 0.41, 0.14], 0.11, [1.2, 0.6, 1.0], C.orange]]
    : [[[0.58, 0.39, -0.04], 0.21, [1.45, 0.42, 1.05], C.ember], [[0.43, 0.41, 0.15], 0.12, [1.2, 0.6, 1.0], C.orange],
      [[0.74, 0.41, -0.17], 0.1, [1.15, 0.55, 1.0], C.ember], [[0.62, 0.42, 0.19], 0.09, [1.1, 0.55, 1.0], C.orange]];
  for (let i = 0; i < emberDefs.length; i += 1) {
    const [[x, y, z], r, sc, col] = emberDefs[i];
    ember.ico({ r, detail: 0, at: [x, y, z], scale: sc, color: col });
  }

  // twin-chamber bellows (x -0.95 .. -0.1), two leather-lined wedge chambers side by side in Z
  const bellProf = [[-0.95, 0.42], [-0.9, 0.34], [-0.16, 0.34], [-0.09, 0.4], [-0.09, 0.52], [-0.82, 0.72], [-0.92, 0.64]];
  const bellCol = ({ n }) => (Math.abs(n[2]) > 0.55 ? C.linen : n[1] > 0.25 ? C.timber : n[1] < -0.25 ? C.timberDark : C.tealDark);
  for (const zc of [-0.2, 0.2]) {
    p.extrude({ poly: bellProf, depth: 0.32, bevel: lod ? 0.012 : 0.02, at: [0, 0, zc], color: bellCol });
  }
  // central timber batten + top frame ribs
  box(p, [0.72, 0.07, 0.1], [-0.54, 0.62, 0], C.timberDark, { bevel: lod ? 0 : 0.015 });
  if (!lod) {
    for (const z of [-0.2, 0.2]) {
      for (const x of [-0.72, -0.46, -0.22]) {
        const t = (x + 0.9) / 0.78;
        box(p, [0.07, 0.05, 0.34], [x, 0.4 + t * 0.3, z], C.timberMid, { rot: [0, 0, 18] });
      }
    }
  } else {
    box(p, [0.07, 0.05, 0.7], [-0.45, 0.57, 0], C.timberMid, { rot: [0, 0, 18] });
  }
  // brass hinge knuckle at the bellows outer end + nozzle into the hearth
  tube(p, [[-0.94, 0.47, -0.4], [-0.94, 0.47, 0.4]], 0.055, C.brass, lod ? 5 : 7);
  for (const z of [-0.34, 0.34]) box(p, [0.14, 0.2, 0.12], [-0.92, 0.44, z], C.brassDark, { bevel: lod ? 0 : 0.02 });
  tube(p, [[-0.12, 0.44, 0], [0.14, 0.42, 0]], [0.085, 0.055], C.brass, lod ? 6 : 8);
  ring(p, 0.1, 0.03, 0.06, [-0.09, 0.44, 0], C.brassDark, { seg: lod ? 6 : 8, rot: [0, 0, 90] });

  // long pull handle rising from the top of the bellows
  tube(p, [[-0.6, 0.66, 0.02], [-0.79, 1.02, 0.02], [-0.92, 1.46, 0.02]], [0.055, 0.05, 0.042], C.timber, lod ? 4 : 6);
  box(p, [0.1, 0.3, 0.1], [-0.78, 0.96, 0.02], C.brassDark, { bevel: lod ? 0 : 0.02, rot: [0, 0, 34] });
  if (!lod) box(p, [0.2, 0.08, 0.095], [-0.94, 1.47, 0.02], C.timberDark, { bevel: 0.02, rot: [0, 0, 34] });
  else box(p, [0.18, 0.08, 0.09], [-0.94, 1.47, 0.02], C.timberDark);

  // side rack with tongs and hammer (back-right post)
  box(p, [0.1, 1.22, 0.1], [0.42, 0.61, 0.52], C.timberDark, { bevel: lod ? 0 : 0.02 });
  box(p, [0.62, 0.08, 0.09], [0.6, 1.1, 0.52], C.timber, { bevel: lod ? 0 : 0.015 });
  if (!lod) {
    box(p, [0.09, 0.28, 0.09], [0.42, 0.42, 0.52], C.timberDark, { bevel: 0.015, rot: [0, 0, -32] });
    // tongs (two closed arms joined by a ring)
    ring(p, 0.055, 0.02, 0.025, [0.68, 1.0, 0.54], C.tealDark, { seg: 6 });
    tube(p, [[0.66, 1.0, 0.54], [0.67, 0.82, 0.6], [0.63, 0.61, 0.62]], [0.022, 0.02, 0.014], C.tealDark, 4);
    tube(p, [[0.7, 1.0, 0.54], [0.73, 0.82, 0.52], [0.72, 0.62, 0.55]], [0.022, 0.02, 0.014], C.tealDark, 4);
    // hammer (handle + head)
    tube(p, [[0.88, 1.08, 0.54], [0.9, 0.86, 0.58], [0.88, 0.71, 0.58]], [0.028, 0.026, 0.03], C.timberLight, 4);
    box(p, [0.24, 0.1, 0.11], [0.88, 0.68, 0.58], C.stoneDark, { bevel: 0.02 });
  } else {
    tube(p, [[0.68, 1.0, 0.54], [0.66, 0.66, 0.6]], 0.02, C.tealDark, 3);
    tube(p, [[0.9, 1.06, 0.54], [0.88, 0.7, 0.58]], 0.026, C.timberLight, 3);
    box(p, [0.2, 0.09, 0.1], [0.88, 0.68, 0.58], C.stoneDark);
  }

  // floor flagstones / rubble / moss
  box(p, [0.6, 0.11, 0.5], [-0.62, 0.06, 0.26], C.stoneDark, { bevel: lod ? 0 : 0.02, rot: [0, 12, 0] });
  box(p, [0.48, 0.1, 0.42], [-0.2, 0.055, -0.34], C.stone, { bevel: lod ? 0 : 0.02, rot: [0, -14, 0] });
  if (!lod) {
    rock(p, -0.98, 0.1, -0.22, 0.15, C.stoneDark, { detail: 0, scale: [1.1, 0.65, 1.0], seed: 2.3 });
    rock(p, 1.04, 0.08, 0.24, 0.1, C.stone, { detail: 0, scale: [1.0, 0.6, 1.1], seed: 3.3 });
  }
  const moss = lod ? [[0.9, 0.69, 0.2, 0.15], [-0.24, 0.14, 0.34, 0.17]]
    : [[0.9, 0.69, 0.2, 0.15], [-0.24, 0.14, 0.34, 0.17], [0.28, 0.14, -0.26, 0.14], [0.36, 0.46, -0.32, 0.11]];
  for (const [x, y, z, r] of moss) p.ico({ r, detail: 0, at: [x, y, z], scale: [1.25, 0.55, 1.05], color: C.moss });

  return { part: p, extraParts: [ember], solid: true };
}

// ---------------------------------------------------------------------------
// 2. upgrade_granary_sacks — stack of tied sacks on a timber pallet
// ---------------------------------------------------------------------------
function buildGranarySacks(lod) {
  const p = new Part('granary_sacks');
  // timber pallet
  const skid = (z) => box(p, [1.62, 0.11, 0.15], [0, 0.055, z], C.timberDark, { bevel: lod ? 0 : 0.018 });
  if (lod) { skid(-0.44); skid(0.44); } else { skid(-0.5); skid(0); skid(0.5); }
  const plankZ = lod ? [-0.52, 0.52] : [-0.56, -0.19, 0.19, 0.56];
  for (const z of plankZ) box(p, [1.7, 0.09, 0.3], [0, 0.155, z], plankZ.indexOf(z) % 2 ? C.timberMid : C.timber, { bevel: lod ? 0 : 0.018 });
  if (lod) box(p, [1.68, 0.085, 0.34], [0, 0.155, 0], C.timberMid, { bevel: 0 });

  // sack builder: plump tied sack on local ground, lathe + tie band + crown tuft
  const sack = (x, z, yaw, sc, col, tieCol, { lying = 0, lean = 0, baseY = 0.18, lod: L = lod } = {}) => {
    const s = new Part('sack');
    const seg = L ? 6 : 8;
    const prof = L
      ? [[0, 0], [0.27, 0.02], [0.39, 0.22], [0.37, 0.46], [0.24, 0.64], [0.13, 0.7], [0, 0.72]]
      : [[0, 0], [0.23, 0.01], [0.37, 0.12], [0.42, 0.34], [0.37, 0.55], [0.25, 0.68], [0.13, 0.73], [0.16, 0.8], [0, 0.82]];
    lathe(s, prof, seg, ({ band }) => (band <= 1 ? C.hemp : band >= (L ? 4 : 5) ? col : col), { phase: 10 });
    // tie band at the neck
    ring(s, L ? 0.15 : 0.14, 0.035, 0.04, [0, L ? 0.675 : 0.72, 0], tieCol, { seg: L ? 6 : 7 });
    // little gathered crown above the tie
    tube(s, [[0, L ? 0.68 : 0.72, 0], [0.02, L ? 0.78 : 0.86, 0]], [L ? 0.11 : 0.13, 0.03], col, 4);
    // stitched hem seam (one ridge)
    if (!L && L === false && !lod) box(s, [0.06, 0.34, 0.05], [0.32, 0.3, -0.22], C.linenDark, { bevel: 0.012, rot: [0, -35, 8] });
    if (lying) warp(s, { rot: [0, 0, lying] });
    if (lean) warp(s, { rot: [lean, 0, 0] });
    warp(s, { rot: [0, yaw, 0], scale: [sc, sc, sc] });
    warp(s, { at: [x, baseY, z] });
    return s;
  };

  // 3 upright bottom sacks
  merge(p, sack(-0.5, -0.16, 10, 1.0, C.linen, C.rope, { baseY: 0.17, lean: 2 }));
  merge(p, sack(0.46, -0.2, -12, 0.96, C.hemp, C.rope, { baseY: 0.17, lean: -3 }));
  merge(p, sack(-0.02, 0.36, 6, 1.02, C.linenDark, C.rope, { baseY: 0.17, lean: 1 }));
  // 2 lying middle sacks across the stack
  merge(p, sack(-0.27, 0.02, 8, 0.95, C.hemp, C.rope, { lying: 76, baseY: 0.65 }));
  merge(p, sack(0.3, 0.05, -6, 0.92, C.linen, C.rope, { lying: -74, baseY: 0.68 }));
  // 1 top sack slumped on the middle
  merge(p, sack(-0.02, 0.04, 18, 0.78, C.linen, C.rope, { baseY: 1.06, lean: 6 }));
  // 1 leaning sack against the front-left of the stack
  merge(p, sack(-0.64, -0.44, -18, 0.95, C.linenDark, C.rope, { baseY: 0.06, lean: 16 }));

  // brass grain-emblem tags (pictogram only) tied with cord on the front stack
  const tag = (x, y, z, rotZ, sc = 1) => {
    lathe(p, [[0, -0.025], [0.13 * sc, -0.025], [0.145 * sc, 0], [0.13 * sc, 0.025], [0, 0.025]], lod ? 7 : 9, C.brass, { at: [x, y, z], rot: [90, 0, rotZ] });
    // grain ear pictogram (three raised grains + stem)
    box(p, [0.04 * sc, 0.13 * sc, 0.035], [x, y - 0.01 * sc, z - 0.04], C.brassLight, { rot: [0, 0, rotZ] });
    for (const [dx, dy] of [[-0.05, 0.03], [0.05, 0.03], [-0.05, -0.04], [0.05, -0.04]]) {
      box(p, [0.055 * sc, 0.035 * sc, 0.03], [x + dx * sc, y + dy * sc, z - 0.045], C.brassLight, { rot: [0, 0, rotZ] });
    }
  };
  tag(0.12, 0.72, -0.57, 8, 1.0);
  if (!lod) tag(-0.66, 0.5, -0.73, -12, 0.85);
  // tag cords
  tube(p, [[0.03, 0.85, -0.5], [0.1, 0.85, -0.56], [0.13, 0.82, -0.58]], 0.022, C.rope, 4);

  // wooden scoop with grain mound on the pallet front + spilled grain
  const scoop = new Part('scoop');
  box(scoop, [0.36, 0.09, 0.24], [-0.2, 0.075, 0], C.timberLight, { bevel: lod ? 0 : 0.02 });
  box(scoop, [0.3, 0.06, 0.19], [-0.2, 0.12, 0], C.hay, { bevel: lod ? 0 : 0.015 });
  tube(scoop, [[-0.02, 0.085, 0], [0.16, 0.14, 0.02], [0.3, 0.17, 0.03]], [0.04, 0.035, 0.03], C.timber, lod ? 4 : 6);
  warp(scoop, { rot: [0, 18, 0], at: [0.24, 0.24, -0.56] });
  merge(p, scoop);
  rock(p, 0.26, 0.34, -0.57, 0.14, C.hay, { detail: lod ? 0 : 1, scale: [1.25, 0.6, 0.95], seed: 2.7, rough: 0.1 });
  const spills = lod ? [[-0.1, 0.28, -0.66, 0.07]] : [[-0.1, 0.28, -0.66, 0.07], [0.44, 0.27, -0.66, 0.06], [0.08, 0.26, -0.7, 0.055], [-0.28, 0.26, -0.62, 0.06], [0.28, 0.25, -0.72, 0.05]];
  for (const [x, y, z, r] of spills) rock(p, x, y, z, r, C.hay, { detail: 0, seed: x * 2 + z, scale: [1.2, 0.6, 1.0], rough: 0.08 });

  // rope tie over the top + hanging tail, and a patch on a bottom sack
  tube(p, [[-0.36, 0.9, 0.14], [0.0, 1.0, 0.06], [0.34, 0.92, 0.12]], 0.035, C.rope, lod ? 4 : 6);
  tube(p, [[0.34, 0.92, 0.12], [0.42, 0.74, 0.04], [0.38, 0.54, 0.0]], [0.035, 0.03, 0.02], C.rope, lod ? 3 : 4);
  if (!lod) {
    box(p, [0.22, 0.2, 0.04], [-0.42, 0.44, -0.4], C.tealLight, { bevel: 0.012, rot: [0, -18, -6] });
    for (const [dx, dy] of [[-0.08, 0.08], [0.06, 0.07], [-0.07, -0.06], [0.07, -0.07]]) {
      box(p, [0.06, 0.02, 0.02], [-0.42 + dx, 0.44 + dy, -0.425], C.linenLight, { rot: [0, -18, 35] });
    }
  }
  // small ground puddle of grain + little cloth puff at back-right
  rock(p, 0.68, 0.07, -0.48, 0.14, C.hay, { detail: 0, scale: [1.3, 0.42, 1.0], seed: 4.1, rough: 0.08 });
  p.ico({ r: 0.16, detail: 0, at: [-0.62, 0.13, 0.52], scale: [1.2, 0.55, 1.0], color: C.mossDark });

  return { part: p, solid: true };
}

// ---------------------------------------------------------------------------
// 3. upgrade_healer_herb_shelf — A-frame herb drying rack
// ---------------------------------------------------------------------------
function buildHealerHerbShelf(lod) {
  const p = new Part('healer_herb_shelf');
  // A-frame legs (two front, two back) + top beam
  for (const s of [-1, 1]) {
    tube(p, [[s * 1.02, 0.02, -0.28], [s * 0.98, 1.0, -0.16], [s * 0.94, 1.94, -0.04]], [0.06, 0.058, 0.05], C.timberDark, lod ? 4 : 6);
    tube(p, [[s * 1.02, 0.02, 0.28], [s * 0.98, 1.0, 0.16], [s * 0.94, 1.94, 0.04]], [0.06, 0.058, 0.05], C.timberDark, lod ? 4 : 6);
    // splayed foot blocks
    box(p, [0.24, 0.09, 0.66], [s * 1.02, 0.045, 0], C.timberDark, { bevel: lod ? 0 : 0.02 });
    // side cross bar
    box(p, [0.08, 0.07, 0.5], [s * 0.99, 0.56, 0], C.timber, { bevel: lod ? 0 : 0.015 });
  }
  box(p, [2.18, 0.12, 0.13], [0, 1.95, 0], C.timber, { bevel: 0.025 });
  box(p, [1.98, 0.08, 0.36], [0, 1.86, 0], C.timberDark, { bevel: lod ? 0 : 0.015 });
  // three shelf planks (levels) + back rail
  const shelfY = [0.66, 1.2, 1.7];
  for (let i = 0; i < 3; i += 1) {
    box(p, [2.04, 0.07, 0.4], [0, shelfY[i], -0.03], i % 2 ? C.timberMid : C.timber, { bevel: lod ? 0 : 0.018 });
    if (!lod) {
      for (const s of [-1, 1]) box(p, [0.07, 0.14, 0.38], [s * 0.96, shelfY[i] - 0.09, -0.03], C.timberDark, { bevel: 0 });
    }
  }
  box(p, [1.94, 0.07, 0.09], [0, 1.42, 0.2], C.timberDark);
  // rope lashings at the A-frame tops
  for (const s of [-1, 1]) {
    ring(p, 0.11, 0.035, 0.055, [s * 0.94, 1.9, 0], C.rope, { seg: lod ? 6 : 8, rot: [90, 0, 0] });
  }
  // brass corner brackets
  for (const s of [-1, 1]) box(p, [0.12, 0.1, 0.16], [s * 1.07, 1.9, 0], C.brass, { bevel: lod ? 0 : 0.015 });
  if (!lod) {
    for (const s of [-1, 1]) box(p, [0.1, 0.1, 0.12], [s * 1.01, 1.88, -0.1], C.brassDark, { bevel: 0.012 });
  }

  // hanging herb bundles from the top rail and middle shelf edge
  const bundle = (x, yTop, yLen, yaw, colA, colB, nBlades) => {
    tube(p, [[x, yTop, 0.0], [x + 0.015, yTop - 0.12, 0.0]], 0.016, C.rope, 4);
    box(p, [0.09, 0.06, 0.09], [x + 0.015, yTop - 0.16, 0.0], C.linen, { bevel: lod ? 0 : 0.01 });
    // stem
    tube(p, [[x + 0.015, yTop - 0.18, 0.0], [x + 0.01, yTop - 0.18 - yLen * 0.6, 0.01]], [0.022, 0.012], colA, 4);
    for (let k = 0; k < nBlades; k += 1) {
      const ky = yTop - 0.2 - (k / Math.max(1, nBlades - 1)) * yLen * 0.62;
      const yawLeaf = yaw + (k % 2 ? 55 : -55) + k * 18;
      leaf(p, { at: [x + 0.01, ky, 0.0], yaw: yawLeaf, tilt: -68, len: yLen * 0.64, wid: 0.095, color: k % 2 ? colA : colB, depth: 0.028 });
    }
  };
  const hun = lod
    ? [[-0.68, 1.87, 0.42, 10, C.moss, C.mossLight, 2], [-0.2, 1.87, 0.5, -20, C.rootGreen, C.moss, 2], [0.32, 1.87, 0.44, 30, C.mossLight, C.mossDark, 2], [0.76, 1.87, 0.36, -10, C.rootGreen, C.mossLight, 2], [-0.46, 1.92, 0.3, 45, C.moss, C.rootGreen, 2]]
    : [[-0.68, 1.87, 0.42, 10, C.moss, C.mossLight, 4], [-0.2, 1.87, 0.5, -20, C.rootGreen, C.moss, 4], [0.06, 1.87, 0.48, -8, C.mossLight, C.moss, 4],
      [0.32, 1.87, 0.44, 30, C.mossLight, C.mossDark, 4], [0.76, 1.87, 0.36, -10, C.rootGreen, C.mossLight, 4]];
  for (const b of hun) bundle(b[0], b[1], b[2], b[3], b[4], b[5], b[6]);

  // ceramic jars on the middle shelf with pictogram labels
  const jarY = 1.24;
  const jar = (x, z, h, r, col, lidCol, labelCol) => {
    const prof = lod
      ? [[0, 0], [r * 0.85, 0], [r, h * 0.35], [r * 0.78, h * 0.8], [r * 0.5, h * 0.9], [0, h * 0.94]]
      : [[0, 0], [r * 0.82, 0], [r * 0.98, h * 0.22], [r, h * 0.4], [r * 0.86, h * 0.72], [r * 0.62, h * 0.88], [r * 0.56, h * 0.98], [0, h]];
    lathe(p, prof, lod ? 6 : 8, ({ band }) => (band <= 1 ? C.stoneDark : band >= (lod ? 2 : 5) ? col : col), { at: [x, jarY, z], phase: 8 });
    if (lidCol) lathe(p, [[0, -0.02], [r * 0.58, -0.02], [r * 0.62, 0.02], [r * 0.3, 0.06], [0, 0.07]], lod ? 5 : 6, lidCol, { at: [x, jarY + h - 0.005, z] });
    // pictogram label patch facing -Z
    p.extrude({ poly: [[0, 0.07], [0.06, 0], [0, -0.07], [-0.06, 0]], depth: 0.035, bevel: 0, at: [x, jarY + h * 0.48, z - r - 0.005], color: labelCol });
    if (!lod) box(p, [0.1, 0.025, 0.03], [x, jarY + h * 0.34, z - r - 0.01], labelCol);
  };
  jar(-0.62, 0.02, 0.42, 0.16, C.tealLight, C.linen, C.brass);
  jar(-0.26, 0.06, 0.32, 0.13, C.stone, C.brass, C.linenDark);
  if (lod) jar(0.7, 0.04, 0.3, 0.12, C.linenDark, null, C.brass);
  else jar(0.62, 0.02, 0.36, 0.14, C.linenDark, null, C.brass);
  // small woven basket of dried leaves on upper shelf (right end)
  if (lod) {
    lathe(p, [[0, 0], [0.15, 0], [0.19, 0.14], [0.16, 0.17], [0.13, 0.13], [0, 0.11]], 8, C.hay, { at: [0.7, 1.73, -0.02] });
    rock(p, 0.7, 1.86, -0.02, 0.12, C.mossLight, { detail: 0, seed: 2.2 });
  } else {
    lathe(p, [[0, 0], [0.14, 0], [0.17, 0.04], [0.2, 0.14], [0.18, 0.19], [0.15, 0.16], [0.13, 0.12], [0, 0.1]], 9, ({ band }) => (band % 2 ? C.hay : C.linenDark), { at: [0.68, 1.73, -0.02] });
    rock(p, 0.68, 1.89, -0.02, 0.13, C.mossLight, { detail: 0, seed: 2.2 });
    rock(p, 0.75, 1.9, 0.02, 0.1, C.moss, { detail: 0, seed: 3.3 });
  }

  // mortar & pestle on the lower shelf
  lathe(p, [[0, 0], [0.11, 0], [0.16, 0.06], [0.18, 0.16], [0.15, 0.2], [0.12, 0.15], [0.08, 0.08], [0, 0.06]], lod ? 8 : 10, C.stone, { at: [-0.05, 0.7, -0.04] });
  tube(p, [[-0.03, 0.78, -0.03], [0.06, 0.96, 0.02], [0.12, 1.06, 0.04]], [0.035, 0.038, 0.045], C.stoneLight, lod ? 4 : 6);
  if (!lod) {
    // folded linens + bundle of roots on the lower shelf right
    box(p, [0.3, 0.09, 0.24], [0.5, 0.74, 0.0], C.linen, { bevel: 0.02, rot: [0, 8, 2] });
    box(p, [0.27, 0.08, 0.22], [0.52, 0.83, 0.0], C.linenDark, { bevel: 0.02, rot: [0, -5, -2] });
    tube(p, [[0.5, 0.9, 0.02], [0.68, 0.88, 0.0], [0.82, 0.86, 0.02]], [0.04, 0.035, 0.02], C.rootGreen, 4);
  } else {
    box(p, [0.28, 0.1, 0.24], [0.5, 0.75, 0.0], C.linen, { bevel: 0 });
  }

  // floor moss + small stones at the feet (kept within the 0.7 m depth)
  const moss = lod ? [[-0.9, 0.09, 0.22, 0.13], [0.85, 0.08, -0.22, 0.12]]
    : [[-0.9, 0.09, 0.22, 0.13], [0.85, 0.08, -0.22, 0.12], [-0.84, 0.08, -0.24, 0.11], [0.92, 0.28, 0.18, 0.1]];
  for (const [x, y, z, r] of moss) p.ico({ r, detail: 0, at: [x, y, z], scale: [1.15, 0.5, 0.85], color: C.moss });
  rock(p, -1.02, 0.08, -0.22, 0.1, C.stoneDark, { detail: 0, seed: 1.9 });
  return { part: p, solid: true };
}

// ---------------------------------------------------------------------------
// 4. upgrade_tavern_garden — raised planter, barrels, trellis, ale sign, bench, watering can
// ---------------------------------------------------------------------------
function buildTavernGarden(lod) {
  const p = new Part('tavern_garden');
  // raised planter box at the back: x -0.95..0.95, z 0.12..1.0, height 0.74
  const planterZ = 0.56; const planterD = 0.88;
  box(p, [1.86, 0.6, 0.08], [0, 0.42, planterZ - planterD / 2], C.timber, { bevel: lod ? 0 : 0.02 });
  box(p, [1.86, 0.6, 0.08], [0, 0.42, planterZ + planterD / 2], C.timberMid, { bevel: lod ? 0 : 0.02 });
  box(p, [0.08, 0.6, planterD], [-0.93, 0.42, planterZ], C.timberDark, { bevel: lod ? 0 : 0.02 });
  box(p, [0.08, 0.6, planterD], [0.93, 0.42, planterZ], C.timberDark, { bevel: lod ? 0 : 0.02 });
  // stone corner posts + top rim
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    box(p, [0.2, 0.78, 0.2], [sx * 0.9, 0.39, planterZ + sz * (planterD / 2)], C.stone, { bevel: lod ? 0 : 0.035 });
  }
  for (const sz of [-1, 1]) box(p, [1.88, 0.09, 0.12], [0, 0.77, planterZ + sz * (planterD / 2)], C.stoneLight, { bevel: lod ? 0 : 0.02 });
  if (!lod) {
    for (const sx of [-1, 1]) box(p, [0.12, 0.09, 0.86], [sx * 0.9, 0.77, planterZ], C.stoneLight, { bevel: 0 });
    box(p, [1.7, 0.12, 0.05], [0, 0.42, planterZ - planterD / 2 - 0.05], C.timberDark, { bevel: 0 });
  }
  // soil mound
  rock(p, 0, 0.76, planterZ, 0.62, C.earthDark, { detail: 0, scale: [1.35, 0.28, 0.62], seed: 1.4, rough: 0.06 });

  // vegetables and flowers in the planter
  const veg = [[-0.6, 0.88, 0.42], [0.0, 0.9, 0.46], [0.58, 0.88, 0.4]];
  for (let i = 0; i < veg.length; i += 1) {
    const [x, y, z] = veg[i];
    p.ico({ r: 0.25, detail: lod || i > 0 ? 0 : 1, at: [x, y, z], scale: [1.05, 0.82, 1.0], color: i % 2 ? C.moss : C.rootGreen });
    for (let k = 0; k < (lod ? 2 : 3); k += 1) {
      const a = (k * (lod ? 90 : 100) + i * 30) * DEG;
      leaf(p, { at: [x + Math.cos(a) * 0.12, y + 0.1, z + Math.sin(a) * 0.12], yaw: (a / DEG) + 90 - i * 30, tilt: -35, len: 0.34, wid: 0.14, color: k % 2 ? C.mossLight : C.moss, depth: 0.03 });
    }
  }
  // big leafy greens + flowers in the planter
  const flowerSpots = lod
    ? [[-0.76, 1.02, 0.6, C.orange], [0.28, 1.04, 0.66, C.red]]
    : [[-0.76, 1.02, 0.6, C.orange], [0.28, 1.04, 0.66, C.red], [0.76, 1.02, 0.52, C.orange]];
  for (const [x, y, z, col] of flowerSpots) {
    tube(p, [[x, y - 0.18, z], [x + 0.02, y, z]], [0.03, 0.022], C.rootGreen, 4);
    flower(p, x + 0.02, y + 0.03, z, 0.075, col, C.brass, lod, 4);
  }
  // trailing vine over the planter front
  tube(p, [[-0.6, 0.8, 0.18], [-0.48, 0.62, 0.1], [-0.36, 0.46, 0.08], [-0.42, 0.3, 0.12]], [0.03, 0.026, 0.022, 0.014], C.mossDark, lod ? 3 : 5);
  for (const [x, y, z, yaw] of (lod ? [[-0.46, 0.6, 0.1, 200], [-0.37, 0.46, 0.08, 160]] : [[-0.5, 0.66, 0.11, 210], [-0.38, 0.5, 0.08, 160], [-0.42, 0.36, 0.1, 190], [-0.32, 0.56, 0.12, 240]])) {
    leaf(p, { at: [x, y, z], yaw, tilt: -55, len: 0.19, wid: 0.1, color: C.moss, depth: 0.025 });
  }

  // trellis behind the planter
  for (const s of [-1, 1]) {
    box(p, [0.08, 1.42, 0.08], [s * 0.7, 0.86, 1.04], C.timberDark, { bevel: 0, rot: [0, 0, s * 2] });
    box(p, [0.24, 0.08, 0.22], [s * 0.7, 0.04, 1.04], C.stoneDark, { bevel: 0 });
  }
  for (const y of (lod ? [0.78, 1.18, 1.52] : [0.74, 1.02, 1.28, 1.54])) {
    box(p, [1.44, 0.055, 0.055], [0, y, 1.04], C.timber, { bevel: 0, rot: [0, 0, 1] });
  }
  if (!lod) {
    for (const x of [-0.34, 0.0, 0.34]) box(p, [0.045, 1.35, 0.045], [x, 0.86, 1.0], C.timberMid);
  }
  // vine climbing the trellis + leaves
  tube(p, [[0.62, 0.6, 1.0], [0.44, 0.9, 1.02], [0.56, 1.2, 1.0], [0.3, 1.42, 1.0], [0.1, 1.58, 0.98]], [0.028, 0.026, 0.024, 0.02, 0.014], C.mossDark, lod ? 4 : 5);
  const tvLeaves = lod ? [[0.5, 0.98, 0.99, 20], [0.4, 1.3, 0.99, -30]]
    : [[0.5, 0.98, 0.99, 20], [0.4, 1.3, 0.99, -30], [0.18, 1.52, 0.98, 40], [0.3, 1.16, 0.98, 60]];
  for (const [x, y, z, yaw] of tvLeaves) leaf(p, { at: [x, y, z], yaw, tilt: -65, len: 0.2, wid: 0.11, color: y % 2 ? C.moss : C.mossLight, depth: 0.025 });
  tube(p, [[0.1, 1.56, 0.98], [0.12, 1.6, 0.96]], [0.026, 0.02], C.rootGreen, lod ? 3 : 4);
  flower(p, 0.12, 1.6, 0.96, 0.06, C.orange, C.brass, lod, 4);

  // two barrel planters at the front corners
  const barrelPlanter = (cx, cz, sc) => {
    const seg = lod ? 7 : 8;
    const prof = lod
      ? [[0, 0], [0.27, 0], [0.33, 0.26], [0.3, 0.54], [0, 0.56]]
      : [[0, 0], [0.25, 0], [0.31, 0.08], [0.34, 0.26], [0.31, 0.46], [0.25, 0.54], [0, 0.56]];
    lathe(p, prof, seg, ({ band }) => (band === 0 || band >= (lod ? 3 : 4) ? C.timberDark : (band % 2 ? C.timber : C.timberMid)), { at: [cx, 0, cz], scale: [sc, sc, sc] });
    // brass hoop
    ring(p, 0.325 * sc, 0.028, 0.035, [cx, 0.26 * sc, cz], C.brassDark, { seg });
    // soil + leafy plant
    rock(p, cx, 0.54 * sc, cz, 0.24 * sc, C.earthDark, { detail: 0, scale: [1.1, 0.32, 1.1], seed: cx + 2, rough: 0.05 });
    p.ico({ r: 0.2 * sc, detail: 0, at: [cx, 0.63 * sc, cz], scale: [1.05, 0.8, 1.05], color: C.moss });
    for (let k = 0; k < (lod ? 2 : 3); k += 1) {
      const a = (k * (lod ? 110 : 110) + 20) * DEG;
      leaf(p, { at: [cx + Math.cos(a) * 0.1 * sc, 0.66 * sc, cz + Math.sin(a) * 0.1 * sc], yaw: (a / DEG) + 90, tilt: -40, len: 0.3 * sc, wid: 0.12 * sc, color: k % 2 ? C.mossLight : C.rootGreen, depth: 0.028 });
    }
  };
  barrelPlanter(-1.2, -0.42, 1.0);
  barrelPlanter(1.18, -0.5, 0.92);
  tube(p, [[-1.2, 0.74, -0.42], [-1.2, 1.02, -0.42]], [0.03, 0.022], C.rootGreen, lod ? 3 : 4);
  flower(p, -1.2, 1.02, -0.42, 0.07, C.orange, C.brass, lod, 4);
  tube(p, [[1.18, 0.68, -0.5], [1.18, 0.94, -0.5]], [0.028, 0.02], C.rootGreen, lod ? 3 : 4);
  flower(p, 1.18, 0.94, -0.5, 0.065, C.orange, C.brass, lod, 4);

  // edge bench plank on two stone supports along the planter front
  box(p, [1.72, 0.08, 0.34], [0, 0.5, -0.12], C.timberLight, { bevel: lod ? 0 : 0.02 });
  for (const x of [-0.68, 0.68]) box(p, [0.24, 0.46, 0.3], [x, 0.23, -0.12], C.stone, { bevel: 0 });

  // ale barrel + mug pictogram sign on a post at the front-right of the planter
  box(p, [0.12, 1.38, 0.12], [0.72, 0.69, -0.02], C.timberDark, { bevel: 0 });
  box(p, [0.2, 0.08, 0.44], [0.72, 1.36, -0.2], C.timber, { bevel: 0 });
  box(p, [0.5, 0.4, 0.075], [0.72, 1.12, -0.3], C.linen, { bevel: lod ? 0 : 0.018 });
  // pictogram: little ale barrel (left) + mug with handle (right)
  const sx = 0.6; const sy = 1.12; const sz = -0.345;
  p.extrude({ poly: [[-0.08, -0.11], [0.08, -0.11], [0.1, -0.04], [0.1, 0.04], [0.08, 0.11], [-0.08, 0.11], [-0.1, 0.04], [-0.1, -0.04]], depth: 0.045, bevel: 0, at: [sx, sy, sz], color: C.brass });
  box(p, [0.075, 0.16, 0.045], [sx + 0.25, sy - 0.015, sz], C.teal, { rot: [0, 0, 0] });
  tube(p, [[sx + 0.29, sy + 0.05, sz], [sx + 0.36, sy + 0.045, sz], [sx + 0.35, sy - 0.05, sz], [sx + 0.29, sy - 0.055, sz]], 0.02, C.teal, 4);
  if (!lod) {
    box(p, [0.085, 0.035, 0.05], [sx + 0.25, sy + 0.08, sz], C.linenLight);
    tube(p, [[0.94, 1.3, -0.42], [0.94, 1.2, -0.42], [0.86, 1.16, -0.42]], 0.018, C.rope, 4);
  }

  // watering can on the ground front-left
  const wx = -0.5; const wz = -0.88;
  lathe(p, [[0, 0], [0.17, 0], [0.18, 0.04], [0.16, 0.26], [0.14, 0.29], [0.12, 0.27], [0, 0.26]], lod ? 6 : 8, C.teal, { at: [wx, 0, wz] });
  ring(p, 0.16, 0.022, 0.03, [wx, 0.27, wz], C.brassLight, { seg: lod ? 6 : 8 });
  tube(p, [[wx + 0.14, 0.1, wz], [wx + 0.3, 0.2, wz], [wx + 0.4, 0.28, wz]], [0.05, 0.04, 0.032], C.teal, 5);
  lathe(p, [[0, -0.025], [0.085, -0.025], [0.095, 0], [0.085, 0.025], [0, 0.025]], lod ? 5 : 6, C.brass, { at: [wx + 0.43, 0.3, wz], rot: [0, 0, 72] });
  tube(p, [[wx - 0.14, 0.24, wz], [wx - 0.25, 0.32, wz], [wx - 0.23, 0.12, wz], [wx - 0.14, 0.08, wz]], 0.028, C.tealDark, lod ? 3 : 5);
  if (!lod) box(p, [0.05, 0.1, 0.2], [wx - 0.17, 0.15, wz], C.tealDark, { bevel: 0.02 });

  // ground details: stepping stone + moss + spilled leaves
  rock(p, -0.2, 0.04, -0.62, 0.22, C.stone, { detail: lod ? 0 : 1, scale: [1.25, 0.35, 0.95], seed: 2.1 });
  rock(p, 0.28, 0.05, 0.05, 0.16, C.stoneDark, { detail: 0, scale: [1.2, 0.4, 1.0], seed: 3.2 });
  const moss = lod ? [[0.92, 0.08, -0.74, 0.16], [-0.72, 0.1, 0.92, 0.18]]
    : [[0.92, 0.08, -0.74, 0.16], [-0.72, 0.1, 0.92, 0.18], [0.76, 0.12, 0.94, 0.16], [-1.46, 0.12, -0.36, 0.14]];
  for (const [x, y, z, r] of moss) p.ico({ r, detail: 0, at: [x, y, z], scale: [1.2, 0.5, 1.05], color: C.mossDark });
  for (const [x, z, yaw] of [[0.06, -0.58, 40], [0.42, -0.42, 140]]) {
    leaf(p, { at: [x, 0.03, z], yaw, tilt: -82, len: 0.17, wid: 0.09, color: C.mossLight, depth: 0.025 });
  }
  return { part: p, solid: true };
}

// ---------------------------------------------------------------------------
// 5. upgrade_barracks_rack — long weapon rack with 6 weapons, 2 shields, chevron
// ---------------------------------------------------------------------------
function buildBarracksRack(lod) {
  const p = new Part('barracks_rack');
  // stone feet
  box(p, [0.52, 0.32, 0.82], [-1.14, 0.16, 0], C.stone, { bevel: 0.05 });
  box(p, [0.52, 0.32, 0.82], [1.14, 0.16, 0], C.stoneDark, { bevel: 0.05 });
  // upright posts + rails
  box(p, [0.14, 1.98, 0.14], [-1.14, 1.14, 0], C.timberDark, { bevel: lod ? 0 : 0.02, rot: [0, 0, 1.5] });
  box(p, [0.14, 1.98, 0.14], [1.14, 1.14, 0], C.timberDark, { bevel: lod ? 0 : 0.02, rot: [0, 0, -1.5] });
  box(p, [2.72, 0.15, 0.15], [0, 1.62, -0.05], C.timber, { bevel: 0.03 });
  box(p, [2.58, 0.13, 0.13], [0, 0.72, 0.02], C.timberMid, { bevel: lod ? 0 : 0.025 });
  // back stand posts
  for (const s of [-1, 1]) {
    box(p, [0.11, 1.15, 0.11], [s * 1.02, 0.9, 0.28], C.timberDark, { bevel: lod ? 0 : 0.018, rot: [8, 0, 0] });
  }
  box(p, [2.2, 0.11, 0.11], [0, 1.4, 0.36], C.timber, { bevel: lod ? 0 : 0.02 });
  // brass end caps
  box(p, [0.16, 0.2, 0.2], [-1.36, 1.62, -0.05], C.brass, { bevel: lod ? 0 : 0.02 });
  box(p, [0.16, 0.2, 0.2], [1.36, 1.62, -0.05], C.brass, { bevel: lod ? 0 : 0.02 });
  if (!lod) {
    box(p, [0.12, 0.14, 0.14], [-1.3, 0.72, 0.02], C.brassDark, { bevel: 0.015 });
    box(p, [0.12, 0.14, 0.14], [1.3, 0.72, 0.02], C.brassDark, { bevel: 0.015 });
  }
  // rope lashings on the joints
  const lashes = lod ? [[-1.14, 1.62], [1.14, 1.62], [-1.14, 0.72], [1.14, 0.72]]
    : [[-1.14, 1.62], [1.14, 1.62], [-1.14, 0.72], [1.14, 0.72], [-0.5, 0.72], [0.5, 0.72]];
  for (const [x, y] of lashes) ring(p, 0.105, 0.032, 0.052, [x, y, 0.0], C.rope, { seg: lod ? 6 : 8, rot: [90, 0, 0] });
  // rope lacing between top rail and lower rail at the ends
  tube(p, [[-1.0, 1.55, 0.02], [-0.88, 1.38, 0.04], [-0.94, 1.2, 0.02], [-0.82, 1.04, 0.04], [-0.9, 0.86, 0.02]], 0.022, C.rope, lod ? 3 : 4);
  tube(p, [[1.0, 1.55, 0.02], [0.88, 1.38, 0.04], [0.94, 1.2, 0.02], [0.82, 1.04, 0.04], [0.9, 0.86, 0.02]], 0.022, C.rope, lod ? 3 : 4);

  // --- 6 upright weapons (2 spears, 2 swords, 2 axes) ---
  // spears at x -0.82 and -0.5
  for (const sx of [-0.82, -0.5]) {
    tube(p, [[sx, 0.34, 0.02], [sx + 0.02, 1.2, 0.0], [sx + 0.01, 1.96, 0.0]], [0.033, 0.032, 0.03], C.timber, lod ? 4 : 6);
    p.extrude({
      poly: [[0, 0.24], [0.075, 0.1], [0.05, 0.0], [0, -0.06], [-0.05, 0.0], [-0.075, 0.1]], depth: 0.055, bevel: lod ? 0 : 0.012,
      at: [sx + 0.01, 1.97, 0.0], color: C.stoneLight,
    });
    ring(p, 0.045, 0.02, 0.028, [sx + 0.01, 1.93, 0.0], C.brass, { seg: lod ? 6 : 8 });
  }
  // swords at x -0.18 and 0.14
  for (const sx of [-0.18, 0.14]) {
    tube(p, [[sx, 0.5, 0.02], [sx, 0.9, 0.02]], 0.042, C.linenDark, lod ? 4 : 6);
    p.ico({ r: 0.065, detail: 0, at: [sx, 0.47, 0.02], scale: [1, 0.8, 1], color: C.brass });
    box(p, [0.3, 0.06, 0.09], [sx, 0.93, 0.02], C.brass, { bevel: lod ? 0 : 0.015 });
    p.extrude({
      poly: [[-0.06, 0], [0.06, 0], [0.055, 0.86], [0, 1.06], [-0.055, 0.86]], depth: 0.04, bevel: lod ? 0 : 0.01,
      at: [sx, 0.96, 0.02], color: C.stoneLight,
    });
  }
  // axes at x 0.52 and 0.86
  for (const sx of [0.52, 0.86]) {
    tube(p, [[sx, 0.32, 0.02], [sx + 0.01, 1.2, 0.0], [sx + 0.02, 1.92, 0.0]], [0.038, 0.036, 0.032], C.timber, lod ? 4 : 6);
    const dir = sx < 0.7 ? 1 : -1;
    p.extrude({
      poly: [[-0.02, -0.2], [0.2 * dir, -0.26], [0.3 * dir, -0.1], [0.28 * dir, 0.14], [0.16 * dir, 0.24], [0.0, 0.16]],
      depth: 0.075, bevel: lod ? 0 : 0.015, at: [sx + 0.02, 1.72, 0.0], color: C.stoneDark,
    });
    ring(p, 0.05, 0.022, 0.03, [sx + 0.02, 1.72, 0.0], C.brass, { seg: lod ? 6 : 8 });
  }

  // --- 2 shields hanging on the front rail ---
  // round shield (left)
  const sh1 = new Part('shield1');
  lathe(sh1, lod ? [[0, -0.035], [0.3, -0.035], [0.34, 0], [0.3, 0.04], [0, 0.085]] : [[0, -0.04], [0.25, -0.04], [0.33, -0.025], [0.35, 0.0], [0.33, 0.03], [0.24, 0.075], [0, 0.09]], lod ? 9 : 12,
    ({ band }) => (band === 0 ? C.tealDark : band >= (lod ? 2 : 4) ? C.teal : C.timber), {});
  ring(sh1, 0.34, 0.035, 0.04, [0, 0.01, 0], C.brass, { seg: lod ? 9 : 12 });
  sh1.ico({ r: 0.11, detail: 0, at: [0, 0.1, 0], scale: [1, 0.75, 1], color: C.brassLight });
  warp(sh1, { rot: [-82, 0, 4], at: [-0.72, 1.12, -0.24] });
  merge(p, sh1);
  // smaller kite/round shield (right)
  const sh2 = new Part('shield2');
  lathe(sh2, lod ? [[0, -0.03], [0.23, -0.03], [0.26, 0], [0.23, 0.035], [0, 0.07]] : [[0, -0.035], [0.19, -0.035], [0.25, -0.02], [0.27, 0.0], [0.25, 0.03], [0.18, 0.06], [0, 0.075]], lod ? 8 : 10,
    ({ band }) => (band === 0 ? C.timberDark : band >= (lod ? 2 : 4) ? C.timber : C.stone), {});
  ring(sh2, 0.26, 0.03, 0.035, [0, 0.008, 0], C.brass, { seg: lod ? 8 : 10 });
  sh2.ico({ r: 0.085, detail: 0, at: [0, 0.085, 0], scale: [1, 0.75, 1], color: C.brass });
  warp(sh2, { rot: [-82, 0, -5], at: [0.34, 1.09, -0.24] });
  merge(p, sh2);
  // straps hanging shields from the rail
  for (const x of [-0.62, 0.24, 0.44]) box(p, [0.06, 0.26, 0.05], [x, 1.5, -0.16], C.rope, { rot: [12, 0, 0] });

  // painted orange chevron mark on the top rail front
  box(p, [0.3, 0.075, 0.035], [0.02, 1.65, -0.14], C.orange, { rot: [0, 0, 34] });
  box(p, [0.3, 0.075, 0.035], [-0.14, 1.65, -0.14], C.orange, { rot: [0, 0, -34] });
  if (!lod) box(p, [0.26, 0.06, 0.03], [-0.06, 1.57, -0.14], C.orange);

  // small lantern hook + unlit lantern at the right post
  tube(p, [[1.22, 1.98, -0.02], [1.33, 2.1, -0.08], [1.24, 2.2, -0.16], [1.14, 2.12, -0.18]], [0.03, 0.028, 0.025, 0.02], C.brassDark, lod ? 4 : 5);
  box(p, [0.16, 0.22, 0.16], [1.14, 1.9, -0.18], C.brassDark, { bevel: lod ? 0 : 0.02 });
  box(p, [0.12, 0.16, 0.12], [1.14, 1.9, -0.18], C.linenLight);
  box(p, [0.19, 0.06, 0.19], [1.14, 2.02, -0.18], C.tealDark, { bevel: lod ? 0 : 0.018 });
  if (!lod) ring(p, 0.055, 0.018, 0.022, [1.14, 2.08, -0.18], C.brass, { seg: 6 });

  // floor moss and pebbles
  const moss = lod ? [[-1.14, 0.36, 0.24, 0.18], [1.14, 0.34, -0.26, 0.17], [0.2, 0.08, 0.4, 0.14]]
    : [[-1.14, 0.36, 0.24, 0.18], [1.14, 0.34, -0.26, 0.17], [0.2, 0.08, 0.4, 0.14], [-1.04, 0.34, -0.28, 0.14], [0.9, 0.08, -0.36, 0.12]];
  for (const [x, y, z, r] of moss) p.ico({ r, detail: 0, at: [x, y, z], scale: [1.2, 0.5, 1.05], color: C.moss });
  rock(p, -1.42, 0.07, -0.3, 0.13, C.stoneDark, { detail: 0, seed: 2.2 });
  return { part: p, solid: true };
}

// ---------------------------------------------------------------------------
// 6. upgrade_workshop_bench — heavy workbench, tool board, vise, anvil, crate
// ---------------------------------------------------------------------------
function buildWorkshopBench(lod) {
  const p = new Part('workshop_bench');
  // bench top + apron + legs + lower shelf
  box(p, [2.2, 0.16, 0.88], [0, 0.9, 0], C.timber, { bevel: 0.035 });
  box(p, [2.02, 0.12, 0.07], [0, 0.77, -0.36], C.timberDark, { bevel: lod ? 0 : 0.018 });
  box(p, [2.02, 0.12, 0.07], [0, 0.77, 0.36], C.timberDark, { bevel: lod ? 0 : 0.018 });
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    box(p, [0.17, 0.82, 0.17], [sx * 0.94, 0.41, sz * 0.32], C.timberDark, { bevel: 0.025 });
  }
  box(p, [1.94, 0.09, 0.66], [0, 0.28, 0], C.timberMid, { bevel: lod ? 0 : 0.02 });
  if (!lod) {
    for (const s of [-1, 1]) box(p, [0.08, 0.7, 0.08], [s * 0.94, 0.5, 0], C.timberDark, { rot: [0, 0, s * 18] });
  }

  // tool board at back: posts + board + frame strips
  for (const s of [-1, 1]) box(p, [0.1, 0.72, 0.1], [s * 0.88, 1.26, 0.44], C.timberDark, { bevel: lod ? 0 : 0.02 });
  box(p, [1.96, 0.64, 0.075], [0, 1.27, 0.46], C.timberDark, { bevel: 0.02 });
  box(p, [2.04, 0.08, 0.11], [0, 1.58, 0.45], C.timber, { bevel: lod ? 0 : 0.018 });

  // tools hanging on the board front (z ~ 0.41)
  const boardZ = 0.40;
  // saw (left)
  p.extrude({
    poly: [[0, 0], [0.5, 0.06], [0.56, 0.16], [0.52, 0.17], [0.47, 0.1], [0.42, 0.17], [0.37, 0.09], [0.32, 0.16], [0.27, 0.09],
      [0.22, 0.15], [0.17, 0.08], [0.12, 0.14], [0.07, 0.07], [0, 0.08]],
    depth: 0.035, bevel: lod ? 0 : 0.008, at: [-0.88, 1.18, boardZ], rot: [0, 0, -4], color: C.stoneLight,
  });
  p.extrude({ poly: [[-0.04, -0.05], [0.12, -0.08], [0.2, 0.04], [0.14, 0.16], [0.0, 0.17], [-0.06, 0.06]], depth: 0.07, bevel: 0.015, at: [-0.94, 1.2, boardZ], color: C.timberLight });
  if (!lod) p.ico({ r: 0.045, detail: 0, at: [-0.86, 1.34, boardZ], scale: [1, 1, 0.5], color: C.brass });
  // hammer (center-left)
  tube(p, [[-0.34, 1.12, boardZ - 0.01], [-0.31, 1.5, boardZ - 0.01]], [0.032, 0.036], C.timberLight, lod ? 4 : 5);
  box(p, [0.26, 0.1, 0.1], [-0.31, 1.46, boardZ - 0.02], C.stoneDark, { bevel: lod ? 0 : 0.02, rot: [0, 0, 12] });
  if (!lod) box(p, [0.07, 0.24, 0.06], [-0.31, 1.3, boardZ - 0.01], C.rope);
  // 3 chisels (center-right)
  const chiselX = [-0.02, 0.13, 0.28];
  for (let i = 0; i < chiselX.length; i += 1) {
    const cx = chiselX[i]; const top = 1.48 - i * 0.04; const len = 0.34 + (i % 2) * 0.06;
    tube(p, [[cx, top, boardZ - 0.01], [cx, top - len * 0.55, boardZ - 0.01]], [0.026, 0.024], C.brassDark, lod ? 3 : 4);
    box(p, [0.04, len * 0.45, 0.045], [cx, top - len * 0.78, boardZ - 0.01], C.stoneLight, { bevel: lod ? 0 : 0.008 });
  }
  // peg pictograms on the back board (abstract tool icons, right side)
  p.extrude({ poly: [[0, 0], [0.2, 0], [0.2, 0.06], [0.09, 0.06], [0.09, 0.18], [0.15, 0.24], [0.1, 0.27], [0.05, 0.2], [0, 0.2]], depth: 0.03, bevel: 0, at: [0.44, 1.18, boardZ], color: C.brass });
  p.extrude({ poly: [[0, 0.09], [0.22, 0.09], [0.27, 0.16], [0.22, 0.23], [0, 0.23], [-0.04, 0.16]], depth: 0.03, bevel: 0, at: [0.64, 1.24, boardZ], color: C.stoneLight });
  if (!lod) {
    p.extrude({ poly: [[0, 0.02], [0.22, 0.02], [0.22, 0.08], [0.08, 0.09], [0.08, 0.16], [0.22, 0.16], [0.22, 0.22], [0, 0.22]], depth: 0.03, bevel: 0, at: [0.72, 1.24, boardZ + 0.01], color: C.linenDark });
  }
  // pegs
  for (const [x, y] of [[-0.74, 1.42], [-0.31, 1.5], [-0.02, 1.48], [0.13, 1.44], [0.28, 1.4], [0.52, 1.48]]) {
    box(p, [0.05, 0.05, 0.09], [x, y, boardZ - 0.02], C.timber, { bevel: lod ? 0 : 0.01 });
  }

  // teal-gray anvil block on the right end of the bench top
  const ax = 0.74; const az = 0.02;
  box(p, [0.4, 0.13, 0.36], [ax, 1.04, az], C.tealDark, { bevel: 0.025 });
  box(p, [0.24, 0.15, 0.22], [ax, 1.17, az], C.teal, { bevel: 0.02 });
  box(p, [0.48, 0.16, 0.28], [ax - 0.02, 1.31, az], C.tealDark, { bevel: 0.025 });
  tube(p, [[ax + 0.22, 1.33, az], [ax + 0.42, 1.35, az]], [0.085, 0.02], C.teal, lod ? 4 : 6);
  if (!lod) box(p, [0.1, 0.06, 0.1], [ax - 0.16, 1.41, az], C.brassDark, { bevel: 0.015 });

  // brass vise clamped on the front edge
  box(p, [0.24, 0.22, 0.18], [-0.52, 0.9, -0.46], C.brass, { bevel: lod ? 0 : 0.02 });
  box(p, [0.24, 0.2, 0.14], [-0.52, 0.9, -0.64], C.brassDark, { bevel: lod ? 0 : 0.02 });
  tube(p, [[-0.52, 0.88, -0.44], [-0.52, 0.88, -0.74]], 0.04, C.stoneDark, lod ? 5 : 6);
  tube(p, [[-0.7, 0.88, -0.74], [-0.34, 0.88, -0.74]], 0.028, C.stoneDark, lod ? 4 : 5);
  for (const x of [-0.7, -0.34]) p.ico({ r: 0.045, detail: 0, at: [x, 0.88, -0.74], color: C.brassLight });
  if (!lod) box(p, [0.2, 0.1, 0.06], [-0.52, 0.8, -0.42], C.brassDark, { bevel: 0.015 });

  // plank pile beneath the bench on the lower shelf
  const plankN = lod ? 3 : 4;
  for (let i = 0; i < plankN; i += 1) {
    box(p, [1.15, 0.075, 0.36], [-0.32 + (i % 2 ? 0.04 : -0.02), 0.37 + i * 0.085, (i % 2 ? 0.03 : -0.02)], i % 2 ? C.timber : C.timberMid, { bevel: lod ? 0 : 0.015, rot: [0, i % 2 ? 3 : -2, 0] });
  }
  if (!lod) box(p, [0.5, 0.075, 0.26], [0.38, 0.69, 0.04], C.timberLight, { bevel: 0.015, rot: [0, 22, 0] });

  // half-built crate on the ground right
  const cx = 1.0; const cz = -0.08;
  box(p, [0.46, 0.06, 0.42], [cx, 0.05, cz], C.timber, { bevel: lod ? 0 : 0.015 });
  for (const s of [-1, 1]) {
    box(p, [0.06, 0.36, 0.42], [cx + s * 0.21, 0.24, cz], C.timberMid, { bevel: lod ? 0 : 0.015, rot: [0, 0, s * 2] });
    box(p, [0.44, 0.06, 0.055], [cx, 0.12, cz + s * 0.19], C.timberDark, { bevel: lod ? 0 : 0.012 });
  }
  if (!lod) {
    box(p, [0.44, 0.06, 0.055], [cx, 0.38, cz - 0.19], C.timber, { bevel: 0.012 });
    box(p, [0.055, 0.3, 0.4], [cx + 0.1, 0.36, cz], C.timberLight, { bevel: 0.012, rot: [0, 0, 12] });
    // nails
    for (const [x, y, z] of [[cx - 0.24, 0.12, cz - 0.19], [cx - 0.24, 0.34, cz + 0.19], [cx + 0.24, 0.1, cz + 0.19]]) {
      box(p, [0.035, 0.035, 0.035], [x, y, z], C.stoneDark);
    }
  }

  // stray curling shavings + small tin of nails + rag on the bench top
  const benchY = 0.99;
  tube(p, [[-0.2, benchY, -0.22], [-0.08, benchY + 0.03, -0.16], [0.02, benchY, -0.1]], 0.024, C.timberLight, lod ? 3 : 4);
  tube(p, [[0.2, benchY, -0.3], [0.3, benchY + 0.025, -0.24]], 0.022, C.timberLight, lod ? 3 : 4);
  lathe(p, [[0, 0], [0.07, 0], [0.08, 0.04], [0.075, 0.1], [0.08, 0.11], [0, 0.12]], lod ? 7 : 9, C.teal, { at: [0.32, benchY, -0.1] });
  if (!lod) {
    for (const [x, z] of [[0.3, -0.11], [0.34, -0.08], [0.33, -0.13], [0.36, -0.1]]) box(p, [0.02, 0.02, 0.02], [x, benchY + 0.12, z], C.stoneLight);
    box(p, [0.24, 0.035, 0.2], [-0.06, benchY + 0.02, -0.28], C.linen, { bevel: 0.01, rot: [0, 18, 0] });
  }
  // floor moss + stones
  const ground = lod ? [[0.7, 0.08, 0.4, 0.13, C.moss], [-1.06, 0.07, -0.34, 0.12, C.stoneDark]]
    : [[0.7, 0.08, 0.4, 0.13, C.moss], [-1.06, 0.07, -0.34, 0.12, C.stoneDark], [1.06, 0.17, 0.28, 0.11, C.moss], [-0.2, 0.06, -0.46, 0.1, C.stone]];
  for (const [x, y, z, r, col] of ground) p.ico({ r, detail: 0, at: [x, y, z], scale: [1.25, 0.55, 1.05], color: col });
  return { part: p, solid: true };
}

// ---------------------------------------------------------------------------
// 7. upgrade_shrine_offerings — small bell-arch shrine with offerings
// ---------------------------------------------------------------------------
function buildShrineOfferings(lod) {
  const p = new Part('shrine_offerings');
  // stepped plinth
  box(p, [1.78, 0.3, 1.02], [0, 0.15, 0], C.stoneDark, { bevel: 0.05 });
  box(p, [1.4, 0.28, 0.78], [0, 0.44, 0], C.stone, { bevel: 0.05 });
  box(p, [1.06, 0.1, 0.62], [0, 0.63, 0], C.stoneLight, { bevel: lod ? 0 : 0.03 });
  // carved rune marks on the plinth front
  const runeZ = -0.535;
  p.extrude({ poly: [[0, 0.09], [0.07, 0], [0, -0.09], [-0.07, 0]], depth: 0.055, bevel: 0, at: [-0.48, 0.16, runeZ - 0.01], color: C.brass });
  p.extrude({ poly: [[0, 0.09], [0.07, 0], [0, -0.09], [-0.07, 0]], depth: 0.055, bevel: 0, at: [0.48, 0.16, runeZ - 0.01], color: C.brass });
  box(p, [0.22, 0.05, 0.05], [0, 0.16, runeZ - 0.01], C.brass);
  if (!lod) {
    p.extrude({ poly: [[0, 0.075], [0.06, 0], [0, -0.075], [-0.06, 0]], depth: 0.05, bevel: 0, at: [-0.34, 0.44, -0.41], color: C.brassLight });
    box(p, [0.16, 0.045, 0.05], [0.32, 0.44, -0.41], C.brassLight);
    box(p, [0.045, 0.14, 0.05], [0.32, 0.44, -0.41], C.brassLight);
    box(p, [0.08, 0.06, 0.05], [0, 0.44, -0.41], C.brass);
  }

  // side offering ledges
  for (const s of [-1, 1]) {
    box(p, [0.42, 0.09, 0.56], [s * 0.72, 0.63, 0], C.stone, { bevel: lod ? 0 : 0.025 });
    if (!lod) box(p, [0.28, 0.16, 0.36], [s * 0.72, 0.53, 0], C.stoneDark, { bevel: 0.02 });
  }

  // two columns with brass capitals
  for (const s of [-1, 1]) {
    lathe(p, lod ? [[0, 0], [0.1, 0], [0.09, 0.24], [0.07, 0.36], [0, 0.38]] : [[0, 0], [0.115, 0], [0.11, 0.06], [0.09, 0.2], [0.075, 0.34], [0.085, 0.42], [0, 0.44]], lod ? 6 : 8,
      ({ band }) => (band <= 1 ? C.stoneDark : C.stoneLight), { at: [s * 0.41, 0.68, 0] });
    box(p, [0.2, 0.08, 0.22], [s * 0.41, 0.68, 0], C.brass, { bevel: lod ? 0 : 0.02 });
    box(p, [0.22, 0.09, 0.24], [s * 0.41, 1.11, 0], C.brassDark, { bevel: lod ? 0 : 0.02 });
  }
  // broken/stepped bell arch (voussoirs along a semicircle + brass keystone)
  const cy = 1.12; const Rm = 0.37;
  const angles = lod ? [158, 120, 90, 60, 22] : [160, 140, 120, 100, 80, 60, 40];
  for (const th of angles) {
    const x = Rm * Math.cos(rad(th));
    const y = cy + Rm * Math.sin(rad(th));
    const col = Math.round(th / 20) % 2 ? C.stoneLight : C.stone;
    box(p, [lod ? 0.24 : 0.2, 0.2, 0.36], [x, y, 0], col, { bevel: lod ? 0.02 : 0.035, rot: [0, 0, th - 90] });
  }
  box(p, [0.18, 0.24, 0.42], [0, 1.56, 0], C.brass, { bevel: lod ? 0 : 0.025 });
  // arch tympanum behind the opening top + finial spire
  box(p, [0.76, 0.18, 0.28], [0, 1.52, 0.06], C.stoneDark, { bevel: lod ? 0 : 0.03 });
  p.extrude({ poly: [[0, 0.2], [0.07, 0.06], [0.045, 0], [-0.045, 0], [-0.07, 0.06]], depth: 0.09, bevel: lod ? 0 : 0.015, at: [0, 1.64, 0], color: C.brass });
  if (!lod) {
    ring(p, 0.06, 0.02, 0.03, [0, 1.72, 0], C.brassLight, { seg: 8, rot: [90, 0, 0] });
  }

  // hanging brass bell inside the arch
  tube(p, [[0, 1.68, 0], [0, 1.58, 0]], 0.018, C.brassDark, 4);
  ring(p, 0.035, 0.016, 0.02, [0, 1.62, 0], C.brass, { seg: 6 });
  lathe(p, lod
    ? [[0, 0], [0.07, 0], [0.12, 0.08], [0.14, 0.2], [0.1, 0.26], [0, 0.28]]
    : [[0, 0], [0.06, 0.01], [0.11, 0.07], [0.135, 0.17], [0.15, 0.26], [0.11, 0.29], [0.05, 0.31], [0, 0.31]], lod ? 7 : 9,
    ({ band }) => (band === 0 ? C.brassDark : band >= (lod ? 3 : 5) ? C.brassLight : C.brass), { at: [0, 1.3, 0] });
  p.ico({ r: 0.055, detail: 0, at: [0, 1.24, 0], scale: [1, 1.15, 1], color: C.brassDark });

  // offering bowls on the front ledge and side ledges
  const bowl = (x, y, z, r) => {
    lathe(p, [[0, 0], [r * 0.5, 0], [r * 0.9, 0.05 * (r / 0.16)], [r, 0.12 * (r / 0.16)], [r * 0.8, 0.13 * (r / 0.16)], [0, 0.04]], lod ? 6 : 8,
      C.linenDark, { at: [x, y, z] });
    rock(p, x, y + 0.1 * (r / 0.16), z, r * 0.55, C.orange, { detail: 0, scale: [1.15, 0.7, 1.0], seed: x + z + 2 });
    if (!lod) rock(p, x + r * 0.45, y + 0.09, z - r * 0.2, r * 0.42, C.red, { detail: 0, scale: [1.1, 0.7, 1.0], seed: x - z + 1 });
  };
  bowl(-0.22, 0.68, -0.32, 0.14);
  bowl(0.24, 0.68, -0.34, 0.12);
  if (!lod) bowl(-0.72, 0.67, -0.16, 0.1);

  // candle stubs on the ledges (unlit, no emissive)
  const candles = lod ? [[0.56, 0.68, -0.24, 0.1], [-0.58, 0.68, 0.22, 0.12]]
    : [[0.56, 0.68, -0.24, 0.1], [-0.58, 0.68, 0.22, 0.12], [0.36, 0.68, 0.22, 0.16], [0.72, 0.67, 0.14, 0.13]];
  for (const [x, y, z, h] of candles) {
    lathe(p, [[0, 0], [0.045, 0], [0.05, h * 0.5], [0.042, h], [0.03, h + 0.02], [0, h + 0.025]], lod ? 5 : 6, C.linen, { at: [x, y, z] });
    if (!lod) p.ico({ r: 0.035, detail: 0, at: [x, y + h * 0.4, z - 0.045], scale: [1, 1.5, 0.5], color: C.linenDark });
  }

  // ribbons hanging from columns and arch
  const ribbons = lod ? [[-0.44, 1.08, -0.2, C.orange, 0.34], [0.44, 1.05, -0.18, C.red, 0.28], [0.1, 1.44, -0.2, C.linen, 0.24]]
    : [[-0.44, 1.08, -0.2, C.orange, 0.34], [0.44, 1.05, -0.18, C.red, 0.28], [0.1, 1.44, -0.2, C.linen, 0.24]];
  for (const [x, y, z, col, len] of ribbons) {
    p.extrude({ poly: [[-0.045, 0], [0.045, 0], [0.06, -len * 0.5], [0.03, -len], [-0.01, -len * 0.82], [-0.05, -len * 0.52]], depth: 0.03, bevel: 0, at: [x, y, z], rot: [0, 0, x * 15], color: col });
  }

  // flower garland draped across the shrine front
  const gy = 1.02; const gz = -0.28;
  tube(p, [[-0.42, gy, gz], [-0.2, gy - 0.16, gz - 0.06], [0.06, gy - 0.2, gz - 0.07], [0.3, gy - 0.12, gz - 0.04], [0.44, gy + 0.02, gz]], 0.028, C.mossDark, lod ? 4 : 5);
  const gLeaves = lod ? [[-0.24, 0.9, -0.34, 30], [0.14, 0.86, -0.35, 50]]
    : [[-0.24, 0.9, -0.34, 30], [0.14, 0.86, -0.35, 50], [0.34, 0.94, -0.32, -30], [-0.06, 0.84, -0.36, 10]];
  for (const [x, y, z, yaw] of gLeaves) leaf(p, { at: [x, y, z], yaw, tilt: -70, len: 0.16, wid: 0.085, color: y % 2 > 0.9 ? C.moss : C.mossLight, depth: 0.025 });
  flower(p, -0.14, 0.86, -0.37, 0.055, C.orange, C.brass, lod, 4);
  flower(p, 0.22, 0.87, -0.36, 0.05, C.red, C.brass, lod, 4);
  if (!lod) flower(p, 0.02, 0.84, -0.37, 0.045, C.linen, C.brass, lod, 4);

  // moss and small stones at the base
  const moss = lod ? [[-0.8, 0.1, 0.42, 0.18], [0.76, 0.1, -0.4, 0.17], [0.16, 0.08, 0.52, 0.14]]
    : [[-0.8, 0.1, 0.42, 0.18], [0.76, 0.1, -0.4, 0.17], [0.16, 0.08, 0.52, 0.14], [-0.66, 0.58, 0.28, 0.13], [0.74, 0.58, -0.24, 0.12], [-0.24, 0.07, -0.5, 0.13]];
  for (const [x, y, z, r] of moss) p.ico({ r, detail: 0, at: [x, y, z], scale: [1.25, 0.5, 1.05], color: C.moss });
  rock(p, -0.88, 0.06, -0.34, 0.13, C.stoneDark, { detail: 0, seed: 2.4 });
  rock(p, 0.86, 0.06, 0.38, 0.12, C.stone, { detail: 0, seed: 3.1 });
  return { part: p, solid: true };
}

// ---------------------------------------------------------------------------
// 8. upgrade_watchtower_brazier — tripod brazier with emissive ember core, logs, pennant
// ---------------------------------------------------------------------------
function buildWatchtowerBrazier(lod) {
  const p = new Part('watchtower_brazier');
  const ember = new Part('emissive_slot', [0.0, 1.56, 0.0]);
  // tripod legs (three splayed legs: front-left, front-right, back) with stone foot pads
  const legAngles = [-125, -55, 95];
  const footR = 0.66; const apexY = 1.24; const apexR = 0.16;
  for (let i = 0; i < 3; i += 1) {
    const a = rad(legAngles[i]);
    const fx = Math.cos(a) * footR; const fz = Math.sin(a) * footR;
    const ax = Math.cos(a) * apexR; const az = Math.sin(a) * apexR;
    tube(p, [[fx, 0.1, fz], [fx * 0.72 + ax * 0.28, 0.62, fz * 0.72 + az * 0.28], [ax, apexY, az]], [0.065, 0.058, 0.05], i === 2 ? C.tealDark : C.teal, lod ? 4 : 6);
    // stone foot pad
    rock(p, fx, 0.09, fz, 0.17, i === 1 ? C.stoneDark : C.stone, { detail: lod ? 0 : 1, scale: [1.15, 0.62, 1.05], seed: 1.2 + i });
    // brass collar near the apex
    if (!lod) ring(p, 0.085, 0.03, 0.04, [ax * 1.02, apexY - 0.2, az * 1.02], C.brassDark, { seg: 8, rot: [0, 0, 0] });
    // rope lashing near the top of each leg
    ring(p, 0.075, 0.025, 0.035, [fx * 0.66 + ax * 0.34, 0.76, fz * 0.66 + az * 0.34], C.rope, { seg: lod ? 5 : 6 });
  }
  // timber horizontal braces between the legs at ~0.5 m
  for (let i = 0; i < 3; i += 1) {
    const a1 = rad(legAngles[i]); const a2 = rad(legAngles[(i + 1) % 3]);
    const t = 0.42; // fraction from foot toward apex at y ~0.58
    const p1 = [Math.cos(a1) * (footR + (apexR - footR) * t), 0.58, Math.sin(a1) * (footR + (apexR - footR) * t)];
    const p2 = [Math.cos(a2) * (footR + (apexR - footR) * t), 0.58, Math.sin(a2) * (footR + (apexR - footR) * t)];
    tube(p, [p1, p2], 0.04, C.timber, lod ? 4 : 5);
  }
  if (!lod) {
    // one diagonal brace from front-left to front-right lower
    tube(p, [[-0.52, 0.3, -0.44], [0.5, 0.62, -0.36]], 0.032, C.timberMid, 4);
  }
  // apex cradle ring + support arms under the bowl
  ring(p, 0.22, 0.045, 0.055, [0, apexY, 0], C.tealDark, { seg: lod ? 8 : 10, rot: [90, 0, 0] });
  for (let i = 0; i < 3; i += 1) {
    const a = rad(legAngles[i]);
    tube(p, [[Math.cos(a) * 0.38, 1.3, Math.sin(a) * 0.38], [Math.cos(a) * 0.14, 1.24, Math.sin(a) * 0.14]], 0.04, C.brassDark, lod ? 4 : 5);
  }
  // wide brazier bowl
  const bowlY = 1.32; const seg = lod ? 9 : 12;
  const bowlProf = lod
    ? [[0, 0], [0.26, 0.02], [0.44, 0.16], [0.49, 0.34], [0.44, 0.36], [0.36, 0.2], [0, 0.08]]
    : [[0, 0], [0.26, 0.02], [0.42, 0.12], [0.49, 0.28], [0.5, 0.38], [0.46, 0.4], [0.42, 0.36], [0.36, 0.2], [0.22, 0.1], [0, 0.08]];
  lathe(p, bowlProf, seg, ({ band }) => (band <= 1 ? C.tealDark : (band >= (lod ? 3 : 5) ? C.brass : C.tealDark)), { at: [0, bowlY, 0], phase: 10 });
  ring(p, 0.485, 0.042, 0.06, [0, bowlY + 0.38, 0], C.brass, { seg });
  if (!lod) {
    for (let i = 0; i < 4; i += 1) {
      const a = rad(i * 90 + 30);
      box(p, [0.09, 0.09, 0.09], [Math.cos(a) * 0.48, bowlY + 0.31, Math.sin(a) * 0.48], C.brassLight, { bevel: 0.012, rot: [0, -i * 90, 0] });
    }
  }
  // charcoal lumps + emissive ember core
  const coals = lod ? [[-0.2, 1.66, -0.08, 0.13, C.char], [0.16, 1.67, 0.1, 0.14, C.dark], [0.02, 1.68, -0.18, 0.11, C.char]]
    : [[-0.2, 1.66, -0.08, 0.13, C.char], [0.16, 1.67, 0.1, 0.14, C.dark], [0.02, 1.68, -0.18, 0.11, C.char],
      [0.26, 1.65, -0.12, 0.1, C.dark], [-0.08, 1.68, 0.2, 0.12, C.char], [-0.24, 1.63, 0.14, 0.09, C.dark]];
  for (let i = 0; i < coals.length; i += 1) {
    const [x, y, z, r, col] = coals[i];
    rock(p, x, y, z, r, col, { detail: 0, scale: [1.15, 0.72, 1.05], seed: 2.1 + i });
  }
  const emberDefs = lod
    ? [[[0.02, 1.59, 0.0], 0.2, [1.35, 0.45, 1.1], C.ember], [[-0.06, 1.62, 0.06], 0.12, [1.1, 0.6, 1.0], C.orange]]
    : [[[0.02, 1.59, 0.0], 0.21, [1.35, 0.45, 1.1], C.ember], [[-0.08, 1.62, 0.07], 0.13, [1.1, 0.6, 1.0], C.orange],
      [[0.14, 1.61, -0.08], 0.11, [1.1, 0.55, 1.0], C.ember], [[-0.02, 1.64, -0.06], 0.08, [1.0, 0.6, 1.0], C.orange]];
  for (let i = 0; i < emberDefs.length; i += 1) {
    const [[x, y, z], r, sc, col] = emberDefs[i];
    ember.ico({ r, detail: 0, at: [x, y, z], scale: sc, color: col });
  }

  // log stack beside the tripod (front-left, inside footprint)
  const logProfile = (r, len) => [[0, -len / 2], [r, -len / 2], [r, -len / 2 + 0.03], [r * 1.04, 0], [r, len / 2 - 0.03], [r, len / 2], [0, len / 2]];
  const logCol = ({ band, seg: s }) => (band <= 1 || band >= 5 ? C.woodEnd : (s % 2 ? C.timber : C.timberDark));
  const logs = lod
    ? [[-0.42, 0.12, 0.02, 0.52, 0.11, 4, C.timber], [-0.36, 0.12, -0.27, 0.5, 0.11, -6, C.timber], [-0.39, 0.31, -0.11, 0.48, 0.1, 2, C.timber]]
    : [[-0.42, 0.12, 0.04, 0.54, 0.11, 4, C.timber], [-0.36, 0.12, -0.25, 0.52, 0.11, -6, C.timber], [-0.5, 0.12, 0.28, 0.4, 0.09, 10, C.timberDark],
      [-0.39, 0.31, -0.1, 0.5, 0.1, 2, C.timber], [-0.44, 0.48, 0.02, 0.44, 0.085, -4, C.timberMid]];
  for (const [x, y, z, len, r, yaw, col] of logs) {
    const lp = new Part('log');
    lathe(lp, logProfile(r, len), lod ? 7 : 8, logCol, {});
    warp(lp, { rot: [0, yaw, 90], at: [x, y, z] });
    merge(p, lp);
  }
  if (!lod) {
    // cut branch stubs on the logs
    box(p, [0.05, 0.17, 0.06], [-0.32, 0.18, 0.06], C.timberDark, { rot: [0, 0, -24] });
    box(p, [0.05, 0.15, 0.06], [-0.28, 0.36, -0.2], C.timberDark, { rot: [0, 0, 20] });
  }

  // small tattered pennant pole tied to the back leg, top at ~2.4 m
  const polePts = [[-0.5, 0.35, 0.52], [-0.52, 1.4, 0.4], [-0.54, 2.38, 0.34]];
  tube(p, polePts, [0.036, 0.032, 0.026], C.timber, lod ? 4 : 5);
  // rope ties to tripod
  ring(p, 0.075, 0.026, 0.04, [-0.51, 0.86, 0.46], C.rope, { seg: lod ? 5 : 6, rot: [18, 0, 0] });
  ring(p, 0.06, 0.022, 0.032, [-0.52, 1.46, 0.4], C.rope, { seg: lod ? 5 : 6, rot: [10, 0, 0] });
  // tattered pennant flag (extruded closed tattered cloth)
  const pen = new Part('pennant');
  const pp = [[0, 0], [0.34, 0.04], [0.29, -0.09], [0.36, -0.2], [0.22, -0.17], [0.13, -0.3], [0.03, -0.2], [-0.03, -0.08]];
  pen.extrude({ poly: pp, depth: 0.05, bevel: lod ? 0 : 0.01, color: C.orange });
  if (!lod) box(pen, [0.2, 0.09, 0.065], [0.16, -0.13, 0], C.linen, { rot: [0, 0, -8] });
  warp(pen, { rot: [0, 12, 3], at: [-0.54, 2.32, 0.34] });
  merge(p, pen);
  box(p, [0.07, 0.08, 0.07], [-0.54, 2.38, 0.34], C.brassDark, { bevel: lod ? 0 : 0.015 });

  // moss and ground pebbles
  const moss = lod ? [[-0.6, 0.16, -0.42, 0.15], [0.5, 0.15, 0.46, 0.14], [0.62, 0.06, -0.42, 0.12]]
    : [[-0.6, 0.16, -0.42, 0.15], [0.5, 0.15, 0.46, 0.14], [0.62, 0.06, -0.42, 0.12], [-0.2, 0.07, 0.62, 0.11]];
  for (const [x, y, z, r] of moss) p.ico({ r, detail: 0, at: [x, y, z], scale: [1.2, 0.5, 1.05], color: C.moss });
  rock(p, 0.58, 0.09, 0.14, 0.15, C.stoneDark, { detail: lod ? 0 : 1, scale: [1.15, 0.62, 1.05], seed: 3.7 });
  rock(p, -0.06, 0.06, 0.58, 0.12, C.stone, { detail: 0, scale: [1.15, 0.55, 1.0], seed: 4.3 });

  return { part: p, extraParts: [ember], solid: true };
}

// ---------------------------------------------------------------------------
// asset table + build/package (WAVE_CONTEXT skeleton)
// ---------------------------------------------------------------------------
const META = (use, extra = {}) => ({
  wave: 3,
  lane: 'W3-N',
  theme: 'village',
  tags: ['upgrade', 'village'],
  aether_use: use,
  ...extra,
});

const ASSETS = [
  { name: 'upgrade_forge_bellows', place: 'floor', solid: true, parts: buildForgeBellows, meta: META('Village forge upgrade: twin-chamber bellows feeding a stone hearth with a glowing ember bed.', { emissive_slot: true }) },
  { name: 'upgrade_granary_sacks', place: 'floor', solid: true, parts: buildGranarySacks, meta: META('Village granary upgrade: stack of tied grain sacks on a timber pallet with brass grain tags and scoop.') },
  { name: 'upgrade_healer_herb_shelf', place: 'floor', solid: true, parts: buildHealerHerbShelf, meta: META('Village healer upgrade: timber A-frame herb drying shelf with bundles, labelled jars and mortar.') },
  { name: 'upgrade_tavern_garden', place: 'floor', solid: true, parts: buildTavernGarden, meta: META('Village tavern upgrade: raised vegetable planter with barrels, trellis, ale sign, bench and watering can.') },
  { name: 'upgrade_barracks_rack', place: 'floor', solid: true, parts: buildBarracksRack, meta: META('Village barracks upgrade: long weapon rack with spears, swords, axes, shields and a chevron mark.') },
  { name: 'upgrade_workshop_bench', place: 'floor', solid: true, parts: buildWorkshopBench, meta: META('Village workshop upgrade: heavy workbench with tool board, brass vise, anvil block and half-built crate.') },
  { name: 'upgrade_shrine_offerings', place: 'floor', solid: true, parts: buildShrineOfferings, meta: META('Village shrine upgrade: small bell-arch shrine on a stepped plinth crowded with offerings and garlands.') },
  { name: 'upgrade_watchtower_brazier', place: 'floor', solid: true, parts: buildWatchtowerBrazier, meta: META('Village watchtower upgrade: tripod brazier with an ember core, log stack and tattered pennant pole.', { emissive_slot: true }) },
];

function pack(rawFile, outDir, idOut, ratio = 1.0) {
  execFileSync(process.execPath, [
    path.join(PIPE, 'lod.mjs'), '--in', rawFile, '--out-dir', outDir, '--id', idOut, '--ratios', String(ratio),
  ], { stdio: 'inherit' });
}

function worldStats(file) {
  const { json } = readGlb(file);
  const nodes = json.nodes ?? [];
  const parent = new Array(nodes.length).fill(-1);
  nodes.forEach((n, i) => (n.children ?? []).forEach((c) => { parent[c] = i; }));
  const off = (i) => {
    const t = [0, 0, 0];
    for (let k = i; k >= 0; k = parent[k]) {
      const v = nodes[k].translation ?? [0, 0, 0];
      t[0] += v[0]; t[1] += v[1]; t[2] += v[2];
    }
    return t;
  };
  let tris = 0;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  nodes.forEach((n, i) => {
    if (n.mesh === undefined) return;
    const o = off(i);
    for (const prim of json.meshes[n.mesh].primitives ?? []) {
      tris += Math.round((json.accessors[prim.indices]?.count ?? 0) / 3);
      const acc = json.accessors[prim.attributes.POSITION];
      for (let c = 0; c < 3; c += 1) { min[c] = Math.min(min[c], acc.min[c] + o[c]); max[c] = Math.max(max[c], acc.max[c] + o[c]); }
    }
  });
  return { tris, min, max, size: [0, 1, 2].map((c) => max[c] - min[c]) };
}

function buildAsset(def) {
  fs.mkdirSync(RAW, { recursive: true });
  const outDir = path.join(OUT, def.name);
  fs.mkdirSync(outDir, { recursive: true });
  const raw0 = path.join(RAW, `${def.name}_raw0.glb`);
  const raw1 = path.join(RAW, `${def.name}_raw1.glb`);
  const built = [0, 1].map((lod) => {
    const res = def.parts(lod);
    const parts = [res.part, ...(res.extraParts ?? [])];
    return finish(parts);
  });
  writeProp(raw0, def.name, built[0]);
  writeProp(raw1, def.name, built[1]);
  pack(raw0, outDir, def.name);
  const tmp = path.join(RAW, '_lods');
  fs.mkdirSync(tmp, { recursive: true });
  pack(raw1, tmp, `${def.name}_auth1`);
  fs.copyFileSync(path.join(tmp, `${def.name}_auth1_lod0.glb`), path.join(outDir, `${def.name}_lod1.glb`));
  const s0 = worldStats(path.join(outDir, `${def.name}_lod0.glb`));
  const s1 = worldStats(path.join(outDir, `${def.name}_lod1.glb`));
  const sidecar = {
    id: def.name,
    size_m: s0.size.map((v) => Number(v.toFixed(2))),
    place: def.place,
    solid: def.solid,
    tris_lod0: s0.tris,
    tris_lod1: s1.tris,
    ...def.meta,
  };
  fs.writeFileSync(path.join(outDir, `${def.name}.json`), JSON.stringify(sidecar, null, 2) + '\n');
  console.log(`${def.name}: lod0=${s0.tris} lod1=${s1.tris} (${(s1.tris / s0.tris * 100).toFixed(1)}%) size=${s0.size.map((v) => v.toFixed(2)).join('x')} min_y=${s0.min[1].toFixed(3)}`);
}

const only = process.argv[2];
for (const def of ASSETS) {
  if (only && def.name !== only) continue;
  buildAsset(def);
}
