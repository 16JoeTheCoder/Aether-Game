#!/usr/bin/env node
// validate_creatures.mjs — numeric validator for Wave-1 worker D (Creatures):
// bull / stag / fox / husky, stages s1..s3 (12 assets). Exit non-zero on any failure.
//
//   node assets/tools/asset-pipeline/pairs/d-creatures/validate_creatures.mjs [--species bull,stag,...
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readGlb } from '../../gate/lib_gate.mjs';
import { validateGlb, validateVcolProfile, summarizeGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WORKTREE = path.resolve(HERE, '..', '..', '..', '..', '..');
const ASSETS = path.join(WORKTREE, 'assets');
const SRC_DIR = path.join(ASSETS, 'fresh untouched assets', 'ultimate animal pack');
const GODOT_ROOT = path.join(WORKTREE, 'aether', 'assets', 'models', 'pairs', 'd-creatures');
const ONLY = (process.argv.includes('--species') ? process.argv[process.argv.indexOf('--species') + 1] : 'bull,stag,fox,husky').split(',');
const SRC_FILE = { bull: 'Bull.gltf', stag: 'Stag.gltf', fox: 'Fox.gltf', husky: 'Husky.gltf' };
const REQUIRED = ['idle', 'stalk', 'run', 'howl', 'charge', 'pounce', 'hit', 'knockdown', 'death'];
const REGIONS = ['head', 'tail', 'leg_front_l', 'leg_front_r', 'leg_back_l', 'leg_back_r'];
const checks = [];
const fail = (m) => checks.push({ ok: false, m });
const pass = (m) => checks.push({ ok: true, m });
const expect = (cond, m) => { if (cond) pass(m); else fail(m); return cond; };
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const resToFile = (res) => path.join(WORKTREE, 'aether', res.replace(/^res:\/\//, '').replace(/\//g, path.sep));

function glbCheck(file, label) {
  if (!fs.existsSync(file)) { fail(`${label}: missing ${path.basename(file)}`); return null; }
  const { json, bin } = readGlb(file);
  const r = validateGlb(json, bin, { requireColor0: true });
  const vErrs = validateVcolProfile(json, bin);
  expect(r.ok && vErrs.length === 0, `${label}: verify-glb vcol (${[...r.errors, ...vErrs].length} errors) ${[...r.errors, ...vErrs].slice(0, 2).join('; ')}`);
  const s = summarizeGlb(json, bin);
  const tris = s.primitives.reduce((a, p) => a + (p.triangles || 0), 0);
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const m of json.meshes || []) for (const p of m.primitives) { const a = json.accessors[p.attributes.POSITION]; for (let k = 0; k < 3; k += 1) { mn[k] = Math.min(mn[k], a.min[k]); mx[k] = Math.max(mx[k], a.max[k]); } }
  return { json, bin, s, tris, mn, mx, mats: (json.materials || []).map((m) => ({ name: m.name, rough: m.pbrMetallicRoughness?.roughnessFactor ?? 1 })) };
}

const report = { generated_by: 'validate_creatures.mjs', assets: {}, checks: [], ok: false };
for (const sp of ONLY) {
  const src = JSON.parse(fs.readFileSync(path.join(SRC_DIR, SRC_FILE[sp]), 'utf8'));
  const srcJoints = src.skins[0].joints.map((n) => src.nodes[n].name);
  const heights = [];
  for (const stage of [1, 2, 3]) {
    const id = `${sp}_mutated_s${stage}`;
    const dir = path.join(GODOT_ROOT, id);
    const before = checks.length;
    const metaFile = path.join(dir, `${id}.json`);
    if (!fs.existsSync(metaFile)) { fail(`${id}: metadata missing`); continue; }
    const meta = JSON.parse(fs.readFileSync(metaFile, 'utf8'));
    expect(meta.asset_id === id && meta.kind === 'creature' && meta.stage === stage && meta.species === sp, `${id}: metadata id/kind/stage/species`);
    expect(typeof meta.region_tag === 'string' && meta.region_tag.length > 0, `${id}: region_tag ${meta.region_tag}`);
    expect(Array.isArray(meta.colliders) && meta.colliders.length >= 5 && meta.colliders.every((c) => c.type === 'box' && c.size.every((v) => v > 0)), `${id}: colliders ${meta.colliders?.length}`);
    const l0 = glbCheck(path.join(dir, `${id}_lod0.glb`), `${id}_lod0`);
    const l1 = glbCheck(path.join(dir, `${id}_lod1.glb`), `${id}_lod1`);
    const stats = {};
    if (l0) {
      expect(l0.tris <= 15000, `${id}: triangles ${l0.tris} <= 15000`);
      expect(l0.mats.length <= 2, `${id}: materials ${l0.mats.length} <= 2`);
      expect(l0.mats.every((x) => x.rough >= 0.6 && x.rough <= 0.85), `${id}: roughness ${l0.mats.map((x) => x.rough).join(',')}`);
      expect(l0.s.counts.skins === 1, `${id}: one skin`);
      const jn = l0.s.skins[0]?.jointNames || [];
      expect(jn.length === srcJoints.length && srcJoints.every((n, i) => jn[i] === n), `${id}: keeps pack's ${srcJoints.length}-joint skeleton in source order`);
      expect(l0.s.counts.textures === 0 && l0.s.counts.images === 0, `${id}: texture-free vcol + emissive factor`);
      const anims = Object.fromEntries(l0.s.animations.map((a) => [a.name, a]));
      for (const c of REQUIRED) {
        expect(Boolean(anims[c]) && anims[c].duration > 0.3 && anims[c].channels >= srcJoints.length, `${id}: clip '${c}' (${anims[c]?.duration ?? 'missing'}s, ${anims[c]?.channels ?? 0} ch)`);
        expect(meta.clips?.[c] && near(meta.clips[c].duration, anims[c]?.duration ?? -1, 0.02), `${id}: clip '${c}' meta duration matches GLB`);
      }
      expect(Object.keys(anims).length === REQUIRED.length, `${id}: exactly 9 clips`);
      expect(l0.mn[1] >= -0.04 && l0.mn[1] <= 0.04, `${id}: pivot at ground (min y ${l0.mn[1].toFixed(3)})`);
      const h = l0.mx[1] - l0.mn[1], w = l0.mx[0] - l0.mn[0], d = l0.mx[2] - l0.mn[2];
      heights.push(h);
      expect(near(meta.footprint?.height, h, 0.03) && near(meta.footprint?.width, w, 0.03) && near(meta.footprint?.depth, d, 0.03), `${id}: footprint ${meta.footprint?.width} x ${meta.footprint?.height} x ${meta.footprint?.depth} matches GLB (${w.toFixed(2)} x ${h.toFixed(2)} x ${d.toFixed(2)})`);
      expect(h < 3.2 && d < 4.5 && w < 2.2, `${id}: plausible animal size ${w.toFixed(2)} x ${h.toFixed(2)} x ${d.toFixed(2)} m`);
      expect(l0.tris === meta.triangles_lod0, `${id}: metadata tris ${meta.triangles_lod0} == GLB ${l0.tris}`);
      expect(typeof meta.material?.path === 'string' && meta.material.path.includes('vertex-colour'), `${id}: material path recorded`);
      // dismemberment metadata + cut bones
      const dm = meta.dismemberment;
      expect(Boolean(dm) && dm.shrink_scale > 0 && dm.shrink_scale < 0.1, `${id}: shrink scale ${dm?.shrink_scale}`);
      for (const region of REGIONS) {
        const limb = dm?.limbs?.[region];
        expect(Boolean(limb) && limb.cut_bones.length >= 1 && limb.cut_bones.every((b) => jn.includes(b)) && jn.includes(limb.parent_bone) && jn.includes(limb.cap_bone), `${id}: cut ${region} -> ${limb?.cut_bones?.join('+')} (cap ${limb?.cap_bone})`);
        expect(Boolean(limb) && limb.triangles > 0 && limb.chain_max_collapsed_offset_m >= 0 && limb.ik_paw_max_collapsed_offset_m >= 0, `${id}: limb ${region} tris ${limb?.triangles} chain ${limb?.chain_max_collapsed_offset_m} ik ${limb?.ik_paw_max_collapsed_offset_m}`);
      }
      stats.lod0 = { triangles: l0.tris, body: meta.triangles_body, glow: meta.triangles_glow, growth_and_caps: meta.triangles_attachments, materials: l0.mats.length, primitives: l0.s.counts.primitives, joints: jn.length, size_m: [w, h, d].map((v) => +v.toFixed(2)) };
    }
    if (l1) {
      expect(l1.tris < l0.tris, `${id}: LOD1 lighter (${l1.tris} < ${l0?.tris})`);
      expect(l1.s.counts.skins === 1 && l1.s.skins[0].joints === srcJoints.length, `${id}: LOD1 keeps ${srcJoints.length}-joint skin`);
      const l1c = l1.s.animations.map((a) => a.name);
      expect(REQUIRED.every((c) => l1c.includes(c)), `${id}: LOD1 keeps 9 clips`);
      expect(l1.tris === meta.triangles_lod1, `${id}: metadata LOD1 tris ${meta.triangles_lod1} == ${l1.tris}`);
      stats.lod1 = { triangles: l1.tris, clips: l1c.length };
    }
    const sceneFile = resToFile(meta.scene);
    if (expect(fs.existsSync(sceneFile), `${id}: scene exists`)) {
      const t = fs.readFileSync(sceneFile, 'utf8');
      expect(t.includes(`${id}_lod0.glb`) && t.includes(`${id}_lod1.glb`) && t.includes('visibility_range_begin = 38.0'), `${id}: scene LOD0+LOD1 @38 m`);
      const nCol = (t.match(/type="CollisionShape3D"/g) || []).length;
      expect(nCol === meta.colliders.length, `${id}: scene colliders ${nCol} == metadata ${meta.colliders.length}`);
    }
    const limbs = glbCheck(path.join(dir, `${id}_limbs.glb`), `${id}_limbs`);
    if (limbs) {
      expect(limbs.s.counts.meshes === 6, `${id}_limbs: 6 limb nodes`);
      let pivotsOk = true;
      for (const mesh of limbs.json.meshes) { const a = limbs.json.accessors[mesh.primitives[0].attributes.POSITION]; if (!(a.min.every((v) => v <= 0.05) && a.max.every((v) => v >= -0.05))) pivotsOk = false; }
      expect(pivotsOk, `${id}_limbs: every limb origin inside its bounds (pivot at cut socket)`);
      expect(limbs.tris === REGIONS.reduce((s, r) => s + (meta.dismemberment?.limbs?.[r]?.triangles || 0), 0), `${id}_limbs: tris ${limbs.tris} == cut table sum`);
      stats.limbs = { triangles: limbs.tris, nodes: 6 };
    }
    const proof = glbCheck(path.join(dir, `${id}_dismembered.glb`), `${id}_dismembered`);
    if (proof) {
      expect(proof.s.counts.meshes === 7, `${id}_dismembered: body + 6 limbs`);
      expect(proof.mn[1] >= -0.01, `${id}_dismembered: grounded (min y ${proof.mn[1].toFixed(3)})`);
      stats.proof = { triangles: proof.tris, meshes: 7 };
    }
    const ok = checks.slice(before).every((c) => c.ok);
    stats.ok = ok; report.assets[id] = stats;
    fs.writeFileSync(path.join(dir, `${id}_validation.json`), JSON.stringify({ asset_id: id, ok, stats, checks: checks.slice(before) }, null, 2) + '\n');
  }
  // stage escalation: triangles strictly increase s1 < s2 < s3
  const t = [1, 2, 3].map((s) => report.assets[`${sp}_mutated_s${s}`]?.lod0?.triangles ?? 0);
  expect(t[0] < t[1] && t[1] < t[2], `${sp}: stages escalate in triangles ${t.join(' < ')}`);
}
report.checks = checks;
const failed = checks.filter((c) => !c.ok);
report.ok = failed.length === 0;
report.summary = { total: checks.length, passed: checks.length - failed.length, failed: failed.length };
fs.writeFileSync(path.join(HERE, 'validation_report.json'), JSON.stringify(report, null, 2) + '\n');
console.log('D-CREATURES VALIDATION');
for (const [id, st] of Object.entries(report.assets)) console.log(`  ${id.padEnd(16)} lod0 ${String(st.lod0?.triangles ?? '-').padStart(5)} (body ${st.lod0?.body} glow ${st.lod0?.glow} growth ${st.lod0?.growth_and_caps})  lod1 ${String(st.lod1?.triangles ?? '-').padStart(5)}  limbs ${st.limbs?.triangles} proof ${st.proof?.triangles}  size ${st.lod0?.size_m?.join(' x ')} m  ${st.ok ? 'PASS' : 'FAIL'}`);
console.log(`  checks: ${report.summary.passed}/${report.summary.total} passed, ${failed.length} failed`);
for (const c of failed) console.log(`  FAIL ${c.m}`);
console.log(report.ok ? 'VALIDATION PASS' : 'VALIDATION FAIL');
process.exit(report.ok ? 0 : 1);
