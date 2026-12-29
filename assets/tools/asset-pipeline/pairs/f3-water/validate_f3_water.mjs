#!/usr/bin/env node
// validate_f3_water.mjs — Pair F3 (Water / Sea prop set) validator. Exits non-zero on any failure.
//   node assets/tools/asset-pipeline/pairs/f3-water/validate_f3_water.mjs
// Checks every asset: GLB vcol contract (validateGlb + validateVcolProfile), budgets (LOD0 + LOD1),
// material count/roughness/metallic/white factor/emissive policy, waterline bounds (y = 0 surface:
// geometry must extend below AND above 0), metadata (waterline fields, footprint, region, colliders,
// glow notes), scene (.tscn LODs + box colliders + res:// paths), layer-1 mirrors and .glb.import
// sidecars. Writes validation_report.json here + <asset_id>_validation.json into each Godot folder.
import fs from 'node:fs';
import path from 'node:path';
import { HERE, WORKTREE, GODOT_ROOT, L1_ROOT, RES_ROOT, readGlb } from './lib_water.mjs';
import { validateGlb, validateVcolProfile, summarizeGlb } from '../../lib/glb.mjs';

const results = { generated_by: 'validate_f3_water.mjs', checks: [], assets: {}, ok: false };
const pass = (m) => results.checks.push({ ok: true, msg: m });
const fail = (m) => results.checks.push({ ok: false, msg: m });
const expect = (c, m) => { if (c) pass(m); else fail(m); return c; };
const REGIONS = new Set(['SUNLIT_WILDS', 'BASALT_CANYONS', 'CRYSTAL_HIGHLANDS', 'ASH_RIFT', 'any']);

// Specs — order = core six first, then optional extras
const ASSETS = [
  { id: 'shipwreck_boat', budget: 8000, lod1Budget: 2500, region: 'SUNLIT_WILDS', glow: false, minColliders: 5, maxColliders: 8, minSubmerged: 1.2, minHeight: 2.5 },
  { id: 'sunken_arch_ruin', budget: 8000, region: 'SUNLIT_WILDS', glow: false, minColliders: 6, maxColliders: 10, minSubmerged: 1.2, minHeight: 5.0 },
  { id: 'sea_stack_cluster', budget: 7000, region: 'BASALT_CANYONS', glow: false, minColliders: 4, maxColliders: 8, minSubmerged: 1.5, minHeight: 8.0 },
  { id: 'dock_ruin', budget: 5000, region: 'SUNLIT_WILDS', glow: false, minColliders: 5, maxColliders: 9, minSubmerged: 1.5, minHeight: 3.0 },
  { id: 'lily_reed_cluster', budget: 3500, region: 'SUNLIT_WILDS', glow: false, minColliders: 1, maxColliders: 1, minSubmerged: 0.3, minHeight: 1.0 },
  { id: 'drowned_statue_head', budget: 5000, region: 'SUNLIT_WILDS', glow: false, minColliders: 3, maxColliders: 6, minSubmerged: 1.2, minHeight: 2.0 },
  { id: 'driftwood_debris', budget: 3000, region: 'any', glow: false, minColliders: 2, maxColliders: 5, minSubmerged: 0.4, minHeight: 0.5 },
  { id: 'tide_lantern_buoy', budget: 2500, region: 'CRYSTAL_HIGHLANDS', glow: true, glowEmissive: [0.45, 0.86, 1.0], minColliders: 1, maxColliders: 3, minSubmerged: 1.2, minHeight: 2.5 },
  { id: 'sunken_obelisk', budget: 4500, region: 'CRYSTAL_HIGHLANDS', glow: true, glowEmissive: [0.35, 0.85, 1.0], minColliders: 3, maxColliders: 6, minSubmerged: 1.2, minHeight: 3.5 },
  { id: 'coral_crystal_garden', budget: 4000, region: 'CRYSTAL_HIGHLANDS', glow: false, minColliders: 2, maxColliders: 5, minSubmerged: 0.4, minHeight: 1.2 },
];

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
    baseColorFactor: m.pbrMetallicRoughness?.baseColorFactor ?? [1, 1, 1, 1], hasTexture: !!m.pbrMetallicRoughness?.baseColorTexture, emissive: m.emissiveFactor ?? null,
  }));
  const nodes = (json.nodes || []).map((n) => n.name);
  return { json, tris, mn, mx, mats, s, nodes };
}

for (const a of ASSETS) {
  const dir = path.join(GODOT_ROOT, a.id); const l1 = path.join(L1_ROOT, a.id);
  const begin = results.checks.length;
  const metaFile = path.join(dir, `${a.id}.json`);
  if (!fs.existsSync(metaFile)) { fail(`${a.id}: metadata JSON missing`); continue; }
  const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
  const l0 = glbInfo(path.join(dir, `${a.id}_lod0.glb`), `${a.id}_lod0`);
  const l1i = glbInfo(path.join(dir, `${a.id}_lod1.glb`), `${a.id}_lod1`);
  if (!l0 || !l1i) continue;

  // ── budgets / LODs
  expect(l0.tris <= a.budget, `${a.id}: LOD0 triangles ${l0.tris} <= budget ${a.budget}`);
  expect(l0.tris === meta.lod0_triangles, `${a.id}: metadata lod0_triangles ${meta.lod0_triangles} matches GLB ${l0.tris}`);
  expect(l1i.tris === meta.lod1_triangles, `${a.id}: metadata lod1_triangles ${meta.lod1_triangles} matches GLB ${l1i.tris}`);
  if (a.lod1Budget) expect(l1i.tris <= a.lod1Budget, `${a.id}: LOD1 triangles ${l1i.tris} <= LOD1 budget ${a.lod1Budget}`);
  expect(l1i.tris < l0.tris && l1i.tris <= l0.tris * 0.8, `${a.id}: far LOD lighter (${l1i.tris} vs ${l0.tris}, <=80%)`);

  // ── material policy: 1 vcol matte; optional 2nd world_glow (documented emissive accent) only when glow:true
  expect(l0.mats.length === (a.glow ? 2 : 1), `${a.id}: material count ${l0.mats.length} (${a.glow ? 'vcol + documented glow accent' : 'single vcol material'})`);
  expect(l0.mats.every((m) => m.roughness >= 0.68 && m.roughness <= 0.85), `${a.id}: roughness in 0.68..0.85 (${l0.mats.map((m) => m.roughness).join(', ')})`);
  expect(l0.mats.every((m) => m.metallic === 0), `${a.id}: metallic 0 (matte)`);
  expect(l0.mats.every((m) => m.baseColorFactor.every((v) => Math.abs(v - 1) < 1e-4) && !m.hasTexture), `${a.id}: white base factor, untextured`);
  expect(l0.s.counts.textures === 0 && l0.s.counts.images === 0 && (l0.s.counts.samplers ?? 0) === 0, `${a.id}: zero textures/images/samplers`);
  const vcolMat = l0.mats.find((m) => m.name === 'world_vcol');
  expect(!!vcolMat && vcolMat.roughness === 0.8 && !vcolMat.emissive, `${a.id}: world_vcol roughness 0.8, no emissive`);
  if (a.glow) {
    const gm = l0.mats.find((m) => m.name === 'world_glow');
    expect(!!gm, `${a.id}: documented world_glow material present`);
    if (gm) {
      expect(Array.isArray(gm.emissive) && gm.emissive.length === 3 && gm.emissive.every((v, k) => Math.abs(v - a.glowEmissive[k]) < 0.02), `${a.id}: world_glow emissiveFactor ${JSON.stringify(gm.emissive)} == ${JSON.stringify(a.glowEmissive)}`);
      expect(gm.roughness === 0.72, `${a.id}: world_glow roughness 0.72`);
    }
    expect(Array.isArray(meta.glow_emissive_factor) && meta.glow_emissive_factor.every((v, k) => Math.abs(v - a.glowEmissive[k]) < 0.02), `${a.id}: metadata glow_emissive_factor matches`);
    expect(typeof meta.materials_note === 'string' && meta.materials_note.length > 20, `${a.id}: metadata documents the emissive accent (materials_note)`);
    expect(l0.nodes.some((n) => /_glow$/.test(n || '')), `${a.id}: GLB has a separate *_glow node`);
    expect((l1i.mats.length === 2) && l1i.mats.some((m) => m.name === 'world_glow' && m.emissive), `${a.id}: LOD1 keeps the 2-material glow contract`);
  } else {
    expect(l0.mats.every((m) => !m.emissive), `${a.id}: pure vcol — no emissive material`);
  }
  expect(JSON.stringify(meta.materials) === JSON.stringify(a.glow ? ['world_vcol', 'world_glow'] : ['world_vcol']), `${a.id}: metadata materials list matches`);

  // ── waterline bounds: y = 0 is the water surface
  const mn = l0.mn, mx = l0.mx, size = [mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]];
  expect(mn[1] < -0.25 && mx[1] > 0.5, `${a.id}: geometry straddles the waterline (y ${mn[1].toFixed(2)} .. +${mx[1].toFixed(2)})`);
  expect(-mn[1] >= a.minSubmerged, `${a.id}: submerged depth ${(-mn[1]).toFixed(2)} m >= ${a.minSubmerged} m`);
  expect(-mn[1] <= 4.4, `${a.id}: submerged depth ${(-mn[1]).toFixed(2)} m <= 4.4 m seabed guard`);
  expect(mx[1] >= a.minHeight, `${a.id}: height above water +${mx[1].toFixed(2)} m >= ${a.minHeight} m`);
  expect(/water/i.test(meta.units || '') && /water/i.test(meta.pivot || ''), `${a.id}: metadata units/pivot state the waterline convention`);
  const cx = (mn[0] + mx[0]) / 2, cz = (mn[2] + mx[2]) / 2;
  expect(Math.abs(cx) <= size[0] * 0.3 + 0.5 && Math.abs(cz) <= size[2] * 0.3 + 0.5, `${a.id}: footprint centred on pivot (centre ${cx.toFixed(2)}, ${cz.toFixed(2)}; size ${size[0].toFixed(1)} x ${size[2].toFixed(1)})`);
  expect(meta.waterline_y === 0, `${a.id}: metadata waterline_y === 0`);
  expect(Math.abs(meta.submerged_depth_m - (-mn[1])) <= 0.06, `${a.id}: metadata submerged_depth_m ${meta.submerged_depth_m} matches GLB ${(-mn[1]).toFixed(2)}`);
  expect(Math.abs(meta.height_above_water_m - mx[1]) <= 0.06, `${a.id}: metadata height_above_water_m ${meta.height_above_water_m} matches GLB ${mx[1].toFixed(2)}`);
  expect(!!meta.footprint && meta.footprint.width > 0 && meta.footprint.depth > 0, `${a.id}: metadata footprint width/depth positive`);
  expect(Math.abs(meta.footprint.width - size[0]) <= size[0] * 0.22 + 0.5 && Math.abs(meta.footprint.depth - size[2]) <= size[2] * 0.22 + 0.5, `${a.id}: metadata footprint ${meta.footprint.width} x ${meta.footprint.depth} tracks GLB ${size[0].toFixed(1)} x ${size[2].toFixed(1)}`);
  // LOD1 keeps the waterline story
  expect(l1i.mn[1] <= 0.05 && l1i.mx[1] >= mx[1] * 0.7, `${a.id}: LOD1 still spans the waterline (y ${l1i.mn[1].toFixed(2)} .. +${l1i.mx[1].toFixed(2)})`);

  // ── metadata
  expect(meta.asset_id === a.id && meta.kind === 'water_prop', `${a.id}: metadata id/kind (${meta.kind})`);
  expect(typeof meta.name === 'string' && meta.name.length > 4, `${a.id}: metadata name`);
  expect(REGIONS.has(meta.region_tag), `${a.id}: region_tag '${meta.region_tag}' valid`);
  if (a.region) expect(meta.region_tag === a.region, `${a.id}: region_tag is ${a.region}`);
  expect(typeof meta.silhouette_note === 'string' && meta.silhouette_note.length > 20, `${a.id}: metadata silhouette_note`);
  expect(typeof meta.waterline_story === 'string' && meta.waterline_story.length > 10, `${a.id}: metadata waterline_story`);
  expect(typeof meta.colliders_note === 'string' && meta.colliders_note.length > 20, `${a.id}: metadata colliders_note`);
  expect(typeof meta.placement === 'string' && /WATER_Y/.test(meta.placement), `${a.id}: metadata placement mentions WATER_Y`);
  expect(meta.scene === `${RES_ROOT}/${a.id}/${a.id}.tscn` && meta.glb_lod0 === `${RES_ROOT}/${a.id}/${a.id}_lod0.glb` && meta.glb_lod1 === `${RES_ROOT}/${a.id}/${a.id}_lod1.glb`, `${a.id}: metadata res:// paths`);
  if (a.id === 'dock_ruin') expect(typeof meta.emissive_note === 'string' && meta.emissive_note.length > 20, `${a.id}: metadata documents the bright-vcol lantern (emissive_note)`);
  // colliders
  const cols = meta.colliders;
  expect(Array.isArray(cols) && cols.length >= a.minColliders && cols.length <= a.maxColliders, `${a.id}: colliders ${cols?.length} in [${a.minColliders}, ${a.maxColliders}]`);
  expect(cols.every((c) => c.type === 'box' && c.size.every((v) => v > 0) && c.center.length === 3 && !!c.label), `${a.id}: colliders are labelled boxes`);
  expect(cols.every((c) => c.center[1] - c.size[1] / 2 >= -4.5 && c.center[1] + c.size[1] / 2 > 0.15), `${a.id}: colliders stay in range and reach above water`);
  expect(cols.every((c) => Math.abs(c.center[0]) <= size[0] / 2 + 0.6 && Math.abs(c.center[2]) <= size[2] / 2 + 0.6), `${a.id}: colliders sit inside the footprint`);

  // ── scene .tscn
  const tscnFile = path.join(dir, `${a.id}.tscn`);
  if (!fs.existsSync(tscnFile)) fail(`${a.id}: scene missing`); else {
    const t = fs.readFileSync(tscnFile, 'utf8');
    expect(t.includes(`${a.id}_lod0.glb`) && t.includes(`${a.id}_lod1.glb`), `${a.id}: scene instances LOD0 and LOD1`);
    expect(t.includes('visibility_range_begin'), `${a.id}: scene sets LOD1 visibility_range_begin`);
    const nShape = (t.match(/type="BoxShape3D"/g) || []).length;
    const nCol = (t.match(/type="CollisionShape3D"/g) || []).length;
    expect(nShape === cols.length && nCol === cols.length, `${a.id}: scene has ${cols.length} box colliders (${nShape} shapes / ${nCol} nodes)`);
    expect(t.includes(`path="${RES_ROOT}/${a.id}/${a.id}_lod0.glb"`) && t.includes(`path="${RES_ROOT}/${a.id}/${a.id}_lod1.glb"`), `${a.id}: scene res:// paths correct`);
    expect(t.includes(`load_steps=${cols.length + 3}`), `${a.id}: scene load_steps matches collider count`);
  }
  // ── files: layer-1 mirrors + Godot deliverables + import sidecars
  for (const [label, f] of [
    ['layer-1 lod0', path.join(l1, `${a.id}_lod0.glb`)], ['layer-1 lod1', path.join(l1, `${a.id}_lod1.glb`)], ['layer-1 scene', path.join(l1, `${a.id}.tscn`)], ['layer-1 meta', path.join(l1, `${a.id}.json`)],
    ['godot meta', path.join(dir, `${a.id}.json`)], ['godot lod0 import', path.join(dir, `${a.id}_lod0.glb.import`)], ['godot lod1 import', path.join(dir, `${a.id}_lod1.glb.import`)],
  ]) expect(fs.existsSync(f), `${a.id}: ${label} present`);

  const okCount = results.checks.slice(begin).filter((c) => c.ok).length; const total = results.checks.length - begin;
  results.assets[a.id] = {
    ok: okCount === total, checks_passed: okCount, checks_total: total, lod0_triangles: l0.tris, lod1_triangles: l1i.tris, budget: a.budget,
    height_m: +l0.mx[1].toFixed(2), submerged_depth_m: +(-l0.mn[1]).toFixed(2), size_xz: [+size[0].toFixed(2), +size[2].toFixed(2)],
    colliders: cols.length, materials: l0.mats.map((m) => ({ name: m.name, roughness: m.roughness, emissive: m.emissive })),
  };
  fs.writeFileSync(path.join(dir, `${a.id}_validation.json`), JSON.stringify({ asset_id: a.id, ok: okCount === total, checks: results.checks.slice(begin) }, null, 2) + '\n');
}

// render inventory (informational; not a pass condition — verify PNGs with verify-png.mjs)
const renderDir = path.join(HERE, 'renders');
const renders = fs.existsSync(renderDir) ? fs.readdirSync(renderDir).filter((f) => f.endsWith('.png')).sort() : [];
const missingRenders = [];
for (const a of ASSETS) {
  for (const want of [`${a.id}_quad.png`, `${a.id}_lod1_quad.png`]) if (!renders.includes(want)) missingRenders.push(want);
}
results.renders = { count: renders.length, files: renders, missing_required: missingRenders };

const failed = results.checks.filter((c) => !c.ok);
results.ok = failed.length === 0;
results.summary = { checks: results.checks.length, passed: results.checks.length - failed.length, failed: failed.length };
fs.writeFileSync(path.join(HERE, 'validation_report.json'), JSON.stringify(results, null, 2) + '\n');
console.log(`F3-WATER VALIDATION: ${results.ok ? 'PASS' : 'FAIL'}  (${results.summary.passed}/${results.summary.checks} checks)`);
for (const c of failed) console.log(`  FAIL  ${c.msg}`);
for (const [id, a] of Object.entries(results.assets)) console.log(`  ${a.ok ? 'ok  ' : 'FAIL'} ${id.padEnd(22)} LOD0 ${String(a.lod0_triangles).padStart(5)}/${String(a.budget).padEnd(5)} LOD1 ${String(a.lod1_triangles).padStart(4)}  h=+${a.height_m}  submerged ${a.submerged_depth_m}  colliders ${a.colliders}  mats ${a.materials.length}`);
console.log(`  renders present: ${renders.length}${missingRenders.length ? `  (missing required: ${missingRenders.join(', ')})` : '  (all required *_quad.png present)'}`);
process.exit(results.ok ? 0 : 1);
