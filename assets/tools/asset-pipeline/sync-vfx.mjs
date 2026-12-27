#!/usr/bin/env node
// sync-vfx.mjs — recreate the optional VFX drop-in (Binbun, GENERIC Particle FX, fire_rain) from SRC.
//
// vfx-manifest.json maps every SRC file to its place in aether/. Text files of GENERIC Particle FX get their
// res://Assets/ paths rewritten to res://assets/, and suzanne.obj loses its reference to a missing .mtl.
// Existing destination files are left alone, so it is safe to re-run.
//
// Usage (from ASSETS): node tools/asset-pipeline/sync-vfx.mjs [--apply]      (dry run without --apply)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..', '..');
const SRC = path.join(ROOT, 'assets', 'fresh untouched assets');
const GAME = path.join(ROOT, 'aether');
const apply = process.argv.includes('--apply');

/** Destination bytes for one source file, including the two documented edits. */
export function convert(src, bytes) {
  if (/\/GENERIC Particle FX\/.*\.(tscn|tres|gd|gdshader|gdshaderinc)$/.test(src)) return Buffer.from(bytes.toString('utf8').replaceAll('res://Assets/', 'res://assets/'));
  if (src.endsWith('/suzanne.obj')) return Buffer.from(bytes.toString('utf8').split('\n').filter((l) => !/^(mtllib|usemtl)\b/.test(l)).join('\n'));
  return bytes;
}

let present = 0;
let missing = 0;
let differs = 0;
for (const { file, copied_to: dest } of JSON.parse(fs.readFileSync(path.join(HERE, 'vfx-manifest.json'), 'utf8'))) {
  if (!dest) continue;
  const to = path.join(GAME, dest);
  const bytes = convert(file, fs.readFileSync(path.join(SRC, file)));
  if (fs.existsSync(to)) {
    present += 1;
    if (!fs.readFileSync(to).equals(bytes)) { differs += 1; console.log(`differs: ${dest}`); }
    continue;
  }
  missing += 1;
  if (!apply) continue;
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.writeFileSync(to, bytes);
}
console.log(`VFX present=${present} ${apply ? 'copied' : 'to_copy'}=${missing} differs=${differs}`);
process.exit(differs ? 1 : 0);
