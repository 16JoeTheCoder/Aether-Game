// arch_ruin.mjs — sunken_arch_ruin: half-submerged ruined stone colonnade with a broken semicircular
// arch, 3 standing/leaning/broken columns, a toppled column sliding into the water, fallen lintel,
// coral + aether-crystal growth, kelp and barnacle crust. Waterline y = 0, front = +Z.
import {
  ColourMesh, LOD, hex, mixc, scalec, clamp01, vary, linearPalette, axisAngle, xformInto, basisFromY, mossBlob,
  crystalCluster, coralBranches, addBox, addBeam, addBlob, addSpike, addTube, addLathe, addRing, addCrystal, addRock,
  addPatina, barnacleCluster, seaweedStrand, rng, hash3, DEG, eulerBasis, applyBasis, mulBasis, vadd, vsub, vmul, vcross, vdot, vnorm, vlerp, vlen,
} from '../lib_water.mjs';

export const PAL = {
  stone: ['#716d61', '#625e55', '#7d786b', '#565249', '#6a665c', '#4c4941'],
  stoneTop: '#8b8676', wear: '#999381', keystone: '#9d9784', mortar: '#383530', dark: '#36332e', ochre: '#876c46',
  moss: '#6f9046', mossDark: '#4c6733', mossHi: '#8aa851',
  coral: { pink: ['#a0475a', '#d97a86', '#e9a6a8', '#f6d9d2'], orange: ['#a55a30', '#e08f58', '#efb47d', '#f8e0bd'], pale: ['#b08878', '#e3bba8', '#f0d6c6', '#fbf0e6'] },
  crystal: { cyan: ['#1f5f86', '#3a9ec4', '#7fd8ee', '#e2f9ff'], violet: ['#4b3580', '#7a5cc0', '#b7a2ef', '#f0e8ff'] },
  algaeStr: ['#3f6b45', '#5c8a4a', '#2f5747', '#78a454', '#27473e'],
};
const P = linearPalette({
  stone: PAL.stone, stoneTop: PAL.stoneTop, wear: PAL.wear, keystone: PAL.keystone, mortar: PAL.mortar, dark: PAL.dark, ochre: PAL.ochre,
  moss: PAL.moss, mossDark: PAL.mossDark, mossHi: PAL.mossHi, algaeStr: PAL.algaeStr,
});
P.coral = Object.fromEntries(Object.entries(PAL.coral).map(([k, v]) => [k, v.map((h) => hex(h))]));
P.crystal = Object.fromEntries(Object.entries(PAL.crystal).map(([k, v]) => [k, v.map((h) => hex(h))]));

/** Local upright column into a scratch mesh; returns transformed top-centre point after lean. */
function addColumn(dst, rnd, { base, r = 0.42, drums = [1.05, 1.05, 1.05, 1.05], lean = [0, 0], capital = true, broken = false, toneShift = 0, seed = 1 }) {
  const tmp = new ColourMesh();
  const stoneTone = (j, u) => {
    const fi = Math.round(u * 12) % 12;
    const tone = P.stone[(j * 2 + toneShift + seed) % P.stone.length];
    const fluting = fi % 2 ? 0.82 : 1.02;
    const streak = hash3(fi, j + seed, 3);
    const c = mixc(tone, streak > 0.72 ? P.ochre : P.wear, 0.09 + 0.16 * streak);
    return scalec(c, fluting);
  };
  // plinth block + torus base
  addBox(tmp, { center: [0, 0.17, 0], size: [1.16, 0.34, 1.16], bevel: 0.06, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(P.stone[(toneShift + 1) % 6], P.stoneTop, 0.3) : vary(P.stone[(toneShift + 2) % 6], rnd, 0.07)) });
  addLathe(tmp, { profile: [[r * 1.12, 0.34], [r * 1.26, 0.39], [r * 1.26, 0.46], [r * 1.08, 0.54]], sides: 12, colFn: (t, u) => vary(mixc(P.stone[(toneShift + 4) % 6], P.wear, 0.2 * (Math.round(u * 12) % 2)), rnd, 0.06), capTop: false, capBottom: false });
  // drums
  const nD = drums.length; let y = 0.54; let rTop = r;
  for (let j = 0; j < nD; j += 1) {
    const h = drums[j];
    const rAt = r * (1.045 - 0.09 * (j / Math.max(1, nD - (broken ? 1 : 0))));
    rTop = rAt;
    const isBrokenTop = broken && j === nD - 1;
    if (isBrokenTop) {
      // snapped drum: short cylinder + jagged fracture crown
      addLathe(tmp, { y, profile: [[rAt * 1.01, 0], [rAt * 1.03, h * 0.5], [rAt * 0.98, h]], sides: 12, colFn: (t, u) => scalec(stoneTone(j, u), 0.94), capTop: false, capBottom: false });
      for (let q = 0; q < 4; q += 1) {
        const a = q * 1.5 + seed;
        addSpike(tmp, { at: [Math.cos(a) * rAt * 0.55, y + h - 0.06, Math.sin(a) * rAt * 0.55], dir: [Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3], len: 0.22 + 0.3 * hash3(q, seed, 4), r: 0.15 + 0.05 * (q % 2), sides: 5, color: vary(mixc(P.stone[(q + toneShift) % 6], P.wear, 0.25), rnd, 0.08), cap: false });
      }
      addBlob(tmp, { center: [0.08, y + h - 0.02, 0.05], radii: [rAt * 0.85, 0.16, rAt * 0.8], seg: 7, rings: 3, color: mixc(P.stone[3], P.stoneTop, 0.35) });
    } else {
      addLathe(tmp, { y, profile: [[rAt, 0], [rAt * 1.03, h * 0.25], [rAt * 1.035, h * 0.55], [rAt * 0.97, h]], sides: 12, colFn: (t, u) => { const c = stoneTone(j, u); return (t < 0.06 || t > 0.94) ? scalec(c, 0.8) : c; }, capTop: false, capBottom: false });
      if (!LOD.simple && hash3(j, seed, 9) > 0.45) {
        // vertical crack on the front facet
        addBox(tmp, { center: [(hash3(j, seed, 2) - 0.5) * r * 0.9, y + h * 0.5, rAt * 0.985], size: [0.035, h * (0.4 + 0.3 * hash3(j, 3, seed)), 0.03], bevel: 0, color: P.mortar, basis: eulerBasis([0, (hash3(j, seed, 5) - 0.5) * 40, (hash3(j, 4, seed) - 0.5) * 16]) });
      }
    }
    y += h;
    if (j + 1 < nD) {
      // drum joint: recessed dark band + slight projecting collar seam
      addLathe(tmp, { y: y - 0.035, profile: [[rAt * 0.965, 0], [rAt * 0.99, 0.035], [rAt * 0.965, 0.07]], sides: 12, colFn: () => P.mortar, capTop: false, capBottom: false });
    }
  }
  if (capital) {
    // echinus flare + square abacus + carved rosette boss on the front face
    addLathe(tmp, { y, profile: [[rTop * 0.98, 0], [rTop * 1.16, 0.08], [rTop * 1.34, 0.2], [rTop * 1.44, 0.3], [rTop * 1.42, 0.36]], sides: 12, colFn: (t, u) => vary(mixc(P.stone[(toneShift + 3) % 6], P.stoneTop, 0.2 + 0.2 * (Math.round(u * 12) % 2)), rnd, 0.06), capTop: false, capBottom: false });
    addBox(tmp, { center: [0, y + 0.36 + 0.13, 0], size: [1.4, 0.26, 1.4], bevel: 0.055, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(P.stone[(toneShift + 1) % 6], P.stoneTop, 0.35) : vary(P.stone[(toneShift + 2) % 6], rnd, 0.07)) });
    if (!LOD.simple) {
      addBlob(tmp, { center: [0, y + 0.36 + 0.13, 0.68], radii: [0.2, 0.19, 0.09], seg: 6, rings: 3, color: mixc(P.stone[3], P.dark, 0.35) });
      addBox(tmp, { center: [0, y + 0.36 + 0.13, 0.71], size: [0.22, 0.2, 0.07], bevel: 0.02, color: P.stone[(toneShift + 5) % 6], basis: eulerBasis([0, 0, 45]) });
      y += 0.62;
    } else y += 0.62;
  }
  const H = y;
  const rx = Math.atan2(lean[1], H), rz = -Math.atan2(lean[0], H);
  const Bm = eulerBasis([rx / DEG, 0, rz / DEG]);
  xformInto(dst, tmp, Bm, base);
  const top = vadd(base, applyBasis(Bm, [0, H, 0]));
  return { top, H };
}

/** Fallen column drum lying along `dir` between p0 and p1 (local upright lathe → oriented via basisFromY). */
function addLyingDrum(dst, rnd, { p0, p1, r = 0.42, tone = 0, capital = false, brokenTop = false }) {
  const tmp = new ColourMesh();
  const d = vsub(p1, p0); const len = vlen(d); const h = len - 0.04;
  const c = mixc(P.stone[(tone + 2) % 6], P.ochre, 0.12);
  addLathe(tmp, {
    profile: [[r * 0.97, -h / 2], [r * 1.035, -h * 0.22], [r * 1.04, h * 0.12], [r * 0.975, h / 2]], sides: 12,
    colFn: (t, u) => { const fi = Math.round(u * 12) % 12; const base = mixc(P.stone[(tone + fi) % 6], c, 0.25); return scalec(vary(base, rnd, 0.06), fi % 2 ? 0.86 : 1.04); },
    capTop: true, capBottom: true,
  });
  if (capital) {
    addLathe(tmp, { y: h / 2, profile: [[r * 0.98, 0], [r * 1.2, 0.09], [r * 1.4, 0.26], [r * 1.42, 0.34]], sides: 12, colFn: (t, u) => vary(mixc(P.stone[(tone + 1) % 6], P.stoneTop, 0.25), rnd, 0.06), capTop: false, capBottom: false });
    addBox(tmp, { center: [0, h / 2 + 0.48, 0], size: [1.4, 0.28, 1.4], bevel: 0.055, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(P.stone[0], P.stoneTop, 0.3) : vary(P.stone[(tone + 3) % 6], rnd, 0.07)) });
  }
  const mid = vlerp(p0, p1, 0.5);
  const Bm = basisFromY(d, [0, 1, 0]);
  xformInto(dst, tmp, Bm, mid);
  if (brokenTop) for (let q = 0; q < 3; q += 1) {
    const a = q * 2.1 + tone;
    const end = vadd(p1, vmul(vnorm(d), -0.05));
    addSpike(dst, { at: vadd(end, [Math.cos(a) * r * 0.5, 0, Math.sin(a) * r * 0.5]), dir: vadd(vnorm(d), [Math.cos(a) * 0.3, 0.15, Math.sin(a) * 0.3]), len: 0.2 + 0.2 * hash3(q, tone, 5), r: 0.15, sides: 5, color: vary(P.stone[(q + tone) % 6], rnd, 0.08), cap: false });
  }
}

export function buildArchRuin(lod) {
  const rnd = rng(7311);
  const vcol = new ColourMesh();
  const k0 = 2; // deterministic block tone offset (kept fixed so rebuilds are stable)
  const kMod = (a, n) => ((a % n) + n) % n;
  const stoneBlock = (cx, y0, y1, cz, sx, sz, colIdx, opt = {}) => {
    const base = vary(P.stone[kMod(colIdx, P.stone.length)], rnd, 0.07);
    addBox(vcol, {
      center: [cx, (y0 + y1) / 2, cz], size: [sx, y1 - y0, sz], bevel: opt.bevel ?? 0.062,
      color: (f) => {
        if (f.axis === 1 && f.s === 1) return mixc(base, P.stoneTop, 0.2 + 0.12 * hash3(cx, cz, k0));
        if (f.axis === 1 && f.s === -1) return scalec(base, 0.7);
        return vary(base, rnd, 0.07);
      },
      edgeColor: (b) => scalec(b, 1.09),
      basis: eulerBasis([(hash3(cx, 1, cz) - 0.5) * 1.6, opt.yaw ?? (hash3(cx, 2, cz) - 0.5) * 2.6, (hash3(cx, 3, cz) - 0.5) * 1.4]),
    });
  };

  // ── STEPPED PLINTH: 3 courses of slab blocks; lower two courses are submerged, top course just proud of water
  const stepCols = [0, 2, 4, 1, 3, 5];
  const courses = lod
    ? [[-1.6, -0.98, 4.55, 2.7, 2], [-0.98, -0.3, 4.2, 2.38, 2], [-0.3, 0.55, 3.8, 2.05, 2]]
    : [[-1.6, -0.98, 4.55, 2.7, 5], [-0.98, -0.3, 4.2, 2.38, 5], [-0.3, 0.55, 3.8, 2.05, 5]];
  for (const [y0, y1, hx, hz, nb] of courses) {
    const widths = []; let rem = hx * 2;
    for (let b = 0; b < nb; b += 1) { const w = rem / (nb - b) * (0.82 + 0.36 * hash3(b, y0 * 4, k0)); widths.push(b === nb - 1 ? rem : w); rem -= w; }
    let x = -hx;
    for (let b = 0; b < nb; b += 1) {
      const w = widths[b]; const cx = x + w / 2;
      // top course: front-right corner block broken short, revealing the course below + rubble
      const shrink = (y1 === 0.55 && b === nb - 1) ? 0.42 : 0;
      stoneBlock(cx, y0, y1, (hash3(b, y1, 3) - 0.5) * 0.05, w - 0.035 - shrink, hz * 2 + (hash3(b, y0, 7) - 0.5) * 0.07, stepCols[kMod(b + Math.round(y1 * 10) + k0, 6)]);
      x += w;
    }
  }
  // broken chunk from the top-course corner + 2 filler blocks under it
  if (!lod) {
    stoneBlock(3.3, -0.3, 0.2, 1.72, 0.85, 0.7, 4, { yaw: 14 });
    stoneBlock(-0.35, -0.3, 0.26, 2.38, 0.7, 0.55, 1, { yaw: -9 });
  }

  // ── COLUMNS: A full with capital (arch springing), B leaning + snapped, C stump
  const colA = addColumn(vcol, rnd, { base: [-2.55, 0.55, -0.1], drums: lod ? [2.1, 2.1] : [1.05, 1.05, 1.05, 1.05], lean: [-0.14, 0.05], capital: true, toneShift: 0, seed: 1 });
  const colB = addColumn(vcol, rnd, { base: [0.15, 0.55, 0.05], drums: lod ? [1.6, 1.55] : [1.05, 1.05, 1.05], lean: [0.16, 0.30], capital: false, broken: true, toneShift: 2, seed: 3 });
  addColumn(vcol, rnd, { base: [2.8, 0.55, 0.0], drums: lod ? [1.45] : [1.05, 0.42], lean: [-0.06, 0.07], capital: false, broken: true, toneShift: 4, seed: 5 });

  // ── BROKEN SEMICIRCULAR ARCH: 6 of 9 voussoirs survive from column A past the keystone; ragged break
  const xA = colA.top[0], yS = colA.top[1], zA = colA.top[2];
  const xB = colB.top[0] + (colB.top[0] - 0.15) * 0.45; // aim at the leaning column axis above its fracture
  const xC = (xA + xB) / 2; const half = (xB - xA) / 2;
  const Ri = half - 0.28, Ro = Ri + 0.66, rMid = (Ri + Ro) / 2;
  const nV = 9, arc = (rMid * Math.PI) / nV;
  const keep = lod ? 4 : 6;
  const vousCols = [1, 4, 0, 2, 5, 3, 1];
  for (let k = 0; k < keep; k += 1) {
    const a = Math.PI - ((k + 0.5) / nV) * Math.PI;
    const isKey = k === 4;
    const rad = [Math.cos(a), Math.sin(a), 0], tan = [-Math.sin(a), Math.cos(a), 0];
    const ctr = [xC + rad[0] * rMid, yS + rad[1] * rMid, zA];
    const baseTone = vary(isKey ? P.keystone : P.stone[vousCols[k]], rnd, 0.07);
    const wdt = arc * (isKey ? 0.92 : 0.95);
    addBox(vcol, {
      center: ctr, size: [Ro - Ri, wdt, 0.86], bevel: 0.055, basis: [rad, tan, [0, 0, 1]],
      color: (f) => {
        if (f.axis === 2 && f.s === 1) return mixc(baseTone, P.stoneTop, 0.22);
        if (f.axis === 0 && f.s === 1) return scalec(baseTone, 1.08); // extrados (top of arch)
        return vary(baseTone, rnd, 0.06);
      }, edgeColor: (b) => scalec(b, 1.12),
    });
    if (!lod) {
      // projecting archivolt moulding on front & back faces
      for (const s of [1, -1]) {
        addBox(vcol, { center: [ctr[0], ctr[1], ctr[2] + s * 0.465], size: [Ro - Ri - 0.16, wdt * 0.84, 0.075], bevel: 0.028, basis: [rad, tan, [0, 0, 1]], color: mixc(baseTone, P.stoneTop, 0.4) });
      }
      if (isKey) addBlob(vcol, { center: [ctr[0], ctr[1], ctr[2] + 0.52], radii: [0.24, 0.22, 0.1], seg: 6, rings: 3, color: mixc(P.keystone, P.dark, 0.3) });
    }
  }
  // ragged broken end of the arch just past the crown: dangling chunk + spalled blobs
  if (!lod) {
    const aEnd = Math.PI - (keep / nV) * Math.PI;
    const rad = [Math.cos(aEnd), Math.sin(aEnd), 0], tan = [-Math.sin(aEnd), Math.cos(aEnd), 0];
    const endC = [xC + rad[0] * (rMid - 0.05), yS + rad[1] * (rMid - 0.05), zA];
    addBox(vcol, { center: [endC[0] + tan[0] * 0.2, endC[1] + tan[1] * 0.2 - 0.06, zA], size: [0.5, 0.34, 0.8], bevel: 0.06, basis: [rad, [tan[0], tan[1] - 0.25, 0.08], [0, 0, 1]], color: vary(P.stone[3], rnd, 0.08) });
    addBlob(vcol, { center: [endC[0] + tan[0] * 0.34, endC[1] + tan[1] * 0.34 + 0.05, zA + 0.2], radii: [0.2, 0.26, 0.22], seg: 6, rings: 3, color: mixc(P.stone[5], P.stoneTop, 0.25), rot: [20, 0, 35] });
    // broken voussoir fragment on column B's fracture + fallen arch block on the plinth near B
    addBox(vcol, { center: [colB.top[0] + 0.1, colB.top[1] + 0.14, colB.top[2] + 0.05], size: [0.66, 0.4, 0.82], bevel: 0.055, color: vary(P.stone[2], rnd, 0.08), basis: eulerBasis([12, 24, -17]) });
    addBox(vcol, { center: [0.82, 0.86, 0.72], size: [0.72, 0.42, 0.84], bevel: 0.055, color: vary(P.stone[0], rnd, 0.08), basis: eulerBasis([-16, -32, 22]) });
    addBlob(vcol, { center: [0.5, 0.76, 0.95], radii: [0.22, 0.15, 0.2], seg: 6, rings: 3, color: P.stone[4], rot: [18, 40, 12] });
  }

  // ── TOPPLED COLUMN sliding off the front-right corner into the water + fallen lintel block
  const P0 = [2.95, 1.06, 1.2], Pdir = vnorm([1.35, -1.72, 2.15]);
  const tD = [0, 0.78, 1.58, 2.34, 3.05];
  const dCols = [0, 3, 1];
  if (lod) {
    addLyingDrum(vcol, rnd, { p0: vadd(P0, vmul(Pdir, 0.1)), p1: vadd(P0, vmul(Pdir, 1.55)), tone: 2 });
    addLyingDrum(vcol, rnd, { p0: vadd(P0, vmul(Pdir, 1.62)), p1: vadd(P0, vmul(Pdir, 2.95)), tone: 4, capital: true });
  } else {
    for (let j = 0; j < 4; j += 1) {
      const a = vadd(P0, vmul(Pdir, tD[j] + 0.03));
      const b = vadd(P0, vmul(Pdir, tD[j + 1] - 0.03));
      addLyingDrum(vcol, rnd, { p0: a, p1: b, r: 0.42, tone: dCols[j % 3], capital: j === 3, brokenTop: false });
    }
    // rolled-off drum lying aside in the shallows + chipped fragments at the plinth edge
    addLyingDrum(vcol, rnd, { p0: [2.25, 0.15, 2.62], p1: [1.3, -0.22, 3.05], r: 0.4, tone: 5, brokenTop: true });
  }
  // fallen lintel block half-submerged at front-left, with carved frieze grooves
  {
    const lb = eulerBasis([10, 26, -12]);
    const lc = [-3.0, -0.08, 2.42];
    addBox(vcol, { center: lc, size: [2.25, 0.55, 0.86], bevel: 0.07, basis: lb, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(vary(P.stone[0], rnd, 0.07), P.stoneTop, 0.3) : vary(P.stone[4], rnd, 0.07)), edgeColor: (b) => scalec(b, 1.12) });
    if (!lod) {
      for (const off of [-0.17, 0.17]) addBox(vcol, { center: vadd(lc, applyBasis(lb, [0, 0.285, off])), size: [1.95, 0.05, 0.08], bevel: 0.012, basis: lb, color: P.mortar });
      addBox(vcol, { center: vadd(lc, applyBasis(lb, [-0.7, 0.06, 0.445])), size: [0.5, 0.34, 0.06], bevel: 0.025, basis: lb, color: mixc(P.stone[2], P.stoneTop, 0.3) });
      // broken end chunk
      addBox(vcol, { center: [-4.22, -0.02, 2.12], size: [0.42, 0.46, 0.7], bevel: 0.06, basis: eulerBasis([14, 40, 18]), color: vary(P.stone[1], rnd, 0.08) });
    }
  }

  // ── CORAL + AETHER CRYSTAL GROWTH + MOSS + KELP + BARNACLES + RUBBLE
  if (!lod) {
    coralBranches(vcol, rnd, { base: [-3.55, -0.2, 1.92], height: 0.8, r: 0.075, colors: P.coral.pink, forks: 4, spread: 0.62 });
    coralBranches(vcol, rnd, { base: [-3.15, -0.25, 2.12], height: 0.5, r: 0.06, colors: P.coral.orange, forks: 3, spread: 0.55 });
    coralBranches(vcol, rnd, { base: [3.72, 0.16, 2.28], height: 0.56, r: 0.065, colors: P.coral.pale, forks: 4, spread: 0.6 });
    coralBranches(vcol, rnd, { base: [-3.5, 0.2, 2.56], height: 0.36, r: 0.05, colors: P.coral.orange, forks: 3, spread: 0.5 });
    crystalCluster(vcol, rnd, { base: [0.98, 0.5, -0.72], n: 7, len: 1.15, spread: 0.36, r: 0.14, colors: P.crystal.cyan, dirBias: [0.25, 1, -0.12] });
    crystalCluster(vcol, rnd, { base: [-1.62, -0.28, 2.02], n: 5, len: 0.82, spread: 0.3, r: 0.11, colors: P.crystal.violet, dirBias: [-0.1, 1, 0.25] });
    crystalCluster(vcol, rnd, { base: [2.45, 0.5, 1.72], n: 4, len: 0.55, spread: 0.26, r: 0.085, colors: P.crystal.cyan, dirBias: [0.2, 1, 0.3] });
    // moss cushions on plinth top, capitals, arch extrados, fallen lintel, toppled drums
    for (const [x, y, z, rx, ry, rz] of [
      [-3.35, 0.56, 1.62, 0.36, 0.08, 0.3], [-1.2, 0.56, 1.82, 0.42, 0.09, 0.28], [1.55, 0.56, -1.55, 0.4, 0.1, 0.34],
      [-1.85, 0.56, -1.78, 0.3, 0.08, 0.26], [2.1, 0.56, 1.45, 0.3, 0.08, 0.24],
      [colA.top[0] - 0.28, colA.top[1] - 0.02, colA.top[2] + 0.3, 0.3, 0.1, 0.32], [xC - 0.55, yS + Ro - 0.04, zA, 0.36, 0.12, 0.26],
      [xC + 0.25, yS + Ro + 0.02, zA + 0.1, 0.28, 0.1, 0.24], [colB.top[0] - 0.1, colB.top[1] - 0.05, colB.top[2] - 0.2, 0.3, 0.12, 0.28],
      [-2.95, 0.2, 2.35, 0.4, 0.09, 0.26], [3.32, 0.32, 1.85, 0.3, 0.1, 0.3], [2.62, 0.58, 0.1, 0.3, 0.12, 0.26],
    ]) mossBlob(vcol, rnd, { x, y, z, rx, ry, rz, rotY: hash3(x, y, z) * 180, light: P.moss, dark: P.mossDark });
    // sea-grass tufts on the plinth
    for (const [gx, gz] of [[-2.15, 1.72], [1.05, 1.66], [3.1, -0.9], [-3.2, -1.45]]) for (let q = 0; q < 3; q += 1) {
      addSpike(vcol, { at: [gx + (q - 1) * 0.1, 0.55, gz], dir: [(q - 1) * 0.4, 1, (q % 2) * 0.3 - 0.15], len: 0.3 + 0.08 * (q % 2), r: 0.03, sides: 4, color: vary(P.mossHi, rnd, 0.1), cap: false });
    }
    // kelp strands hanging from the arch, capitals, fracture and fallen lintel
    const ka = P.algaeStr;
    const strandAt = (p, len, w = 0.12, c = 0) => seaweedStrand(vcol, rnd, { from: p, dir: [0.06 * (rnd() - 0.5), -1, 0.06 * (rnd() - 0.5)], len, width: w, sway: 0.22, segs: 4, color: ka[c % 2], hi: ka[3], tip: ka[4] });
    for (let k = 0; k < keep; k += 1) {
      const a = Math.PI - ((k + 0.3) / nV) * Math.PI;
      const p = [xC + Math.cos(a) * (Ri - 0.03), yS + Math.sin(a) * (Ri - 0.03), zA + (k % 2 ? 0.34 : -0.34)];
      if (k % 2 === 0 || k === 4) strandAt(p, 0.9 + 0.7 * hash3(k, 2, 6), 0.13, k);
    }
    strandAt([colA.top[0] + 0.5, colA.top[1] - 0.12, colA.top[2] + 0.62], 1.15, 0.14, 1);
    strandAt([colA.top[0] - 0.3, colA.top[1] - 0.12, colA.top[2] - 0.66], 0.9, 0.12, 0);
    strandAt([colB.top[0] - 0.3, colB.top[1] + 0.05, colB.top[2] + 0.4], 0.8, 0.12, 2);
    strandAt([colB.top[0] + 0.42, colB.top[1] - 0.2, colB.top[2] + 0.3], 1.25, 0.13, 1);
    for (const [sx, sz, sl] of [[-3.85, 1.98, 0.85], [-2.4, 2.86, 1.0], [-1.85, 1.98, 0.7]]) strandAt([sx, 0.2, sz], sl, 0.13, sx * 3);
    // toppled column kelp
    for (let q = 0; q < 4; q += 1) {
      const t = 0.9 + q * 0.62; const p = vadd(P0, vmul(Pdir, t));
      strandAt([p[0], p[1] + 0.22, p[2]], 0.6 + 0.5 * hash3(q, 4, 9), 0.12, q);
    }
    // barnacle crust along the waterline steps, column bases and toppled drum
    for (const [x, y, z, n, sp] of [[-4.3, 0.05, 1.7, 8, 0.34], [-2.6, -0.05, 2.38, 7, 0.3], [0.6, 0.0, 2.42, 9, 0.34], [2.5, 0.12, 2.2, 7, 0.3], [4.35, 0.05, 0.9, 7, 0.3], [-3.3, 0.1, -2.4, 7, 0.3], [1.8, -0.05, -2.45, 6, 0.28], [3.28, 0.42, 1.72, 6, 0.26], [-2.9, 0.62, 0.28, 6, 0.24]]) {
      barnacleCluster(vcol, rnd, { x, y, z, n, spread: sp * 0.85, s: 0.06, colors: [hex('#d2ccb6'), hex('#bab59f'), hex('#dfd9c3'), hex('#a8a38e')] });
    }
    // rubble chips scattered at the plinth base (some half-submerged)
    const rub = [[-4.75, -0.1, 2.25, 0.34], [-4.55, -0.2, -1.6, 0.42], [4.3, -0.12, -1.7, 0.4], [0.95, -0.1, 2.65, 0.3], [-0.35, -0.2, 2.7, 0.36], [4.55, -0.15, 2.0, 0.32], [-1.9, -0.2, -2.7, 0.34], [1.7, -0.15, -2.65, 0.38], [4.72, -0.35, 3.2, 0.3], [-4.2, -0.05, 2.95, 0.28]];
    for (let q = 0; q < rub.length; q += 1) {
      const [x, y, z, s] = rub[q];
      addRock(vcol, rnd, { x, z, y: y - s * 0.5, rx: s, ry: s * 0.7, rz: s * 0.82, color: vary(P.stone[(q + 2) % 6], rnd, 0.1), seg: 6, rings: 3, jit: 0.34 });
    }
  } else {
    for (let q = 0; q < 4; q += 1) addRock(vcol, rnd, { x: [-4.6, 4.3, 0.9, -0.4][q], z: [2.2, -1.7, 2.65, 2.7][q], y: -0.35, rx: 0.36, ry: 0.3, rz: 0.32, color: P.stone[q], seg: 5, rings: 3, jit: 0.3 });
  }

  // ── WATERLINE PATINA: algae/slime band, soaked dark submerged stone, barnacle crust islands
  addPatina(vcol, {
    bandTop: 0.42, algae: hex('#487650'), algae2: hex('#2e5c4b'), deep: hex('#152e2e'), soak: 0.7, algaeAmt: 0.6, deepY: -1.0, deepAmt: 0.72,
    crust: hex('#d5d0ba'), crustMin: -1.2, crustMax: 0.6, crustScale: 1.75, crustThresh: 0.86, crustAmt: 0.72, seed: 23,
  });

  const colliders = [
    { center: [0, -0.2, 0], size: [7.6, 1.5, 4.1], label: 'plinth_top' },
    { center: [-2.6, 2.9, -0.1], size: [1.1, 4.7, 1.1], label: 'column_a' },
    { center: [0.25, 2.0, 0.25], size: [1.1, 2.9, 1.1], label: 'column_b' },
    { center: [2.8, 1.15, 0.0], size: [1.1, 1.2, 1.1], label: 'column_c_stump' },
    { center: [-1.4, 6.85, 0.0], size: [2.9, 2.0, 1.0], label: 'arch_ring' },
    { center: [3.78, 0.42, 2.42], size: [1.7, 1.15, 2.1], label: 'toppled_column' },
    { center: [-3.0, -0.05, 2.42], size: [2.35, 0.72, 1.2], label: 'fallen_lintel' },
    { center: [0.82, 0.86, 0.72], size: [0.85, 0.6, 0.85], label: 'fallen_voussoir' },
  ];
  return { vcol, colliders };
}

export const DEF = {
  key: 'arch', id: 'sunken_arch_ruin', rootName: 'SunkenArchRuin', kind: 'water_prop',
  name: 'Half-Submerged Ruined Arch Colonnade',
  budget: 8000, lodDist: 90,
  build: buildArchRuin,
  meta: {
    region_tag: 'SUNLIT_WILDS', placement: 'coastal shallows / flooded ruin near sunken_citadel & ruin_arches POIs; sits at WATER_Y = -2.0',
    footprint: { width: 9.6, depth: 6.9, note: '3-step plinth 9.1 x 5.4 m; toppled column + fallen lintel extend to +Z and +X' },
    silhouette_note: '3-step plinth with 3 leaning/broken fluted columns; 6-voussoir semicircular arch ending mid-air past the keystone (~7.8 m); toppled column sliding into the water; coral + cyan/violet aether crystals at the waterline',
    orientation: 'front (colonnade face) = +Z; arch spans X from column A (left, -X) past the keystone toward snapped column B',
    waterline_story: 'bottom two plinth courses submerged (-1.6 m), top course +0.55 m proud of water; algae/slime band, barnacle crust, coral and kelp at the waterline; toppled drums half submerged',
    colliders_note: '8 box colliders: top plinth slab (walkable top at y = +0.55), 3 columns, surviving arch ring, toppled column above-water span, fallen lintel and fallen voussoir. Lower plinth courses, deep end of the toppled column, coral, crystals, kelp are swim-through / non-colliding.',
    swim_through: ['lower plinth courses below y = 0', 'toppled column end below y = 0', 'rubble chips', 'coral', 'crystals', 'kelp', 'grass tufts'],
    lod_note: 'LOD1 authored: 2-block courses, 2-segment columns, 4-voussoir arch without mouldings, 2 lying drums, 4 rubble rocks; no coral/crystal/kelp/moss detail',
  },
};
