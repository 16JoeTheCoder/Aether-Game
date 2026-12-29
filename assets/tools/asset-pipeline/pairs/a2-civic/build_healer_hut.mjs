#!/usr/bin/env node
// build_healer_hut.mjs - The Herbwife's Hut: small cozy 4 x 4 m cottage (4x4 roof) with a round stone
// kiln/oven on the left, raised herb beds, herb window boxes, hanging herb bundles, apothecary sign.
//   Usage (from anywhere): node assets/tools/asset-pipeline/pairs/a2-civic/build_healer_hut.mjs [--stats] [--no-lod]
// QWEN: edit PALETTE/kitColor + helpers in lib_civic_parts.mjs and the composition calls below.
// DO NOT EDIT: LAYOUT numbers, colliders arrays, emitAsset wiring.
import {
  LOD, ColourMesh, addBox, addBeam, addBlob, addSpike, hex, mixc, scalec, rng, hash3, eulerBasis,
} from './lib_civic.mjs';
import {
  P, LOD1, mark, clamp01, smooth, pick, vary, addLathe, kitColor, scorchAt, addKitLod, addLodRoof, addStone, buildPlinth, buildCornerPosts, buildRoofTrim,
  roofSurfaceY, buildChimneyTop, addGlassPane, buildFlowerBox, buildLantern, addBarrel, addBench, addWoodPile, addPot, addRubblePile, addAtticShade,
  addPlankDoor, addHangingSign, addHerbBed, addHerbBundle, addSack, addStool, addLadder, addScaffold, addTimberStack, addBlockStack,
  addRoundKiln, addWallShield, addQuoins, addDiamond, emitAsset, addKit,
  addCollapsedRoof, addKitClipped, addFallenPlankDoor, destroyedScorch, destroyedGrade,
} from './lib_civic_parts.mjs';

const ASSET_ID = 'healer_hut';
const L = {
  halfW: 2, halfD: 2, floorY: 0.30, storey: 3.12,
  get wallTop() { return this.floorY + this.storey; },       // 3.42
  ridgeRise: 3.73,                                           // Roof_RoundTiles_4x4 rise
  get ridgeTop() { return this.wallTop + this.ridgeRise; },  // 7.15
  roofOverX: 2.76, roofOverZ: 2.82, gableRise: 2.94,         // Roof_Front_Brick4
  roofKit: 'Roof_RoundTiles_4x4', gableKit: 'Roof_Front_Brick4',
  plinthH: 0.175, budget: 15000,
};
const { halfW, halfD, floorY, wallTop, ridgeTop, roofOverX, roofOverZ } = L;
const WF = (x) => ({ x, y: floorY, z: halfD });
const WB = (x) => ({ x, y: floorY, z: -halfD, rotY: 180 });
const WR = (z) => ({ x: halfW, y: floorY, z, rotY: 90 });
const WL = (z) => ({ x: -halfW, y: floorY, z, rotY: -90 });
const DOOR_X = 1.0;
const CHIMNEY = { x: -1.15, y: 4.42, z: -0.85 };
const KILN = { x: -2.92, z: -0.55, r: 0.70, rotY: -38 };

function layWalls(mesh, tint, omit = {}) {
  const K = (name, place, extra = {}) => addKitLod(mesh, name, place, extra, tint);
  const w = (k) => !omit[k];
  if (w('f0')) K('Wall_Plaster_Window_Wide_Round', WF(-1));
  if (w('f1')) K('Wall_Plaster_Door_Round', WF(1));
  if (w('b0')) K('Wall_Plaster_Window_Wide_Round', WB(-1));
  if (w('b1')) K('Wall_Plaster_Straight', WB(1));
  if (w('r0')) K('Wall_UnevenBrick_Window_Wide_Round', WR(-1));
  if (w('r1')) K('Wall_Plaster_WoodGrid', WR(1));
  if (w('l0')) K('Wall_Plaster_Straight', WL(-1));
  if (w('l1')) K('Wall_Plaster_Window_Thin_Round', WL(1));
}

function dressWindows(mesh, tint, { panes = true, shutters = true } = {}) {
  const K = (name, place, extra = {}) => addKitLod(mesh, name, place, extra, tint);
  K('Window_Wide_Round1', WF(-1));
  if (shutters) K('WindowShutters_Wide_Round_Open', WF(-1));
  if (!panes) return;
  addGlassPane(mesh, { x: halfW + 0.075, y: floorY + 1.86, z: -1, w: 0.92, h: 1.05, rotY: 90, cols: 2, rows: 2 });
  addGlassPane(mesh, { x: -halfW - 0.075, y: floorY + 1.86, z: 1, w: 0.52, h: 0.98, rotY: -90, cols: 1, rows: 2 });
  addGlassPane(mesh, { x: -1, y: floorY + 1.86, z: -halfD - 0.075, w: 0.92, h: 1.05, rotY: 180, cols: 2, rows: 2, frame: true });
}

const COL_WALLS = [
  { center: [0, 1.8, -halfD], size: [2 * halfW + 0.5, 3.6, 0.5] },    // back wall
  { center: [-halfW, 1.8, 0], size: [0.5, 3.6, 2 * halfD + 0.4] },    // left wall
  { center: [halfW, 1.8, 0], size: [0.5, 3.6, 2 * halfD + 0.4] },     // right wall
  { center: [-1.05, 1.8, halfD], size: [2.1, 3.6, 0.5] },             // front wall left of the door
  { center: [1.85, 1.8, halfD], size: [0.5, 3.6, 0.5] },              // door jamb right
];
const MOSS = [[-1.7, 1.0, 0.34], [1.55, -0.9, 0.30], [1.9, 1.4, 0.24], [-1.2, -1.6, 0.22]];

function addHerbStand(mesh, rnd, x, z, rotY = 0) {
  // two-tier stepped plank stand with 5 herb pots
  const b = eulerBasis([0, rotY, 0]);
  const at = (lx, ly, lz) => [x + b[0][0] * lx + b[2][0] * lz, ly, z + b[0][2] * lx + b[2][2] * lz];
  for (const [i, h, d] of [[0, 0.42, 0.34], [1, 0.72, 0.34]]) {
    const c = at(0, 0, 0.18 + i * 0.34);
    addBox(mesh, { center: [c[0], h, c[2]], size: [1.0, 0.06, d], bevel: LOD1.on ? 0 : 0.016, color: vary(P.timberLight, rnd, 0.06), basis: b });
    for (const sx of [-0.4, 0.4]) addBox(mesh, { center: [at(sx, 0, 0.18 + i * 0.34)[0], h / 2, at(sx, 0, 0.18 + i * 0.34)[2]], size: [0.08, h, 0.08], bevel: LOD1.on ? 0 : 0.014, color: P.timberDark, basis: b });
  }
  if (LOD1.on) return;
  for (const [i, h, n] of [[0, 0.45, 2], [1, 0.75, 3]]) for (let k = 0; k < n; k += 1) {
    const p = at(-0.3 + k * (0.6 / Math.max(1, n - 1)), h, 0.18 + i * 0.34);
    addPot(mesh, rnd, p[0], p[2], 0.85, P.clay, h + 0.03);
    const c = vary(k % 2 ? P.herb : P.herbPale, rnd, 0.1);
    addBlob(mesh, { center: [p[0], h + 0.31, p[2]], radii: [0.12, 0.20, 0.12], seg: 6, rings: 3, color: c, colorFn: (q, nn) => scalec(c, 0.78 + 0.36 * clamp01(nn[1] * 0.5 + 0.5)) });
  }
}

function addPoundStump(mesh, rnd, x, z) {
  // mortar stump: log block + bowl + pestle
  addLathe(mesh, { x, y: 0, z, sides: 10, profile: [[0.27, 0], [0.25, 0.42], [0.27, 0.46]], colFn: (band, i) => vary(i % 2 ? P.timberDark : P.timber, rnd, 0.08), color: P.timber });
  if (LOD1.on) return;
  addLathe(mesh, { x, y: 0.46, z, sides: 8, profile: [[0.11, 0], [0.17, 0.07], [0.19, 0.2], [0.15, 0.21]], color: P.stone[2], colFn: (band, i) => (band < 0 ? P.stoneDark : vary(i % 2 ? P.stone[2] : P.stone[0], rnd, 0.06)) });
  addBeam(mesh, { from: [x - 0.04, 0.52, z], to: [x + 0.13, 0.86, z + 0.08], width: 0.05, height: 0.05, bevel: 0.012, color: P.timberPale });
}

function buildIntact() {
  const mesh = new ColourMesh();
  const rnd = rng(3101);
  const tint = kitColor(L);
  const K = (name, place, extra = {}) => addKitLod(mesh, name, place, extra, tint);

  layWalls(mesh, tint);
  mark(mesh, 'walls');
  if (LOD1.on) addLodRoof(mesh, L); else K(L.roofKit, { x: 0, y: wallTop, z: 0 });
  K(L.gableKit, { x: 0, y: wallTop, z: halfD });
  K(L.gableKit, { x: 0, y: wallTop, z: -halfD, rotY: 180 });
  mark(mesh, 'roof+gables');
  dressWindows(mesh, tint);
  K('DoorFrame_Round_WoodDark', WF(DOOR_X));
  if (LOD1.on) addBox(mesh, { center: [DOOR_X - 0.05, floorY + 1.1, halfD + 0.1], size: [1.08, 2.12, 0.08], bevel: 0, color: P.herb });
  else addPlankDoor(mesh, rnd, { x: DOOR_X - 0.55, y: floorY + 0.03, z: halfD, w: 1.04, h: 2.14, rotY: 0, open: 10, planks: 4, strapRows: 2, color: mixc(P.herb, P.timberDark, 0.42) });
  mark(mesh, 'windows+door');

  K('Prop_Chimney', { x: CHIMNEY.x, y: CHIMNEY.y, z: CHIMNEY.z });
  buildChimneyTop(mesh, rnd, CHIMNEY.x, CHIMNEY.y + 3.18, CHIMNEY.z, { pots: 2 });
  mark(mesh, 'chimney');

  buildPlinth(mesh, rnd, L, { courses: 2, stoneMin: 0.72, stoneMax: 1.08, skip: (side, along) => side === 'front' && along > 0.26 && along < 1.74 });
  mark(mesh, 'plinth');
  buildCornerPosts(mesh, rnd, L);
  mark(mesh, 'posts+beams');
  buildRoofTrim(mesh, rnd, L, { mossList: MOSS });
  mark(mesh, 'roof trim');
  addBox(mesh, { center: [DOOR_X, 0.24, halfD + 0.05], size: [1.42, 0.17, 0.34], bevel: 0.03, color: vary(P.stone[2], rnd, 0.05) });
  addBox(mesh, { center: [DOOR_X, 0.15, halfD + 0.32], size: [1.6, 0.17, 0.30], bevel: 0.03, color: vary(P.step, rnd, 0.05) });

  // round kiln on the left + apothecary sign + herb boxes + hanging bundles + lantern + shield
  addRoundKiln(mesh, rnd, KILN.x, KILN.z, { r: KILN.r, h: 1.12, rotY: KILN.rotY });
  addHangingSign(mesh, rnd, { x: halfW + 0.06, y: floorY + 2.55, z: 1.35, rotY: 90, side: 1, emblem: 'mortar', w: 0.78, h: 0.66, colors: { face: P.clothCream, emblem: P.herb } });
  buildFlowerBox(mesh, rnd, -1, floorY + 0.96, halfD, { kind: 'herb' });
  buildFlowerBox(mesh, rnd, halfW + 0.02, floorY + 2.55 - 0.72, -1, { rotY: 90, w: 1.05, kind: 'herb' });
  for (const [hx, hz] of [[-1.7, halfD + 0.32], [-0.3, halfD + 0.32], [0.45, halfD + 0.32], [1.6, halfD + 0.32], [halfW + 0.34, -0.2]]) addHerbBundle(mesh, rnd, hx, wallTop + 0.02, hz);
  buildLantern(mesh, 0.28, floorY + 2.42, halfD + 0.07);
  addWallShield(mesh, rnd, { x: 0, y: wallTop + 0.92, z: halfD + 0.66, r: 0.34, col: P.herb, boss: P.gold });
  mark(mesh, 'kiln+dressing');

  // apothecary garden: raised herb beds, potted herbs, pound stump, sacks, stool, barrel, pot
  addHerbBed(mesh, rnd, -1.75, 3.15, { len: 1.35, wid: 0.62, rotY: 8, style: 'mixed' });
  addHerbBed(mesh, rnd, 2.95, 0.85, { len: 1.5, wid: 0.62, rotY: 84, style: 'tall' });
  addHerbStand(mesh, rnd, 2.86, -1.35, 90);
  addPoundStump(mesh, rnd, 2.55, 2.95);
  addStool(mesh, rnd, 3.25, 2.45, 20);
  addSack(mesh, rnd, 1.95, 3.35, { s: 0.8, rot: 20 });
  addSack(mesh, rnd, 2.25, 3.45, { s: 0.72, rot: -25 });
  addBarrel(mesh, rnd, -2.15, 3.2, { r: 0.27, h: 0.66, rot: 0.4 });
  addPot(mesh, rnd, 0.3, halfD + 0.4, 0.85, P.clay);
  addPot(mesh, rnd, -0.1, halfD + 0.52, 0.62, P.clayLight);
  // pack vine climbing the front-right corner
  K('Prop_Vine4', { x: halfW + 0.16, y: floorY + 2.6, z: halfD + 0.2, rotY: 0 });
  mark(mesh, 'garden');

  return { mesh, colliders: [...COL_WALLS, { center: [KILN.x, 0.6, KILN.z], size: [1.5, 1.2, 1.5] }].slice(0, 5), height: ridgeTop + 0.75 };
}

function buildDamaged() {
  const mesh = new ColourMesh();
  const rnd = rng(3202);
  const scorch = (col, mat, c) => {
    let out = scorchAt([1.6, wallTop + 2.0, 0.9], 2.7, 0.85)(col, mat, c);
    out = scorchAt([2.1, 1.4, 1.2], 1.9, 0.8)(out, mat, c);
    return out;
  };
  const tint = kitColor(L, scorch);
  const K = (name, place, extra = {}) => addKitLod(mesh, name, place, extra, tint);
  const charC = (c, k = 0.7) => mixc(vary(c, rnd, 0.06), P.char, k);

  // breach: right-front bay (r1, z=1) and right of roof
  layWalls(mesh, tint, { r1: true });
  addKit(mesh, 'Wall_Plaster_WoodGrid', WR(1), { colorFn: tint, filter: (c) => c[1] < floorY + 1.25 + 0.8 * hash3(c[2] * 2.1, 2, c[0]) && c[2] > 1.25 });
  mark(mesh, 'walls');
  if (LOD1.on) addLodRoof(mesh, L);
  else addKit(mesh, L.roofKit, { x: 0, y: wallTop, z: 0 }, {
    colorFn: tint,
    filter: (c) => {
      const n = hash3(c[0] * 2.1, c[1] * 2.1, c[2] * 2.1);
      const rx = c[0] - 1.35, rz = c[2] - 0.9;
      return (rx * rx) / 1.55 + (rz * rz) / 1.7 > 0.62 + 0.5 * (n - 0.5);
    },
  });
  K(L.gableKit, { x: 0, y: wallTop, z: halfD });
  K(L.gableKit, { x: 0, y: wallTop, z: -halfD, rotY: 180 });
  mark(mesh, 'roof+gables');
  dressWindows(mesh, tint, { panes: false, shutters: false });
  addGlassPane(mesh, { x: -halfW - 0.075, y: floorY + 1.86, z: 1, w: 0.52, h: 0.98, rotY: -90, cols: 1, rows: 2 });
  addGlassPane(mesh, { x: -1, y: floorY + 1.86, z: -halfD - 0.075, w: 0.92, h: 1.05, rotY: 180, cols: 2, rows: 2, frame: true });
  K('DoorFrame_Round_WoodDark', WF(DOOR_X));
  if (LOD1.on) addBox(mesh, { center: [DOOR_X - 0.05, floorY + 1.1, halfD + 0.1], size: [1.08, 2.12, 0.08], bevel: 0, color: P.herb });
  else addPlankDoor(mesh, rnd, { x: DOOR_X - 0.55, y: floorY + 0.03, z: halfD, w: 1.04, h: 2.14, rotY: 0, open: 62, planks: 4, strapRows: 2, color: mixc(P.herb, P.timberDark, 0.42) });
  buildLantern(mesh, 0.28, floorY + 2.42, halfD + 0.07);
  mark(mesh, 'windows+door');

  K('Prop_Chimney', { x: CHIMNEY.x, y: CHIMNEY.y, z: CHIMNEY.z });
  buildChimneyTop(mesh, rnd, CHIMNEY.x, CHIMNEY.y + 3.18, CHIMNEY.z, { pots: 2 });
  mark(mesh, 'chimney');

  buildPlinth(mesh, rnd, L, {
    courses: 2, stoneMin: 0.72, stoneMax: 1.08,
    skip: (side, along) => side === 'front' && along > 0.26 && along < 1.74,
    gapMask: (side, along, course) => side === 'right' && along > 0.2 && along < 1.9 && (course < 0 ? along > 0.8 : hash3(along * 3.1, course * 2.2, 0.5) > 0.35) ? 1 : 0,
  });
  mark(mesh, 'plinth');
  buildCornerPosts(mesh, rnd, L, { postTilt: { '1,1': [-2, 2.5] } });
  mark(mesh, 'posts+beams');
  buildRoofTrim(mesh, rnd, L, { mossList: MOSS.filter(([x, z]) => !(x > 0.1 && z > -0.3)), skipRidge: (z) => z > 0.1 && z < 1.7, skipBarge: (sz, sx) => sz === 1 && sx === 1, burn: (sz, z) => (sz === 1 && z > -0.4 ? 0.85 : 0) });
  mark(mesh, 'roof trim');

  // charred rafters + attic shade + splintered right-front bay + rubble
  const rafC = () => charC(P.timberLight, 0.6);
  for (const z of [0.2, 0.85, 1.5, 2.1]) addBeam(mesh, { from: [0.05, ridgeTop - 0.12, z], to: [1.1 + 0.4 * hash3(z, 3, 7), roofSurfaceY(L, 1.35) - 0.05, z], width: 0.085, height: 0.12, bevel: 0.016, color: rafC(), up: [0, 0, 1] });
  addAtticShade(mesh, { x0: 0.0, x1: halfW - 0.1, z0: 0.1, z1: halfD - 0.1, y: wallTop - 0.02, col: hex('#251d17'), ribs: 2 });
  for (const [z, h] of [[0.45, 2.6], [1.4, 1.5], [1.95, 0.7]]) {
    addBox(mesh, { center: [halfW, floorY + h / 2, z], size: [0.15, h, 0.15], bevel: 0.02, color: charC(P.timber, 0.6) });
    addSpike(mesh, { at: [halfW, floorY + h, z], dir: [0.1, 1, 0.05], len: 0.3, r: 0.07, sides: 5, color: P.charMid, phase: rnd() });
  }
  addBeam(mesh, { from: [1.2, floorY + 2.7, 0.5], to: [3.15, 0.26, 1.35], width: 0.14, height: 0.18, bevel: 0.022, color: charC(P.timberDark, 0.5) });
  addRubblePile(mesh, rnd, { cx: 2.6, cz: 1.45, rx: 0.95, rz: 1.25, count: 12, yMax: 0.55, big: 0.4, small: 0.14, darken: 0.32, tiles: 8 });
  addRubblePile(mesh, rnd, { cx: 1.7, cz: 2.3, rx: 0.7, rz: 0.6, count: 5, yMax: 0.3, big: 0.3, small: 0.12, darken: 0.25, tiles: 3 });
  // kiln + garden survive; the right herb bed is wrecked (only the plank frame remains, no herbs)
  addRoundKiln(mesh, rnd, KILN.x, KILN.z, { r: KILN.r, h: 1.12, rotY: KILN.rotY });
  addHerbBed(mesh, rnd, -1.75, 3.15, { len: 1.35, wid: 0.62, rotY: 8, style: 'mixed' });
  addSack(mesh, rnd, 1.9, 3.3, { s: 0.75, rot: 40 });
  addBarrel(mesh, rnd, -2.15, 3.2, { r: 0.27, h: 0.66, rot: 0.4 });
  mark(mesh, 'rubble+garden');

  return {
    mesh,
    height: ridgeTop + 0.75,
    colliders: [...COL_WALLS, { center: [2.65, 0.42, 1.45], size: [1.4, 0.85, 2.3] }, { center: [KILN.x, 0.6, KILN.z], size: [1.5, 1.2, 1.5] }],
  };
}

function buildDestroyed() {
  const mesh = new ColourMesh();
  const rnd = rng(3303);
  const EPIC = [[1.6, wallTop + 2.0, 0.9], [2.1, 1.4, 1.2]];
  const tint = kitColor(L, destroyedScorch(EPIC));
  const gradeC = destroyedGrade(EPIC);
  const K = (name, place, extra = {}) => addKitLod(mesh, name, place, extra, tint);
  const charC = (c, k = 0.7) => mixc(vary(c, rnd, 0.08), P.char, k);

  buildPlinth(mesh, rnd, L, {
    courses: 2, darken: 0.26, stoneMin: 0.72, stoneMax: 1.08,
    gapMask: (side, along, course) => {
      if (side === 'front' && along > 0.26 && along < 1.74 && course >= 0) return 1;
      if (course < 0) return side === 'right' && along > 0.6;
      const n = hash3(along * 2.3 + (side.length * 7), course * 3.1, 4.2);
      if (side === 'right') return along > 0.3 || n > 0.55;
      if (side === 'back') return n > 0.62 && along < 0.4;
      return n > 0.85;
    },
  });
  mark(mesh, 'plinth');

  const stub = (name, place, hFn) => addKitClipped(mesh, name, place, tint, (x, z) => floorY + hFn(x, z));
  stub('Wall_Plaster_Window_Wide_Round', WF(-1), (x) => 1.75 + 0.95 * smooth(-2.1, -0.1, x) + 0.3 * (hash3(x * 2.1, 1, 2) - 0.5));
  stub('Wall_Plaster_Door_Round', WF(1), (x) => 2.2 - 1.75 * smooth(0.95, 2.05, x) + 0.25 * (hash3(x * 2.3, 2, 2) - 0.5));
  stub('Wall_Plaster_Straight', WL(-1), (x, z) => 1.55 - 0.9 * smooth(-1.9, 0.0, z) + 0.35 * (hash3(x * 2.5, 3, z) - 0.5));
  stub('Wall_Plaster_Window_Thin_Round', WL(1), (x, z) => 0.7 + 0.4 * hash3(x * 2.7, 4, z));
  stub('Wall_Plaster_Window_Wide_Round', WB(-1), (x) => 1.35 - 0.75 * smooth(-2.0, -0.2, x) + 0.3 * (hash3(x * 2.9, 5, 2) - 0.5));
  mark(mesh, 'wall stubs');

  // collapsed roof planes (round 3): primary plane leans from the surviving left wall stub onto the
  // rubble field, secondary broken plane rests on the main mound (kiln remains the landmark). No sails.
  {
    const r1 = addCollapsedRoof(mesh, rnd, {
      high: [-halfW + 0.1, 1.8, -1.5], dx: 0.92, dz: 0.39, len: 2.4, wid: 1.7, lowY: 0.22, grade: gradeC,
      rows: LOD1.on ? 2 : 3, cols: LOD1.on ? 1 : 3, rafters: LOD1.on ? 1 : 3,
    });
    const r2 = addCollapsedRoof(mesh, rnd, {
      high: [0.6, 1.02, 0.3], dx: 0.6, dz: 0.8, len: 1.7, wid: 1.3, lowY: 0.17, grade: gradeC,
      rows: LOD1.on ? 1 : 2, cols: LOD1.on ? 1 : 2, rafters: LOD1.on ? 1 : 2,
    });
    addRubblePile(mesh, rnd, { cx: 0.6, cz: 0.3, rx: 0.95, rz: 1.0, count: LOD1.on ? 4 : 7, yMax: 0.85, big: 0.4, small: 0.14, darken: 0.55, tiles: 3, grade: gradeC });
    addRubblePile(mesh, rnd, { cx: r1.low[0], cz: r1.low[2], rx: 0.8, rz: 0.8, count: LOD1.on ? 3 : 6, yMax: 0.45, big: 0.34, small: 0.12, darken: 0.5, tiles: 4, grade: gradeC });
    addRubblePile(mesh, rnd, { cx: r2.low[0], cz: r2.low[2], rx: 0.75, rz: 0.65, count: LOD1.on ? 2 : 4, yMax: 0.35, big: 0.32, small: 0.12, darken: 0.55, tiles: 2, grade: gradeC });
  }
  mark(mesh, 'collapsed roof');

  for (const [x, z, h, lean] of [[-halfW, halfD, 2.15, [3, -2]], [-halfW, -halfD, 2.5, [-2, 4]], [halfW - 0.2, halfD, 0.85, [3, -2]]]) {
    addBox(mesh, { center: [x, floorY + h / 2, z], size: [0.25, h, 0.25], bevel: 0.028, color: charC(P.timber, 0.72), basis: eulerBasis([lean[0], 0, lean[1]]) });
    addSpike(mesh, { at: [x + lean[0] * 0.02, floorY + h, z], dir: [lean[0] * 0.02, 1, -lean[1] * 0.02], len: 0.32, r: 0.085, sides: 5, color: P.charMid, phase: rnd() });
  }
  addBeam(mesh, { from: [-1.4, 0.45, 1.7], to: [1.25, 1.85, -1.3], width: 0.18, height: 0.21, bevel: 0.028, color: charC(P.timberDark, 0.75) });
  for (const [a, b] of [[[-1.5, 1.1, -1.7], [-0.2, 2.35, -0.2]], [[0.9, 0.3, 0.6], [2.2, 1.45, -0.4]], [[-0.9, 0.34, 1.9], [0.5, 1.2, 0.7]]]) addBeam(mesh, { from: a, to: b, width: 0.115, height: 0.145, bevel: 0.022, color: charC(P.timberLight, 0.66) });
  // chimney shaft broken + kiln dome survives (cracked, sooty) — the healer's landmark in the ruin
  const chY = 1.5;
  K('Prop_Chimney', { x: CHIMNEY.x, y: chY, z: CHIMNEY.z });
  buildChimneyTop(mesh, rnd, CHIMNEY.x, chY + 3.18, CHIMNEY.z, { ruined: true, charred: 0.8 });
  addRoundKiln(mesh, rnd, KILN.x, KILN.z, { r: KILN.r, h: 1.12, rotY: KILN.rotY });
  if (!LOD1.on) addFallenPlankDoor(mesh, rnd, { x: 0.55, z: halfD + 0.42, w: 1.04, h: 2.14, yaw: 82, y: 0.17, planks: 4, strapRows: 2, color: mixc(P.herb, P.char, 0.55) });
  for (const z of [-0.9, 0.15]) addBeam(mesh, { from: [-halfW + 0.1, floorY - 0.03, z], to: [halfW - 0.1, floorY - 0.03, z + (rnd() - 0.5) * 0.2], width: 0.11, height: 0.14, bevel: 0.018, color: charC(P.timberDark, 0.68) });
  mark(mesh, 'charred timbers');

  addRubblePile(mesh, rnd, { cx: 0.7, cz: 0.35, rx: 1.35, rz: 1.45, count: 17, yMax: 1.0, big: 0.46, small: 0.15, darken: 0.55, tiles: 11, grade: gradeC, ash: true });
  addRubblePile(mesh, rnd, { cx: -1.15, cz: -1.0, rx: 0.8, rz: 1.0, count: 7, yMax: 0.5, big: 0.34, small: 0.13, darken: 0.48, tiles: 5, grade: gradeC });
  addRubblePile(mesh, rnd, { cx: 1.9, cz: -1.7, rx: 0.85, rz: 0.75, count: 6, yMax: 0.42, big: 0.32, small: 0.12, darken: 0.55, tiles: 4, grade: gradeC });
  addRubblePile(mesh, rnd, { cx: 0.8, cz: 2.55, rx: 1.4, rz: 0.7, count: 8, yMax: 0.38, big: 0.32, small: 0.12, darken: 0.48, tiles: 6, grade: gradeC });
  mark(mesh, 'rubble');

  return {
    mesh,
    height: 5.2,
    colliders: [
      { center: [0.4, 0.6, 0.3], size: [2.6, 1.2, 3.0] },         // collapsed roof + main mound
      { center: [-2.0, 0.75, -0.9], size: [1.2, 1.5, 2.6] },     // roof remnant + left/back stubs
      { center: [2.4, 0.4, -1.4], size: [1.5, 0.8, 2.2] },       // right-rear rubble + chimney base
      { center: [0.9, 0.4, 2.55], size: [2.8, 0.8, 1.2] },       // front rubble + fallen door
      { center: [KILN.x, 0.6, KILN.z], size: [1.5, 1.2, 1.5] },  // standing kiln
    ],
  };
}

function buildUnderConstruction() {
  const mesh = new ColourMesh();
  const rnd = rng(3404);
  const tint = kitColor(L, (col, mat, c) => scalec(col, (0.86 + 0.14 * smooth(0, 0.8, c[1])) * (1.05 + 0.06 * hash3(c[0], c[1], c[2]))));
  const K = (name, place, extra = {}) => addKitLod(mesh, name, place, extra, tint);

  buildPlinth(mesh, rnd, L, { courses: 2, stoneMin: 0.72, stoneMax: 1.08, skip: (side, along) => side === 'front' && along > 0.26 && along < 1.74 });
  addBox(mesh, { center: [DOOR_X, 0.24, halfD + 0.05], size: [1.42, 0.17, 0.34], bevel: 0.03, color: vary(P.stone[2], rnd, 0.05) });
  mark(mesh, 'plinth');

  // joists + boards at the back half
  const joistC = () => vary(P.timberLight, rnd, 0.07);
  for (const [a, b] of [[[-halfW, floorY + 0.08, halfD], [halfW, floorY + 0.08, halfD]], [[-halfW, floorY + 0.08, -halfD], [halfW, floorY + 0.08, -halfD]], [[-halfW, floorY + 0.08, -halfD], [-halfW, floorY + 0.08, halfD]], [[halfW, floorY + 0.08, -halfD], [halfW, floorY + 0.08, halfD]]]) addBeam(mesh, { from: a, to: b, width: 0.16, height: 0.18, bevel: LOD1.on ? 0 : 0.022, color: joistC() });
  for (let i = 0; i < 7; i += 1) { const z = -halfD + 0.34 + i * ((2 * halfD - 0.68) / 6); addBeam(mesh, { from: [-halfW - 0.05, floorY + 0.02, z], to: [halfW + 0.05, floorY + 0.02, z], width: 0.11, height: 0.15, bevel: LOD1.on ? 0 : 0.018, color: joistC() }); }
  for (let i = 0; i < (LOD1.on ? 4 : 6); i += 1) addBox(mesh, { center: [0.0, floorY + 0.105, -halfD + 0.16 + i * 0.33], size: [3.9, 0.045, 0.31], bevel: LOD1.on ? 0 : 0.014, color: vary(i % 2 ? P.plankPale : P.timberLight, rnd, 0.07), basis: eulerBasis([0, (rnd() - 0.5) * 0.8, 0]) });
  mark(mesh, 'floor frame');

  buildCornerPosts(mesh, rnd, L, { braces: false, beamSides: [] });
  K('Wall_Plaster_Straight', WB(-1));
  K('Wall_Plaster_Straight', WB(1));
  K('Wall_UnevenBrick_Straight', WR(-1));
  mark(mesh, 'walls started');
  const studC = () => vary(P.timberLight, rnd, 0.06);
  const stud = (x, z) => addBox(mesh, { center: [x, floorY + L.storey / 2, z], size: [0.14, L.storey, 0.14], bevel: LOD1.on ? 0 : 0.018, color: studC() });
  const plateY = wallTop - 0.08;
  for (const [a, b] of [[[-halfW, plateY, halfD], [halfW, plateY, halfD]], [[halfW, plateY, -halfD], [halfW, plateY, halfD]], [[-halfW, plateY, -halfD], [-halfW, plateY, halfD]], [[-halfW, plateY, -halfD], [halfW, plateY, -halfD]]]) addBeam(mesh, { from: a, to: b, width: 0.16, height: 0.18, bevel: LOD1.on ? 0 : 0.022, color: studC() });
  for (const x of [-0.6, 0.42, 1.6]) stud(x, halfD);
  for (const z of [-0.95, 0.05, 1.05]) stud(halfW, z);
  for (const z of [-0.95, 0.1]) stud(-halfW, z);
  addBeam(mesh, { from: [-1.9, floorY + 0.12, halfD], to: [-0.1, wallTop - 0.14, halfD], width: 0.1, height: 0.12, bevel: LOD1.on ? 0 : 0.018, color: studC() });
  addBeam(mesh, { from: [1.9, floorY + 0.12, halfD], to: [0.1, wallTop - 0.14, halfD], width: 0.1, height: 0.12, bevel: LOD1.on ? 0 : 0.018, color: studC() });
  addBeam(mesh, { from: [halfW, floorY + 0.12, 1.9], to: [halfW, wallTop - 0.14, 1.1], width: 0.1, height: 0.12, bevel: LOD1.on ? 0 : 0.018, color: studC() });
  mark(mesh, 'framing');

  // roof skeleton (small 4x4): ridge, 7 rafter pairs, purlins, battens, 2 trusses, rear-left tiled patch
  const ridgeY = ridgeTop - 0.18;
  addBeam(mesh, { from: [0, ridgeY, -roofOverZ + 0.06], to: [0, ridgeY, roofOverZ - 0.06], width: 0.15, height: 0.19, bevel: LOD1.on ? 0 : 0.022, color: vary(P.timber, rnd, 0.05) });
  const xEave = roofOverX - 0.14, yEave = wallTop - 0.2;
  const slopeY = (x) => ridgeY + (yEave - ridgeY) * (Math.abs(x) / xEave);
  for (let i = 0; i < 7; i += 1) {
    const z = -roofOverZ + 0.28 + i * ((2 * roofOverZ - 0.56) / 6);
    for (const sx of [-1, 1]) addBeam(mesh, { from: [sx * 0.06, ridgeY - 0.06, z], to: [sx * xEave, yEave, z], width: 0.085, height: 0.12, bevel: LOD1.on ? 0 : 0.016, color: vary(P.timberLight, rnd, 0.06), up: [0, 0, 1] });
  }
  for (const frac of [0.36, 0.7]) for (const sx of [-1, 1]) { const x = sx * xEave * frac, y = slopeY(x) + 0.05; addBeam(mesh, { from: [x, y, -roofOverZ + 0.14], to: [x, y, roofOverZ - 0.14], width: 0.075, height: 0.085, bevel: LOD1.on ? 0 : 0.012, color: vary(P.timber, rnd, 0.05) }); }
  if (!LOD1.on) K(L.roofKit, { x: 0, y: wallTop, z: 0 }, { filter: (c) => c[2] < -0.7 && c[0] < 0.2 });
  for (const sz of [-1, 1]) {
    const z = sz * halfD;
    addBeam(mesh, { from: [-halfW - 0.1, wallTop - 0.04, z], to: [halfW + 0.1, wallTop - 0.04, z], width: 0.13, height: 0.15, bevel: LOD1.on ? 0 : 0.02, color: studC() });
    addBeam(mesh, { from: [-halfW - 0.12, wallTop + 0.04, z], to: [0, ridgeY - 0.05, z], width: 0.1, height: 0.14, bevel: LOD1.on ? 0 : 0.02, color: studC(), up: [0, 0, 1] });
    addBeam(mesh, { from: [halfW + 0.12, wallTop + 0.04, z], to: [0, ridgeY - 0.05, z], width: 0.1, height: 0.14, bevel: LOD1.on ? 0 : 0.02, color: studC(), up: [0, 0, 1] });
    addBox(mesh, { center: [0, wallTop + 1.35, z], size: [0.12, 2.7, 0.12], bevel: LOD1.on ? 0 : 0.018, color: studC() });
  }
  mark(mesh, 'roof skeleton');

  // scaffold front + ladder, garden beds laid out with timber edging, stacks, kiln foundation ring
  addScaffold(mesh, rnd, { cx: 0.0, cz: halfD + 0.12, halfLen: 1.85, lifts: [1.55, 3.0], depth: 0.82 });
  addLadder(mesh, rnd, { x0: 2.5, z0: halfD + 1.45, x1: 2.25, z1: halfD + 0.9, y1: 3.0, rungs: 8 });
  addTimberStack(mesh, rnd, -2.95, 1.4, { rows: 4, cols: 2, len: 1.9 });
  addBlockStack(mesh, rnd, 2.95, -1.2, { rows: 3, cols: 3, rotY: -5 });
  addHerbBed(mesh, rnd, -1.8, 3.3, { len: 1.3, wid: 0.6, rotY: 8, style: 'empty' });
  addHerbBed(mesh, rnd, 3.0, 0.7, { len: 1.4, wid: 0.6, rotY: 86, style: 'empty' });
  addLathe(mesh, { x: KILN.x, y: 0, z: KILN.z, sides: 12, profile: [[KILN.r + 0.08, 0], [KILN.r + 0.06, 0.3]], colFn: (b, i) => vary(pick(P.stone, rnd()), rnd, 0.1), capTop: true, capBottom: false });
  addPot(mesh, rnd, 0.5, halfD + 0.45, 0.8);
  mark(mesh, 'scaffold+stacks');

  return {
    mesh,
    height: ridgeTop + 0.15,
    colliders: [
      { center: [0, 1.8, -halfD], size: [2 * halfW + 0.5, 3.6, 0.5] },     // back wall (built)
      { center: [halfW, 1.8, -1.0], size: [0.5, 3.6, 2.2] },              // right wall built bay
      { center: [-halfW, 1.8, 0.2], size: [0.5, 3.6, 3.8] },              // left framing
      { center: [-1.22, 1.7, halfD], size: [1.75, 3.4, 0.5] },            // front-left framing
      { center: [1.86, 1.7, halfD], size: [0.48, 3.4, 0.5] },             // front door jamb framing
      { center: [0.0, 1.55, halfD + 0.98], size: [4.1, 3.1, 1.0] },       // front scaffold run
    ],
  };
}

const meta = {
  name: "Herbwife's Hut (healer)",
  kind: 'building',
  region_tag: 'temperate_village',
  pivot: 'ground centre of the 4 x 4 m wall rectangle (wall centre planes x = +-2, z = +-2)',
  door_direction: '+Z',
  footprint: { width: 5.52, depth: 5.64, wall_w: 4.0, wall_d: 4.0, note: 'includes roof overhang (4x4 roof); round kiln, herb beds and pot stand project outside the wall rectangle' },
  door_clearance: { x_min: 0.42, x_max: 1.58, z: 2.0, height: 2.3, note: 'walkable opening on the +Z face, centre x=1.0' },
  extra: { layout: { halfW, halfD, floorY, wallTop: +wallTop.toFixed(2), ridgeTop: +ridgeTop.toFixed(2), roof_kit: L.roofKit, gable_kit: L.gableKit, kiln: KILN } },
};

await emitAsset({ id: ASSET_ID, meta, states: [['under_construction', buildUnderConstruction], ['intact', buildIntact], ['damaged', buildDamaged], ['destroyed', buildDestroyed]], budget: L.budget, generator: 'aether pairs/a2-civic' });
