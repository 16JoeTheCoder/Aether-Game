#!/usr/bin/env node
// build_gate.mjs - Pair C "Faith & defence": gatehouse + separate gate leaf (2 assets).
//   gate_house : 6.0 m wide (x -3..3) x 3.0 m deep (z -1.5..1.5), pivot ground centre, passage runs along Z,
//                walkable opening x -1.05..1.05, height 2.95 (lintel underside). 4 states.
//   gate_leaf  : 2.4 m x 3.0 m x 0.14 m plank gate leaf, pivot ground centre, hinge edge at -X. 4 states.
//
//   Usage: node assets/tools/asset-pipeline/pairs/c2-defence/build_gate.mjs [--no-lod] [--stats] [--only house|leaf]
//
// WHERE TO EDIT (Qwen): P/palette + helpers in lib_def.mjs; colours, keystones, portcullis, leaf planks below.
// DO NOT EDIT (DeepSeek math): GATE dimensions, opening clearance, collider arrays, finalizeAsset calls.
import {
  P, LOD1, mark, finalizeAsset, addLathe, addDiamond, addStone, addStoneRing, addRubblePile, addFallenBeam,
  addBanner, addLantern, addShield, addBarrel, addCrate, addSack, kitColor, scorchAt,
  ColourMesh, addBox, addBeam, addSpike, addBlob,
  hex, mixc, scalec, hash3, rng, eulerBasis, vadd, vsub, vmul, vlen, smooth, clamp01, vary, pick,
} from './lib_def.mjs';

const ONLY = (() => { const i = process.argv.indexOf('--only'); return i > 0 ? process.argv[i + 1] : null; })();
const G = { halfW: 3.0, halfD: 1.5, pierIn: 1.2, pierH: 4.2, courses: 7, courseH: 0.6, lintelY: 3.15, clearance: 2.95, merlonTop: 4.86, leafW: 2.4, leafH: 3.0, leafT: 0.14 };
const ch = (s, k) => s.charCodeAt(k % s.length);

// ---------------------------------------------------------------- gatehouse helpers
/** One pier (x pierIn..halfW or -halfW..-pierIn, z -halfD..halfD). sgn = +1 right, -1 left. */
function pier(mesh, rnd, sgn, { y0 = 0, courses = G.courses, courseH = G.courseH, skip = null, darken = 0, faces = ['front', 'back', 'outer', 'inner'], blockMin = 1.0, blockMax = 1.5, depth = 0.28, protrude = 0.055, coreH = null } = {}) {
  const off = sgn * (G.pierIn + G.halfW) / 2;            // +-2.1
  const lenX = G.halfW - G.pierIn;                        // 1.8
  const wrap = 0.05;
  const all = [
    { name: 'front', axis: 'x', len: lenX - 2 * wrap, offset: off, fixed: G.halfD - 0.20, out: 1 },
    { name: 'back', axis: 'x', len: lenX - 2 * wrap, offset: off, fixed: -G.halfD + 0.20, out: -1 },
    { name: 'outer', axis: 'z', len: 2 * G.halfD - 2 * wrap, offset: 0, fixed: sgn * (G.halfW - 0.20), out: sgn },
    { name: 'inner', axis: 'z', len: 2 * G.halfD - 2 * wrap, offset: 0, fixed: sgn * (G.pierIn + 0.20), out: -sgn },
  ];
  const sides = all.filter((s) => faces.includes(s.name));
  addStoneRing(mesh, rnd, { sides, y0, courses, courseH, depth, protrude, blockMin, blockMax, wrap, darken, skip, coreH });
}
/** One course of blocks across the top of the opening on a face (z = +-halfD outward). */
function lintelFace(mesh, rnd, { sgn, y0 = G.lintelY, courses = 2, courseH = 0.52, skip = null, darken = 0 }) {
  const z = sgn * (G.halfD - 0.20);
  addStoneRing(mesh, rnd, {
    sides: [{ name: 'lintel', axis: 'x', len: 2 * G.pierIn - 2 * 0.05, offset: 0, fixed: z, out: sgn }],
    y0, courses, courseH, depth: 0.28, protrude: 0.055, blockMin: 0.62, blockMax: 0.95, wrap: 0.05, darken,
    skip: (s, a, c) => (skip ? skip(a, c) : false),
  });
}
/** Relieving arch of pale wedge voussoirs + raised keystone on a gate face (over the flat lintel course). */
function archFace(mesh, rnd, { sgn = 1, skip = null, darken = 0, ySpring = G.lintelY + 0.02, rise = 0.9 } = {}) {
  const halfSpan = G.pierIn;                     // 1.2
  const R = (halfSpan * halfSpan + rise * rise) / (2 * rise);
  const yc = ySpring + rise - R;
  const ths = Math.asin(halfSpan / R);
  const N = 7;
  const zf = sgn * (G.halfD - 0.20 + 0.045);
  for (let i = 0; i < N; i += 1) {
    if (skip && skip(i, N)) continue;
    const th = -ths + ((i + 0.5) / N) * 2 * ths;
    const len = R * (2 * ths / N) * 0.9;
    const keystone = i === (N - 1) / 2;
    const rr = keystone ? 0.36 : 0.25;
    const radial = keystone ? 0.62 : 0.42;
    const px = (R - rr) * Math.sin(th), py = yc + (R - rr) * Math.cos(th);
    const ex = [Math.cos(th), -Math.sin(th), 0], ey = [Math.sin(th), Math.cos(th), 0], ez = [0, 0, 1];
    const hv = hash3(i * 2.3 + sgn, 1.7, 4.1);
    let c = mixc(P.stoneLight, P.stone[2], 0.25 + 0.4 * hv);
    if (keystone) c = mixc(P.stoneLight, P.stone[1], 0.25);
    c = mixc(scalec(c, 0.9 + 0.2 * hv), P.char, darken * (keystone ? 0.5 : 0.9));
    addBox(mesh, { center: [px, py, zf + (keystone ? sgn * 0.05 : 0)], size: [len, radial, keystone ? 0.42 : 0.32], bevel: 0.032, color: ({ axis, s: sg }) => (axis === 1 ? scalec(c, sg > 0 ? 1.1 : 0.72) : c), edgeColor: scalec(c, 1.22), basis: [ex, ey, ez] });
  }
  // carved keystone boss on the raised keystone
  if (!LOD1) {
    const kx = 0, ky = yc + R - 0.36;
    addBox(mesh, { center: [kx, ky, zf + sgn * 0.075], size: [0.16, 0.24, 0.12], bevel: 0.022, color: mixc(P.stoneLight, P.clothGold, 0.3), edgeColor: P.stoneLight, basis: eulerBasis([0, 0, 45]) });
  }
}
/** Solid masonry plug closing the top of a hollow pier stump + loose cap stones. */
function pierPlug(mesh, rnd, sgn, y, { darken = 0.35, capStones = 3 } = {}) {
  const cx = sgn * (G.pierIn + G.halfW) / 2;
  const cc = mixc(mixc(P.stone[1], P.stone[3], 0.45), P.char, darken * 0.55);
  addBox(mesh, { center: [cx, y, 0], size: [1.44, 0.16, 2.34], bevel: 0, color: cc });
  addBox(mesh, { center: [cx, y + 0.09, 0], size: [1.3, 0.1, 2.1], bevel: 0, color: mixc(cc, P.mortar, 0.5) });
  if (!LOD1) for (let i = 0; i < capStones; i += 1) {
    addStone(mesh, rnd, { center: [cx + (rnd() - 0.5) * 0.7, y + 0.2 + rnd() * 0.12, (rnd() - 0.5) * 1.6], size: [0.56 + rnd() * 0.2, 0.26 + rnd() * 0.12, 0.44 + rnd() * 0.16], rotY: rnd() * 180, tiltX: (rnd() - 0.5) * 26, tiltZ: (rnd() - 0.5) * 26, darken: darken + 0.1 });
  }
}
/** Crenellation merlons along X on the front (+halfD) / back (-halfD) parapet. */
function houseMerlons(mesh, rnd, { faces = [1, -1], darken = 0, skip = null, h = 0.62, w = 0.72, y = G.pierH + 0.06, positions = [-2.55, -1.55, -0.52, 0.52, 1.55, 2.55] }) {
  for (const sgn of faces) for (const px of positions) {
    if (skip && skip(px, sgn)) continue;
    const base = rnd() < 0.25 ? mixc(P.stone[3], P.stone[2], 0.5) : P.stone[1];
    const c = mixc(vary(base, rnd, 0.09), P.char, darken);
    const center = [px, y + h / 2, sgn * (G.halfD - 0.27)];
    addBox(mesh, { center, size: [w, h, 0.26], bevel: 0.035, color: c, edgeColor: scalec(c, 1.2) });
    if (!LOD1) addBox(mesh, { center: [px, y + h + 0.045, center[2]], size: [w + 0.08, 0.09, 0.34], bevel: 0.03, color: scalec(c, 1.1), edgeColor: scalec(c, 1.25) });
  }
}
/** Parapet kerb + walkway slab + planks over the whole gatehouse top. */
function houseTop(mesh, rnd, { darken = 0, gaps = [] } = {}) {
  const y = G.pierH;
  const sc = mixc(vary(P.step, rnd, 0.05), P.char, darken);
  for (const [g0, g1] of gaps.length ? gaps : [[-G.halfW, G.halfW]]) {
    const len = g1 - g0, mid = (g0 + g1) / 2;
    addBox(mesh, { center: [mid, y + 0.06, 0], size: [len, 0.12, 2 * G.halfD - 0.5], bevel: 0.025, color: sc, edgeColor: scalec(sc, 1.12) });
    if (!LOD1) {
      const n = Math.max(1, Math.round(len / 1.1));
      for (let i = 0; i < n; i += 1) {
        const pl = len / n - 0.03, pm = g0 + (i + 0.5) * (len / n);
        for (const off of [-0.32, 0.0, 0.32]) addBox(mesh, { center: [pm, y + 0.145, off], size: [pl, 0.045, 0.28], bevel: 0.01, color: mixc(vary(P.timberPale, rnd, 0.08), P.char, darken * 1.2), basis: eulerBasis([0, (rnd() - 0.5) * 1.4, 0]) });
      }
    }
  }
  // parapet kerbs on both faces (merlons sit on them)
  for (const sgn of [1, -1]) {
    if (gaps.length && gaps.every(([a, b]) => Math.abs(a + b) > 0 || b - a > 2.5)) continue;
    addBox(mesh, { center: [0, y + 0.22, sgn * (G.halfD - 0.27)], size: [2 * G.halfW, 0.44, 0.34], bevel: 0.03, color: mixc(vary(P.stone[1], rnd, 0.06), P.char, darken), edgeColor: scalec(P.stone[2], 1.1) });
  }
}
/** Iron portcullis teeth hanging from the lintel (above head height, not a collider). */
function portcullis(mesh, { z = G.halfD - 0.32, y = G.lintelY - 0.02, n = 7, dark = 0, bent = false } = {}) {
  const c = mixc(P.iron, P.char, dark);
  addBeam(mesh, { from: [-1.08, y - 0.06, z], to: [1.08, y - 0.06, z], width: 0.1, height: 0.1, bevel: 0.016, color: c });
  if (!LOD1) addBeam(mesh, { from: [-1.05, y - 0.42, z + 0.01], to: [1.05, y - 0.42, z + 0.01], width: 0.07, height: 0.075, bevel: 0.014, color: mixc(c, P.ironRust, 0.3) });
  for (let i = 0; i < n; i += 1) {
    const x = -1.02 + (i / (n - 1)) * 2.04;
    const bx = bent && i < 3 ? -0.08 * (3 - i) : 0, by = bent && i < 3 ? 0.12 * (3 - i) : 0;
    addSpike(mesh, { at: [x + bx, y - 0.08 - by, z], dir: bent && i < 2 ? [0.55, -0.8, 0] : [0, -1, 0], len: LOD1 ? 0.34 : 0.46, r: 0.05, sides: 4, color: mixc(c, P.ironRust, i % 2 ? 0.25 : 0.08), tipColor: P.ironLight, cap: false });
  }
}
/** Hinge brackets on the inner passage walls at the front. */
function hinges(mesh, { y = [0.55, 2.3], z = [0.75, 1.15] } = {}) {
  if (LOD1) return;
  for (const sx of [-1, 1]) for (const hy of y) for (const hz of z) {
    addBox(mesh, { center: [sx * (G.pierIn - 0.04), hy, hz], size: [0.10, 0.20, 0.12], bevel: 0.02, color: P.iron });
  }
}
/** Flagstone threshold slabs + dark ceiling joists inside the passage. */
function passageDressing(mesh, rnd, { darken = 0, skipZ = [], joists = true } = {}) {
  for (let i = 0; i < 5; i += 1) {
    const z = -1.14 + i * 0.58;
    if (skipZ.some(([a, b]) => z > a && z < b)) continue;
    const c = mixc(vary(pick(P.stone, rnd()), rnd, 0.12), P.char, darken);
    addBox(mesh, { center: [(rnd() - 0.5) * 0.12, 0.045, z], size: [2.28, 0.07, 0.52], bevel: 0.022, color: ({ axis, s: sg }) => (axis === 1 ? scalec(c, sg > 0 ? 1.12 : 0.7) : c), edgeColor: scalec(c, 1.16), basis: eulerBasis([0, (rnd() - 0.5) * 2, 0]) });
  }
  if (!LOD1) for (const z of [-1.05, -0.35, 0.35, 1.05]) {
    const color = mixc(vary(P.timberDark, rnd, 0.08), P.char, 0.2 + darken); // drawn even without joists so the rubble seed does not move
    if (joists) addBox(mesh, { center: [0, G.lintelY - 0.14, z], size: [2.36, 0.16, 0.14], bevel: 0.02, color });
  }
}
function gateDressing(mesh, rnd, { tatter = 0, rightOnly = false, charred = 0, skipBanner = false } = {}) {
  if (!skipBanner) addBanner(mesh, { x: 0, y: G.pierH - 0.02, z: G.halfD + 0.14, w: 1.0, h: 1.12, col: mixc(P.cloth, P.char, charred), trim: P.clothGold, dark: P.clothDark, tatter, emblem: tatter < 0.3 });
  addLantern(mesh, 1.56, 2.5, G.halfD + 0.16, [0, 0, 1]);
  if (!rightOnly) addLantern(mesh, -1.56, 2.5, G.halfD + 0.16, [0, 0, 1]);
  addShield(mesh, { x: 2.1, y: 2.1, z: G.halfD + 0.04, r: 0.44, col: P.clothBlue });
  if (!rightOnly) addShield(mesh, { x: -2.1, y: 2.1, z: G.halfD + 0.04, r: 0.44, col: P.cloth });
  for (const [x, r] of rightOnly ? [[2.35, 0.24]] : [[-2.45, 0.24], [2.45, 0.24]]) {
    const c = vary(rnd() < 0.5 ? P.moss : P.mossLight, rnd, 0.1);
    addBlob(mesh, { center: [x, 0.07, G.halfD + 0.08], radii: [r, 0.07, r * 0.7], seg: 7, rings: 3, color: c, colorFn: (q, n) => scalec(c, 0.82 + 0.3 * clamp01(n[1] * 0.5 + 0.5)) });
  }
}

// ---------------------------------------------------------------- gate_house states
function gateHouseIntact() {
  const mesh = new ColourMesh(); const rnd = rng(601);
  for (const sgn of [-1, 1]) pier(mesh, rnd, sgn);
  mark(mesh, 'piers');
  // passage ceiling + lintel cornice faces + timber lintel beams
  addBox(mesh, { center: [0, (G.lintelY + G.pierH) / 2, 0], size: [2 * G.pierIn, G.pierH - G.lintelY, 2 * G.halfD - 0.3], bevel: 0, color: scalec(P.mortar, 0.85) });
  for (const sgn of [1, -1]) lintelFace(mesh, rnd, { sgn });
  for (const sgn of [1, -1]) archFace(mesh, rnd, { sgn });
  passageDressing(mesh, rnd, {});
  mark(mesh, 'lintel');
  for (const sgn of [1, -1]) {
    addBeam(mesh, { from: [-G.pierIn - 0.12, G.clearance + 0.10, sgn * (G.halfD - 0.14)], to: [G.pierIn + 0.12, G.clearance + 0.10, sgn * (G.halfD - 0.14)], width: 0.22, height: 0.20, bevel: 0.026, color: P.timberDark });
  }
  // corbel stones in the top corners of the opening
  if (!LOD1) for (const sx of [-1, 1]) for (const sz of [-1, 1]) addBox(mesh, { center: [sx * (G.pierIn - 0.12), G.clearance + 0.02, sz * (G.halfD - 0.18)], size: [0.3, 0.26, 0.34], bevel: 0.03, color: vary(P.stone[2], rnd, 0.06), edgeColor: scalec(P.stone[2], 1.15) });
  portcullis(mesh); hinges(mesh);
  mark(mesh, 'portcullis+hinges');
  houseTop(mesh, rnd, {});
  houseMerlons(mesh, rnd, {});
  mark(mesh, 'top+merlons');
  gateDressing(mesh, rnd, {});
  mark(mesh, 'dressing');
  return {
    mesh,
    colliders: [
      { center: [-2.13, 2.1, 0], size: [1.74, 4.2, 3.0] },
      { center: [2.13, 2.1, 0], size: [1.74, 4.2, 3.0] },
      { center: [0, 3.68, 0], size: [2.52, 1.05, 3.0] },
    ],
    meta: { door_clearance: { x_min: -1.2, x_max: 1.2, z_from: -1.5, z_to: 1.5, height: 2.95, walkable: true, note: 'passage runs along Z; colliders leave x -1.26..1.26 clear under the 3.15 m lintel' } },
  };
}

function gateHouseUnderConstruction() {
  const mesh = new ColourMesh(); const rnd = rng(602);
  pier(mesh, rnd, 1, { courses: 4 });
  pier(mesh, rnd, -1, { courses: 3, skip: (s, a, c) => c === 2 && s !== 'front' && hash3(a * 2.4, 3.1, ch(s, 1)) < 0.3 });
  pierPlug(mesh, rnd, 1, 2.32, { darken: 0.15, capStones: 1 });
  pierPlug(mesh, rnd, -1, 1.74, { darken: 0.18, capStones: 2 });
  // shoring frame in the opening + ramps of stone/planks
  const tc = vary(P.timberGrey, rnd, 0.06);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) addBox(mesh, { center: [sx * 1.02, 1.5, sz * 1.05], size: [0.13, 3.0, 0.13], bevel: 0.02, color: vary(tc, rnd, 0.06) });
  for (const sz of [-1, 1]) addBeam(mesh, { from: [-1.12, 2.72, sz * 1.05], to: [1.12, 2.72, sz * 1.05], width: 0.12, height: 0.14, bevel: 0.02, color: tc });
  addBeam(mesh, { from: [-1.02, 0.1, 1.05], to: [-1.02, 2.6, -1.05], width: 0.1, height: 0.1, bevel: 0.016, color: tc });
  addBeam(mesh, { from: [1.02, 0.1, -1.05], to: [1.02, 2.6, 1.05], width: 0.1, height: 0.1, bevel: 0.016, color: tc });
  // scaffolding on the front-right pier
  for (const px of [1.5, 2.85]) { addBox(mesh, { center: [px, 1.7, G.halfD + 0.52], size: [0.11, 3.4, 0.11], bevel: 0.018, color: tc }); }
  for (const y of [1.2, 2.3, 3.3]) addBeam(mesh, { from: [1.4, y, G.halfD + 0.52], to: [2.95, y, G.halfD + 0.52], width: 0.09, height: 0.09, bevel: 0.014, color: tc });
  if (!LOD1) for (let i = 0; i < 3; i += 1) addBox(mesh, { center: [2.18, 2.33, G.halfD + 0.26 + i * 0.26], size: [1.5, 0.05, 0.24], bevel: 0.012, color: vary(P.timberLight, rnd, 0.08) });
  // stone pile + mortar trough + plank pile outside the left pier
  for (let i = 0; i < 6; i += 1) addStone(mesh, rnd, { center: [-2.2 + rnd() * 0.8, 0.13 + (i > 3 ? 0.24 : 0), G.halfD + 0.55 + rnd() * 0.4], size: [0.36 + rnd() * 0.12, 0.24, 0.3 + rnd() * 0.1], rotY: rnd() * 120 });
  addBox(mesh, { center: [-1.75, 0.17, G.halfD + 1.05], size: [0.9, 0.34, 0.5], bevel: 0.03, color: vary(P.timber, rnd, 0.06) });
  addBox(mesh, { center: [-1.75, 0.345, G.halfD + 1.05], size: [0.76, 0.03, 0.38], bevel: 0, color: P.mortar });
  for (let i = 0; i < 4; i += 1) addBox(mesh, { center: [2.4, 0.05 + i * 0.075, -G.halfD - 0.75], size: [1.6, 0.07, 0.3], bevel: 0.014, color: vary(i % 2 ? P.timberPale : P.timberLight, rnd, 0.08), basis: eulerBasis([0, (rnd() - 0.5) * 5, 0]) });
  addBarrel(mesh, rnd, 2.75, G.halfD + 0.95, {});
  mark(mesh, 'piers+shoring+stacks');
  return {
    mesh,
    colliders: [
      { center: [-2.13, 1.2, 0], size: [1.74, 2.4, 3.0] },
      { center: [2.13, 1.6, 0], size: [1.74, 3.2, 3.0] },
      { center: [-1.02, 1.5, 1.05], size: [0.24, 3.0, 0.24] },
      { center: [1.02, 1.5, 1.05], size: [0.24, 3.0, 0.24] },
      { center: [-1.02, 1.5, -1.05], size: [0.24, 3.0, 0.24] },
      { center: [1.02, 1.5, -1.05], size: [0.24, 3.0, 0.24] },
    ],
    meta: { door_clearance: { x_min: -0.9, x_max: 0.9, z_from: -1.5, z_to: 1.5, height: 2.8, walkable: true, note: 'shoring posts stand at x = +-1.02, z = +-1.05; passage between them is 1.8 m wide' } },
  };
}

function gateHouseDamaged() {
  const mesh = new ColourMesh(); const rnd = rng(603);
  const hit = [-1.35, 3.5, 1.2];
  const scorch = scorchAt(hit, 2.6, 0.9);
  // right pier intact, left pier lost its top course partially
  pier(mesh, rnd, 1, { darken: 0.12 });
  pier(mesh, rnd, -1, { darken: 0.2, skip: (s, a, c) => c === 6 && hash3(a * 3.1, 7.7, ch(s, 2)) < 0.55 });
  mark(mesh, 'piers');
  addBox(mesh, { center: [0, (G.lintelY + G.pierH) / 2, 0], size: [2 * G.pierIn, G.pierH - G.lintelY - 0.25, 2 * G.halfD - 0.3], bevel: 0, color: scalec(P.mortar, 0.8) });
  lintelFace(mesh, rnd, { sgn: 1, skip: (a, c) => a < -0.25 && (c >= 1 || a < -0.6) });
  lintelFace(mesh, rnd, { sgn: -1, skip: (a, c) => a < -0.25 && c >= 1 });
  archFace(mesh, rnd, { sgn: 1, darken: 0.12, skip: (i) => i <= 1 || (i === 2 && hash3(i, 3, 1) < 0.5) });
  archFace(mesh, rnd, { sgn: -1, darken: 0.15, skip: (i) => i === 0 || (i === 1 && hash3(i, 7, 1) < 0.45) });
  passageDressing(mesh, rnd, { darken: 0.12, skipZ: [[-1.3, -0.7]] });
  // cracked timber lintel: right half solid, left broken stub charred
  addBeam(mesh, { from: [-0.35, G.clearance + 0.10, G.halfD - 0.14], to: [G.pierIn + 0.14, G.clearance + 0.10, G.halfD - 0.14], width: 0.22, height: 0.20, bevel: 0.026, color: P.timberDark });
  addBeam(mesh, { from: [-(G.pierIn + 0.12), G.clearance + 0.10, G.halfD - 0.14], to: [-0.5, G.clearance + 0.06, G.halfD - 0.14], width: 0.22, height: 0.20, bevel: 0.026, color: mixc(P.timberDark, P.char, 0.65), basisRef: null });
  addBeam(mesh, { from: [-G.pierIn - 0.12, G.clearance + 0.10, -G.halfD + 0.14], to: [G.pierIn + 0.12, G.clearance + 0.10, -G.halfD + 0.14], width: 0.22, height: 0.20, bevel: 0.026, color: P.timberDark });
  // hanging broken corbel + charred stubs
  addBox(mesh, { center: [-(G.pierIn - 0.12), G.clearance + 0.02, G.halfD - 0.18], size: [0.3, 0.26, 0.34], bevel: 0.03, color: mixc(P.stone[2], P.char, 0.4), basis: eulerBasis([0, 12, -14]) });
  for (const [bx, bz, bh] of [[-0.7, G.halfD - 0.3, 0.55], [-0.3, G.halfD - 0.45, 0.35], [-1.0, G.halfD - 0.12, 0.42]]) addBox(mesh, { center: [bx, G.clearance + 0.28 - bh / 2, bz], size: [0.13, bh, 0.13], bevel: 0.02, color: mixc(P.timberDark, P.char, 0.6), basis: eulerBasis([10, 0, -16]) });
  // portcullis: right half only, bent
  portcullis(mesh, { dark: 0.2, bent: true });
  hinges(mesh);
  mark(mesh, 'lintel+portcullis');
  houseTop(mesh, rnd, { darken: 0.32, gaps: [[-G.halfW, 2.95], [-2.95, -2.25], [-1.55, 2.75], [2.75, 2.95]] });
  houseMerlons(mesh, rnd, { darken: 0.28, skip: (px) => px < -0.2 && px > -2.2, positions: [-2.55, -1.55, -0.52, 0.52, 1.55, 2.55] });
  // fallen merlon + rubble on the left front (outside the passage)
  if (!LOD1) addBox(mesh, { center: [-2.0, 0.2, G.halfD + 0.75], size: [0.72, 0.32, 0.26], bevel: 0.035, color: mixc(P.stone[1], P.char, 0.35), basis: eulerBasis([10, 26, 78]) });
  addRubblePile(mesh, rnd, { cx: -2.2, cz: G.halfD + 0.62, rx: 0.8, rz: 0.5, count: 16, yMax: 0.45, big: 0.36, small: 0.12, darken: 0.4 });
  addRubblePile(mesh, rnd, { cx: -2.1, cz: -G.halfD - 0.55, rx: 0.75, rz: 0.45, count: 12, yMax: 0.35, big: 0.32, small: 0.11, darken: 0.4 });
  mark(mesh, 'rubble');
  gateDressing(mesh, rnd, { tatter: 0.5, charred: 0.15 });
  void scorch;
  return {
    mesh,
    colliders: [
      { center: [-2.13, 1.85, 0], size: [1.74, 3.7, 3.0] },
      { center: [2.13, 2.1, 0], size: [1.74, 4.2, 3.0] },
      { center: [0, 3.68, 0], size: [2.52, 1.05, 3.0] },
    ],
    meta: { door_clearance: { x_min: -1.2, x_max: 1.2, z_from: -1.5, z_to: 1.5, height: 2.95, walkable: true, note: 'passage stays clear; left pier collider capped at 3.7 m' } },
  };
}

function gateHouseDestroyed() {
  const mesh = new ColourMesh(); const rnd = rng(604);
  // jagged stumps of both piers (2-3 courses)
  pier(mesh, rnd, 1, { darken: 0.32, courses: 4, coreH: 1.8, skip: (s, a, c) => (c === 3 && !(s === 'front' && a > 0.6) && !(s === 'outer' && a < 0.3)) || (c === 2 && s === 'back' && a < -0.3) });
  pier(mesh, rnd, -1, { darken: 0.36, courses: 4, coreH: 1.2, skip: (s, a, c) => (c >= 2 && !(s === 'front' && a < 0.25 && c === 2)) });
  pierPlug(mesh, rnd, 1, 1.75, { darken: 0.35, capStones: 4 });
  pierPlug(mesh, rnd, -1, 1.15, { darken: 0.4, capStones: 4 });
  passageDressing(mesh, rnd, { darken: 0.35, skipZ: [[-1.3, 0.9]], joists: false });
  // fallen lintel: snapped into two charred pieces across the passage rear (front half stays walkable)
  addFallenBeam(mesh, rnd, [-2.5, 0.2, -1.1], [-0.35, 0.26, -1.22], { color: P.timberDark, darken: 0.62, w: 0.24, h: 0.24 });
  addFallenBeam(mesh, rnd, [0.15, 0.18, -1.2], [2.55, 0.42, -0.7], { color: P.timberDark, darken: 0.55, w: 0.23, h: 0.23 });
  if (!LOD1) {
    addStone(mesh, rnd, { center: [-0.9, 0.2, -0.9], size: [0.8, 0.38, 0.55], rotY: 22, darken: 0.4 });
    addStone(mesh, rnd, { center: [0.2, 0.16, -1.6], size: [0.7, 0.3, 0.5], rotY: -38, darken: 0.4 });
    // snapped lintel splinters + fallen arch voussoirs / keystone outside the front
    for (const [sx2, sy2, sz2, ln2, rz2] of [[-0.25, 0.3, -1.2, 0.5, 0.15], [0.05, 0.24, -1.05, 0.42, -0.3], [2.6, 0.36, -0.6, 0.5, 0.2]]) {
      addBox(mesh, { center: [sx2, sy2, sz2], size: [ln2, 0.14, 0.16], bevel: 0.02, color: mixc(P.charMid, P.char, 0.3), basis: eulerBasis([0, 0, rz2 * 60]) });
    }
    for (const [vx, vy, vz, ry, tx2, tz2] of [[-2.35, 0.16, 2.05, 28, 12, -16], [-1.55, 0.15, 2.2, -34, -8, 10], [0.95, 0.14, 2.05, 64, 8, 14]]) {
      addBox(mesh, { center: [vx, vy, vz], size: [0.4, 0.24, 0.3], bevel: 0.03, color: mixc(mixc(P.stoneLight, P.stone[1], 0.4), P.char, 0.35), basis: eulerBasis([tx2, ry, tz2]) });
    }
  }
  // charred stubs where the lintel met the piers
  for (const [x, y, z, h] of [[-1.25, 1.15, 1.3, 0.8], [1.25, 1.75, 1.3, 0.7], [-1.3, 1.15, -1.3, 0.6], [1.3, 1.75, -1.3, 0.55]]) addBox(mesh, { center: [x, y + h / 2, z], size: [0.15, h, 0.15], bevel: 0.022, color: mixc(P.timberDark, P.char, 0.6), basis: eulerBasis([(rnd() - 0.5) * 24, 0, (rnd() - 0.5) * 24]) });
  addRubblePile(mesh, rnd, { cx: -2.3, cz: 1.9, rx: 1.1, rz: 0.8, count: 18, yMax: 0.55, big: 0.42, small: 0.12, darken: 0.4, chips: 6 });
  addRubblePile(mesh, rnd, { cx: 2.3, cz: -1.9, rx: 1.1, rz: 0.8, count: 18, yMax: 0.55, big: 0.42, small: 0.12, darken: 0.42, chips: 6 });
  addRubblePile(mesh, rnd, { cx: 0, cz: -0.2, rx: 0.9, rz: 0.55, count: 12, yMax: 0.3, big: 0.3, small: 0.1, darken: 0.45 });
  addRubblePile(mesh, rnd, { cx: -1.6, cz: -1.6, rx: 0.8, rz: 0.7, count: 14, yMax: 0.4, big: 0.36, small: 0.11, darken: 0.38 });
  mark(mesh, 'stumps+wreckage');
  // broken banner on the ground
  addBanner(mesh, { x: -1.4, y: 0.12, z: 2.2, rotY: 28, w: 0.95, h: 0.95, col: mixc(P.cloth, P.char, 0.45), trim: mixc(P.clothGold, P.char, 0.35), dark: P.clothDark, tatter: 0.8, emblem: false, clothOnly: true });
  return {
    mesh,
    colliders: [
      { center: [-2.13, 0.85, 0], size: [1.74, 1.7, 3.0] },
      { center: [2.13, 0.95, 0], size: [1.74, 1.9, 3.0] },
      { center: [0.1, 0.28, -1.15], size: [4.6, 0.56, 0.8] },
    ],
    meta: { door_clearance: { x_min: -1.2, x_max: 1.2, z_from: -0.7, z_to: 1.5, height: 2.2, walkable: true, note: 'ruined passage stays walkable across the front half (z -0.7..1.5); rear half blocked by the fallen lintel collider' } },
  };
}

// ---------------------------------------------------------------- gate_leaf states
const LEAF = { w: G.leafW, h: G.leafH, t: G.leafT };
function leafPlank(mesh, rnd, x, y, z, { w = 0.36, h = 2.8, rot = [0, 0, 0], col = null, bevel = 0.022, grain = true } = {}) {
  const base = col ?? mixc(P.timber, rnd() < 0.5 ? P.timberLight : P.timberGrey, 0.38);
  const c = vary(base, rnd, 0.11);
  const b = eulerBasis(rot);
  const tone = ({ axis, s: sg }) => (axis === 1 ? scalec(c, sg > 0 ? 1.1 : 0.7) : c);
  addBox(mesh, { center: [x, y, z], size: [w, h, LEAF.t * 0.72], bevel, color: tone, edgeColor: scalec(c, 1.18), basis: b });
  if (!LOD1 && grain) {
    // grain streaks: one darker lath strip + one pale streak on the face
    const gx = (rnd() - 0.5) * w * 0.35;
    const m = eulerBasis(rot);
    const at = (lx, ly, lz) => [x + m[0][0] * lx + m[1][0] * ly + m[2][0] * lz, y + m[0][1] * lx + m[1][1] * ly + m[2][1] * lz, z + m[0][2] * lx + m[1][2] * ly + m[2][2] * lz];
    const fz = LEAF.t * 0.36 + 0.004;
    addBox(mesh, { center: at(gx, (rnd() - 0.5) * h * 0.05, fz), size: [w * 0.15, h * (0.68 + rnd() * 0.2), 0.012], bevel: 0, color: scalec(c, 0.8), basis: b });
    if (w > 0.34) addBox(mesh, { center: at(-gx * 0.7, (rnd() - 0.5) * h * 0.08, fz - 0.001), size: [w * 0.09, h * (0.42 + rnd() * 0.22), 0.01], bevel: 0, color: mixc(c, P.timberPale, 0.45), basis: b });
  }
}
function leafBands(mesh, rnd, { ys = [0.42, 1.5, 2.58], x0 = -LEAF.w / 2 + 0.08, x1 = LEAF.w / 2 - 0.08, missing = [], z = 0.095, rust = 0.22, hooks = true, darken = 0 } = {}) {
  for (const y of ys) {
    if (missing.includes(y)) continue;
    const segs = 3;
    for (let k = 0; k < segs; k += 1) {
      const a0 = x0 + (k / segs) * (x1 - x0), a1 = x0 + ((k + 1) / segs) * (x1 - x0) + 0.025;
      const hv = hash3(k * 1.7 + y, 2.1, 3.3);
      const c = mixc(mixc(vary(P.iron, rnd, 0.12), P.ironRust, rust * (0.25 + 0.75 * hv)), P.char, darken);
      addBox(mesh, { center: [(a0 + a1) / 2, y, z], size: [a1 - a0, 0.14, 0.046], bevel: 0.012, color: ({ axis, s: sg }) => (axis === 1 ? scalec(c, sg > 0 ? 1.16 : 0.74) : c), edgeColor: scalec(c, 1.3) });
    }
    if (!LOD1) {
      for (let i = 0; i <= 5; i += 1) {
        const rx = x0 + 0.08 + (i / 5) * (x1 - x0 - 0.16);
        addDiamond(mesh, [rx, y, z + 0.033], 0.031, mixc(P.ironLight, P.ironRust, i % 2 ? 0.35 : 0.08));
      }
      if (hooks) for (const [ex2, dir] of [[x0, -1], [x1, 1]]) {
        addBox(mesh, { center: [ex2 + dir * 0.015, y, z - 0.045], size: [0.036, 0.15, 0.13], bevel: 0.01, color: mixc(P.iron, P.ironRust, 0.25) });
      }
    }
  }
}
function leafIntact() {
  const mesh = new ColourMesh(); const rnd = rng(611);
  const n = 6, pw = LEAF.w / n;
  const tones = [P.timber, mixc(P.timber, P.timberLight, 0.4), mixc(P.timber, P.timberGrey, 0.35), mixc(P.timber, P.timberLight, 0.22), mixc(P.timber, P.timberDark, 0.15), mixc(P.timber, P.timberLight, 0.5)];
  for (let i = 0; i < n; i += 1) leafPlank(mesh, rnd, -LEAF.w / 2 + (i + 0.5) * pw, LEAF.h / 2, 0, { w: pw - 0.02, h: LEAF.h, col: tones[i] });
  // horizontal battens + diagonal brace on the back, iron straps on the front
  for (const y of [0.45, 1.5, 2.55]) addBeam(mesh, { from: [-LEAF.w / 2 + 0.06, y, -0.085], to: [LEAF.w / 2 - 0.06, y, -0.085], width: 0.18, height: 0.05, bevel: 0.014, color: mixc(P.timberDark, P.char, 0.2), up: [0, 0, 1] });
  addBeam(mesh, { from: [1.0, 0.5, -0.11], to: [-1.0, 2.5, -0.11], width: 0.16, height: 0.05, bevel: 0.014, color: mixc(P.timberDark, P.char, 0.2), up: [0, 0, 1] });
  leafBands(mesh, rnd, {});
  // vertical edge straps + hinge knuckles on the -X edge
  for (const sx of [-1, 1]) addBox(mesh, { center: [sx * (LEAF.w / 2 - 0.055), LEAF.h / 2, 0.085], size: [0.1, LEAF.h - 0.06, 0.045], bevel: 0.012, color: mixc(P.iron, P.ironRust, 0.15 + (sx > 0 ? 0.2 : 0)) });
  if (!LOD1) for (const hy of [0.42, 1.5, 2.58]) {
    addBox(mesh, { center: [-LEAF.w / 2 - 0.04, hy, 0], size: [0.08, 0.27, 0.09], bevel: 0.016, color: mixc(P.iron, P.ironRust, 0.3) });
    addBox(mesh, { center: [-LEAF.w / 2 - 0.082, hy, 0], size: [0.05, 0.06, 0.05], bevel: 0.01, color: P.iron });
  }
  // knocker: iron mounting plate + boss + heavier 12-segment ring
  const hx = LEAF.w / 2 - 0.27, hy = 1.3, rr = 0.13, zz = 0.15;
  addBox(mesh, { center: [hx, hy + 0.02, 0.108], size: [0.22, 0.3, 0.045], bevel: 0.02, color: mixc(P.ironLight, P.ironRust, 0.2), edgeColor: P.ironLight });
  if (!LOD1) {
    addBlob(mesh, { center: [hx, hy - 0.03, zz - 0.01], radii: [0.05, 0.05, 0.035], seg: 6, rings: 4, color: mixc(P.ironLight, P.ironRust, 0.3) });
    for (let i = 0; i < 12; i += 1) {
      const a0 = (i / 12) * Math.PI * 2, a1 = ((i + 1) / 12) * Math.PI * 2;
      const rc = mixc(P.ironLight, P.ironRust, i % 3 === 0 ? 0.45 : 0.12);
      addBeam(mesh, { from: [hx + Math.cos(a0) * rr, hy - 0.03 + Math.sin(a0) * rr, zz], to: [hx + Math.cos(a1) * rr, hy - 0.03 + Math.sin(a1) * rr, zz], width: 0.045, height: 0.05, bevel: 0.01, color: rc, up: [0, 0, 1] });
    }
  }
  mark(mesh, 'leaf');
  return { mesh, colliders: [{ center: [0, LEAF.h / 2, 0], size: [LEAF.w, LEAF.h, 0.22] }], meta: { closed: true, walkable: false } };
}
function leafUnderConstruction() {
  const mesh = new ColourMesh(); const rnd = rng(612);
  // frame: 2 stiles + 4 rails, 2 planks on the left, 1 on the right
  for (const sx of [-1, 1]) addBox(mesh, { center: [sx * (LEAF.w / 2 - 0.09), LEAF.h / 2, 0], size: [0.17, LEAF.h, 0.15], bevel: 0.022, color: vary(P.timber, rnd, 0.07) });
  for (const y of [0.1, 1.0, 2.0, LEAF.h - 0.1]) addBox(mesh, { center: [0, y, -0.01], size: [LEAF.w - 0.3, 0.16, 0.11], bevel: 0.02, color: vary(P.timberDark, rnd, 0.07) });
  const n = 6, pw = (LEAF.w - 0.34) / n;
  for (const i of [0, 1, 5]) leafPlank(mesh, rnd, -LEAF.w / 2 + 0.17 + (i + 0.5) * pw, LEAF.h / 2, 0.02, { w: pw - 0.018, h: LEAF.h - 0.1, col: mixc(P.timber, P.timberLight, 0.4) });
  // leaning spare planks + saw-horse trestle at the foot
  leafPlank(mesh, rnd, 0.55, 0.5, 0.42, { w: 0.34, h: 2.9, rot: [0, 0, -12], col: P.timberPale, bevel: 0.018 });
  leafPlank(mesh, rnd, 0.95, 0.48, 0.48, { w: 0.34, h: 2.8, rot: [0, 0, -17], col: P.timberLight, bevel: 0.018 });
  addBox(mesh, { center: [-0.4, 0.32, 0.3], size: [1.1, 0.1, 0.24], bevel: 0.02, color: P.timberLight });
  for (const sx of [-0.85, 0.05]) addBox(mesh, { center: [sx, 0.16, 0.3], size: [0.1, 0.32, 0.22], bevel: 0.02, color: P.timberDark });
  if (!LOD1) {
    // mallet, loose iron strap + rivets, shavings on the bench
    addBox(mesh, { center: [-0.72, 0.42, 0.3], size: [0.085, 0.28, 0.085], bevel: 0.012, color: P.timber, basis: eulerBasis([0, 0, 58]) });
    addBox(mesh, { center: [-0.83, 0.48, 0.3], size: [0.2, 0.12, 0.13], bevel: 0.02, color: mixc(P.timberDark, P.char, 0.2), basis: eulerBasis([0, 0, 58]) });
    addBox(mesh, { center: [-0.28, 0.383, 0.31], size: [0.46, 0.032, 0.075], bevel: 0.008, color: mixc(P.iron, P.ironRust, 0.3), basis: eulerBasis([0, 8, 0]) });
    for (let i = 0; i < 4; i += 1) addDiamond(mesh, [-0.45 + i * 0.12, 0.4, 0.36], 0.022, mixc(P.ironLight, P.ironRust, i % 2 ? 0.3 : 0.05));
    for (let i = 0; i < 7; i += 1) {
      addBox(mesh, { center: [-0.95 + i * 0.21, 0.38 + (i % 2) * 0.005, 0.24 + (i % 3) * 0.05], size: [0.14 + rnd() * 0.1, 0.018, 0.03], bevel: 0, color: vary(i % 2 ? P.timberPale : P.cutWood, rnd, 0.1), basis: eulerBasis([0, rnd() * 180, 0]) });
    }
  }
  mark(mesh, 'frame+planks');
  return { mesh, colliders: [{ center: [0, 1.25, 0], size: [LEAF.w, 2.5, 0.34] }], meta: { closed: false, walkable: false, note: 'unfinished leaf blocks the opening' } };
}
function leafDamaged() {
  const mesh = new ColourMesh(); const rnd = rng(613);
  const n = 6, pw = LEAF.w / n;
  // planks 0..3 full, plank 4 snapped half (jagged top), plank 5 gone
  for (let i = 0; i < n; i += 1) {
    const cx = -LEAF.w / 2 + (i + 0.5) * pw;
    if (i <= 3) leafPlank(mesh, rnd, cx, LEAF.h / 2, 0, { w: pw - 0.02, h: LEAF.h, col: mixc(mixc(i % 2 ? P.timber : mixc(P.timber, P.timberLight, 0.3), P.timberGrey, 0.15), P.char, 0.08 + (i === 3 ? 0.22 : 0)) });
    else if (i === 4) {
      leafPlank(mesh, rnd, cx, LEAF.h * 0.62, 0, { w: pw - 0.02, h: LEAF.h * 0.74, col: mixc(P.timber, P.char, 0.28) });
      if (!LOD1) {
        // jagged splinter teeth on the snapped end
        for (const [dx2, hh, tw, rz] of [[-0.07, 0.32, 0.09, 14], [0.02, 0.45, 0.11, -6], [0.09, 0.26, 0.08, -22]]) {
          addBox(mesh, { center: [cx + dx2, LEAF.h * 0.62 + LEAF.h * 0.37 + hh * 0.35, 0.0], size: [tw, hh, LEAF.t * 0.55], bevel: 0.012, color: mixc(P.timber, P.char, 0.32), basis: eulerBasis([0, 0, rz]) });
        }
      }
    }
  }
  for (const y of [0.45, 1.5, 2.55]) addBeam(mesh, { from: [-LEAF.w / 2 + 0.06, y, -0.085], to: [LEAF.w / 2 - 0.06 - (y < 1 ? 0.85 : 0.42), y, -0.085], width: 0.18, height: 0.05, bevel: 0.014, color: mixc(P.timberDark, P.char, 0.28), up: [0, 0, 1] });
  leafBands(mesh, rnd, { missing: [0.42], x1: LEAF.w / 2 - 0.28, rust: 0.35 });
  // torn iron band hanging loose (two bent segments) + dangling rivet
  addBeam(mesh, { from: [0.5, 0.42, 0.12], to: [0.86, 0.28, 0.17], width: 0.14, height: 0.05, bevel: 0.012, color: mixc(P.iron, P.ironRust, 0.35), up: [0, 0, 1] });
  addBeam(mesh, { from: [0.86, 0.28, 0.17], to: [1.02, 0.06, 0.24], width: 0.13, height: 0.045, bevel: 0.012, color: mixc(P.iron, P.ironRust, 0.45), up: [0, 0, 1] });
  if (!LOD1) addDiamond(mesh, [1.0, 0.02, 0.25], 0.03, P.ironLight);
  addBox(mesh, { center: [1.02, 1.2, 0.02], size: [0.05, 1.7, 0.04], bevel: 0.01, color: mixc(P.iron, P.ironRust, 0.3), basis: eulerBasis([0, 0, -8]) });
  addBox(mesh, { center: [0.72, 0.1, 0.4], size: [0.3, 0.06, 0.34], bevel: 0.015, color: mixc(P.timber, P.timberPale, 0.25), basis: eulerBasis([4, 24, 6]) });
  addBox(mesh, { center: [0.42, 0.08, 0.22], size: [0.16, 0.05, 0.6], bevel: 0.012, color: mixc(P.timber, P.char, 0.35), basis: eulerBasis([0, 52, 0]) });
  if (!LOD1) for (let i = 0; i < 6; i += 1) {
    addBox(mesh, { center: [0.48 + i * 0.1, 0.045 + (i % 2) * 0.03, 0.3 + (i % 3) * 0.14], size: [0.16 + (i % 3) * 0.05, 0.028, 0.045], bevel: 0, color: mixc(vary(i % 2 ? P.timberPale : P.timber, rnd, 0.1), P.char, 0.35), basis: eulerBasis([0, i * 37, 0]) });
  }
  mark(mesh, 'leaf');
  return { mesh, colliders: [{ center: [-0.1, LEAF.h / 2, 0], size: [LEAF.w - 0.2, LEAF.h, 0.24] }], meta: { closed: false, walkable: false, note: 'lower-right corner broken away; collider kept for gameplay unless the state is swapped to destroyed' } };
}
function leafDestroyed() {
  const mesh = new ColourMesh(); const rnd = rng(614);
  // fallen broken planks lying flat on the ground (slight tilt, snapped lengths)
  const pieces = [
    [-0.55, 0.06, -0.12, 1.02, 0.34, 8, 88, 4, P.timber],
    [0.36, 0.07, 0.28, 0.84, 0.32, 24, 92, -3, mixc(P.timber, P.timberLight, 0.3)],
    [0.06, 0.06, -0.42, 0.7, 0.3, -32, 86, 2, mixc(P.timber, P.char, 0.3)],
    [-0.86, 0.06, 0.34, 0.56, 0.3, 62, 90, -4, mixc(P.timber, P.timberGrey, 0.25)],
    [0.82, 0.055, -0.38, 0.46, 0.28, -62, 94, 3, mixc(P.timber, P.char, 0.25)],
  ];
  for (const [px, py, pz, ln, pw2, yaw, zr, tilt, col] of pieces) leafPlank(mesh, rnd, px, py, pz, { w: pw2, h: ln, rot: [tilt, yaw, zr], col, bevel: 0.024, grain: false });
  // hinge stub still anchored at the hinge edge + bent strap hanging off it
  addBox(mesh, { center: [-LEAF.w / 2 + 0.06, 0.24, 0], size: [0.15, 0.44, 0.14], bevel: 0.022, color: mixc(P.timberDark, P.char, 0.4), basis: eulerBasis([0, 0, 8]) });
  addBeam(mesh, { from: [-LEAF.w / 2 + 0.06, 0.42, 0.06], to: [-0.72, 0.08, 0.34], width: 0.13, height: 0.045, bevel: 0.012, color: mixc(P.iron, P.ironRust, 0.3), up: [0, 0, 1] });
  // torn iron band + loose rivets + wood shards
  addBeam(mesh, { from: [0.15, 0.06, 0.24], to: [0.98, 0.07, 0.06], width: 0.13, height: 0.045, bevel: 0.012, color: mixc(P.iron, P.ironRust, 0.4), up: [0, 0, 1] });
  addBeam(mesh, { from: [0.35, 0.05, -0.2], to: [-0.25, 0.06, -0.55], width: 0.11, height: 0.04, bevel: 0.01, color: mixc(P.iron, P.ironRust, 0.25), up: [0, 0, 1] });
  if (!LOD1) {
    for (let i = 0; i < 5; i += 1) addDiamond(mesh, [-0.2 + i * 0.22, 0.045, 0.42 - (i % 2) * 0.3], 0.028, mixc(P.ironLight, P.ironRust, i % 2 ? 0.4 : 0.1));
    for (let i = 0; i < 14; i += 1) {
      const px = -1.05 + rnd() * 2.1, pz = -0.62 + rnd() * 1.24;
      addBox(mesh, { center: [px, 0.03 + rnd() * 0.03, pz], size: [0.16 + rnd() * 0.2, 0.024, 0.04 + rnd() * 0.035], bevel: 0, color: mixc(vary(i % 2 ? P.timberPale : P.timberLight, rnd, 0.14), P.char, 0.22 + rnd() * 0.35), basis: eulerBasis([(rnd() - 0.5) * 16, rnd() * 180, (rnd() - 0.5) * 12]) });
    }
  }
  mark(mesh, 'wreck');
  return { mesh, colliders: [{ center: [0, 0.14, 0], size: [2.2, 0.28, 1.2] }], meta: { closed: false, walkable: false, note: 'opening walkable over the debris: top of debris 0.24 m, collider is a low step (game may drop it)' } };
}

// ---------------------------------------------------------------- build
if (ONLY !== 'leaf') {
  await finalizeAsset({
    assetId: 'gate_house', name: 'Gatehouse', kind: 'defence_gate', resDir: 'res://assets/models/pairs/c2-defence/gate_house', budget: 15000, lod1Begin: 55.0,
    generator: 'aether c2-defence build_gate (house)',
    states: [['under_construction', gateHouseUnderConstruction], ['intact', gateHouseIntact], ['damaged', gateHouseDamaged], ['destroyed', gateHouseDestroyed]],
    meta: {
      pair: 'C2 Faith & defence - Wave 1 second half',
      source_pack: 'Medieval Village MegaKit (Quaternius, CC0) + custom bevelled stone geometry',
      pivot: 'ground centre of the 6.0 x 3.0 m gatehouse (x -3..3, z -1.5..1.5)',
      facing: '+Z (front face with banner, shields, lanterns); passage runs along Z (walk through from -Z to +Z)',
      door_direction: '+Z',
      footprint: { width: 6.0, depth: 3.0, width_actual: 6.0, depth_actual: 3.0, note: 'piers x -3..-1.2 and 1.2..3.0; passage x -1.2..1.2; merlons/parapet at z = +-1.23' },
      tile: { module_m: 4.0, snap: 'Piers centre at x = +-2.13 and z = 0, placed by its own 6.0 m footprint centred on the gate opening. Clear 2.5 m of wall-line either side. Straight wall A centre = (5.0, 0, 1.5 + 0.42) etc. Height 4.86 m.', occupancy: 'x -3.0..3.0, z -1.5..1.5, height 4.86 m' },
      region_tag: 'temperate_village',
      material: 'one shared white PBR vertex-colour material (roughness 0.8, metallic 0)',
      opening: { x_min: -1.2, x_max: 1.2, z_from: -1.5, z_to: 1.5, clear_height: 2.95, lintel_underside_y: 3.15, portcullis_tooth_bottom_y: 2.63, note: 'portcullis teeth hang above head height; pair with gate_leaf (2.4 x 3.0 m) pivoted at (0, 0, z)' },
      gate_leaf_placement: { closed_center: [0, 0, 0.55], hinge_axis: 'local Z through the leaf -X edge (x = -1.2 from leaf centre)', note: 'put the leaf slightly inside the front of the passage, hinge at x = -1.2' },
      lod: 'LOD0 full geometry; LOD1 authored (bevel-free boxes, dropped planks/studs/braces/moss, same colliders) + gltfpack -noq -kn -km -si 1.0',
    },
  });
}
if (ONLY !== 'house') {
  await finalizeAsset({
    assetId: 'gate_leaf', name: 'Gate leaf', kind: 'defence_gate_leaf', resDir: 'res://assets/models/pairs/c2-defence/gate_leaf', budget: 6000, lod1Begin: 45.0,
    generator: 'aether c2-defence build_gate (leaf)',
    states: [['under_construction', leafUnderConstruction], ['intact', leafIntact], ['damaged', leafDamaged], ['destroyed', leafDestroyed]],
    meta: {
      pair: 'C2 Faith & defence - Wave 1 second half',
      source_pack: 'Custom bevelled geometry in MegaKit palette',
      pivot: 'ground centre of the 2.4 x 3.0 m leaf (x -1.2..1.2, z -0.07..0.07)',
      facing: 'front face +Z (iron straps); swings about the hinge edge at x = -1.2',
      door_direction: '+Z',
      footprint: { width: 2.4, depth: 0.22, height: 3.0, note: 'leaf thickness 0.14; glb bounds include iron straps/knocker' },
      hinge_offset_m: [-1.2, 0.0, 0.0],
      open_angle_deg: { closed: 0, inward_open: -96 },
      region_tag: 'temperate_village',
      material: 'one shared white PBR vertex-colour material (roughness 0.8, metallic 0)',
      placement: 'closed: centre (0, 0, 0.55) inside gate_house; rotate about local hinge line x = -1.2 to open inward (towards -Z)',
      lod: 'LOD0 full geometry; LOD1 authored (bevel-free boxes, dropped studs/knocker/battens) + gltfpack -noq -kn -km -si 1.0',
    },
  });
}
