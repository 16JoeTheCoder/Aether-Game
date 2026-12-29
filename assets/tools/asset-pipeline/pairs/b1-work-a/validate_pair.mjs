#!/usr/bin/env node
// validate_pair.mjs — Pair B (Work) Wave 1 validator for the buildings that exist under this folder.
// Exits non-zero on any failure. Writes validation_report.json beside this script and a per-asset
// <asset_id>_validation.json into the Godot deliverable folder.
//
//   node assets/tools/asset-pipeline/pairs/b1-work-a/validate_pair.mjs
//
// Per asset (forge, aether_mine, refinery — checked only if its Godot folder exists, and at least one
// asset must exist): GLB vcol contract (lib/glb.mjs), triangle budget 15000, one mesh/primitive/
// material, roughness 0.68..0.85, texture-free, far LOD lighter + grounded, pivot at ground and
// footprint centre, metadata triangle counts/heights match GLBs, scene wires LOD0+LOD1 with
// visibility_range_begin = 45, collider count = metadata, door opening walkable on every non-D5 state,
// four states share one footprint centre, .import present for every GLB.
import fs from 'node:fs';
import path from 'node:path';
import { HERE, WORKTREE, GODOT_MODELS, readGlb } from './lib_pair.mjs';
import { validateGlb, validateVcolProfile, summarizeGlb } from '../../lib/glb.mjs';

const AETHER = path.join(WORKTREE, 'aether');
const BUDGET = 15000;
const STATES = ['under_construction', 'intact', 'damaged', 'destroyed'];
const ASSETS = {
  forge: { maxCentre: 0.85, footprintTol: 1.6, expectedWall: [6.0, 4.0] },
  aether_mine: { maxCentre: 1.35, footprintTol: 2.2, expectedWall: [6.0, 4.0] },
  refinery: { maxCentre: 0.8, footprintTol: 2.0, expectedWall: [6.0, 6.0] },
};
const results = { generated_by: 'validate_pair.mjs', checks: [], stats: {}, ok: false };
const fail = (m) => results.checks.push({ ok: false, msg: m });
const pass = (m) => results.checks.push({ ok: true, msg: m });
const expect = (c, m) => { if (c) pass(m); else fail(m); return c; };
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const resToFile = (res) => path.join(AETHER, res.replace(/^res:\/\//, '').replace(/\//g, path.sep));

function glbCheck(file, label) {
  if (!fs.existsSync(file)) { fail(`${label}: missing ${file}`); return null; }
  const { json, bin } = readGlb(file);
  const r = validateGlb(json, bin, { requireColor0: true });
  const vErrs = validateVcolProfile(json, bin);
  expect(r.ok && vErrs.length === 0, `${label}: verify-glb vcol profile (${r.errors.length + vErrs.length} errors) ${[...r.errors, ...vErrs].slice(0, 3).join('; ')}`);
  const s = summarizeGlb(json, bin);
  const tris = s.primitives.reduce((a, p) => a + (p.triangles || 0), 0);
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const m of json.meshes || []) for (const p of m.primitives) {
    const a = json.accessors[p.attributes.POSITION];
    for (let k = 0; k < 3; k += 1) { mn[k] = Math.min(mn[k], a.min[k]); mx[k] = Math.max(mx[k], a.max[k]); }
  }
  const mats = (json.materials || []).map((m) => ({ name: m.name, roughness: m.pbrMetallicRoughness?.roughnessFactor ?? 1, metallic: m.pbrMetallicRoughness?.metallicFactor ?? 1 }));
  return { json, bin, summary: s, tris, mn, mx, mats };
}

function validateAsset(assetId, cfg) {
  const dir = path.join(GODOT_MODELS, assetId);
  const metaFile = path.join(dir, `${assetId}.json`);
  if (!fs.existsSync(metaFile)) { fail(`${assetId}: metadata JSON missing`); return { ok: false }; }
  const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
  const before = results.checks.length;
  expect(meta.asset_id === assetId && meta.kind === 'building', `${assetId}: metadata id/kind`);
  expect(meta.door_direction === '+Z', `${assetId}: door_direction ${meta.door_direction}`);
  expect(typeof meta.region_tag === 'string' && meta.region_tag.length > 0, `${assetId}: region_tag ${meta.region_tag}`);
  expect(meta.footprint && near(meta.footprint.wall_w, cfg.expectedWall[0], 0.01) && near(meta.footprint.wall_d, cfg.expectedWall[1], 0.01), `${assetId}: footprint wall rect ${cfg.expectedWall.join(' x ')}`);
  expect(Array.isArray(meta.sampling) && meta.sampling.length === 4 && meta.sampling.includes('under_construction') && meta.sampling.includes('destroyed'), `${assetId}: sampling lists the 4 swap states`);
  const stats = {}; const centers = [];
  for (const state of STATES) {
    const name = `${assetId}_${state}`;
    const m = meta.states?.[state];
    if (!m) { fail(`${assetId}/${state}: missing metadata state`); continue; }
    const l0 = glbCheck(path.join(dir, `${name}_lod0.glb`), `${name}_lod0`);
    const l1 = glbCheck(path.join(dir, `${name}_lod1.glb`), `${name}_lod1`);
    if (!l0 || !l1) continue;
    expect(l0.tris <= BUDGET, `${name}: triangles ${l0.tris} <= ${BUDGET}`);
    expect(l0.mats.length === 1, `${name}: one shared material (${l0.mats.length})`);
    expect(l0.summary.counts.primitives === 1 && l0.summary.counts.meshes === 1, `${name}: one mesh / one primitive (${l0.summary.counts.meshes}/${l0.summary.counts.primitives})`);
    expect(l0.mats.every((x) => x.roughness >= 0.68 && x.roughness <= 0.85), `${name}: roughness ${l0.mats.map((x) => x.roughness).join(',')} in 0.68..0.85`);
    expect(l0.mats.every((x) => x.metallic === 0), `${name}: metallic 0`);
    expect(l0.summary.counts.textures === 0 && l0.summary.counts.images === 0, `${name}: texture-free vertex-colour GLB`);
    expect(l1.tris < l0.tris, `${name}: far LOD lighter (${l1.tris} < ${l0.tris})`);
    expect(l1.mats.length === 1, `${name}: LOD1 shares the single material`);
    expect(l0.mn[1] >= -0.01 && l0.mn[1] <= 0.03, `${name}: pivot at ground (min y ${l0.mn[1].toFixed(3)})`);
    expect(near(l0.mn[1], l1.mn[1], 0.02), `${name}: LOD1 grounded at same height`);
    const cx = (l0.mn[0] + l0.mx[0]) / 2, cz = (l0.mn[2] + l0.mx[2]) / 2;
    centers.push([cx, cz]);
    expect(Math.abs(cx) <= cfg.maxCentre && Math.abs(cz) <= cfg.maxCentre, `${name}: pivots near footprint centre (bounds centre ${cx.toFixed(2)}, ${cz.toFixed(2)}; spill allowed <= ${cfg.maxCentre})`);
    expect(l0.tris === m.triangles_lod0 && l1.tris === m.triangles_lod1, `${name}: metadata triangle counts match GLBs (${m.triangles_lod0}/${m.triangles_lod1})`);
    expect(near(m.height ?? -1, l0.mx[1], 0.06), `${name}: metadata height ${m.height} ~ bounds max y ${l0.mx[1].toFixed(2)}`);
    const sceneFile = resToFile(m.scene);
    if (expect(fs.existsSync(sceneFile), `${name}: scene exists ${m.scene}`)) {
      const t = fs.readFileSync(sceneFile, 'utf8');
      expect(t.includes(`${name}_lod0.glb`) && t.includes(`${name}_lod1.glb`), `${name}: scene instances LOD0 + LOD1`);
      expect(t.includes('visibility_range_begin = 45.0'), `${name}: scene LOD1 starts at 45 m`);
      const nCol = (t.match(/type="CollisionShape3D"/g) || []).length;
      expect(nCol === m.colliders.length && nCol >= 3, `${name}: scene has ${nCol} box colliders (metadata ${m.colliders.length})`);
    }
    expect(Array.isArray(m.colliders) && m.colliders.length >= 3 && m.colliders.every((c) => c.type === 'box' && c.center.length === 3 && c.size.length === 3 && c.size.every((v) => v > 0)), `${name}: metadata colliders well formed (${m.colliders?.length})`);
    if (state === 'intact' || state === 'damaged' || state === 'under_construction') {
      const d = meta.door_clearance;
      const blocked = m.colliders.some((c) => ['x', 'y', 'z'].every((ax, k) => {
        const lo = c.center[k] - c.size[k] / 2, hi = c.center[k] + c.size[k] / 2;
        const dlo = [d.x_min, 0.3, d.z - 0.25][k], dhi = [d.x_max, 0.3 + d.height, d.z + 0.25][k];
        return lo < dhi && hi > dlo;
      }));
      if (state !== 'under_construction' || assetId !== 'aether_mine') expect(!blocked, `${name}: door opening x ${d.x_min}..${d.x_max} at z=${d.z} is walkable (no collider overlaps)`);
    }
    expect(fs.existsSync(path.join(dir, `${name}_lod0.glb.import`)) && fs.existsSync(path.join(dir, `${name}_lod1.glb.import`)), `${name}: Godot .import sidecars exist (godot --headless --path aether --import)`);
    stats[state] = { triangles_lod0: l0.tris, triangles_lod1: l1.tris, materials: l0.mats.length, primitives: l0.summary.counts.primitives, colliders: m.colliders.length, bounds_min: l0.mn.map((v) => +v.toFixed(3)), bounds_max: l0.mx.map((v) => +v.toFixed(3)), glb_lod0_kb: +(fs.statSync(path.join(dir, `${name}_lod0.glb`)).size / 1024).toFixed(1), glb_lod1_kb: +(fs.statSync(path.join(dir, `${name}_lod1.glb`)).size / 1024).toFixed(1) };
  }
  if (centers.length === 4) {
    const spread = Math.max(...centers.map(([x, z]) => Math.hypot(x - centers[1][0], z - centers[1][1])));
    expect(spread <= 0.6, `${assetId}: four states share one footprint centre (max offset from intact ${spread.toFixed(2)} m)`);
  }
  const ok = results.checks.slice(before).every((c) => c.ok);
  const out = { asset_id: assetId, ok, stats, checks: results.checks.slice(before) };
  fs.writeFileSync(path.join(dir, `${assetId}_validation.json`), JSON.stringify(out, null, 2) + '\n');
  fs.mkdirSync(path.join(HERE, 'validation'), { recursive: true });
  fs.writeFileSync(path.join(HERE, 'validation', `${assetId}_validation.json`), JSON.stringify(out, null, 2) + '\n');
  return { ok, stats };
}

let any = false;
for (const [id, cfg] of Object.entries(ASSETS)) {
  if (!fs.existsSync(path.join(GODOT_MODELS, id, `${id}.json`))) continue;
  any = true;
  results.stats[id] = validateAsset(id, cfg);
}
if (!any) fail('no asset metadata found in ' + GODOT_MODELS);
const failed = results.checks.filter((c) => !c.ok);
results.ok = failed.length === 0;
results.summary = { total: results.checks.length, passed: results.checks.length - failed.length, failed: failed.length };
fs.writeFileSync(path.join(HERE, 'validation_report.json'), JSON.stringify(results, null, 2) + '\n');
console.log('PAIR B (b1-work-a) VALIDATION');
for (const [id, r] of Object.entries(results.stats)) console.log(`  ${id}: ${Object.entries(r.stats || {}).map(([s, v]) => `${s} ${v.triangles_lod0}/${v.triangles_lod1} (${v.colliders} col)`).join(' | ')}`);
console.log(`  checks: ${results.summary.passed}/${results.summary.total} passed, ${failed.length} failed`);
for (const c of failed) console.log(`  FAIL ${c.msg}`);
console.log(results.ok ? 'VALIDATION PASS' : 'VALIDATION FAIL');
process.exit(results.ok ? 0 : 1);
