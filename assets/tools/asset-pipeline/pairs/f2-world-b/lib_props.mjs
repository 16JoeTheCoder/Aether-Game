// lib_props.mjs — shared helpers for Pair F Wave 2 static world objects (rock_arch, giant_roots, crystal_field,
// campsite, beast_nest, bone_pile, dwarf_workbench). Builds on lib_world.mjs + gate/lib_gate.mjs primitives.
// Strictly additive: existing Wave 1 builders do not import this file.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ColourMesh, hex, mixc, scalec, clampc, addBox, addBeam, addBlob, addSpike, addCrystal, addTube, addPoly,
  rng, hash3, DEG, eulerBasis, applyBasis, vadd, vsub, vmul, vcross, vdot, vnorm, vlen, vlerp, clamp01, smooth, vary, LOD,
} from './lib_world.mjs';

export {
  ColourMesh, hex, mixc, scalec, clampc, addBox, addBeam, addBlob, addSpike, addCrystal, addTube, addPoly,
  rng, hash3, DEG, eulerBasis, applyBasis, vadd, vsub, vmul, vcross, vdot, vnorm, vlen, vlerp, clamp01, smooth, vary, LOD,
};

export const hexAll = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? v.map((h) => hex(h)) : typeof v === 'string' && v.startsWith('#') ? hex(v) : v]));

/** True when the module is the node entry script (works on Linux + Windows). */
export const isMain = (metaUrl) => process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(metaUrl);

// Shared palette language: desaturated warm-grey stone, earth, graded moss/lichen, bone, timber, iron, crystal accents.
export const PAL_COMMON = hexAll({
  stone: ['#666054', '#575248', '#736c60', '#48443c', '#5e584e', '#807a6c'],
  stoneDark: ['#322f2a', '#3d3a33', '#272521'],
  stoneLight: '#918a79',
  stoneCool: ['#4f575b', '#60686a', '#434a4f'],
  ochre: ['#78623f', '#8a7149', '#665335'],
  earth: ['#584a35', '#4b3e2e', '#645440'],
  earthDark: '#3f3527',
  earthLight: '#8a7658',
  moss: ['#556b3a', '#64793f', '#75884a', '#86995a'],
  mossDark: '#3f5230',
  mossGold: '#8d9250',
  lichen: ['#9aa66a', '#b3b277', '#8b9a60'],
  leaf: ['#4c6a33', '#5d7c3b', '#708e45', '#85a052'],
  leafDark: '#3b5529',
  leafGold: '#a8a452',
  bark: ['#5a4632', '#6e563d', '#473623', '#7e6547'],
  barkDark: '#3a2c1e',
  barkHi: '#927754',
  wood: ['#7d5a34', '#8f6a3e', '#684a2b'],
  woodDark: '#4a3320',
  woodLight: '#a67e4a',
  woodEnd: '#c2a070',
  hide: ['#9a7c52', '#b39468', '#7d6240'],
  hideDark: '#5d4830',
  canvas: ['#c9bc9a', '#b8aa88', '#d6caa8', '#a89a7a'],
  canvasDark: '#8c7f62',
  rope: '#cdb27a',
  ropeDark: '#93764a',
  iron: ['#3a3c44', '#4b4e58', '#2d2f35'],
  ironHi: '#7d828f',
  steel: '#a3a9b4',
  bone: ['#d9cfb4', '#c4b99d', '#e6dfc9', '#a99e84'],
  boneDark: '#7e745d',
  dirt: '#5b4a35',
  dirtDark: '#3c3023',
  ember: '#ff7a2a',
  emberHot: '#ffc24a',
  cyan: ['#1c4f78', '#2a86b4', '#55c4e6', '#d6f5ff'],
  cyanDeep: ['#123a5c', '#1f6a92', '#3aa8d0', '#a8e8ff'],
  violet: ['#3a2a66', '#6247a8', '#9277d8', '#e0d2ff'],
  violetDeep: ['#2a1d4a', '#49337e', '#735cb6', '#c8b4f2'],
  teal: ['#16585c', '#238a8c', '#4cc2bc', '#d2faf4'],
  glowCyan: ['#2a86b4', '#55c4e6', '#b8f0ff', '#ffffff'],
  glowAmber: ['#c96a1e', '#ff9a34', '#ffc86a', '#fff0c0'],
});

// ── small surface dressing ──────────────────────────────────────────────────────────────────────
/** Moss cushion: dark→light graded by upward normal, sits on a surface at y. */
export function addMossPatch(m, rnd, { x, y, z, rx = 0.5, ry = 0.14, rz = 0.4, rotY = null, P = PAL_COMMON, gold = false, seg = 7, rings = 3 }) {
  const col = gold ? P.mossGold : P.moss[Math.floor(rnd() * P.moss.length)];
  const dark = P.mossDark;
  addBlob(m, {
    center: [x, y + ry * 0.35, z], radii: [rx, ry, rz], seg, rings, rot: [0, rotY ?? rnd() * 360, 0],
    colorFn: (c, n) => {
      const up = clamp01(n[1] * 0.5 + 0.5);
      const base = mixc(dark, col, up * 0.85 + 0.15 * hash3(c[0] * 3, c[1] * 3, c[2] * 3));
      return scalec(vary(base, rnd, 0.08), 0.82 + 0.32 * up);
    },
    jitter: (sx, sy, sz) => 1 + 0.16 * Math.sin(sx * 5.1 + sz * 3.3 + rnd()),
  });
}

/** Flat pale lichen crust patch. */
export function addLichen(m, rnd, { x, y, z, rx = 0.3, rz = 0.22, rotY = null, P = PAL_COMMON, yScale = 1 }) {
  const c = vary(P.lichen[Math.floor(rnd() * P.lichen.length)], rnd, 0.1);
  addBlob(m, { center: [x, y + 0.02 * yScale, z], radii: [rx, 0.035 * yScale, rz], seg: 6, rings: 3, color: c, rot: [0, rotY ?? rnd() * 360, 0], colorFn: (cc, n) => scalec(c, 0.8 + 0.25 * clamp01(n[1] * 0.5 + 0.5)) });
}

/** Small rock chip / corner spall. */
export function addChip(m, rnd, { x, y, z, s = 0.2, col, rot = null, seg = 5, rings = 3, jit = 0.36 }) {
  addBlob(m, {
    center: [x, y, z], radii: [s, s * 0.66, s * (0.72 + 0.3 * rnd())], seg, rings,
    rot: rot ?? [(rnd() - 0.5) * 30, rnd() * 360, (rnd() - 0.5) * 30],
    color: col, jitter: (sx, sy, sz) => 1 + jit * Math.sin(sx * 3.7 + sy * 2.9 + sz * 4.1 + rnd() * 0.4),
    colorFn: (c, n) => scalec(col, 0.72 + 0.38 * clamp01(n[1] * 0.5 + 0.5) * (0.9 + 0.2 * hash3(c[0] * 2, c[1] * 2, c[2] * 2))),
  });
}

/** Ground rock (ellipsoid with floor clamp + graded colour). */
export function addGroundRock(m, rnd, { x, z, rx = 0.6, ry = 0.42, rz = 0.55, cols, P = PAL_COMMON, seg = 7, rings = 4, yaw = null }) {
  const base = cols ? cols[Math.floor(rnd() * cols.length)] : P.stone[Math.floor(rnd() * P.stone.length)];
  const mossy = rnd();
  addBlob(m, {
    center: [x, ry * 0.78, z], radii: [rx, ry, rz], seg, rings, rot: [0, yaw ?? rnd() * 360, 0], floor: 0,
    jitter: (sx, sy, sz) => 1 + 0.17 * Math.sin(sx * 3.3 + sz * 2.7 + x * 1.7) + 0.09 * Math.cos(sy * 3.9 + z * 1.3),
    colorFn: (c, n) => {
      const up = clamp01(n[1] * 0.5 + 0.5);
      let col = scalec(base, 0.70 + 0.42 * up);
      if (mossy > 0.55 && up > 0.55) col = mixc(col, mixc(P.mossDark, P.moss[2], (up - 0.55) / 0.45), 0.55 * mossy);
      return vary(col, rnd, 0.07);
    },
  });
}

/** Grass tuft: fan of tapered spikes. */
export function addGrassTuft(m, rnd, { x, y = 0, z, h = 0.4, n = 6, col = null, P = PAL_COMMON, spread = 1 }) {
  for (let k = 0; k < n; k += 1) {
    const a = (k / n) * Math.PI * 2 + rnd() * 0.9;
    const lean = (0.25 + 0.4 * rnd()) * spread;
    const c = col ?? vary(P.leaf[Math.floor(rnd() * P.leaf.length)], rnd, 0.1);
    addSpike(m, {
      at: [x + Math.cos(a) * 0.04 * n * 0.3, y, z + Math.sin(a) * 0.04 * n * 0.3],
      dir: [Math.cos(a) * lean, 1, Math.sin(a) * lean],
      len: h * (0.6 + 0.6 * rnd()), r: 0.028 + 0.014 * rnd(), sides: 3, color: c, tipColor: mixc(c, P.mossGold ?? c, 0.35), cap: false, phase: rnd() * 3,
    });
  }
}

/** Flower cluster: stem spikes + small bright head blobs. */
export function addFlowers(m, rnd, { x, y = 0, z, n = 4, h = 0.32, cols, P = PAL_COMMON }) {
  const cc = cols ?? [hex('#d9a83c'), hex('#c9697e'), hex('#e4d27a')];
  for (let k = 0; k < n; k += 1) {
    const a = rnd() * Math.PI * 2; const r = 0.04 + 0.12 * rnd();
    const fx = x + Math.cos(a) * r, fz = z + Math.sin(a) * r; const hh = h * (0.7 + 0.5 * rnd());
    addSpike(m, { at: [fx, y, fz], dir: [(rnd() - 0.5) * 0.3, 1, (rnd() - 0.5) * 0.3], len: hh, r: 0.018, sides: 3, color: P.leaf[1], cap: false });
    const hc = cc[Math.floor(rnd() * cc.length)];
    addBlob(m, { center: [fx, y + hh, fz], radii: [0.065, 0.04, 0.065], seg: 5, rings: 3, color: hc, colorFn: (c, n2) => scalec(hc, 0.8 + 0.3 * clamp01(n2[1] * 0.5 + 0.5)) });
  }
}

/** Fern: cluster of V-folded fronds (tapered blade segments, rib + two raised wings). */
export function addFern(m, rnd, { x, y = 0, z, size = 0.8, n = 6, P = PAL_COMMON, tilt = 0.55 }) {
  for (let f = 0; f < n; f += 1) {
    const a = (f / n) * Math.PI * 2 + (rnd() - 0.5) * 0.4;
    const dx = Math.cos(a), dz = Math.sin(a);
    const px = -dz, pz = dx; // lateral
    const L = size * (0.72 + 0.45 * rnd());
    const rise = L * (0.35 + 0.25 * rnd()); const arch = L * (tilt * 0.55);
    const segs = 3;
    const pts = []; // rib points
    for (let s = 0; s <= segs; s += 1) {
      const t = s / segs;
      const out = L * t; const yy = y + rise * Math.sin(t * Math.PI * 0.72) + arch * t * t * 0.25;
      pts.push([x + dx * out, Math.max(y + 0.02, yy - arch * t * t), z + dz * out]);
    }
    const cBase = vary(P.leafDark, rnd, 0.08); const cMid = vary(P.leaf[1 + (f % 2)], rnd, 0.08); const cTip = vary(P.leaf[3], rnd, 0.1);
    for (let s = 0; s < segs; s += 1) {
      const t0 = s / segs, t1 = (s + 1) / segs;
      const w0 = L * 0.20 * (1 - t0 * 0.72), w1 = L * 0.20 * (1 - t1 * 0.72);
      if (w0 < 0.02) continue;
      const r0 = pts[s], r1 = pts[s + 1];
      const cA = s === 0 ? cBase : s === 1 ? mixc(cBase, cMid, 0.7) : cMid;
      const cB = s === 0 ? cMid : s === 1 ? mixc(cMid, cTip, 0.6) : cTip;
      for (const side of [-1, 1]) {
        const l0 = [r0[0] + px * w0 * side, r0[1] + w0 * 0.22, r0[2] + pz * w0 * side];
        const l1 = [r1[0] + px * w1 * side, r1[1] + w1 * 0.22, r1[2] + pz * w1 * side];
        // wing quad with outward/upward winding (two tris both sides via addPoly orientation-independent? keep two quads both windings? use double tri with opposite order on alternate side)
        const cc = side < 0 ? cA : cB;
        if (side > 0) { m.tri(r0, l0, l1, cA); m.tri(r0, l1, r1, cB); }
        else { m.tri(r0, l0, l1, cA); m.tri(r0, l1, r1, cB); }
        void cc;
      }
    }
  }
}

/** Hanging vine/root strand (tube + a few leaf blobs) from a start point downward. */
export function addVine(m, rnd, { x, y, z, len = 1.6, sway = 0.22, r0 = 0.05, r1 = 0.025, col, leafCols = null, leaves = 3, P = PAL_COMMON, sides = 4 }) {
  const n = 5; const pts = []; const rad = [];
  const ph = rnd() * 6.28; const lean = (rnd() - 0.5) * sway;
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    pts.push([x + Math.sin(ph + t * 2.6) * sway * t + lean * t, Math.max(0.05, y - len * t), z + Math.cos(ph * 1.3 + t * 2.2) * sway * 0.75 * t]);
    rad.push(r0 + (r1 - r0) * t);
  }
  const c = col ?? vary(P.bark[1], rnd, 0.12);
  const base = i => mixc(c, P.barkDark, i % 2 === 0 ? 0 : 0.25);
  addTube(m, { points: pts, radii: rad, sides, color: c, colorFn: (l, i) => scalec(base(i), 0.86 + 0.2 * hash3(l, i, ph)), cap: false });
  for (let k = 0; k < leaves; k += 1) {
    const t = 0.25 + 0.7 * rnd(); const ii = Math.min(n, Math.max(1, Math.round(t * n)));
    const p = pts[ii];
    const lc = vary((leafCols ?? P.leaf)[Math.floor(rnd() * (leafCols ?? P.leaf).length)], rnd, 0.1);
    addBlob(m, { center: [p[0] + (rnd() - 0.5) * 0.28, p[1] - 0.05, p[2] + (rnd() - 0.5) * 0.28], radii: [0.13, 0.055, 0.1], seg: 5, rings: 3, rot: [rnd() * 40, rnd() * 360, rnd() * 40], color: lc, colorFn: (cc, nn) => scalec(lc, 0.78 + 0.34 * clamp01(nn[1] * 0.5 + 0.5)) });
  }
  // tip leaf/root tuft
  const tip = pts[n];
  addBlob(m, { center: [tip[0], tip[1], tip[2]], radii: [0.11, 0.085, 0.11], seg: 5, rings: 3, color: vary((leafCols ?? P.leaf)[2], rnd, 0.1) });
}

/**
 * Strata block: stacked bevelled rock bands (each own tone, slight step offsets), dark seam slabs between,
 * optional corner chips / face cracks / moss cap. Basis-rotated. Returns nothing.
 */
export function addStrataBlock(m, rnd, {
  center, size, cols, bands = 2, rot = [0, 0, 0], seamCol = null, P = PAL_COMMON,
  chips = 2, chipCols = null, crack = false, crackCol = null, bevel = null, bandTilt = 0, step = 0.035,
  topIdx = 2, edgeHi = 0.12,
}) {
  const [cx, cy, cz] = center; const [w, h, d] = size;
  const basis = eulerBasis(rot);
  const P3 = (lx, ly, lz) => vadd([cx, cy, cz], applyBasis(basis, [lx, ly, lz]));
  const bv = bevel ?? Math.min(0.09, Math.min(w, h, d) * (bands > 1 ? 0.09 : 0.13));
  const seam = seamCol ?? P.stoneDark[0];
  const bandH = Math.max(0.12, h / bands);
  const colPick = (k, i) => vary(cols[(i * 2 + k + Math.floor(rnd() * cols.length)) % cols.length], rnd, 0.05);
  for (let b = 0; b < bands; b += 1) {
    const ly = -h / 2 + bandH * (b + 0.5);
    const shrinkTop = bands > 1 ? 0.0 : 0.0;
    const jx = bands > 1 ? (rnd() - 0.5) * step * 2 : 0, jz = bands > 1 ? (rnd() - 0.5) * step * 2 : 0;
    const bw = w * (1 - 0.035 * b / Math.max(1, bands - 1)) - shrinkTop, bd = d * (1 - 0.035 * b / Math.max(1, bands - 1));
    const base = colPick(b, 0);
    const topC = b === bands - 1 ? mixc(vary(cols[Math.min(cols.length - 1, topIdx)], rnd, 0.06), base, 0.35) : scalec(base, 1.1);
    const subBasis = bandTilt ? eulerBasis([rot[0] + (rnd() - 0.5) * bandTilt, rot[1] + (rnd() - 0.5) * bandTilt * 1.4, rot[2] + (rnd() - 0.5) * bandTilt]) : basis;
    const ctr = P3(jx * 0 + (rnd() - 0.5) * step, ly, jz * 0 + (rnd() - 0.5) * step);
    addBox(m, {
      center: ctr, size: [bw, bandH - (bands > 1 ? 0.03 : 0), bd], bevel: bv, basis: subBasis,
      color: (f) => {
        if (f.axis === 1 && f.s === 1) return topC;
        if (f.axis === 1 && f.s === -1) return scalec(base, 0.52);
        const k = f.axis === 0 ? 0.84 + 0.12 * f.s : 0.94 - 0.1 * f.s;
        const side = scalec(base, k);
        return hash3(cx + f.axis, cy + f.s, cz + b) > 0.72 ? scalec(side, 1 + edgeHi) : side;
      },
    });
    if (b > 0 && seamCol !== null) {
      const sy = -h / 2 + bandH * b;
      addBox(m, { center: P3((rnd() - 0.5) * 0.02, sy, 0), size: [bw * 1.004, 0.055, bd * 1.004], bevel: 0, basis, color: seam, colorFn: null });
    } else if (b > 0) {
      // dark recessed seam slab slightly proud, reads as a strata shadow line
      const sy = -h / 2 + bandH * b;
      addBox(m, { center: P3(0, sy, 0), size: [bw * 0.985, 0.07, bd * 0.99], bevel: 0, basis, color: scalec(seam, 0.85) });
    }
  }
  // chips at corners
  const ccols = chipCols ?? cols;
  for (let c = 0; c < chips; c += 1) {
    const sx = rnd() > 0.5 ? 1 : -1, sy = rnd() > 0.4 ? 1 : -1, sz = rnd() > 0.5 ? 1 : -1;
    const p = P3(sx * w * (0.44 + 0.08 * rnd()), sy * h * (0.36 + 0.12 * rnd()), sz * d * (0.44 + 0.08 * rnd()));
    const s = Math.min(w, h, d) * (0.16 + 0.14 * rnd());
    addChip(m, rnd, { x: p[0], y: p[1], z: p[2], s, col: vary(ccols[Math.floor(rnd() * ccols.length)], rnd, 0.1) });
  }
  if (crack) {
    const cc = crackCol ?? scalec(P.stoneDark[0], 0.8);
    const len = h * (0.4 + 0.35 * rnd()); const cw = Math.min(w, d) * 0.05;
    for (const sz of [1, -1]) {
      if (rnd() > 0.75) continue;
      const px = (rnd() - 0.5) * w * 0.45; const py = (rnd() - 0.5) * h * 0.25;
      addBox(m, { center: P3(px, py, sz * (d / 2 + 0.005)), size: [cw, len, 0.03], bevel: 0, basis: eulerBasis([0, rot[1], (rnd() - 0.5) * 0.7]), color: cc });
    }
  }
}

/** Bark-grain log/root tube with alternating longitudinal ridge tones and optional cut ends. */
export function addBarkTube(m, { points, radii, sides = 6, cols, P = PAL_COMMON, phase = 0, cap = true, mossy = 0.25, ridge = 0.22 }) {
  const dark = P.barkDark; const rgb = cols ?? P.bark;
  addTube(m, {
    points, radii, sides, color: rgb[1], phase, cap,
    colorFn: (l, i) => {
      const rid = i % 2 === 0 ? 1 + ridge : 1 - ridge;
      const base = rgb[(l + (i % 3 === 0 ? 1 : 0)) % rgb.length];
      const c = scalec(base, rid * (0.9 + 0.2 * hash3(l * 1.3, i, phase)));
      if (mossy > 0 && i % 4 === 1 && hash3(l * 1.3 + 5, i, phase) > 0.66) return mixc(c, P.moss[l % P.moss.length], mossy * 0.7);
      return c;
    },
  });
}

/** Bone: long shaft with two knobby ends. */
export function addBone(m, { from, to, r = 0.065, cols = PAL_COMMON.bone, P = PAL_COMMON, knob = 1.7 }) {
  const mid = vmul(vadd(from, to), 0.5); const d = vsub(to, from); const L = vlen(d); if (L < 1e-4) return;
  const w = vmul(d, 1 / L);
  addTube(m, { points: [from, mid, to], radii: [r * 1.12, r, r * 1.12], sides: 5, color: cols[1], colorFn: (l, i) => vary(cols[(l + i) % cols.length], rng(l * 5 + i * 3 + from[0] * 11), 0.06), cap: true });
  for (const [p, s] of [[from, -1], [to, 1]]) {
    const c = cols[1];
    const ctr = vadd(p, vmul(w, s * r * 0.5));
    addBlob(m, { center: ctr, radii: [r * knob, r * knob * 0.92, r * knob * 1.05], seg: 6, rings: 3, color: c, rot: [20, 30 * s, 10], colorFn: (cc, n) => scalec(c, 0.8 + 0.3 * clamp01(n[1] * 0.5 + 0.5)) });
  }
}

/** Rib arc p0→p1: curved tube with slightly flattened look via 2-strand taper. */
export function addRib(m, { pts, r = 0.06, cols = PAL_COMMON.bone, P = PAL_COMMON, sides = 5, dirtBase = 0.5 }) {
  const radii = pts.map((_, i) => r * (1.12 - 0.35 * (i / (pts.length - 1))));
  addTube(m, {
    points: pts, radii, sides, color: cols[1],
    colorFn: (l, i) => {
      const t = l / Math.max(1, pts.length - 1);
      const base = cols[(i + (t > 0.5 ? 1 : 0)) % cols.length];
      const c = t < 0.25 && dirtBase ? mixc(base, P.earthDark, dirtBase * (1 - t * 4) * 0.45) : base;
      return scalec(vary(c, rng(l * 11 + i * 7 + r * 97), 0.05), i % 2 ? 0.9 : 1.08);
    },
  });
}

/** Layered crystal shard: 3 height bands (deep base → bright mid → hot tip), alternating facet shades, twist. */
export function addShard(m, { at, dir, len, r, sides = 6, cols, phase = 0, taper = 0.7, twist = 0.18, band = 0.5, cap = true }) {
  if (LOD.simple) sides = Math.min(4, sides);
  const w = vnorm(dir);
  const ref = Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = vnorm(vcross(ref, w)); const v = vcross(w, u);
  const ring = (t, rad, ph) => Array.from({ length: sides }, (_, i) => {
    const a = ph + (i / sides) * Math.PI * 2;
    return vadd(vadd(at, vmul(w, len * t)), vadd(vmul(u, Math.cos(a) * rad), vmul(v, Math.sin(a) * rad)));
  });
  const bands = [
    [0, r, phase],
    [band, r * 0.92, phase + twist * 0.5],
    [taper, r * 0.58, phase + twist],
  ];
  const rings = bands.map(([t, rad, ph]) => ring(t, rad, ph));
  const tip = vadd(at, vmul(w, len));
  const [c0, c1, c2, c3] = cols;
  const shades = [c0, mixc(c0, c1, 0.45)];
  // lower band: deep base colour
  for (let i = 0; i < sides; i += 1) {
    const j = (i + 1) % sides;
    const even = i % 2 === 0;
    m.quad(rings[0][i], rings[0][j], rings[1][j], rings[1][i], even ? c1 : mixc(c0, c1, 0.4));
    // mid band
    m.quad(rings[1][i], rings[1][j], rings[2][j], rings[2][i], even ? mixc(c1, c2, 0.65) : c1);
    // tip facets
    m.tri(rings[2][i], rings[2][j], tip, even ? c3 : mixc(c2, c3, 0.55));
  }
  // bright edge slivers on two opposing ribs (reads as cut-crystal highlight)
  for (const ei of [0, Math.floor(sides / 2)]) {
    const a0 = rings[0][ei], a1 = rings[1][ei], a2 = rings[2][ei], a3 = tip;
    const rel = (p) => vsub(p, at);
    const outward = (p, t) => {
      const along = vdot(rel(p), w);
      const radial = vsub(rel(p), vmul(w, along));
      const rl = vlen(radial) || 1;
      return vadd(p, vmul(radial, (r * 0.085) / rl));
    };
    const o0 = outward(a0, 0), o1 = outward(a1, 0.5), o2 = outward(a2, 0.62);
    const mid = mixc(c2, c3, 0.45);
    // lower edge fin (from base band to mid) + upper edge fin (mid to tip)
    m.tri(a0, o0, o1, c3); m.tri(a0, o1, a1, mid);
    m.tri(a1, o1, o2, c3); m.tri(a1, o2, a2, c3);
    m.tri(a2, o2, a3, c3);
    // orient fins outward: if normal faces inward, flip by emitting opposite winding as back face
    const finN = vnorm(vcross(vsub(o0, a0), vsub(o1, a0)));
    const radDir = (p) => { const al = vdot(rel(p), w); return vsub(rel(p), vmul(w, al)); };
    if (vdot(finN, radDir(a1)) < 0) {
      m.tri(a0, o1, o0, c3); m.tri(a0, a1, o1, mid);
      m.tri(a1, o2, o1, c3); m.tri(a1, a2, o2, c3);
      m.tri(a2, a3, o2, c3);
    }
  }
  if (cap) for (let i = 1; i + 1 < sides; i += 1) m.tri(rings[0][0], rings[0][i + 1], rings[0][i], c0);
  void shades;
}

/** Flat billet/plank: grain strips + end-grain tone. Axis along local Z by default (use beam-ish basis). */
export function addPlank(m, rnd, { center, size, rot = [0, 0, 0], cols, P = PAL_COMMON, grain = true, nails = 0, bevel = 0.02 }) {
  const [w, h, l] = size; const basis = eulerBasis(rot);
  const base = vary(cols[Math.floor(rnd() * cols.length)], rnd, 0.06);
  const endC = P.woodEnd;
  addBox(m, {
    center, size, bevel, basis,
    color: (f) => {
      if (f.axis === 2) return vary(mixc(base, endC, 0.55), rnd, 0.06);
      if (f.axis === 1 && f.s === 1) return scalec(base, 1.1 + 0.08 * rnd());
      if (f.axis === 1) return scalec(base, 0.65);
      return scalec(base, 0.86 + 0.2 * rnd());
    },
  });
  if (grain && !LOD.simple) {
    const P3 = (lx, ly, lz) => vadd(center, applyBasis(basis, [lx, ly, lz]));
    for (let g = 0; g < 2; g += 1) {
      const gx = (rnd() - 0.5) * w * 0.6; const gy = h / 2 + 0.004;
      const c = scalec(base, g ? 0.78 : 1.16);
      addBox(m, { center: P3(gx, gy, (rnd() - 0.5) * l * 0.1), size: [w * 0.08, 0.012, l * (0.55 + 0.35 * rnd())], bevel: 0, basis, color: c });
    }
  }
  for (let n = 0; n < nails; n += 1) {
    const P3 = (lx, ly, lz) => vadd(center, applyBasis(basis, [lx, ly, lz]));
    addBox(m, { center: P3((n % 2 ? 1 : -1) * w * 0.26, h / 2 + 0.008, (n < 2 ? 1 : -1) * l * 0.38), size: [0.055, 0.022, 0.055], bevel: 0, basis, color: P.iron[0] });
  }
}

/** Flat hide/canvas panel (slightly curved quad strip) — used for tent slopes, hides, pennants. */
export function addPanel(m, { p00, p10, p11, p01, colTop, colBot, bulge = 0.06, across = 2, alongSegs = 2, colFn = null }) {
  const lerp = (a, b, t) => vlerp(a, b, t);
  for (let i = 0; i < alongSegs; i += 1) {
    for (let j = 0; j < across; j += 1) {
      const u0 = j / across, u1 = (j + 1) / across, v0 = i / alongSegs, v1 = (i + 1) / alongSegs;
      const P = (u, v) => {
        const a = lerp(lerp(p00, p10, u), lerp(p01, p11, u), v);
        const b = lerp(lerp(p00, p01, v), lerp(p10, p11, v), u);
        void b;
        const sag = Math.sin(u * Math.PI) * Math.sin(v * Math.PI) * bulge;
        return [a[0], a[1] - sag, a[2]];
      };
      const q00 = P(u0, v0), q10 = P(u1, v0), q11 = P(u1, v1), q01 = P(u0, v1);
      const c = colFn ? colFn((u0 + u1) / 2, (v0 + v1) / 2) : mixc(colBot ?? colTop, colTop, (v0 + v1) / 2);
      // pick winding so normal faces +Y-ish (up)
      const n = vcross(vsub(q10, q00), vsub(q01, q00));
      if (n[1] < 0) m.quad(q00, q01, q11, q10, c); else m.quad(q00, q10, q11, q01, c);
    }
  }
}

/** Big rounded stratified boulder: height-banded strata tones + sunlit top + optional moss cap. */
export function addStratRock(m, rnd, { x, y = 0, z, rx, ry, rz, cols, bands = 4, moss = 0.35, P = PAL_COMMON, seg = 8, rings = 5, jit = 0.19, yaw = null, mossGold = false }) {
  const y0 = y; const tall = ry * 1.72;
  const mossC = mossGold ? P.mossGold : P.moss[2 + Math.floor(rnd() * 2)];
  addBlob(m, {
    center: [x, y + ry * 0.84, z], radii: [rx, ry, rz], seg, rings, rot: [0, yaw ?? rnd() * 360, 0], floor: y,
    jitter: (sx, sy, sz) => 1 + jit * (Math.sin(sx * 3.1 + ry * 5.3) * 0.5 + Math.cos(sz * 2.7 + rx * 4.1) * 0.32 + Math.sin(sy * 3.7 + x) * 0.18),
    colorFn: (c, n) => {
      const up = clamp01(n[1] * 0.5 + 0.5);
      const yn = clamp01((c[1] - y0) / tall);
      const fi = yn * (bands - 1); const i0 = Math.min(cols.length - 1, Math.floor(fi));
      const i1 = Math.min(cols.length - 1, i0 + 1);
      const base = mixc(cols[i0], cols[i1], (fi - i0) * 0.6);
      const band = 0.9 + 0.16 * hash3(Math.floor(fi), i0, rx);
      let col = scalec(base, band * (0.62 + 0.52 * up));
      if (moss > 0 && up > 0.6) col = mixc(col, mossC, moss * ((up - 0.6) / 0.4));
      return vary(col, rnd, 0.05);
    },
  });
}

/** Moss drape hanging over a vertical rock face (flattened mossy blob bulging out along `dir` = [dx, dz]). */
export function addMossDrape(m, rnd, { x, y, z, w = 0.7, h = 0.7, dir = [0, 1], thick = 0.16, P = PAL_COMMON, gold = false }) {
  const col = gold ? P.mossGold : P.moss[1 + Math.floor(rnd() * 3)];
  const dark = P.mossDark; const len = Math.hypot(dir[0], dir[1]) || 1; const dx = dir[0] / len, dz = dir[1] / len;
  addBlob(m, {
    center: [x + dx * thick * 0.4, y, z + dz * thick * 0.4], radii: [w, h, thick], seg: 7, rings: 4, rot: [0, Math.atan2(dx, dz), 0],
    jitter: (sx, sy, sz) => 1 + 0.16 * Math.sin(sx * 4.3 + sy * 3.1 + sz * 2.3 + rnd()),
    colorFn: (c, n) => {
      const up = clamp01(n[1] * 0.5 + 0.5);
      const base = mixc(dark, col, 0.25 + 0.65 * up);
      return scalec(vary(base, rnd, 0.08), 0.78 + 0.34 * up);
    },
  });
}

/** Winding-safe helpers for custom meshes: orient triangle/quad so its face normal agrees with `out`. */
export function addTriFacing(m, a, b, c, col, out) {
  const n = vcross(vsub(b, a), vsub(c, a));
  if (vdot(n, out) < 0) m.tri(a, c, b, col); else m.tri(a, b, c, col);
}
export function addQuadFacing(m, a, b, c, d, col, out) {
  const n = vcross(vsub(b, a), vsub(c, a));
  if (vdot(n, out) < 0) { m.tri(a, c, b, col); m.tri(a, d, c, col); } else { m.tri(a, b, c, col); m.tri(a, c, d, col); }
}

export { rng as makeRng };
