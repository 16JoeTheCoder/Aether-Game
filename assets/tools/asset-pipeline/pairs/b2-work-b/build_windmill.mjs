#!/usr/bin/env node
// build_windmill.mjs - Pair B (Work) Wave 2: WINDMILL - tapering stone tower windmill on a
// 2-course ashlar plinth, octagonal timber gallery at 4.5 m, conical tiled cap with iron finial +
// weather vane, 4 large timber/canvas lattice sails on a front (+Z) hub, arched door +Z, small
// windows, ladder, millstone, grain sacks + barrels.
// Four swap-in-place states: under_construction, intact, damaged, destroyed.
//   node assets/tools/asset-pipeline/pairs/b2-work-b/build_windmill.mjs [--no-lod]
//
// Pivot: ground centre. Sails are static (X pose, 45 deg) and overhang the tower footprint:
//   intact bounds x -3.1..+3.1, z -2.95..+3.05, top 13.1 m (hub at y 10.05, z +2.44).
import {
  P, LOD, ColourMesh, rng, hex, mixc, scalec, clamp01, smooth, vary, pick, lerp, hash3, vadd, vsub, vmul, vnorm, vlerp, eulerBasis,
  DEG, addBox, addBeam, addBlob, addSpike, addTube, addLathe, addStone, addPlank, addSack, addBarrel, addCrate, addGrainMound,
  addRubblePile, addAshMound, addScaffold, addLadder, addLog, addDisc, addGear, addGrounded, addMesh, writeAsset,
} from './lib_work.mjs';

const ASSET_ID = 'windmill';
// ── LAYOUT (metres; pivot on ground at footprint centre; door on +Z) ──────────────────────────
const SIDES = 14;
const Y_BASE = 0.36, WALL_TOP = 8.90;
const R_BASE = 2.30, R_TOP = 1.58;
const GALLERY_Y = 4.56, GALLERY_R = 2.86;
const CAP_Y = 8.98;
const HUB = [0, 10.05, 2.44];
const SAIL_R = 4.35;
const towerR = (y) => R_BASE - (R_BASE - R_TOP) * clamp01((y - Y_BASE) / (WALL_TOP - Y_BASE));
const ringPt = (a, r, y) => [r * Math.sin(a), y, r * Math.cos(a)];

const bx = (mesh, cx, cy, cz, sx, sy, sz, color, bevel = 0.02, rot = null, edge = null) =>
  addBox(mesh, { center: [cx, cy, cz], size: [sx, sy, sz], bevel, color, edgeColor: edge ?? scalec(color, 1.15), basis: rot ? eulerBasis(rot) : undefined });
const beam = (mesh, a, b, w, h, col, up = [0, 1, 0], bevel = 0.016, edge = null) =>
  addBeam(mesh, { from: a, to: b, width: w, height: h, bevel, color: col, edgeColor: edge ?? scalec(col, 1.16), up });
const timber = (rnd, k = 0) => vary(mixc(P.timber, P.timberDark, k), rnd, 0.07);
const charC = (rnd, amt = 0.72) => mixc(vary(P.timberDark, rnd, 0.1), P.char, amt);
// weathered fieldstone palette (warm grey-brown, never chalk white under the studio key)
const FS = [hex('#675d50'), hex('#766b5b'), hex('#837766'), hex('#5b5347'), hex('#6e6659'), hex('#8a7d6b')];
const MOSSC = hex('#5a634b');
const fsStone = (h, variant = 0) => {
  const a = FS[Math.floor(clamp01(h) * (FS.length - 0.001))], b = FS[(Math.floor(clamp01(h) * FS.length) + 2 + variant) % FS.length];
  return mixc(a, b, 0.35);
};
const roofC = (i, b, h) => {
  let c = mixc(P.roofTile, P.roofTileDark, 0.22 + 0.5 * h + 0.1 * (b % 2));
  if (i % 2) c = scalec(c, 0.86);
  if (h > 0.88) c = mixc(c, P.roofMoss, 0.34);
  return c;
};

// ── SHAPE: plinth ring (2 courses of bevelled ashlar blocks over a dark ring core) ────────────
function buildPlinthRing(mesh, rnd, { y0 = 0, courses = 2, ch = 0.18, r = 2.52, darken = 0, skip = null, toppled = false, gap = null } = {}) {
  const N = 16;
  addLathe(mesh, { x: 0, y: y0, z: 0, sides: 14, profile: [[r - 0.22, 0], [r - 0.2, ch * courses]], colFn: (b, i) => vary(mixc(P.mortar, P.stoneDark, 0.35), rnd, 0.05), capTop: true, topCol: P.mortar, capBottom: false });
  for (let course = 0; course < courses; course += 1) {
    const y = y0 + ch * (course + 0.5);
    const off = course % 2 ? 0.5 : 0;
    for (let k = 0; k < N; k += 1) {
      const a = ((k + off) / N) * Math.PI * 2;
      const front = (course % 2 === 0) ? (k === 0) : (k === 0 || k === N - 1); // +Z doorway gap (~1.0 m)
      if (front) continue;
      if (skip && skip(a, course)) continue;
      const w = (2 * Math.PI * r / N) * 1.02;
      const c = mixc(vary(fsStone(rnd(), k), rnd, 0.09), P.stoneDark, 0.3 + rnd() * 0.2);
      const col = mixc(c, P.char, darken * 0.6);
      addBox(mesh, {
        center: [r * Math.sin(a), y + (rnd() - 0.5) * 0.01, r * Math.cos(a)],
        size: [w, ch * 0.94, 0.34 + rnd() * 0.06], bevel: 0.028, color: col, edgeColor: mixc(scalec(FS[3], 1.12), P.char, darken * 0.45),
        basis: eulerBasis([(rnd() - 0.5) * 1.5, a * 180 / Math.PI, (rnd() - 0.5) * 1.5]),
      });
    }
  }
  if (toppled) {
    for (const [tx, tz, ry, rz] of [[2.15, 1.65, 24, 8], [-2.35, -1.3, -18, -10], [1.75, -2.0, 62, 4]]) {
      addBox(mesh, { center: [tx, 0.15, tz], size: [0.76, 0.2, 0.34], bevel: 0.03, color: mixc(vary(P.stone[1], rnd, 0.08), P.char, 0.35), edgeColor: P.stoneDark, basis: eulerBasis([rz, ry, 0]) });
    }
  }
}

// ── SHAPE: tower shell (faceted courses with recessed mortar joints; hole / ragged-top aware) ──
function buildTower(mesh, rnd, { y0 = Y_BASE, yTop = WALL_TOP, hole = null, ragged = 0, darken = 0, seed = 1, courseH = 0.54, rim = false, topTint = null, soot = null } = {}) {
  const maxTop = yTop + ragged;
  const colTop = [];
  for (let i = 0; i < SIDES; i += 1) {
    let t = yTop;
    if (ragged > 0) t = yTop + (hash3(i * 2.7 + seed, 1.3, 4.4) - 0.5) * 2 * ragged;
    colTop.push(Math.max(y0 + 0.5, t));
  }
  const sootC = (col, pos) => {
    if (!soot) return col;
    let c = col;
    for (const s of soot) {
      const d = Math.hypot(pos[0] - s.p[0], pos[1] - s.p[1], pos[2] - s.p[2]);
      const k = (1 - smooth(s.r * 0.25, s.r, d)) * s.k;
      if (k > 0) c = mixc(c, mixc(P.char, P.soot, 0.35), k);
    }
    return c;
  };
  let k = 0;
  for (let ya = y0; ya < maxTop - 0.05; k += 1, ya += courseH) {
    const yb = ya + courseH;
    const jointH = 0.045;
    for (let i = 0; i < SIDES; i += 1) {
      const top = colTop[i];
      if (ya >= top - 0.04) continue;
      const a0 = (i / SIDES) * Math.PI * 2, a1 = ((i + 1) / SIDES) * Math.PI * 2, am = (a0 + a1) / 2;
      const y1 = Math.min(yb - jointH, top);
      if (y1 - ya < 0.05) continue;
      const rA = towerR(ya) + 0.05, rB = towerR(y1) + 0.05;
      const cm = [towerR((ya + y1) / 2) * Math.sin(am), (ya + y1) / 2, towerR((ya + y1) / 2) * Math.cos(am)];
      if (hole && hole(cm, i, k)) continue;
      const h = hash3(i * 1.9 + seed, k * 2.3, 4.7);
      let c = fsStone(hash3(i * 2.1, k * 1.7 + seed, 2.2), k);
      c = mixc(c, P.stoneDark, 0.22 + 0.3 * hash3(i, k * 1.9, seed));
      if (h > 0.76) c = mixc(c, MOSSC, 0.34);
      c = scalec(c, 0.84 + 0.24 * hash3(i + k, seed, 1.1));
      // ground contact AO + banding variation per course
      c = scalec(c, 0.74 + 0.26 * smooth(0.2, 1.7, ya) * (0.94 + 0.06 * (k % 2 ? 1 : 0.8)));
      if (darken > 0) c = mixc(c, P.char, darken * 0.7);
      c = sootC(c, cm);
      mesh.quad(ringPt(a0, rA, ya), ringPt(a1, rA, ya), ringPt(a1, rB, y1), ringPt(a0, rB, y1), c);
      // recessed dark mortar joint at the top of the course (only if the column continues)
      if (y1 >= yb - jointH - 1e-6 && top > yb + 0.02) {
        const rJ = towerR(yb) - 0.02;
        const cmJ = [rJ * Math.sin(am), yb - 0.01, rJ * Math.cos(am)];
        if (!(hole && hole(cmJ, i, k + 1))) {
          const jc = sootC(mixc(P.mortar, P.stoneDark, 0.4), cmJ);
          mesh.quad(ringPt(a0, rJ, y1), ringPt(a1, rJ, y1), ringPt(a1, rJ, yb), ringPt(a0, rJ, yb), jc);
        }
      }
      // ragged top rim (wall thickness read)
      if (top < yb + 0.02 && y1 >= top - 1e-6) {
        const rO = towerR(top) + 0.05, rI = towerR(top) - 0.27;
        const tc = topTint ? topTint(i) : mixc(mixc(FS[3], P.stoneDark, 0.5), P.char, 0.35 + darken * 0.35);
        mesh.quad(ringPt(a0, rO, top), ringPt(a1, rO, top), ringPt(a1, rI, top), ringPt(a0, rI, top), tc);
        // inner lip so the stump reads as a thick wall
        mesh.quad(ringPt(a1, rI, top - 0.34), ringPt(a0, rI, top - 0.34), ringPt(a0, rI, top), ringPt(a1, rI, top), scalec(tc, 0.55));
      }
    }
  }
  // sparse protruding ashlar blocks for close-up masonry relief
  if (!LOD.simple) {
    const nAcc = ragged > 0 ? 8 : 22;
    for (let j = 0; j < nAcc; j += 1) {
      const yy = y0 + 0.45 + hash3(j * 3.1 + seed, 1.7, 8.2) * (yTop - y0 - 1.0);
      const i = Math.floor(hash3(j * 1.3 + seed, 5.1, 2.2) * SIDES);
      if (yy > colTop[i] - 0.35) continue;
      const am = ((i + 0.5) / SIDES) * Math.PI * 2, rr = towerR(yy) + 0.085;
      const cm = [rr * Math.sin(am), yy, rr * Math.cos(am)];
      if (hole && hole(cm, i, Math.round((yy - y0) / courseH))) continue;
      addBox(mesh, {
        x: 0, ...{},
        center: cm, size: [0.30 + 0.18 * hash3(j, 2.2, 3.3), 0.3, 0.15], bevel: 0.03,
        color: sootC(mixc(vary(fsStone(rnd(), j), rnd, 0.08), P.stoneDark, 0.28 + darken * 0.5), cm),
        edgeColor: scalec(FS[2], 1.06), basis: eulerBasis([(rnd() - 0.5) * 3, am * 180 / Math.PI, (rnd() - 0.5) * 3]),
      });
    }
  }
  void rim;
}
/** Dark interior liner (visible through holes / door and above ragged stump tops). */
function buildLiner(mesh, rnd, { y0 = Y_BASE, y1 = WALL_TOP, darken = 0 } = {}) {
  const prof = [];
  const n = 5;
  for (let k = 0; k <= n; k += 1) { const y = lerp(y0, y1, k / n); prof.push([towerR(y) - 0.24, y - y0]); }
  addLathe(mesh, {
    x: 0, y: y0, z: 0, sides: 12, profile: prof, capTop: false, capBottom: false,
    colFn: (b, i) => vary(mixc(mixc(P.char, P.soot, 0.4), P.stoneDark, 0.25 + darken * 0.2), rnd, 0.08),
  });
}

// ── SHAPE: octagonal timber gallery around the tower at GALLERY_Y ──────────────────────────────
function buildGallery(mesh, rnd, { broken = [], charred = 0, drop = [] } = {}) {
  const Rg = GALLERY_R, oct = Math.PI / 4, ap = Math.cos(oct / 2);
  const wood = () => mixc(timber(rnd, 0.12), P.char, charred * 0.72);
  const plankC = () => scalec(mixc(mixc(vary(rnd() < 0.55 ? P.plank : P.plankPale, rnd, 0.08), P.timberGrey, 0.42), P.char, charred * 0.7), 0.88);
  const yDeck = GALLERY_Y + 0.015;
  for (let k = 0; k < 8; k += 1) {
    const a = k * oct, am = a + oct / 2;
    if (broken.includes(k)) continue;
    // radial joist under each corner post
    beam(mesh, [Math.sin(a) * 1.88, GALLERY_Y - 0.16, Math.cos(a) * 1.88], [Math.sin(a) * 2.9, GALLERY_Y - 0.16, Math.cos(a) * 2.9], 0.1, 0.12, wood(), [0, 1, 0], 0);
    // deck plank (tangential, trapezoid approximated by a box spanning the octagon side)
    const rc = 2.35;
    bx(mesh, Math.sin(am) * rc, yDeck, Math.cos(am) * rc, 2.26, 0.06, 1.0, plankC(), 0.014, [0, am * 180 / Math.PI, 0]);
    // outer fascia board on the rim
    bx(mesh, Math.sin(am) * (Rg + 0.02), GALLERY_Y - 0.07, Math.cos(am) * (Rg + 0.02), 2.16, 0.16, 0.075, wood(), 0.014, [0, am * 180 / Math.PI, 0]);
    // knee bracket from tower wall up to the rim
    beam(mesh, [Math.sin(a + oct * 0.25) * (towerR(GALLERY_Y - 0.6) + 0.06), GALLERY_Y - 0.72, Math.cos(a + oct * 0.25) * (towerR(GALLERY_Y - 0.6) + 0.06)], [Math.sin(a + oct * 0.25) * (Rg - 0.08), GALLERY_Y - 0.19, Math.cos(a + oct * 0.25) * (Rg - 0.08)], 0.08, 0.1, wood(), [0, 0, 1], 0);
  }
  // corner posts + pyramid caps + rails between them
  for (let k = 0; k < 8; k += 1) {
    const a = k * oct;
    const px = Math.sin(a) * (Rg - 0.04), pz = Math.cos(a) * (Rg - 0.04);
    if (!broken.includes(k) && !drop.includes(k)) {
      bx(mesh, px, GALLERY_Y + 0.47, pz, 0.1, 0.9, 0.1, wood(), 0.018);
      addSpike(mesh, { at: [px, GALLERY_Y + 0.92, pz], dir: [0, 1, 0], len: 0.12, r: 0.085, sides: 4, color: mixc(P.timberDark, P.char, charred * 0.6), phase: Math.PI / 4 });
    }
    const k2 = (k + 1) % 8, a2 = k2 * oct, am = (a + a2) / 2;
    if (broken.includes(k) || broken.includes(k2) || drop.includes(k)) continue;
    for (const [ry, rw] of [[GALLERY_Y + 0.84, 0.075], [GALLERY_Y + 0.45, 0.06]]) {
      bx(mesh, Math.sin(am) * (Rg - 0.04), ry, Math.cos(am) * (Rg - 0.04), 2.16, rw, 0.07, wood(), 0.012, [0, am * 180 / Math.PI, 0]);
    }
    // mid baluster
    bx(mesh, Math.sin(am) * (Rg - 0.04), GALLERY_Y + 0.46, Math.cos(am) * (Rg - 0.04), 0.055, 0.78, 0.055, wood(), 0);
  }
  void ap;
}

// ── SHAPE: conical tiled cap + windshaft housing + hub + finial / weathervane ────────────────────
const CAP_PROFILE = [[2.14, 0], [2.0, 0.22], [1.74, 0.62], [1.38, 1.06], [0.94, 1.48], [0.46, 1.86], [0.06, 2.12]];
function buildCap(mesh, rnd, { y0 = CAP_Y, hole = null, scorch = null, charred = 0, capChunk = null, hub = true, finial = true, ribMode = false } = {}) {
  const sides = LOD.simple ? 8 : 14;
  const sootC = (col, pos) => {
    if (!scorch) return col;
    let c = col;
    for (const s of scorch) {
      const d = Math.hypot(pos[0] - s.p[0], pos[1] - s.p[1], pos[2] - s.p[2]);
      const k = (1 - smooth(s.r * 0.25, s.r, d)) * s.k;
      if (k > 0) c = mixc(c, mixc(P.char, P.soot, 0.3), k);
    }
    return c;
  };
  const prof = capChunk ? capChunk.prof || CAP_PROFILE : CAP_PROFILE;
  const sideRange = capChunk ? capChunk.sides : null;
  for (let b = 0; b + 1 < prof.length; b += 1) {
    const [rA, hA] = prof[b], [rB, hB] = prof[b + 1];
    for (let i = 0; i < sides; i += 1) {
      if (sideRange && (i < sideRange[0] || i >= sideRange[1])) continue;
      const a0 = (i / sides) * Math.PI * 2, a1 = ((i + 1) / sides) * Math.PI * 2, am = (a0 + a1) / 2;
      const rm = (rA + rB) / 2, cy = y0 + (hA + hB) / 2;
      const cm = [rm * Math.sin(am), cy, rm * Math.cos(am)];
      if (hole && hole(cm, i, b)) continue;
      const h = hash3(i * 1.7, b * 2.3 + 0.4, 5.1);
      let c = capChunk && capChunk.col ? capChunk.col(i, b, h) : roofC(i, b, h);
      if (charred > 0) c = mixc(c, P.charMid, charred * 0.6);
      c = sootC(c, cm);
      mesh.quad(ringPt(a0, rA, y0 + hA), ringPt(a1, rA, y0 + hA), ringPt(a1, rB, y0 + hB), ringPt(a0, rB, y0 + hB), c);
    }
  }
  if (capChunk) {
    // inner shell (visible from the broken side) + ragged rim thickness
    for (let b = 0; b + 1 < prof.length; b += 1) {
      const [rA, hA] = prof[b], [rB, hB] = prof[b + 1];
      for (let i = sideRange[0]; i < sideRange[1]; i += 1) {
        const a0 = (i / sides) * Math.PI * 2, a1 = ((i + 1) / sides) * Math.PI * 2;
        const c = mixc(P.charMid, P.timberDark, 0.35 + 0.3 * hash3(i, b, 2.2));
        mesh.quad(ringPt(a1, rA - 0.07, y0 + hA), ringPt(a0, rA - 0.07, y0 + hA), ringPt(a0, rB - 0.07, y0 + hB), ringPt(a1, rB - 0.07, y0 + hB), c);
      }
    }
    return;
  }
  if (ribMode) {
    // roof skeleton only: 9 cap ribs from apex down to eave ring + purlin rings
    for (let k = 0; k < 9; k += 1) {
      const a = (k / 9) * Math.PI * 2;
      const pts = CAP_PROFILE.map(([r, h]) => [r * Math.sin(a), y0 + h, r * Math.cos(a)]);
      for (let j = 0; j + 1 < pts.length; j += 1) beam(mesh, pts[j], pts[j + 1], 0.085, 0.1, charred > 0.3 ? charC(rnd, 0.6) : timber(rnd, 0.2), [0, 1, 0], 0.014);
    }
    for (const b of [1, 3]) {
      const [rr, hh] = CAP_PROFILE[b];
      for (let i = 0; i < 9; i += 1) {
        const a0 = (i / 9) * Math.PI * 2, a1 = ((i + 1) / 9) * Math.PI * 2;
        beam(mesh, [rr * Math.sin(a0), y0 + hh + 0.06, rr * Math.cos(a0)], [rr * Math.sin(a1), y0 + hh + 0.06, rr * Math.cos(a1)], 0.07, 0.08, timber(rnd, 0.25), [0, 1, 0], 0.012);
      }
    }
    return;
  }
  // protruding tile-course ledges at the profile breaks
  if (!LOD.simple) for (const b of [1, 2, 3, 4]) {
    const [rr, hh] = CAP_PROFILE[b];
    addLathe(mesh, {
      x: 0, y: y0 + hh - 0.045, z: 0, sides: 14,
      profile: [[rr + 0.035, 0], [rr + 0.025, 0.06], [rr - 0.045, 0.085]], capTop: false, capBottom: false,
      colFn: (band, i) => mixc(roofC(i, b, 0.45), P.roofTileDark, 0.35),
    });
  }
  // eave ring (overhanging timber ring beam with dark underside)
  addLathe(mesh, {
    x: 0, y: y0 - 0.17, z: 0, sides: 12, profile: [[2.02, 0], [2.1, 0.05], [2.08, 0.2], [1.95, 0.24]],
    colFn: (b, i) => vary(mixc(P.timberDark, P.timber, 0.25 + 0.3 * hash3(i, b, 3.1)), rnd, 0.07),
    capBottom: true, bottomCol: mixc(P.timberDeep, P.char, charred * 0.7), capTop: true, topCol: P.timberDark,
  });
  // corbel brackets under the eave
  if (!LOD.simple) for (let k = 0; k < 8; k += 1) {
    const a = (k / 8) * Math.PI * 2 + 0.2;
    addBox(mesh, { center: [Math.sin(a) * 1.86, y0 - 0.34, Math.cos(a) * 1.86], size: [0.16, 0.34, 0.42], bevel: 0.025, color: timber(rnd, 0.3), basis: eulerBasis([0, a * 180 / Math.PI, 0]) });
  }
  // apex collar + finial + weathervane
  addLathe(mesh, { x: 0, y: y0 + 2.06, z: 0, sides: 8, profile: [[0.2, 0], [0.17, 0.1], [0.09, 0.2], [0.05, 0.3]], colFn: () => P.iron, capBottom: false });
  if (finial) {
    addSpike(mesh, { at: [0, y0 + 2.32, 0], dir: [0, 1, 0], len: 0.82, r: 0.045, sides: 5, color: P.iron, tipColor: P.ironLight });
    // weathervane: arrow shaft along X + flat arrowhead + tail fin + N-S crossbar
    const vy = y0 + 2.86;
    bx(mesh, 0, vy, 0, 1.36, 0.04, 0.04, P.iron, 0.008);
    addBox(mesh, { center: [0.78, vy, 0], size: [0.26, 0.2, 0.035], bevel: 0.005, color: P.ironLight, basis: eulerBasis([0, 0, 0]) });
    addBox(mesh, { center: [-0.68, vy + 0.04, 0], size: [0.3, 0.24, 0.03], bevel: 0.004, color: P.iron });
    bx(mesh, 0, vy - 0.04, 0, 0.045, 0.05, 0.56, P.iron, 0.006);
    addSpike(mesh, { at: [-0.9, vy, 0], dir: [-1, 0, 0], len: 0.14, r: 0.06, sides: 4, color: P.ironLight });
    addSpike(mesh, { at: [0.98, vy, 0], dir: [1, 0, 0], len: 0.2, r: 0.085, sides: 4, color: P.ironLight });
  }
  if (hub) buildHub(mesh, rnd, { charred });
}
/** Windshaft housing through the +Z side of the cap, iron bearing plate, sail hub. */
function buildHub(mesh, rnd, { charred = 0, y = HUB[1], axLen = 1.1, withHub = true } = {}) {
  const wood = () => mixc(vary(P.timberDark, rnd, 0.06), P.char, charred * 0.7);
  // housing nose from inside the cap out to the bearing plate
  beam(mesh, [0, y, 1.05], [0, y, 2.16], 0.44, 0.44, wood(), [0, 1, 0], 0.03);
  bx(mesh, 0, y, 1.62, 0.52, 0.52, 0.075, mixc(P.iron, P.ironRust, 0.4), 0.012);
  bx(mesh, 0, y, 2.16, 0.66, 0.66, 0.075, mixc(P.iron, P.ironLight, 0.25), 0.016);
  // 4 iron bolts on the bearing plate
  for (const [dx, dy] of [[-0.24, -0.24], [0.24, -0.24], [-0.24, 0.24], [0.24, 0.24]]) bx(mesh, dx, y + dy, 2.21, 0.075, 0.075, 0.05, P.ironLight, 0);
  if (withHub) {
    addDisc(mesh, {
      x: 0, y, z: HUB[2], R: 0.36, thick: 0.3, axis: 'z', sides: 10,
      faceColFn: (i) => vary(i % 2 ? P.timber : P.timberDark, rnd, 0.08), rimCol: P.iron, hubR: 0.17, hubCol: mixc(P.iron, P.ironLight, 0.3), hubThick: 0.06,
    });
    addSpike(mesh, { at: [0, y, HUB[2] + 0.15], dir: [0, 0, 1], len: 0.3, r: 0.15, sides: 6, color: P.iron, tipColor: P.ironLight });
    void axLen;
  }
}

// ── SHAPE: lattice sails (local sub-mesh: hub at origin, arm along +X, lattice toward +Y) ───────
function makeSailSub(rnd, { cloth = true, torn = [], brokenAt = 0, charred = 0, center = false, scale = 1, stockOnly = false, skipStock = false } = {}) {
  const sub = new ColourMesh();
  const L = brokenAt > 0 ? brokenAt : SAIL_R;
  const wc = () => mixc(vary(rnd() < 0.5 ? P.timberLight : P.timber, rnd, 0.08), P.char, charred * 0.65);
  const wd = () => mixc(vary(P.timber, rnd, 0.08), P.char, charred * 0.7);
  const bend = (p) => [p[0] * scale, p[1] * scale, p[2] * scale];
  void bend;
  // main stock
  const r0 = 0.30;
  if (!skipStock) beam(sub, [r0, 0, 0], [L, 0, 0], 0.135, 0.155, wc(), [0, 1, 0], 0.02);
  if (brokenAt > 0) {
    // splintered broken end + bent hanging stub-brace
    addSpike(sub, { at: [L, 0, 0], dir: [1, 0.3, 0.1], len: 0.32, r: 0.075, sides: 5, color: mixc(P.timberDark, P.char, 0.5) });
  }
  if (stockOnly) return sub;
  // lattice: two longitudinal rails + cross rungs + 2 diagonals
  const rA = 1.38, rB = brokenAt > 0 ? 1.95 : 4.24;
  for (const vOff of [0.14, 1.06]) beam(sub, [rA, vOff, 0], [rB, vOff, 0], 0.062, 0.075, wc(), [0, 0, 1], 0.012);
  const rungs = brokenAt > 0 ? 2 : (LOD.simple ? 3 : 6);
  for (let k = 0; k < rungs; k += 1) {
    const x = rA + (k / Math.max(1, rungs - 1)) * (rB - rA);
    beam(sub, [x, 0.08, 0.005], [x, 1.12, 0.005], 0.055, 0.062, wc(), [0, 0, 1], 0);
  }
  if (!LOD.simple) {
    beam(sub, [rA + 0.05, 0.18, 0.012], [rA + 1.38, 1.02, 0.012], 0.045, 0.05, wd(), [0, 0, 1], 0);
    if (brokenAt <= 0) beam(sub, [rA + 1.48, 1.02, 0.012], [rB - 0.05, 0.18, 0.012], 0.045, 0.05, wd(), [0, 0, 1], 0);
  }
  if (cloth) {
    const bays = brokenAt > 0 ? 1 : (LOD.simple ? 2 : 5);
    const nx0 = rA + 0.08, nx1 = Math.min(rB - 0.06, 4.18);
    for (let k = 0; k < bays; k += 1) {
      if (torn.includes(k)) continue;
      const xa = lerp(nx0, nx1, k / bays), xb = lerp(nx0, nx1, (k + 1) / bays);
      const ya = 0.18, yb = 1.02;
      const sag = 0.028 * Math.sin((k + 0.5) / bays * Math.PI) + 0.02 * hash3(k * 2.3, 1.1, 4.2);
      const h = hash3(k * 1.9, 2.7, 1.3);
      let c = mixc(P.canvasDirty, P.canvasShade, 0.3 + 0.5 * h);
      c = mixc(c, P.canvas, 0.05 + 0.1 * hash3(k, 3.3, 2.1));
      c = scalec(c, 0.86 + 0.08 * hash3(k, 7.1, 2.9));
      if (charred > 0) c = mixc(c, P.charMid, charred * 0.55 + 0.12 * h);
      if (k === 2 && h > 0.35) c = mixc(c, P.clothRed, 0.34); // sewn patch
      if (k === 4 && h < 0.4) c = mixc(c, P.burlap, 0.35); // patched burlap bay
      const t = 0.014;
      const p = [[xa, ya, t], [xb, ya, t], [xb, yb, t - sag * 0.4], [xa, yb, t - sag * 0.4]];
      const q = [[xa, ya, -t], [xb, ya, -t], [xb, yb, -t - sag * 0.4], [xa, yb, -t - sag * 0.4]];
      sub.quad(p[0], p[1], p[2], p[3], c);
      sub.quad(q[1], q[0], q[3], q[2], scalec(c, 0.74));
      // hem strips on outer rail edge
      sub.quad([xb, ya, -t], [xb, ya, t], [xb, yb, t], [xb, yb, -t], scalec(c, 0.6));
    }
  }
  if (center) {
    const cx = brokenAt > 0 ? 1.1 : 2.32, cy = 0.56;
    sub.tris = sub.tris.map((t) => ({ v: t.v.map((p) => [p[0] - cx, p[1] - cy, p[2]]), n: t.n, c: t.c }));
  }
  return sub;
}
function buildSail(mesh, rnd, { ang, hub = HUB, ...opts }) {
  const sub = makeSailSub(rnd, opts);
  const a = ang * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
  addMesh(mesh, sub, (p) => [hub[0] + p[0] * ca - p[1] * sa, hub[1] + p[0] * sa + p[1] * ca, hub[2] + p[2]]);
}

// ── SHAPE: small windows (dark recess, timber frame, stone sill) ───────────────────────────────
function buildWindow(mesh, rnd, { ang, y, w = 0.5, h = 0.64, charred = 0, shutters = false }) {
  const a = ang * DEG, r = towerR(y) + 0.05;
  const cx = r * Math.sin(a), cz = r * Math.cos(a);
  const B = eulerBasis([0, ang, 0]);
  const at = (lx, ly, lz) => [cx + B[0][0] * lx + B[0][1] * ly + B[0][2] * lz, y + B[1][0] * lx + B[1][1] * ly + B[1][2] * lz, cz + B[2][0] * lx + B[2][1] * ly + B[2][2] * lz];
  const wood = () => mixc(timber(rnd, 0.15), P.char, charred * 0.65);
  addBox(mesh, { center: at(0, 0, 0.012), size: [w, h, 0.07], bevel: 0.008, color: mixc(P.soot, P.glass, 0.3), basis: B });
  for (const sx of [-1, 1]) addBox(mesh, { center: at(sx * (w / 2 + 0.045), 0, 0.07), size: [0.09, h + 0.16, 0.13], bevel: 0.016, color: wood(), basis: B });
  addBox(mesh, { center: at(0, h / 2 + 0.045, 0.075), size: [w + 0.34, 0.09, 0.15], bevel: 0.014, color: wood(), basis: B });
  addBox(mesh, { center: at(0, -h / 2 - 0.055, 0.09), size: [w + 0.36, 0.1, 0.22], bevel: 0.022, color: mixc(vary(P.stone[2], rnd, 0.06), P.char, charred * 0.4), edgeColor: P.stone[0], basis: B });
  if (!LOD.simple) {
    addBox(mesh, { center: at(0, 0, 0.065), size: [0.045, h, 0.055], bevel: 0.008, color: wood(), basis: B });
    addBox(mesh, { center: at(0, 0.02, 0.065), size: [w, 0.045, 0.055], bevel: 0.008, color: wood(), basis: B });
    if (shutters) for (const sx of [-1, 1]) {
      addBox(mesh, { center: at(sx * (w / 2 + 0.25), 0, 0.07), size: [0.34, h + 0.04, 0.045], bevel: 0.014, color: mixc(vary(P.plankRed, rnd, 0.08), P.char, charred * 0.5), basis: B });
      for (const ly of [-h * 0.28, h * 0.28]) addBox(mesh, { center: at(sx * (w / 2 + 0.25), ly, 0.1), size: [0.32, 0.055, 0.025], bevel: 0, color: P.iron, basis: B });
    }
  }
}

// ── SHAPE: arched door + stone surround + steps ────────────────────────────────────────────────
function makeDoorSub(rnd, { charred = 0, hinge = false } = {}) {
  const sub = new ColourMesh();
  const cx = hinge ? 0.48 : 0, cy = hinge ? 0 : 0; // leaf spans x -0.48..+0.48 (hinge at -0.48), y 0..1.95
  const y0 = hinge ? 0 : 0;
  const plankW = 0.24;
  for (let k = 0; k < 4; k += 1) {
    const x = -0.48 + 0.12 + k * plankW;
    let c = vary(k % 2 ? P.timber : P.plankRed, rnd, 0.08);
    c = mixc(c, P.timberDark, 0.25 + 0.2 * hash3(k, 2.1, 1.7));
    if (charred > 0) c = mixc(c, P.char, charred * 0.6);
    addBox(sub, { center: [cx + x, cy + y0 + 0.98, 0], size: [plankW - 0.014, 1.95, 0.065], bevel: 0.012, color: c, edgeColor: scalec(c, 1.18) });
    // pointed/arched top cut: add a small tapered block on inner planks
    if (k > 0 && k < 3) addBox(sub, { center: [cx + x, cy + y0 + 2.02, 0], size: [plankW - 0.02, 0.14, 0.06], bevel: 0.01, color: scalec(c, 0.94) });
  }
  // iron strap hinges + studs
  for (const hy of [0.42, 1.02, 1.62]) {
    let c = mixc(P.iron, P.ironRust, 0.35 + 0.2 * rnd());
    if (charred > 0) c = mixc(c, P.soot, charred * 0.5);
    addBox(sub, { center: [cx - 0.02, cy + y0 + hy, 0.048], size: [0.86, 0.085, 0.03], bevel: 0.008, color: c, edgeColor: P.ironLight });
    for (const dx of [-0.34, -0.1, 0.14, 0.34]) addBox(sub, { center: [cx - 0.02 + dx, cy + y0 + hy, 0.066], size: [0.05, 0.05, 0.022], bevel: 0, color: P.ironLight });
  }
  // ring pull handle
  const hx = cx + 0.3, hy = cy + y0 + 1.16;
  addSpike(sub, { at: [hx, hy, 0.04], dir: [0, 0, 1], len: 0.06, r: 0.045, sides: 6, color: P.iron });
  const pts = [];
  for (let k = 0; k <= 8; k += 1) { const a = (k / 8) * Math.PI * 2; pts.push([hx + Math.cos(a) * 0.085, hy - 0.085 + Math.sin(a) * 0.085, 0.09]); }
  addTube(sub, { points: pts, radii: 0.018, sides: 4, color: P.ironLight, cap: false });
  return sub;
}
function buildDoorway(mesh, rnd, { openAng = 0, fallen = false, charred = 0, withLeaf = true, frame = true, ruined = false } = {}) {
  const zW = towerR(1.2) + 0.04; // wall surface at door height
  const y0 = ruined ? 0.3 : 0.22;
  if (frame && ruined) {
    const sc = (k) => mixc(vary(FS[k % FS.length], rnd, 0.08), P.char, 0.55);
    // one jamb survives to the arch, the other snapped below it; lintel has dropped askew
    addBox(mesh, { center: [-0.62, y0 + 0.92, zW + 0.05], size: [0.26, 1.72, 0.36], bevel: 0.03, color: sc(1), edgeColor: FS[3] });
    addSpike(mesh, { at: [-0.62, y0 + 1.78, zW + 0.05], dir: [0.1, 1, 0], len: 0.16, r: 0.11, sides: 4, color: mixc(P.stoneDark, P.char, 0.5) });
    addBox(mesh, { center: [0.64, y0 + 0.62, zW + 0.05], size: [0.26, 1.14, 0.36], bevel: 0.03, color: sc(3), edgeColor: FS[3], basis: eulerBasis([0, 0, 4]) });
    addBox(mesh, { center: [0.15, y0 + 1.5, zW + 0.12], size: [0.74, 0.28, 0.36], bevel: 0.03, color: sc(0), edgeColor: FS[2], basis: eulerBasis([0, 6, -19]) });
    addBox(mesh, { center: [-0.4, 0.16, zW + 0.42], size: [0.6, 0.26, 0.4], bevel: 0.03, color: sc(4), edgeColor: FS[3], basis: eulerBasis([8, 10, -6]) });
  } else if (frame) {
    const sc = (k) => mixc(vary(P.stone[k % P.stone.length], rnd, 0.08), P.char, charred * 0.5);
    // jambs + 3-stone arch + keystone
    for (const sx of [-1, 1]) addBox(mesh, { center: [sx * 0.62, y0 + 1.02, zW + 0.05], size: [0.26, 2.04, 0.36], bevel: 0.03, color: sc(sx > 0 ? 1 : 3), edgeColor: P.stone[2] });
    addBox(mesh, { center: [0, y0 + 2.16, zW + 0.07], size: [0.74, 0.3, 0.4], bevel: 0.032, color: sc(0), edgeColor: P.stone[2] });
    for (const sx of [-1, 1]) addBox(mesh, { center: [sx * 0.56, y0 + 2.05, zW + 0.06], size: [0.32, 0.2, 0.36], bevel: 0.026, color: sc(2 + (sx > 0 ? 1 : 0)), edgeColor: P.stone[1], basis: eulerBasis([0, 0, sx * -18]) });
    addBox(mesh, { center: [0, y0 + 2.34, zW + 0.1], size: [0.3, 0.34, 0.4], bevel: 0.03, color: sc(4), edgeColor: P.stone[2] });
  }
  // dark recess behind the leaf
  addBox(mesh, { center: [0, y0 + 0.98, zW - 0.03], size: [0.94, 1.96, 0.06], bevel: 0, color: mixc(P.soot, P.char, 0.4) });
  // threshold step + lower step
  bx(mesh, 0, 0.10, zW + 0.34, 1.42, 0.2, 0.64, mixc(vary(P.stone[3], rnd, 0.06), P.char, charred * 0.4), 0.03, null, P.stone[0]);
  bx(mesh, 0, 0.05, zW + 0.78, 1.66, 0.1, 0.5, mixc(vary(P.stone[1], rnd, 0.06), P.char, charred * 0.35), 0.025, null, P.stone[0]);
  if (withLeaf) {
    const sub = makeDoorSub(rnd, { charred, hinge: true });
    const hx = -0.48, hz = zW + 0.085, hy = y0 + 0.03;
    if (fallen) {
      // charred door leaf lying flat on the ground in front of the tower
      const subC = makeDoorSub(rnd, { charred: 0.68, hinge: false });
      addGrounded(mesh, subC, { minY: 0.055, x: -0.35, z: 3.0, rot: [88, 82, 2] });
    } else {
      const a = -openAng * DEG, ca = Math.cos(a), sa = Math.sin(a);
      addMesh(mesh, sub, (p) => [hx + p[0] * ca + p[2] * sa, hy + p[1], hz - p[0] * sa + p[2] * ca]);
    }
  }
  void bx; void beam; void timber;
}

// ── SHAPE: millstones, props, scaffold ─────────────────────────────────────────────────────────
function buildMillstone(mesh, rnd, { x = -1.95, z = 2.25, y = 0.115, R = 0.42, thick = 0.14, axis = 'y', tilt = 0, darken = 0 } = {}) {
  addDisc(mesh, {
    x, y, z, R, thick, axis, sides: 12,
    faceColFn: (i) => mixc(vary(i % 2 ? P.stone[0] : P.stone[2], rnd, 0.07), P.char, darken * 0.5),
    rimColFn: (i) => mixc(vary(P.stone[3], rnd, 0.06), P.char, darken * 0.5),
    hubR: 0.075, hubCol: mixc(P.charMid, P.iron, 0.4),
  });
  if (!LOD.simple) {
    // radial grooves on the upper face (4 dark wedges) + timber pallet under the lying stone
    addBox(mesh, { center: [x, y - thick / 2 - 0.02, z], size: [0.9, 0.05, 0.16], bevel: 0.012, color: vary(P.timberDark, rnd, 0.08), basis: eulerBasis([0, 12, 0]) });
    addBox(mesh, { center: [x, y - thick / 2 - 0.02, z], size: [0.9, 0.05, 0.16], bevel: 0.012, color: vary(P.timberDark, rnd, 0.08), basis: eulerBasis([0, -8, 0]) });
  }
  void tilt;
}
function buildBaseProps(mesh, rnd, { full = true, darken = 0, spilled = false } = {}) {
  // pallet with millstones front-left
  buildMillstone(mesh, rnd, { x: -1.95, z: 2.2, y: 0.2, R: 0.42, thick: 0.15, axis: 'y', darken });
  if (full) {
    // second millstone leaning upright against the tower base (front-left of the door)
    addDisc(mesh, { x: -1.32, y: 0.44, z: 2.02, R: 0.38, thick: 0.12, axis: 'z', sides: 12, faceColFn: (i) => mixc(vary(i % 2 ? P.stone[1] : P.stone[3], rnd, 0.07), P.char, darken * 0.5), rimCol: P.stoneDark, hubR: 0.07, hubCol: P.charMid });
    addBox(mesh, { center: [-1.32, 0.44, 1.9], size: [0.16, 0.7, 0.16], bevel: 0.02, color: P.timberDark, basis: eulerBasis([12, 0, 0]) });
  }
  // grain sacks + barrels front-right (right of the doorway)
  addSack(mesh, rnd, { x: 1.42, y: 0, z: 2.1, s: 0.95, rotY: 14, darken });
  addSack(mesh, rnd, { x: 1.95, y: 0, z: 2.3, s: 0.9, rotY: -18, darken, color: P.burlapLight });
  addSack(mesh, rnd, { x: 1.68, y: 0.72, z: 2.26, s: 0.82, rotY: 32, lying: true, darken });
  if (full) {
    addSack(mesh, rnd, { x: 1.78, y: 0, z: 1.72, s: 0.86, rotY: 70, lying: true, darken, color: P.burlap });
    addBarrel(mesh, rnd, 2.5, 1.55, { r: 0.3, h: 0.76, rot: 0.4, stave: mixc(P.timber, P.char, darken * 0.5) });
    addBarrel(mesh, rnd, 2.45, 2.18, { r: 0.27, h: 0.68, rot: 1.1, stave: mixc(P.timberDark, P.char, darken * 0.4) });
    addCrate(mesh, rnd, { x: 1.15, y: 0, z: 2.62, w: 0.56, h: 0.5, d: 0.5, rotY: -12, darken });
  }
  if (spilled || full) {
    addGrainMound(mesh, rnd, { cx: 1.72, cz: 2.72, rx: 0.34, rz: 0.2, h: 0.09, y0: 0 });
    addGrainMound(mesh, rnd, { cx: 2.05, cz: 2.55, rx: 0.16, rz: 0.12, h: 0.045, y0: 0.002 });
  }
}
function buildScaffoldSide(mesh, rnd, { x0 = 2.62, zs = [-1.55, -0.5, 0.55, 1.6], top = 5.6, lifts = [1.75, 3.4, 5.05], deckLift = 1, planks = true } = {}) {
  const sc = () => vary(P.plankPale, rnd, 0.08);
  for (const z of zs) {
    bx(mesh, x0, top / 2, z, 0.085, top, 0.085, sc(), 0.014);
    bx(mesh, x0 + 0.82, top / 2, z, 0.085, top, 0.085, sc(), 0.014);
  }
  for (const y of lifts) {
    for (const dx of [0, 0.82]) beam(mesh, [x0 + dx, y, zs[0] - 0.12], [x0 + dx, y, zs.at(-1) + 0.12], 0.06, 0.095, sc(), [0, 1, 0], 0.012);
    for (const z of zs) beam(mesh, [x0 - 0.1, y + 0.05, z], [x0 + 0.92, y + 0.05, z], 0.055, 0.08, sc(), [0, 1, 0], 0.01);
  }
  if (planks) {
    const y = lifts[deckLift] + 0.1;
    for (let z = zs[0] + 0.15; z < zs.at(-1); z += 0.44) addPlank(mesh, rnd, { x: x0 + 0.41, y, z: z + 0.17, len: 0.9, wid: 0.42, thick: 0.045, axis: 'x', color: P.plankPale });
  }
  for (let i = 0; i + 1 < zs.length; i += 1) {
    beam(mesh, [x0, 0.25, zs[i]], [x0, lifts[0], zs[i + 1]], 0.05, 0.085, sc(), [0, 0, 1], 0.012);
    beam(mesh, [x0 + 0.82, lifts[0], zs[i]], [x0 + 0.82, lifts[1], zs[i + 1]], 0.05, 0.085, sc(), [0, 0, 1], 0.012);
  }
}

// ── STATES ──────────────────────────────────────────────────────────────────────────────────────
function buildIntact() {
  const mesh = new ColourMesh(); const rnd = rng(4401);
  buildPlinthRing(mesh, rnd, {});
  buildLiner(mesh, rnd, {});
  buildTower(mesh, rnd, {});
  buildDoorway(mesh, rnd, {});
  buildWindow(mesh, rnd, { ang: 46, y: 3.15, shutters: true });
  buildWindow(mesh, rnd, { ang: -58, y: 6.45, w: 0.44, h: 0.56 });
  buildWindow(mesh, rnd, { ang: 150, y: 6.6, w: 0.44, h: 0.56, shutters: true });
  buildWindow(mesh, rnd, { ang: 92, y: 7.25, w: 0.42, h: 0.52 });
  buildGallery(mesh, rnd, {});
  buildCap(mesh, rnd, {});
  for (const [i, ang] of [45, 135, 225, 315].entries()) {
    buildSail(mesh, rnd, { ang, cloth: true, torn: i === 1 ? [3] : [] });
  }
  buildBaseProps(mesh, rnd, { full: true });
  addLadder(mesh, rnd, { from: [2.62, 0.03, 2.95], to: [1.98, 4.64, 2.08], width: 0.46, rungs: 11, sideDir: [1, 0, -1] });
  return {
    mesh, height: 13.1,
    colliders: [
      { center: [0, 2.35, 0], size: [3.3, 4.7, 3.3], note: 'tower base (round tower approximated by a box)' },
      { center: [0, 6.85, 0], size: [2.7, 4.3, 2.7], note: 'tower upper shaft' },
      { center: [-1.7, 0.55, 2.25], size: [1.3, 1.1, 1.1], note: 'millstone pallet + leaning millstone' },
      { center: [1.95, 0.65, 2.1], size: [1.5, 1.3, 1.4], note: 'sack stack + barrels (door bay x -0.48..0.48 stays clear)' },
      { center: [2.75, 2.4, 2.4], size: [0.9, 4.8, 1.3], note: 'ladder' },
    ],
  };
}

function buildUnderConstruction() {
  const mesh = new ColourMesh(); const rnd = rng(4402);
  buildPlinthRing(mesh, rnd, {});
  const YT = 5.42, RAG = 0.62;
  buildLiner(mesh, rnd, { y1: YT - RAG + 0.35 });
  buildTower(mesh, rnd, { yTop: YT, ragged: RAG, seed: 7.3 });
  // rubble/infill plug at the open stump top so the shell is not hollow from above
  addBlob(mesh, { center: [0, YT + 0.15, 0], radii: [1.35, 0.5, 1.35], seg: 8, rings: 4, color: mixc(P.stoneDark, P.charMid, 0.5), colorFn: (c, n) => scalec(mixc(FS[3], P.soot, 0.45 + 0.3 * hash3(c[0] * 5, c[1] * 5, c[2] * 5)), 0.86 + 0.22 * n[1]), floor: 0.3 });
  // half-built door frame (studs + lintel, no leaf) + threshold
  const zW = towerR(1.2) + 0.06, y0 = 0.36;
  for (const sx of [-1, 1]) {
    bx(mesh, sx * 0.56, y0 + 1.0, zW + 0.1, 0.14, 2.0, 0.16, timber(rnd, 0.1), 0.02);
  }
  beam(mesh, [-0.72, y0 + 2.04, zW + 0.1], [0.72, y0 + 2.04, zW + 0.1], 0.15, 0.17, timber(rnd, 0.2), [0, 0, 1], 0.02);
  beam(mesh, [-0.48, y0 + 0.1, zW + 0.1], [0.5, y0 + 1.9, zW + 0.1], 0.09, 0.1, timber(rnd, 0.15), [0, 0, 1], 0.014);
  bx(mesh, 0, 0.1, zW + 0.34, 1.4, 0.2, 0.6, mixc(P.stone[3], P.char, 0.15), 0.03);
  // timber cap frame sitting on the unfinished tower: eave ring + ribs + king post, no roof yet
  const capY = YT + 0.62;
  addLathe(mesh, { x: 0, y: capY - 0.14, z: 0, sides: 10, profile: [[1.42, 0], [2.02, 0.02], [2.06, 0.16], [1.9, 0.22]], colFn: (b, i) => vary(mixc(P.timberDark, P.timber, 0.3 * hash3(i, b, 1.7)), rnd, 0.07), capTop: true, topCol: P.timberDark, capBottom: true, bottomCol: P.timberDeep });
  for (let k = 0; k < 8; k += 1) {
    const a = (k / 8) * Math.PI * 2;
    const pts = CAP_PROFILE.map(([r, h]) => [r * 0.92 * Math.sin(a), capY + h * 0.86, r * 0.92 * Math.cos(a)]);
    for (let j = 0; j + 1 < pts.length; j += 1) beam(mesh, pts[j], pts[j + 1], 0.085, 0.1, timber(rnd, 0.22), [0, 1, 0], 0.014);
  }
  // purlin rings on the ribs
  for (const b of [1, 3]) {
    const [rr, hh] = CAP_PROFILE[b];
    for (let i = 0; i < 8; i += 1) {
      const a0 = (i / 8) * Math.PI * 2 + 0.4, a1 = ((i + 1) / 8) * Math.PI * 2 + 0.4;
      beam(mesh, [rr * 0.92 * Math.sin(a0), capY + hh * 0.86 + 0.07, rr * 0.92 * Math.cos(a0)], [rr * 0.92 * Math.sin(a1), capY + hh * 0.86 + 0.07, rr * 0.92 * Math.cos(a1)], 0.065, 0.075, timber(rnd, 0.28), [0, 1, 0], 0.012);
    }
  }
  bx(mesh, 0, capY + 1.9, 0, 0.12, 0.5, 0.12, timber(rnd, 0.2), 0.016);
  // temporary sail shaft + hub with 2 mounted (unclothed) sail frames
  const hubTemp = [0, capY + 0.98, HUB[2]];
  buildHub(mesh, rnd, { y: hubTemp[1], withHub: true });
  // temporary prop under the housing nose
  beam(mesh, [0, capY + 0.2, 1.5], [0, capY + 0.8, 1.72], 0.14, 0.14, timber(rnd, 0.2), [0, 0, 1], 0.018);
  buildSail(mesh, rnd, { ang: 45, hub: hubTemp, cloth: false });
  buildSail(mesh, rnd, { ang: 225, hub: hubTemp, cloth: false });
  // a half-built sail frame + stock leaning on an easel beside the scaffold
  {
    // spare sail lattice being assembled flat across two trestles (no standing frame)
    const sub = makeSailSub(rnd, { cloth: false, skipStock: false, center: true });
    addGrounded(mesh, sub, { minY: 0.9, x: -1.05, z: 2.42, rot: [-84, 26, 2] });
    for (const tx of [-2.15, 0.05]) {
      const tz = 2.35 + (tx < -1 ? 0.28 : -0.12);
      for (const sx of [-0.3, 0.3]) beam(mesh, [tx + sx, 0.02, tz + sx * 0.9], [tx + sx * 0.35, 0.88, tz], 0.075, 0.075, timber(rnd, 0.1), [0, 0, 1], 0.012);
      beam(mesh, [tx - 0.34, 0.86, tz], [tx + 0.34, 0.86, tz], 0.09, 0.09, timber(rnd, 0.15), [0, 0, 1], 0.014);
    }
  }
  // side scaffold on +X with ladder, material stacks
  buildScaffoldSide(mesh, rnd, { x0: 2.62, top: 5.6, lifts: [1.75, 3.4, 5.05], deckLift: 1 });
  addLadder(mesh, rnd, { from: [-2.15, 0.02, -2.75], to: [-1.55, 4.55, -1.95], width: 0.44, rungs: 9, sideDir: [1, 0, 1] });
  // dressed stone stack + timber stack + mortar tub + delivered sacks + bucket + windlass stones
  for (let r = 0; r < 3; r += 1) for (let k = 0; k < 3 - (r % 2); k += 1) {
    addStone(mesh, rnd, { center: [1.22 + (r % 2 ? 0.18 : 0), 0.1 + r * 0.2, -2.55 + k * 0.42], size: [0.42, 0.2, 0.34], color: mixc(P.stone[1], P.stone[3], rnd() * 0.5), rotY: (rnd() - 0.5) * 10, bevel: 0.03 });
  }
  for (let i = 0; i < 4; i += 1) for (let j = 0; j < 3 - (i > 1 ? 1 : 0); j += 1) beam(mesh, [-2.55 + j * 0.15, 0.08 + i * 0.14, -1.9], [-1.35 + j * 0.15, 0.08 + i * 0.14, -0.35], 0.13, 0.12, vary(i % 2 ? P.timberLight : P.plankPale, rnd, 0.08), [1, 0, 0], 0.016);
  addBarrel(mesh, rnd, 1.78, 2.2, { r: 0.29, h: 0.62, rot: 0.5, broken: false });
  addSack(mesh, rnd, { x: -1.85, y: 0, z: 2.3, s: 0.9, rotY: -16 });
  addSack(mesh, rnd, { x: 1.35, y: 0, z: 2.45, s: 0.88, rotY: 18, color: P.burlapLight });
  addCrate(mesh, rnd, { x: 1.95, y: 0, z: 2.55, w: 0.56, h: 0.5, d: 0.54, rotY: 10 });
  addCrate(mesh, rnd, { x: -2.2, y: 0, z: 1.3, w: 0.52, h: 0.46, d: 0.5, rotY: -8, color: P.plankPale });
  return {
    mesh, height: 8.0,
    colliders: [
      { center: [0, 2.5, 0], size: [3.3, 5.0, 3.3], note: 'partial tower courses' },
      { center: [3.0, 2.5, 0], size: [1.0, 5.0, 3.6], note: 'right-side scaffold' },
      { center: [1.7, 0.55, -2.5], size: [1.3, 1.1, 1.1], note: 'dressed stone stack' },
      { center: [-1.9, 0.4, -1.1], size: [1.4, 0.8, 1.8], note: 'timber stack' },
      { center: [1.6, 0.5, 2.45], size: [1.7, 1.0, 1.0], note: 'sacks + crate (door bay stays clear)' },
    ],
  };
}

function buildDamaged() {
  const mesh = new ColourMesh(); const rnd = rng(4403);
  const scorch = scorchColors([HUB[0] + 0.6, 10.5, HUB[2] - 0.3], 2.6, 0.85);
  buildPlinthRing(mesh, rnd, { darken: 0.12 });
  buildLiner(mesh, rnd, {});
  // tower with a breach at front-right mid height, soot-stained around it
  const breach = (c, i, k) => {
    const ang = ((i + 0.5) / SIDES) * 360;
    const cy = c[1];
    return ang > 18 && ang < 74 && cy > 5.1 && cy < 6.55 + (hash3(i * 2.2, k * 1.3, 7.1) - 0.5) * 0.25;
  };
  const towerSoot = [{ p: [Math.sin(0.75) * 2.0, 5.85, Math.cos(0.75) * 2.0], r: 2.1, k: 0.8 }, { p: [1.2, 8.2, 1.2], r: 1.6, k: 0.45 }];
  buildTower(mesh, rnd, { darken: 0.1, hole: breach, soot: towerSoot });
  // its own interior breach shape: tumbled blocks on the floor under the breach kept as rubble at base
  buildDoorway(mesh, rnd, { openAng: 58, charred: 0.25 });
  buildWindow(mesh, rnd, { ang: 46, y: 3.15, shutters: true, charred: 0.35 });
  buildWindow(mesh, rnd, { ang: -58, y: 6.45, w: 0.44, h: 0.56, charred: 0.2 });
  buildWindow(mesh, rnd, { ang: 150, y: 6.6, w: 0.44, h: 0.56, shutters: true });
  buildWindow(mesh, rnd, { ang: 92, y: 7.25, w: 0.42, h: 0.52, charred: 0.35 });
  buildGallery(mesh, rnd, { broken: [0], drop: [1], charred: 0.3 });
  // cap with a big hole on the +X flank, scorch, exposed charred cap ribs
  const capHole = (_c, i, b) => {
    const ang = ((i + 0.5) / 14) * 360;
    return ang > 50 && ang < 130 && b <= 2 && (b < 2 || hash3(i * 1.1, 2.3, 4.4) > 0.3);
  };
  buildCap(mesh, rnd, { hole: capHole, scorch, charred: 0 });
  // charred rafters in the cap hole
  const capY = CAP_Y;
  for (let k = 0; k < 6; k += 1) {
    const ang = 48 + k * 13;
    const a = ang * DEG;
    const pA = [0.06 * Math.sin(a), capY + 2.1, 0.06 * Math.cos(a)];
    const pB = [(1.98 + 0.05 * k) * Math.sin(a), capY + 0.24, (1.98 + 0.05 * k) * Math.cos(a)];
    if (k === 2) {
      // one broken rib hanging down out of the hole
      beam(mesh, pA, [pB[0] * 0.55, capY - 0.35, pB[2] * 0.55], 0.1, 0.12, charC(rnd, 0.72), [0, 1, 0], 0.014);
      addSpike(mesh, { at: [pB[0] * 0.55, capY - 0.35, pB[2] * 0.55], dir: [pB[0], -1.6, pB[2]], len: 0.34, r: 0.07, sides: 5, color: P.charMid });
    } else beam(mesh, pA, pB, 0.095, 0.115, charC(rnd, 0.7), [0, 1, 0], 0.014);
  }
  // sails: 3 intact-ish (one torn bay on 135 deg), the 315 deg (down-right) sail snapped
  buildSail(mesh, rnd, { ang: 45, cloth: true, charred: 0.2, torn: [2] });
  buildSail(mesh, rnd, { ang: 135, cloth: true, torn: [1, 4], charred: 0.15 });
  buildSail(mesh, rnd, { ang: 225, cloth: true, charred: 0.25, torn: [0] });
  buildSail(mesh, rnd, { ang: 315, cloth: true, brokenAt: 1.55, torn: [1], charred: 0.35 });
  // dangling loose lattice rungs off the snapped stock
  {
    const a = 315 * DEG, ca = Math.cos(a), sa = Math.sin(a);
    const hubP = (r, v) => [HUB[0] + r * ca - v * sa, HUB[1] + r * sa + v * ca, HUB[2]];
    beam(mesh, hubP(1.58, 0.2), hubP(1.42, 1.25), 0.05, 0.06, mixc(P.timber, P.char, 0.25), [0, 0, 1], 0.01);
    beam(mesh, hubP(1.9, 0.25), hubP(1.6, 1.0), 0.05, 0.06, mixc(P.timber, P.char, 0.3), [0, 0, 1], 0.01);
  }
  // fallen outer half of the snapped sail grounded at front-right on rubble
  {
    const sub = makeSailSub(rnd, { cloth: true, torn: [0, 2, 4], charred: 0.42, center: true });
    // trim to outer part only is costly; ground the full outer half as a broken panel across debris
    addGrounded(mesh, sub, { minY: 0.24, x: 2.35, z: 1.75, rot: [-80, 62, 6] });
  }
  buildBaseProps(mesh, rnd, { full: false, darken: 0.2, spilled: true });
  addBarrel(mesh, rnd, 2.5, 1.55, { r: 0.3, h: 0.62, rot: 0.4, broken: true, stave: mixc(P.timberDark, P.char, 0.25) });
  addGrainMound(mesh, rnd, { cx: 1.95, cz: 2.7, rx: 0.5, rz: 0.32, h: 0.1, y0: 0 });
  // broken ladder fallen off the gallery
  addLadder(mesh, rnd, { from: [2.65, 0.04, 2.55], to: [2.05, 1.95, 1.25], width: 0.44, rungs: 6, sideDir: [1, 0, -1], color: mixc(P.timberLight, P.char, 0.25) });
  // wreckage: graded rubble + tiles + wood under the breach and at the cap hole side
  addRubblePile(mesh, rnd, { cx: 2.55, cz: 0.75, rx: 1.05, rz: 1.35, count: 10, yMax: 0.5, big: 0.34, small: 0.12, darken: 0.45, tiles: 12, wood: 3 });
  addRubblePile(mesh, rnd, { cx: 1.95, cz: -1.55, rx: 1.0, rz: 0.85, count: 7, yMax: 0.35, big: 0.3, small: 0.11, darken: 0.42, tiles: 9, wood: 2 });
  addRubblePile(mesh, rnd, { cx: -1.1, cz: 1.55, rx: 0.6, rz: 0.5, count: 4, yMax: 0.18, big: 0.24, small: 0.1, darken: 0.3, tiles: 4 });
  addAshMound(mesh, rnd, { cx: 2.0, cz: 0.7, rx: 1.0, rz: 1.1, h: 0.07 });
  return {
    mesh, height: 13.1,
    colliders: [
      { center: [0, 2.35, 0], size: [3.3, 4.7, 3.3], note: 'tower base (breach at y 5.1..6.6 above)' },
      { center: [0, 6.85, 0], size: [2.7, 4.3, 2.7], note: 'tower upper shaft' },
      { center: [-1.7, 0.55, 2.25], size: [1.3, 1.1, 1.1], note: 'millstone pallet' },
      { center: [1.95, 0.65, 2.15], size: [1.5, 1.3, 1.4], note: 'sack stack + broken barrel (door bay stays clear)' },
      { center: [2.65, 0.35, 0.85], size: [1.6, 0.7, 2.4], note: 'fallen sail half + rubble' },
    ],
  };
}

function scorchColors(point, radius, strength) {
  return [{ p: point, r: radius, k: strength }];
}

function buildDestroyed() {
  const mesh = new ColourMesh(); const rnd = rng(4404);
  // plinth survives with gaps; toppled plinth blocks
  buildPlinthRing(mesh, rnd, { darken: 0.42, skip: (a, course) => (Math.sin(a) > 0.45 && Math.cos(a) > -0.1) || (Math.cos(a) > 0.55 && Math.sin(a) < -0.2 && course === 1), toppled: true });
  buildLiner(mesh, rnd, { y1: 2.7, darken: 0.7 });
  // ragged broken tower stump, ~2.5..4.0 m per side, soot-darkened, exposed stone rim
  buildTower(mesh, rnd, {
    yTop: 2.95, ragged: 1.0, seed: 11.7, darken: 0.58,
    hole: (c) => c[1] > 2.55 && Math.sin(Math.atan2(c[0], c[2])) > 0.35 && hash3(c[0] * 3, c[1] * 3, c[2] * 3) > 0.3,
    soot: [{ p: [0.6, 3.0, 0.6], r: 3.0, k: 0.55 }, { p: [-0.8, 1.2, 1.6], r: 2.2, k: 0.35 }],
    topTint: (i) => mixc(mixc(vary(FS[2], rnd, 0.08), P.char, 0.5), P.stoneDark, 0.3),
  });
  // rubble fill inside the stump top (dark) + a few tumbled blocks on it
  addBlob(mesh, { center: [0.05, 2.35, 0.05], radii: [1.72, 0.72, 1.72], seg: 8, rings: 4, color: mixc(P.timberDeep, P.stoneDark, 0.35), colorFn: (c, n) => scalec(mixc(mixc(FS[3], P.charMid, 0.6), P.soot, 0.45 + 0.3 * hash3(c[0] * 5, c[1] * 5, c[2] * 5)), 0.86 + 0.22 * n[1]), floor: 0.4 });
  for (const [px, py, pz, s, rx, ry] of [[-0.5, 2.95, 0.5, 0.46, 24, 18], [0.75, 2.55, -0.35, 0.4, -18, 42], [0.1, 2.98, -0.55, 0.38, 12, 68], [-0.9, 2.4, -0.4, 0.34, 40, 10]]) {
    addBox(mesh, { center: [px, py, pz], size: [s, s * 0.55, s * 0.7], bevel: 0.035, color: mixc(vary(P.stone[1], rnd, 0.1), P.char, 0.42), edgeColor: P.stoneDark, basis: eulerBasis([rx, ry, rx * 0.4]) });
  }
  // charred door frame remains + fallen charred door leaf on the ground in front
  buildDoorway(mesh, rnd, { fallen: true, charred: 0.62, withLeaf: true, frame: true, ruined: true });
  // snapped gallery remnants: rail post stubs leaning at the stump rim + fallen deck planks
  const stubC = () => charC(rnd, 0.6);
  for (const [a, h, lean] of [[0.4, 0.78, 8], [1.25, 0.55, -10], [2.35, 0.66, 6], [3.3, 0.5, -12], [4.3, 0.72, 5], [5.4, 0.52, 9]]) {
    const r = towerR(2.9) + 0.55;
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    addBox(mesh, { center: [x, 2.55 + h / 2, z], size: [0.1, h, 0.1], bevel: 0.016, color: stubC(), basis: eulerBasis([lean, a * 180 / Math.PI, lean * 0.5]) });
  }
  for (const [x, y, z, len, ry, rz] of [[2.35, 0.09, 1.45, 2.1, 52, 4], [1.9, 0.26, 2.05, 2.0, -28, -14], [-2.5, 0.08, 0.9, 2.0, 70, 3], [-1.95, 0.62, 1.35, 1.9, -18, 26]]) {
    addBox(mesh, { center: [x, y, z], size: [len, 0.055, 0.36], bevel: 0.014, color: mixc(vary(P.plank, rnd, 0.08), P.char, 0.55), basis: eulerBasis([0, ry, rz]) });
  }
  // =-=-=-= cap wreckage: collapsed roof shell sections lying low on the rubble (no standing wing) =-=-=-=
  const SHALLOW = [[2.14, 0], [2.0, 0.22], [1.74, 0.62]];
  {
    const sub = new ColourMesh();
    buildCap(sub, rnd, { y0: 0, capChunk: { sides: [2, 6], prof: SHALLOW }, hub: false, finial: false });
    addGrounded(mesh, sub, { minY: 0.36, x: 1.35, z: -1.3, rot: [-9, 150, 4] });
  }
  {
    const sub = new ColourMesh();
    buildCap(sub, rnd, { y0: 0, capChunk: { sides: [7, 10], prof: SHALLOW }, hub: false, finial: false });
    addGrounded(mesh, sub, { minY: 0.1, x: -2.35, z: 0.8, rot: [-14, 46, -7] });
  }
  // small apex crown piece (narrow cone tip) on the back-left rubble
  {
    const sub = new ColourMesh();
    buildCap(sub, rnd, { y0: 0, capChunk: { sides: [0, 14], prof: [[1.38, 0], [0.94, 0.42], [0.46, 0.8], [0.06, 1.06]] }, hub: false, finial: false });
    addGrounded(mesh, sub, { minY: 0.18, x: -0.65, z: -1.95, rot: [-58, 72, 14] });
  }
  // broken eave ring segments + charred rafters scattered
  for (const [x, y, z, len, ry, rz] of [[1.0, 0.2, 2.45, 1.5, 18, 6], [-1.7, 0.18, -1.9, 1.35, -40, -8], [2.6, 0.35, -0.6, 1.2, 74, 16]]) {
    addBox(mesh, { center: [x, y, z], size: [len, 0.18, 0.16], bevel: 0.02, color: mixc(vary(P.timberDark, rnd, 0.08), P.char, 0.55), basis: eulerBasis([0, ry, rz]) });
  }
  for (let k = 0; k < 5; k += 1) {
    const x0 = -2.3 + k * 0.85 + rnd() * 0.3, z0 = -0.2 + (rnd() - 0.5) * 2.5;
    beam(mesh, [x0, 0.1 + rnd() * 0.3, z0], [x0 + 1.5 + rnd() * 0.6, 0.22 + rnd() * 0.55, z0 + 0.9 + (rnd() - 0.5)], 0.09, 0.11, charC(rnd, 0.68), [0, 1, 0], 0.014);
  }
  // =-=-=-= broken hub + gears on the ground =-=-=-=
  // brake gear lying flat/tilted on the front-right rubble (XY plane -> lying in XZ)
  {
    const sub = new ColourMesh();
    addGear(sub, rnd, { x: 0, y: 0, z: 0, R: 0.82, thick: 0.18, teeth: 14, toothH: 0.17, toothW: 0.18, missing: (i) => i === 2 || i === 5 || i === 9 || i === 11, toothCol: mixc(P.timberDark, P.char, 0.35), faceColFn: (i) => mixc(vary(i % 2 ? P.timber : P.timberDark, rnd, 0.08), P.char, 0.58), rimCol: mixc(P.iron, P.ironRust, 0.4), hubCol: P.iron });
    addGrounded(mesh, sub, { minY: 0.17, x: 1.45, z: 2.35, rot: [-74, 24, 6] });
  }
  // broken hub plate + iron axle spike + windshaft section on ground near the cap chunk
  {
    const sub = new ColourMesh();
    addDisc(sub, { x: 0, y: 0, z: 0, R: 0.34, thick: 0.28, axis: 'z', sides: 10, faceColFn: (i) => vary(i % 2 ? P.timber : P.timberDark, rnd, 0.08), rimCol: P.iron, hubR: 0.17, hubCol: P.iron });
    addSpike(sub, { at: [0, 0, 0.14], dir: [0, 0, 1], len: 0.3, r: 0.13, sides: 6, color: P.iron });
    addGrounded(mesh, sub, { minY: 0.18, x: -0.35, z: 2.15, rot: [72, -28, 12] });
  }
  beam(mesh, [1.6, 0.25, -0.4], [2.9, 0.2, 0.45], 0.26, 0.26, charC(rnd, 0.55), [0, 1, 0], 0.03);
  addSpike(mesh, { at: [2.9, 0.2, 0.45], dir: [1, -0.1, 0.65], len: 0.34, r: 0.1, sides: 6, color: P.ironRust });

  // =-=-=-= 2 fallen sail lattices lying grounded across the debris (no vertical sails) =-=-=-=
  {
    const subA = makeSailSub(rnd, { cloth: true, torn: [1, 3], charred: 0.45, center: true });
    addGrounded(mesh, subA, { minY: 0.34, x: 1.5, z: 1.25, rot: [-86, 24, 3] });
    const subB = makeSailSub(rnd, { cloth: true, torn: [0, 2, 4], charred: 0.5, center: true });
    addGrounded(mesh, subB, { minY: 0.2, x: -2.05, z: -0.65, rot: [-87, 108, -4] });
    // third sail: snapped stock + 2 rungs as a short grounded fragment at back
    const subC = makeSailSub(rnd, { cloth: false, brokenAt: 1.5, charred: 0.6, center: true });
    addGrounded(mesh, subC, { minY: 0.12, x: 0.35, z: -2.45, rot: [-88, 172, 3] });
    // charred torn cloth scraps lifted slightly off the ash
    for (const [x, z, w, d, ry, k] of [[0.9, 1.95, 0.7, 0.5, 30, 0.15], [-2.6, 1.6, 0.55, 0.42, -20, 0.14]]) {
      addBox(mesh, { center: [x, k + 0.02, z], size: [w, 0.03, d], bevel: 0.01, color: mixc(P.canvasDirty, P.charMid, 0.55), basis: eulerBasis([6, ry, 8]) });
    }
  }
  // broken sacks, barrel, crate
  addSack(mesh, rnd, { x: 1.2, y: 0, z: 2.35, s: 0.9, rotY: 40, lying: true, darken: 0.45 });
  addSack(mesh, rnd, { x: 1.85, y: 0, z: 2.65, s: 0.85, rotY: -22, darken: 0.5 });
  addSack(mesh, rnd, { x: -1.2, y: 0, z: -1.75, s: 0.86, rotY: 75, lying: true, darken: 0.45, color: P.burlapLight });
  addBarrel(mesh, rnd, 2.65, 1.35, { r: 0.29, h: 0.4, broken: true, rot: 0.7, stave: mixc(P.timberDark, P.char, 0.5) });
  addCrate(mesh, rnd, { x: 1.95, y: 0.2, z: 1.85, w: 0.6, h: 0.44, d: 0.58, rotY: 28, darken: 0.55 });
  addGrainMound(mesh, rnd, { cx: 1.55, cz: 2.55, rx: 0.8, rz: 0.5, h: 0.13, y0: 0 });
  buildMillstone(mesh, rnd, { x: -2.0, z: 2.25, y: 0.2, R: 0.42, thick: 0.15, axis: 'y', darken: 0.42 });
  // ash field + graded sooty rubble (stone chunks, charred roof tiles, wood)
  addAshMound(mesh, rnd, { cx: 0.3, cz: 0.4, rx: 2.6, rz: 2.3, h: 0.12 });
  addRubblePile(mesh, rnd, { cx: 1.35, cz: 0.35, rx: 1.85, rz: 1.75, count: 24, yMax: 0.95, big: 0.46, small: 0.15, darken: 0.6, tiles: 26, wood: 7 });
  addRubblePile(mesh, rnd, { cx: -1.65, cz: 1.0, rx: 1.3, rz: 1.45, count: 13, yMax: 0.55, big: 0.36, small: 0.12, darken: 0.45, tiles: 12, wood: 5 });
  addRubblePile(mesh, rnd, { cx: 2.45, cz: -1.1, rx: 1.1, rz: 1.2, count: 10, yMax: 0.5, big: 0.36, small: 0.12, darken: 0.52, tiles: 10, wood: 3 });
  addRubblePile(mesh, rnd, { cx: 0.0, cz: 2.35, rx: 1.3, rz: 0.75, count: 8, yMax: 0.32, big: 0.3, small: 0.11, darken: 0.42, tiles: 8, wood: 2 });
  return {
    mesh, height: 4.6,
    colliders: [
      { center: [0, 1.7, 0], size: [3.9, 3.4, 3.9], note: 'broken tower stump + rubble infill' },
      { center: [1.45, 0.55, 1.35], size: [2.7, 1.1, 2.9], note: 'fallen sail + cap chunk + rubble' },
      { center: [-2.1, 0.45, -0.6], size: [2.3, 0.9, 2.6], note: 'fallen sail + tile chunk left' },
      { center: [1.55, 0.45, -1.5], size: [2.2, 0.9, 1.5], note: 'collapsed cap roof shell' },
      { center: [0.1, 0.35, 2.75], size: [2.2, 0.7, 1.0], note: 'fallen door leaf + front rubble' },
    ],
  };
}

writeAsset({
  assetId: ASSET_ID, title: 'Windmill (stone tower windmill with 4 lattice sails)', kind: 'building', rootBase: 'Windmill',
  footprint: { width: 7.62, depth: 6.40, tower_base_d: 5.3, gallery_d: 5.86, note: 'intact bounds 7.62 x 6.40 m (x -3.81..+3.81, z -3.10..+3.30), total height 13.86 m. Base footprint is the plinth/tower (diameter ~5.3-5.8 m): the 4 lattice sails sweep 7.62 m wide x 13.86 m tall in the static 45 deg X pose, overhanging the tower footprint. Windshaft hub at (0, 10.05, +2.44), arm length 4.35 m + 1.06 m lattice offset; +Z side carries the ladder foot (z 3.1) and door steps (z 3.30).' },
  doorDirection: '+Z', doorClearance: { x_min: -0.48, x_max: 0.48, z: 2.2, floor_y: 0.36, height: 2.05, note: 'arched timber door on +Z between stone jambs; threshold step (walkable 0.20 m) and door bay kept free of colliders' },
  regionTag: 'temperate_village', lod1Begin: 45.0,
  paletteNote: 'weathered red-brown tile cone, fieldstone tower (warm grey ashlar courses with recessed mortar joints + moss), heavy dark timber gallery/cap/sails, weathered cream canvas sail cloth with a red patch, wrought iron hub/vane',
  statesNote: 'under_construction: 2-course plinth + partial tower courses to 5.4 m (ragged top, infill), open timber cap frame (eave ring + ribs + purlins), 2 unclothed sail frames on hub, cap stand with half-built sail lattice, side scaffold + ladder, stone/timber stacks, sacks/crate. intact: full tower + arched door, 4 windows, octagonal gallery with rails + posts, conical tiled cap with finial + weather vane, iron hub + 4 lattice/cloth sails (X pose), millstones, grain sacks/barrels, ladder. damaged: roof hole on +X flank of cap with charred ribs + scorch, tower breach front-right mid-height with soot, snapped 315 deg sail (inner stub + dangling rungs, outer half grounded on rubble), torn sail cloth bays, open door, broken gallery rail, broken ladder, grain spill, broken barrel, rubble/tiles. destroyed: ragged broken tower stump 2.5-4.0 m with infill + toppled blocks, charred gallery post stubs + fallen deck planks, 2 grounded cap shell chunks + eave segments + charred rafters, 2 grounded fallen sail lattices + stub, broken hub plate + toothed brake gear + windshaft on rubble, fallen charred door, burst sacks + grain + ash + graded sooty rubble.',
  states: [['under_construction', buildUnderConstruction], ['intact', buildIntact], ['damaged', buildDamaged], ['destroyed', buildDestroyed]],
});
