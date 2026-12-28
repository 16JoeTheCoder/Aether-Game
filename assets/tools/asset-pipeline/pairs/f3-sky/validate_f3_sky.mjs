#!/usr/bin/env node
// validate_f3_sky.mjs — Pair F3 (Sky) validator. Exits non-zero on any failure.
//   node assets/tools/asset-pipeline/pairs/f3-sky/validate_f3_sky.mjs
// Checks every sky asset: GLB vcol contract (LOD0 + LOD1), budgets, materials / documented emissive accent,
// vertex-colour grading sanity, bounds / pivot rules, metadata, scene (no colliders, shadows off), layer-1
// mirrors, .import sidecars and renders. Writes validation_report.json in this tool folder and
// <asset_id>_validation.json into each Godot asset folder.
import fs from 'node:fs';
import path from 'node:path';
import { HERE, WORKTREE, GODOT_ROOT, L1_ROOT, RES_ROOT, RENDERS, readGlb } from './lib_sky.mjs';
import { validateGlb, validateVcolProfile, summarizeGlb, getAccessorFloats } from '../../lib/glb.mjs';
import { decodePng } from '../../gate/lib_gate.mjs';

const MOODS = new Set(['golden', 'fractured', 'storm', 'cataclysm', 'blood', 'lowg', 'arcane', 'ash']);
const ROLES = new Set(['moon', 'eclipse', 'rift', 'cloud', 'island', 'aurora', 'star']);
const PURE_VCOL = new Set(['sky_cloud_bank', 'sky_cloud_storm', 'sky_cloud_lenticular', 'sky_floating_isle']);

// minDistinct: minimum distinct quantised vertex colours on LOD0; minLumSpan: min (max-min) luminance;
// maxWhiteFrac: at most this fraction of vertices may be near-white (all channels > 0.92) → not blown out.
const SPECS = [
  { id: 'rift_moon', role: 'moon', budget: 12000, lod1Budget: 3000, lodDist: 200, glow: [0.55, 0.9, 1.0], centered: true, minSize: 11.5, maxSize: 16, minHeight: 10.5, minDistinct: 60, minLumSpan: 0.55, maxWhiteFrac: 0.35 },
  { id: 'moon_eclipse', role: 'eclipse', budget: 5000, lod1Budget: 2400, lodDist: 220, glow: [1.0, 0.74, 0.36], centered: true, minSize: 11.5, maxSize: 16, minHeight: 10.5, minDistinct: 40, minLumSpan: 0.5, maxWhiteFrac: 0.2 },
  { id: 'sky_rift_tear', role: 'rift', budget: 4000, lod1Budget: 1900, lodDist: 170, glow: [0.6, 0.92, 1.0], centered: true, minSize: 12, maxSize: 17, minHeight: 8.5, minDistinct: 40, minLumSpan: 0.5, maxWhiteFrac: 0.3 },
  { id: 'sky_cloud_bank', role: 'cloud', budget: 4500, lod1Budget: 2100, lodDist: 260, glow: null, centered: true, minSize: 23, maxSize: 32, minHeight: 6.0, minDistinct: 40, minLumSpan: 0.45, maxWhiteFrac: 0.28 },
  { id: 'sky_cloud_storm', role: 'cloud', budget: 5000, lod1Budget: 2400, lodDist: 280, glow: null, centered: true, minSize: 28, maxSize: 38, minHeight: 14.5, minDistinct: 40, minLumSpan: 0.45, maxWhiteFrac: 0.22 },
  { id: 'sky_cloud_lenticular', role: 'cloud', budget: 3000, lod1Budget: 1400, lodDist: 260, glow: null, centered: true, minSize: 12.5, maxSize: 18, minHeight: 6.0, minDistinct: 30, minLumSpan: 0.45, maxWhiteFrac: 0.3 },
  { id: 'sky_floating_isle', role: 'island', budget: 8000, lod1Budget: 3600, lodDist: 130, glow: null, centered: false, plateau: true, minSize: 14, maxSize: 20, minHeight: 15, minDistinct: 60, minLumSpan: 0.5, maxWhiteFrac: 0.2 },
  { id: 'sky_aurora_arc', role: 'aurora', budget: 4000, lod1Budget: 1800, lodDist: 240, glow: [0.42, 0.95, 0.88], centered: true, minSize: 22, maxSize: 30, minHeight: 17, minDistinct: 40, minLumSpan: 0.5, maxWhiteFrac: 0.3 },
  { id: 'sky_constellation_shards', role: 'star', budget: 3000, lod1Budget: 1400, lodDist: 240, glow: [0.66, 0.88, 1.0], centered: true, minSize: 12, maxSize: 18, minHeight: 8.5, minDistinct: 30, minLumSpan: 0.45, maxWhiteFrac: 0.35 },
];

const results = { generated_by: 'validate_f3_sky.mjs', checks: [], assets: {}, ok: false };
const pass = (m) => results.checks.push({ ok: true, msg: m });
const fail = (m) => results.checks.push({ ok: false, msg: m });
const expect = (c, m) => { if (c) pass(m); else fail(m); return c; };
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const arrNear = (a, b, tol) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => near(v, b[i], tol));

function glbInfo(file, label) {
  if (!fs.existsSync(file)) { fail(`${label}: missing ${file}`); return null; }
  const { json, bin } = readGlb(file);
  const r = validateGlb(json, bin, { requireColor0: true });
  const vErrs = validateVcolProfile(json, bin);
  expect(r.ok && vErrs.length === 0, `${label}: vcol GLB contract (${[...r.errors, ...vErrs].slice(0, 3).join('; ') || 'ok'})`);
  const s = summarizeGlb(json, bin);
  const tris = s.primitives.reduce((a, p) => a + (p.triangles || 0), 0);
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const m of json.meshes || []) for (const p of m.primitives) {
    const a = json.accessors[p.attributes.POSITION];
    for (let k = 0; k < 3; k += 1) { mn[k] = Math.min(mn[k], a.min[k]); mx[k] = Math.max(mx[k], a.max[k]); }
  }
  const mats = (json.materials || []).map((m) => ({
    name: m.name, roughness: m.pbrMetallicRoughness?.roughnessFactor ?? 1, metallic: m.pbrMetallicRoughness?.metallicFactor ?? 1,
    baseColorFactor: m.pbrMetallicRoughness?.baseColorFactor ?? [1, 1, 1, 1], hasTexture: !!m.pbrMetallicRoughness?.baseColorTexture,
    emissive: m.emissiveFactor ?? null,
  }));
  return { json, bin, tris, mn, mx, mats, s };
}

/** Vertex colour stats over all primitives of a GLB (COLOR_0 may be float or normalised int). */
function colourStats(json, bin) {
  const seen = new Map(); let n = 0, nearWhite = 0, sumLum = 0, minLum = 1e9, maxLum = -1e9;
  const set = new Set();
  for (const mesh of json.meshes || []) for (const prim of mesh.primitives || []) {
    const ai = prim.attributes?.COLOR_0; if (ai === undefined) continue;
    const acc = json.accessors[ai]; const view = json.bufferViews[acc.bufferView];
    const comps = acc.type === 'VEC4' ? 4 : 3; const stride = view.byteStride ?? comps * 4;
    const base = (view.byteOffset ?? 0) + (acc.byteOffset ?? 0);
    let vals = null;
    if (acc.componentType === 5126) vals = getAccessorFloats(json, bin, ai)?.values;
    if (!vals) continue; // gltfpack LOD1 colour formats are not needed for the grading audit (LOD0 is float)
    for (let i = 0; i < acc.count; i += 1) {
      const r = vals[i * comps], g = vals[i * comps + 1], b = vals[i * comps + 2];
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      n += 1; sumLum += lum; minLum = Math.min(minLum, lum); maxLum = Math.max(maxLum, lum);
      if (r > 0.92 && g > 0.92 && b > 0.92) nearWhite += 1;
      const key = `${Math.round(r * 24)},${Math.round(g * 24)},${Math.round(b * 24)}`;
      if (!set.has(key)) set.add(key);
    }
    void seen; void stride; void base;
  }
  return { n, distinct: set.size, lumSpan: maxLum - minLum, meanLum: n ? sumLum / n : 0, whiteFrac: n ? nearWhite / n : 0 };
}

/** PNG render audit: signature, 1280x800, non-blank, colourful, structured. */
function pngInfo(file, label) {
  if (!fs.existsSync(file)) { fail(`${label}: render missing ${path.relative(WORKTREE, file)}`); return null; }
  let img;
  try { img = decodePng(file); } catch (e) { fail(`${label}: PNG decode failed (${e.message})`); return null; }
  expect(img.width === 1280 && img.height === 800, `${label}: render is 1280x800 (${img.width}x${img.height})`);
  const ch = img.channels; const d = img.data; let bg = 0, tot = img.width * img.height; const buckets = new Set(); let bright = 0;
  for (let i = 0; i < tot; i += 3) {
    const r = d[i * ch], g = d[i * ch + 1], b = d[i * ch + 2];
    if (r < 30 && g < 34 && b < 40) bg += 1;
    if (r + g + b > 240) bright += 1;
    buckets.add(((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4));
  }
  const subject = 1 - bg / tot;
  expect(subject > 0.02, `${label}: render shows a subject (${(subject * 100).toFixed(1)}% non-background pixels)`);
  expect(buckets.size >= 40, `${label}: render has tonal range (${buckets.size} colour buckets)`);
  expect(bright > 30, `${label}: render has highlight detail (${bright} bright pixels)`);
  return { width: img.width, height: img.height, subject: +subject.toFixed(3), buckets: buckets.size };
}

for (const a of SPECS) {
  const dir = path.join(GODOT_ROOT, a.id); const l1 = path.join(L1_ROOT, a.id);
  const begin = results.checks.length;
  const metaFile = path.join(dir, `${a.id}.json`);
  if (!fs.existsSync(metaFile)) { fail(`${a.id}: metadata JSON missing`); continue; }
  const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
  const l0 = glbInfo(path.join(dir, `${a.id}_lod0.glb`), `${a.id}_lod0`);
  const l1i = glbInfo(path.join(dir, `${a.id}_lod1.glb`), `${a.id}_lod1`);
  if (!l0 || !l1i) continue;

  // budgets + LOD relationship
  expect(l0.tris <= a.budget, `${a.id}: LOD0 triangles ${l0.tris} <= budget ${a.budget}`);
  expect(l1i.tris <= a.lod1Budget, `${a.id}: LOD1 triangles ${l1i.tris} <= LOD1 budget ${a.lod1Budget}`);
  expect(l1i.tris < l0.tris && l1i.tris <= l0.tris * 0.75, `${a.id}: far LOD lighter (${l1i.tris} vs ${l0.tris}, <=75%)`);
  expect(l0.tris === meta.lod0_triangles, `${a.id}: metadata lod0_triangles ${meta.lod0_triangles} matches GLB ${l0.tris}`);
  expect(l1i.tris === meta.lod1_triangles, `${a.id}: metadata lod1_triangles ${meta.lod1_triangles} matches GLB ${l1i.tris}`);
  expect(meta.triangle_budget_lod0 === a.budget && meta.triangle_budget_lod1 === a.lod1Budget, `${a.id}: metadata budgets ${a.budget}/${a.lod1Budget}`);

  // material contract
  const wantMats = a.glow ? 2 : 1;
  expect(l0.mats.length === wantMats && l1i.mats.length === wantMats, `${a.id}: material count ${l0.mats.length}/${l1i.mats.length} (expected ${wantMats})`);
  for (const [label, info] of [[`${a.id}_lod0`, l0], [`${a.id}_lod1`, l1i]]) {
    expect(info.mats.every((m) => ['sky_vcol', 'sky_glow'].includes(m.name)), `${label}: only sky_vcol / sky_glow materials (${info.mats.map((m) => m.name).join(', ')})`);
    expect(info.mats.every((m) => m.roughness >= 0.68 && m.roughness <= 0.85), `${label}: roughness in 0.68..0.85 (${info.mats.map((m) => m.roughness).join(', ')})`);
    expect(info.mats.every((m) => m.metallic === 0), `${label}: metallic 0`);
    expect(info.mats.every((m) => m.baseColorFactor.every((v) => Math.abs(v - 1) < 1e-4) && !m.hasTexture), `${label}: white base factor, untextured`);
    expect(info.s.counts.textures === 0 && info.s.counts.images === 0, `${label}: zero textures/images`);
    expect(info.mats[0]?.name === 'sky_vcol' && near(info.mats[0].roughness, 0.8, 1e-3), `${label}: first material sky_vcol roughness 0.8`);
    if (a.glow) {
      const g = info.mats.find((m) => m.name === 'sky_glow');
      expect(!!g && near(g.roughness, 0.72, 1e-3), `${label}: second material sky_glow roughness 0.72`);
      expect(!!g && arrNear(g.emissive, a.glow, 0.02), `${label}: documented emissiveFactor ${JSON.stringify(a.glow)} (got ${JSON.stringify(g?.emissive)})`);
    }
  }
  // vertex colour grading sanity on LOD0
  const cs = colourStats(l0.json, l0.bin);
  expect(cs.distinct >= a.minDistinct, `${a.id}: vcol richness — ${cs.distinct} distinct colours >= ${a.minDistinct}`);
  expect(cs.lumSpan >= a.minLumSpan, `${a.id}: vcol luminance span ${cs.lumSpan.toFixed(2)} >= ${a.minLumSpan} (3-tone grading)`);
  expect(cs.whiteFrac <= a.maxWhiteFrac, `${a.id}: near-white vertex fraction ${(cs.whiteFrac * 100).toFixed(1)}% <= ${(a.maxWhiteFrac * 100).toFixed(0)}%`);
  expect(cs.meanLum > 0.04 && cs.meanLum < 0.62, `${a.id}: mean vertex luminance ${cs.meanLum.toFixed(2)} in 0.04..0.62`);

  // bounds + pivot
  const size = [0, 1, 2].map((k) => l0.mx[k] - l0.mn[k]);
  const centre = [0, 1, 2].map((k) => (l0.mx[k] + l0.mn[k]) / 2);
  const maxDim = Math.max(...size);
  expect(maxDim >= a.minSize && maxDim <= a.maxSize, `${a.id}: max dimension ${maxDim.toFixed(2)} m in ${a.minSize}..${a.maxSize} m`);
  expect(size[1] >= a.minHeight, `${a.id}: height ${size[1].toFixed(2)} m >= ${a.minHeight} m`);
  expect(Math.min(...size) >= 1.2, `${a.id}: not flat (min dimension ${Math.min(...size).toFixed(2)} m >= 1.2 m)`);
  if (a.centered) {
    for (let k = 0; k < 3; k += 1) expect(Math.abs(centre[k]) <= 0.12 * size[k] + 0.15, `${a.id}: pivot centred on visual centre, axis ${'xyz'[k]} offset ${centre[k].toFixed(2)} m (<= ${(0.12 * size[k] + 0.15).toFixed(2)} m)`);
  } else {
    expect(Math.abs(centre[0]) <= 0.12 * size[0] + 0.2 && Math.abs(centre[2]) <= 0.12 * size[2] + 0.2, `${a.id}: horizontal centre near pivot (${centre[0].toFixed(2)}, ${centre[2].toFixed(2)})`);
  }
  if (a.plateau) {
    // plateau top plane sits on y = 0: bounds hang below the pivot and rise above it; vertices near y = 0 at plateau radius
    expect(l0.mn[1] <= -11 && l0.mx[1] >= 4, `${a.id}: keel/debris hang below pivot and tree/shrine rise above (y ${l0.mn[1].toFixed(1)} .. ${l0.mx[1].toFixed(1)})`);
    let onPlane = 0;
    for (const mesh of l0.json.meshes) for (const prim of mesh.primitives) {
      const pos = getAccessorFloats(l0.json, l0.bin, prim.attributes.POSITION);
      for (let i = 0; i < pos.count; i += 1) {
        const x = pos.values[i * 3], y = pos.values[i * 3 + 1], z = pos.values[i * 3 + 2];
        if (Math.abs(y) <= 0.16 && Math.hypot(x, z) <= 5.9 && Math.hypot(x, z) >= 1.5) onPlane += 1;
      }
    }
    expect(onPlane >= 20, `${a.id}: plateau surface lies on the pivot plane y≈0 (${onPlane} vertices)`);
  }
  // LOD1 stays in the same volume (no wild offset)
  expect(l1i.mn[1] >= l0.mn[1] - 0.8 && l1i.mx[1] <= l0.mx[1] + 0.8 && l1i.mn[0] >= l0.mn[0] - 0.8 && l1i.mx[0] <= l0.mx[0] + 0.8, `${a.id}: LOD1 stays within the LOD0 envelope (±0.8 m)`);

  // metadata
  expect(meta.asset_id === a.id && meta.kind === 'sky_prop' && meta.sky_role === a.role && ROLES.has(meta.sky_role), `${a.id}: metadata id/kind/sky_role (${meta.sky_role})`);
  for (const k of ['name', 'units', 'pivot', 'usage_note', 'silhouette_note', 'lod_note', 'palette_note']) expect(typeof meta[k] === 'string' && meta[k].length > 8, `${a.id}: metadata '${k}' present`);
  expect(meta.units.includes('+Y up'), `${a.id}: units declare +Y up`);
  expect(meta.pivot.startsWith(a.centered ? 'visual centre' : 'plateau top centre'), `${a.id}: pivot documented ('${meta.pivot.slice(0, 48)}…')`);
  expect(meta.scene === `${RES_ROOT}/${a.id}/${a.id}.tscn`, `${a.id}: metadata scene res:// path`);
  expect(meta.glb_lod0 === `${RES_ROOT}/${a.id}/${a.id}_lod0.glb` && meta.glb_lod1 === `${RES_ROOT}/${a.id}/${a.id}_lod1.glb`, `${a.id}: metadata GLB res:// paths`);
  expect(meta.lod1_begin_distance_m === a.lodDist, `${a.id}: metadata lod1_begin_distance_m ${a.lodDist}`);
  expect(arrNear(meta.bounds_min, l0.mn, 0.02) && arrNear(meta.bounds_max, l0.mx, 0.02), `${a.id}: metadata bounds match LOD0 GLB`);
  expect(arrNear(meta.size, size, 0.03), `${a.id}: metadata size ${JSON.stringify(meta.size)} matches GLB`);
  expect(meta.footprint && near(meta.footprint.width, size[0], 0.05) && near(meta.footprint.depth, size[2], 0.05) && near(meta.footprint.height, size[1], 0.05), `${a.id}: metadata footprint matches bounds (${meta.footprint?.width} x ${meta.footprint?.depth} x ${meta.footprint?.height})`);
  const pl = meta.placement || {};
  expect(Array.isArray(pl.distance_m) && pl.distance_m.length === 2 && pl.distance_m[0] > 0 && pl.distance_m[1] > pl.distance_m[0], `${a.id}: placement.distance_m ${JSON.stringify(pl.distance_m)}`);
  expect(Array.isArray(pl.scale) && pl.scale.length === 2 && pl.scale[0] > 0 && pl.scale[1] > pl.scale[0], `${a.id}: placement.scale ${JSON.stringify(pl.scale)}`);
  expect(Array.isArray(pl.height_m) && pl.height_m.length === 2 && pl.height_m[0] > 0 && pl.height_m[1] > pl.height_m[0], `${a.id}: placement.height_m ${JSON.stringify(pl.height_m)}`);
  expect(typeof pl.rotation_note === 'string' && pl.rotation_note.length > 10, `${a.id}: placement.rotation_note present`);
  const mp = meta.mood_palette || {};
  expect(Array.isArray(mp.best) && mp.best.length >= 2 && mp.best.every((m) => MOODS.has(m)), `${a.id}: mood_palette.best within the 8 moods (${JSON.stringify(mp.best)})`);
  expect(Array.isArray(mp.ok) && mp.ok.every((m) => MOODS.has(m)) && mp.ok.length + mp.best.length >= 8, `${a.id}: mood_palette covers all 8 moods`);
  expect(typeof mp.note === 'string' && mp.note.length > 10, `${a.id}: mood_palette.note present`);
  expect(Array.isArray(meta.colliders) && meta.colliders.length === 0, `${a.id}: sky object has no colliders`);
  expect(Array.isArray(meta.materials) && meta.materials.length === wantMats, `${a.id}: metadata materials ${JSON.stringify(meta.materials)} (${wantMats})`);
  if (a.glow) {
    expect(arrNear(meta.glow_emissive_factor, a.glow, 0.02) && meta.glow_material === 'sky_glow', `${a.id}: metadata documents glow_emissive_factor ${JSON.stringify(a.glow)}`);
    expect(meta.glow_triangles_lod0 > 0 && meta.glow_triangles_lod0 < l0.tris, `${a.id}: glow primitive non-empty (${meta.glow_triangles_lod0} tris)`);
  } else {
    expect(meta.glow_emissive_factor === undefined && meta.glow_material === undefined, `${a.id}: pure vcol — no glow material documented`);
  }

  // scene (.tscn)
  const tscnFile = path.join(dir, `${a.id}.tscn`);
  if (!fs.existsSync(tscnFile)) fail(`${a.id}: scene missing`); else {
    const t = fs.readFileSync(tscnFile, 'utf8');
    expect(t.includes(`path="${RES_ROOT}/${a.id}/${a.id}_lod0.glb"`) && t.includes(`path="${RES_ROOT}/${a.id}/${a.id}_lod1.glb"`), `${a.id}: scene instances LOD0 + LOD1 via res://`);
    expect(t.includes(`visibility_range_begin = ${a.lodDist.toFixed(1)}`), `${a.id}: scene sets LOD1 visibility_range_begin = ${a.lodDist.toFixed(1)}`);
    expect((t.match(/cast_shadow = 0/g) || []).length === 2, `${a.id}: both LOD instances cast_shadow = 0 (sky object)`);
    expect(!t.includes('CollisionShape3D') && !t.includes('StaticBody3D') && !t.includes('BoxShape3D'), `${a.id}: scene has no colliders`);
    expect(t.trim().startsWith('[gd_scene load_steps=3 format=3]'), `${a.id}: scene header load_steps=3`);
  }

  // layer-1 mirrors + import sidecars
  for (const [suffix, l1Name] of [['_lod0.glb', `${a.id}_lod0.glb`], ['_lod1.glb', `${a.id}_lod1.glb`], ['.tscn', `${a.id}.tscn`], ['.json', `${a.id}.json`]]) {
    const g = path.join(dir, `${a.id}${suffix}`); const m = path.join(l1, l1Name);
    const same = fs.existsSync(g) && fs.existsSync(m) && fs.readFileSync(g).equals(fs.readFileSync(m));
    expect(same, `${a.id}: layer-1 mirror ${l1Name} identical to Godot copy`);
  }
  for (const suffix of ['_lod0.glb.import', '_lod1.glb.import']) {
    const f = path.join(dir, `${a.id}${suffix}`);
    expect(fs.existsSync(f) && fs.readFileSync(f, 'utf8').includes('importer="scene"'), `${a.id}: ${suffix} sidecar present (godot --import)`);
  }

  // renders
  const r0 = pngInfo(path.join(RENDERS, `${a.id}_quad.png`), `${a.id}_quad`);
  const r1 = pngInfo(path.join(RENDERS, `${a.id}_lod1_quad.png`), `${a.id}_lod1_quad`);

  const okCount = results.checks.slice(begin).filter((c) => c.ok).length; const total = results.checks.length - begin;
  results.assets[a.id] = {
    ok: okCount === total, checks_passed: okCount, checks_total: total,
    sky_role: a.role, lod0_triangles: l0.tris, lod1_triangles: l1i.tris, budget: a.budget, lod1_budget: a.lod1Budget,
    size_m: size.map((v) => +v.toFixed(2)), max_dim_m: +maxDim.toFixed(2),
    pivot: a.centered ? 'visual centre' : 'plateau top centre',
    materials: l0.mats.map((m) => ({ name: m.name, roughness: m.roughness, emissive: m.emissive })),
    vcol: { distinct: cs.distinct, lum_span: +cs.lumSpan.toFixed(3), mean_lum: +cs.meanLum.toFixed(3), white_frac: +cs.whiteFrac.toFixed(3) },
    render_mode: PURE_VCOL.has(a.id) ? '--vcol' : 'native (documented emissive)',
    renders: { lod0: r0, lod1: r1 },
  };
  fs.writeFileSync(path.join(dir, `${a.id}_validation.json`), JSON.stringify({ asset_id: a.id, ok: okCount === total, checks: results.checks.slice(begin) }, null, 2) + '\n');
}

// global checks
expect(SPECS.length >= 6, `asset count ${SPECS.length} >= 6`);
expect(SPECS.every((s) => s.id && s.role && ROLES.has(s.role)), 'every spec has an allowed sky_role');
const failed = results.checks.filter((c) => !c.ok);
results.ok = failed.length === 0;
results.summary = { assets: SPECS.length, checks: results.checks.length, passed: results.checks.length - failed.length, failed: failed.length };
fs.writeFileSync(path.join(HERE, 'validation_report.json'), JSON.stringify(results, null, 2) + '\n');
console.log(`F3-SKY VALIDATION: ${results.ok ? 'PASS' : 'FAIL'}  (${results.summary.passed}/${results.summary.checks} checks, ${SPECS.length} assets)`);
for (const c of failed) console.log(`  FAIL  ${c.msg}`);
for (const [id, a] of Object.entries(results.assets)) {
  console.log(`  ${a.ok ? 'ok  ' : 'FAIL'} ${id.padEnd(26)} ${a.sky_role.padEnd(8)} LOD0 ${String(a.lod0_triangles).padStart(5)}/${String(a.budget).padEnd(5)} LOD1 ${String(a.lod1_triangles).padStart(4)}/${String(a.lod1_budget).padEnd(4)}  ${a.size_m.map((v) => v.toFixed(1)).join(' x ')} m  mats ${a.materials.length}  vcol distinct ${String(a.vcol.distinct).padStart(3)} lumSpan ${a.vcol.lum_span.toFixed(2)} white ${(a.vcol.white_frac * 100).toFixed(0)}%  render ${a.render_mode}`);
}
process.exit(results.ok ? 0 : 1);
