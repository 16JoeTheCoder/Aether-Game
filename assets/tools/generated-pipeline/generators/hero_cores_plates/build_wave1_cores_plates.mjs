#!/usr/bin/env node
// build_wave1_cores_plates.mjs — Wave 1 lane W1-E (hero_cores_plates)
// 4 shared hero wearables (2 chest cores, 2 greaves) + 3 jagged neutral boss break plates.
// Deterministic: authored LOD0 + LOD1 raw GLBs -> lod.mjs (gltfpack -noq -kn -km -si 1.0).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');
const REPO = path.resolve(PIPE, '../../..');
const FOLDER = 'hero_cores_plates';
const RAW = path.join(REPO, '_work/generated_assets', FOLDER, 'raw');
const OUT = path.join(REPO, 'aether/assets/models/generated', FOLDER);

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => mul(a, 1 / (len(a) || 1));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };

// Family palette (all sat <= 0.62, Petrel orange glow/paint <= 0.75)
const C = {
  teal: '#395463', teal_d: '#2B3F4A', teal_l: '#4E6C7D',
  iron: '#3F4A52', iron_l: '#5B6870',
  raw: '#7A8892', raw_l: '#96A3AA', raw_d: '#5D6A73',
  brass: '#B68B46', brass_d: '#8C6E40', brass_l: '#C7A76A',
  linen: '#D9C9A8', linen_d: '#B8A989',
  cyan: '#6FD0F2', cyan_l: '#88D4F0', cyan_d: '#58ADD4',
  orange: '#E77F3F', orange_l: '#EE9A5E', orange_d: '#B95F30',
};

// ---------------------------------------------------------------------------------------------
// Solid helpers (closed manifold primitives -> Part.solid validates winding/watertightness)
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

function polyN(n, r, rotDeg = 0) {
  return Array.from({ length: n }, (_, i) => {
    const a = (rotDeg + (i / n) * 360) * DEG;
    return [r * Math.sin(a), r * Math.cos(a)];
  });
}

function mirrorX(src, name = src.name) {
  const part = new Part(name, [...src.pivot]);
  for (const t of src.tris) {
    part.tris.push({ v: [t.v[0], t.v[1], t.v[2]].map((p) => [-p[0], p[1], p[2]]).reverse(), c: t.c });
  }
  return part;
}

function groundAll(parts, centerXZ = true) {
  const b = bounds(parts);
  const dx = centerXZ ? -(b.min[0] + b.max[0]) / 2 : 0;
  const dy = -b.min[1];
  const dz = centerXZ ? -(b.min[2] + b.max[2]) / 2 : 0;
  for (const part of parts) {
    for (const t of part.tris) {
      for (const v of t.v) { v[0] += dx; v[1] += dy; v[2] += dz; }
    }
  }
}

function pack(rawFile, outDir, idOut) {
  execFileSync(process.execPath, [
    path.join(PIPE, 'lod.mjs'), '--in', rawFile, '--out-dir', outDir, '--id', idOut, '--ratios', '1.0',
  ], { stdio: 'inherit' });
}

function worldStats(file) {
  const { json } = readGlb(file);
  const nodes = json.nodes ?? [];
  const parent = new Array(nodes.length).fill(-1);
  nodes.forEach((n, i) => (n.children ?? []).forEach((c) => { parent[c] = i; }));
  const off = (i) => {
    const t = [0, 0, 0];
    for (let k = i; k >= 0; k = parent[k]) { const v = nodes[k].translation ?? [0, 0, 0]; t[0] += v[0]; t[1] += v[1]; t[2] += v[2]; }
    return t;
  };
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

// =============================================================================================
// 1. hero_mark_core_small — brass octagon bezel, 3 tabs, cyan faceted gem (emissive_slot)
// =============================================================================================
function buildCoreSmall(lod) {
  const hi = lod === 0;
  const G = 'hero_mark_core_small';
  const root = new Part(G);
  const slot = new Part('emissive_slot', [0, 0, -0.018]);

  // brass octagon bezel
  root.extrude({
    poly: polyN(8, 0.073, 22.5), depth: 0.028, bevel: hi ? 0.005 : 0, at: [0, 0, 0.004],
    color: ({ n }) => (n[2] < -0.8 ? C.brass_l : n[2] > 0.8 ? C.brass_d : n[2] < 0 ? C.brass : C.brass_d),
  });
  // inner rim
  root.extrude({
    poly: polyN(8, 0.053, 22.5), depth: 0.012, bevel: hi ? 0.002 : 0, at: [0, 0, -0.014],
    color: ({ n }) => (n[2] < -0.8 ? C.brass : C.brass_d),
  });
  // recessed teal socket
  root.extrude({
    poly: polyN(8, 0.055, 22.5), depth: 0.022, bevel: hi ? 0.003 : 0, at: [0, 0, -0.006],
    color: ({ n }) => (n[2] < -0.8 ? C.teal_d : C.teal),
  });
  // back housing
  root.extrude({
    poly: polyN(8, 0.049, 22.5), depth: 0.016, bevel: hi ? 0.004 : 0, at: [0, 0, 0.023],
    color: ({ n }) => (n[2] > 0.8 ? C.teal_d : C.teal),
  });
  // 3 mounting tabs (top, lower-left, lower-right)
  for (const aDeg of [0, 225, 315]) {
    const a = aDeg * DEG;
    const px = 0.068 * Math.sin(a), py = 0.068 * Math.cos(a);
    root.box({ size: [0.032, 0.020, 0.016], bevel: hi ? 0.003 : 0, color: C.brass_d, at: [px, py, 0.004], rot: [0, 0, -aDeg] });
    if (hi) root.ico({ r: 0.0045, detail: 0, color: C.brass_l, at: [px * 1.05, py * 1.05, -0.005] });
  }
  // raised faceted cyan gem on emissive_slot node
  slot.extrude({
    poly: polyN(8, 0.044, 22.5), depth: 0.024, bevel: hi ? 0.010 : 0, at: [0, 0, -0.018],
    color: ({ n }) => (n[2] < -0.85 ? C.cyan_l : n[2] > 0.8 ? C.cyan_d : n[2] < 0 ? C.cyan : C.cyan_d),
  });
  return [root, slot];
}

// =============================================================================================
// 2. hero_mark_core_large — chunky 6-tooth gear bezel, 6 bolts, backing ring, orange gem, 2 vanes
// =============================================================================================
function buildCoreLarge(lod) {
  const hi = lod === 0;
  const G = 'hero_mark_core_large';
  const root = new Part(G);
  const slot = new Part('emissive_slot', [0, 0, -0.020]);

  // hex bezel
  root.extrude({
    poly: polyN(6, 0.086, 0), depth: 0.038, bevel: hi ? 0.006 : 0, at: [0, 0, 0.004],
    color: ({ n }) => (n[2] < -0.8 ? C.brass_l : n[2] > 0.8 ? C.brass_d : C.brass),
  });
  // 6 gear teeth
  for (let k = 0; k < 6; k += 1) {
    const aDeg = k * 60;
    const a = aDeg * DEG;
    root.box({
      size: [0.044, 0.034, 0.032], bevel: hi ? 0.004 : 0, color: k % 2 ? C.brass : C.brass_d,
      at: [0.098 * Math.sin(a), 0.098 * Math.cos(a), 0.004], rot: [0, 0, -aDeg],
    });
  }
  // teal-gray backing ring (12-gon plate + ridge ring + back boss)
  root.extrude({
    poly: polyN(12, 0.092, 0), depth: 0.016, bevel: hi ? 0.004 : 0, at: [0, 0, 0.027],
    color: ({ n }) => (n[2] > 0.8 ? C.teal_d : C.teal),
  });
  root.ring({
    R: 0.070, section: [[-0.006, -0.005], [0.006, -0.005], [0.006, 0.005], [-0.006, 0.005]],
    seg: hi ? 16 : 10, color: C.teal_l, at: [0, 0, 0.034], rot: [90, 0, 0],
  });
  root.lathe({
    profile: hi
      ? [[0, 0.036], [0.046, 0.036], [0.046, 0.044], [0.032, 0.050], [0, 0.050]]
      : [[0, 0.036], [0.046, 0.036], [0.046, 0.044], [0, 0.050]],
    seg: hi ? 10 : 10, color: ({ n }) => (n[2] > 0.2 ? C.teal_d : C.teal_d), at: [0, 0, 0], rot: [90, 0, 0],
  });
  // two small side vanes
  for (const s of [-1, 1]) {
    root.box({
      size: [0.018, 0.098, 0.026], bevel: hi ? 0.004 : 0, color: s > 0 ? C.brass : C.brass_d,
      at: [0.108 * s, 0.004, 0.004], rot: [0, 0, -16 * s],
    });
  }
  // 6 brass bolts
  if (hi) {
    for (let k = 0; k < 6; k += 1) {
      const a = (30 + k * 60) * DEG;
      root.ico({ r: 0.011, detail: 0, color: C.brass_l, at: [0.070 * Math.sin(a), 0.070 * Math.cos(a), -0.014] });
    }
  }
  // big faceted orange gem
  slot.extrude({
    poly: polyN(6, 0.058, 0), depth: 0.026, bevel: hi ? 0.014 : 0, at: [0, 0, -0.020],
    color: ({ n }) => (n[2] < -0.85 ? C.orange_l : n[2] > 0.8 ? C.orange_d : n[2] < 0 ? C.orange : C.orange_d),
  });
  return [root, slot];
}

// =============================================================================================
// 3/4. hero_boot_greave_l / _r — shin shell, brass knee cap, linen straps, buckles, stripe, rivets
// =============================================================================================
const G_Y0 = -0.208, G_Y1 = 0.186, G_ZC = 0.010, G_TMAX = 112 * DEG;
const gRx = (v) => lerp(0.082, 0.104, smooth(v));
const gRz = (v) => lerp(0.086, 0.108, smooth(v));
function greaveShellP(u, v) {
  const th = (u - 0.5) * 2 * G_TMAX;
  const y = lerp(G_Y0, G_Y1, v);
  return [gRx(v) * Math.sin(th), y, G_ZC - gRz(v) * Math.cos(th)];
}
function greaveV(y) { return clamp((y - G_Y0) / (G_Y1 - G_Y0), 0, 1); }
function greaveSurface(thDeg, y, off = 0) {
  const v = greaveV(y);
  const th = thDeg * DEG;
  return [(gRx(v) + off) * Math.sin(th), y, G_ZC - (gRz(v) + off) * Math.cos(th)];
}

function buildGreave(lod, variant) {
  const hi = lod === 0;
  const G = variant === 'L' ? 'hero_boot_greave_l' : 'hero_boot_greave_r';
  const part = new Part(G);

  // curved teal-gray shin shell (closed thick panel, open back)
  thickGrid(part, hi ? 8 : 5, hi ? 6 : 3, greaveShellP, 0.018, ({ c }) => {
    if (c[1] < -0.150) return C.teal_d;
    if (Math.abs(c[0]) < 0.024 && c[2] < -0.03) return C.teal_l;
    if (c[1] > 0.135) return C.teal_l;
    return C.teal;
  }, 'shell');

  // brass knee cap shield
  const knee = [
    [-0.070, 0.020], [-0.058, 0.045], [0.0, 0.056], [0.058, 0.045], [0.070, 0.020],
    [0.050, -0.030], [0.0, -0.056], [-0.050, -0.030],
  ];
  part.extrude({
    poly: knee, depth: 0.028, bevel: hi ? 0.007 : 0, at: [0, 0.152, -0.112],
    color: ({ n }) => (n[2] < -0.82 ? C.brass : n[2] > 0.8 ? C.brass_d : C.brass_l),
  });
  // knee crest ridge
  part.box({
    size: [0.020, 0.088, 0.014], bevel: hi ? 0.004 : 0, color: C.brass_d,
    at: [0, 0.150, -0.128],
  });

  // linen strap bands wrapping the shin (full ellipse hoops)
  const rxS = 0.108, rzS = 0.116;
  const bandMap = (r, th, yy) => [rxS * r * Math.sin(th), yy, G_ZC - rzS * r * Math.cos(th)];
  const bands = variant === 'L'
    ? [{ y: -0.075, h: 0.040, buckle: -36 }, { y: 0.045, h: 0.036, buckle: 56 }]
    : [{ y: -0.132, h: 0.026, buckle: -30 }, { y: -0.030, h: 0.030, buckle: 0 }, { y: 0.062, h: 0.026, buckle: 62 }];
  const segB = hi ? 16 : 10;
  for (const b of bands) {
    const loop = [[0.972, b.y - b.h / 2], [1.035, b.y - b.h / 2], [1.035, b.y + b.h / 2], [0.972, b.y + b.h / 2]];
    revolve(part, loop, segB, bandMap, ({ n }) => (n[1] > 0.4 || n[1] < -0.4 ? C.linen_d : C.linen), 'linen_band');
    // brass buckle on the band
    const th = b.buckle * DEG;
    const ro = 1.045;
    const bx = rxS * ro * Math.sin(th);
    const bz = G_ZC - rzS * ro * Math.cos(th);
    const nx = Math.sin(th), nz = -Math.cos(th);
    part.box({
      size: [0.040, b.h + 0.012, 0.010], bevel: hi ? 0.003 : 0, color: C.brass,
      at: [bx + nx * 0.004, b.y, bz + nz * 0.004], rot: [0, -b.buckle, 0],
    });
    if (hi) {
      part.box({
        size: [0.030, 0.008, 0.010], bevel: 0, color: C.brass_l,
        at: [bx + nx * 0.011, b.y, bz + nz * 0.011], rot: [0, -b.buckle, 0],
      });
    }
  }

  // orange toe-stripe (curved band on lower front shell)
  const stripeP = (u, v) => {
    const uu = lerp(0.36, 0.64, u);
    const vv = lerp(0.07, 0.16, v);
    const p = greaveShellP(uu, vv);
    return [p[0] * 1.10, p[1], G_ZC + (p[2] - G_ZC) * 1.10];
  };
  thickGrid(part, hi ? 4 : 2, 1, stripeP, 0.010, C.orange, 'toe_stripe', 1);

  // 1 rivet row (brass)
  if (hi) {
    const rivetYs = variant === 'L'
      ? [-0.155, -0.125, -0.015, 0.095, 0.125]
      : [-0.170, -0.100, -0.070, 0.005, 0.105];
    const thR = variant === 'L' ? 96 : -96;
    for (const y of rivetYs) {
      const p = greaveSurface(thR, y, 0.011);
      part.ico({ r: 0.007, detail: 0, color: C.brass_l, at: p });
    }
  }
  return [part];
}

// =============================================================================================
// 5. boss_break_plate_a — 0.70 x 0.50 x 0.58 jagged hull chunk
// =============================================================================================
function hullChunkColor(hullFront, hullBack) {
  return ({ c, n }) => {
    if (Math.abs(n[2]) > 0.9) return n[2] < 0 ? hullFront : hullBack;
    if (n[2] < 0) return C.teal_l;
    if (n[2] > 0) return C.teal_d;
    if (n[1] > 0.45) return C.teal_l;
    if (c[1] < 0.18) return C.teal_d;
    return (Math.sin(c[0] * 8 + c[1] * 6) > 0.5) ? C.teal_l : C.teal;
  };
}

function buildPlateA(lod) {
  const hi = lod === 0;
  const part = new Part('boss_break_plate_a');

  // main jagged hull fragment (extruded XY chunk, chipped bevel = raw fracture faces)
  const body = [
    [-0.33, -0.13], [-0.26, -0.19], [0.18, -0.20], [0.33, -0.10], [0.30, 0.06],
    [0.22, 0.17], [0.05, 0.20], [-0.12, 0.16], [-0.28, 0.13], [-0.34, 0.02],
  ];
  part.extrude({
    poly: body, depth: 0.44, bevel: hi ? 0.055 : 0, at: [0, 0.20, 0],
    color: hullChunkColor(C.teal, C.teal_d),
  });

  // curved hull crest plate on the front (teal, bulged)
  const crestP = (u, v) => {
    const x = lerp(-0.25, 0.25, u);
    const y = 0.07 + v * 0.25;
    const bump = Math.sin(Math.PI * u);
    return [x, y, -0.185 - 0.045 * bump - 0.010 * Math.sin(Math.PI * v) * bump];
  };
  const crestFront = (x, y) => {
    const u = clamp((x + 0.25) / 0.5, 0, 1);
    const v = clamp((y - 0.07) / 0.25, 0, 1);
    return crestP(u, v)[2] - 0.030;
  };
  thickGrid(part, hi ? 10 : 5, hi ? 4 : 2, crestP, 0.060, ({ c }) => (c[2] < -0.228 ? C.teal_l : C.teal), 'crest', 1);

  // 3 explicit fracture faces (lighter raw metal slabs overlapping body edges)
  const jag = (n, r, seed) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU + seed;
    const rr = r * (i % 2 ? 0.76 : 1.04) * (0.94 + 0.06 * Math.sin(seed * 3.1 + i * 2.3));
    return [rr * Math.sin(a), rr * Math.cos(a)];
  });
  // back-top fracture face (lighter raw metal, extends depth)
  part.extrude({
    poly: jag(7, 0.22, 0.4), depth: 0.14, bevel: hi ? 0.030 : 0, at: [0.02, 0.19, 0.212], rot: [-12, 0, 3],
    color: ({ n }) => (Math.abs(n[2]) > 0.9 ? (n[2] < 0 ? C.raw_l : C.raw) : C.raw_d),
  });
  // right side fracture face
  part.extrude({
    poly: jag(6, 0.18, 1.2), depth: 0.10, bevel: hi ? 0.022 : 0, at: [0.29, 0.12, 0.02], rot: [0, 72, 0],
    color: ({ n }) => (Math.abs(n[2]) > 0.9 ? C.raw_l : C.raw),
  });
  // left-bottom fracture face
  part.extrude({
    poly: jag(6, 0.15, 2.1), depth: 0.09, bevel: hi ? 0.020 : 0, at: [-0.29, 0.09, 0.0], rot: [0, -74, 0],
    color: ({ n }) => (Math.abs(n[2]) > 0.9 ? C.raw : C.raw_d),
  });

  // 2 extra chipped hull plates on the front face
  for (const [px, py, rz] of [[-0.22, 0.31, 14], [0.23, 0.28, -16]]) {
    part.extrude({
      poly: jag(7, 0.085, px * 7), depth: 0.05, bevel: hi ? 0.014 : 0,
      at: [px, py, crestFront(px, py) + 0.006], rot: [0, px * 40, rz],
      color: ({ n }) => (Math.abs(n[2]) > 0.9 ? C.teal_l : C.raw_d),
    });
  }

  // brass seam strip across crest
  const seamPts = hi ? [-0.20, -0.10, 0.0, 0.10, 0.20] : [-0.20, 0.0, 0.20];
  strap(part, seamPts.map((x) => [x, 0.135 - x * 0.06, crestFront(x, 0.135 - x * 0.06) - 0.006]), {
    width: 0.032, thick: 0.016, color: C.brass, label: 'seam', normalHint: [0, 0, -1],
  });

  // 2 snapped bolt stubs along the seam
  for (const [bx, by] of [[-0.10, 0.141], [0.095, 0.129]]) {
    const bz = crestFront(bx, by) - 0.012;
    part.lathe({
      profile: hi
        ? [[0, 0.002], [0.018, 0.0], [0.018, 0.016], [0.010, 0.024], [0, 0.026]]
        : [[0, 0.002], [0.018, 0.0], [0.018, 0.026], [0, 0.026]],
      seg: 6, color: ({ n, c }) => (n[2] > 0.3 ? C.brass_l : C.brass_d),
      at: [bx, by, bz], rot: [-90, 0, 0],
    });
  }

  // orange painted chevron mark (two angled bars forming ^)
  for (const s of [-1, 1]) {
    const cx = s * 0.056, cy = 0.222;
    const slope = -0.045 * Math.PI * Math.cos(Math.PI * (cx + 0.25) / 0.5) / 0.5;
    part.box({
      size: [0.126, 0.026, 0.012], bevel: 0, color: s < 0 ? C.orange : C.orange_d,
      at: [cx, cy, crestFront(cx, cy) - 0.007], rot: [0, Math.atan(-slope) / DEG, s * 35],
    });
  }

  // a few brass hull rivets
  const rivets = [[-0.19, 0.085], [0.19, 0.085], [0.20, 0.34], [-0.20, 0.35], [-0.16, 0.19], [0.17, 0.19]];
  for (const [rx, ry] of rivets) {
    part.ico({ r: 0.011, detail: 0, color: C.brass_l, at: [rx, ry, crestFront(rx, ry) - 0.004] });
  }

  groundAll([part], true);
  return [part];
}

// =============================================================================================
// 6. boss_break_plate_b — 1.00 x 0.72 x 0.82 layered plates, bent teal ridge, rivets, stripe
// =============================================================================================
function buildPlateB(lod) {
  const hi = lod === 0;
  const part = new Part('boss_break_plate_b');
  const jag = (n, r, seed) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU + seed;
    const rr = r * (i % 2 ? 0.76 : 1.04) * (0.94 + 0.06 * Math.sin(seed * 3.1 + i * 2.3));
    return [rr * Math.sin(a), rr * Math.cos(a)];
  });

  // main jagged body
  const body = [
    [-0.44, -0.24], [-0.30, -0.31], [0.14, -0.31], [0.38, -0.22], [0.46, -0.02], [0.41, 0.18],
    [0.24, 0.30], [0.02, 0.31], [-0.16, 0.24], [-0.34, 0.20], [-0.46, 0.05], [-0.47, -0.12],
  ];
  part.extrude({
    poly: body, depth: 0.60, bevel: hi ? 0.07 : 0, at: [0, 0.34, 0],
    color: hullChunkColor(C.teal, C.teal_d),
  });

  // layered plate 1 (upper front)
  part.extrude({
    poly: jag(10, 0.40, 0.2).map(([x, y]) => [x * 1.02, y * 0.58]),
    depth: 0.18, bevel: hi ? 0.045 : 0, at: [0, 0.42, -0.34], rot: [6, 0, -4],
    color: ({ c, n }) => (Math.abs(n[2]) > 0.9 ? (n[2] < 0 ? C.teal_l : C.teal_d) : (n[1] > 0.3 ? C.raw_l : C.raw)),
  });
  // layered plate 2 (lower left)
  part.extrude({
    poly: jag(8, 0.26, 1.4).map(([x, y]) => [x * 1.05, y * 0.62]),
    depth: 0.14, bevel: hi ? 0.035 : 0, at: [-0.16, 0.22, -0.335], rot: [-4, 10, 3],
    color: ({ c, n }) => (Math.abs(n[2]) > 0.9 ? (n[2] < 0 ? C.teal : C.teal_d) : (c[1] > 0.2 ? C.raw_l : C.raw_d)),
  });
  // layered plate 3 (right accent)
  part.extrude({
    poly: jag(7, 0.18, 2.6).map(([x, y]) => [x * 1.0, y * 0.78]),
    depth: 0.12, bevel: hi ? 0.030 : 0, at: [0.25, 0.35, -0.35], rot: [0, -14, -9],
    color: ({ c, n }) => (Math.abs(n[2]) > 0.9 ? C.teal_l : C.raw),
  });

  // bent teal ridge running over the top
  const ridgePts = [
    [-0.44, 0.532, 0.10], [-0.28, 0.632, 0.04], [-0.05, 0.682, -0.02], [0.20, 0.662, 0.02], [0.41, 0.552, 0.10],
  ];
  part.tube({
    points: hi ? ridgePts : ridgePts.filter((_, i) => i % 2 === 0 || i === 1),
    radii: hi ? [0.052, 0.059, 0.060, 0.056, 0.050] : [0.054, 0.060, 0.052, 0.052],
    seg: hi ? 6 : 4, color: ({ n }) => (n[1] < -0.35 ? C.teal_d : n[1] > 0.45 ? C.teal_l : C.teal), label: 'ridge',
  });

  // brass rivet row along layer 1 front
  const rivetXs = hi ? [-0.30, -0.20, -0.10, 0.0, 0.10, 0.20, 0.30] : [-0.24, -0.08, 0.08, 0.24];
  for (const x of rivetXs) {
    const y = 0.455 - x * 0.07;
    const z = -0.442 - 0.02 * Math.cos((x / 0.4) * 1.5);
    part.ico({ r: 0.012, detail: 0, color: C.brass_l, at: [x, y, z] });
  }

  // broken edge notch shards (raw fracture metal)
  for (const [px, py, pz, rx, ry, rz, s] of [
    [0.36, 0.52, -0.08, 10, 30, 25, 0.10], [-0.44, 0.30, -0.06, -15, 40, -20, 0.09], [0.31, 0.12, -0.18, 20, 55, 10, 0.085],
  ]) {
    part.extrude({
      poly: jag(5, s, px * 9), depth: 0.10, bevel: hi ? 0.02 : 0, at: [px, py, pz], rot: [rx, ry, rz],
      color: ({ n }) => (Math.abs(n[2]) > 0.9 ? C.raw_l : C.raw_d),
    });
  }

  // orange painted diagonal stripe
  strap(part, hi
    ? [[-0.31, 0.57, -0.43], [-0.12, 0.46, -0.462], [0.10, 0.34, -0.458], [0.29, 0.22, -0.425]]
    : [[-0.31, 0.57, -0.43], [0.0, 0.40, -0.456], [0.29, 0.22, -0.425]],
  { width: hi ? 0.062 : 0.06, thick: 0.014, color: C.orange, label: 'stripe', normalHint: [0, 0.2, -1] });

  // back fracture slabs (lighter raw metal)
  part.extrude({
    poly: jag(8, 0.28, 0.9).map(([x, y]) => [x * 1.1, y * 0.95]),
    depth: 0.13, bevel: hi ? 0.030 : 0, at: [0.06, 0.31, 0.305], rot: [8, 0, -6],
    color: ({ n }) => (Math.abs(n[2]) > 0.9 ? (n[2] > 0 ? C.raw_l : C.raw) : C.raw_d),
  });
  part.extrude({
    poly: jag(6, 0.21, 2.2), depth: 0.10, bevel: hi ? 0.022 : 0, at: [0.37, 0.24, 0.09], rot: [0, 64, 0],
    color: ({ n }) => (Math.abs(n[2]) > 0.9 ? C.raw_l : C.raw),
  });

  // extra notch shard + brass cleats on the body corners
  part.extrude({
    poly: jag(5, 0.075, 4.1), depth: 0.09, bevel: hi ? 0.018 : 0, at: [-0.12, 0.13, -0.31], rot: [-10, 20, 12],
    color: ({ n }) => (Math.abs(n[2]) > 0.9 ? C.raw_l : C.raw_d),
  });
  if (hi) {
    for (const [px, py, pz] of [
      [-0.38, 0.16, -0.30], [0.38, 0.10, -0.28], [-0.30, 0.56, 0.06], [0.33, 0.55, 0.08],
      [-0.18, 0.30, 0.30], [0.39, 0.40, -0.24], [-0.27, 0.59, -0.20], [0.22, 0.17, -0.34],
    ]) {
      part.ico({ r: 0.017, detail: 0, color: C.brass, at: [px, py, pz] });
    }
    for (const [px, py, pz] of [[-0.29, 0.19, -0.385], [-0.02, 0.20, -0.405], [0.17, 0.16, -0.38]]) {
      part.ico({ r: 0.012, detail: 0, color: C.brass_l, at: [px, py, pz] });
    }
  }

  groundAll([part], true);
  return [part];
}

// =============================================================================================
// 7. boss_break_plate_c — 1.40 x 0.95 x 1.10 heavy hull, inner rib strut, seam+bolts, cog mark, rubble
// =============================================================================================
function buildPlateC(lod) {
  const hi = lod === 0;
  const part = new Part('boss_break_plate_c');
  const jag = (n, r, seed) => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU + seed;
    const rr = r * (i % 2 ? 0.76 : 1.04) * (0.94 + 0.06 * Math.sin(seed * 3.1 + i * 2.3));
    return [rr * Math.sin(a), rr * Math.cos(a)];
  });

  // thick main hull chunk
  const body = [
    [-0.58, -0.33], [-0.40, -0.43], [0.16, -0.44], [0.50, -0.30], [0.62, -0.04], [0.55, 0.26],
    [0.32, 0.42], [0.03, 0.44], [-0.22, 0.34], [-0.46, 0.28], [-0.61, 0.08], [-0.63, -0.16],
  ];
  part.extrude({
    poly: body, depth: 0.86, bevel: hi ? 0.09 : 0, at: [0, 0.46, 0],
    color: hullChunkColor(C.teal, C.teal_d),
  });

  // thick curved hull fragment over the front/top
  const crestP = (u, v) => {
    const x = lerp(-0.47, 0.47, u);
    const y = 0.18 + v * 0.58;
    const bump = Math.sin(Math.PI * u);
    return [x, y, -0.39 - 0.070 * bump - 0.015 * Math.sin(Math.PI * v) * bump];
  };
  const crestFront = (x, y) => {
    const u = clamp((x + 0.47) / 0.94, 0, 1);
    const v = clamp((y - 0.18) / 0.58, 0, 1);
    return crestP(u, v)[2] - 0.040;
  };
  thickGrid(part, hi ? 10 : 5, hi ? 4 : 2, crestP, 0.080, ({ c }) => (c[2] < -0.445 ? C.teal_l : C.teal), 'hull_crest', 1);

  // big fracture face (lighter raw metal) at back
  part.extrude({
    poly: jag(9, 0.42, 0.6).map(([x, y]) => [x * 1.12, y * 0.95]),
    depth: 0.16, bevel: hi ? 0.040 : 0, at: [0.09, 0.43, 0.468], rot: [6, 0, -4],
    color: ({ n }) => (Math.abs(n[2]) > 0.9 ? (n[2] > 0 ? C.raw_l : C.raw) : C.raw_d),
  });
  // side fracture faces
  part.extrude({
    poly: jag(7, 0.27, 1.8), depth: 0.12, bevel: hi ? 0.026 : 0, at: [0.56, 0.30, 0.08], rot: [0, 66, 4],
    color: ({ n }) => (Math.abs(n[2]) > 0.9 ? C.raw_l : C.raw),
  });
  part.extrude({
    poly: jag(7, 0.23, 2.9), depth: 0.10, bevel: hi ? 0.022 : 0, at: [-0.56, 0.26, -0.06], rot: [-4, -68, 0],
    color: ({ n }) => (Math.abs(n[2]) > 0.9 ? C.raw : C.raw_d),
  });

  // inner rib strut arcing under the hull (iron, visible front/side)
  part.tube({
    points: hi
      ? [[-0.52, 0.20, -0.34], [-0.31, 0.13, -0.48], [-0.02, 0.11, -0.53], [0.26, 0.14, -0.49], [0.50, 0.22, -0.35]]
      : [[-0.52, 0.20, -0.34], [-0.02, 0.11, -0.53], [0.50, 0.22, -0.35]],
    radii: hi ? [0.055, 0.066, 0.070, 0.066, 0.055] : [0.058, 0.068, 0.058],
    seg: hi ? 6 : 4, color: ({ n }) => (n[1] > 0.25 ? '#6E7C86' : C.iron), label: 'rib_strut',
  });

  // brass seam strip with bolts near the top of the crest
  const seamXs = hi ? [-0.40, -0.20, 0.0, 0.20, 0.40] : [-0.40, 0.0, 0.40];
  strap(part, seamXs.map((x) => [x, 0.705 - x * 0.04, crestFront(x, 0.705 - x * 0.04) - 0.008]), {
    width: 0.050, thick: 0.022, color: C.brass, label: 'seam', normalHint: [0, 0, -1],
  });
  for (const bx of [-0.30, -0.10, 0.10, 0.30]) {
    const by = 0.705 - bx * 0.04;
    const bz = crestFront(bx, by) - 0.016;
    if (hi) {
      part.lathe({
        profile: [[0, 0.002], [0.024, 0.0], [0.024, 0.020], [0.014, 0.030], [0, 0.032]],
        seg: 6, color: ({ n }) => (n[2] > 0.3 ? C.brass_l : C.brass_d), at: [bx, by, bz], rot: [-90, 0, 0],
      });
    } else {
      part.ico({ r: 0.024, detail: 0, color: C.brass_d, at: [bx, by, bz] });
    }
  }

  // orange painted sun/cog mark on crest front-left
  const mx = -0.13, my = 0.45;
  const mz = crestFront(mx, my) - 0.004;
  const cogPoly = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * TAU;
    const r = i % 2 === 0 ? 0.130 : 0.100;
    return [r * Math.sin(a), r * Math.cos(a)];
  });
  part.extrude({
    poly: cogPoly, depth: 0.030, bevel: hi ? 0.004 : 0, at: [mx, my, mz],
    color: ({ n }) => (n[2] > 0.8 ? C.orange_d : C.orange),
  });
  for (let k = 0; k < 4; k += 1) {
    const a = k * 90 * DEG;
    const rx = mx + 0.185 * Math.sin(a), ry = my + 0.185 * Math.cos(a);
    part.box({
      size: [0.030, 0.075, 0.022], bevel: 0, color: k % 2 ? C.orange : C.orange_d,
      at: [rx, ry, crestFront(rx, ry) - 0.004], rot: [0, 0, -k * 90],
    });
  }

  // small base rubble pieces attached to the hull
  const rockR = (seed, s) => (d) => s * (0.88 + 0.12 * Math.sin(seed * 1.7 + d[0] * 2.1 + d[1] * 1.3 + d[2] * 1.9));
  for (const [px, py, pz, sc, seed, col] of [
    [-0.52, 0.11, -0.30, 0.15, 1.1, C.teal_d],
    [0.50, 0.10, 0.28, 0.14, 2.3, C.raw_d],
    [0.20, 0.08, -0.46, 0.11, 3.7, C.teal],
  ]) {
    part.ico({
      r: 1, detail: hi ? 1 : 0, radius: rockR(seed, sc), color: col,
      scale: [1.15, 0.72, 1.0], at: [px, py, pz], rot: [0, seed * 40, 0],
    });
  }

  // two extra hull chip plates on crest edges
  for (const [px, py, rz] of [[0.34, 0.62, -18], [-0.36, 0.58, 22]]) {
    part.extrude({
      poly: jag(7, 0.115, px * 8), depth: 0.07, bevel: hi ? 0.018 : 0,
      at: [px, py, crestFront(px, py) + 0.010], rot: [0, px * 25, rz],
      color: ({ n }) => (Math.abs(n[2]) > 0.9 ? C.teal_l : C.raw_d),
    });
  }

  groundAll([part], true);
  return [part];
}

// =============================================================================================
// Asset definitions + build
// =============================================================================================
const DEFS = [
  {
    name: 'hero_mark_core_small', place: 'wearable', solid: false, parts: buildCoreSmall,
    meta: {
      aether_use: 'Small shared hero chest core: aged brass octagon bezel with three mounting tabs and a raised faceted storm-cyan gem.',
      tags: ['hero_gear', 'shared'], attach_bone: 'spine_03', attach_offset_m: [0, 0.06, -0.15],
      socket_role: 'core_small', wave: 1, lane: 'W1-E', emissive_slot: true,
    },
  },
  {
    name: 'hero_mark_core_large', place: 'wearable', solid: false, parts: buildCoreLarge,
    meta: {
      aether_use: 'Large shared hero chest core: chunky six-tooth brass gear bezel with six bolts, teal-gray backing ring, side vanes and a big faceted Petrel-orange gem.',
      tags: ['hero_gear', 'shared'], attach_bone: 'spine_03', attach_offset_m: [0, 0.06, -0.16],
      socket_role: 'core_large', wave: 1, lane: 'W1-E', emissive_slot: true,
    },
  },
  {
    name: 'hero_boot_greave_l', place: 'wearable', solid: false, parts: (lod) => buildGreave(lod, 'L'),
    meta: {
      aether_use: 'Left shin greave: chunky teal-gray shell wrapping the shin front and sides, aged brass knee cap, linen strap bands with buckles and an orange toe stripe.',
      tags: ['hero_gear', 'shared'], attach_bone: 'calf_l', attach_offset_m: [0, 0.14, 0.02],
      socket_role: 'greave_l', wave: 1, lane: 'W1-E',
    },
  },
  {
    name: 'hero_boot_greave_r', place: 'wearable', solid: false, parts: (lod) => {
      const [src] = buildGreave(lod, 'R');
      return [mirrorX(src, 'hero_boot_greave_r')];
    },
    meta: {
      aether_use: 'Right shin greave: mirrored teal-gray shell with brass knee cap, three thinner linen straps with buckles and an orange toe stripe.',
      tags: ['hero_gear', 'shared'], attach_bone: 'calf_r', attach_offset_m: [0, 0.14, 0.02],
      socket_role: 'greave_r', wave: 1, lane: 'W1-E',
    },
  },
  {
    name: 'boss_break_plate_a', place: 'floor', solid: false, parts: buildPlateA,
    meta: {
      aether_use: 'Neutral boss break plate chunk: a 0.7 m jagged curved teal-gray hull fragment with raw fracture faces, brass seam, snapped bolts and an orange chevron mark.',
      tags: ['boss_gear', 'break_plate'], wave: 1, lane: 'W1-E',
    },
  },
  {
    name: 'boss_break_plate_b', place: 'floor', solid: false, parts: buildPlateB,
    meta: {
      aether_use: 'Neutral boss break plate chunk: a 1.0 m layered armour slab with a bent teal ridge, brass rivet row, broken edge notches and an orange painted stripe.',
      tags: ['boss_gear', 'break_plate'], wave: 1, lane: 'W1-E',
    },
  },
  {
    name: 'boss_break_plate_c', place: 'floor', solid: false, parts: buildPlateC,
    meta: {
      aether_use: 'Neutral boss break plate chunk: a 1.4 m thick curved hull fragment with an inner rib strut, bolted brass seam, big fracture face, orange cog mark and base rubble.',
      tags: ['boss_gear', 'break_plate'], wave: 1, lane: 'W1-E',
    },
  },
];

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
    place: def.place,
    solid: def.solid,
    tris_lod0: s0.tris,
    tris_lod1: s1.tris,
    ...def.meta,
  };
  fs.writeFileSync(path.join(outDir, `${def.name}.json`), JSON.stringify(sidecar, null, 2) + '\n');
  console.log(`${def.name}: lod0=${s0.tris} lod1=${s1.tris} (${(s1.tris / s0.tris * 100).toFixed(1)}%) size=${s0.size.map((v) => v.toFixed(3)).join('x')} min_y=${s0.min[1].toFixed(3)}`);
}

const only = process.argv.slice(2);
for (const def of DEFS) {
  if (only.length && !only.includes(def.name)) continue;
  buildAsset(def);
}
