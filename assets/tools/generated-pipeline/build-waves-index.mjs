#!/usr/bin/env node
// build-waves-index.mjs — regenerate aether/data/generated_assets.json from the sidecars under
// aether/assets/models/generated/*/*/*.json, preserving the existing 241 entries verbatim, and
// textually insert new folders into the existing `generated` object of aether/data/asset_catalog.json
// (no full-file reformat).
//
// Usage (from repo root):
//   node assets/tools/generated-pipeline/build-waves-index.mjs [--check]
//
// Rules:
//   * Existing entries (the 241 imported assets) keep their original object, order and aether_use.
//   * New assets come from sidecars carrying `wave`; their `aether_use`, `wave`, `lane`, optional
//     tags/biome/theme/boss/break_pair/socket_role/attach_bone/attach_offset_m/emissive_slot/... are
//     copied from the sidecar, plus folder/source/lod0/lod1.
//   * asset_catalog.json: only new folders are inserted; existing folders/keys are left untouched.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const GAME = path.join(REPO_ROOT, 'aether');
const GEN_ROOT = path.join(GAME, 'assets', 'models', 'generated');
const INDEX_FILE = path.join(GAME, 'data', 'generated_assets.json');
const CATALOG_FILE = path.join(GAME, 'data', 'asset_catalog.json');
const CHECK_ONLY = process.argv.includes('--check');

const RES = 'res://assets/models/generated';
const STANDARD_KEYS = ['id', 'size_m', 'place', 'solid', 'tris_lod0', 'tris_lod1'];
const EXTRA_KEYS = [
  'emissive_slot', 'sway_pivot', 'spin_pivot', 'attach_bone', 'attach_offset_m', 'socket_role',
  'break_pair', 'tags', 'biome', 'theme', 'boss',
];

const existing = JSON.parse(fs.readFileSync(INDEX_FILE, 'utf8'));
const existingAssets = existing.assets ?? [];
const existingByKey = new Map(existingAssets.map((a) => [`${a.folder}/${a.id}`, a]));

const scanned = [];
for (const folder of fs.readdirSync(GEN_ROOT, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort()) {
  const folderAbs = path.join(GEN_ROOT, folder);
  for (const name of fs.readdirSync(folderAbs, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort()) {
    const jsonFile = path.join(folderAbs, name, `${name}.json`);
    if (!fs.existsSync(jsonFile)) continue;
    scanned.push({ folder, name, info: JSON.parse(fs.readFileSync(jsonFile, 'utf8')) });
  }
}

const newEntries = [];
const catalogFolders = new Map(); // folder -> [[id, res path], ...]
let missingUse = 0;
let errors = 0;
for (const { folder, name, info } of scanned) {
  if (info.id !== name) { console.error(`ERROR sidecar id mismatch: ${folder}/${name}`); errors += 1; }
  const lod0File = path.join(GEN_ROOT, folder, name, `${name}_lod0.glb`);
  const lod1File = path.join(GEN_ROOT, folder, name, `${name}_lod1.glb`);
  if (!fs.existsSync(lod0File)) { console.error(`ERROR missing lod0: ${folder}/${name}`); errors += 1; continue; }
  const key = `${folder}/${name}`;
  if (!catalogFolders.has(folder)) catalogFolders.set(folder, []);
  catalogFolders.get(folder).push([name, `${RES}/${folder}/${name}/${name}_lod0.glb`]);

  if (existingByKey.has(key)) continue; // preserved verbatim below

  const entry = {};
  for (const k of STANDARD_KEYS) if (info[k] !== undefined) entry[k] = info[k];
  for (const k of EXTRA_KEYS) if (info[k] !== undefined) entry[k] = info[k];
  entry.folder = folder;
  if (typeof info.aether_use === 'string' && info.aether_use.trim()) entry.aether_use = info.aether_use.trim();
  else { console.error(`ERROR new asset ${key} has no aether_use in sidecar`); missingUse += 1; errors += 1; }
  entry.source = 'aether/assets/models/generated';
  entry.lod0 = `${RES}/${folder}/${name}/${name}_lod0.glb`;
  if (fs.existsSync(lod1File)) entry.lod1 = `${RES}/${folder}/${name}/${name}_lod1.glb`;
  if (info.wave !== undefined) entry.wave = info.wave;
  if (info.lane !== undefined) entry.lane = info.lane;
  newEntries.push(entry);
}

newEntries.sort((a, b) => (a.folder.localeCompare(b.folder) || String(a.lane ?? '').localeCompare(String(b.lane ?? '')) || a.id.localeCompare(b.id)));

const out = {
  schema: existing.schema ?? 1,
  source: 'open-world analog valley waves 1-3 + Aether super-waves procedural',
  license: existing.license,
  count: existingAssets.length + newEntries.length,
  assets: [...existingAssets, ...newEntries],
};

// ---- asset_catalog.json: textual insert of new folders into the existing "generated" object ----
function findGeneratedBlock(text) {
  const key = '"generated": {';
  const at = text.indexOf(key);
  if (at < 0) throw new Error('asset_catalog.json: "generated" object not found');
  const open = text.indexOf('{', at);
  let depth = 0;
  let inStr = false;
  for (let i = open; i < text.length; i += 1) {
    const c = text[i];
    if (c === '\\' && inStr) { i += 1; continue; }
    if (c === '"') { inStr = !inStr; continue; }
    if (inStr) continue;
    if (c === '{') depth += 1;
    else if (c === '}') { depth -= 1; if (depth === 0) return { open, close: i }; }
  }
  throw new Error('asset_catalog.json: unterminated "generated" object');
}

function existingGeneratedFolders(block) {
  const names = new Set();
  for (const m of block.matchAll(/^ {4}"([A-Za-z0-9_]+)": \{\s*$/gm)) names.add(m[1]);
  return names;
}

let catalogText = fs.readFileSync(CATALOG_FILE, 'utf8');
{
  const { open, close } = findGeneratedBlock(catalogText);
  const block = catalogText.slice(open, close + 1);
  const present = existingGeneratedFolders(block);
  const newFolders = [...catalogFolders.keys()].filter((f) => !present.has(f)).sort();
  if (newFolders.length > 0) {
    const snippets = newFolders.map((folder) => {
      const items = catalogFolders.get(folder).sort((a, b) => a[0].localeCompare(b[0]));
      const lines = items.map(([id, p]) => `      "${id}": "${p}"`).join(',\n');
      return `    "${folder}": {\n${lines}\n    }`;
    }).join(',\n');
    const inner = block.slice(1, -1).replace(/\s+$/, '');
    const closeIndent = block.match(/\n([ ]*)\}$/)?.[1] ?? '  ';
    const hasMembers = inner.trim().length > 0;
    const rebuilt = hasMembers
      ? `{${inner},\n${snippets}\n${closeIndent}}`
      : `{\n${snippets}\n${closeIndent}}`;
    catalogText = catalogText.slice(0, open) + rebuilt + catalogText.slice(close + 1);
  }
}

if (errors > 0) {
  console.error(`build-waves-index: ${errors} error(s) (missing aether_use: ${missingUse}); index not written`);
  process.exit(1);
}

if (CHECK_ONLY) {
  const cur = JSON.stringify(existing);
  const next = JSON.stringify(out);
  const curCat = fs.readFileSync(CATALOG_FILE, 'utf8');
  const same = cur === next && curCat === catalogText;
  console.log(same ? `INDEX OK count=${out.count} (${existingAssets.length} preserved + ${newEntries.length} new)` : 'INDEX STALE: run build-waves-index.mjs');
  process.exit(same ? 0 : 1);
}

fs.writeFileSync(INDEX_FILE, JSON.stringify(out, null, 1) + '\n');
fs.writeFileSync(CATALOG_FILE, catalogText);
console.log(`INDEX written: ${out.count} assets (${existingAssets.length} preserved + ${newEntries.length} new) across ${catalogFolders.size} folders`);
console.log(`CATALOG updated in place: ${CATALOG_FILE}`);
