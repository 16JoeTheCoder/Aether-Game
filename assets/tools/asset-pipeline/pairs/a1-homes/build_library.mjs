#!/usr/bin/env node
// build_library.mjs — Wave 2 Pair A (optional third asset): stone-and-timber library (7 x 6 m, 2 storeys, 4 states + LOD1).
//   node assets/tools/asset-pipeline/pairs/a1-homes/build_library.mjs [--no-lod] [--quiet]
import { rng, hash3, addMesh, ColourMesh } from '../../gate/lib_gate.mjs';
import { WAVE2_BY_ID } from './wave2_registry.mjs';
import * as L from './wave2_lib.mjs';

const spec = WAVE2_BY_ID.library;
const HW = 3.5, HD = 3.0;
const PLATE = 6.59, RISE = 4.89, EAVEX = 4.12, OVERZ = 4.09;
const F2 = 3.58;              // upper storey plaster foot (belt beam sits 3.32..3.56)
const ROOF = 'Roof_RoundTiles_6x6', GABLE = 'Roof_Front_Brick6';
const HOLE = { x: 1.85, y: 8.85, z: -0.75, rx: 1.4, ry: 1.1, rz: 1.45 };
const BREACH = { x: 3.5, y: 4.95, z: 0.92 };
const EPIC = [[HOLE.x, HOLE.y, HOLE.z], [BREACH.x, BREACH.y, BREACH.z]];

const P = L.P;
const K = L.K;
const BCOL = () => [P.bookRed, P.bookBlue, P.bookGreen, P.bookOchre, P.bookCream, P.clothRed];
const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const holeTest = (c) => {
  const dx = (c[0] - HOLE.x) / HOLE.rx, dy = (c[1] - HOLE.y) / HOLE.ry, dz = (c[2] - HOLE.z) / HOLE.rz;
  const n = (hash3(c[0] * 2.1, c[1] * 2.1, c[2] * 2.1) - 0.5) * 0.55;
  return Math.sqrt(dx * dx + dy * dy + dz * dz) + n < 1.0;
};
const gradeC = (c, p) => L.sootGrade(L.scalec(c, 0.72), p, EPIC, { base: 0.22, strength: 0.95, rad: 3.8 });
const gradeMild = (c, p) => L.sootGrade(c, p, EPIC, { base: 0.04, strength: 0.85, rad: 4.0 });

function ctxBase(scorch = null) {
  L.setBlockContext({ halfW: HW, halfD: HD, floorY: 0.35, levels: [{}, {}], roof: { rise: RISE, eaveX: EAVEX, overZ: OVERZ }, chimneys: [] });
  const base = L.makeTint(scorch);
  L.setTint((col, mat, c) => {
    let out = base(col, mat, c);
    if (mat === 'MI_Plaster') out = L.scalec(L.mixc(out, P.plasterDirty, 0.3), 0.84);
    if (mat === 'MI_WoodTrim' || mat === 'MI_WoodTrim_Wear') out = L.scalec(out, 0.9);
    return out;
  });
}
function dmgTint(col, mat, c) {
  let out = L.scorchAt([HOLE.x, HOLE.y, HOLE.z], 2.6, 1)(col, mat, c);
  out = L.scorchAt([BREACH.x, BREACH.y, BREACH.z], 2.3, 0.9)(out, mat, c);
  const dR = dist3(c, [HOLE.x, HOLE.y, HOLE.z]);
  if (mat === 'MI_RoundTiles' && dR < 3.1) out = L.mixc(out, P.soot, 0.38 * (1 - L.smooth(0.9, 3.1, dR)));
  return out;
}
const plasterCol = (rnd) => L.vary(L.mixc(P.plasterTint, P.plasterDirty, 0.34), rnd, 0.05);

function plasterPanel(mesh, rnd, { along, x0, x1, z0, z1, y0, y1, out = 0, thick = 0.13, stains = true, charred = 0, grade = null }) {
  const alongX = along === 'x';
  const L1 = alongX ? Math.abs(x1 - x0) : Math.abs(z1 - z0);
  const c0 = alongX ? (x0 + x1) / 2 : (z0 + z1) / 2;
  const fixed = alongX ? (z0 + z1) / 2 + out : (x0 + x1) / 2 + out;
  let col = plasterCol(rnd);
  if (charred > 0) col = L.mixc(col, P.char, L.clamp01(charred) * 0.85);
  if (grade) col = grade(col, alongX ? [c0, (y0 + y1) / 2, fixed] : [fixed, (y0 + y1) / 2, c0]);
  const size = alongX ? [L1, y1 - y0, thick] : [thick, y1 - y0, L1];
  const center = alongX ? [c0, (y0 + y1) / 2, fixed] : [fixed, (y0 + y1) / 2, c0];
  L.addBox(mesh, { center, size, bevel: 0, color: col });
  if (stains && !L.isLod1() && L1 > 0.9 && y1 - y0 > 0.8) {
    const sc = L.mixc(col, P.plasterDirty, 0.7);
    const sgn = out >= 0 ? 1 : -1;
    const bp = alongX ? [c0, y0 + 0.15, fixed + sgn * (thick / 2 + 0.008)] : [fixed + sgn * (thick / 2 + 0.008), y0 + 0.15, c0];
    L.addBox(mesh, { center: bp, size: alongX ? [L1 - 0.06, 0.28, 0.02] : [0.02, 0.28, L1 - 0.06], bevel: 0, color: L.mixc(col, L.mixc(P.plasterDirty, P.charMid, 0.25), 0.55) });
    for (let i = 0; i < 2; i += 1) {
      const t = 0.26 + i * 0.45 + (rnd() - 0.5) * 0.1;
      const a = (alongX ? x0 : z0) + L1 * t;
      const yy = y0 + 0.35 + rnd() * Math.max(0.05, y1 - y0 - 0.6);
      const sw = 0.28 + rnd() * 0.26, sh = 0.14 + rnd() * 0.16;
      const p = alongX ? [a, yy, fixed + sgn * (thick / 2 + 0.007)] : [fixed + sgn * (thick / 2 + 0.007), yy, a];
      L.addBox(mesh, { center: p, size: alongX ? [sw, sh, 0.018] : [0.018, sh, sw], bevel: 0, color: L.vary(sc, rnd, 0.08) });
    }
  }
}

function wallPanels(mesh, rnd, { axis, fixed, a0, a1, y0, y1, holes = [], out, charred = 0, grade = null }) {
  const xs = [...new Set([a0, a1, ...holes.flatMap((h) => [h.c - h.hw, h.c + h.hw])])].filter((v) => v >= a0 - 1e-6 && v <= a1 + 1e-6).sort((p, q) => p - q);
  const ys = [...new Set([y0, y1, ...holes.flatMap((h) => [h.y0, h.y1])])].filter((v) => v >= y0 - 1e-6 && v <= y1 + 1e-6).sort((p, q) => p - q);
  for (let i = 0; i + 1 < xs.length; i += 1) for (let j = 0; j + 1 < ys.length; j += 1) {
    const xa = xs[i], xb = xs[i + 1], ya = ys[j], yb = ys[j + 1];
    if (xb - xa < 0.03 || yb - ya < 0.03) continue;
    const mx = (xa + xb) / 2, my = (ya + yb) / 2;
    if (holes.some((h) => mx > h.c - h.hw && mx < h.c + h.hw && my > h.y0 && my < h.y1)) continue;
    const st = (xb - xa) > 0.9 && (yb - ya) > 0.9;
    if (axis === 'x') plasterPanel(mesh, rnd, { along: 'x', x0: xa, x1: xb, z0: fixed, z1: fixed, y0: ya, y1: yb, out, stains: st, charred, grade });
    else plasterPanel(mesh, rnd, { along: 'z', x0: fixed, x1: fixed, z0: xa, z1: xb, y0: ya, y1: yb, out, stains: st, charred, grade });
  }
}

function mixIron(rnd) { return L.vary(L.mixc(P.iron, P.ironLight, 0.45), rnd, 0.1); }

/** Tall arched window with fanlight glass, timber frame, mullions, stone sill + keystone. */
function archWindow(mesh, rnd, { side, cx, cy, w = 0.8, h = 1.12, arch = 0.4, charred = 0, skipGlass = false }) {
  const dir = side === 'front' ? [0, 0, 1] : side === 'back' ? [0, 0, -1] : side === 'right' ? [1, 0, 0] : [-1, 0, 0];
  const alongX = side === 'front' || side === 'back';
  const wall = side === 'front' ? 3.0 : side === 'back' ? -3.0 : side === 'right' ? 3.5 : -3.5;
  const at = (a, y, o) => (alongX ? [a, y, wall + dir[2] * o] : [wall + dir[0] * o, y, a]);
  const rotY = side === 'front' ? 0 : side === 'back' ? 180 : side === 'right' ? 90 : -90;
  const wood = charred > 0 ? L.mixc(P.timberDark, P.char, L.clamp01(charred) * 0.8) : P.timberDark;
  // dark reveal backing
  L.addBox(mesh, { center: at(cx, cy + arch * 0.4, 0.078), size: alongX ? [w + 0.24, h + arch + 0.24, 0.03] : [0.03, h + arch + 0.24, w + 0.24], bevel: 0, color: L.mixc(P.char, P.charMid, 0.35) });
  if (!skipGlass) {
    // rectangular glass + fanlight glass (two-sided)
    const g1 = L.mixc(P.glass, L.hx('#4a6a88'), 0.35), g2 = L.mixc(P.glass, L.hx('#2d4258'), 0.4);
    const gp = at(cx, cy, 0.175);
    L.addGlassPane(mesh, { x: gp[0], y: gp[1], z: gp[2], w: w - 0.06, h: h - 0.06, rotY, cols: 2, rows: 2 });
    const r = w / 2 - 0.03, o = 0.175, n = 5;
    const pt = (a, rr, off) => { const px = cx + Math.cos(a) * rr, py = cy + h / 2 + Math.sin(a) * rr; return at(px, py, off + off); };
    void pt;
    const P3 = (a, rr, off) => { const px = cx + Math.cos(a) * rr, py = cy + h / 2 + Math.sin(a) * rr; return at(px, py, off); };
    const ctr = at(cx, cy + h / 2, o);
    for (let i = 0; i < n; i += 1) {
      const a0 = (i / n) * Math.PI, a1 = ((i + 1) / n) * Math.PI;
      const p0 = P3(a0, r, o), p1 = P3(a1, r, o);
      const cc = i % 2 ? g1 : g2;
      mesh.tri(ctr, p0, p1, cc); mesh.tri(ctr, p1, p0, L.scalec(cc, 0.8));
    }
  }
  // frame: jambs, arch ring (3 chords), transom, vertical mullion, sill, keystone
  const mk = (a, y, sx, sy, o = 0.2, bev = 0, col = wood) => L.addBox(mesh, { center: at(a, y, o), size: alongX ? [sx, sy, 0.13] : [0.13, sy, sx], bevel: bev, color: L.vary(col, rnd, 0.06) });
  mk(cx - w / 2 - 0.055, cy - 0.02, 0.11, h + 0.08);
  mk(cx + w / 2 + 0.055, cy - 0.02, 0.11, h + 0.08);
  const rr = w / 2 + 0.06;
  for (let i = 0; i < 3; i += 1) {
    const a0 = (i / 3) * Math.PI, a1 = ((i + 1) / 3) * Math.PI;
    const p0 = at(cx + Math.cos(a0) * rr, cy + h / 2 + Math.sin(a0) * rr, 0.2);
    const p1 = at(cx + Math.cos(a1) * rr, cy + h / 2 + Math.sin(a1) * rr, 0.2);
    L.addBeam(mesh, { from: p0, to: p1, width: 0.12, height: 0.11, bevel: 0, color: L.vary(wood, rnd, 0.06), up: alongX ? [0, 0, 1] : [1, 0, 0] });
  }
  if (!L.isLod1()) {
    const mp = at(cx, cy + 0.05, 0.205);
    L.addBox(mesh, { center: mp, size: alongX ? [0.05, h + 0.06, 0.055] : [0.055, h + 0.06, 0.05], bevel: 0, color: wood });
    for (const dy of [-h * 0.28, h * 0.26]) {
      const hp = at(cx, cy + dy, 0.205);
      L.addBox(mesh, { center: hp, size: alongX ? [w - 0.06, 0.05, 0.055] : [0.055, 0.05, w - 0.06], bevel: 0, color: wood });
    }
    // keystone + sill
    const kp = at(cx, cy + h / 2 + arch + 0.05, 0.23);
    L.addBox(mesh, { center: kp, size: alongX ? [0.17, 0.18, 0.16] : [0.16, 0.18, 0.17], bevel: 0, color: L.vary(P.stone[2], rnd, 0.05) });
  }
  const sp = at(cx, cy - h / 2 - 0.13, 0.26);
  L.addBox(mesh, { center: sp, size: alongX ? [w + 0.42, 0.085, 0.3] : [0.3, 0.085, w + 0.42], bevel: 0, color: L.vary(P.stone[2], rnd, 0.05) });
}

function stoneBase(mesh, rnd, { damaged = false, under = false, rightHalf = false, topFn = null, darken = 0.14, charred = 0, grade = null, skip = null } = {}) {
  const o = { thick: 0.34, courseH: 0.66, len: [1.3, 1.95], darken, charred, topFn, grade };
  L.stoneRun(mesh, rnd, { x0: -3.68, x1: 3.68, z0: -3.0, z1: -3.0, y0: 0, y1: 1.28, ...o });
  L.stoneRun(mesh, rnd, { x0: -3.5, x1: -3.5, z0: -3.0, z1: 3.0, y0: 0, y1: 1.28, ...o });
  if (!under) L.stoneRun(mesh, rnd, { x0: 3.5, x1: 3.5, z0: -3.2, z1: 3.2, y0: 0, y1: 1.28, ...o });
  else if (rightHalf) L.stoneRun(mesh, rnd, { x0: 3.5, x1: 3.5, z0: -3.2, z1: -0.4, y0: 0, y1: 1.28, ...o });
  L.stoneRun(mesh, rnd, { x0: -3.68, x1: -0.78, z0: 3.0, z1: 3.0, y0: 0, y1: 1.28, ...o, skip });
  L.stoneRun(mesh, rnd, { x0: 0.78, x1: 3.68, z0: 3.0, z1: 3.0, y0: 0, y1: 1.28, ...o, skip });
  L.addStone(mesh, rnd, { center: [0, 0.15, 3.14], size: [1.8, 0.3, 0.58], color: L.mixc(L.stoneCol(rnd, { darken }), P.stone[2], 0.25), bevel: 0.03 });
  L.addBox(mesh, { center: [0, 0.11, 3.52], size: [2.05, 0.22, 0.4], bevel: 0.03, color: L.vary(P.step, rnd, 0.05) });
  L.addBox(mesh, { center: [0, 0.055, 3.88], size: [2.3, 0.11, 0.42], bevel: 0.028, color: L.vary(P.stone[1], rnd, 0.05) });
  if (damaged) {
    for (let i = 0; i < 3; i += 1) {
      const p = [3.8 + rnd() * 0.6, 0.2 + rnd() * 0.1, 0.3 + i * 0.35 + rnd() * 0.2];
      L.addStone(mesh, rnd, { center: p, size: [0.36 + rnd() * 0.16, 0.24 + rnd() * 0.1, 0.36 + rnd() * 0.18], color: L.vary(L.mixc(P.stone[3], P.char, 0.25), rnd, 0.08), rotY: rnd() * 80, tiltX: (rnd() - 0.5) * 20, bevel: 0.022 });
    }
  }
}

function frameTimber(mesh, rnd, { damaged = false, under = false, charred = 0 } = {}) {
  const post = (x, z, y0, y1, w, d = w, bevel = 0.026, col = null, leanZ = 0) => L.timberPost(mesh, rnd, x, z, { y0, y1, w, d, color: col || P.timber, bevel, charred, leanZ });
  for (const [x, z] of [[-3.5, -3], [3.5, -3], [-3.5, 3], [3.5, 3]]) post(x, z, 0.3, PLATE + 0.02, 0.24);
  // ground storey studs
  for (const x of [-1.15, 1.15, -3.1, 3.1]) post(x, 3.0, 1.2, 3.36, 0.18, 0.14, 0);
  for (const z of [-1.55, 1.55]) for (const sx of [-1, 1]) post(sx * 3.5, z, 1.2, 3.36, 0.18, 0.14, 0);
  for (const x of [-1.4, 1.4]) post(x, -3.0, 1.2, 3.36, 0.18, 0.14, 0);
  // upper storey studs
  for (const x of [-1.1, 1.1, -3.14, 3.14]) post(x, 3.0, F2, PLATE + 0.01, 0.17, 0.13, 0);
  for (const z of [0, -2.55, 2.55]) for (const sx of [-1, 1]) post(sx * 3.5, z, F2, PLATE + 0.01, 0.17, 0.13, 0);
  for (const x of [0, -2.8, 2.8]) post(x, -3.0, F2, PLATE + 0.01, 0.17, 0.13, 0);
  if (under) return;
  // belt beams (storey band) + top plates
  const beam = (f, t, y, w, h, col = P.timberDark, bev = 0.02) => L.beam(mesh, rnd, f, t, { w, h, color: col, bevel: bev, charred });
  beam([-3.72, 3.44, 3.0], [3.72, 3.44, 3.0], 0.22, 0.24);
  beam([-3.72, 3.44, -3.0], [3.72, 3.44, -3.0], 0.22, 0.24);
  beam([-3.5, 3.44, -3.2], [-3.5, 3.44, 3.2], 0.22, 0.24);
  beam([3.5, 3.44, -3.2], [3.5, 3.44, 3.2], 0.22, 0.24);
  beam([-3.72, PLATE - 0.07, 3.0], [3.72, PLATE - 0.07, 3.0], 0.22, 0.22);
  beam([-3.72, PLATE - 0.07, -3.0], [3.72, PLATE - 0.07, -3.0], 0.22, 0.22);
  beam([-3.5, PLATE - 0.07, -3.2], [-3.5, PLATE - 0.07, 3.2], 0.22, 0.22);
  beam([3.5, PLATE - 0.07, -3.2], [3.5, PLATE - 0.07, 3.2], 0.22, 0.22);
  if (L.isLod1()) return;
  // jetty brackets under the belt beam (front + sides)
  for (const x of [-3.0, -1.1, 1.1, 3.0]) L.addBox(mesh, { center: [x, 3.22, 3.13], size: [0.13, 0.22, 0.3], bevel: 0, color: L.vary(P.timberDark, rnd, 0.05) });
  for (const sx of [-1, 1]) for (const z of [-2.0, 0, 2.0]) L.addBox(mesh, { center: [sx * 3.62, 3.22, z], size: [0.26, 0.22, 0.13], bevel: 0, color: L.vary(P.timberDark, rnd, 0.05) });
  // knee braces under the top plate (upper corners + gable ends)
  const br = (f, t, char = charred) => L.beam(mesh, rnd, f, t, { w: 0.085, h: 0.1, color: P.timberDark, bevel: 0, charred: char, up: [0, 0, 1] });
  for (const sx of [-1, 1]) {
    br([sx * 3.3, PLATE - 0.78, 3.0], [sx * 2.66, PLATE - 0.17, 3.0]);
    br([sx * 2.66, PLATE - 0.78, 3.0], [sx * 3.3, PLATE - 0.17, 3.0]);
    br([sx * 3.5, PLATE - 0.78, -2.72], [sx * 3.5, PLATE - 0.17, -2.08]);
    br([sx * 3.5, PLATE - 0.78, 2.72], [sx * 3.5, PLATE - 0.17, 2.08]);
    br([sx * 3.3, PLATE - 0.78, -3.0], [sx * 2.66, PLATE - 0.17, -3.0]);
  }
}

function gableFrames(mesh, rnd, { damaged = false } = {}) {
  for (const sz of [-1, 1]) {
    const z = sz * 3.12;
    const col = damaged && sz < 0 ? L.mixc(P.timberDark, P.char, 0.3) : P.timberDark;
    L.addBox(mesh, { center: [0, PLATE + 1.72, z], size: [0.14, 3.3, 0.11], bevel: L.isLod1() ? 0 : 0.018, color: L.vary(col, rnd, 0.05) });
    L.beam(mesh, rnd, [-1.5, PLATE + 1.48, z], [1.5, PLATE + 1.48, z], { w: 0.15, h: 0.12, color: col, bevel: 0.012, up: [0, 0, 1] });
    L.beam(mesh, rnd, [-2.55, PLATE + 0.35, z], [-0.55, PLATE + 1.85, z], { w: 0.11, h: 0.085, color: col, bevel: 0, up: [0, 0, 1] });
    L.beam(mesh, rnd, [2.55, PLATE + 0.35, z], [0.55, PLATE + 1.85, z], { w: 0.11, h: 0.085, color: col, bevel: 0, up: [0, 0, 1] });
  }
}

function roofAndGables(mesh, rnd, { damaged = false, under = false } = {}) {
  if (under) {
    const ridgeY = PLATE + RISE - 0.22;
    L.beam(mesh, rnd, [0, ridgeY, -4.0], [0, ridgeY, 4.0], { w: 0.17, h: 0.23, color: P.timber, bevel: 0.02 });
    for (let i = 0; i < 10; i += 1) {
      const z = -3.6 + i * 0.8;
      for (const sx of [-1, 1]) L.addBeam(mesh, { from: [sx * 0.06, ridgeY - 0.08, z], to: [sx * 4.0, PLATE + 0.24, z], width: 0.085, height: 0.125, bevel: L.isLod1() ? 0 : 0.014, color: L.vary(P.timberLight, rnd, 0.07), up: [0, 0, 1] });
    }
    for (const sx of [-1, 1]) for (const xx of [1.25, 2.6]) {
      const y = ridgeY - 0.12 - (ridgeY - PLATE - 0.26) * (xx / 4.0);
      L.beam(mesh, rnd, [sx * xx, y, -4.0], [sx * xx, y, 4.0], { w: 0.075, h: 0.09, color: P.timber, bevel: 0 });
    }
    if (!L.isLod1()) for (const sx of [-1, 1]) for (const z of [-3.6, -3.0, -2.4, -1.8, -1.2]) L.addBeam(mesh, { from: [sx * 0.28, ridgeY - 0.19, z], to: [sx * 4.1, PLATE + 0.16, z], width: 0.055, height: 0.06, bevel: 0, color: L.vary(P.plankPale, rnd, 0.07), up: [0, 0, 1] });
    K(mesh, ROOF, { x: 0, y: PLATE, z: 0 }, { filter: (c) => c[0] < -0.3 && c[2] < 0.15 });
    return;
  }
  if (damaged) K(mesh, ROOF, { x: 0, y: PLATE, z: 0 }, { filter: (c) => !holeTest(c) });
  else K(mesh, ROOF, { x: 0, y: PLATE, z: 0 });
  K(mesh, GABLE, { x: 0, y: PLATE, z: 3.0 });
  K(mesh, GABLE, { x: 0, y: PLATE, z: -3.0, rotY: 180 });
  if (damaged) {
    L.addAtticShade(mesh, { y: PLATE + 0.06, col: L.hx('#241c17'), ribs: 3 });
    const ry = (x) => PLATE + RISE - 0.25 - (RISE - 0.3) * (Math.abs(x) / EAVEX);
    for (const [x, z, dx, dz] of [[0.6, -0.75, 0.6, 0.2], [2.9, -0.8, -0.6, 0.22], [1.85, -2.1, 0.1, 0.5], [1.9, 0.5, 0.2, -0.45]]) {
      const yy = ry(x);
      L.addBeam(mesh, { from: [x - dx * 0.9, yy + 0.15 * Math.abs(dz) - 0.1, z - dz * 0.9], to: [x + dx * 0.5, yy + 0.05, z + dz * 0.5], width: 0.085, height: 0.13, bevel: 0, color: L.mixc(P.timberDark, P.char, 0.7) });
      L.addSpike(mesh, { at: [x + dx * 0.5, yy + 0.05, z + dz * 0.5], dir: [dx, -0.3, dz], len: 0.3, r: 0.05, sides: 4, color: P.charMid });
    }
    L.addBeam(mesh, { from: [0, PLATE + RISE - 0.2, HOLE.z - 1.7], to: [0, PLATE + RISE - 0.32, HOLE.z - 0.75], width: 0.2, height: 0.24, bevel: 0.02, color: L.mixc(P.timberDark, P.char, 0.55) });
    L.addBeam(mesh, { from: [0, PLATE + RISE - 0.2, HOLE.z + 0.8], to: [0, PLATE + RISE - 0.32, HOLE.z + 1.6], width: 0.2, height: 0.24, bevel: 0.02, color: L.mixc(P.timberDark, P.char, 0.55) });
  }
  L.buildRoofTrim(mesh, rnd, { burnZ: damaged ? HOLE.z : null, moss: !damaged, finialSize: 1.05, mossDensity: 1.0 });
}

// ── books & crates ───────────────────────────────────────────────────────────────────────────
function bookRow(mesh, rnd, x, y, z, { n = 7, rotY = 0, len = 0.62, hMax = 0.3, axis = 'x' }) {
  const b = L.eulerBasis([0, rotY, 0]);
  let pos = -len / 2;
  for (let i = 0; i < n; i += 1) {
    const bw = 0.045 + rnd() * 0.04;
    if (pos + bw > len / 2) break;
    const bh = hMax * (0.68 + rnd() * 0.32), bd = 0.2 + rnd() * 0.05;
    const off = pos + bw / 2;
    const col = L.vary(L.pick(BCOL(), rnd()), rnd, 0.1);
    const c = axis === 'x'
      ? [x + b[0][0] * off, y + bh / 2, z + b[0][2] * off]
      : [x + b[2][0] * off, y + bh / 2, z + b[2][2] * off];
    const tilt = (rnd() - 0.5) * 5;
    L.addBox(mesh, { center: c, size: axis === 'x' ? [bw - 0.008, bh, bd] : [bd, bh, bw - 0.008], bevel: 0, color: col, basis: L.eulerBasis([0, rotY, tilt]) });
    pos += bw;
  }
  // one book leaning at the end
  const lc = L.vary(L.pick(BCOL(), rnd()), rnd, 0.08);
  const lo = len / 2 - 0.02;
  const cp = axis === 'x' ? [x + b[0][0] * lo, y + hMax * 0.42, z + b[0][2] * lo] : [x + b[2][0] * lo, y + hMax * 0.42, z + b[2][2] * lo];
  L.addBox(mesh, { center: cp, size: axis === 'x' ? [0.05, hMax * 0.85, 0.2] : [0.2, hMax * 0.85, 0.05], bevel: 0, color: lc, basis: L.eulerBasis([0, rotY, axis === 'x' ? -14 : 0]) });
}

function bookCrate(mesh, rnd, { x, y = 0, z, s = 0.64, rotY = 0, books = true, rotX = 0, rotZ = 0, charred = 0 }) {
  const wood = charred > 0 ? L.mixc(P.timber, P.char, L.clamp01(charred) * 0.84) : L.vary(P.timber, rnd, 0.07);
  const b = L.eulerBasis([rotX, rotY, rotZ]);
  L.addBox(mesh, { center: [x, y + s / 2, z], size: [s, s, s], bevel: L.isLod1() ? 0 : 0.028, color: wood, edgeColor: L.scalec(wood, 1.15), basis: b });
  if (!L.isLod1()) {
    const trim = L.scalec(wood, 0.78);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const px = x + (b[0][0] * sx + b[2][0] * sz) * (s / 2 - 0.03), pz = z + (b[0][2] * sx + b[2][2] * sz) * (s / 2 - 0.03);
      L.addBox(mesh, { center: [px, y + s / 2, pz], size: [0.07, s + 0.02, 0.07], bevel: 0, color: trim, basis: b });
    }
  }
  if (books && rotX === 0 && rotZ === 0) {
    const n = L.isLod1() ? 4 : 6;
    // books sit on the crate top, aligned with its yaw
    const topY = y + s + 0.005;
    // use a sub-mesh transformed by the crate's yaw so the row is in crate-local space
    const sub = new ColourMesh();
    bookRow(sub, rnd, 0, 0, 0, { n, rotY: 0, len: s * 0.86, hMax: 0.3, axis: 'x' });
    const M = L.eulerBasis([0, rotY, 0]);
    addMesh(mesh, sub, (p) => [x + M[0][0] * p[0] + M[0][2] * p[2], topY + p[1], z + M[2][0] * p[0] + M[2][2] * p[2]]);
  }
}

function bookEmblem(mesh, rnd, x, y, z, rotZ = 0, scale = 1, board = true) {
  const s = scale;
  if (board) {
    L.addBox(mesh, { center: [x, y, z], size: [0.74 * s, 0.38 * s, 0.055], bevel: 0.024, color: P.bookBlue, basis: L.eulerBasis([0, 0, rotZ]) });
    L.addBox(mesh, { center: [x, y + 0.165 * s, z + 0.01], size: [0.78 * s, 0.055, 0.07], bevel: 0, color: P.iron, basis: L.eulerBasis([0, 0, rotZ]) });
    L.addBox(mesh, { center: [x, y - 0.165 * s, z + 0.01], size: [0.78 * s, 0.055, 0.07], bevel: 0, color: P.iron, basis: L.eulerBasis([0, 0, rotZ]) });
  }
  // open book: two cream page panels tilted, dark cover edges, red bookmark
  for (const sd of [-1, 1]) {
    L.addBox(mesh, { center: [x + sd * 0.115 * s, y, z + 0.04], size: [0.21 * s, 0.22 * s, 0.03], bevel: 0, color: P.bookCream, basis: L.eulerBasis([0, 0, rotZ + sd * 9]) });
    L.addBox(mesh, { center: [x + sd * 0.115 * s, y - 0.015 * s, z + 0.026], size: [0.235 * s, 0.25 * s, 0.02], bevel: 0, color: P.bookRed, basis: L.eulerBasis([0, 0, rotZ + sd * 9]) });
  }
  L.addBox(mesh, { center: [x, y, z + 0.045], size: [0.05 * s, 0.24 * s, 0.03], bevel: 0, color: P.timberDark, basis: L.eulerBasis([0, 0, rotZ]) });
}

function porch(mesh, rnd, { damaged = false, under = false } = {}) {
  const pz = 3.78, yT = PLATE - 0.2;
  for (const sx of [-1, 1]) {
    const x = sx * 1.45;
    if (under && sx > 0) {
      L.addBox(mesh, { center: [1.2, 0.26, 3.7], size: [0.24, 6.0, 0.24], bevel: 0.024, color: L.vary(P.timber, rnd, 0.06), basis: L.eulerBasis([0, 14, 90]) });
      continue;
    }
    L.addStone(mesh, rnd, { center: [x, 0.2, pz], size: [0.46, 0.36, 0.46], color: L.mixc(L.stoneCol(rnd), P.stone[1], 0.4), bevel: 0.03 });
    const lean = damaged && sx > 0 ? 4.5 : 0;
    L.timberPost(mesh, rnd, x, pz, { y0: 0.32, y1: yT, w: 0.23, color: P.timber, bevel: 0.026, leanZ: lean });
    // small bracket capital under the porch beam
    if (!L.isLod1()) {
      L.addBox(mesh, { center: [x, yT - 0.26, pz], size: [0.34, 0.12, 0.34], bevel: 0.02, color: P.timberDark });
      L.beam(mesh, rnd, [x - sx * 0.08, yT - 0.62, pz], [x - sx * 0.66, yT - 0.12, pz], { w: 0.09, h: 0.11, color: P.timberDark, bevel: 0, up: [0, 0, 1] });
      L.beam(mesh, rnd, [x + sx * 0.08, yT - 0.62, pz], [x + sx * 0.66, yT - 0.12, pz], { w: 0.09, h: 0.11, color: P.timberDark, bevel: 0, up: [0, 0, 1] });
    }
  }
  // porch eave beam along X + tie beams back to the plate at each post
  L.beam(mesh, rnd, [-2.05, yT, pz], [2.05, yT, pz], { w: 0.21, h: 0.22, color: P.timberDark, bevel: 0.02 });
  for (const sx of [-1, 1]) L.beam(mesh, rnd, [sx * 1.45, yT + 0.06, 2.98], [sx * 1.45, yT + 0.06, pz + 0.12], { w: 0.15, h: 0.17, color: P.timberDark, bevel: 0.016 });
  if (!L.isLod1() && !under) {
    // short rafters under the gable overhang between the beam and the roof verge
    for (const x of [-2.9, -1.9, -0.7, 0.7, 1.9, 2.9]) L.beam(mesh, rnd, [x, PLATE + 0.2, 3.04], [x, PLATE + 0.02, 3.44], { w: 0.08, h: 0.11, color: P.timberDark, bevel: 0, up: [0, 0, 1] });
  }
  // lantern on the left porch post + bench on the left side wall
  if (!under) {
    L.addLantern(mesh, -1.45, 2.55, pz + 0.13, 'front');
    if (!damaged) {
      L.addBench(mesh, rnd, -4.02, 0.55, 90);
      if (!L.isLod1()) {
        L.addBox(mesh, { center: [-4.02, 0.56, 0.4], size: [0.42, 0.05, 0.5], bevel: 0.02, color: P.clothRed, basis: L.eulerBasis([0, 4, 0]) });
        // book stack on the bench
        bookRow(mesh, rnd, -4.02, 0.6, 0.85, { n: 4, rotY: 90, len: 0.34, hMax: 0.2, axis: 'x' });
      }
    }
  }
}

function signAndCrates(mesh, rnd, { damaged = false, under = false } = {}) {
  // book-emblem hanging sign between door head and belt beam
  if (!under) {
    if (!damaged) {
      bookEmblem(mesh, rnd, 0, 3.09, 3.14, 0, 1.0, true);
      if (!L.isLod1()) {
        for (const s of [-1, 1]) L.addBeam(mesh, { from: [s * 0.26, 3.3, 3.12], to: [s * 0.26, 3.15, 3.13], width: 0.035, height: 0.04, bevel: 0, color: mixIron(rnd) });
      }
    } else {
      // sign knocked askew, hanging from one rod
      bookEmblem(mesh, rnd, -0.06, 3.07, 3.16, 11, 1.0, true);
      L.addBeam(mesh, { from: [0.17, 3.3, 3.12], to: [0.19, 3.16, 3.13], width: 0.035, height: 0.04, bevel: 0, color: mixIron(rnd) });
    }
  }
  // book crates flanking the porch steps
  if (!under) {
    if (!damaged) {
      bookCrate(mesh, rnd, { x: -2.55, y: 0, z: 3.5, s: 0.66, rotY: 8 });
      bookCrate(mesh, rnd, { x: -2.52, y: 0.69, z: 3.52, s: 0.56, rotY: -6 });
      bookCrate(mesh, rnd, { x: 2.55, y: 0, z: 3.48, s: 0.62, rotY: -9 });
      if (!L.isLod1()) {
        bookCrate(mesh, rnd, { x: 2.56, y: 0.66, z: 3.5, s: 0.48, rotY: 14 });
      }
    } else {
      bookCrate(mesh, rnd, { x: -2.55, y: 0, z: 3.5, s: 0.66, rotY: 8 });
      bookCrate(mesh, rnd, { x: -2.42, y: 0.7, z: 3.56, s: 0.56, rotY: 22, rotZ: 8, rotX: 14 });
      // right stack tipped over: crates on their sides, loose books scattered
      bookCrate(mesh, rnd, { x: 2.7, y: 0.31, z: 3.55, s: 0.62, rotX: 84, rotY: -24, books: false });
      bookCrate(mesh, rnd, { x: 2.35, y: 0.27, z: 4.05, s: 0.48, rotX: 80, rotY: 32, books: false });
      if (!L.isLod1()) {
        for (let i = 0; i < 10; i += 1) {
          const bx = 1.75 + rnd() * 1.5, bz = 3.35 + rnd() * 0.95;
          L.addBox(mesh, { center: [bx, 0.045 + (rnd() * 0.03), bz], size: [0.22 + rnd() * 0.06, 0.035, 0.16 + rnd() * 0.05], bevel: 0, color: L.vary(L.pick(BCOL(), rnd()), rnd, 0.1), basis: L.eulerBasis([0, rnd() * 180, (rnd() - 0.5) * 6]) });
        }
      }
    }
  } else {
    // under construction: crate stack already delivered on the left
    bookCrate(mesh, rnd, { x: -2.55, y: 0, z: 3.5, s: 0.66, rotY: 8 });
    bookCrate(mesh, rnd, { x: -2.52, y: 0.69, z: 3.52, s: 0.56, rotY: -6 });
  }
}

function sideDressing(mesh, rnd, { state = 'intact' } = {}) {
  const damaged = state === 'damaged';
  if (state === 'intact' || state === 'under_construction') {
    if (state === 'intact' && !L.isLod1()) {
      L.addWoodPile(mesh, rnd, -3.9, -1.75, { logs: 6, len: 0.8, r: 0.07, axis: 'z' });
      L.addBarrel(mesh, rnd, -4.05, -2.45, { r: 0.28, h: 0.7, rot: 0.3 });
    }
    if (state === 'under_construction') {
      for (let i = 0; i < 4; i += 1) for (let j = 0; j < 2 - (i > 1 ? 1 : 0); j += 1) L.addBox(mesh, { center: [4.02 + j * 0.21, 0.1 + i * 0.125, 0.4], size: [0.19, 0.12, 2.3], bevel: L.isLod1() ? 0 : 0.012, color: L.vary(i % 2 ? P.timberLight : P.plankPale, rnd, 0.07), basis: L.eulerBasis([0, 2, 0]) });
      L.addRubblePile(mesh, rnd, { cx: 4.18, cz: -1.9, rx: 0.5, rz: 0.85, count: L.isLod1() ? 4 : 9, yMax: 0.42, big: 0.3, small: 0.13, darken: 0.05, tiles: 0 });
      L.addBarrel(mesh, rnd, 4.15, 2.3, { r: 0.3, h: 0.5, rot: 0.3 });
    }
  } else if (damaged) {
    // debris and books thrown out of the breached upper right wall
    L.addRubblePile(mesh, rnd, { cx: 4.1, cz: 0.95, rx: 0.62, rz: 0.78, count: L.isLod1() ? 3 : 7, yMax: 0.44, big: 0.3, small: 0.11, darken: 0.5, tiles: L.isLod1() ? 1 : 2, grade: gradeC });
    if (!L.isLod1()) {
      for (let i = 0; i < 6; i += 1) {
        const bx = 3.75 + rnd() * 0.75, bz = 0.35 + rnd() * 1.15;
        L.addBox(mesh, { center: [bx, 0.045 + rnd() * 0.03, bz], size: [0.22 + rnd() * 0.05, 0.035, 0.16 + rnd() * 0.04], bevel: 0, color: L.vary(L.pick(BCOL(), rnd()), rnd, 0.1), basis: L.eulerBasis([0, rnd() * 180, (rnd() - 0.5) * 8]) });
      }
      for (const [px, py, pz, ry, rz] of [[3.85, 0.18, 1.5, 30, 62], [4.05, 0.2, 0.45, -24, 48]]) L.addBox(mesh, { center: [px, py, pz], size: [0.4, 0.06, 0.32], bevel: 0.02, color: L.mixc(P.plasterDirty, P.char, 0.2), basis: L.eulerBasis([rz, ry, 10]) });
    }
    if (!L.isLod1()) L.addBox(mesh, { center: [3.75, 0.42, 0.8], size: [0.16, 1.05, 0.05], bevel: 0, color: L.mixc(P.timber, P.char, 0.4), basis: L.eulerBasis([18, 24, 26]) });
  }
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// STATE BUILDERS
// ═════════════════════════════════════════════════════════════════════════════════════════════
const GROUND_HOLES = {
  front: [{ c: 0, hw: 0.68, y0: 1.2, y1: 3.4 }, { c: -2.15, hw: 0.47, y0: 1.5, y1: 3.28 }, { c: 2.15, hw: 0.47, y0: 1.5, y1: 3.28 }],
  back: [{ c: 0, hw: 0.47, y0: 1.5, y1: 3.28 }],
  left: [{ c: 0, hw: 0.47, y0: 1.5, y1: 3.28 }],
  right: [{ c: 0, hw: 0.47, y0: 1.5, y1: 3.28 }],
};
const UPPER_HOLES = {
  front: [-2.15, 0, 2.15].map((c) => ({ c, hw: 0.46, y0: 4.26, y1: 6.05 })),
  back: [-1.5, 1.5].map((c) => ({ c, hw: 0.46, y0: 4.26, y1: 6.05 })),
  left: [-1.35, 1.35].map((c) => ({ c, hw: 0.46, y0: 4.26, y1: 6.05 })),
  right: [-1.35, 1.35].map((c) => ({ c, hw: 0.46, y0: 4.26, y1: 6.05 })),
};
const COLLIDERS = [
  { center: [0, 3.3, -3.0], size: [7.4, 6.6, 0.5] },
  { center: [-3.5, 3.3, 0.0], size: [0.5, 6.6, 6.4] },
  { center: [3.5, 3.3, 0.0], size: [0.5, 6.6, 6.4] },
  { center: [-2.14, 3.3, 3.0], size: [2.72, 6.6, 0.5] },
  { center: [2.14, 3.3, 3.0], size: [2.72, 6.6, 0.5] },
];

function mainWallsAndWindows(mesh, rnd, { damaged = false, under = false } = {}) {
  const g0 = 1.26, g1 = 3.34, u0 = F2, u1 = 6.44;
  // ground storey
  if (!under) {
    wallPanels(mesh, rnd, { axis: 'x', fixed: 3.0, a0: -3.5, a1: 3.5, y0: g0, y1: g1, holes: GROUND_HOLES.front, out: 0.085 });
    wallPanels(mesh, rnd, { axis: 'x', fixed: -3.0, a0: -3.5, a1: 3.5, y0: g0, y1: g1, holes: GROUND_HOLES.back, out: -0.085 });
    wallPanels(mesh, rnd, { axis: 'z', fixed: -3.5, a0: -3.0, a1: 3.0, y0: g0, y1: g1, holes: GROUND_HOLES.left, out: -0.085 });
    wallPanels(mesh, rnd, { axis: 'z', fixed: 3.5, a0: -3.0, a1: 3.0, y0: g0, y1: g1, holes: GROUND_HOLES.right, out: 0.085, charred: damaged ? 0.1 : 0 });
  } else {
    wallPanels(mesh, rnd, { axis: 'x', fixed: -3.0, a0: -3.5, a1: -0.4, y0: g0, y1: g1, holes: [], out: -0.085 });
    wallPanels(mesh, rnd, { axis: 'z', fixed: -3.5, a0: -3.0, a1: 3.0, y0: g0, y1: g1, holes: GROUND_HOLES.left, out: -0.085 });
  }
  // upper storey
  if (!under) {
    if (!damaged) {
      wallPanels(mesh, rnd, { axis: 'x', fixed: 3.0, a0: -3.5, a1: 3.5, y0: u0, y1: u1, holes: UPPER_HOLES.front, out: 0.085 });
      wallPanels(mesh, rnd, { axis: 'z', fixed: 3.5, a0: -3.0, a1: 3.0, y0: u0, y1: u1, holes: UPPER_HOLES.right, out: 0.085 });
    } else {
      // breached upper right wall: torn opening z 0.35..1.5, y 4.02..5.88; right window at z 1.35 removed
      const bh = [{ c: 0.94, hw: 0.56, y0: 4.02, y1: 5.88 }, { c: -1.35, hw: 0.46, y0: 4.26, y1: 6.05 }];
      wallPanels(mesh, rnd, { axis: 'z', fixed: 3.5, a0: -3.0, a1: 3.0, y0: u0, y1: u1, holes: bh, out: 0.085, charred: 0.24 });
      wallPanels(mesh, rnd, { axis: 'x', fixed: 3.0, a0: -3.5, a1: 3.5, y0: u0, y1: u1, holes: UPPER_HOLES.front, out: 0.085, charred: 0.1 });
    }
    wallPanels(mesh, rnd, { axis: 'x', fixed: -3.0, a0: -3.5, a1: 3.5, y0: u0, y1: u1, holes: UPPER_HOLES.back, out: -0.085 });
    wallPanels(mesh, rnd, { axis: 'z', fixed: -3.5, a0: -3.0, a1: 3.0, y0: u0, y1: u1, holes: UPPER_HOLES.left, out: -0.085 });
  } else {
    wallPanels(mesh, rnd, { axis: 'z', fixed: -3.5, a0: -3.0, a1: 0.3, y0: u0, y1: u1, holes: [{ c: -1.35, hw: 0.46, y0: 4.26, y1: 6.05 }], out: -0.085 });
  }
  // windows
  if (!under) {
    archWindow(mesh, rnd, { side: 'front', cx: -2.15, cy: 2.28, w: 0.82, h: 1.1, arch: 0.4, charred: damaged ? 0.15 : 0 });
    archWindow(mesh, rnd, { side: 'front', cx: 2.15, cy: 2.28, w: 0.82, h: 1.1, arch: 0.4, charred: damaged ? 0.2 : 0 });
    archWindow(mesh, rnd, { side: 'back', cx: 0, cy: 2.28, w: 0.82, h: 1.1, arch: 0.4 });
    archWindow(mesh, rnd, { side: 'left', cx: 0, cy: 2.28, w: 0.82, h: 1.1, arch: 0.4 });
    archWindow(mesh, rnd, { side: 'right', cx: 0, cy: 2.28, w: 0.82, h: 1.1, arch: 0.4, charred: damaged ? 0.15 : 0 });
    for (const cx of [-2.15, 0, 2.15]) archWindow(mesh, rnd, { side: 'front', cx, cy: 5.0, w: 0.78, h: 1.1, arch: 0.38, charred: damaged && cx > 0 ? 0.2 : 0, skipGlass: damaged && cx > 0 });
    for (const cx of [-1.5, 1.5]) archWindow(mesh, rnd, { side: 'back', cx, cy: 5.0, w: 0.78, h: 1.1, arch: 0.38 });
    for (const cx of [-1.35, 1.35]) archWindow(mesh, rnd, { side: 'left', cx, cy: 5.0, w: 0.78, h: 1.1, arch: 0.38 });
    archWindow(mesh, rnd, { side: 'right', cx: -1.35, cy: 5.0, w: 0.78, h: 1.1, arch: 0.38 });
    if (!damaged) archWindow(mesh, rnd, { side: 'right', cx: 1.35, cy: 5.0, w: 0.78, h: 1.1, arch: 0.38 });
    // door (kit frame + single door leaf)
    K(mesh, 'DoorFrame_Round_WoodDark', { x: 0, y: 0.35, z: 3.0 });
    K(mesh, 'Door_1_Round', { x: -0.53, y: 0.36, z: 3.01 });
    if (!L.isLod1()) {
      for (const dy of [1.32, 2.1]) {
        L.addBox(mesh, { center: [-0.33, dy, 3.11], size: [0.34, 0.06, 0.025], bevel: 0, color: mixIron(rnd) });
        L.addBox(mesh, { center: [0.33, dy, 3.11], size: [0.34, 0.06, 0.025], bevel: 0, color: mixIron(rnd) });
      }
      L.addBox(mesh, { center: [0.14, 1.55, 3.13], size: [0.05, 0.12, 0.035], bevel: 0, color: P.ironLight });
    }
  } else {
    K(mesh, 'DoorFrame_Round_WoodDark', { x: 0, y: 0.35, z: 3.0 });
  }
  if (damaged) {
    // broken studs in the upper right wall breach
    for (const [bz, y0, hh, lean] of [[0.42, 3.6, 1.0, 5], [1.46, 3.6, 0.72, -7]]) {
      L.addBox(mesh, { center: [3.5, y0 + hh / 2, bz], size: [0.15, hh, 0.16], bevel: 0.014, color: L.mixc(P.timberDark, P.char, 0.35), basis: L.eulerBasis([lean, 0, 0]) });
      L.addSpike(mesh, { at: [3.5, y0 + hh, bz], dir: [0, 1, 0], len: 0.2, r: 0.06, sides: 4, color: P.charMid });
    }
  }
}

const SEC = (mesh, label) => { if (process.argv.includes('--stats')) console.log('    ', label.padEnd(14), mesh.tris.length); };
function buildIntact(mesh, rnd) {
  ctxBase();
  stoneBase(mesh, rnd, {}); SEC(mesh, 'stone');
  frameTimber(mesh, rnd, {}); SEC(mesh, 'frame');
  mainWallsAndWindows(mesh, rnd, {}); SEC(mesh, 'walls+win');
  roofAndGables(mesh, rnd, {}); SEC(mesh, 'roof');
  gableFrames(mesh, rnd, {}); SEC(mesh, 'gables');
  porch(mesh, rnd, {}); SEC(mesh, 'porch');
  signAndCrates(mesh, rnd, {}); SEC(mesh, 'crates');
  sideDressing(mesh, rnd, { state: 'intact' }); SEC(mesh, 'side');
  return {
    colliders: [
      ...COLLIDERS,
      { center: [-2.55, 0.65, 3.5], size: [0.75, 1.3, 0.75] },
      { center: [2.55, 0.65, 3.48], size: [0.72, 1.3, 0.72] },
    ],
  };
}

function buildUnderConstruction(mesh, rnd) {
  ctxBase((col, _m, c) => { const ao = 0.86 + 0.14 * L.smooth(0, 0.8, c[1]); return L.scalec(col, ao * (1.04 + 0.06 * hash3(c[0], c[1], c[2]))); });
  stoneBase(mesh, rnd, { under: true, rightHalf: true });
  frameTimber(mesh, rnd, { under: true });
  mainWallsAndWindows(mesh, rnd, { under: true });
  // ground timber floor joists / partial boards
  if (!L.isLod1()) {
    for (let i = 0; i < 6; i += 1) L.beam(mesh, rnd, [-3.3, 0.24, -2.7 + i * 0.98], [3.3, 0.24, -2.7 + i * 0.98], { w: 0.12, h: 0.16, color: P.timberLight, bevel: 0 });
    for (let i = 0; i < 5; i += 1) L.addBox(mesh, { center: [-2.2 + i * 0.36, 0.33, -2.1], size: [0.33, 0.045, 2.9], bevel: 0, color: L.vary(i % 2 ? P.plankPale : P.timberLight, rnd, 0.07) });
  }
  // back gable installed, front gable only a truss
  K(mesh, GABLE, { x: 0, y: PLATE, z: -3.0, rotY: 180 });
  if (!L.isLod1()) {
    for (const sx of [-1, 1]) L.addBeam(mesh, { from: [sx * 3.35, PLATE + 0.05, 3.0], to: [0, PLATE + RISE - 0.35, 3.0], width: 0.11, height: 0.14, color: P.timberLight, bevel: 0.016, up: [0, 0, 1] });
    L.addBox(mesh, { center: [0, PLATE + 1.75, 3.0], size: [0.12, 3.4, 0.12], bevel: 0.016, color: P.timberLight });
    L.beam(mesh, rnd, [-1.4, PLATE + 1.45, 3.0], [1.4, PLATE + 1.45, 3.0], { w: 0.1, h: 0.12, color: P.timberLight, bevel: 0.014, up: [0, 0, 1] });
  }
  roofAndGables(mesh, rnd, { under: true });
  // upper porch posts not raised yet: one post standing (left), the other lying in front
  porch(mesh, rnd, { under: true });
  L.addBox(mesh, { center: [-0.2, 0.26, 3.95], size: [4.1, 0.2, 0.21], bevel: 0.02, color: L.vary(P.timberDark, rnd, 0.05), basis: L.eulerBasis([6, 5, 0]) });
  signAndCrates(mesh, rnd, { under: true });
  sideDressing(mesh, rnd, { state: 'under_construction' });
  // scaffold + ladder + trestle
  L.scaffold(mesh, rnd, { x0: 0.85, x1: 3.1, z: 4.2, top: 5.2, lifts: [1.65, 3.25, 5.0], planksAt: 1 });
  L.ladder(mesh, rnd, { from: [0.72, 0.02, 4.62], to: [1.15, 3.35, 4.28], width: 0.46, rungs: 9 });
  if (!L.isLod1()) {
    L.addBox(mesh, { center: [-0.35, 0.74, 4.6], size: [1.5, 0.07, 0.3], bevel: 0.016, color: L.vary(P.plankPale, rnd, 0.06), basis: L.eulerBasis([0, 8, 0]) });
    for (const lx of [-0.9, 0.2]) L.addBeam(mesh, { from: [lx, 0.02, 4.57], to: [lx + 0.12, 0.72, 4.6], width: 0.06, height: 0.08, bevel: 0, color: P.timber, up: [0, 0, 1] });
  }
  return {
    colliders: [
      COLLIDERS[0], COLLIDERS[1],
      { center: [3.5, 0.85, -1.8], size: [0.5, 1.7, 2.8] },
      COLLIDERS[3], COLLIDERS[4],
      { center: [1.98, 2.6, 4.2], size: [2.6, 5.2, 0.8] },
      { center: [4.15, 0.45, -0.6], size: [0.95, 0.9, 3.4] },
    ],
  };
}

function buildDamaged(mesh, rnd) {
  ctxBase(dmgTint);
  stoneBase(mesh, rnd, { damaged: true });
  frameTimber(mesh, rnd, { damaged: true, charred: 0.12 });
  mainWallsAndWindows(mesh, rnd, { damaged: true });
  roofAndGables(mesh, rnd, { damaged: true });
  gableFrames(mesh, rnd, { damaged: true });
  porch(mesh, rnd, { damaged: true });
  signAndCrates(mesh, rnd, { damaged: true });
  sideDressing(mesh, rnd, { state: 'damaged' });
  // tiles from the roof hole on the ground at the right side + hanging eave plank
  L.addRubblePile(mesh, rnd, { cx: 3.4, cz: -0.7, rx: 0.75, rz: 0.85, count: L.isLod1() ? 2 : 4, yMax: 0.3, big: 0.24, small: 0.1, darken: 0.5, tiles: L.isLod1() ? 1 : 4, grade: gradeC });
  L.addBox(mesh, { center: [2.75, 4.05, 3.3], size: [0.28, 0.05, 1.15], bevel: 0, color: L.mixc(P.timberDark, P.char, 0.35), basis: L.eulerBasis([-42, 14, 6]) });
  // hanging broken book from the upper window
  if (!L.isLod1()) L.addBox(mesh, { center: [2.15, 3.95, 3.42], size: [0.22, 0.035, 0.17], bevel: 0, color: P.bookRed, basis: L.eulerBasis([68, 24, 8]) });
  return {
    colliders: [
      COLLIDERS[0], COLLIDERS[1],
      { center: [3.5, 3.3, -1.5], size: [0.5, 6.6, 3.0] },
      { center: [3.5, 2.0, 1.25], size: [0.5, 4.0, 1.6] },
      COLLIDERS[3], COLLIDERS[4],
      { center: [2.55, 0.4, 3.6], size: [1.4, 0.8, 1.0] },
    ],
  };
}

function buildDestroyed(mesh, rnd) {
  ctxBase((col, mat, c) => L.mixc(L.scalec(col, 0.8), P.char, 0.28));
  const EP = EPIC;
  const dGrade = (c, p) => L.mixc(L.sootGrade(L.scalec(c, 0.42), p, EP, { base: 0.36, strength: 0.97, rad: 3.8 }), P.char, 0.34);
  const backT = (x) => 1.25 + 0.55 * (1 - L.smooth(-2.2, 1.6, x)) + 0.14 * hash3(x * 3.1, 0.7, 1.2);
  const leftT = (z) => 0.5 + 0.95 * (1 - L.smooth(-2.4, 1.7, z)) + 0.14 * hash3(z * 2.9, 3.3, 0.9);
  const rightT = (z) => 0.32 + 0.62 * (1 - L.smooth(-2.7, 0.5, z)) + 0.12 * hash3(z * 3.7, 1.1, 2.4);
  L.stoneRun(mesh, rnd, { x0: -3.68, x1: 3.68, z0: -3.0, z1: -3.0, y0: 0, y1: 2.0, thick: 0.34, courseH: 0.45, len: [0.78, 1.28], darken: 0.5, charred: 0.93, grade: dGrade, topFn: backT });
  L.stoneRun(mesh, rnd, { x0: -3.5, x1: -3.5, z0: -3.18, z1: 3.18, y0: 0, y1: 2.0, thick: 0.34, courseH: 0.45, len: [0.78, 1.28], darken: 0.5, charred: 0.92, grade: dGrade, topFn: leftT });
  L.stoneRun(mesh, rnd, { x0: 3.5, x1: 3.5, z0: -3.18, z1: 3.18, y0: 0, y1: 1.1, thick: 0.34, courseH: 0.45, len: [0.75, 1.2], darken: 0.52, charred: 0.94, grade: dGrade, topFn: rightT });
  L.stoneRun(mesh, rnd, { x0: 0.85, x1: 3.6, z0: 3.0, z1: 3.0, y0: 0, y1: 0.95, thick: 0.34, courseH: 0.45, len: [0.75, 1.2], darken: 0.52, charred: 0.94, grade: dGrade, topFn: (x) => 0.28 + 0.42 * (1 - L.smooth(0.85, 3.0, x)) + 0.1 * hash3(x * 3.3, 1.2, 0.5) });
  L.stoneRun(mesh, rnd, { x0: -3.6, x1: -1.0, z0: 3.0, z1: 3.0, y0: 0, y1: 0.95, thick: 0.34, courseH: 0.45, len: [0.75, 1.2], darken: 0.5, charred: 0.92, grade: dGrade, topFn: (x) => 0.3 + 0.46 * (1 - L.smooth(-3.3, -1.5, x)) + 0.1 * hash3(x * 3.3, 2.2, 0.9) });
  if (!L.isLod1()) {
    for (let i = 0; i < 6; i += 1) {
      const x = -3.2 + i * 1.1 + (rnd() - 0.5) * 0.3;
      L.addStone(mesh, rnd, { center: [x, backT(x) + 0.06 + rnd() * 0.07, -3.0 + (rnd() - 0.5) * 0.16], size: [0.34 + rnd() * 0.22, 0.2 + rnd() * 0.1, 0.34 + rnd() * 0.16], color: dGrade(L.stoneCol(rnd, { darken: 0.52, charred: 0.93 }), [x, backT(x), -3.0]), rotY: rnd() * 60, tiltX: (rnd() - 0.5) * 24, tiltZ: (rnd() - 0.5) * 20, bevel: 0.022 });
    }
    for (let i = 0; i < 4; i += 1) {
      const z = -2.4 + i * 1.25 + (rnd() - 0.5) * 0.3;
      L.addStone(mesh, rnd, { center: [-3.5 + (rnd() - 0.5) * 0.16, leftT(z) + 0.06 + rnd() * 0.07, z], size: [0.36 + rnd() * 0.14, 0.2 + rnd() * 0.1, 0.34 + rnd() * 0.22], color: dGrade(L.stoneCol(rnd, { darken: 0.52, charred: 0.92 }), [-3.5, leftT(z), z]), rotY: rnd() * 60, tiltX: (rnd() - 0.5) * 22, tiltZ: (rnd() - 0.5) * 22, bevel: 0.022 });
    }
  }
  // broken steps
  L.addStone(mesh, rnd, { center: [0, 0.15, 3.14], size: [1.78, 0.3, 0.56], color: L.mixc(L.stoneCol(rnd, { darken: 0.45, charred: 0.45 }), P.stoneDark, 0.25), bevel: 0.03 });
  L.addBox(mesh, { center: [-0.5, 0.11, 3.52], size: [1.15, 0.22, 0.4], bevel: 0.03, color: L.mixc(P.step, P.char, 0.45), basis: L.eulerBasis([0, 5, 0]) });
  // ── ragged ground-storey plaster wall remnants (back-left corner tallest, stepping down to stubs)
  const ragWall = (along, fixed, a0, a1, y0, topFn, strip = 0.42, charred = 0.78) => {
    const n = Math.max(1, Math.ceil((a1 - a0) / strip));
    for (let i = 0; i < n; i += 1) {
      const c = a0 + (i + 0.5) * ((a1 - a0) / n);
      const top = Math.max(y0 + 0.12, topFn(c) + (rnd() - 0.5) * 0.16);
      const col = dGrade(L.mixc(plasterCol(rnd), P.char, charred), along === 'x' ? [c, (y0 + top) / 2, fixed] : [fixed, (y0 + top) / 2, c]);
      const w = (a1 - a0) / n - 0.015;
      if (along === 'x') L.addBox(mesh, { center: [c, (y0 + top) / 2, fixed], size: [w, top - y0, 0.12], bevel: 0, color: col });
      else L.addBox(mesh, { center: [fixed, (y0 + top) / 2, c], size: [0.12, top - y0, w], bevel: 0, color: col });
    }
  };
  ragWall('x', -3.0, -3.42, -0.15, 1.26, (x) => 1.52 + 1.05 * (1 - L.smooth(-2.9, -0.1, x)) + 0.12 * hash3(x * 5.1, 2.2, 0.7));
  ragWall('z', -3.5, -2.92, 0.85, 1.26, (z) => 1.5 + 0.9 * (1 - L.smooth(-2.4, 0.8, z)) + 0.12 * hash3(z * 4.7, 1.4, 2.1));
  ragWall('x', 3.0, -3.42, -1.55, 1.26, (x) => 1.3 + 0.55 * (1 - L.smooth(-3.1, -1.6, x)) + 0.1 * hash3(x * 4.3, 3.1, 0.4), 0.46, 0.86);
  ragWall('z', 3.5, -2.92, -1.15, 1.26, (z) => 1.24 + 0.42 * (1 - L.smooth(-2.8, -1.6, z)) + 0.1 * hash3(z * 4.1, 2.6, 1.7), 0.46, 0.88);
  // broken timber studs at the ends of the plaster remnants
  L.addBox(mesh, { center: [-1.05, 1.85, -3.0], size: [0.16, 1.25, 0.15], bevel: 0.014, color: L.scalec(L.mixc(P.timberDark, P.char, 0.55), 0.4), basis: L.eulerBasis([4, 0, 6]) });
  L.addSpike(mesh, { at: [-1.05, 2.45, -3.0], dir: [0.1, 1, 0.05], len: 0.22, r: 0.06, sides: 4, color: P.charMid });
  L.addBox(mesh, { center: [-3.5, 1.9, 0.55], size: [0.15, 1.3, 0.16], bevel: 0.014, color: L.scalec(L.mixc(P.timberDark, P.char, 0.55), 0.4), basis: L.eulerBasis([0, 0, 5]) });
  L.addSpike(mesh, { at: [-3.5, 2.55, 0.55], dir: [0.05, 1, 0.1], len: 0.22, r: 0.06, sides: 4, color: P.charMid });
  // charred belt beam fragment + corner post (tallest point)
  L.addBeam(mesh, { from: [-3.6, 3.42, -3.0], to: [-0.85, 3.24, -3.0], width: 0.22, height: 0.24, bevel: 0.02, color: L.scalec(L.mixc(P.timberDark, P.char, 0.55), 0.4) });
  L.addBeam(mesh, { from: [-3.5, 3.44, -3.1], to: [-3.5, 3.2, -0.55], width: 0.22, height: 0.24, bevel: 0.02, color: L.scalec(L.mixc(P.timberDark, P.char, 0.55), 0.4) });
  L.timberPost(mesh, rnd, -3.5, -3.0, { y0: 0.25, y1: 3.35, w: 0.24, color: L.scalec(L.mixc(P.timberDark, P.char, 0.58), 0.42), leanX: 2, leanZ: -2 });
  L.addSpike(mesh, { at: [-3.5, 3.35, -3.0], dir: [0.1, 1, 0.05], len: 0.4, r: 0.09, sides: 5, color: P.charMid });
  L.timberPost(mesh, rnd, -3.5, 3.0, { y0: 0.25, y1: 1.5, w: 0.23, color: L.scalec(L.mixc(P.timberDark, P.char, 0.6), 0.42), leanX: 4, leanZ: 3 });
  L.timberPost(mesh, rnd, 3.5, -3.0, { y0: 0.25, y1: 1.25, w: 0.23, color: L.scalec(L.mixc(P.timberDark, P.char, 0.6), 0.42), leanX: -3, leanZ: 5 });
  L.timberPost(mesh, rnd, 3.5, 3.0, { y0: 0.2, y1: 0.65, w: 0.22, color: L.scalec(L.mixc(P.timberDark, P.char, 0.62), 0.4), leanZ: -6 });
  // porch posts snapped at the pads
  for (const sx of [-1, 1]) {
    const x = sx * 1.45;
    L.addStone(mesh, rnd, { center: [x, 0.16, 3.78], size: [0.46, 0.3, 0.46], color: L.mixc(L.stoneCol(rnd, { darken: 0.35, charred: 0.3 }), P.stoneDark, 0.2), bevel: 0.03 });
    L.timberPost(mesh, rnd, x, 3.78, { y0: 0.3, y1: 1.0 + (sx > 0 ? 0.3 : 0), w: 0.22, color: L.scalec(L.mixc(P.timberDark, P.char, 0.58), 0.42), leanX: 4 * sx, leanZ: -5 });
    L.addSpike(mesh, { at: [x, 1.0 + (sx > 0 ? 0.3 : 0), 3.78], dir: [0.15 * sx, 1, -0.1], len: 0.26, r: 0.07, sides: 4, color: P.charMid });
  }
  // fallen porch beam + broken bookcase remnant at back-left + fallen sign
  L.addBeam(mesh, { from: [-2.4, 0.42, 3.3], to: [1.9, 0.3, 4.2], width: 0.21, height: 0.22, bevel: 0.02, color: L.scalec(L.mixc(P.timberDark, P.char, 0.55), 0.42) });
  L.addBox(mesh, { center: [0.95, 0.09, 3.95], size: [0.74, 0.05, 0.38], bevel: 0, color: L.mixc(P.bookBlue, P.char, 0.5), basis: L.eulerBasis([0, 24, 6]) });
  if (!L.isLod1()) {
    // broken bookcase stub against the back-left interior (charred frame + remaining books)
    const bx = -2.35, bz = -2.55;
    for (const [dx, hh] of [[-0.42, 1.75], [0.42, 1.55]]) L.addBox(mesh, { center: [bx + dx, 1.26 + hh / 2, bz], size: [0.08, hh, 0.26], bevel: 0, color: L.scalec(L.mixc(P.timber, P.char, 0.6), 0.45) });
    for (const sy of [1.55, 2.05, 2.55]) L.addBox(mesh, { center: [bx + (rnd() - 0.5) * 0.12, sy, bz], size: [0.86, 0.055, 0.25], bevel: 0, color: L.scalec(L.mixc(P.timber, P.char, 0.58), 0.45), basis: L.eulerBasis([0, 0, (rnd() - 0.5) * 5]) });
    for (let i = 0; i < 7; i += 1) {
      const bh = 0.2 + rnd() * 0.08;
      L.addBox(mesh, { center: [bx - 0.32 + i * 0.09, 1.56 + 0.03 + bh / 2, bz + 0.02], size: [0.06, bh, 0.18], bevel: 0, color: L.mixc(L.vary(L.pick(BCOL(), rnd()), rnd, 0.1), P.char, 0.35), basis: L.eulerBasis([0, 0, (rnd() - 0.5) * 8]) });
    }
  }

  // ── collapsed roof planes
  const C = (col, p) => gradeC(col, p);
  const p1 = L.addCollapsedRoof(mesh, rnd, { high: [-2.55, 2.32, -2.45], dx: 0.8, dz: 0.6, len: 3.35, wid: 2.3, lowY: 0.24, grade: C, rows: L.isLod1() ? 2 : 4, cols: L.isLod1() ? 1 : 3, rafters: L.isLod1() ? 1 : 3 });
  const p2 = L.addCollapsedRoof(mesh, rnd, { high: [0.35, 1.16, 0.45], dx: 0.72, dz: 0.69, len: 2.15, wid: 1.45, lowY: 0.17, grade: C, rows: L.isLod1() ? 1 : 3, cols: L.isLod1() ? 1 : 2, rafters: L.isLod1() ? 1 : 2 });
  const p3 = L.addCollapsedRoof(mesh, rnd, { high: [2.55, 1.02, 0.85], dx: 0.32, dz: 0.95, len: 1.6, wid: 1.15, lowY: 0.16, grade: C, rows: L.isLod1() ? 1 : 2, cols: L.isLod1() ? 1 : 2, rafters: L.isLod1() ? 0 : 2 });
  L.addRubblePile(mesh, rnd, { cx: 0.5, cz: 0.5, rx: 1.25, rz: 0.95, count: L.isLod1() ? 4 : 6, yMax: 0.82, big: 0.36, small: 0.13, darken: 0.62, tiles: 2, grade: gradeC });
  L.addRubblePile(mesh, rnd, { cx: 2.6, cz: 0.95, rx: 0.95, rz: 0.85, count: L.isLod1() ? 4 : 6, yMax: 0.86, big: 0.36, small: 0.13, darken: 0.62, tiles: 2, grade: gradeC });
  L.addRubblePile(mesh, rnd, { cx: p1.low[0] - 0.3, cz: p1.low[2] + 0.5, rx: 1.0, rz: 0.85, count: L.isLod1() ? 3 : 5, yMax: 0.4, big: 0.32, small: 0.12, darken: 0.6, tiles: 3, grade: gradeC });

  // ── graded sooty rubble + ash + scattered books (library landmark)
  L.addRubblePile(mesh, rnd, { cx: 1.35, cz: 1.2, rx: 2.45, rz: 1.9, count: L.isLod1() ? 12 : 24, yMax: 1.12, big: 0.46, small: 0.16, darken: 0.62, tiles: L.isLod1() ? 5 : 11, grade: gradeC, ash: true });
  L.addRubblePile(mesh, rnd, { cx: 3.65, cz: 0.6, rx: 0.95, rz: 1.1, count: L.isLod1() ? 5 : 10, yMax: 0.56, big: 0.34, small: 0.12, darken: 0.58, tiles: L.isLod1() ? 2 : 5, grade: gradeC });
  L.addRubblePile(mesh, rnd, { cx: 0.6, cz: 4.0, rx: 1.7, rz: 0.78, count: L.isLod1() ? 5 : 9, yMax: 0.42, big: 0.3, small: 0.11, darken: 0.55, tiles: L.isLod1() ? 2 : 4, grade: gradeC });
  L.addRubblePile(mesh, rnd, { cx: -2.9, cz: -2.3, rx: 0.9, rz: 0.8, count: L.isLod1() ? 4 : 7, yMax: 0.48, big: 0.32, small: 0.12, darken: 0.6, tiles: L.isLod1() ? 2 : 3, grade: gradeC });
  L.addRubblePile(mesh, rnd, { cx: -4.1, cz: 1.55, rx: 0.68, rz: 1.2, count: L.isLod1() ? 4 : 7, yMax: 0.44, big: 0.3, small: 0.11, darken: 0.58, tiles: L.isLod1() ? 2 : 3, grade: gradeC });
  L.addRubblePile(mesh, rnd, { cx: 0.3, cz: -3.6, rx: 1.6, rz: 0.75, count: L.isLod1() ? 4 : 8, yMax: 0.42, big: 0.3, small: 0.12, darken: 0.58, tiles: L.isLod1() ? 2 : 4, grade: gradeC });
  if (!L.isLod1()) {
    // scattered books in the rubble + broken crates
    for (let i = 0; i < 18; i += 1) {
      const bx = -3.2 + rnd() * 7.0, bz = -1.4 + rnd() * 5.2;
      const yy = Math.hypot(bx - 1.35, bz - 1.2) < 2.2 ? 0.34 + rnd() * 0.3 : 0.07 + rnd() * 0.12;
      L.addBox(mesh, { center: [bx, yy, bz], size: [0.2 + rnd() * 0.06, 0.035, 0.15 + rnd() * 0.05], bevel: 0, color: L.mixc(L.vary(L.pick(BCOL(), rnd()), rnd, 0.1), P.char, 0.3 + rnd() * 0.25), basis: L.eulerBasis([(rnd() - 0.5) * 42, rnd() * 180, (rnd() - 0.5) * 40]) });
    }
    for (const [px, pz, ry, rz] of [[2.6, 3.45, 40, 8], [-2.4, 3.6, -22, -6], [-1.2, 0.4, 30, 4], [1.6, -0.6, -36, -5]]) {
      L.addBox(mesh, { center: [px, 0.085 + rnd() * 0.04, pz], size: [0.62, 0.035, 0.62], bevel: 0, color: L.mixc(L.vary(P.timber, rnd, 0.08), P.char, 0.6), basis: L.eulerBasis([0, ry, rz]) });
    }
    for (const [px, pz, ry, rz] of [[-1.9, 1.1, 34, 8], [-1.3, 1.9, -48, -6], [-0.5, 0.9, 72, 5], [2.2, -0.1, 16, -7]]) {
      L.addBox(mesh, { center: [px, 0.1, pz], size: [0.12, 0.05, 1.0], bevel: 0, color: L.mixc(L.vary(P.timber, rnd, 0.08), P.char, 0.62), basis: L.eulerBasis([0, ry, rz]) });
    }
  }
  // dark scorched-earth floor + ash patches + broken flags
  L.addBox(mesh, { center: [0, 0.03, 0], size: [6.8, 0.06, 5.8], bevel: 0, color: [0.021, 0.0115, 0.0052] });
  if (!L.isLod1()) {
    const ashc = (k) => L.mixc([0.075, 0.062, 0.05], [0.03, 0.025, 0.02], 0.25 + 0.45 * k);
    const patches = [[1.7, 0.066, 0.7, 1.1, 0.95, 0.8], [0.2, 0.066, 0.4, 1.0, 0.8, 0.55], [-1.9, 0.066, 0.6, 0.9, 0.75, 0.3], [-2.2, 0.066, -1.8, 0.8, 0.65, 0.4], [0.9, 0.066, 2.1, 0.85, 0.6, 0.7]];
    for (const [px, py, pz, rx, rz, k] of patches) {
      const n = 9, ring = [];
      for (let i = 0; i < n; i += 1) { const a = (i / n) * Math.PI * 2; const rr = 0.72 + 0.4 * hash3(i * 2.3 + px, pz, 1.7); ring.push([px + Math.cos(a) * rx * rr, py, pz + Math.sin(a) * rz * rr]); }
      const c0 = ashc(k);
      for (let i = 0; i < n; i += 1) { const p = ring[i], q = ring[(i + 1) % n]; mesh.tri([px, py, pz], q, p, [c0, L.scalec(c0, 0.86), L.scalec(c0, 1.1)]); }
    }
    for (let i = 0; i < 4; i += 1) L.addStone(mesh, rnd, { center: [-0.9 + i * 0.8, 0.075, 1.5 + (i % 2) * 0.85], size: [0.75, 0.06, 0.85], color: L.scalec(L.mixc(L.stoneCol(rnd, { darken: 0.55, charred: 0.35 }), L.hx('#5a4636'), 0.4), 0.42), rotY: (rnd() - 0.5) * 8, bevel: 0.02 });
  }
  void p2; void p3;
  return {
    colliders: [
      { center: [1.35, 0.62, 1.1], size: [4.6, 1.25, 3.2] },
      { center: [-3.0, 0.95, -2.35], size: [2.2, 1.9, 1.8] },
      { center: [3.65, 0.5, 0.7], size: [2.1, 1.0, 2.5] },
      { center: [-4.1, 0.35, 1.4], size: [1.2, 0.7, 2.3] },
      { center: [0.6, 0.35, 4.0], size: [3.4, 0.7, 1.3] },
    ],
  };
}

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('build_library.mjs')) {
  const argv = process.argv.slice(2);
  try {
    L.emitAsset(spec, { intact: buildIntact, damaged: buildDamaged, under_construction: buildUnderConstruction, destroyed: buildDestroyed }, { noLod: argv.includes('--no-lod'), quiet: argv.includes('--quiet') });
  } catch (err) {
    console.error(`FAIL library: ${err.stack || err.message}`);
    process.exit(1);
  }
}
