#!/usr/bin/env node
// build_walls.mjs - Pair C "Faith & defence": modular stone curtain-wall kit (2 assets).
//   wall_straight : 4.0 m long (x -2..2), 0.84 m thick (z -0.42..0.42), pivot ground centre, tiles along X every 4.0 m.
//   wall_corner   : L-corner, pivot at the OUTER corner (0,0,0); arms run +X (x 0..4, z 0..0.84) and +Z (z 0..4,
//                   x 0..0.84) with a round corner bastion at the junction.
// Four swap states each (under_construction, intact, damaged, destroyed), one mesh + one material per state,
// authored far LOD, box colliders (damaged leaves a walkable breach gap in the middle of the run), JSON metadata.
//
//   Usage: node assets/tools/asset-pipeline/pairs/c2-defence/build_walls.mjs [--no-lod] [--stats] [--only straight|corner]
//
// WHERE TO EDIT (Qwen): P/palette + helpers in lib_def.mjs; colours and detail builders below.
// DO NOT EDIT (DeepSeek math): TILE dimensions, collider arrays, finalizeAsset calls.
import {
  P, LOD1, mark, finalizeAsset, addLathe, addDiamond, addStone, addStoneRing, addRubblePile, addFallenBeam,
  addBanner, addLantern, addShield, addBarrel, addCrate, addSack, kitColor, scorchAt,
  ColourMesh, addBox, addBeam, addSpike, addBlob,
  hex, mixc, scalec, hash3, rng, eulerBasis, vadd, vsub, vmul, vlen, smooth, clamp01, vary, pick,
} from './lib_def.mjs';

const ONLY = (() => { const i = process.argv.indexOf('--only'); return i > 0 ? process.argv[i + 1] : null; })();
const TILE = { len: 4.0, thick: 0.84, courses: 5, courseH: 0.50, wallTop: 2.5, walkTop: 2.62, merlonTop: 3.36 };
const ch = (s, k) => s.charCodeAt(k % s.length);

// ---------------------------------------------------------------- shared stone wall helpers
/** One stone wall run. axis 'x': runs along x [a0,a1] at z=plane; axis 'z': runs along z at x=plane. */
function wallRun(mesh, rnd, { axis = 'x', a0 = -2, a1 = 2, plane = 0, y0 = 0, courses = 5, courseH = 0.5, faces = [['front', 1], ['back', -1]], skip = null, darken = 0, depth = 0.28, protrude = 0.055, blockMin = 0.82, blockMax = 1.25, wrap = 0.05, edge = 0.20, coreH = null, gap = 0.035, mossy = 0.12 }) {
  const len = a1 - a0, offset = (a0 + a1) / 2;
  const sides = faces.map(([name, sgn]) => ({ name, axis, len: len - 2 * wrap, offset, fixed: plane + sgn * edge, out: sgn }));
  addStoneRing(mesh, rnd, { sides, y0, courses, courseH, depth, protrude, blockMin, blockMax, wrap, darken, skip, coreH, gap, mossy });
}
/** Stacked through-stones closing a wall end tile (axis 'x': at coordinate x, else z). */
function endQuoins(mesh, rnd, { at, axis = 'x', plane = 0, halfT = 0.38, y0 = 0, h = TILE.wallTop, courses = 5, courseH = 0.5, darken = 0 }) {
  for (let k = 0; k < courses; k += 1) {
    const yy = y0 + (k + 0.5) * courseH;
    if (yy > y0 + h + 0.01) break;
    const w = 0.36, t = halfT * 2 * (0.9 + rnd() * 0.14);
    const cc = mixc(vary(pick(P.stone, rnd()), rnd, 0.14), P.char, darken * 0.6);
    const tone = ({ axis: ax, s: sg }) => (ax === 1 ? scalec(cc, sg > 0 ? 1.1 : 0.68) : cc);
    if (axis === 'x') addBox(mesh, { center: [at, yy, plane], size: [w, courseH * 0.9, t], bevel: 0.032, color: tone, edgeColor: scalec(cc, 1.2), basis: eulerBasis([0, (rnd() - 0.5) * 2, 0]) });
    else addBox(mesh, { center: [plane, yy, at], size: [t, courseH * 0.9, w], bevel: 0.032, color: tone, edgeColor: scalec(cc, 1.2), basis: eulerBasis([0, (rnd() - 0.5) * 2, 0]) });
  }
}
/** Parapet merlons. axis 'x': positions along x; axis 'z': along z. edge = distance from plane to merlon centre. */
function merlons(mesh, rnd, { axis = 'x', plane = 0, edge = 0.27, y = TILE.wallTop + 0.12, positions = [-1.5, -0.5, 0.5, 1.5], faces = [1, -1], w = 0.66, h = 0.66, t = 0.26, skip = null, darken = 0 }) {
  for (const sgn of faces) for (const p of positions) {
    if (skip && skip(p, sgn)) continue;
    const hv = hash3(p * 1.7 + sgn, 3.1, 2.4);
    const base = hv < 0.3 ? mixc(P.stone[0], P.stone[2], 0.5) : hv < 0.45 ? mixc(P.stone[4], P.stone[1], 0.5) : P.stone[1];
    const c = mixc(vary(base, rnd, 0.12), P.char, darken);
    const center = axis === 'x' ? [p, y + h / 2, plane + sgn * edge] : [plane + sgn * edge, y + h / 2, p];
    if (!LOD1) {
      // wider plinth course settling the merlon into the parapet
      const pc = mixc(vary(P.stone[3], rnd, 0.1), P.char, darken);
      addBox(mesh, { center: axis === 'x' ? [p, y + 0.035, center[2]] : [center[0], y + 0.035, p], size: axis === 'x' ? [w + 0.1, 0.09, t + 0.09] : [t + 0.09, 0.09, w + 0.1], bevel: 0.025, color: pc, edgeColor: scalec(pc, 1.18) });
    }
    addBox(mesh, { center, size: [w, h, t], bevel: 0.04, color: ({ axis: ax, s: ss }) => (ax === 1 ? scalec(c, ss > 0 ? 1.1 : 0.72) : c), edgeColor: scalec(c, 1.22), basis: eulerBasis([(hv - 0.5) * 2, (hv > 0.6 ? 1 : 0), (hv < 0.35 ? -1.4 : 0)]) });
    if (!LOD1) {
      addBox(mesh, { center: [center[0], y + h + 0.045, center[2]], size: [w + 0.08, 0.095, t + 0.08], bevel: 0.03, color: scalec(c, 1.08), edgeColor: scalec(c, 1.26), basis: eulerBasis([(hv - 0.5) * 2, 0, 0]) });
      if (hv > 0.72) {
        const mc = vary(hv > 0.86 ? P.mossLight : P.moss, rnd, 0.12);
        addBlob(mesh, { center: [center[0] + (rnd() - 0.5) * w * 0.4, y + h + 0.115, center[2]], radii: [w * 0.3, 0.05, t * 0.55], seg: 6, rings: 3, color: mc, colorFn: (q, n) => scalec(mc, 0.82 + 0.3 * clamp01(n[1] * 0.5 + 0.5)) });
      }
    }
  }
}
/** Wall-walk slab + planks, optionally with a gap in the middle [ -gap, gap ]. */
function walkway(mesh, rnd, { axis = 'x', plane = 0, a0 = -2, a1 = 2, y = TILE.wallTop, gaps = [], halfSlab = 0.33, darken = 0 }) {
  const segs = [];
  let cur = a0;
  for (const [g0, g1] of gaps) { if (g0 > cur + 0.05) segs.push([cur, g0]); cur = g1; }
  if (cur < a1 - 0.05) segs.push([cur, a1]);
  for (const [s0, s1] of segs) {
    const len = s1 - s0, mid = (s0 + s1) / 2;
    const sc = mixc(vary(P.step, rnd, 0.05), P.char, darken);
    const scenter = axis === 'x' ? [mid, y + 0.06, plane] : [plane, y + 0.06, mid];
    addBox(mesh, { center: scenter, size: axis === 'x' ? [len, 0.12, 2 * halfSlab] : [2 * halfSlab, 0.12, len], bevel: 0.025, color: sc, edgeColor: scalec(sc, 1.12) });
    if (!LOD1) for (const off of [-0.135, 0.135]) {
      const pc = mixc(vary(P.timberPale, rnd, 0.08), P.char, darken * 1.2);
      const n = Math.max(1, Math.round(len / 1.0));
      for (let i = 0; i < n; i += 1) {
        const pl = len / n - 0.03, pm = s0 + (i + 0.5) * (len / n);
        addBox(mesh, { center: axis === 'x' ? [pm, y + 0.145, plane + off] : [plane + off, y + 0.145, pm], size: axis === 'x' ? [pl, 0.045, 0.25] : [0.25, 0.045, pl], bevel: 0.01, color: pc, basis: eulerBasis([0, (rnd() - 0.5) * 1.4, 0]) });
      }
    }
  }
}
/** Arrow slit: dark recessed slot on a wall face. face normal given by axis + sgn. */
function arrowSlit(mesh, { x, y, z, axis = 'x', sgn = 1, h = 0.62, dark = 0.7 }) {
  if (LOD1) return;
  const c = mixc(P.soot, P.timberDark, 0.3);
  const center = axis === 'x' ? [x, y, z + sgn * 0.40] : [x + sgn * 0.40, y, z];
  addBox(mesh, { center, size: axis === 'x' ? [0.10, h, 0.06] : [0.06, h, 0.10], bevel: 0.012, color: mixc(P.stoneDark, P.char, dark) });
  // stone sill + lintel blocks around the slit
  for (const dy of [-h / 2 - 0.05, h / 2 + 0.05]) {
    const cc = vary(P.stone[2], rng(Math.round(y * 31 + dy * 97)), 0.06);
    addBox(mesh, { center: [center[0], y + dy, center[2]], size: axis === 'x' ? [0.46, 0.11, 0.16] : [0.16, 0.11, 0.46], bevel: 0.025, color: cc, edgeColor: scalec(cc, 1.15) });
  }
}
/** Dark charred stubs / splinters. */
function charStubs(mesh, rnd, list) {
  for (const [x, y, z, h] of list) addBox(mesh, { center: [x, y + h / 2, z], size: [0.14, h, 0.14], bevel: 0.022, color: mixc(P.timberDark, P.char, 0.55 + rnd() * 0.2), basis: eulerBasis([(rnd() - 0.5) * 20, 0, (rnd() - 0.5) * 20]) });
}
/** Moss patches at the foot of a wall run. */
function mossFoot(mesh, rnd, { axis = 'x', plane = 0, at = [], sgn = 1, y = 0.07 }) {
  if (LOD1) return;
  for (const p of at) {
    const r = 0.2 + rnd() * 0.14;
    const c = vary(rnd() < 0.5 ? P.moss : P.mossLight, rnd, 0.1);
    const center = axis === 'x' ? [p, y, plane + sgn * 0.42] : [plane + sgn * 0.42, y, p];
    addBlob(mesh, { center, radii: axis === 'x' ? [r, 0.07, r * 0.7] : [r * 0.7, 0.07, r], seg: 7, rings: 3, color: c, colorFn: (q, n) => scalec(c, 0.82 + 0.3 * clamp01(n[1] * 0.5 + 0.5)) });
  }
}

// ================================================================ ASSET 1: wall_straight
const SW = { resDir: 'res://assets/models/pairs/c2-defence/wall_straight', budget: 15000, lod1Begin: 45.0 };
function swBody(mesh, rnd, opt) {
  wallRun(mesh, rnd, { axis: 'x', a0: -2, a1: 2, plane: 0, ...opt });
}

function wallStraightIntact() {
  const mesh = new ColourMesh(); const rnd = rng(401);
  // plinth course (overlapping base, projects 3 cm)
  swBody(mesh, rnd, { y0: 0, courses: 1, courseH: 0.31, depth: 0.36, protrude: 0.07, blockMin: 0.9, blockMax: 1.3, darken: 0 });
  swBody(mesh, rnd, { y0: 0, courses: TILE.courses, courseH: TILE.courseH });
  endQuoins(mesh, rnd, { at: 1.83, axis: 'x', halfT: 0.39, y0: 0, h: TILE.wallTop, courses: TILE.courses, courseH: TILE.courseH });
  endQuoins(mesh, rnd, { at: -1.83, axis: 'x', halfT: 0.39, y0: 0, h: TILE.wallTop, courses: TILE.courses, courseH: TILE.courseH });
  mark(mesh, 'stone body');
  walkway(mesh, rnd, {});
  merlons(mesh, rnd, {});
  mark(mesh, 'walkway+merlons');
  // dressing: arrow slits, banner, shield, lantern, moss
  arrowSlit(mesh, { x: -1.45, y: 1.72, z: 0, axis: 'x', sgn: 1 });
  arrowSlit(mesh, { x: 1.45, y: 1.72, z: 0, axis: 'x', sgn: 1 });
  arrowSlit(mesh, { x: 0.35, y: 1.72, z: 0, axis: 'x', sgn: -1 });
  addBanner(mesh, { x: 0.25, y: 2.42, z: 0.45, w: 0.86, h: 1.62, col: P.cloth, trim: P.clothGold, dark: P.clothDark });
  addShield(mesh, { x: -0.72, y: 1.78, z: 0.42, r: 0.38, col: P.clothBlue });
  addLantern(mesh, -1.45, 2.42, 0.40, [0, 0, 1]);
  addShield(mesh, { x: 1.3, y: 1.95, z: -0.42, rotY: 180, r: 0.36, col: P.cloth });
  mossFoot(mesh, rnd, { at: [-1.6, 1.85], sgn: 1 });
  mossFoot(mesh, rnd, { at: [-0.9, 1.4], sgn: -1 });
  mark(mesh, 'dressing');
  return { mesh, colliders: [{ center: [0, 1.68, 0], size: [4.0, 3.36, 0.84] }] };
}

function wallStraightUnderConstruction() {
  const mesh = new ColourMesh(); const rnd = rng(402);
  swBody(mesh, rnd, { y0: 0, courses: 1, courseH: 0.31, depth: 0.36, protrude: 0.07, blockMin: 0.9, blockMax: 1.3 });
  // back face 2 courses, front face 3 full + fragments of 4th
  swBody(mesh, rnd, { y0: 0, courses: 3, courseH: TILE.courseH, faces: [['back', -1]], skip: (s, along, c) => c === 2 && hash3(along * 2.4, 5.1, 3.3) < 0.55 });
  swBody(mesh, rnd, { y0: 0, courses: 4, courseH: TILE.courseH, faces: [['front', 1]], skip: (s, along, c) => c === 3 && hash3(along * 2.1, 3.3, 1.7) < 0.28 });
  // rising end quoin stacks at both ends (lower than the wall)
  endQuoins(mesh, rnd, { at: 1.83, axis: 'x', halfT: 0.39, y0: 0, h: 1.7, courses: 3, courseH: TILE.courseH });
  endQuoins(mesh, rnd, { at: -1.83, axis: 'x', halfT: 0.39, y0: 0, h: 1.7, courses: 3, courseH: TILE.courseH });
  // timber shoring frames across the rising wall (front/back), diagonal braces
  const tc = vary(P.timberGrey, rnd, 0.06);
  for (const x of [-1.5, 0.0, 1.5]) {
    for (const s of [-1, 1]) {
      addBox(mesh, { center: [x, 0.95, s * 0.46], size: [0.12, 1.9, 0.10], bevel: 0.018, color: vary(tc, rnd, 0.06), basis: eulerBasis([s * 3.5, 0, 0]) });
    }
    addBeam(mesh, { from: [x, 1.55, -0.5], to: [x, 1.55, 0.5], width: 0.11, height: 0.10, bevel: 0.016, color: tc });
  }
  addBeam(mesh, { from: [-1.5, 0.05, 0.62], to: [-2.0, 1.55, 0.46], width: 0.1, height: 0.1, bevel: 0.016, color: tc });
  addBeam(mesh, { from: [1.5, 0.05, -0.62], to: [2.0, 1.55, -0.46], width: 0.1, height: 0.1, bevel: 0.016, color: tc });
  // stone pile + plank pile + mortar trough on the front side
  for (let i = 0; i < 6; i += 1) addStone(mesh, rnd, { center: [-2.55 + rnd() * 0.7, 0.13 + (i > 3 ? 0.24 : 0), 0.55 + rnd() * 0.4], size: [0.36 + rnd() * 0.12, 0.24, 0.3 + rnd() * 0.1], rotY: rnd() * 120 });
  for (let i = 0; i < 4; i += 1) addBox(mesh, { center: [2.35 + (i % 2) * 0.02, 0.05 + i * 0.075, 0.62 + (rnd() - 0.5) * 0.06], size: [1.5, 0.07, 0.28], bevel: 0.014, color: vary(i % 2 ? P.timberPale : P.timberLight, rnd, 0.08), basis: eulerBasis([0, (rnd() - 0.5) * 6, 0]) });
  addBox(mesh, { center: [0.5, 0.17, 0.68], size: [1.0, 0.34, 0.46], bevel: 0.03, color: vary(P.timber, rnd, 0.06) });
  addBox(mesh, { center: [0.5, 0.345, 0.68], size: [0.86, 0.03, 0.34], bevel: 0, color: P.mortar });
  mark(mesh, 'shoring+stacks');
  return { mesh, colliders: [{ center: [0, 0.95, 0], size: [4.0, 1.9, 0.84] }, { center: [-2.3, 0.4, 0.8], size: [1.6, 0.8, 1.0] }] };
}

function wallStraightDamaged() {
  const mesh = new ColourMesh(); const rnd = rng(403);
  const breach = [0, 1.55, 0];
  const tint = scorchAt(breach, 2.0, 0.9);
  // plinth: gap at the breach (|x|<0.72); body: front face breach |along|<0.86 courses 0..4 kept in plinth; back |along|<0.55
  swBody(mesh, rnd, { y0: 0, courses: 1, courseH: 0.31, depth: 0.36, protrude: 0.07, blockMin: 0.9, blockMax: 1.3, skip: (s, a, c) => c >= 0 && Math.abs(a) < (s === 'front' ? 0.8 : 0.55) });
  swBody(mesh, rnd, { y0: 0.31, courses: TILE.courses - 1, courseH: TILE.courseH, skip: (s, a, c) => Math.abs(a) < (s === 'front' ? 0.86 : 0.55) + (c >= 2 ? 0.1 : 0) });
  endQuoins(mesh, rnd, { at: 1.83, axis: 'x', halfT: 0.39, y0: 0, h: TILE.wallTop, courses: TILE.courses, courseH: TILE.courseH, darken: 0.12 });
  endQuoins(mesh, rnd, { at: -1.83, axis: 'x', halfT: 0.39, y0: 0, h: TILE.wallTop, courses: TILE.courses, courseH: TILE.courseH, darken: 0.12 });
  mark(mesh, 'stone body');
  walkway(mesh, rnd, { gaps: [[-0.72, 0.72]], darken: 0.35 });
  merlons(mesh, rnd, { positions: [-1.5, 1.5], darken: 0.25 });
  // charred stub beams over the breach + fallen merlon
  charStubs(mesh, rnd, [[-0.62, 0.25, 0.22, 0.9], [0.6, 0.25, -0.2, 0.7], [0.66, 1.4, 0.2, 0.5]]);
  addFallenBeam(mesh, rnd, [-0.9, 0.1, 0.8], [0.4, 0.16, 1.15], { darken: 0.6, w: 0.14, h: 0.15 });
  if (!LOD1) addBox(mesh, { center: [0.25, 0.18, 1.0], size: [0.66, 0.3, 0.26], bevel: 0.035, color: mixc(P.stone[1], P.char, 0.35), basis: eulerBasis([8, 24, 76]) });
  mark(mesh, 'breach frame');
  // rubble at the flanks of the breach (middle stays walkable)
  addRubblePile(mesh, rnd, { cx: -1.35, cz: 0.72, rx: 0.75, rz: 0.55, count: 14, yMax: 0.4, big: 0.36, small: 0.12, darken: 0.35 });
  addRubblePile(mesh, rnd, { cx: 1.35, cz: -0.72, rx: 0.75, rz: 0.55, count: 12, yMax: 0.35, big: 0.34, small: 0.12, darken: 0.4 });
  addRubblePile(mesh, rnd, { cx: -0.95, cz: 0.2, rx: 0.4, rz: 0.4, count: 6, yMax: 0.2, big: 0.22, small: 0.09, darken: 0.5 });
  addRubblePile(mesh, rnd, { cx: 0.95, cz: -0.2, rx: 0.4, rz: 0.4, count: 6, yMax: 0.2, big: 0.22, small: 0.09, darken: 0.5 });
  mark(mesh, 'rubble');
  // surviving dressing on the right half
  addBanner(mesh, { x: 1.2, y: 2.36, z: 0.45, w: 0.8, h: 1.45, col: mixc(P.cloth, P.char, 0.15), trim: P.clothGold, dark: P.clothDark, tatter: 0.4 });
  arrowSlit(mesh, { x: -1.5, y: 1.72, z: 0, axis: 'x', sgn: 1 });
  void tint;
  return {
    mesh,
    colliders: [
      { center: [-1.29, 1.68, 0], size: [1.42, 3.36, 0.84] },
      { center: [1.29, 1.68, 0], size: [1.42, 3.36, 0.84] },
    ],
    meta: { breach_clearance: { x_min: -0.58, x_max: 0.58, z: 0, height: 2.5, walkable: true, note: 'walkable breach through the middle of the run' } },
  };
}

function wallStraightDestroyed() {
  const mesh = new ColourMesh(); const rnd = rng(404);
  // bottom course fragments + a 2-course hump on the left third and a short right stub
  swBody(mesh, rnd, { y0: 0, courses: 1, courseH: 0.31, depth: 0.36, protrude: 0.07, blockMin: 0.9, blockMax: 1.3, darken: 0.3, skip: (s, a, c) => c >= 0 && Math.abs(a) > 0.25 && Math.abs(a) < 0.8 && hash3(a * 3, 1.1, ch(s, 1)) < 0.7 });
  swBody(mesh, rnd, { y0: 0.31, courses: 1, courseH: 0.46, darken: 0.35, skip: (s, a, c) => c < 0 || !(a < -0.75 || (a > 1.15 && s === 'front')) });
  swBody(mesh, rnd, { y0: 0.77, courses: 1, courseH: 0.44, darken: 0.4, skip: (s, a, c) => c < 0 || !(a < -1.25 && a > -2.0 && s === 'front') });
  mark(mesh, 'stub');
  charStubs(mesh, rnd, [[-1.5, 1.15, 0.18, 0.8], [-1.2, 0.77, -0.2, 0.55], [1.45, 0.77, 0.05, 0.6]]);
  addFallenBeam(mesh, rnd, [-0.6, 0.12, 0.35], [1.1, 0.24, -0.3], { darken: 0.6, w: 0.15, h: 0.16 });
  addFallenBeam(mesh, rnd, [0.2, 0.1, -0.6], [1.8, 0.16, -0.95], { darken: 0.55, w: 0.13, h: 0.14 });
  if (!LOD1) {
    // fallen merlon blocks + a toppled parapet slab + broken masonry chunks off the stub tops
    addBox(mesh, { center: [-0.35, 0.2, 0.6], size: [0.7, 0.32, 0.28], bevel: 0.035, color: mixc(P.stone[1], P.char, 0.3), basis: eulerBasis([12, 30, 82]) });
    addBox(mesh, { center: [1.05, 0.18, 0.72], size: [0.66, 0.28, 0.26], bevel: 0.035, color: mixc(P.stone[2], P.char, 0.25), basis: eulerBasis([-8, -18, 70]) });
    for (const [px, py, pz, sx2, sz2, tx, ty, tz] of [[-1.55, 1.2, 0.1, 0.5, 0.36, 16, 12, -10], [-0.95, 0.68, -0.12, 0.44, 0.3, -8, 24, 14], [0.85, 0.78, 0.15, 0.48, 0.32, 10, -18, 12], [1.42, 1.22, -0.08, 0.42, 0.36, -12, 8, -16]]) {
      addStone(mesh, rnd, { center: [px, py, pz], size: [sx2, 0.26, sz2], rotY: ty, tiltX: tx, tiltZ: tz, darken: 0.42, bevel: 0.03 });
    }
    // fallen cap slabs + mossy crumb
    addStone(mesh, rnd, { center: [0.15, 0.14, 0.55], size: [0.62, 0.2, 0.34], rotY: 36, tiltX: 6, tiltZ: 16, darken: 0.35 });
    addStone(mesh, rnd, { center: [-0.85, 0.12, 0.72], size: [0.5, 0.18, 0.3], rotY: -24, tiltX: -8, tiltZ: 8, darken: 0.4 });
  }
  addRubblePile(mesh, rnd, { cx: 0, cz: 0, rx: 1.9, rz: 0.72, count: 34, yMax: 0.72, big: 0.42, small: 0.13, darken: 0.42, chips: 6 });
  addRubblePile(mesh, rnd, { cx: -1.75, cz: 0.65, rx: 0.7, rz: 0.7, count: 12, yMax: 0.35, big: 0.34, small: 0.11, darken: 0.42, chips: 2 });
  addRubblePile(mesh, rnd, { cx: 1.7, cz: -0.6, rx: 0.7, rz: 0.65, count: 12, yMax: 0.35, big: 0.34, small: 0.11, darken: 0.46, chips: 2 });
  mark(mesh, 'rubble');
  return { mesh, colliders: [{ center: [0, 0.55, 0], size: [4.0, 1.1, 1.0] }] };
}

// ================================================================ ASSET 2: wall_corner
const CW = { resDir: 'res://assets/models/pairs/c2-defence/wall_corner', budget: 15000, lod1Begin: 45.0 };
const LEG_A0 = 1.02, LEG_A1 = 4.0;
/** Corner bastion drum: circular stone tower at (bc, bc). profile steps by `top`. */
function bastion(mesh, rnd, { bc = 0.66, top = 4.3, cap = true, capDrop = 0, darken = 0, charredCap = 0 } = {}) {
  const stoneCol = (band, i) => {
    if (band < 0) return scalec(P.mortar, 0.85);
    const hv = hash3(i * 3.1 + band * 7.7, band * 1.9, 2.3);
    const hv2 = hash3(band * 2.3, i * 1.7 + 2.2, 5.1);
    let base;
    if (hv < 0.12) base = mixc(P.stoneMoss, P.stone[1], 0.4);
    else if (hv < 0.3) base = mixc(P.stone[4], P.stone[1], 0.5);
    else if (hv < 0.54) base = mixc(P.stone[2], P.stone[0], 0.5);
    else base = pick(P.stone, hv2);
    base = scalec(base, 0.84 + 0.3 * hv2);
    if (band === 0) base = mixc(base, P.stone[4], 0.25);
    if (band >= 2 && hv2 > 0.93) base = mixc(base, P.stoneMoss, 0.35);
    return mixc(base, P.char, darken * 0.8);
  };
  const prof = [[0.80, 0.0], [0.76, 0.34], [0.74, 0.60], [0.70, 0.64], [0.70, 1.22], [0.67, 1.28], [0.66, 2.1], [0.64, 2.16], [0.62, 2.56], [0.66, 2.7]];
  if (top > 2.6) prof.push([0.72, 2.78], [0.72, 2.92], [0.64, 2.98], [0.64, top - 0.22], [0.76, top - 0.14], [0.76, top], [0.70, top], [0.0, top]);
  else prof.push([0.63, top], [0.0, top]);
  addLathe(mesh, { x: bc, y: 0, z: bc, sides: 12, phase: 0.31, profile: prof, colFn: stoneCol });
  if (cap && top > 2.6) {
    // stepped shingle cap (7 tile rows) in weathered red-brown / grey + eave cornice ring
    const rows = 7;
    const capH = 1.56 - capDrop * 1.8;
    const capProf = [];
    for (let k = 0; k <= rows; k += 1) {
      const t = k / rows;
      let r = 0.90 * (1 - t) + 0.04 * t;
      if (k === 0) r += 0.05; else if (k % 2 === 1) r += 0.022;
      if (k === rows) r = 0;
      capProf.push([Math.max(0, r), t * capH]);
    }
    const anyChar = charredCap > 0;
    addLathe(mesh, {
      x: bc, y: top, z: bc, sides: 12, phase: 0.31, profile: capProf,
      colFn: (band, i) => {
        if (band < 0) return scalec(P.roofTileDark, 0.7);
        const hv = hash3(i * 2.7 + band * 3.3, band * 2.1, 1.3);
        const hv2 = hash3(band * 1.9 + 0.4, i * 3.7, 4.1);
        const rowEven = (band + (i % 2)) % 2 === 0;
        let c = mixc(P.roofTileDark, P.roofTile, rowEven ? 0.3 + 0.34 * hv : 0.22 + 0.28 * hv);
        c = mixc(c, P.roofTileGrey, 0.18 + 0.4 * hv2);
        if (hv > 0.83) c = mixc(c, P.moss, 0.4);
        if (hv2 > 0.9) c = mixc(c, P.soot, 0.3);
        if (anyChar) c = mixc(c, P.char, charredCap * (0.3 + 0.4 * hash3(i * 4.1, band * 1.7, 2.2)));
        return scalec(c, 0.86 + 0.26 * hv);
      },
    });
    // eave cornice ring under the cap
    addLathe(mesh, { x: bc, y: top - 0.06, z: bc, sides: 12, phase: 0.31, profile: [[0.92, 0.0], [0.97, 0.06], [0.92, 0.13], [0.80, 0.13]], colFn: (b, i) => mixc(vary(P.stone[1], () => i / 12, 0.1), P.char, darken + charredCap * 0.5), capTop: false, capBottom: false });
    // iron finial on the intact cap / snapped stub when damaged
    if (capDrop < 0.05) {
      const capTop = top + 1.56;
      addBeam(mesh, { from: [bc, capTop - 0.1, bc], to: [bc, capTop + 0.62, bc], width: 0.055, height: 0.055, bevel: 0.012, color: P.iron });
      if (!LOD1) addBlob(mesh, { center: [bc, capTop + 0.42, bc], radii: [0.09, 0.09, 0.09], seg: 6, rings: 4, color: P.ironLight });
    } else if (!LOD1) {
      addSpike(mesh, { at: [bc, top + capH - 0.06, bc], dir: [0.25, 1, 0.1], len: 0.36, r: 0.07, sides: 5, color: mixc(P.iron, P.char, 0.45), tipColor: P.ironRust });
    }
  }
}
/** Narrow arrow slit on a bastion face (angle in degrees around the drum, 0=+X, 90=+Z). */
function bastionSlit(mesh, bc, ang, y, { h = 0.6, darken = 0 } = {}) {
  if (LOD1) return;
  const a = ang * Math.PI / 180;
  const px = bc + Math.cos(a) * 0.79, pz = bc + Math.sin(a) * 0.79;
  const rotY = 90 - ang;
  const b = eulerBasis([0, rotY, 0]);
  addBox(mesh, { center: [px, y, pz], size: [0.11, h, 0.08], bevel: 0.012, color: mixc(P.soot, P.char, 0.45), basis: b });
  for (const dy of [-h / 2 - 0.06, h / 2 + 0.06]) {
    const cc = mixc(vary(P.stone[2], rng(Math.round(y * 31 + dy * 97)), 0.08), P.char, darken);
    addBox(mesh, { center: [px + Math.cos(a) * 0.03, y + dy, pz + Math.sin(a) * 0.03], size: [0.42, 0.11, 0.14], bevel: 0.025, color: cc, edgeColor: scalec(cc, 1.18), basis: b });
  }
}
function cornerIntact() {
  const mesh = new ColourMesh(); const rnd = rng(501);
  bastion(mesh, rnd, {});
  bastionSlit(mesh, 0.66, 180, 1.72);
  bastionSlit(mesh, 0.66, 225, 1.95);
  bastionSlit(mesh, 0.66, 270, 1.72);
  // legs: X leg (z plane 0.42), Z leg (x plane 0.42)
  for (const axis of ['x', 'z']) {
    wallRun(mesh, rnd, { axis, a0: LEG_A0, a1: LEG_A1, plane: 0.42, y0: 0, courses: 1, courseH: 0.31, depth: 0.36, protrude: 0.07, blockMin: 0.85, blockMax: 1.2 });
    wallRun(mesh, rnd, { axis, a0: LEG_A0, a1: LEG_A1, plane: 0.42, y0: 0, courses: TILE.courses, courseH: TILE.courseH, blockMin: 0.76, blockMax: 1.12 });
    // stacked through-stone cap closing the free leg end
    endQuoins(mesh, rnd, { at: LEG_A1 - 0.17, axis: axis === 'x' ? 'x' : 'z', plane: 0.42, halfT: 0.39, y0: 0, h: TILE.wallTop, courses: TILE.courses, courseH: TILE.courseH });
    walkway(mesh, rnd, { axis, plane: 0.42, a0: LEG_A0, a1: LEG_A1 });
    // merlons on the outer face only (toward the pivot side) + inner low parapet lip
    merlons(mesh, rnd, { axis, plane: 0.42, edge: -0.27, positions: [1.85, 2.95, 3.5], faces: [1], w: 0.72 });
    addBox(mesh, { center: axis === 'x' ? [2.5, TILE.wallTop + 0.26, 0.69] : [0.69, TILE.wallTop + 0.26, 2.5], size: axis === 'x' ? [2.9, 0.34, 0.2] : [0.2, 0.34, 2.9], bevel: 0.03, color: vary(P.stone[1], rnd, 0.06), edgeColor: scalec(P.stone[2], 1.1) });
    // inner-face stone corbels under the walkway (courtyard side)
    if (!LOD1) for (const p of [1.55, 2.5, 3.45]) {
      const cc = vary(P.stone[3], rnd, 0.12);
      addBox(mesh, { center: axis === 'x' ? [p, TILE.wallTop - 0.14, 0.84] : [0.84, TILE.wallTop - 0.14, p], size: axis === 'x' ? [0.28, 0.22, 0.24] : [0.24, 0.22, 0.28], bevel: 0.03, color: ({ axis: ax, s: sg }) => (ax === 1 ? scalec(cc, sg > 0 ? 1.1 : 0.7) : cc), edgeColor: scalec(cc, 1.16), basis: eulerBasis(axis === 'x' ? [0, 0, 8] : [0, 0, -8]) });
    }
  }
  mark(mesh, 'bastion+legs');
  // dressing: banner + shield on the legs, arrow slit, moss
  addBanner(mesh, { x: 2.55, y: 2.36, z: -0.03, rotY: 180, w: 0.82, h: 1.5, col: P.clothBlue, trim: P.clothGold, dark: P.clothDark });
  addBanner(mesh, { x: -0.03, y: 2.36, z: 2.55, rotY: -90, w: 0.82, h: 1.5, col: P.cloth, trim: P.clothGold, dark: P.clothDark });
  addShield(mesh, { x: 0.22, y: 3.35, z: 0.22, rotY: -135, r: 0.36, col: P.clothBlue });
  arrowSlit(mesh, { x: 0.42, y: 1.7, z: 3.45, axis: 'z', sgn: -1 });
  arrowSlit(mesh, { x: 3.45, y: 1.72, z: 0.42, axis: 'x', sgn: -1 });
  arrowSlit(mesh, { x: 2.45, y: 1.72, z: 0.42, axis: 'x', sgn: 1 });
  arrowSlit(mesh, { x: 0.42, y: 1.85, z: 2.45, axis: 'z', sgn: 1 });
  mossFoot(mesh, rnd, { axis: 'x', plane: 0.42, at: [2.2, 3.4], sgn: -1 });
  mossFoot(mesh, rnd, { axis: 'z', plane: 0.42, at: [2.0], sgn: -1 });
  mossFoot(mesh, rnd, { axis: 'x', plane: 0.42, at: [1.8], sgn: 1 });
  mossFoot(mesh, rnd, { axis: 'z', plane: 0.42, at: [1.9, 3.2], sgn: 1 });
  mark(mesh, 'dressing');
  return {
    mesh,
    colliders: [
      { center: [0.84, 2.6, 0.84], size: [1.68, 5.2, 1.68] },
      { center: [2.43, 1.68, 0.42], size: [3.14, 3.36, 0.84] },
      { center: [0.42, 1.68, 2.43], size: [0.84, 3.36, 3.14] },
    ],
  };
}

function cornerUnderConstruction() {
  const mesh = new ColourMesh(); const rnd = rng(502);
  bastion(mesh, rnd, { top: 2.6, cap: false });
  wallRun(mesh, rnd, { axis: 'x', a0: LEG_A0, a1: LEG_A1, plane: 0.42, y0: 0, courses: 1, courseH: 0.31, depth: 0.36, protrude: 0.07, blockMin: 0.85, blockMax: 1.2 });
  wallRun(mesh, rnd, { axis: 'x', a0: LEG_A0, a1: LEG_A1, plane: 0.42, y0: 0, courses: 2, courseH: TILE.courseH, blockMin: 0.8, blockMax: 1.15 });
  wallRun(mesh, rnd, { axis: 'x', a0: LEG_A0, a1: LEG_A1, plane: 0.42, y0: 1.0, courses: 1, courseH: TILE.courseH, faces: [['back', 1]], blockMin: 0.8, blockMax: 1.15, skip: (s, a, c) => c >= 0 && hash3(a * 2.6, 2.2, 5.1) < 0.35 });
  wallRun(mesh, rnd, { axis: 'z', a0: LEG_A0, a1: LEG_A1, plane: 0.42, y0: 0, courses: 1, courseH: 0.31, depth: 0.36, protrude: 0.07, blockMin: 0.85, blockMax: 1.2 });
  wallRun(mesh, rnd, { axis: 'z', a0: LEG_A0, a1: LEG_A1, plane: 0.42, y0: 0, courses: 3, courseH: TILE.courseH, blockMin: 0.8, blockMax: 1.15 });
  endQuoins(mesh, rnd, { at: LEG_A1 - 0.17, axis: 'x', plane: 0.42, halfT: 0.39, y0: 0, h: 1.35, courses: 3, courseH: TILE.courseH });
  endQuoins(mesh, rnd, { at: LEG_A1 - 0.17, axis: 'z', plane: 0.42, halfT: 0.39, y0: 0, h: 1.9, courses: 4, courseH: TILE.courseH });
  // timber shoring along both legs + scaffold plank + stone/plank piles
  const tc = vary(P.timberGrey, rnd, 0.06);
  for (const p of [2.0, 3.3]) {
    addBox(mesh, { center: [p, 0.95, 0.92], size: [0.12, 1.9, 0.10], bevel: 0.018, color: vary(tc, rnd, 0.06), basis: eulerBasis([-3, 0, 0]) });
    addBox(mesh, { center: [0.92, 0.95, p], size: [0.10, 1.9, 0.12], bevel: 0.018, color: vary(tc, rnd, 0.06), basis: eulerBasis([0, 0, 3]) });
  }
  addBeam(mesh, { from: [2.0, 1.5, -0.05], to: [2.0, 1.5, 0.95], width: 0.11, height: 0.10, bevel: 0.016, color: tc });
  addBeam(mesh, { from: [3.3, 1.5, -0.05], to: [3.3, 1.5, 0.95], width: 0.11, height: 0.10, bevel: 0.016, color: tc });
  addBeam(mesh, { from: [-0.05, 1.5, 2.0], to: [0.95, 1.5, 2.0], width: 0.11, height: 0.10, bevel: 0.016, color: tc });
  addBeam(mesh, { from: [-0.05, 1.5, 3.3], to: [0.95, 1.5, 3.3], width: 0.11, height: 0.10, bevel: 0.016, color: tc });
  addBeam(mesh, { from: [3.2, 0.05, 0.5], to: [1.7, 2.68, 0.86], width: 0.11, height: 0.13, bevel: 0.018, color: vary(P.timberPale, rnd, 0.06) });
  for (let i = 0; i < 5; i += 1) addStone(mesh, rnd, { center: [2.6 + rnd() * 0.7, 0.13 + (i > 2 ? 0.24 : 0), 1.55 + rnd() * 0.5], size: [0.36 + rnd() * 0.12, 0.24, 0.3 + rnd() * 0.1], rotY: rnd() * 120 });
  for (let i = 0; i < 4; i += 1) addBox(mesh, { center: [1.55 + (rnd() - 0.5) * 0.06, 0.05 + i * 0.075, 2.5], size: [0.3, 0.07, 1.6], bevel: 0.014, color: vary(i % 2 ? P.timberPale : P.timberLight, rnd, 0.08) });
  mark(mesh, 'bastion+legs+shoring');
  return {
    mesh,
    colliders: [
      { center: [0.84, 1.3, 0.84], size: [1.68, 2.6, 1.68] },
      { center: [2.43, 0.95, 0.42], size: [3.14, 1.9, 0.84] },
      { center: [0.42, 0.95, 2.43], size: [0.84, 1.9, 3.14] },
    ],
  };
}

function cornerDamaged() {
  const mesh = new ColourMesh(); const rnd = rng(503);
  bastion(mesh, rnd, { top: 4.3, cap: true, capDrop: 0.55, darken: 0.2, charredCap: 0.55 });
  bastionSlit(mesh, 0.66, 180, 1.72, { darken: 0.2 });
  bastionSlit(mesh, 0.66, 225, 1.95, { darken: 0.25 });
  bastionSlit(mesh, 0.66, 270, 1.72, { darken: 0.2 });
  // X leg breach near the bastion (along 1.45..2.25); Z leg breach near the far end (along 2.9..3.6)
  const bx = 1.85, bz = 3.25;
  const LEGC = (LEG_A0 + LEG_A1) / 2;
  for (const axis of ['x', 'z']) {
    const bc = axis === 'x' ? bx : bz;
    wallRun(mesh, rnd, { axis, a0: LEG_A0, a1: LEG_A1, plane: 0.42, y0: 0, courses: 1, courseH: 0.31, depth: 0.36, protrude: 0.07, blockMin: 0.85, blockMax: 1.2, darken: 0.18, skip: (s, a, c) => c >= 0 && Math.abs(LEGC + a - bc) < 0.5 });
    wallRun(mesh, rnd, { axis, a0: LEG_A0, a1: LEG_A1, plane: 0.42, y0: 0, courses: TILE.courses, courseH: TILE.courseH, blockMin: 0.76, blockMax: 1.12, darken: 0.18, skip: (s, a, c) => { const wa = LEGC + a; if (c < 0) return false; const halfGap = 0.62 - c * 0.05; if (Math.abs(wa - bc) >= halfGap) return false; return axis === 'x' ? true : !(c >= 3 && hash3(wa * 2.3, 1.1, 3.3) < 0.45); } });
    endQuoins(mesh, rnd, { at: LEG_A1 - 0.17, axis: axis === 'x' ? 'x' : 'z', plane: 0.42, halfT: 0.39, y0: 0, h: TILE.wallTop, courses: TILE.courses, courseH: TILE.courseH, darken: 0.15 });
    walkway(mesh, rnd, { axis, plane: 0.42, a0: LEG_A0, a1: LEG_A1, gaps: [[bc - 0.55, bc + 0.55]], darken: 0.35 });
    merlons(mesh, rnd, { axis, plane: 0.42, edge: -0.27, positions: [1.85, 2.95, 3.5], faces: [1], w: 0.72, darken: 0.22, skip: (p, s) => Math.abs(p - bc) < 0.62 });
    const lipC = axis === 'x' ? [2.5, TILE.wallTop + 0.26, 0.69] : [0.69, TILE.wallTop + 0.26, 2.5];
    addBox(mesh, { center: lipC, size: axis === 'x' ? [2.9, 0.34, 0.2] : [0.2, 0.34, 2.9], bevel: 0.03, color: mixc(vary(P.stone[1], rnd, 0.06), P.char, 0.25), edgeColor: scalec(P.stone[2], 1.05), basis: eulerBasis(axis === 'x' ? [0, 0, -2.5] : [0, 0, 2.5]) });
  }
  charStubs(mesh, rnd, [[bx - 0.55, 0.3, 0.42, 0.9], [bx + 0.5, 0.3, 0.48, 0.6], [0.5, 1.4, bz + 0.52, 0.7]]);
  mark(mesh, 'bastion+legs');
  // rubble at the breaches + around the bastion foot
  addRubblePile(mesh, rnd, { cx: bx, cz: 0.55, rx: 0.8, rz: 0.5, count: 14, yMax: 0.4, big: 0.36, small: 0.12, darken: 0.4 });
  addRubblePile(mesh, rnd, { cx: bx, cz: 0.15, rx: 0.35, rz: 0.3, count: 5, yMax: 0.18, big: 0.22, small: 0.09, darken: 0.5 });
  addRubblePile(mesh, rnd, { cx: 0.6, cz: bz, rx: 0.5, rz: 0.8, count: 14, yMax: 0.4, big: 0.36, small: 0.12, darken: 0.4 });
  addRubblePile(mesh, rnd, { cx: 1.75, cz: 1.75, rx: 0.6, rz: 0.6, count: 10, yMax: 0.3, big: 0.3, small: 0.11, darken: 0.45 });
  addFallenBeam(mesh, rnd, [bx - 0.6, 0.1, 0.9], [bx + 0.5, 0.16, 1.3], { darken: 0.6, w: 0.14, h: 0.15 });
  addFallenBeam(mesh, rnd, [0.75, 0.1, bz - 0.5], [1.1, 0.14, bz + 0.6], { darken: 0.62, w: 0.13, h: 0.14 });
  if (!LOD1) {
    addBox(mesh, { center: [bx + 0.2, 0.17, 0.95], size: [0.68, 0.3, 0.26], bevel: 0.035, color: mixc(P.stone[1], P.char, 0.35), basis: eulerBasis([10, 34, 74]) });
    // fallen merlon + cap tiles knocked off the bastion
    addBox(mesh, { center: [0.35, 0.18, 2.35], size: [0.66, 0.28, 0.26], bevel: 0.035, color: mixc(P.stone[2], P.char, 0.3), basis: eulerBasis([8, -22, 72]) });
    for (let i = 0; i < 6; i += 1) {
      const a = 0.4 + i * 0.55;
      addBox(mesh, { center: [0.66 + Math.cos(a) * 0.95, 0.07, 0.66 + Math.sin(a) * 0.95], size: [0.28, 0.06, 0.28], bevel: 0.02, color: mixc(vary(i % 2 ? P.roofTile : P.roofTileGrey, rnd, 0.12), P.soot, 0.4), basis: eulerBasis([(rnd() - 0.5) * 30, rnd() * 180, (rnd() - 0.5) * 30]) });
    }
  }
  mark(mesh, 'rubble');
  addBanner(mesh, { x: -0.03, y: 2.36, z: 2.55, rotY: -90, w: 0.82, h: 1.5, col: mixc(P.cloth, P.char, 0.15), trim: P.clothGold, dark: P.clothDark, tatter: 0.35 });
  return {
    mesh,
    colliders: [
      { center: [0.84, 2.6, 0.84], size: [1.68, 5.2, 1.68] },
      { center: [1.21, 1.68, 0.42], size: [0.70, 3.36, 0.84] },
      { center: [3.14, 1.68, 0.42], size: [1.72, 3.36, 0.84] },
      { center: [0.42, 1.68, 3.14], size: [0.84, 3.36, 1.72] },
    ],
    meta: { breach_clearance: { x_min: 1.56, x_max: 2.28, z: 0.42, height: 2.5, walkable: true, note: 'walkable breach in the X leg near the bastion' } },
  };
}

function cornerDestroyed() {
  const mesh = new ColourMesh(); const rnd = rng(504);
  // bastion stump to 1.6 m with rubble spilling out + jagged rim blocks
  bastion(mesh, rnd, { top: 1.6, cap: false, darken: 0.38 });
  if (!LOD1) {
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 + 0.4;
      addStone(mesh, rnd, { center: [0.66 + Math.cos(a) * 0.56, 1.68 + rnd() * 0.14, 0.66 + Math.sin(a) * 0.56], size: [0.42 + rnd() * 0.18, 0.28 + rnd() * 0.16, 0.36 + rnd() * 0.14], rotY: rnd() * 180, tiltX: (rnd() - 0.5) * 34, tiltZ: (rnd() - 0.5) * 34, darken: 0.45 });
    }
  }
  // leg fragments: 1-2 courses, jagged gaps (local a -> world = LEGC + a)
  const LEGC = (LEG_A0 + LEG_A1) / 2;
  for (const axis of ['x', 'z']) {
    wallRun(mesh, rnd, { axis, a0: LEG_A0, a1: LEG_A1, plane: 0.42, y0: 0, courses: 1, courseH: 0.31, depth: 0.36, protrude: 0.07, blockMin: 0.85, blockMax: 1.2, darken: 0.32, skip: (s, a, c) => c >= 0 && hash3((LEGC + a) * 3.3 + (axis === 'x' ? 1.1 : 4.7), 2.9, ch(s, 2)) < 0.26 });
    wallRun(mesh, rnd, { axis, a0: LEG_A0, a1: LEG_A1, plane: 0.42, y0: 0.31, courses: 1, courseH: 0.42, darken: 0.38, blockMin: 0.8, blockMax: 1.1, skip: (s, a, c) => { const wa = LEGC + a; if (c < 0) return false; return !(wa < 1.8 + (hash3(wa * 2.1, 1.7, axis === 'x' ? 2.2 : 5.1) - 0.5) * 0.9 || (wa > 2.75 && wa < 3.6 && s === 'front')); } });
  }
  charStubs(mesh, rnd, [[1.6, 0.73, 0.42, 0.75], [3.2, 0.73, 0.42, 0.6], [0.42, 0.73, 1.6, 0.7], [0.42, 0.73, 3.2, 0.5], [0.05, 1.6, 0.66, 0.5]]);
  addFallenBeam(mesh, rnd, [1.4, 0.1, 1.1], [2.9, 0.2, 0.85], { darken: 0.6, w: 0.15, h: 0.16 });
  addFallenBeam(mesh, rnd, [0.8, 0.1, 1.6], [0.95, 0.18, 3.1], { darken: 0.6, w: 0.14, h: 0.15 });
  if (!LOD1) {
    // fallen merlons, loose rim blocks, broken cap tiles
    addBox(mesh, { center: [1.25, 0.2, 1.25], size: [0.72, 0.32, 0.28], bevel: 0.035, color: mixc(P.stone[1], P.char, 0.3), basis: eulerBasis([12, 40, 78]) });
    addBox(mesh, { center: [0.62, 0.18, 2.2], size: [0.66, 0.28, 0.26], bevel: 0.035, color: mixc(P.stone[2], P.char, 0.25), basis: eulerBasis([-8, 12, 70]) });
    addBox(mesh, { center: [2.4, 0.17, 1.05], size: [0.68, 0.28, 0.26], bevel: 0.035, color: mixc(P.stone[1], P.char, 0.35), basis: eulerBasis([14, -28, 82]) });
    addStone(mesh, rnd, { center: [1.75, 0.16, 1.75], size: [0.56, 0.26, 0.42], rotY: 36, tiltX: 12, tiltZ: -16, darken: 0.4 });
    addStone(mesh, rnd, { center: [2.95, 0.14, 0.98], size: [0.46, 0.22, 0.36], rotY: -20, tiltX: -10, tiltZ: 14, darken: 0.45 });
    for (let i = 0; i < 9; i += 1) {
      const a = 0.55 + i * 0.62;
      addBox(mesh, { center: [Math.max(0.22, 0.95 + Math.cos(a) * (0.75 + (i % 3) * 0.26)), 0.07, Math.max(0.22, 0.95 + Math.sin(a) * (0.75 + (i % 2) * 0.3))], size: [0.3, 0.06, 0.3], bevel: 0.02, color: mixc(vary(i % 2 ? P.roofTile : P.roofTileGrey, rnd, 0.14), P.soot, 0.45), basis: eulerBasis([(rnd() - 0.5) * 34, rnd() * 180, (rnd() - 0.5) * 34]) });
    }
  }
  addRubblePile(mesh, rnd, { cx: 1.05, cz: 1.05, rx: 1.08, rz: 1.08, count: 30, yMax: 0.82, big: 0.44, small: 0.13, darken: 0.42, chips: 6 });
  addRubblePile(mesh, rnd, { cx: 2.6, cz: 0.55, rx: 1.2, rz: 0.62, count: 18, yMax: 0.45, big: 0.38, small: 0.12, darken: 0.42, chips: 4 });
  addRubblePile(mesh, rnd, { cx: 0.55, cz: 2.6, rx: 0.62, rz: 1.2, count: 18, yMax: 0.45, big: 0.38, small: 0.12, darken: 0.44, chips: 4 });
  mark(mesh, 'stump+rubble');
  return {
    mesh,
    colliders: [
      { center: [0.9, 1.0, 0.9], size: [2.2, 2.0, 2.2] },
      { center: [2.55, 0.5, 0.42], size: [2.9, 1.0, 0.9] },
      { center: [0.42, 0.5, 2.55], size: [0.9, 1.0, 2.9] },
    ],
  };
}

const COMMON_META = (id, name, tile, extra) => ({
  pair: 'C2 Faith & defence - Wave 1 second half',
  source_pack: 'Medieval Village MegaKit (Quaternius, CC0) + custom bevelled stone geometry',
  pivot: tile.pivot,
  facing: tile.facing,
  footprint: tile.footprint,
  tile: tile.tile,
  region_tag: 'temperate_village',
  material: 'one shared white PBR vertex-colour material (roughness 0.8, metallic 0)',
  lod: 'LOD0 full geometry; LOD1 authored (bevel-free boxes, dropped slits/planks/moss, fewer rubble stones) + gltfpack -noq -kn -km -si 1.0',
  ...extra,
});

if (ONLY !== 'corner') {
  await finalizeAsset({
    assetId: 'wall_straight', name: 'Curtain wall - straight segment', kind: 'defence_wall', resDir: SW.resDir, budget: SW.budget, lod1Begin: SW.lod1Begin,
    generator: 'aether c2-defence build_walls (straight)',
    states: [['under_construction', wallStraightUnderConstruction], ['intact', wallStraightIntact], ['damaged', wallStraightDamaged], ['destroyed', wallStraightDestroyed]],
    meta: COMMON_META('wall_straight', 'Straight wall', {
      pivot: 'ground centre of the 4.0 m run (x -2..2, z -0.42..0.42)',
      facing: 'symmetric in Z (outer face = +Z by convention; banner/slits on +Z)',
      footprint: { width: 4.0, depth: 0.84, note: 'stone faces project +-0.42 with jitter; merlons at z = +-0.27' },
      tile: { module_m: 4.0, axis: 'X', snap: 'centre-to-centre 4.0 m along X, same z; chain any count. Rotation 90 deg turns the run onto Z.', occupancy: 'x -2.0..2.0, z -0.42..0.42 (height 3.36 m)' },
    }, { door_direction: 'n/a (solid wall; walkable breach on damaged only)' }),
  });
}
if (ONLY !== 'straight') {
  await finalizeAsset({
    assetId: 'wall_corner', name: 'Curtain wall - L corner with bastion', kind: 'defence_wall', resDir: CW.resDir, budget: CW.budget, lod1Begin: CW.lod1Begin,
    generator: 'aether c2-defence build_walls (corner)',
    states: [['under_construction', cornerUnderConstruction], ['intact', cornerIntact], ['damaged', cornerDamaged], ['destroyed', cornerDestroyed]],
    meta: COMMON_META('wall_corner', 'Corner wall', {
      pivot: 'ground level at the OUTER corner of the L (0,0,0); all geometry extends into +X and +Z',
      facing: 'outer faces toward -X and -Z',
      footprint: { width: 4.0, depth: 4.0, arm_thickness: 0.84, arm_length: 4.0, note: 'L occupies x 0..4, z 0..0.84 and x 0..0.84, z 0..4; bastion centre (0.66, 0.66) radius 0.80, cap to 5.9 m' },
      tile: { module_m: 4.0, snap: 'Place corner with its outer corner at the wall-line intersection. Straight segment A (rot 0) centre = (6.0, 0, 0.42). Straight segment B (rotY 90, run along Z) centre = (0.42, 0, 6.0).', occupancy: 'x 0..4.0, z 0..4.0 (arm strips 0.84 wide)', height_bastion_finial: 6.48 },
    }, { door_direction: 'n/a (solid wall; walkable breach on damaged X leg only)' }),
  });
}
