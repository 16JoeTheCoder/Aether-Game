// lib_gate.mjs — shared helpers for the approval-gate builders (house_01 + wolf_mutated).
// Dependency-free Node ESM: PNG decode/encode (zlib), colour math, a vertex-colour mesh
// collector with optional flat/smooth normals and per-vertex colour functions, and GLB writing.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { writeGlb, readGlb } from '../../lib/glb.mjs';

export const HERE = path.dirname(fileURLToPath(import.meta.url));       // assets/tools/asset-pipeline/pairs/b1-work-a
export const ASSETS = path.resolve(HERE, '..', '..', '..', '..');       // .../assets
export const WORKTREE = path.resolve(ASSETS, '..');                      // worktree root
export const PAIR_REL = 'assets/models/pairs/b1-work-a';
export const GATE_MODELS = path.join(ASSETS, 'models', 'pairs', 'b1-work-a');             // layer-1 intermediates
export const GODOT_MODELS = path.join(WORKTREE, 'aether', 'assets', 'models', 'pairs', 'b1-work-a');
export const SOURCE_Village = path.join(ASSETS, 'fresh untouched assets', '3D Models', 'Medieval Village MegaKit');
export const SOURCE_WOLF = path.join(ASSETS, 'fresh untouched assets', 'ultimate animal pack', 'Wolf.gltf');

export { writeGlb, readGlb };

// ---------------------------------------------------------------------------------------------
// PNG decode / encode (8-bit, non-interlaced; colour types 0, 2, 4, 6)
// ---------------------------------------------------------------------------------------------
export function decodePng(file) {
  const b = fs.readFileSync(file);
  if (b.readUInt32BE(0) !== 0x89504e47) throw new Error(`${file}: not a PNG`);
  let off = 8;
  let w = 0, h = 0, bitDepth = 8, colorType = 6;
  const idat = [];
  while (off < b.length) {
    const len = b.readUInt32BE(off);
    const type = b.toString('ascii', off + 4, off + 8);
    const data = b.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') {
      w = data.readUInt32BE(0); h = data.readUInt32BE(4); bitDepth = data[8]; colorType = data[9];
      if (data[12] !== 0) throw new Error(`${file}: interlaced PNG not supported`);
    } else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    off += 12 + len;
  }
  if (bitDepth !== 8) throw new Error(`${file}: bit depth ${bitDepth} not supported`);
  const ch = { 0: 1, 2: 3, 4: 2, 6: 4 }[colorType];
  if (!ch) throw new Error(`${file}: colour type ${colorType} not supported`);
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = w * ch;
  const out = Buffer.alloc(w * h * ch);
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < h; y += 1) {
    const f = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const cur = out.subarray(y * stride, (y + 1) * stride);
    for (let x = 0; x < stride; x += 1) {
      const a = x >= ch ? cur[x - ch] : 0, bb = prev[x], c = x >= ch ? prev[x - ch] : 0;
      let v = line[x];
      if (f === 1) v += a;
      else if (f === 2) v += bb;
      else if (f === 3) v += (a + bb) >> 1;
      else if (f === 4) { const p = a + bb - c, pa = Math.abs(p - a), pb = Math.abs(p - bb), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? bb : c; }
      cur[x] = v & 255;
    }
    prev = cur;
  }
  return { width: w, height: h, channels: ch, data: out };
}

/** Bilinear sRGB sample at normalised (u, v); PNG rows are top-down, glTF v=0 is the top row when not flipped. */
export function samplePng(img, u, v, fallback = [128, 128, 128]) {
  if (!img) return fallback;
  let x = ((u % 1) + 1) % 1 * (img.width - 1);
  let y = ((v % 1) + 1) % 1 * (img.height - 1);
  const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(img.width - 1, x0 + 1), y1 = Math.min(img.height - 1, y0 + 1);
  const fx = x - x0, fy = y - y0, ch = img.channels, d = img.data;
  const o = [0, 0, 0];
  for (let k = 0; k < 3; k += 1) {
    const p00 = d[(y0 * img.width + x0) * ch + Math.min(k, ch - 1)];
    const p10 = d[(y0 * img.width + x1) * ch + Math.min(k, ch - 1)];
    const p01 = d[(y1 * img.width + x0) * ch + Math.min(k, ch - 1)];
    const p11 = d[(y1 * img.width + x1) * ch + Math.min(k, ch - 1)];
    o[k] = (p00 * (1 - fx) + p10 * fx) * (1 - fy) + (p01 * (1 - fx) + p11 * fx) * fy;
  }
  return o;
}

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(buf) { let c = 0xffffffff; for (let i = 0; i < buf.length; i += 1) c = CRC_TABLE[(c ^ buf[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function pngChunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}
/** Encode RGB8 pixels (Buffer w*h*3) as a PNG. */
export function encodePng(file, width, height, rgb) {
  const stride = width * 3;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0;
    rgb.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr), pngChunk('IDAT', zlib.deflateSync(raw, { level: 9 })), pngChunk('IEND', Buffer.alloc(0)),
  ]);
  fs.writeFileSync(file, png);
  return png.length;
}

// ---------------------------------------------------------------------------------------------
// Colour helpers. Internally most builders work in LINEAR RGB arrays [r,g,b]; hex helpers are sRGB.
// ---------------------------------------------------------------------------------------------
export const s2l = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export const l2s = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.max(c, 0) ** (1 / 2.4) - 0.055);
export function hex(h) { return [s2l(parseInt(h.slice(1, 3), 16) / 255), s2l(parseInt(h.slice(3, 5), 16) / 255), s2l(parseInt(h.slice(5, 7), 16) / 255)]; }
export const lin = (r, g, b) => [r, g, b];
export const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const scalec = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const addc = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const clampc = (a, lo = 0, hi = 1) => a.map((v) => Math.min(hi, Math.max(lo, v)));
/** sRGB 0-255 triple -> linear */
export const srgb8 = (r, g, b) => [s2l(r / 255), s2l(g / 255), s2l(b / 255)];

// ---------------------------------------------------------------------------------------------
// Vector helpers (plain arrays)
// ---------------------------------------------------------------------------------------------
export const vadd = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const vsub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const vmul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const vdot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const vcross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const vlen = (a) => Math.hypot(a[0], a[1], a[2]);
export const vnorm = (a) => { const l = vlen(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const vlerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const DEG = Math.PI / 180;
/** Far-LOD mode: primitives drop bevels and halve their segment counts (set by the gate builders). */
export const LOD = { simple: false };

export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}
/** Deterministic hash noise 0..1 from 3 numbers. */
export function hash3(x, y, z) {
  let h = Math.imul(Math.round(x * 997) | 0, 374761393) ^ Math.imul(Math.round(y * 991) | 0, 668265263) ^ Math.imul(Math.round(z * 983) | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Rotation matrix (row-major 3x3) from Euler degrees: tilt X, then Z, then Y (same order as props.mjs). */
export function eulerBasis(rot = [0, 0, 0]) {
  const [rx, ry, rz] = rot.map((d) => d * DEG);
  const cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
  // X
  const X = [[1, 0, 0], [0, cx, -sx], [0, sx, cx]];
  const Z = [[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]];
  const Y = [[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]];
  const mm = (A, B) => A.map((row) => [0, 1, 2].map((j) => row[0] * B[0][j] + row[1] * B[1][j] + row[2] * B[2][j]));
  return mm(Y, mm(Z, X));
}
export const applyBasis = (M, p) => [
  M[0][0] * p[0] + M[0][1] * p[1] + M[0][2] * p[2],
  M[1][0] * p[0] + M[1][1] * p[1] + M[1][2] * p[2],
  M[2][0] * p[0] + M[2][1] * p[1] + M[2][2] * p[2],
];
export const mulBasis = (A, B) => A.map((row) => [0, 1, 2].map((j) => row[0] * B[0][j] + row[1] * B[1][j] + row[2] * B[2][j]));
export const transpose = (A) => A[0].map((_, j) => A.map((row) => row[j]));

// ---------------------------------------------------------------------------------------------
// ColourMesh: triangle soup with per-vertex linear colours. Flat-shaded triangles (each triangle
// gets its own 3 vertices) or shared vertices with averaged normals for smooth curved pieces.
// ---------------------------------------------------------------------------------------------
export class ColourMesh {
  constructor() {
    this.tris = []; // { v: [p0,p1,p2], n: [n0,n1,n2], c: [c0,c1,c2] }
  }
  /** Add a flat triangle. `c` is linear rgb or [c0,c1,c2] per vertex. Winding: outward normal = cross(p1-p0, p2-p0). */
  tri(p0, p1, p2, c) {
    const n = vnorm(vcross(vsub(p1, p0), vsub(p2, p0)));
    if (!Number.isFinite(n[0]) || vlen(vcross(vsub(p1, p0), vsub(p2, p0))) < 1e-12) return;
    const cs = Array.isArray(c[0]) ? c : [c, c, c];
    this.tris.push({ v: [p0, p1, p2], n: [n, n, n], c: cs });
  }
  /** Add a flat quad (a,b,c,d in order). */
  quad(a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
  /** Smooth triangle with explicit normals. */
  stri(p0, p1, p2, n0, n1, n2, c0, c1, c2) {
    this.tris.push({ v: [p0, p1, p2], n: [n0, n1, n2], c: [c0 ?? c1, c1, c2 ?? c1] });
  }
  /** Transform all current tris (in place) */
  transform(fn) { this.tris = this.tris.map((t) => ({ v: t.v.map(fn), n: t.n })); }
  get count() { return this.tris.length; }
}

export function boxCorners(center, half, basis = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) {
  const at = (x, y, z) => vadd(center, vadd(vmul(basis[0], x * half[0]), vadd(vmul(basis[1], y * half[1]), vmul(basis[2], z * half[2]))));
  return { at };
}

/**
 * Chamfered box (26 faces: 6 main + 12 edge chamfers + 8 corner tris). Flat-shaded; main faces get
 * `color`, chamfers/corners get `edgeColor` (default lighter → reads as a bevel highlight).
 * `color`/`edgeColor` may be functions (faceKey) => linear rgb.
 */
export function addBox(mesh, { center = [0, 0, 0], size, bevel = 0.02, color, edgeColor = null, basis = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], colorFn = null, skipBottom = false }) {
  const half = size.map((s) => s / 2);
  const b = LOD.simple ? 0 : Math.min(bevel, ...half.map((x) => x * 0.45));
  const at = (x, y, z) => vadd(center, vadd(vmul(basis[0], x), vadd(vmul(basis[1], y), vmul(basis[2], z))));
  const V = (v) => at(v[0], v[1], v[2]);
  // point near corner (signs sx,sy,sz) lying on the face whose normal axis is `on` (full extent there)
  const cornerOnFace = (s, on, shrink) => [0, 1, 2].map((i) => s[i] * (i === on ? half[i] : half[i] - shrink));
  const emit = (pts, col, outDir) => {
    // orient a convex polygon so its normal agrees with outDir
    let n = [0, 0, 0];
    for (let i = 1; i + 1 < pts.length; i += 1) n = vadd(n, vcross(vsub(pts[i], pts[0]), vsub(pts[i + 1], pts[0])));
    const P = vdot(n, outDir) < 0 ? [...pts].reverse() : pts;
    for (let i = 1; i + 1 < P.length; i += 1) mesh.tri(P[0], P[i], P[i + 1], col);
  };
  const mainOf = (axis, s) => (typeof color === 'function' ? color({ axis, s }) : color);
  const edgeOf = (base, mode) => (typeof edgeColor === 'function' ? edgeColor(base, mode) : edgeColor ?? scalec(base, mode === 'corner' ? 1.28 : 1.16));
  // 6 main faces
  for (let a = 0; a < 3; a += 1) for (const s of [-1, 1]) {
    if (skipBottom && a === 1 && s === -1) continue;
    const out = [0, 0, 0]; out[a] = s;
    const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([su, sv]) => { const c = [0, 0, 0]; c[a] = s; c[(a + 1) % 3] = su; c[(a + 2) % 3] = sv; return V(cornerOnFace(c, a, b)); });
    emit(pts, mainOf(a, s), out);
  }
  if (b > 0) {
    // 12 edge chamfers: once per unordered axis pair (a < c)
    for (let a = 0; a < 3; a += 1) for (let c = a + 1; c < 3; c += 1) {
      const d = 3 - a - c;
      for (const sa of [-1, 1]) for (const sc of [-1, 1]) {
        const s = [0, 0, 0]; s[a] = sa; s[c] = sc;
        const mk = (on, sd) => { const q = [...s]; q[d] = sd; return V(cornerOnFace(q, on, b)); };
        const pts = [mk(a, -1), mk(a, 1), mk(c, 1), mk(c, -1)];
        const out = [0, 0, 0]; out[a] = sa; out[c] = sc;
        const base = mainOf(a === 0 ? 0 : a, sa); // edge colour keyed off face a
        emit(pts, edgeOf(base, 'edge'), out);
      }
    }
    // 8 corner triangles
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
      const s = [sx, sy, sz];
      const pts = [0, 1, 2].map((on) => V(cornerOnFace(s, on, b)));
      emit(pts, edgeOf(mainOf(0, sx), 'corner'), s);
    }
  }
}

/** Free-orientation bevelled box between local axes. `frame` = [ex, ey, ez] unit axes; half extents along them. */
export function addBeam(mesh, { from, to, width, height, bevel = 0.015, color, edgeColor = null, up = [0, 1, 0], extend = 0 }) {
  const d = vsub(to, from);
  const len = vlen(d);
  const ez = vmul(d, 1 / len);
  let ex = vcross(up, ez);
  if (vlen(ex) < 1e-4) ex = vcross([0, 0, 1], ez);
  ex = vnorm(ex);
  const ey = vcross(ez, ex);
  const center = vadd(vmul(vadd(from, to), 0.5), vmul(ez, -extend / 2 + extend / 2));
  addBox(mesh, { center, size: [width, height, len + extend], bevel, color, edgeColor, basis: [ex, ey, ez] });
}

/** Cone / spike (faceted), base center `at`, tip `at + dir*len`, base radius r. */
export function addSpike(mesh, { at, dir, len, r, sides = 6, color, tipColor = null, basisRef = null, cap = true, phase = 0 }) {
  if (LOD.simple) sides = Math.min(4, sides);
  const w = vnorm(dir);
  const ref = basisRef ?? (Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]);
  const u = vnorm(vcross(ref, w)); const v = vcross(w, u);
  const ring = Array.from({ length: sides }, (_, i) => { const a = phase + (i / sides) * Math.PI * 2; return vadd(at, vadd(vmul(u, Math.cos(a) * r), vmul(v, Math.sin(a) * r))); });
  const tip = vadd(at, vmul(w, len));
  for (let i = 0; i < sides; i += 1) {
    const a = ring[i], b = ring[(i + 1) % sides];
    mesh.tri(a, b, tip, tipColor ?? color);
  }
  if (cap) { const c = [color, color, color]; for (let i = 1; i + 1 < sides; i += 1) mesh.tri(ring[0], ring[i + 1], ring[i], c); }
}

/** Faceted ellipsoid / rock (lat-long). Flat-shaded. `colorFn(x,y,z,n)` optional. `jitter(x,y,z)` optional radius jitter. */
export function addBlob(mesh, { center = [0, 0, 0], radii, seg = 8, rings = 5, color, colorFn = null, rot = [0, 0, 0], floor = null, jitter = null }) {
  if (LOD.simple) { seg = Math.max(4, Math.round(seg / 2)); rings = Math.max(2, Math.round(rings / 2)); }
  const M = eulerBasis(rot);
  const R = Array.isArray(radii) ? radii : [radii, radii, radii];
  const pt = (i, j) => {
    const a = (i / seg) * Math.PI * 2, b = (j / rings) * Math.PI;
    let p = [Math.sin(b) * Math.cos(a) * R[0], Math.cos(b) * R[1], Math.sin(b) * Math.sin(a) * R[2]];
    if (jitter) { const k = jitter(Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)); p = vmul(p, k); }
    p = applyBasis(M, p);
    p = vadd(center, p);
    if (floor !== null && p[1] < floor) p[1] = floor;
    return p;
  };
  const colFor = (pts) => {
    const c = vmul(vadd(vadd(pts[0], pts[1]), pts[2]), 1 / 3);
    const n = vnorm(vcross(vsub(pts[1], pts[0]), vsub(pts[2], pts[0])));
    return colorFn ? colorFn(c, n) : color;
  };
  for (let j = 0; j < rings; j += 1) for (let i = 0; i < seg; i += 1) {
    const a = pt(i, j), b = pt(i + 1, j), c = pt(i + 1, j + 1), d = pt(i, j + 1);
    const out = vsub(vadd(vadd(a, c), vadd(b, d)), vmul(center, 4));
    const emit = (p, q, r) => {
      if (vlen(vcross(vsub(q, p), vsub(r, p))) < 1e-12) return;
      const n = vnorm(vcross(vsub(q, p), vsub(r, p)));
      if (vdot(n, out) < 0) mesh.tri(p, r, q, colFor([p, r, q])); else mesh.tri(p, q, r, colFor([p, q, r]));
    };
    if (j === 0) emit(a, c, d); else if (j === rings - 1) emit(a, b, c); else { emit(a, b, c); emit(a, c, d); }
  }
}

/**
 * Faceted crystal: an elongated hexagonal prism with a pointed tip. Base at `at`, pointing along `dir`.
 * `sides` facets with alternating bright/dark colours (cut-crystal read). Returns nothing.
 */
export function addCrystal(mesh, { at, dir, len, r, sides = 6, colors, phase = 0, taper = 0.62, baseLen = 0.0, twist = 0 }) {
  if (LOD.simple) sides = Math.min(4, sides);
  const w = vnorm(dir);
  const ref = Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = vnorm(vcross(ref, w)); const v = vcross(w, u);
  const ring = (t, rad, ph) => Array.from({ length: sides }, (_, i) => {
    const a = ph + (i / sides) * Math.PI * 2;
    return vadd(vadd(at, vmul(w, len * t)), vadd(vmul(u, Math.cos(a) * rad), vmul(v, Math.sin(a) * rad)));
  });
  const r0 = ring(0, r, phase), r1 = ring(taper, r * (0.78 + baseLen * 0), phase + twist), tip = vadd(at, vmul(w, len));
  const [cDark, cMid, cLight, cTip] = colors;
  const mid = (a, b) => vmul(vadd(a, b), 0.5);
  for (let i = 0; i < sides; i += 1) {
    const j = (i + 1) % sides;
    const shade = i % 2 === 0 ? cMid : cDark;
    const shade2 = i % 2 === 0 ? cLight : cMid;
    // lower prism band
    mesh.quad(r0[i], r0[j], r1[j], r1[i], i % 2 === 0 ? shade : cLight);
    // tip facets, brighter toward the point
    mesh.tri(r1[i], r1[j], tip, cTip ?? (i % 2 === 0 ? cLight : shade2));
  }
  // base cap
  for (let i = 1; i + 1 < sides; i += 1) mesh.tri(r0[0], r0[i + 1], r0[i], cDark);
  void mid;
}

/** Polyline tube (roof ridge log, beam, rope): rings around each point with parallel transport, flat shaded. */
export function addTube(mesh, { points, radii, sides = 8, color, colorFn = null, cap = true, phase = 0 }) {
  if (LOD.simple) sides = Math.min(4, sides);
  const dirs = points.map((p, i) => vnorm(vadd(i > 0 ? vnorm(vsub(p, points[i - 1])) : [0, 0, 0], i + 1 < points.length ? vnorm(vsub(points[i + 1], p)) : [0, 0, 0])));
  let side = null;
  const loops = points.map((p, i) => {
    const d = dirs[i];
    const ref = side ?? (Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]);
    side = vnorm(vsub(ref, vmul(d, vdot(ref, d))));
    const up = vcross(d, side);
    const r = Array.isArray(radii) ? radii[i] : radii;
    return Array.from({ length: sides }, (_, k) => { const a = phase + (k / sides) * Math.PI * 2; return vadd(p, vadd(vmul(side, r * Math.cos(a)), vmul(up, r * Math.sin(a)))); });
  });
  for (let l = 0; l + 1 < loops.length; l += 1) for (let i = 0; i < sides; i += 1) {
    const j = (i + 1) % sides;
    const col = colorFn ? colorFn(l, i) : color;
    mesh.quad(loops[l][i], loops[l][j], loops[l + 1][j], loops[l + 1][i], col);
  }
  if (cap) for (let i = 1; i + 1 < sides; i += 1) {
    mesh.tri(loops[0][0], loops[0][i + 1], loops[0][i], color);
    mesh.tri(loops.at(-1)[0], loops.at(-1)[i], loops.at(-1)[i + 1], color);
  }
}

/** Flat-shaded triangulated polygon (convex, CCW when viewed from `out` side) */
export function addPoly(mesh, pts, color, out) {
  if (vdot(vcross(vsub(pts[1], pts[0]), vsub(pts[2], pts[0])), out) < 0) pts = [...pts].reverse();
  for (let i = 1; i + 1 < pts.length; i += 1) mesh.tri(pts[0], pts[i], pts[i + 1], color);
}

/** Add all triangles of another ColourMesh, optionally transformed (rotateY then translate, or custom fn). */
export function addMesh(dst, src, fn = null, colorFilter = null) {
  for (const t of src.tris) {
    const v = fn ? t.v.map(fn) : t.v;
    let flip = false;
    if (fn) {
      const n0 = vnorm(vcross(vsub(v[1], v[0]), vsub(v[2], v[0])));
      // detect mirroring: compare with transformed normal
      const tn = fn(vadd(t.v[0], t.n[0])).map((x, i) => x - fn(t.v[0])[i]);
      if (vdot(n0, tn) < 0) flip = true;
    }
    const src0 = colorFilter ? colorFilter(t, 0) : t.c[0], src1 = colorFilter ? colorFilter(t, 1) : t.c[1], src2 = colorFilter ? colorFilter(t, 2) : t.c[2];
    if (flip) dst.tris.push({ v: [v[0], v[2], v[1]], n: t.n, c: [src0, src2, src1] });
    else dst.tris.push({ v, n: t.n, c: [src0, src1, src2] });
  }
}

/** Bounding box of a ColourMesh. */
export function meshBounds(mesh) {
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const t of mesh.tris) for (const p of t.v) for (let k = 0; k < 3; k += 1) { mn[k] = Math.min(mn[k], p[k]); mx[k] = Math.max(mx[k], p[k]); }
  return { min: mn, max: mx, size: mx.map((v, i) => v - mn[i]) };
}

/**
 * Pack a ColourMesh (plus optional named extra meshes) into a GLB with ONE shared white PBR material.
 * Position + normal + tangent + COLOR_0 (linear RGBA float). Indexed per unique vertex.
 * `nodeName` root mesh node name; `materialSpec` optional overrides (roughness etc.).
 */
export function writeColourGlb(file, nodeName, parts, { roughness = 0.8, metallic = 0, generator = 'aether pair b1-work-a' } = {}) {
  const chunks = [];
  let offset = 0;
  const json = {
    asset: { version: '2.0', generator },
    scene: 0,
    scenes: [{ nodes: [] }],
    nodes: [], meshes: [],
    materials: [{ name: 'pairB_vcol', pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: metallic, roughnessFactor: roughness } }],
    accessors: [], bufferViews: [], buffers: [{ byteLength: 0 }],
  };
  const accessor = (data, type, componentType, target, extra = {}) => {
    const buf = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
    json.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: buf.length, target });
    chunks.push(buf);
    // 4-byte align
    const pad = (4 - (offset + buf.length) % 4) % 4;
    if (pad) { chunks.push(Buffer.alloc(pad)); offset += pad; }
    offset += buf.length;
    const comps = { SCALAR: 1, VEC3: 3, VEC4: 4 }[type];
    json.accessors.push({ bufferView: json.bufferViews.length - 1, componentType, count: data.length / comps, type, ...extra });
    return json.accessors.length - 1;
  };
  for (const [pi, part] of parts.entries()) {
    const seen = new Map();
    const pos = [], nrm = [], tan = [], col = [], indices = [];
    const partName = part.name ?? (pi === 0 ? nodeName : `${nodeName}_${pi}`);
    for (const t of part.mesh.tris) {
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
    // drop degenerate index triangles
    const clean = [];
    for (let i = 0; i < indices.length; i += 3) {
      const [a, b, c] = [indices[i], indices[i + 1], indices[i + 2]];
      if (a !== b && b !== c && a !== c) clean.push(a, b, c);
    }
    const positions = new Float32Array(pos);
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    positions.forEach((x, i) => { min[i % 3] = Math.min(min[i % 3], x); max[i % 3] = Math.max(max[i % 3], x); });
    const attributes = {
      POSITION: accessor(positions, 'VEC3', 5126, 34962, { min, max }),
      NORMAL: accessor(new Float32Array(nrm), 'VEC3', 5126, 34962),
      TANGENT: accessor(new Float32Array(tan), 'VEC4', 5126, 34962),
      COLOR_0: accessor(new Float32Array(col), 'VEC4', 5126, 34962),
    };
    json.meshes.push({ name: `${partName}_mesh`, primitives: [{ attributes, indices: accessor(new Uint32Array(clean), 'SCALAR', 5125, 34963), material: 0 }] });
    const node = { name: partName, mesh: pi };
    if (part.translation) node.translation = part.translation;
    json.nodes.push(node);
    json.scenes[0].nodes.push(pi);
  }
  writeGlb(file, json, Buffer.concat(chunks));
  return { triangles: parts.reduce((s, p) => s + p.mesh.tris.length, 0) };
}

/** Run gltfpack with the frozen flags. */
export function gltfpack(input, output, simplify = '1.0') {
  const r = spawnSync('gltfpack', ['-i', input, '-o', output, '-noq', '-kn', '-km', '-si', String(simplify)], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`gltfpack failed: ${r.stderr || r.stdout}`);
  return r;
}
