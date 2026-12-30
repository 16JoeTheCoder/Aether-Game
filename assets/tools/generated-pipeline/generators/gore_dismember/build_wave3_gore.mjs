#!/usr/bin/env node
// build_wave3_gore.mjs — Wave 3 lane W3-J (gore_dismember): 8 stylized toy-like ragdoll debris props.
// Authored LOD0 + LOD1 raw GLBs -> lod.mjs -> aether/assets/models/generated/gore_dismember/<name>/.
// Usage: node assets/tools/generated-pipeline/generators/gore_dismember/build_wave3_gore.mjs [name ...]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds, rng, DEG, shade, V, norm } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');
const REPO = path.resolve(PIPE, '../../..');
const FOLDER = 'gore_dismember';
const RAW = path.join(REPO, '_work/generated_assets', FOLDER, 'raw');
const OUT = path.join(REPO, 'aether/assets/models/generated', FOLDER);

const TAU = Math.PI * 2;
const { add, sub, mul, cross, dot, len } = V;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };

// ---------------------------------------------------------------- shared palette (sat <= 0.62)
const TEAL = '#395463';
const TEAL_L = shade(TEAL, 0.20);
const TEAL_D = shade(TEAL, -0.18);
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
const STONE = '#8A8172';
const STONE_L = shade(STONE, 0.18);
const STONE_D = shade(STONE, -0.22);
const MUTED_RED = '#B85548'; // sat 0.609 muted web-red accent
const RUST = '#8A5A3C'; // sat 0.565 rust-brown wrap
const RUST_D = '#74492F'; // sat 0.593
const ORANGE_MUTED = '#BE7A4E'; // sat 0.589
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

function mergePart(dst, src, xf = {}) {
  for (const t of src.tris) {
    t.v = t.v.map((p) => xfPoint(p, xf));
    dst.tris.push(t);
  }
}

function warpTris(part, xf = {}) {
  for (const t of part.tris) t.v = t.v.map((p) => xfPoint(p, xf));
}

function ground(part, centerXZ = true) {
  const b = bounds([part]);
  const dy = -b.min[1];
  const dx = centerXZ ? -(b.min[0] + b.max[0]) / 2 : 0;
  const dz = centerXZ ? -(b.min[2] + b.max[2]) / 2 : 0;
  for (const t of part.tris) {
    for (const v of t.v) { v[0] += dx; v[1] += dy; v[2] += dz; }
  }
}

// =============================================================================================
// 1. ragdoll_limb_arm — stylized arm along X (0.75 x 0.26 x 0.28)
// =============================================================================================
function buildArm(lod) {
  const hi = lod === 0;
  const p = new Part('ragdoll_limb_arm');
  const cy = 0.125, cz = 0.0;
  // shoulder cap end (at -X) with banded ring
  const cap = new Part('cap');
  latheY(cap, [[0, 0], [0.086, 0], [0.094, 0.012], [0.094, 0.026], [0, 0.026]], hi ? 12 : 8, ({ c }) => (c[1] > 0.02 ? TEAL_D : TEAL), 'shoulder_cap');
  mergePart(p, cap, { at: [-0.350, cy, cz], rot: [0, 0, 90] }); // local +Y -> -X
  // ring at the cap junction (normal axis along X)
  p.ring({ R: 0.098, section: [[-0.008, -0.017], [0.010, -0.017], [0.010, 0.017], [-0.008, 0.017]], seg: hi ? 14 : 8, at: [-0.352, cy, cz], rot: [0, 0, 90], scale: [1, 1, 1.12], color: BRASS });
  p.ring({ R: 0.104, section: [[-0.005, -0.010], [0.006, -0.010], [0.006, 0.010], [-0.005, 0.010]], seg: hi ? 14 : 8, at: [-0.325, cy, cz], rot: [0, 0, 90], scale: [1, 1, 1.12], color: MUTED_RED });
  // sleeve along +X from -0.35 to +0.04
  const sleeve = new Part('sleeve');
  const sleeveLoop = hi
    ? [[0, 0], [0.086, 0], [0.106, 0.025], [0.108, 0.125], [0.100, 0.245], [0.092, 0.325], [0.090, 0.390], [0, 0.390]]
    : [[0, 0], [0.088, 0], [0.108, 0.030], [0.104, 0.170], [0.092, 0.330], [0.090, 0.390], [0, 0.390]];
  latheY(sleeve, sleeveLoop, hi ? 12 : 8, ({ c, side }) => (c[1] < 0.06 ? TEAL : ((side % 3) === 0 ? LINEN_D : LINEN)), 'sleeve', 1, 1.12);
  mergePart(p, sleeve, { at: [-0.345, cy, cz], rot: [0, 0, -90] }); // local +Y -> +X
  // 2 brass studs on the sleeve
  p.ico({ r: 0.016, detail: 0, color: BRASS_L, at: [-0.235, cy + 0.102, 0.0] });
  p.ico({ r: 0.016, detail: 0, color: BRASS_L, at: [-0.135, cy + 0.062, -0.096] });
  // forearm core with linen wraps at elbow and wrist
  const fore = new Part('forearm');
  const foreLoop = hi
    ? [[0, 0], [0.082, 0], [0.090, 0.03], [0.090, 0.12], [0.086, 0.20], [0.080, 0.26], [0, 0.26]]
    : [[0, 0], [0.084, 0], [0.090, 0.04], [0.086, 0.19], [0.080, 0.26], [0, 0.26]];
  latheY(fore, foreLoop, hi ? 12 : 8, ({ c }) => (c[1] < 0.035 || c[1] > 0.225 ? LINEN_D : TEAL_D), 'forearm', 1, 1.06);
  mergePart(p, fore, { at: [0.030, cy, cz], rot: [0, 0, -90] });
  // teal-gray vambrace plate over the forearm half (top + front arc)
  const Pv = (u, v) => {
    const x = lerp(0.070, 0.262, v);
    const a = lerp(-65, 118, u) * DEG;
    const r = 0.101 + 0.006 * Math.sin(v * Math.PI) + 0.004 * Math.cos((u - 0.35) * Math.PI);
    return [x, cy + r * Math.cos(a), cz - r * 1.06 * Math.sin(a)];
  };
  thickGrid(p, hi ? 4 : 2, hi ? 3 : 2, Pv, 0.020, ({ c, n }) => (n[1] > 0.45 ? TEAL_L : (n[1] < -0.2 ? TEAL_D : TEAL)), 'vambrace', 1);
  // raised top ridge on vambrace
  p.box({ size: [0.150, 0.028, 0.034], bevel: hi ? 0.006 : 0, color: TEAL_L, at: [0.170, cy + 0.124, -0.006] });
  // brass wrist trim ring
  p.ring({ R: 0.085, section: [[-0.006, -0.014], [0.010, -0.014], [0.010, 0.014], [-0.006, 0.014]], seg: hi ? 12 : 8, at: [0.268, cy, cz], rot: [0, 0, 90], scale: [1, 1, 1.05], color: BRASS });
  // mitten-like closed fist + thumb
  p.ico({ r: 1, detail: hi ? 1 : 0, scale: [0.060, 0.090, 0.102], color: ({ n }) => (n[1] > 0.3 ? TEAL : TEAL_D), at: [0.326, cy - 0.004, 0.002] });
  p.ico({ r: 1, detail: 0, scale: [0.034, 0.042, 0.048], color: TEAL_D, at: [0.310, cy + 0.010, -0.098] });
  ground(p, true);
  return [p];
}

// =============================================================================================
// 2. ragdoll_limb_leg — stylized leg along X (0.90 x 0.32 x 0.36)
// =============================================================================================
function buildLeg(lod) {
  const hi = lod === 0;
  const p = new Part('ragdoll_limb_leg');
  const cy = 0.150, cz = 0.010;
  // hip cap + banded ring at -X
  const cap = new Part('cap');
  latheY(cap, [[0, 0], [0.086, 0], [0.096, 0.012], [0.096, 0.028], [0, 0.028]], hi ? 12 : 8, ({ c }) => (c[1] > 0.02 ? TEAL_D : TEAL), 'hip_cap');
  mergePart(p, cap, { at: [-0.450, cy, cz], rot: [0, 0, -90] });
  p.ring({ R: 0.100, section: [[-0.008, -0.019], [0.010, -0.019], [0.010, 0.019], [-0.008, 0.019]], seg: hi ? 10 : 8, at: [-0.428, cy, cz], rot: [0, 0, 90], color: BRASS });
  p.ring({ R: 0.108, section: [[-0.005, -0.011], [0.007, -0.011], [0.007, 0.011], [-0.005, 0.011]], seg: hi ? 10 : 8, at: [-0.402, cy, cz], rot: [0, 0, 90], color: RUST });
  // thigh -0.425..-0.09
  const thigh = new Part('thigh');
  const thighLoop = hi
    ? [[0, 0], [0.090, 0], [0.112, 0.025], [0.122, 0.100], [0.118, 0.200], [0.104, 0.290], [0.096, 0.335], [0, 0.335]]
    : [[0, 0], [0.094, 0], [0.120, 0.050], [0.118, 0.180], [0.100, 0.300], [0.096, 0.335], [0, 0.335]];
  latheY(thigh, thighLoop, hi ? 12 : 8, ({ c }) => (c[1] > 0.285 ? TEAL_D : TEAL_D), 'thigh');
  mergePart(p, thigh, { at: [-0.420, cy, cz], rot: [0, 0, -90] });
  // 2 linen wrap bands on the thigh
  for (const [x, R] of [[-0.315, 0.123], [-0.195, 0.122]]) {
    p.ring({ R, section: [[-0.006, -0.026], [0.010, -0.026], [0.010, 0.026], [-0.006, 0.026]], seg: hi ? 10 : 8, at: [x, cy, cz], rot: [0, 0, 90], color: LINEN });
  }
  // brass knee band + knee guard cap
  p.ring({ R: 0.098, section: [[-0.010, -0.022], [0.012, -0.022], [0.012, 0.022], [-0.010, 0.022]], seg: hi ? 10 : 8, at: [-0.070, cy, cz], rot: [0, 0, 90], color: BRASS });
  p.ico({ r: 1, detail: hi ? 1 : 0, scale: [0.052, 0.068, 0.076], color: ({ n }) => (n[2] < -0.2 ? BRASS_L : BRASS), at: [-0.070, cy + 0.082, cz - 0.048], rot: [0, 0, 8] });
  // calf +0.0..0.30
  const calf = new Part('calf');
  const calfLoop = hi
    ? [[0, 0], [0.088, 0], [0.104, 0.025], [0.108, 0.090], [0.100, 0.190], [0.090, 0.280], [0.086, 0.300], [0, 0.300]]
    : [[0, 0], [0.092, 0], [0.108, 0.050], [0.102, 0.180], [0.088, 0.300], [0, 0.300]];
  latheY(calf, calfLoop, hi ? 12 : 8, ({ c }) => (c[1] > 0.24 ? TEAL_D : TEAL_D), 'calf');
  mergePart(p, calf, { at: [-0.010, cy, cz], rot: [0, 0, -90] });
  // linen wrap band on calf + brass boot cuff
  p.ring({ R: 0.106, section: [[-0.006, -0.022], [0.010, -0.022], [0.010, 0.022], [-0.006, 0.022]], seg: hi ? 10 : 8, at: [0.040, cy, cz], rot: [0, 0, 90], color: LINEN_D });
  p.ring({ R: 0.092, section: [[-0.008, -0.018], [0.010, -0.018], [0.010, 0.018], [-0.008, 0.018]], seg: hi ? 10 : 8, at: [0.278, cy, cz], rot: [0, 0, 90], color: BRASS });
  // teal-gray greave plate over the front/top of the calf
  const Pg = (u, v) => {
    const x = lerp(-0.005, 0.262, v);
    const a = lerp(-42, 116, u) * DEG;
    const r = 0.109 + 0.007 * Math.sin(v * Math.PI) + 0.004 * Math.cos((u - 0.3) * Math.PI);
    return [x, cy + r * Math.cos(a), cz - r * Math.sin(a)];
  };
  thickGrid(p, hi ? 3 : 2, hi ? 3 : 2, Pg, 0.020, ({ c, n }) => (n[1] > 0.5 ? TEAL_L : (n[2] > 0.4 ? TEAL : TEAL_D)), 'greave', 1);
  p.box({ size: [0.150, 0.026, 0.036], bevel: hi ? 0.006 : 0, color: TEAL_L, at: [0.130, cy + 0.116, cz - 0.012] });
  p.ico({ r: 0.015, detail: 0, color: BRASS_L, at: [0.115, cy + 0.085, cz - 0.078] });
  p.ico({ r: 0.015, detail: 0, color: BRASS_L, at: [0.205, cy + 0.075, cz - 0.082] });
  // chunky boot at +X: ankle block, foot, brass toe cap, thick sole
  p.box({ size: [0.155, 0.170, 0.190], bevel: hi ? 0.032 : 0, color: TEAL_D, at: [0.365, cy, 0.02] });
  p.box({ size: [0.135, 0.140, 0.280], bevel: hi ? 0.030 : 0, color: ({ n }) => (n[1] > 0.4 ? TEAL : TEAL_D), at: [0.365, cy - 0.050, -0.070] });
  p.box({ size: [0.140, 0.125, 0.075], bevel: hi ? 0.020 : 0, color: BRASS, at: [0.365, cy - 0.056, -0.208] });
  p.box({ size: [0.148, 0.036, 0.320], bevel: hi ? 0.010 : 0, color: STONE_D, at: [0.365, cy - 0.132, -0.070] });
  // boot strap + buckle
  p.box({ size: [0.142, 0.036, 0.190], bevel: hi ? 0.006 : 0, color: TIMBER_D, at: [0.365, cy + 0.064, 0.020] });
  p.box({ size: [0.044, 0.044, 0.044], bevel: hi ? 0.006 : 0, color: BRASS_L, at: [0.365, cy + 0.070, -0.058] });
  ground(p, true);
  return [p];
}

/** Solid ellipsoid shell grid with an optional jagged hole (thick walls show the rim). */
function solidMixed(part, tris, colors, label = 'solid') {
  const kept = [];
  const live = [];
  for (let k = 0; k < tris.length; k += 1) {
    const t = tris[k];
    if (len(cross(sub(t[1], t[0]), sub(t[2], t[0]))) > 1e-9) { kept.push(k); live.push(t); }
  }
  part.solid(live, ({ c, n, i }) => {
    const spec = colors[kept[i]];
    return typeof spec === 'function' ? spec({ c, n }) : spec;
  }, {}, label);
}

function ellipsoidShell(part, opts) {
  const { center, rx, ry, rz, phi0, phi1, nu, nv, holeFn, thick, colOuter, colWall, colInner } = opts;
  const [cx, cy, cz] = center;
  const kin = 1 - thick / ((rx + ry + rz) / 3);
  const pt = (phiDeg, thDeg, k = 1) => {
    const ph = phiDeg * DEG, th = thDeg * DEG;
    return [cx + k * rx * Math.cos(ph) * Math.sin(th), cy + k * ry * Math.sin(ph), cz + k * rz * Math.cos(ph) * Math.cos(th)];
  };
  const O = [], I = [];
  for (let j = 0; j <= nv; j += 1) {
    const phi = lerp(phi0, phi1, j / nv);
    O.push([]); I.push([]);
    for (let i = 0; i < nu; i += 1) {
      const th = (i / nu) * 360;
      O[j].push(pt(phi, th, 1));
      I[j].push(pt(phi, th, kin));
    }
  }
  const Pout = [cx, cy + ry, cz];
  const Pin = [cx, cy + kin * ry, cz];
  const hole = (i, j) => {
    const thC = ((i + 0.5) / nu) * 360;
    const phiC = lerp(phi0, phi1, (j + 0.5) / nv);
    return holeFn(thC, phiC, i, j);
  };
  const tris = [], cols = [];
  const push = (t, c) => { tris.push(t); cols.push(c); };
  for (let j = 0; j < nv; j += 1) {
    for (let i = 0; i < nu; i += 1) {
      if (hole(i, j)) continue;
      const i1 = (i + 1) % nu;
      const a = O[j][i], b = O[j][i1], c = O[j + 1][i1], d = O[j + 1][i];
      push([a, b, c], colOuter); push([a, c, d], colOuter);
      const ai = I[j][i], bi = I[j][i1], ci = I[j + 1][i1], di = I[j + 1][i];
      push([ai, ci, bi], colInner); push([ai, di, ci], colInner);
      // walls on edges adjacent to removed quads
      const wall = (A, B, Ai, Bi) => { push([A, Ai, Bi], colWall); push([A, Bi, B], colWall); };
      if (j > 0 && hole(i, j - 1)) wall(a, b, ai, bi);
      if (j < nv - 1 && hole(i, j + 1)) wall(c, d, ci, di);
      if (hole(i1, j)) wall(b, c, bi, ci);
      if (hole((i - 1 + nu) % nu, j)) wall(d, a, di, ai);
    }
  }
  // top cap fans (outer + inner)
  for (let i = 0; i < nu; i += 1) {
    const i1 = (i + 1) % nu;
    push([O[nv][i], O[nv][i1], Pout], colOuter);
    push([I[nv][i], Pin, I[nv][i1]], colInner);
  }
  // bottom rim wall
  for (let i = 0; i < nu; i += 1) {
    const i1 = (i + 1) % nu;
    push([O[0][i], I[0][i], I[0][i1]], colWall);
    push([O[0][i], I[0][i1], O[0][i1]], colWall);
  }
  solidMixed(part, tris, cols, 'shell');
}

// =============================================================================================
// 3. ragdoll_limb_head — dummy-style head with capped neck stump (0.48 x 0.50 x 0.50)
// =============================================================================================
function buildHead(lod) {
  const hi = lod === 0;
  const p = new Part('ragdoll_limb_head');
  const cz = 0.010, rx = 0.200, rz = 0.236;
  // head shell ellipsoid (profile r = x radius, z stretched by rz/rx)
  const headLoop = hi
    ? [[0, 0.105], [0.085, 0.118], [0.150, 0.155], [0.184, 0.215], [0.198, 0.285], [0.186, 0.355], [0.152, 0.415], [0.088, 0.462], [0, 0.480]]
    : [[0, 0.105], [0.120, 0.132], [0.184, 0.205], [0.198, 0.285], [0.175, 0.375], [0.105, 0.452], [0, 0.480]];
  const mapHead = (r, th, y) => [r * Math.sin(th), y, cz + r * (rz / rx) * Math.cos(th)];
  const headCol = ({ c, n }) => {
    if (c[1] < 0.155) return TEAL_D;
    if (c[2] < cz - 0.04 && c[1] < 0.40 && Math.abs(c[0]) < 0.19) return TEAL_D; // covered by face plate
    if (n[1] > 0.55) return TEAL_L;
    return TEAL;
  };
  revolve(p, headLoop, hi ? 14 : 9, mapHead, headCol, 'head_shell');
  // linen face plate overlay (front lower face)
  const faceR = (y) => {
    const pts = [[0.155, 0.150], [0.215, 0.184], [0.285, 0.198], [0.355, 0.186], [0.405, 0.158]];
    for (let i = 0; i + 1 < pts.length; i += 1) {
      if (y <= pts[i + 1][0]) return lerp(pts[i][1], pts[i + 1][1], smooth((y - pts[i][0]) / (pts[i + 1][0] - pts[i][0])));
    }
    return pts.at(-1)[1];
  };
  const Pf = (u, v) => {
    const th = lerp(118, 242, u) * DEG;
    const y = lerp(0.160, 0.410, v);
    const r = faceR(y) * 1.035 + 0.006;
    return [r * Math.sin(th), y, cz + r * (rz / rx) * Math.cos(th)];
  };
  thickGrid(p, hi ? 4 : 2, hi ? 3 : 2, Pf, 0.018, ({ c }) => (c[1] < 0.19 ? LINEN_D : (Math.abs(c[0]) > 0.14 ? LINEN_D : LINEN)), 'face_plate', 1);
  // simple eye-slit (dark) + brass brow strip
  p.box({ size: [0.235, 0.044, 0.030], bevel: hi ? 0.012 : 0, color: DARK, at: [0, 0.308, cz - rz * 1.05 - 0.002] });
  p.box({ size: [0.250, 0.022, 0.024], bevel: hi ? 0.006 : 0, color: BRASS, at: [0, 0.350, cz - rz * 1.04 + 0.004] });
  // brass crest ridge along the top centre (front-to-back)
  const crestPoly = hi
    ? [[-0.130, 0.432], [-0.100, 0.476], [-0.020, 0.505], [0.070, 0.498], [0.150, 0.466], [0.182, 0.440], [0.160, 0.430], [0.050, 0.455], [-0.060, 0.450]]
    : [[-0.130, 0.432], [-0.060, 0.486], [0.060, 0.498], [0.180, 0.440], [0.050, 0.455], [-0.060, 0.450]];
  p.extrude({ poly: crestPoly, depth: hi ? 0.050 : 0.046, bevel: hi ? 0.008 : 0, color: ({ c }) => (c[1] > 0.482 ? BRASS_L : BRASS), at: [0, 0, cz], rot: [0, -90, 0], label: 'crest' });
  // ear caps on both sides
  for (const s of [-1, 1]) {
    const ear = new Part('ear');
    const earLoop = hi
      ? [[0, 0], [0.064, 0], [0.068, 0.012], [0.068, 0.030], [0.046, 0.040], [0, 0.040]]
      : [[0, 0], [0.066, 0], [0.068, 0.022], [0.046, 0.040], [0, 0.040]];
    latheY(ear, earLoop, hi ? 10 : 6, ({ c }) => (c[1] > 0.028 ? BRASS_L : BRASS), 'ear_cap');
    mergePart(p, ear, { at: [s * 0.196, 0.275, cz], rot: [0, 0, s > 0 ? -90 : 90] });
  }
  // neck stump + neat brass/leather banded cap
  const neckLoop = hi
    ? [[0, 0.0], [0.092, 0.0], [0.100, 0.020], [0.098, 0.090], [0.092, 0.135], [0, 0.135]]
    : [[0, 0.0], [0.096, 0.0], [0.098, 0.070], [0.092, 0.135], [0, 0.135]];
  latheY(p, neckLoop, hi ? 12 : 8, ({ c }) => (c[1] < 0.045 ? TIMBER_D : TEAL_D), 'neck_stump');
  p.ring({ R: 0.100, section: [[-0.006, -0.013], [0.010, -0.013], [0.010, 0.013], [-0.006, 0.013]], seg: hi ? 12 : 8, at: [0, 0.030, 0], color: BRASS });
  p.ring({ R: 0.098, section: [[-0.005, -0.012], [0.009, -0.012], [0.009, 0.012], [-0.005, 0.012]], seg: hi ? 12 : 8, at: [0, 0.082, 0], color: TIMBER });
  // move neck to head z centre
  ground(p, true);
  return [p];
}

// =============================================================================================
// 4. ragdoll_stump_cap — loose round padded/armoured cap ring (0.50 x 0.24 x 0.50)
// =============================================================================================
function buildStumpCap(lod) {
  const hi = lod === 0;
  const p = new Part('ragdoll_stump_cap');
  // teal-gray dome plate
  const domeLoop = hi
    ? [[0, 0.035], [0.228, 0.035], [0.238, 0.070], [0.222, 0.108], [0.188, 0.148], [0.138, 0.178], [0.072, 0.198], [0, 0.204]]
    : [[0, 0.035], [0.232, 0.035], [0.234, 0.080], [0.190, 0.148], [0.080, 0.195], [0, 0.204]];
  latheY(p, domeLoop, hi ? 20 : 12, ({ c, n }) => (c[1] < 0.075 ? TEAL_D : (n[1] > 0.6 ? TEAL_L : TEAL)), 'cap_dome');
  // brass rim ring
  p.ring({ R: 0.232, section: [[-0.020, -0.020], [0.014, -0.020], [0.014, 0.022], [-0.020, 0.022]], seg: hi ? 20 : 12, at: [0, 0.032, 0], color: ({ side }) => (side === 1 ? BRASS_L : BRASS) });
  // padded linen centre cushion
  p.ico({ r: 1, detail: hi ? 1 : 0, scale: [0.125, 0.042, 0.125], color: ({ n }) => (n[1] > 0.4 ? LINEN : LINEN_D), at: [0, 0.200, 0] });
  // crossed linen straps over the dome (A along X, B along Z)
  const mkStrap = (alongX, col) => {
    const n = hi ? 7 : 5;
    const pts = [];
    const hints = [];
    for (let i = 0; i < n; i += 1) {
      const t = lerp(-0.222, 0.222, i / (n - 1));
      const y = 0.048 + 0.186 * Math.pow(Math.max(0, 1 - (t / 0.238) ** 2), 0.62) + 0.014;
      pts.push(alongX ? [t, y, 0] : [0, y, t]);
      hints.push(alongX ? [t * 1.1, 0.7, 0] : [0, 0.7, t * 1.1]);
    }
    strap(p, pts, { width: hi ? 0.056 : 0.060, thick: 0.016, color: col, label: 'cross_strap', normalHint: hints });
  };
  mkStrap(true, LINEN);
  mkStrap(false, LINEN_D);
  // centre boss stitch square + 4 brass rivets on the rim
  p.box({ size: [0.070, 0.026, 0.070], bevel: hi ? 0.006 : 0, color: BRASS, at: [0, 0.246, 0] });
  for (let k = 0; k < 4; k += 1) {
    const a = (45 + k * 90) * DEG;
    p.ico({ r: hi ? 0.016 : 0.015, detail: 0, color: BRASS_L, at: [0.243 * Math.sin(a), 0.030, 0.243 * Math.cos(a)] });
  }
  ground(p, true);
  return [p];
}

// =============================================================================================
// 5. ragdoll_armor_chunk — broken armour plate shard (0.70 x 0.55 x 0.40)
// =============================================================================================
function buildArmorChunk(lod) {
  const hi = lod === 0;
  const p = new Part('ragdoll_armor_chunk');
  const BEND = 1.80;
  const bend = (x) => BEND * x * x;
  // main plate: jagged polygon in XY extruded along Z, then bent around Y
  const platePoly = [
    [-0.315, -0.235], [-0.340, -0.150], [-0.352, -0.040], [-0.345, 0.080], [-0.320, 0.190], [-0.268, 0.258],
    [-0.180, 0.272], [-0.070, 0.262], [0.045, 0.268], [0.150, 0.255], [0.230, 0.215], [0.292, 0.150],
    [0.258, 0.088], [0.305, 0.030], [0.240, -0.030], [0.282, -0.092], [0.210, -0.140], [0.242, -0.208],
    [0.150, -0.242], [0.070, -0.205], [-0.040, -0.242], [-0.140, -0.232], [-0.235, -0.248],
  ];
  const plate = new Part('plate');
  plate.extrude({ poly: platePoly, depth: hi ? 0.140 : 0.134, bevel: hi ? 0.018 : 0, color: ({ c, n }) => {
    if (Math.abs(n[2]) > 0.75) return c[0] > 0.15 ? TEAL_L : TEAL;
    return c[1] > 0.12 ? TEAL : TEAL_D;
  }, label: 'plate' });
  warpTris(plate, { at: [0, 0, 0], rot: [0, 0, 0] });
  for (const t of plate.tris) t.v = t.v.map((v) => [v[0], v[1], v[2] + bend(v[0])]);
  p.tris.push(...plate.tris);
  // inner backing shard layer (proud on the back, teal_d) — thinner inset plate
  const backPoly = platePoly.map(([x, y]) => [x * 0.82 + 0.01, y * 0.80 - 0.005]);
  const back = new Part('backing');
  back.extrude({ poly: backPoly, depth: hi ? 0.070 : 0.066, bevel: hi ? 0.012 : 0, color: TEAL_D, at: [0, 0, 0.085], label: 'backing' });
  for (const t of back.tris) t.v = t.v.map((v) => [v[0], v[1], v[2] + bend(v[0])]);
  p.tris.push(...back.tris);
  // bent brass rim following the top + left edges
  const rimPts = [
    [-0.268, 0.250], [-0.225, 0.262], [-0.180, 0.266], [-0.125, 0.262], [-0.070, 0.256],
    [0.020, 0.264], [0.090, 0.258], [0.150, 0.249], [0.230, 0.210],
  ];
  strap(p, rimPts.map(([x, y]) => [x, y, -0.069 + bend(x)]), { width: hi ? 0.052 : 0.056, thick: 0.026, color: BRASS, label: 'rim_top', normalHint: [0, 0, -1] });
  const rimL = [[-0.308, 0.180], [-0.332, 0.080], [-0.338, -0.040], [-0.330, -0.150], [-0.304, -0.228]];
  strap(p, rimL.map(([x, y]) => [x, y, -0.069 + bend(x)]), { width: hi ? 0.050 : 0.054, thick: 0.026, color: BRASS, label: 'rim_left', normalHint: [0, 0, -1] });
  // orange enamel stripe across the face (subdivided thickGrid following bend)
  const Pm = (u, v) => {
    const x = lerp(-0.260, 0.255, u);
    return [x, lerp(0.055, 0.125, v), -0.074 + bend(x)];
  };
  thickGrid(p, hi ? 6 : 2, 1, Pm, 0.016, ORANGE_MUTED, 'enamel_stripe', -1);
  // raised central emblem plate (shield-like hex)
  const embPoly = hi
    ? [[-0.085, 0.085], [-0.030, 0.100], [0.0, 0.108], [0.040, 0.100], [0.085, 0.085], [0.085, -0.070], [0.040, -0.095], [0.0, -0.108], [-0.040, -0.095], [-0.085, -0.070]]
    : [[-0.085, 0.085], [0.0, 0.105], [0.085, 0.085], [0.085, -0.070], [0.0, -0.105], [-0.085, -0.070]];
  const emb = new Part('emblem');
  emb.extrude({ poly: embPoly, depth: hi ? 0.034 : 0.030, bevel: hi ? 0.008 : 0, color: ({ c }) => (c[1] > 0.04 ? BRASS_L : BRASS), at: [0, 0.165, -0.082], label: 'emblem' });
  for (const t of emb.tris) t.v = t.v.map((v) => [v[0], v[1], v[2] + bend(v[0])]);
  p.tris.push(...emb.tris);
  // 2 rivets on the face
  p.ico({ r: 0.022, detail: 0, color: BRASS_L, at: [-0.215, 0.150, -0.074 + bend(-0.215)] });
  p.ico({ r: 0.022, detail: 0, color: BRASS_L, at: [0.165, -0.180, -0.074 + bend(0.165)] });
  // torn strap stub on the inner/back side
  const strapPts = [[0.130, -0.110, 0.060], [0.190, -0.020, 0.130], [0.175, 0.095, 0.175], [0.115, 0.160, 0.198]];
  strap(p, strapPts, { width: 0.070, thick: 0.022, color: TIMBER_D, label: 'strap_stub', normalHint: [0, 0.2, 1] });
  p.ring({ R: 0.030, section: [[-0.008, -0.009], [0.008, -0.009], [0.008, 0.009], [-0.008, 0.009]], seg: hi ? 10 : 6, at: [0.175, 0.080, 0.185], rot: [70, 0, 15], color: BRASS });
  // secondary cracked shard fragment on the lower right face
  const shardPoly = hi
    ? [[0.045, -0.170], [0.130, -0.225], [0.225, -0.195], [0.250, -0.110], [0.175, -0.060], [0.090, -0.095]]
    : [[0.045, -0.170], [0.130, -0.225], [0.250, -0.110], [0.175, -0.060]];
  const shard = new Part('shard');
  shard.extrude({ poly: shardPoly, depth: hi ? 0.034 : 0.030, bevel: hi ? 0.008 : 0, color: ({ n }) => (n[2] < -0.5 ? TEAL_L : TEAL_D), at: [0, 0, -0.078], label: 'shard' });
  for (const t of shard.tris) t.v = t.v.map((v) => [v[0], v[1], v[2] + bend(v[0])]);
  p.tris.push(...shard.tris);
  // two raised armour ribs following the bend
  const rib = (x0, x1, y0, y1, col) => {
    const Pr = (u, v) => {
      const x = lerp(x0, x1, u);
      return [x, lerp(y0, y1, v), -0.082 + bend(x)];
    };
    thickGrid(p, hi ? 5 : 1, 1, Pr, 0.020, col, 'rib', -1);
  };
  rib(-0.190, -0.020, -0.160, -0.105, TEAL_L);
  rib(0.040, 0.190, 0.150, 0.205, TEAL_L);
  // lean the whole plate back ~9 degrees and ground it
  warpTris(p, { rot: [9, 0, 0] });
  ground(p, true);
  return [p];
}

// =============================================================================================
// 6. ragdoll_helmet_cracked — cracked hero-style helmet with big jagged wedge (0.55 x 0.55 x 0.60)
// =============================================================================================
function buildHelmetCracked(lod) {
  const hi = lod === 0;
  const p = new Part('ragdoll_helmet_cracked');
  const cx = 0, cy = 0.285, cz = 0.010, rx = 0.268, ry = 0.262, rz = 0.282;
  const TH0 = 78; // bite centre on the upper +X side
  const wrapDeg = (d) => { let x = d; while (x > 180) x -= 360; while (x < -180) x += 360; return x; };
  const W_HI = [0, 0, 0, 14, 30, 42, 32, 0];
  const W_LO = [0, 0, 18, 40, 38, 0];
  const holeFn = (thC, phiC, i, j) => {
    const W = (hi ? W_HI : W_LO)[j] ?? 0;
    if (W <= 0) return false;
    const d = Math.abs(wrapDeg(thC - TH0));
    const tooth = ((i * 3 + j * 2) % 4 === 0) ? 9 : 0;
    return d < W + tooth;
  };
  const colOuter = ({ c, n }) => {
    if (n[1] > 0.55) return TEAL_L;
    if (c[1] < 0.13) return TEAL_D;
    return TEAL;
  };
  const colWall = ({ c }) => (c[1] > 0.26 ? BRASS : BRASS_D);
  ellipsoidShell(p, {
    center: [cx, cy, cz], rx, ry, rz, phi0: -72, phi1: 78, nu: hi ? 32 : 18, nv: hi ? 8 : 6,
    holeFn, thick: 0.036, colOuter, colWall, colInner: DARK,
  });
  // scuff marks: thin pale strips lying on the outer surface
  const scratch = (thDeg, phiDeg, spanDeg, col) => {
    const pts = [];
    for (let k = 0; k < 3; k += 1) {
      const ph = phiDeg * DEG, th = (thDeg + lerp(-spanDeg / 2, spanDeg / 2, k / 2)) * DEG;
      pts.push([cx + 1.012 * rx * Math.cos(ph) * Math.sin(th), cy + 1.012 * ry * Math.sin(ph), cz + 1.012 * rz * Math.cos(ph) * Math.cos(th)]);
    }
    strap(p, pts, { width: 0.022, thick: 0.010, color: col, label: 'scuff', normalHint: pts.map((q) => [q[0] - cx, q[1] - cy, q[2] - cz]) });
  };
  scratch(215, 30, 18, STONE_L);
  scratch(150, 8, 14, STONE);
  scratch(300, 42, 16, STONE_L);
  // neck ring at the base
  p.ring({ R: 0.186, section: [[-0.022, -0.026], [0.016, -0.026], [0.016, 0.026], [-0.022, 0.026]], seg: hi ? 20 : 12, at: [0, 0.028, cz], color: ({ side }) => (side === 1 ? BRASS_L : BRASS_D) });
  // dark eye-slit visor band across the front + brass brow trim
  const Pv = (u, v) => {
    const th = lerp(148, 212, u) * DEG;
    const y = lerp(0.250, 0.330, v);
    const rr = Math.sqrt(Math.max(0.05, 1 - ((y - cy) / ry) ** 2)) * (1.0 + 0.035);
    return [rx * rr * Math.sin(th), y, cz + rz * rr * Math.cos(th)];
  };
  thickGrid(p, hi ? 4 : 2, hi ? 2 : 1, Pv, 0.026, DARK, 'visor_band', 1);
  const Pb = (u, v) => {
    const th = lerp(146, 214, u) * DEG;
    const y = lerp(0.336, 0.366, v);
    const rr = Math.sqrt(Math.max(0.05, 1 - ((y - cy) / ry) ** 2)) * (1.0 + 0.040);
    return [rx * rr * Math.sin(th), y, cz + rz * rr * Math.cos(th)];
  };
  thickGrid(p, hi ? 4 : 2, 1, Pb, 0.024, ({ c }) => (c[1] > 0.352 ? BRASS_L : BRASS), 'brow_trim', 1);
  // brass crest fin along the top centre (front-to-back)
  const crestPoly = hi
    ? [[-0.175, 0.455], [-0.118, 0.520], [-0.035, 0.565], [0.065, 0.574], [0.160, 0.535], [0.212, 0.462], [0.188, 0.446], [0.075, 0.500], [-0.055, 0.492]]
    : [[-0.175, 0.455], [-0.075, 0.540], [0.065, 0.570], [0.212, 0.462], [0.075, 0.500], [-0.055, 0.492]];
  p.extrude({ poly: crestPoly, depth: hi ? 0.054 : 0.050, bevel: hi ? 0.008 : 0, color: ({ c }) => (c[1] > 0.535 ? BRASS_L : BRASS), at: [0, 0, cz], rot: [0, -90, 0], label: 'crest' });
  ground(p, true);
  return [p];
}

// =============================================================================================
// 7. ragdoll_trophy_hand — armoured gauntlet hand (0.40 x 0.35 x 0.45)
// =============================================================================================
function buildTrophyHand(lod) {
  const hi = lod === 0;
  const p = new Part('ragdoll_trophy_hand');
  const cy = 0.150;
  // cuff cylinder along Z at back (+Z)
  const cuff = new Part('cuff');
  const cuffLoop = hi
    ? [[0, 0], [0.108, 0], [0.120, 0.018], [0.120, 0.112], [0.108, 0.130], [0, 0.130]]
    : [[0, 0], [0.112, 0], [0.120, 0.022], [0.120, 0.108], [0.112, 0.130], [0, 0.130]];
  latheY(cuff, cuffLoop, hi ? 14 : 9, ({ c }) => (c[1] > 0.10 ? TEAL_D : TEAL), 'cuff');
  mergePart(p, cuff, { at: [0, cy + 0.01, 0.060], rot: [90, 0, 0] }); // local +Y -> +Z
  // brass bands around cuff
  for (const z of [0.078, 0.160]) {
    p.ring({ R: 0.120, section: [[-0.006, -0.015], [0.010, -0.015], [0.010, 0.015], [-0.006, 0.015]], seg: hi ? 14 : 9, at: [0, cy + 0.01, z], rot: [90, 0, 0], color: z > 0.1 ? BRASS_L : BRASS });
  }
  // linen wrap stub sticking out the back of the cuff
  const stub = new Part('stub');
  const stubLoop = hi
    ? [[0, 0], [0.082, 0], [0.088, 0.018], [0.082, 0.040], [0.086, 0.060], [0.080, 0.075], [0, 0.075]]
    : [[0, 0], [0.084, 0], [0.088, 0.030], [0.080, 0.075], [0, 0.075]];
  latheY(stub, stubLoop, hi ? 10 : 7, ({ side }) => (side % 2 ? LINEN : LINEN_D), 'wrap_stub');
  mergePart(p, stub, { at: [0, cy + 0.01, 0.146], rot: [90, 0, 0] });
  // chunky palm / back of hand
  p.box({ size: [0.280, 0.255, 0.170], bevel: hi ? 0.040 : 0, color: ({ n }) => (n[1] > 0.4 ? TEAL : TEAL_D), at: [0, 0.155, -0.030] });
  // brass knuckle guards + 4 studs
  for (const xi of [-0.105, -0.035, 0.035, 0.105]) {
    if (hi) p.box({ size: [0.058, 0.036, 0.062], bevel: 0.010, color: BRASS, at: [xi, 0.300, -0.085], rot: [8, 0, 0] });
    p.ico({ r: 0.021, detail: 0, color: BRASS_L, at: [xi, hi ? 0.336 : 0.306, -0.078] });
  }
  // 4 finger plates curling down toward the front (-Z)
  const fingerX = [-0.105, -0.035, 0.035, 0.105];
  for (const xi of fingerX) {
    if (hi) {
      p.box({ size: [0.058, 0.070, 0.095], bevel: 0.012, color: TEAL, at: [xi, 0.262, -0.145], rot: [22, 0, 0] });
      p.box({ size: [0.056, 0.070, 0.095], bevel: 0.012, color: TEAL, at: [xi, 0.198, -0.202], rot: [58, 0, 0] });
      p.box({ size: [0.052, 0.060, 0.070], bevel: 0, color: TEAL_D, at: [xi, 0.120, -0.225], rot: [82, 0, 0] });
    } else {
      p.box({ size: [0.058, 0.080, 0.110], bevel: 0, color: TEAL, at: [xi, 0.240, -0.160], rot: [30, 0, 0] });
      p.box({ size: [0.052, 0.090, 0.090], bevel: 0.008, color: TEAL_D, at: [xi, 0.155, -0.222], rot: [70, 0, 0] });
    }
  }
  // thumb on the +X side, half-curled
  if (hi) {
    p.box({ size: [0.075, 0.160, 0.085], bevel: 0.020, color: TEAL, at: [0.180, 0.180, -0.080], rot: [0, 0, -18] });
    p.box({ size: [0.070, 0.070, 0.105], bevel: 0.018, color: TEAL_D, at: [0.196, 0.110, -0.160], rot: [28, 0, -14] });
    p.ico({ r: 0.022, detail: 0, color: BRASS_L, at: [0.174, 0.235, -0.082] });
  } else {
    p.box({ size: [0.080, 0.170, 0.100], bevel: 0, color: TEAL, at: [0.178, 0.165, -0.105], rot: [20, 0, -16] });
  }
  ground(p, true);
  return [p];
}

// =============================================================================================
// 8. ragdoll_boot_chunk — loose armoured boot lower chunk (0.35 x 0.35 x 0.50)
// =============================================================================================
function buildBootChunk(lod) {
  const hi = lod === 0;
  const p = new Part('ragdoll_boot_chunk');
  // thick cracked sole: front slab + rear slab with dark crack gap
  p.box({ size: [0.290, 0.066, 0.250], bevel: hi ? 0.022 : 0, color: ({ n }) => (n[1] < -0.5 ? STONE_D : STONE), at: [0, 0.033, -0.115] });
  p.box({ size: [0.290, 0.066, 0.190], bevel: hi ? 0.022 : 0, color: ({ n }) => (n[1] < -0.5 ? STONE_D : STONE), at: [0, 0.033, 0.140] });
  p.box({ size: [0.278, 0.052, 0.022], bevel: 0, color: DARK, at: [0, 0.027, 0.012] });
  // heel block
  p.box({ size: [0.230, 0.050, 0.130], bevel: hi ? 0.014 : 0, color: TIMBER_D, at: [0, 0.030, 0.165] });
  // boot upper foot
  p.box({ size: [0.255, 0.145, 0.330], bevel: hi ? 0.036 : 0, color: ({ n }) => (n[1] > 0.45 ? TEAL : TEAL_D), at: [0, 0.130, -0.045] });
  // brass toe cap
  p.box({ size: [0.262, 0.135, 0.115], bevel: hi ? 0.030 : 0, color: ({ c }) => (c[2] < -0.235 ? BRASS_L : BRASS), at: [0, 0.118, -0.212] });
  // shin shaft (closed solid, domed closed top — no hole through)
  const shaftLoop = hi
    ? [[0, 0.130], [0.112, 0.130], [0.120, 0.160], [0.118, 0.255], [0.128, 0.285], [0.124, 0.330], [0.088, 0.348], [0, 0.345]]
    : [[0, 0.130], [0.116, 0.130], [0.120, 0.180], [0.120, 0.270], [0.126, 0.330], [0.085, 0.348], [0, 0.345]];
  const shaft = new Part('shaft');
  latheY(shaft, shaftLoop, hi ? 14 : 9, ({ c }) => (c[1] > 0.305 ? TEAL_L : (c[1] > 0.265 ? TEAL_D : TEAL)), 'shin_shaft');
  mergePart(p, shaft, { at: [0, 0, 0.095] });
  // shin cuff ring (closed, no hole)
  p.ring({ R: 0.126, section: [[-0.012, -0.024], [0.014, -0.024], [0.014, 0.024], [-0.012, 0.024]], seg: hi ? 14 : 9, at: [0, 0.300, 0.095], color: ({ side }) => (side === 1 ? BRASS_L : BRASS_D) });
  // 2 straps/buckles: instep strap + shin strap
  p.box({ size: [0.270, 0.042, 0.066], bevel: hi ? 0.008 : 0, color: TIMBER_D, at: [0, 0.188, -0.105] });
  p.box({ size: [0.050, 0.060, 0.076], bevel: hi ? 0.008 : 0, color: BRASS_L, at: [0.158, 0.188, -0.105] });
  p.ring({ R: 0.122, section: [[-0.010, -0.020], [0.012, -0.020], [0.012, 0.020], [-0.010, 0.020]], seg: hi ? 14 : 9, at: [0, 0.240, 0.095], color: RUST });
  p.box({ size: [0.046, 0.056, 0.062], bevel: hi ? 0.008 : 0, color: BRASS, at: [0.132, 0.240, 0.050] });
  // scuffed linen patch on the -X side + stitches
  p.box({ size: [0.014, 0.100, 0.120], bevel: hi ? 0.004 : 0, color: ({ c }) => (c[1] > 0.145 ? LINEN : LINEN_D), at: [-0.140, 0.115, -0.035] });
  if (hi) {
    for (const z of [-0.070, 0.0]) {
      p.box({ size: [0.006, 0.086, 0.008], bevel: 0, color: STONE_L, at: [-0.148, 0.115, z] });
    }
    // brass lace eyelets on the front of the shaft
    p.ico({ r: 0.013, detail: 0, color: BRASS_L, at: [-0.055, 0.235, 0.205] });
    p.ico({ r: 0.013, detail: 0, color: BRASS_L, at: [0.055, 0.235, 0.205] });
  }
  ground(p, true);
  return [p];
}

// =============================================================================================
// registry + build
// =============================================================================================
const DEFS = [
  { name: 'ragdoll_limb_arm', build: buildArm, aether_use: 'Stylized toy-like arm debris piece with linen sleeve, vambrace plate and capped shoulder ring.' },
  { name: 'ragdoll_limb_leg', build: buildLeg, aether_use: 'Stylized toy-like leg debris piece with linen wraps, teal greave plate and chunky boot.' },
  { name: 'ragdoll_limb_head', build: buildHead, aether_use: 'Stylized dummy-style head debris piece with teal dome, brass crest and closed banded neck cap.' },
  { name: 'ragdoll_stump_cap', build: buildStumpCap, aether_use: 'Loose round padded armoured cap ring with brass rim, crossed linen straps and four rivets.' },
  { name: 'ragdoll_armor_chunk', build: buildArmorChunk, aether_use: 'Broken teal armour plate shard with jagged edge, bent brass rim, orange stripe and torn strap stub.' },
  { name: 'ragdoll_helmet_cracked', build: buildHelmetCracked, aether_use: 'Cracked hero-style teal helmet with a big jagged wedge broken out, brass crest and dark visor.' },
  { name: 'ragdoll_trophy_hand', build: buildTrophyHand, aether_use: 'Loose armoured gauntlet hand with teal finger plates, brass knuckle studs and banded cuff.' },
  { name: 'ragdoll_boot_chunk', build: buildBootChunk, aether_use: 'Loose armoured boot chunk with brass toe cap, cracked thick sole, two buckled straps and closed shin cuff.' },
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
  const sidecar = {
    id: def.name,
    size_m: s0.size.map((v) => Number(v.toFixed(2))),
    place: 'floor',
    solid: false,
    tris_lod0: s0.tris,
    tris_lod1: s1.tris,
    wave: 3,
    lane: 'W3-J',
    aether_use: def.aether_use,
    tags: ['debris', 'ragdoll', 'gore'],
  };
  fs.writeFileSync(path.join(outDir, `${def.name}.json`), JSON.stringify(sidecar, null, 2) + '\n');
  console.log(`${def.name}: lod0=${s0.tris} lod1=${s1.tris} (${(s1.tris / s0.tris * 100).toFixed(1)}%) size=${s0.size.map((v) => v.toFixed(2)).join('x')} min_y=${s0.min[1].toFixed(3)}`);
}
