#!/usr/bin/env node
// build_colossus.mjs — THE ASHEN COLOSSUS: a walking basalt causeway. Cracked stone over a magma body, hexagonal
// basalt columns erupting from shoulders, spine and shins, and four pale rune-carved plates that can be broken off.
// Meshes: Colossus_Body, Plate_0 (left shoulder), Plate_1 (right shoulder), Plate_2 (breast), Plate_3 (spine).
// Usage (from ASSETS): node tools/asset-pipeline/build_colossus.mjs     -> models/colossus/colossus_lod0/1.glb
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Model, Surface, add, cross, hex, mul, norm, sub } from './lib/meshkit.mjs';
import { buildLevels, jointPositions, writeCharacter } from './lib/skinned.mjs';

const LEVELS = [{ detail: 1, simple: false }, { detail: 0.5, simple: true }];
if (!process.argv.includes('--level')) { buildLevels(fileURLToPath(import.meta.url), 'colossus', LEVELS); process.exit(0); }
const LEVEL = LEVELS[Number(process.argv[process.argv.indexOf('--level') + 1])];
const OUT = path.resolve(process.argv[process.argv.indexOf('--out') + 1]);

const ROCK = ['#4a4442', '#3b3635', '#57504c', '#2f2b2b'].map((c) => hex(c)), COLUMN = ['#5d5652', '#48423f', '#6b635d'].map((c) => hex(c));
const ASH = hex('#a79c8c'), ASH_D = hex('#7d7366'), LAVA = hex('#ff7a1a'), LAVA_D = hex('#b52a06'), HOT = hex('#ffd890'), COAL = hex('#1c1818');
const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], NY = [0, -1, 0];

let seed = 77;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const span = (a, b) => a + (b - a) * rnd();
const pick = (list) => list[Math.floor(rnd() * list.length)];

const TORSO = new Surface([0, 0, -0.01], Y, Z, X, [
  [0.8, 0.09, 0.1, 0.1, 2.4], [0.88, 0.19, 0.15, 0.17, 2.5], [0.97, 0.2, 0.15, 0.17, 2.5], [1.07, 0.185, 0.145, 0.16, 2.4],
  [1.17, 0.23, 0.19, 0.2, 2.5], [1.28, 0.29, 0.235, 0.25, 2.6], [1.39, 0.315, 0.24, 0.28, 2.6], [1.48, 0.28, 0.19, 0.27, 2.5], [1.55, 0.18, 0.11, 0.2, 2.3], [1.58, 0.08, 0.05, 0.1, 2],
]);
const HEAD = new Surface([0, 0, 0.05], Y, Z, X, [
  [1.49, 0.06, 0.09, 0.07, 2.6], [1.53, 0.095, 0.135, 0.1, 2.8], [1.6, 0.105, 0.135, 0.12, 2.8], [1.66, 0.11, 0.125, 0.125, 2.6], [1.71, 0.1, 0.12, 0.12, 2.5], [1.75, 0.06, 0.07, 0.08, 2.2], [1.77, 0.01, 0.01, 0.01, 2],
]);
const THIGH = new Surface([0.1, 0.932, 0.001], NY, Z, X, [[-0.06, 0.08, 0.1, 0.1, 2.4], [0, 0.12, 0.14, 0.14, 2.6], [0.16, 0.13, 0.145, 0.145, 2.7], [0.3, 0.105, 0.115, 0.115, 2.6], [0.4, 0.09, 0.1, 0.095, 2.5]]);
const SHIN = new Surface([0.1, 0.532, -0.005], NY, Z, X, [[-0.04, 0.085, 0.1, 0.09, 2.5], [0.06, 0.11, 0.12, 0.12, 2.8], [0.22, 0.135, 0.14, 0.145, 3], [0.36, 0.15, 0.15, 0.16, 3], [0.46, 0.16, 0.16, 0.17, 3]]);
const FOOT = new Surface([0.105, 0.045, 0], Z, Y, X, [[-0.17, 0.1, 0.06, 0.045, 3], [-0.08, 0.13, 0.13, 0.045, 3], [0.04, 0.14, 0.12, 0.045, 3], [0.14, 0.145, 0.085, 0.045, 3], [0.24, 0.12, 0.05, 0.045, 2.8]]);
const UPARM = new Surface([0.192, 1.441, -0.066], X, Y, Z, [[-0.02, 0.13, 0.13, 0.12, 2.4], [0.06, 0.15, 0.16, 0.14, 2.5], [0.16, 0.115, 0.12, 0.11, 2.5], [0.27, 0.095, 0.095, 0.09, 2.4]]);
const FOREARM = new Surface([0.466, 1.441, -0.068], X, Y, Z, [[-0.02, 0.095, 0.095, 0.095, 2.4], [0.07, 0.13, 0.135, 0.125, 2.7], [0.17, 0.16, 0.16, 0.15, 2.9], [0.25, 0.155, 0.15, 0.145, 2.9], [0.29, 0.12, 0.12, 0.115, 2.6]]);

const spine = (p) => {
  const s = [['pelvis', 1.0], ['spine_01', 1.09], ['spine_02', 1.18], ['spine_03', 1.28]];
  if (p[1] <= 1) return [['pelvis', 1]];
  for (let i = 0; i < 3; i += 1) if (p[1] <= s[i + 1][1]) { const w = (p[1] - s[i][1]) / (s[i + 1][1] - s[i][1]); return [[s[i][0], 1 - w], [s[i + 1][0], w]]; }
  return [['spine_03', 1]];
};
/** Magma under-skin: mottled from coal to orange. */
const magma = (u, t) => { const n = Math.sin(u * 0.09 + t * 31) + Math.sin(u * 0.047 - t * 53 + 2) + Math.sin(t * 90 + u * 0.13); return n > 0.9 ? LAVA : n > -0.8 ? LAVA_D : COAL; };

/** Covers a surface patch with a jittered grid of stone slabs; the gaps show the magma skin. */
function crust(m, bone, S, [u0, u1], [t0, t1], nu, nt, lift, { gap = 0.055, skip = 0, colors = ROCK } = {}) {
  const du = (u1 - u0) / nu, dt = (t1 - t0) / nt, full = Math.abs(u1 - u0) >= 359;
  const grid = Array.from({ length: nt + 1 }, (_, j) => {
    const shift = j % 2 ? 0.5 : 0;
    const row = Array.from({ length: nu + 1 }, (_, i) => [u0 + (i + (full ? shift : 0) + (full || (i && i < nu) ? span(-0.2, 0.2) : 0)) * du, t0 + (j + (j && j < nt ? span(-0.18, 0.18) : 0)) * dt]);
    if (full) row[nu] = [row[0][0] + 360 * Math.sign(du), row[0][1]];
    return row;
  });
  for (let j = 0; j < nt; j += 1) for (let i = 0; i < nu; i += 1) {
    if (rnd() < skip) continue;
    const q = [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]];
    const c = [0, 1].map((k) => q.reduce((s, p) => s + p[k] / 4, 0)), g = 1 - gap - rnd() * 0.05;
    const quad = q.map((p) => [c[0] + (p[0] - c[0]) * g, c[1] + (p[1] - c[1]) * g]);
    const color = pick(colors);
    m.begin(typeof bone === 'function' ? (() => { const w = bone(S.point(...c)); return () => w; })() : bone);
    m.wrap(S, quad, lift * span(0.7, 1.35), color, { nu: 3, nt: 2, bevel: span(0.1, 0.17), edge: mul(color, 1.9), wall: LAVA_D, base: -0.012 });
  }
}

/** A cluster of hexagonal basalt columns fanning out of `at` around `dir`. */
function columns(m, bone, at, dir, n, radius, height, spread, tip = 0.25) {
  const d = norm(dir), a = norm(cross(Math.abs(d[1]) > 0.9 ? X : Y, d)), b = cross(d, a);
  for (let i = 0; i < n; i += 1) {
    const ang = i * 2.4, r = spread * Math.sqrt(i / n), off = add(mul(a, Math.cos(ang) * r), mul(b, Math.sin(ang) * r));
    const axis = norm(add(d, mul(off, 1.6 / Math.max(0.05, spread) * 0.22))), h = height * (1 - 0.55 * Math.sqrt(i / n)) * span(0.8, 1.15), w = radius * span(0.85, 1.15), c = pick(COLUMN);
    const u = norm(cross(axis, add(b, mul(a, 0.3)))), v = cross(axis, u), base = add(add(at, off), mul(axis, -0.05));
    const ring = (hh, k) => Array.from({ length: 6 }, (_, s) => add(add(base, mul(axis, hh)), add(mul(u, Math.cos((s * Math.PI) / 3) * w * k), mul(v, Math.sin((s * Math.PI) / 3) * w * k))));
    // three stacked drums with a glowing joint, then a broken slanted cap
    const cuts = [0, h * span(0.4, 0.5), h * span(0.72, 0.8), h + 0.05];
    for (let k = 0; k < 3; k += 1) {
      const lo = ring(cuts[k] + (k ? 0.004 : 0), 1), hi = ring(cuts[k + 1] - 0.004, k === 2 ? 0.94 : 1);
      if (k === 2) hi.forEach((p, s) => { hi[s] = add(p, mul(axis, Math.cos((s * Math.PI) / 3 + ang) * w * tip * 2)); });
      const col = mul(c, 1 + k * 0.12);
      m.begin(bone);
      for (let s = 0; s < 6; s += 1) { const e = (s + 1) % 6; m.face([lo[s], lo[e], hi[e], hi[s]], col, sub(mul(add(lo[s], lo[e]), 0.5), add(base, mul(axis, cuts[k])))); }
      m.face(hi, k === 2 ? mul(c, 1.7) : LAVA_D, axis);
      if (k && !LEVEL.simple) { m.begin(bone); const g0 = ring(cuts[k] - 0.006, 0.9), g1 = ring(cuts[k] + 0.006, 0.9); for (let s = 0; s < 6; s += 1) { const e = (s + 1) % 6; m.face([g0[s], g0[e], g1[e], g1[s]], LAVA, sub(g0[s], base)); } }
    }
  }
}

function buildBody() {
  const m = new Model(LEVEL.detail, LEVEL.simple), S3 = 'spine_03';
  m.begin(spine).skin(TORSO, 0.81, 1.57, magma, { segs: 40, rows: 30 });
  crust(m, spine, TORSO, [0, 360], [0.84, 1.05], 11, 3, 0.03);
  crust(m, spine, TORSO, [0, 360], [1.055, 1.2], 13, 3, 0.022, { skip: 0.08 });
  crust(m, S3, TORSO, [38, 322], [1.21, 1.5], 12, 5, 0.034);
  crust(m, S3, TORSO, [-36, 36], [1.42, 1.53], 4, 2, 0.028);
  crust(m, S3, TORSO, [-38, 38], [1.2, 1.24], 4, 1, 0.03);
  // open furnace in the breast: concentric rings of heat behind the breast plate
  const z = TORSO.point(0, 1.33)[2];
  m.begin(S3).lathe([0, 1.33, z - 0.05], Z, [[0.075, 0.13, ROCK[1]], [0.085, 0.112, ASH_D], [0.06, 0.098, LAVA_D], [0.035, 0.082, LAVA], [0.05, 0.06, HOT], [0.062, 0, HOT]], 24);
  for (let i = 0; i < 7; i += 1) { const a = (i / 7) * 2 * Math.PI, p = [Math.sin(a) * 0.115, 1.33 + Math.cos(a) * 0.115, z + 0.012]; m.begin(S3).box(p, [0.019, 0.034, 0.03], 0.007, pick(ROCK), [[Math.cos(a), -Math.sin(a), 0], [Math.sin(a), Math.cos(a), 0], Z]); }

  // head: brow slab, split jaw, four ember eyes, half-ring crown of columns
  m.begin('Head').skin(HEAD, 1.49, 1.765, magma, { segs: 24, rows: 12 });
  crust(m, 'Head', HEAD, [55, 305], [1.52, 1.75], 8, 4, 0.02);
  m.begin('Head').wrap(HEAD, [[-58, 1.755], [58, 1.755], [66, 1.672], [-66, 1.672]], 0.045, ROCK[2], { nu: 8, nt: 3, bevel: 0.08, wall: COAL, edge: ASH_D });
  m.begin('Head').wrap(HEAD, [[-13, 1.69], [13, 1.69], [9, 1.585], [-9, 1.585]], 0.05, ROCK[0], { nu: 3, nt: 3, bevel: 0.1, wall: COAL });
  for (const s of [-1, 1]) {
    m.begin('Head').wrap(HEAD, [[s * 15, 1.66], [s * 44, 1.668], [s * 41, 1.638], [s * 17, 1.634]], 0.018, HOT, { nu: 4, nt: 1, bevel: 0.08, edge: LAVA, wall: LAVA });
    m.begin('Head').wrap(HEAD, [[s * 47, 1.652], [s * 58, 1.656], [s * 56, 1.634], [s * 47, 1.632]], 0.018, HOT, { nu: 2, nt: 1, bevel: 0.1, edge: LAVA, wall: LAVA });
    m.begin('Head').wrap(HEAD, [[s * 14, 1.625], [s * 62, 1.628], [s * 56, 1.572], [s * 14, 1.582]], 0.032, ROCK[1], { nu: 4, nt: 2, bevel: 0.1, wall: COAL });
    m.begin('Head').wrap(HEAD, [[s * 3, 1.556], [s * 60, 1.566], [s * 52, 1.5], [s * 3, 1.496]], 0.05, ROCK[3], { nu: 5, nt: 2, bevel: 0.09, wall: LAVA_D });
    for (let i = 0; i < 3; i += 1) { const p = HEAD.point(s * (12 + i * 15), 1.566, 0.03); m.begin('Head').lathe(p, norm([0, 1, 0.12]), [[-0.02, 0.012, ASH_D], [0.026 - i * 0.004, 0, ASH]], 5); }
  }
  for (let i = -3; i <= 3; i += 1) columns(m, 'Head', add(HEAD.point(180 + i * 38, 1.72, -0.02), [0, 0, 0]), norm([Math.sin(i * -0.55) * 0.45, 1, -0.5]), 2, 0.026, 0.17 - Math.abs(i) * 0.018, 0.025);

  const from = m.faces.length;
  // back and shoulders: the causeway
  columns(m, S3, TORSO.point(148, 1.44, -0.02), norm([0.42, 1, -0.55]), 13, 0.041, 0.36, 0.13);
  columns(m, S3, TORSO.point(140, 1.3, -0.03), norm([0.7, 0.35, -1]), 7, 0.036, 0.21, 0.085);
  // arm
  m.begin('clavicle_l').sphere([0.2, 1.445, -0.06], [0.14, 0.14, 0.14], LAVA_D, 16, 9);
  m.begin('upperarm_l').skin(UPARM, -0.02, 0.27, magma, { segs: 22, rows: 8 });
  crust(m, 'upperarm_l', UPARM, [0, 360], [0.0, 0.24], 7, 3, 0.03);
  columns(m, 'upperarm_l', [0.27, 1.56, -0.09], norm([0.45, 1, -0.15]), 8, 0.034, 0.2, 0.075);
  m.begin('lowerarm_l').sphere([0.466, 1.441, -0.068], 0.1, LAVA_D, 14, 8);
  m.begin('lowerarm_l').skin(FOREARM, -0.02, 0.29, magma, { segs: 24, rows: 8 });
  crust(m, 'lowerarm_l', FOREARM, [0, 360], [0.02, 0.28], 8, 3, 0.034);
  columns(m, 'lowerarm_l', FOREARM.point(150, 0.13, -0.01), norm([-0.55, 0.35, -1]), 7, 0.032, 0.2, 0.075);
  // hand
  m.begin('hand_l').sphere([0.75, 1.441, -0.066], [0.09, 0.08, 0.1], LAVA_D, 14, 8);
  m.begin('hand_l').box([0.83, 1.445, -0.066], [0.085, 0.055, 0.11], 0.02, ROCK[1]);
  for (let i = 0; i < 4; i += 1) m.begin('hand_l').box([0.83 + span(-0.01, 0.01), 1.5, -0.145 + i * 0.053], [0.07, 0.022, 0.024], 0.009, pick(ROCK), undefined, ASH_D);
  m.begin('hand_l').lathe([0.83, 1.39, -0.066], NY, [[0, 0.06, COAL], [0.006, 0.05, LAVA_D], [0.008, 0.03, LAVA], [0.009, 0, HOT]], 12);
  // leg
  m.begin('thigh_l').skin(THIGH, -0.05, 0.4, magma, { segs: 22, rows: 9 });
  crust(m, 'thigh_l', THIGH, [0, 360], [0.0, 0.37], 7, 4, 0.03);
  m.begin('calf_l').sphere([0.1, 0.532, 0], 0.1, LAVA_D, 14, 8);
  m.begin('calf_l').skin(SHIN, -0.03, 0.46, magma, { segs: 24, rows: 9 });
  crust(m, 'calf_l', SHIN, [0, 360], [0.05, 0.45], 8, 4, 0.034);
  m.begin('calf_l').wrap(SHIN, [[-48, -0.05], [48, -0.05], [38, 0.09], [-38, 0.09]], 0.065, ROCK[2], { nu: 5, nt: 3, bevel: 0.12, wall: LAVA_D, edge: ASH_D });
  columns(m, 'calf_l', SHIN.point(70, 0.3, -0.02), norm([0.55, 1, 0.1]), 6, 0.034, 0.2, 0.07);
  columns(m, 'calf_l', SHIN.point(195, 0.3, -0.02), norm([0, 1, -0.45]), 6, 0.034, 0.23, 0.07);
  m.begin('foot_l').skin(FOOT, -0.17, 0.1, magma, { segs: 20, rows: 7 });
  crust(m, 'foot_l', FOOT, [-100, 100], [-0.16, 0.09], 4, 3, 0.026);
  m.begin('ball_l').skin(FOOT, 0.1, 0.24, magma, { segs: 20, rows: 4 });
  for (let i = 0; i < 3; i += 1) m.begin('ball_l').box([0.03 + i * 0.076, 0.055, 0.215 - Math.abs(i - 1) * 0.02], [0.034, 0.05, 0.075], 0.014, pick(ROCK), undefined, ASH_D);
  return { m, from };
}

function addFingers(m, joint) {
  for (const f of ['index', 'middle', 'ring', 'pinky', 'thumb']) for (let i = 1; i <= 3; i += 1) {
    const a = joint.get(`${f}_0${i}_l`), b = joint.get(i === 3 ? `${f}_04_leaf_l` : `${f}_0${i + 1}_l`), d = norm(sub(b, a)), len = Math.hypot(...sub(b, a));
    const side = norm(cross(Math.abs(d[1]) > 0.9 ? X : Y, d)), up = cross(d, side), r = (f === 'thumb' ? 0.034 : 0.027) * (1.05 - i * 0.07);
    // Fingers are splayed and lengthened so the fist reads at boss scale.
    const o = add(a, [0.045 * i, 0, (a[2] + 0.066) * 0.9]);
    m.begin(`${f}_0${i}_l`).box(add(o, mul(d, len * 0.5)), [r, r, len * 0.75], r * 0.35, i === 3 ? ROCK[3] : pick(ROCK), [side, up, d], i === 3 ? LAVA : ASH_D);
  }
}

/** Pale carved armour with ember runes; each piece is its own mesh so the game can hide it when it breaks. */
function plate(build) { const m = new Model(LEVEL.detail, LEVEL.simple); build(m); return m; }
const slab = (m, bone, S, q, lift) => {
  m.begin(bone).wrap(S, q, lift, ASH_D, { nu: 8, nt: 6, bevel: 0.05, base: lift * 0.5, wall: COAL, edge: ASH });
  const c = [0, 1].map((k) => q.reduce((s, p) => s + p[k] / 4, 0)), inner = (k) => q.map((p) => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k]);
  m.begin(bone).wrap(S, inner(0.8), lift + 0.02, ASH, { nu: 7, nt: 5, bevel: 0.06, base: lift - 0.01, wall: LAVA_D, edge: mul(ASH, 1.25) });
  const at = (x, y) => { const f = inner(0.62); const l = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; return l(l(f[0], f[1], x), l(f[3], f[2], x), y); };
  for (const [x0, y0, x1, y1] of [[0.46, 0, 0.54, 1], [0.12, 0.2, 0.88, 0.29], [0.24, 0.5, 0.76, 0.58], [0.12, 0.2, 0.2, 0.75], [0.8, 0.2, 0.88, 0.75]]) m.begin(bone).wrap(S, [at(x0, y0), at(x1, y0), at(x1, y1), at(x0, y1)], lift + 0.027, LAVA, { nu: 5, nt: 4, bevel: 0.1, base: lift + 0.01, edge: HOT, wall: LAVA_D });
};
const shoulder = (m) => {
  slab(m, 'upperarm_l', UPARM, [[-75, -0.035], [75, -0.035], [62, 0.2], [-62, 0.2]], 0.07);
  for (let i = 0; i < 3; i += 1) m.begin('upperarm_l').lathe(UPARM.point(-42 + i * 42, 0.03, 0.08), norm([0.2, 1, (1 - i) * -0.35]), [[-0.03, 0.036, ASH_D], [0.05, 0.026, ASH], [0.13, 0, ASH]], 6);
};
const plates = [plate(shoulder), plate((m) => { shoulder(m); const n = m.faces.length; m.mirror(0); m.faces = m.faces.slice(n); }),
  plate((m) => slab(m, 'spine_03', TORSO, [[-37, 1.425], [37, 1.425], [27, 1.225], [-27, 1.225]], 0.085)),
  plate((m) => slab(m, 'spine_03', TORSO, [[154, 1.47], [206, 1.47], [200, 1.18], [160, 1.18]], 0.08))];

const { m: body, from } = buildBody();
addFingers(body, jointPositions());
body.mirror(from);
writeCharacter(OUT, {
  name: 'Colossus', roughness: 0.92,
  meshes: [['Colossus_Body', body], ...plates.map((p, i) => [`Plate_${i}`, p])],
  sockets: [
    ['Socket_Plate0', 'upperarm_l', [0.29, 1.6, -0.066], Y], ['Socket_Plate1', 'upperarm_r', [-0.29, 1.6, -0.066], Y],
    ['Socket_Plate2', 'spine_03', [0, 1.33, 0.32], Z], ['Socket_Plate3', 'spine_03', [0, 1.33, -0.36], [0, 0, -1]],
    ['Socket_Core', 'spine_03', [0, 1.33, 0.26], Z], ['Socket_Mouth', 'Head', [0, 1.57, 0.22], Z],
    ['Socket_FistL', 'hand_l', [0.92, 1.441, -0.066], X], ['Socket_FistR', 'hand_r', [-0.92, 1.441, -0.066], [-1, 0, 0]],
    ['Socket_FootL', 'foot_l', [0.105, 0.0, 0.05], NY], ['Socket_FootR', 'foot_r', [-0.105, 0.0, 0.05], NY],
  ],
  clips: { idle: [1, 'Idle_Loop'], march: [2, 'Zombie_Walk_Fwd_Loop'], sweep: [2, 'Sword_Regular_C'], slam: [1, 'Sword_Attack'], hurl: [2, 'OverhandThrow'], roar: [2, 'Chest_Open'], beam: [1, 'Spell_Simple_Idle_Loop'], stagger: [1, 'Hit_Chest'], climb: [2, 'LayToIdle'], topple: [1, 'Death01'] },
  pose: { spine_02: [X, 12], Head: [X, -8], upperarm_l: [Z, 16], upperarm_r: [Z, -16], thigh_l: [Z, 5], thigh_r: [Z, -5] },
});
