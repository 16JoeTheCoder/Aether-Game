// lib_megakit.mjs — loads Quaternius "Medieval Village MegaKit" glTF parts (read-only source) and
// bakes them to flat-shaded, vertex-coloured triangles by sampling the pack's base-colour PNGs at
// each triangle's UV centroid. Nothing is written into the source pack.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodePng, samplePng, s2l, srgb8, scalec, vadd, vsub, vmul, vcross, vnorm, vlen, DEG } from './lib_civic.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const KIT_ROOT = path.resolve(HERE, '..', '..', '..', '..', 'fresh untouched assets', '3D Models', 'Medieval Village MegaKit');
const GLTF_DIR = path.join(KIT_ROOT, 'glTF');
const TEX_DIR = path.join(KIT_ROOT, 'Textures');

const TEX_FOR_MAT = {
  MI_WoodTrim: 'T_WoodTrim_BaseColor.png',
  MI_WoodTrim_Wear: 'T_WoodTrim_BaseColor.png',
  MI_RockTrim: 'T_RockTrim_BaseColor.png',
  MI_Brick: 'T_Brick_BaseColor.png',
  MI_RedBrick: 'T_RedBrick_BaseColor.png',
  MI_UnevenBrick: 'T_UnevenBrick_BaseColor.png',
  MI_Plaster: 'T_Plaster_BaseColor.png',
  MI_RoundTiles: 'T_RoundTiles_BaseColor.png',
  MI_Vine: 'T_VineLeaf.png',
};
const imgCache = new Map();
function texImage(file) {
  if (!imgCache.has(file)) {
    const full = path.join(TEX_DIR, file);
    imgCache.set(file, fs.existsSync(full) ? decodePng(full) : null);
  }
  return imgCache.get(file);
}

// Fallback palette (linear) for materials whose PNG is missing from the pack's Textures folder.
export const KIT_FALLBACK = {
  MI_WindowGlass: srgb8(40, 54, 70),
  MI_MetalOrnaments: srgb8(58, 56, 62),
  MI_Vine: srgb8(76, 110, 50),
};

const COMP = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const TYPE_N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function readAccessor(g, bin, index) {
  const a = g.accessors[index];
  const view = g.bufferViews[a.bufferView];
  const n = TYPE_N[a.type];
  const size = COMP[a.componentType];
  const stride = view.byteStride || n * size;
  const base = (view.byteOffset || 0) + (a.byteOffset || 0);
  const out = new Array(a.count);
  const rd = { 5120: (o) => bin.readInt8(o), 5121: (o) => bin.readUInt8(o), 5122: (o) => bin.readInt16LE(o), 5123: (o) => bin.readUInt16LE(o), 5125: (o) => bin.readUInt32LE(o), 5126: (o) => bin.readFloatLE(o) }[a.componentType];
  for (let i = 0; i < a.count; i += 1) {
    const row = new Array(n);
    for (let c = 0; c < n; c += 1) row[c] = rd(base + i * stride + c * size);
    out[i] = row;
  }
  return out;
}

const partCache = new Map();
/** Load a kit part: flat list of triangles { p: [p0,p1,p2], c: linear rgb, mat: material name } in local space. */
export function kitTris(name, { brightness = 1.0, matTint = {} } = {}) {
  const key = `${name}|${brightness}|${JSON.stringify(matTint)}`;
  if (partCache.has(key)) return partCache.get(key);
  const file = path.join(GLTF_DIR, `${name}.gltf`);
  if (!fs.existsSync(file)) throw new Error(`megakit part not found: ${name}`);
  const g = JSON.parse(fs.readFileSync(file, 'utf8'));
  const bin = fs.readFileSync(path.join(GLTF_DIR, g.buffers[0].uri));
  const out = [];
  for (const mesh of g.meshes) for (const prim of mesh.primitives) {
    const pos = readAccessor(g, bin, prim.attributes.POSITION);
    const uv = readAccessor(g, bin, prim.attributes.TEXCOORD_0);
    const idx = readAccessor(g, bin, prim.indices).map((r) => r[0]);
    const mat = g.materials[prim.material];
    const pbr = mat.pbrMetallicRoughness || {};
    let texFile = null;
    if (pbr.baseColorTexture) texFile = g.images[g.textures[pbr.baseColorTexture.index].source].uri;
    const img = texFile && TEX_FOR_MAT[mat.name] ? texImage(TEX_FOR_MAT[mat.name]) : (texFile && fs.existsSync(path.join(TEX_DIR, texFile)) ? texImage(texFile) : null);
    const fallback = KIT_FALLBACK[mat.name] || srgb8(150, 150, 150);
    for (let i = 0; i < idx.length; i += 3) {
      const ia = idx[i], ib = idx[i + 1], ic = idx[i + 2];
      const p0 = pos[ia], p1 = pos[ib], p2 = pos[ic];
      if (vlen(vcross(vsub(p1, p0), vsub(p2, p0))) < 1e-10) continue;
      let col;
      if (mat.name === 'MI_WindowGlass') col = fallback;
      else if (img) {
        const u = (uv[ia][0] + uv[ib][0] + uv[ic][0]) / 3, v = (uv[ia][1] + uv[ib][1] + uv[ic][1]) / 3;
        const s = samplePng(img, u, v, [140, 140, 140]);
        col = [s2l(s[0] / 255), s2l(s[1] / 255), s2l(s[2] / 255)];
      } else if (pbr.baseColorFactor) {
        // translucent glass / untextured parts: lift the raw (often near-zero) factor into a usable tone
        col = fallback;
      } else col = fallback;
      col = scalec(col, brightness);
      if (matTint[mat.name]) col = col.map((x, k) => Math.min(1, x * matTint[mat.name][k]));
      out.push({ p: [p0, p1, p2], c: col, mat: mat.name });
    }
  }
  partCache.set(key, out);
  return out;
}

/** Placement helper: mirror X, rotate Y (deg, right-handed), scale, translate. */
export function placement({ x = 0, y = 0, z = 0, rotY = 0, mirrorX = false, scale = 1 } = {}) {
  const a = rotY * DEG, c = Math.cos(a), s = Math.sin(a);
  return (p) => {
    const px = (mirrorX ? -p[0] : p[0]) * scale;
    const py = p[1] * scale, pz = p[2] * scale;
    return [px * c + pz * s + x, py + y, -px * s + pz * c + z];
  };
}

/**
 * Append kit triangles to a ColourMesh `dst` with placement `place` and an optional colour filter
 * `colorFn(col, matName, worldCentroid) => col`. Winding is fixed automatically (mirrors flip it).
 */
export function addKit(dst, name, place = {}, { kit = {}, colorFn = null, filter = null } = {}) {
  const tris = kitTris(name, kit);
  const fn = placement(place);
  const flipX = place.mirrorX ? -1 : 1;
  let added = 0;
  for (const t of tris) {
    let [a, b, c] = t.p.map(fn);
    const centroid = vmul(vadd(vadd(a, b), c), 1 / 3);
    if (filter && !filter(centroid, t.mat)) continue;
    const col = colorFn ? colorFn(t.c, t.mat, centroid) : t.c;
    if (flipX < 0) [b, c] = [c, b];
    dst.tri(a, b, c, col);
    added += 1;
  }
  return added;
}

export { vnorm, vcross, vsub, vadd, vmul };
