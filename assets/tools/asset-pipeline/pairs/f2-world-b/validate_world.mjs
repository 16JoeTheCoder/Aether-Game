#!/usr/bin/env node
// validate_world.mjs — Pair F (World) Wave 1 part 2 validator. Exits non-zero on any failure.
//   node assets/tools/asset-pipeline/pairs/f2-world-b/validate_world.mjs
// Checks every 3D asset (GLB vcol contract, budgets, materials, roughness, bounds/pivot, LODs, scenes,
// colliders, metadata) and the 2D icon / boss-portrait deliverables. Writes validation_report.json in
// this tool folder + <asset_id>_validation.json into each Godot asset folder.
import fs from 'node:fs';
import path from 'node:path';
import { HERE, WORKTREE, GODOT_ROOT, L1_ROOT, RES_ROOT, readGlb } from './lib_world.mjs';
import { validateGlb, validateVcolProfile, summarizeGlb } from '../../lib/glb.mjs';

const results = { generated_by: 'validate_world.mjs', checks: [], assets: {}, ok: false };
const pass = (m) => results.checks.push({ ok: true, msg: m });
const fail = (m) => results.checks.push({ ok: false, msg: m });
const expect = (c, m) => { if (c) pass(m); else fail(m); return c; };
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const REGIONS = new Set(['SUNLIT_WILDS', 'BASALT_CANYONS', 'CRYSTAL_HIGHLANDS', 'ASH_RIFT', 'any', 'temperate_village', 'temperate', 'crystal']);
const BOSSES = new Set(['ASHEN_COLOSSUS', 'HIVE_LORD', 'RIFT_ARCHON']);

const ASSETS = [
  { id: 'lair_easy', kind: 'boss_lair', budget: 15000, need: ['difficulty_tag', 'region_tag', 'boss_slot', 'gate_direction', 'footprint', 'silhouette_note'], difficulty: 'easy', region: 'SUNLIT_WILDS', boss: 'HIVE_LORD', minColliders: 8 },
  { id: 'lair_hard', kind: 'boss_lair', budget: 30000, need: ['difficulty_tag', 'region_tag', 'boss_slot', 'gate_direction', 'footprint', 'silhouette_note'], difficulty: 'hard', region: 'BASALT_CANYONS', boss: 'ASHEN_COLOSSUS', minColliders: 12 },
  { id: 'lair_deadly', kind: 'boss_lair', budget: 60000, need: ['difficulty_tag', 'region_tag', 'boss_slot', 'gate_direction', 'footprint', 'silhouette_note'], difficulty: 'deadly', region: 'ASH_RIFT', boss: 'RIFT_ARCHON', minColliders: 12 },
  { id: 'lm_sunlit_wilds', kind: 'region_landmark', budget: 30000, need: ['region_tag', 'landmark_type', 'footprint', 'silhouette_note'], region: 'SUNLIT_WILDS', minHeight: 30, minColliders: 3 },
  { id: 'lm_basalt_canyons', kind: 'region_landmark', budget: 22000, need: ['region_tag', 'landmark_type', 'footprint', 'silhouette_note'], region: 'BASALT_CANYONS', minHeight: 30, minColliders: 3 },
  { id: 'lm_crystal_highlands', kind: 'region_landmark', budget: 16000, need: ['region_tag', 'landmark_type', 'footprint', 'silhouette_note'], region: 'CRYSTAL_HIGHLANDS', minHeight: 30, minColliders: 3 },
  { id: 'lm_ash_rift', kind: 'region_landmark', budget: 22000, need: ['region_tag', 'landmark_type', 'footprint', 'silhouette_note'], region: 'ASH_RIFT', minHeight: 36, minColliders: 3 },
  { id: 'waypoint_light_pillar', kind: 'waypoint_marker', budget: 9000, need: ['region_tag', 'landmark_type', 'footprint', 'beam', 'silhouette_note'], minHeight: 25, minColliders: 2 },
  { id: 'bridge_stone_arch', kind: 'bridge', budget: 20000, need: ['region_tag', 'bridge_type', 'walkable', 'footprint', 'crossing'], minColliders: 15 },
  { id: 'bridge_timber_rope', kind: 'bridge', budget: 14000, need: ['region_tag', 'bridge_type', 'walkable', 'footprint', 'crossing'], minColliders: 8 },
  { id: 'well', kind: 'prop', budget: 9000, need: ['region_tag', 'footprint', 'interact'], minColliders: 3 },
  // ── Wave 2 Pair F: static world objects, dwarf props & beast nests (single-state placeables) ──
  { id: 'rock_arch', kind: 'world_object', budget: 12000, need: ['region_tag', 'footprint', 'silhouette_note', 'placement_note', 'states', 'clearance'], region: 'SUNLIT_WILDS', minColliders: 4, maxColliders: 4, minTris: 4000, minHeight: 8.5, maxHeight: 10.5, pureVcol: true, archOpening: true },
  { id: 'giant_roots', kind: 'world_object', budget: 8000, need: ['region_tag', 'footprint', 'silhouette_note', 'placement_note', 'states'], region: 'SUNLIT_WILDS', minColliders: 3, maxColliders: 3, minTris: 3500, minHeight: 4.0, maxHeight: 5.5, pureVcol: true },
  { id: 'crystal_field', kind: 'world_object', budget: 5000, need: ['region_tag', 'footprint', 'silhouette_note', 'placement_note', 'states'], region: 'CRYSTAL_HIGHLANDS', minColliders: 2, maxColliders: 2, minTris: 2500, minHeight: 3.2, maxHeight: 5.0, glowFactor: [0.45, 0.86, 1.0] },
  { id: 'campsite', kind: 'world_object', budget: 6000, need: ['region_tag', 'footprint', 'silhouette_note', 'placement_note', 'states', 'interact'], region: 'any', minColliders: 3, maxColliders: 4, minTris: 3000, minHeight: 1.8, maxHeight: 3.2, glowFactor: [1.0, 0.62, 0.28] },
  { id: 'beast_nest', kind: 'world_object', budget: 4000, need: ['region_tag', 'footprint', 'silhouette_note', 'placement_note', 'states'], region: 'SUNLIT_WILDS', minColliders: 1, maxColliders: 1, minTris: 2000, minHeight: 0.6, maxHeight: 1.2, pureVcol: true },
  { id: 'bone_pile', kind: 'world_object', budget: 2500, need: ['region_tag', 'footprint', 'silhouette_note', 'placement_note', 'states'], region: 'BASALT_CANYONS', minColliders: 1, maxColliders: 1, minTris: 1200, minHeight: 1.0, maxHeight: 1.7, pureVcol: true },
  { id: 'dwarf_workbench', kind: 'prop', budget: 3500, need: ['region_tag', 'footprint', 'silhouette_note', 'placement_note', 'states', 'interact'], region: 'BASALT_CANYONS', minColliders: 2, maxColliders: 2, minTris: 1800, minHeight: 1.5, maxHeight: 2.2, glowFactor: [0.45, 0.86, 1.0] },
];

function glbInfo(file, label) {
  if (!fs.existsSync(file)) { fail(`${label}: missing ${file}`); return null; }
  const { json, bin } = readGlb(file);
  const r = validateGlb(json, bin, { requireColor0: true });
  const vErrs = validateVcolProfile(json, bin);
  expect(r.ok && vErrs.length === 0, `${label}: vcol GLB contract (${[...r.errors, ...vErrs].slice(0, 3).join('; ') || 'ok'})`);
  const s = summarizeGlb(json, bin);
  const tris = s.primitives.reduce((a, p) => a + (p.triangles || 0), 0);
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const m of json.meshes || []) for (const p of m.primitives) {
    const a = json.accessors[p.attributes.POSITION];
    for (let k = 0; k < 3; k += 1) { mn[k] = Math.min(mn[k], a.min[k]); mx[k] = Math.max(mx[k], a.max[k]); }
  }
  const mats = (json.materials || []).map((m) => ({ name: m.name, roughness: m.pbrMetallicRoughness?.roughnessFactor ?? 1, metallic: m.pbrMetallicRoughness?.metallicFactor ?? 1, baseColorFactor: m.pbrMetallicRoughness?.baseColorFactor ?? [1, 1, 1, 1], hasTexture: !!m.pbrMetallicRoughness?.baseColorTexture, emissive: m.emissiveFactor ?? null }));
  return { json, tris, mn, mx, mats, s };
}

for (const a of ASSETS) {
  const dir = path.join(GODOT_ROOT, a.id); const l1 = path.join(L1_ROOT, a.id);
  const begin = results.checks.length;
  const metaFile = path.join(dir, `${a.id}.json`);
  if (!fs.existsSync(metaFile)) { fail(`${a.id}: metadata JSON missing`); continue; }
  const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
  const l0 = glbInfo(path.join(dir, `${a.id}_lod0.glb`), `${a.id}_lod0`);
  const l1i = glbInfo(path.join(dir, `${a.id}_lod1.glb`), `${a.id}_lod1`);
  if (!l0 || !l1i) continue;
  expect(l0.tris <= a.budget, `${a.id}: LOD0 triangles ${l0.tris} <= budget ${a.budget}`);
  expect(l0.tris === meta.lod0_triangles, `${a.id}: metadata lod0_triangles ${meta.lod0_triangles} matches GLB ${l0.tris}`);
  expect(l1i.tris === meta.lod1_triangles, `${a.id}: metadata lod1_triangles ${meta.lod1_triangles} matches GLB ${l1i.tris}`);
  expect(l1i.tris < l0.tris && l1i.tris <= l0.tris * 0.75, `${a.id}: far LOD lighter (${l1i.tris} vs ${l0.tris}, <=75%)`);
  expect(l0.mats.length >= 1 && l0.mats.length <= 2, `${a.id}: material count ${l0.mats.length} (1 matte + optional 1 emissive)`);
  expect(l0.mats.every((m) => m.roughness >= 0.68 && m.roughness <= 0.85), `${a.id}: roughness in 0.68..0.85 (${l0.mats.map((m) => m.roughness).join(', ')})`);
  expect(l0.mats.every((m) => m.metallic === 0), `${a.id}: metallic 0 (matte)`);
  expect(l0.mats.every((m) => m.baseColorFactor.every((v) => Math.abs(v - 1) < 1e-4) && !m.hasTexture), `${a.id}: white base factor, untextured`);
  expect(l0.s.counts.textures === 0 && l0.s.counts.images === 0, `${a.id}: zero textures/images`);
  expect(l0.mn[1] >= -0.01 && l0.mn[1] <= 0.5, `${a.id}: pivot at ground plane (min y ${l0.mn[1].toFixed(3)})`);
  expect(l1i.mn[1] >= -0.01, `${a.id}: LOD1 on ground (min y ${l1i.mn[1].toFixed(3)})`);
  // footprint centred (x/z bounds straddle origin within 25% of size)
  const sx = l0.mx[0] - l0.mn[0], sz = l0.mx[2] - l0.mn[2];
  const cx = (l0.mx[0] + l0.mn[0]) / 2, cz = (l0.mx[2] + l0.mn[2]) / 2;
  expect(Math.abs(cx) <= sx * 0.25 + 0.6 && Math.abs(cz) <= sz * 0.25 + 0.6, `${a.id}: footprint centred on pivot (centre ${cx.toFixed(2)}, ${cz.toFixed(2)})`);
  // metadata
  expect(meta.asset_id === a.id && meta.kind === a.kind, `${a.id}: metadata id/kind (${meta.kind})`);
  for (const k of a.need) expect(meta[k] !== undefined && meta[k] !== null && meta[k] !== '', `${a.id}: metadata has '${k}'`);
  expect(meta.footprint && meta.footprint.width > 0 && meta.footprint.depth > 0, `${a.id}: footprint width/depth positive`);
  if (REGIONS.has(meta.region_tag) === false) fail(`${a.id}: unknown region_tag ${meta.region_tag}`); else pass(`${a.id}: region_tag ${meta.region_tag}`);
  if (a.region) expect(meta.region_tag === a.region, `${a.id}: region_tag is ${a.region} (got ${meta.region_tag})`);
  if (a.difficulty) expect(meta.difficulty_tag === a.difficulty, `${a.id}: difficulty_tag ${a.difficulty}`);
  if (a.boss) expect(meta.boss_slot === a.boss && BOSSES.has(meta.boss_slot), `${a.id}: boss_slot ${meta.boss_slot}`);
  if (a.minHeight) expect(l0.mx[1] >= a.minHeight, `${a.id}: height ${l0.mx[1].toFixed(1)} m >= ${a.minHeight} m (tall landmark)`);
  if (a.difficulty) { // lairs: silhouette height grows with difficulty tier
    const minH = { easy: 5, hard: 9, deadly: 18 }[a.difficulty];
    expect(l0.mx[1] >= minH, `${a.id}: lair height ${l0.mx[1].toFixed(1)} m >= ${minH} m for '${a.difficulty}' tier`);
  }
  expect(Array.isArray(meta.colliders) && meta.colliders.length >= a.minColliders, `${a.id}: colliders ${meta.colliders?.length} >= ${a.minColliders}`);
  expect(meta.colliders.every((c) => c.type === 'box' && c.size.every((v) => v > 0) && c.center.length === 3), `${a.id}: colliders are valid boxes`);
  // scene
  const tscnFile = path.join(dir, `${a.id}.tscn`);
  if (!fs.existsSync(tscnFile)) fail(`${a.id}: scene missing`); else {
    const t = fs.readFileSync(tscnFile, 'utf8');
    expect(t.includes(`${a.id}_lod0.glb`) && t.includes(`${a.id}_lod1.glb`), `${a.id}: scene instances LOD0 and LOD1`);
    expect(t.includes('visibility_range_begin'), `${a.id}: scene sets LOD1 visibility_range_begin`);
    const nShape = (t.match(/type="BoxShape3D"/g) || []).length;
    const nCol = (t.match(/type="CollisionShape3D"/g) || []).length;
    expect(nShape === meta.colliders.length && nCol === meta.colliders.length, `${a.id}: scene has ${meta.colliders.length} box colliders (${nShape} shapes / ${nCol} nodes)`);
    expect(t.includes(`path="${RES_ROOT}/${a.id}/${a.id}_lod0.glb"`), `${a.id}: scene res:// path is correct`);
  }
  for (const suffix of ['.glb', '.tscn', '.json']) expect(fs.existsSync(path.join(l1, `${a.id}${suffix}`)) || (suffix === '.glb' && fs.existsSync(path.join(l1, `${a.id}_lod0.glb`))), `${a.id}: layer-1 intermediate present (${a.id}${suffix})`);
  // asset-specific rules
  if (a.kind === 'bridge') {
    const deck = meta.colliders.filter((c) => c.label && c.label.startsWith('deck_'));
    expect(deck.length >= 8, `${a.id}: walkable deck colliders ${deck.length} >= 8`);
    const tops = deck.map((c) => c.center[1] + c.size[1] / 2);
    const maxStep = Math.max(...tops.map((t, i) => (i ? Math.abs(t - tops[i - 1]) : 0)));
    expect(maxStep <= 0.45, `${a.id}: max deck collider step ${maxStep.toFixed(3)} m <= 0.45 m player step-up`);
    expect(meta.walkable === true, `${a.id}: metadata walkable=true`);
  }
  if (a.id === 'lair_hard' || a.id === 'lair_deadly') {
    const deck = meta.colliders.filter((c) => c.label === 'gate_tower_l' || c.label === 'gate_pillar_l');
    expect(deck.length === 1, `${a.id}: gate tower/pillar collider present`);
  }
  // Wave 2 world objects: richness floor, collider caps, height band, glow / pure-vcol material policy
  if (a.minTris) expect(l0.tris >= a.minTris, `${a.id}: detailed geometry LOD0 ${l0.tris} >= ${a.minTris} tris`);
  if (a.maxColliders) expect(meta.colliders.length <= a.maxColliders, `${a.id}: colliders ${meta.colliders.length} <= ${a.maxColliders} (collider budget)`);
  if (a.maxHeight) expect(l0.mx[1] <= a.maxHeight, `${a.id}: height ${l0.mx[1].toFixed(2)} m <= ${a.maxHeight} m`);
  if (a.pureVcol) expect(l0.mats.length === 1 && l0.mats[0].name === 'world_vcol' && l0.mats[0].emissive === null, `${a.id}: pure vertex-colour (1 matte material, no emissive)`);
  if (a.glowFactor) {
    const gm = l0.mats.find((m) => m.name === 'world_glow');
    expect(gm && Array.isArray(gm.emissive) && gm.emissive.length === 3 && gm.emissive.every((v, i) => Math.abs(v - a.glowFactor[i]) < 0.02), `${a.id}: world_glow emissiveFactor matches ${JSON.stringify(a.glowFactor)} (${gm ? JSON.stringify(gm.emissive) : 'missing'})`);
    expect(Array.isArray(meta.glow_emissive_factor) && meta.glow_emissive_factor.every((v, i) => Math.abs(v - a.glowFactor[i]) < 0.02), `${a.id}: metadata glow_emissive_factor documented`);
  }
  if (a.archOpening) {
    const legs = meta.colliders.filter((c) => (c.label || '').startsWith('leg_'));
    expect(legs.length === 2, `${a.id}: 2 leg colliders present (${legs.length})`);
    const blocked = meta.colliders.some((c) => {
      const x0 = c.center[0] - c.size[0] / 2, x1 = c.center[0] + c.size[0] / 2;
      const y0 = c.center[1] - c.size[1] / 2, y1 = c.center[1] + c.size[1] / 2;
      return x1 > -2.4 && x0 < 2.4 && y1 > 0.3 && y0 < 3.2;
    });
    expect(!blocked, `${a.id}: walk-through opening clear (no collider invades |x| < 2.4 m up to 3.2 m high)`);
    expect(meta.clearance && meta.clearance.clear_half_width_m >= 2.4 && meta.clearance.clear_height_m >= 3.5, `${a.id}: clearance metadata documents the walk-through opening`);
  }
  if (a.kind === 'world_object' || a.id === 'dwarf_workbench') {
    expect(Array.isArray(meta.states) && meta.states.includes('intact'), `${a.id}: single-state metadata states=['intact']`);
  }
  const okCount = results.checks.slice(begin).filter((c) => c.ok).length; const total = results.checks.length - begin;
  results.assets[a.id] = { ok: okCount === total, checks_passed: okCount, checks_total: total, lod0_triangles: l0.tris, lod1_triangles: l1i.tris, budget: a.budget, height_m: +l0.mx[1].toFixed(2), colliders: meta.colliders.length, materials: l0.mats.map((m) => ({ name: m.name, roughness: m.roughness, emissive: m.emissive })) };
  fs.writeFileSync(path.join(dir, `${a.id}_validation.json`), JSON.stringify({ asset_id: a.id, ok: okCount === total, checks: results.checks.slice(begin) }, null, 2) + '\n');
}

// 2D deliverables
const iconDir = path.join(GODOT_ROOT, 'icons');
const iconManifestFile = path.join(iconDir, 'icons.json');
if (!fs.existsSync(iconManifestFile)) fail('icons.json missing'); else {
  const m = JSON.parse(fs.readFileSync(iconManifestFile, 'utf8'));
  const want = ['house', 'mine', 'church', 'lair', 'landmark', 'outpost'];
  for (const id of want) {
    const it = (m.icons || []).find((x) => x.id === id);
    if (!expect(!!it, `icon '${id}': manifest entry`)) continue;
    const f = path.join(iconDir, `${id}.svg`);
    if (!expect(fs.existsSync(f), `icon '${id}': file exists`)) continue;
    const s = fs.readFileSync(f, 'utf8');
    const hasSvg = s.trim().startsWith('<svg') && s.includes('viewBox="0 0 128 128"') && s.includes('</svg>');
    expect(hasSvg, `icon '${id}': valid 128x128 SVG`);
    expect(!/href\s*=\s*"http/.test(s) && !/<image/.test(s), `icon '${id}': self-contained (no external refs / raster)`);
    expect((s.match(/<svg/g) || []).length === 1 && (s.match(/<\/svg>/g) || []).length === 1, `icon '${id}': balanced svg tags`);
    expect(it.file === `${RES_ROOT}/icons/${id}.svg`, `icon '${id}': manifest res:// path`);
  }
  expect(m.icons.length === 6, `icons: 6 icons in manifest (${m.icons.length})`);
  results.icons = { ok: true, count: m.icons.length };
}
const porDir = path.join(GODOT_ROOT, 'boss_portraits');
const porManifest = path.join(porDir, 'boss_portraits.json');
if (!fs.existsSync(porManifest)) fail('boss_portraits.json missing'); else {
  const m = JSON.parse(fs.readFileSync(porManifest, 'utf8'));
  for (const id of ['ashen_colossus', 'hive_lord', 'rift_archon']) {
    const p = (m.portraits || []).find((x) => x.id === id);
    if (!expect(!!p, `portrait '${id}': manifest entry`)) continue;
    const svgF = path.join(porDir, `${id}.svg`); const pngF = path.join(porDir, `${id}.png`);
    if (expect(fs.existsSync(svgF), `portrait '${id}': SVG exists`)) {
      const s = fs.readFileSync(svgF, 'utf8');
      expect(s.includes('<svg') && s.includes('viewBox="0 0 512 512"') && s.includes('<text') && (s.match(/<\/svg>/g) || []).length === 1, `portrait '${id}': labelled 512 SVG card`);
      expect(s.includes(p.display_name.replace(/&/g, '&amp;')), `portrait '${id}': SVG shows display name '${p.display_name}'`);
    }
    if (expect(fs.existsSync(pngF), `portrait '${id}': PNG exists`)) {
      const b = fs.readFileSync(pngF);
      const w = b.length > 24 ? b.readUInt32BE(16) : 0, h = b.length > 24 ? b.readUInt32BE(20) : 0;
      expect(b.readUInt32BE(0) === 0x89504e47 && w === 512 && h === 512, `portrait '${id}': valid 512x512 PNG (${w}x${h})`);
      expect(b.length > 5000, `portrait '${id}': PNG non-trivial (${b.length} bytes)`);
    }
    expect(BOSSES.has(p.boss_id), `portrait '${id}': boss_id ${p.boss_id} is a game boss id`);
    expect(p.placeholder === true, `portrait '${id}': flagged placeholder in manifest`);
  }
  expect(m.portraits.length === 3, `boss_portraits: 3 cards (${m.portraits.length})`);
  results.boss_portraits = { ok: true, count: m.portraits.length };
}

const failed = results.checks.filter((c) => !c.ok);
results.ok = failed.length === 0;
results.summary = { checks: results.checks.length, passed: results.checks.length - failed.length, failed: failed.length };
fs.writeFileSync(path.join(HERE, 'validation_report.json'), JSON.stringify(results, null, 2) + '\n');
console.log(`F2-WORLD-B VALIDATION: ${results.ok ? 'PASS' : 'FAIL'}  (${results.summary.passed}/${results.summary.checks} checks)`);
for (const c of failed) console.log(`  FAIL  ${c.msg}`);
for (const [id, a] of Object.entries(results.assets)) console.log(`  ${a.ok ? 'ok  ' : 'FAIL'} ${id.padEnd(24)} LOD0 ${String(a.lod0_triangles).padStart(6)}/${String(a.budget).padEnd(6)} LOD1 ${String(a.lod1_triangles).padStart(5)}  h=${a.height_m} m  colliders ${a.colliders}  mats ${a.materials.length}`);
process.exit(results.ok ? 0 : 1);
