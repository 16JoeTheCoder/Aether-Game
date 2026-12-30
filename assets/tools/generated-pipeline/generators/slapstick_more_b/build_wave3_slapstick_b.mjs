// build_wave3_slapstick_b.mjs — Wave 3 lane W3-D (slapstick_more_b).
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
const FOLDER = 'slapstick_more_b';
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
  moss: '#5D744A',
  mossDark: '#4C603C',
  sand: '#C8B78F',
  damp: '#3C505B',
  gaugeFace: '#DDD0AC',
};

const addBox = (p, size, at, bevel, color, rot = [0, 0, 0]) =>
  p.box({ size, at, bevel, color, rot });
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

// ===========================================================================
// 1. slap_padded_post — 0.9 x 2.4 x 0.9 — striped padded bouncy post
// ===========================================================================
function buildPaddedPost(lod) {
  const p = new Part('slap_padded_post', [0, 0, 0]);

  // ---- broad stone base ----
  p.lathe({
    profile: lod
      ? [[0, 0], [0.45, 0], [0.48, 0.04], [0.44, 0.15], [0, 0.16]]
      : [[0, 0], [0.44, 0], [0.48, 0.03], [0.47, 0.11], [0.42, 0.155], [0.34, 0.16], [0, 0.16]],
    seg: lod ? 10 : 14, phase: 0,
    color: ({ band }) => (band <= 1 ? C.stoneDark : C.stone),
  });
  p.lathe({
    profile: lod
      ? [[0, 0.14], [0.40, 0.14], [0.36, 0.27], [0, 0.28]]
      : [[0, 0.14], [0.41, 0.14], [0.42, 0.20], [0.39, 0.25], [0.34, 0.275], [0, 0.28]],
    seg: lod ? 10 : 14, phase: 0,
    color: ({ band }) => (band >= 2 ? C.stoneLight : C.stone),
  });
  // base bolts around upper stone
  const baseBoltN = lod ? 2 : 4;
  for (let k = 0; k < baseBoltN; k += 1) {
    const a = (k * (360 / baseBoltN) + 45) * DEG;
    p.ico({ r: 0.038, detail: 0, at: [0.33 * Math.cos(a), 0.28, 0.33 * Math.sin(a)], scale: [1, 0.75, 1], color: C.brass });
  }

  // ---- timber post + chunky collar block ----
  addBox(p, [0.26, 0.66, 0.26], [0, 0.55, 0], lod ? 0 : 0.018, C.timber);
  if (!lod) {
    addBox(p, [0.035, 0.24, 0.014], [-0.07, 0.44, -0.133], 0, C.timberDark);
    addBox(p, [0.04, 0.24, 0.014], [0.065, 0.44, -0.133], 0, C.timberLight);
  }
  addBox(p, [0.46, 0.13, 0.46], [0, 0.33, 0], lod ? 0 : 0.03, C.timberDark);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    p.ico({ r: 0.037, detail: 0, at: [sx * 0.165, 0.398, sz * 0.165], scale: [1, 0.7, 1], color: C.brass });
  }

  // ---- thick striped padded sleeve (5 stripes red/linen), with one dent on +X ----
  const pad = new Part('pad');
  const padProfile = lod
    ? [
      [0.30, 0.56], [0.345, 0.71], [0.30, 0.86], [0.345, 1.01],
      [0.30, 1.16], [0.345, 1.31], [0.30, 1.46], [0.345, 1.61], [0.30, 1.76],
      [0.345, 1.91], [0.30, 2.06],
    ]
    : [
      [0.30, 0.56], [0.345, 0.71], [0.30, 0.86], [0.345, 1.01],
      [0.30, 1.16], [0.345, 1.31], [0.30, 1.46], [0.345, 1.61], [0.30, 1.76],
      [0.345, 1.91], [0.30, 2.06],
    ];
  void padProfile;
  const prof = [
    [0.30, 0.56], [0.345, 0.70], [0.30, 0.86], [0.345, 1.01],
    [0.30, 1.16], [0.345, 1.31], [0.30, 1.46], [0.345, 1.61], [0.30, 1.76],
    [0.345, 1.91], [0.30, 2.06],
  ];
  pad.lathe({
    profile: prof, seg: lod ? 10 : 14, phase: 0,
    color: ({ band }) => {
      const stripe = Math.floor(band / 2);
      return stripe % 2 === 0 ? C.red : C.linen;
    },
  });
  // dent on the right (+X) around y = 1.02
  deform(pad, ([x, y, z]) => {
    if (x < 0.05) return [x, y, z];
    const w = Math.exp(-(((y - 1.02) / 0.14) ** 2) - (((z + 0.02) / 0.17) ** 2));
    return [x * (1 - 0.42 * w), y, z];
  });
  mergePart(p, pad);

  // ---- rope ties + knots + tails ----
  const tieYs = lod ? [0.86, 1.46, 1.78] : [0.86, 1.46, 1.78];
  for (const y of tieYs) {
    p.ring({
      R: 0.318, section: ringBox(0.030, 0.032), seg: lod ? 10 : 14, at: [0, y, 0], color: C.rope,
    });
  }
  const knots = lod ? [[0.86, 155]] : [[0.86, 155], [1.78, 172]];
  for (const [y, aDeg] of knots) {
    const a = aDeg * DEG;
    const kx = 0.328 * Math.sin(a), kz = 0.328 * Math.cos(a);
    p.ico({ r: 0.058, detail: 0, at: [kx, y, kz], scale: [1.05, 0.9, 0.9], color: C.ropeDark });
    if (y < 1) {
      p.tube({
        points: [[kx, y - 0.02, kz], [kx + 0.03, y - 0.12, kz - 0.04], [kx + 0.015, y - 0.22, kz - 0.03]],
        radii: [0.024, 0.021, 0.012], seg: lod ? 4 : 5, phase: 45, color: C.ropeDark,
      });
      if (!lod) {
        p.tube({
          points: [[kx + 0.03, y - 0.02, kz + 0.02], [kx + 0.07, y - 0.10, kz - 0.01], [kx + 0.06, y - 0.19, kz - 0.02]],
          radii: [0.022, 0.019, 0.011], seg: 5, phase: 45, color: C.ropeDark,
        });
      }
    }
  }

  // ---- brass studs around the stripes ----
  const studs = lod
    ? [[152, 1.01], [208, 1.01], [120, 1.01], [240, 1.01]]
    : [[152, 1.01], [208, 1.01], [118, 1.01], [242, 1.01], [148, 1.61], [212, 1.61]];
  for (const [aDeg, y] of studs) {
    const a = aDeg * DEG;
    p.ico({ r: 0.036, detail: 0, at: [0.34 * Math.sin(a), y, 0.34 * Math.cos(a)], scale: [1, 1, 0.85], color: C.brass });
  }

  // ---- stitched patches ----
  const patchAt = (aDeg, y, col, w, h) => {
    const a = aDeg * DEG;
    const nx = Math.sin(a), nz = Math.cos(a);
    const tx = Math.cos(a), tz = -Math.sin(a);
    const r = 0.352;
    addBox(p, [w, h, 0.042], [r * nx, y, r * nz], 0, col, [0, aDeg, 0]);
    const stitchCol = C.linenDark;
    for (const sy of (lod ? [1] : [-1, 1])) {
      for (const st of [-1, 1]) {
        const ox = tx * st * (w * 0.32), oz = tz * st * (w * 0.32);
        addBox(
          p, [w * 0.30, 0.020, 0.018],
          [(r + 0.024) * nx + ox, y + sy * (h * 0.39), (r + 0.024) * nz + oz],
          0, stitchCol, [0, aDeg, 0],
        );
      }
    }
  };
  patchAt(205, 0.71, C.tealBody, 0.26, 0.22);
  patchAt(12, 1.61, C.tealBody, 0.26, 0.22);

  // ---- fat rounded top cap ----
  p.lathe({
    profile: lod
      ? [[0, 2.00], [0.30, 2.00], [0.39, 2.05], [0.40, 2.15], [0.35, 2.27], [0.20, 2.36], [0, 2.40]]
      : [[0, 2.00], [0.30, 2.00], [0.37, 2.03], [0.402, 2.10], [0.398, 2.18], [0.366, 2.26], [0.30, 2.33], [0.17, 2.385], [0, 2.40]],
    seg: lod ? 10 : 14, phase: 0,
    color: ({ band }) => (band <= 1 ? C.redDark : band >= (lod ? 4 : 6) ? C.redLight : C.red),
  });
  // linen piping at the cap join + brass finial button
  p.ring({
    R: 0.385, section: ringBox(0.028, 0.020), seg: lod ? 10 : 14, at: [0, 2.045, 0], color: C.linen,
  });
  p.ico({ r: lod ? 0.062 : 0.068, detail: lod ? 0 : 1, at: [0, 2.395, 0], scale: [1, 0.75, 1], color: C.brass });

  finish(p, { ground: true, centerX: true, centerZ: true });
  return { part: p, solid: true };
}

// ===========================================================================
// 2. slap_water_spray — 0.9 x 1.8 x 1.3 — hand-pump water-spray stand
// ===========================================================================
function waterDropPoly() {
  return [
    [0, 0.19], [0.06, 0.09], [0.105, 0.0], [0.098, -0.07], [0.055, -0.125],
    [0, -0.145], [-0.055, -0.125], [-0.098, -0.07], [-0.105, 0.0], [-0.06, 0.09],
  ];
}

function buildWaterSpray(lod) {
  const p = new Part('slap_water_spray', [0, 0, 0]);
  const tz = 0.14;

  // ---- drip tray (closed solid, no water sheet) ----
  addBox(p, [0.76, 0.045, 0.62], [0, 0.0225, 0.13], lod ? 0 : 0.012, C.tealDark);
  for (const sz of [-1, 1]) addBox(p, [0.76, 0.065, 0.045], [0, 0.06, 0.13 + sz * 0.2875], 0, C.teal);
  for (const sx of [-1, 1]) addBox(p, [0.045, 0.065, 0.62], [sx * 0.3575, 0.06, 0.13], 0, C.teal);
  if (!lod) {
    addBox(p, [0.66, 0.014, 0.52], [0, 0.052, 0.13], 0, C.damp);
  }

  // ---- riveted teal-gray tank ----
  p.lathe({
    profile: lod
      ? [[0, 0.62], [0.22, 0.63], [0.275, 0.74], [0.275, 1.32], [0.23, 1.46], [0.10, 1.54], [0, 1.55]]
      : [[0, 0.62], [0.20, 0.625], [0.258, 0.67], [0.275, 0.74], [0.275, 1.30], [0.262, 1.40], [0.215, 1.48], [0.13, 1.53], [0, 1.55]],
    seg: lod ? 10 : 14, phase: 0, at: [0, 0, tz],
    color: ({ band }) => (band <= 1 ? C.tealDark : band >= 4 ? C.tealLight : C.tealBody),
  });
  // brass bands
  const bandYs = [0.78, 1.34];
  for (const y of bandYs) {
    p.ring({
      R: 0.280, section: ringBox(0.022, 0.046), seg: lod ? 10 : 14, at: [0, y, tz], color: C.brass,
    });
  }
  // rivets on the tank body
  const rivetRows = lod ? [0.90, 1.22] : [0.90, 1.22];
  for (const y of rivetRows) {
    const angles = lod ? [135, 180, 225, 90, 270] : [110, 135, 160, 200, 225, 250, 75, 285];
    for (const aDeg of angles) {
      const a = aDeg * DEG;
      p.ico({
        r: 0.026, detail: 0, at: [0.277 * Math.sin(a), y, tz + 0.277 * Math.cos(a)],
        scale: [1, 1, 0.55], color: C.brassDark,
      });
    }
  }
  // top fill cap
  p.lathe({
    profile: lod
      ? [[0, 1.51], [0.115, 1.51], [0.085, 1.58], [0, 1.60]]
      : [[0, 1.51], [0.10, 1.51], [0.125, 1.53], [0.125, 1.555], [0.10, 1.58], [0.05, 1.60], [0, 1.605]],
    seg: lod ? 8 : 12, phase: 0, at: [0, 0, tz], color: C.brass,
  });
  // orange water-drop pictogram on tank front (-Z)
  p.extrude({
    poly: waterDropPoly(), depth: 0.036, bevel: 0, at: [0, 1.02, tz - 0.292], color: C.orange,
  });
  if (!lod) {
    // small orange drop highlight bar
    addBox(p, [0.03, 0.09, 0.014], [-0.045, 1.06, tz - 0.372], 0, C.orangeDark, [0, 0, 18]);
  }

  // ---- timber legs + saddle beams ----
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    p.tube({
      points: [[sx * 0.28, 0.74, tz + sz * 0.24], [sx * 0.36, 0.06, tz + sz * 0.30]],
      radii: [0.050, 0.056], seg: lod ? 4 : 5, phase: 45,
      color: sz < 0 ? C.timber : C.timberDark,
    });
  }
  for (const sz of [-1, 1]) {
    addBox(p, [0.80, 0.09, 0.11], [0, 0.65, tz + sz * 0.24], lod ? 0 : 0.015, C.timber);
  }
  if (!lod) {
    for (const sx of [-1, 1]) {
      addBox(p, [0.07, 0.06, 0.50], [sx * 0.30, 0.16, tz + 0.02], 0, C.timberDark);
    }
  }
  // brass saddle band around tank bottom
  p.ring({ R: 0.283, section: ringBox(0.022, 0.038), seg: lod ? 10 : 14, at: [0, 0.70, tz], color: C.brass });

  // ---- curved thick hose (web red) from tank lower front to nozzle ----
  p.tube({
    points: lod
      ? [[-0.11, 0.76, -0.12], [-0.21, 0.65, -0.30], [-0.12, 0.60, -0.52], [0.02, 0.67, -0.64], [0.06, 0.78, -0.60]]
      : [[-0.11, 0.76, -0.12], [-0.20, 0.69, -0.24], [-0.22, 0.64, -0.36], [-0.12, 0.60, -0.52], [0.02, 0.67, -0.64], [0.06, 0.78, -0.60]],
    radii: 0.058, seg: lod ? 5 : 8, phase: 45, color: C.red,
  });
  // hose clamp collar where it leaves the tank
  p.tube({
    points: [[-0.085, 0.775, -0.075], [-0.115, 0.735, -0.16]],
    radii: 0.067, seg: lod ? 5 : 8, phase: 45, color: C.brass,
  });

  // ---- wide brass nozzle pointing -Z with recessed mouth ----
  p.lathe({
    profile: lod
      ? [[0, 0], [0.075, 0], [0.088, 0.06], [0.115, 0.19], [0.142, 0.25], [0.105, 0.25], [0, 0.21]]
      : [[0, 0], [0.075, 0], [0.088, 0.03], [0.078, 0.10], [0.10, 0.17], [0.132, 0.22], [0.142, 0.25], [0.142, 0.27], [0.108, 0.27], [0.10, 0.23], [0, 0.21]],
    seg: lod ? 8 : 12, phase: 0, rot: [-90, 0, 0], at: [0.06, 0.78, -0.58],
    color: ({ band }) => (band >= (lod ? 5 : 8) ? C.tealDark : band >= 4 ? C.brassLight : band <= 1 ? C.brassDark : C.brass),
  });

  // ---- red valve wheel on top of nozzle ----
  const vx = 0.06, vz = -0.64, vy = 0.965;
  p.tube({ points: [[vx, 0.85, vz], [vx, 0.95, vz]], radii: 0.027, seg: lod ? 4 : 6, phase: 45, color: C.brass });
  p.ring({ R: 0.105, section: ringBox(0.024, 0.030), seg: lod ? 8 : 10, at: [vx, vy, vz], color: C.red });
  addBox(p, [0.195, 0.028, 0.032], [vx, vy, vz], 0, C.red);
  addBox(p, [0.032, 0.028, 0.195], [vx, vy, vz], 0, C.red);
  p.ico({ r: 0.046, detail: 0, at: [vx, vy + 0.008, vz], scale: [1, 0.7, 1], color: C.brass });

  // ---- big crank lever handle on +X side ----
  p.tube({ points: [[0.25, 1.40, tz], [0.40, 1.40, tz]], radii: 0.046, seg: lod ? 5 : 8, phase: 45, color: C.iron });
  p.ico({ r: 0.075, detail: lod ? 0 : 1, at: [0.405, 1.40, tz], scale: [0.7, 1, 1], color: C.brass });
  addBox(p, [0.058, 0.38, 0.082], [0.42, 1.575, tz], lod ? 0 : 0.018, C.timber, [0, 0, 2]);
  p.tube({
    points: [[0.415, 1.71, tz - 0.16], [0.425, 1.71, tz + 0.16]],
    radii: [0.056, 0.056], seg: lod ? 6 : 8, phase: 45, color: C.timberLight,
  });
  if (!lod) {
    for (const sz of [-1, 1]) {
      p.ico({ r: 0.058, detail: 0, at: [0.424, 1.71, tz + sz * 0.16], scale: [1, 1, 0.45], color: C.brass });
    }
    // brass crank axle washer
    p.ring({ R: 0.07, section: ringBox(0.02, 0.02), seg: 8, rot: [0, 0, 90], at: [0.35, 1.40, tz], color: C.brassDark });
  }

  finish(p, { ground: true, centerX: true, centerZ: true });
  return { part: p, solid: true };
}

// ===========================================================================
// 3. slap_helmet_launcher — 1.2 x 1.6 x 1.3 — spring-loaded helmet launcher
// ===========================================================================
function spareHelmet(p, { x, y, z, r = 0.185, seg = 12, lite = false }) {
  const prof = [
    [0, y], [0.80 * r, y], [0.90 * r, y + 0.015 * r / 0.185], [0.90 * r, y + 0.040 * r / 0.185],
    [0.77 * r, y + 0.045 * r / 0.185], [0.83 * r, y + 0.080 * r / 0.185], [0.86 * r, y + 0.155 * r / 0.185],
    [0.77 * r, y + 0.215 * r / 0.185], [0.48 * r, y + 0.255 * r / 0.185], [0, y + 0.270 * r / 0.185],
  ];
  const profLite = [
    [0, y], [0.84 * r, y], [0.90 * r, y + 0.03 * r / 0.185], [0.77 * r, y + 0.05 * r / 0.185],
    [0.85 * r, y + 0.13 * r / 0.185], [0.74 * r, y + 0.215 * r / 0.185],
    [0.42 * r, y + 0.26 * r / 0.185], [0, y + 0.270 * r / 0.185],
  ];
  p.lathe({
    profile: lite ? profLite : prof, seg, phase: lite ? 22.5 : 0, at: [x, 0, z],
    color: ({ band }) => {
      if (lite) {
        if (band <= 1) return C.brass;
        if (band === 2) return C.tealBody;
        if (band === 3) return C.orange;
        if (band === 4) return C.tealBody;
        return C.tealLight;
      }
      if (band <= 2) return C.brass;
      if (band === 3) return C.tealDark;
      if (band === 4) return C.tealBody;
      if (band === 5) return C.orange;
      if (band === 6) return C.tealBody;
      return C.tealLight;
    },
  });
  // small brass crest bar on top
  addBox(p, [0.038, 0.044, 0.24], [x, y + 0.262 * r / 0.185, z], 0, C.brassLight);
}

function buildHelmetLauncher(lod) {
  const p = new Part('slap_helmet_launcher', [0, 0, 0]);

  // ---- timber/iron frame ----
  for (const sx of [-1, 1]) {
    addBox(p, [0.12, 0.12, 0.86], [sx * 0.40, 0.06, 0.20], lod ? 0 : 0.02, C.timberDark);
  }
  for (const sz of [-0.18, 0.56]) addBox(p, [0.94, 0.09, 0.12], [0, 0.105, sz], 0, C.timber);
  for (const sx of [-1, 1]) {
    addBox(p, [0.10, 0.82, 0.10], [sx * 0.40, 0.52, -0.16], lod ? 0 : 0.015, C.timber);
    addBox(p, [0.10, 0.68, 0.10], [sx * 0.40, 0.44, 0.54], lod ? 0 : 0.015, C.timber);
  }
  addBox(p, [0.90, 0.08, 0.09], [0, 0.90, -0.16], 0, C.timberDark);
  addBox(p, [0.90, 0.08, 0.09], [0, 0.76, 0.54], 0, C.timberDark);
  for (const sx of [-1, 1]) {
    addBox(p, [0.07, 0.07, 0.75], [sx * 0.40, 0.83, 0.19], 0, C.timberMid, [11, 0, 0]);
  }
  // iron corner brackets + brass bolts
  for (const sx of [-1, 1]) for (const sz of [-0.16, 0.54]) {
    addBox(p, [0.14, 0.06, 0.14], [sx * 0.40, 0.17, sz], 0, C.iron);
    p.ico({ r: 0.028, detail: 0, at: [sx * 0.40, 0.205, sz], scale: [1, 0.7, 1], color: C.brass });
  }
  if (!lod) {
    // knee braces front
    for (const sx of [-1, 1]) addBox(p, [0.05, 0.26, 0.05], [sx * 0.34, 0.24, -0.175], 0, C.timberDark, [0, 0, sx * 42]);
  }

  // ---- angled launch rail pointing up and forward (-Z) ----
  const railRot = [-48.6, 0, 0];
  for (const sx of [-1, 1]) {
    addBox(p, [0.062, 1.04, 0.09], [sx * 0.125, 0.965, -0.05], 0, C.tealBody, railRot);
    addBox(p, [0.074, 0.07, 0.10], [sx * 0.125, 1.305, -0.438], 0, C.brass, railRot);
  }
  for (const t of lod ? [-0.34, 0.34] : [-0.34, 0.0, 0.34]) {
    addBox(p, [0.32, 0.055, 0.065], [0, 0.965 + t * 0.66, -0.05 - t * 0.75], 0, t === 0 ? C.brass : C.iron, railRot);
  }
  // diagonal iron struts from back beam to rail
  for (const sx of [-1, 1]) {
    p.tube({
      points: [[sx * 0.34, 0.78, 0.50], [sx * 0.16, 0.86, 0.06]],
      radii: 0.032, seg: lod ? 4 : 5, phase: 45, color: C.iron,
    });
  }

  // ---- big coil spring along the rail, under the cradle ----
  {
    const p0 = [0, 0.755, 0.175];
    const d = [0, 0.661, -0.75];
    const e2 = [0, 0.75, 0.661];
    const turns = lod ? 2.0 : 2.5;
    const perTurn = lod ? 5 : 8;
    const n = Math.round(turns * perTurn);
    const pts = [];
    for (let i = 0; i <= n; i += 1) {
      const t = i / n;
      const a = t * turns * TAU;
      const h = t * 0.58;
      pts.push([
        0.105 * Math.cos(a),
        p0[1] + d[1] * h + e2[1] * 0.105 * Math.sin(a),
        p0[2] + d[2] * h + e2[2] * 0.105 * Math.sin(a),
      ]);
    }
    p.tube({
      points: pts, radii: 0.042, seg: lod ? 4 : 6, phase: 45,
      color: ({ span }) => (Math.floor(span / (perTurn / 2)) % 2 ? C.brass : C.tealBody),
    });
    for (const h of [0.0, 0.58]) {
      p.ring({
        R: 0.132, section: ringBox(0.028, 0.028), seg: lod ? 8 : 10,
        rot: railRot, at: [0, p0[1] + d[1] * h, p0[2] + d[2] * h], color: C.brass,
      });
    }
  }

  // ---- cradle cup + main helmet (teal dome, brass crest, orange stripe) ----
  p.lathe({
    profile: lod
      ? [[0, 1.12], [0.18, 1.12], [0.225, 1.17], [0.235, 1.24], [0.165, 1.262], [0.14, 1.23], [0, 1.23]]
      : [[0, 1.12], [0.17, 1.12], [0.215, 1.15], [0.235, 1.20], [0.23, 1.25], [0.165, 1.262], [0.15, 1.225], [0.08, 1.225], [0, 1.228]],
    seg: lod ? 8 : 12, phase: 0, at: [0, 0, -0.36],
    color: ({ band }) => (band <= 1 ? C.tealDark : band >= 3 && band <= 5 ? C.brass : C.tealBody),
  });
  p.lathe({
    profile: lod
      ? [[0, 1.24], [0.21, 1.24], [0.225, 1.28], [0.20, 1.32], [0.21, 1.40], [0.185, 1.48], [0.10, 1.535], [0, 1.55]]
      : [[0, 1.24], [0.205, 1.24], [0.225, 1.255], [0.225, 1.285], [0.195, 1.29], [0.205, 1.32], [0.212, 1.40], [0.195, 1.45], [0.15, 1.50], [0.085, 1.535], [0, 1.55]],
    seg: lod ? 10 : 14, phase: 0, at: [0, 0, -0.38],
    color: ({ band }) => {
      if (lod) {
        if (band <= 1) return C.brass;
        if (band === 2) return C.tealBody;
        if (band === 3) return C.orange;
        if (band === 4) return C.tealBody;
        return C.tealLight;
      }
      if (band <= 2) return C.brass;
      if (band === 3) return C.tealDark;
      if (band === 4) return C.tealBody;
      if (band === 5) return C.orange;
      if (band === 6) return C.tealBody;
      return C.tealLight;
    },
  });
  // brass crest
  p.tube({
    points: lod
      ? [[0, 1.36, -0.575], [0, 1.545, -0.44], [0, 1.575, -0.38], [0, 1.545, -0.32], [0, 1.36, -0.185]]
      : [[0, 1.36, -0.575], [0, 1.50, -0.49], [0, 1.56, -0.38], [0, 1.50, -0.27], [0, 1.36, -0.185]],
    radii: [0.028, 0.034, 0.036, 0.034, 0.028], seg: lod ? 4 : 5, phase: 45, color: C.brassLight,
  });
  // dark visor slit on the front
  addBox(p, [0.22, 0.055, 0.04], [0, 1.365, -0.578], 0, C.ink);

  // ---- 2 spare helmets on a side rack (+X) ----
  addBox(p, [0.12, 0.05, 0.62], [0.49, 0.86, 0.22], 0, C.timber);
  for (const z of [0.03, 0.42]) {
    addBox(p, [0.15, 0.05, 0.06], [0.43, 0.83, z], 0, C.timberDark);
  }
  spareHelmet(p, { x: 0.49, y: 0.885, z: 0.05, r: 0.185, seg: lod ? 8 : 12, lite: lod });
  spareHelmet(p, { x: 0.49, y: 0.885, z: 0.37, r: 0.185, seg: lod ? 8 : 12, lite: lod });

  // ---- brass gauge dial with tick marks only (no digits) ----
  {
    const gx = -0.33, gy = 0.80, gz = -0.228;
    p.lathe({
      profile: [[0, -0.018], [0.135, -0.018], [0.135, 0.018], [0, 0.018]],
      seg: lod ? 8 : 10, rot: [90, 0, 0], at: [gx, gy, gz], color: C.gaugeFace,
    });
    p.ring({
      R: 0.145, section: ringBox(0.032, 0.032), seg: lod ? 8 : 12,
      rot: [90, 0, 0], at: [gx, gy, gz], color: C.brass,
    });
    const tickAngles = lod ? [-52, 0, 52] : [-66, -44, -22, 0, 22, 44, 66];
    for (const aDeg of tickAngles) {
      const a = aDeg * DEG;
      addBox(
        p, [0.014, 0.045, 0.014],
        [gx + 0.098 * Math.sin(a), gy + 0.098 * Math.cos(a), gz - 0.024],
        0, C.tealDark, [0, 0, -aDeg],
      );
    }
    const na = 38 * DEG;
    addBox(
      p, [0.016, 0.115, 0.014],
      [gx + 0.045 * Math.sin(na), gy + 0.045 * Math.cos(na), gz - 0.030],
      0, C.red, [0, 0, -38],
    );
    p.ico({ r: 0.028, detail: 0, at: [gx, gy, gz - 0.033], scale: [1, 1, 0.6], color: C.brassLight });
  }

  // ---- rope trip-line to a foot pedal ----
  addBox(p, [0.11, 0.11, 0.09], [-0.27, 0.15, -0.19], 0, C.iron);
  p.tube({ points: [[-0.34, 0.165, -0.19], [-0.20, 0.165, -0.19]], radii: 0.022, seg: lod ? 4 : 6, phase: 45, color: C.brass });
  addBox(p, [0.25, 0.035, 0.34], [-0.27, 0.18, -0.02], 0, C.ironDark, [-8, 0, 0]);
  addBox(p, [0.21, 0.026, 0.26], [-0.27, 0.212, -0.005], 0, C.red, [-8, 0, 0]);
  // trigger lever near the cradle
  addBox(p, [0.05, 0.16, 0.05], [0.10, 1.14, -0.22], 0, C.brass, [25, 0, -18]);
  addBox(p, [0.08, 0.06, 0.08], [0.12, 1.07, -0.255], 0, C.iron);
  p.tube({
    points: lod
      ? [[-0.25, 0.23, 0.14], [-0.18, 0.62, 0.18], [0.02, 0.98, -0.06], [0.10, 1.12, -0.20]]
      : [[-0.25, 0.23, 0.14], [-0.21, 0.48, 0.18], [-0.13, 0.74, 0.14], [0.03, 0.98, -0.06], [0.10, 1.12, -0.20]],
    radii: 0.024, seg: lod ? 4 : 5, phase: 45, color: C.rope,
  });
  p.ico({ r: 0.042, detail: 0, at: [-0.25, 0.25, 0.145], scale: [1.1, 0.9, 1], color: C.ropeDark });

  finish(p, { ground: true, centerX: true, centerZ: true });
  return { part: p, solid: true };
}

// ===========================================================================
// 4. slap_comedy_button — 1.3 x 1.2 x 1.3 — giant "do not press" floor button
// ===========================================================================
function buildComedyButton(lod) {
  const p = new Part('slap_comedy_button', [0, 0, 0]);

  // ---- stone / teal-gray plinth ----
  p.lathe({
    profile: lod
      ? [[0, 0], [0.60, 0], [0.62, 0.04], [0.60, 0.16], [0.55, 0.24], [0, 0.24]]
      : [[0, 0], [0.59, 0], [0.625, 0.025], [0.625, 0.10], [0.60, 0.19], [0.56, 0.24], [0, 0.24]],
    seg: lod ? 12 : 16, phase: 0,
    color: ({ band }) => (band <= 1 ? C.stoneDark : band >= 4 ? C.stoneLight : C.stone),
  });
  p.lathe({
    profile: lod
      ? [[0, 0.22], [0.55, 0.22], [0.55, 0.58], [0.555, 0.64], [0, 0.64]]
      : [[0, 0.22], [0.54, 0.22], [0.552, 0.30], [0.545, 0.52], [0.558, 0.58], [0.552, 0.64], [0, 0.64]],
    seg: lod ? 12 : 16, phase: 0,
    color: ({ band }) => (band <= 1 ? C.tealDark : band >= 4 ? C.tealLight : C.tealBody),
  });
  // brass collar under the button
  p.ring({
    R: 0.50, section: ringBox(0.04, 0.046), seg: lod ? 12 : 16, at: [0, 0.69, 0], color: C.brass,
  });
  // brass rivets around the plinth drum
  const rivetN = lod ? 6 : 10;
  for (let k = 0; k < rivetN; k += 1) {
    const a = ((k * 360) / rivetN + 18) * DEG;
    p.ico({
      r: 0.038, detail: 0, at: [0.553 * Math.sin(a), 0.43, 0.553 * Math.cos(a)],
      scale: [1, 1, 0.8], color: C.brass,
    });
  }
  // moss tufts at the stone foot (2, grounded)
  p.ico({ r: 0.085, detail: 0, at: [-0.36, 0.045, -0.45], scale: [1.3, 0.55, 1.1], rot: [0, 30, 0], color: C.moss });
  if (!lod) {
    p.ico({ r: 0.07, detail: 0, at: [0.30, 0.04, -0.50], scale: [1.2, 0.5, 1.0], rot: [0, -20, 0], color: C.mossDark });
  }

  // ---- huge domed web-red button cap ----
  p.lathe({
    profile: lod
      ? [[0, 0.70], [0.47, 0.70], [0.51, 0.78], [0.50, 0.90], [0.40, 1.06], [0.25, 1.14], [0, 1.165]]
      : [[0, 0.70], [0.44, 0.70], [0.495, 0.72], [0.515, 0.78], [0.50, 0.88], [0.455, 0.99], [0.38, 1.08], [0.27, 1.135], [0.13, 1.16], [0, 1.165]],
    seg: lod ? 12 : 16, phase: 0,
    color: ({ band }) => {
      const hi = lod ? 4 : 7;
      return band <= 2 ? C.redDark : band >= hi ? C.redLight : C.red;
    },
  });
  // big orange downward-arrow pictogram on top (points toward front -Z)
  addBox(p, [0.18, 0.085, 0.30], [0, 1.148, 0.10], 0, C.orange);
  p.extrude({
    poly: [[-0.24, 0], [0.24, 0], [0, 0.27]], depth: 0.085, bevel: 0,
    rot: [-90, 0, 0], at: [0, 1.148, -0.03], color: C.orange,
  });

  // ---- 2 small brass side horn/bell cones ----
  for (const sx of [-1, 1]) {
    const rotZ = [0, 0, sx > 0 ? -75 : 75];
    p.lathe({
      profile: lod
        ? [[0, 0], [0.06, 0], [0.10, 0.10], [0.125, 0.17], [0, 0.17]]
        : [[0, 0], [0.055, 0], [0.065, 0.025], [0.085, 0.09], [0.115, 0.15], [0.125, 0.19], [0.10, 0.195], [0.085, 0.16], [0, 0.12]],
      seg: lod ? 6 : 10, phase: 0, rot: rotZ, at: [sx * 0.455, 0.45, 0],
      color: ({ band }) => {
        if (lod) return band <= 1 ? C.brass : band === 2 ? C.brassLight : C.redDark;
        return band >= 7 ? C.redDark : band >= 5 ? C.brassLight : band <= 1 ? C.brassDark : C.brass;
      },
    });
    p.ring({
      R: 0.088, section: ringBox(0.024, 0.028), seg: lod ? 6 : 10,
      rot: rotZ, at: [sx * 0.55, 0.474, 0], color: C.brassDark,
    });
    if (!lod) {
      // small brass mount bolt under each horn
      p.ico({ r: 0.034, detail: 0, at: [sx * 0.552, 0.395, 0], scale: [0.6, 1, 1], color: C.brass });
    }
  }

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
  slap_padded_post: [0.9, 2.4, 0.9],
  slap_water_spray: [0.9, 1.8, 1.3],
  slap_helmet_launcher: [1.2, 1.6, 1.3],
  slap_comedy_button: [1.3, 1.2, 1.3],
};

const DEFS = [
  {
    name: 'slap_padded_post', parts: buildPaddedPost, place: 'floor', solid: true,
    meta: {
      aether_use: 'Striped padded bouncy post on a stone base, an oversized slapstick obstacle you bounce off.',
      wave: 3, lane: 'W3-D', theme: 'village', tags: ['slapstick', 'village'],
    },
  },
  {
    name: 'slap_water_spray', parts: buildWaterSpray, place: 'floor', solid: true,
    meta: {
      aether_use: 'Hand-pump water-spray stand with riveted tank, crank handle, red hose and wide nozzle with valve wheel.',
      wave: 3, lane: 'W3-D', theme: 'village', tags: ['slapstick', 'village'],
    },
  },
  {
    name: 'slap_helmet_launcher', parts: buildHelmetLauncher, place: 'floor', solid: true,
    meta: {
      aether_use: 'Spring-loaded helmet launcher with angled rail, cradle helmet, gauge dial and rope trip-line pedal.',
      wave: 3, lane: 'W3-D', theme: 'village', tags: ['slapstick', 'village'],
    },
  },
  {
    name: 'slap_comedy_button', parts: buildComedyButton, place: 'floor', solid: true,
    meta: {
      aether_use: 'Giant do-not-press floor button with domed web-red cap, orange down-arrow and two brass side bells.',
      wave: 3, lane: 'W3-D', theme: 'village', tags: ['slapstick', 'village'],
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
void rng; void shade; void warpPart;
