// build_wave2_dwarf.mjs — Wave 2 / Lane W2-D / race_dwarf (6 floor props, mining camp)
// Deterministic generator: authored LOD0 + authored LOD1, packed through lod.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds, rng, DEG } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');
const REPO = path.resolve(PIPE, '../../..');
const FOLDER = 'race_dwarf';
const RAW = path.join(REPO, '_work/generated_assets', FOLDER, 'raw');
const OUT = path.join(REPO, 'aether/assets/models/generated', FOLDER);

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
  const off = (i) => { const t = [0, 0, 0]; for (let k = i; k >= 0; k = parent[k]) { const v = nodes[k].translation ?? [0, 0, 0]; t[0] += v[0]; t[1] += v[1]; t[2] += v[2]; } return t; };
  let tris = 0; const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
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

// ---------------------------------------------------------------------------
// palette — mining_camp (sRGB, saturation <= 0.62)
// ---------------------------------------------------------------------------
const C = {
  timber: '#6B4A32', timberDark: '#4E3727', timberLight: '#8A6547', timberPale: '#A98A68',
  stone: '#8A8172', stoneDark: '#6E675B', stoneLight: '#A39A8A',
  brass: '#B08748', brassDark: '#8C6A3A', brassLight: '#C29A58',
  linen: '#D9C9A8', linenDark: '#BFAE8C', linenLight: '#E6D8BC',
  teal: '#395463', tealDark: '#2C424E', tealLight: '#577383',
  iron: '#36424A', ironLight: '#4A5862',
  orange: '#D9855A', ember: '#E8A45C', emberHot: '#EDA870', emberDeep: '#D9825A',
  copper: '#9A6A4A', copperLight: '#B58762', copperDark: '#7C563E',
  rope: '#9A8764', crystal: '#6FD3FF', crystalLight: '#A8E4FF', crystalDark: '#4C9DC4',
  ore: '#5A5F63', oreDark: '#3E4A52', oreLight: '#767C81',
  moss: '#5D744A', mossDark: '#495C3A', wax: '#B45A4A', ink: '#564F47',
};

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------
const ringRect = (dr, dy) => [[-dr, -dy], [dr, -dy], [dr, dy], [-dr, dy]];
const addBox = (p, size, at, bevel, color, rot = [0, 0, 0], scale = [1, 1, 1]) => p.box({ size, at, bevel, color, rot, scale });
const rod = (p, a, b, r0, r1, seg, color) => p.tube({ points: [a, b], radii: [r0, r1], seg, phase: 45, color });
const pipe = (p, pts, r, seg, color) => p.tube({ points: pts, radii: Array.isArray(r) ? r : pts.map(() => r), seg, phase: 45, color });

function warpPart(part, { rot = [0, 0, 0], pivot = [0, 0, 0], at = [0, 0, 0] } = {}) {
  const [rx, ry, rz] = rot.map((d) => d * DEG);
  for (const t of part.tris) {
    t.v = t.v.map((p) => {
      let [x, y, z] = [p[0] - pivot[0], p[1] - pivot[1], p[2] - pivot[2]];
      [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
      [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)];
      [x, z] = [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)];
      return [x + pivot[0] + at[0], y + pivot[1] + at[1], z + pivot[2] + at[2]];
    });
  }
}

function mergePart(dst, src) {
  dst.tris.push(...src.tris);
  return dst;
}

function groundCenter(parts, { ground = true, centerX = true, centerZ = true } = {}) {
  const b = bounds(parts);
  const dx = centerX ? -(b.min[0] + b.max[0]) / 2 : 0;
  const dz = centerZ ? -(b.min[2] + b.max[2]) / 2 : 0;
  const dy = ground ? -b.min[1] : 0;
  if (dx || dy || dz) {
    for (const part of parts) for (const t of part.tris) t.v = t.v.map((v) => [v[0] + dx, v[1] + dy, v[2] + dz]);
  }
  return parts;
}

// ===========================================================================
// 1. dwarf_mine_winch — 2.0 x 3.0 x 1.6 — A-frame timber winch, drum, pulley, bucket
// ===========================================================================
function mineWinch(lod) {
  const p = new Part('dwarf_mine_winch');
  const parts = [p];
  const segT = lod ? 4 : 6;
  // A-frame legs, stone footings, side tie beams
  for (const x of [-0.68, 0.68]) {
    for (const z of [-0.62, 0.62]) {
      addBox(p, [0.36, 0.30, 0.42], [x, 0.15, z], lod ? 0 : 0.03, C.stone);
      p.tube({
        points: [[x, 0.24, z], [x, 1.30, z * 0.45], [x, 2.44, 0]],
        radii: [0.105, 0.095, 0.085], seg: segT, phase: 45, color: C.timber,
      });
      if (!lod) addBox(p, [0.22, 0.08, 0.22], [x, 0.38, z * 0.93], 0, C.brassDark);
    }
    addBox(p, [0.16, 0.14, 1.02], [x, 1.22, 0], lod ? 0 : 0.022, C.timberDark);
    // diagonal knee brace to top beam
    pipe(p, [[x, 1.98, 0], [x * 0.86, 2.20, 0], [x * 0.55, 2.42, 0]], [0.065, 0.06, 0.055], lod ? 4 : 5, C.timberLight);
    // apex cap
    addBox(p, [0.24, 0.10, 0.24], [x, 2.56, 0], lod ? 0 : 0.02, C.timberDark);
  }
  // top crossbeam + brass collars + centre kingpost spire
  addBox(p, [1.74, 0.20, 0.22], [0, 2.48, 0], lod ? 0 : 0.028, C.timberDark);
  for (const x of [-0.80, 0.80]) addBox(p, [0.09, 0.24, 0.26], [x, 2.48, 0], 0, C.brass);
  addBox(p, [0.20, 0.30, 0.18], [0, 2.72, 0], lod ? 0 : 0.02, C.timber);
  p.lathe({ profile: [[0, 2.86], [0.12, 2.86], [0.15, 2.91], [0.08, 2.97], [0, 2.98]], seg: lod ? 6 : 8, phase: 22.5, color: C.brass });
  // winch drum (axis X)
  p.lathe({
    profile: lod
      ? [[0, -0.46], [0.24, -0.46], [0.27, 0], [0.24, 0.46], [0, 0.46]]
      : [[0, -0.46], [0.22, -0.46], [0.255, -0.38], [0.26, 0], [0.255, 0.38], [0.22, 0.46], [0, 0.46]],
    seg: lod ? 9 : 14, phase: 12, at: [0, 1.42, 0], rot: [0, 0, 90],
    color: ({ band }) => (lod ? (band === 0 ? C.timberDark : C.timberPale) : (band <= 1 || band >= 5 ? C.timberDark : C.timberPale)),
  });
  // rope wraps on drum
  const wrapXs = lod ? [-0.20, 0.0, 0.20] : [-0.26, -0.13, 0.0, 0.13, 0.26];
  for (const dx of wrapXs) {
    p.ring({ R: 0.272, seg: lod ? 8 : 12, at: [dx, 1.42, 0], rot: [0, 0, 90], section: ringRect(0.024, 0.026), color: C.rope });
  }
  // drum end flanges (discs + brass rims + hub caps)
  for (const x of [-0.50, 0.50]) {
    if (!lod) {
      p.lathe({ profile: [[0, -0.05], [0.37, -0.05], [0.39, -0.02], [0.39, 0.02], [0.37, 0.05], [0, 0.05]], seg: 12, at: [x, 1.42, 0], rot: [0, 0, 90], color: ({ n }) => (Math.abs(n[1]) > 0.8 ? C.timberLight : C.timberDark) });
      p.ring({ R: 0.395, seg: 12, at: [x, 1.42, 0], rot: [0, 0, 90], section: ringRect(0.028, 0.03), color: C.brass });
      p.lathe({ profile: [[0, -0.08], [0.09, -0.08], [0.11, 0], [0.09, 0.08], [0, 0.08]], seg: 8, at: [x, 1.42, 0], rot: [0, 0, 90], color: C.ironLight });
    } else {
      p.lathe({ profile: [[0, -0.05], [0.38, -0.05], [0.38, 0.05], [0, 0.05]], seg: 8, at: [x, 1.42, 0], rot: [0, 0, 90], color: C.timberDark });
    }
  }
  // ratchet wheel + pawl on -X side
  const rx = -0.60;
  p.ring({ R: 0.30, seg: lod ? 10 : 14, at: [rx, 1.42, 0], rot: [0, 0, 90], section: ringRect(0.055, 0.035), color: C.iron });
  const nTeeth = lod ? 6 : 10;
  for (let k = 0; k < nTeeth; k += 1) {
    const a = k * (360 / nTeeth);
    const rad = a * DEG;
    addBox(p, [0.07, 0.10, 0.085], [rx, 1.42 + Math.cos(rad) * 0.34, Math.sin(rad) * 0.34], 0, C.ironLight, [a, 0, 0]);
  }
  pipe(p, [[-0.68, 1.92, 0.02], [-0.64, 1.82, 0.12], [-0.60, 1.76, 0.18]], [0.045, 0.04, 0.032], lod ? 4 : 5, C.ironLight);
  p.ico({ r: 0.055, detail: 0, at: [-0.68, 1.92, 0.02], scale: [0.7, 1, 1], color: C.brass });
  // crank handle on +X side (vertical crank arm + timber grip along X)
  rod(p, [0.50, 1.42, 0], [0.94, 1.42, 0], 0.055, 0.05, lod ? 6 : 8, C.iron);
  addBox(p, [0.075, 0.50, 0.10], [0.94, 1.64, 0], lod ? 0 : 0.02, C.ironLight);
  rod(p, [0.90, 1.88, 0], [1.08, 1.88, 0], 0.052, 0.048, lod ? 5 : 7, C.timber);
  if (!lod) {
    p.ico({ r: 0.06, detail: 0, at: [1.09, 1.88, 0], color: C.brass });
    p.ico({ r: 0.05, detail: 0, at: [0.90, 1.88, 0], scale: [0.7, 1, 1], color: C.brassDark });
  }
  // pulley block under the top beam, toward the front (-Z)
  const px = 0.28, pz = -0.30;
  for (const dx of [-0.075, 0.075]) {
    addBox(p, [0.045, 0.40, 0.24], [px + dx, 2.28, pz + 0.08], lod ? 0 : 0.015, C.iron);
  }
  p.ring({ R: 0.135, seg: lod ? 8 : 12, at: [px, 2.20, pz], rot: [0, 0, 90], section: ringRect(0.04, 0.04), color: C.ironLight });
  addBox(p, [0.055, 0.30, 0.07], [px, 2.20, pz], 0, C.brassDark, [0, 0, 0]);
  p.lathe({ profile: [[0, -0.07], [0.05, -0.07], [0.06, 0], [0.05, 0.07], [0, 0.07]], seg: lod ? 6 : 8, at: [px, 2.20, pz], rot: [0, 0, 90], color: C.brass });
  addBox(p, [0.26, 0.10, 0.26], [px, 2.47, pz + 0.12], 0, C.iron);
  // rope: drum -> pulley -> bucket
  p.tube({
    points: [[px, 1.69, 0.14], [px, 2.18, pz + 0.14], [px, 2.30, pz], [px, 2.28, pz - 0.14], [px, 1.86, pz - 0.02], [px, 1.48, pz - 0.02]],
    radii: 0.035, seg: lod ? 4 : 5, phase: 45, color: C.rope,
  });
  // bucket hanging in front
  p.lathe({
    profile: lod
      ? [[0, 0], [0.125, 0], [0.17, 0.34], [0.145, 0.34], [0.105, 0.02], [0, 0.02]]
      : [[0, 0], [0.125, 0], [0.14, 0.02], [0.175, 0.33], [0.18, 0.36], [0.15, 0.36], [0.11, 0.04], [0, 0.04]],
    seg: lod ? 8 : 12, phase: 12, at: [px, 1.12, pz - 0.02], color: ({ band }) => (band <= 1 ? C.timberDark : C.timberLight),
  });
  for (const [hy, hr] of [[1.16, 0.15], [1.34, 0.175]]) {
    p.ring({ R: hr, seg: lod ? 8 : 12, at: [px, hy, pz - 0.02], section: ringRect(0.018, 0.024), color: C.brass });
  }
  p.tube({
    points: [[px - 0.17, 1.46, pz - 0.02], [px - 0.12, 1.56, pz - 0.02], [px, 1.59, pz - 0.02], [px + 0.12, 1.56, pz - 0.02], [px + 0.17, 1.46, pz - 0.02]],
    radii: 0.02, seg: lod ? 4 : 5, phase: 45, color: C.iron,
  });
  if (!lod) {
    // bucket bands rivets + rope knot at pulley
    p.ico({ r: 0.06, detail: 0, at: [px, 1.49, pz - 0.02], scale: [1, 1.1, 1], color: C.rope });
    for (const s of [-1, 1]) p.ico({ r: 0.028, detail: 0, at: [px + s * 0.13, 1.16, pz - 0.17], scale: [1, 1, 0.5], color: C.brassDark });
  }
  groundCenter(parts);
  return parts;
}

// ===========================================================================
// 2. dwarf_ore_cart — 2.2 x 1.8 x 1.3 — V-sided teal ore cart on rail sleepers
// ===========================================================================
function oreCart(lod) {
  const p = new Part('dwarf_ore_cart');
  const parts = [p];
  // rail sleepers (across Z) + rails (along X)
  const sleeperXs = lod ? [-0.72, 0.72] : [-0.86, -0.34, 0.34, 0.86];
  for (const sx of sleeperXs) addBox(p, [0.15, 0.07, 1.28], [sx, 0.035, 0], 0, C.timberDark);
  for (const z of [-0.55, 0.55]) {
    addBox(p, [2.16, 0.085, 0.10], [0, 0.125, z], lod ? 0 : 0.014, C.teal);
    if (!lod) {
      for (const sx of sleeperXs) addBox(p, [0.05, 0.03, 0.14], [sx, 0.175, z], 0, C.brassDark);
    }
  }
  // 4 chunky spoked wheels (axis Z)
  const wheel = (cx, cz, sign) => {
    const wy = 0.47;
    p.ring({
      R: 0.255, seg: lod ? 9 : 11, at: [cx, wy, cz], rot: [90, 0, 0],
      section: ringRect(0.048, 0.065),
      color: ({ side }) => (side === 1 ? C.tealLight : (side === 3 ? C.brassDark : C.tealDark)),
    });
    const n = lod ? 4 : 6;
    for (let k = 0; k < n; k += 1) {
      const ang = k * (360 / n) + 20;
      addBox(p, [0.055, 0.40, 0.065], [cx, wy, cz], lod ? 0 : 0.01, k % 2 ? C.teal : C.tealDark, [0, 0, -ang]);
    }
    p.lathe({
      profile: lod ? [[0, -0.085], [0.085, -0.085], [0.095, 0], [0.085, 0.085], [0, 0.085]]
        : [[0, -0.095], [0.075, -0.095], [0.10, -0.055], [0.10, 0.055], [0.075, 0.095], [0, 0.095]],
      seg: lod ? 6 : 9, phase: 0, at: [cx, wy, cz], rot: [90, 0, 0], color: C.brassDark,
    });
    p.ico({ r: 0.045, detail: 0, at: [cx, wy, cz + sign * 0.10], scale: [1, 1, 0.55], color: C.brass });
  };
  for (const cx of [-0.52, 0.52]) for (const cz of [-0.555, 0.555]) wheel(cx, cz, Math.sign(cz));
  // axles
  for (const cx of [-0.52, 0.52]) rod(p, [cx, 0.47, -0.58], [cx, 0.47, 0.58], 0.05, 0.05, lod ? 5 : 7, C.iron);
  // V-sided tub hull (extruded cross-section in Z-Y; depth along X)
  const hullPoly = [[-0.56, 1.18], [-0.27, 0.64], [-0.17, 0.57], [0.17, 0.57], [0.27, 0.64], [0.56, 1.18]];
  p.extrude({
    poly: hullPoly, depth: 1.56, bevel: lod ? 0.015 : 0.028, rot: [0, 90, 0], at: [0, 0, 0],
    color: ({ n, c }) => {
      if (n[1] < -0.3) return C.tealDark;
      if (Math.abs(n[0]) > 0.85) return C.tealDark;
      return Math.abs(c[1] - 0.9) < 0.16 ? C.tealLight : C.teal;
    },
  });
  // brass rim lip all around
  for (const z of [-0.545, 0.545]) addBox(p, [1.60, 0.075, 0.09], [0, 1.195, z], lod ? 0 : 0.015, C.brass);
  for (const x of [-0.785, 0.785]) addBox(p, [0.09, 0.075, 1.09], [x, 1.195, 0], lod ? 0 : 0.015, C.brass);
  // brass bands wrapping the V hull + rivets
  const bandXs = lod ? [-0.46, 0.46] : [-0.48, 0, 0.48];
  for (const bx of bandXs) {
    p.extrude({
      poly: [[-0.585, 0.98], [-0.33, 0.51], [0.33, 0.51], [0.585, 0.98], [0.545, 0.98], [0.305, 0.57], [-0.305, 0.57], [-0.545, 0.98]],
      depth: 0.07, bevel: 0, rot: [0, 90, 0], at: [bx, 0, 0], color: C.brass,
    });
    for (const sz of [-1, 1]) {
      p.ico({ r: 0.03, detail: 0, at: [bx, 0.98, sz * 0.60], scale: [1, 1, 0.6], color: C.brassDark });
    }
  }
  // ore heap + chunks
  p.ico({
    r: 1, detail: lod ? 0 : 1, at: [0.0, 1.30, 0], scale: [0.64, 0.30, 0.38],
    radius: (d) => 1 + 0.10 * Math.sin(d[0] * 6.1 + d[2] * 4.7),
    color: ({ c, n }) => (n[1] > 0.4 ? (c[0] > 0.1 ? C.ore : C.oreLight) : C.oreDark),
  });
  const rocks = lod
    ? [[-0.34, 1.42, 0.08, 0.16, C.oreDark], [0.06, 1.48, -0.12, 0.14, C.tealDark], [0.38, 1.38, 0.12, 0.13, C.ore]]
    : [[-0.34, 1.42, 0.08, 0.16, C.oreDark], [0.06, 1.48, -0.12, 0.14, C.tealDark], [0.38, 1.38, 0.12, 0.13, C.ore], [-0.10, 1.38, 0.18, 0.12, C.oreLight]];
  for (const [x, y, z, r, col] of rocks) {
    p.ico({ r, detail: 0, at: [x, y, z], scale: [1.1, 0.85, 1.0], rot: [12, x * 300, -8], color: col });
  }
  // 3 storm-cyan crystal chunks
  const crystals = lod
    ? [[-0.22, 1.58, -0.04, 0.10, 0.22, [10, 20, 12], C.crystal], [0.22, 1.62, 0.02, 0.11, 0.24, [-8, 140, -14], C.crystalLight]]
    : [[-0.22, 1.58, -0.04, 0.10, 0.23, [10, 20, 12], C.crystal], [0.22, 1.62, 0.02, 0.11, 0.25, [-8, 140, -14], C.crystalLight], [0.05, 1.56, 0.16, 0.085, 0.19, [16, 60, 20], C.crystalDark]];
  for (const [x, y, z, r, sy, rot, col] of crystals) {
    p.ico({ r, detail: 0, at: [x, y, z], scale: [1, sy / r, 1], rot, color: ({ n }) => (n[1] > 0.3 ? C.crystalLight : col) });
  }
  // front brass lamp box on -Z rim
  const lx = 0.30, ly = 1.02, lz = -0.60;
  addBox(p, [0.34, 0.28, 0.20], [lx, ly, lz], lod ? 0 : 0.022, C.brassDark);
  addBox(p, [0.24, 0.18, 0.05], [lx, ly, lz - 0.11], 0, C.ember);
  addBox(p, [0.38, 0.05, 0.24], [lx, ly + 0.16, lz], lod ? 0 : 0.012, C.brass);
  addBox(p, [0.30, 0.05, 0.18], [lx, ly - 0.16, lz], 0, C.brass);
  if (!lod) {
    addBox(p, [0.03, 0.20, 0.045], [lx - 0.12, ly, lz - 0.115], 0, C.brassDark);
    addBox(p, [0.03, 0.20, 0.045], [lx + 0.12, ly, lz - 0.115], 0, C.brassDark);
    p.ico({ r: 0.035, detail: 0, at: [lx, ly + 0.24, lz], color: C.brass });
  }
  // iron struts from lamp box to hull
  for (const s of [-1, 1]) addBox(p, [0.045, 0.05, 0.22], [lx + s * 0.12, ly + 0.04, lz + 0.14], 0, C.iron);
  // tow handle at +X end
  pipe(p, [[0.77, 1.02, 0], [0.98, 1.04, 0], [1.08, 1.12, 0]], [0.05, 0.045, 0.04], lod ? 4 : 5, C.iron);
  rod(p, [1.08, 1.12, -0.24], [1.08, 1.12, 0.24], 0.05, 0.05, lod ? 5 : 7, C.timber);
  if (!lod) {
    }
  groundCenter(parts);
  return parts;
}

// ===========================================================================
// 3. dwarf_rune_anvil — 1.6 x 1.8 x 1.2 — rune anvil, hammer, coal box (emissive)
// ===========================================================================
function runeAnvil(lod) {
  const p = new Part('dwarf_rune_anvil');
  const parts = [p];
  // stone plinth + pillar + iron cap plate
  addBox(p, [0.98, 0.26, 1.04], [0, 0.13, 0], lod ? 0.022 : 0.03, C.stoneDark);
  addBox(p, [0.80, 0.54, 0.86], [0, 0.53, 0], lod ? 0.022 : 0.03, C.stone);
  addBox(p, [0.88, 0.10, 0.92], [0, 0.85, 0], lod ? 0.015 : 0.02, C.tealDark);
  for (const sx of [-1, 1]) {
    addBox(p, [0.08, 0.30, 0.98], [sx * 0.42, 0.50, 0], lod ? 0 : 0.015, C.brassDark);
    if (!lod) p.ico({ r: 0.035, detail: 0, at: [sx * 0.465, 0.40, -0.30], scale: [0.5, 1, 1], color: C.brass });
  }
  // anvil body: extruded side profile at y = 0.90
  const anvilPoly = [
    [-0.32, 0.00], [0.32, 0.00], [0.30, 0.09], [0.15, 0.13], [0.12, 0.34], [0.20, 0.42], [0.42, 0.46],
    [0.86, 0.52], [0.42, 0.62], [0.42, 0.64], [-0.50, 0.64], [-0.50, 0.52], [-0.30, 0.44],
    [-0.12, 0.34], [-0.15, 0.13], [-0.30, 0.09],
  ];
  p.extrude({
    poly: anvilPoly, depth: 0.46, bevel: lod ? 0.018 : 0.028, at: [0, 0.90, 0],
    color: ({ n, c }) => {
      if (n[2] < -0.3) return C.teal;
      if (n[2] > 0.3) return C.tealDark;
      if (Math.abs(n[1]) > 0.7) return C.ironLight;
      return c[1] > 0.52 ? C.tealLight : C.teal;
    },
  });
  // iron base wedge + rivets
  addBox(p, [0.70, 0.09, 0.50], [0, 0.945, 0], lod ? 0 : 0.018, C.iron);
  if (!lod) {
    for (const rx of [-0.26, 0.26]) for (const rz of [-0.25, 0.25]) {
      p.ico({ r: 0.032, detail: 0, at: [rx, 0.99, rz], scale: [1, 1, 0.6], color: C.brass });
    }
    for (const rx of [-0.32, 0.30]) {
      p.ico({ r: 0.03, detail: 0, at: [rx, 1.42, -0.24], scale: [1, 1, 0.6], color: C.brassDark });
    }
  }
  // rune engravings on front face (orange-hot inlay, no letters): diamonds + hammer mark
  const fz = -0.245;
  const runeCols = [C.emberHot, C.orange, C.ember];
  const diamonds = lod ? [-0.16, 0.08] : [-0.26, -0.10, 0.06];
  diamonds.forEach((rx, i) => {
    addBox(p, [0.075, 0.075, 0.03], [rx, 1.42, fz], lod ? 0 : 0.008, runeCols[i % 3], [0, 0, 45]);
    if (!lod) p.ico({ r: 0.022, detail: 0, at: [rx, 1.42, fz - 0.02], scale: [1, 1, 0.5], color: C.emberHot });
  });
  // hammer pictogram mark right side
  addBox(p, [0.032, 0.13, 0.03], [0.28, 1.41, fz], lod ? 0 : 0.008, C.ember);
  addBox(p, [0.115, 0.042, 0.03], [0.28, 1.475, fz], lod ? 0 : 0.008, C.emberHot);
  // hammer resting on the anvil face
  pipe(p, [[-0.28, 1.585, -0.04], [0.10, 1.60, 0.02], [0.42, 1.61, 0.08]], [0.042, 0.040, 0.036], lod ? 5 : 7, C.timberPale);
  addBox(p, [0.19, 0.165, 0.30], [0.42, 1.65, 0.08], lod ? 0 : 0.022, C.ironLight, [0, 0, 2]);
  addBox(p, [0.205, 0.175, 0.07], [0.42, 1.65, 0.08], 0, C.tealDark, [0, 0, 2]);
  if (!lod) {
    p.ring({ R: 0.05, seg: 8, at: [0.38, 1.61, 0.074], rot: [0, 90, 0], section: ringRect(0.016, 0.02), color: C.brassDark });
    addBox(p, [0.22, 0.14, 0.02], [0.42, 1.65, -0.075], 0, C.teal, [0, 0, 2]);
  }
  // side coal box on the left (front-left), iron with brass strap
  const cbx = -0.64, cbz = -0.26;
  addBox(p, [0.40, 0.36, 0.46], [cbx, 0.28, cbz], lod ? 0.02 : 0.025, C.tealDark);
  addBox(p, [0.43, 0.06, 0.49], [cbx, 0.45, cbz], lod ? 0 : 0.012, C.brassDark);
  addBox(p, [0.43, 0.06, 0.49], [cbx, 0.12, cbz], lod ? 0 : 0.012, C.iron);
  for (const sz of [-1, 1]) addBox(p, [0.44, 0.38, 0.05], [cbx, 0.28, cbz + sz * 0.21], 0, C.iron);
  // emissive ember bed on top of coal box
  const emPivot = [cbx, 0.50, cbz];
  const em = new Part('emissive_slot', emPivot);
  parts.push(em);
  const embers = lod
    ? [[0.0, 0.52, 0.0, 0.11, C.ember, 0], [-0.09, 0.50, -0.08, 0.085, C.emberHot, 0], [0.10, 0.50, 0.09, 0.085, C.emberDeep, 0]]
    : [[0.0, 0.52, 0.0, 0.12, C.ember, 1], [-0.10, 0.50, -0.09, 0.085, C.emberHot, 0], [0.10, 0.50, 0.09, 0.085, C.emberDeep, 0], [0.11, 0.50, -0.09, 0.07, C.orange, 0], [-0.11, 0.50, 0.09, 0.07, C.emberHot, 0], [0.0, 0.585, -0.02, 0.06, C.emberHot, 0]];
  for (const [dx, ey, dz, r, col, det] of embers) {
    em.ico({ r, detail: det, at: [cbx + dx, ey, cbz + dz], scale: [1.15, 0.62, 1.05], rot: [0, dx * 500, 0], color: col });
  }
  if (!lod) {
    addBox(em, [0.16, 0.035, 0.12], [cbx + 0.02, 0.575, cbz - 0.01], 0, C.emberHot, [0, 22, 0]);
    // iron grate bars over part of the ember bed
    for (const gz of [-0.12, 0.12]) addBox(p, [0.42, 0.025, 0.025], [cbx, 0.58, cbz + gz], 0, C.iron);
  }
  // tongs hanging on a hook at the front of the pillar
  addBox(p, [0.07, 0.06, 0.08], [0.06, 0.78, -0.545], 0, C.brass);
  p.tube({ points: [[0.02, 0.70, -0.60], [-0.02, 0.52, -0.61], [0.0, 0.40, -0.61]], radii: 0.022, seg: lod ? 3 : 4, phase: 45, color: C.ironLight });
  p.tube({ points: [[0.10, 0.70, -0.60], [0.06, 0.52, -0.61], [0.02, 0.40, -0.61]], radii: 0.022, seg: lod ? 3 : 4, phase: 45, color: C.ironLight });
  p.ico({ r: 0.045, detail: 0, at: [0.06, 0.52, -0.61], scale: [1, 1, 0.55], color: C.iron });
  groundCenter(parts);
  return parts;
}

// ===========================================================================
// 4. dwarf_brew_vat — 1.8 x 1.8 x 1.5 — copper/brass brew vat on 4 iron legs
// ===========================================================================
function brewVat(lod) {
  const p = new Part('dwarf_brew_vat');
  const parts = [p];
  // 4 iron legs + feet + braces
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const fx = sx * 0.54, fz = sz * 0.42;
      p.tube({
        points: [[fx, 0.02, fz], [fx * 0.95, 0.40, fz * 0.92], [sx * 0.44, 0.80, sz * 0.34]],
        radii: [0.06, 0.065, 0.075], seg: lod ? 4 : 6, phase: 45, color: C.iron,
      });
      addBox(p, [0.17, 0.06, 0.17], [fx, 0.03, fz], 0, C.ironLight);
      addBox(p, [0.17, 0.06, 0.17], [sx * 0.475, 0.52, sz * 0.375], 0, C.brassDark);
    }
  }
  addBox(p, [0.90, 0.06, 0.06], [0, 0.28, -0.40], 0, C.iron);
  addBox(p, [0.90, 0.06, 0.06], [0, 0.28, 0.40], 0, C.iron);
  addBox(p, [0.06, 0.06, 0.74], [-0.50, 0.28, 0], 0, C.iron);
  addBox(p, [0.06, 0.06, 0.74], [0.50, 0.28, 0], 0, C.iron);
  // vat body
  p.lathe({
    profile: lod
      ? [[0, 0.60], [0.42, 0.60], [0.56, 0.90], [0.55, 1.20], [0.47, 1.42], [0, 1.46]]
      : [[0, 0.60], [0.36, 0.60], [0.50, 0.68], [0.57, 0.88], [0.575, 1.04], [0.545, 1.22], [0.48, 1.36], [0.51, 1.42], [0.46, 1.46], [0, 1.46]],
    seg: lod ? 10 : 16, phase: 8,
    color: ({ band }) => {
      if (lod) return band <= 1 ? C.copperDark : (band >= 3 ? C.copperLight : C.copper);
      if (band <= 1) return C.copperDark;
      if (band <= 4) return C.copper;
      if (band <= 6) return C.copperLight;
      return C.brass;
    },
  });
  // brass band rings + rivets
  for (const [ry, rr] of [[0.86, 0.582], [1.24, 0.535]]) {
    p.ring({ R: rr, seg: lod ? 10 : 16, at: [0, ry, 0], section: ringRect(0.022, 0.04), color: C.brass });
  }
  if (!lod) {
    for (let k = 0; k < 8; k += 1) {
      const a = (k * 45 + 12) * DEG;
      p.ico({ r: 0.032, detail: 0, at: [Math.sin(a) * 0.585, 1.06, Math.cos(a) * 0.585], scale: [1, 1, 0.6], color: C.brassDark });
    }
  }
  // domed lid + knob
  p.lathe({
    profile: lod
      ? [[0, 1.42], [0.47, 1.42], [0.42, 1.55], [0.20, 1.65], [0, 1.68]]
      : [[0, 1.42], [0.48, 1.42], [0.46, 1.50], [0.38, 1.59], [0.22, 1.66], [0.08, 1.69], [0, 1.70]],
    seg: lod ? 10 : 16, phase: 8,
    color: ({ band }) => (lod ? (band === 0 ? C.brassDark : C.brass) : (band <= 1 ? C.brassDark : (band >= 3 ? C.brassLight : C.brass))),
  });
  p.ico({ r: 0.075, detail: 0, at: [0, 1.72, 0], scale: [1.2, 0.85, 1.2], color: C.brassDark });
  // valve wheel on front shoulder (faces -Z, tilted)
  const vwx = 0.20, vwy = 1.56, vwz = -0.52;
  pipe(p, [[vwx, 1.48, -0.46], [vwx, 1.54, -0.50], [vwx, vwy, vwz]], [0.045, 0.04, 0.036], lod ? 4 : 6, C.brass);
  p.ring({ R: 0.155, seg: lod ? 9 : 14, at: [vwx, vwy, vwz], rot: [90, 0, 0], section: ringRect(0.028, 0.03), color: C.brass });
  const spokeN = lod ? 2 : 4;
  for (let k = 0; k < spokeN; k += 1) {
    addBox(p, [0.03, 0.30, 0.04], [vwx, vwy, vwz], 0, C.brassLight, [0, 0, k * (180 / spokeN) + 30]);
  }
  p.lathe({ profile: [[0, -0.04], [0.055, -0.04], [0.065, 0], [0.055, 0.04], [0, 0.04]], seg: lod ? 6 : 8, at: [vwx, vwy, vwz], rot: [90, 0, 0], color: C.brassDark });
  // gauge on a pipe stub on top-left
  pipe(p, [[-0.26, 1.60, 0.02], [-0.26, 1.68, 0.02], [-0.26, 1.70, 0.0]], [0.045, 0.04, 0.04], lod ? 4 : 6, C.brass);
  p.lathe({
    profile: lod ? [[0, -0.035], [0.11, -0.035], [0.11, 0.035], [0, 0.035]]
      : [[0, -0.04], [0.095, -0.04], [0.125, -0.02], [0.125, 0.02], [0.095, 0.04], [0, 0.04]],
    seg: lod ? 8 : 12, at: [-0.26, 1.79, 0.02], rot: [90, 0, 0],
    color: ({ n }) => (n[1] < -0.5 ? C.linenLight : C.brass),
  });
  addBox(p, [0.018, 0.075, 0.02], [-0.245, 1.80, -0.028], 0, C.ink, [0, 0, 32]);
  if (!lod) addBox(p, [0.085, 0.014, 0.02], [-0.26, 1.76, -0.03], 0, C.brassDark, [0, 0, -30]);
  // side carry ring handles (widen silhouette)
  for (const sx of [-1, 1]) {
    addBox(p, [0.18, 0.07, 0.09], [sx * 0.60, 1.0, 0], lod ? 0 : 0.015, C.brassDark);
    p.ring({ R: 0.095, seg: lod ? 8 : 12, at: [sx * 0.71, 1.0, 0], rot: [90, 0, 0], section: ringRect(0.026, 0.03), color: C.brass });
  }
  // bent pipe run on +X side with two valves
  pipe(p, [[0.54, 1.02, 0.10], [0.76, 1.02, 0.10], [0.80, 1.06, 0.10], [0.80, 1.40, 0.10], [0.74, 1.54, 0.10], [0.60, 1.60, 0.10]], [0.06, 0.058, 0.055, 0.05, 0.05, 0.048], lod ? 4 : 6, C.copper);
  pipe(p, [[0.54, 0.78, -0.06], [0.72, 0.78, -0.06], [0.74, 0.82, -0.06]], [0.055, 0.052, 0.05], lod ? 4 : 5, C.brassDark);
  for (const [vx, vy, vz, axis] of [[0.80, 1.24, 0.10, 'x'], [0.74, 0.86, -0.06, 'x']]) {
    p.ring({ R: 0.095, seg: lod ? 7 : 10, at: [vx, vy, vz + 0.10], rot: axis === 'x' ? [90, 0, 0] : [0, 0, 0], section: ringRect(0.02, 0.022), color: C.brass });
    addBox(p, [0.028, 0.19, 0.03], [vx, vy, vz + 0.10], 0, C.brassLight, [0, 0, 20]);
    addBox(p, [0.19, 0.028, 0.03], [vx, vy, vz + 0.10], 0, C.brassLight, [0, 0, 20]);
    rod(p, [vx, vy, vz], [vx, vy, vz + 0.12], 0.025, 0.025, lod ? 4 : 5, C.brassDark);
  }
  // front brass tap + spout
  pipe(p, [[0, 0.88, -0.54], [0, 0.88, -0.72], [0, 0.86, -0.74], [0, 0.70, -0.75]], [0.05, 0.048, 0.045, 0.04], lod ? 4 : 6, C.brass);
  addBox(p, [0.055, 0.13, 0.055], [0, 0.93, -0.68], 0, C.brassDark);
  if (!lod) addBox(p, [0.15, 0.035, 0.04], [0, 1.00, -0.68], 0, C.brass);
  // stone drip tray + mug under the tap
  addBox(p, [0.64, 0.22, 0.44], [0, 0.11, -0.66], lod ? 0 : 0.03, C.stone);
  addBox(p, [0.46, 0.035, 0.26], [0, 0.225, -0.66], 0, C.stoneDark);
  p.lathe({
    profile: lod ? [[0, 0], [0.08, 0], [0.09, 0.17], [0, 0.17]]
      : [[0, 0], [0.075, 0], [0.085, 0.03], [0.082, 0.14], [0.09, 0.17], [0.07, 0.17], [0, 0.16]],
    seg: lod ? 7 : 10, phase: 10, at: [0, 0.24, -0.68],
    color: ({ n }) => (n[1] > 0.6 ? C.emberHot : C.timberPale),
  });
  p.ring({ R: 0.055, seg: lod ? 5 : 7, at: [0.10, 0.33, -0.68], rot: [90, 0, 0], section: ringRect(0.018, 0.02), color: C.brassDark });
  // foam drips on front rim and tap
  const foam = lod
    ? [[-0.10, 1.44, -0.44, 0.085], [0.02, 0.92, -0.72, 0.05]]
    : [[-0.14, 1.44, -0.43, 0.09], [-0.02, 1.43, -0.46, 0.07], [0.10, 1.44, -0.42, 0.06], [0.02, 0.92, -0.72, 0.05], [0.03, 0.80, -0.73, 0.035], [0.14, 1.42, -0.40, 0.055]];
  for (const [fx, fy, fz, fr] of foam) {
    p.ico({ r: fr, detail: 0, at: [fx, fy, fz], scale: [1.15, 0.75, 1.05], color: fr > 0.05 ? C.linenLight : C.linen });
  }
  // linen rag draped over left rim
  addBox(p, [0.24, 0.035, 0.30], [-0.47, 1.455, 0.16], 0, C.linen, [0, 0, 4]);
  addBox(p, [0.04, 0.44, 0.29], [-0.585, 1.25, 0.16], 0, C.linen, [0, 0, -3]);
  addBox(p, [0.22, 0.035, 0.26], [-0.54, 1.06, 0.16], 0, C.linenDark, [0, 0, -7]);
  if (!lod) {
    addBox(p, [0.04, 0.38, 0.26], [-0.47, 1.27, -0.005], 0, C.linenDark, [3, 0, 2]);
    addBox(p, [0.08, 0.05, 0.31], [-0.585, 1.44, 0.16], 0, C.rope, [0, 0, -3]);
  }
  groundCenter(parts);
  return parts;
}

// ===========================================================================
// 5. dwarf_deep_lamp — 1.1 x 3.2 x 1.1 — iron lamp post with caged amber lantern
// ===========================================================================
function deepLamp(lod) {
  const p = new Part('dwarf_deep_lamp');
  const parts = [p];
  // stone foot + brass band + iron flange
  addBox(p, [0.64, 0.30, 0.74], [0, 0.15, 0], lod ? 0 : 0.035, C.stone);
  addBox(p, [0.68, 0.06, 0.78], [0, 0.28, 0], lod ? 0 : 0.015, C.brassDark);
  p.lathe({
    profile: lod ? [[0, 0.30], [0.24, 0.30], [0.15, 0.42], [0, 0.42]]
      : [[0, 0.30], [0.24, 0.30], [0.25, 0.36], [0.19, 0.42], [0.13, 0.46], [0, 0.46]],
    seg: lod ? 8 : 10, phase: 22.5, color: C.iron,
  });
  // fluted post
  p.lathe({
    profile: lod
      ? [[0, 0.44], [0.105, 0.44], [0.09, 1.20], [0.08, 2.36], [0, 2.36]]
      : [[0, 0.44], [0.105, 0.44], [0.10, 0.72], [0.095, 1.20], [0.09, 1.80], [0.082, 2.30], [0.11, 2.38], [0, 2.38]],
    seg: lod ? 8 : 12, phase: 15,
    color: ({ band }) => (lod ? (band === 0 ? C.tealDark : C.teal) : (band <= 1 ? C.tealDark : (band >= 5 ? C.tealLight : C.teal))),
  });
  // iron collar rings + brass collar
  for (const cy of [0.72, 1.52, 2.22]) {
    p.ring({ R: 0.103, seg: lod ? 8 : 12, at: [0, cy, 0], section: ringRect(0.022, 0.03), color: cy === 0.72 ? C.brass : C.ironLight });
  }
  // two orange paint bands
  for (const py of [1.04, 1.88]) {
    p.ring({ R: 0.104, seg: lod ? 8 : 12, at: [0, py, 0], section: ringRect(0.014, 0.075), color: C.orange });
  }
  // rivets on post
  if (!lod) {
    for (let k = 0; k < 6; k += 1) {
      const a = (k * 60 + 15) * DEG;
      p.ico({ r: 0.028, detail: 0, at: [Math.sin(a) * 0.098, 1.36, Math.cos(a) * 0.098], scale: [1, 1, 0.6], color: C.brassDark });
    }
  }
  // hanging tool ring on +X bracket
  pipe(p, [[0.07, 1.66, 0], [0.30, 1.70, 0], [0.48, 1.64, 0], [0.50, 1.55, 0]], [0.042, 0.04, 0.036, 0.03], lod ? 4 : 6, C.iron);
  p.ring({ R: 0.16, seg: lod ? 9 : 14, at: [0.49, 1.39, 0], rot: [90, 0, 0], section: ringRect(0.026, 0.028), color: C.ironLight });
  if (!lod) {
    p.ico({ r: 0.045, detail: 0, at: [0.16, 1.68, 0.0], scale: [1.3, 1, 1.3], color: C.rope });
    addBox(p, [0.05, 0.20, 0.05], [0.49, 1.39, 0], 0, C.brassDark);
  }
  // hook arm on -Z side with hanging small hook ring
  pipe(p, [[0, 1.94, -0.07], [0, 2.04, -0.36], [0, 1.96, -0.56], [0, 1.84, -0.58], [0, 1.78, -0.52]], [0.04, 0.038, 0.034, 0.03, 0.026], lod ? 4 : 6, C.iron);
  p.ring({ R: 0.085, seg: lod ? 7 : 10, at: [0, 1.68, -0.55], rot: [90, 0, 0], section: ringRect(0.02, 0.022), color: C.brassDark });
  pipe(p, [[0, 1.79, -0.54], [0, 1.76, -0.55]], [0.022, 0.02], 4, C.iron);
  // lantern head: brass collar, cage, emissive core, pyramidal cap
  p.lathe({
    profile: lod ? [[0, 2.36], [0.16, 2.36], [0.20, 2.46], [0.17, 2.54], [0, 2.54]]
      : [[0, 2.36], [0.14, 2.36], [0.19, 2.42], [0.21, 2.50], [0.18, 2.56], [0, 2.56]],
    seg: lod ? 8 : 10, phase: 22.5, color: C.brassDark,
  });
  // cage rings + 4 bars
  p.ring({ R: 0.20, seg: lod ? 8 : 10, at: [0, 2.56, 0], section: ringRect(0.026, 0.024), color: C.iron });
  p.ring({ R: 0.23, seg: lod ? 8 : 10, at: [0, 2.88, 0], section: ringRect(0.026, 0.024), color: C.iron });
  for (let k = 0; k < 4; k += 1) {
    const a = (k * 90 + 45) * DEG;
    const bx = Math.sin(a) * 0.205, bz = Math.cos(a) * 0.205;
    const tx = Math.sin(a) * 0.23, tz = Math.cos(a) * 0.23;
    rod(p, [bx, 2.54, bz], [tx, 2.90, tz], 0.024, 0.026, lod ? 4 : 5, C.ironLight);
  }
  // emissive amber core
  const corePivot = [0, 2.72, 0];
  const em = new Part('emissive_slot', corePivot);
  parts.push(em);
  em.lathe({
    profile: lod ? [[0, 2.58], [0.13, 2.62], [0.15, 2.72], [0.13, 2.82], [0, 2.86]]
      : [[0, 2.58], [0.12, 2.60], [0.155, 2.68], [0.155, 2.76], [0.12, 2.84], [0, 2.86]],
    seg: lod ? 6 : 8, phase: 22.5,
    color: ({ band, seg }) => (seg % 2 === 0 ? (band >= 2 ? C.emberHot : C.ember) : C.ember),
  });
  if (!lod) {
    p.ring({ R: 0.17, seg: 10, at: [0, 2.72, 0], section: ringRect(0.016, 0.018), color: C.iron });
  }
  // pyramidal brass cap + finial
  p.lathe({
    profile: lod ? [[0, 2.92], [0.27, 2.95], [0.31, 2.99], [0.12, 3.10], [0.05, 3.15], [0, 3.16]]
      : [[0, 2.92], [0.26, 2.93], [0.31, 2.97], [0.335, 3.03], [0.24, 3.09], [0.12, 3.14], [0.06, 3.17], [0, 3.18]],
    seg: lod ? 8 : 12, phase: 22.5,
    color: ({ band }) => (lod ? (band <= 1 ? C.brassDark : C.brass) : (band <= 2 ? C.brassDark : (band >= 5 ? C.brassLight : C.brass))),
  });
  p.ico({ r: 0.06, detail: 0, at: [0, 3.23, 0], scale: [1, 1.1, 1], color: C.brass });
  groundCenter(parts);
  return parts;
}

// ===========================================================================
// 6. dwarf_mining_stack — 2.0 x 2.0 x 1.3 — crates, barrel, tools, helmet
// ===========================================================================
function miningStack(lod) {
  const p = new Part('dwarf_mining_stack');
  const parts = [p];
  // ---- crate A (bottom) ----
  const ax = -0.42, ay = 0.36, az = 0.0, aw = 0.96, ah = 0.72, ad = 0.72;
  addBox(p, [aw, ah, ad], [ax, ay, az], lod ? 0 : 0.03, C.timber);
  if (!lod) {
    // plank seams on front/back + lid planks
    for (const sy of [-0.22, 0.0, 0.22]) {
      addBox(p, [aw * 0.94, 0.022, 0.02], [ax, ay + sy, az - ad / 2 - 0.008], 0, C.timberDark);
    }
    addBox(p, [aw * 0.94, 0.02, 0.022], [ax, ay + ah / 2 - 0.07, az], 0, C.timberDark);
  }
  // teal bands + brass corner plates
  for (const bx of [-0.30, 0.30]) {
    addBox(p, [0.085, ah + 0.03, ad + 0.035], [ax + bx, ay, az], lod ? 0 : 0.012, C.teal);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    addBox(p, [0.09, 0.09, 0.09], [ax + sx * (aw / 2 - 0.03), ay + ah / 2 - 0.045, az + sz * (ad / 2 - 0.03)], 0, C.brassDark);
  }
  if (!lod) {
    for (const bx of [-0.30, 0.30]) {
      p.ico({ r: 0.035, detail: 0, at: [ax + bx, ay + 0.18, az - ad / 2 - 0.03], scale: [1, 1, 0.6], color: C.brass });
      p.ico({ r: 0.035, detail: 0, at: [ax + bx, ay - 0.18, az - ad / 2 - 0.03], scale: [1, 1, 0.6], color: C.brass });
    }
  }
  // ---- crate B (top, rotated 4 deg) ----
  const bx0 = -0.40, by0 = 1.03, bz0 = 0.02, bw = 0.82, bh = 0.62, bd = 0.66;
  const crateB = new Part('crateB');
  addBox(crateB, [bw, bh, bd], [bx0, by0, bz0], lod ? 0 : 0.03, C.timberLight);
  for (const bx of [-0.25, 0.25]) {
    addBox(crateB, [0.075, bh + 0.03, bd + 0.035], [bx0 + bx, by0, bz0], lod ? 0 : 0.012, C.brassDark);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    addBox(crateB, [0.08, 0.08, 0.08], [bx0 + sx * (bw / 2 - 0.025), by0 + bh / 2 - 0.04, bz0 + sz * (bd / 2 - 0.025)], 0, C.teal);
  }
  if (!lod) {
    for (const sy of [-0.16, 0.16]) {
      addBox(crateB, [bw * 0.92, 0.02, 0.02], [bx0, by0 + sy, bz0 - bd / 2 - 0.006], 0, C.timberDark);
    }
    for (const bx of [-0.25, 0.25]) {
      p.ico({ r: 0.03, detail: 0, at: [bx0 + bx, by0 + 0.12, bz0 - bd / 2 - 0.03], scale: [1, 1, 0.6], color: C.brass });
    }
  }
  warpPart(crateB, { rot: [0, 0, 4], pivot: [bx0, 0.72, bz0] });
  mergePart(p, crateB);
  // ---- small banded barrel at base right ----
  const rx = 0.66, rz = 0.10;
  p.lathe({
    profile: lod ? [[0, 0], [0.24, 0], [0.29, 0.18], [0.29, 0.54], [0.24, 0.72], [0, 0.72]]
      : [[0, 0], [0.23, 0], [0.27, 0.03], [0.295, 0.20], [0.30, 0.36], [0.295, 0.52], [0.27, 0.69], [0.23, 0.72], [0, 0.72]],
    seg: lod ? 9 : 14, phase: 10, at: [rx, 0, rz],
    color: ({ band, n }) => (n[1] > 0.6 ? C.timberPale : (lod ? (band <= 1 || band >= 3 ? C.timberDark : C.timber) : (band <= 1 || band >= 6 ? C.timberDark : C.timberLight))),
  });
  for (const [hy, hr] of [[0.12, 0.285], [0.36, 0.302], [0.60, 0.285]]) {
    p.ring({ R: hr, seg: lod ? 9 : 14, at: [rx, hy, rz], section: ringRect(0.02, 0.03), color: hy === 0.36 ? C.brass : C.iron });
  }
  if (!lod) {
    for (const [dx, dz] of [[0.0, -0.29], [0.0, 0.29]]) p.ico({ r: 0.035, detail: 0, at: [rx + 0.14, 0.55, rz + dz], scale: [1, 1, 0.6], color: C.brassDark });
  }
  // ---- pickaxe leaning against crates ----
  p.tube({
    points: [[0.58, 0.04, -0.48], [0.32, 0.94, -0.36], [0.06, 1.84, -0.24]],
    radii: [0.046, 0.042, 0.036], seg: lod ? 4 : 6, phase: 45, color: C.timberLight,
  });
  p.tube({
    points: [[-0.22, 1.78, -0.27], [0.05, 1.85, -0.245], [0.34, 1.88, -0.21]],
    radii: [0.022, 0.062, 0.022], seg: lod ? 4 : 5, phase: 45, color: C.ironLight,
  });
  if (!lod) {
    p.ring({ R: 0.052, seg: 7, at: [0.058, 1.82, -0.245], rot: [0, 0, 80], section: ringRect(0.018, 0.022), color: C.brassDark });
  }
  // ---- shovel leaning on the back-left ----
  p.tube({
    points: [[-0.76, 0.24, 0.62], [-0.62, 0.72, 0.52], [-0.48, 1.24, 0.40]],
    radii: [0.038, 0.035, 0.032], seg: lod ? 4 : 6, phase: 45, color: C.timberPale,
  });
  const blade = new Part('blade');
  blade.extrude({
    poly: [[-0.11, 0], [0.11, 0], [0.14, 0.20], [0.07, 0.29], [0, 0.31], [-0.07, 0.29], [-0.14, 0.20]],
    depth: 0.035, bevel: lod ? 0 : 0.012, color: ({ n }) => (n[2] < -0.3 ? C.ironLight : C.iron),
  });
  warpPart(blade, { rot: [-68, 0, 14], at: [-0.80, 0.02, 0.64] });
  mergePart(p, blade);
  // ---- rope coil on the ground front-left ----
  const ropeXs = lod ? [-0.70, -0.68] : [-0.72, -0.70, -0.68, -0.67];
  for (let k = 0; k < ropeXs.length; k += 1) {
    p.ring({ R: 0.185 - k * 0.008, seg: lod ? 9 : 13, at: [ropeXs[k], 0.04 + k * 0.045, -0.47], section: ringRect(0.045, 0.024), color: k % 2 ? C.rope : C.timberPale });
  }
  if (!lod) {
    // loose rope tail
    p.tube({ points: [[-0.56, 0.04, -0.38], [-0.44, 0.05, -0.48], [-0.36, 0.04, -0.58]], radii: 0.032, seg: 4, phase: 45, color: C.rope });
  }
  // ---- lantern hanging on crate B corner ----
  const lx = 0.04, lz = -0.50;
  pipe(p, [[-0.04, 1.26, -0.33], [0.04, 1.34, -0.42], [lx, 1.30, lz], [lx, 1.22, lz]], [0.03, 0.028, 0.025, 0.02], lod ? 4 : 5, C.iron);
  p.lathe({ profile: [[0, 1.03], [0.10, 1.03], [0.11, 1.06], [0.10, 1.07], [0, 1.07]], seg: lod ? 6 : 8, color: C.iron });
  addBox(p, [0.14, 0.15, 0.14], [lx, 1.13, lz], lod ? 0 : 0.015, C.brassDark);
  addBox(p, [0.09, 0.11, 0.11], [lx, 1.13, lz - 0.02], 0, C.ember);
  addBox(p, [0.155, 0.08, 0.12], [lx, 1.13, lz - 0.07], 0, C.iron);
  p.lathe({ profile: [[0, 1.19], [0.10, 1.20], [0.12, 1.22], [0.05, 1.28], [0, 1.29]], seg: lod ? 6 : 8, color: C.brassDark });
  p.ring({ R: 0.045, seg: lod ? 5 : 7, at: [lx, 1.33, lz], rot: [90, 0, 0], section: ringRect(0.016, 0.018), color: C.iron });
  // ---- iron mining helmet with lamp resting on top of crate B ----
  const hx = -0.46, hy = 1.345, hz = 0.03;
  p.lathe({
    profile: lod ? [[0, 0], [0.19, 0], [0.18, 0.14], [0.11, 0.24], [0, 0.27]]
      : [[0, 0], [0.17, 0], [0.20, 0.03], [0.205, 0.10], [0.185, 0.18], [0.12, 0.25], [0, 0.28]],
    seg: lod ? 8 : 12, phase: 10, at: [hx, hy, hz],
    color: ({ band }) => (lod ? (band === 0 ? C.tealDark : C.tealLight) : (band <= 1 ? C.tealDark : (band >= 3 ? C.tealLight : C.teal))),
  });
  p.ring({ R: 0.20, seg: lod ? 8 : 12, at: [hx, hy + 0.03, hz], section: [[-0.045, -0.02], [0.05, -0.02], [0.05, 0.02], [-0.045, 0.02]], color: C.tealDark });
  // ridge crest on helmet
  addBox(p, [0.035, 0.05, 0.34], [hx, hy + 0.245, hz], 0, C.brassDark);
  // lamp cylinder + amber lens on front
  p.lathe({
    profile: [[0, -0.06], [0.062, -0.06], [0.072, -0.02], [0.072, 0.04], [0, 0.04]],
    seg: lod ? 6 : 9, at: [hx, hy + 0.13, hz - 0.20], rot: [90, 0, 0], color: C.brassDark,
  });
  p.ico({ r: 0.055, detail: 0, at: [hx, hy + 0.13, hz - 0.265], scale: [1, 1, 0.5], color: C.emberHot });
  if (!lod) {
    addBox(p, [0.10, 0.035, 0.09], [hx, hy + 0.20, hz - 0.19], 0, C.brass);
    p.ico({ r: 0.03, detail: 0, at: [hx, hy + 0.10, hz - 0.27], scale: [1, 1, 0.5], color: C.linenLight });
  }
  groundCenter(parts);
  return parts;
}

// ===========================================================================
// definitions + build
// ===========================================================================
const DEFS = [
  { name: 'dwarf_mine_winch', solid: true, parts: mineWinch, meta: {
    wave: 2, lane: 'W2-D', theme: 'mining_camp', tags: ['race', 'dwarf', 'mining_camp'],
    aether_use: 'A stout timber A-frame mine winch with a rope-wrapped drum, ratchet pawl, crank handle and pulley bucket.',
  } },
  { name: 'dwarf_ore_cart', solid: true, parts: oreCart, meta: {
    wave: 2, lane: 'W2-D', theme: 'mining_camp', tags: ['race', 'dwarf', 'mining_camp'],
    aether_use: 'A loaded V-sided teal ore cart with brass bands, four spoked wheels on rail sleepers, lamp box and storm-cyan crystals.',
  } },
  { name: 'dwarf_rune_anvil', solid: true, parts: runeAnvil, meta: {
    wave: 2, lane: 'W2-D', theme: 'mining_camp', tags: ['race', 'dwarf', 'mining_camp'],
    emissive_slot: true,
    aether_use: 'A massive riveted rune anvil on a stone stand with orange-hot rune inlay, resting hammer, tongs and a glowing ember coal box.',
  } },
  { name: 'dwarf_brew_vat', solid: true, parts: brewVat, meta: {
    wave: 2, lane: 'W2-D', theme: 'mining_camp', tags: ['race', 'dwarf', 'mining_camp'],
    aether_use: 'A riveted copper brew vat on iron legs with domed lid, brass valve wheel, gauge, bent pipe run, front tap and drip-tray mug.',
  } },
  { name: 'dwarf_deep_lamp', solid: true, parts: deepLamp, meta: {
    wave: 2, lane: 'W2-D', theme: 'mining_camp', tags: ['race', 'dwarf', 'mining_camp'],
    emissive_slot: true,
    aether_use: 'A tall riveted iron lamp post on a stone foot with a caged amber lantern head, hanging tool ring and orange paint bands.',
  } },
  { name: 'dwarf_mining_stack', solid: true, parts: miningStack, meta: {
    wave: 2, lane: 'W2-D', theme: 'mining_camp', tags: ['race', 'dwarf', 'mining_camp'],
    aether_use: 'A mining supply stack of two banded crates, a small barrel, leaning pickaxe and shovel, rope coil, lantern and a lamp helmet.',
  } },
];

for (const def of DEFS) buildAsset(def);
