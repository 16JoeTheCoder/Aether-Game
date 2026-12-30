// build_wave3_slapstick_a.mjs — Wave 3 lane W3-C (slapstick_more_a).
// Deterministic generator: authored LOD0 + authored LOD1 per asset, packed with lod.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds, rng, DEG, shade } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');
const REPO = path.resolve(PIPE, '../../..');
const FOLDER = 'slapstick_more_a';
const RAW = path.join(REPO, '_work/generated_assets', FOLDER, 'raw');
const OUT = path.join(REPO, 'aether/assets/models/generated', FOLDER);

const TAU = Math.PI * 2;

// ---- village slapstick palette (sRGB, saturation <= 0.60) ----
const C = {
  red: '#C85F55',
  redDark: '#A94E47',
  redLight: '#D97A6F',
  linen: '#D9C9A8',
  linenDark: '#C2B08C',
  linenLight: '#E3D6B8',
  brass: '#B38C52',
  brassDark: '#93713E',
  brassLight: '#C4A268',
  teal: '#395463',
  tealBody: '#43606F',
  tealDark: '#2D434F',
  tealLight: '#4E6877',
  timber: '#6B4A32',
  timberDark: '#563A28',
  timberLight: '#856345',
  timberMid: '#7A573C',
  stone: '#8A8172',
  stoneDark: '#6F685C',
  stoneLight: '#A39A88',
  orange: '#D48F58',
  orangeDark: '#BA7E4C',
  rope: '#9B8A6A',
  ropeDark: '#827252',
  iron: '#4A5158',
  ironDark: '#3E444B',
  ink: '#2E3330',
  peel: '#D6C36B',
  peelDark: '#C2AC58',
  peelPale: '#E2D49B',
  peelBrown: '#83633A',
  stemBrown: '#6E5333',
  sand: '#C8B78F',
  damp: '#3C505B',
};

const addBox = (p, size, at, bevel, color, rot = [0, 0, 0]) =>
  p.box({ size, at, bevel, color, rot });
const ringRect = (dr, dy) => [[-dr, -dy], [dr, dy], [dr, -dy], [-dr, dy]];
const ringBox = (dr, dy) => [[-dr, -dy], [dr, -dy], [dr, dy], [-dr, dy]];

function xfP(p, { rot = [0, 0, 0], at = [0, 0, 0], pivot = [0, 0, 0] }) {
  let [x, y, z] = [p[0] - pivot[0], p[1] - pivot[1], p[2] - pivot[2]];
  const [rx, ry, rz] = rot.map((d) => d * DEG);
  [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
  [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)];
  [x, z] = [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)];
  return [x + pivot[0] + at[0], y + pivot[1] + at[1], z + pivot[2] + at[2]];
}

function warpPart(part, { rot = [0, 0, 0], at = [0, 0, 0], pivot = [0, 0, 0], ground = false, centerX = false, centerZ = false } = {}) {
  for (const t of part.tris) t.v = t.v.map((p) => xfP(p, { rot, at, pivot }));
  const b = bounds([part]);
  const dy = ground ? -b.min[1] : 0;
  const dx = centerX ? -(b.min[0] + b.max[0]) / 2 : 0;
  const dz = centerZ ? -(b.min[2] + b.max[2]) / 2 : 0;
  if (dy || dx || dz) for (const t of part.tris) t.v = t.v.map((p) => [p[0] + dx, p[1] + dy, p[2] + dz]);
}

function mergePart(dst, src) {
  dst.tris.push(...src.tris);
  return dst;
}

function deform(part, fn) {
  for (const t of part.tris) t.v = t.v.map(fn);
}

function finish(part, { ground = true, centerX = true, centerZ = true } = {}) {
  const b = bounds([part]);
  const dx = centerX ? -(b.min[0] + b.max[0]) / 2 : 0;
  const dy = ground ? -b.min[1] : 0;
  const dz = centerZ ? -(b.min[2] + b.max[2]) / 2 : 0;
  for (const t of part.tris) t.v = t.v.map((p) => [p[0] + dx, p[1] + dy, p[2] + dz]);
}

/** Vertical helix spring (closed tube). */
function coil(part, { x = 0, z = 0, y0, height, turns, coilR, tubeR, ptsPerTurn, seg, color, phase = 0 }) {
  const n = Math.round(turns * ptsPerTurn);
  const pts = [];
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    const a = phase + t * turns * TAU;
    pts.push([x + coilR * Math.cos(a), y0 + t * height, z + coilR * Math.sin(a)]);
  }
  const perTurn = ptsPerTurn;
  part.tube({
    points: pts, radii: tubeR, seg, phase: 45,
    color: typeof color === 'function' ? (f) => color(f.span, perTurn) : color,
  });
}

// ===========================================================================
// 1. slap_giant_mallet — 1.5 x 2.4 x 1.2 — barrel head-up comedic mallet
// ===========================================================================
function starPoly(outer, inner, points = 5) {
  const out = [];
  for (let i = 0; i < points * 2; i += 1) {
    const a = (i * Math.PI) / points - Math.PI / 2;
    const r = i % 2 === 0 ? outer : inner;
    out.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return out;
}

function buildGiantMallet(lod) {
  const p = new Part('slap_giant_mallet', [0, 0, 0]);
  const hy = 1.80;

  // ---- chunky stone base + timber plinth ----
  if (!lod) {
    addBox(p, [1.14, 0.30, 0.94], [0, 0.15, 0], 0.055, C.stone);
    addBox(p, [1.02, 0.10, 0.84], [0, 0.05, 0], 0.025, C.stoneDark);
    addBox(p, [0.88, 0.22, 0.72], [0, 0.39, 0], 0.035, C.timberDark);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      addBox(p, [0.17, 0.19, 0.17], [sx * 0.38, 0.34, sz * 0.30], 0, C.timber, [0, 0, sx * 2]);
      p.ico({ r: 0.038, detail: 0, at: [sx * 0.38, 0.445, sz * 0.30], scale: [1, 0.8, 1], color: C.brass });
    }
    // front brass plate with bolts
    addBox(p, [0.38, 0.13, 0.035], [0, 0.16, -0.475], 0, C.brass);
    for (const sx of [-1, 1]) p.ico({ r: 0.032, detail: 0, at: [sx * 0.13, 0.16, -0.495], scale: [1, 1, 0.5], color: C.brassDark });
    // rope collar at handle foot
    p.ring({ R: 0.158, section: ringBox(0.038, 0.035), seg: 10, at: [0, 0.53, 0], color: C.rope });
  } else {
    addBox(p, [1.14, 0.30, 0.94], [0, 0.15, 0], 0, C.stone);
    addBox(p, [0.88, 0.24, 0.72], [0, 0.40, 0], 0, C.timberDark);
    for (const sx of [-1, 1]) addBox(p, [0.17, 0.19, 0.17], [sx * 0.38, 0.34, 0.30 * sx], 0, C.timber);
    p.ring({ R: 0.158, section: ringBox(0.038, 0.04), seg: 8, at: [0, 0.53, 0], color: C.rope });
  }

  // ---- thick handle ----
  p.tube({
    points: [[0, 0.34, 0], [0, 1.10, 0], [0, 1.86, 0]],
    radii: [0.142, 0.13, 0.122], seg: lod ? 6 : 10, phase: 45, color: C.timberMid,
  });
  // rope wrap rings
  const wrapY = lod ? [0.74, 0.92] : [0.72, 0.80, 0.88, 0.96, 1.04];
  for (const y of wrapY) {
    p.ring({
      R: 0.134, section: ringBox(0.034, 0.035), seg: lod ? 8 : 10, at: [0, y, 0], color: C.rope,
    });
  }
  if (!lod) {
    p.ico({ r: 0.072, detail: 0, at: [0.09, 0.84, -0.10], scale: [1.1, 0.9, 0.9], color: C.ropeDark });
    p.tube({
      points: [[0.10, 0.80, -0.11], [0.15, 0.68, -0.13], [0.13, 0.56, -0.11]],
      radii: [0.026, 0.022, 0.013], seg: 5, phase: 45, color: C.ropeDark,
    });
  }

  // ---- barrel head, axis along X ----
  const barrel = lod
    ? [[0.40, -0.70], [0.51, -0.62], [0.565, 0], [0.51, 0.62], [0.40, 0.70]]
    : [[0.40, -0.70], [0.485, -0.67], [0.535, -0.54], [0.565, -0.30], [0.575, 0], [0.565, 0.30], [0.535, 0.54], [0.485, 0.67], [0.40, 0.70]];
  p.lathe({
    profile: barrel, seg: lod ? 10 : 14, phase: 0, rot: [0, 0, -90], at: [0, hy, 0],
    color: ({ side, band }) => {
      if (side === -1 || band === barrel.length - 1) return C.timberDark;
      return side % 3 === 0 ? C.timber : side % 3 === 1 ? C.timberMid : C.timberLight;
    },
  });
  // brass end bands
  for (const sx of [-1, 1]) {
    p.ring({
      R: 0.545, section: ringBox(0.042, 0.085), seg: lod ? 10 : 14,
      rot: [0, 0, 90], at: [sx * 0.585, hy, 0], color: C.brass,
    });
  }
  // target faces on both ends (±X)
  for (const sx of [-1, 1]) {
    const xFace = sx * 0.705;
    const rotFace = [0, 0, sx > 0 ? -90 : 90]; // local +Y -> ±X (proud of barrel end)
    // red centre disc
    p.lathe({
      profile: [[0, -0.022], [0.205, -0.022], [0.22, 0], [0.205, 0.022], [0, 0.022]],
      seg: lod ? 10 : 12, rot: rotFace, at: [xFace, hy, 0], color: C.red,
    });
    // orange target ring
    p.ring({
      R: 0.305, section: ringBox(0.068, 0.026), seg: lod ? 10 : 12,
      rot: [0, 0, 90], at: [sx * 0.712, hy, 0], color: C.orange,
    });
    // orange star
    p.extrude({
      poly: starPoly(0.155, 0.066, 5), depth: 0.045, bevel: 0,
      rot: [0, 90, 0], at: [sx * 0.728, hy, 0], color: C.orange,
    });
  }
  // patched plank (top-front) + missing plank slot (lower front)
  const th1 = 25 * DEG;
  addBox(p, [0.32, 0.05, 0.33], [0.06, hy + 0.575 * Math.cos(th1), -0.575 * Math.sin(th1)], 0, C.linen, [-25, 0, 0]);
  if (!lod) {
    for (const [dx, dz] of [[-0.11, -0.11], [0.11, -0.11], [-0.11, 0.11], [0.11, 0.11]]) {
      p.ico({ r: 0.024, detail: 0, at: [0.06 + dx, hy + 0.605 * Math.cos(th1) + dz * Math.sin(th1), -0.605 * Math.sin(th1) + dz * Math.cos(th1)], scale: [1, 0.5, 1], color: C.brassDark });
    }
  }
  const th2 = 66 * DEG;
  addBox(p, [0.30, 0.042, 0.13], [-0.02, hy + 0.575 * Math.cos(th2), -0.575 * Math.sin(th2)], 0, C.ink, [-66, 0, 0]);
  // second small patch on back
  const th3 = 150 * DEG;
  addBox(p, [0.22, 0.045, 0.26], [-0.16, hy + 0.575 * Math.cos(th3), -0.575 * Math.sin(th3)], 0, C.timberLight, [-150, 0, 0]);

  finish(p, { ground: true, centerX: true, centerZ: true });
  return { part: p, solid: true };
}

// ===========================================================================
// 2. slap_banana_peel — 0.9 x 0.5 x 0.9 — giant comic trip-hazard peel
// ===========================================================================
function buildBananaPeel(lod) {
  const p = new Part('slap_banana_peel', [0, 0, 0]);

  const peelColor = (tipFrom) => ({ n, span }) => {
    if (span >= tipFrom) return span === tipFrom && n[1] < -0.1 ? C.peelBrown : C.stemBrown;
    if (n[1] > 0.22) return span % 3 === 0 ? C.peel : C.peelDark;
    if (n[1] < -0.12) return C.peelPale;
    return C.peelDark;
  };

  const seg = lod ? 5 : 8;
  // helper: flap along radial direction phi (degrees, x=cos, z=sin)
  const flap = (phiDeg, spec, reach = 1.32) => {
    const a = phiDeg * DEG;
    const cx = Math.cos(a), cz = Math.sin(a);
    const usePts = lod && spec.length > 5 ? spec.filter((_, i) => i === 0 || i === 2 || i === spec.length - 2 || i === spec.length - 1) : spec;
    const up = lod && spec.length > 5 ? usePts : spec;
    p.tube({
      points: up.map(([r, y]) => [cx * r * reach, y, cz * r * reach]),
      radii: up.map(([, , rr]) => rr * 1.04),
      seg, phase: 45,
      color: peelColor(up.length - 2),
    });
  };

  // 4 thick curved flaps at diagonals (one raised tall curl: front-left)
  flap(-135, [
    [0.055, 0.16, 0.075], [0.16, 0.12, 0.10], [0.30, 0.105, 0.09],
    [0.40, 0.17, 0.072], [0.42, 0.30, 0.058], [0.37, 0.41, 0.046], [0.29, 0.465, 0.030],
  ]);
  flap(-45, [
    [0.05, 0.155, 0.072], [0.15, 0.105, 0.098], [0.29, 0.10, 0.092],
    [0.40, 0.115, 0.074], [0.45, 0.155, 0.048], [0.47, 0.21, 0.026],
  ]);
  flap(45, [
    [0.05, 0.15, 0.07], [0.16, 0.105, 0.095], [0.30, 0.10, 0.088],
    [0.41, 0.12, 0.068], [0.45, 0.175, 0.044], [0.46, 0.23, 0.024],
  ]);
  flap(135, [
    [0.05, 0.15, 0.07], [0.15, 0.105, 0.094], [0.29, 0.10, 0.090],
    [0.39, 0.125, 0.070], [0.425, 0.185, 0.044], [0.43, 0.25, 0.024],
  ]);

  // centre stem + brown tip
  p.lathe({
    profile: lod
      ? [[0, 0.015], [0.10, 0.015], [0.095, 0.14], [0.065, 0.30], [0, 0.34]]
      : [[0, 0.015], [0.10, 0.015], [0.105, 0.07], [0.098, 0.15], [0.082, 0.23], [0.068, 0.30], [0.055, 0.34], [0, 0.34]],
    seg: lod ? 6 : 10, phase: 15,
    color: ({ band }) => (band <= 1 ? C.peelPale : band >= 4 ? C.peelDark : C.peel),
  });
  p.lathe({
    profile: lod
      ? [[0, 0.32], [0.06, 0.32], [0.072, 0.37], [0.035, 0.415], [0, 0.42]]
      : [[0, 0.32], [0.055, 0.32], [0.072, 0.35], [0.07, 0.39], [0.045, 0.42], [0.02, 0.435], [0, 0.435]],
    seg: lod ? 6 : 8, phase: 0, color: C.stemBrown,
  });

  // pale inner peel strips between flaps + squashed base pad
  p.ico({
    r: 0.19, detail: lod ? 0 : 1, at: [0, 0.085, 0], scale: [1.05, 0.42, 1.05],
    color: C.peelPale,
  });
  const stripAngles = lod ? [90, 270] : [90, 270, 0, 180];
  for (const aDeg of stripAngles) {
    const a = aDeg * DEG;
    const cx = Math.cos(a), cz = Math.sin(a);
    p.tube({
      points: [[cx * 0.05, 0.11, cz * 0.05], [cx * 0.19, 0.075, cz * 0.19], [cx * 0.30, 0.08, cz * 0.30]],
      radii: [0.045, 0.042, 0.018], seg: lod ? 4 : 5, phase: 45,
      color: ({ n }) => (n[1] > 0.1 ? C.linenLight : C.peelPale),
    });
  }
  // dried brown collar ring around stem foot
  p.ring({
    R: 0.115, section: ringBox(0.026, 0.025), seg: lod ? 8 : 10, at: [0, 0.16, 0],
    color: C.peelBrown,
  });
  // brown spots on flap tops
  const spots = lod
    ? [[0.20, 0.20, 0.20, 0.036]]
    : [[0.21, 0.198, 0.21, 0.040], [-0.21, 0.198, 0.21, 0.038], [0.21, 0.198, -0.21, 0.036], [-0.21, 0.21, -0.21, 0.034]];
  for (const [x, y, z, rr] of spots) {
    p.ico({ r: rr, detail: 0, at: [x, y, z], scale: [1.2, 0.45, 1.2], color: C.peelBrown });
  }

  finish(p, { ground: true, centerX: true, centerZ: true });
  return { part: p, solid: false };
}

// ===========================================================================
// 3. slap_trampoline — 2.8 x 1.0 x 2.8 — crate-lid spring pad with sandbags
// ===========================================================================
function buildTrampoline(lod) {
  const p = new Part('slap_trampoline', [0, 0, 0]);

  // ---- stone plinth + timber base ring ----
  p.lathe({
    profile: lod
      ? [[0, 0], [1.15, 0], [1.22, 0.04], [1.20, 0.13], [1.10, 0.15], [0, 0.15]]
      : [[0, 0], [1.13, 0], [1.21, 0.035], [1.22, 0.10], [1.19, 0.14], [1.10, 0.155], [0, 0.155]],
    seg: lod ? 12 : 16, phase: 0,
    color: ({ band }) => (band <= 1 ? C.stoneDark : C.stone),
  });
  p.lathe({
    profile: lod
      ? [[0, 0.13], [1.06, 0.13], [1.12, 0.17], [1.11, 0.27], [1.02, 0.30], [0, 0.30]]
      : [[0, 0.13], [1.04, 0.13], [1.12, 0.16], [1.14, 0.21], [1.12, 0.27], [1.04, 0.30], [0, 0.30]],
    seg: lod ? 10 : 12, phase: 0,
    color: ({ side }) => (side < 0 || side % 2 === 0 ? C.timber : C.timberDark),
  });
  // brass bolts around the timber ring
  const boltN = lod ? 4 : 8;
  for (let k = 0; k < boltN; k += 1) {
    const a = ((k * 360) / boltN + 22) * DEG;
    p.ico({ r: 0.046, detail: 0, at: [1.15 * Math.cos(a), 0.215, 1.15 * Math.sin(a)], scale: [0.7, 0.9, 0.7], color: C.brass });
  }

  // ---- 6 chunky coil springs (pad lifted ~0.5 m) ----
  for (let k = 0; k < 6; k += 1) {
    const a = (k * 60 + 30) * DEG;
    const x = 0.84 * Math.cos(a), z = 0.84 * Math.sin(a);
    coil(p, {
      x, z, y0: 0.28, height: lod ? 0.55 : 0.54, turns: lod ? 1.25 : 1.75,
      coilR: 0.078, tubeR: 0.058, ptsPerTurn: lod ? 5 : 7, seg: lod ? 4 : 6, phase: a,
      color: (span) => (Math.floor(span / 4) % 2 ? C.brass : C.tealBody),
    });
  }

  // ---- taut hide-lid pad ----
  p.lathe({
    profile: lod
      ? [[0, 0.80], [1.10, 0.80], [1.26, 0.86], [1.29, 0.92], [1.22, 0.98], [0.9, 1.0], [0, 1.0]]
      : [[0, 0.80], [1.08, 0.80], [1.20, 0.825], [1.275, 0.865], [1.30, 0.91], [1.28, 0.955], [1.22, 0.985], [1.05, 0.998], [0.5, 1.0], [0, 1.0]],
    seg: lod ? 12 : 16, phase: 0,
    color: ({ band, side }) => {
      const topBand = lod ? 5 : 8;
      if (band >= topBand || band === (lod ? 4 : 7)) {
        return side % 2 === 0 ? C.linen : C.linenDark;
      }
      if (band <= 1) return C.linenDark;
      return C.linen;
    },
  });
  // brass rim band
  p.ring({
    R: 1.285, section: ringBox(0.038, 0.048), seg: lod ? 12 : 16, at: [0, 0.915, 0], color: C.brass,
  });
  // orange target ring + centre dot on the pad top
  p.ring({
    R: 0.82, section: [[-0.068, -0.012], [0.068, -0.012], [0.068, 0.022], [-0.068, 0.022]],
    seg: lod ? 12 : 16, at: [0, 1.002, 0], color: C.orange,
  });
  p.lathe({
    profile: [[0, 0.995], [0.17, 0.995], [0.19, 1.008], [0.17, 1.022], [0, 1.022]],
    seg: lod ? 10 : 12, color: C.orange,
  });

  // ---- zigzag rope lacing around the pad edge ----
  {
    const N = lod ? 16 : 24;
    const pts = [];
    for (let i = 0; i <= N; i += 1) {
      const a = (i / N) * TAU;
      const y = i % 2 === 0 ? 0.87 : 0.962;
      pts.push([1.312 * Math.cos(a), y, 1.312 * Math.sin(a)]);
    }
    p.tube({ points: pts, radii: 0.027, seg: lod ? 3 : 4, phase: 45, color: C.rope });
  }

  // ---- short rope handles (4 sides, ±X and ±Z) ----
  const handleAngles = lod ? [0, 90, 180, 270] : [0, 90, 180, 270];
  for (const aDeg of handleAngles) {
    const a = aDeg * DEG;
    const cx = Math.cos(a), cz = Math.sin(a);
    const tx = -Math.sin(a), tz = Math.cos(a);
    const pt = (r, y, off) => [cx * r + tx * off, y, cz * r + tz * off];
    const pts = lod
      ? [pt(1.27, 0.88, -0.14), pt(1.40, 0.90, 0), pt(1.27, 0.88, 0.14)]
      : [pt(1.25, 0.88, -0.17), pt(1.39, 0.895, -0.10), pt(1.42, 0.90, 0.0), pt(1.39, 0.895, 0.10), pt(1.25, 0.88, 0.17)];
    p.tube({ points: pts, radii: lod ? [0.036, 0.036, 0.036] : [0.038, 0.035, 0.034, 0.035, 0.038], seg: lod ? 4 : 5, phase: 45, color: C.rope });
  }

  // ---- 2 sandbag weights on the base ring (front diagonals) ----
  for (const sx of [-1, 1]) {
    const bx = sx * 0.64, bz = -0.82;
    p.ico({
      r: 1, detail: lod ? 0 : 1, at: [bx, 0.47, bz], rot: [0, sx * 24, 0],
      scale: [0.29, 0.19, 0.23],
      radius: (d) => 1 + 0.05 * Math.sin(d[0] * 7 + d[2] * 5),
      color: C.sand,
    });
    p.ring({
      R: 0.235, section: ringBox(0.024, 0.032), seg: lod ? 8 : 10,
      at: [bx, 0.47, bz], scale: [1.08, 1, 0.9], color: C.rope,
    });
    if (!lod) {
      // tied neck tuft on top of bag
      p.ico({ r: 0.05, detail: 0, at: [bx + sx * 0.05, 0.67, bz], scale: [1.1, 0.8, 1], color: C.ropeDark });
    }
  }

  finish(p, { ground: true, centerX: true, centerZ: true });
  return { part: p, solid: true };
}

// ===========================================================================
// 4. slap_launch_spring — 1.2 x 1.2 x 1.2 — vertical coil launcher
// ===========================================================================
function buildLaunchSpring(lod) {
  const p = new Part('slap_launch_spring', [0, 0, 0]);

  // ---- heavy base block ----
  if (!lod) {
    addBox(p, [1.10, 0.26, 1.10], [0, 0.13, 0], 0.04, C.timber);
    addBox(p, [1.14, 0.06, 1.14], [0, 0.03, 0], 0.015, C.timberDark);
    // corner iron caps + brass bolts
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      addBox(p, [0.15, 0.075, 0.15], [sx * 0.47, 0.278, sz * 0.47], 0, C.iron);
      p.ico({ r: 0.036, detail: 0, at: [sx * 0.47, 0.322, sz * 0.47], scale: [1, 0.8, 1], color: C.brass });
    }
    // front brass plate with bolts
    addBox(p, [0.46, 0.16, 0.035], [0, 0.13, -0.562], 0, C.brass);
    for (const sx of [-1, 1]) p.ico({ r: 0.030, detail: 0, at: [sx * 0.16, 0.13, -0.582], scale: [1, 1, 0.5], color: C.brassDark });
    // side rope/iron straps
    for (const sz of [-1, 1]) addBox(p, [1.11, 0.05, 0.07], [0, 0.13, sz * 0.30], 0, C.ironDark);
  } else {
    addBox(p, [1.12, 0.28, 1.12], [0, 0.14, 0], 0, C.timber);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      p.ico({ r: 0.042, detail: 0, at: [sx * 0.46, 0.28, sz * 0.46], scale: [1, 0.7, 1], color: C.brass });
    }
    addBox(p, [0.44, 0.15, 0.04], [0, 0.14, -0.56], 0, C.brass);
  }

  // ---- 4-turn thick teal/brass coil spring ----
  coil(p, {
    y0: 0.25, height: 0.60, turns: 4, coilR: 0.30, tubeR: 0.050,
    ptsPerTurn: lod ? 4 : 8, seg: lod ? 5 : 8, phase: 0,
    color: (span, perTurn) => (Math.floor(span / (perTurn / 2)) % 2 ? C.brass : C.tealBody),
  });
  // spring end collars
  for (const y of [0.29, 0.82]) {
    p.ring({
      R: 0.315, section: ringBox(0.04, 0.04), seg: lod ? 8 : 12, at: [0, y, 0],
      color: y < 0.5 ? C.tealDark : C.brass,
    });
  }

  // ---- top plunger plate ----
  p.lathe({
    profile: lod
      ? [[0, 0.83], [0.42, 0.83], [0.45, 0.86], [0.42, 0.90], [0, 0.90]]
      : [[0, 0.83], [0.40, 0.83], [0.44, 0.848], [0.455, 0.875], [0.44, 0.898], [0.40, 0.905], [0, 0.905]],
    seg: lod ? 10 : 14, phase: 0,
    color: ({ band }) => (band <= 1 ? C.tealDark : C.teal),
  });

  // ---- padded web-red/linen pad ----
  p.lathe({
    profile: lod
      ? [[0, 0.885], [0.42, 0.885], [0.48, 0.915], [0.495, 0.96], [0.46, 1.035], [0.36, 1.095], [0.18, 1.14], [0, 1.15]]
      : [[0, 0.885], [0.42, 0.885], [0.465, 0.90], [0.495, 0.93], [0.502, 0.965], [0.485, 1.005], [0.45, 1.045], [0.385, 1.088], [0.29, 1.12], [0.15, 1.142], [0, 1.148]],
    seg: lod ? 12 : 16, phase: 0,
    color: ({ band }) => {
      if (lod) return band <= 1 ? C.redDark : band === 2 ? C.linen : C.red;
      if (band <= 1) return C.redDark;
      if (band === 3 || band === 4) return C.linen;
      return C.red;
    },
  });
  // orange up-chevron pictogram on the pad top (points to +Z = "up" viewed from front)
  const chevY = 1.135;
  addBox(p, [0.085, 0.055, 0.30], [-0.108, chevY, -0.055], 0, C.orange, [0, 35, 0]);
  addBox(p, [0.085, 0.055, 0.30], [0.108, chevY, -0.055], 0, C.orange, [0, -35, 0]);
  if (!lod) {
    // 4 brass studs on the pad rim
    for (let k = 0; k < 4; k += 1) {
      const a = (k * 90 + 45) * DEG;
      p.ico({ r: 0.032, detail: 0, at: [0.492 * Math.cos(a), 0.955, 0.492 * Math.sin(a)], scale: [1, 1, 1], color: C.brass });
    }
  }

  // ---- side pull-lever with rope tassel (+X) ----
  addBox(p, [0.11, 0.14, 0.18], [0.565, 0.17, 0.10], 0, C.ironDark);
  p.tube({
    points: [[0.60, 0.22, 0.10], [0.655, 0.56, 0.14], [0.635, 0.88, 0.18]],
    radii: [0.038, 0.034, 0.030], seg: lod ? 4 : 6, phase: 45, color: C.timberLight,
  });
  p.ico({ r: lod ? 0.070 : 0.078, detail: lod ? 0 : 1, at: [0.635, 0.90, 0.18], scale: [1, 0.9, 1], color: C.red });
  if (!lod) {
    p.ico({ r: 0.045, detail: 0, at: [0.64, 0.845, 0.18], color: C.brass });
  }
  // rope tassel hanging from the knob
  p.tube({
    points: [[0.635, 0.83, 0.19], [0.675, 0.72, 0.22], [0.645, 0.61, 0.20], [0.665, 0.53, 0.17]],
    radii: [0.022, 0.030, 0.026, 0.013],
    seg: lod ? 4 : 5, phase: 45,
    color: C.rope,
  });

  finish(p, { ground: true, centerX: true, centerZ: true });
  return { part: p, solid: true };
}

// ===========================================================================
// build + pack + sidecar
// ===========================================================================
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

const TARGETS = {
  slap_giant_mallet: [1.5, 2.4, 1.2],
  slap_banana_peel: [0.9, 0.5, 0.9],
  slap_trampoline: [2.8, 1.0, 2.8],
  slap_launch_spring: [1.2, 1.2, 1.2],
};

const DEFS = [
  {
    name: 'slap_giant_mallet', parts: buildGiantMallet, place: 'floor', solid: true,
    meta: {
      aether_use: 'Giant comedic mallet standing head-up on a stone base, used as a bonk-ready slapstick village hazard.',
      wave: 3, lane: 'W3-C', theme: 'village', tags: ['slapstick', 'village'],
    },
  },
  {
    name: 'slap_banana_peel', parts: buildBananaPeel, place: 'floor', solid: false,
    meta: {
      aether_use: 'Oversized comic banana peel splayed on the ground as a trip-hazard slapstick prop.',
      wave: 3, lane: 'W3-C', theme: 'village', tags: ['slapstick', 'village'],
    },
  },
  {
    name: 'slap_trampoline', parts: buildTrampoline, place: 'floor', solid: true,
    meta: {
      aether_use: 'Crate-lid spring pad trampoline with rope lacing and sandbag weights for bouncing slapstick stunts.',
      wave: 3, lane: 'W3-C', theme: 'village', tags: ['slapstick', 'village'],
    },
  },
  {
    name: 'slap_launch_spring', parts: buildLaunchSpring, place: 'floor', solid: true,
    meta: {
      aether_use: 'Vertical coil launcher with padded plunger pad, up-chevron pictogram and side pull-lever.',
      wave: 3, lane: 'W3-C', theme: 'village', tags: ['slapstick', 'village'],
    },
  },
];

function buildAsset(def) {
  fs.mkdirSync(RAW, { recursive: true });
  const outDir = path.join(OUT, def.name);
  fs.mkdirSync(outDir, { recursive: true });
  const raw0 = path.join(RAW, `${def.name}_raw0.glb`);
  const raw1 = path.join(RAW, `${def.name}_raw1.glb`);
  writeProp(raw0, def.name, [def.parts(false).part]);
  writeProp(raw1, def.name, [def.parts(true).part]);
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
  const tgt = TARGETS[def.name];
  const dev = s0.size.map((v, i) => (((v - tgt[i]) / tgt[i]) * 100).toFixed(1) + '%').join(',');
  console.log(`${def.name}: lod0=${s0.tris} lod1=${s1.tris} (${(s1.tris / s0.tris * 100).toFixed(1)}%) size=${s0.size.map((v) => v.toFixed(2)).join('x')} min_y=${s0.min[1].toFixed(3)} dev=[${dev}]`);
}

for (const def of DEFS) buildAsset(def);
void rng; void shade;
