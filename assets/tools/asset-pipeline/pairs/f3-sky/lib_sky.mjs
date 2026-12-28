// lib_sky.mjs — self-contained helpers for pair f3-sky (sky / moon / celestial prop set).
// Adapts the f2-world-b pipeline (vcol contract, gltfpack flags, layer-1 mirrors, Godot scene + JSON)
// for free-floating sky objects: no colliders, no ground snap, pivot at visual centre (or documented
// plateau plane for the floating isle), cast_shadow off in the scene, and sky-specific primitives.
//
// Material contract (same as f2-world-b §3):
//   sky_vcol : white base factor, metallic 0, roughness 0.8, untextured. All colour from COLOR_0.
//   sky_glow : optional second primitive, white base factor, metallic 0, roughness 0.72,
//              emissiveFactor per asset (documented in metadata + decision.md).
// gltfpack is always run with the frozen flags `-noq -kn -km -si <R>` (never -c / -cc / -cz).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ColourMesh, writeGlb, readGlb, gltfpack, LOD, hex, mixc, scalec, addc, clampc, addBox, addBeam, addBlob,
  addSpike, addCrystal, addTube, addPoly, meshBounds, rng, hash3, DEG, eulerBasis, applyBasis,
  vadd, vsub, vmul, vcross, vdot, vnorm, vlen, vlerp, srgb8, s2l,
} from '../../gate/lib_gate.mjs';

export {
  ColourMesh, writeGlb, readGlb, gltfpack, LOD, hex, mixc, scalec, addc, clampc, addBox, addBeam, addBlob,
  addSpike, addCrystal, addTube, addPoly, meshBounds, rng, hash3, DEG, eulerBasis, applyBasis,
  vadd, vsub, vmul, vcross, vdot, vnorm, vlen, vlerp, srgb8, s2l,
};

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ASSETS = path.resolve(HERE, '..', '..', '..', '..');      // .../assets
export const WORKTREE = path.resolve(ASSETS, '..');                     // worktree root
export const L1_ROOT = path.join(ASSETS, 'models', 'pairs', 'f3-sky');
export const GODOT_ROOT = path.join(WORKTREE, 'aether', 'assets', 'models', 'pairs', 'f3-sky');
export const RENDERS = path.join(HERE, 'renders');
export const RES_ROOT = 'res://assets/models/pairs/f3-sky';

export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const pick = (arr, r) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];
export const vary = (c, rnd, amt = 0.12) => scalec(c, 1 - amt + rnd() * amt * 2);
export const rotYbasis = (deg) => eulerBasis([0, deg, 0]);
export const lerp = (a, b, t) => a + (b - a) * t;
/** 2D rotation (degrees, counter-clockwise). */
export const rot2 = (x, y, deg) => { const a = deg * DEG, c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; };
/** Direction from azimuth (deg, around Y, 0 = +Z) and elevation (deg). */
export const dirAzEl = (az, el) => {
  const a = az * DEG, e = el * DEG;
  return [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
};
/** Spherical interpolation of two unit directions. */
export function slerpDir(a, b, t) {
  const d = clamp(vdot(a, b), -1, 1); const th = Math.acos(d);
  if (th < 1e-5) return vnorm(vlerp(a, b, t));
  const s = Math.sin(th);
  return vnorm(vadd(vmul(a, Math.sin((1 - t) * th) / s), vmul(b, Math.sin(t * th) / s)));
}
/** Orthonormal tangent frame (u, v) on the unit sphere at `dir`; u points roughly +X/right, v roughly +Y/up. */
export function tangentBasis(dir) {
  const ref = Math.abs(dir[1]) > 0.94 ? [0, 0, 1] : [0, 1, 0];
  const u = vnorm(vcross(ref, dir));
  const v = vnorm(vcross(dir, u));
  return [u, v];
}
/** Great-circle angle between two unit directions. */
export const angleBetween = (a, b) => Math.acos(clamp(vdot(a, b), -1, 1));
/** Move `angle` radians along the great circle leaving `dir` in unit tangent direction `ac` (ac ⟂ dir). */
export const moveOnSphere = (dir, ac, angle) => vnorm(vadd(vmul(dir, Math.cos(angle)), vmul(ac, Math.sin(angle))));
/** Emit a quad whose winding is chosen so its geometric normal agrees with `out`. cols = single colour or [ca, cb, cc, cd]. */
export function quadOut(mesh, a, b, c, d, cols, out) {
  const n = vcross(vsub(b, a), vsub(c, a));
  const single = !Array.isArray(cols[0]);
  const [ca, cb, cc, cd] = single ? [cols, cols, cols, cols] : cols;
  if (vdot(n, out) < 0) { mesh.tri(a, d, c, [ca, cd, cc]); mesh.tri(a, c, b, [ca, cc, cb]); } else { mesh.tri(a, b, c, [ca, cb, cc]); mesh.tri(a, c, d, [ca, cc, cd]); }
}
/** 3-tone ramp: pal = [shade, mid, lit] (linear colours), t in 0..1. */
export function ramp3(pal, t) {
  const x = clamp01(t) * 2;
  return x < 1 ? mixc(pal[0], pal[1], x) : mixc(pal[1], pal[2], x - 1);
}
/** Hash-based per-value colour jitter (multiplicative). */
export const jitterCol = (c, k, amt = 0.06) => scalec(c, 1 - amt + 2 * amt * k);

// ── primitives ──────────────────────────────────────────────────────────────────────────────────

/** Sculpted faceted sphere. radiusFn(dir, u, v) → radius; colorFn(centroid, normal, centroidDir, tri) → colour. */
export function addFacetedSphere(mesh, { center = [0, 0, 0], seg = 48, rings = 24, radiusFn, colorFn }) {
  if (LOD.simple) { seg = Math.max(12, Math.round(seg * 0.48)); rings = Math.max(6, Math.round(rings * 0.5)); }
  const P = [];
  for (let j = 0; j <= rings; j += 1) {
    const th = (j / rings) * Math.PI; const st = Math.sin(th), ct = Math.cos(th);
    const row = [];
    for (let i = 0; i < seg; i += 1) {
      const ph = (i / seg) * Math.PI * 2;
      const d = [st * Math.cos(ph), ct, st * Math.sin(ph)];
      const r = radiusFn(d);
      row.push([center[0] + d[0] * r, center[1] + d[1] * r, center[2] + d[2] * r]);
    }
    P.push(row);
  }
  const emit = (a, b, c) => {
    const cr = vcross(vsub(b, a), vsub(c, a));
    if (vlen(cr) < 1e-10) return;
    let n = vnorm(cr);
    const cen = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
    const out = vnorm(vsub(cen, center));
    if (vdot(n, out) < 0) { const t = b; b = c; c = t; n = vmul(n, -1); }
    const dirC = vnorm(vsub(cen, center));
    mesh.tri(a, b, c, colorFn(cen, n, dirC));
  };
  for (let j = 0; j < rings; j += 1) for (let i = 0; i < seg; i += 1) {
    const i2 = (i + 1) % seg;
    const a = P[j][i], b = P[j][i2], c = P[j + 1][i2], d = P[j + 1][i];
    if (j > 0) emit(a, b, c);
    if (j < rings - 1) emit(a, c, d);
  }
}

/**
 * Strip / ribbon along a 3D polyline. `normal` orients the width axis (`side = cross(tangent, normal)`).
 * thickness <= 0 → flat double-sided strip (4 tris / segment).
 * thickness > 0  → faceted diamond cross-section (L, F, R, B; 8 tris / segment).
 * colorFn(i, key) with key 'front' | 'back' (or 'L' | 'R' for flat strips) → linear colour.
 */
export function addRibbon(mesh, { pts, widths, normal = [0, 0, 1], colorFn, thickness = 0, wFn = null, doubleSided = true }) {
  const n = pts.length; if (n < 2) return;
  const wAt = (i) => (wFn ? wFn(i) : (Array.isArray(widths) ? widths[i] : widths));
  const tang = pts.map((p, i) => vnorm(vsub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)])));
  const side = tang.map((t) => {
    let s = vcross(t, normal);
    if (vlen(s) < 1e-4) s = vcross(t, [1, 0, 0]);
    if (vlen(s) < 1e-4) s = vcross(t, [0, 1, 0]);
    return vnorm(s);
  });
  const emitOut = (a, b, c, d, col, out) => {
    const nn = vcross(vsub(b, a), vsub(c, a));
    if (vdot(nn, out) < 0) mesh.quad(a, d, c, b, col); else mesh.quad(a, b, c, d, col);
  };
  if (thickness <= 0) {
    for (let i = 0; i + 1 < n; i += 1) {
      const w0 = wAt(i) * 0.5, w1 = wAt(i + 1) * 0.5;
      const A = vadd(pts[i], vmul(side[i], -w0)), B = vadd(pts[i], vmul(side[i], w0));
      const C = vadd(pts[i + 1], vmul(side[i + 1], w1)), D = vadd(pts[i + 1], vmul(side[i + 1], -w1));
      const cF = colorFn(i, 'front'), cB = colorFn(i, 'back');
      mesh.quad(A, B, C, D, cF);
      if (doubleSided) mesh.quad(B, A, D, C, cB);
    }
    return;
  }
  const nn = vnorm(normal);
  const F = [], B = [], L = [], R = [];
  for (let i = 0; i < n; i += 1) {
    const w = wAt(i) * 0.5, h = (typeof thickness === 'function' ? thickness(i) : thickness) * 0.5;
    F.push(vadd(pts[i], vmul(nn, h))); B.push(vadd(pts[i], vmul(nn, -h)));
    L.push(vadd(pts[i], vmul(side[i], -w))); R.push(vadd(pts[i], vmul(side[i], w)));
  }
  for (let i = 0; i + 1 < n; i += 1) {
    const cF = colorFn(i, 'front'), cB = colorFn(i, 'back');
    const s = side[i], nrm = nn;
    emitOut(F[i], R[i], R[i + 1], F[i + 1], cF, vnorm(vadd(nrm, s)));
    emitOut(L[i], F[i], F[i + 1], L[i + 1], cF, vnorm(vsub(s, nrm)));
    emitOut(B[i], L[i], L[i + 1], B[i + 1], cB, vnorm(vsub(vmul(nrm, -1), s)));
    emitOut(R[i], B[i], B[i + 1], R[i + 1], cB, vnorm(vadd(vmul(nrm, -1), s)));
  }
}

/** Faceted planar star / glint (shallow bipyramid). `normal` = face normal, `rot` = in-plane rotation deg. */
export function addStar(mesh, { center = [0, 0, 0], normal = [0, 0, 1], rx = 1, ry = 1, long = 1, short = 0.36, points = 4, rot = 0, thick = 0.12, colorHot, colorMid, colorTip, colorBack = null, skipLong = -1 }) {
  const n = vnorm(normal);
  const ref = Math.abs(n[1]) > 0.92 ? [1, 0, 0] : [0, 1, 0];
  const u0 = vnorm(vcross(ref, n)); const v0 = vcross(n, u0);
  const [cu, su] = rot2(1, 0, rot);
  const U = vadd(vmul(u0, cu), vmul(v0, su)); const V = vadd(vmul(v0, cu), vmul(u0, -su));
  const rim = [];
  const m = points * 2;
  for (let k = 0; k < m; k += 1) {
    const a = (k / m) * Math.PI * 2;
    let rad;
    if (k % 2 === 0) {
      const idx = k / 2;
      rad = (idx === 0 || idx === points / 2 ? long : (points === 4 && idx % 2 === 1 && idx !== 0 ? short : long * 0.72));
      if (skipLong === idx) rad = short * 0.6;
    } else rad = short * 0.34;
    const lx = Math.cos(a) * rad * rx, ly = Math.sin(a) * rad * ry;
    rim.push(vadd(center, vadd(vmul(U, lx), vmul(V, ly))));
  }
  const apexF = vadd(center, vmul(n, thick)); const apexB = vadd(center, vmul(n, -thick * 0.7));
  for (let k = 0; k < m; k += 1) {
    const a = rim[k], b = rim[(k + 1) % m];
    const tip = k % 2 === 0 ? colorTip : colorMid;
    const tc = k % 2 === 0 ? tip : mixc(colorMid, colorHot, 0.4);
    // front fan: hot at apex, tip colour at the long points
    mesh.tri(apexF, a, b, [colorHot, tc, (k + 1) % 2 === 0 ? colorTip : colorMid]);
    const cb = colorBack ?? scalec(colorMid, 0.55);
    mesh.tri(apexB, b, a, [scalec(colorHot, 0.7), scalec(tc, 0.6), scalec(cb, 0.7)]);
  }
}

/**
 * Faceted rock shard (irregular bipyramid). Axis `dir`, ring at `flat` fraction from bottom apex.
 * colours = [shade, mid, lit] (or 4 with fracture). Per-face variation from seed.
 */
export function addShard(mesh, { at, dir = [0, 1, 0], len = 1, r = 0.4, sides = 5, colors, seed = 1, flat = 0.42, phase = 0, colorFn = null, tips = 0.12 }) {
  const s = LOD.simple ? Math.min(4, sides) : sides;
  const w = vnorm(dir);
  const ref = Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = vnorm(vcross(ref, w)); const v = vcross(w, u);
  const ring = [];
  for (let i = 0; i < s; i += 1) {
    const a = phase + (i / s) * Math.PI * 2;
    const rr = r * (0.72 + 0.56 * hash3(seed * 7.1, i * 3.3, 1.7));
    const off = (hash3(seed, i, 2) - 0.5) * r * 0.5;
    ring.push(vadd(vadd(at, vmul(w, len * (flat + (hash3(seed, i, 3) - 0.5) * 0.22))), vadd(vmul(u, Math.cos(a) * rr), vmul(v, Math.sin(a) * rr * (0.8 + 0.3 * hash3(i, seed, 4))))));
    void off;
  }
  const top = vadd(at, vadd(vmul(w, len * (1 - tips)), vmul(u, (hash3(seed, 9, 1) - 0.5) * r * 0.5)));
  const bot = vadd(at, vadd(vmul(w, -len * tips * 0.6), vmul(u, (hash3(seed, 8, 2) - 0.5) * r * 0.4)));
  const colOf = (i, topSide) => {
    if (colorFn) return colorFn(i, topSide);
    const k = hash3(seed, i * 2.1, topSide ? 1 : 2);
    const c = topSide ? (k < 0.35 ? colors[2] : k < 0.8 ? colors[1] : colors[0]) : (k < 0.25 ? colors[1] : colors[0]);
    return c;
  };
  for (let i = 0; i < s; i += 1) {
    const j = (i + 1) % s;
    // top fan (brighter)
    mesh.tri(ring[i], ring[j], top, [colOf(i, true), colOf(j, true), colorFn ? colorFn('tip', true) : mixc(colors[2], colors[1], 0.25)]);
    // bottom fan (shaded)
    mesh.tri(ring[j], ring[i], bot, [colOf(j, false), colOf(i, false), colorFn ? colorFn('tip', false) : colors[0]]);
  }
}

/** Chunky faceted rock blob (ellipsoid + jitter) with 3-tone normal grading. */
export function addRock(mesh, { center = [0, 0, 0], radii = [1, 0.8, 0.9], rot = [0, 0, 0], colors, seed = 1, seg = 6, rings = 4, jit = 0.24, floor = null, colorFn = null, sun = [0.45, 0.6, 0.66] }) {
  const sd = seed * 1.37;
  addBlob(mesh, {
    center, radii, seg: LOD.simple ? Math.max(4, Math.round(seg * 0.6)) : seg, rings: LOD.simple ? Math.max(2, Math.round(rings * 0.6)) : rings,
    rot, floor,
    jitter: (x, y, z) => 1 + jit * (Math.sin(x * 3.1 + sd) * 0.42 + Math.cos(z * 2.7 + sd * 1.7) * 0.32 + Math.sin(y * 4.3 + sd * 0.6) * 0.26),
    colorFn: colorFn ?? ((c, n) => {
      const lit = clamp01(vdot(n, vnorm(sun)) * 0.6 + 0.45);
      const base = ramp3(colors, clamp01(lit * 0.7 + n[1] * 0.25 + 0.05));
      return jitterCol(base, hash3(c[0] * 3.1 + sd, c[1] * 2.7, c[2] * 3.3), 0.07);
    }),
  });
}

/** Faceted crystal with explicit base ring + shoulder + tip, 2-tone alternating facets (re-export style). */
export function addGem(mesh, { at, dir, len, r, sides = 6, palette, phase = 0, shoulder = 0.55, rShoulder = 0.86, twist = 0.25 }) {
  const s = LOD.simple ? Math.min(4, sides) : sides;
  const w = vnorm(dir);
  const ref = Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = vnorm(vcross(ref, w)); const v = vcross(w, u);
  const [cDark, cMid, cLight, cTip] = palette;
  const ring = (t, rad, ph) => Array.from({ length: s }, (_, i) => {
    const a = ph + (i / s) * Math.PI * 2;
    return vadd(vadd(at, vmul(w, len * t)), vadd(vmul(u, Math.cos(a) * rad), vmul(v, Math.sin(a) * rad)));
  });
  const r0 = ring(0, r, phase), r1 = ring(shoulder, r * rShoulder, phase + twist), tip = vadd(at, vmul(w, len));
  for (let i = 0; i < s; i += 1) {
    const j = (i + 1) % s;
    const even = i % 2 === 0;
    mesh.quad(r0[i], r0[j], r1[j], r1[i], even ? cMid : cDark);
    mesh.tri(r1[i], r1[j], tip, even ? cLight : cTip ?? cLight);
  }
  for (let i = 1; i + 1 < s; i += 1) mesh.tri(r0[0], r0[i + 1], r0[i], cDark);
}

/** Straight tapered prism (frustum) from `a` to `b` with radii r0 → r1 (polygonal, flat-shaded). */
export function addTaper(mesh, { a, b, r0, r1, sides = 6, color, colorFn = null, capStart = true, capEnd = true, phase = 0 }) {
  if (LOD.simple) sides = Math.max(4, Math.round(sides / 2));
  const d = vsub(b, a); const len = vlen(d); if (len < 1e-6) return;
  const w = vmul(d, 1 / len);
  const ref = Math.abs(w[1]) > 0.92 ? [1, 0, 0] : [0, 1, 0];
  const u = vnorm(vcross(ref, w)); const v = vcross(w, u);
  const ring = (at, r) => Array.from({ length: sides }, (_, i) => { const t = phase + (i / sides) * Math.PI * 2; return vadd(at, vadd(vmul(u, Math.cos(t) * r), vmul(v, Math.sin(t) * r))); });
  const A = ring(a, r0), B = ring(b, r1);
  for (let i = 0; i < sides; i += 1) {
    const j = (i + 1) % sides;
    const col = colorFn ? colorFn(i / sides) : color;
    mesh.quad(A[i], A[j], B[j], B[i], col);
  }
  if (capStart) for (let i = 1; i + 1 < sides; i += 1) mesh.tri(A[0], A[i + 1], A[i], colorFn ? colorFn(0) : color);
  if (capEnd) for (let i = 1; i + 1 < sides; i += 1) mesh.tri(B[0], B[i], B[i + 1], colorFn ? colorFn(1) : color);
}

/** Surface of revolution around Y. profile = [[r, y], ...] bottom → top. Outward facing. */
export function addLathe(mesh, { x = 0, y = 0, z = 0, profile, sides = 10, phase = 0, colFn = null, capTop = true, capBottom = true, rFn = null }) {
  if (LOD.simple) sides = Math.max(5, Math.round(sides / 2));
  const rows = [];
  for (let p = 0; p < profile.length; p += 1) {
    const [r0, py] = profile[p];
    const ring = [];
    const off = (rFn ? rFn(p) : 0) + phase;
    for (let i = 0; i < sides; i += 1) {
      const a = off + (i / sides) * Math.PI * 2;
      ring.push([x + Math.cos(a) * r0, y + py, z + Math.sin(a) * r0]);
    }
    rows.push(ring);
  }
  for (let p = 0; p + 1 < rows.length; p += 1) for (let i = 0; i < sides; i += 1) {
    const j = (i + 1) % sides;
    const t = p / Math.max(1, profile.length - 1);
    const col = colFn ? colFn(t, i / sides, p) : [0.5, 0.5, 0.5];
    mesh.quad(rows[p][i], rows[p + 1][i], rows[p + 1][j], rows[p][j], col);
  }
  const capFn = (ring, up, col) => {
    let cx = 0, cy = 0, cz = 0;
    for (const q of ring) { cx += q[0]; cy += q[1]; cz += q[2]; }
    cx /= ring.length; cy /= ring.length; cz /= ring.length;
    for (let i = 0; i < sides; i += 1) { const j = (i + 1) % sides; if (up) mesh.tri([cx, cy, cz], ring[j], ring[i], col); else mesh.tri([cx, cy, cz], ring[i], ring[j], col); }
  };
  if (capTop) capFn(rows[rows.length - 1], true, colFn ? colFn(1, 0, profile.length - 1) : [0.5, 0.5, 0.5]);
  if (capBottom) capFn(rows[0], false, colFn ? colFn(0, 0, 0) : [0.5, 0.5, 0.5]);
}

/** Closed tube ring (torus-like) around Y. */
export function addRing(mesh, { x = 0, y = 0, z = 0, R, r, sides = 10, tube = 5, color, colorFn = null }) {
  const n = LOD.simple ? Math.max(6, Math.round(sides * 0.6)) : sides;
  const pts = [];
  for (let i = 0; i <= n; i += 1) { const a = (i / n) * Math.PI * 2; pts.push([x + Math.cos(a) * R, y, z + Math.sin(a) * R]); }
  addTube(mesh, { points: pts, radii: r, sides: tube, color, colorFn, cap: false });
}

// ── multi-material vcol GLB writer ──────────────────────────────────────────────────────────────
export function writeGlbEx(file, parts, { generator = 'aether f3-sky' } = {}) {
  const chunks = []; let offset = 0;
  const mats = []; const matIndex = new Map();
  const matIdx = (spec) => {
    const { name, roughness = 0.8, metallic = 0, emissive = null } = spec;
    if (matIndex.has(name)) return matIndex.get(name);
    const m = { name, pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: metallic, roughnessFactor: roughness } };
    if (emissive) m.emissiveFactor = emissive;
    mats.push(m); matIndex.set(name, mats.length - 1); return mats.length - 1;
  };
  const json = { asset: { version: '2.0', generator }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: mats, accessors: [], bufferViews: [], buffers: [{ byteLength: 0 }] };
  const accessor = (data, type, componentType, target, extra = {}) => {
    const buf = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
    json.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: buf.length, target });
    chunks.push(buf);
    const pad = (4 - (offset + buf.length) % 4) % 4;
    if (pad) { chunks.push(Buffer.alloc(pad)); offset += pad; }
    offset += buf.length;
    const comps = { SCALAR: 1, VEC3: 3, VEC4: 4 }[type];
    json.accessors.push({ bufferView: json.bufferViews.length - 1, componentType, count: data.length / comps, type, ...extra });
    return json.accessors.length - 1;
  };
  let tris = 0;
  for (const [pi, part] of parts.entries()) {
    const mi = matIdx(part.mat);
    const seen = new Map(); const pos = [], nrm = [], tan = [], col = [], indices = [];
    const partName = part.name ?? `part_${pi}`;
    for (const t of part.mesh.tris) {
      tris += 1;
      for (let k = 0; k < 3; k += 1) {
        const p = t.v[k]; const n = t.n[k]; const c = clampc(t.c[k]);
        const key = `${p.map((x) => Math.round(x * 1e5)).join(',')}|${n.map((x) => Math.round(x * 1e3)).join(',')}|${c.map((x) => Math.round(x * 1e3)).join(',')}`;
        if (!seen.has(key)) {
          seen.set(key, pos.length / 3);
          const tg = vnorm(vcross(Math.abs(n[1]) < 0.99 ? [0, 1, 0] : [1, 0, 0], n));
          pos.push(...p); nrm.push(...n); tan.push(...tg, 1); col.push(...c, 1);
        }
        indices.push(seen.get(key));
      }
    }
    const clean = [];
    for (let i = 0; i < indices.length; i += 3) {
      const [a, b, c] = [indices[i], indices[i + 1], indices[i + 2]];
      if (a !== b && b !== c && a !== c) clean.push(a, b, c);
    }
    if (!clean.length) continue;
    const positions = new Float32Array(pos);
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    positions.forEach((x, i) => { min[i % 3] = Math.min(min[i % 3], x); max[i % 3] = Math.max(max[i % 3], x); });
    const attributes = {
      POSITION: accessor(positions, 'VEC3', 5126, 34962, { min, max }),
      NORMAL: accessor(new Float32Array(nrm), 'VEC3', 5126, 34962),
      TANGENT: accessor(new Float32Array(tan), 'VEC4', 5126, 34962),
      COLOR_0: accessor(new Float32Array(col), 'VEC4', 5126, 34962),
    };
    json.meshes.push({ name: `${partName}_mesh`, primitives: [{ attributes, indices: accessor(new Uint32Array(clean), 'SCALAR', 5125, 34963), material: mi }] });
    json.nodes.push({ name: partName, mesh: json.meshes.length - 1 });
    json.scenes[0].nodes.push(json.nodes.length - 1);
  }
  writeGlb(file, json, Buffer.concat(chunks));
  return { triangles: tris };
}

export function countTris(file) {
  const { json } = readGlb(file);
  return (json.meshes || []).reduce((s, m) => s + m.primitives.reduce((q, p) => q + json.accessors[p.indices].count / 3, 0), 0);
}
export function glbBounds(file) {
  const { json } = readGlb(file);
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const m of json.meshes || []) for (const p of m.primitives) {
    const a = json.accessors[p.attributes.POSITION];
    for (let k = 0; k < 3; k += 1) { mn[k] = Math.min(mn[k], a.min[k]); mx[k] = Math.max(mx[k], a.max[k]); }
  }
  return { min: mn, max: mx };
}

export const MAT_VCOL = { name: 'sky_vcol', roughness: 0.8, metallic: 0, emissive: null };
export const MAT_GLOW = { name: 'sky_glow', roughness: 0.72, metallic: 0, emissive: [1.0, 1.0, 1.0] };

/** Godot 4 scene: LOD0 + LOD1 (visibility_range_begin), shadows off (sky meshes), no colliders. */
export function tscnSky({ rootName, id, lodDist = 120 }) {
  return `[gd_scene load_steps=3 format=3]

[ext_resource type="PackedScene" path="${RES_ROOT}/${id}/${id}_lod0.glb" id="1_lod0"]
[ext_resource type="PackedScene" path="${RES_ROOT}/${id}/${id}_lod1.glb" id="2_lod1"]

[node name="${rootName}" type="Node3D"]

[node name="LOD0" parent="." instance=ExtResource("1_lod0")]
cast_shadow = 0

[node name="LOD1" parent="." instance=ExtResource("2_lod1")]
cast_shadow = 0
visibility_range_begin = ${(+lodDist).toFixed(1)}
`;
}

/**
 * Build → write LOD0/LOD1 GLBs, layer-1 copies, Godot scene, metadata JSON. No colliders, no ground snap.
 * build(lod:boolean) → { vcol: ColourMesh, glow?: ColourMesh }
 */
export async function emitSkyAsset({ id, rootName, name, kind = 'sky_prop', skyRole, build, meta = {}, budget = 8000, lod1Budget = Infinity, lodDist = 140, generator = 'aether f3-sky', glowEmissive = null }) {
  const l1 = path.join(L1_ROOT, id); const godot = path.join(GODOT_ROOT, id);
  fs.mkdirSync(l1, { recursive: true }); fs.mkdirSync(godot, { recursive: true });
  const matGlow = glowEmissive ? { ...MAT_GLOW, emissive: glowEmissive } : MAT_GLOW;
  const a = build(false);
  const parts0 = [{ name: rootName, mesh: a.vcol, mat: MAT_VCOL }];
  if (a.glow && a.glow.tris.length) parts0.push({ name: `${rootName}_glow`, mesh: a.glow, mat: matGlow });
  const lod0 = path.join(godot, `${id}_lod0.glb`);
  writeGlbEx(lod0, parts0, { generator });
  fs.copyFileSync(lod0, path.join(l1, `${id}_lod0.glb`));
  const tris0 = a.vcol.tris.length + (a.glow ? a.glow.tris.length : 0);
  // LOD1: authored via LOD.simple primitives, then packed by gltfpack -si 1.0 (frozen flags)
  LOD.simple = true; const b = build(true); LOD.simple = false;
  const parts1 = [{ name: rootName, mesh: b.vcol, mat: MAT_VCOL }];
  if (b.glow && b.glow.tris.length) parts1.push({ name: `${rootName}_glow`, mesh: b.glow, mat: matGlow });
  const raw1 = path.join(l1, `${id}_lod1_raw.glb`);
  writeGlbEx(raw1, parts1, { generator: `${generator} LOD1` });
  const lod1 = path.join(godot, `${id}_lod1.glb`);
  gltfpack(raw1, lod1, 1.0);
  fs.copyFileSync(lod1, path.join(l1, `${id}_lod1.glb`));
  const tris1 = countTris(lod1);
  const bounds = glbBounds(lod0);
  const size = [bounds.max[0] - bounds.min[0], bounds.max[1] - bounds.min[1], bounds.max[2] - bounds.min[2]];
  if (tris0 > budget) throw new Error(`${id}: LOD0 triangles ${tris0} exceed budget ${budget}`);
  if (tris1 > lod1Budget) throw new Error(`${id}: LOD1 triangles ${tris1} exceed LOD1 budget ${lod1Budget}`);
  if (tris1 >= tris0) throw new Error(`${id}: LOD1 (${tris1}) not lighter than LOD0 (${tris0})`);
  const sceneText = tscnSky({ rootName, id, lodDist });
  fs.writeFileSync(path.join(godot, `${id}.tscn`), sceneText);
  fs.copyFileSync(path.join(godot, `${id}.tscn`), path.join(l1, `${id}.tscn`));
  const r3 = (v) => +v.toFixed(3);
  const full = {
    asset_id: id, name, kind, sky_role: skyRole,
    units: 'metres, +Y up, +Z = front (viewer-facing side)',
    pivot: 'visual centre (0, 0, 0)',
    scene: `${RES_ROOT}/${id}/${id}.tscn`,
    glb_lod0: `${RES_ROOT}/${id}/${id}_lod0.glb`,
    glb_lod1: `${RES_ROOT}/${id}/${id}_lod1.glb`,
    lod1_begin_distance_m: lodDist,
    lod0_triangles: tris0,
    lod1_triangles: tris1,
    triangle_budget_lod0: budget,
    triangle_budget_lod1: lod1Budget,
    bounds_min: bounds.min.map(r3),
    bounds_max: bounds.max.map(r3),
    size: size.map((v) => +v.toFixed(2)),
    footprint: { width: +size[0].toFixed(2), depth: +size[2].toFixed(2), height: +size[1].toFixed(2) },
    materials: glowEmissive && a.glow && a.glow.tris.length ? [MAT_VCOL.name, matGlow.name] : [MAT_VCOL.name],
    ...(glowEmissive && a.glow && a.glow.tris.length ? { glow_emissive_factor: glowEmissive, glow_material: matGlow.name, glow_triangles_lod0: a.glow.tris.length } : {}),
    colliders: [],
    ...meta,
  };
  // meta.pivot overrides the default (e.g. floating isle)
  if (meta.pivot) full.pivot = meta.pivot;
  const txt = JSON.stringify(full, null, 2) + '\n';
  fs.writeFileSync(path.join(godot, `${id}.json`), txt);
  fs.writeFileSync(path.join(l1, `${id}.json`), txt);
  return { id, tris0, tris1, bounds, size };
}

export function reportRow(r) {
  const b = r.bounds;
  console.log(`${r.id.padEnd(24)} LOD0 ${String(r.tris0).padStart(5)}  LOD1 ${String(r.tris1).padStart(5)}  size ${r.size.map((v) => v.toFixed(1)).join(' x ')} m  centre ${[(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2].map((v) => v.toFixed(2)).join(', ')}`);
}
