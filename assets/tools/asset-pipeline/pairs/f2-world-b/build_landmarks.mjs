// build_landmarks.mjs — one tall navigation landmark per region + waypoint light pillar.
//   lm_sunlit_wilds       World-Tree Spire   (SUNLIT_WILDS)      ~40 m  green/gold canopy, hanging sun orbs
//   lm_basalt_canyons     Canyon Sentinel    (BASALT_CANYONS)    ~46 m  stacked hexagonal basalt columns + ochre strata
//   lm_crystal_highlands  Highland Crystal Spire (CRYSTAL_HIGHLANDS) ~42 m  octagonal plinth + giant crystals (cyan glow)
//   lm_ash_rift           Ashen Rift Monolith (ASH_RIFT)         ~44 m  colossal sword-monolith, chains, ember runes
//   waypoint_light_pillar                                      ~35 m  dais + bronze rings + emissive beam (cyan)
// Usage: node assets/tools/asset-pipeline/pairs/f2-world-b/build_landmarks.mjs [wilds|canyons|crystal|ash|waypoint|all]
// Qwen: edit PALETTES (LM_PAL) and the build* functions; keep collider lists + emitAsset call.
import {
  ColourMesh, LOD, hex, mixc, scalec, addBox, addBeam, addBlob, addSpike, addCrystal, addTube, addPoly, meshBounds,
  rng, hash3, DEG, eulerBasis, applyBasis, vadd, vsub, vmul, vcross, vnorm, vlen, vlerp, clamp01, smooth, vary,
  addLathe, addRing, addTaper, addRock, addBanner, addBrazier, addCrate, emitAsset, reportRow,
} from './lib_world.mjs';

export const LM_PAL = {
  wilds: {
    bark: ['#5e4632', '#75583c', '#4a3626'], barkRidge: '#36261a', barkMoss: '#5d7c3a',
    leaf: ['#2c5524', '#3c702d', '#549038', '#74b046', '#9dca58'], leafUnder: '#24431f', leafGold: ['#d4b244', '#f2d86a'],
    moss: ['#5f8236', '#7fa24a'], stone: ['#928d7a', '#79755f'], sun: '#ffd45a', sunHot: '#fff0b0', vine: '#5a8538',
    flower: ['#e0b040', '#d07a8c', '#f0e090'], earth: '#4e3d28', earthDark: '#382b1c',
  },
  canyons: {
    basalt: ['#3c4350', '#4b5464', '#2d333e', '#5a6474'], basaltDark: '#232833', basaltTop: '#7b8796', ochre: ['#b58344', '#d09a55', '#8f6634'],
    sand: '#a3854f', sandDark: '#775d37', iron: '#4b4c58', horn: '#e0d2ae', shadow: '#1b1e26', lichen: '#8a8f56', dust: '#c4b08a', rust: '#9a5f38',
  },
  crystal: {
    stone: ['#9498ad', '#7e8299', '#adb1c6'], stoneDark: '#52576c', moss: '#5f7d78',
    crystal: ['#1f4f80', '#3b86c2', '#7fd0f5', '#e8fbff'], crystalViolet: ['#3a2470', '#5f3fb0', '#9a76e0', '#e6d8ff'],
    crystalTeal: ['#15465e', '#2a7f9e', '#66c9dd', '#d8fbff'],
    glowA: '#5fe0ff', glowB: '#a67cff', rune: '#d8f4ff', ice: '#bfe8ff',
  },
  ash: {
    obsidian: ['#1d1826', '#2a2136', '#3a2e4c'], obsidianHi: '#7560a0', iron: '#34303e', ironHi: '#7a7098',
    blade: ['#2f2a40', '#463e60', '#655a86', '#9386b8'], char: '#100d14', ember: '#ff7a2a', emberHot: '#ffd064', bone: '#d8ccae', ash: ['#4c444c', '#3a343c', '#5e545c'],
  },
  waypoint: {
    stone: ['#9c998e', '#86837b', '#b3b0a3', '#74716a'], stoneDark: '#5c5954', bronze: '#b88a3c', bronzeHi: '#e2b760', bronzeDark: '#6e5226',
    gold: '#ffd98a', beam: '#5fd2ff', beamMid: '#2f8fe0', beamDeep: '#1c5fae', beamHot: '#c8f4ff', beamCore: '#ffffff', blue: '#3aa8e8', ice: '#d8f6ff',
  },
};
const P = Object.fromEntries(Object.entries(LM_PAL).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).map(([n, x]) => [n, Array.isArray(x) ? x.map((h) => hex(h)) : hex(x)]))]));
const pos = (R, aDeg) => [R * Math.cos(aDeg * DEG), R * Math.sin(aDeg * DEG)];
const cyl = (r, aDeg) => [Math.cos(aDeg * DEG) * r, 0, Math.sin(aDeg * DEG) * r];

// ════════════════════════════════════════════════════════════════════════════════════════════════
// 1. SUNLIT_WILDS — World-Tree Spire (~40 m, footprint ~20 m)
// ════════════════════════════════════════════════════════════════════════════════════════════════
export function buildLmWilds(lod) {
  const p = P.wilds; const rnd = rng(4101);
  const vcol = new ColourMesh(); const glow = new ColourMesh();
  // flat leaf blade (double-sided quad diamond, lit top colour + shadow underside)
  const leafBlade = (at, dir, len, wid, cUp, cDn, droop = 0.35) => {
    const d = vnorm(dir);
    const side = vnorm(vcross(d, [0, 1, 0.001]));
    const tip = [at[0] + d[0] * len, at[1] + d[1] * len - len * droop, at[2] + d[2] * len];
    const mid = [at[0] + d[0] * len * 0.45, at[1] + d[1] * len * 0.45 - len * droop * 0.18, at[2] + d[2] * len * 0.45];
    const m1 = [mid[0] + side[0] * wid * 0.5, mid[1], mid[2] + side[2] * wid * 0.5];
    const m2 = [mid[0] - side[0] * wid * 0.5, mid[1], mid[2] - side[2] * wid * 0.5];
    vcol.tri(at, m1, tip, cUp); vcol.tri(at, tip, m2, cUp);
    vcol.tri(at, tip, m1, cDn); vcol.tri(at, m2, tip, cDn);
  };
  const leafSpray = (cx, cy, cz, ang, n, len, wid, seed, elev = 24, droop = 0.36) => {
    for (let k = 0; k < n; k += 1) {
      const a = ang + (k - (n - 1) / 2) * 36 + (hash3(seed, k, 1) - 0.5) * 16;
      const el = (elev + (hash3(seed, k, 2) - 0.5) * 26) * DEG;
      const dir = [Math.cos(a * DEG) * Math.cos(el), Math.sin(el), Math.sin(a * DEG) * Math.cos(el)];
      const up = vary(p.leaf[2 + ((k + Math.round(seed)) % 3)], rnd, 0.1);
      const dn = vary(p.leaf[(k + 1) % 2], rnd, 0.1);
      leafBlade([cx, cy, cz], dir, len * (0.72 + 0.4 * hash3(seed, k, 3)), wid * (0.8 + 0.35 * hash3(seed, k, 4)), up, dn, droop);
    }
  };
  const leafMound = (cx, cy, cz, rx, ry, rz, base, seg = 7, rings = 4, tier = 0.5) => {
    // stylised foliage clump: lit top grading into deep shadow underside + organic jitter
    addBlob(vcol, {
      center: [cx, cy, cz], radii: [rx, ry, rz], seg: lod ? 5 : seg, rings: lod ? 3 : rings,
      color: vary(base, rnd, 0.08),
      jitter: (sx, sy, sz) => 1 + 0.17 * Math.sin(sx * 4.1 + cx) + 0.11 * Math.cos(sz * 3.3 + cz) + 0.08 * Math.sin(sy * 5 + cy),
      colorFn: (c, n) => {
        const up = clamp01(n[1] * 0.5 + 0.5);
        const lit = mixc(mixc(p.leaf[0], base, 0.75), p.leaf[4], clamp01((up - tier) * 1.5) * 0.55);
        return scalec(vary(lit, rnd, 0.08), 0.74 + 0.42 * up);
      },
    });
  };

  // mossy root mound (earth -> moss -> stone skirt) + rocks + drift
  addLathe(vcol, { profile: [[7.9, 0], [7.5, 0.5], [6.4, 1.05], [5.0, 1.72], [4.0, 2.3]], sides: 12, colFn: (t, u) => vary(mixc(mixc(p.earth, p.moss[0], clamp01(0.35 + t * 0.9 + 0.22 * Math.sin(u * 18.8))), p.stone[1], 0.3 * Math.max(0, Math.sin(u * 25.1 + t * 3))), rnd, 0.09), capTop: true, capBottom: false });
  addLathe(vcol, { profile: [[6.9, 0.02], [6.2, 0.42], [5.4, 0.86], [5.0, 1.05]], sides: 12, colFn: (t, u) => vary(mixc(p.stone[1], p.moss[1], 0.35 + 0.35 * Math.sin(u * 9.4 + t * 6)), rnd, 0.1), capTop: false, capBottom: false });
  if (!lod) {
    for (let i = 0; i < 9; i += 1) {
      const a = i * 40 + 16; const [x, z] = pos(8.3, a);
      addRock(vcol, rnd, { x, z, rx: 0.95 + rnd() * 0.45, ry: 0.6 + rnd() * 0.25, rz: 0.85, color: vary(p.stone[i % 2], rnd, 0.1), seg: 6, rings: 3, jit: 0.28, colorFn: (c, n) => scalec(mixc(p.stone[i % 2], p.moss[1], clamp01(n[1]) * 0.45), 0.82 + 0.3 * clamp01(n[1] * 0.5 + 0.5)) });
    }
  }
  // buttress roots ×8, 4 tapered segments with bark ridges + moss shoulders, flared to y=0 at r 8.3
  for (let i = 0; i < 8; i += 1) {
    if (lod && i % 2 === 1) continue;
    const a = i * 45 + 12 + (hash3(i, 2, 1) - 0.5) * 12;
    const pts = [vadd([0, 5.2, 0], cyl(2.7, a)), vadd([0, 4.1, 0], cyl(4.4, a + 3)), vadd([0, 2.7, 0], cyl(6.1, a + 8)), vadd([0, 1.2, 0], cyl(7.5, a + 13)), vadd([0.02, 0.04, 0], cyl(8.5, a + 19))];
    for (let j = 0; j < pts.length - 1; j += 1) {
      addTaper(vcol, { a: pts[j], b: pts[j + 1], r0: 1.42 - j * 0.27, r1: 1.18 - j * 0.27, sides: 6, phase: i + j * 0.3, color: vary(mixc(p.bark[j % 3], p.moss[0], j >= 2 ? 0.5 : 0.12), rnd, 0.1), capStart: false, capEnd: false });
      if (!lod) {
        // ridge crest along the top of each root segment + moss patch
        const mid = vlerp(pts[j], pts[j + 1], 0.5);
        addTaper(vcol, { a: vadd(mid, [0, 0.55 - j * 0.05, 0]), b: vlerp(vadd(pts[j], [0, 0.65, 0]), vadd(pts[j + 1], [0, 0.5, 0]), 0.72), r0: 0.42 - j * 0.07, r1: 0.3 - j * 0.05, sides: 4, phase: i * 0.7, color: vary(mixc(p.barkRidge, p.barkMoss, 0.35 + 0.25 * j), rnd, 0.12), capStart: false, capEnd: false });
        if (j % 2 === 0) addBlob(vcol, { center: [pts[j + 1][0] * 0.9, pts[j + 1][1] + 0.62, pts[j + 1][2] * 0.9], radii: [0.72, 0.32, 0.62], seg: 6, rings: 3, color: vary(p.moss[j % 2], rnd, 0.1), rot: [0, a, 0] });
      }
    }
  }
  // root-collar buttress fins around the trunk foot
  if (!lod) for (let i = 0; i < 12; i += 1) {
    const a = i * 30 + 7; const [bx, bz] = pos(3.85, a);
    addTaper(vcol, { a: [Math.cos(a * DEG) * 3.2, 0.25, Math.sin(a * DEG) * 3.2], b: [bx * 0.92, 2.2 + 0.5 * hash3(i, 1, 2), bz * 0.92], r0: 0.56, r1: 0.3, sides: 4, phase: i * 0.5, color: vary(mixc(p.barkRidge, p.bark[1], 0.4), rnd, 0.12), capStart: false, capEnd: false });
  }
  // trunk (twisted 10-gon lathe) with deep bark furrows + tier rings + knots
  const prof = [[4.3, 0], [3.85, 2.4], [3.45, 5.6], [3.0, 9.6], [2.62, 14.2], [2.28, 19.2], [1.94, 24.4], [1.55, 29.4], [1.05, 33.4], [0.5, 36.4], [0.02, 38.4]];
  addLathe(vcol, {
    profile: prof, sides: 10, rFn: (i) => i * 0.17,
    colFn: (t, u) => {
      const f = Math.sin(u * 6.28 * 5 + t * 34);
      const c = mixc(p.bark[2], p.bark[1], 0.35 + 0.3 * f + 0.4 * t);
      return vary(mixc(c, p.barkRidge, 0.5 * Math.max(0, -f)), rnd, 0.08);
    }, capTop: false, capBottom: false,
  });
  if (!lod) {
    // bark tier rings where branch tiers emerge + moss moss-belt at foot + dark hollow knots
    for (const [ry, rr] of [[10.9, 3.02], [16.1, 2.46], [21.3, 2.06], [26.5, 1.68], [31.1, 1.28]]) {
      addRing(vcol, { x: 0, y: ry, z: 0, R: rr + 0.04, r: 0.22, sides: 10, tube: 4, color: vary(mixc(p.bark[1], p.barkRidge, 0.35), rnd, 0.1) });
      addRing(vcol, { x: 0, y: ry - 0.32, z: 0, R: rr + 0.06, r: 0.11, sides: 10, tube: 4, color: vary(mixc(p.barkMoss, p.moss[0], 0.4), rnd, 0.1) });
    }
    addRing(vcol, { x: 0, y: 2.6, z: 0, R: 3.72, r: 0.24, sides: 10, tube: 4, color: vary(p.barkMoss, rnd, 0.12) });
    for (let k = 0; k < 5; k += 1) {
      const ka = k * 72 + 18; const ky = 6.0 + k * 3.4; const kr = 3.55 - ky * 0.078;
      const [hx, hz] = pos(kr * 0.94, ka);
      addBlob(vcol, { center: [hx, ky, hz], radii: [0.62, 0.95 + 0.24 * (k % 2), 0.5], seg: 6, rings: 4, color: hex('#1f1710'), rot: [0, -(ka), 0], colorFn: (c, n) => scalec(hex('#1f1710'), 0.7 + 0.6 * clamp01(-n[0] * 0.5 + 0.5)) });
      addRing(vcol, { x: hx * 1.03, y: ky, z: hz * 1.03, R: 0.62, r: 0.14, sides: 8, tube: 4, color: vary(mixc(p.bark[1], p.barkRidge, 0.3), rnd, 0.1) });
    }
  }
  // spiralling bark ridge vines (thicker at base, mossy upper reaches)
  if (!lod) for (let i = 0; i < 8; i += 1) {
    const a0 = i * 46.4; let prev = null;
    for (let k = 0; k <= 8; k += 1) {
      const y = 2.2 + k * 3.3; const rr = 4.28 - 0.094 * y + 0.18; const a = a0 + k * 13;
      const pt = [Math.cos(a * DEG) * rr, y, Math.sin(a * DEG) * rr];
      if (prev) addTaper(vcol, { a: prev, b: pt, r0: 0.44 - k * 0.025, r1: 0.38 - k * 0.025, sides: 5, phase: i + k * 0.2, color: vary(mixc(p.barkRidge, p.moss[1], k > 5 ? 0.55 : 0.08 + 0.15 * (k / 8)), rnd, 0.11), capStart: k === 1, capEnd: false });
      prev = pt;
    }
  } else {
    // LOD1: keep a simplified set of ridges
    for (let i = 0; i < 4; i += 1) {
      const a0 = i * 92; let prev = null;
      for (let k = 0; k <= 4; k += 1) {
        const y = 2.5 + k * 7.0; const rr = 4.26 - 0.094 * y + 0.18; const a = a0 + k * 26;
        const pt = [Math.cos(a * DEG) * rr, y, Math.sin(a * DEG) * rr];
        if (prev) addTaper(vcol, { a: prev, b: pt, r0: 0.44, r1: 0.34, sides: 5, phase: i, color: vary(mixc(p.barkRidge, p.moss[1], k > 2 ? 0.5 : 0.1), rnd, 0.1), capStart: false, capEnd: false });
        prev = pt;
      }
    }
  }

  // branch tiers with leaf plates: 6 tiers, sunlit top sprays + shadowed underside sprays + draped blades
  const tiers = [[11.0, 6.4, 6], [15.6, 5.7, 6], [20.2, 4.9, 6], [24.6, 4.1, 5], [28.6, 3.3, 5], [32.2, 2.5, 4]];
  tiers.forEach(([ty, blen, nb], ti) => {
    for (let i = 0; i < nb; i += 1) {
      if (lod && i % 3 === 1) continue;
      const a = ti * 37 + i * (360 / nb) + 14;
      const trunkR = 4.3 - 0.094 * ty;
      const p0 = [Math.cos(a * DEG) * trunkR * 0.7, ty, Math.sin(a * DEG) * trunkR * 0.7];
      const p1 = [Math.cos(a * DEG) * (trunkR + blen * 0.45), ty + blen * 0.16, Math.sin(a * DEG) * (trunkR + blen * 0.45)];
      const p2 = [Math.cos(a * DEG) * (trunkR + blen * 0.85), ty + blen * 0.42, Math.sin(a * DEG) * (trunkR + blen * 0.85)];
      addTaper(vcol, { a: p0, b: p1, r0: 0.9 - ti * 0.06, r1: 0.62 - ti * 0.045, sides: 6, color: vary(mixc(p.bark[1], p.bark[0], 0.3), rnd, 0.1), capStart: false, capEnd: false });
      addTaper(vcol, { a: p1, b: p2, r0: 0.62 - ti * 0.045, r1: 0.26, sides: 6, color: vary(p.bark[0], rnd, 0.1), capStart: false, capEnd: false });
      // knuckle knob at elbow + two twig forks
      const lc = p.leaf[(ti + i) % 4];
      const lc2 = p.leaf[(ti + i + 2) % 5];
      if (!lod) {
        addBlob(vcol, { center: [p1[0], p1[1], p1[2]], radii: [0.56, 0.5, 0.56], seg: 6, rings: 3, color: vary(p.bark[2], rnd, 0.1) });
        // twigs
        const ta = a + 40 + 20 * hash3(ti, i, 2); const [t1x, t1z] = [Math.cos(ta * DEG), Math.sin(ta * DEG)];
        addTaper(vcol, { a: [p2[0], p2[1], p2[2]], b: [p2[0] + t1x * 1.7, p2[1] + 0.75, p2[2] + t1z * 1.7], r0: 0.2, r1: 0.07, sides: 5, color: vary(p.bark[2], rnd, 0.1), capStart: false, capEnd: false });
        const ta2 = a - 32; const [t2x, t2z] = [Math.cos(ta2 * DEG), Math.sin(ta2 * DEG)];
        addTaper(vcol, { a: [p1[0], p1[1] + 0.2, p1[2]], b: [p1[0] + t2x * 1.4, p1[1] + 1.15, p1[2] + t2z * 1.4], r0: 0.17, r1: 0.06, sides: 5, color: vary(p.bark[1], rnd, 0.1), capStart: false, capEnd: false });
      }
      // foliage clumps: big mass + upper lit cushion + lower shadow skirt (flat, layered)
      const rad = 2.25 - ti * 0.16;
      leafMound(p2[0] * 0.97, p2[1] + 0.42, p2[2] * 0.97, rad, 1.05 - ti * 0.05, rad * 0.9, lc, 7, 4, 0.55);
      leafMound(p2[0] * 1.1 + 0.95, p2[1] + 0.02, p2[2] * 1.1 + 0.75, rad * 0.72, 0.72, rad * 0.66, lc2, 6, 3, 0.5);
      leafMound(p2[0] * 1.03 - 0.9, p2[1] + 0.25, p2[2] * 1.03 - 0.85, rad * 0.7, 0.62, rad * 0.62, p.leaf[(ti + i) % 2], 6, 3, 0.62);
      if (!lod) {
        // leaf plate sprays: sunlit fan over the top, flat shelf spray outward, darker droop blades underneath
        leafSpray(p2[0] * 0.98, p2[1] + 1.25, p2[2] * 0.98, a + (hash3(ti, i, 5) - 0.5) * 30, 5, 2.35 - ti * 0.14, 1.05 - ti * 0.06, ti * 10 + i, 30, 0.32);
        leafSpray(p2[0] * 1.16, p2[1] + 0.35, p2[2] * 1.16, a + 65, 4, 2.1 - ti * 0.12, 0.95 - ti * 0.05, ti * 10 + i + 5, 8, 0.5);
        leafSpray(p2[0] * 1.08, p2[1] - 0.15, p2[2] * 1.08, a - 80, 3, 1.75 - ti * 0.1, 0.8, ti * 10 + i + 9, -24, 0.62);
        leafSpray(p1[0], p1[1] + 0.62, p1[2], a + 15, 3, 1.6, 0.78, ti * 10 + i + 13, 34, 0.3);
      }
      // hanging golden sun-orb lanterns under outer branches (string + main orb + small companion)
      if (!lod && (i + ti) % 2 === 0) {
        const ox = p2[0] * 1.02, oy = p2[1], oz = p2[2] * 1.02;
        addTube(vcol, { points: [[ox, oy - 0.1, oz], [ox + 0.06, oy - 1.15, oz - 0.04], [ox, oy - 1.72, oz]], radii: [0.045, 0.035, 0.03], sides: 4, color: p.vine, cap: false });
        addBlob(glow, { center: [ox, oy - 2.02, oz], radii: [0.5, 0.62, 0.5], seg: 7, rings: 4, color: mixc(p.sun, p.sunHot, 0.5) });
        addTube(vcol, { points: [[ox + 0.3, oy - 0.35, oz + 0.18], [ox + 0.62, oy - 1.1, oz + 0.3]], radii: 0.03, sides: 4, color: p.vine, cap: false });
        addBlob(glow, { center: [ox + 0.64, oy - 1.32, oz + 0.31], radii: [0.27, 0.34, 0.27], seg: 6, rings: 4, color: mixc(p.sun, p.sunHot, 0.7) });
        // little calyx cap above each orb
        addSpike(vcol, { at: [ox, oy - 1.94, oz], dir: [0, -1, 0], len: 0.26, r: 0.24, sides: 5, color: p.leaf[2], cap: false });
      }
    }
  });

  // crown: layered multi-lobed canopy with leaf-plate rim sprays + drooping blades + finial orb
  leafMound(0, 36.2, 0, 4.7, 2.5, 4.7, p.leaf[2], 9, 5, 0.5);
  leafMound(0, 37.4, 0, 3.4, 1.8, 3.4, p.leaf[3], 8, 4, 0.4);
  if (!lod) {
    for (let i = 0; i < 7; i += 1) {
      const a = i * 51.4 + 22; const [cx, cz] = pos(3.3, a);
      leafMound(cx, 35.2 + (i % 2) * 0.5, cz, 2.45, 1.35, 2.25, p.leaf[(i + 1) % 4], 7, 4, 0.55);
      leafSpray(cx * 1.12, 35.1 + (i % 2) * 0.5, cz * 1.12, a, 4, 2.3, 1.0, 90 + i, 16, 0.48);
      leafSpray(cx, 34.6, cz, a + 40, 3, 1.9, 0.85, 120 + i, -20, 0.6);
    }
    leafSpray(0, 37.6, 0, 30, 5, 2.3, 0.95, 200, 46, 0.28);
    // dangling crown tendrils
    for (let i = 0; i < 8; i += 1) {
      const a = i * 45 + 10; const [tx, tz] = pos(3.9, a);
      addTube(vcol, { points: [[tx * 0.8, 35.3, tz * 0.8], [tx, 34.2, tz], [tx * 1.06, 32.4 + (i % 2) * 0.6, tz * 1.06]], radii: [0.06, 0.045, 0.025], sides: 4, color: vary(p.vine, rnd, 0.1), cap: false });
      if (i % 2 === 0) addBlob(vcol, { center: [tx * 1.06, 32.1 + (i % 2) * 0.6, tz * 1.06], radii: [0.28, 0.42, 0.28], seg: 5, rings: 3, color: p.leaf[2] });
    }
  }
  addSpike(vcol, { at: [0, 38.8, 0], dir: [0, 1, 0], len: 2.6, r: 0.44, sides: 6, color: mixc(p.bark[1], p.leaf[3], 0.4), tipColor: p.leafGold[1], cap: false });
  if (!lod) for (let i = 0; i < 4; i += 1) {
    const a = i * 90 + 45; const [sx, sz] = pos(1.5, a);
    addTaper(vcol, { a: [Math.cos(a * DEG) * 0.9, 37.8, Math.sin(a * DEG) * 0.9], b: [sx, 40.6, sz], r0: 0.24, r1: 0.03, sides: 5, color: mixc(p.leaf[2], p.leafGold[0], 0.35) });
    addBlob(glow, { center: [sx, 40.3, sz], radii: [0.3, 0.36, 0.3], seg: 6, rings: 4, color: mixc(p.sun, p.sunHot, 0.6) });
  }
  addBlob(glow, { center: [0, 41.35, 0], radii: [0.68, 0.68, 0.68], seg: 8, rings: 5, color: p.sunHot });

  // low ferns, shrubs, grass, flowers + rocks ring around the mound
  if (!lod) {
    for (let i = 0; i < 12; i += 1) {
      const a = i * 30 + 9; const [x, z] = pos(9.15, a);
      leafMound(x, 0.42, z, 1.25, 0.62, 1.0, vary(p.moss[i % 2], rnd, 0.1), 6, 3, 0.5);
      leafSpray(x, 0.62, z, a + 30, 5, 1.15, 0.55, 300 + i, 32, 0.42);
    }
    for (let i = 0; i < 16; i += 1) {
      const a = i * 22.5 + 6; const [x, z] = pos(8.0 + (i % 3) * 0.6, a);
      for (let k = 0; k < 3; k += 1) addSpike(vcol, { at: [x, 0.14, z], dir: [(k - 1) * 0.38, 1, (k % 2) * 0.3 - 0.15], len: 0.42 + (k % 2) * 0.14, r: 0.045, sides: 4, color: vary(p.moss[(i + k) % 2], rnd, 0.12), cap: false });
    }
    const flowers = [[-5.2, 4.1], [5.6, 3.4], [4.8, -5.4], [-4.4, -5.1], [-6.8, -1.2], [6.6, 0.8], [1.4, 6.4], [-1.8, 6.9], [2.8, -6.2]];
    for (const [fx, fz] of flowers) for (let k = 0; k < 4; k += 1) {
      const fa = k * 90 + fx * 30; const fx2 = fx + Math.cos(fa * DEG) * 0.22, fz2 = fz + Math.sin(fa * DEG) * 0.22;
      addBlob(vcol, { center: [fx2, 0.42, fz2], radii: [0.13, 0.1, 0.13], seg: 5, rings: 3, color: p.flower[Math.abs(k + Math.round(fx * 2)) % 3] });
      addSpike(vcol, { at: [fx, 0.2, fz], dir: [Math.cos(fa * DEG) * 0.4, 1, Math.sin(fa * DEG) * 0.4], len: 0.26, r: 0.035, sides: 4, color: p.moss[0], cap: false });
    }
  }
  const colliders = [
    { center: [0, 6, 0], size: [7.2, 12, 7.2], label: 'trunk' },
    { center: [0, 0.8, -6.4], size: [3.6, 1.6, 3.6], label: 'root_mound' },
    { center: [0, 0.8, 6.4], size: [3.6, 1.6, 3.6], label: 'root_mound' },
    { center: [-6.4, 0.8, 0], size: [3.6, 1.6, 3.6], label: 'root_mound' },
    { center: [6.4, 0.8, 0], size: [3.6, 1.6, 3.6], label: 'root_mound' },
  ];
  return { vcol, glow, colliders };
}

// ════════════════════════════════════════════════════════════════════════════════════════════════
// 2. BASALT_CANYONS — Canyon Sentinel Spire (~46 m, footprint ~17 m)
// ════════════════════════════════════════════════════════════════════════════════════════════════
export function buildLmCanyons(lod) {
  const p = P.canyons; const rnd = rng(4202);
  const vcol = new ColourMesh(); const glow = new ColourMesh();
  const strata = (t) => {
    const bandA = Math.sin(t * 43 + 0.7) * 0.5 + 0.5;
    const bandB = Math.sin(t * 17.3 + 1.9) * 0.5 + 0.5;
    const ochre = Math.min(1, smooth(0.68, 0.86, bandA) * 0.85 + smooth(0.84, 0.96, bandB) * 0.45);
    const base = mixc(p.basalt[2], p.basalt[1], smooth(0.12, 0.78, bandB));
    const litC = mixc(base, p.basalt[3], smooth(0.5, 0.95, bandA) * 0.55);
    const oc = p.ochre[Math.floor(t * 59 + bandB * 2) % 3];
    const seam = smooth(0.9, 1.0, Math.sin(t * 97 + 0.3) * 0.5 + 0.5);
    return vary(scalec(mixc(litC, oc, ochre), 1 - 0.4 * seam), rnd, 0.09);
  };
  const chip = (x, y, z, s, col, jit = 0.36) => addRock(vcol, rnd, { x, y: Math.max(0, y - s * 0.3), z, rx: s, ry: s * 0.62, rz: s * 0.8, color: vary(col, rnd, 0.14), seg: 5, rings: 3, jit, rot: [(rnd() - 0.5) * 28, rnd() * 360, (rnd() - 0.5) * 28] });

  // stepped sand/rock plinth with worn edges, lichen patches + inner flagstones
  addLathe(vcol, {
    profile: [[7.4, 0], [7.1, 0.42], [6.3, 0.9], [6.15, 1.0], [5.05, 1.5], [4.9, 1.6], [4.2, 2.0], [3.4, 2.05]],
    sides: 9, colFn: (t, u) => vary(mixc(mixc(p.sand, p.sandDark, 0.2 + 0.45 * t), p.basalt[2], smooth(0.45, 0.85, t) * 0.75 + 0.2 * Math.max(0, Math.sin(u * 18.8))), rnd, 0.08), capTop: true, capBottom: false,
  });
  if (!lod) {
    // worn step edge blocks + lichen/sand drifts around the plinth skirts
    for (let k = 0; k < 9; k += 1) {
      const a = k * 40 + 12;
      for (const [rr, yy, ss] of [[7.18, 0.4, 0.42], [6.3, 0.94, 0.34], [5.08, 1.52, 0.3]]) {
        if (hash3(k, rr, yy) < 0.45) continue;
        const [x, z] = pos(rr, a + (hash3(k, yy, rr) - 0.5) * 18);
        chip(x, yy, z, ss * (0.7 + 0.6 * hash3(k, rr, 2)), mixc(p.basalt[2], p.sand, 0.4), 0.42);
      }
    }
    for (let k = 0; k < 7; k += 1) {
      const a = k * 51.4 + 24; const [x, z] = pos(7.9, a);
      addBlob(vcol, { center: [x, 0.12, z], radii: [1.2 + (k % 2) * 0.5, 0.18, 0.8], seg: 6, rings: 3, color: vary(p.sand, rnd, 0.08), rot: [0, a, 0] });
    }
    for (let k = 0; k < 6; k += 1) {
      const a = k * 60 + 8; const [x, z] = pos(4.95, a);
      addBlob(vcol, { center: [x, 1.56, z], radii: [0.55, 0.1, 0.4], seg: 6, rings: 3, color: vary(p.lichen, rnd, 0.1), rot: [0, a, 0] });
    }
    // cracked flagstone court on the top tier
    for (let k = 0; k < 6; k += 1) {
      const a = k * 60 + 20; const [x, z] = pos(2.9, a);
      addBox(vcol, { center: [x, 2.09, z], size: [1.15, 0.12, 0.9], bevel: 0.05, color: vary(k % 2 ? p.basalt[1] : p.sandDark, rnd, 0.1), basis: eulerBasis([0, 90 - a + 14, 0]) });
    }
  }

  // 7 columns: [x, z, r, height, tiers, leanX, leanZ] — terraced hex drums, chipped rims, side stubs, fractures
  const cols = [
    [0, 0, 3.5, 47.0, 4, 0, 0],
    [-5.2, 1.8, 2.3, 31.0, 3, -0.6, 0.3],
    [4.6, 3.2, 2.0, 26.0, 3, 0.5, 0.5],
    [3.6, -4.8, 2.1, 23.0, 2, 0.4, -0.6],
    [-3.4, -4.6, 1.8, 19.0, 2, -0.4, -0.5],
    [-6.4, -1.6, 1.5, 15.0, 2, -0.7, -0.2],
    [6.2, -1.4, 1.4, 13.0, 1, 0.7, -0.2],
  ];
  cols.forEach(([cx, cz, r, h, tiers, lx, lz], ci) => {
    if (lod && ci > 3) return;
    let y = 1.2; let ox = cx, oz = cz;
    const outAng = ci === 0 ? 35 : Math.atan2(cz, cx) / DEG;
    for (let t = 0; t < tiers; t += 1) {
      const hh = h / tiers * (t === tiers - 1 ? 1.0 : 0.9); const rr = r * (1 - 0.115 * t);
      const x = ox + lx * t * 0.6, z = oz + lz * t * 0.6;
      const phase = ci * 0.5 + t * 0.22;
      // shadow neck joint under each upper tier
      addLathe(vcol, { x, y: y - 0.22, z, profile: [[rr * 0.92, 0], [rr * 0.86, 0.22]], sides: 6, phase, colFn: () => vary(p.basaltDark, rnd, 0.12), capTop: false, capBottom: false });
      addLathe(vcol, {
        x, y, z, profile: [[rr * 1.03, 0], [rr * 1.0, hh * 0.2], [rr * 0.97, hh * 0.5], [rr * 0.94, hh * 0.78], [rr * 0.85, hh], [rr * 0.7, hh + 0.16]],
        sides: 6, phase, capTop: true, capBottom: false,
        colFn: (tt, u) => {
          const c = strata((y + tt * hh) / 47);
          const lit = Math.max(0, Math.cos((u * 6.28 + phase) - 0.7));
          return vary(mixc(c, p.basaltTop, 0.24 * lit + 0.1 * tt), rnd, 0.07);
        },
      });
      if (!lod) {
        // ochre lip band + recessed dark crevice ring (stacked drum read)
        addRing(vcol, { x, y: y + hh * 0.64, z, R: rr * 0.955, r: 0.085 + r * 0.02, sides: 6, tube: 4, color: vary(p.ochre[(ci + t) % 3], rnd, 0.1) });
        addRing(vcol, { x, y: y + 0.24, z, R: rr * 0.99, r: 0.05 + r * 0.01, sides: 6, tube: 3, color: p.basaltDark });
        // chipped rim blocks around the ledge at the top of each tier
        const nChip = 4 + Math.round(3 * hash3(ci, t, 1));
        for (let k = 0; k < nChip; k += 1) {
          const a = (k / nChip) * 360 + ci * 17 + t * 29 + hash3(ci, t, k) * 20;
          const [qx, qz] = pos(rr * (0.84 + 0.1 * hash3(ci, k, t)), a);
          chip(x + qx, y + hh - 0.02, z + qz, 0.3 + 0.28 * rr * hash3(ci, t, k + 4), k % 2 ? p.basalt[2] : mixc(p.basalt[1], p.ochre[1], 0.35), 0.42);
        }
        // vertical fracture cracks on the lit facet + dark groove
        for (let k = 0; k < 2; k += 1) {
          const a = outAng + (k ? 62 : -24) + hash3(ci, t, k + 9) * 30;
          const [fx, fz] = pos(rr * 0.955, a);
          const fh = hh * (0.42 + 0.32 * hash3(ci, t, k + 3));
          addBox(vcol, { center: [x + fx, y + hh * (0.3 + 0.28 * k), z + fz], size: [0.1 + 0.07 * rr, fh, 0.16], bevel: 0, color: p.basaltDark, basis: eulerBasis([(hash3(ci, k, t) - 0.5) * 16, 90 - a, (hash3(ci, k, t + 5) - 0.5) * 18]) });
        }
        // broken side stub column budding off the outer flank
        if (t === 0 || (t === 1 && ci <= 2)) {
          const sa = outAng + (ci % 2 ? 24 : -20) + t * 16;
          const [sx, sz] = pos(rr * 0.92, sa);
          const sh = (2.6 + 2.8 * hash3(ci, t, 2)) * (0.7 + 0.18 * r);
          const sR = rr * (0.36 + 0.12 * hash3(ci, t, 7));
          const sBase = [x + sx, y + hh * 0.06, z + sz];
          const sTop = [x + sx * 1.28 + lx * 0.3, y + hh * 0.06 + sh, z + sz * 1.28 + lz * 0.3];
          addTaper(vcol, { a: sBase, b: sTop, r0: sR, r1: sR * 0.86, sides: 6, phase: sa * DEG, color: vary(mixc(p.basalt[1], p.ochre[1], 0.25), rnd, 0.1), colorFn: (tt) => strata((y + tt * hh * 0.3 + tt * sh) / 47) });
          chip(sTop[0], sTop[1] - 0.1, sTop[2], sR * 0.7, p.basalt[2], 0.45);
        }
      }
      y += hh; void ox; void oz;
    }
    // crown cap + horns on the taller columns (chipped cap blocks around the rim)
    const topX = cx + lx * (tiers - 1) * 0.6, topZ = cz + lz * (tiers - 1) * 0.6, topR = r * (1 - 0.115 * (tiers - 1));
    if (ci <= 2) {
      for (const s of [-1, 1]) addSpike(vcol, { at: [topX + s * topR * 0.62, y - 0.05, topZ], dir: [s * 0.55 + lx * 0.3, 1, lz * 0.4], len: 2.4 + (ci === 0 ? 1.4 : 0.2), r: topR * 0.26, sides: 6, color: vary(ci === 0 ? p.horn : p.basalt[2], rnd, 0.08), tipColor: ci === 0 ? p.dust : p.basaltTop, cap: false });
      addSpike(vcol, { at: [topX, y - 0.05, topZ], dir: [lx * 0.4, 1, lz * 0.4], len: 1.6 + (ci === 0 ? 1.8 : 0.4), r: topR * 0.42, sides: 6, color: vary(p.basaltTop, rnd, 0.08), tipColor: p.dust, cap: false });
      if (!lod) for (let k = 0; k < 3; k += 1) {
        const a = k * 120 + ci * 40 + 15; const [bx, bz] = pos(topR * 0.72, a);
        chip(topX + bx, y - 0.08, topZ + bz, topR * 0.24 + 0.16, k % 2 ? p.horn : p.basalt[3], 0.4);
      }
      if (ci === 0) {
        // sentinel crown: glowing ochre beacon crystal ring around the tip
        addCrystal(glow, { at: [0, 44.0, 0], dir: [0, 1, 0], len: 4.2, r: 0.7, sides: 6, colors: [hex('#c98a2a'), hex('#ffb84a'), hex('#ffd982'), hex('#fff2cc')] });
        addRing(vcol, { x: 0, y: 41.5, z: 0, R: topR * 0.7, r: 0.2, sides: 6, tube: 4, color: p.iron });
        if (!lod) for (let k = 0; k < 4; k += 1) {
          const a = k * 90 + 25; const [ex, ez] = pos(topR * 0.92, a);
          addTaper(vcol, { a: [ex, y - 0.4, ez], b: [ex * 1.35, y + 1.2, ez * 1.35], r0: topR * 0.2, r1: 0.05, sides: 4, phase: k, color: vary(p.basalt[3], rnd, 0.1) });
        }
      }
    } else if (!lod) {
      // lower columns: chipped broken top + ragged shard
      for (let k = 0; k < 3; k += 1) {
        const a = k * 120 + ci * 35; const [bx, bz] = pos(topR * 0.6, a);
        chip(topX + bx, y - 0.05, topZ + bz, topR * 0.3 + 0.14, k % 2 ? p.basalt[2] : p.basalt[3], 0.45);
      }
      addTaper(vcol, { a: [topX + topR * 0.25, y - 0.2, topZ - topR * 0.1], b: [topX + topR * 0.55, y + 1.5 + 0.8 * hash3(ci, 1, 1), topZ - topR * 0.2], r0: topR * 0.3, r1: 0.04, sides: 5, phase: ci, color: vary(p.basalt[2], rnd, 0.12) });
    }
  });

  // fallen column drums (rest on ground exactly: hex vertex down, 4% embedded) + chipped ends + rubble
  const drums = [
    [-8.6, 5.6, 1.7, 5.4, 68, 0.1], [8.2, 6.4, 1.4, 4.2, -58, -0.04], [9.0, -5.2, 1.3, 3.6, 118, 0.06], [-7.8, -6.6, 1.5, 4.6, -128, 0],
    [2.6, 8.7, 0.95, 2.9, 42, 0.12], [-3.2, 9.2, 0.85, 2.4, -26, -0.08], [7.6, 0.6, 1.05, 3.2, 155, 0],
  ];
  const addLyingDrum = (cx, cz, r, len, yawDeg, tone) => {
    const yaw = yawDeg * DEG;
    const sy = Math.sin(yaw), cy = Math.cos(yaw);
    const dm = new ColourMesh();
    addLathe(dm, {
      profile: [[r * 0.95, 0], [r * 1.02, len * 0.14], [r * 1.0, len * 0.5], [r * 0.97, len * 0.84], [r * 0.86, len]], sides: 6, phase: Math.PI / 6,
      colFn: (t, u) => { const c = strata(0.12 + tone + t * 0.22); const lit = Math.max(0, Math.cos(u * 6.28 - 0.9)); return vary(mixc(c, p.basaltTop, 0.22 * lit), rnd, 0.08); }, capTop: true, capBottom: true,
    });
    const yoff = r * 0.96;
    for (const t of dm.tris) {
      dm.tris.indexOf(t); // no-op guard
      const tv = t.v.map(([px, py, pz]) => [cx - px * sy + py * cy, Math.max(0.0, yoff + pz), cz + px * cy + py * sy]);
      const tn = t.n.map(([nx, ny, nz]) => vnorm([-nx * sy + ny * cy, nz, nx * cy + ny * sy]));
      vcol.tris.push({ v: tv, n: tn, c: t.c });
    }
    if (!lod) {
      // end ring band + fracture seam + chips resting on the ground beside the drum
      const ex = cx + cy * len * 0.5, ez = cz + sy * len * 0.5;
      for (let k = 0; k < 3; k += 1) {
        const t = k === 0 ? 0.08 : k === 1 ? 0.88 : 0.45;
        const bx = cx + cy * len * t, bz = cz + sy * len * t;
        const px = -sy, pz = cy;
        const s = k === 2 ? 1 : (k % 2 ? (hash3(cx, cz, k) > 0.5 ? 1 : -1) : -1);
        chip(bx + px * r * 1.02 * s, 0.1, bz + pz * r * 1.02 * s, 0.34 + 0.12 * hash3(cx, k, cz), k === 1 ? p.ochre[1] : p.basalt[2], 0.42);
      }
      // broken end chunk lying by the drum foot
      chip(ex + cy * 0.7, 0.12, ez + sy * 0.7, r * 0.42, mixc(p.basalt[1], p.ochre[1], 0.3), 0.46);
    }
  };
  for (const [dx, dz, dr, dl, yaw, tone] of drums) {
    if (lod && dz < 0) continue;
    addLyingDrum(dx, dz, dr, dl, yaw, tone);
  }
  // base boulders + talus rubble pile around the plinth
  if (!lod) {
    for (let i = 0; i < 22; i += 1) {
      const a = i * 16.4 + 7; const rr = 8.1 + (i % 4) * 0.75 + rnd() * 0.4; const [x, z] = pos(rr, a);
      chip(x, 0.16, z, 0.28 + 0.42 * hash3(i, 2, 4), i % 3 === 0 ? mixc(p.basalt[1], p.sand, 0.35) : p.basalt[(i + 1) % 3], 0.34);
    }
    for (let i = 0; i < 9; i += 1) {
      const a = i * 40 + 14; const [x, z] = pos(8.0 + (i % 2) * 0.9, a);
      const bc = mixc(p.basalt[1], p.sand, 0.3);
      addRock(vcol, rnd, { x, z, rx: 1.05 + rnd() * 0.5, ry: 0.72 + rnd() * 0.38, rz: 0.95, color: vary(mixc(p.basalt[1], p.sand, 0.3), rnd, 0.1), seg: 6, rings: 3, jit: 0.3, colorFn: (c, nn) => scalec(mixc(bc, p.basaltTop, clamp01(nn[1]) * 0.3), 0.8 + 0.25 * clamp01(nn[1] * 0.5 + 0.5)) });
    }
    for (let i = 0; i < 8; i += 1) {
      const a = i * 45 + 22; const [x, z] = pos(9.6 + (i % 2) * 0.8, a);
      addBlob(vcol, { center: [x, 0.1, z], radii: [1.0 + (i % 2) * 0.4, 0.16, 0.7], seg: 6, rings: 3, color: vary(p.sand, rnd, 0.08), rot: [0, a, 0] });
    }
    // dry lichen / scrub tufts
    for (let i = 0; i < 12; i += 1) {
      const a = i * 30 + 9; const [x, z] = pos(2.5 + (i % 4) * 1.6, a);
      for (let k = 0; k < 3; k += 1) addSpike(vcol, { at: [x, 2.06, z], dir: [(k - 1) * 0.4, 1, (k % 2) * 0.3 - 0.15], len: 0.34, r: 0.04, sides: 4, color: vary(p.lichen, rnd, 0.12), cap: false });
    }
  }
  // carved banner poles at the approach (+Z) with ochre pennants on stone cairns
  if (!lod) for (const s of [-1, 1]) {
    addBanner(vcol, { x: s * 5.2, y: 0.8, z: 7.8, h: 4.6, faceDeg: 0, cloth: p.ochre[1], trim: p.basalt[1], pole: p.iron, w: 1.0, clothLen: 2.2, gold: p.horn });
    for (let k = 0; k < 3; k += 1) chip(s * 5.2 + (k - 1) * 0.28, 0.1 + 0.02 * k, 7.8 + (k % 2) * 0.28, 0.4 - k * 0.06, k ? p.basalt[2] : p.sandDark, 0.38);
  }
  const colliders = cols.filter((_, i) => i <= 4).map(([cx, cz, r], i) => ({ center: [cx, 5, cz], size: [r * 1.8, 10, r * 1.8], label: `column_${i}` }))
    .concat([{ center: [0, 2.0, 0], size: [11, 4, 11], label: 'plinth' }]);
  return { vcol, glow, colliders };
}

// ════════════════════════════════════════════════════════════════════════════════════════════════
// 3. CRYSTAL_HIGHLANDS — Highland Crystal Spire (~42 m, footprint ~15 m), cyan/violet glow
// ════════════════════════════════════════════════════════════════════════════════════════════════
export function buildLmCrystal(lod) {
  const p = P.crystal; const rnd = rng(4303);
  const vcol = new ColourMesh(); const glow = new ColourMesh();
  const chip = (x, y, z, s, col, jit = 0.38) => addRock(vcol, rnd, { x, y: Math.max(0, y - s * 0.32), z, rx: s, ry: s * 0.6, rz: s * 0.82, color: vary(col, rnd, 0.13), seg: 5, rings: 3, jit, rot: [(rnd() - 0.5) * 26, rnd() * 360, (rnd() - 0.5) * 26] });
  // helper: sliver crystal hugging a main crystal face (reads as a split secondary facet)
  const sliver = (at, dir, len, r, cols, phase = 0) => addCrystal(vcol, { at, dir, len, r, sides: 4, colors: cols, phase, taper: 0.55 });

  // 3-tier octagonal stone plinth with worn steps, chipped corners, carved rune ring + moss pads
  const nSides = 8;
  addLathe(vcol, { profile: [[6.3, 0], [6.12, 0.46], [5.55, 0.55], [5.5, 0.68], [5.42, 1.12], [4.75, 1.2], [4.68, 1.32], [4.6, 1.76], [3.9, 1.82]], sides: nSides, phase: 22.5 * DEG, colFn: (t, u) => vary(mixc(mixc(p.stone[1], p.stone[0], clamp01(t) + 0.14 * Math.sin(u * 25)), p.stoneDark, 0.35 * Math.max(0, -Math.sin(u * 25 * 2 + t * 6))), rnd, 0.08), capTop: true, capBottom: false });
  if (!lod) {
    // step-face chips, frost/moss pads, cracked flagstones and a glowing rune band on the middle tier
    for (let k = 0; k < 8; k += 1) {
      const a = k * 45 + 8;
      for (const [rr, yy, ss] of [[6.12, 0.42, 0.36], [5.44, 1.06, 0.3], [4.66, 1.62, 0.26]]) {
        if (hash3(k, rr, yy) < 0.4) continue;
        const [x, z] = pos(rr, a + (hash3(k, rr, yy) - 0.5) * 18);
        chip(x, yy, z, ss * (0.8 + 0.7 * hash3(k, yy, rr)), mixc(p.stone[2], p.stoneDark, 0.4), 0.42);
      }
      const ma = k * 45 + 24; const [mx, mz] = pos(5.02, ma);
      addBlob(vcol, { center: [mx, 1.26, mz], radii: [0.72, 0.14, 0.5], seg: 6, rings: 3, color: vary(p.moss, rnd, 0.1), rot: [0, ma, 0] });
    }
    // rune band segments set into the middle riser faces
    for (let k = 0; k < 8; k += 1) {
      const a = k * 45 + 22.5 + 22.5; const [rx, rz] = pos(5.62, a);
      addBox(glow, { center: [rx, 0.84, rz], size: [1.18, 0.2, 0.1], bevel: 0.025, color: mixc(p.glowA, p.glowB, k % 2 ? 0.55 : 0.15), basis: eulerBasis([0, 90 - a, 0]) });
      const [fx, fz] = pos(3.8, a + 12);
      addBox(vcol, { center: [fx, 1.87, fz], size: [0.9, 0.12, 0.62], bevel: 0.045, color: vary(p.stone[k % 3], rnd, 0.1), basis: eulerBasis([0, 90 - a, 0]) });
    }
    for (let k = 0; k < 6; k += 1) {
      const a = k * 60 + 18; const [fx, fz] = pos(2.7, a);
      addBox(vcol, { center: [fx, 1.86, fz], size: [1.25, 0.11, 0.72], bevel: 0.04, color: vary(k % 2 ? p.stone[0] : p.stoneDark, rnd, 0.09), basis: eulerBasis([0, -a + 18, 0]) });
    }
  }
  // 8 standing rune stones around the middle tier (chipped, moss caps, glow inlays + small flanking shards)
  for (let i = 0; i < nSides; i += 1) {
    if (lod && i % 2 === 1) continue;
    const a = i * 45 + 22.5; const [x, z] = pos(5.55, a);
    const tilt = eulerBasis([(hash3(i, 1, 1) - 0.5) * 10, 90 - a, (hash3(i, 3, 2) - 0.5) * 6]);
    addBox(vcol, { center: [x, 1.9, z], size: [0.95, 2.1, 0.55], bevel: 0.1, color: vary(p.stone[i % 3], rnd, 0.09), basis: tilt });
    addBox(vcol, { center: [x * 1.03, 1.15, z * 1.03], size: [0.78, 0.38, 0.62], bevel: 0.07, color: vary(p.stone[1], rnd, 0.1), basis: eulerBasis([0, 90 - a, 0]) });
    addBox(glow, { center: [x * 0.93, 2.05, z * 0.93], size: [0.18, 1.1, 0.22], bevel: 0.03, color: mixc(p.glowA, p.glowB, (i % 3) / 3), basis: eulerBasis([0, 90 - a, 0]) });
    addBox(glow, { center: [x * 0.93, 2.78, z * 0.93], size: [0.34, 0.14, 0.22], bevel: 0.03, color: p.rune, basis: eulerBasis([0, 90 - a, 0]) });
    addBlob(vcol, { center: [x * 0.97, 3.0, z * 0.97], radii: [0.5, 0.22, 0.42], seg: 6, rings: 3, color: vary(p.moss, rnd, 0.1) });
    if (!lod) {
      for (const s of [-1, 1]) {
        const sa = a + s * 13; const [cx, cz] = pos(5.35, sa);
        addCrystal(vcol, { at: [cx, 1.2, cz], dir: vnorm([Math.cos(sa * DEG) * 0.5, 1, Math.sin(sa * DEG) * 0.5]), len: 1.15 + 0.5 * hash3(i, s + 2, 4), r: 0.26, sides: 5, colors: i % 2 ? p.crystal : p.crystalViolet, phase: i + s });
      }
      chip(x * 1.05 + 0.3, 0.95, z * 1.05, 0.24, p.stoneDark, 0.42);
    }
  }
  // giant crystals: main spire cluster + 6 leaning satellites (mixed deep cyan / violet, secondary facets)
  const mainC = [p.crystal[0], p.crystal[1], p.crystal[2], p.crystal[3]];
  const mainV = [p.crystalViolet[0], p.crystalViolet[1], p.crystalViolet[2], p.crystalViolet[3]];
  const mainT = [p.crystalTeal[0], p.crystalTeal[1], p.crystalTeal[2], p.crystalTeal[3]];
  const cry = [
    { x: 0, z: 0, y: 1.8, dir: [0.05, 1, 0.02], len: 37.6, r: 3.05, c: p.crystal, sides: 7 },
    { x: -2.3, z: 1.2, y: 1.8, dir: [-0.24, 1, 0.1], len: 22.0, r: 1.55, c: p.crystalViolet, sides: 6 },
    { x: 2.4, z: 1.0, y: 1.8, dir: [0.26, 1, 0.08], len: 19.5, r: 1.35, c: p.crystal, sides: 6 },
    { x: 1.4, z: -2.4, y: 1.8, dir: [0.12, 1, -0.26], len: 17.0, r: 1.25, c: p.crystalViolet, sides: 6 },
    { x: -1.8, z: -2.0, y: 1.8, dir: [-0.2, 1, -0.22], len: 14.5, r: 1.1, c: p.crystal, sides: 5 },
    { x: 3.6, z: -1.6, y: 1.8, dir: [0.46, 1, -0.2], len: 11.0, r: 0.95, c: p.crystal, sides: 5 },
    { x: -3.7, z: -1.3, y: 1.8, dir: [-0.5, 1, -0.14], len: 10.0, r: 0.95, c: p.crystalViolet, sides: 5 },
  ];
  for (const [ci, k] of cry.entries()) {
    if (lod && ci > 4) continue;
    addCrystal(vcol, { at: [k.x, k.y, k.z], dir: vnorm(k.dir), len: k.len, r: k.r, sides: k.sides, colors: k.c, phase: ci * 0.7, taper: 0.68 });
    // dark root collar at the plinth socket
    for (let s = 0; s < 3; s += 1) {
      const a = ci * 47 + s * 120 + 20; const [dx, dz] = pos(k.r * 0.86, a);
      addCrystal(vcol, { at: [k.x + dx, k.y - 0.05, k.z + dz], dir: vnorm([dx * 0.9, 1.8, dz * 0.9]), len: 2.4 + s * 0.8 + (ci === 0 ? 1.2 : 0), r: k.r * 0.25 + 0.16, sides: 5, colors: s % 2 ? k.c : mainV, phase: s + ci });
    }
    if (!lod) {
      // secondary facets: slivers along the shaft + twin sprout partway up + mid-collar shards
      const d = vnorm(k.dir);
      const ref = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
      const u = vnorm(vcross(ref, d)); const v = vcross(d, u);
      for (let s = 0; s < 3; s += 1) {
        const a = ci * 1.3 + s * 2.1 + 0.4;
        const off = [u[0] * Math.cos(a) * k.r * 0.62 + v[0] * Math.sin(a) * k.r * 0.62, 0, u[2] * Math.cos(a) * k.r * 0.62 + v[2] * Math.sin(a) * k.r * 0.62];
        const t0 = 0.16 + 0.16 * s;
        const at = [k.x + d[0] * k.len * t0 + off[0], k.y + d[1] * k.len * t0 + off[1], k.z + d[2] * k.len * t0 + off[2]];
        const sd = vnorm([d[0] + off[0] * 0.18, d[1], d[2] + off[2] * 0.18]);
        sliver(at, sd, k.len * (0.2 + 0.09 * s), k.r * (0.34 - 0.05 * s), [k.c[0], k.c[1], k.c[2], k.c[3]], s + ci);
      }
      // twin sprout breaking out sideways from the shaft
      const sa = ci * 70 + 40; const [sx, sz] = [Math.cos(sa * DEG), Math.sin(sa * DEG)];
      const tSpr = 0.34 + 0.1 * (ci % 3);
      const sprBase = [k.x + d[0] * k.len * tSpr + sx * k.r * 0.55, k.y + d[1] * k.len * tSpr, k.z + d[2] * k.len * tSpr + sz * k.r * 0.55];
      addCrystal(vcol, { at: sprBase, dir: vnorm([d[0] * 1.2 + sx * 0.72, d[1], d[2] * 1.2 + sz * 0.72]), len: k.len * 0.26 + 1.4, r: k.r * 0.42, sides: 5, colors: k.c, phase: ci + 2 });
      // glowing fissure sliver peeking along one facet of the two tallest crystals
      if (ci <= 2) {
        const ga = ci * 1.9 + 0.8;
        const goff = [u[0] * Math.cos(ga) * k.r * 0.86 + v[0] * Math.sin(ga) * k.r * 0.86, 0, u[2] * Math.cos(ga) * k.r * 0.86 + v[2] * Math.sin(ga) * k.r * 0.86];
        addCrystal(glow, { at: [k.x + d[0] * k.len * 0.22 + goff[0], k.y + d[1] * k.len * 0.22 + goff[1], k.z + d[2] * k.len * 0.22 + goff[2]], dir: d, len: k.len * 0.34, r: k.r * 0.22, sides: 4, colors: [p.glowA, mixc(p.glowA, hex('#ffffff'), 0.5), hex('#ffffff'), hex('#ffffff')], phase: ga });
      }
    }
  }
  // inner glow crystals: bright emissive shards growing between the big ones (cyan → violet-white hot)
  const gl = [
    { x: -0.4, z: 2.7, dir: [-0.1, 1, 0.3], len: 12.5, r: 0.86, c: p.glowA }, { x: 1.7, z: 2.7, dir: [0.3, 1, 0.28], len: 9.0, r: 0.68, c: p.glowB },
    { x: -2.9, z: -0.6, dir: [-0.36, 1, -0.05], len: 8.5, r: 0.64, c: p.glowB }, { x: 0.2, z: -3.1, dir: [0.02, 1, -0.35], len: 9.5, r: 0.68, c: p.glowA },
    { x: 3.0, z: 1.2, dir: [0.42, 1, 0.15], len: 6.4, r: 0.55, c: p.glowA },
    { x: -1.1, z: 3.5, dir: [-0.28, 1, 0.36], len: 5.2, r: 0.44, c: p.glowA }, { x: 0.9, z: 3.7, dir: [0.18, 1, 0.42], len: 4.6, r: 0.4, c: p.glowB },
    { x: -3.6, z: 1.6, dir: [-0.5, 1, 0.2], len: 4.8, r: 0.42, c: p.glowA }, { x: 3.8, z: -0.2, dir: [0.6, 1, -0.1], len: 4.2, r: 0.38, c: p.glowB },
  ];
  for (const [gi, k] of gl.entries()) {
    if (lod && gi % 2 === 1) continue;
    addCrystal(glow, { at: [k.x, 1.8, k.z], dir: vnorm(k.dir), len: k.len, r: k.r, sides: 5, colors: [k.c, mixc(k.c, hex('#ffffff'), 0.5), hex('#ffffff'), hex('#ffffff')], phase: gi * 1.3, taper: 0.66 });
  }
  // small base crystals (vcol, mixed cyan/violet/teal, graded sizes) + tiny glow needle shards + rubble stones
  if (!lod) {
    for (let i = 0; i < 22; i += 1) {
      const a = i * 16.4 + 8; const rr = 4.1 + (i % 4) * 0.62 + 0.3 * hash3(i, 1, 3); const [x, z] = pos(rr, a);
      const cc = i % 3 === 0 ? p.crystalViolet : (i % 3 === 1 ? p.crystal : p.crystalTeal);
      const ln = 1.0 + (i % 4) * 0.62 + 0.5 * hash3(i, 2, 5);
      addCrystal(vcol, { at: [x, 1.15, z], dir: vnorm([x * 0.34 + (hash3(i, 3, 1) - 0.5) * 0.5, 1.5, z * 0.34 + (hash3(i, 4, 2) - 0.5) * 0.5]), len: ln, r: 0.24 + 0.13 * (i % 3), sides: 5, colors: cc, phase: i * 0.8 });
      if (i % 3 === 0) {
        const sa = a + 9; const [gx, gz] = pos(rr + 0.35, sa);
        addCrystal(glow, { at: [gx, 1.2, gz], dir: vnorm([gx * 0.4, 1.6, gz * 0.4]), len: 1.2 + 0.6 * hash3(i, 3, 7), r: 0.16, sides: 4, colors: [p.glowA, mixc(p.glowA, hex('#ffffff'), 0.6), hex('#ffffff'), hex('#ffffff')], phase: i });
      }
    }
    for (let i = 0; i < 8; i += 1) {
      const a = i * 45 + 30; const [x, z] = pos(3.55, a);
      addCrystal(vcol, { at: [x, 1.82, z], dir: vnorm([x * 0.45, 1.1, z * 0.45]), len: 1.5 + 0.5 * (i % 2), r: 0.3, sides: 5, colors: i % 2 ? p.crystalViolet : p.crystalTeal, phase: i + 3 });
    }
  }
  for (let i = 0; i < (lod ? 5 : 16); i += 1) {
    const a = i * 22.5 + 4; const [x, z] = pos(6.4, a);
    const rk = mixc(p.stoneDark, i % 3 === 0 ? p.crystal[0] : p.stone[1], i % 3 === 0 ? 0.35 : 0.4);
    addRock(vcol, rnd, { x, z, rx: 0.7 + rnd() * 0.45, ry: 0.48 + rnd() * 0.16, rz: 0.66, color: vary(rk, rnd, 0.13), seg: 5, rings: 3, jit: 0.32 });
  }
  const colliders = [
    { center: [0, 1.2, 0], size: [12.2, 2.4, 12.2], label: 'plinth' },
    { center: [0, 9, 0], size: [6.4, 18, 6.4], label: 'crystal_cluster' },
    { center: [-3.4, 6, 1.4], size: [3.2, 12, 3.2], label: 'crystal_shard' },
    { center: [3.5, 6, 1.2], size: [3.2, 12, 3.2], label: 'crystal_shard' },
    { center: [1.6, 6, -3.2], size: [3.0, 12, 3.0], label: 'crystal_shard' },
  ];
  return { vcol, glow, colliders };
}

// ════════════════════════════════════════════════════════════════════════════════════════════════
// 4. ASH_RIFT — Ashen Rift Monolith: a 44 m cracked sword-monolith chained to the ground
// ════════════════════════════════════════════════════════════════════════════════════════════════
export function buildLmAsh(lod) {
  const p = P.ash; const rnd = rng(4404);
  const vcol = new ColourMesh(); const glow = new ColourMesh();
  const TILT = -7; // lean back 7° (top toward -Z)
  const blade = new ColourMesh();
  const bl = new ColourMesh();
  const gl = new ColourMesh(); // local glow mesh, tilted with the blade
  const TL = eulerBasis([TILT, 0, 0]);
  const tf = (q) => applyBasis(TL, q);
  const addT = (dst, src) => { for (const t of src.tris) dst.tris.push({ v: t.v.map(tf), n: t.n.map((nn) => vnorm(tf(nn))), c: t.c }); };
  const chipLocal = (dst, x, y, z, s, col) => addBlob(dst, { center: [x, y, z], radii: [s, s * 0.62, s * 0.8], seg: 5, rings: 3, color: vary(col, rnd, 0.14), rot: [(rnd() - 0.5) * 40, rnd() * 360, (rnd() - 0.5) * 40], jitter: (sx, sy, sz) => 1 + 0.3 * Math.sin(sx * 4 + sy * 3 + sz * 2) });
  // blade radius profile (local y from guard top 0 → 43.2), used to seat fullers/runes/edges flush on the surface
  const PROF = [[0, 2.35], [4.2, 2.56], [9.0, 2.48], [14.0, 2.32], [20.0, 2.12], [26.0, 1.9], [32.0, 1.64], [37.0, 1.32], [40.5, 0.92], [43.2, 0.5]];
  const rAt = (y) => {
    if (y <= PROF[0][0]) return PROF[0][1];
    for (let k = 0; k + 1 < PROF.length; k += 1) { const [y0, r0] = PROF[k], [y1, r1] = PROF[k + 1]; if (y <= y1) return r0 + (r1 - r0) * ((y - y0) / (y1 - y0)); }
    return PROF[PROF.length - 1][1];
  };
  const halfW = (y) => 1.15 * rAt(y), halfT = (y) => 0.42 * rAt(y);

  // ── CROSSGUARD (local around y = 6.0, tilted with blade) ──────────────────────────────────────
  addBox(blade, { center: [0, 6.0, 0], size: [11.2, 1.9, 2.2], bevel: 0.24, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(p.blade[1], p.ash[2], 0.35) : f.axis === 1 && f.s === -1 ? scalec(p.blade[0], 0.7) : vary(p.blade[0], rnd, 0.08)) });
  // iron straps + bevel highlight lips along the guard top/bottom
  for (const sx of [-3.4, 0, 3.4]) addBox(blade, { center: [sx, 6.0, 0], size: [0.52, 2.04, 2.32], bevel: 0.1, color: (f) => (f.axis === 1 && f.s === 1 ? p.ironHi : p.iron) });
  for (const sz of [-1, 1]) {
    addBox(blade, { center: [0, 6.0, sz * 1.12], size: [2.15, 2.15, 0.34], bevel: 0.14, color: vary(p.blade[2], rnd, 0.08), basis: eulerBasis([0, 0, 45]) });
    addCrystal(gl, { at: [0, 6.0, sz * 1.24], dir: [0, 0, sz], len: 0.5, r: 0.42, sides: 6, colors: [p.ember, mixc(p.ember, p.emberHot, 0.45), p.emberHot, hex('#fff0b0')], phase: 0.3 });
    // glow inlay strips along the guard face either side of the boss
    for (const sx of [-1, 1]) addBox(gl, { center: [sx * 2.05, 6.0, sz * 1.13], size: [1.5, 0.2, 0.1], bevel: 0.03, color: mixc(p.ember, p.emberHot, 0.35) });
    // top/bottom chamfer wear strips
    addBox(blade, { center: [0, 6.0 + (sz > 0 ? 0.98 : -0.98), sz * 0.55], size: [8.6, 0.16, 0.85], bevel: 0.06, color: vary(p.blade[3], rnd, 0.08) });
  }
  // quillons: horned blocks + spikes + chips + dangling ring links
  for (const s of [-1, 1]) {
    addBox(blade, { center: [s * 5.9, 6.0, 0], size: [1.5, 3.0, 2.6], bevel: 0.22, color: (f) => (f.axis === 1 && f.s === 1 ? p.blade[2] : p.blade[1]) });
    addBox(blade, { center: [s * 6.15, 6.0, 0], size: [0.55, 1.5, 2.86], bevel: 0.12, color: p.iron });
    addSpike(blade, { at: [s * 6.4, 6.2, 0], dir: [s * 0.75, 0.65, 0], len: 3.2, r: 0.55, sides: 6, color: p.blade[2], tipColor: p.blade[3], cap: false });
    addSpike(blade, { at: [s * 5.3, 5.2, 0], dir: [s * 0.25, -1, 0], len: 1.7, r: 0.34, sides: 5, color: p.blade[1], tipColor: p.blade[3], cap: false });
    if (!lod) {
      addSpike(blade, { at: [s * 5.6, 7.1, 0.6], dir: [s * 0.4, 0.9, 0.2], len: 1.35, r: 0.3, sides: 5, color: p.blade[2], tipColor: p.blade[3], cap: false });
      addSpike(blade, { at: [s * 5.6, 7.1, -0.6], dir: [s * 0.4, 0.9, -0.2], len: 1.15, r: 0.26, sides: 5, color: p.blade[1], tipColor: p.blade[2], cap: false });
      chipLocal(blade, s * 6.4, 7.35, 0.5, 0.34, p.blade[0]);
      chipLocal(blade, s * 6.25, 4.65, -0.5, 0.3, p.blade[0]);
      chipLocal(blade, s * 5.2, 6.9, 1.05, 0.28, p.iron);
      // hanging broken chain + ring below each quillon
      addRing(blade, { x: s * 5.45, y: 3.55, z: 0, R: 0.34, r: 0.075, sides: 8, tube: 4, color: p.ironHi });
      for (let k = 0; k < 3; k += 1) addCrystal(blade, { at: [s * 5.45, 4.75 - k * 0.44, 0], dir: [0, -1, 0], len: 0.44, r: 0.15, sides: 4, taper: 0.5, colors: [p.iron, p.iron, p.ironHi, p.ironHi], phase: k * 0.7 });
    }
  }
  // ── BLADE (6-sided lathe, squashed to blade section, jagged taper, fuller + edge rails) ────────
  addLathe(bl, {
    profile: PROF.map(([y, r]) => [r, y]), sides: 6, phase: 30 * DEG,
    colFn: (t, u) => {
      const band = Math.sin(t * 21 + 0.4) * 0.5 + 0.5;
      const c = mixc(mixc(p.blade[0], p.blade[2], 0.2 + 0.55 * t + 0.2 * Math.sin(u * 6.28 * 3 + t * 24)), p.obsidian[2], 0.25 * (1 - band));
      return vary(c, rnd, 0.08);
    }, capTop: true, capBottom: true,
  });
  const bm2 = new ColourMesh();
  for (const t of bl.tris) bm2.tris.push({ v: t.v.map((q) => [q[0] * 1.15, q[1] + 6.8, q[2] * 0.42]), n: t.n.map((nn) => vnorm([nn[0] * 0.42, nn[1], nn[2] * 1.15])), c: t.c });
  bl.tris = [];
  for (const t of bm2.tris) bl.tris.push(t);

  // fuller channel (4 tapered dark segments per face) + glow rune glyphs seated flush + pale rails
  for (const s of [-1, 1]) {
    const segs = [[11.5, 19.0], [19.0, 26.5], [26.5, 33.0], [33.0, 38.0]];
    for (const [y0, y1] of segs) {
      const yc = (y0 + y1) / 2; const ym = (y0 + y1) / 2;
      const zT = halfT(ym) * 0.985;
      addBox(bl, { center: [0, yc, s * zT], size: [0.86 - (yc - 11) * 0.018, y1 - y0, 0.14], bevel: 0.05, color: p.char });
      if (!lod) for (const rx of [-1, 1]) addBox(bl, { center: [rx * (0.5 - (yc - 11) * 0.008), yc, s * (zT - 0.02)], size: [0.16, (y1 - y0) * 0.96, 0.18], bevel: 0.05, color: vary(p.blade[2], rnd, 0.08) });
    }
    // 5 rune glyphs along the fuller (each a bar + crossbar / chevron / diamond, scaled with blade width)
    for (let g = 0; g < 5; g += 1) {
      if (lod && g % 2 === 1) continue;
      const gy = 14.6 + g * 4.6; const sc = 0.7 + 0.3 * (1 - g / 6); const zT = halfT(gy) * 0.985 + 0.1;
      const gc = mixc(p.ember, p.emberHot, 0.35 + 0.1 * g);
      addBox(gl, { center: [0, gy + 6.8, s * zT], size: [0.26 * sc, 1.45 * sc, 0.09], bevel: 0.02, color: gc });
      if (g % 3 === 0) addBox(gl, { center: [0, gy + 6.8 + 0.42, s * zT], size: [0.82 * sc, 0.2, 0.09], bevel: 0.02, color: gc });
      else if (g % 3 === 1) {
        addBox(gl, { center: [-0.24 * sc, gy + 6.8, s * zT], size: [0.2, 0.72 * sc, 0.09], bevel: 0.02, color: gc, basis: eulerBasis([0, 0, 28]) });
        addBox(gl, { center: [0.24 * sc, gy + 6.8, s * zT], size: [0.2, 0.72 * sc, 0.09], bevel: 0.02, color: gc, basis: eulerBasis([0, 0, -28]) });
      } else addBox(gl, { center: [0, gy + 6.8 + 0.36, s * zT], size: [0.5 * sc, 0.5 * sc, 0.09], bevel: 0.02, color: gc, basis: eulerBasis([0, 0, 45]) });
    }
  }
  // bright edge-wear rails + nicked edge chips (alternating chipped-in wedges + protruding burrs)
  for (const s of [-1, 1]) {
    for (let k = 0; k < 5; k += 1) {
      const y0 = 10.5 + k * 6.1, y1 = y0 + 5.7; const yc = (y0 + y1) / 2; const ym = yc + 6.8;
      const wEdge = halfW(yc - 6.8) * 0.955;
      addBox(bl, { center: [s * wEdge, yc, 0], size: [0.24 + 0.05 * (1 - k / 5), y1 - y0, halfT(yc) * 1.5], bevel: 0.07, color: vary(p.blade[3], rnd, 0.08) });
    }
    if (!lod) for (let k = 0; k < 4; k += 1) {
      const yc = 13.4 + k * 7.6; const ym = yc + 6.8; const wEdge = halfW(yc);
      // notch wedge cut + bright burr chip
      addBox(bl, { center: [s * (wEdge - 0.16), ym, 0], size: [0.42, 0.9 + 0.3 * (k % 2), halfT(yc) * 1.2], bevel: 0.05, color: p.char, basis: eulerBasis([0, 0, s * 24]) });
      addSpike(bl, { at: [s * (wEdge - 0.08), ym + 0.44, 0], dir: [s * 0.82, 0.5, 0.05], len: 0.95 + 0.4 * (k % 2), r: 0.32, sides: 4, color: p.blade[2], tipColor: p.blade[3], cap: false });
    }
  }
  // broken tip: jagged crown shards (stepped fracture, 4 uneven shards)
  addSpike(bl, { at: [0, 49.95, 0], dir: [0.04, 1, -0.02], len: 2.35, r: 0.62, sides: 5, color: p.blade[2], tipColor: p.blade[3], cap: false });
  if (!lod) {
    addSpike(bl, { at: [-0.55, 49.3, 0.1], dir: [-0.5, 1, 0.15], len: 1.75, r: 0.36, sides: 5, color: p.blade[1], tipColor: p.blade[3], cap: false });
    addSpike(bl, { at: [0.5, 49.25, -0.08], dir: [0.48, 1, -0.12], len: 1.5, r: 0.32, sides: 5, color: p.blade[2], tipColor: p.blade[3], cap: false });
    addSpike(bl, { at: [0.08, 49.0, 0.36], dir: [0.1, 1, 0.55], len: 1.15, r: 0.24, sides: 4, color: p.blade[1], tipColor: p.emberHot, cap: false });
    chipLocal(bl, -0.35, 49.4, -0.15, 0.3, p.blade[0]);
    chipLocal(bl, 0.3, 49.5, 0.15, 0.26, p.blade[0]);
  }
  // glowing edge seams near the guard (thin wedges hugging the cutting edges)
  if (!lod) for (const s of [-1, 1]) for (let g = 0; g < 3; g += 1) {
    const y = 10.5 + g * 6.4; const wE = halfW(y - 6.8) * 0.99;
    addTaper(gl, { a: [s * wE, y + 6.8, 0.1], b: [s * (wE - 0.12), y + 3.6 + 6.8, 0.1], r0: 0.12, r1: 0.04, sides: 4, color: mixc(p.ember, p.emberHot, 0.3 + g * 0.18) });
  }
  // add tilted blade + guard + local glow
  addT(vcol, blade); addT(vcol, bl); addT(glow, gl);

  // ── crater base mound (terraced ash + ember core + glowing cracks + obelisk anchors) ──────────
  addLathe(vcol, {
    profile: [[8.4, 0], [8.1, 0.4], [7.4, 0.62], [6.6, 1.0], [5.6, 1.3], [4.6, 1.52], [3.4, 1.9], [2.3, 2.32], [1.2, 2.52], [0.4, 2.6]],
    sides: 12, colFn: (t, u) => vary(mixc(mixc(p.ash[0], p.ash[1], 0.3 + 0.4 * t + 0.2 * Math.sin(u * 18.8)), p.ash[2], 0.35 * Math.max(0, Math.sin(u * 31.4 + t * 6))), rnd, 0.1), capTop: true, capBottom: false,
  });
  addLathe(glow, { x: 0, z: 0, profile: [[2.65, 2.42], [2.3, 2.6], [1.5, 2.72], [0.6, 2.76], [0.0, 2.78]], sides: 9, colFn: (t) => mixc(mixc(p.ember, p.emberHot, 0.3 + 0.4 * t), hex('#fff0b0'), 0.35 * (1 - t)), capTop: false, capBottom: false });
  if (!lod) {
    addRing(glow, { x: 0, y: 2.52, z: 0, R: 2.22, r: 0.09, sides: 14, tube: 4, color: mixc(p.ember, p.emberHot, 0.6) });
    // radial glowing cracks + raised obsidian lips in the crater bowl
    for (let k = 0; k < 6; k += 1) {
      const a = k * 60 + 18; const [x0, z0] = pos(2.9, a); const [x1, z1] = pos(5.4, a + 12);
      const ang = Math.atan2(z1 - z0, x1 - x0) / DEG; const len = Math.hypot(x1 - x0, z1 - z0);
      const mid = [(x0 + x1) / 2, 1.75, (z0 + z1) / 2];
      addBox(glow, { center: mid, size: [len, 0.1, 0.28], bevel: 0.03, color: mixc(p.ember, p.emberHot, 0.45), basis: eulerBasis([0, -ang, -8]) });
      addBox(vcol, { center: [mid[0], mid[1] + 0.08, mid[2] + 0.24], size: [len * 0.9, 0.2, 0.2], bevel: 0.06, color: vary(p.obsidian[1], rnd, 0.12), basis: eulerBasis([0, -ang, -8]) });
    }
    // ash drifts + charred obsidian rim chunks
    for (let k = 0; k < 9; k += 1) {
      const a = k * 40 + 11; const [x, z] = pos(7.9 + (k % 2) * 0.7, a);
      addBlob(vcol, { center: [x, 0.14, z], radii: [1.15 + (k % 2) * 0.5, 0.2, 0.72], seg: 6, rings: 3, color: vary(k % 2 ? p.ash[1] : p.ash[0], rnd, 0.08), rot: [0, a, 0] });
    }
    for (let k = 0; k < 14; k += 1) {
      const a = k * 25.7 + 6; const rr = 7.2 + (k % 4) * 0.55; const [x, z] = pos(rr, a);
      addRock(vcol, rnd, { x, z, y: 0.05, rx: 0.55 + 0.4 * hash3(k, 1, 4), ry: 0.5 + 0.25 * hash3(k, 2, 5), rz: 0.5, color: vary(p.obsidian[k % 3], rnd, 0.14), seg: 5, rings: 3, jit: 0.34, colorFn: (c, n) => scalec(mixc(vary(p.obsidian[1 + (k % 2)], rnd, 0.1), p.obsidianHi, clamp01(n[1]) * 0.4), 0.75 + 0.4 * clamp01(n[1] * 0.5 + 0.5)) });
    }
  }
  // 4 ground anchor obelisks + chains to the blade (rune slit + iron collar + base rubble; chains routed clear of the blade)
  for (let i = 0; i < 4; i += 1) {
    const a = i * 90 + 45; const [x, z] = pos(9.4, a);
    addLathe(vcol, { x, z, profile: [[1.25, 0], [1.1, 0.45], [0.95, 0.7], [0.76, 2.5], [0.52, 3.6], [0.24, 4.2], [0.02, 4.6]], sides: 5, phase: i, colFn: (t, u) => vary(mixc(mixc(p.obsidian[1], p.obsidian[2], t * 0.8), p.obsidianHi, 0.45 * Math.max(0, Math.sin(u * 6.28 + t * 5))), rnd, 0.1), capTop: false, capBottom: false });
    addBox(vcol, { center: [x, 2.2, z], size: [1.5, 0.46, 1.5], bevel: 0.1, color: p.ironHi, basis: eulerBasis([0, 45 + i * 90, 0]) });
    addBox(vcol, { center: [x, 0.25, z], size: [1.9, 0.5, 1.9], bevel: 0.12, color: vary(p.obsidian[1], rnd, 0.1), basis: eulerBasis([0, 45 + i * 90, 0]) });
    if (!lod) {
      // glowing rune slit on the face toward the blade + rubble around the foot
      const toC = Math.atan2(-z, -x) / DEG;
      const [rx, rz] = pos(1.02, toC);
      addBox(glow, { center: [x + rx * 0.82, 2.15, z + rz * 0.82], size: [0.16, 1.25, 0.1], bevel: 0.02, color: mixc(p.ember, p.emberHot, 0.5), basis: eulerBasis([0, 90 - toC, 0]) });
      for (let k = 0; k < 3; k += 1) {
        const ra = i * 90 + 45 + k * 50 + 15; const [qx, qz] = pos(1.55 + 0.2 * k, ra);
        addRock(vcol, rnd, { x: x + qx, z: z + qz, y: 0.05, rx: 0.42 + 0.14 * k, ry: 0.34, rz: 0.36, color: vary(p.obsidian[(k + i) % 3], rnd, 0.14), seg: 5, rings: 3, jit: 0.34 });
      }
    }
    if (!lod || i % 2 === 0) {
      const anchor = [x * 0.62, 3.6, z * 0.62];
      const topLocal = [i % 2 ? 1.45 : -1.45, 23.5 + i * 2.5, -0.2];
      const top = tf(topLocal);
      const mid = vlerp(anchor, top, 0.5); mid[1] -= 3.0;
      // push mid outward (away from blade axis) so the catenary bows away from the monolith
      const outAng = Math.atan2(z, x); mid[0] += Math.cos(outAng) * 2.6; mid[2] += Math.sin(outAng) * 2.6;
      const pts = [];
      for (let k = 0; k <= 8; k += 1) {
        const t = k / 8; const q = vlerp(vlerp(anchor, mid, t), vlerp(mid, top, t), t);
        // keep every sample outside the blade cross-section at its local height
        if (k > 0 && k < 8) {
          // inverse-tilt world point into the local blade frame (rotate X by +7°)
          const c7 = Math.cos(7 * DEG), s7 = Math.sin(7 * DEG);
          const lx = q[0], lyRaw = q[1] * c7 - q[2] * s7, lzRaw = q[1] * s7 + q[2] * c7;
          const yl = lyRaw - 6.8;
          const wL = halfW(Math.max(0, Math.min(43, yl))) * 1.06, tL = halfT(Math.max(0, Math.min(43, yl))) * 1.08;
          if (Math.abs(lx) < wL && Math.abs(lzRaw) < tL) {
            // push out through the front/back face, then tilt back to world
            const sign = lzRaw >= 0 ? 1 : -1; const nlz = sign * (tL + 0.2);
            q[0] = lx; q[1] = lyRaw * c7 + nlz * s7; q[2] = -lyRaw * s7 + nlz * c7;
          }
        }
        pts.push(q);
      }
      addTube(vcol, { points: pts, radii: 0.15, sides: 5, color: vary(p.iron, rnd, 0.12), colorFn: (l) => vary(l % 2 ? p.ironHi : p.iron, rnd, 0.12), cap: false });
      if (!lod) for (let k = 1; k < 8; k += 2) {
        const q = pts[k]; const q2 = pts[k + 1]; const tan = vnorm(vsub(q2, q));
        addCrystal(vcol, { at: vsub(q, vmul(tan, 0.2)), dir: tan, len: 0.4, r: 0.15, sides: 4, taper: 0.5, colors: l_kOdd(k) ? [p.iron, p.iron, p.ironHi, p.ironHi] : [p.iron, p.ironHi, p.obsidianHi, p.obsidianHi], phase: k });
      }
      // clamp ring where the chain meets the blade face
      const cl = tf(topLocal);
      const front = i % 2 ? 1 : -1;
      addBox(vcol, { center: tf([topLocal[0], topLocal[1], topLocal[2] + front * 0.18]), size: [0.6, 0.6, 0.34], bevel: 0.1, color: p.ironHi, basis: TL });
      void cl;
    }
  }
  // obsidian shards + basal rubble ring
  for (let i = 0; i < (lod ? 8 : 22); i += 1) {
    const a = i * 16.4 + 12; const rr = 6.0 + (i % 4) * 1.15; const [x, z] = pos(rr, a); const h = 1.2 + (i % 5) * 0.72 + 0.5 * hash3(i, 5, 3);
    addTaper(vcol, { a: [x, 0.35, z], b: [x + (hash3(i, 2, 1) - 0.5) * 1.4, 0.35 + h, z + (hash3(i, 3, 2) - 0.5) * 1.4], r0: 0.5 + 0.18 * (i % 3), r1: 0.04, sides: 5, phase: i, colorFn: (t) => mixc(vary(p.obsidian[1 + (i % 2)], rnd, 0.1), p.obsidianHi, 0.4 * t) });
  }
  if (!lod) {
    // bone / skull debris on the crater rim
    for (let i = 0; i < 7; i += 1) {
      const a = i * 51 + 30; const [x, z] = pos(6.1 + (i % 2) * 0.9, a);
      addBlob(vcol, { center: [x, 1.15 + (i % 3) * 0.18, z], radii: [0.3, 0.32, 0.36], seg: 6, rings: 3, color: vary(i % 3 === 0 ? p.bone : mixc(p.bone, p.ash[0], 0.45), rnd, 0.1), rot: [rnd() * 20, rnd() * 360, 0] });
    }
    // curved bone rib arcs poking from the ash near the front (weathered)
    for (const s of [-1, 1]) {
      const pts = [[s * 4.6, 1.3, 4.2], [s * 3.9, 2.3, 4.9], [s * 2.9, 2.8, 5.2], [s * 1.8, 2.6, 5.3]];
      for (let j = 0; j + 1 < pts.length; j += 1) addTaper(vcol, { a: pts[j], b: pts[j + 1], r0: 0.26 - j * 0.05, r1: 0.21 - j * 0.05, sides: 5, color: vary(mixc(p.bone, p.bone, 0.3 + j * 0.18), rnd, 0.09), capStart: j === 0, capEnd: j === 0 });
    }
  }
  const colliders = [
    { center: [0, 2, 0], size: [13.0, 4.0, 13.0], label: 'crater_base' },
    { center: [0, 9, -1.2], size: [4.4, 14, 4.4], label: 'blade_lower' },
    { center: [0, 22, -3.6], size: [3.6, 12, 3.6], label: 'blade_mid' },
    { center: [0, 11.5, 0], size: [12.4, 5.0, 4.6], label: 'crossguard' },
    ...[[0, 45], [1, 135], [2, 225], [3, 315]].map(([i, a]) => { const [x, z] = pos(9.4, a); return { center: [x, 2.2, z], size: [2.0, 4.4, 2.0], label: `anchor_${i}` }; }),
  ];
  return { vcol, glow, colliders };
}
function l_kOdd(k) { return k % 2 === 1; }

// ════════════════════════════════════════════════════════════════════════════════════════════════
// 5. WAYPOINT LIGHT PILLAR (~35 m beam, cyan emissive; footprint ~5 m)
// ════════════════════════════════════════════════════════════════════════════════════════════════
export function buildWaypoint(lod) {
  const p = P.waypoint; const rnd = rng(4505);
  const vcol = new ColourMesh(); const glow = new ColourMesh();
  const chip = (x, y, z, s, col) => addRock(vcol, rnd, { x, y: Math.max(0, y - s * 0.3), z, rx: s, ry: s * 0.6, rz: s * 0.82, color: vary(col, rnd, 0.12), seg: 5, rings: 3, jit: 0.36, rot: [(rnd() - 0.5) * 24, rnd() * 360, (rnd() - 0.5) * 24] });
  // 2-step octagonal dais with worn step edges, chipped corners, inlaid glow ring + glyph marks
  addLathe(vcol, { profile: [[2.74, 0], [2.64, 0.2], [2.52, 0.24], [2.34, 0.28], [2.28, 0.5], [2.12, 0.54], [1.86, 0.58], [1.78, 0.66]], sides: 8, phase: 22.5 * DEG, colFn: (t, u) => vary(mixc(mixc(p.stone[1], p.stone[0], 0.45 + 0.3 * Math.sin(u * 25) + 0.3 * t), p.stoneDark, 0.3 * Math.max(0, Math.sin(u * 12.6 + t * 9))), rnd, 0.06), capTop: true, capBottom: false });
  addRing(glow, { x: 0, y: 0.6, z: 0, R: 1.52, r: 0.075, sides: 16, tube: 5, color: p.beam });
  addRing(vcol, { x: 0, y: 0.59, z: 0, R: 1.68, r: 0.055, sides: 16, tube: 4, color: p.bronzeHi });
  if (!lod) {
    for (let k = 0; k < 8; k += 1) {
      const a = k * 45 + 22.5; const [gx, gz] = pos(2.06, a);
      addBox(glow, { center: [gx, 0.67, gz], size: [0.36, 0.06, 0.12], bevel: 0.02, color: mixc(p.beam, p.ice, k % 2 ? 0.4 : 0.1), basis: eulerBasis([0, 90 - a, 0]) });
      if (hash3(k, 2, 4) > 0.3) chip(2.3 * Math.cos((a + 12) * DEG), 0.42, 2.3 * Math.sin((a + 12) * DEG), 0.2 + 0.1 * hash3(k, 1, 3), p.stone[3]);
      if (hash3(k, 5, 1) > 0.5) chip(2.62 * Math.cos((a + 20) * DEG), 0.12, 2.62 * Math.sin((a + 20) * DEG), 0.24, p.stoneDark);
    }
    for (let k = 0; k < 6; k += 1) {
      const a = k * 60 + 10; const [fx, fz] = pos(2.62, a);
      addBlob(vcol, { center: [fx, 0.13, fz], radii: [0.36, 0.16, 0.28], seg: 5, rings: 3, color: vary(p.stoneDark, rnd, 0.12), rot: [0, a, 0] });
    }
  }
  // 4 stone pylons with plinth block, rune band, bronze collars, spikes + glow inlays (at diagonals)
  for (let i = 0; i < 4; i += 1) {
    const a = i * 90 + 45; const [x, z] = pos(1.85, a);
    addBox(vcol, { center: [x, 0.74, z], size: [0.78, 0.26, 0.78], bevel: 0.06, color: vary(p.stone[2], rnd, 0.07), basis: eulerBasis([0, 45 + i * 90, 0]) });
    addBox(vcol, { center: [x, 1.3, z], size: [0.6, 1.06, 0.6], bevel: 0.09, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(p.stone[1], p.stone[0], 0.5) : vary(p.stone[i % 3], rnd, 0.07)), basis: eulerBasis([0, 45 + i * 90, 0]) });
    addBox(vcol, { center: [x, 1.87, z], size: [0.76, 0.16, 0.76], bevel: 0.045, color: p.bronze, basis: eulerBasis([0, 45 + i * 90, 0]) });
    addBox(vcol, { center: [x, 1.98, z], size: [0.6, 0.1, 0.6], bevel: 0.03, color: p.bronzeHi, basis: eulerBasis([0, 45 + i * 90, 0]) });
    addSpike(vcol, { at: [x, 2.02, z], dir: [0, 1, 0], len: 0.78, r: 0.22, sides: 5, color: p.bronzeHi, tipColor: p.gold, cap: false });
    addBox(glow, { center: [x * 0.9, 1.3, z * 0.9], size: [0.13, 0.66, 0.13], bevel: 0.02, color: p.beam });
    if (!lod) {
      addBox(glow, { center: [x * 0.95, 1.62, z * 0.95], size: [0.3, 0.09, 0.1], bevel: 0.02, color: p.ice, basis: eulerBasis([0, 45 + i * 90, 0]) });
      for (const s of [-1, 1]) {
        const [sx, sz] = pos(2.12, a + s * 9);
        addCrystal(vcol, { at: [sx, 0.6, sz], dir: vnorm([sx, 1.7, sz]), len: 0.72 + 0.25 * ((i + (s > 0 ? 1 : 0)) % 2), r: 0.17, sides: 5, colors: [p.blue, p.beam, p.beamHot, p.ice], phase: i + s });
      }
      chip(x * 1.18, 0.86, z * 1.18, 0.22, p.stoneDark);
    }
  }
  // central emitter: flanged bronze pedestal + 4 bronze claws + glowing crystal core
  const emitProf = [[1.02, 0.52], [0.92, 0.72], [0.88, 0.86], [0.64, 1.05], [0.6, 1.24], [0.84, 1.42], [0.98, 1.64], [1.07, 1.84], [1.0, 1.94], [0.78, 1.86], [0.58, 1.64], [0.5, 1.5]];
  addLathe(vcol, { profile: emitProf, sides: 8, phase: 22.5 * DEG, colFn: (t, u) => vary(mixc(mixc(p.bronzeDark, p.bronze, clamp01(t * 1.6)), p.bronzeHi, 0.55 * Math.max(0, Math.sin(u * 6.28 + t * 8)) + 0.25 * t), rnd, 0.07), capTop: false, capBottom: false });
  addRing(vcol, { x: 0, y: 0.86, z: 0, R: 0.9, r: 0.075, sides: 10, tube: 4, color: p.bronzeHi });
  addRing(vcol, { x: 0, y: 1.3, z: 0, R: 0.64, r: 0.08, sides: 8, tube: 4, color: p.bronzeHi });
  addRing(glow, { x: 0, y: 1.48, z: 0, R: 0.82, r: 0.06, sides: 10, tube: 4, color: p.beam });
  addCrystal(glow, { at: [0, 1.55, 0], dir: [0, 1, 0], len: 2.6, r: 0.55, sides: 6, colors: [p.blue, p.beam, p.beamHot, p.beamCore], phase: 0.3 });
  if (!lod) {
    for (let k = 0; k < 4; k += 1) {
      const a = k * 90 + 45; const [cx, cz] = pos(0.78, a);
      const A = [cx, 1.3, cz];
      const B = [cx * 0.8, 1.86, cz * 0.8];
      const C = [cx * 0.42, 2.34, cz * 0.42];
      addTaper(vcol, { a: A, b: B, r0: 0.12, r1: 0.085, sides: 5, color: p.bronze, capStart: false });
      addTaper(vcol, { a: B, b: C, r0: 0.085, r1: 0.035, sides: 5, color: p.bronzeHi, capStart: false });
      addCrystal(vcol, { at: [0, 1.56, 0], dir: vnorm([cx * 0.85, 1.1, cz * 0.85]), len: 1.35, r: 0.22, sides: 5, colors: [p.blue, p.beam, p.beamHot, p.ice], phase: k + 1 });
    }
  }
  // ── THE BEAM: tapered light sheath in vcol (graded white-cyan → deep blue → pale cyan) around a thin emissive core ──
  // Reads as light without alpha: faceted tapered sheath + hot needle core + 4 light-ray fins + halo rings + motes.
  const sheath = [[0.66, 1.72], [0.6, 2.6], [0.55, 5.2], [0.48, 10.0], [0.4, 16.0], [0.31, 22.0], [0.22, 27.5], [0.13, 31.8], [0.05, 34.6]];
  addLathe(vcol, {
    profile: sheath, sides: 8, phase: 22.5 * DEG, capTop: false, capBottom: false,
    colFn: (t, u) => {
      // vertical gradation: hot white-cyan at emitter, vivid cyan, deep blue mid-shaft, pale cyan up top
      const seg = t < 0.18 ? 0 : t < 0.38 ? 1 : t < 0.58 ? 2 : t < 0.78 ? 3 : 4;
      const base = [mixc(p.beamCore, p.beam, t * 3), mixc(p.beam, p.beamMid, 0.35 + 0.4 * t), p.beamMid, mixc(p.beamMid, p.beam, 0.75), mixc(p.beam, p.ice, 0.75)][seg];
      const facet = 0.8 + 0.32 * Math.max(0, Math.cos((u * 6.28 - 0.6))); // lit-side facet highlight
      const band = 1 + 0.1 * Math.sin(t * 46);
      return vary(scalec(base, facet * band), rnd, 0.04);
    },
  });
  // thin emissive filament core + hot tip beacon
  addLathe(glow, { profile: [[0.2, 2.0], [0.17, 6.0], [0.14, 12.0], [0.11, 20.0], [0.075, 27.0], [0.03, 32.8], [0.0, 34.4]], sides: 6, colFn: () => p.beamCore, capTop: false, capBottom: false });
  addCrystal(glow, { at: [0, 34.3, 0], dir: [0, 1, 0], len: 1.25, r: 0.17, sides: 5, colors: [p.beam, p.beamHot, p.beamCore, hex('#ffffff')], phase: 0.4 });
  if (!lod) {
    // light-star rays radiating from the emitter throat + a second ring of rays at the middle halo
    const star = (y, rIn, len, n, c0, c1, ph = 0) => {
      for (let k = 0; k < n; k += 1) {
        const a = (k / n) * 360 + ph; const ca = Math.cos(a * DEG), sa = Math.sin(a * DEG);
        const at = [ca * rIn, y, sa * rIn];
        addTaper(vcol, { a: at, b: [ca * (rIn + len), y + len * 0.34, sa * (rIn + len)], r0: 0.15, r1: 0.015, sides: 4, phase: k, color: c0, colorFn: (t) => mixc(c0, c1, t), capStart: false, capEnd: false });
      }
    };
    star(2.15, 0.34, 1.45, 8, p.beamHot, p.beam, 22.5);
    star(2.5, 0.3, 1.05, 8, p.ice, p.beamHot, 0);
    star(13.5, 0.24, 0.85, 6, p.beam, p.beamMid, 30);
    // thin flowing light ribbons spiralling loosely inside the halo zone (very narrow, tapered)
    for (let k = 0; k < 3; k += 1) {
      const a0 = k * 120 + 30; let prev = null;
      for (let j = 0; j <= 8; j += 1) {
        const y = 3.0 + j * 3.4; const rr = 0.62 - 0.028 * (y - 2.0) + 0.12 * Math.sin(j * 1.7 + k);
        const a = a0 + j * 22; const pt = [Math.cos(a * DEG) * rr, y, Math.sin(a * DEG) * rr];
        if (prev) addTaper(vcol, { a: prev, b: pt, r0: 0.09, r1: 0.07, sides: 4, phase: j, colorFn: (t) => mixc(p.beamHot, p.beamMid, clamp01((y - 3) / 28)), capStart: false, capEnd: false });
        prev = pt;
      }
    }
    // drifting light motes (small glowing shards) clustered around the shaft
    for (let k = 0; k < 12; k += 1) {
      const a = k * 137.5; const rr = 0.78 + 0.42 * hash3(k, 1, 3); const yy = 3.4 + k * 2.45;
      const [mx, mz] = pos(rr, a);
      addCrystal(glow, { at: [mx, yy, mz], dir: [Math.cos(a * DEG) * 0.3, 1, Math.sin(a * DEG) * 0.3], len: 0.2 + 0.18 * hash3(k, 2, 5), r: 0.055 + 0.025 * (k % 3), sides: 4, colors: [p.beam, p.beamHot, p.beamCore, p.beamCore], phase: k });
    }
  }
  // 3 floating bronze halo rings with crystal studs + inner glow band
  const halo = [[6.5, 1.25], [13.5, 1.05], [21.5, 0.85]];
  for (const [hy, hr] of halo) {
    if (lod && hy > 10) continue;
    addRing(vcol, { x: 0, y: hy, z: 0, R: hr, r: 0.12, sides: 12, tube: 5, color: p.bronze });
    addRing(vcol, { x: 0, y: hy + 0.02, z: 0, R: hr + 0.14, r: 0.055, sides: 12, tube: 4, color: p.bronzeHi });
    addRing(glow, { x: 0, y: hy - 0.14, z: 0, R: hr, r: 0.05, sides: 12, tube: 4, color: p.beam });
    if (!lod) for (let k = 0; k < 4; k += 1) {
      const a = k * 90 + hy * 9; const [sx, sz] = pos(hr, a);
      addCrystal(glow, { at: [sx, hy - 0.42, sz], dir: [0, 1, 0], len: 0.84, r: 0.15, sides: 5, colors: [p.blue, p.beam, p.beamHot, p.beamCore], phase: k });
      const [bx, bz] = pos(hr, a + 45);
      addBox(vcol, { center: [bx, hy, bz], size: [0.26, 0.3, 0.26], bevel: 0.06, color: p.bronzeHi, basis: eulerBasis([0, 45 - a, 0]) });
    }
  }
  // base crystals + glowing shard clusters + corner stones
  if (!lod) for (let k = 0; k < 6; k += 1) {
    const a = k * 60 + 20; const [sx, sz] = pos(1.42, a);
    addCrystal(glow, { at: [sx, 0.62, sz], dir: vnorm([sx * 0.3, 1, sz * 0.3]), len: 1.45 + k * 0.14, r: 0.3, sides: 5, colors: [p.blue, p.beam, p.beamHot, p.beamCore], phase: k * 0.8 });
    const [vx, vz] = pos(1.36, a + 30);
    addCrystal(vcol, { at: [vx, 0.6, vz], dir: vnorm([vx * 0.5, 1, vz * 0.5]), len: 0.72 + 0.28 * (k % 2), r: 0.18, sides: 5, colors: [p.blue, p.beam, p.beamHot, p.ice], phase: k + 2 });
  }
  for (let i = 0; i < (lod ? 4 : 8); i += 1) {
    const a = i * 45 + 8; const rr = 2.95 + (i % 2) * 0.35; const [x, z] = pos(rr, a);
    addRock(vcol, rnd, { x, z, rx: 0.44 + 0.16 * (i % 3), ry: 0.3 + 0.1 * (i % 2), rz: 0.38, color: vary(i % 3 ? p.stoneDark : p.stone[3], rnd, 0.1), seg: 5, rings: 3, jit: 0.34 });
    if (!lod && i % 2 === 0) for (let g = 0; g < 3; g += 1) addSpike(vcol, { at: [x + (g - 1) * 0.16, 0.3, z], dir: [(g - 1) * 0.35, 1, (g % 2) * 0.25 - 0.1], len: 0.34, r: 0.04, sides: 4, color: vary(hex('#6f8f4a'), rnd, 0.12), cap: false });
  }
  const colliders = [
    { center: [0, 0.6, 0], size: [3.8, 1.2, 3.8], label: 'dais' },
    { center: [0, 2.0, 0], size: [1.4, 2.4, 1.4], label: 'emitter' },
    ...[0, 1, 2, 3].map((i) => { const a = i * 90 + 45; const [x, z] = pos(1.85, a); return { center: [x, 1.2, z], size: [0.9, 2.4, 0.9], label: `pylon_${i}` }; }),
  ];
  return { vcol, glow, colliders };
}

// ════════════════════════════════════════════════════════════════════════════════════════════════
const DEFS = {
  wilds: {
    id: 'lm_sunlit_wilds', rootName: 'LmSunlitWilds', kind: 'region_landmark', name: 'World-Tree Spire (SUNLIT_WILDS)', build: buildLmWilds, budget: 30000, lodDist: 260,
    glowEmissive: [1.0, 0.72, 0.26],
    meta: { region_tag: 'SUNLIT_WILDS', landmark_type: 'giant_tree_spire', footprint: { width: 20.0, depth: 20.0, note: 'root mound radius ~8 m, canopy radius ~10 m' }, silhouette_note: 'twisted trunk flaring into 5 tiers of leaf clusters with golden hanging orbs and a glowing crown; green + gold from the air' },
  },
  canyons: {
    id: 'lm_basalt_canyons', rootName: 'LmBasaltCanyons', kind: 'region_landmark', name: 'Canyon Sentinel Spire (BASALT_CANYONS)', build: buildLmCanyons, budget: 22000, lodDist: 260,
    glowEmissive: [1.0, 0.62, 0.24],
    meta: { region_tag: 'BASALT_CANYONS', landmark_type: 'basalt_column_cluster', footprint: { width: 17.0, depth: 17.0, note: 'stepped plinth radius ~7.4 m, 7 columns, fallen drums out to r 10 m' }, silhouette_note: '47 m hexagonal basalt column with two horned crowns, flanked by 6 shorter columns with ochre strata; amber beacon crystal at the tip' },
  },
  crystal: {
    id: 'lm_crystal_highlands', rootName: 'LmCrystalHighlands', kind: 'region_landmark', name: 'Highland Crystal Spire (CRYSTAL_HIGHLANDS)', build: buildLmCrystal, budget: 16000, lodDist: 260,
    glowEmissive: [0.45, 0.86, 1.0],
    meta: { region_tag: 'CRYSTAL_HIGHLANDS', landmark_type: 'crystal_spire', footprint: { width: 15.0, depth: 15.0, note: 'octagonal plinth radius 6.3 m + rune stones' }, silhouette_note: 'octagonal rune-stone plinth with a 40 m cyan/violet crystal fan; emissive inner shards and rune inlays (cyan glow)' },
  },
  ash: {
    id: 'lm_ash_rift', rootName: 'LmAshRift', kind: 'region_landmark', name: 'Ashen Rift Monolith (ASH_RIFT)', build: buildLmAsh, budget: 22000, lodDist: 260,
    glowEmissive: [1.0, 0.5, 0.2],
    meta: { region_tag: 'ASH_RIFT', landmark_type: 'sword_monolith', footprint: { width: 19.0, depth: 19.0, note: 'crater mound radius 8.4 m, 4 anchor obelisks at r 9.4 m' }, silhouette_note: '44 m tilted colossal sword-monolith with 12 m crossguard, glowing orange rune fuller and 4 chains anchored to obelisks; charred obsidian + ember' },
  },
  waypoint: {
    id: 'waypoint_light_pillar', rootName: 'WaypointLightPillar', kind: 'waypoint_marker', name: 'Waypoint Light Pillar', build: buildWaypoint, budget: 9000, lodDist: 220,
    glowEmissive: [0.38, 0.86, 1.0],
    meta: { region_tag: 'any', landmark_type: 'waypoint_beam', footprint: { width: 5.9, depth: 5.9, note: 'octagonal dais radius 2.7 m; beam is collision-free' }, beam: { radius_m: 0.62, height_m: 34.5, colour: 'cyan #7fe6ff (emissive factor [0.38, 0.86, 1.0])', note: 'emissive column, additive halo optional in engine' }, silhouette_note: 'bronze-and-stone dais, emissive crystal emitter, 34.5 m cyan light beam with 3 floating bronze halo rings' },
  },
};

export async function run(which = 'all') {
  const out = [];
  for (const [key, d] of Object.entries(DEFS)) {
    if (which !== 'all' && which !== key) continue;
    const r = await emitAsset({ ...d, generator: `aether f2-world-b build_landmarks (${key})` });
    out.push(r); reportRow(r, d.budget);
  }
  return out;
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  run(process.argv[2] || 'all').catch((e) => { console.error(e); process.exit(1); });
}
