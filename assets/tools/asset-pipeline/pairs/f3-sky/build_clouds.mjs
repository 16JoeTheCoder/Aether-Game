// build_clouds.mjs — sculpted stylised cloud sky objects for pair f3-sky (pure vertex colour, 1 material):
//   sky_cloud_bank         fair-weather cumulus bank (stacked billow towers on a flat shelf + wisps)
//   sky_cloud_storm        cumulonimbus front: sheared anvil, billowing tower, dark shelf base, rain shafts, lightning
//   sky_cloud_lenticular   stacked faceted lens (saucer) cloud
import {
  ColourMesh, hex, mixc, scalec, clamp01, smooth, hash3, eulerBasis, applyBasis,
  vadd, vsub, vmul, vcross, vdot, vnorm, vlen, addRibbon, addShard, quadOut, jitterCol, ramp3,
} from './lib_sky.mjs';

const P = (obj) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, Array.isArray(v) ? v.map((h) => hex(h)) : hex(v)]));

const PAL = {
  fair: P({
    deep: '#1c2450', shade: '#2e3a78', mid: '#4a56a0', lit: '#7e86c4', hi: '#c8c6e4',
    rim: '#d8a470', bounce: '#98687c', edge: '#b88470',
  }),
  storm: P({
    deep: '#0a0c20', shade: '#121634', mid: '#1c2248', lit: '#283068', hi: '#454e90',
    rim: '#c08a5a', bounce: '#24204a', edge: '#6a5480',
  }),
  lens: P({
    deep: '#232a5c', shade: '#38407c', mid: '#5860a0', lit: '#8890c0', hi: '#c4c0d8',
    rim: '#e8b07c', bounce: '#a07088', edge: '#cc9878',
  }),
};

/** 5-tone cloud shading from face normal + hash variation. Baked grading stays mid-heavy so the
 *  lit crowns read bright while the body keeps its lavender / slate hue under scene lighting. */
function cloudShade(pal, n, cen, seed, sunDir, rimBoost = 1) {
  const s = vdot(n, sunDir), up = n[1];
  const k = clamp01(0.16 + 0.76 * (s * 0.62 + up * 0.5));
  let c;
  if (k < 0.26) c = mixc(pal.deep, pal.shade, smooth(0, 0.26, k));
  else if (k < 0.5) c = mixc(pal.shade, pal.mid, smooth(0.26, 0.5, k));
  else if (k < 0.74) c = mixc(pal.mid, pal.lit, smooth(0.5, 0.74, k));
  else c = mixc(pal.lit, pal.hi, smooth(0.74, 1, k));
  // cool/peach bounce on underbellies
  if (up < -0.08) c = mixc(c, pal.bounce, clamp01((-up - 0.08) * 0.95) * 0.55);
  // warm rim where the sun grazes the crown
  if (s > 0.68 && up > 0.2) c = mixc(c, pal.rim, clamp01((s - 0.68) / 0.26) * 0.52 * rimBoost);
  return jitterCol(c, hash3(cen[0] * 2.3 + seed, cen[1] * 2.1, cen[2] * 2.7), 0.07);
}

/** Hand-sculpted billow lobe (lat-long blob with lumpy jitter, soft-flattened belly, 5-tone grading). */
function addCloudLobe(mesh, { center, radii, rot = [0, 0, 0], seg = 10, rings = 6, seed = 1, pal, sunDir, floor = null, jit = 0.16, rimBoost = 1, dent = 0.0, flatK = 0.14 }) {
  const M = eulerBasis(rot);
  const [rx, ry, rz] = radii;
  const ph = seed * 1.37;
  const jig = (x, y, z) => 1 + jit * (0.42 * Math.sin(x * 3.3 + ph) * Math.cos(z * 2.9 + ph * 0.6) + 0.3 * Math.sin(y * 4.1 + ph * 1.3) + 0.18 * Math.sin(x * 7.1 + ph) * Math.sin(z * 6.3 + ph * 2.1) + 0.1 * Math.sin(y * 9.3 + ph));
  const pt = (i, j) => {
    const a = (i / seg) * Math.PI * 2, b = (j / rings) * Math.PI;
    const ux = Math.sin(b) * Math.cos(a), uy = Math.cos(b), uz = Math.sin(b) * Math.sin(a);
    let k = jig(ux, uy, uz);
    if (dent) k -= dent * Math.max(0, Math.sin(b) * Math.cos(a * 3 + ph)) * 0.35;
    let p = [ux * rx * k, uy * ry * k, uz * rz * k];
    p = applyBasis(M, p);
    p = vadd(center, p);
    if (floor !== null && p[1] < floor) p[1] = floor - (floor - p[1]) * flatK;
    return p;
  };
  for (let j = 0; j < rings; j += 1) for (let i = 0; i < seg; i += 1) {
    const a = pt(i, j), b = pt(i + 1, j), c = pt(i + 1, j + 1), d = pt(i, j + 1);
    const out = vsub(vadd(vadd(a, c), vadd(b, d)), vmul(center, 4));
    const emit = (p, q, r) => {
      const cr = vcross(vsub(q, p), vsub(r, p));
      if (vlen(cr) < 1e-10) return;
      let n = vnorm(cr);
      if (vdot(n, out) < 0) { const t = q; q = r; r = t; n = vmul(n, -1); }
      const cen = [(p[0] + q[0] + r[0]) / 3, (p[1] + q[1] + r[1]) / 3, (p[2] + q[2] + r[2]) / 3];
      mesh.tri(p, q, r, cloudShade(pal, n, cen, seed, sunDir, rimBoost));
    };
    if (j === 0) emit(a, c, d); else if (j === rings - 1) emit(a, b, c); else { emit(a, b, c); emit(a, c, d); }
  }
}

// ════════════════════════════════════════════════════════════════════════════════════════════════
// 1. SKY_CLOUD_BANK — fair-weather cumulus bank
// ════════════════════════════════════════════════════════════════════════════════════════════════
export function buildCloudBank(lod) {
  const pal = PAL.fair; const vcol = new ColourMesh();
  const sunDir = vnorm([0.48, 0.66, 0.58]);
  const FLOOR = -3.65;
  const Y0 = -1.1; // recentre the bank on the pivot
  // [x, y, z, rx, ry, rz, rotZ(deg), rotY(deg), rimBoost]
  const lobes = lod ? [
    [-7.2, -0.2, 0.1, 4.4, 2.3, 3.0, 0, 0, 1],
    [-6.0, 1.4, 0.2, 2.8, 1.7, 2.2, 0, 0, 1],
    [-5.3, 2.5, 0.0, 1.8, 1.25, 1.5, 0, 0, 1],
    [-1.8, 0.3, 0.2, 4.8, 2.5, 3.1, 0, 0, 1],
    [2.0, 0.7, 0.1, 4.1, 2.5, 3.1, 0, 0, 1],
    [2.4, 2.1, 0.2, 3.0, 1.8, 2.4, 0, 0, 1],
    [2.2, 3.3, 0.1, 2.2, 1.4, 1.8, 0, 0, 1],
    [2.6, 4.1, 0.1, 1.35, 0.95, 1.2, 0, 0, 1],
    [5.6, 0.35, 0.2, 3.0, 1.8, 2.3, 0, 0, 1],
    [8.4, 0.1, -0.1, 2.9, 1.6, 2.3, 0, 0, 1],
    [8.9, 1.0, -0.1, 1.9, 1.1, 1.55, 0, 0, 1],
    [9.2, 1.65, -0.05, 1.05, 0.68, 0.92, 0, 0, 1],
    [-8.6, 0.3, -0.2, 2.3, 1.2, 1.85, 0, 0, 1],
    [1.4, 0.2, -2.6, 2.5, 1.0, 1.4, 0, 0, 1],
  ] : [
    // base shelf
    [-7.6, -1.25, 0.3, 3.9, 1.4, 2.7, 0, 14, 0.9],
    [-2.3, -1.15, 0.6, 4.7, 1.55, 3.0, 0, -8, 0.9],
    [3.4, -1.2, 0.0, 4.9, 1.5, 3.1, 0, 10, 0.9],
    [8.5, -1.3, -0.2, 3.5, 1.25, 2.35, 0, -12, 0.9],
    // left tower
    [-6.6, 0.25, 0.1, 3.3, 1.95, 2.7, 0, 8, 1.05],
    [-6.0, 1.55, 0.2, 2.5, 1.55, 2.1, 0, -10, 1.1],
    [-5.4, 2.55, 0.0, 1.65, 1.15, 1.42, 0, 20, 1.15],
    [-5.0, 3.15, 0.15, 0.92, 0.66, 0.85, 0, -14, 1.15],
    // centre-right main tower
    [2.0, 0.55, 0.1, 4.0, 2.4, 3.1, 0, -6, 1.0],
    [0.2, 1.3, 0.3, 2.4, 1.5, 2.0, 0, 16, 1.08],
    [2.4, 2.15, 0.2, 2.9, 1.75, 2.35, 0, -12, 1.12],
    [2.0, 3.3, 0.1, 2.1, 1.35, 1.75, 0, 10, 1.15],
    [2.55, 4.0, 0.15, 1.32, 0.95, 1.15, 0, -18, 1.15],
    [2.95, 4.45, 0.1, 0.75, 0.55, 0.7, 0, 12, 1.15],
    // right shoulder
    [8.3, 0.1, -0.1, 2.8, 1.5, 2.2, 0, 14, 1.02],
    [8.9, 1.0, -0.1, 1.8, 1.05, 1.5, 0, -8, 1.1],
    [9.2, 1.65, -0.05, 1.0, 0.65, 0.9, 0, 20, 1.12],
    // mid fillers front + back
    [-2.6, 0.5, 0.35, 2.6, 1.45, 2.1, 0, -14, 1.05],
    [5.6, 0.35, 0.2, 2.7, 1.4, 2.1, 0, 9, 1.05],
    [-8.6, 0.3, -0.2, 2.2, 1.15, 1.8, 0, 6, 1.04],
    [-4.2, 1.3, -0.35, 1.9, 1.2, 1.6, 0, -16, 1.08],
    [5.0, 1.75, -0.5, 2.0, 1.2, 1.6, 0, 12, 1.1],
    [-1.2, 2.15, -0.45, 1.5, 1.0, 1.3, 0, 18, 1.1],
    [6.8, 2.05, -0.3, 1.2, 0.8, 1.0, 0, -12, 1.1],
    [-3.6, -0.35, 2.35, 2.1, 0.95, 1.35, 0, 8, 1.02],
    [4.9, -0.3, 2.3, 1.9, 0.9, 1.25, 0, -10, 1.02],
    // wispy trailing lobes
    [-11.2, -0.95, 0.2, 2.2, 0.78, 1.3, -8, 14, 0.95],
    [-12.6, -1.15, -0.1, 1.5, 0.52, 0.92, 6, -8, 0.9],
    [11.6, -0.8, 0.1, 2.0, 0.72, 1.2, 8, -12, 0.95],
    [12.9, -1.0, 0.0, 1.3, 0.46, 0.82, -6, 10, 0.9],
    [-9.4, 1.0, -0.6, 2.0, 0.74, 1.15, -10, 18, 1.05],
    [-10.6, 1.28, -0.8, 1.3, 0.46, 0.8, 8, -12, 1.05],
    [10.9, 0.55, -0.5, 1.7, 0.62, 1.0, -8, 12, 1.02],
    [1.2, 0.35, -2.9, 2.2, 0.85, 1.2, 0, 8, 1.0],
    // shoulder rim tufts (scalloped silhouette)
    [-7.6, 1.75, 0.3, 1.1, 0.72, 0.95, 0, 0, 1.15],
    [-4.3, 3.0, -0.1, 0.85, 0.58, 0.75, 0, 0, 1.15],
    [0.7, 2.9, 0.35, 1.05, 0.72, 0.9, 0, 0, 1.15],
    [3.9, 3.45, 0.0, 1.0, 0.7, 0.88, 0, 0, 1.15],
    [1.35, 4.55, 0.15, 0.68, 0.5, 0.62, 0, 0, 1.15],
    [7.6, 1.65, 0.2, 0.95, 0.62, 0.82, 0, 0, 1.12],
    [10.05, 1.25, 0.0, 0.78, 0.5, 0.68, 0, 0, 1.1],
    [-5.9, 0.4, 2.25, 1.35, 0.82, 1.05, 0, 0, 1.05],
  ];
  for (let k = 0; k < lobes.length; k += 1) {
    const [x, y, z, rx, ry, rz, rotZ, rotY, rimBoost] = lobes[k];
    addCloudLobe(vcol, {
      center: [x, y + Y0, z], radii: [rx, ry, rz], rot: [0, rotY, rotZ], seed: 20 + k * 1.7,
      seg: lod ? 6 : (rx > 2.6 ? 11 : 9), rings: lod ? 4 : (rx > 2.6 ? 6 : 5),
      pal, sunDir, floor: FLOOR, jit: 0.17, rimBoost,
    });
  }
  return { vcol, glow: null };
}

// ════════════════════════════════════════════════════════════════════════════════════════════════
// 2. SKY_CLOUD_STORM — cumulonimbus with sheared anvil, dark shelf base, rain shafts, lightning
// ════════════════════════════════════════════════════════════════════════════════════════════════
export function buildCloudStorm(lod) {
  const pal = PAL.storm; const vcol = new ColourMesh();
  const sunDir = vnorm([0.46, 0.64, 0.6]);
  const FLOOR = -5.8;
  const lobes = lod ? [
    // anvil + tower coarse
    [-6.5, 6.4, -0.3, 5.4, 1.5, 2.6, -6, 8, 1.5],
    [-1.2, 6.75, 0.0, 5.2, 1.55, 2.8, 8, -8, 1.45],
    [4.4, 6.5, 0.2, 4.6, 1.45, 2.5, -6, 10, 1.4],
    [9.6, 6.1, 0.1, 3.8, 1.25, 2.2, 8, -12, 1.35],
    [13.8, 5.7, -0.2, 2.8, 0.98, 1.8, -8, 14, 1.3],
    [-11.6, 6.0, -0.2, 3.0, 1.05, 1.9, 6, -12, 1.35],
    [-1.6, 4.9, 0.2, 4.0, 2.4, 3.0, 0, 0, 1.2],
    [-2.2, 2.6, 0.3, 3.6, 2.3, 2.9, 0, 0, 1.1],
    [-0.8, 0.5, 0.2, 3.9, 2.5, 3.0, 0, 0, 1.0],
    [1.2, -1.7, 0.5, 4.4, 2.1, 3.1, 0, 0, 0.9],
    [-8.6, -3.6, 0.3, 4.2, 1.35, 2.6, 0, 0, 0.85],
    [-1.4, -3.7, 0.6, 4.8, 1.4, 2.8, 0, 0, 0.85],
    [6.2, -3.5, 0.2, 4.2, 1.35, 2.6, 0, 0, 0.85],
    [11.6, -3.2, -0.4, 3.2, 1.15, 2.2, 0, 0, 0.85],
    [2.6, 3.4, -2.4, 3.2, 1.5, 2.0, 0, 0, 1.1],
  ] : [
    // — anvil slab (layered flattened lobes, shear toward -X) —
    [-11.4, 6.05, -0.2, 3.3, 1.15, 2.05, -8, 12, 1.45],
    [-7.2, 6.35, -0.35, 4.6, 1.38, 2.5, 6, -6, 1.5],
    [-2.6, 6.7, -0.1, 5.0, 1.5, 2.75, -7, 8, 1.5],
    [2.4, 6.75, 0.15, 4.9, 1.5, 2.75, 7, -9, 1.45],
    [7.2, 6.5, 0.25, 4.4, 1.38, 2.5, -6, 10, 1.4],
    [11.6, 6.15, 0.05, 3.6, 1.2, 2.15, 8, -12, 1.36],
    [14.8, 5.72, -0.2, 2.7, 0.95, 1.8, -8, 14, 1.32],
    [-14.4, 5.68, -0.4, 2.2, 0.82, 1.55, 6, -14, 1.32],
    // anvil second tier (thicker crown + forward lip)
    [-5.2, 7.3, 0.35, 3.6, 1.05, 2.0, 0, 10, 1.5],
    [0.8, 7.55, 0.2, 3.8, 1.05, 2.1, 0, -8, 1.5],
    [6.0, 7.3, 0.15, 3.1, 0.95, 1.85, 0, 12, 1.42],
    [-9.6, 7.0, -0.4, 2.5, 0.85, 1.6, 0, -10, 1.42],
    [11.2, 6.95, -0.1, 2.3, 0.8, 1.5, 0, 8, 1.36],
    [2.9, 6.25, 2.2, 3.4, 1.1, 1.9, 0, 6, 1.3],
    [-3.9, 6.15, -2.4, 3.2, 1.05, 1.8, 0, -8, 1.4],
    // — billowing tower (base → mid → top shoulders) —
    [1.1, -1.6, 0.45, 4.5, 2.15, 3.15, 0, -6, 0.92],
    [-0.8, 0.55, 0.25, 3.95, 2.5, 3.0, 0, 8, 1.0],
    [-2.3, 2.65, 0.35, 3.6, 2.3, 2.9, 0, -10, 1.1],
    [-3.6, 4.1, 0.15, 3.1, 1.7, 2.5, 0, 12, 1.2],
    [-1.7, 4.95, 0.25, 4.0, 2.35, 3.0, 0, -8, 1.25],
    [1.9, 3.2, 0.35, 3.3, 1.95, 2.65, 0, 10, 1.15],
    [3.9, 1.45, 0.15, 3.4, 2.15, 2.75, 0, -12, 1.05],
    [-0.6, 3.65, 2.35, 2.7, 1.65, 1.9, 0, 6, 1.18],
    [2.6, 0.4, -2.4, 3.1, 1.95, 2.1, 0, -8, 1.0],
    [-2.8, 1.9, -2.3, 2.6, 1.65, 1.9, 0, 10, 1.08],
    // tower crown puffs reaching the anvil
    [0.2, 5.9, 0.3, 2.9, 1.65, 2.4, 0, 0, 1.32],
    [3.6, 5.35, 0.1, 2.4, 1.35, 2.0, 0, 0, 1.28],
    [-3.9, 5.5, -0.2, 2.2, 1.25, 1.9, 0, 0, 1.3],
    // — dark shelf base (wide ragged lobes) —
    [-9.2, -3.65, 0.35, 4.3, 1.38, 2.65, 0, 10, 0.86],
    [-4.4, -3.8, 0.6, 4.5, 1.45, 2.75, 0, -8, 0.85],
    [0.9, -3.72, 0.6, 4.5, 1.42, 2.8, 0, 8, 0.85],
    [6.0, -3.55, 0.25, 4.3, 1.36, 2.65, 0, -10, 0.85],
    [11.1, -3.28, -0.35, 3.4, 1.2, 2.3, 0, 12, 0.86],
    [-13.2, -3.35, -0.1, 2.6, 0.98, 1.85, 0, -12, 0.9],
    [-6.4, -3.1, 2.3, 3.2, 1.05, 1.8, 0, 8, 0.92],
    [3.6, -3.1, 2.5, 3.3, 1.05, 1.85, 0, -8, 0.92],
    [-0.6, -2.85, -2.3, 3.8, 1.15, 2.0, 0, 0, 0.86],
    // shelf front lip puffs
    [-7.6, -3.0, 2.2, 1.9, 0.78, 1.3, 0, 0, 0.95],
    [8.2, -2.9, 1.9, 1.8, 0.74, 1.25, 0, 0, 0.95],
    [0.6, -2.75, 2.75, 2.0, 0.8, 1.35, 0, 0, 0.95],
    // — scud puffs drifting under the shelf —
    [-10.6, -5.2, 1.5, 1.6, 0.6, 1.0, -6, 10, 0.8],
    [-5.6, -5.35, 0.1, 1.9, 0.62, 1.1, 5, -8, 0.8],
    [-0.9, -5.45, 2.0, 1.7, 0.58, 1.0, -5, 12, 0.8],
    [4.1, -5.3, -0.4, 1.85, 0.6, 1.1, 6, -10, 0.8],
    [9.4, -5.05, 1.1, 1.5, 0.56, 0.95, -6, 8, 0.8],
    [-8.2, -4.85, -1.9, 1.4, 0.52, 0.9, 4, -6, 0.8],
    [6.5, -4.95, -2.0, 1.35, 0.5, 0.88, -5, 8, 0.8],
  ];
  for (let k = 0; k < lobes.length; k += 1) {
    const [x, y, z, rx, ry, rz, rotZ, rotY, rimBoost] = lobes[k];
    addCloudLobe(vcol, {
      center: [x, y, z], radii: [rx, ry, rz], rot: [0, rotY, rotZ], seed: 60 + k * 1.9,
      seg: lod ? 7 : (rx > 3.0 ? 11 : 9), rings: lod ? 4 : (rx > 3.0 ? 6 : 5),
      pal, sunDir, floor: FLOOR, jit: 0.18, rimBoost, dent: 0.25,
    });
  }
  // rain curtains hanging under the shelf (faceted tapered wedges, dark blue-grey + pale streaks)
  {
    const shafts = lod ? [[-8.4, -5.3, 2.6, 2.9, 1.1], [-2.4, -5.4, 3.2, 3.3, 0.8], [3.8, -5.4, 3.4, 3.4, 1.2], [9.6, -5.2, 2.6, 2.9, 0.9]] :
      [[-12.4, -5.0, 2.3, 2.2, 1.2], [-8.6, -5.35, 2.8, 2.7, 1.0], [-4.6, -5.5, 3.2, 3.2, 0.9], [-0.4, -5.45, 3.5, 3.6, 1.1], [3.6, -5.45, 3.4, 3.5, 1.2], [7.8, -5.3, 3.0, 3.1, 1.0], [11.8, -5.05, 2.4, 2.4, 0.8]];
    for (let k = 0; k < shafts.length; k += 1) {
      const [x, y0, len, w0, drift] = shafts[k];
      const nst = lod ? 3 : 5; const pts = []; const widths = [];
      const zc = x < -6 ? 1.2 : x > 6 ? 0.6 : 1.9;
      for (let s = 0; s < nst; s += 1) {
        const u = s / (nst - 1);
        pts.push([x + drift * u * u - 0.4 * u, y0 - len * u, zc + 0.5 * Math.sin(u * 2.4 + k * 1.7)]);
        widths.push(w0 * (1.0 - 0.3 * u) * (0.86 + 0.2 * Math.sin(u * 4 + k) + 0.12 * Math.abs(Math.sin(u * 9 + k * 2))));
      }
      const dark = PAL.storm.deep, mid = PAL.storm.shade, lit = PAL.storm.mid, pale = hex('#5c6aa0');
      addRibbon(vcol, {
        pts, widths, normal: [0.15, 0.1, 1], thickness: 0.55,
        colorFn: (i, key) => {
          const u = (i + 0.5) / (nst - 1); const h = hash3(k * 3.1, i * 2.3, 5);
          let c = mixc(mixc(lit, dark, clamp01(u * 0.75 + 0.15 * h)), pale, 0.18 + 0.26 * h);
          if (i % 2 === 0) c = mixc(c, pale, 0.22);
          return key === 'front' ? jitterCol(c, h, 0.07) : scalec(c, 0.66);
        },
      });
    }
  }
  // lightning: jagged pale-cyan-white bolt striking down the storm front (vcol, bright; pure glow-free)
  {
    const cHot = hex('#f4fdff'), cCyan = hex('#a6e8ff'), cViolet = hex('#bcaaff');
    const bolt = lod ? [[2.4, 5.2, 4.3], [1.8, 2.6, 4.5], [2.6, -0.4, 4.6], [1.9, -3.0, 4.6], [2.5, -5.2, 4.5]]
      : [[2.4, 5.3, 4.25], [1.85, 4.2, 4.45], [2.55, 3.15, 4.5], [1.75, 2.1, 4.55], [2.45, 1.05, 4.6], [1.9, 0.05, 4.65], [2.7, -1.0, 4.65], [2.05, -2.05, 4.6], [2.6, -3.1, 4.55], [2.0, -4.15, 4.5], [2.45, -5.3, 4.35]];
    const bw = lod ? [0.03, 0.3, 0.26, 0.3, 0.03] : [0.03, 0.24, 0.3, 0.24, 0.3, 0.26, 0.3, 0.26, 0.28, 0.22, 0.03];
    const ZS = 0.35; const fz = (arr) => arr.map((q) => [q[0], q[1], q[2] + ZS]);
    addRibbon(vcol, {
      pts: fz(bolt), widths: bw, normal: [0, 0, 1], thickness: 0.2,
      colorFn: (i, key) => { const u = (i + 0.5) / (bw.length - 1); const c = i < 1 || i > bw.length - 3 ? mixc(cCyan, cViolet, 0.45) : i % 2 === 0 ? cHot : mixc(cHot, cCyan, 0.45); return key === 'front' ? c : scalec(mixc(cHot, cViolet, 0.3 + 0.4 * u), 0.82); },
    });
    if (!lod) {
      const branch = [[2.45, 1.05, 4.62], [3.2, 0.7, 4.6], [3.75, 0.35, 4.55], [4.3, -0.35, 4.5], [5.0, -0.6, 4.45]];
      addRibbon(vcol, { pts: fz(branch), widths: [0.24, 0.22, 0.18, 0.13, 0.03], normal: [0, 0, 1], thickness: 0.14, colorFn: (i, key) => (key === 'front' ? mixc(cHot, cCyan, i / 4) : scalec(mixc(cCyan, cViolet, 0.3), 0.8)) });
      const branch2 = [[1.9, 0.05, 4.65], [1.2, -0.4, 4.6], [0.7, -0.95, 4.55], [0.1, -1.75, 4.5]];
      addRibbon(vcol, { pts: fz(branch2), widths: [0.26, 0.2, 0.15, 0.03], normal: [0, 0, 1], thickness: 0.14, colorFn: (i, key) => (key === 'front' ? mixc(cHot, cViolet, i / 3) : scalec(cViolet, 0.8)) });
      const branch3 = [[2.7, -1.0, 4.65], [3.5, -1.5, 4.55], [4.05, -2.0, 4.5], [4.5, -2.75, 4.45]];
      addRibbon(vcol, { pts: fz(branch3), widths: [0.22, 0.17, 0.12, 0.03], normal: [0, 0, 1], thickness: 0.12, colorFn: (i, key) => (key === 'front' ? mixc(cHot, cCyan, 0.2 + i * 0.2) : scalec(cCyan, 0.8)) });
    }
  }
  return { vcol, glow: null };
}

// ════════════════════════════════════════════════════════════════════════════════════════════════
// 3. SKY_CLOUD_LENTICULAR — stacked faceted lens cloud
// ════════════════════════════════════════════════════════════════════════════════════════════════
function addLens(mesh, { center, rx, ry, rz, seg = 18, rings = 6, seed = 1, pal, sunDir, tilt = 0, yaw = 0, rimW = 0.26 }) {
  const M = eulerBasis([0, yaw, tilt]);
  const pt = (i, j) => {
    const lat = -Math.PI / 2 + (j / rings) * Math.PI;
    const y = Math.sin(lat), rr = Math.pow(Math.max(0, Math.cos(lat)), 0.68);
    const th = (i / seg) * Math.PI * 2;
    const wob = 1 + 0.05 * Math.sin(th * 3 + seed * 1.7) + 0.028 * Math.sin(th * 5 + seed * 0.9);
    let p = [Math.cos(th) * rr * rx * wob, y * ry, Math.sin(th) * rr * rz * wob];
    p = applyBasis(M, p);
    return vadd(center, p);
  };
  for (let j = 0; j < rings; j += 1) for (let i = 0; i < seg; i += 1) {
    const P00 = pt(i, j), P10 = pt(i + 1, j), P11 = pt(i + 1, j + 1), P01 = pt(i, j + 1);
    const out = vsub(vadd(vadd(P00, P11), vadd(P10, P01)), vmul(center, 4));
    const emit = (p, q, r) => {
      const cr = vcross(vsub(q, p), vsub(r, p));
      if (vlen(cr) < 1e-10) return;
      let n = vnorm(cr);
      if (vdot(n, out) < 0) { const t = q; q = r; r = t; n = vmul(n, -1); }
      const cen = [(p[0] + q[0] + r[0]) / 3, (p[1] + q[1] + r[1]) / 3, (p[2] + q[2] + r[2]) / 3];
      let c = cloudShade(pal, n, cen, seed, sunDir, 1.1);
      // bright saucer rim band
      const yl = vdot(vsub(cen, center), applyBasis(M, [0, 1, 0]));
      if (Math.abs(yl) < ry * rimW) c = mixc(c, n[1] > 0 ? pal.rim : pal.edge, 0.55);
      mesh.tri(p, q, r, c);
    };
    if (j === 0) emit(P00, P11, P01); else if (j === rings - 1) emit(P00, P10, P11); else { emit(P00, P10, P11); emit(P00, P11, P01); }
  }
}

export function buildCloudLenticular(lod) {
  const pal = PAL.lens; const vcol = new ColourMesh();
  const sunDir = vnorm([0.46, 0.66, 0.6]);
  const lenses = lod ? [
    { center: [0.3, -2.2, 0], rx: 7.0, ry: 1.15, rz: 4.2, tilt: 4, seed: 1.3 },
    { center: [0.5, 0.95, -0.1], rx: 4.2, ry: 0.9, rz: 2.8, tilt: 6, seed: 2.1 },
    { center: [0.4, 3.35, 0.0], rx: 1.75, ry: 0.62, rz: 1.35, tilt: 5, seed: 3.7 },
  ] : [
    { center: [0.3, -2.25, 0], rx: 7.0, ry: 1.15, rz: 4.2, tilt: 4, yaw: 4, seed: 1.3 },
    { center: [-0.45, -0.6, 0.3], rx: 5.6, ry: 1.0, rz: 3.5, tilt: -5, yaw: -6, seed: 2.1 },
    { center: [0.55, 0.95, -0.12], rx: 4.2, ry: 0.9, rz: 2.8, tilt: 6, yaw: 5, seed: 2.8 },
    { center: [-0.25, 2.25, 0.18], rx: 2.9, ry: 0.78, rz: 2.1, tilt: -4, yaw: -4, seed: 3.3 },
    { center: [0.45, 3.35, 0.0], rx: 1.75, ry: 0.62, rz: 1.35, tilt: 5, yaw: 6, seed: 3.7 },
  ];
  for (const L of lenses) addLens(vcol, { ...L, seg: lod ? 10 : 22, rings: lod ? 3 : 7, pal, sunDir, rimW: 0.3 });
  // small side eddies
  const eddies = lod ? [[5.9, -1.5, 1.2, 1.6, 0.42, 1.0, 12, 2.2]] : [
    [5.9, -1.5, 1.2, 1.6, 0.42, 1.0, 12, 2.2],
    [-6.2, -0.9, -0.8, 1.5, 0.4, 0.95, -10, 2.9],
    [3.5, 1.85, 1.7, 1.25, 0.36, 0.82, 9, 4.1],
    [-3.1, 3.05, -1.2, 1.05, 0.32, 0.72, -8, 4.8],
  ];
  for (const [x, y, z, rx, ry, rz, tilt, seed] of eddies) {
    addLens(vcol, { center: [x, y, z], rx, ry, rz, tilt, yaw: 0, seed, seg: lod ? 7 : 12, rings: lod ? 2 : 4, pal, sunDir });
  }
  return { vcol, glow: null };
}
