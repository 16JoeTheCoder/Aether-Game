// build_wave2_nature_a.mjs — Wave 2 / Lane W2-K (super_nature_a): oversized super-nature, wild family.
// Deterministic: authored LOD0 + authored LOD1, packed through lod.mjs (-noq -kn -km -si 1.0).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds, rng, DEG } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');            // assets/tools/generated-pipeline
const REPO = path.resolve(PIPE, '../../..');         // repo root
const FOLDER = 'super_nature_a';
const RAW = path.join(REPO, '_work/generated_assets', FOLDER, 'raw');
const OUT = path.join(REPO, 'aether/assets/models/generated', FOLDER);

const C = {
  moss: '#5D744A',
  mossDark: '#46583A',
  mossLight: '#748C5C',
  root: '#6FA347',
  rootDark: '#4E7A34',
  rootLight: '#88B65F',
  timber: '#6B4A32',
  timberDark: '#4F3927',
  linen: '#D9C9A8',
  brass: '#B68B46',
  brassLight: '#C9A465',
  brassDark: '#947847',
  orange: '#D48755',
  orangeLight: '#E0A063',
  orangeDark: '#B8764A',
  seed: '#E0D2B0',
  seedBrown: '#9A7E58',
  seedPale: '#C9D2A0',
  stone: '#8A8172',
};

// ---------------------------------------------------------------- utilities
function finalize(parts) {
  const b = bounds(parts);
  const dx = -(b.min[0] + b.max[0]) / 2;
  const dy = -b.min[1];
  const dz = -(b.min[2] + b.max[2]) / 2;
  for (const part of parts) {
    for (const t of part.tris) t.v = t.v.map((v) => [v[0] + dx, v[1] + dy, v[2] + dz]);
    if (part !== parts[0]) part.pivot = [part.pivot[0] + dx, part.pivot[1] + dy, part.pivot[2] + dz];
  }
  return parts;
}

// unit horizontal direction from a Y-rotation yaw (degrees), matching props.mjs rot Y
const dirY = (yawDeg) => {
  const a = yawDeg * DEG;
  return [Math.cos(a), 0, -Math.sin(a)];
};

// chunky closed ellipsoid leaflet / grain / petal (ico detail 0 = 20 tris)
function blob(p, { at, scale, rot = [0, 0, 0], color }) {
  p.ico({ r: 1, detail: 0, at, scale, rot, color });
}

// tapered curved tube along points
function stem(p, points, radii, seg, color) {
  p.tube({ points, radii, seg, phase: 45, color });
}

function mossMound(p, { r, h, seg = 12, lite = false, color = C.moss }) {
  const prof = lite
    ? [[0, 0], [r * 0.96, 0], [r * 0.82, h * 0.55], [r * 0.42, h * 0.92], [0, h]]
    : [[0, 0], [r * 0.94, 0], [r, h * 0.26], [r * 0.88, h * 0.58], [r * 0.62, h * 0.84], [r * 0.28, h * 0.98], [0, h]];
  p.lathe({
    profile: prof, seg, phase: 12,
    color: ({ band }) => (band <= 2 ? C.mossDark : band <= 4 ? color : C.mossLight),
  });
}

// ===========================================================================
// 1. giant_fern — 3.5 x 3.5 x 3.5 — fiddlehead spiral + 7 arching fronds
// ===========================================================================
function buildGiantFern(lod) {
  const p = new Part('giant_fern');
  // moss base clump + stones
  mossMound(p, { r: 0.78, h: 0.42, seg: lod ? 8 : 12 });
  const stones = lod
    ? [[0.52, 0.16, 0.34, 0.17, C.stone]]
    : [[0.52, 0.16, 0.34, 0.17, C.stone], [-0.48, 0.13, -0.42, 0.15, C.mossDark], [-0.34, 0.12, 0.5, 0.14, C.stone]];
  for (const [x, y, z, rad, col] of stones) {
    p.ico({ r: rad, detail: 0, floor: -rad * 0.5, at: [x, y, z], scale: [1.15, 0.7, 1.0], rot: [0, 35, 0], color: col });
  }
  // extra moss clumps
  const clumps = lod
    ? [[0.42, 0.16, -0.36, 0.24, C.mossDark]]
    : [[0.42, 0.16, -0.36, 0.24, C.mossDark], [-0.5, 0.14, 0.12, 0.22, C.mossLight], [0.1, 0.2, 0.48, 0.2, C.moss]];
  for (const [x, y, z, rad, col] of clumps) {
    p.ico({ r: rad, detail: 0, floor: -rad * 0.6, at: [x, y, z], scale: [1.15, 0.6, 1.1], color: col });
  }

  // central fiddlehead spiral shoot (thick curled stem, coil in X-Y plane, set forward)
  const fidPts = [];
  const fidRad = [];
  const fidZ = -0.28;
  if (!lod) {
    fidPts.push([0.07, 0.22, -0.02], [0.12, 0.85, -0.12], [0.07, 1.55, -0.22], [0.05, 2.2, -0.28]);
    fidRad.push(0.22, 0.2, 0.18, 0.165);
    const coil = [[-90, 0.47], [-40, 0.48], [12, 0.46], [64, 0.41], [116, 0.33], [168, 0.24], [220, 0.15], [272, 0.085]];
    for (const [ang, rr] of coil) {
      const a = ang * DEG;
      fidPts.push([0.05 + Math.cos(a) * rr, 2.98 + Math.sin(a) * rr, fidZ]);
      fidRad.push(0.025 + 0.14 * Math.max(0, 1 - (ang + 90) / 380));
    }
    stem(p, fidPts, fidRad, 10, C.rootDark);
    p.ico({ r: 0.085, detail: 0, at: [0.05, 2.98, fidZ], color: C.rootLight });
  } else {
    fidPts.push([0.07, 0.22, -0.02], [0.09, 1.3, -0.18], [0.05, 2.2, -0.28]);
    fidRad.push(0.22, 0.2, 0.165);
    const coil = [[-90, 0.47], [-20, 0.47], [55, 0.42], [130, 0.31], [205, 0.19], [280, 0.085]];
    for (const [ang, rr] of coil) {
      const a = ang * DEG;
      fidPts.push([0.05 + Math.cos(a) * rr, 2.98 + Math.sin(a) * rr, fidZ]);
      fidRad.push(0.025 + 0.14 * Math.max(0, 1 - (ang + 90) / 380));
    }
    stem(p, fidPts, fidRad, 6, C.rootDark);
  }

  // arching fronds
  const frondDefs = lod
    ? [
      [0, 1.56, 2.35], [40, 1.5, 2.2], [85, 1.58, 2.42], [135, 1.5, 2.24], [185, 1.56, 2.38], [230, 1.5, 2.22],
    ]
    : [
      [0, 1.58, 2.4], [52, 1.5, 2.24], [103, 1.57, 2.48], [154, 1.5, 2.26],
      [206, 1.58, 2.42], [257, 1.52, 2.3], [309, 1.58, 2.5],
    ];
  const ts = lod ? [0, 0.34, 0.66, 1.0] : [0, 0.18, 0.38, 0.58, 0.78, 1.0];
  const leafShades = [C.root, C.mossLight, C.rootLight, C.rootDark, C.root, C.mossLight, C.moss];
  const frondPt = (az, R, H, t) => {
    const d = dirY(360 - az);
    const r = 0.24 + (R - 0.24) * Math.pow(t, 0.72);
    const y = 0.3 + H * Math.sin(Math.pow(t, 0.78) * Math.PI * 0.85);
    return [d[0] * r, y, d[2] * r];
  };
  frondDefs.forEach(([az, R, H], fi) => {
    const pts = ts.map((t) => frondPt(az, R, H, t));
    const radii = ts.map((t) => 0.155 - 0.12 * Math.pow(t, 0.9));
    stem(p, pts, radii, lod ? 4 : 6, fi % 2 ? C.rootDark : C.mossDark);
    const leafTs = lod
      ? [0.24, 0.44, 0.64, 0.84]
      : [0.17, 0.28, 0.39, 0.5, 0.61, 0.72, 0.83];
    leafTs.forEach((t, li) => {
      const side = li % 2 ? 1 : -1;
      const base = frondPt(az, R, H, t);
      const d = dirY(360 - az);
      const nrm = [-d[2], 0, d[0]];
      const len = 0.4 + 0.1 * Math.sin((t + fi) * 3.1);
      const at = [
        base[0] + nrm[0] * side * (0.2 + 0.04 * t) + d[0] * 0.05,
        base[1] - 0.01 + 0.04 * (1 - t),
        base[2] + nrm[2] * side * (0.2 + 0.04 * t) + d[2] * 0.05,
      ];
      const yawX = d[0] * 0.62 + nrm[0] * side * 0.8;
      const yawZ = d[2] * 0.62 + nrm[2] * side * 0.8;
      const yawDeg = -Math.atan2(yawZ, yawX) / DEG;
      blob(p, {
        at, scale: [len, 0.085, 0.185], rot: [0, yawDeg, -14 - 10 * (1 - t)],
        color: leafShades[(li + fi) % leafShades.length],
      });
    });
  });

  // 2 small ground shoots (LOD0) / 1 (LOD1)
  const shoots = lod ? [[-0.52, 22, 0.8]] : [[-0.52, 22, 0.8], [0.56, 205, 0.68]];
  for (const [x, az, h] of shoots) {
    const d = dirY(az);
    const pts = [[x, 0.22, 0.2], [x + d[0] * 0.16, 0.22 + h * 0.55, 0.2 + d[2] * 0.16], [x + d[0] * 0.34, 0.22 + h, 0.2 + d[2] * 0.34]];
    stem(p, pts, [0.09, 0.07, 0.03], lod ? 4 : 6, C.rootDark);
    const leaves = lod ? 2 : 3;
    for (let k = 0; k < leaves; k += 1) {
      const a = az + (k - 1) * 62;
      const ld = dirY(-a);
      blob(p, {
        at: [pts[2][0] + ld[0] * 0.14, pts[2][1] + 0.1 - k * 0.05, pts[2][2] + ld[2] * 0.14],
        scale: [0.24, 0.075, 0.15], rot: [0, -a, 22 + k * 8],
        color: k % 2 ? C.root : C.rootLight,
      });
    }
  }
  return finalize([p]);
}

// ===========================================================================
// 2. giant_sunflower — 2.4 x 4.8 x 2.4 — leaning stem, 4 big leaves, 1.3 m head
// ===========================================================================
function buildGiantSunflower(lod) {
  const p = new Part('giant_sunflower');
  // leafy base mound + clumps
  mossMound(p, { r: 0.86, h: 0.38, seg: lod ? 8 : 12 });
  const clumps = lod
    ? [[-0.5, 0.16, 0.35, 0.24, C.mossDark], [0.46, 0.15, -0.32, 0.22, C.mossLight]]
    : [[-0.5, 0.16, 0.35, 0.24, C.mossDark], [0.46, 0.15, -0.32, 0.22, C.mossLight], [0.12, 0.15, 0.52, 0.22, C.moss], [-0.3, 0.13, -0.48, 0.2, C.rootDark]];
  for (const [x, y, z, rad, col] of clumps) {
    p.ico({ r: rad, detail: 0, floor: -rad * 0.6, at: [x, y, z], scale: [1.2, 0.62, 1.05], color: col });
  }
  // leaning chunky stem
  const stemPts = lod
    ? [[0, 0.22, 0.06], [0.02, 2.1, 0.0], [0.05, 3.98, -0.12]]
    : [[0, 0.22, 0.08], [-0.05, 1.25, 0.05], [0.04, 2.25, 0.0], [0.02, 3.2, -0.06], [0.05, 3.98, -0.12]];
  stem(p, stemPts, lod ? [0.27, 0.20, 0.14] : [0.28, 0.24, 0.21, 0.18, 0.145], lod ? 7 : 11, C.rootDark);
  // stem bristles
  if (!lod) {
    for (let k = 0; k < 5; k += 1) {
      const y = 0.85 + k * 0.55;
      const a = k * 74 + 20;
      p.ico({ r: 0.055, detail: 0, at: [0.16 * Math.cos(a * DEG), y, 0.16 * Math.sin(a * DEG)], scale: [1, 1.2, 1], color: C.mossDark });
    }
  } else {
    p.ico({ r: 0.055, detail: 0, at: [0.15, 1.5, 0.06], color: C.mossDark });
  }

  // 4 big closed leaves
  const leafPoly = [[0, 0], [0.18, 0.2], [0.5, 0.33], [0.82, 0.25], [1.0, 0], [0.82, -0.22], [0.5, -0.3], [0.18, -0.19]];
  const leafDefs = lod
    ? [[1.05, 0, 1.02, C.root], [1.72, 178, 0.98, C.rootDark], [2.35, 88, 1.0, C.rootLight], [2.72, 268, 0.92, C.root]]
    : [[1.05, 4, 1.05, C.root], [1.66, 178, 1.0, C.rootDark], [2.26, 92, 1.03, C.rootLight], [2.74, 266, 0.96, C.mossLight]];
  const stemAtY = (y) => {
    // interpolate stem center x/z by y (linear approx)
    const t = Math.min(1, Math.max(0, (y - 0.22) / 3.76));
    return [0.05 * t, y, 0.08 - 0.2 * t];
  };
  leafDefs.forEach(([y, az, L, col]) => {
    const s = stemAtY(y);
    const d = dirY(az);
    const base = [s[0] + d[0] * 0.12, y, s[2] + d[2] * 0.12];
    // stalk
    stem(p, [[s[0], y - 0.05, s[2]], [base[0] + d[0] * 0.1, y + 0.02, base[2] + d[2] * 0.1]], [0.07, 0.055], lod ? 5 : 6, C.rootDark);
    if (!lod) {
      p.extrude({
        poly: leafPoly, depth: 0.16, bevel: 0.04, at: [base[0] + d[0] * 0.08, y + 0.02, base[2] + d[2] * 0.08],
        rot: [-70, az, 20], scale: [L, L, 1],
        color: ({ n }) => (n[2] > 0.2 ? col : C.rootDark),
      });
      // midrib ridge
      const tip = [base[0] + d[0] * (0.1 + L * 0.88), y + 0.02 + L * 0.36, base[2] + d[2] * (0.1 + L * 0.88)];
      stem(p, [[base[0] + d[0] * 0.12, y + 0.1, base[2] + d[2] * 0.12], tip], [0.036, 0.015], 4, C.rootLight);
    } else {
      const poly6 = [[0, 0], [0.26, 0.2], [0.62, 0.23], [1.0, 0], [0.62, -0.21], [0.26, -0.18]];
      p.extrude({
        poly: poly6, depth: 0.14, bevel: 0, at: [base[0] + d[0] * 0.08, y + 0.02, base[2] + d[2] * 0.08],
        rot: [-70, az, 20], scale: [L, L, 1], color: col,
      });
    }
  });

  // leaf-sheath collars around the stem
  for (const [y, rr] of (lod ? [[1.4, 0.21]] : [[0.78, 0.28], [1.45, 0.24], [2.05, 0.215]])) {
    const t = (y - 0.22) / 3.76;
    p.ring({
      R: rr * 0.92, seg: lod ? 6 : 9, at: [0.05 * t, y, 0.08 - 0.2 * t],
      section: [[-0.045, -0.075], [0.045, -0.075], [0.045, 0.075], [-0.045, 0.075]],
      color: C.mossDark,
    });
  }
  // head (faces -Z)
  const H = [0.05, 4.12, -0.24];
  // green calyx behind the head (toward +Z)
  p.lathe({
    profile: lod
      ? [[0, -0.18], [0.34, -0.12], [0.5, 0.0], [0.42, 0.01], [0, 0.01]]
      : [[0, -0.2], [0.24, -0.17], [0.44, -0.06], [0.5, 0.02], [0.42, 0.01], [0, 0.0]],
    seg: lod ? 10 : 14, phase: 10, at: H, rot: [-90, 0, 0],
    color: ({ band }) => (band <= 1 ? C.rootDark : C.root),
  });
  // seed disc
  p.lathe({
    profile: lod
      ? [[0, -0.02], [0.44, -0.02], [0.46, 0.05], [0.34, 0.12], [0, 0.13]]
      : [[0, -0.03], [0.3, -0.03], [0.44, -0.02], [0.47, 0.04], [0.45, 0.1], [0.32, 0.14], [0, 0.15]],
    seg: lod ? 12 : 16, phase: 0, at: H, rot: [-90, 0, 0],
    color: ({ band }) => (band >= 3 ? C.brassDark : band >= 1 ? C.seedBrown : C.timberDark),
  });
  // petals: outer ring + inner ring of chunky closed ellipsoids in X-Y plane
  const petalOuter = lod ? 10 : 13;
  const petalInner = lod ? 7 : 10;
  const outerCols = [C.orange, C.orangeLight, C.orangeDark, C.orange, C.brassLight];
  for (let k = 0; k < petalOuter; k += 1) {
    const a = (k / petalOuter) * 360 + 8;
    const rad = a * DEG;
    blob(p, {
      at: [H[0] + Math.cos(rad) * 0.48, H[1] + Math.sin(rad) * 0.48, H[2] - 0.02],
      scale: [0.22, 0.13, 0.07], rot: [4, 0, a],
      color: outerCols[k % outerCols.length],
    });
  }
  const innerCols = [C.orangeLight, C.brassLight, C.orangeLight, C.orange];
  for (let k = 0; k < petalInner; k += 1) {
    const a = (k / petalInner) * 360 + 26;
    const rad = a * DEG;
    blob(p, {
      at: [H[0] + Math.cos(rad) * 0.35, H[1] + Math.sin(rad) * 0.35, H[2] - 0.1],
      scale: [0.17, 0.105, 0.07], rot: [8, 0, a],
      color: innerCols[k % innerCols.length],
    });
  }
  // spiral seed bumps on front face
  const seedRings = lod
    ? [[0, 1], [0.15, 4], [0.28, 4]]
    : [[0, 1], [0.15, 5], [0.28, 8], [0.39, 10]];
  const seedCols = [C.seed, C.brass, C.seedBrown, C.seedPale];
  let si = 0;
  for (const [rr, count] of seedRings) {
    for (let k = 0; k < count; k += 1) {
      const a = (k / Math.max(1, count)) * 360 + rr * 900;
      const rad = a * DEG;
      const rSize = rr > 0.32 ? 0.055 : rr > 0.2 ? 0.062 : 0.07;
      blob(p, {
        at: [H[0] + Math.cos(rad) * rr, H[1] + Math.sin(rad) * rr, H[2] - 0.17],
        scale: [rSize, rSize, rSize * 0.55],
        color: seedCols[si % seedCols.length],
      });
      si += 1;
    }
  }
  // two small ground sprouts
  const sprouts = lod ? [[-0.55, 30]] : [[-0.55, 30], [0.6, 210]];
  const sprPoly = [[0, 0], [0.32, 0.2], [0.72, 0.16], [1.0, 0], [0.66, -0.16], [0.28, -0.18]];
  for (const [x, az] of sprouts) {
    const d = dirY(az);
    p.extrude({
      poly: sprPoly, depth: 0.07, bevel: 0, at: [x, 0.26, 0.28 - (x < 0 ? 0.4 : 0)],
      rot: [-66, az, 34], scale: [0.52, 0.42, 1], color: C.rootLight,
    });
  }
  return finalize([p]);
}

// ===========================================================================
// 3. giant_pod_plant — 2.6 x 3.0 x 2.6 — 3 splitting pods with pearl seeds
// ===========================================================================
function norm3(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

function podBuilder(p, { C: center, S, axis, nValves, tilt, droop = -1, valveDetail = 1, seedCount, seedCols, coreDetail = 0, lite = false }) {
  const ax = norm3(axis);
  // local frame around axis: pick r0 horizontal-ish perpendicular
  const ref = Math.abs(ax[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0];
  let ux = norm3([ax[1] * ref[2] - ax[2] * ref[1], ax[2] * ref[0] - ax[0] * ref[2], ax[0] * ref[1] - ax[1] * ref[0]]);
  let uz = [ax[1] * ux[2] - ax[2] * ux[1], ax[2] * ux[0] - ax[0] * ux[2], ax[0] * ux[1] - ax[1] * ux[0]];
  // NOTE: cross(ux, ax) basis; either handedness works for closed solids
  // pod core cup
  p.ico({
    r: 1, detail: coreDetail, at: [center[0] + ax[0] * 0.16 * S, center[1] + ax[1] * 0.16 * S, center[2] + ax[2] * 0.16 * S],
    scale: [0.34 * S, 0.3 * S, 0.34 * S], color: C.seedBrown,
  });
  // valves arranged around axis
  for (let k = 0; k < nValves; k += 1) {
    const ang = (k / nValves) * Math.PI * 2 + 0.35;
    const rdir = norm3([ux[0] * Math.cos(ang) + uz[0] * Math.sin(ang), ux[1] * Math.cos(ang) + uz[1] * Math.sin(ang), ux[2] * Math.cos(ang) + uz[2] * Math.sin(ang)]);
    const tl = (tilt + (k === droop ? 55 : 0)) * DEG;
    // valve long axis tilted outward from pod axis
    const vdir = norm3([ax[0] * Math.cos(tl) + rdir[0] * Math.sin(tl), ax[1] * Math.cos(tl) + rdir[1] * Math.sin(tl), ax[2] * Math.cos(tl) + rdir[2] * Math.sin(tl)]);
    // thickness axis = radial (orthogonalised against vdir)
    const dotVR = vdir[0] * rdir[0] + vdir[1] * rdir[1] + vdir[2] * rdir[2];
    const rz = norm3([rdir[0] - vdir[0] * dotVR, rdir[1] - vdir[1] * dotVR, rdir[2] - vdir[2] * dotVR]);
    const rx = [vdir[1] * rz[2] - vdir[2] * rz[1], vdir[2] * rz[0] - vdir[0] * rz[2], vdir[0] * rz[1] - vdir[1] * rz[0]];
    const offA = 0.28 * S;
    const offR = 0.2 * S;
    const cpos = [
      center[0] + ax[0] * offA + rdir[0] * offR,
      center[1] + ax[1] * offA + rdir[1] * offR,
      center[2] + ax[2] * offA + rdir[2] * offR,
    ];
    const halfW = (nValves === 3 ? 0.38 : 0.3) * S;
    const halfL = 0.5 * S;
    const halfT = 0.1 * S;
    p.ico({
      r: 1, detail: valveDetail, at: cpos, scale: [halfW, halfL, halfT], basis: [rx, vdir, rz],
      color: k % 2 ? C.rootDark : C.root,
    });
    // valve rim highlight ridge near the lip (LOD0)
    if (!lite) {
      const tipPos = [
        cpos[0] + vdir[0] * halfL * 0.82, cpos[1] + vdir[1] * halfL * 0.82, cpos[2] + vdir[2] * halfL * 0.82,
      ];
      blob(p, { at: tipPos, scale: [halfW * 0.55, 0.06, halfT * 1.05], basis: [rx, vdir, rz], color: C.mossLight });
    }
  }
  // seed pearls inside the mouth
  const offs = [
    [0, 0.62, 0], [0.5, 0.52, 0.2], [-0.46, 0.5, 0.28], [0.12, 0.5, -0.52],
    [-0.28, 0.46, -0.42], [0.4, 0.42, -0.3], [-0.12, 0.72, 0.18], [0.24, 0.68, 0.34],
  ];
  for (let k = 0; k < seedCount; k += 1) {
    const [ox, oa, oz] = offs[k % offs.length];
    const pos = [
      center[0] + ax[0] * oa * S + (ux[0] * ox + uz[0] * oz) * S * 0.26,
      center[1] + ax[1] * oa * S + (ux[1] * ox + uz[1] * oz) * S * 0.26,
      center[2] + ax[2] * oa * S + (ux[2] * ox + uz[2] * oz) * S * 0.26,
    ];
    const rad = (k === 0 ? 0.16 : 0.115) * S * (0.9 + 0.15 * Math.sin(k * 2.3));
    blob(p, { at: pos, scale: [rad, rad, rad], color: seedCols[k % seedCols.length] });
  }
}

function buildGiantPodPlant(lod) {
  const p = new Part('giant_pod_plant');
  // moss base clump + stones
  mossMound(p, { r: 0.88, h: 0.4, seg: lod ? 8 : 12 });
  const clumps = lod
    ? [[0.45, 0.17, 0.38, 0.24, C.mossDark], [-0.5, 0.15, 0.3, 0.22, C.mossLight]]
    : [[0.45, 0.17, 0.38, 0.24, C.mossDark], [-0.5, 0.15, 0.3, 0.22, C.mossLight], [-0.2, 0.14, -0.48, 0.22, C.moss], [0.3, 0.13, -0.44, 0.18, C.stone]];
  for (const [x, y, z, rad, col] of clumps) {
    p.ico({ r: rad, detail: 0, floor: -rad * 0.6, at: [x, y, z], scale: [1.15, 0.62, 1.05], rot: [0, 40, 0], color: col });
  }
  // 3 stalks
  const stalks = [
    { pts: lod ? [[0.02, 0.22, 0.04], [0.0, 1.85, 0.0]] : [[0.02, 0.22, 0.04], [0.08, 1.1, 0.02], [0.0, 1.85, 0.0]], rad: [0.2, 0.13], end: [0, 1.85, 0] },
    { pts: lod ? [[-0.08, 0.22, 0.06], [-0.7, 1.32, 0.12]] : [[-0.08, 0.22, 0.06], [-0.42, 0.9, 0.12], [-0.7, 1.32, 0.12]], rad: [0.16, 0.1], end: [-0.7, 1.32, 0.12] },
    { pts: lod ? [[0.08, 0.22, -0.02], [0.6, 0.82, -0.3]] : [[0.08, 0.22, -0.02], [0.36, 0.58, -0.16], [0.6, 0.82, -0.3]], rad: [0.14, 0.09], end: [0.6, 0.82, -0.3] },
  ];
  for (const s of stalks) {
    const n = s.pts.length;
    const rr = lod ? s.rad : s.pts.map((_, i) => s.rad[0] + (s.rad[1] - s.rad[0]) * (i / (n - 1)));
    stem(p, s.pts, rr, lod ? 5 : 8, C.rootDark);
  }
  const podA = [0.0, 2.18, -0.04];
  const podB = [-0.66, 1.6, 0.12];
  const podC = [0.64, 0.98, -0.32];
  const seedCols = [C.seed, C.brassLight, C.seedPale, C.seed];
  if (!lod) {
    podBuilder(p, { C: podA, S: 1.02, axis: [0.04, 1, -0.26], nValves: 4, tilt: 36, droop: -1, valveDetail: 1, seedCount: 8, seedCols, coreDetail: 1 });
    podBuilder(p, { C: podB, S: 0.9, axis: [-0.5, 0.86, -0.2], nValves: 4, tilt: 38, droop: -1, valveDetail: 1, seedCount: 6, seedCols, coreDetail: 0 });
    podBuilder(p, { C: podC, S: 0.8, axis: [0.46, 0.76, -0.46], nValves: 4, tilt: 44, droop: 2, valveDetail: 1, seedCount: 5, seedCols, coreDetail: 0 });
  } else {
    podBuilder(p, { C: podA, S: 1.02, axis: [0.04, 1, -0.26], nValves: 4, tilt: 36, droop: -1, valveDetail: 1, seedCount: 5, seedCols, lite: true, coreDetail: 0 });
    podBuilder(p, { C: podB, S: 0.9, axis: [-0.5, 0.86, -0.2], nValves: 3, tilt: 38, droop: -1, valveDetail: 0, seedCount: 4, seedCols, lite: true });
    podBuilder(p, { C: podC, S: 0.8, axis: [0.46, 0.76, -0.46], nValves: 3, tilt: 44, droop: 2, valveDetail: 0, seedCount: 3, seedCols, lite: true });
  }
  // curling tendrils
  const tendrils = lod
    ? [
      [[-0.4, 0.82, 0.08], [-0.6, 1.05, -0.12], [-0.44, 1.22, -0.3], [-0.58, 1.38, -0.36]],
      [[0.35, 0.6, -0.14], [0.56, 0.66, 0.08], [0.74, 0.8, 0.16], [0.66, 0.96, 0.26]],
    ]
    : [
      [[-0.4, 0.82, 0.08], [-0.62, 1.0, -0.1], [-0.5, 1.2, -0.28], [-0.36, 1.34, -0.22], [-0.48, 1.46, -0.12]],
      [[0.35, 0.6, -0.14], [0.54, 0.62, 0.06], [0.72, 0.74, 0.16], [0.82, 0.9, 0.14], [0.72, 1.02, 0.04]],
      [[0.05, 1.2, 0.0], [0.32, 1.34, 0.16], [0.44, 1.52, 0.06], [0.36, 1.66, -0.04]],
      [[-0.45, 1.05, 0.1], [-0.2, 1.22, -0.16], [-0.08, 1.4, -0.2], [-0.16, 1.52, -0.1]],
    ];
  for (const pts of tendrils) {
    const n = pts.length;
    const rr = pts.map((_, i) => 0.055 - 0.035 * (i / (n - 1)));
    stem(p, pts, rr, lod ? 4 : 6, C.rootLight);
  }
  // 4 broad base leaves
  const baseLeafPoly = [[0, 0], [0.22, 0.2], [0.55, 0.3], [0.86, 0.2], [1.0, 0], [0.84, -0.18], [0.52, -0.27], [0.2, -0.17]];
  const leafDefs = lod
    ? [[0, 1.02, C.root], [178, 1.0, C.rootDark], [90, 1.02, C.rootLight], [268, 0.96, C.mossLight]]
    : [[6, 1.0, C.root], [176, 0.98, C.rootDark], [92, 1.0, C.rootLight], [266, 0.94, C.mossLight]];
  for (const [az, L, col] of leafDefs) {
    const d = dirY(az);
    const base = [d[0] * 0.16, 0.3, d[2] * 0.16];
    stem(p, [[d[0] * 0.04, 0.18, d[2] * 0.04], [base[0] + d[0] * 0.14, 0.34, base[2] + d[2] * 0.14]], [0.085, 0.06], lod ? 4 : 6, C.rootDark);
    if (!lod) {
      p.extrude({
        poly: baseLeafPoly, depth: 0.14, bevel: 0.03, at: [base[0] + d[0] * 0.12, 0.32, base[2] + d[2] * 0.12],
        rot: [-72, az, 18], scale: [L, L, 1],
        color: ({ n }) => (n[2] > 0.25 ? col : C.mossDark),
      });
    } else {
      const poly6 = [[0, 0], [0.28, 0.22], [0.64, 0.25], [1.0, 0], [0.64, -0.22], [0.28, -0.2]];
      p.extrude({
        poly: poly6, depth: 0.12, bevel: 0, at: [base[0] + d[0] * 0.12, 0.32, base[2] + d[2] * 0.12],
        rot: [-72, az, 18], scale: [L, L, 1], color: col,
      });
    }
  }
  // sepals hugging the pod bases on their stalks
  const sepalDefs = lod
    ? [[podA, [0.04, 1, -0.26], 1.02, 0, 1], [podB, [-0.5, 0.86, -0.2], 0.9, 140, 1]]
    : [[podA, [0.04, 1, -0.26], 1.02, 0, 2], [podB, [-0.5, 0.86, -0.2], 0.9, 140, 2], [podC, [0.46, 0.76, -0.46], 0.8, 260, 2]];
  for (const [pc, axis, S, az0, count] of sepalDefs) {
    const ax = norm3(axis);
    for (let k = 0; k < count; k += 1) {
      const az = az0 + k * 180;
      const d = dirY(az);
      blob(p, {
        at: [pc[0] - ax[0] * 0.16 * S + d[0] * 0.11, pc[1] - ax[1] * 0.16 * S - 0.03, pc[2] - ax[2] * 0.16 * S + d[2] * 0.11],
        scale: [0.24, 0.09, 0.14], rot: [0, az, -30], color: C.mossDark,
      });
    }
  }
  return finalize([p]);
}

// ===========================================================================
// 4. giant_grass_clump — 2.0 x 1.6 x 2.0 — 13 chunky blades + 3 seed heads
// ===========================================================================
function grassBlade(p, { bx, bz, yaw, len, curve, width, color, pts = 5, seg = 8 }) {
  const local = [];
  const radii = [];
  const ts = pts === 5 ? [0, 0.3, 0.58, 0.82, 1.0] : pts === 4 ? [0, 0.38, 0.72, 1.0] : [0, 0.55, 1.0];
  ts.forEach((t, i) => {
    local.push([curve * Math.pow(t, 1.7), len * t, 0]);
    const taper = [1, 0.94, 0.76, 0.5, 0.16][i];
    radii.push(Math.max(0.022, width * taper));
  });
  p.tube({
    points: local, radii, seg, phase: 45,
    scale: [1, 1, 0.46], rot: [0, yaw, 0], at: [bx, 0.14, bz], color,
  });
}

function buildGiantGrassClump(lod) {
  const p = new Part('giant_grass_clump');
  mossMound(p, { r: 0.62, h: 0.28, seg: lod ? 9 : 14 });
  const clumps = lod
    ? [[0.36, 0.12, 0.3, 0.2, C.mossDark], [-0.38, 0.11, -0.26, 0.18, C.stone]]
    : [[0.36, 0.12, 0.3, 0.2, C.mossDark], [-0.38, 0.11, -0.26, 0.18, C.stone], [-0.3, 0.11, 0.34, 0.17, C.mossLight], [0.28, 0.1, -0.36, 0.16, C.moss]];
  for (const [x, y, z, rad, col] of clumps) {
    p.ico({ r: rad, detail: 0, floor: -rad * 0.6, at: [x, y, z], scale: [1.15, 0.6, 1.05], color: col });
  }
  const cols = [C.moss, C.root, C.rootLight, C.rootDark, C.mossLight, C.mossDark, C.root];
  const defs = lod
    ? [
      [0, 0.82, 1.3, 0.82, 0.115], [36, 0.76, 1.05, 0.72, 0.11], [72, 0.8, 1.28, 0.8, 0.115],
      [110, 0.74, 1.0, 0.7, 0.105], [148, 0.82, 1.26, 0.8, 0.115], [186, 0.78, 1.12, 0.74, 0.11],
      [222, 0.84, 1.3, 0.82, 0.115], [258, 0.76, 1.04, 0.72, 0.105], [294, 0.8, 1.24, 0.78, 0.115],
      [330, 0.74, 1.08, 0.72, 0.11],
    ]
    : [
      [0, 0.82, 1.3, 0.82, 0.115], [28, 0.74, 1.06, 0.72, 0.11], [56, 0.8, 1.32, 0.8, 0.12],
      [84, 0.76, 1.0, 0.7, 0.105], [112, 0.82, 1.24, 0.8, 0.115], [140, 0.72, 0.94, 0.68, 0.105],
      [168, 0.84, 1.28, 0.82, 0.115], [196, 0.76, 1.04, 0.72, 0.11], [224, 0.82, 1.2, 0.78, 0.115],
      [252, 0.74, 0.96, 0.7, 0.105], [278, 0.8, 1.26, 0.8, 0.115], [304, 0.74, 1.1, 0.74, 0.11],
      [332, 0.8, 1.16, 0.76, 0.115],
    ];
  defs.forEach(([yaw, br, len, curve, width], i) => {
    const d = dirY(yaw);
    grassBlade(p, {
      bx: d[0] * br * 0.28, bz: d[2] * br * 0.28, yaw, len, curve, width,
      color: cols[i % cols.length], pts: lod ? 4 : 5, seg: lod ? 5 : 8,
    });
  });
  // short ground blades
  const groundCount = lod ? 3 : 5;
  for (let k = 0; k < groundCount; k += 1) {
    const yaw = 40 + k * 71;
    const d = dirY(yaw);
    grassBlade(p, {
      bx: d[0] * 0.46, bz: d[2] * 0.46, yaw, len: 0.5 + (k % 2) * 0.12, curve: 0.36, width: 0.085,
      color: k % 2 ? C.rootDark : C.mossDark, pts: lod ? 3 : 4, seg: lod ? 4 : 6,
    });
  }
  // 3 seed-head stalks with chunky grain bundles
  const stalks = lod
    ? [
      { base: [0.12, 0.2, 0.05], top: [0.16, 1.34, -0.02], n: 5, seg: 4 },
      { base: [-0.24, 0.2, 0.16], top: [-0.33, 1.2, 0.22], n: 5, seg: 4 },
      { base: [0.04, 0.2, -0.26], top: [0.1, 1.26, -0.36], n: 5, seg: 4 },
    ]
    : [
      { base: [0.12, 0.2, 0.05], top: [0.16, 1.34, -0.02], n: 7, seg: 6 },
      { base: [-0.24, 0.2, 0.16], top: [-0.33, 1.2, 0.22], n: 6, seg: 6 },
      { base: [0.04, 0.2, -0.26], top: [0.1, 1.26, -0.36], n: 6, seg: 6 },
    ];
  const grainCols = [C.brassLight, C.brass, C.orangeLight, C.seed, C.brass];
  stalks.forEach((s, si) => {
    const mid = [
      (s.base[0] + s.top[0]) / 2 + (si === 1 ? -0.06 : 0.04),
      (s.base[1] + s.top[1]) / 2,
      (s.base[2] + s.top[2]) / 2 + (si === 2 ? -0.05 : 0.03),
    ];
    stem(p, [s.base, mid, s.top], lod ? [0.035, 0.03, 0.024] : [0.042, 0.034, 0.026], lod ? 4 : 6, C.rootDark);
    const dirTop = norm3([s.top[0] - mid[0], s.top[1] - mid[1], s.top[2] - mid[2]]);
    for (let k = 0; k < s.n; k += 1) {
      const t = k / Math.max(1, s.n - 1);
      const y = s.top[1] - 0.24 + t * 0.36;
      const ang = k * 137.5;
      const rad = 0.075 + 0.025 * Math.sin(k * 1.7);
      const ox = Math.cos(ang * DEG) * rad, oz = Math.sin(ang * DEG) * rad;
      blob(p, {
        at: [s.top[0] + ox, y, s.top[2] + oz],
        scale: [0.075, 0.115, 0.075], rot: [0, ang, 12],
        color: grainCols[(k + si) % grainCols.length],
      });
    }
    // tip leaf/spike
    blob(p, {
      at: [s.top[0] + dirTop[0] * 0.13, s.top[1] + 0.16, s.top[2] + dirTop[2] * 0.13],
      scale: [0.05, 0.13, 0.05], rot: [0, si * 50, 8], color: C.root,
    });
  });
  return finalize([p]);
}

// ---------------------------------------------------------------- pipeline
function pack(rawFile, outDir, idOut, ratio = 1.0) {
  execFileSync(process.execPath, [
    path.join(PIPE, 'lod.mjs'), '--in', rawFile, '--out-dir', outDir, '--id', idOut, '--ratios', String(ratio),
  ], { stdio: 'inherit' });
}

function worldStats(file) {
  const { json } = readGlb(file);
  const nodes = json.nodes ?? [];
  const parent = new Array(nodes.length).fill(-1);
  nodes.forEach((n, i) => (n.children ?? []).forEach((c) => { parent[c] = i; }));
  const off = (i) => {
    const t = [0, 0, 0];
    for (let k = i; k >= 0; k = parent[k]) {
      const v = nodes[k].translation ?? [0, 0, 0];
      t[0] += v[0]; t[1] += v[1]; t[2] += v[2];
    }
    return t;
  };
  let tris = 0;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  nodes.forEach((n, i) => {
    if (n.mesh === undefined) return;
    const o = off(i);
    for (const prim of json.meshes[n.mesh].primitives ?? []) {
      tris += Math.round((json.accessors[prim.indices]?.count ?? 0) / 3);
      const acc = json.accessors[prim.attributes.POSITION];
      for (let c = 0; c < 3; c += 1) {
        min[c] = Math.min(min[c], acc.min[c] + o[c]);
        max[c] = Math.max(max[c], acc.max[c] + o[c]);
      }
    }
  });
  return { tris, min, max, size: [0, 1, 2].map((c) => max[c] - min[c]) };
}

const DEFS = [
  {
    name: 'giant_fern',
    solid: true,
    parts: buildGiantFern,
    meta: {
      wave: 2, lane: 'W2-K', theme: 'wild', tags: ['super_nature', 'wild'],
      aether_use: 'Oversized 3.5 m wild fern with a curled fiddlehead spiral and seven arching fronds for the super-nature jungle floor.',
    },
  },
  {
    name: 'giant_sunflower',
    solid: true,
    parts: buildGiantSunflower,
    meta: {
      wave: 2, lane: 'W2-K', theme: 'wild', tags: ['super_nature', 'wild'],
      aether_use: 'Towering 4.8 m giant sunflower with a 1.3 m two-ring head and chunky broad leaves, landmark flora of the wild biome.',
    },
  },
  {
    name: 'giant_pod_plant',
    solid: true,
    parts: buildGiantPodPlant,
    meta: {
      wave: 2, lane: 'W2-K', theme: 'wild', tags: ['super_nature', 'wild'],
      aether_use: 'Three-metre wild pod plant with three splitting seed pods full of pearl seeds and curling tendrils.',
    },
  },
  {
    name: 'giant_grass_clump',
    solid: true,
    parts: buildGiantGrassClump,
    meta: {
      wave: 2, lane: 'W2-K', theme: 'wild', tags: ['super_nature', 'wild'],
      aether_use: 'Chest-high super-nature grass clump with chunky arching blades and three grain seed heads.',
    },
  },
];

function buildAsset(def) {
  fs.mkdirSync(RAW, { recursive: true });
  const outDir = path.join(OUT, def.name);
  fs.mkdirSync(outDir, { recursive: true });
  const raw0 = path.join(RAW, `${def.name}_raw0.glb`);
  const raw1 = path.join(RAW, `${def.name}_raw1.glb`);
  writeProp(raw0, def.name, def.parts(0));
  writeProp(raw1, def.name, def.parts(1));
  pack(raw0, outDir, def.name);
  const tmp = path.join(RAW, '_lods');
  fs.mkdirSync(tmp, { recursive: true });
  pack(raw1, tmp, `${def.name}_auth1`);
  fs.copyFileSync(path.join(tmp, `${def.name}_auth1_lod0.glb`), path.join(outDir, `${def.name}_lod1.glb`));
  const s0 = worldStats(path.join(outDir, `${def.name}_lod0.glb`));
  const s1 = worldStats(path.join(outDir, `${def.name}_lod1.glb`));
  const sidecar = {
    id: def.name,
    size_m: s0.size.map((v) => Number(v.toFixed(2))),
    place: 'floor',
    solid: def.solid,
    tris_lod0: s0.tris,
    tris_lod1: s1.tris,
    ...def.meta,
  };
  fs.writeFileSync(path.join(outDir, `${def.name}.json`), JSON.stringify(sidecar, null, 2) + '\n');
  console.log(`${def.name}: lod0=${s0.tris} lod1=${s1.tris} (${(s1.tris / s0.tris * 100).toFixed(1)}%) size=${s0.size.map((v) => v.toFixed(2)).join('x')} min_y=${s0.min[1].toFixed(3)}`);
}

for (const def of DEFS) buildAsset(def);
