// obelisk.mjs — sunken_obelisk: leaning half-submerged rune obelisk with glowing cyan rune bands,
// broken tip (pyramidion lies in the shallows), stepped half-sunk pedestal, rubble, coral, crystals,
// kelp + barnacles. Waterline y = 0.
// MATERIALS: world_vcol (matte 0.8) + documented world_glow (roughness 0.72, emissiveFactor
// [0.35, 0.85, 1.0]) for the rune glyphs, spine strips, collar band and fallen-tip runes.
// Render WITHOUT --vcol to keep the emissive material.
import {
  ColourMesh, LOD, hex, mixc, scalec, clamp01, vary, linearPalette, xformInto, basisFromY, mossBlob, crystalCluster, coralBranches,
  addBox, addBeam, addBlob, addSpike, addTube, addPost, addCrystal, addRock, addTaper,
  addPatina, barnacleCluster, seaweedStrand, rng, hash3, DEG, eulerBasis, applyBasis, vadd, vsub, vmul, vcross, vdot, vnorm,
} from '../lib_water.mjs';

export const PAL = {
  stone: ['#625e56', '#55514a', '#6f6a60', '#494640', '#5c584f', '#403d37'],
  pale: '#827d70', ochre: '#75603f', dark: '#22201d', groove: '#2d2b27',
  glow: ['#1a5478', '#2f8fb8', '#63cfee', '#d6f7ff'], glowBar: ['#2f8fb8', '#63cfee', '#a8ecfa', '#e6fcff'],
  crystalCyan: ['#1f5f86', '#3a9ec4', '#7fd8ee', '#e2f9ff'], crystalViolet: ['#4b3580', '#7a5cc0', '#b7a2ef', '#f0e8ff'],
  coral: { pink: ['#a0475a', '#d97a86', '#e9a6a8', '#f6d9d2'], orange: ['#a55a30', '#e08f58', '#efb47d', '#f8e0bd'] },
  moss: '#5f8a3c', mossDark: '#41632c', mossHi: '#83a54c', algae: ['#3f6b45', '#5a8a4a', '#2f5747', '#74a052', '#27473e'],
  barnacle: ['#d6d1bc', '#bdb8a2', '#e2ddc8', '#a8a38e'],
};
const P = linearPalette(PAL);
for (const k of ['glow', 'glowBar', 'crystalCyan', 'crystalViolet', 'algae', 'barnacle']) delete P[k];
P.glowBar = PAL.glowBar.map((h) => hex(h)); P.crystalCyan = PAL.crystalCyan.map((h) => hex(h)); P.crystalViolet = PAL.crystalViolet.map((h) => hex(h));
P.algae = PAL.algae.map((h) => hex(h)); P.barnacle = PAL.barnacle.map((h) => hex(h));
P.coral = Object.fromEntries(Object.entries(PAL.coral).map(([k, v]) => [k, v.map((h) => hex(h))]));

function quadOut(mesh, pts, cols, out) {
  const n = vcross(vsub(pts[1], pts[0]), vsub(pts[2], pts[0]));
  const P4 = vdot(n, out) < 0 ? [pts[0], pts[3], pts[2], pts[1]] : pts;
  const C4 = vdot(n, out) < 0 ? [cols[0], cols[3], cols[2], cols[1]] : cols;
  mesh.tri(P4[0], P4[1], P4[2], [C4[0], C4[1], C4[2]]);
  mesh.tri(P4[0], P4[2], P4[3], [C4[0], C4[2], C4[3]]);
}

export function buildObelisk(lod) {
  const rnd = rng(7381);
  const vcol = new ColourMesh();
  const glow = new ColourMesh();

  // ── LEANING SHAFT: built in a local frame (y along the shaft, square faces ±X/±Z) then tipped
  const P0 = [-0.72, 0.36, 0.02];
  const w = vnorm([0.52, 1, 0.14]);
  const MB = basisFromY(w, [0, 0, 1]);
  const sh = new ColourMesh(); const shGlow = new ColourMesh();
  const S = (y) => 0.66 - 0.06 * y; // half-width taper
  const bands = [0, 0.14, 0.34, 1.05, 1.75, 2.45, 3.1, 3.7, 4.05, 4.24];
  const ring = (y, idx) => {
    let s = S(y); if (y <= 0.14) s *= 1.13; // base flare
    const j = lod ? 0 : 1;
    const c = [
      [s * (1 + (hash3(idx, 1, 3) - 0.5) * 0.04 * j), y, s * (1 + (hash3(idx, 2, 3) - 0.5) * 0.04 * j)],
      [s * (1 + (hash3(idx, 3, 5) - 0.5) * 0.04 * j), y, -s * (1 + (hash3(idx, 4, 5) - 0.5) * 0.04 * j)],
      [-s * (1 + (hash3(idx, 5, 7) - 0.5) * 0.04 * j), y, -s * (1 + (hash3(idx, 6, 7) - 0.5) * 0.04 * j)],
      [-s * (1 + (hash3(idx, 7, 9) - 0.5) * 0.04 * j), y, s * (1 + (hash3(idx, 8, 9) - 0.5) * 0.04 * j)],
    ];
    if (idx === bands.length - 1) { // jagged broken top: tilt/drop alternate corners
      c[0][1] -= 0.34; c[2][1] -= 0.12; c[1][1] += 0.05; c[3][1] -= 0.42;
      c[0][0] += 0.1; c[0][2] += 0.08; c[3][2] -= 0.12;
    }
    return c;
  };
  const rings = bands.map((y, i) => ring(y, i));
  const bandsList = lod ? [0, 2, 4, 6, 8, 9] : bands.map((_, i) => i);
  for (let bi = 0; bi + 1 < bandsList.length; bi += 1) {
    const k0 = bandsList[bi], k1 = bandsList[bi + 1];
    const R0 = rings[k0], R1 = rings[k1];
    for (let f = 0; f < 4; f += 1) {
      const g = (f + 1) % 4; const out = [0.5 * (R0[f][0] + R0[g][0]), 0, 0.5 * (R0[f][2] + R0[g][2])];
      const yMid = (bands[k0] + bands[k1]) / 2;
      const streak = hash3(f * 3 + 1, bi, 11);
      let col = vary(P.stone[(f * 2 + bi + 2) % P.stone.length], rnd, 0.07);
      if (streak > 0.74) col = mixc(col, P.ochre, 0.3); else if (streak < 0.2) col = scalec(col, 0.86);
      if (bi === 0) col = scalec(mixc(col, P.dark, 0.25), 0.92);
      // carved sunken rune channel: faces +Z (f=0) and -Z (f=2) carry darker band colour behind glyphs
      const runeFace = (f === 0 || f === 2) && yMid > 0.5 && yMid < 3.6;
      const cA = runeFace ? mixc(col, P.groove, 0.42) : col, cB = runeFace ? mixc(col, P.groove, 0.3) : mixc(col, P.pale, 0.14);
      quadOut(sh, [R0[f], R0[g], R1[g], R1[f]], [cB, cB, cA, cA], out);
    }
  }
  // thin carved banding grooves wrapping the shaft (dark vcol boxes) at two heights
  for (const gy of lod ? [1.4] : [1.38, 2.78]) {
    const s = S(gy) + 0.006;
    for (let f = 0; f < 4; f += 1) {
      const B = eulerBasis([0, f * 90, 0]);
      addBox(sh, { center: vadd(applyBasis(B, [0, gy, s]), [0, 0, 0]), size: [s * 2.02, 0.06, 0.03], bevel: 0, color: P.groove, basis: B });
    }
  }
  // glow rune glyphs on the +Z (f0) and -Z (f2) faces: vertical spine + 6 runes per face (composed of bars)
  const runeYs = lod ? [1.0, 2.0, 3.0] : [0.86, 1.28, 1.72, 2.16, 2.6, 3.04, 3.46];
  const glyphs = [[[0.2, 0.045], [0.045, 0.2]], [[0.18, 0.05], [0.05, 0.14], [0.12, 0.05]], [[0.045, 0.22], [0.18, 0.045]], [[0.16, 0.045], [0.045, 0.18], [0.16, 0.045]], [[0.045, 0.2], [0.14, 0.05]], [[0.2, 0.05], [0.1, 0.05], [0.05, 0.16]]];
  for (const fz of [1, -1]) {
    for (let ry = 0; ry < runeYs.length; ry += 1) {
      const y = runeYs[ry]; const s = S(y);
      const g = glyphs[ry % glyphs.length];
      let acc = -0.11;
      for (let b = 0; b < g.length; b += 1) {
        const [gw, gh] = g[b];
        if (b > 0) acc += gh * 0.5 + 0.055;
        const gx = (b % 2 === 0 ? 1 : -1) * (ry % 2 === 0 ? 0.11 : -0.11) * (b === 0 ? 0 : 1);
        const cy = y + (b === 0 ? acc + gh * 0.5 : acc + gh * 0.5);
        const col = P.glowBar[(ry + b + (fz > 0 ? 0 : 1)) % P.glowBar.length];
        addBox(shGlow, { center: [gx, cy, fz * (s + 0.022)], size: [gw, gh, 0.035], bevel: 0, color: col });
      }
    }
    // spine strip + broken-edge crack glow
    addBox(shGlow, { center: [0, 2.2, fz * (S(2.2) + 0.02)], size: [0.04, 2.75, 0.03], bevel: 0, color: P.glowBar[1], basis: eulerBasis([Math.atan2(S(0.5) - S(3.5), 3.0) / DEG * fz, 0, 0]) });
  }
  // glow collar band at y = 1.52 wrapping all 4 faces
  if (!lod) for (let f = 0; f < 4; f += 1) {
    const cy = 1.52; const s = S(cy) + 0.02; const B = eulerBasis([0, f * 90, 0]);
    addBox(shGlow, { center: applyBasis(B, [0, cy, s]), size: [s * 2.0, 0.07, 0.035], bevel: 0, color: P.glowBar[2], basis: B });
    addBox(shGlow, { center: applyBasis(B, [0, cy + 0.12, s - 0.01]), size: [s * 1.4, 0.045, 0.03], bevel: 0, color: P.glowBar[1], basis: B });
  }
  // broken shaft crown (local): dark fractured cap + 3 stone shards
  addBlob(sh, { center: [0.05, 4.12, -0.02], radii: [0.42, 0.16, 0.4], seg: 7, rings: 3, rot: [8, 0, -6], color: P.stone[3], colorFn: (c, n) => scalec(mixc(P.stone[3], P.pale, 0.2 * clamp01(n[1] * 0.5 + 0.5)), 0.9) });
  for (let q = 0; q < (lod ? 2 : 4); q += 1) {
    const a = q * 1.6 + 0.4;
    addSpike(sh, { at: [Math.cos(a) * 0.24, 4.0 + 0.1 * (q % 2), Math.sin(a) * 0.24], dir: [Math.cos(a) * 0.35, 1, Math.sin(a) * 0.35], len: 0.3 + 0.26 * hash3(q, 2, 8), r: 0.17, sides: 4, color: vary(P.stone[(q + 2) % 6], rnd, 0.08), tipColor: P.pale, cap: false });
  }
  xformInto(vcol, sh, MB, P0);
  xformInto(glow, shGlow, MB, P0);
  const L2W = (p) => vadd(applyBasis(MB, p), P0);

  // ── STEPPED PEDESTAL half sunk (3 tiers, block-built, broken front corner, glow band on the top tier)
  const block = (cx, y0, y1, cz, sx, sz, ci, yaw = 0) => addBox(vcol, {
    center: [cx, (y0 + y1) / 2, cz], size: [sx, y1 - y0, sz], bevel: 0.07, basis: eulerBasis([0, yaw, 0]),
    color: (f) => (f.axis === 1 && f.s === 1 ? mixc(vary(P.stone[ci % 6], rnd, 0.07), P.pale, 0.22) : f.axis === 1 && f.s === -1 ? scalec(P.stone[ci % 6], 0.7) : vary(P.stone[ci % 6], rnd, 0.07)), edgeColor: (b) => scalec(b, 1.09),
  });
  // bottom tier (submerged, 2x2 blocks)
  block(-1.28, -1.6, -0.72, 0.0, 1.3, 2.7, 3); block(0.04, -1.6, -0.72, 0.0, 1.3, 2.7, 1);
  // second tier
  block(-1.2, -0.72, -0.14, 0.0, 1.08, 2.24, 4); block(0.0, -0.72, -0.14, 0.0, 1.14, 2.24, 2);
  // top tier (proud of water) with broken front-right corner chunk
  block(-1.02, -0.14, 0.4, 0.0, 0.86, 1.84, 1, 0.6); block(-0.2, -0.14, 0.42, -0.42, 0.8, 0.94, 5); block(-0.2, -0.14, 0.3, 0.45, 0.74, 0.86, 0, -2);
  if (!lod) {
    // carved glow rune strip on the pedestal front face + little step blocks
    for (let q = 0; q < 3; q += 1) addBox(glow, { center: [-0.84 + q * 0.26, 0.14, 0.93], size: [0.16, 0.06, 0.03], bevel: 0, color: P.glowBar[q % 3] });
    addBox(glow, { center: [-0.6, 0.14, 0.932], size: [0.66, 0.035, 0.025], bevel: 0, color: P.glowBar[0] });
    // chipped corner chunks
    addRock(vcol, rnd, { x: 0.72, z: 0.98, y: -0.12, rx: 0.34, ry: 0.26, rz: 0.3, color: vary(P.stone[2], rnd, 0.09), seg: 6, rings: 3, jit: 0.34 });
    addRock(vcol, rnd, { x: 0.55, z: -1.0, y: -0.2, rx: 0.3, ry: 0.24, rz: 0.28, color: vary(P.stone[4], rnd, 0.09), seg: 6, rings: 3, jit: 0.34 });
  }

  // ── FALLEN PYRAMIDION (broken tip) lying half in the water in front-right, with glow runes
  {
    const tipBase = [2.02, 0.06, 1.62];
    const tipDir = vnorm([-0.72, 0.36, -0.5]);
    if (!lod) {
      addBox(vcol, { center: vadd(tipBase, [0.08, -0.02, 0.05]), size: [0.72, 0.62, 0.72], bevel: 0.08, basis: eulerBasis([16, 34, -22]), color: (f) => (f.axis === 1 && f.s === 1 ? mixc(P.stone[2], P.pale, 0.25) : vary(P.stone[1], rnd, 0.07)), edgeColor: (b) => scalec(b, 1.09) });
      addSpike(vcol, { at: vadd(tipBase, [-0.2, 0.16, -0.12]), dir: tipDir, len: 0.66, r: 0.44, sides: 4, color: vary(P.stone[3], rnd, 0.08), tipColor: P.pale, cap: true });
      // broken rune bars still glowing on the fallen block
      addBox(glow, { center: [1.86, 0.34, 1.92], size: [0.3, 0.05, 0.04], bevel: 0, color: P.glowBar[2], basis: eulerBasis([16, 34, -22]) });
      addBox(glow, { center: [1.98, 0.36, 1.86], size: [0.05, 0.2, 0.04], bevel: 0, color: P.glowBar[1], basis: eulerBasis([16, 34, -22]) });
    } else {
      addBox(vcol, { center: [2.05, 0.05, 1.62], size: [0.72, 0.62, 0.72], bevel: 0, basis: eulerBasis([16, 34, -22]), color: P.stone[2] });
      addSpike(vcol, { at: [1.86, 0.2, 1.5], dir: tipDir, len: 0.6, r: 0.42, sides: 4, color: P.stone[3], cap: true });
    }
  }

  // ── RUBBLE, CORAL, CRYSTALS, KELP, MOSS, BARNACLES
  if (!lod) {
    const rub = [[-2.15, -0.1, 0.95, 0.4, 0.3, 0.36], [-2.25, -0.18, -0.65, 0.44, 0.32, 0.38], [0.95, -0.16, -1.25, 0.36, 0.28, 0.32], [1.3, -0.2, 0.62, 0.34, 0.26, 0.3], [-0.75, -0.1, 1.42, 0.3, 0.22, 0.28], [0.72, -0.14, 1.32, 0.26, 0.2, 0.24], [-1.9, -0.05, 0.2, 0.3, 0.22, 0.3]];
    for (let q = 0; q < rub.length; q += 1) { const [x, y, z, rx, ry, rz] = rub[q]; addRock(vcol, rnd, { x, z, y, rx, ry, rz, color: vary(P.stone[(q + 1) % 6], rnd, 0.09), seg: 6, rings: 3, jit: 0.34 }); }
    // broken shaft blocks half-sunk on the left
    addBox(vcol, { center: [-2.0, 0.16, 0.72], size: [0.66, 0.42, 0.56], bevel: 0.06, basis: eulerBasis([10, 24, 14]), color: vary(P.stone[2], rnd, 0.07), edgeColor: (b) => scalec(b, 1.08) });
    // coral clusters at the waterline of the pedestal + fallen block
    coralBranches(vcol, rnd, { base: [-1.62, -0.1, 1.06], height: 0.62, r: 0.065, colors: P.coral.pink, forks: 4, spread: 0.6 });
    coralBranches(vcol, rnd, { base: [0.92, 0.1, -0.96], height: 0.4, r: 0.055, colors: P.coral.orange, forks: 3, spread: 0.55 });
    coralBranches(vcol, rnd, { base: [2.32, 0.12, 1.5], height: 0.36, r: 0.05, colors: P.coral.pink, forks: 3, spread: 0.55 });
    // aether crystals (vcol) sprouting from the pedestal crack & the fallen tip
    crystalCluster(vcol, rnd, { base: [0.12, 0.34, 0.86], n: 5, len: 0.72, spread: 0.26, r: 0.1, colors: P.crystalCyan, dirBias: [0.25, 1, 0.35] });
    crystalCluster(vcol, rnd, { base: [2.42, 0.16, 1.86], n: 4, len: 0.55, spread: 0.22, r: 0.085, colors: P.crystalViolet, dirBias: [0.4, 1, 0.3] });
    // moss cushions on pedestal steps, fallen block, fallen tip, rubble
    for (const [x, y, z, rx, ry, rz] of [[-1.25, 0.42, 0.72, 0.34, 0.08, 0.3], [-1.3, 0.36, -0.62, 0.3, 0.08, 0.3], [-0.15, 0.43, -0.78, 0.32, 0.08, 0.28], [-2.02, 0.38, 0.72, 0.3, 0.08, 0.24], [2.06, 0.36, 1.52, 0.3, 0.08, 0.26], [-2.15, 0.2, 1.0, 0.28, 0.08, 0.22]]) mossBlob(vcol, rnd, { x, y, z, rx, ry, rz, rotY: hash3(x, z, 4) * 180, light: P.moss, dark: P.mossDark });
    // grass tufts on the pedestal
    for (const [x, y, z] of [[-1.42, 0.4, 0.1], [0.12, 0.34, 0.8], [-0.4, 0.44, -0.82]]) for (let q = 0; q < 3; q += 1) {
      addSpike(vcol, { at: [x + (q - 1) * 0.08, y, z], dir: [(q - 1) * 0.4, 1, (q % 2) * 0.3 - 0.15], len: 0.3 + 0.08 * (q % 2), r: 0.03, sides: 4, color: vary(P.mossHi, rnd, 0.1), cap: false });
    }
    // kelp draped from the leaning shaft & pedestal edges
    const ka = P.algae;
    const kelpList = [[L2W([0.55, 3.3, 0.5]), 1.7, 0], [L2W([-0.6, 2.6, 0.45]), 1.45, 1], [L2W([0.5, 2.0, -0.55]), 1.2, 0], [L2W([0.35, 4.0, 0.3]), 1.3, 2], [L2W([-0.5, 1.5, -0.5]), 0.9, 1], [[-1.7, 0.3, 0.95], 0.7, 0], [[0.55, 0.25, 1.22], 0.6, 1]];
    for (const [from, ln, cc] of kelpList) {
      seaweedStrand(vcol, rnd, { from, dir: [0.05 * (rnd() - 0.5), -1, 0.05 * (rnd() - 0.5)], len: ln, width: 0.13, sway: 0.2, segs: 4, color: ka[cc % 2], hi: ka[3], tip: ka[4] });
    }
    // barnacles around the waterline of pedestal, shaft base, fallen block & tip
    for (const [x, y, z, n, sp, s] of [[-1.45, 0.0, 1.1, 8, 0.32, 0.065], [0.45, 0.05, 1.12, 7, 0.3, 0.062], [-1.5, 0.02, -1.12, 7, 0.3, 0.062], [0.9, 0.1, 1.15, 7, 0.28, 0.06], [L2W([0.66, 0.8, 0.3])[0], L2W([0.66, 0.8, 0.3])[1], L2W([0.66, 0.8, 0.3])[2], 6, 0.26, 0.06], [2.5, 0.12, 1.3, 6, 0.26, 0.06]]) {
      barnacleCluster(vcol, rnd, { x, y, z, n, spread: sp, s, colors: P.barnacle });
    }
  } else {
    for (let q = 0; q < 3; q += 1) { const [x, y, z, rx, ry, rz] = [[-2.15, -0.1, 0.95, 0.4, 0.3, 0.36], [0.95, -0.16, -1.25, 0.36, 0.28, 0.32], [1.3, -0.2, 0.62, 0.34, 0.26, 0.3]][q]; addRock(vcol, rnd, { x, z, y, rx, ry, rz, color: P.stone[q + 1], seg: 5, rings: 3, jit: 0.3 }); }
  }

  // ── WATERLINE PATINA (vcol only; glow untouched)
  addPatina(vcol, {
    bandTop: 0.42, algae: hex('#44724c'), algae2: hex('#2b5848'), deep: hex('#132b2b'), soak: 0.7, algaeAmt: 0.6, deepY: -1.0, deepAmt: 0.72,
    crust: hex('#cfcab5'), crustMin: -1.5, crustMax: 0.56, crustScale: 1.7, crustThresh: 0.86, crustAmt: 0.68, seed: 73,
  });

  const colliders = [
    { center: [-0.66, -0.08, 0.0], size: [1.95, 1.0, 1.95], label: 'pedestal_top' },
    { center: [0.22, 1.5, 0.15], size: [1.7, 2.6, 1.5], label: 'shaft_lower' },
    { center: [0.8, 3.05, 0.42], size: [1.5, 2.3, 1.4], label: 'shaft_upper' },
    { center: [2.02, 0.16, 1.64], size: [1.1, 0.75, 1.0], label: 'fallen_tip' },
  ];
  return { vcol, glow, colliders };
}

export const DEF = {
  key: 'obelisk', id: 'sunken_obelisk', rootName: 'SunkenObelisk', kind: 'water_prop',
  name: 'Sunken Rune Obelisk',
  budget: 4500, lodDist: 130,
  build: buildObelisk, glowEmissive: [0.35, 0.85, 1.0],
  meta: {
    region_tag: 'CRYSTAL_HIGHLANDS', placement: 'flooded ruin / coastal shelf in CRYSTAL_HIGHLANDS near sunken_citadel; stands at WATER_Y = -2.0 with pedestal tiers sunk below the waterline',
    footprint: { width: 5.6, depth: 4.4, note: 'pedestal 2.7 m square at the origin leaning toward +X; fallen pyramidion tip + crystals reach (2.6, 1.9)' },
    silhouette_note: '27°-leaning square rune obelisk (shaft tip ~+4.5 m) with carved glowing cyan rune columns on two faces, spine strips + collar band, jagged broken crown; broken pyramidion tip with runes lying half in the water; stepped half-sunk pedestal; coral, aether crystals, kelp',
    waterline_story: 'bottom pedestal tier submerged (-1.6 m), second tier below water, top tier +0.40 m proud; algae band, barnacle crust, coral + crystals at the waterline; fallen tip half submerged',
    materials_note: '2 materials: world_vcol (matte, roughness 0.8) + world_glow (roughness 0.72, emissiveFactor [0.35, 0.85, 1.0]) for rune glyph bars, spine strips, collar band, pedestal rune strip and fallen-tip runes. Render WITHOUT --vcol to keep the emissive material.',
    colliders_note: '4 box colliders: pedestal_top (walkable top y = +0.42), shaft_lower, shaft_upper (AABB steps along the leaning shaft), fallen_tip. Lower pedestal tiers (-1.6..-0.14), rubble, coral, crystals and kelp are swim-through / non-colliding.',
    swim_through: ['lower pedestal tiers below y = 0', 'rubble', 'coral', 'crystals', 'kelp'],
    lod_note: 'LOD1 authored: 6 shaft bands without banding grooves/collar band (runes = 3 per face), 2 crown shards, plain block pedestal, box+pyramid fallen tip, 3 rubble rocks; no coral/crystal/kelp/moss/barnacles',
  },
};
