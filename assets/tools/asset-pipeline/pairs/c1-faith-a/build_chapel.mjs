#!/usr/bin/env node
// build_chapel.mjs - Pair C Wave 1: CHAPEL (small, simple village chapel; 4 swap-in-place states).
// Nave 4 x 6 m (2 x 3 MegaKit bays, Roof_RoundTiles_4x6) with a stone ridge bell-cote (bronze bell,
// small slate cap, gold cross) on the front gable. Budget 15 000 triangles per state.
//
//   node assets/tools/asset-pipeline/pairs/c1-faith-a/build_chapel.mjs [--no-lod] [--stats]
import {
  ColourMesh, P, addBox, addBeam, addBlob, addSpike, addDiamond, addCross, addBell, addRubblePile, addLathe, addStone,
  addLancet, addPew, addAltar, addBanner, addLadder, addScaffoldX, addSiteStacks, addRectPlinth, addSlabRoof, addButtress,
  addKit, addMesh, kitTris, faithKitColor, scorchAt, addAtticShade, addRuinWall, addSlateHeap, clamp01, smooth, pick, vary, hex, mixc, scalec, hash3, rng,
  eulerBasis, vadd, vsub, vmul, vlen, DEG, setLod1, runBuilding, getLod1, addAtticShade as shade,
} from './lib_faith.mjs';

const ASSET_ID = 'chapel';
const halfW = 2.0, halfD = 3.0;
const floorY = 0.30, storey = 3.12;
const wallTop = floorY + storey;               // 3.42
const roofRise = 3.72, ridgeTop = wallTop + roofRise; // 7.14
const roofY = (x) => ridgeTop - ((ridgeTop - (wallTop - 0.52)) / 2.76) * Math.abs(x);
const WALLFACE = 0.105;
const COTE = { z: halfD - 0.35, postX: 0.46, y0: wallTop + 3.05, y1: wallTop + 4.05 };

const WALLS = [
  { name: 'Wall_Plaster_Straight', x: halfW, z: -2, rotY: 90, side: 'right' },
  { name: 'Wall_Plaster_Straight', x: halfW, z: 0, rotY: 90, side: 'right' },
  { name: 'Wall_Plaster_Straight_Base', x: halfW, z: 2, rotY: 90, side: 'right' },
  { name: 'Wall_Plaster_Straight_Base', x: -halfW, z: -2, rotY: -90, side: 'left' },
  { name: 'Wall_Plaster_Straight', x: -halfW, z: 0, rotY: -90, side: 'left' },
  { name: 'Wall_Plaster_Straight', x: -halfW, z: 2, rotY: -90, side: 'left' },
  { name: 'Wall_UnevenBrick_Straight', x: -1, z: -halfD, rotY: 180, side: 'back' },
  { name: 'Wall_Plaster_Straight_Base', x: 1, z: -halfD, rotY: 180, side: 'back' },
  { name: 'Wall_Plaster_Door_Round', x: -1, z: halfD, rotY: 0, side: 'front' },
  { name: 'Wall_Plaster_Straight', x: 1, z: halfD, rotY: 0, side: 'front' },
];

function kitWall(mesh, tint, w, { filter = null, lod = 'full', lodH = null, darken = 0 } = {}) {
  if (getLod1()) {
    if (lod === 'skip') return;
    const c = w.name.includes('UnevenBrick') ? mixc(P.plasterDirty, P.stone[1], 0.5) : P.plasterDirty;
    const h = lodH ?? storey;
    addBox(mesh, { center: [w.x, floorY + h / 2, w.z], size: [1.98, h, 0.44], bevel: 0, color: scalec(mixc(c, P.char, darken * 0.6), 0.92), basis: eulerBasis([0, w.rotY, 0]) });
    return;
  }
  addKit(mesh, w.name, { x: w.x, y: floorY, z: w.z, rotY: w.rotY }, { colorFn: tint, ...(filter ? { filter } : {}) });
}
function kitRoof(mesh, tint, { filter = null, yOff = 0 } = {}) {
  if (getLod1()) { addSlabRoof(mesh, { yRidge: ridgeTop + yOff, yEave: wallTop - 0.52 + yOff, xEave: 2.76, z0: -3.79, z1: 3.79 + 0.3, col: P.slate, colDark: P.slateDark }); return; }
  addKit(mesh, 'Roof_RoundTiles_4x6', { x: 0, y: wallTop + yOff, z: 0 }, { colorFn: tint, ...(filter ? { filter } : {}) });
}
function addGableLod(mesh, z, rotY, col) {
  const b = eulerBasis([0, rotY, 0]);
  const at = (x, y) => [b[0][0] * x + b[0][2] * z + 0, y, b[2][0] * x + b[2][2] * z];
  mesh.tri(at(-halfW, wallTop), at(0, ridgeTop - 0.35), at(halfW, wallTop), col);
}
function addDoor(mesh, tint, { open = 0 } = {}) {
  const bx = -1, bz = halfD;
  if (getLod1()) {
    addBox(mesh, { center: [bx, floorY + 1.28, bz + 0.05], size: [1.5, 2.55, 0.22], bevel: 0, color: P.stone[2] });
    addBox(mesh, { center: [bx, floorY + 1.16, bz + 0.12], size: [1.06, 2.28, 0.1], bevel: 0, color: P.timberDark });
    return;
  }
  addKit(mesh, 'DoorFrame_Round_WoodDark', { x: bx, y: floorY, z: bz }, { colorFn: tint });
  if (!open) { addKit(mesh, 'Door_4_Round', { x: bx - 0.555, y: floorY + 0.01, z: bz + 0.01 }, { colorFn: tint }); return; }
  const hingeX = bx - 0.56, pivotZ = bz + 0.08, ang = open * DEG, c = Math.cos(ang), s = Math.sin(ang);
  for (const t of kitTris('Door_4_Round')) {
    const [a, b, cc] = t.p.map((p) => [hingeX + p[0] * c + p[2] * s, floorY + 0.02 + p[1], pivotZ - p[0] * s + p[2] * c]);
    mesh.tri(a, b, cc, tint(t.c, t.mat, vmul(vadd(vadd(a, b), cc), 1 / 3)));
  }
}
function addSteps(mesh, rnd) {
  addBox(mesh, { center: [-1, floorY - 0.02, halfD + 0.07], size: [1.55, 0.15, 0.4], bevel: 0.035, color: vary(P.stone[2], rnd, 0.05) });
  addBox(mesh, { center: [-1, floorY - 0.14, halfD + 0.36], size: [1.8, 0.16, 0.32], bevel: 0.035, color: vary(P.step, rnd, 0.05) });
  addBox(mesh, { center: [-1, floorY - 0.28, halfD + 0.64], size: [2.05, 0.16, 0.32], bevel: 0.035, color: vary(P.stone[1], rnd, 0.05) });
}
/** Stone ridge bell-cote: saddle, tall posts, pointed arch, slate gable cap, big bronze bell, gold cross. */
function addBellCote(mesh, rnd, { bell = true, lean = 0, skip = false } = {}) {
  if (skip) return;
  const z = COTE.z, y0 = COTE.y0, y1 = COTE.y1;
  // posts raised clear of the gable apex so the bell reads from the front; fixed height stays < 10 m
  const px = 0.58, yb = y1 + 0.78;
  const st = mixc(P.stone[2], P.stone[0], 0.5);
  // saddle block straddling the ridge + base step
  addBox(mesh, { center: [0, y0 - 0.28, z], size: [1.42, 0.6, 0.74], bevel: 0.04, color: vary(st, rnd, 0.05), edgeColor: scalec(st, 1.15) });
  addBox(mesh, { center: [0, y0 + 0.06, z], size: [1.28, 0.16, 0.62], bevel: 0.035, color: vary(P.stone[2], rnd, 0.05), edgeColor: P.stoneLight });
  for (const sx of [-1, 1]) {
    addBox(mesh, { center: [sx * px, (y0 + yb) / 2 + 0.04, z], size: [0.3, yb - y0, 0.46], bevel: 0.04, color: vary(st, rnd, 0.06), edgeColor: scalec(st, 1.15), basis: eulerBasis([0, 0, lean * sx]) });
    if (!getLod1()) addBox(mesh, { center: [sx * px, yb - 0.38, z], size: [0.4, 0.13, 0.54], bevel: 0.03, color: vary(P.stoneLight, rnd, 0.05), edgeColor: P.stoneLight, basis: eulerBasis([0, 0, lean * sx]) });
  }
  // lintel + small pointed braces under it
  addBox(mesh, { center: [0, yb + 0.13, z], size: [px * 2 + 0.5, 0.26, 0.58], bevel: 0.04, color: vary(st, rnd, 0.05), edgeColor: P.stoneLight });
  if (!getLod1()) {
    for (const sx of [-1, 1]) addBeam(mesh, { from: [sx * (px - 0.05), yb - 0.32, z], to: [sx * 0.12, yb + 0.0, z], width: 0.14, height: 0.24, bevel: 0.02, color: vary(mixc(P.stone[2], P.stoneLight, 0.35), rnd, 0.06), up: [0, 0, 1] });
    // slate gable cap
    addBox(mesh, { center: [0.34, yb + 0.44, z], size: [0.98, 0.1, 0.82], bevel: 0.025, color: P.slate, edgeColor: P.slateLight, basis: eulerBasis([0, 0, -42]) });
    addBox(mesh, { center: [-0.34, yb + 0.44, z], size: [0.98, 0.1, 0.82], bevel: 0.025, color: P.slateDark, edgeColor: P.slate, basis: eulerBasis([0, 0, 42]) });
    addBox(mesh, { center: [0, yb + 0.78, z], size: [0.14, 0.16, 0.88], bevel: 0.035, color: P.slateDark });
  } else {
    addBox(mesh, { center: [0, yb + 0.42, z], size: [1.3, 0.3, 0.8], bevel: 0, color: P.slate });
  }
  // bronze bell hanging from a timber headstock between the posts
  if (bell) {
    if (!getLod1()) addBox(mesh, { center: [0, yb - 0.02, z], size: [px * 2 - 0.2, 0.14, 0.26], bevel: 0.03, color: P.timberDark });
    addBell(mesh, { x: 0, y: yb - 0.03, z, s: 0.86, tilt: [0, 0, lean * 2] });
  }
  // gold cross on the apex
  addCross(mesh, { x: 0, y: yb + 0.86, z, h: 0.62, w: 0.34, thick: 0.075, rot: [0, 0, lean * 2], color: P.gold, edgeColor: P.goldLight });
}
function addRoofTrim(mesh, rnd, { burnZ = null, moss = true } = {}) {
  if (getLod1()) return;
  const z0 = -halfD - 0.62, z1 = halfD + 0.62, n = 7, len = (z1 - z0) / n;
  for (let i = 0; i < n; i += 1) {
    const z = z0 + (i + 0.5) * len;
    if (burnZ !== null && Math.abs(z - burnZ) < 0.75) continue;
    const c = vary(i % 2 ? P.slateDark : mixc(P.slate, P.slateDark, 0.35), rnd, 0.08);
    addBox(mesh, { center: [0, ridgeTop, z], size: [0.34, 0.16, len + 0.03], bevel: 0.045, color: c, edgeColor: scalec(c, 1.2), basis: eulerBasis([0, 0, (rnd() - 0.5) * 1.5]) });
  }
  // front + back bargeboards with gold finials
  for (const sz of [-1, 1]) {
    const zB = sz * (halfD + 0.68);
    for (const sx of [-1, 1]) {
      let col = vary(P.timberDark, rnd, 0.05);
      if (burnZ !== null) col = mixc(col, P.char, clamp01(1 - Math.abs(zB - burnZ) / 1.5));
      addBeam(mesh, { from: [0, ridgeTop - 0.06, zB], to: [sx * 2.62, wallTop - 0.44, zB], width: 0.1, height: 0.2, bevel: 0.02, color: col, up: [0, 0, 1] });
    }
    const burnt = burnZ !== null && Math.abs(zB - burnZ) < 1.6;
    addBox(mesh, { center: [0, ridgeTop + 0.1, zB], size: [0.16, 0.36, 0.13], bevel: 0.03, color: P.timberDark });
    // tall finial only on the rear bargeboard; the front one would cross the raised bell-cote
    if (sz < 0) addSpike(mesh, { at: [0, ridgeTop + 0.26, zB], dir: [0, 1, 0], len: 0.4, r: 0.08, sides: 6, color: burnt ? P.charMid : P.gold, tipColor: burnt ? P.char : P.goldLight });
    else if (!getLod1()) addDiamond(mesh, [0, ridgeTop + 0.34, zB], 0.09, P.goldLight, 1.0);
  }
  if (moss) {
    for (const [x, z, r] of [[-1.75, -1.6, 0.34], [-1.35, 1.1, 0.24], [1.9, -0.4, 0.28]]) {
      if (burnZ !== null && Math.abs(z - burnZ) < 1.2 && x > 0.2) continue;
      const y = roofY(x) + 0.06, c = vary(rnd() < 0.5 ? P.moss : P.slateMoss, rnd, 0.14);
      addBlob(mesh, { center: [x, y, z], radii: [r, 0.045, r * (0.7 + rnd() * 0.4)], seg: 8, rings: 3, color: c, colorFn: (p, n) => scalec(c, 0.85 + 0.3 * clamp01((p[1] - y) / 0.08 + 0.5)), rot: [0, rnd() * 90, (x < 0 ? 1 : -1) * 56] });
    }
  }
}
function addLancets(mesh, { broken = 0, glow = 1 } = {}) {
  const by = floorY + 0.98, bh = 1.92, bw = 0.78;
  for (const sx of [-1, 1]) {
    const rotY = sx > 0 ? 90 : -90;
    for (let i = 0; i < 3; i += 1) {
      const z = -2 + i * 2;
      const br = broken > 0 && sx < 0 ? (i === 2 ? 0.6 : i === 1 ? 0.25 : 0) : broken > 0 && sx > 0 ? (i === 0 ? 0.45 : 0) : 0;
      addLancet(mesh, { x: sx * (halfW + WALLFACE), y: by, z, rotY, w: bw, h: bh, rows: 3, cols: 2, broken: br, glow, seed: 110 + i * 3 + (sx > 0 ? 9 : 0) });
    }
  }
  for (const [x, seed] of [[-1, 141], [1, 147]]) addLancet(mesh, { x, y: by, z: -(halfD + WALLFACE), rotY: 180, w: bw, h: bh, rows: 3, cols: 2, broken: broken * 0.8, glow, seed });
  addLancet(mesh, { x: 1, y: by, z: halfD + WALLFACE, rotY: 0, w: bw, h: bh, rows: 3, cols: 2, broken: broken > 0 ? 0.5 : 0, glow, seed: 151 });
}
function addButtresses(mesh, rnd, { darken = 0 } = {}) {
  for (const sx of [-1, 1]) for (const z of [-1.0, 1.0]) addButtress(mesh, rnd, { x: sx * (halfW + 0.02), z, sx, sz: 0, h: 2.05, w: 0.44, d: 0.38, darken });
}
function addFloor(mesh, { skip = null, darken = 0, soot = 0 } = {}) {
  for (const tx of [-1, 1]) for (const tz of [-2, 0, 2]) {
    if (skip && skip(tx, tz)) continue;
    addKit(mesh, 'Floor_Brick', { x: tx, y: floorY + 0.004, z: tz }, { colorFn: (col) => mixc(mixc(scalec(col, 0.66 - darken * 0.28), P.stoneDark, 0.36), P.char, soot) });
  }
}
function addLantern(mesh, x, y, z) {
  if (getLod1()) return;
  addBeam(mesh, { from: [x, y + 0.26, z], to: [x, y + 0.26, z + 0.32], width: 0.045, height: 0.045, bevel: 0.01, color: P.iron });
  addBeam(mesh, { from: [x, y + 0.28, z + 0.3], to: [x, y + 0.06, z + 0.3], width: 0.03, height: 0.03, bevel: 0.008, color: P.iron });
  addBox(mesh, { center: [x, y - 0.05, z + 0.3], size: [0.13, 0.22, 0.13], bevel: 0.015, color: P.glassGlow, edgeColor: P.flameCore });
  addBox(mesh, { center: [x, y + 0.085, z + 0.3], size: [0.19, 0.045, 0.19], bevel: 0.014, color: P.iron });
  addBox(mesh, { center: [x, y - 0.185, z + 0.3], size: [0.17, 0.04, 0.17], bevel: 0.012, color: P.iron });
  addSpike(mesh, { at: [x, y + 0.10, z + 0.3], dir: [0, 1, 0], len: 0.1, r: 0.11, sides: 4, color: P.iron, phase: Math.PI / 4 });
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
function buildIntact() {
  const mesh = new ColourMesh(); const rnd = rng(2101); const tint = faithKitColor();
  const K = (name, place, extra = {}) => addKit(mesh, name, place, { colorFn: tint, ...extra });
  addFloor(mesh);
  for (const w of WALLS) kitWall(mesh, tint, w);
  kitRoof(mesh, tint);
  if (getLod1()) { addGableLod(mesh, halfD, 0, P.plasterDirty); addGableLod(mesh, -halfD, 180, scalec(P.plasterDirty, 0.92)); }
  else { K('Roof_Front_Brick4', { x: 0, y: wallTop, z: halfD }); K('Roof_Front_Brick4', { x: 0, y: wallTop, z: -halfD, rotY: 180 }); }
  addRoofTrim(mesh, rnd);
  addRectPlinth(mesh, rnd, { x0: -halfW - 0.06, x1: halfW + 0.06, z0: -halfD - 0.06, z1: halfD + 0.06, h: floorY, skip: (side, along) => side === 'front' && along > -1.75 && along < -0.25, gapMask: (side, along) => side === 'front' && (along === null || (along > -1.8 && along < -0.2)), blockW: 0.8 });
  addLancets(mesh);
  addButtresses(mesh, rnd);
  addSteps(mesh, rnd);
  addDoor(mesh, tint);
  addBellCote(mesh, rnd);
  addLantern(mesh, 1.62, floorY + 1.95, halfD + 0.02);
  // flower box under the front lancet
  if (!getLod1()) {
    addBox(mesh, { center: [1, floorY + 0.86, halfD + 0.26], size: [1.0, 0.2, 0.24], bevel: 0.026, color: vary(P.timber, rnd, 0.05) });
    for (let i = 0; i < 3; i += 1) {
      const c = vary(i % 2 ? P.leaf : P.leafLight, rnd, 0.12);
      addBlob(mesh, { center: [0.7 + i * 0.3, floorY + 1.06 + rnd() * 0.04, halfD + 0.27], radii: [0.13, 0.12, 0.12], seg: 6, rings: 3, color: c, colorFn: (p, n) => scalec(c, 0.8 + 0.35 * clamp01(n[1] * 0.5 + 0.5)) });
      addDiamond(mesh, [0.7 + i * 0.3, floorY + 1.19 + rnd() * 0.04, halfD + 0.28], 0.04, pick([P.clothWhite, P.goldLight, P.cloth], rnd()));
    }
  }
  // interior: 2 pews + small altar
  addPew(mesh, rnd, { x: -0.72, z: -0.1, rotY: 180, len: 1.55 });
  addPew(mesh, rnd, { x: 0.78, z: -0.1, rotY: 180, len: 1.55 });
  addAltar(mesh, rnd, { x: 0.1, z: -2.15, rotY: 0, y: floorY });
  // exterior clutter
  if (!getLod1()) {
    // barrel + wood pile + pot + a small stone way-cross
    const r = 0.28, h = 0.7, stave = [0.86, 1.0, 1.06, 1.0, 0.88];
    addLathe(mesh, { x: -2.72, y: 0, z: 1.7, sides: 12, profile: stave.map((k, i) => [r * k, [0, 0.15, 0.35, 0.55, 0.7][i] * (h / 0.7)]), colFn: (band, i) => (band < 0 ? P.timberDark : i % 2 ? vary(P.timber, rnd, 0.08) : vary(scalec(P.timber, 0.86), rnd, 0.08)) });
    for (const [hy, hr] of [[0.16, r * 1.01], [0.53, r * 1.03]]) addLathe(mesh, { x: -2.72, y: hy, z: 1.7, sides: 12, profile: [[hr + 0.012, 0], [hr + 0.012, 0.045]], colFn: (b, i) => (i % 2 ? P.iron : P.ironLight), capTop: false, capBottom: false });
    for (let i = 0; i < 6; i += 1) {
      const row = Math.floor(i / 3), k = i % 3;
      addLathe(mesh, { x: 2.72, y: 0.07 + row * 0.135, z: -1.5 + k * 0.0 + row * 0.15, sides: 6, profile: [[0.0, 0], [0.075, 0], [0.075, 0.64], [0.0, 0.64]], colFn: (b, s) => (s % 2 ? vary(P.timberDark, rnd, 0.1) : vary(P.timber, rnd, 0.1)), capTop: false, capBottom: false });
    }
    addLathe(mesh, { x: 1.72, y: 0, z: 3.72, sides: 8, profile: [[0.08, 0], [0.13, 0.09], [0.16, 0.2], [0.13, 0.26], [0.1, 0.27], [0.09, 0.22]], colFn: (b, i) => (b < 0 ? P.clayDark : i % 2 ? P.clay : scalec(P.clay, 0.86)) });
    addStone(mesh, rnd, { center: [-3.1, 0.14, 2.9], size: [0.5, 0.28, 0.5] });
    addCross(mesh, { x: -3.1, y: 0.28, z: 2.9, h: 1.15, w: 0.62, thick: 0.16, color: P.stone[2], edgeColor: P.stoneLight, boss: false });
  }
  return {
    mesh,
    colliders: [
      { center: [halfW + 0.05, 2.6, 0], size: [0.5, 5.2, 6.4] },       // right wall
      { center: [-halfW - 0.05, 2.6, 0], size: [0.5, 5.2, 6.4] },      // left wall
      { center: [0, 2.6, -halfD - 0.05], size: [4.4, 5.2, 0.5] },      // back wall
      { center: [-2.1, 2.6, halfD + 0.05], size: [0.8, 5.2, 0.5] },   // front wall left of door
      { center: [1.1, 2.6, halfD + 0.05], size: [2.8, 5.2, 0.5] },    // front wall right of door
      { center: [0.1, 1.1, -2.25], size: [1.1, 2.2, 0.7] },            // altar (reaches ground)
    ],
  };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
function buildDamaged() {
  const mesh = new ColourMesh(); const rnd = rng(2202);
  const hole = [1.05, wallTop + 1.75, -1.15];
  const breach = [halfW + 0.05, floorY + 1.25, 0.0];
  const tint = faithKitColor((col, mat, c) => {
    let out = col;
    out = scorchAt(hole, 1.9, 1)(out, mat, c);
    out = scorchAt(breach, 1.6, 0.9)(out, mat, c);
    if (mat === 'MI_RoundTiles' && vlen(vsub(c, hole)) < 2.2) out = mixc(out, P.soot, 0.3);
    return out;
  });
  const holeTest = (c) => {
    const dx = (c[0] - hole[0]) / 1.0, dz = (c[2] - hole[2]) / 1.3, dy = (c[1] - hole[1]) / 0.85;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) + (hash3(c[0] * 2.1, c[1] * 2.1, c[2] * 2.1) - 0.5) * 0.5 < 1.0;
  };
  const K = (name, place, extra = {}) => addKit(mesh, name, place, { colorFn: tint, ...extra });
  addFloor(mesh);
  for (const w of WALLS) {
    if (w.side === 'right' && w.z === 0) kitWall(mesh, tint, w, { filter: (c) => c[1] < floorY + 0.55 + 0.66 * hash3(c[2] * 4.1, 1.3, 2.2), lod: 'skip' });
    else kitWall(mesh, tint, w);
  }
  kitRoof(mesh, tint, { filter: (c) => !holeTest(c) });
  if (getLod1()) { addGableLod(mesh, halfD, 0, P.plasterDirty); addGableLod(mesh, -halfD, 180, scalec(P.plasterDirty, 0.92)); }
  else {
    K('Roof_Front_Brick4', { x: 0, y: wallTop, z: halfD });
    K('Roof_Front_Brick4', { x: 0, y: wallTop, z: -halfD, rotY: 180 }, { filter: (c) => !(c[0] > 0.2 && c[0] < 1.9 && c[1] > wallTop + 1.5 && c[2] < -2.75) });
  }
  addAtticShade(mesh, { x0: -halfW + 0.1, x1: halfW - 0.1, z0: -halfD + 0.1, z1: halfD - 0.1, y: wallTop + 0.08, col: hex('#1f1814') });
  if (getLod1()) {
    const cSlope = (ridgeTop - (wallTop - 0.52)) / 2.76;
    addBox(mesh, { center: [1.05, roofY(1.05) + 0.09, -1.15], size: [1.45, 0.06, 1.85], bevel: 0, color: mixc(P.soot, P.char, 0.4), basis: eulerBasis([0, 0, -Math.atan(cSlope) / DEG]) });
  }
  addRoofTrim(mesh, rnd, { burnZ: -1.15, moss: false });
  addRectPlinth(mesh, rnd, { x0: -halfW - 0.06, x1: halfW + 0.06, z0: -halfD - 0.06, z1: halfD + 0.06, h: floorY, skip: (side, along) => (side === 'front' && along > -1.75 && along < -0.25) || (side === 'right' && Math.abs(along) < 0.45), gapMask: (side, along) => side === 'front' && (along === null || (along > -1.8 && along < -0.2)), blockW: 0.8, darken: 0.12 });
  addLancets(mesh, { broken: 0.5, glow: 0.6 });
  addButtresses(mesh, rnd, { darken: 0.15 });
  addSteps(mesh, rnd);
  addDoor(mesh, tint, { open: -44 });
  addBellCote(mesh, rnd, { lean: 3 });
  addLantern(mesh, 1.62, floorY + 1.95, halfD + 0.02);
  if (!getLod1()) {
    const burn = (p) => mixc(vary(P.timberDark, rnd, 0.06), P.char, 0.7 + 0.25 * clamp01(vlen(vsub(p, hole)) / 1.2));
    for (const [z, reach] of [[-1.95, 1.7], [-1.35, 1.0], [-0.65, 1.65]]) {
      const yEnd = roofY(reach) - 0.14;
      addBeam(mesh, { from: [0.08, ridgeTop - 0.18, z], to: [reach, yEnd, z], width: 0.11, height: 0.15, bevel: 0.02, color: burn([reach, yEnd, z]) });
      addSpike(mesh, { at: [reach, yEnd, z], dir: [0.9, -0.5, 0.05], len: 0.26, r: 0.055, sides: 4, color: P.charMid });
    }
    for (const [z, xEnd] of [[-1.7, -1.3], [-0.8, -1.55]]) addBeam(mesh, { from: [-0.08, ridgeTop - 0.18, z], to: [xEnd, roofY(xEnd) - 0.14, z], width: 0.11, height: 0.15, bevel: 0.02, color: burn([xEnd, roofY(xEnd), z]) });
    // wall breach on the right bay z=0: broken studs + plaster chunk
    for (const [bz, h, tilt] of [[-0.72, 1.95, -0.05], [0.0, 1.4, 0.06], [0.66, 1.05, -0.04]]) {
      addBeam(mesh, { from: [halfW + 0.02, floorY + 0.18, bz], to: [halfW + 0.06 + tilt, floorY + 0.18 + h, bz + tilt * 1.2], width: 0.11, height: 0.15, bevel: 0.018, color: mixc(P.timberDark, P.char, 0.45) });
      addSpike(mesh, { at: [halfW + 0.06 + tilt, floorY + 0.18 + h, bz + tilt * 1.2], dir: [0.08, 1, -tilt * 2], len: 0.16, r: 0.05, sides: 4, color: P.charMid });
    }
    addBox(mesh, { center: [halfW + 0.1, floorY + 0.48, 0], size: [0.15, 0.2, 0.4], bevel: 0.028, color: mixc(P.plasterDirty, P.char, 0.35), basis: eulerBasis([0, 0, 13]) });
    addBeam(mesh, { from: [0.9, floorY + 0.15, 0.5], to: [2.0, floorY + 1.2, -0.5], width: 0.13, height: 0.16, bevel: 0.022, color: mixc(P.timberDark, P.char, 0.6) });
  }
  addRubblePile(mesh, rnd, { cx: 2.72, cz: 0.0, rx: 0.62, rz: 0.95, count: 10, yMax: 0.38, big: 0.28, small: 0.11, darken: 0.45, tiles: 0 });
  addRubblePile(mesh, rnd, { cx: 1.65, cz: -2.4, rx: 0.75, rz: 0.6, count: 8, yMax: 0.26, big: 0.24, small: 0.1, darken: 0.45, tiles: 9 });
  // one toppled pew + altar
  addPew(mesh, rnd, { x: -0.72, z: -0.1, rotY: 176, len: 1.55 });
  addAltar(mesh, rnd, { x: 0.1, z: -2.15, rotY: 0, y: floorY });
  // scorched front banner scrap on the facade
  addBanner(mesh, { x: -1.72, y: 3.05, z: halfD + 0.2, rotY: 0, w: 0.42, h: 1.2, col: mixc(P.clothBlue, P.soot, 0.3), trim: P.clothGold, emblem: false });
  return {
    mesh,
    colliders: [
      { center: [halfW + 0.05, 2.6, -1.65], size: [0.5, 5.2, 3.1] },
      { center: [halfW + 0.05, 2.6, 1.65], size: [0.5, 5.2, 3.1] },
      { center: [halfW + 0.1, 0.85, 0.0], size: [0.72, 1.7, 1.9] },    // breached bay low stub
      { center: [-halfW - 0.05, 2.6, 0], size: [0.5, 5.2, 6.4] },
      { center: [0, 2.6, -halfD - 0.05], size: [4.4, 5.2, 0.5] },
      { center: [-2.1, 2.6, halfD + 0.05], size: [0.8, 5.2, 0.5] },
      { center: [1.1, 2.6, halfD + 0.05], size: [2.8, 5.2, 0.5] },
      { center: [0.1, 1.1, -2.25], size: [1.1, 2.2, 0.7] },
    ],
  };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
function buildDestroyed() {
  const mesh = new ColourMesh(); const rnd = rng(2303);
  // ragged surviving ruin walls (masonry stubs, no filtered kit triangles -> no cream sails)
  if (getLod1()) {
    const sc = mixc(P.stone[1], P.char, 0.55);
    addBox(mesh, { center: [0, 0.75, -3.0], size: [3.9, 1.45, 0.44], bevel: 0, color: sc });
    addBox(mesh, { center: [-1.95, 0.5, -1.8], size: [0.42, 1.0, 2.4], bevel: 0, color: scalec(sc, 0.92) });
    addBox(mesh, { center: [1.95, 0.4, 0.8], size: [0.42, 0.8, 1.8], bevel: 0, color: scalec(sc, 0.88) });
    addBox(mesh, { center: [-0.35, 0.4, -0.4], size: [2.1, 1.4, 2.7], bevel: 0, color: P.slateDark, basis: eulerBasis([12, -22, 22]) });
    addBox(mesh, { center: [1.1, 0.25, 1.3], size: [1.2, 0.7, 1.5], bevel: 0, color: scalec(P.slateDark, 0.9), basis: eulerBasis([8, 36, 16]) });
  } else {
    addRuinWall(mesh, rnd, { x0: -2.0, x1: 2.0, z0: -3.0, z1: -3.0, hMin: 0.6, hMax: 1.95, wallT: 0.44, darken: 0.45, seed: 2.3, blockL: 0.68, courseH: 0.36 });
    addRuinWall(mesh, rnd, { x0: -2.0, x1: -2.0, z0: -2.9, z1: -0.5, hMin: 0.45, hMax: 1.5, wallT: 0.44, darken: 0.42, seed: 6.1, blockL: 0.68, courseH: 0.36 });
    addRuinWall(mesh, rnd, { x0: 2.0, x1: 2.0, z0: -0.2, z1: 1.8, hMin: 0.35, hMax: 0.95, wallT: 0.44, darken: 0.5, seed: 4.4, blockL: 0.68, courseH: 0.36 });
    addRuinWall(mesh, rnd, { x0: 0.15, x1: 2.0, z0: 3.0, z1: 3.0, hMin: 0.3, hMax: 0.7, wallT: 0.44, darken: 0.52, seed: 8.2, blockL: 0.68, courseH: 0.36 });
    // charred studs left standing in the wall breaks
    const charCol = () => mixc(vary(P.timberDark, rnd, 0.06), P.char, 0.78);
    for (const [x, z, h, lean, lz] of [[-1.96, -0.35, 1.42, 4, -2.5], [-1.86, -2.85, 1.55, -3, 3], [0.08, 2.96, 1.0, -4, -2.5]]) {
      addBox(mesh, { center: [x, floorY + h / 2, z], size: [0.25, h, 0.25], bevel: 0.03, color: charCol(), basis: eulerBasis([lean, 0, lz]) });
      addSpike(mesh, { at: [x, floorY + h, z], dir: [lean * 0.02, 1, -lz * 0.02], len: 0.26, r: 0.085, sides: 5, color: P.charMid, phase: rnd() });
    }
  }
  addFloor(mesh, { skip: (x, z) => x > -0.5 || z > -1.5, darken: 0.5, soot: 0.35 });
  // collapsed roof remnants: overlapping slate sheets lying over the rubble
  addSlateHeap(mesh, rnd, { cx: -0.25, cz: -0.5, w: 2.5, d: 2.85, yaw: -20, rise: 1.08, yLow: 0.12, rows: getLod1() ? 2 : 6, cols: getLod1() ? 2 : 6, seed: 31, soot: 0.42 });
  addSlateHeap(mesh, rnd, { cx: 1.15, cz: 1.35, w: 1.35, d: 1.65, yaw: 34, rise: 0.55, yLow: 0.09, rows: getLod1() ? 2 : 5, cols: getLod1() ? 2 : 5, seed: 43, soot: 0.48 });
  // fallen bell-cote: bell on its side by the front steps, slate cap slabs, cross, saddle/post blocks
  addBell(mesh, { x: 1.35, y: 0.5, z: 3.75, s: 0.78, tilt: [80, 0, 20] });
  addBox(mesh, { center: [0.25, 0.12, 4.05], size: [0.9, 0.1, 0.6], bevel: 0.03, color: P.slate, basis: eulerBasis([8, 34, 6]) });
  addBox(mesh, { center: [2.25, 0.1, 3.2], size: [0.82, 0.1, 0.56], bevel: 0.03, color: P.slateDark, basis: eulerBasis([-6, -28, 5]) });
  addCross(mesh, { x: -1.75, y: 0.2, z: 3.55, h: 1.1, w: 0.56, thick: 0.1, color: P.gold, edgeColor: P.goldLight, rot: [84, 40, 0] });
  if (!getLod1()) {
    addStone(mesh, rnd, { center: [0.45, 0.2, 3.72], size: [0.82, 0.32, 0.5], rotY: 24, tiltX: 12, tiltZ: -18, darken: 0.35, bevel: 0.035 });
    addStone(mesh, rnd, { center: [-0.5, 0.16, 4.0], size: [0.56, 0.28, 0.4], rotY: -32, tiltX: -8, tiltZ: 10, darken: 0.4, bevel: 0.03 });
    // charred timbers + diagonals
    const charCol2 = () => mixc(vary(P.timberDark, rnd, 0.06), P.char, 0.78);
    for (const [a, b] of [[[-1.55, 0.22, 1.2], [1.25, 0.62, -0.75]], [[-1.0, 0.25, -1.5], [-0.1, 1.15, -0.35]], [[0.55, 0.2, 0.35], [1.55, 0.85, -0.75]], [[-0.35, 0.2, 1.75], [0.95, 0.7, 0.75]]]) addBeam(mesh, { from: a, to: b, width: 0.14, height: 0.17, bevel: 0.024, color: charCol2() });
    const [lx, lh] = [-1.7, 1.55];
    addBeam(mesh, { from: [lx, 0.2, 0.35], to: [lx - 0.4, lh, 0.05], width: 0.14, height: 0.16, bevel: 0.022, color: charCol2() });
    addSpike(mesh, { at: [lx - 0.4, lh, 0.05], dir: [-0.24, 1, -0.18], len: 0.26, r: 0.065, sides: 5, color: P.charMid, phase: rnd() });
  }
  addRectPlinth(mesh, rnd, {
    x0: -halfW - 0.06, x1: halfW + 0.06, z0: -halfD - 0.06, z1: halfD + 0.06, h: floorY, darken: 0.28, blockW: 0.8,
    gapMask: (side, along) => {
      if (along === null) return side === 'right' || side === 'front';
      const n = hash3(along * 2.3 + side.length * 7, 3.1, 4.2);
      if (side === 'right') return along < 1.2 || n > 0.35;
      if (side === 'front') return along > -0.3 || (along > -1.5 && n > 0.5);
      if (side === 'left') return along > -1.2 && n > 0.66;
      return n > 0.85;
    },
  });
  addRubblePile(mesh, rnd, { cx: 0.15, cz: -0.5, rx: 1.75, rz: 2.1, count: 26, yMax: 0.95, big: 0.42, small: 0.14, darken: 0.5, tiles: 12 });
  addRubblePile(mesh, rnd, { cx: 2.35, cz: 0.35, rx: 0.7, rz: 1.2, count: 11, yMax: 0.38, big: 0.3, small: 0.11, darken: 0.45, tiles: 8 });
  addRubblePile(mesh, rnd, { cx: -0.35, cz: 3.55, rx: 1.25, rz: 0.7, count: 10, yMax: 0.3, big: 0.3, small: 0.12, darken: 0.5, tiles: 5 });
  addRubblePile(mesh, rnd, { cx: 1.25, cz: 1.45, rx: 0.9, rz: 0.9, count: 9, yMax: 0.32, big: 0.28, small: 0.11, darken: 0.48, tiles: 5 });
  return {
    mesh,
    colliders: [
      { center: [0.15, 0.65, -0.55], size: [3.4, 1.3, 4.2] },       // collapsed roof + rubble mound
      { center: [0.0, 0.6, -halfD], size: [4.3, 1.2, 0.6] },       // back wall stub
      { center: [-halfW, 0.6, -2.0], size: [0.65, 1.2, 2.2] },     // left wall stub
      { center: [-0.35, 0.4, 3.55], size: [2.7, 0.8, 1.1] },       // fallen bell-cote + rubble at the front
    ],
  };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
function buildUnderConstruction() {
  const mesh = new ColourMesh(); const rnd = rng(2404);
  const tint = faithKitColor((col, mat, c) => { const ao = 0.86 + 0.14 * smooth(0, 0.8, c[1]); return scalec(col, ao * (1.04 + 0.06 * hash3(c[0], c[1], c[2]))); });
  addRectPlinth(mesh, rnd, { x0: -halfW - 0.06, x1: halfW + 0.06, z0: -halfD - 0.06, z1: halfD + 0.06, h: floorY, skip: (side, along) => side === 'front' && along > -1.75 && along < -0.25, gapMask: (side, along) => side === 'front' && (along === null || (along > -1.8 && along < -0.2)), blockW: 0.8 });
  addSteps(mesh, rnd);
  // joists + partial boards
  const joistC = () => vary(P.timberLight, rnd, 0.07);
  for (let i = 0; i < 4; i += 1) addBeam(mesh, { from: [-halfW - 0.05, floorY - 0.07, -2.25 + i * 1.5], to: [halfW + 0.05, floorY - 0.07, -2.25 + i * 1.5], width: 0.13, height: 0.18, bevel: 0.02, color: joistC() });
  for (const [a, b] of [[[-halfW, -halfD], [-halfW, halfD]], [[halfW, -halfD], [halfW, halfD]], [[-halfW, halfD], [halfW, halfD]], [[-halfW, -halfD], [halfW, -halfD]]]) addBeam(mesh, { from: [a[0], floorY + 0.05, a[1]], to: [b[0], floorY + 0.05, b[1]], width: 0.16, height: 0.18, bevel: 0.022, color: joistC() });
  if (!getLod1()) for (let i = 0; i < 7; i += 1) {
    const z = -2.75 + i * 0.34;
    addBox(mesh, { center: [-0.95, floorY + 0.085, z], size: [1.85, 0.05, 0.32], bevel: 0.014, color: vary(i % 2 ? P.plankPale : P.timberLight, rnd, 0.07), basis: eulerBasis([0, (rnd() - 0.5) * 0.8, 0]) });
  }
  // built bays: back 2 + left rear 1; open bays get timber stud frame
  for (const w of WALLS) {
    const built = w.side === 'back' || (w.side === 'left' && w.z === -2);
    if (built) kitWall(mesh, tint, w);
  }
  const studC = () => vary(P.timberLight, rnd, 0.06);
  const plateY = wallTop - 0.08;
  for (const [x, z] of [[-halfW, -1], [-halfW, 1], [-halfW, halfD], [halfW, -2], [halfW, 0], [halfW, 2], [halfW, halfD], [0, halfD], [-1.0, -halfD], [1.0, -halfD], [-1.0, halfD], [1.0, halfD]]) {
    addBox(mesh, { center: [x, floorY + storey / 2, z], size: [0.18, storey, 0.18], bevel: 0.024, color: studC() });
  }
  for (const [a, b] of [[[-halfW, -halfD], [-halfW, halfD]], [[halfW, -halfD], [halfW, halfD]], [[-halfW, halfD], [halfW, halfD]], [[-halfW, -halfD], [halfW, -halfD]]]) {
    addBeam(mesh, { from: [a[0], plateY, a[1]], to: [b[0], plateY, b[1]], width: 0.17, height: 0.19, bevel: 0.022, color: studC() });
    addBeam(mesh, { from: [a[0], floorY + 1.5, a[1]], to: [b[0], floorY + 1.5, b[1]], width: 0.11, height: 0.13, bevel: 0.016, color: studC() });
  }
  if (!getLod1()) {
    addBeam(mesh, { from: [-halfW, floorY + 0.15, 0.95], to: [-halfW, wallTop - 0.2, -0.95], width: 0.1, height: 0.12, bevel: 0.016, color: studC(), up: [1, 0, 0] });
    addBeam(mesh, { from: [halfW, floorY + 0.15, -1.95], to: [halfW, wallTop - 0.2, 0.0], width: 0.1, height: 0.12, bevel: 0.016, color: studC(), up: [1, 0, 0] });
  }
  // roof skeleton + back-left tiled patch
  const ridgeY = ridgeTop - 0.2, xEave = 2.66, yEave = wallTop - 0.46;
  const slopeY = (x) => ridgeY + (yEave - ridgeY) * (Math.abs(x) / xEave);
  if (getLod1()) {
    addBox(mesh, { center: [0, ridgeY, 0], size: [0.18, 0.22, 6.9], bevel: 0, color: P.timber });
    addSlabRoof(mesh, { yRidge: ridgeY + 0.1, yEave: yEave + 0.1, xEave, z0: -3.7, z1: -0.9, col: P.slate, colDark: P.slateDark });
    for (const z of [-3.3, -1.8, -0.2, 1.4, 2.9]) for (const sx of [-1, 1]) addBox(mesh, { center: [sx * xEave * 0.5, (ridgeY + yEave) / 2, z], size: [Math.hypot(xEave, ridgeY - yEave), 0.11, 0.11], bevel: 0, color: P.timber, basis: eulerBasis([0, 0, sx * Math.atan2(-(ridgeY - yEave), xEave) / DEG]) });
  } else {
    addBeam(mesh, { from: [0, ridgeY, -halfD - 0.65], to: [0, ridgeY, halfD + 0.65], width: 0.17, height: 0.21, bevel: 0.026, color: vary(P.timber, rnd, 0.05) });
    for (let i = 0; i < 6; i += 1) {
      const z = -3.3 + i * 1.3;
      for (const sx of [-1, 1]) addBeam(mesh, { from: [sx * 0.05, ridgeY - 0.07, z], to: [sx * xEave, yEave, z], width: 0.09, height: 0.13, bevel: 0.018, color: vary(P.timberLight, rnd, 0.06), up: [0, 0, 1] });
    }
    for (const frac of [0.38, 0.72]) for (const sx of [-1, 1]) { const x = sx * xEave * frac; addBeam(mesh, { from: [x, slopeY(x) + 0.02, -halfD - 0.6], to: [x, slopeY(x) + 0.02, halfD + 0.6], width: 0.08, height: 0.09, bevel: 0.012, color: vary(P.timber, rnd, 0.05) }); }
    for (const sx of [-1, 1]) for (let k = 1; k <= 3; k += 1) {
      const x = sx * xEave * (k * 0.25);
      const zA = sx < 0 ? -0.9 : -halfD - 0.6;
      addBeam(mesh, { from: [x, slopeY(x) + 0.09, zA], to: [x, slopeY(x) + 0.09, halfD + 0.6], width: 0.05, height: 0.05, bevel: 0.01, color: vary(P.plankPale, rnd, 0.06) });
    }
    addKit(mesh, 'Roof_RoundTiles_4x6', { x: 0, y: wallTop + 0.04, z: 0 }, { colorFn: tint, filter: (c) => c[2] < -1.35 + 0.3 * hash3(c[0] * 2.1, 1.7, c[2] * 2.1) && c[0] < 0.2 });
    // back gable truss + front king post
    addBeam(mesh, { from: [-halfW - 0.1, wallTop - 0.02, -halfD], to: [0, wallTop + 3.3, -halfD], width: 0.11, height: 0.15, bevel: 0.02, color: studC(), up: [0, 0, 1] });
    addBeam(mesh, { from: [halfW + 0.1, wallTop - 0.02, -halfD], to: [0, wallTop + 3.3, -halfD], width: 0.11, height: 0.15, bevel: 0.02, color: studC(), up: [0, 0, 1] });
    addBox(mesh, { center: [0, wallTop + 1.3, -halfD], size: [0.13, 2.6, 0.13], bevel: 0.02, color: studC() });
    addBox(mesh, { center: [0, wallTop + 1.35, halfD], size: [0.13, 2.7, 0.13], bevel: 0.02, color: studC() });
  }
  // door frame only (no leaf yet)
  if (getLod1()) addBox(mesh, { center: [-1, floorY + 1.28, halfD + 0.05], size: [1.5, 2.55, 0.22], bevel: 0, color: P.stone[2] });
  else addKit(mesh, 'DoorFrame_Round_WoodDark', { x: -1, y: floorY, z: halfD }, { colorFn: tint });
  // scaffold across the front door bay + ladder
  addScaffoldX(mesh, rnd, { x0: -1.95, x1: 1.95, z: halfD + 0.72, lifts: [1.6, 3.05], top: 3.7, poles: 4, planksAt: [1.6, 3.05], depth: 0.68 });
  addLadder(mesh, rnd, { x0: 2.75, z0: halfD + 1.15, x1: 2.05, z1: halfD + 0.78, y1: 3.15, rungs: 8 });
  if (!getLod1()) {
    addSiteStacks(mesh, rnd, { x: -2.85, z: -1.3, timber: 6, bricks: 0, stones: 0 });
    addSiteStacks(mesh, rnd, { x: 2.65, z: -1.6, timber: 0, bricks: 3, stones: 8, tub: true, trestle: [2.55, 1.95, 12] });
    addBox(mesh, { center: [2.62, 0.5, -1.25], size: [0.26, 0.5, 0.26], bevel: 0.03, color: P.timberLight, basis: eulerBasis([4, 12, -3]) });
  }
  return {
    mesh,
    colliders: [
      { center: [0, 2.5, -halfD - 0.05], size: [4.4, 5.0, 0.5] },      // back wall built
      { center: [-halfW - 0.05, 2.5, -2.0], size: [0.5, 5.0, 2.2] },   // left rear bay built
      { center: [0, 1.9, halfD + 0.72], size: [4.4, 3.8, 0.95] },     // front scaffold
      { center: [-3.0, 0.45, -1.3], size: [1.0, 0.9, 2.2] },          // timber stack
      { center: [2.85, 0.45, -1.6], size: [1.0, 0.9, 2.0] },          // stone/brick pile + tub
    ],
  };
}

runBuilding({
  assetId: ASSET_ID,
  name: 'Village chapel',
  rootPrefix: 'Chapel',
  budget: 15000,
  lodDistance: 45,
  doorDirection: '+Z',
  footprint: { width: 5.7, depth: 7.9, wall_w: 4.0, wall_d: 6.0, note: 'nave wall centre planes 4.0 x 6.0 m; roof overhang 5.52 x 7.58; ridge bell-cote adds 0.5 m height' },
  regionTag: 'temperate_village',
  pivot: 'ground centre of the 4 x 6 m nave wall rectangle',
  doorClearance: { x_min: -1.68, x_max: -0.32, z: 3.0, height: 2.3, note: 'door bay is the left (-X) bay of the +Z gable; kit frame leaves a 1.40 m clear opening (colliders at x <= -1.70 and x >= -0.30)' },
  extraMeta: {
    landmark: 'local_landmark',
    silhouette: 'small gabled nave with ridge bell-cote, bronze bell and gold cross (~9.3 m)',
    kit_parts_used: ['Roof_RoundTiles_4x6', 'Roof_Front_Brick4', 'Wall_Plaster_Straight', 'Wall_Plaster_Straight_Base', 'Wall_Plaster_Door_Round', 'Wall_UnevenBrick_Straight', 'DoorFrame_Round_WoodDark', 'Door_4_Round', 'Floor_Brick'],
  },
  states: [
    ['under_construction', buildUnderConstruction],
    ['intact', buildIntact],
    ['damaged', buildDamaged],
    ['destroyed', buildDestroyed],
  ],
}).catch((err) => { console.error(err); process.exit(1); });
