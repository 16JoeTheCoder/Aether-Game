#!/usr/bin/env node
// validate_faith.mjs - Pair C (Faith & defence) Wave 1 validator: church, chapel, bell_tower.
// Exits non-zero on any failure. Writes validation_report.json beside this script and copies
// <asset>_validation.json into the layer-1 and Godot deliverable folders.
//
//   node assets/tools/asset-pipeline/pairs/c1-faith-a/validate_faith.mjs
//
// Checks per asset: metadata schema, 4 states, GLB vcol contract (lib/glb.mjs), triangle budget,
// one mesh / one primitive / one shared material, matte roughness 0.68..0.85, texture-free,
// pivot on ground, LOD1 lighter + grounded, metadata numbers match the GLBs, .tscn wiring
// (LOD0 + LOD1 visibility range + box colliders), walkable door openings (intact + damaged),
// and cross-asset silhouette hierarchy (church > bell tower > chapel in height; church widest).
import fs from 'node:fs';
import path from 'node:path';
import { HERE, WORKTREE, GATE_MODELS, GODOT_MODELS, readGlb } from './lib_faith.mjs';
import { validateGlb, validateVcolProfile, summarizeGlb } from '../../lib/glb.mjs';

const AETHER = path.join(WORKTREE, 'aether');
const ASSETS = ['church', 'chapel', 'bell_tower'];
const BUDGET = { church: 30000, chapel: 15000, bell_tower: 15000 };
const STATES = ['under_construction', 'intact', 'damaged', 'destroyed'];
const CENTER_TOL = { intact: 0.62, damaged: 0.62, destroyed: 1.25, under_construction: 0.62 };
const results = { generated_by: 'validate_faith.mjs', pair: 'c1-faith-a', checks: [], stats: {}, ok: false };
const fail = (msg) => results.checks.push({ ok: false, msg });
const pass = (msg) => results.checks.push({ ok: true, msg });
const expect = (cond, msg) => { if (cond) pass(msg); else fail(msg); return cond; };
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const resToFile = (res) => path.join(AETHER, res.replace(/^res:\/\//, '').replace(/\//g, path.sep));
const fmt = (v) => v.toFixed(3);

function glbCheck(file, label) {
  if (!fs.existsSync(file)) { fail(`${label}: missing ${path.basename(file)}`); return null; }
  const { json, bin } = readGlb(file);
  const r = validateGlb(json, bin, { requireColor0: true });
  const vErrs = validateVcolProfile(json, bin);
  expect(r.ok && vErrs.length === 0, `${label}: verify-glb vcol profile (${[...r.errors, ...vErrs].length} errors) ${[...r.errors, ...vErrs].slice(0, 2).join('; ')}`);
  const s = summarizeGlb(json, bin);
  const tris = s.primitives.reduce((a, p) => a + (p.triangles || 0), 0);
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const m of json.meshes || []) for (const p of m.primitives) {
    const a = json.accessors[p.attributes.POSITION];
    for (let k = 0; k < 3; k += 1) { mn[k] = Math.min(mn[k], a.min[k]); mx[k] = Math.max(mx[k], a.max[k]); }
  }
  const mats = (json.materials || []).map((m) => ({ name: m.name, roughness: m.pbrMetallicRoughness?.roughnessFactor ?? 1, metallic: m.pbrMetallicRoughness?.metallicFactor ?? 1, baseColorFactor: m.pbrMetallicRoughness?.baseColorFactor ?? [1, 1, 1, 1] }));
  const nodes = (json.nodes || []).filter((n) => n.mesh !== undefined);
  const meshUse = new Set(nodes.map((n) => n.mesh));
  return { json, bin, summary: s, tris, mn, mx, mats, nodeCount: nodes.length, distinctMeshes: meshUse.size };
}

function validateAsset(assetId) {
  const dir = path.join(GODOT_MODELS, assetId);
  const metaFile = path.join(dir, `${assetId}.json`);
  const before = results.checks.length;
  if (!fs.existsSync(metaFile)) { fail(`${assetId}: metadata JSON missing at ${metaFile}`); return { ok: false }; }
  const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
  expect(meta.asset_id === assetId && meta.kind === 'building', `${assetId}: metadata id/kind`);
  expect(meta.door_direction === '+Z', `${assetId}: door_direction ${meta.door_direction}`);
  expect(typeof meta.region_tag === 'string' && meta.region_tag.length > 0, `${assetId}: region_tag ${meta.region_tag}`);
  expect(meta.pivot && typeof meta.pivot === 'string', `${assetId}: pivot documented`);
  expect(meta.footprint && meta.footprint.width > 0 && meta.footprint.depth > 0, `${assetId}: footprint ${meta.footprint?.width} x ${meta.footprint?.depth}`);
  expect(meta.door_clearance && meta.door_clearance.x_max > meta.door_clearance.x_min && meta.door_clearance.height >= 2.0, `${assetId}: door_clearance ${JSON.stringify(meta.door_clearance)}`);
  expect(meta.triangle_budget_per_state === BUDGET[assetId], `${assetId}: budget ${meta.triangle_budget_per_state} == ${BUDGET[assetId]}`);
  const stats = { states: {}, checks_before: before };
  const centers = {};
  for (const state of STATES) {
    const name = `${assetId}_${state}`;
    const m = meta.states?.[state];
    if (!m) { fail(`${assetId}/${state}: missing metadata state`); continue; }
    const l0 = glbCheck(path.join(dir, `${name}_lod0.glb`), `${name}_lod0`);
    const l1 = glbCheck(path.join(dir, `${name}_lod1.glb`), `${name}_lod1`);
    if (!l0 || !l1) continue;
    expect(l0.tris <= BUDGET[assetId], `${name}: triangles ${l0.tris} <= ${BUDGET[assetId]}`);
    expect(l0.tris >= 4000, `${name}: triangles ${l0.tris} >= 4000 (not a placeholder)`);
    expect(l0.mats.length === 1, `${name}: one shared material (${l0.mats.length})`);
    expect(l0.summary.counts.meshes === 1 && l0.summary.counts.primitives === 1 && l0.nodeCount === 1 && l0.distinctMeshes === 1, `${name}: one mesh / one primitive / one node (${l0.summary.counts.meshes}/${l0.summary.counts.primitives}/${l0.nodeCount})`);
    expect(l0.mats.every((x) => x.roughness >= 0.68 && x.roughness <= 0.85), `${name}: material roughness ${l0.mats.map((x) => x.roughness).join(',')} in 0.68..0.85`);
    expect(l0.mats.every((x) => x.metallic === 0), `${name}: material metallic 0 (stylized matte)`);
    expect(l0.summary.counts.textures === 0 && l0.summary.counts.images === 0, `${name}: texture-free vertex-colour GLB`);
    expect(l1.tris < l0.tris, `${name}: far LOD lighter (${l1.tris} < ${l0.tris})`);
    expect(l1.tris <= Math.max(3500, Math.round(l0.tris * 0.35)), `${name}: far LOD cheap enough (${l1.tris} <= 35% / 3500)`);
    expect(l1.mats.length === 1 && l1.summary.counts.meshes === 1 && l1.summary.counts.primitives === 1, `${name}: LOD1 one mesh + shared material`);
    expect(l0.mn[1] >= -0.012 && l0.mn[1] <= 0.04, `${name}: pivot at ground (min y ${fmt(l0.mn[1])})`);
    expect(l1.mn[1] >= -0.012 && l1.mn[1] <= 0.06 && Math.abs(l1.mn[1] - l0.mn[1]) <= 0.03, `${name}: LOD1 grounded like LOD0 (min y ${fmt(l1.mn[1])})`);
    const cx = (l0.mn[0] + l0.mx[0]) / 2, cz = (l0.mn[2] + l0.mx[2]) / 2;
    centers[state] = [cx, cz];
    // pivot: the geometry still stands on the declared wall rectangle; non-rubble states are centred (tower states protrude on +Z, church keeps a stone way-cross on -X)
    const fw = meta.footprint.wall_w, fd = meta.footprint.wall_d;
    expect(l0.mn[0] <= -fw / 2 + 0.5 && l0.mx[0] >= fw / 2 - 0.5 && l0.mn[2] <= -fd / 2 + 0.5 && l0.mx[2] >= fd / 2 - 0.5, `${name}: geometry covers the declared ${fw} x ${fd} m wall footprint (pivot at its centre)`);
    if (state === 'intact' || state === 'under_construction') {
      expect(Math.abs(cx) <= 0.62, `${name}: x-centred on pivot (cx ${cx.toFixed(2)})`);
      expect(Math.abs(cz) <= (assetId === 'church' ? 1.1 : 0.62), `${name}: z-centred on pivot (cz ${cz.toFixed(2)})`);
    }
    expect(l0.tris === m.triangles_lod0 && l1.tris === m.triangles_lod1, `${name}: metadata triangle counts match GLBs (${m.triangles_lod0}/${m.triangles_lod1})`);
    expect(near(m.height ?? -1, l0.mx[1], 0.06), `${name}: metadata height ${m.height} ~ bounds max y ${l0.mx[1].toFixed(2)}`);
    expect(near(m.bounds_min?.[1] ?? -1, l0.mn[1], 0.03) && near(m.bounds_max?.[1] ?? -1, l0.mx[1], 0.03), `${name}: metadata bounds y match GLB`);
    const sz = [l0.mx[0] - l0.mn[0], l0.mx[1] - l0.mn[1], l0.mx[2] - l0.mn[2]];
    if (state === 'intact' || state === 'under_construction') {
      const tolW = assetId === 'church' ? 2.2 : state === 'under_construction' ? 2.8 : 1.6, tolD = assetId === 'church' ? 2.6 : state === 'under_construction' ? 2.8 : 1.6;
      expect(sz[0] <= meta.footprint.width + tolW && sz[2] <= meta.footprint.depth + tolD, `${name}: size fits footprint (${sz.map((v) => v.toFixed(2)).join(' x ')} m vs ${meta.footprint.width} x ${meta.footprint.depth})`);
    }
    // metadata colliders
    expect(Array.isArray(m.colliders) && m.colliders.length >= 3 && m.colliders.every((c) => c.type === 'box' && c.center.length === 3 && c.size.length === 3 && c.size.every((v) => v > 0)), `${name}: metadata colliders well formed (${m.colliders?.length})`);
    expect(m.colliders.every((c) => c.center[1] - c.size[1] / 2 <= 0.05), `${name}: every collider reaches the ground`);
    // scene wiring
    const sceneFile = resToFile(m.scene);
    if (expect(fs.existsSync(sceneFile), `${name}: scene exists ${m.scene}`)) {
      const t = fs.readFileSync(sceneFile, 'utf8');
      expect(t.includes(`${name}_lod0.glb`) && t.includes(`${name}_lod1.glb`), `${name}: scene instances LOD0 + LOD1`);
      expect(t.includes(`visibility_range_begin = ${Number(m.lod1_begin_distance_m).toFixed(1)}`), `${name}: scene LOD1 starts at ${m.lod1_begin_distance_m} m`);
      expect(t.includes('type="StaticBody3D"') && t.includes('type="BoxShape3D"'), `${name}: scene has StaticBody3D + BoxShape3D colliders`);
      const nCol = (t.match(/type="CollisionShape3D"/g) || []).length;
      expect(nCol === m.colliders.length && nCol >= 3, `${name}: scene has ${nCol} box colliders (metadata ${m.colliders.length})`);
      expect(t.includes('res://assets/models/pairs/c1-faith-a/'), `${name}: scene paths stay inside the pair folder`);
    }
    // walkable door corridor on the two states where the building is in use
    if (state === 'intact' || state === 'damaged') {
      const d = meta.door_clearance;
      const corridor = [[d.x_min, 0.35, d.z - 0.3], [d.x_max, 0.35 + d.height, d.z + 0.3]];
      const blocked = m.colliders.some((c) => [0, 1, 2].every((k) => c.center[k] - c.size[k] / 2 < corridor[1][k] && c.center[k] + c.size[k] / 2 > corridor[0][k]));
      expect(!blocked, `${name}: door opening x ${d.x_min}..${d.x_max} at z=${d.z} is walkable (no collider overlaps)`);
    }
    stats.states[state] = {
      triangles_lod0: l0.tris, triangles_lod1: l1.tris, budget: BUDGET[assetId],
      materials: l0.mats.length, roughness: l0.mats[0]?.roughness, primitives: l0.summary.counts.primitives, nodes: l0.nodeCount,
      bounds_min: l0.mn.map((v) => +v.toFixed(3)), bounds_max: l0.mx.map((v) => +v.toFixed(3)), size: sz.map((v) => +v.toFixed(2)),
      height: +l0.mx[1].toFixed(2), colliders: m.colliders.length, lod1_begin_distance_m: m.lod1_begin_distance_m,
      glb_lod0_kb: +(fs.statSync(path.join(dir, `${name}_lod0.glb`)).size / 1024).toFixed(1),
      glb_lod1_kb: +(fs.statSync(path.join(dir, `${name}_lod1.glb`)).size / 1024).toFixed(1),
    };
  }
  // every state shares the same pivot: intact and under_construction bounding boxes agree on the core walls
  if (centers.intact && centers.under_construction) {
    const dPivot = Math.hypot(centers.intact[0] - centers.under_construction[0], centers.intact[1] - centers.under_construction[1]);
    expect(dPivot <= 0.95, `${assetId}: intact and under_construction share the pivot (bbox-centre delta ${dPivot.toFixed(2)} m <= 0.95)`);
  }
  // every GLB that is in the Godot folder also exists in the layer-1 folder (byte identical)
  for (const f of fs.readdirSync(dir)) {
    if (!/\.(glb|tscn|json)$/.test(f) || f === `${assetId}_validation.json`) continue;
    const l1 = path.join(GATE_MODELS, assetId, f);
    if (!expect(fs.existsSync(l1), `${assetId}: layer-1 copy exists for ${f}`)) continue;
    if (f.endsWith('.glb') || f.endsWith('.tscn')) expect(fs.readFileSync(l1).equals(fs.readFileSync(path.join(dir, f))), `${assetId}: layer-1 ${f} identical to Godot copy`);
  }
  stats.ok = results.checks.slice(before).every((c) => c.ok);
  const okCount = results.checks.slice(before).filter((c) => c.ok).length;
  const failCount = results.checks.slice(before).length - okCount;
  stats.checks = { passed: okCount, failed: failCount };
  const assetReport = { asset_id: assetId, generated_by: 'validate_faith.mjs', ok: stats.ok, checks: results.checks.slice(before), stats: stats.states };
  for (const outDir of [dir, path.join(GATE_MODELS, assetId)]) {
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, `${assetId}_validation.json`), JSON.stringify(assetReport, null, 2) + '\n');
  }
  results.stats[assetId] = stats;
  return stats;
}

const stats = {};
for (const id of ASSETS) stats[id] = validateAsset(id);
// cross-asset silhouette hierarchy
const h = (id) => stats[id]?.states?.intact?.height ?? 0;
const w = (id) => stats[id]?.states?.intact?.size?.[0] ?? 0;
const d = (id) => stats[id]?.states?.intact?.size?.[2] ?? 0;
expect(h('church') > h('bell_tower') && h('bell_tower') > h('chapel'), `hierarchy: intact heights church ${h('church')} > bell_tower ${h('bell_tower')} > chapel ${h('chapel')}`);
expect(h('church') >= 18 && h('bell_tower') >= 15 && h('chapel') <= 10, `hierarchy: landmark heights (church >= 18 m, bell tower >= 15 m, chapel <= 10 m)`);
expect(w('church') > 7 && d('church') > 11 && w('church') * d('church') > 2.2 * w('bell_tower') * d('bell_tower'), `hierarchy: church is the largest footprint (${w('church')} x ${d('church')} vs chapel ${w('chapel')} x ${d('chapel')}, tower ${w('bell_tower')} x ${d('bell_tower')})`);
expect(w('bell_tower') <= 6.0 && h('bell_tower') / Math.max(w('bell_tower'), 0.01) >= 3.5, `hierarchy: bell tower is tall and narrow (${h('bell_tower')} m tall / ${w('bell_tower')} m wide)`);
expect(h('chapel') < h('church') * 0.5, `hierarchy: chapel is small (${h('chapel')} m < half the church)`);

// ═════════════════════════════════════════════════════════════════════════════════════════════
// WAVE 2 additions: crypt (4-state building, budget 15 000) + single-state props (graveyard, ...)
// ═════════════════════════════════════════════════════════════════════════════════════════════
const W2_STATES = ['under_construction', 'intact', 'damaged', 'destroyed'];
function validateCrypt() {
  const assetId = 'crypt';
  const budget = 15000;
  const dir = path.join(GODOT_MODELS, assetId);
  const metaFile = path.join(dir, `${assetId}.json`);
  const before = results.checks.length;
  if (!fs.existsSync(metaFile)) { fail(`${assetId}: metadata JSON missing at ${metaFile}`); return { ok: false }; }
  const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
  expect(meta.asset_id === assetId && meta.kind === 'building', `${assetId}: metadata id/kind`);
  expect(meta.door_direction === '+Z', `${assetId}: door_direction ${meta.door_direction}`);
  expect(typeof meta.region_tag === 'string' && meta.region_tag.length > 0, `${assetId}: region_tag ${meta.region_tag}`);
  expect(meta.pivot && typeof meta.pivot === 'string', `${assetId}: pivot documented`);
  expect(meta.footprint && meta.footprint.width >= 5.8 && meta.footprint.width <= 6.8 && meta.footprint.depth >= 7.0 && meta.footprint.depth <= 8.0, `${assetId}: footprint ~6 x 7 m (${meta.footprint?.width} x ${meta.footprint?.depth})`);
  expect(meta.door_clearance && meta.door_clearance.x_max > meta.door_clearance.x_min && meta.door_clearance.height >= 2.0, `${assetId}: door_clearance ${JSON.stringify(meta.door_clearance)}`);
  expect(meta.triangle_budget_per_state === budget, `${assetId}: budget ${meta.triangle_budget_per_state} == ${budget}`);
  expect(meta.states && Object.keys(meta.states).length === 4, `${assetId}: 4 states present`);
  const stats = { states: {} };
  const centers = {};
  for (const state of W2_STATES) {
    const name = `${assetId}_${state}`;
    const m = meta.states?.[state];
    if (!m) { fail(`${assetId}/${state}: missing metadata state`); continue; }
    const l0 = glbCheck(path.join(dir, `${name}_lod0.glb`), `${name}_lod0`);
    const l1 = glbCheck(path.join(dir, `${name}_lod1.glb`), `${name}_lod1`);
    if (!l0 || !l1) continue;
    expect(l0.tris <= budget, `${name}: triangles ${l0.tris} <= ${budget}`);
    expect(l0.tris >= 4000, `${name}: triangles ${l0.tris} >= 4000 (not a placeholder)`);
    expect(l0.mats.length === 1, `${name}: one shared material (${l0.mats.length})`);
    expect(l0.summary.counts.meshes === 1 && l0.summary.counts.primitives === 1 && l0.nodeCount === 1 && l0.distinctMeshes === 1, `${name}: one mesh / one primitive / one node`);
    expect(l0.mats.every((x) => x.roughness >= 0.68 && x.roughness <= 0.85), `${name}: material roughness ${l0.mats.map((x) => x.roughness).join(',')} in 0.68..0.85`);
    expect(l0.mats.every((x) => x.metallic === 0), `${name}: material metallic 0`);
    expect(l0.summary.counts.textures === 0 && l0.summary.counts.images === 0, `${name}: texture-free vertex-colour GLB`);
    expect(l1.tris < l0.tris, `${name}: far LOD lighter (${l1.tris} < ${l0.tris})`);
    expect(l1.tris <= Math.max(3500, Math.round(l0.tris * 0.35)), `${name}: far LOD cheap enough (${l1.tris} <= 35% / 3500)`);
    expect(l1.mats.length === 1 && l1.summary.counts.meshes === 1 && l1.summary.counts.primitives === 1, `${name}: LOD1 one mesh + shared material`);
    expect(l0.mn[1] >= -0.012 && l0.mn[1] <= 0.04, `${name}: pivot at ground (min y ${fmt(l0.mn[1])})`);
    expect(l1.mn[1] >= -0.012 && l1.mn[1] <= 0.06 && Math.abs(l1.mn[1] - l0.mn[1]) <= 0.03, `${name}: LOD1 grounded like LOD0 (min y ${fmt(l1.mn[1])})`);
    const cx = (l0.mn[0] + l0.mx[0]) / 2, cz = (l0.mn[2] + l0.mx[2]) / 2;
    centers[state] = [cx, cz];
    const fw = meta.footprint.wall_w, fd = meta.footprint.wall_d;
    expect(l0.mn[0] <= -fw / 2 + 0.5 && l0.mx[0] >= fw / 2 - 0.5 && l0.mn[2] <= -fd / 2 + 0.5 && l0.mx[2] >= fd / 2 - 0.5, `${name}: geometry covers the declared ${fw} x ${fd} m wall footprint`);
    if (state === 'intact' || state === 'under_construction') {
      expect(Math.abs(cx) <= 0.62, `${name}: x-centred on pivot (cx ${cx.toFixed(2)})`);
      expect(Math.abs(cz) <= 0.62, `${name}: z-centred on pivot (cz ${cz.toFixed(2)})`);
    }
    expect(l0.tris === m.triangles_lod0 && l1.tris === m.triangles_lod1, `${name}: metadata triangle counts match GLBs (${m.triangles_lod0}/${m.triangles_lod1})`);
    expect(near(m.height ?? -1, l0.mx[1], 0.06), `${name}: metadata height ${m.height} ~ bounds max y ${l0.mx[1].toFixed(2)}`);
    expect(near(m.bounds_min?.[1] ?? -1, l0.mn[1], 0.03) && near(m.bounds_max?.[1] ?? -1, l0.mx[1], 0.03), `${name}: metadata bounds y match GLB`);
    const sz = [l0.mx[0] - l0.mn[0], l0.mx[1] - l0.mn[1], l0.mx[2] - l0.mn[2]];
    if (state === 'intact') {
      expect(l0.mx[1] >= 5.0 && l0.mx[1] <= 6.5, `${name}: crypt height ${l0.mx[1].toFixed(2)} m in 5..6.5 m`);
      expect(sz[0] <= meta.footprint.width + 0.3 && sz[2] <= meta.footprint.depth + 0.3, `${name}: intact size fits footprint (${sz.map((v) => v.toFixed(2)).join(' x ')} m)`);
    }
    expect(Array.isArray(m.colliders) && m.colliders.length >= 4 && m.colliders.every((c) => c.type === 'box' && c.center.length === 3 && c.size.length === 3 && c.size.every((v) => v > 0)), `${name}: metadata colliders well formed (${m.colliders?.length})`);
    expect(m.colliders.every((c) => c.center[1] - c.size[1] / 2 <= 0.05), `${name}: every collider reaches the ground`);
    const sceneFile = resToFile(m.scene);
    if (expect(fs.existsSync(sceneFile), `${name}: scene exists ${m.scene}`)) {
      const t = fs.readFileSync(sceneFile, 'utf8');
      expect(t.includes(`${name}_lod0.glb`) && t.includes(`${name}_lod1.glb`), `${name}: scene instances LOD0 + LOD1`);
      expect(t.includes(`visibility_range_begin = ${Number(m.lod1_begin_distance_m).toFixed(1)}`), `${name}: scene LOD1 starts at ${m.lod1_begin_distance_m} m`);
      expect(t.includes('type="StaticBody3D"') && t.includes('type="BoxShape3D"'), `${name}: scene has StaticBody3D + BoxShape3D colliders`);
      const nCol = (t.match(/type="CollisionShape3D"/g) || []).length;
      expect(nCol === m.colliders.length && nCol >= 4, `${name}: scene has ${nCol} box colliders (metadata ${m.colliders.length})`);
      expect(t.includes('res://assets/models/pairs/c1-faith-a/'), `${name}: scene paths stay inside the pair folder`);
    }
    if (state === 'intact' || state === 'damaged') {
      const d = meta.door_clearance;
      const corridor = [[d.x_min, 0.35, d.z - 0.3], [d.x_max, 0.35 + d.height, d.z + 0.3]];
      const blocked = m.colliders.some((c) => [0, 1, 2].every((k) => c.center[k] - c.size[k] / 2 < corridor[1][k] && c.center[k] + c.size[k] / 2 > corridor[0][k]));
      expect(!blocked, `${name}: door opening x ${d.x_min}..${d.x_max} at z=${d.z} is walkable (no collider overlaps)`);
    }
    stats.states[state] = {
      triangles_lod0: l0.tris, triangles_lod1: l1.tris, budget, materials: l0.mats.length, roughness: l0.mats[0]?.roughness,
      primitives: l0.summary.counts.primitives, nodes: l0.nodeCount, bounds_min: l0.mn.map((v) => +v.toFixed(3)), bounds_max: l0.mx.map((v) => +v.toFixed(3)),
      size: sz.map((v) => +v.toFixed(2)), height: +l0.mx[1].toFixed(2), colliders: m.colliders.length, lod1_begin_distance_m: m.lod1_begin_distance_m,
      glb_lod0_kb: +(fs.statSync(path.join(dir, `${name}_lod0.glb`)).size / 1024).toFixed(1), glb_lod1_kb: +(fs.statSync(path.join(dir, `${name}_lod1.glb`)).size / 1024).toFixed(1),
    };
  }
  if (centers.intact && centers.under_construction) {
    const dPivot = Math.hypot(centers.intact[0] - centers.under_construction[0], centers.intact[1] - centers.under_construction[1]);
    expect(dPivot <= 0.95, `${assetId}: intact and under_construction share the pivot (bbox-centre delta ${dPivot.toFixed(2)} m <= 0.95)`);
  }
  // causal continuity: destroyed footprint spreads beyond intact, and stays grounded/low
  const si = stats.states.intact, sd = stats.states.destroyed;
  expect(sd && si && sd.height < si.height * 0.65, `${assetId}: destroyed height (${sd?.height} m) collapses below 65% of intact (${si?.height} m)`);
  for (const f of fs.readdirSync(dir)) {
    if (!/\.(glb|tscn|json)$/.test(f) || f === `${assetId}_validation.json`) continue;
    const l1 = path.join(GATE_MODELS, assetId, f);
    if (!expect(fs.existsSync(l1), `${assetId}: layer-1 copy exists for ${f}`)) continue;
    if (f.endsWith('.glb') || f.endsWith('.tscn')) expect(fs.readFileSync(l1).equals(fs.readFileSync(path.join(dir, f))), `${assetId}: layer-1 ${f} identical to Godot copy`);
  }
  stats.ok = results.checks.slice(before).every((c) => c.ok);
  const okCount = results.checks.slice(before).filter((c) => c.ok).length;
  stats.checks = { passed: okCount, failed: results.checks.length - before - okCount };
  const assetReport = { asset_id: assetId, generated_by: 'validate_faith.mjs', ok: stats.ok, checks: results.checks.slice(before), stats: stats.states };
  for (const outDir of [dir, path.join(GATE_MODELS, assetId)]) {
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, `${assetId}_validation.json`), JSON.stringify(assetReport, null, 2) + '\n');
  }
  results.stats[assetId] = stats;
  return stats;
}

function validateProp(assetId, spec) {
  const { budget, imag, states, sizeRange, colliderMin, colliderMax, clearCorridor = null, centerTol = 0.5 } = spec;
  const dir = path.join(GODOT_MODELS, assetId);
  const metaFile = path.join(dir, `${assetId}.json`);
  const before = results.checks.length;
  if (!fs.existsSync(metaFile)) { fail(`${assetId}: metadata JSON missing at ${metaFile}`); return { ok: false }; }
  const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
  expect(meta.asset_id === assetId && meta.kind === spec.kind, `${assetId}: metadata id/kind (${meta.kind})`);
  expect(typeof meta.region_tag === 'string' && meta.region_tag.length > 0, `${assetId}: region_tag ${meta.region_tag}`);
  expect(meta.pivot && typeof meta.pivot === 'string', `${assetId}: pivot documented`);
  expect(meta.footprint && meta.footprint.width > 0 && meta.footprint.depth > 0, `${assetId}: footprint ${meta.footprint?.width} x ${meta.footprint?.depth}`);
  expect(meta.budget_tris_lod0 === budget, `${assetId}: budget_tris_lod0 ${meta.budget_tris_lod0} == ${budget}`);
  const stateKeys = Object.keys(meta.states || {});
  expect(stateKeys.length === 1 && stateKeys[0] === states, `${assetId}: single state '${states}' present`);
  expect(fs.existsSync(path.join(dir, `${assetId}.tscn`)) || fs.existsSync(path.join(dir, `${assetId}_${states}.tscn`)), `${assetId}: scene file exists (${assetId}.tscn or ${assetId}_${states}.tscn)`);
  const stats = { states: {} };
  for (const state of stateKeys) {
    const m = meta.states[state];
    const stem = m.suffix;
    const l0 = glbCheck(path.join(dir, `${stem}_lod0.glb`), `${assetId}_lod0`);
    const l1 = glbCheck(path.join(dir, `${stem}_lod1.glb`), `${assetId}_lod1`);
    if (!l0 || !l1) continue;
    expect(l0.tris <= budget, `${assetId}: triangles ${l0.tris} <= ${budget}`);
    expect(l0.tris >= spec.minTris, `${assetId}: triangles ${l0.tris} >= ${spec.minTris} (not a placeholder)`);
    expect(l0.mats.length === 1, `${assetId}: one shared material (${l0.mats.length})`);
    expect(l0.summary.counts.meshes === 1 && l0.summary.counts.primitives === 1 && l0.nodeCount === 1 && l0.distinctMeshes === 1, `${assetId}: one mesh / one primitive / one node`);
    expect(l0.mats.every((x) => x.roughness >= 0.68 && x.roughness <= 0.85), `${assetId}: material roughness ${l0.mats.map((x) => x.roughness).join(',')} in 0.68..0.85`);
    expect(l0.mats.every((x) => x.metallic === 0), `${assetId}: material metallic 0`);
    expect(l0.summary.counts.textures === 0 && l0.summary.counts.images === 0, `${assetId}: texture-free vertex-colour GLB`);
    expect(l1.tris < l0.tris, `${assetId}: far LOD lighter (${l1.tris} < ${l0.tris})`);
    expect(l1.tris <= Math.min(spec.maxLod1 ?? 3500, Math.round(l0.tris * 0.35)), `${assetId}: far LOD cheap enough (${l1.tris} <= 35% / ${spec.maxLod1 ?? 3500})`);
    expect(l1.mats.length === 1 && l1.summary.counts.meshes === 1 && l1.summary.counts.primitives === 1, `${assetId}: LOD1 one mesh + shared material`);
    expect(l0.mn[1] >= -0.012 && l0.mn[1] <= 0.04, `${assetId}: pivot at ground (min y ${fmt(l0.mn[1])})`);
    expect(l1.mn[1] >= -0.012 && l1.mn[1] <= 0.06 && Math.abs(l1.mn[1] - l0.mn[1]) <= 0.03, `${assetId}: LOD1 grounded like LOD0 (min y ${fmt(l1.mn[1])})`);
    const sz = [l0.mx[0] - l0.mn[0], l0.mx[1] - l0.mn[1], l0.mx[2] - l0.mn[2]];
    const cx = (l0.mn[0] + l0.mx[0]) / 2, cz = (l0.mn[2] + l0.mx[2]) / 2;
    expect(Math.abs(cx) <= centerTol && Math.abs(cz) <= centerTol, `${assetId}: pivot at footprint centre (cx ${cx.toFixed(2)}, cz ${cz.toFixed(2)} <= ${centerTol})`);
    expect(sz[0] >= sizeRange[0][0] && sz[0] <= sizeRange[0][1] && sz[2] >= sizeRange[1][0] && sz[2] <= sizeRange[1][1], `${assetId}: footprint ${sz[0].toFixed(2)} x ${sz[2].toFixed(2)} m ~ ${sizeRange[0].join('-')} x ${sizeRange[1].join('-')}`);
    expect(l0.mx[1] >= imag[0] && l0.mx[1] <= imag[1], `${assetId}: height ${l0.mx[1].toFixed(2)} m in ${imag[0]}..${imag[1]}`);
    expect(l0.tris === m.triangles_lod0 && l1.tris === m.triangles_lod1, `${assetId}: metadata triangle counts match GLBs (${m.triangles_lod0}/${m.triangles_lod1})`);
    expect(near(m.height ?? -1, l0.mx[1], 0.06), `${assetId}: metadata height ${m.height} ~ bounds max y ${l0.mx[1].toFixed(2)}`);
    expect(near(m.bounds_min?.[0] ?? 1e9, l0.mn[0], 0.03) && near(m.bounds_max?.[0] ?? -1e9, l0.mx[0], 0.03) && near(m.bounds_min?.[2] ?? 1e9, l0.mn[2], 0.03) && near(m.bounds_max?.[2] ?? -1e9, l0.mx[2], 0.03), `${assetId}: metadata bounds x/z match GLB`);
    expect(Array.isArray(m.colliders) && m.colliders.length >= colliderMin && m.colliders.length <= colliderMax && m.colliders.every((c) => c.type === 'box' && c.center.length === 3 && c.size.length === 3 && c.size.every((v) => v > 0)), `${assetId}: ${m.colliders?.length} box colliders in ${colliderMin}..${colliderMax}`);
    expect(m.colliders.every((c) => c.center[1] - c.size[1] / 2 <= 0.05), `${assetId}: every collider reaches the ground`);
    if (clearCorridor) {
      const [x0, x1, z0, z1] = clearCorridor;
      const blocked = m.colliders.some((c) => c.center[0] + c.size[0] / 2 > x0 && c.center[0] - c.size[0] / 2 < x1 && c.center[2] + c.size[2] / 2 > z0 && c.center[2] - c.size[2] / 2 < z1);
      expect(!blocked, `${assetId}: path corridor x ${x0}..${x1}, z ${z0}..${z1} is clear of colliders`);
    }
    const sceneFile = resToFile(m.scene);
    if (expect(fs.existsSync(sceneFile), `${assetId}: scene exists ${m.scene}`)) {
      const t = fs.readFileSync(sceneFile, 'utf8');
      expect(t.includes(`${stem}_lod0.glb`) && t.includes(`${stem}_lod1.glb`), `${assetId}: scene instances LOD0 + LOD1`);
      expect(t.includes(`visibility_range_begin = ${Number(m.lod1_begin_distance_m).toFixed(1)}`), `${assetId}: scene LOD1 starts at ${m.lod1_begin_distance_m} m`);
      expect(t.includes('type="StaticBody3D"') && t.includes('type="BoxShape3D"'), `${assetId}: scene has StaticBody3D + BoxShape3D colliders`);
      const nCol = (t.match(/type="CollisionShape3D"/g) || []).length;
      expect(nCol === m.colliders.length, `${assetId}: scene has ${nCol} box colliders (metadata ${m.colliders.length})`);
      expect(t.includes('res://assets/models/pairs/c1-faith-a/'), `${assetId}: scene paths stay inside the pair folder`);
    }
    for (const ext of ['_lod0.glb', '_lod1.glb']) {
      expect(fs.existsSync(path.join(GODOT_MODELS, assetId, `${stem}_lod0.glb.import`)) && fs.existsSync(path.join(GODOT_MODELS, assetId, `${stem}_lod1.glb.import`)), `${assetId}: Godot .import sidecars present${ext ? '' : ''}`);
    }
    stats.states[state] = {
      triangles_lod0: l0.tris, triangles_lod1: l1.tris, budget, materials: l0.mats.length, roughness: l0.mats[0]?.roughness,
      primitives: l0.summary.counts.primitives, nodes: l0.nodeCount, bounds_min: l0.mn.map((v) => +v.toFixed(3)), bounds_max: l0.mx.map((v) => +v.toFixed(3)),
      size: sz.map((v) => +v.toFixed(2)), height: +l0.mx[1].toFixed(2), colliders: m.colliders.length, lod1_begin_distance_m: m.lod1_begin_distance_m,
      glb_lod0_kb: +(fs.statSync(path.join(dir, `${stem}_lod0.glb`)).size / 1024).toFixed(1), glb_lod1_kb: +(fs.statSync(path.join(dir, `${stem}_lod1.glb`)).size / 1024).toFixed(1),
    };
  }
  for (const f of fs.readdirSync(dir)) {
    if (!/\.(glb|tscn|json)$/.test(f) || f === `${assetId}_validation.json`) continue;
    const l1 = path.join(GATE_MODELS, assetId, f);
    if (!expect(fs.existsSync(l1), `${assetId}: layer-1 copy exists for ${f}`)) continue;
    if (f.endsWith('.glb') || f.endsWith('.tscn')) expect(fs.readFileSync(l1).equals(fs.readFileSync(path.join(dir, f))), `${assetId}: layer-1 ${f} identical to Godot copy`);
  }
  stats.ok = results.checks.slice(before).every((c) => c.ok);
  const okCount = results.checks.slice(before).filter((c) => c.ok).length;
  stats.checks = { passed: okCount, failed: results.checks.length - before - okCount };
  const assetReport = { asset_id: assetId, generated_by: 'validate_faith.mjs', ok: stats.ok, checks: results.checks.slice(before), stats: stats.states };
  for (const outDir of [dir, path.join(GATE_MODELS, assetId)]) {
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, `${assetId}_validation.json`), JSON.stringify(assetReport, null, 2) + '\n');
  }
  results.stats[assetId] = stats;
  return stats;
}

stats.crypt = validateCrypt();
stats.graveyard = validateProp('graveyard', { kind: 'prop', budget: 6000, maxLod1: 1500, minTris: 2500, imag: [4.0, 6.0], states: 'ruined', sizeRange: [[9.0, 11.0], [7.0, 9.0]], colliderMin: 1, colliderMax: 3, clearCorridor: [-1.2, 1.2, 2.6, 4.0] });
if (fs.existsSync(path.join(GODOT_MODELS, 'ruined_castle'))) {
  stats.ruined_castle = validateProp('ruined_castle', { kind: 'landmark', budget: 30000, maxLod1: 6000, minTris: 12000, imag: [8.0, 18.0], states: 'ruined', sizeRange: [[17.0, 24.0], [17.0, 24.0]], colliderMin: 4, colliderMax: 8, centerTol: 1.6 });
}

const failed = results.checks.filter((c) => !c.ok);
results.ok = failed.length === 0;
results.summary = { total: results.checks.length, passed: results.checks.length - failed.length, failed: failed.length };
fs.writeFileSync(path.join(HERE, 'validation_report.json'), JSON.stringify(results, null, 2) + '\n');
console.log(`validate_faith: ${results.summary.passed}/${results.summary.total} checks passed, ${failed.length} failed`);
for (const f of failed) console.log(`  FAIL ${f.msg}`);
if (failed.length) {
  console.log('FAIL');
  process.exit(1);
}
for (const id of ASSETS) {
  const s = stats[id]?.states ?? {};
  console.log(`PASS ${id}: ` + STATES.map((st) => `${st} ${s[st]?.triangles_lod0}/${s[st]?.triangles_lod1} tris h=${s[st]?.height} col=${s[st]?.colliders}`).join(' | '));
}
for (const id of ['crypt']) {
  const s = stats[id]?.states ?? {};
  console.log(`PASS ${id}: ` + W2_STATES.map((st) => `${st} ${s[st]?.triangles_lod0}/${s[st]?.triangles_lod1} tris h=${s[st]?.height} col=${s[st]?.colliders}`).join(' | '));
}
for (const id of ['graveyard', 'ruined_castle']) {
  const s = stats[id]?.states ?? {};
  for (const k of Object.keys(s)) console.log(`PASS ${id}/${k}: ${s[k].triangles_lod0}/${s[k].triangles_lod1} tris h=${s[k].height} col=${s[k].colliders}`);
}
console.log('PASS');
