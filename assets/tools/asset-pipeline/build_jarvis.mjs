#!/usr/bin/env node
// build_jarvis.mjs — build the companion hover-chassis ("Halyard" sentinel, asset id jarvis_companion).
//
// Usage (from assets/): node tools/asset-pipeline/build_jarvis.mjs
// Writes models/jarvis_companion/raw.glb, jarvis_companion_lod0/1/2.glb and rig-ref/jarvis-manifest.json.
// Do not run lod.mjs on raw.glb by hand: LOD1/LOD2 come from lighter sources built here.
//
// An original non-humanoid tow/sentinel drone. +Z front, +X its left, +Y up, metres. Rigid skinning
// (one joint per vertex), vertex colours only, three texture-free materials (hull + two glow colours).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { writeGlb } from './lib/glb.mjs';
import { qMul, roundArray } from './lib/rig.mjs';
import { add, box, corners, curve, detail, gem, lathe, lerp, loft, merge, mirrorX, place, placeQ, plate, qRot, quat, rad, slab, tick } from './lib/jarvis_mesh.mjs';

const ASSETS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ASSETS, 'models', 'jarvis_companion', 'raw.glb');
const MANIFEST = path.join(ASSETS, 'rig-ref', 'jarvis-manifest.json');
const DESIGN = 'Halyard';

// sRGB hex; converted to linear COLOR_0 on write.
const PALETTE = {
  steel: '#97a5b1', steel2: '#66737f', gun: '#4a545e', graph: '#24292f', dark: '#101317',
  teal: '#0a5262', cyan: '#16e4ff', cyanLo: '#0aa6d6', amber: '#ffa312', amberLo: '#e2700a',
};
const GLOW = { cyan: 1, cyanLo: 1, amber: 2, amberLo: 2 };
const MATERIALS = [
  { name: 'halyard_hull', pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0.1, roughnessFactor: 0.62 } },
  { name: 'halyard_glow_cyan', pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 0.4 }, emissiveFactor: [0.01, 0.62, 0.85] },
  { name: 'halyard_glow_amber', pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 0.4 }, emissiveFactor: [0.9, 0.34, 0.01] },
];

// ---------------------------------------------------------------------------
// Skeleton (20 joints)
// ---------------------------------------------------------------------------
const finQ = (tilt, roll) => qMul(quat(0, 0, roll), quat(tilt, 0, 0));
const REST_FIN = { c: [-60, 0], l: [-72, -25], r: [-72, 25] };
const J = {}; // name -> { index, parent, t, q, wt, wq }
function joint(name, parent, t, q = [0, 0, 0, 1]) {
  const p = parent ? J[parent] : { wt: [0, 0, 0], wq: [0, 0, 0, 1] };
  J[name] = { index: Object.keys(J).length, parent, t, q, wt: add(p.wt, qRot(p.wq, t)), wq: qMul(p.wq, q) };
}
joint('root', null, [0, 0, 0]);
joint('chassis', 'root', [0, 0.52, 0]);
joint('sensor_head', 'chassis', [0, 0.165, 0.235]);
joint('sensor_iris', 'sensor_head', [0, -0.012, 0.15]);
joint('gyro_core', 'chassis', [0, 0.185, -0.06]);
joint('gyro_ring', 'chassis', [0, 0.185, -0.06]);
for (const [s, x] of [['c', 0], ['l', 0.062], ['r', -0.062]]) {
  joint(`fin_${s}_1`, 'chassis', [x, x ? 0.115 : 0.135, -0.235], finQ(...REST_FIN[s]));
  joint(`fin_${s}_2`, `fin_${s}_1`, [0, 0.185, 0], quat(8));
}
for (const [s, x] of [['l', 1], ['r', -1]]) {
  joint(`rail_arm_${s}_1`, 'chassis', [0.3 * x, 0.035, -0.02]);
  joint(`rail_arm_${s}_2`, `rail_arm_${s}_1`, [0.105 * x, -0.03, 0.04]);
}
joint('thruster_ring', 'chassis', [0, -0.185, -0.03]);
joint('ventral_ring', 'chassis', [0, -0.265, -0.03]);
joint('drone_bay_l', 'chassis', [0.185, 0.02, -0.25], quat(0, -24, 0));
joint('drone_bay_r', 'chassis', [-0.185, 0.02, -0.25], quat(0, 24, 0));

const SOCKETS = {
  Socket_SensorEye: ['sensor_head', [0, -0.012, 0.185]],
  Socket_RailArmL: ['rail_arm_l_2', [0, 0, 0.44]],
  Socket_RailArmR: ['rail_arm_r_2', [0, 0, 0.44]],
  Socket_PrismCore: ['chassis', [0, 0.3, -0.2]],
  Socket_VentralTractor: ['ventral_ring', [0, -0.06, 0]],
  Socket_ThrusterRing: ['thruster_ring', [0, -0.04, 0]],
  Socket_DroneBayL: ['drone_bay_l', [0.02, 0.0, -0.13]],
  Socket_DroneBayR: ['drone_bay_r', [-0.02, 0.0, -0.13]],
};

// ---------------------------------------------------------------------------
// Geometry (each part is authored in its joint's local space)
// ---------------------------------------------------------------------------
let PARTS = [];
const on = (name, ...parts) => PARTS.push([name, merge(...parts)]);
const fine = (...parts) => (detail.level === 2 ? [] : parts); // trim that disappears at LOD2 distance
const both = (stem, tail, part) => { on(`${stem}_l${tail}`, part); on(`${stem}_r${tail}`, mirrorX(part)); };
const spow = (x, p) => Math.sign(x) * Math.abs(x) ** p;
const ringSection = (R, w, h, b) => [[R - w + b, h], [R + w - b, h], [R + w, h - b], [R + w, -h + b], [R + w - b, -h], [R - w + b, -h], [R - w, -h + b], [R - w, h - b]];
const glowSection = (R, w, h) => [[R - w, h], [R + w, h], [R + w * 0.7, -h], [R - w * 0.7, -h]];
const spin = (count, make, phase = 0) => Array.from({ length: count }, (_, k) => place(make(k), [0, 0, 0], [0, phase + (360 * k) / count, 0]));
const FWD = [90, 0, 0]; // turns a +y lathe to face +z

function model() {
// Hull: boxy lofted pod, dark under-body with floating armour plates.
const hullShape = curve([[-0.34, 0.085, 0.06, 0.02], [-0.27, 0.142, 0.1, 0.012], [-0.1, 0.198, 0.13, 0.0], [0.07, 0.192, 0.124, -0.008], [0.2, 0.135, 0.092, -0.024], [0.3, 0.07, 0.05, -0.045]]);
const hull = (u, z) => {
  const [w, h, y] = hullShape(z);
  const a = u * Math.PI * 2;
  return [spow(Math.cos(a), 0.72) * w, y + spow(Math.sin(a), 0.72) * h, z];
};
hull.centre = (_, z) => [0, hullShape(z)[2], z];
const hullRings = [-0.34, -0.3, -0.24, -0.17, -0.1, -0.02, 0.07, 0.14, 0.2, 0.26, 0.3].filter((_, k) => detail.level < 2 || k % 2 === 0).map((z) => { const n = [24, 18, 12][detail.level]; return Array.from({ length: n }, (_, s) => hull(s / n, z)); });
on('chassis', loft(hullRings, 'graph', { capStart: 'dark', capEnd: 'gun' }));
{
  const p = (u, z, n, c, t = 0.014, o) => plate(hull, u, z, n, t, c, o);
  const side = [
    p([0.015, 0.105], [0.035, 0.235], [3, 5], 'steel', 0.016),        // upper cheek
    p([0.12, 0.2], [0.05, 0.2], [3, 3], 'steel2'),                      // shoulder deck
    p([0.015, 0.1], [-0.16, 0.02], [3, 4], 'steel', 0.018),            // mid flank
    p([0.115, 0.175], [-0.2, 0.035], [2, 5], 'teal', 0.012),            // accent stripe
    p([-0.095, -0.005], [-0.12, 0.22], [3, 6], 'steel2', 0.013),        // lower flank
    p([-0.19, -0.11], [0.02, 0.25], [3, 4], 'gun', 0.012),               // chin
    p([0.1, 0.19], [-0.315, -0.215], [3, 3], 'steel', 0.014),           // tail shoulder
    p([-0.17, -0.06], [-0.32, -0.15], [3, 3], 'gun', 0.012),
    // running light let into the gap between flank plates
    p([0.0, 0.01], [-0.13, 0.2], [1, 5], 'cyan', 0.007, { bevel: 0.002 }),
    place(box(0.012, 0.02, 0.05, 0.004, 'amber'), [0.198, 0.052, 0.09], [0, 8, 0]),
  ];
  on('chassis', side, side.map(mirrorX));
  // magnetic coupling dishes facing the floating rail arms
  const dish = place(lathe([[0.03, -0.03], [0.062, -0.03], [0.066, 0.008], [0.056, 0.016], [0.046, 0.016], [0.042, 0.006], [0.022, 0.006], [0.016, 0.014]], 18, ['dark', 'gun', 'steel', 'steel', 'graph', 'cyan', 'gun']), [0.2, 0.035, -0.02], [0, 0, -90]);
  on('chassis', dish, mirrorX(dish));
  // gyro well and collar
  on('chassis', place(lathe(ringSection(0.122, 0.022, 0.026, 0.008), 28, (r, s, n) => (r === 0 && tick(s, n, 4) ? 'amber' : r < 2 || r === 7 ? 'steel' : 'gun'), { closed: true }), [0, 0.128, -0.06]));
  on('chassis', place(lathe([[0.104, -0.03], [0.104, 0.0], [0.07, 0.006]], 20, 'dark'), [0, 0.132, -0.06]));
  // fin hub: knuckle block with the prism emitter
  on('chassis', place(box(0.2, 0.06, 0.085, 0.014, 'gun', { cap: 'graph' }), [0, 0.112, -0.24]));
  on('chassis', place(gem([[0.03, 0], [0.015, 0.03], [-0.015, 0.03], [-0.03, 0], [-0.015, -0.03], [0.015, -0.03]], 0.05, [0, 0], ['cyan', 'cyanLo']), [0, 0.165, -0.19], [-90, 0, 0]));
  // tail exhaust and cooling slats
  on('chassis', place(lathe([[0.05, -0.04], [0.066, -0.03], [0.07, 0.03], [0.058, 0.044], [0.046, 0.044], [0.04, 0.012], [0.02, 0.012], [0.008, 0.026]], 20, ['gun', 'gun', 'steel', 'steel2', 'dark', 'amber', 'amberLo']), [0, 0.018, -0.345], [-90, 0, 0]));
  // nose tow cleat under the head
  on('chassis', place(box(0.1, 0.04, 0.05, 0.01, 'gun', { taper: [0.7, 0.8] }), [0, -0.05, 0.3]));
  // neck and belly stem
  on('chassis', place(lathe([[0.06, -0.06], [0.075, -0.03], [0.06, 0], [0.072, 0.02], [0.055, 0.05]], 16, ['graph', 'dark', 'gun', 'dark']), [0, 0.09, 0.21], [18, 0, 0]));
  on('chassis', place(lathe([[0.1, 0.06], [0.1, 0.0], [0.07, -0.02], [0.07, -0.05], [0.045, -0.06], [0.045, -0.11]], 18, ['graph', 'gun', 'dark', 'gun', 'dark']), [0, -0.12, -0.03]));
  on('chassis', place(merge(spin(3, () => place(box(0.03, 0.022, 0.16, 0.006, 'gun'), [0, 0, 0.13], [24, 0, 0]), 60)), [0, -0.145, -0.03]));
}

// Sensor head: wide low dome, overhanging brow, optic ring, chin guard.
const dome = (u, v) => { // u around y (0.25 = front), v = elevation 0..1
  const a = u * Math.PI * 2;
  const e = rad(lerp(-38, 90, v));
  const r = Math.max(Math.cos(e), 0) ** 0.8;
  return [Math.cos(a) * r * 0.172, Math.sin(e) * (e > 0 ? 0.135 : 0.11), Math.sin(a) * r * 0.158];
};
dome.centre = () => [0, 0, 0];
on('sensor_head', loft([0, 0.12, 0.27, 0.42, 0.56, 0.7, 0.83, 0.93].filter((_, k) => detail.level < 2 || k !== 1 && k !== 5).map((v) => { const n = [22, 16, 12][detail.level]; return Array.from({ length: n }, (_, s) => dome(s / n, v)); }), 'graph', { capStart: 'dark' }));
{
  const p = (u, v, n, c, t = 0.013, o) => plate(dome, u, v, n, t, c, o);
  const side = [
    p([0.0, 0.118], [0.33, 0.6], [4, 3], 'steel', 0.015),
    p([-0.135, -0.012], [0.33, 0.6], [4, 3], 'steel2'),
    p([-0.235, -0.147], [0.3, 0.6], [3, 3], 'gun'),
    p([-0.1, 0.1], [0.08, 0.29], [5, 2], 'gun', 0.01),
    p([0.012, 0.2], [0.635, 0.88], [5, 3], 'steel', 0.016),
    p([-0.235, -0.008], [0.635, 0.88], [5, 3], 'steel2', 0.013),
  ];
  // ear pod with amber status lamp and a swept sensor blade
  const ear = place(lathe([[0.036, -0.02], [0.044, 0.012], [0.036, 0.024], [0.024, 0.024], [0.02, 0.018], [0.008, 0.021]], 16, ['gun', 'teal', 'steel', 'dark', 'amber']), [0.166, 0.008, -0.02], [0, 0, -90]);
  const blade = place(slab([[-0.022, 0], [0.03, 0], [0.004, 0.13], [-0.018, 0.12]], 0.012, 0.004, 'steel2'), [0.182, 0.03, -0.035], [-22, 90, 0]);
  on('sensor_head', side, side.map(mirrorX), ear, mirrorX(ear), blade, mirrorX(blade));
  // crest strip
  on('sensor_head', plate(dome, [0.216, 0.284], [0.62, 0.95], [2, 4], 0.026, 'teal'));
  // optic housing: deep bezel, bright ring, dark lens
  on('sensor_head', place(lathe([[0.075, -0.05], [0.096, -0.03], [0.1, 0.018], [0.09, 0.032], [0.081, 0.032], [0.077, 0.02], [0.06, 0.02], [0.055, 0.008], [0.02, 0.004]], 38,
    (r, s, n) => (r === 6 ? 'dark' : r === 5 ? 'cyan' : r === 2 && tick(s, n, 4) ? 'amber' : ['gun', 'graph', 'steel', 'steel2', 'dark', 0, 0, 'dark'][r])), [0, -0.012, 0.13], FWD));
  on('sensor_head', place(lathe([[0.062, 0], [0.075, 0], [0.077, 0.006], [0.071, 0.013], [0.063, 0.01]], 38, 'cyan', { closed: true }), [0, -0.012, 0.149], FWD));
  // brow visor and chin guard
  const band = (a0, a1, n, z0, z1, r0, r1, flare, c) => { // arc-shaped bar around the optic, lofted along its sweep
    const rings = [];
    for (let k = 0; k <= n; k += 1) {
      const a = rad(lerp(a0, a1, k / n));
      const w = 0.55 + 0.45 * Math.sin((Math.PI * k) / n);
      rings.push([[r0, z0], [r1 - 0.006, z0], [r1, z0 + 0.006], [r0 + (r1 - r0) * (0.5 + flare), z1 * w], [r0, z1 * w]].map(([r, z]) => [Math.cos(a) * r, Math.sin(a) * r, z]));
    }
    return loft(rings, c);
  };
  on('sensor_head', place(band(28, 152, [10, 8, 5][detail.level], 0, 0.082, 0.102, 0.13, 0.1, 'steel'), [0, -0.012, 0.1]));
  on('sensor_head', place(band(212, 328, [8, 6, 4][detail.level], 0, 0.055, 0.102, 0.126, 0.1, 'gun'), [0, -0.012, 0.1]));
  // auxiliary range-finders
  const aux = place(lathe([[0.014, -0.02], [0.018, 0.012], [0.012, 0.018], [0.004, 0.014]], 10, ['graph', 'steel2', 'amber']), [0.122, -0.012, 0.118], [90, 30, 0]);
  on('sensor_head', fine(aux, mirrorX(aux)));
}
on('sensor_iris',
  place(lathe([[0.034, -0.006], [0.037, 0.004], [0.028, 0.011], [0.018, 0.011], [0.004, 0.017]], 20, ['gun', 'gun', 'graph', 'cyan']), [0, 0, 0], FWD),
  fine(Array.from({ length: 3 }, (_, k) => place(place(box(0.008, 0.024, 0.006, 0.002, 'steel2'), [0, 0.044, 0.004]), [0, 0, 0], [0, 0, k * 120]))));

// Gyro core: banded sphere in a gimbal ring.
on('gyro_core', lathe(Array.from({ length: 13 }, (_, k) => { const a = rad(-84 + 14 * k); const r = [4, 8].includes(k) ? 0.071 : 0.076; return [Math.cos(a) * r, Math.sin(a) * r]; }), 22, (r, s, n) => (r === 5 || r === 6 ? (tick(s, n, 2) ? 'dark' : 'cyan') : r === 4 || r === 7 ? 'dark' : r < 2 || r > 9 ? 'amber' : 'steel2')));
on('gyro_ring', place(lathe(glowSection(0.093, 0.006, 0.011), 30, (r, s, n) => (tick(s, n, 3) ? 'amber' : 'steel'), { closed: true }), [0, 0, 0], [62, 0, 0]));

// Dorsal prism fins: armoured root blade plus a prism petal that unfolds.
const root = [[-0.028, 0], [0.028, 0], [0.056, 0.07], [0.05, 0.19], [0, 0.215], [-0.05, 0.19], [-0.056, 0.07]];
const petal = [[-0.05, 0.0], [0.05, 0.0], [0.13, 0.11], [0.142, 0.23], [0.08, 0.345], [0, 0.385], [-0.08, 0.345], [-0.142, 0.23], [-0.13, 0.11]];
const shrink = (o, k, c) => o.map(([x, y]) => [c[0] + (x - c[0]) * k, c[1] + (y - c[1]) * k]);
for (const s of ['c', 'l', 'r']) {
  on(`fin_${s}_1`, slab(root, 0.026, 0.007, 'steel', 'steel'),
    slab(shrink(root, 0.62, [0, 0.1]), 0.034, 0.005, 'graph', s === 'c' ? 'teal' : 'gun'),
    fine(place(lathe([[0.012, -0.042], [0.02, -0.036], [0.02, 0.036], [0.012, 0.042]], 12, ['dark', 'gun', 'dark']), [0, 0.004, 0], [0, 0, 90])),
    place(box(0.012, 0.026, 0.06, 0.003, 'amber'), [0, 0.1, 0], [90, 0, 0]));
  on(`fin_${s}_2`, slab(petal, 0.016, 0.006, 'steel', 'steel'),
    slab(shrink(petal, 0.84, [0, 0.19]), 0.021, 0.003, 'dark'),
    gem(shrink(petal, 0.73, [0, 0.19]), 0.024, [0, 0.17], ['cyanLo', 'cyan', 'cyanLo', 'cyan', 'cyan', 'cyanLo', 'cyan', 'cyanLo', 'cyan'], 0.0125),
    fine(place(lathe([[0.01, -0.05], [0.016, -0.045], [0.016, 0.045], [0.01, 0.05]], 12, ['dark', 'gun', 'dark']), [0, 0, 0], [0, 0, 90])),
    [-1, 1].map((x) => place(box(0.014, 0.024, 0.07, 0.004, 'gun'), [x * 0.134, 0.17, 0], [90, 0, 0])));
}

// Floating rail arms (+X side; mirrored for the right).
{
  const shoulder = (u, v) => { const a = rad(lerp(-20, 118, u)); return [Math.cos(a) * 0.088 + 0.045, Math.sin(a) * 0.088, lerp(-0.13, 0.14, v)]; };
  shoulder.centre = (_, v) => [0.045, 0, lerp(-0.13, 0.14, v)];
  both('rail_arm', '_1', merge(
    place(lathe([[0.02, -0.032], [0.036, -0.032], [0.046, -0.04], [0.056, -0.036], [0.062, 0], [0.05, 0.03], [0.03, 0.04]], 18, ['cyan', 'graph', 'steel', 'steel', 'gun', 'graph']), [0, 0, 0], [0, 0, -90]),
    place(box(0.05, 0.036, 0.09, 0.009, 'graph'), [0.055, -0.012, 0.015], [0, 65, 0]),
    plate(shoulder, [0, 0.62], [0.0, 0.7], [5, 3], 0.016, 'steel', { bevel: 0.007 }),
    plate(shoulder, [0.66, 1], [0.0, 0.7], [3, 3], 0.014, 'teal', { bevel: 0.006 }),
    plate(shoulder, [0.05, 0.95], [0.745, 1], [6, 1], 0.012, 'steel2', { bevel: 0.006 }),
    plate(shoulder, [0.25, 0.33], [0.1, 0.6], [1, 2], 0.022, 'amber', { bevel: 0.003 })));
  const gun = [
    place(box(0.084, 0.115, 0.22, 0.016, 'gun', { taper: [0.9, 0.86], cap: 'graph' }), [0, 0, -0.06]),
    place(box(0.012, 0.07, 0.15, 0.005, 'steel'), [0.043, 0, -0.065]),
    place(box(0.006, 0.02, 0.1, 0.002, 'amber'), [0.05, 0, -0.065]),
    place(box(0.056, 0.014, 0.16, 0.005, 'steel2'), [0, -0.058, -0.07]),
    // twin rails with an energised gap
    ...[-1, 1].flatMap((y) => [
      place(box(0.044, 0.03, 0.4, 0.008, 'steel', { taper: [0.8, 0.75], cap: 'dark' }), [0, y * 0.035, 0.225], [0, 0, 0]),
      place(box(0.052, 0.014, 0.25, 0.005, 'graph'), [0, y * 0.052, 0.16]),
      place(box(0.05, 0.034, 0.03, 0.006, 'teal'), [0, y * 0.034, 0.385]),
    ]),
    place(box(0.016, 0.026, 0.35, 0.004, 'cyan'), [0, 0, 0.215]),
    ...[0.1, 0.19, 0.28].map((z) => place(box(0.06, 0.098, 0.02, 0.007, 'graph'), [0, 0, z])),
    // rear capacitor drum
    place(lathe([[0.03, -0.05], [0.042, -0.044], [0.042, -0.026], [0.034, -0.022], [0.034, -0.012], [0.042, -0.008], [0.042, 0.02]], 16, ['graph', 'steel2', 'dark', 'amber', 'dark', 'steel2']), [0, 0, -0.18], FWD),
  ];
  both('rail_arm', '_2', merge(gun));
}

// Thruster ring: segmented annulus with vectoring nozzles.
on('thruster_ring',
  lathe(ringSection(0.205, 0.03, 0.026, 0.01), 36, (r, s, n) => (tick(s, n, 6) ? 'dark' : r < 3 || r === 7 ? 'steel' : r === 3 ? 'gun' : 'graph'), { closed: true }),
  place(lathe(glowSection(0.205, 0.013, 0.006), 36, 'cyan', { closed: true }), [0, -0.028, 0]),
  spin(6, (k) => place(merge(
    box(0.062, 0.062, 0.05, 0.012, k % 2 ? 'gun' : 'teal', { taper: [0.8, 0.85] }),
    place(lathe([[0.016, 0.01], [0.022, 0.0], [0.027, -0.03], [0.021, -0.032], [0.016, -0.018], [0.004, -0.02]], 12, ['graph', 'gun', 'steel2', 'dark', 'cyan']), [0, -0.024, -0.026])), [0, 0, 0.238])));

// Ventral tractor emitter: amber ring, lens and three grapple claws.
on('ventral_ring',
  lathe(ringSection(0.088, 0.017, 0.018, 0.007), 28, (r, s, n) => (tick(s, n, 4) ? 'dark' : r < 3 ? 'steel2' : 'gun'), { closed: true }),
  place(lathe(glowSection(0.088, 0.009, 0.006), 28, 'amber', { closed: true }), [0, -0.019, 0]),
  lathe([[0.04, 0.05], [0.04, 0.0], [0.05, -0.008], [0.036, -0.022], [0.006, -0.034]], 16, ['graph', 'gun', 'steel2', 'amber']),
  spin(3, () => merge(
    place(box(0.018, 0.016, 0.06, 0.004, 'gun'), [0, 0, 0.055]),
    place(box(0.03, 0.026, 0.07, 0.007, 'steel', { taper: [0.55, 0.5] }), [0, -0.024, 0.107], [68, 0, 0]))));

// Drone bays: angled hangar pods with a docked interceptor nose showing.
both('drone_bay', '', merge(
  place(box(0.09, 0.115, 0.17, 0.018, 'steel', { cap: 'dark' }), [0.02, 0, -0.02]),
  place(box(0.012, 0.07, 0.11, 0.005, 'teal'), [0.066, 0, -0.02]),
  place(box(0.006, 0.05, 0.018, 0.002, 'amber'), [0.073, 0, 0.01]),
  place(box(0.074, 0.012, 0.12, 0.004, 'gun'), [0.02, 0.06, -0.03]),
  place(lathe([[0.03, -0.02], [0.036, 0.0], [0.036, 0.018], [0.029, 0.018], [0.026, 0.006], [0.018, 0.01], [0.004, 0.03]], 14, ['gun', 'steel2', 'steel2', 'dark', 'gun', 'amber']), [0.02, 0, -0.105], [-90, 0, 0])));
}

// ---------------------------------------------------------------------------
// Clips: pose(t) returns absolute/delta joint transforms, baked at 30 fps
// ---------------------------------------------------------------------------
const TAU = Math.PI * 2;
const ease = (x) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };
const back = (x) => { const c = Math.min(1, Math.max(0, x)) - 1; return 1 + 2.4 * c ** 3 + 1.4 * c ** 2; };
const kick = (t, at, decay) => (t < at ? 0 : ease((t - at) / 0.035) * Math.exp(-(t - at) / decay));
/** Set the three fins: tilt back (deg), side roll (deg), petal fold (deg). */
function fins(P, tiltC, tiltS, roll, fold, flutter = 0) {
  P.fin_c_1 = { q: finQ(tiltC + flutter, 0) };
  P.fin_l_1 = { q: finQ(tiltS - flutter, -roll) };
  P.fin_r_1 = { q: finQ(tiltS - flutter, roll) };
  for (const s of ['c', 'l', 'r']) P[`fin_${s}_2`] = { q: quat(fold + flutter) };
}
function arms(P, fn) {
  for (const [s, x] of [['l', 1], ['r', -1]]) {
    const { r1 = [0, 0, 0], t1 = [0, 0, 0], r2 = [0, 0, 0], t2 = [0, 0, 0] } = fn(x);
    P[`rail_arm_${s}_1`] = { r: [r1[0], r1[1] * x, r1[2] * x], t: [t1[0] * x, t1[1], t1[2]] };
    P[`rail_arm_${s}_2`] = { r: [r2[0], r2[1] * x, r2[2] * x], t: [t2[0] * x, t2[1], t2[2]] };
  }
}
const CLIPS = {
  hover_skate_idle: { duration: 2.4, loop: true, pose(t) {
    const w = (t / 2.4) * TAU;
    const P = {
      chassis: { r: [2 * Math.sin(w), 1.5 * Math.sin(w), 3 * Math.sin(w + 0.6)], t: [0.012 * Math.sin(w), 0.024 * Math.sin(w), 0] },
      sensor_head: { r: [-3 * Math.sin(w + 0.5), 11 * Math.sin(w), -2 * Math.sin(w)] },
      sensor_iris: { r: [0, 0, 60 * Math.sin(w)] },
      gyro_core: { r: [0, 360 * (t / 2.4), 0] }, gyro_ring: { r: [0, -360 * (t / 2.4), 0] },
      thruster_ring: { r: [3 * Math.sin(w + 2), 0, 3 * Math.cos(w)] },
      ventral_ring: { r: [0, 120 * (t / 2.4), 0], t: [0, 0.006 * Math.sin(w + 1), 0] },
    };
    fins(P, -60 + 2.5 * Math.sin(w), -72 + 2 * Math.sin(w + 0.8), 25 + 2 * Math.sin(w), 8 + 2 * Math.sin(w + 1.2));
    arms(P, () => ({ t1: [0.004 * Math.sin(w), 0.012 * Math.sin(w - 0.9), 0], r1: [1.5 * Math.sin(w - 0.9), 0, 0], r2: [1.5 * Math.sin(w - 1.4), 1.5 * Math.sin(w), 0] }));
    return P;
  } },
  rail_fire: { duration: 0.7, loop: false, pose(t) {
    const L = kick(t, 0.05, 0.09);
    const R = kick(t, 0.23, 0.09);
    const b = ease(t / 0.05) * (1 - ease((t - 0.45) / 0.25));
    const P = {
      chassis: { r: [-4 * (L + R) + 2 * b, -4 * L + 4 * R, 0], t: [0, 0, -0.035 * (L + R)] },
      sensor_head: { r: [4 * (L + R) - 3 * b, 0, 0], t: [0, 0, 0.01 * b] },
      sensor_iris: { r: [0, 0, 120 * b] },
      gyro_core: { r: [0, 360 * (t / 0.7), 0] }, gyro_ring: { r: [0, -360 * (t / 0.7), 0] },
      thruster_ring: { r: [-10 * (L + R), 0, 0] }, ventral_ring: { r: [0, 0, 3 * (L - R)] },
    };
    fins(P, -60 - 10 * b - 6 * (L + R), -72 - 6 * b, 25 - 6 * b, 8 + 5 * (L + R));
    arms(P, (x) => { const k = x > 0 ? L : R; return { r1: [-5 * k, 0, 0], t1: [-0.01 * b, 0, -0.02 * k], r2: [-4 * k, -2 * b, 0], t2: [0, 0, -0.085 * k] }; });
    return P;
  } },
  prism_deploy_spread: { duration: 1.0, loop: false, pose(t) {
    const a = ease(t / 0.12); // tuck and brace
    const s = back((t - 0.08) / 0.3); // fan open, small overshoot
    const f = back((t - 0.16) / 0.28); // petals unfold into the dish
    const open = t < 0.08 ? 0 : s;
    const fold = t < 0.16 ? 0 : f;
    const shimmer = 1.2 * Math.sin(t * TAU * 3) * ease((t - 0.45) / 0.1) * (1 - ease((t - 0.8) / 0.2));
    const P = {
      chassis: { r: [-6 * open, 0, 0], t: [0, 0.03 * open - 0.02 * a * (1 - open), 0] },
      sensor_head: { r: [8 * open, 0, 0], t: [0, -0.015 * open, 0.01 * open] },
      sensor_iris: { r: [0, 0, 180 * ease(t / 0.45)] },
      gyro_core: { r: [0, 360 * ease(t), 0], t: [0, 0.03 * open, 0] }, gyro_ring: { r: [0, -360 * ease(t), 0], t: [0, 0.03 * open, 0] },
      thruster_ring: { r: [6 * open, 0, 0] }, ventral_ring: { r: [0, 60 * ease(t), 0] },
      drone_bay_l: { r: [0, -8 * open, 0] }, drone_bay_r: { r: [0, 8 * open, 0] },
    };
    fins(P, lerp(-60, -8, open), lerp(-72, -10, open), lerp(25, 60, open), lerp(8, 24, fold), shimmer);
    arms(P, () => ({ r1: [0, 0, -10 * open], t1: [0.045 * open, -0.03 * open, -0.02 * open], r2: [4 * open, 10 * open, 0] }));
    return P;
  } },
  blink_dash_squash: { duration: 0.5, loop: false, pose(t) {
    const squash = ease(t / 0.09) * (1 - ease((t - 0.09) / 0.07)); // compress
    const stretch = ease((t - 0.1) / 0.07) * (1 - ease((t - 0.24) / 0.12)); // launch
    const settle = kick(t, 0.33, 0.06);
    const P = {
      chassis: { r: [14 * stretch - 8 * squash - 5 * settle, 0, 0], t: [0, -0.05 * squash + 0.01 * settle, -0.06 * squash + 0.1 * stretch],
        s: [1 + 0.14 * squash - 0.16 * stretch + 0.05 * settle, 1 - 0.24 * squash - 0.12 * stretch + 0.04 * settle, 1 - 0.14 * squash + 0.36 * stretch - 0.07 * settle] },
      sensor_head: { r: [-10 * stretch + 6 * squash, 0, 0] }, sensor_iris: { r: [0, 0, 90 * stretch] },
      gyro_core: { r: [0, 360 * ease(t / 0.5), 0] }, gyro_ring: { r: [0, -360 * ease(t / 0.5), 0] },
      thruster_ring: { r: [26 * stretch - 6 * squash, 0, 0] }, ventral_ring: { r: [8 * stretch, 0, 0], t: [0, 0.03 * (squash + stretch), 0] },
    };
    fins(P, -60 - 22 * stretch + 10 * squash, -72 - 12 * stretch + 10 * squash, 25 - 13 * stretch + 8 * squash, 8 - 6 * stretch);
    arms(P, () => ({ r1: [0, 0, 8 * squash], t1: [-0.03 * stretch + 0.03 * squash, 0, -0.1 * stretch], r2: [-3 * stretch, -4 * stretch, 0] }));
    return P;
  } },
  tow_carry: { duration: 2.0, loop: true, pose(t) {
    const w = (t / 2) * TAU;
    const strain = 0.5 * Math.sin(w * 6);
    const P = {
      chassis: { r: [9 + 1.6 * Math.sin(w), 2 * Math.sin(w), 4 * Math.sin(w + 0.4) + 0.4 * strain], t: [0.014 * Math.sin(w), 0.05 + 0.014 * Math.sin(w * 2), 0] },
      sensor_head: { r: [16 + 2 * Math.sin(w), 5 * Math.sin(w), 0] }, sensor_iris: { r: [0, 0, 40 * Math.sin(w)] },
      gyro_core: { r: [0, 720 * (t / 2), 0] }, gyro_ring: { r: [0, -720 * (t / 2), 0] },
      thruster_ring: { r: [-7 + 2 * Math.sin(w), 0, -4 * Math.sin(w + 0.4)], t: [0, 0.012, 0] },
      ventral_ring: { r: [0, 360 * (t / 2), 0], t: [0, -0.055 + 0.006 * Math.sin(w * 2), 0] },
      drone_bay_l: { r: [0, 3 + strain, 0] }, drone_bay_r: { r: [0, -3 - strain, 0] },
    };
    fins(P, -36 + 3 * Math.sin(w), -54 + 3 * Math.sin(w), 40 + 2 * Math.sin(w), 4 + strain);
    arms(P, () => ({ r1: [0, 0, -14 + Math.sin(w)], t1: [-0.012, -0.045 + 0.008 * Math.sin(w - 0.7), 0.01], r2: [38 + 2 * Math.sin(w), -12, 0], t2: [0, -0.02, 0] }));
    return P;
  } },
  ragdoll_spark_spin: { duration: 1.6, loop: true, pose(t) {
    const w = (t / 1.6) * TAU;
    const spark = Math.sin(w * 11) * Math.max(0, Math.sin(w * 3)) ** 2;
    const P = {
      chassis: { r: [24 * Math.sin(w), 720 * (t / 1.6), 26 * Math.cos(w)], t: [0.05 * Math.sin(w), 0.03 * Math.sin(w * 2) + 0.01 * spark, 0.05 * Math.cos(w)] },
      sensor_head: { r: [18 * Math.sin(w * 2) + 5 * spark, 22 * Math.sin(w + 1), 14 * Math.cos(w * 2)] },
      sensor_iris: { r: [0, 0, 70 * spark] },
      gyro_core: { r: [40 * Math.sin(w), -360 * (t / 1.6), 0] }, gyro_ring: { r: [0, 360 * (t / 1.6), 30 * Math.sin(w)] },
      thruster_ring: { r: [15 * Math.sin(w * 2), 0, 14 * Math.cos(w * 3)] },
      ventral_ring: { r: [12 * Math.cos(w * 2), 0, 12 * Math.sin(w)], t: [0, -0.02 + 0.01 * Math.sin(w * 3), 0] },
      drone_bay_l: { r: [0, -12 + 6 * spark, 0] }, drone_bay_r: { r: [0, 9 - 6 * spark, 0] },
    };
    fins(P, -58 + 12 * Math.sin(w * 2), -60 + 10 * Math.sin(w * 3), 36 + 14 * Math.sin(w * 2 + 1), 14 + 14 * Math.sin(w * 3), 3 * spark);
    arms(P, (x) => ({ r1: [22 * Math.sin(w + x), 0, 16 + 14 * Math.sin(w * 2 + x)], t1: [0.05 + 0.02 * Math.sin(w), 0.03 * x * Math.sin(w), 0], r2: [26 * Math.sin(w * 2 + x), 16 * Math.cos(w + x), 0] }));
    return P;
  } },
};

/** Resolve a pose to local TRS. A sub-visible tremor keeps every track alive so clips fully override each other. */
function resolve(clip, t) {
  const P = clip.pose(t);
  const hum = Math.sin((t / clip.duration) * TAU);
  const out = {};
  for (const [name, j] of Object.entries(J)) {
    if (name === 'root') continue;
    const p = P[name] ?? {};
    const base = p.q ?? qMul(j.q, quat(...(p.r ?? [0, 0, 0])));
    out[name] = {
      rotation: qMul(base, quat(0, 0, 0.35 * hum)),
      translation: add(add(j.t, p.t ?? [0, 0, 0]), [0, 0.0004 * hum, 0]),
      scale: name === 'chassis' ? (p.s ?? [1, 1, 1]).map((v) => v + 0.002 * hum) : null,
    };
  }
  return out;
}

// ---------------------------------------------------------------------------
// GLB assembly
// ---------------------------------------------------------------------------
const linear = (hex) => [1, 3, 5].map((k) => { const c = parseInt(hex.slice(k, k + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const LIN = Object.fromEntries(Object.entries(PALETTE).map(([k, v]) => [k, linear(v)]));

function build(level) {
  detail.level = level;
  PARTS = [];
  model();
  const json = { asset: { version: '2.0', generator: 'build_jarvis.mjs' }, scene: 0, scenes: [{ name: DESIGN, nodes: [0, 1] }], nodes: [], meshes: [], materials: MATERIALS, skins: [], accessors: [], bufferViews: [], buffers: [{}], animations: [] };
  const chunks = [];
  let offset = 0;
  const accessor = (values, type, { ctor = Float32Array, componentType = 5126, bounds = false, target } = {}) => {
    const comps = { SCALAR: 1, VEC3: 3, VEC4: 4, MAT4: 16 }[type];
    const data = Buffer.from(ctor.from(values).buffer);
    json.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: data.length, ...(target ? { target } : {}) });
    const pad = Buffer.alloc((4 - (data.length % 4)) % 4);
    chunks.push(data, pad);
    offset += data.length + pad.length;
    const acc = { bufferView: json.bufferViews.length - 1, componentType, count: values.length / comps, type };
    if (bounds) {
      acc.min = Array(comps).fill(Infinity);
      acc.max = Array(comps).fill(-Infinity);
      values.forEach((v, i) => { const f = Math.fround(v); acc.min[i % comps] = Math.min(acc.min[i % comps], f); acc.max[i % comps] = Math.max(acc.max[i % comps], f); });
    }
    json.accessors.push(acc);
    return json.accessors.length - 1;
  };

  // scene nodes: 0 = mesh, 1.. = joints, then sockets
  const names = Object.keys(J);
  json.nodes.push({ name: 'jarvis_companion', mesh: 0, skin: 0 });
  for (const n of names) json.nodes.push({ name: n, translation: roundArray(J[n].t), rotation: roundArray(J[n].q) });
  for (const n of names) if (J[n].parent) (json.nodes[J[J[n].parent].index + 1].children ??= []).push(J[n].index + 1);
  for (const [name, [parent, t]] of Object.entries(SOCKETS)) {
    json.nodes.push({ name, translation: t });
    (json.nodes[J[parent].index + 1].children ??= []).push(json.nodes.length - 1);
  }

  // geometry, bucketed by material and welded on identical attributes
  const buckets = MATERIALS.map(() => ({ seen: new Map(), pos: [], nor: [], col: [], joi: [], idx: [] }));
  const bounds = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
  for (const [name, part] of PARTS) {
    const j = J[name];
    for (const { p, n, c } of corners(placeQ(part, j.wt, j.wq))) {
      const b = buckets[GLOW[c] ?? 0];
      const shade = GLOW[c] ? 1 : 0.84 + 0.16 * (n[1] * 0.5 + 0.5); // faint baked sky occlusion
      const key = [...p, ...n].map((x) => Math.round(x * 1e4)).join() + c + j.index;
      let at = b.seen.get(key);
      if (at === undefined) {
        at = b.pos.length / 3;
        b.seen.set(key, at);
        b.pos.push(...p); b.nor.push(...n); b.col.push(...LIN[c].map((x) => x * shade), 1); b.joi.push(j.index, 0, 0, 0);
        p.forEach((x, k) => { bounds.min[k] = Math.min(bounds.min[k], x); bounds.max[k] = Math.max(bounds.max[k], x); });
      }
      b.idx.push(at);
    }
  }
  json.meshes.push({ name: 'jarvis_companion', primitives: buckets.map((b, material) => ({
    material,
    attributes: {
      POSITION: accessor(b.pos, 'VEC3', { bounds: true, target: 34962 }),
      NORMAL: accessor(b.nor, 'VEC3', { target: 34962 }),
      COLOR_0: accessor(b.col, 'VEC4', { target: 34962 }),
      JOINTS_0: accessor(b.joi, 'VEC4', { ctor: Uint16Array, componentType: 5123, target: 34962 }),
      WEIGHTS_0: accessor(b.joi.map((_, k) => (k % 4 === 0 ? 1 : 0)), 'VEC4', { target: 34962 }),
    },
    indices: accessor(b.idx, 'SCALAR', { ctor: Uint32Array, componentType: 5125, target: 34963 }),
  })) });
  const ibm = names.flatMap((n) => {
    const q = [-J[n].wq[0], -J[n].wq[1], -J[n].wq[2], J[n].wq[3]];
    const [x, y, z] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((a) => qRot(q, a));
    return [...x, 0, ...y, 0, ...z, 0, ...qRot(q, J[n].wt.map((v) => -v)), 1];
  });
  json.skins.push({ name: `${DESIGN}Rig`, skeleton: 1, joints: names.map((n) => J[n].index + 1), inverseBindMatrices: accessor(ibm, 'MAT4') });

  for (const [name, clip] of Object.entries(CLIPS)) {
    const frames = Math.round(clip.duration * 30);
    const times = Array.from({ length: frames + 1 }, (_, k) => (k / frames) * clip.duration);
    const poses = times.map((t) => resolve(clip, t));
    const input = accessor(times, 'SCALAR', { bounds: true });
    const anim = { name, channels: [], samplers: [] };
    for (const n of names) {
      for (const pathName of ['rotation', 'translation', 'scale']) {
        if (!poses[0][n]?.[pathName]) continue;
        const rows = poses.map((p) => p[n][pathName]);
        if (pathName === 'rotation') for (let k = 1; k < rows.length; k += 1) if (rows[k].reduce((s, v, i) => s + v * rows[k - 1][i], 0) < 0) rows[k] = rows[k].map((v) => -v);
        anim.samplers.push({ input, output: accessor(rows.flat(), pathName === 'rotation' ? 'VEC4' : 'VEC3'), interpolation: 'LINEAR' });
        anim.channels.push({ sampler: anim.samplers.length - 1, target: { node: J[n].index + 1, path: pathName } });
      }
    }
    json.animations.push(anim);
  }
  const triangles = buckets.map((b) => b.idx.length / 3);
  return { json, bin: Buffer.concat(chunks), triangles, vertices: buckets.map((b) => b.pos.length / 3), bounds };
}

const { json, bin, triangles, vertices, bounds } = build(0);
fs.mkdirSync(path.dirname(OUT), { recursive: true });
writeGlb(OUT, json, bin);

// gltfpack's default error limit stalls on faceted meshes, so each LOD gets its own lighter source.
// Every one still goes through lod.mjs with the frozen flags.
function buildLods() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'halyard-lod-'));
  try {
    for (const level of [0, 1, 2]) {
      const src = path.join(tmp, `src${level}.glb`);
      const lod = build(level);
      writeGlb(src, lod.json, lod.bin);
      const run = spawnSync(process.execPath, [path.join(ASSETS, 'tools', 'asset-pipeline', 'lod.mjs'), '--in', src, '--id', `out${level}`, '--out-dir', tmp, '--ratios', '1.0'], { encoding: 'utf8' });
      if (run.status !== 0) throw new Error(`lod.mjs failed for level ${level}:\n${run.stdout}${run.stderr}`);
      fs.copyFileSync(path.join(tmp, `out${level}_lod0.glb`), path.join(path.dirname(OUT), `jarvis_companion_lod${level}.glb`));
      console.log(`lod${level}: ${lod.triangles.reduce((a, b) => a + b)} source triangles`);
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
buildLods();

const total = triangles.reduce((a, b) => a + b);
fs.writeFileSync(MANIFEST, `${JSON.stringify({
  schema: 'jarvis-manifest/1',
  generatedBy: 'tools/asset-pipeline/build_jarvis.mjs',
  source: 'models/jarvis_companion/raw.glb',
  design: `${DESIGN}: original non-humanoid tow/sentinel hover drone`,
  unit: 'meters, +Y up, +Z front, +X = its left, right-handed',
  mesh: { node: 'jarvis_companion', trianglesLod0: total, materials: MATERIALS.map((m) => m.name), skinning: 'rigid, one joint per vertex', restBounds: { min: roundArray(bounds.min, 4), max: roundArray(bounds.max, 4) } },
  jointCount: Object.keys(J).length,
  joints: Object.entries(J).map(([name, j]) => ({ index: j.index, name, parent: j.parent, restLocal: { translation: roundArray(j.t), rotation: roundArray(j.q) }, restWorld: { translation: roundArray(j.wt), rotation: roundArray(j.wq) } })),
  sockets: Object.entries(SOCKETS).map(([name, [parent, t]]) => ({ name, parent, translation: t, restWorldTranslation: roundArray(add(J[parent].wt, qRot(J[parent].wq, t))) })),
  clips: Object.entries(CLIPS).map(([name, c]) => ({ name, duration: c.duration, loop: c.loop })),
  notes: [
    'glTF has no loop flag: set loop_mode from clips[].loop in Godot.',
    'root is never animated: gameplay drives it. prism_deploy_spread ends open (hold the last frame).',
    'Every clip carries tracks for all non-root joints, so switching clips needs no RESET.',
  ],
}, null, 2)}\n`);
console.log(`wrote ${OUT}\n  joints ${Object.keys(J).length}  sockets ${Object.keys(SOCKETS).length}  clips ${Object.keys(CLIPS).length}  triangles ${total} (${triangles.join('+')})  vertices ${vertices.join('+')}`);
console.log(`  bounds ${roundArray(bounds.min, 3)} .. ${roundArray(bounds.max, 3)}`);
