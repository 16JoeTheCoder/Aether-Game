// build_lairs.mjs — three boss lairs that read EASY / HARD / DEADLY from the air.
//   lair_easy   (SUNLIT_WILDS)    modest mossy den ring, gate +Z, boss slot HIVE_LORD
//   lair_hard   (BASALT_CANYONS)  fortified spiked basalt arena, gate +Z, boss slot ASHEN_COLOSSUS
//   lair_deadly (ASH_RIFT)        jagged obsidian crater-fortress with lava, gate +Z, boss slot RIFT_ARCHON
// Usage: node assets/tools/asset-pipeline/pairs/f2-world-b/build_lairs.mjs [easy|hard|deadly|all]
// Qwen: edit PALETTES / *_A*/ shape functions; do NOT touch buildLair* return shape, collider tables, emit call.
import path from 'node:path';
import {
  ColourMesh, LOD, hex, mixc, scalec, addBox, addBeam, addBlob, addSpike, addCrystal, addTube, addPoly, meshBounds,
  rng, hash3, DEG, eulerBasis, applyBasis, vadd, vsub, vmul, vcross, vnorm, vlen, vlerp, clamp01, smooth, vary,
  addLathe, addRing, addTaper, addRock, addBanner, addBrazier, addCrate, emitAsset, reportRow,
} from './lib_world.mjs';

// ────────────────────────────────────────────────────────────────────────────────────────────────
// PALETTES (sRGB hex, converted to linear through hex())
// ────────────────────────────────────────────────────────────────────────────────────────────────
export const PAL_LAIR = {
  easy: {
    earth: ['#5e4c33', '#6d5839', '#54452f'], moss: ['#556b3a', '#64793f', '#75884a'], stone: ['#7a7668', '#6b675c', '#878274'],
    stoneDark: '#4e4b40', wood: '#6a4a2c', woodDark: '#4a3320', hide: '#9a7c52', hideLight: '#b39468', bone: '#cfc4a8',
    ember: '#ff8a2a', flower: ['#d09a34', '#b95f7c', '#d6c26e'], dirt: '#6b5a3e', dirtDark: '#4c3f2b',
  },
  hard: {
    basalt: ['#343845', '#444a5c', '#575e73', '#2a2d39'], basaltTop: '#7d8499', basaltWarm: '#8a6a45', basaltDark: '#1f222c',
    iron: '#3c3e46', ironLight: '#868b99', spike: '#a0a6b3', sand: '#9a784b', sandDark: '#6d5132', sandLight: '#b9935f',
    flag: ['#62667a', '#4d5062', '#727689', '#5a5e6a'], cloth: '#a5322a', clothDark: '#6a1d18', gold: '#dcaa3c', ember: '#ff7020',
    wood: '#5e432a', char: '#2a2220', moss: '#6f7e42', dust: '#b09872',
  },
  deadly: {
    obsidian: ['#1c1528', '#2a1c3a', '#3c2a59', '#543d78'], obsidianHi: '#8668be', rim: '#0e0a17', ash: ['#4a414e', '#3a3440', '#5e5464'], ashDark: '#2a242f',
    bone: '#d6caac', boneDark: '#8c8068', iron: '#342d42', ironHi: '#7664a0', lava: '#ff5a1c', lavaHot: '#ffc24a', ember: '#ff7a2a',
    cloth: '#70243a', thorn: '#120d1c', crystal: ['#3a2a66', '#6a4fb0', '#9a7ee0', '#d8c8ff'],
  },
};
const C = Object.fromEntries(Object.entries(PAL_LAIR).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).map(([n, x]) => [n, Array.isArray(x) ? x.map((h) => hex(h)) : hex(x)]))]));

const pos = (R, aDeg) => [R * Math.cos(aDeg * DEG), R * Math.sin(aDeg * DEG)];
const tangentBasis = (aDeg, tilt = 0) => eulerBasis([tilt, 90 - aDeg, 0]);
const angDist = (a, b) => { let d = Math.abs(((a - b) % 360 + 360) % 360); return d > 180 ? 360 - d : d; };

/** Ring of axis-aligned collider boxes approximating a circular wall (skip the gate arc + optional extras). */
function ringColliders(R, count, height, thickness, skip = [], extra = []) {
  const out = [];
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * 360;
    if (skip.some(([s, half]) => angDist(a, s) < half)) continue;
    const [x, z] = pos(R, a);
    const arc = (2 * Math.PI * R) / count;
    // axis-aligned approximation: box sized so the ring reads solid; perimeter boxes overlap slightly
    out.push({ center: [x, height / 2, z], size: [Math.max(arc * 1.1, 3.0), height, thickness + Math.max(0.0, Math.abs(x) < R * 0.5 ? arc * 0.5 : 0.0)], label: 'wall' });
  }
  return out.concat(extra);
}

// ════════════════════════════════════════════════════════════════════════════════════════════════
// 1. LAIR EASY — Mossy Den Ring (SUNLIT_WILDS)
// ════════════════════════════════════════════════════════════════════════════════════════════════
export function buildLairEasy(lod) {
  const P = C.easy; const rnd = rng(1101);
  const vcol = new ColourMesh(); const glow = new ColourMesh();
  const R = 11.0; const GATE = 90;

  // arena floor: low earth disc with mossy patches (12 sides, flat)
  addLathe(vcol, {
    profile: [[R + 1.6, 0], [R + 1.4, 0.18], [R * 0.72, 0.22], [1.6, 0.16], [0.0, 0.1]], sides: 14,
    colFn: (t, u) => vary(mixc(P.dirt, P.dirtDark, 0.35 + 0.35 * t + 0.2 * Math.sin(u * 18.8)), rnd, 0.1), capTop: false,
  });
  // inner moss/grass patches (thin blobs, flat)
  if (!lod) for (let i = 0; i < 9; i += 1) {
    const a = 20 + i * 41 + rnd() * 12; const rr = 3.2 + rnd() * 5.2; const [px, pz] = pos(rr, a);
    addBlob(vcol, { center: [px, 0.2, pz], radii: [1.1 + rnd() * 0.9, 0.06, 0.8 + rnd() * 0.7], seg: 7, rings: 3, color: vary(P.moss[Math.floor(rnd() * 3)], rnd, 0.12), rot: [0, rnd() * 360, 0] });
  }

  // earthen berm ring (gap at gate 68..112): shaped mounds with rock outcrops + inner terrace step
  const mounds = lod ? 8 : 13;
  for (let i = 0; i < mounds; i += 1) {
    const a = 114 + (i / (mounds - 1)) * (360 - 48);
    const [x, z] = pos(R + 1.3, a);
    const col = mixc(P.earth[i % 3], P.moss[i % 3], 0.3 + 0.25 * hash3(x, 1, z));
    addRock(vcol, rnd, { x, z, rx: 3.1 + rnd() * 0.7, ry: 1.5 + rnd() * 0.7, rz: 2.3 + rnd() * 0.5, color: col, seg: lod ? 5 : 8, rings: lod ? 3 : 5, jit: 0.18, rot: [0, -(a) + 90, 0] });
    if (!lod) {
      // rock outcrop breaking the blob silhouette + terrace step on the arena side
      const [ox, oz] = pos(R + 2.2, a + 6);
      addRock(vcol, rnd, { x: ox, z: oz, y: 0.5, rx: 1.0 + rnd() * 0.4, ry: 0.9 + rnd() * 0.4, rz: 0.8 + rnd() * 0.3, color: vary(P.stone[i % 3], rnd, 0.1), seg: 6, rings: 3, jit: 0.24, rot: [10, -(a) + 40, 8] });
      const [tx, tz] = pos(R - 0.4, a - 4);
      addRock(vcol, rnd, { x: tx, z: tz, y: 0.1, rx: 1.5, ry: 0.55, rz: 1.1, color: mixc(col, P.dirtDark, 0.3), seg: 6, rings: 3, jit: 0.16, rot: [0, -(a) + 90, 0] });
      // moss cushion on top, graded into earth at its skirt
      addRock(vcol, rnd, { x: x * 0.99, z: z * 0.99, y: 1.15 + rnd() * 0.5, rx: 1.9 + rnd() * 0.5, ry: 0.55, rz: 1.5 + rnd() * 0.4, color: vary(P.moss[1 + (i % 2)], rnd, 0.1), seg: 7, rings: 3, jit: 0.15, rot: [0, -(a) + 90, 0], colorFn: (c, n) => scalec(mixc(P.moss[1 + (i % 2)], P.earth[i % 3], clamp01(0.55 - n[1] * 0.5)), 0.8 + 0.35 * clamp01(n[1] * 0.5 + 0.5)) });
    }
  }

  // standing stones (menhirs) + 3 lintels (trilithons), 11 stones at radius 12.3
  const nStones = lod ? 7 : 11;
  const stoneAngles = []; const stoneH = [];
  for (let i = 0; i < nStones; i += 1) stoneAngles.push(124 + (i / (nStones - 1)) * (360 - 68));
  stoneAngles.forEach((a, i) => {
    const [x, z] = pos(12.4, a);
    const h = 2.7 + 0.9 * Math.abs(Math.sin(i * 1.9 + 0.4)) + (i % 3 === 0 ? 0.5 : 0);
    stoneH.push(h);
    const w = 1.25 + 0.35 * hash3(i, 2, 1); const d = 0.72 + 0.2 * hash3(i, 5, 3);
    const lean = (hash3(i, 7, 2) - 0.5) * 14; const yaw = rnd() * 8 - 4;
    const tiltB = eulerBasis([lean, 90 - a, (hash3(i, 3, 9) - 0.5) * 8]);
    const col = vary(P.stone[i % 3], rnd, 0.1);
    addBox(vcol, { center: [x, h / 2 + 0.05, z], size: [w, h, d], bevel: 0.12, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(col, P.moss[1], 0.35) : col), basis: tiltB });
    // carved rune strip (darker inset groove) facing arena centre
    if (!lod) {
      const inx = x * 0.93, inz = z * 0.93;
      addBox(vcol, { center: [inx, h * 0.52, inz], size: [0.22, h * 0.42, d * 0.9], bevel: 0.03, color: P.stoneDark, basis: tiltB });
      // moss cap
      addBlob(vcol, { center: [x - Math.sin(lean * DEG) * h * 0.3, h + 0.02, z], radii: [w * 0.48, 0.2, d * 0.55], seg: 6, rings: 3, color: vary(P.moss[2], rnd, 0.1) });
    }
  });
  // lintels on selected pairs (trilithons read from the air as a broken ring)
  if (!lod) {
    for (const pair of [0, 3, 6]) {
      if (pair + 1 >= stoneAngles.length) continue;
      const a0 = stoneAngles[pair], a1 = stoneAngles[pair + 1]; const am = (a0 + a1) / 2;
      const [x0, z0] = pos(12.4, a0), [x1, z1] = pos(12.4, a1);
      const mid = [(x0 + x1) / 2, Math.min(stoneH[pair], stoneH[pair + 1]) + 0.32, (z0 + z1) / 2]; const len = Math.hypot(x1 - x0, z1 - z0) + 1.5;
      addBox(vcol, { center: mid, size: [len, 0.7, 0.85], bevel: 0.12, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(P.stone[2], P.moss[1], 0.4) : P.stone[(pair + 1) % 3]), basis: eulerBasis([0, 90 - am, 0]) });
    }
  }

  // DEN at -Z (a = 270): boulder mound + dark mouth + hide curtain
  const denX = 0, denZ = -10.4;
  if (!lod) addBox(vcol, { center: [denX, 1.15, denZ + 0.25], size: [2.9, 2.3, 0.3], bevel: 0.01, color: P.rimDark ?? hex('#17120d') });
  else addBox(vcol, { center: [denX, 1.15, denZ + 0.25], size: [2.9, 2.3, 0.3], bevel: 0.0, color: hex('#17120d') });
  const jambs = [[-1.85, 1.75], [1.85, 1.75]];
  for (const [jx, jh] of jambs) addBox(vcol, { center: [denX + jx, jh / 2, denZ + 0.8], size: [1.25, jh, 1.3], bevel: 0.14, color: vary(P.stone[1], rnd, 0.08), basis: eulerBasis([0, jx * 6, jx * 2]) });
  addBox(vcol, { center: [denX, 3.85, denZ + 0.8], size: [5.4, 0.95, 1.5], bevel: 0.16, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(P.stone[0], P.moss[1], 0.5) : P.stone[0]) });
  if (!lod) {
    // carved wedge arch over the mouth + hide awning strip shed outward
    for (const [wx, wr] of [[-1.5, -14], [0, 0], [1.5, 14]]) addBox(vcol, { center: [denX + wx, 3.35, denZ + 0.95], size: [1.15, 0.5, 0.5], bevel: 0.06, color: vary(P.stone[2], rnd, 0.08), basis: eulerBasis([0, 0, wr]) });
    for (let k = 0; k < 4; k += 1) {
      const x0 = -1.7 + k * 0.85, x1 = x0 + 0.85;
      const hc = vary(k % 2 ? P.hide : P.hideLight, rnd, 0.1);
      vcol.quad([x0, 3.5, denZ + 1.0], [x1, 3.5, denZ + 1.0], [x1, 2.9, denZ + 2.0], [x0, 2.9, denZ + 2.0], hc);
      vcol.quad([x1, 3.5, denZ + 1.0], [x0, 3.5, denZ + 1.0], [x0, 2.9, denZ + 2.0], [x1, 2.9, denZ + 2.0], scalec(hc, 0.78));
    }
  }
  // boulder mound over the den
  const denRocks = [[0, 4.7, -0.9, 3.6, 1.5, 2.4], [-2.9, 2.6, -1.3, 2.4, 1.8, 2.2], [2.9, 2.9, -1.2, 2.5, 1.9, 2.3], [-1.6, 5.8, -1.9, 2.2, 1.2, 1.8], [1.9, 5.6, -2.0, 2.0, 1.2, 1.7], [0.2, 6.3, -2.6, 2.4, 1.1, 1.6]];
  for (const [dx, dy, dz, rx, ry, rz] of denRocks) {
    addRock(vcol, rnd, { x: denX + dx, z: denZ + dz, y: dy - ry, rx, ry, rz, color: mixc(P.earth[0], P.stone[1], 0.35 + rnd() * 0.3), seg: lod ? 5 : 7, rings: lod ? 3 : 4, jit: 0.2 });
  }
  addRock(vcol, rnd, { x: denX, z: denZ - 0.4, y: 5.9, rx: 3.0, ry: 0.6, rz: 2.3, color: vary(P.moss[1], rnd, 0.1), seg: 7, rings: 3, jit: 0.12 });
  // hide curtain strips hanging in the mouth
  for (const s of [-1, 1]) {
    if (lod) break;
    const hx = s * 1.05;
    const cloth = s < 0 ? P.hide : P.hideLight;
    for (let k = 0; k < 3; k += 1) {
      const x0 = hx + s * k * 0.16 - 0.06, x1 = x0 + s * 0.17;
      vcol.quad([x0, 2.45, denZ + 0.86], [x1, 2.45, denZ + 0.9], [x1 + 0.03, 0.9 + k * 0.12, denZ + 0.95], [x0 + 0.03, 0.8 + k * 0.12, denZ + 0.92], vary(cloth, rnd, 0.1));
      vcol.quad([x1, 2.45, denZ + 0.9], [x0, 2.45, denZ + 0.86], [x0 + 0.03, 0.8 + k * 0.12, denZ + 0.92], [x1 + 0.03, 0.9 + k * 0.12, denZ + 0.95], vary(scalec(cloth, 0.8), rnd, 0.08));
    }
  }

  // gate totems at +Z: two carved poles with horns / skulls
  for (const s of [-1, 1]) {
    const gx = s * 2.7, gz = 10.4;
    addBox(vcol, { center: [gx, 2.1, gz], size: [0.42, 4.2, 0.42], bevel: 0.06, color: vary(P.wood, rnd, 0.1), basis: eulerBasis([0, 0, -s * 3]) });
    addBox(vcol, { center: [gx, 3.5, gz], size: [0.62, 0.5, 0.62], bevel: 0.06, color: P.woodDark });
    // skull block + horns + socket eyes
    addBlob(vcol, { center: [gx, 4.45, gz + 0.1], radii: [0.36, 0.4, 0.4], seg: 7, rings: 4, color: P.bone, rot: [8, 0, 0], colorFn: (c, n) => scalec(P.bone, 0.72 + 0.4 * clamp01(n[1] * 0.5 + 0.5)) });
    if (!lod) for (const es of [-1, 1]) addBox(vcol, { center: [gx + es * 0.14, 4.5, gz + 0.42], size: [0.1, 0.12, 0.06], bevel: 0.01, color: hex('#241c14') });
    for (const hs of [-1, 1]) {
      addSpike(vcol, { at: [gx + hs * 0.2, 4.62, gz + 0.08], dir: [hs * 0.85, 0.65, 0.25], len: 0.85, r: 0.11, sides: 6, color: vary(P.bone, rnd, 0.08), cap: false });
      addSpike(vcol, { at: [gx + hs * 0.12, 4.42, gz + 0.3], dir: [hs * 0.55, 0.1, 0.95], len: 0.35, r: 0.07, sides: 5, color: P.bone, cap: false });
    }
    // hanging hide banner on outer side pole
    if (!lod) addBanner(vcol, { x: gx + s * 0.5, y: 1.4, z: gz - 0.2, h: 2.2, faceDeg: 0, cloth: P.hide, trim: P.flower[0], pole: P.woodDark, w: 0.55, clothLen: 1.2, gold: P.bone });
    // stakes flanking the gate
    for (let k = 0; k < 3; k += 1) {
      const sx = s * (3.9 + k * 0.85), sz = gz - 0.4 + k * 0.5;
      addTaper(vcol, { a: [sx, 0, sz], b: [sx + s * 0.18, 1.25 - k * 0.12, sz - 0.1], r0: 0.13, r1: 0.03, sides: 5, color: vary(P.woodDark, rnd, 0.1) });
    }
  }

  // central bonfire ring (9 stones + charred logs + ember glow)
  const fb = [0, 0.22, 0];
  const nRing = lod ? 6 : 9;
  for (let i = 0; i < nRing; i += 1) {
    const a = (i / nRing) * 360 + 10; const [sx, sz] = pos(1.25, a);
    addRock(vcol, rnd, { x: fb[0] + sx, z: fb[2] + sz, y: 0.2, rx: 0.36 + rnd() * 0.1, ry: 0.3, rz: 0.32 + rnd() * 0.1, color: vary(P.stone[i % 3], rnd, 0.1), seg: 6, rings: 3, jit: 0.15, rot: [0, rnd() * 360, 0] });
  }
  for (let i = 0; i < 5; i += 1) {
    const a = i * 72 + 20; const [lx, lz] = pos(0.3, a);
    addBeam(vcol, { from: [fb[0] + lx, 0.3, fb[2] + lz], to: [fb[0] - lx * 0.6, 0.95, fb[2] - lz * 0.6], width: 0.17, height: 0.17, bevel: 0.03, color: mixc(P.woodDark, hex('#1a1410'), 0.5) });
  }
  if (!lod) for (let i = 0; i < 3; i += 1) {
    const a = i * 120 + 45; const [lx, lz] = pos(0.55, a);
    addBeam(vcol, { from: [fb[0] + lx, 0.24, fb[2] + lz], to: [fb[0], 1.15, fb[2]], width: 0.13, height: 0.13, bevel: 0.02, color: mixc(P.wood, hex('#1a1410'), 0.55) });
  }
  addBlob(glow, { center: [fb[0], 0.42, fb[2]], radii: [0.7, 0.24, 0.7], seg: 7, rings: 3, color: P.ember });
  addBlob(glow, { center: [fb[0] + 0.12, 0.62, fb[2] - 0.08], radii: [0.32, 0.22, 0.32], seg: 6, rings: 3, color: hex('#ffb23c') });
  if (!lod) for (let i = 0; i < 4; i += 1) addBlob(glow, { center: [fb[0] + (rnd() - 0.5) * 0.4, 0.78 + rnd() * 0.2, fb[2] + (rnd() - 0.5) * 0.4], radii: [0.1, 0.14, 0.1], seg: 5, rings: 3, color: hex('#ffc65a') });

  // loose boulders, logs, flowers, kit crate
  const dress = [[-6.2, 5.2, 1.3, 0.8], [6.4, 4.6, 1.1, 0.7], [-7.4, -3.6, 1.6, 0.9], [7.6, -3.2, 1.4, 0.85], [3.1, -6.9, 1.0, 0.6], [-3.4, -7.2, 1.2, 0.7]];
  for (const [dx, dz, rx, ry] of dress) addRock(vcol, rnd, { x: dx, z: dz, rx, ry, rz: rx * 0.8, color: vary(P.stone[1], rnd, 0.1), seg: lod ? 5 : 7, rings: lod ? 3 : 4 });
  // grass tufts around the arena floor edge
  if (!lod) for (let i = 0; i < 14; i += 1) {
    const a = i * 25.7 + 8; const [gx2, gz2] = pos(8.6 + (i % 3) * 0.7, a);
    for (let k = 0; k < 3; k += 1) addSpike(vcol, { at: [gx2, 0.16, gz2], dir: [(k - 1) * 0.35, 1, (k % 2) * 0.3 - 0.15], len: 0.34 + (k % 2) * 0.12, r: 0.035, sides: 4, color: vary(P.moss[i % 3], rnd, 0.12), cap: false });
  }
  // fallen log bench
  addBeam(vcol, { from: [4.6, 0.42, -1.2], to: [6.3, 0.4, 0.9], width: 0.5, height: 0.48, bevel: 0.1, color: vary(P.wood, rnd, 0.08) });
  if (!lod) {
    for (const [fx, fz] of [[-4.2, 3.1], [-5.1, 2.2], [4.5, 6.2], [5.3, 5.4], [-2.4, -5.9], [2.7, 2.6], [-3.0, 6.9]]) {
      for (let k = 0; k < 4; k += 1) {
        const fa = k * 90 + fx * 30; const fx2 = fx + Math.cos(fa * DEG) * 0.2, fz2 = fz + Math.sin(fa * DEG) * 0.2;
        addBlob(vcol, { center: [fx2, 0.36, fz2], radii: [0.11, 0.09, 0.11], seg: 5, rings: 3, color: P.flower[(k + Math.floor(fx)) % 3 < 0 ? 0 : (k + 3) % 3] });
        addSpike(vcol, { at: [fx, 0.22, fz], dir: [Math.cos(fa * DEG) * 0.4, 1, Math.sin(fa * DEG) * 0.4], len: 0.22, r: 0.03, sides: 4, color: P.moss[0], cap: false });
      }
    }
  }
  if (!lod) { addCrate(vcol, { x: 6.9, y: 0.22, z: -1.9, rotY: 24, scale: 0.9 }); addCrate(vcol, { x: 7.6, y: 0.22, z: -1.1, rotY: -12, scale: 0.75 }); }
  else addBox(vcol, { center: [7.2, 0.65, -1.5], size: [0.95, 0.9, 0.95], bevel: 0, color: P.wood });

  // colliders: 10 wall boxes (skip gate arc ±16°), 2 den jambs, 2 totems, bonfire, crate stack
  const colliders = ringColliders(R + 1.2, 12, 2.2, 3.2, [[GATE, 17]], [
    { center: [denX, 1.6, denZ + 0.6], size: [5.2, 3.2, 1.6], label: 'den_back' },
    { center: [-2.7, 2.0, 10.4], size: [0.9, 4.0, 0.9], label: 'totem_l' },
    { center: [2.7, 2.0, 10.4], size: [0.9, 4.0, 0.9], label: 'totem_r' },
    { center: [0, 0.5, 0], size: [2.6, 1.0, 2.6], label: 'bonfire' },
    { center: [7.2, 0.7, -1.5], size: [1.8, 1.4, 1.8], label: 'crates' },
  ]);
  return { vcol, glow, colliders };
}

// ════════════════════════════════════════════════════════════════════════════════════════════════
// 2. LAIR HARD — Spiked Basalt Arena (BASALT_CANYONS)
// ════════════════════════════════════════════════════════════════════════════════════════════════
export function buildLairHard(lod) {
  const P = C.hard; const rnd = rng(2202);
  const vcol = new ColourMesh(); const glow = new ColourMesh();
  const R = 12.4; const GATE = 90;

  // arena floor: sand disc + flagstone concentric ring + duel circle + basalt cross bands
  addLathe(vcol, {
    profile: [[R + 1.8, 0], [R + 1.6, 0.2], [R * 0.80, 0.24], [2.2, 0.2], [0, 0.16]], sides: 16,
    colFn: (t, u) => vary(mixc(P.sand, P.sandDark, 0.3 + 0.4 * t + 0.15 * Math.sin(u * 25.1)), rnd, 0.1), capTop: false,
  });
  // flagstone ring at radius 5.6 (18 slabs)
  const nFlag = lod ? 10 : 18;
  for (let i = 0; i < nFlag; i += 1) {
    const a = (i / nFlag) * 360 + 8; const [x, z] = pos(5.7, a);
    addBox(vcol, { center: [x, 0.27, z], size: [2.0, 0.16, 1.35 + 0.2 * hash3(i, 1, 4)], bevel: 0.05, color: vary(P.flag[i % 3], rnd, 0.1), basis: tangentBasis(a) });
  }
  // central duel circle: raised ring + basalt cross
  for (let i = 0; i < (lod ? 6 : 10); i += 1) {
    const a = (i / 10) * 360; const [x, z] = pos(2.4, a);
    addBox(vcol, { center: [x, 0.32, z], size: [1.35, 0.2, 0.7], bevel: 0.05, color: vary(P.flag[(i + 1) % 3], rnd, 0.08), basis: tangentBasis(a) });
  }
  for (const a of [0, 45, 90, 135]) {
    if (lod && (a === 45 || a === 135)) continue;
    const [x, z] = pos(9.0, a);
    addBox(vcol, { center: [x, 0.245, z], size: [5.2, 0.12, 0.9], bevel: 0.04, color: vary(P.basalt[2], rnd, 0.08), basis: tangentBasis(a + 90) });
  }

  // fractured basalt chips embedded at block edges + floor rubble
  const chip = (x, y, z, s, col) => addRock(vcol, rnd, { x, y: y - s * 0.3, z, rx: s, ry: s * 0.52, rz: s * 0.78, color: vary(col, rnd, 0.14), seg: 5, rings: 3, jit: 0.34, rot: [(rnd() - 0.5) * 30, rnd() * 360, (rnd() - 0.5) * 30] });
  // sand drifts + pebbles + hairline cracks in the arena floor
  if (!lod) {
    for (let i = 0; i < 6; i += 1) {
      const a = i * 58 + 14; const [dx, dz] = pos(4.4 + (i % 3) * 2.1, a);
      addBlob(vcol, { center: [dx, 0.27, dz], radii: [1.2 + (i % 2) * 0.5, 0.1, 0.7 + (i % 3) * 0.2], seg: 6, rings: 3, color: vary(i % 2 ? P.sandLight : P.sandDark, rnd, 0.09), rot: [0, a, 0] });
    }
    for (let i = 0; i < 12; i += 1) {
      const a = i * 30.5 + 7; const [dx, dz] = pos(3.2 + (i % 5) * 1.7, a);
      chip(dx, 0.24, dz, 0.18 + (i % 3) * 0.07, i % 2 ? P.flag[i % 3] : P.basalt[2]);
    }
    for (let i = 0; i < 7; i += 1) {
      const a = i * 53 + 20; const [dx, dz] = pos(6.6 + (i % 2) * 1.9, a);
      addBox(vcol, { center: [dx, 0.222, dz], size: [1.6 + (i % 3) * 0.4, 0.025, 0.09], bevel: 0, color: P.sandDark, basis: eulerBasis([0, a + 30, 0]) });
    }
  }

  // stepped two-tier wall ring: outer tier R=13.0 (26 segments × 2 courses), inner step R=11.9 h=0.75
  // each course is split into two offset, height-jittered basalt blocks with chipped edges + ochre streaks
  const segOuter = lod ? 16 : 26;
  const stepDeg = 360 / segOuter;
  const wallBlock = (a, rad, y0, w, h, d, col, topMix, ochre) => {
    const [x, z] = pos(rad, a);
    addBox(vcol, {
      center: [x, y0 + h / 2, z], size: [w, h, d], bevel: 0.13, color: (f) => {
        if (f.axis === 1 && f.s === 1) return mixc(col, P.basaltTop, topMix);
        if (f.axis === 1 && f.s === -1) return scalec(col, 0.6);
        if (f.axis === 2 && f.s === 1) return ochre ? mixc(col, P.basaltWarm, 0.35) : col;
        return scalec(col, 0.84 + 0.22 * hash3(x + f.s, f.axis, z));
      }, basis: tangentBasis(a),
    });
    return [x, z];
  };
  for (let i = 0; i < segOuter; i += 1) {
    const a0 = (i / segOuter) * 360 + 3.5;
    if (angDist(a0, GATE) < 15.5) continue; // gate gap
    const arc = (2 * Math.PI * (R + 0.7)) / segOuter;
    // rough foundation footing course (wider, darker)
    const [fx, fz] = pos(R + 0.7, a0);
    addBox(vcol, { center: [fx, 0.3, fz], size: [arc + 0.3, 0.62, 1.66], bevel: 0.14, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(P.basalt[1], P.sand, 0.32) : scalec(P.basalt[3], 0.9 + 0.16 * hash3(i, f.s, 2))), basis: tangentBasis(a0) });
    if (!lod) {
      const [ox, oz] = pos(R + 1.42, a0 + (hash3(i, 3, 3) - 0.5) * 4);
      chip(ox, 0.34, oz, 0.42 + 0.14 * hash3(i, 1, 5), mixc(P.basalt[1], P.sandDark, 0.2));
    }
    for (let cse = 0; cse < 2; cse += 1) {
      const rot = cse ? stepDeg / 2 : 0;
      for (let sub = 0; sub < 2; sub += 1) {
        const aa = a0 + rot + (sub - 0.5) * stepDeg * 0.5 + (hash3(i, cse, sub) - 0.5) * 1.4;
        const rad = R + 0.7 + (cse === 0 ? 0.1 : 0) + (hash3(i + sub, cse, 4) - 0.5) * 0.14;
        const h = 1.46 + (hash3(i * 2 + sub, cse, 3) - 0.5) * 0.16 + (hash3(i, sub, 9) - 0.5) * 0.1;
        const w = arc * 0.5 - 0.06 + (hash3(i, sub, 6) - 0.5) * 0.14;
        const col = vary(P.basalt[(i + cse + sub) % 4], rnd, 0.12);
        const y0 = 0.6 + cse * 1.55 + (cse === 1 ? (hash3(i, 7, 1) - 0.5) * 0.08 : 0);
        const [x, z] = wallBlock(aa, rad, y0, w, h, 1.34 + (hash3(i + sub, 2, 8) - 0.5) * 0.16, col, cse === 1 ? 0.36 + 0.2 * hash3(i, sub, 4) : 0.12, hash3(i + 3, cse, sub) > 0.62);
        if (!lod) {
          const [rx, rz] = pos(rad + 0.68, aa);
          // fractured protruding face slab / chunk on the outer face
          if (hash3(i * 3 + sub, cse, 11) > 0.52) {
            const sl = 0.6 + 0.45 * hash3(i + sub, 5, 2);
            addBox(vcol, { center: [rx, y0 + h * (0.35 + 0.3 * hash3(i, sub, 7)), rz], size: [sl, 0.44 + 0.34 * hash3(i, 8, 3), 0.22], bevel: 0.07, color: vary(hash3(i, cse, sub + 4) > 0.5 ? P.basalt[2] : P.basalt[3], rnd, 0.12), basis: eulerBasis([(hash3(i, sub, 12) - 0.5) * 14, 90 - aa, (hash3(i, cse, 13) - 0.5) * 18]) });
          }
          // vertical fracture crack
          if (hash3(i + sub, 9, cse) > 0.48) addBox(vcol, { center: [rx, y0 + h * 0.5, rz], size: [0.07, h * (0.5 + 0.3 * hash3(i, 3, 7)), 0.12], bevel: 0, color: P.char, basis: eulerBasis([0, 90 - aa, (hash3(i, sub, 2) - 0.5) * 16]) });
          // chipped upper edges (outer + inner corners)
          if (hash3(i, cse, sub + 21) > 0.58) {
            const [cx, cz] = pos(rad + 0.48, aa + (sub ? 1 : -1) * 1.5);
            chip(cx, y0 + h + 0.06, cz, 0.3 + 0.16 * hash3(i, sub, 3), vary(P.basalt[2], rnd, 0.12));
          }
          // ochre weathered streak on outer face
          if (hash3(i + sub, 4, cse + 3) > 0.7) {
            const [wx, wz] = pos(rad + 0.7, aa + (hash3(i, sub, 5) - 0.5) * 2.4);
            addBox(vcol, { center: [wx, y0 + h * 0.55, wz], size: [0.62, h * 0.62, 0.09], bevel: 0.03, color: vary(mixc(P.dust, P.basaltWarm, 0.4), rnd, 0.12), basis: eulerBasis([0, 90 - aa, (hash3(i, cse, 8) - 0.5) * 10]) });
          }
        }
      }
    }
    // stepped chipped merlon on alternate segments + iron spike
    if (!lod && i % 2 === 0) {
      const [x, z] = pos(R + 0.7, a0);
      const mcol = vary(P.basalt[1], rnd, 0.1);
      addBox(vcol, { center: [x, 3.42, z], size: [arc * 0.62, 0.4, 1.46], bevel: 0.1, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(mcol, P.basaltTop, 0.3) : mcol), basis: tangentBasis(a0) });
      addBox(vcol, { center: [x, 3.76, z], size: [arc * 0.44, 0.36, 1.24], bevel: 0.1, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(mcol, P.basaltTop, 0.55) : vary(mcol, rnd, 0.1)), basis: tangentBasis(a0) });
      chip(x + Math.sin(a0 * DEG) * 0.56, 3.94, z + Math.cos(a0 * DEG) * 0.56, 0.26, P.basalt[2]);
      chip(x - Math.sin(a0 * DEG) * 0.7, 3.9, z - Math.cos(a0 * DEG) * 0.7, 0.22, P.basalt[3]);
      addBox(vcol, { center: [x, 3.96, z], size: [0.3, 0.14, 0.3], bevel: 0.03, color: P.iron, basis: tangentBasis(a0) });
      addSpike(vcol, { at: [x, 4.0, z], dir: [Math.cos(a0 * DEG) * 0.25, 1, Math.sin(a0 * DEG) * 0.25], len: 0.95, r: 0.14, sides: 5, color: vary(P.spike, rnd, 0.08), cap: false });
    }
  }
  // inner step ring (split stones, worn tops)
  if (!lod) for (let i = 0; i < 22; i += 1) {
    const a = (i / 22) * 360 + 6; if (angDist(a, GATE) < 17) continue;
    const arc = (2 * Math.PI * (R - 0.55)) / 22;
    for (let sub = 0; sub < 2; sub += 1) {
      const aa = a + (sub - 0.5) * (360 / 44);
      const [x, z] = pos(R - 0.55, aa);
      const h = 0.58 + 0.14 * hash3(i, sub, 3);
      const col = vary(P.basalt[(i + 2 + sub) % 4], rnd, 0.1);
      addBox(vcol, { center: [x, h / 2, z], size: [arc * 0.5 - 0.05, h, 0.88 + 0.1 * hash3(i, sub, 5)], bevel: 0.08, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(col, P.basaltTop, 0.28) : col), basis: tangentBasis(aa) });
      if (hash3(i, sub, 8) > 0.7) chip(x * 0.99, h + 0.04, z * 0.99, 0.2, P.basalt[2]);
    }
  }
  // 8 stepped buttresses with fractured caps + spikes outside the wall
  const buttAngles = lod ? [150, 210, 270, 330, 30] : [125, 160, 200, 240, 280, 320, 0, 40];
  for (const a of buttAngles) {
    const [x, z] = pos(R + 1.75, a);
    const [dx, dz] = [Math.cos(a * DEG), Math.sin(a * DEG)];
    // splayed foot + shaft + sloped broken cap
    addBox(vcol, { center: [x + dx * 0.25, 0.55, z + dz * 0.25], size: [2.0, 1.1, 1.35], bevel: 0.15, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(P.basalt[1], P.dust, 0.25) : P.basalt[0]), basis: tangentBasis(a) });
    addBox(vcol, { center: [x, 1.9, z], size: [1.5, 1.7, 1.62], bevel: 0.16, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(P.basalt[2], P.basaltTop, 0.35) : vary(P.basalt[1], rnd, 0.08)), basis: tangentBasis(a) });
    addBox(vcol, { center: [x - dx * 0.12, 3.0, z - dz * 0.12], size: [1.34, 0.85, 1.5], bevel: 0.16, color: vary(P.basalt[2], rnd, 0.08), basis: eulerBasis([(hash3(a, 1, 2) - 0.5) * 12, 90 - a, (hash3(a, 4, 3) - 0.5) * 10]) });
    if (!lod) {
      // diagonal ochre patch + hairline crack + edge chips
      addBox(vcol, { center: [x + dx * 0.82, 1.75, z + dz * 0.82], size: [0.85, 1.3, 0.1], bevel: 0.04, color: vary(mixc(P.basaltWarm, P.dust, 0.3), rnd, 0.1), basis: eulerBasis([0, 90 - a, (hash3(a, 2, 2) - 0.5) * 26]) });
      addBox(vcol, { center: [x - dx * 0.15 + dx * 0.84, 2.4, z - dz * 0.15 + dz * 0.84], size: [0.07, 1.5, 0.12], bevel: 0, color: P.char, basis: eulerBasis([0, 90 - a, (hash3(a, 3, 5) - 0.5) * 30]) });
      chip(x + dx * 0.7 + dz * 0.45, 1.12, z + dz * 0.7 - dx * 0.45, 0.4 + 0.12 * hash3(a, 5, 5), P.basalt[1]);
      chip(x + dx * 0.72 - dz * 0.5, 0.7, z + dz * 0.72 + dx * 0.5, 0.34, P.basalt[3]);
      chip(x + dx * 0.2, 3.45, z + dz * 0.2, 0.32, P.basalt[2]);
    }
    for (let k = -1; k <= 1; k += 1) {
      if (lod && k !== 0) continue;
      const bx = x + Math.cos((a + 90) * DEG) * k * 0.5, bz = z + Math.sin((a + 90) * DEG) * k * 0.5;
      addSpike(vcol, { at: [bx, 3.35, bz], dir: [dx * 0.75 + 0.1 * k, 0.85, dz * 0.75], len: 1.6 - 0.25 * Math.abs(k), r: 0.2, sides: 6, color: vary(P.spike, rnd, 0.1), cap: false });
    }
  }

  // 8 spiked pylons inside the arena (radius 11.2), alternating heights, 4 with braziers
  const pylonAngles = [117, 143, 180, 216, 254, 290, 324, 38];
  pylonAngles.forEach((a, i) => {
    const [x, z] = pos(11.15, a);
    const h = 5.4 + (i % 3) * 1.25;
    const r0 = 0.95, r1 = 0.62;
    addLathe(vcol, {
      x, z, profile: [[r0 * 1.25, 0], [r0, 0.5], [r0 * 0.94, h * 0.55], [r1, h], [r1 * 1.28, h + 0.28], [r1 * 1.1, h + 0.42], [r1 * 0.72, h + 0.42]],
      sides: 6, phase: a * DEG, colFn: (t, u) => vary(mixc(mixc(P.basalt[3], P.basalt[2], clamp01(t * 1.1)), P.basaltTop, clamp01((t - 0.55) * 1.6)), rnd, 0.09), capTop: true, capBottom: false,
    });
    addRing(vcol, { x, y: h * 0.62, z, R: r0 * 0.82, r: 0.12, sides: 8, tube: 4, color: vary(P.iron, rnd, 0.08) });
    addRing(vcol, { x, y: 0.55, z, R: r0 * 0.94, r: 0.15, sides: 8, tube: 4, color: P.iron });
    addSpike(vcol, { at: [x, h + 0.42, z], dir: [0, 1, 0], len: 1.4, r: 0.3, sides: 6, color: vary(P.spike, rnd, 0.1), cap: false });
    if (!lod) {
      for (const s of [-1, 1]) addSpike(vcol, { at: [x + Math.cos((a + 90 * s) * DEG) * 0.45, h * 0.78, z + Math.sin((a + 90 * s) * DEG) * 0.45], dir: [Math.cos((a + 90 * s) * DEG), 0.7, Math.sin((a + 90 * s) * DEG)], len: 0.9, r: 0.14, sides: 5, color: P.ironLight, cap: false });
      // basalt foot collar chunks + ember slit inlays
      for (let k = 0; k < 2; k += 1) {
        const fa = a + k * 180 + 12; const [fx, fz] = pos(1.12, fa);
        addBox(vcol, { center: [x + fx, 0.42, z + fz], size: [0.52, 0.8, 0.42], bevel: 0.08, color: vary(P.basalt[k % 4], rnd, 0.1), basis: eulerBasis([(hash3(a, k, 1) - 0.5) * 10, 90 - fa, (hash3(a, k, 2) - 0.5) * 8]) });
      }
      for (const s of [-1, 1]) {
        const sa = a + 90 * s; const [sx, sz] = pos(r0 * 0.83, sa);
        addBox(glow, { center: [x + sx, h * 0.38, z + sz], size: [0.13, h * 0.42, 0.1], bevel: 0.02, color: mixc(P.ember, hex('#ffd27a'), 0.35), basis: eulerBasis([0, 90 - sa, 0]) });
      }
      chip(x + Math.cos(a * DEG) * 0.98, 0.86, z + Math.sin(a * DEG) * 0.98, 0.28, P.basalt[1]);
    }
    if (i % 2 === 0) addBrazier(vcol, glow, { x, y: h + 0.42, z, h: 0.05, r: 0.55, metal: P.iron, ember: P.ember, legs: 0 });
  });

  // gate at +Z: twin octagonal towers, arch lintel with iron teeth, banners
  for (const s of [-1, 1]) {
    const gx = s * 4.35, gz = R + 1.3;
    addLathe(vcol, {
      x: gx, z: gz, profile: [[2.0, 0], [1.85, 0.6], [1.72, 2.8], [1.62, 5.2], [1.78, 5.4], [1.5, 5.55], [1.42, 8.1], [1.7, 8.3], [1.74, 8.75], [1.45, 8.95]],
      sides: 8, phase: 22.5 * DEG, colFn: (t, u) => vary(mixc(mixc(P.basalt[0], P.basalt[2], 0.2 + 0.6 * clamp01(t * 0.9 + 0.1 * Math.sin(t * 19))), P.basaltWarm, 0.22 * Math.max(0, Math.sin(t * 33 + u * 6.28))), rnd, 0.09), capTop: true, capBottom: false,
    });
    for (const by of [2.6, 5.3, 8.2]) addRing(vcol, { x: gx, y: by, z: gz, R: 1.74 - by * 0.035, r: 0.14, sides: 8, tube: 4, color: vary(P.iron, rnd, 0.06) });
    // crown merlons (two-step chipped blocks) + central spike + banner
    const crown = lod ? 4 : 6;
    for (let k = 0; k < crown; k += 1) {
      const ca = (k / crown) * 360 + 15;
      const [mx, mz] = [gx + Math.cos(ca * DEG) * 1.45, gz + Math.sin(ca * DEG) * 1.45];
      const mc = vary(P.basalt[1 + (k % 2)], rnd, 0.08);
      addBox(vcol, { center: [mx, 9.1, mz], size: [0.76, 0.5, 0.54], bevel: 0.07, color: mc, basis: eulerBasis([0, 90 - ca, 0]) });
      addBox(vcol, { center: [mx, 9.47, mz], size: [0.6, 0.3, 0.46], bevel: 0.07, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(mc, P.basaltTop, 0.45) : mc), basis: eulerBasis([0, 90 - ca, 0]) });
    }
    addSpike(vcol, { at: [gx, 8.95, gz], dir: [0, 1, 0], len: 2.2, r: 0.34, sides: 6, color: vary(P.spike, rnd, 0.08), cap: false });
    if (!lod) {
      // base skirt chunks, cracked drum bands, ember arrow-slits facing the approach
      for (let k = 0; k < 5; k += 1) {
        const ca = k * 72 + (s > 0 ? 18 : 42);
        const [bx, bz] = pos(1.95, ca);
        addBox(vcol, { center: [gx + bx, 0.38, gz + bz], size: [0.9, 0.78, 0.62], bevel: 0.11, color: vary(P.basalt[k % 4], rnd, 0.1), basis: eulerBasis([(hash3(k, s, 1) - 0.5) * 10, 90 - ca, (hash3(k, s, 2) - 0.5) * 10]) });
      }
      for (let k = 0; k < 3; k += 1) {
        const ca = -60 + k * 40; const [bx, bz] = pos(1.78 - (k === 1 ? 0 : 0.08), ca);
        chip(gx + bx, 0.8 + (k % 2) * 2.2, gz + bz, 0.3, P.basalt[2]);
      }
      addBox(glow, { center: [gx + s * 0.25, 6.6, gz + 1.48], size: [0.16, 1.25, 0.12], bevel: 0.02, color: mixc(P.ember, hex('#ffd27a'), 0.3) });
      addBox(vcol, { center: [gx + s * 0.25, 6.6, gz + 1.42], size: [0.42, 1.55, 0.12], bevel: 0.04, color: P.basalt[3] });
      addBox(vcol, { center: [gx + s * 0.72, 4.6, gz + 1.42], size: [0.66, 1.05, 0.2], bevel: 0.07, color: vary(P.basalt[2], rnd, 0.1), basis: eulerBasis([(hash3(s, 2, 2) - 0.5) * 8, -s * 20, (hash3(s, 4, 1) - 0.5) * 16]) });
      addBanner(vcol, { x: gx + s * 1.95, y: 3.3, z: gz + 0.3, h: 4.6, faceDeg: 0, cloth: P.cloth, trim: P.gold, pole: P.wood, w: 1.15, clothLen: 2.6, gold: P.gold });
      addSpike(vcol, { at: [gx + s * 0.9, 5.9, gz + 1.4], dir: [s * 0.35, 0.8, 0.7], len: 1.7, r: 0.2, sides: 6, color: P.spike, cap: false });
    }
  }
  // arch lintel (voussoir blocks over a dark core) + keystone rune + iron portcullis teeth
  addBox(vcol, { center: [0, 6.85, R + 1.3], size: [7.2, 1.15, 1.6], bevel: 0.14, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(P.basalt[2], P.basaltTop, 0.3) : P.basalt[1]) });
  if (!lod) {
    for (let k = -3; k <= 3; k += 1) {
      if (k === 0) continue;
      const vc = vary(P.basalt[(k + 4) % 4], rnd, 0.1);
      addBox(vcol, { center: [k * 1.02, 6.85, R + 2.12], size: [0.92, 1.26, 0.26], bevel: 0.09, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(vc, P.basaltTop, 0.3) : vc), basis: eulerBasis([0, 0, k * 2.2]) });
      addBox(vcol, { center: [k * 1.02, 6.85, R + 0.52], size: [0.92, 1.22, 0.22], bevel: 0.09, color: vary(P.basalt[((k % 4) + 4) % 4], rnd, 0.1), basis: eulerBasis([0, 0, -k * 2.2]) });
    }
    for (const s of [-1, 1]) {
      // iron strap bands + cracked corner corbels
      addBox(vcol, { center: [s * 2.55, 6.85, R + 1.3], size: [0.22, 1.24, 1.74], bevel: 0.05, color: P.iron });
      addBox(vcol, { center: [s * 3.45, 6.25, R + 1.3], size: [0.7, 0.7, 1.5], bevel: 0.12, color: vary(P.basalt[2], rnd, 0.08), basis: eulerBasis([0, 0, s * 12]) });
      chip(s * 3.55, 7.45, R + 1.3, 0.34, P.basalt[1]);
    }
  }
  addBox(vcol, { center: [0, 7.55, R + 1.5], size: [2.2, 0.95, 1.9], bevel: 0.14, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(P.basalt[3], P.basaltTop, 0.3) : P.basalt[3]) });
  if (!lod) {
    addBox(glow, { center: [0, 7.5, R + 2.48], size: [0.34, 0.62, 0.08], bevel: 0.02, color: mixc(P.ember, hex('#ffd27a'), 0.35) });
    addBox(glow, { center: [-0.52, 7.5, R + 2.48], size: [0.14, 0.4, 0.08], bevel: 0.02, color: P.ember, basis: eulerBasis([0, 0, 24]) });
    addBox(glow, { center: [0.52, 7.5, R + 2.48], size: [0.14, 0.4, 0.08], bevel: 0.02, color: P.ember, basis: eulerBasis([0, 0, -24]) });
  }
  addSpike(vcol, { at: [0, 8.0, R + 1.5], dir: [0, 1, 0], len: 1.7, r: 0.36, sides: 6, color: P.spike, cap: false });
  for (let k = -3; k <= 3; k += 1) {
    if (lod && k % 2 !== 0) continue;
    addSpike(vcol, { at: [k * 0.82, 6.28, R + 1.3], dir: [0, -1, 0], len: 0.95 + (k % 2 === 0 ? 0.35 : 0), r: 0.14, sides: 5, color: P.ironLight });
  }
  // gate threshold step + flanking basalt curbs
  addBox(vcol, { center: [0, 0.14, R + 0.4], size: [5.2, 0.28, 2.2], bevel: 0.06, color: P.flag[1] });
  if (!lod) {
    for (const s of [-1, 1]) {
      addBox(vcol, { center: [s * 2.75, 0.22, R + 0.4], size: [0.8, 0.44, 2.3], bevel: 0.09, color: vary(P.basalt[1], rnd, 0.1), basis: eulerBasis([0, s * 4, 0]) });
      chip(s * 2.95, 0.5, R - 0.35, 0.3, P.basalt[2]);
    }
  }

  // banners on 4 wall merlons
  if (!lod) for (const a of [140, 200, 340, 40]) {
    const [x, z] = pos(R + 0.75, a);
    addBanner(vcol, { x, y: 3.4, z, h: 2.6, faceDeg: 90 - a, cloth: P.cloth, trim: P.clothDark, pole: P.wood, w: 0.85, clothLen: 1.45, gold: P.gold });
  }

  // sharpened wooden stakes leaning on the wall outside (sides and rear), 14
  if (!lod) for (let i = 0; i < 16; i += 1) {
    const a = 122 + (i / 15) * 296; if (angDist(a, GATE) < 20) continue;
    const [x0, z0] = pos(R + 2.0, a); const [x1, z1] = pos(R + 2.9, a + 3); const h = 1.7 + 0.6 * hash3(i, 4, 2);
    addTaper(vcol, { a: [x0, 0, z0], b: [x1, h, z1], r0: 0.16, r1: 0.045, sides: 5, color: vary(P.wood, rnd, 0.12) });
  }
  // clutter near gate inside: crates, iron-bound barrels, spear bundle, rubble + drift piles
  if (!lod) {
    addCrate(vcol, { x: -7.4, y: 0.24, z: 8.2, rotY: 22, scale: 0.95 }); addCrate(vcol, { x: -8.3, y: 0.24, z: 7.5, rotY: -14, scale: 0.8 });
    addCrate(vcol, { x: 8.0, y: 0.24, z: 7.9, rotY: 40, scale: 0.9 });
    for (const [bx, bz, bs] of [[-6.1, 8.9, 0.95], [-5.5, 8.3, 0.8], [7.0, 8.7, 0.9]]) {
      addLathe(vcol, { x: bx, z: bz, y: 0.24, profile: [[0.34 * bs, 0], [0.42 * bs, 0.35 * bs], [0.4 * bs, 0.78 * bs], [0.36 * bs, 0.82 * bs]], sides: 8, colFn: (t) => vary(mixc(P.wood, P.char, 0.2 * t), rnd, 0.08), capTop: true, capBottom: false });
      for (const ry of [0.14, 0.62]) addRing(vcol, { x: bx, y: 0.24 + ry * bs, z: bz, R: 0.39 * bs, r: 0.035, sides: 8, tube: 4, color: P.iron });
    }
    // spear bundle leaning by the right stack
    for (let k = 0; k < 4; k += 1) addTaper(vcol, { a: [8.7 + k * 0.09, 0.24, 8.2 - k * 0.05], b: [8.45 + k * 0.11, 2.25 + k * 0.12, 8.0 - k * 0.04], r0: 0.045, r1: 0.03, sides: 5, color: vary(P.wood, rnd, 0.1) });
    for (let k = 0; k < 4; k += 1) addSpike(vcol, { at: [8.45 + k * 0.11, 2.25 + k * 0.12, 8.0 - k * 0.04], dir: [-0.12, 1, -0.08], len: 0.36, r: 0.07, sides: 4, color: vary(P.spike, rnd, 0.1), cap: false });
    // fallen blocks + sand drifts along the inner wall foot
    for (let i = 0; i < 10; i += 1) {
      const a = 126 + i * 29.5; if (angDist(a, GATE) < 22) continue;
      const [rx, rz] = pos(R - 0.55 + (i % 3) * 0.22, a);
      chip(rx, 0.26, rz, 0.3 + 0.18 * hash3(i, 2, 6), vary(P.basalt[(i + 1) % 4], rnd, 0.12));
    }
    for (let i = 0; i < 5; i += 1) {
      const a = 132 + i * 56; if (angDist(a, GATE) < 26) continue;
      const [dx, dz] = pos(R - 1.05, a);
      addBlob(vcol, { center: [dx, 0.27, dz], radii: [1.1 + (i % 2) * 0.4, 0.11, 0.55], seg: 6, rings: 3, color: vary(P.sandLight, rnd, 0.08), rot: [0, a, 0] });
    }
  } else {
    addBox(vcol, { center: [-7.8, 0.7, 7.9], size: [1.5, 0.95, 1.2], bevel: 0, color: P.wood });
    addBox(vcol, { center: [8.0, 0.65, 7.9], size: [1.0, 0.85, 1.0], bevel: 0, color: P.wood });
  }

  const colliders = ringColliders(R + 0.75, 14, 3.4, 3.6, [[GATE, 17]], [
    { center: [-4.35, 4.6, R + 1.3], size: [3.6, 9.2, 3.6], label: 'gate_tower_l' },
    { center: [4.35, 4.6, R + 1.3], size: [3.6, 9.2, 3.6], label: 'gate_tower_r' },
    ...pylonAngles.map((a, i) => { const [x, z] = pos(11.15, a); return { center: [x, 3.0, z], size: [1.9, 6.0 + (i % 3) * 1.2, 1.9], label: 'pylon' }; }),
    { center: [0, 0.8, 0], size: [5.2, 1.6, 5.2], label: 'duel_circle' },
    { center: [-7.8, 0.8, 7.9], size: [2.0, 1.5, 1.8], label: 'crates_l' },
    { center: [8.0, 0.8, 7.9], size: [1.4, 1.5, 1.4], label: 'crates_r' },
  ]);
  return { vcol, glow, colliders: colliders.filter((c) => !(c.label === 'pylon' && (c.center[0] === 0 && false))) };
}

// ════════════════════════════════════════════════════════════════════════════════════════════════
// 3. LAIR DEADLY — Ashen Crater Fortress (ASH_RIFT)
// ════════════════════════════════════════════════════════════════════════════════════════════════
export function buildLairDeadly(lod) {
  const P = C.deadly; const rnd = rng(3303);
  const vcol = new ColourMesh(); const glow = new ColourMesh();
  const R = 16.5; const GATE = 90;

  // charred arena floor (ash disc with ash drifts, obsidian paved inner ring, glow-lit cracks)
  addLathe(vcol, {
    profile: [[R + 3.0, 0], [R + 2.6, 0.3], [R * 0.82, 0.34], [7.5, 0.3], [2.0, 0.24], [0, 0.2]], sides: 18,
    colFn: (t, u) => vary(mixc(mixc(P.ash[0], P.ashDark, 0.25 + 0.5 * t + 0.18 * Math.sin(u * 31.4)), P.ash[2], 0.3 * Math.max(0, Math.sin(u * 12.6 + t * 8))), rnd, 0.12), capTop: false,
  });
  // obsidian paving ring (radius 7.6) + cracked inner slabs — split, chipped, purple-lit top edges
  const nPav = lod ? 10 : 20;
  for (let i = 0; i < nPav; i += 1) {
    const a = (i / nPav) * 360 + 9;
    for (let sub = 0; sub < 2; sub += 1) {
      const aa = a + (sub - 0.5) * (360 / nPav) * 0.5;
      const [x, z] = pos(8.4 + (hash3(i, sub, 3) - 0.5) * 0.24, aa);
      const col = vary(P.obsidian[1 + ((i + sub) % 3)], rnd, 0.14);
      const lift = lod ? 0 : (hash3(i, sub, 6) - 0.5) * 0.07;
      addBox(vcol, { center: [x, 0.36 + lift, z], size: [2.3, 0.2, 0.62 + 0.16 * hash3(i, sub, 7)], bevel: 0.07, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(col, P.obsidianHi, 0.28 + 0.14 * hash3(i, sub, 2)) : col), basis: tangentBasis(aa + (hash3(i, sub, 5) - 0.5) * 6) });
      if (!lod && hash3(i, sub, 11) > 0.62) {
        const [cx, cz] = pos(8.4, aa);
        addRock(vcol, rnd, { x: cx, y: 0.22, z: cz, rx: 0.36, ry: 0.24, rz: 0.3, color: vary(P.obsidian[3], rnd, 0.14), seg: 5, rings: 3, jit: 0.36, rot: [rnd() * 20, rnd() * 360, rnd() * 20] });
      }
    }
  }
  for (let i = 0; i < (lod ? 5 : 9); i += 1) {
    const a = (i / 9) * 360 + 20; const [x, z] = pos(4.0, a);
    const col = vary(P.obsidian[(i + 2) % 4], rnd, 0.12);
    addBox(vcol, { center: [x, 0.33, z], size: [2.5, 0.16, 1.58], bevel: 0.06, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(col, P.obsidianHi, 0.22) : col), basis: tangentBasis(a - 12) });
    if (!lod) {
      addBox(vcol, { center: [x, 0.415, z], size: [1.7, 0.03, 0.09], bevel: 0, color: P.thorn, basis: tangentBasis(a - 12 + 38) });
    }
  }
  // glowing lava fissures radiating from near the centre (zigzag channels + hot core + raised obsidian lips)
  const fissAng = [-32, 18, 64, 138, 196, 238, 300];
  fissAng.forEach((a, fi) => {
    if (lod && fi % 2 === 1) return;
    const segs = lod ? 1 : 3;
    let prev = pos(2.6, a);
    for (let sg = 0; sg < segs; sg += 1) {
      const rr0 = 2.6 + (sg / segs) * 9.6, rr1 = 2.6 + ((sg + 1) / segs) * 9.6;
      const a0 = a + sg * (sg % 2 ? -4.5 : 3.2), a1 = a + (sg + 1) * (sg % 2 ? 3.2 : -4.5);
      const q0 = pos(rr0, a0), q1 = pos(rr1, a1);
      const mid = [(q0[0] + q1[0]) / 2, 0.45, (q0[1] + q1[1]) / 2]; const len = Math.hypot(q1[0] - q0[0], q1[1] - q0[1]);
      const ang = Math.atan2(q1[1] - q0[1], q1[0] - q0[0]) / DEG;
      const wd = 0.44 + 0.2 * (sg / segs) + 0.12 * hash3(fi, sg, 1);
      addBox(glow, { center: mid, size: [len + 0.24, 0.085, wd], bevel: 0.035, color: mixc(P.lava, P.lavaHot, 0.3 + 0.2 * sg), basis: eulerBasis([0, -ang, 0]) });
      if (!lod) {
        addBox(glow, { center: [mid[0], 0.5, mid[2]], size: [len * 0.8, 0.045, wd * 0.34], bevel: 0.012, color: mixc(P.lavaHot, hex('#ffe9a8'), 0.5), basis: eulerBasis([0, -ang, 0]) });
        const nx = -(q1[1] - q0[1]) / len, nz = (q1[0] - q0[0]) / len;
        for (const s of [-1, 1]) {
          const off = wd * 0.5 + 0.24;
          const lc = vary(s > 0 ? P.obsidian[0] : P.obsidian[1], rnd, 0.12);
          addBox(vcol, { center: [mid[0] + nx * off * s, 0.44, mid[2] + nz * off * s], size: [len * (0.86 + 0.08 * s), 0.26 + 0.08 * (sg % 2), 0.34], bevel: 0.06, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(lc, P.obsidianHi, 0.32) : lc), basis: eulerBasis([0, -ang, (hash3(fi, sg, s + 4) - 0.5) * 12]) });
          // spalled obsidian chips along the lip
          if (hash3(fi * 3 + sg, s, 5) > 0.4) {
            const t = 0.25 + 0.5 * hash3(fi, sg, s + 8);
            const px = q0[0] + (q1[0] - q0[0]) * t + nx * off * s, pz = q0[1] + (q1[1] - q0[1]) * t + nz * off * s;
            addRock(vcol, rnd, { x: px, y: 0.38, z: pz, rx: 0.42, ry: 0.3, rz: 0.34, color: vary(P.obsidian[2], rnd, 0.14), seg: 5, rings: 3, jit: 0.38, rot: [rnd() * 24, rnd() * 360, rnd() * 24] });
          }
        }
      }
      prev = q1; void a1;
    }
    void prev;
  });
  // 3 lava pools (glow discs with jagged obsidian rim rocks + floating hot crust chunks)
  for (const [pa, pr, prad] of [[-58, 11.0, 1.5], [152, 10.6, 1.35], [24, 11.4, 1.2]]) {
    const [px, pz] = pos(pr, pa);
    addLathe(glow, { x: px, z: pz, profile: [[prad, 0.42], [prad * 0.62, 0.47], [prad * 0.28, 0.5], [0, 0.5]], sides: lod ? 6 : 9, colFn: (t) => mixc(P.lava, P.lavaHot, 0.1 + 0.55 * (1 - t)), capTop: false, capBottom: false });
    if (!lod) {
      for (let k = 0; k < 7; k += 1) { const ka = k * 51.4 + pa; const s = k % 2 ? 1.0 : 1.16; addRock(vcol, rnd, { x: px + Math.cos(ka * DEG) * prad * s, z: pz + Math.sin(ka * DEG) * prad * s, y: 0.3, rx: 0.54, ry: 0.42, rz: 0.44, color: vary(P.obsidian[k % 3], rnd, 0.15), seg: 5, rings: 3, jit: 0.36, rot: [rnd() * 20, ka, rnd() * 20] }); }
      for (let k = 0; k < 3; k += 1) { const ka = k * 120 + pa; addRock(vcol, rnd, { x: px + Math.cos(ka * DEG) * prad * 0.42, z: pz + Math.sin(ka * DEG) * prad * 0.42, y: 0.44, rx: 0.24, ry: 0.12, rz: 0.2, color: P.obsidian[1], seg: 5, rings: 3, jit: 0.3 }); }
    }
  }

  // crater rim: ring of base cliffs + 18 jagged obsidian teeth (skip gate arc)
  const cliffN = lod ? 12 : 26;
  for (let i = 0; i < cliffN; i += 1) {
    const a = (i / cliffN) * 360 + 5; if (angDist(a, GATE) < 14) continue;
    const [x, z] = pos(R + 1.6 + rnd() * 0.8, a);
    const [cx, cz] = pos(R + 1.4, a);
    addRock(vcol, rnd, {
      x, z, rx: 3.4 + rnd() * 1.2, ry: 2.6 + rnd() * 1.8, rz: 2.7 + rnd() * 0.8, color: vary(P.obsidian[1 + (i % 3)], rnd, 0.14), seg: lod ? 5 : 7, rings: lod ? 3 : 4, jit: 0.34, rot: [0, -(a) + 90, 0],
      colorFn: (c, n) => { const base = vary(P.obsidian[1 + (i % 3)], rnd, 0.1); return scalec(mixc(base, P.obsidianHi, clamp01(n[1] * 0.55 + 0.12) * 0.5), 0.72 + 0.5 * clamp01(n[1] * 0.5 + 0.5)); },
    });
    if (!lod) {
      // leaning shatter plate against the cliff + purple-lit facet chip
      const [sx, sz] = pos(R + 2.7, a + 4);
      addBox(vcol, { center: [sx, 1.35, sz], size: [0.42, 2.6 + rnd() * 1.0, 1.3 + rnd() * 0.5], bevel: 0.09, color: (f) => (f.axis === 0 && f.s === 1 ? mixc(P.obsidian[2], P.obsidianHi, 0.35) : vary(P.obsidian[0], rnd, 0.12)), basis: eulerBasis([(hash3(i, 1, 2) - 0.5) * 26, -(a) + 90, (hash3(i, 3, 5) - 0.5) * 30]) });
      if (hash3(i, 7, 2) > 0.55) {
        const ga = a + 9; const [gx, gz] = pos(R + 2.5, ga);
        addBox(glow, { center: [gx, 1.3, gz], size: [0.12, 1.8, 0.3], bevel: 0.02, color: mixc(P.lava, P.lavaHot, 0.4), basis: eulerBasis([0, 90 - ga, 18]) });
      }
      void cx; void cz;
    }
  }
  const teethN = lod ? 10 : 18;
  for (let i = 0; i < teethN; i += 1) {
    const a = 112 + (i / (teethN - 1)) * (360 - 44) + (hash3(i, 1, 2) - 0.5) * 6;
    // wilder asymmetric heights: anchor every other tooth low and let peaks punch up to ~22 m
    const hBase = 8.0 + 9.5 * Math.pow(Math.abs(Math.sin(i * 1.73 + 0.6)), 1.25);
    const h = hBase + 5.0 * (i % 5 === 0 ? 1 : 0) + 2.2 * (hash3(i, 3, 7) - 0.5);
    const leanOut = 0.08 + 0.17 * hash3(i, 7, 2);
    const leanTan = (hash3(i, 9, 4) - 0.5) * 0.42;
    const [bx, bz] = pos(R + 1.3 + (hash3(i, 2, 5) - 0.5) * 0.5, a); const base = [bx, 0.5, bz];
    const tx = Math.cos(a * DEG), tz = Math.sin(a * DEG);
    const rx = -tz, rz = tx;
    const dir = [tx * leanOut + rx * leanTan, 1, tz * leanOut + rz * leanTan];
    const r0 = 2.15 + 1.25 * hash3(i, 2, 2);
    // 3-segment kinked obsidian tooth (base → mid → upper → tip) with asymmetric facets
    const bend = (hash3(i, 4, 8) - 0.5) * 0.6;
    const p1 = vadd(base, vmul(vnorm(dir), h * 0.36));
    const p2 = vadd(p1, vmul(vnorm([dir[0] * 1.35 + rx * bend, 1, dir[2] * 1.35 + rz * bend]), h * 0.34));
    const p3 = vadd(p2, vmul(vnorm([dir[0] * 1.2 - rx * bend * 0.8 + (hash3(i, 5, 1) - 0.5) * 0.5, 1, dir[2] * 1.2 - rz * bend * 0.8 + (hash3(i, 6, 4) - 0.5) * 0.5]), h * 0.3));
    const teethCol = (t, k) => vary(mixc(mixc(P.obsidian[0], P.obsidian[1 + (i % 3)], clamp01(t * 1.6)), P.obsidianHi, clamp01((t - 0.45) * 1.25) * 0.55), rnd, 0.12);
    addTaper(vcol, { a: base, b: p1, r0, r1: r0 * 0.66, sides: 5, phase: i * 0.9, color: vary(P.obsidian[i % 3], rnd, 0.1), colorFn: (t) => teethCol(t * 0.36, 0) });
    addTaper(vcol, { a: p1, b: p2, r0: r0 * 0.66, r1: r0 * 0.3, sides: 5, phase: i * 0.9 + 0.35, color: mixc(P.obsidian[2], P.obsidianHi, 0.2), colorFn: (t) => teethCol(0.36 + t * 0.34, 1) });
    addTaper(vcol, { a: p2, b: p3, r0: r0 * 0.3, r1: 0.04, sides: 5, phase: i * 0.9 + 0.65, color: mixc(P.obsidian[3], P.obsidianHi, 0.45), colorFn: (t) => teethCol(0.7 + t * 0.3, 2) });
    if (!lod) {
      // edge highlight fins on the lit rim side + broken secondary tips at the shoulder
      const finH = h * 0.28; const finA = vadd(base, vmul(vnorm(dir), h * 0.16));
      addTaper(vcol, { a: vadd(finA, [rx * r0 * 0.62, 0, rz * r0 * 0.62]), b: vadd(finA, [rx * r0 * 0.95 + tx * 0.4, finH, rz * r0 * 0.95 + tz * 0.4]), r0: r0 * 0.42, r1: 0.05, sides: 4, color: mixc(P.obsidian[2], P.obsidianHi, 0.42) });
      addTaper(vcol, { a: vadd(p1, [tx * r0 * 0.45, 0, tz * r0 * 0.45]), b: vadd(p1, [tx * r0 * 0.95 + (hash3(i, 1, 4) - 0.5) * 0.5, h * 0.36, tz * r0 * 0.95 + (hash3(i, 8, 2) - 0.5) * 0.5]), r0: r0 * 0.4, r1: 0.04, sides: 4, phase: 0.6, colorFn: (t) => mixc(P.obsidian[1], P.obsidianHi, 0.2 + 0.35 * t) });
      // side shards around the base, deliberately uneven
      for (const s of [-1, 1]) {
        const sa = a + s * (18 + 12 * hash3(i, s + 2, 3)); const [sx, sz] = pos(R + 1.0, sa); const sh = 3.6 + hash3(i, s + 2, 9) * (s > 0 ? 5.5 : 3.0);
        addTaper(vcol, { a: [sx, 0.4, sz], b: [sx - Math.cos(sa * DEG) * (0.8 + 0.8 * hash3(i, s, 5)), 0.5 + sh, sz - Math.sin(sa * DEG) * (0.8 + 0.8 * hash3(i, s, 5))], r0: 1.1 + 0.4 * hash3(i, s, 2), r1: 0.05, sides: 4, phase: i + s, color: vary(P.obsidian[1 + (i % 3)], rnd, 0.12), colorFn: (t) => mixc(P.obsidian[1], P.obsidianHi, 0.5 * t) });
      }
      // glowing magma seam: inner face (facing arena centre), 2 chipped strips with hot taper
      const [gx, gz] = pos(R + 0.35, a);
      const gdir = vnorm([-tx * 0.86, 0.72, -tz * 0.86]);
      addTaper(glow, { a: [gx, 0.9, gz], b: vadd([gx, 0.9, gz], vmul(gdir, h * 0.42)), r0: 0.44 + 0.12 * hash3(i, 4, 4), r1: 0.06, sides: 4, phase: i * 0.7, color: mixc(P.lava, P.lavaHot, 0.5) });
      if (i % 2 === 0) {
        const gb = vadd([gx, 0.9, gz], vmul(gdir, h * 0.2));
        addTaper(glow, { a: vadd(gb, [tx * 0.5, -0.1, tz * 0.5]), b: vadd(gb, [tx * 1.1, h * 0.13, tz * 1.1]), r0: 0.2, r1: 0.03, sides: 4, color: mixc(P.lavaHot, hex('#ffe9a8'), 0.4) });
      } else if (i % 4 === 1) {
        // purple crystal shard cluster nested in the tooth base
        addCrystal(vcol, { at: [bx - tx * r0 * 0.55, 0.7, bz - tz * r0 * 0.55], dir: vnorm([-tx * 0.5, 1, -tz * 0.5]), len: 3.2 + hash3(i, 2, 9) * 1.6, r: 0.42, sides: 5, colors: P.crystal, phase: i });
      }
    }
  }

  // GATE at +Z: two colossal horned pillars + obsidian arch with hanging fangs + braziers
  for (const s of [-1, 1]) {
    const gx = s * 5.9, gz = R + 2.2;
    addLathe(vcol, {
      x: gx, z: gz, profile: [[3.2, 0], [2.9, 0.8], [2.45, 4.5], [2.2, 8.5], [2.05, 12.4], [2.45, 12.8], [2.3, 13.4], [1.5, 13.9]],
      sides: 8, phase: 22.5 * DEG, colFn: (t, u) => vary(mixc(mixc(P.obsidian[0], P.obsidian[2], 0.15 + 0.6 * t + 0.18 * Math.sin(u * 12.6 + t * 22)), P.obsidianHi, 0.45 * Math.max(0, Math.sin(u * 6.28 + t * 7))), rnd, 0.1), capTop: true, capBottom: false,
    });
    for (const by of [2.8, 6.4, 10.2]) addRing(vcol, { x: gx, y: by, z: gz, R: 2.75 - by * 0.085, r: 0.2, sides: 10, tube: 5, color: vary(P.iron, rnd, 0.08) });
    // glowing collar seam (emissive ring)
    addRing(glow, { x: gx, y: 4.9, z: gz, R: 2.42, r: 0.1, sides: 10, tube: 4, color: mixc(P.lava, P.lavaHot, 0.3) });
    // curved horns sweeping up/inward: 4 tapered segments each
    let hp = [gx + s * 1.9, 9.4, gz + 0.3]; let hd = vnorm([s * 0.9, 0.45, 0.25]);
    for (let k = 0; k < 4; k += 1) {
      if (lod && k > 1) break;
      const len = 2.6 - k * 0.42; const np = vadd(hp, vmul(hd, len));
      addTaper(vcol, { a: hp, b: np, r0: 0.62 - k * 0.12, r1: Math.max(0.04, 0.5 - k * 0.13), sides: 6, color: vary(mixc(P.obsidian[3], P.bone, k * 0.2), rnd, 0.1), capStart: k === 0, capEnd: k === 0 });
      hp = np; hd = vnorm([hd[0] * 0.55 - s * 0.05, hd[1] + 0.62, hd[2]]);
    }
    // crown spikes + brazier on top
    for (let k = 0; k < (lod ? 3 : 5); k += 1) {
      const ca = (k / 4.5) * 360 + 15;
      addSpike(vcol, { at: [gx + Math.cos(ca * DEG) * 1.35, 13.25, gz + Math.sin(ca * DEG) * 1.35], dir: [Math.cos(ca * DEG) * 0.55, 1, Math.sin(ca * DEG) * 0.55], len: 2.4, r: 0.36, sides: 5, color: vary(P.obsidian[3], rnd, 0.1), tipColor: P.obsidianHi });
    }
    addBrazier(vcol, glow, { x: gx, y: 13.9, z: gz, h: 0.15, r: 1.05, metal: P.iron, ember: P.lavaHot, legs: 0 });
    if (!lod) {
      // fractured plinth blocks round the foot, corbel blocks under the crown, purple crystal fins
      for (let k = 0; k < 4; k += 1) {
        const ca = k * 90 + 22 + s * 10; const [fx, fz] = pos(2.95, ca);
        addBox(vcol, { center: [gx + fx, 0.62, gz + fz], size: [1.25, 1.24, 0.86], bevel: 0.13, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(P.obsidian[2], P.obsidianHi, 0.35) : vary(P.obsidian[1 + (k % 2)], rnd, 0.12)), basis: eulerBasis([(hash3(k, s, 1) - 0.5) * 14, 90 - ca, (hash3(k, s, 3) - 0.5) * 12]) });
      }
      for (let k = 0; k < 6; k += 1) {
        const ca = k * 60 + 15; const [bx, bz] = pos(2.3, ca);
        addBox(vcol, { center: [gx + bx, 12.55, gz + bz], size: [0.95, 0.62, 0.7], bevel: 0.1, color: vary(P.obsidian[2 + (k % 2)], rnd, 0.1), basis: eulerBasis([0, 90 - ca, s * 6]) });
      }
      // glowing magma veins running up the front (+Z) and inner faces
      for (const [va, y0, y1, rr] of [[0, 1.0, 5.0, 0.16], [0, 5.6, 10.0, 0.13], [s > 0 ? -62 : 62, 1.4, 7.2, 0.11]]) {
        const [vx, vz] = pos(2.62, va);
        const dirV = vnorm([Math.cos((va + 90) * DEG) * 0.06, 1, Math.sin((va + 90) * DEG) * 0.06]);
        addTaper(glow, { a: [gx + vx, y0, gz + vz], b: [gx + vx, y1, gz + vz], r0: rr, r1: 0.03, sides: 4, phase: s * 0.5, color: mixc(P.lava, P.lavaHot, 0.35), });
        void dirV;
      }
      addRing(glow, { x: gx, y: 10.2, z: gz, R: 2.1, r: 0.07, sides: 10, tube: 4, color: mixc(P.lava, P.lavaHot, 0.45) });
      // purple crystal fins jutting from the outer flank
      for (let k = 0; k < 3; k += 1) {
        const ca = (s > 0 ? 12 : 168) + (k - 1) * 26; const [fx, fz] = pos(2.75, ca);
        addCrystal(vcol, { at: [gx + fx, 3.0 + k * 2.6, gz + fz], dir: vnorm([fx * 1.4, 0.9, fz * 1.4]), len: 3.0 - k * 0.35, r: 0.5, sides: 5, colors: P.crystal, phase: k + s });
      }
      addBanner(vcol, { x: gx + s * 2.9, y: 4.6, z: gz + 0.5, h: 5.8, faceDeg: 0, cloth: P.cloth, trim: P.iron, pole: P.iron, w: 1.4, clothLen: 3.0, gold: P.boneDark });
    }
  }
  // arch: two sloped obsidian beams meeting at a jagged keystone + hanging fangs + purple-lit edge plates + glow seam
  for (const s of [-1, 1]) {
    addBeam(vcol, { from: [s * 5.4, 9.4, R + 2.2], to: [0, 11.6, R + 2.2], width: 1.5, height: 1.35, bevel: 0.16, color: vary(P.obsidian[2], rnd, 0.08) });
    if (!lod) {
      for (let k = 0; k < 3; k += 1) {
        const t = 0.2 + k * 0.28; const ax = s * 5.4 * (1 - t), ay = 9.4 + 2.2 * t;
        addBox(vcol, { center: [ax, ay + 0.72, R + 2.2], size: [1.5, 0.34, 1.72], bevel: 0.08, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(P.obsidian[3], P.obsidianHi, 0.4) : P.obsidian[2]), basis: eulerBasis([0, 0, s * 39]) });
      }
      addTaper(glow, { a: [s * 4.9, 9.05, R + 2.2], b: [s * 0.4, 11.2, R + 2.2], r0: 0.12, r1: 0.07, sides: 4, color: mixc(P.lava, P.lavaHot, 0.4) });
    }
  }
  addBox(vcol, { center: [0, 11.9, R + 2.2], size: [2.0, 1.9, 1.9], bevel: 0.18, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(P.obsidian[3], P.obsidianHi, 0.45) : P.obsidian[3]), basis: eulerBasis([0, 45, 0]) });
  if (!lod) {
    addBox(glow, { center: [0, 11.75, R + 3.16], size: [0.3, 0.95, 0.08], bevel: 0.02, color: mixc(P.lava, P.lavaHot, 0.5), basis: eulerBasis([0, 0, 45]) });
    addCrystal(vcol, { at: [0, 12.1, R + 1.35], dir: [0, 0.4, -1], len: 2.2, r: 0.42, sides: 5, colors: P.crystal, phase: 0.4 });
    for (const s of [-1, 1]) addCrystal(vcol, { at: [s * 1.1, 11.2, R + 1.4], dir: [s * 0.5, -0.5, -0.7], len: 1.8, r: 0.32, sides: 5, colors: P.crystal, phase: s + 1 });
  }
  addSpike(vcol, { at: [0, 12.6, R + 2.2], dir: [0, 1, 0], len: 2.8, r: 0.5, sides: 6, color: mixc(P.obsidian[3], P.obsidianHi, 0.5), tipColor: hex('#c9b4ff'), cap: false });
  for (let k = -4; k <= 4; k += 1) {
    if (lod && k % 2 !== 0) continue;
    addSpike(vcol, { at: [k * 1.08, 9.4 - Math.abs(k) * 0.22, R + 2.2], dir: [0, -1, 0], len: 1.5 + (k % 2 === 0 ? 0.7 : 0), r: 0.24, sides: 5, color: vary(k % 2 ? P.bone : P.boneDark, rnd, 0.12), tipColor: P.bone });
  }

  // CENTRAL BACK KEEP at (0, -11.2): stepped plinth + jagged obsidian throne spire + glowing rift core
  const kz = -11.2;
  addLathe(vcol, { x: 0, z: kz, profile: [[7.0, 0], [6.8, 0.7], [6.2, 0.75], [6.0, 1.4], [5.2, 1.45], [4.9, 2.2], [4.2, 2.25]], sides: lod ? 6 : 8, phase: 22.5 * DEG, colFn: (t, u) => vary(mixc(mixc(P.obsidian[0], P.obsidian[1], t * 0.8), P.obsidian[2], 0.5 * Math.max(0, Math.sin(u * 18.8 + t * 9))), rnd, 0.1), capTop: true, capBottom: false });
  if (!lod) {
    // glowing rune cracks in the plinth risers + purple crystal clusters on the middle tier
    for (const [ra, ry, rl] of [[90, 0.72, 2.4], [90, 1.42, 2.0], [40, 0.72, 1.6], [140, 0.72, 1.6]]) {
      const [rx, rz] = pos(6.45, ra);
      addBox(glow, { center: [rx, ry, kz + rz - 0.55], size: [rl, 0.09, 0.12], bevel: 0.02, color: mixc(P.lava, P.lavaHot, 0.45), basis: eulerBasis([0, 90 - ra, 0]) });
    }
    for (let k = 0; k < 6; k += 1) {
      const ca = k * 60 + 18; const [cx, cz] = pos(5.55, ca);
      addCrystal(vcol, { at: [cx, 1.55, kz + cz], dir: vnorm([cx * 0.5, 1, cz * 0.5]), len: 2.4 + (k % 3) * 0.9, r: 0.46, sides: 5, colors: P.crystal, phase: k });
    }
  }
  // main spire (jagged rFn, stronger purple ridge highlights) + glowing fissure veins
  const jag = (p) => (p % 2 ? 0.14 : -0.1);
  addLathe(vcol, {
    x: 0, z: kz, y: 2.2, profile: [[3.3, 0], [2.9, 3.0], [2.5, 6.2], [2.1, 9.6], [1.55, 13.4], [1.0, 16.5], [0.45, 18.8], [0.02, 21.0]],
    sides: 7, phase: 0.3, rFn: jag, colFn: (t, u) => vary(mixc(mixc(P.obsidian[0], P.obsidian[2], 0.2 + 0.65 * t + 0.15 * Math.sin(u * 6.28 * 2 + t * 15)), P.obsidianHi, 0.5 * Math.max(0, Math.sin(u * 6.28 + t * 5))), rnd, 0.1), capTop: false, capBottom: false,
  });
  if (!lod) {
    // ribbed obsidian fins hugging the spire + jagged crown shards + glow fissures up the front
    for (let k = 0; k < 5; k += 1) {
      const a = k * 72 + 28; const [ux, uz] = [Math.cos(a * DEG), Math.sin(a * DEG)];
      const rA = 3.15, rB = 1.75, yA = 2.7, yB = 12.8 + (k % 2) * 1.4;
      addTaper(vcol, { a: [ux * rA, yA, kz + uz * rA], b: [ux * rB * 0.82, yB, kz + uz * rB * 0.82], r0: 0.62, r1: 0.12, sides: 4, phase: k * 0.7, colorFn: (t) => mixc(P.obsidian[1], P.obsidianHi, 0.15 + 0.55 * t) });
      addTaper(glow, { a: [ux * rA * 0.96, 2.9, kz + uz * rA * 0.96], b: [ux * rB * 0.86, yB - 1.2, kz + uz * rB * 0.86], r0: 0.14, r1: 0.03, sides: 4, color: mixc(P.lava, P.lavaHot, 0.4) });
    }
    for (let k = 0; k < 5; k += 1) {
      const a = k * 72 + 12; const [ux, uz] = [Math.cos(a * DEG), Math.sin(a * DEG)];
      addTaper(vcol, { a: [ux * 0.55, 17.6 + (k % 2) * 1.2, kz + uz * 0.55], b: [ux * (1.4 + (k % 3) * 0.5), 21.4 + (k % 2) * 1.6, kz + uz * (1.4 + (k % 3) * 0.5)], r0: 0.46, r1: 0.03, sides: 4, phase: k, colorFn: (t) => mixc(P.obsidian[2], P.obsidianHi, 0.3 + 0.6 * t) });
    }
    for (const [bx, by, blen, byaw] of [[0, 5.0, 4.2, 0], [-0.3, 9.6, 3.6, 8], [0.2, 13.8, 3.0, -6]]) {
      addTaper(glow, { a: [bx - 0.1, by, kz + 2.9 - (by - 5) * 0.045], b: [bx + 0.14, by + blen, kz + 2.55 - (by - 5) * 0.045], r0: 0.24, r1: 0.04, sides: 4, color: mixc(P.lava, P.lavaHot, 0.4 + 0.05 * by), phase: byaw });
    }
  }
  // flanking horn blades (4 big + 4 small)
  for (let k = 0; k < 4; k += 1) {
    const a = k * 90 + 45; const [ox, oz] = pos(3.4, a); const dir = [Math.cos(a * DEG) * 0.36, 1, Math.sin(a * DEG) * 0.36];
    const pts = [[ox, 2.2, kz + oz]]; for (let j = 1; j <= (lod ? 2 : 3); j += 1) pts.push(vadd(pts[j - 1], vmul(vnorm([dir[0], 1 + j * 0.25, dir[2]]), 3.6 - j * 0.5)));
    for (let j = 0; j + 1 < pts.length; j += 1) addTaper(vcol, { a: pts[j], b: pts[j + 1], r0: 1.05 - j * 0.26, r1: 0.8 - j * 0.26, sides: 6, color: vary(mixc(P.obsidian[1], P.obsidianHi, 0.12 * j), rnd, 0.1), capStart: j === 0, capEnd: false });
  }
  // glowing rift core: tall crystal column inside the spire front + slit emissive quads
  addCrystal(glow, { at: [0, 3.0, kz + 2.5], dir: vnorm([0, 1, 0.1]), len: 9.5, r: 1.05, sides: 6, colors: [P.lava, mixc(P.lava, P.lavaHot, 0.45), P.lavaHot, hex('#ffe08a')], phase: 0.3 });
  if (!lod) for (let k = 0; k < 3; k += 1) addCrystal(glow, { at: [(k - 1) * 1.25, 3.0, kz + 3.3 - Math.abs(k - 1) * 0.7], dir: vnorm([(k - 1) * 0.3, 1, 0.3]), len: 4.2 - Math.abs(k - 1) * 1.0, r: 0.42, sides: 5, colors: [P.lava, mixc(P.lava, P.lavaHot, 0.5), P.lavaHot, hex('#ffe08a')], phase: 0.8 });
  // obsidian shards floating around the spire (attached short pillars from the plinth)
  if (!lod) for (let k = 0; k < 8; k += 1) {
    const a = k * 45 + 10; const [sx, sz] = pos(4.9, a); const h = 3.2 + (k % 3) * 1.2;
    addTaper(vcol, { a: [sx, 1.4, kz + sz], b: [sx * 0.86, 1.4 + h, kz + sz * 0.86], r0: 0.55, r1: 0.05, sides: 5, phase: k, color: vary(P.obsidian[2], rnd, 0.12) });
  }

  // 4 chain pillars around the arena (radius 10.4) with iron collars, glow ring, and sagging beaded chains
  const pilA = [42, 138, 222, 318];
  pilA.forEach((a, i) => {
    const [x, z] = pos(10.4, a); const h = 5.8 + (i % 2) * 0.9;
    addLathe(vcol, { x, z, profile: [[1.05, 0], [0.9, 0.5], [0.8, h * 0.6], [0.62, h], [0.3, h + 0.9], [0.02, h + 1.7]], sides: 6, phase: a * DEG, colFn: (t, u) => vary(mixc(mixc(P.obsidian[0], P.obsidian[2], t * 0.75), P.obsidianHi, 0.45 * Math.max(0, Math.sin(u * 6.28 + t * 9))), rnd, 0.1), capTop: false, capBottom: false });
    addRing(vcol, { x, y: h * 0.72, z, R: 0.74, r: 0.13, sides: 8, tube: 4, color: P.ironHi });
    addRing(glow, { x, y: h * 0.72 + 0.24, z, R: 0.7, r: 0.06, sides: 8, tube: 4, color: mixc(P.lava, P.lavaHot, 0.35) });
    addRing(vcol, { x, y: 0.6, z, R: 0.94, r: 0.15, sides: 8, tube: 4, color: P.iron });
    if (!lod) {
      // chain: 2 catenary tubes with faceted link beads from pillar top to two anchor posts nearby
      for (const s of [-1, 1]) {
        const aa = a + s * 28; const [ax, az] = pos(13.6, aa);
        addBox(vcol, { center: [ax, 0.55, az], size: [0.66, 1.1, 0.66], bevel: 0.1, color: P.iron });
        addSpike(vcol, { at: [ax, 1.05, az], dir: [0, 1, 0], len: 0.55, r: 0.26, sides: 5, color: P.ironHi });
        const p0 = [x + Math.cos(a * DEG) * 0.6, h * 0.86, z + Math.sin(a * DEG) * 0.6];
        const p1 = [ax, 1.0, az]; const mid = [(p0[0] + p1[0]) / 2, Math.min(p0[1], p1[1]) - 1.2, (p0[2] + p1[2]) / 2];
        const cp = [p0, vlerp(p0, mid, 0.5), mid, vlerp(mid, p1, 0.5), p1].map((p, idx) => [p[0], idx === 2 ? p[1] + 1.1 : p[1], p[2]]);
        addTube(vcol, { points: cp, radii: 0.13, sides: 5, color: vary(P.iron, rnd, 0.1), colorFn: (l) => vary(l % 2 ? P.ironHi : P.iron, rnd, 0.12) });
        // link beads along the catenary (diamond crystals in iron tones)
        for (let k = 1; k < 10; k += 1) {
          const t = k / 10; const u = 1 - t;
          const q = [0, 1, 2].map((d) => u * u * cp[0][d] + 2 * u * t * cp[2][d] + t * t * cp[4][d]);
          const q2 = [0, 1, 2].map((d) => (1 - (t + 0.01)) ** 2 * cp[0][d] + 2 * (1 - (t + 0.01)) * (t + 0.01) * cp[2][d] + (t + 0.01) ** 2 * cp[4][d]);
          const tan = vnorm(vsub(q2, q));
          addCrystal(vcol, { at: vsub(q, vmul(tan, 0.22)), dir: tan, len: 0.44, r: 0.17, sides: 4, taper: 0.5, colors: k % 2 ? [P.iron, P.iron, P.ironHi, P.ironHi] : [P.iron, P.ironHi, mixc(P.ironHi, P.obsidianHi, 0.4), P.obsidianHi], phase: k * 0.4 });
        }
      }
    }
  });

  // bone rib arches flanking the approach inside the gate (3 pairs, radius ~8.5)
  if (!lod) for (let k = 0; k < 3; k += 1) {
    const zz = 9.6 - k * 2.7; const w = 4.6 + k * 0.5; const h = 5.0 + k * 0.4;
    for (const s of [-1, 1]) {
      const pts = [[s * w, 0.3, zz], [s * w * 0.94, h * 0.55, zz], [s * w * 0.62, h * 0.92, zz], [s * w * 0.1, h, zz]];
      for (let j = 0; j + 1 < pts.length; j += 1) addTaper(vcol, { a: pts[j], b: pts[j + 1], r0: 0.34 - j * 0.06, r1: 0.28 - j * 0.06, sides: 6, color: vary(mixc(P.bone, P.boneDark, j * 0.22), rnd, 0.08), capStart: j === 0, capEnd: j === 0 });
    }
  }

  // stalagmite shards + boulders inside the rim, ash piles, skull pile
  const shardA = [[128, 9.0, 3.4], [156, 8.6, 2.6], [204, 9.2, 3.8], [232, 8.4, 2.4], [258, 9.6, 4.4], [286, 8.8, 3.0], [312, 9.2, 3.6], [342, 8.4, 2.4], [18, 9.0, 3.2], [48, 8.8, 2.6]];
  for (const [a, r, h] of shardA) {
    if (lod && Math.round(a) % 2 === 0) continue;
    const [x, z] = pos(r, a);
    addTaper(vcol, { a: [x, 0.3, z], b: [x + (hash3(a, 1, 1) - 0.5) * 0.8, 0.3 + h, z + (hash3(a, 2, 2) - 0.5) * 0.8], r0: 0.85, r1: 0.04, sides: 5, phase: a, color: vary(P.obsidian[2], rnd, 0.12) });
  }
  if (!lod) for (let i = 0; i < 9; i += 1) {
    const a = 118 + i * 31; const [x, z] = pos(13.8 + (i % 2) * 0.8, a);
    addRock(vcol, rnd, { x, z, y: 0.3, rx: 0.9 + rnd() * 0.5, ry: 0.7, rz: 0.8, color: vary(P.obsidian[i % 3], rnd, 0.15), seg: 6, rings: 3 });
  }
  // bone / skull pile near the keep stairs
  for (let i = 0; i < (lod ? 4 : 9); i += 1) {
    const a = 240 + i * 12; const [x, z] = pos(6.4 + (i % 3) * 0.3, a);
    addBlob(vcol, { center: [x, 0.55 + (i % 2) * 0.32, kz * 0 + z - 2.0], radii: [0.28, 0.3, 0.32], seg: 6, rings: 3, color: vary(i % 3 === 0 ? P.bone : P.boneDark, rnd, 0.1), rot: [rnd() * 20, rnd() * 360, 0] });
  }

  const colliders = ringColliders(R + 1.5, 14, 5.5, 4.6, [[GATE, 15]], [
    { center: [-5.9, 6.5, R + 2.2], size: [4.6, 13.0, 4.6], label: 'gate_pillar_l' },
    { center: [5.9, 6.5, R + 2.2], size: [4.6, 13.0, 4.6], label: 'gate_pillar_r' },
    { center: [0, 5.5, kz], size: [10.4, 11.0, 10.4], label: 'rift_keep' },
    ...pilA.map((a) => { const [x, z] = pos(10.4, a); return { center: [x, 3.0, z], size: [1.8, 6.0, 1.8], label: 'chain_pillar' }; }),
    { center: [0, 0.6, 0], size: [4.4, 1.2, 4.4], label: 'centre' },
  ]);
  return { vcol, glow, colliders };
}

// ════════════════════════════════════════════════════════════════════════════════════════════════
const DEFS = {
  easy: {
    id: 'lair_easy', rootName: 'LairEasy', kind: 'boss_lair', name: 'Mossy Den Ring (easy lair)', build: buildLairEasy, budget: 15000, lodDist: 70,
    meta: { difficulty_tag: 'easy', region_tag: 'SUNLIT_WILDS', boss_slot: 'HIVE_LORD', gate_direction: '+Z', footprint: { width: 29.0, depth: 29.0, note: 'earthen berm + menhir ring, radius ~13.5 m' }, silhouette_note: 'low mossy ring of mounds and menhirs around a bonfire; reads as a modest den from the air' },
  },
  hard: {
    id: 'lair_hard', rootName: 'LairHard', kind: 'boss_lair', name: 'Spiked Basalt Arena (hard lair)', build: buildLairHard, budget: 30000, lodDist: 90,
    meta: { difficulty_tag: 'hard', region_tag: 'BASALT_CANYONS', boss_slot: 'ASHEN_COLOSSUS', gate_direction: '+Z', footprint: { width: 36.0, depth: 36.0, note: 'walled arena radius ~14.5 m + twin gate towers' }, silhouette_note: 'two-tier crenellated stone ring with 8 spiked pylons and twin 11 m gate towers; warm brazier glow' },
  },
  deadly: {
    id: 'lair_deadly', rootName: 'LairDeadly', kind: 'boss_lair', name: 'Ashen Crater Fortress (deadly lair)', build: buildLairDeadly, budget: 60000, lodDist: 120,
    meta: { difficulty_tag: 'deadly', region_tag: 'ASH_RIFT', boss_slot: 'RIFT_ARCHON', gate_direction: '+Z', footprint: { width: 48.0, depth: 48.0, note: 'jagged crater rim radius ~21 m, 22 m keep at the rear' }, silhouette_note: 'crown of 9–22 m leaning obsidian teeth, horned gate pillars and a 21 m throne spire with a glowing rift crystal; lava fissures' },
  },
};

export async function run(which = 'all') {
  const out = [];
  for (const [key, d] of Object.entries(DEFS)) {
    if (which !== 'all' && which !== key) continue;
    const r = await emitAsset({ ...d, generator: `aether f2-world-b build_lairs (${key})` });
    out.push(r); reportRow(r, d.budget);
  }
  return out;
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  const which = process.argv[2] || 'all';
  run(which).catch((e) => { console.error(e); process.exit(1); });
}
