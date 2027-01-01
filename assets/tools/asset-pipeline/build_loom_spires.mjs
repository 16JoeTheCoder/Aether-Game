#!/usr/bin/env node
// build_loom_spires.mjs — SKEIN world anchors: tall weathered Loom Spires, four biome variants.
//
// Each spire is a tapering shaft with carved rings, rope wraps, a loom warp-frame crossbar near the top and a few
// torn banner strips. Vertex colours only; flat-shaded closed solids from lib/props.mjs.
// Nominal height 18 m, base ~2.2 m wide; the game scales by height / 18.
//
// Usage (from ASSETS): node tools/asset-pipeline/build_loom_spires.mjs
//   -> models/loom_spires/loom_spire_<variant>_lod0.glb (<= 1500 tris)
//   -> models/loom_spires/loom_spire_<variant>_lod1.glb (far mesh, <= 250 tris)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Part, bounds, shade, writeProp, DEG } from './lib/props.mjs';

const ASSETS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ASSETS, 'models', 'loom_spires');

const VARIANTS = ['wilds', 'canyons', 'highlands', 'rift'];

// Gritty, quiet palettes: linear values stay well below the shader's emissive thresholds. No glow, no neon.
const PALETTES = [
  { // SUNLIT_WILDS: ironwood + mossy stone
    stone: '#6d685b', stoneDark: '#545047', stoneLight: '#7e796a', moss: '#586246', mossDark: '#47513a',
    wood: '#4b3a2a', woodDark: '#34281d', woodLight: '#604d38', rope: '#6d5c43', banner: '#6c3d2e', bannerDark: '#4d2b23',
    metal: '#4b4d4f',
  },
  { // BASALT_CANYONS: basalt
    stone: '#4b4642', stoneDark: '#34302e', stoneLight: '#5e5852', moss: '#4d4a42', mossDark: '#3b3934',
    wood: '#3e342b', woodDark: '#29211b', woodLight: '#554538', rope: '#5d5348', banner: '#5d4436', bannerDark: '#43332a',
    metal: '#413f3d',
  },
  { // CRYSTAL_HIGHLANDS: pale crystal-veined stone
    stone: '#88857a', stoneDark: '#6c6a62', stoneLight: '#9d9a8d', vein: '#9aa3a8', veinDark: '#7c8890',
    wood: '#6b5d4c', woodDark: '#4e4337', woodLight: '#83745f', rope: '#8a7d68', banner: '#6a594a', bannerDark: '#50433a',
    metal: '#6f7276',
  },
  { // ASH_RIFT: obsidian and scorched wood
    stone: '#2b2a2f', stoneDark: '#1a1a1e', stoneLight: '#3d3c43', moss: '#343036', mossDark: '#262329',
    wood: '#3b2f27', woodDark: '#241d19', woodLight: '#4d3c30', rope: '#4a4038', banner: '#4b2c26', bannerDark: '#33201d',
    metal: '#333236',
  },
];

const lerp = (a, b, t) => a + (b - a) * t;
const shaftRadius = (y) => lerp(1.1, 0.5, Math.min(1, Math.max(0, y / 17.55)));
const noise = (x, y, z) => 0.5 + 0.5 * Math.sin(x * 12.7 + z * 9.1 + y * 3.3 + Math.sin(y * 5.1));

/** Shaft: an irregular tapering column built in tilted, slightly offset segments. */
function buildShaft(p, pal, variant, far) {
  const rnd = (i) => noise(i * 1.7, i * 2.3, variant * 3.1);
  const seg = far ? 5 : (variant === 1 ? 6 : 7);
  const pts = far
    ? [[0, 0, 0], [0.04, 6.2, 0.02], [-0.04, 12.2, -0.02], [0, 17.55, 0]]
    : [[0, 0, 0], [0.07, 2.9, 0.03], [-0.05, 6.1, -0.03], [0.06, 9.5, 0.04], [-0.04, 12.8, -0.03], [0.02, 15.6, 0.02], [0, 17.55, 0]];
  const radii = far ? [1.1, 0.85, 0.63, 0.5] : [1.1, 1.01, 0.92, 0.82, 0.72, 0.6, 0.5];
  p.tube({
    points: pts, radii, seg, phase: 16 + variant * 9,
    color: (f) => {
      const y = f.c[1];
      const n = noise(f.c[0] * 2.1 + variant, y * 0.7, f.c[2] * 2.1);
      if (variant === 0 && y < 5.1) {
        // mossy stone foot
        if (y < 1.9 && n > 0.42) return n > 0.72 ? pal.moss : pal.mossDark;
        return y < 2.2 ? pal.stoneDark : (n > 0.5 ? pal.stone : pal.stoneLight);
      }
      if (variant === 2) {
        // pale stone with cool streaks
        if (y > 4.0 && n > 0.78) return y > 9.0 ? pal.vein : pal.veinDark;
        return n > 0.62 ? pal.stoneLight : (n < 0.3 ? pal.stoneDark : pal.stone);
      }
      if (variant === 3) {
        // obsidian facets: hard alternation with a few lighter glassy planes
        const band = Math.floor(y * 0.55 + f.c[0] * 0.2) % 3;
        return band === 0 ? pal.stoneDark : (n > 0.66 ? pal.stoneLight : pal.stone);
      }
      // canyons basalt or wilds ironwood upper shaft
      const base = (variant === 1) ? (y < 4.5 ? (n > 0.55 ? pal.stoneLight : pal.stone) : (n > 0.5 ? pal.stone : pal.stoneDark))
        : (n > 0.55 ? pal.wood : (n < 0.25 ? pal.woodDark : pal.woodLight));
      return base;
    },
  });
}

function buildBase(p, pal, variant, far) {
  const seg = far ? 5 : 8;
  // Flared foot, sunk into the ground by the game. Base diameter about 2.36 m (shaft 2.2 m).
  p.lathe({
    profile: far ? [[1.18, 0], [1.05, 0.55], [0.95, 1.1]] : [[1.18, 0], [1.16, 0.28], [1.06, 0.62], [0.98, 0.9], [0.93, 1.15]],
    seg, phase: 12 + variant * 7,
    color: (f) => (f.band % 2 ? pal.stoneDark : (variant === 0 && f.band < 2 ? pal.mossDark : pal.stone)),
  });
  if (far) return;
  // Carved lower ring.
  p.lathe({
    profile: [[1.01, 0.78], [1.13, 0.88], [1.13, 1.06], [1.01, 1.16]],
    seg: 8, phase: 12 + variant * 7,
    color: (f) => (f.band === 1 ? pal.stoneLight : pal.stoneDark),
  });
  // A few loose stones / buttresses around the foot.
  if (variant === 1) {
    // Basalt columns wedged against the foot.
    for (const [ang, r, h, w] of [[35, 1.18, 1.7, 0.42], [155, 1.22, 1.25, 0.36], [268, 1.2, 2.05, 0.46], [210, 1.45, 0.62, 0.38]]) {
      const a = ang * DEG;
      p.box({
        size: [w, h, w], bevel: 0.05,
        at: [Math.sin(a) * r, h * 0.5, Math.cos(a) * r], rot: [0, ang + 12, (ang % 2 ? 1 : -1) * 4],
        color: (f) => (f.n[1] > 0.5 ? pal.stoneLight : (Math.sin(ang) > 0 ? pal.stone : pal.stoneDark)),
      });
    }
  } else if (variant === 0) {
    // Mossy stone chunks and a little ironwood root flare.
    for (const [ang, r, h] of [[40, 1.05, 0.55], [160, 1.1, 0.42], [275, 1.02, 0.62]]) {
      const a = ang * DEG;
      p.ico({ r: 0.46, detail: 0, scale: [1.0, h, 0.9], at: [Math.sin(a) * r, 0.18, Math.cos(a) * r], rot: [0, ang, 0], color: (f) => (f.i % 3 === 0 ? pal.moss : (f.i % 3 === 1 ? pal.stoneDark : pal.stone)) });
    }
  } else if (variant === 2) {
    // Pale angular footholds.
    for (const [ang, r, h] of [[55, 1.08, 0.5], [190, 1.12, 0.66], [300, 1.05, 0.44]]) {
      const a = ang * DEG;
      p.ico({ r: 0.42, detail: 0, scale: [1.0, h * 1.6, 0.85], at: [Math.sin(a) * r, 0.2, Math.cos(a) * r], rot: [0, ang, 0], color: (f) => (f.i % 3 === 0 ? pal.stoneLight : pal.stoneDark) });
    }
  } else {
    // Obsidian shards around the foot.
    for (const [ang, r, h] of [[30, 1.06, 0.85], [140, 1.12, 0.62], [255, 1.08, 1.04], [320, 1.2, 0.48]]) {
      const a = ang * DEG;
      p.box({ size: [0.3, h, 0.26], bevel: 0.04, at: [Math.sin(a) * r, h * 0.42, Math.cos(a) * r], rot: [8, ang + 20, -10], color: (f) => (f.n[1] > 0.4 ? pal.stoneLight : (f.i % 2 ? pal.stoneDark : pal.stone)) });
    }
  }
}

function buildRingsAndRopes(p, pal, variant, far) {
  if (far) {
    // One broad carved collar reads at distance.
    p.lathe({
      profile: [[0.71, 12.95], [0.82, 13.08], [0.82, 13.42], [0.7, 13.55]],
      seg: 5, phase: 18, color: (f) => (f.band === 1 ? pal.woodLight : pal.stoneDark),
    });
    return;
  }
  // Two carved stone/wood rings: one low, one at about 75 % height (where the anchor ring sits).
  for (const [y, r] of [[6.55, 0.94], [13.15, 0.76]]) {
    p.lathe({
      profile: [[r - 0.08, y], [r, y + 0.1], [r, y + 0.32], [r - 0.09, y + 0.44]],
      seg: 7, phase: 15 + variant * 5,
      color: (f) => (f.band === 1 ? (variant === 0 || variant === 2 ? pal.stoneLight : pal.woodLight) : pal.stoneDark),
    });
  }
  // Rope wraps: tight bands at a few heights.
  const ropeYs = variant === 3 ? [2.55, 4.4, 9.6, 14.7] : [2.6, 4.35, 9.45, 14.7];
  for (let i = 0; i < ropeYs.length; i += 1) {
    const y = ropeYs[i];
    const r = shaftRadius(y) + 0.055 + (i % 2) * 0.012;
    p.lathe({
      profile: [[r - 0.045, y], [r, y + 0.035], [r, y + 0.13], [r - 0.045, y + 0.17]],
      seg: 7, phase: 8 + i * 17 + variant * 3,
      color: (f) => (f.band === 1 ? (i % 2 ? pal.rope : shade(pal.rope, 0.14)) : shade(pal.rope, -0.22)),
    });
  }
  // A hanging coil of rope around the middle.
  p.ring({
    R: shaftRadius(9.0) + 0.1, section: [[-0.045, 0.0], [0.04, -0.03], [0.055, 0.12], [-0.03, 0.15]], seg: 7,
    a0: 18, a1: 338, at: [0.02, 8.9, 0.02], rot: [4, variant * 25, 3],
    color: (f) => (f.seg % 2 ? pal.rope : shade(pal.rope, 0.12)),
  });
  // Highlands: pale crystal veins running up the shaft faces.
  if (variant === 2) {
    for (const [ang, y0, len, w] of [[20, 5.2, 3.6, 0.09], [110, 8.4, 3.1, 0.075], [205, 3.4, 2.8, 0.085], [290, 9.7, 3.4, 0.07]]) {
      const ym = y0 + len * 0.5;
      const rr = shaftRadius(ym) + 0.02;
      const a = ang * DEG;
      p.box({
        size: [w, len, 0.075], bevel: 0.015,
        at: [Math.sin(a) * rr, ym, Math.cos(a) * rr], rot: [0, ang, (ang % 90 < 45 ? 7 : -8)],
        color: (f) => (f.n[1] > 0.6 ? pal.vein : pal.veinDark),
      });
    }
  }
  // Wilds: moss creeping up the lower shaft as a couple of thin bands.
  if (variant === 0) {
    for (const [y, a0, a1] of [[3.2, 20, 110], [3.75, 150, 250], [5.0, 300, 380]]) {
      const r = shaftRadius(y) + 0.038;
      p.ring({
        R: r, section: [[-0.035, 0.0], [0.035, 0.02], [0.02, 0.19], [-0.03, 0.16]], seg: 5,
        a0, a1, color: (f) => (f.seg % 2 ? pal.moss : pal.mossDark),
      });
    }
  }
}

function buildWarpFrame(p, pal, variant, far) {
  const frameCol = (f) => {
    if (elevated(f)) return variant === 2 ? pal.stoneLight : pal.woodLight;
    return f.i % 3 === 0 ? pal.woodDark : pal.wood;
  };
  const elevated = (f) => f.n && f.n[1] > 0.6;
  if (far) {
    // Crossbar + two arms + two posts, flat boxes.
    p.box({ size: [4.4, 0.32, 0.38], at: [0, 17.84, 0], color: (f) => (f.n[1] > 0.5 ? pal.woodLight : pal.wood) });
    for (const s of [-1, 1]) {
      p.box({ size: [1.5, 0.26, 0.3], at: [s * 1.3, 15.72, 0], color: pal.woodDark });
      p.box({ size: [0.24, 2.0, 0.3], at: [s * 1.84, 16.68, 0], color: pal.wood });
    }
    return;
  }
  // Warp-frame crossbar right at the top: x +-2.2, y 17.68..18.0, z +-0.21.
  p.box({ size: [4.4, 0.32, 0.42], bevel: 0.045, at: [0, 17.84, 0], color: frameCol });
  // End caps on the beam (keep within +-2.2).
  for (const s of [-1, 1]) {
    p.box({ size: [0.16, 0.38, 0.42], bevel: 0.03, at: [s * 2.08, 17.81, 0], color: (f) => (f.n[1] > 0.5 ? pal.metal : pal.stoneDark) });
  }
  // Frame arms reaching out from the shaft and uprights carrying the crossbar.
  for (const s of [-1, 1]) {
    p.box({ size: [1.62, 0.26, 0.32], bevel: 0.035, at: [s * 1.16, 15.68, 0], rot: [0, 0, s * -1.5], color: frameCol });
    p.box({ size: [0.24, 2.06, 0.32], bevel: 0.03, at: [s * 1.86, 16.66, 0], color: (f) => (f.i % 2 ? pal.wood : pal.woodDark) });
    // Diagonal brace down to the shaft shoulder.
    p.box({ size: [1.22, 0.16, 0.22], at: [s * 0.95, 14.86, 0.02], rot: [0, 0, s * 46], color: (f) => (f.n[1] > 0.4 ? pal.woodDark : pal.wood) });
    // Lashing where upright meets crossbar.
    p.box({ size: [0.34, 0.2, 0.4], at: [s * 1.86, 17.66, 0], color: pal.rope });
  }
  // Collar under the frame.
  p.lathe({
    profile: [[0.58, 17.38], [0.66, 17.46], [0.62, 17.66]], seg: 7, phase: 10,
    color: (f) => (f.band === 0 ? pal.stoneDark : pal.metal),
  });
  // Lashings round the crossbar.
  for (const x of [-1.5, -0.55, 0.5, 1.5]) {
    p.box({ size: [0.16, 0.32, 0.4], at: [x, 17.84, 0], color: (f) => (f.n[2] > 0.5 ? pal.rope : shade(pal.rope, -0.18)) });
  }
}

function buildBanners(p, pal, variant, far) {
  if (far) {
    // Two simple hanging strips.
    p.box({ size: [0.58, 1.7, 0.035], at: [-1.05, 16.75, 0.17], color: pal.banner });
    p.box({ size: [0.5, 1.25, 0.035], at: [0.95, 16.95, 0.17], color: pal.bannerDark });
    return;
  }
  const strips = variant === 1
    ? [[-1.35, 2.5, 0.66, pal.banner], [0.28, 1.7, 0.52, pal.bannerDark], [1.2, 2.05, 0.58, pal.banner]]
    : variant === 3
      ? [[-1.2, 1.85, 0.54, pal.banner], [0.5, 2.65, 0.62, pal.bannerDark]]
      : [[-1.3, 2.15, 0.62, pal.banner], [0.18, 1.55, 0.5, pal.bannerDark], [1.25, 2.4, 0.58, pal.banner]];
  for (let i = 0; i < strips.length; i += 1) {
    const [x, len, w, col] = strips[i];
    const hw = w * 0.5;
    const poly = [
      [-hw, 0], [hw, 0], [hw * 0.92, -len * 0.55], [hw * 0.72, -len * 0.62],
      [hw * 0.5, -len * 0.86], [hw * 0.18, -len], [-hw * 0.08, -len * 0.78],
      [-hw * 0.36, -len * 0.94], [-hw * 0.66, -len * 0.6], [-hw * 0.9, -len * 0.52],
    ];
    p.extrude({ poly, depth: 0.03, at: [x, 17.66, 0.155], color: (f) => (f.n[2] > 0.4 ? col : shade(col, -0.16)) });
    // A shorter strip on the back too, so the gaunt banner reads from every side.
    if (i % 2 === 0) {
      const back = poly.map(([px, py]) => [px, py * 0.8]);
      p.extrude({ poly: back, depth: 0.03, at: [x, 17.66, -0.155], color: (f) => (f.n[2] < -0.4 ? col : shade(col, -0.2)) });
    }
    // Tie knot on the crossbar.
    p.box({ size: [w * 0.55, 0.1, 0.42], at: [x, 17.85, 0], color: pal.rope });
  }
}

function buildSpire(variant, far) {
  const pal = PALETTES[variant];
  const name = `loom_spire_${VARIANTS[variant]}_${far ? 'lod1' : 'lod0'}`;
  const p = new Part(name);
  buildShaft(p, pal, variant, far);
  buildBase(p, pal, variant, far);
  buildRingsAndRopes(p, pal, variant, far);
  buildWarpFrame(p, pal, variant, far);
  buildBanners(p, pal, variant, far);
  return [p];
}

fs.mkdirSync(OUT, { recursive: true });
let failed = 0;
for (let v = 0; v < VARIANTS.length; v += 1) {
  for (const far of [false, true]) {
    const tag = `${VARIANTS[v]}_${far ? 'lod1' : 'lod0'}`;
    try {
      const parts = buildSpire(v, far);
      const tris = parts.reduce((n, p) => n + p.tris.length, 0);
      const file = path.join(OUT, `loom_spire_${tag}.glb`);
      writeProp(file, parts[0].name, parts);
      const b = bounds(parts);
      const f = (a) => a.map((x) => x.toFixed(2)).join(',');
      console.log(`loom_spire_${tag.padEnd(16)} tris=${String(tris).padStart(4)} size=${f(b.size)} min=${f(b.min)} max=${f(b.max)}`);
      const cap = far ? 250 : 1500;
      if (tris > cap) { console.error(`  ERROR: ${tag} has ${tris} tris (cap ${cap})`); failed += 1; }
    } catch (err) {
      failed += 1;
      console.error(`loom_spire_${tag}: ${err.stack}`);
    }
  }
}
process.exit(failed ? 1 : 0);
