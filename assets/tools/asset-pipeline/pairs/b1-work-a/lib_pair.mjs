// lib_pair.mjs — shared part kit for Pair B (Work) Wave 1: forge, aether_mine, refinery.
// Wraps the copied gate libraries (lib_gate.mjs + lib_megakit.mjs, paths adapted, gate/ untouched)
// and adds: Fantasy Props MegaKit sampler, reusable bevelled geometry helpers (lathe, stone, rubble,
// barrel, anvil, rail track, mine cart, crystal clusters, vat, pipes, glass, scaffold), a MegaKit
// colour grader, the TSCN writer and the generic asset emitter (GLBs, authored far LOD, metadata).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  HERE, ASSETS, WORKTREE, PAIR_REL, GATE_MODELS, GODOT_MODELS, LOD, writeColourGlb, gltfpack, meshBounds,
  ColourMesh, hex, mixc, scalec, clampc, hash3, rng, eulerBasis, DEG, vadd, vsub, vmul, vlen, vnorm, vlerp,
  decodePng, samplePng, s2l, readGlb, addBox, addBeam, addBlob, addSpike, addCrystal, addTube, addPoly, addMesh,
} from './lib_gate.mjs';
import { addKit, kitTris, placement } from './lib_megakit.mjs';

export {
  HERE, ASSETS, WORKTREE, PAIR_REL, GATE_MODELS, GODOT_MODELS, LOD, writeColourGlb, gltfpack, meshBounds,
  ColourMesh, hex, mixc, scalec, clampc, hash3, rng, eulerBasis, DEG, vadd, vsub, vmul, vlen, vnorm, vlerp,
  readGlb, addBox, addBeam, addBlob, addSpike, addCrystal, addTube, addPoly, addMesh, addKit, kitTris,
};

/** Shared far-LOD switch (true while the emitter runs the LOD1 pass; LOD.simple is set together with it). */
export const L = { lod1: false };
export const isLod1 = () => L.lod1 || LOD.simple;

// ── shared palette (base style; each build script has its own PALETTE block that overrides accents) ──
export const PAL = {
  timber: hex('#5e4128'), timberDark: hex('#3f2c1b'), timberLight: hex('#7c5c38'), timberGrey: hex('#665c4e'),
  char: hex('#221b17'), charMid: hex('#3a2c22'), soot: hex('#16130f'), cutWood: hex('#b8935c'), plankPale: hex('#96764c'),
  stone: [hex('#8d8679'), hex('#7b756a'), hex('#999184'), hex('#837c70'), hex('#6b665c')],
  stoneMoss: hex('#6a7558'), stoneDark: hex('#59544c'), mortar: hex('#46413b'), step: hex('#898276'),
  roofTile: hex('#6b4a3a'), roofTileDark: hex('#3e2a22'), moss: hex('#5d6850'), mossLight: hex('#6f7a5c'),
  iron: hex('#33353b'), ironLight: hex('#63666d'), ironRust: hex('#6e4630'), ironWarm: hex('#7a5a3c'),
  glass: hex('#22344a'), glassGlow: hex('#f0b24a'), ember: hex('#ff7a2a'), emberDeep: hex('#c43e12'),
  clay: hex('#a5673f'), clayLight: hex('#c28252'), clayDark: hex('#7a4a2c'),
  plasterDirty: hex('#c9bb9e'), sandstone: hex('#a8946f'), brick: hex('#98553c'), brickDark: hex('#6a3828'),
  coal: hex('#1b191c'), coalMid: hex('#2c292d'), ash: hex('#3c3835'), water: hex('#2f5f78'), waterLight: hex('#5c9ab0'),
  copper: hex('#9a5f3a'), copperLight: hex('#c98a54'), copperDark: hex('#5e3a26'), verdigris: hex('#4f8a7c'),
  aether: [hex('#2a2d7a'), hex('#3f6fd0'), hex('#7fd4ff'), hex('#d8f7ff')],
  aetherViolet: [hex('#3a1f6e'), hex('#7a48c8'), hex('#c39bff'), hex('#f0e2ff')],
  aetherDeep: hex('#1d2a5c'), aetherGlow: hex('#63c4ff'),
  darkRock: [hex('#3d3a40'), hex('#34323a'), hex('#484349'), hex('#2c2a31')], tunnelDark: hex('#141218'),
  cloth: hex('#a8453a'), rope: hex('#b49b6a'),
};

// ── math helpers ─────────────────────────────────────────────────────────────────────────────
export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const pick = (arr, r) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];
export const vary = (c, rnd, amt = 0.1) => scalec(c, 1 - amt + rnd() * amt * 2);
export const flagsOf = () => ({ lod1: isLod1(), stats: null });

// ── MegaKit colour grading (moss fix + grade + ground AO + noise + optional scorch) ──────────
export function kitTint(P, { scorch = null, grade = 1, roof = true, ao = [0.74, 1.2], glass = null, matGrade = {} } = {}) {
  return (col, mat, c) => {
    let out = col;
    if (matGrade[mat]) out = scalec(out, matGrade[mat]);
    if (mat === 'MI_RoundTiles') {
      // Weathered red-brown tile grade: desaturate the kit's bright orange, kill green AND blue
      // streaks, and layer base / crevice / worn-edge tones per tile course (painterly, not CAD).
      const g = hash3(c[0] * 1.7, c[1] * 1.7, c[2] * 1.7);
      const streak = (out[1] > out[0] * 0.72 && out[1] > out[2] * 1.5) || out[2] > out[0] * 0.85;
      const lum = (out[0] + out[1] + out[2]) / 3;
      const band = 0.5 + 0.5 * Math.sin(c[1] * 7.3 + c[0] * 1.1);      // tile-course banding
      let target = mixc(P.roofTileDark, P.roofTile, clamp01(0.25 + lum * 1.6 + (g - 0.5) * 0.5));
      target = mixc(target, mixc(P.roofTile, P.stone[1], 0.35), 0.3);            // desaturate orange → grey-brown
      target = mixc(target, scalec(P.roofTile, 1.12), clamp01(band - 0.62) * 0.5);   // worn top edge
      target = mixc(target, scalec(P.roofTileDark, 0.62), clamp01(0.34 - band) * 0.6); // crevice under course
      if (streak) target = g > 0.82 ? mixc(P.moss, P.roofTileDark, 0.55) : mixc(target, P.moss, 0.16);
      out = mixc(out, target, 0.86);
      out = scalec(out, 0.92 + g * 0.18);
      if (!roof) out = mixc(out, P.roofTileDark, 0.4);
    } else if (mat === 'MI_Plaster') {
      // Aged plaster: base + ground-damp crevice + per-face grain, pulled toward warm grey (not cream).
      const g = hash3(c[0] * 1.3 + 4, c[1] * 1.3, c[2] * 1.3);
      const aged = mixc(P.plasterDirty, P.stone[1], 0.3);
      out = mixc(out, aged, 0.4);
      out = mixc(out, scalec(aged, 0.6), clamp01(0.55 - c[1] * 0.16) * 0.35);
      out = scalec(out, 0.88 + g * 0.16);
    } else if (mat === 'MI_WindowGlass') out = glass || P.glass;
    else if (mat === 'MI_WoodTrim' || mat === 'MI_WoodTrim_Wear') out = scalec(out, mat === 'MI_WoodTrim' ? 0.84 : 0.8);
    else if (mat === 'MI_Brick' || mat === 'MI_RedBrick' || mat === 'MI_UnevenBrick') out = scalec(out, 0.92);
    else if (mat === 'MI_RockTrim') out = scalec(out, 0.9);
    else if (mat === 'MI_MetalOrnaments') out = mixc(out, P.iron, 0.55);
    const a = ao[0] + (1 - ao[0]) * smooth(0.0, ao[1], c[1]);
    out = scalec(out, a * grade * (0.95 + 0.09 * hash3(c[0] * 2.1, c[1] * 2.3, c[2] * 2.7)));
    if (scorch) out = scorch(out, mat, c);
    return clampc(out);
  };
}
export const scorchAt = (P, point, radius, strength = 1) => (col, _mat, c) => {
  if (!point) return col;
  const d = vlen(vsub(c, point));
  const k = (1 - smooth(radius * 0.25, radius, d)) * strength;
  if (k <= 0) return col;
  return mixc(col, mixc(P.char, P.soot, hash3(c[0] * 5, c[1] * 5, c[2] * 5)), k * 0.92);
};
/** Char tint for destroyed states. */
export const charTint = (P, amount = 0.78) => (col, _mat, c) => mixc(scalec(col, 0.82), P.char, (0.55 + 0.3 * hash3(c[0] * 1.9, c[1] * 1.4, c[2] * 1.9)) * amount);

// ── Fantasy Props MegaKit sampler (read-only; samples T_Trim_*_BaseColor.png at UV centroid) ──
const FANTASY_ROOT = path.join(ASSETS, 'fresh untouched assets', '3D Models', 'Fantasy Props MegaKit');
const FANTASY_GLTF = path.join(FANTASY_ROOT, 'Exports', 'glTF');
const FANTASY_TEX = path.join(FANTASY_ROOT, 'Textures');
const fImg = new Map(); const fCache = new Map();
function fTex(uri) {
  const base = path.basename(uri);
  const full = path.join(FANTASY_TEX, base);
  if (!fImg.has(base)) fImg.set(base, fs.existsSync(full) ? decodePng(full) : null);
  return fImg.get(base);
}
const COMP = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const TYPE_N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function accRows(g, bin, index) {
  const a = g.accessors[index]; const view = g.bufferViews[a.bufferView]; const n = TYPE_N[a.type]; const size = COMP[a.componentType];
  const stride = view.byteStride || n * size; const base = (view.byteOffset || 0) + (a.byteOffset || 0);
  const rd = { 5121: (o) => bin.readUInt8(o), 5123: (o) => bin.readUInt16LE(o), 5125: (o) => bin.readUInt32LE(o), 5126: (o) => bin.readFloatLE(o) }[a.componentType];
  const out = new Array(a.count);
  for (let i = 0; i < a.count; i += 1) { const row = new Array(n); for (let c = 0; c < n; c += 1) row[c] = rd(base + i * stride + c * size); out[i] = row; }
  return out;
}
/** Load a Fantasy Props part as flat triangles { p, c, mat } (linear colours from its base-colour PNG). */
export function propTris(name) {
  if (fCache.has(name)) return fCache.get(name);
  const g = JSON.parse(fs.readFileSync(path.join(FANTASY_GLTF, `${name}.gltf`), 'utf8'));
  const bin = fs.readFileSync(path.join(FANTASY_GLTF, `${g.buffers[0].uri}`));
  // bake node transform if non-identity (scale/rotation/translation on single node)
  const nt = (g.nodes || []).find((n) => n.mesh !== undefined && !n.matrix && (n.translation || n.rotation || n.scale)) || {};
  const out = [];
  for (const mesh of g.meshes) for (const prim of mesh.primitives) {
    const pos = accRows(g, bin, prim.attributes.POSITION); const uv = accRows(g, bin, prim.attributes.TEXCOORD_0);
    const idx = accRows(g, bin, prim.indices).map((r) => r[0]);
    const mat = g.materials[prim.material]; const pbr = mat.pbrMetallicRoughness || {};
    const img = pbr.baseColorTexture ? fTex(g.images[g.textures[pbr.baseColorTexture.index].source].uri) : null;
    for (let i = 0; i < idx.length; i += 3) {
      const ia = idx[i], ib = idx[i + 1], ic = idx[i + 2];
      const p0 = pos[ia], p1 = pos[ib], p2 = pos[ic];
      if (vlen(vmul(vsub(p1, p0), 1)) < 1e-7) continue;
      let col = [0.5, 0.5, 0.5];
      if (img) { const u = (uv[ia][0] + uv[ib][0] + uv[ic][0]) / 3, v = (uv[ia][1] + uv[ib][1] + uv[ic][1]) / 3; const s = samplePng(img, u, v, [140, 140, 140]); col = [s2l(s[0] / 255), s2l(s[1] / 255), s2l(s[2] / 255)]; }
      out.push({ p: [p0, p1, p2], c: col, mat: mat.name });
    }
  }
  void nt;
  fCache.set(name, out);
  return out;
}
/** Append a Fantasy Props part with placement {x,y,z,rotY,scale,mirrorX}; colorFn(col, mat, centroid). */
export function addProp(dst, name, place = {}, { colorFn = null, filter = null } = {}) {
  const tris = propTris(name); const fn = placement(place);
  let added = 0;
  for (const t of tris) {
    let [a, b, c] = t.p.map(fn);
    if (filter && !filter(vmul(vadd(vadd(a, b), c), 1 / 3), t.mat)) continue;
    const col = colorFn ? colorFn(t.c, t.mat, vmul(vadd(vadd(a, b), c), 1 / 3)) : t.c;
    if (place.mirrorX) [b, c] = [c, b];
    dst.tri(a, b, c, col); added += 1;
  }
  return added;
}

// ── generic geometry helpers (all real bevelled geometry; LOD1 drops bevels / halves segments) ──
export function addLathe(mesh, { x = 0, y = 0, z = 0, profile, sides = 10, phase = 0, colFn, capTop = true, capBottom = true }) {
  if (LOD.simple) sides = Math.min(6, sides);
  const ring = (r, py) => Array.from({ length: sides }, (_, i) => { const a = phase + (i / sides) * Math.PI * 2; return [x + r * Math.sin(a), y + py, z + r * Math.cos(a)]; });
  const rings = profile.map(([r, py]) => ring(r, py));
  for (let b = 0; b + 1 < profile.length; b += 1) for (let i = 0; i < sides; i += 1) {
    const j = (i + 1) % sides;
    mesh.quad(rings[b][i], rings[b][j], rings[b + 1][j], rings[b + 1][i], colFn ? colFn(b, i) : PAL.timber);
  }
  for (let i = 1; i + 1 < sides; i += 1) {
    if (capBottom && profile[0][0] > 1e-6) mesh.tri([x, y + profile[0][1], z], rings[0][i + 1], rings[0][i], colFn ? colFn(-1, i) : PAL.timberDark);
    if (capTop && profile.at(-1)[0] > 1e-6) mesh.tri([x, y + profile.at(-1)[1], z], rings.at(-1)[i], rings.at(-1)[i + 1], colFn ? colFn(profile.length, i) : PAL.timberLight);
  }
}

export function addDiamond(mesh, c, r, col) {
  if (isLod1()) return;
  const [x, y, z] = c;
  const pts = [[x + r, y, z], [x - r, y, z], [x, y + r * 1.2, z], [x, y - r * 1.2, z], [x, y, z + r], [x, y, z - r]];
  const faces = [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [4, 3, 0], [1, 3, 4], [5, 3, 1], [0, 3, 5]];
  for (const [a, b, cc] of faces) mesh.tri(pts[a], pts[b], pts[cc], col);
}

/** One bevelled stone block (jittered palette, optional darkening/tilt). */
export function addStone(mesh, rnd, { center, size, color = null, bevel = 0.026, rotY = 0, darken = 0, tiltX = 0, tiltZ = 0, palette = PAL, stoneMix = 1 }) {
  let base = color;
  if (!base) {
    const r = rnd();
    if (darken > 0.5) base = r < 0.6 ? palette.stoneDark : palette.charMid;
    else if (r < 0.06 + darken * 0.14 * stoneMix) base = mixc(palette.stoneMoss, palette.stoneDark, 0.4);
    else if (r < 0.10 + darken * 0.16 * stoneMix) base = palette.stoneDark;
    else base = pick(palette.stone, rnd());
  }
  base = darken > 0 ? mixc(base, palette.char, clamp01(darken) * 0.75) : base;
  const c = vary(base, rnd, 0.1);
  addBox(mesh, { center, size, bevel, color: c, edgeColor: scalec(c, 1.16), basis: eulerBasis([tiltX, rotY, tiltZ]) });
}

/** Rubble pile: stones + jittered rock blobs (+ optional fallen roof tiles). */
export function addRubblePile(mesh, rnd, { cx, cz, rx, rz, count, yMax = 0.9, big = 0.36, small = 0.12, darken = 0.3, tiles = 0, y0 = 0, palette = PAL, tileCol = null, ash = false }) {
  if (isLod1()) { count = Math.ceil(count * 0.5); tiles = Math.ceil(tiles * 0.5); }
  const D = clamp01(darken);
  for (let i = 0; i < count; i += 1) {
    const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd());
    const x = cx + Math.cos(a) * rx * rr, z = cz + Math.sin(a) * rz * rr;
    const mound = Math.max(0.0, 1 - rr) * yMax;
    // size gradation: mostly small chips + a few large blocks
    const s = small + (big - small) * Math.pow(rnd(), 1.5) * (0.5 + 0.5 * (1 - rr));
    const sizeT = (s - small) / Math.max(1e-3, big - small);
    const y = y0 + mound * 0.55 + s * 0.35;
    // graded sooty rubble: dark/mid stone base, charred chunks, size-correlated tone
    let c = mixc(pick(palette.stone, rnd()), palette.stoneDark, 0.52 + rnd() * 0.36);
    if (rnd() < 0.28) c = mixc(c, palette.charMid, 0.5 + 0.3 * rnd());
    c = mixc(c, palette.char, 0.16 + D * (0.45 + 0.35 * rnd()));
    c = scalec(c, 0.7 + 0.22 * sizeT + 0.12 * rnd());
    if (rnd() < 0.12) c = mixc(c, palette.ash, 0.4);
    if (rnd() < 0.62) addStone(mesh, rnd, { center: [x, y, z], size: [s * (0.8 + rnd() * 0.5), s * (0.55 + rnd() * 0.35), s * (0.7 + rnd() * 0.5)], rotY: rnd() * 180, tiltX: (rnd() - 0.5) * 30, tiltZ: (rnd() - 0.5) * 30, color: c, palette, darken: 0 });
    else {
      addBlob(mesh, { center: [x, y, z], radii: [s * 0.62, s * 0.4, s * 0.55], seg: 7, rings: 4, rot: [rnd() * 40, rnd() * 180, rnd() * 40], color: c, colorFn: (p, n) => scalec(c, 0.78 + 0.3 * clamp01(n[1] * 0.5 + 0.5)), jitter: () => 0.82 + rnd() * 0.34 });
    }
  }
  for (let i = 0; i < tiles; i += 1) {
    const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd());
    const x = cx + Math.cos(a) * rx * 1.15 * rr, z = cz + Math.sin(a) * rz * 1.15 * rr;
    const c = vary(rnd() < 0.55 ? palette.roofTileDark : palette.roofTile, rnd, 0.12);
    addBox(mesh, { center: [x, y0 + 0.05 + rnd() * 0.08, z], size: [0.2 + rnd() * 0.08, 0.07, 0.24 + rnd() * 0.08], bevel: 0.028, color: mixc(c, palette.soot, 0.22 + rnd() * 0.45), edgeColor: clampc(scalec(c, 0.9)), basis: eulerBasis([(rnd() - 0.5) * 40, rnd() * 180, (rnd() - 0.5) * 40]) });
  }
  if (ash && !isLod1()) {
    for (let i = 0; i < 4; i += 1) {
      const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * 0.7;
      const c = mixc(palette.ash, palette.soot, rnd() * 0.6);
      addBlob(mesh, { center: [cx + Math.cos(a) * rx * rr, y0 + 0.045, cz + Math.sin(a) * rz * rr], radii: [rx * (0.35 + rnd() * 0.25), 0.03, rz * (0.3 + rnd() * 0.2)], seg: 7, rings: 3, color: c });
    }
  }
  void tileCol;
}

/** Barrel: lathe staves + 2-3 iron hoops + lid. */
export function addBarrel(mesh, rnd, x, z, { r = 0.30, h = 0.74, rot = 0, y0 = 0, palette = PAL, charred = 0 } = {}) {
  const stave = [0.86, 1.0, 1.06, 1.0, 0.88];
  const ys = [0, 0.16, 0.37, 0.58, 0.74].map((v) => v * (h / 0.74));
  const base = mixc(vary(palette.timber, rnd, 0.06), palette.char, charred);
  addLathe(mesh, {
    x, y: y0, z, sides: 12, phase: rot,
    profile: stave.map((k, i) => [r * k, ys[i]]),
    colFn: (band, i) => (band < 0 ? scalec(base, 0.5) : band === 4 ? vary(base, rnd, 0.08) : vary(i % 2 ? base : scalec(base, 0.88), rnd, 0.7)),
  });
  if (!isLod1()) for (const [hy, hr] of [[0.23, r * 1.01], [0.76, r * 1.03]]) addLathe(mesh, { x, y: y0 + hy * h, z, sides: 12, phase: rot, profile: [[hr + 0.012, 0], [hr + 0.012, 0.045]], colFn: (b, i) => (i % 2 ? palette.iron : palette.ironLight), capTop: false, capBottom: false });
  if (h > 0.3) addLathe(mesh, { x, y: y0 + h * 0.97, z, sides: 12, phase: rot, profile: [[r * 0.86, 0.0], [r * 0.86, 0.025]], colFn: () => scalec(palette.timberLight, 0.9), capTop: true, capBottom: false });
}

/** Window/opening glass quad (double-sided) + optional timber mullions. rotY 0 faces +Z. */
export function addGlassPane(mesh, { x = 0, y = 0, z = 0, w = 0.8, h = 1.0, rotY = 0, mullions = true, glow = false, cols = 2, rows = 2, palette = PAL, frame = true }) {
  const basis = eulerBasis([0, rotY, 0]);
  const at = (lx, ly, lz = 0) => vadd([x, y, z], vadd(vmul(basis[0], lx), vadd(vmul(basis[1], ly), vmul(basis[2], lz))));
  const gcol = glow ? palette.glassGlow : palette.glass;
  const a = at(-w / 2, -h / 2), b = at(w / 2, -h / 2), c = at(w / 2, h / 2), d = at(-w / 2, h / 2);
  const g1 = glow ? mixc(palette.glassGlow, palette.ember, 0.35) : mixc(gcol, palette.glass, 0.45);
  const g2 = glow ? scalec(palette.glassGlow, 1.06) : mixc(gcol, hex('#4a6a88'), 0.4);
  mesh.quad(a, b, c, d, g1); mesh.tri(a, c, d, g2); mesh.quad(b, a, d, c, scalec(g1, 0.8));
  if (frame) {
    const mc = palette.timberDark || PAL.timberDark;
    if (mullions) {
      for (let i = 1; i < cols; i += 1) addBeam(mesh, { from: at(-w / 2 + (w * i) / cols, -h / 2, 0.025), to: at(-w / 2 + (w * i) / cols, h / 2, 0.025), width: 0.035, height: 0.05, bevel: 0.008, color: mc, up: basis[2] });
      for (let j = 1; j < rows; j += 1) addBeam(mesh, { from: at(-w / 2, -h / 2 + (h * j) / rows, 0.025), to: at(w / 2, -h / 2 + (h * j) / rows, 0.025), width: 0.05, height: 0.035, bevel: 0.008, color: mc, up: basis[2] });
    }
    if (!isLod1()) {
      for (const sx of [-1, 1]) addBox(mesh, { center: at(sx * (w / 2 + 0.03), 0, 0.015), size: [0.07, h + 0.16, 0.07], bevel: 0.012, color: mc, basis });
      for (const sy of [-1, 1]) addBox(mesh, { center: at(0, sy * (h / 2 + 0.03), 0.015), size: [w + 0.2, 0.07, 0.08], bevel: 0.012, color: mc, basis });
    }
  }
}

/** Aether crystal cluster: fanned hex crystals around `dir`. */
export function addCrystalCluster(mesh, rnd, { x, y, z, count = 5, len = 0.5, r = 0.08, colors = PAL.aether, dir = [0, 1, 0], spread = 0.55, scaleJitter = 0.45, sides = 6 }) {
  if (isLod1()) count = Math.max(1, Math.ceil(count * 0.5));
  const d0 = vnorm(dir);
  for (let i = 0; i < count; i += 1) {
    const a = rnd() * Math.PI * 2, tilt = spread * (0.25 + rnd() * 0.75);
    const side = [Math.cos(a), 0, Math.sin(a)];
    const dirI = vnorm([d0[0] + side[0] * tilt, d0[1] + (rnd() - 0.5) * 0.3 * spread, d0[2] + side[2] * tilt]);
    const main = i === 0;
    const li = len * (main ? 1.0 : 1 - scaleJitter * rnd());
    const ri = r * (main ? 1.0 : 0.6 + rnd() * 0.35);
    addCrystal(mesh, { at: [x + side[0] * (main ? 0 : rnd() * r * 1.6), y + (main ? 0 : rnd() * 0.06), z + side[2] * (main ? 0 : rnd() * r * 1.6)], dir: dirI, len: li, r: ri, sides, colors, phase: rnd() * Math.PI, taper: 0.62 + rnd() * 0.15 });
  }
}

/** Blacksmith anvil (custom bevelled geometry): base, waist, top block, horn, hardy hole. Faces +X horn. */
export function addAnvil(mesh, { x = 0, y = 0, z = 0, rotY = 0, scale = 1, palette = PAL, tint = 0 } = {}) {
  const b = eulerBasis([0, rotY, 0]);
  const at = (lx, ly, lz) => [x + (b[0][0] * lx + b[2][0] * lz) * scale, y + ly * scale, z + (b[0][2] * lx + b[2][2] * lz) * scale];
  const c = mixc(palette.iron, palette.ironRust, tint);
  const cl = mixc(scalec(c, 2.1), palette.ironLight, 0.5);
  addBox(mesh, { center: at(0, 0.065, 0), size: [0.50 * scale, 0.13 * scale, 0.34 * scale], bevel: 0.03 * scale, color: c, edgeColor: clampc(scalec(c, 1.3)), basis: b });
  addBox(mesh, { center: at(-0.02, 0.25, 0), size: [0.24 * scale, 0.26 * scale, 0.19 * scale], bevel: 0.035 * scale, color: scalec(c, 0.9), edgeColor: clampc(scalec(c, 1.2)), basis: b });
  addBox(mesh, { center: at(0.03, 0.43, 0), size: [0.62 * scale, 0.13 * scale, 0.32 * scale], bevel: 0.035 * scale, color: c, edgeColor: clampc(scalec(c, 1.6)), basis: b });
  addBox(mesh, { center: at(0.03, 0.502, 0), size: [0.56 * scale, 0.025 * scale, 0.26 * scale], bevel: 0.01 * scale, color: cl, edgeColor: clampc(scalec(cl, 1.25)), basis: b });
  // horn: tapered spike along +X
  addSpike(mesh, { at: at(0.33, 0.43, 0), dir: [b[0][0], 0, b[0][2]], len: 0.36 * scale, r: 0.105 * scale, sides: isLod1() ? 4 : 7, color: cl, tipColor: cl, basisRef: [0, 1, 0], phase: 0 });
  // heel step
  addBox(mesh, { center: at(-0.30, 0.43, 0), size: [0.10 * scale, 0.11 * scale, 0.30 * scale], bevel: 0.025 * scale, color: scalec(c, 0.95), basis: b });
}

/** Anvil on a log (lathe stump) — the classic smithy silhouette. */
export function addAnvilLog(mesh, rnd, x, z, { rotY = 0, y0 = 0, h = 0.52, r = 0.34, palette = PAL, charred = 0 } = {}) {
  const bark = mixc(vary(palette.timberDark, rnd, 0.08), palette.char, charred);
  addLathe(mesh, { x, y: y0, z, sides: 12, profile: [[r * 0.96, 0], [r * 1.04, h * 0.45], [r * 0.98, h]], colFn: (band, i) => (band < 0 ? scalec(bark, 0.6) : band === 1 ? vary(palette.cutWood, rnd, 0.06) : i % 2 ? bark : scalec(bark, 1.14)) });
  if (!isLod1()) addLathe(mesh, { x, y: y0 + h * 0.35, z, sides: 12, profile: [[r * 1.045, 0], [r * 1.045, 0.04]], colFn: () => palette.iron, capTop: false, capBottom: false });
  addAnvil(mesh, { x, y: y0 + h, z, rotY, palette });
}

/** Straight rail track along Z at x: 2 iron rails + sleepers; supports a gap (z0..z1). */
export function addRailTrack(mesh, rnd, { x = 0, z0 = 0, z1 = 5, gauge = 0.62, y0 = 0, palette = PAL, liftZ = null, lift = 0, broken = false, skip = null, railsOnly = false, sleepersOnly = false } = {}) {
  const slopeY = (z) => (liftZ !== null && lift ? y0 + lift * clamp01((z - liftZ[0]) / (liftZ[1] - liftZ[0])) : y0);
  const SLEEP_LEN = gauge + 0.42;
  if (!railsOnly && !isLod1()) {
    const n = Math.max(2, Math.round((z1 - z0) / 0.55));
    for (let i = 0; i <= n; i += 1) {
      const z = z0 + (i / n) * (z1 - z0);
      if (skip && skip(z)) continue;
      const c = vary(rnd() < 0.5 ? palette.timberDark : palette.timber, rnd, 0.1);
      addBox(mesh, { center: [x + (rnd() - 0.5) * 0.04, slopeY(z) + 0.04, z], size: [SLEEP_LEN, 0.08, 0.17], bevel: 0.018, color: c, edgeColor: scalec(c, 1.18), basis: eulerBasis([0, (rnd() - 0.5) * 5, 0]) });
    }
  }
  if (isLod1() || sleepersOnly) return;
  // rails in 1.1 m segments so they can follow a lift and be broken
  const segs = Math.max(1, Math.round((z1 - z0) / 1.1));
  for (const sx of [-1, 1]) for (let k = 0; k < segs; k += 1) {
    const za = z0 + ((z1 - z0) * k) / segs, zb = z0 + ((z1 - z0) * (k + 1)) / segs;
    if (broken && rnd() < 0.3) continue;
    const c = rnd() < 0.25 ? palette.ironRust : palette.ironLight;
    addBeam(mesh, { from: [x + sx * gauge * 0.5, slopeY(za) + 0.125, za], to: [x + sx * gauge * 0.5, slopeY(zb) + 0.125, zb], width: 0.075, height: 0.07, bevel: 0.014, color: c, edgeColor: clampc(scalec(c, 1.35)), up: [0, 1, 0] });
  }
}

/** Mine cart: hopper (bevelled trapezoid via 4 tilted boxes + frame), wheels, optional ore/crystal load. Faces +X or rotated by rotY. */
export function addMineCart(mesh, rnd, { x = 0, y = 0, z = 0, rotY = 0, palette = PAL, load = 'crystal', tipped = 0, scale = 1 } = {}) {
  const b = eulerBasis([tipped, rotY, 0]);
  const at = (lx, ly, lz) => vadd([x, y, z], vadd(vmul(b[0], lx * scale), vadd(vmul(b[1], ly * scale), vmul(b[2], lz * scale))));
  const wood = vary(palette.timber, rnd, 0.05); const metal = palette.iron; const ml = palette.ironLight;
  // bed + chassis
  addBox(mesh, { center: at(0, 0.42, 0), size: [0.78 * scale, 0.08 * scale, 1.12 * scale], bevel: 0.02 * scale, color: wood, basis: b });
  addBox(mesh, { center: at(0, 0.31, 0), size: [0.58 * scale, 0.10 * scale, 0.96 * scale], bevel: 0.018 * scale, color: metal, edgeColor: ml, basis: b });
  // hopper walls: 2 long sides (tilted outward), 2 ends
  const sideTilt = 0.17;
  for (const s of [-1, 1]) addBox(mesh, { center: at(s * 0.42 * scale, 0.74 * scale, 0), size: [0.07 * scale, 0.60 * scale, 1.16 * scale], bevel: 0.02 * scale, color: scalec(wood, s > 0 ? 1.06 : 0.94), edgeColor: scalec(wood, 1.25), basis: mul(b, eulerBasis([0, 0, -s * sideTilt])), });
  for (const s of [-1, 1]) addBox(mesh, { center: at(0, 0.74 * scale, s * 0.54 * scale), size: [0.86 * scale, 0.60 * scale, 0.07 * scale], bevel: 0.02 * scale, color: scalec(wood, 0.9), edgeColor: scalec(wood, 1.22), basis: mul(b, eulerBasis([s * sideTilt, 0, 0])) });
  // iron corner straps + rim band
  for (const s of [-1, 1]) {
    addBox(mesh, { center: at(s * 0.50 * scale, 1.02 * scale, 0), size: [0.035 * scale, 0.075 * scale, 1.24 * scale], bevel: 0.01 * scale, color: metal, edgeColor: ml, basis: b });
    addBox(mesh, { center: at(s * 0.485 * scale, 0.52 * scale, 0), size: [0.035 * scale, 0.06 * scale, 1.22 * scale], bevel: 0.01 * scale, color: metal, edgeColor: ml, basis: b });
  }
  for (const sz of [-0.62, 0, 0.62]) addBox(mesh, { center: at(0, 0.80 * scale, sz * scale), size: [0.90 * scale, 0.07 * scale, 0.045 * scale], bevel: 0.01 * scale, color: metal, edgeColor: ml, basis: b });
  // wheels (lathe along X: build rings as 8-sided cylinders rotated via boxes is costly → use two bevel-free octagon discs)
  if (!isLod1()) for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const wc = at(sx * 0.42 * scale, 0.22 * scale, sz * 0.38 * scale);
    addWheel(mesh, wc, b[0], 0.21 * scale, 0.075 * scale, 10, palette.iron, ml);
  }
  // load: heaped ore + crystals (intact) / raw ore rocks
  if (load === 'crystal') {
    addBlob(mesh, { center: at(0, 0.86 * scale, 0), radii: [0.36 * scale, 0.2 * scale, 0.5 * scale], seg: 8, rings: 4, color: palette.darkRock[1], colorFn: (p, n) => vary(palette.darkRock[(Math.abs(Math.round(n[0] * 3)) % 4)], rnd, 0.12), jitter: () => 0.8 + rnd() * 0.4 });
    if (!isLod1()) {
      for (let i = 0; i < 5; i += 1) addCrystalCluster(mesh, rnd, { x: at((rnd() - 0.5) * 0.42 * scale, 0.96 * scale, (rnd() - 0.5) * 0.72 * scale)[0], y: at(0, 0.94 * scale, 0)[1], z: at(0, 0, (rnd() - 0.5) * 0.8 * scale)[2], count: 2, len: 0.24 * scale + rnd() * 0.16 * scale, r: 0.055 * scale, colors: rnd() < 0.65 ? palette.aether : palette.aetherViolet, spread: 0.8 });
    } else addCrystalCluster(mesh, rnd, { x: at(0, 1.0 * scale, 0)[0], y: at(0, 1.0 * scale, 0)[1], z: at(0, 0, 0)[2], count: 1, len: 0.3 * scale, r: 0.1 * scale, colors: palette.aether });
  } else if (load === 'ore') {
    for (let i = 0; i < (isLod1() ? 3 : 7); i += 1) {
      const p = at((rnd() - 0.5) * 0.55 * scale, (0.72 + rnd() * 0.12) * scale, (rnd() - 0.5) * 0.85 * scale);
      const c = vary(palette.darkRock[Math.floor(rnd() * 4)], rnd, 0.15);
      addBlob(mesh, { center: p, radii: [0.14 * scale, 0.11 * scale, 0.13 * scale], seg: 6, rings: 4, rot: [rnd() * 180, rnd() * 180, 0], color: c, jitter: () => 0.75 + rnd() * 0.5 });
    }
  }
  void z;
}
function mul(A, B) { return A.map((row) => [0, 1, 2].map((j) => row[0] * B[0][j] + row[1] * B[1][j] + row[2] * B[2][j])); }
function addWheel(mesh, center, axis, r, halfW, sides, col, colLight) {
  // regular polygon prism around `axis` (unit vector)
  const w = vnorm(axis); const ref = Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = vnorm([w[1] * ref[2] - w[2] * ref[1], w[2] * ref[0] - w[0] * ref[2], w[0] * ref[1] - w[1] * ref[0]]); const v = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
  const ring = (s) => Array.from({ length: sides }, (_, i) => { const a = (i / sides) * Math.PI * 2; return [center[0] + w[0] * s + (u[0] * Math.cos(a) + v[0] * Math.sin(a)) * r, center[1] + w[1] * s + (u[1] * Math.cos(a) + v[1] * Math.sin(a)) * r, center[2] + w[2] * s + (u[2] * Math.cos(a) + v[2] * Math.sin(a)) * r]; });
  const A = ring(-halfW), B = ring(halfW);
  for (let i = 0; i < sides; i += 1) { const j = (i + 1) % sides; mesh.quad(A[i], A[j], B[j], B[i], i % 2 ? col : colLight); }
  const cA = [center[0] - w[0] * halfW, center[1] - w[1] * halfW, center[2] - w[2] * halfW], cB = [center[0] + w[0] * halfW, center[1] + w[1] * halfW, center[2] + w[2] * halfW];
  for (let i = 0; i < sides; i += 1) { const j = (i + 1) % sides; mesh.tri(cA, A[j], A[i], col); mesh.tri(cB, B[i], B[j], colLight); }
}

/** Pipe/tube polyline (copper/iron) with optional flanges at each end. */
export function addPipe(mesh, points, r, color, { sides = 7, flange = true, flangeColor = null, colorAlt = null } = {}) {
  addTube(mesh, { points, radii: r, sides, color, colorFn: colorAlt ? (l, i) => (i % 2 ? color : colorAlt) : null, cap: true });
  if (flange && !isLod1()) {
    for (const idx of [0, points.length - 1]) {
      const p = points[idx]; const q = points[idx === 0 ? 1 : points.length - 2]; const d = vnorm(vsub(p, q));
      addPipeBand(mesh, p, d, r * 1.55, 0.07, flangeColor || scalec(color, 0.8), sides);
    }
  }
}
function addPipeBand(mesh, center, dir, r, w, col, sides) {
  const wv = vnorm(dir); const ref = Math.abs(wv[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = vnorm([wv[1] * ref[2] - wv[2] * ref[1], wv[2] * ref[0] - wv[0] * ref[2], wv[0] * ref[1] - wv[1] * ref[0]]); const v = [wv[1] * u[2] - wv[2] * u[1], wv[2] * u[0] - wv[0] * u[2], wv[0] * u[1] - wv[1] * u[0]];
  const ring = (s) => Array.from({ length: sides }, (_, i) => { const a = (i / sides) * Math.PI * 2 + 0.3; return [center[0] + wv[0] * s + (u[0] * Math.cos(a) + v[0] * Math.sin(a)) * r, center[1] + wv[1] * s + (u[1] * Math.cos(a) + v[1] * Math.sin(a)) * r, center[2] + wv[2] * s + (u[2] * Math.cos(a) + v[2] * Math.sin(a)) * r]; });
  const A = ring(-w / 2), B = ring(w / 2);
  for (let i = 0; i < sides; i += 1) { const j = (i + 1) % sides; mesh.quad(A[i], A[j], B[j], B[i], i % 2 ? col : scalec(col, 1.2)); }
}

/** Copper/iron vat or still: lathe body with bands. broken: jagged top via stepped profile. */
export function addVat(mesh, rnd, { x = 0, y = 0, z = 0, r = 1.05, h = 6.0, sides = 14, palette = PAL, body = 'copper', broken = 0, bands = true, dome = true, soot = 0, cap = true }) {
  const base = body === 'copper' ? { a: palette.copper, b: palette.copperLight, c: palette.copperDark } : { a: palette.iron, b: palette.ironLight, c: scalec(palette.iron, 0.7) };
  const s = isLod1() ? 8 : sides;
  const prof = [[r * 1.02, 0], [r * 1.02, h * 0.06], [r, h * 0.08], [r, h * 0.55], [r * 1.02, h * 0.58], [r * 1.0, h * 0.92], [r * 1.04, h * 0.94]];
  if (dome) { prof.push([r * 0.92, h * 0.985], [r * 0.62, h * 1.03], [r * 0.25, h * 1.055]); }
  const profUse = broken ? prof.filter(([, py]) => py <= h * (1 - broken)).concat([[r, h * (1 - broken)]]) : prof;
  addLathe(mesh, {
    x, y, z, sides: s, profile: profUse,
    colFn: (band, i) => {
      const k = i % 2 ? 1.0 : 0.9; let c = mixc(base.a, base.b, (band % 2 ? 0.25 : 0.05) * k); c = scalec(c, k);
      if (soot > 0) c = mixc(c, palette.soot, soot * (clamp01(band / Math.max(1, profUse.length - 1)) * 0.8 + 0.1));
      return c;
    }, capTop: cap, capBottom: false,
  });
  if (bands && !isLod1()) for (let k = 0; k < 4; k += 1) {
    const py = h * (0.12 + k * (broken ? (0.80 - broken * 0.8) : 0.25)); if (py > h * (1 - broken) - 0.15) continue;
    addLathe(mesh, { x, y: y + py, z, sides: s, profile: [[r * 1.02, 0], [r * 1.045, 0.03], [r * 1.02, 0.09], [r * 0.99, 0.09]], colFn: (b, i) => (i % 2 ? palette.iron : palette.ironLight), capTop: false, capBottom: false });
  }
  if (broken) {
    // jagged torn rim: 4 bent copper shards around the break
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2 + rnd() * 0.5; const py = h * (1 - broken) - 0.05;
      const px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
      addSpike(mesh, { at: [px, y + py, pz], dir: [Math.sin(a) * 0.5, 1, Math.cos(a) * 0.5], len: 0.25 + rnd() * 0.4, r: 0.09, sides: 4, color: mixc(base.c, palette.soot, 0.5), phase: a });
    }
  }
}

/**
 * Stone plinth: `courses` courses of individually bevelled stones around a halfW x halfD wall rectangle,
 * dark mortar core behind. skip(side, along, course) omits stones; gapMask(side, along, course) omits
 * incl. core when course < 0 (returns truthy); gapMask(..., course+10) can return extra darkening.
 */
export function addPlinth(mesh, rnd, { halfW, halfD, h = 0.30, courses = 1, depth = 0.26, protrude = 0.04, skip = null, only = null, gapMask = null, palette = PAL, cornerOnly = false, darken = 0, minW = 0.72, maxW = 1.18 } = {}) {
  const sides = [
    { name: 'front', axis: 'x', len: 2 * halfW, fixed: halfD, out: 1 },
    { name: 'back', axis: 'x', len: 2 * halfW, fixed: -halfD, out: -1 },
    { name: 'right', axis: 'z', len: 2 * halfD, fixed: halfW, out: 1 },
    { name: 'left', axis: 'z', len: 2 * halfD, fixed: -halfW, out: -1 },
  ];
  let count = 0; const ch = h / courses;
  for (const s of sides) {
    if (only && !only.includes(s.name)) continue;
    const half = s.len / 2;
    const a0 = s.axis === 'x' ? -half - 0.16 : -half + 0.30;
    const a1 = s.axis === 'x' ? half + 0.16 : half - 0.30;
    if (!cornerOnly && !skip?.core && !(gapMask && gapMask(s.name, 0, -1))) {
      const cLen = a1 - a0, cH = ch * courses + 0.04;
      const core = s.axis === 'x' ? { center: [0, cH / 2, s.fixed - s.out * 0.02], size: [cLen, cH, 0.14] } : { center: [s.fixed - s.out * 0.02, cH / 2, 0], size: [0.14, cH, cLen] };
      addBox(mesh, { ...core, bevel: 0, color: scalec(palette.mortar, 1 - darken * 0.4) });
    }
    for (let course = 0; course < courses; course += 1) {
      const y = ch * (course + 0.5);
      let pos = a0 + (courses > 1 && course % 2 ? -0.16 : 0);
      while (pos < a1 - 0.02) {
        let w = minW + rnd() * (maxW - minW);
        if (a1 - (pos + w) < minW * 0.55) w = a1 - pos;
        const centreAlong = pos + w / 2; pos += w + 0.012;
        if (skip && skip(s.name, centreAlong, course)) continue;
        if (gapMask && gapMask(s.name, centreAlong, course)) continue;
        if (cornerOnly && Math.abs(centreAlong) < half - 0.05) continue;
        if (only && only.length === 0) continue;
        const d = depth * (0.9 + rnd() * 0.2);
        const outD = protrude + rnd() * 0.035;
        const size = s.axis === 'x' ? [w, ch * (0.94 + rnd() * 0.1), d] : [d, ch * (0.94 + rnd() * 0.1), w];
        const off = s.fixed + s.out * (0.03 + outD);
        const center = s.axis === 'x' ? [centreAlong, y + (rnd() - 0.5) * 0.012, off] : [off, y + (rnd() - 0.5) * 0.012, centreAlong];
        const localDark = darken + (gapMask ? (gapMask(s.name, centreAlong, course + 10) || 0) : 0);
        addStone(mesh, rnd, { center, size, rotY: s.axis === 'x' ? (rnd() - 0.5) * 2 : 90 + (rnd() - 0.5) * 2, darken: Math.min(1, localDark), tiltX: (rnd() - 0.5) * 1.6, palette });
        count += 1;
      }
    }
  }
  return count;
}

/** Corner posts on stone pads + top belt beams + optional diagonal braces (rectangular footprint). */
export function addPostsAndBeams(mesh, rnd, { halfW, halfD, y0, top, posts = true, pads = true, beams = ['front', 'back', 'right', 'left'], braces = true, charred = 0, postTilt = {}, postSize = 0.30, padSize = 0.48, palette = PAL, beamExt = 0.16 }) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * halfW, z = sz * halfD;
    if (pads) {
      const c = vary(palette.stoneDark, rnd, 0.08);
      addBox(mesh, { center: [x, 0.20, z], size: [padSize, 0.40, padSize], bevel: 0.04, color: mixc(c, palette.stone[0], 0.5), edgeColor: scalec(palette.stone[2], 0.95) });
    }
    if (posts) {
      const tilt = postTilt[`${sx},${sz}`] || [0, 0];
      const c = charred > 0 ? mixc(palette.timber, palette.char, clamp01(charred)) : vary(palette.timber, rnd, 0.06);
      const h = top + 0.12 - y0;
      addBox(mesh, { center: [x, y0 + h / 2, z], size: [postSize, h, postSize], bevel: 0.03, color: c, edgeColor: scalec(c, 1.22), basis: eulerBasis([tilt[0], 0, tilt[1]]) });
    }
  }
  const beamY = top - 0.09;
  const bc = charred > 0 ? mixc(palette.timberDark, palette.char, clamp01(charred * 0.8)) : palette.timberDark;
  if (beams.includes('front')) addBeam(mesh, { from: [-halfW - beamExt, beamY, halfD + 0.06], to: [halfW + beamExt, beamY, halfD + 0.06], width: 0.15, height: 0.20, bevel: 0.022, color: vary(bc, rnd, 0.05) });
  if (beams.includes('back')) addBeam(mesh, { from: [-halfW - beamExt, beamY, -halfD - 0.06], to: [halfW + beamExt, beamY, -halfD - 0.06], width: 0.15, height: 0.20, bevel: 0.022, color: vary(bc, rnd, 0.05) });
  if (beams.includes('right')) addBeam(mesh, { from: [halfW + 0.06, beamY, -halfD - beamExt], to: [halfW + 0.06, beamY, halfD + beamExt], width: 0.15, height: 0.20, bevel: 0.022, color: vary(bc, rnd, 0.05) });
  if (beams.includes('left')) addBeam(mesh, { from: [-halfW - 0.06, beamY, -halfD - beamExt], to: [-halfW - 0.06, beamY, halfD + beamExt], width: 0.15, height: 0.20, bevel: 0.022, color: vary(bc, rnd, 0.05) });
  if (braces && !isLod1()) {
    const braceC = charred > 0 ? mixc(palette.timberDark, palette.char, clamp01(charred)) : palette.timberDark;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const px = sx * halfW, pz = sz * halfD;
      addBeam(mesh, { from: [px - sx * 0.16, top - 0.20, pz + sz * 0.15], to: [px - sx * 0.92, top - 0.74, pz + sz * 0.115], width: 0.11, height: 0.11, bevel: 0.018, color: vary(braceC, rnd, 0.05), up: [0, 0, 1] });
      addBeam(mesh, { from: [px + sx * 0.20, top - 0.20, pz - sz * 0.16], to: [px + sx * 0.16, top - 0.74, pz - sz * 0.92], width: 0.11, height: 0.11, bevel: 0.018, color: vary(braceC, rnd, 0.05), up: [1, 0, 0] });
    }
  }
}

/** Authored box colliders inside an opening test helper. */
export function boxOverlaps(a, b) {
  return ['x', 'y', 'z'].every((_, k) => a.center[k] - a.size[k] / 2 < b.center[k] + b.size[k] / 2 && a.center[k] + a.size[k] / 2 > b.center[k] - b.size[k] / 2);
}

// ── scene + metadata writer (adapted from gate build_house_01.mjs) ───────────────────────────
export function tscn(assetId, state, colliders, lodDist = 45.0) {
  const name = `${assetId}_${state}`;
  const rootName = `${assetId}_${state}`.split('_').map((s) => s[0].toUpperCase() + s.slice(1)).join('');
  const shapes = colliders.map((c, i) => `[sub_resource type="BoxShape3D" id="BoxShape3D_${i}"]\nsize = Vector3(${c.size.map((v) => +v.toFixed(3)).join(', ')})\n`).join('\n');
  const cols = colliders.map((c, i) => `[node name="Collider${i}" type="CollisionShape3D" parent="StaticBody3D"]\ntransform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, ${c.center.map((v) => +v.toFixed(3)).join(', ')})\nshape = SubResource("BoxShape3D_${i}")\n`).join('\n');
  return `[gd_scene load_steps=${colliders.length + 3} format=3]

[ext_resource type="PackedScene" path="res://${PAIR_REL}/${assetId}/${name}_lod0.glb" id="1_lod0"]
[ext_resource type="PackedScene" path="res://${PAIR_REL}/${assetId}/${name}_lod1.glb" id="2_lod1"]

${shapes}
[node name="${rootName}" type="Node3D"]

[node name="LOD0" parent="." instance=ExtResource("1_lod0")]

[node name="LOD1" parent="." instance=ExtResource("2_lod1")]
visibility_range_begin = ${lodDist.toFixed(1)}

[node name="StaticBody3D" type="StaticBody3D" parent="."]

${cols}`;
}

/**
 * Build every state of an asset: LOD0 + authored far LOD (gltfpack -noq -kn -km -si 1.0),
 * TSCN scenes with box colliders, JSON metadata (Godot folder + layer-1 mirror), layer-1 copies.
 * states: [[stateName, buildFn], ...]; buildFn() => { mesh, height?, colliders }.
 */
export async function emitAsset({ assetId, stateOrder, builders, meta, lodDist = 45.0, roughness = 0.8, budget = 15000, stats = false }) {
  const outL1 = path.join(GATE_MODELS, assetId); const outG = path.join(GODOT_MODELS, assetId);
  fs.mkdirSync(outL1, { recursive: true }); fs.mkdirSync(outG, { recursive: true });
  const fullMeta = {
    asset_id: assetId, kind: 'building', ...meta,
    units: 'metres, +Y up, +Z = door/front side',
    pivot: meta.pivot || 'ground centre of the footprint',
    material: 'one shared white PBR vertex-colour material (roughness 0.8, metallic 0)',
    sampling: ['under_construction', 'intact', 'damaged', 'destroyed'],
    states: {},
  };
  const report = [];
  for (const state of stateOrder) {
    L.lod1 = false; LOD.simple = false;
    const t0 = Date.now();
    const built = builders[state]();
    const mesh = built.mesh;
    for (const t of mesh.tris) for (const p of t.v) if (p[1] < 0) p[1] = 0;
    const b = meshBounds(mesh);
    if (b.min[1] < -0.05) throw new Error(`${assetId}/${state}: geometry below ground (min y ${b.min[1].toFixed(3)})`);
    const name = `${assetId}_${state}`;
    const lod0 = path.join(outG, `${name}_lod0.glb`); const lod1 = path.join(outG, `${name}_lod1.glb`);
    writeColourGlb(lod0, name, [{ name, mesh }], { roughness, generator: `aether pair b1-work-a build ${assetId}` });
    fs.copyFileSync(lod0, path.join(outL1, `${name}_lod0.glb`));
    // authored far LOD: same builder with L.lod1 = true (bevel-free boxes, halved segments, detail dropped)
    L.lod1 = true; LOD.simple = true;
    const low = builders[state]().mesh;
    L.lod1 = false; LOD.simple = false;
    for (const t of low.tris) for (const p of t.v) if (p[1] < 0) p[1] = 0;
    const raw1 = path.join(outL1, `${name}_lod1_raw.glb`);
    writeColourGlb(raw1, name, [{ name, mesh: low }], { roughness, generator: `aether pair b1-work-a LOD1 ${assetId}` });
    gltfpack(raw1, lod1, 1.0);
    fs.copyFileSync(lod1, path.join(outL1, `${name}_lod1.glb`));
    const j1 = readGlb(lod1).json;
    const tris1 = j1.meshes.reduce((s, m) => s + m.primitives.reduce((q, pp) => q + j1.accessors[pp.indices].count / 3, 0), 0);
    fs.writeFileSync(path.join(outG, `${name}.tscn`), tscn(assetId, state, built.colliders, lodDist));
    fs.copyFileSync(path.join(outG, `${name}.tscn`), path.join(outL1, `${name}.tscn`));
    const size = b.size.map((v) => +v.toFixed(2));
    fullMeta.states[state] = {
      scene: `res://${PAIR_REL}/${assetId}/${name}.tscn`,
      glb_lod0: `res://${PAIR_REL}/${assetId}/${name}_lod0.glb`,
      glb_lod1: `res://${PAIR_REL}/${assetId}/${name}_lod1.glb`,
      lod1_begin_distance_m: lodDist,
      triangles_lod0: mesh.tris.length, triangles_lod1: tris1,
      bounds_min: b.min.map((v) => +v.toFixed(3)), bounds_max: b.max.map((v) => +v.toFixed(3)),
      size, height: +b.max[1].toFixed(2),
      colliders: built.colliders.map((c) => ({ type: 'box', center: c.center, size: c.size })),
    };
    report.push({ state, tris: mesh.tris.length, tris1, raw1: low.tris.length, bounds: [b.min.map((v) => +v.toFixed(2)), b.max.map((v) => +v.toFixed(2))], colliders: built.colliders.length, seconds: +((Date.now() - t0) / 1000).toFixed(1) });
    if (mesh.tris.length > budget) console.warn(`  WARNING ${assetId}/${state}: ${mesh.tris.length} tris exceeds budget ${budget}`);
  }
  const metaText = JSON.stringify(fullMeta, null, 2) + '\n';
  fs.writeFileSync(path.join(outG, `${assetId}.json`), metaText);
  fs.writeFileSync(path.join(outL1, `${assetId}.json`), metaText);
  console.log(`${assetId} built:`);
  for (const r of report) console.log(`  ${r.state.padEnd(19)} tris ${String(r.tris).padStart(5)} (budget ${budget})  lod1 ${String(r.tris1).padStart(5)} (raw ${r.raw1})  bounds ${JSON.stringify(r.bounds)}  colliders ${r.colliders}  ${r.seconds}s`);
  void stats; void stateOrder;
  return { meta: fullMeta, report };
}
