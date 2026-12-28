// build_giant_roots.mjs — giant tree root tangle / uprooted buttress root cluster (~9 m wide x ~4.9 m high).
// Broken hollow trunk stump with fluted bark ridges + splintered rim, 5 sweeping buttress roots arching out to
// grip soil/rock clumps (with root fingers + ridge crests), moss caps/drapes, fern + grass + flower + mushroom dressing.
// Region: SUNLIT_WILDS. Colliders: 3 (trunk + two root clusters).
// Usage: node assets/tools/asset-pipeline/pairs/f2-world-b/build_giant_roots.mjs
import {
  ColourMesh, hex, mixc, scalec, addBox, addBlob, addSpike, rng, hash3, DEG, eulerBasis, vadd, vsub, vmul, vnorm, vary, clamp01, smooth,
  addChip, addGroundRock, addStratRock, addMossPatch, addMossDrape, addLichen, addGrassTuft, addFlowers, addFern, addStrataBlock, addBarkTube,
  addTriFacing, addQuadFacing, PAL_COMMON, isMain,
} from './lib_props.mjs';
import { emitAsset, reportRow } from './lib_world.mjs';

export const PAL_ROOTS = PAL_COMMON;
const rootPos = (r, aDeg) => [r * Math.cos(aDeg * DEG), r * Math.sin(aDeg * DEG)];

export function buildGiantRoots(lod) {
  const P = PAL_ROOTS; const rnd = rng(7202);
  const vcol = new ColourMesh(); const glow = new ColourMesh();

  // ── BROKEN HOLLOW TRUNK ─────────────────────────────────────────────────────────────────────────
  const sides = lod ? 8 : 16;
  const ringDef = [[0.0, 1.46], [0.42, 1.17], [1.12, 1.02], [1.9, 0.94], [2.5, 0.89]];
  const lean = (y) => [0.07 * y, 0, -0.04 * y];
  const barkAt = (k, ringI, t, up = 0) => {
    const a = (k / sides) * Math.PI * 2;
    const ridge = 0.5 + 0.5 * Math.sin(a * 7 + 0.4 + (ringI % 2) * 0.25);
    const base = P.bark[(k + (ringI % 2 ? 1 : 0)) % P.bark.length];
    const hi = P.barkHi;
    let c = mixc(base, hi, clamp01(ridge * 0.75 + 0.1 * hash3(k, ringI, 3)) * (0.75 + 0.25 * up));
    c = scalec(c, 0.72 + 0.34 * up + 0.08 * hash3(k * 1.7, ringI * 2.1, 1));
    // moss creeping up from the base on the shaded ribs
    if (t < 0.55 && hash3(k, 5, ringI * 0.3) > 0.42) c = mixc(c, P.moss[(k + ringI) % P.moss.length], (0.55 - t) * 0.85);
    // dark water-stain / damp band near the break
    if (t > 0.82) c = scalec(c, 0.86);
    return c;
  };
  const ringPts = (h, rBase, flute = 0.12) => {
    const [lx, , lz] = lean(h); const out = [];
    for (let k = 0; k < sides; k += 1) {
      const a = (k / sides) * Math.PI * 2;
      const f = 1 + flute * Math.sin(a * 7 + h * 0.5) + 0.045 * Math.sin(a * 13 + 1.1 + h * 0.3);
      out.push([lx + Math.cos(a) * rBase * f, h, lz + Math.sin(a) * rBase * f]);
    }
    return out;
  };
  const rings = ringDef.map(([h, r]) => ringPts(h, r));
  for (let ri = 0; ri + 1 < rings.length; ri += 1) {
    const A = rings[ri], B = rings[ri + 1]; const t0 = ringDef[ri][0] / 2.5;
    for (let k = 0; k < sides; k += 1) {
      const j = (k + 1) % sides;
      const c = barkAt(k, ri, t0, 0.75);
      const c2 = barkAt(k, ri, t0, 0.55);
      // slight vertex colour split along the band for bark grain gradient
      vcol.tri(A[k], B[k], B[j], [c, mixc(c, c2, 0.4), c]);
      vcol.tri(A[k], B[j], A[j], [c, c, c2]);
    }
  }
  // splintered rim: per-angle height profile (tall on the +X/-Z side, low on the open side)
  const rimOut = []; const rimIn = []; const rimH = [];
  const nRim = sides;
  for (let k = 0; k < nRim; k += 1) {
    const a = (k / nRim) * Math.PI * 2;
    const tall = Math.pow(clamp01(Math.sin(a - 0.35)), 1.15);
    const h = 2.5 + 1.75 * tall + 0.32 * Math.sin(a * 5.3 + 1.2) + 0.16 * Math.sin(a * 9 + 0.4);
    rimH.push(h);
    const [lx, , lz] = lean(h);
    const fo = 1 + 0.11 * Math.sin(a * 7 + h * 0.5);
    const fi = 1 + 0.05 * Math.sin(a * 7 + 3);
    rimOut.push([lx + Math.cos(a) * 0.92 * fo, h, lz + Math.sin(a) * 0.92 * fo]);
    rimIn.push([lx + Math.cos(a) * 0.66 * fi, h - 0.12 - 0.1 * tall, lz + Math.sin(a) * 0.66 * fi]);
  }
  const topRing = rings[rings.length - 1];
  for (let k = 0; k < sides; k += 1) {
    const j = (k + 1) % sides;
    const hm = (rimH[k] + rimH[j]) / 2; const t = hm / 4.4;
    const cOut = barkAt(k, 4, clamp01(t), 0.9);
    const cOut2 = barkAt(j, 4, clamp01(t), 0.75);
    // outer rim band (ring 4 → jagged rim)
    addQuadFacing(vcol, topRing[k], rimOut[k], rimOut[j], topRing[j], [cOut, mixc(cOut, cOut2, 0.5), cOut2, scalec(cOut2, 0.85)], vnorm([topRing[k][0] - lean(topRing[k][1])[0], 0.2, topRing[k][2] - lean(topRing[k][1])[2]]));
    // broken wall top face (outer rim → inner rim), light exposed heartwood
    const heart = mixc(P.barkHi, hex('#c9b184'), 0.35 + 0.2 * hash3(k, 2, 9));
    addQuadFacing(vcol, rimOut[k], rimOut[j], rimIn[j], rimIn[k], [vary(heart, rnd, 0.08), vary(heart, rnd, 0.08), scalec(heart, 0.8), scalec(heart, 0.8)], [0, 1, 0]);
  }
  // inner hollow wall down to a dark bottom, then inner floor disc
  const innerBottom = []; const innerMid = [];
  for (let k = 0; k < sides; k += 1) {
    const a = (k / sides) * Math.PI * 2; const [lx, , lz] = lean(1.1);
    innerBottom.push([lx + Math.cos(a) * 0.56, 1.05, lz + Math.sin(a) * 0.56]);
    const [mx, , mz] = lean(1.95);
    innerMid.push([mx + Math.cos(a) * 0.64 * (1 + 0.05 * Math.sin(a * 5)), 1.95, mz + Math.sin(a) * 0.64 * (1 + 0.05 * Math.sin(a * 5))]);
  }
  for (let k = 0; k < sides; k += 1) {
    const j = (k + 1) % sides;
    const cTop = scalec(P.barkDark, 0.62); const cBot = scalec(P.barkDark, 0.42);
    const inward = (p) => [-Math.cos((k / sides) * Math.PI * 2), 0.05, -Math.sin((k / sides) * Math.PI * 2)];
    addQuadFacing(vcol, rimIn[k], innerMid[k], innerMid[j], rimIn[j], [cTop, scalec(cTop, 0.85), scalec(cTop, 0.8), scalec(cTop, 0.9)], inward(rimIn[k]));
    addQuadFacing(vcol, innerMid[k], innerBottom[k], innerBottom[j], innerMid[j], [scalec(cTop, 0.8), cBot, cBot, scalec(cTop, 0.7)], inward(innerMid[k]));
  }
  // dark hollow floor + leaf litter + 2 splinters rising from the broken rim
  for (let k = 1; k + 1 < sides; k += 1) vcol.tri(innerBottom[0], innerBottom[k], innerBottom[k + 1], [scalec(P.barkDark, 0.5), scalec(P.barkDark, 0.45), scalec(P.barkDark, 0.45)]);
  for (let k = 0; k < (lod ? 2 : 4); k += 1) addBlob(vcol, { center: [(rnd() - 0.5) * 0.6, 1.12, (rnd() - 0.5) * 0.6], radii: [0.2, 0.045, 0.16], seg: 5, rings: 3, rot: [0, rnd() * 360, 0], color: vary(P.leaf[(k + 1) % 4], rnd, 0.1) });
  // tall splinters on the high side of the break
  const spireIdx = Math.round((nRim * ((Math.PI / 2 + 0.35) / (Math.PI * 2))) % nRim);
  const spBase = rimOut[spireIdx];
  addSpike(vcol, { at: [spBase[0] - 0.12, spBase[1] - 0.35, spBase[2]], dir: [0.12, 1, -0.06], len: 0.95, r: 0.24, sides: 5, color: P.bark[2], tipColor: P.barkHi, cap: false });
  addSpike(vcol, { at: [spBase[0] - 0.42, spBase[1] - 0.45, spBase[2] + 0.3], dir: [-0.1, 1, 0.16], len: 0.66, r: 0.17, sides: 5, color: P.bark[1], tipColor: hex('#c2ab7c'), cap: false });

  // trunk knots + bark strips + moss drapes
  if (!lod) {
    for (const [ang, y] of [[38, 1.75], [205, 1.35]]) {
      const [kx, kz] = rootPos(0.95, ang);
      addBlob(vcol, { center: [kx, y, kz], radii: [0.24, 0.3, 0.16], seg: 6, rings: 4, rot: [0, 90 - ang, 0], color: P.barkDark, colorFn: (c, n) => scalec(mixc(P.barkDark, P.bark[2], clamp01(n[1] * 0.5 + 0.5) * 0.6), 0.9) });
      addBlob(vcol, { center: [kx * 1.04, y, kz * 1.04], radii: [0.11, 0.15, 0.08], seg: 5, rings: 3, rot: [0, 90 - ang, 0], color: hex('#231a12') });
    }
    for (let k = 0; k < (lod ? 0 : 4); k += 1) {
      const ang = [150, 260, 320, 80][k]; const y = [0.95, 1.5, 1.0, 2.1][k];
      const [mx, mz] = rootPos(0.98, ang);
      addMossDrape(vcol, rnd, { x: mx, y, z: mz, w: 0.55 + 0.25 * hash3(k, 1, 2), h: 0.72 + 0.3 * hash3(k, 3, 5), dir: [Math.cos(ang * DEG), Math.sin(ang * DEG)], thick: 0.14, P, gold: k === 1 });
    }
    // raised bark ridge strips running up the trunk shell
    for (let k = 0; k < 6; k += 1) {
      const ang = [12, 74, 138, 196, 250, 318][k];
      const pts = [[0.42, 1.18], [1.15, 1.02], [1.95, 0.93], [2.75 + 0.25 * (k % 2), 0.88]].map(([y, r]) => { const [x, z] = rootPos(r, ang + (y > 2 ? 6 : 0)); const [lx, , lz] = lean(y); return [x + lx, y, z + lz]; });
      addBarkTube(vcol, { points: pts, radii: [0.17, 0.15, 0.12, 0.07], sides: 5, cols: [P.bark[1], P.barkHi, P.bark[3], P.bark[0]], P, ridge: 0.2, mossy: 0.45, phase: k * 1.7 });
    }
    // buttress fins bridging trunk base to roots
    for (let k = 0; k < 5; k += 1) {
      const ang = [22, 92, 160, 236, 306][k] + 24;
      const [x0, z0] = rootPos(0.9, ang); const [x1, z1] = rootPos(1.7, ang + 6);
      addBarkTube(vcol, { points: [[x0, 0.72, z0], [(x0 + x1) / 2, 0.55, (z0 + z1) / 2], [x1, 0.1, z1]], radii: [0.34, 0.28, 0.2], sides: 5, cols: P.bark, P, phase: k, mossy: 0.4 });
    }
  }

  // ── SWEEPING BUTTRESS ROOTS ──────────────────────────────────────────────────────────────────────
  const roots = [
    { ang: 24, reach: 3.95, y0: 1.65, peak: 2.12, r0: 0.46, drift: 15, xs: 1 },
    { ang: 94, reach: 3.6, y0: 1.32, peak: 1.66, r0: 0.4, drift: -13, xs: -1 },
    { ang: 162, reach: 4.1, y0: 1.9, peak: 2.32, r0: 0.5, drift: 14, xs: 1 },
    { ang: 236, reach: 3.55, y0: 1.42, peak: 1.78, r0: 0.4, drift: -15, xs: -1 },
    { ang: 306, reach: 3.85, y0: 1.68, peak: 2.04, r0: 0.44, drift: 13, xs: 1 },
  ];
  const rootPts = [];
  for (let ri = 0; ri < roots.length; ri += 1) {
    const R = roots[ri];
    const ss = [0, 0.2, 0.42, 0.64, 0.84, 1.0];
    const rr = [0.52, 1.22, 1.98, 2.72, 3.36, R.reach];
    const ys = [R.y0, R.peak, R.peak * 0.88, R.peak * 0.56, 0.42, 0.1];
    const rads = [R.r0, R.r0 * 0.96, R.r0 * 0.8, R.r0 * 0.6, R.r0 * 0.42, R.r0 * 0.2];
    const pts = ss.map((s, i) => {
      const a = R.ang + R.drift * Math.sin(s * Math.PI * 0.9);
      const [x, z] = rootPos(rr[i], a);
      return [x, ys[i], z];
    });
    rootPts.push(pts);
    addBarkTube(vcol, { points: pts, radii: rads, sides: lod ? 4 : 7, cols: P.bark, P, ridge: 0.24, mossy: 0.5, phase: ri });
    if (!lod) {
      // ridge crest along the upper side
      const ridgePts = [1, 2, 3, 4].map((i) => [pts[i][0], pts[i][1] + rads[i] * 0.62, pts[i][2]]);
      addBarkTube(vcol, { points: ridgePts, radii: [rads[1] * 0.42, rads[2] * 0.36, rads[3] * 0.28, rads[4] * 0.18], sides: 5, cols: [P.barkHi, P.bark[3], P.bark[0], P.bark[1]], P, ridge: 0.18, mossy: 0.65, phase: ri + 2 });
      // two root fingers branching off into the soil
      for (const fi of [0, 1]) {
        const si = fi ? 4 : 3; const p = pts[si];
        const [tx, tz] = rootPos(1, R.ang + R.drift * 0.6 + (fi ? 26 : -24) * R.xs);
        const [ex, ez] = [p[0] + tx * (fi ? 0.9 : 1.15) + p[0] * 0.12, p[2] + tz * (fi ? 0.9 : 1.15) + p[2] * 0.12];
        addBarkTube(vcol, {
          points: [[p[0], p[1] * 0.9 - 0.05, p[2]], [(p[0] + ex) / 2, p[1] * 0.45, (p[2] + ez) / 2], [ex, 0.2, ez], [ex + tx * 0.22, 0.06, ez + tz * 0.22]],
          radii: [rads[si] * 0.5, rads[si] * 0.36, rads[si] * 0.22, 0.055], sides: 5, cols: P.bark, P, phase: fi + ri, mossy: 0.4,
        });
        if (fi === 0) addGroundRock(vcol, rnd, { x: ex + tx * 0.2, z: ez + tz * 0.2, rx: 0.62, ry: 0.42, rz: 0.58, cols: [P.stone[2], P.stone[0], P.earth[1]], seg: 6, rings: 3 });
      }
      // moss cushions riding the root arch
      for (const mi of [1, 2]) {
        const p = pts[mi];
        addMossPatch(vcol, rnd, { x: p[0], y: p[1] + rads[mi] * 0.72, z: p[2], rx: rads[mi] * 1.15, ry: 0.12, rz: rads[mi] * 0.86, P, gold: (ri + mi) % 4 === 1 });
      }
    }
    // soil / rock clump gripped by the root tip
    const tip = pts[pts.length - 1];
    const [tr, ta] = [R.reach * 0.98, R.ang + R.drift * 0.5];
    const [cx, cz] = rootPos(tr, ta);
    addBlob(vcol, { center: [cx, 0.18, cz], radii: [1.02, 0.3, 0.94], seg: lod ? 5 : 8, rings: lod ? 3 : 4, floor: 0, color: vary(P.earth[1], rnd, 0.08), colorFn: (c, n) => { const up = clamp01(n[1] * 0.5 + 0.5); return vary(mixc(P.earthDark, P.earth[2], up * 0.8), rnd, 0.08); } });
    addGroundRock(vcol, rnd, { x: cx, z: cz, rx: 0.72, ry: 0.46, rz: 0.66, cols: [P.stone[1], P.stone[3], P.earth[2]], seg: lod ? 5 : 7, rings: lod ? 3 : 4 });
    addGroundRock(vcol, rnd, { x: cx + 0.55 * R.xs, z: cz + 0.35, rx: 0.46, ry: 0.32, rz: 0.42, cols: [P.stone[2], P.stone[4], P.earth[0]], seg: 5, rings: 3 });
    addMossPatch(vcol, rnd, { x: cx, y: 0.42, z: cz, rx: 0.72, ry: 0.16, rz: 0.6, P, gold: ri % 2 === 0 });
    if (!lod) addMossPatch(vcol, rnd, { x: cx + 0.55 * R.xs, y: 0.3, z: cz + 0.35, rx: 0.4, ry: 0.1, rz: 0.34, P });
    // grass tuft + fern at each clump
    if (!lod) {
      addGrassTuft(vcol, rnd, { x: cx + 0.45, y: 0, z: cz - 0.4, h: 0.42, n: 6, P });
      addFern(vcol, rnd, { x: cx - 0.5 * R.xs, y: 0, z: cz - 0.35, size: 0.7, n: 5, P });
    }
    void tip;
  }

  // ── FERNS / GRASS / FLOWERS / MUSHROOMS around the buttress ring ──
  const fernAngles = [58, 128, 198, 272, 340, 12, 40, 112, 222, 292];
  for (let i = 0; i < (lod ? 2 : fernAngles.length); i += 1) {
    const a = fernAngles[i]; const r = i < 6 ? 2.0 + 0.7 * hash3(i, 2, 4) : 2.75 + 0.55 * hash3(i, 2, 4);
    const [x, z] = rootPos(r, a);
    addFern(vcol, rnd, { x, y: 0, z, size: 0.85 + 0.35 * hash3(i, 5, 1), n: lod ? 4 : 7, P });
  }
  for (let i = 0; i < (lod ? 5 : 22); i += 1) {
    const a = i * 37.5 + (rnd() - 0.5) * 14; const r = 1.45 + rnd() * 2.4;
    const [x, z] = rootPos(r, a);
    addGrassTuft(vcol, rnd, { x, y: 0, z, h: 0.34 + 0.26 * rnd(), n: lod ? 3 : 6, P, spread: 1.15 });
  }
  if (!lod) {
    for (const [a, r] of [[146, 1.75], [268, 1.8], [52, 2.7], [335, 1.6], [190, 2.6], [78, 3.3], [250, 3.2]]) {
      const [x, z] = rootPos(r, a);
      addFlowers(vcol, rnd, { x, y: 0, z, n: 4, h: 0.32, P });
    }
    // mushroom cluster at the trunk foot
    for (const [mx, mz, ms] of [[-1.55, -0.65, 1.0], [-1.7, -0.32, 0.75], [-1.35, -0.95, 0.6]]) {
      addSpike(vcol, { at: [mx, 0, mz], dir: [0.08, 1, -0.05], len: 0.16 * ms, r: 0.05 * ms, sides: 5, color: hex('#ddd2b6'), cap: false });
      addBlob(vcol, { center: [mx + 0.012, 0.17 * ms, mz - 0.008], radii: [0.16 * ms, 0.085 * ms, 0.16 * ms], seg: 7, rings: 3, color: hex('#a4492f'), colorFn: (c, n) => { const up = clamp01(n[1] * 0.5 + 0.5); let col = scalec(mixc(hex('#7a2f20'), hex('#c25a36'), up), 0.85 + 0.25 * up); if (hash3(c[0] * 41, c[1] * 37, c[2] * 29) > 0.78) col = hex('#e3d3ad'); return col; } });
    }
    // small extra trunk-foot rocks + fallen twigs
    for (const [a, r, s] of [[205, 1.55, 0.34], [330, 1.45, 0.3], [70, 1.5, 0.28]]) {
      const [x, z] = rootPos(r, a);
      addGroundRock(vcol, rnd, { x, z, rx: s * 1.2, ry: s * 0.75, rz: s, cols: [P.stone[1], P.stone[4], P.earth[1]], seg: 5, rings: 3 });
    }
    for (let k = 0; k < 3; k += 1) {
      const a = 100 + k * 70; const [x, z] = rootPos(1.8 + 0.4 * k, a);
      addBarkTube(vcol, { points: [[x, 0.07, z], [x + 0.42, 0.06, z + 0.18], [x + 0.8, 0.06, z - 0.05]], radii: [0.07, 0.055, 0.035], sides: 4, cols: [P.bark[1], P.barkHi], P, phase: k, mossy: 0 });
    }
  }

  const colliders = [
    { center: [0, 2.05, 0], size: [2.75, 4.1, 2.75], label: 'trunk_base' },
    { center: [2.0, 0.55, 0.75], size: [3.1, 1.1, 2.5], label: 'roots_east' },
    { center: [-2.05, 0.55, -0.45], size: [3.2, 1.1, 2.5], label: 'roots_west' },
  ];
  return { vcol, glow, colliders };
}

const DEF = {
  id: 'giant_roots', rootName: 'GiantRoots', kind: 'world_object', name: 'Giant Buttress Root Tangle',
  build: buildGiantRoots, budget: 8000, lodDist: 70,
  meta: {
    region_tag: 'SUNLIT_WILDS', states: ['intact'],
    footprint: { width: 9.0, depth: 8.8, note: 'trunk ~2.9 m wide, 5 buttress roots sweeping out to r ~4.0 m; root arches reach ~2.3 m high' },
    silhouette_note: 'uprooted hollow bark-fluted stump (about 4.9 m with splintered rim) with five thick buttress roots arching out like tentacles to grip mossy soil/rock clumps; fern/grass skirt; warm bark browns + graded moss green',
    placement_note: 'single-state placeable; clusters in forest clearings / SUNLIT_WILDS edges, rotate freely (radial); colliders on trunk + two root masses',
  },
};

export async function run(which = 'giant_roots') {
  if (which !== 'all' && which !== 'giant_roots') return [];
  const r = await emitAsset({ ...DEF, generator: 'aether f2-world-b build_giant_roots' });
  reportRow(r, DEF.budget);
  return [r];
}
if (isMain(import.meta.url)) run(process.argv[2] || 'giant_roots').catch((e) => { console.error(e); process.exit(1); });
