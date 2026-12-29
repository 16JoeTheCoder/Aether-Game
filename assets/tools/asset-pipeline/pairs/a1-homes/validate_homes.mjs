#!/usr/bin/env node
// validate_homes.mjs — Pair A (Homes) validator: Wave 1 recipes + Wave 2 static buildings. Exits non-zero on any failed check.
//   node assets/tools/asset-pipeline/pairs/a1-homes/validate_homes.mjs [--house <id>]
// Writes validation_report.json beside this script + <id>_validation.json into each Godot asset folder.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { RECIPES } from './recipes.mjs';
import { WAVE2_SPECS } from './wave2_registry.mjs';
import { L1_ROOT, GODOT_ROOT, TRI_BUDGET, LOD1_BEGIN_M } from './homes_lib.mjs';
import { readGlb, validateGlb, validateVcolProfile } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const AETHER = path.resolve(HERE, '..', '..', '..', '..', '..', 'aether');
const STATES = ['under_construction', 'intact', 'damaged', 'destroyed'];
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const resToFile = (res) => path.join(AETHER, res.replace(/^res:\/\//, '').replace(/\//g, path.sep));

const argv = process.argv.slice(2);
const only = argv.includes('--house') ? argv[argv.indexOf('--house') + 1] : null;
const ALL_SPECS = [...RECIPES, ...WAVE2_SPECS];
const specs = only ? ALL_SPECS.filter((r) => r.id === only) : ALL_SPECS;
if (!specs.length) { console.error(`validate_homes: unknown asset '${only}'`); process.exit(2); }

const report = { generated_by: 'validate_homes.mjs', ok: false, summary: {}, assets: {} };

function checkAsset(spec) {
  const checks = [];
  const pass = (msg) => checks.push({ ok: true, msg });
  const fail = (msg) => checks.push({ ok: false, msg });
  const expect = (cond, msg) => { if (cond) pass(msg); else fail(msg); return Boolean(cond); };
  const dir = path.join(GODOT_ROOT, spec.id);
  const l1 = path.join(L1_ROOT, spec.id);
  const metaFile = path.join(dir, `${spec.id}.json`);
  if (!fs.existsSync(metaFile)) { fail(`${spec.id}: metadata JSON missing (${metaFile})`); return { ok: false, checks, stats: {} }; }
  const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
  expect(meta.asset_id === spec.id && meta.kind === 'building', `${spec.id}: metadata id/kind`);
  expect(meta.door_direction === '+Z', `${spec.id}: door_direction ${meta.door_direction}`);
  expect(typeof meta.region_tag === 'string' && meta.region_tag.length > 0, `${spec.id}: region_tag ${meta.region_tag}`);
  expect(meta.pivot && /ground/i.test(meta.pivot), `${spec.id}: pivot documented`);
  expect(meta.footprint && meta.footprint.wall_w > 0 && meta.footprint.width > 0 && meta.footprint.depth > 0, `${spec.id}: footprint in metadata`);
  expect(meta.lod && near(meta.lod.begin_distance_m, LOD1_BEGIN_M, 0.01), `${spec.id}: far-LOD distance ${meta.lod?.begin_distance_m} m`);
  expect(meta.extra_doors && meta.extra_doors.length === spec.blocks.length - 1, `${spec.id}: extra_doors recorded (${meta.extra_doors?.length})`);
  const stats = { states: {} };
  const centres = [];
  let intactCentre = null;
  for (const state of STATES) {
    const name = `${spec.id}_${state}`;
    const m = meta.states?.[state];
    if (!m) { fail(`${spec.id}/${state}: missing metadata state`); continue; }
    const l0f = path.join(dir, `${name}_lod0.glb`);
    const l1f = path.join(dir, `${name}_lod1.glb`);
    const load = (file, label) => {
      if (!fs.existsSync(file)) { fail(`${label}: missing ${file}`); return null; }
      const { json, bin } = readGlb(file);
      const r = validateGlb(json, bin, { requireColor0: true });
      const v = validateVcolProfile(json, bin);
      const errs = [...r.errors, ...v];
      expect(errs.length === 0, `${label}: verify-glb vcol contract (${errs.length} errors) ${errs.slice(0, 2).join('; ')}`);
      const tris = json.meshes.reduce((s, mm) => s + mm.primitives.reduce((q, p) => q + json.accessors[p.indices].count / 3, 0), 0);
      const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
      let prims = 0;
      for (const mm of json.meshes) for (const p of mm.primitives) {
        prims += 1;
        const a = json.accessors[p.attributes.POSITION];
        for (let k = 0; k < 3; k += 1) { mn[k] = Math.min(mn[k], a.min[k]); mx[k] = Math.max(mx[k], a.max[k]); }
      }
      const mats = (json.materials || []).map((mt) => ({ roughness: mt.pbrMetallicRoughness?.roughnessFactor ?? 1, metallic: mt.pbrMetallicRoughness?.metallicFactor ?? 1 }));
      return { json, tris, mn, mx, prims, meshes: (json.meshes || []).length, mats, textures: (json.textures || []).length + (json.images || []).length, kb: +(fs.statSync(file).size / 1024).toFixed(1) };
    };
    const l0 = load(l0f, `${name}_lod0`);
    const l1g = load(l1f, `${name}_lod1`);
    if (!l0 || !l1g) continue;
    expect(l0.tris <= TRI_BUDGET, `${name}: triangles ${l0.tris} <= ${TRI_BUDGET}`);
    expect(l0.mats.length === 1, `${name}: one shared material (${l0.mats.length})`);
    expect(l0.meshes === 1 && l0.prims === 1, `${name}: one mesh / one primitive (${l0.meshes}/${l0.prims})`);
    expect(l0.mats.every((mt) => mt.roughness >= 0.68 && mt.roughness <= 0.85), `${name}: roughness ${l0.mats.map((mt) => mt.roughness).join(',')} in 0.68..0.85`);
    expect(l0.textures === 0, `${name}: texture-free vertex-colour GLB`);
    expect(l1g.tris < l0.tris, `${name}: far LOD lighter (${l1g.tris} < ${l0.tris})`);
    expect(l1g.mats.length === 1, `${name}: LOD1 shares the single material`);
    expect(l0.mn[1] >= -0.01 && l0.mn[1] <= 0.03, `${name}: pivot at ground (min y ${l0.mn[1].toFixed(3)})`);
    expect(near(l0.mn[1], l1g.mn[1], 0.02), `${name}: LOD1 grounded at same height (${l1g.mn[1].toFixed(3)})`);
    const cx = (l0.mn[0] + l0.mx[0]) / 2, cz = (l0.mn[2] + l0.mx[2]) / 2;
    centres.push([cx, cz]);
    if (state === 'intact') intactCentre = [cx, cz];
    expect(l0.tris === m.triangles_lod0 && l1g.tris === m.triangles_lod1, `${name}: metadata triangle counts match GLBs (${m.triangles_lod0}/${m.triangles_lod1})`);
    expect(near(m.height ?? -1, l0.mx[1], 0.06), `${name}: metadata height ${m.height} ~ bounds max y ${l0.mx[1].toFixed(2)}`);
    expect(near(m.bounds_min[1], l0.mn[1], 0.01) && near(m.bounds_max[1], l0.mx[1], 0.01), `${name}: metadata bounds match GLB bounds`);
    // scene wiring
    const sceneFile = resToFile(m.scene);
    if (expect(fs.existsSync(sceneFile), `${name}: scene exists ${m.scene}`)) {
      const t = fs.readFileSync(sceneFile, 'utf8');
      expect(t.includes(`${name}_lod0.glb`) && t.includes(`${name}_lod1.glb`), `${name}: scene instances LOD0 + LOD1`);
      expect(t.includes(`visibility_range_begin = ${LOD1_BEGIN_M.toFixed(1)}`), `${name}: scene LOD1 starts at ${LOD1_BEGIN_M} m`);
      const nCol = (t.match(/type="CollisionShape3D"/g) || []).length;
      expect(nCol === m.colliders.length && nCol >= 3, `${name}: scene has ${nCol} box colliders (metadata ${m.colliders.length})`);
    }
    expect(Array.isArray(m.colliders) && m.colliders.length >= 3 && m.colliders.every((c) => c.type === 'box' && c.center.length === 3 && c.size.length === 3 && c.size.every((v) => v > 0)), `${name}: metadata colliders well formed (${m.colliders?.length})`);
    // door opening must stay walkable on every state that still has a standing frame (not destroyed)
    if (state !== 'destroyed') {
      const d = meta.door_clearance;
      const blocked = m.colliders.some((c) => [0, 1, 2].every((k) => {
        const lo = c.center[k] - c.size[k] / 2, hi = c.center[k] + c.size[k] / 2;
        const dlo = [d.x_min, 0.35, d.z - 0.25][k], dhi = [d.x_max, 0.35 + d.height, d.z + 0.25][k];
        return lo < dhi && hi > dlo;
      }));
      expect(!blocked, `${name}: door opening x ${d.x_min}..${d.x_max} at z=${d.z} is walkable (no collider overlaps)`);
    }
    // layer-1 intermediates exist
    expect(fs.existsSync(path.join(l1, `${name}_lod0.glb`)) && fs.existsSync(path.join(l1, `${name}_lod1.glb`)) && fs.existsSync(path.join(l1, `${name}.tscn`)) && fs.existsSync(path.join(l1, `${name}_lod1_raw.glb`)), `${name}: layer-1 intermediates present`);
    // Godot import sidecars (present after `godot --headless --path aether --import`)
    const imp = fs.existsSync(path.join(dir, `${name}_lod0.glb.import`)) && fs.existsSync(path.join(dir, `${name}_lod1.glb.import`));
    expect(imp, `${name}: Godot .import sidecars present for both LOD GLBs`);
    stats.states[state] = {
      triangles_lod0: l0.tris, triangles_lod1: l1g.tris, materials: l0.mats.length, roughness: l0.mats.map((mt) => mt.roughness),
      primitives: l0.prims, colliders: m.colliders.length, height: +l0.mx[1].toFixed(2),
      bounds_min: l0.mn.map((v) => +v.toFixed(3)), bounds_max: l0.mx.map((v) => +v.toFixed(3)),
      size: [+(l0.mx[0] - l0.mn[0]).toFixed(2), +(l0.mx[1] - l0.mn[1]).toFixed(2), +(l0.mx[2] - l0.mn[2]).toFixed(2)],
      glb_lod0_kb: l0.kb, glb_lod1_kb: l1g.kb,
    };
  }
  // four states swap in place: every state footprint centre sits near the intact centre
  if (centres.length === 4 && intactCentre) {
    const spread = Math.max(...centres.map(([x, z]) => Math.hypot(x - intactCentre[0], z - intactCentre[1])));
    expect(spread <= 0.75, `${spec.id}: four states share the footprint centre (max offset ${spread.toFixed(2)} m, rubble/clutter spill allowed)`);
    stats.centre_spread_m = +spread.toFixed(3);
  }
  expect(fs.existsSync(path.join(l1, `${spec.id}.json`)), `${spec.id}: layer-1 metadata copy present`);
  const ok = checks.every((c) => c.ok);
  fs.writeFileSync(path.join(dir, `${spec.id}_validation.json`), JSON.stringify({ asset_id: spec.id, ok, stats, checks }, null, 2) + '\n');
  return { ok, checks, stats };
}

let failed = 0, total = 0;
for (const spec of specs) {
  const r = checkAsset(spec);
  report.assets[spec.id] = { ok: r.ok, stats: r.stats };
  const bad = r.checks.filter((c) => !c.ok);
  total += r.checks.length; failed += bad.length;
  console.log(`${r.ok ? 'PASS' : 'FAIL'} ${spec.id}: ${r.checks.length - bad.length}/${r.checks.length} checks | ` + Object.entries(r.stats.states || {}).map(([s, v]) => `${s} ${v.triangles_lod0}/${v.triangles_lod1}`).join('  '));
  for (const b of bad) console.log(`   FAIL ${b.msg}`);
}
report.summary = { total_checks: total, failed, houses: specs.length, wave1: RECIPES.length, wave2: WAVE2_SPECS.length };
report.ok = failed === 0;
const prevFile = path.join(HERE, 'validation_report.json');
if (only && fs.existsSync(prevFile)) {
  try { const prev = JSON.parse(fs.readFileSync(prevFile, 'utf8')); if (prev.assets) { report.assets = { ...prev.assets, ...report.assets }; report.summary = prev.summary; report.ok = prev.ok; } } catch { /* ignore */ }
}
fs.writeFileSync(prevFile, JSON.stringify(report, null, 2) + '\n');
console.log(`HOMES VALIDATION: ${total - failed}/${total} checks passed, ${failed} failed -> ${report.ok ? 'PASS' : 'FAIL'}`);
process.exit(failed === 0 ? 0 : 1);
