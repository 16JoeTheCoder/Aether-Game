#!/usr/bin/env node
// build_stable.mjs — Wave 2 Pair A: timber-framed livery stable (12 x 6 m, 4 states + LOD1).
//   node assets/tools/asset-pipeline/pairs/a1-homes/build_stable.mjs [--no-lod] [--stats]
import { rng, hash3, addMesh, ColourMesh } from '../../gate/lib_gate.mjs';
import { WAVE2_BY_ID } from './wave2_registry.mjs';
import * as L from './wave2_lib.mjs';

const spec = WAVE2_BY_ID.stable;
const HW = 6, HD = 3;
const PLATE = 2.95;               // wall plate / roof kit base height
const RISE = 4.89, EAVEX = 4.12, OVERX = 6.83;
const ROOF = 'Roof_RoundTiles_6x12', GABLE = 'Roof_Front_Brick6';
const FRONT_POSTS = [-6, -3.6, -1.2, 1.2, 3.6, 6];
const STALLS = [-4.8, -2.4, 2.4, 4.8];
const PART_X = [-3.6, -1.2, 1.2, 3.6];
// causal epicentres shared by damaged + destroyed: roof hole (front-right slope) and breached stall bay 2.4
const HOLE = { x: 3.05, y: 5.35, z: 1.75, rx: 1.55, ry: 1.15, rz: 1.55 };
const BREACH = { x: 2.4, y: 1.05, z: 3.05 };
const EPIC = [[HOLE.x, HOLE.y, HOLE.z], [BREACH.x, BREACH.y, BREACH.z]];

const P = L.P;
const K = L.K;
const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const holeTest = (c) => {
  const dx = (c[0] - HOLE.x) / HOLE.rx, dy = (c[1] - HOLE.y) / HOLE.ry, dz = (c[2] - HOLE.z) / HOLE.rz;
  const n = (hash3(c[0] * 2.1, c[1] * 2.1, c[2] * 2.1) - 0.5) * 0.55;
  return Math.sqrt(dx * dx + dy * dy + dz * dz) + n < 1.0;
};
const gradeC = (c, p) => L.sootGrade(L.scalec(c, 0.36), p, EPIC, { base: 0.26, strength: 0.96, rad: 3.6 });
const gradeMild = (c, p) => L.sootGrade(c, p, EPIC, { base: 0.04, strength: 0.8, rad: 3.6 });

function ctxBase(scorch = null) {
  L.setBlockContext({ halfW: HW, halfD: HD, floorY: 0.35 - (3.47 - PLATE), levels: [{}], roof: { rise: RISE, eaveX: EAVEX, overZ: OVERX }, chimneys: [] });
  const base = L.makeTint(scorch);
  L.setTint((col, mat, c) => {
    let out = base(col, mat, c);
    if (mat === 'MI_Plaster') out = L.scalec(L.mixc(out, P.plasterDirty, 0.28), 0.86);
    if (mat === 'MI_WoodTrim' || mat === 'MI_WoodTrim_Wear') out = L.scalec(out, 0.92);
    return out;
  });
}
function dmgTint(col, mat, c) {
  let out = L.scorchAt([HOLE.x, HOLE.y, HOLE.z], 2.4, 1)(col, mat, c);
  out = L.scorchAt([BREACH.x, BREACH.y, BREACH.z], 2.1, 0.85)(out, mat, c);
  const dR = dist3(c, [HOLE.x, HOLE.y, HOLE.z]);
  if (mat === 'MI_RoundTiles' && dR < 2.9) out = L.mixc(out, P.soot, 0.38 * (1 - L.smooth(0.9, 2.9, dR)));
  return out;
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// SHARED PIECES
// ═════════════════════════════════════════════════════════════════════════════════════════════
function earthFloor(mesh, rnd) {
  const c = L.mixc(L.hx('#4a3e30'), P.stoneDark, 0.45);
  L.addBox(mesh, { center: [0, 0.05, 0], size: [11.76, 0.10, 5.76], bevel: 0, color: c });
  if (!L.isLod1()) {
    // worn stone flags along the entry aisle + stall thresholds
    for (let i = 0; i < 2; i += 1) L.addStone(mesh, rnd, { center: [-0.55 + i * 1.05, 0.115, 1.55], size: [0.95, 0.07, 1.25], color: L.mixc(L.stoneCol(rnd, { darken: 0.25 }), P.stoneDark, 0.2), rotY: (rnd() - 0.5) * 5, bevel: 0.02 });
  }
}

function roofUnderside(mesh, rnd, { damaged = false } = {}) {
  const dark = L.mixc(P.timberDark, P.char, 0.35);
  const dark2 = L.scalec(dark, 0.82);
  const yRidge = PLATE + 4.30, yEave = PLATE + 0.22, zE = 3.06;
  const cols = damaged ? 6 : 1;
  const x0 = -5.95, x1 = 5.95;
  for (const sz of [-1, 1]) {
    for (let i = 0; i < cols; i += 1) {
      const xa = x0 + (i / cols) * (x1 - x0), xb = x0 + ((i + 1) / cols) * (x1 - x0);
      if (damaged && holeTest([(xa + xb) / 2, PLATE + 2.6, sz * 1.4])) continue;
      const yE = sz * zE;
      // quad facing down (-Y)
      if (sz > 0) mesh.quad([xb, yEave, yE], [xa, yEave, yE], [xa, yRidge, 0.02], [xb, yRidge, 0.02], dark);
      else mesh.quad([xa, yEave, yE], [xb, yEave, yE], [xb, yRidge, -0.02], [xa, yRidge, -0.02], dark2);
    }
  }
  if (L.isLod1()) return;
  // exposed rafters + purlins in the dark roof cavity
  for (let i = 0; i < 9; i += 1) {
    const x = -5.2 + i * 1.3;
    for (const sz of [-1, 1]) {
      if (damaged && sz > 0 && Math.abs(x - HOLE.x) < 1.45) continue;
      if (sz < 0 && i % 4 !== 0) continue;
      const c = L.mixc(L.vary(P.timberDark, rnd, 0.08), P.char, 0.25);
      L.addBeam(mesh, { from: [x, yRidge - 0.09, sz * 0.08], to: [x, yEave - 0.10, sz * 2.98], width: 0.085, height: 0.125, bevel: 0, color: c });
    }
  }
  for (const sz of [-1, 1]) {
    if (damaged && sz > 0) continue;
    for (const zz of [1.25, 2.5]) {
      const y = yRidge + (yEave - yRidge) * (zz / zE) - 0.16;
      addBeamR(mesh, rnd, [-5.9, y, sz * zz], [5.9, y, sz * zz], 0.07, 0.09, L.mixc(P.timberDark, P.char, 0.3));
    }
  }
}
function addBeamR(mesh, rnd, from, to, w, h, col) {
  L.addBeam(mesh, { from, to, width: w, height: h, bevel: 0, color: L.vary(col, rnd, 0.06) });
}

function plinthAndBase(mesh, rnd, { damaged = false, breach = true, under = false, underRightHalf = false } = {}) {
  // low fieldstone base wall: two staggered courses of chunky warm-grey blocks (0 .. 1.2 m)
  const baseOpts = { thick: 0.34, courseH: 0.6, len: [1.5, 2.15], darken: 0.14 };
  L.stoneRun(mesh, rnd, { x0: -6.18, x1: 6.18, z0: -3.0, z1: -3.0, y0: 0, y1: 1.2, ...baseOpts });
  L.stoneRun(mesh, rnd, { x0: -6.0, x1: -6.0, z0: -3.2, z1: 3.2, y0: 0, y1: 1.2, ...baseOpts });
  if (!under) {
    L.stoneRun(mesh, rnd, { x0: 6.0, x1: 6.0, z0: -3.2, z1: 3.2, y0: 0, y1: 1.2, ...baseOpts });
  } else if (underRightHalf) {
    L.stoneRun(mesh, rnd, { x0: 6.0, x1: 6.0, z0: -3.2, z1: -0.1, y0: 0, y1: 1.2, ...baseOpts });
  }
  // low front plinth course either side of the open entry bay
  L.stoneRun(mesh, rnd, { x0: -6.2, x1: -1.22, z0: 3.0, z1: 3.0, y0: 0, y1: 0.40, thick: 0.44, courseH: 0.40, len: [1.55, 2.1], darken: 0.12 });
  L.stoneRun(mesh, rnd, { x0: 1.22, x1: 6.2, z0: 3.0, z1: 3.0, y0: 0, y1: 0.40, thick: 0.44, courseH: 0.40, len: [1.55, 2.1], darken: 0.12 });
  // flat entry threshold stone
  L.addStone(mesh, rnd, { center: [0, 0.07, 3.16], size: [2.28, 0.14, 0.60], color: L.mixc(L.stoneCol(rnd), P.stone[2], 0.3), bevel: 0.03 });
  if (damaged && breach) {
    // stones knocked out of the front-right plinth, lying in front of the breached stall
    for (let i = 0; i < 3; i += 1) {
      const p = [3.55 + rnd() * 0.95, 0.14 + rnd() * 0.06, 3.35 + rnd() * 0.45];
      L.addStone(mesh, rnd, { center: p, size: [0.42 + rnd() * 0.16, 0.26 + rnd() * 0.1, 0.38 + rnd() * 0.16], color: L.vary(L.mixc(P.stone[3], P.char, 0.25), rnd, 0.08), rotY: rnd() * 80, tiltX: (rnd() - 0.5) * 20, bevel: 0.024 });
    }
  }
}

function timberFrame(mesh, rnd, { damaged = false, tiltRightPost = false, plates = true, backPosts = true, braces = true } = {}) {
  // front posts on stone pads
  for (const x of FRONT_POSTS) {
    const leanZ = tiltRightPost && x === 3.6 ? -4 : 0;
    if (Math.abs(x) < 5.99) L.addStone(mesh, rnd, { center: [x, 0.20, 3.0], size: [0.48, 0.40, 0.48], color: L.mixc(L.stoneCol(rnd), P.stone[1], 0.4), bevel: 0.03 });
    L.timberPost(mesh, rnd, x, 3.0, { y0: 0.34, y1: PLATE + 0.02, w: 0.26, color: P.timber, leanZ });
  }
  // back corner + intermediate posts rising from the stone base
  L.timberPost(mesh, rnd, -6, -3.0, { y0: 0.30, y1: PLATE + 0.02, w: 0.26, color: P.timber });
  L.timberPost(mesh, rnd, 6, -3.0, { y0: 0.30, y1: PLATE + 0.02, w: 0.26, color: P.timber });
  if (backPosts) for (const x of [-3, 0, 3]) L.timberPost(mesh, rnd, x, -3.0, { y0: 1.18, y1: PLATE + 0.02, w: 0.19, d: 0.14, color: P.timber, bevel: 0.02 });
  if (plates) {
    L.beam(mesh, rnd, [-6.28, PLATE - 0.07, 3.0], [6.28, PLATE - 0.07, 3.0], { w: 0.22, h: 0.22, color: P.timberDark, bevel: 0.02 });
    L.beam(mesh, rnd, [-6.28, PLATE - 0.07, -3.0], [6.28, PLATE - 0.07, -3.0], { w: 0.22, h: 0.22, color: P.timberDark, bevel: 0.02 });
    L.beam(mesh, rnd, [-6.0, PLATE - 0.07, -3.2], [-6.0, PLATE - 0.07, 3.2], { w: 0.22, h: 0.22, color: P.timberDark, bevel: 0.02 });
    L.beam(mesh, rnd, [6.0, PLATE - 0.07, -3.2], [6.0, PLATE - 0.07, 3.2], { w: 0.22, h: 0.22, color: P.timberDark, bevel: 0.02 });
  }
  if (braces) {
    // knee braces under the front plate (both sides of interior posts, single brace at corners)
    for (const x of FRONT_POSTS) {
      const dirs = Math.abs(x) > 5.9 ? [x < 0 ? 1 : -1] : [-1, 1];
      for (const d of dirs) L.beam(mesh, rnd, [x + d * 0.10, PLATE - 0.80, 3.0], [x + d * 0.78, PLATE - 0.18, 3.0], { w: 0.095, h: 0.11, color: P.timberDark, bevel: 0 });
    }
  }
}

function wallBoards(mesh, rnd, { damaged = false, under = false } = {}) {
  const y0 = 1.24, y1 = PLATE - 0.14;
  const backCol = (r, s) => L.vary(r % 2 ? P.timber : L.mixc(P.timberLight, P.timberGrey, 0.35), rnd, 0.09);
  // back wall horizontal weatherboards
  L.boardWall(mesh, rnd, { x0: -5.88, x1: 5.88, z0: -3.0, z1: -3.0, y0, y1, t: 0, out: -0.09, thick: 0.05, rowH: 0.26, colorFn: backCol });
  // side walls
  L.boardWall(mesh, rnd, { x0: -6.0, x1: -6.0, z0: -2.88, z1: 2.88, y0, y1, out: -0.09, thick: 0.05, rowH: 0.26, colorFn: backCol });
  if (!under) {
    L.boardWall(mesh, rnd, { x0: 6.0, x1: 6.0, z0: -2.88, z1: 2.88, y0, y1, out: 0.09, thick: 0.05, rowH: 0.26, colorFn: backCol });
  }
  if (L.isLod1()) return;
  // vertical battens on the back + left wall
  const bat = L.mixc(P.timberDark, P.timber, 0.3);
  for (let i = 0; i < 7; i += 1) {
    const x = -5.5 + i * 1.83;
    L.addBox(mesh, { center: [x, (y0 + y1) / 2, -3.155], size: [0.075, y1 - y0 + 0.02, 0.035], bevel: 0, color: L.vary(bat, rnd, 0.08) });
  }
  for (const z of [-2.0, 0.2, 1.9]) L.addBox(mesh, { center: [-6.155, (y0 + y1) / 2, z], size: [0.035, y1 - y0 + 0.02, 0.075], bevel: 0, color: L.vary(bat, rnd, 0.08) });
  // diagonal braces on the gable-end side walls
  L.beam(mesh, rnd, [-6.14, 1.28, -2.4], [-6.14, 2.62, 2.3], { w: 0.045, h: 0.12, color: bat, bevel: 0 });
  L.beam(mesh, rnd, [6.14, 1.28, 2.3], [6.14, 2.62, -2.4], { w: 0.045, h: 0.12, color: bat, bevel: 0 });
  // two vent slits high on the back wall
  for (const vx of [-2.7, 2.7]) {
    L.addBox(mesh, { center: [vx, 2.38, -3.158], size: [0.58, 0.30, 0.03], bevel: 0, color: L.mixc(P.char, P.charMid, 0.4) });
    L.addBox(mesh, { center: [vx, 2.56, -3.17], size: [0.74, 0.07, 0.06], bevel: 0, color: bat });
    L.addBox(mesh, { center: [vx, 2.22, -3.17], size: [0.74, 0.06, 0.06], bevel: 0, color: bat });
    L.addBox(mesh, { center: [vx, 2.38, -3.18], size: [0.56, 0.045, 0.035], bevel: 0, color: L.vary(P.timberLight, rnd, 0.08) });
  }
}

function stallBarrier(mesh, rnd, c, { state = 'intact' } = {}) {
  const broken = state === 'damaged' && Math.abs(c - 2.4) < 0.1;
  const x0 = c - 1.08, x1 = c + 1.08;
  const wd = (i) => L.vary(i % 2 ? P.timber : P.timberLight, rnd, 0.08);
  if (!broken) {
    L.vBoardWall(mesh, rnd, { x0, x1, z0: 0.30, z1: 0.30, y0: 0.13, y1: 0.98, thick: 0.045, boardW: 0.32, out: 0.03, colorFn: wd });
    L.beam(mesh, rnd, [x0 - 0.06, 1.01, 0.30], [x1 + 0.06, 1.01, 0.30], { w: 0.11, h: 0.09, color: P.timberDark, bevel: 0 });
    // hay rack above the barrier
    for (const sx of [x0, x1]) {
      L.addBox(mesh, { center: [sx, 1.44, 0.30], size: [0.09, 0.86, 0.09], bevel: 0, color: L.vary(P.timberDark, rnd, 0.06) });
    }
    for (const by of [1.16, 1.43, 1.70]) {
      L.addBox(mesh, { center: [c, by, 0.30], size: [2.02, 0.06, 0.055], bevel: 0, color: L.vary(P.timber, rnd, 0.07), basis: L.eulerBasis([0, 0, (rnd() - 0.5) * 1.2]) });
    }
    // hay stuffed in the rack
    L.hayPile(mesh, rnd, { x: c - 0.1, y: 1.22, z: 0.12, rx: 0.78, ry: 0.27, rz: 0.22, seg: 5 });
  } else {
    // breached rack: torn lower boards, two bent bars hanging, hay hanging down
    L.vBoardWall(mesh, rnd, {
      x0, x1, z0: 0.30, z1: 0.30, y0: 0.13, y1: 0.98, thick: 0.045, boardW: 0.21, out: 0.03, colorFn: wd, charred: 0.3,
      topFn: (x) => 0.95 - 0.55 * L.smooth(x0 + 0.2, x1 - 0.15, x) + 0.12 * hash3(x * 5.1, 1.2, 2.2),
    });
    for (const sx of [x0, x1]) {
      const hh = sx < c ? 0.86 : 0.44;
      L.addBox(mesh, { center: [sx, 1.01 + hh / 2, 0.30], size: [0.09, hh, 0.09], bevel: L.isLod1() ? 0 : 0.014, color: L.mixc(P.timberDark, P.char, 0.25), basis: L.eulerBasis([0, 0, sx > c ? -9 : 0]) });
    }
    for (const [by, tilt] of [[1.22, 9], [1.5, 17], [1.71, -5]]) {
      L.addBox(mesh, { center: [c - 0.25, by, 0.30], size: [1.2 - (by - 1.1) * 0.5, 0.058, 0.055], bevel: 0, color: L.mixc(L.vary(P.timber, rnd, 0.07), P.char, 0.28), basis: L.eulerBasis([0, 0, tilt]) });
    }
    L.hayPile(mesh, rnd, { x: c + 0.25, y: 0.42, z: 0.12, rx: 0.6, ry: 0.22, rz: 0.24, charred: 0.25 });
  }
}

function partitions(mesh, rnd, { damaged = false, under = false } = {}) {
  const wd = (i) => L.vary(i % 2 ? P.timber : P.timberLight, rnd, 0.08);
  for (const px of PART_X) {
    if (under) {
      if (px > -1.19) continue;
    }
    const z0 = 0.26, z1 = 2.96;
    if (damaged && px === 1.2) {
      // front half of the entry-side partition torn out, charred stub remains near the breach
      L.vBoardWall(mesh, rnd, { x0: px, x1: px, z0: 0.26, z1: 1.55, y0: 0.13, y1: 1.78, thick: 0.045, boardW: 0.24, out: 0.0, colorFn: wd, charred: 0.28, topFn: (z) => 1.75 - 0.75 * L.smooth(0.9, 1.6, z) });
      L.beam(mesh, rnd, [px, 1.82, 0.24], [px, 1.82, 1.35], { w: 0.11, h: 0.11, color: P.timberDark, bevel: 0.012 });
      L.beam(mesh, rnd, [px, 1.70, 1.38], [px + 0.22, 0.95, 2.25], { w: 0.10, h: 0.10, color: L.mixc(P.timberDark, P.char, 0.35), bevel: 0.012, up: [1, 0, 0] });
      continue;
    }
    let topZ = z1;
    if (damaged && px === 3.6) topZ = 2.45;
    L.vBoardWall(mesh, rnd, { x0: px, x1: px, z0, z1: topZ, y0: 0.13, y1: 1.78, thick: 0.045, boardW: 0.36, out: 0.0, colorFn: wd });
    L.beam(mesh, rnd, [px, 1.82, z0 - 0.04], [px, 1.82, topZ + 0.04], { w: 0.11, h: 0.11, color: P.timberDark, bevel: 0 });
    L.addBox(mesh, { center: [px, 0.98, z0], size: [0.15, 1.78, 0.15], bevel: 0, color: L.vary(P.timber, rnd, 0.06) });
  }
  if (damaged) {
    for (const px of PART_X) {
      if (px === 1.2) continue;
      // shorten partition tops near the breach side so the hole reads
      if (px === 3.6) {
        L.addBox(mesh, { center: [px + 0.1, 0.85, 3.12], size: [0.55, 0.045, 0.2], bevel: 0, color: L.mixc(P.timber, P.char, 0.2), basis: L.eulerBasis([12, 20, 4]) });
      }
    }
  }
}

function troughs(mesh, rnd, { damaged = false, under = false } = {}) {
  for (const c of STALLS) {
    if (under && c > -2.3) continue;
    if (damaged && Math.abs(c - 2.4) < 0.1) continue;
    L.trough(mesh, rnd, { x: c, y: 0.10, z: 0.68, len: 1.5, rotY: 0, feed: true });
  }
}

function halfDoors(mesh, rnd, { damaged = false } = {}) {
  for (const c of STALLS) {
    if (damaged && Math.abs(c - 2.4) < 0.1) {
      // breached stall: lower half-door torn off one hinge, hanging askew
      L.halfDoor(mesh, rnd, { cx: c, z: 3.06, y0: 0.38, w: 1.74, h: 1.05, hingeLeft: true, rotY: 48, broken: true, sag: 0.42, charred: 0.22, skipPlanks: 1 });
      continue;
    }
    L.halfDoor(mesh, rnd, { cx: c, z: 3.06, y0: 0.38, w: 1.74, h: 1.05 });
    if (!damaged && c === -4.8 && !L.isLod1()) {
      // Dutch upper half swung open on the leftmost stall
      L.halfDoor(mesh, rnd, { cx: c, z: 3.06, y0: 1.47, w: 1.74, h: 0.70, hingeLeft: true, rotY: 58, upper: true, skipPlanks: 1 });
    }
  }
}

function tack(mesh, rnd, { damaged = false } = {}) {
  if (L.isLod1()) {
    // far LOD keeps just the two saddle/blanket lumps on the partitions
    L.saddleOverRail(mesh, rnd, { x: -3.6, yTop: 1.88, z: 1.85, cloth: P.clothRed });
    L.blanketOverRail(mesh, rnd, { x: -1.2, yTop: 1.88, z: 1.5, cloth: P.clothBlue });
    return;
  }
  L.saddleOverRail(mesh, rnd, { x: -3.6, yTop: 1.88, z: 1.95, cloth: P.clothRed });
  L.blanketOverRail(mesh, rnd, { x: -1.2, yTop: 1.88, z: 1.45, cloth: P.clothBlue });
  if (!damaged) {
    L.blanketOverRail(mesh, rnd, { x: 3.6, yTop: 1.88, z: 1.5, cloth: P.clothCream });
  } else {
    L.blanketOverRail(mesh, rnd, { x: 3.6, yTop: 1.88, z: 1.6, cloth: P.clothCream, charred: 0.35 });
  }
  // tack rail with pegs + hanging bridles on the inner face of the back wall
  L.pegRow(mesh, rnd, { x0: -5.0, z0: -2.72, x1: -2.1, z1: -2.72, y: 1.78, out: [0, 1], count: 3, charred: damaged ? 0.25 : 0 });
  for (const [px, len] of [[-4.45, 0.44]]) {
    const c = L.vary(P.leather, rnd, 0.1);
    L.addBox(mesh, { center: [px, 1.76 - len / 2, -2.56], size: [0.075, len, 0.03], bevel: 0, color: c });
    L.addBox(mesh, { center: [px + 0.02, 1.76 - len - 0.06, -2.56], size: [0.15, 0.11, 0.035], bevel: 0, color: mixIron(rnd) });
    L.addBox(mesh, { center: [px + 0.02, 1.76 - len - 0.16, -2.53], size: [0.2, 0.03, 0.03], bevel: 0, color: mixIron(rnd) });
  }

}
function mixIron(rnd) { return L.vary(L.mixc(P.iron, P.ironLight, 0.4), rnd, 0.1); }

function loft(mesh, rnd, { damaged = false, under = false } = {}) {
  if (L.isLod1()) {
    if (!damaged) {
      // loft slab + two bales in far LOD
      L.addBox(mesh, { center: [0, 2.50, -1.62], size: [11.7, 0.12, 2.5], bevel: 0, color: L.mixc(P.plankPale, P.timber, 0.5) });
      L.hayBale(mesh, rnd, { x: -2.0, y: 2.57, z: -1.25, rotY: 6, twine: false });
      L.hayBale(mesh, rnd, { x: 3.2, y: 2.57, z: -1.2, rotY: -8, twine: false });
    }
    return;
  }
  if (under) {
    // only two loft joists in place
    for (const z of [-2.4, -1.3, -0.5]) L.beam(mesh, rnd, [-5.9, 2.46, z], [5.9, 2.46, z], { w: 0.14, h: 0.18, color: P.timber, bevel: 0.014 });
    return;
  }
  if (damaged) {
    // loft platform with a torn bay over the breach side + one sagging joist
    for (const z of [-2.35, -1.65, -0.95]) L.beam(mesh, rnd, [-5.85, 2.44, z], [5.85, 2.44, z], { w: 0.13, h: 0.17, color: P.timber, bevel: 0.016 });
    const rows = 6;
    for (let r = 0; r < rows; r += 1) {
      const z = -2.80 + r * 0.37;
      const segs = 3;
      for (let s = 0; s < segs; s += 1) {
        const xc = -5.8 + (s + 0.5) * (11.6 / segs);
        if (xc > 2.3 && z > -1.5) continue; // torn out above the breach
        if (xc > 3.8 && r === 0) continue;
        const c = L.vary(r % 2 ? P.plankPale : P.timberLight, rnd, 0.08);
        L.addBox(mesh, { center: [xc, 2.51, z], size: [11.6 / segs - 0.02, 0.05, 0.33], bevel: 0, color: c, basis: L.eulerBasis([0, 0, (rnd() - 0.5) * 1.2]) });
      }
    }
    L.beam(mesh, rnd, [2.35, 2.42, -1.55], [6.0, 1.35, -1.7], { w: 0.12, h: 0.16, color: L.mixc(P.timber, P.char, 0.35), bevel: 0.014 });
    L.hayBale(mesh, rnd, { x: -2.0, y: 2.57, z: -1.25, rotY: 6 });
    L.hayPile(mesh, rnd, { x: 0.4, y: 2.55, z: -1.6, rx: 0.6, ry: 0.24, rz: 0.4 });
    return;
  }
  // intact: joists + plank deck + edge beam
  for (const z of [-2.35, -1.55, -0.75]) L.beam(mesh, rnd, [-5.85, 2.42, z], [5.85, 2.42, z], { w: 0.12, h: 0.16, color: P.timber, bevel: 0 });
  for (let r = 0; r < 7; r += 1) {
    const z = -2.82 + r * 0.36;
    const c = L.vary(r % 2 ? P.plankPale : P.timberLight, rnd, 0.08);
    L.addBox(mesh, { center: [0, 2.50, z], size: [11.72, 0.045, 0.33], bevel: 0, color: c, basis: L.eulerBasis([0, (rnd() - 0.5) * 0.3, 0]) });
  }
  L.beam(mesh, rnd, [-5.9, 2.46, -0.34], [5.9, 2.46, -0.34], { w: 0.12, h: 0.15, color: P.timberDark, bevel: 0.014 });
  L.hayBale(mesh, rnd, { x: -2.45, y: 2.55, z: -1.2, rotY: 8 });
  L.hayBale(mesh, rnd, { x: 3.2, y: 2.55, z: -1.15, rotY: -7 });
  L.hayPile(mesh, rnd, { x: -0.9, y: 2.54, z: -1.55, rx: 0.8, ry: 0.26, rz: 0.44 });
}

function gableFrame(mesh, rnd, sx, { damaged = false } = {}) {
  // timber king post + collar on the gable face (outside, x = sx*6.14)
  const x = sx * 6.14;
  const col = damaged && sx > 0 ? L.mixc(P.timberDark, P.char, 0.3) : P.timberDark;
  L.addBox(mesh, { center: [x, PLATE + 1.72, 0], size: [0.11, 3.35, 0.15], bevel: L.isLod1() ? 0 : 0.02, color: L.vary(col, rnd, 0.05) });
  L.beam(mesh, rnd, [x, PLATE + 1.52, -1.45], [x, PLATE + 1.52, 1.45], { w: 0.09, h: 0.13, color: col, bevel: 0.014, up: [1, 0, 0] });
  // round vent with cross slats in the gable peak (left gable only)
  if (sx < 0 && !L.isLod1()) {
    L.addBox(mesh, { center: [x + 0.04, PLATE + 2.65, 0], size: [0.07, 0.52, 0.56], bevel: 0, color: L.mixc(P.timberDark, P.char, 0.3) });
    L.addBox(mesh, { center: [x + 0.075, PLATE + 2.65, 0], size: [0.035, 0.38, 0.42], bevel: 0, color: P.char });
    for (const a of [[0, 0, 1], [0.6, 0, 1], [-0.6, 0, 1]]) L.addBox(mesh, { center: [x + 0.095, PLATE + 2.65, 0], size: [0.025, 0.045, 0.44], bevel: 0, color: L.vary(P.timberLight, rnd, 0.08), basis: L.eulerBasis([a[0] * 34, 0, 0]) });
  }
}

function hayloftDoor(mesh, rnd, { damaged = false, under = false } = {}) {
  // hayloft plank door + projecting pulley hoist on the right gable (+X)
  const DZ = -0.45, DY = 3.9;
  const f = L.frame(6.12, DY, DZ, 90);
  const w = 1.14, h = 1.42;
  const wood = L.vary(P.timber, rnd, 0.06);
  // frame jambs + lintel + projecting sill beam
  L.addBox(mesh, { center: [6.12, DY + h / 2 + 0.07, DZ - w / 2 - 0.08], size: [0.17, h + 0.14, 0.13], bevel: 0, color: P.timberDark });
  L.addBox(mesh, { center: [6.12, DY + h / 2 + 0.07, DZ + w / 2 + 0.08], size: [0.17, h + 0.14, 0.13], bevel: 0, color: P.timberDark });
  L.addBox(mesh, { center: [6.14, DY + h + 0.11, DZ], size: [0.21, 0.18, w + 0.44], bevel: 0, color: P.timberDark });
  L.addBox(mesh, { center: [6.2, DY - 0.07, DZ], size: [0.28, 0.11, w + 0.38], bevel: 0, color: L.scalec(P.timberDark, 0.88) });
  // door leaf: stiles + 5 boards + Z brace + iron straps
  for (const p of [0.055, w - 0.055]) f.box(mesh, p, h / 2, 0.02, [0.1, h, 0.055], L.scalec(wood, 0.84), 0);
  const rows = 5;
  for (let i = 0; i < rows; i += 1) f.box(mesh, w / 2, 0.06 + (i + 0.5) * ((h - 0.12) / rows), 0.03, [w - 0.14, (h - 0.12) / rows - 0.02, 0.04], L.vary(L.mixc(wood, P.timberLight, 0.3), rnd, 0.07), 0);
  f.beam(mesh, [0.1, 0.12, 0.075], [w - 0.1, h - 0.14, 0.075], 0.065, 0.035, P.timberDark, 0, [0, 0, 1]);
  f.beam(mesh, [w - 0.1, 0.12, 0.075], [0.1, h - 0.14, 0.075], 0.065, 0.035, P.timberDark, 0, [0, 0, 1]);
  if (!L.isLod1()) {
    for (const fy of [h * 0.26, h * 0.76]) f.box(mesh, 0.22, fy, 0.065, [0.46, 0.06, 0.024], mixIron(rnd), 0);
    f.box(mesh, w / 2, h + 0.055, 0.045, [w + 0.06, 0.065, 0.085], P.timberDark, 0);
  }
  if (under) return;
  if (damaged) {
    // hoist beam charred, snapped rope dangling
    L.addBox(mesh, { center: [6.66, 6.12, DZ], size: [1.42, 0.2, 0.18], bevel: 0, color: L.mixc(P.timberDark, P.char, 0.38), basis: L.eulerBasis([0, 0, -6]) });
    L.addBeam(mesh, { from: [6.1, 5.45, DZ], to: [6.86, 5.94, DZ], width: 0.11, height: 0.13, bevel: 0, color: L.mixc(P.timberDark, P.char, 0.32) });
    L.addTube(mesh, { points: [[7.24, 5.86, DZ], [7.3, 5.6, DZ], [7.32, 4.35, DZ + 0.03], [7.26, 4.02, DZ + 0.05]], radii: 0.03, sides: 5, color: L.hx('#8a744e') });
    return;
  }
  // projecting hoist beam + brace + pulley wheel + rope with hook and hanging hay net
  L.addBox(mesh, { center: [6.7, 6.14, DZ], size: [1.58, 0.22, 0.2], bevel: 0, color: P.timberDark });
  L.addBeam(mesh, { from: [6.1, 5.42, DZ], to: [6.96, 5.98, DZ], width: 0.12, height: 0.14, bevel: 0, color: P.timberDark });
  L.addBox(mesh, { center: [7.33, 5.99, DZ], size: [0.17, 0.22, 0.24], bevel: 0, color: P.timberDark });
  if (!L.isLod1()) {
    L.addTube(mesh, { points: [[7.33, 5.9, DZ - 0.09], [7.33, 5.9, DZ + 0.09]], radii: 0.125, sides: 8, color: P.timberLight, colorFn: (l, i) => (i % 2 ? P.timberLight : P.timber), cap: true });
    L.addTube(mesh, { points: [[7.39, 6.14, DZ], [7.47, 5.94, DZ], [7.47, 3.35, DZ]], radii: 0.03, sides: 5, color: L.hx('#8a744e') });
    // hanging hay net sling at the rope end
    L.hayPile(mesh, rnd, { x: 7.47, y: 2.62, z: DZ, rx: 0.32, ry: 0.28, rz: 0.3, seg: 5 });
    for (const [dx, dz] of [[-0.2, -0.16], [0.2, -0.16], [-0.2, 0.16], [0.2, 0.16]]) L.addBeam(mesh, { from: [7.47, 3.35, DZ], to: [7.47 + dx, 2.82, DZ + dz], width: 0.022, height: 0.022, bevel: 0, color: L.hx('#8a744e') });
    L.addBox(mesh, { center: [7.47, 3.29, DZ], size: [0.05, 0.22, 0.12], bevel: 0, color: P.iron });
    // small tiled pent hood over the loft door
    for (let i = 0; i < 4; i += 1) {
      const c = L.vary(i % 2 ? P.roofTile : L.mixc(P.roofTile, P.roofTileDark, 0.5), rnd, 0.08);
      L.addBox(mesh, { center: [6.52, 5.66, -1.4 + i * 0.56], size: [1.0, 0.06, 0.58], bevel: 0, color: c, basis: L.eulerBasis([0, 0, -26]) });
    }
    L.addBeam(mesh, { from: [6.96, 5.28, -1.68], to: [6.96, 5.28, 0.78], width: 0.095, height: 0.16, bevel: 0, color: P.timberDark });
    for (const z of [-1.1, 0.25]) L.addBeam(mesh, { from: [6.12, 5.0, z], to: [6.9, 5.36, z], width: 0.075, height: 0.095, bevel: 0, color: P.timberDark, up: [1, 0, 0] });
  } else {
    L.addTube(mesh, { points: [[7.39, 6.14, DZ], [7.47, 5.94, DZ], [7.47, 3.35, DZ]], radii: 0.045, sides: 4, color: L.hx('#8a744e') });
  }
}

function roof(mesh, rnd, { damaged = false, under = false, patchOnly = false } = {}) {
  if (under) {
    // roof skeleton: ridge beam, rafter pairs, purlins, battens on the left half, tiled patch over the back-left
    const ridgeY = PLATE + 4.30;
    L.beam(mesh, rnd, [-6.6, ridgeY, 0], [6.6, ridgeY, 0], { w: 0.17, h: 0.22, color: P.timber, bevel: 0.02 });
    for (let i = 0; i < 11; i += 1) {
      const x = -5.7 + i * 1.14;
      for (const sz of [-1, 1]) L.addBeam(mesh, { from: [x, ridgeY - 0.08, sz * 0.05], to: [x, PLATE + 0.34, sz * 3.95], width: 0.085, height: 0.125, bevel: L.isLod1() ? 0 : 0.014, color: L.vary(P.timberLight, rnd, 0.07), up: [0, 0, 1] });
    }
    for (const sz of [-1, 1]) for (const zz of [1.35, 2.65]) {
      const y = ridgeY - 0.12 - (ridgeY - PLATE - 0.36) * (zz / 3.95);
      L.beam(mesh, rnd, [-6.6, y, sz * zz], [6.6, y, sz * zz], { w: 0.075, h: 0.09, color: P.timber, bevel: 0 });
    }
    if (!L.isLod1()) {
      for (const sz of [-1, 1]) for (const x of [-5.3, -4.75, -4.2, -3.65, -3.1]) L.addBeam(mesh, { from: [x, ridgeY - 0.18, sz * 0.3], to: [x, PLATE + 0.28, sz * 4.05], width: 0.055, height: 0.06, bevel: 0, color: L.vary(P.plankPale, rnd, 0.07), up: [0, 0, 1] });
    }
    KtilePatch(mesh);
    return;
  }
  if (damaged) KRoof(mesh, { filter: (c) => !holeTest(c) });
  else KRoof(mesh, {});
  K(mesh, GABLE, { x: -6, y: PLATE, z: 0, rotY: -90 });
  K(mesh, GABLE, { x: 6, y: PLATE, z: 0, rotY: 90 });
  roofUnderside(mesh, rnd, { damaged });
  // ridge pole inside, just under the tile ridge
  L.beam(mesh, rnd, [-6.6, PLATE + 4.30, 0], [6.6, PLATE + 4.30, 0], { w: 0.15, h: 0.2, color: damaged ? L.mixc(P.timber, P.char, 0.45) : P.timberDark, bevel: 0.018 });
  L.ridgeXTrim(mesh, rnd, {
    roofY: PLATE, rise: RISE, halfW: HW, eaveX: EAVEX, overX: OVERX,
    burnX: damaged ? HOLE.x : null, moss: !damaged, gradeFn: damaged ? gradeMild : null,
  });
  if (damaged) {
    // charred rafter ends sticking into the hole
    for (const [x, z, dx, dz] of [[2.0, 1.0, 0.4, 0.5], [4.1, 1.1, -0.5, 0.5], [3.3, 2.6, 0.2, -0.5], [2.4, 2.3, 0.3, 0.3]]) {
      const yy = PLATE + 4.30 - 1.33 * Math.abs(z);
      L.addBeam(mesh, { from: [x - dx * 0.9, yy + 0.3 * Math.abs(dz) - 0.15, z - dz * 0.9], to: [x + dx * 0.5, yy - 0.1, z + dz * 0.5], width: 0.085, height: 0.13, bevel: 0, color: L.mixc(P.timberDark, P.char, 0.7) });
      L.addSpike(mesh, { at: [x + dx * 0.5, yy - 0.1, z + dz * 0.5], dir: [dx, -0.35, dz], len: 0.3, r: 0.05, sides: 4, color: P.charMid });
    }
    // broken ridge stub
    L.addBeam(mesh, { from: [HOLE.x - 2.2, PLATE + 4.34, 0], to: [HOLE.x - 1.25, PLATE + 4.2, 0.08], width: 0.2, height: 0.24, bevel: 0.02, color: L.mixc(P.timberDark, P.char, 0.55) });
  }
}
function KRoof(mesh, extra) {
  // kit roof rotated so the ridge runs along X; colour grade callback set by ctxBase
  L.K(mesh, ROOF, { x: 0, y: PLATE, z: 0, rotY: 90 }, extra);
}
function KtilePatch(mesh) {
  // finished tile patch on the back-left quarter of the roof (world filter)
  L.K(mesh, ROOF, { x: 0, y: PLATE, z: 0, rotY: 90 }, { filter: (c) => c[0] < -2.95 && c[2] < -0.38 });
}

function frontClutter(mesh, rnd, { damaged = false, under = false } = {}) {
  // cart wheel leaning near the front-right post
  if (!under) {
    if (!damaged) L.cartWheel(mesh, rnd, { x: 5.55, y: 0.57, z: 3.40, r: 0.56, rotX: -11, seg: 6 });
    else L.cartWheel(mesh, rnd, { x: 5.55, y: 0.57, z: 3.42, r: 0.56, rotX: -7, rotZ: 6, seg: 6 });
  }
  // barrels
  if (!damaged) {
    L.addBarrel(mesh, rnd, -6.62, 2.3, { r: 0.3, h: 0.74, rot: 0.2 });
    L.addBarrel(mesh, rnd, -6.55, 1.55, { r: 0.27, h: 0.68, rot: 0.8 });
  } else {
    L.addBarrel(mesh, rnd, -6.62, 2.3, { r: 0.3, h: 0.74, rot: 0.2 });
  }
  // hay bales: stack on the left gable side + loose bales near front-left
  if (!under) {
    L.hayBale(mesh, rnd, { x: -6.72, y: 0, z: -1.0, rotY: 88, charred: damaged ? 0.2 : 0 });
    L.hayBale(mesh, rnd, { x: -6.72, y: 0.47, z: -0.96, rotY: 92 });
  } else {
    L.hayBale(mesh, rnd, { x: -6.72, y: 0, z: -1.0, rotY: 88 });
    L.hayBale(mesh, rnd, { x: -3.5, y: 0, z: 3.85, rotY: 12 });
  }
  // mounting block in front of the leftmost stall
  if (!L.isLod1() && !under) {
    L.addStone(mesh, rnd, { center: [-4.8, 0.21, 3.62], size: [0.94, 0.42, 0.56], color: L.mixc(L.stoneCol(rnd), P.stone[2], 0.35), bevel: 0.035 });
  }
  // lantern on the entry-right post + bucket + pitchfork + sacks
  if (!L.isLod1() && !under) {
    L.addLantern(mesh, 1.2, 2.32, 3.14, 'front');

  }
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// STATE BUILDERS
// ═════════════════════════════════════════════════════════════════════════════════════════════
const COLLIDERS_STANDING = [
  { center: [0, 1.55, -3.0], size: [12.5, 3.1, 0.5] },
  { center: [-6.0, 1.55, 0.0], size: [0.5, 3.1, 6.4] },
  { center: [6.0, 1.55, 0.0], size: [0.5, 3.1, 6.4] },
  { center: [-3.72, 1.45, 3.0], size: [4.56, 2.9, 0.45] },
  { center: [4.8, 1.45, 3.0], size: [2.4, 2.9, 0.45] },
];

const SEC = (mesh, label) => { if (process.argv.includes('--stats')) console.log('    ', label.padEnd(14), mesh.tris.length); };
function buildIntact(mesh, rnd) {
  ctxBase();
  earthFloor(mesh, rnd); SEC(mesh, 'floor');
  plinthAndBase(mesh, rnd, {}); SEC(mesh, 'plinth');
  timberFrame(mesh, rnd, {}); SEC(mesh, 'frame');
  wallBoards(mesh, rnd, {}); SEC(mesh, 'boards');
  for (const c of STALLS) stallBarrier(mesh, rnd, c, { state: 'intact' }); SEC(mesh, 'barriers');
  partitions(mesh, rnd, {}); SEC(mesh, 'partitions');
  troughs(mesh, rnd, {}); SEC(mesh, 'troughs');
  halfDoors(mesh, rnd, {}); SEC(mesh, 'doors');
  tack(mesh, rnd, {}); SEC(mesh, 'tack');
  loft(mesh, rnd, {}); SEC(mesh, 'loft');
  gableFrame(mesh, rnd, -1, {});
  gableFrame(mesh, rnd, 1, {}); SEC(mesh, 'gables');
  roof(mesh, rnd, {}); SEC(mesh, 'roof');
  hayloftDoor(mesh, rnd, {}); SEC(mesh, 'loftdoor');
  frontClutter(mesh, rnd, {}); SEC(mesh, 'clutter');
  return { colliders: COLLIDERS_STANDING };
}

function buildDamaged(mesh, rnd) {
  ctxBase(dmgTint);
  earthFloor(mesh, rnd);
  plinthAndBase(mesh, rnd, { damaged: true, breach: true });
  timberFrame(mesh, rnd, { damaged: true, tiltRightPost: true });
  wallBoards(mesh, rnd, { damaged: true });
  for (const c of STALLS) stallBarrier(mesh, rnd, c, { state: 'damaged' });
  partitions(mesh, rnd, { damaged: true });
  troughs(mesh, rnd, { damaged: true });
  halfDoors(mesh, rnd, { damaged: true });
  tack(mesh, rnd, { damaged: true });
  loft(mesh, rnd, { damaged: true });
  gableFrame(mesh, rnd, -1, { damaged: true });
  gableFrame(mesh, rnd, 1, { damaged: true });
  roof(mesh, rnd, { damaged: true });
  hayloftDoor(mesh, rnd, { damaged: true });
  frontClutter(mesh, rnd, { damaged: true });
  // ── breach debris: tipped trough, fallen planks, hay spill, tiles and rubble at the front-right stall
  L.trough(mesh, rnd, { x: 2.75, y: 0.16, z: 3.72, len: 1.4, rotY: 28, tipped: true, charred: 0.2, feed: false });
  for (const [px, pz, ry, rz] of [[1.95, 3.5, 24, 6]]) {
    L.addBox(mesh, { center: [px + (L.isLod1() ? 0 : 0), 0.06, pz], size: [1.3, 0.05, 0.21], bevel: 0, color: L.mixc(L.vary(P.timber, rnd, 0.08), P.char, 0.2), basis: L.eulerBasis([0, ry, rz]) });
  }
  L.hayPile(mesh, rnd, { x: 2.25, y: 0.05, z: 3.35, rx: 0.8, ry: 0.2, rz: 0.5, seg: 5 });
  L.addRubblePile(mesh, rnd, { cx: 3.15, cz: 3.55, rx: 0.85, rz: 0.62, count: L.isLod1() ? 2 : 4, yMax: 0.34, big: 0.27, small: 0.1, darken: 0.55, tiles: L.isLod1() ? 1 : 2, grade: gradeC });
  // fallen tiles from the roof hole on the front-right side
  L.addRubblePile(mesh, rnd, { cx: 4.3, cz: 3.05, rx: 0.9, rz: 0.7, count: L.isLod1() ? 2 : 4, yMax: 0.26, big: 0.22, small: 0.1, darken: 0.5, tiles: L.isLod1() ? 1 : 2, grade: gradeC });
  return {
    colliders: [
      COLLIDERS_STANDING[0], COLLIDERS_STANDING[1], COLLIDERS_STANDING[2], COLLIDERS_STANDING[3],
      { center: [2.4, 0.5, 3.0], size: [2.4, 1.0, 0.5] },
      COLLIDERS_STANDING[4],
    ],
  };
}

function buildUnderConstruction(mesh, rnd) {
  ctxBase((col, _m, c) => { const ao = 0.86 + 0.14 * L.smooth(0, 0.8, c[1]); return L.scalec(col, ao * (1.04 + 0.06 * hash3(c[0], c[1], c[2]))); });
  earthFloor(mesh, rnd);
  plinthAndBase(mesh, rnd, { under: true, underRightHalf: true });
  timberFrame(mesh, rnd, { braces: true });
  // back intermediate posts only on the left half; loose post lying by the wall
  for (const x of [-3, 0]) L.timberPost(mesh, rnd, x, -3.0, { y0: 1.18, y1: PLATE + 0.02, w: 0.19, d: 0.14, color: P.timber, bevel: 0.02 });
  L.addBox(mesh, { center: [4.6, 0.14, -2.35], size: [0.19, 0.19, 2.5], bevel: 0.02, color: L.vary(P.timber, rnd, 0.06), basis: L.eulerBasis([0, 12, 0]) });
  // partial board walls: 2 rows on the back, 3 rows on the left wall; right wall none
  const y0 = 1.24, rowH = 0.26, gap = 0.02;
  const bc = () => L.vary(rnd() < 0.5 ? P.timber : P.timberLight, rnd, 0.09);
  for (let r = 0; r < 2; r += 1) {
    L.addBox(mesh, { center: [0, y0 + r * (rowH + gap) + rowH / 2, -3.09], size: [11.76, rowH, 0.05], bevel: 0, color: bc() });
    L.addBox(mesh, { center: [-5.91, y0 + r * (rowH + gap) + rowH / 2, 0], size: [0.05, rowH, 5.76], bevel: 0, color: bc() });
  }
  for (let r = 2; r < 3; r += 1) L.addBox(mesh, { center: [-5.91, y0 + r * (rowH + gap) + rowH / 2, 0], size: [0.05, rowH, 5.76], bevel: 0, color: bc() });
  // partitions: two finished, one partly built, planks stacked for the last
  L.vBoardWall(mesh, rnd, { x0: -3.6, x1: -3.6, z0: 0.26, z1: 2.96, y0: 0.13, y1: 1.78, thick: 0.045, boardW: 0.24, colorFn: (i) => L.vary(i % 2 ? P.timber : P.timberLight, rnd, 0.08) });
  L.beam(mesh, rnd, [-3.6, 1.82, 0.22], [-3.6, 1.82, 3.0], { w: 0.11, h: 0.11, color: P.timberDark, bevel: 0.014 });
  L.vBoardWall(mesh, rnd, { x0: -1.2, x1: -1.2, z0: 0.26, z1: 2.96, y0: 0.13, y1: 1.78, thick: 0.045, boardW: 0.24, colorFn: (i) => L.vary(i % 2 ? P.timber : P.timberLight, rnd, 0.08) });
  L.beam(mesh, rnd, [-1.2, 1.82, 0.22], [-1.2, 1.82, 3.0], { w: 0.11, h: 0.11, color: P.timberDark, bevel: 0.014 });
  L.vBoardWall(mesh, rnd, { x0: 1.2, x1: 1.2, z0: 0.26, z1: 1.65, y0: 0.13, y1: 1.78, thick: 0.045, boardW: 0.24, colorFn: (i) => L.vary(i % 2 ? P.timber : P.timberLight, rnd, 0.08) });
  // stack of planks for the remaining partitions + sawhorses
  for (let i = 0; i < 6; i += 1) L.addBox(mesh, { center: [2.25 + (i % 2) * 0.06, 0.14 + Math.floor(i / 2) * 0.055, 2.0 + (i % 2) * 0.12], size: [2.5, 0.045, 0.24], bevel: 0, color: L.vary(i % 2 ? P.plankPale : P.timberLight, rnd, 0.07), basis: L.eulerBasis([0, 4 + i, 0]) });
  for (const tx of [2.9, 4.2]) {
    L.addBox(mesh, { center: [tx, 0.72, 1.15], size: [0.14, 1.3, 0.12], bevel: 0, color: P.timber, basis: L.eulerBasis([0, 90, 14]) });
    L.addBox(mesh, { center: [tx + 0.32, 0.72, 1.15], size: [0.14, 1.3, 0.12], bevel: 0, color: P.timber, basis: L.eulerBasis([0, 90, -14]) });
  }
  L.addBox(mesh, { center: [3.55, 1.24, 1.15], size: [0.06, 2.6, 0.34], bevel: 0, color: L.vary(P.plankPale, rnd, 0.07), basis: L.eulerBasis([0, 8, 0]) });
  // one finished stall barrier + trough, one half-built barrier
  stallBarrier(mesh, rnd, -4.8, { state: 'intact' });
  L.vBoardWall(mesh, rnd, { x0: -3.48, x1: -1.32, z0: 0.30, z1: 0.30, y0: 0.13, y1: 0.98, thick: 0.045, boardW: 0.21, out: 0.03, colorFn: (i) => L.vary(i % 2 ? P.timber : P.timberLight, rnd, 0.08) });
  L.trough(mesh, rnd, { x: -4.8, y: 0.10, z: 0.68, len: 1.5 });
  L.trough(mesh, rnd, { x: 1.9, y: 0.10, z: 2.55, len: 1.5, rotY: 18, feed: false });
  // a half-door panel leaning on the front-right post, not hung yet
  L.addBox(mesh, { center: [4.15, 0.72, 3.28], size: [1.7, 1.02, 0.06], bevel: 0, color: L.vary(P.timber, rnd, 0.06), basis: L.eulerBasis([-12, 4, 2]) });
  if (!L.isLod1()) for (const dz of [-0.55, 0, 0.55]) L.addBox(mesh, { center: [4.15 + dz * 0.07, 0.71, 3.25], size: [0.95 + (dz === 0 ? 0.08 : 0), 0.045, 0.03], bevel: 0, color: L.vary(P.timberLight, rnd, 0.08), basis: L.eulerBasis([-12, 4, 2]) });
  // left gable installed with its frame; right gable only a timber truss
  K(mesh, GABLE, { x: -6, y: PLATE, z: 0, rotY: -90 });
  gableFrame(mesh, rnd, -1, {});
  for (const sz of [-1, 1]) L.beam(mesh, rnd, [6.0, PLATE + 0.05, sz * 1.25], [6.0, PLATE + 4.42, 0], { w: 0.11, h: 0.14, color: P.timberLight, bevel: 0.016, up: [1, 0, 0] });
  L.addBox(mesh, { center: [6.0, PLATE + 1.6, 0], size: [0.12, 3.1, 0.12], bevel: 0.016, color: P.timberLight });
  L.beam(mesh, rnd, [6.0, PLATE + 1.45, -1.3], [6.0, PLATE + 1.45, 1.3], { w: 0.1, h: 0.12, color: P.timberLight, bevel: 0.014, up: [1, 0, 0] });
  roof(mesh, rnd, { under: true });
  // scaffolding along the front-left + ladder + material stacks
  L.scaffold(mesh, rnd, { x0: -5.5, x1: -1.95, z: 3.95, top: 4.35, lifts: [1.55, 3.05, 4.2], planksAt: 1 });
  L.ladder(mesh, rnd, { from: [-1.5, 0.02, 4.45], to: [-2.15, 3.1, 3.88], width: 0.46, rungs: 8 });
  if (!L.isLod1()) {
    // timber stack front-right
    for (let i = 0; i < 4; i += 1) for (let j = 0; j < 2 - (i > 1 ? 1 : 0); j += 1) L.addBox(mesh, { center: [3.25 + j * 0.21, 0.1 + i * 0.125, 4.35], size: [0.19, 0.12, 2.0], bevel: 0.012, color: L.vary(i % 2 ? P.timberLight : P.plankPale, rnd, 0.07), basis: L.eulerBasis([0, 3, 0]) });
  }
  // stone pile + mortar tub + barrel at right side
  L.addRubblePile(mesh, rnd, { cx: 6.75, cz: -1.55, rx: 0.55, rz: 0.85, count: L.isLod1() ? 4 : 9, yMax: 0.42, big: 0.3, small: 0.13, darken: 0.05, tiles: 0 });
  L.addBarrel(mesh, rnd, 6.72, 1.3, { r: 0.3, h: 0.52, rot: 0.3 });
  L.addLathe(mesh, { x: 6.72, y: 0.52, z: 1.3, sides: L.isLod1() ? 6 : 12, profile: [[0.26, 0], [0.27, 0.03]], colFn: () => L.hx('#9a9488'), capTop: true, capBottom: false });
  L.scaffold(mesh, rnd, { x0: 6.55, x1: 6.95, z: 2.1, top: 2.2, lifts: [2.15], planksAt: 0, braces: false });
  // trestle with a plank in front of the centre bay (clear of the entry)
  L.addBox(mesh, { center: [1.65, 0.72, 4.55], size: [1.5, 0.07, 0.30], bevel: 0.016, color: L.vary(P.plankPale, rnd, 0.06), basis: L.eulerBasis([0, 16, 0]) });
  for (const lx of [1.05, 2.25]) L.addBeam(mesh, { from: [lx, 0.02, 4.52], to: [lx + 0.12, 0.70, 4.55], width: 0.06, height: 0.08, bevel: 0, color: P.timber, up: [0, 0, 1] });
  return {
    colliders: [
      { center: [0, 1.5, -3.0], size: [12.5, 3.0, 0.5] },
      { center: [-6.0, 1.5, 0.0], size: [0.5, 3.0, 6.4] },
      { center: [6.0, 0.8, -1.65], size: [0.5, 1.6, 3.2] },
      { center: [-3.72, 1.45, 3.0], size: [4.56, 2.9, 0.45] },
      { center: [4.8, 1.45, 3.0], size: [2.4, 2.9, 0.45] },
      { center: [-3.72, 2.15, 3.95], size: [3.8, 4.3, 0.8] },
      { center: [4.0, 0.5, 4.35], size: [2.4, 1.0, 1.0] },
    ],
  };
}

function buildDestroyed(mesh, rnd) {
  ctxBase((col, mat, c) => L.mixc(L.scalec(col, 0.8), P.char, 0.28));
  const gradeCol = (c, rnd2) => L.mixc(L.vary(c, rnd2 || rnd, 0.06), P.char, 0.35);
  // ── surviving stone stubs (ragged height field, highest at back-left, collapsing toward front-right)
  // back wall: stone stubs highest at back-left, dropping away toward the right; sooty graded
  const dGrade = (c, p) => L.mixc(L.sootGrade(L.scalec(c, 0.42), p, EPIC, { base: 0.36, strength: 0.97, rad: 3.8 }), P.char, 0.34);
  const backT = (x) => 0.42 + 1.08 * (1 - L.smooth(-4.6, 1.2, x)) + 0.18 * hash3(x * 3.1, 0.7, 1.2);
  const leftT = (z) => 0.45 + 1.08 * (1 - L.smooth(-2.6, 2.0, z)) + 0.16 * hash3(z * 2.9, 3.3, 0.9);
  const rightT = (z) => 0.28 + 0.48 * (1 - L.smooth(-2.8, 1.6, z)) + 0.13 * hash3(z * 3.7, 1.1, 2.4);
  L.stoneRun(mesh, rnd, {
    x0: -6.16, x1: 6.16, z0: -3.0, z1: -3.0, y0: 0, y1: 1.78, thick: 0.34, courseH: 0.42, len: [0.78, 1.28], darken: 0.5, charred: 0.93, grade: dGrade,
    topFn: backT,
  });
  // left wall
  L.stoneRun(mesh, rnd, {
    x0: -6.0, x1: -6.0, z0: -3.16, z1: 3.16, y0: 0, y1: 1.78, thick: 0.34, courseH: 0.42, len: [0.78, 1.28], darken: 0.5, charred: 0.92, grade: dGrade,
    topFn: leftT,
  });
  // right wall: low broken stub
  L.stoneRun(mesh, rnd, {
    x0: 6.0, x1: 6.0, z0: -3.16, z1: 3.16, y0: 0, y1: 0.96, thick: 0.34, courseH: 0.42, len: [0.75, 1.2], darken: 0.52, charred: 0.94, grade: dGrade,
    topFn: rightT,
  });
  // broken stone chunks perched on the ragged stub tops (ragged silhouette)
  if (!L.isLod1()) {
    for (let i = 0; i < 9; i += 1) {
      const x = -5.6 + i * 1.25 + (rnd() - 0.5) * 0.4;
      L.addStone(mesh, rnd, { center: [x, backT(x) + 0.06 + rnd() * 0.08, -3.0 + (rnd() - 0.5) * 0.16], size: [0.34 + rnd() * 0.26, 0.2 + rnd() * 0.12, 0.36 + rnd() * 0.16], color: dGrade(L.stoneCol(rnd, { darken: 0.52, charred: 0.93 }), [x, backT(x), -3]), rotY: rnd() * 60, tiltX: (rnd() - 0.5) * 24, tiltZ: (rnd() - 0.5) * 20, bevel: 0.022 });
    }
    for (let i = 0; i < 5; i += 1) {
      const z = -2.5 + i * 1.15 + (rnd() - 0.5) * 0.4;
      L.addStone(mesh, rnd, { center: [-6.0 + (rnd() - 0.5) * 0.16, leftT(z) + 0.06 + rnd() * 0.07, z], size: [0.36 + rnd() * 0.14, 0.2 + rnd() * 0.1, 0.34 + rnd() * 0.26], color: dGrade(L.stoneCol(rnd, { darken: 0.52, charred: 0.93 }), [-6, leftT(z), z]), rotY: rnd() * 60, tiltX: (rnd() - 0.5) * 22, tiltZ: (rnd() - 0.5) * 22, bevel: 0.022 });
    }
    for (let i = 0; i < 4; i += 1) {
      const z = -2.2 + i * 1.3 + (rnd() - 0.5) * 0.4;
      L.addStone(mesh, rnd, { center: [6.0 + (rnd() - 0.5) * 0.14, rightT(z) + 0.05 + rnd() * 0.06, z], size: [0.3 + rnd() * 0.14, 0.17 + rnd() * 0.09, 0.3 + rnd() * 0.22], color: dGrade(L.stoneCol(rnd, { darken: 0.55, charred: 0.94 }), [6, rightT(z), z]), rotY: rnd() * 60, tiltX: (rnd() - 0.5) * 24, tiltZ: (rnd() - 0.5) * 24, bevel: 0.02 });
    }
  }
  // front thresholds: low ragged stones left, broken stones right, entry threshold still there
  L.stoneRun(mesh, rnd, { x0: -6.0, x1: -3.9, z0: 3.0, z1: 3.0, y0: 0, y1: 0.42, thick: 0.4, courseH: 0.42, len: [0.7, 1.1], darken: 0.25, charred: 0.4, topFn: (x) => 0.36 + 0.1 * hash3(x * 4.1, 2.2, 0.4) });
  L.stoneRun(mesh, rnd, { x0: 4.3, x1: 6.0, z0: 3.0, z1: 3.0, y0: 0, y1: 0.42, thick: 0.4, courseH: 0.42, len: [0.7, 1.1], darken: 0.25, charred: 0.45, topFn: (x) => 0.3 + 0.12 * hash3(x * 4.3, 1.7, 0.9) });
  L.addStone(mesh, rnd, { center: [0, 0.07, 3.16], size: [2.28, 0.14, 0.60], color: L.mixc(L.stoneCol(rnd, { darken: 0.45, charred: 0.45 }), P.stoneDark, 0.25), bevel: 0.03 });
  earthFloorChar(mesh, rnd);

  // ── ragged charred board walls surviving on the back-left + left corner (support for the primary roof plane)
  const backTop = (x) => 1.36 + 0.9 * (1 - L.smooth(-5.9, -1.2, x)) + 0.14 * hash3(x * 5.3, 4.1, 2.2);
  L.boardWall(mesh, rnd, { x0: -5.9, x1: -0.6, z0: -3.0, z1: -3.0, y0: 1.34, y1: 2.34, out: -0.09, thick: 0.05, rowH: 0.26, segLen: 0.7, charred: 0.96, topFn: backTop, colorFn: () => L.scalec(L.mixc(P.timber, P.char, 0.58), 0.34) });
  const leftTop = (z) => 1.34 + 0.86 * (1 - L.smooth(-2.7, 1.0, z)) + 0.14 * hash3(z * 4.7, 2.1, 1.4);
  L.boardWall(mesh, rnd, { x0: -6.0, x1: -6.0, z0: -2.9, z1: 1.2, y0: 1.34, y1: 2.3, out: -0.09, thick: 0.05, rowH: 0.26, segLen: 0.7, charred: 0.96, topFn: leftTop, colorFn: () => L.scalec(L.mixc(P.timber, P.char, 0.58), 0.34) });
  // corner post at back-left standing charred to 2.45 with splinter
  L.timberPost(mesh, rnd, -6.02, -2.98, { y0: 0.2, y1: 2.45, w: 0.25, color: L.scalec(L.mixc(P.timberDark, P.char, 0.55), 0.4), leanX: 2.5, leanZ: -2 });
  L.addSpike(mesh, { at: [-6.04, 2.45, -2.95], dir: [0.1, 1, 0.05], len: 0.42, r: 0.09, sides: 5, color: P.charMid });
  L.timberPost(mesh, rnd, -3.45, -2.96, { y0: 1.2, y1: 2.2, w: 0.18, d: 0.14, color: L.scalec(L.mixc(P.timber, P.char, 0.6), 0.4), bevel: 0.02 });
  // snapped front posts (stubs + splinters)
  for (const [x, h, lx, lz] of [[-3.6, 0.92, 3, 5], [-1.2, 1.12, -4, 3], [1.2, 0.52, 2, -6], [3.6, 0.38, -3, 6], [-6.0, 0.78, 2, 4], [6.0, 0.36, -2, -8]]) {
    L.timberPost(mesh, rnd, x, 3.0, { y0: 0.25, y1: h, w: 0.24, color: L.scalec(L.mixc(P.timberDark, P.char, 0.62), 0.4), leanX: lx, leanZ: lz });
    const tx = x + Math.sin(lz * Math.PI / 180) * h * 0.5, tz = 3.0 + Math.sin(lx * Math.PI / 180) * h * 0.5;
    L.addSpike(mesh, { at: [tx, h, tz], dir: [lz * 0.03, 1, -lx * 0.03], len: 0.26, r: 0.075, sides: 4, color: P.charMid });
  }
  // fragment of the front plate + charred rope/beam on the left
  L.addBeam(mesh, { from: [-6.1, 2.82, 3.0], to: [-1.9, 2.1, 3.02], width: 0.18, height: 0.19, bevel: 0.02, color: L.scalec(L.mixc(P.timberDark, P.char, 0.55), 0.4) });

  // ── broken partition remnants + stall debris
  L.vBoardWall(mesh, rnd, { x0: -3.6, x1: -3.6, z0: 0.26, z1: 1.9, y0: 0.13, y1: 1.4, thick: 0.045, boardW: 0.24, charred: 0.85, topFn: (z) => 1.42 - 0.7 * L.smooth(0.5, 1.9, z) + 0.1 * hash3(z * 4.1, 2.2, 0.3) });
  L.addBeam(mesh, { from: [-3.6, 1.42, 0.28], to: [-3.56, 0.6, 1.4], width: 0.11, height: 0.11, bevel: 0.014, color: L.mixc(P.timberDark, P.char, 0.5) });
  L.vBoardWall(mesh, rnd, { x0: -1.2, x1: -1.2, z0: 0.26, z1: 1.05, y0: 0.13, y1: 1.05, thick: 0.045, boardW: 0.24, charred: 0.85, topFn: (z) => 1.0 - 0.5 * L.smooth(0.4, 1.0, z) });
  L.vBoardWall(mesh, rnd, { x0: 3.6, x1: 3.6, z0: 0.26, z1: 0.9, y0: 0.13, y1: 0.62, thick: 0.045, boardW: 0.24, charred: 0.88 });
  // trough thrown into the rubble (charred, tipped) + broken rack bar
  L.trough(mesh, rnd, { x: -4.35, y: 0.24, z: 1.55, len: 1.45, rotY: 32, tipped: true, charred: 0.72, feed: false });
  L.addBeam(mesh, { from: [-2.9, 0.05, 2.2], to: [-1.7, 0.22, 2.55], width: 0.06, height: 0.055, bevel: 0, color: L.mixc(P.timber, P.char, 0.5) });
  L.addBeam(mesh, { from: [0.4, 0.08, 1.9], to: [1.6, 0.16, 2.5], width: 0.06, height: 0.055, bevel: 0, color: L.mixc(P.timber, P.char, 0.5) });
  // fallen charred half-door lying flat in front of the breached stall
  for (let i = 0; i < 4; i += 1) L.addBox(mesh, { center: [2.25 + (i - 1.5) * 0.03, 0.07 + (i % 2) * 0.02, 3.28 - i * 0.22], size: [1.45, 0.045, 0.19], bevel: 0, color: L.mixc(L.vary(P.timber, rnd, 0.08), P.char, 0.5), basis: L.eulerBasis([0, 24 + i * 2, 3]) });
  // charred blanket scrap + saddle on the rubble
  L.addBox(mesh, { center: [1.1, 0.34, 0.9], size: [0.6, 0.05, 0.45], bevel: 0, color: L.mixc(P.clothBlue, P.char, 0.62), basis: L.eulerBasis([8, 32, 4]) });
  // loft joist stubs on the back-left + fallen charred hoist beam + pulley piece in the right rubble
  for (const z of [-2.3, -1.5]) L.addBeam(mesh, { from: [-5.9, 2.46, z], to: [-1.6 + z * 0.4, 2.3, z + 0.15], width: 0.13, height: 0.17, bevel: 0.016, color: L.mixc(P.timber, P.char, 0.55) });
  L.addBeam(mesh, { from: [4.1, 0.46, 1.1], to: [6.35, 0.95, 1.9], width: 0.17, height: 0.19, bevel: 0.02, color: L.mixc(P.timberDark, P.char, 0.55) });
  L.addTube(mesh, { points: [[5.9, 0.98, 1.82], [6.15, 0.7, 1.95], [6.3, 0.35, 2.1]], radii: 0.075, sides: 6, color: L.mixc(P.timber, P.char, 0.45) });

  // ── collapsed roof planes (tile side up, 20-45 deg, high edge on stubs/rubble, no vertical sails)
  const C = (col, p) => gradeC(col, p);
  const p1 = L.addCollapsedRoof(mesh, rnd, {
    high: [-3.35, 2.02, -2.45], dx: 0.84, dz: 0.54, len: 3.85, wid: 2.35, lowY: 0.24, grade: C,
    rows: L.isLod1() ? 2 : 4, cols: L.isLod1() ? 1 : 3, rafters: L.isLod1() ? 1 : 3,
  });
  const p2 = L.addCollapsedRoof(mesh, rnd, {
    high: [0.25, 1.12, 0.2], dx: 0.78, dz: 0.62, len: 2.2, wid: 1.45, lowY: 0.17, grade: C,
    rows: L.isLod1() ? 1 : 3, cols: L.isLod1() ? 1 : 2, rafters: L.isLod1() ? 1 : 2,
  });
  const p3 = L.addCollapsedRoof(mesh, rnd, {
    high: [3.75, 0.98, 0.3], dx: 0.3, dz: 0.95, len: 1.65, wid: 1.15, lowY: 0.16, grade: C,
    rows: L.isLod1() ? 1 : 2, cols: L.isLod1() ? 1 : 2, rafters: L.isLod1() ? 0 : 2,
  });
  // support rubble under the plane high edges + low edges
  L.addRubblePile(mesh, rnd, { cx: 0.35, cz: 0.35, rx: 1.25, rz: 0.95, count: L.isLod1() ? 4 : 6, yMax: 0.8, big: 0.36, small: 0.13, darken: 0.62, tiles: 2, grade: gradeC });
  L.addRubblePile(mesh, rnd, { cx: 3.85, cz: 0.55, rx: 0.95, rz: 0.8, count: L.isLod1() ? 4 : 6, yMax: 0.82, big: 0.36, small: 0.13, darken: 0.62, tiles: 2, grade: gradeC });
  L.addRubblePile(mesh, rnd, { cx: p1.low[0] - 0.3, cz: p1.low[2] + 0.5, rx: 1.1, rz: 0.85, count: L.isLod1() ? 3 : 5, yMax: 0.38, big: 0.32, small: 0.12, darken: 0.6, tiles: 3, grade: gradeC });

  // ── graded sooty rubble field + ash patches
  L.addRubblePile(mesh, rnd, { cx: 1.8, cz: 1.25, rx: 2.9, rz: 2.0, count: L.isLod1() ? 12 : 26, yMax: 1.12, big: 0.46, small: 0.16, darken: 0.62, tiles: L.isLod1() ? 5 : 12, grade: gradeC, ash: true });
  L.addRubblePile(mesh, rnd, { cx: 2.6, cz: 3.45, rx: 1.45, rz: 0.78, count: L.isLod1() ? 6 : 11, yMax: 0.46, big: 0.32, small: 0.12, darken: 0.58, tiles: L.isLod1() ? 3 : 6, grade: gradeC });
  L.addRubblePile(mesh, rnd, { cx: -4.5, cz: -2.3, rx: 1.05, rz: 0.85, count: L.isLod1() ? 4 : 9, yMax: 0.52, big: 0.34, small: 0.12, darken: 0.62, tiles: L.isLod1() ? 3 : 6, grade: gradeC });
  L.addRubblePile(mesh, rnd, { cx: -6.1, cz: 1.55, rx: 0.68, rz: 1.3, count: L.isLod1() ? 4 : 8, yMax: 0.44, big: 0.3, small: 0.11, darken: 0.6, tiles: L.isLod1() ? 2 : 4, grade: gradeC });
  L.addRubblePile(mesh, rnd, { cx: 6.45, cz: 0.6, rx: 0.72, rz: 1.25, count: L.isLod1() ? 4 : 8, yMax: 0.44, big: 0.3, small: 0.11, darken: 0.62, tiles: L.isLod1() ? 2 : 4, grade: gradeC });
  // scattered debris inside the ruin: rubble on the old stall floor + charred planks + broken partition boards
  L.addRubblePile(mesh, rnd, { cx: -2.0, cz: 0.55, rx: 1.5, rz: 0.95, count: L.isLod1() ? 5 : 10, yMax: 0.42, big: 0.3, small: 0.11, darken: 0.62, tiles: L.isLod1() ? 2 : 5, grade: gradeC });
  L.addRubblePile(mesh, rnd, { cx: 0.9, cz: -1.55, rx: 1.4, rz: 0.85, count: L.isLod1() ? 4 : 8, yMax: 0.38, big: 0.28, small: 0.11, darken: 0.62, tiles: L.isLod1() ? 2 : 4, grade: gradeC });
  if (!L.isLod1()) {
    for (const [px, pz, ry, rz, len] of [[-1.4, 0.2, 24, 5, 1.5], [-0.5, -0.4, -38, -6, 1.3], [2.6, -0.7, 54, 7, 1.45], [0.6, -2.0, 12, -4, 1.6], [-3.2, -1.1, -18, 8, 1.35], [4.6, -0.4, 68, -8, 1.25]]) {
      L.addBox(mesh, { center: [px, 0.13 + rnd() * 0.08, pz], size: [len, 0.05, 0.22], bevel: 0, color: L.mixc(L.vary(P.timber, rnd, 0.08), P.char, 0.66), basis: L.eulerBasis([(rnd() - 0.5) * 6, ry, rz]) });
    }
    // fallen charred partition boards leaning on the back-left rubble
    for (const [px, pz, ry, rz] of [[-4.35, -1.5, 18, 52], [-3.85, -1.35, -24, 38], [-5.05, -1.75, 40, 64]]) {
      L.addBox(mesh, { center: [px, 0.42, pz], size: [0.24, 1.25, 0.045], bevel: 0, color: L.mixc(L.vary(P.timber, rnd, 0.08), P.char, 0.68), basis: L.eulerBasis([rz, ry, 10]) });
    }
    // severed rope + old trough plank
    L.addBeam(mesh, { from: [3.2, 0.1, 1.9], to: [4.9, 0.16, 2.5], width: 0.2, height: 0.05, bevel: 0, color: L.mixc(P.timberDark, P.char, 0.5) });
  }
  // charred hay bales and hay wisps in the ruin
  L.hayBale(mesh, rnd, { x: -0.4, y: 0.42, z: 1.55, rotY: 28, charred: 0.82 });
  L.hayPile(mesh, rnd, { x: 0.8, y: 0.28, z: 1.9, rx: 0.6, ry: 0.18, rz: 0.4, charred: 0.76 });
  // broken charred cart wheel half-buried in the front-right rubble
  L.cartWheel(mesh, rnd, { x: 4.35, y: 0.36, z: 2.45, r: 0.56, rotX: 64, rotZ: 14, rotY: 20, charred: 0.62, broken: true });
  // charred barrel staves scattered
  for (let i = 0; i < 4; i += 1) L.addBeam(mesh, { from: [-2.2 + rnd() * 4.2, 0.05, 2.2 + rnd() * 1.4], to: [-1.9 + rnd() * 4.2, 0.14 + rnd() * 0.08, 2.5 + rnd() * 1.4], width: 0.085, height: 0.04, bevel: 0.01, color: L.mixc(P.timber, P.char, 0.6) });
  void gradeCol; void p2; void p3;
  return {
    colliders: [
      { center: [1.75, 0.62, 1.0], size: [5.2, 1.25, 3.4] },
      { center: [-4.9, 0.9, -2.2], size: [2.4, 1.8, 1.8] },
      { center: [4.7, 0.5, 1.7], size: [2.3, 1.0, 2.7] },
      { center: [-6.35, 0.35, 1.4], size: [1.2, 0.7, 2.4] },
    ],
  };
}

function mixFloor() { return [0.021, 0.0115, 0.0052]; }
function earthFloorChar(mesh, rnd) {
  const c = mixFloor();
  L.addBox(mesh, { center: [0, 0.035, 0], size: [11.7, 0.07, 5.7], bevel: 0, color: c });
  if (!L.isLod1()) {
    // soot / ash scorch patches breaking up the dark earth floor (kept smaller than the floor so the earth reads)
    const ashc = (k) => L.mixc([0.075, 0.062, 0.05], [0.03, 0.025, 0.02], 0.25 + 0.45 * k);
    const patches = [[3.0, 0.074, 1.1, 1.35, 0.95, 0.85], [0.7, 0.074, 0.2, 1.25, 0.85, 0.55], [-2.5, 0.074, 0.7, 1.1, 0.85, 0.3], [-4.3, 0.074, -1.7, 0.85, 0.7, 0.4], [1.3, 0.074, 2.1, 1.05, 0.65, 0.7], [-0.8, 0.074, -2.0, 0.9, 0.55, 0.45]];
    for (const [px, py, pz, rx, rz, k] of patches) {
      const n = 9, ring = [];
      for (let i = 0; i < n; i += 1) { const a = (i / n) * Math.PI * 2; const rr = 0.72 + 0.4 * hash3(i * 2.3 + px, pz, 1.7); ring.push([px + Math.cos(a) * rx * rr, py, pz + Math.sin(a) * rz * rr]); }
      const c0 = ashc(k);
      for (let i = 0; i < n; i += 1) { const p = ring[i], q = ring[(i + 1) % n]; mesh.tri([px, py, pz], q, p, [c0, L.scalec(c0, 0.86), L.scalec(c0, 1.1)]); }
    }
    // flagstones under the old aisle (darkened)
    for (let i = 0; i < 5; i += 1) L.addStone(mesh, rnd, { center: [-2.0 + i * 1.02, 0.085, 1.35 + (i % 2) * 1.1], size: [0.9, 0.06, 1.0], color: L.scalec(L.mixc(L.stoneCol(rnd, { darken: 0.55, charred: 0.35 }), L.hx('#5a4636'), 0.4), 0.42), rotY: (rnd() - 0.5) * 8, bevel: 0.02 });
  }
}

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('build_stable.mjs')) {
  const argv = process.argv.slice(2);
  try {
    L.emitAsset(spec, { intact: buildIntact, damaged: buildDamaged, under_construction: buildUnderConstruction, destroyed: buildDestroyed }, { noLod: argv.includes('--no-lod'), quiet: argv.includes('--quiet') });
  } catch (err) {
    console.error(`FAIL stable: ${err.message}`);
    process.exit(1);
  }
}
