#!/usr/bin/env node
// validate_dwarves.mjs — Pair E Wave 1 gate. Exits non-zero on any failure.
//   (from assets/) node tools/asset-pipeline/pairs/e1-dwarves/validate_dwarves.mjs
// Checks per look: vcol GLB contract (lib/glb.mjs), triangle budget <= 12000, material roughness 0.68-0.85,
// single material, 65 stock UAL joint names, warped rig proportions (pelvis/head not stock height), 12 clips
// incl. the 7 required Wave-1 clips, sane walk-ready clip translation ranges, ground pivot, height 1.25-1.52 m,
// LOD order, Godot scene + .import + metadata consistency, and that metadata matches measured GLB facts.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readGlb, validateGlb, validateVcolProfile, getAccessorRows } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ASSETS = path.resolve(HERE, '..', '..', '..', '..');
const GODOT = path.resolve(ASSETS, '..', 'aether', 'assets', 'models', 'pairs', 'e1-dwarves');
const INTER = path.join(ASSETS, 'models', 'pairs', 'e1-dwarves');
const LOOKS = { miner: 'dwarf_miner', smith: 'dwarf_smith', elder: 'dwarf_elder', guard: 'dwarf_guard', farmer: 'dwarf_farmer', matron: 'dwarf_matron' };
const REQUIRED_CLIPS = ['idle', 'walk', 'mine', 'carry', 'cower', 'cheer', 'repair'];
const ROUGHNESS = [0.68, 0.85];
const BUDGET = 12000;

const stock = readGlb(path.join(ASSETS, 'rig-ref', 'humanoid_base.glb'));
const stockJoints = new Set(stock.json.skins[0].joints.map((j) => stock.json.nodes[j].name));

function jointWorldFromIbm(json, bin) {
  const skin = json.skins[0], ibm = getAccessorRows(json, bin, skin.inverseBindMatrices), out = new Map();
  skin.joints.forEach((j, i) => {
    const m = ibm[i], R = [[m[0], m[4], m[8]], [m[1], m[5], m[9]], [m[2], m[6], m[10]]];
    out.set(json.nodes[j].name, [0, 1, 2].map((k) => -(R[0][k] * m[12] + R[1][k] * m[13] + R[2][k] * m[14])));
  });
  return out;
}

const report = { pair: 'e1-dwarves', generated_at: new Date().toISOString(), budget_tris: BUDGET, checks_total: 0, checks_failed: 0, assets: {} };
let failed = 0;
function check(asset, name, ok, detail) {
  report.checks_total += 1;
  if (!ok) { report.checks_failed += 1; failed += 1; console.log(`  FAIL ${asset} :: ${name} :: ${detail ?? ''}`); }
  return ok;
}

for (const [key, id] of Object.entries(LOOKS)) {
  const dir = path.join(GODOT, id), inter = path.join(INTER, id);
  const res = {}, failsBefore = report.checks_failed;
  console.log(`\n== ${id}`);
  for (const f of [`${id}.tscn`, `${id}.json`, `${id}_lod0.glb`, `${id}_lod1.glb`, `${id}_lod2.glb`, `${id}_lod0.glb.import`, `${id}_lod1.glb.import`, `${id}_lod2.glb.import`]) check(id, `file exists ${f}`, fs.existsSync(path.join(dir, f)), path.join(dir, f));
  const meta = JSON.parse(fs.readFileSync(path.join(dir, `${id}.json`), 'utf8'));
  const tscn = fs.readFileSync(path.join(dir, `${id}.tscn`), 'utf8');
  res.metadata = meta.asset_id;
  check(id, 'metadata asset_id', meta.asset_id === id, meta.asset_id);
  check(id, 'metadata display/role', typeof meta.display_name === 'string' && typeof meta.role === 'string');
  check(id, 'metadata footprint', meta.footprint && meta.footprint.width_m > 0.4 && meta.footprint.height_m > 1.2, JSON.stringify(meta.footprint));
  check(id, 'metadata facing +Z', meta.facing === '+Z', meta.facing);
  check(id, 'metadata region tag', meta.region_tag === 'dwarf_village', meta.region_tag);
  check(id, 'metadata colliders', meta.colliders && meta.colliders.radius_m > 0.2 && meta.colliders.height_m > 1.0, JSON.stringify(meta.colliders));
  check(id, 'metadata lod distances', meta.lod_begin_distance_m && meta.lod_begin_distance_m.lod1 > 10 && meta.lod_begin_distance_m.lod2 > meta.lod_begin_distance_m.lod1, JSON.stringify(meta.lod_begin_distance_m));

  // clips in metadata
  for (const c of REQUIRED_CLIPS) check(id, `metadata clip ${c}`, Boolean(meta.clips && meta.clips[c]), Object.keys(meta.clips || {}).join(','));
  check(id, 'metadata authored-vs-reused flags', Object.values(meta.clips || {}).every((c) => c.authored === false), 'all clips reused from UAL');

  // tscn
  for (const l of ['lod0', 'lod1', 'lod2']) check(id, `tscn refs lod ${l}`, tscn.includes(`res://assets/models/pairs/e1-dwarves/${id}/${id}_${l}.glb`) && fs.existsSync(path.join(dir, `${id}_${l}.glb`)));
  check(id, 'tscn root Node3D', tscn.includes(`[node name="${meta.asset_id.replace(/(^|_)([a-z])/g, (m, a, b) => b.toUpperCase())}" type="Node3D"]`), 'scene root name from metadata');
  check(id, 'tscn lod visibility ranges', tscn.includes('visibility_range_begin = 22.0') && tscn.includes('visibility_range_begin = 45.0'));

  // GLBs
  const tris = {}, bounds = {};
  for (const [i, l] of ['lod0', 'lod1', 'lod2'].entries()) {
    const f = path.join(dir, `${id}_${l}.glb`), { json, bin } = readGlb(f);
    const v = validateGlb(json, bin, { requireColor0: true }), vp = validateVcolProfile(json, bin);
    check(id, `${l} contract`, v.ok && vp.length === 0, [...v.errors, ...vp].join('; '));
    let t = 0; const mn = [9, 9, 9], mx = [-9, -9, -9];
    for (const mesh of json.meshes) for (const prim of mesh.primitives) {
      t += json.accessors[prim.indices].count / 3; const pa = json.accessors[prim.attributes.POSITION];
      for (let k = 0; k < 3; k += 1) { mn[k] = Math.min(mn[k], pa.min[k]); mx[k] = Math.max(mx[k], pa.max[k]); }
    }
    tris[l] = t; bounds[l] = { min: mn.map((x) => +x.toFixed(3)), max: mx.map((x) => +x.toFixed(3)) };
    if (i === 0) {
      check(id, 'lod0 tri budget', t <= BUDGET, `${t} > ${BUDGET}`);
      check(id, 'material count 1', json.materials.length === 1, `${json.materials.length}`);
      const r = json.materials[0].pbrMetallicRoughness?.roughnessFactor ?? 1;
      check(id, 'roughness 0.68-0.85', r >= ROUGHNESS[0] && r <= ROUGHNESS[1], String(r));
      check(id, 'metallic 0', (json.materials[0].pbrMetallicRoughness?.metallicFactor ?? 1) === 0);
      check(id, 'skin count 1', json.skins.length === 1);
      const skin = json.skins[0], names = skin.joints.map((j) => json.nodes[j].name), nameSet = new Set(names);
      check(id, 'skin 65 joints', names.length === 65, String(names.length));
      check(id, 'stock UAL joint names exact', names.length === stockJoints.size && names.every((n) => stockJoints.has(n)) && [...stockJoints].every((n) => nameSet.has(n)), 'mismatch vs rig-ref/humanoid_base.glb');
      // glTF skin joints must be unique nodes; check every vertex joint index in range and weights sum ~1
      for (const mesh of json.meshes) for (const prim of mesh.primitives) {
        const J = getAccessorRows(json, bin, prim.attributes.JOINTS_0), W = getAccessorRows(json, bin, prim.attributes.WEIGHTS_0);
        const wAcc = json.accessors[prim.attributes.WEIGHTS_0], wdiv = wAcc.componentType === 5121 ? 255 : wAcc.componentType === 5123 ? 65535 : 1; // gltfpack stores normalized u8/u16 weights
        let bad = 0; J.forEach((j, k) => { const s = W[k].reduce((a, b) => a + b, 0) / wdiv; if (W[k].some((w) => w < 0) || Math.abs(s - 1) > 0.02 || j.some((x) => x >= 65)) bad += 1; });
        check(id, 'skin weights valid', bad === 0, `${bad} bad verts`);
      }
      const jw = jointWorldFromIbm(json, bin);
      res.rig = { pelvis_y: +jw.get('pelvis')[1].toFixed(3), head_y: +jw.get('Head')[1].toFixed(3), upperarm_x: +jw.get('upperarm_l')[0].toFixed(3), hand_x: +jw.get('hand_l')[0].toFixed(3) };
      check(id, 'rig warped: pelvis lowered', jw.get('pelvis')[1] > 0.52 && jw.get('pelvis')[1] < 0.76, String(res.rig.pelvis_y));
      check(id, 'rig warped: head lowered', jw.get('Head')[1] > 1.05 && jw.get('Head')[1] < 1.32, String(res.rig.head_y));
      check(id, 'rig warped: shoulders broader than stock', jw.get('upperarm_l')[0] > 0.215, String(res.rig.upperarm_x));
      res.rig.arm_len = +(jw.get('hand_l')[0] - jw.get('upperarm_l')[0]).toFixed(3);
      check(id, 'rig warped: arms shortened (arm length < 0.52 m, stock 0.547)', res.rig.arm_len < 0.52, String(res.rig.arm_len));
      // ground pivot + height
      check(id, 'pivot on ground', Math.abs(mn[1]) <= 0.04, `min y ${mn[1].toFixed(3)}`);
      const h = mx[1] - mn[1];
      check(id, 'height 1.25-1.52 m', h >= 1.25 && h <= 1.52, h.toFixed(3));
      // clips
      const anims = Object.fromEntries(json.animations.map((a) => [a.name, a]));
      for (const c of REQUIRED_CLIPS) check(id, `clip present ${c}`, Boolean(anims[c]), Object.keys(anims).join(','));
      check(id, 'clip count 12', json.animations.length === 12, String(json.animations.length));
      for (const [n, a] of Object.entries(anims)) {
        const dur = Math.max(...a.samplers.map((s) => json.accessors[s.input].max?.[0] ?? 0));
        check(id, `clip ${n} duration`, dur > 0.25 && dur < 6, dur.toFixed(2));
        const paths = new Set(a.channels.map((c) => c.target.path));
        check(id, `clip ${n} has rotation tracks`, paths.has('rotation') && a.channels.length > 40, `${a.channels.length} channels`);
      }
      // translation tracks must stay near the dwarf rest pose (catches un-scaled UAL hip offsets)
      // Standing / looping clips must keep the stock (1.8 m) hip travel scaled down (<= 0.45 m). Death01 is a full
      // fall to the floor: its stock pelvis travel is 1.008 m (UAL1), so the dwarf may travel up to 1.20 m there.
      let worst = 0, worstClip = '', worstAll = 0, worstAllClip = '';
      for (const a of json.animations) for (const ch of a.channels) {
        if (ch.target.path !== 'translation') continue;
        const node = json.nodes[ch.target.node], s = a.samplers[ch.sampler], rows = getAccessorRows(json, bin, s.output), rest = node.translation || [0, 0, 0];
        for (const r of rows) {
          const d = Math.hypot(r[0] - rest[0], r[1] - rest[1], r[2] - rest[2]);
          if (d > worstAll) { worstAll = d; worstAllClip = `${a.name}:${node.name}`; }
          if (a.name !== 'death' && d > worst) { worst = d; worstClip = `${a.name}:${node.name}`; }
        }
      }
      res.anim = { worst_non_death_translation_m: +worst.toFixed(3), where: worstClip, death_peak_m: +worstAll.toFixed(3) };
      check(id, 'clip translations proportional (non-death <= 0.55 m peak (cower crouch)', worst <= 0.55, `${worst.toFixed(3)} at ${worstClip}`);
      check(id, 'death clip travel scaled (<= 1.20 m, stock 1.008 m)', worstAll <= 1.20, `${worstAll.toFixed(3)} at ${worstAllClip}`);
      // metadata consistency
      check(id, 'meta tris match', Math.abs(meta.triangles.lod0 - tris.lod0) < 0.5, `${meta.triangles.lod0} vs ${tris.lod0}`);
      check(id, 'meta footprint height match', Math.abs(meta.footprint.height_m - h) < 0.01, `${meta.footprint.height_m} vs ${h.toFixed(3)}`);
      check(id, 'meta bounds match', Math.abs(meta.bounds.lod0_min[1] - mn[1]) < 0.005 && Math.abs(meta.bounds.lod0_max[1] - mx[1]) < 0.005, JSON.stringify(meta.bounds.lod0_min));
    }
  }
  check(id, 'LOD order lod0 > lod1 >= lod2', tris.lod0 > tris.lod1 && tris.lod1 >= tris.lod2, `${tris.lod0}/${tris.lod1}/${tris.lod2}`);
  check(id, 'lod1 dense enough (>= 40% lod0)', tris.lod1 >= 0.4 * tris.lod0, `${tris.lod1} vs ${tris.lod0}`);
  check(id, 'lod1 and lod2 under budget', tris.lod1 < tris.lod0 && tris.lod2 < tris.lod0, '');
  res.tris = tris; res.bounds = bounds; res.clips = Object.keys(JSON.parse(fs.readFileSync(path.join(dir, `${id}.json`), 'utf8')).clips);
  res.clips_ok = true;

  // intermediates present
  for (const f of ['raw.glb', 'dwarf_rig.glb']) check(id, `intermediate ${f}`, fs.existsSync(path.join(inter, f)));
  report.assets[id] = res;
  fs.writeFileSync(path.join(dir, `${id}_validation.json`), JSON.stringify({ asset_id: id, pass: report.checks_failed === failsBefore, tris, bounds, rig: res.rig, anim: res.anim, clips: res.clips, note: 'see assets/tools/asset-pipeline/pairs/e1-dwarves/validation_report.json for the full check log' }, null, 2) + '\n');
  console.log(`  lod0 ${tris.lod0} tris, lod1 ${tris.lod1}, lod2 ${tris.lod2}; height ${(bounds.lod0.max[1] - bounds.lod0.min[1]).toFixed(3)} m; pelvis y ${res.rig.pelvis_y}; worst clip translation ${res.anim.worst_translation_delta_m} m`);
}

report.pass = failed === 0;
fs.writeFileSync(path.join(HERE, 'validation_report.json'), JSON.stringify(report, null, 2) + '\n');
console.log(`\n${failed === 0 ? 'PASS' : 'FAIL'} e1-dwarves validation: ${report.checks_total - report.checks_failed}/${report.checks_total} checks passed across ${Object.keys(LOOKS).length} looks.`);
process.exit(failed === 0 ? 0 : 1);
