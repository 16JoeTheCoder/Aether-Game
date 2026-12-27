#!/usr/bin/env node
// sync-packs.mjs — copy the audited third-party picks from the read-only SRC folder into the Godot project.
//
// Reads iron_aether_swarm_pack/reference/asset_catalog/catalog_recommended.json (sync[] + fixups[] + catalog).
// Dry run by default; --apply copies. Idempotent: identical files (size + SHA-256) are skipped.
// Layout is flat per category because MegaKit glTFs reference .bin/textures by bare filename.
//
// Usage (from ASSETS):
//   node tools/asset-pipeline/sync-packs.mjs            # dry run: what would change
//   node tools/asset-pipeline/sync-packs.mjs --apply    # copy, write licenses, .import seeds, catalog, manifest
//   node tools/asset-pipeline/sync-packs.mjs --verify   # exit 1 unless every file is present and identical
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..', '..');
const SRC = path.join(ROOT, 'assets', 'fresh untouched assets');
const GAME = path.join(ROOT, 'aether');
const RECOMMENDED = path.join(ROOT, 'iron_aether_swarm_pack', 'reference', 'asset_catalog', 'catalog_recommended.json');
const CATALOG = path.join(GAME, 'data', 'asset_catalog.json');
const MANIFEST = path.join(HERE, 'pack-manifest.json');
const NORMALIZER = 'res://tools/style_normalizer.gd';

const LICENSES = [
  // Bestiary + Fantasy Races ship under QAL (no redistribution of the raw files); the other Quaternius kits are CC0.
  ['3D Models/Bestiary - Dungeon Monsters Kit/License_Standard.txt', 'LICENSE_quaternius_qal.txt'],
  ['3D Models/Stylized Nature MegaKit/License_Standard.txt', 'LICENSE_quaternius_cc0.txt'],
  ['Character Animations + Rig/Universal Animation Library/License.txt', 'LICENSE_ual_cc0.txt'],
  ['VFX/BattleFXFree/assets/BinbunVFX_Vol2/BattleFX/license.txt', 'LICENSE_binbun_cc0.txt'],
];
const AUDIO_README = `Source: "400 Sounds Pack" (WAV subset, renamed to game tags by sync-packs.mjs).
The pack folder ships WITHOUT a license file. Treat these sounds as project-internal and confirm the
license at the original download source before any public or commercial release.
`;

const args = new Set(process.argv.slice(2));
for (const a of args) {
  if (!['--apply', '--verify'].includes(a)) {
    console.error(`sync-packs: unknown argument ${a} (use --apply or --verify)`);
    process.exit(2);
  }
}
const apply = args.has('--apply');

const hash = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const same = (a, b) => fs.existsSync(b) && fs.statSync(a).size === fs.statSync(b).size && hash(a) === hash(b);

const recommended = JSON.parse(fs.readFileSync(RECOMMENDED, 'utf8'));
const errors = [];
const manifest = [];
let copied = 0;
let pending = 0;

for (const { src, dest, bytes } of recommended.sync) {
  const from = path.join(SRC, src);
  const to = path.join(GAME, dest);
  if (!path.resolve(to).startsWith(path.join(GAME, 'assets', 'packs') + path.sep)) {
    errors.push(`dest escapes assets/packs: ${dest}`);
    continue;
  }
  if (!fs.existsSync(from)) { errors.push(`missing source: ${src}`); continue; }
  if (fs.statSync(from).size !== bytes) { errors.push(`source size differs from the audit: ${src}`); continue; }
  manifest.push({ src, dest, bytes });
  if (same(from, to)) continue;
  pending += 1;
  if (!apply) continue;
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
  if (!same(from, to)) errors.push(`copy mismatch: ${dest}`);
  else copied += 1;
}

if (apply) {
  // Seed .import files so the very first import already runs the style normalizer. Existing .import
  // files keep their uid and settings; only the import script path is enforced.
  let seeded = 0;
  for (const { dest } of manifest) {
    if (!/\.(gltf|glb)$/i.test(dest)) continue;
    const file = path.join(GAME, `${dest}.import`);
    if (!fs.existsSync(file)) {
      fs.writeFileSync(file, `[remap]\n\nimporter="scene"\nimporter_version=1\ntype="PackedScene"\n\n[deps]\n\nsource_file="res://${dest}"\n\n[params]\n\nimport_script/path="${NORMALIZER}"\n`);
      seeded += 1;
      continue;
    }
    const text = fs.readFileSync(file, 'utf8');
    const next = text.replace(/^import_script\/path=.*$/m, `import_script/path="${NORMALIZER}"`);
    if (next !== text) { fs.writeFileSync(file, next); seeded += 1; }
  }
  const packs = path.join(GAME, 'assets', 'packs');
  for (const [src, name] of LICENSES) fs.copyFileSync(path.join(SRC, src), path.join(packs, name));
  fs.writeFileSync(path.join(packs, 'audio', 'README_source.txt'), AUDIO_README);

  // The game catalog starts as the audited block; `custom` and `vfx*` are owned by later steps, so keep them.
  const previous = fs.existsSync(CATALOG) ? JSON.parse(fs.readFileSync(CATALOG, 'utf8')) : {};
  const catalog = { ...recommended.catalog };
  for (const key of ['vfx', 'vfx_extra', 'custom']) if (previous[key]) catalog[key] = previous[key];
  fs.mkdirSync(path.dirname(CATALOG), { recursive: true });
  fs.writeFileSync(CATALOG, `${JSON.stringify(catalog, null, 2)}\n`);
  fs.writeFileSync(MANIFEST, `${JSON.stringify({ generated_by: 'sync-packs.mjs', files: manifest.length, bytes: manifest.reduce((s, m) => s + m.bytes, 0), entries: manifest }, null, 1)}\n`);
  console.log(`import scripts set: ${seeded}`);
}

// Closure: every synced glTF must resolve its URIs inside the flat destination folder.
if (apply || args.has('--verify')) {
  for (const { dest } of manifest) {
    const to = path.join(GAME, dest);
    if (!fs.existsSync(to)) { errors.push(`not synced: ${dest}`); continue; }
    if (!dest.endsWith('.gltf')) continue;
    const gltf = JSON.parse(fs.readFileSync(to, 'utf8'));
    for (const { uri } of [...(gltf.buffers ?? []), ...(gltf.images ?? [])]) {
      if (uri && !uri.startsWith('data:') && !fs.existsSync(path.join(path.dirname(to), decodeURIComponent(uri)))) errors.push(`${dest}: unresolved URI ${uri}`);
    }
  }
}

const byCategory = {};
for (const { dest, bytes } of manifest) {
  const entry = (byCategory[dest.split('/')[2]] ??= { files: 0, bytes: 0 });
  entry.files += 1;
  entry.bytes += bytes;
}
for (const [name, c] of Object.entries(byCategory)) console.log(`  ${name.padEnd(10)} ${String(c.files).padStart(4)} files  ${(c.bytes / 1048576).toFixed(1)} MB`);
for (const e of errors) console.error(`ERROR ${e}`);
const total = manifest.reduce((s, m) => s + m.bytes, 0);
console.log(`SYNC files=${manifest.length}/${recommended.sync.length} bytes=${total} copied=${copied} ${apply ? 'remaining' : 'to_copy'}=${pending - copied} errors=${errors.length}`);
process.exit(errors.length > 0 || (args.has('--verify') && pending > 0) ? 1 : 0);
