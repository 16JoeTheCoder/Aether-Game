// lib_f1.mjs — Pair F1 (World) build library. Reuses the gate libs read-only (../../gate/) and adds:
// world palette, Fantasy Props MegaKit loader, structural/prop geometry helpers, far-LOD kit swaps,
// generic variant emitter (GLB lod0 + authored/gltfpacked lod1 + Godot scene + metadata row), and a
// GLB triangle reader used by the village assembler. Nothing here writes into aether/ outside pairs/.
import fs from 'node:fs';
import path from 'node:path';
import {
  HERE as GATE_HERE, ASSETS, WORKTREE, writeGlb, readGlb, ColourMesh, addBox, addBeam, addBlob, addSpike, addCrystal, addTube, addPoly,
  hex, mixc, scalec, addc, clampc, hash3, rng, eulerBasis, applyBasis, vadd, vsub, vmul, vlen, vnorm, vcross, vdot, vlerp, meshBounds, DEG,
  writeColourGlb, gltfpack, LOD, decodePng, samplePng, s2l, srgb8,
} from '../../gate/lib_gate.mjs';
import { addKit, kitTris, placement } from '../../gate/lib_megakit.mjs';

export {
  ASSETS, WORKTREE, writeGlb, readGlb, ColourMesh, addBox, addBeam, addBlob, addSpike, addCrystal, addTube, addPoly,
  hex, mixc, scalec, addc, clampc, hash3, rng, eulerBasis, applyBasis, vadd, vsub, vmul, vlen, vnorm, vcross, vdot, vlerp, meshBounds, DEG,
  writeColourGlb, gltfpack, LOD, addKit, kitTris, placement,
};

export const PAIR_TOOLS = path.join(ASSETS, 'tools', 'asset-pipeline', 'pairs', 'f1-world-a');
export const PAIR_L1 = path.join(ASSETS, 'models', 'pairs', 'f1-world-a');
export const PAIR_GODOT = path.join(WORKTREE, 'aether', 'assets', 'models', 'pairs', 'f1-world-a');
export const RES_BASE = 'res://assets/models/pairs/f1-world-a';
export const FW_RES_BASE = 'res://assets/models/pairs/f1-world-a';
export const GATE_RES = 'res://assets/models/pairs/gate/house_01';
export const NO_LOD = process.argv.includes('--no-lod');

// ── LOD1 switch (live object so builders read W.lod1) ───────────────────────────────────────────
export const W = { lod1: false };
export function setLod1(v) { W.lod1 = v; LOD.simple = v; }

// ── SHARED WORLD PALETTE (Qwen: edit colours here) ──────────────────────────────────────────────
export const P = {
  timber: hex('#5e4128'), timberDark: hex('#3f2c1b'), timberLight: hex('#6a4c2e'), timberGrey: hex('#4e453a'),
  char: hex('#221b17'), charMid: hex('#3a2c22'), soot: hex('#16130f'), cutWood: hex('#8a6a40'), plankPale: hex('#6a5236'),
  stone: [hex('#5f584d'), hex('#524c43'), hex('#6a6357'), hex('#575148'), hex('#46413a')], stoneMoss: hex('#4d5642'), stoneDark: hex('#3a352e'), mortar: hex('#322d27'), step: hex('#5b554b'),
  roofTile: hex('#5f2c22'), roofTileDark: hex('#3f1d16'), moss: hex('#47523a'), mossLight: hex('#556040'),
  iron: hex('#33353b'), ironDark: hex('#23252a'), ironLight: hex('#63666d'),
  glass: hex('#22344a'), lamp: hex('#e08720'), lampCore: hex('#f4b040'), aether: hex('#7fe0ee'), rune: hex('#9fe9ff'),
  clay: hex('#a5673f'), clayLight: hex('#c28252'), clayDark: hex('#7a4a2c'), straw: hex('#7a6034'), strawDark: hex('#6a5430'),
  leaf: hex('#4f7a36'), leafLight: hex('#6e9a44'), leafDark: hex('#36592a'),
  flowerA: hex('#e0c44a'), flowerB: hex('#cc5f7c'), flowerC: hex('#ece4d2'),
  clothRed: hex('#7a2c26'), clothBlue: hex('#2c4460'), clothMustard: hex('#8a6a28'), clothDye: hex('#4e2233'), clothPale: hex('#a89878'), clothGreen: hex('#47624a'),
  plasterDirty: hex('#9a8c72'), ash: hex('#3c3835'), rope: hex('#9c8457'), snow: hex('#dfe4e6'),
  bone: hex('#cfc4a8'), gold: hex('#8a6a2c'), wax: hex('#efe2c2'),
};
export const STONE = () => P.stone;

// ── small helpers ───────────────────────────────────────────────────────────────────────────────
export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const pick = (arr, r) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];
export const vary = (c, rnd, amt = 0.1) => scalec(c, 1 - amt + rnd() * amt * 2);
export const round3 = (v) => (typeof v === 'number' ? +v.toFixed(3) : v.map((x) => +x.toFixed(3)));

/** Local basis for a yaw (deg, right-handed +Y) around +Y. */
export function yawBasis(deg) { const a = deg * DEG, c = Math.cos(a), s = Math.sin(a); return [[c, 0, s], [0, 1, 0], [-s, 0, c]]; }
/** Transform a point by (x,y,z,rotY deg) — same convention as lib_megakit placement(). */
export function xfPoint(p, x, z, rotY = 0) { const a = rotY * DEG, c = Math.cos(a), s = Math.sin(a); return [p[0] * c + p[2] * s + x, p[1], -p[0] * s + p[2] * c + z]; }
/** Transform a box collider {center,size} by placement; size stays axis-aligned (rotY must be multiple of 90°). */
export function xfBox(c, x, z, rotY = 0) {
  const r = (((rotY % 360) + 360) % 360);
  const swap = Math.abs(r - 90) < 1 || Math.abs(r - 270) < 1;
  const p = xfPoint(c.center, x, z, rotY);
  return { center: round3(p), size: swap ? [c.size[2], c.size[1], c.size[0]] : c.size.slice() };
}

// ── Fantasy Props MegaKit loader (read-only) ────────────────────────────────────────────────────
const FP_DIR = path.join(ASSETS, 'fresh untouched assets', '3D Models', 'Fantasy Props MegaKit', 'Exports', 'glTF');
const COMP = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const TYPE_N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
function readAcc(g, bin, index) {
  const a = g.accessors[index], view = g.bufferViews[a.bufferView], n = TYPE_N[a.type], size = COMP[a.componentType];
  const stride = view.byteStride || n * size, base = (view.byteOffset || 0) + (a.byteOffset || 0);
  const rd = { 5120: (o) => bin.readInt8(o), 5121: (o) => bin.readUInt8(o), 5122: (o) => bin.readInt16LE(o), 5123: (o) => bin.readUInt16LE(o), 5125: (o) => bin.readUInt32LE(o), 5126: (o) => bin.readFloatLE(o) }[a.componentType];
  const out = new Array(a.count);
  for (let i = 0; i < a.count; i += 1) { const row = new Array(n); for (let c = 0; c < n; c += 1) row[c] = rd(base + i * stride + c * size); out[i] = row; }
  return out;
}
const fpImg = new Map(); const fpCache = new Map();
function fpImage(uri) { if (!fpImg.has(uri)) { const f = path.join(FP_DIR, uri); fpImg.set(uri, fs.existsSync(f) ? decodePng(f) : null); } return fpImg.get(uri); }
export function fpTris(name) {
  if (fpCache.has(name)) return fpCache.get(name);
  const file = path.join(FP_DIR, `${name}.gltf`);
  if (!fs.existsSync(file)) throw new Error(`Fantasy Props part not found: ${name}`);
  const g = JSON.parse(fs.readFileSync(file, 'utf8'));
  const bin = fs.readFileSync(path.join(FP_DIR, g.buffers[0].uri));
  const out = [];
  for (const mesh of g.meshes) for (const prim of mesh.primitives) {
    const pos = readAcc(g, bin, prim.attributes.POSITION), uv = prim.attributes.TEXCOORD_0 !== undefined ? readAcc(g, bin, prim.attributes.TEXCOORD_0) : null;
    const idx = readAcc(g, bin, prim.indices).map((r) => r[0]);
    const mat = g.materials[prim.material] || { name: 'none' };
    const pbr = mat.pbrMetallicRoughness || {};
    let img = null;
    if (pbr.baseColorTexture && uv) { const t = g.textures[pbr.baseColorTexture.index]; const im = g.images[t.source]; img = fpImage(im.uri); }
    const fallback = srgb8(150, 140, 125);
    for (let i = 0; i < idx.length; i += 3) {
      const ia = idx[i], ib = idx[i + 1], ic = idx[i + 2];
      const p0 = pos[ia], p1 = pos[ib], p2 = pos[ic];
      if (vlen(vcross(vsub(p1, p0), vsub(p2, p0))) < 1e-10) continue;
      let col = fallback;
      if (img && uv) { const u = (uv[ia][0] + uv[ib][0] + uv[ic][0]) / 3, v = (uv[ia][1] + uv[ib][1] + uv[ic][1]) / 3; const s = samplePng(img, u, v, [150, 140, 125]); col = [s2l(s[0] / 255), s2l(s[1] / 255), s2l(s[2] / 255)]; }
      else if (pbr.baseColorFactor) { const f = pbr.baseColorFactor; col = [f[0], f[1], f[2]]; }
      out.push({ p: [p0, p1, p2], c: col, mat: mat.name });
    }
  }
  fpCache.set(name, out);
  return out;
}
/** Append a Fantasy Props MegaKit part with placement {x,y,z,rotY,scale}. */
export function addFP(dst, name, place = {}, { colorFn = null, filter = null } = {}) {
  const fn = placement(place); let added = 0;
  for (const t of fpTris(name)) {
    let [a, b, c] = t.p.map(fn); const centroid = vmul(vadd(vadd(a, b), c), 1 / 3);
    if (filter && !filter(centroid, t.mat)) continue;
    let col = t.c; if (colorFn) col = colorFn(t.c, t.mat, centroid);
    dst.tri(a, b, c, col); added += 1;
  }
  return added;
}

// ── kit colour grading (mirrors gate house_01 so materials stay shared) ─────────────────────────
export function kitColor(scorch = null) {
  return (col, mat, c) => {
    let out = col;
    if (mat === 'MI_RoundTiles') {
      // weathered red-brown tile ramp: crevice dark → face → worn highlight, per-tile tone shift
      const lum = (col[0] + col[1] + col[2]) / 3;
      const n = hash3(c[0] * 1.7, c[1] * 1.7, c[2] * 1.7);
      if (col[1] > col[0] * 0.72 && col[1] > col[2] * 1.5) out = scalec(mixc(P.moss, P.stoneMoss, 0.35 + n * 0.4), 0.85 + n * 0.3);
      else {
        out = mixc(P.roofTileDark, P.roofTile, clamp01(lum * 1.9));
        out = mixc(out, mixc(P.roofTile, P.straw, 0.4), smooth(0.42, 0.75, lum) * 0.45);
        out = scalec(out, 0.86 + n * 0.28);
      }
    } else if (mat === 'MI_Plaster') { const n = hash3(c[0] * 1.3 + 4, c[1] * 1.3, c[2] * 1.3); out = scalec(mixc(out, P.plasterDirty, 0.3), 0.96 + n * 0.08); }
    else if (mat === 'MI_WindowGlass') out = P.glass;
    else if (mat === 'MI_WoodTrim' || mat === 'MI_WoodTrim_Wear') out = scalec(out, 0.84);
    else if (mat === 'MI_UnevenBrick' || mat === 'MI_Brick' || mat === 'MI_RedBrick') { const n = hash3(c[0] * 2.9, c[1] * 2.9, c[2] * 2.9); out = scalec(mixc(out, P.stone[1], 0.18), 0.86 + n * 0.2); }
    else if (mat === 'MI_RockTrim') out = mixc(out, P.stone[1], 0.25);
    const ao = 0.76 + 0.24 * smooth(0.0, 1.2, c[1]);
    out = scalec(out, ao * (0.95 + 0.09 * hash3(c[0] * 2.1, c[1] * 2.3, c[2] * 2.7)));
    if (scorch) out = scorch(out, mat, c);
    return clampc(out);
  };
}
export const scorchAt = (point, radius, strength = 1) => (col, _mat, c) => {
  if (!point) return col;
  const d = vlen(vsub(c, point)); const k = (1 - smooth(radius * 0.25, radius, d)) * strength;
  if (k <= 0) return col;
  return mixc(col, mixc(P.char, P.soot, hash3(c[0] * 5, c[1] * 5, c[2] * 5)), k * 0.92);
};
/** Per-vertex painterly grading over kit tris added since `start`: grime at the base, low-freq
 *  mottle, worn top edges and desaturated moss on shaded lower faces. Material step only. */
export function gradeKit(mesh, start, { moss = 0.0, grime = 0.3, repaint = null } = {}) {
  for (let i = start; i < mesh.tris.length; i += 1) {
    const t = mesh.tris[i];
    t.c = t.v.map((p, k) => {
      const n = t.n[k];
      let c = t.c[k];
      if (repaint && !(c[0] > c[1] * 1.5 && c[1] > c[2] * 1.5)) {
        // procedural base kills per-tri texture-sampling facets on big kit panels (wood trim keeps its colour)
        const cell = hash3(Math.floor(p[0] * 1.6) * 3.7, Math.floor(p[1] * 1.6) * 2.9, Math.floor(p[2] * 1.6) * 4.1);
        const base = repaint === 'plaster' ? mixc(P.plasterDirty, P.stone[2], 0.3 + cell * 0.25) : mixc(P.stone[0], P.stone[4], cell);
        c = mixc(base, c, 0.05);
        if (repaint === 'brick') {
          // mortar courses + staggered vertical joints, interpolated per vertex
          const course = Math.floor(p[1] / 0.42), fy = (p[1] / 0.42) % 1;
          if (fy < 0.14) c = scalec(c, 0.72);
          const fx = ((p[0] + p[2] + (course % 2) * 0.31) / 0.62) % 1;
          if (fx < 0.09) c = scalec(c, 0.8);
        }
      }
      const g = 1 - grime * (1 - smooth(0.15, 1.7, p[1]));
      const mot = 0.93 + 0.14 * hash3(Math.floor(p[0] * 2.3) * 1.7, Math.floor(p[1] * 2.3) * 1.3, Math.floor(p[2] * 2.3) * 1.9);
      c = scalec(c, g * mot);
      if (n[1] > 0.55) c = scalec(c, 1.08); // worn sunlit top edges
      if (moss > 0 && n[1] < 0.35 && p[1] < 1.35) c = mixc(c, P.stoneMoss, moss * (1 - smooth(0.4, 1.35, p[1])));
      // kit moss patches on roofs: mottle per vertex so they stop reading as flat paint
      if (c[1] > c[0] * 1.05 && c[1] > c[2] * 1.15) c = mixc(c, P.roofTileDark, 0.2 + 0.35 * hash3(Math.floor(p[0] * 3.1) * 1.3, Math.floor(p[1] * 3.1) * 1.7, Math.floor(p[2] * 3.1) * 1.9));
      return clampc(c);
    });
  }
}
/** Merge a sub-mesh into dst rotated by `basis` about `pivot` then translated by `offset`
 *  (keeps per-vertex colours; ColourMesh.transform would drop them). */
export function xfMerge(dst, src, basis, pivot = [0, 0, 0], offset = [0, 0, 0]) {
  for (const t of src.tris) dst.tris.push({
    v: t.v.map((p) => vadd(offset, vadd(pivot, applyBasis(basis, vsub(p, pivot))))),
    n: t.n.map((n) => applyBasis(basis, n)),
    c: t.c,
  });
}
/** Cheap far-LOD stand-ins for heavy kit parts. Returns true when it handled the part. */
export function kitLodSwap(mesh, name, place = {}) {
  if (!W.lod1) return false;
  const x = place.x ?? 0, y = place.y ?? 0, z = place.z ?? 0, r = place.rotY ?? 0;
  if (name === 'Window_Wide_Round1' || name === 'Window_Thin_Round1') { addBox(mesh, { center: [x, y + 1.85, z], size: [0.9, 1.1, 0.1], bevel: 0, color: P.glass, basis: yawBasis(r) }); return true; }
  if (name === 'Door_4_Round' || name === 'Door_8_Round' || name === 'Door_1_Round') { addBox(mesh, { center: [x + 0.52, y + 1.12, z], size: [1.05, 2.15, 0.1], bevel: 0, color: P.timberDark }); return true; }
  if (name === 'Prop_Chimney' || name === 'Prop_Chimney2') { addBox(mesh, { center: [x, y + 1.55, z], size: [0.9, 3.1, 0.9], bevel: 0, color: P.stone[1] }); return true; }
  if (name.startsWith('Roof_RoundTiles_')) {
    // sloped roof slab pair: parse A x B footprint, ridge along Z
    const [, a, b] = name.match(/Roof_RoundTiles_(\d+)x(\d+)/);
    const half = +a / 2 + 0.15, len = +b / 2 + 0.15, rise = +a * 0.74;
    for (const s of [-1, 1]) {
      // basis: x along slope (eave low, ridge high), y = outward normal, z = length
      const ang = Math.atan2(rise, half);
      const bx = [Math.cos(ang) * s, -Math.sin(ang), 0], by = [Math.sin(ang) * s, Math.cos(ang), 0], bz = [0, 0, 1];
      addBox(mesh, { center: [x + s * half / 2, y + rise / 2 + 0.25, z], size: [Math.hypot(half, rise), 0.22, len * 2], bevel: 0, color: P.roofTileDark, basis: [bx, by, bz] });
    }
    return true;
  }
  if (name === 'Roof_Tower_RoundTiles') {
    addSpike(mesh, { at: [x, y + 0.2, z], dir: [0, 1, 0], len: 5.2, r: 3.0, sides: 8, color: P.roofTileDark });
    return true;
  }
  if (name.startsWith('Roof_Front_Brick')) return true; // gable wall face is covered by the roof slabs at LOD distance
  return false;
}
/** Add a MegaKit part with optional colourFn + far-LOD swap. */
export function kit(mesh, name, place = {}, { tint = null, filter = null, noSwap = false } = {}) {
  if (!noSwap && kitLodSwap(mesh, name, place)) return 1;
  return addKit(mesh, name, place, { colorFn: tint, filter });
}
/** Add a Fantasy Props part with far-LOD substitutions. */
export function fp(mesh, name, place = {}, { colorFn = null, noSwap = false } = {}) {
  if (!noSwap && W.lod1) {
    const x = place.x ?? 0, y = place.y ?? 0, z = place.z ?? 0, r = place.rotY ?? 0, s = place.scale ?? 1, B = yawBasis(r);
    if (name === 'Banner_1' || name === 'Banner_2') { addBox(mesh, { center: xfPoint([0.8 * s, 0.2 * s, 0], x, z, r), size: [1.5 * s, 1.3 * s, 0.05], bevel: 0, color: P.clothRed, basis: B }); return 1; }
    if (name === 'Crate_Wooden') { addBox(mesh, { center: [x, y + 0.55 * s, z], size: [1.08 * s, 1.1 * s, 1.1 * s], bevel: 0, color: P.timberGrey, basis: B }); return 1; }
    if (name === 'Barrel') { addBox(mesh, { center: [x, y + 0.45 * s, z], size: [0.66 * s, 0.9 * s, 0.66 * s], bevel: 0, color: P.timber, basis: B }); return 1; }
    if (name === 'Workbench') { addBox(mesh, { center: [x, y + 0.45 * s, z], size: [2.0 * s, 0.9 * s, 1.0 * s], bevel: 0, color: P.timber, basis: B }); return 1; }
    if (name === 'Torch_Metal' || name === 'Lantern_Wall') { addBlob(mesh, { center: [x, y + (name === 'Lantern_Wall' ? 0.9 : 0.35) * s, z], radii: 0.16 * s, seg: 5, rings: 3, color: P.lamp }); return 1; }
    if (name === 'Stall_Empty') { addBox(mesh, { center: [x, y + 1.3 * s, z], size: [1.9 * s, 2.6 * s, 0.9 * s], bevel: 0, color: P.timber, basis: B }); return 1; }
    if (name === 'Shield_Wooden' || name === 'Dummy' || name === 'WeaponStand' || name === 'Cauldron' || name === 'Anvil') return 1;
  }
  return addFP(mesh, name, place, { colorFn, noSwap });
}

// ── GEOMETRY HELPERS (real bevelled geometry; LOD1 drops bevels and detail) ─────────────────────
export function addLathe(mesh, { x = 0, y = 0, z = 0, profile, sides = 10, phase = 0, colFn, capTop = true, capBottom = true }) {
  if (LOD.simple) sides = Math.min(6, sides);
  const ring = (r, py) => Array.from({ length: sides }, (_, i) => { const a = phase + (i / sides) * Math.PI * 2; return [x + r * Math.sin(a), y + py, z + r * Math.cos(a)]; });
  const rings = profile.map(([r, py]) => ring(r, py));
  for (let b = 0; b + 1 < profile.length; b += 1) for (let i = 0; i < sides; i += 1) {
    const j = (i + 1) % sides;
    mesh.quad(rings[b][i], rings[b][j], rings[b + 1][j], rings[b + 1][i], colFn ? colFn(b, i) : P.timber);
  }
  for (let i = 1; i + 1 < sides; i += 1) {
    if (capBottom && profile[0][0] > 1e-6) mesh.tri([x, y + profile[0][1], z], rings[0][i + 1], rings[0][i], colFn ? colFn(-1, i) : P.timberDark);
    if (capTop && profile.at(-1)[0] > 1e-6) mesh.tri([x, y + profile.at(-1)[1], z], rings.at(-1)[i], rings.at(-1)[i + 1], colFn ? colFn(profile.length, i) : P.timberLight);
  }
}
export function addStone(mesh, rnd, { center, size, color = null, bevel = 0.024, rotY = 0, darken = 0, tilt = 0 }) {
  const col = scalec(vary(color ?? pick(P.stone, rnd()), rnd, 0.06), 1 - darken);
  const B = yawBasis(rotY + (rnd() - 0.5) * tilt);
  addBox(mesh, { center, size, bevel, color: ({ axis, s }) => (axis === 1 ? scalec(col, s > 0 ? 0.78 : 0.6) : scalec(col, 0.9 + 0.12 * hash3(axis * 2.3, s * 1.1, 5.7))), edgeColor: scalec(col, 1.02), basis: B });
}
export function addBarrel(mesh, rnd, x, z, { r = 0.3, h = 0.76, rot = 0, y = 0, col = null } = {}) {
  const base = vary(col ?? P.timber, rnd, 0.08);
  const sides = W.lod1 ? 6 : 10;
  addLathe(mesh, { x, y, z, sides, phase: rot, profile: [[r * 0.86, 0], [r, h * 0.28], [r * 0.94, h * 0.5], [r, h * 0.72], [r * 0.86, h]], colFn: (b, i) => scalec(vary(base, rnd, 0.08), i % 2 ? 0.94 : 1.04) });
  if (!W.lod1) for (const t of [0.14, 0.82]) addLathe(mesh, { x, y: y + h * t, z, sides: 10, phase: rot, profile: [[r * 0.99, 0], [r * 1.02, h * 0.05], [r * 0.99, h * 0.1]], colFn: () => P.iron, capTop: false, capBottom: false });
}
export function addCrate(mesh, rnd, x, y, z, { w = 0.8, h = 0.8, d = 0.8, rotY = 0, col = null } = {}) {
  const B = yawBasis(rotY); const base = vary(col ?? P.plankPale, rnd, 0.08);
  addBox(mesh, { center: [x, y + h / 2, z], size: [w, h, d], bevel: 0.025, color: base, edgeColor: scalec(base, 1.14), basis: B });
  if (!W.lod1) for (const sx of [-1, 1]) for (const sz of [-1, 1]) addBox(mesh, { center: xfPoint([sx * w / 2, h / 2, sz * d / 2], x, z, rotY), size: [0.07, h + 0.04, 0.07], bevel: 0.01, color: P.timberDark, basis: B });
}
export function addSack(mesh, rnd, x, z, { s = 1, y = 0, rotY = 0, col = null } = {}) {
  const c = vary(col ?? P.straw, rnd, 0.08);
  addBlob(mesh, { center: [x, y + 0.26 * s, z], radii: [0.34 * s, 0.3 * s, 0.26 * s], seg: 7, rings: 4, rot: [0, rotY, 8], floor: y, color: c, colorFn: (p, n) => scalec(c, 0.78 + 0.3 * clamp01(n[1] * 0.5 + 0.5)) });
  if (!W.lod1) addBox(mesh, { center: [x + 0.05 * s, y + 0.56 * s, z], size: [0.16 * s, 0.1 * s, 0.14 * s], bevel: 0.02, color: P.rope, basis: yawBasis(rotY) });
}
export function addLadder(mesh, rnd, { from, to, width = 0.46, rungs = 7 }) {
  // from/to = foot/top centre [x,y,z]; rung plane faces +Z-ish (use axis from foot to top, side = cross(up, d))
  const d = vsub(to, from), len = vlen(d), u = vnorm(d);
  let side = vnorm(vcross([0, 1, 0], u)); if (vlen(side) < 0.2) side = [1, 0, 0];
  for (const s of [-1, 1]) { const off = vmul(side, s * width / 2); addBeam(mesh, { from: vadd(from, off), to: vadd(to, off), width: 0.06, height: 0.06, bevel: 0.01, color: vary(P.timber, rnd, 0.06) }); }
  if (!W.lod1) for (let i = 1; i <= rungs; i += 1) { const p = vlerp(from, to, i / (rungs + 1)); addBox(mesh, { center: p, size: [width, 0.045, 0.05], bevel: 0.008, color: vary(P.timberLight, rnd, 0.07), basis: [side, u, vcross(side, u)] }); }
  void len;
}
/** Hanging iron lantern (warm glow glass). `at` = top hook point. */
export function addLantern(mesh, at, { s = 1, glow = P.lamp, ring = true } = {}) {
  const [x, y, z] = at;
  if (!W.lod1) {
    addBox(mesh, { center: [x, y - 0.06 * s, z], size: [0.05, 0.14 * s, 0.05], bevel: 0.008, color: P.iron });
    addLathe(mesh, { x, y: y - 0.34 * s, z, sides: 4, phase: Math.PI / 4, profile: [[0.17 * s, 0], [0.21 * s, 0.05 * s], [0.11 * s, 0.2 * s]], colFn: (b) => (b === 1 ? P.ironLight : P.iron), capTop: false, capBottom: false });
  }
  addBox(mesh, { center: [x, y - 0.25 * s, z], size: [0.2 * s, 0.22 * s, 0.2 * s], bevel: 0.02, color: mixc(glow, P.lampCore, 0.25), edgeColor: mixc(glow, P.lampCore, 0.55), skipBottom: false });
  addBox(mesh, { center: [x, y - 0.375 * s, z], size: [0.24 * s, 0.05 * s, 0.24 * s], bevel: 0.012, color: P.iron });
  if (!W.lod1) for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) addBox(mesh, { center: [x + sx * 0.1 * s, y - 0.25 * s, z + sz * 0.1 * s], size: [0.03, 0.24 * s, 0.03], bevel: 0.005, color: P.ironDark });
  void ring;
}
/** Tall timber lantern post (village lighting; "lanterns shut" = glow colour in metadata state). */
export function addLanternPost(mesh, rnd, x, z, { h = 3.1, rotY = 0, cloth = null, base = true, s = 1 } = {}) {
  const B = yawBasis(rotY);
  if (base) { addStone(mesh, rnd, { center: [x, 0.16, z], size: [0.62, 0.32, 0.62], rotY, color: P.stone[1] }); addStone(mesh, rnd, { center: [x, 0.44, z], size: [0.46, 0.24, 0.46], rotY, color: P.stone[0] }); }
  const y0 = base ? 0.56 : 0;
  addBox(mesh, { center: [x, (y0 + h) / 2, z], size: [0.17, h - y0, 0.17], bevel: 0.025, color: P.timber, edgeColor: scalec(P.timber, 1.08), basis: B });
  if (!W.lod1) for (const t of [0.32, 0.68]) addBox(mesh, { center: [x, y0 + (h - y0) * t, z], size: [0.21, 0.07, 0.21], bevel: 0.012, color: P.iron, basis: B });
  // arm along local +X
  const armEnd = xfPoint([0.72, h - 0.12, 0], x, z, rotY);
  addBeam(mesh, { from: [x, h - 0.12, z], to: armEnd, width: 0.11, height: 0.11, bevel: 0.02, color: P.timberDark });
  if (!W.lod1) addBeam(mesh, { from: [x, h - 0.85, z], to: xfPoint([0.5, h - 0.14, 0], x, z, rotY), width: 0.07, height: 0.07, bevel: 0.012, color: P.timber });
  addLantern(mesh, [armEnd[0], armEnd[1] - 0.02, armEnd[2]], { s: 0.9 * s });
  // cap
  addBox(mesh, { center: [x, h + 0.06, z], size: [0.3, 0.09, 0.3], bevel: 0.02, color: P.iron, basis: B });
  if (!W.lod1) addSpike(mesh, { at: [x, h + 0.1, z], dir: [0, 1, 0], len: 0.24, r: 0.09, sides: 4, color: P.ironLight });
  if (cloth) {
    // pennant: 3 vertical strips with a wind ripple, double-sided, graded tones
    const cols = 3, rows = 2;
    const pt = (u, v, off) => {
      const lx = -0.1 - u * 0.42, ly = h - 0.35 - v * 0.8;
      const rip = Math.sin(u * Math.PI * 1.6 + v * 2.2) * 0.05 * u;
      return xfPoint([lx, ly, 0.06 + off + rip], x, z, rotY);
    };
    for (const off of [0, 0.035]) {
      const base = off ? scalec(cloth, 0.78) : cloth;
      for (let i = 0; i < cols; i += 1) for (let j = 0; j < rows; j += 1) {
        const u0 = i / cols, u1 = (i + 1) / cols, v0 = j / rows, v1 = (j + 1) / rows;
        const cc = scalec(base, 0.88 + 0.16 * hash3(i * 3.1, j * 1.7, off * 40));
        const A = pt(u0, v0, off), B = pt(u1, v0, off), C = pt(u1, v1, off), D = pt(u0, v1, off);
        if (off) mesh.quad(A, B, C, D, cc); else mesh.quad(A, D, C, B, cc);
      }
    }
    const b = pt(0, 1, 0), c = pt(1, 1, 0), tail = xfPoint([-0.31, h - 1.42, 0.06], x, z, rotY);
    mesh.tri(b, tail, c, scalec(cloth, 0.7)); mesh.tri(c, tail, b, scalec(cloth, 0.7));
  }
}
/** Banner / standard post with a hanging dyed cloth + emblem diamond. */
export function addBannerPost(mesh, rnd, x, z, { h = 4.3, rotY = 0, cloth = P.clothRed, emblem = P.clothMustard, trim = true, base = true } = {}) {
  const B = yawBasis(rotY);
  if (base) { addStone(mesh, rnd, { center: [x, 0.2, z], size: [0.72, 0.4, 0.72], rotY, color: P.stone[1] }); addStone(mesh, rnd, { center: [x, 0.5, z], size: [0.5, 0.2, 0.5], rotY, color: P.stone[2] }); }
  const y0 = base ? 0.6 : 0;
  addBox(mesh, { center: [x, (y0 + h) / 2, z], size: [0.15, h - y0, 0.15], bevel: 0.022, color: P.timber, edgeColor: scalec(P.timber, 1.08), basis: B });
  addBox(mesh, { center: [x, h + 0.08, z], size: [0.26, 0.1, 0.26], bevel: 0.02, color: P.gold, basis: B });
  if (!W.lod1) { addSpike(mesh, { at: [x, h + 0.13, z], dir: [0, 1, 0], len: 0.42, r: 0.1, sides: 4, color: P.gold }); }
  const barY = h - 0.35, barL = xfPoint([-0.78, barY, 0.1], x, z, rotY), barR = xfPoint([0.78, barY, 0.1], x, z, rotY);
  addBeam(mesh, { from: barL, to: barR, width: 0.09, height: 0.09, bevel: 0.016, color: P.timberDark });
  // cloth hangs below bar: 4 vertical strips x 2 rows with wind ripple, two faces (reversed winding)
  const barY2 = barY;
  const pt = (u, v, off) => {
    const lx = -0.62 + u * 1.24, ly = -0.05 - v * 1.3;
    const rip = Math.sin(u * Math.PI * 2.2 + v * 1.7) * 0.06 * Math.sin(Math.PI * v * 0.85 + 0.3);
    return xfPoint([lx, barY2 + ly, 0.12 + off + rip], x, z, rotY);
  };
  const cols = 4, rows = 2;
  for (const off of [0, 0.07]) {
    const base = off ? scalec(cloth, 0.8) : cloth;
    for (let i = 0; i < cols; i += 1) for (let j = 0; j < rows; j += 1) {
      const u0 = i / cols, u1 = (i + 1) / cols, v0 = j / rows, v1 = (j + 1) / rows;
      const cc = scalec(base, 0.86 + 0.2 * hash3(i * 2.7, j * 1.9, off * 30));
      const A = pt(u0, v0, off), B = pt(u1, v0, off), C = pt(u1, v1, off), D = pt(u0, v1, off);
      if (off) mesh.quad(A, D, C, B, cc); else mesh.quad(A, B, C, D, cc);
    }
    // swallowtail bottom point
    const bl = pt(0, 1, off), br = pt(1, 1, off), tip = xfPoint([0, barY2 - 1.72, 0.12 + off], x, z, rotY);
    const tc = scalec(base, 0.9);
    if (off) { mesh.tri(br, bl, tip, tc); } else { mesh.tri(bl, br, tip, tc); }
    if (trim) {
      const q = (lx, ly) => xfPoint([lx, barY2 + ly, 0.12 + off + (off ? 0.085 : -0.085)], x, z, rotY);
      const rev = (a, b, c, d) => (off ? mesh.quad(a, d, c, b, emblem) : mesh.quad(a, b, c, d, emblem));
      rev(q(-0.62, -0.05), q(-0.5, -0.05), q(-0.5, -1.35), q(-0.62, -1.35));
      rev(q(0.5, -0.05), q(0.62, -0.05), q(0.62, -1.35), q(0.5, -1.35));
      rev(q(-0.62, -1.46), q(-0.5, -1.35), q(0.5, -1.35), q(0.62, -1.46));
    }
  }
  if (!W.lod1) {
    // layered emblem diamond on both faces: outer dye ring, aether field, bright core
    for (const off of [-0.09, 0.16]) {
      const c = xfPoint([0, barY - 0.62, 0.12 + off], x, z, rotY); const r = 0.26; const b = yawBasis(rotY);
      const V = (dx, dy) => vadd(c, vadd(vmul(b[0], dx), vmul(b[1], dy)));
      const dia = (rr, k, col) => { const T = V(0, rr * 1.25), R = V(rr, 0), B = V(0, -rr * 1.25), L = V(-rr, 0);
        if (off > 0.05) { mesh.tri(T, B, R, col); mesh.tri(T, L, B, col); } else { mesh.tri(T, R, B, col); mesh.tri(T, B, L, col); } void k; };
      dia(r, 0, emblem); dia(r * 0.68, 1, P.aether); dia(r * 0.3, 2, P.rune);
    }
  }
}
/** Pointed timber palisade stake from foot `from` to tip `to`. */
export function addStake(mesh, rnd, { from, to, r = 0.1, color = null, tipLen = 0.34 }) {
  const d = vsub(to, from), len = vlen(d), u = vnorm(d); const tipBase = vsub(to, vmul(u, tipLen));
  const col = vary(color ?? P.timber, rnd, 0.1);
  addTube(mesh, { points: [from, tipBase], radii: r, sides: W.lod1 ? 4 : 6, color: col, cap: true });
  addSpike(mesh, { at: tipBase, dir: u, len: tipLen, r: r, sides: W.lod1 ? 4 : 6, color: vary(P.cutWood, rnd, 0.08), cap: false });
  void len;
}
/** Timber barricade (2.6 m wide, local rotY): crossed stakes + rails + rope lashings. Centred at (x,z), facing local +Z. */
export function addBarricade(mesh, rnd, { x = 0, z = 0, rotY = 0, w = 2.6, h = 1.25, stoneFoot = true } = {}) {
  const P0 = (lx, ly, lz) => xfPoint([lx, ly, lz], x, z, rotY);
  const n = W.lod1 ? 3 : 5;
  for (let i = 0; i < n; i += 1) {
    const lx = -w / 2 + (i / (n - 1)) * w + (rnd() - 0.5) * 0.08, lean = (rnd() - 0.5) * 0.12;
    addStake(mesh, rnd, { from: P0(lx, 0, lean), to: P0(lx + (rnd() - 0.5) * 0.1, h + (i % 2) * 0.22, -lean * 2 - 0.12), r: 0.1, tipLen: 0.3 });
  }
  for (const [ly, lz, r] of [[0.45, 0.2, 0.075], [0.95, 0.16, 0.075]]) {
    const rc = vary(P.timber, rnd, 0.1);
    addBeam(mesh, { from: P0(-w / 2 - 0.25, ly, lz), to: P0(w / 2 + 0.25, ly - 0.04, lz), width: r * 2, height: r * 2, bevel: 0.015, color: ({ axis, s }) => (axis === 1 && s > 0 ? scalec(rc, 0.8) : rc), edgeColor: scalec(rc, 1.04) });
  }
  if (!W.lod1) for (let i = 0; i < 3; i += 1) { const lx = -w / 2 + 0.25 + i * (w - 0.5) / 2; for (const ly of [0.45, 0.95]) addBox(mesh, { center: P0(lx, ly, 0.17), size: [0.1, 0.17, 0.21], bevel: 0.02, color: P.rope, basis: yawBasis(rotY) }); }
  if (stoneFoot && !W.lod1) for (const s of [-1, 1]) addStone(mesh, rnd, { center: P0(s * w * 0.32, 0.13, -0.1), size: [0.36, 0.26, 0.3], rotY });
  else if (stoneFoot) for (const s of [-1, 1]) addBox(mesh, { center: P0(s * w * 0.32, 0.13, -0.1), size: [0.36, 0.26, 0.3], bevel: 0, color: P.stone[1] });
}
/** Loose rubble field of stones/rocks/tiles. */
export function addRubble(mesh, rnd, { cx = 0, cz = 0, rx = 1.2, rz = 1.2, count = 14, big = 0.36, small = 0.12, darken = 0.25, soot = 0.25, tiles = 0, tileCol = P.roofTileDark, planks = 0 } = {}) {
  const n = W.lod1 ? Math.max(2, Math.round(count * 0.3)) : count;
  for (let i = 0; i < n; i += 1) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd());
    const x = cx + Math.cos(a) * d * rx, z = cz + Math.sin(a) * d * rz;
    const s = small + rnd() * (big - small) * (1 - d * 0.5);
    const c = mixc(vary(pick(P.stone, rnd()), rnd, 0.08), P.char, soot * rnd());
    if (W.lod1) addBox(mesh, { center: [x, s * 0.42, z], size: [s * 1.7, s * 0.8, s * 1.4], bevel: 0, color: scalec(c, 0.8) });
    else addBlob(mesh, { center: [x, s * 0.55, z], radii: [s, s * 0.62, s * 0.86], seg: 6, rings: 4, rot: [rnd() * 30, rnd() * 360, rnd() * 20], floor: 0, color: scalec(c, 0.82), colorFn: (p, nn) => scalec(c, 0.72 + 0.3 * clamp01(nn[1] * 0.5 + 0.5) - darken * 0.3) });
  }
  const nt = W.lod1 ? 0 : tiles;
  for (let i = 0; i < nt; i += 1) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()); const x = cx + Math.cos(a) * d * rx, z = cz + Math.sin(a) * d * rz;
    addBox(mesh, { center: [x, 0.035 + rnd() * 0.04, z], size: [0.26 + rnd() * 0.1, 0.06, 0.3 + rnd() * 0.1], bevel: 0.015, color: mixc(vary(tileCol, rnd, 0.12), P.char, soot * rnd()), basis: eulerBasis([(rnd() - 0.5) * 18, rnd() * 360, (rnd() - 0.5) * 16]) });
  }
  const nk = W.lod1 ? 0 : planks;
  for (let i = 0; i < nk; i += 1) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()); const x = cx + Math.cos(a) * d * rx, z = cz + Math.sin(a) * d * rz;
    const len = 0.5 + rnd() * 0.9, ang = rnd() * Math.PI * 2;
    addBeam(mesh, { from: [x, 0.05, z], to: [x + Math.cos(ang) * len, 0.05 + rnd() * 0.14, z + Math.sin(ang) * len], width: 0.07, height: 0.06, bevel: 0.01, color: mixc(vary(P.timberGrey, rnd, 0.12), P.char, soot * rnd()) });
  }
}
/** Straight/curved run of stacked stone wall blocks between two ground points. */
export function addStoneRun(mesh, rnd, { from, to, h = 1.2, thick = 0.55, courses = 3, color = null, darken = 0, soot = 0, gap = null, capTop = true }) {
  const d = [to[0] - from[0], to[1] - from[1]], len = Math.hypot(d[0], d[1]); const ang = Math.atan2(-d[1], d[0]) / DEG; // rotY so local X -> dir
  const ch = h / courses;
  for (let c = 0; c < courses; c += 1) {
    const inset = c * 0.035; const bl = Math.max(0.5, len - inset * 2);
    const nb = Math.max(2, Math.round(bl / 0.62));
    for (let i = 0; i < nb; i += 1) {
      const t = (i + 0.5) / nb; if (gap && gap(t, c)) continue;
      const lx = (t - 0.5) * bl, wx = from[0] + (d[0] / len) * (len / 2 + lx), wz = from[1] + (d[1] / len) * (len / 2 + lx);
      const bw = (len / nb) * (0.94 + rnd() * 0.1);
      const col = vary(color ?? pick(P.stone, rnd()), rnd, 0.08);
      addStone(mesh, rnd, { center: [wx, ch * (c + 0.5), wz], size: [bw, ch * 0.97, thick * (1 - c * 0.08) + (rnd() - 0.5) * 0.04], rotY: ang, color: mixc(col, P.char, clamp01(soot * (0.4 + rnd() * 0.6))), darken: darken + (rnd() - 0.5) * 0.05 });
    }
  }
  if (capTop && !W.lod1) {
    // cap stones
    const nc = Math.max(2, Math.round(len / 0.9));
    for (let i = 0; i < nc; i += 1) {
      const t = (i + 0.5) / nc; if (gap && gap(t, courses)) continue;
      const wx = from[0] + d[0] * t, wz = from[1] + d[1] * t;
      addStone(mesh, rnd, { center: [wx, h + 0.08, wz], size: [len / nc * 0.9, 0.17, thick * 0.9], rotY: ang, color: mixc(vary(P.stone[2], rnd, 0.06), P.char, soot * 0.6) });
    }
  }
}
/** Standing carved rune stone with cyan aether band (shrines, signal post, shrine edges). */
export function addRuneStone(mesh, rnd, { x = 0, z = 0, h = 1.7, w = 0.62, rotY = 0, y = 0, rune = true, color = null, lean = 0 } = {}) {
  const B = eulerBasis([0, rotY, lean]);
  const c = vary(color ?? P.stone[2], rnd, 0.06);
  const ctr = [x, y + h / 2, z];
  addBox(mesh, { center: ctr, size: [w, h, w * 0.52], bevel: W.lod1 ? 0 : 0.07, color: ({ axis, s }) => (axis === 1 ? scalec(c, s > 0 ? 1.12 : 0.66) : scalec(c, 0.84 + 0.2 * hash3(axis * 3.1, s * 1.7, 7.3))), edgeColor: scalec(c, 1.1), basis: B });
  // cap follows the lean (rotate about the stone centre, not the cap's own centre)
  addBox(mesh, { center: vadd(ctr, applyBasis(B, [0, h / 2 + 0.05, 0])), size: [w * 0.72, 0.16, w * 0.44], bevel: W.lod1 ? 0 : 0.04, color: scalec(c, 0.9), basis: B });
  if (rune) {
    const f = (lx, ly, lz) => { const p = applyBasis(B, [lx, ly, lz]); return [x + p[0], y + h / 2 + p[1], z + p[2]]; };
    for (const sz of [1, -1]) {
      const qw = (a, b, c, d, col) => (sz > 0 ? mesh.quad(a, d, c, b, col) : mesh.quad(a, b, c, d, col));
      const zz = sz * (w * 0.26 + 0.012);
      qw(f(-0.15, 0.33, zz), f(0.15, 0.33, zz), f(0.15, -0.33, zz), f(-0.15, -0.33, zz), scalec(c, 0.5));
      const z2 = sz * (w * 0.26 + 0.02);
      qw(f(-0.1, 0.28, z2), f(0.1, 0.28, z2), f(0.1, -0.28, z2), f(-0.1, -0.28, z2), P.rune);
      qw(f(-0.2, 0.08, z2), f(0.2, 0.08, z2), f(0.2, -0.08, z2), f(-0.2, -0.08, z2), P.aether);
    }
  }
}
/** Burlap tarp / awning quad strip between 4 corners, with a sag and valley fold. */
export function addTarp(mesh, corners, { col = P.clothPale, sag = 0.12, cells = 4 } = {}) {
  // corners: [a (u0v0), b (u1v0), c (u1v1), d (u0v1)]
  const [a, b, c, d] = corners;
  const at = (u, v) => { const p = vlerp(vlerp(a, b, u), vlerp(d, c, u), v); const s = Math.sin(Math.PI * u) * Math.sin(Math.PI * v) * sag; return [p[0], p[1] - s, p[2]]; };
  const n = W.lod1 ? 1 : cells;
  for (let i = 0; i < n; i += 1) for (let j = 0; j < n; j += 1) {
    const u0 = i / n, u1 = (i + 1) / n, v0 = j / n, v1 = (j + 1) / n;
    const A = at(u0, v0), B = at(u1, v0), C = at(u1, v1), D = at(u0, v1);
    const cc = scalec(col, 0.86 + 0.2 * hash3(i * 1.3, j * 1.7, 0.5));
    mesh.quad(A, B, C, D, cc); mesh.quad(D, C, B, A, scalec(cc, 0.78));
  }
}

// ── GLB triangle reader (vcol, single buffer) for the village assembler ─────────────────────────
export function readVcolTriangles(file) {
  const { json: g, bin } = readGlb(file);
  const tris = [];
  const acc = (index) => {
    const a = g.accessors[index], view = g.bufferViews[a.bufferView], n = TYPE_N[a.type], size = COMP[a.componentType];
    const stride = view.byteStride || n * size, base = (view.byteOffset || 0) + (a.byteOffset || 0);
    const rd = { 5121: (o) => bin.readUInt8(o), 5123: (o) => bin.readUInt16LE(o), 5125: (o) => bin.readUInt32LE(o), 5126: (o) => bin.readFloatLE(o) }[a.componentType];
    const out = new Array(a.count);
    for (let i = 0; i < a.count; i += 1) { const row = new Array(n); for (let c = 0; c < n; c += 1) row[c] = rd(base + i * stride + c * size); out[i] = row; }
    return { a, rows: out };
  };
  for (const mesh of g.meshes) for (const prim of mesh.primitives) {
    const pos = acc(prim.attributes.POSITION).rows, colA = acc(prim.attributes.COLOR_0); const mul = colA.a.normalized ? (colA.a.componentType === 5121 ? 1 / 255 : 1 / 65535) : 1;
    const idx = acc(prim.indices).rows.map((r) => r[0]);
    for (let i = 0; i < idx.length; i += 3) {
      const ia = idx[i], ib = idx[i + 1], ic = idx[i + 2];
      const c = (k) => [colA.rows[k][0] * mul, colA.rows[k][1] * mul, colA.rows[k][2] * mul];
      tris.push({ p: [pos[ia], pos[ib], pos[ic]], c: [c(ia), c(ib), c(ic)] });
    }
  }
  return tris;
}

// ── OUTPUT: GLBs, far LOD, Godot scene, metadata row ────────────────────────────────────────────
export function tscn({ resBase, suffix, rootName, colliders, lod1Distance = 45, extraExt = [] }) {
  const shapes = colliders.map((c, i) => `[sub_resource type="BoxShape3D" id="BoxShape3D_${i}"]\nsize = Vector3(${c.size.map((v) => +v.toFixed(3)).join(', ')})\n`).join('\n');
  const cols = colliders.map((c, i) => `[node name="Collider${i}" type="CollisionShape3D" parent="StaticBody3D"]\ntransform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, ${c.center.map((v) => +v.toFixed(3)).join(', ')})\nshape = SubResource("BoxShape3D_${i}")\n`).join('\n');
  const ex = [`[ext_resource type="PackedScene" path="${resBase}/${suffix}_lod0.glb" id="1_lod0"]`, `[ext_resource type="PackedScene" path="${resBase}/${suffix}_lod1.glb" id="2_lod1"]`, ...extraExt].join('\n');
  return `[gd_scene load_steps=${colliders.length + 3} format=3]

${ex}

${shapes}
[node name="${rootName}" type="Node3D"]

[node name="LOD0" parent="." instance=ExtResource("1_lod0")]

[node name="LOD1" parent="." instance=ExtResource("2_lod1")]
visibility_range_begin = ${lod1Distance.toFixed(1)}

[node name="StaticBody3D" type="StaticBody3D" parent="."]

${cols}`;
}

export function countGlbTris(file) {
  const g = readGlb(file).json; let t = 0;
  for (const m of g.meshes) for (const p of m.primitives) t += g.accessors[p.indices].count / 3;
  return t;
}

/**
 * Build one placeable variant: LOD0 GLB, authored LOD1 (gltfpack -noq -kn -km -si 1.0), scene, copies to layer 1.
 * buildFn() returns { mesh, colliders }. Returns the metadata row for the state.
 */
export async function emitVariant({ assetId, suffix, rootName, resBase, godotDir, l1Dir, buildFn, lod1Distance = 45, roughness = 0.82, generator = 'aether f1-world-a', budget = null }) {
  fs.mkdirSync(godotDir, { recursive: true }); fs.mkdirSync(l1Dir, { recursive: true });
  setLod1(false);
  const built = buildFn(); const mesh = built.mesh;
  for (const t of mesh.tris) for (const p of t.v) if (p[1] < 0) p[1] = 0;
  const b = meshBounds(mesh);
  const lod0 = path.join(godotDir, `${suffix}_lod0.glb`);
  writeColourGlb(lod0, suffix, [{ name: suffix, mesh }], { roughness, generator });
  fs.copyFileSync(lod0, path.join(l1Dir, `${suffix}_lod0.glb`));
  const tris0 = countGlbTris(lod0);
  const lod1 = path.join(godotDir, `${suffix}_lod1.glb`);
  let tris1 = null;
  if (!NO_LOD) {
    setLod1(true);
    const low = buildFn().mesh;
    setLod1(false);
    for (const t of low.tris) for (const p of t.v) if (p[1] < 0) p[1] = 0;
    const raw = path.join(l1Dir, `${suffix}_lod1_raw.glb`);
    writeColourGlb(raw, suffix, [{ name: suffix, mesh: low }], { roughness, generator: `${generator} LOD1` });
    gltfpack(raw, lod1, 1.0);
    fs.copyFileSync(lod1, path.join(l1Dir, `${suffix}_lod1.glb`));
    tris1 = countGlbTris(lod1);
  }
  if (budget && tris0 > budget) throw new Error(`${suffix}: ${tris0} tris exceeds budget ${budget}`);
  const scenePath = path.join(godotDir, `${suffix}.tscn`);
  const cols = built.colliders ?? [];
  fs.writeFileSync(scenePath, tscn({ resBase, suffix, rootName, colliders: cols, lod1Distance }));
  fs.copyFileSync(scenePath, path.join(l1Dir, `${suffix}.tscn`));
  return {
    suffix,
    scene: `${resBase}/${suffix}.tscn`, glb_lod0: `${resBase}/${suffix}_lod0.glb`, glb_lod1: `${resBase}/${suffix}_lod1.glb`,
    lod1_begin_distance_m: lod1Distance,
    triangles_lod0: tris0, triangles_lod1: tris1,
    bounds_min: round3(b.min), bounds_max: round3(b.max), size: round3(b.size), height: +b.max[1].toFixed(2),
    colliders: cols.map((c) => ({ type: 'box', center: round3(c.center), size: round3(c.size) })),
  };
}

export function writeMeta(assetId, meta, godotDir, l1Dir) {
  const text = JSON.stringify(meta, null, 2) + '\n';
  fs.writeFileSync(path.join(godotDir, `${assetId}.json`), text);
  fs.writeFileSync(path.join(l1Dir, `${assetId}.json`), text);
}
