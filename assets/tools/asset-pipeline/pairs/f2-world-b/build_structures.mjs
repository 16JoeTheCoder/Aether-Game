// build_structures.mjs — bridges (stone arch, timber/rope) and a well.
//   bridge_stone_arch   22 m span along Z, 4.4 m walkable deck, stepped box colliders (max step 0.43 m < 0.45 step-up)
//   bridge_timber_rope  19 m span along Z, 3.2 m plank deck with sag, rope rails, 2 trestle towers
//   well                stone ring, timber frame, pitched shingle roof, winch + bucket
// Usage: node assets/tools/asset-pipeline/pairs/f2-world-b/build_structures.mjs [stone|timber|well|all]
// Qwen: edit PAL_STRUCT + the build* functions; keep collider lists and emitAsset call.
import {
  ColourMesh, LOD, hex, mixc, scalec, addBox, addBeam, addBlob, addSpike, addCrystal, addTube, addPoly, meshBounds,
  rng, hash3, DEG, eulerBasis, applyBasis, vadd, vsub, vmul, vcross, vnorm, vlen, vlerp, clamp01, smooth, vary,
  addLathe, addRing, addTaper, addRock, addBanner, addBrazier, addCrate, emitAsset, reportRow,
} from './lib_world.mjs';

export const PAL_STRUCT = {
  stone: {
    block: ['#9a9486', '#8a8476', '#aaa494', '#7d786c'], blockMoss: '#6f8444', blockDark: '#57534a', keystone: '#c2bca8',
    deck: ['#8f8a7e', '#7f7a6f', '#9b968a'], post: '#a39d8d', postCap: '#c7c1ad', moss: '#6f8f45', iron: '#3d3e45', puddle: '#3c4c58',
  },
  timber: {
    plank: ['#8a6238', '#7a5530', '#9a7044', '#6e4c2b'], beam: '#5a3e24', beamDark: '#3f2b19', tower: '#6b4a2a', rope: '#c2a36a', ropeDark: '#917448',
    stone: ['#8a8578', '#757065'], moss: '#6c8a42', iron: '#3a3b42', grass: '#6f9345',
  },
  well: {
    stone: ['#9a9486', '#858072', '#a8a292', '#767165'], stoneDark: '#57534a', wood: ['#7a5530', '#8a6238', '#654627'], beam: '#4c3520',
    roof: ['#7a4a34', '#8a5840', '#6a3f2d', '#96634a'], roofDark: '#4a2c20', rope: '#c2a36a', ropeDark: '#917448', iron: '#3d3e45', water: '#2a4658', waterHi: '#3d6a80',
    bucket: '#8a6238', bucketBand: '#4a4b52', moss: '#6f8f45', latch: '#b8893c',
  },
};
const P = Object.fromEntries(Object.entries(PAL_STRUCT).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).map(([n, x]) => [n, Array.isArray(x) ? x.map((h) => hex(h)) : hex(x)]))]));
const pos = (R, aDeg) => [R * Math.cos(aDeg * DEG), R * Math.sin(aDeg * DEG)];

/** Annulus (flat ring) facing +Y: outer radius Ro, inner Ri at height y. */
function addAnnulus(mesh, { x = 0, y = 0, z = 0, Ro, Ri, sides = 8, phase = 0, colFn }) {
  for (let i = 0; i < sides; i += 1) {
    const a0 = phase + (i / sides) * Math.PI * 2, a1 = phase + ((i + 1) / sides) * Math.PI * 2;
    const o0 = [x + Math.cos(a0) * Ro, y, z + Math.sin(a0) * Ro], o1 = [x + Math.cos(a1) * Ro, y, z + Math.sin(a1) * Ro];
    const i0 = [x + Math.cos(a0) * Ri, y, z + Math.sin(a0) * Ri], i1 = [x + Math.cos(a1) * Ri, y, z + Math.sin(a1) * Ri];
    // upward normal = cross(e1, e2); order o0, i0, i1, o1
    const c = colFn ? colFn(i % sides, 0) : hex('#999999'); const c2 = colFn ? colFn(i % sides, 1) : c;
    mesh.tri(o0, i0, i1, c); mesh.tri(o0, i1, o1, c2);
  }
}

// ════════════════════════════════════════════════════════════════════════════════════════════════
// STONE ARCH BRIDGE — span along Z (z -11..+11), walkable deck top deckY(z), rise 2.4 m
// ════════════════════════════════════════════════════════════════════════════════════════════════
export const STONE_ARCH = (() => {
  const halfSpan = 11.0, rise = 2.4, baseY = 0.55, deckHalfW = 2.15, nSeg = 16;
  const deckY = (z) => baseY + rise * Math.cos((Math.PI * z) / (2 * halfSpan + 2));
  const segZ = (i) => -halfSpan + ((i + 0.5) / nSeg) * (2 * halfSpan);
  return { halfSpan, rise, baseY, deckHalfW, nSeg, deckY, segZ };
})();

export function buildBridgeStone(lod) {
  const p = P.stone; const rnd = rng(5101);
  const vcol = new ColourMesh(); const glow = new ColourMesh();
  const { halfSpan, deckHalfW, nSeg, deckY, segZ } = STONE_ARCH;
  const segLen = (2 * halfSpan) / nSeg;

  // deck slabs (horizontal, bevelled) — alternated stone, slight jitter
  for (let i = 0; i < nSeg; i += 1) {
    const z = segZ(i); const top = deckY(z);
    const col = vary(p.deck[i % 3], rnd, 0.06);
    addBox(vcol, { center: [0, top - 0.21, z], size: [deckHalfW * 2 + 0.36, 0.42, segLen + 0.06], bevel: 0.07, color: (f) => (f.axis === 0 && Math.abs(f.s) === 1 ? p.block[(i + 1) % 4] : f.axis === 1 && f.s === 1 ? mixc(col, p.deck[(i + 1) % 3], 0.3) : col) });
    // deck edge kerb stones
    for (const s of [-1, 1]) addBox(vcol, { center: [s * (deckHalfW + 0.1), top - 0.05, z], size: [0.34, 0.34, segLen - 0.04], bevel: 0.05, color: vary(p.block[i % 4], rnd, 0.08) });
  }

  // side spandrel walls + parapets at x = ±2.12
  for (const s of [-1, 1]) {
    const px = s * (deckHalfW - 0.02);
    for (let i = 0; i < nSeg; i += 1) {
      const z = segZ(i); const top = deckY(z);
      // spandrel wall from arch soffit up to deck top (hides gap from side)
      const soffit = Math.max(0.05, top - 1.65);
      const wallH = top - soffit + 0.25;
      if (!lod || i % 2 === 0) addBox(vcol, { center: [s * 1.86, soffit + wallH / 2 - 0.08, z], size: [0.46, wallH, segLen + 0.05], bevel: 0.06, color: vary(p.block[(i + s + 4) % 4], rnd, 0.08) });
      // parapet body
      addBox(vcol, { center: [px, top + 0.46, z], size: [0.44, 0.92, segLen + 0.04], bevel: 0.07, color: (f) => (f.axis === 1 && f.s === 1 ? vary(p.postCap, rnd, 0.05) : vary(p.post[i % 2], rnd, 0.06)) });
      // posts every 2nd segment + end piers
      if (i % 2 === 0) {
        const postH = 1.32;
        addBox(vcol, { center: [px, top + postH / 2 + 0.1, z], size: [0.66, postH, 0.66], bevel: 0.08, color: vary(p.block[(i + 2) % 4], rnd, 0.06) });
        addBox(vcol, { center: [px, top + postH + 0.2, z], size: [0.84, 0.2, 0.84], bevel: 0.06, color: p.postCap });
        addBlob(vcol, { center: [px, top + postH + 0.46, z], radii: [0.24, 0.22, 0.24], seg: lod ? 5 : 7, rings: lod ? 3 : 4, color: mixc(p.postCap, p.moss, 0.25) });
      }
    }
    // end piers (large stone newel posts) at z = ±(halfSpan + 0.35)
    for (const e of [-1, 1]) {
      const ez = e * (halfSpan + 0.2);
      addBox(vcol, { center: [s * 2.24, 0.85, ez], size: [1.15, 1.7, 1.15], bevel: 0.12, color: vary(p.block[(e + 2) % 4], rnd, 0.07) });
      addBox(vcol, { center: [s * 2.24, 1.84, ez], size: [1.38, 0.28, 1.38], bevel: 0.09, color: p.postCap });
      addBox(vcol, { center: [s * 2.24, 2.16, ez], size: [1.02, 0.36, 1.02], bevel: 0.1, color: vary(p.block[1], rnd, 0.06) });
      if (!lod) {
        addBox(vcol, { center: [s * 2.24, 2.46, ez], size: [0.72, 0.24, 0.72], bevel: 0.08, color: p.postCap });
        addBlob(vcol, { center: [s * 2.24, 2.74, ez], radii: [0.27, 0.24, 0.27], seg: 8, rings: 4, color: mixc(p.postCap, p.moss, 0.3) });
      }
    }
  }

  // voussoir arch ring on both faces: 15 wedge blocks along the curve under the deck
  if (!lod) {
    const nV = 15;
    for (const s of [-1, 1]) {
      for (let k = 0; k < nV; k += 1) {
        const t = (k / (nV - 1)) * 2 - 1; const z = t * (halfSpan - 0.9); const yc = deckY(z) - 0.42 - 0.62;
        const slope = Math.atan2(deckY(z + 0.2) - deckY(z - 0.2), 0.4) * (180 / Math.PI);
        const len = 1.34; const isKey = k === Math.floor(nV / 2);
        addBox(vcol, { center: [s * 2.12, yc, z], size: [0.32, isKey ? 0.92 : 0.7, len], bevel: 0.06, color: isKey ? p.keystone : vary(p.block[(k + (s > 0 ? 1 : 0)) % 4], rnd, 0.08), basis: eulerBasis([slope, 0, 0]) });
      }
      // keystone boss medallion
      addBox(vcol, { center: [s * 2.34, deckY(0) - 1.04, 0], size: [0.3, 0.86, 0.76], bevel: 0.09, color: p.keystone });
      addBlob(vcol, { center: [s * 2.52, deckY(0) - 1.04, 0], radii: [0.14, 0.3, 0.3], seg: 6, rings: 3, color: mixc(p.keystone, p.blockDark, 0.25) });
    }
  }

  // abutments at both ends + wing walls (ramps meet the banks)
  for (const e of [-1, 1]) {
    const az = e * (halfSpan + 0.9);
    addBox(vcol, { center: [0, 0.8, az], size: [5.4, 1.6, 3.0], bevel: 0.12, color: (f) => (f.axis === 1 && f.s === 1 ? p.deck[1] : vary(p.block[2], rnd, 0.06)) });
    for (const s of [-1, 1]) {
      addBox(vcol, { center: [s * 2.62, 0.55, az], size: [0.8, 1.1, 3.4], bevel: 0.1, color: vary(p.block[3], rnd, 0.08) });
      if (!lod) addRock(vcol, rnd, { x: s * 3.3, z: az + e * 0.6, rx: 0.7, ry: 0.5, rz: 0.8, color: vary(p.block[1], rnd, 0.1), seg: 6, rings: 3 });
    }
    // moss patches on abutment top
    if (!lod) for (let k = -1; k <= 1; k += 1) addBlob(vcol, { center: [k * 1.6, 1.62, az - e * 0.4], radii: [0.7, 0.07, 0.5], seg: 6, rings: 3, color: vary(p.moss, rnd, 0.1) });
  }
  // central cutwater pier under the arch apex shoulders (decorative, keeps the underside open)
  for (const e of [-1, 1]) {
    const pz = e * 5.2; const h = Math.max(0.2, deckY(pz) - 0.42 - 1.3);
    addBox(vcol, { center: [0, h / 2, pz], size: [3.9, h, 1.7], bevel: 0.1, color: vary(p.block[1], rnd, 0.06) });
    addBox(vcol, { center: [0, h + 0.08, pz], size: [4.4, 0.22, 2.1], bevel: 0.07, color: p.block[2] });
  }
  // hanging moss / rubble stones at waterline
  if (!lod) for (let i = 0; i < 9; i += 1) {
    const e = i % 2 ? 1 : -1; const x = (hash3(i, 1, 2) - 0.5) * 7.5; const z = e * (halfSpan + 2.2 + hash3(i, 3, 4) * 1.6);
    addRock(vcol, rnd, { x, z, rx: 0.45 + rnd() * 0.4, ry: 0.32, rz: 0.4, color: vary(p.block[i % 4], rnd, 0.1), seg: 6, rings: 3 });
  }

  // COLLIDERS: 15 stepped deck boxes (max rise 0.43 m per step) + 4 end blocks
  const colliders = [];
  for (let i = 0; i < nSeg - 1; i += 1) {
    const z = (segZ(i) + segZ(i + 1)) / 2; const top = deckY(z);
    colliders.push({ center: [0, top - 0.21, +z.toFixed(3)], size: [deckHalfW * 2 + 0.3, 0.42, segLen + 0.08], label: `deck_${i}` });
  }
  for (const e of [-1, 1]) {
    colliders.push({ center: [0, 0.8, e * (halfSpan + 0.9)], size: [5.4, 1.6, 3.0], label: 'abutment' });
    for (const s of [-1, 1]) colliders.push({ center: [s * 2.24, 1.25, e * (halfSpan + 0.2)], size: [1.3, 2.5, 1.3], label: 'end_pier' });
  }
  return { vcol, glow, colliders, colliderNote: 'deck steps are 0.43 m max (player step-up 0.45 m); deck is walkable end to end' };
}

// ════════════════════════════════════════════════════════════════════════════════════════════════
// TIMBER / ROPE BRIDGE — span along Z (z -9.5..+9.5), 3.2 m planks, sag 0.26 m, trestle towers
// ════════════════════════════════════════════════════════════════════════════════════════════════
export const TIMBER_BRIDGE = (() => {
  const halfSpan = 9.5, deckHalfW = 1.6, sag = 0.28, endY = 0.62;
  const deckY = (z) => endY - sag * (1 - Math.min(1, Math.abs(z) / halfSpan) ** 2);
  return { halfSpan, deckHalfW, sag, endY, deckY };
})();

export function buildBridgeTimber(lod) {
  const p = P.timber; const rnd = rng(5202);
  const vcol = new ColourMesh(); const glow = new ColourMesh();
  const { halfSpan, deckHalfW, deckY } = TIMBER_BRIDGE;
  const nPlanks = lod ? 10 : 21; const segP = (2 * halfSpan) / nPlanks;
  // deck planks (slight yaw jitter, alternating timber tones, gaps show dark stringers)
  for (let i = 0; i < nPlanks; i += 1) {
    const z = -halfSpan + (i + 0.5) * segP; const y = deckY(z) - 0.06;
    const yaw = (hash3(i, 1, 1) - 0.5) * 5; const len = 3.24 + (hash3(i, 2, 3) - 0.5) * 0.16;
    addBox(vcol, { center: [(hash3(i, 3, 5) - 1) * 0.06, y, z], size: [len, 0.12, segP - 0.045], bevel: 0.03, color: (f) => (f.axis === 1 && f.s === 1 ? vary(p.plank[i % 4], rnd, 0.07) : vary(p.plank[(i + 1) % 4], rnd, 0.08)), basis: eulerBasis([0, yaw, 0]) });
    // plank nails / end battens
    if (!lod && i % 3 === 0) for (const s of [-1, 1]) addBox(vcol, { center: [s * 1.28, y + 0.075, z], size: [0.2, 0.05, 0.14], bevel: 0.015, color: p.iron, basis: eulerBasis([0, yaw, 0]) });
  }
  // 2 longitudinal stringers under the planks (3 sagging segments each) + cross joists
  for (const s of [-1, 1]) {
    for (let k = 0; k < (lod ? 1 : 3); k += 1) {
      const z0 = -halfSpan + (k / 3) * 2 * halfSpan, z1 = -halfSpan + ((k + 1) / 3) * 2 * halfSpan;
      addBeam(vcol, { from: [s * 1.15, deckY(z0) - 0.2, z0], to: [s * 1.15, deckY(z1) - 0.2, z1], width: 0.22, height: 0.26, bevel: 0.04, color: vary(p.beam, rnd, 0.06) });
    }
  }
  if (!lod) for (let i = 1; i < 9; i += 1) {
    const z = -halfSpan + (i / 9) * 2 * halfSpan;
    addBox(vcol, { center: [0, deckY(z) - 0.19, z], size: [3.1, 0.14, 0.16], bevel: 0.025, color: vary(p.beamDark, rnd, 0.08) });
  }
  // trestle towers at both ends: 2 posts + cap beam + diagonal braces + stone footings + flag
  for (const e of [-1, 1]) {
    const tz = e * (halfSpan + 0.15);
    for (const s of [-1, 1]) {
      addBox(vcol, { center: [s * 1.78, 1.72, tz], size: [0.3, 3.6, 0.3], bevel: 0.05, color: vary(p.tower, rnd, 0.06) });
      addBox(vcol, { center: [s * 1.78, 0.2, tz], size: [0.72, 0.4, 0.72], bevel: 0.08, color: vary(p.stone[s > 0 ? 0 : 1], rnd, 0.07) });
      addBox(vcol, { center: [s * 1.78, 3.62, tz], size: [0.42, 0.18, 0.42], bevel: 0.04, color: p.beamDark });
      if (!lod) {
        // knee braces to deck
        addBeam(vcol, { from: [s * 1.78, 2.2, tz], to: [s * 1.25, deckY(e * halfSpan) - 0.1, e * (halfSpan - 0.55)], width: 0.15, height: 0.17, bevel: 0.03, color: p.beam });
        addBeam(vcol, { from: [s * 1.78, 3.35, tz], to: [s * 1.78, 3.35, e * (halfSpan - 1.3)], width: 0.15, height: 0.15, bevel: 0.03, color: p.beam });
      }
    }
    addBox(vcol, { center: [0, 3.52, tz], size: [4.3, 0.3, 0.32], bevel: 0.06, color: vary(p.tower, rnd, 0.05) });
    addBox(vcol, { center: [0, 0.42, tz], size: [3.2, 0.2, 0.5], bevel: 0.05, color: vary(p.beam, rnd, 0.06) });
    // cross brace X
    if (!lod) {
      addBeam(vcol, { from: [-1.78, 0.7, tz], to: [1.78, 3.2, tz], width: 0.14, height: 0.12, bevel: 0.025, color: p.beamDark });
      addBeam(vcol, { from: [1.78, 0.7, tz], to: [-1.78, 3.2, tz], width: 0.14, height: 0.12, bevel: 0.025, color: p.beamDark });
    }
    // pennant on outer side
    if (!lod) {
      addBox(vcol, { center: [0, 4.35, tz], size: [0.1, 1.7, 0.1], bevel: 0.02, color: p.beamDark });
      for (let k = 0; k < 3; k += 1) {
        const x0 = 0.05, x1 = 0.85 - k * 0.12, y0 = 5.05 - k * 0.28, y1 = y0 - 0.33;
        const pen = vary(mixc(p.rope, p.moss, 0.35 + 0.15 * k), rnd, 0.08);
        vcol.quad([x0, y0, tz], [x1, y0 - 0.05, tz + 0.05], [x1, y1 - 0.05, tz + 0.05], [x0, y1, tz], pen);
        vcol.quad([x1, y0 - 0.05, tz + 0.05], [x0, y0, tz], [x0, y1, tz], [x1, y1 - 0.05, tz + 0.05], scalec(pen, 0.8));
      }
    }
  }
  // rope handrails: 2 heights per side, sagging catenary tubes, + vertical hangers + end lashings
  const ropeHeights = [1.08, 0.62];
  for (const s of [-1, 1]) {
    for (const [ri, rh] of ropeHeights.entries()) {
      const pts = [];
      const nPts = lod ? 5 : 9;
      for (let k = 0; k <= nPts; k += 1) {
        const z = -halfSpan - 0.15 + (k / nPts) * (2 * halfSpan + 0.3);
        const sagR = (1 - Math.min(1, Math.abs(z) / (halfSpan + 0.15)) ** 2);
        const towerLift = (Math.abs(z) > halfSpan - 0.2) ? 0.85 : 0;
        pts.push([s * 1.8, deckY(Math.max(-halfSpan, Math.min(halfSpan, z))) + rh + 0.28 * sagR + towerLift * (rh > 0.9 ? 1.0 : 0.45), z]);
      }
      addTube(vcol, { points: pts, radii: rh > 0.9 ? 0.062 : 0.05, sides: 5, color: vary(p.rope, rnd, 0.06), colorFn: (l, i) => vary(i % 2 ? p.rope : p.ropeDark, rnd, 0.08), cap: true });
      // hangers
      if (!lod && rh > 0.9) for (let k = 1; k < nPts; k += 1) {
        const pt = pts[k]; const dz = pt[2]; const dy0 = deckY(dz) + 0.05;
        addTube(vcol, { points: [[pt[0], dy0, dz], [pt[0] * 1.0, pt[1], dz]], radii: 0.026, sides: 4, color: vary(p.ropeDark, rnd, 0.1), cap: false });
      }
    }
  }
  if (!lod) for (const e of [-1, 1]) for (const s of [-1, 1]) {
    // rope coils / lashings on tower posts
    addRing(vcol, { x: s * 1.78, y: 1.25, z: e * (halfSpan + 0.15), R: 0.2, r: 0.055, sides: 6, tube: 4, color: p.rope });
    addRing(vcol, { x: s * 1.78, y: 1.42, z: e * (halfSpan + 0.15), R: 0.2, r: 0.055, sides: 6, tube: 4, color: p.ropeDark });
  }
  // grassy bank stones at both landings
  for (const e of [-1, 1]) for (let k = 0; k < (lod ? 2 : 4); k += 1) {
    const x = (hash3(k, e + 3, 1) - 0.5) * 4.6; const z = e * (halfSpan + 0.9 + hash3(k, 2, e + 5) * 1.2);
    addRock(vcol, rnd, { x, z, rx: 0.55 + hash3(k, 4, 1) * 0.45, ry: 0.34, rz: 0.5, color: vary(k % 2 ? p.stone[k % 2] : p.grass, rnd, 0.08), seg: 6, rings: 3 });
  }

  // COLLIDERS: 8 deck boxes (flat-ish, top follows sag within 7 cm) + 4 tower footings
  const colliders = [];
  for (let i = 0; i < 8; i += 1) {
    const z0 = -halfSpan + (i / 8) * 2 * halfSpan, z1 = -halfSpan + ((i + 1) / 8) * 2 * halfSpan; const zc = (z0 + z1) / 2;
    const top = Math.max(deckY(z0), deckY(z1)) - 0.02; const len = (z1 - z0) + 0.14;
    colliders.push({ center: [0, +(top - 0.15).toFixed(3), +zc.toFixed(3)], size: [deckHalfW * 2 + 0.25, 0.3, +len.toFixed(3)], label: `deck_${i}` });
  }
  for (const e of [-1, 1]) for (const s of [-1, 1]) colliders.push({ center: [s * 1.78, 1.85, e * (halfSpan + 0.15)], size: [0.5, 3.7, 0.5], label: 'tower_post' });
  return { vcol, glow, colliders, colliderNote: 'flat deck colliders follow the 0.28 m sag; rope rails are non-colliding' };
}

// ════════════════════════════════════════════════════════════════════════════════════════════════
// WELL — stone ring, two posts + cross beam, winch + bucket, pitched shingle roof
// ════════════════════════════════════════════════════════════════════════════════════════════════
export function buildWell(lod) {
  const p = P.well; const rnd = rng(5303);
  const vcol = new ColourMesh(); const glow = new ColourMesh();
  const sides = 8, phase = Math.PI / 8;
  // outer stone ring (8 facets = 8 big stone courses, 2 bands)
  addLathe(vcol, {
    profile: [[1.38, 0], [1.46, 0.3], [1.4, 0.62], [1.5, 0.92], [1.5, 1.02]], sides,
    phase, colFn: (t, u) => vary(p.stone[Math.floor(u * sides + t * 1.4) % 4], rnd, 0.07), capTop: false, capBottom: false,
  });
  // top rim annulus (outward 1.5 → 0.98) + inner lip ring
  addAnnulus(vcol, { y: 1.02, Ro: 1.5, Ri: 0.98, sides, phase, colFn: (i, k) => vary(p.stone[(i + k) % 4], rnd, 0.07) });
  // rim cap stones (8 blocks)
  for (let i = 0; i < sides; i += 1) {
    const a = (i + 0.5) / sides * 360; const [x, z] = pos(1.26, a);
    addBox(vcol, { center: [x, 1.09, z], size: [0.62, 0.16, 1.06], bevel: 0.05, color: vary(p.stone[(i + 2) % 4], rnd, 0.06), basis: eulerBasis([0, 90 - a, 0]) });
  }
  // inner shaft wall (faces inward: build reversed) + water disc
  if (!lod) {
    for (let i = 0; i < sides; i += 1) {
      const a0 = phase + (i / sides) * Math.PI * 2, a1 = phase + ((i + 1) / sides) * Math.PI * 2;
      const r = 0.97; const p0 = [Math.cos(a0) * r, 0.15, Math.sin(a0) * r], p1 = [Math.cos(a1) * r, 0.15, Math.sin(a1) * r];
      const p2 = [Math.cos(a1) * r, 1.0, Math.sin(a1) * r], p3 = [Math.cos(a0) * r, 1.0, Math.sin(a0) * r];
      vcol.quad(p0, p1, p2, p3, vary(p.stoneDark, rnd, 0.1));
    }
  }
  addLathe(vcol, { x: 0, z: 0, profile: [[0.96, 0.5], [0.7, 0.52], [0.0, 0.54]], sides: lod ? 6 : 10, colFn: (t) => mixc(p.water, p.waterHi, 0.15 + 0.35 * (1 - t)), capTop: false, capBottom: false });
  // moss clumps on outer base + 6 paving slabs
  if (!lod) for (let i = 0; i < 5; i += 1) {
    const a = i * 71 + 20; const [x, z] = pos(1.5, a);
    addBlob(vcol, { center: [x, 0.22 + (i % 2) * 0.34, z], radii: [0.26, 0.16, 0.3], seg: 6, rings: 3, color: vary(p.moss, rnd, 0.1) });
  }
  for (let i = 0; i < 7; i += 1) {
    if (lod && i % 2 === 1) continue;
    const a = i * 51.4 + 12; const [x, z] = pos(2.15, a);
    addBox(vcol, { center: [x, 0.05, z], size: [1.05, 0.1, 0.82 + 0.15 * hash3(i, 1, 2)], bevel: 0.04, color: vary(p.stone[(i + 1) % 4], rnd, 0.08), basis: eulerBasis([0, -a + 18, 0]) });
  }
  // timber posts at x = ±1.62 (with stone footings), tie beam, rake braces
  for (const s of [-1, 1]) {
    addBox(vcol, { center: [s * 1.62, 0.16, 0], size: [0.62, 0.32, 0.62], bevel: 0.07, color: vary(p.stone[1], rnd, 0.06) });
    addBox(vcol, { center: [s * 1.62, 1.68, 0], size: [0.24, 2.75, 0.24], bevel: 0.045, color: vary(p.wood[s > 0 ? 0 : 2], rnd, 0.06) });
    if (!lod) {
      addBeam(vcol, { from: [s * 1.62, 2.3, 0.34], to: [s * 1.5, 2.95, 1.0], width: 0.12, height: 0.12, bevel: 0.03, color: p.beam });
      addBeam(vcol, { from: [s * 1.62, 2.3, -0.34], to: [s * 1.5, 2.95, -1.0], width: 0.12, height: 0.12, bevel: 0.03, color: p.beam });
      addBox(vcol, { center: [s * 1.62, 2.62, 0], size: [0.34, 0.2, 0.34], bevel: 0.04, color: p.beam });
    }
  }
  // top tie beam + ridge beam
  addBox(vcol, { center: [0, 3.0, 0], size: [4.05, 0.24, 0.26], bevel: 0.05, color: vary(p.beam, rnd, 0.05) });
  addBox(vcol, { center: [0, 3.98, 0], size: [4.5, 0.2, 0.2], bevel: 0.04, color: vary(p.beam, rnd, 0.05) });
  // pitched shingle roof: 2 slopes, eave y 2.92 at |x| 2.2, ridge y 4.0; spans z -1.55..1.55
  if (!lod) {
    for (const s of [-1, 1]) {
      const ang = Math.atan2(4.0 - 2.92, 2.2) / DEG; // ~26°
      const cx = s * 1.1, cy = 3.46;
      addBox(vcol, { center: [cx, cy, 0], size: [2.86, 0.1, 3.3], bevel: 0.03, color: p.roofDark, basis: eulerBasis([0, 0, -s * ang]) });
      // shingle rows (5 rows × 6 shingles) — staggered, 3 tones
      for (let r = 0; r < 5; r += 1) {
        for (let c = 0; c < 6; c += 1) {
          const u = (r + 0.5) / 5; const z = -1.4 + (c + 0.5 + (r % 2 ? 0.25 : 0)) * (2.8 / 6);
          const lx = (u - 0.5) * 2.78; const ly = 0.085;
          const q = applyBasis(eulerBasis([0, 0, -s * ang]), [lx, ly, 0]);
          addBox(vcol, { center: [cx + q[0] + s * 0.02, cy + q[1] + 0.006 * r, z], size: [0.62, 0.07, 0.5], bevel: 0.025, color: vary(p.roof[(r + c + (s > 0 ? 1 : 0)) % 4], rnd, 0.09), basis: eulerBasis([0, 0, -s * ang]) });
        }
      }
      // bargeboards + eave fascia
      for (const e of [-1, 1]) addBeam(vcol, { from: [s * 2.24, 2.94, e * 1.58], to: [0.02, 4.0, e * 1.58], width: 0.1, height: 0.2, bevel: 0.025, color: p.beam });
      addBeam(vcol, { from: [s * 2.24, 2.93, -1.6], to: [s * 2.24, 2.93, 1.6], width: 0.1, height: 0.22, bevel: 0.025, color: p.beam });
    }
    // ridge cap
    addBox(vcol, { center: [0, 4.06, 0], size: [0.3, 0.16, 3.5], bevel: 0.05, color: p.roofDark });
    for (const e of [-1, 1]) addBox(vcol, { center: [0, 4.14, e * 1.68], size: [0.42, 0.26, 0.2], bevel: 0.05, color: vary(p.beam, rnd, 0.05) });
  } else {
    for (const s of [-1, 1]) addBox(vcol, { center: [s * 1.1, 3.46, 0], size: [2.86, 0.12, 3.3], bevel: 0, color: p.roofDark, basis: eulerBasis([0, 0, -s * 26.1]) });
  }
  // winch: axle (lathe rotated → build as tube along X), crank handle, rope, bucket
  const axlePts = [[-1.72, 2.15, 0], [-1.0, 2.15, 0], [1.0, 2.15, 0], [1.72, 2.15, 0]];
  addTube(vcol, { points: axlePts, radii: [0.07, 0.1, 0.13, 0.09], sides: 8, color: vary(p.wood[1], rnd, 0.06), colorFn: (l) => vary(l === 1 ? p.beam : p.wood[1], rnd, 0.06) });
  addRing(vcol, { x: 1.72, y: 2.15, z: 0, R: 0.17, r: 0.045, sides: 6, tube: 4, color: p.iron });
  if (!lod) addRing(vcol, { x: -1.72, y: 2.15, z: 0, R: 0.17, r: 0.045, sides: 6, tube: 4, color: p.iron });
  // crank arm (vertical in YZ plane) + grip along X
  addBeam(vcol, { from: [1.78, 2.15, 0], to: [1.78, 1.62, 0], width: 0.075, height: 0.085, bevel: 0.02, color: p.iron });
  addTube(vcol, { points: [[1.78, 1.62, 0], [2.08, 1.62, 0]], radii: 0.055, sides: 6, color: vary(p.wood[2], rnd, 0.08) });
  // rope wound on axle + drop to bucket
  for (let k = 0; k < (lod ? 2 : 5); k += 1) addRing(vcol, { x: -0.42 + k * 0.2, y: 2.15, z: 0, R: 0.135, r: 0.036, sides: 8, tube: 4, color: vary(p.rope, rnd, 0.07) });
  addTube(vcol, { points: [[0.05, 2.15, 0.12], [0.05, 1.95, 0.14], [0.08, 1.55, 0.1]], radii: 0.034, sides: 5, color: p.rope, colorFn: (l) => vary(l % 2 ? p.rope : p.ropeDark, rnd, 0.08), cap: false });
  // bucket (lathe, 8 sides) with 2 iron bands, hanging at ~y 1.05..1.45
  const bx = 0.1, bz = 0.08, by = 0.78;
  addLathe(vcol, { x: bx, z: bz, y: 0, profile: [[0.2, by], [0.26, by + 0.2], [0.29, by + 0.42]], sides: 8, colFn: (t) => vary(mixc(p.bucket, p.wood[2], t * 0.5), rnd, 0.06), capTop: false, capBottom: true });
  addAnnulus(vcol, { x: bx, y: by + 0.42, z: bz, Ro: 0.29, Ri: 0.24, sides: 8, colFn: () => p.bucket });
  addLathe(vcol, { x: bx, z: bz, profile: [[0.235, by + 0.1], [0.238, by + 0.16]], sides: 8, colFn: () => p.bucketBand, capTop: false, capBottom: false });
  addLathe(vcol, { x: bx, z: bz, profile: [[0.278, by + 0.34], [0.282, by + 0.4]], sides: 8, colFn: () => p.bucketBand, capTop: false, capBottom: false });
  // bucket handle arc
  for (const s of [-1, 1]) addBeam(vcol, { from: [bx + s * 0.28, by + 0.4, bz], to: [bx + s * 0.12, by + 0.62, bz], width: 0.03, height: 0.03, bevel: 0.008, color: p.iron });
  addBeam(vcol, { from: [bx - 0.14, by + 0.62, bz], to: [bx + 0.14, by + 0.62, bz], width: 0.035, height: 0.035, bevel: 0.008, color: p.iron });
  if (!lod) addBeam(vcol, { from: [bx, by + 0.62, bz], to: [0.08, 1.56, 0.1], width: 0.03, height: 0.03, bevel: 0.008, color: p.rope });
  // rope coil on ground + ladle bucket + kit crate
  addRing(vcol, { x: -1.9, y: 0.06, z: 1.25, R: 0.3, r: 0.07, sides: 9, tube: 5, color: p.rope, });
  addRing(vcol, { x: -1.9, y: 0.15, z: 1.25, R: 0.26, r: 0.065, sides: 9, tube: 5, color: p.ropeDark });
  if (!lod) { addCrate(vcol, { x: 2.05, y: 0, z: -1.35, rotY: 24, scale: 0.72 }); }
  else addBox(vcol, { center: [2.05, 0.35, -1.35], size: [0.78, 0.7, 0.78], bevel: 0, color: p.wood[1] });
  // hanging lantern hook on post (small glow-less brass lamp)
  if (!lod) {
    addBox(vcol, { center: [-1.62, 2.72, 0.36], size: [0.05, 0.05, 0.5], bevel: 0.012, color: p.iron });
    addBox(vcol, { center: [-1.62, 2.5, 0.58], size: [0.2, 0.28, 0.2], bevel: 0.03, color: p.latch });
    addBox(vcol, { center: [-1.62, 2.67, 0.58], size: [0.26, 0.06, 0.26], bevel: 0.02, color: p.iron });
  }

  const colliders = [
    { center: [0, 0.55, 0], size: [2.9, 1.1, 2.9], label: 'well_ring' },
    { center: [-1.62, 1.5, 0], size: [0.45, 3.0, 0.45], label: 'post_l' },
    { center: [1.62, 1.5, 0], size: [0.45, 3.0, 0.45], label: 'post_r' },
    { center: [2.05, 0.4, -1.35], size: [0.95, 0.8, 0.95], label: 'crate' },
  ];
  return { vcol, glow, colliders };
}

// ════════════════════════════════════════════════════════════════════════════════════════════════
const DEFS = {
  stone: {
    id: 'bridge_stone_arch', rootName: 'BridgeStoneArch', kind: 'bridge', name: 'Stone Arch Bridge', build: buildBridgeStone, budget: 20000, lodDist: 110,
    meta: {
      region_tag: 'any', bridge_type: 'stone_arch', walkable: true, orientation: 'span along Z, walk on +Z/-Z ends; Y up',
      footprint: { width: 6.6, depth: 26.6, deck_width_walkable: 4.3, span_walkable: 22.0, rise_center_m: 2.95, end_deck_height_m: 0.86 },
      crossing: { from_end: '-Z', to_end: '+Z', deck_profile: 'stepped walkable slab tops: 16 steps, rise <= 0.43 m, length 1.375 m', clearance_under_arch_m: 1.8, deck_colliders: 15 },
    },
  },
  timber: {
    id: 'bridge_timber_rope', rootName: 'BridgeTimberRope', kind: 'bridge', name: 'Timber Rope Bridge', build: buildBridgeTimber, budget: 14000, lodDist: 100,
    meta: {
      region_tag: 'any', bridge_type: 'timber_rope', walkable: true, orientation: 'span along Z, walk on +Z/-Z ends; Y up',
      footprint: { width: 5.0, depth: 23.2, deck_width_walkable: 3.2, span_walkable: 19.0, end_deck_height_m: 0.62, sag_center_m: 0.28 },
      crossing: { from_end: '-Z', to_end: '+Z', deck_profile: '21 planks on 2 sagging stringers; 8 flat deck colliders', gate_clear_width_m: 3.2, deck_colliders: 8 },
    },
  },
  well: {
    id: 'well', rootName: 'Well', kind: 'prop', name: 'Village Well', build: buildWell, budget: 9000, lodDist: 55,
    meta: { region_tag: 'temperate_village', footprint: { width: 4.5, depth: 3.5, note: 'stone ring radius 1.5 m + roof 4.5 x 3.3 m + posts' }, states: ['intact'], interact: { water: 'bucket at y 0.78..1.2 (decorative)', axle: 'winch axle along X at y 2.15' } },
  },
};

export async function run(which = 'all') {
  const out = [];
  for (const [key, d] of Object.entries(DEFS)) {
    if (which !== 'all' && which !== key) continue;
    const r = await emitAsset({ ...d, generator: `aether f2-world-b build_structures (${key})` });
    out.push(r); reportRow(r, d.budget);
  }
  return out;
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  run(process.argv[2] || 'all').catch((e) => { console.error(e); process.exit(1); });
}
