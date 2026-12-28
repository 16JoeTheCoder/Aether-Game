#!/usr/bin/env node
// build_tavern.mjs - The Gilded Mug: two-storey tavern (4 x 8 m walls, two 3.12 m storeys + 4x8 roof),
// jetty belt + front balcony, striped awning, hanging mug sign, trestle table + stools, side chimney.
//   Usage (from anywhere): node assets/tools/asset-pipeline/pairs/a2-civic/build_tavern.mjs [--stats] [--no-lod]
// QWEN: edit PALETTE/kitColor and the shape helpers in lib_civic_parts.mjs + the composition calls below.
// DO NOT EDIT: LAYOUT numbers, colliders arrays, emitAsset wiring.
import {
  LOD, ColourMesh, addBox, addBeam, addBlob, addSpike, hex, mixc, scalec, rng, hash3, eulerBasis, clampc,
} from './lib_civic.mjs';
import {
  P, LOD1, mark, clamp01, smooth, pick, vary, addLathe, kitColor, scorchAt, addKitLod, addLodRoof, addStone, buildPlinth, buildCornerPosts, buildRoofTrim,
  roofSurfaceY, buildChimneyTop, addGlassPane, buildFlowerBox, buildLantern, addBarrel, addBench, addWoodPile, addPot, addRubblePile, addAtticShade,
  addPlankDoor, addHangingSign, addAwning, addSack, addTable, addStool, addLadder, addScaffold, addTimberStack, addBlockStack,
  addNoticeBoard, addRoundKiln, addBanner, addWallShield, addHerbBundle, addQuoins, addDiamond, emitAsset, addKit, localPt,
  addCollapsedRoof, addKitClipped, addFallenPlankDoor, destroyedScorch, destroyedGrade,
} from './lib_civic_parts.mjs';

const ASSET_ID = 'tavern';
const L = {
  halfW: 2, halfD: 4, floorY: 0.35, storey: 3.12,
  get upperY() { return this.floorY + this.storey; },        // 3.47 (second storey floor)
  get wallTop() { return this.floorY + 2 * this.storey; },   // 6.59
  ridgeRise: 3.71,                                           // Roof_RoundTiles_4x8 rise
  get ridgeTop() { return this.wallTop + this.ridgeRise; },  // 10.30
  roofOverX: 2.76, roofOverZ: 4.85, gableRise: 2.94,         // Roof_Front_Brick4
  roofKit: 'Roof_RoundTiles_4x8', gableKit: 'Roof_Front_Brick4',
  plinthH: 0.175, budget: 18000,
};
const { halfW, halfD, floorY, wallTop, upperY, ridgeTop, roofOverX, roofOverZ } = L;
const up = () => L.upperY;
const WF = (x, y = floorY) => ({ x, y, z: halfD });
const WB = (x, y = floorY) => ({ x, y, z: -halfD, rotY: 180 });
const WR = (z, y = floorY) => ({ x: halfW, y, z, rotY: 90 });
const WL = (z, y = floorY) => ({ x: -halfW, y, z, rotY: -90 });
const DOOR_X = 1.0;
const CHIMNEY = { x: -1.1, y: 7.55, z: -2.3 };

function layWalls(mesh, tint, omit = {}) {
  const K = (name, place, extra = {}) => addKitLod(mesh, name, place, extra, tint);
  const w = (k) => !omit[k];
  // ground storey (y = floorY)
  if (w('f0')) K('Wall_Plaster_Window_Wide_Round', WF(-1));
  if (w('f1')) K('Wall_Plaster_Door_Round', WF(1));
  if (w('b0')) K('Wall_Plaster_Straight', WB(-1));
  if (w('b1')) K('Wall_UnevenBrick_Straight', WB(1));
  if (w('r0')) K('Wall_UnevenBrick_Straight', WR(-3));
  if (w('r1')) K('Wall_Plaster_Window_Thin_Round', WR(-1));
  if (w('r2')) K('Wall_Plaster_Straight', WR(1));
  if (w('r3')) K('Wall_UnevenBrick_Straight', WR(3));
  if (w('l0')) K('Wall_Plaster_Straight', WL(-3));
  if (w('l1')) K('Wall_Plaster_Window_Wide_Round', WL(-1));
  if (w('l2')) K('Wall_Plaster_WoodGrid', WL(1));
  if (w('l3')) K('Wall_Plaster_Straight', WL(3));
  // upper storey (y = upperY)
  if (w('uf0')) K('Wall_Plaster_Window_Wide_Round', WF(-1, up()));
  if (w('uf1')) K('Wall_Plaster_Straight', WF(1, up()));
  if (w('ub0')) K('Wall_Plaster_Window_Thin_Round', WB(-1, up()));
  if (w('ub1')) K('Wall_Plaster_Straight', WB(1, up()));
  if (w('ur0')) K('Wall_UnevenBrick_Straight', WR(-3, up()));
  if (w('ur1')) K('Wall_Plaster_Window_Thin_Round', WR(-1, up()));
  if (w('ur2')) K('Wall_Plaster_Straight', WR(1, up()));
  if (w('ur3')) K('Wall_Plaster_WoodGrid', WR(3, up()));
  if (w('ul0')) K('Wall_Plaster_WoodGrid', WL(-3, up()));
  if (w('ul1')) K('Wall_Plaster_Straight', WL(-1, up()));
  if (w('ul2')) K('Wall_Plaster_Window_Thin_Round', WL(1, up()));
  if (w('ul3')) K('Wall_Plaster_Straight', WL(3, up()));
}

function dressWindows(mesh, tint, { panes = true, shutters = true } = {}) {
  const K = (name, place, extra = {}) => addKitLod(mesh, name, place, extra, tint);
  K('Window_Wide_Round1', WF(-1));
  K('Window_Wide_Round1', WF(-1, up()));
  if (shutters) K('WindowShutters_Wide_Round_Open', WF(-1));
  if (!panes) return;
  addGlassPane(mesh, { x: halfW + 0.075, y: floorY + 1.86, z: -1, w: 0.52, h: 0.98, rotY: 90, cols: 1, rows: 2, frame: true });
  addGlassPane(mesh, { x: halfW + 0.075, y: up() + 1.86, z: -1, w: 0.52, h: 0.98, rotY: 90, cols: 1, rows: 2 });
  addGlassPane(mesh, { x: -halfW - 0.075, y: floorY + 1.86, z: -1, w: 0.92, h: 1.05, rotY: -90, cols: 2, rows: 2 });
  addGlassPane(mesh, { x: -halfW - 0.075, y: up() + 1.86, z: 1, w: 0.52, h: 0.98, rotY: -90, cols: 1, rows: 2 });
  addGlassPane(mesh, { x: -1, y: up() + 1.86, z: -halfD - 0.075, w: 0.52, h: 0.98, rotY: 180, cols: 1, rows: 2 });
}

/** Jetty belt at the storey line (beams + joist ends), front balcony, ground-floor awning. */
function buildStoreyTrim(mesh, rnd, { balcony = true, awning = true, belt = true } = {}) {
  const yb = up() - 0.02;
  if (belt) {
    addBeam(mesh, { from: [-halfW - 0.12, yb, halfD + 0.1], to: [halfW + 0.12, yb, halfD + 0.1], width: 0.18, height: 0.22, bevel: LOD1.on ? 0 : 0.025, color: vary(P.timberDark, rnd, 0.05) });
    addBeam(mesh, { from: [-halfW - 0.12, yb, -halfD - 0.1], to: [halfW + 0.12, yb, -halfD - 0.1], width: 0.18, height: 0.22, bevel: LOD1.on ? 0 : 0.025, color: vary(P.timberDark, rnd, 0.05) });
    addBeam(mesh, { from: [halfW + 0.1, yb, -halfD - 0.12], to: [halfW + 0.1, yb, halfD + 0.12], width: 0.18, height: 0.22, bevel: LOD1.on ? 0 : 0.025, color: vary(P.timberDark, rnd, 0.05) });
    addBeam(mesh, { from: [-halfW - 0.1, yb, -halfD - 0.12], to: [-halfW - 0.1, yb, halfD + 0.12], width: 0.18, height: 0.22, bevel: LOD1.on ? 0 : 0.025, color: vary(P.timberDark, rnd, 0.05) });
    // joist ends poking out on the front + sides under the jetty
    const nJ = LOD1.on ? 3 : 4;
    for (let i = 0; i < nJ; i += 1) {
      const x = -halfW + 0.25 + i * ((2 * halfW - 0.5) / (nJ - 1));
      addBox(mesh, { center: [x, yb - 0.02, halfD + 0.26], size: [0.13, 0.16, 0.36], bevel: LOD1.on ? 0 : 0.02, color: vary(P.timber, rnd, 0.06) });
    }
    for (const sx of [-1, 1]) for (let i = 0; i < 3; i += 1) {
      const z = -halfD + 0.4 + i * ((2 * halfD - 0.8) / 2);
      addBox(mesh, { center: [sx * (halfW + 0.22), yb - 0.02, z], size: [0.32, 0.16, 0.13], bevel: LOD1.on ? 0 : 0.02, color: vary(P.timber, rnd, 0.06) });
    }
  }
  if (balcony) {
    const bx0 = -0.25, bx1 = 2.25, bz0 = halfD + 0.12, bz1 = halfD + 0.88, by = up() + 0.06;
    // floor boards
    const nP = LOD1.on ? 3 : 5;
    for (let i = 0; i < nP; i += 1) {
      const z = bz0 + (i + 0.5) * ((bz1 - bz0) / nP);
      addBox(mesh, { center: [(bx0 + bx1) / 2, by, z], size: [bx1 - bx0, 0.06, (bz1 - bz0) / nP - 0.02], bevel: LOD1.on ? 0 : 0.014, color: vary(i % 2 ? P.plankPale : P.timberLight, rnd, 0.06) });
    }
    // support brackets + corner posts carrying the roof edge (shortened to stop under the eave, no poke-through)
    const postTop = wallTop - 0.30;
    for (const bx of [bx0 + 0.1, bx1 - 0.1]) {
      addBeam(mesh, { from: [bx, by - 0.55, halfD + 0.1], to: [bx, by - 0.05, bz1 - 0.05], width: 0.1, height: 0.12, bevel: LOD1.on ? 0 : 0.02, color: P.timberDark, up: [0, 0, 1] });
      addBox(mesh, { center: [bx, (by + postTop) / 2, bz1 - 0.06], size: [0.12, postTop - by, 0.12], bevel: LOD1.on ? 0 : 0.018, color: vary(P.timberDark, rnd, 0.05) });
      // timber corbel cap tying the post to the eave
      addBox(mesh, { center: [bx, postTop + 0.03, bz1 - 0.06], size: [0.2, 0.09, 0.2], bevel: LOD1.on ? 0 : 0.018, color: P.timberDark });
    }
    // railing herb/flower trough hung on the front rail (cheap tri count)
    if (!LOD1.on) {
      const cx = (bx0 + bx1) / 2;
      addBox(mesh, { center: [cx, by + 0.70, bz1 + 0.03], size: [1.1, 0.19, 0.17], bevel: 0.02, color: vary(P.timber, rnd, 0.05) });
      addBox(mesh, { center: [cx, by + 0.80, bz1 + 0.03], size: [1.0, 0.04, 0.12], bevel: 0, color: hex('#3a2c1e') });
      for (let i = 0; i < 3; i += 1) {
        const fx = cx + (i - 1) * 0.34;
        const c = vary(i % 2 ? P.leafLight : P.herb, rnd, 0.1);
        addBlob(mesh, { center: [fx, by + 0.90, bz1 + 0.05], radii: [0.15, 0.11, 0.1], seg: 6, rings: 2, color: c, colorFn: (p, n) => scalec(c, 0.8 + 0.3 * clamp01(n[1] * 0.5 + 0.5)) });
        if (i % 2 === 0) addDiamond(mesh, [fx + 0.05, by + 1.0, bz1 + 0.08], 0.04, i ? P.flowerA : P.flowerB);
      }
    }
    // rail: top rail + bottom rail + balusters
    for (const ry of [by + 0.88, by + 0.18]) {
      addBeam(mesh, { from: [bx0, ry, bz1 - 0.06], to: [bx1, ry, bz1 - 0.06], width: 0.08, height: 0.09, bevel: LOD1.on ? 0 : 0.016, color: vary(P.timberDark, rnd, 0.05) });
      for (const bx of [bx0, bx1]) addBeam(mesh, { from: [bx, ry, bz0 + 0.02], to: [bx, ry, bz1 - 0.06], width: 0.08, height: 0.09, bevel: LOD1.on ? 0 : 0.016, color: vary(P.timberDark, rnd, 0.05) });
    }
    if (!LOD1.on) {
      const nB = 5;
      for (let i = 0; i < nB; i += 1) { const bx = bx0 + 0.12 + i * ((bx1 - bx0 - 0.24) / (nB - 1)); addBox(mesh, { center: [bx, by + 0.53, bz1 - 0.06], size: [0.055, 0.72, 0.055], bevel: 0.01, color: vary(P.timber, rnd, 0.06) }); }
      for (const bx of [bx0, bx1]) for (let i = 0; i < 2; i += 1) { const bz = bz1 - 0.28 - i * 0.36; addBox(mesh, { center: [bx, by + 0.53, bz], size: [0.055, 0.72, 0.055], bevel: 0.01, color: vary(P.timber, rnd, 0.06) }); }
    }
  }
  if (awning) addAwning(mesh, rnd, { x: 0.0, y: up() - 0.24, z: halfD + 0.10, w: 3.85, drop: 1.0, out: 1.3, stripes: 6, colA: mixc(P.clothDeep, P.cloth, 0.25), colB: mixc(P.clothCream, P.plasterDirty, 0.32), poles: true });
}

const COL_WALLS = [
  { center: [0, 3.35, -halfD], size: [2 * halfW + 0.5, 6.8, 0.5] },      // back wall (both storeys)
  { center: [-halfW, 3.35, 0], size: [0.5, 6.8, 2 * halfD + 0.4] },      // left wall
  { center: [halfW, 3.35, 0], size: [0.5, 6.8, 2 * halfD + 0.4] },       // right wall
  { center: [-1.05, 3.35, halfD], size: [2.1, 6.8, 0.5] },               // front wall left of the door
  { center: [1.85, 3.35, halfD], size: [0.5, 6.8, 0.5] },                // door jamb right
];
const MOSS = [[-1.9, 2.6, 0.32], [1.7, 0.6, 0.30], [1.8, -2.9, 0.26], [-1.6, -3.2, 0.24]];

function buildIntact() {
  const mesh = new ColourMesh();
  const rnd = rng(2101);
  const tint = kitColor(L);
  const K = (name, place, extra = {}) => addKitLod(mesh, name, place, extra, tint);

  layWalls(mesh, tint);
  mark(mesh, 'walls');
  if (LOD1.on) addLodRoof(mesh, L); else K(L.roofKit, { x: 0, y: wallTop, z: 0 });
  K(L.gableKit, { x: 0, y: wallTop, z: halfD });
  K(L.gableKit, { x: 0, y: wallTop, z: -halfD, rotY: 180 });
  mark(mesh, 'roof+gables');
  dressWindows(mesh, tint, { shutters: false });
  K('DoorFrame_Round_WoodDark', WF(DOOR_X));
  if (LOD1.on) addBox(mesh, { center: [DOOR_X - 0.55 + 0.54, floorY + 1.1, halfD + 0.1], size: [1.08, 2.12, 0.08], bevel: 0, color: P.timberDark });
  else addPlankDoor(mesh, rnd, { x: DOOR_X - 0.55, y: floorY + 0.03, z: halfD, w: 1.04, h: 2.16, rotY: 0, planks: 4, strapRows: 2, color: P.timber });
  mark(mesh, 'windows+door');

  K('Prop_Chimney', { x: CHIMNEY.x, y: CHIMNEY.y, z: CHIMNEY.z });
  buildChimneyTop(mesh, rnd, CHIMNEY.x, CHIMNEY.y + 3.18, CHIMNEY.z, { pots: 2 });
  mark(mesh, 'chimney');

  buildPlinth(mesh, rnd, L, { courses: 2, stoneMin: 1.25, stoneMax: 1.8, skip: (side, along) => side === 'front' && along > 0.28 && along < 1.72 });
  mark(mesh, 'plinth');
  buildCornerPosts(mesh, rnd, L, { y0: floorY, top: wallTop, postW: 0.28, midPosts: [[-1, halfD, 0.24, 0.18], [-1, -halfD, 0.24, 0.18], [1, -halfD, 0.24, 0.18]] });
  mark(mesh, 'posts+beams');
  buildRoofTrim(mesh, rnd, L, { mossList: MOSS });
  buildStoreyTrim(mesh, rnd);
  mark(mesh, 'trim+balcony+awning+sign');

  // hanging sign on the right wall near the front corner + big gable shield + flower boxes + lantern
  addHangingSign(mesh, rnd, { x: halfW + 0.06, y: up() - 0.45, z: 1.9, rotY: 90, side: 1, emblem: 'mug', w: 0.8, h: 0.66 });
  addWallShield(mesh, rnd, { x: 0, y: wallTop + 0.95, z: halfD + 0.66, r: 0.42, col: P.clothDeep, boss: P.gold });
  buildLantern(mesh, 0.24, floorY + 2.35, halfD + 0.08);
  // steps
  addBox(mesh, { center: [DOOR_X, 0.27, halfD + 0.05], size: [1.46, 0.17, 0.34], bevel: 0.03, color: vary(P.stone[2], rnd, 0.05) });
  addBox(mesh, { center: [DOOR_X, 0.175, halfD + 0.33], size: [1.66, 0.17, 0.30], bevel: 0.03, color: vary(P.step, rnd, 0.05) });
  mark(mesh, 'dressing');

  // beer garden: two trestle tables with stools on the right, barrels + crates + woodpile, bench left
  addTable(mesh, rnd, 3.55, 1.3, { w: 1.6, d: 0.72, rotY: 90, mugs: 3 });
  addStool(mesh, rnd, 3.05, 0.75, 12); addStool(mesh, rnd, 4.05, 1.85, -18);

  addBarrel(mesh, rnd, 2.55, 3.72, { rot: 0.2 });
  addBarrel(mesh, rnd, -2.62, 3.85, { rot: 0.7 });
  mark(mesh, 'clutter');

  return { mesh, colliders: [...COL_WALLS, { center: [0, 1.1, halfD + 0.62], size: [4.1, 2.2, 1.1] }].slice(0, 5), height: ridgeTop + 0.8 };
}

function buildDamaged() {
  const mesh = new ColourMesh();
  const rnd = rng(2202);
  const scorch = (col, mat, c) => {
    let out = scorchAt([1.6, wallTop + 1.7, -2.2], 3.0, 0.85)(col, mat, c);
    out = scorchAt([0.6, 1.3, -4.0], 2.4, 0.8)(out, mat, c);
    out = scorchAt([2.2, 5.2, 1.2], 1.8, 0.55)(out, mat, c);
    return out;
  };
  const tint = kitColor(L, scorch);
  const K = (name, place, extra = {}) => addKitLod(mesh, name, place, extra, tint);
  const charC = (c, k = 0.7) => mixc(vary(c, rnd, 0.06), P.char, k);

  // breaches: back-right ground bay (b1) + upper back-right (ub1) + right upper bay ur2 (z=1)
  layWalls(mesh, tint, { b1: true, ub1: true, ur2: true });
  addKit(mesh, 'Wall_UnevenBrick_Straight', WB(1), { colorFn: tint, filter: (c) => c[1] < floorY + 1.15 + 0.85 * hash3(c[0] * 2.1, 2, c[2]) && c[0] < 0.45 });
  mark(mesh, 'walls');

  // roof hole upper-right rear slope + rear-right corner
  if (LOD1.on) addLodRoof(mesh, L);
  else addKit(mesh, L.roofKit, { x: 0, y: wallTop, z: 0 }, {
    colorFn: tint,
    filter: (c) => {
      const n = hash3(c[0] * 2.1, c[1] * 2.1, c[2] * 2.1);
      const rx = c[0] - 1.0, rz = c[2] + 2.55;
      return (rx * rx) / 1.75 + (rz * rz) / 3.4 > 0.6 + 0.5 * (n - 0.5);
    },
  });
  K(L.gableKit, { x: 0, y: wallTop, z: halfD });
  K(L.gableKit, { x: 0, y: wallTop, z: -halfD, rotY: 180 });
  mark(mesh, 'roof+gables');

  dressWindows(mesh, tint, { shutters: false, panes: false });
  addGlassPane(mesh, { x: halfW + 0.075, y: floorY + 1.86, z: -1, w: 0.52, h: 0.98, rotY: 90, cols: 1, rows: 2, frame: true });
  addGlassPane(mesh, { x: -halfW - 0.075, y: floorY + 1.86, z: -1, w: 0.92, h: 1.05, rotY: -90, cols: 2, rows: 2, frame: true });
  addGlassPane(mesh, { x: -halfW - 0.075, y: up() + 1.86, z: 1, w: 0.52, h: 0.98, rotY: -90, cols: 1, rows: 2, frame: true });
  K('DoorFrame_Round_WoodDark', WF(DOOR_X));
  if (LOD1.on) addBox(mesh, { center: [DOOR_X - 0.02, floorY + 1.1, halfD + 0.1], size: [1.08, 2.12, 0.08], bevel: 0, color: P.timberDark });
  else addPlankDoor(mesh, rnd, { x: DOOR_X - 0.55, y: floorY + 0.03, z: halfD, w: 1.04, h: 2.16, rotY: 0, open: 56, planks: 4, strapRows: 2, color: P.timber });
  buildLantern(mesh, 0.24, floorY + 2.35, halfD + 0.08);
  mark(mesh, 'windows+door');

  K('Prop_Chimney', { x: CHIMNEY.x, y: CHIMNEY.y, z: CHIMNEY.z });
  buildChimneyTop(mesh, rnd, CHIMNEY.x, CHIMNEY.y + 3.18, CHIMNEY.z, { pots: 2 });
  mark(mesh, 'chimney');

  buildPlinth(mesh, rnd, L, {
    courses: 2, stoneMin: 1.25, stoneMax: 1.8,
    skip: (side, along) => side === 'front' && along > 0.28 && along < 1.72,
    gapMask: (side, along, course) => (side === 'back' && along > 0.05 && along < 1.2 && (course < 0 ? along > 0.4 : hash3(along * 3.1, course * 2.7, 0.7) > 0.35)) ? 1 : 0,
  });
  mark(mesh, 'plinth');
  buildCornerPosts(mesh, rnd, L, { y0: floorY, top: wallTop, postW: 0.28, midPosts: [[-1, halfD, 0.24, 0.18], [-1, -halfD, 0.24, 0.18], [1, -halfD, 0.24, 0.18]], postTilt: { '1,-1': [1.2, 1.5] } });
  mark(mesh, 'posts+beams');
  buildRoofTrim(mesh, rnd, L, {
    mossList: MOSS.filter(([x, z]) => !(x > 0.2 && z < -0.6)),
    skipRidge: (z) => z > -3.7 && z < -1.1, skipBarge: (sz, sx) => sz === -1 && sx === 1,
    burn: (sz, z) => (sz === -1 ? (z < -0.6 ? 0.85 : 0) : 0),
  });
  // balcony + awning survive; the hanging sign is gone (torn bracket stub)
  buildStoreyTrim(mesh, rnd, { balcony: true, awning: true, belt: true });
  addBeam(mesh, { from: [halfW + 0.06, up() - 0.45, 2.6], to: [halfW + 0.06, up() - 0.45, 2.95], width: 0.055, height: 0.07, bevel: 0.012, color: P.iron });
  mark(mesh, 'trim+balcony+awning');

  // charred rafters + attic shade + splintered studs + breach rubble / fallen tiles
  const rafC = () => charC(P.timberLight, 0.6);
  for (const z of [-3.6, -2.8, -2.0, -1.2, -0.5]) addBeam(mesh, { from: [0.05, ridgeTop - 0.12, z], to: [1.0 + 0.4 * hash3(z, 5, 1), roofSurfaceY(L, 1.25) - 0.05, z], width: 0.09, height: 0.13, bevel: 0.018, color: rafC(), up: [0, 0, 1] });
  addAtticShade(mesh, { x0: 0.1, x1: halfW - 0.1, z0: -halfD + 0.1, z1: -0.4, y: wallTop - 0.02, col: hex('#251d17'), ribs: 2 });
  // splintered studs in the back breach + torn upper right bay
  for (const [x, z, h, y0] of [[0.3, -halfD, 2.0, floorY], [0.9, -halfD, 1.2, floorY], [1.7, -halfD, 2.7, floorY], [halfW, 1.0, 3.3, up()], [halfW, 1.95, 2.0, up()]]) {
    addBox(mesh, { center: [x, y0 + h / 2, z], size: [0.15, h, 0.15], bevel: 0.02, color: charC(P.timber, 0.6) });
    addSpike(mesh, { at: [x, y0 + h, z], dir: [0.1, 1, 0.1], len: 0.3, r: 0.07, sides: 5, color: P.charMid, phase: rnd() });
  }
  addBeam(mesh, { from: [0.5, up() + 0.6, -halfD - 0.1], to: [1.9, up() + 2.7, -halfD - 0.1], width: 0.13, height: 0.16, bevel: 0.02, color: charC(P.timber, 0.55) });
  addRubblePile(mesh, rnd, { cx: 0.75, cz: -4.55, rx: 1.25, rz: 0.85, count: 11, yMax: 0.62, big: 0.42, small: 0.14, darken: 0.32, tiles: 8 });
  addRubblePile(mesh, rnd, { cx: 2.55, cz: 1.05, rx: 0.6, rz: 1.1, count: 6, yMax: 0.4, big: 0.32, small: 0.12, darken: 0.3, tiles: 4 });
  addBeam(mesh, { from: [0.9, up() + 0.35, -3.6], to: [1.7, 0.25, -4.9], width: 0.14, height: 0.17, bevel: 0.024, color: charC(P.timberDark, 0.5) });
  // surviving clutter
  addBarrel(mesh, rnd, 2.55, 3.72, { rot: 0.2 });
  addStool(mesh, rnd, 3.05, 0.75, 12);
  mark(mesh, 'rubble+clutter');

  return {
    mesh,
    colliders: [
      COL_WALLS[0], COL_WALLS[1], COL_WALLS[2], COL_WALLS[3], COL_WALLS[4],
      { center: [0.8, 0.45, -4.5], size: [2.6, 0.9, 1.6] },     // back breach rubble spill
    ],
    height: ridgeTop + 0.8,
  };
}

function buildDestroyed() {
  const mesh = new ColourMesh();
  const rnd = rng(2303);
  const EPIC = [[1.6, wallTop + 1.7, -2.2], [0.6, 1.3, -4.0], [2.2, 5.2, 1.2]];
  const tint = kitColor(L, destroyedScorch(EPIC));
  const gradeC = destroyedGrade(EPIC);
  const K = (name, place, extra = {}) => addKitLod(mesh, name, place, extra, tint);
  const charC = (c, k = 0.7) => mixc(vary(c, rnd, 0.08), P.char, k);

  buildPlinth(mesh, rnd, L, {
    courses: 2, darken: 0.28, stoneMin: 0.6, stoneMax: 0.95,
    gapMask: (side, along, course) => {
      if (side === 'front' && along > 0.28 && along < 1.72 && course >= 0) return 1;
      if (course < 0) return side === 'back' && along > 0.4;
      const n = hash3(along * 2.3 + (side.length * 7), course * 3.1, 4.2);
      if (side === 'back') return along > -1.4 && n > 0.35;
      if (side === 'right') return along > 0.6 || n > 0.6;
      if (side === 'left') return n > 0.84 && along < -1.2;
      return n > 0.88;
    },
  });
  mark(mesh, 'plinth');

  // wall stubs clipped geometrically along the same noise height field (ragged broken tops, no sails)
  const stub = (name, place, hFn) => addKitClipped(mesh, name, place, tint, (x, z) => place.y + hFn(x, z));
  stub('Wall_Plaster_Window_Wide_Round', WF(-1), (x) => 1.7 + 1.0 * smooth(-2.2, -0.1, x) + 0.35 * (hash3(x * 2.1, 1, 4) - 0.5));
  stub('Wall_Plaster_Door_Round', WF(1), (x) => 2.2 - 1.5 * smooth(0.9, 2.0, x) + 0.3 * (hash3(x * 2.3, 2, 4) - 0.5));
  stub('Wall_Plaster_Straight', WL(-3), (x, z) => 1.5 - 0.9 * smooth(-3.9, -2.2, z) + 0.3 * (hash3(x * 2.5, 3, z) - 0.5));
  stub('Wall_Plaster_Window_Wide_Round', WL(-1), (x, z) => 1.35 + 0.65 * hash3(x * 2.7, 4, z));
  stub('Wall_Plaster_Straight', WR(-3), (x, z) => 0.85 + 0.4 * hash3(x * 2.9, 5, z));
  stub('Wall_UnevenBrick_Straight', WB(1), (x) => 0.9 + 0.4 * hash3(x * 3.1, 6, 4));
  stub('Wall_Plaster_Straight', WL(-3, up()), (x, z) => 1.15 * smooth(-3.8, -2.9, z) + 0.3 * hash3(x * 3.3, 7, z));
  mark(mesh, 'wall stubs');

  // collapsed roof planes (round 3): primary plane leans from the surviving left wall stub onto the rubble
  // field, secondary broken plane rests on the main mound. No vertical slabs/sails.
  {
    const r1 = addCollapsedRoof(mesh, rnd, {
      high: [-halfW + 0.1, 1.5, -3.0], dx: 0.92, dz: 0.39, len: 2.8, wid: 2.0, lowY: 0.24, grade: gradeC,
      rows: LOD1.on ? 2 : 3, cols: LOD1.on ? 1 : 3, rafters: LOD1.on ? 1 : 3,
    });
    const r2 = addCollapsedRoof(mesh, rnd, {
      high: [0.35, 1.05, -0.3], dx: 0.45, dz: 0.89, len: 2.0, wid: 1.5, lowY: 0.17, grade: gradeC,
      rows: LOD1.on ? 1 : 2, cols: LOD1.on ? 1 : 2, rafters: LOD1.on ? 1 : 2,
    });
    addRubblePile(mesh, rnd, { cx: 0.35, cz: -0.3, rx: 1.15, rz: 1.35, count: LOD1.on ? 5 : 9, yMax: 0.9, big: 0.42, small: 0.14, darken: 0.55, tiles: 4, grade: gradeC });
    addRubblePile(mesh, rnd, { cx: r1.low[0], cz: r1.low[2], rx: 0.95, rz: 0.9, count: LOD1.on ? 4 : 7, yMax: 0.48, big: 0.36, small: 0.12, darken: 0.5, tiles: 4, grade: gradeC });
    addRubblePile(mesh, rnd, { cx: r2.low[0], cz: r2.low[2], rx: 0.85, rz: 0.75, count: LOD1.on ? 3 : 5, yMax: 0.38, big: 0.34, small: 0.12, darken: 0.55, tiles: 3, grade: gradeC });
  }
  mark(mesh, 'collapsed roof');

  // charred uprights, fallen ridge + rafters, chimney stump
  for (const [x, z, h, lean] of [[-halfW, halfD, 2.2, [3, -2]], [-halfW, -halfD, 2.6, [-2, 4]], [-0.3, -halfD, 1.85, [4, -3]], [halfW, halfD, 1.7, [-3, 2]]]) {
    addBox(mesh, { center: [x, floorY + h / 2, z], size: [0.26, h, 0.26], bevel: 0.028, color: charC(P.timber, 0.72), basis: eulerBasis([lean[0], 0, lean[1]]) });
    addSpike(mesh, { at: [x + lean[0] * 0.02, floorY + h, z], dir: [lean[0] * 0.02, 1, -lean[1] * 0.02], len: 0.34, r: 0.085, sides: 5, color: P.charMid, phase: rnd() });
  }
  addBeam(mesh, { from: [-1.6, 0.5, 3.5], to: [1.35, 2.15, -1.5], width: 0.19, height: 0.22, bevel: 0.03, color: charC(P.timberDark, 0.75) });
  for (const [a, b] of [[[-1.45, 1.15, -3.6], [-0.2, 2.55, -1.4]], [[0.9, 0.32, 0.9], [2.5, 1.65, -0.5]], [[-1.1, 0.36, 3.2], [0.3, 1.25, 1.2]], [[1.3, 0.3, 3.1], [2.45, 1.0, 1.6]]]) addBeam(mesh, { from: a, to: b, width: 0.12, height: 0.15, bevel: 0.022, color: charC(P.timberLight, 0.66) });
  const chY = 2.4;   // broken shaft: survives to 5.58, jagged top below the old ridge
  K('Prop_Chimney', { x: CHIMNEY.x, y: chY, z: CHIMNEY.z });
  buildChimneyTop(mesh, rnd, CHIMNEY.x, chY + 3.18, CHIMNEY.z, { ruined: true, charred: 0.8 });
  // broken balcony deck hanging over the door + fallen door leaf
  addBeam(mesh, { from: [-0.2, up() - 0.05, halfD + 0.3], to: [2.1, up() - 0.05, halfD + 0.3], width: 0.12, height: 0.16, bevel: 0.02, color: charC(P.timberDark, 0.6) });
  if (!LOD1.on) addFallenPlankDoor(mesh, rnd, { x: 0.75, z: halfD + 0.5, w: 1.04, h: 2.16, yaw: 84, y: 0.17, planks: 4, strapRows: 2, color: mixc(P.timber, P.char, 0.45) });
  // charred joists / floor boards at the back
  for (const z of [-3.1, -2.0, -0.9]) addBeam(mesh, { from: [-halfW + 0.1, floorY - 0.03, z], to: [halfW - 0.1, floorY - 0.03, z + (rnd() - 0.5) * 0.25], width: 0.11, height: 0.14, bevel: 0.018, color: charC(P.timberDark, 0.68) });
  for (let i = 0; i < 5; i += 1) addBox(mesh, { center: [-1.2 + (rnd() - 0.5) * 0.2, floorY + 0.075, -3.55 + i * 0.36], size: [1.05 + rnd() * 0.2, 0.045, 0.32], bevel: 0.012, color: mixc(vary(P.plankPale, rnd, 0.06), P.char, 0.55), basis: eulerBasis([0, (rnd() - 0.5) * 4, (rnd() - 0.5) * 2.5]) });
  mark(mesh, 'charred timbers');

  // rubble field (graded soot near epicentres / grey mid-tones; ash patch under the main mound)
  addRubblePile(mesh, rnd, { cx: 0.85, cz: -1.0, rx: 1.3, rz: 2.6, count: 20, yMax: 1.1, big: 0.48, small: 0.16, darken: 0.55, tiles: 12, grade: gradeC, ash: true });
  addRubblePile(mesh, rnd, { cx: -1.25, cz: -2.3, rx: 0.95, rz: 1.5, count: 8, yMax: 0.55, big: 0.36, small: 0.13, darken: 0.48, tiles: 5, grade: gradeC });
  addRubblePile(mesh, rnd, { cx: 0.4, cz: -4.65, rx: 1.9, rz: 0.7, count: 9, yMax: 0.45, big: 0.34, small: 0.12, darken: 0.55, tiles: 6, grade: gradeC });
  addRubblePile(mesh, rnd, { cx: 0.9, cz: 4.75, rx: 1.6, rz: 0.75, count: 8, yMax: 0.4, big: 0.32, small: 0.12, darken: 0.5, tiles: 6, grade: gradeC });
  addRubblePile(mesh, rnd, { cx: 2.85, cz: 1.4, rx: 0.65, rz: 1.3, count: 6, yMax: 0.4, big: 0.32, small: 0.12, darken: 0.5, tiles: 4, grade: gradeC });
  mark(mesh, 'rubble');

  return {
    mesh,
    height: 5.8,
    colliders: [
      { center: [0.4, 0.65, -1.4], size: [2.8, 1.3, 5.2] },      // collapsed roof + main rubble mound
      { center: [-2.0, 0.75, -2.2], size: [1.2, 1.5, 3.8] },     // roof remnant + left stubs
      { center: [0.4, 0.4, -4.6], size: [3.8, 0.8, 1.2] },       // back rubble + stubs
      { center: [2.6, 0.4, 1.2], size: [1.2, 0.8, 2.6] },        // right rubble + chimney base
      { center: [0.9, 0.4, 4.7], size: [3.4, 0.8, 1.2] },        // front rubble + fallen door
    ],
  };
}

function buildUnderConstruction() {
  const mesh = new ColourMesh();
  const rnd = rng(2404);
  const tint = kitColor(L, (col, mat, c) => scalec(col, (0.86 + 0.14 * smooth(0, 0.8, c[1])) * (1.05 + 0.06 * hash3(c[0], c[1], c[2]))));
  const K = (name, place, extra = {}) => addKitLod(mesh, name, place, extra, tint);

  buildPlinth(mesh, rnd, L, { courses: 2, stoneMin: 1.25, stoneMax: 1.8, skip: (side, along) => side === 'front' && along > 0.28 && along < 1.72 });
  addBox(mesh, { center: [DOOR_X, 0.27, halfD + 0.05], size: [1.46, 0.17, 0.34], bevel: 0.03, color: vary(P.stone[2], rnd, 0.05) });
  mark(mesh, 'plinth');

  // floor frame + joists + boards over the back third
  const joistC = () => vary(P.timberLight, rnd, 0.07);
  for (const [a, b] of [[[-halfW, floorY + 0.08, halfD], [halfW, floorY + 0.08, halfD]], [[-halfW, floorY + 0.08, -halfD], [halfW, floorY + 0.08, -halfD]], [[-halfW, floorY + 0.08, -halfD], [-halfW, floorY + 0.08, halfD]], [[halfW, floorY + 0.08, -halfD], [halfW, floorY + 0.08, halfD]]]) addBeam(mesh, { from: a, to: b, width: 0.16, height: 0.18, bevel: LOD1.on ? 0 : 0.022, color: joistC() });
  const nJ = 11;
  for (let i = 0; i < nJ; i += 1) { const z = -halfD + 0.4 + i * ((2 * halfD - 0.8) / (nJ - 1)); addBeam(mesh, { from: [-halfW - 0.05, floorY + 0.02, z], to: [halfW + 0.05, floorY + 0.02, z], width: 0.11, height: 0.15, bevel: LOD1.on ? 0 : 0.018, color: joistC() }); }
  for (let i = 0; i < (LOD1.on ? 4 : 7); i += 1) addBox(mesh, { center: [0.0, floorY + 0.105, -halfD + 0.16 + i * 0.34], size: [3.9, 0.045, 0.32], bevel: LOD1.on ? 0 : 0.014, color: vary(i % 2 ? P.plankPale : P.timberLight, rnd, 0.07), basis: eulerBasis([0, (rnd() - 0.5) * 0.8, 0]) });
  addBox(mesh, { center: [0.25, floorY + 0.12, 0.35], size: [3.6, 0.045, 0.32], bevel: LOD1.on ? 0 : 0.014, color: vary(P.plankPale, rnd, 0.06), basis: eulerBasis([0, 4, 0]) });
  mark(mesh, 'floor frame');

  // 4 full-height corner posts + ground-floor back wall (2 bays) + left bay + upper back-left bay laid
  buildCornerPosts(mesh, rnd, L, { y0: floorY, top: wallTop, postW: 0.28, braces: false, beamSides: [], midPosts: [[-1, halfD, 0.24, 0.18], [-1, -halfD, 0.24, 0.18], [1, -halfD, 0.24, 0.18]] });
  K('Wall_Plaster_Straight', WB(-1));
  K('Wall_Plaster_Straight', WB(1));
  K('Wall_Plaster_Straight', WL(-3));
  K('Wall_Plaster_Straight', WL(-3, up()));
  mark(mesh, 'walls started');

  // stud framing both storeys + top plates + mid belt + diagonal braces
  const studC = () => vary(P.timberLight, rnd, 0.06);
  const stud = (x, z, h, y0) => addBox(mesh, { center: [x, y0 + h / 2, z], size: [0.14, h, 0.14], bevel: LOD1.on ? 0 : 0.018, color: studC() });
  for (const y0 of [floorY, up()]) {
    const plateY = y0 + L.storey - 0.08;
    for (const [a, b] of [[[-halfW, plateY, halfD], [halfW, plateY, halfD]], [[halfW, plateY, -halfD], [halfW, plateY, halfD]], [[-halfW, plateY, -halfD], [-halfW, plateY, halfD]], [[-halfW, plateY, -halfD], [halfW, plateY, -halfD]]]) addBeam(mesh, { from: a, to: b, width: 0.16, height: 0.18, bevel: LOD1.on ? 0 : 0.022, color: studC() });
    for (const z of [-2, 0, 2, 3]) stud(halfW, z, L.storey, y0);
    for (const z of [-2, 0, 2]) stud(-halfW, z, L.storey, y0);
    stud(-0.62, halfD, L.storey, y0); stud(0.42, halfD, L.storey, y0);
    stud(1.58, halfD, L.storey, y0);
    stud(-1, -halfD, L.storey, y0); stud(1, -halfD, L.storey, y0);
  }
  addBeam(mesh, { from: [-2.85, floorY + 0.12, halfD], to: [-1.15, floorY + L.storey - 0.14, halfD], width: 0.1, height: 0.12, bevel: LOD1.on ? 0 : 0.018, color: studC() });
  addBeam(mesh, { from: [2.85, floorY + 0.12, halfD], to: [1.75, floorY + L.storey - 0.14, halfD], width: 0.1, height: 0.12, bevel: LOD1.on ? 0 : 0.018, color: studC() });
  addBeam(mesh, { from: [halfW, floorY + 0.12, 3.9], to: [halfW, floorY + L.storey - 0.14, 2.1], width: 0.1, height: 0.12, bevel: LOD1.on ? 0 : 0.018, color: studC() });
  mark(mesh, 'framing');

  // roof skeleton at the top: ridge pole, 9 rafter pairs, purlins, battens, 2 gable trusses, tiled rear-left patch
  const ridgeY = ridgeTop - 0.2;
  addBeam(mesh, { from: [0, ridgeY, -roofOverZ + 0.08], to: [0, ridgeY, roofOverZ - 0.08], width: 0.16, height: 0.2, bevel: LOD1.on ? 0 : 0.024, color: vary(P.timber, rnd, 0.05) });
  const xEave = roofOverX - 0.14, yEave = wallTop - 0.2;
  const slopeY = (x) => ridgeY + (yEave - ridgeY) * (Math.abs(x) / xEave);
  for (let i = 0; i < 9; i += 1) {
    const z = -roofOverZ + 0.35 + i * ((2 * roofOverZ - 0.7) / 8);
    for (const sx of [-1, 1]) addBeam(mesh, { from: [sx * 0.07, ridgeY - 0.07, z], to: [sx * xEave, yEave, z], width: 0.09, height: 0.13, bevel: LOD1.on ? 0 : 0.018, color: vary(P.timberLight, rnd, 0.06), up: [0, 0, 1] });
  }
  for (const frac of [0.36, 0.7]) for (const sx of [-1, 1]) { const x = sx * xEave * frac, y = slopeY(x) + 0.05; addBeam(mesh, { from: [x, y, -roofOverZ + 0.2], to: [x, y, roofOverZ - 0.2], width: 0.08, height: 0.09, bevel: LOD1.on ? 0 : 0.012, color: vary(P.timber, rnd, 0.05) }); }
  if (!LOD1.on) for (const sx of [-1, 1]) for (let k = 1; k <= 3; k += 1) { const x = sx * xEave * (k * 0.25), y = slopeY(x) + 0.115; addBeam(mesh, { from: [x, y, -roofOverZ + 0.2], to: [x, y, roofOverZ - 0.2], width: 0.05, height: 0.05, bevel: 0.008, color: vary(P.plankPale, rnd, 0.06) }); }
  if (!LOD1.on) K(L.roofKit, { x: 0, y: wallTop, z: 0 }, { filter: (c) => c[2] < -2.2 && c[0] < 0.3 });
  for (const sz of [-1, 1]) {
    const z = sz * halfD;
    addBeam(mesh, { from: [-halfW - 0.1, wallTop - 0.04, z], to: [halfW + 0.1, wallTop - 0.04, z], width: 0.14, height: 0.16, bevel: LOD1.on ? 0 : 0.02, color: studC() });
    addBeam(mesh, { from: [-halfW - 0.12, wallTop + 0.04, z], to: [0, ridgeY - 0.05, z], width: 0.1, height: 0.14, bevel: LOD1.on ? 0 : 0.02, color: studC(), up: [0, 0, 1] });
    addBeam(mesh, { from: [halfW + 0.12, wallTop + 0.04, z], to: [0, ridgeY - 0.05, z], width: 0.1, height: 0.14, bevel: LOD1.on ? 0 : 0.02, color: studC(), up: [0, 0, 1] });
    addBox(mesh, { center: [0, wallTop + 1.3, z], size: [0.13, 2.6, 0.13], bevel: LOD1.on ? 0 : 0.018, color: studC() });
  }
  mark(mesh, 'roof skeleton');

  // scaffold on the front + ladder, timber + stone stacks, mortar tub + trestle
  addScaffold(mesh, rnd, { cx: 0.0, cz: halfD + 0.12, halfLen: 2.1, lifts: [1.55, 3.4, 5.2], depth: 0.85 });
  addLadder(mesh, rnd, { x0: 2.75, z0: halfD + 1.6, x1: 2.55, z1: halfD + 0.95, y1: 5.2, rungs: 12 });
  addTimberStack(mesh, rnd, -2.85, 0.6, { rows: 5, cols: 2, len: 2.6 });
  addBlockStack(mesh, rnd, 2.85, -2.4, { rows: 4, cols: 3, rotY: 4, color: mixc(P.stone[1], hex('#9a5a3e'), 0.35) });
  addBlockStack(mesh, rnd, 3.0, 1.6, { rows: 3, cols: 2, rotY: -6 });
  addLathe(mesh, { x: -2.6, y: 0, z: 3.9, sides: 10, profile: [[0.32, 0], [0.36, 0.07], [0.36, 0.4], [0.32, 0.42]], colFn: (b, i) => (b < 0 ? P.timberDark : i % 2 ? P.timber : P.timberLight), capBottom: true, capTop: false });
  addLathe(mesh, { x: -2.6, y: 0.34, z: 3.9, sides: 10, profile: [[0.31, 0], [0.31, 0.03]], colFn: () => hex('#9a9488'), capTop: true, capBottom: false });
  mark(mesh, 'scaffold+stacks');

  return {
    mesh,
    height: ridgeTop + 0.05,
    colliders: [
      { center: [0, 3.3, -halfD], size: [2 * halfW + 0.5, 6.6, 0.5] },     // back wall bays (ground) + framing
      { center: [-halfW, 3.3, -1.6], size: [0.5, 6.6, 4.8] },              // left wall - built bay + framing
      { center: [halfW, 3.3, 0.0], size: [0.5, 6.6, 8.2] },                // right wall framing
      { center: [-1.72, 3.0, halfD], size: [2.5, 6.0, 0.5] },              // front-left framing
      { center: [1.86, 3.0, halfD], size: [0.48, 6.0, 0.5] },              // front door jamb framing
      { center: [0.0, 2.6, halfD + 1.02], size: [4.5, 5.2, 1.0] },         // front scaffold run
    ],
  };
}

const meta = {
  name: 'The Gilded Mug (tavern)',
  kind: 'building',
  region_tag: 'temperate_village',
  pivot: 'ground centre of the 4 x 8 m wall rectangle (wall centre planes x = +-2, z = +-4)',
  door_direction: '+Z',
  footprint: { width: 5.52, depth: 9.7, wall_w: 4.0, wall_d: 8.0, note: 'includes roof overhang (4x8 roof); front balcony + awning project ~1.25 m on +Z, wall centre planes 4.0 x 8.0, two 3.12 m storeys' },
  door_clearance: { x_min: 0.42, x_max: 1.58, z: 4.0, height: 2.3, note: 'walkable opening on the +Z face, centre x=1.0 (under the awning)' },
  extra: { storeys: 2, layout: { halfW, halfD, floorY, upperY: +upperY.toFixed(2), wallTop: +wallTop.toFixed(2), ridgeTop: +ridgeTop.toFixed(2), roof_kit: L.roofKit, gable_kit: L.gableKit } },
};

await emitAsset({ id: ASSET_ID, meta, states: [['under_construction', buildUnderConstruction], ['intact', buildIntact], ['damaged', buildDamaged], ['destroyed', buildDestroyed]], budget: L.budget, generator: 'aether pairs/a2-civic' });
