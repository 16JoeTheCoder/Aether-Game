// build_wave2_human.mjs — Wave 2 / Lane W2-C / race_human (7 floor props, human haven)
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
const FOLDER = 'race_human';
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
// palette — human_haven (all sRGB, saturation <= 0.62)
// ---------------------------------------------------------------------------
const C = {
  timber: '#6B4A32', timberDark: '#4E3727', timberLight: '#8A6547', timberPale: '#A98A68',
  stone: '#8A8172', stoneDark: '#6E675B', stoneLight: '#A39A8A',
  brass: '#B08748', brassDark: '#8C6A3A', brassLight: '#C29A58',
  linen: '#D9C9A8', linenDark: '#BFAE8C', linenLight: '#E6D8BC',
  teal: '#395463', tealDark: '#2C424E', tealLight: '#577383',
  iron: '#36424A', ironLight: '#4A5862',
  orange: '#D9855A', ember: '#E8A45C',
  moss: '#5D744A', mossDark: '#495C3A', mossLight: '#72885B',
  rope: '#9A8764', water: '#2F4654', waterLight: '#56707C',
  earth: '#6A5846', wax: '#B45A4A', paper1: '#E3D5B8', paper2: '#D6C5A3', paper3: '#CDBB98',
  ink: '#564F47',
};

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------
const ringRect = (dr, dy) => [[-dr, -dy], [dr, -dy], [dr, dy], [-dr, dy]];
const addBox = (p, size, at, bevel, color, rot = [0, 0, 0], scale = [1, 1, 1]) => p.box({ size, at, bevel, color, rot, scale });
const rod = (p, a, b, r0, r1, seg, color) => p.tube({ points: [a, b], radii: [r0, r1], seg, phase: 45, color });
const pipe = (p, pts, r, seg, color) => p.tube({ points: pts, radii: Array.isArray(r) ? r : pts.map(() => r), seg, phase: 45, color });
const cyl = (p, R, h, seg, at, color, rot = [0, 0, 0]) => p.lathe({ profile: [[0, 0], [R, 0], [R, h], [0, h]], seg, at, rot, color });

function xfP(p, { rot = [0, 0, 0], pivot = [0, 0, 0] }) {
  let [x, y, z] = [p[0] - pivot[0], p[1] - pivot[1], p[2] - pivot[2]];
  const [rx, ry, rz] = rot.map((d) => d * DEG);
  [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
  [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)];
  [x, z] = [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)];
  return [x + pivot[0], y + pivot[1], z + pivot[2]];
}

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

/** Ground min_y to 0 and centre X/Z for a whole parts list. */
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

const starPoly = (ro, ri, n = 5) => Array.from({ length: n * 2 }, (_, i) => {
  const a = (i / (n * 2)) * Math.PI * 2 + Math.PI / 2;
  const r = i % 2 === 0 ? ro : ri;
  return [Math.cos(a) * r, Math.sin(a) * r];
});

// ===========================================================================
// 1. human_bell_frame — 2.6 x 3.6 x 1.6 — timber bell frame with bronze bell
// ===========================================================================
function bellFrame(lod) {
  const p = new Part('human_bell_frame');
  const parts = [p];
  const segRope = lod ? 4 : 6;
  for (const x of [-0.95, 0.95]) {
    // sill beam along Z + stone footings at both ends
    addBox(p, [0.20, 0.16, 1.56], [x, 0.36, 0], lod ? 0 : 0.025, C.timberDark);
    for (const z of [-0.58, 0.58]) {
      p.ico({ r: 1, detail: 0, at: [x, 0.17, z], scale: [0.26, 0.17, 0.24], rot: [0, z > 0 ? 18 : -14, 0], color: C.stone });
    }
    // post
    addBox(p, [0.20, 2.68, 0.20], [x, 1.78, 0], lod ? 0 : 0.03, C.timber);
    // brass collar band near base + small iron straps
    addBox(p, [0.235, 0.075, 0.235], [x, 0.64, 0], 0, C.brass);
    if (!lod) {
      addBox(p, [0.215, 0.05, 0.215], [x, 2.36, 0], 0, C.iron);
      p.ico({ r: 0.03, detail: 0, at: [x + (x > 0 ? 0.115 : -0.115), 0.64, 0], scale: [0.5, 1, 1], color: C.brassDark });
    }
    // knee braces post -> crossbeam (front/back pair skipping for LOD1)
    const bx = x * 0.42;
    const brSeg = lod ? 4 : 5;
    pipe(p, [[x, 2.42, 0], [x * 0.92, 2.72, 0], [bx, 3.12, 0]], [0.06, 0.056, 0.05], brSeg, C.timberLight);
    if (!lod) {
      pipe(p, [[x, 2.55, -0.09], [x * 0.94, 2.80, -0.07], [bx, 3.13, -0.05]], [0.045, 0.043, 0.04], 4, C.timberPale);
      p.ico({ r: 0.055, detail: 0, at: [x, 2.42, 0], scale: [1, 1, 1.1], color: C.rope });
    }
  }
  // crossbeam
  addBox(p, [2.6, 0.26, 0.24], [0, 3.27, 0], lod ? 0 : 0.03, C.timber);
  // orange painted band wrapped around beam (right side)
  addBox(p, [0.20, 0.275, 0.255], [0.56, 3.27, 0], 0, C.orange);
  if (!lod) addBox(p, [0.06, 0.28, 0.26], [-0.98, 3.27, 0], 0, C.brassDark);
  // top cap / ridge finial blocks
  addBox(p, [0.56, 0.10, 0.32], [0, 3.46, 0], lod ? 0 : 0.02, C.timberDark);
  p.ico({ r: 0.12, detail: 0, at: [0, 3.53, 0], scale: [1.6, 0.55, 1.0], color: C.brass });
  if (!lod) {
    for (const x of [-1.17, 1.17]) {
      addBox(p, [0.09, 0.31, 0.27], [x, 3.27, 0], 0, C.brassDark);
    }
    // peg ends
    for (const z of [-0.16, 0.16]) {
      addBox(p, [2.3, 0.06, 0.06], [0, 3.14, z], 0, C.timberDark);
    }
  }
  // Hanging bell: brass yoke plates + pin
  for (const x of [-0.17, 0.17]) {
    addBox(p, [0.07, 0.62, 0.16], [x, 2.82, 0], 0, C.brass);
  }
  addBox(p, [0.42, 0.08, 0.18], [0, 3.12, 0], 0, C.brassDark);
  rod(p, [-0.24, 2.60, 0], [0.24, 2.60, 0], 0.05, 0.05, lod ? 5 : 7, C.iron);
  // bronze bell body
  const bellProfile = lod
    ? [[0, 1.95], [0.36, 1.95], [0.45, 1.85], [0.35, 2.04], [0.27, 2.26], [0.15, 2.48], [0.11, 2.55], [0, 2.56]]
    : [[0, 1.95], [0.28, 1.95], [0.41, 1.86], [0.46, 1.83], [0.44, 1.92], [0.37, 2.04], [0.31, 2.20], [0.26, 2.34], [0.19, 2.46], [0.12, 2.54], [0, 2.57]];
  p.lathe({
    profile: bellProfile, seg: lod ? 9 : 14, phase: 10,
    color: ({ band, n }) => {
      if (n[1] < -0.5) return C.brassDark;
      if (lod) return band >= 4 ? C.brassLight : C.brass;
      if (band <= 2) return C.brassDark;
      if (band <= 5) return C.brass;
      if (band <= 7) return C.brassLight;
      return C.brass;
    },
  });
  // clapper rod + ball
  rod(p, [0, 2.10, 0], [0, 1.82, 0], 0.035, 0.03, lod ? 4 : 5, C.iron);
  p.ico({ r: 0.085, detail: lod ? 0 : 1, at: [0, 1.77, 0], color: C.ironLight });
  // knotted pull rope + brass ring
  const ropePts = [[0, 1.73, 0], [0.02, 1.38, 0.02], [0.055, 0.98, 0.035], [0.05, 0.66, 0.02], [0.04, 0.56, 0.01]];
  p.tube({ points: ropePts, radii: [0.042, 0.04, 0.038, 0.036, 0.032], seg: segRope, phase: 45, color: C.rope });
  p.ico({ r: 0.068, detail: 0, at: [0.02, 1.38, 0.02], scale: [1, 1.1, 1], color: C.rope });
  p.ico({ r: 0.075, detail: 0, at: [0.055, 0.98, 0.035], scale: [1.05, 1.15, 1], color: C.timberPale });
  p.ring({ R: 0.10, seg: lod ? 8 : 12, at: [0.04, 0.47, 0.01], rot: [90, 0, 0], section: ringRect(0.03, 0.032), color: C.brass });
  if (!lod) {
    // extra knot tails
    p.ico({ r: 0.05, detail: 0, at: [0.06, 0.93, -0.02], scale: [1, 1.2, 0.9], color: C.rope });
    p.ico({ r: 0.045, detail: 0, at: [0.03, 0.70, 0.05], scale: [1, 1.1, 0.9], color: C.rope });
  }
  groundCenter(parts);
  return parts;
}

// ===========================================================================
// 2. human_market_sign — 1.6 x 2.6 x 0.8 — pictogram sign post (apple)
// ===========================================================================
function marketSign(lod) {
  const p = new Part('human_market_sign');
  const parts = [p];
  const px = -0.50;
  // iron crossed feet + base bracket
  addBox(p, [0.12, 0.08, 0.78], [px, 0.07, 0], lod ? 0 : 0.015, C.iron);
  addBox(p, [0.78, 0.08, 0.12], [px - 0.06, 0.07, 0], lod ? 0 : 0.015, C.iron);
  addBox(p, [0.32, 0.16, 0.32], [px, 0.17, 0], lod ? 0 : 0.02, C.ironLight);
  // stone weight on left foot
  p.ico({ r: 1, detail: lod ? 0 : 1, at: [px - 0.28, 0.13, -0.14], scale: [0.21, 0.13, 0.17], rot: [0, 14, 0], color: C.stone });
  // post
  addBox(p, [0.16, 2.30, 0.16], [px, 1.28, 0], lod ? 0 : 0.028, C.timber);
  addBox(p, [0.19, 0.07, 0.19], [px, 0.56, 0], 0, C.brass);
  // post cap
  addBox(p, [0.22, 0.055, 0.22], [px, 2.46, 0], lod ? 0 : 0.012, C.timberDark);
  p.ico({ r: 0.10, detail: 0, at: [px, 2.55, 0], scale: [1, 0.9, 1], color: C.brass });
  // curled iron bracket arms (front plane z = -0.02)
  const armSeg = lod ? 5 : 7;
  pipe(p, [[px + 0.05, 2.24, -0.02], [px + 0.35, 2.42, -0.02], [0.36, 2.38, -0.02], [0.55, 2.20, -0.02], [0.50, 2.02, -0.02], [0.39, 2.06, -0.02]], [0.045, 0.042, 0.04, 0.038, 0.034, 0.03], armSeg, C.iron);
  pipe(p, [[px + 0.05, 1.30, -0.02], [-0.12, 1.24, -0.02], [0.10, 1.28, -0.02], [0.24, 1.42, -0.02]], [0.04, 0.038, 0.036, 0.032], lod ? 4 : 5, C.iron);
  if (!lod) {
    // curl highlights and brass bolts
    p.ico({ r: 0.05, detail: 0, at: [px + 0.12, 2.30, -0.02], scale: [1, 1, 0.7], color: C.brassDark });
    p.ico({ r: 0.05, detail: 0, at: [px + 0.12, 1.26, -0.02], scale: [1, 1, 0.7], color: C.brassDark });
  }
  // two iron hanger rods from bracket to board
  for (const hx of [0.02, 0.44]) {
    rod(p, [hx, 2.30, -0.02], [hx, 2.16, -0.05], 0.022, 0.022, lod ? 4 : 5, C.ironLight);
  }
  // oval wooden sign board, axis Z, centre (0.22, 1.70, -0.055)
  const bx = 0.22, by = 1.70, bz = -0.055;
  p.lathe({
    profile: lod
      ? [[0, -0.045], [0.44, -0.045], [0.44, 0.045], [0, 0.045]]
      : [[0, -0.05], [0.42, -0.05], [0.46, -0.022], [0.46, 0.022], [0.42, 0.05], [0, 0.05]],
    seg: lod ? 10 : 16, phase: 0, at: [bx, by, bz], rot: [90, 0, 0], scale: [0.93, 1, 1.06],
    color: ({ n, band }) => {
      if (lod) return n[1] < -0.5 ? C.linen : (n[1] > 0.5 ? C.timber : C.timberLight);
      if (n[1] < -0.5) return band <= 0 ? C.linen : C.linen;
      if (n[1] > 0.5) return C.timber;
      return C.timberLight;
    },
  });
  // raised border ring (brass)
  p.ring({
    R: 0.40, seg: lod ? 10 : 16, at: [bx, by, bz - 0.062], rot: [90, 0, 0], scale: [0.93, 1, 1.06],
    section: ringRect(0.025, 0.02), color: C.brass,
  });
  // painted apple pictogram on front (-Z)
  const fz = bz - 0.058;
  p.ico({ r: 0.155, detail: lod ? 0 : 1, at: [bx, by - 0.03, fz - 0.02], scale: [1.02, 0.94, 0.28], color: C.orange });
  addBox(p, [0.105, 0.05, 0.025], [bx + 0.085, by + 0.13, fz - 0.02], 0, C.moss, [0, 0, 32]);
  addBox(p, [0.028, 0.085, 0.025], [bx - 0.005, by + 0.145, fz - 0.02], 0, C.timberDark, [0, 0, -10]);
  if (!lod) {
    addBox(p, [0.05, 0.05, 0.03], [bx - 0.055, by + 0.085, fz - 0.02], 0, C.linen, [0, 0, 12]);
    // tiny flourishes (no letters)
    for (const sx of [-1, 1]) {
      addBox(p, [0.07, 0.018, 0.018], [bx + sx * 0.21, by - 0.25, fz - 0.005], 0, C.timber, [0, 0, sx * 20]);
    }
  }
  // two hanging charms on strings
  const charmSeg = lod ? 4 : 5;
  // mug charm (left)
  rod(p, [-0.06, 1.26, bz], [-0.06, 1.05, bz - 0.01], 0.014, 0.014, charmSeg, C.rope);
  addBox(p, [0.10, 0.13, 0.085], [-0.06, 0.97, bz - 0.01], 0, C.brass);
  p.ring({ R: 0.045, seg: lod ? 5 : 8, at: [0.02, 0.97, bz - 0.01], rot: [0, 0, 90], section: ringRect(0.018, 0.02), color: C.brass });
  if (!lod) addBox(p, [0.11, 0.025, 0.095], [-0.06, 1.04, bz - 0.01], 0, C.linen);
  // fish charm (right)
  const fish = new Part('fish');
  fish.extrude({
    poly: [[-0.11, 0], [-0.03, 0.06], [0.07, 0.045], [0.13, 0.075], [0.11, 0], [0.13, -0.075], [0.07, -0.045], [-0.03, -0.06]],
    depth: 0.035, bevel: 0, color: C.brassLight,
  });
  warpPart(fish, { rot: [0, 0, -18], at: [0.50, 0.95, bz - 0.01] });
  mergePart(p, fish);
  rod(p, [0.51, 1.24, bz], [0.50, 1.02, bz - 0.01], 0.014, 0.014, charmSeg, C.rope);
  if (!lod) p.ico({ r: 0.022, detail: 0, at: [0.535, 0.955, bz - 0.03], scale: [1, 1, 0.5], color: C.ink });
  groundCenter(parts);
  return parts;
}

// ===========================================================================
// 3. human_ale_rack — 1.8 x 1.8 x 1.0 — two casks on pegs, mugs + pitcher shelf
// ===========================================================================
function aleRack(lod) {
  const p = new Part('human_ale_rack');
  const parts = [p];
  // posts + stone feet
  for (const x of [-0.72, 0.72]) {
    addBox(p, [0.17, 1.52, 0.17], [x, 0.97, 0], lod ? 0 : 0.028, C.timber);
    addBox(p, [0.36, 0.22, 0.72], [x, 0.11, 0], lod ? 0 : 0.025, C.stone);
    addBox(p, [0.21, 0.07, 0.21], [x, 0.56, 0], 0, C.brass);
    if (!lod) p.ico({ r: 0.05, detail: 0, at: [x, 1.40, 0], scale: [1.3, 1, 1.3], color: C.rope });
  }
  // top beam + lower stretcher
  addBox(p, [1.80, 0.14, 0.20], [0, 1.72, 0], lod ? 0 : 0.028, C.timberDark);
  addBox(p, [1.54, 0.10, 0.12], [0, 0.36, 0], 0, C.timberDark);
  // cask support cross rails + pegs
  for (const x of [-0.72, 0.72]) {
    addBox(p, [0.13, 0.10, 0.84], [x, 1.04, 0], lod ? 0 : 0.018, C.timberDark);
    for (const z of [-0.40, 0.40]) addBox(p, [0.08, 0.08, 0.10], [x, 1.06, z], 0, C.timberLight);
  }
  for (const z of [-0.25, 0.25]) {
    addBox(p, [0.96, 0.075, 0.11], [0.0, 1.025, z], 0, C.timber);
  }
  // two horizontal casks (axis X)
  const caskXs = [-0.20, 0.20];
  for (const z of [-0.25, 0.25]) {
    const cy = 1.31;
    p.lathe({
      profile: lod
        ? [[0, -0.32], [0.19, -0.32], [0.23, -0.14], [0.24, 0], [0.23, 0.14], [0.19, 0.32], [0, 0.32]]
        : [[0, -0.34], [0.17, -0.34], [0.20, -0.31], [0.225, -0.16], [0.24, 0], [0.225, 0.16], [0.20, 0.31], [0.17, 0.34], [0, 0.34]],
      seg: lod ? 9 : 14, phase: 10, at: [0.02, cy, z], rot: [0, 0, 90],
      color: ({ band, n }) => {
        if (n[1] > 0.6 || n[1] < -0.6) return band === (lod ? 0 : -1) || band === (lod ? 5 : 7) ? C.timberPale : C.timberLight;
        if (lod) return band <= 1 ? C.timber : C.timberLight;
        return band <= 2 ? C.timber : (band >= 5 ? C.timberDark : C.timberLight);
      },
    });
    for (const dx of caskXs) {
      p.ring({
        R: 0.238, seg: lod ? 9 : 14, at: [0.02 + dx, cy, z], rot: [0, 0, 90],
        section: ringRect(0.022, 0.028), color: C.brass,
      });
    }
    // rope strap around cask
    p.ring({ R: 0.248, seg: lod ? 8 : 12, at: [0.02, cy, z], rot: [0, 0, 90], section: ringRect(0.026, 0.032), color: C.rope });
  }
  // brass tap on front cask
  const tapZ = -0.25 - 0.235;
  rod(p, [0.16, 1.27, tapZ + 0.05], [0.16, 1.27, tapZ - 0.06], 0.04, 0.032, lod ? 5 : 7, C.brass);
  rod(p, [0.16, 1.27, tapZ - 0.05], [0.16, 1.16, tapZ - 0.06], 0.028, 0.024, lod ? 4 : 6, C.brassLight);
  addBox(p, [0.05, 0.11, 0.05], [0.16, 1.34, tapZ - 0.02], 0, C.brassDark);
  if (!lod) addBox(p, [0.13, 0.03, 0.035], [0.16, 1.40, tapZ - 0.02], 0, C.brass);
  // lower shelf plank
  addBox(p, [1.72, 0.075, 0.58], [0, 0.60, -0.02], lod ? 0 : 0.022, C.timberLight);
  // 4 chunky mugs + pitcher on shelf (base y = 0.638)
  const mugXs = [-0.56, -0.29, -0.02, 0.24];
  const mugCols = [C.teal, C.linen, C.timberPale, C.brassLight];
  mugXs.forEach((mx, i) => {
    const mz = -0.12 + (i % 2) * 0.05;
    p.lathe({
      profile: lod
        ? [[0, 0], [0.08, 0], [0.09, 0.16], [0, 0.16]]
        : [[0, 0], [0.075, 0], [0.088, 0.04], [0.085, 0.14], [0.093, 0.17], [0, 0.17]],
      seg: lod ? 6 : 9, phase: 12, at: [mx, 0.638, mz],
      color: ({ band, n }) => (n[1] > 0.5 ? C.linenLight : (lod ? mugCols[i] : (band === 1 ? C.linenLight : mugCols[i]))),
    });
    p.ring({ R: 0.055, seg: lod ? 5 : 7, at: [mx + 0.10, 0.72, mz], rot: [90, 0, 0], section: ringRect(0.018, 0.02), color: mugCols[i] });
  });
  // pitcher
  p.lathe({
    profile: lod
      ? [[0, 0], [0.11, 0], [0.13, 0.10], [0.10, 0.28], [0.115, 0.33], [0, 0.33]]
      : [[0, 0], [0.10, 0], [0.14, 0.07], [0.135, 0.20], [0.105, 0.29], [0.12, 0.33], [0.10, 0.35], [0.085, 0.33], [0, 0.33]],
    seg: lod ? 7 : 11, phase: 12, at: [0.54, 0.638, 0.06],
    color: ({ band }) => (lod ? C.linen : (band <= 1 ? C.linenDark : band >= 5 ? C.linen : C.linenLight)),
  });
  p.ring({ R: 0.09, seg: lod ? 6 : 9, at: [0.665, 0.81, 0.06], rot: [90, 0, 0], section: ringRect(0.022, 0.024), color: C.linenDark });
  if (!lod) {
    addBox(p, [0.10, 0.035, 0.07], [0.455, 0.965, 0.06], 0, C.linen, [0, 0, -20]);
  }
  // linen cloth draped over the top beam left end
  addBox(p, [0.34, 0.035, 0.25], [-0.70, 1.805, 0.00], 0, C.linen, [0, 0, 2]);
  addBox(p, [0.32, 0.46, 0.04], [-0.70, 1.585, -0.135], 0, C.linen, [4, 0, -2]);
  addBox(p, [0.30, 0.28, 0.04], [-0.70, 1.675, 0.135], 0, C.linenDark, [-3, 0, 2]);
  if (!lod) {
    addBox(p, [0.05, 0.40, 0.045], [-0.86, 1.56, -0.132], 0, C.linenDark, [4, 0, -6]);
    addBox(p, [0.30, 0.035, 0.20], [-0.86, 1.07, -0.10], 0, C.linen, [0, 0, -8]);
  }
  groundCenter(parts);
  return parts;
}

// ===========================================================================
// 4. human_town_noticeboard — 2.0 x 2.2 x 0.7 — roofed noticeboard with notices
// ===========================================================================
function noticeBoard(lod) {
  const p = new Part('human_town_noticeboard');
  const parts = [p];
  // posts + stone bases
  for (const x of [-0.72, 0.72]) {
    addBox(p, [0.15, 1.82, 0.15], [x, 1.05, 0], lod ? 0.02 : 0.025, C.timber);
    addBox(p, [0.36, 0.20, 0.42], [x, 0.10, 0.0], lod ? 0 : 0.025, C.stone);
    if (!lod) addBox(p, [0.20, 0.06, 0.20], [x, 0.42, 0], 0, C.brassDark);
  }
  // plank board (3 planks)
  if (!lod) {
    for (const [bx, col] of [[-0.51, C.timberLight], [0, C.timber], [0.51, C.timberLight]]) {
      addBox(p, [0.505, 0.98, 0.085], [bx, 1.14, -0.055], 0.018, col);
    }
  } else {
    addBox(p, [1.56, 0.98, 0.085], [0, 1.14, -0.055], 0.016, C.timber);
  }
  // frame rails
  addBox(p, [1.70, 0.09, 0.12], [0, 1.66, -0.06], lod ? 0.016 : 0.018, C.timberDark);
  addBox(p, [1.70, 0.09, 0.12], [0, 0.62, -0.06], lod ? 0.016 : 0.018, C.timberDark);
  // roof gable (ridge along X at y = 2.00)
  const slopeAng = 36;
  if (!lod) {
    for (const side of [-1, 1]) {
      for (let col = 0; col < 4; col += 1) {
        const cx = -0.75 + col * 0.50;
        for (let row = 0; row < 2; row += 1) {
          const along = 0.09 + row * 0.185;
          const zc = side * (Math.cos(slopeAng * DEG) * along);
          const yc = 1.995 - Math.sin(slopeAng * DEG) * along;
          addBox(p, [0.505, 0.05, 0.20], [cx, yc, zc], 0, (col + row) % 3 === 0 ? C.timberDark : ((col + row) % 3 === 1 ? C.timber : C.timberLight), [side * slopeAng, 0, 0]);
        }
      }
    }
  } else {
    for (const side of [-1, 1]) {
      addBox(p, [2.0, 0.06, 0.42], [0, 1.86, side * 0.18], 0.016, side > 0 ? C.timber : C.timberDark, [side * slopeAng, 0, 0]);
      addBox(p, [0.98, 0.055, 0.20], [-0.50, 1.795, side * 0.10], 0, C.timberLight, [side * slopeAng, 0, 0]);
    }
  }
  addBox(p, [2.04, 0.075, 0.13], [0, 2.00, 0], lod ? 0.014 : 0.015, C.timberDark);
  if (!lod) {
    // rafters under gable ends + ridge finial
    for (const side of [-1, 1]) {
      addBox(p, [0.055, 0.05, 0.42], [0.855, 1.865, side * 0.165], 0, C.timberDark, [side * slopeAng, 0, 0]);
    }
  }
  p.ico({ r: 0.07, detail: 0, at: [0, 2.08, 0], scale: [1.4, 0.8, 1], color: C.brass });
  // gable king post
  addBox(p, [0.10, 0.40, 0.09], [0, 1.85, 0], 0, C.timberDark);
  // 5 pinned notices on the front face (z = -0.105)
  const fz = -0.108;
  const notices = [
    { x: -0.52, y: 1.34, w: 0.24, h: 0.32, rot: 5, col: C.paper1, pin: true, seal: true, curl: false, bars: 3 },
    { x: -0.21, y: 1.40, w: 0.25, h: 0.30, rot: -3, col: C.paper2, pin: true, seal: false, curl: true, bars: 2 },
    { x: 0.11, y: 1.31, w: 0.23, h: 0.33, rot: 6, col: C.paper3, pin: true, seal: true, curl: false, bars: 3 },
    { x: 0.45, y: 1.37, w: 0.24, h: 0.31, rot: -5, col: C.paper1, pin: true, seal: false, curl: true, bars: 2 },
    { x: 0.20, y: 0.86, w: 0.32, h: 0.22, rot: 3, col: C.paper2, pin: true, seal: true, curl: false, bars: 2 },
  ];
  notices.forEach((nt, i) => {
    const th = lod ? 0.02 : 0.016;
    addBox(p, [nt.w, nt.h, th], [nt.x, nt.y, fz], 0, nt.col, [0, 0, nt.rot]);
    if (!lod) {
      const cr = Math.cos(nt.rot * DEG), sr = Math.sin(nt.rot * DEG);
      const R = (lx, ly) => [nt.x + lx * cr - ly * sr, nt.y + lx * sr + ly * cr];
      // pinned corner / top pin
      const [px, py] = R(0, nt.h * 0.36);
      p.ico({ r: 0.024, detail: 0, at: [px, py, fz - 0.025], scale: [1, 1, 0.5], color: C.brass });
      // wax seal
      if (nt.seal) {
        const [sx2, sy2] = R(nt.w * 0.28, -nt.h * 0.3);
        p.ico({ r: 0.042, detail: 0, at: [sx2, sy2, fz - 0.022], scale: [1, 1, 0.35], color: C.wax });
      }
      // curled corner
      if (nt.curl) {
        const [ccx, ccy] = R(nt.w * 0.5, nt.h * 0.42);
        addBox(p, [0.07, 0.07, 0.02], [ccx - 0.02, ccy - 0.02, fz - 0.02], 0, C.linenLight, [0, 0, 38 + nt.rot]);
      }
      // scribble bars (abstract, no letters)
      for (let b = 0; b < nt.bars; b += 1) {
        const ly = nt.h * (0.16 - b * 0.16) * (b === 0 ? 1 : 1);
        const len = nt.w * (b === 0 ? 0.52 : (0.62 - b * 0.08));
        const [mx, my] = R(-nt.w * 0.08, ly - 0.02);
        addBox(p, [len, 0.016, 0.008], [mx, my, fz - 0.012], 0, C.ink, [0, 0, nt.rot]);
      }
      // pictograms on two notices (bread loaf + apple)
      if (i === 1) {
        const [px2, py2] = R(0.0, -0.03);
        p.ico({ r: 0.06, detail: 0, at: [px2, py2, fz - 0.02], scale: [1.4, 0.75, 0.3], color: C.orange });
      }
      if (i === 3) {
        const [px2, py2] = R(0.0, -0.04);
        p.ico({ r: 0.055, detail: 0, at: [px2, py2, fz - 0.02], scale: [1, 0.95, 0.3], color: C.orange });
        addBox(p, [0.055, 0.026, 0.012], [px2 + 0.02, py2 + 0.06, fz - 0.02], 0, C.moss, [0, 0, 30]);
      }
    }
  });
  // LOD1 keeps simple pins/seal blocks
  if (lod) {
    for (const [px, py] of [[-0.52, 1.45], [-0.21, 1.5], [0.11, 1.42], [0.45, 1.48], [0.2, 0.94]]) {
      addBox(p, [0.05, 0.05, 0.02], [px, py, fz - 0.02], 0, C.brass);
    }
  }
  groundCenter(parts);
  return parts;
}

// ===========================================================================
// 5. human_plough — 2.4 x 1.2 x 0.9 — wooden beam plough resting on ground
// ===========================================================================
function plough(lod) {
  const p = new Part('human_plough');
  const parts = [p];
  const seg = lod ? 5 : 7;
  // main beam
  addBox(p, [1.62, 0.15, 0.15], [-0.05, 0.60, 0], lod ? 0 : 0.025, C.timber, [0, 0, 3]);
  addBox(p, [1.22, 0.11, 0.11], [-0.10, 0.38, 0], lod ? 0 : 0.02, C.timberDark, [0, 0, -2]);
  // vertical struts between beam and rail
  for (const x of [-0.46, 0.28]) addBox(p, [0.11, 0.28, 0.11], [x, 0.48, 0], 0, C.timber);
  // worn orange painted mark on beam
  addBox(p, [0.18, 0.165, 0.165], [0.42, 0.635, 0], 0, C.orange, [0, 0, 3]);
  // iron share (front wedge, pointing -X)
  const share = new Part('share');
  share.extrude({
    poly: [[-0.30, 0.20], [-0.12, 0.34], [0.20, 0.36], [0.28, 0.12], [0.06, 0.0], [-0.18, 0.02]],
    depth: 0.17, bevel: lod ? 0 : 0.02,
    color: ({ n }) => (n[1] > 0.4 || n[0] < -0.6 ? C.ironLight : C.iron),
  });
  warpPart(share, { at: [-0.80, 0.03, 0] });
  mergePart(p, share);
  // coulter knife blade (vertical iron plate above the beam)
  const coulter = new Part('coulter');
  coulter.extrude({
    poly: [[-0.075, 0.0], [0.10, 0.0], [0.13, 0.34], [0.10, 0.55], [0.03, 0.68], [-0.02, 0.55], [-0.10, 0.26]],
    depth: 0.055, bevel: lod ? 0 : 0.012,
    color: ({ n }) => (n[0] > 0.5 ? C.ironLight : C.iron),
  });
  warpPart(coulter, { rot: [0, 0, -10], at: [-0.70, 0.28, 0.01] });
  mergePart(p, coulter);
  if (!lod) addBox(p, [0.15, 0.085, 0.14], [-0.665, 0.58, 0.01], 0, C.ironLight, [0, 0, -10]);
  // moldboard curved plate (throws soil to +Z side)
  const board = new Part('moldboard');
  board.extrude({
    poly: [[-0.02, 0.0], [0.28, 0.03], [0.44, 0.20], [0.36, 0.36], [0.14, 0.34], [0.0, 0.16]],
    depth: 0.05, bevel: lod ? 0 : 0.012,
    color: ({ n }) => (n[2] < -0.4 ? C.ironLight : C.iron),
  });
  warpPart(board, { rot: [38, 32, 0], at: [-0.52, 0.24, 0.10] });
  mergePart(p, board);
  // landside skid on +Z side
  addBox(p, [1.02, 0.12, 0.10], [-0.16, 0.22, 0.34], lod ? 0 : 0.02, C.timberDark);
  addBox(p, [0.52, 0.045, 0.14], [-0.32, 0.15, 0.36], 0, C.iron);
  for (const x of [-0.50, 0.15]) addBox(p, [0.09, 0.24, 0.09], [x, 0.34, 0.30], 0, C.timber);
  // depth wheel (plane XY, axis Z) on the front (-Z) side
  const wx = -0.22, wy = 0.26, wz = -0.42;
  p.ring({
    R: 0.205, seg: lod ? 8 : 12, at: [wx, wy, wz], rot: [90, 0, 0],
    section: ringRect(0.04, 0.035),
    color: ({ side }) => (side === 1 ? C.brassDark : C.timberLight),
  });
  const nSpokes = lod ? 4 : 6;
  for (let k = 0; k < nSpokes; k += 1) {
    const ang = k * (360 / nSpokes) + 15;
    addBox(p, [0.045, 0.36, 0.045], [wx, wy, wz], 0, k % 2 ? C.timber : C.timberLight, [0, 0, -ang]);
  }
  // hub
  p.lathe({
    profile: [[0, -0.055], [0.065, -0.055], [0.075, 0], [0.065, 0.055], [0, 0.055]],
    seg: lod ? 6 : 9, at: [wx, wy, wz - 0.02], rot: [90, 0, 0], color: C.timberDark,
  });
  p.ico({ r: 0.035, detail: 0, at: [wx, wy, wz - 0.08], scale: [1, 1, 0.6], color: C.brass });
  // axle fork beam -> hub (front side)
  addBox(p, [0.07, 0.07, 0.42], [wx, 0.26, -0.22], 0, C.iron, [0, 0, 0]);
  addBox(p, [0.09, 0.36, 0.08], [wx, 0.42, -0.08], 0, C.timberDark);
  // handles: two curved timbers up to a cross grip (slightly uneven)
  p.tube({
    points: [[0.55, 0.58, -0.14], [0.86, 0.80, -0.19], [1.06, 1.06, -0.18]],
    radii: [0.058, 0.052, 0.046], seg, phase: 45, color: C.timber,
  });
  p.tube({ points: [[1.02, 1.01, -0.18], [1.07, 1.08, -0.18]], radii: 0.052, seg, phase: 45, color: C.brassDark });
  p.tube({
    points: [[0.55, 0.58, 0.13], [0.88, 0.82, 0.17], [1.10, 1.08, 0.16]],
    radii: [0.058, 0.052, 0.046], seg, phase: 45, color: C.timber,
  });
  p.tube({ points: [[1.06, 1.03, 0.16], [1.115, 1.10, 0.16]], radii: 0.052, seg, phase: 45, color: C.brassDark });
  p.tube({ points: [[1.10, 1.11, -0.23], [1.10, 1.11, 0.23]], radii: 0.048, seg, phase: 45, color: C.timberPale });
  if (!lod) {
    // rope wrap rings on the grip
    for (const gz of [-0.10, 0.10]) {
      p.ring({ R: 0.056, seg: 7, at: [1.10, 1.11, gz], rot: [0, 0, 90], section: ringRect(0.02, 0.024), color: C.rope });
    }
    // brass rivets along the beam
    for (const rx of [-0.30, 0.02, 0.72]) {
      p.ico({ r: 0.032, detail: 0, at: [rx, 0.665, -0.08], scale: [1, 1, 0.5], color: C.brassDark });
    }
    // rope / harness stub at front hitch
    addBox(p, [0.14, 0.10, 0.12], [-0.88, 0.635, 0], 0, C.iron, [0, 0, 3]);
    p.ring({ R: 0.085, seg: 9, at: [-0.98, 0.60, 0], rot: [0, 0, 90], section: ringRect(0.024, 0.026), color: C.ironLight });
    p.tube({
      points: [[-1.02, 0.55, 0.0], [-1.10, 0.34, 0.03], [-1.16, 0.14, 0.06], [-1.10, 0.06, 0.10]],
      radii: [0.038, 0.036, 0.032, 0.026], seg: 5, phase: 45, color: C.rope,
    });
    p.ico({ r: 0.055, detail: 0, at: [-1.16, 0.14, 0.06], scale: [1, 1.2, 1], color: C.rope });
  }
  groundCenter(parts);
  return parts;
}

// ===========================================================================
// 6. human_well_shrine — 2.4 x 2.8 x 2.0 — roofed stone well + shrine shelf
// ===========================================================================
function wellShrine(lod) {
  const p = new Part('human_well_shrine');
  const parts = [p];
  // stone platform base
  p.lathe({
    profile: [[0, 0], [0.98, 0], [0.98, 0.06], [0.94, 0.08], [0, 0.08]],
    seg: lod ? 10 : 16, phase: 11, color: ({ band, seg }) => (band === 1 && seg % 2 ? C.stoneDark : C.stone),
  });
  // well wall ring
  p.ring({
    R: 0.66, seg: lod ? 10 : 14, at: [0, 0.06, 0],
    section: [[-0.14, 0], [0.14, 0], [0.14, 0.78], [-0.14, 0.78]],
    color: ({ side, seg }) => {
      if (side === 1) return seg % 3 === 0 ? C.stoneDark : seg % 3 === 1 ? C.stone : C.stoneLight;
      if (side === 2) return C.stoneDark;
      if (side === 3) return C.stoneDark;
      return C.stoneDark;
    },
  });
  // coping rim ring
  p.ring({
    R: 0.66, seg: lod ? 10 : 14, at: [0, 0.84, 0],
    section: [[-0.17, 0], [0.17, 0], [0.17, 0.11], [-0.17, 0.11]],
    color: ({ side, seg }) => (side === 2 ? (seg % 2 ? C.stone : C.stoneDark) : (seg % 3 === 0 ? C.stone : C.stoneLight)),
  });
  // dark water disc
  p.lathe({
    profile: [[0, 0.58], [0.52, 0.58], [0.52, 0.65], [0, 0.65]],
    seg: lod ? 9 : 14, phase: 22,
    color: ({ n }) => (n[1] > 0.5 ? C.water : C.waterLight),
  });
  if (!lod) {
    addBox(p, [0.26, 0.02, 0.035], [0.08, 0.665, -0.10], 0, C.waterLight, [0, 24, 0]);
    addBox(p, [0.16, 0.02, 0.03], [-0.14, 0.665, 0.14], 0, C.waterLight, [0, -30, 0]);
  }
  // posts on stone piers
  for (const x of [-0.82, 0.82]) {
    addBox(p, [0.34, 0.30, 0.42], [x, 0.15, 0], lod ? 0 : 0.025, C.stone);
    addBox(p, [0.16, 1.96, 0.16], [x, 1.14, 0], lod ? 0 : 0.028, C.timber);
    if (!lod) addBox(p, [0.19, 0.065, 0.19], [x, 0.72, 0], 0, C.brassDark);
  }
  // top tie beam
  addBox(p, [1.92, 0.11, 0.14], [0, 2.09, 0], lod ? 0 : 0.022, C.timberDark);
  // winch roller + rope wraps + crank handle on +X
  p.lathe({
    profile: [[0, -0.70], [0.12, -0.70], [0.12, 0.70], [0, 0.70]],
    seg: lod ? 8 : 12, phase: 12, at: [0, 1.56, 0], rot: [0, 0, 90], color: C.timberPale,
  });
  for (const dx of [-0.52, -0.40, 0.15, 0.27]) {
    p.ring({ R: 0.132, seg: lod ? 7 : 10, at: [dx, 1.56, 0], rot: [0, 0, 90], section: ringRect(0.02, 0.025), color: C.rope });
  }
  // crank on +X post
  pipe(p, [[0.90, 1.56, 0], [1.00, 1.56, 0.01], [1.00, 1.56, 0.28], [1.00, 1.74, 0.28]], [0.04, 0.036, 0.034, 0.032], lod ? 4 : 6, C.iron);
  rod(p, [1.00, 1.72, 0.28], [1.00, 1.86, 0.28], 0.042, 0.038, lod ? 4 : 6, C.timber);
  if (!lod) p.ico({ r: 0.055, detail: 0, at: [0.90, 1.56, 0], scale: [0.6, 1.2, 1.2], color: C.brass });
  // rope from roller to bucket + bucket with hoops
  p.tube({ points: [[0.20, 1.51, 0.06], [0.20, 1.44, 0.03], [0.20, 1.36, 0.0]], radii: [0.03, 0.028, 0.026], seg: lod ? 4 : 5, phase: 45, color: C.rope });
  const bkx = 0.20;
  p.lathe({
    profile: lod
      ? [[0, 0], [0.115, 0], [0.145, 0.27], [0.12, 0.27], [0.10, 0.02], [0, 0.02]]
      : [[0, 0], [0.115, 0], [0.125, 0.02], [0.145, 0.25], [0.15, 0.275], [0.125, 0.275], [0.105, 0.04], [0, 0.04]],
    seg: lod ? 8 : 12, phase: 12, at: [bkx, 0.99, 0], color: ({ band }) => (band <= 1 ? C.timberDark : C.timberLight),
  });
  for (const [hy, hr] of [[1.03, 0.132], [1.19, 0.142]]) {
    p.ring({ R: hr, seg: lod ? 8 : 11, at: [bkx, hy, 0], section: ringRect(0.016, 0.022), color: C.brassDark });
  }
  p.tube({ points: [[bkx - 0.135, 1.26, 0], [bkx - 0.10, 1.36, 0], [bkx, 1.385, 0], [bkx + 0.10, 1.36, 0], [bkx + 0.135, 1.26, 0]], radii: 0.018, seg: lod ? 4 : 5, phase: 45, color: C.iron });
  // roof: two slopes, ridge along X at y=2.56
  const ang = 29;
  if (!lod) {
    for (const side of [-1, 1]) {
      for (let col = 0; col < 4; col += 1) {
        const cx = -0.83 + col * 0.553;
        for (let row = 0; row < 2; row += 1) {
          const along = 0.18 + row * 0.31;
          const zc = side * Math.cos(ang * DEG) * along;
          const yc = 2.56 - Math.sin(ang * DEG) * along;
          addBox(p, [0.555, 0.05, 0.33], [cx, yc, zc], 0,
            (col + row) % 3 === 0 ? C.timberDark : ((col + row) % 3 === 1 ? C.timber : C.timberLight),
            [side * ang, 0, 0]);
        }
      }
    }
  } else {
    for (const side of [-1, 1]) {
      addBox(p, [2.24, 0.055, 0.68], [0, 2.41, side * 0.30], 0, side > 0 ? C.timber : C.timberDark, [side * ang, 0, 0]);
    }
  }
  addBox(p, [2.26, 0.07, 0.13], [0, 2.57, 0], lod ? 0 : 0.015, C.timberDark);
  // roof finial
  p.ico({ r: 0.085, detail: 0, at: [0, 2.66, 0], color: C.brass });
  rod(p, [0, 2.70, 0], [0, 2.80, 0], 0.028, 0.012, lod ? 4 : 5, C.brassLight);
  if (!lod) {
    for (const side of [-1, 1]) {
      addBox(p, [0.06, 0.05, 0.64], [-0.90, 2.42, side * 0.30], 0, C.timberDark, [side * ang, 0, 0]);
      addBox(p, [0.06, 0.05, 0.64], [0.90, 2.42, side * 0.30], 0, C.timberDark, [side * ang, 0, 0]);
    }
  }
  // shrine shelf mounted on the right post (x ~ 1.05, front -Z)
  addBox(p, [0.44, 0.06, 0.34], [1.05, 1.45, -0.05], lod ? 0 : 0.015, C.timberLight);
  addBox(p, [0.42, 0.46, 0.06], [1.05, 1.68, 0.09], lod ? 0 : 0.015, C.timberDark);
  for (const s of [-1, 1]) {
    addBox(p, [0.27, 0.045, 0.22], [1.05, 1.90, -0.06 + s * 0.09], 0, C.timber, [s * 34, 0, 0]);
  }
  addBox(p, [0.46, 0.045, 0.07], [1.05, 1.975, -0.06], 0, C.timberDark);
  // niche contents: offering bowl + lantern stub
  p.lathe({ profile: [[0, 0], [0.065, 0], [0.10, 0.075], [0.085, 0.075], [0.055, 0.02], [0, 0.02]], seg: lod ? 6 : 9, at: [0.97, 1.48, -0.07], color: C.linen });
  addBox(p, [0.09, 0.13, 0.09], [1.14, 1.55, -0.07], 0, C.brassDark);
  p.ico({ r: 0.05, detail: 0, at: [1.14, 1.58, -0.12], scale: [1, 1.2, 0.5], color: C.ember });
  addBox(p, [0.10, 0.035, 0.10], [1.14, 1.63, -0.07], 0, C.brass);
  // brass clasp
  addBox(p, [0.08, 0.10, 0.035], [1.05, 1.40, -0.225], 0, C.brass);
  if (!lod) {
    // brackets under shelf
    addBox(p, [0.05, 0.05, 0.26], [0.96, 1.48, 0.02], 0, C.iron);
    p.ico({ r: 0.025, detail: 0, at: [1.12, 1.72, -0.10], scale: [0.5, 1, 1], color: C.brassLight });
    addBox(p, [0.03, 0.32, 0.03], [0.95, 1.67, -0.05], 0, C.brassDark);
  }
  // moss patches + flower tufts
  const mossSpots = lod
    ? [[-0.62, 0.96, -0.48, 0.10], [0.68, 0.11, -0.50, 0.17], [0.34, 0.97, 0.55, 0.10]]
    : [[-0.62, 0.955, -0.46, 0.11], [0.40, 0.955, 0.52, 0.095], [0.72, 0.10, -0.48, 0.18], [-0.80, 0.10, 0.30, 0.15], [-0.20, 0.955, -0.64, 0.08]];
  for (const [mx, my, mz, mr] of mossSpots) {
    p.ico({ r: mr, detail: 0, at: [mx, my, mz], scale: [1.3, 0.42, 1.0], rot: [0, (mx * 90) % 180, 0], color: mr > 0.12 ? C.mossDark : C.moss });
  }
  const flowers = lod
    ? [[-0.78, 0.12, -0.60], [0.86, 0.10, -0.42]]
    : [[-0.78, 0.12, -0.58], [-0.66, 0.11, -0.68], [0.86, 0.10, -0.42], [0.78, 0.10, -0.56], [0.04, 0.10, 0.84]];
  flowers.forEach(([fx, fy, fz], i) => {
    rod(p, [fx, fy, fz], [fx + 0.02, fy + 0.20, fz - 0.02], 0.018, 0.014, lod ? 3 : 4, C.mossDark);
    p.ico({ r: 0.05, detail: 0, at: [fx + 0.02, fy + 0.22, fz - 0.02], scale: [1.2, 0.7, 1.2], color: i % 2 ? C.linenLight : C.orange });
  });
  groundCenter(parts);
  return parts;
}

// ===========================================================================
// 7. human_gravestone_pair — 1.4 x 1.5 x 0.6 — two leaning pictogram headstones
// ===========================================================================
function gravestonePair(lod) {
  const p = new Part('human_gravestone_pair');
  const parts = [p];
  // low earth mound
  p.ico({
    r: 1, detail: lod ? 0 : 1, at: [0, 0.10, 0], scale: [0.72, 0.20, 0.26], floor: -0.5,
    radius: (d) => 1 + 0.05 * Math.sin(d[0] * 5.1 + d[2] * 3.3),
    color: ({ c }) => (c[0] > 0.2 ? C.earth : C.stoneDark),
  });
  // scattered small stones on the mound
  const stones = lod
    ? [[-0.58, 0.14, -0.12, 0.07], [0.60, 0.15, 0.08, 0.08]]
    : [[-0.58, 0.14, -0.12, 0.07], [0.60, 0.15, 0.08, 0.08], [0.02, 0.12, -0.20, 0.055], [-0.10, 0.10, 0.20, 0.06], [0.36, 0.12, -0.15, 0.05]];
  for (const [sx, sy, sz, sr] of stones) {
    p.ico({ r: sr, detail: 0, at: [sx, sy, sz], scale: [1.3, 0.75, 1.05], rot: [0, sx * 200, 0], color: sr > 0.065 ? C.stone : C.stoneDark });
  }
  // ---- tall rounded headstone + star + wreath ----
  const tall = new Part('tall');
  tall.extrude({
    poly: [[-0.25, 0], [-0.25, 0.96], [-0.225, 1.16], [-0.13, 1.33], [0, 1.44], [0.13, 1.33], [0.225, 1.16], [0.25, 0.96], [0.25, 0]],
    depth: 0.16, bevel: lod ? 0.015 : 0.028,
    color: ({ n }) => (n[2] < -0.3 ? C.stoneLight : (n[2] > 0.3 ? C.stone : C.stoneDark)),
  });
  // star pictogram (raised darker inset)
  tall.extrude({ poly: starPoly(0.125, 0.052).map(([x, y]) => [x, y + 0.98]), depth: 0.035, bevel: 0, at: [0, 0, -0.085], color: C.stoneDark });
  if (!lod) {
    // chipped corner + carved border bars around the star
    tall.extrude({ poly: [[0.15, 0.20], [0.23, 0.20], [0.23, 0.34], [0.18, 0.30]], depth: 0.03, bevel: 0, at: [0, 0, -0.082], color: C.stoneDark });
    addBox(tall, [0.30, 0.035, 0.03], [0, 1.36, -0.085], 0, C.stoneDark);
    addBox(tall, [0.32, 0.03, 0.03], [0, 0.80, -0.085], 0, C.stoneDark);
  }
  // brass wreath ring + leaves + linen bow
  tall.ring({ R: 0.155, seg: lod ? 9 : 14, at: [0, 0.66, -0.105], rot: [90, 0, 0], section: ringRect(0.028, 0.026), color: C.brass });
  if (!lod) {
    for (let k = 0; k < 6; k += 1) {
      const a = (k * 60 + 25) * DEG;
      tall.ico({ r: 0.042, detail: 0, at: [Math.cos(a) * 0.155, 0.66 + Math.sin(a) * 0.155, -0.115], scale: [1.4, 0.7, 0.35], rot: [0, 0, k * 60 + 25], color: k % 2 ? C.brassLight : C.brassDark });
    }
    addBox(tall, [0.07, 0.05, 0.04], [0, 0.50, -0.115], 0, C.orange);
    addBox(tall, [0.045, 0.13, 0.035], [-0.035, 0.43, -0.115], 0, C.orange, [0, 0, 16]);
    addBox(tall, [0.045, 0.13, 0.035], [0.035, 0.43, -0.115], 0, C.orange, [0, 0, -16]);
  } else {
    addBox(tall, [0.06, 0.06, 0.04], [0, 0.50, -0.11], 0, C.orange);
  }
  warpPart(tall, { rot: [3, -4, 4], at: [-0.33, 0.07, 0.02] });
  mergePart(p, tall);
  // ---- short chipped headstone + tree pictogram ----
  const short = new Part('short');
  short.extrude({
    poly: [[-0.23, 0], [-0.23, 0.80], [-0.19, 0.97], [-0.08, 1.05], [0.02, 1.05], [0.13, 0.90], [0.23, 0.86], [0.23, 0]],
    depth: 0.15, bevel: lod ? 0.015 : 0.026,
    color: ({ n }) => (n[2] < -0.3 ? C.stoneLight : (n[2] > 0.3 ? C.stone : C.stoneDark)),
  });
  // tree pictogram: trunk + 3 stepped boughs
  short.extrude({ poly: [[-0.032, 0.18], [0.032, 0.18], [0.032, 0.42], [-0.032, 0.42]], depth: 0.03, bevel: 0, at: [0, 0, -0.082], color: C.stoneDark });
  short.extrude({ poly: [[-0.15, 0.36], [0.15, 0.36], [0, 0.52]], depth: 0.03, bevel: 0, at: [0, 0, -0.082], color: C.stoneDark });
  short.extrude({ poly: [[-0.12, 0.50], [0.12, 0.50], [0, 0.66]], depth: 0.03, bevel: 0, at: [0, 0, -0.082], color: C.stoneDark });
  short.extrude({ poly: [[-0.085, 0.64], [0.085, 0.64], [0, 0.79]], depth: 0.03, bevel: 0, at: [0, 0, -0.082], color: C.stoneDark });
  if (!lod) {
    // little chipped corner notch detail (darker facet)
    short.extrude({ poly: [[0.13, 0.86], [0.23, 0.86], [0.23, 0.74], [0.17, 0.80]], depth: 0.035, bevel: 0, at: [0, 0, -0.085], color: C.stoneDark });
  }
  warpPart(short, { rot: [-4, 6, -6], at: [0.34, 0.09, -0.03] });
  mergePart(p, short);
  // ---- small shield plaque stone at the front centre ----
  const plaque = new Part('plaque');
  plaque.extrude({
    poly: [[-0.13, -0.05], [0.13, -0.05], [0.13, 0.08], [0, 0.12], [-0.13, 0.08]],
    depth: 0.07, bevel: 0.012, color: C.stone,
  });
  plaque.extrude({
    poly: [[-0.085, -0.02], [0.085, 0.02], [0.085, 0.05], [0, 0.08], [-0.085, 0.05]],
    depth: 0.03, bevel: 0, at: [0, 0, -0.04], color: C.stoneDark,
  });
  if (!lod) {
    plaque.extrude({ poly: [[-0.02, 0.0], [0.02, 0.0], [0.02, 0.06], [-0.02, 0.06]], depth: 0.03, bevel: 0, at: [0, 0, -0.05], color: C.brassDark });
  }
  warpPart(plaque, { rot: [-14, 0, 2], at: [0.02, 0.15, -0.25] });
  mergePart(p, plaque);
  // ---- moss patches ----
  const mossSpots = lod
    ? [[-0.56, 0.07, -0.17, 0.11, 0.35], [0.52, 0.34, -0.05, 0.09, 0.4], [0.02, 1.42, 0.02, 0.08, 0.4]]
    : [[-0.56, 0.07, -0.17, 0.11, 0.35], [0.52, 0.34, -0.05, 0.09, 0.4], [-0.04, 0.40, -0.075, 0.08, 0.35], [-0.22, 0.14, 0.17, 0.16, 0.4], [0.30, 0.28, 0.13, 0.12, 0.35], [-0.33, 1.47, 0.0, 0.075, 0.4]];
  for (const [mx, my, mz, mr, sy] of mossSpots) {
    p.ico({ r: mr, detail: 0, at: [mx, my, mz], scale: [1.35, sy, 0.9], rot: [0, mx * 150, 0], color: my > 1.3 ? C.mossLight : C.moss });
  }
  // flower tufts (LOD0 only)
  if (!lod) {
    for (const [fx, fz, col] of [[-0.48, -0.22, C.orange], [0.56, -0.16, C.linenLight], [0.64, 0.13, C.orange], [-0.62, 0.10, C.linenLight]]) {
      rod(p, [fx, 0.10, fz], [fx + 0.02, 0.30, fz - 0.01], 0.018, 0.014, 4, C.mossDark);
      p.ico({ r: 0.045, detail: 0, at: [fx + 0.02, 0.32, fz - 0.01], scale: [1.2, 0.7, 1.2], color: col });
    }
  }
  groundCenter(parts);
  return parts;
}

// ===========================================================================
// definitions + build
// ===========================================================================
const DEFS = [
  { name: 'human_bell_frame', solid: true, parts: bellFrame, meta: {
    wave: 2, lane: 'W2-C', theme: 'human_haven', tags: ['race', 'human', 'human_haven'],
    aether_use: 'A stout timber bell frame with a bronze bell, clapper and knotted pull rope for the human haven square.',
  } },
  { name: 'human_market_sign', solid: true, parts: marketSign, meta: {
    wave: 2, lane: 'W2-C', theme: 'human_haven', tags: ['race', 'human', 'human_haven'],
    aether_use: 'A freestanding timber market sign post with a curled iron bracket and a painted apple pictogram board (no letters).',
  } },
  { name: 'human_ale_rack', solid: true, parts: aleRack, meta: {
    wave: 2, lane: 'W2-C', theme: 'human_haven', tags: ['race', 'human', 'human_haven'],
    aether_use: 'A timber two-post ale rack holding two hooped casks, a tray of mugs and a pitcher, with a draped linen cloth.',
  } },
  { name: 'human_town_noticeboard', solid: true, parts: noticeBoard, meta: {
    wave: 2, lane: 'W2-C', theme: 'human_haven', tags: ['race', 'human', 'human_haven'],
    aether_use: 'A roofed timber town noticeboard with pinned blank notices, wax seals and pictogram marks (no letters).',
  } },
  { name: 'human_plough', solid: true, parts: plough, meta: {
    wave: 2, lane: 'W2-C', theme: 'human_haven', tags: ['race', 'human', 'human_haven'],
    aether_use: 'A resting wooden beam plough with iron share, coulter, curved handles, rope hitch stub and a small depth wheel.',
  } },
  { name: 'human_well_shrine', solid: true, parts: wellShrine, meta: {
    wave: 2, lane: 'W2-C', theme: 'human_haven', tags: ['race', 'human', 'human_haven'],
    aether_use: 'A roofed round stone well with winch roller, rope and bucket plus a small brass-clasped shrine shelf.',
  } },
  { name: 'human_gravestone_pair', solid: true, parts: gravestonePair, meta: {
    wave: 2, lane: 'W2-C', theme: 'human_haven', tags: ['race', 'human', 'human_haven'],
    aether_use: 'A pair of leaning human headstones with star, tree and shield pictograms, moss and a brass wreath ring.',
  } },
];

for (const def of DEFS) buildAsset(def);
