#!/usr/bin/env node
// build_wave3_hero_alt.mjs — Wave 3 lane W3-I (hero_alt_gear): 8 alternate hero wearables.
// Writes authored LOD0 + LOD1 raw GLBs, packs via lod.mjs, writes sidecars into
// aether/assets/models/generated/hero_alt_gear/<name>/.
// Usage: node assets/tools/generated-pipeline/generators/hero_alt_gear/build_wave3_hero_alt.mjs [name ...]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds, rng, DEG, shade, V, norm } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');
const REPO = path.resolve(PIPE, '../../..');
const FOLDER = 'hero_alt_gear';
const RAW = path.join(REPO, '_work/generated_assets', FOLDER, 'raw');
const OUT = path.join(REPO, 'aether/assets/models/generated', FOLDER);

const TAU = Math.PI * 2;
const { add, sub, mul, cross, dot, len } = V;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };

// ---------------------------------------------------------------- shared palette
const TEAL = '#395463';
const TEAL_L = shade(TEAL, 0.20);
const TEAL_D = shade(TEAL, -0.20);
const BRASS = '#B68B46';
const BRASS_L = shade(BRASS, 0.26);
const BRASS_D = shade(BRASS, -0.22);
const LINEN = '#D9C9A8';
const LINEN_D = shade(LINEN, -0.20);
const TIMBER = '#6B4A32';
const TIMBER_D = shade(TIMBER, -0.20);
const TIMBER_L = shade(TIMBER, 0.20);
const MOSS = '#5D744A';
const MOSS_D = shade(MOSS, -0.18);
const MOSS_L = shade(MOSS, 0.18);
const ORANGE_GLOW = '#E0783C'; // sat 0.73 <= 0.76 glow accent (Petrel orange)
const CYAN_GLOW = '#6FD3FF';
const WEB_RED = '#B85548'; // muted web-red cloth (sat 0.61)
const WEB_RED_D = '#96463C';
const WEB_RED_GLOW = '#D94B3D'; // sat 0.72 <= 0.76 glow dot
const RING_TEAL_GLOW = '#47C9B8'; // sat 0.65 <= 0.76
const ROOT_GLOW = '#6FA347';
const MAGENTA_GLOW = '#D94AA8';
const ORANGE_MUTED = '#BE7A4E'; // sat 0.59 non-glow orange stripe
const DARK = '#2A3038';

// ---------------------------------------------------------------- geometry helpers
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
const circMap = (rx = 1, rz = 1) => (r, th, y) => [rx * r * Math.sin(th), y, rz * r * Math.cos(th)];
function latheY(part, loop, seg, color, label = 'lathe', rx = 1, rz = 1) {
  revolve(part, loop, seg, circMap(rx, rz), color, label);
}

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
    let hint = hintFn ? hintFn(i, pts[i], ctr) : sub(pts[i], ctr);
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

function strap(part, points, { width, thick, color, label = 'strap', normalHint = [0, 0, 1] }) {
  const n = points.length;
  const loops = [];
  for (let i = 0; i < n; i += 1) {
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(n - 1, i + 1)];
    const d = norm(sub(next, prev));
    const h = Array.isArray(normalHint[0]) ? normalHint[i] : normalHint;
    let nrm = sub(h, mul(d, dot(h, d)));
    if (len(nrm) < 1e-6) nrm = cross(d, [1, 0, 0]);
    nrm = norm(nrm);
    const side = norm(cross(nrm, d));
    const hw = (typeof width === 'function' ? width(i) : width) / 2;
    const ht = thick / 2;
    const c = [[+hw, +ht], [+hw, -ht], [-hw, -ht], [-hw, +ht]];
    loops.push(c.map(([a, b]) => add(points[i], add(mul(side, a), mul(nrm, b)))));
  }
  const tris = [];
  for (let l = 0; l + 1 < n; l += 1) {
    for (let k = 0; k < 4; k += 1) {
      const k2 = (k + 1) % 4;
      const A = loops[l], B = loops[l + 1];
      tris.push([A[k], A[k2], B[k2]], [A[k], B[k2], B[k]]);
    }
  }
  const cap = (L, flip) => {
    const t1 = [L[0], L[1], L[2]];
    const t2 = [L[0], L[2], L[3]];
    if (flip) tris.push([t1[0], t1[2], t1[1]], [t2[0], t2[2], t2[1]]);
    else tris.push(t1, t2);
  };
  cap(loops[0], true);
  cap(loops[n - 1], false);
  part.solid(tris, color, {}, label);
}

function thickGrid(part, nu, nv, P, thick, color, label = 'panel', offsetSign = 1) {
  const e = 1e-4;
  const O = [], I = [];
  for (let i = 0; i <= nu; i += 1) { O.push([]); I.push([]); }
  for (let i = 0; i <= nu; i += 1) {
    for (let j = 0; j <= nv; j += 1) {
      const u = i / nu, v = j / nv;
      const p = P(u, v);
      const pu1 = P(Math.min(1, u + e), v), pu0 = P(Math.max(0, u - e), v);
      const pv1 = P(u, Math.min(1, v + e)), pv0 = P(u, Math.max(0, v - e));
      let n = cross(sub(pu1, pu0), sub(pv1, pv0));
      n = len(n) > 1e-10 ? norm(n) : [0, 0, -1];
      n = mul(n, offsetSign);
      O[i][j] = add(p, mul(n, thick / 2));
      I[i][j] = sub(p, mul(n, thick / 2));
    }
  }
  const tris = [];
  const q = (a, b, c, d) => { tris.push([a, b, c], [a, c, d]); };
  for (let i = 0; i < nu; i += 1) {
    for (let j = 0; j < nv; j += 1) {
      tris.push([O[i][j], O[i + 1][j], O[i + 1][j + 1]], [O[i][j], O[i + 1][j + 1], O[i][j + 1]]);
      tris.push([I[i][j], I[i][j + 1], I[i + 1][j + 1]], [I[i][j], I[i + 1][j + 1], I[i + 1][j]]);
    }
  }
  for (let i = 0; i < nu; i += 1) {
    q(O[i + 1][0], O[i][0], I[i][0], I[i + 1][0]);
    q(O[i][nv], O[i + 1][nv], I[i + 1][nv], I[i][nv]);
  }
  for (let j = 0; j < nv; j += 1) {
    q(O[0][j], O[0][j + 1], I[0][j + 1], I[0][j]);
    q(O[nu][j + 1], O[nu][j], I[nu][j], I[nu][j + 1]);
  }
  part.solid(tris, color, {}, label);
}

function xfPoint(p, { rot = [0, 0, 0], at = [0, 0, 0], scale = [1, 1, 1] } = {}) {
  let [x, y, z] = [p[0] * scale[0], p[1] * scale[1], p[2] * scale[2]];
  const [rx, ry, rz] = rot.map((d) => d * DEG);
  [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
  [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)];
  [x, z] = [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)];
  return [x + at[0], y + at[1], z + at[2]];
}

/** Move a finished temp part into dst with a rigid transform. */
function mergePart(dst, src, xf = {}) {
  for (const t of src.tris) {
    t.v = t.v.map((p) => xfPoint(p, xf));
    dst.tris.push(t);
  }
}

function ground(part, centerXZ = true) {
  const b = bounds([part]);
  const dy = -b.min[1];
  const dx = centerXZ ? -(b.min[0] + b.max[0]) / 2 : 0;
  const dz = centerXZ ? -(b.min[2] + b.max[2]) / 2 : 0;
  if (Math.abs(dy) < 1e-9 && Math.abs(dx) < 1e-9 && Math.abs(dz) < 1e-9) return;
  for (const t of part.tris) {
    for (const v of t.v) { v[0] += dx; v[1] += dy; v[2] += dz; }
  }
}

// =============================================================================================
// 1. petrel_alt_bracer — torus-like forearm cuff (0.24 x 0.30 x 0.26)
// =============================================================================================
function buildPetrelBracer(lod) {
  const hi = lod === 0;
  const root = new Part('petrel_alt_bracer');
  const em = new Part('emissive_slot', [0, -0.02, 0]);
  // tapered elliptical shell: rx factor 0.88, rz 1.0
  const loopHi = [[0.080, -0.105], [0.112, -0.105], [0.121, -0.075], [0.126, -0.020], [0.129, 0.030], [0.127, 0.075], [0.121, 0.100], [0.082, 0.100]];
  const loopLo = [[0.082, -0.105], [0.112, -0.105], [0.128, 0.010], [0.121, 0.100], [0.082, 0.100]];
  latheY(root, hi ? loopHi : loopLo, hi ? 16 : 10, ({ n }) => (n[1] > 0.3 ? TEAL : n[1] < -0.3 ? TEAL_D : TEAL),
    'bracer_shell', 0.88, 1.0);
  // linen wrap peeking at both ends
  for (const [lo, hiL] of [
    [hi ? [[0.076, -0.150], [0.099, -0.150], [0.100, -0.128], [0.097, -0.104], [0.079, -0.104]] : [[0.076, -0.150], [0.099, -0.150], [0.098, -0.104], [0.079, -0.104]], -0.150],
    [hi ? [[0.076, 0.099], [0.099, 0.099], [0.100, 0.122], [0.097, 0.146], [0.079, 0.146]] : [[0.076, 0.099], [0.099, 0.099], [0.098, 0.146], [0.079, 0.146]], 0.099],
  ]) {
    latheY(root, lo, hi ? 14 : 8, ({ c }) => (c[1] > hiL + 0.025 ? LINEN : LINEN_D), 'linen_wrap', 0.88, 1.0);
  }
  // big swept-back fin on the back (+Z), extruded in radial-Y plane, rotated so local x -> +Z
  const finPoly = hi
    ? [[0.090, -0.085], [0.128, -0.050], [0.142, 0.015], [0.143, 0.078], [0.128, 0.118], [0.110, 0.130], [0.102, 0.072], [0.092, 0.008]]
    : [[0.090, -0.080], [0.130, -0.040], [0.142, 0.030], [0.128, 0.100], [0.110, 0.128], [0.094, 0.020]];
  root.extrude({ poly: finPoly, depth: hi ? 0.054 : 0.046, bevel: hi ? 0.007 : 0, color: TEAL, at: [0, 0, 0], rot: [0, -90, 0], label: 'fin' });
  // brass ridge spine along the fin edge
  const spinePoly = hi
    ? [[0.123, 0.000], [0.142, 0.040], [0.141, 0.082], [0.128, 0.120], [0.112, 0.130], [0.119, 0.088], [0.123, 0.042]]
    : [[0.124, 0.012], [0.142, 0.045], [0.128, 0.100], [0.110, 0.128], [0.114, 0.076]];
  root.extrude({ poly: spinePoly, depth: hi ? 0.066 : 0.058, bevel: hi ? 0.004 : 0, color: BRASS, at: [0, 0, 0], rot: [0, -90, 0], label: 'fin_spine' });
  // brass latch plate on the front (-Z) + 2 rivets
  root.box({ size: [0.060, 0.082, 0.032], bevel: hi ? 0.008 : 0, color: BRASS_D, at: [0, 0.0, -0.108] });
  root.box({ size: [0.032, 0.052, 0.014], bevel: hi ? 0.004 : 0, color: BRASS_L, at: [0, 0.0, -0.128] });
  const rivetR = hi ? 0.014 : 0.014;
  root.ico({ r: rivetR, detail: 0, color: BRASS_L, at: [-0.078, 0.056, -0.076] });
  root.ico({ r: rivetR, detail: 0, color: BRASS_L, at: [0.078, -0.056, -0.076] });
  // glowing Petrel-orange inlay ring around Y (elliptical)
  em.ring({
    R: 0.120, section: [[-0.014, -0.018], [0.010, -0.018], [0.010, 0.018], [-0.014, 0.018]],
    seg: hi ? 16 : 10, color: ORANGE_GLOW, at: [0, -0.02, 0], scale: [0.88, 1, 1],
  });
  return [root, em];
}

// =============================================================================================
// 2. tempest_alt_axe_head — chunky double-bit storm axe head, origin at haft eye (0.55 x 0.50 x 0.16)
// =============================================================================================
function buildTempestAxeHead(lod) {
  const hi = lod === 0;
  const root = new Part('tempest_alt_axe_head');
  const em = new Part('emissive_slot', [0, 0, 0]);
  // haft eye socket around Y
  const eyeLoop = hi
    ? [[0, -0.142], [0.058, -0.142], [0.066, -0.118], [0.066, 0.118], [0.058, 0.142], [0, 0.142]]
    : [[0, -0.142], [0.062, -0.142], [0.066, 0.0], [0.062, 0.142], [0, 0.142]];
  latheY(root, eyeLoop, hi ? 12 : 8, ({ c }) => (Math.abs(c[1]) > 0.115 ? BRASS_D : TEAL_D), 'haft_eye');
  // brass eye bands
  for (const y of [-0.105, 0.105]) {
    root.ring({ R: 0.066, section: [[-0.008, -0.024], [0.012, -0.024], [0.012, 0.024], [-0.008, 0.024]], seg: hi ? 10 : 8, at: [0, y, 0], color: BRASS });
  }
  // central cheek block
  const cheekPoly = [[-0.105, -0.150], [0.105, -0.150], [0.132, -0.050], [0.128, 0.060], [0.102, 0.150], [-0.102, 0.150], [-0.128, 0.060], [-0.132, -0.050]];
  root.extrude({ poly: cheekPoly, depth: hi ? 0.138 : 0.136, bevel: hi ? 0.016 : 0, color: ({ n }) => (Math.abs(n[2]) > 0.8 ? TEAL : TEAL_D), label: 'cheek' });
  // double-bit blades: inner slab + thin outer cutting slab, mirrored; slight asymmetry
  const innerPoly = [[0.085, -0.130], [0.195, -0.165], [0.205, -0.080], [0.205, 0.080], [0.195, 0.165], [0.085, 0.130]];
  const outerPoly = [[0.150, -0.150], [0.200, -0.205], [0.235, -0.235], [0.258, -0.200], [0.275, -0.100], [0.275, 0.100], [0.258, 0.200], [0.235, 0.235], [0.200, 0.205], [0.150, 0.150]];
  for (const s of [-1, 1]) {
    const ys = s > 0 ? 1.0 : 1.04; // right blade a touch taller (asymmetry)
    root.extrude({
      poly: innerPoly.map(([x, y]) => [x * s, y * ys]), depth: hi ? 0.105 : 0.10, bevel: hi ? 0.016 : 0,
      color: ({ n }) => (Math.abs(n[2]) > 0.8 ? TEAL : TEAL_L), label: 'blade_inner',
    });
    root.extrude({
      poly: outerPoly.map(([x, y]) => [x * s, y * ys]), depth: hi ? 0.042 : 0.040, bevel: hi ? 0.010 : 0,
      color: ({ c }) => (Math.abs(c[0]) > 0.252 ? TEAL_L : TEAL), label: 'blade_outer',
    });
  }
  // brass spine bands wrapping between cheek and blades
  for (const s of [-1, 1]) {
    root.box({ size: [0.050, 0.305, 0.156], bevel: hi ? 0.012 : 0, color: BRASS, at: [s * 0.112, 0, 0], rot: [0, 0, s * 3] });
    root.box({ size: [0.058, 0.036, 0.164], bevel: hi ? 0.008 : 0, color: BRASS_L, at: [s * 0.112, 0.070, 0], rot: [0, 0, s * 3] });
  }
  // brow spike on top
  root.tube({ points: [[0, 0.135, 0.0], [0, 0.205, 0.008], [0.006, 0.264, 0.012]], radii: hi ? [0.048, 0.034, 0.006] : [0.046, 0.030, 0.006], seg: hi ? 6 : 4, color: BRASS_D, label: 'brow_spike' });
  // storm-cyan rune inlay strips on front and back cheeks (no letters, zig-zag bar)
  const runePoly = [[-0.078, 0.014], [-0.058, 0.032], [-0.022, 0.012], [0.022, 0.012], [0.058, 0.032], [0.078, 0.014], [0.078, -0.014], [0.058, -0.032], [0.022, -0.012], [-0.022, -0.012], [-0.058, -0.032], [-0.078, -0.014]];
  for (const z of [-1, 1]) {
    em.extrude({ poly: runePoly, depth: 0.012, bevel: 0, color: CYAN_GLOW, at: [0, 0, z * 0.070], label: 'rune_strip' });
  }
  return [root, em];
}

// =============================================================================================
// 3. skein_alt_web_shooter — chunky wrist web-shooter (0.26 x 0.34 x 0.30)
// =============================================================================================
function buildSkeinWebShooter(lod) {
  const hi = lod === 0;
  const root = new Part('skein_alt_web_shooter');
  const em = new Part('emissive_slot', [0, 0.075, -0.157]);
  // forearm cuff around Y
  const cuffLoop = hi
    ? [[0.070, -0.165], [0.092, -0.165], [0.096, -0.135], [0.096, 0.135], [0.092, 0.165], [0.070, 0.165]]
    : [[0.070, -0.165], [0.095, -0.165], [0.095, 0.165], [0.070, 0.165]];
  latheY(root, cuffLoop, hi ? 14 : 10, ({ c }) => (Math.abs(c[1]) > 0.14 ? TEAL_D : TEAL), 'cuff');
  // brass clamp bands around cuff
  for (const y of [-0.105, 0.105]) {
    root.ring({ R: 0.096, section: [[-0.008, -0.020], [0.010, -0.020], [0.010, 0.020], [-0.008, 0.020]], seg: hi ? 10 : 8, at: [0, y, 0], color: y > 0 ? BRASS : BRASS_D });
  }
  // web-red cloth wrap band
  latheY(root, [[0.094, -0.052], [0.102, -0.040], [0.102, 0.040], [0.094, 0.052]], hi ? 12 : 8,
    ({ side }) => ((side % 2) ? WEB_RED : WEB_RED_D), 'cloth_wrap');
  // housing block on -Z front
  root.box({ size: [0.160, 0.215, 0.100], bevel: hi ? 0.016 : 0, color: TEAL_D, at: [0, 0.01, -0.105] });
  root.box({ size: [0.140, 0.036, 0.086], bevel: hi ? 0.008 : 0, color: BRASS, at: [0, 0.112, -0.100] });
  root.box({ size: [0.056, 0.150, 0.030], bevel: hi ? 0.006 : 0, color: BRASS_D, at: [0.020, -0.008, -0.158] });
  // brass spool on the right (+X) with thread grooves
  const spoolLoop = hi
    ? [[0, -0.070], [0.042, -0.070], [0.044, -0.062], [0.030, -0.056], [0.030, -0.028], [0.039, -0.024], [0.030, -0.020], [0.030, 0.012], [0.039, 0.016], [0.030, 0.020], [0.030, 0.056], [0.044, 0.060], [0.042, 0.070], [0, 0.070]]
    : [[0, -0.070], [0.043, -0.070], [0.043, -0.052], [0.030, -0.046], [0.030, -0.010], [0.038, -0.004], [0.030, 0.004], [0.030, 0.046], [0.043, 0.052], [0.043, 0.070], [0, 0.070]];
  const spool = new Part('spool');
  latheY(spool, spoolLoop, hi ? 9 : 6, ({ c }) => (Math.abs(c[1]) > 0.06 ? BRASS_D : BRASS_L), 'spool');
  mergePart(root, spool, { at: [0.098, 0.02, -0.115], rot: [0, 0, 0] });
  // spare cartridges on the left (-X)
  const cartLoop = hi ? [[0, -0.075], [0.018, -0.075], [0.018, -0.055], [0.022, -0.052], [0.022, 0.052], [0.018, 0.055], [0.018, 0.075], [0, 0.075]]
    : [[0, -0.075], [0.020, -0.075], [0.020, 0.075], [0, 0.075]];
  for (const [x, z, col] of [[-0.112, -0.085, BRASS], [-0.104, -0.128, WEB_RED_D]]) {
    const cart = new Part('cart');
    latheY(cart, cartLoop, hi ? 8 : 6, ({ c }) => (Math.abs(c[1]) > 0.055 ? BRASS_D : col), 'cartridge');
    mergePart(root, cart, { at: [x, 0.01, z] });
  }
  // nozzle on the front pointing -Z
  root.tube({ points: [[0.020, -0.078, -0.150], [0.020, -0.090, -0.178], [0.020, -0.094, -0.190]], radii: hi ? [0.026, 0.021, 0.028] : [0.026, 0.020, 0.028], seg: hi ? 8 : 5, color: BRASS_D, label: 'nozzle' });
  root.ring({ R: 0.026, section: [[-0.004, -0.014], [0.008, -0.014], [0.008, 0.014], [-0.004, 0.014]], seg: hi ? 8 : 5, color: WEB_RED, at: [0.020, -0.088, -0.180], rot: [90, 0, 0] });
  // web-red glow dot on the housing front
  em.ico({ r: hi ? 0.018 : 0.017, detail: hi ? 1 : 0, color: WEB_RED_GLOW, at: [-0.036, 0.075, -0.156] });
  return [root, em];
}

// =============================================================================================
// 4. ringwright_alt_halo — armillary double-ring back halo (0.95 x 0.95 x 0.18)
// =============================================================================================
function buildRingwrightHalo(lod) {
  const hi = lod === 0;
  const root = new Part('ringwright_alt_halo');
  const spin = new Part('spin_pivot', [0, 0, 0]);
  const em = new Part('emissive_slot', [0, 0, 0]);
  // hub mount plate (teal-gray) at the back (+Z)
  const oct = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * TAU + Math.PI / 8;
    return [0.108 * Math.cos(a), 0.108 * Math.sin(a)];
  });
  root.extrude({ poly: oct, depth: 0.060, bevel: hi ? 0.012 : 0, color: ({ n }) => (n[2] > 0.7 ? TEAL : TEAL_D), at: [0, 0, 0.065], label: 'mount_plate' });
  // central brass hub boss reaching forward toward the rings
  const bossLoop = hi
    ? [[0, -0.036], [0.070, -0.036], [0.082, -0.020], [0.082, 0.012], [0.058, 0.030], [0, 0.032]]
    : [[0, -0.036], [0.074, -0.036], [0.082, 0.0], [0.060, 0.030], [0, 0.032]];
  const boss = new Part('boss');
  latheY(boss, bossLoop, hi ? 12 : 8, ({ c }) => (c[1] > 0.0 ? BRASS : BRASS_D), 'hub_boss');
  mergePart(root, boss, { at: [0, 0, 0.010], rot: [90, 0, 0] }); // local +Y -> +Z
  // 4 struts from hub out to the glowing band
  for (let k = 0; k < 4; k += 1) {
    const a = 45 + k * 90;
    root.box({ size: [0.200, 0.026, 0.032], bevel: hi ? 0.005 : 0, color: k % 2 ? BRASS_D : TEAL_L, at: [0.185 * Math.cos(a * DEG), 0.185 * Math.sin(a * DEG), 0.012], rot: [0, 0, a] });
  }
  // outer brass ring in XY plane (rotate 90 about X puts XZ ring into XY)
  spin.ring({
    R: 0.435, section: [[-0.026, -0.020], [0.026, -0.020], [0.034, 0.0], [0.026, 0.020], [-0.026, 0.020], [-0.034, 0.0]],
    seg: hi ? 28 : 16, color: ({ side }) => (side === 1 || side === 4 ? BRASS_L : BRASS), rot: [90, 0, 0],
  });
  // inner interlocked brass ring, slightly smaller and tilted about X so it crosses the outer ring
  spin.ring({
    R: 0.395, section: [[-0.022, -0.020], [0.022, -0.020], [0.022, 0.020], [-0.022, 0.020]],
    seg: hi ? 22 : 12, color: BRASS, at: [0, 0, -0.004], rot: [100, 0, 0],
  });
  // 6 brass orb nodes on the outer ring
  for (let k = 0; k < 6; k += 1) {
    const a = (k / 6) * TAU + 15 * DEG;
    spin.ico({ r: 0.048, detail: 0, color: k % 2 ? BRASS_L : BRASS, at: [0.435 * Math.cos(a), 0.435 * Math.sin(a), 0] });
  }
  // glowing ring-teal inner band = emissive_slot
  em.ring({
    R: 0.285, section: [[-0.028, -0.022], [0.028, -0.022], [0.028, 0.022], [-0.028, 0.022]],
    seg: hi ? 20 : 12, color: RING_TEAL_GLOW, rot: [90, 0, 0],
  });
  return [root, spin, em];
}

// =============================================================================================
// 5. rootcaller_alt_crown — twisted root tiara with antlers (0.36 x 0.32 x 0.36)
// =============================================================================================
function buildRootcallerCrown(lod) {
  const hi = lod === 0;
  const root = new Part('rootcaller_alt_crown');
  const em = new Part('emissive_slot', [0, 0.026, -0.168]);
  const rx = 0.135, rz = 0.148;
  // two intertwined root band strands around Y
  const N = hi ? 26 : 14;
  for (let s = 0; s < 2; s += 1) {
    const pts = [];
    for (let i = 0; i < N; i += 1) {
      const phi = (i / N) * TAU;
      const phase = 2 * phi + s * Math.PI;
      const dr = 0.010 * Math.cos(phase);
      const dy = 0.016 * Math.sin(phase);
      pts.push([(rx + dr) * Math.sin(phi), dy, (rz + dr) * Math.cos(phi)]);
    }
    closedTube(root, pts, hi ? 0.017 : 0.020, hi ? 4 : 3, s === 0 ? TIMBER : TIMBER_D, `band_${s}`);
  }
  // twisted root tail at the back (+Z), curling out and down
  root.tube({
    points: [[0.045, 0.01, 0.145], [0.075, 0.035, 0.165], [0.100, 0.005, 0.172], [0.088, -0.030, 0.160]],
    radii: hi ? [0.020, 0.017, 0.013, 0.007] : [0.020, 0.017, 0.013, 0.007], seg: hi ? 5 : 4, color: TIMBER_D, label: 'root_tail',
  });
  // asymmetric branching antler tines
  const antlers = hi ? [
    // [points], radii
    { p: [[-0.112, 0.012, -0.040], [-0.138, 0.090, -0.055], [-0.148, 0.180, -0.060], [-0.156, 0.270, -0.030]], r: [0.026, 0.022, 0.016, 0.006] },
    { p: [[-0.140, 0.105, -0.056], [-0.116, 0.150, -0.052], [-0.092, 0.212, -0.038]], r: [0.017, 0.013, 0.005] },
    { p: [[-0.146, 0.155, -0.058], [-0.170, 0.180, -0.070], [-0.178, 0.210, -0.062]], r: [0.014, 0.010, 0.004] },
    { p: [[0.118, 0.010, 0.020], [0.142, 0.080, 0.050], [0.150, 0.155, 0.085], [0.142, 0.252, 0.105]], r: [0.027, 0.023, 0.016, 0.006] },
    { p: [[0.146, 0.095, 0.055], [0.128, 0.145, 0.048], [0.112, 0.196, 0.030]], r: [0.017, 0.012, 0.005] },
    { p: [[0.150, 0.140, 0.075], [0.170, 0.162, 0.098], [0.176, 0.190, 0.108]], r: [0.014, 0.010, 0.004] },
  ] : [
    { p: [[-0.112, 0.012, -0.040], [-0.142, 0.105, -0.056], [-0.156, 0.270, -0.030]], r: [0.026, 0.018, 0.006] },
    { p: [[-0.142, 0.115, -0.057], [-0.110, 0.190, -0.045]], r: [0.016, 0.005] },
    { p: [[-0.148, 0.170, -0.056], [-0.176, 0.207, -0.064]], r: [0.012, 0.004] },
    { p: [[0.118, 0.010, 0.020], [0.146, 0.095, 0.060], [0.142, 0.252, 0.105]], r: [0.027, 0.019, 0.006] },
    { p: [[0.146, 0.105, 0.062], [0.118, 0.184, 0.035]], r: [0.016, 0.005] },
    { p: [[0.150, 0.150, 0.078], [0.176, 0.186, 0.104]], r: [0.012, 0.004] },
  ];
  const ANTLER = '#9E7F5A', ANTLER_L = '#BC9E76';
  for (const { p, r } of antlers) {
    root.tube({ points: p, radii: r, seg: hi ? 6 : 4, color: ({ c }) => (c[1] > 0.11 ? ANTLER_L : ANTLER), label: 'antler' });
  }
  // 3 small closed leaf buds
  const buds = [[-0.096, 0.052, -0.116, 18], [0.108, 0.030, -0.108, -22], [-0.045, 0.055, 0.142, 10]];
  for (const [x, y, z, rot] of buds) {
    root.ico({ r: 1, detail: hi ? 1 : 0, scale: [0.018, 0.030, 0.018], color: ({ n }) => (n[1] > 0.2 ? MOSS_L : MOSS), at: [x, y, z], rot: [0, 0, rot] });
  }
  // moss tufts on band
  const tufts = [[0.086, 0.034, 0.126, 0.034, 0.020], [-0.118, -0.016, 0.100, 0.030, 0.018], [0.035, 0.040, -0.146, 0.028, 0.016]];
  for (const [x, y, z, rx_, ry_] of tufts) {
    root.ico({ r: 1, detail: 0, scale: [rx_, ry_, rx_ * 0.9], color: MOSS_D, at: [x, y, z] });
  }
  // glowing root-green seed pearl at the brow (-Z)
  em.ico({ r: 0.030, detail: hi ? 1 : 0, color: ROOT_GLOW, at: [0, 0.026, -0.168] });
  return [root, em];
}

// =============================================================================================
// 6. hexhand_alt_staff — twisted timber/brass staff with hand-cradle orb (0.36 x 1.85 x 0.36)
// =============================================================================================
function buildHexhandStaff(lod) {
  const hi = lod === 0;
  const root = new Part('hexhand_alt_staff');
  const em = new Part('emissive_slot', [0, 0.940, 0]);
  // twisted shaft along Y from -0.80 to +0.82 (butt spike reaches -0.85, blades reach +1.00)
  const shaftPts = hi
    ? [[0, -0.800, 0], [0.008, -0.560, 0.004], [-0.006, -0.320, -0.004], [0.0, -0.080, 0], [0.007, 0.200, 0.004], [-0.006, 0.480, -0.004], [0, 0.760, 0], [0, 0.820, 0]]
    : [[0, -0.800, 0], [0.008, -0.480, 0.004], [-0.006, -0.100, -0.004], [0.006, 0.300, 0.004], [-0.004, 0.620, -0.004], [0, 0.820, 0]];
  root.tube({
    points: shaftPts, radii: hi ? [0.030, 0.031, 0.028, 0.033, 0.029, 0.030, 0.031, 0.032] : [0.030, 0.031, 0.028, 0.030, 0.030, 0.032],
    seg: hi ? 8 : 6, color: ({ c }) => (c[0] > 0.003 ? TIMBER_L : TIMBER), label: 'shaft',
  });
  // twisted brass helix wrapping the shaft
  const helixN = hi ? 16 : 10;
  const helix = [];
  for (let i = 0; i < helixN; i += 1) {
    const t = i / (helixN - 1);
    const y = lerp(0.16, 0.68, t);
    const a = t * 2.6 * TAU;
    helix.push([0.034 * Math.cos(a), y, 0.034 * Math.sin(a)]);
  }
  root.tube({ points: helix, radii: hi ? 0.011 : 0.013, seg: hi ? 4 : 3, color: ({ c }) => (Math.sin(c[1] * 30) > 0 ? BRASS : BRASS_D), label: 'helix' });
  // linen grip wrap at the grip origin
  const gripLoop = hi
    ? [[0.032, -0.095], [0.044, -0.080], [0.043, -0.020], [0.037, 0.000], [0.043, 0.020], [0.044, 0.080], [0.032, 0.095]]
    : [[0.032, -0.095], [0.043, -0.080], [0.043, 0.080], [0.032, 0.095]];
  latheY(root, gripLoop, hi ? 10 : 8, ({ side }) => (side % 2 ? LINEN : LINEN_D), 'grip_wrap');
  // brass collars above/below grip and neck
  for (const [y, col] of [[-0.135, BRASS_D], [0.135, BRASS_D], [0.735, BRASS]]) {
    root.ring({ R: 0.033, section: [[-0.006, -0.022], [0.011, -0.022], [0.011, 0.022], [-0.006, 0.022]], seg: hi ? 8 : 5, at: [0, y, 0], color: col });
  }
  // brass butt ferrule tapering into a spike down to -0.852
  const ferLoop = hi
    ? [[0, -0.852], [0.020, -0.840], [0.036, -0.815], [0.044, -0.790], [0.036, -0.765], [0, -0.765]]
    : [[0, -0.852], [0.022, -0.840], [0.042, -0.790], [0.036, -0.765], [0, -0.765]];
  latheY(root, ferLoop, hi ? 8 : 6, ({ c }) => (c[1] < -0.81 ? BRASS_L : BRASS_D), 'butt_ferrule');
  // head collar flaring under the orb
  const collarLoop = hi
    ? [[0, 0.795], [0.036, 0.795], [0.056, 0.830], [0.060, 0.862], [0.046, 0.882], [0.040, 0.895], [0, 0.895]]
    : [[0, 0.795], [0.040, 0.795], [0.058, 0.850], [0.045, 0.895], [0, 0.895]];
  latheY(root, collarLoop, hi ? 10 : 7, ({ c }) => (c[1] > 0.86 ? BRASS_L : BRASS), 'head_collar');
  // caged orb (hex-magenta glow) = emissive_slot
  em.ico({ r: 0.095, detail: hi ? 1 : 0, color: MAGENTA_GLOW, at: [0, 0.940, 0] });
  // brass cage rings around orb
  root.ring({ R: 0.108, section: [[-0.008, -0.011], [0.008, -0.011], [0.008, 0.011], [-0.008, 0.011]], seg: hi ? 12 : 7, at: [0, 0.940, 0], color: BRASS_D });
  root.ring({ R: 0.108, section: [[-0.008, -0.011], [0.008, -0.011], [0.008, 0.011], [-0.008, 0.011]], seg: hi ? 12 : 7, at: [0, 0.940, 0], rot: [0, 0, 90], color: BRASS_D });
  // 4 curved brass card-blades cradling the orb (open hand) — extruded in radial-Y plane, rotated around Y
  const bladePoly = hi
    ? [[0.035, 0.862], [0.088, 0.855], [0.140, 0.884], [0.164, 0.930], [0.160, 0.978], [0.132, 0.998], [0.112, 0.974], [0.100, 0.936], [0.040, 0.895]]
    : [[0.035, 0.862], [0.090, 0.856], [0.148, 0.895], [0.165, 0.962], [0.132, 0.998], [0.108, 0.972], [0.090, 0.912], [0.040, 0.895]];
  const bladeAngles = [8, 98, 188, 278];
  bladeAngles.forEach((a, k) => {
    root.extrude({
      poly: bladePoly.map(([x, y]) => [x * 1.04, y + (k % 2 ? 0.004 : 0)]), depth: hi ? 0.044 : 0.040, bevel: hi ? 0.005 : 0,
      color: ({ c, n }) => (c[0] > 0.13 ? BRASS_L : (n[1] > 0.5 ? BRASS : BRASS_D)),
      at: [0, 0, 0], rot: [0, a, 0], label: 'card_blade',
    });
  });
  // 2 small hanging ring charms under the head collar
  for (const [x, y, z, rxc] of [[0.082, 0.742, -0.020, 82], [-0.070, 0.730, 0.036, 104]]) {
    root.tube({ points: [[x * 0.62, y + 0.055, z * 0.62], [x * 0.92, y + 0.032, z * 0.92]], radii: 0.007, seg: 4, color: BRASS_D, label: 'charm_cord' });
    root.ring({ R: 0.027, section: [[-0.006, -0.007], [0.006, -0.007], [0.006, 0.007], [-0.006, 0.007]], seg: hi ? 8 : 5, at: [x, y, z], rot: [90, 0, rxc - 90], color: BRASS });
  }
  return [root, em];
}

// =============================================================================================
// 7. hero_alt_jetpack — compact twin-thruster pack (0.55 x 0.55 x 0.30)
// =============================================================================================
function buildHeroAltJetpack(lod) {
  const hi = lod === 0;
  const root = new Part('hero_alt_jetpack');
  const em = new Part('emissive_slot', [0, -0.28, 0.155]);
  // central pack body (back toward +Z) + mounting backplate on the front
  root.box({ size: [0.28, 0.36, 0.19], bevel: hi ? 0.030 : 0, color: ({ n }) => (n[2] > 0.6 ? TEAL : TEAL_D), at: [0, 0.04, 0.150] });
  root.box({ size: [0.30, 0.40, 0.06], bevel: hi ? 0.014 : 0, color: TEAL_D, at: [0, 0.02, 0.078] });
  // back hatch plate + muted orange stripe
  root.box({ size: [0.20, 0.25, 0.03], bevel: hi ? 0.010 : 0, color: TEAL_L, at: [0, 0.03, 0.258] });
  root.box({ size: [0.206, 0.050, 0.012], bevel: 0, color: ORANGE_MUTED, at: [0, 0.095, 0.274] });
  root.box({ size: [0.050, 0.050, 0.014], bevel: hi ? 0.004 : 0, color: BRASS, at: [0.060, -0.050, 0.274] });
  // top valve block
  root.box({ size: [0.17, 0.065, 0.125], bevel: hi ? 0.015 : 0, color: BRASS, at: [0, 0.238, 0.150] });
  root.box({ size: [0.060, 0.034, 0.060], bevel: hi ? 0.006 : 0, color: BRASS_L, at: [-0.040, 0.270, 0.150] });
  // twin pod + nozzle + glow core, built in local space then placed tilted outward
  const podBody = hi
    ? [[0, -0.200], [0.062, -0.200], [0.082, -0.170], [0.088, -0.080], [0.088, 0.040], [0.082, 0.120], [0.060, 0.176], [0.022, 0.196], [0, 0.198]]
    : [[0, -0.200], [0.066, -0.200], [0.088, -0.130], [0.088, 0.070], [0.070, 0.160], [0.028, 0.196], [0, 0.198]];
  const bellLoop = hi
    ? [[0, -0.278], [0.074, -0.278], [0.094, -0.258], [0.080, -0.226], [0.068, -0.196], [0, -0.196]]
    : [[0, -0.278], [0.080, -0.278], [0.092, -0.250], [0.070, -0.196], [0, -0.196]];
  const coreLoop = hi
    ? [[0, -0.290], [0.050, -0.290], [0.056, -0.278], [0.056, -0.260], [0, -0.260]]
    : [[0, -0.290], [0.054, -0.290], [0.054, -0.260], [0, -0.260]];
  for (const s of [-1, 1]) {
    const at = [s * 0.165, 0.005, 0.158];
    const rot = [0, 0, s * 6];
    const pod = new Part('pod');
    latheY(pod, podBody, hi ? 10 : 7, ({ c }) => (c[1] > 0.125 ? TEAL_L : TEAL), 'pod_body');
    latheY(pod, bellLoop, hi ? 10 : 7, ({ c }) => (c[1] < -0.255 ? BRASS_D : BRASS), 'nozzle_bell');
    // linen heat-wrap band around pod throat + brass collar between body and bell
    pod.ring({ R: 0.089, section: [[-0.006, -0.028], [0.010, -0.028], [0.010, 0.028], [-0.006, 0.028]], seg: hi ? 8 : 6, at: [0, 0.060, 0], color: LINEN });
    pod.ring({ R: 0.076, section: [[-0.005, -0.018], [0.010, -0.018], [0.010, 0.018], [-0.005, 0.018]], seg: hi ? 8 : 6, at: [0, -0.185, 0], color: BRASS_D });
    mergePart(root, pod, { at, rot });
    const core = new Part('core');
    latheY(core, coreLoop, hi ? 8 : 6, ({ c }) => (c[1] < -0.29 ? CYAN_GLOW : CYAN_GLOW), 'glow_core');
    mergePart(em, core, { at, rot });
  }
  // two mounting straps on the front side (-Z) + brass buckles
  for (const s of [-1, 1]) {
    const x = s * 0.100;
    const strapPts = hi
      ? [[x, 0.200, 0.060], [x, 0.160, 0.010], [x, 0.040, -0.018], [x, -0.090, 0.006], [x, -0.170, 0.060]]
      : [[x, 0.200, 0.060], [x, 0.140, -0.006], [x, -0.070, 0.004], [x, -0.170, 0.060]];
    strap(root, strapPts, { width: hi ? 0.056 : 0.060, thick: 0.020, color: s > 0 ? TIMBER : TIMBER_D, label: 'mount_strap', normalHint: [0, 0, -1] });
    root.box({ size: [0.064, 0.044, 0.030], bevel: hi ? 0.005 : 0, color: s > 0 ? BRASS : BRASS_L, at: [x, 0.070, -0.022] });
    root.box({ size: [0.036, 0.024, 0.034], bevel: hi ? 0.004 : 0, color: BRASS_D, at: [x, 0.070, -0.024] });
  }
  return [root, em];
}

// =============================================================================================
// 8. hero_alt_battle_skirt — brass-studded belt ring + 6 layered hanging tassets (0.55 x 0.45 x 0.45)
// =============================================================================================
function buildHeroAltBattleSkirt(lod) {
  const hi = lod === 0;
  const root = new Part('hero_alt_battle_skirt');
  const rx = 0.202, rz = 0.150;
  // thick belt ring around Y
  const beltLoop = hi
    ? [[-0.018, -0.042], [0.018, -0.042], [0.025, -0.012], [0.025, 0.012], [0.018, 0.042], [-0.018, 0.042], [-0.025, 0.012], [-0.025, -0.012]]
    : [[-0.018, -0.042], [0.020, -0.042], [0.020, 0.042], [-0.018, 0.042]];
  revolve(root, beltLoop, hi ? 20 : 12, (dr, th, y) => [(rx + dr) * Math.sin(th), y, (rz + dr) * Math.cos(th)],
    ({ n }) => (Math.abs(n[1]) > 0.55 ? BRASS : (n[1] < -0.25 ? TEAL_D : TEAL_D)), 'belt');
  // brass studs around belt
  const studN = hi ? 8 : 4;
  for (let k = 0; k < studN; k += 1) {
    const a = ((k + 0.5) / studN) * TAU + 0.15;
    root.ico({ r: 0.019, detail: 0, color: BRASS_L, at: [(rx + 0.032) * Math.sin(a), 0.004, (rz + 0.032) * Math.cos(a)] });
  }
  // front buckle plate (small, above the split)
  root.box({ size: [0.070, 0.062, 0.030], bevel: hi ? 0.008 : 0, color: BRASS, at: [0, 0.002, -(rz + 0.034)] });

  // tasset panel helper: angle a=0 is front (-Z)
  const panel = (aC, halfA, yTop, yBot, flare, thick, color, label, tip = 0) => {
    const nu = hi ? 2 : 1;
    const nv = hi ? 4 : 2;
    const P = (u, v) => {
      const a = aC + (u - 0.5) * 2 * halfA;
      const y = lerp(yTop, yBot + tip * Math.pow(Math.abs(u - 0.5) * 2, 1.6), v);
      const rad = 0.014 + flare * Math.pow(v, 1.25) + 0.010 * Math.sin(v * Math.PI) * 0.5;
      return [(rx + rad) * Math.sin(a), y, -(rz + rad) * Math.cos(a)];
    };
    thickGrid(root, nu, nv, P, thick, color, label, 1);
    // brass rivet near top corners
    const rivA = aC - halfA * 0.62;
    root.ico({ r: 0.012, detail: 0, color: BRASS_L, at: [(rx + 0.030) * Math.sin(rivA), yTop - 0.040, -(rz + 0.030) * Math.cos(rivA)] });
  };
  const d = DEG;
  // front split cloth panels (linen with orange hem stripe)
  const clothCol = (c, yBot) => (c[1] < yBot + 0.075 ? ORANGE_MUTED : (c[1] < yBot + 0.095 ? ORANGE_MUTED : LINEN));
  for (const s of [-1, 1]) {
    panel(s * 16 * d, 11.5 * d, -0.028, -0.392, 0.064, 0.016,
      ({ c }) => (c[1] < -0.300 ? ORANGE_MUTED : (c[1] < -0.282 ? ORANGE_MUTED : LINEN)), 'front_panel', 0.012);
  }
  // side layered plate lames (each side: upper shorter plate + lower longer plate)
  for (const s of [-1, 1]) {
    panel(s * 78 * d, 21 * d, -0.022, -0.215, 0.032, 0.018,
      ({ n, c }) => (c[1] > -0.06 ? TEAL : (n[0] * s > 0.2 ? TEAL_L : TEAL_D)), 'side_upper_lame');
    panel(s * 80 * d, 22 * d, -0.165, -0.352, 0.060, 0.017,
      ({ n, c }) => (c[1] > -0.20 ? TEAL_D : (n[2] > 0.3 ? TEAL : TEAL_D)), 'side_lower_lame', -0.012);
  }
  // back: one moss cloth panel + one teal-gray plate panel
  panel(162 * d, 22 * d, -0.026, -0.398, 0.060, 0.016,
    ({ c }) => (c[1] < -0.305 ? MOSS_D : MOSS), 'back_cloth_panel', 0.010);
  panel(202 * d, 20 * d, -0.024, -0.380, 0.048, 0.018,
    ({ c, n }) => (c[1] < -0.300 ? BRASS_D : (n[2] > 0.3 ? TEAL : TEAL_D)), 'back_plate_panel', 0.016);
  return [root];
}

// =============================================================================================
// registry + build
// =============================================================================================
const DEFS = [
  {
    name: 'petrel_alt_bracer', build: buildPetrelBracer, attach_bone: 'lowerarm_r', attach_offset_m: [-0.06, 0.18, 0.0],
    socket_role: 'bracer', emissive_slot: true, hero: 'petrel',
    aether_use: 'Petrel alternate teal-gray forearm bracer with swept fin, brass latch and an orange inlay band.',
  },
  {
    name: 'tempest_alt_axe_head', build: buildTempestAxeHead, attach_bone: 'hand_r', attach_offset_m: [0, 0.08, -0.02],
    socket_role: 'axe_head', emissive_slot: true, hero: 'tempest',
    aether_use: 'Tempest alternate double-bit storm-axe head with brass spine bands and a cyan rune inlay strip.',
  },
  {
    name: 'skein_alt_web_shooter', build: buildSkeinWebShooter, attach_bone: 'lowerarm_r', attach_offset_m: [-0.06, 0.18, 0.0],
    socket_role: 'web_shooter', emissive_slot: true, hero: 'skein',
    aether_use: 'Skein alternate wrist web-shooter with brass thread spool, spare cartridges and a red glow dot.',
  },
  {
    name: 'ringwright_alt_halo', build: buildRingwrightHalo, attach_bone: 'spine_03', attach_offset_m: [0, 0.12, 0.20],
    socket_role: 'halo', emissive_slot: true, spin_pivot: true, hero: 'ringwright',
    aether_use: 'Ringwright alternate armillary back halo with interlocked brass rings and a teal glowing inner band.',
  },
  {
    name: 'rootcaller_alt_crown', build: buildRootcallerCrown, attach_bone: 'Head', attach_offset_m: [0, 0.10, 0],
    socket_role: 'crown', emissive_slot: true, hero: 'rootcaller',
    aether_use: 'Rootcaller alternate twisted-root crown with asymmetric antler tines and a green glowing seed pearl.',
  },
  {
    name: 'hexhand_alt_staff', build: buildHexhandStaff, attach_bone: 'hand_r', attach_offset_m: [0, 0.08, -0.02],
    socket_role: 'staff', emissive_slot: true, hero: 'hexhand',
    aether_use: 'Hexhand alternate twisted timber and brass staff cradling a caged magenta orb in four card-blades.',
  },
  {
    name: 'hero_alt_jetpack', build: buildHeroAltJetpack, attach_bone: 'spine_03', attach_offset_m: [0, 0.10, 0.20],
    socket_role: 'jetpack', emissive_slot: true, hero: 'shared',
    aether_use: 'Shared alternate compact twin-thruster jetpack with linen heat wraps and cyan glowing nozzle cores.',
  },
  {
    name: 'hero_alt_battle_skirt', build: buildHeroAltBattleSkirt, attach_bone: 'pelvis', attach_offset_m: [0, 0, 0],
    socket_role: 'battle_skirt', hero: 'shared',
    aether_use: 'Shared alternate brass-studded belt with layered plate and cloth tassets and a split front panel.',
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
  return { tris, min, max, size: [0, 1, 2].map((c) => max[c] - min[c]) };
}

const only = new Set(process.argv.slice(2));
fs.mkdirSync(RAW, { recursive: true });
const tmp = path.join(RAW, '_lods');
fs.mkdirSync(tmp, { recursive: true });
for (const def of DEFS) {
  if (only.size && !only.has(def.name)) continue;
  const outDir = path.join(OUT, def.name);
  fs.mkdirSync(outDir, { recursive: true });
  const raw0 = path.join(RAW, `${def.name}_raw0.glb`);
  const raw1 = path.join(RAW, `${def.name}_raw1.glb`);
  writeProp(raw0, def.name, def.build(0));
  writeProp(raw1, def.name, def.build(1));
  pack(raw0, outDir, def.name);
  pack(raw1, tmp, `${def.name}_auth1`);
  fs.copyFileSync(path.join(tmp, `${def.name}_auth1_lod0.glb`), path.join(outDir, `${def.name}_lod1.glb`));
  const s0 = worldStats(path.join(outDir, `${def.name}_lod0.glb`));
  const s1 = worldStats(path.join(outDir, `${def.name}_lod1.glb`));
  const meta = {
    wave: 3, lane: 'W3-I', aether_use: def.aether_use,
    tags: ['hero_gear', 'alt_gear', def.hero],
    attach_bone: def.attach_bone, attach_offset_m: def.attach_offset_m, socket_role: def.socket_role,
  };
  if (def.emissive_slot) meta.emissive_slot = true;
  if (def.spin_pivot) meta.spin_pivot = true;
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
  console.log(`${def.name}: lod0=${s0.tris} lod1=${s1.tris} (${(s1.tris / s0.tris * 100).toFixed(1)}%) size=${s0.size.map((v) => v.toFixed(2)).join('x')} min_y=${s0.min[1].toFixed(3)}`);
}
