#!/usr/bin/env node
// check-catalog.mjs — validate aether/data/asset_catalog.json: schema v2 keys, res://assets/ paths, files on disk.
// `vfx_extra` may also point at res://fire_rain/ (that pack hard-codes its own root).
//
// Usage (from ASSETS): node tools/asset-pipeline/check-catalog.mjs      -> "CATALOG OK <n> roles", exit 0
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const GAME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'aether');
const catalog = JSON.parse(fs.readFileSync(path.join(GAME, 'data', 'asset_catalog.json'), 'utf8'));
const BIOMES = ['SUNLIT_WILDS', 'BASALT_CANYONS', 'CRYSTAL_HIGHLANDS', 'ASH_RIFT'];
const GIMMICKS = ['BILE_TICK', 'HOOK_HARPY', 'MIRROR_SENTINEL', 'RIFT_LEECH_JUGGERNAUT', 'SIEGE_BREACHER', 'VOID_HUNTER'];
const MODULES = ['REINFORCED_WALL', 'CATWALK_FLOOR', 'RAMP_45', 'KINETIC_JUMP_PAD', 'ARC_AUTO_TURRET', 'AETHER_CAPACITOR', 'REPULSOR_BUMPER', 'TARGETING_PYLON'];
const AUDIO = ['repulsor', 'missile', 'unibeam', 'slam', 'sonic_boom', 'gore_splat', 'wall_splat', 'build_snap', 'alarm_klaxon', 'boss_roar', 'stem_calm', 'stem_combat', 'stem_cataclysm'];
const REQUIRED = [
  'hero_iron_man', 'jarvis_companion', 'boss_colossus', 'compound', 'animations.humanoid_base',
  ...BIOMES.flatMap((b) => [`mobs.${b}`, `poi.${b}`, `world_props.${b}`]),
  ...GIMMICKS.map((g) => `mobs.gimmicks.${g}`),
  ...MODULES.map((m) => `building.${m}`),
];

const errors = [];
const lookup = (key) => key.split('.').reduce((node, part) => node?.[part], catalog);
if (catalog.schema_version !== 2) errors.push(`schema_version is ${catalog.schema_version}, expected 2`);
for (const key of REQUIRED) {
  const value = lookup(key);
  if (!(typeof value === 'string' && value) && !(Array.isArray(value) && value.length > 0)) errors.push(`missing role ${key}`);
}
for (const tag of AUDIO) if (catalog.audio?.[tag] === undefined) errors.push(`missing audio tag ${tag} (null = synthesized)`);
if (typeof catalog.vfx !== 'object' || catalog.vfx === null) errors.push('vfx must be an object');

let roles = 0;
let paths = 0;
function walk(node, key) {
  if (key === 'schema_version') return;
  if (node === null) { roles += 1; return; }
  if (typeof node === 'object' && !Array.isArray(node)) {
    for (const [k, v] of Object.entries(node)) walk(v, key ? `${key}.${k}` : k);
    return;
  }
  roles += 1;
  for (const p of Array.isArray(node) ? node : [node]) {
    paths += 1;
    const rootOk = typeof p === 'string' && (p.startsWith('res://assets/') || (key.startsWith('vfx_extra.') && p.startsWith('res://fire_rain/')));
    if (!rootOk) errors.push(`${key}: bad path ${JSON.stringify(p)}`);
    else if (!fs.existsSync(path.join(GAME, p.slice('res://'.length)))) errors.push(`${key}: file not found ${p}`);
  }
}
walk(catalog, '');
for (const e of errors) console.error(`CATALOG ERROR ${e}`);
console.log(errors.length === 0 ? `CATALOG OK ${roles} roles (${paths} paths)` : `CATALOG FAIL ${errors.length} error(s)`);
process.exit(errors.length === 0 ? 0 : 1);
