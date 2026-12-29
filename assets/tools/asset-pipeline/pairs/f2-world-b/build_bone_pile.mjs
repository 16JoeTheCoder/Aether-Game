// build_bone_pile.mjs — half-buried beast skeleton prop (~3.2 x 2.1 m footprint, ~1.25 m high, BASALT_CANYONS).
// Ribcage arc (6 rib pairs + snapped ribs), vertebra spine with dorsal fins, horned half-buried skull with jaw +
// teeth + eye sockets, scattered longbones/vertebrae/rib shards, earth mound + pebbles + grass tufts + flowers.
// Colliders: 1. Usage: node assets/tools/asset-pipeline/pairs/f2-world-b/build_bone_pile.mjs
import {
  ColourMesh, hex, mixc, scalec, addBox, addBlob, addSpike, addTube, rng, hash3, DEG, eulerBasis, vadd, vmul, vnorm, vary, clamp01,
  addChip, addGroundRock, addMossPatch, addGrassTuft, addFlowers, addBone, addRib, addBarkTube,
  addTriFacing, addQuadFacing, PAL_COMMON, isMain,
} from './lib_props.mjs';
import { emitAsset, reportRow } from './lib_world.mjs';

export const PAL_BONE = {
  ...PAL_COMMON,
  horn: [hex('#4a3f33'), hex('#665748'), hex('#332b23'), hex('#84725a')],
  soil: [hex('#5a4a35'), hex('#4a3c2b'), hex('#6b5a41')],
};

export function buildBonePile(lod) {
  const P = PAL_BONE; const rnd = rng(7606);
  const vcol = new ColourMesh(); const glow = new ColourMesh();
  const boneTone = (base, y) => {
    const dirt = clamp01(1 - y / 0.45) * 0.55;
    return mixc(base, P.earthDark, dirt * 0.8);
  };

  // ── EARTH MOUND / HALF-BURIED BASE ───────────────────────────────────────────────────────────────
  addBlob(vcol, { center: [0.1, 0.03, 0.04], radii: [1.62, 0.07, 1.06], seg: lod ? 7 : 11, rings: lod ? 3 : 4, floor: 0, color: vary(P.earth[1], rnd, 0.06), colorFn: (c, n) => { const up = clamp01(n[1] * 0.5 + 0.5); return vary(mixc(P.dirtDark, P.earth[2], 0.2 + 0.7 * up), rnd, 0.07); } });
  // raised earth drifts burying the rib ends / spine
  addBlob(vcol, { center: [-0.15, 0.1, -0.46], radii: [1.1, 0.16, 0.42], seg: lod ? 5 : 8, rings: 3, floor: 0, color: vary(P.earth[0], rnd, 0.06), colorFn: (c, n) => vary(mixc(P.earthDark, P.earth[2], clamp01(n[1] * 0.5 + 0.5)), rnd, 0.07) });
  addBlob(vcol, { center: [0.25, 0.09, 0.52], radii: [1.0, 0.14, 0.38], seg: lod ? 5 : 8, rings: 3, floor: 0, color: vary(P.earth[1], rnd, 0.06), colorFn: (c, n) => vary(mixc(P.earthDark, P.earth[2], clamp01(n[1] * 0.5 + 0.5)), rnd, 0.07) });

  // ── SPINE: 9 vertebrae with dorsal fin spikes along X ────────────────────────────────────────────
  const spineY = 0.2;
  for (let i = 0; i < (lod ? 5 : 9); i += 1) {
    const t = i / 8; const x = -0.58 + t * 1.18; const z = 0.02 + 0.05 * Math.sin(t * 3.1); const yy = spineY + 0.08 * Math.sin(t * Math.PI) - 0.04;
    const base = vary(P.bone[(i + 1) % P.bone.length], rnd, 0.05);
    const col = boneTone(base, yy);
    addBlob(vcol, { center: [x, yy, z], radii: [0.075, 0.085, 0.1], seg: 5, rings: 3, color: col, colorFn: (c, n) => scalec(col, 0.8 + 0.3 * clamp01(n[1] * 0.5 + 0.5)) });
    addSpike(vcol, { at: [x, yy + 0.06, z], dir: [0.08, 1, 0.06 * (i % 2 ? 1 : -1)], len: 0.15 + 0.08 * Math.sin(t * Math.PI), r: 0.045, sides: 4, color: scalec(col, 0.95), tipColor: P.bone[2], cap: false });
  }

  // ── RIBCAGE: 6 rib pairs arching over the spine, ends half-buried, 2 snapped ──
  const ribXs = [-0.52, -0.33, -0.12, 0.1, 0.3, 0.48];
  const ribScale = [0.72, 0.92, 1.0, 1.0, 0.93, 0.78];
  for (let i = 0; i < ribXs.length; i += 1) {
    for (const s of [-1, 1]) {
      const xr = ribXs[i] + (s > 0 ? 0.025 : -0.025); const sc = ribScale[i] * (0.96 + 0.08 * hash3(i, s + 2, 3));
      const broken = (i === 1 && s === 1) || (i === 4 && s === -1);
      const full = [
        [xr, 0.14, s * 0.05], [xr - 0.02, 0.2 + 0.42 * sc, s * 0.27 * sc], [xr - 0.03, 0.2 + 0.86 * sc, s * 0.46 * sc],
        [xr - 0.02, 0.2 + 0.72 * sc, s * 0.6 * sc], [xr, 0.06, s * 0.66 * sc],
      ];
      const pts = broken ? full.slice(0, 3).map((p, k) => (k === 2 ? [p[0], p[1] - 0.1, p[2] - 0.02] : p)) : full;
      if (lod) pts.length = Math.min(pts.length, 3);
      const baseC = vary(P.bone[(i + (s > 0 ? 0 : 1)) % 4], rnd, 0.05);
      // ribs get sunlit pale on top, earth-stained at the buried base
      addTube(vcol, {
        points: pts, radii: pts.map((_, k) => (0.055 - 0.012 * (k / Math.max(1, pts.length - 1))) * (0.85 + 0.15 * ribScale[i])),
        sides: lod ? 4 : 5, color: baseC,
        colorFn: (l, k) => { const yy = 0.2 + 0.86 * sc * Math.sin(((l + 0.5) / Math.max(1, pts.length - 1)) * Math.PI * 0.75); const c = i % 3 === 0 ? mixc(baseC, P.bone[2], 0.25) : baseC; return scalec(boneTone(vary(c, rnd, 0.05), yy), k % 2 ? 0.9 : 1.08); },
        cap: true, phase: i * 0.4 + s,
      });
      if (broken && !lod) {
        // splintered rib end
        const e = pts[pts.length - 1];
        addSpike(vcol, { at: e, dir: [0.2 * s, 0.8, 0.4 * s], len: 0.1, r: 0.04, sides: 4, color: scalec(baseC, 1.1), cap: false });
      }
    }
  }

  // ── SKULL: half-buried horned beast skull at +X, facing +X/+Z ────────────────────────────────────
  {
    const sx = 1.04, sy = 0.34, sz = 0.12;
    // cranium (graded pale top → earth-stained bottom)
    const cBase = P.bone[1];
    addBlob(vcol, {
      center: [sx, sy, sz], radii: [0.3, 0.27, 0.26], seg: lod ? 6 : 9, rings: lod ? 4 : 5, rot: [0.1, 0.35, -0.12], floor: 0.02,
      jitter: (x, y, z) => 1 + 0.08 * Math.sin(x * 4.3 + y * 3.1) + 0.05 * Math.cos(z * 5.1),
      colorFn: (c, n) => { const up = clamp01(n[1] * 0.5 + 0.55); const base = mixc(P.bone[3], P.bone[2], up); return scalec(boneTone(vary(base, rnd, 0.04), c[1]), 0.78 + 0.32 * up); },
    });
    // brow ridge (heavier bone plate above the eyes)
    addBlob(vcol, { center: [sx + 0.14, sy + 0.16, sz + 0.02], radii: [0.2, 0.085, 0.24], seg: lod ? 5 : 7, rings: 3, rot: [0, 0.3, -0.25], color: P.bone[2], colorFn: (c, n) => scalec(vary(mixc(P.bone[1], P.bone[2], clamp01(n[1] * 0.5 + 0.6)), rnd, 0.05), 0.85 + 0.25 * clamp01(n[1] * 0.5 + 0.5)) });
    // snout: tapered nasal block projecting +X and slightly down into the dirt
    const snout0 = [sx + 0.2, sy - 0.03, sz + 0.05]; const snout1 = [sx + 0.52, sy - 0.16, sz + 0.19];
    addTube(vcol, { points: [snout0, [(snout0[0] + snout1[0]) / 2, (snout0[1] + snout1[1]) / 2 + 0.01, (snout0[2] + snout1[2]) / 2], snout1], radii: [0.19, 0.155, 0.09], sides: lod ? 5 : 7, color: P.bone[1], colorFn: (l, i) => { const up = i < 3 ? 1.08 : 0.84; const c = l === 0 ? mixc(P.bone[1], P.bone[0], 0.3) : mixc(P.bone[2], P.bone[1], 0.5); return scalec(boneTone(vary(c, rnd, 0.05), 0.4 - l * 0.1), up); }, cap: true, phase: 0.4 });
    // nasal dark hole on the snout top
    addBlob(vcol, { center: [sx + 0.4, sy + 0.055, sz + 0.13], radii: [0.1, 0.05, 0.075], seg: 6, rings: 2, rot: [0.25, 0.4, -0.3], color: hex('#2e261d') });
    // eye sockets (dark hollows on both sides + brow shadow)
    for (const s of [-1, 1]) {
      const ex = sx + 0.2, ey = sy + 0.06, ez = sz + 0.08 + s * 0.17;
      addBlob(vcol, { center: [ex, ey, ez], radii: [0.095, 0.085, 0.055], seg: 6, rings: 3, rot: [0, 0.35, 0], color: hex('#221c15'), colorFn: (c, n) => scalec(mixc(hex('#16120d'), hex('#3a3026'), clamp01(n[1] * 0.5 + 0.5)), 0.85 + 0.2 * clamp01(n[1] * 0.5 + 0.5)) });
      // cheekbone ridge under the eye
      addBlob(vcol, { center: [sx + 0.16, sy - 0.07, sz + s * 0.19], radii: [0.17, 0.045, 0.06], seg: 5, rings: 3, rot: [0, 0.4 + s * 0.15, -0.15], color: P.bone[0] });
    }
    // teeth: row of pale spikes along the upper jaw edges near the snout
    for (let k = 0; k < (lod ? 4 : 8); k += 1) {
      const s = k % 2 ? 1 : -1; const t = 0.3 + 0.6 * Math.floor(k / 2) / 3;
      const tx = sx + 0.38 + t * 0.12, ty = sy - 0.1 - t * 0.08, tz = sz + 0.08 + s * (0.1 - 0.02 * t);
      addSpike(vcol, { at: [tx, ty, tz], dir: [0.15, -1, 0.1 * s], len: 0.11 - 0.02 * (k % 3 === 0), r: 0.032, sides: 4, color: P.bone[2], tipColor: hex('#f0ead6'), cap: false });
    }
    // lower jaw arc resting on the ground under the snout
    if (!lod) {
      const jawPts = [[sx + 0.12, 0.09, sz - 0.14], [sx + 0.34, 0.075, sz - 0.03], [sx + 0.5, 0.07, sz + 0.12], [sx + 0.37, 0.075, sz + 0.3], [sx + 0.15, 0.09, sz + 0.26]];
      addTube(vcol, { points: jawPts, radii: [0.055, 0.06, 0.06, 0.055, 0.05], sides: 5, color: P.bone[1], colorFn: (l, i) => scalec(mixc(P.bone[0], P.bone[2], i % 2 ? 0.7 : 0.2), 0.82 + 0.18 * (l > 0 ? 1 : 0.4)), cap: true, phase: 0.6 });
    }
    // horns: two curved horns sweeping back and up from the cranium (dark horn material with worn tips)
    for (const s of [-1, 1]) {
      const base = [sx - 0.06, sy + 0.2, sz + s * 0.16];
      const pts = [base, [base[0] - 0.22, base[1] + 0.16, base[2] + s * 0.18], [base[0] - 0.46, base[1] + 0.42, base[2] + s * 0.28], [base[0] - 0.56, base[1] + 0.72, base[2] + s * 0.24]].map((p) => (lod ? p : p));
      const hp = lod ? [pts[0], pts[1], pts[3]] : pts;
      addTube(vcol, {
        points: hp, radii: lod ? [0.105, 0.08, 0.02] : [0.11, 0.095, 0.07, 0.025], sides: lod ? 4 : 6, color: P.horn[1],
        colorFn: (l, i) => { const t = l / Math.max(1, hp.length - 2); const base2 = mixc(P.horn[2], P.horn[0], clamp01(t * 1.4)); const c = t > 0.72 ? mixc(base2, P.bone[2], 0.55) : base2; return scalec(vary(c, rnd, 0.06), i % 2 ? 1.12 : 0.86); },
        cap: true, phase: s * 0.7,
      });
      // horn base boss
      addBlob(vcol, { center: base, radii: [0.13, 0.12, 0.125], seg: 6, rings: 3, color: P.horn[3], colorFn: (c, n) => scalec(mixc(P.horn[2], P.horn[3], clamp01(n[1] * 0.5 + 0.5)), 0.85 + 0.25 * clamp01(n[1] * 0.5 + 0.5)) });
    }
  }

  // ── SCATTERED LONG BONES / VERTEBRAE / SHARDS ────────────────────────────────────────────────────
  const longBones = [
    [[-1.35, 0.09, 0.35], [-0.82, 0.07, 0.72], 0.065], [[0.55, 0.08, -0.78], [1.12, 0.07, -0.92], 0.062],
    [[-0.68, 0.08, -0.82], [-0.3, 0.07, -0.98], 0.055], [[1.42, 0.08, -0.3], [1.68, 0.07, 0.12], 0.055],
    [[-0.05, 0.075, 0.86], [0.5, 0.065, 0.96], 0.05],
  ];
  for (let i = 0; i < (lod ? 3 : longBones.length); i += 1) addBone(vcol, { from: longBones[i][0], to: longBones[i][1], r: longBones[i][2], cols: P.bone, P });
  if (!lod) {
    // loose vertebrae
    for (const [x, z, r] of [[-0.95, -0.55, 0.3], [0.72, 0.7, 0.9], [-1.55, -0.1, 1.9], [1.55, 0.55, 0.2]]) {
      addBlob(vcol, { center: [x, 0.085, z], radii: [0.085, 0.065, 0.095], seg: 5, rings: 3, rot: [0.2, r, 0.1], color: vary(P.bone[1], rnd, 0.06), colorFn: (c, n) => scalec(mixc(P.bone[3], P.bone[1], clamp01(n[1] * 0.5 + 0.7)), 0.85 + 0.25 * clamp01(n[1] * 0.5 + 0.5)) });
      addSpike(vcol, { at: [x, 0.11, z], dir: [Math.cos(r) * 0.2, 1, Math.sin(r) * 0.2], len: 0.1, r: 0.035, sides: 4, color: P.bone[1], cap: false });
    }
    // rib shards sticking out of the soil near the ribcage ends
    addRib(vcol, { pts: [[0.7, 0.06, 0.66], [0.74, 0.3, 0.74], [0.78, 0.48, 0.82]], r: 0.045, cols: P.bone, P, sides: 4, dirtBase: 0.5 });
    addRib(vcol, { pts: [[-0.8, 0.06, -0.6], [-0.85, 0.28, -0.68], [-0.9, 0.4, -0.74]], r: 0.042, cols: P.bone, P, sides: 4, dirtBase: 0.5 });
    // bone chips
    for (let k = 0; k < 4; k += 1) addChip(vcol, rnd, { x: 0.72 + k * 0.16, y: 0.07, z: -0.2 - k * 0.1, s: 0.055, col: vary(P.bone[1], rnd, 0.08) });
  }

  // ── GROUND DRESSING: pebbles, grass tufts, flowers, moss ──
  for (let i = 0; i < (lod ? 3 : 8); i += 1) {
    const a = i * 45 + 20; const rr = 1.5 + 0.28 * hash3(i, 1, 5);
    addChip(vcol, rnd, { x: Math.cos(a * DEG) * rr, y: 0.07, z: Math.sin(a * DEG) * rr * 0.78, s: 0.11 + 0.09 * hash3(i, 2, 3), col: vary(P.stone[(i + 1) % 6], rnd, 0.1) });
  }
  for (let i = 0; i < (lod ? 3 : 9); i += 1) {
    const a = i * 42 + 8; const rr = 1.45 + 0.35 * hash3(i, 4, 2);
    addGrassTuft(vcol, rnd, { x: Math.cos(a * DEG) * rr, y: 0, z: Math.sin(a * DEG) * rr * 0.72, h: 0.3 + 0.22 * rnd(), n: lod ? 3 : 5, P, spread: 1.1 });
  }
  if (!lod) {
    for (const [x, z] of [[-1.45, 0.72], [1.2, -0.86]]) addFlowers(vcol, rnd, { x, y: 0, z, n: 3, h: 0.26, P });
    addMossPatch(vcol, rnd, { x: -0.6, y: 0.1, z: 0.52, rx: 0.42, ry: 0.07, rz: 0.26, P });
    addMossPatch(vcol, rnd, { x: 0.55, y: 0.1, z: -0.52, rx: 0.36, ry: 0.06, rz: 0.24, P, gold: true });
  }

  const colliders = [
    { center: [0.15, 0.62, 0.05], size: [2.9, 1.24, 1.9], label: 'bone_pile' },
  ];
  return { vcol, glow, colliders };
}

const DEF = {
  id: 'bone_pile', rootName: 'BonePile', kind: 'world_object', name: 'Half-Buried Beast Remains',
  build: buildBonePile, budget: 2500, lodDist: 45,
  meta: {
    region_tag: 'BASALT_CANYONS', states: ['intact'],
    footprint: { width: 3.4, depth: 2.3, note: 'ribcage arc 1.5 m long x 1.3 m wide (top ~1.1 m), horned skull at +X reaching ~1.25 m, earth mound 3.2 x 2.1 m' },
    silhouette_note: 'half-buried ribcage arc (6 rib pairs, two snapped) with a spined vertebra row, horned skull with dark eye sockets and teeth at the +X end, scattered longbones and earth drifts with grass tufts; bleached bone whites against warm dirt',
    placement_note: 'single-state placeable; BASALT_CANYONS / ash-edge wasteland dressing (works in any dry biome); 1 collider over the ribcage + skull spine; no glow',
  },
};

export async function run(which = 'bone_pile') {
  if (which !== 'all' && which !== 'bone_pile') return [];
  const r = await emitAsset({ ...DEF, generator: 'aether f2-world-b build_bone_pile' });
  reportRow(r, DEF.budget);
  return [r];
}
if (isMain(import.meta.url)) run(process.argv[2] || 'bone_pile').catch((e) => { console.error(e); process.exit(1); });
