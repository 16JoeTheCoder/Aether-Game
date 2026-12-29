#!/usr/bin/env node
// build_church.mjs - Pair C Wave 1: CHURCH (largest landmark of the faith set).
// Nave 6 x 10 m (Medieval Village MegaKit 3 x 5 bays, Roof_RoundTiles_6x10) + west-front tower
// (3.5 x 3.5 m, masonry shaft, open belfry with bronze bell, slate spire, gold cross) on the +Z
// facade. Four swap-in-place states: under_construction, intact, damaged, destroyed.
// Budget: 30 000 triangles per state (LOD0), authored far LOD (gltfpack -noq -kn -km -si 1.0).
//
//   node assets/tools/asset-pipeline/pairs/c1-faith-a/build_church.mjs [--no-lod] [--stats]
//
// Qwen: edit PALETTE in lib_faith.mjs, faithKitColor(), the shape helpers below and the four
// build* compositions. Do NOT edit LAYOUT numbers, collider tables, tscn/metadata code in lib_faith.
import {
  GATE_MODELS, GODOT_MODELS, LOD, ColourMesh, writeColourGlb, gltfpack, readGlb,
  P, STAINED, addBox, addBeam, addBlob, addSpike, addDiamond, addCross, addBell, addSpire, addRubblePile,
  addLathe, addStone, addLancet, addPew, addAltar, addBanner, addCandle, addLadder, addScaffoldX, addScaffoldZ,
  addSiteStacks, addRectPlinth, addSlabRoof, addMasonryTower, addStringCourse, addButtress, addBelfry, addTowerTop,
  addKit, kitTris, addMesh, faithKitColor, scorchAt, addAtticShade, addWeatherStreaks, addSpireBreakFaces,
  addRuinWall, addSlateHeap,
  clamp01, smooth, pick, vary, hex, mixc, scalec, hash3, rng, eulerBasis, vadd, vsub, vmul, vlen, DEG, setLod1, runBuilding, getLod1,
} from './lib_faith.mjs';
import { mulBasis } from './lib_gate.mjs';
import fs from 'node:fs';
import path from 'node:path';

const ASSET_ID = 'church';
const halfW = 3.0, halfD = 5.0;
const floorY = 0.42, storey = 3.12;
const wallTop = floorY + storey;                 // 3.54
const roofRise = 4.89, ridgeTop = wallTop + roofRise; // 8.43
const TW = { hx: 1.75, cz: 4.95, shaftTop: 12.2, belfryTop: 14.95, spireHalf: 2.16, spireH: 5.15 };
const frontZ = TW.cz + TW.hx;                    // 6.70
const WALLFACE = 0.105;
const roofY = (x) => ridgeTop - ((ridgeTop - (wallTop - 0.78)) / 4.12) * Math.abs(x);

// Nave kit wall bays (solid panels; lancets + buttresses are our own geometry on top).
const NAVE_WALLS = [
  { name: 'Wall_Plaster_Straight_Base', x: halfW, z: -4, rotY: 90, side: 'right' },
  { name: 'Wall_Plaster_Straight', x: halfW, z: -2, rotY: 90, side: 'right' },
  { name: 'Wall_Plaster_Straight', x: halfW, z: 0, rotY: 90, side: 'right' },
  { name: 'Wall_Plaster_Straight_Base', x: halfW, z: 2, rotY: 90, side: 'right' },
  { name: 'Wall_Plaster_Straight', x: halfW, z: 4, rotY: 90, side: 'right' },
  { name: 'Wall_Plaster_Straight_Base', x: -halfW, z: -4, rotY: -90, side: 'left' },
  { name: 'Wall_Plaster_Straight', x: -halfW, z: -2, rotY: -90, side: 'left' },
  { name: 'Wall_Plaster_Straight', x: -halfW, z: 0, rotY: -90, side: 'left' },
  { name: 'Wall_Plaster_Straight_Base', x: -halfW, z: 2, rotY: -90, side: 'left' },
  { name: 'Wall_Plaster_Straight', x: -halfW, z: 4, rotY: -90, side: 'left' },
  { name: 'Wall_UnevenBrick_Straight', x: -2, z: -halfD, rotY: 180, side: 'back' },
  { name: 'Wall_Plaster_Straight_Base', x: 0, z: -halfD, rotY: 180, side: 'back' },
  { name: 'Wall_UnevenBrick_Straight', x: 2, z: -halfD, rotY: 180, side: 'back' },
  { name: 'Wall_Plaster_Straight_Base', x: -2, z: halfD, rotY: 0, side: 'front' },
  { name: 'Wall_Plaster_Straight', x: 2, z: halfD, rotY: 0, side: 'front' },
];

// ─────────────────────────────────────────────────────────────────────────────────────────────
// small helpers specific to the church
// ─────────────────────────────────────────────────────────────────────────────────────────────
function addNaveFloor(mesh, rnd, { skip = null, darken = 0, soot = 0 } = {}) {
  for (let i = 0; i < 3; i += 1) for (let j = 0; j < 5; j += 1) {
    const x = -2 + i * 2, z = -4 + j * 2;
    if (skip && skip(x, z)) continue;
    addKit(mesh, 'Floor_Brick', { x, y: floorY + 0.004, z }, { colorFn: (col, mat, c) => mixc(mixc(scalec(col, 0.66 - darken * 0.28), P.stoneDark, 0.35), P.char, soot) });
  }
  // tower vestibule floor (two brick slabs clipped inside the tower shell)
  for (const z of [TW.cz - 0.85, TW.cz + 0.85]) addKit(mesh, 'Floor_Brick', { x: 0, y: floorY + 0.004, z }, { colorFn: (col, mat, c) => mixc(mixc(scalec(col, 0.62 - darken * 0.28), P.stoneDark, 0.4), P.char, soot) });
}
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
function kitRoof(mesh, tint, { filter = null, yOff = 0, zOff = 0 } = {}) {
  if (getLod1()) { addSlabRoof(mesh, { yRidge: ridgeTop + yOff, yEave: wallTop - 0.78 + yOff, xEave: 4.12, z0: -5.9 + zOff, z1: 5.9 + zOff, col: P.slate, colDark: P.slateDark }); return; }
  addKit(mesh, 'Roof_RoundTiles_6x10', { x: 0, y: wallTop + yOff, z: zOff }, { colorFn: tint, ...(filter ? { filter } : {}) });
}
function addBackGableLod(mesh) {
  // cheap flat gable walls for the far LOD (front gable is hidden by the tower)
  const c = P.plasterDirty;
  mesh.tri([halfW, wallTop, -halfD - 0.02], [0, ridgeTop - 0.5, -halfD - 0.02], [-halfW, wallTop, -halfD - 0.02], c);
  mesh.tri([-halfW, wallTop + 0.01, halfD + 0.02], [0, ridgeTop - 0.5, halfD + 2.2], [halfW, wallTop + 0.01, halfD + 2.2], scalec(c, 0.9));
}
function addChurchDoor(mesh, tint, rnd, { open = 0 } = {}) {
  // pack frame + leaf on the tower front (+Z); open = degrees the leaf swings outward on its left hinge
  if (getLod1()) {
    addBox(mesh, { center: [0, floorY + 1.28, frontZ + 0.05], size: [1.52, 2.56, 0.24], bevel: 0, color: P.stone[2] });
    addBox(mesh, { center: [0, floorY + 1.16, frontZ + 0.12], size: [1.06, 2.3, 0.1], bevel: 0, color: P.timberDark });
    return;
  }
  addKit(mesh, 'DoorFrame_Round_WoodDark', { x: 0, y: floorY, z: frontZ }, { colorFn: tint });
  if (!open) { addKit(mesh, 'Door_4_Round', { x: -0.555, y: floorY + 0.01, z: frontZ + 0.01 }, { colorFn: tint }); return; }
  const hingeX = -0.56, pivotZ = frontZ + 0.08, ang = open * DEG, c = Math.cos(ang), s = Math.sin(ang);
  for (const t of kitTris('Door_4_Round')) {
    const fn = (p) => [hingeX + p[0] * c + p[2] * s, floorY + 0.02 + p[1], pivotZ - p[0] * s + p[2] * c];
    const [a, b, cc] = t.p.map(fn);
    mesh.tri(a, b, cc, tint(t.c, t.mat, vmul(vadd(vadd(a, b), cc), 1 / 3)));
  }
}
function addTowerDoorSteps(mesh, rnd) {
  const c1 = mixc(P.stone[2], P.stoneLight, 0.25);
  addBox(mesh, { center: [0, floorY - 0.005, frontZ + 0.05], size: [2.0, 0.13, 0.42], bevel: 0.035, color: vary(c1, rnd, 0.05) });
  addBox(mesh, { center: [0, floorY - 0.13, frontZ + 0.34], size: [2.3, 0.16, 0.36], bevel: 0.035, color: vary(P.step, rnd, 0.05) });
  addBox(mesh, { center: [0, floorY - 0.29, frontZ + 0.66], size: [2.6, 0.16, 0.36], bevel: 0.035, color: vary(P.stone[1], rnd, 0.05) });
}
function addRoseWindow(mesh, { x, y, z, rotY = 0, r = 0.68, seed = 3 }) {
  const at = (lx, ly, lz) => { const b = eulerBasis([0, rotY, 0]); return [x + b[0][0] * lx + b[0][2] * lz, y + ly, z + b[2][0] * lx + b[2][2] * lz]; };
  const bY = eulerBasis([0, rotY, 0]);
  if (getLod1()) {
    const pts = Array.from({ length: 8 }, (_, i) => at(Math.cos((i / 8) * Math.PI * 2) * r, Math.sin((i / 8) * Math.PI * 2) * r, 0.04));
    for (let i = 0; i < 8; i += 1) mesh.tri(at(0, 0, 0.04), pts[i], pts[(i + 1) % 8], mixc(STAINED[i % 4], P.glassGlow, 0.3));
    return;
  }
  // dark backing octagon
  const oct = (rad, lz, col) => { const pts = Array.from({ length: 8 }, (_, i) => at(Math.cos((i * Math.PI) / 4 + Math.PI / 8) * rad, Math.sin((i * Math.PI) / 4 + Math.PI / 8) * rad, lz)); for (let i = 0; i < 8; i += 1) mesh.tri(at(0, 0, lz), pts[i], pts[(i + 1) % 8], col); };
  oct(r * 0.9, 0.03, mixc(P.glass, P.soot, 0.5));
  for (let i = 0; i < 8; i += 1) {
    const a0 = (i * Math.PI) / 4 + 0.07, a1 = ((i + 1) * Math.PI) / 4 - 0.07, am = (a0 + a1) / 2;
    const p0 = at(Math.cos(a0) * r * 0.2, Math.sin(a0) * r * 0.2, 0.045), p1 = at(Math.cos(a1) * r * 0.2, Math.sin(a1) * r * 0.2, 0.045);
    const p2 = at(Math.cos(a1) * r * 0.82, Math.sin(a1) * r * 0.82, 0.045), p3 = at(Math.cos(a0) * r * 0.82, Math.sin(a0) * r * 0.82, 0.045);
    const col = mixc(STAINED[(i + seed) % STAINED.length], P.glassGlow, 0.28);
    mesh.quad(p0, p1, p2, p3, col);
    mesh.quad(p1, p0, p3, p2, scalec(col, 0.4));
    // stone spoke between petals
    const sb = mulBasis(bY, eulerBasis([0, 90, 0]).map((r2) => r2));
    const spokeAng = (a0 - 0.07 + (a0 - 0.07 + Math.PI / 4 - 0.07)) / 2;
    const sa = ((i + 0.5) * Math.PI) / 4;
    const sp = at(Math.cos(sa) * r * 0.58, Math.sin(sa) * r * 0.58, 0.075);
    const sbasis = eulerBasis([0, rotY, 0]);
    // radial spoke: box local Y axis along the radius direction in the window plane
    const local = eulerBasis([0, 0, sa * (180 / Math.PI) - 90]);
    addBox(mesh, { center: sp, size: [0.075, r * 0.66, 0.11], bevel: 0, color: P.stone[2], basis: mulBasis(sbasis, local) });
    void sb; void spokeAng; void am;
  }
  addDiamond(mesh, at(0, 0, 0.08), r * 0.2, P.goldLight, 1.0);
  // stone ring: 16 short tangent blocks
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2;
    const c = at(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95, 0.07);
    const local = eulerBasis([0, 0, (a * 180) / Math.PI + 90]);
    addBox(mesh, { center: c, size: [0.34, 0.17, 0.2], bevel: 0.03, color: vary(P.stone[2], () => 0.5, 0.0), edgeColor: P.stoneLight, basis: mulBasis(bY, local) });
  }
}
function addTowerLantern(mesh, x, y, z) {
  if (getLod1()) return;
  addBeam(mesh, { from: [x, y + 0.28, z], to: [x, y + 0.28, z + 0.36], width: 0.05, height: 0.05, bevel: 0.01, color: P.iron });
  addBeam(mesh, { from: [x, y + 0.30, z + 0.34], to: [x, y + 0.06, z + 0.34], width: 0.03, height: 0.03, bevel: 0.008, color: P.iron });
  addBox(mesh, { center: [x, y + 0.06, z + 0.34], size: [0.2, 0.05, 0.2], bevel: 0.014, color: P.iron });
  addBox(mesh, { center: [x, y - 0.12, z + 0.34], size: [0.14, 0.26, 0.14], bevel: 0.016, color: P.glassGlow, edgeColor: P.flameCore });
  addBox(mesh, { center: [x, y - 0.26, z + 0.34], size: [0.19, 0.045, 0.19], bevel: 0.012, color: P.iron });
  addSpike(mesh, { at: [x, y + 0.08, z + 0.34], dir: [0, 1, 0], len: 0.12, r: 0.12, sides: 4, color: P.iron, phase: Math.PI / 4 });
}
/** Roof ridge caps, back bargeboards + gold finial, moss cushions. */
function addChurchRoofTrim(mesh, rnd, { burnZ = null, moss = true } = {}) {
  if (getLod1()) return;
  const z0 = -5.55, z1 = TW.cz - TW.hx - 0.18, n = 8, len = (z1 - z0) / n;
  for (let i = 0; i < n; i += 1) {
    const z = z0 + (i + 0.5) * len;
    if (burnZ !== null && Math.abs(z - burnZ) < 1.05) continue;
    const c = vary(i % 2 ? P.slateDark : mixc(P.slate, P.slateDark, 0.35), rnd, 0.08);
    addBox(mesh, { center: [0, ridgeTop + 0.0, z], size: [0.42, 0.2, len + 0.04], bevel: 0.05, color: c, edgeColor: scalec(c, 1.2), basis: eulerBasis([0, 0, (rnd() - 0.5) * 1.4]) });
  }
  const yPeak = ridgeTop - 0.04, zB = -halfD - 0.9;
  const bargeCol = (sx) => mixc(vary(P.timberDark, rnd, 0.05), P.char, burnZ !== null && Math.abs(zB - burnZ) < 2.0 ? 0.55 : 0);
  for (const sx of [-1, 1]) addBeam(mesh, { from: [0, yPeak, zB], to: [sx * 4.0, wallTop - 0.72, zB], width: 0.12, height: 0.26, bevel: 0.025, color: bargeCol(sx), up: [0, 0, 1] });
  addBox(mesh, { center: [0, yPeak + 0.2, zB], size: [0.2, 0.5, 0.16], bevel: 0.035, color: P.timberDark });
  addSpike(mesh, { at: [0, yPeak + 0.42, zB], dir: [0, 1, 0], len: 0.66, r: 0.11, sides: 6, color: P.gold, tipColor: P.goldLight });
  if (moss) {
    const patches = [[-2.6, -3.6, 0.42], [-3.1, 0.6, 0.34], [-1.8, 2.3, 0.26], [2.9, -4.2, 0.3]];
    for (const [x, z, r] of patches) {
      if (burnZ !== null && Math.abs(z - burnZ) < 1.9 && x > 0.4) continue;
      // seat the cushion into the slope (embedded, not floating) and match the slope normal
      const y = roofY(x) + 0.015;
      const c = vary(mixc(rnd() < 0.5 ? P.moss : P.slateMoss, P.slate, 0.25), rnd, 0.14);
      addBlob(mesh, { center: [x, y, z], radii: [r, 0.04, r * (0.7 + rnd() * 0.4)], seg: 8, rings: 3, color: c, colorFn: (p, n) => scalec(c, 0.8 + 0.3 * clamp01((p[1] - y) / 0.08 + 0.5)), rot: [0, rnd() * 90, (x < 0 ? 1 : -1) * 50] });
    }
  }
}
function addNaveLancets(mesh, { broken = 0, brokenBack = 0, glow = 1 } = {}) {
  const by = floorY + 1.02, bh = 2.22, bw = 0.9;
  for (const sx of [-1, 1]) {
    const rotY = sx > 0 ? 90 : -90;
    for (let i = 0; i < 4; i += 1) {
      const z = -4 + i * 2;
      const br = broken > 0 && sx < 0 ? (i === 2 ? 0.62 : i === 3 ? 0.3 : 0) : broken > 0 && sx > 0 ? (i === 1 ? 0.25 : 0) : 0;
      addLancet(mesh, { x: sx * (halfW + WALLFACE), y: by, z, rotY, w: bw, h: bh, rows: 4, cols: 2, broken: br, glow, seed: 10 + i * 3 + (sx > 0 ? 7 : 0) });
    }
  }
  for (const [x, seed] of [[-2, 31], [2, 37]]) addLancet(mesh, { x, y: by, z: -(halfD + WALLFACE), rotY: 180, w: bw, h: bh, rows: 4, cols: 2, broken: brokenBack, glow, seed });
}
function addNaveButtresses(mesh, rnd, { darken = 0 } = {}) {
  for (const sx of [-1, 1]) for (const z of [-3.0, -1.0, 1.0, 3.0]) {
    addButtress(mesh, rnd, { x: sx * (halfW + 0.03), z, sx, sz: 0, h: 2.35, w: 0.5, d: 0.42, darken });
  }
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// STATE: INTACT
// ═════════════════════════════════════════════════════════════════════════════════════════════
function buildIntact() {
  const mesh = new ColourMesh();
  const rnd = rng(1101);
  const tint = faithKitColor();
  // floor + walls
  addNaveFloor(mesh, rnd);
  for (const w of NAVE_WALLS) kitWall(mesh, tint, w);
  // roof + gables
  kitRoof(mesh, tint);
  if (getLod1()) addBackGableLod(mesh);
  else {
    addKit(mesh, 'Roof_Front_Brick6', { x: 0, y: wallTop, z: -halfD, rotY: 180 }, { colorFn: tint });
    addKit(mesh, 'Roof_Front_Brick6', { x: 0, y: wallTop, z: halfD }, { colorFn: tint });
  }
  addChurchRoofTrim(mesh, rnd);

  // plinths (nave + tower), door bay skipped
  addRectPlinth(mesh, rnd, { x0: -halfW - 0.06, x1: halfW + 0.06, z0: -halfD - 0.06, z1: halfD + 0.06, h: floorY, gapMask: (side, along) => side === 'front' && (along === null || Math.abs(along) < 1.95), skip: (side, along) => side === 'front' && Math.abs(along) < 1.92 });
  addRectPlinth(mesh, rnd, { x0: -TW.hx - 0.06, x1: TW.hx + 0.06, z0: TW.cz - TW.hx - 0.06, z1: TW.cz + TW.hx + 0.06, h: floorY, skip: (side, along) => side === 'front' && Math.abs(along) < 0.95, gapMask: (side, along) => side === 'front' && along === null });

  // nave dressing
  addNaveLancets(mesh);
  addNaveButtresses(mesh, rnd);

  // tower shaft: lower plain-quoin courses + upper bevelled-quoin courses
  addMasonryTower(mesh, rnd, { cz: TW.cz, halfX: TW.hx, y0: floorY, y1: 10.02, courseH: 0.44, wallT: 0.44, quoin: 0.46, blocks: 2, quoinBevel: false });
  addMasonryTower(mesh, rnd, { cz: TW.cz, halfX: TW.hx, y0: 10.02, y1: TW.shaftTop, courseH: 0.44, wallT: 0.44, quoin: 0.46, blocks: 2, quoinBevel: true });
  for (const y of [4.62, 8.05]) addStringCourse(mesh, rnd, { cz: TW.cz, halfX: TW.hx, y, h: 0.2, out: 0.14 });
  addStringCourse(mesh, rnd, { cz: TW.cz, halfX: TW.hx, y: TW.shaftTop - 0.06, h: 0.3, out: 0.18 });
  addWeatherStreaks(mesh, { cz: TW.cz, halfX: TW.hx, ys: [4.62, 8.05, 12.14], perFace: 3 });
  // corner buttresses
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) addButtress(mesh, rnd, { x: sx * (TW.hx + 0.0), z: TW.cz + sz * TW.hx, sx, sz, h: 7.4, w: 0.56, d: 0.56 });
  // tower openings
  addTowerDoorSteps(mesh, rnd);
  addChurchDoor(mesh, tint, rnd);
  addLancet(mesh, { x: 0, y: 6.25, z: frontZ + 0.035, rotY: 0, w: 0.92, h: 2.5, rows: 4, cols: 2, glow: 0.9, seed: 51 });
  addLancet(mesh, { x: -(TW.hx + 0.035), y: 6.25, z: TW.cz, rotY: -90, w: 0.92, h: 2.5, rows: 4, cols: 2, glow: 0.9, seed: 52 });
  addLancet(mesh, { x: TW.hx + 0.035, y: 6.25, z: TW.cz, rotY: 90, w: 0.92, h: 2.5, rows: 4, cols: 2, glow: 0.9, seed: 53 });
  addRoseWindow(mesh, { x: 0, y: 10.45, z: frontZ + 0.03, rotY: 0, r: 0.68, seed: 3 });
  addTowerLantern(mesh, 1.18, floorY + 2.1, frontZ + 0.03);
  // belfry + spire + cross
  addBelfry(mesh, rnd, { cz: TW.cz, half: TW.hx, y0: TW.shaftTop, y1: TW.belfryTop, bellS: 1.62 });
  addTowerTop(mesh, rnd, { cz: TW.cz, half: TW.hx, yTop: TW.belfryTop, spireHalf: TW.spireHalf, spireH: TW.spireH, crossH: 1.9, spireRows: 9 });

  // banners on the facade beyond the tower
  addBanner(mesh, { x: -2.42, y: 3.25, z: halfD + 0.22, rotY: 0, w: 0.78, h: 2.15, col: P.clothBlue, trim: P.clothGold, sway: 0.4 });
  addBanner(mesh, { x: 2.42, y: 3.25, z: halfD + 0.22, rotY: 0, w: 0.78, h: 2.15, col: P.clothBlue, trim: P.clothGold, sway: 1.2 });

  // interior: pews + altar
  addPew(mesh, rnd, { x: -1.35, z: -0.5, rotY: 180, len: 2.2 });
  addPew(mesh, rnd, { x: 1.35, z: -0.5, rotY: 180, len: 2.2 });
  addPew(mesh, rnd, { x: -1.35, z: -1.55, rotY: 180, len: 2.2 });
  addPew(mesh, rnd, { x: 1.35, z: -1.55, rotY: 180, len: 2.2 });
  addAltar(mesh, rnd, { x: 0, z: -3.85, rotY: 0, y: floorY });

  // exterior clutter

  // potted flowers by the tower steps + bench on the east wall
  if (!getLod1()) {
    for (const [px, pz, s] of [[-1.7, 7.15, 1.0], [1.72, 7.2, 0.8]]) {
      addLathe(mesh, { x: px, y: 0, z: pz, sides: 8, profile: [[0.13 * s, 0], [0.2 * s, 0.1 * s], [0.24 * s, 0.3 * s], [0.19 * s, 0.36 * s], [0.16 * s, 0.3 * s]], colFn: (b, i) => (b < 0 ? P.clayDark : i % 2 ? P.clay : scalec(P.clay, 0.85)) });
      const lc = vary(P.leaf, rnd, 0.12);
      addBlob(mesh, { center: [px, 0.46 * s, pz], radii: [0.22 * s, 0.18 * s, 0.22 * s], seg: 6, rings: 3, color: lc, colorFn: (p, n) => scalec(lc, 0.8 + 0.35 * clamp01(n[1] * 0.5 + 0.5)) });
      for (let k = 0; k < 5; k += 1) addDiamond(mesh, [px + (rnd() - 0.5) * 0.3, 0.58 * s + rnd() * 0.1, pz + (rnd() - 0.5) * 0.3], 0.045, pick([P.clothWhite, P.clothGold, P.goldLight], rnd()));
    }
  }
  // churchyard stone cross (way marker) at the west front
  if (!getLod1()) {
    addStone(mesh, rnd, { center: [-4.75, 0.16, 4.3], size: [0.62, 0.32, 0.62] });
    addStone(mesh, rnd, { center: [-4.75, 0.5, 4.3], size: [0.42, 0.38, 0.42] });
    addCross(mesh, { x: -4.75, y: 0.69, z: 4.3, h: 1.45, w: 0.78, thick: 0.2, color: P.stone[2], edgeColor: P.stoneLight, boss: false });
  }
  // small barrels at the east wall
  if (!getLod1()) for (const [bx, bz, r, h] of [[3.72, -4.1, 0.3, 0.74], [3.65, -3.35, 0.26, 0.62]]) {
    const stave = [0.86, 1.0, 1.06, 1.0, 0.88];
    addLathe(mesh, { x: bx, y: 0, z: bz, sides: 12, profile: stave.map((k, i) => [r * k, [0, 0.16, 0.37, 0.58, 0.74][i] * (h / 0.74)]), colFn: (band, i) => (band < 0 ? P.timberDark : i % 2 ? vary(P.timber, rnd, 0.08) : vary(scalec(P.timber, 0.86), rnd, 0.08)) });
    for (const [hy, hr] of [[0.17, r * 1.01], [0.56, r * 1.03]]) addLathe(mesh, { x: bx, y: hy * (h / 0.74), z: bz, sides: 12, profile: [[hr + 0.012, 0], [hr + 0.012, 0.045]], colFn: (b, i) => (i % 2 ? P.iron : P.ironLight), capTop: false, capBottom: false });
  }
  if (!getLod1()) addBanner(mesh, { x: 0, y: 3.05, z: TW.cz - TW.hx + 0.1, rotY: 180, w: 0.8, h: 1.7, col: P.clothViolet, trim: P.clothGold, sway: 0.2 });

  return {
    mesh,
    colliders: [
      { center: [halfW + 0.05, 3, 0], size: [0.55, 6, 10.4] },        // nave right wall
      { center: [-halfW - 0.05, 3, 0], size: [0.55, 6, 10.4] },       // nave left wall
      { center: [0, 3, -halfD - 0.05], size: [6.5, 6, 0.55] },        // back wall
      { center: [-2.42, 3, halfD + 0.05], size: [1.35, 6, 0.55] },    // front facade left of tower
      { center: [2.42, 3, halfD + 0.05], size: [1.35, 6, 0.55] },     // front facade right of tower
      { center: [-TW.hx + 0.22, 4, TW.cz], size: [0.44, 8, 3.5] },    // tower left wall
      { center: [TW.hx - 0.22, 4, TW.cz], size: [0.44, 8, 3.5] },     // tower right wall
      { center: [-1.19, 4, frontZ - 0.22], size: [1.12, 8, 0.44] },   // tower front left of door
      { center: [1.19, 4, frontZ - 0.22], size: [1.12, 8, 0.44] },    // tower front right of door
      { center: [-1.17, 4, TW.cz - TW.hx + 0.22], size: [1.16, 8, 0.44] }, // tower back left of doorway
      { center: [1.17, 4, TW.cz - TW.hx + 0.22], size: [1.16, 8, 0.44] },  // tower back right of doorway
      { center: [0, 1.5, -4.25], size: [1.4, 3, 0.8] },               // altar block
    ],
  };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// STATE: DAMAGED (roof breach + west wall breach + scorched tower, hanging door, fallen masonry)
// ═════════════════════════════════════════════════════════════════════════════════════════════
function buildDamaged() {
  const mesh = new ColourMesh();
  const rnd = rng(1202);
  const hole = [1.7, wallTop + 2.3, -1.7];
  const breach = [-halfW - 0.05, floorY + 1.3, 0.0];
  const towerHit = [TW.hx + 0.2, 9.4, TW.cz - 0.4];
  const tint = faithKitColor((col, mat, c) => {
    let out = col;
    out = scorchAt(hole, 2.3, 1)(out, mat, c);
    out = scorchAt(breach, 2.0, 0.9)(out, mat, c);
    out = scorchAt(towerHit, 2.2, 0.85)(out, mat, c);
    if (mat === 'MI_RoundTiles' && vlen(vsub(c, hole)) < 2.8) out = mixc(out, P.soot, 0.3);
    return out;
  });
  const holeTest = (c) => {
    const dx = (c[0] - hole[0]) / 1.35, dz = (c[2] - hole[2]) / 1.75, dy = (c[1] - hole[1]) / 1.15;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) + (hash3(c[0] * 2.1, c[1] * 2.1, c[2] * 2.1) - 0.5) * 0.55 < 1.0;
  };
  addNaveFloor(mesh, rnd);
  // walls: left bay z=0 breached -> low ragged stub only
  for (const w of NAVE_WALLS) {
    if (w.side === 'left' && w.z === 0) {
      kitWall(mesh, tint, w, { filter: (c) => c[1] < floorY + 0.5 + 0.62 * hash3(c[2] * 4.1, 1.3, 2.2), lod: 'skip' });
    } else kitWall(mesh, tint, w);
  }
  // roof with ragged hole (LOD1: plain slabs)
  kitRoof(mesh, tint, { filter: (c) => !holeTest(c) });
  if (getLod1()) addBackGableLod(mesh);
  else {
    addKit(mesh, 'Roof_Front_Brick6', { x: 0, y: wallTop, z: -halfD, rotY: 180 }, { colorFn: tint, filter: (c) => !(c[0] > 0.2 && c[0] < 2.6 && c[1] > wallTop + 2.2 && c[2] < -3.9) });
    addKit(mesh, 'Roof_Front_Brick6', { x: 0, y: wallTop, z: halfD }, { colorFn: tint });
  }
  addAtticShade(mesh, { x0: -halfW + 0.1, x1: halfW - 0.1, z0: -halfD + 0.1, z1: TW.cz - TW.hx, y: wallTop + 0.12, col: hex('#1f1814') });
  if (getLod1()) {
    // far LOD: dark torn roof hole + scorched right slope so damaged reads apart from intact
    addBox(mesh, { center: [1.7, roofY(1.7) + 0.08, -1.6], size: [1.7, 0.06, 2.1], bevel: 0, color: mixc(P.soot, P.char, 0.4), basis: eulerBasis([0, 0, -Math.atan2(ridgeTop - (wallTop - 0.78), 4.12) / DEG]) });
    addBox(mesh, { center: [1.75, roofY(1.75) - 0.02, 0.9], size: [1.6, 0.04, 2.2], bevel: 0, color: mixc(P.soot, P.stoneDark, 0.5), basis: eulerBasis([0, 0, -Math.atan2(ridgeTop - (wallTop - 0.78), 4.12) / DEG]) });
  }
  // charred cross-beams under the opened roof so the hole reads as a burnt attic, not a flat void
  if (!getLod1()) for (const [z, x0, x1] of [[-2.4, -2.2, 1.6], [-1.0, -1.8, 2.0], [0.4, -2.4, 1.2]]) {
    addBeam(mesh, { from: [x0, wallTop + 0.2, z], to: [x1, wallTop + 0.34, z + 0.3], width: 0.12, height: 0.15, bevel: 0.02, color: mixc(P.timberDark, P.char, 0.7) });
  }
  addChurchRoofTrim(mesh, rnd, { burnZ: -1.7, moss: false });

  // plinths with a couple of missing stones at the breach
  addRectPlinth(mesh, rnd, { x0: -halfW - 0.06, x1: halfW + 0.06, z0: -halfD - 0.06, z1: halfD + 0.06, h: floorY, skip: (side, along) => (side === 'front' && Math.abs(along) < 1.92) || (side === 'left' && Math.abs(along) < 0.45), gapMask: (side, along) => side === 'front' && (along === null || Math.abs(along) < 1.95), darken: 0.12 });
  addRectPlinth(mesh, rnd, { x0: -TW.hx - 0.06, x1: TW.hx + 0.06, z0: TW.cz - TW.hx - 0.06, z1: TW.cz + TW.hx + 0.06, h: floorY, skip: (side, along) => side === 'front' && Math.abs(along) < 0.95, gapMask: (side, along) => side === 'front' && along === null, darken: 0.1 });

  // lancets (several shattered), buttresses
  addNaveLancets(mesh, { broken: 0.55, brokenBack: 0.45, glow: 0.6 });
  addNaveButtresses(mesh, rnd, { darken: 0.15 });

  // tower shaft: scorch gradient + a ragged breach high on the right face near y 8.4..10
  const towerDark = (y) => 0.08 + 0.45 * smooth(7.0, 10.5, y) * (0.6 + 0.4 * hash3(y * 3.1, 2.2, 0.5));
  const towerSkip = (side, ym, k) => {
    const d = Math.hypot(ym - 9.45, k - 0.9);
    return side === 'right' && d < 1.05 && hash3(ym * 2.3, k * 3.1, 7.7) < 0.8;
  };
  addMasonryTower(mesh, rnd, { cz: TW.cz, halfX: TW.hx, y0: floorY, y1: 10.02, courseH: 0.44, wallT: 0.44, quoin: 0.46, blocks: 2, quoinBevel: false, darkenFn: towerDark, skip: towerSkip });
  addMasonryTower(mesh, rnd, { cz: TW.cz, halfX: TW.hx, y0: 10.02, y1: TW.shaftTop, courseH: 0.44, wallT: 0.44, quoin: 0.46, blocks: 2, quoinBevel: true, darkenFn: towerDark, skip: towerSkip });
  for (const y of [4.62, 8.05]) addStringCourse(mesh, rnd, { cz: TW.cz, halfX: TW.hx, y, h: 0.2, out: 0.14, skip: (n) => n === 'right' && y > 8 });
  addStringCourse(mesh, rnd, { cz: TW.cz, halfX: TW.hx, y: TW.shaftTop - 0.06, h: 0.3, out: 0.18 });
  addWeatherStreaks(mesh, { cz: TW.cz, halfX: TW.hx, ys: [4.62, 8.05, 12.14], perFace: 3, len: 1.4 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) addButtress(mesh, rnd, { x: sx * TW.hx, z: TW.cz + sz * TW.hx, sx, sz, h: 7.4, w: 0.56, d: 0.56, darken: sx > 0 ? 0.3 : 0.12 });
  addTowerDoorSteps(mesh, rnd);
  addChurchDoor(mesh, tint, rnd, { open: -46 });
  addLancet(mesh, { x: 0, y: 6.25, z: frontZ + 0.035, rotY: 0, w: 0.92, h: 2.5, rows: 4, cols: 2, glow: 0.6, seed: 51, broken: 0.3 });
  addLancet(mesh, { x: -(TW.hx + 0.035), y: 6.25, z: TW.cz, rotY: -90, w: 0.92, h: 2.5, rows: 4, cols: 2, glow: 0.5, seed: 52, broken: 0.5 });
  addLancet(mesh, { x: TW.hx + 0.035, y: 6.25, z: TW.cz, rotY: 90, w: 0.92, h: 2.5, rows: 4, cols: 2, glow: 0.5, seed: 53, broken: 0.75 });
  addRoseWindow(mesh, { x: 0, y: 10.45, z: frontZ + 0.03, rotY: 0, r: 0.68, seed: 3 });
  addTowerLantern(mesh, 1.18, floorY + 2.1, frontZ + 0.03);
  addBelfry(mesh, rnd, { cz: TW.cz, half: TW.hx, y0: TW.shaftTop, y1: TW.belfryTop, bellS: 1.62, damage: 0.55 });
  addTowerTop(mesh, rnd, { cz: TW.cz, half: TW.hx, yTop: TW.belfryTop, spireHalf: TW.spireHalf, spireH: TW.spireH, crossH: 1.9, spireRows: 9 });

  // exposed charred rafters in the roof hole
  if (!getLod1()) {
    const burn = (p) => mixc(vary(P.timberDark, rnd, 0.06), P.char, 0.7 + 0.25 * clamp01(vlen(vsub(p, hole)) / 1.6));
    for (const [z, reach] of [[-2.75, 2.6], [-2.05, 1.55], [-1.35, 2.4], [-0.65, 1.2]]) {
      const xEnd = reach, yEnd = roofY(xEnd) - 0.16;
      addBeam(mesh, { from: [0.1, ridgeTop - 0.2, z], to: [xEnd, yEnd, z], width: 0.13, height: 0.17, bevel: 0.022, color: burn([xEnd, yEnd, z]) });
      addSpike(mesh, { at: [xEnd, yEnd, z], dir: [0.9, -0.5, 0.05], len: 0.3, r: 0.06, sides: 4, color: P.charMid });
    }
    for (const [z, xEnd] of [[-2.4, -2.0], [-1.3, -1.45], [-0.55, -2.3]]) {
      const yEnd = roofY(xEnd) - 0.16;
      addBeam(mesh, { from: [-0.1, ridgeTop - 0.2, z], to: [xEnd, yEnd, z], width: 0.13, height: 0.17, bevel: 0.022, color: burn([xEnd, yEnd, z]) });
      addSpike(mesh, { at: [xEnd, yEnd, z], dir: [-0.9, -0.5, 0.05], len: 0.28, r: 0.055, sides: 4, color: P.charMid });
    }
    addSpike(mesh, { at: [0, ridgeTop - 0.15, -3.05], dir: [0.04, -0.1, 1], len: 1.0, r: 0.09, sides: 6, color: P.charMid });
    addSpike(mesh, { at: [0, ridgeTop - 0.15, -0.25], dir: [0.3, -0.25, -1], len: 0.95, r: 0.085, sides: 6, color: P.char });
    // breach in the left wall bay z=0: charred studs + plaster chunk
    for (const [bz, h, tilt] of [[-0.8, 2.25, -0.05], [-0.05, 1.68, 0.07], [0.68, 1.25, -0.04]]) {
      addBeam(mesh, { from: [-halfW - 0.02, floorY + 0.2, bz], to: [-halfW - 0.06 + tilt, floorY + 0.2 + h, bz + tilt * 1.4], width: 0.12, height: 0.16, bevel: 0.02, color: mixc(P.timberDark, P.char, 0.5) });
      addSpike(mesh, { at: [-halfW - 0.06 + tilt, floorY + 0.2 + h, bz + tilt * 1.4], dir: [-0.08, 1, -tilt * 2], len: 0.18, r: 0.05, sides: 4, color: P.charMid });
    }
    addBox(mesh, { center: [-halfW - 0.1, floorY + 0.5, 0.0], size: [0.16, 0.22, 0.46], bevel: 0.03, color: mixc(P.plasterDirty, P.char, 0.35), basis: eulerBasis([0, 0, -12]) });
  }
  // rubble: left breach + tower-right masonry fall + roof tiles under the hole
  addRubblePile(mesh, rnd, { cx: -3.75, cz: 0.0, rx: 0.75, rz: 1.15, count: 12, yMax: 0.42, big: 0.32, small: 0.12, darken: 0.45, tiles: 0 });
  addRubblePile(mesh, rnd, { cx: 2.45, cz: TW.cz - 0.4, rx: 0.65, rz: 1.0, count: 10, yMax: 0.38, big: 0.3, small: 0.12, darken: 0.25, tiles: 0 });
  addRubblePile(mesh, rnd, { cx: 3.75, cz: -1.9, rx: 0.85, rz: 1.4, count: 11, yMax: 0.3, big: 0.26, small: 0.11, darken: 0.45, tiles: 14 });
  // toppled merlon + cross-arm chunk from the belfry
  if (!getLod1()) {
    addBox(mesh, { center: [2.75, 0.2, 7.2], size: [0.62, 0.3, 0.4], bevel: 0.035, color: vary(P.stone[2], rnd, 0.08), basis: eulerBasis([8, 28, 14]) });
    addBox(mesh, { center: [3.05, 0.14, 6.5], size: [0.5, 0.22, 0.34], bevel: 0.03, color: vary(P.stone[1], rnd, 0.08), basis: eulerBasis([-6, -32, 5]) });
  }
  // banners: one hangs torn/short, one missing
  addBanner(mesh, { x: -2.42, y: 3.25, z: halfD + 0.22, rotY: 0, w: 0.78, h: 1.25, col: mixc(P.clothBlue, P.soot, 0.3), trim: P.clothGold, sway: 0.7, emblem: false });
  // interior: one pew toppled, altar intact
  addPew(mesh, rnd, { x: -1.35, z: -0.5, rotY: 180, len: 2.2 });
  addPew(mesh, rnd, { x: 1.35, z: -1.55, rotY: 174, len: 2.2 });
  addAltar(mesh, rnd, { x: 0, z: -3.85, rotY: 0, y: floorY });
  // leaning broken beam at the breach + scorched debris inside
  if (!getLod1()) addBeam(mesh, { from: [-2.6, floorY + 0.15, 0.35], to: [-0.9, floorY + 1.35, -0.4], width: 0.15, height: 0.18, bevel: 0.025, color: mixc(P.timberDark, P.char, 0.6) });

  return {
    mesh,
    colliders: [
      { center: [halfW + 0.05, 3, 0], size: [0.55, 6, 10.4] },        // nave right wall
      { center: [-halfW - 0.05, 3, -3.25], size: [0.55, 6, 3.9] },    // left wall, rear bays
      { center: [-halfW - 0.05, 3, 3.25], size: [0.55, 6, 3.9] },     // left wall, front bay
      { center: [-halfW - 0.1, 0.9, 0.0], size: [0.75, 1.8, 2.0] },   // breached bay low stub
      { center: [0, 3, -halfD - 0.05], size: [6.5, 6, 0.55] },        // back wall
      { center: [-2.42, 3, halfD + 0.05], size: [1.35, 6, 0.55] },    // front facade left
      { center: [2.42, 3, halfD + 0.05], size: [1.35, 6, 0.55] },     // front facade right
      { center: [-TW.hx + 0.22, 4, TW.cz], size: [0.44, 8, 3.5] },    // tower left wall
      { center: [TW.hx - 0.22, 4, TW.cz], size: [0.44, 8, 3.5] },     // tower right wall
      { center: [-1.19, 4, frontZ - 0.22], size: [1.12, 8, 0.44] },   // tower front left of door
      { center: [1.19, 4, frontZ - 0.22], size: [1.12, 8, 0.44] },    // tower front right of door
      { center: [-1.17, 4, TW.cz - TW.hx + 0.22], size: [1.16, 8, 0.44] },
      { center: [1.17, 4, TW.cz - TW.hx + 0.22], size: [1.16, 8, 0.44] },
      { center: [0, 1.5, -4.25], size: [1.4, 3, 0.8] },               // altar
    ],
  };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// STATE: DESTROYED (tower stump, broken spire crashed to the east, nave walls as stubs, rubble)
// ═════════════════════════════════════════════════════════════════════════════════════════════
function buildDestroyed() {
  const mesh = new ColourMesh();
  const rnd = rng(1303);
  // ── surviving ruin walls: ragged masonry stubs (no filtered kit triangles -> no cream sails)
  if (getLod1()) {
    const sc = mixc(P.stone[1], P.char, 0.55);
    addBox(mesh, { center: [0, 1.0, -5.0], size: [5.9, 1.9, 0.44], bevel: 0, color: sc });
    addBox(mesh, { center: [-2.95, 0.65, -2.7], size: [0.42, 1.3, 4.4], bevel: 0, color: scalec(sc, 0.92) });
    addBox(mesh, { center: [2.95, 0.45, 1.9], size: [0.42, 0.9, 2.4], bevel: 0, color: scalec(sc, 0.88) });
    addBox(mesh, { center: [2.1, 0.35, 4.95], size: [1.7, 0.7, 0.42], bevel: 0, color: scalec(sc, 0.86) });
    addBox(mesh, { center: [-1.2, 0.45, -2.6], size: [2.2, 2.0, 2.9], bevel: 0, color: P.slateDark, basis: eulerBasis([10, -25, 22]) });
    addBox(mesh, { center: [1.8, 0.3, 1.0], size: [1.4, 1.0, 1.8], bevel: 0, color: scalec(P.slateDark, 0.9), basis: eulerBasis([8, 35, 16]) });
  } else {
    addRuinWall(mesh, rnd, { x0: -3.0, x1: 3.0, z0: -5.0, z1: -5.0, hMin: 0.85, hMax: 2.15, wallT: 0.44, darken: 0.45, seed: 3.1 });
    addRuinWall(mesh, rnd, { x0: -3.0, x1: -3.0, z0: -4.85, z1: -0.35, hMin: 0.55, hMax: 1.65, wallT: 0.44, darken: 0.42, seed: 7.7 });
    addRuinWall(mesh, rnd, { x0: 3.0, x1: 3.0, z0: 0.55, z1: 3.1, hMin: 0.4, hMax: 1.05, wallT: 0.44, darken: 0.5, seed: 5.2 });
    addRuinWall(mesh, rnd, { x0: 1.05, x1: 3.0, z0: 4.95, z1: 4.95, hMin: 0.35, hMax: 0.85, wallT: 0.44, darken: 0.52, seed: 9.4 });
    // charred timber studs still standing in the wall breaks + splinters
    const charCol = () => mixc(vary(P.timberDark, rnd, 0.06), P.char, 0.78);
    for (const [x, z, h, lean, lz] of [[-2.98, -0.15, 2.1, 4, -2.5], [-2.9, -4.85, 2.35, -3, 3], [2.95, 0.32, 1.45, 2, 4], [0.9, 4.92, 1.3, -4, -2.5]]) {
      addBox(mesh, { center: [x, floorY + h / 2, z], size: [0.22, h, 0.22], bevel: 0.03, color: charCol(), basis: eulerBasis([lean, 0, lz]) });
      addSpike(mesh, { at: [x, floorY + h, z], dir: [lean * 0.02, 1, -lz * 0.02], len: 0.34, r: 0.085, sides: 5, color: P.charMid, phase: rnd() });
    }
  }
  // surviving interior floor patches
  addNaveFloor(mesh, rnd, { skip: (x, z) => x > -0.5 || z > -1.5, darken: 0.5, soot: 0.35 });
  // broken tower stump: ragged top between y 3.5 and 5.6 (soot rising toward the break)
  const stumpSkip = (side, ym, k) => {
    const n = hash3(ym * 2.7 + k * 1.9, side.length * 3.1, ym * 0.7);
    const top = 3.5 + 1.9 * hash3(k * 3.3 + side.length, 0.8, 2.4);
    if (ym > top) return true;
    if (ym > 2.6 && n > 0.82) return true;
    return false;
  };
  const towerDark = (y) => 0.25 + 0.42 * smooth(1.5, 5.0, y);
  addMasonryTower(mesh, rnd, { cz: TW.cz, halfX: TW.hx, y0: floorY, y1: 5.72, courseH: 0.44, wallT: 0.44, quoin: 0.46, blocks: 2, quoinBevel: true, darkenFn: towerDark, skip: stumpSkip });
  if (getLod1()) {
    for (const [dx2, dz2, hh] of [[-1.0, -1.2, 1.5], [0.6, -1.0, 1.0], [1.1, 0.7, 1.3], [-0.5, 1.2, 0.8]]) {
      addBox(mesh, { center: [dx2, 5.72 + hh / 2 - 0.3, TW.cz + dz2], size: [1.15, hh, 1.15], bevel: 0, color: mixc(P.stone[2], P.char, 0.35), basis: eulerBasis([(rnd() - 0.5) * 8, rnd() * 30, (rnd() - 0.5) * 8]) });
    }
  }
  if (!getLod1()) for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2 + 0.4, rr = 1.45;
    const x = Math.cos(a) * rr, z = TW.cz + Math.sin(a) * rr;
    addStone(mesh, rnd, { center: [x, 5.35 + rnd() * 0.45, z], size: [0.55, 0.5 + rnd() * 0.3, 0.42], darken: 0.55 + rnd() * 0.3, rotY: rnd() * 60, tiltX: (rnd() - 0.5) * 26, tiltZ: (rnd() - 0.5) * 26 });
  }
  // broken spire: lower burst section on its side against the stump, upper section fallen further east
  {
    const seg = new ColourMesh();
    addSpire(seg, { x: 0, z: 0, y0: 0, baseHalf: 1.72, topHalf: 0.82, height: 2.25, rows: 9, col: P.slate, colDark: P.slateDark, colLight: P.slateLight, rnd: rng(77), ribs: false, apex: false });
    // lies down-slope along +X so BOTH the wide broken base and narrow top rest on ground/rubble
    const ang = -116 * DEG, c = Math.cos(ang), s = Math.sin(ang);
    const fn = (p) => {
      const x1 = p[0] * c - p[1] * s, y1 = p[0] * s + p[1] * c;
      return [2.15 + x1, Math.max(0.02, 1.78 + y1), 5.85 + p[2]];
    };
    addMesh(mesh, seg, fn, (t, k) => mixc(t.c[k], mixc(P.soot, P.char, hash3(t.v[0][0], t.v[0][1], t.v[0][2])), 0.16 + 0.14 * hash3(t.v[0][2] * 1.7, 2.1, 0.5)));
    addSpireBreakFaces(mesh, fn, { baseHalf: 1.72, topHalf: 0.82, height: 2.25, rnd: rng(770) });
    const seg2 = new ColourMesh();
    addSpire(seg2, { x: 0, z: 0, y0: 0, baseHalf: 0.8, topHalf: 0.12, height: 2.4, rows: 8, col: P.slate, colDark: P.slateDark, colLight: P.slateLight, rnd: rng(78), ribs: false, apex: true });
    const a2 = -106 * DEG, c2 = Math.cos(a2), s2 = Math.sin(a2);
    const fn2 = (p) => [5.15 + p[0] * c2 - p[1] * s2, Math.max(0.02, 0.85 + p[0] * s2 + p[1] * c2), 6.15 + p[2]];
    addMesh(mesh, seg2, fn2, (t, k) => mixc(t.c[k], P.soot, 0.14 + 0.14 * hash3(t.v[0][2] * 1.9, 1.3, 0.8)));
    addSpireBreakFaces(mesh, fn2, { baseHalf: 0.8, topHalf: 0.12, height: 2.4, rnd: rng(780), top: false });
  }
  // fallen gold cross + orb on the ground east of the tower
  addDiamond(mesh, [2.6, 0.24, 2.5], 0.2, P.gold, 1.0);
  addCross(mesh, { x: 2.65, y: 0.2, z: 2.35, h: 1.9, w: 0.98, thick: 0.14, color: P.gold, edgeColor: P.goldLight, rot: [84, 38, 0] });
  // fallen bell lying on its side in front of the tower
  addBell(mesh, { x: -1.15, y: 0.62, z: 7.65, s: 1.35, tilt: [78, 0, 24] });
  // nave roof remnants: collapsed slate sheets lying over the rubble (low edge on the ground)
  addSlateHeap(mesh, rnd, { cx: -0.45, cz: -2.15, w: 2.9, d: 3.5, yaw: -20, rise: 1.2, yLow: 0.12, rows: getLod1() ? 2 : 7, cols: getLod1() ? 2 : 7, seed: 11, soot: 0.42 });
  addSlateHeap(mesh, rnd, { cx: 1.6, cz: 0.45, w: 1.8, d: 2.1, yaw: 36, rise: 0.72, yLow: 0.09, rows: getLod1() ? 2 : 5, cols: getLod1() ? 2 : 5, seed: 23, soot: 0.48 });
  // charred beams: fallen ridge pole, lower rafters, leaning splinters
  if (!getLod1()) {
    const charCol = () => mixc(vary(P.timberDark, rnd, 0.06), P.char, 0.78);
    for (const [a, b] of [[[-2.3, 0.24, 1.2], [1.2, 0.72, 0.55]], [[-1.7, 0.3, -0.4], [0.6, 1.35, -1.5]], [[0.5, 0.22, 2.1], [1.9, 0.9, 1.15]], [[-2.6, 0.2, -1.8], [-0.5, 1.15, -2.6]]]) {
      addBeam(mesh, { from: a, to: b, width: 0.16, height: 0.2, bevel: 0.026, color: charCol() });
    }
    for (const [x, z, h, lean] of [[0.9, -3.6, 1.85, [5, -3]], [-0.4, -1.55, 1.65, [-4, 4]]]) {
      addBeam(mesh, { from: [x, 0.2, z], to: [x + lean[0] * 0.12, h, z + lean[1] * 0.12], width: 0.15, height: 0.18, bevel: 0.024, color: charCol() });
      addSpike(mesh, { at: [x + lean[0] * 0.12, h, z + lean[1] * 0.12], dir: [lean[0] * 0.06, 1, lean[1] * 0.06], len: 0.32, r: 0.07, sides: 5, color: P.charMid, phase: rnd() });
    }
  }
  // plinth: gapped foundation
  addRectPlinth(mesh, rnd, {
    x0: -halfW - 0.06, x1: halfW + 0.06, z0: -halfD - 0.06, z1: halfD + 0.06, h: floorY, darken: 0.28,
    gapMask: (side, along) => {
      if (along === null) return side === 'right' || side === 'front';
      const n = hash3(along * 2.3 + side.length * 7, 3.1, 4.2);
      if (side === 'right') return along < 2.2 || n > 0.35;
      if (side === 'front') return along > 0.2 || (along > -1.4 && n > 0.55);
      if (side === 'left') return along > -2.4 && n > 0.62;
      return n > 0.86;
    },
  });
  // rubble fields: interior heap, fallen spire bed, bell patch, wall-line spills (graded stone + slate tiles)
  addRubblePile(mesh, rnd, { cx: 0.3, cz: -0.9, rx: 2.5, rz: 3.5, count: 38, yMax: 1.25, big: 0.5, small: 0.17, darken: 0.5, tiles: 16 });
  addRubblePile(mesh, rnd, { cx: 3.6, cz: 5.3, rx: 1.5, rz: 1.9, count: 18, yMax: 0.85, big: 0.42, small: 0.14, darken: 0.4, tiles: 16 });
  addRubblePile(mesh, rnd, { cx: 5.9, cz: 6.1, rx: 1.1, rz: 1.2, count: 11, yMax: 0.4, big: 0.36, small: 0.13, darken: 0.42, tiles: 8 });
  addRubblePile(mesh, rnd, { cx: -1.2, cz: 7.6, rx: 1.2, rz: 0.85, count: 10, yMax: 0.35, big: 0.34, small: 0.13, darken: 0.5, tiles: 5 });
  addRubblePile(mesh, rnd, { cx: -3.6, cz: -2.6, rx: 0.8, rz: 1.8, count: 14, yMax: 0.5, big: 0.36, small: 0.13, darken: 0.4, tiles: 6 });
  addRubblePile(mesh, rnd, { cx: 0.6, cz: 3.9, rx: 1.0, rz: 0.75, count: 8, yMax: 0.3, big: 0.3, small: 0.12, darken: 0.55, tiles: 4 });

  return {
    mesh,
    colliders: [
      { center: [0, 2.8, TW.cz], size: [3.8, 5.6, 3.8] },              // tower stump
      { center: [3.25, 1.35, 5.95], size: [2.9, 2.7, 3.1] },          // fallen spire lower segment + upper piece
      { center: [0.1, 0.75, -1.1], size: [5.2, 1.5, 6.6] },           // collapsed nave rubble mound + west gable stub
      { center: [0.0, 0.8, -halfD], size: [6.4, 1.6, 0.7] },          // back wall stub
      { center: [-halfW, 0.75, -2.4], size: [0.8, 1.5, 5.0] },        // left wall stub remnant
      { center: [-0.75, 0.55, 7.55], size: [1.9, 1.1, 1.4] },         // fallen bell + rubble
    ],
  };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// STATE: UNDER CONSTRUCTION (plinth, rear wall bays, tower built to 8 m with scaffolds + hoist)
// ═════════════════════════════════════════════════════════════════════════════════════════════
function buildUnderConstruction() {
  const mesh = new ColourMesh();
  const rnd = rng(1404);
  const tint = faithKitColor((col, mat, c) => { const ao = 0.86 + 0.14 * smooth(0, 0.9, c[1]); return scalec(col, ao * (1.04 + 0.06 * hash3(c[0], c[1], c[2]))); });
  // plinths
  addRectPlinth(mesh, rnd, { x0: -halfW - 0.06, x1: halfW + 0.06, z0: -halfD - 0.06, z1: halfD + 0.06, h: floorY, gapMask: (side, along) => side === 'front' && (along === null || Math.abs(along) < 1.95), skip: (side, along) => side === 'front' && Math.abs(along) < 1.92 });
  addRectPlinth(mesh, rnd, { x0: -TW.hx - 0.06, x1: TW.hx + 0.06, z0: TW.cz - TW.hx - 0.06, z1: TW.cz + TW.hx + 0.06, h: floorY, skip: (side, along) => side === 'front' && Math.abs(along) < 0.95, gapMask: (side, along) => side === 'front' && along === null });
  addTowerDoorSteps(mesh, rnd);
  // tower under construction: 17 courses (to ~7.9 m), fresh stone, no belfry yet
  addMasonryTower(mesh, rnd, { cz: TW.cz, halfX: TW.hx, y0: floorY, y1: 7.9, courseH: 0.44, wallT: 0.44, quoin: 0.46, blocks: 2, quoinBevel: true });
  addStringCourse(mesh, rnd, { cz: TW.cz, halfX: TW.hx, y: 4.62, h: 0.2, out: 0.14 });
  addStringCourse(mesh, rnd, { cz: TW.cz, halfX: TW.hx, y: 7.82, h: 0.28, out: 0.17 });
  addBox(mesh, { center: [0, 7.5, TW.cz], size: [2.5, 0.06, 2.5], bevel: 0, color: mixc(P.soot, P.stoneDark, 0.35) });
  // first-floor timber deck inside the tower (visible through the door opening) + door frame only
  addKit(mesh, 'DoorFrame_Round_WoodDark', { x: 0, y: floorY, z: frontZ }, { colorFn: tint });
  // tower scaffolds: front + left side, with planks
  addScaffoldX(mesh, rnd, { x0: -2.0, x1: 2.0, z: frontZ + 0.72, lifts: [1.75, 3.35, 4.95, 6.35], top: 7.15, poles: 4, planksAt: [3.35, 6.35], depth: 0.72 });
  addScaffoldZ(mesh, rnd, { z0: TW.cz - TW.hx - 0.5, z1: TW.cz + TW.hx + 0.3, x: -(TW.hx + 0.72), lifts: [1.75, 3.4, 5.0, 6.4], top: 7.2, poles: 3, planksAt: [3.4, 6.4], depth: 0.72 });
  // hoist beam over the tower top-front on a tripod-like jib + rope + stone block load
  if (getLod1()) {
    addBox(mesh, { center: [0, 8.55, 6.6], size: [0.22, 0.22, 2.6], bevel: 0, color: P.timber });
    addBox(mesh, { center: [0, 6.9, 5.5], size: [0.06, 3.0, 0.06], bevel: 0, color: P.straw });
    addBox(mesh, { center: [0, 5.2, 5.5], size: [0.55, 0.4, 0.45], bevel: 0, color: P.stone[1] });
  } else {
    addBeam(mesh, { from: [0, 8.35, frontZ + 1.05], to: [0, 8.62, TW.cz - 1.2], width: 0.2, height: 0.24, bevel: 0.03, color: vary(P.timber, rnd, 0.06) });
    addBeam(mesh, { from: [0, 8.5, 3.9], to: [0, 7.92, TW.cz - TW.hx + 0.1], width: 0.16, height: 0.2, bevel: 0.026, color: P.timberDark, up: [0, 0, 1] });
    addBox(mesh, { center: [0, 8.52, TW.cz - 1.1], size: [0.34, 0.34, 0.34], bevel: 0.04, color: P.iron });
    addBox(mesh, { center: [0, 7.02, TW.cz - 1.1], size: [0.06, 1.62, 0.06], bevel: 0.012, color: P.straw });
    // stone block on a rope sling
    addBox(mesh, { center: [0, 6.6, TW.cz - 1.1], size: [0.62, 0.42, 0.48], bevel: 0.04, color: vary(P.stone[1], rnd, 0.07), edgeColor: P.stoneLight });
  }
  // ladder on the left scaffold
  addLadder(mesh, rnd, { x0: -3.25, z0: TW.cz + 2.1, x1: -(TW.hx + 0.5), z1: TW.cz + 1.05, y1: 6.3, rungs: 12 });
  // --- nave: joists + partial boards
  const joistC = () => vary(P.timberLight, rnd, 0.07);
  for (let i = 0; i < 6; i += 1) {
    const z = -4.1 + i * 1.38;
    addBeam(mesh, { from: [-halfW - 0.05, floorY - 0.07, z], to: [halfW + 0.05, floorY - 0.07, z], width: 0.14, height: 0.2, bevel: 0.022, color: joistC() });
  }
  addBeam(mesh, { from: [-halfW, floorY + 0.06, -halfD], to: [halfW, floorY + 0.06, -halfD], width: 0.18, height: 0.2, bevel: 0.024, color: joistC() });
  addBeam(mesh, { from: [-halfW, floorY + 0.06, halfD], to: [halfW, floorY + 0.06, halfD], width: 0.18, height: 0.2, bevel: 0.024, color: joistC() });
  addBeam(mesh, { from: [-halfW, floorY + 0.06, -halfD], to: [-halfW, floorY + 0.06, TW.cz - TW.hx], width: 0.18, height: 0.2, bevel: 0.024, color: joistC() });
  addBeam(mesh, { from: [halfW, floorY + 0.06, -halfD], to: [halfW, floorY + 0.06, TW.cz - TW.hx], width: 0.18, height: 0.2, bevel: 0.024, color: joistC() });
  if (!getLod1()) {
    for (let i = 0; i < 9; i += 1) {
      const z = -4.7 + i * 0.34;
      addBox(mesh, { center: [-1.45, floorY + 0.09, z], size: [2.85, 0.05, 0.32], bevel: 0.014, color: vary(i % 2 ? P.plankPale : P.timberLight, rnd, 0.07), basis: eulerBasis([0, (rnd() - 0.5) * 0.8, 0]) });
    }
  }
  // walls already built: back 3 bays + rear 2 bays each side
  for (const w of NAVE_WALLS) {
    const built = w.side === 'back' || ((w.side === 'left' || w.side === 'right') && (w.z === -4 || w.z === -2));
    if (built) kitWall(mesh, tint, w); else if (getLod1()) { /* open framing in LOD1 */ } else { /* open framing below */ }
  }
  // timber framing on the open bays
  const studC = () => vary(P.timberLight, rnd, 0.06);
  const plateY = wallTop - 0.08;
  const posts = [[-halfW, -3], [-halfW, -1], [-halfW, 1], [-halfW, 3], [-halfW, halfD], [halfW, -3], [halfW, -1], [halfW, 1], [halfW, 3], [halfW, halfD], [-1, halfD], [1, halfD], [-halfW, -halfD], [halfW, -halfD]];
  for (const [x, z] of posts) addBox(mesh, { center: [x, floorY + storey / 2, z], size: [0.2, storey, 0.2], bevel: 0.026, color: studC() });
  for (const [a, b] of [[[-halfW, -halfD], [-halfW, halfD]], [[halfW, -halfD], [halfW, halfD]], [[-halfW, halfD], [halfW, halfD]], [[-halfW, -halfD], [halfW, -halfD]]]) {
    addBeam(mesh, { from: [a[0], plateY, a[1]], to: [b[0], plateY, b[1]], width: 0.18, height: 0.2, bevel: 0.024, color: studC() });
    addBeam(mesh, { from: [a[0], floorY + 1.55, a[1]], to: [b[0], floorY + 1.55, b[1]], width: 0.12, height: 0.14, bevel: 0.018, color: studC() });
  }
  if (!getLod1()) {
    // studs between the posts on the right side bays z=-1..5 and the front bay
    for (const z of [-1.0, 1.0, 3.0]) addBox(mesh, { center: [halfW, floorY + storey / 2, z], size: [0.14, storey, 0.14], bevel: 0.018, color: studC() });
    for (const x of [-2.0, 0.0, 2.0]) addBox(mesh, { center: [x, floorY + storey / 2, halfD], size: [0.14, storey, 0.14], bevel: 0.018, color: studC() });
    // diagonal braces on two open bays
    addBeam(mesh, { from: [-halfW, floorY + 0.15, 3.05], to: [-halfW, wallTop - 0.2, 1.0], width: 0.11, height: 0.13, bevel: 0.018, color: studC(), up: [1, 0, 0] });

    addBeam(mesh, { from: [halfW, floorY + 0.15, -0.95], to: [halfW, wallTop - 0.2, 1.0], width: 0.11, height: 0.13, bevel: 0.018, color: studC(), up: [1, 0, 0] });
  }
  // roof skeleton: ridge pole, rafter pairs, purlins, battens; back-left roof patch already tiled
  const ridgeY = ridgeTop - 0.22, xEave = 4.05, yEave = wallTop - 0.72;
  const slopeY = (x) => ridgeY + (yEave - ridgeY) * (Math.abs(x) / xEave);
  if (getLod1()) {
    // far LOD: plain roof frame (ridge + 2 slope slabs for the tiled quadrant + outline rafters)
    addBox(mesh, { center: [0, ridgeY, -1.3], size: [0.2, 0.24, 8.8], bevel: 0, color: P.timber });
    addSlabRoof(mesh, { yRidge: ridgeY + 0.1, yEave: yEave + 0.1, xEave, z0: -5.9, z1: -1.4, col: P.slate, colDark: P.slateDark });
    for (const z of [-5.5, -3.5, -1.4, 0.6, 2.6]) for (const sx of [-1, 1]) addBox(mesh, { center: [sx * xEave * 0.5, (ridgeY + yEave) / 2, z], size: [Math.hypot(xEave, ridgeY - yEave), 0.12, 0.12], bevel: 0, color: P.timber, basis: eulerBasis([0, 0, sx * Math.atan2(-(ridgeY - yEave), xEave) / DEG]) });
  } else {
    addBeam(mesh, { from: [0, ridgeY, -halfD - 0.7], to: [0, ridgeY, TW.cz - TW.hx + 0.15], width: 0.2, height: 0.24, bevel: 0.028, color: vary(P.timber, rnd, 0.05) });
    for (let i = 0; i < 10; i += 1) {
      const z = -5.35 + i * 0.92;
      for (const sx of [-1, 1]) addBeam(mesh, { from: [sx * 0.06, ridgeY - 0.08, z], to: [sx * xEave, yEave, z], width: 0.1, height: 0.14, bevel: 0.02, color: vary(P.timberLight, rnd, 0.06), up: [0, 0, 1] });
    }
    for (const frac of [0.36, 0.7]) for (const sx of [-1, 1]) {
      const x = sx * xEave * frac;
      addBeam(mesh, { from: [x, slopeY(x) + 0.02, -halfD - 0.65], to: [x, slopeY(x) + 0.02, TW.cz - TW.hx + 0.1], width: 0.09, height: 0.1, bevel: 0.014, color: vary(P.timber, rnd, 0.05) });
    }
    // battens only on the open right slope + front-left (not under the tiled patch)
    for (const sx of [-1, 1]) for (let k = 1; k <= 4; k += 1) {
      const x = sx * xEave * (k * 0.2);
      const zA = sx < 0 ? -1.4 : -halfD - 0.65;
      addBeam(mesh, { from: [x, slopeY(x) + 0.1, zA], to: [x, slopeY(x) + 0.1, TW.cz - TW.hx + 0.1], width: 0.055, height: 0.055, bevel: 0.01, color: vary(P.plankPale, rnd, 0.06) });
    }
    // tiled patch: back-left quadrant of the pack roof
    addKit(mesh, 'Roof_RoundTiles_6x10', { x: 0, y: wallTop + 0.04, z: 0 }, { colorFn: tint, filter: (c) => c[2] < -2.55 + 0.3 * hash3(c[0] * 2.1, 1.7, c[2] * 2.1) && c[0] < 0.25 });
    // back gable truss
    addBeam(mesh, { from: [-halfW - 0.12, wallTop - 0.02, -halfD], to: [0, wallTop + 4.35, -halfD], width: 0.12, height: 0.16, bevel: 0.022, color: studC(), up: [0, 0, 1] });
    addBeam(mesh, { from: [halfW + 0.12, wallTop - 0.02, -halfD], to: [0, wallTop + 4.35, -halfD], width: 0.12, height: 0.16, bevel: 0.022, color: studC(), up: [0, 0, 1] });
    addBox(mesh, { center: [0, wallTop + 1.75, -halfD], size: [0.14, 3.4, 0.14], bevel: 0.02, color: studC() });
    addBeam(mesh, { from: [-1.6, wallTop + 1.25, -halfD], to: [1.6, wallTop + 1.25, -halfD], width: 0.12, height: 0.14, bevel: 0.018, color: studC() });
  }
  // site stacks + trestle + stone heap
  if (!getLod1()) {
    addSiteStacks(mesh, rnd, { x: -4.35, z: -1.3, timber: 8, bricks: 0, stones: 0, tub: false });
    addSiteStacks(mesh, rnd, { x: 4.05, z: 1.2, timber: 0, bricks: 0, stones: 12, tub: true, trestle: [2.55, 6.1, 10] });
    for (let r = 0; r < 4; r += 1) for (let k = 0; k < 3 - (r % 2); k += 1) addStone(mesh, rnd, { center: [3.95 + (r % 2 ? 0.16 : 0), 0.07 + r * 0.125, 2.55 + k * 0.26], size: [0.32, 0.12, 0.24], color: mixc(P.stone[1], hex('#9a6248'), 0.3), rotY: (rnd() - 0.5) * 8, bevel: 0.024 });
  }
  return {
    mesh,
    colliders: [
      { center: [0, 3.4, TW.cz], size: [3.7, 6.8, 3.7] },              // tower built to 7.9 m
      { center: [0, 3, -halfD - 0.05], size: [6.5, 6, 0.55] },        // back wall (built)
      { center: [-halfW - 0.05, 3, -3.0], size: [0.55, 6, 4.4] },     // left rear bays built
      { center: [halfW + 0.05, 3, -3.0], size: [0.55, 6, 4.4] },      // right rear bays built
      { center: [0, 2.6, frontZ + 0.72], size: [4.5, 5.2, 1.0] },     // tower front scaffold
      { center: [-(TW.hx + 0.72), 2.6, TW.cz], size: [1.0, 5.2, 3.9] }, // tower left scaffold
      { center: [-4.4, 0.55, -1.3], size: [1.1, 1.1, 2.4] },          // timber stack
      { center: [4.1, 0.55, 2.9], size: [1.1, 1.1, 1.9] },            // stone + brick pile
    ],
  };
}

// ─────────────────────────────────────────────────────────────────────────────────────────────
runBuilding({
  assetId: ASSET_ID,
  name: 'Church (faith landmark)',
  rootPrefix: 'Church',
  budget: 30000,
  lodDistance: 60,
  doorDirection: '+Z',
  footprint: { width: 9.6, depth: 14.6, wall_w: 6.0, wall_d: 10.0, tower: 3.5, note: 'nave wall centre planes 6.0 x 10.0 m; tower 3.5 x 3.5 m centred on the +Z facade, front face z=+6.7; spire overhang ~4.7 m; overall incl. rubble/falls in destroyed state' },
  regionTag: 'temperate_village',
  pivot: 'ground centre of the 6 x 10 m nave wall rectangle (tower sits on the +Z facade)',
  doorClearance: { x_min: -0.56, x_max: 0.56, z: 6.7, height: 2.45, note: 'tower front door opens into the vestibule; tower rear doorway (x -0.56..0.56, z 3.2) leads into the nave; intact colliders leave both walkable' },
  extraMeta: {
    landmark: 'region_landmark',
    silhouette: 'steeple + tall slate spire + gold cross, tallest asset of the faith set (~22.9 m)',
    kit_parts_used: ['Roof_RoundTiles_6x10', 'Roof_Front_Brick6', 'Wall_Plaster_Straight', 'Wall_Plaster_Straight_Base', 'Wall_UnevenBrick_Straight', 'DoorFrame_Round_WoodDark', 'Door_4_Round', 'Floor_Brick'],
    states: undefined,
  },
  states: [
    ['under_construction', buildUnderConstruction],
    ['intact', buildIntact],
    ['damaged', buildDamaged],
    ['destroyed', buildDestroyed],
  ],
}).catch((err) => { console.error(err); process.exit(1); });
