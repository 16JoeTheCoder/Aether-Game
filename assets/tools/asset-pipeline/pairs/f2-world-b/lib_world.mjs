// lib_world.mjs — shared helpers for Pair F (World) Wave 1 part 2: boss lairs, region landmarks,
// waypoint light pillar, bridges, well. Builds on gate/lib_gate.mjs (colour mesh kit, gltfpack).
// Every asset is a vertex-colour GLB (vcol profile) with one matte material (roughness 0.8) plus an
// optional second emissive material for glow/lava/crystal accents (white base factor, no textures).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ColourMesh, writeGlb, readGlb, gltfpack, LOD, hex, mixc, scalec, clampc, addBox, addBeam, addBlob,
  addSpike, addCrystal, addTube, addPoly, meshBounds, rng, hash3, DEG, eulerBasis, applyBasis,
  vadd, vsub, vmul, vcross, vdot, vnorm, vlen, vlerp, srgb8, s2l,
} from '../../gate/lib_gate.mjs';
import { addKit, kitTris, placement } from '../../gate/lib_megakit.mjs';

export { ColourMesh, gltfpack, LOD, hex, mixc, scalec, clampc, addBox, addBeam, addBlob, addSpike, addCrystal, addTube, addPoly, meshBounds, rng, hash3, DEG, eulerBasis, applyBasis, vadd, vsub, vmul, vcross, vdot, vnorm, vlen, vlerp, srgb8, s2l, addKit, kitTris, placement, writeGlb, readGlb };

export const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ASSETS = path.resolve(HERE, '..', '..', '..', '..');      // .../assets
export const WORKTREE = path.resolve(ASSETS, '..');                     // worktree root
export const L1_ROOT = path.join(ASSETS, 'models', 'pairs', 'f2-world-b');
export const GODOT_ROOT = path.join(WORKTREE, 'aether', 'assets', 'models', 'pairs', 'f2-world-b');
export const RES_ROOT = 'res://assets/models/pairs/f2-world-b';

export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const pick = (arr, r) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];
export const vary = (c, rnd, amt = 0.12) => scalec(c, 1 - amt + rnd() * amt * 2);
export const rotYbasis = (deg) => eulerBasis([0, deg, 0]);

// ── extra primitives ────────────────────────────────────────────────────────────────────────────
/** Surface of revolution around Y. profile = [[r, y], ...] bottom → top. Outward facing. */
export function addLathe(mesh, { x = 0, y = 0, z = 0, profile, sides = 10, phase = 0, colFn = null, capTop = true, capBottom = true, rFn = null, rot = 0 }) {
  if (LOD.simple) sides = Math.max(5, Math.round(sides / 2));
  const rows = [];
  for (let p = 0; p < profile.length; p += 1) {
    const [r0, py] = profile[p];
    const ring = [];
    const off = (rFn ? rFn(p) : 0) + phase;
    for (let i = 0; i < sides; i += 1) {
      const a = off + (i / sides) * Math.PI * 2;
      const r = r0;
      ring.push([x + Math.cos(a) * r, y + py, z + Math.sin(a) * r]);
    }
    rows.push(ring);
  }
  const colFor = (p, i) => {
    if (!colFn) return [0.5, 0.5, 0.5];
    const t = p / Math.max(1, profile.length - 1);
    return colFn(t, i / sides, p);
  };
  for (let p = 0; p + 1 < rows.length; p += 1) {
    for (let i = 0; i < sides; i += 1) {
      const j = (i + 1) % sides;
      const a = rows[p][i], b = rows[p + 1][i], c = rows[p + 1][j], d = rows[p][j];
      mesh.quad(a, b, c, d, colFor(p, i));
    }
  }
  // caps (flat, with alternating shade so they read faceted)
  const capFn = (ring, up, col) => {
    const ctr = [x, (ring[0][1] + ring[0][1]) / 2, z];
    void ctr;
    let cx = 0, cy = 0, cz = 0;
    for (const p of ring) { cx += p[0]; cy += p[1]; cz += p[2]; }
    cx /= ring.length; cy /= ring.length; cz /= ring.length;
    for (let i = 0; i < sides; i += 1) {
      const j = (i + 1) % sides;
      if (up) mesh.tri([cx, cy, cz], ring[j], ring[i], col);
      else mesh.tri([cx, cy, cz], ring[i], ring[j], col);
    }
  };
  if (capTop) capFn(rows[rows.length - 1], true, colFn ? colFn(1, 0, profile.length - 1) : [0.5, 0.5, 0.5]);
  if (capBottom) capFn(rows[0], false, colFn ? colFn(0, 0, 0) : [0.5, 0.5, 0.5]);
}

/** Closed tube ring (torus-like) around Y. */
export function addRing(mesh, { x = 0, y = 0, z = 0, R, r, sides = 10, tube = 5, color, colorFn = null }) {
  const n = LOD.simple ? Math.max(6, Math.round(sides * 0.6)) : sides;
  const pts = [];
  for (let i = 0; i <= n; i += 1) { const a = (i / n) * Math.PI * 2; pts.push([x + Math.cos(a) * R, y, z + Math.sin(a) * R]); }
  addTube(mesh, { points: pts, radii: r, sides: tube, color, colorFn, cap: false });
}

/** Straight tapered prism (frustum) from `a` to `b` with radii r0 → r1 (polygonal, flat-shaded). */
export function addTaper(mesh, { a, b, r0, r1, sides = 6, color, colorFn = null, capStart = true, capEnd = true, phase = 0 }) {
  if (LOD.simple) sides = Math.max(4, Math.round(sides / 2));
  const d = vsub(b, a); const len = vlen(d); if (len < 1e-6) return;
  const w = vmul(d, 1 / len);
  const ref = Math.abs(w[1]) > 0.92 ? [1, 0, 0] : [0, 1, 0];
  const u = vnorm(vcross(ref, w)); const v = vcross(w, u);
  const ring = (at, r) => Array.from({ length: sides }, (_, i) => { const t = phase + (i / sides) * Math.PI * 2; return vadd(at, vadd(vmul(u, Math.cos(t) * r), vmul(v, Math.sin(t) * r))); });
  const A = ring(a, r0), B = ring(b, r1);
  for (let i = 0; i < sides; i += 1) {
    const j = (i + 1) % sides;
    const col = colorFn ? colorFn(i / sides) : color;
    mesh.quad(A[i], A[j], B[j], B[i], col);
  }
  if (capStart) for (let i = 1; i + 1 < sides; i += 1) mesh.tri(A[0], A[i + 1], A[i], colorFn ? colorFn(0) : color);
  if (capEnd) for (let i = 1; i + 1 < sides; i += 1) mesh.tri(B[0], B[i], B[i + 1], colorFn ? colorFn(1) : color);
}

/** Ellipsoid rock with deterministic jitter, sitting on `y` floor. */
export function addRock(mesh, rnd, { x, z, y = 0, rx = 1, ry = 0.7, rz = 1, color, seg = 7, rings = 4, rot = null, jit = 0.22, colorFn = null }) {
  const ph = rnd() * 6.28;
  const j = (sx, sy, sz) => 1 + jit * (Math.sin(sx * 3.1 + ph) * 0.5 + Math.cos(sz * 2.7 + ph * 1.7) * 0.3 + Math.sin(sy * 3.7 + ph * 0.6) * 0.2);
  const r = rot ?? [(rnd() - 0.5) * 14, rnd() * 360, (rnd() - 0.5) * 14];
  addBlob(mesh, {
    center: [x, y + ry * 0.82, z], radii: [rx, ry, rz], seg, rings, color, rot: r,
    jitter: j, floor: y,
    colorFn: colorFn ?? ((c, n) => scalec(color, 0.82 + 0.3 * clamp01(n[1] * 0.5 + 0.5) * (0.9 + 0.2 * hash3(c[0], c[1], c[2])))),
  });
}

/** Simple deterministic banner: pole + cloth panel with 2-3 wave strips. */
export function addBanner(mesh, { x, y = 0, z, h = 3.2, faceDeg = 0, cloth, pole = hex('#4a3323'), trim = null, w = 0.9, clothLen = 1.5, gold = hex('#c9962e') }) {
  if (LOD.simple) { addBox(mesh, { center: [x, y + h / 2, z], size: [0.12, h, 0.12], bevel: 0.01, color: pole }); return; }
  addBox(mesh, { center: [x, y + h / 2, z], size: [0.14, h, 0.14], bevel: 0.02, color: pole });
  addSpike(mesh, { at: [x, y + h, z], dir: [0, 1, 0], len: 0.3, r: 0.1, sides: 5, color: gold, cap: false });
  const M = rotYbasis(faceDeg);
  const P = (lx, ly, lz) => vadd([x, y, z], applyBasis(M, [lx, ly, lz]));
  const top = h - 0.25; const segs = 4;
  for (let s = 0; s < segs; s += 1) {
    const y0 = top - (clothLen * s) / segs, y1 = top - (clothLen * (s + 1)) / segs;
    const wv = (s % 2 === 0 ? 1 : -1) * 0.07 * s / segs;
    const c = trim && s === segs - 1 ? trim : scalec(cloth, 0.92 + 0.12 * (s % 2));
    mesh.quad(P(0.08, y0, 0.05 + wv * 0), P(0.08 + w * 0.55, y0, 0.08), P(0.08 + w * 0.55, y1, 0.10 + wv), P(0.08, y1, 0.05 + wv), c);
    mesh.quad(P(0.08, y0, 0.05), P(0.08, y1, 0.05 + wv), P(0.08 + w * 0.55, y1, 0.10 + wv), P(0.08 + w * 0.55, y0, 0.08), scalec(c, 0.8));
    mesh.quad(P(-0.06, y0, 0.0), P(0.08, y0, 0.05), P(0.08, y1, 0.05 + wv), P(-0.06, y1, 0.0), c);
    mesh.quad(P(-0.06, y1, 0.0), P(0.08, y1, 0.05 + wv), P(0.08 + w * 0.55, y1, 0.10 + wv), P(0.08 + w * 0.55 + 0.05, y1, 0.10 + wv), trim ?? gold);
  }
}

/** Brazier bowl with optional ember glow mesh (flat ember discs in the bowl). */
export function addBrazier(mesh, glow, { x, y = 0, z, h = 1.1, r = 0.55, metal = hex('#3a3a40'), ember = hex('#ff7a2a'), legs = 3 }) {
  for (let i = 0; i < legs; i += 1) {
    const a = (i / legs) * Math.PI * 2 + 0.4;
    addBeam(mesh, { from: [x + Math.cos(a) * r * 0.75, y, z + Math.sin(a) * r * 0.75], to: [x + Math.cos(a) * r * 0.35, y + h, z + Math.sin(a) * r * 0.35], width: 0.09, height: 0.09, bevel: 0.015, color: metal });
  }
  addLathe(mesh, { x, y: y + h, z, profile: [[r * 0.55, -0.05], [r, 0.12], [r * 1.08, 0.2], [r * 0.98, 0.22], [r * 0.9, 0.14], [r * 0.5, 0.02]], sides: 8, colFn: (t) => (t > 0.55 ? scalec(metal, 1.25) : metal), capTop: false, capBottom: true });
  // glowing coals: faceted blobs sitting in the bowl (emissive primitive)
  for (let i = 0; i < 5; i += 1) {
    const a = i * 1.7 + 0.3; const rr = i === 0 ? 0 : r * 0.42;
    addBlob(glow, { center: [x + Math.cos(a) * rr, y + h + 0.2 + (i === 0 ? 0.08 : 0), z + Math.sin(a) * rr], radii: [r * (i === 0 ? 0.42 : 0.26), 0.16, r * (i === 0 ? 0.42 : 0.26)], seg: 6, rings: 3, color: i === 0 ? scalec(ember, 1.1) : scalec(ember, 0.72 + 0.1 * i), rot: [10 * i, 30 * i, 0] });
  }
}

/** Low kit crate (Medieval Village MegaKit Prop_Crate) — real pack part, read-only. */
export function addCrate(mesh, place = {}) {
  return addKit(mesh, 'Prop_Crate', place, { colorFn: (c, mat, ctr) => scalec(c, 0.86 + 0.2 * hash3(ctr[0] * 2, ctr[1] * 2, ctr[2] * 2)) });
}

// ── multi-material vcol GLB writer (same packing as gate/lib_gate.writeColourGlb) ────────────────
export function writeGlbEx(file, parts, { generator = 'aether f2-world-b' } = {}) {
  const chunks = []; let offset = 0;
  const mats = []; const matIndex = new Map();
  const matIdx = (spec) => {
    const { name, roughness = 0.8, metallic = 0, emissive = null } = spec;
    if (matIndex.has(name)) return matIndex.get(name);
    const m = { name, pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: metallic, roughnessFactor: roughness } };
    if (emissive) m.emissiveFactor = emissive;
    mats.push(m); matIndex.set(name, mats.length - 1); return mats.length - 1;
  };
  const json = { asset: { version: '2.0', generator }, scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], materials: mats, accessors: [], bufferViews: [], buffers: [{ byteLength: 0 }] };
  const accessor = (data, type, componentType, target, extra = {}) => {
    const buf = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
    json.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: buf.length, target });
    chunks.push(buf);
    const pad = (4 - (offset + buf.length) % 4) % 4;
    if (pad) { chunks.push(Buffer.alloc(pad)); offset += pad; }
    offset += buf.length;
    const comps = { SCALAR: 1, VEC3: 3, VEC4: 4 }[type];
    json.accessors.push({ bufferView: json.bufferViews.length - 1, componentType, count: data.length / comps, type, ...extra });
    return json.accessors.length - 1;
  };
  let tris = 0;
  for (const [pi, part] of parts.entries()) {
    const mi = matIdx(part.mat);
    const seen = new Map(); const pos = [], nrm = [], tan = [], col = [], indices = [];
    const partName = part.name ?? `part_${pi}`;
    for (const t of part.mesh.tris) {
      tris += 1;
      for (let k = 0; k < 3; k += 1) {
        const p = t.v[k]; const n = t.n[k]; const c = clampc(t.c[k]);
        const key = `${p.map((x) => Math.round(x * 1e5)).join(',')}|${n.map((x) => Math.round(x * 1e3)).join(',')}|${c.map((x) => Math.round(x * 1e3)).join(',')}`;
        if (!seen.has(key)) {
          seen.set(key, pos.length / 3);
          const tg = vnorm(vcross(Math.abs(n[1]) < 0.99 ? [0, 1, 0] : [1, 0, 0], n));
          pos.push(...p); nrm.push(...n); tan.push(...tg, 1); col.push(...c, 1);
        }
        indices.push(seen.get(key));
      }
    }
    const clean = [];
    for (let i = 0; i < indices.length; i += 3) {
      const [a, b, c] = [indices[i], indices[i + 1], indices[i + 2]];
      if (a !== b && b !== c && a !== c) clean.push(a, b, c);
    }
    if (!clean.length) continue;
    const positions = new Float32Array(pos);
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    positions.forEach((x, i) => { min[i % 3] = Math.min(min[i % 3], x); max[i % 3] = Math.max(max[i % 3], x); });
    const attributes = {
      POSITION: accessor(positions, 'VEC3', 5126, 34962, { min, max }),
      NORMAL: accessor(new Float32Array(nrm), 'VEC3', 5126, 34962),
      TANGENT: accessor(new Float32Array(tan), 'VEC4', 5126, 34962),
      COLOR_0: accessor(new Float32Array(col), 'VEC4', 5126, 34962),
    };
    json.meshes.push({ name: `${partName}_mesh`, primitives: [{ attributes, indices: accessor(new Uint32Array(clean), 'SCALAR', 5125, 34963), material: mi }] });
    json.nodes.push({ name: partName, mesh: json.meshes.length - 1 });
    json.scenes[0].nodes.push(json.nodes.length - 1);
  }
  writeGlb(file, json, Buffer.concat(chunks));
  return { triangles: tris };
}

export function countTris(file) {
  const { json } = readGlb(file);
  return (json.meshes || []).reduce((s, m) => s + m.primitives.reduce((q, p) => q + json.accessors[p.indices].count / 3, 0), 0);
}
export function glbBounds(file) {
  const { json } = readGlb(file);
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const m of json.meshes || []) for (const p of m.primitives) {
    const a = json.accessors[p.attributes.POSITION];
    for (let k = 0; k < 3; k += 1) { mn[k] = Math.min(mn[k], a.min[k]); mx[k] = Math.max(mx[k], a.max[k]); }
  }
  return { min: mn, max: mx };
}

const MAT_VCOL = { name: 'world_vcol', roughness: 0.8, metallic: 0, emissive: null };
const MAT_GLOW = { name: 'world_glow', roughness: 0.72, metallic: 0, emissive: [1.0, 0.62, 0.28] };

/** Godot 4 scene: LOD0 + LOD1 (visibility_range_begin) + StaticBody3D box colliders. */
export function tscn({ rootName, id, colliders, lodDist = 60 }) {
  const shapes = colliders.map((c, i) => `[sub_resource type="BoxShape3D" id="BoxShape3D_${i}"]\nsize = Vector3(${c.size.map((v) => +v.toFixed(3)).join(', ')})\n`).join('\n');
  const cols = colliders.map((c, i) => `[node name="Collider${i}" type="CollisionShape3D" parent="StaticBody3D"]\ntransform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, ${c.center.map((v) => +v.toFixed(3)).join(', ')})\nshape = SubResource("BoxShape3D_${i}")\n`).join('\n');
  return `[gd_scene load_steps=${colliders.length + 3} format=3]

[ext_resource type="PackedScene" path="${RES_ROOT}/${id}/${id}_lod0.glb" id="1_lod0"]
[ext_resource type="PackedScene" path="${RES_ROOT}/${id}/${id}_lod1.glb" id="2_lod1"]

${shapes}
[node name="${rootName}" type="Node3D"]

[node name="LOD0" parent="." instance=ExtResource("1_lod0")]

[node name="LOD1" parent="." instance=ExtResource("2_lod1")]
visibility_range_begin = ${(+lodDist).toFixed(1)}

[node name="StaticBody3D" type="StaticBody3D" parent="."]

${cols}`;
}

/**
 * Build → write LOD0/LOD1 GLBs, layer-1 copies, Godot scene, metadata JSON.
 * build(lod:boolean) → { vcol: ColourMesh, glow?: ColourMesh, colliders: [{center:[x,y,z], size:[w,h,d], label?}] }
 */
export async function emitAsset({ id, rootName, kind, name, build, meta = {}, budget = 60000, lodDist = 60, generator = 'aether f2-world-b', glowEmissive = null }) {
  const l1 = path.join(L1_ROOT, id); const godot = path.join(GODOT_ROOT, id);
  fs.mkdirSync(l1, { recursive: true }); fs.mkdirSync(godot, { recursive: true });
  const matGlow = glowEmissive ? { ...MAT_GLOW, emissive: glowEmissive } : MAT_GLOW;
  const snap = (m) => { for (const t of m.tris) for (const p of t.v) if (p[1] < 0) p[1] = 0; };
  const a = build(false);
  snap(a.vcol); if (a.glow) snap(a.glow);
  const parts0 = [{ name: rootName, mesh: a.vcol, mat: MAT_VCOL }];
  if (a.glow && a.glow.tris.length) parts0.push({ name: `${rootName}_glow`, mesh: a.glow, mat: matGlow });
  const lod0 = path.join(godot, `${id}_lod0.glb`);
  writeGlbEx(lod0, parts0, { generator });
  fs.copyFileSync(lod0, path.join(l1, `${id}_lod0.glb`));
  const tris0 = a.vcol.tris.length + (a.glow ? a.glow.tris.length : 0);
  // LOD1: LOD.simple primitives (no bevels, halved segments, detail drops) + gltfpack -si 1.0
  LOD.simple = true; const b = build(true); LOD.simple = false;
  snap(b.vcol); if (b.glow) snap(b.glow);
  const parts1 = [{ name: rootName, mesh: b.vcol, mat: MAT_VCOL }];
  if (b.glow && b.glow.tris.length) parts1.push({ name: `${rootName}_glow`, mesh: b.glow, mat: matGlow });
  const raw1 = path.join(l1, `${id}_lod1_raw.glb`);
  writeGlbEx(raw1, parts1, { generator: `${generator} LOD1` });
  const lod1 = path.join(godot, `${id}_lod1.glb`);
  gltfpack(raw1, lod1, 1.0);
  fs.copyFileSync(lod1, path.join(l1, `${id}_lod1.glb`));
  const tris1 = countTris(lod1);
  const bounds = glbBounds(lod0);
  const b1 = glbBounds(lod1);
  const size = [bounds.max[0] - bounds.min[0], bounds.max[1] - bounds.min[1], bounds.max[2] - bounds.min[2]];
  if (tris0 > budget) throw new Error(`${id}: LOD0 triangles ${tris0} exceed budget ${budget}`);
  if (tris1 >= tris0) throw new Error(`${id}: LOD1 (${tris1}) not lighter than LOD0 (${tris0})`);
  if (bounds.min[1] < -0.01) throw new Error(`${id}: geometry below ground ${bounds.min[1]}`);
  if (Math.abs(b1.min[1]) > 0.6 && Math.abs(b1.min[0] - bounds.min[0]) > 3) throw new Error(`${id}: LOD1 offset`);
  const colliders = a.colliders.map((c) => ({ type: 'box', center: c.center.map((v) => +v.toFixed(3)), size: c.size.map((v) => +v.toFixed(3)), ...(c.label ? { label: c.label } : {}) }));
  const sceneText = tscn({ rootName, id, colliders, lodDist });
  fs.writeFileSync(path.join(godot, `${id}.tscn`), sceneText);
  fs.copyFileSync(path.join(godot, `${id}.tscn`), path.join(l1, `${id}.tscn`));
  const full = {
    asset_id: id, name, kind,
    units: 'metres, +Y up, +Z = entrance / approach side',
    pivot: 'ground plane (y = 0) at footprint centre',
    scene: `${RES_ROOT}/${id}/${id}.tscn`,
    glb_lod0: `${RES_ROOT}/${id}/${id}_lod0.glb`,
    glb_lod1: `${RES_ROOT}/${id}/${id}_lod1.glb`,
    lod1_begin_distance_m: lodDist,
    lod0_triangles: tris0,
    lod1_triangles: tris1,
    triangle_budget_lod0: budget,
    bounds_min: bounds.min.map((v) => +v.toFixed(3)),
    bounds_max: bounds.max.map((v) => +v.toFixed(3)),
    size: size.map((v) => +v.toFixed(2)),
    ...(glowEmissive ? { glow_emissive_factor: glowEmissive, glow_material: matGlow.name } : {}),
    ...meta,
    colliders,
  };
  const txt = JSON.stringify(full, null, 2) + '\n';
  fs.writeFileSync(path.join(godot, `${id}.json`), txt);
  fs.writeFileSync(path.join(l1, `${id}.json`), txt);
  return { id, tris0, tris1, bounds, size, colliders: colliders.length };
}

export function reportRow(r, budget) {
  const b = r.bounds;
  console.log(`${r.id.padEnd(26)} LOD0 ${String(r.tris0).padStart(6)} / ${budget}  LOD1 ${String(r.tris1).padStart(5)}  size ${r.size.map((v) => v.toFixed(1)).join(' x ')} m  h=${b.max[1].toFixed(1)}  minY=${b.min[1].toFixed(3)}  colliders ${r.colliders}`);
}
