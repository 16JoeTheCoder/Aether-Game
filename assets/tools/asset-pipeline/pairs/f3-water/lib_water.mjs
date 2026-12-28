// lib_water.mjs — shared helpers for Pair F3 (Water / Sea prop set).
// Self-contained adaptation of pairs/f2-world-b/lib_world.mjs + gate/lib_gate.mjs primitives.
// Every asset is a vertex-colour GLB (vcol profile): one matte material `world_vcol` (roughness 0.8,
// metallic 0, white base factor, no textures) plus an optional documented second native-emissive
// material `world_glow` (roughness 0.72, per-asset emissiveFactor) for glow accents only.
//
// WATERLINE CONVENTION (all assets): y = 0 is the WATER SURFACE. Geometry extends BELOW y = 0
// (submerged depth, dark soaked + algae colours) and rises ABOVE it. Nothing is snapped to y = 0.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ColourMesh, writeGlb, readGlb, gltfpack, LOD, hex, mixc, scalec, clampc, addBox, addBeam, addBlob,
  addSpike, addCrystal, addTube, addPoly, meshBounds, rng, hash3, DEG, eulerBasis, applyBasis, mulBasis, transpose,
  vadd, vsub, vmul, vcross, vdot, vnorm, vlen, vlerp, srgb8, s2l, addMesh, addc,
} from '../../gate/lib_gate.mjs';

export {
  ColourMesh, gltfpack, LOD, hex, mixc, scalec, clampc, addBox, addBeam, addBlob, addSpike, addCrystal, addTube, addPoly,
  meshBounds, rng, hash3, DEG, eulerBasis, applyBasis, mulBasis, transpose, vadd, vsub, vmul, vcross, vdot, vnorm, vlen,
  vlerp, srgb8, s2l, addMesh, addc, writeGlb, readGlb,
};

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ASSETS = path.resolve(HERE, '..', '..', '..', '..');      // .../assets
export const WORKTREE = path.resolve(ASSETS, '..');                     // worktree root
export const L1_ROOT = path.join(ASSETS, 'models', 'pairs', 'f3-water');
export const GODOT_ROOT = path.join(WORKTREE, 'aether', 'assets', 'models', 'pairs', 'f3-water');
export const RES_ROOT = 'res://assets/models/pairs/f3-water';

export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const pick = (arr, r) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];
export const vary = (c, rnd, amt = 0.12) => scalec(c, 1 - amt + rnd() * amt * 2);
export const rotYbasis = (deg) => eulerBasis([0, deg, 0]);

/** Convert a palette object of sRGB hex strings / hex arrays into linear colours. */
export function linearPalette(obj) {
  const conv = (v) => (typeof v === 'string' ? hex(v) : (Array.isArray(v) && typeof v[0] === 'string' ? v.map((h) => hex(h)) : v));
  return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, conv(v)]));
}

/** Rotation matrix about an arbitrary axis (Rodrigues), degrees. */
export function axisAngle(axis, deg) {
  const [x, y, z] = vnorm(axis); const a = deg * DEG; const c = Math.cos(a), s = Math.sin(a), t = 1 - c;
  return [
    [t * x * x + c, t * x * y - s * z, t * x * z + s * y],
    [t * x * y + s * z, t * y * y + c, t * y * z - s * x],
    [t * x * z - s * y, t * y * z + s * x, t * z * z + c],
  ];
}
export const det3 = (M) => M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) - M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) + M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]);

/** Append every triangle of `src` to `dst` after applying a basis + translation (normals recomputed; mirror-safe). */
export function xformInto(dst, src, basis = null, offset = [0, 0, 0], colorFn = null) {
  const B = basis ?? [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const flip = det3(B) < 0;
  for (const t of src.tris) {
    let v = t.v.map((p) => vadd(applyBasis(B, p), offset));
    let c = t.c;
    if (flip) { v = [v[0], v[2], v[1]]; c = [c[0], c[2], c[1]]; }
    const cr = vcross(vsub(v[1], v[0]), vsub(v[2], v[0]));
    if (vlen(cr) < 1e-12) continue;
    const n = vnorm(cr);
    if (colorFn) c = c.map((cc, k) => colorFn(cc, v[k], k));
    dst.tris.push({ v, n: [n, n, n], c });
  }
}

// ── extra primitives ────────────────────────────────────────────────────────────────────────────
/** Surface of revolution around Y. profile = [[r, y], ...] bottom → top. Outward facing. */
export function addLathe(mesh, { x = 0, y = 0, z = 0, profile, sides = 10, phase = 0, colFn = null, capTop = true, capBottom = true, ground = null }) {
  if (LOD.simple) sides = Math.max(5, Math.round(sides / 2));
  const rows = [];
  for (let p = 0; p < profile.length; p += 1) {
    const [r0, py] = profile[p];
    const ring = [];
    for (let i = 0; i < sides; i += 1) {
      const a = phase + (i / sides) * Math.PI * 2;
      ring.push([x + Math.cos(a) * r0, y + py, z + Math.sin(a) * r0]);
    }
    rows.push(ring);
  }
  const colFor = (p, i) => {
    if (!colFn) return [0.5, 0.5, 0.5];
    const t = p / Math.max(1, profile.length - 1);
    return colFn(t, i / sides, p);
  };
  for (let p = 0; p + 1 < rows.length; p += 1) {
    for (let i = 0; i < sides; i += 1) {
      const j = (i + 1) % sides;
      const a = rows[p][i], b = rows[p + 1][i], c = rows[p + 1][j], d = rows[p][j];
      mesh.quad(a, b, c, d, colFor(p, i));
    }
  }
  const capFn = (ring, up, col) => {
    let cx = 0, cy = 0, cz = 0;
    for (const p of ring) { cx += p[0]; cy += p[1]; cz += p[2]; }
    cx /= ring.length; cy /= ring.length; cz /= ring.length;
    for (let i = 0; i < sides; i += 1) {
      const j = (i + 1) % sides;
      if (up) mesh.tri([cx, cy, cz], ring[j], ring[i], col);
      else mesh.tri([cx, cy, cz], ring[i], ring[j], col);
    }
  };
  if (capTop) capFn(rows[rows.length - 1], true, colFn ? colFn(1, 0, profile.length - 1) : [0.5, 0.5, 0.5]);
  if (capBottom) capFn(rows[0], false, colFn ? colFn(0, 0, 0) : [0.5, 0.5, 0.5]);
}

/** Closed tube ring (torus-like) around Y (lying flat). */
export function addRing(mesh, { x = 0, y = 0, z = 0, R, r, sides = 10, tube = 5, color, colorFn = null }) {
  const n = LOD.simple ? Math.max(6, Math.round(sides * 0.6)) : sides;
  const pts = [];
  for (let i = 0; i <= n; i += 1) { const a = (i / n) * Math.PI * 2; pts.push([x + Math.cos(a) * R, y, z + Math.sin(a) * R]); }
  addTube(mesh, { points: pts, radii: r, sides: tube, color, colorFn, cap: false });
}

/** Closed tube loop through arbitrary 3D points. */
export function addLoop(mesh, { points, r, sides = 5, color, colorFn = null }) {
  const pts = [...points, points[0]];
  addTube(mesh, { points: pts, radii: r, sides, color, colorFn, cap: false });
}

/** Straight tapered prism (frustum) from `a` to `b` with radii r0 → r1. */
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

/** Tapered faceted pole / post / mast with 2 segments, per-facet tone variation and optional girth jitter. */
export function addPost(mesh, rnd, { a, b, r0, r1, sides = 7, colors, phase = 0, jitter = 0.05, capStart = true, capEnd = true, capColor = null, colorFn = null }) {
  if (LOD.simple) sides = Math.max(4, Math.round(sides * 0.6));
  const d = vsub(b, a); const len = vlen(d); if (len < 1e-6) return;
  const w = vmul(d, 1 / len);
  const ref = Math.abs(w[1]) > 0.92 ? [1, 0, 0] : [0, 1, 0];
  const u = vnorm(vcross(ref, w)); const v = vcross(w, u);
  const ring = (at, r) => Array.from({ length: sides }, (_, i) => {
    const t = phase + (i / sides) * Math.PI * 2;
    const rr = r * (1 + (jitter ? (rnd() - 0.5) * 2 * jitter : 0));
    return vadd(at, vadd(vmul(u, Math.cos(t) * rr), vmul(v, Math.sin(t) * rr)));
  });
  const mid = vlerp(a, b, 0.5); const rm = (r0 + r1) * 0.5 * (1 + (jitter ? (rnd() - 0.5) * 0.6 * jitter : 0));
  const A = ring(a, r0), M = ring(mid, rm), B = ring(b, r1);
  const col = (i, seg) => (colorFn ? colorFn(i, seg) : vary(colors[(i + seg) % colors.length], rnd, 0.09));
  for (let i = 0; i < sides; i += 1) {
    const j = (i + 1) % sides;
    mesh.quad(A[i], A[j], M[j], M[i], col(i, 0));
    mesh.quad(M[i], M[j], B[j], B[i], col(i, 1));
  }
  const cA = capColor ?? colors[0];
  if (capStart) for (let i = 1; i + 1 < sides; i += 1) mesh.tri(A[0], A[i + 1], A[i], cA);
  if (capEnd) for (let i = 1; i + 1 < sides; i += 1) mesh.tri(B[0], B[i], B[i + 1], capColor ?? mixc(colors[0], colors[1] ?? colors[0], 0.5));
}

/** Ellipsoid rock with deterministic jitter; centre sits at y + ry*0.8 (no ground clamp — rocks may sink). */
export function addRock(mesh, rnd, { x, z, y = 0, rx = 1, ry = 0.7, rz = 1, color, seg = 7, rings = 4, rot = null, jit = 0.22, colorFn = null, lift = 0.8 }) {
  const ph = rnd() * 6.28;
  const j = (sx, sy, sz) => 1 + jit * (Math.sin(sx * 3.1 + ph) * 0.5 + Math.cos(sz * 2.7 + ph * 1.7) * 0.3 + Math.sin(sy * 3.7 + ph * 0.6) * 0.2);
  const r = rot ?? [(rnd() - 0.5) * 14, rnd() * 360, (rnd() - 0.5) * 14];
  addBlob(mesh, {
    center: [x, y + ry * lift, z], radii: [rx, ry, rz], seg, rings, color, rot: r, jitter: j,
    colorFn: colorFn ?? ((c, n) => scalec(color, 0.82 + 0.3 * clamp01(n[1] * 0.5 + 0.5) * (0.9 + 0.2 * hash3(c[0], c[1], c[2])))),
  });
}

/** Rotation basis whose local +Y axis maps onto world direction w (for drums, obelisks, fallen columns). */
export function basisFromY(w, ref = [0, 0, 1]) {
  const wy = vnorm(w);
  const rr = Math.abs(vdot(wy, ref)) > 0.95 ? [1, 0, 0] : ref;
  const u = vnorm(vcross(wy, rr));
  const v = vcross(wy, u);
  return [[v[0], wy[0], u[0]], [v[1], wy[1], u[1]], [v[2], wy[2], u[2]]];
}

/** Moss cushion blob graded dark → light on its upper side. */
export function mossBlob(mesh, rnd, { x, y, z, rx = 0.3, ry = 0.1, rz = 0.3, rotY = 0, light = hex('#6f8f45'), dark = hex('#4c6633') }) {
  addBlob(mesh, {
    center: [x, y, z], radii: [rx, ry, rz], seg: 6, rings: 3, color: light, rot: [0, rotY, 0],
    colorFn: (c, n) => { const t = clamp01(n[1] * 0.5 + 0.5); return scalec(mixc(dark, light, t), 0.84 + 0.28 * t * (0.88 + 0.24 * hash3(c[0] * 3, c[1] * 3, c[2] * 3))); },
  });
}

/** Cluster of faceted aether crystals sprouting from `base` (bright vcol or glow mesh). */
export function crystalCluster(mesh, rnd, { base, n = 6, len = 1.0, spread = 0.45, r = 0.13, colors, dirBias = [0, 1, 0], tilt = 0.55 }) {
  if (LOD.simple) n = Math.max(2, Math.round(n * 0.5));
  const [x, y, z] = base;
  for (let i = 0; i < n; i += 1) {
    const a = rnd() * Math.PI * 2; const rr = i === 0 ? 0 : spread * (0.35 + 0.75 * rnd());
    const at = [x + Math.cos(a) * rr, y + (rnd() - 0.5) * spread * 0.25, z + Math.sin(a) * rr];
    const dir = vnorm([dirBias[0] + Math.cos(a) * tilt * rnd(), dirBias[1] + (rnd() - 0.3) * 0.35, dirBias[2] + Math.sin(a) * tilt * rnd()]);
    const L = len * (i === 0 ? 1.0 : 0.38 + 0.55 * rnd());
    addCrystal(mesh, { at, dir, len: L, r: r * (i === 0 ? 1.15 : 0.6 + 0.5 * rnd()), sides: 5, colors, phase: rnd() * 1.2 });
  }
}

/** Branching coral (trunk + forks + tips) from `base`, 3-tone palette [dark, mid, light, tip]. */
export function coralBranches(mesh, rnd, { base, height = 0.8, r = 0.07, colors, forks = 4, spread = 0.5 }) {
  const [cD, cM, cL, cT] = colors;
  const grow = (from, dir, len, rad, depth) => {
    const to = vadd(from, vmul(vnorm(dir), len));
    addTaper(mesh, { a: from, b: to, r0: rad, r1: rad * (depth > 0 ? 0.72 : 0.5), sides: 5, color: depth > 0 ? cM : cL, colorFn: (t) => mixc(depth > 0 ? cD : cM, depth > 0 ? cL : cT, t) });
    if (depth <= 0) return;
    const kids = depth > 1 ? forks : Math.max(2, forks - 1);
    for (let i = 0; i < kids; i += 1) {
      const a = (i / kids) * Math.PI * 2 + rnd() * 0.8;
      const out = spread * (0.55 + 0.65 * rnd());
      const nd = vnorm([dir[0] + Math.cos(a) * out, dir[1] * (0.72 + 0.2 * rnd()), dir[2] + Math.sin(a) * out]);
      const at = vlerp(from, to, 0.45 + 0.5 * rnd());
      grow(at, nd, len * (0.5 + 0.25 * rnd()), rad * 0.62, depth - 1);
    }
  };
  grow(base, [0.08 * (rnd() - 0.5), 1, 0.08 * (rnd() - 0.5)], height, r, LOD.simple ? 1 : 2);
}

// ── waterline patina, barnacles, seaweed ─────────────────────────────────────────────────────────
/**
 * Post-process a ColourMesh so EVERY surface reads as sitting in water:
 *   y <= ~0.0–bandTop : slime/algae green-teal band with noisy top edge
 *   y < 0             : soaked darkening + deep teal blend toward deepY
 *   splash zone       : patchy white barnacle crust islands (whole triangles, quantised noise)
 * Triangles entirely above the splash zone are untouched.
 */
export function addPatina(mesh, opts = {}) {
  const {
    bandTop = 0.38, algae = hex('#5f8a55'), algae2 = hex('#3c7158'), deep = hex('#203f3d'),
    soak = 0.74, algaeAmt = 0.72, deepY = -1.15, deepAmt = 0.68,
    crust = hex('#d8d4bf'), crustMin = -0.8, crustMax = 0.5, crustScale = 1.9, crustThresh = 0.8, crustAmt = 0.86,
    seed = 0, bandNoise = 0.34,
  } = opts;
  for (const t of mesh.tris) {
    const cen = [
      (t.v[0][0] + t.v[1][0] + t.v[2][0]) / 3,
      (t.v[0][1] + t.v[1][1] + t.v[2][1]) / 3,
      (t.v[0][2] + t.v[1][2] + t.v[2][2]) / 3,
    ];
    const patch = hash3(Math.round(cen[0] * crustScale) + seed, Math.round(cen[1] * crustScale * 1.7), Math.round(cen[2] * crustScale));
    const isCrust = !!crust && patch > crustThresh && cen[1] > crustMin && cen[1] < crustMax;
    t.c = t.v.map((p, k) => {
      let c = t.c[k];
      const y = p[1];
      const n1 = hash3(Math.round(p[0] * 3.1) + seed, Math.round(y * 3.5), Math.round(p[2] * 3.1));
      const bt = 1 - smooth(0.02, bandTop + (n1 - 0.5) * bandNoise, y);
      if (bt > 0.002) {
        const alt = mixc(algae, algae2, hash3(Math.round(cen[0] * 2.3) + seed, Math.round(cen[2] * 2.3), 7));
        c = mixc(c, alt, Math.min(1, bt * algaeAmt * (0.78 + 0.3 * n1)));
      }
      const dt = smooth(0.0, deepY, y);
      if (dt > 0.002) {
        c = mixc(c, deep, dt * deepAmt);
        c = scalec(c, 1 - dt * (1 - soak));
      }
      if (isCrust) c = mixc(c, scalec(crust, 0.84 + 0.26 * n1), crustAmt);
      return clampc(c);
    });
  }
  return mesh;
}

/** Cluster of pale faceted barnacle bumps (white/cream crust). */
export function barnacleCluster(mesh, rnd, { x, y, z, n = 7, spread = 0.32, s = 0.075, squash = 0.8, colors, stretch = [1.3, 0.8, 1.3] }) {
  if (LOD.simple) n = Math.max(2, Math.round(n * 0.35));
  const cols = colors ?? [hex('#e4dfca'), hex('#cbc6b0'), hex('#f2eedb'), hex('#b9b49e')];
  for (let i = 0; i < n; i += 1) {
    const a = rnd() * Math.PI * 2; const rr = Math.sqrt(rnd()) * spread;
    const ox = Math.cos(a) * rr * stretch[0], oy = (rnd() - 0.5) * spread * 0.7 * stretch[1], oz = Math.sin(a) * rr * stretch[2];
    const ss = s * (0.65 + rnd() * 0.75);
    addBlob(mesh, { center: [x + ox, y + oy, z + oz], radii: [ss, ss * squash, ss], seg: 4, rings: 2, color: vary(cols[i % cols.length], rnd, 0.08), rot: [rnd() * 40, rnd() * 360, rnd() * 40] });
  }
}

/** Hanging kelp / seaweed ribbon (double-sided, tapered, swaying, 3-tone along its length). */
export function seaweedStrand(mesh, rnd, { from, dir = [0, -1, 0], len = 0.9, width = 0.12, sway = 0.22, segs = 4, color = hex('#3f6b45'), tip = hex('#27473e'), hi = hex('#74a052'), side = null, phase = null } = {}) {
  if (LOD.simple) segs = Math.max(2, Math.round(segs / 2));
  const d = vnorm(dir);
  let sd = side ?? vcross(d, [0, 0, 1]);
  if (vlen(sd) < 0.25) sd = vcross(d, [1, 0, 0]);
  sd = vnorm(sd);
  const ph = phase ?? rnd() * 6.28;
  const pts = []; const half = [];
  for (let k = 0; k <= segs; k += 1) {
    const t = k / segs;
    const wob = (Math.sin(t * 3.6 + ph) * sway + Math.sin(t * 7.1 + ph * 2) * sway * 0.3) * t;
    pts.push(vadd(vadd(from, vmul(d, len * t)), vmul(sd, wob)));
    half.push(width * 0.5 * (1 - 0.8 * t));
  }
  for (let k = 0; k < segs; k += 1) {
    const t = (k + 0.5) / segs;
    const Lk = vadd(pts[k], vmul(sd, half[k])), Rk = vsub(pts[k], vmul(sd, half[k]));
    const Ln = vadd(pts[k + 1], vmul(sd, half[k + 1])), Rn = vsub(pts[k + 1], vmul(sd, half[k + 1]));
    const base = mixc(mixc(color, hi, 0.25 + 0.35 * ((k + 1) % 2)), tip, t * 0.9);
    mesh.quad(Lk, Rk, Rn, Ln, base);
    mesh.quad(Lk, Ln, Rn, Rk, scalec(base, 0.78));
  }
}

// ── multi-material vcol GLB writer ──────────────────────────────────────────────────────────────
export function writeGlbEx(file, parts, { generator = 'aether f3-water' } = {}) {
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

const MAT_VCOL = { name: 'world_vcol', roughness: 0.8, metallic: 0, emissive: null };
const MAT_GLOW = { name: 'world_glow', roughness: 0.72, metallic: 0, emissive: [1.0, 0.62, 0.28] };

/** Godot 4 scene: LOD0 + LOD1 (visibility_range_begin) + StaticBody3D box colliders. */
export function tscn({ rootName, id, colliders, lodDist = 60 }) {
  const shapes = colliders.map((c, i) => `[sub_resource type="BoxShape3D" id="BoxShape3D_${i}"]\nsize = Vector3(${c.size.map((v) => +v.toFixed(3)).join(', ')})\n`).join('\n');
  const cols = colliders.map((c, i) => `[node name="Collider${i}" type="CollisionShape3D" parent="StaticBody3D"]\ntransform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, ${c.center.map((v) => +v.toFixed(3)).join(', ')})\nshape = SubResource("BoxShape3D_${i}")\n`).join('\n');
  return `[gd_scene load_steps=${colliders.length + 3} format=3]

[ext_resource type="PackedScene" path="${RES_ROOT}/${id}/${id}_lod0.glb" id="1_lod0"]
[ext_resource type="PackedScene" path="${RES_ROOT}/${id}/${id}_lod1.glb" id="2_lod1"]

${shapes}
[node name="${rootName}" type="Node3D"]

[node name="LOD0" parent="." instance=ExtResource("1_lod0")]

[node name="LOD1" parent="." instance=ExtResource("2_lod1")]
visibility_range_begin = ${(+lodDist).toFixed(1)}

[node name="StaticBody3D" type="StaticBody3D" parent="."]

${cols}`;
}

/**
 * Build → write LOD0/LOD1 GLBs, layer-1 copies, Godot scene, metadata JSON.
 * Waterline convention: y = 0 is the water surface; NO snapping to ground.
 * build(lod:boolean) → { vcol: ColourMesh, glow?: ColourMesh, colliders: [{center, size, label?}] }
 */
export async function emitAsset({ id, rootName, kind, name, build, meta = {}, budget = 8000, lod1Budget = null, lodDist = 60, generator = 'aether f3-water', glowEmissive = null }) {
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
  // LOD1: authored via LOD.simple primitives + gltfpack -noq -kn -km -si 1.0 (frozen flags)
  LOD.simple = true; const b = build(true); LOD.simple = false;
  const parts1 = [{ name: rootName, mesh: b.vcol, mat: MAT_VCOL }];
  if (b.glow && b.glow.tris.length) parts1.push({ name: `${rootName}_glow`, mesh: b.glow, mat: matGlow });
  const raw1 = path.join(l1, `${id}_lod1_raw.glb`);
  writeGlbEx(raw1, parts1, { generator: `${generator} LOD1` });
  const lod1f = path.join(godot, `${id}_lod1.glb`);
  gltfpack(raw1, lod1f, 1.0);
  fs.copyFileSync(lod1f, path.join(l1, `${id}_lod1.glb`));
  const tris1 = countTris(lod1f);
  const bounds = glbBounds(lod0);
  const b1 = glbBounds(lod1f);
  const size = [bounds.max[0] - bounds.min[0], bounds.max[1] - bounds.min[1], bounds.max[2] - bounds.min[2]];
  if (tris0 > budget) throw new Error(`${id}: LOD0 triangles ${tris0} exceed budget ${budget}`);
  if (lod1Budget && tris1 > lod1Budget) throw new Error(`${id}: LOD1 triangles ${tris1} exceed LOD1 budget ${lod1Budget}`);
  if (tris1 >= tris0) throw new Error(`${id}: LOD1 (${tris1}) not lighter than LOD0 (${tris0})`);
  if (bounds.min[1] > -0.3) throw new Error(`${id}: nothing submerged (min y ${bounds.min[1]})`);
  if (bounds.min[1] < -4.4) throw new Error(`${id}: submerged depth ${bounds.min[1]} beyond seabed limit`);
  if (bounds.max[1] < 0.5) throw new Error(`${id}: nothing above water (max y ${bounds.max[1]})`);
  if (b1.min[1] > 0.06) throw new Error(`${id}: LOD1 lost its submerged geometry (min y ${b1.min[1]})`);
  const colliders = a.colliders.map((c) => ({ type: 'box', center: c.center.map((v) => +v.toFixed(3)), size: c.size.map((v) => +v.toFixed(3)), ...(c.label ? { label: c.label } : {}), ...(c.note ? { note: c.note } : {}) }));
  const sceneText = tscn({ rootName, id, colliders, lodDist });
  fs.writeFileSync(path.join(godot, `${id}.tscn`), sceneText);
  fs.copyFileSync(path.join(godot, `${id}.tscn`), path.join(l1, `${id}.tscn`));
  const full = {
    asset_id: id, name, kind,
    units: 'metres, +Y up, y = 0 is the water surface (waterline)',
    pivot: 'waterline plane (y = 0) at footprint centre; +Z = front / approach side',
    waterline_y: 0.0,
    submerged_depth_m: +(-bounds.min[1]).toFixed(2),
    height_above_water_m: +bounds.max[1].toFixed(2),
    scene: `${RES_ROOT}/${id}/${id}.tscn`,
    glb_lod0: `${RES_ROOT}/${id}/${id}_lod0.glb`,
    glb_lod1: `${RES_ROOT}/${id}/${id}_lod1.glb`,
    lod1_begin_distance_m: lodDist,
    lod0_triangles: tris0,
    lod1_triangles: tris1,
    triangle_budget_lod0: budget,
    ...(lod1Budget ? { triangle_budget_lod1: lod1Budget } : {}),
    bounds_min: bounds.min.map((v) => +v.toFixed(3)),
    bounds_max: bounds.max.map((v) => +v.toFixed(3)),
    size: size.map((v) => +v.toFixed(2)),
    materials: ['world_vcol', ...(glowEmissive ? ['world_glow'] : [])],
    ...(glowEmissive ? { glow_emissive_factor: glowEmissive, glow_material: matGlow.name } : {}),
    ...meta,
    colliders,
  };
  const txt = JSON.stringify(full, null, 2) + '\n';
  fs.writeFileSync(path.join(godot, `${id}.json`), txt);
  fs.writeFileSync(path.join(l1, `${id}.json`), txt);
  return { id, tris0, tris1, bounds, size, colliders: colliders.length, budget, lod1Budget };
}

export function reportRow(r, budget) {
  const b = r.bounds;
  console.log(`${r.id.padEnd(24)} LOD0 ${String(r.tris0).padStart(5)} / ${budget}  LOD1 ${String(r.tris1).padStart(4)}${r.lod1Budget ? ` / ${r.lod1Budget}` : ''}  size ${r.size.map((v) => v.toFixed(1)).join(' x ')} m  h=+${b.max[1].toFixed(2)}  submerged ${(-b.min[1]).toFixed(2)} m  colliders ${r.colliders}`);
}
