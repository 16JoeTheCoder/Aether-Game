// build_wave3_breakables_a.mjs — Wave 3 lane W3-A (breakables_more_a).
// Village breakable pairs: timber bench and oversized chair (intact + broken).
// Deterministic; authored LOD0 + authored LOD1 per asset. Usage (from repo root):
//   node assets/tools/generated-pipeline/generators/breakables_more_a/build_wave3_breakables_a.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds, rng, DEG, shade } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');
const REPO = path.resolve(PIPE, '../../..');
const FOLDER = 'breakables_more_a';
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
  stone: '#8A8172',
  stoneDark: '#746C5F',
  stoneLight: '#9E9585',
  clay: '#C37C4E',
  clayDark: '#A66A45',
  clayLight: '#D18F60',
  moss: '#5D744A',
  mossDark: '#4C6240',
  rope: '#8A7A5A',
  iron: '#4E5358',
  ironMid: '#5E6368',
  charcoal: '#3A3F44',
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

/** Rotate a subassembly about the origin then translate it, and merge into dst. */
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

/** Ground (min_y = 0) and centre X/Z. Returns the applied [dx, dy, dz] shift. */
function finalize(p) {
  const b = bounds([p]);
  const dx = -(b.min[0] + b.max[0]) / 2;
  const dy = -b.min[1];
  const dz = -(b.min[2] + b.max[2]) / 2;
  for (const t of p.tris) t.v = t.v.map((v) => [v[0] + dx, v[1] + dy, v[2] + dz]);
  return [dx, dy, dz];
}

// ---------------------------------------------------------------------------
// 1. break_bench_intact — 1.8 x 0.95 x 0.65
// ---------------------------------------------------------------------------
function buildBenchIntact(lod) {
  const p = new Part('break_bench_intact');

  // Three stone foot pads.
  const padX = [-0.70, 0.0, 0.70];
  const padYaw = [3, -2, 2];
  padX.forEach((x, i) => {
    addBox(p, [0.30, 0.06, 0.42], [x, 0.03, 0], lod ? 0 : 0.016, C.stone, [0, padYaw[i], 0]);
  });

  // Three shaped legs (hourglass profile) + iron foot collars.
  const legPoly = lod
    ? [[-0.08, 0.05], [0.08, 0.05], [0.055, 0.24], [0.09, 0.445], [-0.09, 0.445], [-0.055, 0.24]]
    : [[-0.085, 0.05], [0.085, 0.05], [0.07, 0.14], [0.055, 0.24], [0.06, 0.34], [0.095, 0.45],
      [-0.095, 0.45], [-0.06, 0.34], [-0.055, 0.24], [-0.07, 0.14]];
  for (const x of padX) {
    p.extrude({ poly: legPoly, depth: 0.17, bevel: lod ? 0 : 0.012, at: [x, 0, 0], color: C.timber });
    addBox(p, [0.155, 0.05, 0.185], [x, 0.105, 0], 0, C.timberDark);
  }

  // Apron rails, lower stretcher, under-seat cross braces.
  for (const z of [-0.185, 0.185]) {
    addBox(p, [1.52, 0.10, 0.07], [0, 0.405, z], lod ? 0 : 0.014, C.timberDark);
  }
  addBox(p, [1.50, 0.075, 0.075], [0, 0.175, 0], lod ? 0 : 0.012, C.timberDark);
  for (const x of padX) addBox(p, [0.09, 0.08, 0.46], [x, 0.395, 0], 0, C.timberDark);

  // Seat: three chunky planks with slight unevenness.
  const seatZ = [-0.196, 0.0, 0.196];
  const seatCols = [C.timber, C.plank, C.timber];
  seatZ.forEach((z, i) => {
    addBox(p, [1.76, 0.085, 0.192], [0.01 * (i - 1), 0.505, z], lod ? 0 : 0.018, seatCols[i],
      [0, [0.5, -0.4, 0.6][i], 0]);
  });
  // Worn notches on the seat front edge and a plank.
  addBox(p, [0.13, 0.028, 0.045], [-0.42, 0.549, -0.268], 0, C.timberDark, [0, 6, 0]);
  addBox(p, [0.09, 0.024, 0.05], [0.51, 0.549, 0.08], 0, C.timberDark, [0, -12, 0]);

  // Two brass strap bands with visible fasteners (bolts).
  for (const x of [-0.52, 0.52]) {
    addBox(p, [0.095, 0.02, 0.60], [x, 0.553, 0], 0, C.brass, [0, 1.5 * Math.sign(x), 0]);
    for (const s of [-1, 1]) {
      addBox(p, [0.095, 0.105, 0.022], [x, 0.492, s * 0.297], 0, C.brass);
      if (!lod) {
        addBox(p, [0.095, 0.03, 0.028], [x, 0.443, s * 0.297], 0, C.brassDark);
      }
    }
    const boltZ = lod ? [0] : [-0.17, 0.17];
    for (const z of boltZ) {
      p.ico({ r: 0.024, detail: 0, at: [x, 0.565, z], scale: [1, 0.45, 1], color: C.ironMid });
    }
    if (!lod) {
      for (const s of [-1, 1]) {
        p.ico({ r: 0.02, detail: 0, at: [x, 0.49, s * 0.31], scale: [1, 1, 0.4], color: C.ironMid });
      }
    }
  }

  // Low back: two posts, rail with painted clay-orange chevron mark, top cap.
  for (const x of [-0.74, 0.74]) {
    addBox(p, [0.085, 0.44, 0.078], [x, 0.735, 0.285], lod ? 0 : 0.014, C.timberDark, [-4, 0, 0]);
    if (!lod) addBox(p, [0.12, 0.035, 0.11], [x, 0.56, 0.278], 0, C.brassDark);
  }
  addBox(p, [1.58, 0.20, 0.065], [0, 0.845, 0.292], lod ? 0 : 0.016, C.timber, [-4, 0, 0]);
  addBox(p, [1.64, 0.048, 0.095], [0, 0.946, 0.302], lod ? 0 : 0.012, C.timberDark, [-4, 0, 0]);
  // Painted chevron (^): two clay bars overlapping at the apex, proud of rail front.
  addBox(p, [0.28, 0.072, 0.022], [-0.080, 0.848, 0.252], 0, C.clay, [0, 0, 40]);
  addBox(p, [0.28, 0.072, 0.022], [0.080, 0.848, 0.252], 0, C.clay, [0, 0, -40]);

  // One arm on the right end with rope lash at the joint.
  addBox(p, [0.085, 0.36, 0.09], [0.83, 0.68, 0.235], lod ? 0 : 0.012, C.timberDark, [-3, 0, 0]);
  addBox(p, [0.09, 0.085, 0.56], [0.83, 0.885, -0.005], lod ? 0 : 0.014, C.timber, [0, 0, -1]);
  addBox(p, [0.085, 0.20, 0.085], [0.83, 0.60, -0.245], 0, C.timberDark);
  // Rope lash coils around arm near the back post + knot + hanging tail.
  const coilZ = lod ? [0.16, 0.10] : [0.185, 0.135, 0.085, 0.035];
  for (const z of coilZ) addBox(p, [0.108, 0.103, 0.042], [0.83, 0.885, z], 0, C.rope, [0, 0, -1]);
  p.ico({ r: 0.05, detail: 0, at: [0.885, 0.86, 0.11], scale: [0.8, 1.1, 1], color: C.rope });
  if (!lod) {
    p.tube({
      points: [[0.885, 0.83, 0.11], [0.91, 0.74, 0.12], [0.90, 0.66, 0.10]],
      radii: [0.022, 0.019, 0.012], seg: 4, phase: 45, color: C.rope,
    });
  } else {
    cone(p, [0.885, 0.84, 0.11], [0.90, 0.69, 0.10], 0.022, 0.012, C.rope, 4);
  }

  // Moss and a peg at the foot pads.
  p.ico({ r: 0.075, detail: 0, at: [-0.76, 0.07, 0.15], scale: [1.3, 0.5, 1.0], floor: 0, color: C.moss });
  if (!lod) {
    p.ico({ r: 0.06, detail: 0, at: [0.78, 0.06, -0.15], scale: [1.2, 0.5, 1.0], floor: 0, color: C.mossDark });
  }

  finalize(p);
  return { part: p, solid: true };
}

// ---------------------------------------------------------------------------
// 2. break_bench_broken — 1.9 x 0.6 x 0.95
// ---------------------------------------------------------------------------
function benchJaggedLeg(fractureAt, lod) {
  // Snapped leg profile with a zig-zag raw top.
  const sub = new Part('leg');
  const poly = lod
    ? [[-0.085, 0.05], [0.085, 0.05], [0.062, 0.22], [0.08, 0.34], [0.02, 0.27], [-0.02, 0.38],
      [-0.07, 0.26], [-0.085, 0.14]]
    : [[-0.085, 0.05], [0.085, 0.05], [0.07, 0.14], [0.06, 0.24], [0.088, 0.34], [0.032, 0.275],
      [-0.012, 0.365], [-0.046, 0.265], [-0.08, 0.32], [-0.06, 0.20], [-0.085, 0.12]];
  sub.extrude({
    poly, depth: 0.17, bevel: lod ? 0 : 0.01,
    color: ({ c }) => (fractureAt && c[1] > fractureAt ? C.fracture : C.timber),
  });
  return sub;
}

function buildBenchBroken(lod) {
  const p = new Part('break_bench_broken');

  // Standing cracked leg on its stone foot pad (left).
  addBox(p, [0.30, 0.06, 0.42], [-0.62, 0.03, 0.06], lod ? 0 : 0.016, C.stone, [0, 4, 0]);
  const standLeg = benchJaggedLeg(0.27, lod);
  placeMerge(p, standLeg, [0, 0, 0], [-0.62, 0, 0.06]);
  addBox(p, [0.155, 0.05, 0.185], [-0.62, 0.105, 0.06], 0, C.timberDark);

  // Second leg snapped lower, lying on its side (right-front).
  const lieLeg = benchJaggedLeg(0.27, lod);
  placeMerge(p, lieLeg, [0, 0, 78], [0.38, 0.105, -0.22]);
  // Broken splinter piece of the same leg nearby.
  if (!lod) {
    const chipLeg = new Part('chip');
    chipLeg.extrude({
      poly: [[-0.07, 0], [0.07, 0], [0.065, 0.13], [0.0, 0.20], [-0.05, 0.12]],
      depth: 0.15, bevel: 0.006, color: C.timber,
    });
    placeMerge(p, chipLeg, [0, 30, 96], [0.78, 0.10, 0.05]);
  }

  // Loose foot pad tipped on debris (right) + broken stone chunk.
  addBox(p, [0.30, 0.06, 0.42], [0.70, 0.085, 0.16], lod ? 0 : 0.016, C.stone, [14, 24, 16]);
  addBox(p, [0.17, 0.055, 0.28], [0.03, 0.04, -0.34], lod ? 0 : 0.012, C.stoneDark, [0, -22, 0]);

  // Seat planks split and heaped / leaning (raw fracture ends lighter).
  const plankColor = (base) => ({ n, c }) => {
    if (Math.abs(n[0]) > 0.9 && c[1] > -0.2 && Math.abs(c[2]) < 0.12) return C.fracture;
    if (Math.abs(n[0]) > 0.9) return C.woodEnd;
    return base;
  };
  // Long broken plank leaning over the standing leg / debris.
  addBox(p, [1.08, 0.085, 0.192], [-0.28, 0.25, -0.14], lod ? 0 : 0.016,
    plankColor(C.timber), [8, -9, 22]);
  // Second plank leaning the other way on the back heap.
  addBox(p, [0.86, 0.085, 0.192], [0.33, 0.24, 0.15], lod ? 0 : 0.016,
    plankColor(C.plank), [-9, 14, -19]);
  // Short snapped plank flat on the front right.
  addBox(p, [0.62, 0.085, 0.192], [0.52, 0.10, -0.20], lod ? 0 : 0.014,
    plankColor(C.timber), [4, 20, 5]);
  if (!lod) {
    // Small plank offcut wedged at the back.
    addBox(p, [0.40, 0.07, 0.17], [-0.58, 0.17, 0.28], 0.01, plankColor(C.plank), [22, -16, 26]);
  }

  // Back rail snapped in two; each half keeps part of the chevron mark.
  const railHalf = (len, chevDir, chevOffset, withCap) => {
    const sub = new Part('rail');
    addBox(sub, [len, 0.20, 0.065], [0, 0.10, 0], lod ? 0 : 0.014,
      ({ n }) => (Math.abs(n[0]) > 0.9 ? C.fracture : C.timber));
    addBox(sub, [0.27, 0.072, 0.022], [chevOffset, 0.115, -0.034], 0, C.clay, [0, 0, chevDir]);
    if (withCap && !lod) addBox(sub, [len * 0.8, 0.045, 0.09], [0, 0.21, 0.01], 0, C.timberDark);
    return sub;
  };
  const railA = railHalf(0.72, 40, 0.13, true);
  placeMerge(p, railA, [10, -18, 7], [-0.40, 0.13, 0.23]);
  const railB = railHalf(0.66, -40, -0.10, false);
  placeMerge(p, railB, [18, 24, -24], [0.42, 0.24, 0.22]);

  // Toppled arm rail with rope wrap still on it (back right).
  const armSub = new Part('arm');
  addBox(armSub, [0.09, 0.085, 0.56], [0, 0, 0], lod ? 0 : 0.012, C.timber);
  addBox(armSub, [0.108, 0.103, 0.042], [0, 0, -0.16], 0, C.rope);
  addBox(armSub, [0.108, 0.103, 0.042], [0, 0, -0.21], 0, C.rope);
  placeMerge(p, armSub, [0, 32, 4], [0.66, 0.075, 0.27]);

  // Popped brass strap bent over the heap + loose fasteners.
  const strap = new Part('strap');
  addBox(strap, [0.34, 0.02, 0.095], [0, 0, 0], 0, C.brass);
  addBox(strap, [0.095, 0.022, 0.14], [0.21, 0.02, 0], 0, C.brass, [0, 0, -52]);
  addBox(strap, [0.095, 0.022, 0.30], [-0.17, 0.13, 0], 0, C.brass, [0, 0, 74]);
  placeMerge(p, strap, [8, 18, 6], [0.36, 0.27, -0.02]);
  p.ico({ r: 0.024, detail: 0, at: [0.72, 0.035, -0.30], scale: [1, 0.45, 1], color: C.ironMid });
  if (!lod) p.ico({ r: 0.022, detail: 0, at: [-0.08, 0.035, 0.18], scale: [1, 0.45, 1], color: C.ironMid });

  // Loose rope lash coil and trailing end near the standing leg.
  addBox(p, [0.12, 0.032, 0.105], [-0.42, 0.045, -0.30], 0, C.rope, [0, 20, 0]);
  if (!lod) addBox(p, [0.10, 0.03, 0.115], [-0.36, 0.065, -0.30], 0, C.rope, [0, -10, 4]);
  cone(p, [-0.30, 0.03, -0.32], [-0.10, 0.025, -0.26], 0.02, 0.012, C.rope, 4);
  p.ico({ r: 0.042, detail: 0, at: [-0.47, 0.045, -0.29], scale: [1, 0.85, 1], color: C.rope });

  // Splinters and small chunks (closed solids).
  const splinters = lod
    ? [[-0.80, 0.25, -0.05, -0.86, 0.37, -0.12], [-0.20, 0.29, -0.08, -0.14, 0.45, -0.04],
      [0.70, 0.12, -0.34, 0.83, 0.20, -0.38], [0.14, 0.02, 0.44, 0.30, 0.035, 0.41]]
    : [[-0.80, 0.25, -0.05, -0.86, 0.37, -0.12], [-0.20, 0.29, -0.08, -0.14, 0.45, -0.04],
      [-0.42, 0.16, -0.20, -0.34, 0.36, -0.16], [0.70, 0.12, -0.34, 0.83, 0.20, -0.38],
      [0.34, 0.03, -0.38, 0.48, 0.03, -0.32], [-0.72, 0.03, -0.30, -0.58, 0.03, -0.22],
      [0.14, 0.02, 0.44, 0.30, 0.035, 0.41], [-0.12, 0.03, -0.38, 0.02, 0.03, -0.42]];
  splinters.forEach((s, i) => {
    cone(p, [s[0], s[1], s[2]], [s[3], s[4], s[5]], 0.032, 0.007,
      i % 3 === 0 ? C.timberLight : i % 3 === 1 ? C.fracture : C.woodEnd, 4);
  });
  if (!lod) {
    addBox(p, [0.22, 0.05, 0.14], [-0.12, 0.03, 0.40], 0, C.plank, [0, 24, 0]);
    addBox(p, [0.18, 0.045, 0.12], [0.20, 0.028, -0.40], 0, C.timber, [0, -18, 0]);
  }

  // Moss / stone chips.
  p.ico({ r: 0.07, detail: 0, at: [-0.80, 0.055, 0.19], scale: [1.3, 0.5, 1], floor: 0, color: C.moss });
  if (!lod) {
    p.ico({ r: 0.05, detail: 0, at: [0.86, 0.04, 0.12], scale: [1.2, 0.55, 1], floor: 0, color: C.mossDark });
    p.ico({ r: 0.045, detail: 0, at: [0.16, 0.03, 0.32], scale: [1.3, 0.55, 1], floor: 0, color: C.stoneDark });
  }

  finalize(p);
  return { part: p, solid: false };
}

// ---------------------------------------------------------------------------
// 3. break_chair_intact — 0.85 x 1.05 x 0.85
// ---------------------------------------------------------------------------
function buildChairIntact(lod) {
  const p = new Part('break_chair_intact');

  // Four legs: front straight, back legs continue as reclined back posts.
  for (const sx of [-1, 1]) {
    addBox(p, [0.08, 0.45, 0.08], [sx * 0.34, 0.225, -0.29], lod ? 0 : 0.012, C.timber, [0, 0, sx * 1.5]);
    addBox(p, [0.085, 1.00, 0.085], [sx * 0.34, 0.50, 0.345], lod ? 0 : 0.012, C.timberDark, [5, 0, sx * -1.0]);
  }
  // Stretchers (front, sides, back).
  addBox(p, [0.62, 0.055, 0.06], [0, 0.17, -0.285], lod ? 0 : 0.01, C.timberDark);
  for (const sx of [-1, 1]) {
    addBox(p, [0.055, 0.06, 0.56], [sx * 0.34, 0.17, 0.02], lod ? 0 : 0.01, C.timberDark);
  }
  addBox(p, [0.58, 0.06, 0.055], [0, 0.24, 0.335], lod ? 0 : 0.01, C.timberDark);

  // Seat frame rails.
  addBox(p, [0.80, 0.095, 0.065], [0, 0.455, -0.31], lod ? 0 : 0.012, C.timber);
  addBox(p, [0.80, 0.095, 0.065], [0, 0.455, 0.31], lod ? 0 : 0.012, C.timber);
  for (const sx of [-1, 1]) {
    addBox(p, [0.065, 0.095, 0.685], [sx * 0.385, 0.455, 0], lod ? 0 : 0.012, C.plank);
  }

  // Chunky woven linen / rope seat.
  addBox(p, [0.66, 0.075, 0.58], [0, 0.535, 0], 0.028, C.linen);
  const longX = lod ? [-0.22, 0.0, 0.22] : [-0.24, -0.12, 0.0, 0.12, 0.24];
  for (const x of longX) addBox(p, [0.07, 0.022, 0.56], [x, 0.58, 0], 0, C.linenDark);
  const crossZ = lod ? [-0.19, 0.0, 0.19] : [-0.23, -0.115, 0.0, 0.115, 0.23];
  for (const z of crossZ) addBox(p, [0.64, 0.024, 0.06], [0, 0.596, z], 0, C.rope);
  // Front fringe tassels.
  const tasselX = lod ? [-0.22, 0.02, 0.24] : [-0.25, -0.08, 0.09, 0.25];
  for (const x of tasselX) {
    addBox(p, [0.045, 0.12, 0.03], [x, 0.505, -0.335], 0, C.linenDark, [10, 0, x * 18]);
    if (!lod) p.ico({ r: 0.028, detail: 0, at: [x, 0.44, -0.345], scale: [1, 1.1, 1], color: C.rope });
  }

  // Orange painted circle mark on the front seat rail.
  p.ring({
    R: 0.075, seg: lod ? 6 : 10, rot: [90, 0, 0], at: [0, 0.455, -0.35],
    section: [[-0.018, -0.012], [0.018, -0.012], [0.018, 0.012], [-0.018, 0.012]],
    color: C.clay,
  });

  // Brass corner brackets (front and back seat corners) with stud fasteners.
  const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
  for (const [sx, sz] of corners) {
    if (lod && sz > 0) continue; // LOD1 keeps front brackets only
    const cx = sx * 0.39;
    const cz = sz * 0.31;
    addBox(p, [0.03, 0.115, 0.10], [cx + sx * 0.014, 0.455, cz], 0, C.brass);
    addBox(p, [0.10, 0.115, 0.03], [cx - sx * 0.055, 0.455, cz + sz * 0.034], 0, C.brass);
    if (!lod) {
      p.ico({ r: 0.019, detail: 0, at: [cx + sx * 0.03, 0.455, cz], scale: [0.45, 1, 1], color: C.ironMid });
      p.ico({ r: 0.019, detail: 0, at: [cx - sx * 0.055, 0.455, cz + sz * 0.05], scale: [1, 1, 0.45], color: C.ironMid });
    }
  }

  // Ladder back: top rail + 2 slats.
  addBox(p, [0.86, 0.13, 0.07], [0, 1.00, 0.405], lod ? 0 : 0.016, C.timber, [5, 0, 0]);
  addBox(p, [0.66, 0.105, 0.048], [0, 0.865, 0.372], lod ? 0 : 0.012, C.plank, [5, 0, 0]);
  addBox(p, [0.66, 0.105, 0.048], [0, 0.735, 0.358], lod ? 0 : 0.012, C.timberLight, [5, 0, 0]);
  // Worn notches on the top rail and a front leg.
  addBox(p, [0.11, 0.03, 0.04], [0.27, 1.062, 0.36], 0, C.timberDark, [5, 0, 0]);
  addBox(p, [0.028, 0.07, 0.05], [-0.34, 0.30, -0.335], 0, C.timberDark);
  if (!lod) {
    addBox(p, [0.026, 0.055, 0.026], [0.34, 0.78, 0.37], 0, C.brassDark);
    addBox(p, [0.026, 0.055, 0.026], [-0.34, 0.80, 0.36], 0, C.brassDark);
  }

  // One foot wrapped in cloth (front-left) with a hanging rag tail.
  const wrapY = lod ? [0.11, 0.20] : [0.075, 0.13, 0.185, 0.24];
  wrapY.forEach((y, i) => {
    addBox(p, [0.10, 0.055, 0.10], [-0.34, y, -0.29], 0, i % 2 ? C.linen : C.linenDark,
      [0, [12, -8, 16, -11][i % 4], [5, -4, 6, -5][i % 4]]);
  });
  addBox(p, [0.07, 0.005 + 0.13, 0.028], [-0.395, 0.115, -0.335], 0, C.clay, [8, 12, -12]);
  p.ico({ r: 0.045, detail: 0, at: [-0.34, 0.255, -0.335], scale: [1.1, 0.8, 0.8], color: C.linen });

  // Moss at a back foot.
  p.ico({ r: 0.065, detail: 0, at: [0.35, 0.05, 0.36], scale: [1.3, 0.5, 1], floor: 0, color: C.moss });

  finalize(p);
  return { part: p, solid: true };
}

// ---------------------------------------------------------------------------
// 4. break_chair_broken — 1.05 x 0.6 x 1.05
// ---------------------------------------------------------------------------
function chairJaggedLeg(len, thick, lod) {
  const sub = new Part('leg');
  const poly = lod
    ? [[-thick / 2, 0], [thick / 2, 0], [thick / 2 - 0.008, len * 0.72], [thick * 0.1, len],
      [-thick * 0.05, len * 0.82], [-thick / 2, len * 0.9]]
    : [[-thick / 2, 0], [thick / 2, 0], [thick / 2 - 0.008, len * 0.72], [thick * 0.28, len * 0.86],
      [thick * 0.12, len * 0.74], [-thick * 0.04, len], [-thick * 0.30, len * 0.80], [-thick / 2, len * 0.9]];
  sub.extrude({
    poly, depth: thick, bevel: lod ? 0 : 0.008,
    color: ({ c }) => (c[1] > len * 0.72 ? C.fracture : C.timber),
  });
  return sub;
}

function buildChairBroken(lod) {
  const p = new Part('break_chair_broken');

  // Seat half A: frame + linen pad, tilted onto its side, with circle mark and corner brackets.
  const halfA = new Part('halfA');
  addBox(halfA, [0.42, 0.095, 0.66], [-0.19, 0, 0], lod ? 0 : 0.012,
    ({ n }) => (n[0] > 0.9 ? C.fracture : C.timber));
  addBox(halfA, [0.07, 0.095, 0.68], [-0.385, 0, 0], lod ? 0 : 0.01, C.plank);
  addBox(halfA, [0.34, 0.075, 0.56], [-0.16, 0.08, 0], lod ? 0 : 0.02, C.linen);
  for (const x of lod ? [-0.13, 0.0] : [-0.13, -0.03, 0.05]) {
    addBox(halfA, [0.06, 0.022, 0.54], [x, 0.125, 0], 0, C.linenDark);
  }
  for (const z of lod ? [-0.17, 0.06, 0.21] : [-0.20, -0.05, 0.10, 0.22]) {
    addBox(halfA, [0.32, 0.024, 0.055], [-0.14, 0.14, z], 0, C.rope);
  }
  // Orange circle mark still on the front rail face.
  halfA.ring({
    R: 0.072, seg: lod ? 6 : 9, rot: [90, 0, 0], at: [-0.06, -0.01, -0.345],
    section: [[-0.018, -0.012], [0.018, -0.012], [0.018, 0.012], [-0.018, 0.012]], color: C.clay,
  });
  // Bent brass brackets at the split corners.
  addBox(halfA, [0.03, 0.115, 0.10], [-0.405, 0, -0.30], 0, C.brass);
  addBox(halfA, [0.10, 0.115, 0.03], [-0.34, 0.0, -0.36], 0, C.brass, [0, 0, 18]);
  addBox(halfA, [0.03, 0.12, 0.10], [-0.405, 0, 0.30], 0, C.brass, [22, 0, 0]);
  // Attached snapped leg with raw end.
  const attachedLeg = chairJaggedLeg(0.32, 0.075, lod);
  placeMerge(halfA, attachedLeg, [0, 0, 0], [-0.38, 0.04, 0.20]);
  // Tassels on the split edge.
  for (const z of lod ? [-0.12, 0.14] : [-0.18, 0.04, 0.20]) {
    addBox(halfA, [0.045, 0.11, 0.03], [0.0, 0.02, z], 0, C.linenDark, [0, 0, -20]);
  }
  mergeOnGround(p, halfA, [10, 20, -80], -0.14, 0.04, 0.01);

  // Seat half B: other half lying pad-down / slightly tilted, raw split edge exposed.
  const halfB = new Part('halfB');
  addBox(halfB, [0.44, 0.095, 0.66], [0.20, 0, 0], lod ? 0 : 0.012,
    ({ n }) => (n[0] < -0.9 ? C.fracture : C.timber));
  addBox(halfB, [0.07, 0.095, 0.68], [0.385, 0, 0], lod ? 0 : 0.01, C.plank);
  addBox(halfB, [0.36, 0.075, 0.56], [0.16, -0.08, 0], lod ? 0 : 0.02, C.linen);
  for (const x of lod ? [0.08, 0.22] : [0.06, 0.16, 0.26]) {
    addBox(halfB, [0.06, 0.022, 0.54], [x, -0.125, 0], 0, C.linenDark);
  }
  for (const z of lod ? [-0.16, 0.02, 0.19] : [-0.18, 0.02, 0.20]) {
    addBox(halfB, [0.34, 0.024, 0.055], [0.15, -0.14, z], 0, C.rope);
  }
  addBox(halfB, [0.03, 0.115, 0.10], [0.405, 0, -0.30], 0, C.brass);
  addBox(halfB, [0.10, 0.115, 0.03], [0.34, 0.05, -0.355], 0, C.brass, [0, 0, -42]);
  const attachedLeg2 = chairJaggedLeg(0.30, 0.075, lod);
  placeMerge(halfB, attachedLeg2, [0, 0, 0], [0.38, 0.04, -0.18]);
  mergeOnGround(p, halfB, [-6, -14, 8], 0.02, -0.04, 0.01);

  // Second snapped leg lying loose with the cloth-wrapped foot (matches intact wrapped foot).
  const looseLeg = chairJaggedLeg(0.42, 0.078, lod);
  addBox(looseLeg, [0.11, 0.09, 0.10], [0, 0.06, 0], lod ? 0 : 0.01, C.linen, [0, 14, 8]);
  addBox(looseLeg, [0.115, 0.06, 0.105], [0, 0.13, 0.006], lod ? 0 : 0.01, C.linenDark, [0, -10, -6]);
  addBox(looseLeg, [0.03, 0.16, 0.075], [-0.02, 0.02, -0.065], 0, C.clay, [12, 0, 16]);
  mergeOnGround(p, looseLeg, [0, 22, 84], 0.04, -0.34, 0.01);

  // Back slats cracked / leaning against seat half A.
  const slat1 = new Part('slat');
  addBox(slat1, [0.66, 0.105, 0.048], [0, 0, 0], lod ? 0 : 0.01,
    ({ n }) => (n[0] > 0.9 ? C.fracture : C.plank));
  addBox(slat1, [0.27, 0.10, 0.044], [-0.14, 0.035, 0.004], 0, C.timberLight, [0, 0, -7]);
  mergeOnGround(p, slat1, [14, -25, 48], -0.22, 0.30, 0.01);
  const slat2 = new Part('slat2');
  addBox(slat2, [0.62, 0.105, 0.048], [0, 0, 0], lod ? 0 : 0.01, C.timberLight);
  addBox(slat2, [0.035, 0.09, 0.052], [0.10, 0.005, 0], 0, C.timberDark);
  mergeOnGround(p, slat2, [10, 30, 14], 0.22, -0.32, 0.01);

  // Broken back post + top rail piece (leaning at back-right).
  const backPiece = new Part('back');
  addBox(backPiece, [0.085, 0.60, 0.085], [0, 0.30, 0], lod ? 0 : 0.01,
    ({ c }) => (c[1] > 0.53 ? C.fracture : C.timberDark));
  addBox(backPiece, [0.40, 0.13, 0.07], [0.10, 0.55, 0.02], lod ? 0 : 0.014, C.timber);
  addBox(backPiece, [0.026, 0.055, 0.026], [0.27, 0.55, 0.05], 0, C.brassDark);
  mergeOnGround(p, backPiece, [-14, 18, -12], 0.10, 0.38, 0.01);

  // Loose woven strands and tassels near the split.
  const strands = lod
    ? [[[-0.30, 0.025, -0.14], [-0.18, 0.03, -0.24], [-0.04, 0.025, -0.22]],
      [[0.12, 0.025, -0.44], [0.24, 0.03, -0.50], [0.38, 0.025, -0.46]],
      [[-0.42, 0.025, 0.16], [-0.46, 0.03, 0.30], [-0.32, 0.025, 0.40]]]
    : [[[-0.30, 0.025, -0.14], [-0.18, 0.03, -0.24], [-0.04, 0.025, -0.22]],
      [[-0.10, 0.025, -0.30], [0.0, 0.03, -0.38], [0.14, 0.025, -0.40]],
      [[0.12, 0.025, -0.44], [0.24, 0.03, -0.50], [0.38, 0.025, -0.46]],
      [[0.36, 0.025, 0.02], [0.46, 0.03, -0.08], [0.44, 0.025, -0.20]],
      [[-0.42, 0.025, 0.16], [-0.46, 0.03, 0.30], [-0.32, 0.025, 0.40]],
      [[0.20, 0.025, 0.38], [0.32, 0.03, 0.46], [0.46, 0.025, 0.42]]];
  strands.forEach((pts, i) => {
    p.tube({ points: pts, radii: [0.02, 0.018, 0.012], seg: 4, phase: 45, color: i % 2 ? C.rope : C.linenDark });
  });
  p.ico({ r: 0.035, detail: 0, at: [-0.18, 0.03, -0.24], scale: [1, 0.7, 1], color: C.rope });

  // Splinters (closed solids) scattered inside the footprint.
  const splinters = lod
    ? [[-0.48, 0.03, -0.10, -0.52, 0.16, -0.18], [0.44, 0.03, -0.44, 0.50, 0.15, -0.48],
      [0.02, 0.03, 0.46, -0.10, 0.12, 0.50], [-0.06, 0.10, -0.42, 0.08, 0.16, -0.46]]
    : [[-0.48, 0.03, -0.10, -0.52, 0.16, -0.18], [0.44, 0.03, -0.44, 0.50, 0.15, -0.48],
      [0.02, 0.03, 0.46, -0.10, 0.12, 0.50], [-0.06, 0.10, -0.42, 0.08, 0.16, -0.46],
      [0.12, 0.03, 0.12, 0.28, 0.03, 0.18], [-0.36, 0.03, 0.42, -0.26, 0.10, 0.46],
      [0.48, 0.03, 0.22, 0.52, 0.03, 0.32], [-0.24, 0.03, -0.46, -0.12, 0.03, -0.50]];
  splinters.forEach((s, i) => {
    cone(p, [s[0], s[1], s[2]], [s[3], s[4], s[5]], 0.028, 0.007,
      i % 3 === 0 ? C.woodEnd : i % 3 === 1 ? C.fracture : C.timberLight, 4);
  });
  if (!lod) {
    addBox(p, [0.22, 0.05, 0.14], [-0.02, 0.03, 0.42], 0, C.plank, [0, 28, 0]);
    addBox(p, [0.18, 0.045, 0.12], [0.10, 0.03, -0.46], 0, C.timberLight, [0, -20, 0]);
  }

  // Moss and a loose bolt.
  p.ico({ r: 0.062, detail: 0, at: [0.46, 0.045, 0.42], scale: [1.3, 0.5, 1], floor: 0, color: C.moss });
  if (!lod) {
    p.ico({ r: 0.02, detail: 0, at: [0.34, 0.025, -0.44], scale: [1, 0.5, 1], color: C.ironMid });
    p.ico({ r: 0.048, detail: 0, at: [-0.46, 0.035, 0.06], scale: [1.2, 0.55, 1], floor: 0, color: C.mossDark });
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
    place: def.place,
    solid: def.solid,
    tris_lod0: s0.tris,
    tris_lod1: s1.tris,
    ...def.meta,
  };
  fs.writeFileSync(path.join(outDir, `${def.name}.json`), JSON.stringify(sidecar, null, 2) + '\n');
  console.log(`${def.name}: lod0=${s0.tris} lod1=${s1.tris} (${(s1.tris / s0.tris * 100).toFixed(1)}%) size=${s0.size.map((v) => v.toFixed(2)).join('x')} min_y=${s0.min[1].toFixed(3)}`);
}

const BASE = { place: 'floor', wave: 3, lane: 'W3-A', theme: 'village' };

const DEFS = [
  {
    name: 'break_bench_intact',
    solid: true,
    parts: (lod) => [buildBenchIntact(lod).part],
    meta: {
      ...BASE,
      aether_use: 'Intact chunky timber village bench with brass strap bands, a painted chevron back rail and a rope-lashed arm.',
      tags: ['breakable', 'break_pair', 'bench'],
      break_pair: 'break_bench_broken',
    },
  },
  {
    name: 'break_bench_broken',
    solid: false,
    parts: (lod) => [buildBenchBroken(lod).part],
    meta: {
      ...BASE,
      aether_use: 'Smashed remains of the timber village bench: heaped split planks, cracked leg, snapped back rail and popped brass strap.',
      tags: ['breakable', 'break_pair', 'bench'],
      break_pair: 'break_bench_intact',
    },
  },
  {
    name: 'break_chair_intact',
    solid: true,
    parts: (lod) => [buildChairIntact(lod).part],
    meta: {
      ...BASE,
      aether_use: 'Intact oversized timber village chair with a chunky woven linen seat, ladder back, brass brackets and painted circle rail mark.',
      tags: ['breakable', 'break_pair', 'chair'],
      break_pair: 'break_chair_broken',
    },
  },
  {
    name: 'break_chair_broken',
    solid: false,
    parts: (lod) => [buildChairBroken(lod).part],
    meta: {
      ...BASE,
      aether_use: 'Collapsed village chair on its side: split woven seat halves, snapped legs, cracked back slats, bent brass bracket and loose strands.',
      tags: ['breakable', 'break_pair', 'chair'],
      break_pair: 'break_chair_intact',
    },
  },
];

for (const def of DEFS) buildAsset(def);
