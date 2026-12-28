#!/usr/bin/env node
// validate_b.mjs - validator for Pair B (Work) Wave 1: workshop, market_stalls, granary.
// Checks every state's LOD0 + LOD1 GLB (vcol contract, single mesh/primitive, 1 material, matte
// roughness 0.68-0.85, metallic 0, triangle budgets, pivot on ground, footprint/pivot consistent
// across the 4 swap-in-place states), the .tscn scenes (LOD0 + LOD1 visibility range + StaticBody3D
// BoxShape3D colliders 3-8, no collider blocking the door / customer opening), and the JSON metadata
// (footprint, height, door direction, colliders, region tag, states, lod).
// Exits non-zero on any failure. Writes per-asset <asset>_validation.json and validation_report.json.
import fs from 'node:fs';
import path from 'node:path';
import { readGlb, validateGlb, validateVcolProfile, summarizeGlb } from '../../lib/glb.mjs';
import { HERE, GATE_MODELS, GODOT_MODELS } from './lib_b.mjs';

const STATES = ['under_construction', 'intact', 'damaged', 'destroyed'];
const BUDGET = 15000;
const ASSETS = [
  // Wave 1 (unchanged: 445 checks)
  { id: 'workshop', kind: 'building', door: { x: [-2.78, 2.78], y: [0.0, 2.2], z: [1.8, 2.2], note: 'open front between the front posts' }, centreTol: 0.6 },
  { id: 'market_stalls', kind: 'market_set', door: { x: [-4.5, 4.5], y: [0.0, 2.0], z: [1.15, 2.6], note: 'customer standing strip on the +Z side of the counters' }, centreTol: 0.5 },
  { id: 'granary', kind: 'building', door: { x: [0.46, 1.54], y: [0.9, 3.25], z: [1.85, 2.2], note: 'door bay opening above the landing' }, centreTol: 0.6 },
  // Wave 2 additions
  { id: 'windmill', kind: 'building', door: { x: [-0.46, 0.46], y: [0.0, 2.2], z: [2.0, 2.75], note: 'arched door bay on +Z between the stone jambs' }, centreTol: 0.6, heightMax: 15 },
  { id: 'sawmill', kind: 'building', door: { x: [0.35, 3.65], y: [0.0, 2.2], z: [2.25, 2.9], note: 'open front-right bay of the open-sided sawshed' }, centreTol: 0.6, heightMax: 8 },
  { id: 'mine_cart', kind: 'prop', states: ['intact'], budget: 3000, minTris: 1200, colliders: [1, 2], heightMax: 4, minHeight: 1.0, centreTol: 0.5, door: null, aliasScene: true },
];

const all = [];
function makeCtx() {
  const checks = [];
  return {
    checks,
    expect(cond, msg) { checks.push({ ok: !!cond, msg }); return !!cond; },
  };
}
function overlap(a, b) {
  return Math.min(a.max[0], b.max[0]) - Math.max(a.min[0], b.min[0]) > 0.02 && Math.min(a.max[1], b.max[1]) - Math.max(a.min[1], b.min[1]) > 0.02 && Math.min(a.max[2], b.max[2]) - Math.max(a.min[2], b.min[2]) > 0.02;
}
function glbInfo(file, ctx, label) {
  if (!fs.existsSync(file)) { ctx.expect(false, `${label}: exists`); return null; }
  const { json, bin } = readGlb(file);
  const r = validateGlb(json, bin, { requireColor0: true });
  const vErrs = validateVcolProfile(json, bin);
  ctx.expect(r.ok && vErrs.length === 0, `${label}: verify-glb vcol profile (${[...r.errors, ...vErrs].length} error(s)) ${[...r.errors, ...vErrs].slice(0, 3).join('; ')}`);
  ctx.expect(!json.extensionsUsed || json.extensionsUsed.length === 0, `${label}: no glTF extensions (${(json.extensionsUsed || []).join(',')})`);
  const s = summarizeGlb(json, bin);
  const tris = s.primitives.reduce((a, p) => a + (p.triangles || 0), 0);
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const m of json.meshes || []) for (const p of m.primitives) {
    const a = json.accessors[p.attributes.POSITION];
    for (let k = 0; k < 3; k += 1) { mn[k] = Math.min(mn[k], a.min[k]); mx[k] = Math.max(mx[k], a.max[k]); }
  }
  const prims = (json.meshes || []).reduce((a, m) => a + m.primitives.length, 0);
  const mats = json.materials || [];
  const mat = mats[0] || {};
  const pbr = mat.pbrMetallicRoughness || {};
  return { json, bin, tris, mn, mx, meshes: (json.meshes || []).length, prims, matCount: mats.length, mats, roughness: pbr.roughnessFactor ?? 1, metallic: pbr.metallicFactor ?? 1, base: pbr.baseColorFactor ?? [1, 1, 1, 1] };
}

const report = { generated_by: 'validate_b.mjs', pair: 'b2-work-b', assets: [], checks: [], ok: false };
for (const def of ASSETS) {
  const ctx = makeCtx();
  const dir = path.join(GODOT_MODELS, def.id);
  const l1 = path.join(GATE_MODELS, def.id);
  const metaFile = path.join(dir, `${def.id}.json`);
  ctx.expect(fs.existsSync(metaFile), `${def.id}: metadata json exists`);
  ctx.expect(fs.existsSync(path.join(l1, `${def.id}.json`)), `${def.id}: layer-1 metadata copy exists`);
  let meta = {};
  try { meta = JSON.parse(fs.readFileSync(metaFile, 'utf8')); } catch { /* handled by checks */ }
  ctx.expect(meta.asset_id === def.id, `${def.id}: asset_id`);
  ctx.expect(meta.kind === def.kind, `${def.id}: kind = ${def.kind}`);
  ctx.expect(meta.footprint && typeof meta.footprint.width === 'number' && typeof meta.footprint.depth === 'number', `${def.id}: footprint width/depth`);
  ctx.expect(def.kind === 'prop' ? (typeof meta.door_direction === 'string' && meta.door_direction.length > 0) : (typeof meta.door_direction === 'string' && meta.door_direction === '+Z'), def.kind === 'prop' ? `${def.id}: door_direction documented` : `${def.id}: door_direction '+Z'`);
  ctx.expect(typeof meta.region_tag === 'string' && meta.region_tag.length > 0, `${def.id}: region_tag`);
  ctx.expect(meta.lod && typeof meta.lod.far_lod_begin_distance_m === 'number', `${def.id}: lod block (far_lod_begin_distance_m)`);
  const colRange = def.colliders || [3, 8];
  ctx.expect(Array.isArray(meta.colliders) && meta.colliders.length >= colRange[0] && meta.colliders.length <= colRange[1], `${def.id}: top-level colliders array referencing the intact state (${(meta.colliders || []).length}, ${colRange[0]}..${colRange[1]})`);
  const states = def.states || STATES;
  ctx.expect(meta.states && states.every((s) => meta.states[s]), `${def.id}: ${def.kind === 'prop' ? 'intact state' : 'all 4 states'} present in metadata`);

  const intact = meta.states?.intact;
  let intactBoxes = null;
  const stateStats = {};
  for (const st of states) {
    const name = `${def.id}_${st}`;
    const l0 = glbInfo(path.join(dir, `${name}_lod0.glb`), ctx, `${name}_lod0`);
    const l1g = glbInfo(path.join(dir, `${name}_lod1.glb`), ctx, `${name}_lod1`);
    ctx.expect(fs.existsSync(path.join(l1, `${name}_lod0.glb`)) && fs.existsSync(path.join(l1, `${name}_lod1.glb`)), `${name}: layer-1 GLB copies exist`);
    ctx.expect(fs.existsSync(path.join(l1, `${name}.tscn`)), `${name}: layer-1 tscn copy exists`);
    if (!l0 || !l1g) continue;
    ctx.expect(l0.meshes === 1 && l0.prims === 1, `${name}_lod0: one mesh, one primitive (${l0.meshes}/${l0.prims})`);
    ctx.expect(l1g.meshes === 1 && l1g.prims === 1, `${name}_lod1: one mesh, one primitive (${l1g.meshes}/${l1g.prims})`);
    ctx.expect(l0.matCount === 1 && l1g.matCount === 1, `${name}: one shared material per state (${l0.matCount}/${l1g.matCount})`);
    ctx.expect(l0.roughness >= 0.68 && l0.roughness <= 0.85 && l0.metallic === 0, `${name}_lod0: matte material roughness ${l0.roughness} in 0.68..0.85, metallic 0`);
    ctx.expect(l0.base.every((v) => Math.abs(v - 1) < 1e-6), `${name}_lod0: white baseColorFactor (vertex colours carry albedo)`);
    const budget = def.budget ?? BUDGET, minTris = def.minTris ?? 3500;
    ctx.expect(l0.tris <= budget, `${name}_lod0: ${l0.tris} tris <= ${budget}`);
    ctx.expect(l0.tris >= minTris, `${name}_lod0: not an empty/placeholder state (${l0.tris} tris >= ${minTris})`);
    ctx.expect(l1g.tris < l0.tris * 0.45 && l1g.tris > 0, `${name}_lod1: far LOD ${l1g.tris} tris < 45% of LOD0 (${l0.tris})`);
    ctx.expect(l0.mn[1] >= -0.02 && l0.mn[1] <= 0.06, `${name}_lod0: pivot on ground (min y ${l0.mn[1].toFixed(3)})`);
    ctx.expect(l1g.mn[1] >= -0.05 && l1g.mn[1] <= 0.08, `${name}_lod1: pivot on ground (min y ${l1g.mn[1].toFixed(3)})`);
    ctx.expect(Math.abs((l0.mn[1] + l0.mx[1]) / 2 - (l1g.mn[1] + l1g.mx[1]) / 2) < l0.mx[1] * 0.5, `${name}: LOD1 height roughly matches LOD0 (${l1g.mx[1].toFixed(2)} vs ${l0.mx[1].toFixed(2)})`);
    // metadata matches GLB
    const ms = meta.states?.[st] || {};
    ctx.expect(ms.triangles_lod0 === l0.tris && ms.triangles_lod1 === l1g.tris, `${name}: metadata triangle counts match GLBs (${ms.triangles_lod0}/${ms.triangles_lod1} vs ${l0.tris}/${l1g.tris})`);
    ctx.expect(ms.size && Math.abs(ms.height - l0.mx[1]) < 0.011 && Math.abs(ms.size[0] - (l0.mx[0] - l0.mn[0])) < 0.02 && Math.abs(ms.size[2] - (l0.mx[2] - l0.mn[2])) < 0.02, `${name}: metadata height ${ms.height} / size match GLB bounds`);
    ctx.expect(ms.glb_lod0 === `res://assets/models/pairs/b2-work-b/${def.id}/${name}_lod0.glb` && ms.glb_lod1 === `res://assets/models/pairs/b2-work-b/${def.id}/${name}_lod1.glb` && ms.scene === `res://assets/models/pairs/b2-work-b/${def.id}/${name}.tscn`, `${name}: metadata res:// paths`);
    // swap-in-place: every state overlaps the intact state's XZ box and shares its centre region
    if (st === 'intact') intactBoxes = { min: l0.mn, max: l0.mx };
    if (intactBoxes) {
      const cur = { min: l0.mn, max: l0.mx };
      const ox = Math.min(cur.max[0], intactBoxes.max[0]) - Math.max(cur.min[0], intactBoxes.min[0]);
      const oz = Math.min(cur.max[2], intactBoxes.max[2]) - Math.max(cur.min[2], intactBoxes.min[2]);
      const ix = intactBoxes.max[0] - intactBoxes.min[0], iz = intactBoxes.max[2] - intactBoxes.min[2];
      ctx.expect(ox / ix > 0.6 && oz / iz > 0.6, `${name}: swap-in-place footprint overlaps intact (${(ox / ix * 100).toFixed(0)}% x, ${(oz / iz * 100).toFixed(0)}% z)`);
      const cx = (cur.min[0] + cur.max[0]) / 2, cx0 = (intactBoxes.min[0] + intactBoxes.max[0]) / 2;
      const cz = (cur.min[2] + cur.max[2]) / 2, cz0 = (intactBoxes.min[2] + intactBoxes.max[2]) / 2;
      ctx.expect(Math.abs(cx - cx0) < def.centreTol && Math.abs(cz - cz0) < def.centreTol, `${name}: footprint centre within ${def.centreTol} m of intact (dx ${(cx - cx0).toFixed(2)}, dz ${(cz - cz0).toFixed(2)})`);
    }
    // scene file
    const sceneFile = path.join(dir, `${name}.tscn`);
    if (ctx.expect(fs.existsSync(sceneFile), `${name}.tscn exists`)) {
      const t = fs.readFileSync(sceneFile, 'utf8');
      ctx.expect(t.includes(`res://assets/models/pairs/b2-work-b/${def.id}/${name}_lod0.glb`) && t.includes(`res://assets/models/pairs/b2-work-b/${def.id}/${name}_lod1.glb`), `${name}.tscn: references LOD0 + LOD1 GLBs`);
      ctx.expect(/visibility_range_begin = 45\.0/.test(t), `${name}.tscn: LOD1 visibility_range_begin = 45.0`);
      ctx.expect(t.includes('type="StaticBody3D"'), `${name}.tscn: has StaticBody3D`);
      const boxes = (t.match(/type="BoxShape3D"/g) || []).length;
      const nodes = (t.match(/type="CollisionShape3D"/g) || []).length;
      ctx.expect(boxes === nodes && boxes >= colRange[0] && boxes <= colRange[1], `${name}.tscn: ${boxes} BoxShape3D box colliders (${colRange[0]}..${colRange[1]})`);
      const metaCols = Array.isArray(ms.colliders) ? ms.colliders.length : 0;
      ctx.expect(boxes === metaCols, `${name}: tscn colliders (${boxes}) == metadata colliders (${metaCols})`);
      // collect collider boxes from the scene and test the door/customer opening
      const colBoxes = [];
      for (const mm of t.matchAll(/size = Vector3\(([^)]+)\)/g)) {
        const size = mm[1].split(',').map((v) => +v.trim());
        colBoxes.push({ size });
      }
      const centres = [];
      for (const mm of t.matchAll(/transform = Transform3D\(1, 0, 0, 0, 1, 0, 0, 0, 1, ([^)]+)\)/g)) centres.push(mm[1].split(',').map((v) => +v.trim()));
      const cols = colBoxes.map((c, i) => ({ min: c.size.map((s, k) => centres[i][k] - s / 2), max: c.size.map((s, k) => centres[i][k] + s / 2) }));
      if (ms.colliders) for (const c of ms.colliders) {
        ctx.expect(Array.isArray(c.center) && Array.isArray(c.size) && c.size.every((v) => v > 0), `${name}: collider entry is a positive box ${JSON.stringify(c.center)}`);
      }
      const doorBox = def.door ? { min: [def.door.x[0], def.door.y[0], def.door.z[0]], max: [def.door.x[1], def.door.y[1], def.door.z[1]] } : null;
      if (doorBox && (st === 'intact' || st === 'damaged')) {
        const blocked = cols.filter((c) => overlap(c, doorBox));
        ctx.expect(blocked.length === 0, `${name}: door/customer opening free of colliders (${blocked.length} blocker(s), ${def.door.note})`);
      }
      if (def.id === 'granary' && doorBox && (st === 'intact' || st === 'damaged')) {
        // the landing + stair colliders must stay inside / below the door bay so the approach is walkable
        const doorCols = cols.filter((c) => overlap(c, doorBox));
        ctx.expect(doorCols.length === 0, `${name}: granary door bay has no collider inside the doorway`);
      }
      stateStats[st] = { tris_lod0: l0.tris, tris_lod1: l1g.tris, colliders: boxes, height: +l0.mx[1].toFixed(2), size: [+(l0.mx[0] - l0.mn[0]).toFixed(2), +(l0.mx[1] - l0.mn[1]).toFixed(2), +(l0.mx[2] - l0.mn[2]).toFixed(2)], bounds_min: l0.mn.map((v) => +v.toFixed(2)), bounds_max: l0.mx.map((v) => +v.toFixed(2)), material_roughness: l0.roughness };
    }
  }
  if (def.aliasScene) {
    for (const [tag, dir2] of [['godot', dir], ['layer-1', l1]]) {
      const af = path.join(dir2, `${def.id}.tscn`);
      const ok = fs.existsSync(af);
      ctx.expect(ok, `${def.id}: ${tag} prop alias scene ${def.id}.tscn exists`);
      if (ok) {
        const at = fs.readFileSync(af, 'utf8');
        ctx.expect(at.includes(`res://assets/models/pairs/b2-work-b/${def.id}/${def.id}_intact_lod0.glb`) && at.includes('visibility_range_begin = 45.0') && at.includes('type="StaticBody3D"'), `${def.id}: ${tag} alias scene references intact LOD0 + LOD1 visibility range + StaticBody3D`);
      }
    }
  }
  // footprint sanity: intact bounds fit the declared footprint (with 15% slack for hanging cloth/stock)
  if (intact && intactBoxes) {
    const w = intactBoxes.max[0] - intactBoxes.min[0], d = intactBoxes.max[2] - intactBoxes.min[2];
    ctx.expect(Math.abs(w - meta.footprint.width) / meta.footprint.width < 0.15, `${def.id}: intact width ${w.toFixed(2)} matches declared footprint.width ${meta.footprint.width} (±15%)`);
    ctx.expect(Math.abs(d - meta.footprint.depth) / meta.footprint.depth < 0.15, `${def.id}: intact depth ${d.toFixed(2)} matches declared footprint.depth ${meta.footprint.depth} (±15%)`);
    const minH = def.minHeight ?? 2.5, maxH = def.heightMax ?? 12;
    ctx.expect(intactBoxes.max[1] > minH && intactBoxes.max[1] < maxH, `${def.id}: intact height ${intactBoxes.max[1].toFixed(2)} plausible (${minH}..${maxH} m)`);
    ctx.expect(typeof meta.material === 'string' && meta.material.length > 0, `${def.id}: material documented in metadata`);
  }
  const failed = ctx.checks.filter((c) => !c.ok);
  report.assets.push({ asset: def.id, ok: failed.length === 0, passed: ctx.checks.length - failed.length, failed: failed.length, states: stateStats });
  report.checks.push(...ctx.checks.map((c) => ({ asset: def.id, ...c })));
  fs.writeFileSync(path.join(dir, `${def.id}_validation.json`), JSON.stringify({ asset: def.id, generated_by: 'validate_b.mjs', ok: failed.length === 0, passed: ctx.checks.length - failed.length, failed: failed.length, states: stateStats, checks: ctx.checks }, null, 2) + '\n');
  fs.writeFileSync(path.join(l1, `${def.id}_validation.json`), JSON.stringify({ asset: def.id, generated_by: 'validate_b.mjs', ok: failed.length === 0, passed: ctx.checks.length - failed.length, failed: failed.length, states: stateStats, checks: ctx.checks }, null, 2) + '\n');
}
report.ok = report.assets.every((a) => a.ok);
report.totals = { assets: report.assets.length, passed: report.checks.filter((c) => c.ok).length, failed: report.checks.filter((c) => !c.ok).length };
fs.writeFileSync(path.join(HERE, 'validation_report.json'), JSON.stringify(report, null, 2) + '\n');
console.log('Pair B (Work) Wave 1 + Wave 2 validation:');
for (const a of report.assets) console.log(`  ${a.ok ? 'PASS' : 'FAIL'}  ${a.asset.padEnd(14)} ${a.passed} passed, ${a.failed} failed  ` + Object.entries(a.states).map(([s, v]) => `${s}:${v.tris_lod0}/${v.tris_lod1}/${v.colliders}c`).join('  '));
for (const c of report.checks.filter((x) => !x.ok).slice(0, 20)) console.log(`  FAIL: ${c.asset}: ${c.msg}`);
console.log(`TOTAL assets=${report.totals.assets} passed=${report.totals.passed} failed=${report.totals.failed}`);
process.exit(report.ok ? 0 : 1);
