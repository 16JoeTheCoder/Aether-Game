// build_wave2_breakables.mjs — Wave 2 Lane W2-M: village breakables (4 intact/broken pairs).
// Deterministic generator; authored LOD0 + LOD1, packed through lod.mjs, exact sidecars.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds, DEG } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');
const REPO = path.resolve(PIPE, '../../..');
const FOLDER = 'breakables_pairs';
const RAW = path.join(REPO, '_work/generated_assets', FOLDER, 'raw');
const OUT = path.join(REPO, 'aether/assets/models/generated', FOLDER);

const C = {
  timber: '#6B4A32',
  timberDark: '#573A27',
  timberDeep: '#4E3524',
  timberLight: '#7E5940',
  plank: '#77543A',
  plankAlt: '#82603F',
  rawWood: '#D2B084',
  rawWoodMid: '#BE9A6E',
  linen: '#D9C9A8',
  linenDark: '#C4B28C',
  rope: '#B7A47F',
  brass: '#B68B46',
  brassDark: '#9E7840',
  iron: '#395463',
  ironLight: '#4A6878',
  stone: '#8A8172',
  stoneDark: '#746C60',
  stoneLight: '#9C9282',
  moss: '#5D744A',
  orange: '#CF8650',
  terracotta: '#C07C50',
  terraLight: '#D29066',
  terraDark: '#A66B45',
  terraInner: '#6A4632',
  clayRaw: '#D9AE88',
};

const addBox = (p, size, at, bevel, color, rot = [0, 0, 0]) => p.box({ size, at, bevel, color, rot });
const ringRect = (dr, dy) => [[-dr, -dy], [dr, -dy], [dr, dy], [-dr, dy]];

function xfP(p, { rot = [0, 0, 0], pivot = [0, 0, 0] }) {
  let [x, y, z] = [p[0] - pivot[0], p[1] - pivot[1], p[2] - pivot[2]];
  const [rx, ry, rz] = rot.map((d) => d * DEG);
  [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
  [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)];
  [x, z] = [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)];
  return [x + pivot[0], y + pivot[1], z + pivot[2]];
}

function rotateTris(part, rot, pivot = [0, 0, 0]) {
  if (rot.some((v) => v !== 0)) for (const t of part.tris) t.v = t.v.map((p) => xfP(p, { rot, pivot }));
}

function warpPart(part, { rot = [0, 0, 0], pivot = [0, 0, 0], ground = true, centerX = false, centerZ = false } = {}) {
  rotateTris(part, rot, pivot);
  const b = bounds([part]);
  const dy = ground ? -b.min[1] : 0;
  const dx = centerX ? -(b.min[0] + b.max[0]) / 2 : 0;
  const dz = centerZ ? -(b.min[2] + b.max[2]) / 2 : 0;
  if (dy || dx || dz) for (const t of part.tris) t.v = t.v.map((p) => [p[0] + dx, p[1] + dy, p[2] + dz]);
}

function movePart(part, [dx, dy, dz]) {
  for (const t of part.tris) t.v = t.v.map((p) => [p[0] + dx, p[1] + dy, p[2] + dz]);
  return part;
}

/** Rotate src, then place its bbox centre XZ at at[0], at[2] and its min_y at at[1]; merge into dst. */
function placePart(dst, src, { rot = [0, 0, 0], pivot = [0, 0, 0], at = [0, 0, 0] }) {
  rotateTris(src, rot, pivot);
  const b = bounds([src]);
  movePart(src, [at[0] - (b.min[0] + b.max[0]) / 2, at[1] - b.min[1], at[2] - (b.min[2] + b.max[2]) / 2]);
  dst.tris.push(...src.tris);
  return dst;
}

/** Jagged stave polygon: width w, height h, jagged top. */
function jagPoly(w, h, style = 0) {
  const hw = w / 2;
  const tops = [
    [[hw, h * 0.55], [hw * 0.72, h * 0.82], [hw * 0.42, h * 0.66], [hw * 0.18, h], [-hw * 0.06, h * 0.72],
      [-hw * 0.3, h * 0.94], [-hw * 0.58, h * 0.68], [-hw, h * 0.84]],
    [[hw, h * 0.86], [hw * 0.55, h * 0.62], [hw * 0.22, h * 0.96], [-hw * 0.1, h * 0.66], [-hw * 0.42, h * 0.88],
      [-hw * 0.7, h * 0.58], [-hw, h * 0.78]],
    [[hw, h * 0.72], [hw * 0.6, h], [hw * 0.25, h * 0.7], [0, h * 0.9], [-hw * 0.35, h * 0.62], [-hw * 0.66, h * 0.86],
      [-hw, h * 0.6]],
  ][style % 3];
  return [[-hw, 0], [hw, 0], ...tops];
}

/** Extruded plate in XY (thickness along Z); broad faces coloured outer/inner, broken edges raw. */
function jagPlate(p, { w, h, depth, at, rot = [0, 0, 0], pivot = [0, 0, 0], style = 0, poly = null, colOuter,
  colInner = null, colRaw = C.rawWood, bevel = 0, faceColor = null }) {
  p.extrude({
    poly: poly ?? jagPoly(w, h, style), depth, bevel, at, rot, pivot,
    color: ({ n, c }) => {
      if (Math.abs(n[2]) > 0.65) {
        if (faceColor) return faceColor({ n, c });
        return n[2] > 0 ? colOuter : (colInner ?? colOuter);
      }
      return colRaw;
    },
  });
}

/** Half lid/disc polygon: semicircle toward +X, jagged torn chord near x=0. */
function halfDiscPoly(r, teeth = 4) {
  const pts = [];
  const n = 8;
  for (let i = 0; i <= n; i += 1) {
    const a = (-90 + (180 * i) / n) * DEG;
    pts.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  for (let k = 1; k < teeth; k += 1) {
    const y = r - (2 * r * k) / teeth;
    pts.push([k % 2 ? -0.16 * r : 0.05 * r, y]);
  }
  return pts;
}

/** Curved shell shard (portion of a pot wall) with jagged top; closed solid. */
function shardShell(p, { a0, a1, cols, y0, y1, r0, r1, jag, thick, colOuter, colInner, colRaw }) {
  const tris = [];
  const cols3 = [];
  const P = (r, a, y) => [r * Math.sin(a * DEG), y, r * Math.cos(a * DEG)];
  const radAt = (y) => r0 + (r1 - r0) * ((y - y0) / (y1 - y0));
  const O = [];
  const I = [];
  for (let i = 0; i <= cols; i += 1) {
    const a = a0 + ((a1 - a0) * i) / cols;
    const yt = y1 + jag[i];
    O.push([P(radAt(y0), a, y0), P(radAt(yt), a, yt)]);
    I.push([P(radAt(y0) - thick, a, y0), P(radAt(yt) - thick, a, yt)]);
  }
  const pushQuad = (a, b, c, d, hint, col) => {
    const nrm = [
      (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]),
      (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]),
      (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]),
    ];
    const flip = nrm[0] * hint[0] + nrm[1] * hint[1] + nrm[2] * hint[2] < 0;
    const pair = flip ? [[a, d, c], [a, c, b]] : [[a, b, c], [a, c, d]];
    for (const t of pair) { tris.push(t); cols3.push(col); }
  };
  for (let i = 0; i < cols; i += 1) {
    const am = (a0 + ((a1 - a0) * (i + 0.5)) / cols) * DEG;
    const hin = [Math.sin(am), 0, Math.cos(am)];
    pushQuad(O[i][0], O[i + 1][0], O[i + 1][1], O[i][1], hin, colOuter);
    pushQuad(I[i][0], I[i + 1][0], I[i + 1][1], I[i][1], [-hin[0], 0, -hin[2]], colInner);
    pushQuad(O[i][1], O[i + 1][1], I[i + 1][1], I[i][1], [hin[0] * 0.2, 1, hin[2] * 0.2], colRaw);
    pushQuad(O[i][0], O[i + 1][0], I[i + 1][0], I[i][0], [0, -1, 0], colRaw);
  }
  const a0r = a0 * DEG;
  const a1r = a1 * DEG;
  pushQuad(O[0][0], O[0][1], I[0][1], I[0][0], [-Math.cos(a0r), 0, Math.sin(a0r)], colRaw);
  pushQuad(O[cols][0], O[cols][1], I[cols][1], I[cols][0], [Math.cos(a1r), 0, -Math.sin(a1r)], colRaw);
  p.solid(tris, ({ i }) => cols3[i], {}, 'shard');
}

/** Helical coil points around +Y. */
function helixPts({ y0, y1, R, turns, stepsPerTurn, phase = 0 }) {
  const pts = [];
  const n = Math.round(turns * stepsPerTurn);
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    const a = phase * DEG + turns * 360 * DEG * t;
    pts.push([R * Math.sin(a), y0 + (y1 - y0) * t, R * Math.cos(a)]);
  }
  return pts;
}

function stoneChunk(p, x, y, z, r, sy, col, rotY = 0, seed = 0) {
  p.ico({
    r: 1, detail: 0, at: [x, y, z], scale: [r * 1.06, r * sy, r * 0.94], rot: [0, rotY, 0], color: col,
    radius: (d) => 1 + 0.12 * Math.sin(d[0] * 4.1 + seed) * Math.cos(d[2] * 3.3 + seed * 2),
  });
}

// ===========================================================================
// 1. break_barrel_intact — 0.9 x 1.1 x 0.9
// ===========================================================================
function buildBarrelIntact(lod) {
  const p = new Part('break_barrel_intact');
  const seg = lod ? 10 : 16;
  const profile = lod
    ? [[0, 0], [0.335, 0], [0.385, 0.14], [0.42, 0.50], [0.395, 0.90], [0.38, 1.045], [0.355, 1.07], [0.32, 1.055], [0, 1.04]]
    : [[0, 0], [0.335, 0], [0.36, 0.035], [0.395, 0.16], [0.41, 0.34], [0.418, 0.55], [0.41, 0.75],
      [0.395, 0.92], [0.378, 1.02], [0.378, 1.06], [0.36, 1.075], [0.322, 1.06], [0.308, 1.04], [0, 1.04]];
  const paintSides = lod ? [3, 4] : [7, 8];
  const paintBand = lod ? [3] : [4, 5];
  const staveCols = [C.timber, C.plank, C.timberLight];
  p.lathe({
    profile, seg, phase: 0,
    color: ({ band, side }) => {
      if (band === -1) return C.timberDark;
      if (band === profile.length - 2) return C.timberDeep;
      if (paintBand.includes(band) && paintSides.includes(side)) return C.orange;
      return staveCols[side % 3];
    },
  });
  const hoops = lod
    ? [[0.386, 0.14, C.brass], [0.422, 0.52, C.iron], [0.385, 0.95, C.brass]]
    : [[0.397, 0.15, C.brass], [0.428, 0.55, C.iron], [0.386, 0.95, C.brass]];
  const hoopSeg = lod ? 10 : 16;
  for (const [R, y, col] of hoops) p.ring({ R, seg: hoopSeg, at: [0, y, 0], section: ringRect(0.019, 0.036), color: col });
  const rivets = lod
    ? [[0.45, 0.55], [-0.45, 0.55], [0, 0.45, 0.55], [0, -0.45, 0.55]]
    : [[0.45, 0, 0.55], [-0.45, 0, 0.55], [0, 0.45, 0.55], [0, -0.45, 0.55],
      [0.28, 0.28, 0.95], [-0.28, -0.28, 0.95], [0.29, -0.29, 0.15], [-0.29, 0.29, 0.15]];
  for (const rv of rivets) {
    const [x, z, y] = rv;
    if (rv.length === 2) {
      p.ico({ r: 0.02, detail: 0, at: [x, z, 0.55], color: C.brassDark });
      continue;
    }
    const rr = Math.hypot(x, z) || 1;
    const nx = x + (x / rr) * 0.025;
    const nz = z + (z / rr) * 0.025;
    p.ico({ r: 0.02, detail: 0, at: [nx, y, nz], color: C.brassDark });
  }
  // lid planks with dark gap
  const lidCols = [C.plank, C.plankAlt, C.plank];
  const lidW = lod ? [0.66, 0.62] : [0.66, 0.64, 0.63];
  const lidZ = lod ? [-0.105, 0.095] : [-0.205, 0.0, 0.205];
  for (let i = 0; i < lidW.length; i += 1) {
    addBox(p, [lidW[i], 0.05, 0.185], [i === 1 ? 0.006 : -0.004, 1.055, lidZ[i]], lod ? 0 : 0.01,
      lidCols[i % 3], [0, i === 2 ? 1.5 : i === 0 ? -1.0 : 0.4, 0]);
  }
  if (!lod) {
    for (const z of [-0.255, 0.25]) {
      for (const x of [-0.2, 0.2]) p.ico({ r: 0.019, detail: 0, at: [x, 1.085, z], scale: [1, 0.7, 1], color: C.brass });
    }
  }
  // bung plug on the front-right
  p.lathe({
    profile: [[0, -0.03], [0.058, -0.03], [0.065, 0.005], [0.052, 0.032], [0, 0.036]],
    seg: lod ? 6 : 8, phase: 22.5, at: [0.175, 0.70, -0.375], rot: [-90, 0, 0],
    color: ({ band }) => (band === 0 ? C.timberDark : C.timberLight),
  });
  // stave ribs + rope wrap under the lid
  if (!lod) {
    for (let i = 0; i < 8; i += 1) {
      const a = ((i + 0.5) / 8) * 360 * DEG;
      addBox(p, [0.036, 0.50, 0.03], [0.42 * Math.sin(a), 0.54, 0.42 * Math.cos(a)], 0, C.plank, [0, a / DEG, 0]);
    }
    p.ring({ R: 0.378, seg: 16, at: [0, 1.0, 0], section: ringRect(0.016, 0.022), color: C.rope });
  } else {
    p.ring({ R: 0.378, seg: 10, at: [0, 1.0, 0], section: ringRect(0.016, 0.022), color: C.rope });
  }
  warpPart(p, { ground: true, centerX: true, centerZ: true });
  return p;
}

// ===========================================================================
// 2. break_barrel_broken — 0.95 x 0.55 x 0.95
// ===========================================================================
function buildBarrelBroken(lod) {
  const p = new Part('break_barrel_broken');
  const seg = lod ? 10 : 14;
  const profile = lod
    ? [[0, 0], [0.335, 0], [0.385, 0.14], [0.41, 0.30], [0.385, 0.36], [0, 0.34]]
    : [[0, 0], [0.335, 0], [0.36, 0.035], [0.395, 0.16], [0.41, 0.30], [0.405, 0.36], [0.375, 0.375], [0, 0.35]];
  const staveCols = [C.timber, C.plank, C.timberLight];
  p.lathe({
    profile, seg, phase: 0,
    color: ({ band, side }) => {
      if (band === profile.length - 2) return C.timberDeep;
      return staveCols[(side + 1) % 3];
    },
  });
  p.ring({ R: 0.398, seg, at: [0, 0.15, 0], section: ringRect(0.019, 0.036), color: C.brass });
  p.ring({ R: 0.418, seg: lod ? 5 : 8, a0: 25, a1: 225, at: [0, 0.315, 0], section: ringRect(0.018, 0.03), color: C.iron });
  // upright jagged staves rising from the rim (gap at the front)
  const upright = lod
    ? [30, 80, 125, 232, 280, 325]
    : [22, 54, 86, 118, 148, 212, 242, 272, 302, 332];
  const paintAngles = lod ? [80] : [54, 86];
  for (const ang of upright) {
    const paint = paintAngles.includes(ang);
    const tilt = (ang === 148 || ang === 212 || ang === 22) ? 14 : 4 + (ang % 3) * 2;
    const h = 0.12 + ((ang * 7) % 11) * 0.011;
    const R = 0.375;
    jagPlate(p, {
      w: 0.112, h, depth: 0.032, style: (ang / 5) | 0,
      at: [R * Math.sin(ang * DEG), 0.295, R * Math.cos(ang * DEG)], rot: [tilt, ang, 0],
      colOuter: paint ? C.orange : staveCols[Math.round(ang) % 3],
      colInner: C.rawWoodMid,
    });
  }
  // torn lid half leaning against the stump front-right
  const lid = new Part('lid_half');
  jagPlate(lid, {
    w: 0.36, h: 0.36, depth: 0.05, style: 1, at: [0, 0, 0], bevel: lod ? 0 : 0.008,
    poly: halfDiscPoly(0.265, 4), colRaw: C.rawWood,
    faceColor: ({ c }) => (Math.floor((c[0] + 0.45) * 3.6) % 2 ? C.plank : C.plankAlt),
  });
  placePart(p, lid, { rot: [15, 12, -8], at: [0.06, 0, -0.27] });
  // popped loose hoop leaning on the left side of the stump
  const hoopLoose = new Part('hoop_loose');
  hoopLoose.ring({ R: 0.23, seg: lod ? 9 : 12, section: ringRect(0.024, 0.028), color: C.brass });
  placePart(p, hoopLoose, { rot: [66, 12, 14], at: [-0.25, 0, 0.08] });
  // loose staves + splinters lying around the foot (flat plates)
  const loose = lod
    ? [[198, 0.23, 0.40, 12], [130, 0.20, 0.39, 60], [345, 0.19, 0.40, -70]]
    : [[198, 0.24, 0.40, 12], [140, 0.21, 0.39, 55], [92, 0.19, 0.38, 105], [345, 0.22, 0.40, -65], [252, 0.18, 0.39, 160]];
  loose.forEach(([ang, len, rad, yaw], i) => {
    const t = new Part('stave');
    jagPlate(t, {
      w: 0.10, h: len, depth: 0.03, style: i, at: [0, 0, 0], colRaw: C.rawWoodMid,
      colOuter: i === 0 ? C.orange : staveCols[i % 3],
      colInner: C.rawWood,
    });
    const px = rad * Math.sin(ang * DEG);
    const pz = rad * Math.cos(ang * DEG);
    placePart(p, t, { rot: [-90, yaw, 0], at: [px, 0.004, pz] });
  });
  // splinters
  const spl = lod
    ? [[-0.28, -0.22, 30], [0.28, 0.28, -40], [0.34, -0.12, 80]]
    : [[-0.28, -0.22, 30], [0.28, 0.28, -40], [0.34, -0.12, 80], [0.04, 0.40, 10], [-0.38, 0.10, -25], [0.14, -0.36, 120]];
  spl.forEach(([x, z, yaw], i) => {
    const a = yaw * DEG;
    const dx = Math.cos(a) * 0.07;
    const dz = Math.sin(a) * 0.07;
    p.tube({
      points: [[x - dx, 0.018, z - dz], [x + dx, 0.018 + (i % 2) * 0.008, z + dz]],
      radii: [0.024, 0.006], seg: 4, phase: 45, color: i % 2 ? C.rawWoodMid : C.timberLight,
    });
  });
  // two small debris chips
  if (!lod) {
    stoneChunk(p, 0.36, 0.03, 0.18, 0.05, 0.7, C.rawWood, 20, 1);
    stoneChunk(p, -0.16, 0.025, -0.40, 0.045, 0.7, C.timberLight, 40, 2);
  }
  warpPart(p, { ground: true, centerX: true, centerZ: true });
  return p;
}

// ===========================================================================
// 3. break_crate_intact — 1.0 x 1.0 x 1.0
// ===========================================================================
function buildCrateIntact(lod) {
  const p = new Part('break_crate_intact');
  const bevel = lod ? 0 : 0.009;
  const half = 0.43;
  const pcols = [C.timber, C.plank, C.timberLight, C.plankAlt];
  addBox(p, [0.90, 0.05, 0.40], [0, 0.025, 0.215], lod ? 0 : 0.008, C.timberDark);
  addBox(p, [0.90, 0.05, 0.40], [0, 0.025, -0.215], lod ? 0 : 0.008, C.timberDark);
  const rows = lod ? [[0.30, 0.44], [0.76, 0.44]] : [[0.19, 0.27], [0.50, 0.27], [0.81, 0.27]];
  rows.forEach(([y, h], i) => {
    for (const z of [-half, half]) {
      addBox(p, [0.90, h, 0.05], [0, y + (i % 2 ? 0.004 : -0.003), z], bevel, pcols[(i + (z > 0 ? 1 : 0)) % 4],
        [0, 0, (i % 2 ? 0.7 : -0.6) * (z > 0 ? 1 : -1)]);
    }
    if (lod && i === 0) {
      for (const x of [-half, half]) addBox(p, [0.05, 0.60, 0.86], [x, 0.43, 0], bevel, C.plank);
    } else {
      for (const x of [-half, half]) {
        addBox(p, [0.05, h, 0.86], [x, y + (i % 2 ? -0.004 : 0.003), 0], bevel, pcols[(i + (x > 0 ? 2 : 0)) % 4],
          [0, 0, (i % 2 ? -0.5 : 0.6) * (x > 0 ? 1 : -1)]);
      }
    }
  });
  const lidZ = lod ? [-0.22, 0.22] : [-0.345, -0.115, 0.115, 0.345];
  lidZ.forEach((z, i) => {
    addBox(p, [0.92 - (i % 2) * 0.012, 0.05, lod ? 0.42 : 0.222], [0.004 * (i % 2 ? 1 : -1), 0.945, z],
      bevel, pcols[(i + 1) % 4], [0, i % 2 ? 0.8 : -0.6, 0]);
  });
  addBox(p, [0.90, 0.032, 0.075], [0, 0.984, -0.27], lod ? 0 : 0.008, C.timberDark);
  addBox(p, [0.90, 0.032, 0.075], [0, 0.984, 0.27], lod ? 0 : 0.008, C.timberDark);
  for (const x of [-0.452, 0.452]) {
    for (const z of [-0.452, 0.452]) {
      addBox(p, [0.085, 0.985, 0.085], [x, 0.4925, z], lod ? 0.008 : 0.012, C.timberDark);
    }
  }
  const nails = lod
    ? [[-0.452, 0.78, -0.497], [-0.452, 0.22, -0.497], [0.452, 0.78, -0.497], [0.452, 0.22, -0.497]]
    : [[-0.452, 0.80, -0.497], [-0.452, 0.20, -0.497], [0.452, 0.80, -0.497], [0.452, 0.20, -0.497],
      [-0.452, 0.80, 0.497], [0.452, 0.20, 0.497], [0, 1.0, -0.27], [0, 1.0, 0.27]];
  for (const [x, y, z] of nails) addBox(p, [0.034, 0.034, 0.02], [x, y, z], 0, C.brass);
  const gripSeg = lod ? 4 : 6;
  for (const s of [-1, 1]) {
    for (const z of [-0.17, 0.17]) addBox(p, [0.06, 0.075, 0.07], [s * 0.478, 0.66, z], 0, C.timberDark);
    p.tube({ points: [[s * 0.49, 0.655, -0.17], [s * 0.505, 0.665, 0], [s * 0.49, 0.655, 0.17]], radii: 0.026, seg: gripSeg, phase: 45, color: C.rope });
  }
  const ropePts = lod
    ? [[-0.505, 0.44, -0.30], [-0.505, 0.43, 0.30], [0, 0.435, 0.505], [0.505, 0.43, 0.30], [0.505, 0.445, -0.30], [0, 0.44, -0.505], [-0.505, 0.44, -0.30]]
    : [[-0.505, 0.43, -0.30], [-0.505, 0.415, 0.30], [-0.30, 0.44, 0.505], [0.30, 0.45, 0.505], [0.505, 0.43, 0.30], [0.505, 0.415, -0.30], [0.30, 0.44, -0.505], [-0.30, 0.45, -0.505], [-0.505, 0.43, -0.30]];
  p.tube({ points: ropePts, radii: 0.024, seg: lod ? 3 : 4, phase: 45, color: C.rope });
  p.ico({ r: 0.052, detail: 0, at: [0.32, 0.44, -0.512], color: C.rope });
  p.tube({ points: [[0.30, 0.42, -0.515], [0.27, 0.32, -0.528], [0.29, 0.22, -0.52]], radii: [0.022, 0.02, 0.014], seg: lod ? 3 : 4, phase: 45, color: C.rope });
  p.tube({ points: [[0.35, 0.42, -0.515], [0.39, 0.34, -0.528], [0.38, 0.26, -0.525]], radii: [0.022, 0.018, 0.012], seg: lod ? 3 : 4, phase: 45, color: C.rope });
  // pictogram stencil on the front (-Z): cog + arrow (no letters)
  const stZ = -0.47;
  const cogSeg = lod ? 6 : 8;
  p.lathe({
    profile: [[0, 0], [0.098, 0], [0.098, 0.022], [0, 0.022]], seg: cogSeg, phase: 22.5,
    at: [-0.15, 0.57, stZ + 0.01], rot: [-90, 0, 0], color: C.orange,
  });
  const teethN = lod ? 4 : 6;
  for (let k = 0; k < teethN; k += 1) {
    const a = (k / teethN) * 360 * DEG;
    addBox(p, [0.044, 0.052, 0.024], [-0.15 + Math.cos(a) * 0.112, 0.57 + Math.sin(a) * 0.112, stZ], 0, C.orange, [0, 0, a / DEG]);
  }
  p.ico({ r: 0.036, detail: 0, at: [-0.15, 0.57, stZ - 0.012], scale: [1, 1, 0.35], color: C.timberDark });
  p.extrude({
    poly: [[-0.155, 0.05], [0.03, 0.05], [0.03, 0.108], [0.155, 0], [0.03, -0.108], [0.03, -0.05], [-0.155, -0.05]],
    depth: 0.022, bevel: 0, at: [0.10, 0.57, stZ], color: C.brass,
  });
  warpPart(p, { ground: true, centerX: true, centerZ: true });
  return p;
}

// ===========================================================================
// 4. break_crate_broken — 1.05 x 0.5 x 1.05
// ===========================================================================
function buildCrateBroken(lod) {
  const p = new Part('break_crate_broken');
  const pcols = [C.timber, C.plank, C.timberLight, C.plankAlt];
  // base skids / fallen bottom planks
  addBox(p, [0.76, 0.05, 0.30], [-0.06, 0.025, 0.22], lod ? 0 : 0.008, C.timberDark, [0, 8, 0]);
  addBox(p, [0.46, 0.05, 0.24], [0.20, 0.025, -0.10], lod ? 0 : 0.008, C.timberDark, [0, -28, 0]);
  // --- back panel standing (broken top on the middle plank) ---
  const back = new Part('back_panel');
  const bBev = lod ? 0 : 0.01;
  addBox(back, [0.24, 0.46, 0.045], [-0.20, 0.23, 0], bBev, C.plank, [0, 0, 1.5]);
  addBox(back, [0.24, 0.40, 0.045], [0.06, 0.20, 0], bBev, C.plankAlt, [0, 0, -1.2]);
  jagPlate(back, { w: 0.24, h: lod ? 0.27 : 0.30, depth: 0.045, style: 2, at: [0.31, 0.0, 0], rot: [0, 0, -3], colOuter: C.timberLight, colInner: C.rawWoodMid });
  addBox(back, [0.80, 0.085, 0.055], [0.03, 0.11, -0.045], lod ? 0 : 0.008, C.timberDark, [0, 0, 1]);
  addBox(back, [0.085, 0.46, 0.085], [-0.385, 0.23, 0.01], lod ? 0 : 0.012, C.timberDark);
  // half cog stencil on the panel front
  back.extrude({
    poly: [[0, 0.11], [0.06, 0.095], [0.085, 0.045], [0.105, 0.022], [0.095, 0], [0.045, -0.01], [0, 0]],
    depth: 0.02, bevel: 0, at: [-0.16, 0.365, -0.035], color: C.orange,
  });
  back.extrude({
    poly: [[-0.145, 0.05], [0.03, 0.05], [0.03, 0.10], [0.13, 0], [0.03, -0.10], [0.03, -0.05], [-0.145, -0.05]],
    depth: 0.02, bevel: 0, at: [0.14, 0.33, -0.035], color: C.brass,
  });
  placePart(p, back, { rot: [2, -10, -2], at: [-0.08, 0.035, 0.30] });
  // --- right side panel, shorter, turned ~80 deg ---
  const side = new Part('side_panel');
  addBox(side, [0.22, 0.36, 0.045], [-0.14, 0.18, 0], bBev, C.timber, [0, 0, 2]);
  jagPlate(side, { w: 0.22, h: 0.24, depth: 0.045, style: 0, at: [0.10, 0.0, 0], rot: [0, 0, -4], colOuter: C.plank, colInner: C.rawWoodMid });
  addBox(side, [0.50, 0.08, 0.055], [0, 0.085, -0.045], lod ? 0 : 0.008, C.timberDark);
  placePart(p, side, { rot: [0, 82, 7], at: [0.33, 0.03, 0.02] });
  // --- broken corner post stump ---
  jagPlate(p, { w: 0.095, h: 0.30, depth: 0.095, style: 1, poly: [[-0.0475, 0], [0.0475, 0], [0.0475, 0.17], [0.02, 0.24], [0.03, 0.30], [-0.01, 0.22], [-0.03, 0.27], [-0.0475, 0.19]],
    at: [0.40, 0.0, -0.32], rot: [0, 6, -5], colOuter: C.timberDark, colInner: C.timberDark });
  // --- lid snapped in two, lying askew ---
  const lidA = new Part('lidA');
  addBox(lidA, [0.70, 0.05, 0.19], [0, 0.025, -0.105], bBev, C.plank, [0, 0, 0.8]);
  addBox(lidA, [0.68, 0.05, 0.19], [0.01, 0.025, 0.105], bBev, C.plankAlt, [0, 0, -0.6]);
  addBox(lidA, [0.72, 0.036, 0.07], [0, 0.058, -0.19], 0, C.timberDark, [0, 0, 1]);
  placePart(p, lidA, { rot: [0, 16, 4], at: [-0.13, 0.0, -0.25] });
  const lidB = new Part('lidB');
  jagPlate(lidB, { w: 0.54, h: 0.21, depth: 0.05, style: 1, at: [0, 0, 0], rot: [0, 0, 0], bevel: lod ? 0 : 0.008, colOuter: C.plankAlt, colInner: C.timberDeep });
  lidB.extrude({
    poly: [[-0.27, 0], [0.27, 0], [0.27, 0.075], [0.20, 0.075], [0.17, 0.13], [-0.23, 0.13], [-0.27, 0.09]],
    depth: 0.05, bevel: lod ? 0 : 0.008, at: [0, 0.012, -0.125], rot: [0, 0, 0],
    color: ({ n }) => (Math.abs(n[2]) > 0.6 ? (n[2] > 0 ? C.plank : C.timberDeep) : C.rawWood),
  });
  placePart(p, lidB, { rot: [0, -30, 0], at: [0.18, 0.03, -0.18] });
  // --- scattered slats with jagged ends ---
  const slats = lod
    ? [[-0.36, 0.05, 72, 0.34, 0], [0.30, 0.26, 30, 0.32, 1], [0.04, -0.34, 78, 0.30, 0]]
    : [[-0.37, 0.05, 72, 0.38, 0], [0.32, 0.26, 30, 0.34, 1], [0.04, -0.34, 78, 0.30, 0], [-0.14, 0.37, -22, 0.28, 2]];
  slats.forEach(([x, z, yaw, len, st], i) => {
    const t = new Part('slat');
    jagPlate(t, { w: 0.105, h: len, depth: 0.032, style: st, at: [0, 0, 0], colOuter: pcols[i % 4], colInner: C.rawWoodMid });
    placePart(p, t, { rot: [-90, yaw, 0], at: [x, i === 1 ? 0.04 : 0.0, z] });
  });
  // --- nails ---
  const nails = lod
    ? [[0.36, 0.02, 0.18], [-0.24, 0.035, -0.36], [0.02, 0.07, 0.36]]
    : [[0.36, 0.02, 0.18], [-0.24, 0.035, -0.36], [0.02, 0.07, 0.36], [-0.34, 0.03, -0.10], [0.30, 0.06, -0.34], [-0.06, 0.03, 0.44]];
  for (const [x, y, z] of nails) addBox(p, [0.05, 0.022, 0.022], [x, y, z], 0, C.brass, [0, (x * 300) % 90, 0]);
  // --- rope tail on the front ---
  p.tube({
    points: [[-0.42, 0.026, -0.42], [-0.28, 0.026, -0.47], [-0.10, 0.028, -0.42], [0.04, 0.026, -0.47]],
    radii: [0.024, 0.024, 0.022, 0.014], seg: lod ? 3 : 4, phase: 45, color: C.rope,
  });
  p.ico({ r: 0.048, detail: 0, at: [-0.42, 0.045, -0.42], scale: [1, 0.8, 1], color: C.rope });
  // splinters
  const spl = lod ? [[0.24, -0.44], [-0.44, -0.28]] : [[0.24, -0.44], [-0.44, -0.28], [0.46, -0.12], [0.16, 0.44]];
  spl.forEach(([x, z], i) => {
    const a = (i * 57 + 20) * DEG;
    p.tube({
      points: [[x - Math.cos(a) * 0.06, 0.018, z - Math.sin(a) * 0.06], [x + Math.cos(a) * 0.07, 0.02, z + Math.sin(a) * 0.07]],
      radii: [0.024, 0.005], seg: 4, phase: 45, color: i % 2 ? C.rawWoodMid : C.timberLight,
    });
  });
  warpPart(p, { ground: true, centerX: true, centerZ: true });
  return p;
}

// ===========================================================================
// 5. break_pot_intact — 0.75 x 0.8 x 0.75
// ===========================================================================
function buildPotIntact(lod) {
  const p = new Part('break_pot_intact');
  const seg = lod ? 10 : 16;
  const profile = lod
    ? [[0, 0], [0.19, 0], [0.295, 0.16], [0.345, 0.38], [0.31, 0.53], [0.262, 0.62], [0.262, 0.67]]
    : [[0, 0], [0.185, 0], [0.21, 0.02], [0.255, 0.07], [0.305, 0.17], [0.335, 0.30], [0.345, 0.40],
      [0.335, 0.48], [0.305, 0.55], [0.265, 0.60], [0.258, 0.655], [0.262, 0.67]];
  const bodyCols = [C.terracotta, C.terraDark, C.terracotta];
  p.lathe({
    profile, seg, phase: 0,
    color: ({ band, side }) => {
      if (band === -1) return C.terraDark;
      if (band === profile.length - 2) return C.terraInner;
      if (band === (lod ? 3 : 6)) return C.brass; // painted band
      return bodyCols[side % 3];
    },
  });
  // thick rim with a chipped notch at the front-left
  p.ring({
    R: 0.292, seg: lod ? 12 : 18, a0: 200, a1: 520, at: [0, 0.672, 0],
    section: ringRect(0.032, 0.036), color: C.terracotta,
  });
  if (!lod) {
    // notch shadow chip
    p.ring({
      R: 0.294, seg: 2, a0: 166, a1: 196, at: [0, 0.668, 0], section: ringRect(0.03, 0.026), color: C.terraInner,
    });
  }
  // ear handles on +X / -X
  for (const s of [-1, 1]) {
    p.ring({
      R: 0.06, seg: lod ? 6 : 8, rot: [90, 0, 0], at: [s * 0.315, 0.565, 0],
      section: ringRect(0.023, 0.03), color: C.terraDark,
    });
  }
  // lid / plug with knob
  p.lathe({
    profile: lod
      ? [[0, 0.63], [0.245, 0.63], [0.26, 0.67], [0.24, 0.70], [0.11, 0.715], [0, 0.72]]
      : [[0, 0.63], [0.24, 0.63], [0.262, 0.672], [0.248, 0.695], [0.12, 0.715], [0, 0.72]],
    seg: lod ? 10 : 12, phase: 15,
    color: ({ band }) => (band === -1 ? C.terraInner : band < 2 ? C.terraDark : C.terraLight),
  });
  p.lathe({
    profile: [[0, 0.705], [0.035, 0.715], [0.075, 0.745], [0.075, 0.772], [0.045, 0.79], [0, 0.798]],
    seg: lod ? 6 : 8, phase: 22.5, color: C.brass,
  });
  // chevron mark on the front above the painted band
  for (const s of [-1, 1]) {
    addBox(p, [0.13, 0.048, 0.05], [s * 0.055, 0.462 + (s < 0 ? 0.018 : 0.018), -0.335], 0, C.orange, [0, 0, s * 34]);
  }
  if (!lod) {
    // two brass drop dots flanking the chevron
    for (const s of [-1, 1]) {
      p.ico({ r: 0.026, detail: 0, at: [s * 0.17, 0.455, -0.30 * 0.94], scale: [1, 1, 0.5], color: C.brass });
    }
    // stitched clay coil seam lines (thin clay bands)
    p.ring({ R: 0.335, seg: 16, at: [0, 0.25, 0], section: ringRect(0.01, 0.014), color: C.terraLight });
  }
  warpPart(p, { ground: true, centerX: true, centerZ: true });
  return p;
}

// ===========================================================================
// 6. break_pot_broken — 0.85 x 0.35 x 0.85
// ===========================================================================
function buildPotBroken(lod) {
  const p = new Part('break_pot_broken');
  // base ring (lower pot fragment), hollow with dark inside
  const seg = lod ? 10 : 16;
  const profile = lod
    ? [[0, 0], [0.185, 0], [0.255, 0.06], [0.27, 0.15], [0.265, 0.19], [0.235, 0.19], [0.215, 0.075], [0, 0.065]]
    : [[0, 0], [0.185, 0], [0.205, 0.012], [0.232, 0.04], [0.262, 0.085], [0.274, 0.15], [0.27, 0.19],
      [0.24, 0.19], [0.23, 0.14], [0.205, 0.075], [0, 0.062]];
  p.lathe({
    profile, seg, phase: 0,
    color: ({ band }) => {
      if (band === -1) return C.terraDark;
      if (band === profile.length - 2) return C.terraInner;
      if (band === (lod ? 2 : 4)) return C.terraLight;
      if (band >= (lod ? 4 : 7)) return C.terraInner;
      return band % 2 ? C.terracotta : C.terraDark;
    },
  });
  // standing curved shards on the rim
  const shA = new Part('shardA');
  shardShell(shA, {
    a0: 112, a1: 192, cols: lod ? 2 : 4, y0: 0.11, y1: lod ? 0.27 : 0.30, r0: 0.268, r1: 0.345,
    jag: lod ? [0.025, -0.02, 0.02] : [0.02, -0.035, 0.04, -0.022, 0.028], thick: 0.036,
    colOuter: C.terracotta, colInner: C.terraInner, colRaw: C.clayRaw,
  });
  p.tris.push(...shA.tris);
  if (!lod) {
    const band = new Part('bandA');
    shardShell(band, {
      a0: 114, a1: 190, cols: 3, y0: 0.17, y1: 0.228, r0: 0.309, r1: 0.327,
      jag: [0, 0, 0, 0], thick: 0.012, colOuter: C.brass, colInner: C.brass, colRaw: C.brass,
    });
    p.tris.push(...band.tris);
  }
  const shB = new Part('shardB');
  shardShell(shB, {
    a0: 292, a1: 356, cols: lod ? 2 : 3, y0: 0.11, y1: lod ? 0.22 : 0.25, r0: 0.268, r1: 0.335,
    jag: lod ? [0.02, -0.025, 0.01] : [0.025, -0.02, 0.03, -0.028], thick: 0.036,
    colOuter: C.terraDark, colInner: C.terraInner, colRaw: C.clayRaw,
  });
  p.tris.push(...shB.tris);
  if (!lod) {
    const bandB = new Part('bandB');
    shardShell(bandB, {
      a0: 296, a1: 353, cols: 3, y0: 0.165, y1: 0.212, r0: 0.30, r1: 0.314,
      jag: [0, 0, 0, 0], thick: 0.012, colOuter: C.brass, colInner: C.brass, colRaw: C.brass,
    });
    p.tris.push(...bandB.tris);
  }
  // lying curved shards spread outward
  const lying = lod
    ? [[24, 0.33, 0.175], [104, 0.33, 0.17], [170, 0.33, 0.17]]
    : [[24, 0.33, 0.18], [102, 0.33, 0.17], [168, 0.33, 0.17], [240, 0.33, 0.165]];
  lying.forEach(([ang, rad, len], i) => {
    const t = new Part('lying');
    shardShell(t, {
      a0: -27, a1: 27, cols: lod ? 2 : 4, y0: 0, y1: len, r0: 0.34, r1: 0.37,
      jag: lod ? [0.012, -0.02, 0.015] : [0.015, -0.022, 0.028, -0.02, 0.01], thick: 0.035,
      colOuter: i === 0 ? C.terracotta : C.terraDark, colInner: C.terraInner, colRaw: C.clayRaw,
    });
    placePart(p, t, {
      rot: [-78, ang, 0],
      at: [rad * Math.sin(ang * DEG), 0.0, rad * Math.cos(ang * DEG)],
    });
  });
  // orange chevron mark painted on the front lying shard (top face)
  const chX = 0.33 * Math.sin(24 * DEG) + 0.02;
  const chZ = 0.33 * Math.cos(24 * DEG) - 0.055;
  for (const s of [-1, 1]) {
    addBox(p, [lod ? 0.085 : 0.075, 0.016, 0.03], [chX + s * 0.036, 0.064, chZ], 0, C.orange, [0, 0, 0]);
  }
  // spilled pebbles / seeds
  const pebs = lod
    ? [[0.0, 0.085, 0.0, 0.045, C.linen], [-0.02, 0.045, -0.36, 0.045, C.linen], [0.13, 0.04, -0.30, 0.038, C.brassDark]]
    : [[0.0, 0.085, 0.01, 0.045, C.linen], [-0.07, 0.082, 0.05, 0.036, C.brassDark], [0.06, 0.082, -0.04, 0.032, C.linenDark],
      [-0.02, 0.042, -0.36, 0.046, C.linen], [0.13, 0.038, -0.31, 0.04, C.brassDark], [-0.12, 0.036, -0.33, 0.034, C.terraLight]];
  for (const [x, y, z, r, col] of pebs) p.ico({ r, detail: 0, at: [x, y, z], scale: [1, 0.72, 1], color: col });
  // small clay chips
  if (!lod) {
    p.ico({ r: 0.05, detail: 0, at: [0.24, 0.04, 0.20], scale: [1.1, 0.6, 0.9], color: C.clayRaw });
    p.ico({ r: 0.04, detail: 0, at: [-0.24, 0.032, -0.24], scale: [1.1, 0.6, 0.9], color: C.terraDark });
  }
  warpPart(p, { ground: true, centerX: true, centerZ: true });
  return p;
}

// ===========================================================================
// 7. break_sign_intact — 1.4 x 2.0 x 0.5
// ===========================================================================
function addStoneBase(p, cx, lod) {
  const stones = lod
    ? [[-0.20, -0.02, 0.15, 0.74, C.stone], [0.00, -0.10, 0.14, 0.7, C.stoneDark], [0.17, -0.02, 0.145, 0.72, C.stoneLight],
      [0.05, 0.09, 0.135, 0.7, C.stone], [-0.15, 0.08, 0.125, 0.68, C.stoneDark], [-0.03, 0.02, 0.105, 0.66, C.stoneLight]]
    : [[-0.21, -0.02, 0.15, 0.76, C.stone], [-0.01, -0.105, 0.138, 0.7, C.stoneDark], [0.16, -0.085, 0.142, 0.74, C.stoneLight],
      [0.20, 0.055, 0.145, 0.72, C.stone], [0.06, 0.10, 0.134, 0.7, C.stoneDark], [-0.14, 0.09, 0.125, 0.68, C.stoneLight],
      [-0.04, 0.02, 0.11, 0.66, C.stoneLight], [0.13, -0.03, 0.10, 0.62, C.stone]];
  stones.forEach(([dx, dz, r, sy, col], i) => {
    const y = Math.min(i >= 6 ? 0.235 : r * sy * 0.8, 0.3);
    stoneChunk(p, cx + dx, y, dz, r, sy, col, (i * 37) % 90, i + 1);
  });
  const moss = lod
    ? [[-0.20, 0.075, -0.15, 0.075, C.moss]]
    : [[-0.20, 0.085, -0.15, 0.075, C.moss], [0.27, 0.06, 0.10, 0.07, C.moss]];
  for (const [x, y, z, r, col] of moss) p.ico({ r, detail: 0, at: [cx + x, y, z], scale: [1.2, 0.55, 1.0], color: col });
}

function mugPictogram(p, x, y, zs, lod, full = true) {
  // zs: array of face z positions (with sign of the face)
  for (const z of zs) {
    const s = Math.sign(z);
    addBox(p, [full ? 0.17 : 0.085, 0.20, 0.022], [full ? x : x + 0.045, y, z], 0, C.linen);
    addBox(p, [full ? 0.172 : 0.087, 0.04, 0.024], [full ? x : x + 0.045, y - 0.06, z + s * 0.001], 0, C.orange);
    if (full) {
      p.ring({ R: 0.052, seg: lod ? 4 : 6, rot: [90, 0, 0], at: [x + 0.125, y + 0.015, z + s * 0.001], section: ringRect(0.014, 0.014), color: C.linen });
    }
    p.ico({ r: 0.038, detail: 0, at: [full ? x - 0.045 : x + 0.062, y + 0.125, z + s * 0.002], scale: [1, 0.9, 0.35], color: C.linen });
    p.ico({ r: 0.036, detail: 0, at: [full ? x + 0.035 : x + 0.045, y + 0.135, z + s * 0.002], scale: [1, 0.9, 0.35], color: C.linenDark });
  }
}

function buildSignIntact(lod) {
  const p = new Part('break_sign_intact');
  // post
  addBox(p, [0.13, 1.80, 0.13], [0.44, 0.90, 0], lod ? 0 : 0.014, C.timberDark, [0, 0, -1.5]);
  if (!lod) {
    addBox(p, [0.155, 0.06, 0.155], [0.455, 0.86, 0], 0, C.iron, [0, 0, -1.5]);
    addBox(p, [0.155, 0.06, 0.155], [0.47, 1.18, 0], 0, C.iron, [0, 0, -1.5]);
  }
  addBox(p, [0.165, 0.055, 0.165], [0.44, 1.81, 0], lod ? 0 : 0.01, C.brass);
  p.ico({ r: 0.055, detail: lod ? 0 : 1, at: [0.44, 1.86, 0], color: C.brass });
  // mast + pennant
  p.tube({ points: [[0.44, 1.80, 0], [0.44, 1.985, 0]], radii: 0.024, seg: lod ? 4 : 5, phase: 45, color: C.timber });
  p.extrude({
    poly: [[0, 0.04], [0.27, -0.02], [0.0, -0.155]], depth: 0.028, bevel: 0, at: [0.455, 1.935, 0], color: C.orange,
  });
  // stone wedge base
  addStoneBase(p, 0.44, lod);
  // bracket arm + brace
  addBox(p, [1.08, 0.10, 0.10], [-0.08, 1.78, 0], lod ? 0 : 0.012, C.timberDark);
  addBox(p, [0.50, 0.07, 0.07], [0.17, 1.605, 0], lod ? 0 : 0.01, C.timber, [0, 0, -31.5]);
  addBox(p, [0.055, 0.125, 0.125], [-0.625, 1.78, 0], lod ? 0 : 0.01, C.brass);
  // hanging double-sided plank sign board (3 planks)
  const boardBevel = lod ? 0 : 0.009;
  const planks = lod
    ? [[1.40, 0.232, 0.16], [1.40, 0.232, 0.16]]
    : [[1.245, 0.152, 0.085], [1.40, 0.155, 0.085], [1.558, 0.152, 0.085]];
  planks.forEach(([y, h, th], i) => {
    addBox(p, [1.10, h, th], [-0.08 + (i === 1 ? 0.006 : 0), y, i === 0 ? -0.004 : i === 2 ? 0.003 : 0],
      boardBevel, [C.plank, C.timberLight, C.plankAlt][i], [0, 0, i === 0 ? 0.6 : i === 2 ? -0.5 : 0]);
  });
  if (lod) {
    // thin dark gap strip between the 2 LOD1 planks
    addBox(p, [1.09, 0.014, 0.07], [-0.08, 1.40, 0], 0, C.timberDeep);
  }
  // brass corner brackets (both faces)
  for (const [x, y] of [[-0.60, 1.195], [-0.60, 1.605], [0.44, 1.195], [0.44, 1.605]]) {
    for (const zs of [0.055, -0.055]) {
      addBox(p, [0.085, 0.048, 0.022], [x, y + (y > 1.4 ? -0.025 : 0.025), zs], 0, C.brass);
      addBox(p, [0.048, 0.085, 0.022], [x, y, zs], 0, C.brass);
    }
  }
  // rope ties to the arm + brass eye plates
  for (const x of [-0.48, 0.18]) {
    addBox(p, [0.07, 0.05, 0.105], [x, 1.615, 0], 0, C.brass);
    p.tube({
      points: [[x, 1.635, 0], [x - 0.008, 1.70, 0.012], [x, 1.75, 0]],
      radii: 0.022, seg: lod ? 3 : 5, phase: 45, color: C.rope,
    });
    if (!lod) p.ico({ r: 0.04, detail: 0, at: [x, 1.66, -0.032], scale: [1, 1, 0.8], color: C.rope });
  }
  // pictogram mug on both faces (front -Z and back +Z)
  mugPictogram(p, -0.20, 1.39, lod ? [-0.056, 0.056] : [-0.057, 0.055], lod, true);
  // a couple of nails
  if (!lod) {
    for (const x of [-0.36, 0.30]) addBox(p, [0.03, 0.03, 0.02], [x, 1.40, -0.045], 0, C.brass);
  }
  warpPart(p, { ground: true, centerX: true, centerZ: true });
  return p;
}

// ===========================================================================
// 8. break_sign_broken — 1.4 x 1.1 x 0.8
// ===========================================================================
function boardHalfPoly(w, h, side) {
  // side -1: jagged on left; +1: jagged on right
  const hw = w / 2;
  const hh = h / 2;
  if (side > 0) {
    return [[-hw, -hh], [hw - 0.04, -hh], [hw, -hh * 0.45], [hw - 0.075, -hh * 0.12], [hw + 0.01, hh * 0.25],
      [hw - 0.055, hh * 0.62], [hw - 0.015, hh], [-hw, hh]];
  }
  return [[-hw + 0.015, hh], [-hw + 0.055, hh * 0.62], [-hw - 0.01, hh * 0.25], [-hw + 0.075, -hh * 0.12],
    [-hw, -hh * 0.45], [-hw + 0.04, -hh], [hw, -hh], [hw, hh]];
}

function plankFace({ n, c, eave, eaveAlt, eaveDeep }) {
  if (Math.abs(n[2]) > 0.6) {
    if (n[2] > 0) return Math.floor((c[1] + 0.3) * 6.4) % 2 ? eave : eaveAlt;
    return eaveDeep;
  }
  return C.rawWood;
}

function buildSignBroken(lod) {
  const p = new Part('break_sign_broken');
  // stone wedge base at the right
  addStoneBase(p, 0.34, lod);
  // snapped post stub planted in the stones, leaning slightly left, jagged top
  const tilt = 8;
  const postH = lod ? 0.88 : 0.92;
  const tb = tilt * DEG;
  const foot = [0.34, 0.0, 0];
  const top = [foot[0] - Math.sin(tb) * postH, Math.cos(tb) * postH, 0];
  addBox(p, [0.13, postH, 0.13], [(foot[0] + top[0]) / 2, top[1] / 2, 0], lod ? 0 : 0.012, C.timberDark, [0, 0, tilt]);
  jagPlate(p, {
    w: 0.125, h: lod ? 0.14 : 0.17, depth: 0.125, style: 0, at: [top[0] - 0.002, top[1] - 0.025, 0], rot: [0, 0, tilt],
    colOuter: C.timberDark, colInner: C.timberDark, colRaw: C.rawWood,
  });
  if (!lod) {
    // snapped iron strap on the stub
    addBox(p, [0.15, 0.06, 0.15], [0.34 - Math.sin(tb) * 0.55, 0.55, 0], 0.008, C.iron, [0, 0, tilt]);
  }
  // --- sign half A (with mug body + handle) leaning against the stub/base, front side ---
  const halfA = new Part('halfA');
  jagPlate(halfA, {
    w: 0.56, h: 0.48, depth: 0.085, bevel: lod ? 0 : 0.008, poly: boardHalfPoly(0.56, 0.48, +1),
    faceColor: (f) => plankFace({ ...f, eave: C.plank, eaveAlt: C.plankAlt, eaveDeep: C.timberDeep }),
  });
  // pictorial fragment: mug body + handle + foam (front & back faces)
  for (const zs of [0.058, -0.058]) {
    const s = Math.sign(zs);
    addBox(halfA, [0.115, 0.19, 0.022], [-0.075, -0.03, zs], 0, C.linen);
    addBox(halfA, [0.117, 0.04, 0.024], [-0.075, -0.085, zs + s * 0.001], 0, C.orange);
    if (lod) {
      addBox(halfA, [0.026, 0.09, 0.022], [0.045, -0.035, zs], 0, C.linen);
    } else {
      halfA.ring({ R: 0.05, seg: 6, rot: [90, 0, 0], at: [0.02, -0.015, zs + s * 0.001], section: ringRect(0.014, 0.014), color: C.linen });
    }
    halfA.ico({ r: 0.044, detail: 0, at: [-0.10, 0.10, zs + s * 0.002], scale: [1, 0.9, 0.35], color: C.linen });
    // brass corner brackets on left top/bottom corners
    addBox(halfA, [0.08, 0.046, 0.022], [-0.235, 0.18, zs + s * 0.006], 0, C.brass);
    addBox(halfA, [0.046, 0.08, 0.022], [-0.20, 0.205, zs + s * 0.006], 0, C.brass);
    addBox(halfA, [0.08, 0.046, 0.022], [-0.235, -0.20, zs + s * 0.006], 0, C.brass);
    if (!lod) addBox(halfA, [0.046, 0.08, 0.022], [-0.20, -0.16, zs + s * 0.006], 0, C.brass);
  }
  placePart(p, halfA, { rot: [20, 14, -13], at: [-0.12, 0.0, -0.17] });
  // --- sign half B (with foam + right brackets) lying flat askew on the ground ---
  const halfB = new Part('halfB');
  jagPlate(halfB, {
    w: 0.56, h: 0.48, depth: 0.085, bevel: lod ? 0 : 0.008, poly: boardHalfPoly(0.56, 0.48, -1),
    faceColor: (f) => plankFace({ ...f, eave: C.timberLight, eaveAlt: C.timber, eaveDeep: C.timberDeep }),
  });
  for (const zs of [0.058, -0.058]) {
    const s = Math.sign(zs);
    halfB.ico({ r: 0.044, detail: 0, at: [0.10, 0.11, zs + s * 0.002], scale: [1, 0.9, 0.35], color: C.linenDark });
    if (!lod) halfB.ico({ r: 0.042, detail: 0, at: [0.03, 0.125, zs + s * 0.002], scale: [1, 0.9, 0.35], color: C.linen });
    addBox(halfB, [0.085, 0.048, 0.022], [0.235, 0.18, zs + s * 0.006], 0, C.brass);
    addBox(halfB, [0.048, 0.085, 0.022], [0.20, 0.205, zs + s * 0.006], 0, C.brass);
    addBox(halfB, [0.085, 0.048, 0.022], [0.235, -0.20, zs + s * 0.006], 0, C.brass);
    if (!lod) addBox(halfB, [0.048, 0.085, 0.022], [0.20, -0.16, zs + s * 0.006], 0, C.brass);
  }
  placePart(p, halfB, { rot: [-86, 22, 0], at: [-0.35, 0.02, 0.11] });
  // --- broken bracket arm lying on the front ground ---
  const arm = new Part('arm');
  addBox(arm, [0.42, 0.10, 0.10], [-0.10, 0, 0], lod ? 0 : 0.01, C.timberDark);
  jagPlate(arm, {
    w: 0.10, h: 0.24, depth: 0.10, style: 0, at: [0.11, 0, 0.0], rot: [0, 0, 90], colOuter: C.timberDark, colInner: C.timberDark, colRaw: C.rawWood,
  });
  addBox(arm, [0.055, 0.125, 0.125], [-0.30, 0, 0], 0, C.brass);
  arm.ring({ R: 0.07, seg: lod ? 5 : 7, rot: [0, 0, 90], at: [0.0, 0, 0], section: ringRect(0.02, 0.02), color: C.rope });
  placePart(p, arm, { rot: [0, 10, 0], at: [-0.25, 0.0, -0.29] });
  // --- rope tail + knot ---
  p.tube({
    points: [[-0.02, 0.026, -0.26], [-0.10, 0.026, -0.18], [-0.24, 0.026, -0.14], [-0.30, 0.026, -0.05]],
    radii: [0.023, 0.022, 0.02, 0.013], seg: lod ? 3 : 4, phase: 45, color: C.rope,
  });
  p.ico({ r: 0.045, detail: 0, at: [-0.02, 0.04, -0.26], scale: [1, 0.8, 1], color: C.rope });
  // splinters
  const spl = lod
    ? [[0.10, -0.28, 30], [-0.46, 0.22, -50]]
    : [[0.10, -0.28, 30], [-0.46, 0.22, -50], [0.52, 0.20, 70], [0.16, 0.30, 15], [-0.54, -0.10, 80], [0.42, -0.24, 120]];
  spl.forEach(([x, z, yaw], i) => {
    const a = yaw * DEG;
    const dx = Math.cos(a) * 0.075;
    const dz = Math.sin(a) * 0.075;
    p.tube({
      points: [[x - dx, 0.018, z - dz], [x + dx, 0.018 + (i % 2) * 0.006, z + dz]],
      radii: [0.024, 0.006], seg: 4, phase: 45, color: i % 2 ? C.rawWoodMid : C.timberLight,
    });
  });
  // loose nails
  if (!lod) {
    addBox(p, [0.055, 0.02, 0.022], [0.22, 0.02, 0.36], 0, C.brass, [0, 35, 0]);
    addBox(p, [0.055, 0.02, 0.022], [-0.44, 0.02, 0.34], 0, C.brass, [0, -20, 0]);
  }
  warpPart(p, { ground: true, centerX: true, centerZ: true });
  return p;
}

// ===========================================================================
// Build + pack
// ===========================================================================
const DEFS = [
  {
    name: 'break_barrel_intact', builder: buildBarrelIntact, solid: true,
    tags: ['breakable', 'break_pair', 'barrel'],
    aether_use: 'Intact coopered village barrel that breaks into break_barrel_broken when smashed.',
  },
  {
    name: 'break_barrel_broken', builder: buildBarrelBroken, solid: false,
    tags: ['breakable', 'break_pair', 'barrel'],
    aether_use: 'Smashed lower half of the village barrel with its popped hoop, loose staves and torn lid half.',
  },
  {
    name: 'break_crate_intact', builder: buildCrateIntact, solid: true,
    tags: ['breakable', 'break_pair', 'crate'],
    aether_use: 'Intact plank supply crate with rope tie and cog-and-arrow stencil that swaps to break_crate_broken.',
  },
  {
    name: 'break_crate_broken', builder: buildCrateBroken, solid: false,
    tags: ['breakable', 'break_pair', 'crate'],
    aether_use: 'Shattered crate remains with two broken panels, a split lid and scattered jagged slats.',
  },
  {
    name: 'break_pot_intact', builder: buildPotIntact, solid: true,
    tags: ['breakable', 'break_pair', 'pot'],
    aether_use: 'Intact painted clay storage pot with ear handles and a chipped rim that swaps to break_pot_broken.',
  },
  {
    name: 'break_pot_broken', builder: buildPotBroken, solid: false,
    tags: ['breakable', 'break_pair', 'pot'],
    aether_use: 'Broken clay pot remains: base ring, curved painted shards spread outward and spilled seed lumps.',
  },
  {
    name: 'break_sign_intact', builder: buildSignIntact, solid: true,
    tags: ['breakable', 'break_pair', 'sign'],
    aether_use: 'Intact village hanging sign on a stone-wedged post with a mug pictogram and small orange pennant.',
  },
  {
    name: 'break_sign_broken', builder: buildSignBroken, solid: false,
    tags: ['breakable', 'break_pair', 'sign'],
    aether_use: 'Broken village sign: snapped post stub, the mug sign board split in two and a fallen bracket arm.',
  },
];
const PAIR = {
  break_barrel_intact: 'break_barrel_broken',
  break_barrel_broken: 'break_barrel_intact',
  break_crate_intact: 'break_crate_broken',
  break_crate_broken: 'break_crate_intact',
  break_pot_intact: 'break_pot_broken',
  break_pot_broken: 'break_pot_intact',
  break_sign_intact: 'break_sign_broken',
  break_sign_broken: 'break_sign_intact',
};

function pack(rawFile, outDir, idOut, ratio = 1.0) {
  execFileSync(process.execPath, [
    path.join(PIPE, 'lod.mjs'), '--in', rawFile, '--out-dir', outDir, '--id', idOut, '--ratios', String(ratio),
  ], { stdio: 'pipe' });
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
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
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

function buildAsset(def) {
  fs.mkdirSync(RAW, { recursive: true });
  const outDir = path.join(OUT, def.name);
  fs.mkdirSync(outDir, { recursive: true });
  const raw0 = path.join(RAW, `${def.name}_raw0.glb`);
  const raw1 = path.join(RAW, `${def.name}_raw1.glb`);
  writeProp(raw0, def.name, [def.builder(0)]);
  writeProp(raw1, def.name, [def.builder(1)]);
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
    wave: 2,
    lane: 'W2-M',
    theme: 'village',
    tags: def.tags,
    aether_use: def.aether_use,
    break_pair: PAIR[def.name],
  };
  fs.writeFileSync(path.join(outDir, `${def.name}.json`), JSON.stringify(sidecar, null, 2) + '\n');
  console.log(`${def.name}: lod0=${s0.tris} lod1=${s1.tris} (${(s1.tris / s0.tris * 100).toFixed(1)}%) size=${s0.size.map((v) => v.toFixed(2)).join('x')} min_y=${s0.min[1].toFixed(3)}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const def of DEFS) buildAsset(def);
}
export { DEFS, buildBarrelIntact, buildBarrelBroken, buildCrateIntact, buildCrateBroken, buildPotIntact, buildPotBroken, buildSignIntact, buildSignBroken };
