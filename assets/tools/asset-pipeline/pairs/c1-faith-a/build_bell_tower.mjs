#!/usr/bin/env node
// build_bell_tower.mjs - Pair C Wave 1: BELL TOWER (free-standing, tall and narrow; 4 states).
// 3.0 x 3.0 m masonry shaft with 4 corner buttresses, timber fighting gallery around the top,
// open belfry with bronze bell, tall slate spire, gold cross. Budget 15 000 triangles per state.
//
//   node assets/tools/asset-pipeline/pairs/c1-faith-a/build_bell_tower.mjs [--no-lod] [--stats]
import {
  ColourMesh, P, STAINED, addBox, addBeam, addBlob, addSpike, addDiamond, addCross, addBell, addSpire, addRubblePile,
  addLathe, addStone, addLancet, addBanner, addLadder, addScaffoldX, addScaffoldZ, addSiteStacks, addRectPlinth,
  addMasonryTower, addStringCourse, addButtress, addBelfry, addTowerTop, addKit, kitTris, addMesh,
  faithKitColor, scorchAt, addWeatherStreaks, addSpireBreakFaces, addSlateHeap, clamp01, smooth, pick, vary, hex, mixc, scalec, hash3, rng, eulerBasis, vadd, vsub, vmul, vlen, DEG,
  setLod1, runBuilding, getLod1,
} from './lib_faith.mjs';
import { mulBasis } from './lib_gate.mjs';

const ASSET_ID = 'bell_tower';
const half = 1.5;
const floorY = 0.40, shaftTop = 11.0, belfryTop = 13.8, spireHalf = 1.9, spireH = 5.85;
const frontZ = half;
const roofY = () => 0;

function addDoor(mesh, tint, { open = 0 } = {}) {
  if (getLod1()) {
    addBox(mesh, { center: [0, floorY + 1.24, frontZ + 0.05], size: [1.5, 2.48, 0.22], bevel: 0, color: P.stone[2] });
    addBox(mesh, { center: [0, floorY + 1.14, frontZ + 0.12], size: [1.06, 2.25, 0.1], bevel: 0, color: P.timberDark });
    return;
  }
  addKit(mesh, 'DoorFrame_Round_WoodDark', { x: 0, y: floorY, z: frontZ }, { colorFn: tint });
  if (!open) { addKit(mesh, 'Door_1_Round', { x: -0.555, y: floorY + 0.01, z: frontZ + 0.01 }, { colorFn: tint }); return; }
  const hingeX = -0.56, pivotZ = frontZ + 0.08, ang = open * DEG, c = Math.cos(ang), s = Math.sin(ang);
  for (const t of kitTris('Door_1_Round')) {
    const [a, b, cc] = t.p.map((p) => [hingeX + p[0] * c + p[2] * s, floorY + 0.02 + p[1], pivotZ - p[0] * s + p[2] * c]);
    mesh.tri(a, b, cc, tint(t.c, t.mat, vmul(vadd(vadd(a, b), cc), 1 / 3)));
  }
}
function addSteps(mesh, rnd) {
  addBox(mesh, { center: [0, floorY - 0.01, frontZ + 0.06], size: [1.9, 0.13, 0.42], bevel: 0.035, color: vary(mixc(P.stone[2], P.stoneLight, 0.25), rnd, 0.05) });
  addBox(mesh, { center: [0, floorY - 0.14, frontZ + 0.34], size: [2.2, 0.16, 0.34], bevel: 0.035, color: vary(P.step, rnd, 0.05) });
  addBox(mesh, { center: [0, floorY - 0.29, frontZ + 0.64], size: [2.5, 0.16, 0.34], bevel: 0.035, color: vary(P.stone[1], rnd, 0.05) });
}
/** Timber fighting gallery (hoarding) ringing the tower below the belfry. */
function addGallery(mesh, rnd, { yG, skipSide = null, broken = false } = {}) {
  const out = 0.64, plankW = 0.44;
  const sides = [
    { name: 'front', dx: 0, dz: 1, rotY: 0 }, { name: 'right', dx: 1, dz: 0, rotY: 90 },
    { name: 'back', dx: 0, dz: -1, rotY: 180 }, { name: 'left', dx: -1, dz: 0, rotY: -90 },
  ];
  const postC = () => vary(P.timberDark, rnd, 0.07);
  for (const s of sides) {
    if (skipSide && skipSide(s.name)) continue;
    const len = 2 * (half + out) - 0.02;
    const tx = s.dz, tz = -s.dx;
    const sideBroken = broken && s.name === 'right';
    // deck planks: three staggered board rows, alternating timber tones (outer row sags on broken side)
    for (let k = 0; k < 3; k += 1) {
      if (getLod1() && k !== 1) continue;
      const off = half + 0.1 + k * plankW;
      const sag = sideBroken && k === 2 ? -16 : 0;
      const col = vary(k % 2 ? mixc(P.timberLight, P.plankPale, 0.35) : mixc(P.timber, P.plankPale, 0.42), rnd, 0.09);
      const c = [s.dx * off, yG, s.dz * off];
      addBox(mesh, { center: c, size: getLod1() ? [len, 0.1, out * 2] : [len, 0.075, plankW + 0.03], bevel: getLod1() ? 0 : 0.014, color: col, edgeColor: scalec(col, 1.15), basis: eulerBasis([sag, s.rotY, 0]) });
    }
    if (!getLod1()) {
      // joists under the deck + diagonal support brackets
      for (const po of [half + 0.08, half + out - 0.06]) {
        addBox(mesh, { center: [s.dx * po, yG - 0.07, s.dz * po], size: [len, 0.1, 0.1], bevel: 0, color: vary(P.timberDark, rnd, 0.06), basis: eulerBasis([0, s.rotY, 0]) });
      }
      for (const sg of [-1, 1]) {
        const a = [s.dx * (half + 0.02) + tx * sg * 1.05, yG - 0.95, s.dz * (half + 0.02) + tz * sg * 1.05];
        const b = [s.dx * (half + out - 0.08) + tx * sg * 1.05, yG - 0.14, s.dz * (half + out - 0.08) + tz * sg * 1.05];
        addBeam(mesh, { from: a, to: b, width: 0.1, height: 0.12, bevel: 0, color: vary(P.timberDark, rnd, 0.06) });
      }
      // cut plank ends poking past the corner posts
      for (const sg of [-1, 1]) {
        addBox(mesh, { center: [s.dx * (half + 0.1 + plankW) + tx * sg * (half + out - 0.02), yG + 0.01, s.dz * (half + 0.1 + plankW) + tz * sg * (half + out - 0.02)], size: [0.16, 0.075, 0.16], bevel: 0, color: vary(P.plankPale, rnd, 0.1) });
      }
    }
    // railing: corner posts (taller, capped), mid balusters, top + mid rails
    const railOff = half + out - 0.06;
    const rl = 2 * (half + out) - 0.12;
    if (!sideBroken) {
      const postSgs = getLod1() ? [0] : [-1, 0, 1];
      for (const sg of postSgs) {
        const px = s.dx * railOff + tx * sg * (half + out - 0.12);
        const pz = s.dz * railOff + tz * sg * (half + out - 0.12);
        const ph = getLod1() ? 0.9 : (sg === 0 ? 0.92 : 1.12);
        addBox(mesh, { center: [px, yG + ph / 2, pz], size: [0.1, ph, 0.1], bevel: getLod1() ? 0 : 0.016, color: sg === 0 ? vary(P.timber, rnd, 0.07) : postC() });
        if (!getLod1() && sg !== 0) addBox(mesh, { center: [px, yG + ph + 0.05, pz], size: [0.17, 0.08, 0.17], bevel: 0, color: P.timberDark, edgeColor: P.timberLight });
      }
      if (!getLod1()) for (const sg of [-0.5, 0.5]) {
        const px = s.dx * railOff + tx * sg * (half + out - 0.1);
        const pz = s.dz * railOff + tz * sg * (half + out - 0.1);
        addBox(mesh, { center: [px, yG + 0.68, pz], size: [0.055, 0.38, 0.055], bevel: 0, color: vary(P.timber, rnd, 0.08), basis: eulerBasis([0, s.rotY, 0]) });
      }
    }
    addBox(mesh, { center: [s.dx * railOff, yG + 0.94, s.dz * railOff], size: sideBroken ? [rl * 0.55, 0.085, 0.11] : [rl, 0.085, 0.11], bevel: getLod1() ? 0 : 0.018, color: vary(P.timberDark, rnd, 0.06), basis: eulerBasis([sideBroken ? -6 : 0, s.rotY, 0]) });
    if (!getLod1()) addBox(mesh, { center: [s.dx * railOff, yG + 0.5, s.dz * railOff], size: sideBroken ? [rl * 0.4, 0.06, 0.075] : [rl, 0.06, 0.075], bevel: 0, color: vary(P.timber, rnd, 0.06), basis: eulerBasis([0, s.rotY, 0]) });
  }
}
function addMedallion(mesh, { x, y, z, rotY = 0, r = 0.52 }) {
  const bY = eulerBasis([0, rotY, 0]);
  const at = (lx, ly, lz) => [x + bY[0][0] * lx + bY[0][2] * lz, y + ly, z + bY[2][0] * lx + bY[2][2] * lz];
  if (getLod1()) {
    const pts = Array.from({ length: 8 }, (_, i) => at(Math.cos((i / 8) * Math.PI * 2) * r, Math.sin((i / 8) * Math.PI * 2) * r, 0.05));
    for (let i = 0; i < 8; i += 1) mesh.tri(at(0, 0, 0.02), pts[i], pts[(i + 1) % 8], P.stone[2]);
    return;
  }
  // carved stone roundel replacing a clock: ring of 8 tangent blocks + recessed dark disc + gold cross boss
  const disc = Array.from({ length: 10 }, (_, i) => at(Math.cos((i / 10) * Math.PI * 2) * r * 0.86, Math.sin((i / 10) * Math.PI * 2) * r * 0.86, 0.035));
  for (let i = 0; i < 10; i += 1) mesh.tri(at(0, 0, 0.035), disc[i], disc[(i + 1) % 10], mixc(P.stoneDark, P.slateDark, 0.4));
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2;
    const c = at(Math.cos(a) * r * 0.94, Math.sin(a) * r * 0.94, 0.08);
    addBox(mesh, { center: c, size: [0.36, 0.16, 0.2], bevel: 0.032, color: vary(P.stone[2], () => 0.5, 0.0), edgeColor: P.stoneLight, basis: mulBasis(bY, eulerBasis([0, 0, (a * 180) / Math.PI + 90])) });
  }
  // gold ring + cross relief
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    addBox(mesh, { center: at(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, 0.06), size: [0.12, 0.12, 0.07], bevel: 0.02, color: P.gold, edgeColor: P.goldLight, basis: mulBasis(bY, eulerBasis([0, 0, (a * 180) / Math.PI])) });
  }
  addBox(mesh, { center: at(0, 0, 0.07), size: [0.12, r * 1.25, 0.1], bevel: 0.025, color: P.gold, edgeColor: P.goldLight, basis: bY });
  addBox(mesh, { center: at(0, r * 0.14, 0.075), size: [r * 0.82, 0.12, 0.1], bevel: 0.025, color: P.gold, edgeColor: P.goldLight, basis: bY });
  addDiamond(mesh, at(0, 0, 0.12), 0.09, P.goldLight, 1.0);
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
function buildIntact() {
  const mesh = new ColourMesh(); const rnd = rng(3101); const tint = faithKitColor();
  addRectPlinth(mesh, rnd, { x0: -half - 0.06, x1: half + 0.06, z0: -half - 0.06, z1: half + 0.06, h: floorY, skip: (side, along) => side === 'front' && Math.abs(along) < 0.95, gapMask: (side, along) => side === 'front' && along === null, blockW: 0.82 });
  addSteps(mesh, rnd);
  // shaft: lower plain-quoin courses, upper bevelled quoins
  addMasonryTower(mesh, rnd, { halfX: half, y0: floorY, y1: 8.4, courseH: 0.5, wallT: 0.42, quoin: 0.44, blocks: 2, quoinBevel: false });
  addMasonryTower(mesh, rnd, { halfX: half, y0: 8.4, y1: shaftTop, courseH: 0.5, wallT: 0.42, quoin: 0.44, blocks: 2, quoinBevel: true });
  for (const y of [4.15, 8.3]) addStringCourse(mesh, rnd, { halfX: half, y, h: 0.2, out: 0.13 });
  addStringCourse(mesh, rnd, { halfX: half, y: shaftTop - 0.08, h: 0.28, out: 0.17 });
  addWeatherStreaks(mesh, { halfX: half, ys: [4.15, 8.3], perFace: 2, len: 1.15 });
  // 4 heavy corner buttresses, stepped: full height to gallery
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) addButtress(mesh, rnd, { x: sx * half, z: sz * half, sx, sz, h: 6.8, w: 0.62, d: 0.62 });
  // door + steps
  addDoor(mesh, tint);
  // narrow lancet slits (staggered heights for a defensive read)
  addLancet(mesh, { x: 0, y: 5.75, z: frontZ + 0.03, rotY: 0, w: 0.68, h: 1.95, rows: 3, cols: 1, glow: 0.85, seed: 61 });
  addLancet(mesh, { x: half + 0.03, y: 6.05, z: 0, rotY: 90, w: 0.68, h: 1.95, rows: 3, cols: 1, glow: 0.85, seed: 67 });
  addLancet(mesh, { x: -(half + 0.03), y: 6.05, z: 0, rotY: -90, w: 0.68, h: 1.95, rows: 3, cols: 1, glow: 0.85, seed: 71 });
  addLancet(mesh, { x: 0, y: 5.45, z: -(half + 0.03), rotY: 180, w: 0.68, h: 1.95, rows: 3, cols: 1, glow: 0.85, seed: 73 });
  // carved roundel on the front face between the door and the lancet
  addMedallion(mesh, { x: 0, y: 3.35, z: frontZ + 0.03, rotY: 0, r: 0.5 });
  // timber gallery below the belfry
  addGallery(mesh, rnd, { yG: shaftTop - 0.42 });
  // belfry + spire + cross
  addBelfry(mesh, rnd, { cz: 0, half, y0: shaftTop, y1: belfryTop, bellS: 1.38, quad: 0.62 });
  addTowerTop(mesh, rnd, { cz: 0, half, yTop: belfryTop, spireHalf, spireH, crossH: 1.7, spireRows: 11 });
  // small blue/gold banner hung on the front gallery rail
  addBanner(mesh, { x: 0, y: shaftTop - 0.36, z: half + 0.68, rotY: 0, w: 0.62, h: 1.15, col: P.clothBlue, trim: P.clothGold, sway: 0.3 });
  // ground clutter: two barrels, rope coil (stacked rings), pot
  if (!getLod1()) {
    for (const [bx, bz, r, h] of [[1.95, 1.05, 0.29, 0.7], [2.25, 0.35, 0.25, 0.6]]) {
      const stave = [0.86, 1.0, 1.06, 1.0, 0.88];
      addLathe(mesh, { x: bx, y: 0, z: bz, sides: 12, profile: stave.map((k, i) => [r * k, [0, 0.15, 0.35, 0.55, 0.7][i] * (h / 0.7)]), colFn: (band, i) => (band < 0 ? P.timberDark : i % 2 ? vary(P.timber, rnd, 0.08) : vary(scalec(P.timber, 0.86), rnd, 0.08)) });
      for (const [hy, hr] of [[0.16, r * 1.01], [0.53, r * 1.03]]) addLathe(mesh, { x: bx, y: hy * (h / 0.7), z: bz, sides: 12, profile: [[hr + 0.012, 0], [hr + 0.012, 0.045]], colFn: (b, i) => (i % 2 ? P.iron : P.ironLight), capTop: false, capBottom: false });
    }
    addLathe(mesh, { x: -1.95, y: 0.05, z: 0.6, sides: 12, profile: [[0.24, 0.06], [0.3, 0.0], [0.32, 0.08], [0.26, 0.15], [0.14, 0.15]], colFn: (b, i) => (b < 0 ? P.timberDark : i % 2 ? P.straw : scalec(P.straw, 0.86)) });
    addLathe(mesh, { x: -2.0, y: 0, z: -0.15, sides: 8, profile: [[0.08, 0], [0.14, 0.08], [0.17, 0.2], [0.14, 0.26], [0.1, 0.27], [0.09, 0.22]], colFn: (b, i) => (b < 0 ? P.clayDark : i % 2 ? P.clay : scalec(P.clay, 0.86)) });
  }
  return {
    mesh,
    colliders: [
      { center: [-half + 0.21, 4.0, 0], size: [0.42, 8.0, 3.1] },        // left wall
      { center: [half - 0.21, 4.0, 0], size: [0.42, 8.0, 3.1] },         // right wall
      { center: [0, 4.0, -half + 0.21], size: [2.3, 8.0, 0.42] },        // back wall
      { center: [-1.08, 4.0, frontZ - 0.21], size: [0.92, 8.0, 0.42] },  // front left of door
      { center: [1.08, 4.0, frontZ - 0.21], size: [0.92, 8.0, 0.42] },   // front right of door
    ],
  };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
function buildDamaged() {
  const mesh = new ColourMesh(); const rnd = rng(3202);
  const hit = [half + 0.1, 5.9, 0.25];
  const tint = faithKitColor((col, mat, c) => scorchAt(hit, 2.6, 1)(col, mat, c));
  addRectPlinth(mesh, rnd, { x0: -half - 0.06, x1: half + 0.06, z0: -half - 0.06, z1: half + 0.06, h: floorY, skip: (side, along) => (side === 'front' && Math.abs(along) < 0.95) || (side === 'right' && Math.abs(along) < 0.4), gapMask: (side, along) => side === 'front' && along === null, blockW: 0.82, darken: 0.12 });
  addSteps(mesh, rnd);
  // breach high on the right face (y 4.6..7.4) + rising soot
  const dark = (y) => 0.1 + 0.42 * smooth(3.6, 8.0, y) * (0.55 + 0.45 * hash3(y * 2.9, 1.3, 0.7));
  const skip = (side, ym, k) => side === 'right' && Math.hypot((ym - 6.0) / 1.25, (k - 0.55) / 0.78) < 1.0 + 0.25 * (hash3(ym * 1.9, k * 2.3, 5.5) - 0.5);
  addMasonryTower(mesh, rnd, { halfX: half, y0: floorY, y1: 8.4, courseH: 0.5, wallT: 0.42, quoin: 0.44, blocks: 2, quoinBevel: false, darkenFn: dark, skip });
  addMasonryTower(mesh, rnd, { halfX: half, y0: 8.4, y1: shaftTop, courseH: 0.5, wallT: 0.42, quoin: 0.44, blocks: 2, quoinBevel: true, darkenFn: dark });
  for (const y of [4.15, 8.3]) addStringCourse(mesh, rnd, { halfX: half, y, h: 0.2, out: 0.13, skip: (n) => n === 'right' && y < 6 });
  addStringCourse(mesh, rnd, { halfX: half, y: shaftTop - 0.08, h: 0.28, out: 0.17 });
  addWeatherStreaks(mesh, { halfX: half, ys: [4.15, 8.3], perFace: 2, len: 1.3, skip: (n) => n === 'right' });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) addButtress(mesh, rnd, { x: sx * half, z: sz * half, sx, sz, h: 6.8, w: 0.62, d: 0.62, darken: sx > 0 ? 0.3 : 0.1 });
  addDoor(mesh, tint, { open: -42 });
  addLancet(mesh, { x: 0, y: 5.75, z: frontZ + 0.03, rotY: 0, w: 0.68, h: 1.95, rows: 3, cols: 1, glow: 0.6, seed: 61, broken: 0.3 });
  addLancet(mesh, { x: half + 0.03, y: 6.05, z: 0, rotY: 90, w: 0.68, h: 1.95, rows: 3, cols: 1, glow: 0.4, seed: 67, broken: 1.0 });
  addLancet(mesh, { x: -(half + 0.03), y: 6.05, z: 0, rotY: -90, w: 0.68, h: 1.95, rows: 3, cols: 1, glow: 0.5, seed: 71, broken: 0.25 });
  addLancet(mesh, { x: 0, y: 5.45, z: -(half + 0.03), rotY: 180, w: 0.68, h: 1.95, rows: 3, cols: 1, glow: 0.5, seed: 73, broken: 0.4 });
  addMedallion(mesh, { x: 0, y: 3.35, z: frontZ + 0.03, rotY: 0, r: 0.5 });
  addGallery(mesh, rnd, { yG: shaftTop - 0.42, broken: true });
  if (getLod1()) {
    // far LOD: dark breach + soot streak on the right face so damaged reads apart from intact
    addBox(mesh, { center: [half + 0.015, 6.0, 0.08], size: [0.05, 2.5, 1.55], bevel: 0, color: mixc(P.soot, P.char, 0.4) });
    addBox(mesh, { center: [half - 0.2, 9.2, -0.3], size: [0.6, 2.4, 1.6], bevel: 0, color: mixc(P.soot, P.stoneDark, 0.5) });
  }
  addBelfry(mesh, rnd, { cz: 0, half, y0: shaftTop, y1: belfryTop, bellS: 1.38, quad: 0.62, damage: 0.55 });
  addTowerTop(mesh, rnd, { cz: 0, half, yTop: belfryTop, spireHalf, spireH, crossH: 1.7, spireRows: 11, tiltPinnacles: 1 });
  addBanner(mesh, { x: 0, y: shaftTop - 0.36, z: half + 0.68, rotY: 0, w: 0.62, h: 1.05, col: mixc(P.clothBlue, P.soot, 0.28), trim: P.clothGold, sway: 0.6, emblem: false });
  // rubble at the right base + fallen blocks from the breach + a snapped gallery plank
  addRubblePile(mesh, rnd, { cx: 2.35, cz: 0.35, rx: 0.7, rz: 1.2, count: 13, yMax: 0.45, big: 0.34, small: 0.12, darken: 0.35, tiles: 0 });
  if (!getLod1()) {
    addBox(mesh, { center: [2.5, 0.11, 1.75], size: [2.1, 0.075, 0.4], bevel: 0.016, color: mixc(P.plankPale, P.char, 0.35), basis: eulerBasis([0, 64, 4]) });
    addBox(mesh, { center: [2.1, 0.9, -0.9], size: [0.42, 0.3, 0.34], bevel: 0.035, color: mixc(P.stone[1], P.char, 0.5), basis: eulerBasis([18, 30, 12]) });
    // charred beam poking through the breach
    addBeam(mesh, { from: [0.3, 5.4, 0.2], to: [half + 0.5, 6.5, 0.5], width: 0.14, height: 0.17, bevel: 0.024, color: mixc(P.timberDark, P.char, 0.6) });
    addSpike(mesh, { at: [half + 0.5, 6.5, 0.5], dir: [0.8, 0.5, 0.2], len: 0.24, r: 0.06, sides: 4, color: P.charMid });
  }
  return {
    mesh,
    colliders: [
      { center: [-half + 0.21, 4.0, 0], size: [0.42, 8.0, 3.1] },
      { center: [half - 0.21, 4.0, -0.85], size: [0.42, 8.0, 1.4] },
      { center: [half - 0.21, 4.0, 0.95], size: [0.42, 8.0, 1.2] },
      { center: [half + 0.05, 0.95, 0.05], size: [0.55, 1.9, 1.5] },   // breached bay low stub
      { center: [0, 4.0, -half + 0.21], size: [2.3, 8.0, 0.42] },
      { center: [-1.08, 4.0, frontZ - 0.21], size: [0.92, 8.0, 0.42] },
      { center: [1.08, 4.0, frontZ - 0.21], size: [0.92, 8.0, 0.42] },
    ],
  };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
function buildDestroyed() {
  const mesh = new ColourMesh(); const rnd = rng(3303);
  const dark = (y) => 0.25 + 0.42 * smooth(1.2, 4.5, y);
  const top = (k) => 2.6 + 1.75 * hash3(k * 3.3, 0.8, 2.4);
  addMasonryTower(mesh, rnd, {
    halfX: half, y0: floorY, y1: 4.9, courseH: 0.46, wallT: 0.42, quoin: 0.44, blocks: 2, quoinBevel: true, darkenFn: dark,
    skip: (side, ym, k) => ym > top(k + side.length) || (ym > 2.2 && hash3(ym * 2.7 + k * 1.9, side.length * 3.1, 0.7) > 0.8),
  });
  if (getLod1()) {
    for (const [dx2, dz2, hh] of [[-0.9, -0.8, 1.2], [0.5, -0.9, 0.85], [0.8, 0.7, 1.05], [-0.4, 0.9, 0.7]]) {
      addBox(mesh, { center: [dx2, 4.9 + hh / 2 - 0.25, dz2], size: [1.0, hh, 1.0], bevel: 0, color: mixc(P.stone[2], P.char, 0.35), basis: eulerBasis([(rnd() - 0.5) * 8, rnd() * 30, (rnd() - 0.5) * 8]) });
    }
  }
  // jagged stones on top of the stump
  if (!getLod1()) for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + 0.3, rr = 1.2;
    addStone(mesh, rnd, { center: [Math.cos(a) * rr, 4.55 + rnd() * 0.4, Math.sin(a) * rr], size: [0.5, 0.45 + rnd() * 0.28, 0.4], darken: 0.55 + rnd() * 0.3, rotY: rnd() * 60, tiltX: (rnd() - 0.5) * 26, tiltZ: (rnd() - 0.5) * 26 });
  }
  // fallen spire: lower burst section on its side (both ends grounded), tip section further out (+X)
  {
    const seg = new ColourMesh();
    addSpire(seg, { x: 0, z: 0, y0: 0, baseHalf: 1.5, topHalf: 0.72, height: 2.0, rows: 8, col: P.slate, colDark: P.slateDark, colLight: P.slateLight, rnd: rng(88), ribs: false, apex: false });
    const ang = -112 * DEG, c = Math.cos(ang), s = Math.sin(ang);
    const fn = (p) => [2.0 + p[0] * c - p[1] * s, Math.max(0.02, 1.55 + p[0] * s + p[1] * c), 0.35 + p[2]];
    addMesh(mesh, seg, fn, (t, k) => mixc(t.c[k], mixc(P.soot, P.char, hash3(t.v[0][0], t.v[0][1], t.v[0][2])), 0.15 + 0.14 * hash3(t.v[0][2] * 1.7, 2.1, 0.5)));
    addSpireBreakFaces(mesh, fn, { baseHalf: 1.5, topHalf: 0.72, height: 2.0, rnd: rng(880) });
    const seg2 = new ColourMesh();
    addSpire(seg2, { x: 0, z: 0, y0: 0, baseHalf: 0.7, topHalf: 0.12, height: 2.0, rows: 7, col: P.slate, colDark: P.slateDark, colLight: P.slateLight, rnd: rng(89), ribs: false, apex: true });
    const a2 = -107 * DEG, c2 = Math.cos(a2), s2 = Math.sin(a2);
    const fn2 = (p) => [4.05 + p[0] * c2 - p[1] * s2, Math.max(0.02, 0.73 + p[0] * s2 + p[1] * c2), 1.0 + p[2]];
    addMesh(mesh, seg2, fn2, (t, k) => mixc(t.c[k], P.soot, 0.13 + 0.14 * hash3(t.v[0][2] * 1.9, 1.3, 0.8)));
    addSpireBreakFaces(mesh, fn2, { baseHalf: 0.7, topHalf: 0.12, height: 2.0, rnd: rng(890), top: false });
  }
  // collapsed slate sheets spilling off the fallen spire
  addSlateHeap(mesh, rnd, { cx: 3.35, cz: 0.45, w: 1.5, d: 1.9, yaw: 14, rise: 0.52, yLow: 0.1, rows: getLod1() ? 2 : 4, cols: getLod1() ? 2 : 4, seed: 53, soot: 0.45 });
  addDiamond(mesh, [1.9, 0.22, 1.9], 0.18, P.gold, 1.0);
  addCross(mesh, { x: 1.95, y: 0.18, z: 1.75, h: 1.7, w: 0.88, thick: 0.13, color: P.gold, edgeColor: P.goldLight, rot: [84, 36, 0] });
  // fallen bell + tipped bell yoke beam
  addBell(mesh, { x: -1.55, y: 0.55, z: 2.3, s: 1.18, tilt: [78, 0, 22] });
  if (!getLod1()) addBeam(mesh, { from: [-2.3, 0.12, 2.85], to: [-0.3, 0.3, 2.15], width: 0.2, height: 0.22, bevel: 0.03, color: mixc(P.timberDark, P.char, 0.5) });
  // scattered gallery planks + charred beams
  if (!getLod1()) {
    const charCol = () => mixc(vary(P.timberDark, rnd, 0.06), P.char, 0.75);
    for (const [a, b] of [[[-0.9, 0.3, -1.4], [1.4, 1.15, 0.3]], [[1.2, 0.28, -1.5], [-0.5, 0.95, -0.3]], [[-1.3, 0.32, 0.8], [0.4, 1.25, -1.1]]]) addBeam(mesh, { from: a, to: b, width: 0.14, height: 0.17, bevel: 0.024, color: charCol() });
    for (const [px, pz, rot, tilt] of [[-2.2, 1.5, 64, 3], [1.0, 2.75, -18, -4], [-1.9, -1.7, 38, 6], [2.4, -1.2, 82, 2]]) {
      addBox(mesh, { center: [px, 0.1 + (rnd() - 0.5) * 0.1, pz], size: [2.0, 0.075, 0.4], bevel: 0.016, color: mixc(vary(P.plankPale, rnd, 0.08), P.char, 0.35), basis: eulerBasis([tilt, rot, 0]) });
    }
  }
  // gapped plinth
  addRectPlinth(mesh, rnd, {
    x0: -half - 0.06, x1: half + 0.06, z0: -half - 0.06, z1: half + 0.06, h: floorY, darken: 0.28, blockW: 0.82,
    gapMask: (side, along) => {
      if (along === null) return side === 'right' || side === 'front';
      const n = hash3(along * 2.3 + side.length * 7, 3.1, 4.2);
      if (side === 'right') return along > -0.6 || n > 0.4;
      if (side === 'front') return along > 0.2 || (along > -1.1 && n > 0.5);
      if (side === 'left') return along > -0.9 && n > 0.66;
      return n > 0.85;
    },
  });
  // rubble fields: stump base, fallen spire footprint (+X), bell side (-Z / +Z)
  addRubblePile(mesh, rnd, { cx: 0.2, cz: 0.2, rx: 1.9, rz: 1.9, count: 20, yMax: 0.7, big: 0.42, small: 0.14, darken: 0.45, tiles: 8 });
  addRubblePile(mesh, rnd, { cx: 3.2, cz: 0.5, rx: 1.5, rz: 1.6, count: 18, yMax: 0.55, big: 0.4, small: 0.13, darken: 0.4, tiles: 18 });
  addRubblePile(mesh, rnd, { cx: -1.4, cz: 2.3, rx: 1.0, rz: 0.9, count: 10, yMax: 0.3, big: 0.3, small: 0.12, darken: 0.5, tiles: 5 });
  addRubblePile(mesh, rnd, { cx: -1.4, cz: -1.5, rx: 0.9, rz: 0.9, count: 8, yMax: 0.3, big: 0.3, small: 0.12, darken: 0.5, tiles: 4 });
  return {
    mesh,
    colliders: [
      { center: [0, 2.3, 0], size: [3.1, 4.6, 3.1] },                // tower stump
      { center: [3.0, 1.15, 0.4], size: [3.3, 2.3, 2.6] },           // fallen spire segments
      { center: [-1.35, 0.55, 2.35], size: [1.9, 1.1, 1.5] },        // fallen bell + planks
      { center: [-1.5, 0.35, -1.6], size: [1.7, 0.7, 1.6] },         // rubble
    ],
  };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
function buildUnderConstruction() {
  const mesh = new ColourMesh(); const rnd = rng(3404);
  const tint = faithKitColor((col, mat, c) => { const ao = 0.86 + 0.14 * smooth(0, 0.8, c[1]); return scalec(col, ao * (1.04 + 0.06 * hash3(c[0], c[1], c[2]))); });
  addRectPlinth(mesh, rnd, { x0: -half - 0.06, x1: half + 0.06, z0: -half - 0.06, z1: half + 0.06, h: floorY, skip: (side, along) => side === 'front' && Math.abs(along) < 0.95, gapMask: (side, along) => side === 'front' && along === null, blockW: 0.82 });
  addSteps(mesh, rnd);
  // shaft under construction: 13 courses to ~6.9 m, fresh stone
  addMasonryTower(mesh, rnd, { halfX: half, y0: floorY, y1: 6.9, courseH: 0.5, wallT: 0.42, quoin: 0.44, blocks: 2, quoinBevel: true });
  addStringCourse(mesh, rnd, { halfX: half, y: 4.15, h: 0.2, out: 0.13 });
  addStringCourse(mesh, rnd, { halfX: half, y: 6.82, h: 0.26, out: 0.16 });
  addBox(mesh, { center: [0, 6.5, 0], size: [2.08, 0.06, 2.08], bevel: 0, color: mixc(P.soot, P.stoneDark, 0.35) });
  // door frame only + timber lintel over the future opening
  if (getLod1()) addBox(mesh, { center: [0, floorY + 1.24, frontZ + 0.05], size: [1.5, 2.48, 0.22], bevel: 0, color: P.stone[2] });
  else addKit(mesh, 'DoorFrame_Round_WoodDark', { x: 0, y: floorY, z: frontZ }, { colorFn: tint });
  // scaffolds: front + right side, 2-3 lifts
  addScaffoldX(mesh, rnd, { x0: -1.9, x1: 1.9, z: frontZ + 0.72, lifts: [1.65, 3.2, 4.75, 6.1], top: 6.95, poles: 4, planksAt: [3.2, 6.1], depth: 0.7 });
  addScaffoldZ(mesh, rnd, { z0: -half - 0.4, z1: half + 0.2, x: half + 0.72, lifts: [1.65, 3.25, 4.85, 6.15], top: 6.95, poles: 3, planksAt: [3.25, 6.15], depth: 0.7 });
  // hoist: jib beam over the shaft top, rope + stone block
  if (getLod1()) {
    addBox(mesh, { center: [0.2, 7.55, 0.3], size: [2.9, 0.22, 0.22], bevel: 0, color: P.timber, basis: eulerBasis([0, 24, 8]) });
    addBox(mesh, { center: [0.85, 5.75, 0.75], size: [0.06, 3.0, 0.06], bevel: 0, color: P.straw });
    addBox(mesh, { center: [0.85, 4.1, 0.75], size: [0.52, 0.4, 0.44], bevel: 0, color: P.stone[1] });
  } else {
    addBeam(mesh, { from: [-1.2, 7.35, -0.5], to: [1.35, 7.95, 1.05], width: 0.2, height: 0.24, bevel: 0.03, color: vary(P.timber, rnd, 0.06) });
    addBeam(mesh, { from: [0.0, 7.62, 0.22], to: [0.0, 6.94, 0.45], width: 0.16, height: 0.2, bevel: 0.026, color: P.timberDark, up: [0, 0, 1] });
    addBox(mesh, { center: [1.28, 7.88, 1.02], size: [0.34, 0.34, 0.34], bevel: 0.04, color: P.iron });
    addBox(mesh, { center: [1.28, 7.04, 1.02], size: [0.06, 1.58, 0.06], bevel: 0.012, color: P.straw });
    addBox(mesh, { center: [1.28, 6.05, 1.02], size: [0.6, 0.42, 0.46], bevel: 0.04, color: vary(P.stone[1], rnd, 0.07), edgeColor: P.stoneLight });
  }
  // ladder leaning on the front-left scaffold
  addLadder(mesh, rnd, { x0: -2.7, z0: frontZ + 1.25, x1: -2.0, z1: frontZ + 0.8, y1: 6.1, rungs: 12 });
  if (!getLod1()) {
    addSiteStacks(mesh, rnd, { x: -2.75, z: -0.9, timber: 8, bricks: 0, stones: 0, tub: false });
    addSiteStacks(mesh, rnd, { x: 2.45, z: -1.9, timber: 0, bricks: 3, stones: 10, tub: true, trestle: [-2.45, 2.25, -14] });
    for (let r = 0; r < 4; r += 1) for (let k = 0; k < 3 - (r % 2); k += 1) addStone(mesh, rnd, { center: [2.35 + (r % 2 ? 0.16 : 0), 0.065 + r * 0.12, -0.9 + k * 0.25], size: [0.3, 0.11, 0.22], color: mixc(P.stone[1], hex('#94583f'), 0.4), rotY: (rnd() - 0.5) * 8, bevel: 0.022 });
  }
  return {
    mesh,
    colliders: [
      { center: [0, 3.4, 0], size: [3.2, 6.8, 3.2] },                 // shaft built to 6.9 m
      { center: [0, 2.6, frontZ + 0.72], size: [4.3, 5.2, 0.95] },    // front scaffold
      { center: [half + 0.72, 2.6, -0.1], size: [0.95, 5.2, 3.7] },   // right scaffold
      { center: [-2.85, 0.5, -0.9], size: [1.1, 1.0, 2.4] },          // timber stack
      { center: [2.6, 0.5, -1.5], size: [1.2, 1.0, 2.4] },            // stone/brick pile + tub
    ],
  };
}

runBuilding({
  assetId: ASSET_ID,
  name: 'Bell tower (freestanding)',
  rootPrefix: 'BellTower',
  budget: 15000,
  lodDistance: 55,
  doorDirection: '+Z',
  footprint: { width: 4.1, depth: 4.1, wall_w: 3.0, wall_d: 3.0, note: 'masonry shaft 3.0 x 3.0 m; timber fighting gallery and buttresses push the base footprint to ~4.1 m; spire overhang 3.8 m; destroyed debris extends east to x~6.5' },
  regionTag: 'temperate_village',
  pivot: 'ground centre of the 3.0 x 3.0 m shaft',
  doorClearance: { x_min: -0.6, x_max: 0.6, z: 1.5, height: 2.4, note: 'single doorway on +Z, clear opening 1.20 m wide between colliders (x <= -0.62 / x >= 0.62); vestibule inside is walkable' },
  extraMeta: {
    landmark: 'defence_landmark',
    silhouette: 'tall narrow 3 m shaft, timber gallery ring, open belfry, steep slate spire + gold cross (~22.1 m)',
    kit_parts_used: ['DoorFrame_Round_WoodDark', 'Door_1_Round'],
    note: 'Masonry, gallery, belfry and spire are 100% custom vertex-colour geometry; only door frame + iron-strapped door come from the MegaKit.',
  },
  states: [
    ['under_construction', buildUnderConstruction],
    ['intact', buildIntact],
    ['damaged', buildDamaged],
    ['destroyed', buildDestroyed],
  ],
}).catch((err) => { console.error(err); process.exit(1); });
