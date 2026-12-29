// build_wave1_colossus.mjs — deterministic generator for Wave 1 lane W1-H (lair_colossus).
// Ashen Colossus lair: chain, broken hull plate, cracked bronze chime, giant shackle.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds, DEG, basisY, norm, V } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');
const REPO = path.resolve(PIPE, '../../..');
const FOLDER = 'lair_colossus';
const RAW = path.join(REPO, '_work/generated_assets', FOLDER, 'raw');
const OUT = path.join(REPO, 'aether/assets/models/generated', FOLDER);

const { add, sub, mul, dot, cross, len } = V;

// ---- palette (all sat <= 0.62, glow <= 0.75, channels >= 0x22) ----
const C = {
  iron: '#395463',
  ironLight: '#526F82',
  ironMid: '#435C6D',
  ironDark: '#2E404D',
  ironDeep: '#26333D',
  rawSteel: '#718694',
  brass: '#B68B46',
  brassLight: '#C9A363',
  brassDark: '#8F6C38',
  bronze: '#AE8444',
  bronzeDark: '#7A5C32',
  bronzeLight: '#C29A55',
  patina: '#5F8678',
  patinaDark: '#4A6B62',
  stone: '#8A8172',
  stoneLight: '#A39A88',
  stoneMid: '#7C7567',
  stoneDark: '#6B6558',
  ash: '#9A9385',
  timber: '#6B4A32',
  timberDark: '#553A27',
  timberLight: '#86623F',
  linen: '#D9C9A8',
  linenDark: '#BFAF8E',
  rope: '#A89A7B',
  rust: '#A66745',
  rustDark: '#8A5638',
  crackDark: '#5A2E2A',
  ember: '#C25A4C',
  emberHot: '#D96C54',
  darkRed: '#7A3A32',
};

// ---------------- helpers ----------------
function rectSec(w, h) {
  return [[-w, -h], [w, -h], [w, h], [-w, h]];
}

function ngonSec(r, n, phaseDeg = 0) {
  return Array.from({ length: n }, (_, i) => {
    const a = phaseDeg * DEG + (i / n) * Math.PI * 2;
    return [r * Math.cos(a), r * Math.sin(a)];
  });
}

function transformPt(p, { rot = [0, 0, 0], at = [0, 0, 0], scale = [1, 1, 1] }) {
  let [x, y, z] = [p[0] * scale[0], p[1] * scale[1], p[2] * scale[2]];
  const [rx, ry, rz] = rot.map((d) => d * DEG);
  [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
  [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)];
  [x, z] = [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)];
  return [x + at[0], y + at[1], z + at[2]];
}

function mapPart(part, fn) {
  for (const t of part.tris) t.v = t.v.map(fn);
  return part;
}

function appendPart(dst, src, fn = (p) => p) {
  for (const t of src.tris) dst.tris.push({ v: t.v.map(fn), c: t.c });
  return dst;
}

function forkPart(part) {
  return { name: part.name, pivot: part.pivot, tris: part.tris.map((t) => ({ v: t.v.map((p) => [...p]), c: t.c })) };
}

function shiftParts(parts, { ground = true, centerX = true, centerZ = true } = {}) {
  const b = bounds(parts);
  const dx = centerX ? -(b.min[0] + b.max[0]) / 2 : 0;
  const dz = centerZ ? -(b.min[2] + b.max[2]) / 2 : 0;
  const dy = ground ? -b.min[1] : 0;
  for (const part of parts) {
    for (const t of part.tris) t.v = t.v.map((v) => [v[0] + dx, v[1] + dy, v[2] + dz]);
  }
  return bounds(parts);
}

/**
 * Chunky chain link as an elongated oval ring.
 * center: [x,y,z]; dir: long-axis direction (array or [dx,dy,dz]).
 */
function ringLink(part, {
  center, dir, upright = true, len: linkLen = 1.16, height = 0.69, width = 0.72,
  bar = 0.092, R = 0.36, seg = 12, secN = 8, color, baseCol = C.iron,
  accent = null, deform = null, refUp = [0, 1, 0],
}) {
  const outer = R + bar;
  const tmp = new Part('link');
  const d = norm(dir);
  let bx; let by; let bz; let scale;
  if (upright) {
    bx = d;
    let ref = refUp;
    if (Math.abs(dot(bx, ref)) > 0.85) ref = [0, 0, 1];
    let proj = sub(ref, mul(bx, dot(ref, bx)));
    bz = len(proj) > 1e-4 ? norm(proj) : [0, 1, 0];
    by = cross(bz, bx);
    scale = [linkLen / (2 * outer), 1, height / (2 * outer)];
  } else {
    bx = norm([d[0], 0, d[2]]);
    by = [0, 1, 0];
    bz = cross(bx, by);
    scale = [linkLen / (2 * outer), 1, width / (2 * outer)];
  }
  const sec = secN === 4 ? rectSec(bar * 0.9, bar * 0.9) : ngonSec(bar, secN, 22.5);
  tmp.ring({
    R, section: sec, seg, phase: 0,
    basis: [bx, by, bz], scale,
    color: ({ c, seg: segIdx, side }) => {
      if (segIdx === -1) return C.rawSteel;
      const rad = Math.hypot(c[0], c[2]);
      const ang = Math.atan2(c[0], c[2]);
      if (rad > R + bar * 0.45) {
        if (accent && Math.sin(ang * 2 + 0.6) > 0.35) return accent;
        return baseCol === C.iron ? C.ironMid : baseCol;
      }
      if (rad < R - bar * 0.45) return C.ironDeep;
      if (side === 3 || side === 4) return baseCol;
      return C.ironDark;
    },
  });
  if (deform) for (const t of tmp.tris) t.v = t.v.map((v) => deform(v, bx));
  for (const t of tmp.tris) {
    part.tris.push({
      v: t.v.map((v) => [v[0] + center[0], v[1] + center[1], v[2] + center[2]]),
      c: t.c,
    });
  }
}

function rockIco(part, { at, r = 1, detail = 0, scale = [1, 1, 1], rot = [0, 0, 0], floor = -0.55, base = C.stone, dark = C.stoneDark, light = C.stoneLight, seed = 0 }) {
  part.ico({
    r, detail, at, scale, rot, floor,
    radius: (d) => 1 + 0.08 * Math.sin(d[0] * 5.1 + seed) + 0.06 * Math.cos(d[2] * 4.3 - seed * 0.7),
    color: ({ n, c }) => {
      if (n[1] < -0.25) return dark;
      if (n[1] > 0.45) return light;
      return Math.sin(c[0] * 3.3 + c[2] * 2.7 + seed) > 0.35 ? base : dark;
    },
  });
}

// ===========================================================================
// 1. lair_colossus_chain — 7.0 x 0.7 x 1.8
// ===========================================================================
function buildChain(lod) {
  const p = new Part('lair_colossus_chain');
  const seg = lod ? 8 : 12;
  const secN = lod ? 6 : 8;
  const bar = 0.092;
  const linkLen = 1.16;
  const linkH = 0.69;
  // 6 links in a lazy S-curve
  const centers = [
    [-2.20, -0.46],
    [-1.32, -0.62],
    [-0.44, -0.36],
    [0.44, 0.14],
    [1.32, 0.56],
    [2.20, 0.40],
  ];
  const leftAnchor = [-3.05, -0.42];
  const rightEye = [2.75, 0.36];
  const dirs = centers.map((c, i) => {
    const prev = i === 0 ? leftAnchor : centers[i - 1];
    const next = i === centers.length - 1 ? rightEye : centers[i + 1];
    const dx = next[0] - prev[0];
    const dz = next[1] - prev[1];
    return [dx, 0, dz];
  });
  const linkCols = [C.iron, C.ironMid, C.ironDark, C.ironMid, C.iron, C.ironMid];
  const accents = [null, C.rustDark, null, C.rustDark, null, null];

  centers.forEach((c, i) => {
    const upright = i % 2 === 1;
    const cy = upright ? linkH / 2 : bar * 0.92 + 0.006;
    const bent = i === 3;
    let deform = null;
    if (bent) {
      const d = norm(dirs[i]);
      const L = linkLen;
      const ang = 28 * DEG;
      deform = (v) => {
        const u = v[0] * d[0] + v[2] * d[2];
        const t = Math.max(0, Math.min(1, (u / L + 0.5 - 0.52) / 0.44));
        const th = ang * t;
        const p0 = [d[0] * 0.08, 0, d[2] * 0.08];
        const rx = v[0] - p0[0];
        const rz = v[2] - p0[2];
        const c = Math.cos(th); const s = Math.sin(th);
        return [p0[0] + rx * c + rz * s, v[1], p0[2] - rx * s + rz * c];
      };
    }
    ringLink(p, {
      center: [c[0], cy, c[1]], dir: dirs[i], upright,
      len: linkLen, height: linkH, width: 0.70,
      bar, seg, secN, baseCol: linkCols[i], accent: accents[i], deform,
    });
  });

  // ---- left end: broken iron staple block ----
  const bx = -3.18; const bz = -0.42;
  p.box({ size: [0.84, 0.58, 0.84], at: [bx, 0.29, bz], bevel: lod ? 0.03 : 0.055, color: C.ironMid });
  if (!lod) {
    p.box({ size: [0.86, 0.09, 0.86], at: [bx, 0.19, bz], bevel: 0, color: C.ironDark });
    p.box({ size: [0.86, 0.08, 0.86], at: [bx, 0.46, bz], bevel: 0, color: C.ironDark });
  }
  p.box({ size: [0.50, 0.17, 0.54], at: [bx + 0.07, 0.635, bz - 0.03], bevel: lod ? 0 : 0.035, color: C.ironDark, rot: [0, 8, 0] });
  // snapped top jag chunks (keep top <= 0.72)
  p.box({ size: [0.22, 0.14, 0.26], at: [bx - 0.16, 0.61, bz + 0.16], bevel: 0, color: C.iron, rot: [10, 20, 8] });
  if (!lod) {
    p.box({ size: [0.18, 0.10, 0.20], at: [bx + 0.24, 0.58, bz - 0.28], bevel: 0, color: C.rawSteel, rot: [-8, 30, 14] });
  }
  // staple collar plate on right face + vertical staple loop through first link
  p.box({ size: [0.09, 0.34, 0.44], at: [bx + 0.42, 0.27, bz], bevel: 0, color: C.ironDark });
  {
    const staple = new Part('staple');
    staple.ring({
      R: 0.155, section: rectSec(0.058, 0.062), seg: lod ? 6 : 9,
      rot: [90, 0, 0], at: [bx + 0.56, 0.23, bz],
      color: ({ side }) => (side === 1 ? C.ironLight : C.ironDark),
    });
    appendPart(p, staple);
  }
  // rivets on block front (-Z)
  const rivetN = lod ? 4 : 6;
  for (let i = 0; i < rivetN; i += 1) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const rx = bx + (col === 0 ? -0.22 : 0.22);
    const ry = 0.18 + row * 0.16;
    p.ico({ r: 0.042, detail: 0, at: [rx, ry, bz - 0.415], scale: [1, 1, 0.55], color: i % 3 === 0 ? C.brassDark : C.ironLight });
  }

  // ---- right end: snapped shackle eye lying hooked to last link ----
  const ex = 2.75; const ez = 0.36;
  {
    const eye = new Part('eye');
    const R = 0.27; const eb = 0.085;
    const sec = lod ? rectSec(eb * 0.92, eb * 0.88) : ngonSec(eb, 6, 30);
    eye.ring({
      R, section: sec, seg: lod ? 9 : 13, a0: 130, a1: 410,
      at: [ex, 0.105, ez],
      color: ({ seg: s, side, c }) => {
        if (s === -1) return C.rawSteel;
        const rad = Math.hypot(c[0], c[2]);
        if (rad > R + eb * 0.4) return Math.sin(c[0] * 7 + c[2] * 5) > 0.5 ? C.rustDark : C.ironMid;
        return rad < R - eb * 0.4 ? C.ironDeep : C.ironDark;
      },
    });
    // second layered broken eye stub (offset vertical) for chunkier silhouette
    eye.ring({
      R: 0.21, section: rectSec(0.05, 0.075), seg: lod ? 6 : 8, a0: 150, a1: 390,
      rot: [90, 0, 0], at: [ex + 0.02, 0.30, ez],
      color: ({ seg: s }) => (s === -1 ? C.rawSteel : C.ironDark),
    });
    appendPart(p, eye);
  }
  // eye broken shards
  p.box({ size: [0.14, 0.18, 0.20], at: [ex + 0.10, 0.16, ez - 0.33], bevel: 0, color: C.ironMid, rot: [18, 25, -12] });
  if (!lod) {
    p.box({ size: [0.10, 0.14, 0.16], at: [ex + 0.16, 0.14, ez + 0.30], bevel: 0, color: C.rawSteel, rot: [-20, 15, 16] });
  }

  // ground ash/rubble bits under the run
  rockIco(p, { at: [-1.62, 0.055, -0.34], detail: 0, scale: [0.22, 0.075, 0.18], floor: -0.5, base: C.stoneDark, dark: C.stoneDark, light: C.stone, seed: 1 });
  rockIco(p, { at: [0.02, 0.06, 0.18], detail: 0, scale: [0.20, 0.08, 0.16], floor: -0.5, base: C.stone, dark: C.stoneDark, light: C.stoneLight, seed: 2 });
  rockIco(p, { at: [1.72, 0.055, 0.14], detail: 0, scale: [0.24, 0.075, 0.18], floor: -0.5, base: C.stoneDark, dark: C.stoneDark, light: C.stone, seed: 3 });
  if (!lod) {
    rockIco(p, { at: [-0.80, 0.05, -0.05], detail: 0, scale: [0.18, 0.065, 0.15], floor: -0.5, base: C.stone, dark: C.stoneDark, light: C.stoneLight, seed: 4 });
    rockIco(p, { at: [2.30, 0.06, 0.74], detail: 0, scale: [0.16, 0.07, 0.14], floor: -0.5, base: C.ironDark, dark: C.ironDeep, light: C.ironMid, seed: 5 });
  }
  shiftParts([p], { ground: true, centerX: true, centerZ: true });
  return { parts: [p], solid: true };
}

// ===========================================================================
// 2. lair_colossus_broken_plate — 4.5 x 2.2 x 2.8
// ===========================================================================
function buildBrokenPlate(lod) {
  const p = new Part('lair_colossus_broken_plate');
  const gp = {
    A: 2.48, thetaMax: 0.98, sag: 0.62,
    L: 2.44, tilt: 26 * DEG, baseY: 0.09, baseZ: -0.20, thick: 0.24,
  };
  const Rz = gp.sag / (1 - Math.cos(gp.thetaMax));
  const st = Math.sin(gp.tilt); const ct = Math.cos(gp.tilt);

  function surf(u, vf, off = 0) {
    const th = u * gp.thetaMax;
    const v = vf * gp.L;
    const x0 = gp.A * Math.sin(th);
    const y0 = gp.baseY + v * ct;
    const z0 = gp.baseZ + v * st + Rz * (1 - Math.cos(th));
    // normal (outward: up/forward)
    let n = [Rz * Math.sin(th) * ct, gp.A * Math.cos(th) * st, -gp.A * Math.cos(th) * ct];
    n = norm(n);
    return [x0 + n[0] * off, y0 + n[1] * off, z0 + n[2] * off];
  }

  // column u and jagged top profile (3 main teeth)
  const cols = lod
    ? [
      [-1.0, 0.74], [-0.78, 0.86], [-0.60, 1.00], [-0.30, 0.84], [0.02, 1.02],
      [0.30, 0.84], [0.64, 0.98], [0.84, 0.80], [1.0, 0.66],
    ]
    : [
      [-1.0, 0.72], [-0.84, 0.82], [-0.68, 0.92], [-0.58, 1.00], [-0.44, 0.84], [-0.20, 0.90],
      [0.02, 1.02], [0.20, 0.84], [0.42, 0.88], [0.64, 0.98], [0.82, 0.80], [0.92, 0.72], [1.0, 0.64],
    ];
  const rowsFrac = lod ? [0, 0.30, 0.64, 1.0] : [0, 0.22, 0.44, 0.64, 0.84, 1.0];
  const nc = cols.length; const nr = rowsFrac.length;
  const O = []; const I = [];
  for (let r = 0; r < nr; r += 1) {
    O.push([]); I.push([]);
    for (let c = 0; c < nc; c += 1) {
      const [u, top] = cols[c];
      const vf = rowsFrac[r] * top;
      O[r].push(surf(u, vf, 0));
      I[r].push(surf(u, vf, -gp.thick));
    }
  }
  const tris = []; const tcols = [];
  const pushT = (a, b, c, col) => { tris.push([a, b, c]); tcols.push(col); };
  const outerCol = (r, c, colIdx) => {
    const [u, top] = cols[colIdx];
    const vf = (rowsFrac[r] + rowsFrac[Math.min(r + 1, nr - 1)]) / 2 * top;
    const y = gp.baseY + vf * gp.L * ct;
    if (r >= nr - 2) return colIdx % 2 === 0 ? C.ironMid : C.iron;
    if (Math.sin(u * 5.4 + y * 1.9) > 0.84) return C.patinaDark;
    if (r === 0) return C.ironDeep;
    if (y < 0.75) return C.ironDark;
    if (y < 1.35) return (Math.sin(u * 4.2 + y * 2.1) > 0.55) ? C.ironDark : C.iron;
    return (Math.sin(y * 2.6 - u * 1.8) > 0.4) ? C.ironMid : C.iron;
  };
  // outer surface
  for (let r = 0; r + 1 < nr; r += 1) {
    for (let c = 0; c + 1 < nc; c += 1) {
      const col = outerCol(r, c, c);
      pushT(O[r][c], O[r + 1][c], O[r + 1][c + 1], col);
      pushT(O[r][c], O[r + 1][c + 1], O[r][c + 1], outerCol(r, c, c + 1));
    }
  }
  // inner surface (reverse winding, dark)
  for (let r = 0; r + 1 < nr; r += 1) {
    for (let c = 0; c + 1 < nc; c += 1) {
      const col = r === 0 ? C.ironDeep : C.ironDark;
      pushT(I[r][c], I[r][c + 1], I[r + 1][c + 1], col);
      pushT(I[r][c], I[r + 1][c + 1], I[r + 1][c], col);
    }
  }
  // rim walls
  for (let c = 0; c + 1 < nc; c += 1) {
    // top edge (r = nr-1) fractured bright
    const colT = c % 3 === 0 ? C.rawSteel : C.ironLight;
    pushT(O[nr - 1][c], I[nr - 1][c], I[nr - 1][c + 1], colT);
    pushT(O[nr - 1][c], I[nr - 1][c + 1], O[nr - 1][c + 1], colT);
    // bottom edge
    pushT(O[0][c], O[0][c + 1], I[0][c + 1], C.ironDeep);
    pushT(O[0][c], I[0][c + 1], I[0][c], C.ironDeep);
  }
  for (let r = 0; r + 1 < nr; r += 1) {
    // right edge (c = nc-1)
    pushT(O[r][nc - 1], O[r + 1][nc - 1], I[r + 1][nc - 1], C.ironLight);
    pushT(O[r][nc - 1], I[r + 1][nc - 1], I[r][nc - 1], C.ironLight);
    // left edge (c = 0)
    pushT(O[r][0], I[r][0], I[r + 1][0], C.ironLight);
    pushT(O[r][0], I[r + 1][0], O[r + 1][0], C.ironLight);
  }
  // solid() colors by live triangle index; no degenerate tris expected in grid
  p.solid(tris, ({ i }) => tcols[i], {}, 'hull');

  // ---- brass seam band (curved strip slightly proud) ----
  {
    const bPart = new Part('seam');
    const bc = lod ? 8 : 12;
    const v0 = 0.295 * gp.L; const v1 = 0.375 * gp.L;
    const off0 = 0.022; const off1 = 0.088;
    const colsB = [];
    for (let i = 0; i < bc; i += 1) {
      const u = -0.97 + (1.94 * i) / (bc - 1);
      const th = u * gp.thetaMax;
      const pAt = (v, off) => {
        const x0 = gp.A * Math.sin(th);
        const y0 = gp.baseY + v * ct;
        const z0 = gp.baseZ + v * st + Rz * (1 - Math.cos(th));
        let n = [Rz * Math.sin(th) * ct, gp.A * Math.cos(th) * st, -gp.A * Math.cos(th) * ct];
        n = norm(n);
        return [x0 + n[0] * off, y0 + n[1] * off, z0 + n[2] * off];
      };
      colsB.push({
        o0: pAt(v0, off0), o1: pAt(v0, off1),
        t0: pAt(v1, off0), t1: pAt(v1, off1),
      });
    }
    const bt = []; const bc2 = [];
    const pt = (a, b, c, col) => { bt.push([a, b, c]); bc2.push(col); };
    for (let i = 0; i + 1 < bc; i += 1) {
      const A0 = colsB[i]; const B0 = colsB[i + 1];
      const col = i % 2 === 0 ? C.brass : C.bronze;
      // outer face (off1): order along v then u
      pt(A0.o1, A0.t1, B0.t1, col);
      pt(A0.o1, B0.t1, B0.o1, col);
      // inner hidden face
      pt(A0.o0, B0.o0, B0.t0, C.bronzeDark);
      pt(A0.o0, B0.t0, A0.t0, C.bronzeDark);
      // top edge (v1)
      pt(A0.t1, A0.t0, B0.t0, C.brassDark);
      pt(A0.t1, B0.t0, B0.t1, C.brassDark);
      // bottom edge (v0)
      pt(A0.o1, B0.o1, B0.o0, C.brassDark);
      pt(A0.o1, B0.o0, A0.o0, C.brassDark);
    }
    // end caps (match hull edge winding)
    const cL = colsB[0]; const cR = colsB[bc - 1];
    pt(cL.o1, cL.o0, cL.t0, C.brassDark); pt(cL.o1, cL.t0, cL.t1, C.brassDark);
    pt(cR.o1, cR.t1, cR.t0, C.brassDark); pt(cR.o1, cR.t0, cR.o0, C.brassDark);
    bPart.solid(bt, ({ i }) => bc2[i], {}, 'band');
    appendPart(p, bPart);
  }

  // ---- longitudinal reinforcing ribs (curved strips) ----
  const ribU = lod ? [-0.42, 0.38] : [-0.48, -0.12, 0.38];
  for (const ru of ribU) {
    const rPart = new Part('rib');
    const nSeg = lod ? 4 : 6;
    const du = 0.055;
    const rows2 = [];
    for (let i = 0; i <= nSeg; i += 1) {
      const vf = 0.06 + (0.74 * i) / nSeg;
      rows2.push(vf);
    }
    const rt = []; const rc = [];
    const pr = (a, b, c, col) => { rt.push([a, b, c]); rc.push(col); };
    for (let i = 0; i < nSeg; i += 1) {
      const va = rows2[i]; const vb = rows2[i + 1];
      const a0 = surf(ru - du, va, 0.005); const a1 = surf(ru - du, va, 0.075);
      const b0 = surf(ru + du, va, 0.005); const b1 = surf(ru + du, va, 0.075);
      const c0 = surf(ru - du, vb, 0.005); const c1 = surf(ru - du, vb, 0.075);
      const d0 = surf(ru + du, vb, 0.005); const d1 = surf(ru + du, vb, 0.075);
      const col = i % 2 ? C.ironLight : C.ironMid;
      pr(a1, c1, d1, col); pr(a1, d1, b1, col);
      pr(a0, b0, d0, C.ironDark); pr(a0, d0, c0, C.ironDark);
      // side edges along u
      pr(a1, a0, c0, C.iron); pr(a1, c0, c1, C.iron);
      pr(b1, d1, d0, C.iron); pr(b1, d0, b0, C.iron);
      if (i === 0) {
        pr(a1, b1, b0, C.ironDark); pr(a1, b0, a0, C.ironDark);
      }
      if (i === nSeg - 1) {
        pr(c1, c0, d0, C.ironDark); pr(c1, d0, d1, C.ironDark);
      }
    }
    rPart.solid(rt, ({ i }) => rc[i], {}, 'rib');
    appendPart(p, rPart);
  }

  // ---- rivet rows ----
  const rivetUs = lod
    ? [-0.86, -0.58, -0.22, 0.16, 0.54, 0.86]
    : [-0.90, -0.72, -0.54, -0.36, -0.18, 0.0, 0.18, 0.36, 0.54, 0.72, 0.90];
  const rivetRows = [[0.46, 0.24 * gp.L / gp.L], [0.24, 0.0], [0.62, 0.0]];
  void rivetRows;
  for (const [rf, vfAbs] of [[0.20, null], [0.52, null]]) {
    for (const u of rivetUs) {
      const pos = surf(u, rf, 0.028);
      p.ico({
        r: 0.058, detail: 0, at: pos, scale: [1, 1, 0.7],
        color: rf > 0.4 ? C.ironDark : C.ironLight,
      });
    }
  }
  // seam band rivets
  for (const u of (lod ? [-0.8, -0.4, 0, 0.4, 0.8] : [-0.88, -0.6, -0.3, 0, 0.3, 0.6, 0.88])) {
    p.ico({ r: 0.042, detail: 0, at: surf(u, 0.335, 0.10), scale: [1, 1, 0.7], color: C.brassDark });
  }

  // ---- torn hinge stub on left edge ----
  {
    const hinge = new Part('hinge');
    const th = -0.86 * gp.thetaMax; const vh = 0.31 * gp.L;
    const hx = gp.A * Math.sin(th) - 0.02;
    const hy = gp.baseY + vh * ct;
    const hz = gp.baseZ + vh * st + Rz * (1 - Math.cos(th)) - 0.06;
    // barrel (cylinder along tilted vertical)
    hinge.tube({
      points: [[hx - 0.10, hy - 0.34, hz + 0.12], [hx - 0.10, hy + 0.32, hz + 0.27]],
      radii: [0.235, 0.225], seg: lod ? 6 : 10, phase: 45, color: C.ironDark,
    });
    // brass pin caps
    hinge.ico({ r: 0.135, detail: 0, at: [hx - 0.10, hy - 0.35, hz + 0.11], scale: [1, 0.75, 1], color: C.brassDark });
    if (!lod) hinge.ico({ r: 0.135, detail: 0, at: [hx - 0.10, hy + 0.34, hz + 0.285], scale: [1, 0.75, 1], color: C.brassDark });
    // straps to hull
    hinge.box({ size: [0.64, 0.22, 0.46], at: [hx + 0.26, hy - 0.14, hz + 0.02], bevel: lod ? 0 : 0.035, color: C.ironMid, rot: [12, 0, 6] });
    if (!lod) hinge.box({ size: [0.58, 0.20, 0.44], at: [hx + 0.28, hy + 0.18, hz + 0.12], bevel: 0.03, color: C.iron, rot: [-14, 0, -4] });
    // torn jagged flange sticking out left
    const flangePoly = [[-0.30, -0.18], [-0.10, -0.24], [0.12, -0.11], [0.16, 0.13], [-0.04, 0.07], [-0.17, 0.22], [-0.33, 0.07]];
    hinge.extrude({
      poly: flangePoly, depth: 0.28, bevel: lod ? 0 : 0.022,
      at: [hx - 0.18, hy - 0.07, hz + 0.08], rot: [0, 12, 8], color: C.ironMid,
    });
    appendPart(p, hinge);
  }

  // ---- ash / stone mound and rubble ----
  const mom = new Part('mound');
  rockIco(mom, { at: [0.08, 0.30, -0.44], detail: 1, scale: [1.72, 0.52, 0.78], floor: -0.52, base: C.stoneMid, dark: C.stoneDark, light: C.stone, seed: 0.3 });
  rockIco(mom, { at: [-1.00, 0.20, 0.05], detail: 1, scale: [0.82, 0.38, 0.74], floor: -0.5, base: C.stoneMid, dark: C.stoneDark, light: C.stone, seed: 1.7 });
  if (!lod) {
    rockIco(mom, { at: [1.02, 0.22, 0.10], detail: 1, scale: [0.84, 0.40, 0.76], floor: -0.52, base: C.stoneMid, dark: C.stoneDark, light: C.stone, seed: 2.6 });
  } else {
    rockIco(mom, { at: [1.00, 0.20, 0.10], detail: 0, scale: [0.80, 0.38, 0.72], floor: -0.5, base: C.stoneMid, dark: C.stoneDark, light: C.stone, seed: 2.6 });
  }
  // rubble at base front + sides
  rockIco(mom, { at: [-0.62, 0.13, -0.88], detail: 0, scale: [0.40, 0.24, 0.32], floor: -0.5, base: C.stone, dark: C.stoneDark, light: C.stoneLight, seed: 3.1 });
  rockIco(mom, { at: [0.66, 0.12, -0.94], detail: 0, scale: [0.34, 0.22, 0.28], floor: -0.5, base: C.stone, dark: C.stoneDark, light: C.stoneLight, seed: 4.2 });
  rockIco(mom, { at: [1.58, 0.14, -0.46], detail: 0, scale: [0.28, 0.22, 0.28], floor: -0.5, base: C.stone, dark: C.stoneDark, light: C.stoneLight, seed: 5.0 });
  if (!lod) {
    rockIco(mom, { at: [-1.58, 0.14, -0.44], detail: 0, scale: [0.30, 0.26, 0.30], floor: -0.5, base: C.stoneMid, dark: C.stoneDark, light: C.stone, seed: 6.1 });
    rockIco(mom, { at: [0.20, 0.11, -1.00], detail: 0, scale: [0.26, 0.18, 0.22], floor: -0.5, base: C.stone, dark: C.stoneDark, light: C.stoneLight, seed: 7.3 });
    rockIco(mom, { at: [-1.02, 0.11, -0.80], detail: 0, scale: [0.24, 0.17, 0.20], floor: -0.5, base: C.stone, dark: C.stoneDark, light: C.stoneLight, seed: 8.4 });
  }
  // broken chipped plate chunks lying in rubble
  mom.box({ size: [0.46, 0.10, 0.34], at: [-0.30, 0.40, -0.76], bevel: 0, color: C.ironMid, rot: [18, 22, -10] });
  if (!lod) {
    mom.box({ size: [0.34, 0.09, 0.26], at: [0.92, 0.34, -0.74], bevel: 0, color: C.ironDark, rot: [-12, -18, 14] });
  }
  appendPart(p, mom);
  // rear angled support struts (grounded tripod silhouette)
  const gus = new Part('gusset');
  gus.box({ size: [0.18, 1.32, 0.20], at: [0.05, 0.65, 0.86], bevel: lod ? 0 : 0.03, color: C.ironDark, rot: [-22, 0, 3] });
  if (!lod) gus.box({ size: [0.16, 1.16, 0.18], at: [-1.08, 0.53, 0.88], bevel: 0.025, color: C.ironDark, rot: [-25, 8, -8] });
  appendPart(p, gus);
  // inner cross straps on the back face (break up the back wall)
  {
    const back = new Part('backstraps');
    const strapRows = lod ? [0.34, 0.64] : [0.26, 0.46, 0.66];
    for (const vf of strapRows) {
      for (const [u0, u1] of [[-0.86, -0.30], [-0.30, 0.30], [0.30, 0.86]]) {
        const a = surf(u0, vf, -gp.thick - 0.035);
        const b = surf(u1, vf, -gp.thick - 0.035);
        const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
        const dir = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
        const Ls = len(dir);
        const uMid = (u0 + u1) / 2;
        const thM = uMid * gp.thetaMax;
        let nn = [Rz * Math.sin(thM) * ct, gp.A * Math.cos(thM) * st, -gp.A * Math.cos(thM) * ct];
        nn = norm(nn);
        const bx = norm(dir);
        const bz = norm(mul(nn, -1));
        const by = cross(bz, bx);
        back.box({
          size: [Ls, 0.13, 0.075], at: mid, basis: [bx, by, bz],
          color: vf < 0.4 ? C.iron : C.ironDark,
        });
      }
    }
    appendPart(p, back);
  }

  shiftParts([p], { ground: true, centerX: true, centerZ: true });
  return { parts: [p], solid: true };
}

// ===========================================================================
// 3. lair_colossus_chime — 2.8 x 3.8 x 2.0, emissive_slot
// ===========================================================================
function bellOuterR(y) {
  const prof = [
    [0, 3.16], [0.10, 3.145], [0.20, 3.11], [0.29, 3.05], [0.38, 2.97], [0.47, 2.85],
    [0.55, 2.70], [0.61, 2.53], [0.66, 2.34], [0.70, 2.14], [0.735, 1.94], [0.765, 1.74],
    [0.79, 1.56], [0.81, 1.48],
  ];
  for (let i = prof.length - 2; i >= 0; i -= 1) {
    const [r0, y0] = prof[i]; const [r1, y1] = prof[i + 1];
    if (y <= y0 && y >= y1) {
      const t = (y - y1) / (y0 - y1);
      return r1 + (r0 - r1) * t;
    }
  }
  return y > 3.16 ? 0 : 0.81;
}

function buildChime(lod) {
  const p = new Part('lair_colossus_chime');
  const em = new Part('emissive_slot', [0, 1.7, -0.5]);

  // ---- timber frame: skids, posts, crossbeam ----
  for (const sx of [-1, 1]) {
    const x = sx * 1.14;
    // skid
    p.box({ size: [0.24, 0.16, 1.86], at: [x, 0.08, 0], bevel: lod ? 0 : 0.025, color: C.timberDark });
    // iron skid caps + straps
    for (const sz of [-1, 1]) {
      p.box({ size: [0.27, 0.19, 0.10], at: [x, 0.095, sz * 0.91], bevel: 0, color: C.ironDark });
    }
    if (!lod) {
      for (const sz of [-1, 1]) p.box({ size: [0.265, 0.18, 0.085], at: [x, 0.09, sz * 0.45], bevel: 0, color: C.ironMid });
    }
    // post
    p.box({ size: [0.28, 3.32, 0.28], at: [x, 1.82, 0], bevel: lod ? 0 : 0.03, color: C.timber, rot: [0, 0, sx * 0.8] });
    // iron shoe + bands
    p.box({ size: [0.34, 0.12, 0.36], at: [x, 0.22, 0], bevel: lod ? 0 : 0.02, color: C.ironDark });
    p.box({ size: [0.32, 0.09, 0.32], at: [x, 0.72, 0], bevel: 0, color: C.ironDark });
    p.box({ size: [0.315, 0.08, 0.315], at: [x, 2.62, 0], bevel: 0, color: C.ironDark });
    // iron corner plate where post meets crossbeam
    p.box({ size: [0.40, 0.15, 0.42], at: [x, 3.34, 0], bevel: 0, color: C.ironDark });
    p.ico({ r: 0.04, detail: 0, at: [x, 3.34, -0.225], scale: [1, 1, 0.6], color: C.brassDark });
    // lower braces front/back
    for (const sz of [-1, 1]) {
      p.box({
        size: [0.11, 1.30, 0.11], at: [x, 0.66, sz * 0.33],
        bevel: lod ? 0 : 0.015, color: C.timberDark, rot: [sz * 29, 0, 0],
      });
    }
    // upper knee brace to crossbeam
    p.box({
      size: [0.10, 0.92, 0.10], at: [sx * 0.845, 3.08, 0],
      bevel: lod ? 0 : 0.014, color: C.timberDark, rot: [0, 0, sx * 41],
    });
    // brass rivets on bands (front face)
    const riv = lod ? 2 : 4;
    for (let i = 0; i < riv; i += 1) {
      const ry = i < 2 ? 0.72 : 2.62;
      const rx = x + ((i % 2) ? 0.065 : -0.065);
      p.ico({ r: 0.036, detail: 0, at: [rx, ry, -0.172], scale: [1, 1, 0.6], color: C.brassDark });
    }
  }
  // crossbeam
  p.box({ size: [2.74, 0.30, 0.34], at: [0, 3.52, 0], bevel: lod ? 0 : 0.035, color: C.timber });
  for (const sx of [-1, 1]) {
    p.box({ size: [0.11, 0.36, 0.38], at: [sx * 1.33, 3.52, 0], bevel: 0, color: C.ironDark });
    p.ico({ r: 0.055, detail: 0, at: [sx * 1.33, 3.52, -0.20], scale: [1, 1, 0.6], color: C.brass });
    p.box({ size: [0.085, 0.35, 0.37], at: [sx * 0.74, 3.52, 0], bevel: 0, color: C.ironDark });
  }
  if (!lod) {
    for (const x of [-0.5, 0, 0.5]) {
      p.ico({ r: 0.038, detail: 0, at: [x, 3.44, -0.168], scale: [1, 1, 0.6], color: C.ironDark });
    }
  }
  // top crown cap + brass cap stud
  p.box({ size: [0.34, 0.16, 0.34], at: [0, 3.72, 0], bevel: lod ? 0 : 0.025, color: C.ironDark });
  p.ico({ r: 0.085, detail: 0, at: [0, 3.78, 0], scale: [1, 0.45, 1], color: C.brassDark });

  // ---- bell (thick lathe shell, patina bands) ----
  const outerProf = [
    [0, 3.16], [0.10, 3.145], [0.20, 3.11], [0.29, 3.05], [0.38, 2.97], [0.47, 2.85],
    [0.55, 2.70], [0.61, 2.53], [0.66, 2.34], [0.70, 2.14], [0.735, 1.94], [0.765, 1.74],
    [0.79, 1.56], [0.81, 1.48],
  ];
  const innerProf = [
    [0.72, 1.48], [0.705, 1.56], [0.68, 1.74], [0.645, 1.94], [0.61, 2.14], [0.565, 2.34],
    [0.515, 2.53], [0.45, 2.70], [0.375, 2.85], [0.29, 2.97], [0.19, 3.06], [0, 3.04],
  ];
  const bellProf = [...outerProf, ...innerProf];
  const bellSeg = lod ? 12 : 16;
  p.lathe({
    profile: bellProf, seg: bellSeg, phase: 0,
    color: ({ band }) => {
      if (band <= 1) return C.bronzeDark;
      if (band <= 4) return C.patina;
      if (band <= 6) return C.bronze;
      if (band <= 8) return C.bronzeDark;
      if (band === 9) return C.patinaDark;
      if (band <= 11) return C.bronzeLight;
      if (band <= 13) return C.bronze;
      return C.bronzeDark;
    },
  });
  // 3 carved rings
  for (const y of [2.58, 2.12, 1.70]) {
    const Rr = bellOuterR(y) - 0.012;
    p.ring({
      R: Rr, section: rectSec(0.052, 0.048), seg: lod ? 10 : bellSeg,
      at: [0, y, 0],
      color: ({ side }) => (side === 1 || side === 3 ? C.brass : C.brassDark),
    });
  }
  // small bronze studs around lower lip (LOD0)
  if (!lod) {
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      const rr = bellOuterR(1.82) + 0.005;
      p.ico({ r: 0.042, detail: 0, at: [Math.sin(a) * rr, 1.82, Math.cos(a) * rr], color: C.brassDark });
    }
  }

  // ---- jagged vertical crack + ember glow ----
  const crackXY = [
    [0.00, 1.52], [0.15, 1.69], [0.02, 1.88], [0.17, 2.06], [0.05, 2.24], [0.16, 2.42], [0.07, 2.62],
  ];
  const crackPts = crackXY.map(([x, y]) => [x, y, -(bellOuterR(y)) + 0.015]);
  const nCr = lod ? 5 : 6;
  const step = 6 / nCr;
  for (let k = 0; k < nCr; k += 1) {
    const i0 = Math.round(k * step);
    const i1 = Math.round((k + 1) * step);
    const a = crackPts[i0]; const b = crackPts[i1];
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const L = len(d);
    const bas = basisY(d);
    // dark crack mouth
    p.box({ size: [0.15, L + 0.05, 0.11], at: mid, basis: bas, color: C.crackDark });
    // glowing core inside the crack (emissive_slot)
    em.box({
      size: [0.062, L * 0.94, 0.10],
      at: [mid[0], mid[1], mid[2] - 0.035], basis: bas, color: k % 2 === 0 ? C.emberHot : C.ember,
    });
  }
  // glow wedge at bottom mouth of crack
  em.box({ size: [0.10, 0.16, 0.10], at: [0.045, 1.48, -(bellOuterR(1.48)) + 0.02], color: C.ember });

  // ---- iron hanger strap + ring between beam and bell crown ----
  p.box({ size: [0.18, 0.24, 0.22], at: [0, 3.34, 0], bevel: 0, color: C.ironDark });
  p.ring({
    R: 0.14, section: rectSec(0.052, 0.06), seg: lod ? 6 : 9,
    rot: [90, 0, 0], at: [0, 3.16, 0], color: C.ironMid,
  });

  // ---- clapper ----
  p.tube({
    points: [[0, 3.05, 0], [0.02, 2.20, -0.02], [0.055, 1.40, -0.04]],
    radii: [0.050, 0.055, 0.048], seg: lod ? 4 : 6, phase: 45, color: C.ironDark,
  });
  p.ico({ r: 0.17, detail: lod ? 0 : 1, at: [0.055, 1.28, -0.04], scale: [1, 1.05, 1], color: C.bronzeDark });
  // clapper ember beads (emissive)
  em.ico({ r: 0.072, detail: 0, at: [0.055, 1.29, -0.205], scale: [1, 1, 0.65], color: C.emberHot });
  em.ico({ r: 0.050, detail: 0, at: [0.055, 1.09, -0.04], color: C.ember });

  // ---- linen rag tied to left post ----
  p.box({ size: [0.34, 0.09, 0.34], at: [-1.14, 1.60, 0], bevel: 0, color: C.rope });
  p.ico({ r: 0.07, detail: 0, at: [-1.14, 1.60, -0.19], scale: [1.2, 0.9, 0.8], color: C.rope });
  const ragPoly = [
    [-0.18, 1.59], [0.17, 1.60], [0.20, 1.36], [0.14, 1.12], [0.19, 0.86],
    [0.06, 0.97], [-0.02, 0.76], [-0.09, 0.94], [-0.20, 0.82], [-0.16, 1.10], [-0.21, 1.34],
  ];
  p.extrude({
    poly: ragPoly, depth: 0.05, bevel: 0,
    at: [-1.14, 0, -0.175], rot: [0, 0, 0],
    color: ({ n }) => (Math.abs(n[2]) > 0.75 ? C.linen : C.linenDark),
  });
  if (!lod) {
    const rag2 = [[0.00, 1.43], [0.17, 1.40], [0.14, 1.15], [0.05, 0.96], [-0.03, 1.13], [-0.10, 1.01], [-0.08, 1.22]];
    p.extrude({
      poly: rag2, depth: 0.04, bevel: 0, at: [-1.11, 0, -0.21], rot: [0, 10, 0],
      color: ({ n }) => (Math.abs(n[2]) > 0.75 ? C.linenDark : C.linen),
    });
  }

  shiftParts([p, em], { ground: true, centerX: true, centerZ: true });
  return { parts: [p, em], solid: true };
}

// ===========================================================================
// 4. lair_colossus_shackle — 2.8 x 2.4 x 2.0
// ===========================================================================
function buildShackle(lod) {
  const p = new Part('lair_colossus_shackle');
  const R = 0.98;
  const rad = 0.17; const halfT = 0.19;
  const sec = [
    [-0.11, -halfT], [0.11, -halfT], [rad, -0.13], [rad, 0.13],
    [0.11, halfT], [-0.11, halfT], [-rad, 0.13], [-rad, -0.13],
  ];
  const cuff = new Part('cuff');
  cuff.ring({
    R, section: sec, seg: lod ? 16 : 22, a0: 105, a1: 435, rot: [90, 0, 0],
    color: ({ c, seg: s }) => {
      if (s === -1) return C.rawSteel;
      const radC = Math.hypot(c[0], c[2]);
      const ang = Math.atan2(c[0], c[2]);
      if (radC > R + 0.11) {
        if (Math.sin(ang * 3 + 0.7) > 0.58) return C.patina;
        if (Math.sin(ang * 2 - 1.2) > 0.74) return C.rustDark;
        return Math.sin(ang * 5 + 2) > 0.3 ? C.iron : C.ironMid;
      }
      if (radC < R - 0.11) return C.ironDeep;
      if (Math.abs(c[1]) > 0.12) return C.ironMid;
      return C.ironDark;
    },
  });
  // rivets around front face (-Z local = -halfT)
  const rivAngles = lod
    ? [120, 160, 200, 250, 300, 350, 400]
    : [118, 138, 158, 180, 202, 224, 246, 268, 290, 312, 334, 356, 380, 405, 425];
  for (const ad of rivAngles) {
    const a = ad * DEG;
    cuff.ico({
      r: 0.058, detail: 0,
      at: [Math.sin(a) * R, -Math.cos(a) * R, -halfT - 0.025],
      scale: [1, 1, 0.55], color: ad % 40 === 18 ? C.brassDark : C.ironLight,
    });
  }
  // orange rust-paint tally marks on lower-left front face
  const marks = lod ? [205, 225] : [203, 221, 239];
  marks.forEach((ad, i) => {
    const a = ad * DEG;
    cuff.box({
      size: [0.36, 0.09, 0.05],
      at: [Math.sin(a) * (R + 0.02), -Math.cos(a) * (R + 0.02), -halfT - 0.022],
      bevel: 0, color: i === 1 ? C.rust : C.rustDark, rot: [0, 0, ad],
    });
  });
  // hinge knuckle on left side (-X)
  {
    cuff.lathe({
      profile: [[0, -0.38], [0.16, -0.38], [0.19, -0.31], [0.19, 0.31], [0.16, 0.38], [0, 0.38]],
      seg: lod ? 7 : 10, phase: 0, rot: [90, 0, 0], at: [-R - 0.04, 0, 0],
      color: ({ band }) => (band === 0 || band === 4 ? C.brassDark : C.ironDark),
    });
    cuff.box({ size: [0.40, 0.18, 0.52], at: [-R + 0.12, 0.32, 0], bevel: lod ? 0 : 0.03, color: C.ironMid, rot: [0, 0, -20] });
    cuff.box({ size: [0.40, 0.18, 0.52], at: [-R + 0.12, -0.32, 0], bevel: lod ? 0 : 0.03, color: C.ironMid, rot: [0, 0, 20] });
    cuff.ico({ r: 0.09, detail: 0, at: [-R - 0.04, 0, -0.40], scale: [1, 1, 0.55], color: C.brassDark });
    if (!lod) cuff.ico({ r: 0.09, detail: 0, at: [-R - 0.04, 0, 0.40], scale: [1, 1, 0.55], color: C.brassDark });
  }
  // locking bolt loop at upper gap end (~105 deg)
  {
    const a = 105 * DEG;
    const px = Math.sin(a) * R; const py = -Math.cos(a) * R;
    const ox = Math.sin(a); const oy = -Math.cos(a);
    cuff.box({
      size: [0.36, 0.36, 0.46],
      at: [px + ox * 0.22, py + oy * 0.22, 0], bevel: lod ? 0 : 0.03,
      color: C.ironMid, rot: [0, 0, 15],
    });
    const lx = px + ox * 0.48; const ly = py + oy * 0.48;
    cuff.ring({
      R: 0.17, section: rectSec(0.055, 0.062), seg: lod ? 8 : 11,
      rot: [90, 0, 0], at: [lx, ly, 0],
      color: ({ side }) => (side === 1 ? C.ironLight : C.ironDark),
    });
    // bolt pin through the loop
    cuff.tube({
      points: [[lx, ly, -0.28], [lx, ly, 0.28]], radii: 0.048, seg: lod ? 5 : 7,
      phase: 45, color: C.ironDark,
    });
    cuff.box({ size: [0.15, 0.15, 0.12], at: [lx, ly, -0.32], bevel: 0, color: C.brassDark, rot: [0, 0, 45] });
  }
  // broken shard at lower gap end (chain attaches nearby)
  {
    const a = 75 * DEG;
    const px = Math.sin(a) * R; const py = -Math.cos(a) * R;
    cuff.box({ size: [0.26, 0.20, 0.38], at: [px + 0.02, py - 0.08, 0], bevel: 0, color: C.ironMid, rot: [0, 0, -24] });
    cuff.ico({ r: 0.115, detail: 0, at: [px + 0.06, py - 0.24, 0], scale: [1, 1.25, 1.15], color: C.rawSteel });
  }

  // pose the cuff (lean back 12 deg, yaw 12 deg, translate)
  const pose = (v) => transformPt(v, { rot: [12, 12, 0], at: [-0.20, 1.14, 0.05] });
  appendPart(p, cuff, pose);

  // ---- chain stub: 3 heavy links from cuff gap end to stone anchor ----
  const attachC = [Math.sin(75 * DEG) * (R + 0.05), -Math.cos(75 * DEG) * (R + 0.05), -0.02];
  const A = pose(attachC);
  const P1 = [0.94, 0.26, -0.04];
  const P2 = [1.03, 0.24, 0.24];
  const S = [1.04, 0.80, 0.48];
  const seg = lod ? 8 : 12;
  const secN = lod ? 6 : 8;
  // link 1: steep from cuff end down to ground
  ringLink(p, {
    center: [0.83, 0.56, -0.14], dir: [P1[0] - A[0], P1[1] - A[1], P1[2] - A[2]],
    upright: true, len: 0.84, height: 0.58, bar: 0.088, seg, secN,
    baseCol: C.iron, accent: C.rustDark,
  });
  // link 2: flat on ground
  ringLink(p, {
    center: [0.99, 0.115, 0.03], dir: [P2[0] - P1[0], 0, P2[2] - P1[2]],
    upright: false, len: 0.72, height: 0.5, width: 0.50, bar: 0.088, seg, secN,
    baseCol: C.ironMid, accent: C.rustDark,
  });
  // link 3: rising to anchor staple
  ringLink(p, {
    center: [1.03, 0.43, 0.35], dir: [S[0] - P2[0], S[1] - P2[1], S[2] - P2[2]],
    upright: true, len: 0.80, height: 0.58, bar: 0.088, seg, secN,
    baseCol: C.ironDark, accent: C.rustDark,
  });

  // ---- stone anchor block ----
  const ab = [1.04, 0.41, 0.62];
  p.box({ size: [0.78, 0.82, 0.74], at: ab, bevel: lod ? 0.04 : 0.075, color: C.stoneMid });
  p.box({ size: [0.56, 0.20, 0.58], at: [ab[0] - 0.04, 0.90, ab[2] - 0.02], bevel: lod ? 0 : 0.035, color: C.stoneDark, rot: [0, 6, 0] });
  // chipped corner box + iron strap around block
  p.box({ size: [0.26, 0.24, 0.30], at: [ab[0] + 0.26, 0.68, ab[2] - 0.20], bevel: 0, color: C.stone, rot: [8, 20, -10] });
  p.box({ size: [0.81, 0.10, 0.78], at: [ab[0], 0.34, ab[2]], bevel: 0, color: C.ironDark, rot: [0, 0, 1.5] });
  p.box({ size: [0.80, 0.09, 0.77], at: [ab[0], 0.60, ab[2]], bevel: 0, color: C.ironMid, rot: [0, 0, -1.5] });
  // rust paint patch on block front (-Z)
  p.box({ size: [0.28, 0.22, 0.04], at: [ab[0] - 0.11, 0.46, ab[2] - 0.385], bevel: 0, color: C.rust, rot: [0, 0, 12] });
  p.box({ size: [0.19, 0.15, 0.035], at: [ab[0] + 0.14, 0.40, ab[2] - 0.38], bevel: 0, color: C.rustDark, rot: [0, 0, -18] });
  // iron staple loop on top front of block
  p.ring({
    R: 0.15, section: rectSec(0.056, 0.062), seg: lod ? 7 : 10,
    rot: [90, 0, 0], at: [ab[0], 0.87, ab[2] - 0.10],
    color: ({ side }) => (side === 1 ? C.ironLight : C.ironDark),
  });
  // base plinth slab under cuff + rubble
  p.box({ size: [1.20, 0.18, 0.86], at: [-0.36, 0.09, -0.10], bevel: lod ? 0 : 0.045, color: C.stoneDark, rot: [0, 6, 0] });
  rockIco(p, { at: [-0.46, 0.20, -0.62], detail: lod ? 0 : 1, scale: [0.46, 0.32, 0.34], floor: -0.5, base: C.stoneMid, dark: C.stoneDark, light: C.stone, seed: 0.8 });
  rockIco(p, { at: [-0.02, 0.14, -0.76], detail: 0, scale: [0.28, 0.22, 0.24], floor: -0.5, base: C.stone, dark: C.stoneDark, light: C.stoneLight, seed: 1.9 });
  rockIco(p, { at: [-0.94, 0.13, -0.50], detail: 0, scale: [0.26, 0.20, 0.22], floor: -0.5, base: C.stone, dark: C.stoneDark, light: C.stoneLight, seed: 2.7 });
  if (!lod) {
    rockIco(p, { at: [1.24, 0.14, 0.08], detail: 0, scale: [0.24, 0.22, 0.24], floor: -0.5, base: C.stoneMid, dark: C.stoneDark, light: C.stone, seed: 3.6 });
    rockIco(p, { at: [0.55, 0.12, 0.86], detail: 0, scale: [0.24, 0.18, 0.22], floor: -0.5, base: C.stone, dark: C.stoneDark, light: C.stoneLight, seed: 4.5 });
    rockIco(p, { at: [1.36, 0.10, 0.70], detail: 0, scale: [0.18, 0.15, 0.18], floor: -0.5, base: C.stone, dark: C.stoneDark, light: C.stoneLight, seed: 5.3 });
  }

  shiftParts([p], { ground: true, centerX: true, centerZ: true });
  return { parts: [p], solid: true };
}

// ===========================================================================
// build + pack + sidecars
// ===========================================================================
const DEFS = [
  {
    name: 'lair_colossus_chain',
    target: [7.0, 0.7, 1.8],
    build: buildChain,
    solid: true,
    meta: {
      aether_use: 'Broken seven-metre colossus chain lying in an S-curve between a snapped staple block and shackle eye for Ashen Colossus lair dressing.',
    },
  },
  {
    name: 'lair_colossus_broken_plate',
    target: [4.5, 2.2, 2.8],
    build: buildBrokenPlate,
    solid: true,
    meta: {
      aether_use: 'Half-buried curved Ashen Colossus hull plate rising from an ash mound with three fractured teeth, brass seam band and torn hinge stub.',
    },
  },
  {
    name: 'lair_colossus_chime',
    target: [2.8, 3.8, 2.0],
    build: buildChime,
    solid: true,
    meta: {
      aether_use: 'Cracked bronze lair bell hanging in a timber and iron frame with ember glow in its fracture and clapper and a linen rag tied to one post.',
      emissive_slot: true,
    },
  },
  {
    name: 'lair_colossus_shackle',
    target: [2.8, 2.4, 2.0],
    build: buildShackle,
    solid: true,
    meta: {
      aether_use: 'Giant broken colossus shackle cuff with hinge knuckle, locking bolt loop, chain stub and stone anchor block for the Ashen Colossus lair.',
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
  const off = (i) => {
    const t = [0, 0, 0];
    for (let k = i; k >= 0; k = parent[k]) {
      const v = nodes[k].translation ?? [0, 0, 0];
      t[0] += v[0]; t[1] += v[1]; t[2] += v[2];
    }
    return t;
  };
  let tris = 0; const min = [Infinity, Infinity, Infinity]; const max = [-Infinity, -Infinity, -Infinity];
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
  return { tris, min, max, size: [0, 1, 2].map((c) => max[c] - min[c]), nodeNames: nodes.map((n) => n.name) };
}

function auditPalette(parts, maxSat = 0.62) {
  const cols = new Set(parts.flatMap((pt) => pt.tris.map((t) => t.c.toUpperCase())));
  const bad = [];
  for (const hex of cols) {
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16) & 255; const g = (n >> 8) & 255; const b = n & 255;
    const mx = Math.max(r, g, b); const mn = Math.min(r, g, b);
    const sat = mx === 0 ? 0 : (mx - mn) / mx;
    if (sat > maxSat + 1e-6) bad.push(`${hex} sat ${sat.toFixed(3)}`);
    if (mn < 0x22) bad.push(`${hex} dark`);
    if (mx > 0xF2) bad.push(`${hex} white`);
  }
  return { count: cols.size, bad };
}

function buildAsset(def, log = console.log) {
  fs.mkdirSync(RAW, { recursive: true });
  const outDir = path.join(OUT, def.name);
  fs.mkdirSync(outDir, { recursive: true });
  const raw0 = path.join(RAW, `${def.name}_raw0.glb`);
  const raw1 = path.join(RAW, `${def.name}_raw1.glb`);
  const b0 = def.build(0);
  const b1 = def.build(1);
  const pal = auditPalette([...b0.parts, ...b1.parts], def.name === 'lair_colossus_chime' ? 0.62 : 0.62);
  writeProp(raw0, def.name, b0.parts);
  writeProp(raw1, def.name, b1.parts);
  log(`[${def.name}] authored tris lod0=${b0.parts.reduce((s, p) => s + p.tris.length, 0)} lod1=${b1.parts.reduce((s, p) => s + p.tris.length, 0)} palette=${pal.count}${pal.bad.length ? ' BAD: ' + pal.bad.join(', ') : ' ok'}`);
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
    solid: def.solid,
    tris_lod0: s0.tris,
    tris_lod1: s1.tris,
    wave: 1,
    lane: 'W1-H',
    boss: 'ASHEN_COLOSSUS',
    theme: 'lair',
    tags: ['lair', 'colossus'],
    aether_use: def.meta.aether_use,
    ...(def.meta.emissive_slot ? { emissive_slot: true } : {}),
  };
  fs.writeFileSync(path.join(outDir, `${def.name}.json`), JSON.stringify(sidecar, null, 2) + '\n');
  const dev = s0.size.map((v, i) => (((v - def.target[i]) / def.target[i]) * 100).toFixed(1) + '%');
  log(`${def.name}: lod0=${s0.tris} lod1=${s1.tris} (${(s1.tris / s0.tris * 100).toFixed(1)}%) size=${s0.size.map((v) => v.toFixed(2)).join('x')} min_y=${s0.min[1].toFixed(3)} dev=[${dev.join(', ')}] nodes=[${s0.nodeNames.join(',')}]`);
  return { s0, s1 };
}

const only = process.argv.find((a) => a.startsWith('--only='))?.split('=')[1];
for (const def of DEFS) {
  if (only && def.name !== only) continue;
  buildAsset(def);
}
