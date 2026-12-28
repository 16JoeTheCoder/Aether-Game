#!/usr/bin/env node
// build_village.mjs - Pair F1 (World): dwarf_village layout (scene + json + baked proof GLBs + VILLAGE_LAYOUTS.md).
// Places gate house_01 states + f1 shrine/outposts/props around a central well/lantern green; swaps in later per pair A/B/C plots.
import fs from 'node:fs';
import path from 'node:path';
import {
  PAIR_L1, PAIR_GODOT, WORKTREE, RES_BASE, W, ColourMesh, rng, P, xfPoint, xfBox, readVcolTriangles, countGlbTris, writeColourGlb, round3,
} from './lib_f1.mjs';

const ID = 'village_dwarf';
const REGION = 'DWARF_VILLAGE';
const GATE_META = path.join(WORKTREE, 'aether', 'assets', 'models', 'pairs', 'gate', 'house_01', 'house_01.json');
const resToAbs = (res) => path.join(WORKTREE, 'aether', res.replace(/^res:\/\//, ''));

const LOT = { min_x: -24, max_x: 24, min_z: -22, max_z: 22 };
const GREEN = { center: [0, 0], radius: 7.5 };
const ROADS = [
  { id: 'main_road', axis: 'z', center: 0, half_width: 2.8, from: [0, 7.8], to: [0, 22], gap_in_perimeter: '+Z', rect: { min_x: -2.8, max_x: 2.8, min_z: 7.8, max_z: 22 } },
  { id: 'west_road', axis: 'x', center: 0, half_width: 2.4, from: [-8.2, 0], to: [-24, 0], gap_in_perimeter: '-X', rect: { min_x: -24, max_x: -8.2, min_z: -2.4, max_z: 2.4 } },
];

// ── instance placements (all rotY multiples of 90 deg so transformed box colliders stay exact) ──
const PLACEMENTS = [
  // gate house_01 states (5)
  { id: 'house_west', node: 'HouseWest', asset: 'house_01', state: 'intact', x: -15.0, z: 6.2, rotY: 90, role: 'home' },
  { id: 'house_south', node: 'HouseSouth', asset: 'house_01', state: 'intact', x: 0.0, z: -15.0, rotY: 0, role: 'home' },
  { id: 'house_east', node: 'HouseEast', asset: 'house_01', state: 'intact', x: 15.0, z: 1.0, rotY: 270, role: 'home' },
  { id: 'house_sw_damaged', node: 'HouseSouthWestDamaged', asset: 'house_01', state: 'damaged', x: -14.2, z: -6.6, rotY: 90, role: 'home_damaged' },
  { id: 'house_ne_destroyed', node: 'HouseNorthEastDestroyed', asset: 'house_01', state: 'destroyed', x: 14.6, z: 11.4, rotY: 270, role: 'home_destroyed' },
  // f1 buildings (3)
  { id: 'shrine', node: 'DwarfShrine', asset: 'dwarf_shrine', state: 'ruined_stone', x: -7.2, z: 11.4, rotY: 180, role: 'shrine' },
  { id: 'watchpost', node: 'Watchpost', asset: 'outpost_watchpost', state: 'rebuilt', x: 7.2, z: 16.4, rotY: 180, role: 'watchpost' },
  { id: 'depot', node: 'SupplyDepot', asset: 'outpost_supply_depot', state: 'rebuilt', x: 7.6, z: -11.2, rotY: 0, role: 'depot' },
  // props (14)
  { id: 'lantern_green_nw', node: 'LanternGreenNW', asset: 'prop_lantern_post', state: 'default', x: -5.0, z: 5.0, rotY: 0, in_green: true, role: 'lantern' },
  { id: 'lantern_green_ne', node: 'LanternGreenNE', asset: 'prop_lantern_post', state: 'default', x: 5.0, z: 5.0, rotY: 180, in_green: true, role: 'lantern' },
  { id: 'lantern_green_se', node: 'LanternGreenSE', asset: 'prop_lantern_post', state: 'default', x: 5.0, z: -5.0, rotY: 180, in_green: true, role: 'lantern' },
  { id: 'lantern_green_sw', node: 'LanternGreenSW', asset: 'prop_lantern_post', state: 'default', x: -5.0, z: -5.0, rotY: 0, in_green: true, role: 'lantern' },
  { id: 'well', node: 'Well', asset: 'prop_well', state: 'default', x: 0.0, z: 0.0, rotY: 0, in_green: true, role: 'well' },
  { id: 'banner_road', node: 'BannerRoad', asset: 'prop_banner_post', state: 'default', x: -3.6, z: 16.0, rotY: 0, role: 'banner' },
  { id: 'banner_nw_corner', node: 'BannerNWCorner', asset: 'prop_banner_post', state: 'default', x: -20.8, z: 20.0, rotY: 0, role: 'banner' },
  { id: 'banner_se_corner', node: 'BannerSECorner', asset: 'prop_banner_post', state: 'default', x: 20.8, z: -20.0, rotY: 0, role: 'banner' },
  { id: 'barricade_n_east', node: 'BarricadeNEast', asset: 'prop_barricade', state: 'default', x: 4.4, z: 21.0, rotY: 0, role: 'barricade' },
  { id: 'barricade_n_west', node: 'BarricadeNWest', asset: 'prop_barricade', state: 'default', x: -4.4, z: 21.0, rotY: 0, role: 'barricade' },
  { id: 'barricade_w_north', node: 'BarricadeWNorth', asset: 'prop_barricade', state: 'default', x: -22.0, z: 4.6, rotY: 90, role: 'barricade' },
  { id: 'barricade_w_south', node: 'BarricadeWSouth', asset: 'prop_barricade', state: 'default', x: -22.0, z: -4.6, rotY: 90, role: 'barricade' },
  { id: 'barricade_s_west', node: 'BarricadeSWest', asset: 'prop_barricade', state: 'default', x: -8.0, z: -21.0, rotY: 0, role: 'barricade' },
  { id: 'barricade_s_east', node: 'BarricadeSEast', asset: 'prop_barricade', state: 'default', x: 8.0, z: -21.0, rotY: 0, role: 'barricade' },
];

const SWAP_PLOTS = [
  { id: 'plot_a_elder_hall_tavern_storehouse', pair: 'A (a1-homes + a2-civic)', center: [17.5, -12.5], size: [8.0, 7.0], bounds: { min_x: 13.5, max_x: 21.5, min_z: -16.0, max_z: -9.0 }, assets: ['elder_hall', 'tavern', 'storehouse'], status: 'reserved — swap-in later (wave 1 pair A)', note: 'south-east civic plot between the depot and east house; replaces the destroyed-home gap with a sheltered hall/tavern.' },
  { id: 'plot_b_forge_refinery', pair: 'B (b1-work-a + b2-work-b)', center: [20.8, 18.4], size: [5.2, 5.2], bounds: { min_x: 18.2, max_x: 23.4, min_z: 15.8, max_z: 21.0 }, assets: ['forge', 'refinery'], status: 'reserved — swap-in later (wave 1 pair B)', note: 'north-east corner behind the watchpost (downwind of homes) for the forge/refinery chimney cluster.' },
  { id: 'plot_c_chapel_walls', pair: 'C (c1-faith-a + c2-defence)', center: [-15.0, 18.8], size: [9.0, 6.0], bounds: { min_x: -19.5, max_x: -10.5, min_z: 15.8, max_z: 21.8 }, assets: ['chapel', 'wall_straight', 'wall_corner', 'gate_house'], status: 'reserved — swap-in later (wave 1 pair C)', note: 'north-west annex behind the shrine for the chapel/high walls; current shrine + ruined_church landmark anchor the parish corner.' },
];

function loadSource(asset, state) {
  const metaFile = asset === 'house_01' ? GATE_META : path.join(PAIR_GODOT, asset, `${asset}.json`);
  const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
  const st = meta.states[state];
  if (!st) throw new Error(`${asset}: missing state ${state}`);
  return { meta, st };
}
function rotAabb(min, max, px, pz, rotY) {
  let mnx = Infinity, mxx = -Infinity, mnz = Infinity, mxz = -Infinity;
  for (const x of [min[0], max[0]]) for (const z of [min[2], max[2]]) {
    const [wx, , wz] = xfPoint([x, 0, z], px, pz, rotY);
    mnx = Math.min(mnx, wx); mxx = Math.max(mxx, wx); mnz = Math.min(mnz, wz); mxz = Math.max(mxz, wz);
  }
  return { min_x: round3(mnx), max_x: round3(mxx), min_z: round3(mnz), max_z: round3(mxz) };
}
function rectFromDoor(dc, px, pz, rotY, depth = 1.4) {
  let mnx = Infinity, mxx = -Infinity, mnz = Infinity, mxz = -Infinity;
  for (const x of [dc.x_min, dc.x_max]) for (const z of [dc.z, dc.z + depth]) {
    const [wx, , wz] = xfPoint([x, 0, z], px, pz, rotY);
    mnx = Math.min(mnx, wx); mxx = Math.max(mxx, wx); mnz = Math.min(mnz, wz); mxz = Math.max(mxz, wz);
  }
  return { min_x: round3(mnx), max_x: round3(mxx), min_z: round3(mnz), max_z: round3(mxz) };
}
const dirVec = (rotY) => { const v = xfPoint([0, 0, 1], 0, 0, rotY); return `+${Math.abs(v[0]) > 0.5 ? (v[0] > 0 ? 'X' : '-X') : (v[2] > 0 ? 'Z' : '-Z')}`; };

async function main() {
  const rnd = rng(7101);
  const gdir = path.join(PAIR_GODOT, ID), ldir = path.join(PAIR_L1, ID);
  fs.mkdirSync(gdir, { recursive: true }); fs.mkdirSync(ldir, { recursive: true });
  const instances = [];
  const mergedColliders = [];
  let lod0Total = 0, lod1Total = 0;
  const byAsset = {};
  const bake0 = new ColourMesh(), bake1 = new ColourMesh();
  const sceneSet = new Map();

  for (const pl of PLACEMENTS) {
    if (Math.abs(pl.rotY % 90) !== 0) throw new Error(`${pl.id}: rotY ${pl.rotY} must be a multiple of 90 for AABB colliders`);
    const { meta, st } = loadSource(pl.asset, pl.state);
    const stateKey = `${pl.asset}:${pl.state}`;
    if (!sceneSet.has(stateKey)) sceneSet.set(stateKey, st.scene);
    const aabb = rotAabb(st.bounds_min, st.bounds_max, pl.x, pl.z, pl.rotY);
    const cols = (st.colliders || []).map((c) => {
      const t = xfBox({ center: c.center, size: c.size }, pl.x, pl.z, pl.rotY);
      return { type: 'box', center: t.center, size: t.size, source_center: c.center, source_size: c.size };
    });
    cols.forEach((c, i) => mergedColliders.push({ instance: pl.id, index: i, center: c.center, size: c.size }));
    const door = meta.door_clearance && pl.state !== 'destroyed' ? {
      local: meta.door_clearance,
      world_rect: rectFromDoor(meta.door_clearance, pl.x, pl.z, pl.rotY),
    } : null;
    instances.push({
      id: pl.id, node: pl.node, asset: pl.asset, state: pl.state, role: pl.role,
      scene: st.scene, glb_lod0: st.glb_lod0, glb_lod1: st.glb_lod1,
      pos: [pl.x, 0, pl.z], rotY: pl.rotY,
      facing: pl.rotY === 0 ? '+Z' : pl.rotY === 90 ? '+X' : pl.rotY === 180 ? '-Z' : '-X',
      door_direction: pl.asset === 'house_01' || pl.asset === 'dwarf_shrine' ? `${meta.door_direction || '+Z'} (local) -> ${dirVec(pl.rotY)} (world)` : (meta.facing || 'n/a'),
      footprint: { source_bounds_min: st.bounds_min, source_bounds_max: st.bounds_max, world_aabb: aabb },
      ...(door ? { door_clearance: door } : {}),
      triangles_lod0: st.triangles_lod0, triangles_lod1: st.triangles_lod1,
      colliders: cols,
      ...(pl.in_green ? { in_green: true } : {}),
    });
    lod0Total += st.triangles_lod0; lod1Total += st.triangles_lod1;
    if (!byAsset[pl.asset]) byAsset[pl.asset] = { count: 0, lod0: 0, lod1: 0 };
    byAsset[pl.asset].count += 1; byAsset[pl.asset].lod0 += st.triangles_lod0; byAsset[pl.asset].lod1 += st.triangles_lod1;
    // bake proof meshes (LOD0 + LOD1) by transforming every vertex with xfPoint
    for (const [mesh, res] of [[bake0, st.glb_lod0], [bake1, st.glb_lod1]]) {
      const abs = resToAbs(res);
      if (!fs.existsSync(abs)) throw new Error(`missing source GLB ${abs}`);
      for (const t of readVcolTriangles(abs)) {
        mesh.tri(xfPoint(t.p[0], pl.x, pl.z, pl.rotY), xfPoint(t.p[1], pl.x, pl.z, pl.rotY), xfPoint(t.p[2], pl.x, pl.z, pl.rotY), t.c);
      }
    }
  }
  // proof GLBs
  const proof0 = path.join(gdir, `${ID}_lod0.glb`), proof1 = path.join(gdir, `${ID}_lod1.glb`);
  writeColourGlb(proof0, 'VillageDwarfLod0', [{ name: 'village_dwarf_lod0', mesh: bake0 }], { roughness: 0.82, generator: 'aether f1-world-a build_village' });
  writeColourGlb(proof1, 'VillageDwarfLod1', [{ name: 'village_dwarf_lod1', mesh: bake1 }], { roughness: 0.82, generator: 'aether f1-world-a build_village LOD1' });
  fs.copyFileSync(proof0, path.join(ldir, `${ID}_lod0.glb`)); fs.copyFileSync(proof1, path.join(ldir, `${ID}_lod1.glb`));
  const baked0 = countGlbTris(proof0), baked1 = countGlbTris(proof1);

  // scene: one ext_resource per unique scene path, instance nodes with Transform3D + merged StaticBody3D box colliders
  const extEntries = [];
  const extIdByScene = new Map();
  for (const inst of instances) {
    if (!extIdByScene.has(inst.scene)) {
      const eid = `${extIdByScene.size + 1}_scene`;
      extIdByScene.set(inst.scene, eid);
      extEntries.push(`[ext_resource type="PackedScene" path="${inst.scene}" id="${eid}"]`);
    }
  }
  const fmt = (v) => { const r = +v.toFixed(5); return Object.is(r, -0) ? '0' : String(r); };
  const shapes = mergedColliders.map((c, i) => `[sub_resource type="BoxShape3D" id="BoxShape3D_${i}"]\nsize = Vector3(${c.size.map(fmt).join(', ')})\n`).join('\n');
  const nodes = instances.map((inst) => {
    const a = inst.rotY * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    const eid = extIdByScene.get(inst.scene);
    return `[node name="${inst.node}" parent="." instance=ExtResource("${eid}")]\ntransform = Transform3D(${fmt(c)}, 0, ${fmt(s)}, 0, 1, 0, ${fmt(-s)}, 0, ${fmt(c)}, ${fmt(inst.pos[0])}, 0, ${fmt(inst.pos[2])})\n`;
  }).join('\n');
  const colNodes = mergedColliders.map((c, i) => `[node name="Collider${i}_${c.instance}" type="CollisionShape3D" parent="StaticBody3D"]\ntransform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, ${c.center.map(fmt).join(', ')})\nshape = SubResource("BoxShape3D_${i}")\n`).join('\n');
  const loadSteps = extEntries.length + mergedColliders.length + 2;
  const tscn = `[gd_scene load_steps=${loadSteps} format=3]

${extEntries.join('\n')}

${shapes}
[node name="VillageDwarf" type="Node3D"]

${nodes}

[node name="StaticBody3D" type="StaticBody3D" parent="."]

${colNodes}`;
  fs.writeFileSync(path.join(gdir, `${ID}.tscn`), tscn);
  fs.copyFileSync(path.join(gdir, `${ID}.tscn`), path.join(ldir, `${ID}.tscn`));

  const triAccount = {
    instances: instances.length,
    lod0_total: lod0Total, lod1_total: lod1Total, total_incl_lods: lod0Total + lod1Total,
    budget_total_incl_lods: 150000, headroom: 150000 - (lod0Total + lod1Total),
    by_asset: byAsset,
    baked_proof: { lod0_triangles: baked0, lod1_triangles: baked1, total_incl_lods: baked0 + baked1 },
    note: 'Instance totals are the authoritative sum of source scene GLBs (validated against each source GLB). Baked proof GLBs are rebuilt through ColourMesh, which drops zero-area triangles (7 degenerate tris in outpost_supply_depot_rebuilt LOD0), so proof totals can be 1-7 tris below the instance sum.',
  };
  if (Math.abs(baked0 - lod0Total) > 32 || baked1 !== lod1Total) throw new Error(`baked tri mismatch ${baked0}/${baked1} vs ${lod0Total}/${lod1Total}`);
  if (triAccount.total_incl_lods > 150000) throw new Error(`village budget exceeded: ${triAccount.total_incl_lods} > 150000`);

  const meta = {
    schema: 'aether f1-world-a/village_dwarf/1', asset_id: ID, kind: 'village_layout',
    name: 'Dwarf village (SUNLIT_WILDS ring-0 site layout)',
    region_tag: REGION, biome_ring: 'SUNLIT_WILDS',
    region_note: 'DWARF_VILLAGE site tag; sits in the SUNLIT_WILDS ring (game_config.json world.biome_rings[0], 45-250 m).',
    units: 'metres, +Y up, +Z = main entrance (main road), ground plane X/Z',
    pivot: 'ground centre of the central green / well at (0, 0)',
    lot: { ...LOT, width: LOT.max_x - LOT.min_x, depth: LOT.max_z - LOT.min_z },
    narrative: 'Friendly, lived-in, scared dwarf village: five gate cottages ring the central well/lantern green (three intact, one damaged, one destroyed), shutters closed and lanterns lit; a timber watchpost guards the +Z entrance road, the supply depot and aether shrine sit on the inner ring, banners mark the plaza and corner posts, and a stake barricade chain rings the perimeter with open gaps at the +Z main road and the -X west road.',
    green: { ...GREEN, well: 'well', lanterns: ['lantern_green_nw', 'lantern_green_ne', 'lantern_green_se', 'lantern_green_sw'], note: 'central plaza around the well; four lit lantern posts face the well.' },
    roads: ROADS,
    perimeter: { barricades: PLACEMENTS.filter((p) => p.role === 'barricade').map((p) => p.id), gaps: [{ edge: '+Z', road: 'main_road', x_range: [-3.1, 3.1] }, { edge: '-X', road: 'west_road', z_range: [-3.3, 3.3] }] },
    instances,
    merged_colliders: mergedColliders,
    tri_accounting: triAccount,
    swap_in_plots: SWAP_PLOTS,
    proofs: { scene: `${RES_BASE}/${ID}/${ID}.tscn`, glb_lod0: `${RES_BASE}/${ID}/${ID}_lod0.glb`, glb_lod1: `${RES_BASE}/${ID}/${ID}_lod1.glb`, baked_triangles_lod0: baked0, baked_triangles_lod1: baked1 },
    source_meta: { gate_house_01: 'res://assets/models/pairs/gate/house_01/house_01.json', f1_shrine: `${RES_BASE}/dwarf_shrine/dwarf_shrine.json`, f1_watchpost: `${RES_BASE}/outpost_watchpost/outpost_watchpost.json`, f1_depot: `${RES_BASE}/outpost_supply_depot/outpost_supply_depot.json`, f1_props: [`${RES_BASE}/prop_lantern_post/prop_lantern_post.json`, `${RES_BASE}/prop_banner_post/prop_banner_post.json`, `${RES_BASE}/prop_well/prop_well.json`, `${RES_BASE}/prop_barricade/prop_barricade.json`] },
    note: 'Instances reference stable res:// .tscn scenes (gate house_01_checkpoint copies + f1 fleet); baked proof GLBs are for viewer/validation only. LOD1 switch stays per-instance (45 m, shrine 45 m, watchpost/depot 45 m).',
  };
  const txt = JSON.stringify(meta, null, 2) + '\n';
  fs.writeFileSync(path.join(gdir, `${ID}.json`), txt); fs.writeFileSync(path.join(ldir, `${ID}.json`), txt);
  fs.writeFileSync(path.join(gdir, 'VILLAGE_LAYOUTS.md'), VILLAGE_LAYOUTS_MD);
  fs.copyFileSync(path.join(gdir, 'VILLAGE_LAYOUTS.md'), path.join(ldir, 'VILLAGE_LAYOUTS.md'));
  fs.copyFileSync(path.join(gdir, 'VILLAGE_LAYOUTS.md'), path.join(PAIR_GODOT, 'VILLAGE_LAYOUTS.md'));
  fs.copyFileSync(path.join(gdir, 'VILLAGE_LAYOUTS.md'), path.join(PAIR_L1, 'VILLAGE_LAYOUTS.md'));
  console.log(`village_dwarf done: ${instances.length} instances, colliders ${mergedColliders.length}, LOD0 ${lod0Total} + LOD1 ${lod1Total} = ${triAccount.total_incl_lods} / 150000 (headroom ${triAccount.headroom}); baked ${baked0}/${baked1}`);
}

const VILLAGE_LAYOUTS_MD = `# VILLAGE_LAYOUTS — Wave 1 world/village layout plan

Owned by **f1-world-a** (\`build_village.mjs\`). The live scene is
\`aether/assets/models/pairs/f1-world-a/village_dwarf/village_dwarf.tscn\` with metadata
\`village_dwarf.json\`; baked proof meshes \`village_dwarf_lod0.glb\` / \`village_dwarf_lod1.glb\` exist for the
viewer/validator only. Instances reference each asset's **stable \`res://\` \`.tscn\` scene** (never copied).

## Region tag

Dwarf village = \`DWARF_VILLAGE\` site tag inside the **SUNLIT_WILDS** ring
(\`game_config.json → world.biome_rings[0]\`, radii 45–250 m). \`DWARF_VILLAGE\` is not a biome id.

## \`village_dwarf\` — placed now (Wave 1)

Lot 48 × 44 m, pivot ground centre of the green/well at (0, 0). Two road gates: **+Z main road** (x ±2.8,
z 7.8..22) and **-X west road** (z ±2.4, x -24..-8.2); the perimeter barricade chain has matching gaps.

| Role | Asset: state | Placed | Tri LOD0 + LOD1 |
| :--- | :--- | :--- | ---: |
| Homes (gate \`house_01\`) | intact ×3, damaged ×1, destroyed ×1 | west (-15, 6.2, rotY 90), south (0, -15, 0), east (15, 1, 270), south-west damaged (-14.2, -6.6, 90), north-east destroyed (14.6, 11.4, 270) | 3×19 691 + 22 707 + 12 052 |
| Shrine | \`dwarf_shrine : ruined_stone\` | inner ring NW (-7.2, 11.4, rotY 180, door -Z) | 14 857 + 3 141 |
| Watchpost | \`outpost_watchpost : rebuilt\` | +Z entrance east of the main road (7.2, 16.4, rotY 180, ladder -Z inward) | 8 948 + 1 022 |
| Depot | \`outpost_supply_depot : rebuilt\` | inner ring SE (7.6, -11.2, rotY 0, open front +Z to green) | 11 924 + 1 128 |
| Green | \`prop_well\` at (0,0) + 4 × \`prop_lantern_post\` at (±5, ±5) facing the well | lanterns lit, shutters closed | 2 300 + 524; 4×708 + 4×110 |
| Banners | 3 × \`prop_banner_post\` | plaza road (-3.6, 16, 0), NW corner (-20.8, 20, 0), SE corner (20.8, -20, 0) | 3×284 + 3×106 |
| Barricade chain | 6 × \`prop_barricade\` | N edge ±4.4 (gap x -3.1..3.1), W edge z ±4.6 (gap z -3.3..3.3), S edge x ±8 | 6×570 + 6×96 |

**Totals:** 22 instances, 60 merged box colliders, **146 114 tris incl. LOD0+LOD1** (budget 150 000, headroom
3 886). Tri totals are verified against each source GLB and the baked proof GLBs by \`validate_f1.mjs\`.

## Past / future pair buildings — how A–E plug in (8 layouts)

Pair assets grouped: **A** = a1-homes (6 house types) + a2-civic (elder_hall, tavern, healer_hut; storehouse
reserved); **B** = b1-work-a (forge, aether_mine) + b2-work-b (workshop, market_stalls, granary, refinery);
**C** = c1-faith-a (church, chapel, bell_tower) + c2-defence (watchtower, wall_straight, wall_corner,
gate_house, gate_leaf); **D** = d-creatures (creature/mutation spawns); **E** = e1-dwarves (villager/crowd
spawns). D/E contribute spawn markers + NPC/critter placement only, never footprints.

The game's 8 site layouts are the 4 biome-ring villages × 2 (village + border outpost). Each has one live
layout JSON in f1-world-a; unplaced rows are swap-in plots, not new assets.

| # | Layout id | Ring / site | Placed now (Wave 1) | Swap-in later (pairs A–E) |
| :- | :--- | :--- | :--- | :--- |
| 0 | \`village_dwarf\` (**live**) | SUNLIT_WILDS ring 0, 45–250 m | gate house_01 states ×5; f1 shrine, watchpost, depot, well, lantern ×4, banner ×3, barricade ×6 | **Plot A** (SE, 17.5/-12.5, 8×7): elder_hall / tavern / storehouse (a2). **Plot B** (NE, 20.8/18.4, 5.2×5.2): forge / refinery (b1/b2). **Plot C** (NW, -15/18.8, 9×6): chapel / wall_straight / wall_corner / gate_house (c1/c2). D: 2–3 critter dens at perimeter. E: 8–12 dwarf villagers around green. |
| 1 | \`village_wilds_hamlet\` | SUNLIT_WILDS ring 0, 90–240 m | f1 \`outpost_signal_post:rebuilt\` + \`prop_lantern_post\` ×3 + \`prop_banner_post\` ×2 + \`prop_barricade\` ×4 | a1-homes ×4 (intact/damaged mix); a2 healer_hut; b2 market_stalls ×2 + granary. D: wilds critters. E: 4–6 villagers. |
| 2 | \`village_canyon_camp\` | BASALT_CANYONS ring 1, 250–440 m | f1 \`outpost_supply_depot:rebuilt\` + \`outpost_signal_post:rebuilt\` + \`prop_barricade\` ×6 | b1 forge + aether_mine; b2 workshop; c2 wall_straight/corner chain + gate_house (canyon gate); a1-homes ×2 damaged. D: canyon beasts. E: 4–6 miners. |
| 3 | \`village_crystal_hold\` | CRYSTAL_HIGHLANDS ring 2, 440–610 m | f1 \`ruined_church\` landmark + \`dwarf_shrine\` + \`outpost_watchpost:rebuilt\` + well + lantern ×4 | c1 chapel + bell_tower; a2 elder_hall; a1-homes ×2; c2 wall segments. D: highland creatures. E: 4–6 highlanders. |
| 4 | \`village_ash_refuge\` | ASH_RIFT ring 3, 610–750 m | f1 \`ruined_church\` + \`outpost_watchpost:rebuilt\` + \`outpost_signal_post:rebuilt\` + barricade ×6 | c2 full wall/gate ring + watchtower; a2 elder_hall/tavern (shelter); b2 refinery; a1-homes ×2 destroyed/damaged. D: rift creatures. E: 4–6 refugees. |
| 5 | \`outpost_wilds_border\` | SUNLIT_WILDS / BASALT border | f1 3 outposts (watchpost/depot/signal, broken or rebuilt per raid state) + props | c2 watchtower + wall_straight ×4; b2 granary small; a1-homes ×1. D: border pack. E: 2–4 guards. |
| 6 | \`outpost_canyon_crossing\` | BASALT / CRYSTAL border | f1 3 outposts + \`prop_well\` + barricades ×4 | b2 market_stalls ×3 + workshop; c2 gate_house/gate_leaf + walls; a2 storehouse. D: pack beasts. E: 4 traders. |
| 7 | \`outpost_rift_picket\` | CRYSTAL / ASH border | f1 \`outpost_signal_post\` + \`outpost_watchpost\` + barricades ×6 + banner ×2 | c2 wall_straight ×6 + watchtower; c1 chapel (field shrine); b1 forge; a2 healer_hut. D: rift scouts. E: 2–4 pickets. |

### Placement rules used across all 8 layouts
- All instances rotate in 90° steps so \`xfBox\` transformed box colliders stay exact; every building door faces a
  plaza/road (door clearance rectangle kept free of other footprints, roads and the green — validator-enforced).
- Village budget ≤ **150 000** tris including LOD0+LOD1; each swap-in plot is reserved in the layout JSON
  (\`swap_in_plots\`) and checked to be inside the lot and clear of every placed footprint, road and other plot.
- Pair C church/defence buildings reference \`res://assets/models/pairs/pairs/<pair>/...tscn\` once their pairs land;
  plot sizes above fit the c1/c2 footprints without moving the f1 skeleton (green, roads, shrine, watchpost, depot).
`;

main().catch((e) => { console.error(e); process.exit(1); });
