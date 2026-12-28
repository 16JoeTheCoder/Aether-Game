#!/usr/bin/env node
// validate_c2.mjs - validator for Pair C2 "Faith & defence" Wave 1 (watchtower, wall_straight, wall_corner,
// gate_house, gate_leaf, barricade_stakes, barricade_cheval, barricade_cart). Exits non-zero on any failure. Writes validation_report.json beside this script
// and <asset_id>_validation.json into each deliverable folder (aether + layer-1 copy).
//
//   node assets/tools/asset-pipeline/pairs/c2-defence/validate_c2.mjs
import fs from 'node:fs';
import path from 'node:path';
import { HERE, WORKTREE, GATE_MODELS, GODOT_MODELS, readGlb } from './lib_c2.mjs';
import { validateGlb, validateVcolProfile, summarizeGlb } from '../../lib/glb.mjs';

const AETHER = path.join(WORKTREE, 'aether');
const results = { generated_by: 'validate_c2.mjs', checks: [], stats: {}, ok: false };
const fail = (msg) => results.checks.push({ ok: false, msg });
const pass = (msg) => results.checks.push({ ok: true, msg });
const expect = (cond, msg) => { if (cond) pass(msg); else fail(msg); return cond; };
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const resToFile = (res) => path.join(AETHER, res.replace(/^res:\/\//, '').replace(/\//g, path.sep));
const STATES = ['under_construction', 'intact', 'damaged', 'destroyed'];

// Per-asset spec: budget, module checks, clearance bands per state (no collider may overlap the band).
const SPECS = [
  {
    id: 'watchtower', kind: 'defence_tower', budget: 18000, centreTol: 0.75,
    footprint: [4.0, 4.0], footTol: 1.6, spill: 5.2,
    clear: {
      under_construction: [{ a: [-0.55, 0.0, 1.75], b: [0.55, 2.0, 2.25], label: 'doorway x -0.55..0.55, z 1.75..2.25, h 2.0' }],
      intact: [{ a: [-0.55, 0.0, 1.75], b: [0.55, 2.0, 2.25], label: 'doorway x -0.55..0.55, z 1.75..2.25, h 2.0' }],
      damaged: [{ a: [-0.55, 0.0, 1.75], b: [0.55, 2.0, 2.25], label: 'doorway x -0.55..0.55, z 1.75..2.25, h 2.0' }],
    },
  },
  {
    id: 'wall_straight', kind: 'defence_wall', budget: 15000, centreTol: 0.6,
    footprint: [4.0, 0.84], footTol: 1.7, spill: 2.4,
    clear: { damaged: [{ a: [-0.58, 0.0, -0.4], b: [0.58, 2.4, 0.4], label: 'breach x -0.58..0.58, z -0.4..0.4, h 2.4' }] },
    solid: { intact: { x: [-1.9, 1.9], z: [-0.38, 0.38] } },
  },
  {
    id: 'wall_corner', kind: 'defence_wall', budget: 15000, centreTol: null,
    footprint: [4.0, 4.0], footTol: 1.7, spill: 2.4,
    clear: { damaged: [{ a: [1.70, 0.0, 0.04], b: [2.24, 2.4, 0.80], label: 'breach x 1.70..2.24, z 0.04..0.80, h 2.4' }] },
    pivotAt: [0, 0],
  },
  {
    id: 'gate_house', kind: 'defence_gate', budget: 15000, centreTol: 0.9,
    footprint: [6.0, 3.0], footTol: 1.7, spill: 2.6,
    clear: {
      under_construction: [{ a: [-0.84, 0.0, -1.5], b: [0.84, 2.6, 1.5], label: 'passage between shoring posts x -0.84..0.84, z -1.5..1.5, h 2.6' }],
      intact: [{ a: [-1.2, 0.0, -1.5], b: [1.2, 2.9, 1.5], label: 'passage x -1.2..1.2, z -1.5..1.5, h 2.9' }],
      damaged: [{ a: [-1.2, 0.0, -1.5], b: [1.2, 2.9, 1.5], label: 'passage x -1.2..1.2, z -1.5..1.5, h 2.9' }],
      destroyed: [{ a: [-1.2, 0.0, -0.7], b: [1.2, 2.2, 1.5], label: 'ruined front passage x -1.2..1.2, z -0.7..1.5, h 2.2' }],
    },
  },
  {
    id: 'gate_leaf', kind: 'defence_gate_leaf', budget: 6000, centreTol: 0.35,
    footprint: [2.4, 0.22], footTol: 1.0, spill: 1.5,
    clear: { destroyed: [{ a: [-1.0, 0.4, -0.5], b: [1.0, 2.2, 0.5], label: 'air above the fallen leaf x -1.0..1.0, z -0.5..0.5, y 0.4..2.2 (walkable step)' }] },
    closed: { intact: true, under_construction: true, damaged: true },
  },
  {
    id: 'barricade_stakes', kind: 'defence_barricade', budget: 3000, centreTol: 0.45,
    footprint: [3.0, 0.6], footTol: 1.2, spill: 1.0,
    clear: { destroyed: [{ a: [-1.5, 0.6, -0.65], b: [1.5, 2.0, 0.65], label: 'air above collapsed palisade debris x -1.5..1.5, z -0.65..0.65, y 0.6..2.0' }] },
  },
  {
    id: 'barricade_cheval', kind: 'defence_barricade', budget: 2500, centreTol: 0.45,
    footprint: [3.0, 1.0], footTol: 1.2, spill: 1.0,
    clear: { destroyed: [{ a: [-1.5, 0.6, -0.8], b: [1.5, 2.0, 0.8], label: 'air above collapsed cheval debris x -1.5..1.5, z -0.8..0.8, y 0.6..2.0' }] },
  },
  {
    id: 'barricade_cart', kind: 'defence_barricade', budget: 5000, centreTol: 0.55,
    footprint: [3.2, 1.8], footTol: 1.4, spill: 1.4,
    clear: { destroyed: [{ a: [-1.55, 0.9, -0.9], b: [1.55, 2.0, 0.9], label: 'air above crushed cart wreck x -1.55..1.55, z -0.9..0.9, y 0.9..2.0' }] },
  },
];

function glbCheck(file, label) {
  if (!fs.existsSync(file)) { fail(`${label}: missing ${file}`); return null; }
  const { json, bin } = readGlb(file);
  const r = validateGlb(json, bin, { requireColor0: true });
  const vErrs = validateVcolProfile(json, bin);
  expect(r.ok && vErrs.length === 0, `${label}: verify-glb vcol profile (${[...r.errors, ...vErrs].length} errors) ${[...r.errors, ...vErrs].slice(0, 3).join('; ')}`);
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

const overlaps = (c, a, b) => [0, 1, 2].every((k) => (c.center[k] - c.size[k] / 2) < b[k] && (c.center[k] + c.size[k] / 2) > a[k]);

function validateAsset(spec) {
  const dir = path.join(GODOT_MODELS, spec.id);
  const l1dir = path.join(GATE_MODELS, spec.id);
  const metaFile = path.join(dir, `${spec.id}.json`);
  const before = results.checks.length;
  if (!fs.existsSync(metaFile)) { fail(`${spec.id}: metadata JSON missing`); return { ok: false }; }
  const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
  expect(meta.asset_id === spec.id && meta.kind === spec.kind, `${spec.id}: metadata id/kind (${meta.asset_id}/${meta.kind})`);
  expect(typeof meta.region_tag === 'string' && meta.region_tag.length > 0, `${spec.id}: region_tag "${meta.region_tag}"`);
  expect(typeof meta.pivot === 'string' && meta.pivot.length > 0, `${spec.id}: pivot documented`);
  expect(typeof meta.facing === 'string' && typeof meta.door_direction === 'string', `${spec.id}: facing + door_direction documented`);
  expect(meta.footprint && near(meta.footprint.width, spec.footprint[0], 0.01) && near(meta.footprint.depth, spec.footprint[1], 0.01), `${spec.id}: footprint ${meta.footprint?.width} x ${meta.footprint?.depth} m documented`);
  expect(typeof meta.lod === 'string' && meta.lod.length > 10, `${spec.id}: lod documented`);
  const stats = {};
  const centres = [];
  for (const state of STATES) {
    const name = `${spec.id}_${state}`;
    const m = meta.states?.[state];
    if (!m) { fail(`${spec.id}/${state}: missing metadata state`); continue; }
    const l0 = glbCheck(path.join(dir, `${name}_lod0.glb`), `${name}_lod0`);
    const l1 = glbCheck(path.join(dir, `${name}_lod1.glb`), `${name}_lod1`);
    if (!l0 || !l1) continue;
    expect(l0.tris <= spec.budget, `${name}: triangles ${l0.tris} <= budget ${spec.budget}`);
    expect(l0.mats.length === 1 && l1.mats.length === 1, `${name}: one shared material LOD0/LOD1 (${l0.mats.length}/${l1.mats.length})`);
    expect(l0.summary.counts.primitives === 1 && l0.summary.counts.meshes === 1, `${name}: one mesh / one primitive`);
    expect(l0.mats.every((x) => x.roughness >= 0.68 && x.roughness <= 0.85 && x.metallic === 0), `${name}: material roughness ${l0.mats.map((x) => x.roughness).join(',')} in 0.68..0.85, metallic 0`);
    expect(l0.summary.counts.textures === 0 && l0.summary.counts.images === 0, `${name}: texture-free vertex-colour GLB`);
    expect(l1.tris > 0 && l1.tris < l0.tris, `${name}: far LOD lighter (${l1.tris} < ${l0.tris})`);
    expect(l0.mn[1] >= -0.01 && l0.mn[1] <= 0.03, `${name}: pivot at ground (min y ${l0.mn[1].toFixed(3)})`);
    expect(l1.mn[1] >= -0.01 && l1.mn[1] <= 0.03, `${name}: LOD1 pivot at ground (min y ${l1.mn[1].toFixed(3)})`);
    const cx = (l0.mn[0] + l0.mx[0]) / 2, cz = (l0.mn[2] + l0.mx[2]) / 2;
    centres.push([cx, cz]);
    if (spec.pivotAt) {
      const d = Math.hypot(l0.mn[0] - spec.pivotAt[0], l0.mn[2] - spec.pivotAt[1]);
      expect(d <= 0.65, `${name}: outer corner pivot at (${spec.pivotAt}) - bounds min xz (${l0.mn[0].toFixed(2)}, ${l0.mn[2].toFixed(2)}) within 0.65 m (banner/dressing overhang allowed)`);
    } else {
      // ruined states may shift bounds with rubble/roof wedge spill; pivot is checked on the standing states
      if (state !== 'destroyed') expect(Math.abs(cx) <= spec.centreTol && Math.abs(cz) <= spec.centreTol, `${name}: pivot near footprint centre (centre ${cx.toFixed(2)}, ${cz.toFixed(2)})`);
    }
    expect(Math.abs(l0.tris - m.triangles_lod0) <= Math.max(5, Math.round(l0.tris * 0.01)) && Math.abs(l1.tris - m.triangles_lod1) <= Math.max(5, Math.round(l1.tris * 0.01)), `${name}: metadata triangle counts match GLBs (${m.triangles_lod0}/${m.triangles_lod1} vs ${l0.tris}/${l1.tris}; builder count includes degenerate tris dropped on pack)`);
    expect(m.triangle_budget === spec.budget, `${name}: metadata budget ${m.triangle_budget}`);
    expect(near(m.height ?? -1, l0.mx[1], 0.06), `${name}: metadata height ${m.height} ~ bounds max y ${l0.mx[1].toFixed(2)}`);
    expect(near(m.bounds_min[0], l0.mn[0], 0.01) && near(m.bounds_min[2], l0.mn[2], 0.01) && near(m.bounds_max[1], l0.mx[1], 0.01), `${name}: metadata bounds match GLB`);
    { const sx = l0.mx[0] - l0.mn[0], sz = l0.mx[2] - l0.mn[2]; const sp = spec.spill ?? 2.4; expect(sx >= spec.footprint[0] - 0.35 && sz >= spec.footprint[1] - 0.35 && sx <= spec.footprint[0] + sp && sz <= spec.footprint[1] + sp, `${name}: GLB size covers tile without runaway spill (${sx.toFixed(2)} x ${sz.toFixed(2)} m vs tile ${spec.footprint.join(' x ')} + spill ${sp} m)`); }
    // scene wiring
    const sceneFile = resToFile(m.scene);
    if (expect(fs.existsSync(sceneFile), `${name}: scene exists ${m.scene}`)) {
      const t = fs.readFileSync(sceneFile, 'utf8');
      expect(t.includes(`${name}_lod0.glb`) && t.includes(`${name}_lod1.glb`), `${name}: scene instances LOD0 + LOD1`);
      const want = `visibility_range_begin = ${(+m.lod1_begin_distance_m).toFixed(1)}`;
      expect(t.includes(want), `${name}: scene LOD1 distance ${m.lod1_begin_distance_m} m`);
      const nCol = (t.match(/type="CollisionShape3D"/g) || []).length;
      expect(nCol === m.colliders.length && nCol >= 1, `${name}: scene has ${nCol} box colliders (metadata ${m.colliders.length})`);
    }
    expect(Array.isArray(m.colliders) && m.colliders.length >= 1 && m.colliders.every((c) => c.type === 'box' && c.center.length === 3 && c.size.length === 3 && c.size.every((v) => v > 0)), `${name}: metadata colliders well formed (${m.colliders?.length})`);
    // layer-1 copies exist
    expect(fs.existsSync(path.join(l1dir, `${name}_lod0.glb`)) && fs.existsSync(path.join(l1dir, `${name}_lod1.glb`)) && fs.existsSync(path.join(l1dir, `${name}.tscn`)) && fs.existsSync(path.join(l1dir, `${spec.id}.json`)), `${name}: layer-1 copies present`);
    // clearance bands stay free of colliders
    for (const band of (spec.clear?.[state] || [])) {
      const hit = m.colliders.find((c) => overlaps(c, band.a, band.b));
      expect(!hit, `${name}: ${band.label} is free of colliders${hit ? ` (blocked by ${JSON.stringify(hit)})` : ''}`);
    }
    if (spec.solid?.[state]) {
      const s = spec.solid[state];
      const pts = [[s.x[0], 1.0, 0], [s.x[1], 1.0, 0], [0, 1.0, s.z[0]], [0, 1.0, s.z[1]]];
      const covered = pts.every((p) => m.colliders.some((c) => Math.abs(p[0] - c.center[0]) <= c.size[0] / 2 + 0.02 && Math.abs(p[2] - c.center[2]) <= c.size[2] / 2 + 0.02));
      expect(covered, `${name}: solid wall run covered by collider`);
    }
    if (spec.closed?.[state]) {
      const covers = m.colliders.some((c) => (c.center[0] - c.size[0] / 2) < -1.1 && (c.center[0] + c.size[0] / 2) > 0.9 && c.size[0] >= 2.0 && c.size[1] >= 2.4 && Math.abs(c.center[1] - c.size[1] / 2) <= 0.3);
      expect(covers, `${name}: closed leaf collider spans the 2.4 x 3.0 m opening`);
    }
    stats[state] = { triangles_lod0: l0.tris, triangles_lod1: l1.tris, materials: l0.mats.length, colliders: m.colliders.length, height: m.height, bounds_min: l0.mn.map((v) => +v.toFixed(3)), bounds_max: l0.mx.map((v) => +v.toFixed(3)), glb_lod0_kb: +(fs.statSync(path.join(dir, `${name}_lod0.glb`)).size / 1024).toFixed(1), glb_lod1_kb: +(fs.statSync(path.join(dir, `${name}_lod1.glb`)).size / 1024).toFixed(1) };
  }
  if (spec.centreTol && centres.length === 4) {
    const spread = Math.max(...centres.map(([x, z]) => Math.hypot(x - centres[1][0], z - centres[1][1])));
    expect(spread <= 2.0, `${spec.id}: four states share the footprint centre (max offset from intact ${spread.toFixed(2)} m)`);
  }
  const ok = results.checks.slice(before).every((c) => c.ok);
  results.stats[spec.id] = { ok, states: stats };
  const perAsset = { asset_id: spec.id, ok, stats: { states: stats }, checks: results.checks.slice(before) };
  fs.writeFileSync(path.join(dir, `${spec.id}_validation.json`), JSON.stringify(perAsset, null, 2) + '\n');
  fs.writeFileSync(path.join(l1dir, `${spec.id}_validation.json`), JSON.stringify(perAsset, null, 2) + '\n');
  return { ok };
}

for (const spec of SPECS) validateAsset(spec);
const failed = results.checks.filter((c) => !c.ok);
results.ok = failed.length === 0;
results.summary = { total: results.checks.length, passed: results.checks.length - failed.length, failed: failed.length };
fs.writeFileSync(path.join(HERE, 'validation_report.json'), JSON.stringify(results, null, 2) + '\n');
console.log(`C2 validation: ${results.summary.passed}/${results.summary.total} checks passed, ${failed.length} failed`);
for (const f of failed) console.log(`  FAIL ${f.msg}`);
for (const id of Object.keys(results.stats)) console.log(`  ${id}: ${results.stats[id].ok ? 'PASS' : 'FAIL'}  ` + Object.entries(results.stats[id].states).map(([s, v]) => `${s} ${v.triangles_lod0}/${v.triangles_lod1}`).join('  '));
process.exit(results.ok ? 0 : 1);
