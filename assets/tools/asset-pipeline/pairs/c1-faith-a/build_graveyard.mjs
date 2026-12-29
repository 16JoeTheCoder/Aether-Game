#!/usr/bin/env node
// build_graveyard.mjs - Pair C Wave 2: GRAVEYARD static prop set (single 'ruined' state + LOD1).
// ~10 x 8 m walled churchyard: low stone boundary wall + gate posts (iron gate leaf ajar),
// 13 varied headstones/markers/crosses (several leaning/nibbled), bare dead tree, 4 grave mounds,
// ledger tomb slab, stone urn on pedestal, lantern on the gate post, grass tufts. Budget 6 000 tris.
//
//   node assets/tools/asset-pipeline/pairs/c1-faith-a/build_graveyard.mjs [--no-lod]
import {
  ColourMesh, P, addBox, addBeam, addBlob, addSpike, addDiamond, addStone, addLathe, addRubblePile, addMesh,
  clamp01, smooth, pick, vary, mixc, scalec, hash3, rng, eulerBasis, applyBasis, vadd, DEG, getLod1,
} from './lib_faith.mjs';
import {
  emitSingle, writeMeta, sootAt, pickMasonry, addLowStoneWall, addUrn, addIronLantern, addDeadTree, addGrassTuft,
  addGraveMound, addGateLeaf, mulBasis,
} from './lib_wave2.mjs';

const ID = 'graveyard';
const WALL_X = 4.7, BACK_Z = -3.7, FRONT_Z = 3.1;
/** Weathered cool grey churchyard stone (biased away from the warm cream palette). */
const gPick = (rnd, darken = 0.1) => mixc(pickMasonry(rnd, darken + 0.16), mixc(P.stone[1], P.stone[3], 0.4), 0.34);

// ─── headstone helpers ──────────────────────────────────────────────────────────────────────
/** Extruded semicircular (or chipped) arch prism on top of a headstone body. Local coords via `at`. */
function addArchTop(mesh, at, w, t, segs, col, colEdge, nibbled, seed = 0) {
  const r = w / 2 - 0.012;
  const a0 = nibbled ? 0.42 + (seed % 3) * 0.1 : 0;           // chip one shoulder
  const a1 = nibbled && seed % 2 ? Math.PI - 0.3 : Math.PI;
  const n = nibbled ? segs - 1 : segs;
  const pts = [];
  for (let i = 0; i <= n; i += 1) { const a = a0 + ((a1 - a0) * i) / n; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
  const zf = t / 2, zb = -t / 2;
  const ctr = [0, 0];
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[i], p1 = pts[i + 1];
    // front face (+Z outward): order so cross product points +Z
    mesh.tri(at(ctr[0], ctr[1], zf), at(p0[0], p0[1], zf), at(p1[0], p1[1], zf), col);
    // back face (-Z outward)
    mesh.tri(at(ctr[0], ctr[1], zb), at(p1[0], p1[1], zb), at(p0[0], p0[1], zb), scalec(col, 0.82));
    // rim (outer edge)
    if (!nibbled || i !== 0) {
      mesh.quad(at(p0[0], p0[1], zf), at(p0[0], p0[1], zb), at(p1[0], p1[1], zb), at(p1[0], p1[1], zf), colEdge);
    }
  }
  // broken chord face on the nibbled shoulder
  if (nibbled) mesh.quad(at(pts[0][0], pts[0][1], zf), at(pts[0][0], pts[0][1], zb), at(ctr[0], 0, zb), at(ctr[0], 0, zf), scalec(col, 0.7));
}

function addSlabHead(mesh, rnd, { x, z, rotY = 0, tilt = 0, w = 0.62, h = 0.92, t = 0.14, top = 'round', nibbled = false, seed = 0, base = true }) {
  const c = gPick(rnd, 0.1);
  if (getLod1()) {
    addBox(mesh, { center: [x, h / 2, z], size: [w, h, t + 0.02], bevel: 0, color: c, basis: eulerBasis([0, rotY, tilt]) });
    return;
  }
  const B = eulerBasis([0, rotY, tilt]);
  const at = (lx, ly, lz) => vadd([x, 0, z], applyBasis(B, [lx, ly, lz]));
  // footing slab
  if (base) addBox(mesh, { center: at(0, 0.07, 0), size: [w + 0.2, 0.14, t + 0.16], bevel: 0, color: mixc(c, P.stoneDark, 0.28), basis: B });
  // body slab (from top of footing to arch spring)
  const bodyH = top === 'flat' ? h - 0.12 : h - w * 0.42;
  addBox(mesh, { center: at(0, 0.12 + bodyH / 2, 0), size: [w, bodyH, t], bevel: 0.02, color: c, edgeColor: scalec(c, 1.12), basis: B });
  const edge = mixc(c, P.stoneLight, 0.22);
  if (top === 'round' || top === 'flat') {
    if (top === 'round') addArchTop(mesh, (lx, ly, lz) => at(lx, 0.12 + bodyH + ly, lz), w, t, nibbled ? 5 : 6, mixc(c, P.stone[2], 0.2), edge, nibbled, seed);
    else addBox(mesh, { center: at(0, 0.12 + bodyH + 0.045, 0), size: [w * 0.9, 0.09, t + 0.03], bevel: 0.018, color: edge, basis: B });
  } else if (top === 'pointed') {
    // triangular gable prism
    const yb = 0.12 + bodyH, yt = yb + w * 0.62, ww = w / 2, zf = t / 2, zb = -t / 2;
    const tri = (z2, col2, flip) => {
      const p0 = at(-ww, yb, z2), p1 = at(ww, yb, z2), p2 = at(0, yt, z2);
      if (flip) mesh.tri(p0, p1, p2, col2); else mesh.tri(p0, p2, p1, col2);
    };
    tri(zf, c, true); tri(zb, scalec(c, 0.82), false);
    for (const sx of [-1, 1]) {
      const x0 = sx * ww;
      mesh.quad(at(x0, yb, zf), at(x0, yb, zb), at(0, yt, zb), at(0, yt, zf), edge);
    }
  }
  // carved incised lines / cross on the face (cheap flat strip)
  if (!getLod1() && seed % 2 === 0) {
    addBox(mesh, { center: at(0, 0.12 + bodyH * 0.62, t / 2 + 0.012), size: [0.055, bodyH * 0.42, 0.035], bevel: 0, color: mixc(c, P.stoneDark, 0.55), basis: B });
    addBox(mesh, { center: at(0, 0.12 + bodyH * 0.70, t / 2 + 0.012), size: [w * 0.34, 0.055, 0.035], bevel: 0, color: mixc(c, P.stoneDark, 0.55), basis: B });
  }
  if (nibbled) {
    addStone(mesh, rnd, { center: [x + Math.cos(rotY * DEG) * (w / 2 + 0.22) + (rnd() - 0.5) * 0.12, 0.045, z + 0.18 + (rnd() - 0.5) * 0.15], size: [0.2, 0.09, 0.17], color: scalec(c, 0.88), rotY: rnd() * 180, bevel: 0.018 });
  }
}

function addStoneCross(mesh, rnd, { x, z, rotY = 0, tilt = 0, h = 1.35, w = 0.62, arm = 0.17, ring = false, darken = 0.08 }) {
  const c = gPick(rnd, darken + 0.08);
  const B = eulerBasis([0, rotY, tilt]);
  const at = (lx, ly, lz) => vadd([x, 0, z], applyBasis(B, [lx, ly, lz]));
  if (getLod1()) { addBox(mesh, { center: at(0, h / 2, 0), size: [0.2, h, 0.18], bevel: 0, color: c, basis: B }); addBox(mesh, { center: at(0, h * 0.68, 0), size: [w, 0.2, 0.18], bevel: 0, color: c, basis: B }); return; }
  // stepped base + plinth
  addBox(mesh, { center: at(0, 0.08, 0), size: [0.56, 0.16, 0.52], bevel: 0, color: mixc(c, P.stoneDark, 0.25), basis: B });
  addBox(mesh, { center: at(0, 0.27, 0), size: [0.42, 0.22, 0.4], bevel: 0, color: c, basis: B });
  // shaft + arms
  addBox(mesh, { center: at(0, 0.38 + (h - 0.38) / 2, 0), size: [arm, h - 0.38, arm * 0.86], bevel: 0.02, color: mixc(c, P.stone[2], 0.2), edgeColor: scalec(c, 1.12), basis: B });
  addBox(mesh, { center: at(0, 0.38 + (h - 0.38) * 0.68, 0), size: [w, arm, arm * 0.86], bevel: 0.02, color: mixc(c, P.stone[2], 0.14), edgeColor: scalec(c, 1.12), basis: B });
  addDiamond(mesh, at(0, 0.38 + (h - 0.38) * 0.68, 0.1), 0.09, mixc(c, P.stoneLight, 0.35), 1.0);
  if (ring) {
    // celtic ring: 8 fat segments around the crossing
    const cy = 0.38 + (h - 0.38) * 0.68, rr = 0.24;
    for (let i = 0; i < 8; i += 1) {
      const a0 = (i / 8) * Math.PI * 2, a1 = ((i + 1) / 8) * Math.PI * 2;
      const p0 = at(Math.cos(a0) * rr, cy + Math.sin(a0) * rr, 0), p1 = at(Math.cos(a1) * rr, cy + Math.sin(a1) * rr, 0);
      addBeam(mesh, { from: p0, to: p1, width: 0.115, height: 0.12, bevel: 0, color: mixc(c, P.stoneLight, 0.14), up: [0, 0, 1].map((_, k) => B[k][2]) });
    }
  }
}
function addIronCross(mesh, rnd, { x, z, rotY = 0, tilt = 0, h = 1.3, w = 0.56 }) {
  const ic = mixc(P.iron, P.ironLight, 0.4);
  const B = eulerBasis([0, rotY, tilt]);
  const at = (lx, ly, lz) => vadd([x, 0, z], applyBasis(B, [lx, ly, lz]));
  if (getLod1()) { addBox(mesh, { center: at(0, h / 2, 0), size: [0.14, h, 0.1], bevel: 0, color: ic, basis: B }); return; }
  addStone(mesh, rnd, { center: [x, 0.1, z], size: [0.46, 0.2, 0.44], color: mixc(P.stone[1], P.stoneDark, 0.3), bevel: 0, rotY });
  addBox(mesh, { center: at(0, 0.2 + 0.14, 0), size: [0.28, 0.2, 0.26], bevel: 0.022, color: mixc(P.stone[2], P.stoneDark, 0.3), basis: B });
  addBeam(mesh, { from: at(0, 0.34, 0), to: at(0, h, 0), width: 0.06, height: 0.075, bevel: 0.012, color: ic, up: [0, 0, 1].map((_, k) => B[k][2]) });
  addBeam(mesh, { from: at(-w / 2, 0.34 + (h - 0.34) * 0.68, 0), to: at(w / 2, 0.34 + (h - 0.34) * 0.68, 0), width: 0.055, height: 0.07, bevel: 0.012, color: ic });
  addDiamond(mesh, at(0, h + 0.03, 0), 0.075, ic, 1.35);
}
function addObelisk(mesh, rnd, { x, z, rotY = 0, tilt = 0, h = 1.45 }) {
  const c = gPick(rnd, 0.08);
  if (getLod1()) { addBox(mesh, { center: [x, h / 2, z], size: [0.34, h, 0.34], bevel: 0, color: c, basis: eulerBasis([0, rotY, tilt]) }); return; }
  addStone(mesh, rnd, { center: [x, 0.09, z], size: [0.6, 0.18, 0.6], color: mixc(c, P.stoneDark, 0.25), bevel: 0.026, rotY });
  addStone(mesh, rnd, { center: [x, 0.29, z], size: [0.44, 0.22, 0.44], color: c, bevel: 0.026, rotY });
  const B = eulerBasis([0, rotY, tilt]);
  const sub = new ColourMesh();
  addLathe(sub, {
    sides: 4, phase: Math.PI / 4, profile: [[0.19, 0], [0.165, 0.16], [0.085, h - 0.42], [0.02, h - 0.22]],
    colFn: (b, i) => (b < 0 ? mixc(c, P.stoneDark, 0.4) : b === 0 ? c : b === 1 ? mixc(c, P.stoneLight, 0.12) : vary(mixc(c, P.stoneLight, 0.3), rnd, 0.06)),
  });
  const fn = (p) => vadd([x, 0.4, z], applyBasis(B, p));
  addMesh(mesh, sub, fn);
}

// ─── build the set ──────────────────────────────────────────────────────────────────────────
function buildGraveyard() {
  const mesh = new ColourMesh(); const rnd = rng(6101);
  const lod = getLod1();

  // boundary walls (stone, low) — far LOD uses 4 plain slabs
  if (lod) {
    const wc = mixc(P.stone[1], P.stoneDark, 0.25);
    addBox(mesh, { center: [0, 0.36, BACK_Z], size: [2 * WALL_X + 0.4, 0.72, 0.46], bevel: 0, color: wc });
    addBox(mesh, { center: [-WALL_X, 0.34, -0.35], size: [0.46, 0.68, 6.9], bevel: 0, color: scalec(wc, 0.92) });
    addBox(mesh, { center: [WALL_X, 0.34, -0.35], size: [0.46, 0.68, 6.9], bevel: 0, color: scalec(wc, 0.88) });
    addBox(mesh, { center: [-3.25, 0.28, FRONT_Z], size: [2.9, 0.56, 0.44], bevel: 0, color: scalec(wc, 0.9) });
    addBox(mesh, { center: [3.25, 0.28, FRONT_Z], size: [2.9, 0.56, 0.44], bevel: 0, color: scalec(wc, 0.86) });
  } else {
    addLowStoneWall(mesh, rnd, { x0: -WALL_X - 0.2, z0: BACK_Z, x1: WALL_X + 0.2, z1: BACK_Z, h: 0.82, thick: 0.44, darken: 0.44, blockL: 1.02 });
    addLowStoneWall(mesh, rnd, { x0: -WALL_X, z0: BACK_Z, x1: -WALL_X, z1: FRONT_Z, h: 0.76, thick: 0.44, darken: 0.42, blockL: 1.02, gap: (t) => t > 0.86 && t < 0.93 });
    addLowStoneWall(mesh, rnd, { x0: WALL_X, z0: BACK_Z, x1: WALL_X, z1: FRONT_Z, h: 0.76, thick: 0.44, darken: 0.46, blockL: 1.02, gap: (t) => t > 0.6 && t < 0.68 });
    addLowStoneWall(mesh, rnd, { x0: -WALL_X, z0: FRONT_Z, x1: -1.72, z1: FRONT_Z, h: 0.58, thick: 0.4, darken: 0.46, blockL: 0.96 });
    addLowStoneWall(mesh, rnd, { x0: 1.72, z0: FRONT_Z, x1: WALL_X, z1: FRONT_Z, h: 0.58, thick: 0.4, darken: 0.46, blockL: 0.96, gap: (t) => t > 0.22 && t < 0.34 });
    // corner cap stones
    for (const sx of [-1, 1]) addStone(mesh, rnd, { center: [sx * WALL_X, 0.84, BACK_Z], size: [0.58, 0.16, 0.58], color: mixc(P.stone[2], P.stone[1], 0.4), bevel: 0.026 });
  }

  // gate posts (+Z entrance, path clear between them) + iron gate leaf ajar on the left post
  for (const sx of [-1, 1]) {
    const gx = sx * 1.5, gz = 3.16;
    const c = gPick(rnd, 0.12);
    if (lod) { addBox(mesh, { center: [gx, 1.0, gz], size: [0.56, 2.0, 0.56], bevel: 0, color: c }); continue; }
    addBox(mesh, { center: [gx, 0.16, gz], size: [0.66, 0.32, 0.66], bevel: 0, color: mixc(c, P.stoneDark, 0.22) });
    addStone(mesh, rnd, { center: [gx, 0.98, gz], size: [0.5, 1.34, 0.5], color: c, bevel: 0.028 });
    addBox(mesh, { center: [gx, 1.74, gz], size: [0.66, 0.14, 0.66], bevel: 0.03, color: mixc(c, P.stoneLight, 0.18) });
    // stone ball finial on a small neck
    addLathe(mesh, { x: gx, y: 1.81, z: gz, sides: 8, phase: 0, profile: [[0.16, 0], [0.2, 0.05], [0.19, 0.16], [0.12, 0.25], [0.04, 0.28]], colFn: (b) => (b === 0 ? mixc(c, P.stoneDark, 0.2) : b === 2 ? mixc(c, P.stoneLight, 0.25) : c) });
    // iron hinge straps on the inner faces
    addBox(mesh, { center: [gx - sx * 0.26, 1.25, gz], size: [0.07, 0.09, 0.34], bevel: 0, color: P.iron });
    addBox(mesh, { center: [gx - sx * 0.26, 0.72, gz], size: [0.07, 0.09, 0.34], bevel: 0, color: P.iron });
  }
  if (lod) {
    addBox(mesh, { center: [-1.0, 0.9, 3.3], size: [1.0, 1.5, 0.08], bevel: 0, color: P.iron });
  } else {
    // gate leaf hung on the left post, swung inward ~58 deg (bent top rail)
    addGateLeaf(mesh, rnd, { hinge: [-1.26, 0.2, 3.16], w: 1.14, h: 1.5, yaw: 122, tilt: [0, 0, 2], bent: 0.35, broken: true, col: mixc(P.iron, P.ironLight, 0.25) });
    // lantern on an iron bracket at the right gate post
    addBeam(mesh, { from: [1.5, 2.02, 3.16], to: [1.5, 2.08, 3.62], width: 0.06, height: 0.06, bevel: 0.012, color: P.iron });
    addBeam(mesh, { from: [1.5, 1.62, 3.34], to: [1.5, 2.02, 3.52], width: 0.045, height: 0.045, bevel: 0.01, color: P.iron });
    addBeam(mesh, { from: [1.5, 2.06, 3.56], to: [1.5, 1.9, 3.56], width: 0.022, height: 0.022, bevel: 0.004, color: P.iron });
    addIronLantern(mesh, { x: 1.5, y: 1.66, z: 3.56, s: 0.95, glow: true });
  }

  // 13 markers: varied headstones, crosses, obelisk, broken stub (some leaning / nibbled)
  const heads = [
    [-3.6, -2.85, 8, -6, 0.66, 0.98, 'round', true, 2],
    [-2.25, -3.0, -4, 0, 0.62, 0.9, 'pointed', false, 4],
    [-3.72, 0.55, 12, 7, 0.6, 0.84, 'round', true, 6],
    [-2.2, 0.98, -8, -4, 0.64, 0.92, 'pointed', false, 8],
    [1.55, -2.95, -6, 0, 0.66, 1.02, 'round', false, 10],
    [2.98, -2.85, 10, 5, 0.6, 0.86, 'pointed', false, 12],
    [2.75, -1.15, -12, -8, 0.62, 0.9, 'round', true, 14],
    [2.55, 1.38, 6, 0, 0.58, 0.8, 'pointed', true, 16],
  ];
  for (const [x, z, rotY, tilt, w, h, top, nib, seed] of heads) addSlabHead(mesh, rnd, { x, z, rotY, tilt, w, h, top, nibbled: nib, seed });
    // stone cross at -1.15, -2.75 & -3.55, 2.05; celtic ring cross at 3.75, 0.38
  addStoneCross(mesh, rnd, { x: -1.15, z: -2.75, rotY: 4, tilt: -3, h: 1.34, w: 0.62 });
  addStoneCross(mesh, rnd, { x: -3.55, z: 2.05, rotY: -6, tilt: 3, h: 1.38, w: 0.66, ring: true });
  addStoneCross(mesh, rnd, { x: 3.75, z: 0.38, rotY: 8, tilt: -4, h: 1.32, w: 0.62 });
  addIronCross(mesh, rnd, { x: 3.92, z: -1.55, rotY: -10, tilt: -5, h: 1.3, w: 0.56 });
  addObelisk(mesh, rnd, { x: -3.75, z: -1.35, rotY: 8, tilt: 4, h: 1.45 });
  // broken stub + fallen top chunk (at -2.4, -1.15)
  {
    const c = gPick(rnd, 0.2);
    if (lod) addBox(mesh, { center: [-2.4, 0.22, -1.15], size: [0.6, 0.44, 0.16], bevel: 0, color: c, basis: eulerBasis([0, -6, 9]) });
    else {
      addBox(mesh, { center: [-2.4, 0.2, -1.15], size: [0.6, 0.36, 0.15], bevel: 0.02, color: c, edgeColor: scalec(c, 1.12), basis: eulerBasis([0, -6, 9]) });
      addBox(mesh, { center: [-2.34, 0.42, -1.14], size: [0.36, 0.16, 0.14], bevel: 0.016, color: mixc(c, P.stoneLight, 0.18), basis: eulerBasis([0, -6, 16]) });
      addStone(mesh, rnd, { center: [-1.78, 0.11, -0.92], size: [0.42, 0.18, 0.16], color: mixc(c, P.stoneDark, 0.2), rotY: 38, tiltX: 78, tiltZ: 12, bevel: 0.02 });
      addStone(mesh, rnd, { center: [-2.88, 0.07, -0.95], size: [0.2, 0.1, 0.17], color: scalec(c, 0.88), rotY: 22, bevel: 0.018 });
    }
  }

  // 4 grave mounds with embedded stones
  const mounds = [[-2.25, -2.18, 0.56, 0.74, 0.24, 4], [1.55, -2.12, 0.56, 0.74, 0.25, -3], [-2.4, -0.28, 0.54, 0.72, 0.22, 6], [2.75, -0.3, 0.54, 0.72, 0.23, -5]];
  for (const [mx, mz, rx, rz, h, yaw] of mounds) {
    addGraveMound(mesh, rnd, { x: mx, z: mz, rx, rz, h, yaw });
    if (!lod) addStone(mesh, rnd, { center: [mx + (rnd() - 0.5) * rx * 0.7, 0.12 + rnd() * 0.06, mz + (rnd() - 0.5) * rz * 0.7], size: [0.26, 0.12, 0.2], darken: 0.12, rotY: rnd() * 180, tiltX: (rnd() - 0.5) * 24, bevel: 0.02 });
  }

  // ledger tomb slab (left rear) on two supports, mossy and slightly settled
  {
    const tc = gPick(rnd, 0.24);
    const B = eulerBasis([0, 7, 0]);
    if (lod) addBox(mesh, { center: [-2.3, 0.36, 1.72], size: [1.8, 0.3, 0.86], bevel: 0, color: tc, basis: B });
    else {
      for (const lx of [-0.68, 0.68]) addBox(mesh, { center: [-2.3 + lx, 0.14, 1.72 + lx * 0.13], size: [0.3, 0.28, 0.74], bevel: 0.024, color: mixc(tc, P.stoneDark, 0.25), basis: B });
      addBox(mesh, { center: [-2.3, 0.36, 1.72], size: [1.86, 0.16, 0.9], bevel: 0.03, color: mixc(tc, P.stoneLight, 0.12), edgeColor: scalec(tc, 1.12), basis: B });
      addBox(mesh, { center: [-2.3, 0.45, 1.72], size: [0.55, 0.035, 0.085], bevel: 0.008, color: mixc(tc, P.stoneDark, 0.5), basis: B });
      addBox(mesh, { center: [-2.2, 0.45, 1.72], size: [0.085, 0.035, 0.42], bevel: 0.008, color: mixc(tc, P.stoneDark, 0.5), basis: B });
      addBlob(mesh, { center: [-2.95, 0.45, 1.55], radii: [0.22, 0.05, 0.16], seg: 6, rings: 3, color: mixc(P.moss, P.stoneMoss, 0.4), colorFn: (p, n) => scalec(mixc(P.moss, P.stoneMoss, 0.6), 0.8 + 0.3 * clamp01(n[1] * 0.5 + 0.5)) });
    }
  }

  // stone urn on pedestal in the front-left corner
  {
    const ux = -4.0, uz = 2.42;
    if (lod) { addBox(mesh, { center: [ux, 0.55, uz], size: [0.52, 1.1, 0.52], bevel: 0, color: P.stone[1] }); addBox(mesh, { center: [ux, 1.25, uz], size: [0.4, 0.5, 0.4], bevel: 0, color: P.stone[2] }); }
    else {
      const uc = gPick(rnd, 0.16);
      addStone(mesh, rnd, { center: [ux, 0.17, uz], size: [0.56, 0.34, 0.56], color: mixc(uc, P.stoneDark, 0.2), bevel: 0.03 });
      addStone(mesh, rnd, { center: [ux, 0.55, uz], size: [0.4, 0.44, 0.4], color: uc, bevel: 0.03 });
      addStone(mesh, rnd, { center: [ux, 0.83, uz], size: [0.54, 0.14, 0.54], color: mixc(uc, P.stoneLight, 0.12), bevel: 0.03 });
    }
    addUrn(mesh, rnd, { x: ux, y: 0.9, z: uz, s: 0.92, tilt: [3, 0, -4], darken: 0.1, tone: mixc(P.stone[1], P.stone[2], 0.45) });
  }

  // bare dead tree in the back-right corner, leaning over the plots
  addDeadTree(mesh, rnd, { x: 4.08, z: -3.0, h: 4.4, lean: -0.13, darken: 0.45, seed: 4 });

  // tufts of grass on paths, mound edges and wall foot
  const tufts = [[-4.2, 2.9], [-0.8, 2.7], [0.4, 3.35], [1.9, 2.5], [-1.2, -0.4], [0.15, -1.9], [4.25, 1.0], [-4.05, -2.2], [-2.9, -2.6]];
  for (const [tx, tz] of tufts) addGrassTuft(mesh, rnd, { x: tx, z: tz, s: 0.9 + rnd() * 0.4 });

  // a couple of loose weathered stones / chipped debris on the paths
  if (!lod) {
    addStone(mesh, rnd, { center: [0.95, 0.06, 2.15], size: [0.24, 0.12, 0.18], darken: 0.35, rotY: 34, bevel: 0.018 });
    addStone(mesh, rnd, { center: [-0.55, 0.05, 0.35], size: [0.18, 0.1, 0.15], darken: 0.3, rotY: -18, bevel: 0.018 });
    addRubblePile(mesh, rnd, { cx: 4.25, cz: -3.15, rx: 0.45, rz: 0.4, count: 5, yMax: 0.2, big: 0.22, small: 0.09, darken: 0.3, tiles: 0 });
  }

  return {
    mesh,
    colliders: [
      { center: [0, 0.42, BACK_Z], size: [2 * WALL_X + 0.5, 0.84, 0.52] },      // back wall
      { center: [-WALL_X, 0.42, -0.3], size: [0.52, 0.84, 7.0] },                // left wall
      { center: [WALL_X, 0.42, -0.3], size: [0.52, 0.84, 7.0] },                 // right wall
    ],
  };
}

const st = emitSingle({
  assetId: ID,
  state: 'ruined',
  sceneStem: 'graveyard',
  glbStem: 'graveyard',
  rootName: 'Graveyard',
  budget: 6000,
  lodDistance: 45,
  buildFn: buildGraveyard,
  generator: 'aether pair c1-faith-a build_graveyard',
});
writeMeta(ID, {
  asset_id: ID,
  name: 'Walled graveyard (headstones, crosses, dead tree, gate posts)',
  kind: 'prop',
  family: 'faith_defence_wave2',
  pair: 'c1-faith-a',
  source_pack: 'custom vertex-colour geometry (no MegaKit parts)',
  units: 'metres, +Y up, +Z = gate side (path)',
  pivot: 'ground centre of the walled yard (≈10 x 8 m)',
  door_direction: '+Z',
  facing: '+Z (gate posts + path)',
  footprint: { width: +(st.bounds_max[0] - st.bounds_min[0]).toFixed(2), depth: +(st.bounds_max[2] - st.bounds_min[2]).toFixed(2), note: 'walled yard ~9.9 x 7.9 m; gate posts on +Z, path between them (x -1.2..1.2) clear' },
  region_tag: 'temperate_village',
  material: 'one shared white PBR vertex-colour material (roughness 0.8, metallic 0)',
  states: { ruined: st },
  budget_tris_lod0: 6000,
  notes: 'Static prop set: 13 varied markers (round/pointed headstones, stone crosses incl. celtic ring, iron cross, obelisk, broken stub; several leaning/nibbled), low stone boundary wall on 4 sides, 2 gate posts + iron gate leaf ajar + lantern, dead tree, 4 grave mounds, ledger tomb slab, stone urn on pedestal, 12 grass tufts. 3 colliders (boundary walls), paths clear.',
});
