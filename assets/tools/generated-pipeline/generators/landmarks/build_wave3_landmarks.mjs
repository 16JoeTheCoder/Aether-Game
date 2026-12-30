// build_wave3_landmarks.mjs — Wave 3 Lane W3-M (landmarks, 8 scenic pieces).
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
const FOLDER = 'landmarks';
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
  moss: '#5D744A', mossDark: '#475C39', mossLight: '#78905F',
  orange: '#E8782E', cyan: '#6FD3FF', red: '#D94B3D',
  earth: '#6B5A48', earthDark: '#4A3E34', char: '#2E3136', dark: '#252A30',
  rope: '#9C8B68', hay: '#C9A758', woodEnd: '#B59668',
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

function finish(parts, { centerX = true, centerZ = true } = {}) {
  const b = bounds(parts);
  const dx = centerX ? -(b.min[0] + b.max[0]) / 2 : 0;
  const dz = centerZ ? -(b.min[2] + b.max[2]) / 2 : 0;
  const dy = -b.min[1];
  for (const part of parts) {
    if (dx || dy || dz) for (const t of part.tris) t.v = t.v.map((v) => [v[0] + dx, v[1] + dy, v[2] + dz]);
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

const leafPoly = [[-0.5, 0], [0.5, 0], [0.56, 0.42], [0.3, 0.8], [0, 1], [-0.3, 0.8], [-0.56, 0.42]];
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

// ---------------------------------------------------------------------------
// 1. landmark_aether_crash_pod — half-buried crash pod in a crater mound
// ---------------------------------------------------------------------------
function buildCrashPod(lod) {
  const p = new Part('aether_crash_pod');
  // crater mound
  rock(p, 0, 0.24, 0.05, 1.05, C.earth, { detail: lod ? 0 : 1, scale: [1.44, 0.44, 1.18], seed: 1.3 });
  const rim = lod ? [
    [-1.18, 0.28, -0.48, 0.46, 1.0, 0.72, 0.95, C.stone, 1.1],
    [-1.02, 0.25, 0.7, 0.44, 0.95, 0.7, 0.95, C.stoneDark, 1.4],
    [-0.12, 0.25, -1.12, 0.42, 1.12, 0.68, 0.9, C.stone, 1.7],
    [1.1, 0.28, -0.68, 0.45, 1.0, 0.74, 0.95, C.stoneDark, 1.9],
    [1.2, 0.26, 0.4, 0.42, 0.88, 0.7, 1.02, C.stone, 2.2],
    [0.46, 0.28, 1.02, 0.42, 1.04, 0.7, 0.95, C.earthDark, 2.5],
  ] : [
    [-1.18, 0.3, -0.5, 0.46, 1.0, 0.72, 0.95, C.stone, 1.1],
    [-1.02, 0.26, 0.72, 0.44, 0.95, 0.7, 0.95, C.stoneDark, 1.4],
    [-0.14, 0.26, -1.14, 0.43, 1.12, 0.68, 0.9, C.stone, 1.7],
    [1.1, 0.3, -0.72, 0.45, 1.0, 0.74, 0.95, C.stoneLight, 1.9],
    [1.22, 0.27, 0.4, 0.42, 0.88, 0.7, 1.02, C.stoneDark, 2.2],
    [0.46, 0.3, 1.04, 0.42, 1.04, 0.7, 0.95, C.stone, 2.5],
    [-0.74, 0.27, 0.92, 0.4, 0.95, 0.68, 1.0, C.earthDark, 2.8],
    [1.36, 0.2, -0.18, 0.3, 0.9, 0.72, 0.9, C.stoneLight, 3.1],
  ];
  for (const [x, y, z, r, sx, sy, sz, col, sd] of rim) {
    rock(p, x, y, z, r, col, { detail: 1, scale: [sx, sy, sz], seed: sd, rot: [0, sd * 30, 0] });
  }
  const pebbles = lod ? [[-1.4, 0.09, 0.2, 0.13], [0.1, 0.09, 1.32, 0.14], [1.35, 0.1, 0.85, 0.15]]
    : [[-1.4, 0.09, 0.2, 0.13], [0.1, 0.09, 1.32, 0.14], [1.35, 0.1, 0.85, 0.15], [-0.5, 0.08, -1.35, 0.12],
      [1.1, 0.08, -1.2, 0.11], [-1.28, 0.08, -0.9, 0.12], [0.6, 0.08, 1.3, 0.1]];
  for (const [x, y, z, r] of pebbles) rock(p, x, y, z, r, C.stoneDark, { detail: 0, scale: [1.2, 0.7, 1.1], seed: x + z + 3 });

  // pod hull built in local coordinates (Y = capsule axis), then tilted 50 deg nose-down
  const pod = new Part('pod');
  const prof = lod
    ? [[0, -1.25], [0.5, -1.02], [0.84, -0.5], [0.88, 0.0], [0.88, 0.27], [0.86, 0.4], [0.76, 0.86], [0.34, 1.22], [0, 1.27]]
    : [[0, -1.25], [0.4, -1.12], [0.68, -0.8], [0.84, -0.38], [0.88, 0.04], [0.88, 0.25], [0.86, 0.4], [0.8, 0.74], [0.6, 1.05], [0.3, 1.22], [0, 1.27]];
  const bandCol = lod
    ? ({ band }) => (band === 0 ? C.tealDark : band === 1 ? C.teal : band === 2 ? C.teal : band === 3 ? C.orange : band === 4 ? C.teal : band === 5 ? C.teal : band === 6 ? C.tealLight : C.teal)
    : ({ band }) => (band === 0 ? C.tealDark : band === 1 ? C.tealDark : band === 2 ? C.teal : band === 3 ? C.teal : band === 4 ? C.orange : band === 5 ? C.teal : band === 6 ? C.tealLight : band === 7 ? C.teal : band === 8 ? C.teal : C.tealLight);
  lathe(pod, prof, lod ? 8 : 12, bandCol, { phase: 15 });

  // brass hull bands
  ring(pod, 0.905, 0.045, 0.06, [0, -0.18, 0], C.brass, { seg: lod ? 8 : 12 });
  if (!lod) ring(pod, 0.83, 0.04, 0.055, [0, 0.68, 0], C.brass, { seg: 12 });

  // cracked dark viewport with brass rim on the -Z face (proud of the hull)
  pod.ico({ r: 0.43, detail: lod ? 0 : 1, at: [0, 0.66, -0.76], scale: [1.05, 0.95, 0.38], color: C.dark });
  const rimSeg = lod ? 8 : 12;
  pod.ring({ R: 0.47, section: ringR(0.048, 0.042), seg: rimSeg, rot: [90, 0, 0], at: [0, 0.66, -0.83], color: C.brass });
  if (!lod) {
    // cracked viewport glass: single zigzag crack line
    box(pod, [0.032, 0.16, 0.03], [-0.09, 0.76, -0.955], C.linen, { rot: [0, 0, 52] });
    box(pod, [0.03, 0.14, 0.03], [0.01, 0.65, -0.955], C.linen, { rot: [0, 0, -44] });
    box(pod, [0.026, 0.11, 0.03], [0.09, 0.57, -0.955], C.linen, { rot: [0, 0, 48] });
  }

  // patched hull plates: brass patch on +X side, timber patch on -X side + rivets
  const plateAt = (aDeg, y, R) => [Math.sin(rad(aDeg)) * R, y, Math.cos(rad(aDeg)) * R];
  const patchDefs = lod
    ? [[62, -0.08, 0.46, 0.36, C.brass], [-62, -0.05, 0.42, 0.44, C.timber]]
    : [[62, -0.08, 0.46, 0.36, C.brass], [-62, -0.05, 0.42, 0.44, C.timber], [150, 0.3, 0.3, 0.26, C.stoneLight]];
  for (const [a, y, w, h, col] of patchDefs) {
    const pos = plateAt(a, y, 0.93);
    box(pod, [w, h, 0.055], pos, col, { bevel: lod ? 0 : 0.012, rot: [0, a, 0] });
    if (!lod) {
      for (const da of [-10, 10]) {
        for (const dy of [-0.13, 0.13]) {
          const rp = plateAt(a + da, y + dy, 0.965);
          box(pod, [0.06, 0.06, 0.05], rp, C.stoneDark, { rot: [0, a + da, 0] });
        }
      }
    }
  }
  if (!lod) {
    // hull seam lines
    box(pod, [0.05, 0.7, 0.03], plateAt(-132, 0.9, 0.65), C.tealDark, { rot: [0, -132, 0] });
  }

  // snapped landing strut on +X side reaching to the mound
  tube(pod, [[0.72, -0.32, 0.14], [1.06, -0.68, 0.2], [1.2, -1.24, 0.32]], [0.1, 0.085, 0.06], C.tealDark, lod ? 4 : 6);
  box(pod, [0.2, 0.16, 0.2], [0.74, -0.34, 0.15], C.brass, { bevel: lod ? 0 : 0.02, rot: [0, 0, -35] });
  box(pod, [0.3, 0.09, 0.26], [1.22, -1.29, 0.33], C.stoneDark, { bevel: lod ? 0 : 0.015, rot: [0, 15, 12] });

  // trailing closed cable stubs from the tail
  tube(pod, [[-0.32, 0.86, 0.58], [-0.58, 0.5, 1.0], [-0.55, 0.02, 1.18], [-0.3, -0.2, 1.12]], [0.075, 0.07, 0.06, 0.045], C.tealDark, lod ? 4 : 5);
  tube(pod, [[0.28, 0.78, 0.66], [0.56, 0.38, 1.1], [0.46, -0.08, 1.24]], [0.07, 0.06, 0.045], C.dark, lod ? 4 : 5);
  if (!lod) {
    ring(pod, 0.12, 0.04, 0.06, [-0.32, 0.84, 0.6], C.brass, { seg: 8 });
  }

  // moss creeping up the hull
  const mossDefs = lod
    ? [[0.48, 0.38, -0.56, 0.2], [-0.56, 0.1, 0.46, 0.17]]
    : [[0.48, 0.38, -0.56, 0.22], [-0.56, 0.1, 0.46, 0.18], [0.16, 1.02, 0.36, 0.21], [-0.32, 0.8, -0.66, 0.16], [0.62, -0.34, 0.5, 0.18], [-0.5, 0.86, 0.42, 0.17]];
  for (const [x, y, z, r] of mossDefs) pod.ico({ r, detail: 0, at: [x, y, z], scale: [1.25, 0.6, 1.05], color: C.mossLight });

  warp(pod, { rot: [50, 0, 0], at: [0.08, 1.1, -0.08] });
  merge(p, pod);

  // ground moss and debris panels
  const groundMoss = lod
    ? [[-1.15, 0.2, 0.45, 0.28], [0.75, 0.18, 1.0, 0.26]]
    : [[-1.15, 0.2, 0.45, 0.28], [0.75, 0.18, 1.0, 0.26], [-0.5, 0.18, -1.05, 0.24], [1.15, 0.17, -0.35, 0.22]];
  for (const [x, y, z, r] of groundMoss) p.ico({ r, detail: 0, at: [x, y, z], scale: [1.3, 0.5, 1.1], color: C.mossDark });

  box(p, [0.38, 0.06, 0.28], [-0.92, 0.12, -0.95], C.brass, { bevel: lod ? 0 : 0.012, rot: [8, 25, 12] });
  box(p, [0.3, 0.07, 0.24], [0.62, 0.09, 1.18], C.teal, { bevel: lod ? 0 : 0.012, rot: [-6, -20, 8] });
  if (!lod) box(p, [0.2, 0.05, 0.16], [1.28, 0.07, 0.55], C.timber, { rot: [0, 40, 5] });

  return { part: p, solid: true };
}

// ---------------------------------------------------------------------------
// 2. landmark_hero_statue — original generic hero on a stepped plinth
// ---------------------------------------------------------------------------
function buildHeroStatue(lod) {
  const p = new Part('hero_statue');
  // stepped plinth
  box(p, [2.06, 0.42, 1.98], [0, 0.21, 0.02], C.stone, { bevel: 0.05 });
  box(p, [1.62, 0.36, 1.58], [0, 0.60, 0.02], C.stoneDark, { bevel: 0.05 });
  box(p, [1.2, 0.74, 1.18], [0, 1.15, 0.02], C.stone, { bevel: 0.05 });

  // brass inlay lines on the plinth
  box(p, [0.86, 0.055, 0.04], [0, 1.4, -0.56], C.brass);
  box(p, [0.06, 0.62, 0.04], [-0.44, 1.13, -0.56], C.brass);
  box(p, [0.06, 0.62, 0.04], [0.44, 1.13, -0.56], C.brass);
  if (!lod) {
    box(p, [1.3, 0.05, 0.04], [0, 0.58, -0.76], C.brass);
    box(p, [1.68, 0.05, 0.04], [0, 0.36, -0.965], C.brass);
    for (const x of [-0.82, 0.82]) box(p, [0.06, 0.24, 0.05], [x, 0.21, -0.96], C.brass);
  }

  // star pictogram plaque on the pedestal front (-Z)
  box(p, [0.74, 0.56, 0.06], [0, 1.16, -0.58], C.brass, { bevel: 0.015 });
  box(p, [0.62, 0.44, 0.05], [0, 1.16, -0.615], C.stoneLight, { bevel: 0.01 });
  p.extrude({ poly: starPts(5, 0.17, 0.075), depth: 0.045, bevel: 0.008, at: [0, 1.17, -0.655], color: C.brass });
  if (!lod) {
    box(p, [0.12, 0.035, 0.03], [0, 0.93, -0.645], C.brass);
    box(p, [0.045, 0.045, 0.03], [-0.08, 0.145, -0.66], C.stoneDark);
    box(p, [0.045, 0.045, 0.03], [0.08, 0.145, -0.66], C.stoneDark);
  }

  // legs and boots (front = -Z; right foot slightly forward)
  box(p, [0.35, 0.24, 0.52], [-0.24, 1.63, -0.06], C.stoneDark, { bevel: 0.04, rot: [0, 4, 0] });
  box(p, [0.35, 0.24, 0.52], [0.25, 1.63, -0.12], C.stoneDark, { bevel: 0.04, rot: [0, -5, 0] });
  tube(p, [[-0.21, 2.44, 0.02], [-0.27, 2.03, -0.04], [-0.25, 1.74, -0.03]], [0.17, 0.155, 0.14], C.stone, lod ? 5 : 7);
  tube(p, [[0.21, 2.44, 0.02], [0.27, 2.03, -0.07], [0.26, 1.74, -0.08]], [0.17, 0.155, 0.14], C.stone, lod ? 5 : 7);
  box(p, [0.29, 0.42, 0.13], [-0.27, 1.97, -0.16], C.stoneLight, { bevel: lod ? 0 : 0.03 });
  box(p, [0.29, 0.42, 0.13], [0.27, 1.97, -0.19], C.stoneLight, { bevel: lod ? 0 : 0.03 });
  if (!lod) {
    p.ico({ r: 0.11, detail: 0, at: [-0.27, 2.07, -0.2], color: C.stoneLight });
    p.ico({ r: 0.11, detail: 0, at: [0.27, 2.07, -0.23], color: C.stoneLight });
  }

  // belt / hips
  box(p, [0.68, 0.25, 0.44], [0, 2.44, 0.02], C.stoneDark, { bevel: 0.04 });
  box(p, [0.22, 0.17, 0.07], [0, 2.45, -0.215], C.brass, { bevel: 0.012 });
  if (!lod) box(p, [0.15, 0.2, 0.12], [0.37, 2.38, -0.05], C.timber, { bevel: 0.02 });

  // torso + chest plate + emblem
  box(p, [0.8, 0.62, 0.48], [0, 2.88, 0.02], C.stone, { bevel: 0.06 });
  box(p, [0.74, 0.36, 0.52], [0, 3.08, 0.0], C.stoneLight, { bevel: 0.05 });
  if (!lod) {
    box(p, [0.46, 0.13, 0.1], [0, 2.72, -0.22], C.stoneDark, { bevel: 0.02 });
    box(p, [0.44, 0.12, 0.1], [0, 2.57, -0.22], C.stoneDark, { bevel: 0.02 });
  }
  p.extrude({ poly: starPts(5, 0.16, 0.07), depth: 0.04, bevel: 0.008, at: [0, 3.04, -0.275], color: C.brass });
  // accent: storm-cyan core gem of the chest star
  p.extrude({ poly: [[0, 0.075], [0.055, 0], [0, -0.075], [-0.055, 0]], depth: 0.045, bevel: 0, at: [0, 3.04, -0.292], color: C.cyan });

  // pauldrons: left intact, right chipped
  p.ico({ r: 0.24, detail: lod ? 0 : 1, at: [-0.52, 3.12, 0.0], scale: [1.0, 0.78, 1.0], color: C.stoneLight });
  const chipped = (d) => 0.24 * ((d[0] > 0.15 && d[1] > 0.25) ? 0.68 : 1 + 0.05 * Math.sin(d[0] * 5 + d[2] * 4));
  p.ico({ r: 1, detail: lod ? 0 : 1, radius: chipped, at: [0.52, 3.12, 0.0], scale: [1.0, 0.78, 1.0], color: C.stoneLight });
  if (!lod) {
    box(p, [0.3, 0.055, 0.32], [-0.52, 3.26, 0.0], C.brass, { rot: [0, 0, 6] });
    box(p, [0.28, 0.055, 0.3], [0.52, 3.26, 0.0], C.brass, { rot: [0, 0, -8] });
  }

  // right arm raised in a fist; left arm hand-on-hip
  tube(p, [[0.56, 3.08, 0.0], [0.78, 3.34, -0.02], [0.86, 3.72, -0.08]], [0.16, 0.14, 0.12], C.stone, lod ? 5 : 7);
  p.ico({ r: 0.15, detail: lod ? 0 : 1, at: [0.88, 3.86, -0.1], scale: [1, 0.95, 1], color: C.stoneLight });
  if (!lod) box(p, [0.27, 0.28, 0.27], [0.78, 3.5, -0.04], C.stoneDark, { bevel: 0.03, rot: [0, 0, 28] });
  tube(p, [[-0.56, 3.08, 0.0], [-0.83, 2.78, -0.03], [-0.47, 2.55, -0.24]], [0.16, 0.14, 0.12], C.stone, lod ? 5 : 7);
  p.ico({ r: 0.14, detail: lod ? 0 : 1, at: [-0.43, 2.53, -0.25], scale: [1, 0.95, 1], color: C.stoneLight });
  if (!lod) {
    p.ico({ r: 0.1, detail: 0, at: [-0.82, 2.79, -0.05], color: C.stoneLight });
    box(p, [0.26, 0.27, 0.26], [-0.72, 2.78, -0.1], C.stoneDark, { bevel: 0.03, rot: [0, 0, -35] });
  }

  // chunky cape on the back (+Z) with wavy ragged hem
  const capePoly = [
    [-0.52, 3.22], [-0.4, 3.3], [0.0, 3.24], [0.4, 3.3], [0.52, 3.22],
    [0.63, 2.78], [0.72, 2.28], [0.78, 1.86], [0.63, 1.76], [0.49, 1.88],
    [0.34, 1.72], [0.18, 1.86], [0.02, 1.7], [-0.14, 1.86], [-0.3, 1.73],
    [-0.46, 1.88], [-0.63, 1.77], [-0.78, 1.86], [-0.72, 2.28], [-0.63, 2.78],
  ];
  const cape = new Part('cape');
  cape.extrude({ poly: capePoly, depth: 0.17, bevel: 0.028, color: C.stoneDark });
  warp(cape, { rot: [-4, 0, 0], at: [0, 0, 0.37] });
  merge(p, cape);
  if (lod) {
    tube(p, [[-0.28, 3.12, 0.46], [-0.4, 2.45, 0.47], [-0.48, 1.95, 0.45]], 0.055, C.stoneLight, 5);
    tube(p, [[0.28, 3.12, 0.46], [0.4, 2.45, 0.47], [0.48, 1.95, 0.45]], 0.055, C.stoneLight, 5);
  } else {
    tube(p, [[-0.28, 3.12, 0.46], [-0.41, 2.45, 0.47], [-0.49, 1.96, 0.45]], 0.055, C.stoneLight, 5);
    tube(p, [[0.28, 3.12, 0.46], [0.41, 2.45, 0.47], [0.49, 1.96, 0.45]], 0.055, C.stoneLight, 5);
    tube(p, [[0.0, 3.2, 0.45], [0.02, 2.5, 0.46], [0.0, 1.95, 0.44]], 0.045, C.stone, 5);
  }
  // cape shoulder clasps
  p.ico({ r: 0.075, detail: 0, at: [-0.44, 3.23, 0.12], color: C.brass });
  p.ico({ r: 0.075, detail: 0, at: [0.44, 3.23, 0.12], color: C.brass });

  // neck + original visored helm
  box(p, [0.27, 0.2, 0.27], [0, 3.42, 0.0], C.stoneDark, { bevel: lod ? 0 : 0.04 });
  p.ico({ r: 0.27, detail: lod ? 0 : 1, at: [0, 3.72, 0.0], scale: [0.95, 1.0, 0.98], color: C.stoneLight });
  box(p, [0.36, 0.3, 0.24], [0, 3.7, -0.14], C.stone, { bevel: lod ? 0 : 0.045 });
  box(p, [0.27, 0.06, 0.07], [0, 3.74, -0.265], C.dark);
  box(p, [0.37, 0.065, 0.09], [0, 3.84, -0.23], C.brass, { bevel: lod ? 0 : 0.012 });
  if (!lod) {
    box(p, [0.08, 0.2, 0.2], [-0.19, 3.65, -0.09], C.stoneDark, { bevel: 0.02 });
    box(p, [0.08, 0.2, 0.2], [0.19, 3.65, -0.09], C.stoneDark, { bevel: 0.02 });
  }
  // cyan accent gem slit + brow jewel
  box(p, [0.055, 0.03, 0.03], [0, 3.74, -0.3], C.cyan);

  // swept crest: teal fin + brass leading edge
  const crestPoly = [
    [-0.2, 3.86], [-0.25, 4.06], [-0.09, 4.26], [0.1, 4.3], [0.27, 4.08],
    [0.32, 3.78], [0.13, 3.9], [0.0, 3.93],
  ];
  const crest = new Part('crest');
  crest.extrude({ poly: crestPoly, depth: 0.11, bevel: 0.02, color: C.teal });
  warp(crest, { rot: [0, 90, 0], at: [0, 0, 0] });
  merge(p, crest);
  tube(p, [[0, 4.06, -0.2], [0, 4.22, -0.07], [0, 4.25, 0.09], [0, 4.06, 0.24]], [0.045, 0.055, 0.055, 0.045], C.brass, lod ? 4 : 5);
  if (!lod) {
    // side ridge chevrons on the fin
    for (const x of [-0.065, 0.065]) {
      tube(p, [[x, 3.92, -0.1], [x, 4.12, -0.02], [x, 4.13, 0.1]], 0.028, C.brassLight, 4);
    }
  }

  // chipped shoulder chip + rubble + moss
  const chips = lod
    ? [[0.86, 0.07, -0.4, 0.16, C.stoneLight], [-0.9, 0.07, 0.55, 0.15, C.stoneDark]]
    : [[0.86, 0.075, -0.4, 0.16, C.stoneLight], [-0.9, 0.07, 0.55, 0.15, C.stoneDark],
      [0.62, 0.06, 0.7, 0.12, C.stone], [0.78, 0.68, -0.62, 0.12, C.stoneLight]];
  for (const [x, y, z, r, col] of chips) rock(p, x, y, z, r, col, { detail: 0, scale: [1.2, 0.75, 1.0], seed: x * 2 + z });

  const mossDefs = lod
    ? [[-0.86, 0.1, -0.55, 0.28], [0.82, 0.09, 0.62, 0.26], [-0.42, 0.46, 0.42, 0.2], [0.4, 0.09, -0.86, 0.2]]
    : [[-0.86, 0.1, -0.55, 0.28], [0.82, 0.09, 0.62, 0.26], [-0.42, 0.46, 0.42, 0.2], [0.4, 0.09, -0.86, 0.2],
      [0.78, 0.47, -0.24, 0.16], [-0.68, 0.84, 0.3, 0.17], [0.1, 0.09, 0.92, 0.2], [-0.25, 1.52, 0.56, 0.14]];
  for (const [x, y, z, r] of mossDefs) p.ico({ r, detail: 0, at: [x, y, z], scale: [1.25, 0.55, 1.05], color: C.moss });
  // weathered crack line on the pedestal
  box(p, [0.035, 0.34, 0.04], [0.55, 1.05, -0.56], C.stoneDark, { rot: [0, 0, 14] });

  return { part: p, solid: true };
}

// ---------------------------------------------------------------------------
// 3. landmark_broken_gate — stone gateway, one pier collapsed, gate askew
// ---------------------------------------------------------------------------
function buildBrokenGate(lod) {
  const p = new Part('broken_gate');
  const cap = (x, y, z, sx, sy, sz, col, rot = [0, 0, 0], bv = 0.04) => box(p, [sx, sy, sz], [x, y, z], col, { bevel: bv, rot });

  // intact left pier (x = -1.75)
  cap(-1.75, 0.15, 0, 1.36, 0.3, 1.36, C.stoneDark);
  cap(-1.75, 0.51, 0, 1.16, 0.42, 1.16, C.stone);
  cap(-1.77, 0.92, 0.02, 1.06, 0.4, 1.08, C.stoneLight);
  cap(-1.73, 1.32, -0.01, 1.03, 0.4, 1.03, C.stone);
  cap(-1.76, 1.72, 0.02, 1.0, 0.4, 1.0, C.stoneDark);
  if (!lod) cap(-1.74, 2.1, 0, 1.0, 0.36, 1.0, C.stone);
  cap(-1.75, 2.4, 0, 1.3, 0.24, 1.3, C.stoneLight);
  cap(-1.75, 2.66, 0, 1.14, 0.24, 1.14, C.stone);
  // teal-gray metal reinforcement bracket on the pier outer face
  box(p, [0.07, 0.62, 0.7], [-2.36, 1.35, 0], C.tealDark, { bevel: lod ? 0 : 0.02 });
  box(p, [0.055, 0.5, 0.52], [1.06, 1.05, -0.58], C.tealDark, { bevel: lod ? 0 : 0.02 });
  // brass bands / studs
  box(p, [1.06, 0.07, 1.06], [-1.75, 1.52, 0], C.brass, { bevel: lod ? 0 : 0.012 });
  if (!lod) {
    box(p, [1.03, 0.06, 1.03], [-1.75, 2.28, 0], C.brass);
    for (const z of [-0.56, 0.56]) for (const y of [0.6, 1.1]) box(p, [0.07, 0.07, 0.05], [-1.75 + 0.3, y, z], C.brassLight);
  }

  // arch: voussoirs on a circle centered (-0.4, 2.55), breaking off to the right
  const cx = -0.4; const cy = 2.55; const Rm = 1.3;
  const archAngles = lod ? [160, 140, 120, 101, 84, 70] : [163, 150, 137, 124, 111, 98, 85, 71];
  for (const th of archAngles) {
    const x = cx + Rm * Math.cos(rad(th));
    const y = cy + Rm * Math.sin(rad(th));
    const sz = lod ? 0.4 : 0.3;
    const col = Math.round(th / 10) % 2 ? C.stone : C.stoneLight;
    box(p, [sz, lod ? 0.44 : 0.42, 1.06], [x, y, 0.02], col, { bevel: lod ? 0.02 : 0.045, rot: [0, 0, th - 90] });
  }
  // broken arch keystone: proud hanging fragment near the break
  const keyJag = new Part('keystone');
  keyJag.extrude({
    poly: [[-0.24, 0.2], [0.24, 0.24], [0.3, -0.06], [0.16, -0.38], [0.02, -0.22], [-0.12, -0.4], [-0.26, -0.05]],
    depth: 1.02, bevel: lod ? 0 : 0.03, color: C.stoneLight,
  });
  warp(keyJag, { rot: [0, 0, -18], at: [0.04, 3.72, 0.02] });
  merge(p, keyJag);
  if (!lod) {
    // arch soffit trim brass strip along the intact spring
    tube(p, [[-1.75, 2.82, -0.56], [-1.42, 3.22, -0.56], [-1.02, 3.62, -0.56], [-0.62, 3.92, -0.56]], 0.05, C.brass, 4);
  }

  // collapsed right pier (x = +1.55)
  cap(1.55, 0.16, 0, 1.36, 0.32, 1.36, C.stoneDark);
  cap(1.56, 0.53, 0.01, 1.16, 0.42, 1.16, C.stone);
  cap(1.52, 0.94, -0.02, 1.08, 0.4, 1.06, C.stoneLight);
  if (!lod) {
    cap(1.8, 1.3, 0.03, 0.56, 0.34, 0.94, C.stone, [0, 0, -4]);
    cap(1.2, 1.26, -0.02, 0.5, 0.32, 0.9, C.stoneDark, [0, 0, 10]);
    // jagged broken top chunk
    const jag = new Part('jag');
    jag.extrude({
      poly: [[-0.42, 0], [0.42, 0], [0.44, 0.26], [0.28, 0.48], [0.1, 0.24], [-0.08, 0.42], [-0.26, 0.2], [-0.42, 0.34]],
      depth: 0.9, bevel: 0.03, color: C.stone,
    });
    warp(jag, { at: [1.55, 1.12, 0.02] });
    merge(p, jag);
  } else {
    cap(1.55, 1.28, 0, 0.92, 0.3, 0.92, C.stone, [0, 0, 5]);
  }

  // fallen masonry blocks at the base (kept clear of the centre passage)
  const fallen = lod
    ? [
      [1.78, 0.3, -0.44, 0.62, 0.44, 0.5, C.stone, [6, 24, 12]],
      [2.12, 0.24, 0.18, 0.5, 0.34, 0.52, C.stoneDark, [-4, -18, -8]],
      [-1.92, 0.24, -0.46, 0.42, 0.3, 0.36, C.stoneLight, [0, 15, 6]],
    ]
    : [
      [1.78, 0.3, -0.46, 0.62, 0.44, 0.48, C.stone, [6, 24, 12]],
      [2.1, 0.24, 0.2, 0.5, 0.34, 0.5, C.stoneDark, [-4, -18, -8]],
      [1.28, 0.19, -0.56, 0.38, 0.26, 0.34, C.stoneLight, [8, -25, 5]],
      [2.0, 0.2, -0.6, 0.34, 0.28, 0.3, C.stone, [4, 30, -10]],
      [-1.9, 0.24, -0.46, 0.44, 0.3, 0.38, C.stoneLight, [0, 15, 6]],
      [-2.12, 0.18, 0.3, 0.34, 0.24, 0.32, C.stoneDark, [0, 22, 4]],
    ];
  for (const [x, y, z, sx, sy, sz, col, rot] of fallen) box(p, [sx, sy, sz], [x, y, z], col, { bevel: 0.035, rot });
  for (const [x, y, z, r, col] of [[0.95, 0.1, 0.56, 0.18, C.stoneDark], [1.9, 0.1, 0.64, 0.2, C.stone], [-1.35, 0.09, 0.58, 0.16, C.stoneDark], [2.28, 0.09, -0.1, 0.15, C.stoneLight]]) {
    rock(p, x, y, z, r, col, { detail: lod ? 0 : 0, scale: [1.2, 0.75, 1.05], seed: x * 3 + z });
  }

  // heavy gate leaf hanging askew from one hinge on the intact pier, swung open against its front
  const hinge = new Part('gate_leaf');
  const pw = 1.34; const ph = 2.16;
  if (lod) {
    box(hinge, [pw, ph, 0.13], [-pw / 2, -ph / 2, 0], C.timber, { bevel: 0.02 });
  } else {
    for (let i = 0; i < 4; i += 1) {
      const w = pw / 4 - 0.02;
      const x = -w / 2 - i * (pw / 4);
      const h = ph - (i === 1 ? 0.12 : i === 2 ? 0.06 : 0);
      box(hinge, [w, h, 0.11], [x, -ph / 2 - (ph - h) / 2, (i % 2 ? 0.008 : -0.008)], i % 2 ? C.timberMid : C.timber, { bevel: 0.02 });
    }
  }
  // brass frame bands
  box(hinge, [pw + 0.04, 0.13, 0.16], [-pw / 2, -0.14, 0], C.brass, { bevel: lod ? 0 : 0.015 });
  box(hinge, [pw + 0.04, 0.13, 0.16], [-pw / 2, -ph + 0.16, 0], C.brass, { bevel: lod ? 0 : 0.015 });
  if (!lod) {
    box(hinge, [0.13, ph - 0.34, 0.16], [-0.08, -ph / 2, 0], C.brass, { bevel: 0.015 });
    box(hinge, [0.12, 2.25, 0.15], [-pw / 2, -ph / 2, 0], C.brass, { bevel: 0.015, rot: [0, 0, 28] });
    for (const [x, y] of [[-0.34, -0.5], [-0.55, -0.95], [-0.95, -1.45], [-1.06, -0.72], [-0.4, -1.7]]) {
      box(hinge, [0.09, 0.09, 0.17], [x, y, 0], C.brassDark);
    }
    box(hinge, [0.06, 0.24, 0.145], [-0.78, -1.12, 0], C.timberDark, { rot: [0, 0, -12] });
  }
  // hinge knuckles
  for (const y of [-0.38, -1.72]) {
    hinge.ico({ r: 0.085, detail: 0, at: [0.04, y, 0], scale: [1.1, 1, 1.05], color: C.tealDark });
  }
  warp(hinge, { rot: [0, -9, 0], pivot: [0, 0, 0] });
  warp(hinge, { rot: [0, 0, -10], pivot: [0, 0, 0] });
  warp(hinge, { at: [-1.2, 2.42, -0.58] });
  merge(p, hinge);
  // hinge post on the pier front
  tube(p, [[-1.19, 0.55, -0.55], [-1.2, 2.46, -0.57]], [0.075, 0.07], C.tealDark, lod ? 4 : 6);
  if (!lod) ring(p, 0.1, 0.035, 0.06, [-1.2, 1.2, -0.56], C.brass, { seg: 8 });

  // torn banner remnant hanging on the collapsed pier front, accent web-red ragged cloth with linen stripe
  const ban = new Part('banner');
  const bp = [[0, 0], [0.52, 0.02], [0.5, -0.34], [0.56, -0.62], [0.42, -0.54], [0.34, -0.88], [0.22, -0.64], [0.08, -0.8], [0, -0.46]];
  ban.extrude({ poly: bp, depth: 0.07, bevel: lod ? 0 : 0.015, color: C.red });
  if (!lod) {
    box(ban, [0.48, 0.12, 0.085], [0.26, -0.26, 0], C.linen);
    box(ban, [0.46, 0.08, 0.085], [0.25, -0.64, 0], C.linenDark);
  }
  warp(ban, { rot: [0, 6, 3], at: [1.16, 1.72, -0.55] });
  merge(p, ban);
  tube(p, [[1.08, 1.74, -0.55], [1.78, 1.74, -0.55]], 0.045, C.brass, lod ? 4 : 6);

  // vines and leaves + moss
  const vines = lod
    ? [
      [[-2.32, 0.4, -0.56], [-2.2, 1.2, -0.58], [-2.32, 2.0, -0.58], [-2.05, 2.72, -0.56]],
      [[-1.7, 2.92, -0.53], [-1.2, 3.58, -0.54], [-0.42, 4.0, -0.54], [0.3, 3.8, -0.53]],
      [[1.28, 0.3, 0.54], [1.44, 1.1, 0.56], [1.5, 1.74, 0.48]],
    ]
    : [
      [[-2.32, 0.4, -0.56], [-2.2, 1.2, -0.58], [-2.32, 2.0, -0.58], [-2.05, 2.72, -0.56], [-1.62, 2.95, -0.55]],
      [[-1.7, 2.92, -0.53], [-1.5, 3.45, -0.54], [-1.02, 3.86, -0.54], [-0.4, 4.0, -0.54], [0.05, 3.9, -0.54]],
      [[1.28, 0.3, 0.54], [1.44, 1.1, 0.56], [1.5, 1.74, 0.48], [1.3, 1.42, 0.56]],
      [[1.6, 0.5, -0.52], [1.42, 1.2, -0.58], [1.62, 1.86, -0.52]],
    ];
  for (const pts of vines) tube(p, pts, 0.045, C.mossDark, lod ? 4 : 5);
  const leaves = lod
    ? [[-2.2, 1.7, -0.57, 40], [-1.5, 3.4, -0.56, -30], [-0.72, 3.98, -0.56, 55], [0.05, 3.9, -0.55, 70],
      [1.45, 1.4, 0.63, 30], [1.48, 0.9, -0.58, -45]]
    : [[-2.2, 1.7, -0.57, 40], [-2.2, 2.35, -0.58, 20], [-1.5, 3.4, -0.55, -30], [-1.25, 3.7, -0.55, 15],
      [-0.72, 3.98, -0.55, 55], [-0.2, 4.0, -0.55, -35], [0.05, 3.9, -0.55, 70], [-0.45, 3.96, -0.55, 10],
      [1.45, 1.4, 0.63, 30], [1.48, 0.9, -0.58, -45], [1.55, 1.62, 0.55, 80], [-1.74, 2.84, -0.54, -20]];
  for (const [x, y, z, yaw] of leaves) leaf(p, { at: [x, y, z], yaw, tilt: -50, len: 0.3, wid: 0.14, color: y % 2 ? C.moss : C.mossLight, depth: 0.04 });

  const mossDefs = lod
    ? [[-2.25, 0.16, 0.45, 0.3], [-1.45, 2.76, -0.32, 0.24], [1.4, 0.14, -0.46, 0.28], [-0.2, 4.0, 0, 0.22], [2.15, 0.12, 0.42, 0.24], [1.38, 1.56, 0.02, 0.17]]
    : [[-2.25, 0.16, 0.45, 0.3], [-1.45, 2.76, -0.32, 0.24], [1.4, 0.14, -0.46, 0.28], [-0.2, 4.0, 0, 0.22],
      [2.15, 0.12, 0.42, 0.24], [-2.3, 0.14, -0.34, 0.22], [1.38, 1.56, 0.02, 0.17], [-0.75, 3.86, 0.24, 0.2], [0.9, 0.14, 0.66, 0.2]];
  for (const [x, y, z, r] of mossDefs) p.ico({ r, detail: 0, at: [x, y, z], scale: [1.3, 0.55, 1.1], color: C.moss });

  if (!lod) {
    // broken brass/teal ornament keystone studs on the intact arch
    for (const th of [163, 137, 111]) {
      const x = cx + (Rm + 0.25) * Math.cos(rad(th));
      const y = cy + (Rm + 0.25) * Math.sin(rad(th));
      box(p, [0.1, 0.1, 0.1], [x, y, -0.5], C.brass, { rot: [0, 0, th] });
    }
  }

  return { part: p, solid: true };
}

// ---------------------------------------------------------------------------
// 4. landmark_offering_bowl — carved stone bowl with offerings
// ---------------------------------------------------------------------------
function buildOfferingBowl(lod) {
  const p = new Part('offering_bowl');
  const seg = lod ? 9 : 14;
  // pedestal
  const pedProf = lod
    ? [[0, 0], [0.47, 0], [0.47, 0.11], [0.35, 0.19], [0.21, 0.3], [0.19, 0.52], [0.28, 0.64], [0, 0.68]]
    : [[0, 0], [0.49, 0], [0.49, 0.12], [0.42, 0.18], [0.29, 0.26], [0.22, 0.37], [0.19, 0.52], [0.25, 0.63], [0.36, 0.7], [0, 0.73]];
  lathe(p, pedProf, seg, ({ band }) => (band <= 1 ? C.stoneDark : band >= (lod ? 5 : 7) ? C.stoneLight : C.stone), { phase: 8 });
  // bowl (thick-walled, hollow top)
  const bowlProf = lod
    ? [[0, 0.64], [0.34, 0.64], [0.55, 0.74], [0.67, 0.9], [0.69, 1.02], [0.59, 1.02], [0.5, 0.86], [0.3, 0.78], [0, 0.76]]
    : [[0, 0.64], [0.34, 0.64], [0.54, 0.73], [0.66, 0.86], [0.71, 1.0], [0.69, 1.06], [0.61, 1.06], [0.55, 0.94], [0.46, 0.85], [0.3, 0.77], [0, 0.75]];
  lathe(p, bowlProf, seg, ({ band }) => (band <= 1 ? C.stone : band >= (lod ? 4 : 6) ? C.stoneLight : C.stone), { phase: 8 });

  // brass rim bands + rune marks around the stem
  ring(p, lod ? 0.685 : 0.685, 0.036, 0.055, [0, 1.04, 0], C.brass, { seg: lod ? 10 : 14 });
  ring(p, lod ? 0.42 : 0.43, 0.036, 0.05, [0, 0.77, 0], C.brass, { seg: lod ? 10 : 14 });
  if (!lod) {
    ring(p, 0.215, 0.03, 0.045, [0, 0.45, 0], C.brassLight, { seg: 12 });
    // rune marks around the pedestal (diamonds + bars)
    for (let i = 0; i < 6; i += 1) {
      const a = (i * 60 + 30);
      const yy = i % 2 ? 0.37 : 0.52;
      const rr = i % 2 ? 0.232 : 0.212;
      const pos = [Math.sin(rad(a)) * rr, yy, Math.cos(rad(a)) * rr];
      if (i % 2) {
        p.extrude({ poly: [[0, 0.07], [0.05, 0], [0, -0.07], [-0.05, 0]], depth: 0.05, bevel: 0, at: pos, rot: [0, a, 0], color: C.brass });
      } else {
        box(p, [0.1, 0.042, 0.05], pos, C.brass, { rot: [0, a, 0] });
      }
    }
  } else {
    for (const a of [30, 150, 270]) {
      const pos = [Math.sin(rad(a)) * 0.21, 0.45, Math.cos(rad(a)) * 0.21];
      box(p, [0.1, 0.055, 0.05], pos, C.brass, { rot: [0, a, 0] });
    }
  }

  // offerings in the bowl
  p.ico({ r: 0.47, detail: lod ? 0 : 1, at: [0, 0.81, 0], scale: [1, 0.34, 1], color: C.stoneDark });
  // stacked offering discs
  lathe(p, [[0, -0.03], [0.15, -0.03], [0.17, -0.008], [0.16, 0.028], [0, 0.032]], lod ? 8 : 10, C.linen, { at: [-0.14, 0.9, -0.09], rot: [14, 20, 10] });
  lathe(p, [[0, -0.028], [0.125, -0.028], [0.145, -0.005], [0.135, 0.028], [0, 0.032]], lod ? 8 : 10, C.orange, { at: [-0.15, 0.96, -0.1], rot: [10, 35, -8] });
  if (!lod) {
    lathe(p, [[0, -0.025], [0.115, -0.025], [0.135, 0], [0.125, 0.025], [0, 0.028]], 10, C.brassLight, { at: [0.16, 0.89, 0.11], rot: [-8, 30, 12] });
  }
  // fruit lumps
  const fruits = lod
    ? [[0.2, 0.92, -0.12, 0.15, C.orange], [-0.02, 0.95, 0.18, 0.16, C.orange], [0.04, 0.9, -0.21, 0.12, C.linenDark]]
    : [[0.2, 0.92, -0.12, 0.15, C.orange], [-0.02, 0.95, 0.18, 0.16, C.orange], [0.04, 0.9, -0.21, 0.12, C.linenDark],
      [-0.26, 0.89, 0.12, 0.13, C.orange], [0.23, 0.88, 0.21, 0.12, C.linenDark]];
  for (let i = 0; i < fruits.length; i += 1) {
    const [x, y, z, r, col] = fruits[i];
    rock(p, x, y, z, r, col, { detail: lod ? 0 : 1, scale: [1, 0.88, 1], seed: 1.7 + i * 0.6, rough: 0.09 });
  }
  // small flowers with leaves
  const flowerDefs = lod ? [[0.07, 0.99, -0.03, C.orange], [-0.1, 0.98, 0.23, C.linen]] : [[0.07, 0.99, -0.03, C.orange], [-0.1, 0.98, 0.23, C.linen], [0.31, 0.92, 0.02, C.orange]];
  for (const [x, y, z, col] of flowerDefs) {
    for (let k = 0; k < (lod ? 3 : 4); k += 1) {
      const a = (k * 90 + 20) * DEG;
      p.ico({ r: 0.058, detail: 0, at: [x + Math.cos(a) * 0.062, y + 0.03, z + Math.sin(a) * 0.062], scale: [1.35, 0.55, 0.85], rot: [0, -k * 90, 0], color: col });
    }
    p.ico({ r: 0.05, detail: 0, at: [x, y + 0.05, z], scale: [1, 0.8, 1], color: C.brass });
  }
  // leaves in the offering
  const leafDefs = lod ? [[-0.26, 0.9, -0.09, 40], [0.26, 0.93, 0.21, 140], [0.02, 0.94, 0.27, 220]]
    : [[-0.26, 0.9, -0.09, 40], [0.26, 0.93, 0.21, 140], [0.02, 0.94, 0.27, 220], [-0.31, 0.89, 0.18, 300], [0.33, 0.9, -0.18, 95], [-0.02, 0.97, -0.28, 20]];
  for (const [x, y, z, yaw] of leafDefs) leaf(p, { at: [x, y, z], yaw, tilt: -32, len: 0.22, wid: 0.095, color: C.mossLight, depth: 0.03 });

  // moss on rim and base + 2 small step stones
  const mossDefs = lod
    ? [[-0.48, 1.03, -0.37, 0.14], [0.47, 0.11, 0.24, 0.2], [-0.44, 0.09, 0.34, 0.18], [0.26, 1.07, 0.5, 0.12]]
    : [[-0.48, 1.03, -0.37, 0.14], [0.47, 0.11, 0.24, 0.2], [-0.44, 0.09, 0.34, 0.18], [0.26, 1.07, 0.5, 0.12],
      [-0.52, 0.2, -0.18, 0.13], [0.04, 1.09, -0.58, 0.12]];
  for (const [x, y, z, r] of mossDefs) p.ico({ r, detail: 0, at: [x, y, z], scale: [1.25, 0.55, 1.1], color: C.moss });
  // 2 step stones at the base
  rock(p, -0.52, 0.12, -0.48, 0.22, C.stoneDark, { detail: lod ? 0 : 1, scale: [1.25, 0.45, 1.0], seed: 2.4, rot: [0, 20, 0] });
  rock(p, 0.54, 0.11, 0.38, 0.21, C.stone, { detail: lod ? 0 : 1, scale: [1.2, 0.45, 1.0], seed: 3.1, rot: [0, -15, 0] });
  if (!lod) {
    rock(p, 0.44, 0.15, -0.6, 0.19, C.stoneLight, { detail: 0, scale: [1.05, 0.5, 1.0], seed: 4.2 });
    rock(p, -0.32, 0.09, 0.62, 0.17, C.stoneDark, { detail: 0, scale: [1.2, 0.5, 1.0], seed: 5.5 });
  }
  return { part: p, solid: true };
}

// ---------------------------------------------------------------------------
// 5. landmark_world_tree_stump — 6 m giant stump with buttress roots
// ---------------------------------------------------------------------------
function buildWorldTreeStump(lod) {
  const p = new Part('world_tree_stump');
  // trunk: outer bark, top rim and ridged top face
  const seg = lod ? 10 : 12;
  const trunkProf = lod
    ? [[0, 0], [1.92, 0], [1.8, 0.32], [1.5, 0.85], [1.36, 1.5], [1.26, 2.7], [1.2, 3.85], [1.34, 4.08], [1.08, 4.05], [0.7, 3.96], [0.34, 3.9], [0, 3.88]]
    : [[0, 0], [1.94, 0], [1.86, 0.24], [1.68, 0.55], [1.5, 0.95], [1.39, 1.45], [1.32, 2.1], [1.27, 2.8], [1.24, 3.45], [1.22, 3.88],
      [1.34, 4.06], [1.18, 4.11], [1.02, 4.03], [0.76, 4.0], [0.46, 3.95], [0.2, 3.92], [0, 3.9]];
  const outerB = lod ? 6 : 9;
  const trunkCol = ({ band }) => {
    if (band <= outerB) return band % 2 ? C.timber : C.timberMid;
    if (band === outerB + 1) return C.timberLight;
    if (band === outerB + 2) return C.woodEnd;
    if (band === outerB + 3) return C.timberMid;
    if (band === outerB + 4) return C.woodEnd;
    return C.timberDark;
  };
  lathe(p, trunkProf, seg, trunkCol, { phase: 10 });

  // ridged top face rings (concentric raised bands on the cut top)
  ring(p, 0.86, 0.05, 0.05, [0, 4.02, 0], C.woodEnd, { seg: lod ? 8 : 12 });
  ring(p, 0.48, 0.04, 0.045, [0, 3.97, 0], C.timberMid, { seg: lod ? 8 : 10 });

  // jagged splinter shards around the rim; tallest at the back reaches 6.0 m
  const shards = lod
    ? [
      [0.1, 3.95, 1.12, 0.42, 1.05, 0.32, 8, C.timber, 0.28],
      [-1.05, 3.95, 0.38, 0.36, 0.8, 0.28, 10, C.timberLight, 0.26],
      [0.72, 3.96, -0.92, 0.38, 0.72, 0.3, -8, C.timber, 0.26],
      [0.66, 4.0, 0.84, 0.52, 1.9, 0.34, -6, C.timberMid, 0.3],
      [-0.2, 3.94, -1.15, 0.34, 0.58, 0.26, 6, C.timberDark, 0.22],
    ]
    : [
      [0.1, 3.95, 1.12, 0.44, 1.05, 0.32, 8, C.timber, 0.32],
      [-1.05, 3.95, 0.38, 0.38, 0.82, 0.28, 10, C.timberLight, 0.28],
      [0.72, 3.96, -0.92, 0.4, 0.74, 0.3, -8, C.timber, 0.28],
      [0.66, 4.0, 0.84, 0.56, 1.9, 0.34, -6, C.timberMid, 0.32],
      [-0.2, 3.94, -1.15, 0.36, 0.6, 0.26, 6, C.timberDark, 0.24],
      [-0.86, 3.92, -0.72, 0.32, 0.52, 0.24, 12, C.timberMid, 0.22],
      [1.14, 3.9, -0.28, 0.3, 0.44, 0.24, -9, C.timberLight, 0.22],
      [-0.52, 3.95, 1.02, 0.34, 0.66, 0.26, 5, C.timberMid, 0.24],
      [0.38, 3.96, -1.08, 0.3, 0.5, 0.24, -5, C.timber, 0.22],
    ];
  for (const [x, y, z, w, h, th, lean, col, depth] of shards) {
    const a = Math.atan2(x, z);
    const sh = new Part('shard');
    sh.extrude({
      poly: [[-w * 0.5, 0], [w * 0.5, 0], [w * 0.34, h * 0.55], [w * 0.08, h], [-w * 0.2, h * 0.62], [-w * 0.44, h * 0.36]],
      depth, bevel: lod ? 0.02 : 0.025, color: col,
    });
    warp(sh, { rot: [0, (a / DEG), 0] });
    warp(sh, { rot: [lean * 0.25, 0, lean] });
    warp(sh, { at: [x, y, z] });
    merge(p, sh);
  }

  // buttress roots flaring out to ~5 m (six roots, uneven)
  const rootsDef = [
    [20, 2.46, 0.1], [80, 2.36, -0.05], [140, 2.36, 0.08],
    [200, 2.54, 0.02], [260, 2.44, -0.08], [320, 2.36, 0.06],
  ];
  for (const [aDeg, reach, lift] of rootsDef) {
    const a = rad(aDeg);
    const dx = Math.sin(a); const dz = Math.cos(a);
    const tx = -dz; const tz = dx; // perpendicular for slight curve
    const pts = [
      [dx * 0.86, 1.62, dz * 0.86],
      [dx * 1.34 + tx * lift, 0.92, dz * 1.34 + tz * lift],
      [dx * (reach - 0.5) - tx * lift, 0.34, dz * (reach - 0.5) - tz * lift],
      [dx * reach, 0.05, dz * reach],
    ];
    tube(p, pts, [0.46, 0.42, 0.28, 0.12], C.timber, lod ? 6 : 6);
    if (!lod) {
      // secondary ridge on alternating roots
      if (Math.round(aDeg) % 2) {
        tube(p, pts.map((q) => [q[0] * 0.96, q[1] + 0.24, q[2] * 0.96]), [0.2, 0.19, 0.14, 0.06], C.timberLight, 5);
      }
    }
  }

  // 2 broken hanging root stubs on the trunk sides
  const stubs = lod
    ? [[[1.08, 3.42, 0.2], [1.42, 3.16, 0.32], [1.6, 2.74, 0.26], [1.52, 2.44, 0.12]]]
    : [[[1.08, 3.42, 0.2], [1.42, 3.16, 0.32], [1.6, 2.74, 0.26], [1.52, 2.44, 0.12]],
      [[-0.95, 3.08, 0.5], [-1.28, 2.82, 0.66], [-1.42, 2.44, 0.72], [-1.34, 2.16, 0.62]]];
  for (const pts of stubs) tube(p, pts, [0.14, 0.12, 0.09, 0.05], C.timber, lod ? 4 : 5);

  // vertical bark ridges around the trunk
  const ridges = lod
    ? [15, 75, 135, 195, 255, 315]
    : [10, 55, 100, 145, 190, 235, 280, 325];
  for (let i = 0; i < ridges.length; i += 1) {
    const a = rad(ridges[i]);
    const r = 1.26;
    const w = 0.34 + (i % 2) * 0.08;
    const h = 2.5 + (i % 3) * 0.3;
    const y0 = 0.9 + (i % 2) * 0.2;
    box(p, [w, h, 0.22], [Math.sin(a) * r, y0 + h / 2, Math.cos(a) * r], i % 2 ? C.timberMid : C.timberDark, {
      bevel: 0, rot: [4, ridges[i], 0],
    });
  }

  // carved pictogram runes on the front (-Z) bark, brass inlay
  const runeZ = -1.24;
  box(p, [0.07, 0.5, 0.06], [-0.28, 2.5, runeZ], C.brass);
  box(p, [0.34, 0.07, 0.06], [-0.12, 2.68, runeZ], C.brass);
  p.extrude({ poly: [[0, 0.18], [0.16, 0], [0, -0.18], [-0.16, 0]], depth: 0.06, bevel: 0, at: [0.26, 2.34, runeZ - 0.01], color: C.brass });
  p.extrude({ poly: starPts(4, 0.14, 0.055, 0), depth: 0.055, bevel: 0, at: [-0.02, 3.22, runeZ + 0.04], color: C.brass });
  if (!lod) {
    box(p, [0.08, 0.44, 0.06], [0.32, 2.94, runeZ + 0.02], C.brass);
    box(p, [0.08, 0.44, 0.06], [-0.3, 3.14, runeZ + 0.03], C.brassLight);
    box(p, [0.3, 0.07, 0.06], [-0.3, 3.28, runeZ + 0.03], C.brassLight);
    ring(p, 0.14, 0.035, 0.05, [0.02, 2.5, runeZ], C.brass, { seg: 8, rot: [90, 0, 0] });
    p.extrude({ poly: [[0, 0.15], [0.13, 0], [0, -0.15], [-0.13, 0]], depth: 0.055, bevel: 0, at: [0.3, 2.82, runeZ - 0.01], color: C.brass });
  }

  // orange mushrooms around the roots (accent)
  const mush = lod
    ? [[0.62, 0.3, -1.62, 0.2], [-0.58, 0.24, -1.52, 0.16], [1.72, 0.26, 0.28, 0.19]]
    : [[0.62, 0.3, -1.62, 0.2], [-0.58, 0.24, -1.52, 0.16], [1.72, 0.26, 0.28, 0.19],
      [-1.72, 0.28, 0.42, 0.17], [0.35, 0.44, -1.36, 0.13], [-1.1, 0.18, 1.36, 0.18]];
  for (const [mx, my, mz, mr] of mush) {
    tube(p, [[mx, my - 0.12, mz], [mx + 0.02, my + 0.14, mz]], [mr * 0.36, mr * 0.28], C.linen, lod ? 4 : 5);
    p.ico({ r: mr * 1.15, detail: lod ? 0 : 1, at: [mx, my + 0.22, mz], scale: [1.05, 0.58, 1.05], floor: -mr * 0.2, color: C.orange });
  }

  // ferns (root-moss green blades) — placed on the roots and front base
  const fernDefs = lod
    ? [[-0.68, 0.16, 1.58, 20], [1.5, 0.14, -0.72, 130], [-1.58, 0.15, -0.62, 250]]
    : [[-0.68, 0.16, 1.58, 20], [1.5, 0.14, -0.72, 130], [-1.58, 0.15, -0.62, 250], [0.78, 0.14, 1.42, 300], [-1.28, 0.14, 0.92, 75],
      [-0.95, 0.13, -1.5, 340], [1.15, 0.13, 1.35, 150]];
  for (const [x, y, z, baseYaw] of fernDefs) {
    for (let k = 0; k < (lod ? 3 : 6); k += 1) {
      const yaw = baseYaw + (k - (lod ? 1 : 2.5)) * (lod ? 26 : 24);
      leaf(p, { at: [x, y, z], yaw, tilt: -56, len: 0.5, wid: 0.17, color: k % 2 ? C.mossLight : C.moss, depth: 0.035 });
    }
  }

  // moss carpets over roots and base
  const mossDefs = lod
    ? [[-0.55, 0.89, 0.98, 0.36], [0.9, 0.6, -1.1, 0.3], [-1.35, 0.42, -0.7, 0.3], [0.15, 0.13, 1.5, 0.26], [-0.2, 0.13, -1.55, 0.24]]
    : [[-0.55, 0.89, 0.98, 0.36], [0.9, 0.6, -1.1, 0.3], [-1.35, 0.42, -0.7, 0.3], [0.15, 0.13, 1.5, 0.26],
      [-0.2, 0.13, -1.55, 0.24], [1.28, 0.38, 0.86, 0.3], [-0.95, 0.52, 1.24, 0.28], [1.5, 0.13, -0.25, 0.22],
      [-0.55, 0.42, -1.42, 0.24], [0.05, 0.09, 1.95, 0.22]];
  for (let i = 0; i < mossDefs.length; i += 1) {
    const [x, y, z, r] = mossDefs[i];
    p.ico({ r, detail: i < 2 ? 1 : 0, at: [x, y, z], scale: [1.3, 0.52, 1.12], color: i % 3 === 0 ? C.mossLight : C.moss });
  }
  // rubble stones at the foot
  const rubble = lod
    ? [[-1.85, 0.16, 0.85, 0.24], [1.55, 0.14, -1.3, 0.22], [0.95, 0.13, 1.72, 0.2]]
    : [[-1.85, 0.16, 0.85, 0.24], [1.55, 0.14, -1.3, 0.22], [0.95, 0.13, 1.72, 0.2], [-0.95, 0.12, -1.72, 0.2],
      [1.92, 0.12, 0.15, 0.18], [-0.9, 0.13, 1.72, 0.18]];
  for (let i = 0; i < rubble.length; i += 1) {
    const [x, y, z, r] = rubble[i];
    rock(p, x, y, z, r, i % 2 ? C.stoneDark : C.stone, { detail: lod ? 0 : (i < 2 ? 1 : 0), scale: [1.2, 0.7, 1.05], seed: i + 2.2 });
  }
  return { part: p, solid: true };
}

// ---------------------------------------------------------------------------
// 6. landmark_sky_hook — 7 m ruined cable-anchor pylon
// ---------------------------------------------------------------------------
function buildSkyHook(lod) {
  const p = new Part('sky_hook');
  // stone footings (two sleepers along Z)
  for (const s of [-1, 1]) {
    box(p, [0.52, 0.42, 1.9], [s * 0.5, 0.21, 0], C.stone, { bevel: 0.05 });
    box(p, [0.62, 0.14, 0.58], [s * 0.5, 0.07, -0.7], C.stoneDark, { bevel: lod ? 0 : 0.03, rot: [0, 3 * s, 0] });
    box(p, [0.62, 0.14, 0.56], [s * 0.5, 0.07, 0.7], C.stoneDark, { bevel: lod ? 0 : 0.03, rot: [0, -2 * s, 0] });
    // brass anchor bolts
    for (const z of [-0.74, 0.74]) box(p, [0.11, 0.09, 0.11], [s * 0.5, 0.46, z], C.brass, { bevel: lod ? 0 : 0.015 });
  }
  // four leaning timber legs converging near the top (crooked pylon)
  const legSeg = lod ? 5 : 6;
  const legs = [
    [-0.48, 0.42, -0.6, -0.08, 5.18, -0.1],
    [0.48, 0.42, -0.6, 0.1, 5.14, -0.08],
    [-0.48, 0.42, 0.62, -0.06, 5.2, 0.12],
    [0.48, 0.42, 0.62, 0.12, 5.1, 0.1],
  ];
  for (const [x0, y0, z0, x1, y1, z1] of legs) {
    const mx = (x0 + x1) / 2 + Math.sin(x0 * 7) * 0.06;
    const mz = (z0 + z1) / 2 + Math.cos(z0 * 5) * 0.05;
    tube(p, [[x0, y0, z0], [mx, 2.7, mz], [x1, y1, z1]], [0.095, 0.088, 0.075], C.timber, legSeg);
    // teal-gray metal shoe at the foot
    box(p, [0.24, 0.26, 0.24], [x0, 0.55, z0], C.tealDark, { bevel: lod ? 0 : 0.025, rot: [0, 0, x0 > 0 ? 6 : -6] });
  }
  // horizontal rails / cross braces
  const railYs = lod ? [1.55, 3.1, 4.55] : [1.35, 2.55, 3.75, 4.75];
  for (const y of railYs) {
    const t = (y - 0.5) / 4.7;
    const half = 0.47 * (1 - t * 0.8) + 0.06;
    const zh = 0.6 * (1 - t * 0.78) + 0.08;
    for (const z of [-zh, zh]) box(p, [half * 2, 0.1, 0.09], [0.01, y, z], C.timberDark, { bevel: lod ? 0 : 0.015 });
    for (const x of [-half, half]) box(p, [0.085, 0.1, zh * 2], [x, y, 0], C.timberDark, { bevel: lod ? 0 : 0.015 });
    // teal-gray metal gusset plates at the corners
    if (!lod || y === 1.55 || y === 4.55) {
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        box(p, [0.2, 0.22, 0.16], [sx * half, y, sz * zh], C.teal, { bevel: 0, rot: [0, 0, sx * 8] });
      }
    }
  }
  // diagonal braces (X) on the back and sides
  const braces = lod
    ? [
      [[-0.43, 1.55, 0.56], [0.39, 3.1, 0.5]], [[0.43, 1.55, 0.56], [-0.39, 3.1, 0.5]],
      [[-0.41, 3.1, 0.5], [0.31, 4.55, 0.44]], [[0.41, 3.1, 0.5], [-0.31, 4.55, 0.44]],
      [[-0.48, 1.55, -0.56], [-0.34, 3.1, -0.5]],
    ]
    : [
      [[-0.43, 1.55, 0.56], [0.39, 3.1, 0.5]], [[0.43, 1.55, 0.56], [-0.39, 3.1, 0.5]],
      [[-0.41, 3.1, 0.5], [0.31, 4.55, 0.44]], [[0.41, 3.1, 0.5], [-0.31, 4.55, 0.44]],
      [[-0.48, 1.55, -0.56], [-0.34, 3.1, -0.5]], [[0.48, 1.55, -0.56], [0.34, 3.1, -0.5]],
      [[-0.46, 2.55, -0.52], [0.36, 4.75, -0.32]], [[0.46, 2.55, -0.52], [-0.36, 4.75, -0.32]],
      [[-0.46, 2.55, 0.52], [-0.38, 4.75, 0.32]],
    ];
  for (const [a, b] of braces) tube(p, [a, b], lod ? 0.05 : 0.055, C.timberMid, lod ? 4 : 5);
  // teal-gray metal straps wrapping the upper pylon
  box(p, [0.52, 0.13, 0.52], [0.0, 4.94, 0.0], C.teal, { bevel: lod ? 0 : 0.02 });
  box(p, [0.42, 0.11, 0.42], [0.02, 5.24, 0.02], C.tealDark, { bevel: lod ? 0 : 0.015, rot: [0, 12, 4] });

  // small top deck and mast
  for (let i = 0; i < (lod ? 1 : 3); i += 1) {
    box(p, [0.3, 0.09, lod ? 0.8 : 0.86], [-0.28 + i * 0.29, 5.02, 0.0], i % 2 ? C.timberMid : C.timber, { bevel: lod ? 0 : 0.015, rot: [0, 0, 1.5] });
  }
  tube(p, [[0.02, 5.06, 0.0], [0.03, 5.5, 0.02], [0.02, 6.18, 0.0]], [0.11, 0.095, 0.08], C.timberDark, lod ? 5 : 6);
  // ladder rungs on the front
  for (const y of [1.0, 1.45, 1.9, 2.35]) {
    box(p, [0.52, 0.055, 0.06], [0.0, y, -0.68 + (y - 1.0) * 0.14], C.timberMid);
  }

  // big aged-brass hook-ring at the top (axis along Z so it reads in front view)
  const topY = 6.52;
  ring(p, 0.34, 0.095, 0.11, [0.01, topY, 0], C.brass, { seg: lod ? 10 : 12, rot: [90, 0, 0] });
  // bracket collars holding the ring
  box(p, [0.26, 0.34, 0.26], [0.01, 6.24, 0], C.tealDark, { bevel: lod ? 0 : 0.03 });
  box(p, [0.44, 0.12, 0.18], [0.01, 6.18, 0], C.brass, { bevel: lod ? 0 : 0.02 });
  // big brass hook curling below/behind the ring
  tube(p, [[0.01, 6.18, 0.16], [-0.16, 5.96, 0.2], [-0.2, 5.7, 0.16], [-0.02, 5.55, 0.08], [0.12, 5.62, 0.02]], [0.09, 0.085, 0.075, 0.065, 0.045], C.brass, lod ? 5 : 6);

  // 2 pulley wheels in brass brackets
  const pulley = (x, y, z, R) => {
    lathe(p, [[0, -0.065], [R, -0.065], [R * 0.84, 0], [R, 0.065], [0, 0.065]], lod ? 8 : 10,
      ({ band }) => (band === 1 || band === 2 ? C.timberMid : C.brassLight), { at: [x, y, z], rot: [0, 0, 90] });
    tube(p, [[x - 0.14, y, z], [x + 0.14, y, z]], 0.05, C.tealDark, 5);
    box(p, [0.09, 0.1, 0.3], [x - 0.17, y + 0.06, z + 0.14], C.teal, { bevel: lod ? 0 : 0.015 });
    box(p, [0.09, 0.1, 0.3], [x - 0.17, y + 0.06, z - 0.14], C.teal, { bevel: lod ? 0 : 0.015 });
  };
  pulley(0.18, 5.52, 0.18, 0.26);
  pulley(-0.46, 4.38, -0.1, 0.22);
  if (!lod) {
    ring(p, 0.3, 0.035, 0.05, [0.18, 5.52, 0.18], C.rope, { seg: 10, rot: [90, 0, 0] });
  }

  // snapped cable stub curling down from the upper pulley (thick closed tube)
  const cablePts = lod
    ? [[0.3, 5.52, 0.18], [0.62, 4.86, -0.42], [0.78, 4.0, -0.62], [0.62, 3.16, -0.78], [0.38, 2.66, -0.66]]
    : [[0.3, 5.52, 0.18], [0.54, 5.08, -0.2], [0.74, 4.5, -0.52], [0.8, 3.86, -0.68], [0.66, 3.2, -0.8], [0.42, 2.7, -0.66], [0.3, 2.38, -0.52]];
  tube(p, cablePts, lod ? [0.08, 0.075, 0.068, 0.06, 0.045] : [0.085, 0.082, 0.078, 0.072, 0.064, 0.055, 0.042], C.tealDark, lod ? 5 : 6);
  // brass ferrule on the snapped cable end
  box(p, [0.15, 0.15, 0.15], lod ? [0.38, 2.62, -0.66] : [0.3, 2.34, -0.52], C.brass, { bevel: lod ? 0 : 0.02, rot: [20, 10, 28] });
  // second short cable stub from the lower pulley
  tube(p, [[-0.46, 4.38, -0.3], [-0.6, 3.5, -0.66], [-0.72, 2.9, -0.62], [-0.62, 2.48, -0.5]], [0.07, 0.065, 0.055, 0.04], C.dark, lod ? 4 : 5);

  // torn banner remnant hanging from a small crossarm on the front-left
  tube(p, [[-0.5, 4.72, -0.34], [-0.98, 4.64, -0.36]], 0.045, C.timberDark, lod ? 4 : 5);
  const banPoly = [[0, 0], [0.46, 0.02], [0.42, -0.3], [0.34, -0.62], [0.24, -0.44], [0.14, -0.78], [0.02, -0.5], [-0.04, -0.24]];
  p.extrude({ poly: banPoly, depth: 0.055, bevel: lod ? 0 : 0.012, at: [-0.94, 4.62, -0.36], rot: [0, 0, -4], color: C.linen });
  if (!lod) {
    box(p, [0.44, 0.11, 0.07], [-0.72, 4.44, -0.36], C.orange, { rot: [0, 0, -4] });
    box(p, [0.36, 0.07, 0.07], [-0.74, 4.4, -0.36], C.teal, { rot: [0, 0, -4] });
  }
  // hanging rope coil on the back-right rail
  ring(p, 0.16, 0.045, 0.06, [0.54, 3.2, 0.56], C.rope, { seg: lod ? 6 : 8, rot: [86, 0, 14] });
  if (!lod) {
    ring(p, 0.14, 0.04, 0.055, [0.58, 3.06, 0.54], C.rope, { seg: 8, rot: [82, 0, 20] });
    tube(p, [[0.6, 2.96, 0.52], [0.66, 2.7, 0.48], [0.62, 2.5, 0.42]], [0.035, 0.03, 0.02], C.rope, 4);
  }

  // moss and rocks around the footings
  const mossDefs = lod
    ? [[-0.52, 0.46, -0.82, 0.26], [0.52, 0.46, 0.8, 0.24], [-0.26, 0.1, 0.92, 0.2], [0.44, 0.1, -1.0, 0.22]]
    : [[-0.52, 0.46, -0.82, 0.26], [0.52, 0.46, 0.8, 0.24], [-0.26, 0.1, 0.92, 0.2], [0.44, 0.1, -1.0, 0.22],
      [0.68, 0.42, -0.66, 0.18], [-0.84, 0.12, 0.4, 0.18], [0.16, 0.9, 0.66, 0.15]];
  for (const [x, y, z, r] of mossDefs) p.ico({ r, detail: 0, at: [x, y, z], scale: [1.2, 0.55, 1.05], color: C.moss });
  const rocks = lod
    ? [[-0.96, 0.15, 0.4, 0.18], [0.94, 0.13, -0.46, 0.17], [0.2, 0.12, 1.24, 0.18]]
    : [[-0.96, 0.15, 0.4, 0.18], [0.94, 0.13, -0.46, 0.17], [0.2, 0.12, 1.24, 0.18], [1.0, 0.11, 0.74, 0.15], [-0.92, 0.11, -0.9, 0.15]];
  for (let i = 0; i < rocks.length; i += 1) {
    const [x, y, z, r] = rocks[i];
    rock(p, x, y, z, r, i % 2 ? C.stoneDark : C.stone, { detail: lod ? 0 : (i < 2 ? 1 : 0), scale: [1.15, 0.75, 1.05], seed: 2 + i });
  }
  if (!lod) {
    // rivets along the metal shoe plates and deck
    for (const [x, y, z] of [[-0.48, 0.55, -0.71], [0.48, 0.55, -0.71], [-0.48, 0.55, 0.71], [0.48, 0.55, 0.71], [0.18, 4.94, 0.28], [-0.18, 4.94, -0.28]]) {
      box(p, [0.07, 0.07, 0.07], [x, y, z], C.brassLight);
    }
  }
  return { part: p, solid: true };
}

// ---------------------------------------------------------------------------
// 7. landmark_old_banner — 5 m leaning war banner on a rock cairn
// ---------------------------------------------------------------------------
function buildOldBanner(lod) {
  const p = new Part('old_banner');
  // rocky cairn base (footprint kept inside ~1.6 x 1.2 m)
  const cairn = lod
    ? [[-0.32, 0.22, -0.06, 0.34, C.stone, 1.1], [0.32, 0.2, -0.05, 0.32, C.stoneDark, 1.4], [0.02, 0.2, 0.24, 0.31, C.stone, 1.7],
      [-0.08, 0.54, 0.12, 0.28, C.stoneLight, 2.0], [0.28, 0.46, -0.03, 0.24, C.stoneDark, 2.3], [-0.36, 0.42, 0.1, 0.23, C.stone, 2.6]]
    : [[-0.32, 0.22, -0.06, 0.34, C.stone, 1.1], [0.32, 0.2, -0.05, 0.32, C.stoneDark, 1.4], [0.02, 0.2, 0.24, 0.31, C.stone, 1.7],
      [-0.08, 0.54, 0.12, 0.29, C.stoneLight, 2.0], [0.28, 0.46, -0.03, 0.25, C.stoneDark, 2.3], [-0.36, 0.42, 0.1, 0.24, C.stone, 2.6],
      [0.1, 0.78, 0.03, 0.21, C.stoneDark, 2.9], [-0.18, 0.78, -0.05, 0.18, C.stoneLight, 3.2]];
  for (const [x, y, z, r, col, sd] of cairn) rock(p, x, y, z, r, col, { detail: 1, scale: [1.1, 0.78, 0.95], seed: sd, rot: [0, sd * 40, 0] });
  const rubble = lod
    ? [[-0.57, 0.08, -0.26, 0.13, C.stoneDark], [0.55, 0.08, 0.24, 0.12, C.stone], [0.38, 0.07, -0.48, 0.11, C.stoneLight]]
    : [[-0.57, 0.08, -0.26, 0.13, C.stoneDark], [0.55, 0.08, 0.24, 0.12, C.stone], [0.38, 0.07, -0.48, 0.11, C.stoneLight],
      [-0.44, 0.07, 0.44, 0.11, C.stoneDark], [0.62, 0.06, -0.18, 0.1, C.stone], [-0.14, 0.06, -0.5, 0.1, C.stoneDark]];
  for (const [x, y, z, r, col] of rubble) rock(p, x, y, z, r, col, { detail: 0, scale: [1.2, 0.7, 1.0], seed: x + z * 2 });

  // leaning timber pole (tilted ~3.5 deg), brass bands, spearpoint finial
  const polePts = [[-0.05, 0.5, 0], [-0.1, 1.8, 0.01], [-0.17, 3.3, 0.02], [-0.24, 4.72, 0.03]];
  tube(p, polePts, [0.105, 0.098, 0.088, 0.072], C.timber, lod ? 6 : 8);
  // brass bands on the pole
  for (const [x, y, z, r] of [[-0.08, 1.45, 0.01, 0.1], [-0.18, 3.42, 0.02, 0.09]]) {
    ring(p, r + 0.015, 0.03, 0.075, [x, y, z], C.brass, { seg: lod ? 6 : 8, rot: [0, 0, -3.2] });
  }
  // spearpoint finial
  const fin = new Part('finial');
  fin.extrude({
    poly: [[0, 0.36], [0.1, 0.1], [0.075, -0.06], [0, -0.18], [-0.075, -0.06], [-0.1, 0.1]],
    depth: 0.075, bevel: lod ? 0 : 0.015, color: C.brass,
  });
  warp(fin, { rot: [0, 0, -3.5], at: [-0.245, 4.75, 0.03] });
  merge(p, fin);
  if (!lod) {
    box(p, [0.2, 0.08, 0.14], [-0.24, 4.54, 0.03], C.brassLight, { bevel: 0.015, rot: [0, 0, -3.5] });
    // small top ring
    ring(p, 0.08, 0.026, 0.05, [-0.245, 4.58, 0.03], C.brass, { seg: 8 });
  }

  // crossbar with brass end caps at ~4.0 m
  tube(p, [[-0.8, 3.98, 0.01], [0.56, 4.07, 0.01]], 0.058, C.timberDark, lod ? 5 : 6);
  box(p, [0.14, 0.15, 0.15], [-0.82, 3.98, 0.01], C.brass, { bevel: lod ? 0 : 0.02, rot: [0, 0, -4] });
  box(p, [0.14, 0.15, 0.15], [0.58, 4.07, 0.01], C.brass, { bevel: lod ? 0 : 0.02, rot: [0, 0, -4] });
  // rope lashing at the pole/crossbar joint
  ring(p, 0.15, 0.045, 0.07, [-0.2, 4.01, 0.01], C.rope, { seg: lod ? 6 : 8, rot: [90, 0, 0] });

  // huge tattered banner cloth (thick closed solid, ragged hem), front faces -Z
  const ban = new Part('banner_cloth');
  const bp = [
    [-0.78, 3.97], [-0.41, 4.02], [0.0, 4.0], [0.51, 4.06],
    [0.55, 3.5], [0.51, 2.95], [0.57, 2.36], [0.42, 2.2], [0.35, 1.68], [0.22, 1.4],
    [0.07, 1.64], [-0.07, 1.24], [-0.22, 1.56], [-0.37, 1.32], [-0.51, 1.72], [-0.62, 1.46], [-0.72, 2.08], [-0.77, 2.7], [-0.81, 3.4],
  ];
  ban.extrude({ poly: bp, depth: 0.11, bevel: lod ? 0 : 0.022, color: C.linen });
  warp(ban, { rot: [1.5, 4, 0] });
  merge(p, ban);

  // faded orange & teal bands (slightly proud closed strips)
  box(p, [1.06, 0.34, 0.145], [-0.15, 3.42, 0.0], C.orange, { bevel: lod ? 0 : 0.015, rot: [0, 0, 0.5] });
  box(p, [1.04, 0.26, 0.145], [-0.16, 2.6, 0.0], C.teal, { bevel: lod ? 0 : 0.015 });
  if (!lod) {
    box(p, [0.84, 0.12, 0.145], [-0.17, 1.92, 0.0], C.linenDark, { rot: [0, 0, 1] });
  }
  // big abstract sun/star emblem on the front (-Z)
  p.extrude({ poly: starPts(8, 0.31, 0.14), depth: 0.075, bevel: lod ? 0 : 0.012, at: [-0.16, 2.98, -0.085], color: C.brass });
  lathe(p, [[0, -0.03], [0.105, -0.03], [0.105, 0.03], [0, 0.03]], lod ? 8 : 10, C.linenLight, { at: [-0.16, 2.98, -0.125], rot: [90, 0, 0] });
  p.extrude({ poly: [[0, 0.065], [0.055, 0], [0, -0.065], [-0.055, 0]], depth: 0.04, bevel: 0, at: [-0.16, 2.98, -0.155], color: C.orange });

  // stitched patches
  const patches = lod
    ? [[0.22, 2.24, -0.075, 0.24, 0.22, C.tealLight, 8], [-0.52, 3.02, -0.075, 0.22, 0.18, C.linenDark, -7]]
    : [[0.22, 2.24, -0.075, 0.24, 0.22, C.tealLight, 8], [-0.52, 3.02, -0.075, 0.22, 0.18, C.linenDark, -7],
      [-0.32, 3.68, -0.075, 0.2, 0.16, C.orange, 5], [0.33, 3.56, 0.075, 0.22, 0.18, C.linenDark, -6],
      [-0.09, 2.2, 0.075, 0.2, 0.18, C.teal, 4]];
  for (const [x, y, z, w, h, col, rz] of patches) {
    box(p, [w, h, 0.035], [x, y, z], col, { bevel: lod ? 0 : 0.01, rot: [0, 0, rz] });
  }
  if (!lod) {
    // stitch bars on patches
    for (const [x, y, z, rz] of [[-0.63, 3.15, -0.09, 30], [-0.43, 3.15, -0.09, -30], [0.11, 2.36, -0.09, 30], [0.34, 2.34, -0.09, -30],
      [-0.42, 3.78, -0.09, 25], [-0.22, 3.78, -0.09, -25]]) {
      box(p, [0.085, 0.025, 0.02], [x, y, z], C.linenLight, { rot: [0, 0, rz] });
    }
  }
  // torn hanging strips below the hem
  p.extrude({ poly: [[0, 0], [0.12, 0.02], [0.08, -0.28], [0.02, -0.18], [-0.03, 0.01]], depth: 0.07, bevel: 0, at: [0.05, 1.68, 0.0], color: C.linenDark });
  if (!lod) p.extrude({ poly: [[0, 0], [0.1, 0.02], [0.06, -0.24], [-0.02, -0.12], [-0.04, 0.01]], depth: 0.07, bevel: 0, at: [-0.47, 1.72, 0.0], color: C.linen });

  // rope tassels at the crossbar ends + hanging ties
  for (const [x, y] of [[-0.75, 3.95], [0.51, 4.04]]) {
    ring(p, 0.075, 0.028, 0.055, [x, y, 0.02], C.rope, { seg: lod ? 6 : 8, rot: [0, 0, 86] });
    tube(p, [[x - 0.04, y - 0.06, 0.02], [x - 0.07, y - 0.34, 0.04], [x - 0.05, y - 0.58, 0.02]], [0.035, 0.03, 0.02], C.rope, lod ? 4 : 5);
    if (!lod) tube(p, [[x + 0.04, y - 0.06, 0.02], [x + 0.07, y - 0.3, 0.01], [x + 0.05, y - 0.48, 0.03]], [0.03, 0.026, 0.016], C.rope, 4);
  }
  if (!lod) {
    tube(p, [[0.18, 4.01, -0.03], [0.2, 3.9, -0.06], [0.18, 3.78, -0.05]], [0.035, 0.03, 0.02], C.rope, 4);
  }

  // moss on the cairn
  const mossDefs = lod
    ? [[-0.34, 0.5, 0.16, 0.2], [0.32, 0.42, -0.3, 0.19], [0.02, 0.94, 0.14, 0.16]]
    : [[-0.34, 0.5, 0.16, 0.2], [0.32, 0.42, -0.3, 0.19], [0.02, 0.94, 0.14, 0.16], [-0.48, 0.13, -0.22, 0.15],
      [0.44, 0.11, 0.38, 0.15], [0.09, 1.04, -0.1, 0.12]];
  for (const [x, y, z, r] of mossDefs) p.ico({ r, detail: lod ? 0 : 1, at: [x, y, z], scale: [1.2, 0.5, 1.0], color: C.moss });
  return { part: p, solid: true };
}

// ---------------------------------------------------------------------------
// 8. landmark_meteor_shard — half-buried faceted meteor in a scorched rim
// ---------------------------------------------------------------------------
function buildMeteorShard(lod) {
  const p = new Part('meteor_shard');
  // darkened scorched base disc
  lathe(p, [[0, 0], [1.02, 0], [1.05, 0.07], [0.94, 0.1], [0, 0.1]], lod ? 10 : 12, ({ band }) => (band === 0 ? C.char : C.earthDark), { scale: [0.95, 1, 1.18] });

  // jagged main chunk, half buried, leaning
  const main = new Part('chunk');
  const jag = (d) => 0.94 * (1 + 0.19 * Math.sin(d[0] * 4.1 + 0.4) + 0.15 * Math.cos(d[1] * 3.7 + 1.2) + 0.11 * Math.sin(d[2] * 5.3 + d[0] * 2.2)
    + 0.09 * Math.abs(Math.sin(d[1] * 6.2 + d[2] * 3.1)));
  main.ico({ r: 1, detail: lod ? 1 : 2, radius: jag, at: [0, 0, 0], scale: [0.92, 1.05, 0.9], rot: [0, 0, 0], color: ({ n }) => (n[1] > 0.45 ? C.tealLight : n[1] > 0.1 ? C.teal : n[2] < -0.35 ? C.tealDark : C.stoneDark) });
  // extra angular facet shards bolted around the chunk
  const facets = lod
    ? [[-0.62, 0.22, -0.4, 0.42, 0.34, 0.26, C.teal, 25], [0.56, 0.68, -0.38, 0.44, 0.5, 0.25, C.tealDark, -30], [0.5, 0.1, 0.45, 0.46, 0.32, 0.28, C.stoneDark, 12]]
    : [[-0.62, 0.22, -0.4, 0.42, 0.34, 0.26, C.teal, 25], [0.56, 0.68, -0.38, 0.44, 0.5, 0.25, C.tealLight, -30],
      [0.5, 0.1, 0.45, 0.46, 0.32, 0.28, C.stoneDark, 12], [-0.48, 0.78, 0.28, 0.4, 0.46, 0.24, C.tealDark, -18],
      [-0.14, -0.32, -0.44, 0.4, 0.34, 0.24, C.stoneDark, 30], [0.28, 1.14, 0.12, 0.34, 0.3, 0.22, C.teal, 15],
      [0.72, 0.44, 0.3, 0.36, 0.42, 0.22, C.teal, -24]];
  for (const [x, y, z, w, h, depth, col, rz] of facets) {
    const f = new Part('facet');
    f.extrude({
      poly: [[-w * 0.5, -h * 0.42], [w * 0.36, -h * 0.5], [w * 0.5, h * 0.1], [w * 0.18, h * 0.5], [-w * 0.34, h * 0.4], [-w * 0.48, h * 0.02]],
      depth, bevel: lod ? 0 : 0.02, color: col,
    });
    warp(f, { rot: [0, (x > 0 ? 35 : -35) + rz, rz], at: [x, y, z] });
    merge(main, f);
  }
  // storm-cyan / brass flecked vein band wrapping the main chunk (vertex colour, no emissive)
  const vein = lod
    ? [[-0.5, 0.5, -0.84, -32], [-0.26, 0.64, -0.92, -30], [0.02, 0.76, -0.96, -28], [0.28, 0.84, -0.92, -26], [0.5, 0.9, -0.82, -24], [0.3, 0.46, -0.96, -30], [0.02, 0.38, -1.0, -28]]
    : [[-0.58, 0.44, -0.8, -34], [-0.4, 0.55, -0.9, -32], [-0.2, 0.64, -0.96, -30], [0.0, 0.72, -0.99, -29],
      [0.2, 0.8, -0.96, -27], [0.4, 0.86, -0.88, -25], [0.6, 0.9, -0.74, -22],
      [0.44, 0.46, -0.92, -32], [0.18, 0.38, -1.0, -30], [-0.08, 0.32, -1.03, -29], [-0.34, 0.26, -0.98, -27],
      [0.56, 0.2, -0.84, -30], [0.08, 1.04, -0.76, -26], [0.68, 0.7, -0.6, -48]];
  vein.forEach(([x, y, z, rz], i) => {
    const col = i % 4 === 3 ? C.brass : i % 3 === 2 ? C.tealLight : C.cyan;
    p.extrude({
      poly: [[-0.18, -0.09], [0.14, -0.14], [0.2, 0.04], [0.03, 0.14], [-0.16, 0.1]],
      depth: 0.1, bevel: 0, at: [x, y, z], rot: [0, 0, rz], color: col,
    });
  });

  warp(main, { rot: [4, 12, -9], at: [0.08, 1.02, -0.06] });
  merge(p, main);

  // 2 smaller fragments beside
  const fragA = new Part('fragA');
  fragA.ico({ r: 1, detail: lod ? 0 : 1, radius: (d) => 0.38 * (1 + 0.2 * Math.sin(d[0] * 5 + 1) + 0.16 * Math.cos(d[1] * 4) + 0.1 * Math.sin(d[2] * 6)), at: [0, 0, 0], scale: [1.0, 0.8, 0.95], color: C.tealDark });
  warp(fragA, { rot: [0, 25, 14], at: [-0.94, 0.32, -0.82] });
  merge(p, fragA);
  const fragB = new Part('fragB');
  fragB.ico({ r: 1, detail: lod ? 0 : 1, radius: (d) => 0.32 * (1 + 0.22 * Math.sin(d[0] * 5 + 2) + 0.14 * Math.cos(d[1] * 5) + 0.12 * Math.sin(d[2] * 5)), at: [0, 0, 0], scale: [1.05, 0.8, 0.95], color: C.stoneDark });
  warp(fragB, { rot: [10, -30, -12], at: [0.84, 0.26, 0.92] });
  merge(p, fragB);
  // small cyan/brass flecks on the fragments
  p.extrude({ poly: [[-0.12, -0.07], [0.11, -0.1], [0.14, 0.05], [0, 0.11], [-0.11, 0.07]], depth: 0.08, bevel: 0, at: [-0.98, 0.4, -1.04], rot: [10, -20, -20], color: C.cyan });
  p.extrude({ poly: [[-0.1, -0.06], [0.09, -0.1], [0.12, 0.04], [0, 0.1], [-0.09, 0.06]], depth: 0.08, bevel: 0, at: [0.9, 0.33, 0.8], rot: [15, 25, 30], color: C.brass });
  if (!lod) {
    p.extrude({ poly: [[-0.06, -0.04], [0.06, -0.06], [0.07, 0.03], [0, 0.06], [-0.06, 0.03]], depth: 0.05, bevel: 0, at: [-0.86, 0.3, -0.72], rot: [0, 10, 60], color: C.brass });
  }
  // tiny third fragment
  rock(p, 0.35, 0.14, -1.1, 0.22, C.tealDark, { detail: 0, scale: [1.15, 0.75, 1.0], seed: 3.3 });

  // scorched crater rim rocks (dark ring), size ~2.4 x 2.8
  const rimCols = [C.earthDark, C.char, C.stoneDark, C.earthDark, C.stoneDark, C.char, C.earthDark, C.stoneDark];
  const rimN = lod ? 6 : 9;
  for (let i = 0; i < rimN; i += 1) {
    const a = rad((i / rimN) * 360 + 15);
    const rx = 0.98; const rz = 1.2;
    const x = Math.sin(a) * rx;
    const z = Math.cos(a) * rz * 1.08;
    const r = lod ? 0.4 : 0.34 + (i % 2) * 0.1;
    rock(p, x, 0.14, z, r, rimCols[i % rimCols.length], { detail: lod ? 1 : (i % 2 ? 1 : 1), scale: [1.35, 0.58, 1.15], rot: [0, i * 35, 0], seed: 1.4 + i * 0.4, rough: 0.22 });
  }
  if (!lod) {
    for (let i = 0; i < 5; i += 1) {
      const a = rad(i * 72 + 40);
      rock(p, Math.sin(a) * 1.2, 0.1, Math.cos(a) * 1.34, 0.2, i % 2 ? C.char : C.earthDark, { detail: 0, scale: [1.35, 0.55, 1.1], seed: 5 + i });
    }
  }
  // scattered dark pebbles outside the rim
  const pebbles = lod
    ? [[-1.08, 0.08, 0.5, 0.14], [0.95, 0.08, -0.82, 0.13], [0.28, 0.08, 1.34, 0.14]]
    : [[-1.08, 0.08, 0.5, 0.14], [0.95, 0.08, -0.82, 0.13], [0.28, 0.08, 1.34, 0.14], [-0.55, 0.07, 1.28, 0.12],
      [1.12, 0.07, 0.32, 0.13], [-0.92, 0.07, -0.6, 0.12], [0.72, 0.07, 1.16, 0.11]];
  for (const [x, y, z, r] of pebbles) rock(p, x, y, z, r, C.char, { detail: 0, scale: [1.25, 0.6, 1.05], seed: x * 2 + z });

  // storm-cyan heat cracks at the shard base (thin inlays, part of the accent)
  p.extrude({ poly: [[-0.32, 0], [0.01, 0.025], [0.03, -0.02], [0.0, -0.03]], depth: 0.05, bevel: 0, at: [0.42, 0.12, -0.92], rot: [0, 18, 8], color: C.cyan });
  p.extrude({ poly: [[-0.26, 0], [0.01, 0.022], [0.025, -0.018], [0.0, -0.02]], depth: 0.05, bevel: 0, at: [-0.6, 0.11, 0.78], rot: [0, -35, -6], color: C.cyan });
  if (!lod) {
    p.extrude({ poly: [[-0.2, 0], [0.0, 0.02], [0.02, -0.016], [0.0, -0.02]], depth: 0.045, bevel: 0, at: [-0.34, 0.11, -1.02], rot: [0, 8, 10], color: C.cyan });
  }

  // fit the brief footprint (~2.4 x 2.2 x 2.8)
  warp(p, { scale: [0.82, 0.9, 0.81], pivot: [0.04, 0, -0.06] });
  return { part: p, solid: true };
}

// ---------------------------------------------------------------------------
// asset table + build/package (WAVE_CONTEXT skeleton)
// ---------------------------------------------------------------------------
const META = (use, extra = {}) => ({
  wave: 3,
  lane: 'W3-M',
  theme: 'wild',
  tags: ['landmark', 'wild'],
  aether_use: use,
  ...extra,
});

const ASSETS = [
  { name: 'landmark_aether_crash_pod', place: 'floor', solid: true, parts: buildCrashPod, meta: META('Weathered half-buried Aether crash pod landmark half reclaimed by a crater mound.') },
  { name: 'landmark_hero_statue', place: 'floor', solid: true, parts: buildHeroStatue, meta: META('Original generic visored hero statue on a stepped stone plinth with a star plaque.') },
  { name: 'landmark_broken_gate', place: 'floor', solid: true, parts: buildBrokenGate, meta: META('Ruined stone gateway landmark with one pier collapsed and a heavy gate leaf hanging askew.') },
  { name: 'landmark_offering_bowl', place: 'floor', solid: true, parts: buildOfferingBowl, meta: META('Carved stone offering bowl on a runed pedestal filled with offerings and moss.') },
  { name: 'landmark_world_tree_stump', place: 'floor', solid: true, parts: buildWorldTreeStump, meta: META('Giant 6 m world-tree stump with flaring buttress roots, splintered crown, runes and mushrooms.') },
  { name: 'landmark_sky_hook', place: 'floor', solid: true, parts: buildSkyHook, meta: META('Crooked 7 m ruined cable-anchor pylon with a big aged-brass hook-ring, pulleys and a snapped cable.') },
  { name: 'landmark_old_banner', place: 'floor', solid: true, parts: buildOldBanner, meta: META('Leaning 5 m war banner with a tattered sun-emblem cloth on a rocky cairn base.') },
  { name: 'landmark_meteor_shard', place: 'floor', solid: true, parts: buildMeteorShard, meta: META('Half-buried faceted meteor shard with a storm-cyan vein in a scorched crater rim.') },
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
    return finish(parts, res.finish ?? {});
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
