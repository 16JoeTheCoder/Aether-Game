#!/usr/bin/env node
// build_storehouse.mjs - Fortified Storehouse: squat 6 x 8 m stone-brick warehouse (3 x 4 bays, 6x8 roof),
// heavy double plank doors in stone jambs with lintel + threshold, corner quoin buttresses, hoist beam
// with rope hook + barred loft window on the front gable, sacks/crate/barrel/sign clutter. Four states.
//   Usage: node assets/tools/asset-pipeline/pairs/a2-civic/build_storehouse.mjs [--stats] [--no-lod]
//
// Shape/material steps only: palette + kitColor + helpers live in lib_civic_parts.mjs.
// DO NOT EDIT: LAYOUT numbers, collider tables, emitAsset wiring, gltfpack call, budget.
import {
  LOD, ColourMesh, addBox, addBeam, addBlob, addSpike, hex, mixc, scalec, rng, hash3, eulerBasis, vadd, vsub, vmul, vlerp, clampc,
} from './lib_civic.mjs';
import {
  P, LOD1, mark, clamp01, smooth, pick, vary, addLathe, kitColor, scorchAt, addKitLod, addLodRoof, addStone, buildPlinth, buildCornerPosts, buildRoofTrim,
  roofSurfaceY, buildChimneyTop, addGlassPane, buildLantern, addBarrel, addPot, addRubblePile, addAtticShade,
  addPlankDoor, addHangingSign, addSack, addLadder, addScaffold, addTimberStack, addBlockStack, addNoticeBoard,
  addWallShield, addQuoins, addDiamond, emitAsset, addKit,
  addCollapsedRoof, addKitClipped, addFallenPlankDoor, destroyedScorch, destroyedGrade,
} from './lib_civic_parts.mjs';

const ASSET_ID = 'storehouse';
const L = {
  halfW: 3, halfD: 4, floorY: 0.35, storey: 3.12,
  get wallTop() { return this.floorY + this.storey; },      // 3.47
  ridgeRise: 4.89,                                          // Roof_RoundTiles_6x8 rise
  get ridgeTop() { return this.wallTop + this.ridgeRise; }, // 8.36
  roofOverX: 4.12, roofOverZ: 4.85, gableRise: 4.38,        // Roof_Front_Brick6
  roofKit: 'Roof_RoundTiles_6x8', gableKit: 'Roof_Front_Brick6',
  plinthH: 0.175, budget: 15000,
};
const { halfW, halfD, floorY, wallTop, ridgeTop, roofOverX, roofOverZ } = L;
const BAYS_X = [-2, 0, 2];          // 3 bays of 2 m across front/back
const BAYS_Z = [-3, -1, 1, 3];      // 4 bays of 2 m along the sides
const DOOR_H = 2.3;

const WF = (x, y = floorY) => ({ x, y, z: halfD });
const WB = (x, y = floorY) => ({ x, y, z: -halfD, rotY: 180 });
const WR = (z, y = floorY) => ({ x: halfW, y, z, rotY: 90 });
const WL = (z, y = floorY) => ({ x: -halfW, y, z, rotY: -90 });

/** Lay the full stone-brick wall ring. `omit(set)` skips named bays (damaged / destroyed states). */
function layWalls(mesh, tint, omit = {}) {
  const K = (name, place, extra = {}) => addKitLod(mesh, name, place, extra, tint);
  const want = (k) => !omit[k];
  // front (+Z): small barred window bay | double door bay | blank buttressed bay (keys sign)
  if (want('f0')) K('Wall_UnevenBrick_Window_Thin_Round', WF(-2));
  if (want('f1')) K('Wall_Plaster_Door_Round', WF(0));
  if (want('f2')) K('Wall_UnevenBrick_Straight', WF(2));
  // back (-Z): blank | small thin window | blank
  if (want('b0')) K('Wall_UnevenBrick_Straight', WB(-2));
  if (want('b1')) K('Wall_UnevenBrick_Window_Thin_Round', WB(0));
  if (want('b2')) K('Wall_UnevenBrick_Straight', WB(2));
  // right (+X): blank | blank (breach bay in damaged) | small window | blank
  if (want('r0')) K('Wall_UnevenBrick_Straight', WR(-3));
  if (want('r1')) K('Wall_UnevenBrick_Straight', WR(-1));
  if (want('r2')) K('Wall_UnevenBrick_Window_Thin_Round', WR(1));
  if (want('r3')) K('Wall_UnevenBrick_Straight', WR(3));
  // left (-X): blank | small window | blank | blank
  if (want('l0')) K('Wall_UnevenBrick_Straight', WL(-3));
  if (want('l1')) K('Wall_UnevenBrick_Window_Thin_Round', WL(-1));
  if (want('l2')) K('Wall_UnevenBrick_Straight', WL(1));
  if (want('l3')) K('Wall_UnevenBrick_Straight', WL(3));
}

/** Stone-brick windows: pack thin windows on front/back, framed glazed panes on the sides. */
function dressWindows(mesh, tint, { withPanes = true } = {}) {
  const K = (name, place, extra = {}) => addKitLod(mesh, name, place, extra, tint);
  K('Window_Thin_Round1', WF(-2));
  K('Window_Thin_Round1', WB(0));
  if (!withPanes) return;
  // side windows (right z=1, left z=-1): framed panes with a set of iron bars
  for (const [sx, z] of [[1, 1], [-1, -1]]) {
    addGlassPane(mesh, { x: sx * (halfW + 0.075), y: floorY + 1.86, z, w: 0.48, h: 0.95, rotY: sx * 90, cols: 1, rows: 2, frame: true });
    if (!LOD1.on) for (const off of [-0.14, 0, 0.14]) addBox(mesh, { center: [sx * (halfW + 0.13), floorY + 1.86, z + off], size: [0.035, 0.86, 0.035], bevel: 0, color: P.iron });
  }
}

/** Signature double plank doors: two 0.92 m leaves hinged at x = -+0.92, planks 5, iron straps, no studs. */
function buildGreatDoor(mesh, rnd, { openL = 0, openR = 0 } = {}) {
  if (LOD1.on) {
    addBox(mesh, { center: [0, floorY + 1.15, halfD + 0.1], size: [1.84, DOOR_H, 0.09], bevel: 0, color: P.timberDark });
    return;
  }
  const col = mixc(P.timberDark, P.timber, 0.25);
  addPlankDoor(mesh, rnd, { x: -0.92, y: floorY + 0.03, z: halfD, w: 0.92, h: DOOR_H, rotY: 0, open: openL, planks: 5, strapRows: 2, studs: false, color: col });
  addPlankDoor(mesh, rnd, { x: 0.92, y: floorY + 0.03, z: halfD, w: 0.92, h: DOOR_H, rotY: 180, open: -openR, planks: 5, strapRows: 2, studs: false, color: col });
}

/** Ashlar stone dressing around the double door: jamb stacks, heavy lintel + keystone, threshold slabs. */
function doorStone(mesh, rnd, { brokenL = 0, brokenR = 0, lintel = true, threshold = true } = {}) {
  const stoneC = () => mixc(vary(pick(P.stone, rnd()), rnd, 0.06), P.stoneWarm, 0.28 + rnd() * 0.14);
  for (const sx of [-1, 1]) {
    const stop = sx < 0 ? brokenL : brokenR;
    for (let i = 0; i < 5 - stop; i += 1) {
      addStone(mesh, rnd, {
        center: [sx * (1.17 + (i % 2 ? 0.015 : -0.015)), 0.33 + i * 0.48, halfD + 0.10],
        size: [0.44, 0.455, 0.38], color: stoneC(), bevel: 0.032, rotY: (rnd() - 0.5) * 2, darken: 0.04,
      });
    }
  }
  if (lintel) {
    addStone(mesh, rnd, { center: [0, 2.94, halfD + 0.11], size: [3.22, 0.46, 0.42], color: stoneC(), bevel: 0.035, rotY: 0, darken: 0.03 });
    addStone(mesh, rnd, { center: [0, 2.98, halfD + 0.20], size: [0.52, 0.5, 0.26], color: mixc(P.stoneWarm, P.stone[2], 0.45), bevel: 0.035, darken: 0.02 });
    // iron strap plates bolted under the lintel ends
    for (const sx of [-1, 1]) addBox(mesh, { center: [sx * 1.22, 2.68, halfD + 0.13], size: [0.34, 0.12, 0.06], bevel: 0.012, color: P.iron, edgeColor: P.ironLight });
  }
  if (threshold) {
    addStone(mesh, rnd, { center: [0, 0.13, halfD + 0.42], size: [2.7, 0.26, 0.82], color: mixc(P.step, P.stoneWarm, 0.3), bevel: 0.03, darken: 0.05 });
    addStone(mesh, rnd, { center: [0, 0.065, halfD + 0.90], size: [3.05, 0.13, 0.42], color: mixc(P.stone[1], P.stoneWarm, 0.22), bevel: 0.03, darken: 0.04 });
  }
}

/** Corner quoin buttress stacks at the 4 corners (alternating long/short blocks). */
function buildQuoins(mesh, rnd, opts = {}) {
  const def = { y0: 0.36, courses: 4, h: 0.34, long: 0.64, short: 0.34, depth: 0.27 };
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const o = opts.corner ? (opts.corner[`${sx},${sz}`] ?? opts) : opts;
    if (o.courses <= 0) continue;
    addQuoins(mesh, rnd, L, { ...def, ...o, sx, sz });
  }
}

/** Loft door: small barred gable window in a stone frame + hoist beam, pulley, rope and iron hook. */
function buildGableLoft(mesh, rnd, { rope = true, sack = true, damaged = false } = {}) {
  const gy = wallTop + 1.28;
  // stone frame + small barred window (loft hatch)
  if (!LOD1.on) {
    addStone(mesh, rnd, { center: [0, gy - 0.52, halfD + 0.64], size: [1.02, 0.16, 0.22], color: mixc(P.stone[1], P.stoneWarm, 0.3), bevel: 0.025 });
    addStone(mesh, rnd, { center: [0, gy + 0.52, halfD + 0.64], size: [1.06, 0.18, 0.22], color: mixc(P.stoneWarm, P.stone[2], 0.4), bevel: 0.025 });
  }
  addGlassPane(mesh, { x: 0, y: gy, z: halfD + 0.66, w: 0.68, h: 0.84, rotY: 0, cols: 1, rows: 1, frame: false, glow: false });
  if (!LOD1.on) {
    for (const off of [-0.2, 0, 0.2]) addBox(mesh, { center: [off, gy, halfD + 0.72], size: [0.045, 0.9, 0.045], bevel: 0, color: P.iron, edgeColor: P.ironLight });
    addBox(mesh, { center: [0, gy + 0.16, halfD + 0.72], size: [0.74, 0.045, 0.045], bevel: 0, color: P.iron });
    addBox(mesh, { center: [0, gy - 0.18, halfD + 0.72], size: [0.74, 0.045, 0.045], bevel: 0, color: P.iron });
  }
  // hoist beam projecting from the gable under the apex + knee brace + iron pulley collar
  const hy = wallTop + 2.55, hz = halfD + 1.62;
  addBeam(mesh, { from: [0, hy, halfD + 0.10], to: [0, hy + 0.14, hz], width: 0.19, height: 0.21, bevel: LOD1.on ? 0 : 0.024, color: vary(P.timberDark, rnd, 0.05) });
  addBeam(mesh, { from: [0, hy - 0.86, halfD + 0.22], to: [0, hy - 0.06, halfD + 1.06], width: 0.1, height: 0.12, bevel: LOD1.on ? 0 : 0.018, color: P.timberDark, up: [1, 0, 0] });
  addBox(mesh, { center: [0, hy + 0.08, hz - 0.16], size: [0.22, 0.28, 0.16], bevel: LOD1.on ? 0 : 0.02, color: P.iron, edgeColor: P.ironLight });
  if (rope) {
    const rTop = hy - 0.06, rBot = damaged ? hy - 0.55 : hy - 1.58;
    addBox(mesh, { center: [0, (rTop + rBot) / 2, hz - 0.16], size: [0.05, rTop - rBot, 0.05], bevel: 0, color: mixc(P.straw, P.timberGrey, 0.35) });
    if (!LOD1.on) {
      // iron hook at the rope end (J curve from short bars + tip)
      const hyk = rBot - 0.10;
      addBox(mesh, { center: [0.03, hyk + 0.04, hz - 0.16], size: [0.08, 0.16, 0.07], bevel: 0, color: P.iron, edgeColor: P.ironLight });
      addBox(mesh, { center: [0.11, hyk - 0.03, hz - 0.16], size: [0.17, 0.065, 0.06], bevel: 0, color: P.iron });
      addBox(mesh, { center: [0.19, hyk + 0.03, hz - 0.16], size: [0.06, 0.14, 0.055], bevel: 0, color: P.iron });
    }
    if (sack && !LOD1.on) {
      // cargo sack hung on the hook: body + tied neck (darker grain sack so it reads against the stonework)
      const sy = rBot - 0.96;
      const sc = vary(mixc(P.sackDark, P.clay, 0.28), rnd, 0.05);
      addBlob(mesh, { center: [0.06, sy, hz - 0.16], radii: [0.27, 0.35, 0.24], seg: 7, rings: 4, color: sc, colorFn: (p, n) => scalec(sc, 0.78 + 0.3 * clamp01((p[1] - sy) / 0.6 + 0.5) + 0.06 * n[1]) });
      addBox(mesh, { center: [0.07, sy + 0.36, hz - 0.16], size: [0.16, 0.13, 0.13], bevel: 0.02, color: P.straw });
    }
  }
}

const MOSS = [[-2.3, 2.6, 0.34], [-2.6, -1.9, 0.26], [1.9, 1.3, 0.32], [2.5, -2.8, 0.26]];

// COLLIDERS (intact / damaged / destroyed tables; door bay x -0.9..0.9 at z = halfD stays open)
const COL_FRONT_L = { center: [-2.08, 1.85, halfD], size: [2.34, 3.7, 0.5] };
const COL_FRONT_R = { center: [2.08, 1.85, halfD], size: [2.34, 3.7, 0.5] };
const COL_BACK = { center: [0, 1.85, -halfD], size: [2 * halfW + 0.5, 3.7, 0.5] };
const COL_LEFT = { center: [-halfW, 1.85, 0], size: [0.5, 3.7, 2 * halfD + 0.4] };
const COL_RIGHT = { center: [halfW, 1.85, 0], size: [0.5, 3.7, 2 * halfD + 0.4] };
const COL_STACK = { center: [-2.0, 0.52, 4.78], size: [1.45, 1.04, 0.95] };
const COL_NOTICE = { center: [3.42, 0.85, 2.55], size: [0.34, 1.7, 1.5] };

// ---------------------------------------------------------------------------------------------
// STATE: INTACT
// ---------------------------------------------------------------------------------------------
function buildIntact() {
  const mesh = new ColourMesh();
  const rnd = rng(4101);
  const tint = kitColor(L);
  const K = (name, place, extra = {}) => addKitLod(mesh, name, place, extra, tint);

  layWalls(mesh, tint);
  mark(mesh, 'walls');
  if (LOD1.on) addLodRoof(mesh, L); else K(L.roofKit, { x: 0, y: wallTop, z: 0 });
  K(L.gableKit, { x: 0, y: wallTop, z: halfD });
  K(L.gableKit, { x: 0, y: wallTop, z: -halfD, rotY: 180 });
  mark(mesh, 'roof+gables');
  dressWindows(mesh, tint);
  K('DoorFrame_Round_WoodDark', WF(0));
  buildGreatDoor(mesh, rnd);
  mark(mesh, 'windows+door');

  buildPlinth(mesh, rnd, L, {
    courses: 2, stoneMin: 1.95, stoneMax: 2.75,
    skip: (side, along) => side === 'front' && Math.abs(along) < 1.02,
  });
  mark(mesh, 'plinth');
  doorStone(mesh, rnd);
  buildQuoins(mesh, rnd, { courses: 3, y0: 0.36 });
  mark(mesh, 'door stone+quoins');
  buildCornerPosts(mesh, rnd, L, { postW: 0.3 });
  mark(mesh, 'posts+beams');
  buildRoofTrim(mesh, rnd, L, { mossList: MOSS });
  mark(mesh, 'roof trim');
  buildGableLoft(mesh, rnd);
  mark(mesh, 'loft+hoist');

  // front dressing: lantern + hanging keys sign right of the door
  buildLantern(mesh, 1.66, floorY + 2.62, halfD + 0.07);
  addHangingSign(mesh, rnd, { x: 2.32, y: floorY + 2.5, z: halfD + 0.07, rotY: 0, side: 1, emblem: 'keys', w: 0.72, h: 0.6, colors: { face: P.parchment, emblem: P.gold } });
  mark(mesh, 'front dressing');

  // clutter: stacked + loose grain sacks left of the door (5), crate on the left wall, barrel right-front,
  // notice board on the right side wall
  addSack(mesh, rnd, -1.95, 4.62, { s: 0.95, rot: 8 });
  addSack(mesh, rnd, -2.38, 4.72, { s: 0.9, rot: -14 });
  addSack(mesh, rnd, -2.14, 4.95, { s: 0.88, rot: 24 });
  addSack(mesh, rnd, -2.15, 4.76, { s: 0.86, rot: 12, y: 0.44 });
  addSack(mesh, rnd, -2.74, 4.52, { s: 0.82, rot: -28 });
  K('Prop_Crate', { x: -3.68, y: 0, z: 1.95, rotY: 14 });
  addBarrel(mesh, rnd, 2.68, 4.78, { rot: 0.2 });
  addNoticeBoard(mesh, rnd, halfW + 0.38, 2.55, { rotY: 90, w: 1.15, h: 0.8, postH: 1.72 });
  mark(mesh, 'clutter');

  return { mesh, colliders: [COL_BACK, COL_LEFT, COL_RIGHT, COL_FRONT_L, COL_FRONT_R, COL_STACK], height: ridgeTop + 1.6 };
}

// ---------------------------------------------------------------------------------------------
// STATE: DAMAGED (roof hole back-left, right wall bay r1 breached, left door leaf hanging 55 deg)
// ---------------------------------------------------------------------------------------------
function buildDamaged() {
  const mesh = new ColourMesh();
  const rnd = rng(4202);
  const scorch = (col, mat, c) => {
    let out = scorchAt([-1.7, wallTop + 2.2, -2.2], 3.1, 0.85)(col, mat, c);
    out = scorchAt([3.0, 1.4, -1.0], 2.2, 0.8)(out, mat, c);
    return out;
  };
  const tint = kitColor(L, scorch);
  const K = (name, place, extra = {}) => addKitLod(mesh, name, place, extra, tint);
  const charC = (c, k = 0.72) => mixc(vary(c, rnd, 0.06), P.char, k);

  // walls: right wall bay r1 (z=-1) breached; a low ragged stub survives
  layWalls(mesh, tint, { r1: true });
  addKitClipped(mesh, 'Wall_UnevenBrick_Straight', WR(-1), tint, (x, z) => floorY + 0.95 + 0.35 * (hash3(z * 2.1, 2, x) - 0.5));
  mark(mesh, 'walls');

  // roof with a ragged hole over the back-left quarter (x ~ -1.7, z ~ -2.2)
  if (LOD1.on) addLodRoof(mesh, L);
  else addKit(mesh, L.roofKit, { x: 0, y: wallTop, z: 0 }, {
    colorFn: tint,
    filter: (c) => {
      const n = hash3(c[0] * 1.9, c[1] * 1.9, c[2] * 1.9);
      const rx = c[0] + 1.7, rz = c[2] + 2.2;
      return (rx * rx) / 3.15 + (rz * rz) / 4.0 > 0.62 + 0.5 * (n - 0.5);
    },
  });
  K(L.gableKit, { x: 0, y: wallTop, z: halfD });
  K(L.gableKit, { x: 0, y: wallTop, z: -halfD, rotY: 180 });
  mark(mesh, 'roof+gables');

  dressWindows(mesh, tint, { withPanes: false });
  addGlassPane(mesh, { x: -halfW - 0.075, y: floorY + 1.86, z: -1, w: 0.48, h: 0.95, rotY: -90, cols: 1, rows: 2, frame: true });
  addGlassPane(mesh, { x: halfW + 0.075, y: floorY + 1.86, z: 1, w: 0.48, h: 0.95, rotY: 90, cols: 1, rows: 2, frame: true });
  K('DoorFrame_Round_WoodDark', WF(0));
  buildGreatDoor(mesh, rnd, { openL: 55, openR: 0 });
  buildLantern(mesh, 1.66, floorY + 2.62, halfD + 0.07);
  addHangingSign(mesh, rnd, { x: 2.32, y: floorY + 2.5, z: halfD + 0.07, rotY: 0, side: 1, emblem: 'keys', w: 0.72, h: 0.6, colors: { face: P.parchment, emblem: P.gold } });
  mark(mesh, 'windows+door');

  buildPlinth(mesh, rnd, L, {
    courses: 2, stoneMin: 1.95, stoneMax: 2.75,
    skip: (side, along) => side === 'front' && Math.abs(along) < 1.02,
    gapMask: (side, along, course) => {
      if (side === 'right' && along > -1.95 && along < -0.05 && (course < 0 ? along > -1.2 : hash3(along * 2.7, course * 3.3, 1.7) > 0.3)) return 1;
      if (side === 'left' && along < -2.8 && hash3(along * 2.3, course * 3.1 + 1, 4.2) > 0.45) return 1;
      return 0;
    },
  });
  mark(mesh, 'plinth');
  doorStone(mesh, rnd, { brokenR: 1 });
  buildQuoins(mesh, rnd, {
    y0: 0.36,
    corner: { '-1,-1': { courses: 2, y0: 0.36 }, '1,1': { courses: 3, y0: 0.36 } },
    courses: 4,
  });
  mark(mesh, 'door stone+quoins');
  buildCornerPosts(mesh, rnd, L, { postW: 0.3, postTilt: { '-1,-1': [2.2, -1.8], '1,-1': [1.0, 1.4] } });
  mark(mesh, 'posts+beams');
  buildRoofTrim(mesh, rnd, L, {
    mossList: MOSS.filter(([x, z]) => !(x < 0.1 && z < -0.4)),
    skipRidge: (z) => z > -3.9 && z < -0.55,
    skipBarge: (sz, sx) => sz === -1 && sx === -1,
    burn: (sz, z) => (z < -0.35 && sz === -1 ? 0.85 : sz === -1 && z < 0.35 ? 0.5 : 0),
  });
  mark(mesh, 'roof trim');
  buildGableLoft(mesh, rnd, { rope: true, sack: false, damaged: true });
  addWallShield(mesh, rnd, { x: 0, y: wallTop + 2.55, z: halfD + 0.66, r: 0.34, col: P.clothDeep, boss: P.gold });
  mark(mesh, 'loft+hoist');

  // charred rafters poking into the roof hole + broken ridge + attic shade
  const rafC = () => charC(P.timberLight, 0.6);
  for (const z of [-3.4, -2.2, -1.0]) {
    addBeam(mesh, { from: [-0.06, ridgeTop - 0.12, z], to: [-1.35 - 0.45 * hash3(z, 2, 3), roofSurfaceY(L, 1.7) - 0.04, z], width: 0.09, height: 0.13, bevel: 0.018, color: rafC(), up: [0, 0, 1] });
  }
  for (const [z, x1] of [[-3.15, -0.8], [-1.2, -1.5]]) {
    addBeam(mesh, { from: [0.05, ridgeTop - 0.12, z], to: [x1, roofSurfaceY(L, Math.abs(x1)) - 0.04, z], width: 0.09, height: 0.13, bevel: 0.018, color: rafC(), up: [0, 1, 0] });
  }
  addSpike(mesh, { at: [0, ridgeTop - 0.1, -2.85], dir: [0.05, -0.1, -1], len: 0.9, r: 0.085, sides: 6, color: P.charMid });
  addAtticShade(mesh, { x0: -halfW + 0.1, x1: 0.4, z0: -halfD + 0.1, z1: -0.5, y: wallTop - 0.02, col: hex('#15100d'), ribs: 3 });
  // splintered studs at the breached right bay + leaning beam out of the breach
  for (const [z, h] of [[-1.72, 2.3], [-1.0, 2.7], [-0.28, 1.9]]) {
    addBox(mesh, { center: [halfW, floorY + h / 2, z], size: [0.16, h, 0.16], bevel: 0.022, color: charC(P.timber, 0.6), basis: eulerBasis([0, 0, z === -0.28 ? -5 : 2]) });
    addSpike(mesh, { at: [halfW + (z === -0.28 ? 0.1 : 0), floorY + h, z], dir: [0.15, 1, 0], len: 0.3, r: 0.07, sides: 5, color: P.charMid, phase: rnd() });
  }
  addBeam(mesh, { from: [halfW + 0.1, floorY + 1.55, -1.8], to: [halfW + 0.1, wallTop - 0.16, -0.15], width: 0.14, height: 0.18, bevel: 0.022, color: charC(P.timber, 0.55) });
  addBeam(mesh, { from: [2.35, floorY + 2.75, -0.55], to: [4.62, 0.28, -0.95], width: 0.16, height: 0.2, bevel: 0.026, color: charC(P.timberDark, 0.5) });
  // roof spill outside the left/back walls + breach rubble on the right
  addRubblePile(mesh, rnd, { cx: 3.55, cz: -1.0, rx: 0.92, rz: 1.35, count: 6, yMax: 0.62, big: 0.42, small: 0.14, darken: 0.42, tiles: 4 });
  addRubblePile(mesh, rnd, { cx: -2.45, cz: -2.35, rx: 0.75, rz: 1.15, count: 3, yMax: 0.35, big: 0.3, small: 0.12, darken: 0.4, tiles: 3 });
  // surviving clutter (grain sack stack of two, barrel, notice board)
  addSack(mesh, rnd, -1.98, 4.66, { s: 0.95, rot: 8 });
  addSack(mesh, rnd, -2.12, 4.74, { s: 0.86, rot: 14, y: 0.44 });
  addBarrel(mesh, rnd, 2.68, 4.78, { rot: 0.2 });
  addNoticeBoard(mesh, rnd, halfW + 0.38, 2.55, { rotY: 90, w: 1.15, h: 0.8, postH: 1.72 });
  mark(mesh, 'rubble+clutter');

  return {
    mesh,
    colliders: [
      COL_BACK, COL_LEFT, COL_FRONT_L, COL_FRONT_R,
      { center: [halfW, 1.85, 2.12], size: [0.5, 3.7, 4.26] },     // right wall front segment (z 0..4.25)
      { center: [halfW, 1.85, -2.98], size: [0.5, 3.7, 2.46] },    // right wall rear segment (z -4.2..-1.75)
      { center: [3.6, 0.42, -1.0], size: [1.5, 0.85, 2.4] },      // breach rubble spill
    ],
    height: ridgeTop + 0.35,
  };
}

// ---------------------------------------------------------------------------------------------
// STATE: DESTROYED (burnt ruin: front-left corner survives; roof collapsed toward the back-left
// hole / right breach; graded sooty rubble + ash; fallen ridge, rafters, quoin stacks, flat doors)
// ---------------------------------------------------------------------------------------------
function buildDestroyed() {
  const mesh = new ColourMesh();
  const rnd = rng(4303);
  const EPIC = [[-1.7, wallTop + 2.2, -2.2], [3.0, 1.4, -1.0]];
  const tint = kitColor(L, destroyedScorch(EPIC));
  const gradeC = destroyedGrade(EPIC);
  const K = (name, place, extra = {}) => addKitLod(mesh, name, place, extra, tint);
  const charC = (c, k = 0.7) => mixc(vary(c, rnd, 0.08), P.char, k);

  buildPlinth(mesh, rnd, L, {
    courses: 2, stoneMin: 1.35, stoneMax: 2.05, darken: 0.28,
    gapMask: (side, along, course) => {
      if (side === 'front' && Math.abs(along) < 1.12 && course >= 0) return 1;
      if (course < 0) return (side === 'back' && along > -0.6) || (side === 'right' && along > -1.8);
      const n = hash3(along * 2.3 + (side.length * 7), course * 3.1, 4.2);
      if (side === 'back') return along > -1.9 || n > 0.45;
      if (side === 'right') return along > -2.7 || n > 0.42;
      if (side === 'front') return along > 0.6 || n > 0.66;
      if (side === 'left') return along < -1.8 && n > 0.4;
      return n > 0.8;
    },
  });
  mark(mesh, 'plinth');

  // wall stubs clipped geometrically along the same noise height fields (front-left corner survives tallest)
  const stub = (name, place, hFn) => addKitClipped(mesh, name, place, tint, (x, z) => floorY + hFn(x, z));
  stub('Wall_UnevenBrick_Window_Thin_Round', WF(-2), (x, z) => 1.95 + 0.9 * smooth(-1.0, -2.9, x) + 0.3 * (hash3(x * 2.1, 1, z) - 0.5));
  stub('Wall_Plaster_Door_Round', WF(0), (x, z) => 1.25 - 0.95 * smooth(-0.5, 0.8, x) + 0.42 * (hash3(x * 2.3, 2, z) - 0.5) + 0.24 * (hash3(x * 5.1, 3.7, z * 4.3) - 0.5));
  stub('Wall_UnevenBrick_Straight', WF(2), (x, z) => 0.75 + 0.35 * hash3(x * 2.4, 3, z));
  stub('Wall_UnevenBrick_Straight', WL(3), (x, z) => 1.55 + 1.0 * smooth(1.0, 3.2, z) + 0.3 * (hash3(x * 2.6, 4, z) - 0.5));
  stub('Wall_UnevenBrick_Straight', WL(1), (x, z) => 1.25 - 0.55 * smooth(0.1, 1.2, z) + 0.3 * (hash3(x * 2.8, 5, z) - 0.5));
  stub('Wall_UnevenBrick_Window_Thin_Round', WL(-1), (x, z) => 0.85 - 0.45 * smooth(-0.2, -1.2, z) + 0.25 * (hash3(x * 3.0, 6, z) - 0.5));
  stub('Wall_UnevenBrick_Straight', WB(-2), (x, z) => 0.85 + 0.3 * hash3(x * 3.2, 7, z));
  stub('Wall_UnevenBrick_Straight', WB(2), (x, z) => 0.7 + 0.35 * hash3(x * 3.3, 8, z));
  stub('Wall_UnevenBrick_Window_Thin_Round', WR(1), (x, z) => 0.8 + 0.35 * hash3(x * 3.4, 9, z));
  stub('Wall_UnevenBrick_Straight', WR(3), (x, z) => 0.9 - 0.3 * smooth(2.4, 3.4, z) + 0.3 * (hash3(x * 3.5, 10, z) - 0.5));
  mark(mesh, 'wall stubs');

  // collapsed roof planes: primary leans from the surviving front-left wall stub down into the collapsed
  // back-left/centre; secondary rests on the main rubble mound. No vertical slabs/sails.
  {
    const r1 = addCollapsedRoof(mesh, rnd, {
      high: [-halfW + 0.1, 1.85, 1.2], dx: 0.82, dz: -0.57, len: 3.3, wid: 2.3, lowY: 0.24, grade: gradeC,
      rows: LOD1.on ? 2 : 3, cols: LOD1.on ? 1 : 3, rafters: LOD1.on ? 1 : 3,
    });
    const r2 = addCollapsedRoof(mesh, rnd, {
      high: [-0.75, 1.05, -1.15], dx: 0.62, dz: -0.78, len: 2.1, wid: 1.6, lowY: 0.17, grade: gradeC,
      rows: LOD1.on ? 1 : 2, cols: LOD1.on ? 1 : 2, rafters: LOD1.on ? 1 : 2,
    });
    const r3 = addCollapsedRoof(mesh, rnd, {
      high: [2.35, 0.92, -1.35], dx: 0.66, dz: 0.75, len: 1.5, wid: 1.15, lowY: 0.16, grade: gradeC,
      rows: LOD1.on ? 1 : 2, cols: LOD1.on ? 1 : 2, rafters: LOD1.on ? 1 : 2,
    });
    addRubblePile(mesh, rnd, { cx: -0.75, cz: -1.15, rx: 1.25, rz: 1.4, count: LOD1.on ? 5 : 9, yMax: 0.92, big: 0.42, small: 0.14, darken: 0.58, tiles: 4, grade: gradeC });
    addRubblePile(mesh, rnd, { cx: r1.low[0], cz: r1.low[2], rx: 1.0, rz: 0.95, count: LOD1.on ? 4 : 7, yMax: 0.48, big: 0.36, small: 0.12, darken: 0.52, tiles: 4, grade: gradeC });
    addRubblePile(mesh, rnd, { cx: r2.low[0], cz: r2.low[2], rx: 0.85, rz: 0.75, count: LOD1.on ? 3 : 5, yMax: 0.38, big: 0.34, small: 0.12, darken: 0.56, tiles: 3, grade: gradeC });
    addRubblePile(mesh, rnd, { cx: r3.low[0], cz: r3.low[2], rx: 0.8, rz: 0.75, count: LOD1.on ? 3 : 5, yMax: 0.4, big: 0.34, small: 0.12, darken: 0.54, tiles: 3, grade: gradeC });
  }
  mark(mesh, 'collapsed roof');

  // broken quoin stacks (front-left survives 4 courses; back-left 2; right corners 2/1 + fallen blocks)
  buildQuoins(mesh, rnd, {
    y0: 0.36,
    corner: { '-1,1': { courses: 4, y0: 0.36 }, '-1,-1': { courses: 2, y0: 0.36 }, '1,1': { courses: 2, y0: 0.36 }, '1,-1': { courses: 1, y0: 0.36 } },
    courses: 4,
  });
  for (const [x, y, z, s] of [[-2.35, 0.24, -4.25, 0.5], [3.85, 0.28, -3.6, 0.52], [3.9, 0.2, 0.35, 0.44], [0.55, 0.24, -4.35, 0.46], [-3.8, 0.22, 0.35, 0.48]]) {
    addStone(mesh, rnd, { center: [x, y, z], size: [s, s * 0.58, s * 0.72], color: gradeC(mixc(pick(P.stone, rnd()), P.stoneWarm, 0.3), [x, y, z]), darken: 0, rotY: rnd() * 180, tiltX: (rnd() - 0.5) * 36, tiltZ: (rnd() - 0.5) * 36 });
  }
  // threshold slab survives in part + flat fallen double doors
  addStone(mesh, rnd, { center: [0.1, 0.13, halfD + 0.42], size: [2.7, 0.26, 0.82], color: mixc(P.step, P.stoneWarm, 0.3), bevel: 0.03, darken: 0.45 });
  if (!LOD1.on) {
    addFallenPlankDoor(mesh, rnd, { x: -0.55, z: halfD + 0.66, w: 0.92, h: DOOR_H, yaw: 79, y: 0.17, planks: 5, strapRows: 2, color: mixc(mixc(P.timberDark, P.timber, 0.25), P.char, 0.42) });
    addFallenPlankDoor(mesh, rnd, { x: 0.62, z: halfD + 0.88, w: 0.92, h: DOOR_H, yaw: 101, y: 0.17, planks: 5, strapRows: 2, color: mixc(mixc(P.timberDark, P.timber, 0.25), P.char, 0.5) });
  }
  mark(mesh, 'quoins+doors');

  // charred uprights, fallen ridge beam + rafters, fallen hoist beam, iron bracket stub
  const upC = charC(P.timber, 0.72);
  for (const [x, z, h, lean] of [[-halfW, halfD, 2.35, [3, -2]], [-halfW, halfD * 0.25, 2.6, [-2, 4]], [halfW - 0.2, halfD - 0.3, 1.2, [-3, 2]]]) {
    addBox(mesh, { center: [x, floorY + h / 2, z], size: [0.27, h, 0.27], bevel: 0.028, color: upC, basis: eulerBasis([lean[0], 0, lean[1]]) });
    addSpike(mesh, { at: [x + lean[0] * 0.02, floorY + h, z], dir: [lean[0] * 0.02, 1, -lean[1] * 0.02], len: 0.35, r: 0.09, sides: 5, color: P.charMid, phase: rnd() });
  }
  addBeam(mesh, { from: [-2.35, 0.52, 2.9], to: [1.75, 1.95, -1.2], width: 0.2, height: 0.24, bevel: 0.03, color: charC(P.timberDark, 0.75) });
  for (const [a, b] of [[[-2.1, 1.25, 0.5], [-0.2, 2.55, -1.9]], [[1.8, 0.32, 2.2], [3.35, 1.6, 0.4]], [[-0.9, 0.36, -3.1], [0.8, 1.3, -1.5]], [[2.4, 0.3, -2.6], [3.5, 1.05, -1.4]]]) {
    addBeam(mesh, { from: a, to: b, width: 0.12, height: 0.15, bevel: 0.022, color: charC(P.timberLight, 0.66) });
  }
  // fallen hoist beam + snapped rope lying over the front rubble
  addBeam(mesh, { from: [0.9, 0.34, 2.4], to: [2.35, 0.62, 4.95], width: 0.17, height: 0.2, bevel: 0.024, color: charC(P.timberDark, 0.68), up: [0, 1, 0] });
  addBox(mesh, { center: [2.42, 0.66, 4.9], size: [0.2, 0.26, 0.14], bevel: 0.02, color: P.iron });
  addBox(mesh, { center: [2.1, 0.8, 4.6], size: [0.045, 0.045, 0.9], bevel: 0, color: mixc(P.straw, P.timberGrey, 0.35), basis: eulerBasis([12, 24, 0]) });
  addBox(mesh, { center: [2.42, 2.55, halfD + 0.08], size: [0.08, 0.2, 0.14], bevel: 0.012, color: P.iron });
  // charred joists + partial floor boards near the surviving front-left corner
  for (const z of [-2.2, -0.8, 0.8]) addBeam(mesh, { from: [-halfW + 0.1, floorY - 0.03, z], to: [halfW - 0.4, floorY - 0.03, z + (rnd() - 0.5) * 0.3], width: 0.11, height: 0.14, bevel: 0.018, color: charC(P.timberDark, 0.68) });
  for (let i = 0; i < 6; i += 1) addBox(mesh, { center: [-2.0 + (rnd() - 0.5) * 0.2, floorY + 0.075, 0.7 + i * 0.34], size: [1.2 + rnd() * 0.2, 0.045, 0.32], bevel: 0.012, color: mixc(vary(P.plankPale, rnd, 0.06), P.char, 0.55), basis: eulerBasis([0, (rnd() - 0.5) * 4, (rnd() - 0.5) * 2.5]) });
  mark(mesh, 'charred timbers');

  // rubble field: main mound back-left/centre + breach pile right + scatter (graded soot/grey, ash patch)
  addRubblePile(mesh, rnd, { cx: -0.65, cz: -1.85, rx: 2.0, rz: 2.05, count: 24, yMax: 1.15, big: 0.5, small: 0.17, darken: 0.58, tiles: 12, grade: gradeC, ash: true });
  addRubblePile(mesh, rnd, { cx: 3.3, cz: -1.0, rx: 0.95, rz: 1.35, count: 10, yMax: 0.55, big: 0.4, small: 0.13, darken: 0.55, tiles: 6, grade: gradeC });
  addRubblePile(mesh, rnd, { cx: -0.4, cz: -4.35, rx: 1.9, rz: 0.72, count: 8, yMax: 0.4, big: 0.34, small: 0.12, darken: 0.55, tiles: 5, grade: gradeC });
  addRubblePile(mesh, rnd, { cx: 0.35, cz: 4.7, rx: 1.95, rz: 0.72, count: 8, yMax: 0.36, big: 0.32, small: 0.12, darken: 0.5, tiles: 5, grade: gradeC });
  addRubblePile(mesh, rnd, { cx: -3.65, cz: -0.9, rx: 0.62, rz: 1.05, count: 6, yMax: 0.4, big: 0.32, small: 0.12, darken: 0.55, tiles: 4, grade: gradeC });
  // charred surviving clutter: two tipped sacks + broken barrel staves
  addSack(mesh, rnd, -2.62, 4.55, { s: 0.82, rot: -48, y: 0.06, col: mixc(P.sackDark, P.char, 0.4) });
  addSack(mesh, rnd, -2.15, 4.9, { s: 0.76, rot: 30, y: 0.04, col: mixc(P.sack, P.char, 0.45) });
  for (let i = 0; i < 3; i += 1) addBeam(mesh, { from: [2.15 + rnd() * 0.4, 0.06, 4.5 + rnd() * 0.4], to: [2.65 + rnd() * 0.4, 0.16 + rnd() * 0.08, 4.8 + rnd() * 0.4], width: 0.09, height: 0.05, bevel: 0.012, color: mixc(P.timber, P.char, 0.62) });
  mark(mesh, 'rubble');

  return {
    mesh,
    colliders: [
      { center: [-0.5, 0.65, -1.6], size: [4.0, 1.3, 4.6] },      // collapsed roof + main rubble mound
      { center: [-2.55, 0.8, 2.45], size: [1.5, 1.6, 3.0] },       // surviving front-left stubs + corner
      { center: [3.3, 0.45, -1.0], size: [1.5, 0.9, 2.5] },        // right breach rubble + fallen wall
      { center: [0.3, 0.5, -3.6], size: [4.6, 1.0, 1.2] },         // back rubble + low stubs
      { center: [0.2, 0.4, 4.7], size: [4.2, 0.8, 1.2] },          // front rubble + fallen doors
    ],
  };
}

// ---------------------------------------------------------------------------------------------
// STATE: UNDER CONSTRUCTION (plinth, floor frame, 4 posts + back 3 bays + left bay, stud framing,
// roof skeleton + tiled patch, front scaffold + ladder, stacks, trestle)
// ---------------------------------------------------------------------------------------------
function buildUnderConstruction() {
  const mesh = new ColourMesh();
  const rnd = rng(4404);
  const tint = kitColor(L, (col, mat, c) => scalec(col, (0.86 + 0.14 * smooth(0, 0.8, c[1])) * (1.04 + 0.06 * hash3(c[0], c[1], c[2]))));
  const K = (name, place, extra = {}) => addKitLod(mesh, name, place, extra, tint);

  buildPlinth(mesh, rnd, L, { courses: 2, stoneMin: 1.95, stoneMax: 2.75, skip: (side, along) => side === 'front' && Math.abs(along) < 1.02 });
  addStone(mesh, rnd, { center: [0, 0.13, halfD + 0.42], size: [2.7, 0.26, 0.82], color: mixc(P.step, P.stoneWarm, 0.3), bevel: 0.03 });
  mark(mesh, 'plinth');

  // floor frame: sill plates + joists across X + boards over the back third
  const joistC = () => vary(P.timberLight, rnd, 0.07);
  for (const [a, b] of [[[-halfW, floorY + 0.08, halfD], [halfW, floorY + 0.08, halfD]], [[-halfW, floorY + 0.08, -halfD], [halfW, floorY + 0.08, -halfD]], [[-halfW, floorY + 0.08, -halfD], [-halfW, floorY + 0.08, halfD]], [[halfW, floorY + 0.08, -halfD], [halfW, floorY + 0.08, halfD]]]) {
    addBeam(mesh, { from: a, to: b, width: 0.16, height: 0.18, bevel: LOD1.on ? 0 : 0.022, color: joistC() });
  }
  const nJ = 11;
  for (let i = 0; i < nJ; i += 1) {
    const z = -halfD + 0.4 + i * ((2 * halfD - 0.8) / (nJ - 1));
    addBeam(mesh, { from: [-halfW - 0.05, floorY + 0.02, z], to: [halfW + 0.05, floorY + 0.02, z], width: 0.11, height: 0.15, bevel: LOD1.on ? 0 : 0.018, color: joistC() });
  }
  const nB = LOD1.on ? 5 : 10;
  for (let i = 0; i < nB; i += 1) {
    const z = -halfD + 0.16 + i * 0.34;
    addBox(mesh, { center: [0.0, floorY + 0.105, z], size: [5.8, 0.045, 0.32], bevel: LOD1.on ? 0 : 0.014, color: vary(i % 2 ? P.plankPale : P.timberLight, rnd, 0.07), basis: eulerBasis([0, (rnd() - 0.5) * 0.8, 0]) });
  }
  addBox(mesh, { center: [-0.2, floorY + 0.12, 1.35], size: [3.6, 0.045, 0.32], bevel: LOD1.on ? 0 : 0.014, color: vary(P.plankPale, rnd, 0.06), basis: eulerBasis([0, 4, 0]) });
  mark(mesh, 'floor frame');

  // 4 corner posts + back 3 bays + left rear bay already laid
  buildCornerPosts(mesh, rnd, L, { postW: 0.3, braces: false, beamSides: [] });
  K('Wall_UnevenBrick_Straight', WB(-2));
  K('Wall_UnevenBrick_Window_Thin_Round', WB(0));
  K('Wall_UnevenBrick_Straight', WB(2));
  K('Wall_UnevenBrick_Straight', WL(-3));
  mark(mesh, 'walls started');

  // stud framing on the open sides + top plates + mid rails + diagonal braces
  const studC = () => vary(P.timberLight, rnd, 0.06);
  const plateY = wallTop - 0.08;
  for (const [a, b] of [[[-halfW, plateY, halfD], [halfW, plateY, halfD]], [[halfW, plateY, -halfD], [halfW, plateY, halfD]], [[-halfW, plateY, -halfD], [-halfW, plateY, halfD]], [[-halfW, plateY, -halfD], [halfW, plateY, -halfD]]]) {
    addBeam(mesh, { from: a, to: b, width: 0.16, height: 0.18, bevel: LOD1.on ? 0 : 0.022, color: studC() });
  }
  for (const y of [floorY + 1.55]) {
    addBeam(mesh, { from: [-halfW, y, halfD], to: [halfW, y, halfD], width: 0.12, height: 0.14, bevel: LOD1.on ? 0 : 0.018, color: studC() });
    addBeam(mesh, { from: [halfW, y, -halfD], to: [halfW, y, halfD], width: 0.12, height: 0.14, bevel: LOD1.on ? 0 : 0.018, color: studC() });
    addBeam(mesh, { from: [-halfW, y, -halfD], to: [-halfW, y, halfD], width: 0.12, height: 0.14, bevel: LOD1.on ? 0 : 0.018, color: studC() });
  }
  const stud = (x, z, h = L.storey) => addBox(mesh, { center: [x, floorY + h / 2, z], size: [0.14, h, 0.14], bevel: LOD1.on ? 0 : 0.018, color: studC() });
  for (const x of [-1.18, 1.18]) stud(x, halfD);
  for (const z of [-3, -2, -1, 0, 1, 2, 3, 4]) stud(halfW, z);
  for (const z of [-2, -1, 0, 1, 2, 3]) stud(-halfW, z);
  addBeam(mesh, { from: [-2.9, floorY + 0.12, halfD], to: [-1.15, wallTop - 0.14, halfD], width: 0.1, height: 0.12, bevel: LOD1.on ? 0 : 0.018, color: studC() });
  addBeam(mesh, { from: [2.9, floorY + 0.12, halfD], to: [1.15, wallTop - 0.14, halfD], width: 0.1, height: 0.12, bevel: LOD1.on ? 0 : 0.018, color: studC() });
  addBeam(mesh, { from: [halfW, floorY + 0.12, -3.9], to: [halfW, wallTop - 0.14, -2.1], width: 0.1, height: 0.12, bevel: LOD1.on ? 0 : 0.018, color: studC() });
  addBeam(mesh, { from: [-halfW, floorY + 0.12, -2.9], to: [-halfW, wallTop - 0.14, -1.1], width: 0.1, height: 0.12, bevel: LOD1.on ? 0 : 0.018, color: studC() });
  mark(mesh, 'framing');

  // roof skeleton: ridge pole, 10 rafter pairs, purlins + battens, back-left tiled patch, 2 trusses
  const ridgeY = ridgeTop - 0.2;
  addBeam(mesh, { from: [0, ridgeY, -roofOverZ + 0.08], to: [0, ridgeY, roofOverZ - 0.08], width: 0.17, height: 0.22, bevel: LOD1.on ? 0 : 0.024, color: vary(P.timber, rnd, 0.05) });
  const xEave = roofOverX - 0.14, yEave = wallTop - 0.2;
  const slopeY = (x) => ridgeY + (yEave - ridgeY) * (Math.abs(x) / xEave);
  const nR = 10;
  for (let i = 0; i < nR; i += 1) {
    const z = -roofOverZ + 0.36 + i * ((2 * roofOverZ - 0.72) / (nR - 1));
    for (const sx of [-1, 1]) addBeam(mesh, { from: [sx * 0.07, ridgeY - 0.07, z], to: [sx * xEave, yEave, z], width: 0.09, height: 0.13, bevel: LOD1.on ? 0 : 0.018, color: vary(P.timberLight, rnd, 0.06), up: [0, 0, 1] });
  }
  for (const frac of [0.36, 0.7]) for (const sx of [-1, 1]) {
    const x = sx * xEave * frac, y = slopeY(x) + 0.05;
    addBeam(mesh, { from: [x, y, -roofOverZ + 0.2], to: [x, y, roofOverZ - 0.2], width: 0.08, height: 0.09, bevel: LOD1.on ? 0 : 0.012, color: vary(P.timber, rnd, 0.05) });
  }
  if (!LOD1.on) for (const sx of [-1, 1]) for (let k = 1; k <= 3; k += 1) {
    const x = sx * xEave * (k * 0.25), y = slopeY(x) + 0.115;
    addBeam(mesh, { from: [x, y, -roofOverZ + 0.2], to: [x, y, roofOverZ - 0.2], width: 0.05, height: 0.05, bevel: 0.008, color: vary(P.plankPale, rnd, 0.06) });
  }
  // tiled patch: back-left quarter of the pack roof already laid
  if (!LOD1.on) K(L.roofKit, { x: 0, y: wallTop, z: 0 }, { filter: (c) => c[2] < -1.7 && c[0] < 0.2 });
  // gable trusses front + back
  for (const sz of [-1, 1]) {
    const z = sz * halfD;
    addBeam(mesh, { from: [-halfW - 0.1, wallTop - 0.04, z], to: [halfW + 0.1, wallTop - 0.04, z], width: 0.14, height: 0.16, bevel: LOD1.on ? 0 : 0.02, color: studC() });
    addBeam(mesh, { from: [-halfW - 0.12, wallTop + 0.04, z], to: [0, ridgeY - 0.05, z], width: 0.1, height: 0.14, bevel: LOD1.on ? 0 : 0.02, color: studC(), up: [0, 0, 1] });
    addBeam(mesh, { from: [halfW + 0.12, wallTop + 0.04, z], to: [0, ridgeY - 0.05, z], width: 0.1, height: 0.14, bevel: LOD1.on ? 0 : 0.02, color: studC(), up: [0, 0, 1] });
    addBox(mesh, { center: [0, wallTop + 1.85, z], size: [0.13, 3.7, 0.13], bevel: LOD1.on ? 0 : 0.018, color: studC() });
  }
  mark(mesh, 'roof skeleton');

  // scaffold front-right (2 lifts) + ladder + stacks
  addScaffold(mesh, rnd, { cx: 1.2, cz: halfD + 0.12, halfLen: 2.0, lifts: [1.55, 3.05], depth: 0.85 });
  addLadder(mesh, rnd, { x0: 3.55, z0: halfD + 1.55, x1: 3.3, z1: halfD + 0.95, y1: 3.05, rungs: 8 });
  addTimberStack(mesh, rnd, -3.9, 1.5, { rows: 4, cols: 2, len: 2.6 });
  addBlockStack(mesh, rnd, 3.95, -2.2, { rows: 4, cols: 3, rotY: 4, color: mixc(P.stone[1], P.stoneWarm, 0.35) });
  addBlockStack(mesh, rnd, 3.95, 1.2, { rows: 3, cols: 3, rotY: -6 });
  addRubblePile(mesh, rnd, { cx: 3.9, cz: -3.9, rx: 0.55, rz: 0.8, count: 6, yMax: 0.34, big: 0.3, small: 0.13, darken: 0.05, tiles: 0 });
  // mortar tub + trestle front-left
  addLathe(mesh, { x: -2.65, y: 0, z: halfD + 1.5, sides: 10, profile: [[0.32, 0], [0.36, 0.07], [0.36, 0.4], [0.32, 0.42]], colFn: (b, i) => (b < 0 ? P.timberDark : i % 2 ? P.timber : P.timberLight), capBottom: true, capTop: false });
  addLathe(mesh, { x: -2.65, y: 0.34, z: halfD + 1.5, sides: 10, profile: [[0.31, 0], [0.31, 0.03]], colFn: () => hex('#9a9488'), capTop: true, capBottom: false });
  addBox(mesh, { center: [-0.85, 0.72, halfD + 0.78], size: [1.6, 0.07, 0.32], bevel: LOD1.on ? 0 : 0.018, color: vary(P.plankPale, rnd, 0.06), basis: eulerBasis([0, -9, 0]) });
  for (const sx of [-0.55, 0.55]) addBeam(mesh, { from: [-0.85 + sx + 0.12, 0.02, halfD + 0.75], to: [-0.85 + sx - 0.08, 0.72, halfD + 0.78], width: 0.06, height: 0.08, bevel: LOD1.on ? 0 : 0.012, color: P.timber, up: [0, 0, 1] });
  mark(mesh, 'scaffold+stacks');

  return {
    mesh,
    colliders: [
      { center: [0, 1.85, -halfD], size: [2 * halfW + 0.5, 3.7, 0.5] },     // back wall (3 bays built)
      { center: [-halfW, 1.85, -3.0], size: [0.5, 3.7, 2.4] },             // left wall built bay (z=-3)
      { center: [-halfW, 1.85, 1.5], size: [0.5, 3.7, 5.0] },              // left framing
      { center: [halfW, 1.85, 0.0], size: [0.5, 3.7, 8.2] },               // right framing
      { center: [2.05, 1.85, halfD], size: [2.4, 3.7, 0.5] },              // front-right framing (door bay open)
      { center: [1.2, 1.6, halfD + 1.0], size: [4.3, 3.2, 1.0] },          // front scaffold run
    ],
  };
}

const STATES = [
  ['under_construction', buildUnderConstruction],
  ['intact', buildIntact],
  ['damaged', buildDamaged],
  ['destroyed', buildDestroyed],
];

const meta = {
  name: 'Fortified Storehouse',
  kind: 'building',
  region_tag: 'temperate_village',
  pivot: 'ground centre of the 6 x 8 m wall rectangle (wall centre planes x = +-3, z = +-4)',
  door_direction: '+Z',
  footprint: { width: 8.46, depth: 10.59, wall_w: 6.0, wall_d: 8.0, note: 'includes 6x8 roof overhang, finials and the front hoist beam/sack; wall centre planes 6.0 x 8.0, 3 x 4 bays of 2 m' },
  door_clearance: { x_min: -0.9, x_max: 0.9, z: 4.0, height: 2.3, note: 'double plank doors on the +Z front, centred x=0' },
  extra: { layout: { halfW, halfD, floorY, wallTop: +wallTop.toFixed(2), ridgeTop: +ridgeTop.toFixed(2), bays_x: BAYS_X, bays_z: BAYS_Z, roof_kit: L.roofKit, gable_kit: L.gableKit } },
};

await emitAsset({ id: ASSET_ID, meta, states: STATES, budget: L.budget, generator: 'aether pairs/a2-civic' });
