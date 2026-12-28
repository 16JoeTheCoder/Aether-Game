#!/usr/bin/env node
// build_sawmill.mjs - Pair B (Work) Wave 2: SAWMILL - open-sided timber sawshed (~10.3 x 6.1 m
// posts, 10.3 x 7.2 m declared bounds with cart + eaves): 6 heavy posts on ashlar footings, gabled
// planked roof (7 rafter pairs, purlins, ridge, bargeboards), belt-driven circular saw bench,
// log carriage on iron rails + sleepers, stacked logs, plank stack, sawdust, tool rack, hand cart.
// Four swap-in-place states: under_construction, intact, damaged, destroyed.
//   node assets/tools/asset-pipeline/pairs/b2-work-b/build_sawmill.mjs [--no-lod]
//
// Pivot: ground centre. Open front on +Z (door/opening bay x 0.35..4.2, z 2.25..2.9 kept free).
import {
  P, LOD, ColourMesh, rng, hex, mixc, scalec, clamp01, smooth, vary, pick, lerp, hash3, vadd, vsub, vmul, vnorm, vlerp, eulerBasis,
  DEG, addBox, addBeam, addBlob, addSpike, addTube, addLathe, addStone, addPlank, addSack, addBarrel, addCrate, addGrainMound,
  addRubblePile, addAshMound, addLadder, addLog, addDisc, addGear, addGrounded, addMesh, writeAsset,
} from './lib_work.mjs';

const ASSET_ID = 'sawmill';
// ── LAYOUT (metres; pivot on ground at footprint centre) ──────────────────────────────────────
const POST_X = [-4.6, 0, 4.6];
const POST_Z = 2.4;
const FOOT_Y = 0.46;          // top of stone footing / post base
const EAVE_Y = 3.52;          // roof plane at the eave edge (top side)
const RIDGE_Y = 5.62;
const ROOF_HX = 5.16;         // eave board extent along X
const ROOF_HZ = 3.04;         // roof half span in Z
const RAFTER_X = [-4.95, -3.3, -1.65, 0, 1.65, 3.3, 4.95];
const SLOPE = Math.atan2(RIDGE_Y - EAVE_Y, ROOF_HZ);   // radians
const SLOPE_DEG = SLOPE / DEG;
const roofY = (z) => RIDGE_Y - Math.abs(z) * ((RIDGE_Y - EAVE_Y) / ROOF_HZ);
const OPENING = { x0: 0.35, x1: 4.2, y1: 2.2, z0: 2.25, z1: 2.9 };

const bx = (mesh, cx, cy, cz, sx, sy, sz, color, bevel = 0.02, rot = null, edge = null) =>
  addBox(mesh, { center: [cx, cy, cz], size: [sx, sy, sz], bevel, color, edgeColor: edge ?? scalec(color, 1.15), basis: rot ? eulerBasis(rot) : undefined });
const beam = (mesh, a, b, w, h, col, up = [0, 1, 0], bevel = 0.016, edge = null) =>
  addBeam(mesh, { from: a, to: b, width: w, height: h, bevel, color: col, edgeColor: edge ?? scalec(col, 1.16), up });
const timber = (rnd, k = 0) => vary(mixc(P.timber, P.timberDark, k), rnd, 0.07);
const charC = (rnd, amt = 0.72) => mixc(vary(P.timberDark, rnd, 0.1), P.char, amt);
const PALE = mixc(P.plankPale, P.timberGrey, 0.38);       // weathered pale board (never blown-out cream)
const CUT = mixc(P.cutWood, P.plank, 0.42);             // fresh-sawn board
const WEATH = mixc(P.plank, P.timberGrey, 0.3);
// weathered red-brown planked-roof tones (same family as the tile roofs, never orange)
const roofPlankC = (sz, k, j) => {
  const h = hash3(k * 1.7 + (sz > 0 ? 3.1 : 7.3), j * 2.3, 5.5);
  let c = mixc(mixc(P.timberGrey, P.roofTile, 0.46), P.roofTileDark, 0.22 + 0.5 * h);
  if (k % 2) c = scalec(c, 0.86);
  if (h > 0.86) c = mixc(c, P.roofMoss, 0.34);
  c = scalec(c, 0.86 + 0.24 * hash3(j * 1.9, k * 3.1, sz));
  return c;
};

// ── SHAPE: stone footings + posts + frame ───────────────────────────────────────────────────────
const FS = [hex('#675d50'), hex('#766b5b'), hex('#837766'), hex('#5b5347'), hex('#6e6659'), hex('#8a7d6b')];
function footing(mesh, rnd, x, z, { darken = 0, tilt = 0, toppled = false } = {}) {
  const c1 = mixc(vary(FS[1], rnd, 0.09), P.stoneDark, 0.3 + darken * 0.5);
  const c2 = mixc(vary(FS[3], rnd, 0.09), P.stoneDark, 0.25 + darken * 0.5);
  if (toppled) {
    addBox(mesh, { center: [x + 0.28, 0.19, z - 0.15], size: [0.72, 0.34, 0.66], bevel: 0.035, color: c1, edgeColor: scalec(FS[3], 1.06), basis: eulerBasis([14, 26, 72]) });
    return;
  }
  addBox(mesh, { center: [x, 0.16, z], size: [0.74, 0.32, 0.74], bevel: 0.036, color: c1, edgeColor: scalec(FS[3], 1.08), basis: eulerBasis([0, tilt, 0]) });
  addBox(mesh, { center: [x, 0.38, z], size: [0.58, 0.17, 0.58], bevel: 0.03, color: c2, edgeColor: scalec(FS[2], 1.06), basis: eulerBasis([0, tilt + (rnd() - 0.5) * 4, 0]) });
}
function post(mesh, rnd, x, z, { h = EAVE_Y - 0.16 - FOOT_Y, y0 = FOOT_Y, w = 0.26, leanX = 0, leanZ = 0, charred = 0, splinter = false, stubTop = false } = {}) {
  const c = mixc(timber(rnd, 0.15), P.char, charred * 0.72);
  // lean about base: build box centred & rotated roughly (small lean)
  const rot = [leanX, 0, leanZ];
  addBox(mesh, { center: [x + Math.sin(leanZ * DEG) * h * 0.5, y0 + h / 2, z + Math.sin(leanX * DEG) * h * 0.5], size: [w, h, w], bevel: 0.03, color: c, edgeColor: scalec(c, 1.16), basis: eulerBasis(rot) });
  // stone pad sleeve at the base
  addBox(mesh, { center: [x, y0 + 0.07, z], size: [0.34, 0.14, 0.34], bevel: 0.022, color: mixc(P.stoneDark, FS[2], 0.5), basis: eulerBasis([0, 0, 0]) });
  if (splinter || stubTop) {
    addSpike(mesh, { at: [x + Math.sin(leanZ * DEG) * h, y0 + h, z + Math.sin(leanX * DEG) * h], dir: [leanZ * 0.02 + 0.05, 1, leanX * 0.02 - 0.04], len: stubTop ? 0.34 : 0.24, r: w * 0.32, sides: 5, color: mixc(P.timberDark, P.char, 0.55 + charred * 0.2), phase: rnd() });
  }
}
/** Frame: posts + plates + ties + kingposts + ridge + rafters + purlins + braces + bargeboards. */
function buildFrame(mesh, rnd, { postH = {}, skipPosts = [], frontPlate = [true, true], backPlate = [true, true], ties = [true, true, true], ridge = true, rafterStations = null, purlins = [0, 1, 2, 3, 4, 5], braces = true, barge = [true, true], charred = 0, splinterPosts = [], lean = {} } = {}) {
  const P6 = [[-4.6, POST_Z], [0, POST_Z], [4.6, POST_Z], [-4.6, -POST_Z], [0, -POST_Z], [4.6, -POST_Z]];
  P6.forEach(([x, z], i) => {
    if (skipPosts.includes(i)) return;
    const hh = postH[i] ?? (EAVE_Y - 0.16 - FOOT_Y);
    post(mesh, rnd, x, z, { h: hh, splinter: splinterPosts.includes(i), stubTop: splinterPosts.includes(i), charred, leanX: lean[i]?.[0] ?? 0, leanZ: lean[i]?.[1] ?? 0 });
  });
  const tC = () => mixc(vary(P.timberDark, rnd, 0.06), P.char, charred * 0.65);
  // wall plates along X (two bays each: [x -4.95..0] and [0..4.95])
  for (const [zSign, segs, z] of [[1, frontPlate, POST_Z], [-1, backPlate, -POST_Z]]) {
    for (let b = 0; b < 2; b += 1) {
      if (!segs[b]) continue;
      const xc = b === 0 ? -2.475 : 2.475;
      bx(mesh, xc, EAVE_Y - 0.055, z, 4.93, 0.22, 0.2, tC(), 0.022);
    }
    void zSign;
  }
  // tie beams across Z at each built frame line
  POST_X.forEach((x, i) => { if (ties[i]) beam(mesh, [x, EAVE_Y - 0.14, -2.72], [x, EAVE_Y - 0.14, 2.72], 0.16, 0.2, tC(), [0, 0, 1], 0.022); });
  // ridge beam
  if (ridge) bx(mesh, 0, RIDGE_Y - 0.12, 0, 10.36, 0.19, 0.17, tC(), 0.024);
  // king posts
  POST_X.forEach((x, i) => { if (ties[i] && !skipPosts[i] && !skipPosts[i + 3]) bx(mesh, x, (EAVE_Y + RIDGE_Y) / 2 - 0.16, 0, 0.14, RIDGE_Y - EAVE_Y - 0.3, 0.14, tC(), 0.02); });
  // rafters
  RAFTER_X.forEach((x, st) => {
    if (rafterStations && !rafterStations.includes(st)) return;
    for (const sz of [-1, 1]) {
      const c = mixc(vary(P.timber, rnd, 0.07), P.char, charred * 0.6);
      beam(mesh, [x, RIDGE_Y - 0.1, 0.02 * sz], [x, EAVE_Y + 0.03, sz * (ROOF_HZ + 0.02)], 0.09, 0.14, c, [1, 0, 0], 0.014);
    }
  });
  // purlins along X on the slope (indices 0..2 = back slope outer->ridge, 3..5 = front slope ridge->outer)
  const pf = [[-1, 0.3], [-1, 0.62], [-1, 0.9], [1, 0.9], [1, 0.62], [1, 0.3]];
  purlins.forEach((pi) => {
    const [sz, f] = pf[pi];
    const z = sz * ROOF_HZ * f, y = roofY(z) + 0.065;
    bx(mesh, 0, y, z, 10.24, 0.085, 0.085, mixc(vary(P.timberDark, rnd, 0.06), P.char, charred * 0.55), 0.014, [sz * SLOPE_DEG, 0, 0]);
  });
  // knee braces at built posts
  if (braces && !LOD.simple) {
    P6.forEach(([x, z], i) => {
      if (skipPosts.includes(i)) return;
      const c = tC();
      // along X toward bay centre
      const dirX = x <= -2 ? 1 : x >= 2 ? -1 : 1;
      beam(mesh, [x + dirX * 0.12, EAVE_Y - 1.0, z], [x + dirX * 0.88, EAVE_Y - 0.16, z], 0.1, 0.12, c, [0, 0, 1], 0.012);
      if (x === 0) beam(mesh, [-0.12, EAVE_Y - 1.0, z], [-0.88, EAVE_Y - 0.16, z], 0.1, 0.12, c, [0, 0, 1], 0.012);
      // along Z toward the roof centre
      const dirZ = z > 0 ? -1 : 1;
      beam(mesh, [x, EAVE_Y - 1.0, z + dirZ * 0.12], [x, EAVE_Y - 0.16, z + dirZ * 0.86], 0.1, 0.12, c, [1, 0, 0], 0.012);
    });
  }
  // gable bargeboards at x = ±5.06
  for (const sx of [-1, 1]) {
    if (!barge[sx > 0 ? 1 : 0]) continue;
    for (const sz of [-1, 1]) {
      beam(mesh, [sx * 5.06, RIDGE_Y + 0.03, 0], [sx * 5.06, EAVE_Y + 0.06, sz * (ROOF_HZ + 0.06)], 0.075, 0.21, mixc(vary(P.timberDark, rnd, 0.06), P.char, charred * 0.6), [0, 1, 0], 0.016);
    }
  }
}

// ── SHAPE: planked roof surface (rows down-slope, 2 boards per row, ridge caps, moss) ───────────
function buildRoofPlanks(mesh, rnd, { patch = null, hole = null, charred = 0, scorch = null } = {}) {
  const nRows = LOD.simple ? 3 : 6;
  const sootC = (c, pos) => {
    if (!scorch) return c;
    let out = c;
    for (const s of scorch) {
      const d = Math.hypot(pos[0] - s.p[0], pos[1] - s.p[1], pos[2] - s.p[2]);
      const k = (1 - smooth(s.r * 0.25, s.r, d)) * s.k;
      if (k > 0) out = mixc(out, mixc(P.char, P.soot, 0.35), k);
    }
    return out;
  };
  for (const sz of [-1, 1]) {
    for (let k = 0; k < nRows; k += 1) {
      const f0 = k / nRows, f1 = (k + 1) / nRows;
      const zc = sz * (ROOF_HZ + 0.05) * (f0 + f1) / 2;
      const rowW = (ROOF_HZ + 0.05) / nRows * 1.04;
      const yc = roofY(zc) + 0.075;
      const segs = LOD.simple ? [[-ROOF_HX, ROOF_HX, 0]] : [[-ROOF_HX, -1.25 + 2.5 * ((k * 0.37 + (sz > 0 ? 0.15 : 0.55)) % 1) - 0.02, 0], [-1.25 + 2.5 * ((k * 0.37 + (sz > 0 ? 0.15 : 0.55)) % 1) + 0.02, ROOF_HX, 1]];
      for (const [xa, xb, j] of segs) {
        const xc = (xa + xb) / 2;
        if (patch && !patch(sz, k, xc)) continue;
        // ragged hole test: split into 2 virtual samples for the edge so the hole boundary is jagged
        if (hole && hole(sz, k, xc, xa, xb)) continue;
        let c = roofPlankC(sz, k, j * 1.7 + (xc > 0 ? 1.3 : 0.4));
        if (charred > 0) c = mixc(c, P.charMid, charred * 0.55);
        c = sootC(c, [xc, yc, zc]);
        addBox(mesh, { center: [xc, yc, zc], size: [xb - xa, 0.062, rowW], bevel: LOD.simple ? 0 : 0.014, color: c, edgeColor: scalec(c, 1.14), basis: eulerBasis([sz * SLOPE_DEG, 0, 0]) });
      }
    }
  }
  // ridge caps
  const caps = LOD.simple ? 4 : 9;
  for (let i = 0; i < caps; i += 1) {
    const x = -4.8 + i * (9.6 / (caps - 1));
    const c = mixc(mixc(P.roofTile, P.roofTileDark, 0.35 + 0.35 * rnd()), P.charMid, charred * 0.45);
    addBox(mesh, { center: [x, RIDGE_Y + 0.14, 0], size: [1.18, 0.075, 0.42], bevel: LOD.simple ? 0 : 0.018, color: c, edgeColor: scalec(c, 1.16), basis: eulerBasis([(rnd() - 0.5) * 5, 0, (rnd() - 0.5) * 3]) });
  }
  // flat desaturated moss cushions
  if (!LOD.simple) for (const [mx, mz, mr] of [[-2.9, -1.2, 0.42], [1.9, 1.0, 0.34], [-4.0, 1.7, 0.28], [3.1, -1.9, 0.3]]) {
    if (hole && hole(mz > 0 ? 1 : -1, 0, mx, mx - 1, mx + 1)) continue;
    addBlob(mesh, { center: [mx, roofY(mz) + 0.12, mz], radii: [mr * 1.25, 0.16, mr * 0.85], seg: 7, rings: 3, color: vary(P.roofMoss, rnd, 0.08), colorFn: (c, n) => scalec(mixc(P.roofMoss, P.roofTileDark, 0.3 + 0.3 * hash3(c[0] * 8, c[1] * 8, c[2] * 8)), 0.86 + 0.2 * n[1]) });
  }
}
/** Grounded fallen planked roof panel (destroyed state): rows of roof boards + charred rafters/backing. */
function buildFallenRoofPanel(mesh, rnd, { w = 4.2, d = 2.6, rows = 4, x = 0, z = 0, rot = [-84, 20, 4], minY = 0.3, charred = 0.55, moss = true } = {}) {
  const sub = new ColourMesh();
  const bw = d / rows;
  for (let k = 0; k < rows; k += 1) {
    const yc = -d / 2 + bw * (k + 0.5);
    const j = k % 2;
    const xa = -w / 2 + (j ? 0.5 : 0), xb = w / 2 - (j ? 0 : 0.35);
    let c = roofPlankC(1, k, j + 0.7);
    c = mixc(c, P.charMid, charred * 0.6 + 0.14 * hash3(k, 1.3, 2.7));
    c = scalec(c, 0.8 + 0.2 * hash3(xa * 1.3, yc * 1.7, 2.1));
    addBox(sub, { center: [(xa + xb) / 2, yc, 0.05], size: [xb - xa, bw * 1.03, 0.062], bevel: 0.014, color: c, edgeColor: scalec(c, 1.1) });
    // underside soot line (thin dark slat under each row)
    addBox(sub, { center: [(xa + xb) / 2, yc, -0.005], size: [xb - xa, bw * 0.7, 0.03], bevel: 0, color: mixc(P.char, P.charMid, 0.4 + 0.3 * hash3(k, 2.2, 1.1)) });
  }
  // charred rafters + a purlin under the boards
  for (const rx of [-w * 0.32, w * 0.32]) {
    addBox(sub, { center: [rx, 0, -0.105], size: [0.1, d + 0.3, 0.15], bevel: 0.014, color: charC(rnd, 0.62) });
    addSpike(sub, { at: [rx, d / 2 + 0.15, -0.105], dir: [0.1, 1, 0], len: 0.24, r: 0.07, sides: 4, color: mixc(P.timberDark, P.char, 0.6) });
  }
  addBox(sub, { center: [0, -d * 0.12, -0.085], size: [w * 0.9, 0.085, 0.085], bevel: 0.012, color: charC(rnd, 0.58) });
  addBox(sub, { center: [0, d * 0.28, -0.085], size: [w * 0.9, 0.085, 0.085], bevel: 0.012, color: charC(rnd, 0.58) });
  if (moss && !LOD.simple) addBlob(sub, { center: [-w * 0.18, d * 0.1, 0.09], radii: [0.42, 0.2, 0.11], seg: 6, rings: 3, color: mixc(P.roofMoss, P.charMid, 0.35) });
  addGrounded(mesh, sub, { minY, x, z, rot });
}

// ── SHAPE: iron rails on sleepers + log carriage ────────────────────────────────────────────────
function buildRails(mesh, rnd, { sleeperX = [-3.35, -2.4, -1.45, -0.5, 0.45, 1.4, 2.35, 3.35], railSegs = [[-3.55, 3.65], [-3.55, 3.65]], darken = 0, zc = -1.05, gauge = 0.66, missing = [] } = {}) {
  // two rails at zc ± gauge/2
  const railZ = [zc - gauge / 2, zc + gauge / 2];
  sleeperX.forEach((sx, i) => {
    if (missing.includes(i)) return;
    const c = mixc(vary(rnd() < 0.5 ? P.timberDark : P.timber, rnd, 0.08), P.timberGrey, 0.25);
    bx(mesh, sx + (rnd() - 0.5) * 0.05, 0.055, zc, 0.2, 0.105, gauge + 0.42, mixc(c, P.char, darken * 0.5), 0.014, [0, (rnd() - 0.5) * 4, 0]);
  });
  railSegs.forEach((seg, ri) => {
    if (!seg) return;
    const [x0, x1] = seg;
    const rc = mixc(mixc(P.iron, P.ironRust, 0.35 + 0.25 * ri), P.char, darken * 0.4);
    bx(mesh, (x0 + x1) / 2, 0.146, railZ[ri], x1 - x0, 0.075, 0.058, rc, 0.012, null, P.ironLight);
    // fishplate/spike dots every second sleeper
    if (!LOD.simple) sleeperX.forEach((sx, i) => { if (sx > x0 && sx < x1 && i % 2 === 0) bx(mesh, sx, 0.188, railZ[ri], 0.075, 0.028, 0.085, P.ironLight, 0); });
  });
}
function buildCarriage(mesh, rnd, { x = 1.55, zc = -1.05, logLen = 2.9, logR = 0.27, mode = 'full', darken = 0, charred = 0 } = {}) {
  const wc = (k = 0.1) => mixc(timber(rnd, k), P.char, charred * 0.65 + darken * 0.3);
  const zR = zc - 0.33, zF = zc + 0.33; // -1.38, -0.72
  const by = 0.40;                       // bunk centre height
  if (mode === 'broken') {
    // rear bunk intact and tilted, front bunk snapped, two wheels off the rails, log dropped
    addBox(mesh, { center: [x + 0.1, 0.34, zc + 0.02], size: [0.15, 0.15, 1.5], bevel: 0.02, color: wc(0.2), basis: eulerBasis([0, 4, -8]) });
    addBox(mesh, { center: [x + 0.62, 0.16, zc - 0.28], size: [0.14, 0.14, 1.25], bevel: 0.02, color: wc(0.25), basis: eulerBasis([0, -28, 14]) });
    addDisc(mesh, { x: x + 0.1, y: 0.3, z: zR, R: 0.15, thick: 0.08, axis: 'z', sides: 10, faceColFn: (i) => vary(P.iron, rnd, 0.08), rimCol: P.ironRust, hubR: 0.06, hubCol: P.ironLight });
    addDisc(mesh, { x: x + 0.5, y: 0.15, z: zF + 0.06, R: 0.15, thick: 0.08, axis: 'z', sides: 10, faceColFn: (i) => vary(P.iron, rnd, 0.08), rimCol: P.ironRust, hubR: 0.06, hubCol: P.ironLight });
    addLog(mesh, rnd, { x: x + 0.25, y: 0.45, z: zc + 0.1, len: logLen, r: logR, axis: 'x', yaw: 5, tilt: 7, darken: 0.2 + darken });
    addSpike(mesh, { at: [x + 0.55, 0.98, zc + 0.05], dir: [0.4, 0.5, 0.4], len: 0.3, r: 0.045, sides: 4, color: P.ironRust });
    return;
  }
  if (mode === 'wreck') return;
  // two bunks across the rails
  for (const bx0 of [x - 0.38, x + 0.38]) addBox(mesh, { center: [bx0, by, zc], size: [0.15, 0.15, 1.5], bevel: 0.02, color: wc(0.15), edgeColor: scalec(P.timber, 1.16) });
  // longitudinal ties outside the rails
  for (const dz of [-0.6, 0.6]) bx(mesh, x, by - 0.02, zc + dz, 1.15, 0.1, 0.09, wc(0.25), 0.016);
  // 4 flanged iron wheels on the rails (disc axis Z)
  for (const wx of [x - 0.38, x + 0.38]) for (const wz of [zR, zF]) {
    addDisc(mesh, { x: wx, y: 0.334, z: wz, R: 0.142, thick: 0.075, axis: 'z', sides: 10, faceColFn: (i) => vary(mixc(P.iron, P.ironRust, 0.3), rnd, 0.08), rimCol: P.ironLight, hubR: 0.055, hubCol: P.iron });
    // inner flange
    addDisc(mesh, { x: wx, y: 0.334, z: wz + (wz < zc ? 0.052 : -0.052), R: 0.172, thick: 0.035, axis: 'z', sides: 10, faceCol: P.iron, rimCol: P.ironRust });
  }
  // axles + axle blocks
  for (const wx of [x - 0.38, x + 0.38]) beam(mesh, [wx, 0.334, zR - 0.12], [wx, 0.334, zF + 0.12], 0.055, 0.055, P.iron, [0, 1, 0], 0.008);
  // big log clamped on the bunks
  const ly = by + 0.075 + logR;
  addLog(mesh, rnd, { x, y: ly, z: zc, len: logLen, r: logR, axis: 'x', darken: darken * 0.5, bark: P.timber });
  // iron log dogs (spikes) biting into the log + ratchet/setworks wheel on the front bunk
  addSpike(mesh, { at: [x - 0.28, by + 0.08, zc + 0.38], dir: [0.18, 1, -0.5], len: 0.46, r: 0.035, sides: 4, color: P.ironRust });
  addSpike(mesh, { at: [x + 0.3, by + 0.08, zc - 0.4], dir: [-0.16, 1, 0.5], len: 0.46, r: 0.035, sides: 4, color: P.ironRust });
  if (!LOD.simple) addDisc(mesh, { x: x + 0.38, y: by - 0.03, z: zc + 0.79, R: 0.17, thick: 0.06, axis: 'z', sides: 8, phase: 0.2, faceColFn: (i) => vary(P.iron, rnd, 0.08), rimCol: P.ironRust, teeth: 8, toothLen: 0.07, toothR: 0.035, toothCol: P.ironLight, hubR: 0.06, hubCol: P.iron });
}

// ── SHAPE: saw bench + blade + guard + arbor + belt drive to line shaft ─────────────────────────
const BLADE = { x: 0.95, y: 1.40, z: 0.52, R: 0.54 };
function buildBench(mesh, rnd, { mode = 'full', darken = 0, charred = 0 } = {}) {
  const xa = -0.95, xb = 2.05, xi = (xa + xb) / 2; // 0.55, length 3.0
  const topY = 0.98, th = 0.075;
  const wc = (c, k = 0) => mixc(mixc(vary(c, rnd, 0.08), P.timberGrey, 0.22 + k), P.char, charred * 0.65 + darken * 0.35);
  const legC = () => wc(P.timber, 0.1);
  const legPos = [[xa + 0.13, -0.02], [xb - 0.13, -0.02], [xa + 0.13, 0.98], [xb - 0.13, 0.98]];
  // legs
  legPos.forEach(([lx, lz], i) => {
    if (mode === 'frame' && i === 1) return;
    if (mode === 'broken' && i === 3) return;
    if (mode === 'broken' && i === 1) {
      // snapped leg stub + splinter
      bx(mesh, lx, 0.34, lz, 0.16, 0.68, 0.16, legC(), 0.022, [4, 0, -6]);
      addSpike(mesh, { at: [lx, 0.68, lz], dir: [0.2, 1, 0.1], len: 0.22, r: 0.055, sides: 4, color: mixc(P.timberDark, P.char, 0.5) });
      return;
    }
    bx(mesh, lx, (topY - th) / 2, lz, 0.16, topY - th, 0.16, legC(), 0.024);
  });
  // stretchers + lower shelf
  if (mode !== 'broken') {
    for (const lz of [-0.02, 0.98]) bx(mesh, xi, 0.28, lz, 2.9, 0.1, 0.1, legC(), 0.016);
    for (const lx of [xa + 0.13, xb - 0.13]) bx(mesh, lx, 0.3, 0.48, 0.1, 0.1, 0.9, legC(), 0.016);
    if (!LOD.simple) {
      addPlank(mesh, rnd, { x: xi, y: 0.35, z: 0.34, len: 2.6, wid: 0.3, thick: 0.05, axis: 'x', color: wc(WEATH, 0.3) });
      addPlank(mesh, rnd, { x: xi, y: 0.35, z: 0.7, len: 2.5, wid: 0.28, thick: 0.05, axis: 'x', color: wc(PALE, 0.3) });
    }
  } else {
    // broken bench: one stretcher kicked loose, shelf plank on the ground
    bx(mesh, xi - 0.25, 0.26, -0.02, 2.2, 0.1, 0.1, legC(), 0.016, [0, 6, 0]);
    addPlank(mesh, rnd, { x: 1.3, y: 0.11, z: 1.5, len: 2.3, wid: 0.3, thick: 0.05, axis: 'x', rotY: 24, color: mixc(wc(P.plank, 0.25), P.char, 0.25) });
  }
  // table top: back pair of planks (z -0.08..0.44) and front pair (z 0.60..1.08), slot at z 0.52 for the blade
  const rows = [[0.05, 0.25], [0.31, 0.25], [0.71, 0.25], [0.97, 0.25]];
  rows.forEach(([zc, wd], i) => {
    if (mode === 'frame' && i >= 2) return;
    if (mode === 'frame' && i === 1) { addPlank(mesh, rnd, { x: xi - 0.3, y: topY - th / 2, z: zc, len: 2.3, wid: wd, thick: th, axis: 'x', color: wc(P.plankPale, 0.15) }); return; }
    if (mode === 'broken' && i === 3) {
      // front-right table plank snapped and drooping off the broken end
      addBox(mesh, { center: [1.05, 0.86, zc], size: [1.9, th, wd], bevel: 0.014, color: wc(P.plank, 0.25), basis: eulerBasis([0, 0, -9]) });
      addBox(mesh, { center: [1.92, 0.42, zc + 0.12], size: [0.92, th, wd], bevel: 0.014, color: wc(P.plank, 0.3), basis: eulerBasis([6, 8, -58]) });
      return;
    }
    if (mode === 'broken' && i === 1) {
      addBox(mesh, { center: [0.25, topY - th / 2, zc], size: [2.15, th, wd], bevel: 0.014, color: wc(PALE, 0.25), basis: eulerBasis([0, 0, 1.5]) });
      return;
    }
    addBox(mesh, { center: [xi, topY - th / 2, zc], size: [xb - xa - 0.04, th, wd], bevel: 0.014, color: wc(i % 2 ? P.plank : PALE, 0.2), edgeColor: scalec(PALE, 1.06) });
  });
  // blade slot edges (iron lip) + corner iron brackets
  if (mode === 'full' && !LOD.simple) {
    for (const sx of [xa + 0.2, xb - 0.2]) bx(mesh, sx, topY - 0.04, 0.52, 0.14, 0.06, 0.18, P.iron, 0.008);
  }
  // diagonal braces under the top
  if (mode === 'full' && !LOD.simple) for (const s of [-1, 1]) beam(mesh, [xa + 0.16, 0.36, s > 0 ? 0.98 : -0.02], [xa + 0.86, topY - 0.1, s > 0 ? 0.98 : -0.02], 0.075, 0.09, legC(), [0, 0, 1], 0.012);
  void beam; void charC;
}
function bladeDisc(mesh, rnd, { x = BLADE.x, y = BLADE.y, z = BLADE.z, R = BLADE.R, tiltZ = 0, darken = 0 } = {}) {
  if (tiltZ === 0) {
    addDisc(mesh, {
      x, y, z, R, thick: 0.042, axis: 'z', sides: 14, phase: 0.12, teeth: 16, toothLen: 0.085, toothR: 0.042,
      faceColFn: (i) => vary(i % 2 ? mixc(P.iron, P.ironLight, 0.55) : mixc(P.ironLight, P.ironRust, 0.25), rnd, 0.08),
      rimColFn: (i) => vary(mixc(P.ironLight, P.iron, 0.5), rnd, 0.08), toothCol: P.ironLight, hubR: 0.1, hubCol: P.iron,
    });
  } else {
    const sub = new ColourMesh();
    addDisc(sub, { x: 0, y: 0, z: 0, R, thick: 0.042, axis: 'z', sides: 14, phase: 0.12, teeth: 16, toothLen: 0.085, toothR: 0.042, faceColFn: (i) => vary(i % 2 ? P.ironLight : P.iron, rnd, 0.08), rimCol: P.iron, toothCol: P.ironLight, hubR: 0.1, hubCol: P.iron });
    addGrounded(mesh, sub, { minY: 0.075, x, z, rot: [-84, tiltZ, 5] });
  }
  void darken;
}
function buildSawRig(mesh, rnd, { mode = 'full', charred = 0 } = {}) {
  // arbor shaft + bearing blocks + small pulley + blade + guard + overhead line shaft + belt
  const armC = mixc(P.iron, P.ironRust, 0.35);
  beam(mesh, [BLADE.x, BLADE.y, -0.14], [BLADE.x, BLADE.y, 0.74], 0.06, 0.06, armC, [0, 1, 0], 0.01);
  bx(mesh, BLADE.x, BLADE.y, -0.13, 0.2, 0.24, 0.09, mixc(P.timberDark, P.char, charred * 0.5), 0.016);
  if (mode === 'frame') return;
  bladeDisc(mesh, rnd, {});
  // pulley on the arbor (behind the table, -Z side)
  addDisc(mesh, { x: BLADE.x, y: BLADE.y, z: -0.05, R: 0.23, thick: 0.1, axis: 'z', sides: 12, faceColFn: (i) => vary(i % 2 ? P.timber : P.timberDark, rnd, 0.07), rimCol: P.iron, hubR: 0.08, hubCol: P.iron });
  // blade guard: curved wooden / iron hood over the upper arc + support arm from the table
  if (!LOD.simple) {
    const hoodC = mixc(vary(P.timberDark, rnd, 0.06), P.char, 0.2 + charred * 0.5);
    for (const [ad, w] of [[28, 0.46], [66, 0.44], [104, 0.44], [142, 0.42]]) {
      const a = ad * DEG, rr = BLADE.R + 0.1;
      addBox(mesh, { center: [BLADE.x + Math.cos(a) * rr, BLADE.y + Math.sin(a) * rr, BLADE.z + 0.065], size: [w, 0.055, 0.24], bevel: 0.016, color: hoodC, edgeColor: scalec(P.timber, 1.12), basis: eulerBasis([0, 0, ad + 90]) });
    }
  }
  // overhead line shaft along X + hanger straps and the big drive pulley above/behind the blade
  const shaftY = 3.02, shaftZ = -0.62;
  beam(mesh, [-1.85, shaftY, shaftZ], [3.25, shaftY, shaftZ], 0.055, 0.055, P.iron, [0, 1, 0], 0.01);
  for (const hx of [-1.45, 2.85]) {
    beam(mesh, [hx, shaftY - 0.02, shaftZ], [hx, EAVE_Y - 0.16, shaftZ], 0.05, 0.075, P.iron, [0, 0, 1], 0.01);
    addBox(mesh, { center: [hx, shaftY - 0.03, shaftZ], size: [0.11, 0.17, 0.13], bevel: 0.016, color: P.ironRust });
  }
  addDisc(mesh, { x: BLADE.x, y: shaftY, z: shaftZ, R: 0.42, thick: 0.13, axis: 'x', sides: 12, faceColFn: (i) => vary(i % 2 ? P.timber : P.timberDark, rnd, 0.07), rimCol: P.iron, hubR: 0.1, hubCol: P.iron });
  // belt runs between the big pulley and the arbor pulley (two dark leather straps)
  const bc = mixc(P.timberDeep, P.char, 0.3);
  beam(mesh, [BLADE.x, shaftY - 0.40, shaftZ + 0.02], [BLADE.x, BLADE.y - 0.21, -0.05], 0.13, 0.022, bc, [0, 0, 1], 0);
  beam(mesh, [BLADE.x, shaftY + 0.40, shaftZ - 0.02], [BLADE.x, BLADE.y + 0.21, -0.05], 0.13, 0.022, bc, [0, 0, 1], 0);
  // outfeed splitter / riving knife (iron blade behind the saw) + half-cut board on the outfeed side
  if (!LOD.simple) {
    bx(mesh, 1.58, 1.22, BLADE.z, 0.035, 0.56, 0.09, P.ironLight, 0.008);
    addPlank(mesh, rnd, { x: 1.95, y: 1.03, z: 0.62, len: 1.15, wid: 0.24, thick: 0.055, axis: 'x', color: CUT });
  }
}

// ── SHAPE: roof prop piles: logs, planks ────────────────────────────────────────────────────────
const LOG_SKIDS = [-4.35, -2.45];
function buildLogStack(mesh, rnd, { logs = 'full', darken = 0 } = {}) {
  for (const sx of LOG_SKIDS) bx(mesh, sx, 0.065, -0.95, 0.14, 0.13, 1.72, vary(P.timberDark, rnd, 0.08), 0.018, [0, (rnd() - 0.5) * 3, 0]);
  if (logs === 'none') return;
  const r = 0.22, len = 2.72, cx = -3.4;
  const lay = (z, y, seed) => addLog(mesh, rnd, { x: cx + (rnd() - 0.5) * 0.1, y, z, len: len + (seed % 2) * 0.1 - 0.05, r: r - 0.01 + 0.015 * (seed % 3), axis: 'x', darken, bark: seed % 2 ? P.timber : P.timberDark });
  if (logs === 'full' || logs === 'dest') {
    lay(-1.5, 0.35, 1); lay(-1.0, 0.35, 2); lay(-0.5, 0.35, 3);
    lay(-1.25, 0.72, 4); lay(-0.75, 0.72, 5);
    lay(-1.0, 1.09, 6);
  } else if (logs === 'half') {
    lay(-1.5, 0.35, 1); lay(-1.0, 0.35, 2); lay(-0.55, 0.35, 3);
    lay(-1.25, 0.72, 4);
  } else if (logs === 'uc') {
    lay(-1.45, 0.35, 1); lay(-0.9, 0.35, 2);
  }
}
function buildPlankStack(mesh, rnd, { mode = 'full', darken = 0, charred = 0 } = {}) {
  const xc = 3.5, z0 = 0.95, zStep = 0.29, wid = 0.27, len = 2.0, thick = 0.06;
  const pc = (k, j) => {
    const base = (k + j) % 3 === 0 ? PALE : (k + j) % 3 === 1 ? WEATH : mixc(CUT, P.plank, 0.4);
    return mixc(mixc(vary(base, rnd, 0.07), P.timberGrey, 0.24), P.char, charred * 0.6 + darken * 0.3);
  };
  for (const sx of [xc - 0.72, xc + 0.72]) bx(mesh, sx, 0.055, 1.42, 0.12, 0.11, 1.25, vary(P.timberDark, rnd, 0.08), 0.016);
  const layers = mode === 'full' ? [4, 4, 4, 3] : mode === 'damaged' ? [4, 3, 1] : mode === 'uc' ? [2] : [];
  layers.forEach((n, k) => {
    const y = 0.165 + k * 0.094;
    for (let j = 0; j < n; j += 1) {
      const zc = z0 + j * zStep + (k % 2 ? 0.035 : 0);
      addBox(mesh, { center: [xc + (rnd() - 0.5) * 0.14, y, zc], size: [len + (rnd() - 0.5) * 0.1, thick, wid], bevel: 0.012, color: pc(k, j), edgeColor: scalec(PALE, 1.08), basis: eulerBasis([0, (rnd() - 0.5) * 1.6, 0]) });
    }
    // stickers between layers
    if (k < layers.length - 1) for (const sx of [xc - 0.65, xc + 0.65]) bx(mesh, sx, y + 0.062, 1.42, 0.09, 0.032, 1.16, mixc(P.timberDark, P.char, charred * 0.4), 0);
  });
  if (mode === 'full') {
    // two fresh cut boards leaning on the stack + offcut
    addPlank(mesh, rnd, { x: 2.42, y: 0.52, z: 1.55, len: 1.35, wid: 0.26, thick: 0.05, axis: 'z', rotX: -16, rotY: 6, color: CUT });
    addPlank(mesh, rnd, { x: 4.38, y: 0.34, z: 1.9, len: 1.2, wid: 0.22, thick: 0.05, axis: 'z', rotX: -24, color: mixc(PALE, CUT, 0.4) });
  }
}
function buildSawdust(mesh, rnd, { cx = 1.62, cz = 1.7, rx = 0.65, rz = 0.5, h = 0.16, y0 = 0, darken = 0, scale = 1 } = {}) {
  const base = scalec(mixc(mixc(P.cutWood, P.straw, 0.35), P.timberGrey, 0.42), 0.9);
  const col = mixc(base, P.char, darken);
  addBlob(mesh, {
    center: [cx, y0, cz], radii: [rx * scale, h * scale, rz * scale], seg: LOD.simple ? 6 : 9, rings: 4, color: col,
    colorFn: (c, n) => scalec(mixc(col, darken > 0.3 ? P.soot : P.cutWood, 0.3 + 0.2 * hash3(c[0] * 9, c[1] * 9, c[2] * 9)), 0.86 + 0.2 * n[1]), floor: y0 - 0.001,
  });
}

// ── SHAPE: tool rack on the back bay + cart + props ─────────────────────────────────────────────
function buildToolRack(mesh, rnd, { mode = 'full', charred = 0, darken = 0 } = {}) {
  const z = -2.35, xa = -3.95, xb = -2.05, yBase = 1.55, bh = 1.1;
  if (mode === 'full' || mode === 'uc') {
    const n = LOD.simple ? 2 : 5, w = (xb - xa) / n;
    for (let i = 0; i < n; i += 1) {
      const c = mixc(mixc(vary(i % 2 ? P.plank : PALE, rnd, 0.08), P.timberGrey, 0.36), P.char, charred * 0.6);
      addBox(mesh, { center: [xa + w * (i + 0.5), yBase + bh / 2, z], size: [w - 0.02, bh, 0.05], bevel: 0.012, color: c, edgeColor: scalec(P.plankPale, 1.02) });
    }
    // rails top/bottom + uprights to the back plate
    for (const yy of [yBase + 0.08, yBase + bh - 0.08]) bx(mesh, (xa + xb) / 2, yy, z + 0.04, xb - xa + 0.2, 0.1, 0.09, mixc(timber(rnd, 0.25), P.char, charred * 0.5), 0.016);
    for (const sx of [xa - 0.02, xb + 0.02]) bx(mesh, sx, yBase + bh / 2, z - 0.02, 0.1, bh + 0.16, 0.1, mixc(timber(rnd, 0.2), P.char, charred * 0.5), 0.016);
    if (mode === 'full' && !LOD.simple) {
      const iron = mixc(P.iron, P.ironLight, 0.35), wood = timber(rnd, 0.1), woodD = timber(rnd, 0.3);
      // crosscut saw: long tapered blade + wooden handle, hanging on two pegs
      addBox(mesh, { center: [-3.3, 2.38, z + 0.28], size: [1.12, 0.16, 0.018], bevel: 0.004, color: mixc(iron, P.ironRust, 0.25), basis: eulerBasis([0, 0, -4]) });
      addBox(mesh, { center: [-2.68, 2.46, z + 0.28], size: [0.3, 0.24, 0.05], bevel: 0.016, color: wood, basis: eulerBasis([0, 0, -4]) });
      for (let t = 0; t < 7; t += 1) addBox(mesh, { center: [-3.78 + t * 0.15, 2.3 - t * 0.01, z + 0.285], size: [0.055, 0.055, 0.026], bevel: 0, color: iron });
      // frame saw (H bow saw) on the left
      addBox(mesh, { center: [-3.72, 2.06, z + 0.27], size: [0.04, 0.72, 0.04], bevel: 0.008, color: woodD });
      addBox(mesh, { center: [-3.42, 2.06, z + 0.27], size: [0.04, 0.72, 0.04], bevel: 0.008, color: woodD });
      addBox(mesh, { center: [-3.57, 2.4, z + 0.27], size: [0.34, 0.05, 0.05], bevel: 0.008, color: wood });
      addBox(mesh, { center: [-3.57, 2.02, z + 0.27], size: [0.42, 0.03, 0.018], bevel: 0.004, color: iron });
      // mallet + axe
      addBox(mesh, { center: [-2.55, 2.2, z + 0.25], size: [0.06, 0.62, 0.05], bevel: 0.012, color: wood });
      addBox(mesh, { center: [-2.55, 2.5, z + 0.27], size: [0.3, 0.16, 0.14], bevel: 0.03, color: woodD });
      addBox(mesh, { center: [-2.2, 2.15, z + 0.24], size: [0.055, 0.7, 0.05], bevel: 0.012, color: wood });
      addBox(mesh, { center: [-2.2, 2.48, z + 0.27], size: [0.26, 0.18, 0.05], bevel: 0.014, color: mixc(iron, P.ironRust, 0.3), basis: eulerBasis([0, 0, -12]) });
      // pegs
      for (const px of [-3.75, -3.0, -2.6, -2.2, -1.9]) addSpike(mesh, { at: [px, 2.25, z + 0.03], dir: [0, 0.3, 1], len: 0.11, r: 0.025, sides: 5, color: P.timberDark });
    }
  } else {
    // collapsed rack: backing boards on the ground, rails askew, a couple of tools in the debris
    for (let i = 0; i < 4; i += 1) {
      addBox(mesh, { center: [xa + 0.3 + i * 0.48, 0.08 + i * 0.02, z + 0.25 + (i % 2) * 0.22], size: [1.1, 0.05, 0.42], bevel: 0.012, color: mixc(vary(P.plank, rnd, 0.1), P.char, 0.55), basis: eulerBasis([4, 12 + i * 9, 3]) });
    }
    bx(mesh, -3.1, 0.42, z + 0.3, 2.0, 0.09, 0.09, charC(rnd, 0.55), 0.014, [0, 24, 14]);
    addBox(mesh, { center: [-2.4, 0.12, z + 0.75], size: [1.0, 0.15, 0.02], bevel: 0.004, color: mixc(P.iron, P.ironRust, 0.4), basis: eulerBasis([0, 48, 0]) });
    addBox(mesh, { center: [-3.3, 0.2, z + 0.35], size: [0.06, 0.6, 0.05], bevel: 0.012, color: mixc(P.timber, P.char, 0.4), basis: eulerBasis([0, 30, 86]) });
  }
  void darken;
}
/** Hand cart built around local origin (wheels on y=0, bed along Z, handles toward +Z). */
function makeCartSub(rnd, { load = true, charred = 0.0 } = {}) {
  const sub = new ColourMesh();
  const wc = (c, k = 0) => mixc(mixc(vary(c, rnd, 0.08), P.timberGrey, 0.2 + k), P.char, charred * 0.6);
  // wheels: solid planked discs with iron tyres, axle along X at z = -0.35
  for (const sx of [-0.64, 0.64]) {
    addDisc(sub, { x: sx, y: 0.42, z: -0.35, R: 0.42, thick: 0.085, axis: 'x', sides: 12, faceColFn: (i) => vary(i % 2 ? wc(P.timber) : wc(P.timberDark, 0.2), rnd, 0.07), rimColFn: (i) => mixc(P.iron, P.ironRust, 0.3 + 0.2 * (i % 2)), hubR: 0.1, hubCol: P.iron, hubThick: 0.04 });
  }
  beam(sub, [-0.72, 0.42, -0.35], [0.72, 0.42, -0.35], 0.065, 0.065, P.iron, [0, 1, 0], 0.01);
  // longitudinal bed beams + 3 deck planks (z -0.5..+1.0)
  for (const sx of [-0.32, 0.32]) bx(sub, sx, 0.52, 0.25, 0.09, 0.11, 1.52, wc(P.timber, 0.15), 0.016);
  for (const sx of [-0.29, 0, 0.29]) addBox(sub, { center: [sx, 0.60, 0.25], size: [0.275, 0.05, 1.42], bevel: 0.012, color: wc(sx === 0 ? PALE : P.plank, 0.15), edgeColor: scalec(PALE, 1.06) });
  // low side boards + headboard
  for (const sx of [-0.45, 0.45]) bx(sub, sx, 0.74, 0.25, 0.05, 0.24, 1.42, wc(P.plank, 0.25), 0.014);
  bx(sub, 0, 0.76, -0.44, 0.94, 0.3, 0.05, wc(P.plank, 0.2), 0.014);
  for (const sx of [-0.45, 0.45]) bx(sub, sx, 0.72, 0.98, 0.075, 0.32, 0.075, wc(P.timberDark, 0.2), 0.014);
  // handles extending to +Z 1.75
  for (const sx of [-0.33, 0.33]) beam(sub, [sx, 0.54, 0.95], [sx, 0.66, 1.72], 0.085, 0.085, wc(P.timber), [0, 1, 0], 0.018);
  beam(sub, [-0.36, 0.66, 1.72], [0.36, 0.66, 1.72], 0.075, 0.075, wc(P.timber, 0.15), [0, 1, 0], 0.016);
  // front legs
  for (const sx of [-0.33, 0.33]) bx(sub, sx, 0.24, -0.42, 0.09, 0.48, 0.09, wc(P.timberDark, 0.25), 0.014, [6, 0, 0]);
  if (load) {
    addLog(sub, rnd, { x: 0.05, y: 0.86, z: 0.18, len: 1.25, r: 0.2, axis: 'z', tilt: 0, yaw: 0, darken: 0.1 });
    addPlank(sub, rnd, { x: -0.14, y: 1.08, z: 0.3, len: 1.3, wid: 0.22, thick: 0.05, axis: 'z', rotY: 3, color: CUT });
    addPlank(sub, rnd, { x: 0.19, y: 1.11, z: 0.22, len: 1.2, wid: 0.2, thick: 0.05, axis: 'z', rotY: -4, color: mixc(PALE, CUT, 0.5) });
  }
  return sub;
}

// ── STATES ──────────────────────────────────────────────────────────────────────────────────────
function buildIntact() {
  const mesh = new ColourMesh(); const rnd = rng(5501);
  const P6 = [[-4.6, POST_Z], [0, POST_Z], [4.6, POST_Z], [-4.6, -POST_Z], [0, -POST_Z], [4.6, -POST_Z]];
  for (const [x, z] of P6) footing(mesh, rnd, x, z);
  buildFrame(mesh, rnd, {});
  buildRoofPlanks(mesh, rnd, {});
  buildRails(mesh, rnd, {});
  buildCarriage(mesh, rnd, {});
  buildBench(mesh, rnd, { mode: 'full' });
  buildSawRig(mesh, rnd, { mode: 'full' });
  buildLogStack(mesh, rnd, { logs: 'full' });
  buildPlankStack(mesh, rnd, { mode: 'full' });
  buildSawdust(mesh, rnd, { cx: 1.55, cz: 1.72, rx: 0.72, rz: 0.52, h: 0.15 });
  buildSawdust(mesh, rnd, { cx: 0.55, cz: 1.5, rx: 0.35, rz: 0.28, h: 0.09, scale: 0.9 });
  buildSawdust(mesh, rnd, { cx: 2.35, cz: 0.95, rx: 0.34, rz: 0.26, h: 0.07, y0: 0.0 });
  buildToolRack(mesh, rnd, { mode: 'full' });
  // cart with log + boards at front-left outside the shed
  addMesh(mesh, makeCartSub(rnd, { load: true }), (p) => [p[0] - 3.72, p[1], p[2] + 2.02]);
  // loose log beside the rails + props
  addLog(mesh, rnd, { x: -1.9, y: 0.26, z: 2.62, len: 2.1, r: 0.24, axis: 'x', yaw: 6 });
  addBarrel(mesh, rnd, 4.35, -2.05, { r: 0.29, h: 0.76, rot: 0.5 });
  addCrate(mesh, rnd, { x: -0.75, y: 0, z: 2.05, w: 0.6, h: 0.54, d: 0.56, rotY: 8, color: WEATH });
  addSack(mesh, rnd, { x: 4.25, y: 0, z: -1.35, s: 0.9, rotY: -18 });
  addSack(mesh, rnd, { x: 4.38, y: 0, z: -0.72, s: 0.86, rotY: 22, lying: true, color: P.burlapLight });
  // sawhorse + peavey near the log stack
  bx(mesh, -2.35, 0.62, 0.35, 1.1, 0.09, 0.11, timber(rnd, 0.2), 0.016, [0, 14, 0]);
  for (const s of [-1, 1]) { beam(mesh, [-2.82 + s * 0.02, 0.0, 0.6], [-2.64 + s * 0.12, 0.58, 0.3 + s * 0.08], 0.075, 0.075, timber(rnd, 0.15), [0, 0, 1], 0.012); beam(mesh, [-2.12 + s * 0.02, 0.0, 0.02], [-2.24 + s * 0.12, 0.58, 0.35 + s * 0.08], 0.075, 0.075, timber(rnd, 0.15), [0, 0, 1], 0.012); }
  beam(mesh, [-2.5, 0.06, 0.78], [-1.9, 0.92, 0.22], 0.05, 0.05, timber(rnd, 0.1), [0, 1, 0], 0.01);
  addSpike(mesh, { at: [-1.9, 0.92, 0.22], dir: [0.5, 0.5, -0.6], len: 0.25, r: 0.03, sides: 4, color: P.ironRust });
  return {
    mesh, height: 5.85,
    colliders: [
      { center: [-3.4, 0.72, -0.95], size: [2.55, 1.45, 1.65], note: 'stacked logs on skids (back-left)' },
      { center: [0.55, 0.72, 0.5], size: [3.1, 1.44, 1.36], note: 'saw bench + blade + guard' },
      { center: [0.1, 0.45, -1.05], size: [6.75, 0.9, 1.1], note: 'rails + log carriage' },
      { center: [3.5, 0.46, 1.44], size: [2.0, 0.92, 1.3], note: 'plank stack (front opening z>2.25 stays clear)' },
      { center: [-3.72, 0.62, 3.0], size: [1.55, 1.24, 2.0], note: 'hand cart with log + boards' },
      { center: [-3.0, 1.35, -2.33], size: [2.2, 2.7, 0.35], note: 'back tool rack' },
    ],
  };
}

function buildUnderConstruction() {
  const mesh = new ColourMesh(); const rnd = rng(5502);
  const P6 = [[-4.6, POST_Z], [0, POST_Z], [4.6, POST_Z], [-4.6, -POST_Z], [0, -POST_Z], [4.6, -POST_Z]];
  for (const [x, z] of P6) footing(mesh, rnd, x, z);
  // 5 of 6 posts erected (front-right post not yet raised); 2 left frame lines tied
  buildFrame(mesh, rnd, {
    skipPosts: [2],
    ties: [true, true, false], frontPlate: [true, true], backPlate: [true, true],
    rafterStations: [0, 1, 2, 3, 4], purlins: [0, 1, 4, 5], braces: true, barge: [true, false],
  });
  // extra bare rafters stacked on the ridge / leaning ready to go up
  for (let i = 0; i < 3; i += 1) beam(mesh, [-1.4 + i * 0.05, 0.08 + i * 0.16, -1.7], [0.3 + i * 0.05, 0.1 + i * 0.16, 0.9], 0.09, 0.14, timber(rnd, 0.12), [0, 1, 0], 0.014);
  // partial roof patch: back-left slope rows 1..5, x -5.15..1.2 + front eave row strip on the left
  buildRoofPlanks(mesh, rnd, { patch: (sz, k, xc) => (sz < 0 && k >= 1 && xc < 1.2) || (sz > 0 && k >= 4 && xc < -1.2) });
  // rails: first rail laid + 5 sleepers, second rail stacked nearby; carriage frame only (no wheels/log)
  buildRails(mesh, rnd, { sleeperX: [-3.35, -2.4, -1.45, -0.5, 0.45], railSegs: [[-3.55, 0.7], null] });
  beam(mesh, [-3.5, 0.17, -0.35], [0.4, 0.17, -0.35], 0.058, 0.075, mixc(P.iron, P.ironRust, 0.4), [0, 1, 0], 0.01);
  beam(mesh, [-3.45, 0.28, -0.2], [0.45, 0.28, -0.2], 0.058, 0.075, mixc(P.iron, P.ironRust, 0.5), [0, 1, 0], 0.01);
  // bench frame (legs, stretchers, 2 top planks; blade + drive not fitted yet), plus blade disc leaning on a post
  buildBench(mesh, rnd, { mode: 'frame' });
  {
    const sub = new ColourMesh();
    addDisc(sub, { x: 0, y: 0, z: 0, R: BLADE.R, thick: 0.042, axis: 'z', sides: 14, teeth: 16, toothLen: 0.085, toothR: 0.042, faceColFn: (i) => vary(i % 2 ? P.ironLight : P.iron, rnd, 0.08), rimCol: P.iron, toothCol: P.ironLight, hubR: 0.1, hubCol: P.iron });
    // lean the blade against the front-left post (upright, tilted)
    addMesh(mesh, sub, (p) => [p[0] * 0.94 - 4.12, p[1] * 0.94 + 0.54, p[2] + 2.26]);
  }
  // log skids + 2 delivered logs, partial plank stack, timber + stone stacks
  buildLogStack(mesh, rnd, { logs: 'uc' });
  buildPlankStack(mesh, rnd, { mode: 'uc' });
  for (let i = 0; i < 4; i += 1) for (let j = 0; j < 3 - (i > 1 ? 1 : 0); j += 1) beam(mesh, [-2.75 + j * 0.15, 0.09 + i * 0.14, 0.85], [-1.05 + j * 0.15, 0.09 + i * 0.14, 2.15], 0.13, 0.125, vary(i % 2 ? P.timber : PALE, rnd, 0.08), [1, 0, 0], 0.016);
  for (let r = 0; r < 2; r += 1) for (let k = 0; k < 3; k += 1) addStone(mesh, rnd, { center: [1.35 + (r % 2 ? 0.15 : 0), 0.09 + r * 0.19, 1.55 + k * 0.4], size: [0.42, 0.18, 0.34], color: mixc(FS[1], FS[4], rnd() * 0.4), rotY: (rnd() - 0.5) * 9, bevel: 0.03 });
  // scaffold on the right side (+X) with ladder
  {
    const sx0 = 5.08, zs = [-2.1, -0.7, 0.7, 2.1], sc = () => vary(PALE, rnd, 0.08);
    for (const z of zs) { bx(mesh, sx0, 2.1, z, 0.085, 4.2, 0.085, sc(), 0.014); bx(mesh, sx0 + 0.8, 2.1, z, 0.085, 4.2, 0.085, sc(), 0.014); }
    for (const y of [1.45, 2.9, 4.05]) {
      for (const dx of [0, 0.8]) beam(mesh, [sx0 + dx, y, zs[0] - 0.12], [sx0 + dx, y, zs.at(-1) + 0.12], 0.06, 0.095, sc(), [0, 1, 0], 0.012);
      for (const z of zs) beam(mesh, [sx0 - 0.1, y + 0.05, z], [sx0 + 0.9, y + 0.05, z], 0.055, 0.08, sc(), [0, 1, 0], 0.01);
    }
    for (let z = -1.9; z < 1.95; z += 0.44) addPlank(mesh, rnd, { x: sx0 + 0.4, y: 3.0, z: z + 0.17, len: 0.9, wid: 0.42, thick: 0.045, axis: 'x', color: PALE });
    for (let i = 0; i + 1 < zs.length; i += 1) beam(mesh, [sx0, 0.25, zs[i]], [sx0, 1.4, zs[i + 1]], 0.05, 0.085, sc(), [0, 0, 1], 0.012);
  }
  addLadder(mesh, rnd, { from: [3.9, 0.03, -2.95], to: [4.45, 4.05, -2.35], width: 0.44, rungs: 9, sideDir: [1, 0, 0.2] });
  // props: crate, sacks, barrel, sawdust patch, toolbox
  addCrate(mesh, rnd, { x: -0.6, y: 0, z: 2.0, w: 0.58, h: 0.5, d: 0.54, rotY: 6, color: WEATH });
  addSack(mesh, rnd, { x: 3.85, y: 0, z: -1.9, s: 0.9, rotY: 12 });
  addBarrel(mesh, rnd, 4.35, -2.05, { r: 0.28, h: 0.66, rot: 0.3 });
  buildSawdust(mesh, rnd, { cx: 0.6, cz: 1.55, rx: 0.4, rz: 0.3, h: 0.1, scale: 0.9 });
  return {
    mesh, height: 5.75,
    colliders: [
      { center: [-3.4, 0.55, -0.95], size: [2.55, 1.1, 1.65], note: 'log skids + 2 delivered logs' },
      { center: [0.55, 0.6, 0.5], size: [3.1, 1.2, 1.1], note: 'saw bench frame' },
      { center: [0.9, 0.55, 1.55], size: [3.9, 0.9, 1.3], note: 'timber + stone stacks' },
      { center: [5.5, 2.0, 0.0], size: [1.0, 4.0, 4.6], note: 'right-side scaffold' },
      { center: [-3.0, 1.0, -2.33], size: [2.2, 1.6, 0.35], note: 'back tool rack boards (not yet hung)' },
    ],
  };
}

function buildDamaged() {
  const mesh = new ColourMesh(); const rnd = rng(5503);
  const P6 = [[-4.6, POST_Z], [0, POST_Z], [4.6, POST_Z], [-4.6, -POST_Z], [0, -POST_Z], [4.6, -POST_Z]];
  P6.forEach(([x, z], i) => { if (i !== 2) footing(mesh, rnd, x, z, { darken: 0.35 }); });
  // frame: front-right post snapped (lower stub + leaning upper piece), other posts leaning slightly
  buildFrame(mesh, rnd, {
    skipPosts: [2], lean: { 4: [2.5, 1.8] },
    ties: [true, true, false], frontPlate: [true, true], backPlate: [true, true], braces: true, barge: [true, true], charred: 0.28,
  });
  footing(mesh, rnd, 4.6, POST_Z, { darken: 0.4 });
  post(mesh, rnd, 4.6, POST_Z, { h: 1.25, splinter: true, stubTop: true, charred: 0.62 });
  // upper piece of the snapped post, leaning diagonally from the ground up to the plate
  beam(mesh, [4.2, 0.06, 2.92], [4.56, EAVE_Y - 0.16, 2.44], 0.24, 0.24, mixc(P.timberDark, P.char, 0.42), [0, 1, 0], 0.028);
  // roof with a hole on the front (+Z) slope right of the ridge + scorch
  const scorch = [{ p: [2.2, roofY(1.6) + 0.2, 1.6], r: 3.1, k: 0.92 }, { p: [1.2, 4.0, 0.4], r: 2.1, k: 0.45 }];
  const hole = (sz, k, xc, xa, xb) => {
    if (sz < 0) return false;
    // ragged notch from the ridge down through the eave on the front-right (rows 0..5)
    const lo = [0.4, 0.7, 1.3, 1.7, 2.1, 2.5][k], hi = [4.6, 4.4, 4.0, 3.85, 3.7, 3.5][k];
    if (lo === undefined) return false;
    return xc > lo && xc < hi;
  };
  buildRoofPlanks(mesh, rnd, { hole, charred: 0.18, scorch });
  // charred rafters exposed in the hole (stations 4,5,6 on +Z side) + broken hanging purlin
  for (const [st, frac] of [[5, 0.72], [6, 0.66], [4, 0.72], [6, 0.36]]) {
    const x = RAFTER_X[st], z = frac * ROOF_HZ;
    const col = mixc(P.timberDark, P.char, 0.74 + 0.12 * hash3(st, frac * 3, 1.2));
    if (st === 4 && frac > 0.5) {
      // broken rafter: lower stub only, splintered
      beam(mesh, [x, EAVE_Y + 0.02, ROOF_HZ + 0.02], [x, EAVE_Y + 0.9, 1.72], 0.09, 0.14, col, [1, 0, 0], 0.014);
      addSpike(mesh, { at: [x, EAVE_Y + 0.92, 1.7], dir: [-0.1, 0.7, -0.6], len: 0.28, r: 0.07, sides: 4, color: P.charMid });
    } else {
      beam(mesh, [x, RIDGE_Y - 0.1, 0.02], [x, EAVE_Y + 0.03, ROOF_HZ + 0.02], 0.09, 0.14, col, [1, 0, 0], 0.014);
    }
  }
  bx(mesh, 2.7, roofY(0.9) + 0.05, 0.9, 1.6, 0.085, 0.085, mixc(P.timberDark, P.char, 0.62), 0.014, [SLOPE_DEG, 0, 4]);
  bx(mesh, 2.9, roofY(1.8) + 0.05, 1.8, 1.1, 0.085, 0.085, mixc(P.timberDark, P.char, 0.62), 0.014, [SLOPE_DEG, 0, -3]);
  // bench: broken front-right leg + drooping table end; blade still mounted (tilted guard gone one side)
  buildBench(mesh, rnd, { mode: 'broken', charred: 0.18, darken: 0.1 });
  bladeDisc(mesh, rnd, {});
  beam(mesh, [BLADE.x, BLADE.y, -0.14], [BLADE.x, BLADE.y, 0.74], 0.06, 0.06, P.ironRust, [0, 1, 0], 0.01);
  // arbor pulley + fallen guard plank on the ground
  addDisc(mesh, { x: BLADE.x, y: BLADE.y, z: -0.05, R: 0.23, thick: 0.1, axis: 'z', sides: 12, faceColFn: (i) => vary(i % 2 ? P.timber : P.timberDark, rnd, 0.07), rimCol: P.iron, hubR: 0.08, hubCol: P.iron });
  addBox(mesh, { center: [1.75, 0.09, 1.42], size: [0.9, 0.055, 0.3], bevel: 0.014, color: mixc(P.timberDark, P.char, 0.35), basis: eulerBasis([0, 28, 4]) });
  // line shaft hangs askew from one hanger; belt snapped and dangling
  beam(mesh, [-1.6, 2.95, -0.62], [2.6, 3.12, -0.62], 0.055, 0.055, P.ironRust, [0, 1, 0], 0.01);
  addDisc(mesh, { x: BLADE.x, y: 3.02, z: -0.62, R: 0.42, thick: 0.13, axis: 'x', sides: 12, faceColFn: (i) => vary(i % 2 ? P.timber : P.timberDark, rnd, 0.07), rimCol: P.iron, hubR: 0.1, hubCol: P.iron });
  beam(mesh, [BLADE.x, 2.62, -0.62], [BLADE.x + 0.1, 2.05, -0.35], 0.13, 0.022, mixc(P.timberDeep, P.char, 0.3), [0, 0, 1], 0);
  // derailed carriage: rear bunk intact, front bunk snapped, log dropped and rolled
  buildRails(mesh, rnd, { darken: 0.2, missing: [6] });
  buildCarriage(mesh, rnd, { mode: 'broken', x: 1.75, darken: 0.35, charred: 0.15 });
  // toppled log stack: 2 logs left on skids, 3 rolled onto the ground by the cart / front-left
  for (const sx of LOG_SKIDS) bx(mesh, sx, 0.065, -0.95, 0.14, 0.13, 1.72, vary(P.timberDark, rnd, 0.08), 0.018);
  addLog(mesh, rnd, { x: -3.4, y: 0.35, z: -1.4, len: 2.7, r: 0.22, axis: 'x', tilt: 0, darken: 0.15 });
  addLog(mesh, rnd, { x: -3.35, y: 0.35, z: -0.9, len: 2.65, r: 0.22, axis: 'x', yaw: 4, darken: 0.15 });
  addLog(mesh, rnd, { x: -2.85, y: 0.24, z: 0.55, len: 2.4, r: 0.22, axis: 'x', yaw: 22, darken: 0.1 });
  addLog(mesh, rnd, { x: -1.55, y: 0.24, z: 2.15, len: 2.1, r: 0.22, axis: 'x', yaw: -14, darken: 0.12 });
  addLog(mesh, rnd, { x: -3.9, y: 0.7, z: -0.05, len: 2.2, r: 0.2, axis: 'x', yaw: 35, tilt: 9, darken: 0.15 });
  // plank stack: upper layers slid off; 5 planks strewn on the ground right/front
  buildPlankStack(mesh, rnd, { mode: 'damaged', darken: 0.15 });
  const plankScatter = [[2.3, 0.1, 2.15, 2.0, 24, 3, 0.12], [3.05, 0.16, 2.35, 1.9, -16, -8, 0.1], [4.1, 0.1, 2.25, 1.8, 62, 4, 0.14], [1.55, 0.3, 2.55, 1.8, -8, 12, 0.08], [2.75, 0.36, 2.05, 2.0, 12, 18, 0.06]];
  for (const [px, py, pz, len, ry, rz, dy] of plankScatter) addPlank(mesh, rnd, { x: px, y: py + 0.03, z: pz, len, wid: 0.27, thick: 0.06, axis: 'x', rotY: ry, rotZ: rz, color: mixc(PALE, P.timberGrey, 0.3 + dy) });
  // tool rack: half the tools knocked off, boards skewed
  buildToolRack(mesh, rnd, { mode: 'full', charred: 0.32 });
  bx(mesh, -2.9, 1.2, -2.1, 1.25, 0.16, 0.02, mixc(P.iron, P.ironRust, 0.4), 0.004, [0, 24, -12]);
  // cart still standing with load (a board slid off)
  addMesh(mesh, makeCartSub(rnd, { load: true }), (p) => [p[0] - 3.72, p[1], p[2] + 2.02]);
  addPlank(mesh, rnd, { x: -3.4, y: 0.06, z: 1.35, len: 1.4, wid: 0.24, thick: 0.05, axis: 'z', rotY: 34, color: mixc(PALE, CUT, 0.4) });
  addBarrel(mesh, rnd, 4.35, -2.05, { r: 0.29, h: 0.62, rot: 0.5, broken: true });
  addSack(mesh, rnd, { x: 4.25, y: 0, z: -1.35, s: 0.9, rotY: 38, lying: true, darken: 0.15 });
  addCrate(mesh, rnd, { x: -0.75, y: 0, z: 2.05, w: 0.6, h: 0.44, d: 0.56, rotY: 24, darken: 0.25 });
  buildSawdust(mesh, rnd, { cx: 1.55, cz: 1.75, rx: 0.85, rz: 0.6, h: 0.16, darken: 0.48 });
  buildSawdust(mesh, rnd, { cx: 0.3, cz: 1.45, rx: 0.4, rz: 0.3, h: 0.09, darken: 0.3, scale: 0.9 });
  // graded sooty rubble: roof debris under the hole + stones/wood around the snapped post
  addRubblePile(mesh, rnd, { cx: 2.25, cz: 1.95, rx: 1.05, rz: 0.8, count: 8, yMax: 0.32, big: 0.3, small: 0.11, darken: 0.45, tiles: 0, wood: 4 });
  addRubblePile(mesh, rnd, { cx: 4.35, cz: 2.65, rx: 0.7, rz: 0.65, count: 6, yMax: 0.3, big: 0.3, small: 0.11, darken: 0.42, tiles: 0, wood: 3 });
  addAshMound(mesh, rnd, { cx: 2.3, cz: 0.9, rx: 1.2, rz: 0.9, h: 0.06 });
  return {
    mesh, height: 5.85,
    colliders: [
      { center: [-3.3, 0.55, -0.9], size: [2.5, 1.1, 1.7], note: 'remaining + toppled logs' },
      { center: [0.55, 0.65, 0.5], size: [3.1, 1.3, 1.4], note: 'broken saw bench + blade' },
      { center: [0.1, 0.45, -1.05], size: [6.75, 0.9, 1.1], note: 'rails + derailed carriage' },
      { center: [3.4, 0.45, 1.45], size: [2.4, 0.9, 1.5], note: 'toppled plank stack + fallen planks' },
      { center: [-3.72, 0.62, 3.0], size: [1.55, 1.24, 2.0], note: 'hand cart' },
      { center: [4.45, 0.4, 2.65], size: [1.1, 0.8, 1.2], note: 'snapped post + rubble (front opening x 0.35..3.65 stays clear)' },
    ],
  };
}

function buildDestroyed() {
  const mesh = new ColourMesh(); const rnd = rng(5504);
  const P6 = [[-4.6, POST_Z], [0, POST_Z], [4.6, POST_Z], [-4.6, -POST_Z], [0, -POST_Z], [4.6, -POST_Z]];
  // footings survive (front-right one toppled)
  P6.forEach(([x, z], i) => footing(mesh, rnd, x, z, { darken: 0.45, toppled: i === 2 }));
  // charred snapped post stubs at the original post grid (heights 0.7..1.9)
  const stubs = [[-4.6, POST_Z, 1.85, -5], [0, POST_Z, 1.05, 7], [-4.6, -POST_Z, 1.35, 4], [0, -POST_Z, 1.65, -6], [4.6, -POST_Z, 0.85, 8]];
  for (const [x, z, h, lz] of stubs) {
    bx(mesh, x, h / 2, z, 0.25, h, 0.25, charC(rnd, 0.68), 0.028, [0, 0, lz]);
    addSpike(mesh, { at: [x, h, z], dir: [0.04, 1, -lz * 0.02], len: 0.34, r: 0.095, sides: 5, color: mixc(P.timberDark, P.char, 0.6), phase: rnd() });
  }
  // fallen post beam (snapped column) across the back-left, grounded
  beam(mesh, [-4.55, 0.36, 2.05], [-2.0, 0.18, 1.15], 0.24, 0.24, charC(rnd, 0.6), [0, 1, 0], 0.028);
  addSpike(mesh, { at: [-2.0, 0.18, 1.15], dir: [0.9, 0.1, -0.42], len: 0.32, r: 0.085, sides: 5, color: P.charMid });
  // ===== collapsed planked roof planes (grounded, low tilt, charred undersides/rafters) =====
  buildFallenRoofPanel(mesh, rnd, { w: 5.0, d: 3.3, rows: 5, x: 1.15, z: -0.55, rot: [-82, 18, 3], minY: 0.42, charred: 0.72 });
  buildFallenRoofPanel(mesh, rnd, { w: 4.2, d: 2.7, rows: 4, x: -2.55, z: -0.75, rot: [-72, 118, -6], minY: 0.3, charred: 0.76 });
  buildFallenRoofPanel(mesh, rnd, { w: 3.0, d: 2.3, rows: 3, x: -1.1, z: 2.05, rot: [-86, -28, 4], minY: 0.1, charred: 0.66 });
  // charred rafter stubs poking out of the collapsed roof planes + a snapped purlin
  // charred ridge beam + grounded rafters + purlins
  beam(mesh, [-3.1, 0.82, -1.75], [2.6, 0.56, -0.25], 0.17, 0.19, charC(rnd, 0.62), [0, 1, 0], 0.024);
  for (const [x0, z0, x1, z1, y0, y1] of [[-2.9, 1.55, -0.3, 2.5, 0.3, 0.62], [0.4, -2.2, 2.5, -0.9, 0.5, 0.9], [1.8, 1.4, 3.9, 2.25, 0.26, 0.5], [-4.2, -0.2, -2.2, -1.75, 0.3, 0.7]]) {
    beam(mesh, [x0, y0, z0], [x1, y1, z1], 0.09, 0.13, charC(rnd, 0.64), [0, 1, 0], 0.014);
  }
  for (const [px, py, pz, len, ry, rz] of [[1.6, 0.62, 1.85, 3.2, 34, 6], [-2.2, 0.72, -2.1, 2.6, -22, -9]]) {
    addBox(mesh, { center: [px, py, pz], size: [len, 0.085, 0.085], bevel: 0.014, color: charC(rnd, 0.62), basis: eulerBasis([0, ry, rz]) });
  }
  for (const [x0, y0, z0, x1, y1, z1] of [[2.9, 0.7, -0.9, 3.4, 1.5, -1.25], [-2.9, 0.55, 0.2, -3.5, 1.38, 0.55], [0.4, 0.62, 0.9, 1.0, 1.28, 1.35], [-0.4, 0.36, 2.2, -0.9, 0.95, 2.55]]) {
    beam(mesh, [x0, y0, z0], [x1, y1, z1], 0.09, 0.13, charC(rnd, 0.7), [0, 1, 0], 0.014);
    addSpike(mesh, { at: [x1, y1, z1], dir: [x1 - x0, y1 - y0, z1 - z0], len: 0.22, r: 0.065, sides: 4, color: P.charMid });
  }
  // ===== broken saw bench: collapsed legs, tilted top planks, blade lying flat on rubble =====
  for (const [x, y, z, len, wid, ry, rx, rz, c] of [[0.3, 0.34, 0.65, 2.6, 0.26, 12, 8, 10, P.plank], [0.9, 0.18, 0.95, 2.2, 0.25, -18, 4, -5, PALE], [-0.35, 0.14, 1.25, 2.1, 0.25, 30, 3, 2, P.plank], [1.85, 0.26, 0.35, 1.6, 0.25, -32, 12, -14, PALE], [0.55, 0.5, 0.62, 2.0, 0.25, 6, 16, 20, P.plank]]) {
    addBox(mesh, { center: [x, y, z], size: [len, 0.07, wid], bevel: 0.014, color: mixc(vary(c, rnd, 0.08), P.char, 0.62), edgeColor: P.timberDark, basis: eulerBasis([rx, ry, rz]) });
  }
  for (const [x, z, ry, rz, len] of [[-0.5, 0.1, 22, 72, 0.95], [1.85, 1.1, -35, 78, 0.9], [0.05, 1.35, 58, 84, 0.85]]) {
    addBox(mesh, { center: [x, 0.18, z], size: [0.16, len, 0.16], bevel: 0.022, color: charC(rnd, 0.5), basis: eulerBasis([0, ry, rz]) });
  }
  // circular saw blade lying on the rubble (flat, slight tilt) + arbor + big drive pulley on the ground
  bladeDisc(mesh, rnd, { x: 2.25, y: 0, z: 2.35, tiltZ: 62 });
  addDisc(mesh, { x: 0.42, y: 0.26, z: 1.72, R: 0.23, thick: 0.1, axis: 'y', sides: 12, faceColFn: (i) => vary(i % 2 ? P.timber : P.timberDark, rnd, 0.07), rimCol: P.iron, hubR: 0.08, hubCol: P.iron });
  {
    const sub = new ColourMesh();
    addDisc(sub, { x: 0, y: 0, z: 0, R: 0.42, thick: 0.13, axis: 'z', sides: 12, faceColFn: (i) => vary(i % 2 ? P.timber : P.timberDark, rnd, 0.07), rimCol: P.iron, hubR: 0.1, hubCol: P.iron });
    addGrounded(mesh, sub, { minY: 0.12, x: 2.75, z: 0.45, rot: [-78, 32, 6] });
  }
  beam(mesh, [0.6, 0.16, 1.3], [1.9, 0.2, 1.65], 0.06, 0.06, P.ironRust, [0, 1, 0], 0.01);
  // ===== spilled logs across the front + 2 remaining on skids =====
  for (const sx of LOG_SKIDS) bx(mesh, sx, 0.065, -0.95, 0.14, 0.13, 1.72, vary(P.timberDark, rnd, 0.08), 0.018);
  addLog(mesh, rnd, { x: -3.4, y: 0.35, z: -1.35, len: 2.7, r: 0.22, axis: 'x', darken: 0.25 });
  addLog(mesh, rnd, { x: -3.3, y: 0.35, z: -0.85, len: 2.6, r: 0.22, axis: 'x', yaw: 5, darken: 0.2 });
  const logs = [[-2.6, 0.28, 0.45, 2.5, 24, 0.15], [-0.9, 0.26, 2.25, 2.3, -18, 0.15], [0.15, 0.28, -0.35, 2.4, 62, 0.2], [2.55, 0.3, 2.45, 2.2, -8, 0.15], [3.6, 0.55, 1.0, 2.2, 44, 0.2], [-4.0, 0.3, 1.15, 2.0, 78, 0.15]];
  for (const [x, y, z, len, ry, dk] of logs) addLog(mesh, rnd, { x, y, z, len, r: 0.22, axis: 'x', yaw: ry, darken: dk });
  // smashed carriage + rails: rails intact but bent end, bunks tossed, wheels off, log smashed under roof panel
  buildRails(mesh, rnd, { darken: 0.45, missing: [1, 5, 7] });
  addBox(mesh, { center: [1.45, 0.44, -1.1], size: [0.15, 0.15, 1.45], bevel: 0.02, color: charC(rnd, 0.45), basis: eulerBasis([8, 24, 14]) });
  addBox(mesh, { center: [2.25, 0.2, -0.55], size: [0.14, 0.14, 1.25], bevel: 0.02, color: charC(rnd, 0.45), basis: eulerBasis([12, -32, 4]) });
  addDisc(mesh, { x: 1.55, y: 0.15, z: -0.5, R: 0.15, thick: 0.08, axis: 'z', sides: 10, faceColFn: (i) => vary(P.iron, rnd, 0.08), rimCol: P.ironRust, hubR: 0.06, hubCol: P.ironLight });
  addDisc(mesh, { x: 3.05, y: 0.13, z: -1.85, R: 0.15, thick: 0.08, axis: 'z', sides: 10, faceColFn: (i) => vary(P.iron, rnd, 0.08), rimCol: P.ironRust, hubR: 0.06, hubCol: P.ironLight });
  // shattered plank stack: 9 planks scattered on the right / front-right
  const planks = [[2.5, 0.06, 1.35, 2.0, 18, 3, 0.45], [3.15, 0.12, 1.65, 1.9, -22, -6, 0.45], [4.05, 0.07, 1.5, 1.9, 58, 4, 0.42], [3.55, 0.24, 1.1, 1.9, 12, 14, 0.4], [2.9, 0.3, 2.1, 1.8, -30, 18, 0.35], [4.3, 0.34, 0.55, 1.8, 74, -12, 0.38], [1.85, 0.12, 2.55, 1.7, 10, 6, 0.3], [3.45, 0.1, -0.15, 1.9, 38, -4, 0.4], [2.2, 0.4, 1.45, 1.8, -8, 24, 0.25]];
  for (const [px, py, pz, len, ry, rz, dk] of planks) addPlank(mesh, rnd, { x: px, y: py + 0.03, z: pz, len, wid: 0.27, thick: 0.06, axis: 'x', rotY: ry, rotZ: rz, color: mixc(mixc(PALE, P.timberGrey, 0.4), P.char, dk + 0.1) });
  // collapsed tool rack + scattered tools
  buildToolRack(mesh, rnd, { mode: 'collapsed' });
  // overturned hand cart on its side at front-left (grounded by rotation)
  {
    const sub = makeCartSub(rnd, { load: false, charred: 0.35 });
    addGrounded(mesh, sub, { minY: 0.03, x: -3.55, z: 2.5, rot: [0, 28, 76] });
    addLog(mesh, rnd, { x: -3.2, y: 0.26, z: 3.2, len: 1.6, r: 0.2, axis: 'x', yaw: 12, darken: 0.25 });
  }
  // burst sacks, broken barrel, crate, blackened sawdust mounds
  addBarrel(mesh, rnd, 4.35, -2.0, { r: 0.29, h: 0.38, rot: 0.9, broken: true, stave: mixc(P.timberDark, P.char, 0.42) });
  addSack(mesh, rnd, { x: 4.15, y: 0, z: -1.2, s: 0.9, rotY: 44, lying: true, darken: 0.42 });
  addSack(mesh, rnd, { x: -0.55, y: 0, z: 1.5, s: 0.86, rotY: -20, darken: 0.4, color: P.burlapLight });
  addCrate(mesh, rnd, { x: 0.35, y: 0.16, z: 1.95, w: 0.6, h: 0.42, d: 0.56, rotY: 32, darken: 0.55 });
  buildSawdust(mesh, rnd, { cx: 1.7, cz: 1.85, rx: 0.95, rz: 0.7, h: 0.15, darken: 0.7 });
  buildSawdust(mesh, rnd, { cx: 0.1, cz: 1.9, rx: 0.5, rz: 0.4, h: 0.1, darken: 0.62, scale: 0.9 });
  // ash + graded sooty rubble (fieldstone chips, charred wood, roof-plank splinters — no tiles)
  addAshMound(mesh, rnd, { cx: 0.4, cz: 0.3, rx: 3.0, rz: 2.4, h: 0.11 });
  addRubblePile(mesh, rnd, { cx: 0.9, cz: 0.2, rx: 2.5, rz: 2.2, count: 28, yMax: 0.9, big: 0.48, small: 0.15, darken: 0.7, tiles: 0, wood: 13 });
  addRubblePile(mesh, rnd, { cx: -2.5, cz: 1.3, rx: 1.5, rz: 1.4, count: 14, yMax: 0.55, big: 0.36, small: 0.12, darken: 0.56, tiles: 0, wood: 7 });
  addRubblePile(mesh, rnd, { cx: 3.3, cz: 1.5, rx: 1.35, rz: 1.3, count: 13, yMax: 0.55, big: 0.36, small: 0.12, darken: 0.62, tiles: 0, wood: 6 });
  addRubblePile(mesh, rnd, { cx: 2.3, cz: -1.7, rx: 1.4, rz: 1.0, count: 11, yMax: 0.5, big: 0.34, small: 0.12, darken: 0.6, tiles: 0, wood: 5 });
  return {
    mesh, height: 3.4,
    colliders: [
      { center: [0.75, 0.65, -0.35], size: [4.9, 1.3, 4.2], note: 'collapsed roof plane + rubble mound (centre)' },
      { center: [-2.65, 0.6, -0.55], size: [3.6, 1.2, 3.2], note: 'fallen roof panel + post stubs (back-left)' },
      { center: [-1.35, 0.35, 2.2], size: [3.0, 0.7, 2.2], note: 'front-left roof panel + scattered logs' },
      { center: [3.2, 0.45, 1.35], size: [2.7, 0.9, 2.6], note: 'shattered plank stack + log + rubble' },
      { center: [-3.55, 0.55, 2.85], size: [1.9, 1.1, 2.0], note: 'overturned hand cart' },
      { center: [1.85, 0.3, 2.0], size: [2.4, 0.6, 1.5], note: 'fallen saw blade + bench wreckage' },
    ],
  };
}

writeAsset({
  assetId: ASSET_ID, title: 'Sawmill (open-sided timber sawshed with saw rig + log carriage)', kind: 'building', rootBase: 'Sawmill',
  footprint: { width: 10.78, depth: 6.93, shed_w: 10.32, shed_d: 6.10, note: 'intact bounds 10.78 x 6.93 m (x -5.39..+5.39 ridge-cap ends, z -3.15..+3.78 rear eave to cart handles/legs at front-left); ridge 5.62 m + caps 5.85 m. Shed posts at x -4.6/0/+4.6, z ±2.4; open front on +Z with the right-hand bay (x 0.35..3.65, z 2.25..2.9) kept free of colliders.' },
  doorDirection: '+Z', doorClearance: { x_min: 0.35, x_max: 3.65, z: 2.25, floor_y: 0.0, height: 2.2, note: 'open-sided sawshed: front-right bay between the centre post and the right post is the walk-in opening; kept free of colliders in intact + damaged' },
  regionTag: 'temperate_village', lod1Begin: 45.0,
  paletteNote: 'weathered red-brown planked roof (same family as the pair tile roofs), heavy dark timber frame on fieldstone footings, pale cut-wood sawdust + fresh boards, iron rails, blade and machinery belts',
  statesNote: 'under_construction: 6 stone footings + 5 posts, half frame (left plates/ties/kingposts, 5 rafter pairs, 4 purlins), roof plank patch (back-left slope + front eave strip, no barge right), rails half laid, bench frame (no blade/drive), log skids + 2 logs, partial plank stack + timber/stone stacks, right-side scaffold + ladder. intact: full 6-post frame, planked roof + ridge caps + moss, saw bench with vertical toothed blade/guard/arbor pulley/belt + overhead line shaft + big pulley, iron rails + flanged-wheel log carriage with clamped log, 6-log stack, 4-layer plank stack, 3 sawdust mounds, tool rack (crosscut/frame saws, mallet, axe), hand cart with log + boards, barrel/crate/sacks, sawhorse + peavey. damaged: roof hole on front slope right of ridge with charred broken rafters + purlin, snapped front-right post (stub + leaning upper piece), broken bench leg/drooping top + fallen guard, derailed carriage with dropped log, toppled log stack (3 rolled), slipped plank stack + strewn boards, half-collapsed tool rack, scorch, rubble/ash. destroyed: 6 footings (one toppled), 5 charred post stubs + fallen column, 3 grounded collapsed planked roof planes (charred undersides + rafters), fallen ridge/rafters/purlins, broken bench planks + legs, saw blade lying flat on rubble, big drive pulley on ground, smashed carriage + scattered logs (2 left on skids, 6 rolled), 9 strewn planks, collapsed tool rack, overturned hand cart, burst sacks + broken barrel + ash + graded sooty rubble.',
  states: [['under_construction', buildUnderConstruction], ['intact', buildIntact], ['damaged', buildDamaged], ['destroyed', buildDestroyed]],
});
