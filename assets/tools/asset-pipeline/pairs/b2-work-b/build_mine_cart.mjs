#!/usr/bin/env node
// build_mine_cart.mjs - Pair B (Work) Wave 2: MINE_CART - static prop, single `intact` state:
// iron-wheeled plank mine cart on a short iron-rail / sleeper section, loaded with bright cyan /
// violet aether crystals (vertex-colour, no textures) on a bed of dark ore rock, iron corner stiles,
// straps + bolts, draw hooks. Prop convention: also emits a top-level mine_cart.tscn alias.
//   node assets/tools/asset-pipeline/pairs/b2-work-b/build_mine_cart.mjs [--no-lod]
import fs from 'node:fs';
import path from 'node:path';
import {
  P, LOD, ColourMesh, rng, hex, mixc, scalec, vary, hash3, eulerBasis, DEG,
  GODOT_MODELS, GATE_MODELS, addBox, addBeam, addBlob, addSpike, addTube, addLathe, addDisc, addCrystal, writeAsset,
} from './lib_work.mjs';

const ASSET_ID = 'mine_cart';
// Aether crystal palettes (linear vertex colours, read as self-lit against the matte soot/iron)
const CYAN = [hex('#0c6f8c'), hex('#22c9e6'), hex('#8ff4ff'), hex('#e8ffff')];
const VIOLET = [hex('#3d2470'), hex('#7350d8'), hex('#b79bff'), hex('#f0e8ff')];
const BLUE = [hex('#1c3f8f'), hex('#3d7bff'), hex('#9fc2ff'), hex('#e9f2ff')];

const bx = (mesh, cx, cy, cz, sx, sy, sz, color, bevel = 0.018, rot = null, edge = null) =>
  addBox(mesh, { center: [cx, cy, cz], size: [sx, sy, sz], bevel, color, edgeColor: edge ?? scalec(color, 1.15), basis: rot ? eulerBasis(rot) : undefined });
const beam = (mesh, a, b, w, h, col, up = [0, 1, 0], bevel = 0.016) =>
  addBeam(mesh, { from: a, to: b, width: w, height: h, bevel, color: col, edgeColor: scalec(col, 1.16), up });
const plankC = (rnd, k) => scalec(mixc(mixc(vary(k ? mixc(P.plank, P.timber, 0.35) : mixc(P.timber, P.timberGrey, 0.25), rnd, 0.09), P.timberGrey, 0.24), P.timberDark, 0.22 + 0.14 * hash3(k, 1.3, 2.1)), 0.9);

// LAYOUT: track along X, pivot ground centre; cart body centred at x = +0.05, wheels on rails z ±0.42
const CX = 0.05;
const RAIL_TOP = 0.175, WHEEL_R = 0.19, AXLE_Y = RAIL_TOP + WHEEL_R; // 0.365
const SIDE_Z = 0.46;

function buildTrack(mesh, rnd) {
  // 5 sleepers across Z
  for (const x of [-1.14, -0.57, 0, 0.57, 1.14]) {
    const c = vary(mixc(P.timberDark, P.timber, 0.12 + 0.22 * rnd()), rnd, 0.08);
    addBox(mesh, { center: [x + (rnd() - 0.5) * 0.04, 0.052, 0], size: [0.21, 0.104, 1.14], bevel: 0, color: c, edgeColor: scalec(P.timber, 1.1), basis: eulerBasis([0, (rnd() - 0.5) * 5, 0]) });
  }
  // 2 iron rails along X (slight wear + rust variation), end caps
  for (const z of [-0.42, 0.42]) {
    addBox(mesh, { center: [0, 0.1375, z], size: [2.62, 0.075, 0.058], bevel: LOD.simple ? 0 : 0.012, color: mixc(P.iron, P.ironRust, 0.32), edgeColor: P.ironLight });
  }
  // ballast: graded half-buried fieldstones + dark gravel patch under the sleepers
  const tones = [hex('#4c463e'), hex('#5a5349'), hex('#665e52'), hex('#3f3b35')];
  for (const [x, z, s, ry] of [[-1.24, 0.58, 0.27, 14], [1.22, -0.6, 0.25, 40], [0.86, 0.63, 0.23, 26], [-0.95, -0.62, 0.21, -18]]) {
    addBox(mesh, { center: [x, 0.06 + s * 0.1, z], size: [s * 1.25, s * 0.62, s * 0.95], bevel: 0, color: vary(tones[Math.floor(rnd() * tones.length)], rnd, 0.08), edgeColor: scalec(tones[2], 1.12), basis: eulerBasis([(rnd() - 0.5) * 16, ry, (rnd() - 0.5) * 12]) });
  }
  if (!LOD.simple) {
    addBlob(mesh, { center: [0, 0, 0], radii: [1.35, 0.055, 0.66], seg: 8, rings: 3, color: mixc(P.ash, P.charMid, 0.35), colorFn: (c, n) => scalec(mixc(P.ash, P.soot, 0.35 + 0.25 * hash3(c[0] * 7, c[1] * 7, c[2] * 7)), 0.9 + 0.16 * n[1]), floor: 0.002 });
  }
}

function buildCart(mesh, rnd) {
  const iron = mixc(P.iron, P.ironRust, 0.22), ironL = mixc(P.ironLight, P.iron, 0.25);
  // wheels on the rails (solid wooden disc wheels with iron tyres + iron hubs), flange rings on the inner side
  for (const x of [CX - 0.36, CX + 0.36]) for (const z of [-0.42, 0.42]) {
    addDisc(mesh, {
      x, y: AXLE_Y, z, R: WHEEL_R, thick: 0.07, axis: 'z', sides: 10, phase: 0.2,
      faceColFn: (i) => vary(i % 2 ? mixc(P.timber, P.timberDark, 0.35) : P.timberDark, rnd, 0.08),
      rimColFn: (i) => vary(iron, rnd, 0.08), hubR: LOD.simple ? 0 : 0.065, hubCol: ironL, hubThick: 0.028,
    });
    if (!LOD.simple) addSpike(mesh, { at: [x, AXLE_Y, z + Math.sign(z) * 0.04], dir: [0, 0, Math.sign(z)], len: 0.075, r: 0.058, sides: 6, color: ironL });
  }
  // axles (iron bars) + axle blocks under the chassis
  for (const x of [CX - 0.36, CX + 0.36]) {
    beam(mesh, [x, AXLE_Y, -0.5], [x, AXLE_Y, 0.5], 0.052, 0.052, mixc(P.iron, P.ironRust, 0.35), [0, 1, 0], 0.008);
    for (const z of [-0.42, 0.42]) bx(mesh, x, 0.425, z * 0.94, 0.15, 0.1, 0.13, vary(P.timberDark, rnd, 0.08), 0);
  }
  // chassis: 2 longitudinal + 2 cross beams
  for (const z of [-0.41, 0.41]) bx(mesh, CX, 0.475, z, 1.62, 0.1, 0.11, vary(mixc(P.timberDark, P.timber, 0.35), rnd, 0.08), 0.018);
  for (const x of [CX - 0.6, CX + 0.6]) bx(mesh, x, 0.47, 0, 0.1, 0.09, 0.96, vary(mixc(P.timberDark, P.timber, 0.25), rnd, 0.08), 0.018);
  // tub floor
  bx(mesh, CX, 0.545, 0, 1.5, 0.05, 0.9, mixc(P.timberDark, P.timber, 0.3), 0.018);

  // plank sides: 2 upright + 1 flared top board per long side (3 each) and per end (3 each)
  const xs = [-2, -1, 0, 1, 2, 3];
  for (const sz of [-1, 1]) {
    const sideRows = [[0.63, 0.455, 0], [0.805, 0.465, 0], [0.985, 0.5, sz * 9]];
    sideRows.forEach(([y, z0, rx], k) => {
      const c = plankC(rnd, k * 2 + (sz > 0 ? 0 : 1));
      addBox(mesh, { center: [CX, y, sz * z0], size: [1.54, 0.195, 0.05], bevel: LOD.simple ? 0 : 0.014, color: c, edgeColor: scalec(c, 1.18), basis: eulerBasis([rx, 0, 0]) });
    });
  }
  for (const sx of [-1, 1]) {
    const endRows = [[0.67, 0.75, 0], [0.985, 0.76, -sx * 9]];
    endRows.forEach(([y, x0, rz], k) => {
      const c = plankC(rnd, k * 2 + (sx > 0 ? 5 : 7));
      addBox(mesh, { center: [CX + sx * x0, y, 0], size: [0.05, y > 0.9 ? 0.195 : 0.34, 0.93], bevel: LOD.simple ? 0 : 0.014, color: c, edgeColor: scalec(c, 1.18), basis: eulerBasis([0, 0, rz]) });
    });
  }
  // corner iron stiles (flared out with the top boards) + iron straps + bolts
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    bx(mesh, CX + sx * 0.755, 0.82, sz * 0.462, 0.055, 0.56, 0.055, vary(iron, rnd, 0.08), 0, [-sz * 6, 0, sx * 6]);
  }
  for (const sz of [-1, 1]) for (const y of [0.72, 0.9]) {
    bx(mesh, CX, y, sz * 0.478, 1.58, 0.052, 0.024, vary(iron, rnd, 0.07), LOD.simple ? 0 : 0.008, [sz * 3, 0, 0]);
    if (!LOD.simple) for (const dx of [-0.56, 0.56]) bx(mesh, CX + dx, y, sz * 0.5, 0.05, 0.05, 0.03, ironL, 0);
  }
  if (!LOD.simple) for (const sx of [-1, 1]) for (const y of [0.72, 0.9]) {
    bx(mesh, CX + sx * 0.765, y, 0, 0.024, 0.052, 0.96, vary(iron, rnd, 0.07), 0, [0, 0, -sx * 3]);
  }
  // draw hooks / coupling loops at both ends (iron) + lifting lip blocks
  for (const sx of [-1, 1]) {
    bx(mesh, CX + sx * 0.785, 0.56, 0, 0.1, 0.09, 0.16, iron, 0);
    beam(mesh, [CX + sx * 0.8, 0.55, 0], [CX + sx * 0.93, 0.5, 0], 0.045, 0.045, mixc(P.iron, P.ironRust, 0.4), [0, 1, 0], 0);
    if (LOD.simple) bx(mesh, CX + sx * 0.92, 0.5, 0, 0.06, 0.14, 0.06, ironL, 0);
    else {
      const pts = [];
      for (let k = 0; k <= 6; k += 1) { const a = (k / 6) * Math.PI * 1.35 + 0.3; pts.push([CX + sx * (0.9 + Math.cos(a) * 0.075), 0.5 + Math.sin(a) * 0.075, 0]); }
      addTube(mesh, { points: pts, radii: 0.022, sides: 4, color: ironL, cap: true });
    }
  }
  // ore bed + dark rock lumps inside the tub
  if (!LOD.simple) addBlob(mesh, { center: [CX, 0.67, 0], radii: [0.7, 0.17, 0.4], seg: 8, rings: 3, color: mixc(P.charMid, hex('#2a2a3a'), 0.4), colorFn: (c, n) => scalec(mixc(P.charMid, hex('#3b3f52'), 0.4 + 0.3 * hash3(c[0] * 6, c[1] * 6, c[2] * 6)), 0.86 + 0.22 * n[1]), floor: 0.58 });
  const rockC = [hex('#34343f'), hex('#444253'), hex('#2a2a33'), hex('#3d3a4a')];
  const rocks = [[CX - 0.42, 0.14, 0.2], [CX + 0.38, -0.16, 0.22], [CX + 0.12, 0.2, 0.17], [CX - 0.18, -0.2, 0.19], [CX + 0.56, 0.12, 0.15], [CX - 0.6, -0.1, 0.16]];
  for (const [ri, [x, z, s]] of rocks.entries()) {
    if (LOD.simple && ri >= 4) continue;
    addBox(mesh, { center: [x, 0.76 + s * 0.12, z], size: [s * 1.25, s * 0.85, s * 1.05], bevel: LOD.simple ? 0 : 0.02, color: vary(rockC[Math.floor(rnd() * rockC.length)], rnd, 0.1), edgeColor: mixc(hex('#5a5870'), hex('#8ff4ff'), 0.2), basis: eulerBasis([(rnd() - 0.5) * 34, rnd() * 180, (rnd() - 0.5) * 30]) });
  }
  // aether crystals: hero crystal + two clusters fanning up out of the ore bed + a violet accent
  const cry = (at, dir, len, r, pal, sides = 6) => addCrystal(mesh, { at, dir, len, r, sides: LOD.simple ? 4 : sides, colors: pal, phase: rnd() * 0.8, taper: 0.66 });
  cry([CX - 0.08, 0.82, -0.06], [0.08, 1, 0.06], 0.86, 0.125, CYAN);
  cry([CX - 0.34, 0.8, 0.1], [-0.38, 1, 0.2], 0.58, 0.095, CYAN);
  cry([CX - 0.22, 0.8, -0.16], [-0.1, 1, -0.5], 0.46, 0.08, BLUE);
  cry([CX - 0.52, 0.78, -0.02], [-0.62, 0.85, 0.1], 0.34, 0.07, VIOLET);
  cry([CX + 0.26, 0.8, 0.06], [0.35, 1, 0.18], 0.62, 0.1, VIOLET);
  cry([CX + 0.42, 0.79, -0.14], [0.58, 0.9, -0.34], 0.42, 0.08, CYAN);
  if (!LOD.simple) {
    cry([CX + 0.16, 0.8, -0.2], [0.05, 1, -0.55], 0.4, 0.075, BLUE);
    cry([CX + 0.58, 0.77, 0.1], [0.75, 0.72, 0.2], 0.3, 0.065, CYAN);
    cry([CX - 0.02, 0.8, 0.24], [0.1, 0.85, 0.66], 0.36, 0.07, VIOLET);
  }
  if (!LOD.simple) {
    cry([CX - 0.46, 0.76, 0.22], [-0.2, 0.6, 0.8], 0.22, 0.05, BLUE);
    cry([CX + 0.3, 0.76, 0.24], [0.4, 0.62, 0.72], 0.24, 0.052, CYAN);
    // tiny crystal chips glowing between the rocks
    for (const [x, z, pal] of [[CX - 0.62, 0.05, VIOLET], [CX + 0.62, -0.02, CYAN], [CX + 0.02, -0.3, BLUE]]) cry([x, 0.78, z], [0.2, 0.9, 0.3], 0.16, 0.04, pal);
  }
  // spilt shard + shards beside the track (grounded)
  addCrystal(mesh, { at: [-1.02, 0.1, 0.6], dir: [0.82, 0.14, 0.42], len: 0.34, r: 0.062, sides: LOD.simple ? 4 : 6, colors: CYAN, phase: 0.3, taper: 0.66 });
  if (!LOD.simple) {
    addCrystal(mesh, { at: [-0.72, 0.1, 0.68], dir: [0.6, 0.1, -0.55], len: 0.22, r: 0.048, sides: 6, colors: VIOLET, phase: 0.5, taper: 0.66 });
    addCrystal(mesh, { at: [0.95, 0.11, -0.66], dir: [0.5, 0.18, -0.7], len: 0.18, r: 0.042, sides: 6, colors: BLUE, phase: 0.2, taper: 0.66 });
  }
  void xs;
}

function buildMineCart() {
  const mesh = new ColourMesh(); const rnd = rng(6601);
  buildTrack(mesh, rnd);
  buildCart(mesh, rnd);
  return {
    mesh, height: 1.75,
    colliders: [
      { center: [CX, 0.62, 0], size: [1.76, 1.24, 1.08], note: 'mine cart body (tub + wheels)' },
      { center: [0, 0.1, 0], size: [2.64, 0.2, 1.3], note: 'sleeper/rail/ballast bed' },
    ],
  };
}

const res = await writeAsset({
  assetId: ASSET_ID, title: 'Mine cart (aether crystal ore cart on rails)', kind: 'prop', rootBase: 'MineCart',
  footprint: { width: 2.86, depth: 1.60, note: 'static prop, single intact state: 2.62 m rail/sleeper section along X, ballast stones + crystal shard spill to z ±0.80; cart tub 1.54 x 0.93 m on 4 iron-tyred wheels, crystals to 1.68 m.' },
  doorDirection: '+X (track axis; static prop, no door)', regionTag: 'temperate_village', lod1Begin: 45.0,
  paletteNote: 'weathered dark timber planks, iron straps/hubs/rails with rust, dark ore rock bed, bright cyan / violet / blue vertex-colour aether crystals (no textures)',
  statesNote: 'static prop: single intact state (no under_construction/damaged/destroyed swap states). Top-level mine_cart.tscn alias points at the intact scene.',
  metaExtra: { prop: true, states_note: 'single intact state', lod_scene_alias: 'res://assets/models/pairs/b2-work-b/mine_cart/mine_cart.tscn' },
  states: [['intact', buildMineCart]],
});
// prop convention: also emit a top-level <id>.tscn alias for the single intact state (Godot + layer-1)
for (const base of [GODOT_MODELS, GATE_MODELS]) {
  const dir = path.join(base, ASSET_ID);
  fs.copyFileSync(path.join(dir, `${ASSET_ID}_intact.tscn`), path.join(dir, `${ASSET_ID}.tscn`));
}
console.log('mine_cart: wrote mine_cart.tscn alias (prop convention)');
void res;
