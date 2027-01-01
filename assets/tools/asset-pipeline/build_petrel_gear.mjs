#!/usr/bin/env node
// build_petrel_gear.mjs — what comes out of Petrel's suit in a fight. Code only: vertex colour, no textures, no Blender.
//
//   petrel_unibooster_lod0.glb   ring drive that closes round both straight legs. Axis +Y (thrust leaves along -Y).
//                                Nodes: petrel_unibooster (glowing inner race) > HalfL, HalfR (armoured shells with
//                                three nozzles each, they slide in from the sides).
//   petrel_hatch_lod0.glb        flush missile hatch for one shoulder. +Y leaves the suit, +Z is the hinge side.
//                                Nodes: petrel_hatch (rim and two launch tubes) > Lid (pivot in the hinge).
//
// Usage (from ASSETS): node tools/asset-pipeline/build_petrel_gear.mjs
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Part, writeProp } from './lib/props.mjs';

const ASSETS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ASSETS, 'models', 'petrel');
// Navy = paint, bone = accent, tangerine = lantern: hero_armor.gdshader recolours them with the livery.
const NAVY = '#1b3c66', NAVY_D = '#142d4d', BONE = '#d6cdb0', STEEL = '#59616c', DARK = '#23272d', GLOW = '#ff8a3a';
const R = 0.275;

function unibooster() {
  const race = new Part('race');
  race.ring({ R: R - 0.028, seg: 36, section: [[-0.008, -0.02], [0.008, -0.02], [0.008, 0.02], [-0.008, 0.02]], color: GLOW });
  const halves = [[1, 'HalfL'], [-1, 'HalfR']].map(([side, name]) => {
    const p = new Part(name);
    const mid = side * 90; // angle 0 looks along +Z, 90 along +X (his left)
    const arc = (r, section, color, a = 84, seg = 14) => p.ring({ R: r, seg, a0: mid - a, a1: mid + a, section, color });
    arc(R, [[-0.016, -0.055], [0.026, -0.045], [0.04, 0.0], [0.026, 0.05], [-0.016, 0.06]], ({ side: s }) => (s === 1 || s === 2 ? NAVY : DARK));
    arc(R + 0.03, [[-0.012, 0.018], [0.014, 0.012], [0.014, -0.012], [-0.012, -0.018]], BONE, 60, 10);
    arc(R + 0.008, [[-0.02, 0.052], [0.02, 0.047], [0.012, 0.066], [-0.014, 0.07]], STEEL, 82, 14);
    for (const a of [-56, 0, 56]) {
      const t = ((mid + a) * Math.PI) / 180;
      const at = [Math.sin(t) * (R + 0.014), 0, Math.cos(t) * (R + 0.014)];
      p.lathe({ at, seg: 10, profile: [[0.02, -0.06], [0.044, -0.13], [0.05, -0.13], [0.043, -0.04], [0.036, 0.045], [0.02, 0.075], [0, 0.08]].slice(0, 7), color: ({ band }) => (band <= 0 ? GLOW : band <= 2 ? STEEL : NAVY_D) });
      // Clamp arm towards the leg.
      const inner = [Math.sin(t) * 0.17, 0, Math.cos(t) * 0.17];
      p.tube({ points: [[at[0] * 0.95, 0.01, at[2] * 0.95], [inner[0], 0.02, inner[2]]], radii: [0.018, 0.011], seg: 5, color: STEEL });
    }
    return p;
  });
  return [race, ...halves];
}

function hatch() {
  const rim = new Part('rim');
  for (const [size, at] of [[[0.014, 0.016, 0.16], [0.061, 0, 0]], [[0.014, 0.016, 0.16], [-0.061, 0, 0]], [[0.108, 0.016, 0.014], [0, 0, 0.073]], [[0.108, 0.016, 0.014], [0, 0, -0.073]]]) {
    rim.box({ size, at, bevel: 0.004, color: STEEL });
  }
  rim.box({ size: [0.108, 0.006, 0.132], at: [0, -0.008, 0], color: DARK });
  for (const x of [-0.027, 0.027]) {
    for (const z of [-0.032, 0.03]) {
      rim.ring({ at: [x, 0.0, z], R: 0.018, seg: 10, section: [[-0.003, -0.008], [0.004, -0.008], [0.004, 0.006], [-0.003, 0.006]], color: DARK });
      rim.lathe({ at: [x, -0.006, z], seg: 8, profile: [[0.014, 0], [0.012, 0.006], [0, 0.009]], color: GLOW });
    }
  }
  const lid = new Part('Lid', [0, 0.008, 0.066]);
  lid.extrude({ poly: [[-0.055, -0.066], [0.055, -0.066], [0.055, 0.048], [0.043, 0.066], [-0.043, 0.066], [-0.055, 0.048]], depth: 0.012, bevel: 0.004, rot: [90, 0, 0], at: [0, 0.014, 0], color: NAVY });
  lid.box({ size: [0.05, 0.004, 0.02], at: [0, 0.0205, -0.042], bevel: 0.0015, color: BONE });
  return [rim, lid];
}

fs.mkdirSync(OUT, { recursive: true });
let failed = false;
for (const [id, parts] of [['petrel_unibooster', unibooster()], ['petrel_hatch', hatch()]]) {
  const raw = path.join(OUT, `raw_${id}.glb`);
  writeProp(raw, id, parts);
  const r = spawnSync(process.execPath, [path.join(ASSETS, 'tools', 'asset-pipeline', 'lod.mjs'), '--in', raw, '--out-dir', OUT, '--id', id, '--ratios', '1.0'], { stdio: 'inherit' });
  failed ||= r.status !== 0;
  fs.rmSync(raw, { force: true });
}
process.exit(failed ? 1 : 0);
