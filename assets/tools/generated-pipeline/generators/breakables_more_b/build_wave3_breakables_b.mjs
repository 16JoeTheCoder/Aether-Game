// build_wave3_breakables_b.mjs — Wave 3 lane W3-B (breakables_more_b).
// Village breakable pairs: market stall and village lamp post (intact + broken).
// Deterministic; authored LOD0 + authored LOD1 per asset. Usage (from repo root):
//   node assets/tools/generated-pipeline/generators/breakables_more_b/build_wave3_breakables_b.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds, rng, DEG, shade } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');
const REPO = path.resolve(PIPE, '../../..');
const FOLDER = 'breakables_more_b';
const RAW = path.join(REPO, '_work/generated_assets', FOLDER, 'raw');
const OUT = path.join(REPO, 'aether/assets/models/generated', FOLDER);

// Village palette (all sRGB saturation <= 0.62; brass #B68B46 sits at 0.615).
const C = {
  timber: '#6B4A32',
  timberDark: '#543A28',
  timberLight: '#8C6748',
  plank: '#7A5A3E',
  woodEnd: '#C9A77A',
  fracture: '#C8AE84',
  endDark: '#B08F60',
  linen: '#D9C9A8',
  linenDark: '#BFAF8E',
  brass: '#B68B46',
  brassDark: '#94703A',
  teal: '#395463',
  tealDark: '#2E434F',
  tealLight: '#52707E',
  stone: '#8A8172',
  stoneDark: '#746C5F',
  stoneLight: '#9E9585',
  stoneFracture: '#B0A695',
  clay: '#C37C4E',
  clayDark: '#A66A45',
  clayLight: '#D18F60',
  moss: '#5D744A',
  mossDark: '#4C6240',
  rope: '#8A7A5A',
  iron: '#4E5358',
  ironMid: '#5E6368',
  charcoal: '#3A3F44',
  amber: '#C88C52',
  amberPale: '#D0B27E',
  pane: '#4E6775',
};

const addBox = (p, size, at, bevel, color, rot = [0, 0, 0], scale = [1, 1, 1]) =>
  p.box({ size, at, bevel, color, rot, scale });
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

function mergePart(dst, src) {
  dst.tris.push(...src.tris);
  return dst;
}

function placeMerge(dst, src, rot, delta) {
  for (const t of src.tris) {
    t.v = t.v.map((p) => {
      const q = xfP(p, { rot });
      return [q[0] + delta[0], q[1] + delta[1], q[2] + delta[2]];
    });
  }
  return mergePart(dst, src);
}

/** Rotate a subassembly and drop it onto the floor (min y = lift), then merge. */
function mergeOnGround(dst, src, rot, dx, dz, lift = 0.01) {
  for (const t of src.tris) t.v = t.v.map((p) => xfP(p, { rot }));
  const b = bounds([src]);
  const dy = lift - b.min[1];
  for (const t of src.tris) t.v = t.v.map(([x, y, z]) => [x + dx, y + dy, z + dz]);
  mergePart(dst, src);
  return dy;
}

function finalize(p) {
  const b = bounds([p]);
  const dx = -(b.min[0] + b.max[0]) / 2;
  const dy = -b.min[1];
  const dz = -(b.min[2] + b.max[2]) / 2;
  for (const t of p.tris) t.v = t.v.map((v) => [v[0] + dx, v[1] + dy, v[2] + dz]);
  return [dx, dy, dz];
}

/** Closed thick cloth sheet over a rectangular X/Z grid. fnY(x,z) gives top surface. */
function thickSheet(p, { cols, rows, x0, x1, z0, z1, fnY, thick, color, label = 'sheet' }) {
  const T = [];
  const B = [];
  for (let j = 0; j <= rows; j += 1) {
    T.push([]);
    B.push([]);
    for (let i = 0; i <= cols; i += 1) {
      const x = x0 + ((x1 - x0) * i) / cols;
      const z = z0 + ((z1 - z0) * j) / rows;
      const y = fnY(x, z, i / cols, j / rows);
      T[j].push([x, y, z]);
      B[j].push([x, y - thick, z]);
    }
  }
  const tris = [];
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < cols; i += 1) {
      // top (+Y)
      tris.push([T[j][i], T[j + 1][i], T[j + 1][i + 1]], [T[j][i], T[j + 1][i + 1], T[j][i + 1]]);
      // bottom (-Y)
      tris.push([B[j][i], B[j + 1][i + 1], B[j + 1][i]], [B[j][i], B[j][i + 1], B[j + 1][i + 1]]);
    }
  }
  // front edge z = z0 (-Z)
  for (let i = 0; i < cols; i += 1) {
    tris.push([T[0][i], T[0][i + 1], B[0][i + 1]], [T[0][i], B[0][i + 1], B[0][i]]);
  }
  // back edge z = z1 (+Z)
  for (let i = 0; i < cols; i += 1) {
    tris.push([T[rows][i], B[rows][i], B[rows][i + 1]], [T[rows][i], B[rows][i + 1], T[rows][i + 1]]);
  }
  // left edge x = x0 (-X)
  for (let j = 0; j < rows; j += 1) {
    tris.push([T[j][0], B[j][0], B[j + 1][0]], [T[j][0], B[j + 1][0], T[j + 1][0]]);
  }
  // right edge x = x1 (+X)
  for (let j = 0; j < rows; j += 1) {
    tris.push([T[j][cols], T[j + 1][cols], B[j + 1][cols]], [T[j][cols], B[j + 1][cols], B[j][cols]]);
  }
  p.solid(tris, color, {}, label);
}

// ---------------------------------------------------------------------------
// 1. break_stall_intact — 2.4 x 2.4 x 1.4
// ---------------------------------------------------------------------------
function buildStallIntact(lod) {
  const p = new Part('break_stall_intact');

  // Four stone feet.
  const feet = [[-1.0, -0.58, 3], [1.0, -0.58, -2], [-1.0, 0.44, -3], [1.0, 0.44, 2]];
  for (const [x, z, yaw] of feet) {
    addBox(p, [0.26, 0.09, 0.26], [x, 0.045, z], lod ? 0 : 0.016, C.stone, [0, yaw, 0]);
  }
  // Four timber posts (front taller, back shorter, slight lean).
  for (const [x, z, top, lean, col] of [
    [-1.0, -0.58, 2.16, -1.5, C.timber], [1.0, -0.58, 2.16, 1.2, C.timberDark],
    [-1.0, 0.44, 1.93, -1.0, C.timberDark], [1.0, 0.44, 1.93, 1.4, C.timber],
  ]) {
    const h = top - 0.08;
    addBox(p, [0.115, h, 0.115], [x, 0.08 + h / 2, z], lod ? 0 : 0.016, col, [0, 0, lean]);
    // Rope lashing under the beam.
    addBox(p, [0.155, 0.075, 0.155], [x, top - 0.10, z], 0, C.rope);
    if (!lod) addBox(p, [0.145, 0.045, 0.145], [x, top - 0.165, z], 0, C.rope, [0, 4, 2]);
  }
  // Top beams: front, back and two sloped side beams.
  addBox(p, [2.24, 0.10, 0.09], [0, 2.13, -0.58], lod ? 0 : 0.016, C.timberDark);
  addBox(p, [2.24, 0.10, 0.09], [0, 1.90, 0.44], lod ? 0 : 0.016, C.timberDark);
  for (const sx of [-1, 1]) {
    addBox(p, [0.085, 0.085, 1.06], [sx * 1.0, 2.015, -0.07], lod ? 0 : 0.014, C.timberDark, [12.2, 0, 0]);
  }
  // Knee braces at front beam joints.
  for (const sx of [-1, 1]) {
    addBox(p, [0.06, 0.36, 0.06], [sx * 0.84, 1.95, -0.58], 0, C.timber, [0, 0, sx * 42]);
    if (!lod) addBox(p, [0.06, 0.34, 0.06], [sx * 1.0, 1.90, 0.28], 0, C.timberDark, [40, 0, 0]);
  }

  // Thick sloped linen awning: closed solid, sagging, orange stripe and patches.
  const awnY = (x, z) => {
    const t = (z + 0.76) / 1.36;
    const u = (x + 1.17) / 2.34;
    return 2.34 - 0.42 * t - 0.13 * Math.sin(Math.PI * t) - 0.04 * Math.sin(Math.PI * u)
      + 0.012 * Math.sin(u * Math.PI * 4);
  };
  thickSheet(p, {
    cols: lod ? 4 : 6, rows: lod ? 4 : 5, x0: -1.17, x1: 1.17, z0: -0.76, z1: 0.60,
    fnY: awnY, thick: 0.065,
    color: ({ c, n }) => {
      if (n[1] < -0.25) return C.linenDark;
      if (Math.abs(c[0] - 0.12) < 0.17) return C.clay;
      if (c[0] > -0.80 && c[0] < -0.46 && c[2] > -0.18 && c[2] < 0.20) return C.linenDark;
      if (c[0] > 0.42 && c[0] < 0.78 && c[2] > -0.54 && c[2] < -0.20) return C.clayLight;
      return C.linen;
    },
  });
  // Raised sewn patches on the awning.
  if (!lod) {
    addBox(p, [0.28, 0.022, 0.24], [-0.63, awnY(-0.63, 0.01) + 0.006, 0.01], 0, C.linenDark, [15, 4, 0]);
    addBox(p, [0.26, 0.022, 0.22], [0.58, awnY(0.58, -0.38) + 0.006, -0.38], 0, C.clayLight, [17, -5, 0]);
  }
  // Rope ties from awning corners to the posts.
  for (const sx of [-1, 1]) {
    p.tube({
      points: [[sx * 1.05, 2.28, -0.70], [sx * 1.0, 2.16, -0.64], [sx * 1.0, 2.06, -0.58]],
      radii: 0.022, seg: 4, phase: 45, color: C.rope,
    });
    if (!lod) {
      p.tube({
        points: [[sx * 1.05, 1.98, 0.55], [sx * 1.0, 1.92, 0.50], [sx * 1.0, 1.84, 0.45]],
        radii: 0.02, seg: 4, phase: 45, color: C.rope,
      });
    }
  }

  // Plank counter: 3 thick top planks, front apron, lower rail, side supports, side boards, shelf.
  for (const [z, col] of [[-0.38, C.timber], [-0.14, C.plank], [0.10, C.timber]]) {
    addBox(p, [2.08, 0.075, 0.238], [0, 0.93, z], lod ? 0 : 0.014, col, [0, 0, z * 0.8]);
  }
  addBox(p, [2.08, 0.30, 0.055], [0, 0.77, -0.49], lod ? 0 : 0.012, C.plank);
  addBox(p, [2.06, 0.07, 0.06], [0, 0.52, -0.49], 0, C.timberDark);
  for (const sx of [-1, 1]) {
    addBox(p, [0.075, 0.86, 0.075], [sx * 0.99, 0.49, -0.14], 0, C.timberDark);
    addBox(p, [0.05, 0.30, 0.64], [sx * 1.04, 0.77, -0.14], lod ? 0 : 0.012, C.timber);
  }
  addBox(p, [1.96, 0.05, 0.62], [0, 0.28, -0.15], 0, C.timberDark);
  // Hanging linen runner on the front apron with clay stripe + fringe.
  addBox(p, [0.52, 0.26, 0.022], [0.36, 0.78, -0.523], 0, C.linen);
  addBox(p, [0.52, 0.055, 0.026], [0.36, 0.80, -0.524], 0, C.clay);
  for (const x of [0.16, 0.34, 0.54]) {
    addBox(p, [0.05, 0.10, 0.02], [x, 0.62, -0.525], 0, C.linenDark);
  }

  // Brass hanging scale with two pans (front right).
  const sX = 0.55;
  const sZ = -0.67;
  p.tube({ points: [[sX, 2.10, -0.60], [sX, 1.99, -0.65], [sX, 1.88, sZ], [sX, 1.72, sZ]], radii: 0.024, seg: lod ? 4 : 5, phase: 45, color: C.brass });
  p.ico({ r: 0.035, detail: 0, at: [sX, 1.71, sZ], scale: [1, 1.1, 1], color: C.brassDark });
  addBox(p, [0.36, 0.036, 0.036], [sX, 1.70, sZ], 0, C.brass);
  const panX = [-0.15, 0.15];
  for (const dx of panX) {
    const px = sX + dx;
    p.tube({ points: [[px, 1.68, sZ], [px, 1.50, sZ]], radii: 0.013, seg: 4, phase: 45, color: C.brassDark });
    if (!lod) {
      p.tube({ points: [[px, 1.60, sZ], [px - 0.075, 1.45, sZ - 0.03]], radii: 0.009, seg: 3, phase: 45, color: C.brassDark });
      p.tube({ points: [[px, 1.60, sZ], [px + 0.075, 1.45, sZ + 0.03]], radii: 0.009, seg: 3, phase: 45, color: C.brassDark });
    }
    p.lathe({
      profile: [[0, 0], [0.075, 0.006], [0.105, 0.035], [0.115, 0.05], [0.10, 0.052], [0.07, 0.026], [0, 0.018]],
      seg: lod ? 6 : 8, phase: 0, at: [px, 1.45, sZ], color: C.brass,
    });
  }

  // Pictogram sign board over the counter (left): linen panel, brass corners, mug mark.
  const bX = -0.55;
  const bY = 1.77;
  const bZ = -0.62;
  p.tube({ points: [[bX - 0.19, 2.09, -0.60], [bX - 0.19, 1.98, bZ]], radii: 0.015, seg: 4, phase: 45, color: C.rope });
  p.tube({ points: [[bX + 0.19, 2.09, -0.60], [bX + 0.19, 1.98, bZ]], radii: 0.015, seg: 4, phase: 45, color: C.rope });
  addBox(p, [0.58, 0.40, 0.06], [bX, bY, bZ], lod ? 0 : 0.012, C.timberLight);
  addBox(p, [0.47, 0.29, 0.02], [bX, bY, bZ - 0.035], 0, C.linen);
  for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    addBox(p, [0.085, 0.085, 0.024], [bX + sx * 0.248, bY + sy * 0.158, bZ - 0.038], 0, C.brass);
    if (!lod) p.ico({ r: 0.017, detail: 0, at: [bX + sx * 0.248, bY + sy * 0.158, bZ - 0.052], scale: [1, 1, 0.4], color: C.ironMid });
  }
  // Mug pictogram (no letters): body, handle arc, three steam wisps.
  addBox(p, [0.115, 0.13, 0.018], [bX - 0.035, bY - 0.03, bZ - 0.058], 0, C.clay);
  p.ring({
    R: 0.052, seg: lod ? 4 : 6, a0: 0, a1: 180, rot: [90, 0, 0], at: [bX + 0.025, bY - 0.03, bZ - 0.058],
    section: [[-0.014, -0.009], [0.014, -0.009], [0.014, 0.009], [-0.014, 0.009]], color: C.clay,
  });
  addBox(p, [0.145, 0.03, 0.018], [bX - 0.035, bY + 0.045, bZ - 0.058], 0, C.clayDark);
  for (const dx of [-0.07, 0.0, 0.07]) {
    addBox(p, [0.026, 0.075, 0.016], [bX - 0.035 + dx, bY + 0.12, bZ - 0.056], 0, C.clayDark, [0, 0, dx * 140]);
  }

  // Two baskets with produce lumps on the counter.
  const basket = (bx, bz, yaw) => {
    const by = 0.968;
    p.lathe({
      profile: [[0, 0], [0.13, 0], [0.185, 0.145], [0.20, 0.185], [0.175, 0.185], [0.135, 0.055], [0, 0.055]],
      seg: lod ? 6 : 8, phase: 10, at: [bx, by, bz],
      color: ({ band }) => (band <= 1 ? C.linenDark : band === 2 || band === 4 ? C.woodEnd : C.rope),
    });
    if (!lod) {
      p.ring({
        R: 0.193, seg: 8, at: [bx, by + 0.155, bz],
        section: [[-0.018, -0.022], [0.018, -0.022], [0.018, 0.022], [-0.018, 0.022]], color: C.rope,
      });
    }
    const lumps = [[0.05, 0.13, 0.03, 0.068, C.clayLight], [-0.07, 0.12, 0.02, 0.062, C.clay],
      [0.0, 0.14, -0.08, 0.064, C.linen], [0.0, 0.12, 0.09, 0.056, C.clayLight]];
    for (const [dx, dy, dz, r, col] of lumps) {
      p.ico({ r, detail: 0, at: [bx + dx, by + dy, bz + dz], scale: [1, 0.9, 1], color: col });
    }
  };
  basket(-0.70, -0.20, 0);
  basket(0.10, -0.16, 35);

  // Moss on feet / back post.
  p.ico({ r: 0.07, detail: 0, at: [-1.02, 0.10, -0.46], scale: [1.2, 0.5, 1], color: C.moss });
  if (!lod) {
    p.ico({ r: 0.06, detail: 0, at: [0.90, 0.10, 0.52], scale: [1.3, 0.5, 1], color: C.mossDark });
    p.ico({ r: 0.055, detail: 0, at: [-1.06, 0.10, 0.34], scale: [1.2, 0.5, 1], color: C.moss });
  }
  // Small brass studs on beam ends.
  if (!lod) {
    for (const sx of [-1, 1]) {
      p.ico({ r: 0.028, detail: 0, at: [sx * 1.13, 2.13, -0.58], scale: [0.5, 1, 1], color: C.brassDark });
    }
  }

  finalize(p);
  return { part: p, solid: true };
}

// ---------------------------------------------------------------------------
// 2. break_stall_broken — 2.5 x 1.2 x 1.6
// ---------------------------------------------------------------------------
function brokenClothColor(xStripe) {
  return ({ c, n }) => {
    if (n[1] < -0.25) return C.linenDark;
    if (Math.abs(c[0] - xStripe) < 0.17) return C.clay;
    if (c[0] > 0.18 && c[0] < 0.62 && c[2] > 0.16 && c[2] < 0.46) return C.linenDark;
    if (c[0] < -0.62 && c[0] > -0.98 && c[2] > -0.20 && c[2] < 0.12) return C.clayLight;
    return C.linen;
  };
}

function stallJaggedPost(len, colTop, lod) {
  const sub = new Part('post');
  sub.box({
    size: [0.115, len, 0.115], at: [0, len / 2, 0], bevel: lod ? 0 : 0.012,
    color: ({ c }) => (c[1] > len - 0.09 ? C.fracture : colTop),
  });
  // Jagged fractured splinters on top.
  sub.extrude({
    poly: [[-0.055, 0], [0.055, 0], [0.045, 0.11], [0.01, 0.07], [-0.02, 0.15], [-0.05, 0.09]],
    depth: 0.06, color: C.fracture, at: [0, len - 0.02, -0.025],
  });
  sub.extrude({
    poly: [[-0.05, 0], [0.05, 0], [0.035, 0.085], [0.0, 0.13], [-0.04, 0.07]],
    depth: 0.055, color: C.woodEnd, at: [0, len - 0.02, 0.02], rot: [0, 0, 3],
  });
  return sub;
}

function basketLathe(p, x, y, z, yaw, lod) {
  p.lathe({
    profile: [[0, 0], [0.13, 0], [0.185, 0.145], [0.20, 0.185], [0.175, 0.185], [0.135, 0.055], [0, 0.055]],
    seg: lod ? 6 : 8, phase: 10, at: [x, y, z], rot: [0, yaw, 0],
    color: ({ band }) => (band <= 1 ? C.linenDark : band === 2 || band === 4 ? C.woodEnd : C.rope),
  });
}

function buildStallBroken(lod) {
  const p = new Part('break_stall_broken');
  const bv = (v) => (lod ? 0 : v);

  // Standing snapped post A (front-left) on its stone foot, leaning slightly.
  addBox(p, [0.26, 0.09, 0.26], [-0.98, 0.045, -0.58], bv(0.016), C.stone, [0, 4, 0]);
  const postA = stallJaggedPost(0.94, C.timber, lod);
  addBox(postA, [0.16, 0.075, 0.16], [0, 0.76, 0], 0, C.rope);
  addBox(postA, [0.15, 0.045, 0.15], [0, 0.69, 0], 0, C.rope, [0, 4, 2]);
  placeMerge(p, postA, [2, 0, -8], [-0.98, 0.08, -0.58]);

  // Standing snapped post B (back-right) on its stone foot, shorter, leaning back.
  addBox(p, [0.26, 0.09, 0.26], [0.98, 0.045, 0.44], bv(0.016), C.stone, [0, -3, 0]);
  const postB = stallJaggedPost(0.78, C.timberDark, lod);
  placeMerge(p, postB, [-9, 0, 5], [0.98, 0.08, 0.44]);

  // Fallen post lying across the footprint with raw ends.
  const postC = new Part('postC');
  addBox(postC, [1.32, 0.115, 0.115], [0, 0, 0], bv(0.014),
    ({ n }) => (Math.abs(n[0]) > 0.9 ? C.fracture : C.timberDark));
  placeMerge(p, postC, [0, 38, 4], [0.62, 0.14, 0.30]);
  if (!lod) addBox(p, [0.115, 0.085, 0.085], [-0.40, 0.10, -0.30], 0.01, C.timberLight, [0, -28, 74]);

  // Toppled stone foot pad (front-right) + cracked chunk.
  addBox(p, [0.26, 0.09, 0.26], [0.52, 0.10, -0.58], bv(0.016), C.stone, [12, 28, 18]);
  addBox(p, [0.15, 0.075, 0.20], [-0.42, 0.045, 0.52], bv(0.012), C.stoneDark, [0, -22, 0]);

  // Fallen awning in folds: big draped piece over the counter remains + folded flap.
  thickSheet(p, {
    cols: lod ? 3 : 6, rows: lod ? 3 : 5, x0: -1.12, x1: 0.42, z0: -0.28, z1: 0.74,
    thick: 0.065,
    fnY: (x, z) => 0.62 + 0.17 * Math.sin(x * 5.0 + 0.6) + 0.13 * Math.cos(z * 4.4 + x * 1.4)
      + 0.10 * Math.sin((x + z) * 3.0),
    color: brokenClothColor(-0.30),
  });
  thickSheet(p, {
    cols: lod ? 2 : 5, rows: lod ? 2 : 4, x0: 0.16, x1: 1.16, z0: -0.42, z1: 0.38,
    thick: 0.06,
    fnY: (x, z) => 0.40 + 0.12 * Math.sin(x * 6.2 + 1.2) + 0.09 * Math.cos(z * 5.0) + 0.05 * Math.sin(x * z * 4),
    color: brokenClothColor(0.58),
  });
  // Trailing rope ties from the cloth.
  p.tube({ points: [[-1.08, 0.42, -0.24], [-1.16, 0.08, -0.30], [-0.98, 0.03, -0.42]], radii: 0.022, seg: lod ? 3 : 4, phase: 45, color: C.rope });
  if (!lod) {
    p.tube({ points: [[1.10, 0.30, 0.30], [1.20, 0.07, 0.38], [1.06, 0.03, 0.48]], radii: 0.02, seg: 3, phase: 45, color: C.rope });
    p.ico({ r: 0.05, detail: 0, at: [0.32, 0.62, 0.42], scale: [1.2, 0.7, 1], color: C.rope });
  }

  // Counter split into 2 halves leaning, raw split edges exposed.
  const half = (w, splitSign, apronSign) => {
    const sub = new Part('half');
    const plankCol = ({ n, c }) => {
      if (Math.abs(n[0]) > 0.9 && Math.sign(c[0] || 1) === splitSign) return C.fracture;
      if (Math.abs(n[0]) > 0.9) return C.woodEnd;
      return C.timber;
    };
    addBox(sub, [w, 0.075, 0.238], [0, 0, -0.24], bv(0.012), C.timber);
    addBox(sub, [w, 0.075, 0.238], [0, 0, 0], bv(0.012), plankCol);
    addBox(sub, [w, 0.075, 0.238], [0, 0, 0.24], bv(0.012), C.plank);
    addBox(sub, [0.03, 0.078, 0.70], [splitSign * (w / 2 - 0.012), 0, 0], 0, C.fracture);
    addBox(sub, [w * 0.92, 0.26, 0.055], [apronSign * 0.02, -0.21, -0.22], bv(0.01), C.plank);
    addBox(sub, [0.06, 0.22, 0.60], [-splitSign * 0.42, -0.21, 0.0], 0, C.timberDark);
    return sub;
  };
  const halfL = half(1.02, 1, -1);
  mergeOnGround(p, halfL, [6, 16, 44], -0.36, -0.04, 0.01);
  const halfR = half(1.02, -1, 1);
  mergeOnGround(p, halfR, [-16, -22, -32], 0.46, 0.02, 0.01);

  // Baskets tipped with produce lumps rolled nearby.
  const b1 = new Part('basket1');
  basketLathe(b1, 0, 0, 0, 0, lod);
  mergeOnGround(p, b1, [-88, 26, 0], -0.58, -0.52, 0.01);
  const b2 = new Part('basket2');
  basketLathe(b2, 0, 0, 0, 0, lod);
  mergeOnGround(p, b2, [84, 34, 0], 0.68, 0.46, 0.01);
  const lumps = lod
    ? [[-0.24, 0.058, -0.56, C.clayLight], [-0.10, 0.055, -0.44, C.clay],
      [0.42, 0.058, 0.64, C.clayLight], [0.56, 0.055, 0.56, C.linen]]
    : [[-0.24, 0.058, -0.56, C.clayLight], [-0.10, 0.055, -0.44, C.clay], [-0.38, 0.052, -0.44, C.linen],
      [0.42, 0.058, 0.64, C.clayLight], [0.56, 0.055, 0.56, C.linen], [0.30, 0.052, 0.68, C.clay]];
  for (const [x, y, z, col] of lumps) {
    p.ico({ r: 0.065, detail: 0, at: [x, y, z], scale: [1, 0.9, 1], floor: -y, color: col });
  }
  if (!lod) {
    p.ico({ r: 0.05, detail: 0, at: [-0.17, 0.05, -0.62], scale: [1, 0.9, 1], color: C.moss });
    p.tube({ points: [[-0.48, 0.03, -0.38], [-0.34, 0.04, -0.44], [-0.26, 0.03, -0.56]], radii: 0.018, seg: 3, phase: 45, color: C.rope });
  }

  // Sign board broken in half (mug pictogram split across both pieces).
  const signHalf = (sign) => {
    const sub = new Part('sign');
    const w = sign < 0 ? 0.28 : 0.30;
    const cx = sign < 0 ? -0.145 : 0.155;
    addBox(sub, [w, 0.40, 0.06], [cx, 0, 0], bv(0.01), C.timberLight);
    addBox(sub, [0.028, 0.402, 0.062], [sign < 0 ? 0.012 : -0.012, 0, 0], 0, C.fracture);
    addBox(sub, [0.23, 0.29, 0.02], [cx - sign * 0.01, 0, -0.035], 0, C.linen);
    addBox(sub, [0.085, 0.085, 0.024], [sign * 0.25, 0.158, -0.038], 0, C.brass);
    addBox(sub, [0.085, 0.085, 0.024], [sign * 0.25, -0.158, -0.038], 0, C.brass);
    addBox(sub, [0.068, 0.13, 0.018], [sign * 0.032, -0.03, -0.05], 0, C.clay);
    addBox(sub, [0.028, 0.075, 0.016], [sign * 0.02, 0.12, -0.048], 0, C.clayDark, [0, 0, sign * 8]);
    if (sign > 0) {
      sub.ring({
        R: 0.052, seg: lod ? 4 : 6, a0: 0, a1: 180, rot: [90, 0, 0], at: [0.085, -0.03, -0.05],
        section: [[-0.014, -0.009], [0.014, -0.009], [0.014, 0.009], [-0.014, 0.009]], color: C.clay,
      });
    } else if (!lod) {
      addBox(sub, [0.03, 0.06, 0.016], [-0.06, 0.12, -0.048], 0, C.clayDark, [0, 0, -12]);
    }
    return sub;
  };
  mergeOnGround(p, signHalf(-1), [18, -14, 8], -0.44, -0.42, 0.01);
  mergeOnGround(p, signHalf(1), [80, 22, 0], 0.44, -0.38, 0.01);

  // Splinters, rope bits, loose bolts, moss, stone chips.
  const splinters = lod
    ? [[-0.86, 0.08, -0.48, -0.98, 0.28, -0.56], [0.28, 0.08, 0.46, 0.42, 0.26, 0.52],
      [0.10, 0.06, -0.62, 0.24, 0.20, -0.68], [-0.28, 0.06, -0.50, -0.18, 0.24, -0.58]]
    : [[-0.86, 0.08, -0.48, -0.98, 0.28, -0.56], [0.28, 0.08, 0.46, 0.42, 0.26, 0.52],
      [0.10, 0.06, -0.62, 0.24, 0.20, -0.68], [-0.28, 0.06, -0.50, -0.18, 0.24, -0.58],
      [0.86, 0.06, -0.44, 1.04, 0.22, -0.50], [-1.02, 0.05, 0.26, -1.16, 0.18, 0.36],
      [0.58, 0.05, -0.38, 0.72, 0.18, -0.44], [-0.06, 0.05, 0.70, 0.10, 0.20, 0.74]];
  splinters.forEach((s, i) => {
    cone(p, [s[0], s[1], s[2]], [s[3], s[4], s[5]], 0.036, 0.008,
      i % 3 === 0 ? C.timberLight : i % 3 === 1 ? C.fracture : C.woodEnd, 4);
  });
  p.ico({ r: 0.024, detail: 0, at: [0.16, 0.03, -0.36], scale: [1, 0.5, 1], color: C.brassDark });
  if (!lod) {
    p.ico({ r: 0.022, detail: 0, at: [-0.72, 0.03, 0.16], scale: [1, 0.5, 1], color: C.ironMid });
    addBox(p, [0.30, 0.06, 0.18], [0.24, 0.035, -0.56], 0, C.plank, [0, -28, 0]);
  }
  p.ico({ r: 0.07, detail: 0, at: [-1.02, 0.11, -0.46], scale: [1.2, 0.5, 1], color: C.moss });
  if (!lod) {
    p.ico({ r: 0.06, detail: 0, at: [0.98, 0.11, 0.34], scale: [1.3, 0.5, 1], color: C.mossDark });
    p.ico({ r: 0.05, detail: 0, at: [0.62, 0.045, -0.68], scale: [1.3, 0.55, 1], floor: 0, color: C.stoneLight });
  }

  finalize(p);
  return { part: p, solid: false };
}

// ---------------------------------------------------------------------------
// 3. break_lantern_intact — 0.85 x 2.8 x 0.85, emissive_slot
// ---------------------------------------------------------------------------
function buildLanternIntact(lod) {
  const p = new Part('break_lantern_intact');

  // Stepped stone wedge base (wide slab, second slab, tapered wedge block).
  addBox(p, [0.80, 0.10, 0.64], [0, 0.05, 0.10], lod ? 0 : 0.02, C.stone);
  addBox(p, [0.60, 0.09, 0.50], [0, 0.145, 0.08], lod ? 0 : 0.016, C.stoneDark, [0, 2, 0]);
  p.extrude({
    poly: [[-0.26, 0.18], [0.26, 0.18], [0.17, 0.50], [-0.17, 0.50]],
    depth: 0.44, bevel: lod ? 0 : 0.018, at: [0, 0, 0.06],
    color: ({ n }) => (Math.abs(n[2]) > 0.9 ? C.stoneLight : n[0] > 0.4 ? C.stone : C.stoneDark),
  });
  // Stone chips / moss at the base.
  p.ico({ r: 0.075, detail: 0, at: [-0.32, 0.06, -0.06], scale: [1.3, 0.5, 1], color: C.moss });
  p.ico({ r: 0.06, detail: 0, at: [0.34, 0.11, 0.36], scale: [1.2, 0.5, 1], color: C.mossDark });
  if (!lod) {
    addBox(p, [0.14, 0.07, 0.12], [0.30, 0.035, -0.11], 0.01, C.stoneLight, [0, 22, 0]);
    addBox(p, [0.11, 0.06, 0.11], [-0.24, 0.03, -0.18], 0.01, C.stone, [0, -14, 0]);
  }

  // Timber post on the wedge base, slightly leaning.
  addBox(p, [0.155, 2.10, 0.155], [0, 1.55, 0.03], lod ? 0 : 0.018, C.timber, [0, 0, 1.2]);
  // Rope wrap at the post base + knot + hanging tail.
  const wrapY = lod ? [0.60, 0.70] : [0.58, 0.64, 0.70, 0.76];
  wrapY.forEach((y, i) => {
    addBox(p, [0.185, 0.055, 0.185], [0, y, 0.03], 0, i % 2 ? C.rope : shade(C.rope, -0.08), [0, [4, -3, 5, -2][i % 4], 2]);
  });
  p.ico({ r: 0.055, detail: 0, at: [0.105, 0.67, -0.06], scale: [1, 1.1, 0.8], color: C.rope });
  if (!lod) {
    p.tube({ points: [[0.11, 0.64, -0.06], [0.15, 0.52, -0.08], [0.13, 0.42, -0.06]], radii: [0.022, 0.019, 0.012], seg: 4, phase: 45, color: C.rope });
    // iron bands on the post
    addBox(p, [0.175, 0.05, 0.175], [0, 1.30, 0.03], 0, C.iron, [0, 0, 1.2]);
    addBox(p, [0.175, 0.05, 0.175], [0, 2.18, 0.03], 0, C.teal, [0, 0, 1.2]);
    // carved notch marks
    addBox(p, [0.04, 0.09, 0.03], [-0.02, 1.72, -0.052], 0, C.timberDark);
    addBox(p, [0.04, 0.07, 0.03], [0.03, 1.55, -0.052], 0, C.timberDark);
  }

  // Finial at post top: collar, ring, orb.
  p.lathe({
    profile: [[0, 2.58], [0.095, 2.58], [0.075, 2.64], [0.05, 2.66], [0, 2.66]],
    seg: lod ? 6 : 8, at: [0, 0, 0.03], color: C.brass,
  });
  p.ring({
    R: 0.06, seg: lod ? 6 : 8, at: [0, 2.71, 0.03],
    section: [[-0.018, -0.016], [0.018, -0.016], [0.018, 0.016], [-0.018, 0.016]], color: C.brass,
  });
  p.ico({ r: 0.045, detail: 0, at: [0, 2.775, 0.03], scale: [1, 1.1, 1], color: C.brass });

  // Curved brass bracket arm sweeping forward (-Z) to hang the lantern.
  p.tube({
    points: [[0, 2.38, -0.03], [0, 2.52, -0.08], [0, 2.54, -0.18], [0, 2.47, -0.26], [0, 2.39, -0.27]],
    radii: [0.046, 0.042, 0.04, 0.036, 0.03], seg: lod ? 4 : 6, phase: 45, color: C.brass,
  });
  // Small brass collar where the arm leaves the post + diagonal strut.
  addBox(p, [0.10, 0.09, 0.10], [0, 2.40, -0.02], 0, C.brassDark);
  p.tube({ points: [[0, 2.18, -0.03], [0, 2.38, -0.17]], radii: 0.022, seg: 4, phase: 45, color: C.brass });
  // Decorative scroll under the arm.
  p.ring({
    R: 0.075, seg: lod ? 4 : 6, a0: 20, a1: 230, rot: [90, 0, 0], at: [0, 2.37, -0.16],
    section: [[-0.014, -0.011], [0.014, -0.011], [0.014, 0.011], [-0.014, 0.011]], color: C.brassDark,
  });

  // Lantern cage hanging at (0, 2.04, -0.26).
  const lx = 0;
  const lz = -0.26;
  // Hanging hook ring + top link.
  p.ring({
    R: 0.045, seg: lod ? 6 : 8, rot: [90, 0, 0], at: [lx, 2.34, lz],
    section: [[-0.014, -0.010], [0.014, -0.010], [0.014, 0.010], [-0.014, 0.010]], color: C.brass,
  });
  // Roof cap (pagoda-ish lathe).
  p.lathe({
    profile: [[0, 2.20], [0.145, 2.20], [0.19, 2.225], [0.15, 2.25], [0.085, 2.27], [0.06, 2.30], [0, 2.315]],
    seg: lod ? 6 : 8, at: [lx, 0, lz],
    color: ({ band }) => (band <= 1 ? C.brassDark : C.brass),
  });
  // Bottom plate + drop finial.
  p.lathe({
    profile: [[0, 1.80], [0.035, 1.81], [0.07, 1.835], [0.14, 1.87], [0.155, 1.90], [0, 1.90]],
    seg: lod ? 6 : 8, at: [lx, 0, lz], color: C.brassDark,
  });
  // Cage frame: 4 corner posts + top/bottom rails (teal-gray + brass).
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    addBox(p, [0.034, 0.34, 0.034], [lx + sx * 0.13, 2.05, lz + sz * 0.13], lod ? 0 : 0.006, C.teal);
    p.ico({ r: 0.032, detail: 0, at: [lx + sx * 0.13, 2.22, lz + sz * 0.13], scale: [1, 0.7, 1], color: C.brass });
    p.ico({ r: 0.032, detail: 0, at: [lx + sx * 0.13, 1.88, lz + sz * 0.13], scale: [1, 0.7, 1], color: C.brass });
  }
  for (const y of [2.21, 1.89]) {
    addBox(p, [0.294, 0.034, 0.034], [lx, y, lz - 0.13], 0, C.tealDark);
    addBox(p, [0.294, 0.034, 0.034], [lx, y, lz + 0.13], 0, C.tealDark);
    addBox(p, [0.034, 0.034, 0.294], [lx - 0.13, y, lz], 0, C.tealDark);
    addBox(p, [0.034, 0.034, 0.294], [lx + 0.13, y, lz], 0, C.tealDark);
  }
  // Closed chambered panes (warm amber glass tone) + mullions.
  for (const s of [-1, 1]) {
    addBox(p, [0.225, 0.29, 0.022], [lx, 2.05, lz + s * 0.128], 0, C.amberPale);
    addBox(p, [0.022, 0.29, 0.225], [lx + s * 0.128, 2.05, lz], 0, C.amberPale);
  }
  if (!lod) {
    for (const s of [-1, 1]) {
      addBox(p, [0.028, 0.30, 0.03], [lx, 2.05, lz + s * 0.141], 0, C.teal);
      addBox(p, [0.03, 0.30, 0.028], [lx + s * 0.141, 2.05, lz], 0, C.teal);
    }
    // Latch on the front pane + small handle.
    addBox(p, [0.04, 0.075, 0.025], [lx + 0.07, 2.05, lz - 0.148], 0, C.brass);
    p.ico({ r: 0.022, detail: 0, at: [lx + 0.07, 2.05, lz - 0.164], scale: [1, 1, 0.5], color: C.brassDark });
  }

  // Finalize root, then place the emissive_slot child at the lantern core.
  const shift = finalize(p);
  const glow = new Part('emissive_slot', [lx + shift[0], 2.05 + shift[1], lz + shift[2]]);
  glow.ico({
    r: 0.062, detail: lod ? 0 : 1, at: [lx + shift[0], 2.05 + shift[1], lz + shift[2]],
    scale: [1, 1.35, 1], color: C.amber,
  });
  return { parts: [p, glow], solid: true };
}

// ---------------------------------------------------------------------------
// 4. break_lantern_broken — 1.2 x 0.75 x 1.1 (no emissive_slot)
// ---------------------------------------------------------------------------
function buildLanternBroken(lod) {
  const p = new Part('break_lantern_broken');
  const bv = (v) => (lod ? 0 : v);

  // Toppled / cracked stone base (back-left).
  addBox(p, [0.64, 0.10, 0.58], [-0.26, 0.05, 0.26], bv(0.02), C.stone, [0, 8, 0]);
  addBox(p, [0.28, 0.10, 0.42], [0.02, 0.12, 0.34], bv(0.014), C.stoneDark, [16, 16, 22]);
  p.extrude({
    poly: [[-0.22, 0.09], [0.22, 0.09], [0.19, 0.24], [0.08, 0.30], [-0.02, 0.24], [-0.10, 0.34], [-0.22, 0.22]],
    depth: 0.40, bevel: bv(0.016), at: [-0.27, 0, 0.26], rot: [0, 12, 0],
    color: ({ c, n }) => (c[1] > 0.29 ? C.stoneFracture : Math.abs(n[2]) > 0.9 ? C.stoneLight : C.stoneDark),
  });
  // Stone chips.
  p.ico({ r: 0.075, detail: 0, at: [0.20, 0.05, 0.48], scale: [1.2, 0.65, 1], floor: 0, color: C.stoneLight });
  if (!lod) p.ico({ r: 0.055, detail: 0, at: [-0.52, 0.04, 0.04], scale: [1.2, 0.6, 1], floor: 0, color: C.stoneDark });

  // Snapped timber post stub leaning off the base, jagged raw top + rope wrap.
  const stub = new Part('stub');
  stub.box({
    size: [0.155, 0.56, 0.155], at: [0, 0.28, 0], bevel: bv(0.016),
    color: ({ c }) => (c[1] > 0.46 ? C.fracture : C.timber),
  });
  stub.extrude({
    poly: [[-0.075, 0], [0.075, 0], [0.06, 0.10], [0.02, 0.07], [-0.02, 0.13], [-0.06, 0.08]],
    depth: 0.07, color: C.fracture, at: [0, 0.54, -0.03],
  });
  stub.extrude({
    poly: [[-0.06, 0], [0.06, 0], [0.04, 0.08], [0.0, 0.11], [-0.05, 0.06]],
    depth: 0.06, color: C.woodEnd, at: [0, 0.54, 0.03], rot: [0, 0, -3],
  });
  addBox(stub, [0.185, 0.055, 0.185], [0, 0.10, 0], 0, C.rope);
  if (!lod) addBox(stub, [0.185, 0.055, 0.185], [0, 0.17, 0], 0, C.rope, [0, 4, 2]);
  placeMerge(p, stub, [0, 14, -46], [-0.22, 0.27, 0.24]);
  // Popped rope coil near the base.
  p.ico({ r: 0.05, detail: 0, at: [-0.46, 0.05, 0.46], scale: [1.1, 0.8, 1], color: C.rope });
  p.tube({ points: [[-0.48, 0.03, 0.42], [-0.56, 0.03, 0.32], [-0.54, 0.03, 0.20]], radii: 0.02, seg: 4, phase: 45, color: C.rope });

  // Fallen lantern cage on its side (bent frame, dark empty core, no glow).
  const cage = new Part('cage');
  cage.lathe({
    profile: [[0, 0.00], [0.035, 0.01], [0.07, 0.035], [0.14, 0.07], [0.155, 0.10], [0, 0.10]],
    seg: lod ? 6 : 8, color: C.brassDark,
  });
  cage.lathe({
    profile: [[0, 0.40], [0.145, 0.40], [0.19, 0.425], [0.15, 0.45], [0.085, 0.47], [0.06, 0.50], [0, 0.515]],
    seg: lod ? 6 : 8, color: ({ band }) => (band <= 1 ? C.brassDark : C.brass),
  });
  // frame posts: 3 straight, 1 bent outward (tube)
  for (const [sx, sz] of [[-1, -1], [1, 1], [-1, 1]]) {
    addBox(cage, [0.034, 0.34, 0.034], [sx * 0.13, 0.25, sz * 0.13], bv(0.006), C.teal);
  }
  cage.tube({ points: [[0.13, 0.08, -0.13], [0.17, 0.18, -0.16], [0.175, 0.28, -0.14], [0.15, 0.40, -0.13]], radii: 0.017, seg: 4, phase: 45, color: C.teal });
  // rails (top + bottom)
  for (const y of [0.41, 0.09]) {
    addBox(cage, [0.294, 0.034, 0.034], [0, y, -0.13], 0, C.tealDark);
    addBox(cage, [0.294, 0.034, 0.034], [0, y, 0.13], 0, C.tealDark);
    addBox(cage, [0.034, 0.034, 0.294], [-0.13, y, 0], 0, C.tealDark);
    if (y < 0.2) addBox(cage, [0.034, 0.034, 0.294], [0.13, y, 0], 0, C.tealDark);
  }
  // 2 panes still in the frame + 1 cracked half pane + bent latch
  addBox(cage, [0.225, 0.29, 0.022], [0, 0.25, -0.128], 0, C.amberPale);
  addBox(cage, [0.022, 0.29, 0.225], [-0.128, 0.25, 0], 0, C.amberPale);
  addBox(cage, [0.10, 0.29, 0.022], [-0.06, 0.25, 0.128], 0, C.amberPale, [0, 0, 32]);
  if (!lod) {
    addBox(cage, [0.028, 0.30, 0.03], [0, 0.25, -0.14], 0, C.teal);
    addBox(cage, [0.03, 0.30, 0.028], [-0.14, 0.25, 0], 0, C.teal);
  }
  addBox(cage, [0.04, 0.075, 0.025], [0.07, 0.25, -0.146], 0, C.brass, [18, 0, 8]);
  // Dark empty core (closed box, no glow).
  addBox(cage, [0.13, 0.20, 0.13], [0.01, 0.24, 0.02], 0, C.charcoal, [0, 12, 6]);
  // lay the whole cage onto its side (long axis along +Z), then place front-right.
  placeMerge(p, cage, [86, 26, 0], [0.06, 0.20, -0.20]);

  // Popped brass bracket: curved arm lying flat on the ground with detached scroll.
  const arm = new Part('arm');
  arm.tube({
    points: [[0, 0, 0], [0.10, 0.0, -0.05], [0.22, 0.01, -0.06], [0.30, 0.0, 0.02], [0.33, 0.0, 0.12]],
    radii: [0.042, 0.04, 0.036, 0.032, 0.026], seg: lod ? 4 : 6, phase: 45, color: C.brass,
  });
  arm.box({ size: [0.10, 0.09, 0.10], at: [-0.02, 0.02, 0.02], bevel: 0, color: C.brassDark });
  placeMerge(p, arm, [0, -28, 0], [0.24, 0.055, 0.32]);
  p.ring({
    R: 0.075, seg: lod ? 4 : 6, a0: 20, a1: 230, rot: [0, 24, 0], at: [-0.08, 0.035, 0.44],
    section: [[-0.014, -0.011], [0.014, -0.011], [0.014, 0.011], [-0.014, 0.011]], color: C.brassDark,
  });
  p.ico({ r: 0.03, detail: 0, at: [0.44, 0.03, -0.44], scale: [1, 0.5, 1], color: C.brassDark });
  if (!lod) p.ico({ r: 0.026, detail: 0, at: [-0.06, 0.03, -0.34], scale: [1, 0.5, 1], color: C.brassDark });

  // Pane shards as closed thick chunks (no thin sheets), near the lantern.
  const shardCols = [C.amberPale, C.pane, C.amberPale];
  const shards = lod
    ? [[0.42, 0.045, -0.44, 12, 30, 10, 0], [-0.32, 0.045, -0.14, -18, 15, -12, 1],
      [0.04, 0.045, -0.48, 8, -22, 14, 2]]
    : [[0.42, 0.045, -0.44, 12, 30, 10, 0], [-0.32, 0.045, -0.14, -18, 15, -12, 1],
      [0.04, 0.045, -0.48, 8, -22, 14, 2], [0.48, 0.043, 0.06, -14, 42, -8, 0],
      [-0.44, 0.045, -0.40, 16, -26, 12, 2]];
  shards.forEach(([x, y, z, rx, ry, rz, ci], i) => {
    const sh = new Part('shard');
    sh.extrude({
      poly: i % 2
        ? [[-0.07, -0.055], [0.08, -0.035], [0.03, 0.075], [-0.055, 0.045]]
        : [[-0.08, -0.04], [0.075, -0.06], [0.05, 0.065], [-0.03, 0.08]],
      depth: 0.05, bevel: bv(0.008), color: shardCols[ci],
    });
    mergeOnGround(p, sh, [rx, ry, rz], x, z, y - 0.01);
  });

  // Splinters and moss/stone bits.
  const splinters = lod
    ? [[-0.06, 0.16, 0.02, 0.14, 0.24, -0.10], [0.12, 0.05, 0.34, 0.30, 0.20, 0.42],
      [0.58, 0.05, -0.16, 0.60, 0.22, -0.28], [-0.46, 0.05, -0.32, -0.34, 0.18, -0.40]]
    : [[-0.06, 0.16, 0.02, 0.14, 0.24, -0.10], [0.12, 0.05, 0.34, 0.30, 0.20, 0.42],
      [0.58, 0.05, -0.16, 0.60, 0.22, -0.28], [-0.46, 0.05, -0.32, -0.34, 0.18, -0.40],
      [0.30, 0.05, -0.52, 0.44, 0.17, -0.52], [-0.20, 0.05, -0.44, -0.32, 0.16, -0.50],
      [0.04, 0.05, 0.50, -0.12, 0.17, 0.46], [0.44, 0.05, 0.38, 0.56, 0.16, 0.44]];
  splinters.forEach((s, i) => {
    cone(p, [s[0], s[1], s[2]], [s[3], s[4], s[5]], 0.032, 0.007,
      i % 3 === 0 ? C.timberLight : i % 3 === 1 ? C.fracture : C.woodEnd, 4);
  });
  p.ico({ r: 0.065, detail: 0, at: [-0.44, 0.06, 0.02], scale: [1.3, 0.5, 1], color: C.moss });
  if (!lod) {
    p.ico({ r: 0.05, detail: 0, at: [0.24, 0.045, 0.46], scale: [1.2, 0.55, 1], floor: 0, color: C.mossDark });
    addBox(p, [0.16, 0.05, 0.12], [0.46, 0.045, 0.44], 0, C.tealDark, [0, 24, 0]);
  }

  finalize(p);
  return { part: p, solid: false };
}

// ---------------------------------------------------------------------------
// Shared build / pack / sidecar
// ---------------------------------------------------------------------------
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
  const parts0 = def.parts(0);
  const parts1 = def.parts(1);
  writeProp(raw0, def.name, Array.isArray(parts0) ? parts0 : [parts0]);
  writeProp(raw1, def.name, Array.isArray(parts1) ? parts1 : [parts1]);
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
    place: def.place,
    solid: def.solid,
    tris_lod0: s0.tris,
    tris_lod1: s1.tris,
    ...def.meta,
  };
  fs.writeFileSync(path.join(outDir, `${def.name}.json`), JSON.stringify(sidecar, null, 2) + '\n');
  console.log(`${def.name}: lod0=${s0.tris} lod1=${s1.tris} (${(s1.tris / s0.tris * 100).toFixed(1)}%) size=${s0.size.map((v) => v.toFixed(2)).join('x')} min_y=${s0.min[1].toFixed(3)}`);
}

const BASE = { place: 'floor', wave: 3, lane: 'W3-B', theme: 'village' };

const DEFS = [
  {
    name: 'break_stall_intact',
    solid: true,
    parts: (lod) => buildStallIntact(lod).part,
    meta: {
      ...BASE,
      aether_use: 'Intact village market stall with four timber posts, sloped patched linen awning, plank counter, brass hanging scale, pictogram sign and two baskets of produce.',
      tags: ['breakable', 'break_pair', 'stall'],
      break_pair: 'break_stall_broken',
    },
  },
  {
    name: 'break_stall_broken',
    solid: false,
    parts: (lod) => buildStallBroken(lod).part,
    meta: {
      ...BASE,
      aether_use: 'Collapsed village market stall remains: snapped posts, fallen folded awning, split counter halves, tipped baskets, broken sign board and scattered splinters.',
      tags: ['breakable', 'break_pair', 'stall'],
      break_pair: 'break_stall_intact',
    },
  },
  {
    name: 'break_lantern_intact',
    solid: true,
    parts: (lod) => buildLanternIntact(lod).parts,
    meta: {
      ...BASE,
      aether_use: 'Intact village lamp post: timber post on a stone wedge base, rope wrap, curved brass bracket and hanging cage lantern with a glowing core.',
      tags: ['breakable', 'break_pair', 'lantern'],
      break_pair: 'break_lantern_broken',
      emissive_slot: true,
    },
  },
  {
    name: 'break_lantern_broken',
    solid: false,
    parts: (lod) => buildLanternBroken(lod).part,
    meta: {
      ...BASE,
      aether_use: 'Fallen village lamp post remains: snapped post stub on a cracked stone base, lantern cage on its side with dark empty core, bent brass bracket, splinters and shards.',
      tags: ['breakable', 'break_pair', 'lantern'],
      break_pair: 'break_lantern_intact',
    },
  },
];

for (const def of DEFS) buildAsset(def);
