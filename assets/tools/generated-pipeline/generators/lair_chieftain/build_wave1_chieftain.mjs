// build_wave1_chieftain.mjs — Wave 1 lane W1-J (lair_chieftain, boss SIEGE_CHIEFTAIN).
// Deterministic generator: 5 floor assets, authored LOD0 + LOD1, packed through lod.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds, rng, DEG, shade } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');
const REPO = path.resolve(PIPE, '../../..');
const FOLDER = 'lair_chieftain';
const RAW = path.join(REPO, '_work/generated_assets', FOLDER, 'raw');
const OUT = path.join(REPO, 'aether/assets/models/generated', FOLDER);

// Palette: hide/timber, weathered stone, aged brass, linen/hide, war-red accent (sat <= 0.62).
const C = {
  timber: '#6B4A32',
  timberDark: '#523826',
  timberDeep: '#473226',
  timberLight: '#7E5A3E',
  hide: '#6F4B34',
  hideDark: '#573A2A',
  hideLight: '#836044',
  hideDeep: '#402E25',
  stone: '#8A8172',
  stoneMid: '#7A7264',
  stoneDark: '#666055',
  stoneLight: '#9C9384',
  brass: '#B08846',
  brassDark: '#8C6A36',
  brassLight: '#C19A57',
  linen: '#D9C9A8',
  linenDark: '#BFAE8C',
  bone: '#E4D5B2',
  boneDark: '#C6B590',
  red: '#B85348',
  redDark: '#9A463D',
  rope: '#9C8A6B',
  ropeDark: '#7E6E54',
  iron: '#4F565A',
  ironLight: '#646B6F',
  leather: '#7A573B',
  shadow: '#2F2C2D',
};

// ---------- geometry helpers ----------
function xfPt(p, { rot = [0, 0, 0], at = [0, 0, 0], pivot = [0, 0, 0] }) {
  let x = p[0] - pivot[0], y = p[1] - pivot[1], z = p[2] - pivot[2];
  const [rx, rz, ry] = [rot[0] * DEG, rot[2] * DEG, rot[1] * DEG];
  [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
  [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)];
  [x, z] = [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)];
  return [x + pivot[0] + at[0], y + pivot[1] + at[1], z + pivot[2] + at[2]];
}

function place(part, opts) {
  for (const t of part.tris) t.v = t.v.map((v) => xfPt(v, opts));
  return part;
}

function merge(dst, src) {
  dst.tris.push(...src.tris);
  return dst;
}

function recenter(part, { ground = true, cx = true, cz = true } = {}) {
  const b = bounds([part]);
  const dx = cx ? -(b.min[0] + b.max[0]) / 2 : 0;
  const dz = cz ? -(b.min[2] + b.max[2]) / 2 : 0;
  const dy = ground ? -b.min[1] : 0;
  if (dx || dy || dz) for (const t of part.tris) t.v = t.v.map((v) => [v[0] + dx, v[1] + dy, v[2] + dz]);
  return part;
}

const box = (p, size, at, color, { bevel = 0, rot = [0, 0, 0] } = {}) =>
  p.box({ size, at, bevel, color, rot });
const bar = (p, a, b, r0, r1, seg, color) =>
  p.tube({ points: [a, b], radii: r1 === undefined ? r0 : [r0, r1], seg, phase: 45, color });
const polyTube = (p, pts, radii, seg, color) => p.tube({ points: pts, radii, seg, phase: 45, color });
const sleeve = (p, a, b, r, seg, color) => p.tube({ points: [a, b], radii: r, seg, phase: 45, color });
const ringRect = (dr, dy) => [[-dr, -dy], [dr, -dy], [dr, dy], [-dr, dy]];

// ===========================================================================
// 1. lair_raid_war_tent — 5.0 x 3.8 x 4.4 — open-front hide war tent
// ===========================================================================
function buildWarTent(lod) {
  const p = new Part('lair_raid_war_tent');
  const r = rng(1101);
  const APEX_Y = 3.68;
  const DX = 2.40, DY = 3.62;
  const SLOPE_DEG = -Math.atan2(DY, DX) / DEG; // -56.46
  const SLEN = Math.hypot(DX, DY); // 4.34
  const DEPTH = 4.10, ZC = 0.02;
  const zHalf = DEPTH / 2;

  // ---- roof + side walls: stitched hide panels built in slope-local coords ----
  const roofSide = (side) => {
    const rp = new Part('roof_side');
    const ny = side > 0 ? 1 : -1; // local outward normal sign
    const strips = lod ? 3 : 4;
    const stripCols = [C.hide, C.hideLight, C.hideDark, C.hide];
    const sl = DEPTH / strips;
    for (let i = 0; i < strips; i += 1) {
      const zc = -zHalf + sl * (i + 0.5);
      box(rp, [SLEN + 0.10, 0.12, sl + 0.04], [SLEN / 2 - 0.05, 0, zc], stripCols[(i + (side > 0 ? 0 : 1)) % stripCols.length]);
    }
    // stitched seams between hide strips
    const seamN = strips - 1;
    for (let i = 0; i < seamN; i += 1) {
      const zs = -zHalf + sl * (i + 1);
      const count = lod ? 4 : 7;
      for (let k = 0; k < count; k += 1) {
        const s = 0.28 + k * ((SLEN - 0.5) / (count - 1));
        box(rp, [0.13, 0.035, 0.05], [s, ny * 0.075, zs], k % 2 ? C.linen : C.linenDark, { rot: [0, k % 2 ? 24 : -24, 0] });
      }
    }
    // hide patches
    const patches = lod
      ? [
        [1.30, 0.50, 0.52, 0.44, C.linenDark, 8],
        [2.95, -1.10, 0.46, 0.40, C.hideDark, -6],
        [0.85, -1.15, 0.42, 0.38, C.linen, -9],
      ]
      : [
        [0.75, 1.15, 0.44, 0.42, C.linen, 6],
        [1.95, 0.55, 0.56, 0.46, C.hideLight, -8],
        [0.95, -0.85, 0.42, 0.40, C.linenDark, 12],
        [2.55, -1.10, 0.52, 0.44, C.hideDark, -5],
        [3.35, 0.35, 0.40, 0.38, C.linen, 9],
        [2.10, 1.35, 0.46, 0.36, C.hideLight, -11],
      ];
    for (const [s, z, w, h, col, yaw] of patches) {
      box(rp, [w, 0.04, h], [s, ny * 0.08, z], col, { rot: [0, yaw, 0] });
    }
    // visible stitches around the largest patches
    const stitchPatches = lod ? patches.slice(0, 1) : patches;
    for (const [s, z, w, h, , yaw] of stitchPatches) {
      const yawR = yaw * DEG;
      const cx = Math.cos(yawR), sx = Math.sin(yawR);
      for (const [ds, dz] of [[-w * 0.42, 0], [w * 0.42, 0], [0, -h * 0.42], [0, h * 0.42]]) {
        const wx = s + ds * cx + dz * sx;
        const wz = z - ds * sx + dz * cx;
        box(rp, [0.14, 0.03, 0.05], [wx, ny * 0.10, wz], C.linenDark, { rot: [0, yaw + (dz === 0 ? 0 : 90), 0] });
      }
    }
    return { rp, ny };
  };

  const rightRoof = roofSide(1);
  const leftRoof = roofSide(-1);
  // red war-paint zigzag on the right roof panel
  function addZigzag(rp, ny, segs) {
    const sVals = [0.72, 1.32];
    const z0 = -1.86;
    const dz = 0.30;
    for (let i = 0; i < segs; i += 1) {
      const sA = i % 2 === 0 ? sVals[0] : sVals[1];
      const sB = i % 2 === 0 ? sVals[1] : sVals[0];
      const cs = (sA + sB) / 2, cz = z0 + dz * (i + 0.5);
      const ds = sB - sA;
      const len = Math.hypot(ds, dz) + 0.07;
      const ang = Math.atan2(ds, dz) / DEG;
      box(rp, [0.154, 0.035, len], [cs, ny * 0.085, cz], i % 2 ? C.redDark : C.red, { rot: [0, -ang, 0] });
    }
  }
  addZigzag(rightRoof.rp, rightRoof.ny, lod ? 4 : 6);
  // small red chevron marks on the left roof panel (back/side view)
  for (let i = 0; i < (lod ? 1 : 2); i += 1) {
    const zc = 0.85 + i * 0.45;
    box(leftRoof.rp, [0.14, 0.035, 0.52], [1.05, leftRoof.ny * 0.085, zc], C.red, { rot: [0, 34, 0] });
    box(leftRoof.rp, [0.14, 0.035, 0.52], [1.05, leftRoof.ny * 0.085, zc + 0.28], C.redDark, { rot: [0, -34, 0] });
  }

  place(rightRoof.rp, { rot: [0, 0, SLOPE_DEG], at: [0, APEX_Y, ZC] });
  place(leftRoof.rp, { rot: [0, 0, -180 - SLOPE_DEG], at: [0, APEX_Y, ZC] });
  merge(p, rightRoof.rp);
  merge(p, leftRoof.rp);

  // ridge hide cap strip
  box(p, [0.42, 0.09, DEPTH + 0.06], [0, APEX_Y + 0.075, ZC], C.hideDark);

  // ---- interior: shadowed back wall + dark floor ----
  const backZ = 1.80;
  p.extrude({
    poly: [[-2.40, 0.02], [2.40, 0.02], [0, 3.64]],
    depth: 0.08, bevel: 0, at: [0, 0, backZ], color: C.shadow,
  });
  box(p, [4.5, 0.06, 3.86], [0, 0.03, -0.16], C.hideDeep);
  // exterior rear gable (closed hide back wall, facing +Z)
  const rearZ = 2.04;
  p.extrude({
    poly: [[-2.36, 0.06], [2.36, 0.06], [2.30, 0.16], [0, 3.56]],
    depth: 0.10, bevel: lod ? 0 : 0.02, at: [0, 0, rearZ], color: C.hideLight,
  });
  // painted pictograms on the rear gable (red chevrons + linen tusk ticks)
  for (const [x, y, w, h, col, rz] of [
    [-0.52, 1.42, 0.10, 0.44, C.red, 30], [-0.30, 1.42, 0.10, 0.44, C.redDark, -30],
    [0.46, 0.92, 0.085, 0.34, C.linen, 16], [0.60, 0.92, 0.085, 0.34, C.linen, 26],
    [0.0, 2.16, 0.36, 0.11, C.redDark, 0],
  ]) {
    box(p, [w, h, 0.04], [x, y, rearZ + 0.07], col, { rot: [0, 0, rz] });
  }
  if (!lod) {
    // sewn hide patch on the rear gable
    box(p, [0.52, 0.44, 0.04], [0.78, 1.55, rearZ + 0.068], C.linenDark, { rot: [0, 0, -7] });
    for (const [dx, dy] of [[-0.20, 0], [0.20, 0], [0, -0.16], [0, 0.16]]) {
      box(p, [0.14, 0.03, 0.045], [0.78 + dx, 1.55 + dy, rearZ + 0.08], C.linen, { rot: [0, 0, dx === 0 ? 90 : -7] });
    }
  }
  // inner shadow drapes flanking the entrance (inside the opening)
  for (const s of [-1, 1]) {
    box(p, [0.16, 1.35, 0.08], [s * 1.04, 0.75, -1.72], C.shadow, { rot: [0, 0, s * 6] });
  }

  // ---- front gable panels with open doorway (facing -Z) ----
  const frontZ = -2.04;
  const rightGable = [[0, 2.82], [0.48, 2.46], [0.88, 1.56], [0.96, 0.06], [2.30, 0.06], [2.30, 0.10], [0, 3.60]];
  const leftGable = rightGable.map(([x, y]) => [-x, y]);
  p.extrude({ poly: rightGable, depth: 0.10, bevel: lod ? 0 : 0.02, at: [0, 0, frontZ], color: C.hide });
  p.extrude({ poly: leftGable, depth: 0.10, bevel: lod ? 0 : 0.02, at: [0, 0, frontZ], color: C.hideLight });

  // stitched doorway edge + red war marks on the gable
  for (const s of [-1, 1]) {
    const pts = lod
      ? [[0.93, 0.55], [0.88, 1.45], [0.55, 2.25]]
      : [[0.94, 0.25], [0.92, 0.85], [0.86, 1.5], [0.66, 2.05], [0.44, 2.44]];
    for (const [x, y] of pts) {
      box(p, [0.15, 0.055, 0.035], [s * (x + 0.03), y, frontZ - 0.065], C.linenDark, { rot: [0, 0, s * 18] });
    }
  }
  if (!lod) {
    // gable corner pictograms (red chevrons, no letters)
    for (const s of [-1, 1]) {
      box(p, [0.09, 0.42, 0.035], [s * 1.42, 1.05, frontZ - 0.065], C.red, { rot: [0, 0, -s * 30] });
      box(p, [0.09, 0.42, 0.035], [s * 1.62, 1.05, frontZ - 0.065], C.redDark, { rot: [0, 0, s * 30] });
    }
  } else {
    for (const s of [-1, 1]) {
      box(p, [0.10, 0.40, 0.035], [s * 1.52, 1.05, frontZ - 0.065], C.red, { rot: [0, 0, -s * 30] });
    }
  }

  // ---- pulled-back door flap (hinged at right door edge, swung out toward -Z) ----
  const flap = new Part('flap');
  const flapPoly = [[-0.64, 0.10], [-0.06, 0.08], [-0.06, 2.15], [-0.60, 1.45]];
  flap.extrude({ poly: flapPoly, depth: 0.07, bevel: 0, color: C.hideLight });
  box(flap, [0.30, 0.36, 0.045], [-0.36, 0.85, 0.045], C.linenDark);
  box(flap, [0.24, 0.08, 0.035], [-0.36, 0.98, 0.068], C.red, { rot: [0, 0, 26] });
  box(flap, [0.24, 0.08, 0.035], [-0.36, 0.72, 0.068], C.redDark, { rot: [0, 0, -26] });
  if (!lod) {
    for (const y of [0.35, 1.35, 1.85]) box(flap, [0.09, 0.20, 0.03], [-0.07, y, 0.0], C.rope, { rot: [0, 0, 0] });
  }
  place(flap, { rot: [0, -48, 0], at: [0.94, 0.04, frontZ - 0.02] });
  merge(p, flap);
  // rope tie holding the flap open to the right front pole
  polyTube(p, [[0.97, 1.12, frontZ - 0.20], [1.14, 1.14, frontZ - 0.12], [1.28, 1.22, frontZ - 0.05]], [0.028, 0.028, 0.028], 4, C.rope);

  // ---- timber frame: ridge pole + 6 lashed poles ----
  const poleSeg = lod ? 4 : 6;
  const FRONT_POLE_Z = -2.10;
  const BACK_POLE_Z = 2.12;
  // ridge pole (crooked)
  polyTube(p, [[0, 3.50, -2.16], [-0.03, 3.55, -0.5], [0.02, 3.53, 0.8], [0, 3.51, 2.17]], [0.105, 0.105, 0.10, 0.10], poleSeg, C.timber);
  // front + back A-frames
  for (const [pz, capCol] of [[FRONT_POLE_Z, C.timberDark], [BACK_POLE_Z, C.timber]]) {
    for (const s of [-1, 1]) {
      polyTube(p, [[s * 2.34, 0.05, pz], [s * 1.34, 1.72, pz], [s * 0.06, 3.50, pz]], [0.085, 0.082, 0.078], poleSeg, capCol);
    }
  }
  // side eave rails along the wall slope
  for (const s of [-1, 1]) {
    polyTube(p, [[s * 2.31, 0.36, -2.05], [s * 2.33, 0.40, -0.4], [s * 2.29, 0.36, 1.1], [s * 2.31, 0.38, 2.05]], [0.07, 0.072, 0.068, 0.07], poleSeg, C.timberLight);
  }
  // lashings: rope sleeves at joints + cross wraps
  const lashSleeves = [
    [[0, 3.50, -1.93], [0, 3.50, -1.76], 0.125],
    [[0, 3.51, 1.86], [0, 3.51, 2.03], 0.125],
    [[-2.31, 0.36, -1.98], [-2.31, 0.37, -1.82], 0.092],
    [[2.31, 0.36, -1.98], [2.31, 0.37, -1.82], 0.092],
    [[-2.31, 0.38, 1.88], [-2.31, 0.39, 2.02], 0.092],
    [[2.31, 0.38, 1.88], [2.31, 0.39, 2.02], 0.092],
  ];
  if (!lod) {
    lashSleeves.push(
      [[-1.72, 1.25, FRONT_POLE_Z], [-1.60, 1.42, FRONT_POLE_Z], 0.095],
      [[1.72, 1.25, FRONT_POLE_Z], [1.60, 1.42, FRONT_POLE_Z], 0.095],
      [[-1.72, 1.25, BACK_POLE_Z], [-1.60, 1.42, BACK_POLE_Z], 0.095],
      [[1.72, 1.25, BACK_POLE_Z], [1.60, 1.42, BACK_POLE_Z], 0.095],
    );
  }
  for (const [a, b, rad] of lashSleeves) sleeve(p, a, b, rad, lod ? 4 : 5, C.rope);
  // apex lashing blocks
  box(p, [0.34, 0.20, 0.22], [0, 3.46, FRONT_POLE_Z], C.ropeDark, { bevel: lod ? 0 : 0.02 });
  box(p, [0.34, 0.20, 0.22], [0, 3.46, BACK_POLE_Z], C.ropeDark, { bevel: lod ? 0 : 0.02 });
  if (!lod) {
    box(p, [0.22, 0.14, 0.22], [-2.30, 0.36, -1.90], C.rope, { rot: [0, 0, 35] });
    box(p, [0.22, 0.14, 0.22], [2.30, 0.36, -1.90], C.rope, { rot: [0, 0, -35] });
    box(p, [0.22, 0.14, 0.22], [-2.30, 0.37, 1.95], C.rope, { rot: [0, 0, -35] });
    box(p, [0.22, 0.14, 0.22], [2.30, 0.37, 1.95], C.rope, { rot: [0, 0, 35] });
  }

  // ---- tusk ornaments flanking the entrance ----
  const tuskSeg = lod ? 4 : 6;
  const tuskPts = [
    [0.98, 1.02, -2.14], [1.12, 1.28, -2.22], [1.26, 1.58, -2.24], [1.34, 1.88, -2.20], [1.36, 2.12, -2.14],
  ];
  const tuskRad = lod ? [0.115, 0.10, 0.06, 0.012] : [0.118, 0.105, 0.085, 0.058, 0.030, 0.010];
  for (const s of [-1, 1]) {
    const pts = lod ? [tuskPts[0], tuskPts[1], tuskPts[3], tuskPts[4]].map(([x, y, z]) => [x * s, y, z]) : tuskPts.map(([x, y, z]) => [x * s, y, z]);
    polyTube(p, pts, tuskRad, tuskSeg, C.bone);
    // brass collar + dark mount block on the gable
    sleeve(p, [s * 0.99, 1.02, -2.14], [s * 1.07, 1.17, -2.19], 0.138, lod ? 4 : 6, C.brass);
    box(p, [0.26, 0.24, 0.09], [s * 0.97, 0.98, -2.09], C.timberDark, { bevel: lod ? 0 : 0.02 });
    if (!lod) {
      // red painted band near the tusk tip
      sleeve(p, [s * 1.33, 1.81, -2.216], [s * 1.35, 1.94, -2.19], 0.070, 5, C.red);
    }
  }

  // ---- ground stakes, rope pegs, guy ropes ----
  const stakes = [[-2.52, -1.55], [2.52, -1.55], [-2.52, 1.55], [2.52, 1.55], [-2.54, 0.0], [2.54, 0.0]];
  for (const [sx, sz] of stakes) {
    const s = Math.sign(sx);
    bar(p, [sx, 0.0, sz], [sx + s * 0.05, 0.36, sz], 0.055, 0.042, lod ? 4 : 5, C.timberDark);
    // rope from eave rail to stake top
    polyTube(p, [[s * 2.36, 0.34, sz * 0.98], [s * 2.46, 0.30, sz], [sx + s * 0.04, 0.33, sz]], [0.030, 0.030, 0.030], lod ? 3 : 4, C.rope);
    if (!lod) {
      // peg head wedge + wrap
      box(p, [0.15, 0.05, 0.06], [sx + s * 0.045, 0.34, sz], C.ropeDark, { rot: [0, 0, -s * 10] });
    }
  }
  // two front guy ropes from the front ridge to short front pegs
  for (const s of [-1, 1]) {
    const pegX = s * 0.86, pegZ = -2.30;
    bar(p, [pegX, 0, pegZ], [pegX + s * 0.03, 0.26, pegZ], 0.048, 0.038, lod ? 4 : 5, C.timberDark);
    polyTube(p, [[s * 0.20, 3.48, -2.12], [s * 0.50, 2.3, -2.28], [pegX, 0.25, pegZ]], [0.030, 0.030, 0.030], lod ? 3 : 4, C.rope);
  }

  // ---- extra hide roof ridge stitching / patches (LOD0 richness) ----
  if (!lod) {
    // rope wraps around the ridge pole, pegged down mid-span
    for (const z of [-1.0, 0.25, 1.35]) {
      sleeve(p, [0, 3.50, z - 0.07], [0, 3.50, z + 0.07], 0.14, 6, C.rope);
    }
    // fur/linen trim strips hanging from the eave rails
    for (const s of [-1, 1]) {
      for (let k = 0; k < 4; k += 1) {
        const z = -1.5 + k * 1.02;
        box(p, [0.05, 0.26, 0.20], [s * 2.36, 0.22, z], k % 2 ? C.linenDark : C.hideDark, { rot: [0, 0, s * 8] });
      }
    }
  }

  recenter(p);
  return p;
}

// ===========================================================================
// 2. lair_raid_totem — 1.6 x 4.5 x 1.5 — tusked painted totem
// ===========================================================================
function buildTotem(lod) {
  const p = new Part('lair_raid_totem');
  const r = rng(2202);

  // ---- stone base ----
  box(p, [1.34, 0.20, 1.14], [0, 0.10, 0], C.stone, { bevel: 0.05 });
  box(p, [1.10, 0.16, 0.92], [0.02, 0.28, 0.01], C.stoneMid, { bevel: 0.045 });
  // corner rocks / chips
  const rocks = lod
    ? [[-0.62, 0.07, -0.50, 0.14, C.stoneDark], [0.60, 0.07, 0.48, 0.13, C.stoneLight]]
    : [
      [-0.62, 0.07, -0.50, 0.14, C.stoneDark], [0.61, 0.07, 0.49, 0.13, C.stoneLight],
      [0.58, 0.07, -0.52, 0.12, C.stoneMid], [-0.58, 0.07, 0.52, 0.12, C.stoneDark],
    ];
  for (const [x, y, z, rad, col] of rocks) {
    p.ico({ r: rad, detail: 0, at: [x, y + 0.03, z], scale: [1.15, 0.75, 1.0], rot: [0, r() * 90, 0], color: col });
  }

  // ---- 4 stacked carved blocks ----
  const bevelB = lod ? 0 : 0.05;
  const blocks = [
    { y0: 0.36, h: 0.96, w: 1.12, d: 0.92, x: 0.0, col: C.hideDark },
    { y0: 1.30, h: 0.90, w: 1.00, d: 0.84, x: 0.015, col: C.hide },
    { y0: 2.18, h: 0.86, w: 0.90, d: 0.76, x: -0.01, col: C.hideLight },
    { y0: 3.02, h: 0.88, w: 0.98, d: 0.90, x: 0.0, col: C.hideLight },
  ];
  for (const b of blocks) box(p, [b.w, b.h, b.d], [b.x, b.y0 + b.h / 2, 0], b.col, { bevel: bevelB });
  // shadow seams between blocks
  box(p, [0.84, 0.055, 0.70], [0, 1.31, 0], C.shadow);
  box(p, [0.76, 0.055, 0.64], [0, 2.19, 0], C.shadow);
  box(p, [0.82, 0.05, 0.70], [0, 3.03, 0], C.shadow);

  // carved timber trim strips at block corners / edges
  if (!lod) {
    for (const b of blocks) {
      box(p, [b.w + 0.035, 0.075, 0.085], [b.x, b.y0 + 0.09, -b.d / 2 - 0.02], C.timberDark);
      box(p, [b.w + 0.035, 0.075, 0.085], [b.x, b.y0 + 0.09, b.d / 2 + 0.02], C.timberDark);
      for (const s of [-1, 1]) {
        box(p, [0.07, 0.42, b.d + 0.03], [b.x + s * (b.w / 2 + 0.015), b.y0 + b.h * 0.58, 0], C.timber, { bevel: 0.015 });
      }
    }
  }

  // ---- brass ring collar between lower and mid block ----
  box(p, [1.01, 0.13, 0.87], [0.005, 2.235, 0], C.brass, { bevel: lod ? 0 : 0.04 });
  if (!lod) {
    for (const s of [-1, 1]) {
      box(p, [0.06, 0.16, 0.10], [s * 0.47, 2.235, -0.40], C.brassLight, { bevel: 0.02 });
      box(p, [0.06, 0.16, 0.10], [s * 0.47, 2.235, 0.40], C.brassLight, { bevel: 0.02 });
    }
  }

  // ---- big curved tusks at mid block (block 2), protruding forward ----
  const tuskSeg = lod ? 4 : 8;
  const tuskFull = [
    [0.46, 1.72, -0.16], [0.60, 1.70, -0.42], [0.72, 1.80, -0.64], [0.78, 2.02, -0.76], [0.74, 2.28, -0.78], [0.66, 2.44, -0.72],
  ];
  const tuskLite = [tuskFull[0], tuskFull[1], tuskFull[3], tuskFull[5]];
  const radFull = [0.15, 0.14, 0.115, 0.085, 0.055, 0.020];
  const radLite = [0.15, 0.135, 0.075, 0.014];
  for (const s of [-1, 1]) {
    const pts = (lod ? tuskLite : tuskFull).map(([x, y, z]) => [x * s, y, z]);
    polyTube(p, pts, lod ? radLite : radFull, tuskSeg, C.bone);
    // brass base socket
    sleeve(p, [s * 0.46, 1.72, -0.16], [s * 0.555, 1.705, -0.345], 0.168, lod ? 4 : 8, C.brassDark);
    // red painted band near the tip
    sleeve(p, [s * 0.775, 2.06, -0.765], [s * 0.745, 2.27, -0.785], 0.092, lod ? 4 : 8, C.red);
    // brass ring around the tusk curve
    sleeve(p, [s * 0.705, 1.83, -0.635], [s * 0.745, 1.94, -0.715], 0.118, lod ? 4 : 8, C.brass);
  }

  // ---- carved head: brows, eye sockets, nose, mouth, teeth ----
  const faceZ = -0.45;
  box(p, [0.86, 0.13, 0.12], [0, 3.64, faceZ - 0.04], C.timberDark, { bevel: lod ? 0 : 0.025 });
  for (const s of [-1, 1]) {
    box(p, [0.22, 0.16, 0.07], [s * 0.24, 3.48, faceZ - 0.03], C.shadow);
    box(p, [0.09, 0.07, 0.055], [s * 0.24, 3.48, faceZ - 0.06], C.red);
  }
  box(p, [0.19, 0.26, 0.18], [0, 3.31, faceZ - 0.05], C.hideDark, { bevel: lod ? 0 : 0.03 });
  box(p, [0.64, 0.14, 0.08], [0, 3.15, faceZ - 0.015], C.shadow);
  const teeth = lod ? [-0.24, -0.08, 0.08, 0.24] : [-0.24, -0.08, 0.08, 0.24];
  for (const tx of teeth) box(p, [0.09, 0.13, 0.06], [tx, 3.135, faceZ - 0.035], C.bone);

  // head side ears/knobs
  for (const s of [-1, 1]) {
    box(p, [0.12, 0.30, 0.34], [s * 0.53, 3.42, -0.04], C.timber, { bevel: lod ? 0 : 0.025 });
    if (!lod) box(p, [0.05, 0.14, 0.14], [s * 0.60, 3.42, -0.04], C.red);
  }

  // ---- jagged crown of spikes ----
  box(p, [1.02, 0.16, 0.94], [0, 3.94, 0], C.timber, { bevel: lod ? 0 : 0.04 });
  box(p, [1.05, 0.06, 0.97], [0, 3.86, 0], C.red);
  const spikes = lod
    ? [
      [0.0, 0.0, 0.62, 0.090, C.timberDark], [-0.36, 0.12, 0.46, 0.080, C.boneDark],
      [0.36, -0.12, 0.48, 0.080, C.timberDark], [0.10, 0.33, 0.34, 0.065, C.boneDark],
      [-0.12, -0.32, 0.36, 0.065, C.timberDark], [0.42, 0.24, 0.34, 0.065, C.boneDark],
    ]
    : [
      [0.0, 0.0, 0.62, 0.095, C.timberDark], [-0.36, 0.12, 0.46, 0.080, C.boneDark],
      [0.36, -0.12, 0.48, 0.080, C.timberDark], [0.42, 0.24, 0.34, 0.065, C.boneDark],
      [-0.42, -0.24, 0.36, 0.065, C.timberDark], [0.08, 0.34, 0.38, 0.070, C.boneDark],
      [-0.10, -0.34, 0.40, 0.070, C.timberDark],
    ];
  for (const [sx, sz, len, rad, col] of spikes) {
    const base = [sx * 0.85, 3.98, sz * 0.85];
    const tip = [sx * 1.20, 3.98 + len, sz * 1.20];
    polyTube(p, [base, tip], [rad, 0.014], lod ? 4 : 5, col);
  }
  // brass crown studs
  for (const [sx, sz] of (lod ? [[-0.40, 0.40], [0.40, -0.40]] : [[-0.40, 0.40], [0.40, -0.40], [0.40, 0.40], [-0.40, -0.40]])) {
    p.ico({ r: 0.055, detail: 0, at: [sx, 3.94, sz], scale: [1, 0.7, 1], color: C.brass });
  }

  // ---- pictograms (red war paint + linen tusk/chevron marks) ----
  const paint = (sz, x, y, z, col, rz, face = 'front') => {
    if (face === 'front') box(p, [sz[0], sz[1], 0.04], [x, y, z], col, { rot: [0, 0, rz] });
    else box(p, [0.04, sz[0], sz[1]], [z, y, x], col, { rot: [rz * DEG, 0, 0] });
  };
  // block 1 front: big red chevron + linen tusk marks
  const f1 = -0.92 / 2 - 0.035;
  box(p, [0.10, 0.42, 0.04], [-0.22, 0.92, f1], C.red, { rot: [0, 0, -32] });
  box(p, [0.10, 0.42, 0.04], [0.02, 0.92, f1], C.red, { rot: [0, 0, 32] });
  box(p, [0.10, 0.42, 0.04], [0.28, 0.92, f1], C.redDark, { rot: [0, 0, -32] });
  box(p, [0.10, 0.42, 0.04], [0.52, 0.92, f1], C.redDark, { rot: [0, 0, 32] });
  if (!lod) {
    // linen tusk pictogram bundle on block 1
    box(p, [0.026, 0.34, 0.035], [-0.36, 0.62, f1], C.linen, { rot: [0, 0, 14] });
    box(p, [0.026, 0.34, 0.035], [-0.26, 0.62, f1], C.linen, { rot: [0, 0, 22] });
    box(p, [0.026, 0.34, 0.035], [0.36, 0.62, f1], C.linen, { rot: [0, 0, -14] });
    box(p, [0.026, 0.34, 0.035], [0.46, 0.62, f1], C.linen, { rot: [0, 0, -22] });
  }
  // side chevrons on block 1
  for (const s of [-1, 1]) {
    box(p, [0.04, 0.11, 0.42], [s * 0.585, 0.95, 0.0], C.red, { rot: [0, 0, 0] });
    box(p, [0.04, 0.11, 0.24], [s * 0.585, 0.95, -0.20], C.red, { rot: [-34 * DEG, 0, 0] });
    box(p, [0.04, 0.11, 0.24], [s * 0.585, 0.95, 0.20], C.red, { rot: [34 * DEG, 0, 0] });
    if (!lod) box(p, [0.04, 0.22, 0.30], [s * 0.60, 0.66, 0.0], C.linenDark);
  }
  // block 2 front: linen tusk pictograms + red band
  const f2 = -0.84 / 2 - 0.035;
  box(p, [0.84, 0.07, 0.04], [0.01, 2.09, f2 + 0.02], C.redDark);
  if (!lod) {
    for (const s of [-1, 1]) {
      box(p, [0.06, 0.34, 0.04], [s * 0.24, 1.86, f2], C.linen, { rot: [0, 0, s * 18] });
      box(p, [0.05, 0.22, 0.04], [s * 0.34, 1.70, f2], C.linenDark, { rot: [0, 0, s * 44] });
      box(p, [0.06, 0.30, 0.04], [s * 0.42, 1.52, f2], C.red, { rot: [0, 0, -s * 26] });
      // side tusk marks
      box(p, [0.04, 0.07, 0.30], [s * 0.51, 1.90, 0.05], C.linen, { rot: [0, 0, 0] });
      box(p, [0.04, 0.07, 0.20], [s * 0.51, 1.74, -0.08], C.red, { rot: [-32 * DEG, 0, 0] });
    }
  } else {
    for (const s of [-1, 1]) {
      box(p, [0.07, 0.34, 0.04], [s * 0.28, 1.80, f2], C.linen, { rot: [0, 0, s * 20] });
      box(p, [0.04, 0.07, 0.30], [s * 0.51, 1.90, 0.05], C.linen, { rot: [0, 0, 0] });
    }
  }
  // block 3 front: brass ring medallion + linen chevron
  const f3 = -0.76 / 2 - 0.035;
  p.ring({ R: 0.14, seg: lod ? 8 : 12, at: [0, 2.74, f3 - 0.01], rot: [90, 0, 0], section: ringRect(0.045, 0.03), color: C.brass });
  if (!lod) {
    box(p, [0.07, 0.26, 0.04], [-0.24, 2.52, f3], C.linen, { rot: [0, 0, -34] });
    box(p, [0.07, 0.26, 0.04], [0.24, 2.52, f3], C.linen, { rot: [0, 0, 34] });
    box(p, [0.07, 0.22, 0.04], [-0.26, 2.84, f3], C.red, { rot: [0, 0, 28] });
    box(p, [0.07, 0.22, 0.04], [0.26, 2.84, f3], C.red, { rot: [0, 0, -28] });
  }
  // head front red cheek stripes + forehead mark
  const f4 = -0.90 / 2 - 0.035;
  if (!lod) {
    for (const s of [-1, 1]) {
      box(p, [0.15, 0.06, 0.04], [s * 0.34, 3.25, f4 - 0.05], C.red, { rot: [0, 0, s * 24] });
      box(p, [0.15, 0.06, 0.04], [s * 0.34, 3.16, f4 - 0.05], C.redDark, { rot: [0, 0, s * 24] });
    }
  }
  box(p, [0.16, 0.24, 0.04], [0, 3.80, f4], C.red, { rot: [0, 0, 0] });

  // ---- 2 hanging bone charms ----
  for (const s of [-1, 1]) {
    const cx = s * 0.50, cy = 2.60, cz = -0.12;
    polyTube(p, [[cx, cy, cz], [cx + s * 0.09, cy - 0.20, cz - 0.02], [cx + s * 0.10, cy - 0.40, cz - 0.03]], [0.022, 0.022, 0.020], lod ? 3 : 4, C.leather);
    // bone charm: shaft + knuckle ends
    polyTube(p, [[cx + s * 0.10, cy - 0.40, cz - 0.03], [cx + s * 0.11, cy - 0.66, cz - 0.04]], [0.045, 0.036], lod ? 4 : 5, C.bone);
    p.ico({ r: 0.065, detail: 0, at: [cx + s * 0.10, cy - 0.40, cz - 0.03], scale: [1.1, 0.85, 0.9], color: C.bone });
    if (!lod) p.ico({ r: 0.058, detail: 0, at: [cx + s * 0.11, cy - 0.66, cz - 0.04], scale: [1.1, 0.85, 0.9], color: C.boneDark });
    if (!lod) box(p, [0.09, 0.06, 0.09], [cx, cy, cz], C.ropeDark);
  }

  recenter(p);
  return p;
}

// ===========================================================================
// 3. lair_raid_war_drum — 1.6 x 1.5 x 1.4 — war drum on X-frame stand
// ===========================================================================
function buildWarDrum(lod) {
  const p = new Part('lair_raid_war_drum');
  const r = rng(3303);
  const FRAME_X = 0.64;

  // ---- stone feet under the 4 frame legs ----
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      box(p, [0.27, 0.13, 0.30], [sx * FRAME_X, 0.065, sz * 0.54], sz > 0 ? C.stone : C.stoneMid, { bevel: lod ? 0 : 0.03, rot: [0, r() * 8 - 4, 0] });
    }
  }
  // ---- X-frame stand ----
  const legT = lod ? 4 : 4;
  for (const sx of [-1, 1]) {
    const x = sx * FRAME_X;
    // crossed legs: foot (z=+-0.50,y=0.12) -> top (z=-+0.34,y=1.06)
    polyTube(p, [[x, 0.11, -0.50], [x, 1.06, 0.34]], [0.072, 0.068], legT, C.timber);
    polyTube(p, [[x, 0.11, 0.50], [x, 1.06, -0.34]], [0.072, 0.068], legT, C.timberDark);
    // brass pivot stud at the cross
    p.ico({ r: 0.075, detail: 0, at: [x + sx * 0.075, 0.585, -0.02], scale: [0.45, 1, 1], color: C.brass });
    // rope lashing at the cross
    box(p, [0.16, 0.17, 0.40], [x, 0.585, -0.02], C.rope, { bevel: lod ? 0 : 0.02 });
    if (!lod) {
      // foot wraps where legs enter stone
      box(p, [0.17, 0.07, 0.17], [x, 0.16, -0.48], C.ropeDark, { rot: [0, 0, 0] });
      box(p, [0.17, 0.07, 0.17], [x, 0.16, 0.48], C.ropeDark, { rot: [0, 0, 0] });
    }
  }
  // top back crossbar (cradle) + lower stretcher
  polyTube(p, [[-0.72, 1.03, 0.37], [0.72, 1.03, 0.37]], [0.06, 0.06], lod ? 4 : 6, C.timberLight);
  box(p, [1.42, 0.085, 0.11], [0, 0.28, 0.0], C.timberDark, { bevel: lod ? 0 : 0.02 });
  if (!lod) {
    // small knee braces
    box(p, [0.07, 0.30, 0.07], [-0.50, 0.62, 0.24], C.timberDark, { rot: [30, 0, 0] });
    box(p, [0.07, 0.30, 0.07], [0.50, 0.62, 0.24], C.timberDark, { rot: [30, 0, 0] });
  }

  // ---- drum (built along local +Y, tilted to face -Z, 15 deg up) ----
  const drum = new Part('drum');
  const segD = lod ? 12 : 20;
  const prof = lod
    ? [[0, -0.26], [0.48, -0.26], [0.58, -0.08], [0.58, 0.08], [0.48, 0.26], [0, 0.26]]
    : [[0, -0.26], [0.46, -0.26], [0.55, -0.20], [0.585, -0.08], [0.585, 0.08], [0.55, 0.20], [0.46, 0.26], [0, 0.26]];
  drum.lathe({
    profile: prof, seg: segD, phase: 0,
    color: ({ band }) => {
      if (band === -1 || band === prof.length - 1) return C.linen; // drum heads
      if (band <= 1 || band >= prof.length - 3) return C.hideDark; // rims
      return C.hide;
    },
  });
  // red painted band around the shell + brass rim studs
  drum.ring({ R: 0.575, seg: segD, at: [0, 0, 0], section: [[-0.015, -0.078], [0.03, -0.078], [0.03, 0.078], [-0.015, 0.078]], color: C.red });
  const rimSeg = lod ? 10 : 20;
  for (const s of [-1, 1]) {
    drum.ring({ R: 0.545, seg: rimSeg, at: [0, s * 0.205, 0], section: [[-0.045, -0.028], [0.03, -0.028], [0.03, 0.028], [-0.045, 0.028]], color: C.hideDark });
  }
  // rim studs (brass) around the head rim
  const studN = lod ? 6 : 12;
  for (let k = 0; k < studN; k += 1) {
    const a = (k / studN) * Math.PI * 2;
    const x = Math.sin(a) * 0.50, z = Math.cos(a) * 0.50;
    box(drum, [0.055, 0.055, 0.06], [x, 0.245, z], C.brass, { rot: [0, a / DEG, 0] });
    if (!lod) box(drum, [0.05, 0.05, 0.055], [x, -0.245, z], C.brassDark, { rot: [0, a / DEG, 0] });
  }
  // zigzag rope lacing around the shell
  const laceN = lod ? 8 : 16;
  for (let k = 0; k < laceN; k += 1) {
    const a0 = (k / laceN) * Math.PI * 2;
    const a1 = ((k + 1) / laceN) * Math.PI * 2;
    const am = (a0 + a1) / 2;
    const P0 = [Math.sin(a0) * 0.552, 0.195, Math.cos(a0) * 0.552];
    const Pm = [Math.sin(am) * 0.612, 0.0, Math.cos(am) * 0.612];
    const P1 = [Math.sin(a1) * 0.552, -0.195, Math.cos(a1) * 0.552];
    polyTube(drum, [P0, Pm, P1], [0.022, 0.024, 0.022], lod ? 3 : 4, k % 2 ? C.rope : C.linenDark);
  }
  place(drum, { rot: [-75, 0, 0], at: [0, 0.93, -0.10] });
  merge(p, drum);

  // rope loops lashing drum to the frames
  for (const s of [-1, 1]) {
    polyTube(p, [[s * 0.58, 0.90, -0.16], [s * 0.66, 0.88, -0.12], [s * 0.72, 0.86, -0.06]], [0.04, 0.038, 0.036], lod ? 3 : 4, C.rope);
  }

  // ---- beaters ----
  const headDet = lod ? 0 : 1;
  // beater 1: resting across the back top crossbar
  polyTube(p, [[-0.42, 1.13, 0.37], [0.10, 1.145, 0.37], [0.50, 1.16, 0.37]], [0.032, 0.034, 0.036], lod ? 4 : 6, C.timberLight);
  sleeve(p, [0.47, 1.158, 0.37], [0.57, 1.162, 0.37], 0.048, lod ? 4 : 6, C.brassDark);
  p.ico({ r: 0.115, detail: headDet, at: [0.64, 1.165, 0.37], scale: [1.05, 0.95, 0.95], color: C.hideLight });
  if (!lod) {
    p.ico({ r: 0.09, detail: 0, at: [0.72, 1.168, 0.37], scale: [0.5, 0.9, 0.9], color: C.hideDark });
    sleeve(p, [-0.30, 1.136, 0.37], [-0.14, 1.141, 0.37], 0.042, 6, C.rope);
  }
  // beater 2: leaning against the right X-frame
  polyTube(p, [[0.735, 0.035, -0.40], [0.724, 0.45, -0.18], [0.705, 0.78, 0.02]], [0.032, 0.034, 0.036], lod ? 4 : 6, C.timber);
  sleeve(p, [0.702, 0.78, 0.02], [0.700, 0.86, 0.05], 0.048, lod ? 4 : 6, C.brassDark);
  p.ico({ r: 0.10, detail: headDet, at: [0.697, 0.94, 0.06], scale: [0.95, 1.0, 0.95], color: C.hideLight });
  if (!lod) {
    sleeve(p, [0.729, 0.26, -0.29], [0.722, 0.42, -0.20], 0.042, 6, C.rope);
    p.ico({ r: 0.08, detail: 0, at: [0.694, 1.02, 0.075], scale: [0.9, 0.45, 0.9], color: C.hideDark });
  }

  recenter(p);
  return p;
}

// ===========================================================================
// 4. lair_raid_weapon_rack — 2.2 x 2.2 x 0.8 — A-frame rack with spears/cleavers/shield
// ===========================================================================
function buildWeaponRack(lod) {
  const p = new Part('lair_raid_weapon_rack');
  const r = rng(4404);

  // ---- A-frame timber rack ----
  for (const sx of [-1, 1]) {
    const x = sx * 0.95;
    polyTube(p, [[x, 0.03, -0.34], [x, 1.02, -0.14], [x, 1.90, 0.0]], lod ? [0.065, 0.062, 0.058] : [0.066, 0.063, 0.058], lod ? 4 : 5, C.timber);
    polyTube(p, [[x, 0.03, 0.34], [x, 1.02, 0.14], [x, 1.90, 0.0]], lod ? [0.065, 0.062, 0.058] : [0.066, 0.063, 0.058], lod ? 4 : 5, C.timberDark);
    // top lashing block
    box(p, [0.17, 0.26, 0.18], [x, 1.82, -0.005], C.rope, { bevel: lod ? 0 : 0.025 });
    if (!lod) {
      box(p, [0.13, 0.06, 0.20], [x, 1.72, 0.0], C.ropeDark);
      box(p, [0.13, 0.06, 0.20], [x, 1.90, 0.0], C.ropeDark);
    }
    // brass foot caps
    box(p, [0.16, 0.06, 0.16], [x, 0.03, -0.34], C.brassDark, { rot: [0, 0, 0] });
    box(p, [0.16, 0.06, 0.16], [x, 0.03, 0.34], C.brassDark, { rot: [0, 0, 0] });
  }
  // crossbar with rope lashings
  polyTube(p, [[-1.06, 1.72, 0.02], [-0.4, 1.72, 0.02], [0.4, 1.72, 0.02], [1.06, 1.72, 0.02]], [0.066, 0.07, 0.07, 0.066], lod ? 4 : 6, C.timber);
  for (const sx of [-1, 1]) {
    box(p, [0.20, 0.16, 0.19], [sx * 0.95, 1.72, 0.02], C.rope, { bevel: lod ? 0 : 0.02 });
    box(p, [0.10, 0.04, 0.16], [sx * 1.04, 1.72, 0.02], C.brass);
  }
  // lower rails
  box(p, [1.94, 0.075, 0.08], [0, 0.45, 0.27], C.timberDark);
  box(p, [1.94, 0.075, 0.08], [0, 0.58, -0.255], C.timber);
  if (!lod) {
    // rope X-brace on the back between lower rail and crossbar
    polyTube(p, [[-0.80, 0.48, 0.275], [0.55, 1.60, 0.10]], [0.024, 0.024], 4, C.ropeDark);
    polyTube(p, [[0.80, 0.48, 0.275], [-0.55, 1.60, 0.10]], [0.024, 0.024], 4, C.ropeDark);
  }

  // ---- 5 spears with varied leaf/serrated heads ----
  const spearHeads = {
    leaf: [[-0.028, 0], [0.028, 0], [0.085, 0.09], [0.10, 0.21], [0.04, 0.30], [0, 0.34], [-0.04, 0.30], [-0.10, 0.21], [-0.085, 0.09]],
    serrated: [[-0.03, 0], [0.03, 0], [0.055, 0.075], [0.115, 0.10], [0.055, 0.155], [0.125, 0.20], [0.055, 0.24], [0.105, 0.30], [0.025, 0.34], [-0.045, 0.30], [-0.025, 0.21], [-0.065, 0.13], [-0.03, 0.06]],
    broad: [[-0.032, 0], [0.032, 0], [0.125, 0.075], [0.145, 0.18], [0.085, 0.285], [0, 0.37], [-0.085, 0.285], [-0.145, 0.18], [-0.125, 0.075]],
    barbed: [[-0.028, 0], [0.028, 0], [0.05, 0.11], [0.145, 0.155], [0.06, 0.215], [0.035, 0.34], [-0.03, 0.32], [-0.115, 0.255], [-0.055, 0.155], [-0.065, 0.06]],
    spike: [[-0.022, 0], [0.022, 0], [0.06, 0.115], [0.05, 0.27], [0.0, 0.42], [-0.05, 0.27], [-0.06, 0.115]],
  };
  const spears = [
    { x: -0.82, xf: -0.86, zf: -0.20, top: 2.08, type: 'leaf', col: C.brass, shaft: C.timber, tilt: -3 },
    { x: -0.44, xf: -0.40, zf: -0.30, top: 2.18, type: 'serrated', col: C.stoneLight, shaft: C.timberDark, tilt: 2 },
    { x: -0.06, xf: 0.03, zf: 0.08, top: 2.10, type: 'broad', col: C.brassLight, shaft: C.timber, tilt: -2 },
    { x: 0.32, xf: 0.26, zf: -0.26, top: 2.20, type: 'barbed', col: C.ironLight, shaft: C.timberDark, tilt: 4 },
    { x: 0.78, xf: 0.70, zf: -0.10, top: 2.02, type: 'spike', col: C.boneDark, shaft: C.timber, tilt: -4 },
  ];
  for (const sp of spears) {
    // shaft line: foot (xf, 0.03, zf) resting on crossbar at y 1.72 z ~ -0.06
    const yCross = 1.72, zCross = -0.058;
    const k = (zCross - sp.zf) / (yCross - 0.03);
    const xAt = (y) => sp.xf + (sp.x - sp.xf) * ((y - 0.03) / (yCross - 0.03));
    const zAt = (y) => sp.zf + k * (y - 0.03);
    const headLen = sp.type === 'spike' ? 0.42 : sp.type === 'broad' ? 0.37 : 0.34;
    const yBase = sp.top - headLen;
    polyTube(p, [[sp.xf, 0.03, sp.zf], [xAt(1.0), 1.0, zAt(1.0)], [xAt(yBase), yBase, zAt(yBase)]], [0.036, 0.034, 0.031], lod ? 4 : 5, sp.shaft);
    // grip wrap
    if (!lod) sleeve(p, [xAt(0.55), 0.55, zAt(0.55)], [xAt(0.72), 0.72, zAt(0.72)], 0.045, 5, C.rope);
    // socket + head
    sleeve(p, [xAt(yBase - 0.06), yBase - 0.06, zAt(yBase - 0.06)], [xAt(yBase + 0.04), yBase + 0.04, zAt(yBase + 0.04)], 0.048, lod ? 4 : 6, C.brassDark);
    p.extrude({
      poly: spearHeads[sp.type], depth: lod ? 0.045 : 0.04, bevel: lod ? 0 : 0.008,
      at: [xAt(yBase), yBase, zAt(yBase)], rot: [0, 0, sp.tilt], color: sp.col,
    });
    // small painted red band on the head or near tip
    if (!lod) box(p, [0.11, 0.035, 0.05], [xAt(yBase) + sp.tilt * 0.004, yBase + headLen * 0.42, zAt(yBase)], C.red, { rot: [0, 0, sp.tilt] });
  }

  // ---- 2 chunky cleavers hanging on pegs on the crossbar ----
  const makeCleaver = (x, zPeg, yHang, rotZ, flip) => {
    const cp = new Part('cleaver');
    const poly = [[-0.22, 0.02], [0.20, 0.02], [0.25, -0.07], [0.18, -0.36], [-0.10, -0.38], [-0.25, -0.24], [-0.27, -0.08]];
    cp.extrude({ poly, depth: lod ? 0.06 : 0.055, bevel: lod ? 0 : 0.012, color: C.iron });
    // lighter cutting edge strip along the bottom
    box(cp, [0.40, 0.05, lod ? 0.062 : 0.057], [-0.02, -0.355, 0], C.ironLight, { rot: [0, 0, 6] });
    // brass rivets
    if (!lod) {
      for (const rx of [-0.12, 0.12]) cp.ico({ r: 0.028, detail: 0, at: [rx, -0.10, -0.035], scale: [1, 1, 0.5], color: C.brass });
    }
    // handle
    polyTube(cp, [[0.02, 0.02, 0], [0.03, 0.24, 0], [0.045, 0.44, 0]], [0.042, 0.040, 0.038], lod ? 4 : 5, C.timberLight);
    sleeve(cp, [0.028, 0.22, 0], [0.036, 0.34, 0], 0.05, lod ? 4 : 5, C.rope);
    // brass pommel / hang ring
    cp.ring({ R: 0.055, seg: lod ? 6 : 8, at: [0.052, 0.49, 0], rot: [90, 0, 0], section: ringRect(0.018, 0.016), color: C.brass });
    place(cp, { rot: [0, 0, rotZ], at: [x + (flip ? 0.04 : 0), yHang, zPeg] });
    merge(p, cp);
    // peg + rope loop from peg to cleaver ring
    polyTube(p, [[x, 1.72, 0.0], [x, 1.66, -0.10], [x, 1.58, -0.18]], [0.036, 0.036, 0.030], lod ? 4 : 5, C.timberDark);
    polyTube(p, [[x, 1.57, -0.18], [x + 0.01, 1.50, -0.19], [x + 0.03, yHang + 0.52, zPeg - 0.01]], [0.024, 0.024, 0.024], lod ? 3 : 4, C.rope);
  };
  makeCleaver(0.52, -0.20, 1.10, 6, false);
  makeCleaver(-0.20, -0.22, 1.02, -9, true);

  // ---- round shield leaning on the left A-frame ----
  const shield = new Part('shield');
  const segS = lod ? 12 : 18;
  shield.lathe({
    profile: [[0, -0.055], [0.27, -0.055], [0.335, -0.02], [0.36, 0.01], [0.355, 0.042], [0.30, 0.056], [0.15, 0.063], [0, 0.068]],
    seg: segS, phase: 0,
    color: ({ band }) => (band <= 1 ? C.hideDark : band === 2 ? C.hideDark : C.hideLight),
  });
  // wooden/hide rim ring
  shield.ring({ R: 0.345, seg: segS, at: [0, 0, 0], section: [[-0.03, -0.05], [0.028, -0.05], [0.028, 0.05], [-0.03, 0.05]], color: C.timberDark });
  // red painted ring on the face
  shield.ring({ R: 0.205, seg: segS, at: [0, 0.058, 0], section: [[-0.045, 0.0], [0.045, 0.0], [0.045, 0.022], [-0.045, 0.022]], color: C.red });
  // brass boss dome
  shield.lathe({
    profile: [[0, 0.058], [0.10, 0.058], [0.088, 0.10], [0.048, 0.135], [0, 0.146]],
    seg: lod ? 8 : 12, phase: 0, color: C.brass,
  });
  if (!lod) {
    // painted tusk ticks around the ring
    for (let k = 0; k < 4; k += 1) {
      const a = (k / 4) * Math.PI * 2 + 0.4;
      const px = Math.sin(a) * 0.29, pz = Math.cos(a) * 0.29;
      box(shield, [0.085, 0.03, 0.03], [px, 0.052, pz], C.linenDark, { rot: [0, a / DEG, 0] });
    }
  }
  // lean against left front leg: face normal toward -Z tilted up, rolled slightly
  place(shield, { rot: [0, 10, 0] });
  place(shield, { rot: [-76, 0, 0], at: [-0.82, 0.365, -0.27] });
  merge(p, shield);

  recenter(p);
  return p;
}

// ===========================================================================
// 5. trophy_chieftain_horn — 1.0 x 1.1 x 0.6 — war horn on stone plinth
// ===========================================================================
function buildChieftainHorn(lod) {
  const p = new Part('trophy_chieftain_horn');

  // ---- stone plinth (3 stepped slabs) ----
  box(p, [0.90, 0.10, 0.58], [0, 0.05, 0], C.stone, { bevel: lod ? 0 : 0.035 });
  box(p, [0.72, 0.16, 0.44], [0.0, 0.18, 0.0], C.stoneMid, { bevel: lod ? 0 : 0.035 });
  box(p, [0.56, 0.06, 0.34], [0.0, 0.29, 0.0], C.stoneLight, { bevel: lod ? 0 : 0.02 });
  if (!lod) {
    // stone chips / moss at the base corners
    p.ico({ r: 0.11, detail: 0, at: [-0.38, 0.05, -0.22], scale: [1.1, 0.65, 1.0], color: C.stoneDark });
    p.ico({ r: 0.09, detail: 0, at: [0.37, 0.045, 0.24], scale: [1.2, 0.6, 1.0], color: C.stoneDark });
  }

  // ---- pictogram plaque on plinth front ----
  box(p, [0.34, 0.13, 0.035], [0.0, 0.165, -0.235], C.timberLight, { bevel: lod ? 0 : 0.02 });
  box(p, [0.30, 0.06, 0.02], [0.0, 0.165, -0.258], C.red, { rot: [0, 0, 0] });
  if (!lod) {
    // red chevron + linen tusk marks (no letters)
    box(p, [0.06, 0.07, 0.02], [-0.09, 0.185, -0.262], C.redDark, { rot: [0, 0, -30] });
    box(p, [0.06, 0.07, 0.02], [-0.03, 0.185, -0.262], C.redDark, { rot: [0, 0, 30] });
    box(p, [0.022, 0.075, 0.02], [0.07, 0.15, -0.262], C.linen, { rot: [0, 0, 14] });
    box(p, [0.022, 0.075, 0.02], [0.11, 0.15, -0.262], C.linen, { rot: [0, 0, 26] });
  }
  p.ico({ r: 0.022, detail: 0, at: [-0.145, 0.20, -0.255], scale: [1, 1, 0.5], color: C.brass });
  p.ico({ r: 0.022, detail: 0, at: [0.145, 0.20, -0.255], scale: [1, 1, 0.5], color: C.brass });

  // ---- two cradle posts (timber + stone) ----
  // timber post under the rising neck
  box(p, [0.10, 0.36, 0.11], [0.345, 0.48, -0.015], C.timber, { bevel: lod ? 0 : 0.02, rot: [0, 0, 4] });
  // stone post with forked cradle under the high bend
  box(p, [0.14, 0.46, 0.15], [0.10, 0.56, -0.005], C.stoneMid, { bevel: lod ? 0 : 0.03, rot: [0, 0, -2] });
  for (const s of [-1, 1]) {
    box(p, [0.05, 0.16, 0.12], [0.10 + s * 0.075, 0.82, -0.005], C.stoneDark, { bevel: lod ? 0 : 0.015, rot: [0, 0, -s * 14] });
  }
  if (!lod) {
    // rope wraps lashing horn to cradles
    sleeve(p, [0.345, 0.63, -0.015], [0.345, 0.71, -0.015], 0.10, 8, C.rope);
    sleeve(p, [0.10, 0.82, -0.005], [0.10, 0.90, -0.005], 0.10, 8, C.ropeDark);
  } else {
    sleeve(p, [0.345, 0.65, -0.015], [0.345, 0.71, -0.015], 0.095, 5, C.rope);
  }

  // ---- curved war horn (tube sweeps from mouthpiece up and over to bell) ----
  const path = lod
    ? [[0.455, 0.35, -0.06], [0.42, 0.57, -0.06], [0.29, 0.79, -0.06], [0.04, 0.89, -0.06], [-0.24, 0.87, -0.06]]
    : [[0.455, 0.35, -0.06], [0.45, 0.50, -0.06], [0.39, 0.68, -0.06], [0.24, 0.82, -0.06], [0.02, 0.89, -0.06], [-0.24, 0.87, -0.06]];
  const radii = lod ? [0.06, 0.10, 0.14, 0.16, 0.16] : [0.055, 0.072, 0.098, 0.122, 0.146, 0.166];
  polyTube(p, path, radii, lod ? 6 : 10, C.linen);
  // bone/linen band variation: darker underside strip? add brass ferrule rings along the horn
  // brass band near the mid bend
  sleeve(p, [0.36, 0.72, -0.06], [0.30, 0.79, -0.06], 0.118, lod ? 5 : 8, C.brass);
  // red painted stripe
  sleeve(p, [0.215, 0.835, -0.06], [0.115, 0.88, -0.06], 0.132, lod ? 5 : 8, C.red);
  // brass mouthpiece at the narrow end
  polyTube(p, [[0.458, 0.26, -0.06], [0.458, 0.31, -0.06], [0.455, 0.37, -0.06]], [0.072, 0.052, 0.062], lod ? 5 : 8, C.brass);
  p.ico({ r: 0.074, detail: 0, at: [0.458, 0.255, -0.06], scale: [1, 0.55, 1], color: C.brassDark });
  // brass grip ring / leather wrap near mouthpiece
  sleeve(p, [0.45, 0.49, -0.06], [0.435, 0.57, -0.06], 0.082, lod ? 5 : 8, C.brassDark);
  if (!lod) sleeve(p, [0.43, 0.57, -0.06], [0.40, 0.66, -0.06], 0.095, 8, C.leather);

  // ---- bell at the end of the horn, axis pointing up-left ----
  const bell = new Part('bell');
  const segB = lod ? 8 : 14;
  bell.lathe({
    profile: [[0, 0.0], [0.135, 0.0], [0.175, 0.07], [0.205, 0.145], [0.21, 0.17], [0.185, 0.175], [0.155, 0.09], [0, 0.075]],
    seg: segB, phase: 0,
    color: ({ band }) => (band === 0 || band === 1 ? C.linenDark : band >= 4 ? C.shadow : C.linen),
  });
  // brass rim band on the bell lip
  bell.ring({ R: 0.198, seg: segB, at: [0, 0.165, 0], section: [[-0.022, -0.028], [0.022, -0.028], [0.022, 0.028], [-0.022, 0.028]], color: C.brass });
  if (!lod) {
    // red painted rim stripe just below the brass band
    bell.ring({ R: 0.188, seg: segB, at: [0, 0.105, 0], section: [[-0.012, -0.02], [0.014, -0.02], [0.014, 0.02], [-0.012, 0.02]], color: C.red });
  }
  place(bell, { rot: [0, 0, 55], at: [-0.24, 0.87, -0.06] });
  merge(p, bell);

  // ---- leather strap hanging from the horn ----
  polyTube(p, [[0.205, 0.745, -0.125], [0.175, 0.58, -0.195], [0.085, 0.42, -0.215], [-0.02, 0.43, -0.215], [-0.10, 0.58, -0.195], [-0.115, 0.79, -0.135]], [0.030, 0.030, 0.029, 0.029, 0.029, 0.029], lod ? 3 : 4, C.leather);
  box(p, [0.085, 0.075, 0.04], [0.075, 0.435, -0.218], C.brass, { bevel: 0 });
  // small bone tassel hanging off the strap loop
  polyTube(p, [[0.045, 0.405, -0.225], [0.05, 0.335, -0.235], [0.052, 0.29, -0.235]], [0.026, 0.034, 0.025], lod ? 4 : 5, C.boneDark);

  recenter(p);
  return p;
}

// ===========================================================================
// shared build + pack pipeline
// ===========================================================================
const ASSETS = [
  {
    name: 'lair_raid_war_tent', solid: true, build: buildWarTent,
    target: [5.0, 3.8, 4.4], tris: [2200, 3600],
    use: 'Siege Chieftain raid camp: open-front hide war tent with tusks and war-paint zigzag.',
  },
  {
    name: 'lair_raid_totem', solid: true, build: buildTotem,
    target: [1.6, 4.5, 1.5], tris: [1800, 3200],
    use: 'Siege Chieftain raid camp: tusked carved totem pole with crown spikes and pictograms.',
  },
  {
    name: 'lair_raid_war_drum', solid: true, build: buildWarDrum,
    target: [1.6, 1.5, 1.4], tris: [1400, 2600],
    use: 'Siege Chieftain raid camp: tilted hide war drum on a lashed X-frame stand with beaters.',
  },
  {
    name: 'lair_raid_weapon_rack', solid: true, build: buildWeaponRack,
    target: [2.2, 2.2, 0.8], tris: [1300, 2400],
    use: 'Siege Chieftain raid camp: A-frame weapon rack with spears, cleavers and a round shield.',
  },
  {
    name: 'trophy_chieftain_horn', solid: false, build: buildChieftainHorn,
    target: [1.0, 1.1, 0.6], tris: [1200, 2200],
    use: 'War trophy: curved war horn with brass bands mounted on a cradled stone plinth.',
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
  const off = (i) => {
    const t = [0, 0, 0];
    for (let k = i; k >= 0; k = parent[k]) {
      const v = nodes[k].translation ?? [0, 0, 0];
      t[0] += v[0]; t[1] += v[1]; t[2] += v[2];
    }
    return t;
  };
  let tris = 0;
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  nodes.forEach((n, i) => {
    if (n.mesh === undefined) return;
    const o = off(i);
    for (const prim of json.meshes[n.mesh].primitives ?? []) {
      tris += Math.round((json.accessors[prim.indices]?.count ?? 0) / 3);
      const acc = json.accessors[prim.attributes.POSITION];
      for (let c = 0; c < 3; c += 1) {
        min[c] = Math.min(min[c], acc.min[c] + o[c]);
        max[c] = Math.max(max[c], acc.max[c] + o[c]);
      }
    }
  });
  return { tris, min, max, size: [0, 1, 2].map((c) => max[c] - min[c]) };
}

function hexAudit(part) {
  const cols = new Set(part.tris.map((t) => t.c.toUpperCase()));
  const bad = [];
  for (const col of cols) {
    const R = parseInt(col.slice(1, 3), 16), G = parseInt(col.slice(3, 5), 16), B = parseInt(col.slice(5, 7), 16);
    const mx = Math.max(R, G, B), mn = Math.min(R, G, B);
    const sat = mx === 0 ? 0 : (mx - mn) / mx;
    if (sat > 0.62 + 1e-6) bad.push(`${col} sat ${sat.toFixed(3)}`);
    if (mn < 0x22) bad.push(`${col} min ${mn.toString(16)}`);
    if (mx > 0xF2) bad.push(`${col} max ${mx.toString(16)}`);
  }
  return `colours=${cols.size}${bad.length ? ' VIOLATIONS ' + bad.join('; ') : ' OK'}`;
}

function buildAsset(def, only = null) {
  if (only && def.name !== only) return;
  fs.mkdirSync(RAW, { recursive: true });
  const outDir = path.join(OUT, def.name);
  fs.mkdirSync(outDir, { recursive: true });
  const raw0 = path.join(RAW, `${def.name}_raw0.glb`);
  const raw1 = path.join(RAW, `${def.name}_raw1.glb`);
  const p0 = def.build(0);
  const p1 = def.build(1);
  const b0 = bounds([p0]);
  const dev = b0.size.map((v, i) => ((v - def.target[i]) / def.target[i]) * 100);
  console.log(`${def.name} authored: L0=${p0.tris.length} tris L1=${p1.tris.length} tris (${(p1.tris.length / p0.tris.length * 100).toFixed(1)}%) ` +
    `size=${b0.size.map((v) => v.toFixed(2)).join('x')} min_y=${b0.min[1].toFixed(3)} dev=[${dev.map((v) => v.toFixed(1) + '%').join(',')}] ${hexAudit(p0)}`);
  writeProp(raw0, def.name, [p0]);
  writeProp(raw1, def.name, [p1]);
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
    wave: 1,
    lane: 'W1-J',
    boss: 'SIEGE_CHIEFTAIN',
    theme: 'lair',
    tags: ['lair', 'raid'],
    aether_use: def.use,
  };
  fs.writeFileSync(path.join(outDir, `${def.name}.json`), JSON.stringify(sidecar, null, 2) + '\n');
  console.log(`${def.name}: lod0=${s0.tris} lod1=${s1.tris} (${(s1.tris / s0.tris * 100).toFixed(1)}%) size=${s0.size.map((v) => v.toFixed(2)).join('x')} min_y=${s0.min[1].toFixed(3)}`);
}

const onlyArg = process.argv.find((a) => a.startsWith('--only='));
const only = onlyArg ? onlyArg.slice('--only='.length) : null;
for (const def of ASSETS) buildAsset(def, only);
