#!/usr/bin/env node
// build_raider_gear.mjs — clothes for the elf and orc raiders: the CC0 Ranger outfit parts, moved to each creature's
// bind pose, pushed clear of its body and dyed to vertex colour. No creature geometry ends up in the output.
//
// Usage (from ASSETS): node tools/asset-pipeline/build_raider_gear.mjs   -> models/raider_gear/<species>_gear_lod0.glb
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { hex } from './lib/meshkit.mjs';
import { Merge, fitOver, loadBody } from './lib/bodykit.mjs';
import { writeCharacter } from './lib/skinned.mjs';

const ASSETS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PARTS = path.join(ASSETS, 'fresh untouched assets', '3D Models', 'Modular Character Outfits - Fantasy', 'Exports', 'glTF (Godot-Unreal)', 'Modular Parts');
const OUT = path.join(ASSETS, 'models', 'raider_gear');
const LEATHER = hex('#4b3a2e'), CLOTH = hex('#39413f'), IRON = hex('#5d6066'), BONE = hex('#8f866f');
const M = (p) => `Male_Ranger_${p}`, F = (p) => `Female_Ranger_${p}`;
const SETS = {
  elf_female: [[F('Body'), CLOTH], [F('Legs'), LEATHER], [F('Feet_Boots'), LEATHER], [F('Body_Belts'), BONE], [F('Acc_Pauldrons'), IRON]],
  elf_male: [[M('Body'), CLOTH], [M('Legs'), LEATHER], [M('Feet_Boots'), LEATHER], [M('Body_Belts'), BONE], [M('Acc_Pauldron'), IRON]],
  orc_male: [[M('Body'), LEATHER], [M('Legs'), CLOTH], [M('Feet_KneePads'), IRON], [M('Body_Belts'), BONE], [M('Arms_Bracer'), IRON], [M('Acc_Pauldron'), IRON]],
  orc_female: [[F('Body'), LEATHER], [F('Legs'), CLOTH], [F('Feet_Kneepads'), IRON], [F('Body_Belts'), BONE], [F('Arms_Bracer'), IRON], [F('Acc_Pauldrons'), IRON]],
};

for (const [species, parts] of Object.entries(SETS)) {
  const rigFile = path.join(ASSETS, '..', 'aether', 'assets', 'packs', 'mobs', `${species}.glb`);
  const body = loadBody(rigFile, rigFile).filter((p) => /_(Male|Female)$/.test(p.name)), m = new Merge();
  parts.forEach(([file, dye], layer) => {
    for (const part of loadBody(path.join(PARTS, `${file}.gltf`), rigFile)) {
      fitOver(part, body, /Body$|Legs$/.test(file) ? 0.012 : /Boots/.test(file) ? 0.034 : 0.022);
      m.body(part, (v) => { const k = 0.45 + (v.tex[0] * 0.3 + v.tex[1] * 0.6 + v.tex[2] * 0.1) * 4.0 + layer * 0.02; return [...dye.map((c) => Math.min(0.6, c * k)), 1]; });
    }
  });
  const raw = path.join(OUT, `${species}_raw.glb`);
  writeCharacter(raw, { name: `${species}_gear`, meshes: [[`${species}_gear`, m]], sockets: [], clips: {}, rigFile });
  const r = spawnSync(process.execPath, [path.join(ASSETS, 'tools', 'asset-pipeline', 'lod.mjs'), '--in', raw, '--out-dir', OUT, '--id', `${species}_gear`, '--ratios', '0.5'], { encoding: 'utf8' });
  console.log(r.stdout.split('\n').filter((l) => /PASS|FAIL|ERROR/.test(l)).join('\n'), r.stderr);
  if (r.status) process.exit(1);
  fs.rmSync(raw);
}
