#!/usr/bin/env node
// build_wave1_hexhand.mjs — Wave 1 lane W1-C: Hexhand hero gear (7 wearables).
// Deterministic generator: authored LOD0 + authored LOD1 -> lod.mjs (gltfpack -noq -kn -km -si 1.0)
// -> GLBs + sidecars in aether/assets/models/generated/hero_hexhand/.
//
// Usage: node assets/tools/generated-pipeline/generators/hero_hexhand/build_wave1_hexhand.mjs [asset ...]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds, shade, DEG, norm } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');
const REPO = path.resolve(PIPE, '../../..');
const FOLDER = 'hero_hexhand';
const RAW = path.join(REPO, '_work/generated_assets', FOLDER, 'raw');
const OUT = path.join(REPO, 'aether/assets/models/generated', FOLDER);

const TAU = Math.PI * 2;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };

// ---------------------------------------------------------------------------------------------
// Family palette (sat <= 0.62 except magenta glow <= 0.75; channels >= 0x22, max <= 0xF2)
// ---------------------------------------------------------------------------------------------
const BRASS = '#B68B46';
const BRASS_L = shade(BRASS, 0.24);
const BRASS_D = shade(BRASS, -0.24);
const BRASS_DD = shade(BRASS, -0.36);
const TEAL = '#395463';
const TEAL_L = shade(TEAL, 0.22);
const TEAL_D = shade(TEAL, -0.22);
const LINEN = '#D9C9A8';
const LINEN_L = shade(LINEN, 0.10);
const LINEN_D = shade(LINEN, -0.20);
const TIMBER = '#6B4A32';
const TIMBER_L = shade(TIMBER, 0.20);
const TIMBER_D = shade(TIMBER, -0.22);
const PLUM = '#4E3B45';
const MAG = '#C65A9E';
const MAG_D = shade(MAG, -0.15);
const MAG_L = shade(MAG, 0.18);
const GLOW = '#D94AA8';
const GLOW_L = '#E27ABA';
const GLOW_D = shade(GLOW, -0.10);

// ---------------------------------------------------------------------------------------------
// Closed-solid helpers
// ---------------------------------------------------------------------------------------------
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

function strap(part, points, { width, thick, color, label = 'strap', normalHint = [0, 0, 1], xf = {} }) {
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
  part.solid(tris, color, xf, label);
}

/** Closed thick sheet from a parametric centre surface P(u,v) (u,v in [0,1]). */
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

function hexPts(r, offDeg = 30) {
  return Array.from({ length: 6 }, (_, i) => {
    const a = offDeg * DEG + (i / 6) * TAU;
    return [r * Math.cos(a), r * Math.sin(a)];
  });
}
function diamondPts(rx, ry) {
  return [[rx, 0], [0, ry], [-rx, 0], [0, -ry]];
}

const BASIS_PX = [[0, 0, -1], [0, 1, 0], [1, 0, 0]]; // local +Z -> world +X
function localAt(center, basis, local) {
  const [bx, by, bz] = basis;
  return [0, 1, 2].map((i) => center[i] + bx[i] * local[0] + by[i] * local[1] + bz[i] * local[2]);
}

// =============================================================================================
// 1. hexhand_card_holster — hip belt + card holster (0.46 x 0.24 x 0.28), origin waist centre
// =============================================================================================
function buildCardHolster(lod) {
  const hi = lod === 0;
  const p = new Part('hexhand_card_holster');
  const RX = 0.175, RZ = 0.123;
  const beltMap = (r, th, y) => [RX * r * Math.sin(th), y, RZ * r * Math.cos(th)];

  // --- leather belt band around Y ---
  const beltLoop = hi
    ? [[0.955, -0.032], [1.012, -0.032], [1.024, -0.018], [1.024, 0.018], [1.012, 0.032], [0.955, 0.032]]
    : [[0.955, -0.032], [1.024, -0.032], [1.024, 0.032], [0.955, 0.032]];
  revolve(p, beltLoop, hi ? 14 : 10, beltMap, ({ n }) => (n[1] > 0.45 ? TIMBER_L : n[1] < -0.45 ? TIMBER_D : TIMBER), 'belt_band');
  // teal-gray center stripe on the belt
  const stripeLoop = [[1.022, -0.007], [1.040, -0.005], [1.040, 0.005], [1.022, 0.007]];
  revolve(p, stripeLoop, hi ? 14 : 10, beltMap, ({ n }) => (n[1] > 0.5 ? TEAL_L : TEAL), 'belt_stripe');
  // belt keepers
  const keeperAngles = hi ? [55, -125, -155] : [55, -140];
  for (const deg of keeperAngles) {
    const th = deg * DEG;
    p.box({
      size: [0.030, 0.082, 0.020], bevel: 0,
      color: TIMBER_D, at: [RX * 1.045 * Math.sin(th), 0, RZ * 1.045 * Math.cos(th)], rot: [0, deg, 0],
    });
  }
  // rivets on belt
  const rivetAngles = hi ? [-65, -35, 35, 120] : [-35, 35, 120];
  for (const deg of rivetAngles) {
    const th = deg * DEG;
    p.ico({ r: 0.010, detail: 0, color: BRASS_L, at: [RX * 1.045 * Math.sin(th), 0, RZ * 1.045 * Math.cos(th)] });
  }

  // --- brass hex buckle at front (-Z) with magenta inset ---
  const BZ = -RZ * 1.02 - 0.010;
  p.extrude({ poly: hexPts(0.062, 30), depth: 0.018, bevel: hi ? 0.005 : 0, color: BRASS, at: [0, 0, BZ] });
  p.extrude({ poly: hexPts(0.043, 30), depth: 0.012, bevel: hi ? 0.002 : 0, color: BRASS_D, at: [0, 0, BZ - 0.008] });
  p.extrude({ poly: hexPts(0.030, 30), depth: 0.010, bevel: 0, color: MAG, at: [0, 0, BZ - 0.011] });
  p.ico({ r: 0.012, detail: 0, color: GLOW, at: [0, 0, BZ - 0.017] });

  // --- belt tail strap from buckle toward right side + brass tip ---
  const tailN = hi ? 6 : 4;
  const tailPts = [], tailNrm = [];
  for (let i = 0; i < tailN; i += 1) {
    const t = i / (tailN - 1);
    const th = Math.PI - 0.10 - 0.62 * t;
    tailPts.push([RX * 1.032 * Math.sin(th), -0.004 - 0.010 * t, RZ * 1.032 * Math.cos(th)]);
    tailNrm.push([Math.sin(th), 0, Math.cos(th)]);
  }
  strap(p, tailPts, { width: 0.048, thick: 0.014, color: TIMBER_L, label: 'belt_tail', normalHint: tailNrm });
  const thEnd = Math.PI - 0.10 - 0.62;
  p.box({
    size: [0.056, 0.054, 0.014], bevel: hi ? 0.003 : 0, color: BRASS_D,
    at: [RX * 1.040 * Math.sin(thEnd), -0.016, RZ * 1.040 * Math.cos(thEnd)], rot: [0, thEnd / DEG, 0],
  });

  // --- rectangular card case on right hip ---
  const CX = 0.212, CZ = 0.012;
  p.box({ size: [0.060, 0.140, 0.185], bevel: hi ? 0.014 : 0, color: TEAL, at: [CX, 0.018, CZ] });
  p.box({ size: [0.066, 0.022, 0.191], bevel: hi ? 0.005 : 0, color: BRASS, at: [CX, 0.080, CZ] });
  p.box({ size: [0.066, 0.020, 0.191], bevel: hi ? 0.005 : 0, color: BRASS_D, at: [CX, -0.042, CZ] });
  p.box({ size: [0.036, 0.076, 0.100], bevel: hi ? 0.007 : 0, color: TIMBER_D, at: [0.188, 0.0, 0.006] });
  if (hi) {
    p.box({ size: [0.008, 0.124, 0.016], bevel: 0, color: BRASS_D, at: [CX + 0.031, 0.018, CZ + 0.082] });
    p.box({ size: [0.008, 0.124, 0.016], bevel: 0, color: BRASS_D, at: [CX + 0.031, 0.018, CZ - 0.082] });
  }
  // hex boss on outer (+X) face
  p.extrude({ poly: hexPts(0.036, 30), depth: 0.012, bevel: hi ? 0.003 : 0, color: BRASS, basis: BASIS_PX, at: [CX + 0.032, 0.020, CZ] });
  p.extrude({ poly: hexPts(0.022, 30), depth: 0.008, bevel: 0, color: MAG, basis: BASIS_PX, at: [CX + 0.036, 0.020, CZ] });

  // --- 3 card tabs sticking out the top (closed solids) ---
  const tabX = [-0.019, 0, 0.019];
  const tabZ = [0.008, -0.008, 0.018];
  const tabRot = [[3, 5, -4], [0, 0, 2], [-3, -6, 5]];
  for (let k = 0; k < 3; k += 1) {
    const tx = CX + tabX[k], ty = 0.101, tz = CZ + tabZ[k];
    p.box({ size: [0.017, 0.080, 0.132], bevel: hi ? 0.004 : 0, color: MAG, at: [tx, ty, tz], rot: tabRot[k] });
    if (hi || k !== 1) {
      const side = k === 0 ? -1 : 1;
      p.box({
        size: [0.006, 0.062, 0.106], bevel: 0, color: LINEN,
        at: [tx + side * 0.008, ty + 0.002, tz], rot: tabRot[k],
      });
      if (hi) {
        p.box({ size: [0.004, 0.026, 0.026], bevel: 0, color: BRASS_D, at: [tx + side * 0.012, ty + 0.004, tz], rot: [tabRot[k][0], tabRot[k][1], tabRot[k][2] + 45] });
      }
    }
    p.box({ size: [0.019, 0.012, 0.134], bevel: hi ? 0.002 : 0, color: BRASS, at: [tx, ty + 0.038, tz], rot: tabRot[k] });
  }

  // --- small brass bell hanging at front-left hip ---
  const bth = 214 * DEG;
  const bx = RX * 1.03 * Math.sin(bth), bz = RZ * 1.03 * Math.cos(bth);
  p.box({ size: [0.022, 0.054, 0.012], bevel: hi ? 0.003 : 0, color: TIMBER_D, at: [bx, -0.050, bz], rot: [0, bth / DEG, 0] });
  p.ico({ r: 0.019, detail: hi ? 1 : 0, color: BRASS_L, at: [bx, -0.079, bz] });
  p.ico({ r: 0.007, detail: 0, color: BRASS_D, at: [bx, -0.097, bz] });

  return [p];
}

// =============================================================================================
// 2. hexhand_card_fan — five chunky cards fanned from a grip hub (0.55 x 0.42 x 0.07)
// =============================================================================================
function buildCardFan(lod) {
  const hi = lod === 0;
  const p = new Part('hexhand_card_fan');
  const W = 0.210, L = 0.320, T = 0.014;
  const HX = 0.0, HY = 0.068;
  const angles = [-22, 0, 18, 36, 54];
  const zOff = [-0.012, -0.006, 0, 0.006, 0.012];

  for (let k = 0; k < 5; k += 1) {
    const t = angles[k] * DEG;
    const ct = Math.cos(t), st = Math.sin(t);
    const center = [HX + (0.028 + L / 2) * st, HY + (0.028 + L / 2) * ct, zOff[k]];
    const basis = [[ct, -st, 0], [st, ct, 0], [0, 0, 1]];
    const put = (method, opts, local) => p[method]({ ...opts, basis, at: localAt(center, basis, local) });
    // brass card slab
    put('box', { size: [W, L, T], bevel: hi ? 0.0035 : 0, color: BRASS }, [0, 0, 0]);
    // linen front panel + magenta back panel
    put('box', { size: [W - 0.032, L - 0.032, 0.004], bevel: hi ? 0.0015 : 0, color: LINEN }, [0, 0, -(T / 2) - 0.001]);
    put('box', { size: [W - 0.032, L - 0.032, 0.004], bevel: hi ? 0.0015 : 0, color: MAG }, [0, 0, +(T / 2) + 0.001]);
    // front raised brass diamond + magenta dot
    put('extrude', { poly: diamondPts(0.038, 0.050), depth: 0.004, bevel: 0, color: BRASS }, [0, 0.008, -(T / 2) - 0.004]);
    put('ico', { r: 0.010, detail: 0, color: GLOW, scale: [1, 1, 0.5] }, [0, 0.008, -(T / 2) - 0.0075]);
    // back raised brass hex ring (inner magenta plate)
    put('extrude', { poly: hexPts(0.045, 30), depth: 0.004, bevel: hi ? 0.001 : 0, color: BRASS }, [0, 0, +(T / 2) + 0.004]);
    put('extrude', { poly: hexPts(0.031, 30), depth: 0.004, bevel: 0, color: MAG }, [0, 0, +(T / 2) + 0.005]);
  }

  // brass grip hub / fan rivet at the pivot
  p.extrude({ poly: hexPts(0.036, 30), depth: hi ? 0.048 : 0.044, bevel: hi ? 0.006 : 0, color: BRASS, at: [HX, HY, 0] });
  p.extrude({ poly: hexPts(0.024, 30), depth: 0.008, bevel: 0, color: BRASS_L, at: [HX, HY, -0.028] });
  p.extrude({ poly: hexPts(0.022, 30), depth: 0.008, bevel: 0, color: BRASS_D, at: [HX, HY, 0.028] });
  p.ico({ r: 0.012, detail: hi ? 1 : 0, color: GLOW, scale: [1, 1, 0.5], at: [HX, HY, -0.034] });

  return [p];
}

// =============================================================================================
// 3. hexhand_card — single thick card (0.16 x 0.22 x 0.03), origin bottom grip centre
// =============================================================================================
function buildCard(lod) {
  const hi = lod === 0;
  const p = new Part('hexhand_card');
  // brass frame slab (closed solid)
  p.box({ size: [0.160, 0.220, 0.012], bevel: hi ? 0.003 : 0, color: BRASS, at: [0, 0.110, 0] });
  // linen front panel (-Z) + magenta back panel (+Z)
  p.box({ size: [0.126, 0.186, 0.004], bevel: hi ? 0.001 : 0, color: LINEN, at: [0, 0.110, -0.005] });
  p.box({ size: [0.126, 0.186, 0.004], bevel: hi ? 0.001 : 0, color: MAG, at: [0, 0.110, 0.005] });
  // front corner brass studs
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    if (!hi && sx < 0 && sy < 0) continue; // LOD1 trims to 3 studs
    p.ico({ r: 0.006, detail: 0, color: BRASS_L, at: [sx * 0.050, 0.110 + sy * 0.072, -0.009] });
  }
  if (hi) {
    // raised inner brass frame bars on the linen face
    for (const sy of [-1, 1]) p.box({ size: [0.120, 0.005, 0.003], bevel: 0, color: BRASS_D, at: [0, 0.110 + sy * 0.084, -0.0075] });
    for (const sx of [-1, 1]) p.box({ size: [0.005, 0.160, 0.003], bevel: 0, color: BRASS_D, at: [sx * 0.058, 0.110, -0.0075] });
  }
  // front diamond rune (brass outer, magenta cloth inner, glow jewel)
  p.extrude({ poly: diamondPts(0.036, 0.050), depth: 0.003, bevel: hi ? 0.001 : 0, color: BRASS, at: [0, 0.114, -0.0085] });
  p.extrude({ poly: diamondPts(0.022, 0.032), depth: 0.002, bevel: 0, color: MAG, at: [0, 0.114, -0.0095] });
  p.ico({ r: 0.008, detail: hi ? 1 : 0, color: GLOW, scale: [1, 1, 0.35], at: [0, 0.114, -0.010] });
  // back hex symbol (brass outer hex, magenta inner, brass stud)
  p.extrude({ poly: hexPts(0.050, 30), depth: 0.003, bevel: hi ? 0.001 : 0, color: BRASS, at: [0, 0.110, 0.0085] });
  p.extrude({ poly: hexPts(0.034, 30), depth: 0.002, bevel: 0, color: MAG, at: [0, 0.110, 0.0095] });
  p.ico({ r: 0.010, detail: 0, color: BRASS_L, scale: [1, 1, 0.35], at: [0, 0.110, 0.010] });
  if (hi) {
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      p.box({ size: [0.022, 0.022, 0.003], bevel: 0, color: BRASS_D, at: [sx * 0.050, 0.110 + sy * 0.072, 0.008] });
    }
  }
  // leather grip wrap at bottom edge
  p.box({ size: [0.164, 0.024, 0.014], bevel: hi ? 0.003 : 0, color: TIMBER_D, at: [0, 0.020, 0] });
  return [p];
}

// =============================================================================================
// 4. hexhand_staff_head — brass crescent staff head with glowing eye orb (0.35 x 0.38 x 0.14)
// =============================================================================================
function buildStaffHead(lod) {
  const hi = lod === 0;
  const root = new Part('hexhand_staff_head');

  // --- brass collar / socket sleeve at bottom ---
  const collarProf = hi
    ? [[0, 0], [0.046, 0], [0.050, 0.012], [0.050, 0.040], [0.058, 0.052], [0.058, 0.078], [0.048, 0.090], [0.044, 0.118], [0.034, 0.128], [0, 0.128]]
    : [[0, 0], [0.048, 0], [0.056, 0.050], [0.052, 0.086], [0.044, 0.120], [0, 0.128]];
  root.lathe({
    profile: collarProf, seg: hi ? 12 : 7,
    color: ({ band, side }) => {
      if (!hi) return band === 0 || band === 4 ? BRASS_D : (side % 2 ? BRASS : BRASS);
      const cols = [BRASS_D, BRASS_D, BRASS, BRASS_D, BRASS_L, BRASS_D, BRASS, BRASS_L, BRASS_D];
      return cols[Math.min(band, cols.length - 1)];
    },
  });
  // hexagonal nut band around the collar
  revolve(root, [[0.050, 0.040], [0.064, 0.045], [0.064, 0.072], [0.052, 0.078]], 6,
    (r, th, y) => [r * Math.sin(th), y, r * Math.cos(th)],
    ({ n }) => (n[1] > 0.4 ? BRASS_L : n[1] < -0.4 ? BRASS_D : BRASS_DD), 'collar_hex_band');

  // --- two crescent horns cradling the eye ---
  const hornL = hi
    ? [[-0.028, 0.115, 0], [-0.082, 0.138, 0.002], [-0.138, 0.178, 0.008], [-0.156, 0.242, 0.010], [-0.132, 0.302, 0.007], [-0.028, 0.360, 0]]
    : [[-0.028, 0.115, 0], [-0.140, 0.185, 0.006], [-0.150, 0.270, 0.008], [-0.028, 0.360, 0]];
  const hornR = hornL.map(([x, y, z]) => [-x * 0.98, y - (y > 0.3 ? 0.002 : 0), -z]);
  const radL = hi ? [0.026, 0.027, 0.025, 0.021, 0.016, 0.008] : [0.026, 0.025, 0.018, 0.008];
  const radR = hi ? [0.027, 0.028, 0.026, 0.022, 0.016, 0.008] : [0.027, 0.026, 0.018, 0.008];
  root.tube({ points: hornL, radii: radL, seg: hi ? 5 : 4, color: ({ n }) => (n[1] > -0.2 ? BRASS : BRASS_D), label: 'horn_l' });
  root.tube({ points: hornR, radii: radR, seg: hi ? 5 : 4, color: ({ n }) => (n[1] > -0.2 ? BRASS_L : BRASS), label: 'horn_r' });

  // --- brass cup cradling the orb above the collar ---
  const cupProf = hi
    ? [[0, 0.128], [0.034, 0.128], [0.024, 0.152], [0.030, 0.172], [0.044, 0.184], [0.050, 0.194], [0.046, 0.203], [0, 0.203]]
    : [[0, 0.128], [0.032, 0.128], [0.024, 0.158], [0.046, 0.188], [0.046, 0.202], [0, 0.202]];
  root.lathe({
    profile: cupProf, seg: hi ? 10 : 6,
    color: ({ band }) => (band === 1 || band === 4 ? BRASS_L : band === 3 ? BRASS_D : BRASS),
  });
  // back spine rib (adds depth + supports crescent)
  root.tube({
    points: hi
      ? [[0, 0.092, 0.030], [0, 0.170, 0.050], [0, 0.250, 0.058], [0, 0.330, 0.046], [0, 0.358, 0.016]]
      : [[0, 0.092, 0.030], [0, 0.250, 0.058], [0, 0.358, 0.016]],
    radii: hi ? [0.022, 0.020, 0.018, 0.015, 0.009] : [0.022, 0.018, 0.009],
    seg: 4, color: ({ n }) => (n[2] > 0.2 ? BRASS_D : BRASS_DD), label: 'back_rib',
  });
  // 3 small brass prongs rising from the collar and clasping the orb
  for (const deg of [0, 120, 240]) {
    const a = deg * DEG;
    const sa = Math.sin(a), ca = Math.cos(a);
    const pts = hi
      ? [[0.036 * sa, 0.124, 0.036 * ca], [0.060 * sa, 0.166, 0.060 * ca], [0.060 * sa, 0.224, 0.060 * ca], [0.050 * sa, 0.266, 0.050 * ca]]
      : [[0.036 * sa, 0.124, 0.036 * ca], [0.060 * sa, 0.196, 0.060 * ca], [0.050 * sa, 0.266, 0.050 * ca]];
    root.tube({
      points: pts, radii: hi ? [0.013, 0.011, 0.010, 0.005] : [0.013, 0.011, 0.005],
      seg: hi ? 4 : 3, color: BRASS_L, label: 'collar_prong',
    });
  }
  // hanging charm ring at the front (-Z) + link
  root.ring({
    R: 0.024, section: [[-0.006, -0.006], [0.006, -0.005], [0.006, 0.006], [-0.006, 0.006]],
    seg: hi ? 12 : 8, color: ({ side }) => (side === 0 ? BRASS_L : BRASS), at: [0, 0.046, -0.054], rot: [90, 0, 0],
  });
  root.box({ size: [0.012, 0.026, 0.014], bevel: 0, color: BRASS_D, at: [0, 0.086, -0.050] });
  // top hex keystone holding horn tips
  root.extrude({ poly: hexPts(0.022, 30), depth: 0.020, bevel: hi ? 0.003 : 0, color: BRASS, at: [0, 0.364, 0] });

  // --- glowing magenta eye orb = emissive_slot child node ---
  const orb = new Part('emissive_slot', [0, 0.246, 0]);
  orb.ico({
    r: 0.052, detail: hi ? 1 : 0,
    color: ({ c }) => (c[1] > 0.018 ? GLOW_L : c[1] < -0.022 ? GLOW_D : GLOW),
    at: [0, 0.246, 0],
  });

  return [root, orb];
}

// =============================================================================================
// 5. hexhand_half_cape — asymmetric tattered half cape (0.62 x 0.82 x 0.20), origin clasp
// =============================================================================================
function buildHalfCape(lod) {
  const hi = lod === 0;
  const p = new Part('hexhand_half_cape');
  const nu = hi ? 6 : 3, nv = hi ? 8 : 5;
  const thick = 0.016;

  const panels = [
    { wTop: 0.24, xcTop: 0.145, tipX: 0.155, topY: -0.010, tipY: -0.660, zTop: 0.016, zBot: 0.104, zLayer: 0.000, phase: 0.3 },
    { wTop: 0.26, xcTop: 0.315, tipX: 0.335, topY: -0.022, tipY: -0.785, zTop: 0.030, zBot: 0.128, zLayer: 0.012, phase: 1.7 },
    { wTop: 0.26, xcTop: 0.455, tipX: 0.495, topY: -0.008, tipY: -0.700, zTop: 0.022, zBot: 0.118, zLayer: 0.024, phase: 3.1 },
  ];
  const Pfn = (def) => (u, v) => {
    const s = u * 2 - 1;
    const vv = Math.pow(v, 1.5);
    const xc = lerp(def.xcTop, def.tipX, v * v * (3 - 2 * v) * 0.6 + v * 0.4);
    const hw = lerp(def.wTop / 2, 0.012, vv);
    const y = lerp(def.topY, def.tipY, Math.pow(v, 1.08));
    const fold = 0.020 * Math.sin(s * 2.4 + def.phase * 0.6 + v * 1.4) * Math.sin(Math.min(1, v * 2.2) * Math.PI * 0.5) * (0.35 + 0.65 * v)
      + 0.008 * Math.sin(s * 4.2 + def.phase + v * 5.0) * v;
    const z = lerp(def.zTop, def.zBot, Math.pow(v, 1.15)) + fold + def.zLayer + 0.012 * s * s * (0.4 + 0.6 * v);
    return [xc + s * hw, y, z];
  };
  const PLUM_D = shade(PLUM, -0.20);
  const colorOf = (def) => ({ c, n }) => {
    if (n[2] < -0.30) { // inner face: dark lining with subtle fold facets
      return Math.sin((c[0] - 0.25) * 44 + def.phase * 0.7) > 0.25 ? PLUM : PLUM_D;
    }
    if (c[1] > def.topY - 0.070) return TIMBER_D; // shoulder yoke
    const band = Math.sin((c[0] - 0.25) * 44 + def.phase * 0.7 + c[1] * 4);
    if (band > 0.38) return TEAL_L;
    if (band < -0.42) return TEAL_D;
    return TEAL;
  };
  const Pcs = [];
  for (const def of panels) {
    const P = Pfn(def);
    Pcs.push(P);
    thickGrid(p, nu, nv, P, thick, colorOf(def), 'cape_panel', 1);
  }

  // --- magenta lining strip showing along the right edge of the right panel ---
  const PC = Pcs[2];
  const stripN = hi ? 6 : 4;
  const stripPts = [];
  for (let i = 0; i < stripN; i += 1) {
    const v = 0.12 + 0.84 * (i / (stripN - 1));
    const pt = PC(0.965, v);
    stripPts.push([pt[0] + 0.004, pt[1], pt[2] + 0.010]);
  }
  strap(p, stripPts, {
    width: (i) => lerp(0.048, 0.020, i / (stripN - 1)), thick: 0.012, color: MAG, label: 'lining_strip',
    normalHint: [0, 0, 1],
  });

  // --- large brass hex shoulder clasp at origin ---
  p.extrude({ poly: hexPts(0.048, 30), depth: 0.026, bevel: hi ? 0.006 : 0, color: BRASS, at: [0, 0, -0.010] });
  p.extrude({ poly: hexPts(0.032, 30), depth: 0.014, bevel: hi ? 0.002 : 0, color: BRASS_D, at: [0, 0, -0.020] });
  p.extrude({ poly: hexPts(0.020, 30), depth: 0.010, bevel: 0, color: MAG, at: [0, 0, -0.026] });
  p.ico({ r: 0.012, detail: hi ? 1 : 0, color: GLOW, scale: [1, 1, 0.55], at: [0, 0, -0.031] });
  // shoulder tab + rivets joining clasp to cloth
  p.box({ size: [0.070, 0.032, 0.024], bevel: hi ? 0.005 : 0, color: BRASS_D, at: [0.036, -0.014, 0.014], rot: [0, 0, -6] });
  if (hi) {
    p.ico({ r: 0.009, detail: 0, color: BRASS_L, at: [0.050, -0.018, 0.030] });
    p.ico({ r: 0.009, detail: 0, color: BRASS_L, at: [0.066, -0.023, 0.032] });
  }
  // back face of the clasp (visible from behind the cape)
  p.extrude({ poly: hexPts(0.038, 30), depth: 0.014, bevel: hi ? 0.003 : 0, color: BRASS, at: [0, 0, 0.028] });
  p.extrude({ poly: hexPts(0.024, 30), depth: 0.008, bevel: 0, color: BRASS_D, at: [0, 0, 0.037] });
  // --- 2 brass corner weights at the tips of panels A and C ---
  for (const idx of [0, 2]) {
    const def = panels[idx];
    const tipPt = Pcs[idx](0.5, 1.0);
    p.extrude({
      poly: hexPts(0.022, 30), depth: 0.020, bevel: hi ? 0.003 : 0, color: BRASS,
      at: [tipPt[0], tipPt[1] + 0.004, tipPt[2]],
    });
  }

  return [p];
}

// =============================================================================================
// 6. hexhand_collar — high flared open-front duelist collar (0.38 x 0.26 x 0.34)
// =============================================================================================
function buildCollar(lod) {
  const hi = lod === 0;
  const p = new Part('hexhand_collar');
  const PHI = 150 * DEG;
  const RX0 = 0.105, RX1 = 0.186, RZ0 = 0.094, RZ1 = 0.172, ZC = 0.014;
  const Htop = (un) => 0.165 + 0.095 * Math.pow(Math.abs(un), 1.8);
  const center = (u, v) => {
    const un = u * 2 - 1;
    const phi = un * PHI;
    const flare = Math.pow(v, 1.35);
    const Rx = lerp(RX0, RX1, flare);
    const Rz = lerp(RZ0, RZ1, flare);
    return [Rx * Math.sin(phi), v * Htop(un), ZC + Rz * Math.cos(phi)];
  };
  const gridColor = ({ c, n }) => {
    const ux = c[0], uz = c[2] - ZC;
    const rl = Math.hypot(ux, uz) || 1;
    const dotr = (n[0] * ux + n[2] * uz) / rl;
    if (n[1] > 0.55) return BRASS; // top rim
    if (n[1] < -0.55) return BRASS_D; // bottom rim
    if (dotr < -0.35) return MAG; // inner lining
    if (Math.abs(dotr) < 0.25) return BRASS_D; // end caps
    return n[1] > 0.28 ? TEAL_L : TEAL;
  };
  thickGrid(p, hi ? 14 : 8, hi ? 5 : 3, center, 0.020, gridColor, 'collar_shell', 1);

  // --- brass trim tube along the top edge ---
  const trimN = hi ? 16 : 9;
  const trimPts = [];
  for (let i = 0; i < trimN; i += 1) {
    const u = i / (trimN - 1);
    const pt = center(u, 1);
    trimPts.push([pt[0], pt[1] + 0.001, pt[2]]);
  }
  p.tube({ points: trimPts, radii: 0.011, seg: hi ? 5 : 4, color: ({ n }) => (n[1] > 0.2 ? BRASS_L : BRASS), label: 'trim_edge' });

  // --- base neck band tube ---
  const baseN = hi ? 12 : 8;
  const basePts = [];
  for (let i = 0; i < baseN; i += 1) {
    const un = (i / (baseN - 1)) * 2 - 1;
    const phi = un * PHI;
    basePts.push([(RX0 + 0.010) * Math.sin(phi), 0.006, ZC + (RZ0 + 0.010) * Math.cos(phi)]);
  }
  p.tube({ points: basePts, radii: 0.013, seg: 4, color: ({ n }) => (n[1] > 0.3 ? BRASS : BRASS_D), label: 'base_band' });

  // --- small brass hex studs on the outer shell ---
  const studDegs = hi ? [-110, -55, 55, 110] : [-55, 55];
  for (const deg of studDegs) {
    const u = 0.5 + deg / 300; // deg in [-150,150] -> u in [0,1]
    const v = 0.62;
    const pt = center(u, v);
    const phi = (deg) * DEG;
    const basis = [[Math.cos(phi), 0, -Math.sin(phi)], [0, 1, 0], [Math.sin(phi), 0, Math.cos(phi)]];
    p.extrude({
      poly: hexPts(0.020, 30), depth: 0.010, bevel: hi ? 0.002 : 0, color: BRASS_L, basis,
      at: [pt[0] + 0.007 * Math.sin(phi), pt[1], pt[2] + 0.007 * Math.cos(phi)],
    });
  }
  // --- back hex medallion at +Z ---
  {
    const v = 0.74;
    const pt = center(0.5, v);
    p.extrude({ poly: hexPts(0.030, 30), depth: 0.012, bevel: hi ? 0.003 : 0, color: BRASS, at: [0, pt[1], pt[2] + 0.004] });
    p.extrude({ poly: hexPts(0.018, 30), depth: 0.006, bevel: 0, color: MAG, at: [0, pt[1], pt[2] + 0.010] });
    p.ico({ r: 0.006, detail: 0, color: BRASS_L, at: [0, pt[1], pt[2] + 0.014] });
  }

  return [p];
}

// =============================================================================================
// 7. hexhand_arcane_orb — 6-rib brass caged magenta orb (0.18 x 0.20 x 0.18), origin handle base
// =============================================================================================
function buildArcaneOrb(lod) {
  const hi = lod === 0;
  const root = new Part('hexhand_arcane_orb');
  const CY = 0.122; // orb centre

  // --- grip / handle nub at the bottom ---
  const handleProf = hi
    ? [[0, 0], [0.022, 0], [0.026, 0.006], [0.020, 0.016], [0.020, 0.030], [0.028, 0.038], [0.040, 0.044], [0.040, 0.052], [0, 0.052]]
    : [[0, 0], [0.024, 0], [0.020, 0.018], [0.030, 0.040], [0, 0.052]];
  root.lathe({
    profile: handleProf, seg: hi ? 10 : 6,
    color: ({ band }) => {
      if (band <= 1) return TIMBER_D;
      if (band === 2 || (hi && band === 3)) return TIMBER;
      return BRASS_D;
    },
  });
  // hex nut collar on grip
  revolve(root, [[0.020, 0.004], [0.028, 0.007], [0.028, 0.017], [0.020, 0.020]], 6,
    (r, th, y) => [r * Math.sin(th), y, r * Math.cos(th)], BRASS_D, 'grip_hex');
  // bottom polar cap (octagonal cup)
  const capBot = hi
    ? [[0, 0.042], [0.036, 0.042], [0.050, 0.052], [0.050, 0.064], [0.038, 0.074], [0.026, 0.082], [0, 0.082]]
    : [[0, 0.044], [0.048, 0.050], [0.050, 0.064], [0.032, 0.082], [0, 0.082]];
  root.lathe({ profile: capBot, seg: hi ? 8 : 6, color: ({ band }) => (band === 1 || band === 4 ? BRASS_L : BRASS) });
  // top polar cap + finial
  const capTop = hi
    ? [[0, 0.164], [0.034, 0.164], [0.048, 0.172], [0.048, 0.184], [0.030, 0.192], [0.016, 0.196], [0, 0.196]]
    : [[0, 0.166], [0.046, 0.172], [0.046, 0.184], [0.022, 0.194], [0, 0.196]];
  root.lathe({ profile: capTop, seg: hi ? 8 : 6, color: ({ band }) => (band === 1 || band === 4 ? BRASS_L : BRASS) });
  root.ico({ r: 0.016, detail: 0, color: BRASS_L, at: [0, 0.196, 0] });
  // guard rings at cap rims
  for (const y of [0.060, 0.180]) {
    root.ring({
      R: 0.053, section: [[-0.006, -0.006], [0.006, -0.004], [0.006, 0.008], [-0.006, 0.010]],
      seg: hi ? 10 : 6, color: ({ side }) => (side === 0 ? BRASS_D : BRASS_DD), at: [0, y, 0],
    });
  }
  // --- 6 brass cage ribs bowing around the orb ---
  for (let k = 0; k < 6; k += 1) {
    const a = (k * 60 + 15) * DEG;
    const sa = Math.sin(a), ca = Math.cos(a);
    const pts = hi
      ? [[0.042 * sa, 0.068, 0.042 * ca], [0.072 * sa, 0.090, 0.072 * ca], [0.078 * sa, CY, 0.078 * ca], [0.072 * sa, 0.154, 0.072 * ca], [0.042 * sa, 0.176, 0.042 * ca]]
      : [[0.044 * sa, 0.070, 0.044 * ca], [0.078 * sa, CY, 0.078 * ca], [0.044 * sa, 0.174, 0.044 * ca]];
    root.tube({
      points: pts, radii: hi ? [0.011, 0.011, 0.010, 0.011, 0.011] : [0.011, 0.011, 0.011],
      seg: 4, color: ({ n }) => (n[1] > 0.3 ? BRASS_L : BRASS), label: 'cage_rib',
    });
  }

  // --- faceted magenta glow orb = emissive_slot child node ---
  const orb = new Part('emissive_slot', [0, CY, 0]);
  orb.ico({
    r: 0.050, detail: hi ? 1 : 0,
    color: ({ c }) => (c[1] > 0.016 ? GLOW_L : c[1] < -0.020 ? GLOW_D : GLOW),
    at: [0, CY, 0],
  });

  return [root, orb];
}

// =============================================================================================
// Packaging + sidecars
// =============================================================================================
const TAGS = ['hero_gear', 'hexhand'];

const ASSETS = [
  {
    name: 'hexhand_card_holster', build: buildCardHolster,
    attach_bone: 'pelvis', attach_offset_m: [0, 0, 0], socket_role: 'card_holster',
    aether_use: "Hexhand's hip belt and card holster holding his trio of duelist cards.",
  },
  {
    name: 'hexhand_card_fan', build: buildCardFan,
    attach_bone: 'hand_l', attach_offset_m: [0, 0.06, -0.03], socket_role: 'card_fan',
    aether_use: "Five chunky hex-cards fanned from a brass grip hub in Hexhand's left hand.",
  },
  {
    name: 'hexhand_card', build: buildCard,
    attach_bone: 'hand_r', attach_offset_m: [0, 0.06, -0.02], socket_role: 'card',
    aether_use: "Single thick duelist card with brass rim, linen rune face and magenta hex back held in Hexhand's right hand.",
  },
  {
    name: 'hexhand_staff_head', build: buildStaffHead,
    attach_bone: 'hand_r', attach_offset_m: [0, 0.08, -0.02], socket_role: 'staff_head', emissive: true,
    aether_use: "Brass crescent staff head with a caged magenta eye orb socketed as Hexhand's casting focus.",
  },
  {
    name: 'hexhand_half_cape', build: buildHalfCape,
    attach_bone: 'spine_03', attach_offset_m: [0, 0.10, 0.18], socket_role: 'cape',
    aether_use: "Asymmetric hex-clasped half cape with three tattered points and magenta lining worn on Hexhand's back.",
  },
  {
    name: 'hexhand_collar', build: buildCollar,
    attach_bone: 'neck_01', attach_offset_m: [0, 0.02, 0], socket_role: 'collar',
    aether_use: "High flared duelist collar with brass trim and magenta lining worn around Hexhand's neck.",
  },
  {
    name: 'hexhand_arcane_orb', build: buildArcaneOrb,
    attach_bone: 'hand_l', attach_offset_m: [0.05, 0.10, -0.08], socket_role: 'arcane_orb', emissive: true,
    aether_use: "Six-ribbed brass cage orb with a faceted magenta core held as Hexhand's arcane focus.",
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
  const names = [];
  nodes.forEach((n, i) => {
    if (n.name) names.push(n.name);
    if (n.mesh === undefined) return;
    const o = off(i);
    for (const prim of json.meshes[n.mesh].primitives ?? []) {
      tris += Math.round((json.accessors[prim.indices]?.count ?? 0) / 3);
      const acc = json.accessors[prim.attributes.POSITION];
      for (let c = 0; c < 3; c += 1) { min[c] = Math.min(min[c], acc.min[c] + o[c]); max[c] = Math.max(max[c], acc.max[c] + o[c]); }
    }
  });
  return { tris, min, max, size: [0, 1, 2].map((c) => max[c] - min[c]), names };
}

function buildAsset(def) {
  fs.mkdirSync(RAW, { recursive: true });
  const outDir = path.join(OUT, def.name);
  fs.mkdirSync(outDir, { recursive: true });
  const raw0 = path.join(RAW, `${def.name}_raw0.glb`);
  const raw1 = path.join(RAW, `${def.name}_raw1.glb`);
  writeProp(raw0, def.name, def.build(0));
  writeProp(raw1, def.name, def.build(1));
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
    lane: 'W1-C',
    aether_use: def.aether_use,
    tags: TAGS,
  };
  if (def.emissive) {
    if (!s0.names.includes('emissive_slot') || !s1.names.includes('emissive_slot')) {
      throw new Error(`${def.name}: declared emissive_slot node missing from LOD0/LOD1`);
    }
    meta.emissive_slot = true;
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
  console.log(`${def.name}: lod0=${s0.tris} lod1=${s1.tris} (${(s1.tris / s0.tris * 100).toFixed(1)}%) size=${s0.size.map((v) => v.toFixed(2)).join('x')} min_y=${s0.min[1].toFixed(3)} nodes=[${s0.names.join(',')}]`);
}

const args = process.argv.slice(2);
const list = args.length ? ASSETS.filter((a) => args.includes(a.name)) : ASSETS;
for (const def of list) buildAsset(def);
