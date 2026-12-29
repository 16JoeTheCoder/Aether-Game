// build_wave1_colossus_plates.mjs — deterministic generator for Wave 1 lane W1-I (colossus_plates).
// Ashen Colossus separable armour plates (a/b/c) + core trophy.
// Usage (from repo root): node assets/tools/generated-pipeline/generators/colossus_plates/build_wave1_colossus_plates.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds, rng, DEG, shade } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');
const REPO = path.resolve(PIPE, '../../..');
const FOLDER = 'colossus_plates';
const RAW = path.join(REPO, '_work/generated_assets', FOLDER, 'raw');
const OUT = path.join(REPO, 'aether/assets/models/generated', FOLDER);

const C = {
  iron: '#395463',
  ironDark: '#2F3F4B',
  ironDeep: '#29343E',
  ironLight: '#4E6C7C',
  ironBack: '#2E3C46',
  rawMetal: '#929F9D',
  rawLight: '#A6B1AE',
  rawTeal: '#7E8D88',
  brass: '#B48A48',
  brassDark: '#8C6B3D',
  brassLight: '#C9A35E',
  stone: '#8A8172',
  stoneDark: '#6F685C',
  stoneLight: '#A39A8A',
  linen: '#D9C9A8',
  ember: '#A24C42',
  emberDark: '#8A4139',
  ash: '#7C746A',
  ashDark: '#5C564E',
  ashLight: '#948C80',
  chain: '#4A443E',
  glowCore: '#D96B4A',
  glowHot: '#E58A55',
  glowSeam: '#C95A42',
};

const sinD = (a) => Math.sin(a * DEG);
const cosD = (a) => Math.cos(a * DEG);
const cyl = (a, r, y) => [r * sinD(a), y, r * cosD(a)];

/** Same transform order as props.mjs transform(): scale, X, Z, Y, then translate about pivot. */
function xfPoint(p, { scale = [1, 1, 1], rot = [0, 0, 0], pivot = [0, 0, 0], at = [0, 0, 0] } = {}) {
  let [x, y, z] = [(p[0] - pivot[0]) * scale[0], (p[1] - pivot[1]) * scale[1], (p[2] - pivot[2]) * scale[2]];
  const [rx, ry, rz] = rot.map((d) => d * DEG);
  [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
  [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)];
  [x, z] = [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)];
  return [x + pivot[0] + at[0], y + pivot[1] + at[1], z + pivot[2] + at[2]];
}

function mergeXf(dst, src, xf = {}) {
  for (const t of src.tris) dst.tris.push({ v: t.v.map((p) => xfPoint(p, xf)), c: t.c });
  return dst;
}

function groundInto(dst, src, { at = [0, 0, 0], rot = [0, 0, 0] } = {}) {
  const tmp = new Part('tmp');
  mergeXf(tmp, src, { rot });
  const b = bounds([tmp]);
  mergeXf(dst, tmp, { pivot: [0, 0, 0], scale: [1, 1, 1] });
  for (const t of dst.tris.slice(dst.tris.length - tmp.tris.length)) {
    void t;
  }
  // shift by at minus local min_y
  const n = tmp.tris.length;
  for (let k = dst.tris.length - n; k < dst.tris.length; k += 1) {
    const t = dst.tris[k];
    t.v = t.v.map((p) => [p[0] + at[0], p[1] - b.min[1] + at[1], p[2] + at[2]]);
  }
  return dst;
}

/** Curved thick shell panel around +Y (angle 0 = +Z, 180 = -Z). Guaranteed closed manifold. */
function curvedShell(p, {
  a0, a1, nu, nv, R, T, top, bottom,
  outerColor = () => C.iron,
  innerColor = () => C.ironBack,
  topColor = () => C.rawLight,
  bottomColor = () => C.rawMetal,
  sideColor = () => C.rawMetal,
  bulge = null,
  xf = {},
}) {
  const RY = typeof R === 'function' ? R : () => R;
  const valAt = (src, i) => (typeof src === 'function' ? src(i / nu) : src[i]);
  const O = [];
  const I = [];
  for (let i = 0; i <= nu; i += 1) {
    O[i] = [];
    I[i] = [];
    const a = a0 + ((a1 - a0) * i) / nu;
    const t = valAt(top, i);
    const b = valAt(bottom, i);
    for (let j = 0; j <= nv; j += 1) {
      const v = j / nv;
      const y = b + (t - b) * v;
      const ro = RY(v) + (bulge ? bulge(i / nu, v) : 0);
      O[i][j] = cyl(a, ro, y);
      I[i][j] = cyl(a, ro - T, y);
    }
  }
  const tris = [];
  const pushQuad = (A, B, Cc, D) => { tris.push([A, B, Cc], [A, Cc, D]); };
  for (let i = 0; i < nu; i += 1) {
    for (let j = 0; j < nv; j += 1) {
      pushQuad(O[i][j], O[i + 1][j], O[i + 1][j + 1], O[i][j + 1]);
      tris.push([I[i][j], I[i + 1][j + 1], I[i + 1][j]], [I[i][j], I[i][j + 1], I[i + 1][j + 1]]);
    }
    pushQuad(O[i][nv], O[i + 1][nv], I[i + 1][nv], I[i][nv]);
    pushQuad(I[i][0], I[i + 1][0], O[i + 1][0], O[i][0]);
  }
  for (let j = 0; j < nv; j += 1) {
    pushQuad(O[0][j], O[0][j + 1], I[0][j + 1], I[0][j]);
    pushQuad(I[nu][j], I[nu][j + 1], O[nu][j + 1], O[nu][j]);
  }
  const colorFn = ({ c, n }) => {
    const rl = Math.hypot(c[0], c[2]) || 1;
    const rad = (n[0] * c[0] + n[2] * c[2]) / rl;
    if (rad > 0.55) return outerColor(c, n);
    if (rad < -0.55) return innerColor(c, n);
    if (n[1] > 0.35) return topColor(c, n);
    if (n[1] < -0.35) return bottomColor(c, n);
    return sideColor(c, n);
  };
  p.solid(tris, colorFn, xf, 'curvedShell');
  return p;
}

/** Three stacked chevrons = Colossus 3-bar emblem. Local XY plane, faces local +Z / -Z. */
function buildEmblem({ scale = 1, depth = 0.14, color = C.brass, mid = C.brass } = {}) {
  const e = new Part('emblem');
  const specs = [
    [0.22, 0.36, 0.17, 0.060, color],
    [0.05, 0.29, 0.14, 0.058, mid],
    [-0.10, 0.22, 0.11, 0.056, color],
  ];
  for (const [y, w, h, t, col] of specs) {
    const poly = [[-w, -h], [0, 0], [w, -h], [w - 1.45 * t, -h], [0, -1.75 * t], [-w + 1.45 * t, -h]];
    e.extrude({
      poly, depth, bevel: 0, color: col, at: [0, y * scale, 0], scale: [scale, scale, 1],
    });
  }
  return e;
}

function addEmblem(p, { at, scale = 1, depth = 0.18, backing = null, backingColor = C.ironDark, redMark = true, color = C.brass, mid = C.brass }) {
  if (backing) {
    const [bw, bh] = backing;
    const poly = [
      [-bw, bh * 0.72], [-bw * 0.70, bh], [bw * 0.70, bh], [bw, bh * 0.72],
      [bw, -bh * 0.72], [bw * 0.70, -bh], [-bw * 0.70, -bh], [-bw, -bh * 0.72],
    ];
    p.extrude({
      poly, depth: depth * 0.72, bevel: 0, color: backingColor,
      at: [at[0], at[1], at[2] + depth * 0.16 + 0.03],
    });
  }
  mergeXf(p, buildEmblem({ scale, depth, color, mid }), { at });
  if (redMark && backing) {
    const [bw, bh] = backing;
    const zFront = at[2] + depth * 0.16 + 0.03 - depth * 0.36;
    const zBar = zFront + 0.005;
    p.box({
      size: [0.19, 0.045, 0.055],
      at: [at[0] + bw * 0.46, at[1] - bh * 0.58, zBar],
      rot: [0, 0, -30], bevel: 0, color: C.ember,
    });
    p.box({
      size: [0.11, 0.045, 0.055],
      at: [at[0] + bw * 0.68, at[1] - bh * 0.44, zBar],
      rot: [0, 0, -30], bevel: 0, color: C.emberDark,
    });
  }
  return p;
}

/** Outer shell color: lighter raw fracture metal near the jagged top edge. */
function tornOuter(topArr, a0, a1, baseFn) {
  return (c) => {
    let a = Math.atan2(c[0], c[2]) / DEG;
    if (a < 0) a += 360;
    let u = (a - a0) / (a1 - a0);
    if (a0 > a1) u = (a0 - a) / (a0 - a1);
    u = Math.max(0, Math.min(1, u));
    const yTop = topAt(topArr, u);
    if (c[1] > yTop - 0.15) {
      const k = Math.round((c[0] * 37 + c[1] * 53) * 10);
      return ((k % 3) + 3) % 3 === 0 ? C.rawLight : ((k % 3) + 3) % 3 === 1 ? C.rawMetal : C.rawTeal;
    }
    return baseFn(c);
  };
}

function rivet(p, a, y, r, rad, color = C.brassLight) {
  p.ico({ r: rad, detail: 0, at: cyl(a, r, y), rot: [0, a, 0], scale: [1, 1, 0.62], color });
}

function seamBand(p, { a0, a1, R, y, h = 0.11, dr = 0.055, seg = 10, color = C.brass }) {
  p.ring({
    R, a0, a1, seg, at: [0, y, 0],
    section: [[-0.03, -h / 2], [dr, -h / 2], [dr, h / 2], [-0.03, h / 2]],
    color: ({ side }) => (side === 1 ? color : side === 3 ? C.brassDark : shade(color, -0.12)),
  });
}

/** Broken bolt stub with dark collar on shell outer surface at angle a. */
function boltStub(p, { a, y, R, out = 0.17, seg = 6, torn = 0.05 }) {
  const d = cyl(a, 1, 0);
  const t = [-d[2], 0, d[0]]; // tangent
  const at = (r, ty = 0) => [d[0] * r + t[0] * ty, y, d[2] * r + t[2] * ty];
  p.tube({ points: [at(R - 0.05), at(R + 0.055)], radii: [0.105, 0.09], seg, phase: 45, color: C.ironDeep });
  p.tube({
    points: [at(R + 0.03), at(R + out * 0.7), at(R + out, torn)],
    radii: [0.064, 0.058, 0.038], seg, phase: 45, color: C.rawMetal,
  });
}

/** Extruded jagged torn shard; local XY, depth along local Z (radial when rot [0,a,0]). */
function shard(p, { poly, depth, color = C.rawLight, at, rot = [0, 0, 0] }) {
  p.extrude({ poly, depth, bevel: 0, color, at, rot });
}

function topAt(arr, u) {
  const f = Math.max(0, Math.min(arr.length - 1, u * (arr.length - 1)));
  const i = Math.min(arr.length - 2, Math.floor(f));
  const k = f - i;
  return arr[i] * (1 - k) + arr[i + 1] * k;
}

function normalizeParts(parts, target, { ground = true, centerXZ = true } = {}) {
  const b = bounds(parts);
  const s = [0, 1, 2].map((c) => target[c] / b.size[c]);
  const cx = (b.min[0] + b.max[0]) / 2;
  const cz = (b.min[2] + b.max[2]) / 2;
  const map = (v) => [
    (v[0] - cx) * s[0],
    (v[1] - b.min[1]) * s[1],
    (v[2] - cz) * s[2],
  ];
  parts.forEach((part, idx) => {
    for (const t of part.tris) t.v = t.v.map(map);
    if (idx > 0) part.pivot = map(part.pivot);
    else part.pivot = [0, 0, 0];
  });
  void ground; void centerXZ; void rng;
  return { preSize: b.size, scale: s };
}

// ===========================================================================
// 1. boss_armor_plate_a — 2.2 x 1.8 x 0.9 — shoulder/chest shell, jagged 3-notch break top-left
// ===========================================================================
function buildPlateA(lod) {
  const asm = new Part('plate_a_asm');
  const R = 1.05;
  const T = 0.16;
  const a0 = 100;
  const a1 = 260;
  const nu = lod ? 9 : 16;
  const nv = lod ? 3 : 4;
  const topY = [1.28, 1.38, 1.48, 1.50, 1.42, 1.20, 1.34, 1.50, 1.44, 1.22, 1.32, 1.46, 1.36, 1.14, 1.24, 1.12, 0.86];
  const botY = [0.10, 0.02, 0.12, 0.04, 0.14, 0.08, 0.02, 0.10, 0.05, 0.12, 0.03, 0.09, 0.04, 0.11, 0.06, 0.02, 0.10];
  const outerBand = tornOuter(topY, a0, a1, (c) => {
    const y = c[1];
    if (y > 1.28) return C.ironLight;
    if (y < 0.36) return C.ironDark;
    return C.iron;
  });
  curvedShell(asm, {
    a0, a1, nu, nv, R, T, top: topY, bottom: botY,
    outerColor: outerBand,
    innerColor: () => C.ironBack,
    topColor: (c) => (Math.round(c[0] * 30) % 2 === 0 ? C.rawLight : C.rawMetal),
    bottomColor: () => C.rawTeal,
    sideColor: () => C.rawMetal,
  });
  // inner backing shell (visible at notches + back view)
  const inTop = lod ? [1.22, 1.32, 1.26, 1.30, 1.16, 1.10] : [1.20, 1.30, 1.26, 1.32, 1.28, 1.22, 1.16, 1.20, 1.12];
  const inBot = lod ? [0.16, 0.1, 0.14, 0.1, 0.14, 0.16] : [0.16, 0.1, 0.13, 0.08, 0.12, 0.14, 0.10, 0.12, 0.15];
  curvedShell(asm, {
    a0: 108, a1: 252, nu: lod ? 5 : 8, nv: lod ? 1 : 2, R: R - 0.13, T: 0.10,
    top: inTop, bottom: inBot,
    outerColor: () => C.ironDark,
    innerColor: () => C.ironBack,
    topColor: () => C.rawTeal,
    bottomColor: () => C.ironDeep,
    sideColor: () => C.rawMetal,
  });

  // thick rolled brass rim along right edge
  const rimPts = [];
  const rimN = lod ? 3 : 6;
  for (let i = 0; i < rimN; i += 1) {
    const u = i / (rimN - 1);
    rimPts.push(cyl(103, R - 0.005, 0.20 + u * 1.06));
  }
  asm.tube({ points: rimPts, radii: 0.088, seg: lod ? 4 : 6, phase: 45, color: C.brass });
  // end knobs on the rim
  if (!lod) {
    for (const y of [0.20, 1.26]) {
      asm.ico({ r: 0.105, detail: 0, at: cyl(103, R - 0.005, y), color: C.brassLight });
    }
  }

  // brass seam band + rivet row
  seamBand(asm, { a0: 106, a1: 254, R, y: 0.74, h: 0.13, dr: 0.055, seg: lod ? 8 : 12 });
  const rivA = lod ? [118, 145, 180, 215, 242] : [116, 136, 156, 180, 204, 224, 244];
  rivA.forEach((a, i) => rivet(asm, a, 0.74, R + 0.058, 0.048, i % 2 ? C.brassLight : C.linen));

  // emblem patch on face
  const embScale = 0.78;
  addEmblem(asm, {
    at: [0, 1.03, -R - 0.025], scale: embScale, depth: 0.19,
    backing: lod ? [0.33, 0.26] : [0.35, 0.275], backingColor: C.ironDark, redMark: true,
  });

  // 2 bolt stubs
  boltStub(asm, { a: 126, y: 0.40, R, out: 0.18, seg: lod ? 4 : 6 });
  boltStub(asm, { a: 238, y: 1.04, R, out: 0.15, seg: lod ? 4 : 6, torn: 0.06 });

  // jagged torn shards along top break (raw lighter metal)
  const shardDefs = [
    { a: 142, poly: [[-0.16, 0], [0.13, 0], [0.07, 0.19], [-0.03, 0.38], [-0.13, 0.15]], depth: 0.12, col: C.rawLight },
    { a: 186, poly: [[-0.18, 0], [0.16, 0], [0.08, 0.22], [0.00, 0.44], [-0.14, 0.17]], depth: 0.13, col: C.rawMetal },
    { a: 228, poly: [[-0.14, 0], [0.15, 0], [0.05, 0.16], [-0.05, 0.31], [-0.12, 0.12]], depth: 0.11, col: C.rawTeal },
  ];
  const usedShards = lod ? [shardDefs[0], shardDefs[1]] : shardDefs;
  usedShards.forEach((s) => {
    const u = (s.a - a0) / (a1 - a0);
    const yBase = topAt(topY, u) - 0.14;
    shard(asm, {
      poly: s.poly, depth: s.depth, color: s.col,
      at: cyl(s.a, R - 0.04, yBase), rot: [0, s.a, 0],
    });
  });

  // back cross brace + inner mounting lug
  const braceAng = lod ? [120, 180, 240] : [118, 150, 180, 210, 242];
  asm.tube({
    points: braceAng.map((a) => cyl(a, R - T - 0.03, 0.52)),
    radii: 0.052, seg: lod ? 4 : 5, phase: 45, color: C.ironDeep,
  });
  if (!lod) {
    asm.box({ size: [0.26, 0.20, 0.10], at: [0, 0.52, -(R - T - 0.04)], rot: [0, 0, 0], bevel: 0.02, color: C.ironDark });
  }

  const p = new Part('boss_armor_plate_a');
  mergeXf(p, asm, { pivot: [0, 0.5, -0.5], rot: [7, 0, -3] });
  const info = normalizeParts([p], [2.2, 1.8, 0.9]);
  return { parts: [p], info };
}

// ===========================================================================
// 2. boss_armor_plate_b — 1.6 x 1.3 x 0.8 — double-layer mid plate, bent corner, inner rib
// ===========================================================================
function buildPlateB(lod) {
  const asm = new Part('plate_b_asm');
  const R = 0.80;
  const T = 0.14;
  // outer shell drops low on the right (u near 0) to expose inner layer + rib
  const topY = lod
    ? [0.86, 0.98, 1.12, 1.06, 0.98, 0.92, 0.82]
    : [0.82, 0.90, 0.98, 1.10, 1.16, 1.12, 1.00, 1.08, 1.02, 0.94, 0.96, 0.88, 0.80];
  const botY = lod ? [0.06, 0.12, 0.05, 0.10, 0.04, 0.10, 0.06] : [0.08, 0.02, 0.10, 0.05, 0.12, 0.06, 0.02, 0.08, 0.04, 0.11, 0.06, 0.03, 0.09];
  curvedShell(asm, {
    a0: 104, a1: 256, nu: lod ? 6 : 12, nv: lod ? 2 : 3, R, T,
    top: topY, bottom: botY,
    outerColor: tornOuter(topY, 104, 256, (c) => (c[1] > 0.9 ? C.ironLight : c[1] < 0.3 ? C.ironDark : C.iron)),
    innerColor: () => C.ironBack,
    topColor: (c) => (Math.round(c[0] * 40) % 2 === 0 ? C.rawLight : C.rawMetal),
    bottomColor: () => C.rawTeal,
    sideColor: () => C.rawMetal,
  });
  // inner layer shell (peeks above outer break on the right and left edge)
  curvedShell(asm, {
    a0: 98, a1: 262, nu: lod ? 5 : 10, nv: lod ? 1 : 2, R: R - 0.105, T: 0.09,
    top: lod ? [0.98, 1.06, 1.02, 1.04, 0.94, 0.98] : [1.00, 1.08, 1.04, 1.06, 1.02, 1.08, 1.04, 1.00, 1.06, 1.02, 0.94],
    bottom: lod ? [0.10, 0.06, 0.12, 0.08, 0.12, 0.10] : [0.10, 0.06, 0.12, 0.08, 0.12, 0.07, 0.11, 0.09, 0.13, 0.08, 0.11],
    outerColor: () => C.ironDark,
    innerColor: () => C.ironBack,
    topColor: () => C.rawMetal,
    bottomColor: () => C.ironDeep,
    sideColor: () => C.rawLight,
  });
  // inner rib visible in the top-right fracture
  curvedShell(asm, {
    a0: 112, a1: 122, nu: 2, nv: lod ? 1 : 2, R: R - 0.04, T: 0.09,
    top: [1.06, 1.02, 1.00], bottom: [0.12, 0.10, 0.12],
    outerColor: () => C.ironLight,
    innerColor: () => C.ironDark,
    topColor: () => C.rawLight,
    bottomColor: () => C.ironDeep,
    sideColor: () => C.rawMetal,
  });

  // brass seam band (lower) + second thin band higher (LOD0)
  seamBand(asm, { a0: 106, a1: 254, R, y: 0.44, h: 0.12, dr: 0.05, seg: lod ? 7 : 10 });
  if (!lod) seamBand(asm, { a0: 108, a1: 252, R, y: 0.70, h: 0.065, dr: 0.042, seg: 9, color: C.brassDark });
  const rivA = lod ? [125, 155, 185, 215, 242] : [118, 140, 162, 184, 206, 228, 246];
  rivA.forEach((a, i) => rivet(asm, a, 0.44, R + 0.052, 0.046, i % 2 ? C.brassLight : C.linen));
  if (!lod) {
    [130, 170, 210, 246].forEach((a) => rivet(asm, a, 0.70, R + 0.044, 0.034, C.brassLight));
  }

  // emblem (smaller, same 3-bar chevron)
  addEmblem(asm, {
    at: [0.02, 0.86, -R - 0.02], scale: 0.52, depth: 0.16,
    backing: [0.235, 0.185], backingColor: C.ironDark, redMark: true,
  });

  // bent corner (upper-left) — separate shell patch tilted out, attached at its lower edge
  const corner = new Part('corner');
  curvedShell(corner, {
    a0: 238, a1: 262, nu: lod ? 3 : 4, nv: 2, R: R + 0.005, T,
    top: lod ? [1.04, 0.98, 0.96, 0.90] : [1.06, 1.00, 1.02, 0.97, 0.90],
    bottom: [0.64, 0.66, 0.63, 0.65, 0.64],
    outerColor: () => C.iron,
    innerColor: () => C.ironBack,
    topColor: () => C.rawLight,
    bottomColor: () => C.ironDark,
    sideColor: () => C.rawMetal,
  });
  mergeXf(asm, corner, { pivot: [cyl(238, R, 0.64)[0], 0.64, cyl(238, R, 0.64)[2]], rot: [-22, 0, 8] });

  // 2 bolt stubs (smaller)
  boltStub(asm, { a: 134, y: 0.30, R, out: 0.13, seg: lod ? 4 : 5, torn: 0.04 });
  boltStub(asm, { a: 226, y: 0.94, R, out: 0.13, seg: lod ? 4 : 5, torn: 0.04 });

  // torn shards on the right top fracture (exposing inner layer)
  const shards = [
    { a: 128, poly: [[-0.13, 0], [0.11, 0], [0.05, 0.15], [-0.04, 0.26], [-0.11, 0.12]], depth: 0.10, col: C.rawLight },
    { a: 158, poly: [[-0.12, 0], [0.12, 0], [0.04, 0.13], [-0.03, 0.22], [-0.10, 0.10]], depth: 0.09, col: C.rawMetal },
  ];
  (lod ? shards.slice(0, 1) : shards).forEach((s) => {
    const u = (s.a - 104) / (256 - 104);
    shard(asm, {
      poly: s.poly, depth: s.depth, color: s.col,
      at: cyl(s.a, R - 0.035, topAt(topY, u) - 0.11), rot: [0, s.a, 0],
    });
  });

  // inner back rib + bracket
  const backAng = lod ? [122, 180, 238] : [120, 152, 180, 208, 240];
  asm.tube({
    points: backAng.map((a) => cyl(a, R - T - 0.025, 0.38)),
    radii: 0.045, seg: lod ? 4 : 5, phase: 45, color: C.ironDeep,
  });

  const p = new Part('boss_armor_plate_b');
  mergeXf(p, asm, { pivot: [0, 0.45, -0.4], rot: [5, 0, 2.5] });
  const info = normalizeParts([p], [1.6, 1.3, 0.8]);
  return { parts: [p], info };
}

// ===========================================================================
// 3. boss_armor_plate_c — 2.7 x 2.2 x 1.0 — crown/back plate, central ridge, medallion, side fracture
// ===========================================================================
function buildPlateC(lod) {
  const asm = new Part('plate_c_asm');
  const R = 1.90;
  const T = 0.17;
  const a0 = 132;
  const a1 = 222;
  // long jagged break descending on the left side (u -> 1)
  const topY = lod
    ? [1.92, 2.00, 1.96, 1.86, 1.56, 1.66, 1.42, 1.24, 1.30, 1.02]
    : [1.92, 2.00, 2.06, 2.00, 1.94, 1.66, 1.76, 1.90, 1.84, 1.58, 1.68, 1.52, 1.36, 1.46, 1.24, 1.10, 0.98];
  const botY = lod
    ? [0.08, 0.02, 0.10, 0.04, 0.11, 0.05, 0.12, 0.06, 0.02, 0.08]
    : [0.08, 0.02, 0.10, 0.05, 0.13, 0.07, 0.03, 0.11, 0.06, 0.12, 0.04, 0.09, 0.13, 0.06, 0.11, 0.04, 0.09];
  curvedShell(asm, {
    a0, a1, nu: lod ? 9 : 16, nv: lod ? 2 : 4, R, T, top: topY, bottom: botY,
    outerColor: tornOuter(topY, a0, a1, (c) => (c[1] > 1.5 ? C.ironLight : c[1] < 0.45 ? C.ironDark : C.iron)),
    innerColor: () => C.ironBack,
    topColor: (c) => (Math.round(c[0] * 20) % 2 === 0 ? C.rawLight : C.rawMetal),
    bottomColor: () => C.rawTeal,
    sideColor: (c) => (c[1] > 0.7 ? C.rawLight : C.rawMetal),
  });
  // inner layered shell extending further left (exposed layered metal at the fracture)
  curvedShell(asm, {
    a0: 132, a1: 234, nu: lod ? 6 : 12, nv: lod ? 1 : 2, R: R - 0.14, T: 0.11,
    top: lod ? [1.86, 1.90, 1.78, 1.52, 1.60, 1.34, 1.06] : [1.86, 1.92, 1.88, 1.78, 1.66, 1.74, 1.62, 1.46, 1.56, 1.38, 1.46, 1.22, 1.08],
    bottom: lod ? [0.14, 0.10, 0.16, 0.12, 0.16, 0.12, 0.16] : [0.14, 0.10, 0.15, 0.11, 0.17, 0.13, 0.10, 0.16, 0.12, 0.18, 0.13, 0.16, 0.12],
    outerColor: () => C.ironDark,
    innerColor: () => C.ironBack,
    topColor: () => C.rawMetal,
    bottomColor: () => C.ironDeep,
    sideColor: () => C.rawLight,
  });
  // raised central ridge (vertical curved spine on the front)
  curvedShell(asm, {
    a0: 171, a1: 189, nu: lod ? 2 : 4, nv: lod ? 2 : 3, R: R + 0.075, T: 0.13,
    top: lod ? [1.86, 1.92, 1.88] : [1.88, 1.94, 2.00, 1.94, 1.86],
    bottom: [0.10, 0.06, 0.09, 0.06, 0.10],
    outerColor: (c) => (c[1] > 1.6 ? C.ironLight : C.iron),
    innerColor: () => C.ironDark,
    topColor: () => C.rawLight,
    bottomColor: () => C.ironDeep,
    sideColor: () => C.ironLight,
  });

  // two brass seam bands (upper/lower) + 2 rivet rows
  seamBand(asm, { a0: 134, a1: 220, R, y: 1.42, h: 0.10, dr: 0.05, seg: lod ? 7 : 10 });
  seamBand(asm, { a0: 134, a1: 220, R, y: 0.46, h: 0.12, dr: 0.055, seg: lod ? 7 : 10 });
  const rowY = [0.46, 1.42];
  const rivRow = lod
    ? [[143, 165, 198, 214], [143, 168, 194, 214]]
    : [[139, 152, 165, 180, 195, 208, 217], [138, 151, 164, 178, 192, 205, 216]];
  rowY.forEach((y, r) => rivRow[r].forEach((a, i) => rivet(asm, a, y, R + (r === 0 ? 0.058 : 0.052), r === 0 ? 0.052 : 0.045, i % 2 ? C.brassLight : C.linen)));

  // brass medallion with emblem
  const medZ = -(R + 0.02);
  asm.lathe({
    profile: [[0, 0], [0.33, 0], [0.38, 0.035], [0.38, 0.075], [0.32, 0.105], [0, 0.105]],
    seg: lod ? 8 : 12, phase: 15, rot: [-90, 0, 0], at: [0, 1.10, medZ],
    color: ({ band }) => (band <= 1 ? C.brassDark : band === 2 ? C.brass : band === 3 ? C.brassLight : C.brassDark),
  });
  const medFront = medZ - 0.105;
  addEmblem(asm, { at: [0, 1.10, medFront - 0.02], scale: 0.46, depth: 0.06, backing: null, redMark: false, color: C.brassLight, mid: C.brassLight });
  // small red painted chevron under medallion
  asm.extrude({
    poly: [[-0.11, 0.04], [0, 0.10], [0.11, 0.04], [0.07, 0.00], [0, 0.045], [-0.07, 0.00]],
    depth: 0.06, bevel: 0, color: C.ember, at: [0, 0.70, -(R + 0.03)], rot: [0, 0, 0],
  });

  // medallion backing boss / boss plate
  curvedShell(asm, {
    a0: 164, a1: 196, nu: lod ? 2 : 4, nv: 1, R: R + 0.025, T: 0.07,
    top: [1.48, 1.50, 1.52, 1.50, 1.48], bottom: [0.72, 0.70, 0.68, 0.70, 0.72],
    outerColor: () => C.ironDark, innerColor: () => C.ironDark,
    topColor: () => C.rawMetal, bottomColor: () => C.ironDeep, sideColor: () => C.ironDark,
  });

  // broken hinge lugs along right edge + top
  const lugs = [
    { a: 136, y: 1.86, axis: 'v' },
    { a: 139, y: 0.92, axis: 'v' },
    { a: 176, y: 2.00, axis: 'h' },
  ];
  const lugList = lod ? lugs.slice(0, 2) : lugs;
  for (const lg of lugList) {
    const base = cyl(lg.a, R - 0.02, lg.y);
    if (lg.axis === 'v') {
      asm.box({ size: [0.16, 0.26, 0.20], at: [base[0] * 0.99, lg.y, base[2] * 0.99], rot: [0, lg.a, 0], bevel: 0.02, color: C.ironDark });
      asm.tube({
        points: [cyl(lg.a, R + 0.02, lg.y - 0.17), cyl(lg.a, R + 0.02, lg.y + 0.17)],
        radii: [0.095, 0.085], seg: lod ? 6 : 8, phase: 45, color: C.brass,
      });
      asm.tube({
        points: [cyl(lg.a, R + 0.02, lg.y - 0.18), cyl(lg.a, R + 0.02, lg.y - 0.27)],
        radii: [0.05, 0.035], seg: lod ? 4 : 6, phase: 45, color: C.rawMetal,
      });
    } else {
      asm.box({ size: [0.24, 0.18, 0.18], at: [base[0], lg.y - 0.06, base[2] + 0.02], bevel: 0.02, color: C.ironDark });
      asm.tube({
        points: [cyl(lg.a, R - 0.12, lg.y + 0.02), cyl(lg.a, R + 0.14, lg.y + 0.02)],
        radii: [0.10, 0.09], seg: lod ? 6 : 8, phase: 45, color: C.brass,
      });
      asm.tube({
        points: [cyl(lg.a, R + 0.12, lg.y + 0.02), cyl(lg.a, R + 0.22, lg.y + 0.03)],
        radii: [0.052, 0.034], seg: lod ? 4 : 6, phase: 45, color: C.rawMetal,
      });
    }
  }

  // jagged torn shards along the long left-side fracture (attached to the inner layer / outer edge)
  const sideShards = [
    { a: 224, y: 0.18, h: 0.34, depth: 0.13, col: C.rawMetal },
    { a: 227, y: 0.52, h: 0.44, depth: 0.13, col: C.rawLight },
    { a: 230, y: 0.84, h: 0.36, depth: 0.12, col: C.rawTeal },
  ];
  const usedSide = lod ? sideShards.slice(0, 2) : sideShards;
  usedSide.forEach((s, idx) => {
    const poly = [[-0.13 * s.h / 0.36, 0], [0.11 * s.h / 0.36, 0], [0.02, s.h * 0.55], [-0.05, s.h], [-0.11, s.h * 0.42]];
    shard(asm, {
      poly, depth: s.depth, color: s.col,
      at: cyl(s.a, R - 0.16, s.y), rot: [0, s.a, 6 + idx * 4],
    });
  });
  if (!lod) {
    // torn shard rising from the descending top-left break
    shard(asm, {
      poly: [[-0.12, 0], [0.11, 0], [0.04, 0.16], [-0.02, 0.30], [-0.10, 0.14]],
      depth: 0.11, color: C.rawLight,
      at: cyl(205, R - 0.05, topAt(topY, (205 - a0) / (a1 - a0)) - 0.13), rot: [0, 205, 0],
    });
    shard(asm, {
      poly: [[-0.11, 0], [0.12, 0], [0.05, 0.14], [-0.03, 0.24], [-0.09, 0.11]],
      depth: 0.11, color: C.rawMetal,
      at: cyl(152, R - 0.05, topAt(topY, (152 - a0) / (a1 - a0)) - 0.12), rot: [0, 152, 0],
    });
  }

  // back braces
  const backAng = lod ? [150, 186, 218] : [148, 170, 186, 204, 222];
  asm.tube({
    points: backAng.map((a) => cyl(a, R - T - 0.03, 1.02)),
    radii: 0.066, seg: lod ? 4 : 5, phase: 45, color: C.ironDeep,
  });
  if (!lod) {
    asm.tube({
      points: [cyl(155, R - T - 0.03, 0.52), cyl(158, R - T - 0.03, 1.52)],
      radii: 0.055, seg: 5, phase: 45, color: C.ironDeep,
    });
    asm.tube({
      points: [cyl(210, R - T - 0.03, 0.56), cyl(212, R - T - 0.03, 1.46)],
      radii: 0.055, seg: 5, phase: 45, color: C.ironDeep,
    });
  }

  const p = new Part('boss_armor_plate_c');
  mergeXf(p, asm, { pivot: [0, 1.0, -0.5], rot: [4, 0, -2] });
  const info = normalizeParts([p], [2.7, 2.2, 1.0]);
  return { parts: [p], info };
}

// ===========================================================================
// 4. trophy_colossus_core — 1.2 x 1.6 x 1.0 — stone plinth, broken cage ribs, ember core
// ===========================================================================
function buildTrophyAsset(lod) {
  const root = new Part('trophy_colossus_core');
  // --- stone plinth (two tiers) ---
  root.box({ size: [1.00, 0.26, 0.86], at: [0, 0.13, 0], bevel: lod ? 0 : 0.03, color: C.stone });
  root.box({ size: [0.84, 0.22, 0.70], at: [0, 0.37, 0], bevel: lod ? 0 : 0.025, color: C.stoneDark });
  root.box({ size: [0.72, 0.08, 0.58], at: [0, 0.51, 0], bevel: 0, color: C.stone });
  // chipped broken corner chunk on base (attached)
  root.extrude({
    poly: [[-0.10, 0], [0.14, 0.02], [0.10, 0.16], [-0.04, 0.22], [-0.14, 0.10]],
    depth: 0.30, bevel: 0, color: C.stoneLight, at: [0.47, 0.02, -0.28], rot: [0, 18, 0],
  });
  // brass corner clasps
  for (const [x, z] of [[-0.44, -0.36], [0.44, -0.36], [-0.44, 0.36], [0.44, 0.36]]) {
    root.box({ size: [0.10, 0.24, 0.10], at: [x, 0.13, z], bevel: lod ? 0 : 0.012, color: C.brassDark });
  }
  // brass plaque on the front of the base slab (faces -Z)
  const plaqueZ = -0.43 - 0.012;
  root.box({ size: [0.58, 0.19, 0.045], at: [0, 0.13, plaqueZ], bevel: lod ? 0 : 0.01, color: C.brass });
  if (!lod) {
    mergeXf(root, buildEmblem({ scale: 0.24, depth: 0.03, color: C.brassDark, mid: C.brassDark }), {
      at: [0, 0.185, plaqueZ - 0.018],
    });
    root.extrude({
      poly: [[0, 0.05], [0.045, 0], [0, -0.05], [-0.045, 0]], depth: 0.03, bevel: 0, color: C.brassDark,
      at: [0, 0.095, plaqueZ - 0.018],
    });
    for (const [x, y] of [[-0.25, 0.185], [0.25, 0.185], [-0.25, 0.075], [0.25, 0.075]]) {
      root.ico({ r: 0.022, detail: 0, at: [x, y, plaqueZ - 0.026], color: C.brassLight });
    }
  } else {
    root.box({ size: [0.34, 0.06, 0.03], at: [0, 0.15, plaqueZ - 0.02], bevel: 0, color: C.brassDark });
    root.box({ size: [0.10, 0.07, 0.03], at: [0, 0.09, plaqueZ - 0.02], bevel: 0, color: C.brassDark });
  }

  // --- iron cradle ring under the core ---
  root.ring({
    R: 0.30, seg: lod ? 8 : 12, at: [0, 0.55, 0],
    section: [[-0.045, -0.035], [0.055, -0.035], [0.055, 0.035], [-0.045, 0.035]],
    color: ({ side }) => (side === 1 ? C.iron : C.ironDark),
  });
  const claws = lod ? [0, 120, 240] : [0, 60, 140, 220, 300];
  for (const a of claws) {
    root.tube({
      points: [cyl(a, 0.33, 0.54), cyl(a, 0.31, 0.68), cyl(a, 0.24, 0.79)],
      radii: [0.055, 0.045, 0.03], seg: lod ? 4 : 5, phase: 45, color: C.ironDark,
    });
  }

  // --- broken iron cage ribs arching over core ---
  const ribDefs = [
    { a: 0, pts: [[0.43, 0.40], [0.47, 0.74], [0.45, 1.04], [0.39, 1.30], [0.29, 1.50]], r: [0.058, 0.054, 0.050, 0.044, 0.030] },
    { a: 70, pts: [[0.43, 0.40], [0.47, 0.72], [0.45, 0.98], [0.42, 1.14]], r: [0.058, 0.054, 0.046, 0.028] },
    { a: 140, pts: [[0.43, 0.40], [0.47, 0.74], [0.45, 1.02], [0.37, 1.28], [0.31, 1.39]], r: [0.058, 0.054, 0.048, 0.040, 0.024] },
    { a: 215, pts: [[0.43, 0.40], [0.47, 0.74], [0.60, 1.00], [0.57, 1.28], [0.45, 1.40]], r: [0.058, 0.054, 0.048, 0.040, 0.026] },
    { a: 285, pts: [[0.43, 0.40], [0.47, 0.76], [0.44, 1.06], [0.37, 1.30]], r: [0.058, 0.054, 0.046, 0.032] },
  ];
  ribDefs.forEach((rb, idx) => {
    let pts = rb.pts;
    let rad = rb.r;
    if (lod) {
      const keep = [0, 2, rb.pts.length - 1];
      pts = keep.map((k) => rb.pts[k]);
      rad = keep.map((k) => rb.r[k]);
    }
    root.tube({
      points: pts.map(([r, y]) => cyl(rb.a, r, y)),
      radii: rad, seg: lod ? 4 : 6, phase: 45, color: idx % 2 ? C.iron : C.ironDark,
    });
  });
  // broken cage hoop stubs
  root.ring({
    R: 0.40, a0: 286, a1: 360, seg: lod ? 3 : 5, at: [0, 1.30, 0],
    section: [[-0.032, -0.045], [0.032, -0.045], [0.032, 0.045], [-0.032, 0.045]],
    color: C.ironDark,
  });
  if (!lod) {
    root.ring({
      R: 0.41, a0: 6, a1: 62, seg: 4, at: [0, 1.16, 0],
      section: [[-0.03, -0.042], [0.03, -0.042], [0.03, 0.042], [-0.03, 0.042]],
      color: C.iron,
    });
  }

  // --- 2 chain stubs (3 links each) hanging from ribs ---
  const chainStub = (a, rAnchor, yTop) => {
    const seg = lod ? 4 : 5;
    root.ring({
      R: 0.078, seg: lod ? 4 : 5, at: cyl(a, rAnchor, yTop), rot: [90, a, 0],
      section: [[-0.020, -0.022], [0.020, -0.022], [0.020, 0.022], [-0.020, 0.022]],
      color: C.chain,
    });
    for (let k = 0; k < 3; k += 1) {
      const y = yTop - 0.02 - k * 0.090;
      const r = rAnchor + 0.012 + k * 0.014;
      root.ring({
        R: 0.064, seg, at: cyl(a, r, y), rot: [90, k % 2 ? a + 90 : a, 0],
        section: [[-0.018, -0.020], [0.018, -0.020], [0.018, 0.020], [-0.018, 0.020]],
        color: k % 2 ? C.chain : C.ironDeep,
      });
    }
  };
  chainStub(140, 0.47, 0.90);
  chainStub(285, 0.46, 0.88);

  // --- small ash rubble around base (scaled, grounded, overlapping plinth) ---
  const rocks = lod
    ? [[0.58, -0.34, 0.14, C.ash], [-0.60, -0.28, 0.12, C.ashDark], [0.44, 0.42, 0.12, C.ashLight]]
    : [[0.60, -0.34, 0.14, C.ash], [-0.62, -0.28, 0.12, C.ashDark], [0.46, 0.44, 0.12, C.ashLight], [-0.54, 0.40, 0.105, C.ashDark], [0.26, -0.48, 0.085, C.ashLight]];
  rocks.forEach(([x, z, rad, col], i) => {
    const rp = new Part('rock');
    rp.ico({
      r: 1, detail: 0, color: col,
      radius: (d) => 1 + 0.16 * Math.sin(d[0] * 4.1 + i * 1.7) * Math.cos(d[2] * 3.3 + i),
    });
    const rb = bounds([rp]);
    const sy = rad * 0.62;
    mergeXf(root, rp, {
      at: [x, sy - rb.min[1] * sy + 0.002, z], rot: [0, i * 47, 0], scale: [rad, sy, rad * 0.9],
    });
  });

  // --- emissive core child node 'emissive_slot' ---
  const coreCenter = [0, 0.94, 0];
  const core = new Part('emissive_slot', coreCenter);
  core.ico({
    r: 1, detail: lod ? 0 : 1, at: coreCenter, scale: [0.31, 0.35, 0.31],
    radius: (d) => 1 + 0.13 * Math.sin(d[0] * 5.1 + d[1] * 3.7) * Math.cos(d[2] * 4.3 + 0.6),
    color: ({ c }) => (c[1] > 0.95 ? C.glowHot : c[1] < 0.82 ? C.glowSeam : C.glowCore),
  });
  core.ring({
    R: 0.265, seg: lod ? 6 : 8, at: [0, 0.64, 0],
    section: [[-0.022, -0.032], [0.028, -0.032], [0.028, 0.032], [-0.022, 0.032]],
    color: ({ side }) => (side === 1 ? C.glowHot : C.glowSeam),
  });
  if (!lod) {
    core.ring({
      R: 0.275, seg: 8, at: [0, 0.98, 0], rot: [14, 0, 9],
      section: [[-0.016, -0.016], [0.022, -0.016], [0.022, 0.016], [-0.016, 0.016]],
      color: C.glowHot,
    });
  }

  const parts = [root, core];
  const info = normalizeParts(parts, [1.2, 1.6, 1.0]);
  return { parts, info };
}

// ===========================================================================
// Pack + sidecar
// ===========================================================================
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
    for (let k = i; k >= 0; k = parent[k]) { const v = nodes[k].translation ?? [0, 0, 0]; t[0] += v[0]; t[1] += v[1]; t[2] += v[2]; }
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
      for (let c = 0; c < 3; c += 1) {
        min[c] = Math.min(min[c], acc.min[c] + o[c]);
        max[c] = Math.max(max[c], acc.max[c] + o[c]);
      }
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
  const b0 = def.build(0);
  const b1 = def.build(1);
  // temporary report before packing
  const bb0 = bounds(b0.parts);
  const bb1 = bounds(b1.parts);
  const rawTris = (parts) => parts.reduce((s, p) => s + p.tris.length, 0);
  writeProp(raw0, def.name, b0.parts);
  writeProp(raw1, def.name, b1.parts);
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
    place: 'floor',
    solid: false,
    tris_lod0: s0.tris,
    tris_lod1: s1.tris,
    ...def.meta,
  };
  fs.writeFileSync(path.join(outDir, `${def.name}.json`), JSON.stringify(sidecar, null, 2) + '\n');
  console.log(`${def.name}: raw0_tris=${rawTris(b0.parts)} raw1_tris=${rawTris(b1.parts)} (${(rawTris(b1.parts) / rawTris(b0.parts) * 100).toFixed(1)}%) raw0_size=${bb0.size.map((v) => v.toFixed(2)).join('x')} raw1_size=${bb1.size.map((v) => v.toFixed(2)).join('x')}`);
  console.log(`  -> lod0=${s0.tris} lod1=${s1.tris} (${(s1.tris / s0.tris * 100).toFixed(1)}%) size=${s0.size.map((v) => v.toFixed(2)).join('x')} min_y=${s0.min[1].toFixed(3)} nodes=[${s0.nodes.join(',')}]`);
}

const META_BASE = {
  wave: 1,
  lane: 'W1-I',
  boss: 'ASHEN_COLOSSUS',
  theme: 'lair',
  tags: ['boss_gear', 'colossus_plates'],
};

const DEFS = [
  {
    name: 'boss_armor_plate_a',
    build: buildPlateA,
    meta: { ...META_BASE, aether_use: 'Shed Ashen Colossus shoulder-chest plate leaning on its broken lower edge as lair cover.' },
  },
  {
    name: 'boss_armor_plate_b',
    build: buildPlateB,
    meta: { ...META_BASE, aether_use: 'Shed Ashen Colossus mid armour plate propped on its fracture edge with a bent corner.' },
  },
  {
    name: 'boss_armor_plate_c',
    build: buildPlateC,
    meta: { ...META_BASE, aether_use: 'Shed Ashen Colossus crown-back plate standing as a tall riveted lair slab.' },
  },
  {
    name: 'trophy_colossus_core',
    build: buildTrophyAsset,
    meta: {
      ...META_BASE,
      emissive_slot: true,
      aether_use: 'Trophy of the Ashen Colossus ember core: a glowing crystal caged in broken iron ribs on a stone plinth.',
    },
  },
];

for (const def of DEFS) buildAsset(def);
