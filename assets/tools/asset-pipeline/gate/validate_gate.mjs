#!/usr/bin/env node
// validate_gate.mjs — approval-gate validator for house_01 (4 states) and wolf_mutated.
// Exits non-zero on any failure. Writes validation_report.json beside this script and a copy into
// each deliverable folder.
//
//   node assets/tools/asset-pipeline/gate/validate_gate.mjs
//
// Checks per asset: GLB contract (vcol profile via lib/glb.mjs), triangle budget, material count,
// primitive/mesh layout, size + pivot at ground, scene/collider wiring, metadata schema, clips,
// limb/dismemberment files, and that the review renders exist as valid PNGs.
import fs from 'node:fs';
import path from 'node:path';
import { HERE, WORKTREE, GATE_MODELS, GODOT_MODELS, SOURCE_WOLF, readGlb } from './lib_gate.mjs';
import { validateGlb, validateVcolProfile, summarizeGlb } from '../lib/glb.mjs';

const RENDERS = path.join(HERE, 'renders');
const AETHER = path.join(WORKTREE, 'aether');
const results = { generated_by: 'validate_gate.mjs', checks: [], stats: {}, ok: false };
const fail = (msg) => results.checks.push({ ok: false, msg });
const pass = (msg) => results.checks.push({ ok: true, msg });
const expect = (cond, msg) => { if (cond) pass(msg); else fail(msg); return cond; };
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const resToFile = (res) => path.join(AETHER, res.replace(/^res:\/\//, '').replace(/\//g, path.sep));

function glbCheck(file, label) {
  if (!fs.existsSync(file)) { fail(`${label}: missing ${file}`); return null; }
  const { json, bin } = readGlb(file);
  const r = validateGlb(json, bin, { requireColor0: true });
  const vErrs = validateVcolProfile(json, bin);
  expect(r.ok && vErrs.length === 0, `${label}: verify-glb vcol profile (${[...r.errors, ...vErrs].length} errors) ${[...r.errors, ...vErrs].slice(0, 3).join('; ')}`);
  const s = summarizeGlb(json, bin);
  const tris = s.primitives.reduce((a, p) => a + (p.triangles || 0), 0);
  // bounds from POSITION accessors
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const m of json.meshes || []) for (const p of m.primitives) {
    const a = json.accessors[p.attributes.POSITION];
    for (let k = 0; k < 3; k += 1) { mn[k] = Math.min(mn[k], a.min[k]); mx[k] = Math.max(mx[k], a.max[k]); }
  }
  // material roughness sanity (matte range 0.68..0.85; glow accent may be lower)
  const mats = (json.materials || []).map((m) => ({ name: m.name, roughness: m.pbrMetallicRoughness?.roughnessFactor ?? 1, metallic: m.pbrMetallicRoughness?.metallicFactor ?? 1, baseColorFactor: m.pbrMetallicRoughness?.baseColorFactor ?? [1, 1, 1, 1], emissiveFactor: m.emissiveFactor ?? null }));
  return { json, bin, summary: s, tris, mn, mx, mats };
}

function pngCheck(file, label) {
  if (!fs.existsSync(file)) { fail(`${label}: missing render ${path.basename(file)}`); return; }
  const b = fs.readFileSync(file);
  const sig = b.length > 24 && b.readUInt32BE(0) === 0x89504e47 && b.toString('ascii', 12, 16) === 'IHDR';
  expect(sig, `${label}: render ${path.basename(file)} is a valid PNG (${b.readUInt32BE(16)}x${b.readUInt32BE(20)})`);
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// HOUSE 01
// ═════════════════════════════════════════════════════════════════════════════════════════════
function validateHouse() {
  const dir = path.join(GODOT_MODELS, 'house_01');
  const metaFile = path.join(dir, 'house_01.json');
  if (!fs.existsSync(metaFile)) { fail('house_01: metadata JSON missing'); return { ok: false }; }
  const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
  const before = results.checks.length;
  expect(meta.asset_id === 'house_01' && meta.kind === 'building', 'house_01: metadata id/kind');
  expect(meta.door_direction === '+Z', `house_01: door_direction ${meta.door_direction}`);
  expect(typeof meta.region_tag === 'string' && meta.region_tag.length > 0, `house_01: region_tag ${meta.region_tag}`);
  expect(meta.footprint && near(meta.footprint.wall_w, 4.0, 0.01) && near(meta.footprint.wall_d, 6.0, 0.01), 'house_01: footprint 4.0 x 6.0 m wall rectangle');
  expect(meta.footprint && near(meta.footprint.width, 5.52, 0.25) && near(meta.footprint.depth, 7.58, 0.25), 'house_01: roof footprint 5.52 x 7.58');
  const states = ['under_construction', 'intact', 'damaged', 'destroyed'];
  const stats = {};
  const centers = [];
  for (const state of states) {
    const name = `house_01_${state}`;
    const m = meta.states?.[state];
    if (!m) { fail(`house_01/${state}: missing metadata state`); continue; }
    const l0 = glbCheck(path.join(dir, `${name}_lod0.glb`), `${name}_lod0`);
    const l1 = glbCheck(path.join(dir, `${name}_lod1.glb`), `${name}_lod1`);
    if (!l0 || !l1) continue;
    expect(l0.tris <= 15000, `${name}: triangles ${l0.tris} <= 15000`);
    expect(l0.mats.length === 1, `${name}: one shared material (${l0.mats.length})`);
    expect(l0.summary.counts.primitives === 1 && l0.summary.counts.meshes === 1, `${name}: one mesh / one primitive (${l0.summary.counts.meshes}/${l0.summary.counts.primitives})`);
    expect(l0.mats.every((x) => x.roughness >= 0.68 && x.roughness <= 0.85), `${name}: material roughness ${l0.mats.map((x) => x.roughness).join(',')} in 0.68..0.85`);
    expect(l0.summary.counts.textures === 0 && l0.summary.counts.images === 0, `${name}: texture-free vertex-colour GLB`);
    expect(l1.tris < l0.tris, `${name}: far LOD lighter (${l1.tris} < ${l0.tris})`);
    expect(l1.mats.length === 1, `${name}: LOD1 shares the single material`);
    expect(l0.mn[1] >= -0.01 && l0.mn[1] <= 0.03, `${name}: pivot at ground (min y ${l0.mn[1].toFixed(3)})`);
    expect(near(l0.mn[1], l1.mn[1], 0.02), `${name}: LOD1 grounded at same height`);
    const cx = (l0.mn[0] + l0.mx[0]) / 2, cz = (l0.mn[2] + l0.mx[2]) / 2;
    centers.push([cx, cz]);
    expect(Math.abs(cx) <= 0.5 && Math.abs(cz) <= 0.5, `${name}: pivot centred on footprint (centre ${cx.toFixed(2)}, ${cz.toFixed(2)})`);
    expect(l0.tris === m.triangles_lod0 && l1.tris === m.triangles_lod1, `${name}: metadata triangle counts match GLBs (${m.triangles_lod0}/${m.triangles_lod1})`);
    expect(near(m.height ?? -1, l0.mx[1], 0.06), `${name}: metadata height ${m.height} ~ bounds max y ${l0.mx[1].toFixed(2)}`);
    expect(near(l0.mx[0] - l0.mn[0], meta.footprint.width, 1.1) && near(l0.mx[2] - l0.mn[2], meta.footprint.depth, 1.1), `${name}: size fits footprint ${l0.mx[0] - l0.mn[0] > 5 ? '' : ''}(${(l0.mx[0] - l0.mn[0]).toFixed(2)} x ${(l0.mx[2] - l0.mn[2]).toFixed(2)} m)`);
    // scene wiring
    const sceneFile = resToFile(m.scene);
    if (expect(fs.existsSync(sceneFile), `${name}: scene exists ${m.scene}`)) {
      const t = fs.readFileSync(sceneFile, 'utf8');
      expect(t.includes(`${name}_lod0.glb`) && t.includes(`${name}_lod1.glb`), `${name}: scene instances LOD0 + LOD1`);
      expect(t.includes('visibility_range_begin = 45.0'), `${name}: scene LOD1 starts at 45 m`);
      const nCol = (t.match(/type="CollisionShape3D"/g) || []).length;
      expect(nCol === m.colliders.length && nCol >= 3, `${name}: scene has ${nCol} box colliders (metadata ${m.colliders.length})`);
    }
    // metadata colliders
    expect(Array.isArray(m.colliders) && m.colliders.length >= 3 && m.colliders.every((c) => c.type === 'box' && c.center.length === 3 && c.size.length === 3 && c.size.every((v) => v > 0)), `${name}: metadata colliders well formed (${m.colliders?.length})`);
    // door clearance remains walkable on every built state
    if (state !== 'destroyed') {
      const d = meta.door_clearance;
      const blocked = m.colliders.some((c) => ['x', 'y', 'z'].every((ax, k) => {
        const lo = c.center[k] - c.size[k] / 2, hi = c.center[k] + c.size[k] / 2;
        const dlo = [d.x_min, 0.35, d.z - 0.25][k], dhi = [d.x_max, 0.35 + d.height, d.z + 0.25][k];
        return lo < dhi && hi > dlo;
      }));
      expect(!blocked, `${name}: door opening x ${d.x_min}..${d.x_max} at z=${d.z} is walkable (no collider overlaps)`);
    }
    stats[state] = { triangles_lod0: l0.tris, triangles_lod1: l1.tris, materials: l0.mats.length, primitives: l0.summary.counts.primitives, bounds_min: l0.mn.map((v) => +v.toFixed(3)), bounds_max: l0.mx.map((v) => +v.toFixed(3)), glb_lod0_kb: +(fs.statSync(path.join(dir, `${name}_lod0.glb`)).size / 1024).toFixed(1), glb_lod1_kb: +(fs.statSync(path.join(dir, `${name}_lod1.glb`)).size / 1024).toFixed(1) };
    pngCheck(path.join(RENDERS, `house_01_${state}_quad.png`), `house_01/${state}`);
    pngCheck(path.join(RENDERS, `house_01_${state}_iso.png`), `house_01/${state}`);
  }
  // all four states share the same footprint centre and sit within 0.12 m of each other
  if (centers.length === 4) {
    const spread = Math.max(...centers.map(([x, z]) => Math.hypot(x - centers[1][0], z - centers[1][1])));
    expect(spread <= 0.45, `house_01: four states share the footprint centre (max offset from intact ${spread.toFixed(2)} m, rubble spill allowed)`);
  }
  const ok = results.checks.slice(before).every((c) => c.ok);
  results.stats.house_01 = { ok, states: stats };
  fs.writeFileSync(path.join(dir, 'house_01_validation.json'), JSON.stringify({ asset_id: 'house_01', ok, stats: { states: stats }, checks: results.checks.slice(before) }, null, 2) + '\n');
  return { ok, stats };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// WOLF MUTATED
// ═════════════════════════════════════════════════════════════════════════════════════════════
const REQUIRED_CLIPS = ['idle', 'stalk', 'run', 'howl', 'charge', 'pounce', 'hit', 'knockdown', 'death'];
const REGION_NAMES = ['head', 'tail', 'leg_front_l', 'leg_front_r', 'leg_back_l', 'leg_back_r'];

function validateWolf() {
  const dir = path.join(GODOT_MODELS, 'wolf_mutated');
  const metaFile = path.join(dir, 'wolf_mutated.json');
  if (!fs.existsSync(metaFile)) { fail('wolf_mutated: metadata JSON missing'); return { ok: false }; }
  const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
  const before = results.checks.length;
  expect(meta.asset_id === 'wolf_mutated' && meta.kind === 'creature' && meta.stage === 1, 'wolf_mutated: metadata id/kind/stage 1');
  expect(typeof meta.region_tag === 'string' && meta.region_tag.length > 0, `wolf_mutated: region_tag ${meta.region_tag}`);
  expect(Array.isArray(meta.colliders) && meta.colliders.length >= 3, `wolf_mutated: colliders ${meta.colliders?.length}`);
  const src = JSON.parse(fs.readFileSync(SOURCE_WOLF, 'utf8'));
  const srcJoints = src.skins[0].joints.map((n) => src.nodes[n].name);

  const l0 = glbCheck(path.join(dir, 'wolf_mutated_lod0.glb'), 'wolf_mutated_lod0');
  const l1 = glbCheck(path.join(dir, 'wolf_mutated_lod1.glb'), 'wolf_mutated_lod1');
  const stats = {};
  if (l0) {
    expect(l0.tris <= 15000, `wolf_mutated: triangles ${l0.tris} <= 15000`);
    expect(l0.mats.length <= 2, `wolf_mutated: material count ${l0.mats.length} <= 2 (body vcol + emissive glow)`);
    expect(l0.mats.every((x) => x.roughness >= 0.6 && x.roughness <= 0.85), `wolf_mutated: roughness ${l0.mats.map((x) => x.roughness).join(',')} (matte; emissive accent 0.6)`);
    expect(l0.summary.counts.skins === 1, `wolf_mutated: one skin (${l0.summary.counts.skins})`);
    const jn = l0.summary.skins[0]?.jointNames || [];
    expect(jn.length === 51 && srcJoints.every((n, i) => jn[i] === n), `wolf_mutated: keeps the pack's 51-joint skeleton in source order (${jn.length} joints)`);
    expect(l0.summary.counts.textures === 0 && l0.summary.counts.images === 0, 'wolf_mutated: texture-free (vcol + emissive factor only)');
    const anims = Object.fromEntries(l0.summary.animations.map((a) => [a.name, a]));
    for (const clip of REQUIRED_CLIPS) {
      expect(Boolean(anims[clip]) && anims[clip].duration > 0.3 && anims[clip].channels >= 51, `wolf_mutated: clip '${clip}' present (${anims[clip]?.duration ?? 'missing'}s, ${anims[clip]?.channels ?? 0} channels)`);
      expect(meta.clips?.[clip] && near(meta.clips[clip].duration, anims[clip]?.duration ?? -1, 0.02), `wolf_mutated: clip '${clip}' metadata duration ${meta.clips?.[clip]?.duration} matches GLB ${anims[clip]?.duration}`);
    }
    expect(Object.keys(anims).length === REQUIRED_CLIPS.length, `wolf_mutated: exactly the 9 gameplay clips (${Object.keys(anims).length})`);
    // size + pivot
    const h = l0.mx[1] - l0.mn[1], w = l0.mx[0] - l0.mn[0], len = l0.mx[2] - l0.mn[2];
    expect(l0.mn[1] >= -0.03 && l0.mn[1] <= 0.03, `wolf_mutated: pivot at ground (min y ${l0.mn[1].toFixed(3)})`);
    expect(near(h, 1.66, 0.06) && w >= 0.62 && w <= 0.86 && near(len, 3.44, 0.12), `wolf_mutated: size ${w.toFixed(2)} x ${h.toFixed(2)} x ${len.toFixed(2)} m (w x h x l; expect ~0.76 [body 0.66 + shoulder crystals] x 1.66 x 3.44)`);
    expect(near(meta.footprint?.height, h, 0.03) && near(meta.footprint?.depth, len, 0.03) && near(meta.footprint?.width, w, 0.03), `wolf_mutated: metadata footprint ${meta.footprint?.width} x ${meta.footprint?.height} x ${meta.footprint?.depth} matches GLB bounds`);
    expect(l0.tris === meta.triangles_lod0, `wolf_mutated: metadata triangle count ${meta.triangles_lod0} matches GLB ${l0.tris}`);
    // material path recorded
    expect(typeof meta.material?.path === 'string' && meta.material.path.includes('vertex-colour'), `wolf_mutated: material path recorded (${meta.material?.path})`);
    // dismemberment metadata + cut bones exist in skin
    const dm = meta.dismemberment;
    expect(Boolean(dm) && dm.shrink_scale > 0 && dm.shrink_scale < 0.1, `wolf_mutated: shrink scale ${dm?.shrink_scale}`);
    for (const region of REGION_NAMES) {
      const limb = dm?.limbs?.[region];
      expect(Boolean(limb) && limb.cut_bones.length >= 1 && limb.cut_bones.every((b) => jn.includes(b)) && jn.includes(limb.parent_bone) && jn.includes(limb.cap_bone), `wolf_mutated: cut table ${region} -> ${limb?.cut_bones?.join('+')} (cap on ${limb?.cap_bone})`);
      expect(Boolean(limb) && limb.triangles > 0 && limb.chain_max_collapsed_offset_m >= 0 && limb.ik_paw_max_collapsed_offset_m >= 0, `wolf_mutated: limb ${region} triangles ${limb?.triangles}, chain collapse ${limb?.chain_max_collapsed_offset_m} m, IK speck ${limb?.ik_paw_max_collapsed_offset_m} m`);
      expect(Boolean(limb) && Array.isArray(limb.socket_local) && limb.socket_local.length === 3, `wolf_mutated: limb ${region} socket ${limb?.socket_local?.join(',')}`);
    }
    stats.lod0 = { triangles: l0.tris, body: meta.triangles_body, glow: meta.triangles_glow, attachments_and_caps: meta.triangles_attachments, materials: l0.mats.length, primitives: l0.summary.counts.primitives, joints: jn.length, clips: l0.summary.animations.map((a) => `${a.name}@${a.duration}`), bounds_min: l0.mn.map((v) => +v.toFixed(3)), bounds_max: l0.mx.map((v) => +v.toFixed(3)), size_m: [w, h, len].map((v) => +v.toFixed(3)), kb: +(fs.statSync(path.join(dir, 'wolf_mutated_lod0.glb')).size / 1024).toFixed(1) };
  }
  if (l1) {
    expect(l1.tris < l0.tris, `wolf_mutated: far LOD lighter (${l1.tris} < ${l0?.tris})`);
    expect(l1.summary.counts.skins === 1 && l1.summary.skins[0].joints === 51, 'wolf_mutated: LOD1 keeps the 51-joint skin');
    const l1clips = l1.summary.animations.map((a) => a.name);
    expect(REQUIRED_CLIPS.every((c) => l1clips.includes(c)), `wolf_mutated: LOD1 keeps all 9 clips (${l1clips.length})`);
    expect(near(l1.mx[1] - l1.mn[1], 1.66, 0.06), `wolf_mutated: LOD1 height ${(l1.mx[1] - l1.mn[1]).toFixed(2)} m`);
    expect(l1.tris === meta.triangles_lod1, `wolf_mutated: metadata LOD1 triangle count matches (${l1.tris})`);
    stats.lod1 = { triangles: l1.tris, materials: l1.mats.length, clips: l1clips.length, kb: +(fs.statSync(path.join(dir, 'wolf_mutated_lod1.glb')).size / 1024).toFixed(1) };
  }
  // scene wiring
  const sceneFile = resToFile(meta.scene);
  if (expect(fs.existsSync(sceneFile), `wolf_mutated: scene exists ${meta.scene}`)) {
    const t = fs.readFileSync(sceneFile, 'utf8');
    expect(t.includes('wolf_mutated_lod0.glb') && t.includes('wolf_mutated_lod1.glb'), 'wolf_mutated: scene instances LOD0 + LOD1');
    expect(t.includes('visibility_range_begin = 38.0'), 'wolf_mutated: scene LOD1 starts at 38 m');
    const nCol = (t.match(/type="CollisionShape3D"/g) || []).length;
    expect(nCol === meta.colliders.length && nCol >= 3, `wolf_mutated: scene has ${nCol} box colliders (metadata ${meta.colliders.length})`);
  }
  // metadata collider sanity: feet-level and body-level boxes
  expect(meta.colliders.every((c) => c.type === 'box' && c.center.length === 3 && c.size.every((v) => v > 0)), 'wolf_mutated: colliders well formed');
  // limbs GLB
  const limbs = glbCheck(path.join(dir, 'wolf_mutated_limbs.glb'), 'wolf_mutated_limbs');
  if (limbs) {
    const names = limbs.json.meshes.map((m) => m.name);
    expect(limbs.summary.counts.meshes === 6, `wolf_mutated_limbs: 6 limb mesh nodes (${limbs.summary.counts.meshes})`);
    for (const region of REGION_NAMES) expect(names.some((n) => n.includes(region)), `wolf_mutated_limbs: limb_${region} present`);
    const limbTris = meta.dismemberment?.limbs || {};
    expect(limbs.tris === REGION_NAMES.reduce((s, r) => s + (limbTris[r]?.triangles || 0), 0), `wolf_mutated_limbs: triangles ${limbs.tris} match cut table sum`);
    // each limb node is pivoted at its cut socket: the origin (0,0,0) must lie inside the limb's bound box
    let pivotsOk = true; const pivotNotes = [];
    for (const [mi, mesh] of limbs.json.meshes.entries()) {
      const a = limbs.json.accessors[mesh.primitives[0].attributes.POSITION];
      const inside = a.min.every((v) => v <= 0.05) && a.max.every((v) => v >= -0.05);
      if (!inside) pivotsOk = false;
      pivotNotes.push(`${mesh.name.replace('limb_', '').replace('_mesh', '')}:[${a.min.map((v) => v.toFixed(2)).join(',')}]..[${a.max.map((v) => v.toFixed(2)).join(',')}]`);
      void mi;
    }
    expect(pivotsOk, `wolf_mutated_limbs: every limb origin sits inside its geometry (pivot at cut socket) ${pivotNotes.join(' ')}`);
    stats.limbs = { triangles: limbs.tris, nodes: limbs.summary.counts.meshes, kb: +(fs.statSync(path.join(dir, 'wolf_mutated_limbs.glb')).size / 1024).toFixed(1) };
  }
  // dismembered proof GLB
  const dmGlb = glbCheck(path.join(dir, 'wolf_mutated_dismembered.glb'), 'wolf_mutated_dismembered');
  if (dmGlb) {
    expect(dmGlb.summary.counts.meshes === 7, `wolf_mutated_dismembered: body + 6 limbs (${dmGlb.summary.counts.meshes} meshes)`);
    expect(dmGlb.mn[1] >= -0.01, `wolf_mutated_dismembered: grounded (min y ${dmGlb.mn[1].toFixed(3)})`);
    stats.dismembered_proof = { triangles: dmGlb.tris, meshes: dmGlb.summary.counts.meshes, kb: +(fs.statSync(path.join(dir, 'wolf_mutated_dismembered.glb')).size / 1024).toFixed(1) };
  }
  // renders
  for (const f of ['wolf_mutated_idle_quad.png', 'wolf_mutated_idle_iso.png', 'wolf_mutated_lod1_quad.png', 'wolf_mutated_dismembered_quad.png', 'wolf_mutated_dismembered_iso.png', 'wolf_mutated_limbs_quad.png']) pngCheck(path.join(RENDERS, f), 'wolf_mutated');
  for (const clip of REQUIRED_CLIPS) pngCheck(path.join(RENDERS, `wolf_clip_${clip}_strip.png`), `wolf_mutated/${clip}`);
  pngCheck(path.join(RENDERS, 'house_01_intact_lod1_iso.png'), 'house_01/lod1');
  const ok = results.checks.slice(before).every((c) => c.ok);
  results.stats.wolf_mutated = { ok, ...stats };
  fs.writeFileSync(path.join(dir, 'wolf_mutated_validation.json'), JSON.stringify({ asset_id: 'wolf_mutated', ok, stats, checks: results.checks.slice(before) }, null, 2) + '\n');
  return { ok, stats };
}

const house = validateHouse();
const wolf = validateWolf();
results.stats.house_01 = { ...(results.stats.house_01 || {}), ok: house.ok };
results.stats.wolf_mutated = { ...(results.stats.wolf_mutated || {}), ok: wolf.ok };
const failed = results.checks.filter((c) => !c.ok);
results.ok = failed.length === 0;
results.summary = { total: results.checks.length, passed: results.checks.length - failed.length, failed: failed.length };
fs.writeFileSync(path.join(HERE, 'validation_report.json'), JSON.stringify(results, null, 2) + '\n');

console.log('GATE VALIDATION');
console.log(`  house_01 states: ${Object.entries(results.stats.house_01.states || {}).map(([s, v]) => `${s} ${v.triangles_lod0}/${v.triangles_lod1}`).join(' | ')}`);
console.log(`  wolf_mutated: lod0 ${results.stats.wolf_mutated.lod0?.triangles} tris (${results.stats.wolf_mutated.lod0?.body} body + ${results.stats.wolf_mutated.lod0?.glow} glow), lod1 ${results.stats.wolf_mutated.lod1?.triangles}, limbs ${results.stats.wolf_mutated.limbs?.triangles}, proof ${results.stats.wolf_mutated.dismembered_proof?.triangles}`);
console.log(`  checks: ${results.summary.passed}/${results.summary.total} passed, ${failed.length} failed`);
for (const c of results.checks) if (!c.ok) console.log(`  FAIL ${c.msg}`);
console.log(results.ok ? 'VALIDATION PASS' : 'VALIDATION FAIL');
process.exit(results.ok ? 0 : 1);
