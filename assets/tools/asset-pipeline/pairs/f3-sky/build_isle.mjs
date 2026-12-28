// build_isle.mjs — sky_floating_isle: grassy sky island with stratified rock rim, jagged inverted keel,
// hanging spires and debris chains, wind-bent tree, ruined shrine with amber lantern, turquoise pond +
// stream + waterfall, crystal vein, orbiting chips and two mini islets. Pure vertex colour (1 material).
// Pivot: plateau top centre (y = 0); rock keel hangs to y ≈ -13, tree/shrine rise above.
import {
  ColourMesh, hex, mixc, scalec, clamp01, smooth, hash3, rng, DEG, eulerBasis, applyBasis,
  vadd, vsub, vmul, vcross, vdot, vnorm, vlen, vlerp, lerp,
  addBlob, addBox, addTaper, addGem, addRock, addTube, addRibbon, addShard, quadOut, jitterCol, ramp3,
} from './lib_sky.mjs';

const P = (obj) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, Array.isArray(v) ? v.map((h) => h === null ? null : (Array.isArray(h) ? h.map((x) => hex(x)) : hex(h))) : hex(v)]));

const PAL = P({
  grass: ['#3a6b36', '#588e42', '#7fb04f', '#a6cc62', '#c4dc7a'],
  grassEdge: ['#4b7a3a', '#6f9c46', '#96bc58'],
  dirt: ['#6b563e', '#967c5a', '#b9a17c', '#d0bb96'],
  turf: ['#3d6835', '#557f3c', '#74994a', '#8fae55'],
  earth: ['#3a2c22', '#54402f', '#6b523b'],
  strataA: ['#6f5c48', '#967c5e', '#bd9f76', '#dcc091'],
  strataB: ['#4b4453', '#6f6770', '#968d86', '#b8ae9e'],
  strataC: ['#28243e', '#3e3854', '#595270', '#77708e'],
  keel: ['#1e1b30', '#2f2b44', '#47415e', '#655e80'],
  rock: ['#3a3548', '#59526a', '#7a7290'],
  rockWarm: ['#4a3f3c', '#6f6058', '#968478'],
  cave: '#16131f',
  bark: ['#463224', '#634831', '#856545', '#a07c55'],
  leaf: ['#27503a', '#3a6e3e', '#548f45', '#77b151', '#a2cd64', '#c6de82'],
  leafBlade: ['#3e743e', '#5f9747'],
  stone: ['#5f5a52', '#847e6f', '#a89f8b', '#c6bba2'],
  stoneMoss: '#7fa653',
  bronze: ['#6a4a22', '#b0823a', '#dfb25a'],
  lantern: ['#ffc24a', '#ffe08a', '#fff6cf', '#ffffff'],
  water: ['#184f78', '#1f7aa6', '#2f9ec8', '#55c0e0', '#8ce0f2', '#d0f6fc'],
  crystalCyan: ['#1b4a6c', '#2f86b8', '#7fe0f5', '#e8fcff'],
  crystalViolet: ['#3a2470', '#5f3fb0', '#9a76e0', '#e6d8ff'],
  flowerA: ['#c85a86', '#f08ab0', '#ffc4d8'],
  flowerB: ['#c8962a', '#ffd060', '#fff0b0'],
  flowerC: ['#d8d4e8', '#ffffff', '#ffffff'],
  wetRock: '#2f5163',
  moss: ['#3f6a34', '#5c8a3c', '#7fa64c'],
});

const SUN = vnorm([0.45, 0.6, 0.65]);

/** Plateau outline radius at azimuth th (rad) — θ = 0 is +X, θ = 90° is +Z. */
export const isleR = (th) => 5.05 + 0.5 * Math.sin(3 * th + 0.4) + 0.3 * Math.sin(5 * th + 1.7) + 0.16 * Math.sin(7 * th + 0.2);
const topY = (rn, th) => (0.34 * (1 - rn * rn) + 0.055 * Math.sin(th * 5 + 1.2) * rn * rn - 0.02 * Math.sin(rn * 7 + th * 2)) - 0.02 * rn;
const polar = (thDeg, r, y = 0) => { const t = thDeg * DEG; return [Math.cos(t) * r, y, Math.sin(t) * r]; };
const FALL_TH = 52; // waterfall azimuth (deg) — front-right flank

/** 3-tone rock colour from a face normal. */
function rockCol(pal, n, seed, cen) {
  const lit = clamp01(0.5 + 0.5 * vdot(n, SUN));
  const k = clamp01(lit * 0.9 + 0.1 * hash3(seed, cen[0] * 1.7, cen[2] * 1.9));
  return jitterCol(ramp3([pal[0], pal[1], pal[2]], k), hash3(cen[0] * 3.1 + seed, cen[1] * 2.7, cen[2] * 3.3), 0.06);
}

export function buildFloatingIsle(lod) {
  const vcol = new ColourMesh();
  const rnd = rng(9317);
  const S = 32, SN = lod ? 14 : S; // angular resolution for rings
  const thArr = (n) => Array.from({ length: n }, (_, i) => (i / n) * Math.PI * 2);
  // path polyline (shrine → pond → stream head) for the dirt trail
  const pathPts = [[2.35, -1.65], [1.5, -1.0], [1.05, -0.1], [0.75, 0.7], [0.7, 1.2]];
  const distToPath = (x, z) => {
    let best = 1e9;
    for (let i = 0; i + 1 < pathPts.length; i += 1) {
      const ax = pathPts[i][0], az = pathPts[i][1], bx = pathPts[i + 1][0], bz = pathPts[i + 1][1];
      const dx = bx - ax, dz = bz - az; const t = clamp01(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
      best = Math.min(best, Math.hypot(x - (ax + dx * t), z - (az + dz * t)));
    }
    return best;
  };

  // ── 1. plateau top (radial grid) ────────────────────────────────────────────────────────────
  {
    const rows = lod ? [0, 0.42, 0.8, 1.0] : [0, 0.2, 0.4, 0.6, 0.78, 0.92, 1.0];
    const grid = rows.map((rn) => thArr(SN).map((th, i) => {
      const rr = isleR(th) * rn;
      return [Math.cos(th) * rr, topY(rn, th), Math.sin(th) * rr];
    }));
    for (let j = 0; j + 1 < rows.length; j += 1) for (let i = 0; i < SN; i += 1) {
      const i2 = (i + 1) % SN;
      const A = grid[j][i], B = grid[j][i2], C = grid[j + 1][i2], D = grid[j + 1][i];
      const emit = (a, b, c) => {
        const cr = vcross(vsub(b, a), vsub(c, a));
        if (vlen(cr) < 1e-10) return;
        const n = vnorm(cr); if (n[1] < 0) return; // skip degenerate underside at centre
        const cen = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3];
        const rn = Math.hypot(cen[0], cen[2]) / isleR(Math.atan2(cen[2], cen[0]));
        const h1 = hash3(cen[0] * 1.9, cen[2] * 2.1, 4.2), h2 = hash3(cen[0] * 3.7, cen[2] * 2.9, 1.1);
        // painterly grass patches + sun-facing light bias
        const patch = clamp01(0.5 + 0.28 * Math.sin(cen[0] * 0.85 + 1.3) * Math.cos(cen[2] * 0.8 + 0.4) + 0.34 * (h1 - 0.5) + 0.11 * vdot(n, SUN));
        let col = ramp3([PAL.grass[1], PAL.grass[2], PAL.grass[3]], patch);
        col = mixc(col, PAL.grass[4], clamp01((patch - 0.78) * 2.2) * 0.7);
        if (patch < 0.24) col = mixc(col, PAL.grass[0], (0.24 - patch) * 3.0);
        // mossy/dark rim edge
        if (rn > 0.86) col = mixc(col, PAL.grassEdge[0], clamp01((rn - 0.86) / 0.14) * 0.55 * (0.5 + 0.5 * h2));
        // dirt trail
        const dp = distToPath(cen[0], cen[2]);
        if (dp < 0.58) col = mixc(col, ramp3([PAL.dirt[0], PAL.dirt[1], PAL.dirt[2]], clamp01(0.35 + 0.6 * h2)), smooth(0.58, 0.3, dp) * 0.9);
        // pond basin tint
        const dPond = Math.hypot(cen[0] - 0.55, cen[2] - 1.15);
        if (dPond < 1.45) col = mixc(col, PAL.water[0], smooth(1.45, 1.0, dPond) * 0.55);
        // stream bed tint (pond → fall edge)
        const dStream = (() => {
          let best = 1e9;
          for (let k = 0; k < 4; k += 1) {
            const t0 = k / 4, t1 = (k + 1) / 4;
            const ang0 = lerp(90, FALL_TH, t0), ang1 = lerp(90, FALL_TH, t1);
            const r0 = lerp(1.55, isleR(FALL_TH * DEG) * 0.97, t0), r1 = lerp(1.55, isleR(FALL_TH * DEG) * 0.97, t1);
            const ax = Math.cos(ang0 * DEG) * r0, az = Math.sin(ang0 * DEG) * r0, bx = Math.cos(ang1 * DEG) * r1, bz = Math.sin(ang1 * DEG) * r1;
            const dx = bx - ax, dz = bz - az; const t = clamp01(((cen[0] - ax) * dx + (cen[2] - az) * dz) / (dx * dx + dz * dz));
            best = Math.min(best, Math.hypot(cen[0] - (ax + dx * t), cen[2] - (az + dz * t)));
          }
          return best;
        })();
        if (dStream < 0.78) col = mixc(col, PAL.water[0], smooth(0.78, 0.45, dStream) * 0.55);
        return jitterCol(col, h2, 0.055);
      };
      emit(A, B, C); emit(A, C, D);
    }
    // grass tufts + flowers on the plateau
    if (!lod) {
      const tuft = (x, z, s, seed) => {
        const y = topY(Math.hypot(x, z) / isleR(Math.atan2(z, x)), Math.atan2(z, x));
        for (let b = 0; b < 4; b += 1) {
          const a = seed + b * 55 + (hash3(seed, b, 1) - 0.5) * 30; const dx = Math.cos(a * DEG) * s, dz = Math.sin(a * DEG) * s;
          const tip = [x + dx, y + 0.36 * s * (0.8 + 0.4 * hash3(seed, b, 2)), z + dz];
          const side = [-dz * 0.16, 0, dx * 0.16];
          const cU = mixc(PAL.grass[3], PAL.grass[4], hash3(seed, b, 3)), cD = PAL.grass[1];
          vcol.tri([x - side[0], y + 0.02, z - side[2]], [x + side[0], y + 0.02, z + side[2]], tip, cU);
          vcol.tri([x + side[0], y + 0.02, z + side[2]], [x - side[0], y + 0.02, z - side[2]], tip, cD);
        }
      };
      const tufts = [[-3.6, 1.9, 0.9], [-1.6, 2.7, 0.8], [0.9, 3.9, 0.85], [3.3, 1.9, 0.8], [3.7, -0.9, 0.75], [-3.9, -1.5, 0.9], [-1.2, -3.4, 0.85], [1.1, -3.5, 0.8], [-2.9, 0.4, 0.8], [2.4, 0.6, 0.7], [-4.3, 0.5, 0.85], [0.2, 4.2, 0.7]];
      for (let k = 0; k < tufts.length; k += 1) tuft(tufts[k][0], tufts[k][1], tufts[k][2], 13 + k * 7);
      const flower = (x, z, pal, seed) => {
        const rn = Math.hypot(x, z) / isleR(Math.atan2(z, x)); const y = topY(rn, Math.atan2(z, x));
        addTaper(vcol, { a: [x, y, z], b: [x, y + 0.24, z], r0: 0.03, r1: 0.022, sides: 4, color: PAL.leaf[1], capStart: false, capEnd: false });
        for (let q = 0; q < 4; q += 1) {
          const a = q * 90 + seed * 23; const dx = Math.cos(a * DEG), dz = Math.sin(a * DEG);
          addShard(vcol, { at: [x + dx * 0.09, y + 0.3, z + dz * 0.09], dir: [dx, 0.75, dz], len: 0.2, r: 0.085, sides: 4, colors: [pal[0], pal[1], pal[2]], seed: seed + q, flat: 0.45, tips: 0.25 });
        }
        addGem(vcol, { at: [x, y + 0.28, z], dir: [0, 1, 0], len: 0.12, r: 0.055, sides: 4, palette: PAL.flowerB, twist: 0.2 });
      };
      const flowers = [[-3.0, 2.4, 0], [-2.2, 2.0, 1], [1.6, 3.2, 2], [2.6, 2.3, 0], [-4.0, -0.6, 2], [3.9, 0.3, 1], [-0.6, -3.9, 2], [-1.9, -2.9, 0], [1.9, -2.6, 2]];
      for (let k = 0; k < flowers.length; k += 1) flower(flowers[k][0], flowers[k][1], [PAL.flowerA, PAL.flowerB, PAL.flowerC][flowers[k][2]], 40 + k * 5);
      // a few loose pebbles
      for (let k = 0; k < 5; k += 1) {
        const th = 20 + k * 71; const rr = 2.0 + 2.2 * hash3(k, 3, 1); const x = Math.cos(th * DEG) * rr, z = Math.sin(th * DEG) * rr;
        const y = topY(rr / isleR(th * DEG), th * DEG);
        addRock(vcol, { center: [x, y + 0.06, z], radii: [0.16 + 0.1 * hash3(k, 1, 2), 0.1, 0.14 + 0.08 * hash3(k, 2, 3)], colors: PAL.stone, seed: 300 + k, seg: 5, rings: 3, jit: 0.3 });
      }
    }
  }

  // ── 2. turf lip + stratified cliff rim ──────────────────────────────────────────────────────
  const ringAt = (th, rFrac, rOff, y, jitter = 0, seed = 0) => {
    const jag = jitter ? 1 + jitter * (hash3(Math.cos(th) * 5.1 + seed, Math.sin(th) * 4.3, seed) - 0.5) * 2 : 1;
    const rr = (isleR(th) * rFrac + rOff) * jag;
    return [Math.cos(th) * rr, y, Math.sin(th) * rr];
  };
  const strip = (rowA, rowB, colFn) => {
    const n = SN;
    for (let i = 0; i < n; i += 1) {
      const i2 = (i + 1) % n;
      const a = rowA[i], b = rowA[i2], c = rowB[i2], d = rowB[i];
      const cen = [(a[0] + b[0] + c[0] + d[0]) / 4, (a[1] + b[1] + c[1] + d[1]) / 4, (a[2] + b[2] + c[2] + d[2]) / 4];
      quadOut(vcol, a, b, c, d, colFn(cen, i), [cen[0], 0.2, cen[2]]);
    }
  };
  const TH = thArr(SN);
  {
    const n = SN;
    const r0 = TH.map((th) => { const rr = isleR(th); return [Math.cos(th) * rr, topY(1, th), Math.sin(th) * rr]; });
    const r1 = TH.map((th) => ringAt(th, 1.0, 0.22, topY(1, th) - 0.2, 0.03, 1));
    const r2 = TH.map((th) => ringAt(th, 1.0, 0.1, -0.48, 0.04, 2));
    strip(r0, r1, (cen, i) => { const h = hash3(cen[0] * 2.1, cen[1] * 3.3, cen[2] * 1.9); return ramp3(PAL.grassEdge, clamp01(0.25 + 0.75 * h + 0.25 * (cen[1] > 0.05 ? 1 : 0))); });
    strip(r1, r2, (cen, i) => { const h = hash3(cen[0] * 3.1, cen[1] * 2.3, i * 1.7); return ramp3(PAL.earth, clamp01(0.2 + 0.8 * h)); });
    // grassy overhang tongues (irregular turf drips)
    if (!lod) for (let k = 0; k < 10; k += 1) {
      const th = (k + 0.4) * (Math.PI * 2 / 10); const p = ringAt(th, 1.0, 0.26, topY(1, th) - 0.22, 0.02, 1);
      addTaper(vcol, { a: p, b: [p[0] * 0.99, p[1] - 0.55 - 0.35 * hash3(k, 2, 3), p[2] * 0.99], r0: 0.22, r1: 0.06, sides: 4, color: PAL.turf[2], capStart: false, capEnd: false });
    }
  }
  // three strata bands (A sandstone, B warm grey, C slate purple), with per-face jag & wet streak near the fall
  {
    const bandDefs = [
      { y0: -0.48, y1: -1.35, f0: 1.0, f1: 0.985, off0: 0.02, off1: 0.26, pal: PAL.strataA, seed: 11, jag: 0.045 },
      { y0: -1.35, y1: -2.2, f0: 0.985, f1: 0.945, off0: 0.14, off1: 0.06, pal: PAL.strataB, seed: 23, jag: 0.06 },
      { y0: -2.2, y1: -2.95, f0: 0.945, f1: 0.86, off0: 0.02, off1: -0.05, pal: PAL.strataC, seed: 37, jag: 0.07 },
    ];
    for (const B of bandDefs) {
      const a = TH.map((th) => ringAt(th, B.f0, B.off0, B.y0 + 0.07 * Math.sin(th * 6 + B.seed), B.jag, B.seed));
      const b = TH.map((th) => ringAt(th, B.f1, B.off1, B.y1 + 0.1 * Math.sin(th * 5 + B.seed * 1.3), B.jag * 1.4, B.seed + 5));
      const fTh = FALL_TH * DEG;
      strip(a, b, (cen, i) => {
        const ang = Math.atan2(cen[2], cen[0]);
        const seg = Math.floor(((ang + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * SN);
        const nrm = vnorm([cen[0], 0.25 + 0.3 * (i % 2 === 0 ? 1 : 0), cen[2]]);
        let col = rockCol(B.pal, nrm, B.seed + (i % 3) * 1.7, cen);
        const h = hash3(seg * 2.3, B.seed, 1.7);
        if (h < 0.16) col = scalec(col, 0.68); // crack shadow columns
        // wet dark streak behind the waterfall
        const dAng = Math.abs(((ang - fTh + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        if (dAng < 0.2 && B !== bandDefs[2]) col = mixc(col, PAL.wetRock, 0.62 * smooth(0.2, 0.08, dAng));
        // mossy cap on the top of band A
        if (B === bandDefs[0] && dAng > 0.3) col = mixc(col, PAL.moss[2], clamp01(0.2 + 0.3 * smooth(-0.9, -0.5, cen[1])) * (h > 0.35 ? 0.6 : 0.15));
        return jitterCol(col, h, 0.06);
      });
    }
    // small rock ledges poking out of band B/C for a broken rim silhouette
    if (!lod) for (let k = 0; k < 8; k += 1) {
      const th = (k + 0.3) * (Math.PI * 2 / 8) + 0.4;
      const band = k % 2 === 0 ? 0 : 1; const yy = band === 0 ? -1.02 : -1.82;
      const rr = isleR(th) * (band === 0 ? 1.0 : 0.955) + 0.28;
      addShard(vcol, { at: [Math.cos(th) * rr, yy, Math.sin(th) * rr], dir: vnorm([Math.cos(th) * 0.9, -0.55, Math.sin(th) * 0.9]), len: 0.85 + 0.4 * hash3(k, 1, 1), r: 0.36 + 0.14 * hash3(k, 2, 2), sides: 5, colors: [band === 0 ? PAL.strataA[0] : PAL.strataB[0], band === 0 ? PAL.strataA[1] : PAL.strataB[1], band === 0 ? PAL.strataA[2] : PAL.strataB[2]], seed: 70 + k, flat: 0.35, tips: 0.2 });
    }
  }

  // ── 3. inverted keel + hanging spires + debris chains ───────────────────────────────────────
  const TIP = [0.22, -8.75, -0.12];
  {
    const NK = lod ? 10 : 18;
    const rowsDef = [
      { f: 0.86, off: -0.05, y: -2.95, seed: 50 },
      { f: 0.8, off: 0.05, y: -3.85, seed: 61, lean: 0.03 },
      { f: 0.68, off: 0.1, y: -4.85, seed: 72, lean: 0.06 },
      { f: 0.52, off: 0.08, y: -5.95, seed: 83, lean: 0.09 },
      { f: 0.34, off: 0.02, y: -7.05, seed: 94, lean: 0.14 },
      { f: 0.16, off: -0.02, y: -8.0, seed: 105, lean: 0.2 },
    ];
    const rows = rowsDef.map((d, ri) => Array.from({ length: NK }, (_, i) => {
      const th = (i / NK) * Math.PI * 2;
      const rr = (isleR(th) * d.f + d.off) * (1 + 0.14 * (hash3(Math.cos(th) * 4.1 + d.seed, Math.sin(th) * 3.7, d.seed) - 0.5) * 2);
      const y = d.y + 0.34 * (hash3(Math.cos(th) * 3.3 + d.seed, Math.sin(th) * 5.1, 7.7) - 0.5);
      return [Math.cos(th) * rr + (d.lean ?? 0) * (ri / 5) * 2.2, y, Math.sin(th) * rr - (d.lean ?? 0) * (ri / 5) * 1.1];
    }));
    const tipRow = rows[rows.length - 1];
    for (let ri = 0; ri < rows.length; ri += 1) {
      for (let i = 0; i < NK; i += 1) {
        const i2 = (i + 1) % NK;
        const A = rows[ri][i], B = rows[ri][i2];
        const deep = ri / (rows.length - 1);
        if (ri + 1 < rows.length) {
          const C = rows[ri + 1][i2], D = rows[ri + 1][i];
          const cen = [(A[0] + B[0] + C[0] + D[0]) / 4, (A[1] + B[1] + C[1] + D[1]) / 4, (A[2] + B[2] + C[2] + D[2]) / 4];
          const nrm = vnorm(vcross(vsub(B, A), vsub(D, A)));
          const nn = vdot(nrm, [cen[0], 0.3, cen[2]]) < 0 ? vmul(nrm, -1) : nrm;
          let col = rockCol([PAL.keel[0], PAL.keel[1], mixc(PAL.keel[2], PAL.keel[3], 0.4)], nn, 120 + ri * 7 + i, cen);
          col = scalec(col, 1.0 - deep * 0.28);
          const h = hash3(i * 1.9, ri * 2.3, 33);
          if (h < 0.2) col = scalec(col, 0.72);
          const out = [cen[0] * 2, -2.2, cen[2] * 2];
          quadOut(vcol, A, B, C, D, [jitterCol(col, h, 0.08), jitterCol(col, h, 0.08), jitterCol(col, h, 0.08), jitterCol(col, h, 0.08)], out);
        } else {
          // fan to tip
          const cen = [(A[0] + B[0] + TIP[0]) / 3, (A[1] + B[1] + TIP[1]) / 3, (A[2] + B[2] + TIP[2]) / 3];
          const nrm = vcross(vsub(B, A), vsub(TIP, A));
          const nn = vdot(nrm, [cen[0], 0.2, cen[2]]) < 0 ? vmul(nrm, -1) : nrm;
          const col = scalec(rockCol([PAL.keel[0], PAL.keel[1], PAL.keel[2]], nn, 140 + i, cen), 0.8);
          quadOut(vcol, A, B, TIP, TIP, col, [cen[0], -1.5, cen[2]]);
        }
        void tipRow;
      }
    }
    // hanging keel ridges (fins jutting out between rings for a gnarly silhouette)
    if (!lod) for (let k = 0; k < 7; k += 1) {
      const th = (k + 0.25) * (Math.PI * 2 / 7) + 0.2;
      const th2 = th + 0.06;
      const yTop = -3.7 - 0.5 * hash3(k, 1, 2), yBot = yTop - 1.5 - 1.1 * hash3(k, 2, 3);
      const rT = isleR(th) * 0.82 + 0.1, rB = isleR(th) * 0.64;
      addTaper(vcol, { a: [Math.cos(th) * rT, yTop, Math.sin(th) * rT], b: [Math.cos(th2) * rB, yBot, Math.sin(th2) * rB], r0: 0.42, r1: 0.08, sides: 4, color: mixc(PAL.keel[1], PAL.keel[2], hash3(k, 4, 4)), capStart: false, capEnd: false, phase: 0.4 });
    }
    // hanging spires (stalactite teeth)
    const spires = lod ? [
      [20, 0.56, -4.2, 4.2, 0.8], [165, 0.5, -4.6, 4.6, 0.75], [300, 0.52, -4.4, 4.4, 0.72],
    ] : [
      [18, 0.62, -3.95, 4.6, 0.86], [62, 0.42, -5.0, 3.3, 0.62], [104, 0.58, -4.15, 3.9, 0.74],
      [150, 0.46, -4.85, 5.3, 0.82], [196, 0.58, -4.1, 3.6, 0.7], [242, 0.5, -4.65, 4.6, 0.76],
      [290, 0.56, -4.2, 5.2, 0.8], [338, 0.44, -4.95, 3.0, 0.6],
    ];
    for (let k = 0; k < spires.length; k += 1) {
      const [thDeg, f, y, len, r0] = spires[k]; const th = thDeg * DEG;
      const rr = isleR(th) * f * 0.98;
      let p = [Math.cos(th) * rr, y, Math.sin(th) * rr];
      const outward = [Math.cos(th) * 0.22, -1, Math.sin(th) * 0.22];
      const segN = lod ? 2 : 3;
      for (let s = 0; s < segN; s += 1) {
        const l = len / segN * (s === segN - 1 ? 1.15 : 1); const dir = vnorm(vadd([0, -1, 0], vmul(vnorm(outward), 0.25 * s)));
        const q = vadd(p, vmul(dir, l));
        const rA = r0 * (1 - s * 0.3), rB = s === segN - 1 ? 0.03 : r0 * (1 - (s + 1) * 0.3);
        if (s === segN - 1) {
          // tip: 5-sided spike
          const cA = mixc(PAL.keel[1], PAL.keel[2], 0.55), cT = PAL.keel[3];
          addTaper(vcol, { a: p, b: q, r0: r0 * 0.42, r1: 0.02, sides: 5, color: cT, colorFn: (u) => (u < 0.4 ? mixc(cA, cT, u * 1.5) : cT), capStart: false, capEnd: false, phase: k });
        } else {
          const cA = k % 2 === 0 ? PAL.keel[0] : PAL.keel[1], cB = k % 2 === 0 ? PAL.keel[1] : PAL.keel[2];
          addTaper(vcol, { a: p, b: q, r0: rA, r1: rB, sides: 5, color: cB, colorFn: (u) => (u < 0.5 ? cA : cB), capStart: false, capEnd: false, phase: k * 0.7 + s });
        }
        p = q;
      }
    }
    // debris chains hanging below the tip
    const debris = lod ? [
      [[0.32, -9.75, 0.15], 0.7, 0], [[0.42, -11.1, 0.1], 0.5, 1], [[-1.05, -8.9, -0.4], 0.62, 2],
    ] : [
      [[0.3, -9.7, 0.16], 0.78, 0], [[0.36, -10.55, 0.12], 0.6, 1], [[0.44, -11.35, 0.08], 0.48, 2], [[0.5, -12.1, 0.04], 0.34, 3], [[0.55, -12.75, 0.0], 0.22, 4],
      [[-1.0, -8.85, -0.45], 0.66, 5], [[-1.12, -9.65, -0.5], 0.52, 6], [[-1.22, -10.4, -0.54], 0.36, 7],
      [[-4.85, -2.75, 1.65], 0.62, 8], [[4.55, -2.3, -2.35], 0.56, 9], [[0.9, -8.3, -1.6], 0.5, 10],
    ];
    for (const [at, r, seed] of debris) {
      addRock(vcol, { center: at, radii: [r, r * 1.18, r * 0.92], rot: [seed * 17, seed * 41, seed * 9], colors: [PAL.keel[0], PAL.keel[1], PAL.keel[2]], seed: 200 + seed, seg: lod ? 5 : 6, rings: lod ? 3 : 4, jit: 0.3 });
    }
  }

  // ── 4. pond + stream + waterfall + mist ─────────────────────────────────────────────────────
  {
    const PC = [0.55, 1.15];
    const py = topY(Math.hypot(PC[0], PC[1]) / isleR(Math.atan2(PC[1], PC[0])), Math.atan2(PC[1], PC[0])) + 0.06;
    // faceted pond disc (2 rings)
    const PS = lod ? 8 : 14;
    for (let i = 0; i < PS; i += 1) {
      const a0 = (i / PS) * Math.PI * 2, a1 = ((i + 1) / PS) * Math.PI * 2;
      const in0 = [PC[0] + Math.cos(a0) * 0.42, py, PC[1] + Math.sin(a0) * 0.42], in1 = [PC[0] + Math.cos(a1) * 0.42, py, PC[1] + Math.sin(a1) * 0.42];
      const wob0 = 1.0 + 0.1 * Math.sin(a0 * 3 + 1), wob1 = 1.0 + 0.1 * Math.sin(a1 * 3 + 1);
      const out0 = [PC[0] + Math.cos(a0) * 1.12 * wob0, py - 0.03, PC[1] + Math.sin(a0) * 1.12 * wob0], out1 = [PC[0] + Math.cos(a1) * 1.12 * wob1, py - 0.03, PC[1] + Math.sin(a1) * 1.12 * wob1];
      const h = hash3(i * 2.3, 5.1, 9.2);
      quadOut(vcol, in0, in1, out1, out0, [PAL.water[4], PAL.water[4], mixc(PAL.water[3], PAL.water[2], h), mixc(PAL.water[3], PAL.water[2], h)], [0, 1, 0]);
      quadOut(vcol, [PC[0], py + 0.025, PC[1]], in0, in1, in1, [PAL.water[5], PAL.water[4], PAL.water[4], PAL.water[4]], [0, 1, 0]);
      // foam ring goem
      if (!lod && i % 2 === 0) {
        const fx = PC[0] + Math.cos(a0 + 0.2) * 1.0, fz = PC[1] + Math.sin(a0 + 0.2) * 1.0;
        addShard(vcol, { at: [fx, py, fz], dir: [Math.cos(a0) * 0.9, 0.35, Math.sin(a0) * 0.9], len: 0.34, r: 0.16, sides: 4, colors: [PAL.water[2], PAL.water[4], PAL.water[5]], seed: 500 + i, flat: 0.3, tips: 0.25 });
      }
    }
    // pond rim stones + lily pads
    const rimN = lod ? 3 : 8;
    for (let k = 0; k < rimN; k += 1) {
      const a = k * (Math.PI * 2 / rimN) + 0.5; const rr = 1.28 + 0.1 * hash3(k, 2, 1);
      addRock(vcol, { center: [PC[0] + Math.cos(a) * rr, py - 0.08, PC[1] + Math.sin(a) * rr], radii: [0.28 + 0.12 * hash3(k, 1, 1), 0.17, 0.24 + 0.1 * hash3(k, 3, 3)], colors: [PAL.rock[0], PAL.rock[1], PAL.rock[2]], seed: 520 + k, seg: 5, rings: 3, jit: 0.3 });
    }
    if (!lod) for (let k = 0; k < 3; k += 1) {
      const a = k * 2.1 + 0.7; const lx = PC[0] + Math.cos(a) * 0.62, lz = PC[1] + Math.sin(a) * 0.6;
      addGem(vcol, { at: [lx, py + 0.03, lz], dir: [0, 1, 0], len: 0.05, r: 0.17, sides: 6, palette: [PAL.leaf[2], PAL.leaf[3], PAL.leaf[4], PAL.leaf[4]], twist: 0 });
    }
    // stream ribbon from pond edge to the fall lip (thick faceted ribbon lying on the plateau)
    const fallT = FALL_TH * DEG;
    const Rf = isleR(fallT);
    const fdx = Math.cos(fallT), fdz = Math.sin(fallT);
    const edgeR = Rf * 0.985 - 0.02;
    const NS = lod ? 4 : 8;
    const sPts = [], sW = [];
    for (let i = 0; i < NS; i += 1) {
      const u = i / (NS - 1);
      // bezier-ish from pond edge (toward fall direction) to fall lip
      const a0 = Math.atan2(PC[1], PC[0]); const sx = PC[0] + Math.cos(lerp(a0, fallT, 0.4)) * 1.15, sz = PC[1] + Math.sin(lerp(a0, fallT, 0.4)) * 1.15;
      const ex = fdx * edgeR, ez = fdz * edgeR;
      const cx = lerp(sx, ex, 0.55) + 0.35, cz = lerp(sz, ez, 0.55) + 0.25;
      const x = (1 - u) * (1 - u) * sx + 2 * (1 - u) * u * cx + u * u * ex;
      const z = (1 - u) * (1 - u) * sz + 2 * (1 - u) * u * cz + u * u * ez;
      const rn = Math.hypot(x, z) / isleR(Math.atan2(z, x));
      const lim = topY(rn, Math.atan2(z, x)) + 0.085;
      sPts.push([x, Math.max(lim, py - 0.01), z]);
      sW.push(0.78 + 0.42 * u + 0.1 * Math.sin(u * 9));
    }
    const W = PAL.water;
    addRibbon(vcol, {
      pts: sPts, widths: sW, normal: [0, 1, 0], thickness: 0.1,
      colorFn: (i, key) => {
        const u = (i + 0.5) / (NS - 1); const h = hash3(i * 2.7, 3.1, 8.4);
        const c = u > 0.7 ? mixc(W[3], W[4], (u - 0.7) / 0.3) : mixc(W[1], W[3], u + 0.15 * h);
        return key === 'front' ? c : mixc(W[0], W[1], 0.5);
      },
    });
    if (!lod) {
      // centre foam streak on the stream
      const midPts = sPts.map((p) => [p[0], p[1] + 0.07, p[2]]);
      addRibbon(vcol, { pts: midPts, widths: sW.map((w) => w * 0.34), normal: [0, 1, 0], thickness: 0.05, colorFn: (i, key) => (key === 'front' ? mixc(W[4], W[5], hash3(i, 1, 2)) : W[2]) });
    }

    // waterfall: curls over the lip and drops 5.6 m down the wet flank
    const ly = topY(1, fallT) + 0.06;
    const fallPts = lod ? [
      [fdx * (Rf * 0.985), ly, fdz * (Rf * 0.985)],
      [fdx * (Rf + 0.5), -1.2, fdz * (Rf + 0.5)],
      [fdx * (Rf + 0.74), -3.6, fdz * (Rf + 0.74)],
      [fdx * (Rf + 0.86), -5.5, fdz * (Rf + 0.86)],
    ] : [
      [fdx * (Rf * 0.985), ly, fdz * (Rf * 0.985)],
      [fdx * (Rf + 0.24), ly - 0.2, fdz * (Rf + 0.24)],
      [fdx * (Rf + 0.46), ly - 0.95, fdz * (Rf + 0.46)],
      [fdx * (Rf + 0.62), -1.85, fdz * (Rf + 0.62)],
      [fdx * (Rf + 0.72), -2.85, fdz * (Rf + 0.72)],
      [fdx * (Rf + 0.78), -3.85, fdz * (Rf + 0.78)],
      [fdx * (Rf + 0.84), -4.75, fdz * (Rf + 0.84)],
      [fdx * (Rf + 0.9), -5.55, fdz * (Rf + 0.9)],
    ];
    const NF = fallPts.length;
    const fW = (i) => { const u = i / (NF - 1); return 1.15 + 0.42 * Math.sin(u * Math.PI * 0.9) + 0.22 * u; };
    addRibbon(vcol, {
      pts: fallPts, widths: fallPts.map((_, i) => fW(i)), normal: [fdx, 0, fdz], thickness: 0.3,
      colorFn: (i, key) => {
        const u = (i + 0.5) / (NF - 1); const h = hash3(i * 3.1, 7.7, 1.3);
        if (key === 'back') return mixc(W[0], W[1], 0.35 + 0.4 * h);
        const c = u < 0.2 ? mixc(W[3], W[4], u * 5) : u < 0.75 ? mixc(W[2], W[3], 0.25 + 0.5 * h + (u - 0.2) * 0.4) : mixc(W[3], W[5], (u - 0.75) / 0.25 * (0.5 + 0.5 * h));
        return jitterCol(c, h, 0.04);
      },
    });
    // bright centre streak + darker side veins
    addRibbon(vcol, {
      pts: fallPts.map((p, i) => { const u = i / (NF - 1); return [p[0] + fdx * (0.19 + 0.03 * Math.sin(u * 7)), p[1], p[2] + fdz * (0.19 + 0.03 * Math.sin(u * 7))]; }),
      widths: fallPts.map((_, i) => fW(i) * 0.32), normal: [fdx, 0, fdz], thickness: 0.14,
      colorFn: (i, key) => (key === 'front' ? mixc(W[4], W[5], hash3(i * 2.1, 3.3, 9)) : W[2]),
    });
    if (!lod) {
      for (const sgn of [-1, 1]) {
        const offs = sgn * 0.95;
        addRibbon(vcol, {
          pts: fallPts.map((p, i) => { const tx = -fdz, tz = fdx; const u = i / (NF - 1); return [p[0] + tx * offs * (0.85 + 0.25 * u) + fdx * 0.02, p[1], p[2] + tz * offs * (0.85 + 0.25 * u) + fdz * 0.02]; }),
          widths: fallPts.map((_, i) => 0.3 + 0.14 * (i / (NF - 1))), normal: [fdx, 0, fdz], thickness: 0.16,
          colorFn: (i, key) => (key === 'front' ? mixc(W[0], W[1], 0.3 + 0.5 * hash3(i, sgn, 4.1)) : W[0]),
        });
      }
      // lip curl foam gems
      for (let k = 0; k < 5; k += 1) {
        const off = (k - 2) * 0.3;
        addShard(vcol, { at: [fdx * (Rf + 0.26) - fdz * off, ly - 0.18 + 0.06 * hash3(k, 1, 1), fdz * (Rf + 0.26) + fdx * off], dir: [fdx, 0.3, fdz], len: 0.42, r: 0.17, sides: 4, colors: [W[3], W[4], W[5]], seed: 600 + k, flat: 0.35, tips: 0.2 });
      }
    }
    // mist puffs at the foot of the fall + falling droplets
    const mist = lod ? [[0, -5.8, 0, 1.15, 0.7, 0.95]] : [
      [0.0, -5.75, 0.0, 1.25, 0.72, 1.05], [0.75, -6.15, 0.35, 0.9, 0.55, 0.8], [-0.7, -6.05, -0.25, 0.86, 0.5, 0.76],
      [0.2, -6.55, 0.2, 0.72, 0.45, 0.66], [-0.25, -6.35, 0.65, 0.62, 0.4, 0.55],
    ];
    for (let k = 0; k < mist.length; k += 1) {
      const [lo, yy, lt, rx, ry, rz] = mist[k];
      const cx = fdx * (Rf + 1.0) + (-fdz) * lo, cz = fdz * (Rf + 1.0) + fdx * lo;
      const sd = 700 + k * 3.1;
      addBlob(vcol, {
        center: [cx, yy, cz], radii: [rx, ry, rz], seg: lod ? 5 : 8, rings: lod ? 3 : 5, rot: [0, k * 30, 0],
        jitter: (x, y, z) => 1 + 0.16 * (Math.sin(x * 3.3 + sd) * 0.5 + Math.cos(z * 2.9 + sd) * 0.4 + Math.sin(y * 4.1 + sd) * 0.2),
        colorFn: (c, n) => {
          const up = clamp01(n[1] * 0.5 + 0.5); const k2 = clamp01(0.35 + 0.5 * up + 0.25 * vdot(n, SUN));
          return jitterCol(ramp3([W[1], W[3], W[5]], k2), hash3(c[0] * 3.1, c[1] * 2.7, c[2] * 3.3), 0.05);
        },
      });
    }
    if (!lod) for (let k = 0; k < 5; k += 1) {
      const off = (k - 2) * 0.34; const yy = -5.9 - 0.35 * hash3(k, 2, 3);
      addGem(vcol, { at: [fdx * (Rf + 0.95) - fdz * off, yy, fdz * (Rf + 0.95) + fdx * off], dir: [fdx * 0.3, -1, fdz * 0.3], len: 0.42, r: 0.12, sides: 4, palette: [W[1], W[3], W[4], W[5]], twist: 0.3 });
    }
  }

  // ── 5. wind-bent tree (left-back) ───────────────────────────────────────────────────────────
  {
    const base = [-2.55, topY(0.56, 198 * DEG) - 0.04, -1.05];
    const trunk = [base, [-2.44, 0.92, -1.02], [-2.12, 1.72, -0.95], [-1.68, 2.42, -0.86], [-1.22, 2.98, -0.78]];
    const tr = [0.46, 0.36, 0.28, 0.2, 0.14, 0.07];
    for (let s = 0; s + 1 < trunk.length; s += 1) {
      const cA = PAL.bark[1 + (s % 2)], cB = PAL.bark[2];
      addTaper(vcol, { a: trunk[s], b: trunk[s + 1], r0: tr[s], r1: tr[s + 1], sides: lod ? 5 : 6, phase: 0.4 + s * 0.3, color: cB, colorFn: (u) => mixc(u < 0.35 ? PAL.bark[0] : cA, cB, u), capStart: false, capEnd: false });
    }
    // root flares
    for (const [ex, ez, rr] of [[-3.05, -0.82, 0.3], [-2.18, -1.45, 0.26], [-2.62, -0.62, 0.22]]) {
      addTaper(vcol, { a: [base[0], base[1] + 0.42, base[2]], b: [ex, base[1] - 0.02, ez], r0: rr, r1: 0.1, sides: 4, color: PAL.bark[1], capStart: false, capEnd: false });
    }
    // wind-bent branches
    const branches = [
      [[-2.12, 1.72, -0.95], [-1.15, 2.28, -0.4], 0.15],
      [[-1.68, 2.42, -0.86], [-0.45, 2.85, -1.2], 0.12],
      [[-1.22, 2.98, -0.78], [-0.5, 3.6, -0.62], 0.1],
    ];
    for (const [a, b, r] of branches) addTaper(vcol, { a, b, r0: r, r1: r * 0.45, sides: 5, color: PAL.bark[1], capStart: false, capEnd: false });
    // wind-swept foliage lobes (stretched toward +X)
    const clumps = [
      [-0.95, 2.72, -0.32, 1.35, 0.66, 0.95, 0.1], [-0.3, 3.1, -1.15, 1.3, 0.64, 0.9, 0.2], [0.15, 3.72, -0.58, 1.42, 0.72, 1.0, 0.15],
      [-1.0, 3.38, -0.92, 1.2, 0.62, 0.9, 0.25], [-0.42, 3.58, 0.12, 1.22, 0.6, 0.88, 0.2], [0.62, 3.95, -0.32, 1.15, 0.6, 0.82, 0.1],
      [-1.62, 2.92, -0.74, 1.12, 0.58, 0.86, 0.3], [1.0, 3.5, -0.68, 0.95, 0.52, 0.72, 0.1],
    ];
    if (lod) clumps.splice(1, 4);
    for (let k = 0; k < clumps.length; k += 1) {
      const [x, y, z, rx, ry, rz, tilt] = clumps[k];
      const sd = 810 + k * 2.3;
      addBlob(vcol, {
        center: [x, y, z], radii: [rx, ry, rz], seg: lod ? 6 : 9, rings: lod ? 4 : 6, rot: [0, k * 24, tilt * 30],
        jitter: (ux, uy, uz) => 1 + 0.15 * (Math.sin(ux * 3.7 + sd) * 0.5 + Math.cos(uz * 3.1 + sd * 1.3) * 0.34 + Math.sin(uy * 4.3 + sd) * 0.2),
        colorFn: (c, n) => {
          const up = clamp01(n[1] * 0.5 + 0.5); const sun = clamp01(vdot(n, SUN) * 0.5 + 0.5);
          const kk = clamp01(0.12 + up * 0.55 + sun * 0.3 - (1 - up) * 0.12 * (c[1] < y - 0.15 ? 1 : 0));
          let col = ramp3([PAL.leaf[0], PAL.leaf[2], PAL.leaf[4]], kk);
          if (kk > 0.82) col = mixc(col, PAL.leaf[5], (kk - 0.82) / 0.18);
          if (kk < 0.22) col = mixc(col, PAL.leaf[1], (0.22 - kk) / 0.22);
          return jitterCol(col, hash3(c[0] * 2.9 + sd, c[1] * 2.7, c[2] * 3.1), 0.07);
        },
      });
    }
    // leaf-blade sprays streaming off the windward edge
    if (!lod) for (let k = 0; k < 11; k += 1) {
      const a = -40 + k * 8 + (hash3(k, 1, 2) - 0.5) * 12; const el = 6 + 22 * hash3(k, 3, 4);
      const org = [0.5 + 1.2 * hash3(k, 5, 6), 3.1 + 0.8 * hash3(k, 7, 8), -0.55 + 0.5 * (hash3(k, 9, 1) - 0.5)];
      const dir = [Math.cos(a * DEG) * Math.cos(el * DEG), Math.sin(el * DEG), Math.sin(a * DEG) * Math.cos(el * DEG)];
      const len = 0.9 + 0.5 * hash3(k, 2, 2), wid = 0.3 + 0.14 * hash3(k, 4, 4);
      const d = vnorm(dir); const side = vnorm(vcross(d, [0, 1, 0.001]));
      const tip = [org[0] + d[0] * len, org[1] + d[1] * len - len * 0.3, org[2] + d[2] * len];
      const mid = [org[0] + d[0] * len * 0.45, org[1] + d[1] * len * 0.45 - 0.05, org[2] + d[2] * len * 0.45];
      const m1 = [mid[0] + side[0] * wid * 0.5, mid[1], mid[2] + side[2] * wid * 0.5], m2 = [mid[0] - side[0] * wid * 0.5, mid[1], mid[2] - side[2] * wid * 0.5];
      const cU = mixc(PAL.leaf[4], PAL.leaf[5], hash3(k, 6, 6)), cD = PAL.leafBlade[0];
      vcol.tri(org, m1, tip, cU); vcol.tri(org, tip, m2, cU);
      vcol.tri(org, tip, m1, cD); vcol.tri(org, m2, tip, cD);
    }
    // base rocks + moss
    for (let k = 0; k < 3; k += 1) {
      const a = k * 2.2 + 0.4;
      addRock(vcol, { center: [base[0] + Math.cos(a) * 0.72, base[1] + 0.1, base[2] + Math.sin(a) * 0.62], radii: [0.36, 0.26, 0.32], colors: [PAL.rockWarm[0], PAL.rockWarm[1], PAL.rockWarm[2]], seed: 840 + k, seg: 5, rings: 3, jit: 0.28 });
    }
  }

  // ── 6. ruined shrine + lantern (right-back) ─────────────────────────────────────────────────
  {
    const SX = 2.35, SZ = -1.65; const sy = topY(Math.hypot(SX, SZ) / isleR(Math.atan2(SZ, SX)), Math.atan2(SZ, SX)) - 0.03;
    const st = PAL.stone;
    const stoneCol = (cen, n, seed, block) => {
      const lit = clamp01(0.42 + 0.5 * vdot(n, SUN) + (n[1] > 0.7 ? 0.18 : 0) + 0.15 * hash3(seed, block, 1));
      let c = ramp3([st[0], st[1], st[2]], clamp01(lit + 0.2 * hash3(cen[0] * 3, cen[2] * 3, seed)));
      if (n[1] > 0.55 && hash3(seed * 1.7, block, 3.1) > 0.55) c = mixc(c, PAL.stoneMoss, 0.42);
      return jitterCol(c, hash3(cen[0] * 4.1 + seed, cen[1] * 3.3, cen[2] * 3.7), 0.05);
    };
    const octRing = (r, y, n, colTop) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + Math.PI / 8; return [SX + Math.cos(a) * r, sy + y, SZ + Math.sin(a) * r]; });
    // stepped octagonal dais
    const ON = 8;
    const tiers = [[1.62, 0.0, 1.56, 0.3], [1.28, 0.3, 1.24, 0.56]];
    for (let t = 0; t < tiers.length; t += 1) {
      const [rB, y0, rT, y1] = tiers[t];
      const t0 = octRing(rT, y1, ON);
      const topRing = octRing(rT * 0.6, y1, ON);
      for (let i = 0; i < ON; i += 1) {
        const i2 = (i + 1) % ON;
        const cTop = stoneCol(topRing[i], [0, 1, 0], 20 + t, i * 1.3 + t);
        quadOut(vcol, t0[i], t0[i2], [SX, sy + y1, SZ], [SX, sy + y1, SZ], cTop, [0, 1, 0]);
      }
      void rB; void y0;
    }
    // dais side walls (from y0 to y1) — build with explicit ring strips
    for (let t = 0; t < tiers.length; t += 1) {
      const [rB, y0, rT, y1] = tiers[t];
      const b0 = octRing(rB, y0 + (t === 0 ? -0.25 : 0.0), ON), t0 = octRing(rT, y1, ON);
      for (let i = 0; i < ON; i += 1) {
        const i2 = (i + 1) % ON; const am = ((i + 0.5) / ON) * Math.PI * 2 + Math.PI / 8;
        const cen = [SX + Math.cos(am) * rB, sy + (y0 + y1) / 2, SZ + Math.sin(am) * rB];
        const c = stoneCol(cen, [Math.cos(am) * 0.92, 0.2, Math.sin(am) * 0.92], 28 + t, i);
        quadOut(vcol, b0[i], b0[i2], t0[i2], t0[i], c, [Math.cos(am), 0.15, Math.sin(am)]);
      }
    }
    // steps on the front-left side (toward the plateau centre)
    {
      const dirA = Math.atan2(SZ, SX) + Math.PI; // direction from shrine toward island centre
      const stepDef = [[1.58, 0.14, 0.7, 0.62, 0.28], [1.92, 0.5, 0.56, 0.52, 0.24]];
      for (const [rad, yy, w, dp, hh] of stepDef) {
        const cxp = SX + Math.cos(dirA) * rad - Math.sin(dirA) * 0.35, czp = SZ + Math.sin(dirA) * rad + Math.cos(dirA) * 0.35;
        const M = eulerBasis([0, -(dirA / DEG) + 90, 0]);
        addBox(vcol, { center: [cxp, sy + yy - 0.12, czp], size: [w, hh, dp], bevel: 0.035, basis: M, color: (f) => stoneCol([cxp, sy + yy, czp], f.axis === 1 && f.s === 1 ? [0, 1, 0] : [Math.cos(dirA), 0.3, Math.sin(dirA)], 31, Math.floor(f.s * 2 + f.axis)), edgeColor: (base) => scalec(base, 1.14) });
      }
    }
    // pillars: back-left, back-right (tall, carrying a lintel), front-left broken, front-right stump
    const pillar = (ox, oz, h, seed, broken) => {
      const px = SX + ox, pz = SZ + oz; const py = sy + 0.56;
      addBox(vcol, { center: [px, py + 0.12, pz], size: [0.52, 0.24, 0.52], bevel: 0.04, color: (f) => stoneCol([px, py, pz], f.axis === 1 && f.s === 1 ? [0, 1, 0] : [ox, 0.3, oz], seed, f.axis + f.s), edgeColor: (b) => scalec(b, 1.15) });
      if (h > 0.5) {
        const segs = lod ? 1 : 2;
        for (let s = 0; s < segs; s += 1) {
          const y0 = py + 0.24 + s * (h - 0.24) / segs, y1 = py + 0.24 + (s + 1) * (h - 0.24) / segs;
          addTaper(vcol, { a: [px, y0, pz], b: [px, y1, pz], r0: 0.2 - s * 0.012, r1: 0.19 - s * 0.012, sides: 6, phase: 0.3, color: st[2], colorFn: (u) => mixc(mixc(st[1], st[2], u * 0.7 + 0.2 * hash3(seed, s, 1)), st[3], u > 0.75 ? 0.4 : 0), capStart: false, capEnd: false });
        }
      }
      if (!broken && h > 1.0) {
        addBox(vcol, { center: [px, py + 0.24 + h + 0.09, pz], size: [0.56, 0.18, 0.56], bevel: 0.04, color: (f) => stoneCol([px, py + h, pz], f.axis === 1 && f.s === 1 ? [0, 1, 0] : [ox, 0.3, oz], seed + 3, f.axis + f.s * 2), edgeColor: (b) => scalec(b, 1.16) });
      } else {
        // broken jagged top
        addShard(vcol, { at: [px, py + 0.24 + h - 0.06, pz], dir: [0.2 * hash3(seed, 1, 1), 1, 0.2 * hash3(seed, 2, 2)], len: 0.34, r: 0.2, sides: 5, colors: [st[0], st[1], st[2]], seed: seed + 9, flat: 0.2, tips: 0.1 });
      }
    };
    pillar(-0.8, -0.8, 2.0, 51, false);
    pillar(0.8, -0.8, 2.0, 52, false);
    pillar(-0.8, 0.8, 1.25, 53, true);
    pillar(0.8, 0.8, 0.42, 54, true);
    // lintel across the two tall back pillars + a broken stub on the front-left
    addBox(vcol, { center: [SX, sy + 0.56 + 0.24 + 2.0 + 0.18 + 0.16, SZ - 0.8], size: [2.34, 0.3, 0.58], bevel: 0.05, color: (f) => stoneCol([SX, sy + 3.2, SZ - 0.8], f.axis === 1 && f.s === 1 ? [0, 1, 0] : [0.2, 0.4, -1], 57, f.axis * 2 + f.s), edgeColor: (b) => scalec(b, 1.15) });
    addBox(vcol, { center: [SX - 0.42, sy + 0.56 + 0.24 + 2.0 + 0.18 + 0.44, SZ - 0.8], size: [0.9, 0.2, 0.5], bevel: 0.04, color: (f) => stoneCol([SX - 0.4, sy + 3.5, SZ - 0.8], [0, 1, 0], 58, f.axis), edgeColor: (b) => scalec(b, 1.15) });
    // small carved rune keystone on the lintel (bright gold inlay)
    addGem(vcol, { at: [SX + 0.15, sy + 3.34, SZ - 0.5], dir: [0, 0, 1], len: 0.1, r: 0.11, sides: 4, palette: PAL.lantern, twist: 0.2 });
    // ruin wall behind the pillars (broken top)
    const wallY = sy + 0.56;
    addBox(vcol, { center: [SX, wallY + 0.42, SZ - 1.24], size: [1.62, 0.84, 0.22], bevel: 0.04, color: (f) => stoneCol([SX, wallY + 0.4, SZ - 1.24], f.axis === 1 && f.s === 1 ? [0, 1, 0] : [f.axis === 2 ? 0 : 1, 0.2, -0.6], 60, f.axis * 2 + f.s), edgeColor: (b) => scalec(b, 1.14) });
    addBox(vcol, { center: [SX - 0.42, wallY + 1.02, SZ - 1.24], size: [0.72, 0.38, 0.22], bevel: 0.04, color: (f) => stoneCol([SX - 0.4, wallY + 1.0, SZ - 1.24], [0, 0.4, -0.6], 62, f.axis), edgeColor: (b) => scalec(b, 1.14) });
    addBox(vcol, { center: [SX + 0.58, wallY + 0.92, SZ - 1.24], size: [0.44, 0.2, 0.22], bevel: 0.035, color: (f) => stoneCol([SX + 0.5, wallY + 0.9, SZ - 1.25], [0.3, 0.4, -0.6], 63, f.axis), edgeColor: (b) => scalec(b, 1.14) });
    // fallen lintel block + rubble on the grass
    {
      const M = eulerBasis([8, 28, 5]);
      addBox(vcol, { center: [3.6, sy + 0.3, -0.55], size: [1.25, 0.28, 0.44], bevel: 0.05, basis: M, color: (f) => stoneCol([3.6, sy + 0.3, -0.5], f.axis === 1 && f.s === 1 ? [0, 1, 0] : [0.4, 0.3, 0.5], 66, f.axis * 2 + f.s), edgeColor: (b) => scalec(b, 1.14) });
      addRock(vcol, { center: [3.2, sy + 0.2, -1.2], radii: [0.32, 0.24, 0.28], rot: [12, 30, 8], colors: [st[0], st[1], st[2]], seed: 670, seg: 6, rings: 4, jit: 0.3 });
      addRock(vcol, { center: [3.15, sy + 0.14, 0.1], radii: [0.24, 0.16, 0.2], rot: [4, 60, 14], colors: [st[0], st[1], st[2]], seed: 671, seg: 5, rings: 3, jit: 0.3 });
      addShard(vcol, { at: [2.55, sy + 0.62, -0.5], dir: [0.4, 1, 0.5], len: 0.3, r: 0.2, sides: 4, colors: [st[0], st[1], st[2]], seed: 672, flat: 0.3, tips: 0.15 });
    }
    // pedestal + amber lantern (bright vcol core, pure vertex colour)
    {
      const px = SX, pz = SZ, py = sy + 0.56;
      addTaper(vcol, { a: [px, py, pz], b: [px, py + 0.16, pz], r0: 0.36, r1: 0.3, sides: 6, color: st[1], colorFn: (u) => mixc(st[0], st[2], u), capStart: false, capEnd: true });
      addTaper(vcol, { a: [px, py + 0.16, pz], b: [px, py + 0.92, pz], r0: 0.18, r1: 0.13, sides: 6, color: st[2], colorFn: (u) => mixc(st[1], st[3], 0.35 + 0.5 * u), capStart: false, capEnd: true });
      // bronze collar + lantern cage
      const br = PAL.bronze;
      addTaper(vcol, { a: [px, py + 0.92, pz], b: [px, py + 1.04, pz], r0: 0.2, r1: 0.26, sides: 6, color: br[1], colorFn: (u) => mixc(br[0], br[2], u), capStart: false, capEnd: true });
      const ly = py + 1.04;
      // glowing core (octahedron gem) + 4 amber petals
      addGem(vcol, { at: [px, ly - 0.02, pz], dir: [0, 1, 0], len: 0.56, r: 0.19, sides: 6, palette: PAL.lantern, shoulder: 0.42, twist: 0.2 });
      // 4 bronze corner posts
      for (let c = 0; c < 4; c += 1) {
        const a = c * Math.PI / 2 + Math.PI / 4; const ox = Math.cos(a) * 0.24, oz = Math.sin(a) * 0.24;
        addBox(vcol, { center: [px + ox, ly + 0.27, pz + oz], size: [0.055, 0.54, 0.055], bevel: 0.012, color: br[1], edgeColor: br[2] });
      }
      // base + roof plates + finial
      addBox(vcol, { center: [px, ly + 0.01, pz], size: [0.56, 0.06, 0.56], bevel: 0.02, color: br[0], edgeColor: br[2] });
      addTaper(vcol, { a: [px, ly + 0.55, pz], b: [px, ly + 0.86, pz], r0: 0.44, r1: 0.05, sides: 4, phase: Math.PI / 4, color: br[1], colorFn: (u) => (u < 0.5 ? br[2] : br[1]), capStart: false, capEnd: false });
      addGem(vcol, { at: [px, ly + 0.84, pz], dir: [0, 1, 0], len: 0.26, r: 0.075, sides: 5, palette: PAL.lantern, twist: 0.3 });
    }
  }

  // ── 7. crystal vein (back-left flank, band B/C) ─────────────────────────────────────────────
  {
    const gems = lod ? [[205, 0.07, -1.6, 0.9, 0.24, 0], [222, 0.06, -2.4, 0.8, 0.2, 1]] : [
      [196, 0.075, -1.55, 1.15, 0.28, 0], [201, 0.07, -2.1, 0.8, 0.2, 0], [206, 0.055, -2.55, 1.25, 0.3, 1],
      [212, 0.085, -1.85, 0.7, 0.19, 0], [217, 0.06, -2.3, 0.95, 0.23, 0], [224, 0.07, -1.7, 0.62, 0.17, 1],
      [228, 0.065, -2.05, 0.86, 0.2, 1], [190, 0.06, -2.35, 0.6, 0.16, 0],
    ];
    for (let k = 0; k < gems.length; k += 1) {
      const [thDeg, off, yy, len, r, violet] = gems[k]; const th = thDeg * DEG;
      const baseR = isleR(th) * (yy > -2.0 ? 0.965 : 0.9) + off;
      const at = [Math.cos(th) * baseR, yy, Math.sin(th) * baseR];
      const dir = vnorm([Math.cos(th) * 0.85, yy > -2.0 ? 0.12 : -0.35, Math.sin(th) * 0.85]);
      addGem(vcol, { at, dir, len, r, sides: 5, palette: violet ? PAL.crystalViolet : PAL.crystalCyan, phase: k * 0.6, twist: 0.3 });
    }
    // bright cyan vein ribbon threading the cluster
    if (!lod) {
      const pts = [[192, -2.3], [200, -2.0], [208, -2.25], [216, -1.95], [224, -2.2], [232, -1.9]].map(([thDeg, yy]) => {
        const th = thDeg * DEG; const rr = isleR(th) * (yy > -2.0 ? 0.975 : 0.915) + 0.09;
        return [Math.cos(th) * rr, yy, Math.sin(th) * rr];
      });
      addRibbon(vcol, { pts, widths: [0.12, 0.22, 0.26, 0.24, 0.18, 0.1], normal: [0, -0.2, 1], thickness: 0.1, colorFn: (i, key) => (key === 'front' ? mixc(PAL.crystalCyan[2], PAL.crystalCyan[3], hash3(i, 2, 3)) : PAL.crystalCyan[1]) });
    }
  }

  // ── 8. orbiting chips + two mini islets ─────────────────────────────────────────────────────
  {
    const chips = lod ? [
      [10, 6.9, 0.1, 0.5], [75, 7.4, -1.8, 0.62], [205, 6.7, 0.6, 0.56], [300, 7.1, -2.4, 0.5],
    ] : [
      [8, 6.8, 0.25, 0.52], [48, 7.5, -1.35, 0.44], [82, 7.1, -2.6, 0.6], [118, 6.6, 0.55, 0.4],
      [152, 7.3, -1.7, 0.56], [186, 6.9, -0.9, 0.46], [214, 7.4, 0.85, 0.6], [248, 6.7, -2.2, 0.42],
      [276, 7.6, -0.35, 0.54], [310, 6.9, -3.3, 0.48], [336, 7.2, -1.15, 0.5], [64, 8.4, 0.4, 0.36],
    ];
    for (let k = 0; k < chips.length; k += 1) {
      const [thDeg, rad, yy, r] = chips[k]; const th = thDeg * DEG;
      const at = [Math.cos(th) * rad, yy, Math.sin(th) * rad];
      const mossy = k % 3 === 0;
      addRock(vcol, { center: at, radii: [r, r * 0.86, r * 0.92], rot: [k * 23, k * 61, k * 17], colors: mossy ? [PAL.rockWarm[0], PAL.rockWarm[1], PAL.rockWarm[2]] : [PAL.keel[0], PAL.keel[1], PAL.keel[2]], seed: 900 + k, seg: lod ? 5 : 7, rings: lod ? 3 : 4, jit: 0.32 });
      if (mossy && !lod) {
        addBlob(vcol, { center: [at[0], at[1] + r * 0.62, at[2]], radii: [r * 0.8, r * 0.28, r * 0.72], seg: 6, rings: 3, rot: [0, k * 40, 0], color: PAL.grass[2], colorFn: (c, n) => ramp3([PAL.grass[1], PAL.grass[2], PAL.grass[4]], clamp01(0.45 + 0.5 * n[1])) });
      }
    }
    // mini islets: rock wedge + grass cap + tiny tree or crystal
    const islets = [[24, 6.75, -2.55, 1], [206, 6.6, 1.7, 0]];
    for (const [thDeg, rad, yy, tree] of islets) {
      const th = thDeg * DEG; const at = [Math.cos(th) * rad, yy, Math.sin(th) * rad];
      addRock(vcol, { center: [at[0], at[1] - 0.45, at[2]], radii: [0.86, 0.95, 0.78], rot: [14, thDeg, 10], colors: [PAL.keel[0], PAL.keel[1], PAL.keel[2]], seed: 950 + thDeg, seg: lod ? 5 : 8, rings: lod ? 3 : 5, jit: 0.3 });
      addBlob(vcol, { center: [at[0], at[1] + 0.12, at[2]], radii: [0.84, 0.3, 0.76], seg: lod ? 5 : 9, rings: lod ? 3 : 4, rot: [0, thDeg, 0], jitter: (x, y, z) => 1 + 0.12 * Math.sin(x * 4 + thDeg), colorFn: (c, n) => ramp3([PAL.grass[1], PAL.grass[2], PAL.grass[4]], clamp01(0.4 + 0.55 * clamp01(n[1] * 0.5 + 0.5) + 0.15 * hash3(c[0] * 3, c[1], c[2] * 3))) });
      if (tree) {
        addTaper(vcol, { a: [at[0] + 0.05, at[1] + 0.3, at[2]], b: [at[0] + 0.45, at[1] + 1.05, at[2] - 0.1], r0: 0.11, r1: 0.055, sides: 5, color: PAL.bark[1], capStart: false, capEnd: false });
        addBlob(vcol, { center: [at[0] + 0.55, at[1] + 1.25, at[2] - 0.1], radii: [0.62, 0.44, 0.5], seg: 7, rings: 4, rot: [0, 20, 18], color: PAL.leaf[3], colorFn: (c, n) => ramp3([PAL.leaf[0], PAL.leaf[2], PAL.leaf[4]], clamp01(0.45 + 0.5 * clamp01(n[1] * 0.5 + 0.5) + 0.2 * vdot(n, SUN))) });
        addBlob(vcol, { center: [at[0] + 0.05, at[1] + 1.12, at[2] + 0.12], radii: [0.42, 0.32, 0.38], seg: 6, rings: 3, color: PAL.leaf[2], colorFn: (c, n) => ramp3([PAL.leaf[0], PAL.leaf[2], PAL.leaf[4]], clamp01(0.4 + 0.5 * clamp01(n[1] * 0.5 + 0.5))) });
      } else if (!lod) {
        addGem(vcol, { at: [at[0] - 0.1, at[1] + 0.25, at[2] + 0.1], dir: [0.3, 1, 0.2], len: 0.62, r: 0.16, sides: 5, palette: PAL.crystalCyan, twist: 0.3 });
        addGem(vcol, { at: [at[0] + 0.25, at[1] + 0.22, at[2] - 0.15], dir: [-0.4, 0.9, -0.3], len: 0.42, r: 0.12, sides: 4, palette: PAL.crystalViolet, twist: 0.2 });
      }
    }
  }

  // ── 9. hanging vines / roots along the cliff lip ────────────────────────────────────────────
  if (!lod) {
    const vines = [[128, 3.1, 0.05], [228, 2.2, 0.04], [250, 2.9, 0.045], [300, 1.9, 0.04], [352, 2.6, 0.05], [160, 1.7, 0.035], [12, 2.3, 0.04]];
    for (let k = 0; k < vines.length; k += 1) {
      const [thDeg, len, rad] = vines[k]; const th = thDeg * DEG;
      const r0 = isleR(th) + 0.12;
      const pts = [];
      for (let s = 0; s < 4; s += 1) {
        const u = s / 3; const rr = r0 + 0.04 * Math.sin(u * 5 + k);
        pts.push([Math.cos(th) * rr + 0.08 * Math.sin(u * 4 + k), -0.35 - len * u, Math.sin(th) * rr]);
      }
      addTube(vcol, { points: pts, radii: [rad, rad * 0.85, rad * 0.7, rad * 0.45], sides: 4, color: PAL.leaf[2], colorFn: (l, i) => (i % 2 === 0 ? PAL.moss[2] : PAL.leaf[1]), cap: true });
      // 2 small leaf blades on longer vines
      if (k % 2 === 0) {
        const p = pts[2]; const dir = [Math.cos(th) * 0.7 + 0.3, -0.4, Math.sin(th) * 0.7];
        const len2 = 0.36; const tip = [p[0] + dir[0] * len2, p[1] + dir[1] * len2, p[2] + dir[2] * len2];
        const side = [-Math.sin(th) * 0.14, 0.04, Math.cos(th) * 0.14];
        vcol.tri(p, [p[0] + side[0], p[1] + 0.06, p[2] + side[2]], tip, PAL.leaf[4]);
        vcol.tri([p[0] + side[0], p[1] + 0.06, p[2] + side[2]], p, tip, PAL.leaf[1]);
      }
    }
  }

  return { vcol, glow: null };
}
