#!/usr/bin/env node
// build_elder_hall.mjs - Elder Hall: long great hall (6 x 10 m walls, high 6x10 roof, ridge bell-cote,
// carved double door, banners + shields, side chimney). Four swap-in-place states.
//   Usage (from anywhere): node assets/tools/asset-pipeline/pairs/a2-civic/build_elder_hall.mjs [--stats] [--no-lod]
//
// QWEN: edit PALETTE + kitColor() in lib_civic_parts.mjs, the shape helpers there, and the shape /
// composition calls in buildIntact / buildDamaged / buildDestroyed / buildUnderConstruction below.
// DO NOT EDIT: LAYOUT numbers, the colliders arrays, drip/emitAsset wiring.
import path from 'node:path';
import {
  LOD, ColourMesh, addBox, addBeam, addBlob, addSpike, hex, mixc, scalec, rng, hash3, eulerBasis, vadd, vsub, vmul, vlerp, clampc,
} from './lib_civic.mjs';
import {
  P, LOD1, mark, clamp01, smooth, pick, vary, addLathe, kitColor, scorchAt, addKitLod, addLodRoof, addStone, buildPlinth, buildCornerPosts, buildRoofTrim,
  roofSurfaceY, buildChimneyTop, addGlassPane, buildFlowerBox, buildLantern, addBarrel, addBench, addWoodPile, addPot, addRubblePile, addAtticShade,
  addPlankDoor, addHangingSign, addAwning, addHerbBed, addHerbBundle, addSack, addTable, addStool, addLadder, addScaffold, addTimberStack, addBlockStack,
  addNoticeBoard, addRoundKiln, addBanner, addWallShield, addBelfry, addQuoins, emitAsset, addKit, localPt,
  addCollapsedRoof, addKitClipped, addFallenPlankDoor, destroyedScorch, destroyedGrade,
} from './lib_civic_parts.mjs';

const ASSET_ID = 'elder_hall';
const L = {
  halfW: 3, halfD: 5, floorY: 0.35, storey: 3.12,
  get wallTop() { return this.floorY + this.storey; },      // 3.47
  ridgeRise: 4.89,                                          // Roof_RoundTiles_6x10 rise
  get ridgeTop() { return this.wallTop + this.ridgeRise; }, // 8.36
  roofOverX: 4.12, roofOverZ: 5.95, gableRise: 4.38,        // Roof_Front_Brick6
  roofKit: 'Roof_RoundTiles_6x10', gableKit: 'Roof_Front_Brick6',
  plinthH: 0.175, budget: 18000,
};
const { halfW, halfD, floorY, wallTop, ridgeTop, roofOverX, roofOverZ } = L;
const BAYS_X = [-2, 0, 2];          // 3 bays of 2 m across front/back
const BAYS_Z = [-4, -2, 0, 2, 4];   // 5 bays of 2 m along the sides

const CHIMNEY = { x: -2.1, y: 4.68, z: -2.5 };   // pack shaft placed here (top = y + 3.18 = 7.86 above roof surface 5.86)

// wall placement helpers (kit wall panels are centred on the bay, exterior = local +Z)
const WF = (x, y = floorY) => ({ x, y, z: halfD });
const WB = (x, y = floorY) => ({ x, y, z: -halfD, rotY: 180 });
const WR = (z, y = floorY) => ({ x: halfW, y, z, rotY: 90 });
const WL = (z, y = floorY) => ({ x: -halfW, y, z, rotY: -90 });

/** Lay the full pack wall ring. `omit(set)` skips named bays (damaged / destroyed states). */
function layWalls(mesh, tint, omit = {}) {
  const K = (name, place, extra = {}) => addKitLod(mesh, name, place, extra, tint);
  const want = (k) => !omit[k];
  // front (+Z): window bay | great door bay | brick window bay
  if (want('f0')) K('Wall_Plaster_Window_Wide_Round', WF(-2));
  if (want('f1')) K('Wall_Plaster_Door_Round', WF(0));
  if (want('f2')) K('Wall_UnevenBrick_Window_Wide_Round', WF(2));
  // back (-Z): brick window | plaster | timber grid
  if (want('b0')) K('Wall_UnevenBrick_Window_Wide_Round', WB(-2));
  if (want('b1')) K('Wall_Plaster_Straight', WB(0));
  if (want('b2')) K('Wall_Plaster_WoodGrid', WB(2));
  // right (+X): brick | window | plaster | timber grid | brick
  if (want('r0')) K('Wall_UnevenBrick_Straight', WR(-4));
  if (want('r1')) K('Wall_Plaster_Window_Thin_Round', WR(-2));
  if (want('r2')) K('Wall_Plaster_Straight', WR(0));
  if (want('r3')) K('Wall_Plaster_WoodGrid', WR(2));
  if (want('r4')) K('Wall_UnevenBrick_Straight', WR(4));
  // left (-X): plaster | thin window | brick window | plaster | timber grid
  if (want('l0')) K('Wall_Plaster_Straight', WL(-4));
  if (want('l1')) K('Wall_Plaster_Window_Thin_Round', WL(-2));
  if (want('l2')) K('Wall_UnevenBrick_Window_Wide_Round', WL(0));
  if (want('l3')) K('Wall_Plaster_Straight', WL(2));
  if (want('l4')) K('Wall_Plaster_WoodGrid', WL(4));
}

/** Front pack windows (frames + shutters) and custom glazed panes for the side/rear windows. */
function dressWindows(mesh, tint, { shutters = true, withPanes = true } = {}) {
  const K = (name, place, extra = {}) => addKitLod(mesh, name, place, extra, tint);
  K('Window_Wide_Round1', WF(-2));
  K('Window_Wide_Round1', WF(2));
  if (shutters) {
    K('WindowShutters_Wide_Round_Open', WF(-2));
    }
  if (!withPanes) return;
  // side/rear windows: own framed glass panes on the outer wall face
  addGlassPane(mesh, { x: halfW + 0.075, y: floorY + 1.86, z: -2, w: 0.52, h: 0.98, rotY: 90, cols: 1, rows: 2, frame: true });
  addGlassPane(mesh, { x: -halfW - 0.075, y: floorY + 1.86, z: -2, w: 0.52, h: 0.98, rotY: -90, cols: 1, rows: 2, frame: true });
  addGlassPane(mesh, { x: -halfW - 0.075, y: floorY + 1.86, z: 0, w: 0.92, h: 1.05, rotY: -90, cols: 2, rows: 2, frame: true });
  addGlassPane(mesh, { x: -2, y: floorY + 1.86, z: -halfD - 0.075, w: 0.92, h: 1.05, rotY: 180, cols: 2, rows: 2, frame: true });
}

/** Great double door (two iron-strapped leaves in the pack door frame). */
function buildGreatDoor(mesh, rnd, { openL = 0, openR = 0, fallen = false } = {}) {
  if (LOD1.on) {
    addBox(mesh, { center: [0, floorY + 1.1, halfD + 0.1], size: [1.12, 2.12, 0.08], bevel: 0, color: P.timberDark });
    return;
  }
  if (fallen) return;
  // left leaf hinged at x = -0.56, right leaf hinged at x = +0.56 (rotY 180 so it extends -X)
  addPlankDoor(mesh, rnd, { x: -0.56, y: floorY + 0.03, z: halfD, w: 0.55, h: 2.18, rotY: 0, open: openL, planks: 3, strapRows: 2, color: P.timberDark });
  addPlankDoor(mesh, rnd, { x: 0.56, y: floorY + 0.03, z: halfD, w: 0.55, h: 2.18, rotY: 180, open: -openR, planks: 3, strapRows: 2, color: P.timberDark });
}

function doorSteps(mesh, rnd, { broken = false } = {}) {
  addBox(mesh, { center: [0, 0.27, halfD + 0.05], size: [2.0, 0.17, 0.34], bevel: 0.03, color: vary(P.stone[2], rnd, 0.05) });
  if (broken) return;
  addBox(mesh, { center: [0, 0.175, halfD + 0.33], size: [2.3, 0.17, 0.30], bevel: 0.03, color: vary(P.step, rnd, 0.05) });
  addBox(mesh, { center: [0, 0.085, halfD + 0.58], size: [2.6, 0.17, 0.30], bevel: 0.03, color: vary(P.stone[1], rnd, 0.05) });
}

const MID_POSTS_X = [[-1, halfD, 0.24, 0.18], [1, halfD, 0.24, 0.18], [-1, -halfD, 0.24, 0.18], [1, -halfD, 0.24, 0.18]];
const MOSS = [[-2.2, 2.2, 0.42], [-2.9, -1.6, 0.28], [1.9, 0.9, 0.38], [2.6, -3.2, 0.30], [2.4, 3.9, 0.26], [-1.5, 4.1, 0.24]];

// COLLIDERS (intact / damaged / destroyed shapes; keep openings walkable)
const COL_WALLS = [
  { center: [0, 1.85, -halfD], size: [2 * halfW + 0.5, 3.7, 0.5] },          // back wall
  { center: [-halfW, 1.85, 0], size: [0.5, 3.7, 2 * halfD + 0.4] },         // left wall
  { center: [halfW, 1.85, 0], size: [0.5, 3.7, 2 * halfD + 0.4] },          // right wall
  { center: [-1.72, 1.85, halfD], size: [2.5, 3.7, 0.5] },                  // front wall left of door
  { center: [1.72, 1.85, halfD], size: [2.5, 3.7, 0.5] },                   // front wall right of door
];

// ---------------------------------------------------------------------------------------------
// STATE: INTACT
// ---------------------------------------------------------------------------------------------
function buildIntact() {
  const mesh = new ColourMesh();
  const rnd = rng(1101);
  const tint = kitColor(L);
  const K = (name, place, extra = {}) => addKitLod(mesh, name, place, extra, tint);

  layWalls(mesh, tint);
  mark(mesh, 'walls');
  if (LOD1.on) addLodRoof(mesh, L); else K(L.roofKit, { x: 0, y: wallTop, z: 0 });
  K(L.gableKit, { x: 0, y: wallTop, z: halfD });
  K(L.gableKit, { x: 0, y: wallTop, z: -halfD, rotY: 180 });
  mark(mesh, 'roof+gables');
  dressWindows(mesh, tint, { shutters: false });
  K('DoorFrame_Round_WoodDark', WF(0));
  buildGreatDoor(mesh, rnd);
  mark(mesh, 'windows+door');

  // chimney (pack shaft + our cap and pots)
  K('Prop_Chimney', { x: CHIMNEY.x, y: CHIMNEY.y, z: CHIMNEY.z });
  buildChimneyTop(mesh, rnd, CHIMNEY.x, CHIMNEY.y + 3.18, CHIMNEY.z, { pots: 2 });
  mark(mesh, 'chimney');

  buildPlinth(mesh, rnd, L, { courses: 2, stoneMin: 1.45, stoneMax: 2.15, skip: (side, along) => side === 'front' && Math.abs(along) < 0.74 });
  mark(mesh, 'plinth');
  buildCornerPosts(mesh, rnd, L, { midPosts: MID_POSTS_X });
  mark(mesh, 'posts+beams');
  buildRoofTrim(mesh, rnd, L, { mossList: MOSS });
  addBelfry(mesh, rnd, L, { z: 1.2 });
  mark(mesh, 'roof trim+belfry');
  doorSteps(mesh, rnd);

  // front gable trim: great-door dressing (banners + shields + lantern), hall emblem on the gable
  addBanner(mesh, rnd, { x: -2.25, y: floorY + 3.02, z: halfD + 0.13, w: 0.62, h: 1.55, col: P.cloth, emblem: P.gold });
  addWallShield(mesh, rnd, { x: -1.55, y: floorY + 1.35, z: halfD + 0.10, r: 0.30, col: P.clothDeep, boss: P.gold });
  addWallShield(mesh, rnd, { x: 1.55, y: floorY + 1.35, z: halfD + 0.10, r: 0.30, col: P.clothBlue, boss: P.gold });
  buildLantern(mesh, 0.86, floorY + 2.62, halfD + 0.06);
  // gable rosette window + carved emblem (reads from 60 m)
  addGlassPane(mesh, { x: 0, y: wallTop + 1.55, z: halfD + 0.62, w: 0.78, h: 0.78, rotY: 0, cols: 2, rows: 2, frame: false, glow: false });
  addBox(mesh, { center: [0, wallTop + 0.9, halfD + 0.72], size: [1.1, 0.12, 0.16], bevel: 0.028, color: P.timberDark });
  if (!LOD1.on) {
  }
  mark(mesh, 'front dressing');

  // window boxes
  buildFlowerBox(mesh, rnd, -2, floorY + 0.96, halfD, { kind: 'flower' });
  buildFlowerBox(mesh, rnd, 2, floorY + 0.96, halfD, { kind: 'flower' });

  // clutter around the hall (kept clear of the 2.6 m step apron)
  K('Prop_Crate', { x: -3.86, y: 0, z: 5.05, rotY: 16 });
  addBarrel(mesh, rnd, -3.7, 3.95, { rot: 0.2 });
  addWoodPile(mesh, rnd, 3.78, -1.2, { logs: 8, len: 0.95, r: 0.075, axis: 'z' });
  addPot(mesh, rnd, 1.16, halfD + 0.42, 0.9);
  mark(mesh, 'clutter');

  return { mesh, colliders: COL_WALLS, height: ridgeTop + 1.6 };
}

// ---------------------------------------------------------------------------------------------
// STATE: DAMAGED (roof hole back-right, breached right wall bay, hanging door leaf, scorch)
// ---------------------------------------------------------------------------------------------
function buildDamaged() {
  const mesh = new ColourMesh();
  const rnd = rng(1202);
  const scorch = (col, mat, c) => {
    let out = scorchAt([2.7, wallTop + 2.2, -1.3], 3.2, 0.85)(col, mat, c);
    out = scorchAt([3.0, 1.4, -2.0], 2.3, 0.8)(out, mat, c);
    return out;
  };
  const tint = kitColor(L, scorch);
  const K = (name, place, extra = {}) => addKitLod(mesh, name, place, extra, tint);
  const charC = (c, k = 0.72) => mixc(vary(c, rnd, 0.06), P.char, k);

  // walls: right bay r1 (z=-2) and r2 (z=0) are breached -> leave r3/r4, break r2 partially
  layWalls(mesh, tint, { r1: true, r2: true });
  // ragged remains of the r2 bay: only the lower-left corner survives
  addKit(mesh, 'Wall_Plaster_Straight', WR(0), { colorFn: tint, filter: (c) => c[1] < floorY + 1.25 + 0.9 * hash3(c[2] * 1.7, 3.1, 0) - (c[2] < 0 ? 0.3 : 0) && c[2] > 0.4 });
  mark(mesh, 'walls');

  // roof with a ragged hole over the right-rear bays (x > 0.3, z in -3.9 .. -0.3)
  if (LOD1.on) addLodRoof(mesh, L);
  else addKit(mesh, L.roofKit, { x: 0, y: wallTop, z: 0 }, {
    colorFn: tint,
    filter: (c) => {
      const n = hash3(c[0] * 1.9, c[1] * 1.9, c[2] * 1.9);
      const rx = c[0] - 1.75, rz = c[2] + 2.05;
      return (rx * rx) / 3.1 + (rz * rz) / 4.6 > 0.62 + 0.5 * (n - 0.5);
    },
  });
  K(L.gableKit, { x: 0, y: wallTop, z: halfD });
  K(L.gableKit, { x: 0, y: wallTop, z: -halfD, rotY: 180 });
  mark(mesh, 'roof+gables');

  dressWindows(mesh, tint, { shutters: false, withPanes: false });
  // right thin window bay is gone; left windows stay
  addGlassPane(mesh, { x: -halfW - 0.075, y: floorY + 1.86, z: -2, w: 0.52, h: 0.98, rotY: -90, cols: 1, rows: 2, frame: true });
  addGlassPane(mesh, { x: -halfW - 0.075, y: floorY + 1.86, z: 0, w: 0.92, h: 1.05, rotY: -90, cols: 2, rows: 2, frame: true });
  addGlassPane(mesh, { x: -2, y: floorY + 1.86, z: -halfD - 0.075, w: 0.92, h: 1.05, rotY: 180, cols: 2, rows: 2, frame: true });
  K('DoorFrame_Round_WoodDark', WF(0));
  buildGreatDoor(mesh, rnd, { openL: 68, openR: 0 });   // left leaf hangs open into the doorway
  addWallShield(mesh, rnd, { x: -1.55, y: floorY + 1.35, z: halfD + 0.10, r: 0.30, col: P.clothDeep, boss: P.gold });
  buildLantern(mesh, 0.86, floorY + 2.62, halfD + 0.06);
  mark(mesh, 'windows+door');

  K('Prop_Chimney', { x: CHIMNEY.x, y: CHIMNEY.y, z: CHIMNEY.z });
  buildChimneyTop(mesh, rnd, CHIMNEY.x, CHIMNEY.y + 3.18, CHIMNEY.z, { pots: 2 });
  mark(mesh, 'chimney');

  buildPlinth(mesh, rnd, L, {
    courses: 2, stoneMin: 1.45, stoneMax: 2.15,
    skip: (side, along) => side === 'front' && Math.abs(along) < 0.74,
    gapMask: (side, along, course) => side === 'right' && along > -3.1 && along < 0.6 && (course < 0 ? along > -1.6 : hash3(along * 2.7, course * 3.3, 1.7) > 0.32) ? 1 : 0,
  });
  mark(mesh, 'plinth');
  buildCornerPosts(mesh, rnd, L, { midPosts: MID_POSTS_X, postTilt: { '1,-1': [1.5, -2] } });
  mark(mesh, 'posts+beams');
  const holeZ0 = -4.1, holeZ1 = -0.1, holeX = 0.4;
  buildRoofTrim(mesh, rnd, L, {
    mossList: MOSS.filter(([x, z]) => !(x > 0.2 && z < -0.2 && z > -4.2)),
    skipRidge: (z) => z > holeZ0 - 0.4 && z < holeZ1 + 0.2,
    skipBarge: (sz, sx) => sz === -1 && sx === 1,
    burn: (sz, z) => (sz === -1 ? (z < holeZ1 + 0.8 ? 0.85 : 0) : 0),
  });
  // belfry survives, slightly charred on the rear side
  addBelfry(mesh, rnd, L, { z: 1.2, broken: 0.25 });
  mark(mesh, 'roof trim+belfry');
  doorSteps(mesh, rnd);

  // charred rafter stubs poking into the roof hole + attic shade + fallen tiles/beams below
  const rafC = () => charC(P.timberLight, 0.6);
  for (const z of [-3.6, -2.2, -0.8]) {
    addBeam(mesh, { from: [0.05, ridgeTop - 0.12, z], to: [1.35 + 0.5 * hash3(z, 2, 3), roofSurfaceY(L, 1.7) - 0.05, z], width: 0.09, height: 0.13, bevel: 0.018, color: rafC(), up: [0, 0, 1] });
  }
  for (const [x, z0, z1] of [[1.2, -4.1, -2.4], [2.7, -3.7, -0.5]]) {
    addBeam(mesh, { from: [x, roofSurfaceY(L, x) - 0.06, z0], to: [x, roofSurfaceY(L, x) - 0.06, z1], width: 0.08, height: 0.1, bevel: 0.014, color: rafC() });
  }
  addAtticShade(mesh, { x0: 0.5, x1: halfW - 0.1, z0: -halfD + 0.1, z1: 0.6, y: wallTop - 0.02, col: hex('#251d17'), ribs: 3 });
  // splintered wall studs at the breached bays + fallen wall chunks / tiles
  for (const [z, h] of [[-3.0, 2.5], [-2.0, 3.0], [-1.05, 2.2], [-0.15, 0.8]]) {
    addBox(mesh, { center: [halfW, floorY + h / 2, z], size: [0.16, h, 0.16], bevel: 0.022, color: charC(P.timber, 0.6), basis: eulerBasis([0, 0, z === -1.05 ? -5 : 2]) });
    addSpike(mesh, { at: [halfW + (z === -1.05 ? 0.1 : 0), floorY + h, z], dir: [0.15, 1, 0], len: 0.3, r: 0.07, sides: 5, color: P.charMid, phase: rnd() });
  }
  addBeam(mesh, { from: [halfW + 0.1, floorY + 1.5, -2.95], to: [halfW + 0.1, wallTop - 0.18, -0.1], width: 0.14, height: 0.18, bevel: 0.022, color: charC(P.timber, 0.55) });
  addBeam(mesh, { from: [halfW + 0.1, floorY + 1.5, -0.95], to: [halfW + 0.1, wallTop - 0.18, -3.3], width: 0.13, height: 0.16, bevel: 0.022, color: charC(P.timber, 0.6) });
  // rubble: wall breach spill on the right + roof tiles below the hole (inside footprint edge)
  addRubblePile(mesh, rnd, { cx: 3.55, cz: -1.6, rx: 0.95, rz: 2.1, count: 10, yMax: 0.62, big: 0.42, small: 0.14, darken: 0.32, tiles: 6 });
  addRubblePile(mesh, rnd, { cx: 2.2, cz: -2.4, rx: 0.6, rz: 1.2, count: 5, yMax: 0.35, big: 0.32, small: 0.12, darken: 0.25, tiles: 3 });
  // tilted beam leaning out of the breach
  addBeam(mesh, { from: [2.35, floorY + 2.75, -0.6], to: [4.6, 0.28, -0.2], width: 0.16, height: 0.2, bevel: 0.026, color: charC(P.timberDark, 0.5) });

  // front dressing survives except the right banner (now hanging askew = not drawn)
  addBanner(mesh, rnd, { x: -2.25, y: floorY + 3.02, z: halfD + 0.13, w: 0.62, h: 1.55, col: P.cloth, emblem: P.gold });
  addBarrel(mesh, rnd, -3.7, 3.95, { rot: 0.2 });
  addBarrel(mesh, rnd, -4.15, 3.15, { r: 0.27, h: 0.66, rot: 0.8 });
  K('Prop_Crate', { x: -3.86, y: 0, z: 5.05, rotY: 16 });
  addPot(mesh, rnd, 1.16, halfD + 0.42, 0.9);
  mark(mesh, 'rubble+clutter');

  return {
    mesh,
    colliders: [
      ...COL_WALLS.slice(0, 3),
      COL_WALLS[3], COL_WALLS[4],
      { center: [3.55, 0.42, -1.6], size: [1.5, 0.85, 4.2] },   // wall/rubble spill blocking the breach
    ],
    height: ridgeTop + 1.6,
  };
}

// ---------------------------------------------------------------------------------------------
// STATE: DESTROYED (burnt ruin: wall stubs cut by a height field, sagging roof remnant, rubble)
// ---------------------------------------------------------------------------------------------
function buildDestroyed() {
  const mesh = new ColourMesh();
  const rnd = rng(1303);
  const EPIC = [[2.7, wallTop + 2.2, -1.3], [3.0, 1.4, -2.0]];
  const tint = kitColor(L, destroyedScorch(EPIC));
  const gradeC = destroyedGrade(EPIC);
  const K = (name, place, extra = {}) => addKitLod(mesh, name, place, extra, tint);
  const charC = (c, k = 0.7) => mixc(vary(c, rnd, 0.08), P.char, k);

  // plinth: mostly standing, gaps on the right and front-right
  buildPlinth(mesh, rnd, L, {
    courses: 2, darken: 0.28, stoneMin: 0.82, stoneMax: 1.28,
    gapMask: (side, along, course) => {
      if (side === 'front' && Math.abs(along) < 0.74 && course >= 0) return 1;
      if (course < 0) return side === 'right' && along > -1.2;
      const n = hash3(along * 2.3 + (side.length * 7), course * 3.1, 4.2);
      if (side === 'right') return along > -2.2 || n > 0.4;
      if (side === 'front') return along > 1.1 || (along > 0.3 && n > 0.6);
      if (side === 'left') return n > 0.86 && along > 2.2;
      return n > 0.9;
    },
  });
  mark(mesh, 'plinth');

  // wall stubs: pack wall panels clipped geometrically along the same noise height field (ragged broken tops)
  const stub = (name, place, hFn) => addKitClipped(mesh, name, place, tint, (x, z) => floorY + hFn(x, z));
  stub('Wall_Plaster_Window_Wide_Round', WF(-2), (x, z) => 1.85 + 1.15 * smooth(-3.2, -0.6, x) + 0.35 * (hash3(x * 2.1, 1, z) - 0.5));
  stub('Wall_Plaster_Door_Round', WF(0), (x, z) => 2.35 - 1.7 * smooth(-0.2, 0.95, x) + 0.3 * (hash3(x * 2.3, 2, z) - 0.5));
  stub('Wall_UnevenBrick_Straight', WR(4), (x, z) => 1.45 - 0.95 * smooth(3.7, 4.9, z) + 0.3 * (hash3(x * 2.5, 3, z) - 0.5));
  stub('Wall_Plaster_Straight', WL(-4), (x, z) => 2.3 - 1.3 * smooth(-4.9, -3.1, z) + 0.35 * (hash3(x * 2.7, 4, z) - 0.5));
  stub('Wall_Plaster_Window_Thin_Round', WL(-2), (x, z) => 1.5 + 0.8 * smooth(-2.9, -1.1, z) + 0.4 * (hash3(x * 2.9, 5, z) - 0.5));
  stub('Wall_Plaster_Straight', WL(2), (x, z) => 1.7 - 0.9 * smooth(1.2, 2.9, z) + 0.3 * (hash3(x * 3.1, 6, z) - 0.5));
  stub('Wall_UnevenBrick_Window_Wide_Round', WB(-2), (x, z) => 1.9 - 1.0 * smooth(-2.9, -0.8, x) + 0.3 * (hash3(x * 3.3, 7, z) - 0.5));
  stub('Wall_Plaster_Straight', WB(2), (x, z) => 0.75 + 0.35 * hash3(x * 3.5, 8, z));
  mark(mesh, 'wall stubs');

  // collapsed roof planes (round 3): primary plane leans from the surviving left wall stub top down into
  // the collapsed half; secondary broken plane rests on the main rubble mound. No vertical sails.
  {
    const r1 = addCollapsedRoof(mesh, rnd, {
      high: [-halfW + 0.1, 1.95, -2.6], dx: 0.94, dz: 0.34, len: 3.2, wid: 2.4, lowY: 0.24, grade: gradeC,
      rows: LOD1.on ? 2 : 3, cols: LOD1.on ? 1 : 3, rafters: LOD1.on ? 1 : 3,
    });
    const r2 = addCollapsedRoof(mesh, rnd, {
      high: [0.55, 1.05, 0.55], dx: 0.72, dz: 0.69, len: 2.2, wid: 1.7, lowY: 0.17, grade: gradeC,
      rows: LOD1.on ? 1 : 2, cols: LOD1.on ? 1 : 2, rafters: LOD1.on ? 1 : 2,
    });
    // rubble propping the planes + broken tiles at the torn edges
    addRubblePile(mesh, rnd, { cx: 0.55, cz: 0.55, rx: 1.3, rz: 1.4, count: LOD1.on ? 6 : 10, yMax: 0.95, big: 0.42, small: 0.14, darken: 0.55, tiles: 4, grade: gradeC });
    addRubblePile(mesh, rnd, { cx: r1.low[0], cz: r1.low[2], rx: 1.1, rz: 1.0, count: LOD1.on ? 4 : 7, yMax: 0.5, big: 0.36, small: 0.12, darken: 0.5, tiles: 4, grade: gradeC });
    addRubblePile(mesh, rnd, { cx: r2.low[0], cz: r2.low[2], rx: 0.9, rz: 0.8, count: LOD1.on ? 3 : 5, yMax: 0.4, big: 0.34, small: 0.12, darken: 0.55, tiles: 3, grade: gradeC });
  }
  mark(mesh, 'collapsed roof');

  // charred uprights, fallen ridge beam + rafters, chimney stump
  for (const [x, z, h, lean] of [[-halfW, halfD, 2.55, [3, -2]], [-halfW, -halfD, 2.9, [-2, 4]], [-0.1, -halfD, 2.25, [4, -3]], [halfW - 0.3, -halfD, 0.9, [-3, 2]]]) {
    addBox(mesh, { center: [x, floorY + h / 2, z], size: [0.28, h, 0.28], bevel: 0.028, color: charC(P.timber, 0.72), basis: eulerBasis([lean[0], 0, lean[1]]) });
    addSpike(mesh, { at: [x + lean[0] * 0.02, floorY + h, z], dir: [lean[0] * 0.02, 1, -lean[1] * 0.02], len: 0.36, r: 0.09, sides: 5, color: P.charMid, phase: rnd() });
  }
  addBeam(mesh, { from: [-2.4, 0.5, 4.1], to: [2.3, 2.05, -0.9], width: 0.2, height: 0.24, bevel: 0.03, color: charC(P.timberDark, 0.75) });
  for (const [a, b] of [[[-2.0, 1.25, -4.3], [0.2, 2.75, -1.1]], [[1.5, 0.32, 0.6], [3.6, 1.75, -1.3]], [[-1.2, 0.36, 4.4], [0.9, 1.35, 1.9]], [[2.2, 0.3, 3.6], [3.4, 1.05, 1.3]]]) {
    addBeam(mesh, { from: a, to: b, width: 0.12, height: 0.15, bevel: 0.022, color: charC(P.timberLight, 0.66) });
  }
  // chimney: broken shaft (sunken pack chimney) + jagged top
  const chY = 1.05;   // shaft top at 4.23, well below the old ridge
  K('Prop_Chimney', { x: CHIMNEY.x, y: chY, z: CHIMNEY.z });
  buildChimneyTop(mesh, rnd, CHIMNEY.x, chY + 3.18, CHIMNEY.z, { ruined: true, charred: 0.8 });

  // fallen great door leaf (flat on the rubble) + charred joists + floor boards at the back
  if (!LOD1.on) addFallenPlankDoor(mesh, rnd, { x: -0.35, z: halfD + 0.52, w: 0.56, h: 2.18, yaw: 78, y: 0.17, planks: 3, strapRows: 2, color: mixc(P.timberDark, P.char, 0.45) });
  for (const z of [-3.6, -1.8, 0.2, 2.2]) addBeam(mesh, { from: [-halfW + 0.1, floorY - 0.03, z], to: [halfW - 0.1, floorY - 0.03, z + (rnd() - 0.5) * 0.3], width: 0.11, height: 0.14, bevel: 0.018, color: charC(P.timberDark, 0.68) });
  for (let i = 0; i < 7; i += 1) addBox(mesh, { center: [-1.7 + (rnd() - 0.5) * 0.2, floorY + 0.075, -4.5 + i * 0.36], size: [1.25 + rnd() * 0.2, 0.045, 0.32], bevel: 0.012, color: mixc(vary(P.plankPale, rnd, 0.06), P.char, 0.55), basis: eulerBasis([0, (rnd() - 0.5) * 4, (rnd() - 0.5) * 2.5]) });
  mark(mesh, 'charred timbers');

  // rubble field: big mound right/front + scattered blocks + roof tiles (graded soot/grey, ash patch)
  addRubblePile(mesh, rnd, { cx: 1.5, cz: 1.6, rx: 1.75, rz: 3.2, count: 26, yMax: 1.15, big: 0.5, small: 0.17, darken: 0.55, tiles: 14, grade: gradeC, ash: true });
  addRubblePile(mesh, rnd, { cx: -1.6, cz: -2.6, rx: 1.15, rz: 1.9, count: 10, yMax: 0.55, big: 0.36, small: 0.13, darken: 0.48, tiles: 6, grade: gradeC });
  addRubblePile(mesh, rnd, { cx: 3.9, cz: -2.6, rx: 0.95, rz: 1.75, count: 10, yMax: 0.5, big: 0.36, small: 0.13, darken: 0.55, tiles: 8, grade: gradeC });
  addRubblePile(mesh, rnd, { cx: 1.9, cz: -4.3, rx: 1.3, rz: 0.85, count: 8, yMax: 0.45, big: 0.34, small: 0.12, darken: 0.55, tiles: 5, grade: gradeC });
  addRubblePile(mesh, rnd, { cx: 0.2, cz: 5.65, rx: 1.8, rz: 0.75, count: 8, yMax: 0.35, big: 0.32, small: 0.12, darken: 0.48, tiles: 6, grade: gradeC });
  mark(mesh, 'rubble');

  return {
    mesh,
    height: 5.4,
    colliders: [
      { center: [1.0, 0.65, 0.8], size: [3.6, 1.3, 5.8] },        // collapsed roof + main rubble mound
      { center: [-2.6, 0.85, -2.4], size: [1.5, 1.7, 4.4] },      // roof remnant + back-left stubs
      { center: [-2.85, 0.6, 2.9], size: [0.8, 1.2, 3.6] },       // left wall stub (front half)
      { center: [3.4, 0.4, -2.9], size: [1.6, 0.8, 3.6] },        // right-rear rubble + chimney base
      { center: [0.0, 0.45, 5.55], size: [3.6, 0.9, 1.2] },       // front rubble + fallen door leaf
    ],
  };
}

// ---------------------------------------------------------------------------------------------
// STATE: UNDER CONSTRUCTION (plinth, joists + part boards, 4 posts + 3 wall bays, roof skeleton,
// scaffold on the front-right, timber/brick stacks, ladder)
// ---------------------------------------------------------------------------------------------
function buildUnderConstruction() {
  const mesh = new ColourMesh();
  const rnd = rng(1404);
  const tint = kitColor(L, (col, mat, c) => scalec(col, (0.86 + 0.14 * smooth(0, 0.8, c[1])) * (1.04 + 0.06 * hash3(c[0], c[1], c[2]))));
  const K = (name, place, extra = {}) => addKitLod(mesh, name, place, extra, tint);

  buildPlinth(mesh, rnd, L, { courses: 2, stoneMin: 0.82, stoneMax: 1.28, skip: (side, along) => side === 'front' && Math.abs(along) < 0.74 });
  addBox(mesh, { center: [0, 0.27, halfD + 0.05], size: [2.0, 0.17, 0.34], bevel: 0.03, color: vary(P.stone[2], rnd, 0.05) });
  mark(mesh, 'plinth');

  // floor frame: sill plates + joists across X + boards laid over the back two-fifths
  const joistC = () => vary(P.timberLight, rnd, 0.07);
  addBeam(mesh, { from: [-halfW, floorY + 0.08, halfD], to: [halfW, floorY + 0.08, halfD], width: 0.16, height: 0.18, bevel: LOD1.on ? 0 : 0.022, color: joistC() });
  addBeam(mesh, { from: [-halfW, floorY + 0.08, -halfD], to: [halfW, floorY + 0.08, -halfD], width: 0.16, height: 0.18, bevel: LOD1.on ? 0 : 0.022, color: joistC() });
  addBeam(mesh, { from: [-halfW, floorY + 0.08, -halfD], to: [-halfW, floorY + 0.08, halfD], width: 0.16, height: 0.18, bevel: LOD1.on ? 0 : 0.022, color: joistC() });
  addBeam(mesh, { from: [halfW, floorY + 0.08, -halfD], to: [halfW, floorY + 0.08, halfD], width: 0.16, height: 0.18, bevel: LOD1.on ? 0 : 0.022, color: joistC() });
  const nJ = 13;
  for (let i = 0; i < nJ; i += 1) {
    const z = -halfD + 0.42 + i * ((2 * halfD - 0.84) / (nJ - 1));
    addBeam(mesh, { from: [-halfW - 0.05, floorY + 0.02, z], to: [halfW + 0.05, floorY + 0.02, z], width: 0.11, height: 0.15, bevel: LOD1.on ? 0 : 0.018, color: joistC() });
  }
  const nB = LOD1.on ? 5 : 11;
  for (let i = 0; i < nB; i += 1) {
    const z = -halfD + 0.16 + i * 0.34;
    addBox(mesh, { center: [-halfW + 2.0, floorY + 0.105, z], size: [3.9, 0.045, 0.32], bevel: LOD1.on ? 0 : 0.014, color: vary(i % 2 ? P.plankPale : P.timberLight, rnd, 0.07), basis: eulerBasis([0, (rnd() - 0.5) * 0.8, 0]) });
  }
  addBox(mesh, { center: [-0.3, floorY + 0.12, 1.35], size: [3.6, 0.045, 0.32], bevel: LOD1.on ? 0 : 0.014, color: vary(P.plankPale, rnd, 0.06), basis: eulerBasis([0, 4, 0]) });
  mark(mesh, 'floor frame');

  // 4 corner posts + back wall (3 bays) + left wall bay at z=-4; stud framing fills the rest
  buildCornerPosts(mesh, rnd, L, { braces: false, beamSides: [], midPosts: MID_POSTS_X });
  K('Wall_Plaster_Straight', WB(-2));
  K('Wall_Plaster_Window_Wide_Round', WB(0));
  K('Wall_Plaster_Straight', WB(2));
  K('Wall_Plaster_Straight', WL(-4));
  mark(mesh, 'walls started');
  const studC = () => vary(P.timberLight, rnd, 0.06);
  const plateY = wallTop - 0.08;
  for (const [a, b] of [[[-halfW, plateY, halfD], [halfW, plateY, halfD]], [[halfW, plateY, -halfD], [halfW, plateY, halfD]], [[-halfW, plateY, -halfD], [-halfW, plateY, halfD]], [[-halfW, plateY, -halfD], [halfW, plateY, -halfD]]]) addBeam(mesh, { from: a, to: b, width: 0.16, height: 0.18, bevel: LOD1.on ? 0 : 0.022, color: studC() });
  // mid rails
  for (const y of [floorY + 1.55]) {
    addBeam(mesh, { from: [-halfW, y, halfD], to: [halfW, y, halfD], width: 0.12, height: 0.14, bevel: LOD1.on ? 0 : 0.018, color: studC() });
    addBeam(mesh, { from: [halfW, y, -halfD], to: [halfW, y, halfD], width: 0.12, height: 0.14, bevel: LOD1.on ? 0 : 0.018, color: studC() });
    addBeam(mesh, { from: [-halfW, y, -halfD], to: [-halfW, y, halfD], width: 0.12, height: 0.14, bevel: LOD1.on ? 0 : 0.018, color: studC() });
  }
  const stud = (x, z, h = L.storey) => addBox(mesh, { center: [x, floorY + h / 2, z], size: [0.14, h, 0.14], bevel: LOD1.on ? 0 : 0.018, color: studC() });
  for (const x of [-1, 1]) stud(x, halfD);
  for (const x of [-0.62, 0.62]) stud(x, halfD + 0.02, 2.55);
  for (const z of [-3, -2, -1, 0, 1, 2, 3, 4]) stud(halfW, z);
  for (const z of [-3, -2, -1, 0, 1, 2, 3]) stud(-halfW, z);
  // diagonal braces on open bays
  addBeam(mesh, { from: [-2.9, floorY + 0.12, halfD], to: [-1.1, wallTop - 0.14, halfD], width: 0.1, height: 0.12, bevel: LOD1.on ? 0 : 0.018, color: studC() });
  addBeam(mesh, { from: [2.9, floorY + 0.12, halfD], to: [1.1, wallTop - 0.14, halfD], width: 0.1, height: 0.12, bevel: LOD1.on ? 0 : 0.018, color: studC() });
  addBeam(mesh, { from: [halfW, floorY + 0.12, 4.9], to: [halfW, wallTop - 0.14, 3.1], width: 0.1, height: 0.12, bevel: LOD1.on ? 0 : 0.018, color: studC() });
  addBeam(mesh, { from: [-halfW, floorY + 0.12, 2.9], to: [-halfW, wallTop - 0.14, 1.1], width: 0.1, height: 0.12, bevel: LOD1.on ? 0 : 0.018, color: studC() });
  mark(mesh, 'framing');

  // roof skeleton: ridge pole, 11 rafter pairs, purlins + battens, one tiled patch at back-left, 2 trusses
  const ridgeY = ridgeTop - 0.2;
  addBeam(mesh, { from: [0, ridgeY, -roofOverZ + 0.08], to: [0, ridgeY, roofOverZ - 0.08], width: 0.17, height: 0.22, bevel: LOD1.on ? 0 : 0.024, color: vary(P.timber, rnd, 0.05) });
  const xEave = roofOverX - 0.14, yEave = wallTop - 0.2;
  const slopeY = (x) => ridgeY + (yEave - ridgeY) * (Math.abs(x) / xEave);
  const nR = 11;
  for (let i = 0; i < nR; i += 1) {
    const z = -roofOverZ + 0.35 + i * ((2 * roofOverZ - 0.7) / (nR - 1));
    for (const sx of [-1, 1]) addBeam(mesh, { from: [sx * 0.07, ridgeY - 0.07, z], to: [sx * xEave, yEave, z], width: 0.09, height: 0.13, bevel: LOD1.on ? 0 : 0.018, color: vary(P.timberLight, rnd, 0.06), up: [0, 0, 1] });
  }
  for (const frac of [0.34, 0.68]) for (const sx of [-1, 1]) {
    const x = sx * xEave * frac, y = slopeY(x) + 0.05;
    addBeam(mesh, { from: [x, y, -roofOverZ + 0.2], to: [x, y, roofOverZ - 0.2], width: 0.08, height: 0.09, bevel: LOD1.on ? 0 : 0.012, color: vary(P.timber, rnd, 0.05) });
  }
  if (!LOD1.on) for (const sx of [-1, 1]) for (let k = 1; k <= 4; k += 1) {
    const x = sx * xEave * (k * 0.2), y = slopeY(x) + 0.115;
    addBeam(mesh, { from: [x, y, -roofOverZ + 0.2], to: [x, y, roofOverZ - 0.2], width: 0.05, height: 0.05, bevel: 0.008, color: vary(P.plankPale, rnd, 0.06) });
  }
  // tiled patch: back-left quarter of the pack roof already laid
  if (!LOD1.on) K(L.roofKit, { x: 0, y: wallTop, z: 0 }, { filter: (c) => c[2] < -2.3 && c[0] < 0.3 });
  // gable trusses (front + back): tie beam, king post, rafter rafters
  for (const sz of [-1, 1]) {
    const z = sz * halfD;
    addBeam(mesh, { from: [-halfW - 0.1, wallTop - 0.04, z], to: [halfW + 0.1, wallTop - 0.04, z], width: 0.14, height: 0.16, bevel: LOD1.on ? 0 : 0.02, color: studC() });
    addBeam(mesh, { from: [-halfW - 0.12, wallTop + 0.04, z], to: [0, ridgeY - 0.05, z], width: 0.1, height: 0.14, bevel: LOD1.on ? 0 : 0.02, color: studC(), up: [0, 0, 1] });
    addBeam(mesh, { from: [halfW + 0.12, wallTop + 0.04, z], to: [0, ridgeY - 0.05, z], width: 0.1, height: 0.14, bevel: LOD1.on ? 0 : 0.02, color: studC(), up: [0, 0, 1] });
    addBox(mesh, { center: [0, wallTop + 1.85, z], size: [0.13, 3.7, 0.13], bevel: LOD1.on ? 0 : 0.018, color: studC() });
  }
  mark(mesh, 'roof skeleton');

  // scaffold on the front-right of the hall (2 lifts) + ladder + stacks
  addScaffold(mesh, rnd, { cx: 1.2, cz: halfD + 0.12, halfLen: 2.0, lifts: [1.55, 3.05], depth: 0.85 });
  addLadder(mesh, rnd, { x0: 3.55, z0: halfD + 1.55, x1: 3.3, z1: halfD + 0.95, y1: 3.05, rungs: 8 });
  addTimberStack(mesh, rnd, -3.9, 1.6, { rows: 5, cols: 2, len: 2.8 });
  addBlockStack(mesh, rnd, 4.0, -2.2, { rows: 4, cols: 3, rotY: 4, color: mixc(P.stone[1], hex('#9a5a3e'), 0.35) });
  addBlockStack(mesh, rnd, 4.1, 1.6, { rows: 3, cols: 3, rotY: -6 });
  addRubblePile(mesh, rnd, { cx: 3.9, cz: -4.1, rx: 0.6, rz: 0.9, count: 7, yMax: 0.35, big: 0.3, small: 0.13, darken: 0.05, tiles: 0 });
  // mortar tub + trestle in front-left
  addLathe(mesh, { x: -2.6, y: 0, z: halfD + 1.5, sides: 10, profile: [[0.32, 0], [0.36, 0.07], [0.36, 0.4], [0.32, 0.42]], colFn: (b, i) => (b < 0 ? P.timberDark : i % 2 ? P.timber : P.timberLight), capBottom: true, capTop: false });
  addLathe(mesh, { x: -2.6, y: 0.34, z: halfD + 1.5, sides: 10, profile: [[0.31, 0], [0.31, 0.03]], colFn: () => hex('#9a9488'), capTop: true, capBottom: false });
  addBox(mesh, { center: [-0.9, 0.72, halfD + 0.75], size: [1.6, 0.07, 0.32], bevel: LOD1.on ? 0 : 0.018, color: vary(P.plankPale, rnd, 0.06), basis: eulerBasis([0, -9, 0]) });
  for (const sx of [-0.55, 0.55]) addBeam(mesh, { from: [-0.9 + sx + 0.12, 0.02, halfD + 0.72], to: [-0.9 + sx - 0.08, 0.72, halfD + 0.75], width: 0.06, height: 0.08, bevel: LOD1.on ? 0 : 0.012, color: P.timber, up: [0, 0, 1] });
  mark(mesh, 'scaffold+stacks');

  return {
    mesh,
    height: ridgeTop + 1.45,
    colliders: [
      { center: [0, 1.85, -halfD], size: [2 * halfW + 0.5, 3.7, 0.5] },     // back wall (built)
      { center: [-2.0, 1.85, -5 + 1.0 + 0.0], size: [2.4, 3.7, 0.5] },     // placeholder replaced below
      { center: [-halfW, 1.85, -4 + 1.0], size: [0.5, 3.7, 1.4] },         // left built bay
      { center: [-halfW, 1.85, 1.5], size: [0.5, 3.7, 5.2] },              // left framing
      { center: [1.0, 1.85, halfD], size: [2.2, 3.7, 0.5] },               // front door jamb framing (right bay)
      { center: [1.2, 1.6, halfD + 1.0], size: [4.3, 3.2, 1.0] },          // front scaffold run
      { center: [halfW, 1.85, 0.0], size: [0.5, 3.7, 10.2] },              // right framing
    ],
  };
}

const STATES = [
  ['under_construction', buildUnderConstruction],
  ['intact', buildIntact],
  ['damaged', buildDamaged],
  ['destroyed', buildDestroyed],
];

// fix the under-construction collider list before emitting (the row above is replaced here so the table stays readable)
STATES[0][1] = (() => {
  const orig = STATES[0][1];
  return () => {
    const r = orig();
    r.colliders = [
      { center: [0, 1.85, -halfD], size: [2 * halfW + 0.5, 3.7, 0.5] },     // back wall (3 bays built)
      { center: [-halfW, 1.85, -4], size: [0.5, 3.7, 2.4] },               // left wall - built bay at z=-4
      { center: [-halfW, 1.85, 1.5], size: [0.5, 3.7, 4.8] },              // left wall framing (z=-1..4)
      { center: [halfW, 1.85, 0.0], size: [0.5, 3.7, 10.2] },              // right wall framing
      { center: [1.45, 1.85, halfD], size: [3.1, 3.7, 0.5] },              // front-right framing (door bay stays open)
      { center: [1.2, 1.6, halfD + 1.02], size: [4.3, 3.2, 1.0] },         // front scaffold run
    ];
    return r;
  };
})();

const meta = {
  name: 'Elder Hall',
  kind: 'building',
  region_tag: 'temperate_village',
  pivot: 'ground centre of the 6 x 10 m wall rectangle (wall centre planes x = +-3, z = +-5)',
  door_direction: '+Z',
  footprint: { width: 8.24, depth: 11.9, wall_w: 6.0, wall_d: 10.0, note: 'includes roof overhang (6x10 roof + eave finials); wall centre planes 6.0 x 10.0, 3 x 5 bays of 2 m' },
  door_clearance: { x_min: -0.56, x_max: 0.56, z: 5.0, height: 2.3, note: 'double door opening on the +Z gable front, centred x=0' },
  extra: { layout: { halfW, halfD, floorY, wallTop: +wallTop.toFixed(2), ridgeTop: +ridgeTop.toFixed(2), bays_x: BAYS_X, bays_z: BAYS_Z, roof_kit: L.roofKit, gable_kit: L.gableKit } },
};

await emitAsset({ id: ASSET_ID, meta, states: STATES, budget: L.budget, generator: 'aether pairs/a2-civic' });
