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
    block: ['#8c8575', '#756e60', '#9c9584', '#666055', '#847b68', '#a39b86'], blockMoss: '#6f8444', blockDark: '#4a453d', mortar: '#38332c', ochre: '#9c7a4c',
    keystone: '#bdb69f', deck: ['#777168', '#655f56', '#847e72', '#6d675c'], post: '#8f897a', postCap: '#b6b09c', moss: '#6f8f45', mossDark: '#4f6833', iron: '#34353c', puddle: '#3c4c58', wear: '#9d988a',
  },
  timber: {
    plank: ['#9a7042', '#845c35', '#a87c4c', '#6f4e2d', '#7d5a38', '#b08654'], beam: '#5c4128', beamDark: '#3c2a18', tower: '#73522f', towerHi: '#8c673c',
    rope: '#d2b478', ropeDark: '#96794a', ropeLight: '#e8cf9c', stone: ['#8f8a7c', '#787366', '#a19b8c'], moss: '#6c8a42', iron: '#3a3b42', ironHi: '#5f616b', grass: '#6f9345', plankEnd: '#c2a070', weather: '#8a8578',
  },
  well: {
    stone: ['#8f8a7c', '#7b7669', '#a19c8c', '#69645a'], stoneDark: '#4e4a42', wood: ['#7d5a34', '#8f6a3e', '#684a2b'], beam: '#523a22', woodHi: '#a17a48',
    roof: ['#7f4e37', '#8f5c42', '#6d4130', '#9a684c', '#75503a'], roofDark: '#452a1e', rope: '#d2b478', ropeDark: '#96794a', ropeLight: '#e8cf9c',
    iron: '#35363d', ironHi: '#5e606a', water: '#28465a', waterHi: '#4a7d94', bucket: '#8f6a3e', bucketBand: '#3f4047', moss: '#6f8f45', mossDark: '#4f6833', latch: '#c09545', leaf: '#6b8a3f',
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
  const chip = (x, y, z, s, col) => addRock(vcol, rnd, { x, y: Math.max(0, y - s * 0.32), z, rx: s, ry: s * 0.56, rz: s * 0.8, color: vary(col, rnd, 0.12), seg: 5, rings: 3, jit: 0.36, rot: [(rnd() - 0.5) * 24, rnd() * 360, (rnd() - 0.5) * 24] });
  const crack = (cx, cy, cz, w, h, d, basis) => addBox(vcol, { center: [cx, cy, cz], size: [w, h, d], bevel: 0, color: p.mortar, basis });
  const mossBlob = (cx, cy, cz, rx, ry, rz, rotY = 0) => addBlob(vcol, { center: [cx, cy, cz], radii: [rx, ry, rz], seg: 6, rings: 3, color: vary(rnd() > 0.5 ? p.moss : p.mossDark, rnd, 0.12), rot: [0, rotY, 0], colorFn: (c, n) => { const bc = mixc(p.mossDark, p.moss, clamp01(n[1] * 0.5 + 0.5)); return scalec(vary(bc, rnd, 0.1), 0.82 + 0.3 * clamp01(n[1] * 0.5 + 0.5)); } });

  // ── DECK: bevelled base slabs + per-segment flagstones (mortar joints), worn centre path, kerbs, moss, puddles ──
  for (let i = 0; i < nSeg; i += 1) {
    const z = segZ(i); const top = deckY(z);
    const col = vary(p.deck[i % 4], rnd, 0.06);
    addBox(vcol, { center: [0, top - 0.22, z], size: [deckHalfW * 2 + 0.36, 0.42, segLen + 0.06], bevel: 0.07, color: (f) => (f.axis === 0 && Math.abs(f.s) === 1 ? vary(p.block[(i + 1) % 6], rnd, 0.1) : f.axis === 1 && f.s === 1 ? p.mortar : col) });
    if (!lod) {
      // flagstone slab per segment (graded tone, worn centre, joint strip) + hairline crack
      const fc = vary(p.deck[(i * 2 + (i % 2)) % 4], rnd, 0.08);
      addBox(vcol, { center: [0.02, top - 0.025, z], size: [deckHalfW * 2 - 0.2, 0.075, segLen - 0.1], bevel: 0.045, color: (f) => {
        if (f.axis === 1 && f.s === 1) { const c = mixc(fc, p.wear, 0.22 * hash3(i, 1, 3)); return scalec(vary(c, rnd, 0.07), 0.94); }
        return scalec(fc, 0.82);
      }, basis: eulerBasis([(hash3(i, 1, 7) - 0.5) * 1.2, (hash3(i, 2, 5) - 0.5) * 2.2, (hash3(i, 3, 9) - 0.5) * 1.5]) });
      crack((hash3(i, 2, 8) > 0.5 ? 1 : -1) * 0.5, top + 0.016, z + segLen * 0.35, deckHalfW * 1.8, 0.022, 0.08, eulerBasis([0, (hash3(i, 3, 4) - 0.5) * 2, (hash3(i, 5, 6) - 0.5) * 2]));
      if (hash3(i, 1, 11) > 0.72) crack((hash3(i, 8, 2) - 0.5) * 2.4, top + 0.016, z + (hash3(i, 5, 4) - 0.5) * 0.8, 0.8 + 0.5 * hash3(i, 6, 6), 0.02, 0.07, eulerBasis([0, 34 + 60 * hash3(i, 7, 8), 0]));
      // moss creeping at the kerb line + worn kerb chunks
      if (i % 3 === 0) mossBlob((i % 2 ? 1 : -1) * (deckHalfW - 0.24), top + 0.04, z + 0.2, 0.34, 0.06, 0.42, i * 23);
      if (hash3(i, 4, 6) > 0.6) chip((hash3(i, 2, 8) > 0.5 ? 1 : -1) * (deckHalfW - 0.32), top + 0.02, z + (hash3(i, 7, 3) - 0.5) * 0.8, 0.16, p.deck[(i + 2) % 4]);
    }
    // deck edge kerb stones (split into 2 per segment, varied tones)
    for (const s of [-1, 1]) {
      if (lod) { addBox(vcol, { center: [s * (deckHalfW + 0.1), top - 0.05, z], size: [0.34, 0.34, segLen - 0.04], bevel: 0.05, color: vary(p.block[i % 4], rnd, 0.08) }); continue; }
      for (let k = 0; k < 2; k += 1) {
        const kz = z + (k - 0.5) * (segLen / 2);
        addBox(vcol, { center: [s * (deckHalfW + 0.1), top - 0.06, kz], size: [0.36, 0.36, segLen / 2 - 0.06], bevel: 0.055, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(vary(p.block[(i + k + s + 6) % 6], rnd, 0.1), p.wear, 0.2) : vary(p.block[(i + k) % 6], rnd, 0.1)), basis: eulerBasis([0, (hash3(i, k, s + 4) - 0.5) * 1.8, 0]) });
      }
    }
  }
  // rain puddles in the two low dips near the ends + moss in a mid joint
  if (!lod) {
    for (const [pz, pxs, pr] of [[-9.6, 0.75, 0.65], [9.4, -0.68, 0.72], [-7.4, -0.92, 0.4], [8.0, 0.9, 0.46]]) {
      addBlob(vcol, { center: [pxs, deckY(pz) + 0.025, pz], radii: [pr * 0.55, 0.018, pr * 0.95], seg: 7, rings: 3, color: vary(p.puddle, rnd, 0.08) });

    }
  }

  // ── SPANDREL WALLS + PARAPETS (per-stone tone variation, mortar joints, cracks, moss, chipped copings) ──
  for (const s of [-1, 1]) {
    const px = s * (deckHalfW - 0.02);
    for (let i = 0; i < nSeg; i += 1) {
      const z = segZ(i); const top = deckY(z);
      const soffit = Math.max(0.05, top - 1.65);
      const wallH = top - soffit + 0.25;
      if (!lod || i % 2 === 0) {
        const wc = vary(p.block[(i * 2 + s + 5) % 6], rnd, 0.09);
        addBox(vcol, { center: [s * 1.86, soffit + wallH / 2 - 0.08, z], size: [0.46, wallH, segLen + 0.05], bevel: 0.06, color: (f) => (f.axis === 0 && f.s === s ? (hash3(i, 3, s + 9) > 0.72 ? mixc(wc, p.ochre, 0.35) : wc) : scalec(wc, 0.85)) });
        if (!lod) {
          // recessed mortar joint at the segment seam + vertical crack + occasional moss
          crack(s * 1.6, soffit + wallH / 2 - 0.08, z + segLen / 2, 0.08, wallH * 0.92, 0.12, eulerBasis([0, 0, 0]));
          if (hash3(i, s + 4, 12) > 0.72) crack(s * 1.62, soffit + wallH * 0.55, z + (hash3(i, 2, 3) - 0.5) * 0.6, 0.06, wallH * 0.5, 0.1, eulerBasis([(hash3(i, s, 6) - 0.5) * 30, 0, (hash3(i, 3, s) - 0.5) * 26]));
          if (hash3(i, s + 7, 2) > 0.68) mossBlob(s * 1.62, soffit + wallH - 0.18, z + (hash3(i, s, 9) - 0.5) * 0.8, 0.12, 0.3 + 0.2 * hash3(i, 5, s), 0.4, 0);
        }
      }
      // parapet body: base course + lighter coping course (separate tones, mortar shadow line)
      const pc = vary(p.post[(i + s + 2) % 2], rnd, 0.07);
      if (lod) {
        addBox(vcol, { center: [px, top + 0.46, z], size: [0.44, 0.92, segLen + 0.04], bevel: 0.07, color: (f) => (f.axis === 1 && f.s === 1 ? vary(p.postCap, rnd, 0.05) : pc) });
      } else {
        const baseH = 0.56; const copH = 0.38;
        addBox(vcol, { center: [px, top + baseH / 2 + 0.02, z], size: [0.46, baseH, segLen - 0.04], bevel: 0.065, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(pc, p.postCap, 0.3) : vary(pc, rnd, 0.08)) });
        addBox(vcol, { center: [px, top + baseH + copH / 2 - 0.02, z], size: [0.56, copH, segLen - 0.02], bevel: 0.085, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(p.postCap, rnd() > 0.55 ? p.ochre : p.stone ?? p.block[3], 0.2) : vary(p.postCap, rnd, 0.07)) });
        // chipped coping edge + moss on some parapets
        if (hash3(i, s + 1, 15) > 0.82) chip(px + (hash3(i, 2, s) > 0.5 ? 0.2 : -0.2), top + baseH + copH - 0.02, z + (hash3(i, 4, 7) - 0.5) * 0.7, 0.17, p.block[(i + 3) % 6]);
        if (hash3(i, s + 9, 3) > 0.84) mossBlob(px, top + baseH + copH + 0.02, z + (hash3(i, s, 2) - 0.5) * 0.7, 0.22, 0.08, 0.42, i * 17);
      }
      // posts every 2nd segment + end piers
      if (i % 2 === 0) {
        const postH = 1.32;
        if (!lod) {
          addBox(vcol, { center: [px, top + 0.14 + 0.14, z], size: [0.86, 0.28, 0.86], bevel: 0.08, color: vary(p.block[(i + 4) % 6], rnd, 0.08) });
          addBox(vcol, { center: [px, top + 0.28 + postH / 2, z], size: [0.64, postH, 0.64], bevel: 0.085, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(p.post[(i / 2) % 2], p.postCap, 0.25) : vary(p.post[(i / 2) % 2], rnd, 0.07)) });
          addBox(vcol, { center: [px, top + postH + 0.34, z], size: [0.86, 0.22, 0.86], bevel: 0.065, color: vary(p.postCap, rnd, 0.06) });
          // moss cushion on cap (multi-lobe) + chipped corner
          addBlob(vcol, { center: [px, top + postH + 0.68, z], radii: [0.28, 0.16, 0.28], seg: 6, rings: 3, color: vary(p.moss, rnd, 0.1), colorFn: (c, n) => scalec(mixc(p.mossDark, p.moss, clamp01(n[1] * 0.5 + 0.5)), 0.85 + 0.25 * clamp01(n[1] * 0.5 + 0.5)) });
          if (hash3(i, 5, 4) > 0.62) chip(px + 0.38, top + postH + 0.42, z + 0.34, 0.14, p.postCap);
        } else {
          addBox(vcol, { center: [px, top + 0.28 + postH / 2, z], size: [0.64, postH, 0.64], bevel: 0.08, color: vary(p.block[(i + 2) % 4], rnd, 0.06) });
          addBox(vcol, { center: [px, top + postH + 0.36, z], size: [0.84, 0.2, 0.84], bevel: 0.06, color: p.postCap });
          addBlob(vcol, { center: [px, top + postH + 0.6, z], radii: [0.24, 0.22, 0.24], seg: 5, rings: 3, color: mixc(p.postCap, p.moss, 0.25) });
        }
      }
    }
    // end piers (large stone newel posts) at z = ±(halfSpan + 0.35)
    for (const e of [-1, 1]) {
      const ez = e * (halfSpan + 0.2);
      addBox(vcol, { center: [s * 2.24, 0.32, ez], size: [1.36, 0.64, 1.36], bevel: 0.12, color: vary(p.block[(e + 4) % 6], rnd, 0.08) });
      addBox(vcol, { center: [s * 2.24, 0.94, ez], size: [1.15, 0.72, 1.15], bevel: 0.12, color: vary(p.block[(e + 2) % 6], rnd, 0.07) });
      addBox(vcol, { center: [s * 2.24, 1.84, ez], size: [1.38, 0.28, 1.38], bevel: 0.09, color: p.postCap });
      addBox(vcol, { center: [s * 2.24, 2.16, ez], size: [1.02, 0.36, 1.02], bevel: 0.1, color: vary(p.block[1], rnd, 0.06) });
      if (!lod) {
        addBox(vcol, { center: [s * 2.24, 2.46, ez], size: [0.72, 0.24, 0.72], bevel: 0.08, color: p.postCap });
        addBlob(vcol, { center: [s * 2.24, 2.74, ez], radii: [0.32, 0.26, 0.32], seg: 8, rings: 4, color: mixc(p.postCap, p.moss, 0.3), colorFn: (c, n) => scalec(mixc(p.mossDark, p.moss, clamp01(n[1] * 0.5 + 0.5)), 0.85 + 0.25 * clamp01(n[1] * 0.5 + 0.5)) });
        addBlob(vcol, { center: [s * 2.24 + 0.2, 2.68, ez - 0.16], radii: [0.2, 0.14, 0.2], seg: 5, rings: 3, color: vary(p.moss, rnd, 0.1) });
        // carved band + moss drape + cracks + chips
        addBox(vcol, { center: [s * 2.24, 1.3, ez], size: [1.22, 0.14, 1.22], bevel: 0.05, color: p.block[(e + 5) % 6] });
        mossBlob(s * 2.24 + (e > 0 ? 0.22 : -0.22), 2.28, ez + (s > 0 ? 0.24 : -0.24), 0.2, 0.38, 0.2, 0);
        crack(s * 2.24 - s * 0.58, 2.05, ez, 0.1, 0.7, 0.06, [[0, 1, 0], [1, 0, 0], [0, 0, 1]]);
        chip(s * 2.24 + s * 0.42, 1.66, ez + e * 0.36, 0.18, p.block[2]);
      }
    }
  }

  // ── VOUSSOIR ARCH RING + ARCHIVOLT MOULDING + KEYSTONE MEDALLION ──────────────────────────────
  if (!lod) {
    const nV = 15;
    for (const s of [-1, 1]) {
      for (let k = 0; k < nV; k += 1) {
        const t = (k / (nV - 1)) * 2 - 1; const z = t * (halfSpan - 0.9); const yc = deckY(z) - 0.42 - 0.62;
        const slope = Math.atan2(deckY(z + 0.2) - deckY(z - 0.2), 0.4) * (180 / Math.PI);
        const len = 1.34; const isKey = k === Math.floor(nV / 2);
        const tone = isKey ? p.keystone : vary(p.block[(k * 2 + (s > 0 ? 1 : 0)) % 6], rnd, 0.1);
        addBox(vcol, { center: [s * 2.12, yc, z], size: [0.34, isKey ? 0.94 : 0.72, len], bevel: 0.065, color: (f) => (f.axis === 0 && f.s === s ? (k % 2 ? tone : mixc(tone, p.ochre, 0.16)) : tone), basis: eulerBasis([slope, 0, 0]) });
      }
      // keystone boss medallion (layered)
      addBox(vcol, { center: [s * 2.36, deckY(0) - 1.04, 0], size: [0.34, 0.92, 0.82], bevel: 0.1, color: p.keystone });
      addBox(vcol, { center: [s * 2.54, deckY(0) - 1.04, 0], size: [0.16, 0.6, 0.6], bevel: 0.06, color: mixc(p.keystone, p.blockDark, 0.3), basis: eulerBasis([0, 45, 0]) });
      addBlob(vcol, { center: [s * 2.64, deckY(0) - 1.04, 0], radii: [0.16, 0.3, 0.3], seg: 6, rings: 3, color: mixc(p.keystone, p.blockDark, 0.42) });
      // springer stones where the arch meets the abutments + moss in joints
      for (const e of [-1, 1]) {
        const spz = e * (halfSpan - 0.9);
        addBox(vcol, { center: [s * 2.2, deckY(spz) - 1.15, spz], size: [0.62, 0.8, 0.82], bevel: 0.1, color: vary(p.block[(e + s + 3) % 6], rnd, 0.08), basis: eulerBasis([e * 38, 0, 0]) });
        mossBlob(s * 2.36, deckY(spz) - 0.78, spz, 0.14, 0.22, 0.34, 0);
      }
    }
  }

  // ── ABUTMENTS: stepped wing walls, flagstone tops matching collider height, quoins, moss, rubble, landing step ──
  for (const e of [-1, 1]) {
    const az = e * (halfSpan + 0.9);
    // main abutment (collider top y = 1.6)
    addBox(vcol, { center: [0, 0.8, az], size: [5.4, 1.6, 3.0], bevel: 0.12, color: (f) => (f.axis === 1 && f.s === 1 ? p.mortar : vary(p.block[2], rnd, 0.06)) });
    if (!lod) {
      // flush flagstone landing on top (top y ~1.62) with joints + wear + moss
      for (let ix = -1; ix <= 1; ix += 1) {
        const fc = vary(p.deck[(ix + (e > 0 ? 1 : 3) + 4) % 4], rnd, 0.08);
        addBox(vcol, { center: [ix * 1.78, 1.61, az], size: [1.7, 0.1, 2.8], bevel: 0.045, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(fc, p.wear, 0.22) : scalec(fc, 0.85)), basis: eulerBasis([0, (hash3(ix, 1, e + 4) - 0.5) * 1.6, 0]) });
      }
      // front edge riser stones + intermediate landing step matching the walk colliders (deck collider top 1.28)
      addBox(vcol, { center: [0, 1.08, az - e * 1.34], size: [4.9, 0.36, 0.62], bevel: 0.08, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(p.deck[1], p.wear, 0.3) : vary(p.block[4], rnd, 0.07)) });
      addBox(vcol, { center: [0, 1.46, az - e * 1.48], size: [5.24, 0.28, 0.28], bevel: 0.07, color: vary(p.block[3], rnd, 0.07) });
      // corner quoins
      for (const s of [-1, 1]) for (let q = 0; q < 2; q += 1) {
        addBox(vcol, { center: [s * 2.6, 0.35 + q * 0.72, az + (e > 0 ? 1.4 : -1.4)], size: [0.62 - q * 0.06, 0.62, 0.58], bevel: 0.075, color: vary(p.block[(q + s + 6) % 6], rnd, 0.08) });
      }
      // abutment face relief: mortar courses, inset tone blocks, carved centre panel, cracks + moss
      for (const hy of [0.56]) addBox(vcol, { center: [0, hy, az + e * 1.51], size: [5.1, 0.08, 0.06], bevel: 0, color: p.mortar });
      for (const hx of [-1.5, 0, 1.5]) addBox(vcol, { center: [hx, 1.3, az + e * 1.51], size: [0.08, 0.36, 0.06], bevel: 0, color: p.mortar });
      for (const hx of [-1.5, 1.5]) addBox(vcol, { center: [hx, 0.81, az + e * 1.51], size: [0.08, 0.42, 0.06], bevel: 0, color: p.mortar });
      addBox(vcol, { center: [0, 1.28, az + e * 1.515], size: [1.05, 0.42, 0.1], bevel: 0.05, color: vary(p.block[(e + 3) % 6], rnd, 0.08) });
      addBox(vcol, { center: [0, 1.28, az + e * 1.56], size: [0.52, 0.24, 0.08], bevel: 0.04, color: p.keystone, basis: eulerBasis([0, 0, 45]) });
      addBox(vcol, { center: [-1.52, 0.8, az + e * 1.515], size: [0.95, 0.36, 0.1], bevel: 0.05, color: vary(p.block[(e + 5) % 6], rnd, 0.08) });
      addBox(vcol, { center: [1.52, 1.3, az + e * 1.515], size: [0.95, 0.36, 0.1], bevel: 0.05, color: mixc(p.block[1], p.ochre, 0.3) });
      crack((e > 0 ? 1 : -1) * 2.25, 0.85, az + e * 1.52, 0.09, 1.1, 0.07, eulerBasis([0, 0, 14]));
      for (let k = -1; k <= 1; k += 1) mossBlob(k * 1.65, 1.68, az + e * 0.5, 0.68, 0.09, 0.46, k * 22);
      mossBlob(e * 1.2, 1.5, az + e * 1.5, 0.3, 0.24, 0.1, 0);
    }
    // wing walls stepping down outward with capstones + moss + rocks
    for (const s of [-1, 1]) {
      addBox(vcol, { center: [s * 2.62, 0.55, az], size: [0.8, 1.1, 3.4], bevel: 0.1, color: vary(p.block[3], rnd, 0.08) });
      if (!lod) {
        addBox(vcol, { center: [s * 3.12, 0.34, az + e * 0.2], size: [0.7, 0.68, 2.3], bevel: 0.1, color: vary(p.block[4], rnd, 0.08), basis: eulerBasis([0, e * 4, 0]) });
        addBox(vcol, { center: [s * 2.62, 1.14, az], size: [0.94, 0.16, 3.56], bevel: 0.07, color: vary(p.postCap, rnd, 0.07) });
        addBox(vcol, { center: [s * 3.12, 0.72, az + e * 0.2], size: [0.84, 0.14, 2.46], bevel: 0.06, color: vary(p.postCap, rnd, 0.07) });
        mossBlob(s * 2.62, 1.24, az + e * 0.6, 0.34, 0.1, 0.6, s * 15);
        mossBlob(s * 3.12, 0.82, az + e * 0.4, 0.24, 0.08, 0.42, s * 15);
        chip(s * 3.3, 0.16, az + e * 1.3, 0.28, p.block[2]);
        addRock(vcol, rnd, { x: s * 3.45, z: az + e * 0.7, rx: 0.72, ry: 0.5, rz: 0.82, color: vary(p.block[1], rnd, 0.1), seg: 6, rings: 3, jit: 0.3, colorFn: (c, n) => scalec(mixc(p.block[1], p.moss, clamp01(n[1]) * 0.35), 0.85 + 0.25 * clamp01(n[1] * 0.5 + 0.5)) });
      }
    }
  }

  // ── CUTWATER PIERS with pointed nose, capstone + moss, waterline rocks ─────────────────────────
  for (const e of [-1, 1]) {
    const pz = e * 5.2; const h = Math.max(0.2, deckY(pz) - 0.42 - 1.3);
    addBox(vcol, { center: [0, h / 2, pz], size: [3.9, h, 1.7], bevel: 0.1, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(p.block[1], p.moss, 0.2) : vary(p.block[1], rnd, 0.07)) });
    addBox(vcol, { center: [0, h + 0.08, pz], size: [4.4, 0.22, 2.1], bevel: 0.07, color: vary(p.block[2], rnd, 0.07) });
    if (!lod) {
      // pointed cutwater noses on both faces
      for (const s of [-1, 1]) addBox(vcol, { center: [0, h / 2, pz + s * 1.15], size: [1.9, h * 0.94, 1.1], bevel: 0.1, color: vary(p.block[0], rnd, 0.08), basis: eulerBasis([0, 45, 0]) });
      mossBlob(0, h + 0.22, pz + 0.4, 0.7, 0.1, 0.46, 0);
      for (const s of [-1, 1]) {
        const sx = s * 1.7;
        addRock(vcol, rnd, { x: sx, z: pz + e * 1.1, rx: 0.55, ry: 0.36, rz: 0.5, color: vary(p.block[(s + 3) % 6], rnd, 0.1), seg: 5, rings: 3, jit: 0.34 });
      }
    }
  }
  // hanging moss + rubble stones at the waterline
  if (!lod) for (let i = 0; i < 14; i += 1) {
    const e = i % 2 ? 1 : -1; const x = (hash3(i, 1, 2) - 0.5) * 8.2; const z = e * (halfSpan + 1.7 + hash3(i, 3, 4) * 2.2);
    addRock(vcol, rnd, { x, z, rx: 0.42 + rnd() * 0.42, ry: 0.3, rz: 0.38, color: vary(p.block[i % 6], rnd, 0.12), seg: 6, rings: 3, jit: 0.34 });
    if (i % 4 === 0) mossBlob(x * 0.5, 0.2, e * (halfSpan + 1.4), 0.5, 0.12, 0.35, i * 20);
  }
  // iron tie rings on the spandrel faces (weathered)
  if (!lod) for (const s of [-1, 1]) for (const e of [1]) {
    addRing(vcol, { x: s * 2.16, y: deckY(e * 3.6) - 0.55, z: e * 3.6, R: 0.22, r: 0.055, sides: 8, tube: 4, color: vary(p.iron, rnd, 0.1) });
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
  const chip = (x, y, z, s, col) => addRock(vcol, rnd, { x, y: Math.max(0, y - s * 0.32), z, rx: s, ry: s * 0.56, rz: s * 0.8, color: vary(col, rnd, 0.12), seg: 5, rings: 3, jit: 0.36, rot: [(rnd() - 0.5) * 24, rnd() * 360, (rnd() - 0.5) * 24] });
  const mossBlob = (cx, cy, cz, rx, ry, rz) => addBlob(vcol, { center: [cx, cy, cz], radii: [rx, ry, rz], seg: 6, rings: 3, color: vary(rnd() > 0.5 ? p.moss : mixc(p.moss, p.weather, 0.3), rnd, 0.12), colorFn: (c, n) => scalec(mixc(p.moss, p.ropeDark, clamp01(-n[1] * 0.5 + 0.5) * 0.35), 0.82 + 0.3 * clamp01(n[1] * 0.5 + 0.5)) });

  // ── DECK PLANKS: alternating woods, grain strips, worn centre, knots, split ends, nails + weather moss ──
  for (let i = 0; i < nPlanks; i += 1) {
    const z = -halfSpan + (i + 0.5) * segP; const y = deckY(z) - 0.06;
    const yaw = (hash3(i, 1, 1) - 0.5) * 5; const len = 3.24 + (hash3(i, 2, 3) - 0.5) * 0.16;
    const base = vary(p.plank[i % 6], rnd, 0.08);
    const B = eulerBasis([(hash3(i, 4, 6) - 0.5) * 1.6, yaw, (hash3(i, 6, 2) - 0.5) * 1.2]);
    addBox(vcol, { center: [(hash3(i, 3, 5) - 1) * 0.06, y, z], size: [len, 0.12, segP - 0.045], bevel: 0.03, color: (f) => {
      if (f.axis === 1 && f.s === 1) return mixc(base, p.weather, 0.18 + 0.12 * hash3(i, 7, 1));
      if (f.axis === 2 && Math.abs(f.s) === 1) return vary(base, rnd, 0.1);
      if (f.axis === 0 && Math.abs(f.s) === 1) return mixc(p.plankEnd, base, 0.45);
      return scalec(base, 0.72);
    }, basis: B });
    if (!lod) {
      // grain strips (long lines along the plank) + lighter worn middle strip
      for (let g = 0; g < 2; g += 1) {
        const gz = (g ? 0.3 : -0.26) * (segP - 0.05);
        const gc = mixc(base, g ? p.beamDark : p.plankEnd, g ? 0.45 : 0.4);
        addBox(vcol, { center: [(hash3(i, 3, g + 4) - 1) * 2 * 0.06, y + 0.062, z + gz], size: [len * (0.72 + 0.18 * hash3(i, g, 2)), 0.016, 0.055], bevel: 0, color: vary(gc, rnd, 0.1), basis: B });
      }
      // worn walking centre strip (sun-bleached) + knot
      addBox(vcol, { center: [(hash3(i, 3, 5) - 1) * 2 * 0.06, y + 0.064, z + segP * 0.08], size: [1.55, 0.014, 0.42], bevel: 0, color: mixc(base, p.weather, 0.42), basis: B });
      if (hash3(i, 5, 8) > 0.55) addBlob(vcol, { center: [1.28 * (hash3(i, 1, 9) > 0.5 ? 1 : -1) * 0.8, y + 0.068, z - segP * 0.18], radii: [0.11, 0.02, 0.08], seg: 5, rings: 3, color: p.beamDark });
      // split/crack at plank end
      if (hash3(i, 2, 9) > 0.6) addBox(vcol, { center: [len * 0.42, y + 0.066, z + (hash3(i, 4, 3) - 0.5) * segP * 0.4], size: [0.46, 0.018, 0.05], bevel: 0, color: p.beamDark, basis: eulerBasis([0, (hash3(i, 8, 2) - 0.5) * 28, 0]) });
      // nails / bolt heads (2-4 per plank)
      const ny = y + 0.075;
      for (const s of [-1, 1]) {
        if (i % 2 === 0 || s > 0) addBox(vcol, { center: [s * 1.28, ny, z], size: [0.18, 0.036, 0.13], bevel: 0, color: p.iron, basis: B });
        if (hash3(i, s + 3, 4) > 0.45) addBox(vcol, { center: [s * 0.58, ny, z + segP * 0.1], size: [0.13, 0.036, 0.12], bevel: 0, color: p.ironHi, basis: B });
      }
      // edge moss / lichen on weathered outer planks
      if (i % 4 === 1) mossBlob((i % 8 === 1 ? 1 : -1) * 1.42, y + 0.022, z + segP * 0.12, 0.2, 0.045, 0.26);
    } else if (i % 3 === 0) for (const s of [-1, 1]) addBox(vcol, { center: [s * 1.28, y + 0.075, z], size: [0.2, 0.05, 0.14], bevel: 0, color: p.iron });
  }
  // longitudinal stringers under the planks (3 sagging segments each) + cross joists + iron saddles
  for (const s of [-1, 1]) {
    for (let k = 0; k < (lod ? 1 : 3); k += 1) {
      const z0 = -halfSpan + (k / 3) * 2 * halfSpan, z1 = -halfSpan + ((k + 1) / 3) * 2 * halfSpan;
      addBeam(vcol, { from: [s * 1.15, deckY(z0) - 0.2, z0], to: [s * 1.15, deckY(z1) - 0.2, z1], width: 0.24, height: 0.28, bevel: 0.045, color: vary(p.beam, rnd, 0.06) });
      if (!lod) addBox(vcol, { center: [s * 1.15, deckY((z0 + z1) / 2) - 0.33, (z0 + z1) / 2], size: [0.32, 0.06, 0.5], bevel: 0.02, color: p.iron });
    }
  }
  if (!lod) for (let i = 1; i < 9; i += 1) {
    const z = -halfSpan + (i / 9) * 2 * halfSpan;
    addBox(vcol, { center: [0, deckY(z) - 0.19, z], size: [3.1, 0.14, 0.16], bevel: 0.025, color: vary(p.beamDark, rnd, 0.08) });
  }

  // ── TRESTLE TOWERS: plumb posts with iron straps, plinths, braces, cap beam, pulleys/pegs, wavy pennants ──
  for (const e of [-1, 1]) {
    const tz = e * (halfSpan + 0.15);
    for (const s of [-1, 1]) {
      // footing + post (kept strictly vertical for plumb alignment + matching tower colliders)
      addBox(vcol, { center: [s * 1.78, 0.2, tz], size: [0.78, 0.4, 0.78], bevel: 0.09, color: vary(p.stone[s > 0 ? 0 : 1], rnd, 0.07) });
      if (!lod) {
        addBox(vcol, { center: [s * 1.78, 0.46, tz], size: [0.56, 0.14, 0.56], bevel: 0.05, color: p.stone[2] });
        addBox(vcol, { center: [s * 1.78, 1.72, tz], size: [0.3, 3.5, 0.3], bevel: 0.055, color: (f) => (f.axis === 0 && f.s === s ? mixc(p.tower, p.towerHi, 0.35) : vary(p.tower, rnd, 0.07)) });
        addBox(vcol, { center: [s * 1.78, 3.62, tz], size: [0.44, 0.2, 0.44], bevel: 0.045, color: p.beamDark });
        for (const ry of [0.72, 2.86, 3.42]) addBox(vcol, { center: [s * 1.78, ry, tz], size: [0.36, 0.1, 0.36], bevel: 0.025, color: p.iron });
        // knee braces to deck + horizontal rail tie
        addBeam(vcol, { from: [s * 1.78, 2.2, tz], to: [s * 1.25, deckY(e * halfSpan) - 0.1, e * (halfSpan - 0.55)], width: 0.15, height: 0.17, bevel: 0.03, color: p.beam });
        addBeam(vcol, { from: [s * 1.78, 3.35, tz], to: [s * 1.78, 3.35, e * (halfSpan - 1.3)], width: 0.15, height: 0.15, bevel: 0.03, color: p.beam });
        // diagonal brace from post to cap beam end + pulley block
        addBeam(vcol, { from: [s * 1.78, 2.6, tz], to: [s * 0.42, 3.38, tz], width: 0.12, height: 0.14, bevel: 0.028, color: p.tower });
        addBox(vcol, { center: [s * 1.62, 2.42, tz + e * 0.22], size: [0.24, 0.3, 0.16], bevel: 0.05, color: p.beamDark });
        addBox(vcol, { center: [s * 1.62, 2.42, tz + e * 0.29], size: [0.13, 0.13, 0.07], bevel: 0.03, color: p.ironHi });
        chip(s * 1.95, 0.12, tz + e * 0.32, 0.2, p.stone[1]);
      } else {
        addBox(vcol, { center: [s * 1.78, 1.72, tz], size: [0.3, 3.6, 0.3], bevel: 0.05, color: vary(p.tower, rnd, 0.06) });
      }
    }
    // cap beam + under-beam cross ties + protruding end caps
    addBox(vcol, { center: [0, 3.52, tz], size: [4.3, 0.3, 0.32], bevel: 0.06, color: vary(p.tower, rnd, 0.05) });
    if (!lod) {
      addBox(vcol, { center: [0, 3.69, tz], size: [3.2, 0.08, 0.38], bevel: 0.03, color: p.towerHi });
      for (const s of [-1, 1]) addBox(vcol, { center: [s * 2.18, 3.52, tz], size: [0.22, 0.38, 0.4], bevel: 0.05, color: p.beamDark });
      addBox(vcol, { center: [0, 3.33, tz + e * 0.18], size: [3.1, 0.12, 0.12], bevel: 0.03, color: p.beamDark });
    }
    addBox(vcol, { center: [0, 0.42, tz], size: [3.2, 0.2, 0.5], bevel: 0.05, color: vary(p.beam, rnd, 0.06) });
    // cross brace X + iron centre plate (only when not LOD1)
    if (!lod) {
      addBeam(vcol, { from: [-1.78, 0.86, tz], to: [1.78, 3.26, tz], width: 0.14, height: 0.12, bevel: 0.025, color: p.beamDark });
      addBeam(vcol, { from: [1.78, 0.86, tz], to: [-1.78, 3.26, tz], width: 0.14, height: 0.12, bevel: 0.025, color: p.beamDark });
      addBox(vcol, { center: [0, 2.06, tz + e * 0.08], size: [0.34, 0.34, 0.1], bevel: 0.04, color: p.iron, basis: eulerBasis([0, 0, 45]) });
      addBox(vcol, { center: [0, 2.06, tz + e * 0.13], size: [0.14, 0.14, 0.06], bevel: 0.02, color: p.ironHi, basis: eulerBasis([0, 0, 45]) });
      // pennant pole + 2-tone wavy swallow-tail flag (double-sided quads)
      addBox(vcol, { center: [0, 4.35, tz], size: [0.11, 1.6, 0.11], bevel: 0.02, color: p.beamDark });
      addBox(vcol, { center: [0, 5.18, tz], size: [0.17, 0.1, 0.17], bevel: 0.025, color: p.ironHi });
      const ry0 = 5.06;
      for (let k = 0; k < 4; k += 1) {
        const x0 = 0.06 + k * 0.24, x1 = x0 + 0.24; const y0a = ry0 - k * 0.14, y0b = y0a - 0.34;
        const wav = (k % 2 ? 1 : -1) * 0.05;
        const pen = vary(mixc(k % 2 ? p.rope : p.moss, p.beamDark, 0.1 + 0.1 * k), rnd, 0.08);
        vcol.quad([x0, y0a, tz + wav], [x1, y0a - 0.07, tz + wav * 0.4], [x1, y0b - 0.07, tz + wav * 0.4], [x0, y0b, tz + wav], pen);
        vcol.quad([x1, y0a - 0.07, tz + wav * 0.4], [x0, y0a, tz + wav], [x0, y0b, tz + wav], [x1, y0b - 0.07, tz + wav * 0.4], scalec(pen, 0.82));
      }
      // little roof shingle strip over the cap beam
      for (let k = -2; k <= 2; k += 1) addBox(vcol, { center: [k * 0.8, 3.78, tz], size: [0.74, 0.08, 0.46], bevel: 0.025, color: vary(p.towerHi, rnd, 0.07), basis: eulerBasis([k * 4, 0, 0]) });
    }
  }

  // ── ROPE HANDRAILS: 2 sagging catenary lines per side, thicker, twisted 3-tone, hangers + lashings at posts ──
  const ropeHeights = [1.12, 0.62];
  for (const s of [-1, 1]) {
    for (const [ri, rh] of ropeHeights.entries()) {
      const pts = [];
      const nPts = lod ? 5 : 13;
      const sagAmt = rh > 0.9 ? 0.5 : 0.42;
      for (let k = 0; k <= nPts; k += 1) {
        const z = -halfSpan - 0.15 + (k / nPts) * (2 * halfSpan + 0.3);
        const tt = (z + halfSpan + 0.15) / (2 * halfSpan + 0.3);
        const sagR = Math.sin(Math.PI * tt); // 0 at supports, 1 mid-span → hangs down
        const towerLift = (Math.abs(z) > halfSpan - 0.2) ? 0.85 : 0;
        pts.push([s * 1.8, deckY(Math.max(-halfSpan, Math.min(halfSpan, z))) + rh + towerLift * (rh > 0.9 ? 1.0 : 0.45) - sagAmt * sagR * (rh > 0.9 ? 1.0 : 0.72), z]);
      }
      const rr = rh > 0.9 ? 0.078 : 0.062;
      addTube(vcol, { points: pts, radii: rr, sides: 6, color: vary(p.rope, rnd, 0.06), colorFn: (l, i) => vary(i < 4 ? p.rope : (i % 5 === 0 ? p.ropeLight : p.ropeDark), rnd, 0.08), cap: true });
      // second thin twist strand wound around the main rope (reads as braided rope)
      if (!lod) addTube(vcol, { points: pts.map((q, idx) => [q[0] + (idx % 2 ? 0.035 : -0.035), q[1] + (idx % 2 ? 0.02 : -0.02) * (idx % 3 === 0 ? 0.6 : 1), q[2]]), radii: rr * 0.55, sides: 4, color: p.ropeLight, colorFn: (l, i) => vary(i % 2 ? p.ropeDark : p.ropeLight, rnd, 0.1), cap: false });
      // hangers + knots on the top rope
      if (!lod && rh > 0.9) for (let k = 1; k < nPts; k += 1) {
        const pt = pts[k]; const dz = pt[2]; const dy0 = deckY(dz) + 0.07;
        addTube(vcol, { points: [[pt[0], dy0, dz], [pt[0] * 1.0, pt[1], dz]], radii: [0.03, 0.038], sides: 5, color: vary(p.ropeDark, rnd, 0.1), cap: false });
        addBox(vcol, { center: [pt[0], pt[1], dz], size: [0.13, 0.11, 0.13], bevel: 0.03, color: p.rope, basis: eulerBasis([0, 30 * k, 0]) });
        addBox(vcol, { center: [pt[0], dy0 + 0.02, dz], size: [0.1, 0.05, 0.1], bevel: 0.015, color: p.ropeDark });
      }
    }
    if (!lod) for (const e of [-1, 1]) {
      // lashings / rope wraps around both tower posts (extra turns + tie-off knot)
      for (let k = 0; k < 4; k += 1) addRing(vcol, { x: s * 1.78, y: 1.08 + k * 0.16, z: e * (halfSpan + 0.15), R: 0.215, r: 0.052, sides: 7, tube: 4, color: vary(k % 2 ? p.rope : p.ropeDark, rnd, 0.08) });
      addRing(vcol, { x: s * 1.78, y: 2.56, z: e * (halfSpan + 0.15), R: 0.22, r: 0.055, sides: 7, tube: 4, color: p.rope });
      addBlob(vcol, { center: [s * 1.78 + s * 0.16, 1.48, e * (halfSpan + 0.15) + 0.16], radii: [0.11, 0.14, 0.11], seg: 5, rings: 3, color: p.ropeDark });
    }
  }

  // ── LANDINGS: timber sleepers, grassy bank stones, ferns, pebbles ──────────────────────────────
  for (const e of [-1, 1]) {
    // ground sleeper beams across the approach
    addBox(vcol, { center: [0, 0.28, e * (halfSpan + 1.05)], size: [4.4, 0.22, 0.34], bevel: 0.05, color: vary(p.beam, rnd, 0.07) });
    if (!lod) {
      addBox(vcol, { center: [0, 0.16, e * (halfSpan + 1.55)], size: [3.8, 0.18, 0.3], bevel: 0.045, color: vary(p.tower, rnd, 0.08) });
      for (const s of [-1, 1]) addBox(vcol, { center: [s * 1.82, 0.44, e * (halfSpan + 1.05)], size: [0.36, 0.1, 0.4], bevel: 0.03, color: p.iron });
    }
    for (let k = 0; k < (lod ? 3 : 7); k += 1) {
      const x = (hash3(k, e + 3, 1) - 0.5) * 5.2; const z = e * (halfSpan + 0.8 + hash3(k, 2, e + 5) * 1.7);
      const isGrass = k % 3 === 0;
      addRock(vcol, rnd, { x, z, rx: 0.48 + hash3(k, 4, 1) * 0.45, ry: 0.3 + 0.1 * (k % 2), rz: 0.44 + 0.2 * hash3(k, 6, 1), color: vary(isGrass ? p.moss : p.stone[k % 3], rnd, 0.1), seg: 6, rings: 3, jit: 0.32 });
      if (!lod && k % 2 === 0) for (let g = 0; g < 3; g += 1) addSpike(vcol, { at: [x + (g - 1) * 0.15, 0.28, z], dir: [(g - 1) * 0.35, 1, (g % 2) * 0.25 - 0.1], len: 0.34, r: 0.04, sides: 4, color: vary(p.grass, rnd, 0.12), cap: false });
    }
    if (!lod) for (let k = 0; k < 10; k += 1) {
      const x = (hash3(k, e + 7, 2) - 0.5) * 6.0; const z = e * (halfSpan + 0.7 + hash3(k, 9, e + 1) * 2.1);
      chip(x, 0.05, z, 0.14 + 0.12 * hash3(k, 3, e + 8), vary(k % 2 ? p.stone[1] : p.stone[0], rnd, 0.12));
    }
  }
  // moss / grass tufts trailing along the bank near the bridge sides
  if (!lod) for (let k = 0; k < 8; k += 1) {
    const e = k % 2 ? 1 : -1; const x = (k % 4 < 2 ? -1 : 1) * (2.1 + 0.5 * (k % 3)); const z = e * (halfSpan + 0.6 + 0.4 * (k % 3));
    mossBlob(x, 0.2, z, 0.42, 0.16, 0.34);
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
  const chip = (x, y, z, s, col) => addRock(vcol, rnd, { x, y: Math.max(0, y - s * 0.32), z, rx: s, ry: s * 0.56, rz: s * 0.8, color: vary(col, rnd, 0.12), seg: 5, rings: 3, jit: 0.36, rot: [(rnd() - 0.5) * 24, rnd() * 360, (rnd() - 0.5) * 24] });
  const mossBlob = (cx, cy, cz, rx, ry, rz, rotY = 0) => addBlob(vcol, { center: [cx, cy, cz], radii: [rx, ry, rz], seg: 6, rings: 3, color: vary(p.moss, rnd, 0.1), rot: [0, rotY, 0], colorFn: (c, n) => scalec(mixc(p.mossDark, p.moss, clamp01(n[1] * 0.5 + 0.5)), 0.82 + 0.3 * clamp01(n[1] * 0.5 + 0.5)) });

  // ── STONE RING: 2 stone courses × 8 facets with per-facet tone variation, mortar joints, chips, wear notch ──
  addLathe(vcol, {
    profile: [[1.4, 0], [1.47, 0.06], [1.46, 0.3], [1.4, 0.34], [1.4, 0.6], [1.5, 0.66], [1.5, 0.92], [1.54, 1.0], [1.5, 1.04]], sides, phase,
    colFn: (t, u) => {
      const fi = Math.round(u * sides) % sides;
      const lowTone = p.stone[(fi * 3 + Math.floor(t * 8)) % 4];
      const c = mixc(vary(lowTone, rnd, 0.08), p.stoneDark, 0.3 * (Math.abs(Math.sin(u * 3.14 * sides * 2)) > 0.92 ? 1 : 0));
      return scalec(c, 0.82 + 0.22 * clamp01(t * 1.2));
    }, capTop: false, capBottom: false,
  });
  // vertical mortar seams between facets + a mossy/lichen band at the base + chipped base stones
  if (!lod) {
    for (let i = 0; i < sides; i += 1) {
      const a = (i / sides) * 360 + 22.5;
      const [sx, sz] = pos(1.45, a);
      addBox(vcol, { center: [sx, 0.52, sz], size: [0.07, 0.94, 0.1], bevel: 0, color: p.stoneDark, basis: eulerBasis([0, 90 - a, 0]) });
      if (i % 2 === 0) chip(1.58 * Math.cos((a + 20) * DEG), 0.08, 1.58 * Math.sin((a + 20) * DEG), 0.26, p.stone[(i + 1) % 4]);
      if (i % 3 === 0) mossBlob(1.44 * Math.cos((a + 16) * DEG), 0.26 + (i % 2) * 0.34, 1.44 * Math.sin((a + 16) * DEG), 0.2, 0.2, 0.28, a);
    }
    // rope-worn notch in the rim front + a cracked rim stone
    const [nx, nz] = pos(1.24, 55);
    addBox(vcol, { center: [nx, 1.1, nz], size: [0.5, 0.12, 0.4], bevel: 0.03, color: p.stoneDark, basis: eulerBasis([0, -55, 0]) });
    const [kx, kz] = pos(1.24, 190);
    addBox(vcol, { center: [kx, 1.1, kz], size: [0.9, 0.06, 0.08], bevel: 0, color: p.stoneDark, basis: eulerBasis([0, 100, 0]) });
  }
  // top rim annulus + inner lip ring
  addAnnulus(vcol, { y: 1.02, Ro: 1.5, Ri: 0.98, sides, phase, colFn: (i, k) => vary(mixc(p.stone[(i + k) % 4], p.stoneDark, k ? 0.25 : 0), rnd, 0.07) });
  // rim cap stones (8 + 4 split blocks), alternating tones/heights + moss
  for (let i = 0; i < sides; i += 1) {
    const a = (i + 0.5) / sides * 360; const [x, z] = pos(1.26, a);
    addBox(vcol, { center: [x, 1.09 + 0.01 * (i % 2), z], size: [0.62, 0.17, 1.06], bevel: 0.055, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(vary(p.stone[(i + 2) % 4], rnd, 0.06), p.stone[2], 0.25) : vary(p.stone[(i + 2) % 4], rnd, 0.06)), basis: eulerBasis([(hash3(i, 2, 4) - 0.5) * 2.4, 90 - a, (hash3(i, 4, 1) - 0.5) * 2]) });
    if (!lod) {
      if (i % 3 === 1) mossBlob(x * 0.94, 1.19, z * 0.94, 0.34, 0.07, 0.42, a);
      if (i % 2 === 0) chip(x * 1.04, 1.16, z * 1.04, 0.16, p.stone[(i + 1) % 4]);
    }
  }
  // inner shaft wall (faces inward) + water disc with ripple rings
  if (!lod) {
    for (let i = 0; i < sides; i += 1) {
      const a0 = phase + (i / sides) * Math.PI * 2, a1 = phase + ((i + 1) / sides) * Math.PI * 2;
      const r = 0.97; const p0 = [Math.cos(a0) * r, 0.15, Math.sin(a0) * r], p1 = [Math.cos(a1) * r, 0.15, Math.sin(a1) * r];
      const p2 = [Math.cos(a1) * r, 1.0, Math.sin(a1) * r], p3 = [Math.cos(a0) * r, 1.0, Math.sin(a0) * r];
      vcol.quad(p0, p1, p2, p3, scalec(vary(mixc(p.stoneDark, p.mossDark, 0.3 * (i % 3 === 0 ? 1 : 0)), rnd, 0.1), 0.85 + 0.2 * (i % 2)));
    }
  }
  addLathe(vcol, { x: 0, z: 0, profile: [[0.96, 0.5], [0.7, 0.52], [0.35, 0.53], [0.0, 0.535]], sides: lod ? 6 : 12, colFn: (t) => mixc(p.water, p.waterHi, 0.15 + 0.4 * (1 - t)), capTop: false, capBottom: false });
  if (!lod) addRing(vcol, { x: 0.1, y: 0.545, z: -0.05, R: 0.52, r: 0.035, sides: 10, tube: 3, color: mixc(p.water, p.waterHi, 0.65) });
  // outer moss clumps + 7 paving slabs (worn, chipped) + grass tufts
  if (!lod) {
    for (let i = 0; i < 7; i += 1) {
      const a = i * 51.4 + 20; const [x, z] = pos(1.5, a);
      mossBlob(x, 0.18 + (i % 2) * 0.3, z, 0.28, 0.16, 0.32, a);
    }
    for (let i = 0; i < 6; i += 1) {
      const a = i * 60 + 32; const [gx, gz] = pos(1.75, a);
      for (let k = 0; k < 3; k += 1) addSpike(vcol, { at: [gx, 0.12, gz], dir: [(k - 1) * 0.35, 1, (k % 2) * 0.3 - 0.15], len: 0.32 + (k % 2) * 0.1, r: 0.035, sides: 4, color: vary(p.leaf, rnd, 0.12), cap: false });
    }
  }
  for (let i = 0; i < 7; i += 1) {
    if (lod && i % 2 === 1) continue;
    const a = i * 51.4 + 12; const [x, z] = pos(2.15, a);
    const sc = vary(p.stone[(i + 1) % 4], rnd, 0.08);
    addBox(vcol, { center: [x, 0.045, z], size: [1.05, 0.1, 0.82 + 0.15 * hash3(i, 1, 2)], bevel: 0.04, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(sc, p.stone[2], 0.2) : sc), basis: eulerBasis([(hash3(i, 2, 5) - 0.5) * 2.5, -a + 18, (hash3(i, 5, 3) - 0.5) * 2.5]) });
  }

  // ── TIMBER FRAME at x = ±1.62: stone footings, posts with grain + iron bands + pegs, rake braces ──
  for (const s of [-1, 1]) {
    addBox(vcol, { center: [s * 1.62, 0.16, 0], size: [0.68, 0.32, 0.68], bevel: 0.075, color: vary(p.stone[1], rnd, 0.06) });
    if (!lod) addBox(vcol, { center: [s * 1.62, 0.35, 0], size: [0.52, 0.12, 0.52], bevel: 0.04, color: p.stone[2] });
    addBox(vcol, { center: [s * 1.62, 1.7, 0], size: [0.24, 2.74, 0.24], bevel: 0.045, color: (f) => (f.axis === 0 && f.s === s ? mixc(p.wood[s > 0 ? 0 : 2], p.woodHi, 0.35) : vary(p.wood[s > 0 ? 0 : 2], rnd, 0.07)) });
    if (!lod) {
      // grain grooves + iron straps + wooden pegs
      for (const gx of [-0.07, 0.05]) addBox(vcol, { center: [s * 1.62 + gx, 1.72, 0.122], size: [0.035, 2.25, 0.016], bevel: 0, color: p.beam });
      for (const ry of [0.78, 2.24, 2.86]) addBox(vcol, { center: [s * 1.62, ry, 0], size: [0.29, 0.09, 0.29], bevel: 0.025, color: ry === 0.78 ? p.iron : p.ironHi });
      for (const py of [1.45, 2.07]) addBox(vcol, { center: [s * 1.62, py, 0.14], size: [0.09, 0.09, 0.06], bevel: 0.02, color: p.woodHi });
      // rake braces to tie beam
      addBeam(vcol, { from: [s * 1.62, 2.3, 0.34], to: [s * 1.5, 2.95, 1.0], width: 0.12, height: 0.12, bevel: 0.03, color: p.beam });
      addBeam(vcol, { from: [s * 1.62, 2.3, -0.34], to: [s * 1.5, 2.95, -1.0], width: 0.12, height: 0.12, bevel: 0.03, color: p.beam });
      addBox(vcol, { center: [s * 1.62, 2.62, 0], size: [0.34, 0.2, 0.34], bevel: 0.04, color: p.beam });
      addBox(vcol, { center: [s * 1.62, 2.62, 0.18], size: [0.14, 0.12, 0.05], bevel: 0.02, color: p.woodHi });
    }
  }
  // top tie beam + proper ridge beam (along Z under ridge cap) + carved beam ends
  addBox(vcol, { center: [0, 3.0, 0], size: [4.05, 0.24, 0.26], bevel: 0.05, color: vary(p.beam, rnd, 0.05) });
  if (!lod) {
    for (const s of [-1, 1]) {
      addBox(vcol, { center: [s * 2.08, 3.0, 0], size: [0.14, 0.34, 0.36], bevel: 0.04, color: p.beam });
      addBox(vcol, { center: [s * 1.7, 3.0, 0.145], size: [0.1, 0.1, 0.05], bevel: 0.02, color: p.woodHi });
    }
    addBox(vcol, { center: [0, 3.03, 0.14], size: [0.16, 0.16, 0.05], bevel: 0.03, color: p.woodHi });
  }
  addBox(vcol, { center: [0, 3.9, 0], size: [0.2, 0.24, 3.56], bevel: 0.045, color: (f) => (f.axis === 2 && Math.abs(f.s) === 1 ? p.woodHi : vary(p.beam, rnd, 0.05)) });

  // ── PITCHED SHINGLE ROOF: 2 slopes meeting at ridge, rafters/purlins, flush lapped rows, ridge cap, finials, moss ──
  if (!lod) {
    const ang = Math.atan2(4.0 - 2.92, 2.2) / DEG; // ~26°
    // rafters under each slope (4 per side) + ridge purlin + eave purlin
    for (const s of [-1, 1]) {
      for (const rz of [-1.45, -0.5, 0.5, 1.45]) {
        addBeam(vcol, { from: [s * 2.12, 2.94, rz], to: [s * 0.04, 3.94, rz], width: 0.12, height: 0.15, bevel: 0.028, color: vary(p.beam, rnd, 0.07) });
      }
      addBeam(vcol, { from: [s * 2.06, 2.98, -1.55], to: [s * 2.06, 2.98, 1.55], width: 0.13, height: 0.14, bevel: 0.03, color: p.beam });
    }
    for (const e of [-1, 1]) addBox(vcol, { center: [0, 3.9, e * 1.58], size: [0.26, 0.24, 0.16], bevel: 0.04, color: p.beam });
    for (const s of [-1, 1]) {
      const cx = s * 1.1, cy = 3.46;
      // NOTE: addBox basis rows are the world axes of local X/Y/Z -> eulerBasis([0,0,s*ang]) gives a proper /\ gable (peak at centre)
      const RB = eulerBasis([0, 0, s * ang]);
      const rToWorld = (lx, ly) => [cx + RB[0][0] * lx + RB[1][0] * ly, cy + RB[0][1] * lx + RB[1][1] * ly];
      // roof deck slab
      addBox(vcol, { center: [cx, cy, 0], size: [2.9, 0.1, 3.32], bevel: 0.03, color: vary(p.roofDark, rnd, 0.06), basis: RB });
      // shingle rows: 5 rows × 6 cols, staggered, lapped (ridge rows sit proud), flush on deck (no gap)
      for (let r = 0; r < 5; r += 1) {
        for (let c = 0; c < 6; c += 1) {
          if (hash3(r * 7 + c, s + 2, 9) > 0.94) continue; // missing shingle reveals dark deck
          const u = (r + 0.5) / 5;
          const zOff = (c - 2.5 + (r % 2 ? 0.25 : 0)) * (2.84 / 6);
          const lx = (u - 0.5) * 2.78; const ly = 0.086 + (4 - r) * 0.006;
          const q = rToWorld(lx, ly);
          const rc = vary(p.roof[(r + c + (s > 0 ? 1 : 0)) % 5], rnd, 0.09);
          addBox(vcol, { center: [q[0], q[1], zOff], size: [0.66, 0.07, 0.5], bevel: 0.028, color: (f) => (f.axis === 2 && f.s * s < 0 ? scalec(rc, 0.74) : f.axis === 1 && f.s === 1 ? mixc(rc, p.roof[3], 0.25 * hash3(r, c, 5)) : rc), basis: RB });
        }
      }
      // bargeboards + eave fascia
      for (const e of [-1, 1]) addBeam(vcol, { from: [s * 2.24, 2.94, e * 1.6], to: [0.02, 4.0, e * 1.6], width: 0.1, height: 0.2, bevel: 0.025, color: p.beam });
      addBeam(vcol, { from: [s * 2.24, 2.93, -1.62], to: [s * 2.24, 2.93, 1.62], width: 0.1, height: 0.22, bevel: 0.025, color: p.beam });
      // moss patches tucked along the lower rows + one chipped shingle
      mossBlob(s * 1.72, 3.12, -0.85, 0.3, 0.08, 0.36, 20);
      mossBlob(s * 1.5, 3.24, 0.95, 0.24, 0.07, 0.3, -15);
    }
    // ridge cap + finials at both gable ends
    addBox(vcol, { center: [0, 4.19, 0], size: [0.5, 0.17, 3.6], bevel: 0.05, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(p.roofDark, p.roof[2], 0.4) : p.roofDark) });
    for (const e of [-1, 1]) {
      addBox(vcol, { center: [0, 4.3, e * 1.7], size: [0.64, 0.3, 0.24], bevel: 0.06, color: vary(p.beam, rnd, 0.05) });
      addSpike(vcol, { at: [0, 4.42, e * 1.7], dir: [0, 1, e * 0.25], len: 0.62, r: 0.14, sides: 5, color: p.woodHi, cap: false });
    }
  } else {
    addBox(vcol, { center: [1.1, 3.46, 0], size: [2.9, 0.1, 3.32], bevel: 0, color: p.roofDark, basis: eulerBasis([0, 0, 26]) });
    addBox(vcol, { center: [-1.1, 3.46, 0], size: [2.9, 0.1, 3.32], bevel: 0, color: p.roofDark, basis: eulerBasis([0, 0, -26]) });
    addBox(vcol, { center: [0, 4.16, 0], size: [0.44, 0.16, 3.56], bevel: 0, color: p.roofDark });
  }

  // ── WINCH: axle + iron rings + crank + grip; rope coils + drop rope; hanging bucket with staves, water, handle ──
  const axlePts = [[-1.72, 2.15, 0], [-1.0, 2.15, 0], [1.0, 2.15, 0], [1.72, 2.15, 0]];
  addTube(vcol, { points: axlePts, radii: [0.075, 0.105, 0.135, 0.095], sides: 8, color: vary(p.wood[1], rnd, 0.06), colorFn: (l) => vary(l === 1 ? p.beam : p.wood[1], rnd, 0.06) });
  addRing(vcol, { x: 1.72, y: 2.15, z: 0, R: 0.17, r: 0.045, sides: 6, tube: 4, color: p.iron });
  if (!lod) {
    addRing(vcol, { x: -1.72, y: 2.15, z: 0, R: 0.17, r: 0.045, sides: 6, tube: 4, color: p.iron });
    addBox(vcol, { center: [1.76, 2.15, 0], size: [0.12, 0.2, 0.2], bevel: 0.03, color: p.ironHi });
    addBox(vcol, { center: [1.78, 1.62, 0], size: [0.12, 0.12, 0.12], bevel: 0.025, color: p.iron });
  }
  addBeam(vcol, { from: [1.78, 2.15, 0], to: [1.78, 1.62, 0], width: 0.075, height: 0.085, bevel: 0.02, color: p.iron });
  addTube(vcol, { points: [[1.78, 1.62, 0], [2.06, 1.62, 0], [2.12, 1.62, 0]], radii: [0.055, 0.06, 0.04], sides: 6, color: vary(p.wood[2], rnd, 0.08), colorFn: (l) => vary(l === 0 ? p.woodHi : p.wood[2], rnd, 0.08) });
  for (let k = 0; k < (lod ? 2 : 6); k += 1) addRing(vcol, { x: -0.45 + k * 0.18, y: 2.15, z: 0, R: 0.14, r: 0.038, sides: 8, tube: 4, color: vary(k % 2 ? p.rope : p.ropeDark, rnd, 0.07) });
  addTube(vcol, { points: [[0.05, 2.15, 0.12], [0.05, 1.95, 0.14], [0.08, 1.55, 0.1]], radii: 0.036, sides: 5, color: p.rope, colorFn: (l) => vary(l % 2 ? p.rope : p.ropeDark, rnd, 0.08), cap: false });
  // bucket (turned staves via facet coloring, 2 iron bands, water inside, handle arc)
  const bx = 0.1, bz = 0.08, by = 0.78;
  addLathe(vcol, { x: bx, z: bz, y: 0, profile: [[0.2, by], [0.23, by + 0.1], [0.26, by + 0.22], [0.29, by + 0.42]], sides: 8, colFn: (t, u) => vary(mixc(p.bucket, p.wood[2], 0.25 + 0.5 * (Math.round(u * 8) % 2) * 0.5 + t * 0.25), rnd, 0.07), capTop: false, capBottom: true });
  addAnnulus(vcol, { x: bx, y: by + 0.42, z: bz, Ro: 0.29, Ri: 0.24, sides: 8, colFn: () => p.bucket });
  addLathe(vcol, { x: bx, z: bz, y: 0, profile: [[0.235, by + 0.34], [0.24, by + 0.41]], sides: 8, colFn: () => p.bucketBand, capTop: false, capBottom: false });
  addLathe(vcol, { x: bx, z: bz, y: 0, profile: [[0.278, by + 0.335], [0.285, by + 0.405]], sides: 8, colFn: () => p.bucketBand, capTop: false, capBottom: false });
  if (!lod) {
    addLathe(vcol, { x: bx, z: bz, y: 0, profile: [[0.245, by + 0.345], [0.0, by + 0.35]], sides: 8, colFn: () => mixc(p.water, p.waterHi, 0.45), capTop: false, capBottom: false });
    addBox(vcol, { center: [bx + 0.29, by + 0.38, bz], size: [0.05, 0.09, 0.09], bevel: 0.015, color: p.iron });
    addBox(vcol, { center: [bx - 0.29, by + 0.38, bz], size: [0.05, 0.09, 0.09], bevel: 0.015, color: p.iron });
  }
  for (const s of [-1, 1]) addBeam(vcol, { from: [bx + s * 0.28, by + 0.4, bz], to: [bx + s * 0.12, by + 0.62, bz], width: 0.03, height: 0.03, bevel: 0.008, color: p.iron });
  addBeam(vcol, { from: [bx - 0.14, by + 0.62, bz], to: [bx + 0.14, by + 0.62, bz], width: 0.035, height: 0.035, bevel: 0.008, color: p.iron });
  if (!lod) {
    addBlob(vcol, { center: [bx, by + 0.63, bz], radii: [0.07, 0.06, 0.07], seg: 5, rings: 3, color: p.ropeDark });
    addBeam(vcol, { from: [bx, by + 0.62, bz], to: [0.08, 1.56, 0.1], width: 0.03, height: 0.03, bevel: 0.008, color: p.rope });
  }
  // rope coil on ground + small second coil + grass tufts + flowers
  addRing(vcol, { x: -1.9, y: 0.06, z: 1.25, R: 0.3, r: 0.07, sides: 9, tube: 5, color: p.rope });
  addRing(vcol, { x: -1.9, y: 0.15, z: 1.25, R: 0.26, r: 0.065, sides: 9, tube: 5, color: p.ropeDark });
  if (!lod) {
    addRing(vcol, { x: -1.88, y: 0.235, z: 1.24, R: 0.23, r: 0.06, sides: 8, tube: 5, color: p.ropeLight });
    addRing(vcol, { x: -1.82, y: 0.06, z: 1.52, R: 0.2, r: 0.06, sides: 8, tube: 5, color: p.rope });
    for (const [fx, fz] of [[-1.2, 1.6], [1.05, 1.55], [1.5, -0.6], [-1.45, -0.75], [0.35, 1.7]]) {
      for (let k = 0; k < 3; k += 1) addSpike(vcol, { at: [fx, 0.05, fz], dir: [(k - 1) * 0.35, 1, (k % 2) * 0.25 - 0.1], len: 0.3 + 0.1 * (k % 2), r: 0.03, sides: 4, color: vary(p.leaf, rnd, 0.12), cap: false });
      if (fx > 0.2) for (let k = 0; k < 4; k += 1) { const fa = k * 90; addBlob(vcol, { center: [fx + Math.cos(fa * DEG) * 0.16, 0.26, fz + Math.sin(fa * DEG) * 0.16], radii: [0.085, 0.07, 0.085], seg: 5, rings: 3, color: k % 2 ? hex('#e0b040') : hex('#f0e090') }); }
    }
    // small fallen pail near the crate
    addLathe(vcol, { x: 1.55, z: -0.55, y: 0.04, profile: [[0.16, 0], [0.21, 0.12], [0.23, 0.3]], sides: 7, colFn: (t) => vary(mixc(p.wood[2], p.bucket, 0.4 + 0.3 * t), rnd, 0.07), capTop: false, capBottom: true });
    addLathe(vcol, { x: 1.55, z: -0.55, y: 0.04, profile: [[0.215, 0.2], [0.228, 0.27]], sides: 7, colFn: () => p.iron, capTop: false, capBottom: false });
  }
  if (!lod) { addCrate(vcol, { x: 2.05, y: 0, z: -1.35, rotY: 24, scale: 0.72 }); }
  else addBox(vcol, { center: [2.05, 0.35, -1.35], size: [0.78, 0.7, 0.78], bevel: 0, color: p.wood[1] });
  // hanging lantern on bracket (post, hook, iron cage + brass body + top cap)
  if (!lod) {
    addBox(vcol, { center: [-1.62, 2.72, 0.36], size: [0.05, 0.05, 0.62], bevel: 0.012, color: p.iron });
    addBox(vcol, { center: [-1.62, 2.78, 0.66], size: [0.05, 0.16, 0.05], bevel: 0.012, color: p.iron });
    addBox(vcol, { center: [-1.62, 2.5, 0.66], size: [0.21, 0.28, 0.21], bevel: 0.03, color: p.latch });
    addBox(vcol, { center: [-1.62, 2.67, 0.66], size: [0.28, 0.07, 0.28], bevel: 0.025, color: p.iron });
    addBox(vcol, { center: [-1.62, 2.34, 0.66], size: [0.24, 0.05, 0.24], bevel: 0.02, color: p.iron });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) addBox(vcol, { center: [-1.62 + sx * 0.1, 2.5, 0.66 + sz * 0.1], size: [0.022, 0.28, 0.022], bevel: 0, color: p.iron });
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
