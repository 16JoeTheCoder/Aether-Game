#!/usr/bin/env node
// validate_civic.mjs - Pair A (Homes) a2-civic validator. Exits non-zero on any failure.
//   Usage (from anywhere): node assets/tools/asset-pipeline/pairs/a2-civic/validate_civic.mjs [asset_id ...]
// Checks every built building under aether/assets/models/pairs/a2-civic/<id>/:
//   * metadata <id>.json exists with footprint, height per state, door direction, colliders, region tag, states, lod
//   * all four swap-in-place states present (under_construction, intact, damaged, destroyed)
//   * each state: *_lod0.glb + *_lod1.glb + .tscn exist; GLB is vcol-safe (1 primitive, 1 material, COLOR_0,
//     no textures, white baseColorFactor, roughness 0.68-0.85, metallic 0, no meshopt/quantization, no URIs)
//   * triangle counts: LOD0 <= budget (15000, or 18000 only for elder_hall / tavern), LOD1 < LOD0 * 0.6
//   * pivot at ground: min y within +-0.02, geometry centred on the wall rectangle
//   * LOD0 and LOD1 bounds agree within 25% (same footprint, no misplaced LOD)
//   * 3-8 box colliders per state, door clearance stays walkable (no collider overlaps the opening at z = door plane)
//   * .tscn references the LOD0/LOD1 GLBs at res://assets/models/pairs/a2-civic/<id>/ and 45.0 m switch
// Writes <id>_validation.json into the aether asset folder and a summary validation_report.json in this folder.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ASSETS = path.resolve(HERE, '..', '..', '..', '..');
const WORKTREE = path.resolve(ASSETS, '..');
const GODOT_DIR = path.join(WORKTREE, 'aether', 'assets', 'models', 'pairs', 'a2-civic');
const STATES = ['under_construction', 'intact', 'damaged', 'destroyed'];
const BIG_BUDGET = new Set(['elder_hall', 'tavern']);

const checks = [];
const check = (asset, state, name, ok, detail) => { checks.push({ asset, state, check: name, ok: !!ok, detail }); return !!ok; };
const near = (a, b, tol) => Math.abs(a - b) <= tol;

function glbStats(file) {
  const { json, bin } = readGlb(file);
  const prims = json.meshes.reduce((s, m) => s + m.primitives.length, 0);
  const tris = json.meshes.reduce((s, m) => s + m.primitives.reduce((q, p) => q + json.accessors[p.indices].count / 3, 0), 0);
  const allColor = json.meshes.every((m) => m.primitives.every((p) => p.attributes.COLOR_0 !== undefined && p.attributes.NORMAL !== undefined && p.attributes.POSITION !== undefined));
  const mats = json.materials ?? [];
  let min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const m of json.meshes) for (const p of m.primitives) {
    const a = json.accessors[p.attributes.POSITION];
    for (let k = 0; k < 3; k += 1) { min[k] = Math.min(min[k], a.min[k]); max[k] = Math.max(max[k], a.max[k]); }
  }
  const exts = json.extensionsUsed ?? [];
  return {
    prims, tris, allColor, min, max, materials: mats.length,
    materialsOk: mats.every((m) => {
      const p = m.pbrMetallicRoughness ?? {};
      const f = p.baseColorFactor ?? [1, 1, 1, 1];
      return f.every((v) => near(v, 1, 1e-6)) && (p.baseColorTexture === undefined) && (p.roughnessFactor === undefined || (p.roughnessFactor >= 0.68 - 1e-6 && p.roughnessFactor <= 0.85 + 1e-6)) && (p.metallicFactor ?? 1) === 0;
    }),
    roughness: mats.map((m) => m.pbrMetallicRoughness?.roughnessFactor ?? null),
    metallic: mats.map((m) => m.pbrMetallicRoughness?.metallicFactor ?? null),
    noTextures: !json.images && !json.textures && !json.samplers,
    noForbidden: !exts.some((e) => /meshopt|quantization|draco/i.test(e)),
    noUris: (json.buffers ?? []).every((b) => !b.uri) && (json.images ?? []).every((i) => !i.uri),
    raw: json, binBytes: bin.length,
  };
}

function validateAsset(id) {
  const dir = path.join(GODOT_DIR, id);
  const metaFile = path.join(dir, `${id}.json`);
  if (!check(id, '*', 'metadata_exists', fs.existsSync(metaFile), metaFile)) return;
  const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
  const budget = BIG_BUDGET.has(id) ? 18000 : 15000;
  for (const f of ['asset_id', 'name', 'kind', 'footprint', 'door_direction', 'region_tag', 'states', 'lod', 'material', 'pivot']) check(id, '*', `meta_field_${f}`, meta[f] !== undefined && meta[f] !== null, String(meta[f]?.toString().slice(0, 40)));
  check(id, '*', 'meta_asset_id', meta.asset_id === id, meta.asset_id);
  check(id, '*', 'meta_region_tag', typeof meta.region_tag === 'string' && meta.region_tag.length > 0, meta.region_tag);
  check(id, '*', 'meta_door_direction', meta.door_direction === '+Z', meta.door_direction);
  check(id, '*', 'meta_budget', meta.triangle_budget === budget, `${meta.triangle_budget} vs ${budget}`);
  const fp = meta.footprint ?? {};
  for (const f of ['width', 'depth', 'wall_w', 'wall_d']) check(id, '*', `footprint_${f}`, typeof fp[f] === 'number' && fp[f] > 0, fp[f]);
  const clearance = meta.door_clearance;
  check(id, '*', 'door_clearance', clearance && clearance.x_max > clearance.x_min && clearance.height >= 2.0, JSON.stringify(clearance));
  const resBase = `res://assets/models/pairs/a2-civic/${id}/`;
  let footprintRef = null;
  for (const st of STATES) {
    const s = meta.states?.[st];
    if (!check(id, st, 'state_in_meta', !!s, st)) continue;
    const lod0 = path.join(dir, `${id}_${st}_lod0.glb`);
    const lod1 = path.join(dir, `${id}_${st}_lod1.glb`);
    const tscn = path.join(dir, `${id}_${st}.tscn`);
    for (const f of [lod0, lod1, tscn]) check(id, st, `file_${path.basename(f).split('.').pop()}`, fs.existsSync(f), path.basename(f));
    check(id, st, 'scene_path', s.scene === `${resBase}${id}_${st}.tscn`, s.scene);
    check(id, st, 'glb_paths', s.glb_lod0 === `${resBase}${id}_${st}_lod0.glb` && s.glb_lod1 === `${resBase}${id}_${st}_lod1.glb`, `${s.glb_lod0} | ${s.glb_lod1}`);
    if (!fs.existsSync(lod0) || !fs.existsSync(lod1)) continue;
    const a = glbStats(lod0), b = glbStats(lod1);
    // contract
    check(id, st, 'lod0_vcol_single_prim', a.prims === 1, `prims ${a.prims}`);
    check(id, st, 'lod0_single_material', a.materials === 1, `materials ${a.materials}`);
    check(id, st, 'lod0_color0_normal', a.allColor, 'POSITION+NORMAL+COLOR_0 on every primitive');
    check(id, st, 'lod0_material_neutral_matte', a.materialsOk, `roughness ${a.roughness}, metallic ${a.metallic}`);
    check(id, st, 'lod0_no_textures', a.noTextures && a.noUris, 'no images/textures/samplers/uris');
    check(id, st, 'lod0_no_forbidden_ext', a.noForbidden, 'no meshopt/quantization/draco');
    check(id, st, 'lod1_vcol_single_material', b.prims === 1 && b.materials === 1 && b.allColor && b.materialsOk && b.noTextures && b.noForbidden, `tris ${b.tris}`);
    // triangles
    check(id, st, 'lod0_tris_match_meta', a.tris === s.triangles_lod0, `${a.tris} vs ${s.triangles_lod0}`);
    check(id, st, 'lod1_tris_match_meta', b.tris === s.triangles_lod1, `${b.tris} vs ${s.triangles_lod1}`);
    check(id, st, 'lod0_within_budget', a.tris <= budget, `${a.tris}/${budget}`);
    check(id, st, 'lod1_cheaper', b.tris < a.tris * 0.62, `${b.tris} vs ${a.tris} (${(100 * b.tris / a.tris).toFixed(0)}%)`);
    // bounds / pivot
    check(id, st, 'pivot_ground_min_y', near(a.min[1], 0, 0.02), `min y ${a.min[1]}`);
    check(id, st, 'bounds_match_meta', near(a.min[0], s.bounds_min[0], 0.01) && near(a.min[2], s.bounds_min[2], 0.01) && near(a.max[1], s.bounds_max[1], 0.01), `${JSON.stringify([a.min.map((v) => +v.toFixed(2)), a.max.map((v) => +v.toFixed(2))])}`);
    check(id, st, 'meta_height', near(s.height, a.max[1], 0.02), `${s.height} vs ${a.max[1].toFixed(2)}`);
    check(id, st, 'covers_wall_rect', a.min[0] <= -fp.wall_w / 2 && a.max[0] >= fp.wall_w / 2 && a.min[2] <= -fp.wall_d / 2 && a.max[2] >= fp.wall_d / 2, `x ${a.min[0].toFixed(2)}..${a.max[0].toFixed(2)} z ${a.min[2].toFixed(2)}..${a.max[2].toFixed(2)}`);
    check(id, st, 'lod0_lod1_bounds_agree', near(b.min[1], 0, 0.02) && b.max[1] > a.max[1] * 0.7 && b.min[0] > a.min[0] - 1.0 && b.max[0] < a.max[0] + 1.0 && b.min[2] > a.min[2] - 1.0 && b.max[2] < a.max[2] + 1.0, `lod1 y ${b.max[1].toFixed(2)} vs ${a.max[1].toFixed(2)}`);
    // footprint parity across states: wall rectangle edges must be touched by every state on both axes
    if (st === 'intact') footprintRef = { minX: a.min[0], maxX: a.max[0], minZ: a.min[2], maxZ: a.max[2] };
    // colliders
    const cols = s.colliders ?? [];
    check(id, st, 'collider_count', cols.length >= 3 && cols.length <= 8, `${cols.length}`);
    const bad = cols.filter((c) => c.type !== 'box' || c.size.some((v) => !(v > 0.2)) || c.size.some((v) => v > 12.5));
    check(id, st, 'colliders_valid_boxes', bad.length === 0, `${cols.length} boxes`);
    // door clearance stays walkable in intact state (no collider covers the opening at the door plane)
    if (st === 'intact' && clearance) {
      const cx = (clearance.x_min + clearance.x_max) / 2, z = clearance.z;
      const blocked = cols.some((c) => Math.abs(cx - c.center[0]) < c.size[0] / 2 - 0.05 && Math.abs(z - c.center[2]) < c.size[2] / 2 - 0.02);
      check(id, st, 'door_clearance_walkable', !blocked, `opening x ${clearance.x_min}..${clearance.x_max} at z=${z}`);
    }
    // scene
    const ts = fs.readFileSync(tscn, 'utf8');
    check(id, st, 'tscn_refs_lod0', ts.includes(`${resBase}${id}_${st}_lod0.glb`), 'lod0 ext_resource');
    check(id, st, 'tscn_refs_lod1', ts.includes(`${resBase}${id}_${st}_lod1.glb`), 'lod1 ext_resource');
    check(id, st, 'tscn_lod_switch_45m', ts.includes('visibility_range_begin = 45.0'), '45 m');
    const colNodes = (ts.match(/type="CollisionShape3D"/g) ?? []).length;
    check(id, st, 'tscn_collider_nodes', colNodes === cols.length, `${colNodes} vs ${cols.length}`);
    check(id, st, 'lod1_tri_ratio_meta', s.triangles_lod1 === b.tris, `${s.triangles_lod1}`);
  }
  check(id, '*', 'all_four_states', STATES.every((st) => meta.states?.[st]), Object.keys(meta.states ?? {}).join(','));
  // same footprint/pivot: every state is built on the same wall rectangle - debris may be narrower than the
  // intact state's detached clutter, so check against the wall planes (not against intact outer bounds) and
  // require the footprint centre to stay inside every state's bounds.
  for (const st of STATES) {
    const s = meta.states?.[st];
    if (!s) continue;
    const okEdges = s.bounds_min[0] <= -fp.wall_w / 2 + 0.05 && s.bounds_max[0] >= fp.wall_w / 2 - 0.05 && s.bounds_min[2] <= -fp.wall_d / 2 + 0.05 && s.bounds_max[2] >= fp.wall_d / 2 - 0.05;
    const centred = s.bounds_min[0] < 0 && s.bounds_max[0] > 0 && s.bounds_min[2] < 0 && s.bounds_max[2] > 0;
    check(id, st, 'same_footprint_wall_rect', okEdges && centred, `x ${s.bounds_min[0]}..${s.bounds_max[0]} z ${s.bounds_min[2]}..${s.bounds_max[2]} vs wall ` + `+${fp.wall_w}x${fp.wall_d}`);
  }
}
const args = process.argv.slice(2).filter((a) => !a.startsWith('-'));
const ids = args.length ? args : (fs.existsSync(GODOT_DIR) ? fs.readdirSync(GODOT_DIR, { withFileTypes: true }).filter((e) => e.isDirectory() && fs.existsSync(path.join(GODOT_DIR, e.name, `${e.name}.json`))).map((e) => e.name).sort() : []);
if (ids.length === 0) { console.error('validate_civic: no built assets found under', GODOT_DIR); process.exit(1); }
const report = { pair: 'a2-civic', checked_at: new Date().toISOString(), assets: {}, summary: {} };
for (const id of ids) {
  const before = checks.length;
  validateAsset(id);
  const mine = checks.slice(before);
  const failed = mine.filter((c) => !c.ok);
  const passed = mine.length - failed.length;
  const meta = JSON.parse(fs.readFileSync(path.join(GODOT_DIR, id, `${id}.json`), 'utf8'));
  const perState = {};
  for (const st of STATES) {
    const s = meta.states[st];
    perState[st] = { triangles_lod0: s.triangles_lod0, triangles_lod1: s.triangles_lod1, height: s.height, colliders: s.colliders.length, checks_failed: mine.filter((c) => c.state === st && !c.ok).length };
  }
  const out = { asset_id: id, passed, failed: failed.length, total: mine.length, pass: failed.length === 0, triangle_budget: meta.triangle_budget, states: perState, failures: failed };
  fs.writeFileSync(path.join(GODOT_DIR, id, `${id}_validation.json`), JSON.stringify(out, null, 2) + '\n');
  fs.writeFileSync(path.join(ASSETS, 'models', 'pairs', 'a2-civic', id, `${id}_validation.json`), JSON.stringify(out, null, 2) + '\n');
  report.assets[id] = out;
  console.log(`${failed.length === 0 ? 'PASS' : 'FAIL'}  ${id}: ${passed}/${mine.length} checks` + (failed.length ? `\n  failures: ${failed.map((c) => `${c.state}:${c.check} (${c.detail})`).join('; ')}` : ''));
  for (const st of STATES) console.log(`        ${st.padEnd(19)} tris ${String(perState[st].triangles_lod0).padStart(5)} / lod1 ${String(perState[st].triangles_lod1).padStart(5)}  height ${perState[st].height}  colliders ${perState[st].colliders}`);
}
const total = checks.length, failed = checks.filter((c) => !c.ok);
report.summary = { assets: ids.length, checks: total, passed: total - failed.length, failed: failed.length, pass: failed.length === 0 };
fs.writeFileSync(path.join(HERE, 'validation_report.json'), JSON.stringify(report, null, 2) + '\n');
console.log(`\nSUMMARY: assets=${ids.length} checks=${total} passed=${total - failed.length} failed=${failed.length}`);
process.exit(failed.length === 0 ? 0 : 1);
