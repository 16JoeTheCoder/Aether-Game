// coral.mjs — coral_crystal_garden: shallow reef garden. Low waterline rocks, 4 branching staghorn
// corals, 2 brain corals, 2 flat sea fans, a cluster of tube corals, an anemone, starfish + shells,
// and 3 clusters of bright aether crystals. Waterline y = 0. Pure vcol.
import {
  ColourMesh, LOD, hex, mixc, scalec, clamp01, vary, linearPalette, mossBlob, crystalCluster, coralBranches,
  addBox, addBlob, addSpike, addTube, addLathe, addTaper, addRock,
  addPatina, barnacleCluster, seaweedStrand, rng, hash3, DEG, eulerBasis, applyBasis, vadd, vsub, vmul, vnorm,
} from '../lib_water.mjs';

export const PAL = {
  rock: ['#57524a', '#46423c', '#635c52', '#383530', '#514c45'],
  coral: {
    pink: ['#9a4356', '#d97584', '#eba3a6', '#f8dcd4'], orange: ['#a0552c', '#e08a54', '#f0b27a', '#fae2c0'],
    pale: ['#a88472', '#dfb8a4', '#f0d4c2', '#fcf1e7'], red: ['#8f2f3a', '#c9484c', '#e87868', '#f6c0a0'],
    gold: ['#a8782a', '#d9a441', '#f0c860', '#f8e6a0'], violet: ['#5a3b86', '#8a64c4', '#b99ae8', '#ecdfff'],
  },
  brain: ['#9a5a6a', '#c98088', '#e6a9a2', '#7a4458'],
  tube: ['#a8782a', '#d9a441', '#f0c860', '#6a4a20'], anemone: ['#3a8a86', '#5ab5a8', '#e070b8', '#f6b0dc'],
  crystalCyan: ['#1f5f86', '#3a9ec4', '#7fd8ee', '#e6faff'], crystalViolet: ['#4b3580', '#7a5cc0', '#b7a2ef', '#f0e8ff'],
  star: '#e07a3c', shell: ['#e6dcc6', '#d0c4a8', '#f2ead8'], moss: '#5f8a3c', mossDark: '#41632c', mossHi: '#83a54c',
  algae: ['#3f6b45', '#5a8a4a', '#2f5747', '#74a052', '#27473e'], barnacle: ['#d6d1bc', '#bdb8a2', '#e2ddc8', '#a8a38e'],
  stem: ['#3c6238', '#2f4f3a'],
};
const P = linearPalette(PAL);
P.coral = Object.fromEntries(Object.entries(PAL.coral).map(([k, v]) => [k, v.map((h) => hex(h))]));
for (const k of ['crystalCyan', 'crystalViolet', 'shell', 'algae', 'barnacle', 'stem']) P[k] = PAL[k].map((h) => hex(h));

/** Flat sea fan: ribs radiating in a vertical plane, each a 2-segment tapered double-sided ribbon + lattice webs. */
function seaFan(mesh, rnd, { x, y, z, yawDeg = 0, height = 0.9, colors, ribs = 7 }) {
  const lod = LOD.simple;
  const nr = lod ? 3 : ribs;
  const Bm = eulerBasis([0, yawDeg, 0]);
  const at = (lx, ly) => vadd([x, y, z], applyBasis(Bm, [lx, ly, 0]));
  const [c0, c1, c2, c3] = colors;
  for (let r = 0; r < nr; r += 1) {
    const a = (-68 + (136 * r) / (nr - 1)) * DEG; const dx = Math.sin(a), dy = Math.cos(a);
    const L = height * (0.62 + 0.38 * Math.cos(a * 0.9));
    const sd = [Math.cos(a), -Math.sin(a), 0]; // perpendicular in the fan plane
    const p0 = [0, 0.02], p1 = [dx * L * 0.52, 0.02 + dy * L * 0.52], p2 = [dx * L, 0.02 + dy * L];
    const ws = [0.05, 0.11, 0.028];
    const pts = [p0, p1, p2];
    for (let k = 0; k < 2; k += 1) {
      const A = pts[k], B = pts[k + 1];
      const A1 = [A[0] + sd[0] * ws[k], A[1] + sd[1] * ws[k]], A2 = [A[0] - sd[0] * ws[k], A[1] - sd[1] * ws[k]];
      const B1 = [B[0] + sd[0] * ws[k + 1], B[1] + sd[1] * ws[k + 1]], B2 = [B[0] - sd[0] * ws[k + 1], B[1] - sd[1] * ws[k + 1]];
      const ca = mixc(c0, c1, k * 0.5 + 0.2 * (r % 2)), cb = mixc(c1, c2, k * 0.5 + 0.3 * (r % 2));
      const q = [at(...A1), at(...A2), at(...B2), at(...B1)];
      mesh.quad(q[0], q[1], q[2], q[3], [ca, ca, cb, cb]);
      mesh.quad(q[0], q[3], q[2], q[1], [scalec(ca, 0.86), scalec(cb, 0.86), scalec(cb, 0.86), scalec(ca, 0.86)]);
      if (k === 1) {
        // bright growing tips
        const t1 = at(B1[0], B1[1]), t2 = at(B2[0], B2[1]), tip = at(dx * L * 1.08, 0.02 + dy * L * 1.08);
        mesh.tri(t1, t2, tip, c3);
      }
    }
  }
  // cross ribs / lattice arcing across the fan
  if (!lod) for (const f of [0.42, 0.7]) {
    const pts = [];
    for (let q = 0; q <= 6; q += 1) { const a = (-66 + (132 * q) / 6) * DEG; const L = height * (0.62 + 0.38 * Math.cos(a * 0.9)) * f; pts.push(at(Math.sin(a) * L, 0.02 + Math.cos(a) * L)); }
    addTube(mesh, { points: pts, radii: 0.03, sides: 4, color: mixc(c1, c2, f), colorFn: (l) => vary(mixc(c1, c3, f * 0.7), rnd, 0.08), cap: false });
  }
}

/** Brain coral: ribbed dome with concentric multi-tone bands. */
function brainCoral(mesh, rnd, { x, y, z, r = 0.4, colors }) {
  const [cd, cm, cl, cgap] = colors;
  addBlob(mesh, {
    center: [x, y + r * 0.28, z], radii: [r, r * 0.72, r * 0.94], seg: LOD.simple ? 7 : 11, rings: LOD.simple ? 4 : 6, color: cm,
    jitter: (sx, sy, sz) => 1 + 0.055 * Math.sin(sx * 9.5) * Math.sin(sz * 8.5) + 0.03 * Math.sin(sy * 7),
    colorFn: (c, n) => {
      const ang = Math.atan2(c[2] - z, c[0] - x); const rr = Math.hypot(c[0] - x, c[2] - z) / r;
      const band = Math.sin(rr * 13 + ang * 1.0 + n[1] * 2.5);
      const col = band > 0.35 ? mixc(cm, cl, 0.55 * clamp01(n[1] * 0.5 + 0.6)) : band < -0.4 ? mixc(cm, cgap, 0.6) : mixc(cd, cm, 0.5);
      return scalec(vary(col, rnd, 0.05), 0.88 + 0.2 * clamp01(n[1] * 0.5 + 0.5));
    },
  });
}

/** Tube coral (stacked lathe tubes with dark open mouths). */
function tubeCoral(mesh, rnd, { x, y, z, h = 0.5, r = 0.095, colors, lean = [0, 0] }) {
  const [c0, c1, c2, cIn] = colors;
  const colFn = (t, u) => { const fi = Math.round(u * 7) % 7; return vary(mixc(mixc(c0, c1, t), c2, 0.35 * (fi % 2) + 0.25 * t), rnd, 0.06); };
  addLathe(mesh, { x, z, y, profile: [[r * 0.8, 0], [r * 0.95, h * 0.3 + lean[0]], [r * 1.05, h * 0.72 + lean[0]], [r * 1.1, h + lean[1]], [r * 1.14, h + 0.025 + lean[1]], [r * 0.78, h + 0.01 + lean[1]], [r * 0.7, h - 0.14 + lean[1]]], sides: LOD.simple ? 5 : 7, colFn: (t, u) => (t > 0.7 ? mixc(cIn, c0, 0.25 + 0.3 * t) : colFn(t, u)), capTop: false, capBottom: true });
}

export function buildCoralGarden(lod) {
  const rnd = rng(7391);
  const vcol = new ColourMesh();

  // ── REEF ROCKS (half submerged, top ~ +0.3)
  const rocks = [[-0.2, -0.3, 0.0, 1.25, 0.62, 1.05], [-1.55, -0.28, 0.55, 0.72, 0.52, 0.62], [1.38, -0.3, -0.35, 0.82, 0.54, 0.72], [0.45, -0.3, 1.25, 0.6, 0.44, 0.52], [-0.62, -0.32, -1.32, 0.7, 0.48, 0.6], [1.6, -0.3, 0.62, 0.5, 0.38, 0.46]];
  for (let q = 0; q < rocks.length; q += 1) {
    if (lod && q > 2) continue;
    const [x, y, z, rx, ry, rz] = rocks[q]; const rc = vary(P.rock[q % P.rock.length], rnd, 0.09);
    addRock(vcol, rnd, { x, z, y, rx, ry, rz, color: rc, seg: lod ? 5 : 7, rings: 4, jit: 0.3, rot: [(rnd() - 0.5) * 16, rnd() * 360, (rnd() - 0.5) * 16], colorFn: (c, n) => scalec(mixc(rc, P.rock[2], 0.3 * clamp01(n[1])), 0.82 + 0.3 * clamp01(n[1] * 0.5 + 0.5)) });
  }

  // ── STAGHORN CORALS (branching, 4 clusters)
  const stag = [
    [-0.72, 0.16, 0.12, 1.05, 0.085, P.coral.pink, 4, 0.62],
    [0.58, 0.18, -0.28, 0.86, 0.075, P.coral.orange, 4, 0.6],
    [0.5, 0.08, 1.22, 0.58, 0.062, P.coral.pale, 3, 0.58],
    [1.42, 0.06, -0.42, 0.6, 0.065, P.coral.red, 3, 0.58],
  ];
  for (let q = 0; q < stag.length; q += 1) {
    if (lod && q > 1) continue;
    const [x, y, z, h, r, col, forks, sp] = stag[q];
    coralBranches(vcol, rnd, { base: [x, y, z], height: h, r, colors: col, forks, spread: sp });
  }
  // ── BRAIN CORALS
  brainCoral(vcol, rnd, { x: -1.38, y: 0.22, z: -0.38, r: 0.4, colors: P.brain });
  if (!lod) brainCoral(vcol, rnd, { x: 0.9, y: 0.16, z: 0.62, r: 0.3, colors: [P.brain[1], P.brain[2], P.brain[3], P.brain[0]] });
  // ── SEA FANS
  seaFan(vcol, rnd, { x: -0.35, y: 0.18, z: -0.98, yawDeg: 6, height: 0.98, colors: P.coral.pink, ribs: 8 });
  if (!lod) seaFan(vcol, rnd, { x: 1.42, y: 0.1, z: 0.72, yawDeg: -26, height: 0.72, colors: P.coral.gold, ribs: 7 });
  // ── TUBE CORAL CLUSTER (5 tubes in a rosette)
  {
    const tx = 0.05, ty = 0.2, tz = 0.48;
    const tubes = lod ? [[0, 0, 0.52, 0.1]] : [[0, 0, 0.62, 0.105], [0.16, 0.06, 0.44, 0.085], [-0.15, 0.08, 0.5, 0.09], [0.06, -0.16, 0.36, 0.075], [-0.08, -0.14, 0.4, 0.08]];
    for (const [ox, oz, h, r] of tubes) tubeCoral(vcol, rnd, { x: tx + ox, y: ty - 0.04, z: tz + oz, h, r, colors: P.tube });
  }
  // ── ANEMONE: teal base + ring of tentacles with magenta tips
  if (!lod) {
    const ax = 0.25, ay = 0.3, az = -0.12;
    addBlob(vcol, { center: [ax, ay, az], radii: [0.16, 0.1, 0.16], seg: 7, rings: 3, color: P.anemone[0], colorFn: (c, n) => scalec(mixc(P.anemone[0], P.anemone[1], clamp01(n[1] * 0.5 + 0.5)), 0.9) });
    for (let q = 0; q < 11; q += 1) {
      const a = (q / 11) * Math.PI * 2; const rr = 0.1;
      addSpike(vcol, { at: [ax + Math.cos(a) * rr, ay + 0.06, az + Math.sin(a) * rr], dir: [Math.cos(a) * 0.55, 1, Math.sin(a) * 0.55], len: 0.24 + 0.06 * (q % 2), r: 0.03, sides: 4, color: P.anemone[2], tipColor: P.anemone[3], cap: false });
    }
  }
  // ── AETHER CRYSTALS (bright vcol)
  crystalCluster(vcol, rnd, { base: [-0.48, 0.2, -0.5], n: 7, len: 1.35, spread: 0.4, r: 0.16, colors: P.crystalCyan, dirBias: [-0.18, 1, -0.12] });
  crystalCluster(vcol, rnd, { base: [1.42, 0.08, -0.78], n: 5, len: 0.8, spread: 0.3, r: 0.11, colors: P.crystalViolet, dirBias: [0.3, 1, -0.25] });
  if (!lod) crystalCluster(vcol, rnd, { base: [0.62, 0.06, 1.34], n: 4, len: 0.55, spread: 0.24, r: 0.085, colors: P.crystalCyan, dirBias: [0.25, 1, 0.35] });

  // ── STARFISH, SHELLS, KELP, MOSS, BARNACLES
  if (!lod) {
    // starfish on the front rock
    const sx = 0.85, sy = 0.12, sz = 1.02, rotF = 0.4;
    for (let a = 0; a < 5; a += 1) {
      const ang = (a / 5) * Math.PI * 2 + rotF;
      addSpike(vcol, { at: [sx + Math.cos(ang) * 0.04, sy + 0.09, sz + Math.sin(ang) * 0.04], dir: [Math.cos(ang) * 0.86, 0.35, Math.sin(ang) * 0.86], len: 0.2, r: 0.055, sides: 4, color: vary(P.star, rnd, 0.08), cap: false });
    }
    addBlob(vcol, { center: [sx, sy + 0.11, sz], radii: [0.08, 0.04, 0.08], seg: 5, rings: 2, color: P.star });
    // shells + pebbles
    for (const [x, y, z, c] of [[-1.05, 0.17, 0.25, P.shell[0]], [1.75, 0.1, -0.15, P.shell[1]], [-0.35, 0.14, 1.45, P.shell[2]], [1.2, 0.14, 1.05, P.shell[0]]]) addBlob(vcol, { center: [x, y, z], radii: [0.11, 0.075, 0.09], seg: 5, rings: 3, color: vary(c, rnd, 0.08) });
    // kelp strands from the reef rocks
    const ka = P.algae;
    for (const [x, y, z, len, c] of [[-1.85, 0.15, 0.3, 0.75, 0], [-1.2, 0.1, 1.05, 0.65, 1], [1.85, 0.1, -0.75, 0.7, 0], [-0.9, 0.05, -1.75, 0.6, 2], [1.95, 0.08, 0.9, 0.6, 1]]) {
      seaweedStrand(vcol, rnd, { from: [x, y, z], dir: [0.05 * (rnd() - 0.5), -1, 0.05 * (rnd() - 0.5)], len, width: 0.13, sway: 0.22, segs: 4, color: ka[c % 2], hi: ka[3], tip: ka[4] });
    }
    for (const [x, y, z, rx, ry, rz] of [[-0.75, 0.24, 0.62, 0.3, 0.08, 0.24], [0.95, 0.22, -0.82, 0.28, 0.08, 0.22], [-1.3, 0.22, 0.72, 0.24, 0.07, 0.2], [0.2, 0.15, 1.55, 0.22, 0.06, 0.18]]) mossBlob(vcol, rnd, { x, y, z, rx, ry, rz, rotY: hash3(x, z, 5) * 180, light: P.moss, dark: P.mossDark });
    for (let q = 0; q < 6; q += 1) {
      const [x, y, z] = [[-1.6, 0.32, -0.62], [0.82, 0.26, 0.72], [1.5, 0.22, 0.9], [-1.15, 0.42, -0.05], [0.1, 0.4, 0.86], [1.9, 0.1, -0.2]][q];
      barnacleCluster(vcol, rnd, { x, y, z, n: 6, spread: 0.26, s: 0.058, colors: P.barnacle });
    }
  }

  addPatina(vcol, {
    bandTop: 0.36, algae: hex('#44724c'), algae2: hex('#2b5848'), deep: hex('#152f2f'), soak: 0.7, algaeAmt: 0.55, deepY: -0.8, deepAmt: 0.7,
    crust: hex('#cfcab5'), crustMin: -0.9, crustMax: 0.42, crustScale: 1.8, crustThresh: 0.86, crustAmt: 0.62, seed: 79,
  });

  const colliders = [
    { center: [-0.2, 0.02, 0.0], size: [2.45, 1.1, 2.05], label: 'reef_main' },
    { center: [-1.55, -0.02, 0.55], size: [1.35, 1.0, 1.2], label: 'reef_left' },
    { center: [1.4, -0.02, -0.35], size: [1.55, 1.05, 1.4], label: 'reef_right' },
  ];
  return { vcol, colliders };
}

export const DEF = {
  key: 'coral', id: 'coral_crystal_garden', rootName: 'CoralCrystalGarden', kind: 'water_prop',
  name: 'Coral & Aether Crystal Reef Garden',
  budget: 4000, lodDist: 70,
  build: buildCoralGarden,
  meta: {
    region_tag: 'CRYSTAL_HIGHLANDS', placement: 'shallow reef / tidal shelf in CRYSTAL_HIGHLANDS; sits at WATER_Y = -2.0 with reef rocks half submerged',
    footprint: { width: 4.3, depth: 4.1, note: '6 reef rocks out to r ~2.1 m; crystals reach +1.6 m; sea fan height 0.95 m' },
    silhouette_note: 'shallow reef knot: 4 branching staghorn corals (pink/orange/red/pale), 2 ribbed brain corals, 2 flat sea fans, rosette of gold tube corals, tentacled anemone, starfish + shells, and 3 clusters of bright cyan/violet aether crystals (tallest +1.6 m)',
    waterline_story: 'reef rocks span y -1.0..+0.35 with algae band, barnacle crust, moss patches and kelp at the waterline; all corals/crystals rise from the rock tops',
    colliders_note: '3 box colliders around the half-submerged reef rocks (reef_main, reef_left, reef_right). Corals, sea fans, tube corals, anemone, crystals and kelp are non-colliding decoration.',
    swim_through: ['corals', 'sea fans', 'tube corals', 'anemone', 'crystals', 'kelp', 'submerged rock bases'],
    lod_note: 'LOD1 authored: 3 reef rocks, 2 staghorn corals, 1 brain coral, 1 sea fan (3 ribs, no cross tubes), 1 tube coral, 2 crystal clusters; no anemone/starfish/shells/kelp/moss/barnacles',
  },
};
