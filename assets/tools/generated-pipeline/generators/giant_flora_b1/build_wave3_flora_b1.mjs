// build_wave3_flora_b1.mjs — Wave 3 · Lane W3-G — giant_flora_b1 (oversized super-nature).
// Deterministic generator: authored LOD0 + authored LOD1 per asset, packed through lod.mjs.
// Usage (from repo root): node assets/tools/generated-pipeline/generators/giant_flora_b1/build_wave3_flora_b1.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds, rng, DEG, shade } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');
const REPO = path.resolve(PIPE, '../../..');
const FOLDER = 'giant_flora_b1';
const RAW = path.join(REPO, '_work/generated_assets', FOLDER, 'raw');
const OUT = path.join(REPO, 'aether/assets/models/generated', FOLDER);

// ---------------------------------------------------------------------------
// Family palette (saturation <= 0.62, darks >= #222630, max channel <= 0xF2)
// ---------------------------------------------------------------------------
const C = {
  moss: '#5D744A',
  mossDark: '#4A5C3A',
  mossLight: '#748C5C',
  rootGreen: '#6FA347',
  rootGreenDark: '#537A36',
  rootGreenLight: '#86B45C',
  timber: '#6B4A32',
  timberDark: '#54392A',
  timberLight: '#856249',
  linen: '#D9C9A8',
  linenDark: '#BFAF8C',
  linenLight: '#E3D8BE',
  brass: '#B68B46',
  brassDark: '#94703C',
  stone: '#8A8172',
  stoneDark: '#6F685C',
  stoneLight: '#A39A8B',
  teal: '#395463',
  tealDark: '#2E4451',
  tealLight: '#4D6C7E',
  // storm cyan (sat 0.565) + pale tint (sat 0.38) — only used inside emissive_slot
  cyan: '#6FD3FF',
  cyanPale: '#9EE0FF',
};

const TAU = Math.PI * 2;
const addBox = (p, size, at, bevel, color, rot = [0, 0, 0], scale = [1, 1, 1]) =>
  p.box({ size, at, bevel, color, rot, scale });
const ringRect = (dr, dy) => [[-dr, -dy], [dr, -dy], [dr, dy], [-dr, dy]];

/** Translate all parts (root keeps pivot 0; child pivots move with their geometry). */
function shiftAll(parts, dx, dy, dz) {
  parts.forEach((part, idx) => {
    if (idx > 0) part.pivot = [part.pivot[0] + dx, part.pivot[1] + dy, part.pivot[2] + dz];
    for (const t of part.tris) t.v = t.v.map((v) => [v[0] + dx, v[1] + dy, v[2] + dz]);
  });
}
function groundCenter(parts, { cx = true, cz = true } = {}) {
  const b = bounds(parts);
  const dx = cx ? -(b.min[0] + b.max[0]) / 2 : 0;
  const dz = cz ? -(b.min[2] + b.max[2]) / 2 : 0;
  const dy = -b.min[1];
  shiftAll(parts, dx, dy, dz);
}

function patchPart(dst, src, { rot = [0, 0, 0], pivot = [0, 0, 0], at = [0, 0, 0] } = {}) {
  // rotate src tris around pivot then translate by at, merge into dst
  const [rx, ry, rz] = rot.map((d) => d * DEG);
  const xf = (p) => {
    let [x, y, z] = [p[0] - pivot[0], p[1] - pivot[1], p[2] - pivot[2]];
    [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
    [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)];
    [x, z] = [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)];
    return [x + pivot[0] + at[0], y + pivot[1] + at[1], z + pivot[2] + at[2]];
  };
  for (const t of src.tris) dst.tris.push({ v: t.v.map(xf), c: t.c });
  return dst;
}

function domePoint(cx, cy, cz, rx, ry, thetaDeg, phiDeg) {
  const th = thetaDeg * DEG, ph = phiDeg * DEG;
  return [cx + rx * Math.sin(th) * Math.cos(ph), cy + ry * Math.cos(th), cz + rx * Math.sin(th) * Math.sin(ph)];
}

function patch(rawFile, outDir, idOut, ratio = 1.0) {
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
    for (let k = i; k >= 0; k = parent[k]) { const v = nodes[k].translation ?? [0, 0, 0]; t[0] += v[0]; t[1] += v[1]; t[2] += v[2]; }
    return t;
  };
  let tris = 0;
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  nodes.forEach((n, i) => {
    if (n.mesh === undefined) return;
    const o = off(i);
    for (const prim of json.meshes[n.mesh].primitives ?? []) {
      tris += Math.round((json.accessors[prim.indices]?.count ?? 0) / 3);
      const acc = json.accessors[prim.attributes.POSITION];
      for (let c = 0; c < 3; c += 1) { min[c] = Math.min(min[c], acc.min[c] + o[c]); max[c] = Math.max(max[c], acc.max[c] + o[c]); }
    }
  });
  return { tris, min, max, size: [0, 1, 2].map((c) => max[c] - min[c]) };
}

// ===========================================================================
// 1. giant_glow_cap — [3.2, 4.0, 3.2] — 4 m glow mushroom with nested caps
// ===========================================================================
function buildGlowCap(lod) {
  const root = new Part('giant_glow_cap');
  const cx = 0.12;
  const em = new Part('emissive_slot', [cx, 2.42, 0]);

  // --- thick curving stem (sculpted, mossy base / pale stalk) ---
  root.tube({
    points: [[-0.5, 0.02, 0.08], [-0.49, 0.55, 0.05], [-0.39, 1.2, 0.0], [-0.15, 1.85, -0.03], [cx, 2.44, 0]],
    radii: lod ? [0.53, 0.5, 0.45, 0.39, 0.35] : [0.55, 0.51, 0.46, 0.4, 0.35],
    seg: lod ? 7 : 10, phase: 45,
    color: ({ span }) => (span === 0 ? C.mossDark : span === 1 ? C.linenDark : span === 2 ? C.linen : C.linenDark),
  });
  // --- skirt ring on the stem ---
  root.lathe({
    profile: lod
      ? [[0.35, 0], [0.68, 0.03], [0.78, 0.12], [0.62, 0.17], [0.4, 0.22], [0.33, 0.3]]
      : [[0.35, 0], [0.64, 0.02], [0.78, 0.08], [0.81, 0.15], [0.7, 0.19], [0.55, 0.18], [0.42, 0.23], [0.33, 0.31]],
    seg: lod ? 9 : 13, phase: 10, at: [-0.27, 1.45, 0],
    color: ({ band }) => (band <= 1 ? C.linen : band <= 3 ? C.linenDark : C.linenLight),
  });

  // --- huge domed cap (closed lens lathe with concave gill underside) ---
  const capProfile = lod
    ? [[0, 2.46], [0.68, 2.54], [1.28, 2.68], [1.54, 2.84], [1.48, 3.1], [1.08, 3.5], [0.54, 3.82], [0, 4.0]]
    : [[0, 2.46], [0.42, 2.5], [0.86, 2.58], [1.2, 2.67], [1.42, 2.74], [1.54, 2.82], [1.56, 2.94],
      [1.5, 3.1], [1.34, 3.3], [1.08, 3.52], [0.74, 3.72], [0.38, 3.9], [0, 4.0]];
  root.lathe({
    profile: capProfile, seg: lod ? 11 : 18, phase: 10, at: [cx, 0, 0],
    color: ({ band }) => {
      const gillEnd = lod ? 2 : 4;
      if (band <= gillEnd) return C.linenDark;
      if (band === gillEnd + 1) return C.brass;
      if (band <= gillEnd + 5) return C.moss;
      if (band <= gillEnd + 7) return C.rootGreen;
      return C.mossLight;
    },
  });
  // cap rim lip (chunky torus-like band showing the cap thickness)
  root.ring({
    R: 1.54, seg: lod ? 11 : 18, at: [cx, 2.82, 0],
    section: ringRect(0.07, 0.06), color: C.brassDark,
  });

  // --- chunky gill ridges radiating under the cap ---
  const gillN = lod ? 5 : 9;
  for (let i = 0; i < gillN; i += 1) {
    const a = (i / gillN) * TAU + 0.2;
    const rad = 1.02;
    const px = cx + Math.cos(a) * rad, pz = Math.sin(a) * rad;
    addBox(root, [0.72, 0.16, 0.075], [px, 2.58, pz], 0, i % 2 ? C.brass : C.linen, [0, -a / DEG, 0]);
  }

  // --- emissive underside ring + central core ---
  em.ring({
    R: 0.75, seg: lod ? 10 : 14, at: [cx, 2.4, 0], section: ringRect(0.12, 0.1),
    color: ({ side }) => (side === 0 || side === 2 ? C.cyanPale : C.cyan),
  });
  em.ico({
    r: 1, detail: lod ? 0 : 1, at: [cx, 2.4, 0], scale: [0.6, 0.16, 0.6],
    color: C.cyanPale,
  });

  // --- spots on the dome ---
  const spots = lod
    ? [[22, 20, 0.26], [40, 130, 0.2], [36, 245, 0.24], [54, 75, 0.17], [50, 300, 0.19]]
    : [[17, 25, 0.26], [26, 100, 0.22], [24, 172, 0.2], [30, 235, 0.25], [34, 302, 0.2],
      [44, 55, 0.18], [48, 140, 0.22], [46, 205, 0.17], [52, 275, 0.21], [40, 335, 0.16]];
  spots.forEach(([th, ph, s], i) => {
    const p = domePoint(cx, 2.86, 0, 1.56, 1.14, th, ph);
    const norm = [Math.sin(th * DEG) * Math.cos(ph * DEG), Math.cos(th * DEG), Math.sin(th * DEG) * Math.sin(ph * DEG)];
    root.ico({
      r: 1, detail: lod ? 0 : (s > 0.2 ? 1 : 0),
      at: [p[0] - norm[0] * s * 0.12, p[1] - norm[1] * s * 0.12, p[2] - norm[2] * s * 0.12],
      scale: [s, 0.34 * s, s], rot: [0, -ph, -th],
      color: i % 3 === 0 ? C.linenLight : i % 3 === 1 ? C.linen : C.tealLight,
    });
  });

  // --- two smaller caps nested at the base ---
  const smallCap = (sx, sz, h, capTop, rad, phase, spotsList, tiltX, tiltZ) => {
    const stemH = capTop - 0.35 * h;
    root.tube({
      points: [[sx + 0.04, 0.02, sz + 0.03], [sx + 0.02, stemH * 0.55, sz], [sx, stemH, sz]],
      radii: [0.21, 0.18, 0.14], seg: lod ? 5 : 7, phase: 45, color: C.linenDark,
    });
    const prof = lod
      ? [[0, capTop - 0.1], [0.4 * rad, capTop - 0.07], [rad * 0.82, capTop], [rad, capTop + 0.12 * h],
        [rad * 0.82, capTop + 0.24 * h], [rad * 0.45, capTop + 0.32 * h], [0, capTop + 0.35 * h]]
      : [[0, capTop - 0.12], [0.3 * rad, capTop - 0.09], [0.68 * rad, capTop - 0.04], [0.92 * rad, capTop + 0.03 * h],
        [rad, capTop + 0.12 * h], [rad * 0.9, capTop + 0.21 * h], [rad * 0.68, capTop + 0.28 * h],
        [rad * 0.38, capTop + 0.33 * h], [0, capTop + 0.35 * h]];
    root.lathe({
      profile: prof, seg: lod ? 8 : 11, phase, at: [sx, 0, sz], rot: [tiltX, 0, tiltZ],
      color: ({ band }) => (band <= (lod ? 1 : 3) ? C.linenDark : band === (lod ? 2 : 4) ? C.brass
        : band % 2 ? C.moss : C.rootGreen),
    });
    for (const [th, ph, s] of spotsList) {
      const p = domePoint(sx, capTop + 0.04 * h, sz, rad * 0.94, 0.34 * h, th, ph);
      root.ico({
        r: 1, detail: 0, at: p, scale: [s, 0.34 * s, s], rot: [0, -ph, -th], color: C.linen,
      });
    }
  };
  smallCap(-1.02, 0.3, 1.62, 0.92, 0.62, 25,
    [[30, 40, 0.13], [46, 170, 0.11], [36, 280, 0.12]], 3, -4);
  smallCap(0.94, 0.36, 1.0, 0.58, 0.48, 5,
    [[30, 80, 0.095], [44, 230, 0.085]], -2, 4);

  // --- moss, stones and tufts at the base ---
  const mossList = lod
    ? [[-0.32, 0.09, 0.42, 0.42, 0.8], [0.48, 0.08, -0.44, 0.32, 0.8]]
    : [[-0.34, 0.09, 0.44, 0.42, 0.8], [0.46, 0.08, -0.46, 0.33, 0.8],
      [-0.78, 0.06, -0.28, 0.24, 0.8]];
  for (const [x, y, z, r, hh] of mossList) {
    root.ico({
      r, detail: lod ? 0 : 1, floor: -r * hh * 0.55, at: [x, y, z],
      scale: [1.25, hh, 1.1], radius: (d) => r * (1 + 0.07 * Math.sin(d[0] * 6 + d[2] * 5)), color: C.moss,
    });
  }
  const stones = lod
    ? [[0.5, 0.12, 0.62, 0.18], [-0.2, 0.1, -0.66, 0.15]]
    : [[0.52, 0.13, 0.64, 0.19, 1], [-0.18, 0.11, -0.68, 0.16, 0], [-1.16, 0.1, 0.16, 0.15, 0]];
  for (const [x, y, z, r, det] of stones) {
    root.ico({
      r, detail: det, at: [x, y, z], scale: [1.2, 0.62, 1.0], rot: [0, x * 140, 0],
      radius: (d) => r * (1 + 0.1 * Math.sin(d[0] * 5 + d[1] * 4)), color: C.stone,
    });
  }
  for (let i = 0; i < (lod ? 3 : 5); i += 1) {
    const a = i * 1.31 + 0.4;
    const bx = Math.cos(a) * 0.55, bz = Math.sin(a) * 0.55;
    root.tube({
      points: [[bx, 0.03, bz], [bx * 1.1, 0.24 + (i % 2) * 0.08, bz * 1.1], [bx * 1.22, 0.4 + (i % 2) * 0.08, bz * 1.22]],
      radii: [0.05, 0.035, 0.01], seg: 3, phase: 45, color: i % 2 ? C.rootGreen : C.mossLight,
    });
  }

  const parts = [root, em];
  groundCenter(parts);
  return parts;
}

// ===========================================================================
// 2. giant_spore_pod — [2.4, 2.8, 2.4] — split ribbed pod with cyan core
// ===========================================================================
function podLeaf(root, { poly, depth, bevel, at, rot, scale = [1, 1, 1], color, rib }) {
  root.extrude({ poly, depth, bevel, at, rot, scale, color });
  if (rib) {
    root.tube({
      points: rib.pts, radii: rib.radii, seg: rib.seg ?? 4, phase: 45, color: rib.color, at, rot, scale,
    });
  }
}

function buildSporePod(lod) {
  const root = new Part('giant_spore_pod');
  const em = new Part('emissive_slot', [0, 1.74, 0]);
  const r = rng(302);

  // --- glowing core inside the pod ---
  em.ico({
    r: 1, detail: lod ? 1 : 2, at: [0, 1.74, 0], scale: [0.47, 0.52, 0.47],
    radius: (d) => 1 + 0.08 * Math.sin(d[1] * 5 + d[0] * 3),
    color: ({ c }) => (c[1] > 0.2 ? C.cyanPale : C.cyan),
  });

  // --- stem and base cup ---
  root.tube({
    points: [[0, 0.02, 0], [0.02, 0.5, 0.02], [0, 1.0, 0]],
    radii: [0.34, 0.28, 0.24], seg: lod ? 6 : 8, phase: 45,
    color: ({ span }) => (span === 0 ? C.mossDark : C.rootGreenDark),
  });
  root.lathe({
    profile: lod
      ? [[0, 0.93], [0.34, 0.97], [0.58, 1.08], [0.66, 1.22], [0.6, 1.34]]
      : [[0, 0.93], [0.2, 0.94], [0.42, 0.99], [0.58, 1.07], [0.65, 1.17], [0.67, 1.27], [0.6, 1.35]],
    seg: lod ? 9 : 12, phase: 8,
    color: ({ band }) => (band <= 1 ? C.mossDark : band <= 3 ? C.moss : C.rootGreen),
  });
  root.lathe({
    profile: lod
      ? [[0.56, 2.1], [0.64, 2.2], [0.58, 2.34], [0.34, 2.46], [0, 2.52]]
      : [[0.56, 2.06], [0.64, 2.14], [0.62, 2.24], [0.52, 2.36], [0.34, 2.46], [0.15, 2.53], [0, 2.56]],
    seg: lod ? 9 : 12, phase: 8,
    color: ({ band }) => (band >= (lod ? 3 : 5) ? C.rootGreenLight : band % 2 ? C.rootGreen : C.moss),
  });

  // --- 4 thick ribbed shell walls split along 4 seams ---
  for (let k = 0; k < 4; k += 1) {
    const a = (45 + k * 90) * DEG;
    const pts = [];
    const radii = [];
    const rows = lod ? 3 : 5;
    for (let i = 0; i < rows; i += 1) {
      const t = i / (rows - 1);
      const y = 1.2 + t * 1.04;
      const rr = 0.34 + 0.22 * Math.sin(Math.PI * t);
      pts.push([Math.cos(a) * rr, y, Math.sin(a) * rr]);
      radii.push(lod ? (i === 1 ? 0.15 : 0.115) : [0.1, 0.13, 0.145, 0.13, 0.1][i]);
    }
    root.tube({
      points: pts, radii, seg: lod ? 5 : 6, phase: 45,
      color: ({ span }) => (span % 2 ? C.rootGreen : C.moss),
    });
    // seam edge lip on both sides of each rib (ribbed look)
    if (!lod) {
      for (const s of [-1, 1]) {
        const a2 = a + s * 0.2;
        const pts2 = [];
        const rad2 = [];
        for (let i = 0; i < 4; i += 1) {
          const t = 0.1 + (i / 3) * 0.8;
          const y = 1.2 + t * 1.04;
          const rr = 0.34 + 0.22 * Math.sin(Math.PI * t);
          pts2.push([Math.cos(a2) * rr, y, Math.sin(a2) * rr]);
          rad2.push(i === 1 || i === 2 ? 0.06 : 0.04);
        }
        root.tube({ points: pts2, radii: rad2, seg: 4, phase: 45, color: C.mossDark });
      }
    }
  }

  // --- 5 thick sepals cupping the pod ---
  const sepals = [
    [45, 0.72, 0.96, 0.86, 2.0], [117, 0.7, 0.98, 0.82, 1.84], [189, 0.73, 0.94, 0.88, 2.06],
    [243, 0.7, 0.96, 0.84, 1.9], [320, 0.72, 0.92, 0.88, 2.0],
  ];
  for (const [ang, r0, r1, r2, top] of sepals) {
    const a = ang * DEG;
    const cos = Math.cos(a), sin = Math.sin(a);
    const pts = [
      [cos * 0.18, 0.62, sin * 0.18],
      [cos * 0.5, 0.86, sin * 0.5],
      [cos * (r1 + 0.14), 1.28, sin * (r1 + 0.14)],
      [cos * (r2 + 0.16), 1.66, sin * (r2 + 0.16)],
      [cos * r2, top, sin * r2],
    ];
    root.tube({
      points: pts, radii: lod ? [0.2, 0.23, 0.19, 0.12, 0.035] : [0.2, 0.24, 0.21, 0.15, 0.06, 0.03].slice(0, 5),
      seg: lod ? 4 : 5, phase: 45,
      color: ({ span }) => (span === 0 ? C.mossDark : span % 2 ? C.rootGreen : C.mossLight),
    });
  }

  // --- 3 big base leaves ---
  const leafPoly = [[0, 0], [0.26, 0.16], [0.38, 0.48], [0.31, 0.84], [0.12, 1.1], [0, 1.18],
    [-0.14, 1.1], [-0.31, 0.84], [-0.4, 0.5], [-0.27, 0.18]];
  const leaves = [
    { ang: -32, tilt: 57, sc: 1.05, y: 0.14, colA: C.rootGreen, colB: C.mossDark },
    { ang: 104, tilt: 55, sc: 1.0, y: 0.14, colA: C.mossLight, colB: C.mossDark },
    { ang: 218, tilt: 59, sc: 1.02, y: 0.14, colA: C.rootGreen, colB: C.rootGreenDark },
  ];
  for (const L of leaves) {
    const a = L.ang * DEG;
    const at = [Math.sin(a) * 0.18, L.y, Math.cos(a) * 0.18];
    podLeaf(root, {
      poly: leafPoly, depth: lod ? 0.1 : 0.12, bevel: lod ? 0.018 : 0.03, at, rot: [L.tilt, L.ang, 0],
      scale: [L.sc, L.sc, 1],
      color: ({ c }) => (c[2] > 0 ? L.colA : L.colB),
      rib: {
        pts: [[0, 0.06, 0.07], [0, 0.58, 0.075], [0, 1.04, 0.055]], radii: [0.04, 0.032, 0.015],
        seg: 4, color: C.mossLight,
      },
    });
  }

  // --- curling tendrils ---
  const tendril = (pts, rad, col) => root.tube({ points: pts, radii: rad, seg: lod ? 4 : 5, phase: 45, color: col });
  const tA = [[0.14, 0.3, 0.1], [0.42, 0.48, -0.16], [0.68, 0.72, -0.36], [0.84, 1.02, -0.42],
    [0.82, 1.32, -0.38], [0.68, 1.5, -0.3], [0.58, 1.6, -0.26], [0.68, 1.66, -0.28]];
  if (lod) tendril(tA.filter((_, i) => [0, 1, 2, 4, 5, 7].includes(i)), [0.1, 0.09, 0.072, 0.056, 0.032, 0.014], C.rootGreenDark);
  else tendril(tA, [0.1, 0.095, 0.085, 0.072, 0.06, 0.048, 0.034, 0.016], C.rootGreenDark);
  const tB = [[-0.18, 0.3, 0.06], [-0.5, 0.44, 0.3], [-0.82, 0.66, 0.48], [-1.0, 0.92, 0.54],
    [-1.02, 1.16, 0.5], [-0.88, 1.32, 0.42], [-0.78, 1.44, 0.38], [-0.84, 1.52, 0.36]];
  if (lod) tendril(tB.filter((_, i) => [0, 1, 2, 4, 5, 7].includes(i)), [0.095, 0.085, 0.072, 0.056, 0.032, 0.014], C.mossDark);
  else tendril(tB, [0.095, 0.09, 0.08, 0.07, 0.06, 0.048, 0.034, 0.016], C.mossDark);
  tendril(
    [[0.08, 2.46, 0.03], [0.22, 2.6, 0.08], [0.38, 2.7, 0.08], [0.5, 2.68, 0.02], [0.48, 2.58, -0.02]],
    [0.065, 0.055, 0.045, 0.032, 0.015], C.moss,
  );

  // --- one smaller closed secondary pod ---
  const sx = 0.74, sz = -0.18;
  root.tube({
    points: [[sx, 0.02, sz], [sx + 0.02, 0.35, sz], [sx, 0.66, sz]],
    radii: [0.15, 0.12, 0.1], seg: lod ? 5 : 6, phase: 45, color: C.mossDark,
  });
  root.lathe({
    profile: lod
      ? [[0, 0.62], [0.16, 0.66], [0.29, 0.82], [0.32, 1.04], [0.24, 1.28], [0.1, 1.46], [0, 1.55]]
      : [[0, 0.62], [0.11, 0.64], [0.22, 0.72], [0.3, 0.86], [0.32, 1.04], [0.29, 1.2], [0.22, 1.34],
        [0.11, 1.47], [0, 1.55]],
    seg: lod ? 7 : 9, phase: 22, at: [sx, 0, sz],
    color: ({ band, side }) => {
      if (band >= (lod ? 4 : 6)) return C.mossDark;
      return side % 2 ? C.rootGreen : C.moss;
    },
  });
  // small cupping sepals on the secondary pod
  for (let i = 0; i < 3; i += 1) {
    const a = (i * 120 + 30) * DEG;
    root.tube({
      points: [[sx + Math.cos(a) * 0.14, 0.68, sz + Math.sin(a) * 0.14],
        [sx + Math.cos(a) * 0.28, 0.86, sz + Math.sin(a) * 0.28],
        [sx + Math.cos(a) * 0.3, 1.04, sz + Math.sin(a) * 0.3]],
      radii: [0.1, 0.085, 0.03], seg: 4, phase: 45, color: C.mossDark,
    });
  }
  root.ring({
    R: 0.31, seg: lod ? 7 : 9, at: [sx, 1.0, sz], section: ringRect(0.035, 0.045), color: C.brass,
  });

  // --- moss, stones and ground tufts ---
  root.ico({
    r: 0.42, detail: lod ? 0 : 1, floor: -0.2, at: [0.05, 0.09, 0.42], scale: [1.25, 0.55, 1.1],
    radius: (d) => 0.42 * (1 + 0.08 * Math.sin(d[0] * 6 + d[2] * 4)), color: C.mossDark,
  });
  root.ico({
    r: 0.34, detail: lod ? 0 : 1, floor: -0.17, at: [-0.35, 0.08, -0.42], scale: [1.2, 0.52, 1.05],
    radius: (d) => 0.34 * (1 + 0.08 * Math.cos(d[0] * 5 + d[2] * 5)), color: C.moss,
  });
  for (const [x, z, rad, det] of [[0.5, -0.4, 0.2, 1], [-0.16, 0.66, 0.15, 0], [0.86, 0.16, 0.14, 0]]) {
    root.ico({
      r: rad, detail: lod ? 0 : det, at: [x, rad * 0.55, z], scale: [1.2, 0.62, 1.0],
      radius: (d) => rad * (1 + 0.1 * Math.sin(d[0] * 5 + d[1] * 4)), color: rad > 0.18 ? C.stoneDark : C.stone,
    });
  }
  for (let i = 0; i < (lod ? 3 : 5); i += 1) {
    const a = i * 1.3 + 0.25;
    const bx = Math.cos(a) * 0.5, bz = Math.sin(a) * 0.5;
    root.tube({
      points: [[bx, 0.03, bz], [bx * 1.12, 0.22 + (i % 2) * 0.06, bz * 1.12], [bx * 1.26, 0.38 + (i % 2) * 0.06, bz * 1.26]],
      radii: [0.045, 0.032, 0.01], seg: 3, phase: 45, color: i % 2 ? C.rootGreenDark : C.mossLight,
    });
  }
  void r;

  const parts = [root, em];
  groundCenter(parts);
  return parts;
}

// ===========================================================================
// 3. giant_tendril — [2.4, 4.0, 2.4] — curling giant vine column, bud on top
// ===========================================================================
function buildTendril(lod) {
  const root = new Part('giant_tendril');
  const r = rng(303);

  // --- main spiralling vine column ---
  const N = lod ? 9 : 15;
  const turns = 2.1;
  const mainPts = [];
  const mainRad = [];
  for (let i = 0; i < N; i += 1) {
    const t = i / (N - 1);
    const y = 0.24 + t * 3.0;
    const rr = 0.42 * (0.78 + 0.22 * t) + 0.05 * Math.sin(t * Math.PI * 3);
    const a = t * turns * TAU + 0.55;
    mainPts.push([Math.sin(a) * rr, y, Math.cos(a) * rr]);
    mainRad.push(lod ? 0.34 - 0.13 * t : 0.35 - 0.16 * t + 0.02 * Math.sin(t * 9));
  }
  root.tube({
    points: mainPts, radii: mainRad, seg: lod ? 6 : 9, phase: 45,
    color: ({ span }) => (span % 4 === 0 ? C.mossDark : span % 4 === 1 ? C.moss : span % 4 === 2 ? C.rootGreen : C.rootGreenDark),
  });
  const top = mainPts[mainPts.length - 1];

  // --- secondary woody braid strand ---
  const M = lod ? 7 : 12;
  const braidPts = [];
  const braidRad = [];
  for (let i = 0; i < M; i += 1) {
    const t = i / (M - 1);
    const y = 0.3 + t * 2.72;
    const rr = 0.5 - 0.06 * t;
    const a = -t * 1.65 * TAU + 1.9;
    braidPts.push([Math.sin(a) * rr, y, Math.cos(a) * rr]);
    braidRad.push(0.14 - 0.04 * t);
  }
  root.tube({
    points: braidPts, radii: braidRad, seg: lod ? 4 : 5, phase: 45,
    color: ({ span }) => (span % 2 ? C.timber : C.timberLight),
  });

  // --- curling side tendrils with chunky hook coils ---
  const sideTendril = (path, coilC, u, v, coilR, coilTurns, rad0, rad1, color, nPathPoints) => {
    const pts = path.slice(0, lod ? Math.min(nPathPoints, 4) : nPathPoints);
    const nCoil = lod ? 3 : 5;
    for (let i = 0; i < nCoil; i += 1) {
      const a = (i / nCoil) * coilTurns * TAU;
      const ca = Math.cos(a), sa = Math.sin(a);
      pts.push([
        coilC[0] + u[0] * coilR * ca + v[0] * coilR * sa,
        coilC[1] + u[1] * coilR * ca + v[1] * coilR * sa,
        coilC[2] + u[2] * coilR * ca + v[2] * coilR * sa,
      ]);
    }
    const n = pts.length;
    const radii = pts.map((_, i) => rad0 + (rad1 - rad0) * Math.pow(i / (n - 1), 0.85));
    root.tube({ points: pts, radii, seg: lod ? 4 : 6, phase: 45, color });
  };
  // right-front tendril
  sideTendril(
    [[0.32, 1.05, 0.16], [0.66, 1.26, -0.14], [0.92, 1.52, -0.4], [1.02, 1.82, -0.48], [0.94, 2.06, -0.42]],
    [0.79, 2.02, -0.34], [0.15, -0.02, 0.05], [0, 0.14, 0], 0.15, 1.15, 0.15, 0.035, C.rootGreen, 5,
  );
  // left tendril
  sideTendril(
    [[-0.34, 1.62, 0.02], [-0.66, 1.84, 0.42], [-0.94, 2.1, 0.78], [-1.04, 2.4, 1.02], [-0.94, 2.62, 0.98]],
    [-0.82, 2.59, 0.94], [0.14, -0.01, 0.04], [0, 0.14, 0], 0.15, 1.1, 0.145, 0.03, C.moss, 5,
  );
  // back-right tendril
  sideTendril(
    [[0.28, 2.22, -0.18], [0.5, 2.44, -0.55], [0.62, 2.7, -0.88], [0.58, 2.94, -1.0], [0.46, 3.04, -0.94]],
    [0.4, 2.96, -0.86], [0.14, 0, 0.06], [0, 0.14, 0], 0.14, 1.1, 0.135, 0.03, C.rootGreenDark, 5,
  );
  // low left-front tendril
  sideTendril(
    [[-0.3, 0.62, 0.18], [-0.62, 0.74, -0.1], [-0.88, 0.94, -0.34], [-0.98, 1.18, -0.46], [-0.9, 1.36, -0.44]],
    [-0.82, 1.31, -0.38], [0.14, 0, 0.04], [0, 0.14, 0], 0.14, 1.05, 0.135, 0.03, C.mossDark, 5,
  );

  // --- broad thick leaves along the vine ---
  const leafPoly = [[0, 0], [0.2, 0.12], [0.3, 0.38], [0.26, 0.62], [0.1, 0.8], [0, 0.86],
    [-0.11, 0.79], [-0.27, 0.6], [-0.31, 0.36], [-0.21, 0.13]];
  const leafDefs = [
    { at: [-0.08, 0.92, 0.06], ang: 205, tilt: 55, sc: 1.02, colA: C.rootGreen, colB: C.mossDark },
    { at: [0.1, 1.72, -0.1], ang: 40, tilt: 52, sc: 1.04, colA: C.mossLight, colB: C.mossDark },
    { at: [-0.06, 2.42, 0.08], ang: 150, tilt: 54, sc: 1.0, colA: C.rootGreen, colB: C.mossDark },
    { at: [0.02, 0.36, -0.12], ang: 315, tilt: 60, sc: 0.95, colA: C.rootGreenLight, colB: C.moss },
  ];
  for (const L of leafDefs) {
    root.extrude({
      poly: leafPoly, depth: lod ? 0.075 : 0.09, bevel: lod ? 0.015 : 0.024,
      at: L.at, rot: [L.tilt, L.ang, 0], scale: [L.sc, L.sc, 1],
      color: ({ c }) => (c[2] > 0 ? L.colA : L.colB),
    });
    if (!lod) {
      root.tube({
        points: [[0, 0.04, 0.055], [0, 0.42, 0.06], [0, 0.76, 0.045]],
        radii: [0.032, 0.025, 0.012], seg: 4, phase: 45, color: C.mossLight,
        at: L.at, rot: [L.tilt, L.ang, 0], scale: [L.sc, L.sc, 1],
      });
    }
  }

  // --- closed bud at the top ---
  root.lathe({
    profile: lod
      ? [[0, 0], [0.18, 0.06], [0.27, 0.22], [0.24, 0.44], [0.13, 0.62], [0, 0.74]]
      : [[0, 0], [0.12, 0.03], [0.22, 0.1], [0.28, 0.22], [0.27, 0.36], [0.22, 0.5], [0.14, 0.64], [0.05, 0.72], [0, 0.75]],
    seg: lod ? 8 : 10, phase: 12, at: [top[0], top[1] - 0.08, top[2]],
    color: ({ band }) => (band <= 1 ? C.mossDark : band >= (lod ? 4 : 6) ? C.rootGreenLight : band % 2 ? C.rootGreen : C.moss),
  });
  // bud cupping sepals + brass collar
  for (let i = 0; i < 3; i += 1) {
    const a = (i * 120 + 25) * DEG;
    root.tube({
      points: [[top[0] + Math.cos(a) * 0.16, top[1] - 0.02, top[2] + Math.sin(a) * 0.16],
        [top[0] + Math.cos(a) * 0.3, top[1] + 0.16, top[2] + Math.sin(a) * 0.3],
        [top[0] + Math.cos(a) * 0.28, top[1] + 0.36, top[2] + Math.sin(a) * 0.28]],
      radii: [0.11, 0.09, 0.03], seg: 4, phase: 45, color: i % 2 ? C.moss : C.rootGreenDark,
    });
  }
  root.ring({
    R: 0.265, seg: lod ? 8 : 10, at: [top[0], top[1] + 0.08, top[2]],
    section: ringRect(0.04, 0.045), color: C.brass,
  });

  // --- moss / stone base and root flares ---
  root.ico({
    r: 0.6, detail: lod ? 0 : 1, floor: -0.2, at: [0, 0.08, 0], scale: [1.22, 0.42, 1.15],
    radius: (d) => 0.6 * (1 + 0.08 * Math.sin(d[0] * 5 + d[2] * 4)), color: C.mossDark,
  });
  for (const [ang, len] of [[15, 0.62], [95, 0.56], [170, 0.6], [255, 0.54], [320, 0.5]]) {
    const a = ang * DEG;
    root.tube({
      points: [[Math.cos(a) * 0.62 * len / 0.6, 0.04, Math.sin(a) * 0.62 * len / 0.6],
        [Math.cos(a) * 0.36, 0.12, Math.sin(a) * 0.36],
        [Math.cos(a) * 0.15, 0.4, Math.sin(a) * 0.15]],
      radii: lod ? [0.13, 0.11, 0.09] : [0.14, 0.125, 0.1, 0.09].slice(0, 3),
      seg: lod ? 4 : 5, phase: 45, color: ang % 2 === 0 ? C.timber : C.timberDark,
    });
  }
  for (const [x, y, z, rad, det] of [
    [0.56, 0.14, 0.3, 0.22, 1], [-0.52, 0.12, -0.42, 0.18, 1],
    [0.28, 0.1, -0.62, 0.15, 0], [-0.1, 0.1, 0.66, 0.14, 0],
  ]) {
    root.ico({
      r: rad, detail: lod ? 0 : det, at: [x, y, z], scale: [1.2, 0.66, 1.05], rot: [0, x * 200, 0],
      radius: (d) => rad * (1 + 0.1 * Math.sin(d[0] * 5 + d[1] * 3)), color: rad > 0.16 ? C.stone : C.stoneDark,
    });
  }
  for (let i = 0; i < (lod ? 4 : 7); i += 1) {
    const a = i * 0.95 + 0.2;
    const bx = Math.cos(a) * 0.62, bz = Math.sin(a) * 0.6;
    root.tube({
      points: [[bx, 0.03, bz], [bx * 1.1, 0.3 + (i % 2) * 0.1, bz * 1.1], [bx * 1.2, 0.5 + (i % 2) * 0.1, bz * 1.2]],
      radii: [0.05, 0.035, 0.01], seg: 3, phase: 45, color: i % 3 === 0 ? C.rootGreen : i % 3 === 1 ? C.mossLight : C.moss,
    });
  }
  void r;

  const parts = [root];
  groundCenter(parts);
  return parts;
}

// ===========================================================================
// 4. giant_root_arch — [5.0, 3.6, 2.2] — woven passable root arch
// ===========================================================================
function buildRootArch(lod) {
  const root = new Part('giant_root_arch');
  const r = rng(304);

  // main arch centerline (left footing -> apex -> right footing), symmetric
  const half = [
    [1.95, 0.02], [1.98, 0.6], [1.95, 1.3], [1.88, 1.95], [1.72, 2.5],
    [1.45, 2.92], [1.05, 3.15], [0.55, 3.25], [0, 3.28],
  ];
  const halfR = [0.6, 0.58, 0.54, 0.5, 0.46, 0.42, 0.38, 0.34, 0.32];
  const archPts = [];
  const archRad = [];
  for (let i = 0; i < half.length; i += 1) {
    archPts.push([-half[i][0], half[i][1], 0]);
    archRad.push(halfR[i]);
  }
  for (let i = half.length - 2; i >= 0; i -= 1) {
    archPts.push([half[i][0], half[i][1], 0]);
    archRad.push(halfR[i]);
  }
  const archSample = (s) => {
    // s in [-1, 1] along arch from left footing to right footing
    const t = (s + 1) / 2 * (archPts.length - 1);
    const i = Math.min(archPts.length - 2, Math.max(0, Math.floor(t)));
    const f = t - i;
    return [archPts[i][0] * (1 - f) + archPts[i + 1][0] * f, archPts[i][1] * (1 - f) + archPts[i + 1][1] * f, 0];
  };
  const archRadius = (s) => {
    const t = (s + 1) / 2 * (archRad.length - 1);
    const i = Math.min(archRad.length - 2, Math.max(0, Math.floor(t)));
    const f = t - i;
    return archRad[i] * (1 - f) + archRad[i + 1] * f;
  };

  // main woven arch tube
  root.tube({
    points: archPts, radii: archRad, seg: lod ? 6 : 9, phase: 45,
    color: ({ span }) => (span % 5 === 0 ? C.timberDark : span % 5 === 1 ? C.timber : span % 5 === 2 ? C.timberLight
      : span % 5 === 3 ? C.timber : C.timberDark),
  });

  // pillar centerline (abs x, radius) at a given height y
  const pillarAt = (y) => {
    for (let i = 0; i < half.length - 1; i += 1) {
      if (y >= half[i][1] && y <= half[i + 1][1]) {
        const f = (y - half[i][1]) / (half[i + 1][1] - half[i][1]);
        return [half[i][0] * (1 - f) + half[i + 1][0] * f, halfR[i] * (1 - f) + halfR[i + 1] * f];
      }
    }
    return [half[half.length - 1][0], halfR[halfR.length - 1]];
  };
  const archYAt = (ax) => {
    for (let i = 0; i < half.length - 1; i += 1) {
      if (ax <= half[i][0] && ax >= half[i + 1][0]) {
        const f = (half[i][0] - ax) / (half[i][0] - half[i + 1][0]);
        return [half[i][1] * (1 - f) + half[i + 1][1] * f, halfR[i] * (1 - f) + halfR[i + 1] * f];
      }
    }
    return [half[half.length - 1][1], halfR[halfR.length - 1]];
  };

  // braided root strands spiralling around each pillar
  const helixStrand = (side, phase, turns, colA, colB, radScale) => {
    const n = lod ? 7 : 10;
    const pts = [];
    const rad = [];
    for (let i = 0; i < n; i += 1) {
      const t = i / (n - 1);
      const y = 0.12 + t * 2.15;
      const [px, pr] = pillarAt(y);
      const cx = side * px;
      const rr = pr - 0.06;
      const a = t * turns * TAU + phase;
      const sr = (0.16 - 0.05 * t) * radScale;
      pts.push([cx + Math.cos(a) * rr, y, Math.sin(a) * rr]);
      rad.push(sr);
    }
    root.tube({
      points: pts, radii: rad, seg: lod ? 4 : 5, phase: 45,
      color: ({ span }) => (span % 2 ? colA : colB),
    });
  };
  helixStrand(-1, 0.3, 1.15, C.timberLight, C.timberDark, 1.0);
  helixStrand(-1, 2.4, 1.0, C.rootGreenDark, C.mossDark, 0.85);
  helixStrand(1, 1.4, 1.15, C.timberLight, C.timberDark, 1.0);
  helixStrand(1, 3.6, 1.0, C.moss, C.rootGreenDark, 0.85);

  // woven strands over the arch (front/back weave)
  for (const [zo, ph, colA, colB] of [[0.16, 0.4, C.timberLight, C.timber], [-0.17, 1.6, C.rootGreenDark, C.moss]]) {
    const n = lod ? 7 : 11;
    const pts = [];
    const rad = [];
    for (let i = 0; i < n; i += 1) {
      const t = i / (n - 1);
      const s = -0.82 + t * 1.64;
      const p = archSample(s);
      const rr = archRadius(s);
      const weave = Math.sin(t * Math.PI * 3 + ph);
      pts.push([p[0], p[1] - rr * 0.5 - 0.1 + weave * 0.06, zo + Math.sin(t * Math.PI * 2 + ph) * 0.12]);
      rad.push(0.13 - 0.03 * Math.abs(t - 0.5));
    }
    root.tube({
      points: pts, radii: rad, seg: lod ? 4 : 5, phase: 45,
      color: ({ span }) => (span % 2 ? colA : colB),
    });
  }

  // stone footings at both pillar bases
  const footStones = [
    [-2.02, 0.2, 0.28, 0.42], [-1.74, 0.17, -0.36, 0.36], [-2.14, 0.15, -0.18, 0.3], [-2.0, 0.16, 0.66, 0.38],
    [2.02, 0.2, 0.28, 0.42], [1.74, 0.17, -0.36, 0.36], [2.14, 0.15, -0.18, 0.3], [2.0, 0.16, 0.66, 0.38],
  ];
  for (const [x, y, z, rad] of footStones) {
    root.ico({
      r: rad, detail: lod ? 0 : 1, at: [x, y, z], scale: [1.15, 0.68, 1.08], rot: [0, x * 95, 0],
      radius: (d) => rad * (1 + 0.1 * Math.sin(d[0] * 5 + d[1] * 4 + d[2] * 2)),
      color: rad > 0.38 ? C.stone : rad > 0.3 ? C.stoneDark : C.stoneLight,
    });
  }

  // 2 bracket fungi on the pillars (shelf discs half-embedded in the trunk)
  const bracket = (at, rad) => {
    root.lathe({
      profile: lod
        ? [[0, 0], [rad * 0.6, 0.03], [rad, 0.1], [rad * 0.8, 0.17], [0, 0.2]]
        : [[0, 0], [rad * 0.4, 0.02], [rad * 0.78, 0.06], [rad, 0.13], [rad * 0.86, 0.2], [rad * 0.5, 0.24], [0, 0.25]],
      seg: lod ? 9 : 12, phase: 12, at, scale: [1.05, 1, 0.92],
      color: ({ band }) => {
        const last = lod ? 3 : 5;
        if (band === last) return C.brassDark;
        if (band >= (lod ? 2 : 4)) return C.linenLight;
        if (band <= 1) return C.tealLight;
        if (band === 2) return C.linen;
        return C.brass;
      },
    });
  };
  bracket([-1.93, 1.42, -0.58], 0.48);
  bracket([1.93, 1.95, 0.52], 0.42);

  // moss patches on the arch and pillars
  const mossPatches = [
    [-1.2, 2.98, 0.02, 0.34, 40], [-0.55, 3.31, -0.05, 0.3, 180], [0.1, 3.4, 0.06, 0.32, 20],
    [0.8, 3.27, 0.0, 0.28, 150], [1.36, 2.9, 0.08, 0.3, 250], [-1.96, 1.05, 0.33, 0.24, 90],
    [-1.96, 2.05, -0.28, 0.22, 200], [1.96, 1.2, 0.36, 0.24, 120], [1.9, 2.25, 0.12, 0.2, 30],
    [-1.66, 2.6, 0.16, 0.24, 0], [1.72, 2.55, -0.14, 0.22, 60],
  ];
  for (const [x, y, z, s, yaw] of mossPatches) {
    root.ico({
      r: s, detail: lod ? 0 : (s > 0.27 ? 1 : 0), at: [x, y, z], scale: [1.2, 0.36, 1.05], rot: [0, yaw, 0],
      radius: (d) => s * (1 + 0.12 * Math.sin(d[0] * 6 + d[2] * 4)), color: yaw % 2 === 0 ? C.moss : C.mossLight,
    });
  }
  // base moss clumps
  for (const [x, z, s] of [[-1.72, 0.52, 0.24], [1.76, 0.5, 0.24], [-2.0, -0.5, 0.2], [1.98, -0.48, 0.2]]) {
    root.ico({
      r: s, detail: lod ? 0 : 1, at: [x, 0.12, z], scale: [1.25, 0.45, 1.1], rot: [0, x * 60, 0],
      radius: (d) => s * (1 + 0.1 * Math.sin(d[0] * 5 + d[1] * 3)), color: s > 0.22 ? C.moss : C.mossDark,
    });
  }

  // short hanging rootlets (attached under the arch, outside the clear opening)
  const rootlets = [
    [-1.4, 0.05, 0.55], [-1.55, -0.1, 0.72], [1.4, -0.04, 0.6], [1.54, 0.1, 0.68], [-1.5, 0.12, 0.42],
  ];
  for (const [x, zo, len] of rootlets) {
    const ax = Math.abs(x);
    const [cy, cr] = archYAt(ax);
    const yTop = cy - cr * 0.45;
    const pts = lod
      ? [[x, yTop, zo], [x + 0.04, yTop - len * 0.5, zo + 0.03], [x - 0.02, yTop - len, zo + 0.06]]
      : [[x, yTop + 0.12, zo], [x + 0.03, yTop - len * 0.15, zo + 0.02], [x + 0.06, yTop - len * 0.5, zo + 0.04],
        [x + 0.02, yTop - len * 0.8, zo + 0.06], [x - 0.02, yTop - len, zo + 0.07]];
    root.tube({
      points: pts, radii: lod ? [0.085, 0.06, 0.022] : [0.09, 0.08, 0.066, 0.048, 0.02],
      seg: lod ? 3 : 4, phase: 45, color: zo > 0 ? C.timberLight : C.timber,
    });
  }
  void r;

  const parts = [root];
  groundCenter(parts);
  return parts;
}

// ===========================================================================
// Asset table + build loop
// ===========================================================================
const ASSETS = [
  {
    name: 'giant_glow_cap', solid: true, parts: buildGlowCap,
    meta: {
      aether_use: 'A four-metre super-nature glow mushroom landmark with a storm-cyan gill ring.',
      wave: 3, lane: 'W3-G', theme: 'wild', tags: ['super_nature', 'wild', 'flora'], emissive_slot: true,
    },
  },
  {
    name: 'giant_spore_pod', solid: true, parts: buildSporePod,
    meta: {
      aether_use: 'A ribbed spore pod plant split along four seams to show its glowing cyan core.',
      wave: 3, lane: 'W3-G', theme: 'wild', tags: ['super_nature', 'wild', 'flora'], emissive_slot: true,
    },
  },
  {
    name: 'giant_tendril', solid: true, parts: buildTendril,
    meta: {
      aether_use: 'A four-metre curling giant vine column with hook-coiled tendrils and a closed top bud.',
      wave: 3, lane: 'W3-G', theme: 'wild', tags: ['super_nature', 'wild', 'flora'],
    },
  },
  {
    name: 'giant_root_arch', solid: true, parts: buildRootArch,
    meta: {
      aether_use: 'A five-metre woven root arch with a clear 2.4 x 2.6 m passable opening.',
      wave: 3, lane: 'W3-G', theme: 'wild', tags: ['super_nature', 'wild', 'flora'],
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
  patch(raw0, outDir, def.name);
  const tmp = path.join(RAW, '_lods');
  fs.mkdirSync(tmp, { recursive: true });
  patch(raw1, tmp, `${def.name}_auth1`);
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
  const ratio = s0.tris > 0 ? (s1.tris / s0.tris * 100).toFixed(1) : '0';
  console.log(`${def.name}: lod0=${s0.tris} lod1=${s1.tris} (${ratio}%) size=${s0.size.map((v) => v.toFixed(2)).join('x')} min_y=${s0.min[1].toFixed(3)}`);
}

export { buildGlowCap, buildSporePod, buildTendril, buildRootArch };
if (process.argv[1] === fileURLToPath(import.meta.url)) for (const def of ASSETS) buildAsset(def);
void shade;
