// build_wave2_village_a.mjs — deterministic generator for Wave 2 lane W2-E (village_life_a).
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
const FOLDER = 'village_life_a';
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

/** Rotate a whole part in place, then optionally re-ground (min_y=0) and recenter X/Z. */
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

/** Shift/rotate/scale a finished sub-part and merge it into the root part. */
function addSub(root, sub, { rot = [0, 0, 0], pivot = [0, 0, 0], at = [0, 0, 0], rotAfter = [0, 0, 0], pivotAfter = [0, 0, 0] } = {}) {
  for (const t of sub.tris) t.v = t.v.map((p) => xfP(p, { rot, pivot }));
  if (at[0] || at[1] || at[2]) for (const t of sub.tris) t.v = t.v.map((v) => [v[0] + at[0], v[1] + at[1], v[2] + at[2]]);
  if (rotAfter[0] || rotAfter[1] || rotAfter[2]) for (const t of sub.tris) t.v = t.v.map((p) => xfP(p, { rot: rotAfter, pivot: pivotAfter }));
  mergePart(root, sub);
}

// ===========================================================================
// 1. training_dummy — 1.9 x 2.1 x 1.0 — battered stuffed dummy with coil arm + club
// ===========================================================================
function buildTrainingDummy(lod) {
  const p = new Part('training_dummy');
  // sandbag base
  p.ico({
    r: 1, detail: lod ? 0 : 1, at: [0, 0.15, 0], scale: [0.45, 0.17, 0.40],
    radius: (d) => 1 + 0.05 * Math.sin(d[0] * 3 + d[2] * 2), color: C.linenDark,
  });
  // base stones (uneven ring)
  const stones = lod
    ? [
      [-0.30, 0.13, -0.24, 0.20, 0.15, 0.18, C.stone, -12],
      [0.32, 0.12, 0.22, 0.18, 0.14, 0.17, C.stoneDark, 20],
      [0.08, 0.13, 0.37, 0.15, 0.12, 0.14, C.stoneLight, 35],
    ]
    : [
      [-0.30, 0.14, -0.24, 0.22, 0.16, 0.19, C.stone, -12],
      [0.33, 0.13, 0.22, 0.20, 0.15, 0.18, C.stoneDark, 20],
      [0.10, 0.14, 0.37, 0.17, 0.13, 0.16, C.stoneLight, 35],
      [-0.22, 0.12, 0.31, 0.15, 0.12, 0.14, C.stoneDark, 10],
      [0.28, 0.12, -0.28, 0.16, 0.13, 0.15, C.stone, -25],
    ];
  stones.forEach(([x, y, z, sx, sy, sz, col, yaw], i) => {
    p.ico({ r: 1, detail: !lod && i < 2 ? 1 : 0, at: [x, y, z], scale: [sx, sy, sz], rot: [0, yaw, 0], color: col });
  });
  // exposed base straw tufts
  const baseStraw = lod
    ? [[-0.40, 0.22, 0.10, -0.52, 0.34, 0.16], [0.42, 0.20, -0.14, 0.55, 0.30, -0.20]]
    : [[-0.40, 0.22, 0.10, -0.53, 0.35, 0.16], [0.42, 0.20, -0.14, 0.56, 0.31, -0.20],
      [-0.16, 0.20, 0.36, -0.22, 0.33, 0.50], [0.24, 0.20, 0.34, 0.32, 0.32, 0.46]];
  for (const [x0, y0, z0, x1, y1, z1] of baseStraw) cone(p, [x0, y0, z0], [x1, y1, z1], 0.035, 0.008, C.straw, 4);
  // post
  box(p, [0.16, 1.74, 0.16], [0, 0.98, 0], lod ? 0.01 : 0.02, C.timberDark);
  // rope lashings where post meets torso / base
  p.ring({ R: 0.135, section: ringRect(0.03, 0.055), seg: lod ? 6 : 8, at: [0, 0.55, 0], color: C.rope });
  if (!lod) p.ring({ R: 0.135, section: ringRect(0.03, 0.05), seg: 8, at: [0, 0.66, 0], color: C.ropeDark });
  // stuffed linen torso
  const prof = lod
    ? [[0, 0.74], [0.26, 0.77], [0.35, 0.95], [0.355, 1.18], [0.30, 1.42], [0.21, 1.58], [0, 1.64]]
    : [[0, 0.73], [0.25, 0.75], [0.32, 0.86], [0.36, 1.02], [0.365, 1.18], [0.335, 1.36], [0.28, 1.50], [0.19, 1.60], [0, 1.64]];
  p.lathe({
    profile: prof, seg: lod ? 7 : 10, phase: 18, scale: [1.0, 1.0, 0.66],
    color: ({ band }) => (band >= 0 && band % 2 === 1 ? C.linenDark : C.linen),
  });
  // rope belt around torso
  p.ring({ R: 0.305, section: ringRect(0.032, 0.045), seg: lod ? 8 : 12, at: [0, 1.06, 0], scale: [1, 1, 0.68], color: C.rope });
  // patches + stitched plates
  if (!lod) {
    box(p, [0.24, 0.22, 0.045], [-0.13, 1.29, -0.224], 0.012, C.teal, [0, 0, 5]);
    box(p, [0.18, 0.17, 0.045], [0.14, 1.06, -0.236], 0.012, C.orange, [0, 0, -7]);
    box(p, [0.22, 0.19, 0.045], [0.05, 1.26, 0.224], 0.012, C.linenDark, [0, 0, 4]);
    // stitches across the patches
    const st = [
      [-0.24, 1.36, -0.25, 35], [-0.02, 1.37, -0.25, -35], [-0.23, 1.21, -0.25, -35], [-0.03, 1.20, -0.25, 35],
      [0.05, 1.13, -0.262, 30], [0.23, 1.12, -0.262, -30], [0.06, 0.99, -0.262, -30], [0.22, 1.00, -0.262, 30],
      [-0.04, 1.34, 0.25, 30], [0.15, 1.33, 0.25, -30], [-0.03, 1.18, 0.25, -30], [0.13, 1.17, 0.25, 30],
    ];
    for (const [x, y, z, rz] of st) box(p, [0.07, 0.017, 0.026], [x, y, z], 0, C.linenLight, [0, 0, rz]);
  } else {
    box(p, [0.24, 0.22, 0.045], [-0.13, 1.29, -0.224], 0, C.teal, [0, 0, 5]);
    box(p, [0.18, 0.17, 0.045], [0.14, 1.06, -0.236], 0, C.orange, [0, 0, -7]);
  }
  // bucket / iron pot helm
  const helm = lod
    ? [[0, 1.66], [0.30, 1.66], [0.33, 1.74], [0.27, 1.94], [0.13, 2.06], [0, 2.08]]
    : [[0, 1.65], [0.29, 1.65], [0.325, 1.72], [0.30, 1.84], [0.26, 1.95], [0.17, 2.04], [0.08, 2.08], [0, 2.09]];
  p.lathe({
    profile: helm, seg: lod ? 7 : 10, phase: 12,
    color: ({ band }) => (band < 0 || band === 0 ? C.ironDark : band === 1 ? C.iron : band === 2 ? C.teal : (band % 2 ? C.iron : C.ironDark)),
  });
  p.ring({ R: 0.335, section: ringRect(0.045, 0.028), seg: lod ? 8 : 12, at: [0, 1.67, 0], color: C.ironDark });
  if (!lod) {
    p.ico({ r: 0.03, detail: 0, at: [-0.15, 1.84, -0.275], scale: [1, 1, 0.5], color: C.brass });
    p.ico({ r: 0.03, detail: 0, at: [0.15, 1.84, -0.275], scale: [1, 1, 0.5], color: C.brass });
    // bucket bail handle
    p.tube({
      points: [[-0.30, 1.77, 0], [-0.24, 2.00, -0.08], [0, 2.11, -0.12], [0.24, 2.00, -0.08], [0.30, 1.77, 0]],
      radii: 0.018, seg: 4, phase: 45, color: C.ironDark,
    });
  }
  // straw poking out under the helm
  const helmStraw = lod
    ? [[-0.26, 1.68, -0.12, -0.38, 1.58, -0.17], [0.28, 1.68, -0.10, 0.40, 1.60, -0.13], [0.02, 1.68, -0.28, 0.02, 1.57, -0.38]]
    : [[-0.26, 1.68, -0.12, -0.39, 1.57, -0.17], [0.28, 1.68, -0.10, 0.41, 1.59, -0.13], [0.02, 1.68, -0.28, 0.02, 1.56, -0.39],
      [-0.24, 1.68, 0.14, -0.36, 1.58, 0.20], [0.22, 1.68, 0.18, 0.31, 1.57, 0.27]];
  for (const [a, b] of helmStraw.map((v) => [[v[0], v[1], v[2]], [v[3], v[4], v[5]]])) cone(p, a, b, 0.036, 0.009, C.straw, 4);
  // left arm stub (short linen sleeve, rope cuff, straw fist)
  p.tube({
    points: [[-0.27, 1.45, 0], [-0.43, 1.38, -0.02], [-0.55, 1.29, -0.04]],
    radii: [0.125, 0.115, 0.095], seg: lod ? 4 : 6, phase: 45, color: C.linen,
  });
  p.tube({
    points: [[-0.53, 1.305, -0.038], [-0.57, 1.28, -0.045]], radii: 0.10, seg: lod ? 4 : 6, phase: 45, color: C.rope,
  });
  const stubStraw = lod
    ? [[-0.57, 1.27, -0.04, -0.67, 1.21, -0.05], [-0.57, 1.29, 0.01, -0.68, 1.24, 0.03]]
    : [[-0.57, 1.27, -0.04, -0.68, 1.20, -0.05], [-0.57, 1.29, 0.01, -0.68, 1.25, 0.03], [-0.57, 1.25, -0.08, -0.66, 1.17, -0.11]];
  for (const [a, b] of stubStraw.map((v) => [[v[0], v[1], v[2]], [v[3], v[4], v[5]]])) cone(p, a, b, 0.034, 0.009, C.strawLight, 4);
  // right arm: springy helix coil
  const turns = 3.25;
  const nPts = lod ? 10 : 17;
  const pts = [];
  for (let i = 0; i < nPts; i += 1) {
    const t = i / (nPts - 1);
    const a = t * Math.PI * 2 * turns;
    const cx = 0.30 + 0.56 * t;
    const cy = 1.42 - 0.10 * t;
    pts.push([cx, cy + 0.085 * Math.cos(a), 0.02 + 0.085 * Math.sin(a)]);
  }
  p.tube({ points: pts, radii: 0.034, seg: lod ? 4 : 5, phase: 45, color: C.teal });
  // brass clamp hand
  p.ico({ r: 0.095, detail: 0, at: [0.90, 1.35, 0.03], scale: [1.0, 0.9, 1.0], color: C.brass });
  // wooden club held upright
  const clubProf = lod
    ? [[0, -0.44], [0.045, -0.43], [0.05, -0.10], [0.10, 0.16], [0.13, 0.38], [0.09, 0.50], [0, 0.53]]
    : [[0, -0.46], [0.042, -0.45], [0.050, -0.32], [0.048, -0.12], [0.085, 0.12], [0.125, 0.34], [0.135, 0.42], [0.10, 0.50], [0, 0.54]];
  p.lathe({
    profile: clubProf, seg: lod ? 6 : 8, phase: 22.5, at: [0.93, 1.36, 0.02], rot: [0, 0, -7],
    color: ({ band }) => (band <= 2 ? C.timberDark : band <= 4 ? C.timber : C.timberLight),
  });
  if (!lod) {
    // two studs on the club head
    p.ico({ r: 0.028, detail: 0, at: [0.925, 1.79, -0.10], scale: [1, 1, 0.6], color: C.iron });
    p.ico({ r: 0.028, detail: 0, at: [0.99, 1.74, -0.09], scale: [1, 1, 0.6], color: C.iron });
  }
  warpPart(p, { ground: true, centerX: true, centerZ: true });
  return { part: p, solid: true };
}

// ===========================================================================
// 2. wrestling_ring_post — 1.0 x 2.4 x 1.0 — corner post with ropes, pennant, weights
// ===========================================================================
function buildWrestlingPost(lod) {
  const p = new Part('wrestling_ring_post');
  // timber base plinth + post
  box(p, [0.38, 0.20, 0.38], [0, 0.10, 0], lod ? 0.015 : 0.028, C.timberDark);
  box(p, [0.26, 2.20, 0.26], [0, 1.15, 0], lod ? 0.015 : 0.03, C.timber);
  if (!lod) {
    box(p, [0.07, 2.06, 0.02], [-0.06, 1.15, -0.135], 0, C.timberMid);
    box(p, [0.05, 1.88, 0.02], [0.07, 1.12, -0.135], 0, C.timberMid);
    box(p, [0.02, 1.72, 0.08], [0.135, 1.18, 0.03], 0, C.timberMid);
  }
  // brass cap (square pyramid-ish)
  p.lathe({
    profile: [[0, 2.25], [0.205, 2.25], [0.205, 2.315], [0.15, 2.355], [0.13, 2.39], [0, 2.39]],
    seg: 4, phase: 45,
    color: ({ band }) => (band >= 2 ? C.brassDark : C.brass),
  });
  // three rope turns around the post
  for (let i = 0; i < 3; i += 1) {
    p.ring({
      R: 0.215, section: ringRect(0.052, 0.058), seg: lod ? 10 : 14, at: [0, 1.20 + i * 0.12, 0],
      color: i === 1 ? C.ropeDark : C.rope,
    });
  }
  // knots + trailing rope stubs
  p.ico({ r: 0.065, detail: 0, at: [-0.12, 1.20, -0.215], scale: [1.1, 0.95, 0.8], color: C.rope });
  p.tube({
    points: [[-0.12, 1.18, -0.235], [-0.20, 1.02, -0.31], [-0.34, 0.86, -0.35], [-0.40, 0.70, -0.31]],
    radii: [0.046, 0.042, 0.036, 0.026], seg: lod ? 4 : 5, phase: 45, color: C.rope,
  });
  p.ico({ r: 0.06, detail: 0, at: [0.20, 1.32, 0.09], scale: [0.85, 0.95, 1.1], color: C.ropeDark });
  p.tube({
    points: [[0.20, 1.31, 0.08], [0.32, 1.20, 0.16], [0.40, 1.02, 0.18], [0.44, 0.88, 0.11]],
    radii: [0.045, 0.040, 0.034, 0.024], seg: lod ? 4 : 5, phase: 45, color: C.ropeDark,
  });
  if (!lod) {
    // frayed rope ends
    p.ico({ r: 0.035, detail: 0, at: [-0.41, 0.695, -0.305], color: C.straw });
    p.ico({ r: 0.032, detail: 0, at: [0.445, 0.875, 0.108], color: C.straw });
  }
  // torn orange/red corner pennant (two overlapping cloth shapes)
  const flag = new Part('flag');
  flag.extrude({
    poly: [[0.10, 2.10], [0.36, 2.09], [0.44, 2.04], [0.44, 1.88], [0.34, 1.84], [0.10, 1.84]],
    depth: 0.04, bevel: lod ? 0 : 0.009, color: C.orange,
  });
  flag.extrude({
    poly: [[0.42, 2.055], [0.56, 2.00], [0.48, 1.94], [0.54, 1.865], [0.42, 1.855]],
    depth: 0.035, bevel: lod ? 0 : 0.007, color: C.red,
  });
  addSub(p, flag, {});
  if (!lod) {
    // brass grommets + tie cord on the flag hoist
    p.ico({ r: 0.024, detail: 0, at: [0.14, 2.06, -0.045], scale: [1, 1, 0.7], color: C.brass });
    p.ico({ r: 0.024, detail: 0, at: [0.14, 1.88, -0.045], scale: [1, 1, 0.7], color: C.brass });
    p.ring({ R: 0.155, section: ringRect(0.022, 0.03), seg: 8, at: [0, 2.12, 0], color: C.rope });
  }
  // three stone weights around the base + iron ring handles
  const st = lod
    ? [[-0.30, 0.14, -0.25, 0.18, 0.15, 0.21, C.stone, 12], [0.29, 0.13, 0.22, 0.17, 0.14, 0.21, C.stoneDark, -28], [0.02, 0.14, 0.32, 0.15, 0.13, 0.16, C.stoneLight, 40]]
    : [[-0.30, 0.155, -0.27, 0.19, 0.16, 0.21, C.stone, 12], [0.29, 0.145, 0.25, 0.18, 0.15, 0.21, C.stoneDark, -28], [0.02, 0.145, 0.33, 0.16, 0.14, 0.16, C.stoneLight, 40],
      [-0.37, 0.06, -0.05, 0.09, 0.06, 0.10, C.stoneDark, 0], [0.33, 0.06, -0.22, 0.08, 0.06, 0.11, C.stoneLight, 0]];
  st.forEach(([x, y, z, sx, sy, sz, col, yaw], i) => {
    p.ico({ r: 1, detail: !lod && i < 3 ? 1 : 0, at: [x, y, z], scale: [sx, sy, sz], rot: [0, yaw, 0], color: col });
  });
  p.ring({
    R: 0.072, section: ringRect(0.016, 0.02), seg: lod ? 6 : 8, rot: [90, 0, 0], at: [-0.30, 0.355, -0.27], color: C.iron,
  });
  if (!lod) {
    p.ring({ R: 0.066, section: ringRect(0.015, 0.018), seg: 8, rot: [90, 0, 90], at: [0.29, 0.33, 0.25], color: C.iron });
    // brass corner studs on the plinth + post
    for (const [x, z] of [[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]]) {
      p.ico({ r: 0.026, detail: 0, at: [x, 0.16, z], color: C.brass });
    }
  }
  warpPart(p, { ground: true, centerX: true, centerZ: true });
  return { part: p, solid: true };
}

// ===========================================================================
// 3. trophy_cabinet — 1.4 x 1.8 x 0.7 — open timber display cabinet
// ===========================================================================
function buildTrophyCabinet(lod) {
  const p = new Part('trophy_cabinet');
  const bv = lod ? 0.012 : 0.018;
  // bracket feet (front) + plain back feet
  const footPoly = [[-0.09, 0], [0.09, 0], [0.10, 0.05], [0.078, 0.09], [0.075, 0.24], [-0.075, 0.24], [-0.075, 0.09], [-0.078, 0.05], [-0.10, 0.05]];
  for (const s of [-1, 1]) {
    p.extrude({ poly: footPoly, depth: 0.11, bevel: 0, at: [s * 0.54, 0, -0.17], color: C.timberDark });
    box(p, [0.16, 0.22, 0.10], [s * 0.54, 0.11, 0.20], 0, C.timberDark);
  }
  // bottom slab, shelves, top, cornice
  box(p, [1.32, 0.075, 0.54], [0, 0.27, 0.01], bv, C.timberDark);
  box(p, [1.20, 0.05, 0.44], [0, 0.79, 0.03], lod ? 0 : 0.008, C.timberLight);
  box(p, [1.20, 0.05, 0.44], [0, 1.21, 0.03], lod ? 0 : 0.008, C.timberLight);
  box(p, [1.34, 0.07, 0.56], [0, 1.635, 0.01], bv, C.timberDark);
  box(p, [1.40, 0.07, 0.64], [0, 1.70, 0.0], bv, C.timberMid);
  box(p, [1.36, 0.06, 0.60], [0, 1.76, 0.0], lod ? 0 : 0.014, C.timber);
  // shelf front lips
  for (const y of [0.79, 1.21]) box(p, [1.20, 0.055, 0.035], [0, y, -0.185], 0, C.timberDark);
  // side panels + raised side insets
  for (const s of [-1, 1]) {
    box(p, [0.055, 1.34, 0.46], [s * 0.605, 0.96, 0.04], bv, C.timber);
    if (!lod) {
      box(p, [0.028, 0.96, 0.32], [s * 0.638, 0.96, 0.04], 0.008, C.timberLight);
      box(p, [0.03, 0.84, 0.22], [s * 0.654, 0.96, 0.04], 0, C.timberMid);
    } else {
      box(p, [0.028, 0.96, 0.32], [s * 0.638, 0.96, 0.04], 0, C.timberLight);
    }
  }
  // back panel boards
  const backCols = [C.timberDark, C.timberMid, C.timberDark];
  for (let i = 0; i < 3; i += 1) {
    box(p, [0.40, 1.34, 0.05], [-0.41 + i * 0.41, 0.96, 0.245], lod ? 0 : 0.008, backCols[i]);
  }
  // front frame pilasters + rails
  for (const s of [-1, 1]) box(p, [0.075, 1.34, 0.055], [s * 0.605, 0.96, -0.21], bv, C.timberDark);
  box(p, [1.26, 0.07, 0.055], [0, 1.615, -0.21], bv, C.timberDark);
  box(p, [1.26, 0.075, 0.045], [0, 0.245, -0.21], lod ? 0 : 0.012, C.timberDark);
  if (!lod) {
    // corner brass plates on the frame
    for (const s of [-1, 1]) {
      box(p, [0.085, 0.06, 0.035], [s * 0.565, 1.59, -0.245], 0, C.brass);
      box(p, [0.065, 0.065, 0.035], [s * 0.59, 1.685, -0.325], 0, C.brass);
    }
  }
  // dentils under the cornice
  if (!lod) {
    for (let i = 0; i < 8; i += 1) box(p, [0.09, 0.05, 0.035], [-0.525 + i * 0.15, 1.645, -0.278], 0, C.timberDark);
  } else {
    for (let i = 0; i < 4; i += 1) box(p, [0.12, 0.05, 0.035], [-0.45 + i * 0.30, 1.645, -0.278], 0, C.timberDark);
  }
  // shelf support brackets
  for (const y of [0.765, 1.185]) {
    for (const s of [-1, 1]) {
      box(p, [0.05, 0.09, 0.10], [s * 0.565, y - 0.045, 0.06], 0, C.timberDark);
    }
  }
  // 4 brass pegs/hooks on the back panel
  const hooks = [[-0.30, 1.47], [0.30, 1.47], [-0.30, 1.05], [0.30, 1.05]];
  for (const [x, y] of hooks) {
    if (!lod) {
      p.tube({
        points: [[x, y + 0.07, 0.212], [x, y + 0.03, 0.13], [x, y + 0.05, 0.065], [x, y + 0.095, 0.055]],
        radii: [0.022, 0.021, 0.019, 0.014], seg: 5, phase: 45, color: C.brass,
      });
      box(p, [0.085, 0.085, 0.022], [x, y + 0.07, 0.212], 0, C.brassDark);
    } else {
      p.tube({ points: [[x, y + 0.07, 0.212], [x, y + 0.04, 0.12], [x, y + 0.09, 0.06]], radii: [0.022, 0.018, 0.012], seg: 4, phase: 45, color: C.brass });
    }
  }
  // two blank pictogram plaques on the frieze
  const plaqueFrame = lod ? 0 : 0.01;
  for (const s of [-1, 1]) {
    box(p, [0.30, 0.15, 0.035], [s * 0.27, 1.70, -0.328], plaqueFrame, C.brass);
    box(p, [0.235, 0.095, 0.045], [s * 0.27, 1.70, -0.336], 0, C.linen);
    if (!lod) {
      // tiny embossed dot/chevron pictogram (no letters)
      p.ico({ r: 0.022, detail: 0, at: [s * 0.27, 1.70, -0.362], scale: [1.4, 1, 0.5], color: C.brassDark });
    }
  }
  // red cloth runner on the middle shelf, hanging over the front edge
  box(p, [0.34, 0.022, 0.36], [0, 0.827, 0.03], 0, C.red);
  p.extrude({
    poly: [[-0.17, 0.83], [0.17, 0.83], [0.17, 0.71], [0.10, 0.645], [0.0, 0.70], [-0.10, 0.645], [-0.17, 0.71]],
    depth: 0.03, bevel: lod ? 0 : 0.006, at: [0, 0, -0.205], color: C.red,
  });
  if (!lod) {
    box(p, [0.30, 0.022, 0.034], [0, 0.737, -0.205], 0, C.orange);
  }
  warpPart(p, { ground: true, centerX: true, centerZ: true });
  return { part: p, solid: true };
}

// ===========================================================================
// 4. hero_wanted_board — 2.0 x 2.2 x 0.6 — two-post shingled notice board
// ===========================================================================
function buildHeroWantedBoard(lod) {
  const p = new Part('hero_wanted_board');
  const bv = lod ? 0.012 : 0.022;
  // two posts
  for (const s of [-1, 1]) {
    box(p, [0.13, 2.00, 0.13], [s * 0.86, 1.03, 0.02], bv, C.timberDark);
    if (!lod) box(p, [0.04, 1.86, 0.02], [s * 0.86, 1.03, -0.05], 0, C.timberMid);
  }
  // base stones at the post feet
  const stones = lod
    ? [[-0.88, 0.12, -0.14, 0.16, 0.14, 0.15, C.stone, 10], [-0.84, 0.12, 0.16, 0.15, 0.13, 0.15, C.stoneDark, 30],
      [0.88, 0.12, -0.14, 0.16, 0.14, 0.15, C.stoneLight, -15], [0.84, 0.12, 0.16, 0.15, 0.13, 0.15, C.stone, 20]]
    : [[-0.88, 0.13, -0.14, 0.17, 0.15, 0.16, C.stone, 10], [-0.84, 0.13, 0.16, 0.16, 0.14, 0.16, C.stoneDark, 30],
      [-0.72, 0.09, -0.05, 0.11, 0.09, 0.11, C.stoneDark, 0],
      [0.88, 0.13, -0.14, 0.17, 0.15, 0.16, C.stoneLight, -15], [0.84, 0.13, 0.16, 0.16, 0.14, 0.16, C.stone, 20],
      [0.72, 0.09, -0.05, 0.11, 0.09, 0.11, C.stoneLight, 0]];
  stones.forEach(([x, y, z, sx, sy, sz, col, yaw], i) => {
    p.ico({ r: 1, detail: !lod && (i === 0 || i === 3) ? 1 : 0, at: [x, y, z], scale: [sx, sy, sz], rot: [0, yaw, 0], color: col });
  });
  // board planks (3 horizontal)
  const plankCols = [C.timber, C.timberMid, C.timber];
  for (let i = 0; i < 3; i += 1) {
    box(p, [1.64 + (i === 1 ? 0.01 : 0), 0.335, 0.075], [0, 1.045 + i * 0.335, 0.02 + (i === 1 ? 0.003 : 0)], lod ? 0 : 0.015, plankCols[i]);
  }
  // frame rails + post braces
  box(p, [1.78, 0.09, 0.12], [0, 0.90, 0.02], bv, C.timberDark);
  box(p, [1.78, 0.09, 0.12], [0, 1.91, 0.02], bv, C.timberDark);
  for (const s of [-1, 1]) {
    box(p, [0.07, 0.36, 0.07], [s * 0.74, 1.80, 0.02], 0, C.timber, [0, 0, s * 42]);
  }
  // shingled gable roof (ridge along X)
  const ridgeY = 2.125;
  const ridgeZ = 0.02;
  const slope = 39.2;
  const roofHalf = (sign, sCols) => {
    const rf = new Part('roof_half');
    box(rf, [1.96, 0.055, 0.37], [0, 0, 0.175], lod ? 0 : 0.01, C.timberDark);
    if (!lod) {
      const xsUp = [-0.74, -0.25, 0.25, 0.74];
      xsUp.forEach((x, i) => {
        box(rf, [0.47, 0.036, 0.20], [x + (i % 2 ? 0.015 : -0.01), 0.044, 0.10], 0.008, sCols[i % sCols.length], [0, i % 2 ? 2 : -2, 0]);
      });
      const xsLo = [-0.78, -0.39, 0, 0.39, 0.78];
      xsLo.forEach((x, i) => {
        box(rf, [0.38, 0.036, 0.20], [x + (i % 2 ? -0.012 : 0.01), 0.041, 0.255], 0.008, sCols[(i + 2) % sCols.length], [0, i % 2 ? -2 : 2, 0]);
      });
    } else {
      const xsLo = [-0.72, -0.24, 0.24, 0.72];
      xsLo.forEach((x, i) => box(rf, [0.46, 0.04, 0.20], [x, 0.045, 0.255], 0, sCols[i % sCols.length]));
    }
    addSub(p, rf, { rot: [slope, sign < 0 ? 180 : 0, 0], at: [0, ridgeY, ridgeZ] });
  };
  const sCols = [C.timberMid, C.timber, C.teal, C.timberMid, C.timberLight, C.timber];
  roofHalf(1, sCols);
  roofHalf(-1, [C.timber, C.teal, C.timberMid, C.timberLight, C.timber, C.timberMid]);
  // ridge cap
  box(p, [1.99, 0.075, 0.11], [0, 2.157, ridgeZ], lod ? 0 : 0.018, C.timberDark);

  // 3 empty portrait frames (linen panels, timber frame, brass corners)
  for (const x of [-0.54, 0, 0.54]) {
    box(p, [0.34, 0.42, 0.036], [x, 1.48, -0.026], 0, C.linen);
    const fz = -0.042;
    box(p, [0.42, 0.04, 0.036], [x, 1.48 + 0.23, fz], 0, C.timberLight);
    box(p, [0.42, 0.04, 0.036], [x, 1.48 - 0.23, fz], 0, C.timberLight);
    box(p, [0.04, 0.50, 0.036], [x - 0.19, 1.48, fz], 0, C.timberLight);
    box(p, [0.04, 0.50, 0.036], [x + 0.19, 1.48, fz], 0, C.timberLight);
    if (!lod) {
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        box(p, [0.075, 0.075, 0.03], [x + sx * 0.19, 1.48 + sy * 0.23, fz - 0.014], 0, C.brass);
      }
      // little brass nail on frame top
      p.ico({ r: 0.022, detail: 0, at: [x, 1.74, -0.066], scale: [1, 1, 0.5], color: C.brassDark });
    }
  }
  // 3 crime pictogram plaques: burst/star, hammer, lightning bolt (no letters)
  const plX = [-0.54, 0, 0.48];
  for (const x of plX) {
    box(p, [0.34, 0.30, 0.03], [x, 1.025, -0.028], 0, C.linenLight);
  }
  // burst / star
  const star = [];
  const spikes = lod ? 6 : 8;
  for (let i = 0; i < spikes * 2; i += 1) {
    const a = (i / (spikes * 2)) * Math.PI * 2 + 0.2;
    const r = i % 2 === 0 ? 0.10 : 0.047;
    star.push([r * Math.cos(a), 1.025 + r * Math.sin(a)]);
  }
  p.extrude({ poly: star, depth: 0.028, bevel: 0, at: [plX[0], 0, -0.054], color: C.ink });
  // hammer
  const hammer = [
    [-0.024, -0.115], [0.024, -0.115], [0.024, 0.02], [0.085, 0.02], [0.098, 0.036], [0.098, 0.088],
    [0.078, 0.104], [-0.078, 0.104], [-0.098, 0.088], [-0.098, 0.036], [-0.085, 0.02], [-0.024, 0.02],
  ];
  p.extrude({ poly: hammer, depth: 0.028, bevel: 0, at: [plX[1], 1.025, -0.054], color: C.ink });
  // lightning bolt
  const bolt = [
    [0.042, -0.115], [-0.068, 0.012], [-0.012, 0.012], [-0.05, 0.118], [0.072, -0.018], [0.012, -0.018],
  ];
  p.extrude({ poly: bolt, depth: 0.028, bevel: 0, at: [plX[2], 1.025, -0.054], color: C.ink });

  // red wax seal + ribbon tails (lower right)
  const seal = [];
  const nSeal = lod ? 8 : 12;
  for (let i = 0; i < nSeal * 2; i += 1) {
    const a = (i / (nSeal * 2)) * Math.PI * 2;
    const r = i % 2 === 0 ? 0.072 : 0.060;
    seal.push([0.735 + r * Math.cos(a), 1.135 + r * Math.sin(a)]);
  }
  p.extrude({ poly: seal, depth: 0.04, bevel: 0, at: [0, 0, -0.036], color: C.red });
  if (!lod) {
    p.ico({ r: 0.032, detail: 0, at: [0.735, 1.135, -0.062], scale: [1, 1, 0.45], color: C.redDark });
    p.extrude({ poly: [[0.70, 1.08], [0.735, 1.085], [0.70, 0.945], [0.675, 0.97]], depth: 0.024, at: [0, 0, -0.028], color: C.redDark });
    p.extrude({ poly: [[0.735, 1.085], [0.775, 1.08], [0.79, 0.955], [0.755, 0.965]], depth: 0.024, at: [0, 0, -0.028], color: C.red });
  }
  // pinned extra notices + corner nails (LOD0 only)
  if (!lod) {
    box(p, [0.16, 0.19, 0.022], [0.735, 1.56, -0.026], 0, C.linenDark, [0, 0, 6]);
    p.ico({ r: 0.02, detail: 0, at: [0.735, 1.64, -0.042], scale: [1, 1, 0.6], color: C.brassDark });
    p.ico({ r: 0.02, detail: 0, at: [-0.735, 1.645, -0.042], scale: [1, 1, 0.6], color: C.brassDark });
    p.ico({ r: 0.02, detail: 0, at: [-0.76, 1.02, -0.04], scale: [1, 1, 0.6], color: C.brassDark });
  }
  // dangling rope + lantern hook off the right eave
  p.tube({
    points: [[0.88, 1.94, -0.19], [0.905, 1.78, -0.215], [0.89, 1.61, -0.225], [0.90, 1.52, -0.225]],
    radii: [0.026, 0.025, 0.024, 0.022], seg: lod ? 4 : 5, phase: 45, color: C.rope,
  });
  p.ico({ r: 0.045, detail: 0, at: [0.895, 1.60, -0.225], color: C.ropeDark });
  p.tube({
    points: [[0.90, 1.55, -0.225], [0.88, 1.46, -0.25], [0.835, 1.435, -0.27], [0.80, 1.48, -0.275], [0.805, 1.52, -0.27]],
    radii: [0.019, 0.018, 0.016, 0.013, 0.009], seg: lod ? 4 : 5, phase: 45, color: C.brass,
  });
  warpPart(p, { ground: true, centerX: true, centerZ: true });
  return { part: p, solid: true };
}

// ===========================================================================
// Batch definition + build
// ===========================================================================
const ASSETS = [
  {
    name: 'training_dummy', solid: true, parts: (lod) => [buildTrainingDummy(lod).part],
    meta: {
      aether_use: 'A battered village training dummy with a patched linen torso, pot helm, coiled spring arm and wooden club.',
      wave: 2, lane: 'W2-E', theme: 'village', tags: ['village_life', 'village'],
    },
  },
  {
    name: 'wrestling_ring_post', solid: true, parts: (lod) => [buildWrestlingPost(lod).part],
    meta: {
      aether_use: 'A corner post of the village wrestling ring wrapped in rope turns with a torn orange-red pennant and stone weights.',
      wave: 2, lane: 'W2-E', theme: 'village', tags: ['village_life', 'village'],
    },
  },
  {
    name: 'trophy_cabinet', solid: true, parts: (lod) => [buildTrophyCabinet(lod).part],
    meta: {
      aether_use: 'An open freestanding timber trophy cabinet with three empty shelves, brass hooks, blank plaques and a red cloth runner.',
      wave: 2, lane: 'W2-E', theme: 'village', tags: ['village_life', 'village'],
    },
  },
  {
    name: 'hero_wanted_board', solid: true, parts: (lod) => [buildHeroWantedBoard(lod).part],
    meta: {
      aether_use: 'A two-post shingled wanted board with three empty portrait frames, three crime pictograms, a red wax seal and a hanging lantern hook.',
      wave: 2, lane: 'W2-E', theme: 'village', tags: ['village_life', 'village'],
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
