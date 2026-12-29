// build_wave2_slapstick.mjs — Wave 2 Lane W2-N: slapstick comedy toys (2 assets).
// Deterministic generator; authored LOD0 + LOD1, packed through lod.mjs, exact sidecars.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds, DEG, basisY } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');
const REPO = path.resolve(PIPE, '../../..');
const FOLDER = 'slapstick_toys';
const RAW = path.join(REPO, '_work/generated_assets', FOLDER, 'raw');
const OUT = path.join(REPO, 'aether/assets/models/generated', FOLDER);

const S = {
  webRed: '#D25855',
  webRedDark: '#B04B47',
  webRedLight: '#DE6E68',
  linen: '#D9C9A8',
  linenDark: '#BFAE8C',
  linenLight: '#E6D8BA',
  brass: '#B68B46',
  brassDark: '#9E7840',
  iron: '#395463',
  ironLight: '#4A6878',
  timber: '#6B4A32',
  timberDark: '#573A27',
  timberDeep: '#4E3524',
  timberLight: '#7E5940',
  plank: '#77543A',
  plankAlt: '#82603F',
  stone: '#8A8172',
  stoneDark: '#746C60',
  stoneLight: '#9C9282',
  rope: '#B7A47F',
  orange: '#CF8650',
  moss: '#5D744A',
};

const addBox = (p, size, at, bevel, color, rot = [0, 0, 0]) => p.box({ size, at, bevel, color, rot });
const ringRect = (dr, dy) => [[-dr, -dy], [dr, -dy], [dr, dy], [-dr, dy]];

function xfP(p, { rot = [0, 0, 0], pivot = [0, 0, 0] }) {
  let [x, y, z] = [p[0] - pivot[0], p[1] - pivot[1], p[2] - pivot[2]];
  const [rx, ry, rz] = rot.map((d) => d * DEG);
  [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
  [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)];
  [x, z] = [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)];
  return [x + pivot[0], y + pivot[1], z + pivot[2]];
}

function rotateTris(part, rot, pivot = [0, 0, 0]) {
  if (rot.some((v) => v !== 0)) for (const t of part.tris) t.v = t.v.map((p) => xfP(p, { rot, pivot }));
}

function warpPart(part, { rot = [0, 0, 0], pivot = [0, 0, 0], ground = true, centerX = false, centerZ = false } = {}) {
  rotateTris(part, rot, pivot);
  const b = bounds([part]);
  const dy = ground ? -b.min[1] : 0;
  const dx = centerX ? -(b.min[0] + b.max[0]) / 2 : 0;
  const dz = centerZ ? -(b.min[2] + b.max[2]) / 2 : 0;
  if (dy || dx || dz) for (const t of part.tris) t.v = t.v.map((p) => [p[0] + dx, p[1] + dy, p[2] + dz]);
}

function helixPts({ y0, y1, R, turns, stepsPerTurn, phase = 0 }) {
  const pts = [];
  const n = Math.round(turns * stepsPerTurn);
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    const a = phase * DEG + turns * 360 * DEG * t;
    pts.push([R * Math.sin(a), y0 + (y1 - y0) * t, R * Math.cos(a)]);
  }
  return pts;
}

// ===========================================================================
// 1. slap_spring_glove — 1.6 x 2.2 x 1.6
// ===========================================================================
function buildSpringGlove(lod) {
  const p = new Part('slap_spring_glove');
  // --- chunky stone base slab ---
  const slabSeg = lod ? 8 : 10;
  p.lathe({
    profile: lod
      ? [[0, 0], [0.72, 0], [0.74, 0.05], [0.72, 0.13], [0.62, 0.16], [0, 0.16]]
      : [[0, 0], [0.70, 0], [0.735, 0.03], [0.74, 0.09], [0.72, 0.14], [0.60, 0.16], [0, 0.16]],
    seg: slabSeg, phase: 22.5,
    color: ({ band }) => (band <= 1 ? S.stoneDark : band === 2 ? S.stone : band === 3 ? S.stoneLight : S.stoneDark),
  });
  // timber deck on top of the slab
  p.lathe({
    profile: lod
      ? [[0, 0.15], [0.58, 0.15], [0.58, 0.21], [0.52, 0.235], [0, 0.235]]
      : [[0, 0.15], [0.60, 0.15], [0.60, 0.21], [0.55, 0.235], [0, 0.235]],
    seg: lod ? 8 : 12, phase: 15,
    color: ({ side }) => [S.plank, S.timber, S.plankAlt, S.timberLight][side % 4],
  });
  // rope bound around the slab rim
  p.ring({ R: 0.715, seg: lod ? 8 : 12, at: [0, 0.075, 0], section: ringRect(0.028, 0.036), color: S.rope });
  if (!lod) p.ring({ R: 0.705, seg: 12, at: [0, 0.135, 0], section: ringRect(0.022, 0.022), color: S.linenDark });
  // brass clamp plates on the slab edge
  for (let k = 0; k < 4; k += 1) {
    const a = (45 + k * 90) * DEG;
    addBox(p, [0.11, 0.12, 0.05], [0.735 * Math.sin(a), 0.085, 0.735 * Math.cos(a)], lod ? 0 : 0.01, S.brass, [0, a / DEG, 0]);
  }
  // spring bottom collar
  p.lathe({
    profile: lod
      ? [[0, 0.22], [0.36, 0.22], [0.38, 0.28], [0.33, 0.32], [0, 0.31]]
      : [[0, 0.22], [0.35, 0.22], [0.375, 0.25], [0.375, 0.29], [0.33, 0.32], [0, 0.31]],
    seg: lod ? 8 : 10, phase: 22.5,
    color: ({ band }) => (band === 0 ? S.brassDark : S.brass),
  });
  // --- tall helical coil spring, alternating teal / brass turns ---
  const springPts = helixPts({ y0: 0.25, y1: 1.50, R: 0.33, turns: lod ? 4 : 4.5, stepsPerTurn: lod ? 7 : 12, phase: 0 });
  const stepPerTurn = lod ? 7 : 12;
  p.tube({
    points: springPts, radii: 0.062, seg: lod ? 4 : 6, phase: 45,
    color: ({ span }) => (Math.floor(span / stepPerTurn) % 2 === 0 ? S.iron : S.brass),
  });
  // --- glove group (built upright, then tilted 12 deg forward about the spring top) ---
  const g = new Part('glove');
  // top spring collar under the wrist
  g.lathe({
    profile: lod
      ? [[0, 1.38], [0.28, 1.38], [0.31, 1.45], [0.27, 1.51], [0, 1.50]]
      : [[0, 1.38], [0.27, 1.38], [0.305, 1.42], [0.31, 1.47], [0.275, 1.52], [0, 1.50]],
    seg: lod ? 8 : 10, phase: 22.5,
    color: ({ band }) => (band === 0 ? S.brassDark : S.brass),
  });
  // wrist cuff (linen inner band, red outer)
  g.lathe({
    profile: lod
      ? [[0, 1.48], [0.27, 1.48], [0.31, 1.56], [0.29, 1.72], [0.25, 1.82], [0, 1.82]]
      : [[0, 1.48], [0.265, 1.48], [0.305, 1.53], [0.31, 1.60], [0.295, 1.72], [0.255, 1.82], [0, 1.82]],
    seg: lod ? 8 : 12, phase: 0,
    color: ({ band }) => (band === 1 ? S.linen : band === 2 ? S.linenDark : band === 3 ? S.webRedDark : S.webRed),
  });
  // brass studs around the cuff
  const studN = lod ? 3 : 6;
  for (let k = 0; k < studN; k += 1) {
    const a = ((k / studN) * 360 + 20) * DEG;
    g.ico({ r: 0.036, detail: 0, at: [0.305 * Math.sin(a), 1.585, 0.305 * Math.cos(a)], scale: [1, 1, 1], color: S.brass });
  }
  // big padded fist
  g.ico({
    r: 1, detail: lod ? 0 : 1, at: [0.02, 1.95, -0.01], scale: [0.43, 0.265, 0.47],
    rot: [0, 0, 0], color: ({ n }) => (n[1] > 0.55 ? S.webRedLight : n[1] < -0.4 ? S.webRedDark : S.webRed),
  });
  // thumb on the left/front
  g.ico({
    r: 1, detail: lod ? 0 : 1, at: [-0.34, 1.82, -0.22], scale: [0.155, 0.175, 0.29], rot: [-28, 24, -32],
    color: ({ n }) => (n[2] < -0.3 ? S.webRedLight : S.webRed),
  });
  // orange knuckle stripe across the front of the fist
  const knuckle = lod
    ? [[0, 2.00, -0.455, 0, 0.20], [0, 2.0, -0.455, 0, 0.20]]
    : [[0, 2.02, -0.47, 0, 0.17], [-0.23, 1.99, -0.40, -34, 0.16], [0.23, 1.99, -0.40, 34, 0.16]];
  knuckle.forEach(([x, y, z, yaw, w]) => {
    addBox(g, [w, 0.105, 0.06], [x, y, z], 0, S.orange, [12, yaw, 0]);
  });
  // linen patch + stitches on the upper-left front of the fist (tangent to the ellipsoid)
  const cEll = [0.02, 1.95, -0.01];
  const uRaw = [-0.58, 0.64, -0.42];
  const uLen = Math.hypot(...uRaw);
  const uN = uRaw.map((v) => v / uLen);
  const surf = [cEll[0] + 0.43 * uN[0], cEll[1] + 0.265 * uN[1], cEll[2] + 0.47 * uN[2]];
  let nrm = [uN[0] / 0.43, uN[1] / 0.265, uN[2] / 0.47];
  const nLen = Math.hypot(...nrm);
  nrm = nrm.map((v) => v / nLen);
  const basis = basisY(nrm);
  const p0 = surf.map((v, i) => v + nrm[i] * (lod ? 0.0 : 0.002));
  const onPlane = (ox, oz, lift) => [
    p0[0] + basis[0][0] * ox + basis[2][0] * oz + nrm[0] * lift,
    p0[1] + basis[0][1] * ox + basis[2][1] * oz + nrm[1] * lift,
    p0[2] + basis[0][2] * ox + basis[2][2] * oz + nrm[2] * lift,
  ];
  g.box({ size: [0.25, 0.04, 0.26], at: p0, basis, bevel: lod ? 0 : 0.008, color: S.linen });
  if (lod) {
    g.box({ size: [0.27, 0.018, 0.022], at: onPlane(0, 0.09, 0.022), basis, color: S.linenDark });
  } else {
    for (const [ox, oz] of [[-0.10, -0.09], [0.10, -0.09], [-0.10, 0.09], [0.10, 0.09]]) {
      g.box({ size: [0.06, 0.018, 0.02], at: onPlane(ox, oz, 0.02), basis, color: S.linenDark });
    }
    g.box({ size: [0.27, 0.018, 0.02], at: onPlane(0, 0, 0.02), basis, color: S.linenDark });
  }
  // brass buckle plate on the front of the cuff
  addBox(g, [0.12, 0.09, 0.035], [0, 1.64, -0.30], lod ? 0 : 0.008, S.brass);
  // tilt glove 12 degrees forward around the spring top and merge
  rotateTris(g, [-12, 0, 0], [0, 1.50, 0]);
  p.tris.push(...g.tris);
  warpPart(p, { ground: true, centerX: true, centerZ: true });
  return p;
}

// ===========================================================================
// 2. slap_bounce_pad — 2.4 x 0.9 x 2.4
// ===========================================================================
function buildBouncePad(lod) {
  const p = new Part('slap_bounce_pad');
  const seg = lod ? 10 : 16;
  // --- taut hide dome over a barrel lid (painted orange target ring baked into the bands) ---
  const profile = lod
    ? [[0, 0.655], [0.80, 0.59], [0.955, 0.575], [0.97, 0.625], [0.86, 0.67], [0.58, 0.75], [0.38, 0.805], [0.24, 0.845], [0, 0.875]]
    : [[0, 0.66], [0.45, 0.625], [0.80, 0.585], [0.95, 0.573], [0.975, 0.59], [0.97, 0.632], [0.88, 0.665], [0.74, 0.70],
      [0.60, 0.742], [0.48, 0.777], [0.36, 0.812], [0.26, 0.842], [0, 0.875]];
  const ringBand = lod ? 5 : 9;
  p.lathe({
    profile, seg, phase: 0,
    color: ({ band, side }) => {
      if (band === -1) return S.timberDark;
      if (band <= 2) return S.linenDark; // underside of the hide
      if (band <= 4) return S.timber; // lid rim under the hide
      if (band === ringBand) return S.orange; // painted target ring
      if (band >= profile.length - 2) return S.linen;
      return side % 5 === 0 ? S.linenDark : S.linen;
    },
  });
  // centre bullseye disc
  p.lathe({
    profile: [[0, 0.862], [0.105, 0.86], [0.105, 0.876], [0.075, 0.882], [0, 0.884]],
    seg: lod ? 8 : 10, phase: 18, color: S.orange,
  });
  // brass rim ring
  p.ring({ R: 0.985, seg, at: [0, 0.625, 0], section: ringRect(0.036, 0.042), color: S.brass });
  // rope zigzag lacing around the rim
  const laceN = lod ? 8 : 12;
  for (let k = 0; k < laceN; k += 1) {
    const a0 = ((k / laceN) * 360 + 10) * DEG;
    const a1 = (((k + 1) / laceN) * 360 + 10) * DEG;
    const top = [0.90 * Math.sin(a0), 0.674, 0.90 * Math.cos(a0)];
    const bot = [0.962 * Math.sin(a1), 0.566, 0.962 * Math.cos(a1)];
    p.tube({ points: [top, bot], radii: 0.026, seg: lod ? 3 : 4, phase: 45, color: k % 2 ? S.rope : S.linenDark });
  }
  // brass corner caps around the rim
  const capN = lod ? 4 : 6;
  for (let k = 0; k < capN; k += 1) {
    const a = ((k / capN) * 360 + 30) * DEG;
    addBox(p, [0.26, 0.055, 0.115], [0.945 * Math.sin(a), 0.683, 0.945 * Math.cos(a)], lod ? 0 : 0.012, S.brass, [0, a / DEG, 0]);
    if (!lod) addBox(p, [0.26, 0.115, 0.05], [1.012 * Math.sin(a), 0.625, 1.012 * Math.cos(a)], 0.01, S.brass, [0, a / DEG, 0]);
  }
  // underside frame ring
  p.ring({ R: 0.60, seg: lod ? 8 : 12, at: [0, 0.578, 0], section: ringRect(0.028, 0.032), color: S.timberDark });
  // --- 4 splayed legs with brass foot caps and mid bands (on the axes) ---
  for (let k = 0; k < 4; k += 1) {
    const a = (k * 90) * DEG;
    const rx = Math.sin(a);
    const rz = Math.cos(a);
    p.tube({
      points: [[0.55 * rx, 0.61, 0.55 * rz], [1.05 * rx, 0.025, 1.05 * rz]],
      radii: [0.086, 0.074], seg: 4, phase: 45, color: k % 2 ? S.plank : S.timberLight,
    });
    addBox(p, [0.18, 0.055, 0.18], [1.075 * rx, 0.028, 1.075 * rz], lod ? 0 : 0.011, S.brass, [0, a / DEG, 0]);
    addBox(p, [0.155, 0.10, 0.155], [0.55 * rx, 0.60, 0.55 * rz], 0, S.timberDark, [0, a / DEG, 0]);
    if (!lod) {
      p.tube({
        points: [[0.74 * rx, 0.41, 0.74 * rz], [0.79 * rx, 0.36, 0.79 * rz]],
        radii: 0.088, seg: 4, phase: 45, color: S.brass,
      });
    }
  }
  // --- centre plinth + 2 coil springs tucked under the pad ---
  p.lathe({
    profile: lod
      ? [[0, 0], [0.34, 0], [0.37, 0.08], [0.31, 0.14], [0, 0.14]]
      : [[0, 0], [0.34, 0], [0.375, 0.04], [0.375, 0.10], [0.31, 0.145], [0, 0.145]],
    seg: lod ? 8 : 10, phase: 22.5,
    color: ({ band }) => (band === 0 ? S.stoneDark : band < 3 ? S.stone : S.stoneLight),
  });
  const springTurn = lod ? 6 : 8;
  const springs = [[-0.25, 0.02], [0.25, -0.02]];
  springs.forEach(([sx, sz], i) => {
    const pts = helixPts({ y0: 0.145, y1: 0.60, R: 0.15, turns: lod ? 2.5 : 3, stepsPerTurn: springTurn, phase: 20 + i * 90 })
      .map(([x, y, z]) => [x + sx, y, z + sz]);
    p.tube({
      points: pts, radii: 0.044, seg: lod ? 4 : 5, phase: 45,
      color: ({ span }) => (Math.floor(span / springTurn) % 2 === 0 ? S.iron : S.brass),
    });
  });
  // --- rope handles on two diagonals (clear of the axial legs) ---
  for (const handDeg of [45, 225]) {
    const a = handDeg * DEG;
    const delta = 11 * DEG;
    const pts = lod
      ? [[0.94, a - delta, 0.65], [1.06, a - delta * 0.5, 0.56], [1.11, a, 0.50], [1.06, a + delta * 0.5, 0.56], [0.94, a + delta, 0.65]]
      : [[0.93, a - delta * 1.4, 0.655], [1.06, a - delta * 0.8, 0.575], [1.14, a, 0.49], [1.06, a + delta * 0.8, 0.575], [0.93, a + delta * 1.4, 0.655]];
    p.tube({
      points: pts.map(([r, ang, y]) => [r * Math.sin(ang), y, r * Math.cos(ang)]),
      radii: 0.032, seg: lod ? 4 : 5, phase: 45, color: S.rope,
    });
    if (!lod) {
      for (const sg of [-1, 1]) {
        const ang = a + sg * delta * 1.4;
        p.ico({ r: 0.05, detail: 0, at: [0.925 * Math.sin(ang), 0.665, 0.925 * Math.cos(ang)], color: S.rope });
      }
    }
  }
  // --- linen hide patches with stitches on the dome ---
  const patches = lod
    ? [[45, S.linenDark], [225, S.linenDark]]
    : [[45, S.linenDark], [125, S.linen], [225, S.linenDark], [305, S.linen]];
  for (const [deg, col] of patches) {
    const a = deg * DEG;
    const r = 0.63;
    const y = 0.728;
    addBox(p, [0.20, 0.035, 0.19], [r * Math.sin(a), y, r * Math.cos(a)], 0, col, [13, deg, 0]);
    if (!lod) {
      addBox(p, [0.22, 0.018, 0.02], [r * Math.sin(a), y + 0.02, r * Math.cos(a)], 0, S.timber, [13, deg, 0]);
      addBox(p, [0.02, 0.018, 0.21], [r * Math.sin(a), y + 0.02, r * Math.cos(a)], 0, S.timber, [13, deg, 0]);
    }
  }
  // small brass tacks around the hide outer panel
  const tackN = lod ? 4 : 8;
  for (let k = 0; k < tackN; k += 1) {
    const a = ((k / tackN) * 360) * DEG;
    p.ico({ r: 0.03, detail: 0, at: [0.86 * Math.sin(a), 0.684, 0.86 * Math.cos(a)], scale: [1, 0.7, 1], color: S.brassDark });
  }
  warpPart(p, { ground: true, centerX: true, centerZ: true });
  return p;
}

// ===========================================================================
// Build + pack
// ===========================================================================
const DEFS = [
  {
    name: 'slap_spring_glove', builder: buildSpringGlove, solid: true,
    aether_use: 'Oversized bouncy boxing glove on a tall coil spring, a comic village slapstick toy that wobbles when bonked.',
  },
  {
    name: 'slap_bounce_pad', builder: buildBouncePad, solid: true,
    aether_use: 'Big taut hide bounce pad on four splayed legs with twin coil springs and a painted orange bullseye.',
  },
];

function pack(rawFile, outDir, idOut, ratio = 1.0) {
  execFileSync(process.execPath, [
    path.join(PIPE, 'lod.mjs'), '--in', rawFile, '--out-dir', outDir, '--id', idOut, '--ratios', String(ratio),
  ], { stdio: 'pipe' });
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

function buildAsset(def) {
  fs.mkdirSync(RAW, { recursive: true });
  const outDir = path.join(OUT, def.name);
  fs.mkdirSync(outDir, { recursive: true });
  const raw0 = path.join(RAW, `${def.name}_raw0.glb`);
  const raw1 = path.join(RAW, `${def.name}_raw1.glb`);
  writeProp(raw0, def.name, [def.builder(0)]);
  writeProp(raw1, def.name, [def.builder(1)]);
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
    wave: 2,
    lane: 'W2-N',
    theme: 'village',
    tags: ['slapstick', 'village'],
    aether_use: def.aether_use,
  };
  fs.writeFileSync(path.join(outDir, `${def.name}.json`), JSON.stringify(sidecar, null, 2) + '\n');
  console.log(`${def.name}: lod0=${s0.tris} lod1=${s1.tris} (${(s1.tris / s0.tris * 100).toFixed(1)}%) size=${s0.size.map((v) => v.toFixed(2)).join('x')} min_y=${s0.min[1].toFixed(3)}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const def of DEFS) buildAsset(def);
}
export { DEFS, buildSpringGlove, buildBouncePad };
