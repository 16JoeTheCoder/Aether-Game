#!/usr/bin/env node
// build_houses.mjs — Pair A (Homes) Wave 1 builder for the six medieval houses (4 states each).
//
//   node assets/tools/asset-pipeline/pairs/a1-homes/build_houses.mjs                 # all six houses
//   node assets/tools/asset-pipeline/pairs/a1-homes/build_houses.mjs --house house_cottage_small
//   optional: --no-lod (skip gltfpack far LOD, fast look-dev)   --stats (per-state triangle table)
//
// Outputs per house:
//   assets/models/pairs/a1-homes/<id>/                  (layer-1 intermediates: lod0/lod1/raw/tscn/json)
//   aether/assets/models/pairs/a1-homes/<id>/           (Godot-ready: *.glb, *.tscn, <id>.json)
// Run `godot --headless --path aether --import` once after building to generate the .import sidecars.
import fs from 'node:fs';
import path from 'node:path';
import { RECIPES, RECIPE_BY_ID } from './recipes.mjs';
import { L1_ROOT, GODOT_ROOT, LOD1_BEGIN_M, TRI_BUDGET, buildState, writeColourGlb, gltfpack, readGlb } from './homes_lib.mjs';

export const STATES = ['under_construction', 'intact', 'damaged', 'destroyed'];
const ROOT_REL = 'res://assets/models/pairs/a1-homes';

function tscn(id, state, colliders) {
  const name = `${id}_${state}`;
  const rootName = `${id.split('_').map((s) => s[0].toUpperCase() + s.slice(1)).join('')}_${state.split('_').map((s) => s[0].toUpperCase() + s.slice(1)).join('')}`;
  const shapes = colliders.map((c, i) => `[sub_resource type="BoxShape3D" id="BoxShape3D_${i}"]\nsize = Vector3(${c.size.map((v) => +v.toFixed(3)).join(', ')})\n`).join('\n');
  const cols = colliders.map((c, i) => `[node name="Collider${i}" type="CollisionShape3D" parent="StaticBody3D"]\ntransform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, ${c.center.map((v) => +v.toFixed(3)).join(', ')})\nshape = SubResource("BoxShape3D_${i}")\n`).join('\n');
  return `[gd_scene load_steps=${colliders.length + 3} format=3]

[ext_resource type="PackedScene" path="${ROOT_REL}/${id}/${name}_lod0.glb" id="1_lod0"]
[ext_resource type="PackedScene" path="${ROOT_REL}/${id}/${name}_lod1.glb" id="2_lod1"]

${shapes}
[node name="${rootName}" type="Node3D"]

[node name="LOD0" parent="." instance=ExtResource("1_lod0")]

[node name="LOD1" parent="." instance=ExtResource("2_lod1")]
visibility_range_begin = ${LOD1_BEGIN_M.toFixed(1)}

[node name="StaticBody3D" type="StaticBody3D" parent="."]

${cols}`;
}

function glbTris(file) {
  const j = readGlb(file).json;
  return j.meshes.reduce((s, m) => s + m.primitives.reduce((q, p) => q + j.accessors[p.indices].count / 3, 0), 0);
}

export function buildHouse(spec, { noLod = false, quiet = false } = {}) {
  const outL1 = path.join(L1_ROOT, spec.id);
  const outGodot = path.join(GODOT_ROOT, spec.id);
  fs.mkdirSync(outL1, { recursive: true });
  fs.mkdirSync(outGodot, { recursive: true });
  const b0 = spec.blocks[0];
  const door0 = b0.doors[0];
  const doorX = -b0.halfW + 1 + 2 * door0.bay;
  const doorHalf = door0.type === 'double' ? 0.62 : 0.58;
  const meta = {
    asset_id: spec.id,
    name: spec.name,
    kind: 'building',
    style: spec.id.replace(/^house_/, ''),
    description: spec.description,
    source_pack: 'Medieval Village MegaKit (Quaternius, CC0) + procedural trim/clutter',
    units: 'metres, +Y up, +Z = door side',
    pivot: 'ground centre of the main block wall rectangle',
    door_direction: '+Z',
    region_tag: spec.region_tag,
    material: 'one shared white PBR vertex-colour material (roughness 0.8, metallic 0)',
    door_clearance: { x_min: +(doorX - doorHalf).toFixed(3), x_max: +(doorX + doorHalf).toFixed(3), z: b0.halfD, height: 2.3, note: `main door opening on the +Z face, centre x=${doorX.toFixed(2)}` },
    extra_doors: (spec.blocks.flatMap((b, bi) => (b.doors || []).map((d) => ({ block: bi, x: +((b.offset?.[0] ?? 0) - b.halfW + 1 + 2 * d.bay).toFixed(3), z: +((b.offset?.[1] ?? 0) + b.halfD).toFixed(3), width: d.type === 'double' ? 1.24 : 1.16, type: d.type })))).slice(1),
    blocks: spec.blocks.map((b) => ({ halfW: b.halfW, halfD: b.halfD, offset: b.offset || [0, 0], storeys: b.levels.length, roof: b.roof.name, gable: b.gable })),
    footprint: null,
    lod: { far_lod: 'authored LOD1 (plain boxes, dropped detail, heavy kit parts swapped) packed with gltfpack -noq -kn -km -si 1.0', begin_distance_m: LOD1_BEGIN_M },
    states: {},
  };
  const report = [];
  for (const state of STATES) {
    const built = buildState(spec, state);
    const b = built.bounds;
    const name = `${spec.id}_${state}`;
    if (built.tris > TRI_BUDGET) {
      const err = new Error(`${name}: ${built.tris} triangles exceeds the ${TRI_BUDGET} budget`);
      err.code = 'BUDGET';
      throw err;
    }
    if (b.min[1] < -0.02) throw new Error(`${name}: geometry below ground (min y ${b.min[1].toFixed(3)})`);
    const lod0 = path.join(outGodot, `${name}_lod0.glb`);
    const lod1 = path.join(outGodot, `${name}_lod1.glb`);
    writeColourGlb(lod0, name, [{ name, mesh: built.mesh }], { roughness: 0.8, generator: 'aether a1-homes build_houses' });
    // sanity: read back LOD0 GLB and count triangles / material count
    const j0 = readGlb(lod0).json;
    const tris0 = j0.meshes.reduce((s, m) => s + m.primitives.reduce((q, p) => q + j0.accessors[p.indices].count / 3, 0), 0);
    if (tris0 !== built.tris) throw new Error(`${name}: GLB triangle count ${tris0} != mesh ${built.tris}`);
    if ((j0.materials || []).length !== 1) throw new Error(`${name}: expected 1 material, got ${(j0.materials || []).length}`);
    fs.copyFileSync(lod0, path.join(outL1, `${name}_lod0.glb`));
    let tris1 = null;
    if (!noLod) {
      const low = buildState(spec, state, { lod1: true });
      const raw1 = path.join(outL1, `${name}_lod1_raw.glb`);
      writeColourGlb(raw1, name, [{ name, mesh: low.mesh }], { roughness: 0.8, generator: 'aether a1-homes build_houses LOD1' });
      gltfpack(raw1, lod1, 1.0);
      fs.copyFileSync(lod1, path.join(outL1, `${name}_lod1.glb`));
      tris1 = glbTris(lod1);
      if (tris1 >= tris0) throw new Error(`${name}: LOD1 (${tris1}) is not lighter than LOD0 (${tris0})`);
    }
    fs.writeFileSync(path.join(outGodot, `${name}.tscn`), tscn(spec.id, state, built.colliders));
    fs.copyFileSync(path.join(outGodot, `${name}.tscn`), path.join(outL1, `${name}.tscn`));
    const size = b.size.map((v) => +v.toFixed(2));
    meta.states[state] = {
      scene: `${ROOT_REL}/${spec.id}/${name}.tscn`,
      glb_lod0: `${ROOT_REL}/${spec.id}/${name}_lod0.glb`,
      glb_lod1: tris1 === null ? null : `${ROOT_REL}/${spec.id}/${name}_lod1.glb`,
      lod1_begin_distance_m: LOD1_BEGIN_M,
      triangles_lod0: tris0,
      triangles_lod1: tris1,
      bounds_min: b.min.map((v) => +v.toFixed(3)),
      bounds_max: b.max.map((v) => +v.toFixed(3)),
      size,
      height: +b.max[1].toFixed(2),
      colliders: built.colliders.map((c) => ({ type: 'box', center: c.center.map((v) => +(+v).toFixed(3)), size: c.size.map((v) => +(+v).toFixed(3)) })),
    };
    report.push({ state, tris0, tris1, bounds: [b.min.map((v) => +v.toFixed(2)), b.max.map((v) => +v.toFixed(2))] });
    if (!quiet && state === 'intact') {
      meta.footprint = { width: size[0], depth: size[2], wall_w: +(2 * b0.halfW).toFixed(2), wall_d: +(2 * b0.halfD).toFixed(2), note: 'width/depth from intact bounds incl. roof overhang and clutter; wall_w/wall_d = main block wall centre planes' };
    }
  }
  const metaText = JSON.stringify(meta, null, 2) + '\n';
  fs.writeFileSync(path.join(outGodot, `${spec.id}.json`), metaText);
  fs.writeFileSync(path.join(outL1, `${spec.id}.json`), metaText);
  if (!quiet) {
    console.log(`${spec.id} (${spec.name}):`);
    for (const r of report) console.log(`  ${r.state.padEnd(19)} tris ${String(r.tris0).padStart(5)} / ${String(TRI_BUDGET)}  lod1 ${String(r.tris1 ?? '-').padStart(4)}  bounds ${JSON.stringify(r.bounds)}`);
  }
  return { spec, report, meta };
}

function main() {
  const argv = process.argv.slice(2);
  const noLod = argv.includes('--no-lod');
  const quiet = argv.includes('--quiet');
  const ids = [];
  for (let i = 0; i < argv.length; i += 1) if (argv[i] === '--house') ids.push(argv[i + 1]);
  const specs = ids.length ? ids.map((id) => { if (!RECIPE_BY_ID[id]) throw new Error(`unknown house '${id}' (have: ${Object.keys(RECIPE_BY_ID).join(', ')})`); return RECIPE_BY_ID[id]; }) : RECIPES;
  let failed = 0;
  for (const spec of specs) {
    try { buildHouse(spec, { noLod, quiet }); } catch (err) { failed += 1; console.error(`FAIL ${spec.id}: ${err.message}`); }
  }
  if (failed) process.exit(1);
}

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('build_houses.mjs')) main();
