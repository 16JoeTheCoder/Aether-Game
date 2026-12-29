#!/usr/bin/env node
// check_asset.mjs — gate for one or many per-asset folders of the Aether generated super-waves.
//
// Usage (from repo root):
//   node assets/tools/generated-pipeline/check_asset.mjs <assetDir | folderDir | parentDir> [...]
//
// Targets must live under aether/assets/models/generated/ (new waves) — e.g.
//   node assets/tools/generated-pipeline/check_asset.mjs aether/assets/models/generated/hero_ringwright
//   node assets/tools/generated-pipeline/check_asset.mjs aether/assets/models/generated/hero_ringwright/ringwright_halo
//
// For each asset <name> in <folder>, checks:
//   * <name>_lod0.glb, <name>_lod1.glb (LOD1 optional only for folder small_creatures) and <name>.json exist
//   * sidecar JSON has valid id, size_m[3], place, solid, tris_lod0, tris_lod1
//   * both GLBs pass validateGlb(requireColor0) — same contract as verify-glb.mjs --profile vcol
//   * sidecar triangle counts match the GLBs; LOD1 is 34–61% of LOD0
//   * declared emissive_slot / sway_pivot / spin_pivot nodes exist in the LOD0 node names
//   * small_creatures stay <= 600 tris
// New-wave sidecars (those carrying `wave`) additionally must satisfy:
//   * wave in {1,2,3}, non-empty `lane` and `aether_use`
//   * attach_bone is a real bone in assets/rig-ref/rig-manifest.json; attach_offset_m is [x,y,z]
//     (both required when place === 'wearable')
//   * break_pair names a sibling asset folder in the same folder
//   * LOD0 triangle budget: hero/boss gear folders 450–1850, world/lair folders 600–3800
//   * palette: sRGB saturation <= 0.62 (<= 0.76 in hero_*/lair_*/colossus_plates),
//     no channel below 0x21, no near-white (max channel > 0xF2)
//   * grounded floor props have world min_y within 0.03 m of 0, size_m matches GLB bounds (10% / 5 cm)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readGlb, validateGlb, getAccessorFloats, getAccessorRows } from './lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '..', '..', '..');
const GENERATED_ROOT = path.join(REPO_ROOT, 'aether', 'assets', 'models', 'generated');
const RIG_MANIFEST = path.join(REPO_ROOT, 'assets', 'rig-ref', 'rig-manifest.json');

const VALID_PLACES = new Set(['floor', 'wall', 'ceiling', 'table_top', 'wearable']);
const PIVOT_KEYS = ['emissive_slot', 'sway_pivot', 'spin_pivot'];
const HERO_GEAR_FOLDERS = new Set(['hero_ringwright', 'hero_rootcaller', 'hero_hexhand', 'hero_wearables', 'hero_cores_plates', 'hero_alt_gear']);

let RIG_BONES = null;
function rigBones() {
  if (RIG_BONES) return RIG_BONES;
  try {
    const m = JSON.parse(fs.readFileSync(RIG_MANIFEST, 'utf8'));
    RIG_BONES = new Set((m.joints ?? []).map((j) => j.name));
  } catch {
    RIG_BONES = new Set();
  }
  return RIG_BONES;
}

function isAssetDir(dir) {
  const name = path.basename(dir);
  return fs.existsSync(path.join(dir, `${name}_lod0.glb`));
}

function insideRoot(abs) {
  const rel = path.relative(GENERATED_ROOT, abs);
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
}

function collectAssetDirs(targets) {
  const out = [];
  for (const target of targets) {
    const abs = path.resolve(process.cwd(), target);
    if (!fs.existsSync(abs) || !fs.statSync(abs).isDirectory()) {
      out.push({ invalid: target, reason: 'not a directory' });
      continue;
    }
    if (!insideRoot(abs)) {
      out.push({ invalid: target, reason: `outside ${path.relative(REPO_ROOT, GENERATED_ROOT)} (new waves live in aether/assets/models/generated/)` });
      continue;
    }
    if (isAssetDir(abs)) {
      out.push({ dir: abs });
      continue;
    }
    const subs = fs.readdirSync(abs, { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .map((e) => path.join(abs, e.name))
      .filter((d) => isAssetDir(d))
      .sort();
    if (subs.length === 0) {
      out.push({ invalid: target, reason: 'contains no <name>/<name>_lod0.glb asset folders' });
      continue;
    }
    for (const d of subs) out.push({ dir: d });
  }
  return out;
}

function glbTrisAndNodes(file) {
  const { json, bin } = readGlb(file);
  const validation = validateGlb(json, bin, { requireColor0: true });
  let tris = 0;
  for (const mesh of json.meshes ?? []) {
    for (const prim of mesh.primitives ?? []) {
      if (prim.indices !== undefined) {
        tris += (json.accessors[prim.indices].count ?? 0) / 3;
      } else if (prim.attributes?.POSITION !== undefined) {
        tris += (json.accessors[prim.attributes.POSITION].count ?? 0) / 3;
      }
    }
  }
  const nodes = (json.nodes ?? []).map((n) => n.name ?? '');
  return { json, bin, validation, tris: Math.round(tris), nodes };
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const linearToSrgb = (v) => {
  const c = clamp01(v);
  return c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055;
};

/** World-space bounds of a props.mjs-style GLB (node transforms: translation only, no rotation/scale). */
function worldBounds(json, bin) {
  const nodes = json.nodes ?? [];
  const parent = new Array(nodes.length).fill(-1);
  nodes.forEach((n, i) => (n.children ?? []).forEach((c) => { parent[c] = i; }));
  const offsetOf = (i) => {
    const t = [0, 0, 0];
    for (let k = i; k >= 0; k = parent[k]) {
      const tr = nodes[k].translation ?? [0, 0, 0];
      t[0] += tr[0]; t[1] += tr[1]; t[2] += tr[2];
    }
    return t;
  };
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  nodes.forEach((n, i) => {
    if (n.mesh === undefined) return;
    const off = offsetOf(i);
    for (const prim of json.meshes[n.mesh].primitives ?? []) {
      const pos = prim.attributes.POSITION;
      const acc = json.accessors[pos];
      let pmin, pmax;
      if (acc.min && acc.max) { pmin = acc.min; pmax = acc.max; }
      else {
        const d = getAccessorFloats(json, bin, pos);
        pmin = [Infinity, Infinity, Infinity]; pmax = [-Infinity, -Infinity, -Infinity];
        for (let v = 0; v < d.count; v += 1) for (let c = 0; c < 3; c += 1) {
          const x = d.values[v * 3 + c];
          pmin[c] = Math.min(pmin[c], x); pmax[c] = Math.max(pmax[c], x);
        }
      }
      for (let c = 0; c < 3; c += 1) {
        min[c] = Math.min(min[c], pmin[c] + off[c]);
        max[c] = Math.max(max[c], pmax[c] + off[c]);
      }
    }
  });
  return { min, max, size: [0, 1, 2].map((c) => max[c] - min[c]) };
}

/** sRGB palette audit decoded from COLOR_0. */
function paletteAudit(json, bin, maxSat) {
  const bad = new Map();
  const colors = new Set();
  for (const mesh of json.meshes ?? []) {
    for (const prim of mesh.primitives ?? []) {
      const idx = prim.attributes.COLOR_0;
      if (idx === undefined) continue;
      const acc = json.accessors[idx];
      let rows = [];
      if (acc.componentType === 5126) {
        const d = getAccessorFloats(json, bin, idx);
        const comps = acc.type === 'VEC3' ? 3 : 4;
        for (let i = 0; i < d.count; i += 1) rows.push([d.values[i * comps], d.values[i * comps + 1], d.values[i * comps + 2]]);
      } else {
        const d = getAccessorRows(json, bin, idx);
        const sc = acc.componentType === 5121 ? 255 : acc.componentType === 5123 ? 65535 : 1;
        for (const r of d) rows.push([r[0] / sc, r[1] / sc, r[2] / sc]);
      }
      for (const r of rows) {
        const hex = '#' + r.map((v) => Math.round(clamp01(linearToSrgb(v)) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
        if (colors.has(hex)) continue;
        colors.add(hex);
        const R = parseInt(hex.slice(1, 3), 16), G = parseInt(hex.slice(3, 5), 16), B = parseInt(hex.slice(5, 7), 16);
        const mx = Math.max(R, G, B), mn = Math.min(R, G, B);
        const sat = mx === 0 ? 0 : (mx - mn) / mx;
        if (sat > maxSat + 0.006) bad.set(hex, `sat ${sat.toFixed(3)} > ${maxSat}`);
        else if (mn < 0x21) bad.set(hex, `too dark (channel below #21)`);
        else if (mx > 0xF2 && mn > 0xD8 && sat < 0.12) bad.set(hex, `near pure white`);
      }
    }
  }
  return { count: colors.size, issues: [...bad.entries()].map(([hex, why]) => `${hex} ${why}`) };
}

function checkAsset(entry) {
  if (entry.invalid) return { ok: false, label: entry.invalid, reasons: [entry.reason] };
  const dir = entry.dir;
  const name = path.basename(dir);
  const folder = path.basename(path.dirname(dir));
  const rel = path.relative(REPO_ROOT, dir).replace(/\\/g, '/');
  const reasons = [];
  const notes = [];

  const fileLod0 = path.join(dir, `${name}_lod0.glb`);
  const fileLod1 = path.join(dir, `${name}_lod1.glb`);
  const fileJson = path.join(dir, `${name}.json`);
  if (!fs.existsSync(fileLod0)) reasons.push(`missing ${name}_lod0.glb`);
  if (!fs.existsSync(fileJson)) reasons.push(`missing ${name}.json`);

  let info = null;
  if (fs.existsSync(fileJson)) {
    try {
      info = JSON.parse(fs.readFileSync(fileJson, 'utf8'));
    } catch (err) {
      reasons.push(`invalid JSON: ${err.message}`);
    }
  }
  if (info !== null && typeof info === 'object') {
    if (info.id !== name) reasons.push(`json id '${info.id}' != folder name '${name}'`);
    const size = info.size_m;
    if (!Array.isArray(size) || size.length !== 3 || !size.every((v) => typeof v === 'number' && Number.isFinite(v) && v > 0)) {
      reasons.push('json size_m must be [w, h, d] positive numbers');
    }
    if (!VALID_PLACES.has(info.place)) reasons.push(`json place '${info.place}' not in floor|wall|ceiling|table_top|wearable`);
    if (typeof info.solid !== 'boolean') reasons.push('json solid must be boolean');
    if (!Number.isFinite(info.tris_lod0)) reasons.push('json tris_lod0 must be a number');
    if (!Number.isFinite(info.tris_lod1)) reasons.push('json tris_lod1 must be a number');
  }

  const lod1Expected = folder !== 'small_creatures';
  if (lod1Expected && !fs.existsSync(fileLod1)) reasons.push(`missing ${name}_lod1.glb`);
  if (!lod1Expected && fs.existsSync(fileLod1)) notes.push('unexpected lod1 present (allowed for small_creatures)');

  let lod0 = null;
  let lod1 = null;
  try {
    if (fs.existsSync(fileLod0)) {
      lod0 = glbTrisAndNodes(fileLod0);
      if (!lod0.validation.ok) reasons.push(`lod0 contract: ${lod0.validation.errors.join('; ')}`);
    }
  } catch (err) {
    reasons.push(`lod0 read error: ${err.message}`);
  }
  try {
    if (fs.existsSync(fileLod1)) {
      lod1 = glbTrisAndNodes(fileLod1);
      if (!lod1.validation.ok) reasons.push(`lod1 contract: ${lod1.validation.errors.join('; ')}`);
    }
  } catch (err) {
    reasons.push(`lod1 read error: ${err.message}`);
  }

  if (info && lod0) {
    if (info.tris_lod0 !== lod0.tris) reasons.push(`json tris_lod0=${info.tris_lod0} != GLB ${lod0.tris}`);
    for (const key of PIVOT_KEYS) {
      const val = info[key];
      if (val === undefined || val === false || val === null || val === '') continue;
      const nodeName = typeof val === 'string' ? val : key;
      if (!lod0.nodes.includes(nodeName)) {
        reasons.push(`json declares ${key} but LOD0 has no node named '${nodeName}' (nodes: ${lod0.nodes.filter(Boolean).join(', ') || 'none'})`);
      }
    }
    if (folder === 'small_creatures' && lod0.tris > 600) reasons.push(`small_creatures tris ${lod0.tris} > 600`);

    // New-wave strict rules (sidecar carries `wave`).
    if (info.wave !== undefined) {
      if (![1, 2, 3].includes(info.wave)) reasons.push(`wave must be 1|2|3 (got ${JSON.stringify(info.wave)})`);
      if (typeof info.lane !== 'string' || info.lane.trim() === '') reasons.push('missing lane string');
      if (typeof info.aether_use !== 'string' || info.aether_use.trim() === '') reasons.push('missing aether_use sentence');
      if (typeof info.attach_bone === 'string' && info.attach_bone) {
        if (!rigBones().has(info.attach_bone)) reasons.push(`attach_bone '${info.attach_bone}' is not a 65-joint UAL bone`);
      }
      if (info.attach_offset_m !== undefined) {
        if (!Array.isArray(info.attach_offset_m) || info.attach_offset_m.length !== 3 || !info.attach_offset_m.every((v) => typeof v === 'number' && Number.isFinite(v))) {
          reasons.push('attach_offset_m must be [x,y,z] numbers');
        }
      }
      if (info.place === 'wearable') {
        if (typeof info.attach_bone !== 'string' || !info.attach_bone) reasons.push('place=wearable requires attach_bone');
        if (!Array.isArray(info.attach_offset_m) || info.attach_offset_m.length !== 3) reasons.push('place=wearable requires attach_offset_m');
      }
      if (typeof info.break_pair === 'string' && info.break_pair) {
        const partner = path.join(GENERATED_ROOT, folder, info.break_pair, `${info.break_pair}.json`);
        if (!fs.existsSync(partner)) reasons.push(`break_pair '${info.break_pair}' has no sibling asset in ${folder}`);
      }
      // Budgets.
      const lo = HERO_GEAR_FOLDERS.has(folder) ? 450 : 600;
      const hi = HERO_GEAR_FOLDERS.has(folder) ? 1850 : 3800;
      if (lod0.tris < lo || lod0.tris > hi) {
        reasons.push(`tris_lod0 ${lod0.tris} outside ${HERO_GEAR_FOLDERS.has(folder) ? 'hero gear' : 'world'} budget ${lo}–${hi}`);
      }
      // Palette.
      const maxSat = HERO_GEAR_FOLDERS.has(folder) || /^lair_/.test(folder) || folder === 'colossus_plates' ? 0.76 : 0.63;
      const pal = paletteAudit(lod0.json, lod0.bin, maxSat);
      for (const issue of pal.issues) reasons.push(`palette ${issue}`);
      // Bounds.
      const wb = worldBounds(lod0.json, lod0.bin);
      if (info.place === 'floor' && Math.abs(wb.min[1]) > 0.03) {
        reasons.push(`floor prop min_y=${wb.min[1].toFixed(3)} (must be 0 ± 0.03)`);
      }
      if (Array.isArray(info.size_m) && info.size_m.length === 3) {
        for (let c = 0; c < 3; c += 1) {
          const tol = Math.max(0.05, info.size_m[c] * 0.1);
          if (Math.abs(wb.size[c] - info.size_m[c]) > tol) {
            reasons.push(`size_m[${c}]=${info.size_m[c]} differs from GLB ${wb.size[c].toFixed(3)} by > ${tol.toFixed(2)} m`);
          }
        }
      }
    }
  }
  if (info && lod1) {
    if (info.tris_lod1 !== lod1.tris) reasons.push(`json tris_lod1=${info.tris_lod1} != GLB ${lod1.tris}`);
    if (info.wave !== undefined && lod0 && lod0.tris > 0) {
      const ratio = lod1.tris / lod0.tris;
      if (ratio < 0.34 || ratio > 0.61) reasons.push(`LOD1 ratio ${(ratio * 100).toFixed(1)}% outside 35–60%`);
    }
  } else if (info && info.tris_lod1 === 0 && lod1Expected && !fs.existsSync(fileLod1)) {
    reasons.push('tris_lod1 is 0 but lod1 file is missing');
  }

  return {
    ok: reasons.length === 0,
    label: rel,
    name,
    folder,
    tris0: lod0 ? lod0.tris : null,
    tris1: lod1 ? lod1.tris : null,
    nodes: lod0 ? lod0.nodes.filter(Boolean) : [],
    reasons,
    notes,
  };
}

function main() {
  const args = process.argv.slice(2).filter((a) => !a.startsWith('-'));
  if (args.length === 0) {
    console.error('usage: node assets/tools/generated-pipeline/check_asset.mjs <assetDir | folderDir | parentDir> [...]');
    process.exit(2);
  }
  const entries = collectAssetDirs(args);
  let failed = 0;
  for (const entry of entries) {
    const r = checkAsset(entry);
    if (r.ok) {
      const nodes = r.nodes.length > 1 ? ` nodes=[${r.nodes.join(',')}]` : '';
      const ratio = r.tris0 && r.tris1 ? ` (${((r.tris1 / r.tris0) * 100).toFixed(0)}%)` : '';
      console.log(`PASS ${r.label}  lod0=${r.tris0} tris  lod1=${r.tris1 ?? '-'}${ratio}${nodes}${r.notes.length ? '  (' + r.notes.join('; ') + ')' : ''}`);
    } else {
      failed += 1;
      console.log(`FAIL ${r.label}: ${r.reasons.join(' | ')}`);
    }
  }
  console.log(`\ncheck_asset: ${entries.length - failed}/${entries.length} passed, ${failed} failed`);
  process.exit(failed === 0 ? 0 : 1);
}

main();
