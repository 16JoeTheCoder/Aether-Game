// build_crystal_field.mjs — crystal outcrop cluster (CRYSTAL_HIGHLANDS, ~5.6 x 5.2 m, ~4.3 m high).
// 12 faceted shards (cyan/violet/teal, 3-band gradients with bright tips + edge fins) fanning from a dark
// rock outcrop base, emissive glow core needles + base glow slivers (world_glow, cyan), secondary facet slivers,
// 3 mini satellite clusters, crystal-veined rocks, pebbles, lichen + grass tufts.
// Colliders: 2. Usage: node assets/tools/asset-pipeline/pairs/f2-world-b/build_crystal_field.mjs
import {
  ColourMesh, hex, mixc, scalec, addBox, addBlob, addSpike, addCrystal, rng, hash3, DEG, eulerBasis, vadd, vmul, vnorm, vary, clamp01,
  addChip, addGroundRock, addStratRock, addMossPatch, addLichen, addGrassTuft, addShard, addStrataBlock,
  PAL_COMMON, isMain,
} from './lib_props.mjs';
import { emitAsset, reportRow } from './lib_world.mjs';

export const PAL_CRYSTAL = PAL_COMMON;

export function buildCrystalField(lod) {
  const P = PAL_CRYSTAL; const rnd = rng(7303);
  const vcol = new ColourMesh(); const glow = new ColourMesh();
  const darkRock = [P.stoneDark[0], P.stoneDark[1], P.stoneCool[0], hex('#2c3642'), P.stoneCool[2], hex('#25303c')];
  const rockCols = [P.stone[3], P.stoneCool[2], P.stoneDark[1], hex('#313b46'), P.stoneCool[0]];

  // ── DARK ROCK OUTCROP BASE (ringed stratified boulders, darker cool slate) ──
  addStratRock(vcol, rnd, { x: 0, y: 0, z: 0, rx: 2.15, ry: 0.95, rz: 1.9, cols: darkRock, bands: 4, moss: 0.12, P, seg: lod ? 6 : 9, rings: lod ? 4 : 6, jit: 0.2 });
  const baseRocks = [
    [-1.85, 0.55, 0.6, 1.0, 0.72, 0.95, 0], [1.8, 0.4, -0.65, 1.05, 0.78, 0.92, 1], [0.3, 1.75, 0.85, 1.0, 0.62, 0.72, 2],
    [-0.8, -1.65, 0.7, 0.95, 0.58, 0.8, 3], [1.5, -1.5, 0.5, 0.8, 0.5, 0.72, 4], [-2.0, -0.9, 0.42, 0.78, 0.42, 0.68, 5],
  ];
  for (let i = 0; i < (lod ? 4 : baseRocks.length); i += 1) {
    const [x, z, y, rx, ry, rz, ci] = baseRocks[i];
    addStratRock(vcol, rnd, { x, y, z, rx, ry, rz, cols: [darkRock[ci % 6], darkRock[(ci + 2) % 6], rockCols[ci % 5]], bands: 3, moss: 0.16, P, seg: lod ? 5 : 8, rings: lod ? 3 : 5, jit: 0.26 });
  }
  // angular broken-slate plates jutting out of the outcrop (faceted slate, not smooth potato rock)
  if (!lod) {
    const plates = [[-1.55, 0.52, 1.05, 1.75, 0.2, 1.25, 14, 28, 24, 0], [1.62, 0.46, 0.95, 1.55, 0.2, 1.15, -10, -34, -22, 1], [0.45, 0.5, -1.72, 1.6, 0.2, 1.0, -18, 22, 14, 2], [-1.2, 0.42, -1.5, 1.35, 0.18, 0.95, 20, -18, -26, 3], [0.75, 0.42, 1.82, 1.25, 0.18, 0.9, -24, 150, 18, 4]];
    for (const [x, y, z, w, h, d, rx, ry, rz, ci] of plates) {
      addStrataBlock(vcol, rnd, { center: [x, y, z], size: [w, h, d], bands: 1, cols: [darkRock[(ci + 1) % 6], rockCols[ci % 5], darkRock[(ci + 3) % 6]], rot: [rx, ry, rz], seamCol: P.stoneDark[2], chips: 2, chipCols: darkRock, crack: true, bevel: 0.05, edgeHi: 0.2 });
    }
  }
  // crystal veins in the base rock (thin bright slivers + glow seam)
  if (!lod) {
    for (const [x, y, z, rotY, len, col] of [[-1.35, 0.62, 1.15, 0.4, 0.85, P.cyan[2]], [1.25, 0.7, 1.05, -0.5, 0.72, P.violet[2]], [0.2, 0.85, 1.6, 0.1, 0.64, P.teal[2]], [-1.75, 0.35, -0.45, 1.3, 0.6, P.cyan[2]], [1.65, 0.4, -1.0, 1.1, 0.55, P.violet[2]]]) {
      addBox(vcol, { center: [x, y, z], size: [len, 0.055, 0.075], bevel: 0.018, basis: eulerBasis([0, rotY, 0.12]), color: col, edgeColor: mixc(col, hex('#ffffff'), 0.5) });
      addBox(vcol, { center: [x + 0.1, y + 0.03, z + 0.02], size: [len * 0.45, 0.06, 0.09], bevel: 0.018, basis: eulerBasis([0, rotY + 0.5, -0.18]), color: scalec(col, 0.6) });
    }
  }

  // ── MAIN SHARDS (fanning clusters: 3 tall + 4 mid + 5 small) ──
  const C = P.cyan; const CD = P.cyanDeep; const V = P.violet; const VD = P.violetDeep; const T = P.teal;
  const shards = [
    // x, z, yBase, dir, len, r, sides, palette
    [0.0, 0.0, 0.55, [-0.06, 1, 0.04], 3.75, 0.46, 6, C],
    [0.62, 0.38, 0.42, [0.26, 1, 0.14], 2.85, 0.36, 6, V],
    [-0.58, -0.32, 0.42, [-0.28, 1, -0.16], 2.6, 0.33, 6, T],
    [1.18, -0.38, 0.35, [0.52, 1, -0.16], 2.05, 0.28, 5, C],
    [-1.18, 0.32, 0.35, [-0.5, 1, 0.16], 2.2, 0.29, 5, VD],
    [0.1, -1.1, 0.32, [0.1, 1, -0.56], 1.85, 0.25, 5, C],
    [-0.25, 1.12, 0.3, [-0.08, 1, 0.54], 1.75, 0.24, 5, V],
    [1.62, 0.62, 0.22, [0.7, 1, 0.28], 1.25, 0.19, 5, T],
    [-1.55, -0.95, 0.22, [-0.56, 1, -0.4], 1.35, 0.2, 5, C],
    [0.95, 1.55, 0.2, [0.34, 1, 0.62], 1.05, 0.17, 5, CD],
    [-0.95, -1.55, 0.18, [-0.3, 1, -0.6], 1.0, 0.16, 5, V],
    [1.95, -1.15, 0.14, [0.66, 1, -0.46], 0.8, 0.14, 4, V],
  ];
  for (let i = 0; i < (lod ? 8 : shards.length); i += 1) {
    const [x, z, y0, dir, len, r, sides, pal] = shards[i];
    const d = vnorm(dir);
    addShard(vcol, { at: [x, y0, z], dir: d, len, r, sides, cols: pal, phase: i * 0.7, taper: 0.68, twist: 0.16 + 0.08 * (i % 3) });
    // secondary facet slivers hugging the shaft
    if (!lod) {
      const tang = vnorm([-d[2], 0, d[0]]);
      for (const sgn of (i < 3 ? [-1, 1] : [-1])) {
        const sx = x + tang[0] * r * 0.82 * sgn, sz = z + tang[2] * r * 0.82 * sgn;
        addCrystal(vcol, { at: [sx, y0 + len * 0.06, sz], dir: vnorm([d[0] + tang[0] * 0.14 * sgn, d[1], d[2] + tang[2] * 0.14 * sgn]), len: len * (0.44 + 0.1 * (i % 2)), r: r * 0.34, sides: 4, colors: [vary(pal[0], rnd, 0.08), pal[1], pal[2], pal[3]], phase: i + sgn });
      }
      // dark root collar chips
      addChip(vcol, rnd, { x: x + r * 0.9, y: y0 + 0.02, z: z - r * 0.5, s: r * 0.55, col: vary(darkRock[i % 6], rnd, 0.1) });
      addChip(vcol, rnd, { x: x - r * 0.75, y: y0, z: z + r * 0.6, s: r * 0.45, col: vary(rockCols[i % 5], rnd, 0.1) });
    }
  }

  // ── GLOW: inner needles in the three tall shards + base slivers + seam glow ──
  const glowC = [P.glowCyan[0], P.glowCyan[1], P.glowCyan[2], hex('#ffffff')];
  for (let i = 0; i < 3; i += 1) {
    const [x, z, y0, dir, len, r] = shards[i];
    const d = vnorm(dir);
    addCrystal(glow, { at: [x + d[0] * 0.1, y0 + len * 0.2, z + d[2] * 0.1], dir: d, len: len * 0.72, r: r * 0.4, sides: lod ? 4 : 5, colors: glowC, phase: i * 1.1, taper: 0.66 });
  }
  if (!lod) {
    for (let k = 0; k < 11; k += 1) {
      const a = k * 33 + 12; const rr = 1.15 + 0.85 * (k % 3) / 2;
      const gx = Math.cos(a * DEG) * rr, gz = Math.sin(a * DEG) * rr;
      const h = 0.42 + 0.5 * hash3(k, 2, 5);
      addCrystal(glow, { at: [gx, 0.36, gz], dir: vnorm([gx * 0.5, 1.6, gz * 0.5]), len: h, r: 0.085 + 0.045 * (k % 2), sides: 4, colors: glowC, phase: k * 0.6, taper: 0.6 });
    }
    // glowing seam cracks in the base
    for (const [x, z, len, ry, y] of [[0.85, 1.5, 1.1, 0.45, 0.78], [-1.15, 1.42, 0.95, -0.65, 0.8], [-0.4, -1.6, 0.9, 1.15, 0.66], [1.35, 1.2, 0.8, -0.3, 0.7]]) {
      addBox(glow, { center: [x, y, z], size: [len, 0.055, 0.09], bevel: 0.018, basis: eulerBasis([0.3, ry, 0.12]), color: P.glowCyan[1] });
    }
  }

  // ── SATELLITE MINI CLUSTERS (secondary clusters of 3 mini shards + pebbles) ──
  const clusters = [[1.95, -1.0, 1], [-1.75, 1.25, 2], [-1.35, -1.9, 0], [0.35, 2.15, 3]];
  for (let ci = 0; ci < (lod ? 2 : clusters.length); ci += 1) {
    const [cx, cz, pi] = clusters[ci];
    const pal = [C, V, T, CD][pi % 4];
    addGroundRock(vcol, rnd, { x: cx, z: cz, rx: 0.55, ry: 0.28, rz: 0.5, cols: [darkRock[ci % 6], rockCols[(ci + 1) % 5]], seg: 5, rings: 3 });
    for (let k = 0; k < 3; k += 1) {
      const a = ci * 34 + k * 115; const rr = 0.16 + 0.12 * k;
      const sx = cx + Math.cos(a * DEG) * rr, sz = cz + Math.sin(a * DEG) * rr;
      const len = 0.62 + 0.34 * hash3(ci, k, 3); const d = vnorm([Math.cos(a * DEG) * 0.42 + (ci - 1.5) * 0.1, 1, Math.sin(a * DEG) * 0.42]);
      addShard(vcol, { at: [sx, 0.16, sz], dir: d, len, r: 0.11 + 0.04 * (k % 2), sides: 5, cols: k === 1 ? V : pal, phase: ci + k, taper: 0.66, twist: 0.14 });
      if (!lod && k === 0) addCrystal(glow, { at: [sx, 0.22, sz], dir: d, len: len * 0.5, r: 0.06, sides: 4, colors: glowC, phase: k + ci, taper: 0.6 });
    }
    addChip(vcol, rnd, { x: cx + 0.42, y: 0.08, z: cz - 0.3, s: 0.16, col: vary(darkRock[ci % 6], rnd, 0.1) });
    addChip(vcol, rnd, { x: cx - 0.38, y: 0.07, z: cz + 0.28, s: 0.13, col: vary(rockCols[ci % 5], rnd, 0.1) });
  }

  // ── GROUND DRESSING: pebbles, lichen, grass tufts, moss, small crystal chips ──
  if (!lod) for (let i = 0; i < 16; i += 1) {
    const a = i * 22.5 + 10; const r = 2.05 + 0.75 * hash3(i, 1, 4);
    const x = Math.cos(a * DEG) * r, z = Math.sin(a * DEG) * r * 0.94;
    if (i % 4 === 0) addShard(vcol, { at: [x, 0.05, z], dir: vnorm([Math.cos(a * DEG) * 0.5, 1, Math.sin(a * DEG) * 0.5]), len: 0.34 + 0.18 * hash3(i, 3, 2), r: 0.08, sides: 4, cols: i % 8 === 0 ? V : T, phase: i * 0.5, taper: 0.6, twist: 0.1 });
    else addChip(vcol, rnd, { x, y: 0.1, z, s: 0.14 + 0.16 * hash3(i, 2, 7), col: vary(i % 2 ? darkRock[i % 6] : rockCols[i % 5], rnd, 0.1) });
  }
  for (let i = 0; i < (lod ? 2 : 5); i += 1) {
    const a = [30, 150, 250, 320, 200][i]; const r = 2.5 + 0.35 * (i % 2);
    addLichen(vcol, rnd, { x: Math.cos(a * DEG) * r, y: 0.06, z: Math.sin(a * DEG) * r, rx: 0.34, rz: 0.24, P });
  }
  for (let i = 0; i < (lod ? 2 : 6); i += 1) {
    const a = [55, 125, 185, 235, 300, 348][i]; const r = 2.35 + 0.5 * hash3(i, 4, 1);
    addGrassTuft(vcol, rnd, { x: Math.cos(a * DEG) * r, y: 0, z: Math.sin(a * DEG) * r, h: 0.32 + 0.2 * hash3(i, 5, 2), n: lod ? 3 : 6, P, spread: 1.1 });
  }
  if (!lod) {
    addMossPatch(vcol, rnd, { x: -1.7, y: 0.55, z: 0.48, rx: 0.5, ry: 0.12, rz: 0.42, P });
    addMossPatch(vcol, rnd, { x: 1.4, y: 0.42, z: 1.28, rx: 0.42, ry: 0.1, rz: 0.36, P, gold: true });
  }

  const colliders = [
    { center: [0, 1.15, 0], size: [3.3, 2.3, 3.0], label: 'crystal_core' },
    { center: [1.85, 0.5, -1.0], size: [1.5, 1.0, 1.5], label: 'satellite_cluster' },
  ];
  return { vcol, glow, colliders };
}

const DEF = {
  id: 'crystal_field', rootName: 'CrystalField', kind: 'world_object', name: 'Highland Crystal Outcrop',
  build: buildCrystalField, budget: 5000, lodDist: 80,
  glowEmissive: [0.45, 0.86, 1.0],
  meta: {
    region_tag: 'CRYSTAL_HIGHLANDS', states: ['intact'],
    footprint: { width: 5.8, depth: 5.6, note: 'dark slate outcrop base r ~2.4 m + satellite clusters out to r ~2.9 m; tallest shard ~4.3 m' },
    silhouette_note: 'fan of 12 faceted cyan/violet/teal shards rising from a dark stratified rock outcrop: a tall central cyan spear flanked by violet and teal twins, bright pale tips, glowing inner needles + base slivers, rock chips and lichen tufts',
    placement_note: 'single-state placeable; CRYSTAL_HIGHLANDS biome dressing, rotate freely; glow material world_glow emissiveFactor [0.45, 0.86, 1.0] (cyan glow on top of vcol shards)',
  },
};

export async function run(which = 'crystal_field') {
  if (which !== 'all' && which !== 'crystal_field') return [];
  const r = await emitAsset({ ...DEF, generator: 'aether f2-world-b build_crystal_field' });
  reportRow(r, DEF.budget);
  return [r];
}
if (isMain(import.meta.url)) run(process.argv[2] || 'crystal_field').catch((e) => { console.error(e); process.exit(1); });
