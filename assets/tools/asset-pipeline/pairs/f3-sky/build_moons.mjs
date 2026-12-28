// build_moons.mjs — celestial / rift sky objects for pair f3-sky:
//   rift_moon              hero shattered moon (cratered displaced globe + glowing rift fissure + shards + halo)
//   moon_eclipse           eclipse disc with blazing corona ring, diamond-ring flares and orbiting embers
//   sky_rift_tear          luminous jagged tear in the sky (layered lips, bright core, filaments, torn shards)
//   sky_aurora_arc         faceted aurora curtain arch
//   sky_constellation_shards  faceted star-crystals linked by glowing filaments
import {
  ColourMesh, LOD, hex, mixc, scalec, addc, clamp01, clamp, smooth, rng, hash3, DEG,
  eulerBasis, applyBasis, vadd, vsub, vmul, vcross, vdot, vnorm, vlen, vlerp, lerp,
  addBlob, addCrystal, addSpike, addTube, addStar, addRibbon, addShard, addRock, addGem, addFacetedSphere,
  slerpDir, angleBetween, moveOnSphere, quadOut, rot2, ramp3, jitterCol,
} from './lib_sky.mjs';

const P = (obj) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, Array.isArray(v) ? v.map((h) => hex(h)) : hex(v)]));

// ════════════════════════════════════════════════════════════════════════════════════════════════
// 1. RIFT_MOON — hero shattered moon
// ════════════════════════════════════════════════════════════════════════════════════════════════
const PAL_MOON = P({
  lit: '#cfc6d6', light: '#b9b1ca', mid: '#8d88ae', shade: '#55517c', deep: '#2f2c50', far: '#1c1a38',
  mariaLit: '#625f84', mariaMid: '#49466c', mariaShade: '#302d52', craterDark: '#242142', rimHi: '#f2ebe2',
  haloA: '#fff6e0', haloB: '#cfc6ff', haloC: '#bff4ff', haloD: '#8f86c8',
  cyanHot: '#f0ffff', cyan: '#6fe6ff', cyanDeep: '#2aa8e0',
  violet: '#9a7cff', violetDeep: '#5b3fd0', ember: '#ff8f6b', emberHot: '#ffd0a8',
  crystalCyan: ['#1f4f80', '#3b86c2', '#7fd0f5', '#e8fbff'],
  crystalViolet: ['#3a2470', '#5f3fb0', '#9a76e0', '#e6d8ff'],
});

const MOON = { R: 5.0, SEG: 84, RINGS: 44 };
const MOON_SUN = vnorm([0.45, 0.56, 0.69]);

function moonRift() {
  const A = vnorm([-0.64, 0.60, 0.48]);
  const B = vnorm([0.66, -0.52, 0.54]);
  const NR = 72; const WMAX = 0.124;
  const across0 = vnorm([0.74, 0.67, 0.0]);
  const pts = [];
  for (let i = 0; i < NR; i += 1) {
    const t = i / (NR - 1);
    const base = slerpDir(A, B, t);
    let ac = vsub(across0, vmul(base, vdot(across0, base)));
    ac = vnorm(ac);
    const env = Math.pow(Math.sin(Math.PI * t), 0.55);
    const off = (0.085 * Math.sin(t * Math.PI * 4.3 + 0.6) + 0.045 * Math.sin(t * Math.PI * 9.7 + 2.1) + 0.022 * Math.sin(t * Math.PI * 17 + 0.2)) * env;
    const dir = moveOnSphere(base, ac, off);
    const w = WMAX * Math.pow(Math.sin(Math.PI * t), 0.58) * (0.76 + 0.24 * Math.abs(Math.sin(t * Math.PI * 6.1 + 0.4)));
    pts.push({ dir, w, t, ac });
  }
  // closest-point query: returns { x = ang / w, w, t } or null
  const at = (dir) => {
    if (dir[2] < -0.12) return null;
    let best = 1e9, bi = 0, bt = 0;
    for (let i = 0; i + 1 < NR; i += 1) {
      const p = pts[i].dir, q = pts[i + 1].dir;
      const d = vsub(q, p); const dd = vdot(d, d);
      const tt = clamp(vdot(vsub(dir, p), d) / dd, 0, 1);
      const g = vnorm(vadd(p, vmul(d, tt)));
      const ang = angleBetween(dir, g);
      if (ang < best) { best = ang; bi = i; bt = tt; }
    }
    const w = lerp(pts[bi].w, pts[bi + 1].w, bt);
    if (w < 0.004) return null;
    return { x: best / w, w, t: (bi + bt) / (NR - 1) };
  };
  // secondary branch cracks radiating out of the rift
  const branches = [];
  const bdefs = [[0.2, 1, 0.62, 0.10], [0.34, -1, 0.52, 0.09], [0.5, 1, 0.46, 0.085], [0.66, -1, 0.58, 0.09], [0.82, 1, 0.5, 0.085], [0.42, -1, 0.36, 0.07]];
  for (const [t0, sign, len, w0] of bdefs) {
    const i0 = Math.round(t0 * (NR - 1)); const s0 = pts[i0]; const i1 = Math.min(NR - 1, i0 + 2); const s1 = pts[i1];
    const along = vnorm(vsub(s1.dir, s0.dir));
    const ac = sign > 0 ? s0.ac : vmul(s0.ac, -1);
    const bp = [];
    const NB = 7;
    for (let k = 0; k < NB; k += 1) {
      const u = k / (NB - 1);
      const base = moveOnSphere(s0.dir, ac, len * u);
      const alongT = vnorm(vsub(along, vmul(base, vdot(along, base))));
      const dev = (0.075 * Math.sin(u * 5.3 + t0 * 9) + 0.04 * Math.sin(u * 11 + t0 * 3)) * u;
      bp.push({ dir: moveOnSphere(base, alongT, dev), w: w0 * Math.pow(1 - u, 0.8) + 0.004 });
    }
    branches.push(bp);
  }
  const branchAt = (dir) => {
    for (const bp of branches) for (let i = 0; i + 1 < bp.length; i += 1) {
      const p = bp[i].dir, q = bp[i + 1].dir; const d = vsub(q, p);
      const tt = clamp(vdot(vsub(dir, p), d) / vdot(d, d), 0, 1);
      const g = vnorm(vadd(p, vmul(d, tt)));
      const ang = angleBetween(dir, g); const w = lerp(bp[i].w, bp[i + 1].w, tt);
      if (ang < w) return { k: 1 - ang / w, u: (i + tt) / (bp.length - 1) };
    }
    return null;
  };
  return { pts, at, branchAt, WMAX };
}

function moonCraters() {
  const c = (d, a, depth, rim, peak) => ({ dir: vnorm(d), a, depth: depth * 1.5, rim: rim * 1.45, peak: peak * 1.5 });
  return [
    // front — upper-right of the rift
    c([0.34, 0.56, 0.76], 0.34, 0.56, 0.42, 0.46),
    c([0.68, 0.16, 0.72], 0.24, 0.40, 0.32, 0.30),
    c([0.06, 0.86, 0.50], 0.20, 0.34, 0.28, 0.26),
    c([0.70, 0.62, 0.35], 0.17, 0.28, 0.24, 0.20),
    c([0.16, 0.30, 0.94], 0.13, 0.26, 0.20, 0.16),
    // front — lower-left of the rift
    c([-0.38, -0.50, 0.78], 0.33, 0.56, 0.42, 0.44),
    c([-0.74, -0.14, 0.66], 0.25, 0.42, 0.34, 0.30),
    c([-0.08, -0.78, 0.62], 0.22, 0.36, 0.30, 0.26),
    c([-0.92, 0.24, 0.32], 0.20, 0.32, 0.26, 0.22),
    c([-0.42, -0.10, 0.90], 0.11, 0.22, 0.18, 0.14),
    // far side (cool / dim)
    c([-0.55, 0.42, -0.72], 0.36, 0.56, 0.42, 0.42),
    c([0.36, -0.48, -0.80], 0.30, 0.48, 0.36, 0.34),
    c([0.70, 0.36, -0.62], 0.24, 0.38, 0.3, 0.26),
    c([-0.16, 0.82, -0.55], 0.22, 0.34, 0.28, 0.24),
    c([-0.72, -0.42, -0.55], 0.26, 0.4, 0.32, 0.28),
    c([0.06, -0.10, -0.99], 0.3, 0.44, 0.34, 0.3),
  ];
}
const MOON_MARIA = [
  { dir: vnorm([-0.46, 0.30, 0.84]), a: 0.44, k: 0.85 },
  { dir: vnorm([0.5, 0.42, 0.76]), a: 0.34, k: 0.7 },
  { dir: vnorm([0.16, -0.4, 0.90]), a: 0.4, k: 0.75 },
  { dir: vnorm([-0.2, -0.42, 0.88]), a: 0.3, k: 0.65 },
  { dir: vnorm([-0.5, 0.5, -0.7]), a: 0.46, k: 0.8 },
  { dir: vnorm([0.3, -0.3, -0.9]), a: 0.42, k: 0.75 },
  { dir: vnorm([0.7, 0.2, -0.68]), a: 0.3, k: 0.6 },
];

export function buildRiftMoon(lod) {
  const p = PAL_MOON; const R0 = MOON.R;
  const vcol = new ColourMesh(); const glow = new ColourMesh();
  const rift = moonRift(); const craters = moonCraters();

  // — moon radius field (metres added to R0) —
  const lump = (d) => 0.22 * Math.sin(d[0] * 3.3 + 0.7) * Math.cos(d[1] * 2.9 + 1.2) + 0.16 * Math.sin(d[2] * 3.7 + 2.1)
    + 0.12 * Math.sin((d[0] + d[2]) * 5.1 + 0.3) * Math.sin(d[1] * 4.6 + 0.8) + 0.07 * Math.sin(d[0] * 8.3 + 2.7) * Math.sin(d[2] * 7.1 + 0.5)
    + 0.045 * Math.sin(d[1] * 11.3 + d[0] * 9.1 + 0.4);
  const craterField = (d) => {
    let disp = 0, rimK = 0, bowlK = 0;
    for (const c of craters) {
      const ang = angleBetween(d, c.dir); const x = ang / c.a;
      if (x > 1.36) continue;
      if (x < 1) {
        const q = 1 - x * x;
        disp -= c.depth * Math.pow(q, 0.72);
        if (x < 0.3) disp += c.peak * Math.pow(1 - x / 0.3, 1.4);
        if (x > 0.5) disp += c.rim * 0.35 * Math.pow((x - 0.5) / 0.5, 2);
        bowlK = Math.max(bowlK, 1 - x * 0.75);
      } else {
        const r = Math.exp(-Math.pow((x - 1.09) / 0.13, 2));
        disp += c.rim * r; rimK = Math.max(rimK, r);
      }
    }
    return { disp, rimK, bowlK };
  };
  const radiusAt = (d) => {
    let r = R0 + lump(d);
    const cf = craterField(d);
    r += cf.disp;
    const info = rift.at(d);
    if (info) {
      const x = info.x;
      if (x < 1.05) r -= 0.56 * Math.pow(Math.max(0, 1 - x * x), 0.56);
      const lip = Math.exp(-Math.pow((x - 1.46) / 0.4, 2));
      r += 0.33 * lip * (0.72 + 0.28 * Math.sin(info.t * 47 + 0.5));
    }
    return r;
  };

  const mariaW = (d) => {
    let w = 0;
    for (const m of MOON_MARIA) { const x = angleBetween(d, m.dir) / m.a; if (x < 1) w = Math.max(w, m.k * Math.pow(1 - x * x, 0.5)); }
    return w;
  };

  // — sphere —
  addFacetedSphere(vcol, {
    seg: MOON.SEG, rings: MOON.RINGS, radiusFn: radiusAt,
    colorFn: (cen, n, dir) => {
      const rr = vlen(cen); const disp = rr - R0;
      const s = vdot(dir, MOON_SUN);
      const tone = smooth(-0.36, 0.58, s);
      // base 3-tone ramp (deep cool far side → lavender mid → warm ivory lit)
      let col = tone < 0.5 ? mixc(p.far, p.mid, smooth(0, 0.5, tone) * 0.94) : mixc(p.mid, p.lit, smooth(0.5, 1, tone));
      // maria basalt plains
      const mw = mariaW(dir);
      if (mw > 0) col = mixc(col, ramp3([p.mariaShade, p.mariaMid, p.mariaLit], tone), clamp01(mw * 1.05));
      // relief: raised rims / peaks catch light, basins darken
      const rel = disp / 0.6;
      if (rel > 0.05) col = mixc(col, p.rimHi, clamp01((rel - 0.05) * 1.1) * (0.2 + 0.55 * tone));
      if (rel < -0.05) col = mixc(col, p.craterDark, clamp01(-rel * 0.85) * 0.82);
      // limb warmth / cool falloff for a lit-moon read
      const limb = 1 - Math.pow(clamp01(vdot(dir, [0, 0, 1])) * 0.5 + 0.5, 2);
      col = scalec(col, 0.92 + 0.1 * limb);
      // rift fissure colour band + bleed
      const info = rift.at(dir);
      if (info) {
        const x = info.x;
        if (x < 1.18) {
          const k = hash3(dir[0] * 23.1, dir[1] * 19.3, dir[2] * 17.7);
          if (x < 0.34) col = mixc(p.cyanHot, p.cyan, x / 0.34);
          else if (x < 0.68) col = mixc(p.cyan, p.violet, (x - 0.34) / 0.34);
          else if (x < 0.9) col = mixc(p.violet, p.violetDeep, (x - 0.68) / 0.22);
          else col = mixc(p.violetDeep, k < 0.45 ? p.ember : p.emberHot, clamp01((x - 0.9) / 0.28) * (0.5 + 0.5 * k));
          col = jitterCol(col, k, 0.05);
        } else if (x < 2.3) {
          const spill = Math.exp(-(x - 1.15) * 1.9);
          col = mixc(col, mixc(p.violetDeep, p.violet, 0.5), 0.42 * spill);
          const lipR = Math.exp(-Math.pow((x - 1.46) / 0.34, 2));
          col = mixc(col, x < 1.6 ? mixc(p.rimHi, p.cyan, 0.22) : p.rimHi, 0.32 * lipR * (0.25 + 0.75 * tone));
        } else if (x < 3.3) {
          const halo = 1 - (x - 2.3) / 1.0;
          col = mixc(col, mixc(p.cyanDeep, p.violet, 0.5), 0.34 * halo * halo * (0.35 + 0.65 * tone));
        }
      } else if (dir[2] > -0.05) {
        const b = rift.branchAt(dir);
        if (b) {
          const k = hash3(dir[0] * 31.7, dir[1] * 27.1, dir[2] * 29.3);
          col = mixc(col, mixc(p.cyan, p.violet, clamp01(0.25 + 0.5 * b.u + 0.25 * k)), 0.25 + 0.62 * b.k);
        }
      }
      return jitterCol(col, hash3(cen[0] * 7.1, cen[1] * 6.3, cen[2] * 8.7), 0.05);
    },
  });

  // — fissure ribbon overlay (hugs the displaced trench, bright layered core) —
  const NRB = lod ? 26 : 56;
  const ribPts = [];
  for (let i = 0; i < NRB; i += 1) {
    const t = i / (NRB - 1);
    const f = t * (rift.pts.length - 1); const i0 = Math.floor(f); const i1 = Math.min(rift.pts.length - 1, i0 + 1); const ft = f - i0;
    const dir = slerpDir(rift.pts[i0].dir, rift.pts[i1].dir, ft);
    const w = lerp(rift.pts[i0].w, rift.pts[i1].w, ft) * R0 * 0.72;
    let ac = vsub(rift.pts[i0].ac, vmul(dir, vdot(rift.pts[i0].ac, dir))); ac = vnorm(ac);
    ribPts.push({ dir, w, ac, rs: radiusAt(dir) });
  }
  const rowOff = [-1, -0.52, 0, 0.52, 1];
  const rowCol = [p.violetDeep, p.violet, p.cyanHot, p.violet, p.violetDeep];
  const coreOff = [-0.58, 0, 0.58];
  const posAt = (s, ro, lift) => vmul(moveOnSphere(s.dir, s.ac, (ro * s.w) / s.rs), s.rs + lift);
  for (let i = 0; i + 1 < NRB; i += 1) {
    const A = ribPts[i], B = ribPts[i + 1];
    const lift = (o) => 0.10 + 0.15 * (1 - Math.abs(o));
    for (let r = 0; r < rowOff.length - 1; r += 1) {
      const o0 = rowOff[r], o1 = rowOff[r + 1];
      const a0 = posAt(A, o0, lift(o0)), a1 = posAt(A, o1, lift(o1)), b0 = posAt(B, o0, lift(o0)), b1 = posAt(B, o1, lift(o1));
      const k = hash3(i * 3.7, r * 2.1, 5.3);
      const c0 = jitterCol(rowCol[r], k, 0.06), c1 = jitterCol(rowCol[r + 1], k, 0.06);
      const mid = vmul(vnorm(vadd(A.dir, B.dir)), (A.rs + B.rs) * 0.5 + 0.6);
      quadOut(vcol, a0, a1, b1, b0, [c0, c1, c1, c0], mid);
    }
    // glow mesh: hot zigzag core ribbon (emissive) — front + back faces
    const zzA = 0.2 * Math.sin(i * 1.9 + 0.6), zzB = 0.2 * Math.sin((i + 1) * 1.9 + 0.6);
    for (let r = 0; r < coreOff.length - 1; r += 1) {
      const o0 = clamp(coreOff[r] + zzA, -0.9, 0.9), o1 = clamp(coreOff[r + 1] + zzA, -0.9, 0.9);
      const p0 = clamp(coreOff[r] + zzB, -0.9, 0.9), p1 = clamp(coreOff[r + 1] + zzB, -0.9, 0.9);
      const lf = (o) => 0.31 + 0.07 * (1 - Math.min(1, Math.abs(o) / 0.6));
      const a0 = posAt(A, o0, lf(o0)), a1 = posAt(A, o1, lf(o1)), b0 = posAt(B, p0, lf(p0)), b1 = posAt(B, p1, lf(p1));
      const c = r === 0 ? mixc(p.cyanHot, p.cyan, 0.3) : p.cyanHot;
      const mid = vmul(vnorm(vadd(A.dir, B.dir)), (A.rs + B.rs) * 0.5 + 0.85);
      quadOut(glow, a0, a1, b1, b0, [c, c, c, c], mid);
      quadOut(glow, a0, a1, b1, b0, scalec(c, 0.85), vmul(mid, -1));
    }
  }

  // — lip teeth (angular rock shards biting out of the fissure rim) —
  if (!lod) {
    for (let k = 0; k < 13; k += 1) {
      const t = 0.1 + 0.8 * ((k + 0.5) / 13);
      const idx = Math.min(rift.pts.length - 1, Math.round(t * (rift.pts.length - 1)));
      const s = rift.pts[idx];
      for (const sgn of [-1, 1]) {
        if (hash3(k * 2.3, sgn, 1.1) < 0.18) continue;
        const off = (1.34 + 0.26 * hash3(k, sgn, 2.2)) * s.w;
        const cdir = moveOnSphere(s.dir, sgn > 0 ? s.ac : vmul(s.ac, -1), off);
        const rAt = radiusAt(cdir);
        const at = vmul(cdir, rAt - 0.06);
        const dirOut = vnorm(vadd(vmul(cdir, 0.55), vmul(sgn > 0 ? s.ac : vmul(s.ac, -1), 0.85)));
        const len = 0.34 + 0.5 * hash3(k, sgn, 3.3);
        const r = 0.15 + 0.13 * hash3(k, sgn, 4.4);
        addShard(vcol, { at, dir: vnorm(vadd(dirOut, [0, 0, 0.45])), len, r, sides: 4, colors: [p.violetDeep, p.mid, p.rimHi], seed: k * 2 + (sgn > 0 ? 1 : 2), flat: 0.3, tips: 0.2 });
      }
    }
  }

  // — broken shard fragments drifting near the crack (rock chunks + crystals) —
  const shardDefs = lod
    ? [[0.22, 0.7, 1.25, 0.62, 1.45, 0.34], [0.55, -0.8, 1.5, 0.72, 1.7, 0.4], [0.8, 0.6, 1.05, 0.5, 1.1, 0.3]]
    : [[0.14, 0.55, 0.9, 0.5, 1.15, 0.28], [0.2, -0.35, 1.35, 0.62, 1.4, 0.34], [0.31, 0.85, 1.7, 0.7, 1.65, 0.38],
      [0.4, -0.95, 1.15, 0.56, 1.25, 0.3], [0.5, 0.45, 1.75, 0.78, 1.85, 0.42], [0.6, -0.6, 1.0, 0.6, 1.35, 0.36],
      [0.7, 0.75, 1.5, 0.66, 1.5, 0.34], [0.83, -0.4, 0.95, 0.46, 1.05, 0.26]];
  for (let k = 0; k < shardDefs.length; k += 1) {
    const [t, lat, radOff, size, len, rr] = shardDefs[k];
    const f = t * (rift.pts.length - 1); const i0 = Math.floor(f); const i1 = Math.min(rift.pts.length - 1, i0 + 1);
    const dir = slerpDir(rift.pts[i0].dir, rift.pts[i1].dir, f - i0);
    let ac = vsub(rift.pts[i0].ac, vmul(dir, vdot(rift.pts[i0].ac, dir))); ac = vnorm(ac);
    const cd = moveOnSphere(dir, ac, lat * 0.22);
    const at = vmul(cd, radiusAt(cd) + radOff);
    const d = vnorm(vadd(vmul(cd, 0.7), [0.25 * (hash3(k, 1, 1) - 0.5), 0.3 * (hash3(k, 2, 1) - 0.5), 0.35]));
    addShard(vcol, {
      at, dir: d, len, r: rr, sides: 5, flat: 0.42, seed: 40 + k, tips: 0.14,
      colorFn: (i, top) => {
        const h = hash3(k * 3.1, i * 2.7, top ? 5 : 9);
        if (top) return h < 0.3 ? p.rimHi : h < 0.66 ? p.lit : h < 0.86 ? p.mid : p.cyan;
        return h < 0.3 ? p.violet : h < 0.65 ? p.deep : p.shade;
      },
    });
  }
  // crystal shards pulled out along the crack (cyan + violet)
  const crystals = lod
    ? [[0.28, 0.3, 0.95, 0.05, 0.36], [0.66, -0.25, 0.9, -0.08, 0.34]]
    : [[0.18, 0.22, 0.8, 1], [0.26, -0.5, 1.05, 0], [0.36, 0.6, 1.35, 1], [0.46, -0.2, 1.2, 0], [0.56, 0.42, 1.45, 1], [0.74, -0.5, 1.0, 0], [0.86, 0.3, 0.75, 1]];
  for (let k = 0; k < crystals.length; k += 1) {
    const [t, lat, radOff, violet] = crystals[k];
    const f = t * (rift.pts.length - 1); const i0 = Math.floor(f); const i1 = Math.min(rift.pts.length - 1, i0 + 1);
    const dir = slerpDir(rift.pts[i0].dir, rift.pts[i1].dir, f - i0);
    let ac = vsub(rift.pts[i0].ac, vmul(dir, vdot(rift.pts[i0].ac, dir))); ac = vnorm(ac);
    const cd = moveOnSphere(dir, ac, lat * 0.24);
    const at = vmul(cd, radiusAt(cd) + radOff * 0.9);
    const outDir = vnorm(vadd(vadd(vmul(cd, 0.7), vmul(ac, lat * 0.9)), [0.2, 0.28, 0.25]));
    const pal = violet ? p.crystalViolet : p.crystalCyan;
    addGem(vcol, { at, dir: outDir, len: 0.95 + 0.5 * hash3(k, 3, 4), r: 0.24 + 0.1 * hash3(k, 5, 6), sides: 5, palette: pal, phase: k * 0.7, twist: 0.3 });
    if (!lod && k % 2 === 0) addGem(vcol, { at: vadd(at, [0.05, -0.12, 0.02]), dir: vnorm(vadd(outDir, [0.4, -0.5, 0.1])), len: 0.45, r: 0.13, sides: 4, palette: pal, phase: k + 0.4, twist: 0.2 });
  }

  // — halo glint ring (broken ring of faceted shards, tilted about Z) —
  const HB = eulerBasis([-26, 0, -22]);
  const haloSlots = lod ? 13 : 40;
  for (let k = 0; k < haloSlots; k += 1) {
    const a0 = (k + 0.5) / haloSlots * Math.PI * 2;
    const hk = hash3(k * 3.17, 1.3, 7.7);
    if (hk < 0.24) continue; // gaps
    const Rh = 6.28 + (hash3(k, 2.1, 4.4) - 0.5) * 0.75;
    // ring plane: XY local → tilted basis (x, y, small z)
    const lx = Math.cos(a0) * Rh, ly = Math.sin(a0) * Rh, lz = (hash3(k, 9.1, 2.2) - 0.5) * 0.5;
    const at = applyBasis(HB, [lx, ly, lz]);
    // tangent direction around the ring
    const tang = applyBasis(HB, [-Math.sin(a0), Math.cos(a0), (hash3(k, 4.2, 8.8) - 0.5) * 0.5]);
    const isCyan = Math.sin(a0) < -0.2 && Math.cos(a0) < 0.3;
    const pal = isCyan
      ? [p.haloD, p.haloC, p.haloA, hex('#ffffff')]
      : [p.haloD, p.haloB, p.haloA, hex('#ffffff')];
    const len = (0.42 + 0.62 * hash3(k, 6.1, 3.3)) * (lod ? 1.35 : 1);
    addGem(vcol, { at, dir: vnorm(vadd(tang, vmul(vnorm(at), (hash3(k, 7, 7) - 0.5) * 0.4))), len, r: len * (0.2 + 0.12 * hash3(k, 8, 1)), sides: lod ? 4 : 4, palette: pal, phase: k * 0.9, shoulder: 0.5, twist: 0.35 });
    if (!lod && hk > 0.62) {
      // tiny companion sparkle
      const at2 = vadd(at, applyBasis(HB, [0.35 * Math.cos(a0 + 0.12), 0.35 * Math.sin(a0 + 0.12), 0.25]));
      addGem(vcol, { at: at2, dir: tang, len: 0.3, r: 0.1, sides: 4, palette: pal, phase: k, twist: 0.4 });
    }
  }

  // — glowing motes drifting out of the fissure (emissive) —
  const motes = lod ? 4 : 12;
  for (let k = 0; k < motes; k += 1) {
    const t = 0.16 + 0.68 * ((k + 0.5) / motes);
    const f = t * (rift.pts.length - 1); const i0 = Math.floor(f); const i1 = Math.min(rift.pts.length - 1, i0 + 1);
    const dir = slerpDir(rift.pts[i0].dir, rift.pts[i1].dir, f - i0);
    let ac = vsub(rift.pts[i0].ac, vmul(dir, vdot(rift.pts[i0].ac, dir))); ac = vnorm(ac);
    const cd = moveOnSphere(dir, ac, (hash3(k, 1.7, 2.3) - 0.5) * 0.24);
    const at = vmul(cd, radiusAt(cd) + 0.55 + 0.95 * hash3(k, 4.4, 6.1));
    const sz = 0.1 + 0.11 * hash3(k, 5.5, 3.2);
    addGem(glow, { at, dir: vnorm(vadd(cd, [0.3, 0.2, 0.5])), len: sz * 2.6, r: sz, sides: 4, palette: [p.cyan, p.cyan, p.cyanHot, p.cyanHot], twist: 0.3 });
  }

  return { vcol, glow };
}

// ════════════════════════════════════════════════════════════════════════════════════════════════
// 2. MOON_ECLIPSE — dark moon disc, blazing corona, diamond-ring flares, orbiting embers
// ════════════════════════════════════════════════════════════════════════════════════════════════
const PAL_ECL = P({
  discDeep: '#0a0712', discShade: '#130e20', discMid: '#241a36', discHi: '#48345e', discWarm: '#8a4434',
  rimHot: '#ffd08a', rimEmber: '#ff9a52', rimCoral: '#d9603e',
  goldHot: '#fff6cc', gold: '#ffd070', amber: '#ffa040', ember: '#f0643e', coral: '#c8443a', rose: '#8e2f4a',
  glowHot: '#fff0c0', emberGlow: '#ff9a4a',
  shard: ['#2c1428', '#8a3a30', '#ee8642', '#ffc680'],
  discCraters: ['#ffb060'],
});
const ECL = { RD: 4.0, SEG: 48, FLARE_ANG: -38 };

export function buildMoonEclipse(lod) {
  const p = PAL_ECL; const RD = ECL.RD;
  const vcol = new ColourMesh(); const glow = new ColourMesh();
  const flareDir = [Math.cos(ECL.FLARE_ANG * DEG), Math.sin(ECL.FLARE_ANG * DEG), 0.0];
  const windDir = vnorm([-0.82, 0.5, 0.0]); // long-ray side (upper-left)

  // craters on the disc (planar coordinates, unit disc radius)
  const craters = [
    { x: 0.42, y: -0.18, r: 0.26, d: 0.42, rim: 0.34 }, { x: 0.62, y: -0.42, r: 0.17, d: 0.3, rim: 0.26 },
    { x: 0.1, y: 0.42, r: 0.24, d: 0.38, rim: 0.3 }, { x: -0.42, y: 0.26, r: 0.28, d: 0.42, rim: 0.32 },
    { x: -0.3, y: -0.48, r: 0.2, d: 0.32, rim: 0.26 }, { x: 0.3, y: 0.62, r: 0.13, d: 0.26, rim: 0.2 },
    { x: 0.72, y: 0.14, r: 0.14, d: 0.28, rim: 0.22 }, { x: -0.68, y: -0.12, r: 0.16, d: 0.3, rim: 0.24 },
    { x: 0.02, y: -0.3, r: 0.15, d: 0.26, rim: 0.2 }, { x: -0.12, y: 0.02, r: 0.1, d: 0.2, rim: 0.16 },
  ];
  const maria = [{ x: 0.18, y: 0.1, r: 0.5, k: 0.8 }, { x: -0.52, y: 0.44, r: 0.36, k: 0.7 }, { x: 0.46, y: -0.5, r: 0.36, k: 0.7 }, { x: -0.2, y: -0.56, r: 0.3, k: 0.6 }];

  // relief field on the planar disc (metres along +Z)
  const relief = (ux, uy) => {
    let disp = 0.05 * Math.sin(ux * 5.3 + 0.6) * Math.cos(uy * 4.7 + 1.2) + 0.035 * Math.sin((ux + uy) * 8.1 + 2.0);
    let bowl = 0, rim = 0;
    for (const c of craters) {
      const dx = ux - c.x, dy = uy - c.y; const dd = Math.hypot(dx, dy) / c.r;
      if (dd > 1.45) continue;
      if (dd < 1) { disp -= c.d * Math.pow(1 - dd * dd, 0.7); if (dd < 0.3) disp += c.d * 0.55 * (1 - dd / 0.3); bowl = Math.max(bowl, 1 - dd * 0.7); }
      else { const rr = Math.exp(-Math.pow((dd - 1.1) / 0.14, 2)); disp += c.rim * rr; rim = Math.max(rim, rr); }
    }
    return { disp, rim, bowl };
  };

  // — disc cap (front dome + back dome + chamfered rim) —
  const capBuild = (front) => {
    const Rc = front ? 6.6 : 9.5;
    const rd = RD * (front ? 0.985 : 0.96);
    const phiMax = Math.asin(rd / Rc);
    const apexZ = front ? 0.62 : -0.42;
    const cz = apexZ - Rc;
    const NR = lod ? 5 : 11; const SEG = lod ? 20 : ECL.SEG;
    const rows = [];
    for (let j = 0; j <= NR; j += 1) {
      const ph = (j / NR) * phiMax; const sp = Math.sin(ph), cp = Math.cos(ph);
      const row = [];
      for (let i = 0; i < SEG; i += 1) {
        const th = (i / SEG) * Math.PI * 2;
        const dx = sp * Math.cos(th), dy = sp * Math.sin(th);
        const ux = (Rc * dx) / RD, uy = (Rc * dy) / RD;
        const rel = relief(ux, uy);
        const rr = Rc + (front ? rel.disp : -rel.disp * 0.35);
        row.push({ p: [dx * rr, dy * rr, cz + cp * rr], ux, uy, rel, th });
      }
      rows.push(row);
    }
    const colOf = (ux, uy, rel, th) => {
      const rad = Math.hypot(ux, uy);
      const limb = smooth(0.45, 1.0, rad);
      // dark aubergine body, relief highlights
      let c = mixc(p.discDeep, p.discShade, clamp01(0.5 + 0.5 * Math.sin(ux * 4 + uy * 3)));
      let mw = 0; for (const m of maria) { const d = Math.hypot(ux - m.x, uy - m.y) / m.r; if (d < 1) mw = Math.max(mw, m.k * Math.sqrt(1 - d * d)); }
      c = mixc(c, p.discDeep, mw * 0.5);
      // warm corona bounce on the limb facing the diamond-ring side
      const sideW = Math.pow(clamp01(0.5 + 0.5 * (ux * flareDir[0] + uy * flareDir[1])), 1.6);
      if (rel.rim > 0.05) c = mixc(c, sideW > 0.35 ? p.discHi : p.discMid, rel.rim * 0.85);
      if (rel.bowl > 0.05) c = mixc(c, p.discDeep, rel.bowl * 0.6);
      const warm = limb * (0.22 + 0.78 * sideW);
      if (front) {
        c = mixc(c, p.discMid, limb * 0.4);
        c = mixc(c, rel.rim > 0.05 ? p.rimEmber : p.discWarm, warm * (0.62 + 0.38 * rel.rim));
        if (rel.rim > 0.22 && sideW > 0.25) c = mixc(c, p.rimHot, rel.rim * warm * 0.95);
        if (rel.rim > 0.2 && limb > 0.35) c = mixc(c, p.discShade, 0.25);
      } else {
        c = mixc(c, p.discShade, limb * 0.3);
        c = mixc(c, p.rimCoral, limb * 0.28);
      }
      return jitterCol(c, hash3(ux * 17.3, uy * 13.7, th * 3.1), 0.07);
    };
    for (let j = 0; j < NR; j += 1) for (let i = 0; i < SEG; i += 1) {
      const i2 = (i + 1) % SEG;
      const A = rows[j][i], B = rows[j][i2], C = rows[j + 1][i2], D = rows[j + 1][i];
      const out = front ? 1 : -1;
      const tri = (a, b, c) => {
        const cr = vcross(vsub(b.p, a.p), vsub(c.p, a.p));
        if (vlen(cr) < 1e-10) return;
        const nz = vnorm(cr)[2] * out;
        const cA = colOf(a.ux, a.uy, a.rel, a.th);
        const cB = colOf(b.ux, b.uy, b.rel, b.th);
        const cC = colOf(c.ux, c.uy, c.rel, c.th);
        if (nz >= 0) vcol.tri(a.p, b.p, c.p, [cA, cB, cC]); else vcol.tri(a.p, c.p, b.p, [cA, cC, cB]);
      };
      tri(A, B, C);
      tri(A, C, D);
    }
    return rows[NR];
  };
  const rimF = capBuild(true);
  const rimB = capBuild(false);
  // chamfered rim band (2 rows) with a warm limb arc
  {
    const SEG = rimF.length;
    const midRow = rimF.map((q, i) => {
      const th = (i / SEG) * Math.PI * 2;
      const ux = Math.cos(th) * 1.018, uy = Math.sin(th) * 1.018;
      return { p: [ux * RD, uy * RD, -0.02 + 0.06 * Math.sin(th * 3 + 0.5)], ux, uy };
    });
    const bandCol = (ux, uy) => {
      const sideW = Math.pow(clamp01(0.5 + 0.5 * (ux * flareDir[0] + uy * flareDir[1])), 2.2);
      const c0 = mixc(p.discShade, p.discMid, 0.35);
      let c = mixc(c0, p.rimEmber, clamp01(sideW * 1.1));
      if (sideW > 0.72) c = mixc(c, p.rimHot, clamp01((sideW - 0.72) / 0.28));
      return jitterCol(c, hash3(ux * 21, uy * 19, 3.3), 0.05);
    };
    for (let i = 0; i < SEG; i += 1) {
      const i2 = (i + 1) % SEG;
      const A = rimF[i].p, B = rimF[i2].p, C = midRow[i2].p, D = midRow[i].p;
      const cA = bandCol(rimF[i].ux, rimF[i].uy), cB = bandCol(rimF[i2].ux, rimF[i2].uy);
      const cM = bandCol(midRow[i].ux, midRow[i].uy), cM2 = bandCol(midRow[i2].ux, midRow[i2].uy);
      const outMid = vnorm(vadd(rimF[i].p, midRow[i].p)); outMid[2] = 0.35;
      quadOut(vcol, A, B, C, D, [cA, cB, cM2, cM], outMid); // outer chamfer band
      const E = rimB[i2].p, F = rimB[i].p;
      const cB2 = scalec(mixc(p.discShade, p.rimCoral, 0.22), 1.0);
      const outBack = vnorm(vadd([D[0], D[1], D[2] - 0.6], [F[0], F[1], F[2] - 0.6])); outBack[2] = -0.5;
      quadOut(vcol, D, C, E, F, [cM, cM2, cB2, cB2], outBack); // back chamfer
    }
  }

  // — emissive inner corona ring (glow): a thin hot rim line just outside the limb —
  {
    const SEG = lod ? 28 : 64; const zA = -0.46, zB = -0.2;
    const rIn = RD * 1.005, rOut = RD * 1.085;
    const rowA = (a, rr, z) => [Math.cos(a) * rr, Math.sin(a) * rr, z];
    for (let i = 0; i < SEG; i += 1) {
      const a0 = (i / SEG) * Math.PI * 2, a1 = ((i + 1) / SEG) * Math.PI * 2;
      const wob = (a) => rOut * (1 + 0.05 * Math.sin(a * 7 + 0.4) + 0.03 * Math.sin(a * 13 + 1.4));
      const p0 = rowA(a0, rIn, zA), p1 = rowA(a1, rIn, zA), p2 = rowA(a1, wob(a1), zB), p3 = rowA(a0, wob(a0), zB);
      glow.quad(p0, p1, p2, p3, p.amber);
      glow.quad(p0, p3, p2, p1, scalec(p.gold, 0.8));
    }
  }
  // — vcol inner corona collar (gold → ember faceted ring under the rays) —
  {
    const SEG = lod ? 24 : 56; const r0 = RD * 1.07, r1 = RD * 1.25;
    for (let i = 0; i < SEG; i += 1) {
      const a0 = (i / SEG) * Math.PI * 2, a1 = ((i + 1) / SEG) * Math.PI * 2;
      const jag = (a, k) => r1 * (1 + 0.1 * Math.sin(a * 9 + k) + 0.06 * Math.sin(a * 17 + 2.1 + k));
      const P = (a, rr, z) => [Math.cos(a) * rr, Math.sin(a) * rr, z];
      const q = [P(a0, r0, -0.34), P(a1, r0, -0.34), P(a1, jag(a1, 0.5), -0.1), P(a0, jag(a0, 0.5), -0.1)];
      const k = hash3(i * 2.3, 1.1, 4.4);
      quadOut(vcol, q[0], q[1], q[2], q[3], [jitterCol(p.amber, k, 0.06), jitterCol(p.amber, k, 0.06), jitterCol(p.ember, k, 0.08), jitterCol(p.ember, k, 0.08)], [Math.cos((a0 + a1) / 2), Math.sin((a0 + a1) / 2), 0.5]);
      quadOut(vcol, q[0], q[1], q[2], q[3], [scalec(p.coral, 0.8), scalec(p.coral, 0.8), p.amber, p.amber], [Math.cos((a0 + a1) / 2) * 0.5, Math.sin((a0 + a1) / 2) * 0.5, -1]);
    }
  }

  // — vcol corona rays (back layer long, front layer short) —
  const buildRay = (mesh, { theta, r0, len, baseW, bend, z, c0, c1, c2, thick, nst = 4, tilt = 0 }) => {
    const pts = [], widths = [];
    for (let k = 0; k < nst; k += 1) {
      const u = k / (nst - 1);
      const rr = r0 + len * u;
      const a = theta + bend * u * u;
      const zz = z + Math.sin(u * Math.PI) * 0.12 * Math.sin(theta * 3.1 + 1) + tilt * u;
      pts.push([Math.cos(a) * rr, Math.sin(a) * rr, zz]);
      widths.push(baseW * (1 - u * 0.92) * (0.85 + 0.3 * Math.sin(u * 6 + theta * 5)));
    }
    widths[0] = baseW * 0.62; widths[nst - 1] = baseW * 0.05;
    addRibbon(mesh, {
      pts, widths, normal: [0, 0, 1], thickness: thick,
      colorFn: (i, key) => {
        const u = (i + 0.5) / (nst - 1);
        const c = u < 0.5 ? mixc(c0, c1, u * 2) : mixc(c1, c2, (u - 0.5) * 2);
        return jitterCol(key === 'front' ? c : scalec(c, 0.66), hash3(theta * 7.1, i * 2.3, key === 'front' ? 1 : 2), 0.06);
      },
    });
  };
  {
    const raysBack = lod ? 16 : 40;
    for (let k = 0; k < raysBack; k += 1) {
      const a = (k / raysBack) * Math.PI * 2 + (hash3(k, 1.1, 2.2) - 0.5) * 0.11;
      const h1 = hash3(k * 2.3, 3.1, 5.2), h2 = hash3(k * 1.7, 4.4, 9.1);
      const wind = clamp01(0.5 + 0.5 * (Math.cos(a) * windDir[0] + Math.sin(a) * windDir[1]));
      const len = (1.15 + 1.25 * h1) * (0.78 + 0.72 * wind);
      buildRay(vcol, { theta: a, r0: RD * 1.0, len, baseW: 0.42 + 0.36 * h2, bend: (hash3(k, 7, 7) - 0.5) * 0.34, z: -0.42 + 0.1 * h1, c0: p.goldHot, c1: p.amber, c2: k % 3 === 0 ? p.coral : p.ember, thick: 0.2, nst: lod ? 3 : 4 });
    }
    const raysFront = lod ? 10 : 24;
    for (let k = 0; k < raysFront; k += 1) {
      const a = (k / raysFront) * Math.PI * 2 + 0.12 + (hash3(k, 8.1, 4.4) - 0.5) * 0.16;
      const h1 = hash3(k * 3.3, 3.1, 5.2), h2 = hash3(k * 1.9, 9.4, 2.1);
      const wind = clamp01(0.5 + 0.5 * (Math.cos(a) * windDir[0] + Math.sin(a) * windDir[1]));
      const len = (0.62 + 0.85 * h1) * (0.75 + 0.75 * wind);
      buildRay(vcol, { theta: a, r0: RD * 1.1, len, baseW: 0.34 + 0.24 * h2, bend: (hash3(k, 2, 7) - 0.5) * 0.24, z: 0.08 + 0.06 * h1, c0: p.goldHot, c1: p.gold, c2: p.amber, thick: 0.17, nst: lod ? 3 : 4 });
    }
  }

  // — Baily's beads: emissive blobs strung along the exposed limb arc —
  {
    const beads = lod ? 6 : 15;
    for (let k = 0; k < beads; k += 1) {
      const a = ECL.FLARE_ANG * DEG + (k / (beads - 1) - 0.5) * 4.4 + (hash3(k, 3, 3) - 0.5) * 0.1;
      const rr = RD * (1.012 + 0.02 * hash3(k, 4, 4));
      const sz = 0.11 + 0.26 * Math.pow(hash3(k, 6, 1), 2.2) * (1 - Math.abs(k / (beads - 1) - 0.5) * 1.2);
      addBlob(glow, { center: [Math.cos(a) * rr, Math.sin(a) * rr, 0.02], radii: [sz * 1.3, sz, sz * 0.8], seg: 5, rings: 3, color: p.glowHot, rot: [0, 0, a / DEG] });
    }
  }

  // — diamond-ring flares (glow): big at FLARE_ANG + two small ones —
  {
    const fa = ECL.FLARE_ANG * DEG;
    const fc = [Math.cos(fa) * RD * 1.06, Math.sin(fa) * RD * 1.06, 0.1];
    addStar(glow, { center: fc, normal: [0, 0, 1], rx: 1, ry: 1, long: lod ? 2.0 : 2.55, short: 0.62, points: 4, rot: 16, thick: 0.26, colorHot: hex('#ffffff'), colorMid: p.goldHot, colorTip: p.gold, colorBack: p.amber });
    addStar(glow, { center: fc, normal: [0, 0, 1], rx: 1.75, ry: 0.5, long: 1.9, short: 0.3, points: 4, rot: 16, thick: 0.12, colorHot: p.goldHot, colorMid: p.gold, colorTip: p.goldHot, colorBack: p.amber });
    if (!lod) {
      for (const [a, rr, lg] of [[150, 4.12, 1.15], [96, 4.15, 0.9], [-88, 4.15, 0.95]]) {
        addStar(glow, { center: [Math.cos(a * DEG) * rr, Math.sin(a * DEG) * rr, -0.12], normal: [0, 0, 1], long: lg, short: lg * 0.24, points: 4, rot: a + 14, thick: 0.12, colorHot: p.goldHot, colorMid: p.gold, colorTip: p.amber, colorBack: p.ember });
      }
    }
  }

  // — orbiting ember shards (vcol rocks + a few glow embers) —
  {
    const E = eulerBasis([0, 0, 15]);
    const nSh = lod ? 5 : 10;
    for (let k = 0; k < nSh; k += 1) {
      const a = (k / nSh) * Math.PI * 2 + 0.22;
      const lx = Math.cos(a) * 6.15, ly = Math.sin(a) * 2.25 + 0.1;
      const z = 0.95 * Math.sin(a * 1.6 + 0.4) + 0.25;
      const at = applyBasis(E, [lx, ly, 0]); at[2] = z;
      const sz = 0.34 + 0.32 * hash3(k, 5.1, 2.2);
      const dir = vnorm([-Math.sin(a) * 0.7, Math.cos(a) * 0.7, 0.3 * (hash3(k, 3, 3) - 0.5)]);
      if (k % 4 === 2) {
        // molten ember core (emissive)
        addShard(glow, { at, dir, len: sz * 1.5, r: sz * 0.55, sides: 5, colors: [p.ember, p.amber, p.glowHot], seed: 80 + k, flat: 0.4 });
      } else {
        addShard(vcol, {
          at, dir, len: sz * 1.9, r: sz * 0.72, sides: lod ? 4 : 5, colors: p.shard, seed: 60 + k, flat: 0.42,
          colorFn: (i, top) => {
            const h = hash3(k * 2.7, i * 1.9, top ? 3 : 4);
            return top ? (h < 0.3 ? p.shard[3] : h < 0.65 ? p.shard[2] : p.shard[1]) : (h < 0.35 ? p.ember : p.shard[0]);
          },
        });
      }
      if (!lod && k % 2 === 0) {
        const a2 = a + 0.24; const at2 = applyBasis(E, [Math.cos(a2) * 5.9, Math.sin(a2) * 2.05, 0]); at2[2] = z + 0.45;
        addGem(glow, { at: at2, dir: [0, 0, 1], len: 0.34, r: 0.12, sides: 4, palette: [p.ember, p.amber, p.goldHot, p.goldHot], twist: 0.4 });
      }
    }
  }

  return { vcol, glow };
}

// ════════════════════════════════════════════════════════════════════════════════════════════════
// 3. SKY_RIFT_TEAR — luminous jagged tear in the sky
// ════════════════════════════════════════════════════════════════════════════════════════════════
const PAL_TEAR = P({
  voidDeep: '#0d0824', voidMid: '#181142', voidEdge: '#2b1f7a',
  lipBright: '#8162ff', lipMid: '#4b34c8', lipDark: '#201676', lipRidge: '#6a4ef0', lipTip: '#3d2ea4',
  rimViolet: '#5c40e4', rimIndigo: '#171046',
  coreHot: '#f4ffff', coreCyan: '#7feaff', coreViolet: '#a57cff', coreEdge: '#6a48e8',
  cyan: '#8ff0ff', violet: '#9a7cff', indigo: '#4a38c0',
  shard: ['#1a1350', '#3b2c9c', '#6d50e8', '#9a82ff'], crystalCyan: ['#1f4f80', '#3b86c2', '#7fd0f5', '#e8fbff'],
  crystalViolet: ['#3a2470', '#5f3fb0', '#9a76e0', '#e6d8ff'], white: '#ffffff',
});

export function buildRiftTear(lod) {
  const p = PAL_TEAR; const vcol = new ColourMesh(); const glow = new ColourMesh();
  const TILT = -24; const Lh = 7.4;
  const Z0 = -0.72; // recentre the tear on the pivot (lips flare toward +Z)
  const L = (s, w, z = 0) => { const [x, y] = rot2(s, w, TILT); return [x, y, z + Z0]; };
  const LV = (s, w, z = 0) => { const [x, y] = rot2(s, w, TILT); return [x, y, z]; };
  const hwAt = (s) => {
    const u = clamp(s / Lh, -1, 1);
    const env = Math.pow(Math.max(0, 1 - u * u), 0.72);
    if (env <= 0) return 0.03;
    const base = 1.72 * env * (0.78 + 0.24 * Math.abs(Math.sin(s * 1.07 + 0.5)) + 0.1 * Math.sin(s * 2.3 + 1.1));
    const bulge = 0.28 * Math.exp(-Math.pow((s - 2.9) / 1.4, 2));
    return Math.max(0.04, base + bulge);
  };
  const NS = lod ? 15 : 34;
  const S = Array.from({ length: NS }, (_, i) => -Lh + (i / (NS - 1)) * 2 * Lh);
  const hwS = S.map(hwAt);
  // emit a grid of rows[r][i] (R rows x NS stations) facing +Z with optional dim back faces
  const stripAcross = (mesh, rows, colFn, bothSides = false) => {
    for (let r = 0; r + 1 < rows.length; r += 1) for (let i = 0; i + 1 < NS; i += 1) {
      const a = rows[r][i], b = rows[r][i + 1], c = rows[r + 1][i + 1], d = rows[r + 1][i];
      const cs = [colFn(r, i), colFn(r, i + 1), colFn(r + 1, i + 1), colFn(r + 1, i)];
      quadOut(mesh, a, b, c, d, cs, [0, 0, 1]);
      if (bothSides) quadOut(mesh, a, b, c, d, cs.map((c2) => scalec(c2, 0.52)), [0, 0, -1]);
    }
  };
  const H = (i) => hash3(i * 1.93, 3.7, 9.1);

  // 1. back lid (deep indigo void seen from behind) + void rim frame
  stripAcross(vcol, [-1, -0.35, 0.35, 1].map((f) => S.map((s, i) => L(s, f * hwS[i] * 0.985, -0.42 + 0.05 * Math.abs(f)))), (r, i) => { const k = H(i + r * 31); return jitterCol(mixc(p.voidDeep, p.voidMid, 0.25 + 0.55 * Math.abs(r - 1.5) / 1.5 * k + 0.2 * k), k, 0.08); }, true);
  stripAcross(vcol, [[-1], [-0.74], [0.74], [1]].map(([f]) => S.map((s, i) => L(s, f * hwS[i], -0.16 + 0.06 * Math.abs(f)))), (r, i) => { const k = H(i + r * 57); return r === 0 || r === 2 ? mixc(p.rimIndigo, p.rimViolet, 0.25 + 0.5 * k) : jitterCol(p.rimViolet, k, 0.1); }, true);

  // 2. bright interior lens (violet edge → cyan → white-hot centre)
  {
    const fr = [-1, -0.72, -0.42, -0.14, 0.14, 0.42, 0.72, 1];
    const rows = fr.map((f) => S.map((s, i) => L(s, f * hwS[i] * 0.82, 0.08 + 0.3 * (1 - f * f) + 0.05 * Math.sin(s * 2.3 + f * 2.5))));
    const mids = [-0.86, -0.57, -0.28, 0, 0.28, 0.57, 0.86];
    stripAcross(vcol, rows, (r, i) => {
      const k = H(i * 1.3 + r * 17); const af = Math.abs(mids[r]); const fl = Math.sin(S[i] * 1.9 + r * 1.4 + 0.6) * 0.5 + 0.5;
      let c;
      if (af < 0.15) c = mixc(p.coreHot, p.coreCyan, 0.22 + 0.38 * fl);
      else if (af < 0.45) c = mixc(p.coreCyan, p.coreViolet, 0.32 + 0.22 * fl);
      else if (af < 0.72) c = mixc(p.coreViolet, p.coreEdge, 0.25 + 0.35 * k);
      else c = mixc(p.coreEdge, p.rimViolet, 0.35 + 0.4 * k);
      return jitterCol(c, k, 0.06);
    });
  }
  // 3. emissive hot core ribbon (zigzag lightning seam)
  {
    const fr = [-0.36, -0.13, 0.13, 0.36];
    const zz = S.map((s) => 0.3 * Math.sin(s * 1.35 + 0.6) + 0.12 * Math.sin(s * 3.1));
    const rows = fr.map((f) => S.map((s, i) => L(s, f * hwS[i] + zz[i] * hwS[i], 0.47 + 0.06 * (1 - Math.abs(f) / 0.36))));
    stripAcross(glow, rows, (r, i) => { const k = H(i + r * 13); return r === 0 || r === 2 ? mixc(p.coreCyan, p.coreHot, 0.35 + 0.3 * k) : mixc(p.coreHot, p.white, 0.4 + 0.4 * k); }, true);
  }
  // 4. peeled-back torn lips (bright violet inner edge → deep indigo jagged outer tips), both sides
  for (const sg of [-1, 1]) {
    const r0 = S.map((s, i) => L(s, sg * hwS[i] * 0.97, 0.16));
    const r1 = S.map((s, i) => L(s + 0.12 * Math.sin(s * 1.1 + sg), sg * (hwS[i] + 0.5 + 0.14 * Math.sin(s * 1.3 + sg)), 0.96 + 0.22 * Math.sin(s * 0.9 + 1 + sg)));
    const r2 = S.map((s, i) => {
      const tooth = i % 2 === 0 ? 0.3 + 0.24 * H(i + (sg > 0 ? 50 : 0)) : 0;
      const wv = hwS[i] + 0.88 + 0.46 * Math.abs(Math.sin(s * 1.9 + 0.7 + sg * 0.6)) + 0.2 * Math.sin(s * 4.1) + tooth;
      return L(s + 0.2 * Math.sin(s * 2.3 + i * 0.4), sg * wv, 1.46 + 0.4 * Math.sin(s * 1.1 + sg * 2) + 0.3 * Math.abs(Math.sin(s * 2.7 + sg)) + tooth * 0.5);
    });
    if (!lod) {
      stripAcross(vcol, [r0, r1, r2], (r, i) => {
        const k = H(i * 2.1 + r * 29 + (sg > 0 ? 7 : 0));
        return r === 0 ? jitterCol(mixc(p.lipBright, p.lipRidge, 0.3 + 0.5 * k), k, 0.07) : r === 1 ? jitterCol(mixc(p.lipMid, p.lipDark, 0.2 + 0.6 * k + 0.25 * (i % 2)), k, 0.08) : jitterCol(mixc(p.lipTip, p.lipDark, 0.4 + 0.5 * k), k, 0.08);
      }, true);
    } else {
      stripAcross(vcol, [r0, r1, r2], (r, i) => (r === 0 ? p.lipBright : r === 1 ? mixc(p.lipMid, p.lipDark, 0.5) : p.lipTip), true);
    }
  }
  // 5. branching cracks radiating out of the slit (3 emissive + 4 vcol)
  {
    const defs = lod
      ? [[-1.0, 1, 3.9, 1.2, 3, 1], [2.2, 1, 3.7, 1.1, 5, 1]]
      : [[-4.6, 1, 2.7, 0.9, 1, 1], [-2.8, -1, 3.3, -1.1, 2, 0], [-1.0, 1, 3.9, 1.2, 3, 1], [0.5, -1, 3.5, -1.0, 4, 0], [2.2, 1, 3.7, 1.1, 5, 1], [3.9, -1, 2.9, -0.8, 6, 0], [5.4, 1, 1.9, 0.6, 7, 0], [-5.8, -1, 1.6, 0.5, 8, 0]];
    for (const [s0, sg, len, drift, seed, isGlow] of defs) {
      const nst = lod ? 5 : 9; const pts = []; const ws = [];
      const wBase = hwAt(s0) * 0.98;
      for (let k = 0; k < nst; k += 1) {
        const u = k / (nst - 1);
        const s = s0 + drift * len * u * 0.8 + 0.4 * Math.sin(u * 7 + seed) * u * (1 - u) * 2;
        const w = sg * (wBase + len * u + 0.34 * Math.sin(u * 6.3 + seed * 1.3) * u);
        pts.push(L(s, w, 0.14 + 0.5 * u * Math.sin(u * 3.1 + seed)));
        ws.push(0.46 * Math.pow(1 - u, 0.75) + 0.03);
      }
      const mesh = isGlow ? glow : vcol;
      addRibbon(mesh, {
        pts, widths: ws, normal: [0, 0, 1], thickness: 0.14,
        colorFn: (i, key) => {
          const u = (i + 0.5) / (nst - 1); const k = H(i + seed * 11);
          let c;
          if (isGlow) c = u < 0.35 ? mixc(p.coreHot, p.coreCyan, u / 0.35) : mixc(p.coreCyan, p.violet, (u - 0.35) / 0.65);
          else c = u < 0.25 ? mixc(p.coreHot, p.cyan, u * 3) : u < 0.6 ? mixc(p.cyan, p.violet, (u - 0.25) / 0.35) : mixc(p.violet, p.indigo, (u - 0.6) / 0.4);
          return jitterCol(key === 'front' ? c : scalec(c, 0.7), k, 0.06);
        },
      });
    }
  }
  // 6. orbiting torn shards (rock-like sky plates + crystal slivers + emissive splinters)
  {
    const nSh = lod ? 5 : 16;
    for (let k = 0; k < nSh; k += 1) {
      const h = (q) => hash3(k * 2.7 + q, 4.1, 8.3 + q);
      const s0 = lerp(-6.5, 6.5, (k + 0.5) / nSh) + (h(1) - 0.5) * 1.4;
      const sg = k % 2 === 0 ? 1 : -1;
      const hw = hwAt(s0);
      const lat = 0.55 + 1.85 * h(2);
      const w = sg * (hw + lat + 0.4 * Math.sin(k * 2.1));
      const z = -0.55 + 2.3 * h(3);
      const at = L(s0 + 0.5 * (h(4) - 0.5), w, z);
      const dirL = [1, sg * (0.35 * (h(5) - 0.5)), 0.4 * (h(6) - 0.5)];
      const dir = vnorm([...rot2(dirL[0], dirL[1], TILT), dirL[2]]);
      const len = 0.62 + 0.95 * h(7);
      if (k % 5 === 0) {
        addGem(vcol, { at, dir, len: len * 1.15, r: len * 0.26, sides: 5, palette: k % 2 === 0 ? p.crystalCyan : p.crystalViolet, phase: k * 0.7, twist: 0.3 });
      } else if (k % 5 === 1) {
        addGem(glow, { at, dir, len: len * 0.95, r: len * 0.2, sides: 4, palette: [p.coreCyan, p.coreCyan, p.coreHot, p.white], phase: k * 0.4, twist: 0.35 });
      } else {
        addShard(vcol, {
          at, dir, len, r: len * (0.32 + 0.12 * h(8)), sides: lod ? 4 : 5, flat: 0.34, seed: 300 + k, tips: 0.08,
          colorFn: (i, top) => {
            const hh = hash3(k * 3.1 + i * 1.9, top ? 2 : 5, 7.3);
            if (top) return hh < 0.28 ? p.shard[3] : hh < 0.62 ? p.shard[2] : p.shard[1];
            return hh < 0.3 ? p.lipBright : hh < 0.65 ? p.shard[1] : p.shard[0];
          },
        });
      }
    }
  }
  // 7. energy ribbon arcs looping around the tear (3 emissive + 3 vcol)
  {
    const nArc = lod ? 2 : 6;
    for (let k = 0; k < nArc; k += 1) {
      const sg = k % 2 === 0 ? 1 : -1; const A = 0.5 + 0.55 * hash3(k * 3.3, 1.7, 5.9);
      const nst = lod ? 7 : 13; const pts = []; const ws = [];
      for (let i = 0; i < nst; i += 1) {
        const u = i / (nst - 1); const s = lerp(-Lh * 0.84, Lh * 0.84, u);
        const w = sg * (hwAt(s) + 0.35 + A * Math.pow(Math.sin(Math.PI * u), 0.9)) + 0.18 * Math.sin(u * 9 + k * 1.3);
        const z = 0.3 + 0.7 * Math.sin(Math.PI * u * 1.25 + k * 1.7);
        pts.push(L(s, w, z));
        ws.push(0.3 * Math.pow(Math.sin(Math.PI * u), 0.5) + 0.025);
      }
      const isGlow = k === 0 || k === 3;
      addRibbon(isGlow ? glow : vcol, {
        pts, widths: ws, normal: [0, 0, 1], thickness: 0.1,
        colorFn: (i, key) => {
          const u = (i + 0.5) / (nst - 1); const kk = H(i + k * 17);
          const mid = Math.sin(Math.PI * u);
          const c = isGlow ? mixc(p.coreCyan, p.coreHot, mid) : mixc(mixc(p.indigo, p.violet, mid), p.cyan, Math.pow(mid, 2.4) * 0.55);
          return jitterCol(key === 'front' ? c : scalec(c, 0.68), kk, 0.06);
        },
      });
    }
  }
  // 8. drifting motes / bright specks
  {
    const nM = lod ? 3 : 9;
    for (let k = 0; k < nM; k += 1) {
      const h = (q) => hash3(k * 3.9 + q, 6.1, 2.3 + q);
      const s = lerp(-6.0, 6.0, (k + 0.5) / nM); const sg = k % 2 === 0 ? 1 : -1;
      const w = sg * (hwAt(s) + 0.5 + 2.2 * h(1)); const z = 0.25 + 1.5 * h(2);
      const at = L(s, w, z); const len = 0.3 + 0.28 * h(3);
      const isGlow = k % 3 === 0;
      if (isGlow) addGem(glow, { at, dir: [0.3, 0.5, 1], len: len * 1.2, r: len * 0.32, sides: 4, palette: [p.coreCyan, p.coreCyan, p.coreHot, p.white], twist: 0.3 });
      else addGem(vcol, { at, dir: vnorm([...rot2(0.4, 0.4, TILT), 0.6]), len, r: len * 0.3, sides: 4, palette: k % 2 === 0 ? p.crystalCyan : p.crystalViolet, twist: 0.3 });
    }
  }
  return { vcol, glow };
}

// ════════════════════════════════════════════════════════════════════════════════════════════════
// 4. SKY_AURORA_ARC — faceted aurora curtain arch
// ════════════════════════════════════════════════════════════════════════════════════════════════
const PAL_AUR = P({
  mint: '#c8fff0', mintMid: '#5fe8dc', teal: '#2fb8c8', cyan: '#3fb8e8', sky: '#3f8fe8', blue: '#2f5fd0', indigo: '#4a3fd0',
  violet: '#7a5cff', violetHot: '#b48cff', magenta: '#c07ae8', deepViolet: '#3a2aa8', night: '#241a78', ink: '#161250',
  starGold: '#fff2cc', starWhite: '#ffffff', starCyan: '#c8f6ff',
});
const AUR_CURTAINS = [
  { z: 0.15, yOff: 0.0, h: 5.6, hAmp: 2.7, thMax: 60, th0: 0, th1: 0, thick: 0.5, cols: ['mint', 'mintMid', 'cyan', 'violetHot', 'deepViolet'] },
  { z: -1.25, yOff: 0.7, h: 6.7, hAmp: 2.1, thMax: 62, th0: 0, th1: 0, thick: 0.36, cols: ['cyan', 'sky', 'blue', 'indigo', 'night'] },
  { z: -2.55, yOff: 1.5, h: 5.6, hAmp: 1.7, thMax: 57, th0: 0, th1: 0, thick: 0.3, cols: ['violetHot', 'magenta', 'violet', 'indigo', 'night'] },
  { z: -3.65, yOff: 2.5, h: 4.8, hAmp: 1.4, thMax: 50, th0: 0, th1: 0, thick: 0.28, cols: ['mintMid', 'teal', 'sky', 'blue', 'ink'] },
  { z: 1.05, yOff: -0.5, h: 4.4, hAmp: 1.6, thMax: 58, th0: -58, th1: -14, thick: 0.34, cols: ['mint', 'mintMid', 'cyan', 'violetHot', 'deepViolet'] },
];

export function buildAuroraArc(lod) {
  const p = PAL_AUR; const vcol = new ColourMesh(); const glow = new ColourMesh();
  const Y0 = -3.25, Z0 = 0.95; // recentre the arch on the pivot
  const Pw = (x, y, z) => [x, y + Y0, z + Z0];
  const hemy = (th) => 2.6 - 11.2 * (1 - Math.cos(th)) / (1 - Math.cos(62 * DEG));
  const NS = lod ? 13 : 26;
  const curtains = lod ? [AUR_CURTAINS[0], AUR_CURTAINS[1], AUR_CURTAINS[2]] : AUR_CURTAINS;
  const tiers = lod ? [0, 0.34, 0.68, 1.0] : [0, 0.25, 0.5, 0.76, 1.0];
  for (let ck = 0; ck < curtains.length; ck += 1) {
    const C = curtains[ck]; const cols = C.cols.map((n) => p[n]);
    const thA = (C.th1 !== 0 ? C.th0 : -C.thMax) * DEG, thB = (C.th1 !== 0 ? C.th1 : C.thMax) * DEG;
    const th = Array.from({ length: NS }, (_, i) => lerp(thA, thB, i / (NS - 1)));
    const hemX = th.map((t) => 14.2 * Math.sin(t));
    const hemY = th.map((t, i) => hemy(t) + C.yOff - 0.5 * Math.abs(Math.sin(t * 7.5 + ck * 1.7 + i * 0.01)));
    const Hgt = th.map((t, i) => C.h + C.hAmp * Math.cos(t * 1.5) + 0.55 * Math.sin(t * 4.3 + ck + i * 0.15));
    const Zc = th.map((t, i) => C.z + 0.34 * Math.sin(t * 3.1 + ck * 1.3) + 0.18 * Math.sin(t * 7.7 + i * 0.3));
    // grid of points tier x station
    const grid = tiers.map((ft, r) => th.map((t, i) => {
      const rip = 0.3 * ft * Math.sin(t * 5.1 + ft * 6 + ck * 1.2) + 0.1 * ft * Math.sin(t * 11.3 + ck);
      return Pw(hemX[i] + 0.35 * ft * Math.sin(t * 3.3 + ck), hemY[i] + Hgt[i] * ft, Zc[i] + rip);
    }));
    const colAt = (r, i) => {
      const ft = (tiers[r] + (r + 1 < tiers.length ? tiers[r + 1] : tiers[r])) * 0.5;
      const f = clamp01(ft); const seg = f * (cols.length - 1); const i0 = Math.min(cols.length - 2, Math.floor(seg)); const u = seg - i0;
      let c = mixc(cols[i0], cols[i0 + 1], u);
      const hs = hash3(i * 2.3 + ck * 7.1, r * 1.1, 4.4);
      const ray = Math.sin(th[i] * 26 + ck * 1.7) * 0.5 + 0.5;
      // vertical ray striation: brighter mint/cyan columns, dimmer violet columns
      if (ft < 0.55) c = mixc(c, cols[0], clamp01(ray - 0.45) * 0.65);
      else c = mixc(c, cols[cols.length - 1], clamp01(0.5 - ray) * 0.4);
      return jitterCol(c, hs, 0.07);
    };
    const thk = C.thick * 0.5;
    // front surface
    for (let r = 0; r + 1 < tiers.length; r += 1) for (let i = 0; i + 1 < NS; i += 1) {
      const a = vadd(grid[r][i], [0, 0, thk]), b = vadd(grid[r][i + 1], [0, 0, thk]), c = vadd(grid[r + 1][i + 1], [0, 0, thk]), d = vadd(grid[r + 1][i], [0, 0, thk]);
      quadOut(vcol, a, b, c, d, [colAt(r, i), colAt(r, i + 1), colAt(r + 1, i + 1), colAt(r + 1, i)], [0, 0, 1]);
      const ab = vadd(grid[r][i], [0, 0, -thk]), bb = vadd(grid[r][i + 1], [0, 0, -thk]), cb = vadd(grid[r + 1][i + 1], [0, 0, -thk]), db = vadd(grid[r + 1][i], [0, 0, -thk]);
      quadOut(vcol, ab, bb, cb, db, [scalec(colAt(r, i), 0.58), scalec(colAt(r, i + 1), 0.58), scalec(colAt(r + 1, i + 1), 0.58), scalec(colAt(r + 1, i), 0.58)], [0, 0, -1]);
    }
    // hem rim strip (serrated underside catches light) + top rim
    for (let i = 0; i + 1 < NS; i += 1) {
      const a = vadd(grid[0][i], [0, 0, thk]), b = vadd(grid[0][i + 1], [0, 0, thk]), c = vadd(grid[0][i + 1], [0, 0, -thk]), d = vadd(grid[0][i], [0, 0, -thk]);
      const cb = mixc(cols[0], p.starWhite, 0.35);
      quadOut(vcol, a, b, c, d, [cb, cb, mixc(cb, cols[1], 0.4), mixc(cb, cols[1], 0.4)], [0, -1, 0.3]);
    }
    // vertical ray fins on the hero curtain (+ second curtain)
    if (!lod && (ck === 0 || ck === 1)) {
      const nFin = ck === 0 ? 10 : 7;
      for (let k = 0; k < nFin; k += 1) {
        const fi = Math.round((k + 0.5) / nFin * (NS - 1)); const st = grid.map((row) => row[fi]);
        const off = [0, 0, thk + 0.13 + 0.08 * hash3(k, 2, 3)];
        const pts = st.map((q) => vadd(q, off));
        const ws = tiers.map((ft) => 0.3 * (0.65 + 0.55 * Math.sin(ft * Math.PI + k)) + 0.08);
        addRibbon(vcol, {
          pts, widths: ws, normal: [0, 0, 1], thickness: 0,
          colorFn: (r, key) => {
            const ft = (tiers[r] + tiers[r + 1]) * 0.5; const seg = ft * (cols.length - 1); const i0 = Math.min(cols.length - 2, Math.floor(seg));
            let c = mixc(cols[i0], cols[i0 + 1], seg - i0);
            c = mixc(c, k % 3 === 0 ? p.starCyan : cols[0], ft < 0.6 ? 0.4 : 0.15);
            return jitterCol(key === 'front' ? c : mixc(c, cols[cols.length - 1], 0.45), hash3(k * 3.1, r, 7), 0.06);
          },
        });
      }
    }
  }
  // glow accent ribbons: white-mint hem band along the hero curtain + cyan hem on side curtain + violet arc inside
  {
    const mkGlow = (thA, thB, z, hemOff, width, colFn) => {
      const n = lod ? 12 : 26; const pts = []; const ws = [];
      for (let i = 0; i < n; i += 1) {
        const u = i / (n - 1); const t = lerp(thA, thB, u) * DEG;
        pts.push(Pw(14.2 * Math.sin(t), hemy(t) + hemOff, z + 0.34 * Math.sin(t * 3.1)));
        ws.push(width * Math.pow(Math.sin(Math.PI * u), 0.35) + 0.03);
      }
      addRibbon(glow, { pts, widths: ws, normal: [0, 0, 1], thickness: 0, colorFn: (i, key) => (key === 'front' ? colFn(i) : scalec(colFn(i), 0.72)) });
    };
    mkGlow(-58, 58, AUR_CURTAINS[0].z + 0.42, 0.4, 0.34, (i) => mixc(p.mint, p.starWhite, 0.35 + 0.3 * Math.sin(i * 1.9)));
    mkGlow(-56, -16, AUR_CURTAINS[4].z + 0.34, -0.4, 0.28, (i) => mixc(p.mintMid, p.mint, Math.sin(i * 1.3) * 0.5 + 0.5));
    if (!lod) mkGlow(-50, 50, AUR_CURTAINS[1].z + 0.32, 1.6, 0.26, (i) => mixc(p.sky, p.starCyan, Math.sin(i * 1.1 + 0.5) * 0.5 + 0.5));
  }
  // star glints drifting in and around the curtains
  {
    const glints = lod ? [[-8.2, 8.9, 0.6, 0.62, 1], [7.8, 9.6, -0.4, 0.5, 1], [-2.4, 11.2, -1.2, 0.45, 0], [10.4, 4.2, 0.3, 0.5, 1]] : [
      [-9.4, 8.2, 0.8, 0.62, 1], [-6.2, 10.9, 0.1, 0.42, 0], [1.4, 12.1, -0.6, 0.72, 1], [6.8, 10.4, 0.4, 0.5, 0], [10.6, 5.4, 0.2, 0.66, 1],
      [-11.2, 3.2, -0.6, 0.46, 0], [-3.6, 9.6, 1.3, 0.4, 0], [4.2, 11.6, -2.2, 0.55, 1], [9.2, 8.2, -1.6, 0.38, 0], [-8.6, 6.9, -2.4, 0.4, 0], [0.4, 8.4, 2.0, 0.34, 0], [12.6, 1.6, 0.1, 0.42, 1],
    ];
    for (let k = 0; k < glints.length; k += 1) {
      const [x, y, z, r, hot] = glints[k];
      addStar(hot ? glow : vcol, { center: Pw(x, y, z), normal: [0, 0, 1], rx: 1, ry: 1, long: r * 1.9, short: r * 0.62, points: 4, rot: 12 + k * 17, thick: 0.09, colorHot: hot ? p.starWhite : p.starCyan, colorMid: hot ? p.mint : p.sky, colorTip: hot ? p.mintMid : p.violetHot, colorBack: p.blue });
    }
  }
  return { vcol, glow };
}

// ════════════════════════════════════════════════════════════════════════════════════════════════
// 5. SKY_CONSTELLATION_SHARDS — faceted star-crystals linked by glowing filaments
// ════════════════════════════════════════════════════════════════════════════════════════════════
const PAL_CON = P({
  goldDeep: '#7a4a1e', gold: '#e0a84a', goldLit: '#ffe9a8', whiteHot: '#ffffff',
  blueDeep: '#2c3f8a', cyan: '#6fd0f5', cyanLit: '#d8fbff',
  violetDeep: '#32206a', violet: '#8a6ee8', violetLit: '#d8c8ff',
  filament: '#d8f6ff', filamentMid: '#8fd8f8', filamentDeep: '#5a9ae8', starGold: '#ffe9b8',
});
const CON_STARS = [
  // x, y, z, len, r, dir(rx,ry,rz), palette key, hero
  [-2.1, 3.55, 0.1, 1.85, 0.36, [-0.45, 0.8, 0.25], 'gold', 0],
  [0.15, 0.55, 0.25, 3.0, 0.62, [0.22, 0.92, 0.3], 'hero', 1],
  [0.95, -1.85, -0.1, 1.95, 0.4, [0.4, 0.82, -0.2], 'cyan', 0],
  [-0.55, -3.6, 0.15, 1.35, 0.28, [-0.35, -0.85, 0.3], 'violet', 0],
  [-2.6, 1.35, -0.15, 1.55, 0.33, [-0.7, 0.6, 0.2], 'cyan', 0],
  [-4.5, 2.75, 0.05, 1.9, 0.38, [-0.75, 0.62, -0.1], 'gold', 0],
  [-6.6, 1.15, -0.2, 1.3, 0.27, [-0.9, 0.25, 0.2], 'violet', 0],
  [2.9, 1.55, 0.2, 1.6, 0.34, [0.7, 0.65, 0.25], 'gold', 0],
  [4.85, 2.95, -0.1, 1.95, 0.4, [0.72, 0.66, -0.15], 'cyan', 0],
  [7.0, 1.35, 0.15, 1.35, 0.28, [0.9, 0.28, 0.2], 'violet', 0],
  [-1.6, -1.0, 0.55, 0.95, 0.22, [-0.5, -0.5, 0.6], 'cyan', 0],
  [2.75, -1.2, -0.4, 0.9, 0.2, [0.6, -0.5, -0.5], 'gold', 0],
];
const CON_LINKS = [[0, 1], [1, 2], [2, 3], [0, 4], [4, 5], [5, 6], [1, 7], [7, 8], [8, 9], [5, 8]];

export function buildConstellationShards(lod) {
  const p = PAL_CON; const vcol = new ColourMesh(); const glow = new ColourMesh();
  const palOf = (key) => ({
    hero: [hex('#35489e'), p.cyan, p.cyanLit, p.whiteHot],
    gold: [p.goldDeep, p.gold, p.goldLit, p.whiteHot],
    cyan: [p.blueDeep, hex('#4aa8e0'), p.cyanLit, p.whiteHot],
    violet: [p.violetDeep, p.violet, p.violetLit, p.whiteHot],
  }[key]);
  const stars = lod ? CON_STARS.filter((_, i) => i <= 9) : CON_STARS;
  // star crystals: main gem + mirrored back gem + emissive core + sparkle cross for hero stars
  for (let k = 0; k < stars.length; k += 1) {
    const [x, y, z, len, r, dirR, key, hero] = stars[k];
    const dir = vnorm(dirR);
    const at = [x - dir[0] * len * 0.28, y - dir[1] * len * 0.28, z - dir[2] * len * 0.28];
    addGem(vcol, { at, dir, len, r, sides: lod ? 5 : (hero ? 8 : 6), palette: palOf(key), phase: k * 0.7, shoulder: 0.46, rShoulder: 1.05, twist: 0.32 });
    if (!lod || hero) {
      addGem(vcol, { at: [x + dir[0] * len * 0.1, y + dir[1] * len * 0.1, z + dir[2] * len * 0.1], dir: vmul(dir, -1), len: len * 0.42, r: r * 0.78, sides: 6, palette: palOf(key), phase: k + 0.4, shoulder: 0.42, rShoulder: 1.0, twist: 0.3 });
    }
    if (!lod || hero) {
      addGem(glow, { at: [x - dir[0] * len * 0.16, y - dir[1] * len * 0.16, z - dir[2] * len * 0.16], dir, len: len * 0.72, r: r * 0.42, sides: 6, palette: [p.filament, p.filament, p.whiteHot, p.whiteHot], twist: 0.35 });
    }
    if (hero && !lod) {
      // 4-point sparkle crosses perpendicular to the crystal axis
      addStar(glow, { center: [x, y, z + 0.35], normal: [0, 0, 1], long: 2.35, short: 0.56, points: 4, rot: 14, thick: 0.16, colorHot: p.whiteHot, colorMid: p.cyanLit, colorTip: p.goldLit, colorBack: p.cyan });
      addStar(vcol, { center: [x + 0.25, y - 0.2, z - 0.35], normal: [0, 0, -1], long: 1.75, short: 0.42, points: 4, rot: 32, thick: 0.12, colorHot: p.starGold, colorMid: p.goldLit, colorTip: p.gold, colorBack: p.goldDeep });
    }
  }
  // glowing filaments linking the stars (slight bow/sag + midpoint bead)
  for (let k = 0; k < CON_LINKS.length; k += 1) {
    if (lod && k % 2 === 1) continue;
    const [ia, ib] = CON_LINKS[k]; const A = CON_STARS[ia], B = CON_STARS[ib];
    const a = [A[0], A[1], A[2]], b = [B[0], B[1], B[2]];
    const mid = vlerp(a, b, 0.5); const bow = 0.55 * Math.sin(k * 1.7 + 0.4) + 0.2;
    const dx = b[0] - a[0], dy = b[1] - a[1];
    mid[0] += -dy * 0.06 * bow; mid[1] += dx * 0.06 * bow; mid[2] += 0.55 * bow;
    const nst = lod ? 5 : 9; const pts = []; const ws = [];
    for (let i = 0; i < nst; i += 1) {
      const u = i / (nst - 1); const q = 1 - u;
      pts.push([q * q * a[0] + 2 * q * u * mid[0] + u * u * b[0], q * q * a[1] + 2 * q * u * mid[1] + u * u * b[1], q * q * a[2] + 2 * q * u * mid[2] + u * u * b[2]]);
      ws.push(0.17 * Math.pow(Math.sin(Math.PI * u), 0.4) + 0.05);
    }
    addRibbon(glow, {
      pts, widths: ws, normal: [0, 0, 1], thickness: 0.07,
      colorFn: (i, key) => { const u = (i + 0.5) / (nst - 1); const c = mixc(mixc(p.filamentDeep, p.filamentMid, Math.sin(Math.PI * u)), p.filament, Math.pow(Math.sin(Math.PI * u), 2)); return key === 'front' ? c : scalec(c, 0.72); },
    });
    // bead at the bow midpoint
    if (!lod || k % 2 === 0) addGem(vcol, { at: [mid[0], mid[1], mid[2]], dir: [0.3, 0.5, 1], len: 0.34 + 0.14 * hash3(k, 1, 2), r: 0.11, sides: 4, palette: palOf(k % 3 === 0 ? 'gold' : 'cyan'), twist: 0.3 });
  }
  // dashed orbit arcs around the hero star (hero at CON_STARS[1])
  {
    const hx = CON_STARS[1][0], hy = CON_STARS[1][1], hz = CON_STARS[1][2];
    const arcs = [{ rx: 2.5, ry: 1.55, tilt: 18, n: lod ? 8 : 16, pal: 'cyan', a0: -20, a1: 292 }, { rx: 3.55, ry: 2.3, tilt: -24, n: lod ? 0 : 14, pal: 'gold', a0: 20, a1: 318 }];
    for (const A of arcs) {
      for (let k = 0; k < A.n; k += 1) {
        const a = lerp(A.a0, A.a1, k / A.n) * DEG; const [lx, ly] = rot2(Math.cos(a) * A.rx, Math.sin(a) * A.ry, A.tilt);
        const at = [hx + lx, hy + ly, hz - 0.3 + 0.3 * Math.sin(a * 2 + A.tilt)];
        const tang = vnorm([...rot2(-Math.sin(a) * A.rx, Math.cos(a) * A.ry, A.tilt), 0.2]);
        const isGlow = k % 5 === 2 && A.pal === 'cyan';
        addGem(isGlow ? glow : vcol, { at, dir: tang, len: 0.3 + 0.16 * hash3(k, A.tilt, 3), r: 0.085 + 0.03 * hash3(k, 2, 5), sides: 4, palette: isGlow ? [p.filament, p.filament, p.whiteHot, p.whiteHot] : palOf(A.pal === 'cyan' ? 'cyan' : 'gold'), twist: 0.3 });
      }
    }
  }
  // distant star glints (small 4-point crosses + dust)
  if (!lod) {
    const glints = [[-5.6, 3.9, -1.1, 0.52, 0], [5.9, 4.0, -1.3, 0.56, 1], [-3.0, -3.3, -0.9, 0.42, 0], [3.9, -3.0, -1.1, 0.48, 0], [1.2, 4.3, -1.5, 0.4, 1], [-6.9, -0.7, -0.8, 0.38, 0], [6.6, -0.5, -0.9, 0.42, 1]];
    for (let k = 0; k < glints.length; k += 1) {
      const [x, y, z, r, hot] = glints[k];
      addStar(hot ? glow : vcol, { center: [x, y, z], normal: [0, 0, 1], long: r * 1.8, short: r * 0.5, points: 4, rot: 10 + k * 21, thick: 0.08, colorHot: p.whiteHot, colorMid: hot ? p.filament : p.goldLit, colorTip: hot ? p.filamentMid : p.gold, colorBack: p.blueDeep });
    }
    // tiny star dust gems
    for (let k = 0; k < 14; k += 1) {
      const at = [lerp(-6.5, 6.8, hash3(k * 2.3, 1, 2)), lerp(-4.0, 4.4, hash3(k * 3.7, 4, 5)), -1.6 + 2.4 * hash3(k, 6, 7)];
      addGem(vcol, { at, dir: [0.4, 0.6, 1], len: 0.22 + 0.16 * hash3(k, 8, 9), r: 0.07, sides: 4, palette: palOf(k % 2 === 0 ? 'cyan' : 'violet'), twist: 0.3 });
    }
  }
  return { vcol, glow };
}
