#!/usr/bin/env node
// build_ruined_castle.mjs - Pair C Wave 2: RUINED CASTLE landmark ruin (single 'ruined' state + LOD1).
// ~20 x 20 m: gatehouse with arched passage (broken spandrel above), broken curtain walls with
// ragged tops on all four sides, one tall tower stump (~11 m) at the back-left corner, courtyard
// earth + worn paving, grounded slate heaps, charred beams, graded sooty rubble. Budget 30 000 tris.
//
//   node assets/tools/asset-pipeline/pairs/c1-faith-a/build_ruined_castle.mjs [--no-lod]
import {
  ColourMesh, P, addBox, addBeam, addBlob, addSpike, addStone, addLathe, addRubblePile, addRectPlinth, addMasonryTower,
  addSlateHeap, addDiamond, addMesh,
  clamp01, smooth, pick, vary, mixc, scalec, hash3, rng, eulerBasis, applyBasis, vadd, DEG, getLod1,
} from './lib_faith.mjs';
import { emitSingle, writeMeta, sootAt, pickMasonry, addDeadTree, addGrassTuft, mulBasis } from './lib_wave2.mjs';

const ID = 'ruined_castle';
const WALL = 9.4;                     // curtain wall centre lines (x = ±9.4, z = ±9.4)
const TOWER = { cx: -7.2, cz: -7.2, half: 2.2 };
const GATE = { cz: 9.3, halfZ: 1.0, pierX: 2.775, pierHalfX: 0.925, springY: 2.8, rIn: 1.5, rOut: 1.85 };
const SOOT = [
  { point: [0, 3.5, 9.3], r: 4.5, strength: 0.85 },
  { point: [-7.2, 8.0, -7.2], r: 5.0, strength: 0.7 },
  { point: [3.5, 1.2, 4.5], r: 4.5, strength: 0.55 },
];

// ─── efficient ragged curtain wall (plain 12-tri courses + bevelled ragged top stones) ──────
function addCastleWall(mesh, rnd, { x0, z0, x1, z1, hFn, thick = 0.88, darken = 0.42, soot = SOOT, blockL = 0.95, courseH = 0.46, seed = 0 }) {
  const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz) || 1;
  const alongX = Math.abs(dx) >= Math.abs(dz);
  const n = Math.max(1, Math.round(len / blockL));
  const bl = len / n;
  const core = mixc(P.mortar, P.stoneDark, 0.5);
  for (let i = 0; i < n; i += 1) {
    const t = (i + 0.5) / n;
    const px = x0 + dx * t, pz = z0 + dz * t;
    const h = hFn(px, pz, t);
    if (h < 0.22) continue;
    const nC = Math.max(1, Math.round(h / courseH));
    const ch = h / nC;
    // dark mortar core behind this column (prevents sky through joints)
    const coreH = Math.max(0.12, h - 0.22);
    const cc = (px + (alongX ? 0 : 0));
    if (alongX) addBox(mesh, { center: [px, coreH / 2, pz], size: [bl * 0.96, coreH, thick * 0.45], bevel: 0, color: core });
    else addBox(mesh, { center: [px, coreH / 2, pz], size: [thick * 0.45, coreH, bl * 0.96], bevel: 0, color: core });
    for (let c = 0; c < nC; c += 1) {
      const y = ch * (c + 0.5);
      const top = c === nC - 1;
      const w = bl * (0.88 + rnd() * 0.1);
      const d = thick * (0.9 + rnd() * 0.14);
      const off = (rnd() - 0.5) * 0.06;
      const col = pickMasonry(rnd, darken + (top ? 0.1 : 0) + (1 - clamp01(y / 4)) * 0.08, soot, [px, y, pz]);
      const jit = [(rnd() - 0.5) * 3.5, (rnd() - 0.5) * 4, (rnd() - 0.5) * 3.5];
      if (alongX) {
        if (top) addStone(mesh, rnd, { center: [px + (rnd() - 0.5) * 0.06, y, pz + off], size: [w, ch * 0.86, d], color: col, bevel: 0.03, rotY: (jit[1]), tiltX: jit[0], tiltZ: jit[2] });
        else addBox(mesh, { center: [px + (rnd() - 0.5) * 0.04, y, pz + off], size: [w, ch * 0.86, d], bevel: 0, color: ({ axis, s }) => (axis === 1 ? scalec(col, s > 0 ? 1.08 : 0.6) : col), edgeColor: scalec(col, 1.1), basis: eulerBasis([0, (rnd() - 0.5) * 2.5, 0]) });
      } else {
        if (top) addStone(mesh, rnd, { center: [px + off, y, pz + (rnd() - 0.5) * 0.06], size: [d, ch * 0.86, w], color: col, bevel: 0.03, rotY: jit[1], tiltX: jit[0], tiltZ: jit[2] });
        else addBox(mesh, { center: [px + off, y, pz + (rnd() - 0.5) * 0.04], size: [d, ch * 0.86, w], bevel: 0, color: ({ axis, s }) => (axis === 1 ? scalec(col, s > 0 ? 1.08 : 0.6) : col), edgeColor: scalec(col, 1.1), basis: eulerBasis([0, (rnd() - 0.5) * 2.5, 0]) });
      }
      void cc;
    }
    // loose stone tumbled on the ragged top
    if (rnd() < 0.32) addStone(mesh, rnd, { center: [px + (rnd() - 0.5) * 0.35, h + 0.06, pz + (rnd() - 0.5) * 0.35], size: [bl * 0.34, 0.17, thick * 0.55], rotY: rnd() * 70, tiltX: (rnd() - 0.5) * 40, tiltZ: (rnd() - 0.5) * 40, darken: darken + 0.3, bevel: 0.022 });
  }
}
const lag = (a, b, x) => { const t = (x - (a + b) / 2) / ((b - a) / 2.2); return Math.exp(-(t * t)); };

const faceTone = (c) => ({ axis, s }) => (axis === 1 ? scalec(c, s > 0 ? 1.12 : 0.62) : c);
const ftoneTower = (c) => ({ axis, s }) => (axis === 1 ? scalec(c, s > 0 ? 1.08 : 0.6) : c);

/**
 * Ragged-topped rectangular masonry tower/pier shell built course by course: plain 12-tri
 * blocks, bevelled quoins and bevelled top stones, with per-(side,k) top heights so nothing
 * floats and no full-height dark backing ever pokes above the broken crown.
 */
function addRaggedTower(mesh, rnd, { cx, cz, halfX, halfZ, y1max, courseH = 0.5, wallT = 0.6, quoin = 0.5, blocks = 3, topH, quoinTop, darkenFn, skipExtra = null, rimChance = 0.55, quoinBevel = true }) {
  const sides = [
    { name: 'front', axis: 'x', half: halfX, fixed: cz + halfZ - wallT / 2, out: 1 },
    { name: 'right', axis: 'z', half: halfZ, fixed: cx + halfX - wallT / 2, out: 1 },
    { name: 'back', axis: 'x', half: halfX, fixed: cz - halfZ + wallT / 2, out: -1 },
    { name: 'left', axis: 'z', half: halfZ, fixed: cx - halfX + wallT / 2, out: -1 },
  ];
  const coreC = mixc(P.mortar, P.stoneDark, 0.5);
  for (const sd of sides) {
    const span = 2 * sd.half - 2 * quoin;
    if (span <= 0.1) continue;
    const bws = span / blocks;
    for (let k = 0; k < blocks; k += 1) {
      const along = -sd.half + quoin + (k + 0.5) * bws;
      const lim = topH(sd.name, k);
      const cMax = Math.floor((lim - courseH / 2) / courseH + 1e-6);
      if (cMax < 0) continue;
      const topSurf = cMax * courseH + courseH / 2 + courseH * 0.45;
      // dark mortar core column sized to this column's actual surviving height
      const corePos = sd.fixed - sd.out * (wallT / 2 - 0.05);
      const coreH = Math.max(0.1, topSurf - 0.1);
      const coreCenter = sd.axis === 'x' ? [cx + along, coreH / 2, corePos] : [corePos, coreH / 2, cz + along];
      const coreSize = sd.axis === 'x' ? [bws * 0.99, coreH, 0.1] : [0.1, coreH, bws * 0.99];
      addBox(mesh, { center: coreCenter, size: coreSize, bevel: 0, color: coreC });
      for (let c = 0; c <= cMax; c += 1) {
        const ym = c * courseH + courseH / 2;
        if (skipExtra && skipExtra(sd.name, ym, k)) continue;
        const dk = darkenFn ? darkenFn(ym) : 0.2;
        const px = cx + (sd.axis === 'x' ? along : 0), pz = cz + (sd.axis === 'x' ? 0 : along);
        let col = pickMasonry(rnd, dk, SOOT, [px, ym, pz]);
        if (rnd() > 0.86) col = mixc(col, mixc(P.soot, P.stoneDark, 0.5), 0.24);
        const offPos = sd.fixed + sd.out * ((rnd() < 0.3 ? 0.028 : 0) + (rnd() < 0.24 ? -0.03 : 0));
        const topC = c === cMax;
        const w = bws - 0.085, h = courseH * (0.84 + rnd() * 0.05), d = wallT * (0.94 + rnd() * 0.1);
        const center = sd.axis === 'x' ? [cx + along, ym, offPos] : [offPos, ym, cz + along];
        const size = sd.axis === 'x' ? [w, h, d] : [d, h, w];
        if (topC) {
          addStone(mesh, rnd, { center, size, color: col, bevel: 0.03, rotY: (rnd() - 0.5) * 2.5, tiltX: (rnd() - 0.5) * 2, tiltZ: (rnd() - 0.5) * 2 });
          if (rnd() < rimChance) {
            const ry = 0.18 + rnd() * 0.2;
            const rx = sd.axis === 'x' ? (rnd() - 0.5) * w * 0.6 : (rnd() - 0.5) * (d + 0.1);
            const rz = sd.axis === 'x' ? (rnd() - 0.5) * (d + 0.1) : (rnd() - 0.5) * w * 0.6;
            addStone(mesh, rnd, { center: [center[0] + rx, topSurf + ry / 2 - 0.03, center[2] + rz], size: [w * 0.5, ry, d * 0.55], color: mixc(col, P.stoneLight, 0.12), bevel: 0.022, rotY: rnd() * 70, tiltX: (rnd() - 0.5) * 24, tiltZ: (rnd() - 0.5) * 24 });
          }
        } else {
          addBox(mesh, { center, size, bevel: 0, color: ftoneTower(col), edgeColor: scalec(col, 1.12), basis: eulerBasis([0, (rnd() - 0.5) * 1.6, 0]) });
        }
      }
    }
  }
  const nQ = Math.floor((quoinTop - courseH / 2) / courseH + 1e-6);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    for (let c = 0; c <= nQ; c += 1) {
      const ym = c * courseH + courseH / 2;
      const alt = c % 2 === 0;
      const lx = quoin * (alt ? 1.35 : 1.0), lz = quoin * (alt ? 1.0 : 1.35);
      const col = pickMasonry(rnd, darkenFn ? darkenFn(ym) : 0.2, SOOT, [cx + sx * halfX, ym, cz + sz * halfZ]);
      addStone(mesh, rnd, { center: [cx + sx * (halfX - lx / 2), ym, cz + sz * (halfZ - lz / 2)], size: [lx, courseH * 0.985, lz], color: mixc(col, P.stone[2], 0.32), bevel: quoinBevel ? 0.03 : 0, rotY: (rnd() - 0.5) * 1.6 });
    }
  }
}

// height profiles (metres) for the ragged curtain walls
function hBack(x) {
  if (x < -4.9) return 0;
  const n = 0.7 * hash3(x * 1.1, 2.3, 1.7);
  let h = 3.0 + 1.5 * n + 0.9 * smooth(-4.8, -3.6, x) * (1 - smooth(-2.0, -0.5, x));
  h -= 2.6 * lag(3.4, 5.4, x);                     // breach near x = 4.4
  h += 0.8 * hash3(x * 2.3, 4.1, 0.3);
  return x > 6.5 ? Math.max(h, 2.4 + 1.2 * lag(7.5, 9.4, x)) : h;
}
function hLeft(z) {
  if (z < -4.9) return 0;
  let h = 2.8 + 1.5 * (0.5 + 0.5 * hash3(z * 1.2, 3.1, 2.2));
  h -= 2.5 * lag(1.8, 3.8, z);                     // breach z ≈ 2.8
  h += 1.0 * lag(-4.6, -3.0, z);                   // taller near tower
  h += 0.7 * lag(6.5, 9.4, z);                     // corner near gatehouse
  return h;
}
function hRight(z) {
  let h = 1.5 + 1.1 * (0.5 + 0.5 * hash3(z * 1.3, 5.1, 1.1));
  h += 2.3 * lag(-2.6, -0.4, z);                   // tall surviving fragment z ≈ -1.5
  h += 1.8 * lag(-9.4, -7.8, z);                   // back-right corner
  h -= 1.0 * lag(3.2, 6.2, z);                     // collapsed stretch near z ≈ 4.7
  return Math.max(0.45, h);
}
function hFrontL(x) {
  let h = 2.2 + 1.0 * (0.5 + 0.5 * hash3(x * 1.4, 2.1, 3.3));
  h -= 1.8 * lag(-7.4, -5.6, x);                   // breach x ≈ -6.5
  h += 0.8 * lag(-4.6, -3.9, x);
  return Math.max(0.5, h);
}
function hFrontR(x) {
  let h = 1.3 + 0.9 * (0.5 + 0.5 * hash3(x * 1.5, 4.1, 1.9));
  h -= 0.8 * lag(6.2, 8.2, x);                     // mostly down near x ≈ 7.2
  h += 1.0 * lag(3.9, 4.9, x);
  return Math.max(0.4, h);
}

// ─── masonry pier / tower via addMasonryTower (LOD0) or explicit ragged boxes (LOD1) ─────────
function addGatePier(mesh, rnd, { cx, topH, quoinTop, seed }) {
  if (getLod1()) {
    const c = mixc(P.stone[1], P.char, 0.38);
    addBox(mesh, { center: [cx, topH * 0.3, GATE.cz], size: [2 * GATE.pierHalfX, topH * 0.6, 2 * GATE.halfZ], bevel: 0, color: c });
    addBox(mesh, { center: [cx, topH * 0.75, GATE.cz], size: [2 * GATE.pierHalfX * 0.86, topH * 0.5, 2 * GATE.halfZ * 0.86], bevel: 0, color: scalec(c, 0.9) });
    return;
  }
  const biasMap = seed < 14
    ? { front: 5.7, right: 6.2, back: 6.4, left: 6.45 }
    : { front: 4.7, right: 5.1, back: 5.5, left: 5.45 };
  const tops = (side) => Math.max(2.2, biasMap[side] - 0.75 * hash3(seed + side.length * 2.7, 1.3, 4.4));
  addRaggedTower(mesh, rnd, {
    cx, cz: GATE.cz, halfX: GATE.pierHalfX, halfZ: GATE.halfZ, y1max: topH + 0.55, courseH: 0.52, wallT: 0.6, quoin: 0.46, blocks: 1,
    topH: (side) => tops(side), quoinTop: quoinTop, rimChance: 0.5,
    darkenFn: (y) => 0.16 + 0.24 * smooth(1.5, topH, y),
    skipExtra: (side, ym) => ym > topH - 1.6 && side === 'front' && hash3(ym * 2.1 + seed, 1.7, 3.3) > 0.68,
  });
}

// ─── gatehouse arch: jambs + double-face voussoir ring + broken spandrel + dark tunnel ceiling ─
function addGateArch(mesh, rnd) {
  if (getLod1()) {
    const c = mixc(P.stone[2], P.stone[1], 0.4);
    addBox(mesh, { center: [0, GATE.springY + 1.35, GATE.cz], size: [3.7, 2.7, 2.0], bevel: 0, color: mixc(P.stone[1], P.char, 0.3) });
    addBox(mesh, { center: [0, GATE.springY + 2.6, GATE.cz], size: [2.9, 1.4, 1.9], bevel: 0, color: c });
    addBox(mesh, { center: [-1.1, GATE.springY + 3.4, GATE.cz], size: [1.3, 0.7, 1.7], bevel: 0, color: mixc(c, P.char, 0.15) });
    return;
  }
  const rMid = (GATE.rIn + GATE.rOut) / 2;
  const n = 11;
  for (const zf of [GATE.cz + GATE.halfZ - 0.28, GATE.cz - GATE.halfZ + 0.28]) {
    for (let i = 0; i < n; i += 1) {
      const th = ((i + 0.5) / n) * Math.PI;
      const px = Math.cos(th) * rMid, py = GATE.springY + Math.sin(th) * rMid;
      const ks = i === Math.floor(n / 2);
      const dark = 0.28 + 0.22 * hash3(i * 1.7, zf * 2.3, 3.1);
      const c = pickMasonry(rnd, dark, SOOT, [px, py, zf]);
      const cc = ks ? mixc(c, P.stoneLight, 0.25) : c;
      addBox(mesh, { center: [px, py, zf], size: [ks ? 0.42 : 0.35, 0.5, ks ? 0.62 : 0.56], bevel: 0.032, color: cc, edgeColor: scalec(cc, 1.12), basis: eulerBasis([0, 0, th / DEG]) });
    }
  }
  // jamb pillars under the spring line (both sides), full depth of the gatehouse
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 5; k += 1) {
      const ym = 0.3 + k * 0.56;
      const c = pickMasonry(rnd, 0.3, SOOT, [sx * 1.675, ym, GATE.cz]);
      addStone(mesh, rnd, { center: [sx * (1.675 + (k % 2 ? 0.03 : 0)), ym, GATE.cz + (rnd() - 0.5) * 0.04], size: [0.36 + (k === 0 ? 0.06 : 0), 0.52, 1.9], color: c, bevel: 0.028, rotY: (rnd() - 0.5) * 1.5 });
    }
  }
  // broken spandrel wall above the arch: left two thirds stand, right third collapsed
  const rows = [
    [4.98, [-1.22, 0.0, 1.22], [1, 1, 0]],
    [5.44, [-0.62, 0.62, 1.7], [1, 1, 0]],
  ];
  for (const [ym, xs, keep] of rows) {
    xs.forEach((xc, k) => {
      if (!keep[k]) return;
      const dark = 0.35 + 0.2 * hash3(xc * 2.1, ym, 4.4);
      const c = pickMasonry(rnd, dark, SOOT, [xc, ym, GATE.cz]);
      addStone(mesh, rnd, { center: [xc, ym, GATE.cz + (rnd() - 0.5) * 0.05], size: [1.16, 0.42, 1.92], color: c, bevel: 0.03, rotY: (rnd() - 0.5) * 1.4 });
    });
  }
  // fill the arch haunches between ring and spandrel rows (small dark-ish blocks)
  for (const sx of [-1, 1]) for (const [xx, yy] of [[sx * 1.05, 4.63], [sx * 0.52, 4.62]]) {
    const c = pickMasonry(rnd, 0.38, SOOT, [xx, yy, GATE.cz]);
    addBox(mesh, { center: [xx, yy, GATE.cz], size: [0.62, 0.36, 1.86], bevel: 0.022, color: c, edgeColor: scalec(c, 1.1) });
  }
  // dark tunnel ceiling + passage floor shadow (hides void under the arch)
  addBox(mesh, { center: [0, GATE.springY + 1.32, GATE.cz], size: [2.95, 0.1, 1.92], bevel: 0, color: mixc(P.soot, P.char, 0.4) });
  addBox(mesh, { center: [0, 0.045, GATE.cz], size: [3.0, 0.05, 1.9], bevel: 0, color: mixc(P.stoneDark, P.soot, 0.35) });
}

// ─── tall tower stump at the back-left corner ───────────────────────────────────────────────
function addTowerStump(mesh, rnd) {
  const { cx, cz, half } = TOWER;
  if (getLod1()) {
    const c = mixc(P.stone[1], P.char, 0.45);
    addBox(mesh, { center: [cx, 5.35, cz], size: [2 * half, 10.7, 2 * half], bevel: 0, color: c });
    addBox(mesh, { center: [cx + 0.35, 4.25, cz + 0.35], size: [2 * half - 0.5, 8.5, 2 * half - 0.5], bevel: 0, color: scalec(c, 1.08) });
    addBox(mesh, { center: [cx + 0.1, 10.85, cz + 0.1], size: [1.6, 0.5, 1.6], bevel: 0, color: mixc(P.stone[2], P.char, 0.35) });
    addBox(mesh, { center: [cx - 0.8, 11.35, cz - 0.8], size: [1.0, 0.7, 1.0], bevel: 0, color: mixc(P.stone[1], P.char, 0.45) });
    return;
  }
  const topH = (side, k) => {
    const bias = side === 'back' ? 0.9 : side === 'left' ? 0.55 : side === 'front' ? -0.6 : -0.95;
    const h = 9.75 + bias + 1.25 * (hash3(k * 2.3 + side.length * 1.31, 1.7, 3.1) - 0.5) * 2;
    return Math.min(11.4, Math.max(8.1, h));
  };
  addRaggedTower(mesh, rnd, {
    cx, cz, halfX: half, halfZ: half, y1max: 11.7, courseH: 0.5, wallT: 0.72, quoin: 0.62, blocks: 3,
    topH, quoinTop: 9.4, rimChance: 0.62,
    darkenFn: (y) => 0.14 + 0.34 * smooth(0.6, 9.5, y),
    skipExtra: (side, ym, k) => side === 'right' && k === 1 && ym > 6.4 && ym < 7.5,
  });
  // dark interior plug so the hollow top reads as shadow, not a pit
  addBox(mesh, { center: [cx, 7.55, cz], size: [2 * half - 1.55, 0.12, 2 * half - 1.55], bevel: 0, color: mixc(P.soot, P.char, 0.4) });
  // arrow slits on the front (+Z) and right (+X) faces
  for (const [yy, zz] of [[5.3, cz + half + 0.01], [7.4, cz + half + 0.01]]) {
    addBox(mesh, { center: [cx + 0.25, yy, zz], size: [0.2, 1.15, 0.07], bevel: 0, color: mixc(P.soot, P.char, 0.4) });
    addBox(mesh, { center: [cx + 0.25, yy - 0.64, zz + 0.04], size: [0.42, 0.12, 0.12], bevel: 0.02, color: mixc(P.stone[2], P.char, 0.25) });
  }
  for (const [yy] of [[6.1]]) {
    addBox(mesh, { center: [cx + half + 0.01, yy, cz + 0.2], size: [0.07, 1.1, 0.2], bevel: 0, color: mixc(P.soot, P.char, 0.4) });
    addBox(mesh, { center: [cx + half + 0.04, yy - 0.62, cz + 0.2], size: [0.12, 0.12, 0.42], bevel: 0.02, color: mixc(P.stone[2], P.char, 0.25) });
  }
  // gapped plinth around the visible front/right faces
  addRectPlinth(mesh, rnd, {
    x0: cx - half - 0.1, x1: cx + half + 0.1, z0: cz - half - 0.1, z1: cz + half + 0.1, h: 0.44, blockW: 0.9, darken: 0.3,
    gapMask: (side, along) => {
      if (side === 'left' || side === 'back') return true;
      if (along === null) return false;
      const n = hash3(along * 2.3 + side.length * 5, 3.1, 2.2);
      return side === 'front' ? (along > 0.6 || n > 0.6) : (along < -0.4 || n > 0.55);
    },
  });
}

// ─── build ───────────────────────────────────────────────────────────────────────────────────
function buildRuinedCastle() {
  const mesh = new ColourMesh(); const rnd = rng(7101);
  const lod = getLod1();

  // courtyard ground: dark earth slab + worn paving slabs along the gate path
  addBox(mesh, { center: [-0.2, 0.015, 0.2], size: [17.2, 0.05, 17.2], bevel: 0, color: mixc(P.stoneDark, P.moss, 0.22) });
  if (!lod) {
    for (let i = 0; i < 9; i += 1) {
      const z = 7.6 - i * 0.92, x = (rnd() - 0.5) * 0.5;
      const c = mixc(pickMasonry(rnd, 0.3), P.moss, 0.18);
      addBox(mesh, { center: [x, 0.055, z], size: [1.25 + (rnd() - 0.5) * 0.3, 0.055, 0.72], bevel: 0, color: faceTone(c), basis: eulerBasis([0, (rnd() - 0.5) * 9, (rnd() - 0.5) * 2]) });
    }
    // scattered flagstone patches in the courtyard
    for (const [px, pz] of [[-3.2, 4.2], [-2.4, 3.2], [2.6, 5.2], [3.6, 1.4], [-4.6, -1.2], [4.4, -3.4], [-1.2, -2.6], [1.6, -4.6]]) {
      const c = mixc(pickMasonry(rnd, 0.34), P.moss, 0.22);
      addBox(mesh, { center: [px, 0.05, pz], size: [1.0 + rnd() * 0.5, 0.05, 0.66 + rnd() * 0.4], bevel: 0, color: faceTone(c), basis: eulerBasis([0, rnd() * 60, (rnd() - 0.5) * 3]) });
    }
  }

  // curtain walls with ragged tops
  if (lod) {
    const wc = mixc(P.stone[1], P.char, 0.48);
    const w1 = scalec(wc, 1.06), w2 = scalec(wc, 0.94);
    addBox(mesh, { center: [0.4, 1.55, -WALL], size: [13.6, 3.1, 0.9], bevel: 0, color: wc });
    addBox(mesh, { center: [-WALL, 3.0, 2.2], size: [0.9, 3.3, 14.2], bevel: 0, color: w2 });
    addBox(mesh, { center: [-WALL, 0.85, 6.3], size: [0.9, 1.7, 5.9], bevel: 0, color: scalec(wc, 0.9) });
    addBox(mesh, { center: [WALL, 1.35, -4.6], size: [0.9, 2.7, 9.4], bevel: 0, color: w1 });
    addBox(mesh, { center: [WALL, 1.05, 4.2], size: [0.9, 2.1, 9.8], bevel: 0, color: w2 });
    addBox(mesh, { center: [-6.0, 1.45, WALL], size: [5.8, 2.9, 0.9], bevel: 0, color: w1 });
    addBox(mesh, { center: [6.4, 1.05, WALL], size: [5.4, 2.1, 0.9], bevel: 0, color: w2 });
    addBox(mesh, { center: [-6.6, 0.45, WALL], size: [2.2, 0.9, 0.9], bevel: 0, color: scalec(wc, 0.85) });
  } else {
    addCastleWall(mesh, rnd, { x0: -5.0, z0: -WALL, x1: WALL + 0.4, z1: -WALL, hFn: (px) => hBack(px), seed: 1 });
    addCastleWall(mesh, rnd, { x0: -WALL, z0: -5.0, x1: -WALL, z1: WALL + 0.2, hFn: (px, pz) => hLeft(pz), seed: 2 });
    addCastleWall(mesh, rnd, { x0: WALL, z0: -WALL - 0.3, x1: WALL, z1: WALL + 0.2, hFn: (px, pz) => hRight(pz), seed: 3 });
    addCastleWall(mesh, rnd, { x0: -WALL - 0.2, z0: WALL, x1: -3.7, z1: WALL, hFn: (px) => hFrontL(px), seed: 4, thick: 0.84 });
    addCastleWall(mesh, rnd, { x0: 3.7, z0: WALL, x1: WALL + 0.2, z1: WALL, hFn: (px) => hFrontR(px), seed: 5, thick: 0.84 });
  }

  // gatehouse: two ragged piers + arch + broken spandrel
  addGatePier(mesh, rnd, { cx: -GATE.pierX, topH: 6.5, quoinTop: 5.95, seed: 11 });
  addGatePier(mesh, rnd, { cx: GATE.pierX, topH: 5.5, quoinTop: 4.85, seed: 17 });
  addGateArch(mesh, rnd);
  if (!lod) {
    // fallen masonry from the right pier / arch crown at the gatehouse foot
    for (const [px, py, pz, sx, sy, sz, ry, tx, tz, dk] of [
      [1.35, 0.2, 10.75, 0.78, 0.34, 0.56, 22, 8, -10, 0.4],
      [2.35, 0.18, 10.95, 0.62, 0.3, 0.48, -28, -6, 8, 0.44],
      [0.65, 0.16, 11.15, 0.5, 0.28, 0.42, 10, 12, 6, 0.36],
      [-1.9, 0.2, 10.8, 0.66, 0.34, 0.52, -14, 6, -8, 0.38],
    ]) addStone(mesh, rnd, { center: [px, py, pz], size: [sx, sy, sz], color: pickMasonry(rnd, dk, SOOT, [px, py, pz]), bevel: 0.04, rotY: ry, tiltX: tx, tiltZ: tz });
    // broken timber portcullis arm/beam leaning inside the gate passage
    addBeam(mesh, { from: [-1.4, 0.25, 8.9], to: [1.25, 2.4, 9.5], width: 0.22, height: 0.24, bevel: 0.03, color: sootAt(mixc(P.timberDark, P.char, 0.55), [0, 1.2, 9.2], SOOT) });
    addBeam(mesh, { from: [-1.5, 0.2, 9.95], to: [-1.1, 2.2, 9.2], width: 0.2, height: 0.22, bevel: 0.028, color: sootAt(mixc(P.timberDark, P.char, 0.62), [0, 1.2, 9.6], SOOT) });
  }

  // tall tower stump at the back-left corner
  addTowerStump(mesh, rnd);

  // courtyard rubble fields + grounded slate heaps
  if (lod) {
    const rc = mixc(P.stone[1], P.char, 0.5);
    addBox(mesh, { center: [3.6, 0.45, 6.0], size: [3.6, 0.9, 3.0], bevel: 0, color: rc, basis: eulerBasis([0, 14, 0]) });
    addBox(mesh, { center: [-2.8, 0.42, 1.2], size: [3.6, 0.84, 3.2], bevel: 0, color: scalec(rc, 0.95), basis: eulerBasis([0, -18, 0]) });
    addBox(mesh, { center: [-5.0, 0.35, -3.8], size: [2.6, 0.7, 2.4], bevel: 0, color: rc, basis: eulerBasis([0, 30, 0]) });
    addBox(mesh, { center: [7.6, 0.32, -2.2], size: [2.6, 0.64, 3.0], bevel: 0, color: scalec(rc, 0.9), basis: eulerBasis([0, -24, 0]) });
    addBox(mesh, { center: [6.4, 0.3, 8.0], size: [2.9, 0.6, 2.2], bevel: 0, color: rc, basis: eulerBasis([0, 20, 0]) });
    addBox(mesh, { center: [-2.4, 0.5, 6.4], size: [2.4, 0.6, 2.2], bevel: 0, color: P.slateDark, basis: eulerBasis([10, 16, 14]) });
    addBox(mesh, { center: [2.8, 0.45, -2.5], size: [2.0, 0.55, 2.3], bevel: 0, color: scalec(P.slateDark, 0.9), basis: eulerBasis([8, -28, 12]) });
    for (const [a, b] of [[[-1.6, 0.5, 4.8], [1.5, 1.1, 2.6]], [[-4.4, 0.5, -2.2], [-1.2, 1.0, -0.2]]]) addBox(mesh, { center: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], size: [0.18, 0.2, Math.hypot(b[0] - a[0], b[2] - a[2])], bevel: 0, color: P.charMid, basis: eulerBasis([Math.atan2(b[1] - a[1], Math.hypot(b[0] - a[0], b[2] - a[2])) / DEG, Math.atan2(b[0] - a[0], b[2] - a[2]) / DEG, 0]) });
  } else {
    addRubblePile(mesh, rnd, { cx: 3.7, cz: 6.0, rx: 1.8, rz: 1.5, count: 15, yMax: 0.8, big: 0.44, small: 0.14, darken: 0.5, tiles: 6 });
    addRubblePile(mesh, rnd, { cx: -2.8, cz: 1.2, rx: 1.9, rz: 1.7, count: 17, yMax: 0.82, big: 0.46, small: 0.14, darken: 0.48, tiles: 7 });
    addRubblePile(mesh, rnd, { cx: -5.0, cz: -3.8, rx: 1.25, rz: 1.15, count: 12, yMax: 0.6, big: 0.4, small: 0.13, darken: 0.52, tiles: 4 });
    addRubblePile(mesh, rnd, { cx: 7.6, cz: -2.2, rx: 1.3, rz: 1.6, count: 14, yMax: 0.55, big: 0.4, small: 0.13, darken: 0.48, tiles: 5 });
    addRubblePile(mesh, rnd, { cx: 6.4, cz: 8.0, rx: 1.5, rz: 1.15, count: 13, yMax: 0.5, big: 0.38, small: 0.12, darken: 0.52, tiles: 5 });
    addRubblePile(mesh, rnd, { cx: -4.4, cz: -1.8, rx: 0.9, rz: 0.85, count: 7, yMax: 0.32, big: 0.3, small: 0.11, darken: 0.5, tiles: 2 });
    // grounded collapsed slate roof sheets (outbuilding / gatehouse roof debris)
    addSlateHeap(mesh, rnd, { cx: -2.45, cz: 6.35, w: 2.65, d: 2.35, yaw: 16, rise: 0.86, yLow: 0.1, rows: 5, cols: 5, seed: 71, soot: 0.5 });
    addSlateHeap(mesh, rnd, { cx: 2.75, cz: -2.6, w: 2.15, d: 2.5, yaw: -28, rise: 0.74, yLow: 0.1, rows: 5, cols: 5, seed: 77, soot: 0.54 });
  }

  // charred beams (large, grounded) + a couple leaning on the ruins
  if (!lod) {
    const charC = (p) => sootAt(mixc(vary(P.timberDark, rnd, 0.07), P.char, 0.62), p, SOOT);
    for (const [a, b] of [
      [[-4.4, 0.3, 3.2], [0.6, 1.15, 1.0]],
      [[0.2, 0.28, 2.6], [3.9, 1.1, 4.8]],
      [[-6.2, 0.32, 0.6], [-2.4, 0.95, -1.1]],
      [[1.0, 0.3, 5.6], [3.2, 0.9, 7.2]],
      [[-3.6, 0.28, 7.6], [-1.2, 0.9, 5.9]],
      [[2.2, 0.25, -4.9], [4.8, 0.9, -3.2]],
    ]) addBeam(mesh, { from: a, to: b, width: 0.2, height: 0.24, bevel: 0.028, color: charC(b) });
    // charred posts poking from the tower top + a leaning rafter against the tower / right wall
    addBeam(mesh, { from: [-7.4, 10.2, -7.3], to: [-6.4, 12.25, -6.2], width: 0.2, height: 0.22, bevel: 0.028, color: charC([-7, 12, -7]) });
    addBeam(mesh, { from: [-6.7, 9.9, -7.9], to: [-5.6, 11.75, -8.8], width: 0.18, height: 0.2, bevel: 0.024, color: charC([-6, 11, -8]) });
    addBeam(mesh, { from: [-5.4, 0.3, -4.4], to: [-4.5, 4.6, -5.05], width: 0.17, height: 0.2, bevel: 0.024, color: charC([-5, 4, -4.7]) });
    addBeam(mesh, { from: [8.0, 0.3, -0.2], to: [9.25, 3.0, -1.3], width: 0.16, height: 0.19, bevel: 0.024, color: charC([8.6, 2.4, -0.8]) });
    // snapped timber baulk inside the gatehouse breach
    addBeam(mesh, { from: [-3.3, 0.35, 10.7], to: [-2.2, 2.2, 10.2], width: 0.24, height: 0.26, bevel: 0.03, color: charC([-2.8, 1.5, 10.4]) });
    addSpike(mesh, { at: [-2.2, 2.2, 10.2], dir: [0.4, 1, -0.3], len: 0.32, r: 0.09, sides: 5, color: P.charMid, phase: rnd() });
  }

  // sparse grass tufts / moss cushions at wall foot
  for (const [tx, tz, s] of [[-8.2, 4.4, 1.2], [5.6, 4.9, 1.1], [-1.6, -0.4, 0.9], [0.8, -6.4, 1.1], [7.9, 5.8, 1.0], [-4.2, 8.4, 0.9], [2.6, 8.6, 1.0], [-8.4, -2.2, 1.0]]) addGrassTuft(mesh, rnd, { x: tx, z: tz, s });
  if (!lod) for (const [mx, mz, mr] of [[-3.6, 8.4, 0.55], [6.2, -5.4, 0.5], [8.4, 3.4, 0.45]]) {
    const mc = mixc(P.moss, P.stoneMoss, 0.35);
    addBlob(mesh, { center: [mx, 0.08, mz], radii: [mr, 0.13, mr * 0.75], seg: 6, rings: 2, color: mc, colorFn: (p, n) => scalec(mc, 0.75 + 0.35 * clamp01(n[1] * 0.5 + 0.5)) });
  }

  return {
    mesh,
    colliders: [
      { center: [0.2, 1.6, -WALL], size: [14.8, 3.2, 1.05] },                      // back curtain wall
      { center: [-WALL, 1.65, 2.2], size: [1.05, 3.3, 14.6] },                     // left curtain wall
      { center: [WALL, 1.35, 0.0], size: [1.05, 2.7, 19.0] },                     // right curtain wall
      { center: [-6.55, 1.55, WALL], size: [5.75, 3.1, 1.0] },                    // front-left wall
      { center: [6.55, 1.05, WALL], size: [5.75, 2.1, 1.0] },                     // front-right wall
      { center: [TOWER.cx, 5.5, TOWER.cz], size: [2 * TOWER.half, 11.0, 2 * TOWER.half] }, // tower stump
      { center: [-GATE.pierX, 3.15, GATE.cz], size: [2 * GATE.pierHalfX, 6.3, 2 * GATE.halfZ] }, // left gate pier
      { center: [GATE.pierX, 2.65, GATE.cz], size: [2 * GATE.pierHalfX, 5.3, 2 * GATE.halfZ] },  // right gate pier
    ],
  };
}
const st = emitSingle({
  assetId: ID,
  state: 'ruined',
  sceneStem: 'ruined_castle_ruined',
  glbStem: 'ruined_castle_ruined',
  rootName: 'RuinedCastleRuined',
  budget: 30000,
  lodDistance: 60,
  buildFn: buildRuinedCastle,
  generator: 'aether pair c1-faith-a build_ruined_castle',
});
writeMeta(ID, {
  asset_id: ID,
  name: 'Ruined castle (landmark ruin)',
  kind: 'landmark',
  family: 'faith_defence_wave2',
  pair: 'c1-faith-a',
  source_pack: 'custom vertex-colour geometry (no MegaKit parts)',
  units: 'metres, +Y up, +Z = gatehouse / entrance side',
  pivot: 'ground centre of the ~20 x 20 m curtain-wall courtyard',
  door_direction: '+Z',
  footprint: { width: +(st.bounds_max[0] - st.bounds_min[0]).toFixed(2), depth: +(st.bounds_max[2] - st.bounds_min[2]).toFixed(2), note: 'curtain walls at x/z ±9.4 m (0.9 m thick), gatehouse on +Z at z 8.3..10.3, tower stump at back-left (-7.2,-7.2); debris spills slightly beyond walls' },
  region_tag: 'temperate_village',
  material: 'one shared white PBR vertex-colour material (roughness 0.8, metallic 0)',
  landmark: 'landmark',
  silhouette: 'broken walled bailey (~20 m square) with a ragged gatehouse arch, tall ~11 m tower stump at the back-left corner, ragged curtain-wall tops, rubble heaps and charred timbers',
  states: { ruined: st },
  budget_tris_lod0: 30000,
  notes: 'Single ruined state. Gatehouse on +Z (arched passage clear x -1.5..1.5), broken curtain walls on all four sides, tall tower stump back-left, courtyard earth pavement + worn slabs, graded sooty rubble, two grounded slate heaps, charred beams. 8 box colliders on surviving walls/piers/tower; gate passage clear.',
});
