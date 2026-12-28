#!/usr/bin/env node
// build_bathhouse.mjs — Wave 2 Pair A: stone-and-timber bathhouse (8 x 7 m, 4 states + LOD1).
//   node assets/tools/asset-pipeline/pairs/a1-homes/build_bathhouse.mjs [--no-lod] [--quiet] [--stats]
import { rng, hash3, addMesh, ColourMesh } from '../../gate/lib_gate.mjs';
import { WAVE2_BY_ID } from './wave2_registry.mjs';
import * as L from './wave2_lib.mjs';

const spec = WAVE2_BY_ID.bathhouse;
const HW = 4, HD = 3.5;
const PLATE = 3.47, RISE = 6.0, EAVEX = 4.98, OVERZ = 5.16;
const ROOF = 'Roof_RoundTiles_8x8', GABLE = 'Roof_Front_Brick8';
// shared damage epicentres (world coords)
const HOLE = { x: 2.1, y: 6.5, z: -0.9, rx: 1.5, ry: 1.15, rz: 1.65 };
const BREACH = { x: 4.0, y: 1.75, z: 0.55 };
const TANK = { x: 4.68, y: 0, z: -1.25 };
const EPIC = [[HOLE.x, HOLE.y, HOLE.z], [BREACH.x, BREACH.y, BREACH.z], [TANK.x, 1.9, TANK.z]];

const P = L.P;
const K = L.K;
const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const holeTest = (c) => {
  const dx = (c[0] - HOLE.x) / HOLE.rx, dy = (c[1] - HOLE.y) / HOLE.ry, dz = (c[2] - HOLE.z) / HOLE.rz;
  const n = (hash3(c[0] * 2.1, c[1] * 2.1, c[2] * 2.1) - 0.5) * 0.55;
  return Math.sqrt(dx * dx + dy * dy + dz * dz) + n < 1.0;
};
const gradeC = (c, p) => L.sootGrade(L.scalec(c, 0.7), p, EPIC, { base: 0.22, strength: 0.95, rad: 3.6 });
const gradeMild = (c, p) => L.sootGrade(c, p, EPIC, { base: 0.04, strength: 0.85, rad: 3.8 });

function ctxBase(scorch = null) {
  L.setBlockContext({ halfW: HW, halfD: HD, floorY: 0.35, levels: [{}], roof: { rise: RISE, eaveX: EAVEX, overZ: OVERZ }, chimneys: [] });
  const base = L.makeTint(scorch);
  L.setTint((col, mat, c) => {
    let out = base(col, mat, c);
    if (mat === 'MI_Plaster') out = L.scalec(L.mixc(out, P.plasterDirty, 0.3), 0.84);
    if (mat === 'MI_WoodTrim' || mat === 'MI_WoodTrim_Wear') out = L.scalec(out, 0.9);
    return out;
  });
}
function dmgTint(col, mat, c) {
  let out = L.scorchAt([HOLE.x, HOLE.y, HOLE.z], 2.5, 1)(col, mat, c);
  out = L.scorchAt([BREACH.x, BREACH.y, BREACH.z], 2.2, 0.9)(out, mat, c);
  const dR = dist3(c, [HOLE.x, HOLE.y, HOLE.z]);
  if (mat === 'MI_RoundTiles' && dR < 3.0) out = L.mixc(out, P.soot, 0.38 * (1 - L.smooth(0.9, 3.0, dR)));
  return out;
}

const plasterCol = (rnd) => L.vary(L.mixc(P.plasterTint, P.plasterDirty, 0.34), rnd, 0.05);

/** Plaster panel box (axis-aligned rectangle in a wall plane), with a couple of weather stains. */
function plasterPanel(mesh, rnd, { along, x0, x1, z0, z1, y0, y1, out = 0, thick = 0.13, stains = true, charred = 0, grade = null }) {
  const alongX = along === 'x';
  const L1 = alongX ? Math.abs(x1 - x0) : Math.abs(z1 - z0);
  const c0 = alongX ? (x0 + x1) / 2 : (z0 + z1) / 2;
  const fixed = alongX ? (z0 + z1) / 2 + out : (x0 + x1) / 2 + out;
  const c = plasterCol(rnd);
  let col = c;
  if (charred > 0) col = L.mixc(col, P.char, L.clamp01(charred) * 0.85);
  if (grade) col = grade(col, alongX ? [c0, (y0 + y1) / 2, fixed] : [fixed, (y0 + y1) / 2, c0]);
  const size = alongX ? [L1, y1 - y0, thick] : [thick, y1 - y0, L1];
  const center = alongX ? [c0, (y0 + y1) / 2, fixed] : [fixed, (y0 + y1) / 2, c0];
  L.addBox(mesh, { center, size, bevel: 0, color: col });
  if (stains && !L.isLod1() && L1 > 1.0 && y1 - y0 > 0.8) {
    // damp band along the foot + two irregular weather stains (thin proud boxes)
    const sc = L.mixc(col, P.plasterDirty, 0.7);
    const bandC = L.mixc(col, L.mixc(P.plasterDirty, P.charMid, 0.25), 0.55);
    const sgn = out >= 0 ? 1 : -1;
    const bp = alongX ? [c0, y0 + 0.16, fixed + sgn * (thick / 2 + 0.008)] : [fixed + sgn * (thick / 2 + 0.008), y0 + 0.16, c0];
    L.addBox(mesh, { center: bp, size: alongX ? [L1 - 0.06, 0.3, 0.02] : [0.02, 0.3, L1 - 0.06], bevel: 0, color: bandC });
    for (let i = 0; i < 2; i += 1) {
      const t = 0.24 + i * 0.48 + (rnd() - 0.5) * 0.1;
      const a = alongX ? x0 + L1 * t : z0 + L1 * t;
      const yy = y0 + 0.35 + rnd() * (y1 - y0 - 0.6);
      const sw = 0.3 + rnd() * 0.3, sh = 0.16 + rnd() * 0.18;
      const p = alongX ? [a, yy, fixed + sgn * (thick / 2 + 0.007)] : [fixed + sgn * (thick / 2 + 0.007), yy, a];
      L.addBox(mesh, { center: p, size: alongX ? [sw, sh, 0.018] : [0.018, sh, sw], bevel: 0, color: L.vary(sc, rnd, 0.08) });
    }
  }
}

/** Low fieldstone base wall + plinth of the bathhouse (ragged topFn for the destroyed state). */
function stoneBase(mesh, rnd, { damaged = false, under = false, rightHalf = false, topFn = null, darken = 0.14, charred = 0, grade = null, skipRight = null } = {}) {
  const o = { thick: 0.36, courseH: 0.6, len: [1.35, 2.05], darken, charred, topFn, grade };
  L.stoneRun(mesh, rnd, { x0: -4.18, x1: 4.18, z0: -3.5, z1: -3.5, y0: 0, y1: 1.24, ...o });
  L.stoneRun(mesh, rnd, { x0: -4.0, x1: -4.0, z0: -3.5, z1: 3.5, y0: 0, y1: 1.24, ...o });
  if (!under) {
    L.stoneRun(mesh, rnd, { x0: 4.0, x1: 4.0, z0: -3.7, z1: 3.7, y0: 0, y1: 1.24, ...o, skip: skipRight });
  } else if (rightHalf) {
    L.stoneRun(mesh, rnd, { x0: 4.0, x1: 4.0, z0: -3.7, z1: -0.2, y0: 0, y1: 1.24, ...o });
  }
  // front stone wall either side of the double door (door opening x -0.78..0.78)
  L.stoneRun(mesh, rnd, { x0: -4.18, x1: -0.78, z0: 3.5, z1: 3.5, y0: 0, y1: 1.24, ...o });
  L.stoneRun(mesh, rnd, { x0: 0.78, x1: 4.18, z0: 3.5, z1: 3.5, y0: 0, y1: 1.24, ...o });
  // stone threshold + door steps
  L.addStone(mesh, rnd, { center: [0, 0.15, 3.62], size: [1.9, 0.30, 0.62], color: L.mixc(L.stoneCol(rnd, { darken }), P.stone[2], 0.25), bevel: 0.03 });
  L.addBox(mesh, { center: [0, 0.11, 4.02], size: [2.3, 0.22, 0.42], bevel: 0.03, color: L.vary(P.step, rnd, 0.05) });
  L.addBox(mesh, { center: [0, 0.055, 4.42], size: [2.6, 0.11, 0.46], bevel: 0.028, color: L.vary(P.stone[1], rnd, 0.05) });
  if (damaged) {
    // broken stone chunks at the right-side wall breach
    for (let i = 0; i < 3; i += 1) {
      const p = [4.55 + rnd() * 0.7, 0.2 + rnd() * 0.1, 0.2 + i * 0.38 + rnd() * 0.2];
      L.addStone(mesh, rnd, { center: p, size: [0.4 + rnd() * 0.16, 0.26 + rnd() * 0.1, 0.4 + rnd() * 0.18], color: L.vary(L.mixc(P.stone[3], P.char, 0.2), rnd, 0.08), rotY: rnd() * 80, tiltX: (rnd() - 0.5) * 20, bevel: 0.024 });
    }
  }
}

/** Window: dark reveal + glass pane + mullions + timber frame + sill (+ open shutters). */
function windowUnit(mesh, rnd, { cx, cy, w = 0.95, h = 1.1, side = 'front', shutters = true, charred = 0, broken = false, skew = 0 }) {
  const dir = side === 'front' ? [0, 0, 1] : side === 'back' ? [0, 0, -1] : side === 'right' ? [1, 0, 0] : [-1, 0, 0];
  const alongX = side === 'front' || side === 'back';
  const wallOff = side === 'front' ? 3.5 : side === 'back' ? -3.5 : side === 'right' ? 4.0 : -4.0;
  const at = (a, y, o) => (alongX ? [a, y, wallOff + dir[2] * o] : [wallOff + dir[0] * o, y, a]);
  const rotY = side === 'front' ? 0 : side === 'back' ? 180 : side === 'right' ? 90 : -90;
  const wood = charred > 0 ? L.mixc(P.timberDark, P.char, L.clamp01(charred) * 0.8) : P.timberDark;
  // dark reveal backing
  L.addBox(mesh, { center: at(cx, cy, 0.085), size: alongX ? [w + 0.24, h + 0.24, 0.03] : [0.03, h + 0.24, w + 0.24], bevel: 0, color: L.mixc(P.char, P.charMid, 0.35) });
  // glass
  const gp = at(cx, cy, 0.185);
  L.addGlassPane(mesh, { x: gp[0], y: gp[1], z: gp[2], w: w - 0.08, h: h - 0.08, rotY, cols: 2, rows: 2 });
  // frame: 2 jambs + lintel + bottom rail + sill
  const mk = (a, y, sx, sy) => L.addBox(mesh, { center: at(a, y, 0.2), size: alongX ? [sx, sy, 0.13] : [0.13, sy, sx], bevel: 0, color: L.vary(wood, rnd, 0.06) });
  mk(cx - w / 2 - 0.06, cy, 0.13, h + 0.24);
  mk(cx + w / 2 + 0.06, cy, 0.13, h + 0.24);
  mk(cx, cy + h / 2 + 0.06, w + 0.3, 0.13);
  mk(cx, cy - h / 2 - 0.06, w + 0.3, 0.12);
  const sill = at(cx, cy - h / 2 - 0.16, 0.27);
  L.addBox(mesh, { center: sill, size: alongX ? [w + 0.44, 0.08, 0.3] : [0.3, 0.08, w + 0.44], bevel: L.isLod1() ? 0 : 0.02, color: L.vary(P.stone[2], rnd, 0.05) });
  if (shutters && !L.isLod1()) {
    // open plank shutters flat against the wall on either side of the window
    for (const s of [-1, 1]) {
      const sw = 0.44, a = cx + s * (w / 2 + 0.2 + sw / 2);
      const sc = L.mixc(L.mixc(P.timber, P.timberGrey, 0.35), P.clothBlue, 0.1);
      if (broken && s > 0) continue;
      void skew;
      const b = L.eulerBasis([0, rotY, 0]);
      const cb = at(a, cy, 0.24);
      L.addBox(mesh, { center: cb, size: alongX ? [sw, h + 0.06, 0.05] : [0.05, h + 0.06, sw], bevel: L.isLod1() ? 0 : 0.012, color: L.vary(sc, rnd, 0.08) });
      for (const dy of [-h * 0.3, h * 0.3]) {
        const pb = at(a, cy + dy, 0.275);
        L.addBox(mesh, { center: pb, size: alongX ? [sw - 0.04, 0.075, 0.03] : [0.03, 0.075, sw - 0.04], bevel: 0, color: L.scalec(sc, 0.78), basis: b });
      }
      // iron strap hinges toward the jamb
      const hb = at(cx + s * (w / 2 + 0.09), cy + h * 0.28, 0.27);
      L.addBox(mesh, { center: hb, size: alongX ? [0.2, 0.055, 0.025] : [0.025, 0.055, 0.2], bevel: 0, color: mixIron(rnd) });
    }
  }
}
function mixIron(rnd) { return L.vary(L.mixc(P.iron, P.ironLight, 0.45), rnd, 0.1); }

/** Timber framing: corner posts, studs, top plates, base rails, knee braces. */
function frameTimber(mesh, rnd, { damaged = false, backPosts = 3, sidePosts = 2, charred = 0 } = {}) {
  const post = (x, z, y0, y1, w, d = w, bevel = 0.026, col = null, leanZ = 0) => L.timberPost(mesh, rnd, x, z, { y0, y1, w, d, color: col || P.timber, bevel, charred, leanZ });
  // corner posts
  for (const [x, z] of [[-4, -3.5], [4, -3.5], [-4, 3.5], [4, 3.5]]) post(x, z, 0.3, PLATE + 0.02, 0.25, 0.25);
  // back wall studs
  for (let i = 0; i < backPosts; i += 1) post(-3 + i * (6 / Math.max(1, backPosts - 1 || 1)) - (backPosts === 1 ? 0 : 0), -3.5, 1.1, PLATE + 0.01, 0.19, 0.15, 0.02);
  // side studs
  for (const sx of [-1, 1]) for (let i = 0; i < sidePosts; i += 1) {
    const z = -2.1 + i * 1.15;
    if (sx > 0 && z > 0.6 && z < 2.2) continue; // keep the right-side window bay clear
    post(sx * 4, z, 1.1, PLATE + 0.01, 0.19, 0.15, 0.02);
  }
  // front door jambs + outer studs
  post(-0.98, 3.5, 0.28, PLATE + 0.02, 0.22, 0.22);
  post(0.98, 3.5, 0.28, PLATE + 0.02, 0.22, 0.22, 0.026, null, damaged ? 2 : 0);
  post(-1.9, 3.5, 1.1, PLATE + 0.01, 0.17, 0.15, 0.02);
  post(1.9, 3.5, 1.1, PLATE + 0.01, 0.17, 0.15, 0.02);
  post(-3.1, 3.5, 1.1, PLATE + 0.01, 0.17, 0.15, 0.02);
  post(3.1, 3.5, 1.1, PLATE + 0.01, 0.17, 0.15, 0.02);
  // top plates + mid belt rail sitting on the stone base
  const pl = (from, to, y, w, h, col) => L.beam(mesh, rnd, from, to, { w, h, color: col || P.timberDark, bevel: 0.02, charred });
  pl([-4.25, PLATE - 0.07, 3.5], [4.25, PLATE - 0.07, 3.5], 0.22, 0.22);
  pl([-4.25, PLATE - 0.07, -3.5], [4.25, PLATE - 0.07, -3.5], 0.22, 0.22);
  pl([-4.0, PLATE - 0.07, -3.7], [-4.0, PLATE - 0.07, 3.7], 0.22, 0.22);
  pl([4.0, PLATE - 0.07, -3.7], [4.0, PLATE - 0.07, 3.7], 0.22, 0.22);
  for (const [f, t] of [
    [[-4.2, 1.34, 3.5], [-0.82, 1.34, 3.5]], [[0.82, 1.34, 3.5], [4.2, 1.34, 3.5]],
    [[-4.2, 1.34, -3.5], [4.2, 1.34, -3.5]], [[-4.0, 1.34, -3.68], [-4.0, 1.34, 3.68]], [[4.0, 1.34, -3.68], [4.0, 1.34, 3.68]],
  ]) pl(f, t, 0.17, 0.16, null);
  // knee braces under the top plate (corner pairs + porch front)
  if (!L.isLod1()) {
    const br = (from, to) => L.beam(mesh, rnd, from, to, { w: 0.09, h: 0.11, color: P.timberDark, bevel: 0, charred, up: [0, 0, 1] });
    for (const sx of [-1, 1]) {
      br([sx * 3.78, PLATE - 0.78, 3.5], [sx * 3.12, PLATE - 0.17, 3.5]);
      br([sx * 3.78, PLATE - 0.78, -3.5], [sx * 3.12, PLATE - 0.17, -3.5]);
      br([sx * 3.0, PLATE - 0.78, 3.5], [sx * 3.78, PLATE - 0.17, 3.5]);
      br([sx * 4.0, PLATE - 0.78, -3.22], [sx * 4.0, PLATE - 0.17, -2.56]);
      br([sx * 4.0, PLATE - 0.78, 3.22], [sx * 4.0, PLATE - 0.17, 2.56]);
    }
  }
}

/** Copper/iron water tank, built upright at origin in a sub-mesh then rotated/translated. */
function addTank(mesh, rnd, { x = 0, y = 0, z = 0, r = 0.56, h = 1.42, rotX = 0, rotY = 0, rotZ = 0, charred = 0, damagedDetail = false }) {
  const sub = new ColourMesh();
  const cop = (c) => (charred > 0 ? L.mixc(c, P.char, L.clamp01(charred) * 0.85) : c);
  const bands = [
    [r * 0.78, 0.0], [r * 0.95, 0.1], [r, 0.35], [r, h - 0.3], [r * 0.94, h - 0.06], [r * 0.8, h],
  ];
  L.addLathe(sub, {
    x: 0, y: 0, z: 0, sides: L.isLod1() ? 8 : 14, profile: bands.map(([rr, yy]) => [rr, yy]),
    colFn: (b, i) => {
      const base = i % 3 === 0 ? L.mixc(P.copper, P.verdigris, 0.35) : i % 2 ? P.copper : P.copperLight;
      return L.vary(cop(L.scalec(base, b === 0 ? 0.72 : 1)), rnd, 0.08);
    },
  });
  // iron hoops
  if (!L.isLod1()) {
    for (const hy of [0.26, 0.72, 1.12].filter((v) => v < h - 0.1)) {
      const rr = r * (hy < 0.5 ? 0.97 : 1.015) + 0.014;
      L.addLathe(sub, { x: 0, y: hy, z: 0, sides: 14, profile: [[rr, 0], [rr, 0.055]], colFn: (b, i) => (i % 2 ? cop(P.iron) : cop(P.ironLight)), capTop: false, capBottom: false });
    }
  }
  // domed lid + knob
  L.addLathe(sub, { x: 0, y: h, z: 0, sides: L.isLod1() ? 8 : 14, profile: [[r * 0.86, 0], [r * 0.74, 0.07], [r * 0.42, 0.13], [r * 0.1, 0.16]], colFn: (b) => (b < 0 ? P.copperDark : cop(b === 1 ? P.copper : P.copperLight)) });
  L.addBox(sub, { center: [0, h + 0.23, 0], size: [0.12, 0.16, 0.12], bevel: 0, color: cop(P.iron) });
  if (!L.isLod1() && !damagedDetail) {
    // rivet band + side hatch
    L.addBox(sub, { center: [r * 0.99, h * 0.55, 0], size: [0.06, 0.34, 0.3], bevel: 0.02, color: cop(L.scalec(P.copperDark, 0.9)) });
  }
  const M = L.eulerBasis([rotX, rotY, rotZ]);
  const fn = (p) => [
    x + M[0][0] * p[0] + M[0][1] * p[1] + M[0][2] * p[2],
    y + M[1][0] * p[0] + M[1][1] * p[1] + M[1][2] * p[2],
    z + M[2][0] * p[0] + M[2][1] * p[1] + M[2][2] * p[2],
  ];
  addMesh(mesh, sub, fn);
  void rotY;
}
function pipe(mesh, rnd, points, { r = 0.055, col = P.copper, sides = 8, charred = 0, cap = true } = {}) {
  const c = charred > 0 ? L.mixc(col, P.char, L.clamp01(charred) * 0.85) : col;
  L.addTube(mesh, { points, radii: r, sides: L.isLod1() ? 5 : sides, color: c, colorFn: (l, i) => (i % 2 ? c : L.scalec(L.mixc(c, P.copperLight, 0.4), 1.08)), cap });
}

function tankStand(mesh, rnd, { damaged = false, built = true, x = TANK.x, z = TANK.z } = {}) {
  const yTop = 1.32;
  const wood = P.timberDark;
  const legs = [[-0.42, -0.42], [0.42, -0.42], [-0.42, 0.42], [0.42, 0.42]];
  legs.forEach(([dx, dz], i) => {
    if (!built && i === 3) return;
    if (damaged && i === 3) return;
    L.addStone(mesh, rnd, { center: [x + dx, 0.12, z + dz], size: [0.34, 0.24, 0.34], color: L.stoneCol(rnd, { darken: 0.12 }), bevel: 0.026 });
    L.timberPost(mesh, rnd, x + dx, z + dz, { y0: 0.2, y1: yTop, w: 0.14, color: wood, bevel: 0.018, leanZ: damaged && i === 2 ? 9 : 0 });
  });
  if (built) {
    for (const dz of [-0.42, 0.42]) L.beam(mesh, rnd, [x - 0.55, 0.72, z + dz], [x + 0.55, 0.72, z + dz], { w: 0.1, h: 0.12, color: wood, bevel: 0.014 });
    for (const dx of [-0.42, 0.42]) L.beam(mesh, rnd, [x + dx, 0.72, z - 0.55], [x + dx, 0.72, z + 0.55], { w: 0.1, h: 0.12, color: wood, bevel: 0.014 });
    L.addBox(mesh, { center: [x, yTop + 0.04, z], size: [1.35, 0.11, 1.35], bevel: 0.022, color: L.vary(P.timber, rnd, 0.06), basis: L.eulerBasis([0, 0, damaged ? 4 : 0]) });
  }
}

function cupola(mesh, rnd, { y = 9.05, tilt = 0, missing = 0, intact = true } = {}) {
  // louvered vent cupola on the ridge
  const sub = new ColourMesh();
  const wood = P.timberDark, tile = P.roofTile;
  L.addBox(sub, { center: [0, 0.06, 0], size: [0.95, 0.12, 0.95], bevel: L.isLod1() ? 0 : 0.02, color: L.vary(P.timber, rnd, 0.06) });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) L.addBox(sub, { center: [sx * 0.42, 0.52, sz * 0.42], size: [0.1, 0.86, 0.1], bevel: 0, color: wood });
  // louvre slats on all four sides (2 are open louvers, 2 higher boarded)
  for (const [side, n] of [[0, intact ? 3 : 2], [1, intact ? 3 : 2], [2, 3], [3, 3]]) {
    for (let i = 0; i < n; i += 1) {
      const yy = 0.25 + i * 0.17;
      const c = L.vary(P.timber, rnd, 0.07);
      if (side % 2 === 0) L.addBox(sub, { center: [0, yy, side === 0 ? 0.44 : -0.44], size: [0.84, 0.085, 0.05], bevel: 0, color: c, basis: L.eulerBasis([side === 0 ? 24 : -24, 0, 0]) });
      else L.addBox(sub, { center: [side === 1 ? 0.44 : -0.44, yy, 0], size: [0.05, 0.085, 0.84], bevel: 0, color: c, basis: L.eulerBasis([0, 0, side === 1 ? -24 : 24]) });
    }
  }
  // little pyramidal tiled cap: 4 sloped boards + finial
  for (const [ax, sgn] of [[0, 1], [0, -1], [2, 1], [2, -1]]) {
    const c = L.vary(L.mixc(tile, P.roofTileDark, 0.3), rnd, 0.08);
    if (ax === 0) L.addBox(sub, { center: [0, 1.02, sgn * 0.25], size: [1.12, 0.06, 0.68], bevel: L.isLod1() ? 0 : 0.018, color: c, basis: L.eulerBasis([sgn * 38, 0, 0]) });
    else L.addBox(sub, { center: [sgn * 0.25, 1.0, 0], size: [0.68, 0.06, 1.08], bevel: L.isLod1() ? 0 : 0.018, color: c, basis: L.eulerBasis([0, 0, -sgn * 38]) });
  }
  L.addBox(sub, { center: [0, 1.3, 0], size: [0.14, 0.26, 0.14], bevel: 0, color: wood });
  L.addSpike(sub, { at: [0, 1.42, 0], dir: [0, 1, 0], len: 0.42, r: 0.07, sides: 6, color: P.iron, tipColor: P.ironLight });
  const M = L.eulerBasis([0, 0, tilt]);
  addMesh(mesh, sub, (p) => [M[0][0] * p[0] + M[0][2] * p[2], y + M[1][0] * p[0] + M[1][1] * p[1] + M[1][2] * p[2], M[2][0] * p[0] + M[2][2] * p[2]]);
  void missing;
}

function porch(mesh, rnd, { damaged = false, under = false } = {}) {
  // two timber posts on stone pads under the deep front overhang, eave beam + braces
  const pz = 4.62, yB = PLATE - 0.12;
  for (const sx of [-1, 1]) {
    const x = sx * 1.25;
    if (under && sx > 0) {
      // second post lying on the porch deck
      L.addBox(mesh, { center: [1.4, 0.24, 4.45], size: [0.19, 2.7, 0.19], bevel: 0.022, color: L.vary(P.timber, rnd, 0.06), basis: L.eulerBasis([0, 12, 90]) });
      continue;
    }
    L.addStone(mesh, rnd, { center: [x, 0.2, pz], size: [0.42, 0.34, 0.42], color: L.mixc(L.stoneCol(rnd), P.stone[1], 0.4), bevel: 0.03 });
    const lean = damaged && sx > 0 ? 5 : 0;
    L.timberPost(mesh, rnd, x, pz, { y0: 0.32, y1: yB + 0.06, w: 0.2, color: P.timber, bevel: 0.026, leanZ: lean });
    if (!L.isLod1()) {
      // knee braces to the eave beam
      L.beam(mesh, rnd, [x - sx * 0.06, yB - 0.62, pz], [x - sx * 0.62, yB - 0.08, pz], { w: 0.085, h: 0.11, color: P.timberDark, bevel: 0 });
      L.beam(mesh, rnd, [x + sx * 0.06, yB - 0.62, pz], [x + sx * 0.62, yB - 0.08, pz], { w: 0.085, h: 0.11, color: P.timberDark, bevel: 0 });
    }
  }
  L.beam(mesh, rnd, [-1.85, yB, pz], [1.85, yB, pz], { w: 0.19, h: 0.2, color: P.timberDark, bevel: 0.02 });
  // eave rafters from the wall plate out to the porch beam (visible under the overhang)
  if (!L.isLod1() && !under) {
    for (const x of [-3.4, -2.4, -1.2, 0, 1.2, 2.4, 3.4]) {
      L.beam(mesh, rnd, [x, PLATE + 0.14, 3.56], [x, yB + 0.14, pz + 0.1], { w: 0.085, h: 0.12, color: P.timberDark, bevel: 0, up: [0, 0, 1] });
    }
  }
  // bench on the porch (right of the door) + lantern on the left porch post
  if (!under && !damaged) {
    L.addBench(mesh, rnd, 2.6, 3.85, 0);
    L.addLantern(mesh, -1.25, 2.55, 4.74, 'front');
  } else if (damaged && !under && !L.isLod1()) {
    L.addBench(mesh, rnd, 2.7, 3.9, 14);
  }
}

function sideDressing(mesh, rnd, { state = 'intact' } = {}) {
  const damaged = state === 'damaged';
  // ── right side (+X): water tank on timber stand, feed/overflow pipes, burst state in damaged
  if (state === 'intact' || state === 'under_construction') {
    tankStand(mesh, rnd, { built: state === 'intact' });
    if (state === 'intact') {
      addTank(mesh, rnd, { x: TANK.x, y: 1.39, z: TANK.z, r: 0.56, h: 1.42 });
      if (!L.isLod1()) {
        // feed pipe into the wall + elbow down, tap on the tank front, overflow pipe down to the ground
        pipe(mesh, rnd, [[TANK.x - 0.56, 2.05, TANK.z], [4.2, 2.05, TANK.z], [4.06, 1.95, TANK.z]], { r: 0.06 });
        pipe(mesh, rnd, [[TANK.x, 1.85, TANK.z + 0.58], [TANK.x, 1.72, TANK.z + 0.86], [TANK.x, 1.56, TANK.z + 0.9]], { r: 0.045 });
        L.addBox(mesh, { center: [TANK.x, 1.92, TANK.z + 0.68], size: [0.16, 0.06, 0.06], bevel: 0, color: P.iron });
        pipe(mesh, rnd, [[TANK.x + 0.34, 2.78, TANK.z + 0.2], [TANK.x + 0.68, 2.74, TANK.z + 0.2], [TANK.x + 0.7, 0.14, TANK.z + 0.2]], { r: 0.05 });
        L.addBox(mesh, { center: [4.05, 2.05, TANK.z], size: [0.1, 0.2, 0.2], bevel: 0, color: P.iron });
      }
    } else {
      // under construction: tank lying on its side on the ground waiting to be raised + pipe coil
      addTank(mesh, rnd, { x: 5.15, y: 0.52, z: -0.2, r: 0.56, h: 1.42, rotX: 84 });
      if (!L.isLod1()) pipe(mesh, rnd, [[4.35, 0.1, -1.9], [4.6, 0.08, -1.1], [5.0, 0.08, -0.7], [5.3, 0.3, 0.35]], { r: 0.055 });
    }
  } else if (damaged) {
    // tank knocked askew on the stand (one leg missing), leaking: burst pipes + wet drip patch
    tankStand(mesh, rnd, { damaged: true });
    addTank(mesh, rnd, { x: TANK.x - 0.12, y: 1.42, z: TANK.z + 0.06, r: 0.56, h: 1.42, rotX: 6, rotZ: -31, damagedDetail: true });
    if (!L.isLod1()) {
      // burst feed pipe stub from the wall + broken piece on the ground
      pipe(mesh, rnd, [[4.18, 2.05, TANK.z + 0.1], [4.05, 2.05, TANK.z + 0.1]], { r: 0.06 });
      pipe(mesh, rnd, [[4.42, 0.1, TANK.z + 0.5], [4.75, 0.1, TANK.z + 0.85], [4.95, 0.12, TANK.z + 0.55]], { r: 0.055, charred: 0.15 });
      pipe(mesh, rnd, [[4.9, 0.12, TANK.z - 0.55], [5.35, 0.1, TANK.z - 0.15], [5.45, 0.1, TANK.z + 0.5]], { r: 0.05 });
      // wet dark patch under the leak
      L.addBox(mesh, { center: [4.55, 0.056, TANK.z + 0.55], size: [1.35, 0.02, 1.25], bevel: 0, color: [0.035, 0.058, 0.075] });
      L.addRubblePile(mesh, rnd, { cx: 4.7, cz: TANK.z + 0.6, rx: 0.7, rz: 0.6, count: 3, yMax: 0.22, big: 0.2, small: 0.1, darken: 0.4, tiles: 0, grade: gradeC });
    }
  }
  // ── right side front (+X): wooden bathing tub + bucket + towel; left side (-X): bench + woodpile + steam vent flue
  if (state === 'intact') {
    // timber tub: staved lathe + iron hoops + dark water surface (right-front, visible from side/iso)
    L.addLathe(mesh, {
      x: 4.92, y: 0, z: 2.15, sides: L.isLod1() ? 8 : 12,
      profile: [[0.5, 0], [0.6, 0.12], [0.64, 0.42], [0.62, 0.62], [0.56, 0.62], [0.56, 0.52]],
      colFn: (b, i) => (b < 0 ? P.timberDark : L.vary(i % 2 ? P.timber : P.timberLight, rnd, 0.08)),
    });
    if (!L.isLod1()) {
      for (const hy of [0.2, 0.5]) L.addLathe(mesh, { x: 4.92, y: hy, z: 2.15, sides: 12, profile: [[0.615 + hy * 0.03, 0], [0.622 + hy * 0.03, 0.05]], colFn: (b, i) => (i % 2 ? P.iron : P.ironLight), capTop: false, capBottom: false });
      L.addLathe(mesh, { x: 4.92, y: 0.5, z: 2.15, sides: 12, profile: [[0.56, 0], [0.56, 0.01]], colFn: () => [0.035, 0.055, 0.07], capTop: true, capBottom: false });
      L.bucket(mesh, rnd, 4.45, 2.95, { s: 0.9, rot: 0.4 });
      // towel over the tub rim
      L.addBox(mesh, { center: [4.92, 0.64, 2.78], size: [0.42, 0.05, 0.3], bevel: 0.02, color: P.clothCream, basis: L.eulerBasis([0, 12, 9]) });
    }
    L.addBench(mesh, rnd, -5.05, -1.2, 90);
    if (!L.isLod1()) {
      L.addBox(mesh, { center: [-5.05, 0.56, -1.2], size: [0.42, 0.05, 0.5], bevel: 0.02, color: P.clothBlue, basis: L.eulerBasis([0, 6, 0]) });
      L.addWoodPile(mesh, rnd, -4.6, -2.55, { logs: 6, len: 0.8, r: 0.07, axis: 'z' });
      // steam vent flue running up the left wall with a rain cowl near the eave
      pipe(mesh, rnd, [[-4.12, 2.15, -2.9], [-4.28, 2.4, -2.9], [-4.28, 3.95, -2.9], [-4.55, 4.05, -2.9]], { r: 0.06 });
      L.addBox(mesh, { center: [-4.28, 4.02, -2.9], size: [0.3, 0.05, 0.3], bevel: 0.02, color: P.copperDark, basis: L.eulerBasis([0, 0, -22]) });
    }
  } else if (state === 'under_construction') {
    // materials staged at the left: timber stack + stone pile + mortar tub
    for (let i = 0; i < 4; i += 1) for (let j = 0; j < 2 - (i > 1 ? 1 : 0); j += 1) L.addBox(mesh, { center: [-5.0 - j * 0.22, 0.1 + i * 0.125, 0.2], size: [0.2, 0.12, 2.4], bevel: L.isLod1() ? 0 : 0.012, color: L.vary(i % 2 ? P.timberLight : P.plankPale, rnd, 0.07), basis: L.eulerBasis([0, 2, 0]) });
    L.addRubblePile(mesh, rnd, { cx: -5.2, cz: -2.1, rx: 0.6, rz: 0.9, count: L.isLod1() ? 4 : 9, yMax: 0.42, big: 0.3, small: 0.13, darken: 0.05, tiles: 0 });
    L.addBarrel(mesh, rnd, -4.95, 2.45, { r: 0.3, h: 0.5, rot: 0.3 });
    L.addLathe(mesh, { x: -4.95, y: 0.52, z: 2.45, sides: L.isLod1() ? 6 : 12, profile: [[0.26, 0], [0.27, 0.03]], colFn: () => L.hx('#9a9488'), capTop: true, capBottom: false });
  }
}

function frontExtras(mesh, rnd, { damaged = false, under = false } = {}) {
  if (under) return;
  // hanging bath sign on an iron bracket left of the door
  if (!L.isLod1() || true) {
    const x = -1.08, y = 3.15, z = 3.5;
    L.beam(mesh, rnd, [x, y, z], [x, y + 0.08, z + 0.72], { w: 0.055, h: 0.07, color: mixIron(rnd), bevel: 0.012 });
    if (!damaged) {
      L.beam(mesh, rnd, [x, y - 0.4, z], [x, y - 0.02, z + 0.55], { w: 0.04, h: 0.05, color: mixIron(rnd), bevel: 0 });
      L.addBox(mesh, { center: [x, y - 0.27, z + 0.52], size: [0.055, 0.5, 0.62], bevel: 0.03, color: P.clothBlue });
      L.addBox(mesh, { center: [x, y - 0.27, z + 0.52], size: [0.07, 0.09, 0.68], bevel: 0.02, color: P.iron });
      if (!L.isLod1()) {
        // white tub emblem: basin bar + two steam curls
        L.addBox(mesh, { center: [x + 0.02, y - 0.34, z + 0.52], size: [0.04, 0.07, 0.36], bevel: 0, color: P.clothCream });
        L.addBox(mesh, { center: [x + 0.02, y - 0.2, z + 0.44], size: [0.04, 0.05, 0.045], bevel: 0, color: P.clothCream });
        L.addBox(mesh, { center: [x + 0.02, y - 0.13, z + 0.52], size: [0.04, 0.06, 0.04], bevel: 0, color: P.clothCream, basis: L.eulerBasis([14, 0, 0]) });
        L.addBox(mesh, { center: [x + 0.02, y - 0.2, z + 0.6], size: [0.04, 0.05, 0.045], bevel: 0, color: P.clothCream });
      }
    }
  }
  // lantern right of the door
  if (!damaged) {
    L.addLantern(mesh, 1.25, 2.75, 3.56, 'front');
    if (!L.isLod1()) {
      L.crate(mesh, rnd, -2.65, 4.15, { s: 0.62, rotY: 14 });
      L.addBarrel(mesh, rnd, -3.25, 4.2, { r: 0.28, h: 0.68, rot: 0.4 });
    }
  } else {
    // fallen sign + broken bracket, crate knocked over
    L.addBox(mesh, { center: [-1.05, 0.1, 4.25], size: [0.05, 0.46, 0.6], bevel: 0.02, color: P.clothBlue, basis: L.eulerBasis([0, 28, 84]) });
    L.addBeam(mesh, { from: [-1.08, 3.14, 3.56], to: [-1.02, 2.78, 4.05], width: 0.05, height: 0.065, bevel: 0, color: mixIron(rnd) });
    if (!L.isLod1()) L.crate(mesh, rnd, -2.6, 4.2, { s: 0.62, rotY: 38 });
  }
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// STATE BUILDERS
// ═════════════════════════════════════════════════════════════════════════════════════════════
const COLLIDERS = [
  { center: [0, 1.75, -3.5], size: [8.4, 3.5, 0.5] },
  { center: [-4.0, 1.75, 0.0], size: [0.5, 3.5, 7.4] },
  { center: [4.0, 1.75, 0.0], size: [0.5, 3.5, 7.4] },
  { center: [-2.45, 1.75, 3.5], size: [3.1, 3.5, 0.5] },
  { center: [2.45, 1.75, 3.5], size: [3.1, 3.5, 0.5] },
];

function mainWalls(mesh, rnd, { damaged = false, under = false } = {}) {
  const y0 = 1.24, y1 = PLATE - 0.14;
  // back wall
  if (!under) plasterPanel(mesh, rnd, { along: 'x', x0: -4.0, x1: 4.0, z0: -3.5, z1: -3.5, y0, y1, out: -0.085 });
  else plasterPanel(mesh, rnd, { along: 'x', x0: -4.0, x1: -0.4, z0: -3.5, z1: -3.5, y0, y1, out: -0.085 });
  // left wall
  plasterPanel(mesh, rnd, { along: 'z', x0: -4.0, x1: -4.0, z0: -3.5, z1: 3.5, y0, y1, out: -0.085 });
  // right wall with a window opening at z 0.85..1.85, y 1.78..2.88
  if (!under) {
    const wx0 = 0.85, wx1 = 1.85, wy0 = 1.78, wy1 = 2.88;
    if (!damaged) {
      plasterPanel(mesh, rnd, { along: 'z', x0: 4.0, x1: 4.0, z0: -3.5, z1: wx0, y0, y1, out: 0.085 });
      plasterPanel(mesh, rnd, { along: 'z', x0: 4.0, x1: 4.0, z0: wx1, z1: 3.5, y0, y1, out: 0.085 });
      plasterPanel(mesh, rnd, { along: 'z', x0: 4.0, x1: 4.0, z0: wx0, z1: wx1, y0, y1: wy0, out: 0.085, stains: false });
      plasterPanel(mesh, rnd, { along: 'z', x0: 4.0, x1: 4.0, z0: wx0, z1: wx1, y0: wy1, y1, out: 0.085, stains: false });
    } else {
      // breached right wall around BREACH.z (0.55): ragged plaster panels around a torn opening z -0.38..0.78,
      // keeping the window opening at z 0.85..1.85, y 1.78..2.88
      const bz0 = -0.38, bz1 = 0.78, wx0 = 0.85, wx1 = 1.85, wy0 = 1.78, wy1 = 2.88;
      plasterPanel(mesh, rnd, { along: 'z', x0: 4.0, x1: 4.0, z0: -3.5, z1: bz0, y0, y1, out: 0.085, charred: 0.22 });
      plasterPanel(mesh, rnd, { along: 'z', x0: 4.0, x1: 4.0, z0: bz0, z1: bz1, y0: 2.58, y1, out: 0.085, charred: 0.34, stains: false });
      plasterPanel(mesh, rnd, { along: 'z', x0: 4.0, x1: 4.0, z0: bz0 + 0.5, z1: bz1, y0: 1.22, y1: 1.55, out: 0.085, charred: 0.38, stains: false });
      plasterPanel(mesh, rnd, { along: 'z', x0: 4.0, x1: 4.0, z0: bz1, z1: wx0, y0, y1, out: 0.085, charred: 0.2, stains: false });
      plasterPanel(mesh, rnd, { along: 'z', x0: 4.0, x1: 4.0, z0: wx0, z1: wx1, y0, y1: wy0, out: 0.085, charred: 0.15, stains: false });
      plasterPanel(mesh, rnd, { along: 'z', x0: 4.0, x1: 4.0, z0: wx0, z1: wx1, y0: wy1, y1, out: 0.085, charred: 0.2, stains: false });
      plasterPanel(mesh, rnd, { along: 'z', x0: 4.0, x1: 4.0, z0: wx1, z1: 3.5, y0, y1, out: 0.085, charred: 0.14 });
      // broken timber studs in the breach
      if (!L.isLod1()) {
        for (const [bz, hh, lean] of [[bz0 + 0.16, 1.1, 4], [bz1 - 0.14, 0.8, -6]]) {
          L.addBox(mesh, { center: [4.0, 1.24 + hh / 2, bz], size: [0.15, hh, 0.16], bevel: 0.014, color: L.mixc(P.timberDark, P.char, 0.35), basis: L.eulerBasis([lean, 0, 0]) });
          L.addSpike(mesh, { at: [4.0, 1.24 + hh, bz], dir: [0, 1, 0], len: 0.2, r: 0.06, sides: 4, color: P.charMid });
        }
      }
    }
    windowUnit(mesh, rnd, { cx: 1.35, cy: 2.33, w: 0.95, h: 1.1, side: 'right', shutters: damaged, broken: damaged, skew: 26, charred: damaged ? 0.25 : 0 });
  } else {
    plasterPanel(mesh, rnd, { along: 'z', x0: 4.0, x1: 4.0, z0: -3.5, z1: 0.2, y0, y1, out: 0.085 });
  }
  // front wall: segments around door (x -0.73..0.73) and two windows (x ±2.35, width 1.05, y 1.78..2.88)
  const dx = 0.74, wy0 = 1.78, wy1 = 2.88, wxw = 0.525, wxc = 2.35;
  if (!under) {
    for (const sx of [-1, 1]) {
      const wa = sx * wxc - wxw, wb = sx * wxc + wxw;
      const lo = sx < 0 ? -4.0 : dx, hi = sx < 0 ? -dx : 4.0;
      // full-height piece between door and window, and between window and corner
      if (sx < 0) {
        plasterPanel(mesh, rnd, { along: 'x', x0: lo, x1: -3.0, z0: 3.5, z1: 3.5, y0, y1, out: 0.085 });
        plasterPanel(mesh, rnd, { along: 'x', x0: -1.7, x1: hi, z0: 3.5, z1: 3.5, y0, y1, out: 0.085, stains: false });
      } else {
        plasterPanel(mesh, rnd, { along: 'x', x0: lo, x1: 1.7, z0: 3.5, z1: 3.5, y0, y1, out: 0.085, stains: false });
        plasterPanel(mesh, rnd, { along: 'x', x0: 3.0, x1: hi, z0: 3.5, z1: 3.5, y0, y1, out: 0.085 });
      }
      plasterPanel(mesh, rnd, { along: 'x', x0: wa, x1: wb, z0: 3.5, z1: 3.5, y0, y1: wy0, out: 0.085, stains: false });
      plasterPanel(mesh, rnd, { along: 'x', x0: wa, x1: wb, z0: 3.5, z1: 3.5, y0: wy1, y1, out: 0.085, stains: false });
      windowUnit(mesh, rnd, { cx: sx * wxc, cy: 2.33, w: 1.0, h: 1.1, side: 'front', shutters: true, charred: damaged && sx > 0 ? 0.25 : 0, broken: damaged && sx > 0, skew: 28 });
    }
    plasterPanel(mesh, rnd, { along: 'x', x0: -dx, x1: dx, z0: 3.5, z1: 3.5, y0: 2.72, y1, out: 0.085, stains: false });
  }
  // back wall high window (thin) when not under construction
  if (!under) windowUnit(mesh, rnd, { cx: -1.3, cy: 2.5, w: 0.62, h: 0.78, side: 'back', shutters: false });
  // doors (kit frame + double door leaf)
  if (!under) {
    K(mesh, 'DoorFrame_Round_WoodDark', { x: 0, y: 0.35, z: 3.5 });
    K(mesh, 'Door_8_Round', { x: -0.525, y: 0.36, z: 3.51 });
    if (!L.isLod1()) {
      // iron strap hinges + ring handles
      for (const s of [-1, 1]) {
        L.addBox(mesh, { center: [s * 0.42, 1.32, 3.6], size: [0.34, 0.06, 0.025], bevel: 0, color: mixIron(rnd) });
        L.addBox(mesh, { center: [s * 0.42, 2.1, 3.6], size: [0.34, 0.06, 0.025], bevel: 0, color: mixIron(rnd) });
        L.addBox(mesh, { center: [s * 0.1, 1.55, 3.62], size: [0.05, 0.12, 0.035], bevel: 0, color: P.ironLight });
      }
    }
  } else {
    K(mesh, 'DoorFrame_Round_WoodDark', { x: 0, y: 0.35, z: 3.5 });
  }
}

function roofAndGables(mesh, rnd, { damaged = false, under = false, patchOnly = false } = {}) {
  if (under) {
    // roof skeleton (ridge along Z): ridge beam, rafter pairs, purlins, battens on the left half, tile patch back-left
    const ridgeY = PLATE + RISE - 0.22;
    L.beam(mesh, rnd, [0, ridgeY, -5.0], [0, ridgeY, 5.0], { w: 0.17, h: 0.23, color: P.timber, bevel: 0.02 });
    for (let i = 0; i < 11; i += 1) {
      const z = -4.5 + i * 0.9;
      for (const sx of [-1, 1]) L.addBeam(mesh, { from: [sx * 0.06, ridgeY - 0.08, z], to: [sx * 4.82, PLATE + 0.26, z], width: 0.085, height: 0.125, bevel: L.isLod1() ? 0 : 0.014, color: L.vary(P.timberLight, rnd, 0.07), up: [0, 0, 1] });
    }
    for (const sx of [-1, 1]) for (const xx of [1.5, 3.1]) {
      const y = ridgeY - 0.12 - (ridgeY - PLATE - 0.28) * (xx / 4.82);
      L.beam(mesh, rnd, [sx * xx, y, -5.0], [sx * xx, y, 5.0], { w: 0.075, h: 0.09, color: P.timber, bevel: 0 });
    }
    if (!L.isLod1()) {
      for (const sx of [-1, 1]) for (const z of [-4.5, -3.9, -3.3, -2.7, -2.1, -1.5]) L.addBeam(mesh, { from: [sx * 0.3, ridgeY - 0.19, z], to: [sx * 4.96, PLATE + 0.2, z], width: 0.055, height: 0.06, bevel: 0, color: L.vary(P.plankPale, rnd, 0.07), up: [0, 0, 1] });
    }
    K(mesh, ROOF, { x: 0, y: PLATE, z: 0 }, { filter: (c) => c[0] < -0.35 && c[2] < 0.2 });
    return;
  }
  if (damaged) K(mesh, ROOF, { x: 0, y: PLATE, z: 0 }, { filter: (c) => !holeTest(c) });
  else K(mesh, ROOF, { x: 0, y: PLATE, z: 0 });
  K(mesh, GABLE, { x: 0, y: PLATE, z: 3.5 });
  K(mesh, GABLE, { x: 0, y: PLATE, z: -3.5, rotY: 180 });
  if (damaged) {
    L.addAtticShade(mesh, { y: PLATE + 0.06, col: L.hx('#241c17'), ribs: 3 });
    // charred rafter ends around the hole
    const ry = (x) => PLATE + RISE - 0.25 - (RISE - 0.3) * (Math.abs(x) / EAVEX);
    for (const [x, z, dx, dz] of [[0.7, -0.9, 0.6, 0.2], [3.2, -1.0, -0.6, 0.25], [2.1, -2.4, 0.1, 0.55], [2.2, 0.6, 0.2, -0.5]]) {
      const yy = ry(x);
      L.addBeam(mesh, { from: [x - dx * 0.9, yy + 0.15 * Math.abs(dz) - 0.1, z - dz * 0.9], to: [x + dx * 0.5, yy + 0.05, z + dz * 0.5], width: 0.085, height: 0.13, bevel: 0, color: L.mixc(P.timberDark, P.char, 0.7) });
      L.addSpike(mesh, { at: [x + dx * 0.5, yy + 0.05, z + dz * 0.5], dir: [dx, -0.3, dz], len: 0.3, r: 0.05, sides: 4, color: P.charMid });
    }
    L.addBeam(mesh, { from: [0, PLATE + RISE - 0.2, HOLE.z - 2.0], to: [0, PLATE + RISE - 0.32, HOLE.z - 0.95], width: 0.2, height: 0.24, bevel: 0.02, color: L.mixc(P.timberDark, P.char, 0.55) });
    L.addBeam(mesh, { from: [0, PLATE + RISE - 0.2, HOLE.z + 1.0], to: [0, PLATE + RISE - 0.32, HOLE.z + 1.9], width: 0.2, height: 0.24, bevel: 0.02, color: L.mixc(P.timberDark, P.char, 0.55) });
  }
  // ridge caps, bargeboards, finials, moss via the shared Wave 1 trim helper
  L.buildRoofTrim(mesh, rnd, { burnZ: damaged ? HOLE.z : null, moss: !damaged, finialSize: 1.0, mossDensity: 1.05 });
}

function buildIntact(mesh, rnd) {
  ctxBase();
  stoneBase(mesh, rnd, {});
  frameTimber(mesh, rnd, {});
  mainWalls(mesh, rnd, {});
  roofAndGables(mesh, rnd, {});
  cupola(mesh, rnd, { y: 9.0 });
  porch(mesh, rnd, {});
  sideDressing(mesh, rnd, { state: 'intact' });
  frontExtras(mesh, rnd, {});
  return { colliders: COLLIDERS };
}

function buildUnderConstruction(mesh, rnd) {
  ctxBase((col, _m, c) => { const ao = 0.86 + 0.14 * L.smooth(0, 0.8, c[1]); return L.scalec(col, ao * (1.04 + 0.06 * hash3(c[0], c[1], c[2]))); });
  stoneBase(mesh, rnd, { under: true, rightHalf: true });
  frameTimber(mesh, rnd, { backPosts: 2, sidePosts: 2 });
  mainWalls(mesh, rnd, { under: true });
  // light timber floor deck inside (joists + partial boards)
  if (!L.isLod1()) {
    for (let i = 0; i < 7; i += 1) L.beam(mesh, rnd, [-3.7, 0.24, -3.2 + i * 0.98], [3.7, 0.24, -3.2 + i * 0.98], { w: 0.12, h: 0.16, color: P.timberLight, bevel: 0 });
    for (let i = 0; i < 5; i += 1) L.addBox(mesh, { center: [-2.5 + i * 0.36, 0.33, -2.3], size: [0.33, 0.045, 3.4], bevel: 0, color: L.vary(i % 2 ? P.plankPale : P.timberLight, rnd, 0.07) });
  }
  // back gable installed; front gable not yet (truss)
  K(mesh, GABLE, { x: 0, y: PLATE, z: -3.5, rotY: 180 });
  if (!L.isLod1()) {
    for (const sx of [-1, 1]) L.addBeam(mesh, { from: [sx * 3.85, PLATE + 0.05, 3.5], to: [0, PLATE + RISE - 0.35, 3.5], width: 0.11, height: 0.14, color: P.timberLight, bevel: 0.016, up: [0, 0, 1] });
    L.addBox(mesh, { center: [0, PLATE + 1.9, 3.5], size: [0.12, 3.7, 0.12], bevel: 0.016, color: P.timberLight });
    L.beam(mesh, rnd, [-1.6, PLATE + 1.55, 3.5], [1.6, PLATE + 1.55, 3.5], { w: 0.1, h: 0.12, color: P.timberLight, bevel: 0.014, up: [0, 0, 1] });
  }
  roofAndGables(mesh, rnd, { under: true });
  // porch posts/pads only (beam leaning against the wall, second post on the deck)
  porch(mesh, rnd, { under: true });
  L.addBox(mesh, { center: [0.1, 0.26, 4.25], size: [3.6, 0.18, 0.2], bevel: 0.02, color: L.vary(P.timberDark, rnd, 0.05), basis: L.eulerBasis([8, 4, 0]) });
  sideDressing(mesh, rnd, { state: 'under_construction' });
  // scaffold front-right + ladder + trestle with planks
  L.scaffold(mesh, rnd, { x0: 1.35, x1: 3.75, z: 4.65, top: 4.5, lifts: [1.5, 3.0, 4.35], planksAt: 1 });
  L.ladder(mesh, rnd, { from: [1.2, 0.02, 5.15], to: [1.6, 3.1, 4.72], width: 0.46, rungs: 8 });
  if (!L.isLod1()) {
    L.addBox(mesh, { center: [-0.2, 0.74, 5.05], size: [1.5, 0.07, 0.3], bevel: 0.016, color: L.vary(P.plankPale, rnd, 0.06), basis: L.eulerBasis([0, 8, 0]) });
    for (const lx of [-0.75, 0.35]) L.addBeam(mesh, { from: [lx, 0.02, 5.02], to: [lx + 0.12, 0.72, 5.05], width: 0.06, height: 0.08, bevel: 0, color: P.timber, up: [0, 0, 1] });
  }
  return {
    colliders: [
      COLLIDERS[0], COLLIDERS[1],
      { center: [4.0, 0.85, -1.95], size: [0.5, 1.7, 3.5] },
      { center: [-2.45, 1.75, 3.5], size: [3.1, 3.5, 0.5] },
      { center: [2.45, 1.75, 3.5], size: [3.1, 3.5, 0.5] },
      { center: [2.55, 2.2, 4.65], size: [2.8, 4.4, 0.8] },
      { center: [-5.05, 0.45, 0.25], size: [1.1, 0.9, 2.8] },
    ],
  };
}

function buildDamaged(mesh, rnd) {
  ctxBase(dmgTint);
  const skipRight = (centre, course) => (Math.abs(centre - BREACH.z) < 0.7 && course >= 1);
  stoneBase(mesh, rnd, { damaged: true, skipRight });
  frameTimber(mesh, rnd, { damaged: true, charred: 0.12 });
  mainWalls(mesh, rnd, { damaged: true });
  roofAndGables(mesh, rnd, { damaged: true });
  cupola(mesh, rnd, { y: 9.0, tilt: -7, missing: 1 });
  // broken roof overhang plank dangling near the hole
  L.addBox(mesh, { center: [3.1, 4.05, 3.85], size: [0.28, 0.05, 1.2], bevel: 0, color: L.mixc(P.timberDark, P.char, 0.35), basis: L.eulerBasis([-38, 12, 6]) });
  porch(mesh, rnd, { damaged: true });
  sideDressing(mesh, rnd, { state: 'damaged' });
  frontExtras(mesh, rnd, { damaged: true });
  // ── breach debris at the right wall (rubble, plaster chunks, fallen tiles from the hole, broken pipe)
  L.addRubblePile(mesh, rnd, { cx: 4.65, cz: 0.55, rx: 0.7, rz: 0.85, count: L.isLod1() ? 3 : 7, yMax: 0.44, big: 0.3, small: 0.11, darken: 0.5, tiles: L.isLod1() ? 1 : 3, grade: gradeC });
  L.addRubblePile(mesh, rnd, { cx: 3.35, cz: -0.55, rx: 0.8, rz: 0.65, count: L.isLod1() ? 2 : 4, yMax: 0.3, big: 0.24, small: 0.1, darken: 0.5, tiles: L.isLod1() ? 1 : 4, grade: gradeC });
  if (!L.isLod1()) {
    // plaster shards + charred plank by the breach
    for (const [px, py, pz, ry, rz, col] of [[4.35, 0.18, 0.9, 30, 62, P.plasterDirty], [4.7, 0.2, 0.15, -24, 48, P.plasterDirty], [4.15, 0.16, 1.2, 12, 74, P.plasterDirty]]) {
      L.addBox(mesh, { center: [px, py, pz], size: [0.42, 0.06, 0.34], bevel: 0.02, color: L.mixc(L.vary(col, rnd, 0.06), P.char, 0.22), basis: L.eulerBasis([rz, ry, 10]) });
    }
    L.addBox(mesh, { center: [4.0, 0.42, 0.28], size: [0.16, 1.1, 0.05], bevel: 0, color: L.mixc(P.timber, P.char, 0.4), basis: L.eulerBasis([18, 22, 28]) });
    // fallen shutter leaf from the broken right window
    L.addBox(mesh, { center: [4.55, 0.1, 1.75], size: [0.44, 0.05, 1.12], bevel: 0, color: L.mixc(P.timber, P.char, 0.3), basis: L.eulerBasis([4, 22, 0]) });
  }
  return {
    colliders: [
      COLLIDERS[0], COLLIDERS[1],
      { center: [4.0, 1.05, -1.95], size: [0.5, 2.1, 3.5] },
      { center: [4.0, 0.5, 0.55], size: [0.5, 1.0, 1.6] },
      COLLIDERS[3], COLLIDERS[4],
      { center: [4.55, 0.85, 0.5], size: [1.4, 1.7, 1.8] },
    ],
  };
}

function buildDestroyed(mesh, rnd) {
  ctxBase((col, mat, c) => L.mixc(L.scalec(col, 0.8), P.char, 0.28));
  const EP = EPIC;
  const dGrade = (c, p) => L.mixc(L.sootGrade(L.scalec(c, 0.42), p, EP, { base: 0.36, strength: 0.97, rad: 3.8 }), P.char, 0.34);
  const backT = (x) => 1.24 + 0.55 * (1 - L.smooth(-2.4, 1.6, x)) + 0.14 * hash3(x * 3.1, 0.7, 1.2);
  const leftT = (z) => 0.55 + 0.85 * (1 - L.smooth(-2.6, 1.8, z)) + 0.14 * hash3(z * 2.9, 3.3, 0.9);
  const rightT = (z) => 0.32 + 0.5 * (1 - L.smooth(-3.2, 0.2, z)) + 0.12 * hash3(z * 3.7, 1.1, 2.4);
  // ragged stone stubs (back-left tallest), charred liner
  L.stoneRun(mesh, rnd, { x0: -4.18, x1: 4.18, z0: -3.5, z1: -3.5, y0: 0, y1: 2.05, thick: 0.36, courseH: 0.46, len: [0.8, 1.3], darken: 0.5, charred: 0.93, grade: dGrade, topFn: backT });
  L.stoneRun(mesh, rnd, { x0: -4.0, x1: -4.0, z0: -3.68, z1: 3.68, y0: 0, y1: 2.05, thick: 0.36, courseH: 0.46, len: [0.8, 1.3], darken: 0.5, charred: 0.92, grade: dGrade, topFn: leftT });
  L.stoneRun(mesh, rnd, { x0: 4.0, x1: 4.0, z0: -3.68, z1: 3.3, y0: 0, y1: 1.2, thick: 0.36, courseH: 0.46, len: [0.75, 1.2], darken: 0.52, charred: 0.94, grade: dGrade, topFn: rightT });
  L.stoneRun(mesh, rnd, { x0: 0.9, x1: 4.1, z0: 3.5, z1: 3.5, y0: 0, y1: 0.95, thick: 0.36, courseH: 0.46, len: [0.75, 1.2], darken: 0.52, charred: 0.94, grade: dGrade, topFn: (x) => 0.3 + 0.4 * (1 - L.smooth(0.9, 3.4, x)) + 0.1 * hash3(x * 3.3, 1.2, 0.5) });
  L.stoneRun(mesh, rnd, { x0: -4.1, x1: -1.1, z0: 3.5, z1: 3.5, y0: 0, y1: 0.95, thick: 0.36, courseH: 0.46, len: [0.75, 1.2], darken: 0.5, charred: 0.92, grade: dGrade, topFn: (x) => 0.32 + 0.42 * (1 - L.smooth(-3.8, -1.6, x)) + 0.1 * hash3(x * 3.3, 2.2, 0.9) });
  // stone chunks on the ragged wall tops
  if (!L.isLod1()) {
    for (let i = 0; i < 7; i += 1) {
      const x = -3.7 + i * 1.12 + (rnd() - 0.5) * 0.3;
      L.addStone(mesh, rnd, { center: [x, backT(x) + 0.06 + rnd() * 0.07, -3.5 + (rnd() - 0.5) * 0.16], size: [0.34 + rnd() * 0.24, 0.2 + rnd() * 0.1, 0.34 + rnd() * 0.16], color: dGrade(L.stoneCol(rnd, { darken: 0.52, charred: 0.93 }), [x, backT(x), -3.5]), rotY: rnd() * 60, tiltX: (rnd() - 0.5) * 24, tiltZ: (rnd() - 0.5) * 20, bevel: 0.022 });
    }
    for (let i = 0; i < 5; i += 1) {
      const z = -2.9 + i * 1.15 + (rnd() - 0.5) * 0.3;
      L.addStone(mesh, rnd, { center: [-4.0 + (rnd() - 0.5) * 0.16, leftT(z) + 0.06 + rnd() * 0.07, z], size: [0.36 + rnd() * 0.14, 0.2 + rnd() * 0.1, 0.34 + rnd() * 0.24], color: dGrade(L.stoneCol(rnd, { darken: 0.52, charred: 0.92 }), [-4, leftT(z), z]), rotY: rnd() * 60, tiltX: (rnd() - 0.5) * 22, tiltZ: (rnd() - 0.5) * 22, bevel: 0.022 });
    }
  }
  // threshold steps: front stone steps survive as broken slabs
  L.addStone(mesh, rnd, { center: [0, 0.15, 3.62], size: [1.9, 0.30, 0.62], color: L.mixc(L.stoneCol(rnd, { darken: 0.45, charred: 0.45 }), P.stoneDark, 0.25), bevel: 0.03 });
  L.addBox(mesh, { center: [-0.45, 0.11, 4.02], size: [1.35, 0.22, 0.42], bevel: 0.03, color: L.mixc(P.step, P.char, 0.45), basis: L.eulerBasis([0, 6, 0]) });
  // ── ragged plaster wall remnants on the surviving back-left corner + charred timber posts
  const yB0 = 1.26, yB1 = 2.5;
  plasterPanel(mesh, rnd, { along: 'x', x0: -4.0, x1: -1.4, z0: -3.5, z1: -3.5, y0: yB0, y1: 2.35, out: -0.085, stains: false, charred: 0.78, grade: dGrade });
  plasterPanel(mesh, rnd, { along: 'x', x0: -1.4, x1: 0.4, z0: -3.5, z1: -3.5, y0: yB0, y1: 1.72, out: -0.085, stains: false, charred: 0.82, grade: dGrade });
  plasterPanel(mesh, rnd, { along: 'z', x0: -4.0, x1: -4.0, z0: -3.5, z1: -0.9, y0: yB0, y1: 2.15, out: -0.085, stains: false, charred: 0.78, grade: dGrade });
  plasterPanel(mesh, rnd, { along: 'z', x0: -4.0, x1: -4.0, z0: -0.9, z1: 0.9, y0: yB0, y1: 1.65, out: -0.085, stains: false, charred: 0.84, grade: dGrade });
  plasterPanel(mesh, rnd, { along: 'x', x0: 0.4, x1: 2.1, z0: -3.5, z1: -3.5, y0: yB0, y1: 1.48, out: -0.085, stains: false, charred: 0.86, grade: dGrade });
  void yB1;
  // charred corner posts + snapped front posts
  L.timberPost(mesh, rnd, -4.0, -3.5, { y0: 0.25, y1: 2.62, w: 0.25, color: L.scalec(L.mixc(P.timberDark, P.char, 0.58), 0.42), leanX: 2, leanZ: -2 });
  L.addSpike(mesh, { at: [-4.0, 2.62, -3.5], dir: [0.1, 1, 0.05], len: 0.4, r: 0.09, sides: 5, color: P.charMid });
  L.timberPost(mesh, rnd, -4.0, 3.5, { y0: 0.25, y1: 1.35, w: 0.24, color: L.scalec(L.mixc(P.timberDark, P.char, 0.6), 0.42), leanX: 4, leanZ: 3 });
  L.timberPost(mesh, rnd, 4.0, -3.5, { y0: 0.25, y1: 1.1, w: 0.24, color: L.scalec(L.mixc(P.timberDark, P.char, 0.6), 0.42), leanX: -3, leanZ: 5 });
  L.timberPost(mesh, rnd, 4.0, 3.5, { y0: 0.2, y1: 0.6, w: 0.23, color: L.scalec(L.mixc(P.timberDark, P.char, 0.62), 0.4), leanZ: -6 });
  // porch posts snapped
  for (const sx of [-1, 1]) {
    const x = sx * 1.25;
    L.addStone(mesh, rnd, { center: [x, 0.16, 4.62], size: [0.42, 0.3, 0.42], color: L.mixc(L.stoneCol(rnd, { darken: 0.35, charred: 0.3 }), P.stoneDark, 0.2), bevel: 0.03 });
    L.timberPost(mesh, rnd, x, 4.62, { y0: 0.3, y1: 0.95 + (sx > 0 ? 0.25 : 0), w: 0.2, color: L.scalec(L.mixc(P.timberDark, P.char, 0.58), 0.42), leanX: 4 * sx, leanZ: -5 });
    L.addSpike(mesh, { at: [x, 0.95 + (sx > 0 ? 0.25 : 0), 4.62], dir: [0.15 * sx, 1, -0.1], len: 0.26, r: 0.07, sides: 4, color: P.charMid });
  }
  // fallen charred porch eave beam + door leaves flat on the porch
  L.addBeam(mesh, { from: [-2.2, 0.42, 3.2], to: [1.8, 0.3, 4.35], width: 0.19, height: 0.2, bevel: 0.02, color: L.scalec(L.mixc(P.timberDark, P.char, 0.55), 0.42) });
  for (const [px, pz, ry, rz, w] of [[-0.36, 4.15, 24, 3, 0.72], [0.42, 4.28, 31, -4, 0.72], [0.05, 3.82, 14, 5, 0.62]]) {
    L.addBox(mesh, { center: [px, 0.09, pz], size: [w, 0.05, 1.5], bevel: 0, color: L.mixc(L.vary(P.timber, rnd, 0.08), P.char, 0.55), basis: L.eulerBasis([0, ry, rz]) });
  }
  // charred wall/floor clutter: old bench leg + tub staves
  for (const [px, pz, ry, rz] of [[-3.2, 0.2, 34, 8], [-2.6, 0.9, -48, -6], [-1.9, 0.1, 72, 5]]) {
    L.addBox(mesh, { center: [px, 0.1, pz], size: [0.12, 0.05, 1.0], bevel: 0, color: L.mixc(L.vary(P.timber, rnd, 0.08), P.char, 0.6), basis: L.eulerBasis([0, ry, rz]) });
  }

  // ── toppled water tank on its side in the right-front rubble + broken stand + burst pipes + wet/ash patch
  addTank(mesh, rnd, { x: 4.35, y: 0.54, z: 1.55, r: 0.56, h: 1.42, rotX: -82, rotZ: 12, charred: 0.55, damagedDetail: true });
  tankStand(mesh, rnd, { damaged: true });
  if (!L.isLod1()) {
    pipe(mesh, rnd, [[4.18, 2.05, TANK.z + 0.1], [4.1, 2.05, TANK.z + 0.1], [4.02, 1.7, TANK.z + 0.1]], { r: 0.06, charred: 0.3 });
    pipe(mesh, rnd, [[3.9, 0.09, 1.0], [4.45, 0.12, 1.55], [4.9, 0.1, 1.2], [5.25, 0.1, 1.75]], { r: 0.055, charred: 0.35 });
    pipe(mesh, rnd, [[5.2, 0.11, 2.2], [5.6, 0.1, 2.5]], { r: 0.05, charred: 0.4 });
    // fallen cupola pieces + ridge caps
    L.addBox(mesh, { center: [2.55, 0.35, 2.15], size: [0.85, 0.12, 0.85], bevel: 0.02, color: L.mixc(P.timberDark, P.char, 0.5), basis: L.eulerBasis([18, 24, 12]) });
    for (const [px, pz, ry, rz] of [[2.1, 2.55, 20, 34], [3.0, 1.85, -30, -26]]) L.addBox(mesh, { center: [px, 0.22, pz], size: [0.62, 0.055, 0.52], bevel: 0, color: L.mixc(P.roofTile, P.char, 0.5), basis: L.eulerBasis([rz, ry, 10]) });
  }

  // ── collapsed roof planes (tile side up, 20-45 deg; high edges on stubs/rubble)
  const C = (col, p) => gradeC(col, p);
  const p1 = L.addCollapsedRoof(mesh, rnd, { high: [-2.75, 2.06, -2.55], dx: 0.82, dz: 0.57, len: 3.65, wid: 2.45, lowY: 0.24, grade: C, rows: L.isLod1() ? 2 : 4, cols: L.isLod1() ? 1 : 3, rafters: L.isLod1() ? 1 : 3 });
  const p2 = L.addCollapsedRoof(mesh, rnd, { high: [0.45, 1.16, 0.35], dx: 0.74, dz: 0.67, len: 2.25, wid: 1.5, lowY: 0.17, grade: C, rows: L.isLod1() ? 1 : 3, cols: L.isLod1() ? 1 : 2, rafters: L.isLod1() ? 1 : 2 });
  const p3 = L.addCollapsedRoof(mesh, rnd, { high: [2.95, 1.02, 0.75], dx: 0.34, dz: 0.94, len: 1.62, wid: 1.15, lowY: 0.16, grade: C, rows: L.isLod1() ? 1 : 2, cols: L.isLod1() ? 1 : 2, rafters: L.isLod1() ? 0 : 2 });
  L.addRubblePile(mesh, rnd, { cx: 0.55, cz: 0.45, rx: 1.3, rz: 0.95, count: L.isLod1() ? 4 : 6, yMax: 0.82, big: 0.36, small: 0.13, darken: 0.62, tiles: 2, grade: gradeC });
  L.addRubblePile(mesh, rnd, { cx: 3.05, cz: 0.85, rx: 0.95, rz: 0.85, count: L.isLod1() ? 4 : 6, yMax: 0.86, big: 0.36, small: 0.13, darken: 0.62, tiles: 2, grade: gradeC });
  L.addRubblePile(mesh, rnd, { cx: p1.low[0] - 0.35, cz: p1.low[2] + 0.55, rx: 1.05, rz: 0.85, count: L.isLod1() ? 3 : 5, yMax: 0.4, big: 0.32, small: 0.12, darken: 0.6, tiles: 3, grade: gradeC });

  // ── graded sooty rubble field + ash patches
  L.addRubblePile(mesh, rnd, { cx: 1.45, cz: 1.25, rx: 2.65, rz: 1.95, count: L.isLod1() ? 12 : 26, yMax: 1.12, big: 0.46, small: 0.16, darken: 0.62, tiles: L.isLod1() ? 5 : 12, grade: gradeC, ash: true });
  L.addRubblePile(mesh, rnd, { cx: 4.35, cz: 0.55, rx: 1.1, rz: 1.15, count: L.isLod1() ? 6 : 11, yMax: 0.56, big: 0.34, small: 0.12, darken: 0.58, tiles: L.isLod1() ? 3 : 6, grade: gradeC });
  L.addRubblePile(mesh, rnd, { cx: 0.65, cz: 4.1, rx: 1.7, rz: 0.75, count: L.isLod1() ? 5 : 9, yMax: 0.42, big: 0.3, small: 0.11, darken: 0.55, tiles: L.isLod1() ? 2 : 5, grade: gradeC });
  L.addRubblePile(mesh, rnd, { cx: -3.25, cz: -2.35, rx: 1.0, rz: 0.85, count: L.isLod1() ? 4 : 8, yMax: 0.5, big: 0.32, small: 0.12, darken: 0.6, tiles: L.isLod1() ? 2 : 4, grade: gradeC });
  L.addRubblePile(mesh, rnd, { cx: -4.7, cz: 1.55, rx: 0.68, rz: 1.25, count: L.isLod1() ? 4 : 7, yMax: 0.44, big: 0.3, small: 0.11, darken: 0.58, tiles: L.isLod1() ? 2 : 3, grade: gradeC });
  L.addRubblePile(mesh, rnd, { cx: 1.0, cz: -2.2, rx: 1.3, rz: 0.8, count: L.isLod1() ? 4 : 8, yMax: 0.4, big: 0.3, small: 0.11, darken: 0.62, tiles: L.isLod1() ? 2 : 4, grade: gradeC });
  // broken charred bench seat + tub staves
  L.addBox(mesh, { center: [-4.55, 0.36, 1.2], size: [0.44, 0.07, 1.3], bevel: 0, color: L.mixc(P.timber, P.char, 0.6), basis: L.eulerBasis([10, 18, 20]) });
  for (let i = 0; i < 4; i += 1) L.addBeam(mesh, { from: [-4.0 + rnd() * 2.5, 0.05, 1.2 + rnd() * 2.2], to: [-3.6 + rnd() * 2.6, 0.13 + rnd() * 0.08, 1.5 + rnd() * 2.2], width: 0.09, height: 0.04, bevel: 0.01, color: L.mixc(P.timber, P.char, 0.62) });
  // dark scorched-earth floor box inside the footprint + ash patches + broken flagstones
  L.addBox(mesh, { center: [0, 0.03, 0], size: [7.8, 0.06, 6.8], bevel: 0, color: [0.032, 0.018, 0.0085] });
  if (!L.isLod1()) {
    const ashc = (k) => L.mixc([0.105, 0.088, 0.07], [0.045, 0.038, 0.03], 0.25 + 0.45 * k);
    const patches = [[2.1, 0.066, 0.9, 1.25, 1.05, 0.8], [0.2, 0.066, 0.4, 1.15, 0.9, 0.55], [-2.2, 0.066, 0.6, 1.0, 0.8, 0.3], [-3.0, 0.066, -2.0, 0.85, 0.7, 0.4], [1.2, 0.066, 2.2, 0.95, 0.65, 0.7]];
    for (const [px, py, pz, rx, rz, k] of patches) {
      const n = 9, ring = [];
      for (let i = 0; i < n; i += 1) { const a = (i / n) * Math.PI * 2; const rr = 0.72 + 0.4 * hash3(i * 2.3 + px, pz, 1.7); ring.push([px + Math.cos(a) * rx * rr, py, pz + Math.sin(a) * rz * rr]); }
      const c0 = ashc(k);
      for (let i = 0; i < n; i += 1) { const p = ring[i], q = ring[(i + 1) % n]; mesh.tri([px, py, pz], q, p, [c0, L.scalec(c0, 0.86), L.scalec(c0, 1.1)]); }
    }
    for (let i = 0; i < 4; i += 1) L.addStone(mesh, rnd, { center: [-1.1 + i * 0.85, 0.075, 1.55 + (i % 2) * 0.9], size: [0.8, 0.06, 0.9], color: L.scalec(L.mixc(L.stoneCol(rnd, { darken: 0.55, charred: 0.35 }), L.hx('#5a4636'), 0.4), 0.42), rotY: (rnd() - 0.5) * 8, bevel: 0.02 });
  }
  // back rubble pile extending the ruin behind the collapsed wall + extra tiles/planks
  L.addRubblePile(mesh, rnd, { cx: 0.3, cz: -4.0, rx: 1.7, rz: 0.75, count: L.isLod1() ? 4 : 8, yMax: 0.42, big: 0.3, small: 0.12, darken: 0.58, tiles: L.isLod1() ? 2 : 5, grade: gradeC });
  if (!L.isLod1()) {
    for (const [px, pz, ry, rz, len] of [[-1.5, 0.5, 26, 5, 1.5], [-0.6, -0.3, -40, -6, 1.3], [2.2, -0.5, 56, 7, 1.45], [0.4, -2.0, 14, -4, 1.6], [-2.9, -1.1, -20, 8, 1.3], [3.9, -0.2, 70, -8, 1.25]]) {
      L.addBox(mesh, { center: [px, 0.12 + rnd() * 0.07, pz], size: [len, 0.05, 0.22], bevel: 0, color: L.mixc(L.vary(P.timber, rnd, 0.08), P.char, 0.66), basis: L.eulerBasis([(rnd() - 0.5) * 6, ry, rz]) });
    }
    // fallen charred partition boards leaning on the back-left rubble
    L.addBox(mesh, { center: [-3.5, 0.42, -1.7], size: [0.24, 1.25, 0.045], bevel: 0, color: L.mixc(L.vary(P.timber, rnd, 0.08), P.char, 0.68), basis: L.eulerBasis([52, 18, 10]) });
    L.addBox(mesh, { center: [-3.05, 0.4, -1.5], size: [0.24, 1.15, 0.045], bevel: 0, color: L.mixc(L.vary(P.timber, rnd, 0.08), P.char, 0.66), basis: L.eulerBasis([38, -24, 8]) });
  }
  void p2; void p3;
  return {
    colliders: [
      { center: [1.45, 0.62, 1.1], size: [4.8, 1.25, 3.2] },
      { center: [-3.55, 0.85, -2.4], size: [2.3, 1.7, 1.8] },
      { center: [4.3, 0.5, 0.7], size: [2.2, 1.0, 2.6] },
      { center: [-4.5, 0.35, 1.4], size: [1.2, 0.7, 2.3] },
      { center: [0.6, 0.35, 4.05], size: [3.4, 0.7, 1.3] },
    ],
  };
}

const SEC = (mesh, label) => { if (process.argv.includes('--stats')) console.log('    ', label.padEnd(14), mesh.tris.length); };

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('build_bathhouse.mjs')) {
  const argv = process.argv.slice(2);
  try {
    // optional quick section stats via a wrapper around buildIntact
    const builders = { intact: (mesh, rnd, env) => { const r = buildIntact(mesh, rnd, env); SEC(mesh, 'intact-total'); return r; }, damaged: buildDamaged, under_construction: buildUnderConstruction, destroyed: buildDestroyed };
    L.emitAsset(spec, builders, { noLod: argv.includes('--no-lod'), quiet: argv.includes('--quiet') });
  } catch (err) {
    console.error(`FAIL bathhouse: ${err.stack}`);
    process.exit(1);
  }
}
