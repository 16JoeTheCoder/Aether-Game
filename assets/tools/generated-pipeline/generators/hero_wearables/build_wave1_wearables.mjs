#!/usr/bin/env node
// build_wave1_wearables.mjs — Wave 1 lane W1-D (hero_wearables):
// hero_shoulder_plate_l, hero_shoulder_plate_r, hero_rocket_pack, hero_utility_belt, hero_cape_short.
//
// Deterministic Node ESM generator: authored LOD0 + authored LOD1 raw GLBs -> lod.mjs
// (gltfpack -noq -kn -km -si 1.0) -> final <name>_lod0.glb / <name>_lod1.glb / <name>.json.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds, norm, DEG } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');
const REPO = path.resolve(PIPE, '../../..');
const FOLDER = 'hero_wearables';
const RAW = path.join(REPO, '_work/generated_assets', FOLDER, 'raw');
const OUT = path.join(REPO, 'aether/assets/models/generated', FOLDER);

const TAU = Math.PI * 2;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };

// Family palette (sRGB hex). Saturation kept <= 0.62 except glow (<= 0.75).
const TEAL = '#395463';
const TEAL_L = '#4C6B7C';
const TEAL_D = '#2B414F';
const TEAL_DD = '#243742';
const BRASS = '#B68B46';      // sat 0.615
const BRASS_L = '#C7A35F';
const BRASS_D = '#916F38';
const LINEN = '#D9C9A8';
const LINEN_L = '#E4D7BC';
const LINEN_D = '#B5A483';
const ORANGE = '#D68E58';     // Petrel orange family, sat 0.589 (<= 0.62 painted)
const ORANGE_D = '#B27548';
const ORANGE_L = '#E6A268';
const GLOW_CYAN = '#66C8F2';  // storm cyan glow, max channel 0xF2, sat 0.579
const GLOW_ORANGE = '#F29452'; // warm glow, max channel 0xF2, sat 0.661 (glow only)

// ---------------------------------------------------------------------------------------------
// Closed-solid helpers
// ---------------------------------------------------------------------------------------------

/** Closed loop of revolution: loop = [[r, y], ...] closed polygon. */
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

const circMap = (r, th, y) => [r * Math.sin(th), y, r * Math.cos(th)];
function lathe(part, loop, seg, color, label = 'lathe', at = [0, 0, 0]) {
  revolve(part, loop, seg, (r, th, y) => [r * Math.sin(th) + at[0], y + at[1], r * Math.cos(th) + at[2]], color, label);
}

/** Closed tube loop over a closed polyline. */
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
    let u = sub(hint, mul(d, hint[0] * d[0] + hint[1] * d[1] + hint[2] * d[2]));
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

/** Flat rectangular strap swept along a polyline. */
function strap(part, points, { width, thick, color, label = 'strap', normalHint = [0, 0, 1] }) {
  const n = points.length;
  const loops = [];
  for (let i = 0; i < n; i += 1) {
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(n - 1, i + 1)];
    const d = norm(sub(next, prev));
    const h = Array.isArray(normalHint[0]) ? normalHint[i] : normalHint;
    let nrm = sub(h, mul(d, h[0] * d[0] + h[1] * d[1] + h[2] * d[2]));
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
      const A = loops[l];
      const B = loops[l + 1];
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

/** Closed thick sheet from a parametric centre surface P(u,v). Color is evaluated per grid quad. */
function thickGrid(part, nu, nv, P, thick, colorFn, label = 'panel', offsetSign = 1) {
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
  const quads = [];
  const q = (a, b, c, d, tag) => {
    quads.push({ tri: [a, b, c], tag });
    quads.push({ tri: [a, c, d], tag });
  };
  for (let i = 0; i < nu; i += 1) {
    for (let j = 0; j < nv; j += 1) {
      const u = (i + 0.5) / nu, v = (j + 0.5) / nv;
      q(O[i][j], O[i + 1][j], O[i + 1][j + 1], O[i][j + 1], { face: 'outer', i, j, nu, nv, u, v });
      q(I[i][j], I[i][j + 1], I[i + 1][j + 1], I[i + 1][j], { face: 'inner', i, j, nu, nv, u, v });
    }
  }
  for (let i = 0; i < nu; i += 1) {
    const u = (i + 0.5) / nu;
    q(O[i + 1][0], O[i][0], I[i][0], I[i + 1][0], { face: 'edgeV0', i, j: 0, nu, nv, u, v: 0 });
    q(O[i][nv], O[i + 1][nv], I[i + 1][nv], I[i][nv], { face: 'edgeV1', i, j: nv, nu, nv, u, v: 1 });
  }
  for (let j = 0; j < nv; j += 1) {
    const v = (j + 0.5) / nv;
    q(O[0][j], O[0][j + 1], I[0][j + 1], I[0][j], { face: 'edgeU0', i: 0, j, nu, nv, u: 0, v });
    q(O[nu][j + 1], O[nu][j], I[nu][j], I[nu][j + 1], { face: 'edgeU1', i: nu, j, nu, nv, u: 1, v });
  }
  const kept = [];
  const cols = [];
  for (const { tri, tag } of quads) {
    const [a, b, c] = tri;
    const cr = cross(sub(b, a), sub(c, a));
    if (len(cr) <= 1e-9) continue;
    const ctr = mul(add(add(a, b), c), 1 / 3);
    kept.push(tri);
    cols.push(colorFn({ c: ctr, n: norm(cr), ...tag }));
  }
  part.solid(kept, (f) => cols[f.i], {}, label);
}

/** Mirror every triangle of a part across x = 0, keeping outward winding. */
function mirrorX(part) {
  for (const t of part.tris) {
    for (const v of t.v) v[0] = -v[0];
    const tmp = t.v[1];
    t.v[1] = t.v[2];
    t.v[2] = tmp;
  }
}

/** Regular polygon in XY for extrude()/extract. */
function ngon(n, r, phaseDeg = 0) {
  return Array.from({ length: n }, (_, i) => {
    const a = (phaseDeg * DEG) + (i / n) * TAU;
    return [r * Math.cos(a), r * Math.sin(a)];
  });
}

// =============================================================================================
// 1 & 2. hero_shoulder_plate_l / hero_shoulder_plate_r
// =============================================================================================
function buildShoulder(lod, side) {
  const hi = lod === 0;
  const name = side === 'l' ? 'hero_shoulder_plate_l' : 'hero_shoulder_plate_r';
  const part = new Part(name);
  const THICK = 0.026;
  const plateRows = hi ? { nu: 4, nv: 8 } : { nu: 2, nv: 4 };

  const specs = side === 'l'
    ? [
        { x0: -0.05, x1: 0.155, cy: 0.0, ry: 0.198, rz: 0.204, halfDeg: 112, label: 'plate_inner' },
        { x0: 0.075, x1: 0.275, cy: -0.012, ry: 0.193, rz: 0.193, halfDeg: 108, label: 'plate_mid' },
        { x0: 0.198, x1: 0.395, cy: -0.028, ry: 0.178, rz: 0.174, halfDeg: 102, clipBack: 30, label: 'plate_outer' },
      ]
    : [
        { x0: -0.05, x1: 0.21, cy: 0.0, ry: 0.198, rz: 0.204, halfDeg: 112, label: 'plate_inner' },
        { x0: 0.13, x1: 0.345, cy: -0.008, ry: 0.191, rz: 0.193, halfDeg: 114, label: 'plate_outer' },
        { x0: 0.295, x1: 0.395, cy: 0.030, ry: 0.168, rz: 0.170, halfDeg: 88, label: 'cap_outer' },
      ];

  // Surface point + outward normal on a curved plate spec at x and v in [0,1].
  function specPoint(sp, x, v) {
    const u = clamp((x - sp.x0) / (sp.x1 - sp.x0), 0, 1);
    const half = sp.halfDeg * DEG;
    const k = smooth((u - 0.55) / 0.45);
    const a0 = -half + (sp.clipFront ?? 0) * DEG * k;
    const a1 = half - (sp.clipBack ?? 0) * DEG * k;
    const ang = lerp(a0, a1, v);
    const flare = 1 + 0.025 * Math.sin(u * Math.PI);
    const p = [x, sp.cy + sp.ry * flare * Math.cos(ang), sp.rz * flare * Math.sin(ang)];
    const ny = Math.cos(ang) / sp.ry, nz = Math.sin(ang) / sp.rz;
    const nl = Math.hypot(ny, nz);
    return { p, n: [0, ny / nl, nz / nl] };
  }

  function makePlate(sp) {
    const { nu, nv } = plateRows;
    const P = (u, v) => {
      const x = lerp(sp.x0, sp.x1, u);
      const half = sp.halfDeg * DEG;
      const k = smooth((u - 0.55) / 0.45);
      const a0 = -half + (sp.clipFront ?? 0) * DEG * k;
      const a1 = half - (sp.clipBack ?? 0) * DEG * k;
      const ang = lerp(a0, a1, v);
      const flare = 1 + 0.025 * Math.sin(u * Math.PI);
      return [x, sp.cy + sp.ry * flare * Math.cos(ang), sp.rz * flare * Math.sin(ang)];
    };
    thickGrid(part, nu, nv, P, THICK, ({ face, j, nv: rows, n }) => {
      if (face === 'edgeV0' || face === 'edgeV1') return BRASS_D;
      if (face === 'edgeU0' || face === 'edgeU1') return TEAL_DD;
      if (face === 'inner') return TEAL_D;
      if (rows >= 6) {
        if (j === 0 || j === rows - 1) return BRASS; // rim trim
        if (j === 3 || j === 4) return TEAL_L;       // light crown band
        return TEAL;
      }
      if (j === 0 || j === rows - 1) return BRASS;
      if (j === 1) return TEAL_L;
      return TEAL;
    }, sp.label, -1);
  }
  for (const sp of specs) makePlate(sp);

  // linen pad peeking beyond the lower plate edges (kept safely inside the plates)
  {
    const nu = hi ? 3 : 2, nv = hi ? 5 : 3;
    const padX1 = side === 'l' ? 0.240 : 0.285;
    const P = (u, v) => {
      const x = lerp(-0.035, padX1, u);
      const ang = lerp(-118 * DEG, 118 * DEG, v);
      const flare = 1 + 0.02 * Math.sin(u * Math.PI);
      return [x, 0.006 + 0.176 * flare * Math.cos(ang), 0.176 * flare * Math.sin(ang)];
    };
    thickGrid(part, nu, nv, P, 0.016, ({ face, n }) => {
      if (face.startsWith('edge') || n[1] < -0.3) return LINEN_D;
      return LINEN;
    }, 'linen_pad', 1);
  }

  if (side === 'r') {
    // orange painted stripe wrapping over the inner plate (asymmetric to L)
    const A = specs[0];
    const stripeP = (su, v) => {
      const x = lerp(0.022, 0.086, su);
      const { p, n } = specPoint(A, x, v);
      return add(p, mul(n, THICK / 2 + 0.003));
    };
    thickGrid(part, 1, hi ? 6 : 4, stripeP, 0.012, ({ face }) => {
      if (face === 'inner' || face === 'edgeV0' || face === 'edgeV1') return ORANGE_D;
      return ORANGE;
    }, 'orange_stripe', -1);
  }

  // Brass rivets sitting on the actual outer plate surface
  const rivetDefs = side === 'l'
    ? [[0, 0.035, -60], [0, 0.095, 30], [1, 0.13, 45], [1, 0.21, -40], [1, 0.245, 35], [2, 0.29, 0], [2, 0.345, -42]]
    : [[0, -0.01, 0], [0, 0.07, -52], [0, 0.14, 40], [1, 0.19, -36], [1, 0.25, 0], [1, 0.30, 42],
       [1, 0.205, 72], [1, 0.315, -68], [2, 0.345, 14], [2, 0.365, -26]];
  const useRivets = hi ? rivetDefs : rivetDefs.filter((_, i) => i % (rivetDefs.length > 8 ? 3 : 2) === 0);
  for (const [si, x, angDeg] of useRivets) {
    const sp = specs[si];
    const v = clamp((angDeg + sp.halfDeg) / (2 * sp.halfDeg), 0.06, 0.94);
    const { p, n } = specPoint(sp, x, v);
    const pos = add(p, mul(n, THICK / 2 + 0.002));
    part.ico({ r: hi ? 0.0115 : 0.014, detail: 0, color: BRASS_L, at: pos });
  }

  if (side === 'l') {
    // orange painted chevron patch on the mid plate front-top (no letters)
    const B = specs[1];
    const v = (-30 + B.halfDeg) / (2 * B.halfDeg);
    const { p, n } = specPoint(B, 0.185, v);
    const pos = add(p, mul(n, THICK / 2 + 0.004));
    const ax = Math.atan2(-n[1], n[2]) / DEG;
    const chev = [[-0.034, -0.040], [0.002, -0.040], [0.038, 0.0], [0.002, 0.040], [-0.034, 0.040], [-0.004, 0.0]];
    part.extrude({ poly: chev, depth: hi ? 0.010 : 0.009, bevel: hi ? 0.0022 : 0,
      color: ({ n: ln }) => (Math.abs(ln[2]) > 0.7 ? ORANGE : ORANGE_D), at: pos, rot: [ax, 0, 0] });
  }

  if (side === 'r') mirrorX(part);
  return part;
}

// =============================================================================================
// 3. hero_rocket_pack
// =============================================================================================
function buildRocketPack(lod) {
  const hi = lod === 0;
  const name = 'hero_rocket_pack';
  const part = new Part(name);
  const seg = hi ? 12 : 8;

  // --- central teal-gray housing ---
  part.box({ size: [0.22, 0.30, 0.145], bevel: hi ? 0.028 : 0.02, color: ({ n, c }) => {
    if (n[1] > 0.5) return TEAL_L;
    if (n[2] < -0.5) return TEAL_D;
    return TEAL;
  }, at: [0, 0.015, 0.078] });
  // back mount plate against the spine
  part.box({ size: [0.26, 0.095, 0.032], bevel: hi ? 0.010 : 0.006, color: TEAL_DD, at: [0, 0.055, 0.016] });
  // brass bands wrapping the housing
  part.box({ size: [0.236, 0.036, 0.158], bevel: hi ? 0.008 : 0.004, color: BRASS, at: [0, 0.108, 0.078] });
  part.box({ size: [0.236, 0.030, 0.158], bevel: hi ? 0.008 : 0.004, color: BRASS_D, at: [0, -0.080, 0.078] });
  if (hi) {
    // band rivets
    for (const sx of [-0.094, 0.094]) {
      part.ico({ r: 0.010, detail: 0, color: BRASS_L, at: [sx, 0.108, 0.160] });
      part.ico({ r: 0.010, detail: 0, color: BRASS_L, at: [sx, -0.080, 0.160] });
    }
  }

  // --- twin thruster pods (left/right) ---
  const podX = 0.175, podZ = 0.128;
  const podProfHi = [[0.056, -0.175], [0.078, -0.166], [0.083, -0.128], [0.083, 0.070], [0.077, 0.120], [0.060, 0.154], [0.038, 0.174]];
  const podProfLo = [[0.058, -0.175], [0.083, -0.140], [0.083, 0.075], [0.072, 0.135], [0.040, 0.174]];
  for (const sx of [-1, 1]) {
    const cx = sx * podX;
    revolve(part, hi ? podProfHi : podProfLo, seg,
      (r, th, y) => [cx + r * Math.sin(th), y, podZ + r * Math.cos(th)],
      ({ c, n }) => {
        if (n[1] > 0.5) return TEAL_L;
        if (n[2] < -0.25) return TEAL_D;
        if (c[2] < podZ - 0.035) return TEAL_D;
        return TEAL;
      }, 'pod');
    // flared nozzle pointing down (-Y)
    const nozHi = [[0.048, -0.178], [0.082, -0.178], [0.093, -0.218], [0.099, -0.258],
      [0.079, -0.258], [0.068, -0.220], [0.048, -0.198]];
    const nozLo = [[0.050, -0.178], [0.084, -0.178], [0.099, -0.258], [0.076, -0.258], [0.050, -0.200]];
    revolve(part, hi ? nozHi : nozLo, seg,
      (r, th, y) => [cx + r * Math.sin(th), y, podZ + r * Math.cos(th)],
      ({ c, n }) => {
        if (c[1] < -0.238) return n[1] < -0.5 ? BRASS_D : BRASS;
        if (c[1] < -0.205) return n[1] > 0.25 ? BRASS_L : BRASS;
        return BRASS_D;
      }, 'nozzle');
  }

  // orange painted band on right pod (asymmetry)
  part.ring({ R: 0.084, section: [[-0.002, -0.024], [0.007, -0.018], [0.007, 0.018], [-0.002, 0.024]],
    seg: hi ? 12 : 8, color: ORANGE, at: [podX, 0.055, podZ] });
  if (hi) {
    // small orange painted tick marks on the left pod top
    for (let k = 0; k < 3; k += 1) {
      part.box({ size: [0.030, 0.016, 0.012], bevel: 0.003, color: ORANGE_D,
        at: [-podX - 0.070, 0.115 + k * 0.028, podZ - 0.020], rot: [0, -32, 0] });
    }
  }

  // --- wing-stub fins (outer sides, swept back +Z) ---
  const finPoly = [[-0.060, -0.035], [-0.095, 0.095], [-0.190, 0.130], [-0.300, 0.070], [-0.230, 0.010], [-0.130, -0.055]];
  for (const sx of [-1, 1]) {
    part.extrude({ poly: finPoly, depth: hi ? 0.032 : 0.028, bevel: hi ? 0.007 : 0,
      color: ({ c, n }) => {
        if (c[0] < -0.248) return ORANGE;
        if (c[0] < -0.228) return ORANGE_D;
        if (c[1] > 0.06) return TEAL_L;
        return TEAL;
      },
      at: [sx * 0.246, 0.085, 0.0], rot: [0, 90, 0] });
  }

  // --- top carry handle (arch tube, brass ends + linen grip) ---
  const handlePts = hi
    ? [[-0.075, 0.175, 0.072], [-0.078, 0.225, 0.074], [-0.052, 0.256, 0.076], [0.0, 0.263, 0.078],
       [0.052, 0.256, 0.076], [0.078, 0.225, 0.074], [0.075, 0.175, 0.072]]
    : [[-0.075, 0.175, 0.072], [-0.06, 0.252, 0.076], [0.0, 0.263, 0.078], [0.06, 0.252, 0.076], [0.075, 0.175, 0.072]];
  part.tube({ points: handlePts, radii: hi ? 0.018 : 0.020, seg: hi ? 6 : 4,
    color: ({ span }) => (span === 1 || span === 2 ? LINEN_D : BRASS_D), label: 'handle' });

  // --- linen heat-blanket patch on the housing back between the pods ---
  part.box({ size: [0.125, 0.158, 0.022], bevel: hi ? 0.009 : 0.005,
    color: ({ n }) => (n[2] > 0.5 ? LINEN : LINEN_D), at: [0.0, -0.008, 0.153], rot: [0, 0, 3] });
  if (hi) {
    // quilted stitch seams + patch corner tabs
    part.box({ size: [0.090, 0.010, 0.008], bevel: 0, color: LINEN_D, at: [0.0, 0.020, 0.166], rot: [0, 0, 3] });
    part.box({ size: [0.090, 0.010, 0.008], bevel: 0, color: LINEN_D, at: [0.0, -0.045, 0.166], rot: [0, 0, 3] });
    part.box({ size: [0.010, 0.070, 0.008], bevel: 0, color: LINEN_L, at: [-0.035, -0.012, 0.166], rot: [0, 0, 3] });
    part.box({ size: [0.010, 0.070, 0.008], bevel: 0, color: LINEN_L, at: [0.035, -0.012, 0.166], rot: [0, 0, 3] });
  }

  // --- emissive nozzle cores (named child node `emissive_slot`) ---
  const glow = new Part('emissive_slot', [0.0, -0.244, 0.128]);
  for (const sx of [-1, 1]) {
    glow.lathe({
      profile: [[0.059, -0.258], [0.059, -0.234], [0.046, -0.226]],
      seg: hi ? 10 : 8,
      color: ({ c }) => {
        const r = Math.hypot(c[0], c[2]);
        return r < 0.034 ? GLOW_ORANGE : GLOW_CYAN;
      },
      at: [sx * podX, 0, podZ],
    });
  }
  return [part, glow];
}

// =============================================================================================
// 4. hero_utility_belt
// =============================================================================================
function buildUtilityBelt(lod) {
  const hi = lod === 0;
  const name = 'hero_utility_belt';
  const part = new Part(name);
  const RX = 0.25, RZ = 0.205;
  const seg = hi ? 16 : 12;

  // --- thick elliptical belt band (linen with teal-gray leather edging) ---
  const bandLoop = [[0.895, -0.060], [1.0, -0.060], [1.0, -0.036], [1.0, 0.052], [1.0, 0.080], [0.895, 0.080]];
  revolve(part, bandLoop, seg, (r, th, y) => [RX * r * Math.sin(th), y, RZ * r * Math.cos(th)],
    ({ c, n }) => {
      const outDot = n[0] * c[0] / (RX * RX) + n[2] * c[2] / (RZ * RZ);
      if (outDot < 0.2) return TEAL_DD; // inner wall / top+bottom faces
      if (c[1] < -0.034 || c[1] > 0.050) return TEAL_D; // leather piping
      return LINEN;
    }, 'belt_band');
  // thin brass keepers at the sides
  for (const ang of [58, 122, 238, 302]) {
    const a = ang * DEG;
    part.box({ size: [0.026, 0.142, 0.020], bevel: hi ? 0.006 : 0, color: BRASS,
      at: [RX * 0.99 * Math.sin(a), 0.010, RZ * 0.99 * Math.cos(a)], rot: [0, ang, 0] });
  }

  // --- chunky brass hex buckle at front (-Z) ---
  const hex = ngon(6, 0.066, 0);
  part.extrude({ poly: hex, depth: 0.030, bevel: hi ? 0.007 : 0, color: ({ n }) => (n[2] < -0.5 ? BRASS_L : BRASS),
    at: [0, 0.012, -0.214] });
  part.extrude({ poly: ngon(6, 0.044, 0), depth: 0.012, bevel: 0, color: BRASS_D, at: [0, 0.012, -0.232] });
  part.box({ size: [0.018, 0.060, 0.012], bevel: 0.003, color: BRASS_L, at: [0, 0.012, -0.238] });
  if (hi) {
    part.box({ size: [0.110, 0.014, 0.016], bevel: 0.004, color: BRASS_L, at: [0, 0.012, -0.229] });
  }

  // --- three pouches of different sizes on the belt ---
  const polar = (thetaDeg, out = 0) => {
    const a = thetaDeg * DEG;
    return [RX * Math.sin(a) + out * Math.sin(a), RZ * Math.cos(a) + out * Math.cos(a)];
  };
  const pouches = [
    { theta: 142, size: [0.118, 0.140, 0.060], y: -0.018, out: 0.020, body: LINEN_D, flap: LINEN_L, stud: BRASS_L, label: 'pouch_big' },
    { theta: 220, size: [0.098, 0.118, 0.052], y: -0.008, out: 0.018, body: TEAL, flap: LINEN, stud: BRASS_L, label: 'pouch_mid' },
    { theta: 38, size: [0.082, 0.096, 0.046], y: 0.004, out: 0.015, body: LINEN, flap: TEAL_D, stud: BRASS_L, label: 'pouch_small' },
  ];
  for (const po of pouches) {
    const a = po.theta * DEG;
    const [px, pz] = polar(po.theta, po.out);
    const [ox, oz] = [Math.sin(a), Math.cos(a)]; // outward
    const [tx, tz] = [Math.cos(a), -Math.sin(a)]; // tangent
    part.box({ size: po.size, bevel: hi ? 0.013 : 0, color: ({ n }) => (n[1] < -0.4 ? TEAL_D : po.body),
      at: [px, po.y, pz], rot: [0, po.theta, 0] });
    const fy = po.y + po.size[1] * 0.36;
    part.box({ size: [po.size[0] * 1.06, po.size[1] * 0.36, po.size[2] * 1.20], bevel: hi ? 0.010 : 0,
      color: po.flap, at: [px + ox * 0.006, fy, pz + oz * 0.006], rot: [0, po.theta, 0] });
    // brass stud on flap
    const sy = fy - po.size[1] * 0.05;
    const sOff = po.size[2] * 0.60 + 0.004;
    if (hi) part.ico({ r: 0.011, detail: 0, color: po.stud, at: [px + ox * sOff, sy, pz + oz * sOff] });
    else part.box({ size: [0.020, 0.020, 0.016], bevel: 0, color: po.stud, at: [px + ox * sOff, sy, pz + oz * sOff], rot: [0, po.theta, 0] });
    // hanging belt loop behind pouch top
    if (hi) part.box({ size: [0.024, 0.070, 0.018], bevel: 0.004, color: BRASS_D,
      at: [px - ox * 0.022, 0.030, pz - oz * 0.022], rot: [0, po.theta, 0] });
    void tx; void tz;
  }

  // --- small tool loop on left hip (+X) ---
  const loopPts = [];
  const loopN = hi ? 10 : 8;
  for (let i = 0; i < loopN; i += 1) {
    const a = (i / loopN) * TAU;
    loopPts.push([0.242, -0.030 + 0.074 * Math.cos(a), 0.030 + 0.044 * Math.sin(a)]);
  }
  closedTube(part, loopPts, hi ? 0.009 : 0.011, hi ? 4 : 4,
    ({ n }) => (n[0] > 0.3 ? BRASS : BRASS_D), 'tool_loop', () => [1, 0, 0]);
  if (hi) part.box({ size: [0.022, 0.060, 0.030], bevel: 0.005, color: TEAL_D, at: [0.234, 0.045, 0.030] });

  // --- coil of rope hanging on the back-right hip (azimuth 280 deg) ---
  const hipT = 280 * DEG;
  const hipOut = [Math.sin(hipT), 0, Math.cos(hipT)]; // radial outward (-0.985, 0, 0.174)
  const hipBase = [RX * hipOut[0], 0, RZ * hipOut[2]];
  const ringSpecs = hi
    ? [[0.050, -0.012, 0.011, 0], [0.057, -0.006, 0.013, 1], [0.062, -0.016, 0.010, 2]]
    : [[0.054, -0.012, 0.012, 0], [0.061, -0.010, 0.010, 1]];
  ringSpecs.forEach(([R, yc, thick, layer], idx) => {
    const outOff = 0.002 + layer * 0.003;
    part.ring({ R, section: [[-thick, -thick], [thick, -thick], [thick, thick], [-thick, thick]],
      seg: hi ? 12 : 8, color: ({ n, c }) => (n[0] * hipOut[0] + n[2] * hipOut[2] < -0.2 ? BRASS_D : idx % 2 ? LINEN_D : LINEN),
      at: [hipBase[0] + hipOut[0] * outOff, yc, hipBase[2] + hipOut[2] * outOff], rot: [0, 10, 90] });
  });
  // rope tail strap hanging below the coil
  const tailPts = hi
    ? [[-0.242, -0.060, 0.068], [-0.248, -0.085, 0.072], [-0.245, -0.109, 0.078]]
    : [[-0.242, -0.060, 0.068], [-0.245, -0.109, 0.078]];
  strap(part, tailPts, { width: 0.016, thick: 0.012, color: LINEN_D, label: 'rope_tail', normalHint: [hipOut[0], 0, hipOut[2]] });

  // small brass rivet studs along the band (LOD0 only)
  if (hi) {
    for (const ang of [90, 270, 0, 180]) {
      const a = ang * DEG;
      part.ico({ r: 0.010, detail: 0, color: BRASS_L, at: [RX * 0.98 * Math.sin(a), 0.012, RZ * 0.98 * Math.cos(a)] });
    }
  }
  return part;
}

// =============================================================================================
// 5. hero_cape_short
// =============================================================================================
function buildCapeShort(lod) {
  const hi = lod === 0;
  const name = 'hero_cape_short';
  const part = new Part(name);
  const nu = hi ? 20 : 10;
  const nv = hi ? 8 : 5;

  const yTop = -0.006;
  const hemY = -0.820;
  const notch = (q) => {
    const b1 = 0.092 * Math.exp(-(((q - 0.20) / 0.048) ** 2));
    const b2 = 0.070 * Math.exp(-(((q - 0.70) / 0.042) ** 2));
    const b3 = 0.020 * Math.sin(q * 21 + 0.7) * 0.5 + 0.010;
    return b1 + b2 + Math.max(0, b3);
  };
  const widthAt = (v) => lerp(0.285, 0.352, smooth(v)) + 0.008 * Math.sin(v * 3.1);
  const zBase = (v) => 0.030 + 0.165 * Math.pow(v, 1.15);
  const foldZ = (q, v) => 0.017 * Math.cos(TAU * 4 * q) * (0.25 + 0.75 * v);

  const P = (u, v) => {
    const q = u;
    const uu = u * 2 - 1;
    const w = widthAt(v);
    const x = uu * w + 0.010 * v * Math.sin(v * 4.2); // slight lean/asymmetry
    const y = yTop + ((hemY + notch(q)) - yTop) * v;
    const z = zBase(v) + foldZ(q, v);
    return [x, y, z];
  };

  // --- main heavy cloth sheet ---
  thickGrid(part, nu, nv, P, 0.022, ({ face, n }) => {
    if (face !== 'outer' && face !== 'inner') return TEAL_DD;
    if (n[2] < -0.25) return TEAL; // inner face (front view)
    if (n[2] > 0.2) return TEAL; // outer face
    return TEAL_D;
  }, 'cape_sheet', 1);

  // --- 4 heavy vertical fold ridges (closed solids) ---
  const us = [0.125, 0.375, 0.625, 0.875];
  us.forEach((q, idx) => {
    const steps = hi ? 6 : 4;
    const pts = [];
    for (let k = 0; k <= steps; k += 1) {
      const v = lerp(0.10, 0.985, k / steps);
      const u = clamp(q + 0.008 * Math.sin(v * 5 + idx), 0, 1);
      const p = P(u, v);
      pts.push([p[0], p[1], p[2] + 0.016]);
    }
    const wFn = (i) => lerp(0.040, 0.068, i / steps);
    strap(part, pts, { width: wFn, thick: 0.030,
      color: ({ n }) => (n[2] > 0.35 ? TEAL_L : n[2] < -0.3 ? TEAL_D : TEAL), label: `fold_${idx}a`, normalHint: [0, 0, 1] });
  });

  // --- orange trim stripe across the lower third (rises over each fold ridge) ---
  const stripePts = [];
  const stripeN = hi ? 16 : 9;
  for (let k = 0; k <= stripeN; k += 1) {
    const u = lerp(0.03, 0.97, k / stripeN);
    const p = P(u, 0.80);
    let bump = 0;
    for (const r of us) bump = Math.max(bump, Math.exp(-(((u - r) / 0.045) ** 2)));
    stripePts.push([p[0], p[1], p[2] + 0.012 + 0.024 * bump]);
  }
  strap(part, stripePts, { width: 0.038, thick: 0.012,
    color: ({ n }) => (n[2] < -0.2 ? ORANGE_D : ORANGE), label: 'orange_stripe', normalHint: [0, 0, 1] });

  // --- shoulder clasp bar with 2 brass discs ---
  part.box({ size: [0.560, 0.050, 0.050], bevel: hi ? 0.012 : 0.006, color: ({ n }) => (n[1] > 0.5 ? BRASS_L : BRASS_D),
    at: [0, 0.008, 0.028] });
  if (hi) {
    // linen yoke strip under the bar
    strap(part, [[-0.245, -0.020, 0.020], [-0.12, -0.028, 0.024], [0.0, -0.030, 0.026], [0.12, -0.028, 0.024], [0.245, -0.020, 0.020]],
      { width: 0.030, thick: 0.020, color: LINEN_D, label: 'yoke_trim', normalHint: [0, 0, 1] });
  }
  for (const sx of [-1, 1]) {
    part.extrude({ poly: ngon(hi ? 8 : 6, 0.052, 22.5), depth: hi ? 0.028 : 0.024, bevel: hi ? 0.006 : 0,
      color: ({ n }) => (n[2] > 0.5 ? BRASS_L : BRASS), at: [sx * 0.190, 0.010, 0.062] });
    if (hi) {
      part.ico({ r: 0.015, detail: 0, color: BRASS_D, at: [sx * 0.190, 0.010, 0.079] });
      part.ico({ r: 0.006, detail: 0, color: TEAL_DD, at: [sx * 0.190, 0.010, 0.092] });
    }
  }
  return part;
}

// =============================================================================================
// Build + pack + sidecars
// =============================================================================================

const DEFS = [
  {
    name: 'hero_shoulder_plate_l',
    parts: (lod) => [buildShoulder(lod, 'l')],
    meta: {
      attach_bone: 'upperarm_l',
      attach_offset_m: [0.0, 0.06, 0.0],
      socket_role: 'shoulder_plate_l',
      wave: 1,
      lane: 'W1-D',
      aether_use: 'Left shoulder pauldron of overlapping teal-gray plates with brass trim, linen pad edge, rivets, orange chevron patch and a chipped outer corner.',
      tags: ['hero_gear', 'shared'],
    },
  },
  {
    name: 'hero_shoulder_plate_r',
    parts: (lod) => [buildShoulder(lod, 'r')],
    meta: {
      attach_bone: 'upperarm_r',
      attach_offset_m: [0.0, 0.06, 0.0],
      socket_role: 'shoulder_plate_r',
      wave: 1,
      lane: 'W1-D',
      aether_use: 'Right shoulder pauldron with an asymmetric two-plate split, outer cap, brass trim, linen pad edge and orange painted stripe.',
      tags: ['hero_gear', 'shared'],
    },
  },
  {
    name: 'hero_rocket_pack',
    parts: (lod) => buildRocketPack(lod),
    meta: {
      attach_bone: 'spine_03',
      attach_offset_m: [0.0, 0.10, 0.22],
      socket_role: 'rocket_pack',
      wave: 1,
      lane: 'W1-D',
      aether_use: 'Twin-thruster backpack with teal-gray housing, brass bands, fat thruster pods, flared nozzles, linen heat-blanket patch, carry handle and wing-stub fins.',
      tags: ['hero_gear', 'shared'],
      emissive_slot: true,
    },
  },
  {
    name: 'hero_utility_belt',
    parts: (lod) => [buildUtilityBelt(lod)],
    meta: {
      attach_bone: 'pelvis',
      attach_offset_m: [0.0, 0.0, 0.0],
      socket_role: 'utility_belt',
      wave: 1,
      lane: 'W1-D',
      aether_use: 'Waist utility belt with thick linen band, brass hex buckle, three flap pouches, a tool loop and a coiled rope on the hip.',
      tags: ['hero_gear', 'shared'],
    },
  },
  {
    name: 'hero_cape_short',
    parts: (lod) => [buildCapeShort(lod)],
    meta: {
      attach_bone: 'spine_03',
      attach_offset_m: [0.0, 0.10, 0.18],
      socket_role: 'cape',
      wave: 1,
      lane: 'W1-D',
      aether_use: 'Short heavy teal-gray cape with a brass-disc clasp bar, four vertical folds, an orange trim stripe and a torn uneven hem.',
      tags: ['hero_gear', 'shared'],
    },
  },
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
  return { tris, min, max, size: [0, 1, 2].map((c) => max[c] - min[c]), nodes: nodes.map((n) => n.name) };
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
  const sidecar = {
    id: def.name,
    size_m: s0.size.map((v) => Number(v.toFixed(2))),
    place: 'wearable',
    solid: false,
    tris_lod0: s0.tris,
    tris_lod1: s1.tris,
    ...def.meta,
  };
  fs.writeFileSync(path.join(outDir, `${def.name}.json`), JSON.stringify(sidecar, null, 2) + '\n');
  console.log(`${def.name}: lod0=${s0.tris} lod1=${s1.tris} (${(s1.tris / s0.tris * 100).toFixed(1)}%) size=${s0.size.map((v) => v.toFixed(2)).join('x')} min_y=${s0.min[1].toFixed(3)} nodes=[${s1.nodes.join(',')}]`);
}

const only = process.argv.slice(2);
for (const def of DEFS) {
  if (only.length && !only.includes(def.name)) continue;
  buildAsset(def);
}
