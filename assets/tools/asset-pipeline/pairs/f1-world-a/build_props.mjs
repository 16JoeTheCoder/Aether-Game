#!/usr/bin/env node
// build_props.mjs - Pair F1 (World): dwarf_shrine + village props (lantern post, banner post, well, barricade).
import fs from 'node:fs';
import path from 'node:path';
import {
  PAIR_L1, PAIR_GODOT, RES_BASE, W, emitVariant, writeMeta, ColourMesh, rng, P, hex, mixc, scalec, pick, vary, clamp01, round3,
  addBox, addBeam, addBlob, addSpike, addCrystal, addTube, kit, fp, kitColor, addLathe, addStone, addStoneRun, addRuneStone,
  addLantern, addLanternPost, addBannerPost, addBarricade, addBarrel, addCrate, addSack, addTarp, yawBasis, xfPoint, addLadder, eulerBasis, gradeKit,
} from './lib_f1.mjs';

const REGION = 'DWARF_VILLAGE';
const dirs = (id) => ({ godotDir: path.join(PAIR_GODOT, id), l1Dir: path.join(PAIR_L1, id), resBase: `${RES_BASE}/${id}` });
const foot = (st) => ({ width: +(st.bounds_max[0] - st.bounds_min[0]).toFixed(2), depth: +(st.bounds_max[2] - st.bounds_min[2]).toFixed(2), note: 'axis-aligned bounds at rotY 0, roof overhang included' });

// --- dwarf_shrine: 4 x 6 m stone chapel/shrine, door on +Z (bay centre x = +1.0), aether bell-cote ---
function buildShrine() {
  const mesh = new ColourMesh(); const rnd = rng(4101); const tint = kitColor();
  const halfW = 2.0, halfD = 3.0, floorY = 0.38, wallTop = floorY + 3.12, ridgeTop = wallTop + 3.72;
  const K = (n, pl, gr = null) => { const s0 = mesh.count; const r = kit(mesh, n, pl, { tint }); if (gr) gradeKit(mesh, s0, gr); return r; };
  // plinth runs (stone blocks) + dark floor slab
  addStoneRun(mesh, rnd, { from: [-2.32, halfD], to: [2.32, halfD], h: floorY, courses: 2, thick: 0.64, gap: (t, c) => c === 1 && t > 0.52 && t < 0.9 });
  addStoneRun(mesh, rnd, { from: [-2.32, -halfD], to: [2.32, -halfD], h: floorY, courses: 2, thick: 0.64 });
  addStoneRun(mesh, rnd, { from: [-halfW, -3.32], to: [-halfW, 3.32], h: floorY, courses: 2, thick: 0.64 });
  addStoneRun(mesh, rnd, { from: [halfW, -3.32], to: [halfW, 3.32], h: floorY, courses: 2, thick: 0.64 });
  addBox(mesh, { center: [0, floorY - 0.06, 0], size: [3.9, 0.12, 5.9], bevel: 0, color: P.stoneDark });
  // walls: stone (uneven brick) body, plaster only on the door bay; scared village = closed shutters
  const WG = { moss: 0.32, grime: 0.34, repaint: 'brick' };
  K('Wall_UnevenBrick_Window_Wide_Round', { x: -1, y: floorY, z: halfD }, WG);
  K('Wall_Plaster_Door_Round', { x: 1, y: floorY, z: halfD }, { moss: 0.2, grime: 0.3, repaint: 'plaster' });
  K('Window_Wide_Round1', { x: -1, y: floorY, z: halfD });
  K('WindowShutters_Wide_Round_Closed', { x: -1, y: floorY, z: halfD });
  K('Wall_UnevenBrick_Straight', { x: -1, y: floorY, z: -halfD, rotY: 180 }, WG);
  K('Wall_UnevenBrick_Straight', { x: 1, y: floorY, z: -halfD, rotY: 180 }, WG);
  K('Wall_UnevenBrick_Straight', { x: halfW, y: floorY, z: -2, rotY: 90 }, WG);
  K('Wall_UnevenBrick_Window_Thin_Round', { x: halfW, y: floorY, z: 0, rotY: 90 }, WG);
  K('Wall_UnevenBrick_Straight', { x: halfW, y: floorY, z: 2, rotY: 90 }, WG);
  K('Wall_UnevenBrick_Straight', { x: -halfW, y: floorY, z: -2, rotY: -90 }, WG);
  K('Wall_UnevenBrick_Window_Thin_Round', { x: -halfW, y: floorY, z: 0, rotY: -90 }, WG);
  K('Wall_UnevenBrick_Straight', { x: -halfW, y: floorY, z: 2, rotY: -90 }, WG);
  // side windows: glass pane (closed)
  for (const sx of [-1, 1]) addBox(mesh, { center: [sx * (halfW + 0.02), floorY + 1.85, 0], size: [0.08, 1.0, 0.5], bevel: 0.015, color: P.glass });
  // proud brick patches break the flat wall planes up close
  if (!W.lod1) for (const sx of [-1, 1]) for (const [pz, py] of [[-2.4, 1.1], [-0.9, 2.3], [0.8, 1.5], [2.3, 2.6]]) addBox(mesh, { center: [sx * (halfW + 0.05), floorY + py, pz], size: [0.1, 0.22, 0.42], bevel: 0.02, color: vary(P.stone[1], rnd, 0.1) });
  K('Roof_RoundTiles_4x6', { x: 0, y: wallTop, z: 0 }, { grime: 0.1 });
  K('Roof_Front_Brick4', { x: 0, y: wallTop, z: halfD }, { grime: 0.22, repaint: 'brick' });
  K('Roof_Front_Brick4', { x: 0, y: wallTop, z: -halfD, rotY: 180 }, { grime: 0.22, repaint: 'brick' });
  // back gable timber framing (king post + belt + braces) so the rear reads like the front, not a flat slab
  if (!W.lod1) {
    addBox(mesh, { center: [0, wallTop + 1.1, -halfD - 0.07], size: [0.16, 2.2, 0.12], bevel: 0.02, color: P.timber });
    addBox(mesh, { center: [0, wallTop + 0.55, -halfD - 0.07], size: [3.4, 0.14, 0.12], bevel: 0.02, color: P.timberDark });
    for (const sx of [-1, 1]) addBeam(mesh, { from: [sx * 1.7, wallTop + 0.1, -halfD - 0.07], to: [sx * 0.12, ridgeTop - 0.5, -halfD - 0.07], width: 0.14, height: 0.12, bevel: 0.02, color: P.timberDark });
  }
  // door: pack frame + own iron-banded plank door (cheaper than pack Door_4_Round, reads well)
  K('DoorFrame_Round_WoodDark', { x: 1, y: floorY, z: halfD });
  for (let i = 0; i < 4; i += 1) addBox(mesh, { center: [0.48 + i * 0.26, floorY + 1.13, halfD + 0.02], size: [0.245, 2.12, 0.09], bevel: 0.02, color: vary(P.timber, rnd, 0.09) });
  for (const yy of [0.55, 1.65]) addBox(mesh, { center: [1.0, floorY + yy, halfD + 0.08], size: [1.06, 0.1, 0.05], bevel: 0.012, color: P.iron });
  addBox(mesh, { center: [1.36, floorY + 1.1, halfD + 0.1], size: [0.09, 0.22, 0.07], bevel: 0.02, color: P.gold });
  // steps + threshold
  addBox(mesh, { center: [1.0, 0.3, halfD + 0.2], size: [1.5, 0.16, 0.42], bevel: 0.03, color: P.step });
  addBox(mesh, { center: [1.0, 0.15, halfD + 0.55], size: [1.7, 0.16, 0.42], bevel: 0.03, color: P.stone[1] });
  // timber belt + corner posts + braces
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    addBox(mesh, { center: [sx * (halfW + 0.03), (floorY + wallTop) / 2 + 0.1, sz * (halfD + 0.03)], size: [0.24, 3.2, 0.24], bevel: 0.03, color: P.timber });
    addBox(mesh, { center: [sx * (halfW + 0.03), 0.22, sz * (halfD + 0.03)], size: [0.44, 0.44, 0.44], bevel: 0.03, color: P.stone[2] });
    addBeam(mesh, { from: [sx * (halfW - 0.05), wallTop - 0.62, sz * (halfD + 0.08)], to: [sx * (halfW - 0.62), wallTop - 0.05, sz * (halfD + 0.08)], width: 0.14, height: 0.14, bevel: 0.02, color: P.timberDark });
  }
  for (const sz of [-1, 1]) addBox(mesh, { center: [0, wallTop - 0.08, sz * (halfD + 0.04)], size: [4.5, 0.24, 0.26], bevel: 0.03, color: P.timberDark });
  for (const sx of [-1, 1]) addBox(mesh, { center: [sx * (halfW + 0.04), wallTop - 0.08, 0], size: [0.26, 0.24, 6.5], bevel: 0.03, color: P.timberDark });
  // ridge caps + eave bargeboards on gables
  for (let i = 0; i < 7; i += 1) addBox(mesh, { center: [0, ridgeTop + 0.1, -2.85 + i * 0.95], size: [0.42, 0.24, 0.9], bevel: 0.04, color: vary(P.stoneDark, rnd, 0.08) });
  for (const sz of [-1, 1]) for (const sx of [-1, 1]) addBeam(mesh, { from: [sx * 2.55, wallTop - 0.42, sz * (halfD + 0.06)], to: [sx * 0.12, ridgeTop + 0.02, sz * (halfD + 0.06)], width: 0.16, height: 0.2, bevel: 0.025, color: P.timberDark });
  // bell-cote on the ridge near the front gable: timber frame + tiled gable roof + bell + yoke + finial
  const bz = 1.35;
  if (!W.lod1) {
    for (const sx of [-0.46, 0.46]) for (const zz of [bz - 0.55, bz + 0.55]) {
      addBox(mesh, { center: [sx, ridgeTop + 0.48, zz], size: [0.2, 1.36, 0.2], bevel: 0.025, color: vary(P.timber, rnd, 0.07) });
      addBox(mesh, { center: [sx, ridgeTop + 0.12, zz], size: [0.3, 0.2, 0.3], bevel: 0, color: P.stoneDark });
    }
    for (const zz of [bz - 0.55, bz + 0.55]) {
      addBox(mesh, { center: [0, ridgeTop + 0.72, zz], size: [1.16, 0.15, 0.15], bevel: 0.02, color: P.timberDark });
      for (const sx of [-1, 1]) addBeam(mesh, { from: [sx * 0.44, ridgeTop + 0.78, zz], to: [sx * 0.06, ridgeTop + 1.3, zz], width: 0.09, height: 0.1, bevel: 0.016, color: P.timber });
    }
    addBox(mesh, { center: [0, ridgeTop + 0.96, bz], size: [1.02, 0.12, 0.12], bevel: 0.02, color: P.timberDark });
    addLathe(mesh, { x: 0, y: ridgeTop + 0.42, z: bz, sides: 10, profile: [[0.31, 0], [0.3, 0.06], [0.25, 0.2], [0.19, 0.38], [0.13, 0.52], [0.09, 0.58]], colFn: (b, i) => vary(b < 2 ? P.gold : scalec(P.gold, 0.76 + 0.08 * (b % 2)), rnd, 0.08) });
    addBox(mesh, { center: [0, ridgeTop + 0.3, bz], size: [0.09, 0.26, 0.09], bevel: 0.012, color: P.iron });
    addBlob(mesh, { center: [0, ridgeTop + 0.12, bz], radii: [0.09, 0.11, 0.09], seg: 5, rings: 3, color: P.iron });
    addBox(mesh, { center: [0.04, ridgeTop + 0.02, bz + 0.04], size: [0.035, 0.38, 0.035], bevel: 0.008, color: P.rope });
  }
  // roof slabs stay in LOD1; tile courses, eave lips, bargeboards, ridge cap + twin finials only LOD0
  for (const sx of [-1, 1]) {
    addBox(mesh, { center: [sx * 0.42, ridgeTop + 1.42, bz], size: [1.14, 0.15, 1.52], bevel: 0.03, color: (f) => (f.axis === 1 && f.s > 0 ? mixc(P.roofTile, P.roofTileDark, 0.25) : P.roofTileDark), basis: eulerBasis([0, 0, sx * 38]) });
    if (!W.lod1) {
      const sa = 38 * Math.PI / 180, cs = Math.cos(sa), sn = Math.sin(sa);
      const bp = (lx, ly) => [sx * 0.42 + cs * lx + sx * sn * ly, ridgeTop + 1.42 - sx * sn * lx + cs * ly];
      for (const lx of [-0.4, 0.18]) {
        const [tx, ty] = bp(lx, 0.115);
        addBox(mesh, { center: [tx, ty, bz], size: [0.16, 0.055, 1.5], bevel: 0.018, color: vary(P.roofTile, rnd, 0.12), basis: eulerBasis([0, 0, sx * 38]) });
      }
      const [ex, ey] = bp(0.56, 0.05);
      addBox(mesh, { center: [ex, ey, bz], size: [0.1, 0.18, 1.64], bevel: 0.025, color: P.timberDark, basis: eulerBasis([0, 0, sx * 38]) });
      for (const e of [-1, 1]) addBeam(mesh, { from: [sx * 0.87, ridgeTop + 1.13, bz + e * 0.79], to: [sx * 0.02, ridgeTop + 1.88, bz + e * 0.79], width: 0.08, height: 0.16, bevel: 0.018, color: P.timberDark });
    }
  }
  addBox(mesh, { center: [0, ridgeTop + 1.9, bz], size: [0.22, 0.18, 1.72], bevel: 0.03, color: P.timberDark });
  if (!W.lod1) {
    for (const e of [-1, 1]) {
      addBox(mesh, { center: [0, ridgeTop + 1.9, bz + e * 0.86], size: [0.28, 0.24, 0.1], bevel: 0.025, color: P.iron });
      addSpike(mesh, { at: [0, ridgeTop + 1.98, bz + e * 0.86], dir: [0, 1, e * 0.42], len: 0.5, r: 0.085, sides: 4, color: P.gold });
    }
  }
  // rune stones flanking the door bay + aether crystal cluster
  addRuneStone(mesh, rnd, { x: 0.0, z: halfD + 0.78, h: 1.55, w: 0.58, rotY: 8 });
  addRuneStone(mesh, rnd, { x: 2.05, z: halfD + 0.78, h: 1.55, w: 0.58, rotY: -6 });
  const cc = [scalec(P.aether, 0.35), scalec(P.aether, 0.62), P.aether, P.rune];
  addCrystal(mesh, { at: [-2.25, 0.58, halfD + 0.42], dir: [-0.25, 1, 0.15], len: 0.78, r: 0.12, sides: 6, colors: cc });
  addCrystal(mesh, { at: [-2.04, 0.58, halfD + 0.6], dir: [0.3, 1, 0.2], len: 0.5, r: 0.09, sides: 5, colors: cc });
  addCrystal(mesh, { at: [-2.42, 0.58, halfD + 0.58], dir: [-0.4, 1, 0.05], len: 0.38, r: 0.08, sides: 5, colors: cc });
  addStone(mesh, rnd, { center: [-2.28, 0.3, halfD + 0.52], size: [0.72, 0.6, 0.62], color: P.stone[3] });
  // lanterns on wall brackets either side of the door bay + a lantern post at the right corner
  for (const lx of [-1.72, 1.78]) {
    addBeam(mesh, { from: [lx, floorY + 2.42, halfD + 0.06], to: [lx, floorY + 2.42, halfD + 0.56], width: 0.08, height: 0.08, bevel: 0.012, color: P.iron });
    addLantern(mesh, [lx, floorY + 2.4, halfD + 0.5], { s: 0.8 });
  }
  addLanternPost(mesh, rnd, 2.95, halfD + 1.15, { h: 3.0, rotY: 200, cloth: P.clothRed });
  // offering bench + pots + moss cushions
  addBox(mesh, { center: [-1.25, 0.42, halfD + 0.72], size: [1.3, 0.14, 0.46], bevel: 0.025, color: P.timber });
  for (const sx of [-0.48, 0.48]) addBox(mesh, { center: [-1.25 + sx, 0.2, halfD + 0.72], size: [0.14, 0.4, 0.4], bevel: 0.02, color: P.timberDark });
  addBarrel(mesh, rnd, -2.8, halfD + 0.95, { r: 0.27, h: 0.7 });
  if (!W.lod1) {
    // larger irregular moss cushions on the roof slopes + satellite lobes (worn top lit, dark fringe)
    const patches = [[1.05, 1.05, 0.74, 0.52], [-1.3, -1.35, 0.86, 0.6], [0.78, -2.15, 0.64, 0.46], [-1.05, 2.15, 0.56, 0.42], [1.52, -0.5, 0.52, 0.4], [-0.55, 0.55, 0.46, 0.36]];
    for (const [mx, mz, mr, mrz] of patches) {
      const mc = vary(P.moss, rnd, 0.1);
      addBlob(mesh, { center: [mx, ridgeTop - 1.49 * Math.abs(mx) + 0.13, mz], radii: [mr, 0.16, mrz], seg: 7, rings: 3, color: mc, colorFn: (p, n) => scalec(mixc(mc, P.stoneMoss, 0.4 - 0.22 * clamp01(n[1])), 0.72 + 0.4 * clamp01(n[1] * 0.5 + 0.5)) });
      if (mr < 0.5) continue;
      const sdx = mr * 0.6 * (rnd() > 0.5 ? 1 : -1), sdz = -mrz * 0.55;
      const slx = mx + sdx;
      addBlob(mesh, { center: [slx, ridgeTop - 1.49 * Math.abs(slx) + 0.1, mz + sdz], radii: [mr * 0.56, 0.11, mrz * 0.58], seg: 6, rings: 3, color: vary(P.mossLight, rnd, 0.12), colorFn: (p, n) => scalec(mixc(P.moss, P.mossLight, 0.45 + 0.3 * clamp01(n[1])), 0.78 + 0.32 * clamp01(n[1] * 0.5 + 0.5)) });
    }
  }
  return {
    mesh,
    colliders: [
      { center: [0, 1.92, -halfD], size: [4.5, 3.85, 0.5] },
      { center: [-halfW, 1.92, 0], size: [0.5, 3.85, 6.5] },
      { center: [halfW, 1.92, 0], size: [0.5, 3.85, 6.5] },
      { center: [-0.915, 1.92, halfD], size: [2.67, 3.85, 0.5] },
      { center: [1.915, 1.92, halfD], size: [0.67, 3.85, 0.5] },
      { center: [0.0, 0.8, halfD + 0.78], size: [0.68, 1.6, 0.42] },
      { center: [2.05, 0.8, halfD + 0.78], size: [0.68, 1.6, 0.42] },
    ],
  };
}
function buildLanternPost() {
  const mesh = new ColourMesh(); const rnd = rng(4201);
  addLanternPost(mesh, rnd, 0, 0, { h: 3.1, rotY: 0, cloth: P.clothRed });
  return { mesh, colliders: [{ center: [0, 1.6, 0], size: [0.5, 3.2, 0.5] }] };
}
function buildBannerPost() {
  const mesh = new ColourMesh(); const rnd = rng(4202);
  addBannerPost(mesh, rnd, 0, 0, { h: 4.3, rotY: 0, cloth: P.clothRed, emblem: P.clothMustard });
  return { mesh, colliders: [{ center: [0, 2.2, 0], size: [0.56, 4.4, 0.42] }] };
}
function buildWell() {
  const mesh = new ColourMesh(); const rnd = rng(4203);
  // stone ring: 12 blocks per course, 2 courses, radius 1.05
  const R = 1.05;
  for (let c = 0; c < 2; c += 1) for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2 + (c ? Math.PI / 12 : 0), rr = R + (c ? 0.05 : 0);
    addStone(mesh, rnd, { center: [Math.sin(a) * rr, 0.22 + c * 0.42, Math.cos(a) * rr], size: [0.56, 0.41, 0.44], rotY: a / (Math.PI / 180), color: mixc(P.stone[(i + c) % P.stone.length], P.stoneDark, 0.3) });
  }
  addLathe(mesh, { sides: 12, profile: [[1.08, 0], [1.08, 0.88], [0.78, 0.88], [0.78, 0.6]], colFn: (b) => (b === 0 ? P.stoneDark : b === 1 ? P.stone[1] : P.char), capTop: false, capBottom: false });
  addLathe(mesh, { y: 0.02, sides: 10, profile: [[0.76, 0], [0.76, 0.02]], colFn: () => P.clothBlue, capTop: true, capBottom: false });
  // posts + winch + roof
  for (const sx of [-0.95, 0.95]) { addBox(mesh, { center: [sx, 1.55, 0], size: [0.17, 2.7, 0.17], bevel: 0.025, color: P.timber }); if (!W.lod1) addBox(mesh, { center: [sx, 0.95, -0.42], size: [0.12, 0.12, 0.85], bevel: 0.02, color: P.timberDark, basis: eulerBasis([35, 0, 0]) }); }
  addTube(mesh, { points: [[-0.95, 2.1, 0], [0.95, 2.1, 0]], radii: 0.075, sides: W.lod1 ? 4 : 8, color: P.timberLight });
  addTube(mesh, { points: [[0.2, 2.1, 0], [0.2, 1.35, 0]], radii: 0.028, sides: 5, color: P.rope });
  addLathe(mesh, { x: 0.2, y: 1.05, z: 0, sides: 8, profile: [[0.13, 0], [0.17, 0.05], [0.18, 0.28], [0.15, 0.3]], colFn: (b) => (b === 1 ? P.iron : P.plankPale) });
  for (const sx of [-1, 1]) addBox(mesh, { center: [sx * 0.56, 3.1, 0], size: [1.42, 0.12, 2.5], bevel: 0.025, color: ({ axis, s }) => (axis === 1 && s > 0 ? scalec(P.roofTileDark, 0.8) : P.roofTileDark), edgeColor: scalec(P.roofTileDark, 1.04), basis: eulerBasis([0, 0, sx * 36]) });
  // shingle rows sitting on the slopes + eave fascia (no floating planes)
  if (!W.lod1) {
    const tan36 = Math.tan(36 * Math.PI / 180);
    for (const sx of [-1, 1]) {
      for (let i = 0; i < 4; i += 1) {
        const lx = sx * (0.24 + i * 0.26), ly = 3.52 - tan36 * Math.abs(lx) + 0.075;
        const bc = vary(P.roofTile, rnd, 0.14);
        addBox(mesh, { center: [lx, ly, 0], size: [0.3, 0.05, 2.44], bevel: 0.012, color: ({ axis, s }) => (axis === 1 && s > 0 ? scalec(bc, 0.8) : bc), edgeColor: scalec(bc, 1.04), basis: eulerBasis([0, 0, sx * 36]) });
      }
      addBeam(mesh, { from: [sx * 1.16, 2.66, -1.26], to: [sx * 1.16, 2.66, 1.26], width: 0.1, height: 0.14, bevel: 0.02, color: P.timberDark });
    }
  }
  addBox(mesh, { center: [0, 3.52, 0], size: [0.22, 0.22, 2.7], bevel: 0.035, color: P.iron });
  // desaturated moss cushions at the ring base
  if (!W.lod1) for (const a of [0.7, 2.6, 4.4]) {
    const mc = vary(P.stoneMoss, rnd, 0.12);
    addBlob(mesh, { center: [Math.sin(a) * 1.12, 0.08, Math.cos(a) * 1.12], radii: [0.24, 0.1, 0.2], seg: 6, rings: 3, color: mc, colorFn: (p, n) => scalec(mc, 0.7 + 0.4 * clamp01(n[1] * 0.5 + 0.5)) });
  }
  if (!W.lod1) addBox(mesh, { center: [0, 2.86, 0], size: [2.1, 0.16, 0.16], bevel: 0.025, color: P.timberDark });
  addBarrel(mesh, rnd, 1.55, 0.75, { r: 0.26, h: 0.62 });
  return { mesh, colliders: [{ center: [0, 0.5, 0], size: [2.75, 1.0, 2.75] }, { center: [0, 2.2, 0], size: [2.3, 2.6, 0.5] }] };
}
function buildBarricade() {
  const mesh = new ColourMesh(); const rnd = rng(4204);
  addBarricade(mesh, rnd, { x: 0, z: 0, rotY: 0, w: 2.6, h: 1.25 });
  return { mesh, colliders: [{ center: [0, 0.68, -0.05], size: [3.1, 1.36, 0.8] }] };
}

async function main() {
  const out = [];
  const shrineDirs = dirs('dwarf_shrine');
  const st = await emitVariant({ ...shrineDirs, assetId: 'dwarf_shrine', suffix: 'dwarf_shrine_ruined_stone', rootName: 'DwarfShrine', buildFn: buildShrine, budget: 15000, generator: 'aether f1-world-a build_props' });
  writeMeta('dwarf_shrine', {
    asset_id: 'dwarf_shrine', name: 'Dwarf shrine (stone chapel, aether bell-cote)', kind: 'building', source_pack: 'Medieval Village MegaKit + Fantasy Props MegaKit (Quaternius, CC0)',
    units: 'metres, +Y up, +Z = door side', pivot: 'ground centre of the 4 x 6 m wall rectangle', door_direction: '+Z',
    footprint: { ...foot(st), wall_w: 4.0, wall_d: 6.0 }, region_tag: REGION, material: 'one shared white PBR vertex-colour material (roughness 0.82, metallic 0)',
    door_clearance: { x_min: 0.42, x_max: 1.58, z: 3.0, height: 2.2, note: 'walkable opening in the +Z face, centre x = 1.0' },
    states: { ruined_stone: st }, budget_tris_lod0: 15000, notes: 'Dwarf village chapel/shrine: stone body, closed shutters (scared villagers), lit warm lanterns, cyan ward-runes on flanking stones, aether crystals at the left corner, bronze bell-cote on the ridge.',
  }, shrineDirs.godotDir, shrineDirs.l1Dir);
  out.push(`dwarf_shrine      ${st.triangles_lod0} / ${st.triangles_lod1}  h=${st.height}`);
  for (const [id, fn, name, facing, budget, note] of [
    ['prop_lantern_post', buildLanternPost, 'Village lantern post (warm glow)', '+X (lantern arm, cloth on -X)', 1500, '3.1 m timber post on stone base, iron lantern, red cloth pennant. Glow colour P.lamp in lib_f1.mjs.'],
    ['prop_banner_post', buildBannerPost, 'Village banner post', '+Z (cloth faces +Z/-Z)', 1200, '4.3 m standard with dyed red banner, mustard trim, cyan aether emblem diamond.'],
    ['prop_well', buildWell, 'Dwarf village well', 'n/a (radial)', 3500, '2.2 m stone ring, winch, bucket, tiled mini-roof, barrel.'],
    ['prop_barricade', buildBarricade, 'Timber stake barricade (scared-village perimeter)', '+Z (stakes face +Z)', 2000, '2.6 m wide pointed-stake barricade with two rails, rope lashings, stone feet. Chain 4-6 around the village edge.'],
  ]) {
    const d = dirs(id);
    const s = await emitVariant({ ...d, assetId: id, suffix: id, rootName: id.split('_').map((x) => x[0].toUpperCase() + x.slice(1)).join(''), buildFn: fn, budget, generator: 'aether f1-world-a build_props' });
    writeMeta(id, {
      asset_id: id, name, kind: 'prop', source_pack: 'Medieval Village MegaKit + Fantasy Props MegaKit (Quaternius, CC0)', units: 'metres, +Y up',
      pivot: 'ground centre', facing, footprint: foot(s), region_tag: REGION, material: 'one shared white PBR vertex-colour material (roughness 0.82, metallic 0)',
      states: { default: s }, budget_tris_lod0: budget, notes: note,
    }, d.godotDir, d.l1Dir);
    out.push(`${id.padEnd(18)}${s.triangles_lod0} / ${s.triangles_lod1}  h=${s.height}`);
  }
  console.log('build_props done:\n  ' + out.join('\n  '));
}
main().catch((e) => { console.error(e); process.exit(1); });
