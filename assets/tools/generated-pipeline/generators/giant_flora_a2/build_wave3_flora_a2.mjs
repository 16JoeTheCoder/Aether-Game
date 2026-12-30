// build_wave3_flora_a2.mjs — Wave 3 lane W3-F: oversized super-nature flora (giant_flora_a2).
// Deterministic generator: authored LOD0 + authored LOD1, packed through lod.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds, rng, DEG, shade } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');
const REPO = path.resolve(PIPE, '../../..');
const FOLDER = 'giant_flora_a2';
const RAW = path.join(REPO, '_work/generated_assets', FOLDER, 'raw');
const OUT = path.join(REPO, 'aether/assets/models/generated', FOLDER);

// ---- palette -----------------------------------------------------------------
function hexToRgb(h) {
  return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
}
function rgbToHex(rgb) {
  return `#${rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
}
function mixHex(a, b, t) {
  const A = hexToRgb(a); const B = hexToRgb(b);
  return rgbToHex(A.map((v, i) => v + (B[i] - v) * t));
}
const C = {
  moss: '#5D744A',
  mossDark: '#4B5E3C',
  mossLight: '#738B59',
  root: '#6FA347',
  rootDark: '#557E38',
  rootLight: '#8AB55E',
  timber: '#6B4A32',
  timberDark: '#513929',
  timberLight: '#8A6446',
  linen: '#D9C9A8',
  linenDark: '#BDAE8E',
  linenPale: '#E2D5BA',
  brass: '#B68B46',
  brassDark: '#96713A',
  brassLight: '#C7A05A',
  stone: '#8A8172',
  stoneDark: '#6E665A',
  stoneLight: '#A09685',
  orange: mixHex('#E8782E', '#D9C9A8', 0.35),
  red: mixHex('#D94B3D', '#D9C9A8', 0.28),
  magenta: mixHex('#D94AA8', '#D9C9A8', 0.26),
  magentaLight: mixHex('#D94AA8', '#D9C9A8', 0.50),
  deep: '#2C332E',
};

// ---- geometry helpers --------------------------------------------------------
function rotPt(p, rot = [0, 0, 0], at = [0, 0, 0], scale = [1, 1, 1]) {
  let [x, y, z] = [p[0] * scale[0], p[1] * scale[1], p[2] * scale[2]];
  const [rx, ry, rz] = rot.map((d) => d * DEG);
  [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
  [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)];
  [x, z] = [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)];
  return [x + at[0], y + at[1], z + at[2]];
}
function xfPart(dst, src, { rot = [0, 0, 0], at = [0, 0, 0], scale = [1, 1, 1] } = {}) {
  for (const t of src.tris) {
    dst.tris.push({ v: t.v.map((p) => rotPt(p, rot, at, scale)), c: t.c });
  }
  return dst;
}
function fitParts(parts, target) {
  const b = bounds(parts);
  const s = [0, 1, 2].map((i) => target[i] / b.size[i]);
  const cx = (b.min[0] + b.max[0]) / 2;
  const cz = (b.min[2] + b.max[2]) / 2;
  for (const part of parts) {
    for (const t of part.tris) {
      t.v = t.v.map((v) => [(v[0] - cx) * s[0], (v[1] - b.min[1]) * s[1], (v[2] - cz) * s[2]]);
    }
  }
}
const tube2 = (p, a, b, r0, r1, color, seg = 4) =>
  p.tube({ points: [a, b], radii: [r0, r1], seg, phase: 45, color });
function norm3(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

const LEAF_BROAD = [
  [-0.16, 0.0], [-0.30, 0.18], [-0.38, 0.48], [-0.28, 0.82], [-0.10, 1.02],
  [0.02, 1.14], [0.14, 1.0], [0.31, 0.80], [0.38, 0.48], [0.28, 0.16], [0.14, 0.0], [0, 0.06],
];
const LEAF_BROAD_LITE = [
  [-0.16, 0.0], [-0.36, 0.42], [-0.20, 0.86], [0.02, 1.14], [0.24, 0.82], [0.36, 0.40], [0.14, 0.0], [0, 0.06],
];
const LEAF_JAG = [
  [-0.10, 0.0], [-0.26, 0.14], [-0.34, 0.36], [-0.24, 0.44], [-0.30, 0.68],
  [-0.14, 0.70], [-0.10, 0.92], [0.0, 1.06], [0.08, 0.92], [0.14, 0.70],
  [0.30, 0.68], [0.24, 0.44], [0.34, 0.36], [0.26, 0.14], [0.10, 0.0], [0, 0.05],
];
const LEAF_JAG_LITE = [
  [-0.10, 0.0], [-0.33, 0.30], [-0.28, 0.62], [-0.10, 0.86], [0.0, 1.06],
  [0.10, 0.86], [0.28, 0.62], [0.33, 0.30], [0.10, 0.0], [0, 0.05],
];

// =============================================================================
// 1. giant_thistle — [1.8, 2.5, 1.8]
// =============================================================================
function thistleHead(part, { at, r, lite, mainCol, spikeCols, spikes }) {
  part.ico({
    r: r * 0.82, detail: 1, at,
    radius: (d) => r * 0.82 * (1 + 0.05 * Math.sin(d[0] * 6 + d[1] * 4)), color: mainCol,
  });
  // outer ring of chunky spike cones
  const N = spikes;
  for (let i = 0; i < N; i += 1) {
    const t = (i + 0.5) / N;
    const y = 1 - 2 * t;
    const rad = Math.sqrt(Math.max(0, 1 - y * y));
    const a = i * 2.399963 + 0.5;
    const dir = [Math.cos(a) * rad, y, Math.sin(a) * rad];
    const b0 = [at[0] + dir[0] * r * 0.62, at[1] + dir[1] * r * 0.62, at[2] + dir[2] * r * 0.62];
    const b1 = [at[0] + dir[0] * r * 1.34, at[1] + dir[1] * r * 1.34, at[2] + dir[2] * r * 1.34];
    part.tube({
      points: [b0, b1], radii: [r * 0.24, r * 0.055], seg: lite ? 3 : 4, phase: 45,
      color: spikeCols[i % spikeCols.length],
    });
  }
  // chunky bracts under the head
  const bractN = lite ? 3 : 4;
  for (let k = 0; k < bractN; k += 1) {
    const a = (k / bractN) * Math.PI * 2 + 0.3;
    const bx = at[0] + Math.cos(a) * r * 0.5;
    const bz = at[2] + Math.sin(a) * r * 0.5;
    part.ico({
      r: r * 0.30, detail: 0, at: [bx, at[1] - r * 0.78, bz],
      scale: [1.0, 0.62, 1.0], rot: [0, (a / DEG), 0], color: C.moss,
    });
  }
}

function buildThistle(lod) {
  const p = new Part('giant_thistle');
  const r = rng(401);
  // moss clump base
  p.ico({
    r: 1, detail: lod ? 1 : 2, at: [0, 0.15, 0], scale: [0.78, 0.27, 0.76], floor: -0.08,
    radius: (d) => 1 + 0.08 * Math.sin(d[0] * 5 + d[2] * 4), color: C.mossDark,
  });
  p.ico({ r: 0.30, detail: lod ? 0 : 1, at: [-0.5, 0.11, 0.32], scale: [1.1, 0.5, 1.0], color: C.moss });
  p.ico({ r: 0.25, detail: 0, at: [0.46, 0.10, -0.38], scale: [1.1, 0.55, 1.0], color: C.mossLight });

  // sturdy stem
  const stemPts = lod
    ? [[0, 0.12, 0], [0.05, 1.05, 0.01], [0.17, 2.14, 0.05]]
    : [[0, 0.12, 0], [0.02, 0.62, 0.0], [0.06, 1.12, 0.01], [0.11, 1.64, 0.03], [0.17, 2.14, 0.05]];
  p.tube({
    points: stemPts, radii: lod ? [0.17, 0.12, 0.10] : [0.18, 0.155, 0.135, 0.115, 0.10],
    seg: lod ? 8 : 10, phase: 45,
    color: ({ span }) => (span === 0 ? C.mossDark : span >= stemPts.length - 2 ? C.rootLight : C.root),
  });

  // spiny winged ridges spiralling up the stem
  const wingPoly = [
    [-0.04, -0.70], [-0.16, -0.50], [-0.05, -0.38], [-0.17, -0.14], [-0.05, 0.0],
    [-0.15, 0.24], [-0.04, 0.38], [-0.11, 0.60], [0, 0.76], [0.07, 0.50],
    [0.0, 0.22], [0.07, -0.08], [0.0, -0.38], [0.06, -0.58],
  ];
  const wingLite = [[-0.05, -0.68], [-0.15, -0.34], [0, 0.0], [-0.12, 0.36], [0, 0.74], [0.06, 0.2], [0.02, -0.3]];
  const wings = lod
    ? [[0.0, 0.62, 0.0, 0, 25, 1.0, C.moss], [0.06, 1.28, 0.02, 0, 205, 0.92, C.root]]
    : [
      [-0.02, 0.55, 0.0, 0, 15, 1.0, C.moss],
      [0.04, 0.86, 0.01, 0, 115, 0.96, C.rootDark],
      [0.07, 1.20, 0.02, 0, 215, 0.96, C.mossLight],
      [0.11, 1.80, 0.03, 0, 305, 0.86, C.root],
    ];
  for (const [x, y, z, rx, yaw, sc, col] of wings) {
    p.extrude({
      poly: lod ? wingLite : wingPoly, depth: lod ? 0.08 : 0.11, bevel: lod ? 0.02 : 0.035,
      at: [x, y, z], rot: [rx, yaw, 6], scale: [sc, sc, 1], color: col,
    });
  }
  // extra spines along the stem ridges
  const spineN = lod ? 6 : 14;
  for (let i = 0; i < spineN; i += 1) {
    const y = 0.45 + (i / spineN) * 1.35;
    const a = i * 1.9 + 0.4;
    const sx = 0.03 + (y / 2.2) * 0.12;
    const ca = Math.cos(a); const sa = Math.sin(a);
    tube2(p,
      [sx + ca * 0.10, y, sa * 0.10],
      [sx + ca * 0.36, y + 0.10, sa * 0.36],
      0.065, 0.014, i % 2 ? C.rootLight : C.mossLight, lod ? 3 : 4);
  }

  // 2-3 big round spiky flower heads
  const heads = [
    { at: [0.18, 2.28, 0.05], r: 0.40, main: C.magenta, spikes: 18 },
    { at: [-0.50, 1.62, -0.16], r: 0.34, main: C.magentaLight, spikes: 14 },
    { at: [0.58, 1.46, 0.20], r: 0.32, main: C.brassLight, spikes: 14 },
  ];
  // side stalks to the lower heads
  p.tube({
    points: [[0.07, 1.40, 0.01], [-0.22, 1.56, -0.08], [-0.44, 1.62, -0.14]],
    radii: [0.085, 0.07, 0.06], seg: lod ? 5 : 7, phase: 45, color: C.rootDark,
  });
  p.tube({
    points: [[0.10, 1.30, 0.03], [0.34, 1.42, 0.12], [0.54, 1.46, 0.18]],
    radii: [0.08, 0.065, 0.055], seg: lod ? 5 : 7, phase: 45, color: C.rootDark,
  });
  const spikeCols = [C.brassLight, C.linen, C.magentaLight, C.brass];
  for (const hd of heads) {
    thistleHead(p, {
      at: hd.at, r: hd.r, lite: lod, mainCol: hd.main, spikeCols,
      spikes: lod ? Math.round(hd.spikes * 0.58) : hd.spikes,
    });
  }

  // jagged basal leaves
  const leafDefs = [
    [-0.10, 0.18, 0.06, -64, 20, 0.98, C.moss],
    [0.10, 0.18, 0.06, -62, -52, 0.92, C.root],
    [0.12, 0.18, -0.08, -66, -130, 0.90, C.mossDark],
    [-0.06, 0.18, -0.10, -64, 160, 0.92, C.rootDark],
    [-0.02, 0.22, 0.12, -70, 92, 0.80, C.mossLight],
  ];
  const leaves = lod ? leafDefs.slice(0, 4) : leafDefs;
  for (const [x, y, z, tilt, yaw, sc, col] of leaves) {
    p.extrude({
      poly: lod ? LEAF_JAG_LITE : LEAF_JAG, depth: lod ? 0.09 : 0.13, bevel: lod ? 0.02 : 0.045,
      at: [x, y, z], rot: [tilt, yaw, 0], scale: [sc, sc, 1], color: col,
    });
  }
  return { part: p, solid: true };
}

// =============================================================================
// 2. giant_seed_head — [1.6, 3.0, 1.6]
// =============================================================================
function seedPod(part, { at, rot, scale, lite, mainCols, crownCol }) {
  const b = new Part('pod');
  b.lathe({
    profile: lite
      ? [[0, -0.40], [0.32, -0.28], [0.44, 0.02], [0.30, 0.32], [0, 0.44]]
      : [[0, -0.42], [0.24, -0.36], [0.40, -0.18], [0.45, 0.04], [0.40, 0.25], [0.25, 0.39], [0, 0.45]],
    seg: lite ? 10 : 14, phase: 10,
    color: ({ band }) => mainCols[Math.min(band, mainCols.length - 1)],
  });
  // crown ridge at the top
  b.ring({
    R: 0.26, seg: lite ? 8 : 12, at: [0, 0.34, 0],
    section: lite ? [[-0.035, -0.04], [0.05, 0.0], [-0.03, 0.05]] : [[-0.05, -0.05], [0.05, -0.045], [0.085, 0.02], [-0.02, 0.07]],
    color: crownCol,
  });
  const lobeN = lite ? 3 : 5;
  for (let k = 0; k < lobeN; k += 1) {
    const a = (k / lobeN) * Math.PI * 2 + 0.2;
    b.ico({
      r: 0.075, detail: 0, at: [Math.cos(a) * 0.26, 0.40, Math.sin(a) * 0.26],
      scale: [1.1, 0.8, 1.1], color: crownCol,
    });
  }
  xfPart(part, b, { at, rot, scale: [scale, scale, scale] });
}

function buildSeedHead(lod) {
  const p = new Part('giant_seed_head');
  const r = rng(402);
  // mossy base clump + stone
  p.ico({
    r: 1, detail: lod ? 1 : 2, at: [0, 0.15, 0], scale: [0.72, 0.25, 0.70], floor: -0.08,
    radius: (d) => 1 + 0.08 * Math.sin(d[0] * 5 + d[2] * 4), color: C.mossDark,
  });
  p.ico({ r: 0.26, detail: lod ? 0 : 1, at: [0.42, 0.12, 0.26], scale: [1.15, 0.65, 1.0], color: C.stone });

  // thick bent stem
  const stemPts = lod
    ? [[0.0, 0.10, 0.02], [0.05, 1.20, -0.01], [0.24, 2.20, 0.01], [0.36, 2.56, 0.0]]
    : [[0.0, 0.10, 0.02], [0.01, 0.68, 0.0], [0.05, 1.32, -0.02], [0.14, 1.94, 0.0], [0.27, 2.38, 0.01], [0.36, 2.56, 0.0]];
  p.tube({
    points: stemPts, radii: lod ? [0.20, 0.16, 0.15, 0.18] : [0.21, 0.195, 0.175, 0.155, 0.15, 0.18],
    seg: lod ? 8 : 12, phase: 45,
    color: ({ span }) => [C.mossDark, C.moss, C.root, C.rootDark, C.rootLight][Math.min(span, 4)],
  });

  // big bulbous pod cap (~0.9 m) at the top
  const capAt = [0.37, 2.54, 0.0];
  seedPod(p, {
    at: capAt, rot: [6, 0, -8], scale: 1.0, lite: lod,
    mainCols: [C.mossDark, C.rootDark, C.timber, C.brass, C.brassLight, C.linen], crownCol: C.brassDark,
  });
  // open pores with chunky seed balls inside (all solid)
  const poreDirs = lod
    ? [[-0.30, 0.10, -0.94], [0.72, -0.06, -0.68], [0.25, 0.45, -0.85]]
    : [[-0.32, 0.12, -0.94], [0.74, -0.08, -0.66], [0.32, 0.44, -0.84], [-0.86, 0.24, -0.44], [0.86, 0.34, 0.38]];
  const seedCols = [C.linenPale, C.rootLight, C.brassLight, C.linen, C.orange];
  poreDirs.forEach((pd, pi) => {
    const d = norm3(pd);
    const px = capAt[0] + d[0] * 0.40;
    const py = capAt[1] + d[1] * 0.40;
    const pz = capAt[2] + d[2] * 0.40;
    p.ico({
      r: 0.15, detail: 0, at: [capAt[0] + d[0] * 0.42, capAt[1] + d[1] * 0.42, capAt[2] + d[2] * 0.42],
      scale: [1.0, 1.0, 0.35],
      rot: [Math.asin(-d[1]) / DEG, Math.atan2(d[0], d[2]) / DEG, 0], color: C.deep,
    });
    const seedN = lod ? 2 : 3;
    for (let s = 0; s < seedN; s += 1) {
      const a = s * 2.1 + pi;
      const off = [Math.cos(a) * 0.075, Math.sin(a) * 0.075, 0.02 + s * 0.012];
      p.ico({
        r: 0.065 + (s % 2) * 0.015, detail: 0,
        at: [px + d[0] * 0.06 + off[0] * 0.7, py + d[1] * 0.06 + off[1] * 0.7, pz + d[2] * 0.06 + 0.0],
        color: seedCols[(pi + s) % seedCols.length],
      });
    }
  });

  // 2 curling side stems with smaller pods + 1 short stub stem pod
  const sideStems = [
    { pts: [[0.09, 1.46, 0.02], [-0.24, 1.70, -0.12], [-0.54, 1.68, -0.24], [-0.66, 1.46, -0.30]], podAt: [-0.70, 1.36, -0.32], rot: [24, 0, 24], scale: 0.55 },
    { pts: [[0.22, 1.86, 0.04], [0.50, 2.02, 0.11], [0.74, 1.94, 0.16], [0.80, 1.70, 0.18]], podAt: [0.84, 1.60, 0.19], rot: [20, 0, -22], scale: 0.48 },
  ];
  for (const ss of sideStems) {
    const pts = lod ? [ss.pts[0], ss.pts[1], ss.pts[3]] : ss.pts;
    p.tube({
      points: pts, radii: lod ? [0.075, 0.06, 0.045] : [0.085, 0.075, 0.06, 0.045],
      seg: lod ? 6 : 8, phase: 45, color: C.rootDark,
    });
    seedPod(p, {
      at: ss.podAt, rot: ss.rot, scale: ss.scale, lite: lod,
      mainCols: [C.rootDark, C.timber, C.brass, C.brassLight, C.linen], crownCol: C.brassDark,
    });
    // 2 seed balls peeking at the side pod seam
    p.ico({ r: 0.075 * ss.scale * 1.6, detail: 0, at: [ss.podAt[0] - 0.13, ss.podAt[1] + 0.02, ss.podAt[2] - 0.06], color: C.linenPale });
    if (!lod) p.ico({ r: 0.06, detail: 0, at: [ss.podAt[0] - 0.06, ss.podAt[1] - 0.10, ss.podAt[2] - 0.10], color: C.rootLight });
  }
  // short stub stem with a tiny pod near the base front
  p.tube({
    points: [[0.12, 0.86, -0.08], [0.30, 1.02, -0.24], [0.42, 1.04, -0.34]],
    radii: [0.065, 0.055, 0.045], seg: lod ? 5 : 6, phase: 45, color: C.rootDark,
  });
  seedPod(p, {
    at: [0.46, 1.06, -0.37], rot: [62, 0, 24], scale: 0.36, lite: lod,
    mainCols: [C.rootDark, C.timber, C.brassLight, C.linen], crownCol: C.brassDark,
  });

  // broad base leaves
  const leafDefs = [
    [-0.06, 0.18, 0.08, -56, -28, 0.92, C.moss],
    [0.10, 0.18, 0.10, -54, 48, 0.88, C.root],
    [0.12, 0.18, -0.08, -58, 122, 0.86, C.mossDark],
    [-0.08, 0.18, -0.10, -56, 186, 0.88, C.rootDark],
    [-0.02, 0.20, 0.06, -70, -94, 0.78, C.mossLight],
  ];
  const leaves = lod ? leafDefs.slice(0, 4) : leafDefs;
  for (const [x, y, z, tilt, yaw, sc, col] of leaves) {
    p.extrude({
      poly: lod ? LEAF_BROAD_LITE : LEAF_BROAD, depth: lod ? 0.10 : 0.145, bevel: lod ? 0.025 : 0.05,
      at: [x, y, z], rot: [tilt, yaw, 0], scale: [sc, sc, 1], color: col,
    });
  }
  void r;
  return { part: p, solid: true };
}

// =============================================================================
// 3. giant_moss_mound — [2.5, 1.4, 2.5]
// =============================================================================
function mushroom(part, { at, h, capR, lean, capCol, lite }) {
  const top = [at[0] + lean[0], at[1] + h, at[2] + lean[1]];
  part.tube({
    points: [at, [at[0] + lean[0] * 0.45, at[1] + h * 0.55, at[2] + lean[1] * 0.45], top],
    radii: [capR * 0.24, capR * 0.18, capR * 0.16], seg: lite ? 5 : 7, phase: 45,
    color: C.linenPale,
  });
  const cap = new Part('cap');
  cap.lathe({
    profile: lite
      ? [[0, 0], [capR * 0.72, 0.03], [capR, 0.14], [capR * 0.55, 0.25], [0, 0.28]]
      : [[0, 0], [capR * 0.55, 0.02], [capR * 0.92, 0.08], [capR, 0.16], [capR * 0.72, 0.25], [capR * 0.32, 0.29], [0, 0.30]],
    seg: lite ? 8 : 10, phase: 12, scale: [1.0, 1.0, 1.0],
    color: ({ band }) => (band <= 0 ? C.linenDark : capCol),
  });
  xfPart(part, cap, { rot: [lean[1] * 26, 0, -lean[0] * 26], at: [top[0], top[1] - 0.04, top[2]] });
  // gill ring under the cap
  part.ring({
    R: capR * 0.70, seg: lite ? 8 : 10, at: [top[0], top[1] - 0.02, top[2]],
    section: [[-0.035, -0.035], [0.04, -0.02], [0.03, 0.03], [-0.03, 0.025]], color: C.linenDark,
  });
}

function buildMossMound(lod) {
  const p = new Part('giant_moss_mound');
  const r = rng(403);
  // main moss dome (lumpy)
  p.ico({
    r: 1, detail: lod ? 1 : 2, at: [0, 0.56, 0], scale: [1.16, 0.60, 1.12], floor: -0.58,
    radius: (d) => 1 + 0.09 * Math.sin(d[0] * 4 + d[2] * 3) + 0.06 * Math.cos(d[1] * 5), color: C.moss,
  });
  // layered rounded cushions
  const cushions = lod
    ? [
      [-0.62, 0.56, -0.44, 0.50, C.mossDark],
      [0.62, 0.54, 0.36, 0.48, C.mossLight],
      [0.06, 0.92, 0.34, 0.38, C.mossDark],
      [-0.28, 0.88, -0.48, 0.36, C.mossLight],
    ]
    : [
      [-0.62, 0.56, -0.44, 0.52, C.mossDark],
      [0.62, 0.54, 0.36, 0.48, C.mossLight],
      [0.06, 0.92, 0.34, 0.40, C.mossDark],
      [-0.28, 0.88, -0.48, 0.38, C.mossLight],
      [0.46, 0.84, -0.48, 0.32, C.moss],
      [-0.72, 0.50, 0.52, 0.34, C.mossDark],
      [0.20, 1.04, -0.10, 0.28, C.mossLight],
    ];
  cushions.forEach(([x, y, z, rad, col], i) => {
    p.ico({
      r: rad, detail: lod ? 0 : (i < 4 ? 1 : 0), at: [x, y, z], floor: -rad * 0.55,
      scale: [1.15, 0.68, 1.08], rot: [0, i * 37, 0], color: col,
    });
  });
  // 3 chunky mushrooms on the mound
  mushroom(p, { at: [-0.40, 0.92, -0.18], h: 0.42, capR: 0.30, lean: [0.05, 0.03], capCol: C.brassLight, lite: lod });
  mushroom(p, { at: [0.30, 0.92, 0.24], h: 0.50, capR: 0.34, lean: [-0.06, -0.04], capCol: C.orange, lite: lod });
  mushroom(p, { at: [0.44, 0.76, -0.42], h: 0.30, capR: 0.22, lean: [0.05, 0.02], capCol: C.linen, lite: lod });

  // 2 chunky bracket caps on the mound sides (pointing outward)
  const bracketPoly = [[-0.05, 0.0], [-0.30, 0.04], [-0.42, 0.20], [-0.24, 0.36], [0.0, 0.40], [0.24, 0.32], [0.36, 0.14], [0.22, 0.03], [0, 0.02]];
  const bracketLite = [[0, 0], [-0.34, 0.08], [-0.20, 0.34], [0.06, 0.40], [0.32, 0.16], [0.10, 0.02]];
  for (const [x, y, z, yaw, sc, col, lite] of lod
    ? [[0.96, 0.42, -0.44, -65, 1.10, C.brassLight, true]]
    : [
      [0.96, 0.42, -0.44, -65, 1.15, C.brassLight, false],
      [-0.74, 0.30, 0.68, 133, 0.95, C.linen, false],
    ]) {
    p.extrude({
      poly: lite ? bracketLite : bracketPoly, depth: lite ? 0.14 : 0.17, bevel: lite ? 0.03 : 0.05,
      at: [x, y, z], rot: [-76, yaw, 0], scale: [sc, sc, 1], color: col,
    });
  }

  // small fern fronds (thick serrated blades)
  const fernPoly = [
    [-0.03, 0.0], [-0.14, 0.10], [-0.08, 0.22], [-0.18, 0.36], [-0.10, 0.50],
    [-0.16, 0.66], [-0.06, 0.78], [-0.08, 0.92], [0.0, 1.08], [0.07, 0.90],
    [0.06, 0.76], [0.15, 0.64], [0.10, 0.48], [0.18, 0.34], [0.08, 0.20], [0.14, 0.09], [0.03, 0.0], [0, 0.03],
  ];
  const fernLite = [[-0.03, 0], [-0.15, 0.20], [-0.09, 0.42], [-0.14, 0.66], [0, 1.06], [0.12, 0.64], [0.09, 0.40], [0.14, 0.18], [0.03, 0], [0, 0.03]];
  const ferns = lod
    ? [
      [-0.62, 0.86, 0.20, -24, 200, 0.80, C.rootLight],
      [0.16, 1.08, -0.30, -26, 84, 0.74, C.root],
      [0.60, 0.86, 0.26, -30, -46, 0.68, C.mossLight],
    ]
    : [
      [-0.62, 0.86, 0.20, -24, 200, 0.86, C.rootLight],
      [0.16, 1.10, -0.30, -26, 84, 0.78, C.root],
      [0.60, 0.86, 0.26, -30, -46, 0.72, C.mossLight],
      [-0.34, 1.02, 0.60, -22, 148, 0.68, C.rootDark],
    ];
  for (const [x, y, z, tilt, yaw, sc, col] of ferns) {
    p.extrude({
      poly: lod ? fernLite : fernPoly, depth: lod ? 0.08 : 0.11, bevel: lod ? 0.015 : 0.03,
      at: [x, y, z], rot: [tilt - 12, yaw, 0], scale: [sc, sc, 1], color: col,
    });
  }

  // 2 stones at the base
  p.ico({
    r: 0.38, detail: lod ? 0 : 1, at: [-0.94, 0.26, -0.36], scale: [1.15, 0.72, 1.05], rot: [0, 24, 0],
    radius: (d) => 0.38 * (1 + 0.12 * Math.sin(d[0] * 4 + d[1] * 3)), color: C.stone,
  });
  p.ico({
    r: 0.28, detail: lod ? 0 : 1, at: [0.86, 0.20, 0.66], scale: [1.1, 0.68, 1.0], rot: [0, -30, 0],
    radius: (d) => 0.28 * (1 + 0.1 * Math.sin(d[0] * 5 + d[2] * 3)), color: C.stoneLight,
  });

  // little root arch over the front-left of the mound
  p.tube({
    points: lod
      ? [[-0.86, 0.10, -0.82], [-0.62, 0.84, -0.86], [-0.30, 0.44, -1.06]]
      : [[-0.92, 0.09, -0.74], [-0.84, 0.44, -0.92], [-0.62, 0.86, -0.88], [-0.42, 0.60, -1.06], [-0.24, 0.10, -1.10]],
    radii: lod ? [0.10, 0.085, 0.065] : [0.11, 0.10, 0.085, 0.07, 0.055],
    seg: lod ? 5 : 7, phase: 45, color: C.timber,
  });
  if (!lod) {
    tube2(p, [-0.86, 0.26, -0.90], [-1.02, 0.06, -0.98], 0.06, 0.035, C.timberLight, 5);
    tube2(p, [-0.30, 0.30, -1.05], [-0.14, 0.05, -1.14], 0.05, 0.03, C.timberLight, 5);
  }
  void r;
  return { part: p, solid: true };
}

// =============================================================================
// 4. giant_reed_cluster — [2.0, 3.2, 2.0]
// =============================================================================
function buildReedCluster(lod) {
  const p = new Part('giant_reed_cluster');
  const r = rng(404);
  // moss/stone base clump
  p.ico({
    r: 1, detail: lod ? 1 : 2, at: [0, 0.16, 0], scale: [0.82, 0.27, 0.80], floor: -0.09,
    radius: (d) => 1 + 0.08 * Math.sin(d[0] * 5 + d[2] * 4), color: C.mossDark,
  });
  p.ico({ r: 0.30, detail: lod ? 0 : 1, at: [-0.52, 0.13, 0.30], scale: [1.15, 0.62, 1.0], color: C.stone });
  p.ico({ r: 0.22, detail: 0, at: [0.54, 0.12, -0.34], scale: [1.1, 0.65, 1.0], color: C.stoneLight });
  p.ico({ r: 0.32, detail: lod ? 0 : 1, at: [0.26, 0.14, 0.52], scale: [1.2, 0.5, 1.0], color: C.moss });

  // 9 thick jointed reed stalks of varied heights (fixed deterministic layout)
  const stalkDefs = [
    { base: [0.04, 0.12, 0.02], top: [0.02, 2.86, 0.0], lean: 0.00 },   // 0 tallest, seed head
    { base: [0.16, 0.12, 0.10], top: [0.34, 2.70, 0.22], lean: 0.02 },  // 1 seed head
    { base: [-0.16, 0.12, 0.06], top: [-0.42, 2.56, 0.12], lean: 0.03 }, // 2 seed head
    { base: [0.10, 0.12, -0.16], top: [0.24, 2.40, -0.44], lean: 0.025 }, // 3 seed head
    { base: [-0.10, 0.12, -0.16], top: [-0.28, 2.28, -0.36], lean: 0.02 }, // 4 seed head
    { base: [0.24, 0.12, -0.04], top: [0.62, 2.18, -0.04], lean: 0.03 }, // 5 plain
    { base: [-0.26, 0.12, 0.14], top: [-0.62, 2.04, 0.34], lean: 0.028 }, // 6 plain
    { base: [0.0, 0.12, 0.22], top: [0.06, 1.92, 0.56], lean: 0.02 },   // 7 plain
    { base: [-0.04, 0.12, -0.22], top: [-0.08, 1.78, -0.52], lean: 0.018 }, // 8 plain
  ];
  const stalkCols = [C.rootDark, C.root, C.moss, C.rootLight, C.root];
  const stalkList = lod ? stalkDefs.filter((_, i) => i !== 8) : stalkDefs;
  const headIndices = lod ? [0, 1, 2, 3, 4] : [0, 1, 2, 3, 4];
  stalkList.forEach((sd, i) => {
    const [bx, by, bz] = sd.base;
    const [tx, ty, tz] = sd.top;
    const mid1 = [bx + (tx - bx) * 0.36 + sd.lean, by + (ty - by) * 0.36, bz + (tz - bz) * 0.36];
    const mid2 = [bx + (tx - bx) * 0.70 - sd.lean, by + (ty - by) * 0.70, bz + (tz - bz) * 0.70];
    const pts = lod ? [sd.base, mid2, sd.top] : [sd.base, mid1, mid2, sd.top];
    const col = stalkCols[i % stalkCols.length];
    p.tube({
      points: pts, radii: lod ? [0.085, 0.06, 0.045] : [0.095, 0.08, 0.065, 0.05],
      seg: lod ? 5 : 6, phase: 45, color: col,
    });
    // joint knuckles (short fat collar segments)
    const kn = lod ? [0.62] : [0.36, 0.70];
    for (const t of kn) {
      const kx = bx + (tx - bx) * t + (t < 0.5 ? sd.lean : -sd.lean);
      const ky = by + (ty - by) * t;
      const kz = bz + (tz - bz) * t;
      const jx = (tx - bx) * 0.04;
      const jz = (tz - bz) * 0.04;
      p.tube({
        points: [[kx - jx, ky - 0.045, kz - jz], [kx + jx, ky + 0.045, kz + jz]],
        radii: [0.095, 0.095], seg: lod ? 5 : 6, phase: 45,
        color: i % 2 ? C.brassDark : C.linenDark,
      });
    }
    // sausage-shaped seed head on the first five stalks
    if (headIndices.includes(i)) {
      const dx = tx - mid2[0]; const dy = ty - mid2[1]; const dz = tz - mid2[2];
      const dl = Math.hypot(dx, dy, dz) || 1;
      const ux = dx / dl; const uy = dy / dl; const uz = dz / dl;
      const hpts = lod
        ? [
          [tx - ux * 0.10, ty - uy * 0.10, tz - uz * 0.10],
          [tx + ux * 0.20, ty + uy * 0.20, tz + uz * 0.20],
          [tx + ux * 0.52, ty + uy * 0.52, tz + uz * 0.52],
          [tx + ux * 0.74, ty + uy * 0.74, tz + uz * 0.74],
        ]
        : [
          [tx - ux * 0.12, ty - uy * 0.12, tz - uz * 0.12],
          [tx + ux * 0.14, ty + uy * 0.14, tz + uz * 0.14],
          [tx + ux * 0.40, ty + uy * 0.40, tz + uz * 0.40],
          [tx + ux * 0.64, ty + uy * 0.64, tz + uz * 0.64],
          [tx + ux * 0.80, ty + uy * 0.80, tz + uz * 0.80],
        ];
      const hrad = lod ? [0.085, 0.17, 0.18, 0.10] : [0.08, 0.16, 0.20, 0.165, 0.07];
      p.tube({
        points: hpts, radii: hrad, seg: lod ? 8 : 10, phase: 45,
        color: ({ span }) => [C.timber, C.timberLight, C.linen, C.brassLight][Math.min(span, 3)],
      });
      // linen tuft tip
      const tip = hpts[hpts.length - 1];
      const t0 = [tip[0] + ux * 0.02, tip[1] + uy * 0.02, tip[2] + uz * 0.02];
      p.ico({ r: 0.10, detail: lod ? 0 : 1, at: [t0[0] + ux * 0.08, t0[1] + uy * 0.08, t0[2] + uz * 0.08], scale: [1, 1.35, 1], color: C.linenPale });
      p.ico({ r: 0.075, detail: 0, at: [t0[0] + ux * 0.17 + 0.05, t0[1] + uy * 0.17, t0[2] + uz * 0.17 - 0.03], color: C.linen });
      if (!lod) p.ico({ r: 0.065, detail: 0, at: [t0[0] + ux * 0.15 - 0.05, t0[1] + uy * 0.15 + 0.03, t0[2] + uz * 0.15 + 0.04], color: C.brassLight });
    }
  });

  // long thick strap leaves arching outward
  const strapPoly = [
    [-0.09, 0.0], [-0.13, 0.22], [-0.10, 0.52], [-0.05, 0.82], [0.0, 1.02], [0.04, 0.80], [0.09, 0.52], [0.12, 0.22], [0.08, 0.0], [0, 0.04],
  ];
  const strapLite = [[-0.10, 0], [-0.14, 0.32], [-0.06, 0.72], [0, 1.02], [0.08, 0.70], [0.13, 0.30], [0.09, 0], [0, 0.04]];
  const strapDefs = [
    [-0.08, 0.16, 0.04, -42, -30, 1.42, C.moss],
    [0.10, 0.16, 0.02, -40, 46, 1.34, C.root],
    [0.04, 0.16, -0.08, -44, 118, 1.28, C.rootLight],
    [-0.06, 0.16, -0.10, -42, 190, 1.26, C.mossLight],
    [0.0, 0.16, 0.10, -46, -104, 1.20, C.rootDark],
    [0.14, 0.16, 0.06, -52, 82, 1.08, C.moss],
    [-0.12, 0.16, 0.0, -54, -152, 1.04, C.root],
    [0.02, 0.16, 0.12, -58, 10, 0.96, C.rootDark],
  ];
  const straps = lod ? strapDefs.slice(0, 6) : strapDefs;
  for (const [x, y, z, tilt, yaw, sc, col] of straps) {
    p.extrude({
      poly: lod ? strapLite : strapPoly, depth: lod ? 0.08 : 0.105, bevel: lod ? 0.02 : 0.03,
      at: [x, y, z], rot: [tilt, yaw, 0], scale: [sc, sc, 1], color: col,
    });
  }
  // short base/sheath blades
  for (let i = 0; i < (lod ? 2 : 3); i += 1) {
    const a = i * 137 + 40;
    tube2(p,
      [Math.cos(a * DEG) * 0.16, 0.16, Math.sin(a * DEG) * 0.16],
      [Math.cos(a * DEG) * 0.48, 0.62 + i * 0.06, Math.sin(a * DEG) * 0.48],
      0.075, 0.02, i % 2 ? C.mossLight : C.rootLight, lod ? 4 : 5);
  }
  void r;
  return { part: p, solid: true };
}

// =============================================================================
// build harness
// =============================================================================
const THEME_META = {
  wave: 3,
  lane: 'W3-F',
  theme: 'wild',
  tags: ['super_nature', 'wild', 'flora'],
};

const ASSETS = [
  {
    name: 'giant_thistle', target: [1.8, 2.5, 1.8], parts: buildThistle,
    meta: { ...THEME_META, aether_use: 'Giant spiny thistle with winged stem ridges and three round muted hex-magenta spiky flower heads.' },
  },
  {
    name: 'giant_seed_head', target: [1.6, 3.0, 1.6], parts: buildSeedHead,
    meta: { ...THEME_META, aether_use: 'Three-metre seed-head plant with a crown-ridged pod cap, open pores with chunky seed balls and curling side pods.' },
  },
  {
    name: 'giant_moss_mound', target: [2.5, 1.4, 2.5], parts: buildMossMound,
    meta: { ...THEME_META, aether_use: 'Wide layered moss mound with chunky mushrooms, bracket caps, fern fronds, stones and a little root arch.' },
  },
  {
    name: 'giant_reed_cluster', target: [2.0, 3.2, 2.0], parts: buildReedCluster,
    meta: { ...THEME_META, aether_use: 'Tall cluster of jointed reeds with five sausage-shaped seed heads, linen tuft tips and thick strap leaves.' },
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
  const p0 = [def.parts(0).part];
  const p1 = [def.parts(1).part];
  fitParts([...p0, ...p1], def.target);
  writeProp(raw0, def.name, p0);
  writeProp(raw1, def.name, p1);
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
    solid: def.solid ?? true,
    tris_lod0: s0.tris,
    tris_lod1: s1.tris,
    ...def.meta,
  };
  fs.writeFileSync(path.join(outDir, `${def.name}.json`), JSON.stringify(sidecar, null, 2) + '\n');
  console.log(`${def.name}: lod0=${s0.tris} lod1=${s1.tris} (${(s1.tris / s0.tris * 100).toFixed(1)}%) size=${s0.size.map((v) => v.toFixed(2)).join('x')} min_y=${s0.min[1].toFixed(3)}`);
}

for (const def of ASSETS) buildAsset(def);
