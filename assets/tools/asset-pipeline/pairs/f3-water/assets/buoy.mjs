// buoy.mjs — tide_lantern_buoy: floating aether-glow beacon buoy. Painted red/white float, iron rub
// rail + rivets, bronze mast, cage of curved ribs around a CRYSTAL-HIGHLANDS cyan aether gem, cap +
// halo ring, mooring eye + chain to a half-buried anchor stone. Waterline y = 0.
// MATERIALS: world_vcol (matte, roughness 0.8) + documented world_glow (roughness 0.72, emissive
// factor [0.45, 0.86, 1.0]) for the gem, inner orb, halo rings and glyph studs. Render WITHOUT --vcol.
import {
  ColourMesh, LOD, hex, mixc, scalec, clamp01, vary, linearPalette,
  addBox, addBeam, addBlob, addSpike, addTube, addLathe, addRing, addLoop, addPost, addCrystal, addRock, addTaper,
  addPatina, barnacleCluster, seaweedStrand, rng, hash3, DEG, eulerBasis, vadd, vsub, vmul, vnorm, vlerp,
} from '../lib_water.mjs';

export const PAL = {
  white: '#cfc9b6', white2: '#ddd7c4', red: '#b53d2c', redDark: '#7e2a24', iron: ['#33343b', '#4d4e57', '#28292f'],
  bronze: ['#7c5f2f', '#9c7c3c', '#5f4722', '#b89650'], deck: '#4a3a2a', anchor: ['#5a554d', '#48443d', '#666056'],
  glass: ['#1f5f86', '#3a9ec4', '#8fe0f2', '#ecfcff'], hot: ['#3aa6cc', '#7fe0f5', '#c9f6ff', '#ffffff'],
  algae: ['#3f6b45', '#5a8a4a', '#2f5747', '#74a052', '#27473e'], barnacle: ['#d6d1bc', '#bdb8a2', '#e2ddc8', '#a8a38e'],
  moss: '#5e853a', mossDark: '#3f5a2a',
};
const P = linearPalette(PAL);
for (const k of ['glass', 'hot', 'algae', 'barnacle']) delete P[k];
P.glass = PAL.glass.map((h) => hex(h)); P.hot = PAL.hot.map((h) => hex(h)); P.algae = PAL.algae.map((h) => hex(h)); P.barnacle = PAL.barnacle.map((h) => hex(h));

export function buildBuoy(lod) {
  const rnd = rng(7371);
  const vcol = new ColourMesh();
  const glow = new ColourMesh();

  // ── FLOAT: 12-sided lathe, red/white painted bands (per-facet painted-plate variation)
  const prof = [[0.26, -0.66], [0.46, -0.5], [0.6, -0.2], [0.64, 0.08], [0.56, 0.32], [0.44, 0.45], [0.36, 0.5]];
  addLathe(vcol, {
    profile: prof, sides: 12,
    colFn: (t, u) => {
      const fi = Math.round(u * 12) % 12; const plate = 0.9 + 0.16 * ((fi * 7) % 3 === 0 ? 1 : 0.5);
      let c;
      if (t < 0.16) c = P.redDark; else if (t < 0.4) c = P.red; else if (t < 0.62) c = P.white; else if (t < 0.78) c = P.red; else c = P.white2;
      return scalec(mixc(c, t < 0.3 ? P.iron[0] : P.white, 0.12 * hash3(fi, 3, 9)), plate);
    }, capTop: false, capBottom: true,
  });
  // iron rub rail around the waterline + rivets + wood/iron deck cap
  addLathe(vcol, { profile: [[0.655, 0.02], [0.675, 0.05], [0.675, 0.12], [0.655, 0.15]], sides: 12, colFn: (t, u) => vary(P.iron[Math.round(u * 12) % 3], rnd, 0.06), capTop: false, capBottom: false });
  addLathe(vcol, { profile: [[0.06, 0.5], [0.36, 0.5], [0.38, 0.54], [0.3, 0.58], [0.02, 0.6]], sides: 12, colFn: (t) => vary(mixc(P.deck, P.bronze[0], 0.25 * (t < 0.5 ? 1 : 0)), rnd, 0.07), capTop: true, capBottom: false });
  if (!lod) {
    for (let q = 0; q < 10; q += 1) {
      const a = (q / 10) * Math.PI * 2; const r = 0.675;
      addBox(vcol, { center: [Math.cos(a) * r, 0.085, Math.sin(a) * r], size: [0.07, 0.06, 0.07], bevel: 0, color: vary(P.bronze[2], rnd, 0.1), basis: eulerBasis([0, -a / DEG, 0]) });
    }
    // painted glyph studs around the white band (dull cyan vcol, plus 4 real glow studs)
    for (let q = 0; q < 8; q += 1) {
      const a = (q / 8) * Math.PI * 2 + 0.2; const r = 0.6;
      addBox(vcol, { center: [Math.cos(a) * r, 0.25, Math.sin(a) * r], size: [0.11, 0.11, 0.03], bevel: 0, color: P.bronze[1], basis: eulerBasis([0, 90 - a / DEG, 0]) });
    }
  }

  // ── BRONZE MAST + GUARD RINGS + LADDER RUNGS
  addPost(vcol, rnd, { a: [0, 0.55, 0], b: [0, 1.72, 0], r0: 0.085, r1: 0.065, sides: lod ? 5 : 7, colors: P.bronze, jitter: 0.02, capStart: false, capEnd: false });
  addLathe(vcol, { y: 0.58, profile: [[0.16, 0], [0.2, 0.05], [0.12, 0.12]], sides: 8, colFn: () => vary(P.bronze[2], rnd, 0.07), capTop: false, capBottom: false });
  for (const ry of [0.96, 1.3]) {
    addRing(vcol, { x: 0, y: ry, z: 0, R: 0.2 - (ry - 0.96) * 0.12, r: 0.028, sides: lod ? 6 : 9, tube: 4, color: vary(P.bronze[1], rnd, 0.08) });
    if (!lod) for (let q = 0; q < 4; q += 1) {
      const a = (q / 4) * Math.PI * 2 + 0.4;
      const rr = 0.2 - (ry - 0.96) * 0.12;
      addBeam(vcol, { from: [Math.cos(a) * 0.07, ry, Math.sin(a) * 0.07], to: [Math.cos(a) * rr, ry, Math.sin(a) * rr], width: 0.028, height: 0.028, bevel: 0, color: P.bronze[2] });
    }
  }
  if (!lod) for (let q = 0; q < 4; q += 1) addBox(vcol, { center: [0.105, 0.76 + q * 0.14, 0], size: [0.16, 0.03, 0.05], bevel: 0, color: P.bronze[1] });

  // ── LANTERN CAGE: lower collar, curved ribs, cap, finial, halo ring
  addLathe(vcol, { y: 0, profile: [[0.1, 1.7], [0.25, 1.74], [0.28, 1.82], [0.22, 1.86]], sides: 8, colFn: (t, u) => vary(P.bronze[(Math.round(u * 8) + 1) % 3], rnd, 0.07), capTop: false, capBottom: true });
  const ribs = 4;
  for (let q = 0; q < ribs; q += 1) {
    const a = (q / ribs) * Math.PI * 2 + Math.PI / 4; const ca = Math.cos(a), sa = Math.sin(a);
    addTube(vcol, { points: [[ca * 0.24, 1.84, sa * 0.24], [ca * 0.315, 2.02, sa * 0.315], [ca * 0.3, 2.2, sa * 0.3], [ca * 0.2, 2.32, sa * 0.2]], radii: 0.026, sides: lod ? 3 : 4, color: P.bronze[1], colorFn: (l) => vary(P.bronze[l % 3], rnd, 0.08), cap: false });
    if (!lod) addBox(vcol, { center: [ca * 0.318, 2.02, sa * 0.318], size: [0.06, 0.06, 0.06], bevel: 0, color: P.bronze[3], basis: eulerBasis([0, 45, 0]) });
  }
  addLathe(vcol, { y: 0, profile: [[0.22, 2.32], [0.3, 2.36], [0.22, 2.44], [0.1, 2.56], [0.05, 2.66], [0.03, 2.76]], sides: 8, colFn: (t, u) => vary(P.bronze[(Math.round(u * 8) + 1) % 4], rnd, 0.07), capTop: true, capBottom: true });
  addSpike(vcol, { at: [0, 2.74, 0], dir: [0, 1, 0], len: 0.26, r: 0.04, sides: 4, color: P.bronze[3], cap: false });
  if (!lod) addRing(vcol, { x: 0, y: 2.9, z: 0, R: 0.11, r: 0.022, sides: 8, tube: 4, color: P.bronze[3] });

  // ── GLOW ACCENT (world_glow): faceted aether gem + inner orb + 2 halo rings + 4 studs on the float
  addCrystal(glow, { at: [0, 1.82, 0], dir: [0, 1, 0], len: 0.56, r: 0.15, sides: 6, colors: P.hot, phase: 0.3 });
  addBlob(glow, { center: [0, 2.04, 0], radii: [0.11, 0.2, 0.11], seg: 6, rings: 4, color: P.hot[1] });
  addRing(glow, { x: 0, y: 1.98, z: 0, R: 0.27, r: 0.022, sides: 10, tube: 4, color: P.hot[2] });
  if (!lod) {
    addRing(glow, { x: 0, y: 2.14, z: 0, R: 0.24, r: 0.018, sides: 10, tube: 4, color: P.hot[1] });
    for (let q = 0; q < 4; q += 1) {
      const a = (q / 4) * Math.PI * 2; const ca = Math.cos(a), sa = Math.sin(a);
      addCrystal(glow, { at: [ca * 0.1, 1.76, sa * 0.1], dir: vnorm([ca * 0.5, 1, sa * 0.5]), len: 0.11, r: 0.035, sides: 4, colors: P.hot, phase: q * 0.4 });
      addBox(glow, { center: [ca * 0.615, 0.25, sa * 0.615], size: [0.075, 0.075, 0.02], bevel: 0, color: P.hot[1], basis: eulerBasis([0, 90 - a / DEG, 0]) });
    }
  }

  // ── MOORING EYE, CHAIN TO ANCHOR STONE, KELP, BARNACLES
  const eye = [0.68, 0.16, 0.08];
  addLoop(vcol, { points: Array.from({ length: 8 }, (_, k) => { const a = (k / 8) * Math.PI * 2; return [eye[0], eye[1] - 0.02 + Math.cos(a) * 0.095, eye[2] + Math.sin(a) * 0.095]; }), r: 0.028, sides: 5, color: P.iron[0] });
  addBox(vcol, { center: [0.66, 0.24, 0.08], size: [0.08, 0.08, 0.12], bevel: 0.015, color: P.iron[1] });
  // chain: catenary tube with collar sleeves (reads as chunky chain links)
  const chainPts = [];
  const cA = [0.72, 0.06, 0.1], cB = [1.72, -1.28, 0.82];
  const nCh = lod ? 4 : 9;
  for (let k = 0; k <= nCh; k += 1) { const t = k / nCh; const p = vlerp(cA, cB, t); p[1] -= 0.42 * 4 * t * (1 - t); chainPts.push(p); }
  addTube(vcol, { points: chainPts, radii: 0.034, sides: lod ? 3 : 5, color: P.iron[0], colorFn: (l) => vary(l % 2 ? P.iron[0] : P.iron[2], rnd, 0.08), cap: true });
  if (!lod) for (let k = 1; k < nCh; k += 1) {
    const p = chainPts[k], q = chainPts[k + 1]; const d = vnorm(vsub(q, p));
    addTaper(vcol, { a: vadd(p, vmul(d, -0.05)), b: vadd(p, vmul(d, 0.06)), r0: 0.062, r1: 0.062, sides: 4, color: vary(k % 2 ? P.iron[1] : P.bronze[2], rnd, 0.08), phase: k * 0.8 });
  }
  // anchor stone (half buried, top ~ -1.05) with iron ring
  addRock(vcol, rnd, { x: 1.82, z: 0.9, y: -1.82, rx: 0.62, ry: 0.52, rz: 0.56, color: P.anchor[0], seg: lod ? 5 : 7, rings: 4, jit: 0.3, colorFn: (c, n) => scalec(mixc(P.anchor[0], P.anchor[2], 0.3 * clamp01(n[1] * 0.5 + 0.6)), 0.8 + 0.3 * clamp01(n[1] * 0.5 + 0.5)) });
  if (!lod) {
    addLoop(vcol, { points: Array.from({ length: 8 }, (_, k) => { const a = (k / 8) * Math.PI * 2; return [1.76 + Math.cos(a) * 0.1, -1.16, 0.86]; }), r: 0.03, sides: 5, color: P.bronze[1] });
    // kelp on the float side & anchor stone, barnacle crust at the waterline
    const ka = P.algae;
    for (const [x, y, z, len, c] of [[0.58, 0.18, -0.3, 0.8, 0], [-0.5, 0.12, 0.42, 0.65, 1], [-0.2, 0.05, -0.62, 0.7, 0], [1.55, -1.1, 0.78, 0.55, 2]]) {
      seaweedStrand(vcol, rnd, { from: [x, y, z], dir: [0.04 * (rnd() - 0.5), -1, 0.04 * (rnd() - 0.5)], len, width: 0.12, sway: 0.22, segs: 4, color: ka[c % 2], hi: ka[3], tip: ka[4] });
    }
    for (const [x, y, z, n, sp, s] of [[0.5, 0.05, 0.38, 7, 0.28, 0.06], [-0.5, 0.02, -0.42, 7, 0.28, 0.06], [-0.62, -0.02, 0.2, 6, 0.26, 0.058], [1.5, -1.1, 0.65, 6, 0.26, 0.06]]) {
      barnacleCluster(vcol, rnd, { x, y, z, n, spread: sp, s, colors: P.barnacle });
    }
    addRing(vcol, { x: 0, y: 0.62, z: 0, R: 0.17, r: 0.032, sides: 8, tube: 4, color: vary(P.bronze[2], rnd, 0.08) });
    addBox(vcol, { center: [0.25, 0.64, 0.25], size: [0.13, 0.13, 0.13], bevel: 0.03, color: P.deck, basis: eulerBasis([0, 30, 30]) });
  }

  // ── WATERLINE PATINA (vcol only; glow mesh is left untouched)
  addPatina(vcol, {
    bandTop: 0.36, algae: hex('#44724c'), algae2: hex('#2b5848'), deep: hex('#143030'), soak: 0.72, algaeAmt: 0.6, deepY: -0.55, deepAmt: 0.7,
    crust: hex('#cfcab5'), crustMin: -0.9, crustMax: 0.5, crustScale: 1.9, crustThresh: 0.86, crustAmt: 0.66, seed: 67,
  });

  const colliders = [
    { center: [0, 0.55, 0], size: [1.35, 2.0, 1.35], label: 'buoy' },
  ];
  return { vcol, glow, colliders };
}

export const DEF = {
  key: 'buoy', id: 'tide_lantern_buoy', rootName: 'TideLanternBuoy', kind: 'water_prop',
  name: 'Tide Lantern Aether Buoy',
  budget: 2500, lodDist: 120,
  build: buildBuoy, glowEmissive: [0.45, 0.86, 1.0],
  meta: {
    region_tag: 'CRYSTAL_HIGHLANDS', placement: 'floating beacon in coastal shallows / channels in CRYSTAL_HIGHLANDS (or any night water); floats at WATER_Y = -2.0 with the lantern gem ~4.2 m above the sea plane',
    footprint: { width: 2.9, depth: 2.3, note: 'float Ø 1.28 m at the origin; chain + anchor stone reach out to (1.9, 0.9)' },
    silhouette_note: 'painted red/white buoy float with iron rub rail and rivets, bronze mast with two guard rings, 4 curved cage ribs around a glowing cyan aether gem, bronze cap + halo ring (y ≈ +2.9 m), chain to a half-buried anchor stone',
    waterline_story: 'float spans y -0.66..+0.60 with algae band + barnacle crust at the waterline; chain sags from the mooring eye to the anchor stone at -1.1..-1.9 m (submerged)',
    materials_note: '2 materials: world_vcol (matte, roughness 0.8) body + world_glow (roughness 0.72, emissiveFactor [0.45, 0.86, 1.0]) gem, inner orb, 2 halo rings, 4 shards and 4 float glyph studs. Render WITHOUT --vcol to keep the emissive material.',
    colliders_note: '1 box collider around the float/rig (center y 0.55, 1.35 × 2.0 × 1.35). Chain, anchor stone and kelp are swim-through / non-colliding.',
    swim_through: ['chain', 'anchor stone', 'kelp', 'float bottom below y = 0'],
    lod_note: 'LOD1 authored: 6-sided float lathe, 5-sided mast, 3-sided ribs, single gem + orb + 1 halo ring, 4-point chain without sleeves; no rivets/glyphs/kelp/barnacles',
  },
};
