// build_wave2_village_b.mjs — deterministic generator for Wave 2 lane W2-F (village_life_b).
// Authored LOD0 + authored LOD1 per asset, packed through lod.mjs (gltfpack -noq -kn -km -si 1.0).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds, rng, DEG } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');
const REPO = path.resolve(PIPE, '../../..');
const FOLDER = 'village_life_b';
const RAW = path.join(REPO, '_work/generated_assets', FOLDER, 'raw');
const OUT = path.join(REPO, 'aether/assets/models/generated', FOLDER);

// Family palette (all <= 0.62 HSV saturation, channels >= 0x21, none near pure white)
const C = {
  timber: '#6B4A32',
  timberMid: '#644430',
  timberDark: '#563A28',
  timberLight: '#7E5A3E',
  endGrain: '#A98B62',
  linen: '#D9C9A8',
  linenDark: '#C0AF8E',
  linenLight: '#E4D7BC',
  brass: '#B68B46',
  brassDark: '#8E6C3C',
  bronze: '#A27C48',
  stone: '#8A8172',
  stoneDark: '#71695C',
  stoneLight: '#9C9384',
  teal: '#395463',
  tealLight: '#4A6B7D',
  tealDark: '#2E4450',
  orange: '#D9875A',
  orangeDeep: '#C77E58',
  red: '#C45E52',
  redDark: '#A4534A',
  iron: '#474E56',
  ironDark: '#353B42',
  ink: '#2B2F36',
  rope: '#A08D6A',
  ropeDark: '#867455',
  straw: '#C9AB6B',
  strawDark: '#B08F54',
  strawLight: '#D8BE84',
  crust: '#B98A55',
  moss: '#5D744A',
  mossDark: '#4C613D',
  mossLight: '#6E8758',
};

const box = (p, size, at, bevel, color, rot = [0, 0, 0], scale = [1, 1, 1]) =>
  p.box({ size, at, bevel, color, rot, scale });
const ringRect = (dr, dy) => [[-dr, -dy], [dr, -dy], [dr, dy], [-dr, dy]];
const cone = (p, a, b, r0, r1, color, seg = 4) =>
  p.tube({ points: [a, b], radii: [r0, r1], seg, phase: 45, color });

function xfP(p, { rot = [0, 0, 0], pivot = [0, 0, 0] }) {
  let [x, y, z] = [p[0] - pivot[0], p[1] - pivot[1], p[2] - pivot[2]];
  const [rx, ry, rz] = rot.map((d) => d * DEG);
  [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
  [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)];
  [x, z] = [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)];
  return [x + pivot[0], y + pivot[1], z + pivot[2]];
}

function warpPart(part, { rot = [0, 0, 0], pivot = [0, 0, 0], ground = false, centerX = false, centerZ = false, at = [0, 0, 0] } = {}) {
  for (const t of part.tris) t.v = t.v.map((p) => xfP(p, { rot, pivot }));
  if (at[0] || at[1] || at[2]) for (const t of part.tris) t.v = t.v.map((v) => [v[0] + at[0], v[1] + at[1], v[2] + at[2]]);
  const b = bounds([part]);
  const dy = ground ? -b.min[1] : 0;
  const dx = centerX ? -(b.min[0] + b.max[0]) / 2 : 0;
  const dz = centerZ ? -(b.min[2] + b.max[2]) / 2 : 0;
  if (dy || dx || dz) {
    for (const t of part.tris) t.v = t.v.map((p) => [p[0] + dx, p[1] + dy, p[2] + dz]);
  }
}

function mergePart(dst, src) {
  dst.tris.push(...src.tris);
  return dst;
}

function addSub(root, sub, { rot = [0, 0, 0], pivot = [0, 0, 0], at = [0, 0, 0], rotAfter = [0, 0, 0], pivotAfter = [0, 0, 0] } = {}) {
  for (const t of sub.tris) t.v = t.v.map((p) => xfP(p, { rot, pivot }));
  if (at[0] || at[1] || at[2]) for (const t of sub.tris) t.v = t.v.map((v) => [v[0] + at[0], v[1] + at[1], v[2] + at[2]]);
  if (rotAfter[0] || rotAfter[1] || rotAfter[2]) for (const t of sub.tris) t.v = t.v.map((p) => xfP(p, { rot: rotAfter, pivot: pivotAfter }));
  mergePart(root, sub);
}

// ===========================================================================
// 1. village_bell — 2.4 x 2.8 x 1.4 — gable-frame bell with shingled roof
// ===========================================================================
function buildVillageBell(lod) {
  const p = new Part('village_bell');
  const bv = lod ? 0.012 : 0.025;
  // stone feet + small stones
  for (const s of [-1, 1]) {
    box(p, [0.48, 0.24, 0.48], [s * 0.86, 0.12, 0], lod ? 0.02 : 0.035, C.stone);
    p.ico({ r: 1, detail: 0, at: [s * 0.86, 0.25, -0.24], scale: [0.17, 0.10, 0.12], rot: [0, 15, 0], color: C.stoneDark });
    // sturdy post
    box(p, [0.20, 2.32, 0.20], [s * 0.86, 1.36, 0], bv, C.timber);
    box(p, [0.25, 0.14, 0.25], [s * 0.86, 0.33, 0], lod ? 0 : 0.015, C.timberDark);
    // diagonal brace to the beam
    box(p, [0.085, 0.68, 0.085], [s * 0.66, 2.16, 0], lod ? 0 : 0.014, C.timberDark, [0, 0, s * 43.6]);
    // peg at joint
    p.ico({ r: 0.032, detail: 0, at: [s * 0.86, 2.00, -0.115], scale: [1, 1, 0.6], color: C.brass });
  }
  // log beam across the top + brass caps
  p.tube({ points: [[-1.04, 2.50, 0], [1.04, 2.50, 0]], radii: 0.13, seg: lod ? 6 : 8, phase: 22.5, color: C.timber });
  for (const s of [-1, 1]) {
    p.tube({ points: [[s * 1.02, 2.50, 0], [s * 1.13, 2.50, 0]], radii: [0.148, 0.148], seg: lod ? 6 : 8, phase: 22.5, color: C.brass });
    p.ico({ r: 0.05, detail: 0, at: [s * 1.13, 2.50, 0], scale: [0.5, 1, 1], color: C.brassDark });
  }
  // gable roof (ridge along X, slopes facing +-Z)
  const ridgeY = 2.76;
  const slope = 21.2;
  const roofHalf = (neg) => {
    const rf = new Part('roof_half');
    box(rf, [2.34, 0.055, 0.68], [0, 0, 0.32], lod ? 0 : 0.012, C.timberDark);
    if (!lod) {
      const rows = [
        { z: 0.115, xs: [-0.88, -0.295, 0.295, 0.88], w: 0.60 },
        { z: 0.325, xs: [-0.89, -0.297, 0.297, 0.89], w: 0.605 },
        { z: 0.535, xs: [-0.88, -0.295, 0.295, 0.88], w: 0.60 },
      ];
      const pal = [C.teal, C.tealDark, C.timberMid, C.tealLight, C.teal];
      rows.forEach((row, ri) => {
        row.xs.forEach((x, i) => {
          const col = neg ? pal[(i + ri + 1) % pal.length] : pal[(i + ri) % pal.length];
          box(rf, [row.w, 0.036, 0.225], [x + (i % 2 ? 0.008 : -0.008), 0.042, row.z], 0.008, col, [0, i % 2 ? 1.5 : -1.5, 0]);
        });
      });
    } else {
      const xs = [-0.84, -0.28, 0.28, 0.84];
      const pal = [C.teal, C.timberMid, C.tealDark, C.teal];
      xs.forEach((x, i) => box(rf, [0.54, 0.04, 0.30], [x, 0.044, 0.20], 0, neg ? pal[(i + 1) % 4] : pal[i % 4]));
      xs.forEach((x, i) => box(rf, [0.54, 0.04, 0.30], [x, 0.040, 0.49], 0, neg ? pal[(i + 2) % 4] : pal[(i + 1) % 4]));
    }
    addSub(p, rf, { rot: [slope, neg ? 180 : 0, 0], at: [0, ridgeY, 0] });
  };
  roofHalf(false);
  roofHalf(true);
  box(p, [2.38, 0.075, 0.13], [0, 2.795, 0], lod ? 0 : 0.016, C.timberDark);
  // gable rafters under the roof at each end + king post
  for (const s of [-1, 1]) {
    for (const zs of [-1, 1]) {
      box(p, [0.07, 0.07, 0.70], [s * 0.94, 2.60, zs * 0.30], 0, C.timberDark, [slope, zs < 0 ? 180 : 0, 0]);
    }
  }
  box(p, [0.11, 0.26, 0.11], [0, 2.64, 0], 0, C.timberDark);
  // iron band around the beam + hanger + headstock + straps
  p.ring({ R: 0.145, section: ringRect(0.022, 0.035), seg: lod ? 8 : 12, rot: [0, 0, 90], at: [0, 2.50, 0], color: C.iron });
  box(p, [0.055, 0.18, 0.055], [0, 2.34, 0], 0, C.ironDark);
  box(p, [0.34, 0.11, 0.15], [0, 2.25, 0], lod ? 0 : 0.018, C.timberDark);
  for (const s of [-1, 1]) box(p, [0.05, 0.17, 0.17], [s * 0.12, 2.20, 0], 0, C.brass);
  // bronze bell
  const bellProf = lod
    ? [[0, 1.66], [0.35, 1.66], [0.42, 1.73], [0.38, 1.86], [0.29, 2.04], [0.18, 2.15], [0, 2.19]]
    : [[0, 1.66], [0.34, 1.66], [0.42, 1.72], [0.40, 1.80], [0.35, 1.92], [0.29, 2.04], [0.21, 2.12], [0.11, 2.18], [0, 2.19]];
  p.lathe({
    profile: bellProf, seg: lod ? 9 : 12, phase: 15,
    color: ({ band }) => (band <= 0 ? C.brassDark : band === 2 || band === 3 ? C.brass : C.bronze),
  });
  if (!lod) p.ring({ R: 0.402, section: ringRect(0.02, 0.032), seg: 12, at: [0, 1.80, 0], color: C.brass });
  // clapper + ball
  p.tube({ points: [[0, 1.74, 0], [0, 1.56, 0]], radii: [0.028, 0.03], seg: lod ? 4 : 5, phase: 45, color: C.iron });
  p.ico({ r: 0.085, detail: lod ? 0 : 1, at: [0, 1.52, 0], color: C.ironDark });
  // knotted rope + orange tassel
  p.tube({
    points: [[0, 1.45, 0.02], [0.035, 1.24, 0.05], [-0.02, 1.03, 0.02], [0.015, 0.87, 0.05]],
    radii: [0.03, 0.028, 0.026, 0.024], seg: lod ? 4 : 5, phase: 45, color: C.rope,
  });
  p.ico({ r: 0.062, detail: 0, at: [0.015, 0.865, 0.05], scale: [1, 0.9, 1], color: C.ropeDark });
  p.lathe({
    profile: lod
      ? [[0, 0.67], [0.10, 0.67], [0.085, 0.75], [0.045, 0.83], [0.04, 0.86], [0, 0.86]]
      : [[0, 0.67], [0.10, 0.67], [0.094, 0.72], [0.07, 0.79], [0.05, 0.83], [0.038, 0.86], [0, 0.86]],
    seg: lod ? 6 : 9, phase: 15, at: [0.015, 0, 0.05],
    color: ({ band }) => (band === 0 ? C.orangeDeep : band === 1 ? C.redDark : C.orange),
  });
  p.ring({ R: 0.044, section: ringRect(0.015, 0.022), seg: lod ? 5 : 7, at: [0.015, 0.845, 0.05], color: C.red });
  warpPart(p, { ground: true, centerX: true, centerZ: true });
  return { part: p, solid: true };
}

// ===========================================================================
// 2. clothesline — 3.2 x 2.3 x 0.7 — two forked poles, sagging rope, 4 cloths
// ===========================================================================
function buildClothesline(lod) {
  const p = new Part('clothesline');
  const ropeY = (x) => 1.92 - 0.26 * ((1 - (x / 1.40) ** 2) ** 0.85);
  for (const s of [-1, 1]) {
    const sx = s * 1.40;
    // pole
    p.tube({
      points: [[s * 1.42, 0.10, 0], [s * 1.41, 1.05, 0.01], [sx, 1.85, 0]],
      radii: [0.095, 0.082, 0.070], seg: lod ? 6 : 8, phase: 22.5, color: C.timber,
    });
    // forked top prongs
    for (const d of [-1, 1]) {
      p.tube({
        points: [[sx, 1.80, 0], [sx + d * 0.045, 2.02, 0], [sx + d * 0.15, 2.20, 0]],
        radii: [0.064, 0.050, 0.032], seg: lod ? 5 : 6, phase: 22.5, color: C.timber,
      });
    }
    // rope lashing around the fork neck
    p.ring({
      R: 0.088, section: ringRect(0.024, 0.038), seg: lod ? 6 : 8, at: [sx, 1.80, 0],
      color: C.ropeDark,
    });
    // stone base block + stones front/back
    box(p, [0.42, 0.20, 0.30], [s * 1.40, 0.10, 0], lod ? 0.015 : 0.03, C.stone);
    const sts = lod
      ? [[s * 1.36, 0.13, -0.20, 0.21, 0.15, 0.17, C.stoneDark, 20], [s * 1.44, 0.12, 0.20, 0.19, 0.14, 0.16, C.stone, -25]]
      : [[s * 1.36, 0.14, -0.20, 0.22, 0.16, 0.17, C.stoneDark, 20], [s * 1.44, 0.13, 0.20, 0.20, 0.15, 0.16, C.stone, -25],
        [s * 1.22, 0.09, 0.06, 0.11, 0.09, 0.11, C.stoneLight, 0]];
    for (const [x, y, z, a, b, c, col, yaw] of sts) {
      p.ico({ r: 1, detail: 0, at: [x, y, z], scale: [a, b, c], rot: [0, yaw, 0], color: col });
    }
    // rope knot at the fork notch
    p.ico({ r: 0.062, detail: 0, at: [sx, 1.90, 0], scale: [1.1, 0.9, 0.9], color: C.ropeDark });
  }
  // sagging closed catenary rope
  const nRope = lod ? 9 : 13;
  const rpts = [];
  for (let i = 0; i < nRope; i += 1) {
    const x = -1.40 + (2.80 * i) / (nRope - 1);
    rpts.push([x, ropeY(x), 0]);
  }
  p.tube({ points: rpts, radii: 0.03, seg: lod ? 4 : 5, phase: 45, color: C.rope });

  // helper: build one draped cloth sub-part around local origin (top center, hangs -Y)
  const makeCloth = ({ hw, h, poly, color, stripe, patch, pegs = true }) => {
    const col = new Part('cloth');
    if (!lod) col.extrude({ poly: poly || clothPoly(hw, h), depth: 0.055, bevel: 0.012, color });
    else col.extrude({ poly: poly || clothPoly(hw, h), depth: 0.05, bevel: 0, color });
    const th = lod ? 0.05 : 0.055;
    // fold over the rope
    if (!lod) col.tube({ points: [[-hw * 0.94, 0.022, 0], [hw * 0.94, 0.022, 0]], radii: 0.036, seg: 5, phase: 45, color });
    if (stripe) {
      for (const [y, colr] of stripe) {
        box(col, [hw * 1.9, lod ? 0.06 : 0.065, th + 0.012], [0, y, 0], 0, colr);
      }
    }
    if (patch) {
      for (const [x, y, w, hh, colr] of patch) box(col, [w, hh, th + 0.014], [x, y, 0], 0, colr);
    }
    if (pegs) {
      for (const sx of [-1, 1]) {
        box(col, [0.052, 0.15, 0.066], [sx * hw * 0.62, 0.045, 0], lod ? 0 : 0.008, C.timberLight);
      }
    }
    return col;
  };
  const clothPoly = (hw, h) => [
    [-hw, 0.015], [hw, 0.015], [hw, -h * 0.72], [hw * 0.86, -h], [hw * 0.5, -h * 0.94],
    [hw * 0.18, -h], [-hw * 0.15, -h * 0.92], [-hw * 0.52, -h], [-hw * 0.84, -h * 0.9], [-hw, -h * 0.68],
  ];
  const placeCloth = (sub, x, { rot = [0, 0, 0], yOffset = 0.012 } = {}) => {
    const top = [x, ropeY(x) + yOffset, 0];
    addSub(p, sub, { at: top, rotAfter: rot, pivotAfter: top });
  };
  // 1. plain linen cloth with dark hem
  placeCloth(makeCloth({ hw: 0.25, h: 0.90, color: C.linen, patch: [[0, -0.80, 0.42, 0.055, C.linenDark]] }), -1.00);
  // 2. orange-striped cloth
  placeCloth(makeCloth({
    hw: 0.24, h: 0.82, color: C.linenLight,
    stripe: [[-0.14, C.orange], [-0.32, C.orangeDeep], [-0.50, C.orange], [-0.68, C.orangeDeep]],
  }), -0.40);
  // 3. teal-gray patch cloth, flapping at an angle
  placeCloth(makeCloth({
    hw: 0.23, h: 0.94, color: C.linenDark,
    patch: [[0.02, -0.36, 0.25, 0.23, C.teal], [-0.09, -0.18, 0.10, 0.09, C.orange]],
  }), 0.24, { rot: [-11, 26, 0] });
  // 4. teal polo shirt with 2 patches, hanging over the line
  const poloPoly = [
    [-0.30, 0.03], [-0.12, 0.03], [-0.08, -0.02], [0, -0.065], [0.08, -0.02], [0.12, 0.03], [0.30, 0.03],
    [0.30, -0.12], [0.20, -0.14], [0.20, -0.58], [0.08, -0.62], [-0.04, -0.58], [-0.20, -0.60], [-0.20, -0.14], [-0.30, -0.12],
  ];
  const polo = new Part('polo');
  polo.extrude({ poly: poloPoly, depth: lod ? 0.055 : 0.06, bevel: lod ? 0 : 0.012, color: C.teal });
  if (!lod) polo.tube({ points: [[-0.19, 0.02, 0], [0.19, 0.02, 0]], radii: 0.036, seg: 5, phase: 45, color: C.teal });
  box(polo, [0.11, 0.055, lod ? 0.068 : 0.074], [0, -0.02, 0], 0, C.linen);
  box(polo, [0.13, 0.12, lod ? 0.066 : 0.072], [-0.07, -0.30, 0], 0, C.orange);
  box(polo, [0.11, 0.10, lod ? 0.066 : 0.072], [0.09, -0.44, 0], 0, C.linenLight);
  if (!lod) {
    for (const sx of [-1, 1]) box(polo, [0.052, 0.15, 0.074], [sx * 0.19, 0.04, 0], 0.008, C.timberLight);
  } else {
    for (const sx of [-1, 1]) box(polo, [0.052, 0.15, 0.066], [sx * 0.19, 0.04, 0], 0, C.timberLight);
  }
  placeCloth(polo, 0.86);
  warpPart(p, { ground: true, centerX: true, centerZ: true });
  return { part: p, solid: true };
}

// ===========================================================================
// 3. birdhouse_tower — 1.1 x 2.4 x 1.1 — crooked post with 4 stacked birdhouses
// ===========================================================================
function buildBirdhouseTower(lod) {
  const p = new Part('birdhouse_tower');
  const px = (y) => 0.073 * (y - 0.10);
  const pz = (y) => 0.030 * (y - 0.10);
  // crooked post
  p.tube({
    points: [[0, 0.10, 0], [0.05, 0.85, 0.02], [0.10, 1.55, 0.04], [0.16, 2.30, 0.07]],
    radii: [0.085, 0.078, 0.068, 0.055], seg: lod ? 6 : 8, phase: 22.5, color: C.timber,
  });
  // stone base
  const stones = [
    [0.0, 0.14, -0.30, 0.24, 0.17, 0.17, C.stone, 15, !lod],
    [0.10, 0.14, 0.30, 0.22, 0.16, 0.16, C.stoneDark, -20, !lod],
    [-0.27, 0.13, 0.09, 0.16, 0.14, 0.18, C.stoneLight, 35, false],
    [0.27, 0.12, -0.12, 0.15, 0.13, 0.16, C.stone, -10, false],
    [0.0, 0.10, 0.02, 0.20, 0.11, 0.19, C.stoneDark, 0, false],
  ];
  for (const [x, y, z, a, b, c, col, yaw, det] of stones) {
    p.ico({ r: 1, detail: det ? 1 : 0, at: [x, y, z], scale: [a, b, c], rot: [0, yaw, 0], color: col });
  }
  // vine spiral around the post
  const vPts = [];
  const nV = lod ? 9 : 15;
  for (let i = 0; i < nV; i += 1) {
    const t = i / (nV - 1);
    const y = 0.26 + t * 1.38;
    const a = t * Math.PI * 2 * 2.25;
    const R = 0.10 + 0.015 * Math.sin(t * 9);
    vPts.push([px(y) + R * Math.cos(a), y, pz(y) + R * Math.sin(a)]);
  }
  p.tube({ points: vPts, radii: 0.028, seg: lod ? 4 : 5, phase: 45, color: C.moss });
  // vine leaves anchored on the spiral itself
  const leafAt = (vv, t, i) => {
    const y = 0.26 + t * 1.38;
    const a = t * Math.PI * 2 * 2.25;
    const R = 0.10 + 0.015 * Math.sin(t * 9);
    p.ico({
      r: 1, detail: 0, at: [px(y) + R * Math.cos(a), y, pz(y) + R * Math.sin(a)], scale: [0.09, 0.028, 0.062],
      rot: [15, (a * 180 / Math.PI) % 360, i % 2 ? 25 : -25], color: i % 2 ? C.mossDark : C.mossLight,
    });
  };
  const leafTs = lod ? [0.1, 0.3, 0.5, 0.7, 0.9] : [0.08, 0.24, 0.4, 0.56, 0.72, 0.9];
  leafTs.forEach((t, i) => leafAt(vPts, t, i));
  // ladder rungs on the front of the post
  const rungs = lod ? [0.38, 0.56] : [0.36, 0.52, 0.68];
  rungs.forEach((y, i) => {
    p.tube({
      points: [[px(y), y, pz(y) - 0.04], [px(y) + 0.01, y - 0.01, pz(y) - 0.21]],
      radii: [0.028, 0.024], seg: lod ? 4 : 5, phase: 45, color: C.timberLight,
    });
    if (!lod) p.ico({ r: 0.036, detail: 0, at: [px(y) + 0.01, y - 0.01, pz(y) - 0.215], scale: [1, 1, 0.6], color: C.brass });
    void i;
  });

  // birdhouse builder (local: front = -Z, origin at body centre)
  const birdhouse = ({ w, h, d, bodyCol, roofCol, trimCol, rim = true, extraWin = false }) => {
    const hb = new Part('house');
    const hbv = lod ? 0 : 0.016;
    box(hb, [w, h, d], [0, 0, 0], hbv, bodyCol);
    // gable roof: two tilted slabs + ridge cap
    for (const s of [-1, 1]) {
      box(hb, [w * 0.72, 0.05, d + 0.09], [s * w * 0.27, h / 2 + 0.035, 0], lod ? 0 : 0.01, roofCol, [0, 0, -s * 42]);
    }
    box(hb, [w * 0.11, 0.05, d + 0.10], [0, h / 2 + 0.035 + 0.241 * w, 0], 0, trimCol);
    // dark round entry hole on the front face
    hb.tube({
      points: [[0, -0.015, -d / 2 + 0.02], [0, -0.015, -d / 2 - 0.028]],
      radii: 0.064, seg: lod ? 6 : 8, phase: 22.5, color: C.ink,
    });
    if (rim && !lod) {
      hb.ring({ R: 0.078, section: ringRect(0.016, 0.02), seg: 8, rot: [90, 0, 0], at: [0, -0.015, -d / 2 - 0.012], color: trimCol });
    }
    // perch below the hole
    hb.tube({
      points: [[0, -0.095, -d / 2 + 0.02], [0, -0.095, -d / 2 - 0.10]],
      radii: [0.022, 0.018], seg: lod ? 4 : 5, phase: 45, color: trimCol,
    });
    if (!lod) hb.ico({ r: 0.028, detail: 0, at: [0, -0.095, -d / 2 - 0.10], color: C.brass });
    if (extraWin) {
      hb.tube({
        points: [[w * 0.28, 0.0, d / 2 - 0.02], [w * 0.28, 0.0, d / 2 + 0.022]],
        radii: 0.045, seg: 6, phase: 22.5, color: C.ink,
      });
    }
    return hb;
  };

  // H1 lower right, facing front
  addSub(p, birdhouse({ w: 0.44, h: 0.34, d: 0.32, bodyCol: C.timber, roofCol: C.teal, trimCol: C.brass, extraWin: !lod }), { at: [0.30, 0.74, -0.04] });
  // H2 mid left, facing front (linen with orange roof)
  addSub(p, birdhouse({ w: 0.38, h: 0.30, d: 0.30, bodyCol: C.linen, roofCol: C.orange, trimCol: C.teal }), { at: [-0.28, 1.20, 0.04] });
  box(p, [0.30, 0.09, 0.10], [-0.03, 1.17, 0.04], lod ? 0 : 0.01, C.timberDark); // mounting plank
  // H3 upper right, set back, facing front
  addSub(p, birdhouse({ w: 0.34, h: 0.28, d: 0.30, bodyCol: C.teal, roofCol: C.timberDark, trimCol: C.linen, extraWin: !lod }), { at: [0.22, 1.66, 0.34] });
  box(p, [0.12, 0.09, 0.28], [0.19, 1.64, 0.15], lod ? 0 : 0.01, C.timber);
  // H4 top left, shifted forward, facing front
  addSub(p, birdhouse({ w: 0.32, h: 0.28, d: 0.28, bodyCol: C.timberMid, roofCol: C.linen, trimCol: C.timberDark }), { at: [-0.18, 2.02, -0.26] });
  box(p, [0.30, 0.08, 0.22], [-0.02, 2.00, -0.08], lod ? 0 : 0.01, C.timberDark);

  // tin-can hat topper on the post top
  const top = new Part('topper');
  top.lathe({
    profile: lod
      ? [[0, 2.24], [0.105, 2.24], [0.112, 2.28], [0.11, 2.36], [0, 2.37]]
      : [[0, 2.24], [0.105, 2.24], [0.112, 2.27], [0.112, 2.35], [0.10, 2.375], [0, 2.38]],
    seg: lod ? 7 : 10, phase: 15,
    color: ({ band }) => (band <= 0 ? C.ironDark : band % 2 ? C.teal : C.tealLight),
  });
  top.ring({ R: 0.155, section: ringRect(0.035, 0.018), seg: lod ? 8 : 10, at: [0, 2.275, 0], color: C.tealDark });
  if (!lod) {
    top.tube({
      points: [[-0.11, 2.33, 0], [-0.07, 2.41, 0], [0, 2.43, 0], [0.07, 2.41, 0], [0.11, 2.33, 0]],
      radii: 0.016, seg: 4, phase: 45, color: C.ironDark,
    });
  }
  addSub(p, top, { rot: [0, 0, -6], pivot: [0.16, 2.24, 0.07], at: [0.16, 0, 0.07] });
  warpPart(p, { ground: true, centerX: true, centerZ: true });
  return { part: p, solid: true };
}

// ===========================================================================
// 4. festival_long_table — 3.2 x 1.0 x 1.8 — trestle table, 2 benches, feast
// ===========================================================================
function buildFestivalLongTable(lod) {
  const p = new Part('festival_long_table');
  const bv = lod ? 0.012 : 0.022;
  // tabletop: 3 thick planks
  const plankCols = [C.timber, C.timberMid, C.timber];
  for (let i = 0; i < 3; i += 1) {
    if (!lod) box(p, [2.96, 0.075, 0.27], [0, 0.7375, -0.265 + i * 0.265], 0.016, plankCols[i]);
    else box(p, [2.96, 0.075, 0.41], [0, 0.7375, i === 0 ? -0.20 : 0.20], 0, plankCols[i]);
  }
  // trestles at x = +-1.02
  for (const s of [-1, 1]) {
    const cxx = s * 1.02;
    box(p, [0.10, 0.085, 0.70], [cxx, 0.662, 0], lod ? 0 : 0.015, C.timberDark);
    for (const zs of [-1, 1]) {
      box(p, [0.09, 0.66, 0.09], [cxx, 0.335, zs * 0.17], lod ? 0 : 0.012, C.timber, [zs * 17.4, 0, 0]);
      if (!lod) box(p, [0.11, 0.09, 0.11], [cxx, 0.662, zs * 0.31], 0, C.rope);
    }
    box(p, [0.075, 0.075, 0.50], [cxx, 0.30, 0], lod ? 0 : 0.01, C.timberDark);
    p.ico({ r: 0.03, detail: 0, at: [cxx, 0.66, -0.35], scale: [1, 1, 0.6], color: C.brass });
    p.ico({ r: 0.03, detail: 0, at: [cxx, 0.66, 0.35], scale: [1, 1, 0.6], color: C.brass });
  }
  // two benches at z = +-0.74
  for (const s of [-1, 1]) {
    const bz = s * 0.74;
    if (!lod) {
      box(p, [2.70, 0.07, 0.13], [0, 0.42, bz - 0.072], 0.012, C.timber);
      box(p, [2.70, 0.07, 0.13], [0, 0.42, bz + 0.072], 0.012, C.timberMid);
    } else {
      box(p, [2.70, 0.07, 0.28], [0, 0.42, bz], 0, C.timber);
    }
    for (const x of [-0.92, 0.92]) {
      for (const zs of [-1, 1]) {
        box(p, [0.075, 0.39, 0.075], [x, 0.195, bz + zs * 0.09], 0, C.timberDark, [zs * 12.5, 0, 0]);
      }
      box(p, [0.065, 0.06, 0.27], [x, 0.17, bz], 0, C.timberDark);
    }
  }
  // woven runner with orange stripes + fringed ends
  box(p, [2.56, 0.02, 0.30], [0, 0.786, 0], 0, C.linen);
  box(p, [2.52, 0.024, 0.05], [0, 0.789, -0.095], 0, C.orange);
  box(p, [2.52, 0.024, 0.05], [0, 0.789, 0.095], 0, C.orangeDeep);
  box(p, [2.50, 0.025, 0.03], [0, 0.789, 0], 0, C.linenDark);
  for (const s of [-1, 1]) {
    box(p, [0.025, 0.16, 0.28], [s * 1.485, 0.695, 0], 0, C.linen);
    box(p, [0.03, 0.045, 0.22], [s * 1.485, 0.63, 0], 0, C.orange);
  }
  // plates (4)
  const platePos = [[-1.08, 0.275], [-0.42, -0.275], [0.40, 0.275], [1.08, -0.275]];
  const nPlates = lod ? 3 : 4;
  for (let i = 0; i < nPlates; i += 1) {
    const [x, z] = platePos[i];
    p.lathe({
      profile: lod
        ? [[0, 0], [0.11, 0], [0.12, 0.022], [0, 0.026]]
        : [[0, 0], [0.078, 0], [0.12, 0.016], [0.10, 0.032], [0, 0.024]],
      seg: lod ? 6 : 8, phase: 15, at: [x, 0.774, z],
      color: ({ band }) => (band === 2 ? C.brass : band <= 0 ? C.linenDark : C.linen),
    });
  }
  // mugs (3)
  const mugSpecs = [
    [-0.76, 0.27, C.teal], [0.08, -0.275, C.timberDark], [0.72, 0.27, C.linen],
  ].slice(0, lod ? 2 : 3);
  for (const [x, z, col] of mugSpecs) {
    p.lathe({
      profile: lod
        ? [[0, 0], [0.068, 0], [0.072, 0.16], [0, 0.155]]
        : [[0, 0], [0.062, 0], [0.072, 0.025], [0.072, 0.16], [0.06, 0.175], [0, 0.17]],
      seg: lod ? 6 : 7, phase: 15, at: [x, 0.774, z],
      color: ({ band }) => (band === 1 || band === 2 || band === 3 ? col : col === C.teal ? C.tealDark : col === C.linen ? C.linenDark : C.timber),
    });
    p.tube({
      points: [[x + 0.068, 0.905, z], [x + 0.125, 0.86, z], [x + 0.068, 0.815, z]],
      radii: 0.016, seg: lod ? 3 : 4, phase: 45, color: col,
    });
  }
  // bread board + loaf + score marks
  box(p, [0.52, 0.03, 0.28], [-0.20, 0.812, 0.0], lod ? 0 : 0.01, C.timberLight);
  p.ico({
    r: 1, detail: lod ? 0 : 1, at: [-0.20, 0.895, 0], scale: [0.24, 0.115, 0.145], rot: [0, 8, 0],
    radius: (d) => 1 + 0.045 * Math.sin(d[0] * 5 + d[2] * 2), color: C.crust,
  });
  box(p, [0.035, 0.022, 0.15], [-0.26, 0.998, 0.0], 0, C.timberDark, [0, 28, 0]);
  box(p, [0.035, 0.022, 0.15], [-0.15, 0.998, 0.0], 0, C.timberDark, [0, 28, 0]);
  if (!lod) box(p, [0.035, 0.022, 0.13], [-0.205, 1.004, 0.0], 0, C.timberDark, [0, 28, 0]);
  // flower jug + flowers
  const jx = 0.60, jz = 0.02, jy = 0.797;
  p.lathe({
    profile: lod
      ? [[0, 0], [0.09, 0], [0.13, 0.06], [0.125, 0.13], [0.085, 0.21], [0.095, 0.245], [0.075, 0.235], [0, 0.22]]
      : [[0, 0], [0.085, 0], [0.115, 0.035], [0.13, 0.10], [0.115, 0.16], [0.085, 0.20], [0.092, 0.235], [0.078, 0.238], [0.064, 0.20], [0, 0.19]],
    seg: lod ? 7 : 9, phase: 15, at: [jx, jy, jz],
    color: ({ band }) => (band % 2 ? C.teal : C.tealLight),
  });
  p.tube({
    points: [[jx + 0.10, jy + 0.09, jz], [jx + 0.17, jy + 0.14, jz], [jx + 0.15, jy + 0.21, jz], [jx + 0.085, jy + 0.225, jz]],
    radii: 0.017, seg: lod ? 3 : 4, phase: 45, color: C.teal,
  });
  const flSpecs = [
    [-0.11, 0.035, -0.05, 0.048, C.orange], [0.02, 0.055, -0.07, 0.044, C.linenLight], [0.12, 0.03, 0.04, 0.05, C.orangeDeep],
    [-0.01, 0.045, 0.07, 0.045, C.red], [0.06, 0.025, 0.0, 0.042, C.orange],
  ].slice(0, lod ? 4 : 5);
  for (const [dx, dy, dz, r, col] of flSpecs) {
    p.tube({
      points: [[jx, jy + 0.17, jz], [jx + dx * 0.5, jy + 0.16 + dy * 0.5, jz + dz * 0.5], [jx + dx, jy + 0.17 + dy, jz + dz]],
      radii: [0.012, 0.011, 0.009], seg: lod ? 3 : 4, phase: 45, color: C.moss,
    });
    p.ico({ r, detail: 0, at: [jx + dx, jy + 0.17 + dy + r * 0.4, jz + dz], scale: [1, 0.8, 1], color: col });
  }
  // banner scrap tied to the front-left trestle leg
  p.extrude({
    poly: [[-1.17, 0.46], [-0.93, 0.48], [-0.89, 0.28], [-0.98, 0.20], [-1.03, 0.28], [-1.09, 0.17], [-1.17, 0.25]],
    depth: 0.035, bevel: lod ? 0 : 0.006, at: [0, 0, -0.175], color: C.orange,
  });
  if (!lod) {
    p.ring({ R: 0.072, section: ringRect(0.018, 0.024), seg: 8, rot: [17.4, 0, 0], at: [-1.02, 0.49, -0.137], color: C.rope });
    box(p, [0.04, 0.10, 0.025], [-1.02, 0.36, -0.198], 0, C.red);
  }
  warpPart(p, { ground: true, centerX: true, centerZ: true });
  return { part: p, solid: true };
}

// ===========================================================================
// Batch definition + build
// ===========================================================================
const ASSETS = [
  {
    name: 'village_bell', solid: true, parts: (lod) => [buildVillageBell(lod).part],
    meta: {
      aether_use: 'A gable-frame village bell with a shingled teal roof, brass-capped log beam, bronze bell, clapper and an orange-tasselled pull rope.',
      wave: 2, lane: 'W2-F', theme: 'village', tags: ['village_life', 'village'],
    },
  },
  {
    name: 'clothesline', solid: true, parts: (lod) => [buildClothesline(lod).part],
    meta: {
      aether_use: 'Two forked timber poles holding a sagging clothesline with four pegged cloths, one flapping in the breeze.',
      wave: 2, lane: 'W2-F', theme: 'village', tags: ['village_life', 'village'],
    },
  },
  {
    name: 'birdhouse_tower', solid: true, parts: (lod) => [buildBirdhouseTower(lod).part],
    meta: {
      aether_use: 'A crooked timber post stacked with four mismatched birdhouses, a tin-can hat topper, vines and ladder rungs.',
      wave: 2, lane: 'W2-F', theme: 'village', tags: ['village_life', 'village'],
    },
  },
  {
    name: 'festival_long_table', solid: true, parts: (lod) => [buildFestivalLongTable(lod).part],
    meta: {
      aether_use: 'A festival trestle table with two benches, a striped woven runner, plates, mugs, bread, a flower jug and a banner scrap.',
      wave: 2, lane: 'W2-F', theme: 'village', tags: ['village_life', 'village'],
    },
  },
];

function pack(rawFile, outDir, idOut, ratio = 1.0) {
  execFileSync(process.execPath, [
    path.join(PIPE, 'lod.mjs'), '--in', rawFile, '--out-dir', outDir, '--id', idOut, '--ratios', String(ratio),
  ], { stdio: 'inherit' });
}

function worldStats(file) {
  const { json } = readGlb(file);
  const nodes = json.nodes ?? [];
  const parent = new Array(nodes.length).fill(-1);
  nodes.forEach((n, i) => (n.children ?? []).forEach((c) => { parent[c] = i; }));
  const off = (i) => { const t = [0, 0, 0]; for (let k = i; k >= 0; k = parent[k]) { const v = nodes[k].translation ?? [0, 0, 0]; t[0] += v[0]; t[1] += v[1]; t[2] += v[2]; } return t; };
  let tris = 0; const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  nodes.forEach((n, i) => {
    if (n.mesh === undefined) return;
    const o = off(i);
    for (const prim of json.meshes[n.mesh].primitives ?? []) {
      tris += Math.round((json.accessors[prim.indices]?.count ?? 0) / 3);
      const acc = json.accessors[prim.attributes.POSITION];
      for (let c = 0; c < 3; c += 1) { min[c] = Math.min(min[c], acc.min[c] + o[c]); max[c] = Math.max(max[c], acc.max[c] + o[c]); }
    }
  });
  return { tris, min, max, size: [0, 1, 2].map((c) => max[c] - min[c]) };
}

function buildAsset(def) {
  fs.mkdirSync(RAW, { recursive: true });
  const outDir = path.join(OUT, def.name);
  fs.mkdirSync(outDir, { recursive: true });
  const raw0 = path.join(RAW, `${def.name}_raw0.glb`);
  const raw1 = path.join(RAW, `${def.name}_raw1.glb`);
  writeProp(raw0, def.name, def.parts(0));
  writeProp(raw1, def.name, def.parts(1));
  pack(raw0, outDir, def.name);
  const tmp = path.join(RAW, '_lods');
  fs.mkdirSync(tmp, { recursive: true });
  pack(raw1, tmp, `${def.name}_auth1`);
  fs.copyFileSync(path.join(tmp, `${def.name}_auth1_lod0.glb`), path.join(outDir, `${def.name}_lod1.glb`));
  const s0 = worldStats(path.join(outDir, `${def.name}_lod0.glb`));
  const s1 = worldStats(path.join(outDir, `${def.name}_lod1.glb`));
  const sidecar = {
    id: def.name,
    size_m: s0.size.map((v) => Number(v.toFixed(2))),
    place: 'floor',
    solid: def.solid,
    tris_lod0: s0.tris,
    tris_lod1: s1.tris,
    ...def.meta,
  };
  fs.writeFileSync(path.join(outDir, `${def.name}.json`), JSON.stringify(sidecar, null, 2) + '\n');
  console.log(`${def.name}: lod0=${s0.tris} lod1=${s1.tris} (${(s1.tris / s0.tris * 100).toFixed(1)}%) size=${s0.size.map((v) => v.toFixed(2)).join('x')} min_y=${s0.min[1].toFixed(3)} min=[${s0.min.map((v) => v.toFixed(2)).join(',')}] max=[${s0.max.map((v) => v.toFixed(2)).join(',')}]`);
}

const only = process.argv.slice(2).filter((a) => !a.startsWith('-'));
for (const def of ASSETS) {
  if (only.length > 0 && !only.includes(def.name)) continue;
  buildAsset(def);
}
