#!/usr/bin/env node
// verify-kit-extras.mjs — read-only integrity check of the SRC files behind ledger batches 2 and 3
// (the optional kit extras). It never writes to SRC or to the ledger.
//
// Usage (from ASSETS):
//   node tools/asset-pipeline/verify-kit-extras.mjs [--batch 2] [--batch 3] [--json <out.json>]
// Default batches: 2 and 3. Exit 1 if any selected file is broken, 2 on bad usage.
//
// A glTF whose URIs resolve only through the pack's Textures/ folder is ok=true with a reason that
// starts "resolves only via Textures/": importing it needs a flat copy of those files next to it.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readGlb, validatePackGlb } from './lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ASSETS = path.resolve(HERE, '..', '..');
const SRC = path.join(ASSETS, 'fresh untouched assets');
const LEDGER = path.resolve(ASSETS, '..', 'iron_aether_swarm_pack', 'pass1_assets', 'asset_ledger.json');
const VIA_TEXTURES = 'resolves only via Textures/';

const batches = [];
let jsonOut = null;
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i += 1) {
  if (argv[i] === '--batch' && /^\d+$/.test(argv[i + 1] ?? '')) batches.push(Number(argv[++i]));
  else if (argv[i] === '--json' && argv[i + 1]) jsonOut = path.resolve(argv[++i]);
  else {
    console.error('usage: verify-kit-extras.mjs [--batch N]... [--json <path>]');
    process.exit(2);
  }
}
if (batches.length === 0) batches.push(2, 3);
if (jsonOut && (jsonOut === LEDGER || jsonOut.startsWith(SRC + path.sep))) {
  console.error('verify-kit-extras: --json must not point at the ledger or into SRC');
  process.exit(2);
}

const ledger = JSON.parse(fs.readFileSync(LEDGER, 'utf8')).files;
const extOf = (file) => path.extname(file).toLowerCase();
const abs = (rel) => path.join(SRC, rel);
const key = (p) => path.resolve(p).toLowerCase();

const isFile = (p) => {
  try {
    return fs.statSync(p).isFile();
  } catch {
    return false;
  }
};

/** Returns null when the image is structurally valid with non-zero dimensions, else the problem. */
function imageError(file) {
  const b = fs.readFileSync(file);
  const ext = extOf(file);
  if (b.length >= 33 && b.readUInt32BE(0) === 0x89504e47 && b.readUInt32BE(4) === 0x0d0a1a0a) {
    if (b.toString('latin1', 12, 16) !== 'IHDR') return 'PNG: first chunk is not IHDR';
    if (!b.readUInt32BE(16) || !b.readUInt32BE(20)) return 'PNG: zero dimensions';
    let at = 8;
    while (at + 12 <= b.length) {
      const length = b.readUInt32BE(at);
      if (b.toString('latin1', at + 4, at + 8) === 'IEND') return null;
      at += 12 + length;
    }
    return 'PNG: truncated (no IEND)';
  }
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
    let at = 2;
    while (at + 9 < b.length) {
      if (b[at] !== 0xff) return 'JPEG: bad marker stream';
      const marker = b[at + 1];
      if (marker === 0xff) { at += 1; continue; }
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return b.readUInt16BE(at + 5) && b.readUInt16BE(at + 7) ? null : 'JPEG: zero dimensions';
      }
      at += marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8) ? 2 : 2 + b.readUInt16BE(at + 2);
    }
    return 'JPEG: no SOF frame header';
  }
  return `invalid ${ext.slice(1).toUpperCase()} signature`;
}

function wavError(file) {
  const b = fs.readFileSync(file);
  if (b.length < 12 || b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WAVE') return 'not RIFF/WAVE';
  let fmt = false;
  let data = false;
  for (let at = 12; at + 8 <= b.length;) {
    const id = b.toString('latin1', at, at + 4);
    const size = b.readUInt32LE(at + 4);
    if (id === 'fmt ') fmt = size >= 16;
    if (id === 'data') {
      if (at + 8 + size > b.length) return 'data chunk truncated';
      data = size > 0;
    }
    at += 8 + size + (size % 2);
  }
  return fmt && data ? null : `missing ${fmt ? 'data' : 'fmt'} chunk`;
}

const textureDirCache = new Map();
/** Every directory called "Textures" under the pack root of a ledger entry. */
function textureDirs(entry) {
  const root = path.join(SRC, ...entry.pack.split('/').map((s) => s.trim()));
  if (!textureDirCache.has(root)) {
    const found = [];
    const walk = (dir) => {
      let items = [];
      try {
        items = fs.readdirSync(dir, { withFileTypes: true });
      } catch {
        return;
      }
      for (const item of items) {
        if (!item.isDirectory()) continue;
        const full = path.join(dir, item.name);
        if (item.name.toLowerCase() === 'textures') found.push(full);
        walk(full);
      }
    };
    walk(root);
    textureDirCache.set(root, found);
  }
  return textureDirCache.get(root);
}

/** Check one .gltf: parse, resolve every URI, and remember which files it references. */
function checkGltf(rel) {
  const result = { errors: [], viaTextures: [], refs: [] };
  let json;
  try {
    json = JSON.parse(fs.readFileSync(abs(rel), 'utf8'));
  } catch (err) {
    result.errors.push(`JSON does not parse: ${err.message}`);
    return result;
  }
  if (!json.asset?.version) result.errors.push('missing asset.version');
  const dir = path.dirname(abs(rel));
  for (const kind of ['buffers', 'images']) {
    for (const [i, item] of (json[kind] ?? []).entries()) {
      if (item.uri === undefined) {
        if (kind === 'buffers' || item.bufferView === undefined) result.errors.push(`${kind}[${i}] has no uri`);
        continue;
      }
      if (item.uri.startsWith('data:')) continue;
      let uri;
      try {
        uri = decodeURIComponent(item.uri);
      } catch {
        result.errors.push(`${kind}[${i}] uri cannot be decoded: ${item.uri}`);
        continue;
      }
      let target = path.resolve(dir, uri);
      if (!isFile(target)) {
        const alt = textureDirs(ledger[rel]).map((d) => path.join(d, path.basename(uri))).find(isFile);
        if (!alt) {
          result.errors.push(`${kind}[${i}] uri not found: ${uri}`);
          continue;
        }
        target = alt;
        result.viaTextures.push(uri);
      }
      if (kind === 'images') {
        const problem = imageError(target);
        if (problem) result.errors.push(`images[${i}] ${uri}: ${problem}`);
      } else if (fs.statSync(target).size < (item.byteLength ?? Infinity)) {
        result.errors.push(`buffers[${i}] ${uri}: ${fs.statSync(target).size} bytes < declared ${item.byteLength}`);
      }
      result.refs.push({ kind, target: key(target), byteLength: item.byteLength ?? 0 });
    }
  }
  return result;
}

const selected = Object.keys(ledger).filter((f) => batches.includes(ledger[f].batch)).sort();

// A .bin is only good if some glTF that itself checks out references it (the glTF may sit in any batch).
const binDirs = new Set(selected.filter((f) => extOf(f) === '.bin').map((f) => path.posix.dirname(f)));
const gltfResults = new Map();
const binRefs = new Map();
for (const rel of Object.keys(ledger)) {
  if (extOf(rel) !== '.gltf') continue;
  if (!batches.includes(ledger[rel].batch) && !binDirs.has(path.posix.dirname(rel))) continue;
  if (!isFile(abs(rel))) continue;
  const result = checkGltf(rel);
  gltfResults.set(rel, result);
  for (const ref of result.refs) {
    if (ref.kind !== 'buffers') continue;
    const list = binRefs.get(ref.target) ?? [];
    list.push({ rel, ok: result.errors.length === 0, byteLength: ref.byteLength });
    binRefs.set(ref.target, list);
  }
}

function check(rel) {
  const file = abs(rel);
  if (!isFile(file)) return { ok: false, reason: 'file missing from SRC' };
  const pass = (reason) => ({ ok: true, reason });
  const fail = (reason) => ({ ok: false, reason });
  switch (extOf(rel)) {
    case '.gltf': {
      const r = gltfResults.get(rel);
      if (r.errors.length) return fail(r.errors.join('; '));
      if (r.viaTextures.length) return pass(`${VIA_TEXTURES} (needs a flat copy to import): ${r.viaTextures.join(', ')}`);
      return pass('glTF parses; all URIs resolve beside it');
    }
    case '.bin': {
      const refs = binRefs.get(key(file)) ?? [];
      if (!refs.length) return fail('not referenced by any glTF');
      const good = refs.find((r) => r.ok);
      if (!good) return fail(`referenced only by broken glTF: ${refs.map((r) => r.rel).join(', ')}`);
      const size = fs.statSync(file).size;
      if (size < good.byteLength) return fail(`${size} bytes < declared ${good.byteLength}`);
      return pass(`referenced by ${path.posix.basename(good.rel)}, ${size} >= ${good.byteLength} bytes`);
    }
    case '.glb': {
      try {
        const { json, bin } = readGlb(file);
        const r = validatePackGlb(json, bin);
        return r.ok ? pass('GLB header/chunks ok, self-contained') : fail(r.errors.join('; '));
      } catch (err) {
        return fail(err.message);
      }
    }
    case '.png':
    case '.jpg':
    case '.jpeg': {
      const problem = imageError(file);
      return problem ? fail(problem) : pass('image signature and dimensions ok');
    }
    case '.wav': {
      const problem = wavError(file);
      return problem ? fail(problem) : pass('RIFF/WAVE with fmt and data');
    }
    default:
      return fail(`unhandled extension ${extOf(rel) || '(none)'}: not checked`);
  }
}

const rows = selected.map((file) => ({ file, batch: ledger[file].batch, ...check(file) }));
for (const batch of batches) {
  const of = rows.filter((r) => r.batch === batch);
  const via = of.filter((r) => r.ok && r.reason.startsWith(VIA_TEXTURES)).length;
  const broken = of.filter((r) => !r.ok);
  const unhandled = broken.filter((r) => r.reason.startsWith('unhandled')).length;
  const byExt = {};
  for (const r of of) byExt[extOf(r.file)] = (byExt[extOf(r.file)] ?? 0) + 1;
  console.log(`batch ${batch}: files=${of.length} ok=${of.length - broken.length - via} via_textures=${via} broken=${broken.length - unhandled} unhandled=${unhandled}  ${JSON.stringify(byExt)}`);
}
const bad = rows.filter((r) => !r.ok);
for (const r of bad.slice(0, 40)) console.log(`  BROKEN [b${r.batch}] ${r.file}: ${r.reason}`);
if (bad.length > 40) console.log(`  ... ${bad.length - 40} more (use --json)`);
if (jsonOut) {
  fs.mkdirSync(path.dirname(jsonOut), { recursive: true });
  fs.writeFileSync(jsonOut, `${JSON.stringify(rows, null, 1)}\n`);
  console.log(`json: ${jsonOut}`);
}
console.log(`TOTAL files=${rows.length} broken_or_unhandled=${bad.length}`);
process.exit(bad.length || rows.length === 0 ? 1 : 0);
