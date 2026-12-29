// wave2_lib.mjs — shared helpers for the Wave 2 static buildings (stable, bathhouse, library).
// Reuses homes_lib.mjs palette / kit / tint / collapsed-roof / rubble helpers; adds custom
// timber, stone-base, stall, roof-trim and output (GLB + tscn + metadata) helpers.
import fs from 'node:fs';
import path from 'node:path';
import {
  L1_ROOT, GODOT_ROOT, LOD1_BEGIN_M, TRI_BUDGET, P,
  setEnv, setTint, setBlockContext, makeTint, scorchAt, kit, isLod1, buildRoofTrim,
  addStone, addLathe, addRubblePile, addCollapsedRoof, addAtticShade, addLantern,
  addBarrel, addBench, addWoodPile, addPot, addGlassPane, addFlowerBox,
  writeColourGlb, gltfpack, meshBounds, readGlb,
  addBox, addBeam, addSpike, addBlob, addTube, eulerBasis, hex, mixc, scalec,
} from './homes_lib.mjs';
import { ColourMesh, rng, hash3, addMesh, clampc } from '../../gate/lib_gate.mjs';

export const STATES = ['under_construction', 'intact', 'damaged', 'destroyed'];
export const ROOT_REL = 'res://assets/models/pairs/a1-homes';
export const K = kit;

// ── small math / colour helpers ──────────────────────────────────────────────────────────────
export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const pick = (arr, r) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];
export const vary = (c, rnd, amt = 0.1) => scalec(c, 1 - amt + rnd() * amt * 2);
export const hx = hex;
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

export const stoneCol = (rnd, { darken = 0, charred = 0 } = {}) => {
  let c = vary(pick(P.stone, rnd()), rnd, 0.08);
  if (darken > 0) c = mixc(c, P.char, clamp01(darken) * 0.75);
  if (charred > 0) c = mixc(c, P.char, clamp01(charred) * 0.9);
  return c;
};
export const woodCol = (rnd, base = null, amt = 0.08) => vary(base || P.timber, rnd, amt);

/** Apply an epicentre soot grade to a colour at point p (world coords). */
export function sootGrade(col, p, epicentres, { base = 0.15, strength = 0.85, rad = 3.2 } = {}) {
  let out = col;
  const n = hash3(p[0] * 2.7 + 1.3, p[1] * 2.9, p[2] * 2.7 + 4.1);
  const grad = 0.84 + 0.16 * smooth(0, 2.4, p[1]);
  out = scalec(out, grad * (0.9 + 0.18 * n));
  if (base > 0) out = mixc(out, mixc(P.charMid, P.soot, 0.5), base * (0.4 + 0.6 * n));
  for (const e of epicentres || []) {
    const k = 1 - smooth(0.5, rad, Math.hypot(p[0] - e[0], p[1] - e[1], p[2] - e[2]));
    if (k > 0) out = mixc(out, mixc(P.char, P.soot, 0.5), clamp01(k * strength));
  }
  return clampc(out);
}

// ── local-frame helper (door panels, wheels, troughs, saddles) ───────────────────────────────
export function frame(ox, oy, oz, ryDeg = 0, droop = 0) {
  const a = ryDeg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  const at = (lx, ly, lz) => [ox + lx * c + lz * s, oy + ly + droop * lx, oz - lx * s + lz * c];
  const basis = eulerBasis([0, ryDeg, 0]);
  const box = (mesh, lx, ly, lz, size, color, bevel = 0, edgeColor = null) => addBox(mesh, { center: at(lx, ly, lz), size, bevel, color, edgeColor: edgeColor ?? (bevel > 0 ? scalec(color, 1.16) : null), basis });
  const beam = (mesh, p0, p1, width, height, color, bevel = 0, up = [0, 1, 0]) => addBeam(mesh, { from: at(...p0), to: at(...p1), width, height, bevel, color, up });
  return { at, basis, box, beam, ryDeg };
}

// ── stone base / plinth runs (axis-aligned, staggered courses, ragged tops for ruins) ────────
export function stoneRun(mesh, rnd, {
  x0, x1, z0, z1, y0 = 0, y1, thick = 0.32, courseH = 0.56, len = [0.85, 1.45],
  darken = 0, charred = 0, skip = null, topFn = null, liner = true, linerColor = null, jitter = 1.2, grade = null,
}) {
  const alongX = Math.abs(x1 - x0) >= Math.abs(z1 - z0);
  const lo = alongX ? Math.min(x0, x1) : Math.min(z0, z1);
  const hi = alongX ? Math.max(x0, x1) : Math.max(z0, z1);
  const fixed = alongX ? (z0 + z1) / 2 : (x0 + x1) / 2;
  const h = y1 - y0;
  const courses = Math.max(1, Math.round(h / courseH));
  const ch = h / courses;
  if (liner) {
    const lc = linerColor || mixc(mixc(P.mortar, P.stoneDark, 0.5), P.char, charred * 0.75 + darken * 0.4);
    const L = hi - lo;
    addBox(mesh, alongX
      ? { center: [(lo + hi) / 2, y0 + h / 2, fixed], size: [L, h, thick * 0.58], bevel: 0, color: lc }
      : { center: [fixed, y0 + h / 2, (lo + hi) / 2], size: [thick * 0.58, h, L], bevel: 0, color: lc });
  }
  for (let c = 0; c < courses; c += 1) {
    const cy = y0 + (c + 0.5) * ch;
    let pos = lo;
    let guard = 0;
    while (pos < hi - 0.04 && guard < 80) {
      guard += 1;
      let w = len[0] + rnd() * (len[1] - len[0]);
      if (c % 2 === 1 && pos === lo) w = Math.min(w, len[0] * 0.8);
      if (hi - (pos + w) < len[0] * 0.55) w = hi - pos;
      const centre = pos + w / 2;
      pos += w + 0.012;
      if (w < 0.16) continue;
      if (skip && skip(centre, c, cy)) continue;
      const top = topFn ? topFn(centre) : Infinity;
      const bh = ch * (0.9 + rnd() * 0.08);
      if (cy + bh * 0.5 > top + 0.14) continue;
      let col = stoneCol(rnd, { darken, charred });
      if (grade) col = grade(col, alongX ? [centre, cy, fixed] : [fixed, cy, centre]);
      const sz = alongX ? [w - 0.022, bh, thick * (0.92 + rnd() * 0.14)] : [thick * (0.92 + rnd() * 0.14), bh, w - 0.022];
      const ctr = alongX
        ? [centre, cy + (rnd() - 0.5) * 0.012, fixed + (rnd() - 0.5) * 0.03]
        : [fixed + (rnd() - 0.5) * 0.03, cy + (rnd() - 0.5) * 0.012, centre];
      addStone(mesh, rnd, { center: ctr, size: sz, color: col, darken: 0, rotY: (rnd() - 0.5) * 1.5, tiltX: (rnd() - 0.5) * 0.6, bevel: isLod1() ? 0 : 0.022 });
    }
  }
  void jitter;
}

// ── timber posts / beams ─────────────────────────────────────────────────────────────────────
export function timberPost(mesh, rnd, x, z, { y0 = 0, y1, w = 0.24, d = null, bevel = 0.026, color = null, leanX = 0, leanZ = 0, charred = 0, edge = null }) {
  let c = color ? vary(color, rnd, 0.06) : vary(P.timber, rnd, 0.06);
  if (charred > 0) c = mixc(c, P.char, clamp01(charred) * 0.88);
  addBox(mesh, { center: [x, (y0 + y1) / 2, z], size: [w, y1 - y0, d ?? w], bevel: isLod1() ? 0 : bevel, color: c, edgeColor: edge ?? scalec(c, 1.14), basis: eulerBasis([leanX, 0, leanZ]) });
}
export function beam(mesh, rnd, from, to, { w = 0.14, h = 0.18, bevel = 0.018, color = null, up = [0, 1, 0], charred = 0, edgeColor = null }) {
  let c = color ? vary(color, rnd, 0.05) : vary(P.timberDark, rnd, 0.05);
  if (charred > 0) c = mixc(c, P.char, clamp01(charred) * 0.88);
  addBeam(mesh, { from, to, width: w, height: h, bevel: isLod1() ? 0 : bevel, color: c, edgeColor: edgeColor ?? (bevel > 0 ? scalec(c, 1.12) : null), up });
}

// ── weathered horizontal board wall (axis-aligned) ──────────────────────────────────────────
export function boardWall(mesh, rnd, {
  x0, x1, z0, z1, y0, y1, thick = 0.05, rowH = 0.27, gap = 0.02, out = 0,
  colorFn = null, charred = 0, topFn = null, skip = null, liner = true, segLen = null,
  linerColor = null, seedOff = 0, bevel = 0,
}) {
  const alongX = Math.abs(x1 - x0) >= Math.abs(z1 - z0);
  const lo = alongX ? Math.min(x0, x1) : Math.min(z0, z1);
  const hi = alongX ? Math.max(x0, x1) : Math.max(z0, z1);
  const fixed = alongX ? (z0 + z1) / 2 : (x0 + x1) / 2;
  const L = hi - lo;
  if (liner) {
    const lc = linerColor || mixc(P.charMid, P.timberDark, 0.4);
    addBox(mesh, alongX
      ? { center: [(lo + hi) / 2, (y0 + y1) / 2, fixed], size: [L, y1 - y0, 0.035], bevel: 0, color: lc }
      : { center: [fixed, (y0 + y1) / 2, (lo + hi) / 2], size: [0.035, y1 - y0, L], bevel: 0, color: lc });
  }
  const rows = Math.max(1, Math.round((y1 - y0) / (rowH + gap)));
  const rh = (y1 - y0) / rows - gap;
  for (let r = 0; r < rows; r += 1) {
    const cy = y0 + r * (rh + gap) + rh / 2;
    const segs = segLen ? Math.max(1, Math.round(L / segLen)) : 1;
    for (let s = 0; s < segs; s += 1) {
      const sl = L / segs;
      const c = lo + (s + 0.5) * sl;
      if (skip && skip(c, cy, r)) continue;
      const top = topFn ? topFn(c) : Infinity;
      if (cy - rh * 0.5 > top) continue;
      let rhh = rh;
      if (top < cy + rh * 0.5) rhh = Math.max(0.05, top - (cy - rh * 0.5));
      let col = colorFn ? colorFn(r, s, rnd) : vary(rnd() < 0.5 ? P.timber : P.timberLight, rnd, 0.09);
      if (charred > 0) col = mixc(col, P.char, clamp01(charred) * 0.86);
      col = vary(col, rnd, 0.05);
      const dep = thick * (0.9 + rnd() * 0.25);
      addBox(mesh, alongX
        ? { center: [c, cy - rh * 0.5 + rhh / 2, fixed + out], size: [sl - 0.014, rhh, dep], bevel, color: col, edgeColor: bevel > 0 ? scalec(col, 1.14) : null }
        : { center: [fixed + out, cy - rh * 0.5 + rhh / 2, c], size: [dep, rhh, sl - 0.014], bevel, color: col, edgeColor: bevel > 0 ? scalec(col, 1.14) : null });
    }
  }
  void seedOff;
}

/** Vertical boards along an axis-aligned line (barn siding / partitions). */
export function vBoardWall(mesh, rnd, {
  x0, x1, z0, z1, y0, y1, thick = 0.045, boardW = 0.26, gap = 0.012, out = 0,
  colorFn = null, charred = 0, topFn = null, skip = null, liner = true, linerColor = null,
}) {
  const alongX = Math.abs(x1 - x0) >= Math.abs(z1 - z0);
  const lo = alongX ? Math.min(x0, x1) : Math.min(z0, z1);
  const hi = alongX ? Math.max(x0, x1) : Math.max(z0, z1);
  const fixed = alongX ? (z0 + z1) / 2 : (x0 + x1) / 2;
  const L = hi - lo;
  if (liner) {
    const lc = linerColor || mixc(P.charMid, P.timberDark, 0.4);
    addBox(mesh, alongX
      ? { center: [(lo + hi) / 2, (y0 + y1) / 2, fixed - Math.sign(out || 1) * 0.01], size: [L, y1 - y0, 0.03], bevel: 0, color: lc }
      : { center: [fixed - Math.sign(out || 1) * 0.01, (y0 + y1) / 2, (lo + hi) / 2], size: [0.03, y1 - y0, L], bevel: 0, color: lc });
  }
  const n = Math.max(1, Math.round(L / (boardW + gap)));
  const bw = L / n - gap;
  for (let i = 0; i < n; i += 1) {
    const c = lo + (i + 0.5) * (L / n);
    if (skip && skip(c, i)) continue;
    const top = topFn ? topFn(c) : y1;
    const yb = y0, yt = Math.min(y1, top);
    if (yt - yb < 0.08) continue;
    let col = colorFn ? colorFn(i, rnd) : vary(rnd() < 0.5 ? P.timber : P.timberLight, rnd, 0.09);
    if (charred > 0) col = mixc(col, P.char, clamp01(charred) * 0.86);
    const dep = thick * (0.9 + rnd() * 0.25);
    addBox(mesh, alongX
      ? { center: [c, (yb + yt) / 2, fixed + out], size: [bw, yt - yb, dep], bevel: 0, color: col }
      : { center: [fixed + out, (yb + yt) / 2, c], size: [dep, yt - yb, bw], bevel: 0, color: col });
  }
}

// ── hay bales / piles / troughs / crates / buckets ───────────────────────────────────────────
export function hayBale(mesh, rnd, { x, y = 0, z, len = 1.05, h = 0.46, d = 0.52, rotY = 0, charred = 0, twine = true }) {
  const straw = scalec(mixc(P.straw, P.timberLight, 0.38), 0.86);
  const base = charred > 0 ? mixc(straw, P.char, clamp01(charred) * 0.82) : straw;
  const top = scalec(base, 1.12), side = scalec(base, 0.86);
  const c1 = vary(top, rnd, 0.06), c2 = vary(side, rnd, 0.06);
  addBox(mesh, {
    center: [x, y + h / 2, z], size: [len, h, d], bevel: isLod1() ? 0 : 0.032,
    color: ({ axis, s }) => (axis === 1 && s > 0 ? c1 : axis === 2 ? scalec(c2, s > 0 ? 1.02 : 0.92) : scalec(c2, s > 0 ? 0.98 : 0.9)),
    edgeColor: scalec(mixc(c1, P.straw, 0.3), 1.12), basis: eulerBasis([0, rotY, 0]),
  });
  if (twine && !isLod1()) {
    const b = eulerBasis([0, rotY, 0]);
    const tw = charred > 0 ? mixc(P.timberDark, P.char, 0.5) : hx('#5a4630');
    for (const off of [-len * 0.27, len * 0.27]) {
      const cx = x + b[0][0] * off, cz = z + b[0][2] * off;
      addBox(mesh, { center: [cx, y + h / 2, cz], size: [0.045, h + 0.02, d + 0.025], bevel: 0, color: tw, basis: b });
    }
  }
  if (!isLod1()) {
    // a few straw wisps poking out of the bale ends
    const b = eulerBasis([0, rotY, 0]);
    for (let i = 0; i < 2; i += 1) {
      const sx = (i ? 1 : -1) * len * 0.5;
      const px = x + b[0][0] * sx, pz = z + b[0][2] * sx;
      addBox(mesh, { center: [px, y + h * (0.35 + rnd() * 0.3), pz], size: [0.14, 0.035, 0.045], bevel: 0, color: scalec(base, 1.18), basis: eulerBasis([0, rotY + (rnd() - 0.5) * 70, (rnd() - 0.5) * 30]) });
    }
  }
}

export function hayPile(mesh, rnd, { x, y = 0, z, rx = 0.55, ry = 0.26, rz = 0.42, charred = 0, seg = 7 }) {
  const straw = scalec(mixc(P.straw, P.timberLight, 0.4), 0.86);
  const base = charred > 0 ? mixc(straw, P.char, clamp01(charred) * 0.82) : straw;
  const c = vary(base, rnd, 0.08);
  addBlob(mesh, {
    center: [x, y + ry * 0.72, z], radii: [rx, ry, rz], seg: isLod1() ? 5 : seg, rings: isLod1() ? 2 : 3, color: c,
    colorFn: (p, n) => scalec(mixc(c, p[1] > y + ry * 0.75 ? scalec(c, 1.16) : scalec(c, 0.84), 0.5), 0.86 + 0.24 * clamp01(n[1] * 0.5 + 0.5)),
    rot: [0, rnd() * 180, 0],
  });
  if (!isLod1()) for (let i = 0; i < 1; i += 1) {
    const a = rnd() * Math.PI * 2, r = 0.5 + rnd() * 0.4;
    addBox(mesh, { center: [x + Math.cos(a) * rx * r, y + 0.03 + rnd() * 0.05, z + Math.sin(a) * rz * r], size: [0.22 + rnd() * 0.12, 0.025, 0.035], bevel: 0, color: scalec(base, 1.15), basis: eulerBasis([(rnd() - 0.5) * 24, rnd() * 180, (rnd() - 0.5) * 16]) });
  }
}

export function trough(mesh, rnd, { x, y = 0, z, len = 1.35, rotY = 0, feed = true, charred = 0, tipped = false, h = 0.34 }) {
  const f = frame(x, y, z, rotY, tipped ? 0.55 : 0);
  if (tipped) f.box(mesh, 0, 0, 0, [0.1, 0.1, 0.1], P.timberDark, 0); // keep frame stable
  const wood = charred > 0 ? mixc(P.timber, P.char, clamp01(charred) * 0.84) : P.timber;
  const wd = vary(wood, rnd, 0.06), wd2 = scalec(wd, 0.86);
  f.box(mesh, 0, 0.10, 0, [len, 0.06, 0.42], wd2, 0);
  f.box(mesh, 0, 0.24, 0.20, [len, 0.30, 0.055], wd, 0);
  f.box(mesh, 0, 0.24, -0.20, [len, 0.30, 0.055], wd, 0);
  f.box(mesh, len / 2 - 0.02, 0.24, 0, [0.075, 0.34, 0.44], wd, 0);
  f.box(mesh, -len / 2 + 0.02, 0.24, 0, [0.075, 0.34, 0.44], wd, 0);
  if (!tipped && !isLod1()) {
    // end handles
    f.beam(mesh, [len / 2 - 0.02, 0.30, -0.27], [len / 2 - 0.02, 0.30, 0.27], 0.06, 0.07, P.timberDark, 0, [0, 1, 0]);
    f.beam(mesh, [-len / 2 + 0.02, 0.30, -0.27], [-len / 2 + 0.02, 0.30, 0.27], 0.06, 0.07, P.timberDark, 0, [0, 1, 0]);
  }
  if (feed && !tipped) {
    const p = f.at(0, 0.36, 0);
    hayPile(mesh, rnd, { x: p[0], y: p[1] - 0.06, z: p[2], rx: Math.min(0.6, len * 0.38), ry: 0.14, rz: 0.15, charred });
  }
}

export function crate(mesh, rnd, { x, y = 0, z, s = 0.75, rotY = 0, charred = 0 }) {
  const wood = charred > 0 ? mixc(P.timber, P.char, clamp01(charred) * 0.84) : vary(P.timber, rnd, 0.07);
  const b = eulerBasis([0, rotY, 0]);
  addBox(mesh, { center: [x, y + s / 2, z], size: [s, s, s], bevel: isLod1() ? 0 : 0.03, color: wood, edgeColor: scalec(wood, 1.15), basis: b });
  if (!isLod1()) {
    const trim = scalec(wood, 0.78);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const px = x + (b[0][0] * sx + b[2][0] * sz) * (s / 2 - 0.035), pz = z + (b[0][2] * sx + b[2][2] * sz) * (s / 2 - 0.035);
      addBox(mesh, { center: [px, y + s / 2, pz], size: [0.075, s + 0.02, 0.075], bevel: 0, color: trim, basis: b });
    }
    addBox(mesh, { center: [x, y + s + 0.012, z], size: [s * 0.94, 0.035, 0.08], bevel: 0, color: trim, basis: b });
  }
}

export function bucket(mesh, rnd, x, z, { y = 0, s = 1, rot = 0, tipped = false }) {
  if (isLod1()) return;
  const c = vary(P.timberLight, rnd, 0.08);
  const prof = [[0.12 * s, 0], [0.145 * s, 0.16 * s], [0.16 * s, 0.30 * s], [0.14 * s, 0.30 * s], [0.125 * s, 0.16 * s]];
  if (!tipped) addLathe(mesh, { x, y, z, sides: 8, phase: rot, profile: prof, colFn: (ai, i) => (ai < 0 ? scalec(c, 0.55) : i % 2 ? c : scalec(c, 0.84)) });
  else {
    // tipped bucket: short cylinder lying sideways
    addTube(mesh, { points: [[x - 0.14 * s, y + 0.14 * s, z], [x + 0.14 * s, y + 0.15 * s, z]], radii: 0.14 * s, sides: 8, color: c, colorFn: (l, i) => (i % 2 ? c : scalec(c, 0.85)) });
  }
  if (!tipped) addLathe(mesh, { x, y: y + 0.22 * s, z, sides: 8, phase: rot, profile: [[0.158 * s, 0], [0.158 * s, 0.028]], colFn: (b, i) => (i % 2 ? P.iron : P.ironLight), capTop: false, capBottom: false });
}

// ── Dutch half-door (plank panel 1.0-1.1 m high, iron strap hinges, optionally hanging broken) ──
export function halfDoor(mesh, rnd, { cx, z, y0 = 0.36, w = 1.7, h = 1.05, rotY = 0, hingeLeft = true, broken = false, sag = 0, charred = 0, color = null, upper = false, skipPlanks = 0 }) {
  const hx0 = hingeLeft ? cx - w / 2 : cx + w / 2;
  const ang = hingeLeft ? -rotY : rotY; // positive rotY swings the free edge toward +Z (outward)
  const f = frame(hx0, y0, z, ang, broken ? sag : 0);
  const base = color ? vary(color, rnd, 0.06) : mixc(vary(P.timber, rnd, 0.07), P.timberGrey, 0.3);
  const wear = (c) => (charred > 0 ? mixc(c, P.char, clamp01(charred) * 0.86) : c);
  const stileC = wear(scalec(base, 0.84));
  const boardC = (i) => wear(vary(mixc(base, i % 2 ? P.timberLight : P.timber, 0.35), rnd, 0.07));
  // stiles
  f.box(mesh, 0.05, h / 2, 0, [0.095, h, 0.06], stileC, 0);
  f.box(mesh, w - 0.05, h / 2, 0, [0.095, h, 0.06], stileC, 0);
  // 4 horizontal boards
  const rows = upper ? 3 : 4;
  for (let i = 0; i < rows; i += 1) {
    if (skipPlanks && (i + skipPlanks) % 3 === 0) continue;
    const cy = 0.055 + (i + 0.5) * ((h - 0.11) / rows);
    const tilt = broken && i === rows - 1 ? 6 : 0;
    addBox(mesh, { center: f.at(w / 2, cy, 0.004), size: [w - 0.14, (h - 0.11) / rows - 0.018, 0.042], bevel: 0, color: boardC(i), basis: eulerBasis([0, ang, tilt]) });
  }
  // cap rail
  addBox(mesh, { center: f.at(w / 2, h + 0.018, 0.01), size: [w + 0.09, 0.065, 0.085], bevel: 0, color: wear(vary(P.timberDark, rnd, 0.05)), basis: f.basis });
  // diagonal brace from hinge-bottom to free-top
  f.beam(mesh, [0.08, 0.09, 0.04], [w - 0.08, h - 0.10, 0.04], 0.065, 0.04, wear(vary(P.timberDark, rnd, 0.05)), 0, [0, 0, 1]);
  if (!isLod1()) {
    // iron strap hinges + ring latch
    const iron = charred > 0 ? mixc(P.iron, P.char, 0.5) : P.iron;
    for (const fy of [h * 0.24, h * 0.76]) {
      addBox(mesh, { center: f.at(0.17, fy, 0.045), size: [0.36, 0.055, 0.022], bevel: 0, color: vary(iron, rnd, 0.08), basis: f.basis });
    }
    const lx = w - 0.17;
    addBox(mesh, { center: f.at(lx, h * 0.58, 0.05), size: [0.055, 0.11, 0.03], bevel: 0, color: P.ironLight, basis: f.basis });
    if (!broken) addBox(mesh, { center: f.at(lx - 0.05, h * 0.55, 0.062), size: [0.14, 0.035, 0.025], bevel: 0, color: iron, basis: f.basis });
  }
}

// ── carts, saddles, tack ─────────────────────────────────────────────────────────────────────
export function cartWheel(mesh, rnd, { x, y = 0.56, z, r = 0.56, rotZ = 0, rotX = 0, rotY = 0, charred = 0, broken = false, hub = true, seg = 8 }) {
  const N = isLod1() ? 5 : seg;
  const wood = mixc(vary(P.timberDark, rnd, 0.08), P.plankPale, 0.25);
  const c = charred > 0 ? mixc(wood, P.char, clamp01(charred) * 0.84) : wood;
  const M = eulerBasis([rotX, rotY, rotZ]);
  const P3 = (lx, ly, lz) => [
    x + M[0][0] * lx + M[0][1] * ly + M[0][2] * lz,
    y + M[1][0] * lx + M[1][1] * ly + M[1][2] * lz,
    z + M[2][0] * lx + M[2][1] * ly + M[2][2] * lz,
  ];
  for (let i = 0; i < N; i += 1) {
    if (broken && i % 3 === 1) continue;
    const a = (i / N) * Math.PI * 2;
    const seg = (2 * Math.PI * r) / N;
    const ctr = P3(Math.cos(a) * (r - 0.045), Math.sin(a) * (r - 0.045), 0);
    addBox(mesh, {
      center: ctr, size: [0.095, seg * 0.96, 0.085], bevel: isLod1() ? 0 : 0.016, color: vary(c, rnd, 0.07),
      edgeColor: scalec(c, 1.16), basis: eulerBasis([rotX, rotY, rotZ + a * 180 / Math.PI]),
    });
    // iron tyre strip just outside the felloes
    if (!isLod1() && !broken) {
      const t = P3(Math.cos(a) * (r + 0.012), Math.sin(a) * (r + 0.012), 0);
      addBox(mesh, { center: t, size: [0.035, seg * 0.94, 0.075], bevel: 0, color: mixc(P.iron, P.ironLight, 0.3), basis: eulerBasis([rotX, rotY, rotZ + a * 180 / Math.PI]) });
    }
  }
  const spokes = isLod1() ? 4 : Math.min(6, seg);
  for (let i = 0; i < spokes; i += 1) {
    if (broken && i % 2 === 1) continue;
    const a = (i / spokes) * Math.PI * 2 + 0.2;
    addBeam(mesh, { from: P3(Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0), to: P3(Math.cos(a) * (r - 0.08), Math.sin(a) * (r - 0.08), 0), width: 0.05, height: 0.06, bevel: 0, color: scalec(c, 0.82), up: [M[0][2], M[1][2], M[2][2]] });
  }
  if (hub) {
    addTube(mesh, { points: [P3(0, 0, -0.12), P3(0, 0, 0.12)], radii: 0.115, sides: 8, color: scalec(P.timberDark, 0.8), colorFn: (l, i) => (i % 2 ? scalec(P.timber, 0.85) : scalec(P.timberDark, 0.75)), cap: true });
    addTube(mesh, { points: [P3(0, 0, 0.12), P3(0, 0, 0.18)], radii: 0.055, sides: 6, color: P.iron, colorFn: (l, i) => (i % 2 ? P.iron : P.ironLight), cap: true });
  }
}

/** Saddle + blanket draped over a partition top rail (rail y = yTop), visible from the front. */
export function saddleOverRail(mesh, rnd, { x, yTop, z, rotY = 0, cloth = null, leather = null, charred = 0 }) {
  const f = frame(x, 0, z, rotY);
  const cl = cloth || P.clothRed, le = leather || P.leather, ld = P.leatherDark;
  const mix = (c) => (charred > 0 ? mixc(c, P.char, clamp01(charred) * 0.82) : c);
  // blanket hanging down both sides of the rail
  f.box(mesh, 0, yTop + 0.025, 0, [0.66, 0.05, 0.70], mix(vary(cl, rnd, 0.06)), isLod1() ? 0 : 0.016);
  f.box(mesh, 0.34, yTop - 0.20, 0, [0.045, 0.44, 0.68], mix(vary(cl, rnd, 0.07)), 0);
  f.box(mesh, -0.34, yTop - 0.20, 0, [0.045, 0.44, 0.68], mix(vary(cl, rnd, 0.07)), 0);
  if (!isLod1()) {
    // blanket stripes
    for (const s of [-1, 1]) f.box(mesh, s * 0.366, yTop - 0.24, 0, [0.012, 0.09, 0.70], mix(mix(cl, P.clothCream, 0.62), 0, 0), 0);
    f.box(mesh, 0.37, yTop - 0.38, 0, [0.012, 0.045, 0.70], mix(scalec(cl, 0.6), 0, 0), 0);
    f.box(mesh, -0.37, yTop - 0.38, 0, [0.012, 0.045, 0.70], mix(scalec(cl, 0.6), 0, 0), 0);
  }
  // saddle: seat, pommel, cantle, flaps, stirrups
  const sy = yTop + 0.10;
  f.box(mesh, 0, sy, 0, [0.36, 0.11, 0.52], mix(vary(le, rnd, 0.07)), isLod1() ? 0 : 0.03);
  f.box(mesh, 0, sy + 0.13, 0.20, [0.30, 0.19, 0.09], mix(vary(le, rnd, 0.06)), 0);
  f.box(mesh, 0, sy + 0.12, -0.21, [0.34, 0.18, 0.10], mix(vary(le, rnd, 0.06)), 0);
  f.box(mesh, 0.25, sy - 0.14, 0.0, [0.055, 0.44, 0.48], mix(vary(ld, rnd, 0.06)), 0);
  f.box(mesh, -0.25, sy - 0.14, 0.0, [0.055, 0.44, 0.48], mix(vary(ld, rnd, 0.06)), 0);
  if (!isLod1()) {
    for (const s of [-1, 1]) {
      f.box(mesh, s * 0.30, sy - 0.22, 0.04, [0.03, 0.34, 0.06], mix(hx('#4a3222'), 0, 0), 0);
      f.box(mesh, s * 0.30, sy - 0.41, 0.04, [0.11, 0.07, 0.13], mix(P.iron, 0, 0), 0);
    }
    // girth strap just behind the pommel
    f.box(mesh, 0, sy - 0.02, 0.11, [0.43, 0.05, 0.07], mix(ld, 0, 0), 0);
  }
}

/** Blanket draped over a partition rail (no saddle). */
export function blanketOverRail(mesh, rnd, { x, yTop, z, rotY = 0, cloth = null, charred = 0 }) {
  const f = frame(x, 0, z, rotY);
  const cl = cloth || P.clothBlue;
  const mix = (c) => (charred > 0 ? mixc(c, P.char, clamp01(charred) * 0.82) : c);
  f.box(mesh, 0, yTop + 0.028, 0, [0.7, 0.055, 0.64], mix(vary(cl, rnd, 0.06)), isLod1() ? 0 : 0.018);
  f.box(mesh, 0.37, yTop - 0.24, 0.02, [0.05, 0.52, 0.62], mix(vary(cl, rnd, 0.08)), 0);
  f.box(mesh, -0.37, yTop - 0.19, -0.02, [0.05, 0.42, 0.60], mix(vary(cl, rnd, 0.08)), 0);
  if (!isLod1()) {
    for (const s of [-1, 1]) f.box(mesh, s * 0.398, yTop - 0.22, 0, [0.012, 0.10, 0.63], mix(P.clothCream, 0, 0), 0);
  }
}
const alignTint = (c, k) => scalec(c, k);

/** Row of saddle pegs along an axis-aligned wall/rail. axis 'x': pegs along x at fixed z; 'z': along z at fixed x. */
export function pegRow(mesh, rnd, { x0, z0, x1, z1, y, out = [0, 1], count = 4, charred = 0 }) {
  const alongX = Math.abs(x1 - x0) >= Math.abs(z1 - z0);
  const wood = charred > 0 ? mixc(P.timberDark, P.char, 0.6) : P.timberDark;
  beam(mesh, rnd, [x0, y, z0], [x1, y, z1], { w: 0.09, h: 0.16, bevel: 0.014, color: wood, charred });
  for (let i = 0; i < count; i += 1) {
    const t = (i + 0.5) / count;
    const px = x0 + (x1 - x0) * t, pz = z0 + (z1 - z0) * t;
    addBeam(mesh, { from: [px, y + 0.02, pz], to: [px + out[0] * 0.16, y + 0.10, pz + out[1] * 0.16], width: 0.055, height: 0.065, bevel: 0, color: vary(P.timberLight, rnd, 0.08) });
  }
  void alongX;
}

// ── roof trim for a ridge-along-X (kit roof rotated 90 deg) ──────────────────────────────────
export function ridgeXTrim(mesh, rnd, {
  roofY, rise, halfW, eaveX = 4.12, overX = 6.83, burnX = null, moss = true, caps = true, barge = true, finial = true,
  gradeFn = null, mossDensity = 1,
}) {
  const G = (c, p) => (gradeFn ? gradeFn(c, p) : c);
  const ridgeTop = roofY + rise;
  if (caps) {
    const len = 2 * overX - 0.5;
    if (isLod1()) addBox(mesh, { center: [0, ridgeTop - 0.06, 0], size: [len, 0.17, 0.34], bevel: 0, color: P.roofTileDark });
    else {
      const n = Math.max(8, Math.round(len / 0.95));
      for (let i = 0; i < n; i += 1) {
        const x = -(overX - 0.25) + (i + 0.5) * (len / n);
        if (burnX !== null && Math.abs(x - burnX) < 1.55) continue;
        const c = vary(i % 2 ? P.roofTileDark : mixc(P.roofGrade, P.roofTileDark, 0.35), rnd, 0.08);
        addBox(mesh, { center: [x, ridgeTop - 0.03, 0], size: [len / n + 0.04, 0.17, 0.34], bevel: 0, color: G(c, [x, ridgeTop, 0]), basis: eulerBasis([(rnd() - 0.5) * 1.5, 0, 0]) });
      }
    }
  }
  if (barge) {
    for (const sx of [-1, 1]) {
      const bx = sx * (overX - 0.06);
      for (const sz of [-1, 1]) {
        const from = [bx, ridgeTop - 0.12, 0];
        const to = [bx, roofY - 0.28, sz * (eaveX - 0.10)];
        let col = vary(P.timberDark, rnd, 0.05);
        if (burnX !== null) { const mid = (from[0] + to[0]) / 2; col = mixc(col, P.char, clamp01(1 - Math.abs(mid - burnX) / 2.2)); }
        addBeam(mesh, { from, to, width: 0.11, height: 0.24, bevel: 0, color: G(col, to), up: [1, 0, 0] });
      }
      if (finial) {
        const fx = sx * (overX - 0.02), c = mixc(P.timberDark, P.char, burnX !== null && Math.abs(fx - burnX) < 2.2 ? 0.55 : 0);
        addBox(mesh, { center: [fx, ridgeTop + 0.16, 0], size: [0.15, 0.44, 0.15], bevel: isLod1() ? 0 : 0.03, color: c });
        addSpike(mesh, { at: [fx, ridgeTop + 0.36, 0], dir: [0, 1, 0], len: 0.44, r: 0.085, sides: 6, color: c, tipColor: scalec(c, 1.25) });
      }
    }
  }
  if (moss && !isLod1()) {
    const slope = 1.35;
    const patches = [[-4.6, 1.9, 0.36], [-1.8, -2.1, 0.30], [1.2, 2.3, 0.34], [4.4, -1.7, 0.30], [-3.0, -0.7, 0.26]];
    for (const [px, pz, r] of patches) {
      const rz = pz * mossDensity;
      if (Math.abs(pz) > eaveX - 1.1 || Math.abs(px) > overX - 1.2) continue;
      if (burnX !== null && Math.abs(px - burnX) < 1.9 && pz > -0.2) continue;
      const y = roofY + rise - slope * Math.abs(pz) - 0.28;
      const c = vary(rnd() < 0.5 ? P.moss : P.mossLight, rnd, 0.1);
      addBlob(mesh, {
        center: [px, y, rz], radii: [r, 0.032, r * (0.72 + rnd() * 0.3)], seg: 6, rings: 2, color: c,
        colorFn: (p) => {
          const hh = clamp01((p[1] - y) / 0.06 + 0.5);
          const base = mixc(mixc(P.moss, P.roofTileDark, 0.55), c, 0.28 + hh * 0.55);
          return G(scalec(base, 0.74 + 0.3 * hh), p);
        },
        rot: [(pz > 0 ? 1 : -1) * 55, rnd() * 90, 0],
      });
    }
  }
}

// ── scaffold helper (front of stable / bathhouse under construction) ─────────────────────────
export function scaffold(mesh, rnd, { x0, x1, z, top = 4.6, lifts = [1.5, 3.0, 4.5], planksAt = 1, braces = true }) {
  const posts = [x0, x0 + (x1 - x0) * 0.34, x0 + (x1 - x0) * 0.67, x1];
  for (const x of posts) addBox(mesh, { center: [x, top / 2, z], size: [0.09, top, 0.09], bevel: isLod1() ? 0 : 0.014, color: vary(P.plankPale, rnd, 0.07) });
  for (const y of lifts.filter((v) => v < top + 0.01)) {
    for (const dz of [-0.06, 0.06]) addBeam(mesh, { from: [x0 - 0.12, y, z + dz], to: [x1 + 0.12, y, z + dz], width: 0.055, height: 0.09, bevel: isLod1() ? 0 : 0.012, color: vary(P.plankPale, rnd, 0.06) });
    if (!isLod1()) for (const x of posts) addBox(mesh, { center: [x, y, z], size: [0.15, 0.16, 0.2], bevel: 0, color: vary(P.timberDark, rnd, 0.06) });
  }
  const py = lifts[Math.min(planksAt, lifts.length - 1)] + 0.09;
  const n = isLod1() ? 3 : Math.min(7, Math.max(3, Math.round((x1 - x0) / 0.44)));
  for (let i = 0; i < n; i += 1) addBox(mesh, { center: [x0 + 0.2 + i * ((x1 - x0 - 0.4) / Math.max(1, n - 1)), py, z], size: [0.4, 0.05, 0.62], bevel: isLod1() ? 0 : 0.012, color: vary(i % 2 ? P.plankPale : P.timberLight, rnd, 0.07) });
  if (!isLod1() && lifts.length > 1) {
    for (let i = 0; i < 2; i += 1) addBox(mesh, { center: [x0 + 0.55 + i * 0.5, lifts[0] + 0.09, z], size: [0.42, 0.05, 0.62], bevel: 0.012, color: vary(i % 2 ? P.plankPale : P.timberLight, rnd, 0.07) });
  }
  if (braces) {
    addBeam(mesh, { from: [x0, 0.25, z], to: [posts[1], 1.45, z], width: 0.055, height: 0.09, bevel: 0, color: vary(P.plankPale, rnd, 0.06), up: [0, 0, 1] });
    addBeam(mesh, { from: [x1, 0.25, z], to: [posts[2], 1.45, z], width: 0.055, height: 0.09, bevel: 0, color: vary(P.plankPale, rnd, 0.06), up: [0, 0, 1] });
  }
}

export function ladder(mesh, rnd, { from, to, width = 0.46, rungs = 8 }) {
  const d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
  const len = Math.hypot(d[0], d[1], d[2]) || 1;
  const side = [-(d[2]) / Math.hypot(d[0], d[2] || 1), 0, (d[0]) / Math.hypot(d[0], d[2] || 1)];
  const sx = side[0] || 1, sz = side[2] || 0;
  const half = width / 2;
  for (const s of [-1, 1]) addBeam(mesh, { from: [from[0] + sx * half * s, from[1], from[2] + sz * half * s], to: [to[0] + sx * half * s, to[1], to[2] + sz * half * s], width: 0.055, height: 0.075, bevel: 0, color: vary(P.timber, rnd, 0.06) });
  for (let r = 1; r <= rungs; r += 1) {
    const t = r / (rungs + 1);
    const px = from[0] + d[0] * t, py = from[1] + d[1] * t, pz = from[2] + d[2] * t;
    addBeam(mesh, { from: [px - sx * half, py, pz - sz * half], to: [px + sx * half, py, pz + sz * half], width: 0.04, height: 0.045, bevel: 0, color: vary(P.timber, rnd, 0.06), up: [0, 1, 0] });
  }
  void len;
}

// ── output writer: GLB LOD0/LOD1, tscn with box colliders, metadata JSON, layer-1 copies ─────
function tscn(id, state, colliders) {
  const name = `${id}_${state}`;
  const rootName = `${id.split('_').map((s) => s[0].toUpperCase() + s.slice(1)).join('')}_${state.split('_').map((s) => s[0].toUpperCase() + s.slice(1)).join('')}`;
  const shapes = colliders.map((c, i) => `[sub_resource type="BoxShape3D" id="BoxShape3D_${i}"]\nsize = Vector3(${c.size.map((v) => +v.toFixed(3)).join(', ')})\n`).join('\n');
  const cols = colliders.map((c, i) => `[node name="Collider${i}" type="CollisionShape3D" parent="StaticBody3D"]\ntransform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, ${c.center.map((v) => +v.toFixed(3)).join(', ')})\nshape = SubResource("BoxShape3D_${i}")\n`).join('\n');
  return `[gd_scene load_steps=${colliders.length + 3} format=3]

[ext_resource type="PackedScene" path="${ROOT_REL}/${id}/${name}_lod0.glb" id="1_lod0"]
[ext_resource type="PackedScene" path="${ROOT_REL}/${id}/${name}_lod1.glb" id="2_lod1"]

${shapes}
[node name="${rootName}" type="Node3D"]

[node name="LOD0" parent="." instance=ExtResource("1_lod0")]

[node name="LOD1" parent="." instance=ExtResource("2_lod1")]
visibility_range_begin = ${LOD1_BEGIN_M.toFixed(1)}

[node name="StaticBody3D" type="StaticBody3D" parent="."]

${cols}`;
}

function glbTris(file) {
  const j = readGlb(file).json;
  return j.meshes.reduce((s, m) => s + m.primitives.reduce((q, p) => q + j.accessors[p.indices].count / 3, 0), 0);
}

/**
 * Build all four states of a Wave 2 static building and write every output.
 * `builders` = { under_construction(mesh, rnd, env), intact, damaged, destroyed } each returning { colliders, sections? }.
 */
export function emitAsset(spec, builders, { noLod = false, quiet = false, stats = false } = {}) {
  const outL1 = path.join(L1_ROOT, spec.id);
  const outGodot = path.join(GODOT_ROOT, spec.id);
  fs.mkdirSync(outL1, { recursive: true });
  fs.mkdirSync(outGodot, { recursive: true });
  const b0 = spec.blocks[0];
  const door = spec.door;
  const meta = {
    asset_id: spec.id,
    name: spec.name,
    kind: 'building',
    style: spec.style,
    wave: 2,
    description: spec.description,
    source_pack: 'Medieval Village MegaKit (Quaternius, CC0) + procedural trim/clutter',
    units: 'metres, +Y up, +Z = door side',
    pivot: spec.pivot,
    door_direction: '+Z',
    region_tag: spec.region_tag,
    material: 'one shared white PBR vertex-colour material (roughness 0.8, metallic 0)',
    door_clearance: { x_min: +(door.x - door.half).toFixed(3), x_max: +(door.x + door.half).toFixed(3), z: b0.halfD, height: 2.3, note: door.note },
    extra_doors: [],
    blocks: spec.blocks.map((b) => ({ halfW: b.halfW, halfD: b.halfD, offset: b.offset || [0, 0], storeys: b.storeys ?? 1, roof: b.roof, gable: b.gable })),
    footprint: null,
    lod: { far_lod: 'authored LOD1 (plain boxes, dropped detail, heavy kit parts swapped) packed with gltfpack -noq -kn -km -si 1.0', begin_distance_m: LOD1_BEGIN_M },
    states: {},
  };
  const report = [];
  for (const state of STATES) {
    const seed = spec.seed + (state === 'damaged' ? 101 : state === 'destroyed' ? 202 : state === 'under_construction' ? 303 : 0);
    const run = (lod1) => {
      setEnv({ palette: spec.palette, lod1 });
      const mesh = new ColourMesh();
      const rnd = rng(seed);
      const res = builders[state](mesh, rnd, { lod1, spec }) || {};
      for (const t of mesh.tris) for (const p of t.v) if (p[1] < 0) p[1] = 0;
      return { mesh, colliders: res.colliders || [], bounds: meshBounds(mesh), tris: mesh.tris.length };
    };
    const built = run(false);
    const b = built.bounds;
    const name = `${spec.id}_${state}`;
    if (built.tris > TRI_BUDGET) {
      const err = new Error(`${name}: ${built.tris} triangles exceeds the ${TRI_BUDGET} budget`);
      err.code = 'BUDGET';
      throw err;
    }
    if (b.min[1] < -0.02) throw new Error(`${name}: geometry below ground (min y ${b.min[1].toFixed(3)})`);
    const lod0 = path.join(outGodot, `${name}_lod0.glb`);
    const lod1 = path.join(outGodot, `${name}_lod1.glb`);
    writeColourGlb(lod0, name, [{ name, mesh: built.mesh }], { roughness: 0.8, generator: 'aether a1-homes wave2' });
    const j0 = readGlb(lod0).json;
    const tris0 = j0.meshes.reduce((s, m) => s + m.primitives.reduce((q, p) => q + j0.accessors[p.indices].count / 3, 0), 0);
    if (tris0 !== built.tris) throw new Error(`${name}: GLB triangle count ${tris0} != mesh ${built.tris}`);
    if ((j0.materials || []).length !== 1) throw new Error(`${name}: expected 1 material, got ${(j0.materials || []).length}`);
    fs.copyFileSync(lod0, path.join(outL1, `${name}_lod0.glb`));
    let tris1 = null;
    if (!noLod) {
      const low = run(true);
      const raw1 = path.join(outL1, `${name}_lod1_raw.glb`);
      writeColourGlb(raw1, name, [{ name, mesh: low.mesh }], { roughness: 0.8, generator: 'aether a1-homes wave2 LOD1' });
      gltfpack(raw1, lod1, 1.0);
      fs.copyFileSync(lod1, path.join(outL1, `${name}_lod1.glb`));
      tris1 = glbTris(lod1);
      if (tris1 >= tris0) throw new Error(`${name}: LOD1 (${tris1}) is not lighter than LOD0 (${tris0})`);
    }
    fs.writeFileSync(path.join(outGodot, `${name}.tscn`), tscn(spec.id, state, built.colliders));
    fs.copyFileSync(path.join(outGodot, `${name}.tscn`), path.join(outL1, `${name}.tscn`));
    const size = b.size.map((v) => +v.toFixed(2));
    meta.states[state] = {
      scene: `${ROOT_REL}/${spec.id}/${name}.tscn`,
      glb_lod0: `${ROOT_REL}/${spec.id}/${name}_lod0.glb`,
      glb_lod1: tris1 === null ? null : `${ROOT_REL}/${spec.id}/${name}_lod1.glb`,
      lod1_begin_distance_m: LOD1_BEGIN_M,
      triangles_lod0: tris0,
      triangles_lod1: tris1,
      bounds_min: b.min.map((v) => +v.toFixed(3)),
      bounds_max: b.max.map((v) => +v.toFixed(3)),
      size,
      height: +b.max[1].toFixed(2),
      colliders: built.colliders.map((c) => ({ type: 'box', center: c.center.map((v) => +(+v).toFixed(3)), size: c.size.map((v) => +(+v).toFixed(3)) })),
    };
    report.push({ state, tris0, tris1, bounds: [b.min.map((v) => +v.toFixed(2)), b.max.map((v) => +v.toFixed(2))] });
    if (state === 'intact') {
      meta.footprint = { width: size[0], depth: size[2], wall_w: +(2 * b0.halfW).toFixed(2), wall_d: +(2 * b0.halfD).toFixed(2), note: 'width/depth from intact bounds incl. roof overhang and clutter; wall_w/wall_d = wall centre planes' };
    }
  }
  const metaText = JSON.stringify(meta, null, 2) + '\n';
  fs.writeFileSync(path.join(outGodot, `${spec.id}.json`), metaText);
  fs.writeFileSync(path.join(outL1, `${spec.id}.json`), metaText);
  if (!quiet) {
    console.log(`${spec.id} (${spec.name}):`);
    for (const r of report) console.log(`  ${r.state.padEnd(19)} tris ${String(r.tris0).padStart(5)} / ${String(TRI_BUDGET)}  lod1 ${String(r.tris1 ?? '-').padStart(4)}  bounds ${JSON.stringify(r.bounds)}`);
  }
  void stats;
  return { spec, report, meta };
}

export {
  P, makeTint, scorchAt, kit, isLod1, addStone, addLathe, addRubblePile, addCollapsedRoof,
  addAtticShade, addLantern, addBarrel, addBench, addWoodPile, addPot, addGlassPane, addFlowerBox,
  addBox, addBeam, addSpike, addBlob, addTube, eulerBasis, hex, mixc, scalec,
  setBlockContext, setTint, buildRoofTrim,
};
