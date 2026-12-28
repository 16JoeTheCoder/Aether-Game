// build_water.mjs — Pair F3 (Water / Sea prop set) builder entry.
// Usage: node assets/tools/asset-pipeline/pairs/f3-water/build_water.mjs [all | <key> | <asset_id>]
//   keys: shipwreck | arch | seastack | dock | lily | statue | debris | buoy | obelisk | coral
// Each asset lives in ./assets/<module>.mjs and exports DEF { id, rootName, kind, name, budget,
// lod1Budget, lodDist, glowEmissive?, meta, build }; this file emits layer-1 intermediates,
// Godot GLBs (+ authored LOD1 packed with gltfpack -noq -kn -km -si 1.0), .tscn and .json.
import { emitAsset, reportRow } from './lib_water.mjs';

const MODULES = {
  shipwreck: './assets/shipwreck.mjs',
  arch: './assets/arch_ruin.mjs',
  seastack: './assets/sea_stack.mjs',
  dock: './assets/dock_ruin.mjs',
  lily: './assets/lily_cluster.mjs',
  statue: './assets/statue_head.mjs',
  debris: './assets/driftwood.mjs',
  buoy: './assets/buoy.mjs',
  obelisk: './assets/obelisk.mjs',
  coral: './assets/coral.mjs',
};
export const ORDER = Object.keys(MODULES);

export async function loadDef(key) {
  const mod = await import(MODULES[key]);
  return mod.DEF;
}

export async function run(which = 'all') {
  const keys = which === 'all' ? ORDER : ORDER.filter((k) => k === which);
  if (!keys.length) {
    // also accept full asset ids
    for (const k of ORDER) {
      const d = await loadDef(k);
      if (d.id === which) keys.push(k);
    }
  }
  if (!keys.length) throw new Error(`unknown asset '${which}' (keys: ${ORDER.join(', ')} | all)`);
  const out = [];
  for (const key of keys) {
    const d = await loadDef(key);
    const r = await emitAsset({ ...d, generator: `aether f3-water build (${key})` });
    out.push(r); reportRow(r, d.budget);
  }
  return out;
}

import path from 'node:path';
import { pathToFileURL } from 'node:url';
const isMain = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isMain) {
  run(process.argv[2] || 'all').catch((e) => { console.error(e); process.exit(1); });
}
