// build_wave3_flora_a1.mjs — Wave 3 lane W3-E: oversized super-nature flora (giant_flora_a1).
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
const FOLDER = 'giant_flora_a1';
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
  throat: mixHex('#E8782E', '#D9C9A8', 0.48),
  red: mixHex('#D94B3D', '#D9C9A8', 0.28),
  magenta: mixHex('#D94AA8', '#D9C9A8', 0.18),
  magentaLight: mixHex('#D94AA8', '#D9C9A8', 0.44),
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
/** Transform all triangles of src (same rotation order as props.mjs) and append to dst. */
function xfPart(dst, src, { rot = [0, 0, 0], at = [0, 0, 0], scale = [1, 1, 1] } = {}) {
  for (const t of src.tris) {
    dst.tris.push({ v: t.v.map((p) => rotPt(p, rot, at, scale)), c: t.c });
  }
  return dst;
}
function mergePart(dst, src) {
  dst.tris.push(...src.tris);
  return dst;
}
/** Uniformly-per-axis fit the authored bounds to the brief target; ground min_y=0 and centre X/Z. */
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

// Broad chunky leaf polygon (base at y=0, pointing +Y).
const LEAF_BROAD = [
  [-0.16, 0.0], [-0.30, 0.18], [-0.38, 0.48], [-0.28, 0.82], [-0.10, 1.02],
  [0.02, 1.14], [0.14, 1.0], [0.31, 0.80], [0.38, 0.48], [0.28, 0.16], [0.14, 0.0], [0, 0.06],
];
const LEAF_BROAD_LITE = [
  [-0.16, 0.0], [-0.36, 0.42], [-0.20, 0.86], [0.02, 1.14], [0.24, 0.82], [0.36, 0.40], [0.14, 0.0], [0, 0.06],
];

// =============================================================================
// 1. giant_pitcher_plant — [2.2, 3.0, 2.2]
// =============================================================================
function surfaceVein(p, pts, rads, angDeg, frac, radius, color, seg) {
  const a = angDeg * DEG;
  const dir = [Math.cos(a), 0, Math.sin(a)];
  const vp = pts.map((pt, i) => [pt[0] + dir[0] * rads[i] * frac, pt[1], pt[2] + dir[2] * rads[i] * frac]);
  p.tube({ points: vp, radii: radius, seg, phase: 45, color });
}

function paddedPitcher(p, { pts, rads, seg, hoodAt, hoodRot, hoodScale, rimSeg, lite, colors, veinAngles }) {
  p.tube({ points: pts, radii: rads, seg, phase: 0, color: ({ span }) => colors[Math.min(span, colors.length - 1)] });
  const mouth = pts[pts.length - 1];
  const prev = pts[pts.length - 2];
  const dir = [mouth[0] - prev[0], mouth[1] - prev[1], mouth[2] - prev[2]];
  const tiltX = -Math.atan2(dir[2], Math.hypot(dir[0], dir[1]) || 1) / DEG;
  const tiltZ = Math.atan2(dir[0], dir[1] || 1) / DEG;
  const rimR = rads[rads.length - 1] * 0.94;
  const section = lite
    ? [[-0.07, -0.07], [0.07, -0.07], [0.09, 0.05], [-0.05, 0.09]]
    : [[-0.08, -0.08], [0.04, -0.10], [0.12, 0.0], [0.08, 0.08], [-0.04, 0.10], [-0.12, 0.0]];
  p.ring({
    R: rimR, seg: rimSeg, at: [mouth[0], mouth[1] + 0.01, mouth[2]], rot: [tiltX, 0, tiltZ],
    section, color: C.moss,
  });
  // dark mouth depression (closed disc) + orange inner lip hint
  p.ico({
    r: rimR * 0.74, detail: lite ? 0 : 1, at: [mouth[0] - dir[0] * 0.02, mouth[1] - 0.015, mouth[2] - dir[2] * 0.02],
    scale: [1, 0.22, 1], rot: [tiltX, 0, tiltZ], color: C.deep,
  });
  // overhanging hood lid (thick extruded teardrop, drooping toward -Z)
  const hoodPoly = lite
    ? [[-0.24, -0.26], [-0.30, 0.10], [0, 0.42], [0.30, 0.10], [0.24, -0.26], [0, -0.32]]
    : [[-0.26, -0.28], [-0.32, 0.02], [-0.20, 0.30], [-0.07, 0.42], [0.07, 0.42], [0.20, 0.30], [0.32, 0.02], [0.26, -0.28], [0, -0.34]];
  const hood = new Part('hood');
  hood.extrude({ poly: hoodPoly, depth: lite ? 0.11 : 0.16, bevel: lite ? 0.03 : 0.055, color: C.root });
  xfPart(p, hood, { rot: hoodRot, at: hoodAt, scale: hoodScale });
  if (!lite) {
    // hood ridge bump
    p.ico({ r: 0.10, detail: 0, at: [hoodAt[0], hoodAt[1] + 0.10, hoodAt[2] + 0.12], scale: [1.6, 0.7, 0.8], color: C.mossLight });
  }
  if (veinAngles && veinAngles.length) {
    for (const [ang, col, frac] of veinAngles) {
      surfaceVein(p, pts, rads, ang, frac, lite ? 0.035 : 0.05, col, lite ? 4 : 5);
    }
  }
}

function buildPitcherPlant(lod) {
  const p = new Part('giant_pitcher_plant');
  // mossy root base mound
  p.ico({
    r: 1, detail: lod ? 1 : 2, at: [0, 0.16, 0.02], scale: [1.05, 0.32, 1.02], floor: -0.10,
    radius: (d) => 1 + 0.06 * Math.sin(d[0] * 5 + d[2] * 4), color: C.moss,
  });
  p.ico({ r: 0.42, detail: lod ? 0 : 1, at: [-0.52, 0.12, 0.42], scale: [1.2, 0.5, 1.0], color: C.mossDark });
  p.ico({ r: 0.34, detail: 0, at: [0.56, 0.11, -0.46], scale: [1.1, 0.55, 1.0], color: C.mossDark });
  // root buttresses flaring from base
  const rootDefs = [
    [[-0.05, 0.52, 0.05], [-0.42, 0.28, 0.22], [-0.78, 0.10, 0.34]],
    [[0.18, 0.50, -0.10], [0.50, 0.26, -0.34], [0.82, 0.09, -0.50]],
    [[-0.12, 0.48, -0.12], [-0.34, 0.24, -0.44], [-0.50, 0.09, -0.74]],
    [[0.52, 0.40, 0.16], [0.74, 0.22, 0.42], [0.86, 0.09, 0.66]],
  ];
  const roots = lod ? rootDefs.slice(0, 2) : rootDefs;
  for (const pts of roots) {
    p.tube({ points: pts, radii: [0.14, 0.10, 0.055], seg: lod ? 4 : 6, phase: 45, color: C.mossDark });
  }

  // ---- tall pitcher (~2.8 m body, hood to ~3 m) ----
  const tall = {
    pts: [[-0.12, 0.10, 0.08], [-0.02, 0.82, -0.04], [0.02, 1.52, -0.02], [-0.06, 2.08, 0.04], [-0.20, 2.48, -0.02], [-0.32, 2.72, -0.14]],
    rads: [0.46, 0.61, 0.50, 0.35, 0.32, 0.45],
  };
  paddedPitcher(p, {
    ...tall, seg: lod ? 10 : 12, rimSeg: lod ? 12 : 14, lite: lod,
    colors: [C.mossDark, C.root, C.moss, C.orange, C.rootLight],
    hoodAt: [-0.32, 2.86, -0.04], hoodRot: [-102, 0, -10], hoodScale: [1.0, 1.0, 1.0],
    veinAngles: lod ? [[186, C.red, 0.98]] : [[186, C.red, 0.98], [150, C.orange, 0.99], [222, C.red, 0.98], [174, C.orange, 0.72]],
  });

  // ---- lower side pitcher, leaning out to +X ----
  const side = {
    pts: [[0.40, 0.12, 0.10], [0.62, 0.68, 0.06], [0.75, 1.18, -0.02], [0.82, 1.54, -0.10], [0.85, 1.70, -0.16]],
    rads: [0.27, 0.38, 0.30, 0.24, 0.32],
  };
  paddedPitcher(p, {
    ...side, seg: lod ? 8 : 10, rimSeg: lod ? 10 : 12, lite: lod,
    colors: [C.moss, C.rootLight, C.root, C.red],
    hoodAt: [0.84, 1.83, -0.06], hoodRot: [-96, 12, -8], hoodScale: [0.72, 0.72, 0.72],
    veinAngles: lod ? null : [[20, C.orange, 0.98], [160, C.red, 0.98], [280, C.orange, 0.98]],
  });

  // ---- 4 broad base leaves ----
  const leaves = [
    [-0.12, 0.20, 0.10, -54, -22, 1.32, C.mossLight],
    [0.10, 0.20, 0.16, -52, 128, 1.26, C.root],
    [0.02, 0.20, -0.10, -58, 208, 1.30, C.moss],
    [0.14, 0.20, -0.06, -56, 62, 1.20, C.rootDark],
  ];
  for (const [x, y, z, tilt, yaw, sc, col] of leaves) {
    p.extrude({
      poly: lod ? LEAF_BROAD_LITE : LEAF_BROAD, depth: lod ? 0.10 : 0.15, bevel: lod ? 0.025 : 0.055,
      at: [x, y, z], rot: [tilt, yaw, 0], scale: [sc, sc, 1], color: col,
    });
  }

  // ---- one curled tendril ----
  const tendrilPts = lod
    ? [[0.70, 0.20, 0.44], [0.92, 0.50, 0.58], [0.98, 0.78, 0.40], [0.82, 0.82, 0.24]]
    : [[0.70, 0.20, 0.44], [0.86, 0.38, 0.56], [0.98, 0.58, 0.54], [0.99, 0.76, 0.40], [0.90, 0.86, 0.26], [0.80, 0.80, 0.22], [0.78, 0.70, 0.28]];
  p.tube({
    points: tendrilPts, radii: lod ? [0.06, 0.05, 0.035, 0.02] : [0.065, 0.058, 0.048, 0.038, 0.03, 0.022, 0.016],
    seg: lod ? 4 : 6, phase: 45, color: C.rootLight,
  });
  p.ico({ r: lod ? 0.075 : 0.085, detail: 0, at: tendrilPts[tendrilPts.length - 1], color: C.orange });

  return { part: p, solid: true };
}

// =============================================================================
// 2. giant_dandelion — [2.0, 2.4, 2.0]
// =============================================================================
function buildDandelion(lod) {
  const p = new Part('giant_dandelion');
  const r = rng(302);
  // moss clump base
  p.ico({
    r: 1, detail: lod ? 1 : 2, at: [0, 0.15, 0], scale: [0.92, 0.28, 0.88], floor: -0.08,
    radius: (d) => 1 + 0.08 * Math.sin(d[0] * 4 + d[2] * 5), color: C.mossDark,
  });
  if (!lod) {
    p.ico({ r: 0.34, detail: 1, at: [0.62, 0.10, -0.30], scale: [1.1, 0.5, 1.0], color: C.moss });
    p.ico({ r: 0.28, detail: 0, at: [-0.58, 0.09, 0.36], scale: [1.2, 0.5, 1.0], color: C.mossLight });
  } else {
    p.ico({ r: 0.34, detail: 0, at: [0.62, 0.10, -0.30], scale: [1.1, 0.5, 1.0], color: C.moss });
  }

  // slightly leaning thick stem
  const stemPts = lod
    ? [[0.0, 0.10, 0.0], [0.14, 1.05, 0.03], [0.26, 1.94, 0.07]]
    : [[0.0, 0.10, 0.0], [0.02, 0.56, -0.02], [0.12, 1.12, 0.02], [0.21, 1.58, 0.06], [0.27, 1.94, 0.07]];
  p.tube({
    points: stemPts, radii: lod ? [0.16, 0.12, 0.085] : [0.17, 0.155, 0.135, 0.115, 0.09],
    seg: lod ? 8 : 10, phase: 45,
    color: ({ span }) => (span === 0 ? C.mossDark : span >= stemPts.length - 2 ? C.rootLight : C.root),
  });

  // seed-head ball (~0.9 m) centered at top of stem
  const ball = [0.29, 1.95, 0.08];
  const ballR = 0.45;
  p.ico({
    r: ballR * 0.78, detail: lod ? 1 : 2, at: ball, scale: [0.98, 0.96, 0.98],
    radius: (d) => ballR * 0.78 * (1 + 0.04 * Math.sin(d[0] * 7 + d[1] * 5)), color: C.mossDark,
  });
  // chunky closed seed-tuft puffs on the ball (golden-angle spiral)
  const N = lod ? 18 : 34;
  const puffCols = [C.linen, C.brassLight, C.linenPale, C.rootLight, C.brass];
  for (let i = 0; i < N; i += 1) {
    const t = (i + 0.5) / N;
    const y = 1 - 2 * t;
    const rad = Math.sqrt(Math.max(0, 1 - y * y));
    const a = i * 2.399963;
    const dir = [Math.cos(a) * rad, y, Math.sin(a) * rad];
    const pr = lod ? 0.155 : 0.135 + (i % 3) * 0.012;
    const dist = ballR - pr * 0.78;
    const col = puffCols[i % puffCols.length];
    p.ico({
      r: pr, detail: lod ? (i % 6 === 0 ? 1 : 0) : (i % 5 === 0 ? 1 : 0),
      at: [ball[0] + dir[0] * dist, ball[1] + dir[1] * dist, ball[2] + dir[2] * dist],
      scale: [1.0, 1.0, 1.0], color: col,
    });
  }
  // 2-3 attached seed tufts on short stalk tips around the head
  const tuftDefs = [
    { base: [0.66, 2.20, 0.10], tip: [0.92, 2.42, 0.14], col: C.linenPale },
    { base: [0.05, 2.30, -0.10], tip: [-0.18, 2.55, -0.16], col: C.linen },
    { base: [0.42, 1.68, 0.36], tip: [0.52, 1.44, 0.55], col: C.brassLight },
  ];
  const tufts = tuftDefs;
  for (const td of tufts) {
    p.tube({
      points: [td.base, [(td.base[0] + td.tip[0]) / 2 + 0.02, (td.base[1] + td.tip[1]) / 2, (td.base[2] + td.tip[2]) / 2], td.tip],
      radii: [0.045, 0.035, 0.025], seg: lod ? 4 : 5, phase: 45, color: C.rootLight,
    });
    p.ico({ r: lod ? 0.14 : 0.16, detail: lod ? 0 : 1, at: td.tip, scale: [1.0, 0.86, 1.0], color: td.col });
    p.ico({ r: 0.085, detail: 0, at: [td.tip[0] + 0.09, td.tip[1] + 0.09, td.tip[2] - 0.02], color: td.col });
  }
  // sepals / bracts under the head
  const bractN = lod ? 3 : 5;
  for (let i = 0; i < bractN; i += 1) {
    const a = (i / bractN) * Math.PI * 2 + 0.4;
    const bx = ball[0] + Math.cos(a) * 0.20;
    const bz = ball[2] + Math.sin(a) * 0.20;
    p.tube({
      points: [[bx, 1.58, bz], [bx + Math.cos(a) * 0.20, 1.50, bz + Math.sin(a) * 0.20]],
      radii: [0.075, 0.035], seg: lod ? 4 : 5, phase: 45, color: C.moss,
    });
  }

  // jagged basal leaf rosette (thick closed extruded leaves)
  const jag = [
    [-0.10, 0.0], [-0.26, 0.14], [-0.34, 0.36], [-0.24, 0.44], [-0.30, 0.68],
    [-0.14, 0.70], [-0.10, 0.92], [0.0, 1.06], [0.08, 0.92], [0.14, 0.70],
    [0.30, 0.68], [0.24, 0.44], [0.34, 0.36], [0.26, 0.14], [0.10, 0.0], [0, 0.05],
  ];
  const jagLite = [
    [-0.10, 0.0], [-0.33, 0.30], [-0.28, 0.62], [-0.10, 0.86], [0.0, 1.06],
    [0.10, 0.86], [0.28, 0.62], [0.33, 0.30], [0.10, 0.0], [0, 0.05],
  ];
  const leafDefs = [
    [-0.10, 0.24, 0.06, -58, -30, 0.98, C.moss],
    [0.08, 0.24, 0.10, -56, 40, 0.92, C.root],
    [0.14, 0.24, -0.08, -60, 110, 0.90, C.mossDark],
    [-0.04, 0.24, -0.12, -58, 175, 0.94, C.rootDark],
    [-0.02, 0.25, 0.12, -62, -105, 0.84, C.mossLight],
    [0.04, 0.25, 0.02, -64, 80, 0.76, C.rootLight],
    [-0.12, 0.25, -0.02, -65, -160, 0.74, C.moss],
  ];
  const leaves = lod ? leafDefs.slice(0, 5) : leafDefs;
  for (const [x, y, z, tilt, yaw, sc, col] of leaves) {
    p.extrude({
      poly: lod ? jagLite : jag, depth: lod ? 0.09 : 0.13, bevel: lod ? 0.02 : 0.045,
      at: [x, y, z], rot: [tilt, yaw, 0], scale: [sc, sc, 1], color: col,
    });
  }
  void r;
  return { part: p, solid: true };
}

// =============================================================================
// 3. giant_orchid — [2.4, 3.0, 2.2]
// =============================================================================
function buildBloom(part, { at, rot, size, petals = 5, lite = false }) {
  const b = new Part('bloom');
  const poly = lite
    ? [[-0.09, 0.02], [-0.19, 0.22], [-0.12, 0.50], [0.0, 0.66], [0.13, 0.48], [0.18, 0.20], [0.08, 0.02]]
    : [[-0.08, 0.02], [-0.16, 0.14], [-0.20, 0.34], [-0.14, 0.54], [-0.02, 0.66], [0.09, 0.58], [0.18, 0.38], [0.17, 0.16], [0.07, 0.02], [0, 0.0]];
  for (let k = 0; k < petals; k += 1) {
    const ang = -90 + (k * 360) / petals + 36; // start offset so one petal points up-ish
    const col = k % 2 ? C.magenta : C.magentaLight;
    b.extrude({
      poly, depth: lite ? 0.06 : 0.10, bevel: lite ? 0.015 : 0.04,
      at: [0, 0, -0.01], rot: [-16, 0, ang], scale: [1.0, 1.0, 1.0], color: col,
    });
  }
  // lip petal (lower, brass/linen accent)
  const lipPoly = lite
    ? [[-0.07, 0.0], [-0.10, 0.20], [0, 0.36], [0.10, 0.20], [0.07, 0.0], [0, 0.03]]
    : [[-0.06, 0.0], [-0.13, 0.12], [-0.11, 0.30], [0, 0.40], [0.11, 0.30], [0.13, 0.12], [0.06, 0.0], [0, 0.03]];
  b.extrude({
    poly: lipPoly, depth: lite ? 0.07 : 0.11, bevel: lite ? 0.02 : 0.04,
    at: [0, 0, -0.06], rot: [-26, 0, 90], color: C.brassLight,
  });
  // orange throat
  b.ico({ r: 0.155, detail: lite ? 0 : 1, at: [0, 0, -0.10], scale: [1.0, 1.0, 0.72], color: C.throat });
  b.ico({ r: 0.075, detail: 0, at: [0, 0, -0.16], scale: [1.0, 1.0, 0.6], color: C.orange });
  xfPart(part, b, { rot, at, scale: [size, size, size] });
}

function buildOrchid(lod) {
  const p = new Part('giant_orchid');
  // moss mound base
  p.ico({
    r: 1, detail: lod ? 1 : 2, at: [0, 0.17, 0], scale: [0.95, 0.32, 0.86], floor: -0.10,
    radius: (d) => 1 + 0.06 * Math.sin(d[0] * 5 + d[2] * 3), color: C.mossDark,
  });
  p.ico({ r: 0.36, detail: lod ? 0 : 1, at: [-0.62, 0.12, 0.30], scale: [1.15, 0.5, 1.0], color: C.moss });

  // arching thick stem
  const stemPts = lod
    ? [[0.0, 0.10, 0.02], [-0.06, 1.10, -0.02], [0.02, 2.06, -0.06], [0.36, 2.58, 0.0], [0.78, 2.78, 0.09], [0.98, 2.70, 0.13]]
    : [[0.0, 0.10, 0.02], [-0.04, 0.72, 0.0], [-0.10, 1.42, -0.04], [0.01, 2.04, -0.06], [0.28, 2.52, 0.0], [0.64, 2.80, 0.08], [0.90, 2.76, 0.12], [1.02, 2.66, 0.14]];
  p.tube({
    points: stemPts,
    radii: lod ? [0.16, 0.14, 0.11, 0.09, 0.075, 0.055] : [0.165, 0.15, 0.135, 0.12, 0.105, 0.09, 0.072, 0.055],
    seg: lod ? 8 : 10, phase: 45,
    color: ({ span }) => (span === 0 ? C.mossDark : span < 2 ? C.rootDark : span < 4 ? C.root : C.rootLight),
  });

  // 4 big chunky blooms along the upper arch
  const blooms = [
    { at: [-0.16, 1.46, -0.20], rot: [-4, 24, 0], size: 0.78 },
    { at: [0.06, 2.02, -0.26], rot: [-6, -10, 0], size: 0.86 },
    { at: [0.44, 2.48, -0.18], rot: [-10, -34, 8], size: 0.80 },
    { at: [0.64, 2.36, 0.28], rot: [-4, -128, -10], size: 0.68 },
  ];
  for (let i = 0; i < blooms.length; i += 1) {
    const bl = blooms[i];
    if (lod && i === 3) continue;
    buildBloom(p, { ...bl, lite: lod, petals: 5 });
    // short stalk anchor joining bloom back to main stem
    tube2(p, [bl.at[0], bl.at[1] + (i === 0 ? -0.02 : 0.0), bl.at[2] + 0.10], bl.at, 0.055, 0.045, C.rootDark, lod ? 4 : 6);
  }
  // closed bud at the arching tip
  const bud = new Part('bud');
  bud.lathe({
    profile: lod
      ? [[0, 0], [0.14, 0.12], [0.17, 0.34], [0.08, 0.52], [0, 0.58]]
      : [[0, 0], [0.10, 0.07], [0.17, 0.24], [0.16, 0.42], [0.09, 0.55], [0, 0.62]],
    seg: lod ? 6 : 10, phase: 15,
    color: ({ band }) => (band <= 1 ? C.magenta : C.magentaLight),
  });
  xfPart(p, bud, { rot: [0, 0, -72], at: [0.96, 2.60, 0.13] });
  if (!lod) {
    for (let k = 0; k < 2; k += 1) {
      p.ico({ r: 0.09, detail: 0, at: [0.98, 2.62 + k * 0.06, 0.13 + (k ? 0.07 : -0.06)], color: C.brass });
    }
  }

  // 2 thick base leaves
  const baseLeaves = [
    [-0.10, 0.20, 0.06, -48, 150, 1.0, C.moss],
    [0.10, 0.20, -0.04, -50, 215, 0.94, C.root],
  ];
  for (const [x, y, z, tilt, yaw, sc, col] of baseLeaves) {
    p.extrude({
      poly: lod ? LEAF_BROAD_LITE : LEAF_BROAD, depth: lod ? 0.12 : 0.17, bevel: lod ? 0.03 : 0.06,
      at: [x, y, z], rot: [tilt, yaw, 0], scale: [sc, sc, 1], color: col,
    });
  }
  return { part: p, solid: true };
}

// =============================================================================
// 4. giant_bulb — [2.2, 2.2, 2.2]
// =============================================================================
function buildBulb(lod) {
  const p = new Part('giant_bulb');
  const r = rng(304);
  // low soil/moss bed under the bulb
  p.ico({
    r: 1, detail: lod ? 1 : 2, at: [0, 0.09, 0], scale: [0.86, 0.18, 0.84], floor: -0.06,
    radius: (d) => 1 + 0.07 * Math.sin(d[0] * 5 + d[2] * 4), color: C.mossDark,
  });
  // half-buried layered bulb (linen / aged brass papery skin bands)
  p.lathe({
    profile: lod
      ? [[0.44, 0.02], [0.60, 0.16], [0.58, 0.46], [0.42, 0.80], [0.20, 1.04], [0, 1.14]]
      : [[0.44, 0.02], [0.58, 0.10], [0.62, 0.30], [0.56, 0.56], [0.44, 0.80], [0.28, 1.02], [0.12, 1.14], [0, 1.17]],
    seg: lod ? 12 : 14, phase: 12,
    color: ({ band }) => (band <= 1 ? C.brass : band <= 3 ? C.linen : band <= 4 ? C.brassLight : C.linenDark),
  });
  // papery skin bands wrapping the bulb (slim raised ridges, not plates)
  const bands = lod
    ? [[0.22, 0.60], [0.52, 0.57], [0.82, 0.42]]
    : [[0.22, 0.60], [0.46, 0.575], [0.68, 0.50], [0.88, 0.38]];
  bands.forEach(([y, R], i) => {
    p.ring({
      R, seg: lod ? 12 : 14, at: [0, y, 0], rot: [0, i * 17, 0],
      section: [[-0.028, -0.05], [0.032, -0.035], [0.05, 0.025], [-0.02, 0.048]],
      color: i % 2 ? C.linenDark : C.brassDark,
    });
  });
  // root-green neck collar knitting the shoots into the bulb crown
  p.ring({
    R: 0.21, seg: lod ? 10 : 12, at: [0, 1.05, 0],
    section: [[-0.05, -0.045], [0.05, -0.03], [0.07, 0.04], [-0.04, 0.05]], color: C.moss,
  });
  // bulblet at the side
  p.ico({ r: lod ? 0.20 : 0.23, detail: lod ? 0 : 1, at: [0.64, 0.30, -0.18], scale: [1.0, 1.1, 1.0], color: C.linen });

  // 3 thick curling shoot leaves rising to ~2.2 m
  const shoots = [
    {
      pts: [[0.04, 1.02, 0.0], [0.08, 1.42, -0.04], [0.03, 1.82, -0.10], [-0.10, 2.12, -0.12], [-0.30, 2.24, -0.06], [-0.46, 2.14, 0.03], [-0.50, 1.98, 0.08]],
      rads: [0.195, 0.165, 0.135, 0.105, 0.08, 0.06, 0.036],
    },
    {
      pts: [[0.18, 0.92, 0.10], [0.42, 1.26, 0.18], [0.68, 1.52, 0.22], [0.90, 1.60, 0.16], [1.02, 1.48, 0.08], [1.03, 1.32, 0.05]],
      rads: [0.185, 0.155, 0.125, 0.095, 0.068, 0.036],
    },
    {
      pts: [[-0.14, 0.96, -0.08], [-0.36, 1.22, -0.18], [-0.58, 1.40, -0.26], [-0.78, 1.38, -0.30], [-0.88, 1.24, -0.28]],
      rads: [0.17, 0.145, 0.11, 0.075, 0.036],
    },
  ];
  for (const sh of shoots) {
    const pts = lod ? sh.pts.filter((_, i) => i !== 1 && i !== 4) : sh.pts;
    const rads = lod ? pts.map((_, i) => sh.rads[Math.min(sh.rads.length - 1, Math.round(i * (sh.rads.length - 1) / (pts.length - 1)))]) : sh.rads;
    p.tube({
      points: pts, radii: rads, seg: lod ? 8 : 10, phase: 45,
      color: ({ span }) => (span < 2 ? C.rootDark : span < pts.length - 2 ? C.root : C.rootLight),
    });
  }

  // exposed chunky root toes at the base
  const rootN = lod ? 5 : 8;
  for (let i = 0; i < rootN; i += 1) {
    const a = (i / rootN) * Math.PI * 2 + 0.25 + r() * 0.1;
    const ca = Math.cos(a); const sa = Math.sin(a);
    const r0 = 0.44; const r1 = 0.66 + (i % 2) * 0.08; const r2 = 0.86 + (i % 3) * 0.06;
    p.tube({
      points: [
        [ca * r0, 0.36, sa * r0],
        [ca * r1, 0.22, sa * r1],
        [ca * r2, 0.085, sa * r2],
      ],
      radii: [0.12, 0.095, 0.05], seg: lod ? 5 : 6, phase: 45,
      color: i % 3 === 0 ? C.linenDark : i % 3 === 1 ? C.timberLight : C.brassDark,
    });
  }

  // 2 moss/stone lumps
  p.ico({ r: 0.36, detail: lod ? 0 : 1, at: [-0.74, 0.16, 0.34], scale: [1.15, 0.62, 1.0], color: C.moss });
  p.ico({
    r: 0.30, detail: lod ? 0 : 1, at: [0.52, 0.14, 0.62], scale: [1.1, 0.68, 0.95],
    radius: (d) => 0.30 * (1 + 0.12 * Math.sin(d[0] * 4 + d[1] * 3)), color: C.stone,
  });
  if (!lod) {
    // small ground shoots poking up beside the bulb
    tube2(p, [-0.26, 0.22, 0.52], [-0.34, 0.52, 0.62], 0.05, 0.02, C.rootLight, 5);
    tube2(p, [0.30, 0.20, -0.54], [0.42, 0.46, -0.66], 0.045, 0.018, C.root, 5);
  }
  return { part: p, solid: true };
}

// =============================================================================
// build harness
// =============================================================================
const THEME_META = {
  wave: 3,
  lane: 'W3-E',
  theme: 'wild',
  tags: ['super_nature', 'wild', 'flora'],
};

const ASSETS = [
  {
    name: 'giant_pitcher_plant', target: [2.2, 3.0, 2.2], parts: buildPitcherPlant,
    meta: { ...THEME_META, aether_use: 'Oversized super-nature pitcher plant cluster with a tall veined pitcher, side pitcher and overhanging hoods.' },
  },
  {
    name: 'giant_dandelion', target: [2.0, 2.4, 2.0], parts: buildDandelion,
    meta: { ...THEME_META, aether_use: 'Giant dandelion with a chunky linen seed-head ball, drifting tuft tips and jagged basal leaves.' },
  },
  {
    name: 'giant_orchid', target: [2.4, 3.0, 2.2], parts: buildOrchid,
    meta: { ...THEME_META, aether_use: 'Three-metre arching orchid with chunky muted hex-magenta blooms, orange throats and a closed bud.' },
  },
  {
    name: 'giant_bulb', target: [2.2, 2.2, 2.2], parts: buildBulb,
    meta: { ...THEME_META, aether_use: 'Half-buried layered giant bulb with curling root-green shoot leaves and chunky root toes.' },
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
