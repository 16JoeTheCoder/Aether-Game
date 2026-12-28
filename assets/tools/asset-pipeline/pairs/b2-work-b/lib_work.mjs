// lib_work.mjs - shared helpers for Pair B (Work) Wave 1: workshop, market_stalls, granary.
// Built on the gate batch libs (lib_b.mjs = gate lib_gate.mjs with pair paths, lib_megakit.mjs = gate
// MegaKit loader). Adds: shared palette, modular shape builders (plinth, planks, cloth sheets,
// valances, sacks, barrels, crates, baskets, rubble, scaffolding, ladder), kit colour grading,
// and the common pipeline writer (LOD0 + authored LOD1 via gltfpack, .tscn with box colliders,
// JSON metadata, layer-1 copies).
import fs from 'node:fs';
import path from 'node:path';
import {
  HERE, GATE_MODELS, GODOT_MODELS, LOD, writeColourGlb, gltfpack, meshBounds, addBox, addBeam, addBlob, addSpike, addTube, addPoly, addMesh, ColourMesh,
  hex, mixc, scalec, addc, clampc, hash3, rng, eulerBasis, applyBasis, vadd, vsub, vmul, vlen, vnorm, vcross, vdot, vlerp, DEG, readGlb, addCrystal,
} from './lib_b.mjs';
import { addKit, kitTris } from './lib_megakit.mjs';

export {
  HERE, GATE_MODELS, GODOT_MODELS, LOD, writeColourGlb, gltfpack, meshBounds, addBox, addBeam, addBlob, addSpike, addTube, addPoly, addMesh, ColourMesh,
  hex, mixc, scalec, addc, clampc, hash3, rng, eulerBasis, applyBasis, vadd, vsub, vmul, vlen, vnorm, vcross, vdot, vlerp, DEG, readGlb, addKit, kitTris, addCrystal,
};

// ── PAIR B / WORK PALETTE (sRGB hex -> linear). Qwen: retune here first. ────────────────────────
export const P = {
  timber: hex('#6a4a2c'), timberDark: hex('#402c1b'), timberDeep: hex('#2c1e14'), timberLight: hex('#8a673c'), timberGrey: hex('#6e6353'),
  plank: hex('#a07d4e'), plankPale: hex('#bf9a63'), plankRed: hex('#8a5a3a'), cutWood: hex('#d2ad72'),
  char: hex('#221b17'), charMid: hex('#3b2d23'), soot: hex('#15120f'), ash: hex('#4a4540'),
  stone: [hex('#918a7c'), hex('#7f796d'), hex('#9d9587'), hex('#878074'), hex('#6f6a5f')],
  stoneMoss: hex('#6a7558'), stoneDark: hex('#5a544b'), mortar: hex('#46413b'), step: hex('#8d8679'), stepLight: hex('#a59d8d'),
  roofTile: hex('#5f4134'), roofTileDark: hex('#33221b'), roofMoss: hex('#56604c'),
  iron: hex('#34363c'), ironLight: hex('#6a6d76'), ironRust: hex('#7a4e36'),
  glass: hex('#22344a'), glow: hex('#f5b64c'), candle: hex('#ffe2a0'),
  clay: hex('#a96a42'), clayLight: hex('#c88a58'), clayDark: hex('#7c4b2d'),
  leaf: hex('#4f7a36'), leafLight: hex('#6fa046'), leafDark: hex('#35592a'),
  straw: hex('#c9a65c'), strawDark: hex('#9a7a3c'), burlap: hex('#b59058'), burlapLight: hex('#cdab74'), burlapDark: hex('#8a6c40'),
  grain: hex('#d8b055'), grainLight: hex('#e8c874'), bread: hex('#c98a45'), breadDark: hex('#9c6530'),
  rope: hex('#9c855e'), canvas: hex('#e3d7bb'), canvasDirty: hex('#bfb08f'), canvasShade: hex('#a89a7c'),
  clothRed: hex('#a8322c'), clothRedDark: hex('#7a2420'), clothGold: hex('#e2b144'), clothGreen: hex('#2f7d5b'), clothGreenDark: hex('#1f5740'),
  clothBlue: hex('#2e5f96'), clothBlueDark: hex('#1f426c'), clothPlum: hex('#7a3f76'), clothTeal: hex('#2f8a8a'), clothCream: hex('#f0e4c8'),
  clothOrange: hex('#d8782f'), clothRose: hex('#d0707a'),
  plaster: hex('#d2c4a6'), plasterDirty: hex('#bfb091'), plasterWarm: hex('#dccba6'),
  vegGreen: hex('#6fa340'), vegOrange: hex('#e08a2e'), vegRed: hex('#c53a34'), vegYellow: hex('#e7c34a'), vegPurple: hex('#6c4582'), vegPale: hex('#d9d2a0'),
  wheat: hex('#d9b45a'), wheatDark: hex('#ad8938'), fish: hex('#9fb0b8'), fishDark: hex('#6d7f8a'),
};

export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const pick = (arr, r) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];
export const vary = (c, rnd, amt = 0.1) => scalec(c, 1 - amt + rnd() * amt * 2);
export const lerp = (a, b, t) => a + (b - a) * t;

// ── basic custom shapes ─────────────────────────────────────────────────────────────────────────
/** Lathe around Y at (x,y,z): profile = [[radius, dy], ...] bottom → top. */
export function addLathe(mesh, { x = 0, y = 0, z = 0, profile, sides = 10, phase = 0, colFn, capTop = true, capBottom = true, topCol = null, bottomCol = null }) {
  if (LOD.simple) sides = Math.max(5, Math.min(8, Math.round(sides * 0.7)));
  const ring = (r, py) => Array.from({ length: sides }, (_, i) => { const a = phase + (i / sides) * Math.PI * 2; return [x + r * Math.sin(a), y + py, z + r * Math.cos(a)]; });
  const rings = profile.map(([r, py]) => ring(r, py));
  for (let b = 0; b + 1 < profile.length; b += 1) for (let i = 0; i < sides; i += 1) {
    const j = (i + 1) % sides;
    mesh.quad(rings[b][i], rings[b][j], rings[b + 1][j], rings[b + 1][i], colFn ? colFn(b, i) : P.timber);
  }
  for (let i = 1; i + 1 < sides; i += 1) {
    if (capBottom && profile[0][0] > 1e-6) mesh.tri([x, y + profile[0][1], z], rings[0][i + 1], rings[0][i], colFn ? (bottomCol ?? colFn(-1, i)) : P.timberDark);
    if (capTop && profile.at(-1)[0] > 1e-6) mesh.tri([x, y + profile.at(-1)[1], z], rings.at(-1)[i], rings.at(-1)[i + 1], colFn ? (topCol ?? colFn(profile.length, i)) : P.timberLight);
  }
}

/** Bevelled stone block with palette colour + jitter. */
export function addStone(mesh, rnd, { center, size, color = null, bevel = 0.026, rotY = 0, darken = 0, tiltX = 0, tiltZ = 0, mossy = 0.07 }) {
  let base = color;
  if (!base) {
    const r = rnd();
    if (darken > 0.5) base = r < 0.6 ? P.stoneDark : P.charMid;
    else if (r < mossy + darken * 0.14) base = mixc(P.stoneMoss, P.stoneDark, 0.4);
    else if (r < mossy + 0.04 + darken * 0.16) base = P.stoneDark;
    else base = pick(P.stone, rnd());
  }
  base = darken > 0 ? mixc(base, P.char, clamp01(darken) * 0.72) : base;
  const c = vary(base, rnd, 0.09);
  addBox(mesh, { center, size, bevel, color: c, edgeColor: scalec(c, 1.17), basis: eulerBasis([tiltX, rotY, tiltZ]) });
}

/**
 * Stone plinth ring around rectangle [x0,x1] x [z0,z1] (outer face at x0/x1/z0/z1), courses of
 * individually bevelled stones over a dark mortar core. `skip(side, along, worldX, worldZ, course)`
 * and `gap(side, along, worldX, worldZ, course)` omit stones. Sides: front(+Z) back(-Z) right(+X) left(-X).
 */
export function addPlinth(mesh, rnd, { x0, x1, z0, z1, courses = 2, stoneH = 0.17, depth = 0.28, protrude = 0.03, skip = null, gap = null, darken = 0, mossy = 0.07, core = true, coreH = null, blockW = [0.56, 0.52] }) {
  const sides = [
    { name: 'front', axis: 'x', fixed: z1, out: 1, a0: x0 - 0.14, a1: x1 + 0.14 },
    { name: 'back', axis: 'x', fixed: z0, out: -1, a0: x0 - 0.14, a1: x1 + 0.14 },
    { name: 'right', axis: 'z', fixed: x1, out: 1, a0: z0 + 0.26, a1: z1 - 0.26 },
    { name: 'left', axis: 'z', fixed: x0, out: -1, a0: z0 + 0.26, a1: z1 - 0.26 },
  ];
  let count = 0;
  const h = stoneH;
  for (const s of sides) {
    const cH = coreH ?? h * courses;
    if (core && cH > 0.02) {
      const len = s.a1 - s.a0, mid = (s.a0 + s.a1) / 2;
      const c = s.axis === 'x' ? { center: [mid, cH / 2, s.fixed - s.out * 0.06], size: [len - 0.1, cH, 0.14] } : { center: [s.fixed - s.out * 0.06, cH / 2, mid], size: [0.14, cH, len - 0.1] };
      if (!(gap && gap(s.name, mid, c.center[0], c.center[2], -1))) addBox(mesh, { ...c, bevel: 0, color: scalec(P.mortar, 1 - darken * 0.4) });
    }
    for (let course = 0; course < courses; course += 1) {
      const y = h * (course + 0.5);
      let pos = s.a0 + (course % 2 ? 0.17 : 0);
      if (pos > s.a0 + 0.05) { // starter half block
        const w = 0.17;
        const cx = s.axis === 'x' ? s.a0 + w / 2 : s.fixed;
        const cz = s.axis === 'x' ? s.fixed : s.a0 + w / 2;
        if (!shouldSkip(s, cx, cz, course)) count += emitStone(mesh, rnd, s, s.a0 + w / 2, y, w, h, depth, protrude, darken, mossy);
        pos = s.a0 + w + 0.012;
      }
      while (pos < s.a1 - 0.02) {
        let w = blockW[0] + rnd() * blockW[1];
        if (s.a1 - (pos + w) < 0.32) w = s.a1 - pos;
        const centre = pos + w / 2;
        pos += w + 0.012;
        if (skip && skip(s.name, centre, course)) continue;
        const cx = s.axis === 'x' ? centre : s.fixed;
        const cz = s.axis === 'x' ? s.fixed : centre;
        if (gap && gap(s.name, centre, cx, cz, course)) continue;
        count += emitStone(mesh, rnd, s, centre, y, w, h, depth, protrude, darken, mossy);
      }
    }
  }
  return count;
  function shouldSkip(s, cx, cz, course) {
    const along = s.axis === 'x' ? cx : cz;
    if (skip && skip(s.name, along, course)) return true;
    if (gap && gap(s.name, along, cx, cz, course)) return true;
    return false;
  }
}
function emitStone(mesh, rnd, s, centre, y, w, h, depth, protrude, darken, mossy) {
  const d = depth * (0.9 + rnd() * 0.2);
  const off = s.fixed + s.out * (0.02 + protrude + rnd() * 0.035);
  const size = s.axis === 'x' ? [w, h * (0.94 + rnd() * 0.1), d] : [d, h * (0.94 + rnd() * 0.1), w];
  const center = s.axis === 'x' ? [centre, y + (rnd() - 0.5) * 0.012, off] : [off, y + (rnd() - 0.5) * 0.012, centre];
  addStone(mesh, rnd, { center, size, rotY: (rnd() - 0.5) * 2.5, darken, tiltX: (rnd() - 0.5) * 1.5, mossy });
  return 1;
}

/** Plank floor / deck: n planks running along axis ('x' or 'z') covering [x0,x1] x [z0,z1] at top y. */
export function addPlankDeck(mesh, rnd, { x0, x1, z0, z1, y, axis = 'x', n = 6, thick = 0.05, colA = P.plank, colB = P.plankPale, jitter = 0.02, skip = null }) {
  const span = axis === 'x' ? (z1 - z0) : (x1 - x0);
  const w = span / n;
  for (let i = 0; i < n; i += 1) {
    if (skip && skip(i)) continue;
    const c = vary(i % 2 ? colA : colB, rnd, 0.07);
    if (axis === 'x') {
      const len = (x1 - x0) - rnd() * 0.06;
      const cx = (x0 + x1) / 2 + (rnd() - 0.5) * 0.03;
      addBox(mesh, { center: [cx, y - thick / 2, z0 + w * (i + 0.5)], size: [len, thick, w - 0.022], bevel: 0.012, color: c, edgeColor: scalec(c, 1.15), basis: eulerBasis([0, (rnd() - 0.5) * 0.8, (rnd() - 0.5) * jitter * 40]) });
    } else {
      const len = (z1 - z0) - rnd() * 0.06;
      const cz = (z0 + z1) / 2 + (rnd() - 0.5) * 0.03;
      addBox(mesh, { center: [x0 + w * (i + 0.5), y - thick / 2, cz], size: [w - 0.022, thick, len], bevel: 0.012, color: c, edgeColor: scalec(c, 1.15), basis: eulerBasis([(rnd() - 0.5) * jitter * 40, 0, 0]) });
    }
  }
}

/** Single plank (bevelled box), centre position, optional tilt. */
export function addPlank(mesh, rnd, { x, y, z, len, wid, thick = 0.05, axis = 'x', rotY = 0, rotZ = 0, rotX = 0, color = null }) {
  const c = vary(color ?? (rnd() < 0.5 ? P.plank : P.plankPale), rnd, 0.07);
  addBox(mesh, { center: [x, y, z], size: axis === 'x' ? [len, thick, wid] : [wid, thick, len], bevel: Math.min(0.014, thick * 0.3), color: c, edgeColor: scalec(c, 1.15), basis: eulerBasis([rotX, rotY, rotZ]) });
}

// ── CLOTH (awnings, valances, banners) ──────────────────────────────────────────────────────────
function emitClothQuad(mesh, a, b, c, d, topCol, botCol) {
  mesh.tri(a, b, c, topCol); mesh.tri(a, c, d, topCol);
  mesh.tri(a, c, b, botCol); mesh.tri(a, d, c, botCol);
}
/**
 * Striped sloping cloth awning. Back edge (z0) at height yBack, front edge (z1) at yFront.
 * `stripes`: array of linear colours cycled across X. `sag`: mid-span droop (m). `tear(u,v)` drops cells.
 * Each cell is a thin double-sided quad (top + underside a bit darker).
 */
export function addClothAwning(mesh, { x0, x1, z0, z1, yBack, yFront, stripes, nAcross = 8, nDeep = 4, stripeCount = 0, sag = 0.07, sagZ = 0.03, tear = null, shade = 1.0, botMul = 0.72, thickness = 0.02, scallopFront = 0, foldAmp = 0.045, folds = 0 }) {
  if (LOD.simple) { nAcross = Math.max(2, Math.round(nAcross / 2)); nDeep = Math.max(1, Math.round(nDeep / 2)); }
  const nS = stripeCount || Math.max(3, stripes.length);
  const segW = (x1 - x0) / nS;
  const cols = Math.max(nS, nAcross);
  const nF = folds || Math.max(2, Math.round(nS / 2));
  const P3 = (u, v, dy = 0) => {
    const x = lerp(x0, x1, u), z = lerp(z0, z1, v);
    const s = Math.sin(Math.PI * clamp01(u)) ** 0.85 * Math.sin(Math.PI * clamp01(v));
    const fold = Math.sin(u * Math.PI * 2 * nF) * Math.sin(Math.PI * clamp01(v));
    const y = lerp(yBack, yFront, v) - sag * s - sagZ * Math.sin(Math.PI * clamp01(u)) * (0.4 + 0.6 * v) + foldAmp * fold + dy;
    return [x, y, z];
  };
  for (let i = 0; i < cols; i += 1) for (let j = 0; j < nDeep; j += 1) {
    const u0 = i / cols, u1 = (i + 1) / cols, v0 = j / nDeep, v1 = (j + 1) / nDeep;
    if (tear && tear((u0 + u1) / 2, (v0 + v1) / 2)) continue;
    const si = Math.min(nS - 1, Math.floor(((u0 + u1) / 2) * nS));
    const base = stripes[si % stripes.length];
    const n = 0.93 + 0.12 * hash3(i * 1.7, j * 1.3, si * 0.7);
    const valley = clamp01(-Math.sin(((u0 + u1) / 2) * Math.PI * 2 * nF)) * 0.22;
    const top = scalec(base, shade * n * (1 - valley)), bot = scalec(base, shade * n * botMul * (1 - valley * 0.6));
    const a = P3(u0, v0), b = P3(u1, v0), c = P3(u1, v1), d = P3(u0, v1);
    const t = thickness;
    emitClothQuad(mesh, a, b, c, d, top, bot);
    // front + back + side hem slivers where the cloth ends (skip interior shared edges for budget)
    if (j === nDeep - 1) { mesh.quad([d[0], d[1] - t, d[2]], [c[0], c[1] - t, c[2]], c, d, bot); }
    if (j === 0) { mesh.quad(a, b, [b[0], b[1] - t, b[2]], [a[0], a[1] - t, a[2]], bot); }
    if (i === 0 || (tear && tear(u0 - 0.01, (v0 + v1) / 2))) { mesh.quad(a, d, [d[0], d[1] - t, d[2]], [a[0], a[1] - t, a[2]], bot); }
    if (i === cols - 1 || (tear && tear(u1 + 0.01, (v0 + v1) / 2))) { mesh.quad(b, [b[0], b[1] - t, b[2]], [c[0], c[1] - t, c[2]], c, bot); }
  }
  void segW;
  if (scallopFront > 0) {
    // triangular rake of the front cloth edge between segments (visual zig-zag hem)
    for (let i = 0; i < nS; i += 1) {
      const ua = i / nS, ub = (i + 1) / nS;
      if (tear && (tear((ua + ub) / 2, 0.96) || tear(ua + 0.02, 0.96) || tear(ub - 0.02, 0.96))) continue;
      const a = P3(ua, 1), b = P3(ub, 1), m = P3((ua + ub) / 2, 1.06 + scallopFront * 0.35, -scallopFront * 0.2);
      const col = scalec(stripes[i % stripes.length], shade * 0.88);
      mesh.tri(a, b, m, col); mesh.tri(b, a, m, scalec(col, botMul));
    }
  }
}

/** Hanging valance along X at z: nFlaps pointed flaps from yTop down by `drop` (plus a point). */
export function addValance(mesh, { x0, x1, z, yTop, drop = 0.30, stripes, nFlaps = 8, thickness = 0.03, lean = 0, tip = 0.12, shade = 0.95, skipList = [] }) {
  if (LOD.simple) nFlaps = Math.max(2, Math.round(nFlaps / 2));
  const w = (x1 - x0) / nFlaps;
  for (let i = 0; i < nFlaps; i += 1) {
    if (skipList.includes(i)) continue;
    const col = scalec(stripes[i % stripes.length], shade * (0.92 + 0.12 * hash3(i, 3.1, 1.7)));
    const xa = x0 + i * w + 0.006, xb = x0 + (i + 1) * w - 0.006, xm = (xa + xb) / 2;
    const yb = yTop - drop, yp = yb - tip;
    const zb = z + lean, zt = z;
    const T = 0.012;
    // front face (+Z) and back face (-Z) as pentagon fans
    for (const [sgn, mul] of [[1, 1.0], [-1, 0.7]]) {
      const zf = zb * 1 + sgn * T, zt2 = zt + sgn * T;
      const c = scalec(col, mul);
      const tl = [xa, yTop, zt2], tr = [xb, yTop, zt2], br = [xb, yb, zf], bl = [xa, yb, zf], pt = [xm, yp, zf];
      const quad = (p, q, r, s) => { if (sgn > 0) mesh.quad(p, q, r, s, c); else mesh.quad(p, s, r, q, c); };
      quad(tl, tr, br, bl); // upper rect
      if (sgn > 0) mesh.tri(bl, br, pt, c); else mesh.tri(br, bl, pt, c);
    }
    // bottom edge thickness slivers (left/right tiny vertical strips + point)
    mesh.quad([xa, yb, zb - T], [xb, yb, zb - T], [xb, yb, zb + T], [xa, yb, zb + T], scalec(col, 0.6));
  }
}

/** Free-hanging vertical banner / rag in the XZ orientation `rotY` (0 = faces +Z). Folded drape with
 *  valley shading: the cloth is pinned at the top and ripples outward toward the hem. */
export function addBanner(mesh, { x, y, z, w = 0.5, h = 1.0, rotY = 0, col = P.clothRed, col2 = P.clothGold, tilt = 0, ragged = 0, rows = 4, emblem = true, sway = 0, fold = 0.055 }) {
  if (LOD.simple) rows = 2;
  const a = rotY * DEG, c0 = Math.cos(a), s0 = Math.sin(a);
  const X = (lx, ly, lz) => [x + lx * c0 + lz * s0, y + ly, z - lx * s0 + lz * c0];
  const T = 0.018;
  const nC = LOD.simple ? 1 : 3;
  const zoff = (u, v) => tilt * v + sway * Math.sin(Math.PI * v) + fold * Math.sin(u * Math.PI * 3.4 + v * 1.8) * (0.25 + 0.75 * v);
  for (let r = 0; r < rows; r += 1) {
    const v0 = r / rows, v1 = (r + 1) / rows;
    const y0 = -h * v0, y1 = -h * v1;
    const shrink0 = ragged ? ragged * v0 * 0.25 : 0, shrink1 = ragged ? ragged * v1 * 0.35 : 0;
    const wl0 = -w / 2 + shrink0 * 0.6, wr0 = w / 2 - shrink0;
    const wl1 = -w / 2 + shrink1 * 0.6, wr1 = w / 2 - shrink1;
    for (let c = 0; c < nC; c += 1) {
      const ua = c / nC, ub = (c + 1) / nC;
      const jigA = ragged && r === rows - 1 ? (hash3(ua * 9.1, 2.3, 5.7) - 0.5) * 0.16 * h : 0;
      const jigB = ragged && r === rows - 1 ? (hash3(ub * 9.1, 2.3, 5.7) - 0.5) * 0.16 * h : 0;
      const ax0 = lerp(wl0, wr0, ua), ax1 = lerp(wl0, wr0, ub);
      const bx0 = lerp(wl1, wr1, ua), bx1 = lerp(wl1, wr1, ub);
      const az0 = zoff(ua, v0), az1 = zoff(ub, v0), bz0 = zoff(ua, v1), bz1 = zoff(ub, v1);
      const shade = 0.84 + 0.16 * (0.5 + 0.5 * Math.cos((ua + ub) * 0.5 * Math.PI * 3.4 + (v0 + v1) * 0.5 * 1.8)) + 0.05 * hash3(r, c, 1.1);
      const colR = scalec(r % 2 ? col : mixc(col, col2, 0.12), shade * (0.9 + 0.14 * v0));
      const p = [X(ax0, y0, az0 + T), X(ax1, y0, az1 + T), X(bx1, y1 - jigB, bz1 + T), X(bx0, y1 - jigA, bz0 + T)];
      const q = [X(ax0, y0, az0 - T), X(ax1, y0, az1 - T), X(bx1, y1 - jigB, bz1 - T), X(bx0, y1 - jigA, bz0 - T)];
      emitClothQuad(mesh, p[0], p[1], p[2], p[3], colR, scalec(colR, 0.68));
      emitClothQuad(mesh, q[1], q[0], q[3], q[2], scalec(colR, 0.82), scalec(colR, 0.64));
    }
  }
  if (emblem && !LOD.simple) {
    // simple painted diamond emblem on the upper half
    const cy = -h * 0.28, rr = Math.min(w, h) * 0.2;
    const ez = tilt * 0.28 + sway * Math.sin(Math.PI * 0.28) + T + 0.014;
    const cc = X(0, cy, ez);
    const pts = [X(0, cy + rr, ez), X(rr * 0.75, cy, ez), X(0, cy - rr, ez), X(-rr * 0.75, cy, ez)];
    mesh.tri(pts[0], pts[1], pts[2], col2); mesh.tri(pts[0], pts[2], pts[3], col2);
    void cc;
  }
}

// ── PROPS: sacks, barrels, crates, baskets, pots, rubble, scaffold, ladder ──────────────────────
/** Plump burlap sack lying or standing (addBlob body + tied neck + darker seam). */
export function addSack(mesh, rnd, { x = 0, y = 0, z = 0, s = 1, rotY = 0, lying = false, color = null, darken = 0 }) {
  const base = mixc(color ?? P.burlap, P.burlapDark, darken);
  const seg = LOD.simple ? 5 : 8, rings = LOD.simple ? 3 : 5;
  const jitter = (a, b, c) => 1 + 0.08 * Math.sin(a * 5 + b * 3) * Math.cos(c * 4);
  if (!lying) {
    addBlob(mesh, { center: [x, y + 0.34 * s, z], radii: [0.30 * s, 0.36 * s, 0.25 * s], seg, rings, color: base, colorFn: (c, n) => scalec(mixc(base, P.burlapLight, clamp01(n[1] * 0.5 + 0.4) * 0.5), 0.86 + 0.2 * hash3(c[0] * 7, c[1] * 7, c[2] * 7)), rot: [0, rotY, 0], jitter, floor: y + 0.005 });
    // gathered neck + tie
    const a = rotY * DEG, tx = x + Math.sin(a) * 0, tz = z;
    addLathe(mesh, { x: tx, y: y + 0.62 * s, z: tz, sides: 6, profile: [[0.11 * s, 0], [0.15 * s, 0.06 * s], [0.05 * s, 0.13 * s], [0.09 * s, 0.19 * s]], colFn: (b) => b === 1 ? scalec(P.rope, 0.9) : vary(base, rnd, 0.06) });
  } else {
    addBlob(mesh, { center: [x, y + 0.20 * s, z], radii: [0.40 * s, 0.20 * s, 0.28 * s], seg, rings, color: base, colorFn: (c, n) => scalec(mixc(base, P.burlapLight, clamp01(n[1] * 0.5 + 0.4) * 0.45), 0.86 + 0.2 * hash3(c[0] * 7, c[1] * 7, c[2] * 7)), rot: [0, rotY, 0], jitter, floor: y + 0.004 });
    const a = rotY * DEG;
    addBox(mesh, { center: [x + Math.cos(a) * 0.4 * s, y + 0.20 * s, z - Math.sin(a) * 0.4 * s], size: [0.14 * s, 0.13 * s, 0.10 * s], bevel: 0.02, color: scalec(P.rope, 0.9), basis: eulerBasis([0, rotY, 0]) });
  }
}
/** Hay / straw bale. */
export function addBale(mesh, rnd, { x = 0, y = 0, z = 0, rotY = 0, w = 0.9, h = 0.5, d = 0.55, col = P.straw, darken = 0 }) {
  const c = vary(mixc(col, P.strawDark, darken), rnd, 0.08);
  addBox(mesh, { center: [x, y + h / 2, z], size: [w, h, d], bevel: 0.045, color: c, edgeColor: scalec(c, 1.16), basis: eulerBasis([0, rotY, 0]) });
  if (!LOD.simple) for (const off of [-w * 0.26, w * 0.26]) {
    const a = rotY * DEG;
    addBox(mesh, { center: [x + Math.cos(a) * off, y + h / 2, z - Math.sin(a) * off], size: [0.045, h + 0.025, d + 0.025], bevel: 0.012, color: P.rope, basis: eulerBasis([0, rotY, 0]) });
  }
}
/** Barrel: bulged lathe staves + iron hoops + plank lid. */
export function addBarrel(mesh, rnd, x, z, { r = 0.30, h = 0.74, y0 = 0, rot = 0, stave = P.timber, hoop = P.iron, broken = false, hoops = true } = {}) {
  const sides = LOD.simple ? 8 : 12;
  const prof = [[r * 0.82, 0], [r * 0.96, h * 0.18], [r, h * 0.5], [r * 0.96, h * 0.82], [r * 0.82, h]];
  addLathe(mesh, {
    x, y: y0, z, sides, phase: rot, profile: prof,
    colFn: (b, i) => vary(scalec(stave, 0.86 + 0.26 * ((i % 2) ? 1 : 0.72)), rnd, 0.06),
    topCol: vary(P.plankPale, rnd, 0.07), bottomCol: P.timberDark,
  });
  if (hoops) {
    for (const [rr, dy] of [[r * 0.90, h * 0.14], [r * 1.015, h * 0.36], [r * 1.015, h * 0.64], [r * 0.90, h * 0.86]]) {
      if (broken && dy > h * 0.5) continue;
      addLathe(mesh, { x, y: y0 + dy - 0.022, z, sides, phase: rot, profile: [[rr + 0.012, 0], [rr + 0.012, 0.045]], colFn: () => hoop, capTop: false, capBottom: false });
    }
  }
}
/** Wooden crate: bevelled body, corner battens, top/bottom rails and a diagonal brace on the +Z/-Z faces. */
export function addCrate(mesh, rnd, { x = 0, y = 0, z = 0, w = 0.58, h = 0.54, d = 0.58, rotY = 0, color = null, open = false, darken = 0, produce = null, slats = false }) {
  const base = mixc(vary(color ?? P.plank, rnd, 0.08), P.charMid, darken * 0.6);
  const B = eulerBasis([0, rotY, 0]);
  const at = (lx, ly, lz) => vadd([x, y, z], [lx * Math.cos(rotY * DEG) + lz * Math.sin(rotY * DEG), ly, -lx * Math.sin(rotY * DEG) + lz * Math.cos(rotY * DEG)]);
  if (slats && !LOD.simple) {
    // open slatted crate: 3 horizontal side slats per face + corner posts + floor
    const n = 4, sh = h / n;
    for (let k = 0; k < n; k += 1) {
      const ly = sh * (k + 0.5);
      const c = vary(base, rnd, 0.07);
      addBox(mesh, { center: at(0, ly, d / 2 - 0.02), size: [w, sh * 0.72, 0.035], bevel: 0.01, color: c, basis: B });
      addBox(mesh, { center: at(0, ly, -d / 2 + 0.02), size: [w, sh * 0.72, 0.035], bevel: 0.01, color: c, basis: B });
      addBox(mesh, { center: at(w / 2 - 0.02, ly, 0), size: [0.035, sh * 0.72, d], bevel: 0.01, color: c, basis: B });
      addBox(mesh, { center: at(-w / 2 + 0.02, ly, 0), size: [0.035, sh * 0.72, d], bevel: 0.01, color: c, basis: B });
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) addBox(mesh, { center: at(sx * (w / 2 - 0.035), h / 2, sz * (d / 2 - 0.035)), size: [0.07, h, 0.07], bevel: 0.014, color: scalec(base, 0.86), basis: B });
    addBox(mesh, { center: at(0, 0.02, 0), size: [w - 0.02, 0.04, d - 0.02], bevel: 0.01, color: scalec(base, 0.8), basis: B });
  } else {
    addBox(mesh, { center: [x, y + h / 2, z], size: [w, h, d], bevel: 0.03, color: base, edgeColor: scalec(base, 1.16), basis: B });
    if (!LOD.simple) {
      const bt = 0.055, bc = scalec(base, 0.8);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) addBox(mesh, { center: at(sx * (w / 2 - bt / 2 + 0.012), h / 2, sz * (d / 2 - bt / 2 + 0.012)), size: [bt, h + 0.012, bt], bevel: 0, color: vary(bc, rnd, 0.06), basis: B });
      for (const sy of [0.045, h - 0.045]) {
        addBox(mesh, { center: at(0, sy, d / 2 + 0.008), size: [w + 0.02, bt, 0.03], bevel: 0, color: vary(bc, rnd, 0.06), basis: B });
        addBox(mesh, { center: at(0, sy, -d / 2 - 0.008), size: [w + 0.02, bt, 0.03], bevel: 0, color: vary(bc, rnd, 0.06), basis: B });
        addBox(mesh, { center: at(w / 2 + 0.008, sy, 0), size: [0.03, bt, d + 0.02], bevel: 0, color: vary(bc, rnd, 0.06), basis: B });
        addBox(mesh, { center: at(-w / 2 - 0.008, sy, 0), size: [0.03, bt, d + 0.02], bevel: 0, color: vary(bc, rnd, 0.06), basis: B });
      }
      // diagonal braces on ±X faces
      for (const sx of [-1, 1]) {
        const from = at(sx * (w / 2 + 0.006), 0.07, -d / 2 + 0.07), to = at(sx * (w / 2 + 0.006), h - 0.07, d / 2 - 0.07);
        addBeam(mesh, { from, to, width: 0.05, height: 0.028, bevel: 0, color: vary(bc, rnd, 0.06), up: [sx, 0, 0] });
      }
    }
  }
  if (open && produce) addProduceHeap(mesh, rnd, { x, y: y + h - 0.02, z, w: w * 0.82, d: d * 0.82, kind: produce, count: 9, rotY });
}
/** Produce heap (veg | bread | fish | grain | cloth): small faceted blobs in a w×d area. */
export function addProduceHeap(mesh, rnd, { x = 0, y = 0, z = 0, w = 0.5, d = 0.5, kind = 'veg', count = 9, rotY = 0, level = 0.06 }) {
  const palette = { veg: [P.vegGreen, P.vegOrange, P.vegRed, P.vegYellow, P.vegGreen], bread: [P.bread, P.breadDark, hex('#e0b070')], fish: [P.fish, P.fishDark, hex('#c8d4d8')], grain: [P.grain, P.grainLight, P.wheat], cloth: [P.clothRed, P.clothBlue, P.clothGold] }[kind] || [P.vegGreen];
  if (LOD.simple) count = Math.max(3, Math.round(count / 3));
  const a = rotY * DEG;
  for (let i = 0; i < count; i += 1) {
    const lx = (rnd() - 0.5) * w, lz = (rnd() - 0.5) * d, ly = level + rnd() * 0.05;
    const px = x + lx * Math.cos(a) + lz * Math.sin(a), pz = z - lx * Math.sin(a) + lz * Math.cos(a);
    const c = vary(pick(palette, rnd()), rnd, 0.08);
    if (kind === 'bread') addBlob(mesh, { center: [px, y + ly, pz], radii: [0.13 + rnd() * 0.03, 0.07, 0.085], seg: 6, rings: 3, color: c, rot: [0, rnd() * 180, 0] });
    else if (kind === 'fish') addBlob(mesh, { center: [px, y + ly * 0.6, pz], radii: [0.16, 0.045, 0.06], seg: 6, rings: 3, color: c, rot: [0, rnd() * 180, 0] });
    else if (kind === 'cloth') addBox(mesh, { center: [px, y + ly + 0.03, pz], size: [0.26, 0.075, 0.16], bevel: 0.03, color: c, basis: eulerBasis([0, (rnd() - 0.5) * 30, 0]) });
    else addBlob(mesh, { center: [px, y + ly * 0.8, pz], radii: [0.075 + rnd() * 0.03, 0.07 + rnd() * 0.025, 0.075 + rnd() * 0.03], seg: 6, rings: 4, color: c, rot: [rnd() * 40, rnd() * 180, 0] });
  }
}
/** Wicker basket (open-top tapered lathe) + contents. */
export function addBasket(mesh, rnd, { x = 0, y = 0, z = 0, r = 0.26, h = 0.24, kind = 'veg', count = 8, colA = P.straw, colB = P.strawDark, handle = true }) {
  const sides = LOD.simple ? 7 : 10;
  addLathe(mesh, { x, y, z, sides, profile: [[r * 0.72, 0], [r * 0.9, h * 0.45], [r, h], [r * 0.9, h]], colFn: (b, i) => vary(b % 2 ? colA : colB, rnd, 0.08), capTop: false, bottomCol: colB });
  // inner floor + rim
  addLathe(mesh, { x, y: y + h * 0.35, z, sides, profile: [[r * 0.74, 0], [r * 0.74, 0.02]], colFn: () => colB, capTop: true, capBottom: false, topCol: scalec(colB, 0.8) });
  if (kind) addProduceHeap(mesh, rnd, { x, y: y + h * 0.45, z, w: r * 1.5, d: r * 1.5, kind, count: LOD.simple ? 3 : count, level: h * 0.25 });
  if (handle && !LOD.simple) {
    // arc handle over the top along X
    const pts = [];
    for (let k = 0; k <= 4; k += 1) { const t = k / 4; pts.push([x + lerp(-r * 0.92, r * 0.92, t), y + h + Math.sin(Math.PI * t) * r * 0.55, z]); }
    addTube(mesh, { points: pts, radii: 0.022, sides: 5, color: colB, cap: false });
  }
}
/** Clay pot (lathe) with optional sapling/plant. */
export function addPot(mesh, rnd, x, z, { s = 1, y0 = 0, col = P.clay, plant = false } = {}) {
  addLathe(mesh, { x, y: y0, z, sides: LOD.simple ? 6 : 9, profile: [[0.10 * s, 0], [0.16 * s, 0.10 * s], [0.18 * s, 0.22 * s], [0.12 * s, 0.32 * s], [0.14 * s, 0.36 * s]], colFn: (b, i) => vary(b === 2 ? mixc(col, P.clayLight, 0.4) : col, rnd, 0.07), topCol: P.clayDark });
  if (plant && !LOD.simple) addBlob(mesh, { center: [x, y0 + 0.46 * s, z], radii: [0.19 * s, 0.16 * s, 0.19 * s], seg: 6, rings: 4, color: vary(P.leaf, rnd, 0.12), colorFn: (c, n) => scalec(mixc(P.leafDark, P.leafLight, clamp01(n[1] * 0.5 + 0.5)), 0.9 + 0.2 * hash3(c[0] * 9, c[1] * 9, c[2] * 9)) });
}
/** Rubble: scattered bevelled stones + optional roof tiles inside an ellipse. */
export function addRubblePile(mesh, rnd, { cx, cz, rx, rz, count = 16, yMax = 0.6, big = 0.36, small = 0.12, darken = 0.3, tiles = 0, tileCol = null, y0 = 0, wood = 0 }) {
  if (LOD.simple) { count = Math.round(count * 0.35); tiles = Math.round(tiles * 0.3); wood = Math.round(wood * 0.4); }
  const D = clamp01(darken);
  for (let i = 0; i < count; i += 1) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd());
    const px = cx + Math.cos(a) * d * rx, pz = cz + Math.sin(a) * d * rz;
    const fall = 1 - d * d;
    // size gradation: many small chips, a few large blocks
    const size = lerp(small, big, Math.pow(rnd(), 1.45) * (0.42 + 0.58 * fall));
    const py = y0 + size * 0.32 + fall * yMax * (0.35 + 0.65 * rnd()) * 0.8;
    const isBlock = rnd() < 0.45;
    // graded sooty rubble: mid/dark stone base, charred chunks, size-correlated tone
    const bigTone = clamp01((size - small) / Math.max(1e-3, big - small));
    let c = mixc(pick(P.stone, rnd()), P.stoneDark, 0.42 + rnd() * 0.42);
    if (rnd() < 0.26) c = mixc(c, P.charMid, 0.55 + 0.3 * rnd());
    c = mixc(c, P.char, D * (0.5 + 0.38 * rnd()) + 0.08);
    c = scalec(c, 0.78 + 0.22 * bigTone + 0.14 * rnd());
    if (isBlock) addBox(mesh, { center: [px, py, pz], size: [size * (1.1 + rnd() * 0.5), size * (0.6 + rnd() * 0.3), size * (0.7 + rnd() * 0.4)], bevel: 0.03, color: vary(c, rnd, 0.1), edgeColor: scalec(c, 1.22), basis: eulerBasis([(rnd() - 0.5) * 40, rnd() * 180, (rnd() - 0.5) * 35]) });
    else addBlob(mesh, { center: [px, py, pz], radii: [size * 0.62, size * 0.45, size * 0.52], seg: 6, rings: 4, color: c, colorFn: (p, n) => scalec(c, 0.8 + 0.3 * hash3(p[0] * 5, p[1] * 5, p[2] * 5)), rot: [rnd() * 60, rnd() * 180, rnd() * 60], floor: y0 });
  }
  for (let i = 0; i < tiles; i += 1) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd());
    const px = cx + Math.cos(a) * d * rx, pz = cz + Math.sin(a) * d * rz;
    const py = y0 + 0.045 + (1 - d * d) * yMax * 0.5 * rnd();
    const tc = mixc(tileCol ?? P.roofTile, P.roofTileDark, 0.48 + rnd() * 0.4);
    addBox(mesh, { center: [px, py, pz], size: [0.34 + rnd() * 0.12, 0.055, 0.24 + rnd() * 0.08], bevel: 0.016, color: mixc(vary(tc, rnd, 0.12), P.char, 0.12 + D * 0.5), edgeColor: scalec(tc, 0.9), basis: eulerBasis([(rnd() - 0.5) * 30, rnd() * 180, (rnd() - 0.5) * 28]) });
  }
  for (let i = 0; i < wood; i += 1) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * 0.8;
    const px = cx + Math.cos(a) * d * rx, pz = cz + Math.sin(a) * d * rz;
    const py = y0 + 0.1 + (1 - d * d) * yMax * 0.45 * rnd();
    const len = 0.6 + rnd() * 0.8;
    addBeam(mesh, { from: [px - len / 2, py, pz - len * 0.2], to: [px + len / 2, py + (rnd() - 0.5) * 0.18, pz + len * 0.25], width: 0.09, height: 0.06, bevel: 0.016, color: mixc(mixc(vary(P.timberDark, rnd, 0.1), P.char, 0.55 + D * 0.3), P.soot, 0.15) });
  }
}
/** Charred grain/ash heap (low dark convex blob). */
export function addAshMound(mesh, rnd, { cx, cz, rx, rz, h = 0.18, col = P.ash, y0 = 0 }) {
  addBlob(mesh, { center: [cx, y0, cz], radii: [rx, h, rz], seg: 8, rings: 4, color: col, colorFn: (c, n) => scalec(mixc(P.ash, P.soot, clamp01(-n[1] * 0.5 + 0.5)), 0.82 + 0.3 * hash3(c[0] * 6, c[1] * 6, c[2] * 6)), floor: y0 - 0.001 });
}
/** Tube blob mound for grain spills (golden). */
export function addGrainMound(mesh, rnd, { cx, cz, rx, rz, h = 0.16, y0 = 0 }) {
  addBlob(mesh, { center: [cx, y0, cz], radii: [rx, h, rz], seg: 8, rings: 4, color: P.grain, colorFn: (c, n) => scalec(mixc(P.grain, P.grainLight, clamp01(n[1] * 0.5 + 0.5)), 0.86 + 0.24 * hash3(c[0] * 8, c[1] * 8, c[2] * 8)), floor: y0 - 0.001 });
}
/** Scaffolding: verticals at xs on line z (zA..zB), ledgers at lifts, planks, braces, optional ladder. */
export function addScaffold(mesh, rnd, { xs, z, y0 = 0, top = 4.5, lifts = [1.5, 3.0, 4.4], depth = 0.85, planksAt = [1, 2], plankTint = P.plankPale, brace = true, endZ = null }) {
  const wood = () => vary(plankTint, rnd, 0.08);
  for (const x of xs) {
    addBox(mesh, { center: [x, y0 + top / 2, z], size: [0.085, top, 0.085], bevel: 0.014, color: wood() });
    addBox(mesh, { center: [x, y0 + top / 2, z + depth], size: [0.085, top, 0.085], bevel: 0.014, color: wood() });
  }
  const xa = Math.min(...xs) - 0.14, xb = Math.max(...xs) + 0.14;
  for (const y of lifts) {
    for (const dz of [0, depth]) addBeam(mesh, { from: [xa, y0 + y, z + dz], to: [xb, y0 + y, z + dz], width: 0.06, height: 0.095, bevel: 0.012, color: wood() });
    // cross transoms
    for (const x of xs) addBeam(mesh, { from: [x, y0 + y + 0.05, z - 0.1], to: [x, y0 + y + 0.05, z + depth + 0.1], width: 0.055, height: 0.08, bevel: 0.01, color: wood(), up: [0, 1, 0] });
  }
  // planks on requested lifts
  for (const li of planksAt) {
    const y = y0 + lifts[li] + 0.085;
    let px = xa + 0.2;
    while (px < xb - 0.4) { addPlank(mesh, rnd, { x: px + 0.21, y, z: z + depth / 2, len: 0.42, wid: depth + 0.1, thick: 0.045, axis: 'z', color: plankTint }); px += 0.44; }
  }
  if (brace) for (let i = 0; i + 1 < xs.length; i += 1) {
    addBeam(mesh, { from: [xs[i], y0 + 0.25, z], to: [xs[i + 1], y0 + lifts[0], z], width: 0.05, height: 0.085, bevel: 0.012, color: wood(), up: [0, 0, 1] });
    addBeam(mesh, { from: [xs[i + 1], y0 + lifts[0], z + depth], to: [xs[i], y0 + lifts[1], z + depth], width: 0.05, height: 0.085, bevel: 0.012, color: wood(), up: [0, 0, 1] });
  }
  void endZ;
}
/** Leaning ladder from `from` (ground) to `to` (top), rails on the sides, rungs. */
export function addLadder(mesh, rnd, { from, to, width = 0.46, rungs = 8, color = P.timberLight, sideDir = [1, 0, 0] }) {
  const d = vnorm(vsub(to, from));
  const s = vnorm(vsub(sideDir, vmul(d, vdot(sideDir, d))));
  const c = () => vary(color, rnd, 0.08);
  for (const sg of [-1, 1]) addBeam(mesh, { from: vadd(from, vmul(s, sg * width / 2)), to: vadd(to, vmul(s, sg * width / 2)), width: 0.055, height: 0.075, bevel: 0.012, color: c(), up: [0, 1, 0] });
  for (let r = 1; r <= rungs; r += 1) {
    const t = r / (rungs + 1);
    const p = vlerp(from, to, t);
    addBeam(mesh, { from: vadd(p, vmul(s, -width / 2 + 0.03)), to: vadd(p, vmul(s, width / 2 - 0.03)), width: 0.045, height: 0.045, bevel: 0.01, color: c(), up: [0, 1, 0] });
  }
}
/** Hanging iron lantern with warm glass panes. */
export function addLantern(mesh, x, y, z, { glow = true } = {}) {
  addBox(mesh, { center: [x, y, z], size: [0.21, 0.27, 0.21], bevel: 0.02, color: P.iron, edgeColor: P.ironLight });
  if (!LOD.simple) {
    addBox(mesh, { center: [x, y, z], size: [0.16, 0.2, 0.225], bevel: 0.012, color: glow ? P.glow : P.glass });
    addBox(mesh, { center: [x, y, z], size: [0.225, 0.2, 0.16], bevel: 0.012, color: glow ? P.glow : P.glass });
    addSpike(mesh, { at: [x, y + 0.135, z], dir: [0, 1, 0], len: 0.13, r: 0.16, sides: 6, color: P.iron, cap: true });
    addBox(mesh, { center: [x, y - 0.16, z], size: [0.26, 0.045, 0.26], bevel: 0.014, color: P.iron });
  }
  addBox(mesh, { center: [x, y + 0.22, z], size: [0.03, 0.14, 0.03], bevel: 0, color: P.iron });
}
/** Iron lantern hanging from a bracket arm. */
export function addLanternBracket(mesh, { x, y, z, dir = 1, reach = 0.45, drop = 0.35, glow = true }) {
  addBeam(mesh, { from: [x, y, z], to: [x, y + 0.08, z + dir * reach], width: 0.04, height: 0.045, bevel: 0.01, color: P.iron, up: [0, 1, 0] });
  addBeam(mesh, { from: [x, y - 0.28, z], to: [x, y + 0.03, z + dir * reach * 0.55], width: 0.03, height: 0.035, bevel: 0.008, color: P.iron, up: [1, 0, 0] });
  addBox(mesh, { center: [x, y + drop / 2 - 0.02, z + dir * reach * 0.86], size: [0.022, drop, 0.022], bevel: 0, color: P.iron });
  addLantern(mesh, x, y - drop - 0.08, z + dir * reach * 0.86, { glow });
}
/** Grindstone on a timber trestle. */
export function addGrindstone(mesh, rnd, x, z, rotY = 0, { tilt = 0, y0 = 0.28 } = {}) {
  const a = rotY * DEG, c = Math.cos(a), s = Math.sin(a);
  const at = (lx, ly, lz) => [x + lx * c + lz * s, y0 + ly, z - lx * s + lz * c];
  // trestle legs (X sides)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) addBeam(mesh, { from: at(sx * 0.34, -y0, sz * 0.24), to: at(sx * 0.2, 0.34, sz * 0.06), width: 0.075, height: 0.075, bevel: 0.014, color: vary(P.timber, rnd, 0.06) });
  addBeam(mesh, { from: at(-0.36, 0.14, 0), to: at(0.36, 0.14, 0), width: 0.08, height: 0.08, bevel: 0.014, color: vary(P.timberDark, rnd, 0.06) });
  // wheel: thick stone disc facing ±Z (axle along Z)
  const R = 0.36, T = 0.115;
  const wheel = new ColourMesh();
  addLathe(wheel, { x: 0, y: -R, z: 0, sides: LOD.simple ? 8 : 14, profile: [[R, 0], [R * 1.0, T]], colFn: (b, i) => vary(b % 2 ? P.stone[0] : P.stone[2], rnd, 0.07), topCol: P.stone[3], bottomCol: P.stone[1] });
  addLathe(wheel, { x: 0, y: -R, z: 0, sides: 6, profile: [[R * 0.2, T], [R * 0.2, T + 0.05]], colFn: () => P.iron, capTop: true, capBottom: false });
  const B = eulerBasis([tilt, rotY, 0]);
  // wheel axis is Z -> rotate so lathe Y (profile axis) points along Z: eulerBasis with rotX = 90
  const M = eulerBasis([90, rotY, 0]);
  const ox = x, oy = y0 + 0.52, oz = z;
  for (const t of wheel.tris) { const v = t.v.map((p) => vadd([ox, oy, oz], [M[0][0] * p[0] + M[0][1] * p[1] + M[0][2] * (p[2] - T / 2), M[1][0] * p[0] + M[1][1] * p[1] + M[1][2] * (p[2] - T / 2), M[2][0] * p[0] + M[2][1] * p[1] + M[2][2] * (p[2] - T / 2)])); mesh.tri(v[0], v[1], v[2], t.c[0]); }
  // axle + crank handle
  addBeam(mesh, { from: at(0, 0.52, -0.2), to: at(0, 0.52, 0.24), width: 0.045, height: 0.045, bevel: 0.01, color: P.iron, up: [0, 1, 0] });
  addBeam(mesh, { from: at(0, 0.52, 0.24), to: at(0.14, 0.62, 0.26), width: 0.035, height: 0.035, bevel: 0.008, color: P.ironLight, up: [0, 1, 0] });
  void B; void at;
}

// ── KIT COLOUR GRADING + LOD STAND-INS ──────────────────────────────────────────────────────────
/** Kit colour grade: tile moss fix, plaster/wood/brick grade, ground contact AO, noise, optional scorch. */
export function makeKitColor({ wallTop = 4, groundAO = 1.2, eave = 0.08, plaster = 1.0, wood = 0.86, brick = 0.92, tile = 1.0, scorch = null } = {}) {
  return (col, mat, c) => {
    let out = col;
    if (mat === 'MI_RoundTiles') {
      // weathered red-brown 3-tone course banding; kill green AND blue streaks; desaturated moss
      const g = hash3(c[0] * 1.7, c[1] * 1.7, c[2] * 1.7);
      const streak = (out[1] > out[0] * 0.72 && out[1] > out[2] * 1.5) || out[2] > out[0] * 0.85;
      const lum = (out[0] + out[1] + out[2]) / 3;
      const band = 0.5 + 0.5 * Math.sin(c[1] * 7.3 + c[0] * 1.1);
      let target = mixc(P.roofTileDark, P.roofTile, clamp01(0.25 + lum * 1.6 + (g - 0.5) * 0.5));
      target = mixc(target, mixc(P.roofTile, P.stone[1], 0.4), 0.32);
      target = mixc(target, scalec(P.roofTile, 1.1), clamp01(band - 0.62) * 0.45);
      target = mixc(target, scalec(P.roofTileDark, 0.6), clamp01(0.34 - band) * 0.6);
      if (streak) target = g > 0.82 ? mixc(P.roofMoss, P.roofTileDark, 0.55) : mixc(target, P.roofMoss, 0.16);
      out = mixc(out, target, 0.9 * tile);
      out = scalec(out, 0.92 + g * 0.18);
    } else if (mat === 'MI_Plaster') {
      const g = hash3(c[0] * 1.3 + 4, c[1] * 1.3, c[2] * 1.3);
      const aged = mixc(P.plasterDirty, P.stone[1], 0.3);
      out = mixc(out, aged, 0.4);
      out = mixc(out, scalec(aged, 0.6), clamp01(0.55 - c[1] * 0.16) * 0.35);
      out = scalec(out, (0.88 + g * 0.16) * plaster);
    } else if (mat === 'MI_WindowGlass') {
      out = P.glass;
    } else if (mat === 'MI_WoodTrim' || mat === 'MI_WoodTrim_Wear') {
      out = scalec(out, wood * (mat === 'MI_WoodTrim' ? 1.0 : 0.94));
    } else if (mat === 'MI_UnevenBrick' || mat === 'MI_Brick' || mat === 'MI_RedBrick') {
      out = scalec(out, brick);
    } else if (mat === 'MI_RockTrim') {
      out = scalec(out, 0.94);
    } else if (mat === 'MI_MetalOrnaments') {
      out = mixc(out, P.iron, 0.45);
    }
    const ao = (1 - groundAO * 0.22) + groundAO * 0.22 * smooth(0.0, 1.2, c[1]);
    const ev = 1.0 - eave * smooth(wallTop - 1.1, wallTop + 0.2, c[1]) * (1 - smooth(wallTop + 0.6, wallTop + 1.2, c[1]));
    out = scalec(out, ao * ev * (0.95 + 0.09 * hash3(c[0] * 2.1, c[1] * 2.3, c[2] * 2.7)));
    if (scorch) out = scorch(out, mat, c);
    return clampc(out);
  };
}
/** Scorch callback: darken toward char within `radius` of `point`. */
export const scorchAt = (point, radius, strength = 1) => (col, _mat, c) => {
  if (!point) return col;
  const d = vlen(vsub(c, point));
  const k = (1 - smooth(radius * 0.25, radius, d)) * strength;
  if (k <= 0) return col;
  return mixc(col, mixc(P.char, P.soot, hash3(c[0] * 5, c[1] * 5, c[2] * 5)), k * 0.9);
};
/** Cheap far-LOD gable roof stand-in (two slabs + optional gable triangles). */
export function addRoofSlabLod(mesh, { cx = 0, cz = 0, halfSpan, halfLen, eaveY, rise, axis = 'z', col = P.roofTileDark, thick = 0.16, gableCol = P.plaster }) {
  // ridge runs along `axis`; slopes fall toward ±(span axis)
  const slope = Math.hypot(halfSpan, rise);
  const ang = Math.atan2(rise, halfSpan) / DEG;
  for (const s of [-1, 1]) {
    const mid = [0, eaveY + rise / 2, 0];
    const off = halfSpan / 2;
    const c = axis === 'z' ? [cx + s * off, mid[1], cz] : [cx, mid[1], cz + s * off];
    const basis = axis === 'z' ? eulerBasis([0, 0, s * ang]) : eulerBasis([-s * ang, 0, 0]);
    addBox(mesh, { center: c, size: axis === 'z' ? [slope + 0.1, thick, 2 * halfLen] : [2 * halfLen, thick, slope + 0.1], bevel: 0, color: col, basis });
  }
  if (gableCol) for (const s of [-1, 1]) {
    const c = axis === 'z' ? [cx, eaveY + rise * 0.36, cz + s * halfLen] : [cx + s * halfLen, eaveY + rise * 0.36, cz];
    for (const side of [-1, 1]) {
      // two stacked triangles approximated by 2 shrinking boxes (cheap wedge)
      const c2 = axis === 'z' ? [cx, eaveY + rise * 0.3 + (side > 0 ? 0.34 : 0) * rise, cz + s * halfLen] : [cx + s * halfLen, eaveY + rise * 0.3 + (side > 0 ? 0.34 : 0) * rise, cz];
      const w = axis === 'z' ? 2 * halfSpan * (side > 0 ? 0.45 : 0.92) : 0.1;
      const d = axis === 'z' ? 0.1 : 2 * halfSpan * (side > 0 ? 0.45 : 0.92);
      addBox(mesh, { center: c2, size: [w, rise * (side > 0 ? 0.34 : 0.5), d], bevel: 0, color: gableCol });
    }
    void c;
  }
}
/** Fallen roof panel: a filtered kit-roof chunk laid near-horizontal and auto-grounded on the rubble
 *  (no vertical "sail"); rake/trim faces dropped. Used by destroyed states. */
export function addFallenRoofPanel(mesh, rnd, tint, { name, keep, sag = -0.84, restY = 0.5, xShift = 0, zShift = 0, rotY = 0, char = 0.4, lodSlab = null }) {
  if (LOD.simple) { if (lodSlab) addBox(mesh, { center: [xShift, restY + 0.08, zShift], size: lodSlab, bevel: 0, color: P.roofTileDark }); return; }
  const sub = new ColourMesh();
  addKit(sub, name, { x: 0, y: 0, z: 0 }, {
    colorFn: (col, mat, c) => (mat === 'MI_WoodTrim' || mat === 'MI_WoodTrim_Wear' ? [-1, -1, -1] : mixc(tint(col, mat, c), P.char, char + 0.25 * hash3(c[0] * 3.1, c[1] * 3.1, c[2] * 3.1))),
    filter: keep,
  });
  const cs = Math.cos(sag), sn = Math.sin(sag), cy = Math.cos(rotY * DEG), sy = Math.sin(rotY * DEG);
  const tv = [];
  let minY = Infinity;
  for (const t of sub.tris) {
    if (t.c[0][0] < 0) continue;
    const v = t.v.map((p) => {
      const x1 = p[0] * cs - p[1] * sn, y1 = p[0] * sn + p[1] * cs, z1 = p[2];
      return [x1 * cy + z1 * sy, y1, -x1 * sy + z1 * cy];
    });
    for (const p of v) minY = Math.min(minY, p[1]);
    tv.push({ c: t.c[0], v });
  }
  const dy = restY - minY;
  for (const t of tv) mesh.tri([t.v[0][0] + xShift, t.v[0][1] + dy, t.v[0][2] + zShift], [t.v[1][0] + xShift, t.v[1][1] + dy, t.v[1][2] + zShift], [t.v[2][0] + xShift, t.v[2][1] + dy, t.v[2][2] + zShift], t.c);
}
/** Authored masonry wall stub: full bevelled blocks, ragged per-column tops (no half-quad sails).
 *  `tone: 'brick'` gives warm brick-red masonry with eroded courses + fallen bricks. */
export function addMasonryStub(mesh, rnd, x, z, rotY, h, seed, { y0 = 0, width = 2.0, depth = 0.26, blockH = 0.3, tone = 'stone' } = {}) {
  const b = eulerBasis([0, rotY, 0]);
  const at = (lx, ly, lz) => [x + b[0][0] * lx + b[2][0] * lz, ly, z + b[0][2] * lx + b[2][2] * lz];
  const cols = Math.max(2, Math.round(width / 0.7));
  const tones = tone === 'brick'
    ? [hex('#8a5a44'), hex('#6f4634'), hex('#9c6b4f'), hex('#5b3a2d'), hex('#7d5a45')]
    : [P.stone[4], P.stone[1], P.stone[3], P.stone[0], P.stoneDark];
  for (let c = 0; c < cols; c += 1) {
    const lx = -width / 2 + 0.35 + c * (width / cols);
    const colH = h * (0.5 + 0.5 * hash3(seed + c * 2.3, 1.7, 3.1));
    const courses = Math.max(1, Math.round(colH / blockH));
    let y = y0;
    for (let k = 0; k < courses; k += 1) {
      const ch = Math.min(blockH, colH - (y - y0));
      if (ch <= 0.02) break;
      const tc = tones[Math.abs(Math.round(hash3(seed * 1.3 + c * 1.7, k * 2.1, 3.7) * (tones.length - 1))) % tones.length];
      const toneC = scalec(mixc(tc, tones[(c + k) % tones.length], 0.35), 0.86 + 0.24 * hash3(seed + c + k * 1.7, 2.2, 1.1));
      const brickC = mixc(toneC, tone === 'brick' ? P.soot : P.char, 0.22 + 0.28 * hash3(seed + k, 3.3, c));
      addBox(mesh, { center: at(lx + (rnd() - 0.5) * 0.05, y + ch / 2, 0), size: [width / cols * (tone === 'brick' ? 0.86 : 0.9), ch * 0.92, depth * (0.92 + 0.16 * hash3(c, k, seed))], bevel: 0.025, color: brickC, edgeColor: clampc(scalec(brickC, 1.16)), basis: eulerBasis([(rnd() - 0.5) * 3, rotY + (rnd() - 0.5) * 3, (rnd() - 0.5) * 2]) });
      y += ch;
    }
    if (rnd() < 0.7) addBox(mesh, { center: at(lx + (rnd() - 0.5) * 0.2, y + 0.06, (rnd() - 0.5) * 0.1), size: [0.32, 0.13, depth * 0.8], bevel: 0.02, color: mixc(tone === 'brick' ? tones[1] : P.stoneDark, P.char, 0.55), basis: eulerBasis([0, rotY + (rnd() - 0.5) * 24, (rnd() - 0.5) * 12]) });
  }
  if (tone === 'brick') {
    const n = 4;
    for (let i = 0; i < n; i += 1) {
      const side = rnd() < 0.5 ? -1 : 1;
      const lx = (rnd() - 0.5) * (width + 0.4), lz = side * (depth * 0.8 + 0.15 + rnd() * 0.35);
      const c = mixc(tones[Math.floor(rnd() * tones.length)], P.char, 0.35 + rnd() * 0.3);
      addBox(mesh, { center: at(lx, y0 + 0.045, lz), size: [0.23, 0.1, 0.115], bevel: 0.014, color: c, basis: eulerBasis([(rnd() - 0.5) * 30, rotY + rnd() * 180, (rnd() - 0.5) * 20]) });
    }
  }
}
/** Kit part with far-LOD swaps. `opts.roof` = stand-in descriptor for roof parts. */
export function addKitLod(mesh, name, place, colorFn, { roof = null, extra = {} } = {}) {
  if (LOD.simple) {
    if (roof && /^Roof_RoundTiles/.test(name)) { addRoofSlabLod(mesh, roof); return 1; }
    if (name === 'Door_4_Round') { addBox(mesh, { center: [(place.x ?? 0) + 0.555, (place.y ?? 0) + 1.10, (place.z ?? 0) + 0.03], size: [1.08, 2.12, 0.08], bevel: 0, color: P.timberDark }); return 1; }
    if (name === 'Door_1_Round') { addBox(mesh, { center: [(place.x ?? 0) + 0.555, (place.y ?? 0) + 1.10, (place.z ?? 0) + 0.03], size: [1.08, 2.12, 0.08], bevel: 0, color: P.timberDark }); return 1; }
    if (name === 'Window_Wide_Round1' || name === 'Window_Wide_Flat1') {
      const w = name.includes('Flat') ? 1.3 : 1.0, h = name.includes('Flat') ? 1.1 : 1.2;
      addBox(mesh, { center: [place.x ?? 0, (place.y ?? 0) + 1.8, (place.z ?? 0) + 0.02], size: [w, h, 0.08], bevel: 0, color: P.glass });
      return 1;
    }
    if (name === 'Prop_Chimney' || name === 'Prop_Chimney2') return addKit(mesh, name, place, { colorFn, kit: {} }); // keep chimney silhouette (low poly already)
    if (/^Roof_Front_Brick/.test(name)) return addKit(mesh, name, place, { colorFn }); // gable 140-252 tris
  }
  return addKit(mesh, name, place, { colorFn, ...extra });
}

// ── WAVE 2 HELPERS: logs, discs/blades/wheels, gears, grounded sub-assemblies ─────────────────────
/** Cylinder log along `axis` ('x' | 'z'), centred at (x,y,z): bark sides + pale cut end grain. */
export function addLog(mesh, rnd, { x = 0, y = 0.2, z = 0, len = 2.4, r = 0.22, axis = 'x', yaw = 0, tilt = 0, sides = 8, bark = P.timber, cut = P.cutWood, darken = 0, taper = 0.9 }) {
  const sub = new ColourMesh();
  const nb = mixc(bark, P.timberDark, 0.25 + darken * 0.4);
  const nc = mixc(cut, P.charMid, darken * 0.5);
  addLathe(sub, {
    x: 0, y: 0, z: 0, sides: LOD.simple ? 6 : sides,
    profile: [[r * taper, 0], [r * 0.97, len * 0.1], [r, len * 0.5], [r * 0.96, len * 0.9], [r * taper, len]],
    colFn: (b, i) => vary(mixc(nb, P.timberGrey, 0.16 + 0.22 * hash3(i + 1, b + 1, x * 0.7 + z)), rnd, 0.08),
    topCol: vary(mixc(nc, P.cutWood, 0.35), rnd, 0.06),
    bottomCol: vary(mixc(nc, P.timberLight, 0.22), rnd, 0.06),
  });
  const cy = Math.cos(yaw * DEG), sy = Math.sin(yaw * DEG), ct = Math.cos(tilt * DEG), st = Math.sin(tilt * DEG);
  const fn = (p) => {
    const lx0 = p[0], ly0 = p[1] - len / 2, lz0 = p[2];
    let vx, vy, vz;
    if (axis === 'x') { vx = ly0; vy = -lx0; vz = lz0; } else { vx = lx0; vy = -lz0; vz = ly0; }
    const ty = vy * ct - vz * st, tz = vy * st + vz * ct;
    return [x + vx * cy + tz * sy, y + ty, z - vx * sy + tz * cy];
  };
  addMesh(mesh, sub, fn);
}

/** Flat faceted disc / blade / solid cart wheel in the plane perpendicular to `axis` (z: XY, x: ZY, y: XZ). */
export function addDisc(mesh, { x = 0, y = 0, z = 0, R = 0.4, thick = 0.08, axis = 'z', sides = 12, phase = 0, faceCol = null, faceColFn = null, rimCol = null, rimColFn = null, teeth = 0, toothLen = 0.09, toothR = 0.055, toothCol = null, hubR = 0, hubCol = null, hubThick = 0.035 }) {
  const n = axis === 'x' ? [1, 0, 0] : axis === 'y' ? [0, 1, 0] : [0, 0, 1];
  const u = axis === 'z' ? [1, 0, 0] : axis === 'x' ? [0, 0, 1] : [1, 0, 0];
  const v = axis === 'y' ? [0, 0, 1] : [0, 1, 0];
  if (LOD.simple) sides = Math.max(6, Math.round(sides / 2));
  const h = thick / 2;
  const pt = (a, r, s, off = 0) => [
    x + (u[0] * Math.cos(a) + v[0] * Math.sin(a)) * r + n[0] * (s * (h + off)),
    y + (u[1] * Math.cos(a) + v[1] * Math.sin(a)) * r + n[1] * (s * (h + off)),
    z + (u[2] * Math.cos(a) + v[2] * Math.sin(a)) * r + n[2] * (s * (h + off)),
  ];
  const triOut = (a, b, c, col, out) => {
    const nn = vcross(vsub(b, a), vsub(c, a));
    if (vdot(nn, out) < 0) mesh.tri(a, c, b, col); else mesh.tri(a, b, c, col);
  };
  const quadOut = (a, b, c, d, col, out) => { triOut(a, b, c, col, out); triOut(a, c, d, col, out); };
  for (let i = 0; i < sides; i += 1) {
    const a0 = phase + (i / sides) * Math.PI * 2, a1 = phase + ((i + 1) / sides) * Math.PI * 2, am = (a0 + a1) / 2;
    const fc = faceColFn ? faceColFn(i, sides) : (faceCol ?? P.iron);
    const rc = rimColFn ? rimColFn(i, sides) : (rimCol ?? scalec(fc, 0.72));
    for (const s of [1, -1]) {
      const c0 = [x + n[0] * s * h, y + n[1] * s * h, z + n[2] * s * h];
      triOut(c0, pt(a0, R, s), pt(a1, R, s), fc, vmul(n, s));
    }
    const rad = vadd(vmul(u, Math.cos(am)), vmul(v, Math.sin(am)));
    quadOut(pt(a0, R, 1), pt(a1, R, 1), pt(a1, R, -1), pt(a0, R, -1), rc, rad);
  }
  if (hubR > 0) {
    for (const s of [1, -1]) {
      const hc = hubCol ?? scalec(faceColFn ? faceColFn(0, sides) : (faceCol ?? P.iron), 0.8);
      const c0 = [x, y, z];
      const cOff = [x + n[0] * s * (h + hubThick), y + n[1] * s * (h + hubThick), z + n[2] * s * (h + hubThick)];
      for (let i = 0; i < 6; i += 1) {
        const a0 = phase + (i / 6) * Math.PI * 2, a1 = phase + ((i + 1) / 6) * Math.PI * 2;
        const p0 = (a, r) => [x + (u[0] * Math.cos(a) + v[0] * Math.sin(a)) * r + n[0] * s * (h + hubThick), y + (u[1] * Math.cos(a) + v[1] * Math.sin(a)) * r + n[1] * s * (h + hubThick), z + (u[2] * Math.cos(a) + v[2] * Math.sin(a)) * r + n[2] * s * (h + hubThick)];
        triOut(cOff, p0(a0, hubR), p0(a1, hubR), hc, vmul(n, s));
        const am = (a0 + a1) / 2;
        if (s > 0) quadOut(pt(a0, hubR, s, hubThick), pt(a1, hubR, s, hubThick), pt(a1, hubR, s, 0), pt(a0, hubR, s, 0), hc, vadd(vmul(u, Math.cos(am)), vmul(v, Math.sin(am))));
      }
      void c0;
    }
  }
  if (teeth > 0) {
    const tc = toothCol ?? (faceColFn ? faceColFn(0, sides) : (faceCol ?? P.ironLight));
    for (let i = 0; i < teeth; i += 1) {
      const a = phase + (i / teeth) * Math.PI * 2;
      const at = [x + (u[0] * Math.cos(a) + v[0] * Math.sin(a)) * R * 0.97, y + (u[1] * Math.cos(a) + v[1] * Math.sin(a)) * R * 0.97, z + (u[2] * Math.cos(a) + v[2] * Math.sin(a)) * R * 0.97];
      const dir = vadd(vmul(u, Math.cos(a)), vmul(v, Math.sin(a)));
      addSpike(mesh, { at, dir, len: toothLen, r: toothR, sides: 4, color: tc, cap: false, phase: 0.4 });
    }
  }
}

/** Toothed wooden gear wheel in the XY plane (axis Z) with optional missing teeth (broken wreckage). */
export function addGear(mesh, rnd, { x = 0, y = 0, z = 0, R = 0.6, thick = 0.16, teeth = 12, toothH = 0.14, toothW = 0.17, faceColFn = null, toothCol = null, rimCol = null, hubR = 0.16, hubCol = P.iron, missing = null, phase = 0 }) {
  const cols = [P.timber, P.timberDark, P.timberLight, P.timberDark];
  const ffn = faceColFn ?? ((i) => vary(cols[i % cols.length], rnd, 0.08));
  addDisc(mesh, { x, y, z, R, thick, axis: 'z', sides: LOD.simple ? 8 : 12, phase, faceColFn: ffn, rimCol: rimCol ?? P.iron, hubR, hubCol, hubThick: 0.05 });
  const n = Math.min(teeth, LOD.simple ? 8 : teeth);
  for (let i = 0; i < teeth; i += 1) {
    if (missing && missing(i)) continue;
    const a = phase + ((i + 0.5) / teeth) * Math.PI * 2;
    const rad = [Math.cos(a), Math.sin(a), 0], tan = [-Math.sin(a), Math.cos(a), 0], nz = [0, 0, 1];
    const c = [x + Math.cos(a) * (R + toothH * 0.42), y + Math.sin(a) * (R + toothH * 0.42), z];
    addBox(mesh, { center: c, size: [toothH, toothW, thick * 0.94], bevel: 0.014, color: toothCol ?? vary(cols[(i + 1) % cols.length], rnd, 0.08), edgeColor: P.timberLight, basis: [rad, tan, nz] });
  }
}

/** Add a sub-mesh rotated by `rot` [tiltX, rotY, tiltZ] about its own origin, then shifted so its lowest
 *  point sits at `minY` and its centre at (x, z). Used for grounded wreckage (sails, roof panels, gears). */
export function addGrounded(mesh, sub, { minY = 0.02, x = 0, z = 0, rot = [0, 0, 0] } = {}) {
  const M = eulerBasis(rot);
  let mn = Infinity;
  for (const t of sub.tris) for (const p of t.v) { const q = applyBasis(M, p); if (q[1] < mn) mn = q[1]; }
  if (!Number.isFinite(mn)) return;
  const dy = minY - mn;
  addMesh(mesh, sub, (p) => { const q = applyBasis(M, p); return [q[0] + x, q[1] + dy, q[2] + z]; });
}

// ── COMMON PIPELINE: GLBs, LOD1, .tscn, metadata, layer-1 copies ────────────────────────────────
export function tscnFor({ assetId, state, rootName, colliders, lod1Begin = 45.0 }) {
  const name = `${assetId}_${state}`;
  const shapes = colliders.map((c, i) => `[sub_resource type="BoxShape3D" id="BoxShape3D_${i}"]\nsize = Vector3(${c.size.map((v) => +v.toFixed(3)).join(', ')})\n`).join('\n');
  const cols = colliders.map((c, i) => `[node name="Collider${i}" type="CollisionShape3D" parent="StaticBody3D"]\ntransform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, ${c.center.map((v) => +v.toFixed(3)).join(', ')})${c.rotY ? '' : ''}\nshape = SubResource("BoxShape3D_${i}")\n${c.note ? `metadata/note = "${c.note}"\n` : ''}`).join('\n');
  return `[gd_scene load_steps=${colliders.length + 3} format=3]

[ext_resource type="PackedScene" path="res://assets/models/pairs/b2-work-b/${assetId}/${name}_lod0.glb" id="1_lod0"]
[ext_resource type="PackedScene" path="res://assets/models/pairs/b2-work-b/${assetId}/${name}_lod1.glb" id="2_lod1"]

${shapes}
[node name="${rootName}" type="Node3D"]

[node name="LOD0" parent="." instance=ExtResource("1_lod0")]

[node name="LOD1" parent="." instance=ExtResource("2_lod1")]
visibility_range_begin = ${lod1Begin.toFixed(1)}

[node name="StaticBody3D" type="StaticBody3D" parent="."]

${cols}`;
}

/**
 * Write one placeable asset: for every [state, fn] -> LOD0 GLB, authored LOD1 GLB (gltfpack
 * -noq -kn -km -si 1.0), .tscn, metadata entry, layer-1 copies. `fn()` returns { mesh, colliders }.
 * `spec`: { assetId, title, kind, rootBase, doorDirection, footprint, regionTag, doorClearance?, states,
 *           lod1Begin?, generator?, metaExtra?, notes? }
 */
export async function writeAsset(spec) {
  const { assetId, title, kind = 'building', rootBase, doorDirection = '+Z', footprint, regionTag, doorClearance = null, states, lod1Begin = 45.0, paletteNote = '', notes = {} } = spec;
  const NO_LOD = process.argv.includes('--no-lod');
  const outL1 = path.join(GATE_MODELS, assetId);
  const outGodot = path.join(GODOT_MODELS, assetId);
  fs.mkdirSync(outL1, { recursive: true });
  fs.mkdirSync(outGodot, { recursive: true });
  const meta = {
    asset_id: assetId, name: title, kind, pair: 'b2-work-b', source_pack: 'Medieval Village MegaKit (Quaternius, CC0)',
    units: 'metres, +Y up, +Z = door / customer side', pivot: 'ground centre of the footprint',
    door_direction: doorDirection, footprint, region_tag: regionTag,
    material: 'one shared white PBR vertex-colour material (roughness 0.8, metallic 0)',
    ...(doorClearance ? { door_clearance: doorClearance } : {}),
    states: {},
    lod: { far_lod_begin_distance_m: lod1Begin, method: 'authored LOD1 (bevelled boxes -> plain boxes, detail dropped, heavy kit parts swapped) packed with gltfpack -noq -kn -km -si 1.0', swap: 'LOD1 node visibility_range_begin in the .tscn' },
    ...(spec.metaExtra || {}),
  };
  if (paletteNote) meta.palette_note = paletteNote;
  const report = [];
  for (const [state, fn] of states) {
    const built = fn();
    const mesh = built.mesh;
    for (const t of mesh.tris) for (const p of t.v) if (p[1] < 0) p[1] = 0;
    const b = meshBounds(mesh);
    if (b.min[1] < -0.02) throw new Error(`${assetId}/${state}: geometry below ground (min y ${b.min[1].toFixed(3)})`);
    if (process.env.PAIR_DEBUG) console.log(`  [tris] ${assetId}/${state} mesh=${mesh.tris.length}`);
    if (mesh.tris.length > 15000) throw new Error(`${assetId}/${state}: ${mesh.tris.length} tris exceeds 15000 budget`);
    const name = `${assetId}_${state}`;
    const lod0 = path.join(outGodot, `${name}_lod0.glb`);
    const lod1 = path.join(outGodot, `${name}_lod1.glb`);
    writeColourGlb(lod0, name, [{ name, mesh }], { roughness: 0.8, generator: `aether b2-work-b build_${assetId}` });
    fs.copyFileSync(lod0, path.join(outL1, `${name}_lod0.glb`));
    const j0 = readGlb(lod0).json;
    const tris0 = j0.meshes.reduce((s, m) => s + m.primitives.reduce((q, pp) => q + j0.accessors[pp.indices].count / 3, 0), 0);
    let tris1 = null;
    if (!NO_LOD) {
      LOD.simple = true;
      const low = fn().mesh;
      LOD.simple = false;
      for (const t of low.tris) for (const p of t.v) if (p[1] < 0) p[1] = 0;
      const raw1 = path.join(outL1, `${name}_lod1_raw.glb`);
      writeColourGlb(raw1, name, [{ name, mesh: low }], { roughness: 0.8, generator: `aether b2-work-b build_${assetId} LOD1` });
      gltfpack(raw1, lod1, 1.0);
      fs.copyFileSync(lod1, path.join(outL1, `${name}_lod1.glb`));
      const j1 = readGlb(lod1).json;
      tris1 = j1.meshes.reduce((s, m) => s + m.primitives.reduce((q, pp) => q + j1.accessors[pp.indices].count / 3, 0), 0);
    }
    const tscn = tscnFor({ assetId, state, rootName: rootBase, colliders: built.colliders, lod1Begin });
    fs.writeFileSync(path.join(outGodot, `${name}.tscn`), tscn);
    fs.copyFileSync(path.join(outGodot, `${name}.tscn`), path.join(outL1, `${name}.tscn`));
    meta.states[state] = {
      scene: `res://assets/models/pairs/b2-work-b/${assetId}/${name}.tscn`,
      glb_lod0: `res://assets/models/pairs/b2-work-b/${assetId}/${name}_lod0.glb`,
      glb_lod1: `res://assets/models/pairs/b2-work-b/${assetId}/${name}_lod1.glb`,
      lod1_begin_distance_m: lod1Begin,
      triangles_lod0: tris0,
      triangles_lod1: tris1,
      bounds_min: b.min.map((v) => +v.toFixed(3)),
      bounds_max: b.max.map((v) => +v.toFixed(3)),
      size: b.size.map((v) => +v.toFixed(2)),
      height: +b.max[1].toFixed(2),
      colliders: built.colliders.map((c) => ({ type: 'box', center: c.center, size: c.size, ...(c.note ? { note: c.note } : {}) })),
      ...(built.note ? { note: built.note } : {}),
    };
    if (built.meta) meta.states[state] = { ...meta.states[state], ...built.meta };
    report.push({ state, tris: tris0, meshTris: mesh.tris.length, tris1, min: b.min, max: b.max, cols: built.colliders.length });
  }
  if (meta.states.intact) meta.colliders = meta.states.intact.colliders; // top-level collider entry = intact state (swap-in-place default)
  if (spec.statesNote) meta.states_note = spec.statesNote;
  if (Object.keys(notes).length) meta.notes = notes;
  const metaText = JSON.stringify(meta, null, 2) + '\n';
  fs.writeFileSync(path.join(outGodot, `${assetId}.json`), metaText);
  fs.writeFileSync(path.join(outL1, `${assetId}.json`), metaText);
  console.log(`${assetId} built:`);
  for (const r of report) console.log(`  ${r.state.padEnd(19)} tris ${String(r.tris).padStart(5)} / 15000  lod1 ${String(r.tris1 ?? '-').padStart(5)}  cols ${r.cols}  x[${r.min[0].toFixed(2)}, ${r.max[0].toFixed(2)}] z[${r.min[2].toFixed(2)}, ${r.max[2].toFixed(2)}]  h ${r.max[1].toFixed(2)}`);
  return { report, meta };
}
