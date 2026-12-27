#!/usr/bin/env node
// asset-ledger.mjs — burn-down ledger for the untouched asset backlog (Pass 1A).
// Copy to ASSETS/tools/asset-pipeline/asset-ledger.mjs (it locates ROOT by walking up for a
// folder that contains both `assets/fresh untouched assets` and `iron_aether_swarm_pack`).
//
// Ledger: ROOT/iron_aether_swarm_pack/pass1_assets/asset_ledger.json
//   { files: { "<SRC-relative path>": { status, lane, batch, reason, proposed, target } }, updated_at }
// Statuses: UNTOUCHED (start) -> SYNCED | COMPATIBLE_OPTIONAL | RETIRED | REFERENCE. Goal: UNTOUCHED == 0.
//
// Usage:
//   node asset-ledger.mjs status [--pack "<substr>"] [--batch N] [--list]
//   node asset-ledger.mjs set --status <STATUS> --reason "<text>" (--pack "<substr>" | --prefix "<path prefix>" | --regex "<js regex>" | --file "<rel>") [--only-untouched] [--batch N] [--dry-run]
//   node asset-ledger.mjs verify        # exit 1 if any SRC file is missing from ledger or still UNTOUCHED
//   node asset-ledger.mjs next          # list the next UNTOUCHED batch (smallest batch number with remaining work) summary

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
function findRoot(start) {
  let d = start;
  for (let i = 0; i < 8; i += 1) {
    if (fs.existsSync(path.join(d, 'assets', 'fresh untouched assets')) && fs.existsSync(path.join(d, 'iron_aether_swarm_pack'))) return d;
    const up = path.dirname(d);
    if (up === d) break;
    d = up;
  }
  throw new Error('ROOT not found from ' + start);
}
const ROOT = findRoot(HERE);
const SRC = path.join(ROOT, 'assets', 'fresh untouched assets');
const LEDGER = path.join(ROOT, 'iron_aether_swarm_pack', 'pass1_assets', 'asset_ledger.json');
const STATUSES = ['UNTOUCHED', 'SYNCED', 'COMPATIBLE_OPTIONAL', 'RETIRED', 'REFERENCE'];

function walk(dir, base = dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, base, out);
    else if (e.isFile()) out.push(path.relative(base, p).split(path.sep).join('/'));
  }
  return out;
}
function load() { return JSON.parse(fs.readFileSync(LEDGER, 'utf8')); }
function save(l) { l.updated_at = new Date().toISOString(); fs.writeFileSync(LEDGER, JSON.stringify(l)); }
function parseArgs(argv) {
  const o = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const k = a.slice(2);
      if (['list', 'dry-run', 'only-untouched'].includes(k)) o[k] = true;
      else o[k] = argv[++i];
    } else o._.push(a);
  }
  return o;
}

const cmd = process.argv[2];
const o = parseArgs(process.argv.slice(3));
const ledger = load();

function counts(entries) {
  const c = Object.fromEntries(STATUSES.map(s => [s, 0]));
  for (const e of entries) c[e.status] = (c[e.status] || 0) + 1;
  return c;
}

if (cmd === 'status' || cmd === 'next') {
  const all = Object.entries(ledger.files);
  const c = counts(all.map(([, v]) => v));
  const total = all.length;
  const done = total - c.UNTOUCHED;
  console.log(`LEDGER files=${total}  done=${done}  UNTOUCHED=${c.UNTOUCHED}  (${((done / total) * 100).toFixed(1)}% burnt down)`);
  console.log(`  SYNCED=${c.SYNCED}  COMPATIBLE_OPTIONAL=${c.COMPATIBLE_OPTIONAL}  RETIRED=${c.RETIRED}  REFERENCE=${c.REFERENCE}`);
  const byBatch = new Map();
  for (const [p, e] of all) {
    const b = e.batch ?? 99;
    if (!byBatch.has(b)) byBatch.set(b, { total: 0, untouched: 0, lane: e.lane, packs: new Set() });
    const s = byBatch.get(b);
    s.total += 1; if (e.status === 'UNTOUCHED') s.untouched += 1;
    s.packs.add(p.split('/').slice(0, 2).join(' / '));
  }
  console.log('  batch | untouched/total | lane | packs');
  for (const b of [...byBatch.keys()].sort((a, z) => a - z)) {
    const s = byBatch.get(b);
    if (cmd === 'next' && s.untouched === 0) continue;
    console.log(`  ${String(b).padStart(5)} | ${String(s.untouched).padStart(5)}/${String(s.total).padEnd(5)} | ${s.lane} | ${s.packs.size} pack(s)`);
    if (cmd === 'next') for (const pk of [...s.packs].sort()) console.log(`          - ${pk}`);
  }
  if (cmd === 'next') {
    const nb = [...byBatch.entries()].filter(([, s]) => s.untouched > 0).sort((a, z) => a[0] - z[0])[0];
    if (!nb) console.log('NOTHING LEFT — backlog is 0.');
    else {
      const ex = all.filter(([, e]) => (e.batch ?? 99) === nb[0] && e.status === 'UNTOUCHED').slice(0, 8).map(([p]) => '    ' + p).join('\n');
      console.log(`NEXT BATCH = ${nb[0]} (${nb[1].untouched} untouched). Examples:\n${ex}`);
    }
  }
  if (o.pack || o.batch) {
    const rows = all.filter(([p, e]) => (!o.pack || p.toLowerCase().includes(String(o.pack).toLowerCase()) || e.pack.toLowerCase().includes(String(o.pack).toLowerCase())) && (!o.batch || String(e.batch) === String(o.batch)));
    const pc = counts(rows.map(([, v]) => v));
    console.log(`FILTER pack="${o.pack || ''}" batch="${o.batch || ''}" -> ${rows.length} files`, JSON.stringify(pc));
    if (o.list) for (const [p, e] of rows.slice(0, 60)) console.log(`  [${e.status}] b${e.batch} ${e.lane}  ${p}`);
  }
} else if (cmd === 'set') {
  const status = String(o.status || '').toUpperCase();
  if (!STATUSES.includes(status) || status === 'UNTOUCHED') { console.error('set: --status must be SYNCED | COMPATIBLE_OPTIONAL | RETIRED | REFERENCE'); process.exit(2); }
  const reason = o.reason ? String(o.reason) : '';
  if (!reason) { console.error('set: --reason "<why>" is required'); process.exit(2); }
  const re = o.regex ? new RegExp(o.regex) : null;
  let changed = 0;
  for (const [p, e] of Object.entries(ledger.files)) {
    if (o['only-untouched'] && e.status !== 'UNTOUCHED') continue;
    let hit = false;
    if (o.file) hit = p === o.file;
    else if (o.prefix) hit = p.startsWith(o.prefix);
    else if (o.pack) hit = p.toLowerCase().startsWith(String(o.pack).toLowerCase() + '/') || e.pack.toLowerCase().includes(String(o.pack).toLowerCase());
    else if (re) hit = re.test(p);
    if (!hit) continue;
    if (o.batch) e.batch = Number(o.batch);
    if (!o['dry-run']) { e.status = status; e.reason = reason; e.updated_at = new Date().toISOString(); }
    changed += 1;
  }
  if (!o['dry-run'] && changed > 0) save(ledger);
  console.log(`${o['dry-run'] ? 'WOULD SET' : 'SET'} ${changed} file(s) -> ${status} (${reason})`);
} else if (cmd === 'verify') {
  const onDisk = walk(SRC);
  const inLedger = new Set(Object.keys(ledger.files));
  const diskSet = new Set(onDisk);
  const missing = onDisk.filter(p => !inLedger.has(p));
  const extra = [...inLedger].filter(p => !diskSet.has(p));
  const c = counts(Object.values(ledger.files));
  console.log(`VERIFY src_files=${onDisk.length} ledger_files=${inLedger.size} missing_from_ledger=${missing.length} stale_in_ledger=${extra.length} UNTOUCHED=${c.UNTOUCHED}`);
  if (missing.length) console.log('  missing (first 10):', missing.slice(0, 10));
  if (extra.length) console.log('  stale (first 10):', extra.slice(0, 10));
  if (o.list && c.UNTOUCHED) {
    const u = Object.entries(ledger.files).filter(([, e]) => e.status === 'UNTOUCHED').slice(0, 40);
    for (const [p, e] of u) console.log(`  UNTOUCHED b${e.batch} ${e.lane}  ${p}`);
  }
  process.exit(missing.length === 0 && extra.length === 0 && c.UNTOUCHED === 0 ? 0 : 1);
} else {
  console.log('usage: asset-ledger.mjs status|next|set|verify [options]  (see header of this file)');
  process.exit(cmd ? 2 : 0);
}
