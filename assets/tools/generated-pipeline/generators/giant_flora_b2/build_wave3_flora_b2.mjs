// build_wave3_flora_b2.mjs — Wave 3 · Lane W3-H — giant_flora_b2 (oversized super-nature).
// Deterministic generator: authored LOD0 + authored LOD1 per asset, packed through lod.mjs.
// Usage (from repo root): node assets/tools/generated-pipeline/generators/giant_flora_b2/build_wave3_flora_b2.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds, rng, DEG, shade } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');
const REPO = path.resolve(PIPE, '../../..');
const FOLDER = 'giant_flora_b2';
const RAW = path.join(REPO, '_work/generated_assets', FOLDER, 'raw');
const OUT = path.join(REPO, 'aether/assets/models/generated', FOLDER);

// ---------------------------------------------------------------------------
// Family palette (saturation <= 0.62, darks >= #222630, max channel <= 0xF2)
// ---------------------------------------------------------------------------
const C = {
  moss: '#5D744A',
  mossDark: '#4A5C3A',
  mossLight: '#748C5C',
  rootGreen: '#6FA347',
  rootGreenDark: '#537A36',
  rootGreenLight: '#86B45C',
  timber: '#6B4A32',
  timberDark: '#54392A',
  timberLight: '#856249',
  linen: '#D9C9A8',
  linenDark: '#BFAF8C',
  linenLight: '#E3D8BE',
  brass: '#B68B46',
  brassDark: '#94703C',
  stone: '#8A8172',
  stoneDark: '#6F685C',
  stoneLight: '#A39A8B',
  teal: '#395463',
  tealDark: '#2E4451',
  tealLight: '#4D6C7E',
  // ring teal (desaturated to sat 0.56) + storm cyan (sat 0.565) + pale tints — only inside emissive_slot
  ringTeal: '#56C2B1',
  ringTealPale: '#7DD6C8',
  cyan: '#6FD3FF',
  cyanPale: '#9EE0FF',
};

const TAU = Math.PI * 2;
const addBox = (p, size, at, bevel, color, rot = [0, 0, 0], scale = [1, 1, 1]) =>
  p.box({ size, at, bevel, color, rot, scale });
const ringRect = (dr, dy) => [[-dr, -dy], [dr, -dy], [dr, dy], [-dr, dy]];

function shiftAll(parts, dx, dy, dz) {
  parts.forEach((part, idx) => {
    if (idx > 0) part.pivot = [part.pivot[0] + dx, part.pivot[1] + dy, part.pivot[2] + dz];
    for (const t of part.tris) t.v = t.v.map((v) => [v[0] + dx, v[1] + dy, v[2] + dz]);
  });
}
function groundCenter(parts, { cx = true, cz = true } = {}) {
  const b = bounds(parts);
  const dx = cx ? -(b.min[0] + b.max[0]) / 2 : 0;
  const dz = cz ? -(b.min[2] + b.max[2]) / 2 : 0;
  const dy = -b.min[1];
  shiftAll(parts, dx, dy, dz);
}

function patch(rawFile, outDir, idOut, ratio = 1.0) {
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
    for (let k = i; k >= 0; k = parent[k]) { const v = nodes[k].translation ?? [0, 0, 0]; t[0] += v[0]; t[1] += v[1]; t[2] += v[2]; }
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
      for (let c = 0; c < 3; c += 1) { min[c] = Math.min(min[c], acc.min[c] + o[c]); max[c] = Math.max(max[c], acc.max[c] + o[c]); }
    }
  });
  return { tris, min, max, size: [0, 1, 2].map((c) => max[c] - min[c]) };
}

/** Chunky half-moon bracket shelf: domed top, flat-ish underside, concentric banded rings. */
function bracketShelf(root, { R, at, yaw, tilt = 12, depth = 0.26, off = 0.26, lod }) {
  const nt = lod ? 5 : 8;
  const rf = lod ? [0, 0.24, 0.48, 0.7, 0.88, 1.0] : [0, 0.2, 0.4, 0.55, 0.7, 0.86, 1.0];
  const K = rf.length - 1;
  const h = depth / 2;
  const topBands = lod
    ? [C.teal, C.linen, C.brass, C.tealLight, C.linenLight]
    : [C.teal, C.tealLight, C.linen, C.brass, C.tealLight, C.linenLight];
  const botBands = lod
    ? [C.tealDark, C.linenDark, C.brassDark, C.teal, C.linen]
    : [C.tealDark, C.teal, C.linenDark, C.brassDark, C.teal, C.linen];
  const zAt = (k, sign) => sign * h * (1 - 0.64 * Math.pow(rf[k], 1.5));
  const tris = [];
  const cols = [];
  const push = (a, b, c, col) => { tris.push([a, b, c]); cols.push(col); };
  const P = (k, j, sign) => {
    const r = rf[k] * R;
    const th = (j / nt) * Math.PI;
    return [Math.cos(th) * r * 0.9, Math.sin(th) * r, zAt(k, sign)];
  };
  // top (+1) and bottom (-1) surfaces
  for (let side = 0; side < 2; side += 1) {
    const sign = side === 0 ? 1 : -1;
    const bands = side === 0 ? topBands : botBands;
    const O = [0, 0, zAt(0, sign)];
    for (let j = 0; j < nt; j += 1) {
      const A = P(1, j, sign), B = P(1, j + 1, sign);
      if (side === 0) push(O, A, B, bands[0]); else push(O, B, A, bands[0]);
    }
    for (let k = 1; k < K; k += 1) {
      for (let j = 0; j < nt; j += 1) {
        const A = P(k, j, sign), B = P(k + 1, j, sign), Cc = P(k + 1, j + 1, sign), D = P(k, j + 1, sign);
        const col = bands[Math.min(bands.length - 1, k)];
        if (side === 0) { push(A, B, Cc, col); push(A, Cc, D, col); }
        else { push(A, Cc, B, col); push(A, D, Cc, col); }
      }
    }
  }
  // rim wall: outer arc (pale lip) + both chord rays (ringed bands)
  for (let j = 0; j < nt; j += 1) {
    const At = P(K, j, 1), Bt = P(K, j + 1, 1), Ab = P(K, j, -1), Bb = P(K, j + 1, -1);
    push(At, Ab, Bb, C.linenLight);
    push(At, Bb, Bt, C.linenLight);
  }
  for (let k = K - 1; k >= 0; k -= 1) {
    const At = P(k + 1, nt, 1), Bt = P(k, nt, 1), Ab = P(k + 1, nt, -1), Bb = P(k, nt, -1);
    const col = topBands[Math.min(topBands.length - 1, k)];
    push(At, Ab, Bb, col); push(At, Bb, Bt, col);
  }
  for (let k = 0; k < K; k += 1) {
    const At = P(k, 0, 1), Bt = P(k + 1, 0, 1), Ab = P(k, 0, -1), Bb = P(k + 1, 0, -1);
    const col = topBands[Math.min(topBands.length - 1, k)];
    push(At, Ab, Bb, col); push(At, Bb, Bt, col);
  }
  const pd = tilt * DEG, yd = yaw * DEG;
  const prot = [-Math.sin(yd) * Math.cos(pd), Math.sin(pd), -Math.cos(yd) * Math.cos(pd)];
  const pos = [at[0] + prot[0] * off, at[1] + prot[1] * off, at[2] + prot[2] * off];
  root.solid(tris, ({ i }) => cols[i], { at: pos, rot: [-(90 - tilt), yaw, 0] }, 'bracket');
}

// ===========================================================================
// 1. giant_bracket_fungus — [2.2, 3.0, 1.8] — bracket cluster on a dead stump
// ===========================================================================
function buildBracketFungus(lod) {
  const root = new Part('giant_bracket_fungus');
  const r = rng(401);

  // --- dead stump trunk (slightly crooked, banded bark) ---
  root.tube({
    points: [[0.03, 0.02, 0.02], [-0.05, 0.85, 0.03], [0.05, 1.7, -0.02], [-0.02, 2.66, 0.01]],
    radii: lod ? [0.62, 0.54, 0.47, 0.4] : [0.64, 0.57, 0.5, 0.46, 0.4],
    seg: lod ? 8 : 11, phase: 18,
    color: ({ span }) => (span === 0 ? C.timberDark : span === 1 ? C.timber : span === 2 ? C.timberLight : C.timberDark),
  });
  // bark plates / broken splinter crown
  const splinters = lod
    ? [[0.14, 2.62, 0.05, 0.18, 2.9], [-0.2, 2.6, 0.1, 0.16, 2.82], [0.02, 2.6, -0.2, 0.15, 2.78]]
    : [[0.16, 2.58, 0.05, 0.2, 2.99], [-0.22, 2.58, 0.12, 0.18, 2.88], [0.02, 2.56, -0.22, 0.17, 2.82],
      [0.3, 2.52, -0.12, 0.13, 2.72], [-0.08, 2.56, 0.26, 0.14, 2.75], [-0.3, 2.5, -0.14, 0.12, 2.68]];
  splinters.forEach(([x, y, z, rad, top], i) => {
    root.tube({
      points: [[x * 0.7, y - 0.15, z * 0.7], [x, (y + top) / 2, z], [x * 1.1, top, z * 1.05]],
      radii: [rad, rad * 0.72, 0.035], seg: lod ? 4 : 5, phase: 45,
      color: i % 2 ? C.timberLight : C.timber,
    });
  });
  // bark ridges up the trunk
  const ridges = lod ? 3 : 6;
  for (let i = 0; i < ridges; i += 1) {
    const a = (i / ridges) * TAU + 0.4;
    const ca = Math.cos(a), sa = Math.sin(a);
    root.tube({
      points: [[ca * 0.6, 0.12, sa * 0.6], [ca * 0.52 + 0.04, 1.0, sa * 0.52],
        [ca * 0.44 - 0.03, 1.85, sa * 0.44], [ca * 0.36, 2.5, sa * 0.36]],
      radii: [0.12, 0.1, 0.085, 0.06], seg: lod ? 3 : 4, phase: 45,
      color: i % 2 ? C.timberDark : C.timberLight,
    });
  }

  // --- roots spreading from the base ---
  const rootsN = lod ? 4 : 6;
  for (let i = 0; i < rootsN; i += 1) {
    const a = (i / rootsN) * TAU + 0.1;
    const ca = Math.cos(a), sa = Math.sin(a);
    const len = 0.86 + 0.13 * Math.abs(ca) + (i % 2) * 0.03;
    root.tube({
      points: [[ca * 0.32, 0.2, sa * 0.32], [ca * 0.62, 0.13, sa * 0.62], [ca * len, 0.06, sa * len]],
      radii: lod ? [0.2, 0.15, 0.06] : [0.22, 0.17, 0.1, 0.045],
      seg: lod ? 4 : 5, phase: 45, color: i % 2 ? C.timber : C.timberDark,
    });
  }

  // --- 7 big overlapping half-moon shelf caps, stepped up the stump ---
  const caps = [
    { R: 0.86, y: 0.76, yaw: -70, tilt: 14, depth: 0.3, off: 0.28 },
    { R: 0.8, y: 1.12, yaw: 66, tilt: 13, depth: 0.28, off: 0.28 },
    { R: 0.76, y: 1.46, yaw: -8, tilt: 13, depth: 0.27, off: 0.27 },
    { R: 0.62, y: 1.82, yaw: 100, tilt: 12, depth: 0.25, off: 0.24 },
    { R: 0.5, y: 2.12, yaw: -132, tilt: 12, depth: 0.22, off: 0.2 },
    { R: 0.48, y: 0.44, yaw: 22, tilt: 15, depth: 0.21, off: 0.24 },
    { R: 0.44, y: 2.4, yaw: -48, tilt: 13, depth: 0.19, off: 0.22 },
  ];
  caps.forEach((cp, i) => {
    if (lod && i === 5) return;
    bracketShelf(root, {
      R: cp.R, at: [0.02, cp.y, 0.0], yaw: cp.yaw, tilt: cp.tilt,
      depth: cp.depth, off: cp.off, lod,
    });
  });

  // --- moss clumps on the stump, caps and base, plus 2 stones ---
  const mossList = [
    [-0.42, 2.42, 0.1, 0.2, 0], [0.44, 1.55, -0.12, 0.22, 1], [0.1, 0.32, 0.46, 0.24, 1],
    [-0.5, 0.3, -0.34, 0.2, 1], [0.52, 0.32, 0.3, 0.18, 0], [-0.26, 0.8, 0.34, 0.19, 1],
  ];
  if (!lod) mossList.push([0.15, 2.56, 0.3, 0.16, 0], [-0.18, 1.15, -0.42, 0.15, 0]);
  for (const [x, y, z, s, det] of mossList) {
    root.ico({
      r: s, detail: lod ? 0 : det, at: [x, y, z], scale: [1.25, 0.42, 1.1], rot: [0, x * 210, 0],
      radius: (d) => s * (1 + 0.1 * Math.sin(d[0] * 5 + d[2] * 4)),
      color: (x + z) > 0 ? C.moss : C.mossLight,
    });
  }
  for (const [x, z, rad] of [[0.66, -0.34, 0.2], [-0.66, 0.4, 0.17]]) {
    root.ico({
      r: rad, detail: lod ? 0 : 1, at: [x, rad * 0.6, z], scale: [1.2, 0.66, 1.05], rot: [0, x * 130, 0],
      radius: (d) => rad * (1 + 0.1 * Math.sin(d[0] * 5 + d[1] * 4)), color: rad > 0.18 ? C.stone : C.stoneDark,
    });
  }
  for (let i = 0; i < (lod ? 4 : 7); i += 1) {
    const a = i * 0.9 + 0.2;
    const bx = Math.cos(a) * 0.55, bz = Math.sin(a) * 0.55;
    root.tube({
      points: [[bx, 0.02, bz], [bx * 1.1, 0.2 + (i % 2) * 0.07, bz * 1.1], [bx * 1.22, 0.36 + (i % 2) * 0.07, bz * 1.22]],
      radii: [0.05, 0.035, 0.01], seg: 3, phase: 45, color: i % 2 ? C.rootGreen : C.mossLight,
    });
  }
  void r;

  const parts = [root];
  groundCenter(parts);
  return parts;
}

// ===========================================================================
// 2. giant_vine_curtain — [2.2, 5.0, 1.6] — tall vine curtain with pass-through gap
// ===========================================================================
function buildVineCurtain(lod) {
  const root = new Part('giant_vine_curtain');
  const leafPoly = [[0, 0], [0.11, 0.1], [0.17, 0.28], [0.15, 0.44], [0.07, 0.56], [0, 0.62],
    [-0.07, 0.56], [-0.15, 0.44], [-0.17, 0.28], [-0.11, 0.1]];
  const leafPolyLite = [[0, 0], [0.15, 0.14], [0.17, 0.36], [0.12, 0.52], [0, 0.62],
    [-0.12, 0.52], [-0.17, 0.36], [-0.15, 0.14]];
  const leaf = (base, ang, tilt, sc, col, depth, bevel, lite = false) => root.extrude({
    poly: lod || lite ? leafPolyLite : leafPoly, depth: lod ? depth * 0.85 : depth, bevel: lod ? bevel * 0.8 : bevel,
    at: base, rot: [tilt, ang, 0], scale: [sc, sc, 1],
    color: ({ c, n }) => {
      if (Math.abs(n[2]) < 0.6) return C.mossDark;
      return c[2] > 0 ? col : C.mossDark;
    },
  });

  // --- two thick side vine pillars rooted in stone feet ---
  const pillar = (side) => {
    const sx = side * 0.78;
    root.tube({
      points: [[sx, 0.16, 0.02], [sx + side * 0.05, 1.15, -0.03], [sx - side * 0.04, 2.3, 0.03],
        [sx + side * 0.04, 3.5, -0.02], [sx, 4.72, 0.01]],
      radii: lod ? [0.24, 0.21, 0.19, 0.18, 0.2] : [0.25, 0.235, 0.215, 0.2, 0.19, 0.21],
      seg: lod ? 5 : 7, phase: 45,
      color: ({ span }) => (span % 3 === 0 ? C.mossDark : span % 3 === 1 ? C.rootGreenDark : C.moss),
    });
    // spiral braid around the pillar
    const n = lod ? 6 : 9;
    const pts = [];
    const rad = [];
    for (let i = 0; i < n; i += 1) {
      const t = i / (n - 1);
      const y = 0.28 + t * 4.2;
      const a = t * 1.9 * TAU + (side > 0 ? 1.2 : 2.7);
      const rr = 0.21 - 0.02 * t;
      pts.push([sx + Math.sin(a) * rr + side * 0.02, y, Math.cos(a) * rr]);
      rad.push(0.09 - 0.025 * t);
    }
    root.tube({ points: pts, radii: rad, seg: lod ? 3 : 5, phase: 45, color: ({ span }) => (span % 2 ? C.timber : C.timberLight) });
    // stone feet (offset in z to give depth)
    const stoneDefs = lod
      ? [[sx, 0.16, 0.43, 0.31], [sx - side * 0.02, 0.13, -0.43, 0.26]]
      : [[sx, 0.16, 0.43, 0.31, 1], [sx - side * 0.02, 0.13, -0.43, 0.26, 1]];
    for (const [x, y, z, rad2, det] of stoneDefs) {
      root.ico({
        r: rad2, detail: lod ? 0 : det, at: [x, y, z], scale: [1.05, 0.66, 1.05], rot: [0, x * 170, 0],
        radius: (d) => rad2 * (1 + 0.1 * Math.sin(d[0] * 5 + d[1] * 4 + d[2] * 2)),
        color: rad2 > 0.3 ? C.stone : C.stoneDark,
      });
    }
    // moss clumps at the feet
    root.ico({
      r: 0.22, detail: lod ? 0 : 1, at: [sx - side * 0.08, 0.12, -0.22], scale: [1.25, 0.44, 1.1], rot: [0, 40, 0],
      radius: (d) => 0.22 * (1 + 0.1 * Math.sin(d[0] * 5 + d[2] * 4)), color: side > 0 ? C.moss : C.mossLight,
    });
    // big chunky leaves growing from each pillar
    const pLeaves = side < 0
      ? [[0.85, 185, 54, 1.22, C.rootGreen], [1.9, 170, 52, 1.25, C.moss], [2.95, 15, 50, 1.15, C.mossLight]]
      : [[0.95, 355, 54, 1.22, C.moss], [2.05, 10, 52, 1.25, C.rootGreen], [3.1, 165, 50, 1.15, C.rootGreenDark]];
    pLeaves.forEach(([ly, ang, tilt, sc, col], i) => {
      if (lod && i > 1) return;
      if (!lod && i === 2) return;
      const a = ang * DEG;
      leaf([sx + Math.sin(a) * 0.1, ly, Math.cos(a) * 0.1], ang, tilt, sc, col, 0.075, 0.02, true);
    });
  };
  pillar(-1);
  pillar(1);

  // --- top cross-branch at ~5 m with a twist strand ---
  root.tube({
    points: [[-0.95, 4.66, 0.03], [-0.48, 4.81, 0.0], [0.02, 4.86, -0.02], [0.5, 4.8, 0.0], [0.95, 4.65, -0.03]],
    radii: lod ? [0.18, 0.16, 0.17, 0.16, 0.18] : [0.2, 0.19, 0.18, 0.19, 0.18, 0.2],
    seg: lod ? 5 : 7, phase: 45,
    color: ({ span }) => (span % 2 ? C.timber : C.timberLight),
  });
  if (!lod) {
    root.tube({
      points: [[-0.78, 4.7, 0.12], [-0.3, 4.78, 0.14], [0.2, 4.83, 0.14], [0.7, 4.76, 0.12]],
      radii: [0.08, 0.075, 0.07, 0.06], seg: 5, phase: 45, color: C.mossDark,
    });
  }

  // --- 7 chunky hanging vine strands leaving a clear central pass-through gap ---
  const strands = [
    { x: -0.74, end: 0.72, ph: 0.2, cl: 1.5 },
    { x: -0.56, end: 1.1, ph: 1.4, cl: 3.05 },
    { x: -0.39, end: 1.65, ph: 2.6, cl: 2.55 },
    { x: 0.0, end: 3.42, ph: 3.7, short: true, cl: 0 },
    { x: 0.39, end: 1.4, ph: 4.1, cl: 2.35 },
    { x: 0.56, end: 0.95, ph: 5.0, cl: 3.0 },
    { x: 0.74, end: 0.78, ph: 0.9, cl: 1.6 },
  ];
  for (const st of strands) {
    const end = st.end + 0.06 * Math.sin(st.ph * 3);
    const n = lod ? 4 : 6;
    const pts = [];
    const rad = [];
    for (let i = 0; i < n; i += 1) {
      const t = i / (n - 1);
      const y = 4.78 - t * (4.78 - end);
      const sway = Math.sin(t * Math.PI * 1.5 + st.ph) * (st.short ? 0.03 : 0.055);
      pts.push([st.x + sway, y, Math.cos(t * Math.PI * 1.2 + st.ph) * 0.045]);
      rad.push(0.13 - 0.045 * t);
    }
    root.tube({
      points: pts, radii: rad, seg: lod ? 4 : 6, phase: 45,
      color: ({ span }) => (span % 2 ? C.rootGreen : C.mossLight),
    });
  }

  // --- big leaf clusters on the strands (kept off the central gap) ---
  const clusters = [
    [-0.74, 1.5, 180, 64, 1.35, C.rootGreen],
    [-0.56, 3.05, 180, 62, 1.3, C.moss],
    [-0.39, 2.55, 180, 62, 0.84, C.rootGreenDark],
    [0.39, 2.35, 0, 62, 0.84, C.mossLight],
    [0.56, 3.0, 0, 62, 1.3, C.rootGreen],
    [0.74, 1.6, 0, 64, 1.35, C.moss],
  ];
  clusters.forEach(([x, y, ang, tilt, sc, col], ci) => {
    if (lod && ci % 2 === 1) return;
    const spread = lod ? 4 : (ci === 2 || ci === 3 ? 12 : 24);
    for (const s of [-1, 1]) {
      if (lod && s === 1) return;
      const a = ang + s * spread;
      const ar = a * DEG;
      const bx = x + Math.sin(ar) * 0.05, bz = Math.cos(ar) * 0.05;
      leaf([bx, y, bz], a, tilt - s * 4, sc, s > 0 ? C.mossLight : col, 0.075, 0.02, true);
    }
  });

  // --- 2 hanging closed bulb pods ---
  const pods = [
    { x: -0.56, top: 2.25, sc: 1.45 }, { x: 0.56, top: 2.3, sc: 1.4 },
  ];
  for (const pd of pods) {
    root.tube({
      points: [[pd.x + 0.04, pd.top + 0.2, 0.01], [pd.x + 0.02, pd.top + 0.02, 0.02], [pd.x, pd.top - 0.05, 0.02]],
      radii: [0.05, 0.04, 0.075], seg: lod ? 4 : 5, phase: 45, color: C.mossDark,
    });
    root.lathe({
      profile: lod
        ? [[0, 0], [0.13 * pd.sc, 0.03], [0.18 * pd.sc, 0.16], [0.19 * pd.sc, 0.3], [0.14 * pd.sc, 0.42], [0, 0.48]]
        : [[0, 0], [0.07 * pd.sc, 0.02], [0.135 * pd.sc, 0.08], [0.18 * pd.sc, 0.18], [0.19 * pd.sc, 0.3],
          [0.17 * pd.sc, 0.4], [0.1 * pd.sc, 0.47], [0, 0.5]],
      seg: lod ? 6 : 8, phase: 15, at: [pd.x, pd.top - 0.5 * pd.sc, 0.02],
      color: ({ band, side }) => {
        if (band >= (lod ? 3 : 5)) return C.mossDark;
        if (band === 1) return C.brass;
        return side % 2 ? C.rootGreen : C.mossLight;
      },
    });
    if (!lod) {
      for (let i = 0; i < 3; i += 1) {
        const a = (i * 120 + 40) * DEG;
        root.tube({
          points: [[pd.x + Math.cos(a) * 0.09, pd.top - 0.06, 0.02 + Math.sin(a) * 0.09],
            [pd.x + Math.cos(a) * 0.2, pd.top + 0.02, 0.02 + Math.sin(a) * 0.2],
            [pd.x + Math.cos(a) * 0.23, pd.top + 0.12, 0.02 + Math.sin(a) * 0.23]],
          radii: [0.06, 0.045, 0.016], seg: 3, phase: 45, color: C.moss,
        });
      }
    }
  }

  // --- top foliage cluster ---
  const topLeaves = lod
    ? [[-0.55, 4.8, 0, 52, 1.25, C.rootGreen], [0.55, 4.8, 180, 54, 1.25, C.moss],
      [0.0, 4.88, 90, 46, 1.0, C.mossLight], [0.0, 4.88, 270, 46, 1.0, C.rootGreenDark]]
    : [[-0.58, 4.78, 0, 54, 1.35, C.rootGreen], [0.58, 4.78, 180, 56, 1.35, C.moss],
      [0.0, 4.88, 90, 46, 1.05, C.mossLight], [0.0, 4.88, 270, 48, 1.05, C.rootGreenDark]];
  topLeaves.forEach(([x, y, ang, tilt, sc, col]) => {
    leaf([x + Math.sin(ang * DEG) * 0.05, y, 0.02 + Math.cos(ang * DEG) * 0.05], ang, tilt, sc, col, 0.075, 0.02, true);
  });

  // small hanging tendril curls at the top corners
  for (const s of [-1, 1]) {
    root.tube({
      points: [[s * 0.86, 4.52, 0.08], [s * 0.91, 4.3, 0.02], [s * 0.85, 4.12, -0.04], [s * 0.77, 4.16, -0.04]],
      radii: lod ? [0.05, 0.045, 0.03, 0.015] : [0.055, 0.05, 0.04, 0.028, 0.012],
      seg: lod ? 3 : 4, phase: 45, color: C.rootGreen,
    });
  }
  // grass at the stone feet
  for (let i = 0; i < (lod ? 3 : 5); i += 1) {
    const s = i % 2 === 0 ? -1 : 1;
    const bx = s * (0.62 + (i % 3) * 0.1);
    root.tube({
      points: [[bx, 0.03, 0.43], [bx + 0.04, 0.22, 0.47], [bx + 0.06, 0.38, 0.51]],
      radii: [0.045, 0.032, 0.01], seg: 3, phase: 45, color: i % 2 ? C.mossLight : C.rootGreen,
    });
  }

  const parts = [root];
  groundCenter(parts);
  return parts;
}

// ===========================================================================
// 3. giant_crystal_lotus — [2.6, 2.2, 2.6] — pad leaf, layered petals, crystal core
// ===========================================================================
function buildCrystalLotus(lod) {
  const root = new Part('giant_crystal_lotus');
  const em = new Part('emissive_slot', [0, 1.45, 0]);

  // --- wide round pad leaf with upturned rim ---
  const padProfile = lod
    ? [[0, 0.44], [0.55, 0.44], [0.95, 0.47], [1.16, 0.55], [1.26, 0.74], [1.18, 0.8], [1.04, 0.62], [0.75, 0.53], [0, 0.5]]
    : [[0, 0.44], [0.45, 0.44], [0.85, 0.46], [1.06, 0.5], [1.18, 0.56], [1.24, 0.66], [1.26, 0.78],
      [1.2, 0.8], [1.12, 0.68], [0.98, 0.58], [0.8, 0.53], [0.45, 0.5], [0, 0.5]];
  root.lathe({
    profile: padProfile, seg: lod ? 12 : 18, phase: 10,
    color: ({ band }) => {
      if (band <= 1) return C.mossDark;
      if (band <= 4) return C.moss;
      if (band === 5) return C.brassDark;
      if (band <= (lod ? 5 : 8)) return C.rootGreenDark;
      return band % 2 ? C.rootGreen : C.mossLight;
    },
  });
  // radial veins on the pad top
  const veinN = lod ? 4 : 8;
  for (let i = 0; i < veinN; i += 1) {
    const a = (i / veinN) * TAU + 0.25;
    const ca = Math.cos(a), sa = Math.sin(a);
    root.tube({
      points: [[ca * 0.22, 0.53, sa * 0.22], [ca * 0.68, 0.585, sa * 0.68], [ca * 1.02, 0.69, sa * 1.02]],
      radii: [0.05, 0.04, 0.025], seg: lod ? 3 : 4, phase: 45, color: C.mossLight,
    });
  }

  // --- base stem, stones and moss under the pad ---
  root.tube({
    points: [[0, 0.02, 0], [0.02, 0.28, 0.01], [0, 0.5, 0]],
    radii: [0.28, 0.25, 0.22], seg: lod ? 5 : 8, phase: 45, color: C.mossDark,
  });
  root.ico({
    r: 0.5, detail: lod ? 0 : 1, floor: -0.14, at: [0.03, 0.1, 0.02], scale: [1.2, 0.46, 1.1],
    radius: (d) => 0.5 * (1 + 0.09 * Math.sin(d[0] * 5 + d[2] * 4)), color: C.moss,
  });
  const stones = [
    [0.78, 0.17, 0.48, 0.28, 1], [-0.74, 0.16, 0.5, 0.25, 1], [-0.42, 0.14, -0.8, 0.24, 1],
    [0.44, 0.12, -0.72, 0.18, 0],
  ];
  for (const [x, z, y, rad, det] of [[0.78, 0.17, 0.48, 0.28, 1]]) { void x; void z; void y; void rad; void det; }
  for (const [x, y, z, rad, det] of stones) {
    if (lod && det === 0) continue;
    root.ico({
      r: rad, detail: lod ? 0 : det, at: [x, y, z], scale: [1.2, 0.68, 1.05], rot: [0, x * 150, 0],
      radius: (d) => rad * (1 + 0.1 * Math.sin(d[0] * 5 + d[1] * 4 + d[2] * 2)),
      color: rad > 0.26 ? C.stone : rad > 0.22 ? C.stoneDark : C.stoneLight,
    });
  }
  // moss pads on the pad rim
  for (const [ang, s] of [[35, 0.2], [200, 0.17]]) {
    if (lod && ang === 200) continue;
    const a = ang * DEG;
    root.ico({
      r: s, detail: lod ? 0 : 1, at: [Math.sin(a) * 1.17, 0.8, Math.cos(a) * 1.17], scale: [1.15, 0.35, 1.0],
      rot: [0, ang, 0], radius: (d) => s * (1 + 0.1 * Math.sin(d[0] * 5 + d[2] * 4)), color: C.mossLight,
    });
  }

  // --- layered thick petals ---
  const petalPoly = [[0, 0], [0.28, 0.12], [0.36, 0.42], [0.32, 0.72], [0.18, 0.94], [0, 1.05],
    [-0.18, 0.94], [-0.32, 0.72], [-0.36, 0.42], [-0.28, 0.12]];
  const petalPolyLite = [[0, 0], [0.3, 0.14], [0.36, 0.46], [0.28, 0.8], [0, 1.05], [-0.28, 0.8], [-0.36, 0.46], [-0.3, 0.14]];
  const outerN = lod ? 5 : 7;
  const innerN = lod ? 4 : 5;
  for (let i = 0; i < outerN; i += 1) {
    const ang = (i / outerN) * 360 + 12;
    const a = ang * DEG;
    const sc = 0.92 + 0.08 * Math.sin(i * 2.1);
    root.extrude({
      poly: lod ? petalPolyLite : petalPoly, depth: lod ? 0.1 : 0.12, bevel: lod ? 0.025 : 0.035,
      at: [Math.sin(a) * 0.18, 0.52, Math.cos(a) * 0.18], rot: [61, ang, 0], scale: [sc, sc, 1],
      color: ({ c, n }) => {
        if (Math.abs(n[2]) < 0.6) return i % 2 ? C.linenDark : C.mossLight;
        if (c[2] > 0) return C.moss;
        return i % 2 ? C.linen : C.mossLight;
      },
    });
  }
  for (let i = 0; i < innerN; i += 1) {
    const ang = (i / innerN) * 360 + 48;
    const a = ang * DEG;
    const sc = 0.9 + 0.08 * Math.cos(i * 1.7);
    root.extrude({
      poly: lod ? petalPolyLite : petalPoly.slice(0, 4).concat([[0.14, 0.98], [0, 1.05], [-0.14, 0.98], [-0.32, 0.72], [-0.36, 0.42], [-0.28, 0.12]]),
      depth: lod ? 0.09 : 0.11, bevel: lod ? 0.022 : 0.03,
      at: [Math.sin(a) * 0.16, 0.56, Math.cos(a) * 0.16], rot: [36, ang, 0], scale: [sc, sc, 1],
      color: ({ c, n }) => {
        if (Math.abs(n[2]) < 0.6) return C.mossDark;
        return c[2] > 0 ? C.mossLight : C.rootGreen;
      },
    });
  }

  // --- faceted crystal core cluster = emissive_slot ---
  const crystal = (profile, at, rot, colorFn, seg) => {
    em.lathe({ profile, seg, phase: 0, at, rot, color: colorFn });
  };
  // centre tall crystal
  crystal(
    [[0, 0], [0.12, 0.03], [0.17, 0.4], [0.16, 0.88], [0.11, 1.16], [0, 1.42]],
    [0, 0.72, 0], [0, 0, 0],
    ({ band }) => (band <= 1 ? C.ringTeal : band <= 3 ? C.cyan : C.cyanPale),
    lod ? 5 : 6,
  );
  // ring of shorter crystals leaning outward
  const ringN = lod ? 4 : 6;
  for (let i = 0; i < ringN; i += 1) {
    const ang = (i / ringN) * 360 + 22;
    const a = ang * DEG;
    const h = 0.62 + 0.16 * Math.sin(i * 1.9);
    const tilt = 20 + (i % 2) * 6;
    const r = 0.22;
    const prof = [[0, 0], [0.09, 0.03], [0.12, h * 0.45], [0.1, h * 0.88], [0, h]];
    crystal(
      prof, [Math.sin(a) * r, 0.7, Math.cos(a) * r], [tilt, ang, 0],
      ({ band }) => (band <= 1 ? C.ringTealPale : band <= 2 ? C.ringTeal : C.cyan),
      lod ? 4 : 6,
    );
  }
  // small inner cyan shard between crystals
  crystal(
    [[0, 0], [0.08, 0.03], [0.1, 0.26], [0, 0.42]], [0, 0.74, 0], [0, 0, 0],
    ({ band }) => (band <= 1 ? C.cyan : C.cyanPale), lod ? 4 : 5,
  );

  const parts = [root, em];
  groundCenter(parts);
  return parts;
}

// ===========================================================================
// 4. giant_cattail — [1.4, 3.2, 1.4] — cattail group with strap leaves
// ===========================================================================
function buildCattail(lod) {
  const root = new Part('giant_cattail');

  // --- 6 thick stalks with sausage seed heads ---
  const stalks = [
    { b: [-0.16, 0.02, -0.04], hc: [-0.24, 2.48, 0.03], yc: 2.56, tip: 3.2 },
    { b: [0.1, 0.02, 0.1], hc: [0.18, 2.12, -0.04], yc: 2.2, tip: 2.9 },
    { b: [0.04, 0.02, -0.16], hc: [0.1, 1.88, -0.28], yc: 1.96, tip: 2.66 },
    { b: [-0.06, 0.02, 0.14], hc: [-0.1, 2.26, 0.3], yc: 2.34, tip: 3.04 },
    { b: [0.2, 0.02, 0.02], hc: [0.36, 1.96, 0.06], yc: 2.04, tip: 2.74 },
    { b: [-0.22, 0.02, 0.12], hc: [-0.4, 1.78, 0.18], yc: 1.86, tip: 2.56 },
  ];
  stalks.forEach((s, i) => {
    const mid1 = [s.b[0] * 0.6 + s.hc[0] * 0.4 + 0.03 * (i % 2 ? 1 : -1), s.yc * 0.4, s.b[2] * 0.6 + s.hc[2] * 0.4];
    const mid2 = [s.b[0] * 0.25 + s.hc[0] * 0.75 - 0.02 * (i % 2 ? 1 : -1), s.yc * 0.78, s.b[2] * 0.25 + s.hc[2] * 0.75];
    root.tube({
      points: [s.b, mid1, mid2, [s.hc[0], s.yc - 0.34, s.hc[2]]],
      radii: [0.062, 0.056, 0.05, 0.045], seg: lod ? 4 : 6, phase: 45,
      color: ({ span }) => (span === 0 ? C.mossDark : span === 1 ? C.rootGreenDark : C.rootGreen),
    });
    // sausage seed head (~0.8 m long, ~0.25 m thick)
    const hx = s.hc[0], hz = s.hc[2];
    const yb = s.yc - 0.4, yt = s.yc + 0.4;
    root.tube({
      points: [[hx, yb, hz], [hx - 0.015, yb + 0.26, hz], [hx + 0.01, s.yc, hz], [hx + 0.02, yt - 0.24, hz], [hx, yt, hz]],
      radii: lod ? [0.06, 0.12, 0.125, 0.1, 0.055] : [0.07, 0.115, 0.128, 0.125, 0.115, 0.06],
      seg: lod ? 6 : 8, phase: 45,
      color: ({ span }) => {
        if (lod) return span === 0 ? C.timberDark : span === 1 ? C.timber : C.timberLight;
        return span === 0 ? C.timberDark : span === 1 ? C.timber : span === 2 ? C.timberLight : span === 3 ? C.timber : C.timberDark;
      },
    });
    // slender spike above the head
    root.tube({
      points: [[hx, yt - 0.02, hz], [hx + 0.02, (yt + s.tip) / 2, hz], [hx + 0.01, s.tip, hz + 0.01]],
      radii: [0.036, 0.024, 0.012], seg: lod ? 3 : 4, phase: 45, color: C.timberLight,
    });
  });

  // --- long thick strap leaves ---
  const leafPoly = [[0, 0], [0.07, 0.2], [0.095, 0.55], [0.09, 0.9], [0.055, 1.24], [0, 1.55],
    [-0.055, 1.24], [-0.09, 0.9], [-0.095, 0.55], [-0.07, 0.2]];
  const leafPolyLite = [[0, 0], [0.085, 0.3], [0.095, 0.8], [0.06, 1.2], [0, 1.55], [-0.06, 1.2], [-0.095, 0.8], [-0.085, 0.3]];
  const leaves = [
    { ang: 0, tilt: 17, len: 1.78, w: 0.98, col: C.rootGreen, y: 0.04 },
    { ang: 38, tilt: 22, len: 1.45, w: 1.0, col: C.moss, y: 0.04 },
    { ang: 82, tilt: 24, len: 1.3, w: 1.0, col: C.rootGreenDark, y: 0.04 },
    { ang: 125, tilt: 22, len: 1.5, w: 0.96, col: C.mossLight, y: 0.04 },
    { ang: 176, tilt: 16, len: 1.7, w: 1.0, col: C.rootGreen, y: 0.04 },
    { ang: 220, tilt: 22, len: 1.32, w: 0.92, col: C.moss, y: 0.04 },
    { ang: 262, tilt: 25, len: 1.26, w: 0.98, col: C.rootGreenDark, y: 0.04 },
    { ang: 310, tilt: 21, len: 1.5, w: 0.96, col: C.mossLight, y: 0.04 },
    { ang: 58, tilt: 14, len: 1.62, w: 0.9, col: C.moss, y: 0.05 },
  ];
  const keep = lod ? 6 : 9;
  leaves.slice(0, keep).forEach((L, i) => {
    if (lod && i === 5) return;
    const a = L.ang * DEG;
    const sc = L.len / 1.55;
    const at = [Math.sin(a) * 0.14, L.y, Math.cos(a) * 0.14];
    root.extrude({
      poly: lod ? leafPolyLite : leafPoly, depth: lod ? 0.05 : 0.06, bevel: lod ? 0 : 0.018,
      at, rot: [L.tilt, L.ang, 0], scale: [L.w * 1.15, sc, 1],
      color: ({ c }) => (c[2] > 0 ? L.col : C.mossDark),
    });
    if (!lod) {
      root.tube({
        points: [[0, 0.04, 0.036], [0, 0.78, 0.04], [0, 1.46, 0.03]], radii: [0.028, 0.022, 0.01],
        seg: 3, phase: 45, color: C.mossLight, at, rot: [L.tilt, L.ang, 0], scale: [L.w * 1.15, sc, 1],
      });
    }
  });

  // --- moss clump, 2 stones and grass tufts at the base ---
  root.ico({
    r: 0.36, detail: lod ? 0 : 1, floor: -0.13, at: [0.04, 0.09, 0.02], scale: [1.3, 0.52, 1.15],
    radius: (d) => 0.36 * (1 + 0.1 * Math.sin(d[0] * 6 + d[2] * 5)), color: C.mossDark,
  });
  const stones = [[0.36, 0.11, 0.24, 0.19, 1], [-0.3, 0.1, -0.3, 0.17, 1]];
  for (const [x, y, z, rad, det] of stones) {
    root.ico({
      r: rad, detail: lod ? 0 : det, at: [x, y, z], scale: [1.2, 0.62, 1.05], rot: [0, x * 160, 0],
      radius: (d) => rad * (1 + 0.1 * Math.sin(d[0] * 5 + d[1] * 4)), color: rad > 0.18 ? C.stone : C.stoneDark,
    });
  }
  for (let i = 0; i < (lod ? 3 : 6); i += 1) {
    const a = i * 1.05 + 0.4;
    const bx = Math.cos(a) * 0.34, bz = Math.sin(a) * 0.34;
    root.tube({
      points: [[bx, 0.02, bz], [bx * 1.1, 0.22 + (i % 2) * 0.08, bz * 1.1], [bx * 1.22, 0.4 + (i % 2) * 0.08, bz * 1.22]],
      radii: [0.05, 0.032, 0.01], seg: 3, phase: 45, color: i % 3 === 0 ? C.rootGreen : i % 3 === 1 ? C.mossLight : C.moss,
    });
  }

  const parts = [root];
  groundCenter(parts);
  return parts;
}

// ===========================================================================
// Asset table + build loop
// ===========================================================================
const ASSETS = [
  {
    name: 'giant_bracket_fungus', solid: true, parts: buildBracketFungus,
    meta: {
      aether_use: 'A three-metre bracket fungus cluster of banded half-moon shelves stepped up a dead stump.',
      wave: 3, lane: 'W3-H', theme: 'wild', tags: ['super_nature', 'wild', 'flora'],
    },
  },
  {
    name: 'giant_vine_curtain', solid: false, parts: buildVineCurtain,
    meta: {
      aether_use: 'A five-metre hanging vine curtain between two rooted pillars with a clear pass-through gap.',
      wave: 3, lane: 'W3-H', theme: 'wild', tags: ['super_nature', 'wild', 'flora'],
    },
  },
  {
    name: 'giant_crystal_lotus', solid: true, parts: buildCrystalLotus,
    meta: {
      aether_use: 'A crystal lotus on a wide pad leaf with layered petals and a glowing ring-teal crystal core.',
      wave: 3, lane: 'W3-H', theme: 'wild', tags: ['super_nature', 'wild', 'flora'], emissive_slot: true,
    },
  },
  {
    name: 'giant_cattail', solid: true, parts: buildCattail,
    meta: {
      aether_use: 'A three-metre super-nature cattail group with thick sausage seed heads and strap leaves.',
      wave: 3, lane: 'W3-H', theme: 'wild', tags: ['super_nature', 'wild', 'flora'],
    },
  },
];

function buildAsset(def) {
  fs.mkdirSync(RAW, { recursive: true });
  const outDir = path.join(OUT, def.name);
  fs.mkdirSync(outDir, { recursive: true });
  const raw0 = path.join(RAW, `${def.name}_raw0.glb`);
  const raw1 = path.join(RAW, `${def.name}_raw1.glb`);
  writeProp(raw0, def.name, def.parts(0));
  writeProp(raw1, def.name, def.parts(1));
  patch(raw0, outDir, def.name);
  const tmp = path.join(RAW, '_lods');
  fs.mkdirSync(tmp, { recursive: true });
  patch(raw1, tmp, `${def.name}_auth1`);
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
  const ratio = s0.tris > 0 ? (s1.tris / s0.tris * 100).toFixed(1) : '0';
  console.log(`${def.name}: lod0=${s0.tris} lod1=${s1.tris} (${ratio}%) size=${s0.size.map((v) => v.toFixed(2)).join('x')} min_y=${s0.min[1].toFixed(3)}`);
}

export { buildBracketFungus, buildVineCurtain, buildCrystalLotus, buildCattail };
if (process.argv[1] === fileURLToPath(import.meta.url)) for (const def of ASSETS) buildAsset(def);
void shade;
