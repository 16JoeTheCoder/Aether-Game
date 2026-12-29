// build_wave1_archon.mjs — deterministic generator for Wave 1 Lane W1-G (lair_archon, boss RIFT_ARCHON).
// 7 floor assets, authored LOD0 + authored LOD1, packed through lod.mjs (-noq -kn -km -si 1.0).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds, DEG } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');
const REPO = path.resolve(PIPE, '../../..');
const FOLDER = 'lair_archon';
const RAW = path.join(REPO, '_work/generated_assets', FOLDER, 'raw');
const OUT = path.join(REPO, 'aether/assets/models/generated', FOLDER);

// Family palette: stone / teal-gray / brass / linen, storm-cyan glow accent.
const C = {
  stone: '#8A8172',
  stoneDark: '#6E675C',
  stoneDeep: '#57524A',
  stoneLight: '#A39A8A',
  teal: '#395463',
  tealDark: '#2C424F',
  tealLight: '#4E6C7C',
  brass: '#B68B46',
  brassDark: '#8A6A3E',
  brassLight: '#C9A35C',
  linen: '#D9C9A8',
  linenDark: '#BCAE90',
  linenLight: '#E4D6B8',
  cyan: '#6FCCEE',
  cyanDeep: '#4F9FC4',
  cyanPale: '#98D8EE',
};

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------
const box = (p, size, at, bevel, color, rot = [0, 0, 0]) => p.box({ size, at, bevel, color, rot });

function ringRect(dr, dy) {
  return [[-dr, -dy], [dr, -dy], [dr, dy], [-dr, dy]];
}

function chamferSec(dr, dy, c) {
  return [[-dr, -dy], [dr - c, -dy], [dr, -dy + c], [dr, dy - c], [dr - c, dy], [-dr + c, dy], [-dr, dy - c], [-dr, -dy + c]];
}

function octPts(r, phaseDeg = 22.5, radii = null) {
  const out = [];
  for (let k = 0; k < 8; k += 1) {
    const rr = radii ? radii[k] * r : r;
    const a = (phaseDeg + k * 45) * DEG;
    out.push([rr * Math.sin(a), rr * Math.cos(a)]);
  }
  return out;
}

function diamondPoly(w, l) {
  return [[0, l], [w, 0], [0, -l], [-w, 0]];
}

function translateParts(parts, [dx, dy, dz]) {
  if (!dx && !dy && !dz) return;
  for (const p of parts) for (const t of p.tris) t.v = t.v.map((v) => [v[0] + dx, v[1] + dy, v[2] + dz]);
}

/** Ground on y=0 and centre on X/Z (default both). */
function settle(parts, { centerX = true, centerZ = true, ground = true } = {}) {
  const b = bounds(parts);
  const dy = ground ? -b.min[1] : 0;
  const dx = centerX ? -(b.min[0] + b.max[0]) / 2 : 0;
  const dz = centerZ ? -(b.min[2] + b.max[2]) / 2 : 0;
  translateParts(parts, [dx, dy, dz]);
}

/** Faceted crystal shard along local +Y, base at local y=0. */
function crystal(p, { r, h, at, rot = [0, 0, 0], seg = 4, color, phase = 0, lite = false, belly = 0.34 }) {
  const prof = lite
    ? [[0, 0], [r * 0.85, h * 0.12], [r, h * belly], [r * 0.55, h * 0.80], [0, h]]
    : [
      [0, 0], [r * 0.72, h * 0.06], [r, h * (belly - 0.06)], [r, h * belly],
      [r * 0.86, h * 0.70], [r * 0.62, h * 0.86], [r * 0.26, h * 0.96], [0, h],
    ];
  p.lathe({ profile: prof, seg, phase, at, rot, color });
}

function rock(p, { at, scale, detail = 1, color, rot = [0, 0, 0], floor = -0.55, bump = 0.10, seed = 1 }) {
  p.ico({
    r: 1, detail, at, rot, scale, floor,
    radius: (d) => 1 + bump * (Math.sin(d[0] * 3.7 + seed) * 0.6 + Math.sin(d[1] * 4.3 + d[2] * 2.9 + seed * 1.7) * 0.4),
    color,
  });
}

function flatDiamond(p, { w, l, t, at, yawDeg = 0, color, bevel = 0 }) {
  p.extrude({ poly: diamondPoly(w, l), depth: t, bevel, at, rot: [-90, yawDeg, 0], color });
}

function prismY(p, { poly, base, h, bevel = 0, color }) {
  p.extrude({ poly, depth: h, bevel, rot: [90, 0, 0], at: [0, base + h / 2, 0], color });
}

// ---------------------------------------------------------------------------
// 1. lair_archon_gate — 5.0 x 4.8 x 1.8 — stone/brass ring gate on buttresses
// ---------------------------------------------------------------------------
function buildGate(lod) {
  const root = new Part('lair_archon_gate');
  const em = new Part('emissive_slot', [0, 2.4, -0.34]);
  const seg = lod ? 18 : 28;
  const R = 1.97;

  // Big stone ring: outer Ø 4.44, inner Ø 3.44 (passable), depth 0.60.
  root.ring({
    R, seg, rot: [90, 0, 0], at: [0, 2.4, 0],
    section: lod
      ? [[-0.25, -0.31], [0.25, -0.31], [0.25, 0.31], [-0.25, 0.31]]
      : chamferSec(0.25, 0.31, 0.07),
    color: ({ side }) => {
      if (lod) return side === 1 ? C.stoneLight : C.stone;
      if (side === 2 || side === 3 || side === 4) return C.stone;
      if (side === 0 || side === 7) return C.stoneDark;
      return C.stoneLight;
    },
  });
  // Teal-gray inner trim ring hugging the opening.
  root.ring({
    R: 1.77, seg, rot: [90, 0, 0], at: [0, 2.4, 0],
    section: ringRect(0.07, 0.345),
    color: ({ side }) => (side === 1 ? C.tealLight : side === 3 ? C.tealDark : C.teal),
  });
  // Outer thin stone rim band.
  root.ring({
    R: 2.14, seg, rot: [90, 0, 0], at: [0, 2.4, 0],
    section: ringRect(0.06, 0.335),
    color: ({ side }) => (side === 1 ? C.stoneDark : C.stone),
  });

  // 4 brass clamps across the ring at the diagonals.
  for (const deg of [45, 135, 225, 315]) {
    const th = deg * DEG;
    const x = R * Math.cos(th);
    const y = 2.4 + R * Math.sin(th);
    box(root, [0.28, 0.66, 0.72], [x, y, 0], lod ? 0.03 : 0.035, C.brass, [0, 0, deg - 90]);
  }
  // 8 brass rune studs at 22.5 + 45k.
  for (let k = 0; k < 8; k += 1) {
    const deg = 22.5 + k * 45;
    const th = deg * DEG;
    const x = R * Math.cos(th);
    const y = 2.4 + R * Math.sin(th);
    box(root, [0.30, 0.34, 0.82], [x, y, -0.02], lod ? 0.03 : 0.035, C.brass, [0, 0, deg - 90]);
  }

  // Emissive storm-cyan crystal inlays on the ring front (-Z).
  const arcSeg = lod ? 3 : 6;
  for (const [c0, span] of [[90, 46], [270, 46]]) {
    em.ring({
      R, seg: arcSeg, a0: c0 - span / 2, a1: c0 + span / 2, rot: [90, 0, 0], at: [0, 2.4, 0],
      section: ringRect(0.085, 0.058), color: C.cyan,
    });
  }
  const gemAngles = [45, 135, 225, 315];
  for (const deg of gemAngles) {
    const th = deg * DEG;
    const x = R * Math.cos(th);
    const y = 2.4 + R * Math.sin(th);
    em.extrude({
      poly: diamondPoly(0.10, 0.22), depth: 0.09, bevel: lod ? 0 : 0.018,
      at: [x, y, -0.345], rot: [0, 0, deg - 90], color: C.cyanPale,
    });
  }

  // Two grounded stepped buttresses carrying the ring.
  for (const side of [-1, 1]) {
    const bx = side * 2.20;
    box(root, [0.60, 0.52, 1.80], [bx, 0.26, 0], lod ? 0 : 0.045, C.stoneDark);
    box(root, [0.68, 0.68, 1.50], [side * 2.16, 0.82, 0.02], lod ? 0 : 0.04, C.stone);
    box(root, [0.60, 2.22, 1.18], [bx, 2.20, 0], lod ? 0 : 0.04, C.stone);
    // shoulder wedge blocks
    box(root, [0.50, 0.42, 0.90], [bx, 1.28, 0], lod ? 0 : 0.03, C.stoneLight);
    // brass cap + stone finial
    box(root, [0.68, 0.22, 1.24], [bx, 3.41, 0], lod ? 0 : 0.045, C.brass);
    box(root, [0.48, 0.26, 0.92], [bx, 3.63, 0], lod ? 0 : 0.04, C.stoneLight);
    // rune plate + geometric rune on front (-Z)
    const zf = -0.60;
    box(root, [0.34, 0.94, 0.07], [bx, 2.36, zf - 0.025], lod ? 0 : 0.015, C.tealDark);
    root.extrude({
      poly: diamondPoly(0.095, 0.16), depth: 0.055, bevel: lod ? 0 : 0.014,
      at: [bx, 2.58, zf - 0.075], color: C.brassLight,
    });
    if (!lod) {
      box(root, [0.19, 0.045, 0.05], [bx - 0.055, 2.22, zf - 0.075], 0, C.brass, [0, 0, 32]);
      box(root, [0.19, 0.045, 0.05], [bx + 0.055, 2.22, zf - 0.075], 0, C.brass, [0, 0, -32]);
      root.extrude({
        poly: diamondPoly(0.055, 0.09), depth: 0.05, bevel: 0.012,
        at: [bx, 2.03, zf - 0.075], color: C.cyan,
      });
      // foot rune disc
      root.extrude({
        poly: diamondPoly(0.09, 0.13), depth: 0.05, bevel: 0.012,
        at: [bx, 0.26, -0.93], color: C.tealLight,
      });
    } else {
      box(root, [0.19, 0.055, 0.05], [bx, 2.22, zf - 0.075], 0, C.brass, [0, 0, 35]);
    }
  }

  // Cracked lintel block across the top (two offset halves + dark crack + brass end bands).
  box(root, [1.00, 0.50, 0.86], [-0.46, 4.52, 0], lod ? 0 : 0.05, C.stone, [0, 0, 2]);
  box(root, [0.88, 0.50, 0.84], [0.49, 4.50, 0.02], lod ? 0 : 0.05, C.stoneLight, [0, 0, -3]);
  box(root, [0.09, 0.46, 0.80], [0.02, 4.50, 0.01], 0, C.stoneDeep, [0, 0, 6]);
  box(root, [0.14, 0.56, 0.92], [-0.93, 4.50, 0], lod ? 0 : 0.03, C.brass);
  box(root, [0.14, 0.56, 0.92], [0.92, 4.50, 0.02], lod ? 0 : 0.03, C.brass);

  // Bottom keystone wedge (grounded) under the ring.
  box(root, [0.52, 0.34, 0.70], [0, 0.17, 0], lod ? 0 : 0.04, C.stoneDark);
  if (!lod) {
    root.extrude({
      poly: diamondPoly(0.12, 0.16), depth: 0.06, bevel: 0.015,
      at: [0, 0.17, -0.39], color: C.brassLight,
    });
  }

  settle([root, em]);
  return { parts: [root, em], solid: true, emissive: true };
}

// ---------------------------------------------------------------------------
// 2. lair_archon_pylon — 1.5 x 4.5 x 1.5 — rune crystal pylon
// ---------------------------------------------------------------------------
function buildPylon(lod) {
  const root = new Part('lair_archon_pylon');
  const em = new Part('emissive_slot', [0, 3.78, 0]);
  const seg = 8;

  // Stepped octagonal base.
  root.lathe({
    profile: [[0, 0], [0.75, 0], [0.75, 0.20], [0.70, 0.26], [0.66, 0.30], [0, 0.30]],
    seg, phase: 0,
    color: ({ band }) => (band <= 1 ? C.stoneDark : band === 2 ? C.stone : C.stoneLight),
  });
  root.lathe({
    profile: [[0, 0.26], [0.64, 0.26], [0.62, 0.44], [0.56, 0.50], [0, 0.50]],
    seg, phase: 0,
    color: ({ band }) => (band <= 1 ? C.stone : C.stoneLight),
  });
  // base brass band
  root.lathe({
    profile: [[0, 0.44], [0.665, 0.44], [0.665, 0.54], [0.62, 0.56], [0, 0.56]],
    seg, phase: 0, color: ({ band }) => (band === 2 ? C.brassLight : C.brass),
  });
  // 4 diagonal corner blocks with brass studs
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(root, [0.26, 0.36, 0.26], [sx * 0.46, 0.18, sz * 0.46], lod ? 0 : 0.035, C.tealDark, [0, sx * sz * 12, 0]);
    if (!lod) {
      box(root, [0.11, 0.10, 0.11], [sx * 0.46, 0.40, sz * 0.46], 0.02, C.brass, [0, 0, 45]);
    }
  }
  if (!lod) {
    // 4 base rune plaques (front/back/left/right) with chevron marks
    for (const [px, pz, ry] of [[0, -0.665, 0], [0, 0.665, 0], [-0.665, 0, 90], [0.665, 0, 90]]) {
      box(root, [0.30, 0.15, 0.055], [px * 0.93, 0.37, pz * 0.93], 0.012, C.teal, [0, ry, 0]);
      box(root, [0.16, 0.04, 0.05], [px * 0.955, 0.345, pz * 0.955], 0, C.brass, [0, ry, 24]);
      box(root, [0.16, 0.04, 0.05], [px * 0.955, 0.345, pz * 0.955], 0, C.brass, [0, ry, -24]);
    }
  }

  // Tapered octagonal stone shaft.
  root.lathe({
    profile: [
      [0, 0.50], [0.50, 0.50], [0.475, 0.86], [0.45, 1.22], [0.42, 1.72],
      [0.385, 2.30], [0.35, 2.86], [0.33, 3.24], [0.36, 3.32], [0.36, 3.50], [0, 3.50],
    ],
    seg, phase: 0,
    color: ({ band }) => {
      if (band <= 1) return C.stoneDark;
      if (band === 2 || band === 3) return C.stone;
      if (band === 4 || band === 5) return C.stoneLight;
      if (band === 6) return C.stone;
      if (band === 7 || band === 8) return C.stoneDark;
      return C.stoneLight;
    },
  });

  // Brass bands + teal collar around the shaft.
  const bands = [
    { y0: 0.94, y1: 1.06, r: 0.485, color: C.brass },
    { y0: 1.88, y1: 2.00, r: 0.425, color: C.brass },
    { y0: 2.72, y1: 2.84, r: 0.375, color: C.brass },
  ];
  for (const b of bands) {
    root.lathe({
      profile: [[0, b.y0], [b.r, b.y0], [b.r, b.y1], [0, b.y1]],
      seg, phase: 0, color: ({ band }) => (band === 1 ? C.brassDark : b.color),
    });
    // rivets around each band
    const nRiv = lod ? 4 : 8;
    for (let k = 0; k < nRiv; k += 1) {
      const a = (k * (360 / nRiv) + (lod ? 22.5 : 0)) * DEG;
      const x = b.r * Math.sin(a);
      const z = b.r * Math.cos(a);
      box(root, [0.075, 0.085, 0.055], [x * 1.01, (b.y0 + b.y1) / 2, z * 1.01], 0, k % 2 ? C.brassLight : C.brassDark, [0, a / DEG, 0]);
    }
  }
  root.lathe({
    profile: [[0, 3.04], [0.365, 3.04], [0.365, 3.18], [0, 3.18]],
    seg, phase: 0, color: ({ band }) => (band === 1 ? C.tealDark : C.tealLight),
  });

  // Rune carvings on front shaft (-Z) + side marks.
  const zf = -0.47;
  box(root, [0.28, 0.74, 0.075], [0, 1.50, zf + 0.02], lod ? 0 : 0.015, C.tealDark);
  root.extrude({
    poly: diamondPoly(0.085, 0.15), depth: 0.05, bevel: lod ? 0 : 0.014,
    at: [0, 1.70, zf - 0.03], color: C.brassLight,
  });
  box(root, [0.20, 0.045, 0.05], [0, 1.43, zf - 0.03], 0, C.brass, [0, 0, 0]);
  if (!lod) {
    root.extrude({
      poly: diamondPoly(0.06, 0.10), depth: 0.045, bevel: 0.012,
      at: [0, 1.25, zf - 0.03], color: C.cyan,
    });
    // upper rune
    box(root, [0.25, 0.46, 0.07], [0, 2.35, -0.39], 0.015, C.tealDark);
    root.extrude({
      poly: diamondPoly(0.075, 0.13), depth: 0.05, bevel: 0.012,
      at: [0, 2.42, -0.44], color: C.brassLight,
    });
    box(root, [0.17, 0.04, 0.05], [0, 2.24, -0.44], 0, C.brass, [0, 0, 0]);
    // side runes (left/right faces)
    for (const sx of [-1, 1]) {
      box(root, [0.07, 0.52, 0.26], [sx * 0.40, 1.55, 0], 0.014, C.tealDark);
      const a = 90 * DEG;
      root.extrude({
        poly: diamondPoly(0.075, 0.13), depth: 0.05, bevel: 0.012,
        at: [sx * 0.45, 1.66, 0], rot: [0, 90, 0], color: C.brassLight,
      });
      box(root, [0.05, 0.045, 0.18], [sx * 0.45, 1.42, 0], 0, C.brass, [0, 0, 0]);
      void a;
    }
  } else {
    box(root, [0.16, 0.045, 0.05], [0, 1.30, zf - 0.03], 0, C.brass, [0, 0, 0]);
  }

  // Emissive crystal cluster on top (bases sunk into the shaft top).
  crystal(em, { r: 0.27, h: 1.10, at: [0.02, 3.38, 0.0], rot: [2, 0, -3], seg: 6, phase: 12, color: C.cyan, lite: lod });
  crystal(em, { r: 0.18, h: 0.78, at: [-0.27, 3.38, 0.10], rot: [0, 12, -19], seg: lod ? 4 : 6, color: C.cyanPale, lite: lod });
  crystal(em, { r: 0.17, h: 0.66, at: [0.27, 3.38, -0.12], rot: [10, -20, 20], seg: lod ? 4 : 5, color: C.cyan, lite: lod });
  crystal(em, { r: 0.145, h: 0.54, at: [0.02, 3.38, 0.27], rot: [-22, 0, 5], seg: lod ? 4 : 5, color: C.cyanDeep, lite: lod });
  if (!lod) crystal(em, { r: 0.115, h: 0.44, at: [0.04, 3.38, -0.26], rot: [20, 0, -7], seg: 4, color: C.cyanPale });

  // Small floating shard supported on a brass pin (front-left).
  root.tube({
    points: [[-0.20, 2.27, -0.18], [-0.50, 2.37, -0.46]], radii: [0.045, 0.032], seg: lod ? 4 : 6, phase: 45, color: C.brass,
  });
  root.lathe({
    profile: [[0, 0], [0.075, 0], [0.075, 0.06], [0, 0.06]],
    seg: 6, phase: 0, at: [-0.31, 2.29, -0.29], rot: [0, 45, 74],
    color: C.brassDark,
  });
  crystal(em, { r: 0.105, h: 0.42, at: [-0.49, 2.37, -0.45], rot: [-16, 20, 24], seg: 4, color: C.cyanPale, lite: lod });
  // tiny second pin + chip on the right/back for asymmetry
  if (!lod) {
    root.tube({ points: [[0.30, 2.02, 0.16], [0.47, 2.08, 0.30]], radii: [0.036, 0.028], seg: 5, phase: 45, color: C.brass });
    crystal(em, { r: 0.085, h: 0.30, at: [0.46, 2.08, 0.29], rot: [-20, 0, -26], seg: 4, color: C.cyan, lite: true });
  }

  settle([root, em]);
  return { parts: [root, em], solid: true, emissive: true };
}

// ---------------------------------------------------------------------------
// 3. lair_archon_mirror_shard — 1.8 x 3.2 x 1.2 — leaning faceted mirror shard
// ---------------------------------------------------------------------------
function buildMirrorShard(lod) {
  const root = new Part('lair_archon_mirror_shard');

  // --- slab assembly in local coords (x right, y up, front -Z), later leaned ~10 deg ---
  const slab = new Part('slabAsm');
  const facetCol = (front, side, back) => ({ n }) => {
    if (n[2] < -0.55) return front;
    if (n[2] > 0.55) return back;
    return side;
  };

  // Chunk A: lower-left facet
  slab.extrude({
    poly: [[-0.46, 0.02], [-0.03, 0.0], [-0.04, 1.34], [-0.29, 1.28], [-0.48, 0.58]],
    depth: 0.24, bevel: 0.022, at: [0, 0, 0.01], rot: [0, 3, 0],
    color: facetCol(C.linen, C.stoneDark, C.tealDark),
  });
  // Chunk B: lower-right teal-gray facet
  slab.extrude({
    poly: [[-0.04, 0.0], [0.44, 0.05], [0.43, 0.96], [0.06, 1.40], [-0.02, 0.70]],
    depth: 0.26, bevel: 0.022, at: [0, 0, -0.015], rot: [0, -4, 0],
    color: facetCol(C.tealLight, C.teal, C.tealDark),
  });
  // Chunk C: tall upper pale facet
  slab.extrude({
    poly: [
      [-0.33, 1.26], [-0.04, 1.32], [0.10, 1.42], [0.43, 0.96], [0.38, 1.78],
      [0.22, 2.36], [0.04, 2.86], [-0.11, 2.38], [-0.20, 1.94], [-0.35, 1.64],
    ],
    depth: 0.23, bevel: 0.025, at: [0, 0, 0.012], rot: [0, 2, 0],
    color: facetCol(C.linenLight, C.linenDark, C.stone),
  });
  // Crack seams between the 3 facet planes (dark thin strips on front).
  box(slab, [0.035, 1.30, 0.05], [-0.035, 0.68, -0.125], 0, C.stoneDeep, [0, 0, -3]);
  box(slab, [0.50, 0.032, 0.05], [-0.02, 1.30, -0.13], 0, C.stoneDeep, [0, 0, -12]);

  // Brass edge frame hugging the slab edges (front + back wrap).
  const fd = lod ? 0.29 : 0.31;
  box(slab, [0.94, 0.105, fd], [-0.005, 0.045, 0], lod ? 0.016 : 0.02, C.brass, [0, 0, 0]);
  // left edge of facet A (two segments following the kink)
  box(slab, [0.085, 0.60, fd], [-0.478, 0.305, 0], lod ? 0.016 : 0.02, C.brass, [0, 0, -1.5]);
  box(slab, [0.085, 0.77, fd], [-0.385, 0.93, 0], lod ? 0.016 : 0.02, C.brass, [0, 0, -15.2]);
  // right edge of facet B + facet C (three segments)
  box(slab, [0.080, 0.94, fd], [0.435, 0.50, 0], lod ? 0.016 : 0.02, C.brass, [0, 0, 0.6]);
  box(slab, [0.080, 0.85, fd], [0.405, 1.37, 0.005], lod ? 0.016 : 0.02, C.brass, [0, 2, 3.4]);
  box(slab, [0.080, 1.13, fd], [0.21, 2.32, 0.01], lod ? 0.016 : 0.02, C.brass, [0, 2, 17.5]);
  // mid cross strap + tip cap
  box(slab, [0.89, 0.080, fd - 0.01], [-0.01, 1.30, 0], lod ? 0.014 : 0.018, C.brassLight, [0, 0, -4]);
  box(slab, [0.15, 0.15, 0.28], [0.02, 2.83, 0.01], lod ? 0.014 : 0.018, C.brass, [0, 0, 30]);
  // rear brace strip
  box(slab, [0.08, 1.28, 0.30], [-0.43, 0.66, 0.005], lod ? 0.016 : 0.018, C.brassDark, [0, 3, -9]);
  if (!lod) {
    // rivets on the frame
    for (const [rx, ry] of [[-0.36, 0.25], [-0.36, 1.05], [0.40, 1.45], [0.14, 2.45]]) {
      box(slab, [0.06, 0.06, 0.06], [rx, ry, -0.165], 0.012, C.brassLight);
    }
    box(slab, [0.07, 1.10, 0.29], [0.28, 1.72, 0.02], 0.016, C.brassDark, [0, 2, 10]);
  }

  // Cyan enamel rune mark on the upper facet front (-Z).
  const rz = -0.145;
  slab.extrude({
    poly: diamondPoly(0.105, 0.20), depth: 0.055, bevel: 0.014,
    at: [0.06, 1.86, rz], rot: [0, 2, 0], color: C.tealDark,
  });
  slab.extrude({
    poly: diamondPoly(0.065, 0.135), depth: 0.055, bevel: 0.012,
    at: [0.06, 1.86, rz - 0.025], rot: [0, 2, 0], color: C.cyan,
  });
  if (!lod) {
    box(slab, [0.20, 0.045, 0.05], [0.01, 1.58, rz], 0, C.cyan, [0, 2, 32]);
    box(slab, [0.20, 0.045, 0.05], [0.11, 1.58, rz], 0, C.cyan, [0, 2, -32]);
  } else {
    box(slab, [0.18, 0.05, 0.05], [0.06, 1.60, rz], 0, C.cyan, [0, 0, 0]);
  }

  // Lean the slab ~10 deg and seat it into the base rocks.
  const lean = -10;
  const sx = Math.cos(lean * DEG), sy = Math.sin(lean * DEG);
  for (const t of slab.tris) {
    t.v = t.v.map((v) => [v[0] * sx - v[1] * sy, v[0] * sy + v[1] * sx, v[2]]);
  }
  translateParts([slab], [0.0, 0.30, 0]);
  root.tris.push(...slab.tris);

  // Jagged stone base + rubble.
  const rocks = lod ? [
    { at: [0.02, 0.20, 0.02], scale: [0.74, 0.36, 0.58], color: C.stone, detail: 0 },
    { at: [-0.54, 0.16, -0.16], scale: [0.42, 0.26, 0.42], color: C.stoneDark, detail: 0 },
    { at: [0.52, 0.16, 0.16], scale: [0.42, 0.26, 0.42], color: C.stoneLight, detail: 0 },
    { at: [-0.20, 0.12, -0.36], scale: [0.30, 0.16, 0.27], color: C.stoneDark, detail: 0 },
    { at: [0.28, 0.12, 0.34], scale: [0.32, 0.16, 0.28], color: C.stone, detail: 0 },
    { at: [-0.66, 0.11, 0.20], scale: [0.25, 0.17, 0.25], color: C.stoneLight, detail: 0 },
    { at: [0.63, 0.10, -0.22], scale: [0.24, 0.16, 0.24], color: C.stoneDark, detail: 0 },
  ] : [
    { at: [0.02, 0.21, 0.02], scale: [0.74, 0.38, 0.58], color: C.stone, floor: -0.54, seed: 1 },
    { at: [-0.54, 0.17, -0.16], scale: [0.42, 0.28, 0.42], color: C.stoneDark, floor: -0.60, seed: 2 },
    { at: [0.52, 0.16, 0.16], scale: [0.42, 0.27, 0.42], color: C.stoneLight, floor: -0.58, seed: 3 },
    { at: [-0.20, 0.13, -0.36], scale: [0.31, 0.18, 0.28], color: C.stoneDark, floor: -0.70, seed: 4 },
    { at: [0.28, 0.13, 0.34], scale: [0.33, 0.18, 0.28], color: C.stone, floor: -0.70, seed: 5 },
    { at: [-0.66, 0.11, 0.20], scale: [0.25, 0.17, 0.25], color: C.stoneLight, floor: -0.64, seed: 6 },
    { at: [0.63, 0.10, -0.22], scale: [0.24, 0.16, 0.24], color: C.stoneDark, floor: -0.62, seed: 7 },
    { at: [-0.34, 0.10, 0.32], scale: [0.22, 0.15, 0.22], color: C.stone, floor: -0.66, seed: 10 },
    { at: [0.40, 0.09, -0.38], scale: [0.21, 0.14, 0.20], color: C.stoneLight, floor: -0.62, seed: 11 },
  ];
  for (const r of rocks) rock(root, r);

  // 2 support shards leaning on the slab from the base (flanking the slab foot).
  const supCol = (front, side, back) => ({ n }) => (n[2] < -0.55 ? front : n[2] > 0.55 ? back : side);
  // left support shard (taller, front-left, leans inward to +X)
  const sL = new Part('supL');
  sL.extrude({
    poly: [[-0.17, 0.0], [0.17, 0.0], [0.12, 0.74], [0.01, 1.16], [-0.10, 0.80]],
    depth: lod ? 0.20 : 0.23, bevel: lod ? 0.016 : 0.022,
    color: supCol(C.stoneLight, C.stoneDark, C.teal),
  });
  for (const t of sL.tris) t.v = t.v.map((v) => {
    const [x, y] = [v[0], v[1]];
    const r = -20 * DEG;
    return [x * Math.cos(r) - y * Math.sin(r) - 0.70, x * Math.sin(r) + y * Math.cos(r) + 0.14, v[2] - 0.06];
  });
  // right support shard (shorter, back-right, leans inward to -X)
  const sR = new Part('supR');
  sR.extrude({
    poly: [[-0.15, 0.0], [0.16, 0.0], [0.11, 0.60], [0.02, 0.95], [-0.09, 0.64]],
    depth: lod ? 0.18 : 0.21, bevel: lod ? 0.015 : 0.02,
    color: supCol(C.tealLight, C.stoneDark, C.stone),
  });
  for (const t of sR.tris) t.v = t.v.map((v) => {
    const [x, y] = [v[0], v[1]];
    const r = 18 * DEG;
    return [x * Math.cos(r) - y * Math.sin(r) + 0.74, x * Math.sin(r) + y * Math.cos(r) + 0.14, v[2] + 0.15];
  });
  root.tris.push(...sL.tris, ...sR.tris);

  // Loose rubble chips (grounded).
  if (!lod) {
    rock(root, { at: [-0.72, 0.06, -0.30], scale: [0.13, 0.10, 0.12], color: C.stoneLight, detail: 0, floor: -0.6, seed: 8 });
    rock(root, { at: [0.68, 0.055, 0.26], scale: [0.12, 0.09, 0.11], color: C.teal, detail: 0, floor: -0.6, seed: 9 });
  }

  settle([root]);
  return { parts: [root], solid: true, emissive: false };
}

// ---------------------------------------------------------------------------
// 4. lair_archon_plinth — 2.2 x 0.9 x 2.2 — rune dais with glow channel
// ---------------------------------------------------------------------------
function buildPlinth(lod) {
  const root = new Part('lair_archon_plinth');
  const em = new Part('emissive_slot', [0, 0.905, 0]);

  // Lower octagonal step (chipped front-right corner), 0..0.25
  const lowerPts = octPts(1.15, 22.5, [1, 1, 1, 0.89, 1, 1, 1, 1]);
  prismY(root, {
    poly: lowerPts, base: 0, h: 0.25, bevel: lod ? 0.02 : 0.022,
    color: ({ n }) => (n[2] < -0.8 ? C.stoneLight : n[2] > 0.8 ? C.stoneDark : C.stone),
  });
  // Upper octagonal step, 0.25..0.90
  prismY(root, {
    poly: octPts(0.85, 22.5), base: 0.24, h: 0.66, bevel: lod ? 0.022 : 0.028,
    color: ({ n }) => (n[2] < -0.8 ? C.stone : n[2] > 0.8 ? C.stoneDark : C.stoneLight),
  });
  // Broken chip blocks resting on the ground tight against the chipped corner.
  box(root, [0.24, 0.13, 0.20], [0.42, 0.065, -0.965], lod ? 0.02 : 0.025, C.stoneDark, [0, 18, 0]);
  box(root, [0.13, 0.09, 0.11], [0.24, 0.045, -1.005], lod ? 0 : 0.018, C.stone, [0, 40, 0]);

  // Brass rune ring inlaid on the top face.
  root.ring({
    R: 0.58, seg: lod ? 18 : 28, at: [0, 0.898, 0],
    section: lod ? chamferSec(0.052, 0.015, 0.018) : ringRect(0.052, 0.015),
    color: ({ side }) => (side === 1 || side === 2 ? C.brassLight : side === 4 ? C.brassDark : C.brass),
  });
  // Inner dark groove ring (LOD0 detail).
  if (!lod) {
    root.ring({
      R: 0.71, seg: 28, at: [0, 0.896, 0], section: ringRect(0.028, 0.012),
      color: ({ side }) => (side === 1 ? C.stone : C.tealDark),
    });
  }

  // Emissive segmented cyan glow channel + center gem.
  const nArc = lod ? 8 : 12;
  for (let k = 0; k < nArc; k += 1) {
    const c0 = (k * 360) / nArc;
    em.ring({
      R: 0.435, seg: lod ? 2 : 3, a0: c0 + 3, a1: c0 + (360 / nArc) - 3, at: [0, 0.905, 0],
      section: ringRect(0.045, 0.012), color: k % 2 ? C.cyan : C.cyanPale,
    });
  }
  // center medallion + boss + cyan gem
  prismY(root, {
    poly: octPts(0.235, 22.5), base: 0.89, h: 0.035, bevel: lod ? 0.01 : 0.012,
    color: ({ n }) => (n[2] < -0.8 ? C.brassLight : C.brass),
  });
  prismY(root, {
    poly: octPts(0.125, 22.5), base: 0.92, h: 0.022, bevel: 0,
    color: C.stoneDark,
  });
  em.extrude({
    poly: diamondPoly(0.05, 0.078), depth: 0.02, bevel: lod ? 0 : 0.008,
    at: [0, 0.935, 0], rot: [-90, 22.5, 0], color: C.cyanPale,
  });

  // 4 corner brass studs on the lower step ledge.
  for (const a of [45, 135, 225, 315]) {
    const th = a * DEG;
    const x = 0.955 * Math.sin(th);
    const z = 0.955 * Math.cos(th);
    box(root, [0.17, 0.13, 0.17], [x, 0.305, z], lod ? 0.025 : 0.03, C.brass, [0, a, 0]);
    if (!lod) {
      box(root, [0.09, 0.05, 0.09], [x, 0.39, z], 0.015, C.brassLight, [0, a + 45, 0]);
    }
  }

  // Rune marks on the lower-step vertical faces (front/back/left/right).
  const lowerFaces = [
    { at: [0, 0.125, -1.066], rot: [0, 0, 0], flip: -1 },
    { at: [0, 0.125, 1.066], rot: [0, 0, 0], flip: 1 },
    { at: [-1.066, 0.125, 0], rot: [0, 90, 0], flip: -1 },
    { at: [1.066, 0.125, 0], rot: [0, 90, 0], flip: 1 },
  ];
  for (const f of lowerFaces) {
    const [fx, fy, fz] = f.at;
    const off = 0.022 * f.flip;
    root.extrude({
      poly: diamondPoly(0.085, 0.12), depth: 0.05, bevel: lod ? 0 : 0.012,
      at: [fx + (f.rot[1] ? off : 0), fy, fz + (f.rot[1] ? 0 : off)], rot: f.rot,
      color: C.brass,
    });
    const dx = f.rot[1] ? 0 : 0.15;
    const dz = f.rot[1] ? 0.15 : 0;
    box(root, [f.rot[1] ? 0.05 : 0.14, 0.04, f.rot[1] ? 0.14 : 0.05],
      [fx + (f.rot[1] ? off * 1.1 : dx), fy - 0.03, fz + (f.rot[1] ? dz : off * 1.1)],
      0, C.tealLight, [0, 0, 0]);
  }
  // Rune marks on the upper-step faces.
  const upFaces = [
    [0, 0.58, -0.79, 0],
    [0, 0.58, 0.79, 0],
    [-0.79, 0.58, 0, 90],
    [0.79, 0.58, 0, 90],
  ];
  if (!lod) {
    for (const [x, y, z, ry] of upFaces) {
      root.extrude({
        poly: diamondPoly(0.07, 0.11), depth: 0.045, bevel: 0.01,
        at: [x, y, z], rot: [0, ry, 0], color: C.tealLight,
      });
    }
    // brass corner brackets on the upper step (4 corners)
    for (const a of [45, 135, 225, 315]) {
      const th = a * DEG;
      box(root, [0.16, 0.10, 0.16], [0.78 * Math.sin(th), 0.80, 0.78 * Math.cos(th)], 0.02, C.brassDark, [0, a, 0]);
    }
  }

  settle([root, em]);
  return { parts: [root, em], solid: true, emissive: true };
}

// ---------------------------------------------------------------------------
// 5. lair_archon_rune_ring — 4.2 x 0.04 x 4.2 — flat segmented floor ring
// ---------------------------------------------------------------------------
function buildRuneRing(lod) {
  const root = new Part('lair_archon_rune_ring');
  const R = 1.825; // mid radius, outer 2.10, inner 1.55

  // Base ring (joins all segments, y 0..0.016).
  root.ring({
    R, seg: lod ? 18 : 32, at: [0, 0.008, 0],
    section: lod ? ringRect(0.25, 0.008) : ringRect(0.255, 0.008),
    color: ({ side }) => (side === 1 || side === 3 ? C.stoneDark : C.stone),
  });

  // 8 raised closed stone band segments (2 deg gaps, y 0.012..0.030).
  const nSeg = 8;
  for (let k = 0; k < nSeg; k += 1) {
    const c0 = (k * 360) / nSeg;
    root.ring({
      R, seg: lod ? 3 : 4, a0: c0 + 1.5, a1: c0 + 360 / nSeg - 1.5, at: [0, 0, 0],
      section: lod
        ? [[-0.275, 0.012], [0.275, 0.012], [0.275, 0.030], [-0.275, 0.030]]
        : [[-0.275, 0.012], [0.275, 0.012], [0.275, 0.022], [0.245, 0.030], [-0.245, 0.030], [-0.275, 0.022]],
      color: ({ side }) => (side === 3 || side === 4 ? C.stoneLight : side === 0 ? C.stoneDark : C.stone),
    });
  }

  // Inlaid brass + cyan enamel arcs on top (y up to 0.038).
  const inlays = [
    [0, 44, C.brass], [45, 24, C.cyan], [90, 44, C.brass], [135, 24, C.cyan],
    [180, 44, C.brass], [225, 24, C.cyan], [270, 44, C.brass], [315, 24, C.cyan],
  ];
  for (const [c0, span, col] of inlays) {
    root.ring({
      R, seg: lod ? 3 : 5, a0: c0 - span / 2, a1: c0 + span / 2, at: [0, 0, 0],
      section: [[-0.105, 0.024], [0.105, 0.024], [0.105, 0.038], [-0.105, 0.038]],
      color: ({ side }) => (side === 3 ? col : col === C.brass ? C.brassDark : C.cyanDeep),
    });
  }

  // Raised low rune studs (diamonds, top at 0.040 -> total height exactly 0.04).
  const studCount = lod ? 8 : 16;
  for (let k = 0; k < studCount; k += 1) {
    const deg = (k * 360) / studCount + (lod ? 15 : 11.25);
    const th = deg * DEG;
    const x = R * Math.sin(th);
    const z = R * Math.cos(th);
    flatDiamond(root, {
      w: 0.085, l: 0.14, t: 0.016, at: [x, 0.032, z], yawDeg: deg,
      bevel: lod ? 0 : 0.005, color: k % 2 ? C.stoneLight : C.brassLight,
    });
  }

  // Extra chevron inlay boxes bridging segments.
  for (let k = 0; k < 8; k += 1) {
    const deg = k * 45 + 22.5;
    const th = deg * DEG;
    const x = R * Math.sin(th);
    const z = R * Math.cos(th);
    box(root, [0.16, 0.010, 0.045], [x, 0.026, z], 0, C.tealLight, [0, deg + 38, 0]);
    box(root, [0.16, 0.010, 0.045], [x, 0.026, z], 0, C.tealLight, [0, deg - 38, 0]);
  }

  settle([root], { centerX: true, centerZ: true, ground: true });
  return { parts: [root], solid: false, emissive: false };
}

// ---------------------------------------------------------------------------
// 6. trophy_archon_halo — 1.4 x 1.4 x 0.5 — broken brass halo on stone plinth
// ---------------------------------------------------------------------------
function buildHalo(lod) {
  const root = new Part('trophy_archon_halo');
  const seg = lod ? 18 : 26;

  // Cracked brass ring: outer Ø 1.21, missing 90 deg arc on the upper-left.
  root.ring({
    R: 0.54, seg, a0: 295, a1: 565, rot: [90, 0, 0], at: [0, 0.795, 0],
    section: lod
      ? [[-0.065, -0.075], [0.065, -0.075], [0.065, 0.075], [-0.065, 0.075]]
      : [[-0.065, -0.075], [0.065, -0.075], [0.065, 0.035], [0.035, 0.075], [-0.035, 0.075], [-0.065, 0.035]],
    color: ({ side }) => {
      if (lod) return side === 1 ? C.brass : side === 3 ? C.brassDark : C.brassLight;
      if (side === 2 || side === 3) return C.brassLight;
      if (side === 0 || side === 5) return C.brassDark;
      return C.brass;
    },
  });

  // Crack clamp + dark crack line on the lower-right band.
  {
    const a = 22 * DEG;
    const rx = 0.54 * Math.sin(a);
    const ry = 0.795 - 0.54 * Math.cos(a);
    box(root, [0.20, 0.30, 0.20], [rx, ry, 0], lod ? 0 : 0.02, C.brassDark, [0, 0, 22 + 180]);
    if (!lod) box(root, [0.032, 0.16, 0.18], [rx + 0.02, ry + 0.03, 0], 0, C.stoneDeep, [0, 0, 14]);
  }
  // Chipped/broken ends of the arc: jagged small shard nubs.
  for (const [aDeg, s] of [[295, 1], [205, -1]]) {
    const a = aDeg * DEG;
    const rx = 0.54 * Math.sin(a);
    const ry = 0.795 - 0.54 * Math.cos(a);
    root.extrude({
      poly: [[-0.06, -0.07], [0.06, -0.04], [0.05, 0.09], [-0.03, 0.06]],
      depth: 0.15, bevel: lod ? 0 : 0.012,
      at: [rx, ry, 0], rot: [0, 0, aDeg + s * 20], color: C.brassDark,
    });
  }

  // Cyan crystal inlays set into the right side of the ring band (front -Z).
  const inlaySpec = lod
    ? [[58, 0.050, 0.056, C.cyan], [80, 0.058, 0.060, C.cyanPale], [102, 0.050, 0.056, C.cyan]]
    : [[56, 0.042, 0.050, C.cyan], [68, 0.050, 0.056, C.cyan], [80, 0.060, 0.062, C.cyanPale], [92, 0.050, 0.056, C.cyan], [104, 0.042, 0.050, C.cyan]];
  for (const [deg, w, l, col] of inlaySpec) {
    const a = deg * DEG;
    const rx = 0.54 * Math.sin(a);
    const ry = 0.795 - 0.54 * Math.cos(a);
    root.extrude({
      poly: diamondPoly(w, l), depth: 0.045, bevel: lod ? 0.008 : 0.012,
      at: [rx, ry, -0.09], rot: [0, 0, deg + 180], color: col,
    });
  }
  if (!lod) {
    // brass rivets on the ring outer face (only on the kept 270-degree arc)
    for (const deg of [30, 95, 160, 330]) {
      const a = deg * DEG;
      const rx = 0.605 * Math.sin(a);
      const ry = 0.795 - 0.605 * Math.cos(a);
      box(root, [0.07, 0.07, 0.05], [rx, ry, 0], 0.012, C.brassDark, [0, 0, deg + 180]);
    }
  }

  // Stone plinth base + upper tier (width 1.34, depth 0.44).
  box(root, [1.34, 0.16, 0.44], [0, 0.08, 0], lod ? 0.02 : 0.03, C.stoneDark);
  box(root, [1.06, 0.11, 0.38], [0, 0.19, 0], lod ? 0.018 : 0.022, C.stone);
  box(root, [0.80, 0.06, 0.32], [0, 0.245, 0], lod ? 0.012 : 0.015, C.stoneLight);
  // plinth end blocks (stepped silhouette)
  for (const sx of [-1, 1]) {
    box(root, [0.20, 0.13, 0.40], [sx * 0.57, 0.225, 0], lod ? 0 : 0.02, C.stone);
  }
  // 4 corner brass studs
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(root, [0.10, 0.09, 0.10], [sx * 0.585, 0.155, sz * 0.155], lod ? 0 : 0.02, C.brass);
  }

  // Front plaque with rune pictogram (front -Z).
  box(root, [0.46, 0.13, 0.05], [0, 0.085, -0.235], lod ? 0 : 0.015, C.brass);
  box(root, [0.36, 0.085, 0.03], [0, 0.085, -0.258], 0, C.tealDark);
  root.extrude({
    poly: diamondPoly(0.045, 0.07), depth: 0.03, bevel: lod ? 0 : 0.008,
    at: [0, 0.085, -0.275], color: C.cyan,
  });
  if (!lod) {
    box(root, [0.07, 0.02, 0.025], [-0.10, 0.085, -0.275], 0, C.brassLight);
    box(root, [0.07, 0.02, 0.025], [0.10, 0.085, -0.276], 0, C.brassLight);
  }

  // 2 stone support prongs gripping the lower ring, with teal caps.
  const prongs = [
    { x: -0.44, rot: -10, top: 0.62 },
    { x: 0.42, rot: 10, top: 0.58 },
  ];
  for (const pr of prongs) {
    box(root, [0.17, pr.top - 0.10, 0.24], [pr.x, (pr.top + 0.10) / 2, 0], lod ? 0.02 : 0.025, C.stone, [0, 0, pr.rot]);
    if (!lod) {
      box(root, [0.20, 0.09, 0.27], [pr.x + pr.rot * 0.0035, pr.top - 0.02, 0], 0.018, C.teal, [0, 0, pr.rot]);
      box(root, [0.19, 0.05, 0.26], [pr.x - pr.rot * 0.002, 0.30, 0], 0, C.stoneDark, [0, 0, pr.rot]);
    } else {
      box(root, [0.19, 0.08, 0.26], [pr.x + pr.rot * 0.003, pr.top - 0.02, 0], 0, C.teal, [0, 0, pr.rot]);
    }
  }

  // Broken arc fragment resting on the plinth top.
  root.ring({
    R: 0.11, seg: lod ? 4 : 6, a0: 10, a1: 140, rot: [90, 0, 0], at: [0.34, 0.33, 0.02],
    section: ringRect(0.036, 0.05), color: C.brassDark,
  });

  settle([root]);
  return { parts: [root], solid: false, emissive: false };
}

// ---------------------------------------------------------------------------
// 7. trophy_archon_mask — 0.8 x 1.1 x 0.6 — cracked mask on stone stand
// ---------------------------------------------------------------------------
function buildMask(lod) {
  const root = new Part('trophy_archon_mask');

  // Small stone stand.
  box(root, [0.68, 0.10, 0.58], [0, 0.05, 0], lod ? 0.022 : 0.028, C.stoneDark);
  box(root, [0.56, 0.07, 0.48], [0, 0.13, 0], lod ? 0.018 : 0.022, C.stone);
  box(root, [0.38, 0.16, 0.34], [0, 0.235, 0.01], lod ? 0 : 0.028, C.stone);
  box(root, [0.20, 0.16, 0.20], [0, 0.37, 0.02], lod ? 0 : 0.022, C.tealDark);
  // base foot blocks
  for (const sx of [-1, 1]) {
    box(root, [0.12, 0.07, 0.42], [sx * 0.32, 0.035, 0], lod ? 0 : 0.018, C.stone);
  }
  // stand rune plate on front (-Z)
  root.extrude({
    poly: diamondPoly(0.048, 0.072), depth: 0.035, bevel: lod ? 0 : 0.01,
    at: [0, 0.105, -0.292], color: C.brass,
  });
  if (!lod) {
    box(root, [0.085, 0.022, 0.025], [-0.10, 0.105, -0.292], 0, C.tealLight);
    box(root, [0.085, 0.022, 0.025], [0.10, 0.105, -0.292], 0, C.tealLight);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      box(root, [0.055, 0.05, 0.055], [sx * 0.26, 0.085, sz * 0.22], 0.012, C.brass);
    }
  }

  // Elongated mask face (front -Z), pale linen front, stone rim.
  const facePoly = [
    [0.00, 0.38], [-0.15, 0.42], [-0.27, 0.56], [-0.30, 0.75], [-0.24, 0.93],
    [-0.09, 1.02], [0.10, 1.01], [0.25, 0.91], [0.30, 0.74], [0.25, 0.54], [0.14, 0.41],
  ];
  root.extrude({
    poly: facePoly, depth: 0.22, bevel: 0.03, at: [0, 0, 0.0],
    color: ({ n }) => (n[2] < -0.75 ? C.linen : n[2] > 0.75 ? C.stone : C.stoneLight),
  });

  // Teal-gray brow band across the upper face (wraps slightly to sides).
  root.extrude({
    poly: [
      [-0.29, 0.76], [-0.27, 0.90], [-0.08, 0.955], [0.08, 0.955], [0.27, 0.89],
      [0.29, 0.75], [0.12, 0.82], [-0.05, 0.845], [-0.22, 0.78],
    ],
    depth: 0.265, bevel: 0.018, at: [0, 0, -0.005],
    color: ({ n }) => (n[2] < -0.6 ? C.teal : n[2] > 0.6 ? C.tealDark : C.tealLight),
  });

  // Nose ridge.
  root.extrude({
    poly: [[-0.055, 0.84], [0.055, 0.84], [0.085, 0.58], [0.0, 0.50], [-0.07, 0.60]],
    depth: 0.16, bevel: lod ? 0 : 0.015, at: [0, 0, -0.13],
    color: ({ n }) => (n[2] < -0.6 ? C.linenLight : C.stoneLight),
  });

  // Chin plate.
  box(root, [0.24, 0.11, 0.10], [0, 0.45, -0.105], lod ? 0 : 0.022, C.linenDark);

  // Left eye (viewer's right, +X): cyan inset in a dark socket.
  const eyeR = [[-0.10, 0.01], [0.0, 0.07], [0.12, 0.03], [0.04, -0.05], [-0.06, -0.04]];
  root.extrude({
    poly: eyeR, depth: 0.065, bevel: lod ? 0 : 0.012, at: [0.115, 0.72, -0.115],
    color: ({ n }) => (n[2] < -0.6 ? C.stoneDeep : C.tealDark),
  });
  root.extrude({
    poly: eyeR.map(([x, y]) => [x * 0.70, y * 0.68]), depth: 0.055, bevel: lod ? 0.008 : 0.01,
    at: [0.118, 0.722, -0.155], color: ({ n }) => (n[2] < -0.6 ? C.cyan : C.cyanDeep),
  });

  // Right eye (viewer's left, -X): cracked away socket, brass repair strips.
  const eyeL = [[-0.11, 0.04], [-0.03, 0.08], [0.10, 0.02], [0.05, -0.06], [-0.06, -0.05], [-0.12, -0.01]];
  root.extrude({
    poly: eyeL, depth: 0.055, bevel: lod ? 0 : 0.01, at: [-0.12, 0.72, -0.11],
    color: ({ n }) => (n[2] < -0.6 ? C.stoneDeep : C.stoneDark),
  });
  box(root, [0.40, 0.048, 0.06], [-0.105, 0.732, -0.152], lod ? 0.01 : 0.012, C.brass, [0, 0, 27]);
  box(root, [0.30, 0.042, 0.055], [-0.13, 0.70, -0.158], lod ? 0.008 : 0.01, C.brassDark, [0, 0, -34]);
  if (!lod) {
    box(root, [0.048, 0.23, 0.055], [-0.085, 0.725, -0.152], 0.01, C.brassLight, [0, 0, 8]);
    // crack lines running off the broken eye
    box(root, [0.03, 0.24, 0.04], [-0.215, 0.87, -0.122], 0, C.stoneDeep, [0, 0, -24]);
    box(root, [0.025, 0.19, 0.04], [-0.105, 0.545, -0.128], 0, C.stoneDeep, [0, 0, 32]);
  }

  // Forehead rune (on the brow, front): brass diamond + chevrons + cyan chip.
  root.extrude({
    poly: diamondPoly(0.068, 0.10), depth: 0.055, bevel: lod ? 0 : 0.012,
    at: [0, 0.90, -0.155], color: C.brassLight,
  });
  root.extrude({
    poly: diamondPoly(0.032, 0.048), depth: 0.05, bevel: 0,
    at: [0, 0.90, -0.185], color: C.cyan,
  });
  box(root, [0.10, 0.032, 0.05], [-0.115, 0.875, -0.16], 0, C.brass, [0, 0, -32]);
  box(root, [0.10, 0.032, 0.05], [0.115, 0.875, -0.16], 0, C.brass, [0, 0, 32]);

  // 2 crooked shard horns (left taller, right shorter) angled outward from the corners.
  root.tube({
    points: [[-0.225, 0.94, 0.0], [-0.315, 1.065, 0.005], [-0.385, 1.115, 0.015]],
    radii: [0.085, 0.050, 0.005], seg: 4, phase: 22.5,
    color: ({ span }) => (span === 0 ? C.stoneLight : C.stone),
  });
  root.tube({
    points: [[0.232, 0.93, 0.0], [0.310, 1.025, 0.005], [0.365, 1.06, 0.01]],
    radii: [0.075, 0.045, 0.004], seg: 4, phase: 22.5,
    color: ({ span }) => (span === 0 ? C.stoneLight : C.stone),
  });
  // teal collar rings at horn bases
  box(root, [0.15, 0.055, 0.135], [-0.225, 0.97, 0.0], lod ? 0 : 0.014, C.tealDark, [0, 0, 50]);
  box(root, [0.14, 0.055, 0.13], [0.228, 0.958, 0.0], lod ? 0 : 0.014, C.tealDark, [0, 0, -50]);
  if (!lod) {
    // small brass cheek studs
    box(root, [0.06, 0.06, 0.05], [-0.225, 0.545, -0.11], 0.012, C.brass, [0, 0, 45]);
    box(root, [0.06, 0.06, 0.05], [0.235, 0.545, -0.11], 0.012, C.brass, [0, 0, 45]);
    // back rune mount plate (diamond)
    box(root, [0.20, 0.20, 0.05], [0, 0.66, 0.135], 0.015, C.tealDark, [0, 0, 45]);
  }

  settle([root]);
  return { parts: [root], solid: false, emissive: false };
}

// ---------------------------------------------------------------------------
// asset table & build / pack / sidecar
// ---------------------------------------------------------------------------
const DEFS = [
  {
    name: 'lair_archon_gate',
    target: [5.0, 4.8, 1.8],
    build: buildGate,
    aether_use: 'Rift-Archon lair ring gate: a carved stone-and-brass arch on stepped buttresses with cyan crystal inlays, framing the boss arena entrance.',
  },
  {
    name: 'lair_archon_pylon',
    target: [1.5, 4.5, 1.5],
    build: buildPylon,
    aether_use: 'Rift-Archon rune crystal pylon: a tapered octagonal stone pillar banded in brass and crowned with faceted storm-cyan crystal shards.',
  },
  {
    name: 'lair_archon_mirror_shard',
    target: [1.8, 3.2, 1.2],
    build: buildMirrorShard,
    aether_use: 'Rift-Archon leaning mirror shard: a cracked three-facet pale slab in a brass frame rising from a jagged stone base with support shards.',
  },
  {
    name: 'lair_archon_plinth',
    target: [2.2, 0.9, 2.2],
    build: buildPlinth,
    aether_use: 'Rift-Archon rune dais: a two-step octagonal stone plinth inlaid with a brass rune ring and a glowing cyan channel around a centre medallion.',
  },
  {
    name: 'lair_archon_rune_ring',
    target: [4.2, 0.04, 4.2],
    build: buildRuneRing,
    aether_use: 'Rift-Archon floor rune ring: a flat 4.2 m segmented stone circle with brass and cyan inlay arcs and low geometric rune studs.',
  },
  {
    name: 'trophy_archon_halo',
    target: [1.4, 1.4, 0.5],
    build: buildHalo,
    aether_use: 'Rift-Archon trophy halo: a broken brass ring missing a ninety-degree arc, set with cyan crystal inlays on a stone plinth with prongs and a rune plaque.',
  },
  {
    name: 'trophy_archon_mask',
    target: [0.8, 1.1, 0.6],
    build: buildMask,
    aether_use: 'Rift-Archon trophy mask: an elongated cracked stone mask on a small stand, one eye broken away and repaired with brass strips, one cyan eye and a forehead rune.',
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
  const nodeNames = nodes.map((n) => n.name ?? '');
  return { tris, min, max, size: [0, 1, 2].map((c) => max[c] - min[c]), nodeNames };
}

function rawStats(parts) {
  const b = bounds(parts);
  return { tris: parts.reduce((s, p) => s + p.tris.length, 0), min: b.min, max: b.max, size: b.size };
}

function buildAsset(def) {
  fs.mkdirSync(RAW, { recursive: true });
  const outDir = path.join(OUT, def.name);
  fs.mkdirSync(outDir, { recursive: true });
  const raw0 = path.join(RAW, `${def.name}_raw0.glb`);
  const raw1 = path.join(RAW, `${def.name}_raw1.glb`);
  const l0 = def.build(0);
  const l1 = def.build(1);
  writeProp(raw0, def.name, l0.parts);
  writeProp(raw1, def.name, l1.parts);
  const rs0 = rawStats(l0.parts);
  const rs1 = rawStats(l1.parts);
  const dev = rs0.size.map((v, i) => ((v - def.target[i]) / def.target[i]) * 100);
  console.log(`RAW ${def.name}: lod0=${rs0.tris} lod1=${rs1.tris} (${(rs1.tris / rs0.tris * 100).toFixed(1)}%) ` +
    `size=${rs0.size.map((v) => v.toFixed(2)).join('x')} dev=[${dev.map((v) => `${v >= 0 ? '+' : ''}${v.toFixed(1)}%`).join(', ')}] min_y=${rs0.min[1].toFixed(3)}`);

  pack(raw0, outDir, def.name);
  const tmp = path.join(RAW, '_lods');
  fs.mkdirSync(tmp, { recursive: true });
  pack(raw1, tmp, `${def.name}_auth1`);
  fs.copyFileSync(path.join(tmp, `${def.name}_auth1_lod0.glb`), path.join(outDir, `${def.name}_lod1.glb`));

  const s0 = worldStats(path.join(outDir, `${def.name}_lod0.glb`));
  const s1 = worldStats(path.join(outDir, `${def.name}_lod1.glb`));
  const hasEm = s0.nodeNames.includes('emissive_slot') && s1.nodeNames.includes('emissive_slot');
  if (def.build(0).emissive && !hasEm) throw new Error(`${def.name}: emissive_slot node missing from LOD0/LOD1`);

  const sidecar = {
    id: def.name,
    size_m: s0.size.map((v) => Number(v.toFixed(2))),
    place: 'floor',
    solid: def.build(0).solid,
    tris_lod0: s0.tris,
    tris_lod1: s1.tris,
    wave: 1,
    lane: 'W1-G',
    boss: 'RIFT_ARCHON',
    theme: 'lair',
    aether_use: def.aether_use,
    tags: ['lair', 'archon'],
  };
  if (hasEm) sidecar.emissive_slot = true;
  fs.writeFileSync(path.join(outDir, `${def.name}.json`), JSON.stringify(sidecar, null, 2) + '\n');
  console.log(`${def.name}: lod0=${s0.tris} lod1=${s1.tris} (${(s1.tris / s0.tris * 100).toFixed(1)}%) ` +
    `size=${s0.size.map((v) => v.toFixed(2)).join('x')} min_y=${s0.min[1].toFixed(3)} nodes=[${s0.nodeNames.join(',')}]`);
}

function main() {
  const want = process.argv.slice(2).filter((a) => !a.startsWith('-'));
  for (const def of DEFS) {
    if (want.length && !want.includes(def.name)) continue;
    buildAsset(def);
  }
}

main();
