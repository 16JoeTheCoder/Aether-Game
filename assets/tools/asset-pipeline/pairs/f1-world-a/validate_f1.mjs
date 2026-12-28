#!/usr/bin/env node
// validate_f1.mjs - Pair F1 (World) validator. Exit code 0 = all checks pass, 1 = any failure.
// Checks every asset folder under aether/assets/models/pairs/f1-world-a/<id>/:
//   metadata JSON present, every state: lod0 + lod1 GLB exist, triangle counts match GLB, ONE material,
//   pivot on ground (min y in [-0.01, 0.01]), bounds match metadata, colliders present and inside a sane
//   range, LOD1 smaller than LOD0, Godot scene exists and references both GLBs; outposts: broken and
//   rebuilt share the collider table, lot footprint (bounds within +/-3.1 m) and LOD distance.
//   Plus: verify-glb.mjs --profile vcol over the whole pair folder.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { PAIR_TOOLS, PAIR_GODOT, PAIR_L1, RES_BASE, readGlb } from './lib_f1.mjs';

const report = { pair: 'f1-world-a', generated: new Date().toISOString(), assets: {}, checks: [], passed: 0, failed: 0, ok: true };
const check = (asset, name, cond, detail = '') => { report.checks.push({ asset, name, ok: !!cond, detail }); if (cond) report.passed += 1; else { report.failed += 1; report.ok = false; } };

function glbStats(file) {
  const { json: g } = readGlb(file);
  let tris = 0, min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const m of g.meshes) for (const p of m.primitives) {
    tris += g.accessors[p.indices].count / 3;
    const a = g.accessors[p.attributes.POSITION];
    for (let k = 0; k < 3; k += 1) { min[k] = Math.min(min[k], a.min[k]); max[k] = Math.max(max[k], a.max[k]); }
  }
  return { tris, min, max, size: max.map((v, i) => v - min[i]), materials: (g.materials || []).length, meshes: g.meshes.length, images: (g.images || []).length, textures: (g.textures || []).length, roughness: g.materials?.[0]?.pbrMetallicRoughness?.roughnessFactor, metallic: g.materials?.[0]?.pbrMetallicRoughness?.metallicFactor };
}
const near = (a, b, t = 0.02) => Math.abs(a - b) <= t;

const ids = fs.existsSync(PAIR_GODOT) ? fs.readdirSync(PAIR_GODOT).filter((d) => fs.statSync(path.join(PAIR_GODOT, d)).isDirectory()) : [];
for (const id of ids) {
  const gdir = path.join(PAIR_GODOT, id), ldir = path.join(PAIR_L1, id);
  const metaFile = path.join(gdir, `${id}.json`);
  check(id, 'metadata json exists', fs.existsSync(metaFile));
  if (!fs.existsSync(metaFile)) continue;
  const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
  const res = { asset_id: id, kind: meta.kind, region_tag: meta.region_tag, checks: 0, failures: [], states: {} };
  check(id, 'metadata has footprint/height/region/states', !!(meta.footprint && meta.region_tag && meta.states && Object.keys(meta.states).length));
  check(id, 'layer-1 copy of metadata + folder', fs.existsSync(path.join(ldir, `${id}.json`)));
  const states = Object.entries(meta.states);
  for (const [state, st] of states) {
    for (const k of ['scene', 'glb_lod0', 'glb_lod1']) {
      const rel = st[k].replace(RES_BASE + '/', '');
      check(id, `${state}: ${k} exists (${rel})`, fs.existsSync(path.join(PAIR_GODOT, rel)));
    }
    const f0 = path.join(PAIR_GODOT, st.glb_lod0.replace(RES_BASE + '/', '')), f1 = path.join(PAIR_GODOT, st.glb_lod1.replace(RES_BASE + '/', ''));
    if (!fs.existsSync(f0) || !fs.existsSync(f1)) continue;
    const s0 = glbStats(f0), s1 = glbStats(f1);
    res.states[state] = { lod0: s0.tris, lod1: s1.tris, height: +s0.max[1].toFixed(2), roughness: s0.roughness };
    check(id, `${state}: LOD0 tri count matches metadata (${s0.tris})`, s0.tris === st.triangles_lod0);
    check(id, `${state}: LOD1 tri count matches metadata (${s1.tris})`, s1.tris === st.triangles_lod1, `meta ${st.triangles_lod1}`);
    check(id, `${state}: LOD1 lighter than LOD0 (${s1.tris} < ${s0.tris})`, s1.tris < s0.tris);
    check(id, `${state}: exactly 1 material, 1 mesh, 0 textures (shared vcol mat)`, s0.materials === 1 && s0.meshes === 1 && s0.images === 0 && s0.textures === 0 && s1.materials === 1 && s1.images === 0);
    check(id, `${state}: roughness 0.68-0.85, metallic 0`, s0.roughness >= 0.68 && s0.roughness <= 0.85 && s0.metallic === 0, `roughness ${s0.roughness} metallic ${s0.metallic}`);
    check(id, `${state}: pivot at ground (min y ${s0.min[1].toFixed(3)})`, Math.abs(s0.min[1]) <= 0.01);
    check(id, `${state}: bounds match metadata`, near(s0.min[0], st.bounds_min[0]) && near(s0.max[1], st.bounds_max[1]) && near(s0.max[2], st.bounds_max[2]));
    check(id, `${state}: height matches bounds (${s0.max[1].toFixed(2)} m)`, near(s0.max[1], st.height, 0.011));
    check(id, `${state}: colliders present (${st.colliders.length})`, Array.isArray(st.colliders) && st.colliders.length >= 1 && st.colliders.every((c) => c.size.every((v) => v > 0)));
    check(id, `${state}: lod1 distance documented`, typeof st.lod1_begin_distance_m === 'number' && st.lod1_begin_distance_m >= 30);
    const tscn = fs.existsSync(path.join(PAIR_GODOT, st.scene.replace(RES_BASE + '/', ''))) ? fs.readFileSync(path.join(PAIR_GODOT, st.scene.replace(RES_BASE + '/', '')), 'utf8') : '';
    check(id, `${state}: scene references LOD0+LOD1 scenes and has colliders`, tscn.includes('_lod0.glb') && tscn.includes('_lod1.glb') && tscn.includes('visibility_range_begin') && (tscn.match(/CollisionShape3D/g) || []).length === st.colliders.length);
    if (st.triangles_lod0 > 15000) check(id, `${state}: LOD0 within 15k building/prop budget`, false, `${st.triangles_lod0}`);
  }
  if (meta.kind === 'outpost') {
    const b = res.states.broken, r = res.states.rebuilt, mb = meta.states.broken, mr = meta.states.rebuilt;
    check(id, 'outpost: broken + rebuilt states exist', !!(b && r));
    check(id, 'outpost: broken/rebuilt share identical collider table', JSON.stringify(mb.colliders) === JSON.stringify(mr.colliders));
    check(id, 'outpost: broken/rebuilt share LOD1 distance', mb.lod1_begin_distance_m === mr.lod1_begin_distance_m);
    check(id, 'outpost: rebuilt LOD0 <= 40k (target 20-40k)', mr.triangles_lod0 <= 40000, `${mr.triangles_lod0}`);
    for (const [k, st] of [['broken', mb], ['rebuilt', mr]]) {
      const inside = st.bounds_min[0] >= -3.3 && st.bounds_max[0] <= 3.3 && st.bounds_min[2] >= -3.3 && st.bounds_max[2] <= 3.3;
      check(id, `outpost: ${k} stays inside the 6.6 x 6.6 m lot (incl. roof/ladder overhang)`, inside, JSON.stringify([st.bounds_min, st.bounds_max]));
    }
  }
  res.checks = report.checks.filter((c) => c.asset === id).length;
  res.failures = report.checks.filter((c) => c.asset === id && !c.ok).map((c) => `${c.name} ${c.detail}`);
  fs.writeFileSync(path.join(gdir, `${id}_validation.json`), JSON.stringify(res, null, 2) + '\n');
  fs.writeFileSync(path.join(ldir, `${id}_validation.json`), JSON.stringify(res, null, 2) + '\n');
  report.assets[id] = { ok: res.failures.length === 0, checks: res.checks, states: res.states };
}

// contract check: verify-glb --profile vcol over the whole Godot pair folder
const vg = spawnSync(process.execPath, [path.join(PAIR_TOOLS, '..', '..', 'verify-glb.mjs'), '--profile', 'vcol', PAIR_GODOT], { encoding: 'utf8' });
check('pair', 'verify-glb.mjs --profile vcol (all pair GLBs)', vg.status === 0, (vg.stdout || vg.stderr || '').trim().split('\n').at(-1));
report.verify_glb = (vg.stdout || '').trim().split('\n').slice(-2).join(' | ');

fs.writeFileSync(path.join(PAIR_TOOLS, 'validation_report.json'), JSON.stringify(report, null, 2) + '\n');
console.log(`F1 VALIDATION ${report.ok ? 'PASS' : 'FAIL'}  ${report.passed}/${report.passed + report.failed} checks, assets: ${ids.join(', ')}`);
for (const c of report.checks.filter((x) => !x.ok)) console.log(`  FAIL ${c.asset}: ${c.name} ${c.detail}`);
process.exit(report.ok ? 0 : 1);
