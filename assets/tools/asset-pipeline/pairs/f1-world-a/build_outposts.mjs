#!/usr/bin/env node
// build_outposts.mjs - Pair F1 (World): 3 outposts, each broken + rebuilt with ONE shared footprint,
// pivot, collider set and far LOD so the states swap in place. 5.6 x 5.6 m lot, pivot ground centre.
//   outpost_watchpost   : timber watch post (ladder on +Z)
//   outpost_supply_depot: open-front timber storehouse (open side +Z)
//   outpost_signal_post : stone signal brazier + rune post
import fs from 'node:fs';
import path from 'node:path';
import {
  PAIR_L1, PAIR_GODOT, RES_BASE, W, emitVariant, writeMeta, ColourMesh, rng, P, hex, mixc, scalec, pick, vary, clamp01, eulerBasis,
  addBox, addBeam, addBlob, addSpike, addCrystal, addTube, kit, fp, addLathe, addStone, addStoneRun,
  addLantern, addBannerPost, addBarricade, addBarrel, addCrate, addSack, addTarp, addStake, addLadder, addRubble, addRuneStone, yawBasis, xfPoint, addc, vsub, vmul, vadd, vnorm,
} from './lib_f1.mjs';

const REGION = 'FRONTIER_OUTPOST';
const dirs = (id) => ({ godotDir: path.join(PAIR_GODOT, id), l1Dir: path.join(PAIR_L1, id), resBase: `${RES_BASE}/${id}` });
const beam = (mesh, from, to, w, color, bevel = 0.02) => addBeam(mesh, { from, to, width: w, height: w, bevel, color });
const slab = (mesh, c, size, rot = [0, 0, 0], color, bevel = 0.025, edge = null) => addBox(mesh, { center: c, size, bevel, color, edgeColor: edge, basis: eulerBasis(rot) });
const charMix = (c, k, r = 0.5) => mixc(c, mixc(P.char, P.soot, r), clamp01(k));
const WP_COLS = [
  { center: [-2.0, 2.35, -2.0], size: [0.55, 4.7, 0.55] }, { center: [2.0, 2.35, -2.0], size: [0.55, 4.7, 0.55] },
  { center: [-2.0, 2.35, 2.0], size: [0.55, 4.7, 0.55] }, { center: [2.0, 2.35, 2.0], size: [0.55, 4.7, 0.55] },
  { center: [0, 4.95, 0], size: [5.0, 0.55, 5.0] }, { center: [0, 7.45, 0], size: [4.8, 2.2, 4.8] },
];
function wpRoof(m, rnd, dy = 0) {
  const ey = 6.4 + dy, ay = 8.5 + dy, e = 2.75, len = Math.hypot(e, ay - ey), ang = Math.atan2(ay - ey, e) / Math.PI * 180, my = (ey + ay) / 2;
  for (const [cx, cz, sx, sz, rot] of [[0, e / 2, 5.0, len, [ang, 0, 0]], [0, -e / 2, 5.0, len, [-ang, 0, 0]], [e / 2, 0, len, 5.0, [0, 0, -ang]], [-e / 2, 0, len, 5.0, [0, 0, ang]]])
    slab(m, [cx, my, cz], [sx, 0.16, sz], rot, vary(P.roofTileDark, rnd, 0.08), 0.03, P.roofTile);
  if (!W.lod1) for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) beam(m, [sx * e, ey + 0.06, sz * e], [0, ay + 0.08, 0], 0.14, P.timberDark);
  addBox(m, { center: [0, ay + 0.12, 0], size: [0.34, 0.3, 0.34], bevel: 0.04, color: P.iron });
  addSpike(m, { at: [0, ay + 0.2, 0], dir: [0, 1, 0], len: 0.6, r: 0.11, sides: 5, color: P.gold });
}
function watchRebuilt() {
  const m = new ColourMesh(), rnd = rng(5101);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    addStone(m, rnd, { center: [sx * 2, 0.24, sz * 2], size: [0.66, 0.48, 0.66], color: P.stone[1] });
    beam(m, [sx * 2, 0.4, sz * 2], [sx * 2, 4.66, sz * 2], 0.25, P.timber, 0.035);
  }
  for (const s of [-1, 1]) {
    beam(m, [-2, 2.45, s * 2], [2, 2.45, s * 2], 0.15, P.timberDark);
    beam(m, [s * 2, 2.45, -2], [s * 2, 2.45, 2], 0.15, P.timberDark);
    if (!W.lod1) {
      beam(m, [-2, 0.8, s * 2.03], [2, 4.0, s * 2.03], 0.1, P.timberGrey); beam(m, [2, 0.8, s * 2.03], [-2, 4.0, s * 2.03], 0.1, P.timberGrey);
      beam(m, [s * 2.03, 0.8, -2], [s * 2.03, 4.0, 2], 0.1, P.timberGrey); beam(m, [s * 2.03, 0.8, 2], [s * 2.03, 4.0, -2], 0.1, P.timberGrey);
    }
  }
  for (const sz of [-1.75, 1.75]) beam(m, [-2.65, 4.66, sz], [2.65, 4.66, sz], 0.24, P.timberDark, 0.03);
  for (let i = 0; i < 7; i += 1) beam(m, [-2.35 + i * 0.78, 4.8, -2.42], [-2.35 + i * 0.78, 4.8, 2.42], 0.14, P.timberGrey);
  const np = W.lod1 ? 6 : 12;
  for (let i = 0; i < np; i += 1) slab(m, [-2.2 + i * (4.4 / (np - 1)), 4.92, 0], [W.lod1 ? 0.74 : 0.36, 0.08, 4.9], [0, 0, 0], vary(P.plankPale, rnd, 0.09), 0.02);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) beam(m, [sx * 2.3, 4.95, sz * 2.3], [sx * 2.3, 6.05, sz * 2.3], 0.15, P.timber);
  for (const y of [5.95, 5.4]) {
    beam(m, [-2.3, y, -2.3], [2.3, y, -2.3], 0.11, P.timber); beam(m, [-2.3, y, 2.3], [-0.66, y, 2.3], 0.11, P.timber); beam(m, [0.66, y, 2.3], [2.3, y, 2.3], 0.11, P.timber);
    beam(m, [-2.3, y, -2.3], [-2.3, y, 2.3], 0.11, P.timber); beam(m, [2.3, y, -2.3], [2.3, y, 2.3], 0.11, P.timber);
  }
  if (!W.lod1) { beam(m, [-2.3, 5.0, -2.32], [2.3, 5.9, -2.32], 0.08, P.timberGrey); beam(m, [2.3, 5.0, -2.32], [-2.3, 5.9, -2.32], 0.08, P.timberGrey); beam(m, [2.32, 5.0, -2.3], [2.32, 5.9, 2.3], 0.08, P.timberGrey); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) beam(m, [sx * 1.62, 4.96, sz * 1.62], [sx * 1.62, 6.42, sz * 1.62], 0.17, P.timber);
  for (const s of [-1, 1]) { beam(m, [-1.8, 6.38, s * 1.62], [1.8, 6.38, s * 1.62], 0.16, P.timberDark); beam(m, [s * 1.62, 6.38, -1.8], [s * 1.62, 6.38, 1.8], 0.16, P.timberDark); }
  addLadder(m, rnd, { from: [0, 0.03, 3.3], to: [0, 5.05, 2.42], width: 0.52, rungs: 11 });
  wpRoof(m, rnd);
  addLantern(m, [0, 6.32, 2.52], { s: 1.0 });
  beam(m, [0, 6.36, 2.3], [0, 6.36, 2.56], 0.07, P.iron);
  addBox(m, { center: [0, 9.45, 0], size: [0.06, 0.9, 0.06], bevel: 0.01, color: P.timberDark });
  for (const dz of [0.02, 0.08]) { const c = dz > 0.05 ? scalec(P.clothRed, 0.8) : P.clothRed; const a = [0.03, 9.86, dz], b = [0.03, 9.42, dz], cc = [1.02, 9.64, dz + 0.05]; m.tri(a, b, cc, c); m.tri(a, cc, b, c); }
  addCrate(m, rnd, -1.45, 4.96, -1.35, { w: 0.62, h: 0.62, d: 0.62, rotY: 14 });
  addCrate(m, rnd, -1.4, 5.58, -1.38, { w: 0.46, h: 0.44, d: 0.46, rotY: -18 });
  addBarrel(m, rnd, -1.55, 0.95, { r: 0.26, h: 0.64, y: 4.97 });
  fp(m, 'Shield_Wooden', { x: -1.62, y: 5.72, z: 2.36, scale: 1.1 });
  fp(m, 'Crate_Wooden', { x: 2.5, y: 0, z: 2.1, rotY: -22, scale: 0.72 });
  addBarrel(m, rnd, -2.55, 2.15, { r: 0.28, h: 0.72 });
  return { mesh: m, colliders: WP_COLS };
}
function watchBroken() {
  const m = new ColourMesh(), rnd = rng(5201);
  for (const [sx, sz, k] of [[-1, -1, 1], [1, -1, 1], [-1, 1, 1], [1, 1, 0.6]]) addStone(m, rnd, { center: [sx * 2, 0.24 * k, sz * 2], size: [0.66, 0.48 * k, 0.66], color: P.stone[1], tilt: 16 });
  // back-left post standing, charred & splintered; back-right snapped at 2.2; front-left leaning; front-right fallen
  beam(m, [-2, 0.4, -2], [-2, 4.55, -2], 0.25, P.timber, 0.03);
  addSpike(m, { at: [-2, 4.5, -2], dir: [0.08, 1, 0.04], len: 0.3, r: 0.105, sides: 5, color: P.cutWood });
  beam(m, [2, 0.4, -2], [2, 2.25, -2], 0.25, charMix(P.timber, 0.4), 0.03);
  addSpike(m, { at: [2.02, 2.2, -2], dir: [0.1, 1, 0.06], len: 0.42, r: 0.1, sides: 5, color: charMix(P.cutWood, 0.35) });
  addSpike(m, { at: [1.93, 2.2, -1.95], dir: [-0.25, 1, 0.1], len: 0.3, r: 0.07, sides: 4, color: charMix(P.cutWood, 0.3) });
  beam(m, [-2, 0.4, 2], [-2.3, 3.05, 2.16], 0.24, P.timber, 0.03);
  addSpike(m, { at: [-2.3, 3.0, 2.16], dir: [0.12, 1, -0.1], len: 0.4, r: 0.1, sides: 5, color: P.cutWood });
  beam(m, [1.45, 0.15, 2.6], [3.0, 0.2, 0.5], 0.24, P.timberGrey, 0.03);
  // girt stub + hanging brace
  beam(m, [-2, 2.45, -2], [2, 2.45, -2], 0.15, charMix(P.timberDark, 0.3));
  beam(m, [-2, 0.8, 2.03], [-2.15, 2.6, 2.08], 0.1, P.timberGrey);
  // sagging deck remnant on the back-left corner + fallen planks
  for (const lx of [-2.35, -1.75, -1.15, -0.55]) slab(m, [lx, 3.72, 0.1], [0.36, 0.08, 4.2], [-24, 0, 5], vary(P.plankPale, rnd, 0.1), 0.02);
  beam(m, [-2.55, 3.52, 0], [-0.35, 4.12, -0.15], 0.2, P.timberDark, 0.03);
  beam(m, [-2.5, 3.3, 1.85], [-0.42, 3.95, -1.9], 0.14, P.timberGrey);
  for (const [px, pz, ry, rx] of [[0.5, 1.9, 24, 6], [0.2, 0.9, -38, -4], [-0.9, 2.6, 72, 3], [1.6, 0.6, 12, 0], [-1.2, -2.6, 40, 5]]) slab(m, [px, 0.065, pz], [0.36, 0.08, 2.6 + rnd() * 0.8], [rx, ry, 0], vary(P.plankPale, rnd, 0.12), 0.02);
  // collapsed roof: 3 slabs heaped toward -X / +Z, plus rafters, tiles, rubble
  slab(m, [-1.1, 1.0, 1.55], [4.8, 0.16, 3.2], [55, 18, -20], P.roofTileDark, 0.03, P.roofTile);
  slab(m, [0.85, 0.5, 1.15], [4.2, 0.16, 2.9], [-13, -30, 11], P.roofTileDark, 0.03, P.roofTile);
  slab(m, [-1.75, 0.36, -0.45], [3.4, 0.16, 2.6], [9, 62, 13], charMix(P.roofTileDark, 0.45), 0.03, P.roofTile);
  for (const [a, b] of [[[-2.65, 0.1, 2.35], [0.9, 0.2, 2.6]], [[-2.3, 0.12, 0.6], [1.2, 0.16, 1.8]], [[0.4, 0.1, -0.5], [2.4, 0.18, 1.9]], [[-2.4, 0.14, -1.6], [-0.2, 0.46, -0.4]]]) beam(m, a, b, 0.12, charMix(P.timber, 0.3, rnd()), 0.018);
  // snapped ladder on the ground in front, torn banner, tipped stores
  beam(m, [-0.9, 0.09, 2.95], [1.6, 0.11, 3.05], 0.07, P.timber, 0.012); beam(m, [-0.8, 0.09, 2.5], [1.3, 0.12, 2.72], 0.07, P.timber, 0.012);
  for (const rx of [-0.35, 0.25, 0.85, 1.3]) slab(m, [rx, 0.1, 2.72 + rx * 0.05], [0.06, 0.05, 0.55], [0, rx * 22, 0], P.timberLight, 0.008);
  for (const dz of [0.0, 0.04]) { const c = dz ? scalec(P.clothRed, 0.76) : P.clothRed; m.quad([0.2, 0.03, 1.0 + dz], [1.3, 0.04, 0.75 + dz], [1.5, 0.05, 1.5 + dz], [0.45, 0.04, 1.75 + dz], c); }
  addRubble(m, rnd, { cx: -0.5, cz: 1.3, rx: 2.3, rz: 1.9, count: 14, big: 0.28, small: 0.1, soot: 0.45, tiles: 16 });
  addRubble(m, rnd, { cx: -1.7, cz: -1.2, rx: 1.1, rz: 1.0, count: 6, big: 0.24, small: 0.09, soot: 0.5 });
  addCrate(m, rnd, 1.45, 0, 2.15, { w: 0.62, h: 0.5, d: 0.58, rotY: 28, col: charMix(P.plankPale, 0.45) });
  addSack(m, rnd, 2.2, 1.3, { s: 0.9, rotY: 40 });
  addBarrel(m, rnd, -2.5, 1.85, { r: 0.28, h: 0.72, col: charMix(P.timber, 0.35) });
  return { mesh: m, colliders: WP_COLS };
}

// --- outpost_supply_depot: open-front storehouse, 5.6 x 5.6 lot, open side +Z --------------------
const SD_COLS = [
  { center: [-2.0, 1.45, -2.0], size: [0.5, 2.9, 0.5] }, { center: [2.0, 1.45, -2.0], size: [0.5, 2.9, 0.5] },
  { center: [-2.0, 1.25, 2.0], size: [0.5, 2.5, 0.5] }, { center: [2.0, 1.25, 2.0], size: [0.5, 2.5, 0.5] },
  { center: [0, 2.95, 0.05], size: [5.4, 0.8, 5.5] }, { center: [0, 1.55, -2.05], size: [4.2, 2.5, 0.42] },
  { center: [0, 0.55, -0.55], size: [3.2, 1.1, 1.7] },
];
const SD_ANG = Math.atan2(3.3 - 2.32, 2.8), SD_LEN = Math.hypot(2.8, 2.11) + 0.3, SD_DEG = SD_ANG * 180 / Math.PI;
function sdRoofSide(m, rnd, s, { dy = 0, dz = 0, sag = 0, battens = 6, col = null } = {}) {
  const rz = (-s * SD_DEG + sag), r = rz * Math.PI / 180, cx = s * 1.4 + dz, cy = 2.81 + dy + s * 0.0;
  const ox = -Math.sin(r) * 0.085 * s, oy = Math.cos(r) * 0.085;
  slab(m, [cx, cy, 0.05], [SD_LEN, 0.1, 5.5], [0, 0, rz], col ?? P.timberGrey, 0.025);
  if (!W.lod1) for (let i = 0; i < battens; i += 1) slab(m, [cx + ox, cy + oy, -2.25 + i * (4.5 / (battens - 1))], [SD_LEN * 0.97, 0.06, 0.7], [0, 0, rz], vary(P.timberLight, rnd, 0.13), 0.018);
}
function sdSkeleton(m, rnd, h) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) addStone(m, rnd, { center: [sx * 2, 0.2, sz * 2], size: [0.62, 0.4, 0.62], color: P.stone[1] });
  for (const sx of [-1, 1]) { beam(m, [sx * 2, 0.35, -2], [sx * 2, h.back, -2], 0.22, P.timber, 0.03); beam(m, [sx * 2, 0.35, 2], [sx * 2, h.front, 2], 0.22, P.timber, 0.03); }
  beam(m, [0, h.back + 0.1, -2.35], [0, h.back + 0.1, 2.35], 0.2, P.timberDark, 0.03);
  for (const sx of [-1, 1]) beam(m, [sx * 2, h.front, -2.1], [sx * 2, h.front + 0.1, 2.1], 0.18, P.timberDark, 0.025);
  for (const z of [-2.3, -1.15, 0, 1.15, 2.3]) {
    beam(m, [0, h.back + 0.12, z], [2.78, 2.3, z], 0.13, P.timberGrey);
    beam(m, [0, h.back + 0.12, z], [-2.78, 2.3, z], 0.13, P.timberGrey);
  }
  beam(m, [0, h.back + 0.62, 2.2], [2.1, 2.86, 2.2], 0.1, P.timberDark);
  beam(m, [0, h.back + 0.62, 2.2], [-2.1, 2.86, 2.2], 0.1, P.timberDark);
  addBox(m, { center: [0, h.back + 0.3, 2.2], size: [0.14, 0.6, 0.14], bevel: 0.02, color: P.timberDark });
  beam(m, [-2, h.front, 2.02], [2, h.front, 2.02], 0.15, P.timberDark, 0.025);
  if (!W.lod1) for (const sx of [-1, 1]) { beam(m, [sx * 2, 0.8, -2.05], [sx * 2, 2.3, 2.05], 0.09, P.timberGrey); beam(m, [sx * 2, 2.3, -2.05], [sx * 2, 0.8, 2.05], 0.09, P.timberGrey); }
}
function depotRebuilt() {
  const m = new ColourMesh(), rnd = rng(5301), tint = null;
  sdSkeleton(m, rnd, { back: 3.3, front: 2.42 });
  // back wall (2 MegaKit plaster panels) + half-height side slats
  kit(m, 'Wall_Plaster_Straight', { x: -1, y: 0.3, z: -2.0, rotY: 180 });
  kit(m, 'Wall_Plaster_Straight_Base', { x: 1, y: 0.3, z: -2.0, rotY: 180 });
  for (const sx of [-1, 1]) for (let i = 0; i < 6; i += 1) slab(m, [sx * 2.06, 0.3 + 0.66, -1.65 + i * 0.66], [0.07, 1.32, 0.56], [0, 0, 0], vary(P.plankPale, rnd, 0.12), 0.015);
  for (const sx of [-1, 1]) beam(m, [sx * 2.06, 1.5, -2.0], [sx * 2.06, 1.5, 2.0], 0.12, P.timberDark);
  sdRoofSide(m, rnd, -1); sdRoofSide(m, rnd, 1);
  // tarp over the left roof half with rope ties
  addTarp(m, [[-2.86, 2.42, 2.4], [-0.1, 3.42, 2.4], [-0.1, 3.42, -0.6], [-2.86, 2.42, -0.6]], { col: P.clothBlue, sag: 0.1, cells: 4 });
  if (!W.lod1) for (const z of [-0.4, 0.9, 2.2]) beam(m, [-2.8, 2.5, z], [-2.05, 1.55, z], 0.035, P.rope);
  addLantern(m, [0, 2.42, 2.32], { s: 0.95 });
  // stores: crate pyramid, barrel row, sacks, Fantasy Props workbench / anvil / crates
  addCrate(m, rnd, -1.15, 0, -1.2, { w: 0.86, h: 0.86, d: 0.86, rotY: 4 });
  addCrate(m, rnd, -0.22, 0, -1.25, { w: 0.8, h: 0.8, d: 0.8, rotY: -6 });
  addCrate(m, rnd, -0.7, 0.86, -1.22, { w: 0.7, h: 0.66, d: 0.7, rotY: 13 });
  addCrate(m, rnd, 0.78, 0, -1.3, { w: 0.74, h: 0.74, d: 0.74, rotY: 8, col: P.timberGrey });
  addBarrel(m, rnd, 1.55, -1.3, { r: 0.32, h: 0.86 }); addBarrel(m, rnd, 1.0, -1.05, { r: 0.29, h: 0.8, rot: 0.5 }); addBarrel(m, rnd, 1.3, -0.5, { r: 0.3, h: 0.84, rot: 0.2 });
  addSack(m, rnd, -1.35, 0.55, { s: 1.05 }); addSack(m, rnd, -0.75, 0.7, { s: 0.92, rotY: 50 }); addSack(m, rnd, -1.3, 1.1, { s: 0.86, rotY: -30 }); addSack(m, rnd, 1.62, 0.85, { s: 0.95, rotY: 20 });
  fp(m, 'Workbench', { x: 0.35, y: 0, z: 0.45, rotY: 6, scale: 0.86 });
  fp(m, 'Anvil', { x: 0.3, y: 0.78, z: 0.42, rotY: 100, scale: 0.72 });
  fp(m, 'Crate_Wooden', { x: -2.4, y: 0, z: 1.35, rotY: 16, scale: 0.8 });
  fp(m, 'Cauldron', { x: 2.25, y: 0, z: 1.1, rotY: 0, scale: 0.7 });
  fp(m, 'Torch_Metal', { x: -2.0, y: 1.9, z: 2.24, scale: 1.2 });
  addBannerPost(m, rnd, 2.62, 2.55, { h: 4.4, rotY: 190, cloth: P.clothBlue, emblem: P.clothMustard, base: false });
  return { mesh: m, colliders: SD_COLS };
}
function depotBroken() {
  const m = new ColourMesh(), rnd = rng(5401);
  for (const [sx, sz, k] of [[-1, -1, 1], [1, -1, 0.85], [-1, 1, 1], [1, 1, 0.55]]) addStone(m, rnd, { center: [sx * 2, 0.2 * k, sz * 2], size: [0.62, 0.4 * k, 0.62], color: P.stone[1], tilt: 14 });
  // posts: back-left standing, back-right snapped 1.9, front-left standing (leaning), front-right snapped 1.1
  beam(m, [-2, 0.35, -2], [-2, 3.3, -2], 0.22, P.timber, 0.03);
  beam(m, [2, 0.35, -2], [2.06, 1.95, -1.96], 0.22, charMix(P.timber, 0.4), 0.03);
  addSpike(m, { at: [2.06, 1.9, -1.96], dir: [0.1, 1, 0.08], len: 0.42, r: 0.095, sides: 5, color: charMix(P.cutWood, 0.3) });
  beam(m, [-2, 0.35, 2], [-2.2, 2.4, 2.12], 0.22, P.timber, 0.03);
  addSpike(m, { at: [-2.2, 2.36, 2.12], dir: [0.15, 1, 0.05], len: 0.36, r: 0.09, sides: 5, color: P.cutWood });
  beam(m, [2, 0.35, 2], [2.12, 1.15, 2.04], 0.22, charMix(P.timber, 0.45), 0.03);
  addSpike(m, { at: [2.12, 1.1, 2.04], dir: [0.2, 1, -0.1], len: 0.35, r: 0.095, sides: 5, color: charMix(P.cutWood, 0.4) });
  // left roof half sagging but standing, right half collapsed onto the ground (+X)
  sdRoofSide(m, rnd, -1, { dy: -0.38, sag: 6, battens: 5 });
  slab(m, [1.62, 1.02, 0.55], [SD_LEN, 0.1, 5.3], [7, 14, -46], charMix(P.timberGrey, 0.25), 0.025);
  slab(m, [2.25, 0.42, -1.3], [SD_LEN * 0.8, 0.1, 2.6], [-8, -52, -9], P.timberGrey, 0.025);
  for (let i = 0; i < 4; i += 1) slab(m, [1.9 + rnd() * 0.4, 1.08 + i * 0.04, -1.3 + i * 1.15], [SD_LEN * 0.9, 0.06, 0.68], [7, 14 + i * 4, -46], vary(P.timberLight, rnd, 0.14), 0.018);
  // ridge beam snapped hanging + rafters snapped / fallen
  beam(m, [0, 3.3, -2.3], [-0.15, 2.6, 0.4], 0.2, charMix(P.timberDark, 0.35), 0.03);
  for (const [a, b] of [[[-0.1, 2.55, 0.35], [1.4, 2.3, 0.6]], [[0.5, 0.14, 1.9], [2.7, 0.2, 0.6]], [[0.3, 0.12, -0.7], [2.5, 0.16, -1.6]], [[-1.9, 0.1, 2.6], [-2.55, 0.25, 0.9]]]) beam(m, a, b, 0.12, charMix(P.timberGrey, 0.25, rnd()), 0.018);
  // back wall: left panel + right breached stub
  kit(m, 'Wall_Plaster_Straight', { x: -1, y: 0.3, z: -2.0, rotY: 180 });
  addStone(m, rnd, { center: [1.15, 0.55, -2.0], size: [1.5, 1.1, 0.42], rotY: 2, color: charMix(P.plasterDirty, 0.25) });
  addStone(m, rnd, { center: [1.75, 0.3, -2.02], size: [0.7, 0.6, 0.44], rotY: -5, color: charMix(P.stone[1], 0.2) });
  // left side slats: half torn away; tarp torn hanging on the front-left corner
  for (let i = 0; i < 3; i += 1) slab(m, [-2.06, 0.96, -1.65 + i * 0.66], [0.07, 1.32, 0.56], [0, 0, (i - 1) * 6], vary(P.plankPale, rnd, 0.12), 0.015);
  addTarp(m, [[-2.74, 2.02, 2.45], [-0.35, 2.95, 1.6], [-0.5, 2.92, 0.55], [-2.7, 1.9, 1.25]], { col: P.clothBlue, sag: 0.3, cells: 4 });
  // smashed stores: tilted crates, tipped barrels, spilled sacks, toppled bench, rubble
  addCrate(m, rnd, -1.1, 0, -1.2, { w: 0.86, h: 0.86, d: 0.86, rotY: 14, col: charMix(P.plankPale, 0.2) });
  slab(m, [-0.15, 0.22, -1.2], [0.8, 0.78, 0.8], [12, 22, 24], charMix(P.plankPale, 0.3), 0.03);
  addCrate(m, rnd, 1.15, 0, 1.55, { w: 0.74, h: 0.62, d: 0.7, rotY: -30, col: charMix(P.plankPale, 0.35) });
  addBarrel(m, rnd, -1.6, 0.5, { r: 0.3, h: 0.84 });
  addBarrel(m, rnd, 0.2, 1.0, { r: 0.3, h: 0.84, y: 0.28 });
  addBarrel(m, rnd, -0.3, 2.0, { r: 0.22, h: 0.8, rot: 0.4, col: charMix(P.timber, 0.4) });
  for (const [sx, sz, s, r] of [[-1.45, 1.5, 1.0, 10], [-0.7, 1.9, 0.85, 70], [0.9, 0.55, 0.95, -20], [1.7, 0.3, 0.8, 40]]) addSack(m, rnd, sx, sz, { s, rotY: r });
  slab(m, [0.45, 0.24, 0.4], [1.75, 0.1, 0.86], [8, 24, -14], charMix(P.timber, 0.25), 0.025);
  for (const [lx, lz, ry] of [[0.2, 0.7, 30], [0.75, 0.1, 80], [0.6, 0.78, 10]]) slab(m, [lx, 0.08, lz], [0.09, 0.09, 0.7], [0, ry, 0], P.timberDark, 0.015);
  addRubble(m, rnd, { cx: 1.2, cz: 0.6, rx: 1.7, rz: 1.9, count: 14, big: 0.3, small: 0.1, soot: 0.35, tiles: 0 });
  addRubble(m, rnd, { cx: 1.2, cz: -1.8, rx: 1.2, rz: 0.6, count: 7, big: 0.26, small: 0.1, soot: 0.4 });
  beam(m, [2.32, 0.12, 2.304], [2.86, 3.7, 2.72], 0.11, charMix(P.timber, 0.3), 0.02);
  for (const dz of [0.0, 0.04]) { const c = dz ? scalec(P.clothBlue, 0.76) : P.clothBlue; m.quad([1.9, 0.03, 2.2 + dz], [2.92, 0.04, 2.35 + dz], [2.8, 0.05, 2.95 + dz], [2.0, 0.04, 2.9 + dz], c); }
  return { mesh: m, colliders: SD_COLS };
}

// --- outpost_signal_post: stepped stone signal brazier + 3 rune stones, 5.6 x 5.6 lot ------------
const SG_COLS = [
  { center: [0, 0.72, 0], size: [3.9, 1.45, 3.9] }, { center: [0, 2.9, 0], size: [1.95, 2.9, 1.95] },
  { center: [0, 1.05, 2.38], size: [0.72, 2.1, 0.44] }, { center: [-2.05, 1.0, -1.0], size: [0.46, 2.0, 0.74] }, { center: [2.05, 1.0, -1.0], size: [0.46, 2.0, 0.74] },
];
const FLAME = [hex('#b4531c'), hex('#f08a2a'), hex('#ffc25a'), hex('#fff0c0')];
const AETHER = [scalec(P.aether, 0.32), scalec(P.aether, 0.6), P.aether, P.rune];
function sgRing(m, rnd, r, n, y, h, size, skip = null, col = null) {
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2 + 0.26, x = Math.sin(a) * r, z = Math.cos(a) * r;
    if (skip && skip(i, a, x, z)) continue;
    addStone(m, rnd, { center: [x, y + h / 2, z], size: [size, h, size * 0.78], rotY: a / (Math.PI / 180), color: col ? vary(col, rnd, 0.1) : null, tilt: 6 });
  }
}
function sgBrazier(m, rnd, x, y, z, s = 1) {
  addLathe(m, { x, y, z, sides: 12, profile: [[0.34 * s, 0], [0.58 * s, 0.08 * s], [0.78 * s, 0.36 * s], [0.86 * s, 0.5 * s], [0.74 * s, 0.52 * s], [0.62 * s, 0.2 * s], [0.3 * s, 0.1 * s]], colFn: (b) => (b === 0 || b === 4 ? P.ironDark : b === 2 ? P.gold : P.iron) });
  if (!W.lod1) for (const sx of [-1, 1]) addBox(m, { center: [x + sx * 0.9 * s, y + 0.34 * s, z], size: [0.2 * s, 0.26 * s, 0.1 * s], bevel: 0.03, color: P.iron });
  for (let i = 0; i < 5; i += 1) { const a = i * 1.26, rr = 0.3 * s; addBlob(m, { center: [x + Math.cos(a) * rr, y + 0.42 * s, z + Math.sin(a) * rr], radii: [0.2 * s, 0.12 * s, 0.2 * s], seg: 6, rings: 3, color: i % 2 ? charMix(P.char, 0, 0) : hex('#7a2d14') }); }
  addCrystal(m, { at: [x, y + 0.44 * s, z], dir: [0.06, 1, 0.04], len: 1.5 * s, r: 0.3 * s, sides: 6, colors: AETHER });
  addCrystal(m, { at: [x + 0.3 * s, y + 0.46 * s, z - 0.12 * s], dir: [0.38, 1, -0.2], len: 0.95 * s, r: 0.17 * s, sides: 5, colors: FLAME });
  addCrystal(m, { at: [x - 0.28 * s, y + 0.46 * s, z + 0.16 * s], dir: [-0.36, 1, 0.24], len: 0.85 * s, r: 0.15 * s, sides: 5, colors: FLAME });
  if (!W.lod1) addCrystal(m, { at: [x - 0.06 * s, y + 0.46 * s, z - 0.34 * s], dir: [-0.1, 1, -0.42], len: 0.7 * s, r: 0.13 * s, sides: 5, colors: AETHER });
}
function signalRebuilt() {
  const m = new ColourMesh(), rnd = rng(5501);
  sgRing(m, rnd, 1.74, 12, 0, 0.62, 0.84); sgRing(m, rnd, 1.24, 10, 0.62, 0.52, 0.74);
  addLathe(m, { sides: 12, profile: [[1.3, 1.05], [1.3, 1.16]], colFn: () => P.stoneDark, capTop: true });
  // front steps + threshold slab
  slab(m, [0, 0.24, 2.15], [1.5, 0.22, 0.6], [0, 0, 0], P.step, 0.03); slab(m, [0, 0.5, 1.95], [1.3, 0.22, 0.55], [0, 0, 0], P.stone[1], 0.03);
  // pillar: octagonal stone drum with two bronze bands
  addLathe(m, { sides: 10, profile: [[0.72, 1.14], [0.68, 1.5], [0.62, 2.3], [0.56, 3.05], [0.62, 3.2], [0.62, 3.32]], colFn: (b, i) => vary(P.stone[(b + i) % P.stone.length], rnd, 0.07) });
  for (const yy of [1.78, 2.72]) addLathe(m, { sides: 10, profile: [[0.69, yy], [0.71, yy + 0.05], [0.69, yy + 0.1]], colFn: () => P.gold, capTop: false, capBottom: false });
  sgBrazier(m, rnd, 0, 3.32, 0, 1.0);
  addRuneStone(m, rnd, { x: 0, z: 2.38, h: 2.05, w: 0.66, rotY: 0 });
  addRuneStone(m, rnd, { x: -2.05, z: -1.0, h: 1.95, w: 0.64, rotY: 90 });
  addRuneStone(m, rnd, { x: 2.05, z: -1.0, h: 1.95, w: 0.64, rotY: -90 });
  addBannerPost(m, rnd, 2.35, 2.2, { h: 4.3, rotY: 215, cloth: P.clothDye, emblem: P.aether, base: false });
  addLantern(m, [-2.2, 2.1, 2.35], { s: 0.95 });
  addBox(m, { center: [-2.2, 2.15, 2.3], size: [0.08, 2.3, 0.08], bevel: 0.015, color: P.timberDark });
  addBox(m, { center: [-2.2, 2.22, 2.42], size: [0.06, 0.06, 0.34], bevel: 0.012, color: P.iron });
  addCrystal(m, { at: [1.75, 0.05, 1.85], dir: [0.25, 1, 0.3], len: 0.62, r: 0.11, sides: 5, colors: AETHER });
  addCrystal(m, { at: [1.95, 0.05, 1.95], dir: [0.5, 1, 0.1], len: 0.4, r: 0.08, sides: 5, colors: AETHER });
  addSack(m, rnd, -1.9, 1.75, { s: 0.95 }); addSack(m, rnd, -2.3, 1.25, { s: 0.8, rotY: 40 });
  addBarrel(m, rnd, -2.45, 0.45, { r: 0.26, h: 0.68 });
  return { mesh: m, colliders: SG_COLS };
}
function signalBroken() {
  const m = new ColourMesh(), rnd = rng(5601);
  sgRing(m, rnd, 1.74, 12, 0, 0.62, 0.84, (i, a, x, z) => (x > 0.45 && z > -0.2));
  sgRing(m, rnd, 1.24, 10, 0.62, 0.52, 0.74, (i, a, x, z) => (x > 0.1 && z > -0.3));
  addLathe(m, { sides: 12, profile: [[1.3, 0.5], [1.3, 1.16]], colFn: () => charMix(P.stoneDark, 0.2), capTop: true, capBottom: false });
  // pillar stump with splintered stone crown
  addLathe(m, { sides: 10, profile: [[0.72, 1.14], [0.68, 1.5], [0.63, 1.95], [0.56, 2.15]], colFn: (b, i) => vary(charMix(P.stone[(b + i) % P.stone.length], 0.12 * b), rnd, 0.08) });
  for (const [dx, dz, l] of [[0.25, 0.1, 0.5], [-0.2, 0.22, 0.42], [-0.1, -0.3, 0.36], [0.32, -0.2, 0.3]]) addSpike(m, { at: [dx, 2.08, dz], dir: [dx * 0.8, 1, dz * 0.8], len: l, r: 0.17, sides: 5, color: vary(P.stone[1], rnd, 0.08) });
  // fallen brazier on the +X side, spilled coals + dead flame crystals on the ground
  sgBrazier(m, rnd, 1.72, 0.02, 1.15, 0.92);
  addSpike(m, { at: [1.34, 3.55, 0], dir: [-0.45, 1, 0.2], len: 0.4, r: 0.12, sides: 5, color: charMix(P.gold, 0.35) });
  addCrystal(m, { at: [1.2, 0.08, 2.05], dir: [0.6, 0.55, 0.5], len: 0.62, r: 0.13, sides: 5, colors: AETHER });
  addCrystal(m, { at: [0.75, 0.08, 1.9], dir: [-0.3, 0.5, 0.7], len: 0.45, r: 0.1, sides: 5, colors: AETHER });
  // rune stones: front leaning/cracked still lit, left tilted half-fallen, right flat on the ground
  addRuneStone(m, rnd, { x: 0.1, z: 2.38, h: 2.05, w: 0.66, rotY: 6, lean: 13 });
  addRuneStone(m, rnd, { x: -2.05, z: -0.9, h: 1.95, w: 0.64, rotY: 84, lean: 0, rune: true });
  addRuneStone(m, rnd, { x: 0.75, z: -2.3, h: 1.9, w: 0.64, rotY: 28, lean: 82, y: 0.18, rune: false });
  // snapped banner pole + fallen banner cloth
  beam(m, [2.35, 0.0, 2.2], [2.72, 1.55, 2.05], 0.14, charMix(P.timber, 0.3), 0.02);
  addSpike(m, { at: [2.72, 1.52, 2.05], dir: [0.35, 1, -0.15], len: 0.3, r: 0.07, sides: 4, color: P.cutWood });
  for (const dz of [0.0, 0.04]) { const c = dz ? scalec(P.clothDye, 0.78) : P.clothDye; m.quad([1.3, 0.03, 1.5 + dz], [2.45, 0.04, 1.25 + dz], [2.5, 0.05, 2.0 + dz], [1.45, 0.04, 2.25 + dz], c); }
  // fallen lantern, rubble, fallen stones from the base
  addLantern(m, [-1.85, 0.2, 2.0], { s: 0.9 });
  addRubble(m, rnd, { cx: 1.35, cz: 1.2, rx: 1.3, rz: 1.4, count: 12, big: 0.42, small: 0.14, soot: 0.2, darken: 0.1 });
  addRubble(m, rnd, { cx: 0.2, cz: 1.9, rx: 1.2, rz: 0.7, count: 7, big: 0.26, small: 0.1, soot: 0.25 });
  addSack(m, rnd, -1.95, 1.55, { s: 0.8, rotY: 60 }); addCrate(m, rnd, -2.45, 0, 0.5, { w: 0.56, h: 0.5, d: 0.52, rotY: 34, col: charMix(P.plankPale, 0.4) });
  return { mesh: m, colliders: SG_COLS };
}

async function main() {
  const out = [];
  const defs = [
    ['outpost_watchpost', 'Timber watch post', 'ladder on +Z, railing gap on +Z', 12000, { rebuilt: watchRebuilt, broken: watchBroken }],
    ['outpost_supply_depot', 'Supply depot (open-front storehouse)', 'open front on +Z', 12000, { rebuilt: depotRebuilt, broken: depotBroken }],
    ['outpost_signal_post', 'Signal post (stone brazier + rune stones)', 'front steps + main rune stone on +Z', 12000, { rebuilt: signalRebuilt, broken: signalBroken }],
  ];
  for (const [id, name, facing, budget, fns] of defs) {
    const d = dirs(id);
    const states = {};
    for (const state of ['broken', 'rebuilt']) {
      const st = await emitVariant({ ...d, assetId: id, suffix: `${id}_${state}`, rootName: `${id.split('_').map((x) => x[0].toUpperCase() + x.slice(1)).join('')}${state[0].toUpperCase() + state.slice(1)}`, buildFn: fns[state], budget, generator: 'aether f1-world-a build_outposts' });
      states[state] = st;
      out.push(`${id}_${state.padEnd(7)} tris ${st.triangles_lod0} / lod1 ${st.triangles_lod1}  h=${st.height}  cols=${st.colliders.length}`);
    }
    const rb = states.rebuilt, bk = states.broken;
    const sameCols = JSON.stringify(rb.colliders) === JSON.stringify(bk.colliders);
    writeMeta(id, {
      asset_id: id, name, kind: 'outpost', source_pack: 'Medieval Village MegaKit + Fantasy Props MegaKit (Quaternius, CC0)', units: 'metres, +Y up',
      pivot: 'ground centre of the 5.6 x 5.6 m outpost lot (identical for broken and rebuilt)', footprint: { width: 5.6, depth: 5.6, note: 'outpost lot; geometry stays inside approx +/-2.9 m; swap-in-place states share pivot + colliders' },
      facing, region_tag: REGION, material: 'one shared white PBR vertex-colour material (roughness 0.82, metallic 0)',
      states, swap: { same_footprint: true, same_pivot: true, same_colliders: sameCols, same_lod1_distance_m: true, broken_ok_rebuilt_ok: true },
      budget_tris_lod0_per_state: budget,
      notes: 'broken and rebuilt are built from the same lot constants and the same collider table; LOD1 authored in the builder and packed with gltfpack -noq -kn -km -si 1.0.',
    }, d.godotDir, d.l1Dir);
    if (!sameCols) throw new Error(`${id}: broken/rebuilt colliders differ`);
  }
  console.log('build_outposts done:\n  ' + out.join('\n  '));
}
main().catch((e) => { console.error(e); process.exit(1); });
