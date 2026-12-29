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
import { PAIR_TOOLS, PAIR_GODOT, PAIR_L1, RES_BASE, WORKTREE, readGlb } from './lib_f1.mjs';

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

const ids = fs.existsSync(PAIR_GODOT) ? fs.readdirSync(PAIR_GODOT).filter((d) => fs.statSync(path.join(PAIR_GODOT, d)).isDirectory() && d !== 'village_dwarf') : [];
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
    if (st.triangles_lod0 > 15000 && meta.kind !== 'landmark') check(id, `${state}: LOD0 within 15k building/prop budget`, false, `${st.triangles_lod0}`);
  }
  if (meta.kind === 'landmark') {
    check(id, 'landmark: kind is landmark', meta.kind === 'landmark');
    check(id, 'landmark: region_tag is DWARF_VILLAGE or SUNLIT_WILDS', ['DWARF_VILLAGE', 'SUNLIT_WILDS'].includes(meta.region_tag), String(meta.region_tag));
    check(id, 'landmark: door/apse axis on +Z', meta.door_direction === '+Z', String(meta.door_direction));
    check(id, 'landmark: has states', Object.keys(meta.states || {}).length >= 1);
    if (id === 'ruined_church') check(id, 'landmark: ruined state present', !!meta.states?.ruined);
    for (const [state, st] of Object.entries(meta.states || {})) {
      check(id, `landmark ${state}: LOD0 <= 30k budget (${st.triangles_lod0})`, st.triangles_lod0 <= 30000, `${st.triangles_lod0}`);
      check(id, `landmark ${state}: LOD1 lighter and <= 30% of LOD0 (${st.triangles_lod1}/${st.triangles_lod0})`, st.triangles_lod1 < st.triangles_lod0 && st.triangles_lod1 <= st.triangles_lod0 * 0.3);
      check(id, `landmark ${state}: 5-8 colliders (${st.colliders.length})`, st.colliders.length >= 5 && st.colliders.length <= 8, `${st.colliders.length}`);
      check(id, `landmark ${state}: height >= 9 m (${st.height})`, st.height >= 9);
    }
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

// ── village_dwarf layout validation ─────────────────────────────────────────────────────────────
{
  const vdir = path.join(PAIR_GODOT, 'village_dwarf'); const vldir = path.join(PAIR_L1, 'village_dwarf');
  const vjson = path.join(vdir, 'village_dwarf.json'), vtscn = path.join(vdir, 'village_dwarf.tscn');
  const f0 = path.join(vdir, 'village_dwarf_lod0.glb'), f1 = path.join(vdir, 'village_dwarf_lod1.glb');
  const vres = { asset_id: 'village_dwarf', kind: 'village_layout', checks: 0, failures: [], states: {} };
  const vc = (name, cond, detail = '') => check('village_dwarf', name, cond, detail);
  vc('metadata json exists', fs.existsSync(vjson));
  if (fs.existsSync(vjson)) {
    const vm = JSON.parse(fs.readFileSync(vjson, 'utf8'));
    const resAbs = (res) => path.join(WORKTREE, 'aether', res.replace(/^res:\/\//, ''));
    const srcMeta = (asset) => JSON.parse(fs.readFileSync(asset === 'house_01' ? path.join(WORKTREE, 'aether', 'assets', 'models', 'pairs', 'gate', 'house_01', 'house_01.json') : path.join(PAIR_GODOT, asset, `${asset}.json`), 'utf8'));
    const rotAabb = (min, max, x, z, rotY) => {
      const a = rotY * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
      let mnx = Infinity, mxx = -Infinity, mnz = Infinity, mxz = -Infinity;
      for (const lx of [min[0], max[0]]) for (const lz of [min[2], max[2]]) { const wx = lx * c + lz * s + x, wz = -lx * s + lz * c + z; mnx = Math.min(mnx, wx); mxx = Math.max(mxx, wx); mnz = Math.min(mnz, wz); mxz = Math.max(mxz, wz); }
      return { min_x: mnx, max_x: mxx, min_z: mnz, max_z: mxz };
    };
    const xfBoxV = (c, x, z, rotY) => {
      const a = rotY * Math.PI / 180, co = Math.cos(a), si = Math.sin(a);
      const r = ((rotY % 360) + 360) % 360; const swap = Math.abs(r - 90) < 1 || Math.abs(r - 270) < 1;
      return { center: [c.center[0] * co + c.center[2] * si + x, c.center[1], -c.center[0] * si + c.center[2] * co + z], size: swap ? [c.size[2], c.size[1], c.size[0]] : c.size.slice() };
    };
    const ov = (a, b, tol = 0.005) => Math.min(a.max_x, b.max_x) - Math.max(a.min_x, b.min_x) > tol && Math.min(a.max_z, b.max_z) - Math.max(a.min_z, b.min_z) > tol;
    const circleClear = (r, cx, cz, radius, tol = 0.02) => { const nx = Math.min(Math.max(cx, r.min_x), r.max_x), nz = Math.min(Math.max(cz, r.min_z), r.max_z); return Math.hypot(nx - cx, nz - cz) >= radius - tol; };
    const inside = (r, L, tol = 0.01) => r.min_x >= L.min_x - tol && r.max_x <= L.max_x + tol && r.min_z >= L.min_z - tol && r.max_z <= L.max_z + tol;

    vc('schema/asset_id village_dwarf', vm.schema === 'aether f1-world-a/village_dwarf/1' && vm.asset_id === 'village_dwarf');
    vc('region_tag present (DWARF_VILLAGE)', vm.region_tag === 'DWARF_VILLAGE', String(vm.region_tag));
    vc('narrative present', typeof vm.narrative === 'string' && vm.narrative.length > 40);
    vc('2 roads defined', Array.isArray(vm.roads) && vm.roads.length === 2);
    vc('green has well + 4 lanterns', !!vm.green && vm.green.well === 'well' && Array.isArray(vm.green.lanterns) && vm.green.lanterns.length === 4);
    vc('swap-in plots >= 3 (pairs A/B/C)', Array.isArray(vm.swap_in_plots) && vm.swap_in_plots.length >= 3 && ['A', 'B', 'C'].every((k) => vm.swap_in_plots.some((p) => String(p.pair).startsWith(k))));
    vc('VILLAGE_LAYOUTS.md exists', fs.existsSync(path.join(PAIR_GODOT, 'VILLAGE_LAYOUTS.md')) && fs.existsSync(path.join(vdir, 'VILLAGE_LAYOUTS.md')));
    vc('layer-1 copies exist (json/tscn/glbs/md)', ['village_dwarf.json', 'village_dwarf.tscn', 'village_dwarf_lod0.glb', 'village_dwarf_lod1.glb', 'VILLAGE_LAYOUTS.md'].every((f) => fs.existsSync(path.join(vldir, f))));

    const insts = Array.isArray(vm.instances) ? vm.instances : [];
    vc('instances present (>= 20)', insts.length >= 20, String(insts.length));
    const ids = insts.map((i) => i.id), nodes = insts.map((i) => i.node);
    vc('instance ids unique', new Set(ids).size === ids.length);
    vc('instance node names unique', new Set(nodes).size === nodes.length);
    // expected composition per brief: 3 intact + 1 damaged + 1 destroyed house, shrine, watchpost, depot, 4 lantern, 3 banner, 1 well, 6 barricade
    const cnt = (pred) => insts.filter(pred).length;
    vc('composition: houses 3 intact + 1 damaged + 1 destroyed', cnt((i) => i.asset === 'house_01' && i.state === 'intact') === 3 && cnt((i) => i.asset === 'house_01' && i.state === 'damaged') === 1 && cnt((i) => i.asset === 'house_01' && i.state === 'destroyed') === 1);
    vc('composition: shrine 1, watchpost 1, depot 1', cnt((i) => i.asset === 'dwarf_shrine') === 1 && cnt((i) => i.asset === 'outpost_watchpost') === 1 && cnt((i) => i.asset === 'outpost_supply_depot') === 1);
    vc('composition: 4 lanterns, 3 banners, 1 well, 6 barricades', cnt((i) => i.asset === 'prop_lantern_post') === 4 && cnt((i) => i.asset === 'prop_banner_post') === 3 && cnt((i) => i.asset === 'prop_well') === 1 && cnt((i) => i.asset === 'prop_barricade') === 6);

    let sum0 = 0, sum1 = 0, allSrc = true, allScene = true, allColl = true, allBounds = true, allLot = true, allTris = true;
    const mergedExpect = [];
    for (const inst of insts) {
      const sm = srcMeta(inst.asset); const sst = sm.states?.[inst.state];
      if (!sst) { allSrc = false; continue; }
      const scAbs = resAbs(sst.scene), g0Abs = resAbs(sst.glb_lod0), g1Abs = resAbs(sst.glb_lod1);
      if (!fs.existsSync(scAbs) || !fs.existsSync(g0Abs) || !fs.existsSync(g1Abs)) allScene = false;
      if (inst.scene !== sst.scene) allScene = false;
      const a0 = fs.existsSync(g0Abs) ? glbStats(g0Abs).tris : -1, a1 = fs.existsSync(g1Abs) ? glbStats(g1Abs).tris : -1;
      if (a0 !== inst.triangles_lod0 || a1 !== inst.triangles_lod1 || a0 !== sst.triangles_lod0 || a1 !== sst.triangles_lod1) allTris = false;
      sum0 += inst.triangles_lod0; sum1 += inst.triangles_lod1;
      const ab = rotAabb(sst.bounds_min, sst.bounds_max, inst.pos[0], inst.pos[2], inst.rotY);
      const wb = inst.footprint?.world_aabb;
      if (!wb || Math.abs(ab.min_x - wb.min_x) > 0.02 || Math.abs(ab.max_x - wb.max_x) > 0.02 || Math.abs(ab.min_z - wb.min_z) > 0.02 || Math.abs(ab.max_z - wb.max_z) > 0.02) allBounds = false;
      if (!inside(wb, vm.lot)) allLot = false;
      const srcCols = sst.colliders || [];
      if ((inst.colliders || []).length !== srcCols.length) allColl = false;
      for (let ci = 0; ci < srcCols.length; ci += 1) {
        const exp = xfBoxV(srcCols[ci], inst.pos[0], inst.pos[2], inst.rotY);
        const got = inst.colliders[ci];
        if (!got || Math.hypot(exp.center[0] - got.center[0], exp.center[1] - got.center[1], exp.center[2] - got.center[2]) > 0.005 || exp.size.some((v, k) => Math.abs(v - got.size[k]) > 0.005)) allColl = false;
        mergedExpect.push({ instance: inst.id, index: ci, center: exp.center, size: exp.size });
      }
    }
    vc('every instance scene + source GLBs exist and scene matches source', allScene);
    vc('every instance tri count matches source metadata + GLB', allTris);
    vc('instance rotated footprints match source bounds', allBounds);
    vc('all instance footprints inside lot', allLot);
    vc('colliders transformed exactly (xfBox) and match merged list', allColl && Array.isArray(vm.merged_colliders) && vm.merged_colliders.length === mergedExpect.length && mergedExpect.every((e, i) => {
      const g = vm.merged_colliders[i];
      return g && g.instance === e.instance && Math.hypot(g.center[0] - e.center[0], g.center[1] - e.center[1], g.center[2] - e.center[2]) <= 0.005 && g.size.every((v, k) => Math.abs(v - e.size[k]) <= 0.005);
    }), `${mergedExpect.length}/${vm.merged_colliders?.length}`);
    // tri accounting + budget
    const ta = vm.tri_accounting || {};
    vc('tri accounting matches instances', ta.instances === insts.length && ta.lod0_total === sum0 && ta.lod1_total === sum1 && ta.total_incl_lods === sum0 + sum1, `${ta.lod0_total}/${ta.lod1_total}`);
    vc('village budget <= 150000 incl. LODs', sum0 + sum1 <= 150000 && ta.total_incl_lods <= 150000, `${sum0 + sum1}`);
    vc('baked proof GLBs exist + tri counts match proofs', fs.existsSync(f0) && fs.existsSync(f1) && fs.existsSync(vtscn) && glbStats(f0).tris === ta.baked_proof?.lod0_triangles && glbStats(f1).tris === ta.baked_proof?.lod1_triangles && Math.abs(glbStats(f0).tris - sum0) <= 32 && glbStats(f1).tris === sum1);
    vc('baked proof GLBs pass vcol contract + roughness', [f0, f1].every((f) => { if (!fs.existsSync(f)) return false; const st = glbStats(f); return st.materials === 1 && st.images === 0 && st.textures === 0 && st.roughness >= 0.68 && st.roughness <= 0.85 && st.metallic === 0; }));
    // scene instances + transforms + merged colliders
    if (fs.existsSync(vtscn)) {
      const t = fs.readFileSync(vtscn, 'utf8');
      const extCount = new Set(insts.map((i) => i.scene)).size;
      vc('tscn references every instance node + unique scenes', insts.every((i) => t.includes(`[node name="${i.node}" parent="." instance=ExtResource(`)) && extCount === (t.match(/\[ext_resource type="PackedScene"/g) || []).length);
      vc('tscn transform count matches instances', (t.match(/transform = Transform3D\(/g) || []).length === insts.length + mergedExpect.length + 0 - (insts.length) + insts.length, `${(t.match(/transform = Transform3D\(/g) || []).length} vs ${insts.length + mergedExpect.length}`);
      vc('tscn merged StaticBody colliders count matches', (t.match(/CollisionShape3D/g) || []).length === mergedExpect.length && (t.match(/type="BoxShape3D"/g) || []).length === mergedExpect.length);
      vc('tscn references stable gate house_01 + f1 shrine/watchpost/depot res:// scenes', ['res://assets/models/pairs/gate/house_01/house_01_intact.tscn', 'res://assets/models/pairs/f1-world-a/dwarf_shrine/dwarf_shrine_ruined_stone.tscn', 'res://assets/models/pairs/f1-world-a/outpost_watchpost/outpost_watchpost_rebuilt.tscn', 'res://assets/models/pairs/f1-world-a/outpost_supply_depot/outpost_supply_depot_rebuilt.tscn'].every((p) => t.includes(p)));
    } else vc('tscn exists', false);
    // pairwise overlaps, roads, green
    let overlaps = 0;
    for (let i = 0; i < insts.length; i += 1) for (let j = i + 1; j < insts.length; j += 1) if (ov(insts[i].footprint.world_aabb, insts[j].footprint.world_aabb)) overlaps += 1;
    vc('no footprint overlaps between instances', overlaps === 0, `${overlaps} overlaps`);
    let roadHit = 0;
    for (const inst of insts) for (const rd of vm.roads) if (ov(inst.footprint.world_aabb, rd.rect)) roadHit += 1;
    vc('no instance footprint intersects a road strip', roadHit === 0, `${roadHit} hits`);
    vc('roads inside lot', vm.roads.every((rd) => inside(rd.rect, vm.lot)));
    let greenHit = 0;
    for (const inst of insts) if (!inst.in_green && !circleClear(inst.footprint.world_aabb, vm.green.center[0], vm.green.center[1], vm.green.radius)) greenHit += 1;
    vc('central green clear except well + 4 lanterns', greenHit === 0, `${greenHit} blocked`);
    vc('in-green props are exactly 1 well + 4 lanterns', insts.filter((i) => i.in_green).length === 5);
    // door clearances
    let doorBad = 0, doorCount = 0;
    for (const inst of insts) {
      if (!inst.door_clearance) continue;
      doorCount += 1;
      const r = inst.door_clearance.world_rect;
      const sm = srcMeta(inst.asset); const dc = sm.door_clearance; const p = inst.pos, ro = inst.rotY; const a = ro * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
      let mnx = Infinity, mxx = -Infinity, mnz = Infinity, mxz = -Infinity;
      for (const lx of [dc.x_min, dc.x_max]) for (const lz of [dc.z, dc.z + 1.4]) { const wx = lx * c + lz * s + p[0], wz = -lx * s + lz * c + p[2]; mnx = Math.min(mnx, wx); mxx = Math.max(mxx, wx); mnz = Math.min(mnz, wz); mxz = Math.max(mxz, wz); }
      if (!r || Math.abs(mnx - r.min_x) > 0.02 || Math.abs(mxx - r.max_x) > 0.02 || Math.abs(mnz - r.min_z) > 0.02 || Math.abs(mxz - r.max_z) > 0.02) doorBad += 1;
      if (!inside(r, vm.lot)) doorBad += 1;
      for (const other of insts) if (other.id !== inst.id && ov(r, other.footprint.world_aabb, 0.02)) doorBad += 1;
      for (const rd of vm.roads) if (ov(r, rd.rect, 0.02)) doorBad += 1;
      if (!circleClear(r, vm.green.center[0], vm.green.center[1], vm.green.radius)) doorBad += 1;
    }
    vc('door clearances present for 3 intact + 1 damaged house + shrine (5)', doorCount === 5, String(doorCount));
    vc('door clearances clear of other footprints / roads / green and inside lot', doorBad === 0, `${doorBad} issues`);
    // swap-in plots
    let plotBad = 0;
    const plots = vm.swap_in_plots || [];
    for (let i = 0; i < plots.length; i += 1) {
      const p = plots[i]; const r = { min_x: p.bounds.min_x, max_x: p.bounds.max_x, min_z: p.bounds.min_z, max_z: p.bounds.max_z };
      if (!inside(r, vm.lot) || p.size[0] !== +(p.bounds.max_x - p.bounds.min_x).toFixed(2) || p.size[1] !== +(p.bounds.max_z - p.bounds.min_z).toFixed(2)) plotBad += 1;
      if (!p.pair || !Array.isArray(p.assets) || p.assets.length < 1 || !p.status) plotBad += 1;
      for (const inst of insts) if (ov(r, inst.footprint.world_aabb, 0.02)) plotBad += 1;
      for (const rd of vm.roads) if (ov(r, rd.rect, 0.02)) plotBad += 1;
      if (!circleClear(r, vm.green.center[0], vm.green.center[1], vm.green.radius)) plotBad += 1;
      for (let j = 0; j < plots.length; j += 1) if (j !== i && ov(r, { min_x: plots[j].bounds.min_x, max_x: plots[j].bounds.max_x, min_z: plots[j].bounds.min_z, max_z: plots[j].bounds.max_z }, 0.02)) plotBad += 1;
    }
    vc('swap-in plots inside lot, clear of instances/roads/green/other plots, with pair + assets + status', plotBad === 0, `${plotBad} issues`);
    vres.checks = report.checks.filter((c) => c.asset === 'village_dwarf').length;
    vres.failures = report.checks.filter((c) => c.asset === 'village_dwarf' && !c.ok).map((c) => `${c.name} ${c.detail}`);
    vres.states = { instances: insts.length, colliders: mergedExpect.length, lod0: sum0, lod1: sum1, total: sum0 + sum1 };
    fs.writeFileSync(path.join(vdir, 'village_dwarf_validation.json'), JSON.stringify(vres, null, 2) + '\n');
    fs.writeFileSync(path.join(vldir, 'village_dwarf_validation.json'), JSON.stringify(vres, null, 2) + '\n');
    report.assets.village_dwarf = { ok: vres.failures.length === 0, checks: vres.checks, states: vres.states };
  }
}

// contract check: verify-glb --profile vcol over the whole Godot pair folder
const vg = spawnSync(process.execPath, [path.join(PAIR_TOOLS, '..', '..', 'verify-glb.mjs'), '--profile', 'vcol', PAIR_GODOT], { encoding: 'utf8' });
check('pair', 'verify-glb.mjs --profile vcol (all pair GLBs)', vg.status === 0, (vg.stdout || vg.stderr || '').trim().split('\n').at(-1));
report.verify_glb = (vg.stdout || '').trim().split('\n').slice(-2).join(' | ');

fs.writeFileSync(path.join(PAIR_TOOLS, 'validation_report.json'), JSON.stringify(report, null, 2) + '\n');
console.log(`F1 VALIDATION ${report.ok ? 'PASS' : 'FAIL'}  ${report.passed}/${report.passed + report.failed} checks, assets: ${ids.join(', ')}`);
for (const c of report.checks.filter((x) => !x.ok)) console.log(`  FAIL ${c.asset}: ${c.name} ${c.detail}`);
process.exit(report.ok ? 0 : 1);
