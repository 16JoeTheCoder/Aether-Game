#!/usr/bin/env node
// build_wave1_rootcaller.mjs — Wave 1, lane W1-B: hero_rootcaller (7 wearables).
// Rootcaller — earthy chunky druid guardian. Timber / weathered stone / moss / linen, root-green glow.
//
// Builds authored LOD0 + authored LOD1 raw GLBs, packs through lod.mjs (gltfpack -noq -kn -km -si 1.0),
// writes sidecars into aether/assets/models/generated/hero_rootcaller/<name>/.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds, DEG, shade } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');
const REPO = path.resolve(PIPE, '../../..');
const FOLDER = 'hero_rootcaller';
const RAW = path.join(REPO, '_work/generated_assets', FOLDER, 'raw');
const OUT = path.join(REPO, 'aether/assets/models/generated', FOLDER);

const TAU = Math.PI * 2;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => mul(a, 1 / (len(a) || 1));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

// --- family palette (all channels in [#22,#F2], HSV sat <= 0.62; glow green <= 0.57) ---
const TIMBER = '#6B4A32';
const TIMBER_L = '#8C6547';
const TIMBER_D = '#4F3625';
const STONE = '#8A8172';
const STONE_L = '#A79E8D';
const STONE_D = '#6B6459';
const MOSS = '#5D744A';
const MOSS_L = '#7C9564';
const MOSS_D = '#475838';
const LINEN = '#D9C9A8';
const LINEN_L = '#E6DABF';
const LINEN_D = '#B5A583';
const GREEN = '#6FA347';
const GREEN_L = '#8DC167';
const GREEN_D = '#4E7A31';
const BRASS = '#B68B46';
const BRASS_L = '#CBA867';
const BRASS_D = '#8F6C38';

// ---------------------------------------------------------------------------------------------
// Closed-solid helpers
// ---------------------------------------------------------------------------------------------

/** Closed loop of revolution: loop = [[r, y], ...] simple polygon (r = 0 points close caps). */
function revolve(part, loop, seg, mapFn, color, label = 'revolve') {
  const tris = [];
  const th = (i) => (i / seg) * TAU;
  for (let k = 0; k < loop.length; k += 1) {
    const p = loop[k];
    const q = loop[(k + 1) % loop.length];
    if (Math.abs(p[0]) < 1e-7 && Math.abs(q[0]) < 1e-7) continue;
    for (let i = 0; i < seg; i += 1) {
      const j = (i + 1) % seg;
      const Ai = mapFn(p[0], th(i), p[1]);
      const Aj = mapFn(p[0], th(j), p[1]);
      const Bi = mapFn(q[0], th(i), q[1]);
      const Bj = mapFn(q[0], th(j), q[1]);
      tris.push([Ai, Aj, Bj], [Ai, Bj, Bi]);
    }
  }
  part.solid(tris, color, {}, label);
}

/** Closed tube loop over a closed polyline (rims, braids, vine wraps, rings). */
function closedTube(part, pts, radius, seg, color, label = 'loop', hintFn = null) {
  const n = pts.length;
  let ctr = [0, 0, 0];
  for (const p of pts) ctr = add(ctr, p);
  ctr = mul(ctr, 1 / n);
  const loops = [];
  for (let i = 0; i < n; i += 1) {
    const prev = pts[(i - 1 + n) % n];
    const next = pts[(i + 1) % n];
    const d = norm(sub(next, prev));
    const hint = hintFn ? hintFn(i, pts[i], ctr) : sub(pts[i], ctr);
    let u = sub(hint, mul(d, dot(hint, d)));
    if (len(u) < 1e-6) u = cross(d, [0, 1, 0]);
    u = norm(u);
    const v = norm(cross(d, u));
    const r = typeof radius === 'function' ? radius(i) : radius;
    const row = [];
    for (let k = 0; k < seg; k += 1) {
      const a = (k / seg) * TAU;
      row.push(add(pts[i], add(mul(u, r * Math.cos(a)), mul(v, r * Math.sin(a)))));
    }
    loops.push(row);
  }
  const tris = [];
  for (let i = 0; i < n; i += 1) {
    const A = loops[i];
    const B = loops[(i + 1) % n];
    for (let k = 0; k < seg; k += 1) {
      const k2 = (k + 1) % seg;
      tris.push([A[k], A[k2], B[k2]], [A[k], B[k2], B[k]]);
    }
  }
  part.solid(tris, color, {}, label);
}

/** Ellipse point with x = rx*sin(a), z = -rz*cos(a) (a = 0 -> front -Z, a = +PI/2 -> +X). */
const ell = (rx, rz, a, y = 0) => [rx * Math.sin(a), y, -rz * Math.cos(a)];

/** Bark ridge colour by tube span: alternating faceted ridges. */
const bark = ({ span }) => (span % 3 === 0 ? TIMBER_D : (span % 2 === 0 ? TIMBER : TIMBER_L));
const barkLight = ({ span }) => (span % 2 === 0 ? TIMBER_L : TIMBER);
const mossMix = ({ c }) => ((Math.sin(c[0] * 61 + c[1] * 47 + c[2] * 37) > 0.25) ? MOSS_L : MOSS);

// =============================================================================================
// 1. rootcaller_gauntlet_l — left fist gauntlet (0.30 x 0.36 x 0.32)
// =============================================================================================
function buildGauntletL(lod) {
  const hi = lod === 0;
  const part = new Part('rootcaller_gauntlet_l');
  const glow = new Part('emissive_slot', [0, 0.02, -0.095]);

  // core fist block (timber)
  part.box({ size: [0.185, 0.20, 0.185], bevel: hi ? 0.034 : 0.028, color: TIMBER_D, at: [0, 0.005, 0.012], rot: [4, 0, 2] });

  // wrist cuff: hollow bark band
  const cuffHi = [[0.090, -0.160], [0.124, -0.150], [0.132, -0.095], [0.118, -0.046], [0.096, -0.060], [0.086, -0.120]];
  const cuffLo = [[0.092, -0.162], [0.128, -0.140], [0.124, -0.055], [0.096, -0.058], [0.086, -0.128]];
  revolve(part, hi ? cuffHi : cuffLo, hi ? 10 : 8, (r, th, y) => [r * Math.sin(th), y, r * 0.95 * Math.cos(th)],
    ({ c, n }) => (n[1] > 0.3 ? TIMBER : (Math.abs(n[2]) > 0.55 ? TIMBER_D : TIMBER_L)), 'wrist_cuff');

  // top-back log collar (overlaps cuff top and core)
  revolve(part, hi ? [[0.070, -0.082], [0.112, -0.070], [0.114, -0.040], [0.072, -0.035]]
    : [[0.072, -0.084], [0.114, -0.066], [0.074, -0.036]], hi ? 10 : 8,
  (r, th, y) => [r * Math.sin(th), y, r * 0.92 * Math.cos(th)], barkLight, 'cuff_lip');

  // knuckle slab: weathered stone across front-top
  part.box({
    size: [0.232, 0.092, 0.086], bevel: hi ? 0.022 : 0.018, at: [0.0, 0.105, -0.082], rot: [-14, 0, 1],
    color: ({ c, n }) => (n[1] > 0.45 ? STONE_L : (n[2] < -0.45 ? STONE : STONE_D)),
  });
  // four stone knuckle teeth on the front face
  const teeth = [-0.084, -0.028, 0.028, 0.084];
  const toothList = hi ? teeth : [teeth[0], teeth[3]];
  for (const tx of toothList) {
    part.box({ size: [hi ? 0.042 : 0.05, hi ? 0.052 : 0.048, 0.05], bevel: hi ? 0.012 : 0, color: tx < 0 ? STONE_L : STONE,
      at: [tx, 0.092, -0.142], rot: [-14, 0, (tx > 0 ? 2 : -2)] });
  }

  // layered bark plates on back of hand (+Z)
  const plates = [
    { size: [0.172, 0.056, 0.135], at: [0.0, 0.140, 0.040], rot: [16, 0, -3], col: TIMBER_L },
    { size: [0.198, 0.052, 0.110], at: [0.0, 0.060, 0.088], rot: [-8, 0, 4], col: TIMBER },
    { size: [0.170, 0.050, 0.090], at: [0.004, -0.028, 0.098], rot: [-20, 0, -3], col: TIMBER_D },
  ];
  for (const [i, p] of plates.entries()) {
    if (!hi && i === 2) continue;
    part.box({ size: p.size, bevel: hi ? 0.016 : 0, color: p.col, at: p.at, rot: p.rot });
  }
  // side bark guards (-X outer, +X inner)
  part.box({ size: [0.050, 0.155, 0.145], bevel: hi ? 0.014 : 0.010, color: TIMBER, at: [-0.108, 0.005, 0.008], rot: [0, 5, 6] });
  part.box({ size: [0.046, 0.140, 0.130], bevel: hi ? 0.012 : 0.010, color: TIMBER_L, at: [0.108, 0.010, 0.010], rot: [0, -6, -5] });
  // stone brace on the left side (outer)
  part.box({ size: [0.042, 0.105, 0.105], bevel: hi ? 0.012 : 0, color: STONE_D, at: [-0.120, -0.015, -0.018], rot: [0, -8, 8] });

  // vine wrap around wrist (closed tube, undulating)
  const vineN = hi ? 16 : 9;
  const vinePts = [];
  for (let i = 0; i < vineN; i += 1) {
    const a = (i / vineN) * TAU;
    const y = -0.106 + 0.034 * Math.sin(2 * a + 0.4);
    vinePts.push([0.134 * Math.sin(a) + 0.005, y, 0.126 * Math.cos(a)]);
  }
  closedTube(part, vinePts, 0.016, 4, ({ span }) => (span % 2 ? TIMBER_L : TIMBER), 'wrist_vine', () => [0, 1, 0]);
  if (hi) {
    // second thinner vine strand with a knot at the front
    const p2 = [];
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * TAU;
      p2.push([0.130 * Math.sin(a), -0.132 + 0.016 * Math.sin(2 * a + 1.9), 0.124 * Math.cos(a) + 0.002]);
    }
    closedTube(part, p2, 0.011, 4, ({ span }) => (span % 2 ? TIMBER : TIMBER_D), 'wrist_vine_b', () => [0, 1, 0]);
  }
  part.ico({ r: hi ? 0.022 : 0.020, detail: 0, color: TIMBER_L, at: [0.020, -0.116, -0.126] });

  // root curl gripping the top-outer corner
  part.tube({
    points: [[0.100, 0.010, 0.045], [0.136, 0.068, 0.035], [0.132, 0.128, 0.010], [0.100, 0.142, -0.012], [0.084, 0.112, -0.022]],
    radii: [0.022, 0.020, 0.017, 0.013, 0.007], seg: hi ? 5 : 4, color: bark, label: 'root_curl',
  });

  // moss tuft on top-back
  const mossPads = hi
    ? [[-0.045, 0.176, 0.038, 0.038, 1.25, 0.70, 1.0], [0.012, 0.182, 0.052, 0.030, 1.15, 0.65, 0.95], [0.050, 0.172, 0.024, 0.022, 1.0, 0.65, 1.0]]
    : [[-0.020, 0.180, 0.046, 0.048, 1.30, 0.62, 1.0]];
  for (const [mx, my, mz, mr, sx, sy, sz] of mossPads) {
    part.ico({ r: mr, detail: 0, scale: [sx, sy, sz], color: mossMix, at: [mx, my, mz] });
  }

  // glowing root-green seam under the knuckle slab (emissive_slot child)
  glow.box({ size: [0.148, 0.024, 0.042], bevel: 0.006, color: GREEN, at: [0.0, 0.022, -0.100], rot: [-10, 0, 2] });
  if (hi) {
    glow.box({ size: [0.050, 0.020, 0.036], bevel: 0.005, color: GREEN_L, at: [0.092, 0.012, -0.078], rot: [-6, 28, 14] });
  }
  glow.box({ size: [0.062, 0.020, 0.036], bevel: 0.005, color: GREEN_D, at: [-0.070, 0.030, -0.092], rot: [-10, 0, -5] });

  return [part, glow];
}

// =============================================================================================
// 2. rootcaller_gauntlet_r — right fist gauntlet, mirrored family + asymmetric stone / thicker vine
// =============================================================================================
function buildGauntletR(lod) {
  const hi = lod === 0;
  const part = new Part('rootcaller_gauntlet_r');
  const glow = new Part('emissive_slot', [0.0, 0.02, -0.098]);

  // core fist block (mirror tilt)
  part.box({ size: [0.185, 0.20, 0.185], bevel: hi ? 0.034 : 0.028, color: TIMBER_D, at: [0, 0.005, 0.012], rot: [4, 0, -2] });

  // wrist cuff: hollow bark band (slightly taller on outer side)
  const cuffHi = [[0.090, -0.160], [0.126, -0.148], [0.134, -0.090], [0.120, -0.044], [0.096, -0.060], [0.086, -0.120]];
  const cuffLo = [[0.092, -0.162], [0.130, -0.138], [0.126, -0.052], [0.096, -0.058], [0.086, -0.128]];
  revolve(part, hi ? cuffHi : cuffLo, hi ? 10 : 8, (r, th, y) => [r * Math.sin(th), y, r * 0.95 * Math.cos(th)],
    ({ c, n }) => (n[1] > 0.3 ? TIMBER : (Math.abs(n[2]) > 0.55 ? TIMBER_D : TIMBER_L)), 'wrist_cuff');
  revolve(part, hi ? [[0.070, -0.080], [0.114, -0.068], [0.116, -0.036], [0.072, -0.032]]
    : [[0.072, -0.082], [0.116, -0.064], [0.074, -0.034]], hi ? 10 : 8,
  (r, th, y) => [r * Math.sin(th), y, r * 0.92 * Math.cos(th)], barkLight, 'cuff_lip');

  // TWO stacked stone plates on top (different arrangement from L)
  part.box({
    size: [0.220, 0.070, 0.150], bevel: hi ? 0.020 : 0, at: [0.0, 0.108, -0.018], rot: [-10, 0, -2],
    color: ({ c, n }) => (n[1] > 0.45 ? STONE_L : (n[2] < -0.45 ? STONE : STONE_D)),
  });
  part.box({
    size: [0.170, 0.058, 0.108], bevel: hi ? 0.018 : 0, at: [0.004, 0.156, -0.060], rot: [-22, 0, 3],
    color: ({ c, n }) => (n[1] > 0.4 ? STONE_L : STONE),
  });
  // twin stone knuckle blocks on front face (gap between them shows glow)
  for (const tx of (hi ? [-0.058, 0.058] : [-0.056, 0.056])) {
    part.box({ size: [0.082, 0.070, 0.062], bevel: hi ? 0.014 : 0, color: tx < 0 ? STONE : STONE_L, at: [tx, 0.104, -0.140], rot: [-16, 0, tx < 0 ? -3 : 3] });
  }

  // layered bark plates on back of hand (+Z)
  const plates = [
    { size: [0.176, 0.054, 0.130], at: [0.0, 0.138, 0.045], rot: [16, 0, 3], col: TIMBER_L },
    { size: [0.200, 0.052, 0.110], at: [0.0, 0.058, 0.090], rot: [-8, 0, -4], col: TIMBER },
    { size: [0.168, 0.050, 0.090], at: [-0.004, -0.030, 0.098], rot: [-20, 0, 3], col: TIMBER_D },
  ];
  for (const [i, p] of plates.entries()) {
    if (!hi && i === 2) continue;
    part.box({ size: p.size, bevel: hi ? 0.016 : 0, color: p.col, at: p.at, rot: p.rot });
  }
  part.box({ size: [0.050, 0.155, 0.145], bevel: hi ? 0.014 : 0.010, color: TIMBER, at: [0.108, 0.005, 0.008], rot: [0, -5, -6] });
  part.box({ size: [0.046, 0.140, 0.130], bevel: hi ? 0.012 : 0.010, color: TIMBER_L, at: [-0.108, 0.010, 0.010], rot: [0, 6, 5] });
  // stone brace on the right side (mirrored outer side)
  part.box({ size: [0.042, 0.105, 0.105], bevel: hi ? 0.012 : 0, color: STONE_D, at: [0.120, -0.015, -0.018], rot: [0, 8, -8] });
  // brass stud on the upper plate
  part.ico({ r: hi ? 0.016 : 0.014, detail: 0, color: BRASS, at: [0.070, 0.176, -0.072] });

  // THICKER root vine wrap around wrist (asymmetry)
  const vineN = hi ? 16 : 9;
  const vinePts = [];
  for (let i = 0; i < vineN; i += 1) {
    const a = (i / vineN) * TAU;
    const y = -0.100 + 0.036 * Math.sin(2 * a + 2.6);
    vinePts.push([0.136 * Math.sin(a) - 0.004, y, 0.128 * Math.cos(a)]);
  }
  closedTube(part, vinePts, 0.021, 4, ({ span }) => (span % 2 ? TIMBER : TIMBER_D), 'wrist_vine_thick', () => [0, 1, 0]);
  if (hi) {
    const p2 = [];
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * TAU;
      p2.push([0.132 * Math.sin(a), -0.130 + 0.015 * Math.sin(2 * a + 4.0), 0.125 * Math.cos(a)]);
    }
    closedTube(part, p2, 0.013, 4, ({ span }) => (span % 2 ? TIMBER_L : TIMBER), 'wrist_vine_b', () => [0, 1, 0]);
  }
  part.ico({ r: hi ? 0.026 : 0.022, detail: 0, color: TIMBER_L, at: [-0.028, -0.106, -0.128] });

  // root curl gripping the top-inner corner (mirrored -X)
  part.tube({
    points: [[-0.100, 0.010, 0.045], [-0.136, 0.068, 0.035], [-0.132, 0.126, 0.010], [-0.100, 0.140, -0.012], [-0.084, 0.112, -0.022]],
    radii: [0.022, 0.020, 0.017, 0.013, 0.007], seg: hi ? 5 : 4, color: bark, label: 'root_curl',
  });

  // moss tuft on top-back (different corner: +X side)
  const mossPads = hi
    ? [[0.052, 0.176, 0.036, 0.038, 1.25, 0.70, 1.0], [-0.008, 0.184, 0.050, 0.030, 1.15, 0.65, 0.95], [-0.048, 0.170, 0.022, 0.022, 1.0, 0.65, 1.0]]
    : [[0.024, 0.182, 0.044, 0.048, 1.30, 0.62, 1.0]];
  for (const [mx, my, mz, mr, sx, sy, sz] of mossPads) {
    part.ico({ r: mr, detail: 0, scale: [sx, sy, sz], color: mossMix, at: [mx, my, mz] });
  }

  // glowing root-green seam in the gap between the twin knuckle blocks (emissive_slot child)
  glow.box({ size: [0.034, 0.146, 0.044], bevel: 0.007, color: GREEN, at: [0.0, 0.058, -0.106], rot: [-8, 0, 0] });
  if (hi) glow.box({ size: [0.078, 0.022, 0.038], bevel: 0.006, color: GREEN_L, at: [-0.026, -0.020, -0.100], rot: [-8, 0, -26] });
  glow.box({ size: [0.052, 0.020, 0.036], bevel: 0.005, color: GREEN_D, at: [0.036, -0.048, -0.092], rot: [-8, 0, 22] });

  return [part, glow];
}

// =============================================================================================
// 3. rootcaller_root_pauldron — right shoulder (0.55 x 0.52 x 0.42)
// =============================================================================================
function buildPauldron(lod) {
  const hi = lod === 0;
  const part = new Part('rootcaller_root_pauldron');

  // weathered stone core
  part.ico({
    r: 0.158, detail: hi ? 1 : 0, at: [-0.11, 0.045, 0.0], scale: [1.05, 0.95, 0.92],
    color: ({ c, n }) => (n[1] > 0.35 ? STONE_L : (n[1] < -0.30 ? STONE_D : STONE)),
  });
  // bark shoulder cap at the socket side (+X)
  part.box({ size: [0.14, 0.20, 0.22], bevel: hi ? 0.036 : 0.030, color: TIMBER, at: [0.082, 0.005, 0.006], rot: [-4, -8, 4] });
  // shoulder mounting cuff ring (around X)
  if (hi) {
    const cuffPts = [];
    for (let i = 0; i < 10; i += 1) {
      const a = (i / 10) * TAU;
      cuffPts.push([0.090 + 0.008 * Math.cos(a), 0.00 + 0.088 * Math.sin(a), 0.095 * Math.cos(a)]);
    }
    closedTube(part, cuffPts, 0.020, 4, ({ span }) => (span % 2 ? TIMBER_L : TIMBER), 'shoulder_cuff', () => [1, 0, 0]);
  }

  // root cage: wrapped crossing arcs (timber)
  const arcs = [
    { pts: [[0.04, 0.105, -0.07], [-0.05, 0.195, -0.115], [-0.17, 0.195, -0.09], [-0.26, 0.10, -0.04], [-0.285, 0.005, 0.0]], radii: [0.032, 0.036, 0.034, 0.029, 0.024] },
    { pts: [[0.03, 0.085, 0.09], [-0.06, 0.180, 0.125], [-0.18, 0.170, 0.105], [-0.26, 0.065, 0.06], [-0.275, -0.02, 0.01]], radii: [0.032, 0.036, 0.033, 0.028, 0.022] },
    { pts: [[0.025, -0.060, -0.07], [-0.08, -0.125, -0.075], [-0.19, -0.105, -0.06], [-0.26, -0.04, -0.03]], radii: [0.030, 0.033, 0.030, 0.022] },
    { pts: [[0.025, -0.060, 0.08], [-0.09, -0.130, 0.07], [-0.20, -0.105, 0.05], [-0.27, -0.03, 0.02]], radii: [0.030, 0.033, 0.030, 0.022] },
  ];
  for (const [i, a] of arcs.entries()) {
    if (!hi && i === 3) continue;
    part.tube({ points: a.pts, radii: a.radii, seg: hi ? 5 : 4, color: bark, label: `cage_${i}` });
  }
  // vertical root hoop around the stone core (closed tube in YZ plane at x ~ -0.11)
  const hoopN = hi ? 12 : 8;
  const hoopPts = [];
  for (let i = 0; i < hoopN; i += 1) {
    const a = (i / hoopN) * TAU;
    hoopPts.push([-0.11 + 0.02 * Math.cos(a * 2), 0.045 + 0.140 * Math.sin(a), 0.180 * Math.cos(a)]);
  }
  closedTube(part, hoopPts, 0.028, hi ? 5 : 4, bark, 'root_hoop', () => [1, 0, 0]);

  // 2 short carved antler prongs rising up/out (bone/linen tone)
  const antler = ({ span }) => (span >= 2 ? LINEN : LINEN_D);
  part.tube({ points: [[-0.10, 0.165, 0.050], [-0.13, 0.245, 0.068], [-0.152, 0.310, 0.060], [-0.168, 0.355, 0.040]],
    radii: [0.032, 0.027, 0.021, 0.007], seg: hi ? 5 : 4, color: antler, label: 'antler_a' });
  if (hi) {
    part.tube({ points: [[-0.138, 0.262, 0.063], [-0.105, 0.308, 0.078], [-0.088, 0.338, 0.080]],
      radii: [0.019, 0.014, 0.005], seg: 4, color: antler, label: 'antler_a_fork' });
  }
  part.tube({ points: [[-0.215, 0.100, -0.020], [-0.262, 0.180, -0.040], [-0.292, 0.250, -0.052], [-0.305, 0.292, -0.050]],
    radii: [0.027, 0.023, 0.017, 0.006], seg: hi ? 5 : 4, color: antler, label: 'antler_b' });

  // root tendril curling toward -X (strong gesture)
  part.tube({
    points: [[-0.265, -0.020, 0.000], [-0.315, -0.030, -0.010], [-0.350, -0.010, 0.000], [-0.358, 0.030, 0.010],
      [-0.335, 0.055, 0.016], [-0.305, 0.042, 0.020], [-0.298, 0.016, 0.020], [-0.312, 0.004, 0.018]],
    radii: [0.023, 0.021, 0.018, 0.015, 0.012, 0.009, 0.006, 0.003], seg: hi ? 5 : 4, color: bark, label: 'tendril_curl',
  });
  if (hi) {
    // small side rootlet
    part.tube({ points: [[-0.285, 0.060, 0.020], [-0.305, 0.095, 0.030], [-0.330, 0.108, 0.030]], radii: [0.018, 0.013, 0.005], seg: 4, color: bark, label: 'rootlet' });
    // fork on the second antler prong
    part.tube({ points: [[-0.268, 0.196, -0.042], [-0.244, 0.246, -0.058], [-0.236, 0.276, -0.060]], radii: [0.016, 0.012, 0.004], seg: 4, color: antler, label: 'antler_b_fork' });
    // bark shoulder plate strapped over the cap
    part.box({ size: [0.060, 0.150, 0.180], bevel: 0.014, color: TIMBER_L, at: [0.128, 0.012, 0.0], rot: [-4, -10, 6] });
    // cracked stone slab edge poking through the cage on the lower-left
    part.box({ size: [0.070, 0.055, 0.090], bevel: 0.012, color: STONE_L, at: [-0.215, 0.135, 0.020], rot: [10, -14, 22] });
    // extra moss cushion on the upper-left rim
    part.ico({ r: 0.026, detail: 0, scale: [1.15, 0.55, 0.95], color: MOSS_D, at: [-0.250, 0.098, 0.045] });
    // lower rootlet tying hoop to the socket
    part.tube({ points: [[0.050, -0.055, 0.070], [0.020, -0.095, 0.105], [-0.030, -0.105, 0.135]], radii: [0.022, 0.017, 0.008], seg: 5, color: bark, label: 'rootlet_b' });
  }

  // moss strips on top
  const mossPads = hi
    ? [[-0.100, 0.222, 0.015, 0.046, 1.30, 0.50, 0.95], [-0.165, 0.212, -0.082, 0.036, 1.25, 0.50, 0.90],
       [-0.040, 0.212, -0.112, 0.032, 1.10, 0.52, 0.95], [-0.170, 0.190, 0.100, 0.030, 1.20, 0.52, 0.90]]
    : [[-0.100, 0.222, 0.015, 0.050, 1.35, 0.50, 0.95], [-0.165, 0.212, -0.082, 0.038, 1.25, 0.50, 0.90]];
  for (const [mx, my, mz, mr, sx, sy, sz] of mossPads) {
    part.ico({ r: mr, detail: 0, scale: [sx, sy, sz], color: mossMix, at: [mx, my, mz] });
  }
  // small moss cushions on the hoop sides
  part.ico({ r: hi ? 0.030 : 0.026, detail: 0, scale: [1.0, 0.8, 0.7], color: MOSS_D, at: [-0.135, 0.045, 0.192] });

  return [part];
}

// =============================================================================================
// 4. rootcaller_seed_pod_belt — waist ring + 3 hanging pods (0.50 x 0.22 x 0.46)
// =============================================================================================
function buildSeedPodBelt(lod) {
  const hi = lod === 0;
  const part = new Part('rootcaller_seed_pod_belt');
  const glow = new Part('emissive_slot', [-0.098, -0.076, -0.210]);

  const RX = 0.228, RZ = 0.195, CY = 0.020;
  // woven root band around Y
  const bandHi = [[0.945, -0.044], [1.030, -0.036], [1.048, 0.0], [1.030, 0.036], [0.945, 0.044]];
  const bandLo = [[0.945, -0.044], [1.048, -0.026], [1.048, 0.026], [0.945, 0.044]];
  revolve(part, hi ? bandHi : bandLo, hi ? 22 : 14, (r, th, y) => {
    const w = 0.005 * Math.sin(3 * th + 0.5);
    return [RX * r * Math.sin(th), CY + y + w, RZ * r * Math.cos(th)];
  }, ({ c, n }) => {
    const a = Math.atan2(c[0] / RX, c[2] / RZ);
    const sec = Math.floor((a + Math.PI) / TAU * 11);
    if (n[1] > 0.4) return (sec % 2 ? TIMBER_L : TIMBER);
    if (n[1] < -0.4) return TIMBER_D;
    return (sec % 3 === 0 ? TIMBER_D : (sec % 2 ? TIMBER : TIMBER_L));
  }, 'belt_band');

  // braided vine strands wrapping the band
  const braid = (phase, rad, N, seg, col) => {
    const pts = [];
    for (let i = 0; i < N; i += 1) {
      const a = (i / N) * TAU;
      const y = CY + 0.021 * Math.sin(5 * a + phase);
      const rr = 1.030 + 0.030 * Math.cos(5 * a + phase);
      pts.push([RX * rr * Math.sin(a), y, RZ * rr * Math.cos(a)]);
    }
    closedTube(part, pts, rad, seg, col, `vine_braid_${phase}`, () => [0, 1, 0]);
  };
  braid(0.3, 0.014, hi ? 36 : 18, 4, ({ span }) => (span % 2 ? TIMBER_L : TIMBER));
  if (hi) braid(0.3 + Math.PI, 0.013, 36, 4, ({ span }) => (span % 2 ? TIMBER : TIMBER_D));

  // brass buckle-shaped stone disc at front (-Z)
  const discPoly = Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * TAU + 0.15;
    return [0.066 * Math.cos(a), 0.070 * Math.sin(a)];
  });
  part.extrude({ poly: discPoly, depth: 0.040, bevel: hi ? 0.010 : 0.006, at: [0.0, CY, -RZ * 1.036 - 0.010], color: ({ n }) => (n[2] < -0.5 ? STONE_L : (n[2] > 0.5 ? STONE_D : STONE)) });
  const bossPoly = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * TAU + 0.3;
    return [0.036 * Math.cos(a), 0.038 * Math.sin(a)];
  });
  part.extrude({ poly: bossPoly, depth: 0.022, bevel: hi ? 0.005 : 0, at: [0.0, CY, -RZ * 1.036 - 0.034], color: ({ n }) => (n[2] < -0.5 ? BRASS_L : BRASS) });
  part.ico({ r: hi ? 0.015 : 0.014, detail: 0, color: BRASS_D, at: [0.0, CY, -RZ * 1.036 - 0.046] });

  // pods
  const podLathe = (px, py, pz, s, split, seedSide, mossCap) => {
    const top = hi
      ? [[0, 0.018 * s], [0.038 * s, 0.010 * s], [0.038 * s, 0.028 * s], [0.026 * s, 0.050 * s], [0, 0.062 * s]]
      : [[0, 0.016 * s], [0.040 * s, 0.010 * s], [0.032 * s, 0.044 * s], [0, 0.062 * s]];
    const bot = hi
      ? [[0, -0.062 * s], [0.030 * s, -0.054 * s], [0.043 * s, -0.032 * s], [0.040 * s, -0.014 * s], [0, -0.016 * s]]
      : [[0, -0.062 * s], [0.040 * s, -0.042 * s], [0.040 * s, -0.014 * s], [0, -0.016 * s]];
    const col = ({ c, n }) => {
      const rr = Math.hypot(c[0] - px, c[2] - pz);
      if (n[1] > 0.55) return MOSS_D;
      if (rr > 0.033 * s) return TIMBER;
      return (Math.sin(Math.atan2(c[0] - px, c[2] - pz) * 5 + 0.6) > 0.2 ? TIMBER_L : TIMBER);
    };
    const map = (r, th, y) => [px + r * Math.sin(th), py + y, pz + r * Math.cos(th)];
    if (split) {
      revolve(part, top, hi ? 8 : 6, map, col, 'pod_split_top');
      revolve(part, bot, hi ? 8 : 6, map, col, 'pod_split_bot');
      // glowing seed cluster inside the gap (emissive_slot)
      glow.ico({ r: 0.023 * s, detail: 0, color: GREEN, at: [px, py - 0.002, pz] });
      glow.ico({ r: 0.013 * s, detail: 0, color: GREEN_L, at: [px + 0.018 * seedSide, py + 0.010, pz - 0.014] });
    } else {
      const full = hi
        ? [[0, -0.062 * s], [0.028 * s, -0.054 * s], [0.042 * s, -0.032 * s], [0.040 * s, -0.006 * s], [0.030 * s, 0.034 * s], [0, 0.062 * s]]
        : [[0, -0.062 * s], [0.038 * s, -0.040 * s], [0.040 * s, -0.004 * s], [0, 0.062 * s]];
      revolve(part, full, hi ? 8 : 6, map, col, 'pod_closed');
    }
    // moss cap cushion on pod top
    part.ico({ r: 0.020 * s, detail: 0, scale: [1.25, 0.55, 1.25], color: mossCap ? MOSS_L : MOSS, at: [px, py + 0.060 * s, pz] });
    // hanging vine cord from belt to pod
    const beltY = CY - 0.030;
    part.tube({ points: [[px * 0.94, beltY, pz * 0.94], [px * 0.98, py + 0.080 * s, pz * 0.98], [px, py + 0.056 * s, pz]],
      radii: [0.010, 0.009, 0.008], seg: hi ? 5 : 4, color: bark, label: 'pod_cord' });
  };
  podLathe(-0.098, -0.076, -0.210, 1.0, true, -1, false);  // split pod front-left
  podLathe(0.086, -0.070, -0.196, 0.92, false, 1, true);   // closed pod front-right
  podLathe(0.216, -0.064, -0.056, 0.88, false, 1, false);  // closed pod right side

  // vine loop hooks linking belt to pods (small decorative curl on LOD0)
  if (hi) {
    part.tube({ points: [[-0.070, CY - 0.044, -0.192], [-0.088, CY - 0.070, -0.212], [-0.112, CY - 0.064, -0.222], [-0.128, CY - 0.044, -0.212]],
      radii: [0.012, 0.011, 0.009, 0.006], seg: 4, color: barkLight, label: 'pod_hook_l' });
  }

  // 2 small leaf sprigs (linen leaf ties + moss leaves) on left/back-left
  const leafPolyS = [[0, 0], [-0.020, 0.011], [-0.026, 0.032], [-0.010, 0.058], [0.006, 0.032], [0.012, 0.011]];
  const places = hi
    ? [[-0.198, CY + 0.036, 0.060, 0.010, [-12, 52, 62], MOSS_L, MOSS],
       [0.170, CY + 0.036, 0.130, 0.010, [12, -150, -62], MOSS, MOSS_L]]
    : [[-0.198, CY + 0.036, 0.060, 0.010, [-12, 52, 62], MOSS_L, MOSS]];
  for (const [lx, ly, lz, dp, rot, c1, c2] of places) {
    part.extrude({ poly: leafPolyS, depth: dp, bevel: hi ? 0.002 : 0, color: ({ c }) => (c[1] > 0.026 ? c1 : c2), at: [lx, ly, lz], rot });
    // linen tie band around the leaf sprig base
    part.box({ size: [0.030, 0.012, 0.022], bevel: 0, color: LINEN_D, at: [lx + 0.002, ly + 0.004, lz], rot });
  }

  // linen wrap bands at back-left and right
  if (hi) {
    for (const a of [2.35, -1.15]) {
      const p0 = [RX * Math.sin(a), CY, RZ * Math.cos(a)];
      part.box({ size: [0.052, 0.086, 0.022], bevel: 0.004, color: LINEN_D, at: [p0[0] * 0.96, CY, p0[2] * 0.96], rot: [0, (a * 180) / Math.PI, 4] });
    }
  }

  return [part, glow];
}

// =============================================================================================
// 5. rootcaller_thorn_crown — head crown band (0.28 x 0.20 x 0.28)
// =============================================================================================
function buildThornCrown(lod) {
  const hi = lod === 0;
  const part = new Part('rootcaller_thorn_crown');
  const RX = 0.108, RZ = 0.112, CY = 0.006;

  // two twisted thorn-branch strands around the head
  const strand = (phase, N, seg, rad, col, label) => {
    const pts = [];
    for (let i = 0; i < N; i += 1) {
      const a = (i / N) * TAU;
      const rr = 1 + 0.045 * Math.cos(4 * a + phase);
      const y = CY + 0.017 * Math.sin(4 * a + phase);
      pts.push([RX * rr * Math.sin(a), y, RZ * rr * Math.cos(a)]);
    }
    closedTube(part, pts, rad, seg, col, label, () => [0, 1, 0]);
  };
  const N = hi ? 20 : 12;
  strand(0, N, 4, 0.013, bark, 'strand_a');
  strand(Math.PI, N, 4, 0.013, ({ span }) => (span % 2 ? TIMBER : TIMBER_D), 'strand_b');

  // rising antler/thorns (one broken)
  const thorn = (a, h, lean, rad, seg, nub) => {
    const base = ell(RX * 1.02, RZ * 1.02, a, CY);
    const out = [Math.sin(a), 0, Math.cos(a)];
    const pts = [
      [base[0] - out[0] * 0.006, CY - 0.014, base[2] - out[2] * 0.006],
      [base[0] + out[0] * lean * 0.35, CY + h * 0.36, base[2] + out[2] * lean * 0.35],
      [base[0] + out[0] * lean * 0.80, CY + h * 0.72, base[2] + out[2] * lean * 0.80],
      [base[0] + out[0] * lean, CY + h, base[2] + out[2] * lean],
    ];
    const radii = [rad, rad * 0.82, rad * 0.60, rad * 0.22];
    part.tube({ points: pts, radii, seg, color: ({ span }) => (span >= 2 ? LINEN : LINEN_D), label: 'thorn' });
    if (nub) {
      const mid = pts[1];
      part.tube({ points: [mid, [mid[0] - out[2] * 0.032, mid[1] + h * 0.24, mid[2] + out[0] * 0.032], [mid[0] - out[2] * 0.050, mid[1] + h * 0.38, mid[2] + out[0] * 0.050]],
        radii: [rad * 0.55, rad * 0.42, rad * 0.16], seg: hi ? 4 : 4, color: LINEN, label: 'thorn_nub' });
    }
  };
  const tSeg = hi ? 5 : 4;
  thorn(0.16, 0.146, 0.024, 0.022, tSeg, true);
  thorn(1.12, 0.120, 0.036, 0.020, tSeg, hi);
  thorn(2.25, 0.096, 0.034, 0.019, tSeg, false);
  thorn(3.55, 0.134, 0.026, 0.021, tSeg, hi);
  thorn(4.72, 0.100, 0.036, 0.020, tSeg, false);
  // broken thorn: blunt stub (front-left)
  {
    const base = ell(RX * 1.02, RZ * 1.02, 5.62, CY);
    part.tube({ points: [[base[0] * 0.94, CY - 0.014, base[2] * 0.94], [base[0] * 1.04, CY + 0.022, base[2] * 1.04], [base[0] * 1.08, CY + 0.044, base[2] * 1.08]],
      radii: [0.021, 0.019, 0.015], seg: hi ? 5 : 4, color: ({ span }) => (span ? LINEN : LINEN_D), label: 'broken_thorn' });
  }

  // 3 linen leaf ties around the band with hanging tails
  const tieAngles = hi ? [0.62, 2.72, 4.12] : [0.62, 2.72];
  const leafPoly = [[0, 0], [-0.020, -0.008], [-0.026, -0.026], [-0.008, -0.044], [0.012, -0.028], [0.016, -0.010]];
  for (const [i, a] of tieAngles.entries()) {
    const p = ell(RX * 1.06, RZ * 1.06, a, CY);
    const yaw = (a * 180) / Math.PI;
    part.box({ size: [0.044, 0.034, 0.020], bevel: hi ? 0.004 : 0, color: LINEN, at: [p[0], CY, p[2]], rot: [0, yaw, 0] });
    if (hi || i === 0) {
      // linen leaf tie tail hanging from the knot (outward + down)
      const out = [Math.sin(a), 0, Math.cos(a)];
      part.extrude({ poly: leafPoly, depth: 0.008, bevel: hi ? 0.002 : 0, color: ({ c }) => (c[1] < -0.024 ? LINEN_D : LINEN_L),
        at: [p[0] + out[0] * 0.012, CY - 0.008, p[2] + out[2] * 0.012], rot: [0, yaw, 34] });
    }
  }

  // small moss tuft on the back-left of the band
  part.ico({ r: hi ? 0.030 : 0.032, detail: 0, scale: [1.25, 0.62, 0.95], color: mossMix, at: [-0.066, CY + 0.033, 0.086] });
  if (hi) part.ico({ r: 0.021, detail: 0, scale: [1.1, 0.62, 1.0], color: MOSS_D, at: [-0.088, CY + 0.024, 0.064] });

  return [part];
}

// =============================================================================================
// 6. rootcaller_stone_bracer — left forearm (0.22 x 0.30 x 0.24)
// =============================================================================================
function buildStoneBracer(lod) {
  const hi = lod === 0;
  const part = new Part('rootcaller_stone_bracer');

  // forearm bark sleeve (hollow band around Y)
  const sleeveHi = [[0.90, -0.150], [1.06, -0.138], [1.08, -0.040], [1.05, 0.060], [1.03, 0.128], [0.90, 0.140]];
  const sleeveLo = [[0.90, -0.150], [1.07, -0.120], [1.06, 0.040], [1.02, 0.132], [0.90, 0.140]];
  revolve(part, hi ? sleeveHi : sleeveLo, hi ? 12 : 8, (r, th, y) => [0.070 * r * Math.sin(th), y, 0.078 * r * Math.cos(th)],
    ({ c, n }) => {
      const sec = Math.floor((Math.atan2(c[0], c[2]) + Math.PI) / TAU * 10);
      if (n[1] > 0.35) return (sec % 2 ? TIMBER : TIMBER_L);
      return (sec % 2 ? TIMBER_D : TIMBER);
    }, 'forearm_sleeve');
  // linen under-wrap peeking at wrist
  if (hi) {
    revolve(part, [[0.86, -0.118], [1.04, -0.106], [1.05, -0.082], [0.86, -0.074]], 12,
      (r, th, y) => [0.071 * r * Math.sin(th), y, 0.079 * r * Math.cos(th)], ({ n }) => (n[1] > 0.3 ? LINEN : LINEN_D), 'wrist_wrap');
  }

  // thick mossy stone slab on the outer (+X) side, chipped top corner
  // local x -> world Z, local y -> world Y, local z -> -world X
  const slabPoly = [
    [-0.098, -0.122], [0.056, -0.128], [0.102, -0.072], [0.106, 0.036], [0.090, 0.076],
    [0.048, 0.068], [0.036, 0.102], [0.000, 0.126], [-0.046, 0.128], [-0.100, 0.064], [-0.090, -0.060],
  ];
  const slabBasis = [[0, 0, 1], [0, 1, 0], [-1, 0, 0]];
  part.extrude({
    poly: slabPoly, depth: 0.062, bevel: hi ? 0.012 : 0.008, basis: slabBasis, at: [0.100, 0.002, 0.0],
    color: ({ c, n }) => {
      if (n[2] < -0.5) return (c[1] > 0.03 || c[0] > 0.04) ? STONE_L : STONE; // outer +X face
      if (n[2] > 0.5) return STONE_D; // inner face
      return c[1] > 0.02 ? STONE : STONE_D;
    },
  });
  // lower chipped stone chunk layered on outer face
  part.box({ size: [0.026, 0.085, 0.105], bevel: hi ? 0.010 : 0, color: STONE_D, at: [0.124, -0.060, 0.014], rot: [-6, 0, 6] });


  // 2 brass studs on the slab outer face
  part.ico({ r: hi ? 0.016 : 0.014, detail: 0, color: BRASS, at: [0.130, 0.072, -0.064] });
  part.ico({ r: hi ? 0.016 : 0.014, detail: 0, color: BRASS_L, at: [0.130, -0.022, -0.070] });

  // moss patches on slab outer face
  const mossPads = hi
    ? [[0.132, 0.060, -0.010, 0.040, 0.55, 1.20, 1.00], [0.136, 0.018, 0.052, 0.030, 0.55, 1.00, 1.05],
       [0.132, -0.094, -0.030, 0.024, 0.55, 1.00, 1.05]]
    : [[0.132, 0.040, 0.016, 0.048, 0.55, 1.40, 1.20]];
  for (const [mx, my, mz, mr, sx, sy, sz] of mossPads) {
    part.ico({ r: mr, detail: 0, scale: [sx, sy, sz], color: mossMix, at: [mx, my, mz] });
  }

  // vine straps wrapping around sleeve + slab
  const strap = (yC, tilt, N, seg, rad, col) => {
    const pts = [];
    for (let i = 0; i < N; i += 1) {
      const a = (i / N) * TAU;
      const rr = 1 + 0.03 * Math.sin(3 * a + yC * 40);
      const y = yC + tilt * Math.sin(a + 0.5) + 0.010 * Math.sin(2 * a);
      pts.push([0.040 + 0.096 * rr * Math.sin(a), y, 0.100 * rr * Math.cos(a)]);
    }
    closedTube(part, pts, rad, seg, col, 'vine_strap', () => [0, 1, 0]);
  };
  strap(-0.072, 0.012, hi ? 16 : 8, 4, 0.013, bark);
  strap(0.052, -0.010, hi ? 16 : 8, 4, 0.013, ({ span }) => (span % 2 ? TIMBER_L : TIMBER));
  // knot + loose end on the front (-Z)
  part.ico({ r: hi ? 0.022 : 0.020, detail: 0, color: TIMBER_L, at: [0.032, -0.070, -0.102] });
  if (hi) {
    part.tube({ points: [[0.032, -0.074, -0.100], [0.050, -0.100, -0.108], [0.044, -0.124, -0.100]],
      radii: [0.012, 0.010, 0.006], seg: 4, color: bark, label: 'vine_tail' });
  }

  return [part];
}

// =============================================================================================
// 7. rootcaller_back_roots — back piece (0.75 x 0.70 x 0.28)
// =============================================================================================
function buildBackRoots(lod) {
  const hi = lod === 0;
  const part = new Part('rootcaller_back_roots');

  // bark backplate (jagged shield), front faces -Z, thickness along Z
  const platePoly = [
    [-0.150, -0.195], [-0.180, -0.115], [-0.158, 0.020], [-0.178, 0.115], [-0.100, 0.205],
    [0.000, 0.185], [0.080, 0.210], [0.168, 0.128], [0.152, 0.020], [0.178, -0.095],
    [0.118, -0.185], [0.020, -0.168], [-0.062, -0.202],
  ];
  part.extrude({
    poly: platePoly, depth: 0.100, bevel: hi ? 0.018 : 0.012, at: [0, 0, 0.050],
    color: ({ c, n }) => {
      if (n[2] < -0.5) { // front face (-Z): vertical bark ridges
        const stripe = Math.floor((c[0] + 0.20) / 0.056);
        if (Math.sin(c[0] * 34 + c[1] * 12) > 0.86) return TIMBER_D;
        return (stripe % 2 === 0) ? TIMBER : TIMBER_L;
      }
      if (n[2] > 0.5) {
        const stripe = Math.floor((c[0] + 0.20) / 0.070);
        return (stripe % 2 === 0) ? TIMBER_D : TIMBER;
      }
      return c[1] > 0.0 ? TIMBER : TIMBER_D;
    },
  });
  // overlapping bark ridge slabs on front
  const ridges = [
    { size: [0.075, 0.255, 0.036], at: [-0.070, 0.015, -0.010], rot: [0, 3, 5], col: TIMBER_L },
    { size: [0.080, 0.215, 0.036], at: [0.052, 0.020, -0.010], rot: [0, -4, -4], col: TIMBER },
    { size: [0.060, 0.140, 0.032], at: [-0.004, -0.095, -0.014], rot: [2, 0, 2], col: TIMBER_D },
  ];
  for (const [i, r] of ridges.entries()) {
    if (!hi && i === 2) continue;
    part.box({ size: r.size, bevel: hi ? 0.010 : 0.008, color: r.col, at: r.at, rot: r.rot });
  }

  // 6 thick curling roots sprouting out to both sides and up, sweeping back (+Z)
  const roots = [
    { // R1 big left curl (dominant gesture)
      pts: [[-0.085, 0.115, 0.070], [-0.160, 0.190, 0.100], [-0.245, 0.232, 0.125], [-0.316, 0.188, 0.140],
        [-0.334, 0.112, 0.140], [-0.298, 0.062, 0.130], [-0.253, 0.076, 0.118], [-0.246, 0.118, 0.108], [-0.268, 0.134, 0.100]],
      radii: [0.048, 0.046, 0.042, 0.036, 0.030, 0.024, 0.017, 0.010, 0.005], seg: hi ? 6 : 4,
    },
    { // R2 right upper sweep
      pts: [[0.085, 0.135, 0.070], [0.168, 0.212, 0.110], [0.252, 0.250, 0.148], [0.312, 0.212, 0.185], [0.340, 0.152, 0.212]],
      radii: [0.044, 0.040, 0.034, 0.026, 0.010], seg: hi ? 6 : 4,
    },
    { // R3 right lower root
      pts: [[0.105, -0.105, 0.070], [0.195, -0.158, 0.110], [0.280, -0.152, 0.150], [0.334, -0.108, 0.190], [0.350, -0.052, 0.215]],
      radii: [0.042, 0.038, 0.032, 0.024, 0.008], seg: hi ? 6 : 4,
    },
    { // R4 left lower root
      pts: [[-0.088, -0.125, 0.070], [-0.176, -0.196, 0.110], [-0.260, -0.204, 0.150], [-0.318, -0.160, 0.190]],
      radii: [0.040, 0.036, 0.030, 0.010], seg: hi ? 6 : 4,
    },
    { // R5 top center antler-like root
      pts: [[0.000, 0.160, 0.060], [0.024, 0.238, 0.100], [0.050, 0.302, 0.140], [0.036, 0.342, 0.170]],
      radii: [0.038, 0.032, 0.024, 0.008], seg: hi ? 6 : 4,
    },
    { // R6 bottom center root
      pts: [[0.000, -0.150, 0.060], [-0.020, -0.228, 0.100], [0.020, -0.292, 0.140], [0.072, -0.340, 0.170]],
      radii: [0.036, 0.032, 0.024, 0.008], seg: hi ? 6 : 4,
    },
  ];
  for (const [i, r] of roots.entries()) {
    part.tube({ points: r.pts, radii: r.radii, seg: r.seg, color: bark, label: `root_${i + 1}` });
  }
  // secondary tendril off the big left curl / right root (LOD0 detail)
  if (hi) {
    part.tube({ points: [[-0.236, 0.060, 0.126], [-0.258, 0.024, 0.140], [-0.290, 0.014, 0.150], [-0.306, -0.012, 0.156]],
      radii: [0.022, 0.018, 0.013, 0.006], seg: 5, color: bark, label: 'root_7' });
    part.tube({ points: [[0.212, 0.238, 0.118], [0.238, 0.290, 0.140], [0.276, 0.310, 0.158]],
      radii: [0.020, 0.016, 0.007], seg: 5, color: bark, label: 'root_8' });
  }

  // moss pads on plate and root shoulders
  const mossPads = hi
    ? [[-0.085, 0.105, -0.036, 0.050, 1.20, 0.95, 0.45], [0.075, 0.130, -0.038, 0.042, 1.15, 0.90, 0.45],
       [0.060, -0.110, -0.038, 0.038, 1.15, 0.90, 0.45], [-0.060, -0.040, -0.036, 0.030, 1.0, 1.1, 0.45],
       [0.180, 0.222, 0.098, 0.036, 1.15, 0.85, 0.75]]
    : [[-0.085, 0.105, -0.038, 0.056, 1.25, 0.95, 0.42], [0.075, -0.110, -0.038, 0.046, 1.20, 0.90, 0.42],
       [0.180, 0.222, 0.100, 0.038, 1.15, 0.85, 0.75]];
  for (const [mx, my, mz, mr, sx, sy, sz] of mossPads) {
    part.ico({ r: mr, detail: 0, scale: [sx, sy, sz], color: mossMix, at: [mx, my, mz] });
  }

  // small leaf sprouts between the roots
  const leafPoly = [[0, 0], [-0.016, 0.012], [-0.022, 0.032], [-0.008, 0.056], [0.006, 0.034], [0.010, 0.012]];
  const leaves = hi
    ? [[-0.148, 0.170, 0.092, [-10, 20, 52], MOSS_L], [0.158, 0.196, 0.100, [8, -20, -48], MOSS],
       [0.186, -0.142, 0.095, [0, -25, -118], MOSS_L], [0.012, 0.222, 0.080, [6, 0, 34], MOSS]]
    : [[-0.148, 0.170, 0.092, [-10, 20, 52], MOSS_L], [0.158, 0.196, 0.100, [8, -20, -48], MOSS]];
  for (const [lx, ly, lz, rot, col] of leaves) {
    part.extrude({ poly: leafPoly, depth: hi ? 0.010 : 0.008, bevel: hi ? 0.002 : 0, color: ({ c }) => (c[1] > 0.028 ? col : MOSS_D), at: [lx, ly, lz], rot });
  }

  return [part];
}

// =============================================================================================
// Build / packaging
// =============================================================================================
const DEFS = [
  {
    name: 'rootcaller_gauntlet_l', parts: buildGauntletL, target: [0.30, 0.36, 0.32],
    attach_bone: 'hand_l', attach_offset_m: [0.0, 0.06, -0.02], socket_role: 'gauntlet_l',
    aether_use: "Rootcaller's left fist gauntlet of layered bark plates, a weathered stone knuckle slab and a glowing root-green seam.",
    emissive_slot: true,
  },
  {
    name: 'rootcaller_gauntlet_r', parts: buildGauntletR, target: [0.30, 0.36, 0.32],
    attach_bone: 'hand_r', attach_offset_m: [0.0, 0.06, -0.02], socket_role: 'gauntlet_r',
    aether_use: "Rootcaller's right fist gauntlet with stacked stone plates, a thick vine wrap and a vertical root-green glow seam.",
    emissive_slot: true,
  },
  {
    name: 'rootcaller_root_pauldron', parts: buildPauldron, target: [0.55, 0.52, 0.42],
    attach_bone: 'upperarm_r', attach_offset_m: [0.0, 0.06, 0.0], socket_role: 'pauldron_r',
    aether_use: 'Rootcaller right shoulder pauldron: a root cage wrapped around a stone core with two carved antler prongs and a curling tendril.',
  },
  {
    name: 'rootcaller_seed_pod_belt', parts: buildSeedPodBelt, target: [0.50, 0.22, 0.46],
    attach_bone: 'pelvis', attach_offset_m: [0.0, 0.0, 0.0], socket_role: 'belt',
    aether_use: 'Woven root belt with three hanging seed pods, one split open around a glowing root-green seed, and a brass-bossed stone buckle disc.',
    emissive_slot: true,
  },
  {
    name: 'rootcaller_thorn_crown', parts: buildThornCrown, target: [0.28, 0.20, 0.28],
    attach_bone: 'Head', attach_offset_m: [0.0, 0.10, 0.0], socket_role: 'crown',
    aether_use: 'Twisted thorn-branch crown with rising antler thorns, linen leaf ties, a moss tuft and one broken thorn.',
  },
  {
    name: 'rootcaller_stone_bracer', parts: buildStoneBracer, target: [0.22, 0.30, 0.24],
    attach_bone: 'lowerarm_l', attach_offset_m: [0.06, 0.16, 0.0], socket_role: 'bracer_l',
    aether_use: 'Rootcaller left forearm bracer: a chipped mossy stone slab bound by vine straps and two aged brass studs.',
  },
  {
    name: 'rootcaller_back_roots', parts: buildBackRoots, target: [0.75, 0.70, 0.28],
    attach_bone: 'spine_03', attach_offset_m: [0.0, 0.10, 0.20], socket_role: 'back_roots',
    aether_use: 'Rootcaller bark backplate sprouting six thick curling roots, moss pads and small leaf sprouts.',
  },
];

function pack(rawFile, outDir, idOut, ratio = 1.0) {
  execFileSync(process.execPath, [
    path.join(PIPE, 'lod.mjs'), '--in', rawFile, '--out-dir', outDir, '--id', idOut, '--ratios', String(ratio),
  ], { stdio: 'pipe' });
}

function worldStats(file) {
  const { json } = readGlb(file);
  const nodes = json.nodes ?? [];
  const parent = new Array(nodes.length).fill(-1);
  nodes.forEach((n, i) => (n.children ?? []).forEach((c) => { parent[c] = i; }));
  const off = (i) => { const t = [0, 0, 0]; for (let k = i; k >= 0; k = parent[k]) { const v = nodes[k].translation ?? [0, 0, 0]; t[0] += v[0]; t[1] += v[1]; t[2] += v[2]; } return t; };
  let tris = 0; const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  nodes.forEach((n, i) => {
    if (n.mesh === undefined) return;
    const o = off(i);
    for (const prim of json.meshes[n.mesh].primitives ?? []) {
      tris += Math.round((json.accessors[prim.indices]?.count ?? 0) / 3);
      const acc = json.accessors[prim.attributes.POSITION];
      for (let c = 0; c < 3; c += 1) { min[c] = Math.min(min[c], acc.min[c] + o[c]); max[c] = Math.max(max[c], acc.max[c] + o[c]); }
    }
  });
  return { tris, min, max, size: [0, 1, 2].map((c) => max[c] - min[c]), nodeNames: nodes.map((n) => n.name) };
}

function buildAsset(def) {
  fs.mkdirSync(RAW, { recursive: true });
  const outDir = path.join(OUT, def.name);
  fs.mkdirSync(outDir, { recursive: true });
  const raw0 = path.join(RAW, `${def.name}_raw0.glb`);
  const raw1 = path.join(RAW, `${def.name}_raw1.glb`);
  writeProp(raw0, def.name, def.parts(0));
  writeProp(raw1, def.name, def.parts(1));
  pack(raw0, outDir, def.name);
  const tmp = path.join(RAW, '_lods');
  fs.mkdirSync(tmp, { recursive: true });
  pack(raw1, tmp, `${def.name}_auth1`);
  fs.copyFileSync(path.join(tmp, `${def.name}_auth1_lod0.glb`), path.join(outDir, `${def.name}_lod1.glb`));
  const s0 = worldStats(path.join(outDir, `${def.name}_lod0.glb`));
  const s1 = worldStats(path.join(outDir, `${def.name}_lod1.glb`));
  const meta = {
    attach_bone: def.attach_bone,
    attach_offset_m: def.attach_offset_m,
    socket_role: def.socket_role,
    wave: 1,
    lane: 'W1-B',
    aether_use: def.aether_use,
    tags: ['hero_gear', 'rootcaller'],
  };
  if (def.emissive_slot) {
    const has0 = s0.nodeNames.includes('emissive_slot');
    const has1 = s1.nodeNames.includes('emissive_slot');
    if (has0 && has1) meta.emissive_slot = true;
    else console.warn(`WARN ${def.name}: emissive_slot node missing (lod0=${has0}, lod1=${has1}) — not declared`);
  }
  const sidecar = {
    id: def.name,
    size_m: s0.size.map((v) => Number(v.toFixed(2))),
    place: 'wearable',
    solid: false,
    tris_lod0: s0.tris,
    tris_lod1: s1.tris,
    ...meta,
  };
  fs.writeFileSync(path.join(outDir, `${def.name}.json`), JSON.stringify(sidecar, null, 2) + '\n');
  const dev = def.target.map((t, i) => `${((s0.size[i] / t - 1) * 100).toFixed(1)}%`).join('/');
  console.log(`${def.name}: lod0=${s0.tris} lod1=${s1.tris} (${((s1.tris / s0.tris) * 100).toFixed(1)}%) size=${s0.size.map((v) => v.toFixed(3)).join('x')} target=${def.target.join('x')} dev=${dev} min=[${s0.min.map((v) => v.toFixed(3)).join(',')}] max=[${s0.max.map((v) => v.toFixed(3)).join(',')}]`);
}

const only = process.argv.slice(2);
for (const def of DEFS) {
  if (only.length && !only.includes(def.name)) continue;
  buildAsset(def);
}
