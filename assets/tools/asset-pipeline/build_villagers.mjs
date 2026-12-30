#!/usr/bin/env node
// build_villagers.mjs — clothes, hats and carried tools for the elf, orc and human villagers (aether/data/people.json):
// pack outfit parts moved to each wearer's bind pose and dyed to vertex colour, plus small meshkit parts. No body
// geometry ends up in the output. One GLB per role with <id>_gear and <id>_tool.
//
// Usage (from ASSETS): node tools/asset-pipeline/build_villagers.mjs [id ...]
//   -> models/villagers/ and aether/assets/models/villagers/<id>_{gear,tool}_lod0.glb
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { getAccessorRows, readGlb, writeGlb } from './lib/glb.mjs';
import { Model, add, hex, mul, norm, sub } from './lib/meshkit.mjs';
import { Merge, fitOver, loadBody } from './lib/bodykit.mjs';
import { writeCharacter } from './lib/skinned.mjs';

const ASSETS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const GAME = path.join(ASSETS, '..', 'aether');
const SOURCE = path.join(ASSETS, 'fresh untouched assets', '3D Models');
const PARTS = path.join(SOURCE, 'Modular Character Outfits - Fantasy', 'Exports', 'glTF (Godot-Unreal)', 'Modular Parts');
const BASE = path.join(SOURCE, 'Universal Base Characters');
const HAIR = path.join(BASE, 'Hairstyles', 'Rigged to Head Bone', 'glTF (Godot -Unreal)');
const OUT = path.join(ASSETS, 'models', 'villagers');
const DEST = path.join(GAME, 'assets', 'models', 'villagers');
const people = JSON.parse(fs.readFileSync(path.join(GAME, 'data', 'people.json')));
const WOOD = hex('#8a5e36'), IRON = hex('#8d929c'), DARK = hex('#4a3322'), GOLD = hex('#d9b454'), LEAF = hex('#6fae54'), BREAD = hex('#d99a48'), HIDE = hex('#e6d3a8'), RED = hex('#b23c30');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'villagers_'));
fs.mkdirSync(DEST, { recursive: true });

/** The wearer's body as a GLB (the skeleton writeCharacter copies); the human ones are .gltf in the download. */
function rigOf(body) {
  if (body.startsWith('elf') || body.startsWith('orc')) return path.join(GAME, people.bodies[body].replace('res://', ''));
  const file = path.join(BASE, 'Base Characters', 'Godot - UE', path.basename(people.bodies[body]));
  const out = path.join(tmp, `${body}.glb`);
  const json = JSON.parse(fs.readFileSync(file));
  const bin = fs.readFileSync(path.join(path.dirname(file), json.buffers[0].uri));
  delete json.buffers[0].uri;
  writeGlb(out, json, bin);
  return out;
}

function bind(rigFile) {
  const { json, bin } = readGlb(rigFile), skin = json.skins[0];
  return new Map(getAccessorRows(json, bin, skin.inverseBindMatrices).map((m, i) => {
    const R = [[m[0], m[4], m[8]], [m[1], m[5], m[9]], [m[2], m[6], m[10]]];
    return [json.nodes[skin.joints[i]].name, [0, 1, 2].map((k) => -(R[0][k] * m[12] + R[1][k] * m[13] + R[2][k] * m[14]))];
  }));
}

/** Where things sit on this wearer: head box, chest and belly fronts, waist, hands. */
function measure(body, J) {
  const all = body.flatMap((p) => p.verts);
  const head = all.filter((v) => v.bone === 'Head');
  const lo = [0, 1, 2].map((k) => Math.min(...head.map((v) => v.p[k]))), hi = [0, 1, 2].map((k) => Math.max(...head.map((v) => v.p[k])));
  const front = (y, wide) => Math.max(...all.filter((v) => Math.abs(v.p[1] - y) < 0.05 && Math.abs(v.p[0]) < wide).map((v) => v.p[2]));
  const back = (y) => Math.min(...all.filter((v) => Math.abs(v.p[1] - y) < 0.05 && Math.abs(v.p[0]) < 0.12).map((v) => v.p[2]));
  const hand = (s) => add(J.get(`hand_${s}`), mul(sub(J.get(`middle_01_${s}`), J.get(`hand_${s}`)), 0.8));
  // The skull without ears or hair tips: the middle of the head vertices around the crown.
  const crown = head.filter((v) => v.p[1] > hi[1] - 0.09);
  const wide = Math.min(0.125, Math.max(...crown.map((v) => Math.abs(v.p[0]))));
  const mid = (Math.min(...crown.map((v) => v.p[2])) + Math.max(...crown.map((v) => v.p[2]))) / 2;
  return { top: hi[1], mid, r: wide, eye: lo[1] + (hi[1] - lo[1]) * 0.55, waist: J.get('pelvis')[1] + 0.07, chest: J.get('spine_03')[1], front, back, hand };
}

function hat(m, kind, color, a) {
  const y = a.top, c = [0, 0, a.mid], r = a.r + 0.015, up = [0, 1, 0], at = (h) => add(c, [0, h, 0]);
  m.begin('Head');
  if (kind === 'straw') m.lathe(at(y - 0.075), up, [[0, r + 0.17, color], [0.015, r + 0.16, color], [0.03, r, color], [0.05, r, RED], [0.11, r * 0.75, color], [0.13, 0, color]], 14);
  if (kind === 'brim') { m.lathe(at(y - 0.065), up, [[0, r + 0.12, color], [0.02, r + 0.11, color], [0.03, r, color], [0.05, r, GOLD], [0.12, r * 0.9, color], [0.14, 0, color]], 14); m.sphere(add(at(y + 0.09), [r, 0, -0.02]), [0.025, 0.11, 0.05], HIDE, 7, 5); }
  if (kind === 'helm') { m.lathe(at(y - 0.085), up, [[0, r + 0.07, color], [0.02, r + 0.065, color], [0.03, r + 0.01, color], [0.11, r * 0.8, color], [0.15, 0.015, color], [0.19, 0, IRON]], 14); }
  if (kind === 'toque') m.lathe(at(y - 0.06), up, [[0, r, color], [0.1, r * 0.95, color], [0.13, r * 1.25, color], [0.2, r * 1.15, color], [0.23, 0, color]], 12);
  if (kind === 'scarf') m.lathe(at(y - 0.08), up, [[0, r + 0.012, color], [0.06, r, color], [0.11, r * 0.65, color], [0.125, 0, color]], 12);
  if (kind === 'circlet' || kind === 'band' || kind === 'flowers' || kind === 'horns' || kind === 'feathers') m.lathe(at(y - 0.07), up, [[0, r + 0.006, color], [0.018, r + 0.012, color], [0.034, r + 0.004, color]], 16);
  if (kind === 'circlet') m.sphere(at(y - 0.04).map((v, k) => (k === 2 ? v + r : v)), 0.028, hex('#8fe0c0'), 8, 6);
  if (kind === 'flowers') for (let i = 0; i < 9; i += 1) { const t = (i / 9) * 2 * Math.PI; m.sphere(add(at(y - 0.045), [Math.sin(t) * (r + 0.015), 0, Math.cos(t) * (r + 0.015)]), 0.032, [color, hex('#fff2a0'), hex('#f4f4ff')][i % 3], 7, 5); }
  if (kind === 'horns') for (const s of [-1, 1]) m.lathe(add(at(y - 0.05), [s * r, 0, 0]), norm([s, 0.9, 0]), [[0, 0.04, color], [0.09, 0.026, color], [0.18, 0, color]], 8);
  if (kind === 'feathers') for (const s of [-1, 0, 1]) m.lathe(add(at(y - 0.04), [s * 0.05, 0, -r]), norm([s * 0.4, 1, -0.45]), [[0, 0.008, color], [0.07, 0.035, color], [0.17, 0.028, s ? color : RED], [0.24, 0, color]], 6);
}

function apron(m, color, a) {
  m.begin('spine_02');
  const chest = a.chest - 0.02, waist = a.waist;
  m.box([0, (chest + waist) / 2, Math.max(a.front(chest, 0.1), a.front(waist, 0.1)) + 0.028], [0.1, (chest - waist) / 2, 0.008], 0.004, color);
  m.begin('pelvis');
  m.box([0, waist - 0.17, a.front(waist - 0.12, 0.1) + 0.05], [0.14, 0.19, 0.008], 0.004, color);
  m.box([0, waist, a.front(waist, 0.1) + 0.04], [0.17, 0.022, 0.012], 0.006, DARK);
}

/** Held things. Grips run forward (+z) through the fist; poles run along the arm, so they stand upright at rest. */
function tool(m, kind, a) {
  const R = a.hand('r'), L = a.hand('l'), fwd = [0, 0, 1];
  const rod = (bone, from, axis, length, radius, color) => { m.begin(bone); m.lathe(from, axis, [[0, 0, color], [0.001, radius, color], [length, radius, color], [length + 0.001, 0, color]], 7); };
  const armUp = (s) => norm(sub(a.hand(s), [a.hand(s)[0] * 2, a.hand(s)[1], a.hand(s)[2]]));
  const pole = (s, head) => {
    const at = add(a.hand(s), [0, 0, 0.06]), up = armUp(s);
    rod(`hand_${s}`, add(at, mul(up, -0.72)), up, 1.72, 0.02, WOOD);
    head(add(at, mul(up, 1.0)), up);
  };
  const shield = (color) => { const c = add(L, [-0.05, 0, 0.09]); m.begin('hand_l'); m.lathe(c, fwd, [[0, 0, DARK], [0.001, 0.26, DARK], [0.03, 0.26, color], [0.05, 0.19, color], [0.075, 0.07, IRON], [0.09, 0, IRON]], 16); };
  if (kind === 'glaive') pole('r', (p, up) => { m.lathe(p, up, [[0, 0.02, GOLD], [0.05, 0.06, hex('#cfe8d8')], [0.3, 0, hex('#cfe8d8')]], 6); m.sphere(p, 0.035, LEAF, 8, 6); });
  if (kind === 'spear' || kind === 'spear_shield') pole('r', (p, up) => { m.lathe(p, up, [[0, 0.02, RED], [0.06, 0.05, IRON], [0.24, 0, IRON]], 6); });
  if (kind === 'spear_shield') shield(hex('#3a5ea8'));
  if (kind === 'axe_shield') {
    rod('hand_r', add(R, [0, 0, -0.14]), fwd, 0.66, 0.024, WOOD);
    m.box(add(R, [0, 0.07, 0.42]), [0.018, 0.11, 0.09], 0.01, IRON);
    shield(hex('#b23c30'));
  }
  if (kind === 'hammer') { rod('hand_r', add(R, [0, 0, -0.1]), fwd, 0.46, 0.022, WOOD); m.box(add(R, [0, 0, 0.38]), [0.06, 0.11, 0.065], 0.015, IRON); }
  if (kind === 'hoe') { rod('hand_r', add(R, [0, 0, -0.55]), fwd, 1.35, 0.019, WOOD); m.box(add(R, [0, -0.075, 0.79]), [0.09, 0.08, 0.012], 0.005, IRON); }
  if (kind === 'ladle') { rod('hand_r', add(R, [0, 0, -0.08]), fwd, 0.42, 0.014, IRON); m.sphere(add(R, [0, -0.02, 0.38]), [0.065, 0.045, 0.065], IRON, 10, 6); }
  if (kind === 'can') {
    const c = add(R, [0, -0.11, 0.04]); m.begin('hand_r');
    m.lathe(add(c, [0, -0.09, 0]), [0, 1, 0], [[0, 0, IRON], [0.001, 0.095, hex('#5f9ab0')], [0.17, 0.085, hex('#5f9ab0')], [0.171, 0, IRON]], 12);
    rod('hand_r', add(c, [0, -0.01, 0.07]), norm([0, 0.55, 1]), 0.22, 0.016, IRON);
    m.box(add(R, [0, 0, 0]), [0.012, 0.035, 0.07], 0.006, DARK);
  }
  if (kind === 'loaf') { m.begin('hand_l'); m.sphere(add(L, [0, 0.02, 0.06]), [0.09, 0.07, 0.19], BREAD, 10, 7); }
  if (kind === 'cloth') { rod('hand_l', add(L, [0, 0.02, -0.2]), fwd, 0.5, 0.07, hex('#d86a8a')); rod('hand_l', add(L, [0, 0.02, -0.24]), fwd, 0.58, 0.014, WOOD); }
  if (kind === 'satchel') {
    m.begin('pelvis'); const y = a.waist - 0.13, z = a.front(y, 0.15) + 0.02;
    m.box([0.2, y, z], [0.09, 0.1, 0.055], 0.025, hex('#9a6a34')); m.box([0.2, y + 0.06, z + 0.02], [0.095, 0.05, 0.045], 0.02, DARK); m.sphere([0.2, y + 0.02, z + 0.07], 0.022, GOLD, 8, 6);
  }
  if (kind === 'lute') {
    m.begin('spine_02'); const y = a.waist + 0.12, z = a.front(y, 0.12) + 0.08, neck = norm([1, 0.65, 0]);
    m.sphere([-0.07, y - 0.04, z], [0.15, 0.13, 0.055], hex('#c98a48'), 12, 8);
    rod('spine_02', [-0.02, y, z + 0.02], neck, 0.46, 0.022, DARK);
    m.sphere([-0.07, y - 0.04, z + 0.05], [0.04, 0.04, 0.012], DARK, 8, 5);
  }
  if (kind === 'drum') {
    m.begin('pelvis'); const y = a.waist - 0.1, z = a.front(y, 0.15) + 0.2;
    m.lathe([0, y - 0.13, z], [0, 1, 0], [[0, 0, HIDE], [0.001, 0.17, RED], [0.05, 0.19, GOLD], [0.07, 0.19, RED], [0.21, 0.19, GOLD], [0.23, 0.18, HIDE], [0.27, 0.17, HIDE], [0.271, 0, HIDE]], 14);
    for (const s of ['l', 'r']) { rod(`hand_${s}`, add(a.hand(s), [0, 0, -0.06]), fwd, 0.34, 0.015, WOOD); m.sphere(add(a.hand(s), [0, 0, 0.29]), 0.038, HIDE, 8, 6); }
  }
  if (kind === 'bow') {
    m.begin('hand_l');
    for (let i = 0; i < 8; i += 1) {
      const pt = (k) => { const t = k / 4 - 1; return add(L, [0, 0.16 * (1 - t * t) - 0.02, t * 0.62]); };
      rod('hand_l', pt(i), norm(sub(pt(i + 1), pt(i))), Math.hypot(...sub(pt(i + 1), pt(i))), 0.018, WOOD);
    }
    rod('hand_l', add(L, [0, -0.02, -0.62]), fwd, 1.24, 0.004, HIDE);
    const q = [-0.1, a.chest - 0.12, a.back(a.chest) - 0.09], up = norm([0.4, 1, 0]);
    rod('spine_03', q, up, 0.42, 0.065, hex('#8a4c30'));
    for (const d of [-0.03, 0, 0.035]) rod('spine_03', add(q, add(mul(up, 0.4), [d, 0, d * 0.5])), up, 0.14, 0.009, HIDE);
  }
}

const only = process.argv.slice(2);
for (const [id, role] of Object.entries(people.roles)) {
  if (only.length && !only.includes(id)) continue;
  const rigFile = rigOf(role.body), female = role.body.endsWith('female');
  const full = role.body.startsWith('human') ? path.join(BASE, 'Base Characters', 'Godot - UE', path.basename(people.bodies[role.body])) : rigFile;
  const body = loadBody(full, rigFile).filter((p) => !/hair|eye|brow/i.test(p.name));
  const a = measure(body, bind(rigFile));
  const wear = new Merge(), held = new Model(), extras = new Model();
  role.parts.forEach(([name, dye], layer) => {
    const file = `${female ? 'Female' : 'Male'}_${name}`.replace('Female_Ranger_Acc_Pauldron', 'Female_Ranger_Acc_Pauldrons').replace('Paulodronss', 'Pauldrons').replace('Pauldronss', 'Pauldrons').replace('KneePads', female ? 'Kneepads' : 'KneePads');
    const color = hex(dye);
    for (const part of loadBody(path.join(PARTS, `${file}.gltf`), rigFile)) {
      if (/eye|brow|skin|hair|regular|superhero/i.test(part.name)) continue; // bare skin in the outfit files: the body has its own
      fitOver(part, body, /Body$|Legs$/.test(name) ? (role.body === 'human_female' ? 0.026 : 0.012) : /Feet/.test(name) ? 0.03 : /Hood/.test(name) ? 0.015 : 0.022);
      // The cloth's own light and shade around the dye, so a pale dye stays pale and a dark one dark.
      const mean = part.verts.reduce((s, v) => s + v.tex[0] * 0.3 + v.tex[1] * 0.6 + v.tex[2] * 0.1, 0) / part.verts.length;
      wear.body(part, (v) => { const k = Math.min(1.35, Math.max(0.55, 0.45 + 0.55 * (v.tex[0] * 0.3 + v.tex[1] * 0.6 + v.tex[2] * 0.1) / mean)) + layer * 0.015; return [...color.slice(0, 3).map((c) => Math.min(0.85, c * k)), 1]; });
    }
  });
  if (role.hair) for (const part of loadBody(path.join(HAIR, `${role.hair[0]}.gltf`), rigFile)) wear.body(part, () => [...hex(role.hair[1]), 1], 0.004);
  if (role.hat) hat(extras, role.hat[0], hex(role.hat[1]), a);
  if (role.apron) apron(extras, hex(role.apron), a);
  tool(held, role.tool, a);
  wear.model(extras);
  // One file each: gltfpack may merge two skinned meshes of one file, and the tool must be hidden on its own.
  for (const [kind, mesh] of [['gear', wear], ['tool', new Merge().model(held)]]) {
    const raw = path.join(tmp, `${id}_${kind}_raw.glb`);
    writeCharacter(raw, { name: `${id}_${kind}`, meshes: [[`${id}_${kind}`, mesh]], sockets: [], clips: {}, rigFile });
    const r = spawnSync(process.execPath, [path.join(ASSETS, 'tools', 'asset-pipeline', 'lod.mjs'), '--in', raw, '--out-dir', OUT, '--id', `${id}_${kind}`, '--ratios', kind === 'gear' ? '0.5' : '1.0'], { encoding: 'utf8' });
    console.log(r.stdout.split('\n').filter((l) => /PASS|FAIL|ERROR/.test(l)).join('\n'), r.stderr);
    if (r.status) process.exit(1);
    fs.copyFileSync(path.join(OUT, `${id}_${kind}_lod0.glb`), path.join(DEST, `${id}_${kind}_lod0.glb`));
  }
}
fs.rmSync(tmp, { recursive: true });
