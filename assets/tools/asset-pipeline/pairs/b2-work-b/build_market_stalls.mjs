#!/usr/bin/env node
// build_market_stalls.mjs - Pair B (Work) Wave 1: MARKET STALLS.
// DECISION: one combined "market row" set asset (three 2.85 m stalls in a row, centres x = -3.15, 0, +3.15)
// instead of 2-3 separate stall variants: reads as a village market from 60 m, shares one mesh /
// one material / one collider set, and swaps in place across the four states.
//   node assets/tools/asset-pipeline/pairs/b2-work-b/build_market_stalls.mjs [--no-lod]
//
// WHERE QWEN EDITS: STALLS specs (stripes/accent/goods), buildStall(), buildClothHang(), per-state builders.
// DO NOT EDIT: LAYOUT, COLLIDERS tables, writeAsset() call.
import {
  P, LOD, ColourMesh, rng, mixc, scalec, clamp01, vary, lerp, hash3, vadd, eulerBasis,
  addBox, addBeam, addBlob, addTube, addLathe, addClothAwning, addValance, addBanner, addSack, addBarrel, addCrate,
  addProduceHeap, addBasket, addRubblePile, addAshMound, addLantern, addLanternBracket, addBale, writeAsset,
} from './lib_work.mjs';

const ASSET_ID = 'market_stalls';
const STALL_X = [-3.15, 0, 3.15];
const SW = 1.42;          // post half spacing in X (stall width 2.84)
const D = 0.92;           // post half spacing in Z (stall depth 1.84)
const H_BACK = 2.86, H_FRONT = 2.34;

// ── STYLE: three stall identities (stripes + accent cloth + goods) ─────────────────────────────
const STALLS = [
  { name: 'greengrocer', stripes: [P.clothGreen, P.clothCream, P.clothGreen, P.clothCream, P.clothGreen, P.clothGold], accent: P.clothGreenDark, emblem: P.vegGreen, goods: 'produce' },
  { name: 'clothier', stripes: [P.clothRed, P.clothGold, P.clothRed, P.clothCream, P.clothRed, P.clothGold], accent: P.clothRedDark, emblem: P.clothGold, goods: 'cloth' },
  { name: 'baker', stripes: [P.clothBlue, P.clothCream, P.clothBlue, P.clothCream, P.clothBlue, P.clothRose], accent: P.clothBlueDark, emblem: P.bread, goods: 'bread' },
];

const bx = (mesh, cx, cy, cz, sx, sy, sz, color, bevel = 0.02, rot = null, edge = null) =>
  addBox(mesh, { center: [cx, cy, cz], size: [sx, sy, sz], bevel, color, edgeColor: edge ?? scalec(color, 1.15), basis: rot ? eulerBasis(rot) : undefined });
const beam = (mesh, a, b, w, h, color, up = [0, 1, 0], bevel = 0.016) => addBeam(mesh, { from: a, to: b, width: w, height: h, bevel, color, edgeColor: scalec(color, 1.16), up });
const timber = (rnd, k = 0) => vary(mixc(P.timberLight, P.timber, k), rnd, 0.08);

/** Four posts + top beams for one stall (with per-post height override / omission). */
function stallFrame(mesh, rnd, cx, { posts = [1, 1, 1, 1], lean = [0, 0, 0, 0], top = true, charred = 0, hScale = [1, 1, 1, 1] } = {}) {
  const P4 = [[cx - SW, -D, H_BACK], [cx + SW, -D, H_BACK], [cx - SW, D, H_FRONT], [cx + SW, D, H_FRONT]];
  P4.forEach(([x, z, h], i) => {
    if (!posts[i]) return;
    const hh = h * hScale[i];
    const col = mixc(timber(rnd), P.charMid, charred * 0.75);
    bx(mesh, x, hh / 2, z, 0.115, hh, 0.115, col, 0.022, [lean[i] || 0, 0, 0]);
  });
  if (!top) return;
  const c = mixc(vary(P.timber, rnd, 0.06), P.charMid, charred * 0.7);
  if (posts[0] && posts[1]) beam(mesh, [cx - SW - 0.12, H_BACK - 0.07, -D], [cx + SW + 0.12, H_BACK - 0.07, -D], 0.09, 0.11, c, [0, 0, 1]);
  if (posts[2] && posts[3]) beam(mesh, [cx - SW - 0.12, H_FRONT - 0.07, D], [cx + SW + 0.12, H_FRONT - 0.07, D], 0.09, 0.11, c, [0, 0, 1]);
  if (posts[0] && posts[2]) beam(mesh, [cx - SW, H_BACK - 0.04, -D - 0.06], [cx - SW, H_FRONT - 0.04, D + 0.06], 0.085, 0.1, c, [1, 0, 0]);
  if (posts[1] && posts[3]) beam(mesh, [cx + SW, H_BACK - 0.04, -D - 0.06], [cx + SW, H_FRONT - 0.04, D + 0.06], 0.085, 0.1, c, [1, 0, 0]);
}
/** Striped cloth roof + scalloped valance for one stall. `tear(u,v)` drops cells. */
function stallAwning(mesh, rnd, cx, spec, { tear = null, drop = 1, skipValance = [], shade = 1.0 } = {}) {
  addClothAwning(mesh, { x0: cx - SW - 0.16, x1: cx + SW + 0.16, z0: -D - 0.12, z1: D + 0.2, yBack: H_BACK + 0.1, yFront: H_FRONT + 0.04, stripes: spec.stripes, nAcross: 12, nDeep: 4, stripeCount: 6, sag: 0.105, sagZ: 0.05, foldAmp: 0.062, folds: 2, tear, shade });
  if (drop) addValance(mesh, { x0: cx - SW - 0.16, x1: cx + SW + 0.16, z: D + 0.21, yTop: H_FRONT + 0.02, drop: 0.24, stripes: spec.stripes, nFlaps: 7, tip: 0.11, skipList: skipValance, shade });
  // rear valance (short) for a fuller silhouette from behind
  if (!LOD.simple && drop) addValance(mesh, { x0: cx - SW - 0.14, x1: cx + SW + 0.14, z: -D - 0.14, yTop: H_BACK + 0.07, drop: 0.2, stripes: [spec.stripes[0], spec.stripes[1]], nFlaps: 6, tip: 0.09, lean: -0.02, shade: shade * 0.9 });
}
/** Counter table: plank top, apron, legs, optional cloth skirt (front) and back shelf. */
function stallCounter(mesh, rnd, cx, spec, { skirt = true, topY = 0.92, skew = 0, broken = false, goods = true, shelf = true } = {}) {
  const zc = 0.30, depth = 0.76, hw = SW - 0.14;
  const plankC = (k) => vary(k % 2 ? P.plank : P.plankPale, rnd, 0.07);
  for (let i = 0; i < 3; i += 1) {
    const dz = zc - depth / 2 + 0.13 + i * 0.25;
    if (broken && i === 2) continue;
    addBox(mesh, { center: [cx + (skew && i === 2 ? 0.1 : 0), topY - 0.035 + (broken && i === 1 ? -0.05 : 0), dz], size: [2 * hw, 0.07, 0.245], bevel: 0.016, color: plankC(i), edgeColor: scalec(P.plankPale, 1.05), basis: eulerBasis([skew && i > 0 ? skew : 0, (rnd() - 0.5) * 0.8, 0]) });
  }
  for (const sx of [-1, 1]) for (const zz of [zc - depth / 2 + 0.06, zc + depth / 2 - 0.06]) {
    if (broken && sx > 0 && zz > zc) continue;
    bx(mesh, cx + sx * (hw - 0.08), (topY - 0.07) / 2, zz, 0.095, topY - 0.07, 0.095, timber(rnd, 0.25), 0.018);
  }
  for (const zz of [zc - depth / 2 + 0.06, zc + depth / 2 - 0.06]) beam(mesh, [cx - hw + 0.06, topY - 0.13, zz], [cx + hw - 0.06, topY - 0.13, zz], 0.055, 0.12, vary(P.timberDark, rnd, 0.06), [0, 1, 0]);
  // lower back shelf for stock
  if (shelf) { addBox(mesh, { center: [cx, 0.38, zc - 0.2], size: [2 * hw - 0.2, 0.045, 0.36], bevel: 0.012, color: plankC(1) }); }
  // cloth skirt across the counter front (accent colour with a cream stripe)
  if (skirt) {
    addValance(mesh, { x0: cx - hw, x1: cx + hw, z: zc + depth / 2 + 0.03, yTop: topY - 0.09, drop: broken ? 0.34 : 0.46, stripes: [spec.accent, spec.accent, mixc(spec.accent, P.canvas, 0.55)], nFlaps: 5, tip: 0.06, thickness: 0.03, shade: 0.96, skipList: broken ? [4] : [] });
  }
  // goods on the counter
  if (!goods) return;
  if (spec.goods === 'produce') {
    // two tilted open crates of vegetables + one basket
    for (const [dx, kind, rotY] of [[-0.82, 'veg', 6], [-0.08, 'veg', -4]]) {
      addCrate(mesh, rnd, { x: cx + dx, y: topY, z: zc + 0.02, w: 0.6, h: 0.24, d: 0.5, rotY, open: true, produce: kind, slats: true, color: P.plankPale });
    }
    addBasket(mesh, rnd, { x: cx + 0.72, y: topY, z: zc + 0.08, r: 0.25, h: 0.2, kind: 'veg', count: 8 });
    addProduceHeap(mesh, rnd, { x: cx + 0.3, y: topY, z: zc + 0.2, w: 0.32, d: 0.34, kind: 'veg', count: 5 });
  } else if (spec.goods === 'cloth') {
    for (let k = 0; k < 3; k += 1) addProduceHeap(mesh, rnd, { x: cx - 0.78 + k * 0.5, y: topY + k * 0.005, z: zc + 0.04, w: 0.4, d: 0.5, kind: 'cloth', count: 4, rotY: k * 12 - 10 });
    addBasket(mesh, rnd, { x: cx + 0.9, y: topY, z: zc + 0.06, r: 0.22, h: 0.2, kind: null, handle: false });
    for (let k = 0; k < 3; k += 1) addTube(mesh, { points: [[cx + 0.8 + k * 0.07, topY + 0.12, zc - 0.1], [cx + 0.86 + k * 0.07, topY + 0.3, zc + 0.16]], radii: 0.05, sides: 6, color: [P.clothTeal, P.clothPlum, P.clothRose][k] });
  } else {
    // bread baskets + loaves on a board + a fish slab
    addBasket(mesh, rnd, { x: cx - 0.8, y: topY, z: zc + 0.06, r: 0.27, h: 0.2, kind: 'bread', count: 9 });
    addBasket(mesh, rnd, { x: cx - 0.22, y: topY, z: zc + 0.08, r: 0.25, h: 0.2, kind: 'bread', count: 8 });
    bx(mesh, cx + 0.62, topY + 0.03, zc + 0.04, 0.72, 0.045, 0.5, P.plankPale, 0.016, [0, 4, 0]);
    addProduceHeap(mesh, rnd, { x: cx + 0.62, y: topY + 0.04, z: zc + 0.04, w: 0.6, d: 0.38, kind: 'bread', count: 6, level: 0.03 });
    addProduceHeap(mesh, rnd, { x: cx + 0.66, y: topY + 0.07, z: zc + 0.16, w: 0.42, d: 0.16, kind: 'fish', count: 4, level: 0.02 });
  }
  // stock on the lower shelf + behind
  if (spec.goods === 'produce') { addSack(mesh, rnd, { x: cx - 0.7, y: 0.4, z: zc - 0.2, s: 0.55 }); addSack(mesh, rnd, { x: cx + 0.55, y: 0.4, z: zc - 0.2, s: 0.5, lying: true }); }
  else if (spec.goods === 'cloth') { for (let k = 0; k < 3; k += 1) bx(mesh, cx - 0.7 + k * 0.16, 0.49, zc - 0.2, 0.14, 0.16, 0.34, [P.clothTeal, P.clothPlum, P.clothGold][k], 0.025, [0, (rnd() - 0.5) * 8, 0]); addSack(mesh, rnd, { x: cx + 0.55, y: 0.4, z: zc - 0.2, s: 0.52 }); }
  else { addBarrel(mesh, rnd, cx + 0.62, zc - 0.16, { r: 0.2, h: 0.42, y0: 0.4 }); addBasket(mesh, rnd, { x: cx - 0.55, y: 0.4, z: zc - 0.18, r: 0.22, h: 0.17, kind: null }); }
}
/** Hanging cloth bolts + banner at the back beam of the clothier stall. */
function clothierHang(mesh, rnd, cx, spec, { ragged = false, half = false } = {}) {
  const cols = [P.clothTeal, P.clothPlum, P.clothRose, P.clothGold, P.clothGreen, P.clothRed];
  for (let k = 0; k < 5; k += 1) {
    if (half && k > 2) continue;
    const x = cx - 1.0 + k * 0.5;
    addBanner(mesh, { x, y: H_BACK - 0.02, z: -0.45 + (k % 2) * 0.06, w: 0.42, h: 0.95 + (k % 3) * 0.18, rotY: 0, col: cols[k], col2: P.clothCream, emblem: false, ragged: ragged ? 0.9 : 0, rows: 4, tilt: 0.04, sway: 0.04 });
  }
}
/** Small hanging sign board from the front beam with a simple painted emblem. */
function stallSign(mesh, rnd, cx, spec, { side = 1, rotZ = 0, swing = 0, drop = 0.02 } = {}) {
  const x = cx + side * (SW - 0.2), y = H_FRONT - 0.16 - drop, z = D + 0.08, B = eulerBasis([swing, 0, rotZ]);
  addBox(mesh, { center: [x, y, z], size: [0.44, 0.32, 0.045], bevel: 0.02, color: vary(P.timber, rnd, 0.05), edgeColor: P.timberLight, basis: eulerBasis([0, 0, rotZ]) });
  addBox(mesh, { center: [x, y + 0.13, z], size: [0.03, 0.15, 0.03], bevel: 0, color: P.iron });
  if (!LOD.simple) {
    addBox(mesh, { center: [x, y, z + 0.026], size: [0.36, 0.24, 0.012], bevel: 0, color: P.canvas, basis: B });
    // emblem: diamond / leaf / loaf
    const hy = spec.goods === 'bread' ? 0.06 : 0.085, wx = spec.goods === 'bread' ? 0.12 : 0.075;
    const pts = [[0, hy], [wx, 0], [0, -hy], [-wx, 0]].map(([dx, dy]) => [x + dx, y + dy, z + 0.036]);
    mesh.quad(pts[0], pts[1], pts[2], pts[3], spec.emblem);
  }
}
/** Full intact stall. */
function fullStall(mesh, rnd, cx, spec, opts = {}) {
  const { tear = null, drop = 1, skipValance = [], broken = false, frame = {}, skirt = true, goods = true, coral = false, clothHang = false, signOpts = {} } = opts;
  stallFrame(mesh, rnd, cx, frame);
  if (drop) stallAwning(mesh, rnd, cx, spec, { tear, drop, skipValance });
  stallCounter(mesh, rnd, cx, spec, { skirt, broken, goods });
  if (clothHang) clothierHang(mesh, rnd, cx, spec);
  stallSign(mesh, rnd, cx, spec, signOpts);
  // ground stock at the stall sides (behind the counter line)
  if (goods) {
    if (spec.goods === 'produce') { addCrate(mesh, rnd, { x: cx - SW - 0.34, y: 0, z: -0.2, w: 0.52, h: 0.46, d: 0.52, rotY: 8 }); addCrate(mesh, rnd, { x: cx - SW - 0.36, y: 0.46, z: -0.2, w: 0.4, h: 0.34, d: 0.4, rotY: -14, open: true, produce: 'veg' }); addSack(mesh, rnd, { x: cx + SW + 0.28, y: 0, z: 0.42, s: 0.9 }); }
    else if (spec.goods === 'cloth') { addCrate(mesh, rnd, { x: cx + SW + 0.32, y: 0, z: -0.25, w: 0.55, h: 0.5, d: 0.55, rotY: -6 }); addSack(mesh, rnd, { x: cx - SW - 0.3, y: 0, z: 0.35, s: 0.85, color: P.clothGold }); }
    else { addBarrel(mesh, rnd, cx - SW - 0.3, -0.15, { r: 0.27, h: 0.68, rot: 0.5 }); addSack(mesh, rnd, { x: cx + SW + 0.26, y: 0, z: 0.38, s: 0.85 }); }
  }
}

// ── STATES ──────────────────────────────────────────────────────────────────────────────────────
function buildIntact() {
  const mesh = new ColourMesh(); const rnd = rng(2201);
  STALLS.forEach((spec, i) => fullStall(mesh, rnd, STALL_X[i], spec, { clothHang: spec.goods === 'cloth' }));
  addLanternBracket(mesh, { x: STALL_X[1] - SW + 0.05, y: H_FRONT - 0.2, z: D + 0.05, dir: 1, reach: 0.4, drop: 0.3 });
  return {
    mesh, height: 3.25,
    colliders: [
      { center: [STALL_X[0], 0.55, 0.25], size: [2.7, 1.1, 1.55], note: 'greengrocer counter + stock' },
      { center: [STALL_X[1], 0.55, 0.25], size: [2.7, 1.1, 1.55], note: 'clothier counter + stock' },
      { center: [STALL_X[2], 0.55, 0.25], size: [2.7, 1.1, 1.55], note: 'baker counter + stock' },
      { center: [STALL_X[0], 1.45, -0.82], size: [2.8, 2.9, 0.32], note: 'greengrocer back frame' },
      { center: [STALL_X[1], 1.45, -0.82], size: [2.8, 2.9, 0.32], note: 'clothier back frame' },
      { center: [STALL_X[2], 1.45, -0.82], size: [2.8, 2.9, 0.32], note: 'baker back frame' },
    ],
  };
}

function buildUnderConstruction() {
  const mesh = new ColourMesh(); const rnd = rng(2202);
  // stall 0: frame + half of its awning already draped (left two thirds), counter frame only
  stallFrame(mesh, rnd, STALL_X[0], {});
  addClothAwning(mesh, { x0: STALL_X[0] - SW - 0.16, x1: STALL_X[0] + 0.45, z0: -D - 0.12, z1: D + 0.2, yBack: H_BACK + 0.1, yFront: H_FRONT + 0.04, stripes: STALLS[0].stripes, nAcross: 12, nDeep: 4, stripeCount: 6, sag: 0.105, sagZ: 0.05, foldAmp: 0.06, folds: 2 });
  for (const [px, pz] of [[-SW, -D], [SW, -D], [-SW, D], [SW, D]]) bx(mesh, STALL_X[0] + px, 0.07, pz, 0.34, 0.14, 0.34, vary(P.stone[1], rnd, 0.07), 0.03);
  addValance(mesh, { x0: STALL_X[0] - SW - 0.16, x1: STALL_X[0] + 0.45, z: D + 0.21, yTop: H_FRONT + 0.02, drop: 0.24, stripes: STALLS[0].stripes, nFlaps: 4, tip: 0.11 });
  stallCounter(mesh, rnd, STALL_X[0], STALLS[0], { skirt: false, goods: false, shelf: false });
  // stall 1: posts + back beam only, leaning side rails against them, pile of striped cloth rolls on the ground
  stallFrame(mesh, rnd, STALL_X[1], { top: false });
  beam(mesh, [STALL_X[1] - SW - 0.1, H_BACK - 0.07, -D], [STALL_X[1] + SW + 0.1, H_BACK - 0.07, -D], 0.09, 0.11, vary(P.timber, rnd, 0.06), [0, 0, 1]);
  beam(mesh, [STALL_X[1] - 0.2, 0.12, -0.5], [STALL_X[1] + SW + 0.1, H_BACK - 0.1, 0.1], 0.085, 0.1, vary(P.timberLight, rnd, 0.07), [0, 1, 0]);
  // diagonal brace across the back pair + a half-built counter frame trestle
  beam(mesh, [STALL_X[1] - SW + 0.08, 0.24, -D], [STALL_X[1] + SW - 0.12, H_BACK - 0.55, -D], 0.06, 0.08, vary(P.timber, rnd, 0.07), [0, 0, 1], 0.014);
  bx(mesh, STALL_X[1] - 0.35, 0.42, 0.35, 1.5, 0.06, 0.24, vary(P.plank, rnd, 0.06), 0.016);
  for (const sx of [-1, 1]) beam(mesh, [STALL_X[1] - 0.35 + sx * 0.6, 0.02, 0.35], [STALL_X[1] - 0.35 + sx * 0.45, 0.4, 0.35], 0.055, 0.07, vary(P.timber, rnd, 0.06), [0, 0, 1], 0.012);
  // stall 2: chalked-out footprint (4 pad stones) + timber stack + trestle
  for (const [px, pz] of [[-SW, -D], [SW, -D], [-SW, D], [SW, D]]) bx(mesh, STALL_X[2] + px, 0.07, pz, 0.34, 0.14, 0.34, vary(P.stone[1], rnd, 0.07), 0.03);
  for (let i = 0; i < 4; i += 1) for (let j = 0; j < 3 - (i > 1 ? 1 : 0); j += 1) {
    beam(mesh, [STALL_X[2] - 0.5 + j * 0.13, 0.08 + i * 0.115, -0.3], [STALL_X[2] + 0.25 + j * 0.13, 0.08 + i * 0.115, 1.4], 0.11, 0.105, vary(i % 2 ? P.timberLight : P.plank, rnd, 0.08), [1, 0, 0], 0.014);
  }
  // cloth rolls (striped) leaning in a bundle + folded cloth on a crate
  const roll = (x0, y0, z0, x1, y1, z1, stripes, r) => {
    const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 0.42));
    for (let s = 0; s < n; s += 1) {
      const t0 = s / n, t1 = (s + 1) / n;
      addTube(mesh, { points: [[lerp(x0, x1, t0), lerp(y0, y1, t0), lerp(z0, z1, t0)], [lerp(x0, x1, t1), lerp(y0, y1, t1), lerp(z0, z1, t1)]], radii: r, sides: 6, color: stripes[s % stripes.length], cap: s === 0 || s === n - 1 });
    }
  };
  roll(-2.0, 0.12, -0.4, -1.1, 0.14, 0.55, STALLS[1].stripes, 0.12);
  roll(-1.95, 0.12, -0.55, -1.2, 0.13, 0.3, STALLS[2].stripes, 0.115);
  roll(-1.9, 0.33, -0.45, -1.15, 0.34, 0.35, STALLS[0].stripes, 0.11);
  roll(0.2, 0.12, 1.25, 1.45, 0.13, 1.5, STALLS[0].stripes, 0.125);
  // crate with folded cloth, bucket of nails, mallet, sawhorse
  addCrate(mesh, rnd, { x: -0.25, y: 0, z: 1.45, w: 0.56, h: 0.5, d: 0.56, rotY: 14 });
  for (let k = 0; k < 3; k += 1) bx(mesh, -0.25, 0.53 + k * 0.055, 1.45, 0.42, 0.05, 0.34, [P.clothRed, P.clothGold, P.clothBlue][k], 0.02, [0, 14 + k * 4, 0]);
  bx(mesh, 2.0, 0.72, 1.35, 1.2, 0.07, 0.24, vary(P.plankPale, rnd, 0.06), 0.018, [0, -10, 0]);
  for (const s of [-1, 1]) beam(mesh, [2.0 + s * 0.45, 0.02, 1.42], [2.0 + s * 0.32, 0.72, 1.32], 0.06, 0.075, vary(P.timber, rnd, 0.06), [0, 0, 1]);
  addBarrel(mesh, rnd, 3.2, 1.0, { r: 0.26, h: 0.62, rot: 0.3 });
  addSack(mesh, rnd, { x: 4.3, y: 0, z: 0.9, s: 0.85 });
  // more site dressing: straw bales, folded cloth bolts on a second crate, striped cloth draped over the sawhorse, chalk pad stones
  addBale(mesh, rnd, { x: 4.25, y: 0, z: -0.35, rotY: 84, w: 0.86, h: 0.46, d: 0.52 });
  addBale(mesh, rnd, { x: 4.3, y: 0.46, z: -0.32, rotY: 78, w: 0.8, h: 0.42, d: 0.5 });
  addCrate(mesh, rnd, { x: 1.95, y: 0, z: 0.75, w: 0.56, h: 0.5, d: 0.56, rotY: -8, color: P.plankPale });
  for (let k = 0; k < 4; k += 1) bx(mesh, 1.95, 0.545 + k * 0.05, 0.75, 0.44 - (k % 2) * 0.06, 0.05, 0.36, STALLS[(k + 1) % 3].stripes[(k * 2) % 6], 0.02, [0, -8 + k * 6, 0]);
  addClothAwning(mesh, { x0: 1.45, x1: 2.55, z0: 1.22, z1: 1.5, yBack: 0.74, yFront: 0.5, stripes: STALLS[2].stripes, nAcross: 6, nDeep: 2, stripeCount: 6, sag: 0.04, sagZ: 0.02, foldAmp: 0.035, folds: 1 });
  for (const [px, pz] of [[-SW, -D], [SW, -D], [-SW, D], [SW, D]]) bx(mesh, STALL_X[1] + px, 0.07, pz, 0.34, 0.14, 0.34, vary(P.stone[1], rnd, 0.07), 0.03);
  addSack(mesh, rnd, { x: -4.25, y: 0, z: -0.45, s: 0.88, rotY: 18 });
  addSack(mesh, rnd, { x: -4.3, y: 0, z: -0.1, s: 0.8, rotY: -24, lying: true });
  addLantern(mesh, STALL_X[0] + SW - 0.05, 1.65, -D + 0.12, { glow: true });
  return {
    mesh, height: 3.0,
    colliders: [
      { center: [STALL_X[0], 1.4, 0], size: [2.9, 2.8, 1.9], note: 'stall 0 frame + half awning' },
      { center: [STALL_X[1], 1.4, -D], size: [2.9, 2.8, 0.3], note: 'stall 1 posts + back beam' },
      { center: [STALL_X[2], 0.4, 0.5], size: [1.4, 0.8, 2.0], note: 'stall 2 timber stack' },
      { center: [0.6, 0.3, 1.45], size: [2.2, 0.6, 0.7], note: 'cloth rolls + crate' },
    ],
  };
}

function buildDamaged() {
  const mesh = new ColourMesh(); const rnd = rng(2203);
  // stall 0 greengrocer: awning torn on the right, one front post leaning, crates tipped
  fullStall(mesh, rnd, STALL_X[0], STALLS[0], {
    tear: (u, v) => u > 0.55 && hash3(u * 19, v * 11, 2.1) > 0.2 - (u - 0.55) * 1.3, skipValance: [4, 5, 6],
    frame: { lean: [0, 0, 10, 5], hScale: [1, 1, 1, 0.86] }, broken: true, signOpts: { rotZ: 22, swing: 6 },
  });
  addCrate(mesh, rnd, { x: STALL_X[0] - 0.4, y: 0.34, z: 1.35, w: 0.52, h: 0.26, d: 0.48, rotY: -24, darken: 0.15 });
  addProduceHeap(mesh, rnd, { x: STALL_X[0] + 0.5, y: 0.02, z: 1.25, w: 1.1, d: 0.5, kind: 'veg', count: 12, level: 0.03 });
  addBasket(mesh, rnd, { x: STALL_X[0] + 1.1, y: 0.16, z: 1.15, r: 0.25, h: 0.2, kind: 'veg', count: 4 });
  // stall 1 clothier: hanging cloths ragged + partly dropped, awning hole in the middle, table front collapsed
  fullStall(mesh, rnd, STALL_X[1], STALLS[1], {
    tear: (u, v) => (u > 0.3 && u < 0.72 && v > 0.15 && hash3(u * 13, v * 17, 5.5) > 0.15) || u < 0.14, skipValance: [0, 2, 3],
    frame: { lean: [0, 0, 0, 7] }, broken: true, clothHang: false, signOpts: { rotZ: -32, swing: 4, drop: 0.12 },
  });
  clothierHang(mesh, rnd, STALL_X[1], STALLS[1], { ragged: true, half: true });
  for (let k = 0; k < 3; k += 1) addBanner(mesh, { x: STALL_X[1] + 0.1 + k * 0.38, y: 1.15, z: 0.9 + k * 0.07, w: 0.4, h: 0.75 + k * 0.1, rotY: 64 - k * 9, col: [P.clothTeal, P.clothPlum, P.clothGold][k], col2: P.clothCream, emblem: false, ragged: 0.8, rows: 3, tilt: 0.05 });
  // stall 2 baker: awning front-right corner fallen, baskets tipped, bread on the ground, lantern hanging low
  fullStall(mesh, rnd, STALL_X[2], STALLS[2], {
    tear: (u, v) => u > 0.68 && v > 0.35 - (u - 0.68) * 0.7, skipValance: [5, 6], frame: { lean: [0, 6, 0, 9], hScale: [1, 0.9, 1, 0.8] }, broken: true, signOpts: { rotZ: 16, swing: 8 },
  });
  addProduceHeap(mesh, rnd, { x: STALL_X[2] - 0.1, y: 0.02, z: 1.15, w: 1.3, d: 0.55, kind: 'bread', count: 9, level: 0.03 });
  addBasket(mesh, rnd, { x: STALL_X[2] + 0.75, y: 0.2, z: 1.25, r: 0.26, h: 0.2, kind: 'bread', count: 4, handle: false });
  addBarrel(mesh, rnd, STALL_X[2] - SW - 0.35, 0.35, { r: 0.27, h: 0.7, rot: 1.2, broken: true, y0: 0 });
  addRubblePile(mesh, rnd, { cx: STALL_X[1] - 0.6, cz: 1.15, rx: 0.7, rz: 0.45, count: 5, yMax: 0.2, big: 0.24, small: 0.1, darken: 0.35, wood: 1 });
  addAshMound(mesh, rnd, { cx: STALL_X[0] + 0.9, cz: 1.0, rx: 0.7, rz: 0.45, h: 0.06 });
  return {
    mesh, height: 3.15,
    colliders: [
      { center: [STALL_X[0], 0.5, 0.3], size: [2.7, 1.0, 1.5], note: 'greengrocer counter (damaged)' },
      { center: [STALL_X[1], 0.5, 0.3], size: [2.7, 1.0, 1.5], note: 'clothier collapsed counter' },
      { center: [STALL_X[2], 0.5, 0.3], size: [2.7, 1.0, 1.5], note: 'baker counter (damaged)' },
      { center: [STALL_X[0], 1.45, -0.82], size: [2.8, 2.9, 0.32], note: 'greengrocer back frame' },
      { center: [STALL_X[1], 1.45, -0.82], size: [2.8, 2.9, 0.32], note: 'clothier back frame' },
      { center: [STALL_X[2], 1.45, -0.82], size: [2.8, 2.9, 0.32], note: 'baker back frame' },
    ],
  };
}

function buildDestroyed() {
  const mesh = new ColourMesh(); const rnd = rng(2204);
  const charC = () => mixc(vary(P.timberDark, rnd, 0.1), P.char, 0.7);
  // charred post stubs per stall (heights vary)
  const stubs = [[1.25, 0.7, 0.5, 0.9], [1.7, 0.45, 1.05, 0.6], [0.95, 1.35, 0.55, 0.8]];
  STALL_X.forEach((cx, i) => {
    const hs = stubs[i];
    [[-SW, -D], [SW, -D], [-SW, D], [SW, D]].forEach(([px, pz], k) => {
      const h = hs[k], lean = [(rnd() - 0.5) * 14, 0, (rnd() - 0.5) * 12];
      bx(mesh, cx + px, h / 2, pz, 0.115, h, 0.115, charC(), 0.022, lean);
      addBlob(mesh, { center: [cx + px, h + 0.03, pz], radii: [0.075, 0.12, 0.075], seg: 5, rings: 3, color: P.charMid });
    });
  });
  // collapsed counters: tilted charred plank slabs + legs sticking out
  const slab = (cx, rot, colDark = 0.5) => {
    for (let k = 0; k < 3; k += 1) addBox(mesh, { center: [cx + (rnd() - 0.5) * 0.2, 0.16 + k * 0.05, 0.25 + (rnd() - 0.5) * 0.3], size: [2.4 - k * 0.3, 0.07, 0.25], bevel: 0.016, color: mixc(vary(k % 2 ? P.plank : P.plankPale, rnd, 0.08), P.char, colDark + rnd() * 0.2), basis: eulerBasis([(rnd() - 0.5) * 18, rot + k * 9 - 8, (rnd() - 0.5) * 14]) });
    beam(mesh, [cx - 1.0, 0.04, 0.1], [cx - 0.4, 0.72, 0.55], 0.09, 0.09, charC());
    beam(mesh, [cx + 0.9, 0.04, 0.5], [cx + 0.5, 0.46, 0.05], 0.09, 0.09, charC());
  };
  slab(STALL_X[0], 14, 0.35); slab(STALL_X[1], -22, 0.55); slab(STALL_X[2], 6, 0.5);
  // fallen beams / rails
  beam(mesh, [STALL_X[0] - 1.5, 0.1, -0.7], [STALL_X[0] + 1.2, 0.32, 0.9], 0.09, 0.1, charC());
  beam(mesh, [STALL_X[1] - 1.6, 0.3, -0.8], [STALL_X[1] + 1.4, 0.09, 0.3], 0.09, 0.1, charC());
  beam(mesh, [STALL_X[2] - 1.3, 0.08, 0.4], [STALL_X[2] + 1.0, 0.24, -0.9], 0.09, 0.1, charC());
  beam(mesh, [STALL_X[1] - 0.6, 0.5, -1.2], [STALL_X[1] + 0.9, 1.2, -0.6], 0.085, 0.1, charC());
  // torn awnings on the ground: folded, wrinkled cloth patches in original stripe colours, darkened
  // with soot; lifted clear of the ash mound (no z-fighting) with a crumpled second layer on top
  const rag = (cx, cz, stripeSet, w, d, seed, colShift = 0.35, lift = 0) => {
    const yb = 0.21 + lift, yf = 0.155 + lift;
    const shade = 0.68 - colShift * 0.26;
    addClothAwning(mesh, { x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2, z1: cz + d / 2, yBack: yb, yFront: yf, stripes: stripeSet, nAcross: 12, nDeep: 4, stripeCount: 6, sag: 0.055, sagZ: 0.03, foldAmp: 0.06, folds: 2, shade, tear: (u, v) => hash3(u * 17 + seed, v * 13 + seed, 3.1) > 0.44, botMul: 0.56 });
    // crumpled fold-over flap (smaller, darker, higher) + a rolled hem ridge
    addClothAwning(mesh, { x0: cx - w * 0.32 + 0.1, x1: cx + w * 0.28, z0: cz - d * 0.3 - 0.05, z1: cz + d * 0.26, yBack: yb + 0.055, yFront: yf + 0.045, stripes: stripeSet, nAcross: 6, nDeep: 2, stripeCount: 6, sag: 0.035, sagZ: 0.02, foldAmp: 0.075, folds: 1, shade: shade * 0.88, tear: (u, v) => hash3(u * 21 + seed + 2.7, v * 15 + seed, 5.3) > 0.36, botMul: 0.5 });
    addTube(mesh, { points: [[cx - w * 0.3, yb + 0.05, cz - d * 0.28], [cx + w * 0.16, yb + 0.035, cz + d * 0.04], [cx + w * 0.3, yb + 0.025, cz + d * 0.12]], radii: [0.055, 0.045, 0.03], sides: 5, color: scalec(stripeSet[seed > 4 ? 1 : 0], shade * 0.85) });
  };
  rag(STALL_X[0] + 0.1, 1.15, STALLS[0].stripes, 2.3, 1.25, 1.3, 0.5);
  rag(STALL_X[1] - 0.4, 1.25, STALLS[1].stripes, 2.0, 1.3, 4.7, 0.3);
  rag(STALL_X[1] + 0.8, -0.45, STALLS[1].stripes, 1.2, 1.8, 8.9, 0.4);
  rag(STALL_X[2] - 0.2, 1.2, STALLS[2].stripes, 2.2, 1.2, 6.1, 0.45);
  // torn banners draped over debris
  for (let k = 0; k < 4; k += 1) addBanner(mesh, { x: STALL_X[1] + 0.6 + k * 0.3, y: 0.42 - k * 0.04, z: 0.15 + k * 0.28, w: 0.38, h: 0.62, rotY: 100 - k * 26, col: [P.clothTeal, P.clothPlum, P.clothRose, P.clothGold][k], col2: P.clothCream, emblem: false, ragged: 0.9, rows: 2, tilt: 0.32, sway: 0.03 });
  // scattered goods: produce, bread, cloth rolls, baskets, sacks, barrel
  addProduceHeap(mesh, rnd, { x: STALL_X[0] + 0.3, y: 0.0, z: 1.05, w: 1.5, d: 0.8, kind: 'veg', count: 14, level: 0.03 });
  addProduceHeap(mesh, rnd, { x: STALL_X[2] - 0.2, y: 0.0, z: 1.0, w: 1.4, d: 0.75, kind: 'bread', count: 11, level: 0.03 });
  addBasket(mesh, rnd, { x: STALL_X[0] - 0.9, y: 0.15, z: -0.25, r: 0.26, h: 0.2, kind: 'veg', count: 4, handle: false });
  addBasket(mesh, rnd, { x: STALL_X[2] + 0.95, y: 0.12, z: 0.4, r: 0.25, h: 0.2, kind: null, handle: false });
  addTube(mesh, { points: [[STALL_X[1] + 0.3, 0.11, -0.3], [STALL_X[1] - 0.25, 0.11, 0.75]], radii: 0.115, sides: 7, color: P.clothTeal });
  addTube(mesh, { points: [[STALL_X[1] + 0.7, 0.11, 0.9], [STALL_X[1] + 0.1, 0.11, 1.5]], radii: 0.11, sides: 7, color: P.clothPlum });
  addSack(mesh, rnd, { x: STALL_X[0] - 1.7, y: 0, z: 0.6, s: 0.85, lying: true, rotY: 30, darken: 0.35 });
  addSack(mesh, rnd, { x: STALL_X[2] + 1.65, y: 0, z: -0.2, s: 0.8, color: P.clothGold, darken: 0.4 });
  addBarrel(mesh, rnd, STALL_X[0] - SW - 0.3, -0.2, { r: 0.27, h: 0.45, broken: true, stave: mixc(P.timberDark, P.char, 0.4), rot: 0.4 });
  addBarrel(mesh, rnd, STALL_X[2] - SW - 0.25, 0.1, { r: 0.27, h: 0.65, broken: true, stave: mixc(P.timberDark, P.char, 0.45), rot: 1.0 });
  // ash + rubble along the row, fallen sign + lantern
  addAshMound(mesh, rnd, { cx: 0, cz: 0.2, rx: 4.6, rz: 1.1, h: 0.1 });
  addRubblePile(mesh, rnd, { cx: STALL_X[0] + 0.2, cz: 0.1, rx: 1.4, rz: 1.0, count: 9, yMax: 0.4, big: 0.3, small: 0.11, darken: 0.5, wood: 3 });
  addRubblePile(mesh, rnd, { cx: STALL_X[1] + 0.3, cz: -0.2, rx: 1.4, rz: 1.0, count: 9, yMax: 0.45, big: 0.32, small: 0.11, darken: 0.55, wood: 4 });
  addRubblePile(mesh, rnd, { cx: STALL_X[2] - 0.2, cz: 0.2, rx: 1.4, rz: 1.0, count: 8, yMax: 0.4, big: 0.3, small: 0.11, darken: 0.5, wood: 3 });
  bx(mesh, STALL_X[2] + 1.2, 0.06, 1.6, 0.44, 0.05, 0.32, mixc(P.timber, P.char, 0.3), 0.02, [4, 24, 0]);
  bx(mesh, STALL_X[1] + 0.4, 0.09, 1.55, 0.2, 0.2, 0.2, P.iron, 0.025, [12, 20, 8]);
  return {
    mesh, height: 2.0,
    colliders: [
      { center: [STALL_X[0], 0.4, 0.3], size: [2.7, 0.8, 1.7], note: 'greengrocer broken counter + debris' },
      { center: [STALL_X[1], 0.4, 0.3], size: [2.7, 0.8, 1.7], note: 'clothier broken counter + debris' },
      { center: [STALL_X[2], 0.4, 0.3], size: [2.7, 0.8, 1.7], note: 'baker broken counter + debris' },
      { center: [STALL_X[1], 0.5, -0.85], size: [2.8, 1.0, 0.4], note: 'fallen back beams' },
    ],
  };
}

writeAsset({
  assetId: ASSET_ID, title: 'Market stalls row (greengrocer, clothier, baker)', kind: 'market_set', rootBase: 'MarketStalls',
  footprint: { width: 10.3, depth: 2.6, note: 'three 2.84 m stalls in a row at x = -3.15, 0, +3.15; awning z -1.09..+1.26, side stock to x ±5.2; intact bounds 10.29 x 2.56' },
  doorDirection: '+Z', doorClearance: { note: 'no door: customers stand on the +Z side of the counters; back frames block from behind; 0.3 m gaps between stalls are not walk-through' },
  regionTag: 'temperate_village', lod1Begin: 45.0,
  paletteNote: 'three colour identities: green/cream + gold (greengrocer), crimson/gold/cream + teal/plum/rose hanging cloths (clothier), blue/cream + rose (baker); warm timber, wicker, burlap',
  statesNote: 'combined market row asset (3 stalls). intact: all stalls dressed. under_construction: stall 0 frame + half awning + bare counter, stall 1 posts + back beam, stall 2 pad stones + timber stack, cloth rolls on ground. damaged: torn/fallen awnings, leaning posts, broken counters, goods on the ground. destroyed: charred post stubs, collapsed counters, torn striped cloths + banners on the ground, scattered produce/bread, ash + rubble.',
  states: [['under_construction', buildUnderConstruction], ['intact', buildIntact], ['damaged', buildDamaged], ['destroyed', buildDestroyed]],
});
