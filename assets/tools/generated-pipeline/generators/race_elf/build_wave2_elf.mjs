// build_wave2_elf.mjs — deterministic Wave 2 Lane W2-A (race_elf) generator.
// 7 elf-grove floor props. Authored LOD0 + authored LOD1, packed via lod.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds, rng, DEG, shade } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');
const REPO = path.resolve(PIPE, '../../..');
const FOLDER = 'race_elf';
const RAW = path.join(REPO, '_work/generated_assets', FOLDER, 'raw');
const OUT = path.join(REPO, 'aether/assets/models/generated', FOLDER);

const C = {
  linen: '#D9C9A8', linenDark: '#C2B291', linenLight: '#E4D6BA',
  moss: '#5D744A', mossDark: '#4B5F3C', mossLight: '#74895D',
  timber: '#6B4A32', timberDark: '#553A28', timberLight: '#85624A',
  brass: '#B68B46', brassDark: '#957239',
  stone: '#8A8172', stoneDark: '#6F675B', stoneLight: '#A39A8B',
  cyan: '#6FD3FF', cyanSoft: '#8FDFFF',
  water: '#5E8A8C', waterLight: '#7FA9AA', ink: '#2E3338',
};

// ---------------------------------------------------------------------------
// geometry helpers
// ---------------------------------------------------------------------------
function xfP(p, { rot = [0, 0, 0], pivot = [0, 0, 0] }) {
  let [x, y, z] = [p[0] - pivot[0], p[1] - pivot[1], p[2] - pivot[2]];
  const [rx, ry, rz] = rot.map((d) => d * DEG);
  [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
  [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)];
  [x, z] = [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)];
  return [x + pivot[0], y + pivot[1], z + pivot[2]];
}
function rotTris(part, rot, pivot = [0, 0, 0]) {
  for (const t of part.tris) t.v = t.v.map((p) => xfP(p, { rot, pivot }));
}
function shiftTris(part, d) {
  for (const t of part.tris) t.v = t.v.map((v) => [v[0] + d[0], v[1] + d[1], v[2] + d[2]]);
}
function mergePart(dst, src) {
  dst.tris.push(...src.tris);
  return dst;
}
function normalizeParts(parts, { ground = true, centerX = true, centerZ = true } = {}) {
  const b = bounds(parts);
  const dx = centerX ? -(b.min[0] + b.max[0]) / 2 : 0;
  const dy = ground ? -b.min[1] : 0;
  const dz = centerZ ? -(b.min[2] + b.max[2]) / 2 : 0;
  if (dx || dy || dz) for (const pt of parts) shiftTris(pt, [dx, dy, dz]);
}
const addBox = (p, size, at, bevel, color, rot = [0, 0, 0], scale = [1, 1, 1]) =>
  p.box({ size, at, bevel, color, rot, scale });
const cone = (p, a, b, r0, r1, color, seg = 4) =>
  p.tube({ points: [a, b], radii: [r0, r1], seg, phase: 45, color });
const ringRect = (dr, dy) => [[-dr, -dy], [dr, -dy], [dr, dy], [-dr, dy]];
const leafPoly = (w, h) => [
  [0, 0], [0.34 * w, 0.20 * h], [0.5 * w, 0.48 * h], [0.33 * w, 0.78 * h], [0, h],
  [-0.33 * w, 0.78 * h], [-0.5 * w, 0.48 * h], [-0.34 * w, 0.20 * h],
];
const leaf = (p, { w, h, depth, at, rot = [0, 0, 0], color, bevel = 0 }) =>
  p.extrude({ poly: leafPoly(w, h), depth, bevel, at, rot, color });
function starPoly(R, r, n = 5) {
  const pts = [];
  for (let i = 0; i < n * 2; i += 1) {
    const a = (90 + (i * 180) / n) * DEG;
    const rr = i % 2 ? r : R;
    pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  return pts;
}
function crescentPoly(R, r, d, steps = 6) {
  const x = (R * R - r * r + d * d) / (2 * d);
  const y = Math.sqrt(Math.max(0, R * R - x * x));
  const a0 = Math.atan2(y, x);
  const bTop = Math.atan2(y, x - d);
  const pts = [];
  for (let i = 0; i <= steps; i += 1) {
    const a = a0 + (2 * Math.PI - 2 * a0) * (i / steps);
    pts.push([Math.cos(a) * R, Math.sin(a) * R]);
  }
  for (let i = 1; i < steps; i += 1) {
    const a = (2 * Math.PI - bTop) + (bTop - (2 * Math.PI - bTop)) * (i / steps);
    pts.push([d + Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}
const mossClump = (p, x, y, z, r, sy, color, detail = 1, yaw = 0) =>
  p.ico({ r, detail, radius: (d) => r * (1 + 0.10 * Math.sin(d[0] * 5 + d[2] * 3)), at: [x, y, z], scale: [1.15, sy, 1.0], rot: [0, yaw, 0], color });

// ===========================================================================
// 1. elf_waystone — [1.1, 2.6, 1.0] — lean rune monolith, cyan glow strips
// ===========================================================================
function buildElfWaystone(lod) {
  const p = new Part('elf_waystone');
  const glow = new Part('emissive_slot', [0, 0, 0]);
  const r = rng(1101);
  // stacked base stones
  p.ico({ r: 0.42, detail: lod ? 0 : 1, at: [0.02, 0.16, 0.02], scale: [1.05, 0.40, 1.02], floor: -0.17, rot: [0, 12, 0], color: C.stoneDark });
  p.ico({ r: 0.26, detail: lod ? 0 : 1, at: [-0.27, 0.13, 0.14], scale: [0.95, 0.52, 0.88], floor: -0.07, rot: [0, 40, 0], color: C.stone });
  p.ico({ r: 0.23, detail: lod ? 0 : 1, at: [0.29, 0.12, -0.12], scale: [0.95, 0.55, 0.9], floor: -0.07, rot: [0, -25, 0], color: C.stoneLight });
  addBox(p, [0.74, 0.16, 0.64], [0, 0.30, 0.0], lod ? 0 : 0.03, C.stone, [0, 3, 0]);
  addBox(p, [0.58, 0.13, 0.52], [0.03, 0.43, 0.02], lod ? 0 : 0.025, C.stoneDark, [0, -4, 0]);
  // chipped side shards
  p.extrude({ poly: [[-0.07, 0], [0.08, 0.02], [0.04, 0.32], [-0.05, 0.26]], depth: 0.14, bevel: lod ? 0 : 0.015, at: [-0.41, 0.0, 0.10], rot: [0, 15, 6], color: C.stone });
  if (!lod) {
    p.extrude({ poly: [[-0.06, 0], [0.07, 0.02], [0.035, 0.24], [-0.045, 0.19]], depth: 0.12, bevel: 0.012, at: [0.40, 0.0, 0.14], rot: [0, -20, -8], color: C.stoneDark });
  }
  // leaning monolith + runes + cap + glow (local frame, leaned ~3 deg about base)
  const mono = new Part('mono');
  const g = new Part('g');
  const bev = lod ? 0.02 : 0.035;
  const poly = lod
    ? [[-0.36, 0.36], [-0.38, 1.55], [-0.20, 2.12], [0.02, 2.36], [0.20, 2.30], [0.37, 1.50], [0.33, 0.36]]
    : [[-0.35, 0.36], [-0.39, 0.98], [-0.375, 1.52], [-0.29, 1.98], [-0.16, 2.24], [-0.02, 2.37], [0.13, 2.36], [0.27, 2.15], [0.36, 1.78], [0.375, 1.25], [0.33, 0.36]];
  mono.extrude({
    poly, depth: 0.40, bevel: bev, at: [0, 0, 0.02],
    color: ({ n, c }) => {
      if (n[1] > 0.6) return C.moss;
      if (c[1] < 0.75) return C.stoneDark;
      if (Math.abs(n[2]) > 0.5) return C.stone;
      return C.stone;
    },
  });
  // side bevel face lighter strip / front weathering band
  addBox(mono, [0.66, 0.09, 0.06], [0.0, 0.52, -0.185], 0, C.stoneDark, [0, 0, 3]);
  // brass arch cap over the top
  const capSeg = lod ? 5 : 6;
  mono.tube({
    points: [[-0.24, 2.27, 0.02], [-0.15, 2.43, 0.02], [0, 2.50, 0.02], [0.15, 2.42, 0.02], [0.23, 2.24, 0.02]],
    radii: lod ? 0.05 : 0.055, seg: capSeg, phase: 45, color: C.brass,
  });
  if (!lod) {
    mono.ico({ r: 0.06, detail: 0, at: [0, 2.55, 0.02], scale: [1.2, 1, 1], color: C.brass });
    // brass studs down the monolith edges
    for (const [x, y] of [[-0.31, 1.20], [0.31, 1.15], [-0.28, 1.82], [0.27, 1.80]]) {
      mono.ico({ r: 0.035, detail: 0, at: [x, y, -0.19], scale: [1, 1, 0.6], color: C.brass });
    }
  }
  // carved rune symbols: diamonds / chevrons in pale stone and dark incised bars
  const frontZ = lod ? -0.185 : -0.195;
  const runePoly = [[0, 0.10], [0.075, 0], [0, -0.10], [-0.075, 0]];
  const addRune = (part, x, y, col, s = 1) => part.extrude({ poly: runePoly, depth: 0.035, at: [x, y, frontZ], scale: [s, s, 1], color: col });
  addBox(mono, [0.60, 0.035, 0.035], [0, 1.78, frontZ], 0, C.stoneDark);
  addBox(mono, [0.44, 0.032, 0.035], [-0.02, 1.02, frontZ], 0, C.stoneDark);
  addBox(mono, [0.50, 0.032, 0.035], [0.0, 0.62, frontZ], 0, C.stoneLight);
  addRune(mono, -0.22, 1.44, C.stoneLight);
  addRune(mono, 0.21, 1.42, C.stoneDark, 0.9);
  addRune(mono, -0.06, 1.38, C.stoneDark, 0.75);
  addRune(mono, 0.0, 0.78, C.stoneLight, 0.9);
  if (!lod) {
    addRune(mono, -0.24, 0.80, C.stoneDark, 0.7);
    addRune(mono, 0.23, 0.80, C.stoneLight, 0.7);
    addRune(mono, 0.0, 2.06, C.stoneLight, 0.85);
    // chevron bars (abstract marks, no letters)
    addBox(mono, [0.15, 0.035, 0.035], [-0.09, 1.17, frontZ], 0, C.stoneLight, [0, 0, 32]);
    addBox(mono, [0.15, 0.035, 0.035], [0.09, 1.17, frontZ], 0, C.stoneLight, [0, 0, -32]);
    addBox(mono, [0.16, 0.035, 0.035], [-0.10, 1.60, frontZ], 0, C.stoneDark, [0, 0, -30]);
    addBox(mono, [0.16, 0.035, 0.035], [0.10, 1.60, frontZ], 0, C.stoneDark, [0, 0, 30]);
  } else {
    addRune(mono, 0.0, 1.58, C.stoneLight, 0.85);
    addRune(mono, 0.0, 2.02, C.stoneLight, 0.8);
    addRune(mono, -0.21, 1.44, C.stoneLight, 0.9);
    addRune(mono, 0.21, 1.42, C.stoneDark, 0.85);
    addRune(mono, -0.22, 0.80, C.stoneDark, 0.7);
    addRune(mono, 0.22, 0.80, C.stoneLight, 0.7);
  }
  // glow strips (emissive_slot): cyan chevrons + diamonds + spine
  const gz = frontZ - 0.012;
  g.extrude({ poly: runePoly, depth: 0.05, at: [0, 1.96, gz], scale: [0.9, 1.0, 1], color: C.cyan });
  g.extrude({ poly: runePoly, depth: 0.05, at: [0, 1.24, gz], scale: [0.95, 1.05, 1], color: C.cyan });
  addBox(g, [0.05, 0.34, 0.05], [0, 1.56, gz], 0, C.cyan);
  addBox(g, [0.05, 0.26, 0.05], [0, 1.02, gz], 0, C.cyan);
  addBox(g, [0.19, 0.042, 0.05], [-0.075, 0.86, gz], 0, C.cyan, [0, 0, 34]);
  addBox(g, [0.19, 0.042, 0.05], [0.075, 0.86, gz], 0, C.cyan, [0, 0, -34]);
  g.extrude({ poly: runePoly, depth: 0.05, at: [0, 0.68, gz], scale: [0.7, 0.75, 1], color: C.cyanSoft });
  // rotate monolith assembly ~3 deg lean
  const lean = [0, 0, -3.0];
  rotTris(mono, lean, [0, 0.40, 0]);
  rotTris(g, lean, [0, 0.40, 0]);
  mergePart(p, mono);
  mergePart(glow, g);
  // moss cap + base clumps
  const mDetail = lod ? 0 : 1;
  mossClump(p, 0.16, 2.38, 0.02, 0.24, 0.42, C.moss, mDetail, 20);
  if (!lod) mossClump(p, -0.12, 2.22, -0.06, 0.18, 0.40, C.mossLight, 1, 70);
  if (!lod) mossClump(p, 0.30, 2.05, -0.12, 0.14, 0.55, C.mossDark, 1, 110);
  mossClump(p, -0.36, 0.14, -0.22, 0.16, 0.45, C.moss, mDetail, 10);
  mossClump(p, 0.34, 0.12, 0.24, 0.15, 0.45, C.mossDark, mDetail, 60);
  if (lod) mossClump(p, -0.10, 0.10, 0.34, 0.14, 0.40, C.moss, 0, 30);
  if (!lod) mossClump(p, -0.12, 0.10, 0.36, 0.16, 0.40, C.moss, 1, 30);
  if (!lod) mossClump(p, 0.10, 0.40, 0.24, 0.12, 0.55, C.mossLight, 0, 0);
  // climbing ivy vines
  p.tube({
    points: [[-0.36, 0.42, -0.10], [-0.42, 0.9, -0.08], [-0.37, 1.3, -0.12], [-0.30, 1.62, -0.14]],
    radii: lod ? 0.03 : [0.032, 0.03, 0.026, 0.02], seg: lod ? 4 : 5, phase: 45, color: C.mossDark,
  });
  if (!lod) {
    p.tube({
      points: [[0.34, 0.46, 0.10], [0.40, 0.78, 0.06], [0.35, 1.06, 0.02]],
      radii: [0.028, 0.024, 0.016], seg: 5, phase: 45, color: C.mossDark,
    });
    // tiny loose pebbles at the base
    p.ico({ r: 0.085, detail: 0, floor: -0.04, at: [-0.40, 0.045, -0.24], scale: [1.2, 0.7, 1.0], color: C.stoneLight });
    p.ico({ r: 0.08, detail: 0, floor: -0.04, at: [0.41, 0.045, -0.26], scale: [1.1, 0.7, 1.0], color: C.stoneDark });
  }
  void r;
  normalizeParts([p, glow]);
  return { p, glow };
}

// ===========================================================================
// 2. elf_living_arch — [4.8, 4.0, 1.6] — braided bough arch with leaves/ribbons
// ===========================================================================
function buildElfLivingArch(lod) {
  const p = new Part('elf_living_arch');
  const px = 1.95;
  const segBig = lod ? 6 : 8;
  const segMid = lod ? 5 : 6;
  // pillars: two braided strands each
  for (const side of [-1, 1]) {
    const nStrand = lod ? 1 : 2;
    for (let k = 0; k < nStrand; k += 1) {
      const pts = [];
      const n = lod ? 4 : 6;
      for (let i = 0; i < n; i += 1) {
        const t = i / (n - 1);
        const y = 0.10 + t * 2.55;
        const ang = t * Math.PI * 3.2 + k * Math.PI;
        pts.push([side * px + Math.sin(ang) * 0.17, y, Math.cos(ang) * 0.17]);
      }
      p.tube({
        points: pts, radii: lod ? [0.30, 0.27, 0.25, 0.25] : [0.27, 0.25, 0.23, 0.22, 0.22, 0.22],
        seg: segBig, phase: 45, color: k % 2 ? C.timberDark : C.timber,
      });
    }
    // root flares
    const roots = lod
      ? [
        [[side * px, 0.22, 0], [side * (px + 0.42), 0.03, -0.68]],
        [[side * px, 0.22, 0], [side * (px + 0.36), 0.03, 0.68]],
        [[side * px, 0.20, 0], [side * (px - 0.26), 0.03, 0.62]],
      ]
      : [
        [[side * px, 0.22, 0], [side * (px + 0.28), 0.08, -0.38], [side * (px + 0.45), 0.03, -0.74]],
        [[side * px, 0.22, 0], [side * (px + 0.24), 0.08, 0.36], [side * (px + 0.42), 0.03, 0.72]],
        [[side * px, 0.20, 0], [side * (px - 0.18), 0.07, -0.32], [side * (px - 0.28), 0.03, -0.70]],
        [[side * px, 0.20, 0], [side * (px - 0.14), 0.07, 0.34], [side * (px - 0.22), 0.03, 0.66]],
      ];
    for (const rt of roots) {
      p.tube({ points: rt, radii: rt.length === 3 ? [0.15, 0.11, 0.045] : [0.16, 0.06], seg: segMid, phase: 45, color: C.timberDark });
    }
    // brass ring clasps on pillar
    p.ring({ R: 0.33, section: ringRect(0.04, 0.055), seg: lod ? 8 : 10, at: [side * px, 1.95, 0], color: C.brass });
    if (!lod) {
      p.ring({ R: 0.31, section: ringRect(0.035, 0.045), seg: 10, at: [side * px, 0.62, 0], color: C.brassDark });
    }
    // moss at foot
    mossClump(p, side * (px + 0.28), 0.15, 0.24, 0.22, 0.50, C.moss, lod ? 0 : 1, side * 25);
    mossClump(p, side * (px - 0.22), 0.13, -0.28, 0.19, 0.48, C.mossDark, lod ? 0 : 1, -side * 30);
  }
  // main curved bough arch (clear opening >= 3.1 wide, >= 3.5 high)
  const archPts = lod
    ? [[-px, 2.52, 0], [-1.45, 3.12, 0.03], [-0.72, 3.52, 0], [0, 3.70, 0], [0.72, 3.52, 0], [1.45, 3.12, -0.03], [px, 2.52, 0]]
    : [[-px, 2.50, 0], [-1.74, 2.94, 0.04], [-1.32, 3.33, 0.02], [-0.80, 3.56, -0.02], [-0.26, 3.68, 0.02], [0.28, 3.67, -0.02], [0.82, 3.54, 0.02], [1.34, 3.31, -0.02], [1.74, 2.93, -0.04], [px, 2.50, 0]];
  const archR = lod ? [0.27, 0.26, 0.24, 0.26, 0.24, 0.26, 0.27] : [0.28, 0.27, 0.25, 0.24, 0.23, 0.23, 0.24, 0.25, 0.27, 0.28];
  p.tube({ points: archPts, radii: archR, seg: segBig, phase: 45, color: C.timber });
  // braided secondary boughs / vines wrapping the arch
  if (!lod) {
    p.tube({
      points: [[-px + 0.05, 2.62, 0.20], [-1.42, 3.18, 0.22], [-0.78, 3.56, 0.20], [-0.12, 3.76, 0.18], [0.5, 3.66, 0.20], [1.2, 3.36, 0.20], [px - 0.05, 2.62, 0.20]],
      radii: [0.11, 0.105, 0.10, 0.095, 0.10, 0.105, 0.11], seg: 6, phase: 45, color: C.timberLight,
    });
    p.tube({
      points: [[-px + 0.06, 2.60, -0.21], [-1.5, 3.10, -0.22], [-0.86, 3.48, -0.20], [-0.2, 3.70, -0.20], [0.42, 3.64, -0.21], [1.14, 3.38, -0.20], [px - 0.05, 2.58, -0.20]],
      radii: [0.115, 0.11, 0.10, 0.095, 0.10, 0.105, 0.11], seg: 6, phase: 45, color: C.timberDark,
    });
  } else {
    p.tube({
      points: [[-px + 0.05, 2.64, 0.2], [-1.42, 3.20, 0.2], [-0.4, 3.72, 0.2], [0.6, 3.62, 0.2], [px - 0.05, 2.64, 0.2]],
      radii: 0.11, seg: 4, phase: 45, color: C.timberLight,
    });
  }
  if (lod) {
    for (const side of [-1, 1]) {
      p.ring({ R: 0.31, section: ringRect(0.035, 0.045), seg: 8, at: [side * px, 0.62, 0], color: C.brassDark });
    }
  }
  // hanging vine tendrils from the arch
  const tendril = (a, b, c, col, seg = lod ? 3 : 4) => p.tube({ points: [a, b, c], radii: [0.045, 0.032, 0.014], seg, phase: 45, color: col });
  tendril([-1.1, 3.44, -0.22], [-1.16, 3.20, -0.32], [-1.05, 2.98, -0.30], C.mossDark);
  tendril([0.55, 3.68, -0.22], [0.62, 3.42, -0.34], [0.52, 3.20, -0.30], C.moss);
  tendril([1.38, 3.28, -0.2], [1.5, 3.04, -0.3], [1.42, 2.84, -0.28], C.mossDark);
  tendril([-0.2, 3.76, -0.18], [-0.12, 3.54, -0.3], [-0.2, 3.36, -0.26], C.moss);
  // leaf clusters on crown + pillar shoulders
  const leafCols = [C.moss, C.mossLight, C.mossDark];
  const clusters = [
    [0.0, 3.62, -0.18, 0.34, 0.50, 10, 0], [-0.34, 3.52, -0.16, 0.30, 0.46, -40, 0],
    [0.4, 3.48, -0.16, 0.30, 0.44, 42, 0], [-1.30, 3.20, -0.16, 0.30, 0.46, -62, 0],
    [1.32, 3.18, -0.16, 0.30, 0.46, 64, 0], [-0.72, 3.58, 0.18, 0.30, 0.46, -28, 0],
    [0.76, 3.52, 0.18, 0.30, 0.46, 30, 0], [-1.80, 2.76, 0.16, 0.28, 0.44, -76, 0],
    [1.82, 2.74, 0.16, 0.28, 0.44, 78, 0],
    [-1.55, 3.02, -0.42, 0.32, 0.48, -18, 68], [1.58, 2.98, -0.42, 0.32, 0.48, 20, -68],
    [0.10, 3.58, 0.44, 0.34, 0.50, 8, 74], [-0.95, 3.42, -0.44, 0.32, 0.46, -24, 62],
    [0.98, 3.40, 0.42, 0.32, 0.46, 26, -64],
  ];
  const clusterSets = lod ? clusters.filter((_, i) => [0, 1, 3, 5, 7, 9, 11, 12, 13].includes(i)) : clusters;
  clusterSets.forEach(([x, y, z, w, h, rz, ry], i) => {
    leaf(p, { w, h, depth: lod ? 0.05 : 0.07, bevel: lod ? 0 : 0.014, at: [x, y, z], rot: [i % 2 ? 18 : -14, ry + (i % 3 ? 8 : -8), rz], color: leafCols[i % 3] });
  });
  if (!lod) {
    // extra fan leaf on pillars mid height
    leaf(p, { w: 0.32, h: 0.52, depth: 0.06, bevel: 0.012, at: [-2.06, 1.36, -0.12], rot: [-10, 0, -38], color: C.mossLight });
    leaf(p, { w: 0.32, h: 0.52, depth: 0.06, bevel: 0.012, at: [2.06, 1.42, -0.12], rot: [-10, 0, 38], color: C.moss });
    leaf(p, { w: 0.30, h: 0.48, depth: 0.06, bevel: 0.012, at: [-2.04, 2.20, 0.14], rot: [8, 12, -48], color: C.mossDark });
    leaf(p, { w: 0.30, h: 0.48, depth: 0.06, bevel: 0.012, at: [2.04, 2.24, 0.14], rot: [8, -12, 48], color: C.mossLight });
  }
  if (lod) {
    // two extra leaves on LOD1 to keep the crown silhouette full
    leaf(p, { w: 0.30, h: 0.46, depth: 0.05, at: [-0.62, 3.54, 0.10], rot: [10, 14, -32], color: C.mossLight });
    leaf(p, { w: 0.30, h: 0.46, depth: 0.05, at: [0.66, 3.48, -0.10], rot: [-8, -14, 34], color: C.mossLight });
  }
  // moss clumps tucked on the crown
  mossClump(p, -0.56, 3.62, 0.02, 0.20, 0.48, C.moss, lod ? 0 : 1, 15);
  mossClump(p, 0.62, 3.56, 0.04, 0.19, 0.48, C.mossDark, lod ? 0 : 1, 50);
  mossClump(p, -1.52, 3.02, 0.02, 0.17, 0.52, C.moss, lod ? 0 : 1, 80);
  // two linen ribbons hanging from arch
  const ribbonPoly = [[-0.09, 0], [0.09, 0], [0.10, -0.30], [0.07, -0.62], [0.11, -0.84], [0.02, -0.74], [-0.04, -0.88], [-0.08, -0.60], [-0.10, -0.28]];
  p.extrude({ poly: ribbonPoly, depth: lod ? 0.03 : 0.04, bevel: lod ? 0 : 0.008, at: [-1.08, 3.46, -0.32], rot: [-6, 8, 3], color: C.linen });
  p.extrude({ poly: ribbonPoly, depth: lod ? 0.03 : 0.04, bevel: lod ? 0 : 0.008, at: [0.86, 3.60, -0.34], rot: [-5, -10, -4], scale: [0.88, 0.88, 1], color: C.linenLight });
  // brass ring clasps at ribbon tops
  p.ring({ R: 0.11, section: ringRect(0.03, 0.035), seg: lod ? 6 : 8, rot: [90, 0, 0], at: [-1.08, 3.52, -0.20], color: C.brass });
  p.ring({ R: 0.10, section: ringRect(0.03, 0.035), seg: lod ? 6 : 8, rot: [90, 0, 0], at: [0.86, 3.66, -0.20], color: C.brass });
  // small brass leaf-pins on pillars
  if (!lod) {
    for (const side of [-1, 1]) {
      p.ico({ r: 0.05, detail: 0, at: [side * px, 1.48, -0.29], scale: [1, 1, 0.6], color: C.brass });
    }
  }
  normalizeParts([p]);
  return { p };
}

// ===========================================================================
// 3. elf_star_lantern — [1.2, 2.8, 1.2] — curved post, hanging 5-point star lamp
// ===========================================================================
function buildElfStarLantern(lod) {
  const p = new Part('elf_star_lantern');
  const glow = new Part('emissive_slot', [0, 0, 0]);
  const segPost = lod ? 6 : 8;
  // spiral root base (3 roots winding around base)
  const nRoot = lod ? 2 : 3;
  for (let k = 0; k < nRoot; k += 1) {
    const a0 = k * 120 + 20;
    const pts = [];
    const n = lod ? 3 : 5;
    for (let i = 0; i < n; i += 1) {
      const t = i / (n - 1);
      const a = (a0 + t * 200) * DEG;
      const rad = 0.55 - t * 0.32;
      pts.push([Math.sin(a) * rad, 0.05 + t * 0.22 + Math.sin(t * Math.PI) * 0.05, 0.20 + Math.cos(a) * rad * 0.85]);
    }
    p.tube({ points: pts, radii: lod ? [0.08, 0.06, 0.05] : [0.085, 0.08, 0.07, 0.06, 0.045], seg: lod ? 4 : 6, phase: 45, color: k === 1 ? C.timberDark : C.timber });
  }
  // base stones
  p.ico({ r: 0.24, detail: lod ? 0 : 1, at: [-0.34, 0.10, 0.10], scale: [1.1, 0.55, 1.0], floor: -0.07, rot: [0, 30, 0], color: C.stoneDark });
  p.ico({ r: 0.22, detail: lod ? 0 : 1, at: [0.32, 0.09, 0.30], scale: [1.05, 0.55, 0.95], floor: -0.06, rot: [0, -20, 0], color: C.stone });
  if (!lod) p.ico({ r: 0.16, detail: 1, at: [0.10, 0.08, -0.22], scale: [1.1, 0.55, 1.0], floor: -0.045, color: C.stoneLight });
  // curved timber post
  p.tube({
    points: [[0, 0.12, 0.24], [0.05, 0.82, 0.27], [-0.04, 1.50, 0.24], [0.03, 2.06, 0.20], [0.0, 2.42, 0.12], [0.0, 2.64, -0.02]],
    radii: lod ? [0.075, 0.07, 0.065, 0.058, 0.052, 0.045] : [0.08, 0.075, 0.068, 0.062, 0.055, 0.048], seg: segPost, phase: 45, color: C.timber,
  });
  // vine winding up the post
  p.tube({
    points: [[0.10, 0.42, 0.20], [-0.10, 0.78, 0.10], [0.10, 1.14, 0.30], [-0.09, 1.52, 0.16], [0.09, 1.88, 0.26], [-0.06, 2.18, 0.12]],
    radii: lod ? 0.035 : [0.04, 0.036, 0.034, 0.03, 0.028, 0.024], seg: lod ? 4 : 5, phase: 45, color: C.mossDark,
  });
  // brass hook arm curving forward
  p.tube({
    points: [[0.0, 2.55, 0.04], [0.0, 2.74, -0.10], [0.0, 2.77, -0.28], [0.0, 2.68, -0.40], [0.0, 2.55, -0.41]],
    radii: lod ? [0.05, 0.046, 0.04, 0.035, 0.03] : [0.052, 0.048, 0.042, 0.036, 0.03], seg: lod ? 4 : 6, phase: 45, color: C.brass,
  });
  // small cross arm for dangling charms
  p.tube({ points: [[0.0, 2.72, -0.14], [-0.27, 2.66, -0.12], [-0.33, 2.63, -0.12]], radii: [0.04, 0.034, 0.03], seg: lod ? 4 : 5, phase: 45, color: C.brassDark });
  p.tube({ points: [[0.0, 2.72, -0.14], [0.27, 2.67, -0.12], [0.33, 2.64, -0.12]], radii: [0.04, 0.034, 0.03], seg: lod ? 4 : 5, phase: 45, color: C.brassDark });
  // brass scroll curl at arm top
  p.ring({ R: 0.075, section: ringRect(0.026, 0.028), seg: lod ? 6 : 8, a0: 0, a1: 270, rot: [0, 90, 0], at: [0, 2.80, 0.02], color: C.brass });
  // post band rings
  p.ring({ R: 0.088, section: ringRect(0.028, 0.04), seg: lod ? 6 : 8, at: [0.02, 0.86, 0.265], color: C.brassDark });
  p.ring({ R: 0.072, section: ringRect(0.025, 0.035), seg: lod ? 6 : 8, at: [0.0, 2.42, 0.12], color: C.brass });
  // hanging link + star lamp
  const sx = 0;
  const sy = 2.16;
  const sz = -0.41;
  p.ring({ R: 0.055, section: ringRect(0.018, 0.02), seg: lod ? 6 : 8, rot: [90, 0, 0], at: [sx, 2.50, sz], color: C.brassDark });
  const starR = 0.31;
  const starr = 0.14;
  // brass frame star
  p.extrude({ poly: starPoly(starR, starr), depth: 0.15, bevel: lod ? 0.015 : 0.028, at: [sx, sy, sz], rot: [0, 4, 0], color: C.brass });
  // glow core star protrudes through both faces
  glow.extrude({ poly: starPoly(0.205, 0.092), depth: 0.21, bevel: lod ? 0 : 0.012, at: [sx, sy, sz], rot: [0, 4, 0], color: C.cyan });
  glow.ico({ r: 0.07, detail: lod ? 0 : 1, at: [sx, sy, sz - 0.075], scale: [1, 1, 0.55], rot: [0, 4, 0], color: C.cyanSoft });
  if (!lod) {
    // small brass rays/studs between star points
    for (let i = 0; i < 5; i += 1) {
      const a = (90 + 36 + i * 72) * DEG;
      p.ico({ r: 0.035, detail: 0, at: [sx + Math.cos(a) * 0.21, sy + Math.sin(a) * 0.21, sz - 0.07], scale: [1, 1, 0.7], color: C.brassDark });
    }
  }
  // leaf ornaments on post
  const leafPlaces = lod
    ? [[-0.14, 1.22, 0.22, -42, C.moss], [0.16, 1.76, 0.24, 40, C.mossLight]]
    : [[-0.15, 1.16, 0.22, -46, C.moss], [0.17, 1.72, 0.24, 44, C.mossLight], [-0.15, 2.02, 0.18, -58, C.mossDark], [0.19, 0.66, 0.22, 50, C.moss]];
  leafPlaces.forEach(([x, y, z, rz, col]) => {
    leaf(p, { w: 0.28, h: 0.44, depth: 0.05, bevel: lod ? 0 : 0.012, at: [x, y, z], rot: [-8, 0, rz], color: col });
  });
  // two dangling charms (ring + diamond pendant)
  for (const side of [-1, 1]) {
    const cx = side * 0.33;
    const cz = -0.10;
    p.tube({ points: [[cx, 2.62, cz], [cx, 2.50, cz]], radii: 0.016, seg: 4, phase: 45, color: C.brassDark });
    p.ring({ R: 0.045, section: ringRect(0.016, 0.018), seg: lod ? 5 : 6, rot: [90, 0, 0], at: [cx, 2.45, cz], color: C.brass });
    p.extrude({ poly: [[0, 0.11], [0.06, 0], [0, -0.11], [-0.06, 0]], depth: 0.05, bevel: lod ? 0 : 0.01, at: [cx, 2.29, cz], rot: [0, 0, side * 8], color: side > 0 ? C.linen : C.mossLight });
  }
  // moss clumps on base
  mossClump(p, -0.28, 0.13, 0.36, 0.16, 0.45, C.moss, lod ? 0 : 1, 20);
  mossClump(p, 0.26, 0.12, 0.02, 0.15, 0.45, C.mossDark, lod ? 0 : 1, 60);
  if (!lod) mossClump(p, 0.05, 0.10, 0.46, 0.13, 0.45, C.mossLight, 0, 0);
  if (!lod) mossClump(p, 0.0, 2.66, 0.0, 0.10, 0.5, C.moss, 0, 30);
  normalizeParts([p, glow]);
  return { p, glow };
}

// ===========================================================================
// 4. elf_leaf_banner — [1.3, 3.4, 0.7] — leaf-cut pole banner
// ===========================================================================
function buildElfLeafBanner(lod) {
  const p = new Part('elf_leaf_banner');
  const seed = rng(4404);
  // pole base stone + stones
  p.ico({ r: 0.30, detail: lod ? 0 : 1, at: [0.40, 0.16, 0.12], scale: [1.05, 0.52, 0.95], floor: -0.13, rot: [0, 20, 0], color: C.stone });
  p.ico({ r: 0.20, detail: lod ? 0 : 1, at: [0.14, 0.10, 0.20], scale: [1.0, 0.55, 0.9], floor: -0.05, rot: [0, -25, 0], color: C.stoneDark });
  if (!lod) p.ico({ r: 0.17, detail: 1, at: [0.64, 0.09, -0.02], scale: [1.0, 0.55, 0.95], floor: -0.045, rot: [0, 50, 0], color: C.stoneLight });
  // curved slender pole
  p.tube({
    points: [[0.40, 0.14, 0.12], [0.37, 0.82, 0.10], [0.43, 1.52, 0.07], [0.38, 2.20, 0.05], [0.41, 2.74, 0.03], [0.39, 3.02, 0.0]],
    radii: lod ? [0.062, 0.057, 0.052, 0.048, 0.044, 0.04] : [0.065, 0.06, 0.055, 0.05, 0.045, 0.04], seg: lod ? 6 : 8, phase: 45, color: C.timber,
  });
  // cross arm for banner
  p.tube({ points: [[0.42, 2.98, 0.02], [-0.16, 3.00, -0.06], [-0.32, 2.98, -0.08]], radii: [0.042, 0.036, 0.028], seg: lod ? 4 : 6, phase: 45, color: C.timberDark });
  // leaf finial at top
  leaf(p, { w: 0.36, h: 0.50, depth: lod ? 0.06 : 0.075, bevel: lod ? 0 : 0.016, at: [0.385, 2.92, -0.01], rot: [0, 12, -10], color: C.moss });
  if (!lod) {
    leaf(p, { w: 0.22, h: 0.34, depth: 0.055, bevel: 0.012, at: [0.36, 2.98, 0.03], rot: [0, -24, -44], color: C.mossLight });
    leaf(p, { w: 0.20, h: 0.32, depth: 0.05, bevel: 0.01, at: [0.44, 3.00, 0.02], rot: [0, 22, 38], color: C.mossDark });
    p.ico({ r: 0.045, detail: 0, at: [0.385, 2.96, -0.05], scale: [1, 1, 0.6], color: C.brass });
  }
  // brass rings on pole + banner clasp
  p.ring({ R: 0.078, section: ringRect(0.028, 0.036), seg: lod ? 6 : 8, at: [0.40, 2.84, 0.015], color: C.brass });
  p.ring({ R: 0.074, section: ringRect(0.024, 0.032), seg: lod ? 6 : 8, at: [0.41, 1.92, 0.05], color: C.brassDark });
  p.ring({ R: 0.082, section: ringRect(0.026, 0.035), seg: lod ? 6 : 8, at: [0.39, 0.64, 0.10], color: C.brass });
  p.ring({ R: 0.09, section: ringRect(0.026, 0.032), seg: lod ? 6 : 8, rot: [90, 0, 0], at: [-0.14, 2.98, -0.12], color: C.brass });
  // big leaf-shaped cloth banner (moss under-panel + linen main)
  const bx = -0.12;
  const by = 2.90;
  const mainPoly = lod
    ? [[-0.05, 0.0], [0.10, -0.06], [0.25, -0.22], [0.32, -0.55], [0.29, -0.92], [0.20, -1.24], [0.24, -1.48], [0.08, -1.38], [-0.03, -1.62], [-0.16, -1.42], [-0.29, -1.48], [-0.33, -1.14], [-0.36, -0.76], [-0.35, -0.44], [-0.25, -0.16], [-0.13, -0.03]]
    : [[-0.05, 0.0], [0.10, -0.05], [0.22, -0.16], [0.32, -0.40], [0.35, -0.68], [0.31, -0.96], [0.27, -1.20], [0.25, -1.42], [0.28, -1.54], [0.16, -1.44], [0.07, -1.58], [-0.02, -1.66], [-0.11, -1.48], [-0.20, -1.56], [-0.28, -1.42], [-0.30, -1.18], [-0.35, -0.94], [-0.37, -0.66], [-0.34, -0.38], [-0.25, -0.14]];
  p.extrude({ poly: mainPoly, depth: lod ? 0.055 : 0.07, bevel: lod ? 0 : 0.018, at: [bx, by, -0.10], rot: [2, 5, 2], color: C.linen });
  // moss leaf-shaped overlay panel (inner leaf)
  const innerPoly = lod
    ? [[0, 0], [0.16, -0.14], [0.23, -0.48], [0.18, -0.88], [0.02, -1.22], [-0.20, -0.92], [-0.24, -0.50], [-0.14, -0.16]]
    : [[0, 0], [0.10, -0.06], [0.19, -0.22], [0.24, -0.48], [0.22, -0.72], [0.16, -0.96], [0.02, -1.22], [-0.08, -1.02], [-0.18, -1.06], [-0.22, -0.80], [-0.25, -0.52], [-0.21, -0.26], [-0.12, -0.10]];
  p.extrude({ poly: innerPoly, depth: 0.045, bevel: lod ? 0 : 0.012, at: [-0.02, 2.62, -0.145], rot: [2, 5, 2], scale: [0.80, 0.80, 1], color: C.moss });
  // cyan-enamel star pictogram on banner front (vertex colour, not emissive)
  p.extrude({ poly: starPoly(0.14, 0.06), depth: 0.032, bevel: lod ? 0 : 0.008, at: [-0.02, 2.22, -0.195], rot: [2, 5, 2], color: C.cyan });
  if (!lod) {
    // small brass studs + chevron marks below star
    for (const [x, y] of [[-0.14, 1.62], [0.12, 1.60], [0.0, 1.42]]) {
      p.ico({ r: 0.032, detail: 0, at: [x, y, -0.20], scale: [1, 1, 0.55], color: C.brass });
    }
    addBox(p, [0.12, 0.032, 0.032], [-0.06, 1.86, -0.20], 0, C.linenLight, [0, 0, 32]);
    addBox(p, [0.12, 0.032, 0.032], [0.06, 1.86, -0.20], 0, C.linenLight, [0, 0, -32]);
  }
  // tattered corner flap peeling forward
  p.extrude({ poly: [[0, 0], [0.16, 0.04], [0.20, -0.18], [0.06, -0.26]], depth: 0.03, bevel: lod ? 0 : 0.006, at: [-0.40, 1.46, -0.12], rot: [16, -28, 6], color: C.linenDark });
  // mossy leaf pommels / tassels hanging from arm tip
  for (const [dx, col] of [[0, C.linen], [-0.09, C.mossLight]]) {
    if (lod && dx !== 0) continue;
    p.extrude({ poly: [[-0.04, 0], [0.04, 0], [0.05, -0.22], [0, -0.36], [-0.05, -0.22]], depth: 0.028, at: [bx - 0.24 + dx, 2.92, -0.09], rot: [0, 8, 0], color: col });
  }
  // moss at base
  mossClump(p, 0.20, 0.12, 0.30, 0.16, 0.45, C.moss, lod ? 0 : 1, 10 + seed() * 20);
  mossClump(p, 0.62, 0.11, 0.26, 0.15, 0.45, C.mossDark, lod ? 0 : 1, 50 + seed() * 20);
  if (!lod) mossClump(p, 0.42, 0.09, 0.36, 0.12, 0.45, C.mossLight, 0, 0);
  normalizeParts([p]);
  return { p };
}

// ===========================================================================
// 5. elf_moon_basin — [2.0, 1.3, 2.0] — carved stone birdbath with crescent rim
// ===========================================================================
function buildElfMoonBasin(lod) {
  const p = new Part('elf_moon_basin');
  const seg8 = lod ? 6 : 8;
  const seg12 = lod ? 8 : 12;
  // octagonal stepped plinth
  p.lathe({
    profile: [[0, 0], [0.60, 0], [0.63, 0.06], [0.56, 0.13], [0.46, 0.15], [0, 0.15]],
    seg: seg8, phase: 22.5, color: ({ band }) => (band <= 1 ? C.stoneDark : C.stone),
  });
  p.lathe({
    profile: [[0, 0.15], [0.40, 0.15], [0.38, 0.23], [0.29, 0.27], [0, 0.27]],
    seg: seg8, phase: 22.5, color: ({ band }) => (band === 0 ? C.stoneDark : C.stoneLight),
  });
  // fluted pedestal
  p.lathe({
    profile: [[0, 0.25], [0.26, 0.25], [0.24, 0.33], [0.18, 0.42], [0.155, 0.58], [0.19, 0.74], [0.27, 0.84], [0, 0.84]],
    seg: seg8 + 2, phase: 10, color: ({ band }) => (band <= 1 ? C.stoneDark : band >= 5 ? C.stoneLight : C.stone),
  });
  const nFlute = lod ? 4 : 6;
  for (let i = 0; i < nFlute; i += 1) {
    const a = (i / nFlute) * 360 + 15;
    const x = Math.sin(a * DEG) * 0.185;
    const z = Math.cos(a * DEG) * 0.185;
    p.tube({ points: [[x, 0.38, z], [Math.sin(a * DEG) * 0.17, 0.55, Math.cos(a * DEG) * 0.17], [Math.sin(a * DEG) * 0.21, 0.72, Math.cos(a * DEG) * 0.21]], radii: [0.035, 0.034, 0.032], seg: lod ? 4 : 5, phase: 45, color: i % 2 ? C.stoneLight : C.stoneDark });
  }
  // big carved bowl (thick shell)
  const bowlProfile = lod
    ? [[0, 0.80], [0.34, 0.80], [0.60, 0.88], [0.86, 1.06], [0.97, 1.26], [0.97, 1.31], [0.86, 1.31], [0.76, 1.14], [0.52, 1.00], [0, 0.94]]
    : [[0, 0.80], [0.30, 0.80], [0.52, 0.86], [0.72, 0.97], [0.88, 1.11], [0.96, 1.24], [0.97, 1.31], [0.92, 1.31], [0.86, 1.25], [0.78, 1.13], [0.60, 1.01], [0.35, 0.94], [0, 0.92]];
  p.lathe({
    profile: bowlProfile, seg: seg12, phase: 15,
    color: ({ band }) => {
      if (band <= 1) return C.stoneDark;
      if (band >= (lod ? 5 : 7)) return C.stoneLight;
      return band % 2 ? C.stone : C.stone;
    },
  });
  // rim beading studs
  const nBeads = lod ? 6 : 10;
  for (let i = 0; i < nBeads; i += 1) {
    const a = (i / nBeads) * 360 + 18;
    if (Math.abs(Math.sin(a * DEG)) < 0.2 && Math.cos(a * DEG) < -0.5) continue; // leave room for crescent
    p.ico({ r: 0.055, detail: 0, at: [Math.sin(a * DEG) * 0.955, 1.305, Math.cos(a * DEG) * 0.955], scale: [1, 0.75, 1], color: i % 2 ? C.brassDark : C.stoneLight });
  }
  // static teal-gray water disc inside bowl
  p.lathe({ profile: [[0, 0.99], [0.80, 0.99], [0.80, 1.07], [0.72, 1.09], [0, 1.09]], seg: seg12, phase: 15, color: ({ band }) => (band >= 2 ? C.waterLight : C.water) });
  if (!lod) {
    // ripples + floating lily pads
    p.ring({ R: 0.44, section: ringRect(0.028, 0.012), seg: 12, at: [0, 1.092, 0], color: C.waterLight });
    p.ring({ R: 0.60, section: ringRect(0.022, 0.010), seg: 12, a0: 30, a1: 210, at: [0, 1.092, 0], color: C.waterLight });
  }
  const padPoly = [[-0.09, -0.02], [-0.07, 0.07], [0.01, 0.11], [0.09, 0.06], [0.08, -0.03], [0.0, -0.08]];
  p.extrude({ poly: padPoly, depth: 0.018, at: [-0.30, 1.105, -0.22], rot: [-90, 25, 0], scale: [1.3, 1.3, 1], color: C.mossLight });
  p.extrude({ poly: padPoly, depth: 0.018, at: [0.34, 1.105, 0.18], rot: [-90, 140, 0], scale: [1.05, 1.05, 1], color: C.moss });
  if (!lod) p.extrude({ poly: padPoly, depth: 0.018, at: [0.16, 1.105, -0.42], rot: [-90, 70, 0], scale: [0.85, 0.85, 1], color: C.mossDark });
  // crescent-moon brass/linen inlay on front rim
  const cres = crescentPoly(0.27, 0.21, 0.10, lod ? 4 : 6);
  p.extrude({ poly: cres, depth: 0.065, bevel: lod ? 0 : 0.014, at: [0.02, 1.11, -0.93], rot: [-8, 0, 58], color: C.brass });
  const cres2 = crescentPoly(0.215, 0.17, 0.08, lod ? 4 : 5);
  p.extrude({ poly: cres2, depth: 0.04, at: [-0.05, 1.13, -0.975], rot: [-8, 0, 58], color: C.linen });
  if (!lod) {
    for (const [x, y] of [[0.33, 1.15], [0.45, 1.05], [-0.35, 1.14]]) {
      p.extrude({ poly: starPoly(0.06, 0.026), depth: 0.03, at: [x, y, -0.90 - Math.abs(x) * 0.10], rot: [-6, x * -30, 0], color: C.brass });
    }
  }
  // moss ring at base
  const nMoss = lod ? 3 : 6;
  for (let i = 0; i < nMoss; i += 1) {
    const a = (i / (lod ? 3 : 6)) * 360 + 20;
    mossClump(p, Math.sin(a * DEG) * 0.52, 0.12, Math.cos(a * DEG) * 0.52, i % 2 ? 0.18 : 0.21, 0.45, i % 3 === 0 ? C.mossDark : i % 3 === 1 ? C.moss : C.mossLight, lod ? 0 : 1, a);
  }
  // 2 curved root / stone ornaments flanking the pedestal
  p.tube({
    points: [[-0.62, 0.06, -0.16], [-0.84, 0.38, -0.12], [-0.88, 0.72, -0.04], [-0.76, 0.98, 0.04]],
    radii: lod ? [0.10, 0.09, 0.07, 0.04] : [0.105, 0.095, 0.075, 0.04], seg: lod ? 4 : 6, phase: 45, color: C.timberDark,
  });
  p.tube({
    points: [[0.62, 0.06, 0.14], [0.84, 0.36, 0.10], [0.89, 0.68, 0.02], [0.80, 0.90, -0.06]],
    radii: lod ? [0.10, 0.09, 0.07, 0.04] : [0.10, 0.09, 0.07, 0.04], seg: lod ? 4 : 6, phase: 45, color: C.timberDark,
  });
  if (!lod) {
    p.ico({ r: 0.13, detail: 1, at: [-0.70, 0.10, 0.30], scale: [1.1, 0.6, 1.0], floor: -0.05, color: C.stone });
    p.ico({ r: 0.12, detail: 1, at: [0.68, 0.09, 0.34], scale: [1.05, 0.6, 1.0], floor: -0.05, color: C.stoneDark });
    mossClump(p, -0.80, 0.72, -0.02, 0.11, 0.55, C.moss, 0, 20);
    mossClump(p, 0.84, 0.60, 0.06, 0.10, 0.55, C.mossLight, 0, 40);
  }
  normalizeParts([p]);
  return { p };
}

// ===========================================================================
// 6. elf_seed_rack — [1.8, 1.8, 0.9] — two-tier tilted seed trays, pots, tags
// ===========================================================================
function buildElfSeedRack(lod) {
  const p = new Part('elf_seed_rack');
  // frame: back tall posts, front shorter posts, slanted side rails
  for (const sx of [-1, 1]) {
    addBox(p, [0.10, 1.56, 0.10], [sx * 0.74, 0.78, 0.27], 0, C.timberDark, [0, 0, sx * -1.2]);
    addBox(p, [0.10, 1.12, 0.10], [sx * 0.74, 0.56, -0.30], 0, C.timberDark, [0, 0, sx * 1.2]);
    addBox(p, [0.075, 0.98, 0.075], [sx * 0.74, 1.28, -0.02], 0, C.timber, [-35, 0, 0]);
    addBox(p, [0.045, 0.86, 0.045], [sx * 0.79, 0.74, 0.02], 0, C.timberDark, [12, 0, 0]);
  }
  addBox(p, [1.58, 0.08, 0.09], [0, 1.52, 0.26], 0, C.timber);
  addBox(p, [1.50, 0.075, 0.08], [0, 0.34, -0.27], 0, C.timberDark);
  addBox(p, [1.50, 0.07, 0.08], [0, 0.96, 0.20], 0, C.timberDark);
  // two tilted trays (planks), tilt rx=-18 so back is higher
  const tilt = -18;
  const tiers = [
    { y: 0.63, z: -0.10, w: 1.36, d: 0.50 },
    { y: 1.12, z: 0.02, w: 1.36, d: 0.48 },
  ];
  for (const t of tiers) {
    const nPl = lod ? 2 : 3;
    for (let i = 0; i < nPl; i += 1) {
      const dz = (i - (nPl - 1) / 2) * (t.d / nPl + 0.012);
      addBox(p, [t.w + (i % 2 ? 0.02 : -0.01), 0.05, t.d / nPl - 0.012], [0, t.y, t.z + dz], lod ? 0 : 0.012, i % 2 ? C.timber : C.timberLight, [tilt, 0, 0]);
    }
    addBox(p, [t.w + 0.04, 0.07, 0.045], [0, t.y - 0.135, t.z - Math.cos(tilt * DEG) * (t.d / 2) - 0.01], 0, C.timberDark, [tilt, 0, 0]);
    addBox(p, [t.w + 0.04, 0.05, 0.04], [0, t.y + 0.135, t.z + Math.cos(tilt * DEG) * (t.d / 2) + 0.005], 0, C.timberDark, [tilt, 0, 0]);
  }
  // pots + seedlings
  const potSeg = lod ? 6 : 8;
  const potProf = [[0, 0], [0.115, 0], [0.15, 0.07], [0.17, 0.18], [0.19, 0.25], [0.155, 0.26], [0, 0.21]];
  const pot = (x, y, z, col, plantCol) => {
    p.lathe({ profile: potProf, seg: potSeg, phase: 15, at: [x, y, z], color: ({ band }) => (band <= 1 ? C.stoneDark : band >= 4 ? C.linenDark : col) });
    if (lod) {
      p.tube({ points: [[x, y + 0.22, z], [x + 0.03, y + 0.46, z - 0.02]], radii: 0.018, seg: 4, phase: 45, color: C.mossDark });
      leaf(p, { w: 0.23, h: 0.38, depth: 0.035, at: [x + 0.02, y + 0.44, z - 0.04], rot: [-14, 0, 34], color: C.moss });
      leaf(p, { w: 0.21, h: 0.34, depth: 0.035, at: [x - 0.02, y + 0.44, z - 0.03], rot: [-12, 0, -38], color: plantCol });
    } else {
      p.tube({ points: [[x, y + 0.22, z], [x + 0.02, y + 0.40, z - 0.02], [x + 0.05, y + 0.56, z - 0.04]], radii: [0.022, 0.02, 0.016], seg: 4, phase: 45, color: C.mossDark });
      leaf(p, { w: 0.24, h: 0.40, depth: 0.04, at: [x + 0.03, y + 0.42, z - 0.05], rot: [-16, 8, 32], color: C.moss });
      leaf(p, { w: 0.23, h: 0.38, depth: 0.04, at: [x - 0.03, y + 0.42, z - 0.04], rot: [-14, -10, -36], color: plantCol });
      leaf(p, { w: 0.20, h: 0.34, depth: 0.035, at: [x + 0.06, y + 0.42, z + 0.02], rot: [-6, 72, 18], color: C.mossLight });
      p.ico({ r: 0.05, detail: 0, at: [x - 0.07, y + 0.68, z - 0.06], scale: [1, 1.4, 1], color: C.mossLight });
    }
  };
  const trayTop = (t, zOff) => t.y + 0.035 - Math.sin(tilt * DEG) * zOff;
  const [lo, up] = tiers;
  pot(-0.40, trayTop(up, 0.02), up.z + 0.02, C.stoneLight, C.mossLight);
  pot(0.34, trayTop(up, 0.03), up.z + 0.03, C.linenDark, C.moss);
  pot(-0.36, trayTop(lo, -0.02), lo.z - 0.02, C.linenDark, C.moss);
  pot(0.42, trayTop(lo, 0.0), lo.z, C.stoneLight, C.mossLight);
  // seed bags
  const bag = (x, y, z, s, col, detail) => {
    p.ico({ r: 0.14, detail, at: [x, y + 0.13 * s, z], scale: [1.0 * s, 1.05 * s, 0.82 * s], floor: -0.10 * s, rot: [0, 20, 0], color: col });
    p.tube({ points: [[x, y + 0.24 * s, z], [x + 0.01, y + 0.33 * s, z - 0.01], [x - 0.03, y + 0.38 * s, z - 0.02]], radii: [0.035 * s, 0.045 * s, 0.06 * s], seg: 4, phase: 45, color: C.linenDark });
    addBox(p, [0.10, 0.07, 0.025], [x + 0.01, y + 0.30 * s, z - 0.085 * s], 0, C.brass, [8, 0, 4]);
  };
  bag(0.02, trayTop(lo, -0.02) + 0.01, lo.z - 0.02, 0.82, C.linen, lod ? 0 : 1);
  if (!lod) bag(-0.04, trayTop(up, -0.08) + 0.02, up.z - 0.12, 0.62, C.linenLight, 0);
  // brass tag plaques with leaf pictograms along the tray lips
  const tag = (x, y, z) => {
    addBox(p, [0.19, 0.115, 0.03], [x, y, z], 0, C.brass);
    p.extrude({ poly: leafPoly(0.075, 0.105), depth: 0.028, at: [x, y - 0.052, z - 0.008], color: C.brassDark });
  };
  tag(-0.52, 0.53, -0.38);
  tag(0.52, 0.53, -0.38);
  tag(-0.52, 1.03, -0.26);
  if (!lod) tag(0.52, 1.03, -0.26);
  // small glassless frame on top back
  addBox(p, [0.055, 0.30, 0.06], [-0.26, 1.70, 0.27], 0, C.timberLight);
  addBox(p, [0.055, 0.30, 0.06], [0.26, 1.70, 0.27], 0, C.timberLight);
  addBox(p, [0.58, 0.055, 0.06], [0, 1.85, 0.27], 0, C.timberLight);
  addBox(p, [0.58, 0.05, 0.055], [0, 1.57, 0.27], 0, C.timber, [0, 0, 2]);
  p.tube({ points: [[0.0, 1.59, 0.27], [0.02, 1.72, 0.27]], radii: 0.018, seg: 4, phase: 45, color: C.mossDark });
  leaf(p, { w: 0.18, h: 0.27, depth: 0.035, at: [0.0, 1.66, 0.25], rot: [-10, 0, 8], color: C.moss });
  if (!lod) {
    for (const [x, y] of [[-0.26, 1.85], [0.26, 1.85], [-0.26, 1.57], [0.26, 1.57]]) {
      p.ico({ r: 0.038, detail: 0, at: [x, y, 0.23], scale: [1, 1, 0.6], color: C.brass });
    }
  }
  // moss clumps on legs/tray corners
  mossClump(p, -0.74, 0.12, 0.32, 0.16, 0.45, C.moss, lod ? 0 : 1, 15);
  mossClump(p, 0.74, 0.11, -0.30, 0.15, 0.45, C.mossDark, lod ? 0 : 1, 50);
  if (!lod) {
    mossClump(p, 0.72, 0.11, 0.32, 0.14, 0.45, C.moss, 1, 80);
    mossClump(p, -0.74, 1.50, 0.26, 0.11, 0.5, C.mossLight, 1, 0);
    mossClump(p, 0.40, 0.18, 0.34, 0.11, 0.5, C.moss, 0, 20);
    mossClump(p, -0.50, 0.18, -0.34, 0.10, 0.5, C.mossDark, 0, 40);
    p.tube({ points: [[-0.70, 0.65, -0.16], [-0.62, 0.71, -0.24], [-0.52, 0.73, -0.28]], radii: [0.035, 0.04, 0.055], seg: 5, phase: 45, color: C.timberLight });
  }
  normalizeParts([p]);
  return { p };
}

// ===========================================================================
// 7. elf_standing_shrine — [1.1, 1.6, 0.9] — slanted tablet + bowl + flowers
// ===========================================================================
function buildElfStandingShrine(lod) {
  const p = new Part('elf_standing_shrine');
  // base slabs
  addBox(p, [0.94, 0.12, 0.66], [0, 0.06, 0.0], lod ? 0 : 0.025, C.stone, [0, 0, 0]);
  addBox(p, [0.80, 0.11, 0.52], [0.01, 0.175, 0.02], lod ? 0 : 0.02, C.stoneDark, [0, 2, 0]);
  // slanted tablet (leaning back ~7 deg) + runes rotated together
  const tab = new Part('tab');
  const tabPoly = lod
    ? [[-0.34, 0.20], [-0.30, 1.02], [-0.20, 1.38], [0.06, 1.48], [0.29, 1.22], [0.34, 0.68], [0.31, 0.20]]
    : [[-0.34, 0.20], [-0.33, 0.62], [-0.30, 1.02], [-0.25, 1.26], [-0.18, 1.40], [0.05, 1.49], [0.16, 1.44], [0.29, 1.24], [0.34, 0.98], [0.35, 0.62], [0.31, 0.20]];
  tab.extrude({ poly: tabPoly, depth: 0.16, bevel: lod ? 0.02 : 0.03, at: [0, 0.0, 0.20], color: ({ c }) => (c[1] > 1.32 ? C.moss : c[1] < 0.30 ? C.stoneDark : C.stone) });
  const fz = 0.20 - 0.085;
  const runePoly = [[0, 0.085], [0.062, 0], [0, -0.085], [-0.062, 0]];
  tab.extrude({ poly: runePoly, depth: 0.032, at: [0, 1.10, fz], color: C.stoneLight });
  tab.extrude({ poly: runePoly, depth: 0.032, at: [0, 0.56, fz], scale: [0.85, 0.85, 1], color: C.stoneLight });
  tab.ring({ R: 0.085, section: ringRect(0.026, 0.02), seg: lod ? 6 : 8, rot: [90, 0, 0], at: [0.0, 0.83, fz], color: C.stoneDark });
  if (!lod) {
    tab.ring({ R: 0.05, section: ringRect(0.02, 0.018), seg: 8, rot: [90, 0, 0], at: [0.0, 0.83, fz], color: C.stoneLight });
    addBox(tab, [0.20, 0.032, 0.032], [-0.075, 1.28, fz], 0, C.stoneDark, [0, 0, 34]);
    addBox(tab, [0.20, 0.032, 0.032], [0.075, 1.28, fz], 0, C.stoneDark, [0, 0, -34]);
    addBox(tab, [0.30, 0.03, 0.032], [0, 0.38, fz], 0, C.stoneDark);
    addBox(tab, [0.16, 0.03, 0.032], [-0.22, 1.12, fz], 0, C.stoneLight, [0, 0, 90]);
    addBox(tab, [0.16, 0.03, 0.032], [0.22, 1.12, fz], 0, C.stoneLight, [0, 0, 90]);
  } else {
    addBox(tab, [0.26, 0.03, 0.032], [0, 1.28, fz], 0, C.stoneDark);
    addBox(tab, [0.30, 0.03, 0.032], [0, 0.38, fz], 0, C.stoneDark);
  }
  mossClump(tab, 0.03, 1.44, 0.18, 0.15, 0.45, C.moss, lod ? 0 : 1, 20);
  rotTris(tab, [7, 0, 0], [0, 0.22, 0.20]);
  mergePart(p, tab);
  // front pedestal + stone bowl with bright water/leaves
  const pz = -0.11;
  p.lathe({ profile: [[0, 0.20], [0.20, 0.20], [0.19, 0.25], [0.145, 0.34], [0.13, 0.48], [0.17, 0.56], [0, 0.56]], seg: lod ? 6 : 8, phase: 15, at: [0, 0, pz], color: ({ band }) => (band === 0 ? C.stoneDark : C.stone) });
  p.lathe({
    profile: lod
      ? [[0, 0.54], [0.20, 0.54], [0.28, 0.59], [0.325, 0.68], [0.33, 0.73], [0.28, 0.73], [0.23, 0.66], [0.16, 0.62], [0, 0.62]]
      : [[0, 0.54], [0.18, 0.54], [0.25, 0.56], [0.30, 0.61], [0.33, 0.69], [0.335, 0.74], [0.30, 0.745], [0.27, 0.70], [0.22, 0.65], [0.15, 0.62], [0, 0.62]],
    seg: lod ? 8 : 10, phase: 15, at: [0, 0, pz], color: ({ band }) => (band <= 1 ? C.stoneDark : band >= (lod ? 4 : 6) ? C.stoneLight : C.stone),
  });
  p.lathe({ profile: [[0, 0.64], [0.24, 0.64], [0.24, 0.69], [0, 0.70]], seg: lod ? 8 : 10, phase: 15, at: [0, 0, pz], color: ({ band }) => (band === 0 ? C.water : C.waterLight) });
  leaf(p, { w: 0.19, h: 0.30, depth: 0.035, at: [-0.07, 0.69, pz], rot: [-82, 30, 20], color: C.mossLight });
  leaf(p, { w: 0.16, h: 0.27, depth: 0.032, at: [0.09, 0.69, pz + 0.04], rot: [-78, -50, -15], color: C.moss });
  if (!lod) leaf(p, { w: 0.13, h: 0.23, depth: 0.028, at: [0.02, 0.70, pz - 0.11], rot: [-85, 100, 10], color: C.mossDark });
  // brass candle cup on the right of base + candle
  p.lathe({ profile: [[0, 0.20], [0.055, 0.20], [0.085, 0.24], [0.095, 0.31], [0.07, 0.31], [0.06, 0.25], [0, 0.25]], seg: lod ? 6 : 8, phase: 15, at: [0.40, 0, -0.16], color: C.brass });
  p.lathe({ profile: [[0, 0.24], [0.042, 0.24], [0.042, 0.40], [0.03, 0.42], [0, 0.42]], seg: lod ? 5 : 6, phase: 15, at: [0.40, 0, -0.16], color: C.linenLight });
  if (!lod) p.ico({ r: 0.025, detail: 0, at: [0.40, 0.445, -0.16], scale: [0.7, 1.5, 0.7], color: C.ink });
  // moss pads on base + around bowl
  mossClump(p, -0.34, 0.16, -0.12, 0.16, 0.42, C.moss, lod ? 0 : 1, 15);
  mossClump(p, 0.32, 0.16, -0.22, 0.14, 0.42, C.mossDark, lod ? 0 : 1, 55);
  if (!lod) {
    mossClump(p, -0.36, 0.16, 0.24, 0.15, 0.42, C.mossLight, 1, 100);
    mossClump(p, 0.24, 0.22, 0.34, 0.13, 0.5, C.moss, 1, 30);
    mossClump(p, -0.10, 0.17, 0.34, 0.11, 0.5, C.mossDark, 0, 0);
  }
  // 3 small flowers (stem + petals + brass heart)
  const flower = (x, y, z, h, petalCol, rotZ) => {
    p.tube({ points: [[x, y, z], [x + 0.02, y + h * 0.5, z - 0.01], [x + 0.015, y + h, z]], radii: [0.02, 0.017, 0.014], seg: lod ? 3 : 4, phase: 45, color: C.mossDark });
    const nPet = lod ? 4 : 5;
    for (let i = 0; i < nPet; i += 1) {
      const a = (i / nPet) * 360 + rotZ;
      p.ico({ r: 0.045, detail: 0, at: [x + 0.015 + Math.sin(a * DEG) * 0.06, y + h + 0.01, z + Math.cos(a * DEG) * 0.06], scale: [1, 0.55, 1], color: petalCol });
    }
    p.ico({ r: 0.035, detail: 0, at: [x + 0.015, y + h + 0.025, z], scale: [1, 0.8, 1], color: C.brass });
  };
  flower(-0.40, 0.18, -0.22, 0.28, C.linenLight, 10);
  flower(0.10, 0.19, 0.26, 0.26, C.linen, 40);
  flower(-0.16, 0.18, -0.34, 0.22, C.linenLight, 70);
  if (!lod) flower(0.42, 0.18, 0.16, 0.24, C.linen, 20);
  // small stacked stones at edges
  p.ico({ r: 0.12, detail: lod ? 0 : 1, at: [-0.45, 0.10, 0.22], scale: [1.0, 0.6, 0.95], floor: -0.05, rot: [0, 30, 0], color: C.stoneDark });
  p.ico({ r: 0.11, detail: lod ? 0 : 1, at: [0.45, 0.09, 0.18], scale: [1.0, 0.6, 0.9], floor: -0.045, rot: [0, -20, 0], color: C.stone });
  normalizeParts([p]);
  return { p };
}

// note: stoneBand alias fix (light band colour used by bowl)
C.stoneBand = C.stoneDark;

// ---------------------------------------------------------------------------
// asset definitions
// ---------------------------------------------------------------------------
const DEFS = [
  {
    name: 'elf_waystone', target: [1.1, 2.6, 1.0], solid: true, build: buildElfWaystone,
    aether_use: 'Elf grove waystone monolith with glowing cyan rune strips marking paths through the wood.',
  },
  {
    name: 'elf_living_arch', target: [4.8, 4.0, 1.6], solid: true, build: buildElfLivingArch,
    aether_use: 'Passable living-bough elf arch framing grove entrances and sanctuaries.',
  },
  {
    name: 'elf_star_lantern', target: [1.2, 2.8, 1.2], solid: true, build: buildElfStarLantern,
    aether_use: 'Curved elf post lantern with a hanging cyan star lamp lighting grove paths at dusk.',
  },
  {
    name: 'elf_leaf_banner', target: [1.3, 3.4, 0.7], solid: true, build: buildElfLeafBanner,
    aether_use: 'Tall leaf-cut cloth banner marking an elf grove hall or gathering place.',
  },
  {
    name: 'elf_moon_basin', target: [2.0, 1.3, 2.0], solid: true, build: buildElfMoonBasin,
    aether_use: 'Carved stone birdbath basin with a crescent-moon rim inlay and still teal water.',
  },
  {
    name: 'elf_seed_rack', target: [1.8, 1.8, 0.9], solid: true, build: buildElfSeedRack,
    aether_use: 'Two-tier elf timber seed rack holding pots of seedlings, seed bags and leaf tag plaques.',
  },
  {
    name: 'elf_standing_shrine', target: [1.1, 1.6, 0.9], solid: true, build: buildElfStandingShrine,
    aether_use: 'Small slanted rune-tablet elf shrine with a stone bowl and flowers for grove offerings.',
  },
];

// ---------------------------------------------------------------------------
// packing / stats / sidecar (skeleton from WAVE_CONTEXT.md)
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
  const makeParts = (lod) => {
    const res = def.build(lod);
    const parts = [res.p];
    if (res.glow) { res.glow.name = 'emissive_slot'; res.glow.pivot = [0, 0, 0]; parts.push(res.glow); }
    return parts;
  };
  writeProp(raw0, def.name, makeParts(0));
  writeProp(raw1, def.name, makeParts(1));
  pack(raw0, outDir, def.name);
  const tmp = path.join(RAW, '_lods');
  fs.mkdirSync(tmp, { recursive: true });
  pack(raw1, tmp, `${def.name}_auth1`);
  fs.copyFileSync(path.join(tmp, `${def.name}_auth1_lod0.glb`), path.join(outDir, `${def.name}_lod1.glb`));
  const s0 = worldStats(path.join(outDir, `${def.name}_lod0.glb`));
  const s1 = worldStats(path.join(outDir, `${def.name}_lod1.glb`));
  const hasGlow = def.build(0).glow !== undefined;
  const meta = {
    aether_use: def.aether_use,
    wave: 2,
    lane: 'W2-A',
    theme: 'elf_grove',
    tags: ['race', 'elf', 'elf_grove'],
  };
  if (hasGlow) meta.emissive_slot = true;
  const sidecar = {
    id: def.name,
    size_m: s0.size.map((v) => Number(v.toFixed(2))),
    place: 'floor',
    solid: def.solid,
    tris_lod0: s0.tris,
    tris_lod1: s1.tris,
    ...meta,
  };
  fs.writeFileSync(path.join(outDir, `${def.name}.json`), JSON.stringify(sidecar, null, 2) + '\n');
  const dev = s0.size.map((v, i) => `${(((v - def.target[i]) / def.target[i]) * 100).toFixed(1)}%`).join(',');
  console.log(`${def.name}: lod0=${s0.tris} (${s1.tris} is lod1, ${(s1.tris / s0.tris * 100).toFixed(1)}%) size=${s0.size.map((v) => v.toFixed(2)).join('x')} dev=[${dev}] min_y=${s0.min[1].toFixed(3)}`);
}

const only = process.argv.slice(2).filter((a) => !a.startsWith('-'));
for (const def of DEFS) {
  if (only.length && !only.includes(def.name)) continue;
  buildAsset(def);
}
