#!/usr/bin/env node
// build_wave1_ringwright.mjs — Lane W1-A (hero_ringwright), 7 wearable assets.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds, rng, DEG, shade } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');
const REPO = path.resolve(PIPE, '../../..');
const FOLDER = 'hero_ringwright';
const RAW = path.join(REPO, '_work/generated_assets', FOLDER, 'raw');
const OUT = path.join(REPO, 'aether/assets/models/generated', FOLDER);

const TAU = Math.PI * 2;

// Family palette (sRGB). Non-glow saturation <= 0.62, glow <= 0.75.
const TEAL = '#395463';
const TEAL_L = '#4E6D7D';
const TEAL_LL = '#5E8091';
const TEAL_D = '#2A3F4B';
const BRASS = '#B68B46';
const BRASS_L = '#CBA764';
const BRASS_D = '#8C6E3D';
const LINEN = '#D9C9A8';
const LINEN_D = '#B5A286';
const RING = '#47C9B8';       // glow / emissive hero accent
const ENAMEL = '#4BB5A8';     // non-glow teal enamel
const ENAMEL_D = '#3E9A8E';
const ORANGE = '#C98352';     // tiny petrel-orange enamel mark (desaturated)
const DARK = '#2C3238';

// ---------------------------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------------------------
/** Arc of an extruded profile in the XY plane (axis Z). section = [[dr, dz], ...] convex polygon. */
function arcXY(part, { R = 0, section, seg, a0 = 0, a1 = 360, color, at = [0, 0, 0], rot = [0, 0, 0], label = 'arc' }) {
  const full = Math.abs(a1 - a0 - 360) < 1e-6;
  const count = full ? seg : seg + 1;
  const loops = Array.from({ length: count }, (_, i) => {
    const a = (a0 + ((a1 - a0) * i) / seg) * DEG;
    return section.map(([dr, dz]) => [(R + dr) * Math.cos(a), (R + dr) * Math.sin(a), dz]);
  });
  const tris = [];
  const n = section.length;
  for (let i = 0; i < seg; i += 1) {
    const A = loops[i];
    const B = loops[(i + 1) % count];
    for (let k = 0; k < n; k += 1) {
      const l = (k + 1) % n;
      tris.push([A[k], B[k], B[l]], [A[k], B[l], A[l]]);
    }
  }
  if (!full) {
    const end = loops[count - 1];
    for (let k = 1; k + 1 < n; k += 1) {
      tris.push([loops[0][0], loops[0][k], loops[0][k + 1]], [end[0], end[k + 1], end[k]]);
    }
  }
  part.solid(tris, color, { at, rot }, label);
}

/** Lathe about the Z axis (profile [radius, z]). */
function latheZ(part, { profile, seg, phase = 0, color, at = [0, 0, 0], label = 'latheZ' }) {
  part.lathe({ profile, seg, phase, color, at, rot: [90, 0, 0] });
  // note: part.lathe uses label 'lathe'
}

/** Ring about the Z axis. section = [[dr, dz], ...] */
function ringZ(part, { R, section, seg, a0 = 0, a1 = 360, color, at = [0, 0, 0], label = 'ringZ' }) {
  part.ring({ R, section, seg, a0, a1, color, at, rot: [90, 0, 0] });
}

/**
 * Closed annular-sector shell swept along X around the X axis.
 * angle a: y = r*cos(a), z = r*sin(a)  (a=0 top +Y, a=90 back +Z, a=-90 front -Z).
 */
function sweepShell(part, { x0, x1, segX, segA, a0, a1, rOut, rIn, color, label = 'shell' }) {
  const rO = typeof rOut === 'function' ? rOut : () => rOut;
  const rI = typeof rIn === 'function' ? rIn : () => rIn;
  const O = [];
  const I = [];
  for (let i = 0; i <= segX; i += 1) {
    const u = i / segX;
    const x = x0 + (x1 - x0) * u;
    const ro = rO(u);
    const ri = rI(u);
    const aa = typeof a0 === 'function' ? a0(u) : a0;
    const ab = typeof a1 === 'function' ? a1(u) : a1;
    const orow = [];
    const irow = [];
    for (let j = 0; j <= segA; j += 1) {
      const a = (aa + ((ab - aa) * j) / segA) * DEG;
      orow.push([x, ro * Math.cos(a), ro * Math.sin(a)]);
      irow.push([x, ri * Math.cos(a), ri * Math.sin(a)]);
    }
    O.push(orow);
    I.push(irow);
  }
  const tris = [];
  for (let i = 0; i < segX; i += 1) {
    for (let j = 0; j < segA; j += 1) {
      tris.push([O[i][j], O[i + 1][j], O[i + 1][j + 1]], [O[i][j], O[i + 1][j + 1], O[i][j + 1]]);
      tris.push([I[i][j], I[i][j + 1], I[i + 1][j + 1]], [I[i][j], I[i + 1][j + 1], I[i + 1][j]]);
    }
  }
  for (let i = 0; i < segX; i += 1) {
    // angular end caps
    tris.push([O[i][0], I[i][0], I[i + 1][0]], [O[i][0], I[i + 1][0], O[i + 1][0]]);
    const J = segA;
    tris.push([O[i][J], O[i + 1][J], I[i + 1][J]], [O[i][J], I[i + 1][J], I[i][J]]);
  }
  for (let j = 0; j < segA; j += 1) {
    // x end caps
    tris.push([O[0][j], O[0][j + 1], I[0][j + 1]], [O[0][j], I[0][j + 1], I[0][j]]);
    const N = segX;
    tris.push([O[N][j], I[N][j], I[N][j + 1]], [O[N][j], I[N][j + 1], O[N][j + 1]]);
  }
  part.solid(tris, color, {}, label);
}

/** Closed tube along a closed loop of points (for rings not about a principal axis). */
function closedTube(part, pts, radius, seg, color, label = 'loop') {
  const n = pts.length;
  let ctr = [0, 0, 0];
  for (const p of pts) ctr = ctr.map((v, i) => v + p[i]);
  ctr = ctr.map((v) => v / n);
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => mul(a, 1 / (Math.hypot(...a) || 1));
  const loops = [];
  for (let i = 0; i < n; i += 1) {
    const d = norm(sub(pts[(i + 1) % n], pts[(i - 1 + n) % n]));
    let u = sub(sub(pts[i], ctr), mul(d, dot(sub(pts[i], ctr), d)));
    if (Math.hypot(...u) < 1e-6) u = cross(d, [0, 1, 0]);
    u = norm(u);
    const v = norm(cross(d, u));
    const r = typeof radius === 'function' ? radius(i) : radius;
    loops.push(Array.from({ length: seg }, (_, k) => {
      const a = (k / seg) * TAU;
      return add(pts[i], add(mul(u, r * Math.cos(a)), mul(v, r * Math.sin(a))));
    }));
  }
  const tris = [];
  for (let i = 0; i < n; i += 1) {
    const A = loops[i];
    const B = loops[(i + 1) % n];
    for (let k = 0; k < seg; k += 1) {
      const k2 = (k + 1) % seg;
      tris.push([A[k], A[k2], B[k2]], [A[k], B[k2], B[k]]);
    }
  }
  part.solid(tris, color, {}, label);
}

const polar = (r, aDeg, z = 0) => [r * Math.cos(aDeg * DEG), r * Math.sin(aDeg * DEG), z];

// =============================================================================================
// 1. ringwright_chakram — crescent throwing blade, forged grip hub, brass wrap, teal enamel, 3 studs
// =============================================================================================
function buildChakram(lod) {
  const hi = lod === 0;
  const root = new Part('ringwright_chakram');
  const segBlade = hi ? 26 : 14;
  const secBlade = hi
    ? [[0.172, -0.022], [0.182, -0.030], [0.218, -0.030], [0.262, -0.004], [0.262, 0.004], [0.218, 0.030], [0.182, 0.030], [0.172, 0.022]]
    : [[0.172, -0.024], [0.196, -0.030], [0.262, -0.006], [0.262, 0.006], [0.196, 0.030], [0.172, 0.024]];
  arcXY(root, {
    section: secBlade, seg: segBlade, a0: 34, a1: 326, label: 'blade',
    color: ({ c }) => {
      const r = Math.hypot(c[0], c[1]);
      if (r > 0.246) return TEAL_LL;
      if (r < 0.19) return TEAL_D;
      return TEAL;
    },
  });

  // forged grip hub at origin (axis Z)
  const hubProfile = hi
    ? [[0, -0.050], [0.030, -0.050], [0.044, -0.040], [0.060, -0.028], [0.068, -0.010], [0.068, 0.010], [0.060, 0.028], [0.044, 0.040], [0.030, 0.050], [0, 0.050]]
    : [[0, -0.050], [0.040, -0.045], [0.066, -0.015], [0.066, 0.015], [0.040, 0.045], [0, 0.050]];
  latheZ(root, {
    profile: hubProfile, seg: hi ? 14 : 8, color: ({ c }) => (Math.abs(c[1]) > 0.034 ? BRASS_D : TEAL),
  });
  // brass wrap band around hub
  ringZ(root, {
    R: 0.069, seg: hi ? 14 : 8,
    section: hi
      ? [[-0.008, -0.032], [0.000, -0.040], [0.009, -0.032], [0.009, 0.032], [0.000, 0.040], [-0.008, 0.032]]
      : [[-0.008, -0.036], [0.009, -0.036], [0.009, 0.036], [-0.008, 0.036]],
    color: ({ c, n }) => (n[2] > 0.5 ? BRASS_D : BRASS), label: 'wrap',
  });

  // teal enamel inlay stripe around the crescent mid-body
  const segEn = hi ? 20 : 10;
  arcXY(root, {
    R: 0, seg: segEn, a0: 40, a1: 320, label: 'enamel',
    section: hi
      ? [[0.198, -0.034], [0.212, -0.034], [0.212, 0.034], [0.198, 0.034]]
      : [[0.198, -0.034], [0.212, -0.034], [0.212, 0.034], [0.198, 0.034]],
    color: ENAMEL,
  });

  // forged bridges hub -> crescent (at 138 and 222 deg)
  for (const ang of [138, 222]) {
    arcXY(root, {
      R: 0, seg: 2, a0: ang - 8, a1: ang + 8, label: 'bridge',
      section: [[0.055, -0.020], [0.188, -0.020], [0.188, 0.020], [0.055, 0.020]],
      color: TEAL_L,
    });
  }

  // brass tip caps at the crescent horns
  for (const ang of [34, 326]) {
    const [x, y] = polar(0.225, ang);
    root.box({ size: [0.040, 0.042, 0.052], bevel: hi ? 0.007 : 0, color: BRASS, at: [x, y, 0], rot: [0, 0, ang] });
  }

  // 3 brass rivet studs on the front (-Z) face of the blade
  const studAngles = [72, 180, 288];
  for (const ang of studAngles) {
    const [x, y] = polar(0.19, ang);
    root.ico({ r: 1, detail: 0, scale: [0.014, 0.014, 0.008], color: BRASS_L, at: [x, y, -0.033] });
  }
  return [root];
}

// =============================================================================================
// 2. ringwright_chakram_large — great crescent: brass spine, teal blade, serrations, counter-ring, glow arc
// =============================================================================================
function buildChakramLarge(lod) {
  const hi = lod === 0;
  const root = new Part('ringwright_chakram_large');
  const segSpine = hi ? 26 : 14;
  const segTeeth = hi ? 6 : 3;
  const secSpine = hi
    ? [[0.300, -0.030], [0.314, -0.042], [0.392, -0.042], [0.408, -0.016], [0.408, 0.016], [0.392, 0.042], [0.314, 0.042], [0.300, 0.030]]
    : [[0.300, -0.042], [0.396, -0.042], [0.408, -0.012], [0.408, 0.012], [0.396, 0.042], [0.300, 0.042]];
  arcXY(root, {
    section: secSpine, seg: segSpine, a0: 24, a1: 336, label: 'spine',
    color: ({ c }) => {
      const r = Math.hypot(c[0], c[1]);
      return r > 0.398 ? BRASS_L : BRASS;
    },
  });
  // teal-gray blade layers (4 serrated arcs, proud of the brass spine)
  const secBlade = hi
    ? [[0.382, -0.046], [0.408, -0.050], [0.462, -0.006], [0.462, 0.006], [0.408, 0.050], [0.382, 0.046]]
    : [[0.382, -0.048], [0.462, -0.008], [0.462, 0.008], [0.382, 0.048]];
  for (const [a0, a1] of [[30, 100], [110, 180], [190, 260], [270, 332]]) {
    arcXY(root, {
      section: secBlade, seg: segTeeth, a0, a1, label: 'blade',
      color: ({ c }) => (Math.hypot(c[0], c[1]) > 0.446 ? TEAL_LL : TEAL),
    });
  }
  // inner counter-ring
  arcXY(root, {
    R: 0, seg: hi ? 16 : 8, a0: 50, a1: 310, label: 'counter',
    section: [[0.135, -0.030], [0.185, -0.030], [0.185, 0.030], [0.135, 0.030]],
    color: ({ c }) => (Math.hypot(c[0], c[1]) < 0.148 ? TEAL_D : TEAL_L),
  });
  // spokes counter-ring -> brass spine
  for (const ang of [125, 235]) {
    const [x, y] = polar(0.24, ang);
    root.box({ size: [0.16, 0.042, 0.058], bevel: hi ? 0.006 : 0, color: TEAL_L, at: [x, y, 0], rot: [0, 0, ang] });
  }
  // two-hand central grip along Y
  root.lathe({
    profile: hi
      ? [[0, -0.170], [0.030, -0.170], [0.036, -0.150], [0.036, -0.120], [0.030, -0.112], [0.030, 0.112], [0.036, 0.120], [0.036, 0.150], [0.030, 0.170], [0, 0.170]]
      : [[0, -0.170], [0.034, -0.165], [0.034, 0.165], [0, 0.170]],
    seg: hi ? 10 : 6,
    color: ({ c }) => (Math.abs(c[1]) < 0.112 ? LINEN : BRASS_D),
  });
  // grip wrap bands (linen)
  for (const yy of [-0.07, 0.07]) {
    root.ring({
      R: 0.033, seg: hi ? 10 : 6,
      section: hi ? [[-0.006, -0.014], [0.004, -0.010], [0.004, 0.010], [-0.006, 0.014]] : [[-0.004, -0.014], [0.004, -0.014], [0.004, 0.014], [-0.004, 0.014]],
      color: LINEN_D, at: [0, yy, 0],
    });
  }
  // pommel caps
  for (const yy of [-0.176, 0.176]) {
    root.ico({ r: 1, detail: 0, scale: [0.046, 0.030, 0.046], color: BRASS, at: [0, yy, 0] });
  }
  // centre hub hub-block + face bosses (depth 0.14)
  root.box({ size: [0.105, 0.10, 0.118], bevel: hi ? 0.012 : 0, color: TEAL, at: [0, 0, 0] });
  for (const zz of [-0.064, 0.064]) {
    latheZ(root, {
      profile: [[0, hi ? -0.008 : -0.008], [0.028, -0.008], [0.036, 0.0], [0.028, 0.008], [0, 0.008]],
      seg: hi ? 10 : 6, color: BRASS_L, at: [0, 0, zz],
    });
  }
  // emissive glow inlay arc
  const glow = new Part('emissive_slot', [0, 0, 0]);
  arcXY(glow, {
    R: 0, seg: hi ? 18 : 10, a0: 30, a1: 330, label: 'glow_arc',
    section: [[0.282, -0.049], [0.326, -0.049], [0.326, 0.049], [0.282, 0.049]],
    color: RING,
  });
  return [root, glow];
}

// =============================================================================================
// 3. ringwright_halo — back orbit frame, spin_pivot child + emissive_slot child
// =============================================================================================
function buildHalo(lod) {
  const hi = lod === 0;
  const root = new Part('ringwright_halo');
  // central hub mount plate (root, static)
  latheZ(root, {
    profile: hi
      ? [[0, -0.052], [0.040, -0.052], [0.056, -0.040], [0.070, -0.020], [0.070, 0.030], [0.058, 0.055], [0.040, 0.075], [0, 0.075]]
      : [[0, -0.052], [0.048, -0.046], [0.070, -0.010], [0.070, 0.040], [0.045, 0.075], [0, 0.075]],
    seg: hi ? 14 : 8,
    color: ({ c }) => (c[1] < -0.036 ? BRASS : c[1] > 0.052 ? BRASS_D : TEAL),
  });
  // front boss
  latheZ(root, {
    profile: [[0, -0.018], [0.028, -0.018], [0.038, -0.010], [0.038, 0.004], [0, 0.004]],
    seg: hi ? 10 : 6, color: BRASS_L, at: [0, 0, -0.052],
  });
  // back mount bracket
  root.box({ size: [0.12, 0.14, 0.028], bevel: hi ? 0.006 : 0, color: BRASS_D, at: [0, 0, 0.076] });
  // static struts from hub to inner ring (3)
  for (const ang of [60, 180, 300]) {
    const [x, y] = polar(0.145, ang);
    root.box({ size: [0.20, 0.036, 0.030], bevel: hi ? 0.004 : 0, color: TEAL_L, at: [x, y, 0], rot: [0, 0, ang] });
  }

  // spinning assembly
  const spin = new Part('spin_pivot', [0, 0, 0]);
  const segArc = hi ? 4 : 3;
  // 4 brass outer arcs between the teal segments
  const secBrass = hi
    ? [[0.335, -0.020], [0.348, -0.032], [0.415, -0.032], [0.425, -0.014], [0.425, 0.014], [0.415, 0.032], [0.348, 0.032], [0.335, 0.020]]
    : [[0.335, -0.026], [0.425, -0.030], [0.425, 0.030], [0.335, 0.026]];
  for (const [a0, a1] of [[66, 114], [156, 204], [246, 294], [336, 384]]) {
    arcXY(spin, { section: secBrass, seg: segArc, a0, a1, label: 'brass_outer', color: ({ c }) => (Math.hypot(c[0], c[1]) > 0.416 ? BRASS_L : BRASS) });
  }
  // 4 teal-gray arc segments
  const secTeal = hi
    ? [[0.325, -0.024], [0.336, -0.038], [0.424, -0.038], [0.434, -0.018], [0.434, 0.018], [0.424, 0.038], [0.336, 0.038], [0.325, 0.024]]
    : [[0.325, -0.032], [0.434, -0.036], [0.434, 0.036], [0.325, 0.032]];
  for (const ang of [45, 135, 225, 315]) {
    arcXY(spin, { section: secTeal, seg: segArc, a0: ang - 21, a1: ang + 21, label: 'teal_seg', color: ({ c }) => (Math.hypot(c[0], c[1]) > 0.422 ? TEAL_LL : TEAL) });
  }
  // 8 small brass spikes (pyramids) on outer rim
  for (let k = 0; k < 8; k += 1) {
    const ang = k * 45 + 22.5;
    const a = ang * DEG;
    const rad = [Math.cos(a), Math.sin(a), 0];
    const tanv = [-Math.sin(a), Math.cos(a), 0];
    const r0 = 0.418, rt = 0.480, w = hi ? 0.028 : 0.030, hz = 0.016;
    const base = [];
    for (const s of [-1, 1]) for (const zz of [-hz, hz]) base.push([rad[0] * r0 + tanv[0] * w * s, rad[1] * r0 + tanv[1] * w * s, zz]);
    const apex = [rad[0] * rt, rad[1] * rt, 0];
    const [b0, b1, b2, b3] = base;
    spin.solid([
      [b0, b1, apex], [b1, b3, apex], [b3, b2, apex], [b2, b0, apex],
      [b0, b3, b1], [b0, b2, b3],
    ], BRASS_L, {}, 'spike');
  }
  // 3 spokes inner teal ring -> outer ring
  for (const ang of [15, 135, 255]) {
    const [x, y] = polar(0.30, ang);
    spin.box({ size: [0.09, 0.036, 0.040], bevel: hi ? 0.004 : 0, color: TEAL_L, at: [x, y, 0], rot: [0, 0, ang] });
  }
  // inner teal ring
  const segIn = hi ? 20 : 10;
  arcXY(spin, {
    R: 0, seg: segIn, a0: 0, a1: 360, label: 'inner_ring',
    section: [[0.215, -0.030], [0.268, -0.030], [0.268, 0.030], [0.215, 0.030]],
    color: ({ c }) => (Math.hypot(c[0], c[1]) > 0.256 ? TEAL_L : TEAL),
  });

  // emissive glowing inner band (named child)
  const glow = new Part('emissive_slot', [0, 0, 0]);
  const segGlow = hi ? 18 : 10;
  arcXY(glow, {
    R: 0, seg: segGlow, a0: 0, a1: 360, label: 'glow_band',
    section: [[0.140, -0.020], [0.238, -0.020], [0.238, 0.020], [0.140, 0.020]],
    color: RING,
  });
  return [root, spin, glow];
}

// =============================================================================================
// 4/5. wrist rings — hoop around Y, clasp block, enamel notches, stud
// =============================================================================================
function buildWristRing(lod, side) {
  const hi = lod === 0;
  const left = side === 'l';
  const root = new Part(`ringwright_wrist_ring_${side}`);
  const segHoop = hi ? 22 : 14;
  const secHoop = hi
    ? [[-0.012, -0.036], [-0.010, -0.044], [0.010, -0.044], [0.012, -0.036], [0.012, 0.036], [0.010, 0.044], [-0.010, 0.044], [-0.012, 0.036]]
    : [[-0.012, -0.040], [0.012, -0.040], [0.012, 0.040], [-0.012, 0.040]];
  root.ring({
    R: 0.088, section: secHoop, seg: segHoop, label: 'hoop',
    color: ({ c, n }) => (n[1] > 0.4 ? TEAL_L : n[1] < -0.4 ? TEAL_D : TEAL),
  });

  const claspAng = left ? 150 : 210; // front-right (left ring) / front-left (right ring)
  const atPolar = (r, a) => { const p = polar(r, a, 0); return [p[0], 0, -p[1]]; }; // XY angle -> XZ, y=0? (we want ring's XZ plane)
  // Note: ring() hoop lies in XZ plane (about Y). Angle a in XZ: x = R sin a, z = R cos a.
  const hoopPos = (r, aDeg) => [r * Math.sin(aDeg * DEG), 0, r * Math.cos(aDeg * DEG)];
  const rotY = (aDeg) => [0, aDeg, 0];

  if (left) {
    // brass clasp block + layered plate
    root.box({ size: [0.062, 0.074, 0.030], bevel: hi ? 0.008 : 0, color: BRASS, at: hoopPos(0.090, claspAng), rot: rotY(claspAng) });
    root.box({ size: [0.038, 0.050, 0.036], bevel: hi ? 0.005 : 0, color: BRASS_L, at: hoopPos(0.091, claspAng), rot: rotY(claspAng) });
    // 2 teal enamel inlay notches proud of the band
    for (const [a0, a1] of [[-68, -54], [34, 48]]) {
      root.ring({
        R: 0.088, seg: hi ? 3 : 2, a0, a1, label: 'enamel',
        section: [[0.008, -0.020], [0.017, -0.016], [0.017, 0.016], [0.008, 0.020]],
        color: ENAMEL,
      });
    }
    // small brass stud
    const p = hoopPos(0.100, 250);
    root.ico({ r: 1, detail: 0, scale: [0.013, 0.013, 0.012], color: BRASS_L, at: p });
  } else {
    // brass plate (wider) + two flanking tabs + orange enamel dot
    root.box({ size: [0.076, 0.062, 0.030], bevel: hi ? 0.007 : 0, color: BRASS, at: hoopPos(0.091, claspAng), rot: rotY(claspAng) });
    for (const off of [-36, 36]) {
      root.box({ size: [0.022, 0.070, 0.032], bevel: hi ? 0.004 : 0, color: BRASS_D, at: hoopPos(0.091, claspAng + off), rot: rotY(claspAng + off) });
    }
    const dotP = hoopPos(0.101, 108);
    root.ico({ r: 1, detail: 0, scale: [0.014, 0.012, 0.014], color: ORANGE, at: dotP });
    // one teal enamel inlay notch
    root.ring({
      R: 0.088, seg: hi ? 3 : 2, a0: -40, a1: -26, label: 'enamel',
      section: [[0.008, -0.020], [0.017, -0.016], [0.017, 0.016], [0.008, 0.020]],
      color: ENAMEL,
    });
    // small brass stud
    const p = hoopPos(0.100, 320);
    root.ico({ r: 1, detail: 0, scale: [0.012, 0.012, 0.011], color: BRASS_L, at: p });
  }
  return [root];
}

// =============================================================================================
// 6. ringwright_chest_sun — octagonal bezel, 8 alternating rays, backing disc, teal gem core
// =============================================================================================
function buildChestSun(lod) {
  const hi = lod === 0;
  const root = new Part('ringwright_chest_sun');
  // teal-gray backing disc (octagonal)
  latheZ(root, {
    profile: hi
      ? [[0, -0.016], [0.100, -0.016], [0.116, -0.008], [0.124, 0.008], [0.116, 0.026], [0.100, 0.032], [0, 0.032]]
      : [[0, -0.016], [0.108, -0.016], [0.124, 0.010], [0.108, 0.032], [0, 0.032]],
    seg: 8, phase: 22.5, label: 'disc',
    color: ({ c }) => (c[1] < 0 ? TEAL : TEAL_D),
  });
  // brass octagonal bezel
  ringZ(root, {
    R: 0.132, seg: 8, label: 'bezel',
    section: hi
      ? [[-0.014, -0.020], [-0.010, -0.030], [0.010, -0.030], [0.014, -0.020], [0.014, 0.020], [0.010, 0.030], [-0.010, 0.030], [-0.014, 0.020]]
      : [[-0.014, -0.026], [0.014, -0.026], [0.014, 0.026], [-0.014, 0.026]],
    color: ({ c, n }) => (c[2] < -0.012 ? BRASS_L : BRASS),
  });
  // inner brass step ring
  if (hi) {
    latheZ(root, {
      profile: [[0.094, -0.030], [0.112, -0.030], [0.118, -0.020], [0.118, -0.012], [0.096, -0.012]],
      seg: 8, phase: 22.5, color: BRASS_D,
    });
  }
  // 8 chunky alternating rays
  for (let k = 0; k < 8; k += 1) {
    const ang = k * 45;
    const long = k % 2 === 0;
    const rIn = 0.138, rOut = long ? 0.192 : 0.172, rMid = rIn + (rOut - rIn) * 0.55;
    const hw = 0.026;
    const poly = [
      [rIn, -hw], [rMid, -hw * 0.86], [rOut, -hw * (long ? 0.30 : 0.42)], [rOut, hw * (long ? 0.30 : 0.42)], [rMid, hw * 0.86], [rIn, hw],
    ].map(([r, t]) => [r * Math.cos(ang * DEG) - t * Math.sin(ang * DEG), r * Math.sin(ang * DEG) + t * Math.cos(ang * DEG)]);
    root.extrude({
      poly, depth: hi ? 0.038 : 0.034, bevel: hi ? 0.004 : 0,
      color: ({ n }) => (n[2] < -0.5 ? (long ? BRASS_L : BRASS) : BRASS_D),
      at: [0, 0, -0.020], label: 'ray',
    });
  }
  // 4 brass mount studs
  for (const ang of [45, 135, 225, 315]) {
    const [x, y] = polar(0.108, ang);
    latheZ(root, {
      profile: hi ? [[0, -0.006], [0.011, -0.006], [0.013, 0.0], [0.011, 0.004], [0, 0.004]] : [[0, -0.005], [0.013, -0.005], [0.013, 0.004], [0, 0.004]],
      seg: 6, color: BRASS_L, at: [x, y, -0.030],
    });
  }
  // raised teal gem core (named child)
  const glow = new Part('emissive_slot', [0, 0, 0]);
  latheZ(glow, {
    profile: hi
      ? [[0, -0.026], [0.050, -0.026], [0.062, -0.034], [0.060, -0.046], [0.044, -0.058], [0.022, -0.066], [0, -0.068]]
      : [[0, -0.026], [0.058, -0.030], [0.050, -0.052], [0.020, -0.066], [0, -0.068]],
    seg: 8, phase: 22.5, label: 'gem', color: RING,
  });
  return [root, glow];
}

// =============================================================================================
// 7. ringwright_pauldron_l — 3 layered plates, linen under-pad, brass crest, 2 teal stripes, bent corner
// =============================================================================================
function buildPauldron(lod) {
  const hi = lod === 0;
  const root = new Part('ringwright_pauldron_l');

  // linen under-pad peeking below the base plate
  sweepShell(root, {
    x0: 0.012, x1: 0.185, segX: hi ? 2 : 1, segA: hi ? 12 : 6,
    a0: (u) => -124 + 20 * u, a1: (u) => 120 - 20 * u,
    rOut: (u) => 0.186 - 0.010 * u, rIn: (u) => 0.186 - 0.010 * u - 0.018,
    color: ({ c }) => (c[1] < 0.06 ? LINEN_D : LINEN), label: 'linen_pad',
  });

  // plate 1 (base teal-gray)
  const p1Out = (u) => 0.196 - 0.014 * u;
  sweepShell(root, {
    x0: 0.00, x1: 0.235, segX: hi ? 4 : 2, segA: hi ? 12 : 6, a0: -105, a1: 100,
    rOut: p1Out, rIn: (u) => p1Out(u) - 0.022,
    color: ({ c }) => (c[1] > 0.15 ? TEAL_L : c[1] < -0.02 ? TEAL_D : TEAL), label: 'plate1',
  });
  // brass rim of plate 1
  sweepShell(root, {
    x0: 0.195, x1: 0.242, segX: 1, segA: hi ? 12 : 6, a0: -105, a1: 100,
    rOut: (u) => 0.183 - 0.005 * u, rIn: (u) => 0.183 - 0.005 * u - 0.026,
    color: ({ c }) => (Math.abs(c[2]) > 0.14 ? BRASS_L : BRASS), label: 'rim1',
  });

  // plate 2 (teal-gray)
  const p2Out = (u) => 0.186 - 0.026 * u;
  sweepShell(root, {
    x0: 0.165, x1: 0.325, segX: hi ? 3 : 2, segA: hi ? 10 : 5, a0: -96, a1: 93,
    rOut: p2Out, rIn: (u) => p2Out(u) - 0.020,
    color: ({ c }) => (c[1] > 0.13 ? TEAL_L : c[1] < -0.02 ? TEAL_D : TEAL), label: 'plate2',
  });
  // brass rim of plate 2
  sweepShell(root, {
    x0: 0.285, x1: 0.332, segX: 1, segA: hi ? 10 : 5, a0: -96, a1: 93,
    rOut: (u) => 0.164 - 0.010 * u, rIn: (u) => 0.164 - 0.010 * u - 0.026,
    color: BRASS, label: 'rim2',
  });

  // plate 3 (brass terminal collar) + domed end cap
  const p3Out = (u) => 0.152 - 0.035 * u;
  sweepShell(root, {
    x0: 0.285, x1: 0.420, segX: hi ? 4 : 2, segA: hi ? 8 : 4, a0: -88, a1: 86,
    rOut: p3Out, rIn: (u) => Math.max(0.030, p3Out(u) - 0.022),
    color: ({ c }) => (c[1] > 0.05 ? BRASS_L : BRASS), label: 'plate3',
  });
  root.ico({ r: 1, detail: hi ? 1 : 0, scale: [0.020, 0.092, 0.092], color: BRASS_D, at: [0.410, 0, 0] });

  // brass ridge crest along the top
  const crestOut = (u) => {
    const x = 0.02 + u * 0.34;
    const pts = [[0.02, 0.211], [0.20, 0.201], [0.30, 0.181], [0.36, 0.150]];
    for (let i = 0; i + 1 < pts.length; i += 1) {
      if (x <= pts[i + 1][0]) {
        const f = (x - pts[i][0]) / (pts[i + 1][0] - pts[i][0]);
        return pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f;
      }
    }
    return pts.at(-1)[1];
  };
  sweepShell(root, {
    x0: 0.02, x1: 0.36, segX: hi ? 5 : 3, segA: hi ? 2 : 1, a0: -9, a1: 9,
    rOut: crestOut, rIn: (u) => crestOut(u) - 0.032,
    color: ({ c }) => (c[1] > 0.175 ? BRASS_L : BRASS), label: 'crest',
  });

  // 2 teal enamel stripes crossing the dome (same angular tessellation as the plates)
  sweepShell(root, {
    x0: 0.072, x1: 0.104, segX: 1, segA: hi ? 12 : 6, a0: -105, a1: 100,
    rOut: (u) => 0.202 - 0.014 * (0.368 + 0.136 * u), rIn: (u) => 0.190 - 0.014 * (0.368 + 0.136 * u),
    color: ENAMEL, label: 'stripe1',
  });
  sweepShell(root, {
    x0: 0.245, x1: 0.272, segX: 1, segA: hi ? 10 : 5, a0: -96, a1: 93,
    rOut: (u) => 0.178 - 0.0044 * u, rIn: (u) => 0.166 - 0.0044 * u,
    color: ENAMEL, label: 'stripe2',
  });

  // one bent plate corner at the front lower edge of plate 3
  const aCorner = -78;
  const rad = 0.124;
  const cy = rad * Math.cos(aCorner * DEG);
  const cz = rad * Math.sin(aCorner * DEG);
  root.box({
    size: [0.085, 0.055, 0.016], bevel: hi ? 0.004 : 0,
    color: BRASS_L, at: [0.328, cy - 0.006, cz - 0.014],
    rot: [-168, 0, 16],
  });

  // 4 brass rivets along plate 1 rim (LOD0 only detail)
  if (hi) {
    for (const ang of [-70, -25, 25, 70]) {
      const a = ang * DEG;
      root.ico({ r: 1, detail: 0, scale: [0.013, 0.013, 0.013], color: BRASS_D, at: [0.222, 0.181 * Math.cos(a), 0.181 * Math.sin(a)] });
    }
  }
  return [root];
}

// =============================================================================================
// build/package
// =============================================================================================
const ASSETS = [
  {
    name: 'ringwright_chakram', target: [0.52, 0.52, 0.10], budget: [600, 1300], parts: (lod) => buildChakram(lod),
    attach_bone: 'hand_r', attach_offset_m: [0.0, 0.08, -0.02], socket_role: 'chakram', keys: {},
    aether_use: "Ringwright's thrown crescent chakram blade held in the right hand.",
  },
  {
    name: 'ringwright_chakram_large', target: [0.92, 0.92, 0.14], budget: [900, 1750], parts: (lod) => buildChakramLarge(lod),
    attach_bone: 'hand_r', attach_offset_m: [0.0, 0.08, -0.02], socket_role: 'chakram_large', keys: { emissive_slot: true },
    aether_use: "Ringwright's two-handed great crescent blade with a glowing ring-teal inlay arc.",
  },
  {
    name: 'ringwright_halo', target: [0.90, 0.90, 0.16], budget: [900, 1700], parts: (lod) => buildHalo(lod),
    attach_bone: 'spine_03', attach_offset_m: [0.0, 0.12, 0.20], socket_role: 'halo', keys: { spin_pivot: true, emissive_slot: true },
    aether_use: 'Ringwright back-mounted orbiting halo frame with a spinning ring assembly and glowing inner band.',
  },
  {
    name: 'ringwright_wrist_ring_l', target: [0.20, 0.09, 0.20], budget: [500, 900], parts: (lod) => buildWristRing(lod, 'l'),
    attach_bone: 'lowerarm_l', attach_offset_m: [0.06, 0.18, 0.0], socket_role: 'wrist_ring_l', keys: {},
    aether_use: 'Ringwright left wrist hoop with a brass clasp block and teal enamel notches.',
  },
  {
    name: 'ringwright_wrist_ring_r', target: [0.20, 0.09, 0.20], budget: [500, 900], parts: (lod) => buildWristRing(lod, 'r'),
    attach_bone: 'lowerarm_r', attach_offset_m: [-0.06, 0.18, 0.0], socket_role: 'wrist_ring_r', keys: {},
    aether_use: 'Ringwright right wrist hoop with a brass plate clasp and petrel-orange enamel dot.',
  },
  {
    name: 'ringwright_chest_sun', target: [0.38, 0.38, 0.10], budget: [700, 1400], parts: (lod) => buildChestSun(lod),
    attach_bone: 'spine_03', attach_offset_m: [0.0, 0.06, -0.16], socket_role: 'chest_sun', keys: { emissive_slot: true },
    aether_use: 'Ringwright sun-disc chest emblem with brass octagonal bezel, alternating rays and a glowing teal gem core.',
  },
  {
    name: 'ringwright_pauldron_l', target: [0.42, 0.30, 0.40], budget: [700, 1500], parts: (lod) => buildPauldron(lod),
    attach_bone: 'upperarm_l', attach_offset_m: [0, 0.06, 0], socket_role: 'pauldron_l', keys: {},
    aether_use: 'Ringwright left shoulder pauldron with three layered plates, linen under-pad, brass crest and teal enamel stripes.',
  },
];

function pack(rawFile, outDir, idOut, ratio = 1.0) {
  execFileSync(process.execPath, [
    path.join(PIPE, 'lod.mjs'), '--in', rawFile, '--out-dir', outDir, '--id', idOut, '--ratios', String(ratio),
  ], { stdio: 'ignore' });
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
    place: 'wearable',
    solid: false,
    tris_lod0: s0.tris,
    tris_lod1: s1.tris,
    attach_bone: def.attach_bone,
    attach_offset_m: def.attach_offset_m,
    socket_role: def.socket_role,
    ...def.keys,
    wave: 1,
    lane: 'W1-A',
    aether_use: def.aether_use,
    tags: ['hero_gear', 'ringwright'],
  };
  fs.writeFileSync(path.join(outDir, `${def.name}.json`), JSON.stringify(sidecar, null, 2) + '\n');
  const ratios = [0, 1, 2].map((i) => `${((s0.size[i] / def.target[i] - 1) * 100).toFixed(1)}%`);
  const okSize = s0.size.every((v, i) => Math.abs(v / def.target[i] - 1) <= 0.10);
  const okBud = s0.tris >= def.budget[0] && s0.tris <= def.budget[1];
  const ratio = s1.tris / s0.tris;
  const okRatio = ratio >= 0.34 && ratio <= 0.61;
  console.log(`${def.name}: lod0=${s0.tris} lod1=${s1.tris} (${(ratio * 100).toFixed(1)}%) ` +
    `size=${s0.size.map((v) => v.toFixed(3)).join('x')} (${ratios.join(',')}) min_y=${s0.min[1].toFixed(3)} ` +
    `[size ${okSize ? 'OK' : 'FAIL'} bud ${okBud ? 'OK' : 'FAIL'} ratio ${okRatio ? 'OK' : 'FAIL'}]`);
}

function main() {
  const args = process.argv.slice(2);
  const targets = args.length ? ASSETS.filter((a) => args.includes(a.name)) : ASSETS;
  for (const def of targets) buildAsset(def);
}

main();
