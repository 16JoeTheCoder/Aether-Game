// build_wave1_mech.mjs — deterministic generator for Wave 1 Lane W1-N (lair_mech).
// Mech Overlord lair family: teal-gray metal, aged brass, weathered stone, timber, linen, web-red marks.
// Usage: node assets/tools/generated-pipeline/generators/lair_mech/build_wave1_mech.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds, rng, DEG } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');
const REPO = path.resolve(PIPE, '../../..');
const FOLDER = 'lair_mech';
const RAW = path.join(REPO, '_work/generated_assets', FOLDER, 'raw');
const OUT = path.join(REPO, 'aether/assets/models/generated', FOLDER);

// Palette (sRGB). All non-glow colours stay at HSV sat <= 0.60, channels in [0x26, 0xE2].
const C = {
  metal: '#395463', metalLight: '#486878', metalDark: '#2C404C', metalDeep: '#26323A',
  brass: '#B08A4E', brassLight: '#C09A5C', brassDark: '#8E6E3E',
  stone: '#8A8172', stoneDark: '#6E675C', stoneLight: '#9C9485',
  timber: '#6B4A32', timberDark: '#543927', timberLight: '#7E5A3D',
  linen: '#D9C9A8', linenDark: '#BFAD8A',
  cable: '#2C3942', cableTeal: '#374C58',
  red: '#B9544A', redDark: '#96473F',
  glow: '#D94B3D', glowLight: '#E25B4C',
};

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------
const RR = (dr, dy) => [[-dr, -dy], [dr, -dy], [dr, dy], [-dr, dy]];
const B = (p, size, at, color, rot = [0, 0, 0], bevel = 0) => p.box({ size, at, color, rot, bevel });

function cyl(p, { at, r, h, color, axis = 'y', seg = 10, phase = 0, r2 = null, chamfer = 0 }) {
  const rt = r2 ?? r;
  let prof;
  if (chamfer > 0) {
    const c = Math.min(chamfer, r * 0.3, h * 0.3);
    prof = [[0, -h / 2], [r - c, -h / 2], [r, -h / 2 + c], [rt, h / 2 - c], [rt - c, h / 2], [0, h / 2]];
  } else if (r === rt) {
    prof = [[0, -h / 2], [r, -h / 2], [r, h / 2], [0, h / 2]];
  } else {
    prof = [[0, -h / 2], [r, -h / 2], [rt, h / 2], [0, h / 2]];
  }
  const rot = axis === 'z' ? [90, 0, 0] : axis === 'x' ? [0, 0, -90] : [0, 0, 0];
  p.lathe({ profile: prof, seg, phase, rot, at, color });
}

function torus(p, { at, R, dr, dy, seg, color, axis = 'y', a0 = 0, a1 = 360 }) {
  const rot = axis === 'z' ? [90, 0, 0] : axis === 'x' ? [0, 0, -90] : [0, 0, 0];
  p.ring({ R, section: RR(dr, dy), seg, a0, a1, at, rot, color });
}

function tube(p, points, radii, color, seg = 6) {
  p.tube({ points, radii, seg, phase: 45, color });
}

function xfP(p, { rot = [0, 0, 0], pivot = [0, 0, 0] }) {
  let [x, y, z] = [p[0] - pivot[0], p[1] - pivot[1], p[2] - pivot[2]];
  const [rx, ry, rz] = rot.map((d) => d * DEG);
  [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
  [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)];
  [x, z] = [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)];
  return [x + pivot[0], y + pivot[1], z + pivot[2]];
}

function warpTris(part, { rot = [0, 0, 0], pivot = [0, 0, 0], shift = [0, 0, 0] }) {
  for (const t of part.tris) {
    t.v = t.v.map((p) => {
      const q = xfP(p, { rot, pivot });
      return [q[0] + shift[0], q[1] + shift[1], q[2] + shift[2]];
    });
  }
}

function mergePart(dst, src) {
  dst.tris.push(...src.tris);
  return dst;
}

/** Ground to min_y=0 and centre X/Z. Root part pivot stays [0,0,0]; child pivots follow their geometry. */
function finish(parts) {
  const b = bounds(parts);
  const dx = -(b.min[0] + b.max[0]) / 2;
  const dy = -b.min[1];
  const dz = -(b.min[2] + b.max[2]) / 2;
  parts.forEach((part, i) => {
    for (const t of part.tris) t.v = t.v.map((v) => [v[0] + dx, v[1] + dy, v[2] + dz]);
    if (i > 0) part.pivot = [part.pivot[0] + dx, part.pivot[1] + dy, part.pivot[2] + dz];
  });
  return parts;
}

// ===========================================================================
// 1. lair_mech_cable_stack — 2.6 x 2.2 x 2.0 — giant timber spool, cables, coils, spark
// ===========================================================================
function buildCableStack(lod) {
  const root = new Part('lair_mech_cable_stack');
  const cx = -0.18, cy = 1.0, cz = 0.20;

  // ---- spool (built upright, leaned 3 deg, merged) ----
  const sp = new Part('spool');
  const segF = lod ? 12 : 16;
  const flangeProf = (h, r) => {
    const c = 0.04;
    return [[0, -h / 2], [r - c, -h / 2], [r, -h / 2 + c], [r, h / 2 - c], [r - c, h / 2], [0, h / 2]];
  };
  cyl(sp, { at: [cx, cy, cz - 0.59], r: 0.98, h: 0.15, color: C.timber, axis: 'z', seg: segF, phase: 8, chamfer: 0.04 });
  cyl(sp, { at: [cx, cy, cz + 0.59], r: 0.98, h: 0.15, color: C.timberLight, axis: 'z', seg: segF, phase: 8, chamfer: 0.04 });
  // brass rim bands on both flanges
  const segRim = lod ? 8 : 12;
  for (const s of [-1, 1]) {
    torus(sp, { at: [cx, cy, cz + s * 0.59], R: 0.96, dr: 0.035, dy: 0.09, seg: segRim, color: C.brassDark, axis: 'z' });
  }
  // 3 big flange holes (dark recessed discs) on both faces
  const holes = [[0, 0.58], [-0.50, -0.29], [0.50, -0.29]];
  const holeSeg = lod ? 6 : 10;
  for (const s of [-1, 1]) {
    for (const [hx, hy] of holes) {
      const zf = cz + s * (0.59 + 0.075);
      cyl(sp, { at: [cx + hx, cy + hy, zf + s * 0.006], r: 0.175, h: 0.03, color: C.metalDeep, axis: 'z', seg: holeSeg, phase: 15 });
      if (!lod) {
        torus(sp, { at: [cx + hx, cy + hy, zf], R: 0.195, dr: 0.022, dy: 0.03, seg: 10, color: C.timberDark, axis: 'z' });
      }
    }
  }
  // timber drum core
  cyl(sp, { at: [cx, cy, cz], r: 0.42, h: 1.06, color: C.timberDark, axis: 'z', seg: lod ? 8 : 12 });
  // wound cable pack (stepped lathe = coils wrapped around the drum)
  const packOld = lod
    ? [[0, -0.44], [0.49, -0.44], [0.55, -0.38], [0.52, -0.18], [0.57, -0.10], [0.54, 0.08], [0.57, 0.16], [0.52, 0.32], [0.55, 0.38], [0.49, 0.44], [0, 0.44]]
    : [[0, -0.44], [0.49, -0.44], [0.555, -0.42], [0.55, -0.31], [0.51, -0.29], [0.57, -0.27],
      [0.56, -0.11], [0.52, -0.09], [0.565, -0.07], [0.555, 0.11], [0.51, 0.13], [0.57, 0.15],
      [0.55, 0.31], [0.50, 0.42], [0, 0.44]];
  sp.lathe({
    profile: packOld, seg: lod ? 8 : 12, phase: 10, rot: [90, 0, 0], at: [cx, cy, cz],
    color: ({ band }) => (band % 2 === 0 ? C.cable : C.cableTeal),
  });
  // brass hub caps + hub bolts
  const hubSeg = lod ? 7 : 10;
  for (const s of [-1, 1]) {
    cyl(sp, { at: [cx, cy, cz + s * 0.665], r: 0.20, h: 0.12, color: C.brass, axis: 'z', seg: hubSeg, chamfer: 0.03 });
    cyl(sp, { at: [cx, cy, cz + s * 0.725], r: 0.10, h: 0.05, color: C.brassLight, axis: 'z', seg: hubSeg });
    const boltAngles = lod ? [30, 150] : [20, 110, 200, 290];
    for (const a of boltAngles) {
      const rad = a * DEG;
      cyl(sp, {
        at: [cx + Math.cos(rad) * 0.40, cy + Math.sin(rad) * 0.40, cz + s * 0.673],
        r: 0.05, h: 0.045, color: C.brassLight, axis: 'z', seg: 6,
      });
    }
  }
  // lean spool 3 deg left around its ground contact
  warpTris(sp, { rot: [0, 0, 3], pivot: [cx, 0.0, cz] });
  mergePart(root, sp);

  // ---- coiled floor cables ----
  const coilA = [0.98, -0.68];
  const coilB = [-0.98, -0.62];
  const coil = (x, z, colTop) => {
    const seg1 = lod ? 8 : 12;
    torus(root, { at: [x, 0.07, z], R: 0.215, dr: 0.07, dy: 0.07, seg: seg1, color: C.cable });
    torus(root, { at: [x, 0.175, z], R: 0.15, dr: 0.062, dy: 0.055, seg: lod ? 6 : 10, color: colTop });
    if (!lod) torus(root, { at: [x, 0.20, z], R: 0.085, dr: 0.045, dy: 0.042, seg: 8, color: C.cable });
  };
  coil(coilA[0], coilA[1], C.cableTeal);
  coil(coilB[0], coilB[1], C.cable);

  // ---- thick cables spool -> coils, and trailing frayed end ----
  const cSeg = lod ? 4 : 6;
  tube(root, [
    [cx - 0.40, 0.46, cz - 0.26], [cx - 0.56, 0.20, cz - 0.48],
    [-0.76, 0.085, -0.60], [coilB[0], 0.10, coilB[1]],
  ], [0.07, 0.07, 0.066, 0.06], C.cable, cSeg);
  tube(root, [
    [cx + 0.42, 0.48, cz - 0.20], [0.44, 0.18, -0.58],
    [0.72, 0.085, -0.72], [coilA[0], 0.10, coilA[1]],
  ], [0.07, 0.07, 0.066, 0.06], C.cableTeal, cSeg);
  tube(root, [
    [coilA[0], 0.13, coilA[1]], [1.09, 0.11, -0.86], [1.15, 0.46, -0.88],
    [1.13, 1.00, -0.72], [1.06, 1.50, -0.53], [0.96, 1.85, -0.41],
  ], [0.068, 0.068, 0.066, 0.062, 0.058, 0.054], C.cable, cSeg);
  // frayed sheath + 3 exposed brass wires
  tube(root, [[0.96, 1.85, -0.41], [0.935, 1.94, -0.37]], [0.062, 0.058], C.cable, cSeg);
  const wireSeg = lod ? 3 : 5;
  const frayBase = [0.935, 1.94, -0.37];
  tube(root, [frayBase, [0.845, 2.06, -0.44]], [0.019, 0.012], C.brassLight, wireSeg);
  tube(root, [frayBase, [0.975, 2.09, -0.31]], [0.019, 0.012], C.brassLight, wireSeg);
  tube(root, [frayBase, [0.875, 2.02, -0.25]], [0.019, 0.012], C.brass, wireSeg);

  // ---- timer wedges propping the spool ----
  const wedgePolyR = [[-0.26, 0], [0.26, 0], [0.20, 0.20], [-0.02, 0.29]];
  const wedgePolyL = [[-0.26, 0], [0.26, 0], [0.02, 0.29], [-0.20, 0.20]];
  root.extrude({ poly: wedgePolyR, depth: 0.32, bevel: lod ? 0 : 0.025, at: [cx + 0.52, 0.0, cz - 0.42], color: C.timberDark });
  root.extrude({ poly: wedgePolyL, depth: 0.32, bevel: lod ? 0 : 0.025, at: [cx - 0.50, 0.0, cz + 0.52], color: C.timber });
  if (!lod) {
    // small timber chock under the front lip
    root.extrude({ poly: [[-0.18, 0], [0.18, 0], [0.12, 0.12], [-0.12, 0.12]], depth: 0.24, bevel: 0.02, at: [cx + 0.06, 0, cz - 0.48], color: C.timber });
  }

  // ---- emissive spark node at the frayed end ----
  const spCenter = [0.93, 2.05, -0.36];
  const spark = new Part('emissive_slot', spCenter);
  spark.ico({ r: 0.075, detail: 0, at: spCenter, color: C.glow });
  if (!lod) {
    spark.ico({ r: 0.045, detail: 0, at: [0.885, 2.10, -0.40], color: C.glowLight });
    tube(spark, [[0.93, 2.06, -0.36], [0.82, 2.16, -0.40]], [0.022, 0.005], C.glowLight, 4);
    tube(spark, [[0.94, 2.08, -0.36], [1.02, 2.18, -0.30]], [0.022, 0.005], C.glow, 4);
    tube(spark, [[0.92, 2.08, -0.35], [0.90, 2.19, -0.34]], [0.020, 0.005], C.glowLight, 4);
  } else {
    tube(spark, [[0.93, 2.07, -0.36], [1.00, 2.17, -0.31]], [0.022, 0.006], C.glowLight, 3);
  }

  return { parts: finish([root, spark]) };
}

// ===========================================================================
// 2. lair_mech_engine_block — 3.2 x 2.8 x 2.0 — ruined V-engine with stacks, wheel, gear
// ===========================================================================
function buildEngineBlock(lod) {
  const p = new Part('lair_mech_engine_block');

  // ---- skid rails + oil-pan base ----
  for (const z of [-0.70, 0.70]) B(p, [2.95, 0.16, 0.30], [0, 0.08, z], C.metalDark, [0, 0, 0], lod ? 0 : 0.025);
  B(p, [1.75, 0.26, 0.86], [0, 0.13, 0], C.metalDeep, [0, 0, 0], lod ? 0 : 0.03);
  B(p, [2.40, 0.44, 1.30], [0, 0.40, 0], C.metalDark, [0, 0, 0], lod ? 0 : 0.06);
  if (!lod) {
    // oil drain plug + rear sump rib
    cyl(p, { at: [0.62, 0.30, -0.68], r: 0.07, h: 0.06, color: C.brass, axis: 'z', seg: 6 });
    B(p, [1.5, 0.07, 0.07], [0, 0.30, -0.64], C.metalLight);
  }

  // ---- crankcase ----
  B(p, [2.55, 0.95, 1.42], [0, 1.0, 0], C.metal, [0, 0, 0], lod ? 0 : 0.08);
  // horizontal casing ribs wrapping around
  B(p, [2.62, 0.08, 1.50], [0, 0.80, 0], C.metalLight);
  B(p, [2.62, 0.08, 1.50], [0, 1.30, 0], C.metalLight);
  if (!lod) {
    for (const x of [-1.02, -0.56, -0.10, 0.36, 0.82]) {
      B(p, [0.10, 0.44, 0.05], [x, 1.05, -0.725], C.metalDark);
    }
    for (const x of [-0.95, -0.35, 0.35, 0.95]) {
      B(p, [0.10, 0.44, 0.05], [x, 1.05, 0.725], C.metalDark);
    }
  }

  // ---- V banks ----
  const th = 26;
  for (const side of [-1, 1]) {
    const bank = new Part('bank');
    B(bank, [0.92, 0.72, 1.40], [0, 0, 0], side === -1 ? C.metal : C.metalLight, [0, 0, 0], lod ? 0 : 0.06);
    B(bank, [0.80, 0.22, 1.24], [0, 0.45, 0], C.metalLight, [0, 0, 0], lod ? 0 : 0.035);
    B(bank, [0.52, 0.12, 0.94], [0, 0.60, 0], C.metalDark, [0, 0, 0], lod ? 0 : 0.02);
    if (!lod) {
      for (const z of [-0.44, 0, 0.44]) {
        B(bank, [0.07, 0.52, 0.09], [side * 0.48, 0, z], C.metalDark);
      }
    }
    warpTris(bank, { rot: [0, 0, -side * th], shift: [side * 0.44, 1.60, 0] });
    mergePart(p, bank);
  }
  // valley blower + air cleaner
  B(p, [0.72, 0.42, 0.94], [0, 1.80, 0], C.metalDark, [0, 0, 0], lod ? 0 : 0.05);
  cyl(p, { at: [0, 2.06, 0], r: 0.24, h: 0.58, color: C.metalLight, axis: 'z', seg: lod ? 8 : 12, chamfer: lod ? 0 : 0.03 });
  for (const s of [-1, 1]) {
    cyl(p, { at: [0, 2.06, s * 0.31], r: 0.26, h: 0.06, color: C.brass, axis: 'z', seg: lod ? 8 : 12 });
  }

  // ---- 4 exhaust stacks (left-front normal, left-back bent, right-front broken, right-back normal) ----
  const sSeg = lod ? 4 : 6;
  const stack = (pts, radii, collarAt, lip) => {
    tube(p, pts, radii, C.metalDark, sSeg);
    cyl(p, { at: collarAt, r: 0.17, h: 0.17, color: C.brass, axis: 'y', seg: lod ? 6 : 10, chamfer: lod ? 0 : 0.02 });
    if (lip) cyl(p, { at: lip, r: 0.145, h: 0.09, color: C.brassDark, axis: 'y', seg: lod ? 6 : 10 });
  };
  // left-front (normal)
  stack([[-0.73, 2.08, -0.36], [-0.74, 2.46, -0.36], [-0.75, 2.80, -0.36]], [0.13, 0.125, 0.12], [-0.73, 2.22, -0.36], [-0.75, 2.76, -0.36]);
  // left-back (bent outward)
  stack([[-0.73, 2.08, 0.36], [-0.745, 2.42, 0.36], [-0.88, 2.62, 0.37], [-0.96, 2.76, 0.38]], [0.13, 0.125, 0.12, 0.112], [-0.73, 2.22, 0.36], [-0.945, 2.73, 0.38]);
  // right-back (normal)
  stack([[0.73, 2.08, 0.36], [0.745, 2.46, 0.36], [0.76, 2.80, 0.36]], [0.13, 0.125, 0.12], [0.73, 2.22, 0.36], [0.76, 2.76, 0.36]);
  // right-front (broken short) + red band + dark broken throat
  stack([[0.73, 2.08, -0.36], [0.752, 2.38, -0.37]], [0.13, 0.124], [0.73, 2.22, -0.36], null);
  cyl(p, { at: [0.752, 2.385, -0.37], r: 0.095, h: 0.04, color: C.metalDeep, axis: 'y', seg: lod ? 6 : 8 });
  cyl(p, { at: [0.742, 2.31, -0.365], r: 0.142, h: 0.11, color: C.red, axis: 'y', seg: lod ? 6 : 10 });
  if (!lod) {
    // jagged rim shards on the broken stack
    tube(p, [[0.67, 2.36, -0.40], [0.645, 2.47, -0.43]], [0.04, 0.012], C.metalDark, 4);
    tube(p, [[0.83, 2.36, -0.34], [0.865, 2.44, -0.31]], [0.04, 0.012], C.metalDark, 4);
  }

  // ---- front belt wheel + gear ----
  const wz = lod ? -0.86 : -0.86;
  const wSeg = lod ? 8 : 14;
  // shafts into crankcase
  cyl(p, { at: [0.74, 1.06, -0.76], r: 0.11, h: 0.20, color: C.metalDark, axis: 'z', seg: lod ? 6 : 8 });
  cyl(p, { at: [-0.78, 0.86, -0.76], r: 0.10, h: 0.20, color: C.metalDark, axis: 'z', seg: lod ? 6 : 8 });
  // big belt wheel
  torus(p, { at: [0.74, 1.06, wz], R: 0.575, dr: 0.075, dy: 0.075, seg: wSeg, color: C.metalDark, axis: 'z' });
  const spokeN = lod ? 3 : 3;
  for (let k = 0; k < spokeN; k += 1) {
    B(p, [0.10, 1.02, 0.085], [0.74, 1.06, wz], C.metalLight, [0, 0, k * 60]);
  }
  cyl(p, { at: [0.74, 1.06, wz], r: 0.17, h: 0.24, color: C.brass, axis: 'z', seg: lod ? 8 : 12, chamfer: lod ? 0 : 0.025 });
  cyl(p, { at: [0.74, 1.06, wz - 0.13], r: 0.09, h: 0.07, color: C.brassLight, axis: 'z', seg: lod ? 6 : 8 });
  // smaller gear
  const gSeg = lod ? 8 : 12;
  cyl(p, { at: [-0.78, 0.86, wz], r: 0.31, h: 0.15, color: C.metalLight, axis: 'z', seg: gSeg });
  const teethN = lod ? 4 : 8;
  for (let k = 0; k < teethN; k += 1) {
    const a = (k * 360 / teethN + 10) * DEG;
    B(p, [0.11, 0.11, 0.16], [-0.78 + Math.cos(a) * 0.34, 0.86 + Math.sin(a) * 0.34, wz], C.metalDark, [0, 0, k * 360 / teethN + 10]);
  }
  cyl(p, { at: [-0.78, 0.86, wz], r: 0.11, h: 0.22, color: C.brassDark, axis: 'z', seg: lod ? 6 : 10 });
  cyl(p, { at: [-0.78, 0.86, wz - 0.12], r: 0.06, h: 0.06, color: C.brassLight, axis: 'z', seg: lod ? 6 : 8 });
  // belt (two tangent runs)
  const beltZ = -0.945;
  const belt = (ax, ay, bx, by, w) => {
    const dx = bx - ax, dy = by - ay;
    const len = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx) / DEG;
    B(p, [len, w, 0.045], [(ax + bx) / 2, (ay + by) / 2, beltZ], C.cable, [0, 0, ang], lod ? 0 : 0.012);
  };
  belt(-0.78, 1.26, 0.74, 1.71, 0.105);
  belt(-0.78, 0.46, 0.74, 0.41, 0.105);

  // ---- cracked open panel on right side (+X) with gears/piston ----
  B(p, [0.08, 0.66, 0.88], [1.27, 1.02, 0.04], C.metalDeep);
  // frame
  B(p, [0.07, 0.08, 0.98], [1.30, 1.38, 0.04], C.metalLight);
  B(p, [0.07, 0.08, 0.98], [1.30, 0.66, 0.04], C.metalLight);
  B(p, [0.07, 0.80, 0.08], [1.30, 1.02, -0.45], C.metalLight);
  B(p, [0.07, 0.80, 0.08], [1.30, 1.02, 0.53], C.metalLight);
  // inner gear A + B
  const inSeg = lod ? 8 : 12;
  cyl(p, { at: [1.30, 1.10, -0.06], r: 0.19, h: 0.11, color: C.brass, axis: 'x', seg: inSeg });
  cyl(p, { at: [1.31, 0.82, 0.20], r: 0.13, h: 0.10, color: C.brassDark, axis: 'x', seg: inSeg });
  const inTeeth = lod ? 0 : 6;
  for (let k = 0; k < inTeeth; k += 1) {
    const a = (k * 60) * DEG;
    B(p, [0.10, 0.09, 0.09], [1.30, 1.10 + Math.sin(a) * 0.21, -0.06 + Math.cos(a) * 0.21], C.brassLight, [k * 60, 0, 0]);
  }
  if (!lod) {
    // piston rod + cap in the opening
    B(p, [0.09, 0.36, 0.09], [1.29, 1.03, 0.30], C.metalLight);
    cyl(p, { at: [1.29, 1.23, 0.30], r: 0.075, h: 0.11, color: C.metalDark, axis: 'x', seg: 8 });
  }
  // broken panel door (swung open around rear hinge) + hinge
  const doorHinge = [1.28, 1.02, 0.50];
  const doorAngle = 45;
  const doorRot = [0, -doorAngle, 0];
  const doorLen = 0.50;
  // rotated local centre (0,0,-doorLen/2) around Y by -doorAngle
  const offX = (doorLen / 2) * Math.sin(doorAngle * DEG);
  const offZ = -(doorLen / 2) * Math.cos(doorAngle * DEG);
  B(p, [0.055, 0.66, doorLen], [doorHinge[0] + offX, doorHinge[1], doorHinge[2] + offZ], C.metalLight, doorRot, lod ? 0 : 0.02);
  if (!lod) {
    // bent corner plate + crack strip on the door face
    B(p, [0.07, 0.26, 0.09], [doorHinge[0] + offX + 0.035, doorHinge[1] + 0.15, doorHinge[2] + offZ - 0.12], C.metalDark, doorRot);
    B(p, [0.065, 0.08, 0.34], [doorHinge[0] + offX + 0.03, doorHinge[1] - 0.18, doorHinge[2] + offZ + 0.04], C.metalDark, [0, -doorAngle, 14]);
  }
  cyl(p, { at: doorHinge, r: 0.045, h: 0.68, color: C.brass, axis: 'y', seg: lod ? 6 : 8 });

  // ---- left-side pipe runs with brass couplings ----
  const pSeg = lod ? 4 : 6;
  tube(p, [
    [-1.46, 1.30, -0.58], [-1.46, 0.82, -0.58], [-1.46, 0.72, -0.44],
    [-1.46, 0.72, 0.50], [-1.46, 0.88, 0.64],
  ], 0.085, C.metal, pSeg);
  cyl(p, { at: [-1.46, 1.06, -0.58], r: 0.11, h: 0.15, color: C.brass, axis: 'y', seg: lod ? 6 : 10 });
  cyl(p, { at: [-1.46, 0.72, -0.12], r: 0.11, h: 0.17, color: C.brass, axis: 'z', seg: lod ? 6 : 10 });
  cyl(p, { at: [-1.46, 0.72, 0.30], r: 0.11, h: 0.17, color: C.brassDark, axis: 'z', seg: lod ? 6 : 10 });
  if (!lod) {
    B(p, [0.14, 0.08, 0.14], [-1.36, 1.27, -0.58], C.metalDark);
    B(p, [0.14, 0.08, 0.14], [-1.36, 0.72, 0.05], C.metalDark);
  }
  // rear manifold pipe across the back
  tube(p, [
    [-0.86, 1.30, 0.78], [-0.86, 1.02, 0.88], [-0.68, 0.95, 0.88],
    [0.68, 0.95, 0.88], [0.86, 1.02, 0.88], [0.86, 1.30, 0.78],
  ], 0.085, C.metal, pSeg);
  cyl(p, { at: [-0.38, 0.95, 0.88], r: 0.11, h: 0.14, color: C.brass, axis: 'x', seg: lod ? 6 : 10 });
  cyl(p, { at: [0.38, 0.95, 0.88], r: 0.11, h: 0.14, color: C.brass, axis: 'x', seg: lod ? 6 : 10 });

  // ---- red hazard bands ----
  const stripeN = lod ? 4 : 5;
  for (let k = 0; k < stripeN; k += 1) {
    const x = -1.0 + k * 0.28;
    B(p, [0.11, 0.34, 0.04], [x, 0.40, -0.665], C.red, [0, 0, 35]);
  }
  for (let k = 0; k < (lod ? 3 : 4); k += 1) {
    const x = -1.02 + k * 0.27;
    B(p, [0.10, 0.28, 0.04], [x, 1.05, 0.73], C.redDark, [0, 0, 35]);
  }

  // ---- rags draped over the casing edges ----
  B(p, [0.48, 0.045, 0.30], [-1.02, 1.50, -0.57], C.linenDark, [0, 0, 5]);
  B(p, [0.42, 0.46, 0.045], [-1.06, 1.27, -0.705], C.linenDark, [-8, 0, 6]);
  if (!lod) {
    B(p, [0.34, 0.34, 0.045], [-0.80, 1.32, -0.712], C.linen, [-10, 0, -5]);
    B(p, [0.18, 0.60, 0.04], [-0.56, 1.20, -0.716], C.linenDark, [-6, 0, 4]);
  }
  B(p, [0.05, 0.36, 0.28], [1.335, 0.66, -0.30], C.linenDark, [0, 0, -3]);
  if (!lod) {
    B(p, [0.045, 0.20, 0.20], [1.34, 0.44, -0.28], C.linen, [4, 0, 6]);
  }

  return { parts: finish([p]) };
}

// ===========================================================================
// 3. trophy_mech_core — 1.0 x 1.4 x 0.9 — glowing core in broken iron cage on plinth
// ===========================================================================
function buildTrophyCore(lod) {
  const root = new Part('trophy_mech_core');

  // ---- stone/metal plinth ----
  B(root, [0.92, 0.22, 0.82], [0, 0.11, 0], C.stone, [0, 0, 0], lod ? 0 : 0.04);
  B(root, [0.74, 0.16, 0.64], [0, 0.30, 0], C.stoneLight, [0, 0, 0], lod ? 0 : 0.03);
  B(root, [0.68, 0.07, 0.58], [0, 0.415, 0], C.metal, [0, 0, 0], lod ? 0 : 0.02);
  // brass corner caps on plinth base
  if (!lod) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      B(root, [0.07, 0.08, 0.07], [sx * 0.43, 0.06, sz * 0.38], C.brassDark, [0, 0, 0], 0.012);
    }
    // chipped stone chip
    root.ico({ r: 0.045, detail: 0, at: [0.44, 0.042, -0.18], scale: [1.0, 0.7, 1.0], color: C.stoneDark });
  }
  // brass plaque on the front (-Z) with gear pictogram
  const plaqueZ = -0.34;
  B(root, [0.44, 0.21, 0.035], [0, 0.29, plaqueZ], C.brass, [0, 0, 0], lod ? 0 : 0.012);
  const pz = plaqueZ - 0.024;
  torus(root, { at: [0, 0.295, pz], R: 0.055, dr: 0.016, dy: 0.014, seg: lod ? 8 : 12, color: C.metalDark, axis: 'z' });
  const toothCount = lod ? 4 : 6;
  for (let k = 0; k < toothCount; k += 1) {
    const a = (k * 360 / toothCount + 30) * DEG;
    B(root, [0.036, 0.036, 0.022], [Math.cos(a) * 0.072, 0.295 + Math.sin(a) * 0.072, pz], C.metalDark, [0, 0, k * 360 / toothCount + 30]);
  }
  if (!lod) {
    // plaque corner rivets
    for (const sx of [-1, 1]) B(root, [0.028, 0.028, 0.02], [sx * 0.19, 0.30, pz], C.brassDark);
  }

  // ---- coupling collar at the base ----
  const cSeg = lod ? 8 : 14;
  cyl(root, { at: [0, 0.46, 0], r: 0.30, h: 0.07, color: C.metalDark, axis: 'y', seg: cSeg, chamfer: lod ? 0 : 0.02 });
  cyl(root, { at: [0, 0.555, 0], r: 0.245, h: 0.17, color: C.brass, axis: 'y', seg: cSeg, chamfer: lod ? 0 : 0.03 });
  cyl(root, { at: [0, 0.648, 0], r: 0.255, h: 0.045, color: C.metal, axis: 'y', seg: cSeg });
  const boltN = lod ? 4 : 6;
  for (let k = 0; k < boltN; k += 1) {
    const a = (k * 360 / boltN + 15) * DEG;
    cyl(root, { at: [Math.sin(a) * 0.205, 0.678, Math.cos(a) * 0.205], r: 0.032, h: 0.035, color: C.brassLight, axis: 'y', seg: 6 });
  }

  // ---- broken 6-bar iron cage ----
  const ringSeg = lod ? 10 : 16;
  torus(root, { at: [0, 0.675, 0], R: 0.31, dr: 0.038, dy: 0.045, seg: ringSeg, color: C.metalDark });
  // broken top ring: two arcs leaving gaps at 95..145 and 275..325 deg
  torus(root, { at: [0, 1.245, 0], R: 0.275, dr: 0.034, dy: 0.04, seg: lod ? 5 : 8, color: C.metal, a0: 145, a1: 275 });
  torus(root, { at: [0, 1.245, 0], R: 0.275, dr: 0.034, dy: 0.04, seg: lod ? 5 : 8, color: C.metal, a0: 325, a1: 455 });
  const barSeg = lod ? 4 : 6;
  const barAngles = [0, 60, 120, 180, 240, 300];
  for (const aDeg of barAngles) {
    const a = aDeg * DEG;
    const sx = Math.sin(a), cz = Math.cos(a);
    const base = [sx * 0.31, 0.68, cz * 0.31];
    if (aDeg === 120 || aDeg === 300) {
      // bent-open bars flaring outward
      tube(root, [
        base,
        [sx * 0.35, 0.90, cz * 0.35],
        [sx * 0.47, 1.04, cz * 0.48],
        [sx * 0.56, 1.18, cz * 0.53],
      ], [0.038, 0.038, 0.036, 0.034], C.metalDark, barSeg);
    } else {
      tube(root, [
        base,
        [sx * 0.345, 0.95, cz * 0.345],
        [sx * 0.295, 1.245, cz * 0.295],
      ], [0.036, 0.034, 0.034], C.metalDark, barSeg);
    }
  }

  // ---- top cap + carrying loop ----
  cyl(root, { at: [0, 1.285, 0], r: 0.15, h: 0.07, color: C.brass, axis: 'y', seg: lod ? 8 : 12, chamfer: lod ? 0 : 0.02 });
  torus(root, { at: [0, 1.345, 0], R: 0.075, dr: 0.022, dy: 0.022, seg: lod ? 8 : 12, color: C.brassDark, axis: 'z' });

  // ---- cable stubs ----
  const cs = lod ? 4 : 6;
  // left cable: collar -> plinth -> floor trail
  tube(root, [
    [-0.23, 0.56, 0.05], [-0.35, 0.44, 0.02], [-0.44, 0.12, -0.08], [-0.465, 0.055, 0.10],
  ], 0.048, C.cable, cs);
  cyl(root, { at: [-0.245, 0.555, 0.05], r: 0.065, h: 0.07, color: C.brassDark, axis: 'y', seg: lod ? 6 : 8 });
  // right cable: collar -> base wrap
  tube(root, [
    [0.23, 0.55, -0.04], [0.35, 0.42, -0.06], [0.445, 0.14, -0.02], [0.47, 0.06, 0.14],
  ], 0.045, C.cableTeal, cs);
  // back cut stub
  tube(root, [[0.05, 0.55, 0.23], [0.08, 0.56, 0.38], [0.07, 0.62, 0.45]], [0.05, 0.046, 0.042], C.cable, cs);
  if (!lod) {
    // front short cable stub + loose floor scrap
    tube(root, [[-0.06, 0.52, -0.24], [-0.10, 0.40, -0.34], [-0.12, 0.16, -0.43]], [0.04, 0.037, 0.033], C.cableTeal, cs);
  }

  // ---- emissive node: faceted core + 2 glow seams ----
  const coreCenter = [0, 0.925, 0];
  const glow = new Part('emissive_slot', coreCenter);
  glow.ico({
    r: 0.205, detail: lod ? 0 : 1, at: coreCenter, scale: [1.0, 1.18, 1.0], floor: null,
    color: ({ c }) => (c[1] > 0.925 ? C.glowLight : C.glow),
  });
  // 2 glow seams: bottom and top socket rings visible between cage bars
  torus(glow, { at: [0, 0.695, 0], R: 0.215, dr: 0.028, dy: 0.028, seg: lod ? 8 : 12, color: C.glow });
  torus(glow, { at: [0, 1.16, 0], R: 0.19, dr: 0.026, dy: 0.028, seg: lod ? 8 : 12, color: C.glowLight });

  return { parts: finish([root, glow]) };
}

// ===========================================================================
// build / pack / sidecar
// ===========================================================================
const DEFS = [
  {
    name: 'lair_mech_cable_stack',
    solid: true,
    place: 'floor',
    meta: {
      wave: 1,
      lane: 'W1-N',
      boss: 'MECH_OVERLORD',
      theme: 'lair',
      tags: ['lair', 'mech'],
      aether_use: 'A giant cable spool stack for the Mech Overlord lair, with live frayed spark cable and coiled floor cables.',
      emissive_slot: true,
    },
    build: buildCableStack,
  },
  {
    name: 'lair_mech_engine_block',
    solid: true,
    place: 'floor',
    meta: {
      wave: 1,
      lane: 'W1-N',
      boss: 'MECH_OVERLORD',
      theme: 'lair',
      tags: ['lair', 'mech'],
      aether_use: 'A ruined chunky V-engine block with exhaust stacks, belt wheel and cracked open gear panel for the Mech Overlord lair.',
    },
    build: buildEngineBlock,
  },
  {
    name: 'trophy_mech_core',
    solid: false,
    place: 'floor',
    meta: {
      wave: 1,
      lane: 'W1-N',
      boss: 'MECH_OVERLORD',
      theme: 'lair',
      tags: ['lair', 'mech'],
      aether_use: 'A Mech Overlord trophy: a glowing faceted red core caged in broken iron on a brass-plaque stone plinth.',
      emissive_slot: true,
    },
    build: buildTrophyCore,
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
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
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
  return { tris, min, max, size: [0, 1, 2].map((c) => max[c] - min[c]), nodes: nodes.map((n) => n.name) };
}

function buildAsset(def) {
  fs.mkdirSync(RAW, { recursive: true });
  const outDir = path.join(OUT, def.name);
  fs.mkdirSync(outDir, { recursive: true });
  const raw0 = path.join(RAW, `${def.name}_raw0.glb`);
  const raw1 = path.join(RAW, `${def.name}_raw1.glb`);
  const b0 = def.build(0);
  const b1 = def.build(1);
  writeProp(raw0, def.name, b0.parts);
  writeProp(raw1, def.name, b1.parts);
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
  console.log(`${def.name}: lod0=${s0.tris} lod1=${s1.tris} (${(s1.tris / s0.tris * 100).toFixed(1)}%) size=${s0.size.map((v) => v.toFixed(2)).join('x')} min_y=${s0.min[1].toFixed(3)} nodes=[${s0.nodes.join(',')}]/lod1[${s1.nodes.join(',')}]`);
}

const only = process.argv.slice(2).filter((a) => !a.startsWith('-'));
for (const def of DEFS) {
  if (only.length > 0 && !only.includes(def.name)) continue;
  buildAsset(def);
}
