#!/usr/bin/env node
// build_barricades.mjs - Pair C2 "Faith & defence" Wave 1: three field barricades (4 swap states each).
//   barricade_stakes : sharpened-stake palisade, 3.0 x 0.6 m, height ~1.6 m, budget 3000/state
//   barricade_cheval : cheval de frise (crossed sharpened beams on a spine), 3.0 x 1.0 m, height ~1.4 m, budget 2500/state
//   barricade_cart   : overturned wagon + crates + sacks, 3.2 x 1.8 m, height ~1.7 m, budget 5000/state
//
// Usage: node assets/tools/asset-pipeline/pairs/c2-defence/build_barricades.mjs [--no-lod] [--stats] [--only stakes|cheval|cart]
// Shape/material steps only; colliders are defined per state and validated by validate_c2.mjs.
import {
  P, LOD1, mark, finalizeAsset, addLathe, addDiamond, addStone, addRubblePile, addFallenBeam,
  addBanner, addLantern, addShield, addBarrel, addCrate, addSack, kitColor, scorchAt,
  ColourMesh, addBox, addBeam, addSpike, addBlob,
  hex, mixc, scalec, clampc, hash3, rng, eulerBasis, applyBasis, vadd, vsub, vmul, vlen, vnorm, vcross, smooth, clamp01, vary, pick,
  addKit, kitTris, fs, path,
} from './lib_def.mjs';
import { mulBasis } from './lib_c2.mjs';

const ONLY = (() => { const i = process.argv.indexOf('--only'); return i > 0 ? process.argv[i + 1] : null; })();
const ch = (s, k) => s.charCodeAt(k % s.length);

// ---------------------------------------------------------------- shared barricade helpers
const woodTone = (c, lo = 0.7, hi = 1.12) => ({ axis, s }) => (axis === 1 ? scalec(c, s > 0 ? hi : lo) : c);
const woodPick = (rnd) => pick([P.timber, mixc(P.timber, P.timberLight, 0.4), mixc(P.timber, P.timberGrey, 0.35), P.timberLight, mixc(P.timber, P.timberDark, 0.28)], rnd());

/** Sharpened stake / post. Base at (x, y0, z), top at +(dx, h, dz); tapered cut tip. */
function stake(mesh, rnd, { x, z, y0 = 0, h = 1.28, r = 0.092, dx = 0, dz = 0, col = null, tip = 0.3, charred = 0, split = false, sides = 4 }) {
  const base = mixc(col ?? woodPick(rnd), P.char, clamp01(charred) * 0.55);
  const c = vary(base, rnd, 0.11);
  const from = [x, y0, z], to = [x + dx, y0 + h, z + dz];
  addBeam(mesh, { from, to, width: r * 1.72, height: r * 1.72, bevel: 0.02, color: woodTone(c, 0.68, 1.12), edgeColor: scalec(c, 1.2), up: [0, 0, 1] });
  const d = vnorm(vsub(to, from));
  const tipBase = mixc(mixc(P.cutWood, P.plankPale, 0.35), P.char, clamp01(charred) * 0.72);
  if (split) {
    const a = vnorm(vadd(d, [0.16, 0, 0.1])), b = vnorm(vadd(d, [-0.15, 0, -0.09]));
    addSpike(mesh, { at: to, dir: a, len: tip * 0.86, r: r * 0.8, sides: 4, phase: Math.PI / 4, color: mixc(tipBase, P.cutWood, 0.3), tipColor: mixc(tipBase, P.plankPale, 0.35), cap: false });
    addSpike(mesh, { at: to, dir: b, len: tip * 0.6, r: r * 0.62, sides: 4, phase: Math.PI / 4, color: mixc(tipBase, P.charMid, 0.35), tipColor: tipBase, cap: false });
  } else {
    addSpike(mesh, { at: to, dir: d, len: tip, r: r * 0.98, sides, phase: Math.PI / 4, color: tipBase, tipColor: mixc(tipBase, P.plankPale, 0.42), cap: false });
  }
}

/** Short snapped/charred stump with jagged splinter top. */
function stump(mesh, rnd, { x, z, h = 0.32, r = 0.095, col = null, charred = 0.45, dx = 0, dz = 0 }) {
  const base = mixc(col ?? woodPick(rnd), P.char, clamp01(charred) * 0.6);
  const c = vary(base, rnd, 0.1);
  addBeam(mesh, { from: [x, 0, z], to: [x + dx, h, z + dz], width: r * 1.7, height: r * 1.7, bevel: 0.018, color: woodTone(c, 0.68, 1.12), edgeColor: scalec(c, 1.18), up: [0, 0, 1] });
  const d = vnorm([dx, h, dz]);
  addSpike(mesh, { at: [x + dx, h - 0.02, z + dz], dir: vnorm(vadd(d, [0.2, 0, 0.14])), len: 0.16 + rnd() * 0.08, r: r * 0.82, sides: 4, phase: rnd() * 3, color: mixc(P.charMid, P.timberDark, 0.4), tipColor: P.charMid, cap: false });
  addSpike(mesh, { at: [x + dx, h - 0.03, z + dz], dir: vnorm(vadd(d, [-0.18, 0, -0.1])), len: 0.1 + rnd() * 0.08, r: r * 0.55, sides: 4, phase: rnd() * 3, color: mixc(P.charMid, P.soot, 0.3), tipColor: P.charMid, cap: false });
}

/** Lie a stake down on the ground as debris (beam + one or two split tip shards). */
function fallenStake(mesh, rnd, { x, z, y = 0.085, len = 1.05, r = 0.085, yaw = 0, pitch = 0, charred = 0.35, split = true }) {
  const b = eulerBasis([0, yaw, pitch]);
  const dir = b[2];
  const p0 = [x - dir[0] * len / 2, y, z - dir[2] * len / 2];
  const p1 = [x + dir[0] * len / 2, Math.max(0.055, y + dir[1] * len / 2), z + dir[2] * len / 2];
  const c = mixc(vary(woodPick(rnd), rnd, 0.1), P.char, charred * 0.5);
  addBeam(mesh, { from: p0, to: p1, width: r * 1.65, height: r * 1.65, bevel: 0.018, color: woodTone(c, 0.68, 1.12), edgeColor: scalec(c, 1.18), up: [0, 1, 0] });
  const d = vnorm(vsub(p1, p0));
  const tipC = mixc(P.cutWood, P.char, charred * 0.6);
  addSpike(mesh, { at: p1, dir: d, len: len * 0.26, r: r * 0.95, sides: 4, phase: Math.PI / 4, color: tipC, tipColor: mixc(tipC, P.plankPale, 0.3), cap: false });
  if (split) addSpike(mesh, { at: p1, dir: vnorm(vadd(d, [b[0][0] * 0.4, 0.2, b[0][2] * 0.4])), len: len * 0.16, r: r * 0.55, sides: 4, phase: 0.7, color: mixc(tipC, P.charMid, 0.4), tipColor: P.charMid, cap: false });
}

/** Iron band with rust-varied segments + rivets. */
function ironBand(mesh, rnd, { x = 0, y, z = 0, len, rotY = 0, tiltZ = 0, h = 0.075, thick = 0.034, rust = 0.28, segs = 2, rivets = true }) {
  const b = eulerBasis([0, rotY, tiltZ]);
  const n = LOD1 ? 1 : segs;
  for (let k = 0; k < n; k += 1) {
    const l0 = -len / 2 + (k / n) * len, l1 = l0 + len / n + 0.022;
    const hv = hash3(k * 1.7 + y, 2.1, x * 3 + 1.3);
    const c = mixc(vary(P.iron, rnd, 0.1), P.ironRust, rust * (0.2 + 0.8 * hv));
    const lx = (l0 + l1) / 2;
    addBox(mesh, { center: [x + b[0][0] * lx, y + b[0][1] * lx, z + b[2][0] * lx], size: [l1 - l0, h, thick], bevel: LOD1 ? 0 : 0.01, color: woodTone(c, 0.72, 1.18), edgeColor: scalec(c, 1.3), basis: b });
  }
  if (rivets && !LOD1) {
    const nr = Math.max(2, Math.round(len / 0.44));
    for (let i = 0; i <= nr; i += 1) {
      const lx = -len / 2 + (i / nr) * len;
      addDiamond(mesh, [x + b[0][0] * lx, y + b[0][1] * lx, z + b[2][0] * lx + b[2][2] * 0.026], 0.026, mixc(P.ironLight, P.ironRust, i % 3 ? 0.15 : 0.42));
    }
  }
}

/** Rope lashing collar (two wraps + knot). */
function lash(mesh, rnd, { x, y, z, rx = 0.15, ry = 0.13, rz = 0.15, rotY = 0, tiltZ = 0, tiltX = 0 }) {
  const b = eulerBasis([tiltX, rotY, tiltZ]);
  const rc = vary(mixc(P.rope, P.timberDark, 0.24), rnd, 0.1);
  const wraps = LOD1 ? [-0.02] : [-0.032, 0.032];
  for (const off of wraps) {
    const p = [x + b[1][0] * off, y + b[1][1] * off, z + b[1][2] * off];
    addBox(mesh, { center: p, size: [rx * 2, 0.046, rz * 2], bevel: 0, color: mixc(rc, P.timberDark, off > 0 ? 0.12 : 0), basis: b });
  }
  if (!LOD1) addDiamond(mesh, [x + b[0][0] * rx * 0.7, y + 0.015, z + b[2][2] * rz * 0.9], 0.036, mixc(rc, P.straw, 0.18));
  void ry;
}

/** Torn cloth streamer tied to a stake/beam. */
function clothStrip(mesh, rnd, { x, y, z, w = 0.14, h = 0.42, rotY = 0, tilt = 0, col = P.cloth, torn = 0, faded = 0 }) {
  const b = eulerBasis([0, rotY, tilt]);
  const ex = b[0], ez = b[2];
  const at = (lx, ly, lz) => [x + ex[0] * lx + ex[1] * ly + ex[2] * lz, y + ly, z + ez[0] * lx + ez[1] * ly + ez[2] * lz];
  const c = mixc(mixc(col, P.char, 0.12 + faded * 0.25), P.clothDark, 0.25);
  // two hanging panels, right one shorter when torn
  for (let i = 0; i < 2; i += 1) {
    const lx0 = -w + i * w, lx1 = i * w;
    const hh = i === 1 ? h * (1 - torn * 0.55) : h;
    const a = at(lx0, 0, 0.02), bq = at(lx1, 0, 0.02), cq = at(lx1, -hh, 0.035), dq = at(lx0, -(h - torn * 0.08), 0.035);
    mesh.quad(a, bq, cq, dq, mixc(c, i ? P.timberDark : c, 0.0));
    mesh.quad(bq, a, dq, cq, scalec(c, 0.62));
  }
  void rnd;
}

/** Cheap crate: bevelled box + battens + iron corner strips (<= ~110 tris). */
function smallCrate(mesh, rnd, x, y, z, { s = 0.56, h = null, rotY = 0, col = null, broken = false, darken = 0 }) {
  const H = h ?? s;
  const b = eulerBasis([0, rotY, 0]);
  const c = mixc(vary(col ?? woodPick(rnd), rnd, 0.1), P.char, darken);
  addBox(mesh, { center: [x, y + H / 2, z], size: [s, H, s], bevel: LOD1 ? 0 : 0.03, color: woodTone(c, 0.72, 1.12), edgeColor: scalec(c, 1.18), basis: b });
  if (!LOD1) {
    const ex = b[0], ez = b[2];
    const at = (lx, ly, lz) => [x + ex[0] * lx + ez[0] * lz, y + H / 2 + ly, z + ex[2] * lx + ez[2] * lz];
    // face battens on +Z / -Z
    for (const sz of [-1, 1]) for (const sy of [-0.3, 0.3]) {
      if (broken && sz > 0 && sy > 0) continue;
      addBox(mesh, { center: at(0, H * sy, sz * (s / 2 + 0.012)), size: [s * 0.96, 0.07, 0.035], bevel: 0, color: mixc(c, P.timberDark, 0.28), basis: b });
    }
    // iron corner straps
    for (const sx of [-1, 1]) addBox(mesh, { center: at(sx * (s / 2 - 0.03), 0, s / 2 + 0.014), size: [0.055, H * 0.94, 0.028], bevel: 0, color: mixc(P.iron, P.ironRust, 0.3), basis: b });
  }
}

/** Lying wheel (flat on ground, wheel plane XZ): rim segments + spokes + hub + iron tyre strips. */
function lyingWheel(mesh, rnd, { x, z, y = 0.065, r = 0.42, yaw = 0, tiltCX = 0, tiltCZ = 0, col = null, broken = false, charred = 0 }) {
  const parent = eulerBasis([tiltCX, yaw, tiltCZ]);
  const at = (lx, ly, lz) => { const p = applyBasis(parent, [lx, ly, lz]); return [x + p[0], y + p[1], z + p[2]]; };
  const wc = mixc(vary(col ?? P.timber, rnd, 0.1), P.char, charred * 0.5);
  const rc = mixc(wc, P.timberDark, 0.22);
  const segs = LOD1 ? 6 : 10;
  for (let i = 0; i < segs; i += 1) {
    if (broken && (i === 3 || i === 4)) continue;
    const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2, am = (a0 + a1) / 2;
    const len = 2 * r * Math.sin(Math.PI / segs) * 1.08;
    const tang = [-Math.sin(am), 0, Math.cos(am)], rad = [Math.cos(am), 0, Math.sin(am)];
    const lb = [tang, [0, 1, 0], rad];
    const wb = lb.map((row) => applyBasis(parent, row));
    const c = vary(rc, rnd, 0.14);
    addBox(mesh, { center: at(Math.cos(am) * r, 0, Math.sin(am) * r), size: [len, 0.075, 0.11], bevel: LOD1 ? 0 : 0.016, color: woodTone(c, 0.7, 1.12), edgeColor: scalec(c, 1.18), basis: wb });
    // iron tyre strip on the rim
    if (!LOD1 && i % 2 === 0) addBox(mesh, { center: at(Math.cos(am) * (r + 0.055), 0, Math.sin(am) * (r + 0.055)), size: [len * 0.92, 0.05, 0.035], bevel: 0, color: mixc(P.iron, P.ironRust, 0.35), basis: wb });
  }
  const spokes = LOD1 ? 2 : 4;
  for (let i = 0; i < spokes; i += 1) {
    const a = (i / spokes) * Math.PI * 2 + 0.4;
    const lb = [[Math.cos(a), 0, Math.sin(a)], [0, 1, 0], [-Math.sin(a), 0, Math.cos(a)]];
    const wb = lb.map((row) => applyBasis(parent, row));
    const c = vary(wc, rnd, 0.1);
    addBox(mesh, { center: at(Math.cos(a) * r * 0.5, 0, Math.sin(a) * r * 0.5), size: [r * 0.95, 0.06, 0.075], bevel: 0, color: woodTone(c, 0.72, 1.1), basis: wb });
  }
  // hub
  const hubR = 0.075;
  addBox(mesh, { center: at(0, 0, 0), size: [hubR * 2, 0.16, hubR * 2], bevel: LOD1 ? 0 : 0.02, color: mixc(P.timberDark, P.iron, 0.35), basis: parent });
}

/** Grain spill mound + scattered kernels. */
function grainSpill(mesh, rnd, { x, z, rx = 0.42, rz = 0.3, count = 8, y = 0.02 }) {
  const c = vary(mixc(mixc(P.straw, P.timber, 0.22), P.cutWood, 0.25), rnd, 0.1);
  addBlob(mesh, { center: [x, y + 0.03, z], radii: [rx, 0.07, rz], seg: LOD1 ? 5 : 7, rings: 3, color: c, colorFn: (p, n) => scalec(c, 0.82 + 0.3 * clamp01(n[1] * 0.5 + 0.5)), jitter: () => 0.82 + rnd() * 0.3 });
  if (!LOD1) for (let i = 0; i < count; i += 1) {
    const a = rnd() * Math.PI * 2, rr = 0.6 + rnd() * 0.9;
    addBox(mesh, { center: [x + Math.cos(a) * rx * rr, y + 0.025, z + Math.sin(a) * rz * rr], size: [0.055, 0.03, 0.04], bevel: 0, color: vary(mixc(P.straw, P.cutWood, 0.5), rnd, 0.12), basis: eulerBasis([rnd() * 30, rnd() * 180, 0]) });
  }
}

/** Cheap wood splinter / chip (bevel-free box). */
function chip(mesh, rnd, x, z, { y = 0.03, len = 0.26, wid = 0.045, yaw = 0, col = null, charred = 0.35 } = {}) {
  const c = mixc(vary(col ?? woodPick(rnd), rnd, 0.12), P.char, charred);
  addBox(mesh, { center: [x, y, z], size: [len, 0.034, wid], bevel: 0, color: woodTone(c, 0.72, 1.15), basis: eulerBasis([0, yaw, 0]) });
}

/** Rope coil on the ground / bench. */
function ropeCoil(mesh, rnd, { x, z, y = 0, r = 0.19, h = 0.1, col = null }) {
  const c = vary(col ?? mixc(P.rope, P.timberDark, 0.22), rnd, 0.08);
  addLathe(mesh, { x, y, z, sides: LOD1 ? 5 : 8, profile: [[r, 0], [r * 1.12, h * 0.35], [r * 0.95, h * 0.7], [r * 0.55, h * 0.92], [0, h * 0.95]], colFn: (b, i) => (b < 0 ? scalec(c, 0.55) : b % 2 ? mixc(c, P.timberDark, 0.2) : scalec(c, 0.92 + 0.12 * Math.sin(i * 2.1))), capTop: true, capBottom: false });
}

/** Mallet for work-in-progress states. */
function mallet(mesh, rnd, { x, z, y = 0.09, yaw = 0, tilt = 58 }) {
  const b = eulerBasis([0, yaw, 0]);
  const c = vary(P.timber, rnd, 0.1);
  const hb = eulerBasis([0, yaw, tilt]);
  const hp = applyBasis(hb, [0, 0.3, 0]);
  addBox(mesh, { center: [x + hp[0] * 0.5, y + hp[1] * 0.5, z + hp[2] * 0.5], size: [0.07, 0.34, 0.07], bevel: 0.012, color: woodTone(c, 0.72, 1.12), basis: hb });
  const hc = applyBasis(hb, [0, 0.5, 0]);
  addBox(mesh, { center: [x + hc[0] * 0.5 + b[0][0] * 0.09, y + hc[1] * 0.5, z + hc[2] * 0.5 + b[0][2] * 0.09], size: [0.2, 0.12, 0.13], bevel: 0.02, color: mixc(P.timberDark, P.char, 0.25), basis: eulerBasis([0, yaw, tilt]) });
}

/** Kit wagon (Prop_Wagon) tinted + scaled + rolled onto its side + grounded/centred at (cx,cz). */
function wagonKit(mesh, rnd, { cx = 0, cz = 0, y0 = 0, scale = 0.75, yaw = 90, roll = 90, squashY = 1, filter = null, char = 0, tint = null }) {
  const tmp = new ColourMesh();
  const kc = (col, mat, c) => {
    const n = hash3(Math.floor(c[0] * 3.1 + 0.7), Math.floor(c[1] * 3.1), Math.floor(c[2] * 3.1 + 0.4));
    const n2 = hash3(c[2] * 1.7 + 0.4, 1.7, c[0] * 1.9);
    let out = mixc(col, n > 0.48 ? P.timber : P.timberDark, 0.44);
    out = mixc(out, P.timberGrey, 0.16 + 0.24 * n2);
    if (n > 0.85) out = mixc(out, P.ironRust, 0.28);
    if (char > 0) out = mixc(out, mixc(P.char, P.soot, 0.4), char * (0.35 + 0.45 * hash3(c[0] * 4.1, c[1] * 4.1, c[2] * 4.1)));
    out = scalec(out, 0.82 + 0.32 * hash3(c[0] * 1.9, c[1] * 1.9, c[2] * 1.9));
    if (tint) out = mixc(out, tint, 0.2);
    return clampc(out);
  };
  addKit(tmp, 'Prop_Wagon', { x: 0, y: 0, z: 0 }, { colorFn: kc, filter });
  const B = eulerBasis([0, yaw, roll]);
  const tris = [];
  let mn = [9, 9, 9], mx = [-9, -9, -9];
  for (const t of tmp.tris) {
    const v = t.v.map((p) => applyBasis(B, vmul(p, scale)));
    for (const p of v) for (let k = 0; k < 3; k += 1) { mn[k] = Math.min(mn[k], p[k]); mx[k] = Math.max(mx[k], p[k]); }
    tris.push({ v, c: t.c, n: t.n });
  }
  const cx0 = 0.5 * (mn[0] + mx[0]), cz0 = 0.5 * (mn[2] + mx[2]);
  for (const t of tris) {
    const v = t.v.map((p) => [p[0] - cx0 + cx, (p[1] - mn[1]) * squashY + y0, p[2] - cz0 + cz]);
    mesh.tris.push({ v, n: t.n, c: t.c });
  }
  return { width: mx[0] - mn[0], depth: mx[2] - mn[2], height: (mx[1] - mn[1]) * squashY };
}

// ================================================================ ASSET 1: barricade_stakes
const ST = { resDir: 'res://assets/models/pairs/c2-defence/barricade_stakes', budget: 3000, lod1Begin: 40.0 };

function stakesIntact() {
  const mesh = new ColourMesh(); const rnd = rng(701);
  // 15 sharpened stakes in a slightly staggered palisade; a few split/charred tips
  const n = 15;
  for (let i = 0; i < n; i += 1) {
    const t = i / (n - 1);
    const x = -1.38 + t * 2.76;
    const hv = hash3(i * 1.7, 3.1, 0.4);
    const hv2 = hash3(i * 2.3 + 0.7, 5.2, 1.3);
    const h = 1.17 + hv * 0.16;
    const col = pick([P.timber, mixc(P.timber, P.timberLight, 0.4), mixc(P.timber, P.timberGrey, 0.34), P.timberLight, mixc(P.timber, P.timberDark, 0.3)], hv2);
    stake(mesh, rnd, {
      x, z: (i % 2 ? 0.045 : -0.04) + (hv - 0.5) * 0.03, h, r: 0.086 + hv2 * 0.028,
      dx: (hv - 0.5) * 0.08, dz: (hv2 - 0.5) * 0.05,
      col, tip: 0.27 + hv * 0.07, charred: i === 4 || i === 11 ? 0.35 : 0,
      split: i === 3 || i === 10, sides: i % 3 === 0 ? 5 : 4,
    });
  }
  mark(mesh, 'stakes');
  // rear ledger rails + one diagonal brace
  const railC = mixc(P.timberDark, P.timber, 0.35);
  for (const [y, z, tiltX] of [[0.46, -0.165, -4], [1.04, -0.155, 3]]) {
    addBeam(mesh, { from: [-1.46, y, z], to: [1.46, y + 0.02, z], width: 0.11, height: 0.16, bevel: 0.024, color: woodTone(vary(railC, rnd, 0.08), 0.68, 1.14), edgeColor: scalec(P.timber, 1.2), up: [0, 0, 1], });
    void tiltX;
  }
  addBeam(mesh, { from: [-1.05, 0.12, -0.26], to: [0.75, 1.16, -0.24], width: 0.09, height: 0.11, bevel: 0.02, color: woodTone(vary(railC, rnd, 0.07), 0.7, 1.12), up: [0, 0, 1] });
  mark(mesh, 'rails');
  // front iron bands with rivets
  ironBand(mesh, rnd, { y: 0.4, z: 0.135, len: 2.86, rust: 0.26, segs: 3 });
  ironBand(mesh, rnd, { y: 0.96, z: 0.135, len: 2.82, rust: 0.34, segs: 3 });
  // rope lashings binding the rails to stakes
  for (const [lx, ly, lz] of [[-1.18, 0.46, -0.06], [-0.18, 0.46, -0.06], [0.82, 0.46, -0.06], [-0.72, 1.04, -0.05], [0.42, 1.04, -0.05], [1.18, 1.04, -0.05]]) lash(mesh, rnd, { x: lx, y: ly, z: lz, rx: 0.15, rz: 0.15 });
  mark(mesh, 'bands+lashings');
  // broad foot stones + wedges
  for (const [sx, sz, rot] of [[-1.1, -0.27, 12], [0.12, -0.29, -8], [1.16, -0.27, 18], [-0.45, 0.24, -22], [0.72, 0.24, 10]]) {
    addStone(mesh, rnd, { center: [sx, 0.085, sz], size: [0.42 + rnd() * 0.16, 0.17 + rnd() * 0.06, 0.3 + rnd() * 0.08], rotY: rot, darken: 0.26 });
  }
  // red marker streamer on a right-hand stake
  clothStrip(mesh, rnd, { x: 0.88, y: 1.26, z: 0.075, w: 0.075, h: 0.36, rotY: 8, col: P.cloth, torn: 0.25, faded: 0.15 });
  mark(mesh, 'foot+streamer');
  return { mesh, colliders: [{ center: [0, 0.78, 0], size: [3.0, 1.56, 0.62] }], meta: { door_clearance: { note: 'linear palisade blocker; blocks along X' } } };
}

function stakesUnderConstruction() {
  const mesh = new ColourMesh(); const rnd = rng(702);
  // sill beams / stringers laid on the ground at the front and rear
  for (const z of [0.14, -0.16]) addBeam(mesh, { from: [-1.42, 0.07, z], to: [1.42, 0.07, z], width: 0.12, height: 0.13, bevel: 0.02, color: woodTone(vary(P.timberDark, rnd, 0.08), 0.7, 1.12), up: [0, 0, 1] });
  // left half already set (7 stakes); a couple charred-free
  for (let i = 0; i < 7; i += 1) {
    const x = -1.38 + i * 0.23;
    const hv = hash3(i * 1.7, 4.1, 0.9);
    stake(mesh, rnd, { x, z: i % 2 ? 0.045 : -0.04, h: 1.15 + hv * 0.14, r: 0.088 + hv * 0.02, dx: (hv - 0.5) * 0.05, col: pick([P.timber, mixc(P.timber, P.timberLight, 0.4), P.timberLight], hash3(i, 2.1, 1.2)), tip: 0.28, split: i === 2 });
  }
  // one stake leaning in a not-yet-set hole + two loose stakes lying in front / on the bank
  stake(mesh, rnd, { x: 0.38, z: -0.16, h: 1.22, r: 0.092, dx: 0.3, dz: 0.42, col: mixc(P.timber, P.timberGrey, 0.35), tip: 0.29 });
  fallenStake(mesh, rnd, { x: 0.92, z: 0.42, y: 0.075, len: 1.06, yaw: 78, charred: 0.1, split: false });
  fallenStake(mesh, rnd, { x: 1.08, z: -0.34, y: 0.07, len: 0.9, yaw: 108, charred: 0.08, split: false });
  // one ledger beam resting across two trestle stones; the second half-attached
  addBeam(mesh, { from: [-0.25, 1.1, -0.17], to: [1.44, 1.13, -0.17], width: 0.11, height: 0.155, bevel: 0.024, color: woodTone(vary(P.timberDark, rnd, 0.08), 0.68, 1.14), up: [0, 0, 1] });
  addBox(mesh, { center: [0.86, 0.62, -0.17], size: [0.1, 0.84, 0.1], bevel: 0.02, color: vary(P.timber, rnd, 0.08), basis: eulerBasis([0, 0, 3]) });
  addBox(mesh, { center: [1.32, 0.56, -0.17], size: [0.1, 0.72, 0.1], bevel: 0.02, color: vary(P.timber, rnd, 0.08), basis: eulerBasis([0, 0, -4]) });
  // half fixed iron band on the left, loose lower band on the ground
  ironBand(mesh, rnd, { y: 0.62, x: -0.72, z: 0.14, len: 1.35, rust: 0.3, segs: 2 });
  // tools + materials: rope coil, mallet, small stone pile, loose planks, split wedge offcuts
  ropeCoil(mesh, rnd, { x: -1.22, z: 0.44, r: 0.19, h: 0.1 });
  mallet(mesh, rnd, { x: 0.12, z: 0.45, yaw: 18, tilt: 64 });
  for (const [sx, sz, rot] of [[-1.3, -0.4, 12], [-0.55, -0.42, -14], [-0.15, -0.42, 22], [0.28, 0.46, -8]]) addStone(mesh, rnd, { center: [sx, 0.085, sz], size: [0.34 + rnd() * 0.12, 0.17, 0.26 + rnd() * 0.08], rotY: rot, darken: 0.26 });
  for (let i = 0; i < 3; i += 1) addBox(mesh, { center: [1.05 + (i % 2) * 0.04, 0.045 + i * 0.072, 0.12 + (i % 2) * 0.03], size: [0.78, 0.065, 0.18], bevel: 0.012, color: vary(i % 2 ? P.timberLight : P.timberPale, rnd, 0.08), basis: eulerBasis([0, 16 + i * 4, 0]) });
  for (let i = 0; i < 5; i += 1) chip(mesh, rnd, -0.05 + rnd() * 0.78, 0.24 + rnd() * 0.3, { yaw: rnd() * 180, charred: 0.05 });
  ironBand(mesh, rnd, { y: 0.05, x: -0.08, z: 0.42, len: 1.2, rust: 0.25, segs: 1, rivets: false, rotY: 18 });
  mark(mesh, 'foundation');
  return {
    mesh,
    colliders: [{ center: [-0.5, 0.66, 0], size: [2.42, 1.32, 0.5] }],
    meta: { note: 'under construction: left half of the palisade set (x -1.45..0.45), right side timber on the ground' },
  };
}

function stakesDamaged() {
  const mesh = new ColourMesh(); const rnd = rng(703);
  // left-hand stakes still hold (5 full, 1 leaning, 1 snapped); centre gap; right-hand snapped/leaning
  const set = [
    { x: -1.36, h: 1.2, col: P.timber, z: -0.04, lean: 0.02 },
    { x: -1.13, h: 1.26, col: mixc(P.timber, P.timberLight, 0.4), z: 0.045, lean: -0.03 },
    { x: -0.9, h: 1.18, col: mixc(P.timber, P.timberGrey, 0.3), z: -0.04, lean: 0.05 },
    { x: -0.67, h: 1.27, col: P.timberLight, z: 0.045, lean: 0.12, charred: 0.25, split: true },
    { x: -0.44, h: 1.16, col: P.timber, z: -0.04, lean: 0.02 },
  ];
  for (const s of set) stake(mesh, rnd, { x: s.x, z: s.z, h: s.h, r: 0.092, dx: s.lean * 2.4, col: s.col, charred: s.charred || 0, split: s.split, tip: 0.29 });
  // snapped stump near centre-left + fallen top in front
  stump(mesh, rnd, { x: -0.2, z: 0.0, h: 0.58, r: 0.092, charred: 0.35, dx: 0.06, dz: 0.06 });
  // right half: two leaning outward hard, one snapped low, one gone
  stake(mesh, rnd, { x: 0.44, z: -0.02, h: 1.12, r: 0.09, dx: -0.38, dz: -0.32, col: mixc(P.timber, P.timberGrey, 0.35), charred: 0.15, tip: 0.27 });
  stake(mesh, rnd, { x: 0.88, z: 0.02, h: 1.06, r: 0.088, dx: 0.34, dz: 0.28, col: mixc(P.timber, P.timberDark, 0.25), charred: 0.3, split: true, tip: 0.26 });
  stump(mesh, rnd, { x: 1.33, z: 0.01, h: 0.44, r: 0.09, charred: 0.4, dx: 0.02, dz: -0.03 });
  // broken ledger: left section sagging, right section dropped/tilted, third splinter on ground
  addBeam(mesh, { from: [-1.44, 0.47, -0.165], to: [-0.12, 0.42, -0.15], width: 0.11, height: 0.16, bevel: 0.024, color: woodTone(vary(P.timberDark, rnd, 0.08), 0.68, 1.14), up: [0, 0, 1] });
  addBeam(mesh, { from: [0.12, 0.9, -0.15], to: [1.12, 0.38, 0.06], width: 0.11, height: 0.15, bevel: 0.022, color: woodTone(mixc(P.timberDark, P.timber, 0.3), 0.68, 1.12), up: [0, 0, 1] });
  addBeam(mesh, { from: [1.12, 0.38, 0.06], to: [1.44, 0.13, 0.26], width: 0.1, height: 0.14, bevel: 0.02, color: mixc(P.timberDark, P.char, 0.25), up: [0, 0, 1] });
  addBeam(mesh, { from: [-0.85, 1.04, -0.155], to: [0.22, 1.0, -0.14], width: 0.11, height: 0.16, bevel: 0.024, color: woodTone(vary(P.timberDark, rnd, 0.08), 0.68, 1.14), up: [0, 0, 1] });
  addBeam(mesh, { from: [-1.0, 0.14, -0.26], to: [0.1, 1.02, -0.24], width: 0.09, height: 0.11, bevel: 0.02, color: woodTone(vary(P.timberDark, rnd, 0.07), 0.7, 1.12), up: [0, 0, 1] });
  // one iron band still gripping the left side; a torn section hanging on the right
  ironBand(mesh, rnd, { y: 0.42, x: -0.86, z: 0.135, len: 1.15, rust: 0.34, segs: 2 });
  addBox(mesh, { center: [0.58, 0.62, 0.16], size: [0.56, 0.072, 0.034], bevel: 0.01, color: mixc(P.iron, P.ironRust, 0.45), basis: eulerBasis([0, 8, -58]) });
  for (const [lx, ly, lz] of [[-1.18, 0.46, -0.07], [-0.42, 0.44, -0.07], [-0.72, 1.04, -0.06]]) lash(mesh, rnd, { x: lx, y: ly, z: lz, rx: 0.15, rz: 0.15 });
  // torn streamer on surviving left stake
  clothStrip(mesh, rnd, { x: -1.13, y: 1.2, z: 0.1, w: 0.075, h: 0.3, rotY: -10, col: P.cloth, torn: 0.7, faded: 0.3 });
  // fallen stakes + snapped top + splinters + rubble
  fallenStake(mesh, rnd, { x: 0.25, z: 0.4, y: 0.078, len: 0.98, yaw: 82, charred: 0.35, split: true });
  fallenStake(mesh, rnd, { x: 1.08, z: -0.36, y: 0.072, len: 0.82, yaw: 104, charred: 0.4, split: true });
  for (let i = 0; i < 7; i += 1) chip(mesh, rnd, 0.1 + rnd() * 1.1, -0.3 + rnd() * 0.7, { y: 0.03, len: 0.18 + rnd() * 0.2, yaw: rnd() * 180, charred: 0.25 + rnd() * 0.25 });
  for (const [sx, sz, rot] of [[-1.16, -0.27, 10], [0.32, 0.3, -18], [0.98, 0.22, 24], [1.22, -0.32, -8], [-0.42, 0.28, 16]]) addStone(mesh, rnd, { center: [sx, 0.08, sz], size: [0.34 + rnd() * 0.14, 0.16 + rnd() * 0.05, 0.26 + rnd() * 0.08], rotY: rot, darken: 0.28 });
  mark(mesh, 'breach+rubble');
  return {
    mesh,
    colliders: [{ center: [0, 0.72, 0], size: [2.92, 1.44, 0.62] }],
    meta: { note: 'damaged: centre snapped, right-hand stakes leaning outward, left-hand run holds' },
  };
}

function stakesDestroyed() {
  const mesh = new ColourMesh(); const rnd = rng(704);
  // charred stumps at the old line
  for (const [x, z, h] of [[-1.25, 0.0, 0.36], [-0.62, 0.03, 0.25], [0.18, -0.02, 0.42], [0.94, 0.02, 0.28], [1.38, -0.02, 0.2]]) stump(mesh, rnd, { x, z, h, r: 0.09, charred: 0.72, dx: (rnd() - 0.5) * 0.06, dz: (rnd() - 0.5) * 0.06 });
  // fallen/splintered stakes lying across the debris (low, flat)
  fallenStake(mesh, rnd, { x: -0.75, z: 0.32, y: 0.075, len: 1.02, yaw: 82, charred: 0.68, split: true });
  fallenStake(mesh, rnd, { x: 0.42, z: -0.32, y: 0.07, len: 1.0, yaw: 100, charred: 0.62, split: true });
  fallenStake(mesh, rnd, { x: 0.85, z: 0.34, y: 0.07, len: 0.86, yaw: 112, charred: 0.7, split: false });
  fallenStake(mesh, rnd, { x: -0.22, z: -0.26, y: 0.065, len: 0.74, yaw: 62, charred: 0.72, split: true });
  // broken ledger beams in three pieces
  addBeam(mesh, { from: [-1.42, 0.075, -0.12], to: [-0.38, 0.085, 0.16], width: 0.11, height: 0.15, bevel: 0.02, color: woodTone(mixc(P.timberDark, P.char, 0.25), 0.68, 1.1), up: [0, 1, 0] });
  addBeam(mesh, { from: [-0.02, 0.07, 0.24], to: [0.72, 0.075, 0.02], width: 0.1, height: 0.14, bevel: 0.02, color: woodTone(mixc(P.timberDark, P.timber, 0.25), 0.68, 1.1), up: [0, 1, 0] });
  addBeam(mesh, { from: [1.02, 0.07, -0.16], to: [1.48, 0.08, 0.2], width: 0.1, height: 0.13, bevel: 0.02, color: mixc(P.timberDark, P.char, 0.35), up: [0, 1, 0] });
  // torn band + scattered rivets + rope scrap + streamer rag
  addBox(mesh, { center: [0.35, 0.06, 0.4], size: [0.62, 0.05, 0.11], bevel: 0.012, color: mixc(P.iron, P.ironRust, 0.45), basis: eulerBasis([0, 12, 4]) });
  for (let i = 0; i < 5; i += 1) addDiamond(mesh, [-0.5 + i * 0.36, 0.04, 0.2 + (i % 2) * 0.28], 0.028, mixc(P.ironLight, P.ironRust, i % 2 ? 0.45 : 0.12));
  lash(mesh, rnd, { x: -1.06, y: 0.08, z: 0.32, rx: 0.14, rz: 0.13, rotY: 25 });
  clothStrip(mesh, rnd, { x: 0.9, y: 0.16, z: 0.42, w: 0.09, h: 0.25, rotY: 64, tilt: 78, col: P.cloth, torn: 0.85, faded: 0.5 });
  // graded sooty rubble: 7 stones + 2 anchors + wood chips
  for (const [sx, sz, rot] of [[-1.45, 0.36, 22], [-0.55, -0.36, -12], [0.06, 0.34, 34], [0.72, -0.28, -20], [1.34, 0.25, 14], [-1.08, -0.25, 8]]) addStone(mesh, rnd, { center: [sx, 0.08 + (rnd() * 0.03), sz], size: [0.32 + rnd() * 0.14, 0.15 + rnd() * 0.05, 0.24 + rnd() * 0.08], rotY: rot, darken: 0.55 + rnd() * 0.15 });
  addStone(mesh, rnd, { center: [0.02, 0.11, -0.02], size: [0.5, 0.24, 0.34], rotY: 24, tiltX: 10, tiltZ: -12, darken: 0.58 });
  addStone(mesh, rnd, { center: [0.86, 0.1, 0.0], size: [0.44, 0.2, 0.3], rotY: -28, tiltX: -8, tiltZ: 14, darken: 0.56 });
  for (let i = 0; i < 12; i += 1) chip(mesh, rnd, -1.3 + rnd() * 2.6, -0.4 + rnd() * 0.8, { y: 0.025 + rnd() * 0.02, len: 0.16 + rnd() * 0.2, yaw: rnd() * 180, charred: 0.4 + rnd() * 0.35 });
  for (const [ax, az, ar] of [[-0.22, 0.1, 0.34], [0.58, -0.08, 0.28]]) {
    const ac = mixc(P.soot, P.ash, 0.35);
    addBlob(mesh, { center: [ax, 0.045, az], radii: [ar, 0.045, ar * 0.72], seg: LOD1 ? 5 : 7, rings: 3, color: ac, colorFn: (p, n) => scalec(ac, 0.8 + 0.35 * clamp01(n[1] * 0.5 + 0.5)), jitter: () => 0.82 + rnd() * 0.3 });
  }
  addStone(mesh, rnd, { center: [-0.34, 0.07, -0.34], size: [0.3, 0.14, 0.22], rotY: 18, darken: 0.85, color: mixc(P.soot, P.char, 0.4) });
  addStone(mesh, rnd, { center: [0.66, 0.065, 0.28], size: [0.26, 0.12, 0.2], rotY: -32, darken: 0.85, color: mixc(P.soot, P.char, 0.4) });
  mark(mesh, 'debris');
  return {
    mesh,
    colliders: [{ center: [0, 0.17, 0], size: [2.95, 0.34, 0.86] }],
    meta: { note: 'destroyed: low debris field, top surface <= 0.45 m' },
  };
}

// ================================================================ ASSET 2: barricade_cheval
const CH = { resDir: 'res://assets/models/pairs/c2-defence/barricade_cheval', budget: 2500, lod1Begin: 40.0 };

/** One crossed X pair at x on the cheval spine; returns nothing. */
function chevalPair(mesh, rnd, { x, h = 1.3, halfZ = 0.41, leanX = 0, charred = 0, split = false, missing = false }) {
  if (missing) return;
  const hv = hash3(x * 2.1, 1.7, 0.4);
  const colA = mixc(woodPick(rnd), P.char, charred * 0.45);
  const colB = mixc(woodPick(rnd), P.char, charred * 0.45);
  // beam A: from ground at z=-halfZ to tip at z=+0.3, y=h
  stake(mesh, rnd, { x: x - 0.03, z: -halfZ, h, r: 0.075, dx: leanX + (hv - 0.5) * 0.04, dz: halfZ + 0.28, col: colA, tip: 0.24, charred, split });
  // beam B: mirror, from ground at z=+halfZ to tip at z=-0.3
  stake(mesh, rnd, { x: x + 0.03, z: halfZ, h: h * 0.97, r: 0.075, dx: leanX - (hv - 0.5) * 0.04, dz: -(halfZ + 0.28), col: colB, tip: 0.23, charred, split: false });
}

function chevalIntact() {
  const mesh = new ColourMesh(); const rnd = rng(711);
  // low ground runners along X at z = +-0.4
  for (const z of [-0.41, 0.41]) addBeam(mesh, { from: [-1.42, 0.065, z], to: [1.42, 0.065, z], width: 0.12, height: 0.11, bevel: 0.022, color: woodTone(vary(P.timberDark, rnd, 0.08), 0.7, 1.12), up: [0, 0, 1] });
  // central spine log on the crossings at y ~0.72
  addBeam(mesh, { from: [-1.46, 0.72, 0], to: [1.46, 0.74, 0], width: 0.15, height: 0.16, bevel: 0.026, color: woodTone(vary(mixc(P.timberDark, P.timber, 0.35), rnd, 0.08), 0.68, 1.14), up: [0, 0, 1] });
  // 6 crossed pairs
  const xs = [-1.28, -0.77, -0.26, 0.25, 0.76, 1.27];
  xs.forEach((x, i) => chevalPair(mesh, rnd, { x, h: 1.22 + hash3(i * 1.9, 2.7, 0.3) * 0.12, leanX: (hash3(i * 3.1, 1.1, 0.6) - 0.5) * 0.08, charred: i === 4 ? 0.25 : 0, split: i === 1 || i === 3 }));
  mark(mesh, 'crossed pairs');
  // rope lashings at every crossing + iron staples on two
  for (const x of xs) lash(mesh, rnd, { x, y: 0.72, z: 0, rx: 0.13, ry: 0.14, rz: 0.2 });
  for (const [ix, iy] of [[1, 0.74], [4, 0.74]]) addBox(mesh, { center: [xs[ix], iy + 0.02, 0], size: [0.2, 0.1, 0.28], bevel: 0.014, color: mixc(P.iron, P.ironRust, 0.3) });
  // spine iron band on the left + rusted rivets
  ironBand(mesh, rnd, { y: 0.72, z: 0.092, len: 0.48, x: -1.02, rotY: 0, rust: 0.32, segs: 2, rivets: true });
  // stone chocks + a stake wedge + two red marker strips on the end pair
  for (const [sx, sz, rot] of [[-1.26, -0.47, 14], [0.02, 0.47, -18], [1.24, -0.47, 24], [-0.5, 0.47, 8]]) addStone(mesh, rnd, { center: [sx, 0.07, sz], size: [0.34 + rnd() * 0.12, 0.14 + rnd() * 0.04, 0.24 + rnd() * 0.08], rotY: rot, darken: 0.28 });
  clothStrip(mesh, rnd, { x: 1.22, y: 1.2, z: -0.1, w: 0.07, h: 0.32, rotY: 4, col: P.cloth, torn: 0.25, faded: 0.1 });
  mark(mesh, 'lashings+chocks');
  return {
    mesh,
    colliders: [{ center: [0, 0.72, 0], size: [3.0, 1.44, 0.92] }],
    meta: { door_clearance: { note: 'chevaux-de-frise anti-infantry obstacle; blocks along X, depth 1.0 m' } },
  };
}

function chevalUnderConstruction() {
  const mesh = new ColourMesh(); const rnd = rng(712);
  // one runner laid; second runner half on the ground beside
  addBeam(mesh, { from: [-1.42, 0.065, 0.41], to: [1.42, 0.065, 0.41], width: 0.12, height: 0.11, bevel: 0.022, color: woodTone(vary(P.timberDark, rnd, 0.08), 0.7, 1.12), up: [0, 0, 1] });
  addBeam(mesh, { from: [-1.3, 0.07, -0.58], to: [0.75, 0.08, -0.52], width: 0.12, height: 0.11, bevel: 0.022, color: woodTone(vary(P.timber, rnd, 0.08), 0.7, 1.12), up: [0, 0, 1] });
  // spine resting on two trestle stones at the left
  addBeam(mesh, { from: [-1.44, 0.68, 0], to: [0.28, 0.7, 0], width: 0.15, height: 0.16, bevel: 0.026, color: woodTone(vary(mixc(P.timberDark, P.timber, 0.35), rnd, 0.08), 0.68, 1.14), up: [0, 0, 1] });
  addStone(mesh, rnd, { center: [-0.95, 0.28, 0], size: [0.42, 0.56, 0.46], rotY: 12, tiltX: 4, tiltZ: -6, darken: 0.26 });
  addStone(mesh, rnd, { center: [0.05, 0.28, 0], size: [0.42, 0.56, 0.46], rotY: -10, tiltX: -4, tiltZ: 5, darken: 0.26 });
  // 3 crossed pairs set on the left (one only half-lashed), 3 loose stakes leaning/lying
  chevalPair(mesh, rnd, { x: -1.28, h: 1.28, split: false });
  chevalPair(mesh, rnd, { x: -0.76, h: 1.22, split: true });
  chevalPair(mesh, rnd, { x: -0.26, h: 1.19, leanX: 0.05 });
  lash(mesh, rnd, { x: -1.28, y: 0.69, z: 0, rx: 0.13, rz: 0.2 });
  lash(mesh, rnd, { x: -0.76, y: 0.69, z: 0, rx: 0.13, rz: 0.2 });
  stake(mesh, rnd, { x: 0.36, z: 0.34, h: 1.12, r: 0.075, dx: 0.36, dz: -0.38, col: woodPick(rnd), tip: 0.24 });
  stake(mesh, rnd, { x: 0.6, z: -0.36, h: 1.08, r: 0.075, dx: -0.12, dz: 0.5, col: woodPick(rnd), tip: 0.24, split: true });
  fallenStake(mesh, rnd, { x: 0.92, z: 0.46, y: 0.065, len: 1.02, yaw: 80, charred: 0.08, split: false });
  fallenStake(mesh, rnd, { x: 0.98, z: -0.34, y: 0.062, len: 0.92, yaw: 104, charred: 0.06, split: false });
  // rope coil + mallet + wedge stones + chips + loose lashing rope
  ropeCoil(mesh, rnd, { x: -0.32, z: 0.52, r: 0.17, h: 0.09 });
  mallet(mesh, rnd, { x: 0.22, z: 0.62, yaw: -14, tilt: 62 });
  for (const [sx, sz, rot] of [[-1.32, -0.28, 18], [-0.55, 0.26, -12], [0.42, 0.18, 22], [1.36, 0.22, -8]]) addStone(mesh, rnd, { center: [sx, 0.075, sz], size: [0.3 + rnd() * 0.12, 0.15, 0.22 + rnd() * 0.08], rotY: rot, darken: 0.26 });
  for (let i = 0; i < 6; i += 1) chip(mesh, rnd, -0.6 + rnd() * 1.7, -0.34 + rnd() * 0.76, { y: 0.025, yaw: rnd() * 180, charred: 0.05 });
  addBox(mesh, { center: [0.62, 0.06, 0.06], size: [0.66, 0.06, 0.16], bevel: 0.012, color: vary(P.timberLight, rnd, 0.08), basis: eulerBasis([0, 14, 0]) });
  mark(mesh, 'half-built');
  return {
    mesh,
    colliders: [{ center: [-0.28, 0.64, 0], size: [2.42, 1.28, 0.86] }],
    meta: { note: 'under construction: left pairs tied to the spine on trestles; right side stakes loose on the ground' },
  };
}

function chevalDamaged() {
  const mesh = new ColourMesh(); const rnd = rng(713);
  // runner: one intact left, one displaced
  addBeam(mesh, { from: [-1.42, 0.065, 0.41], to: [0.28, 0.07, 0.43], width: 0.12, height: 0.11, bevel: 0.022, color: woodTone(vary(P.timberDark, rnd, 0.08), 0.7, 1.12), up: [0, 0, 1] });
  addBeam(mesh, { from: [-0.35, 0.065, -0.46], to: [1.44, 0.07, -0.36], width: 0.12, height: 0.11, bevel: 0.022, color: woodTone(vary(P.timber, rnd, 0.08), 0.7, 1.12), up: [0, 0, 1] });
  // spine: left segment intact, right segment splintered/collapsed toward the ground
  addBeam(mesh, { from: [-1.46, 0.72, 0], to: [0.02, 0.72, 0], width: 0.15, height: 0.16, bevel: 0.026, color: woodTone(vary(mixc(P.timberDark, P.timber, 0.35), rnd, 0.08), 0.68, 1.14), up: [0, 0, 1] });
  addBeam(mesh, { from: [0.08, 0.68, 0.02], to: [1.02, 0.3, 0.14], width: 0.14, height: 0.15, bevel: 0.024, color: woodTone(mixc(P.timberDark, P.char, 0.2), 0.7, 1.12), up: [0, 0, 1] });
  addBox(mesh, { center: [0.02, 0.69, 0.01], size: [0.16, 0.15, 0.17], bevel: 0.02, color: mixc(P.charMid, P.timberDark, 0.4), basis: eulerBasis([12, 14, -8]) });
  // left pairs survive (3), one leaning; right pair toppled/one snapped
  chevalPair(mesh, rnd, { x: -1.28, h: 1.28, split: false });
  chevalPair(mesh, rnd, { x: -0.76, h: 1.24, split: true });
  chevalPair(mesh, rnd, { x: -0.26, h: 1.17, leanX: 0.14, charred: 0.25 });
  lash(mesh, rnd, { x: -1.28, y: 0.72, z: 0, rx: 0.13, rz: 0.2 });
  lash(mesh, rnd, { x: -0.76, y: 0.72, z: 0, rx: 0.13, rz: 0.2 });
  // broken right pair: one beam snapped at 0.55, other toppled outward
  stump(mesh, rnd, { x: 0.72, z: -0.2, h: 0.6, r: 0.075, charred: 0.42, dx: 0.05, dz: 0.12 });
  stake(mesh, rnd, { x: 0.78, z: 0.36, h: 0.78, r: 0.075, dx: 0.5, dz: 0.3, col: mixc(P.timber, P.timberGrey, 0.3), charred: 0.35, tip: 0.22 });
  fallenStake(mesh, rnd, { x: 0.98, z: -0.42, y: 0.07, len: 0.9, yaw: 32, charred: 0.4, split: true });
  fallenStake(mesh, rnd, { x: 1.28, z: 0.18, y: 0.068, len: 0.86, yaw: -26, charred: 0.45, split: true });
  // torn band piece, lashing scrap, streamer
  addBox(mesh, { center: [0.3, 0.05, 0.52], size: [0.5, 0.05, 0.11], bevel: 0.01, color: mixc(P.iron, P.ironRust, 0.42), basis: eulerBasis([0, 24, 6]) });
  for (let i = 0; i < 4; i += 1) addDiamond(mesh, [-0.1 + i * 0.32, 0.035, 0.42 + (i % 2) * 0.2], 0.024, mixc(P.ironLight, P.ironRust, i % 2 ? 0.4 : 0.1));
  clothStrip(mesh, rnd, { x: -1.2, y: 1.16, z: 0.14, w: 0.07, h: 0.28, rotY: -6, col: P.cloth, torn: 0.75, faded: 0.3 });
  // sooty rubble, stones, chips
  for (const [sx, sz, rot] of [[-1.28, -0.38, 14], [-0.5, 0.3, -18], [0.22, -0.26, 28], [0.72, 0.3, -8], [1.28, -0.32, 16]]) addStone(mesh, rnd, { center: [sx, 0.08, sz], size: [0.32 + rnd() * 0.13, 0.16, 0.24 + rnd() * 0.08], rotY: rot, darken: 0.36 });
  for (let i = 0; i < 10; i += 1) chip(mesh, rnd, -1.25 + rnd() * 2.5, -0.42 + rnd() * 0.86, { y: 0.025, len: 0.16 + rnd() * 0.2, yaw: rnd() * 180, charred: 0.25 + rnd() * 0.25 });
  mark(mesh, 'broken spine+rubble');
  return {
    mesh,
    colliders: [{ center: [0, 0.62, 0], size: [2.95, 1.24, 0.9] }],
    meta: { note: 'damaged: spine snapped at x ~ 0.05, right pairs collapsed, left pairs hold' },
  };
}

function chevalDestroyed() {
  const mesh = new ColourMesh(); const rnd = rng(714);
  // low debris field: broken shafts flat on the ground + charred stumps
  for (const [x, z, h] of [[-0.72, 0.28, 0.3], [-0.05, -0.24, 0.22], [0.66, 0.22, 0.34], [1.3, -0.22, 0.24]]) stump(mesh, rnd, { x, z, h, r: 0.075, charred: 0.72, dx: (rnd() - 0.5) * 0.05, dz: (rnd() - 0.5) * 0.05 });
  fallenStake(mesh, rnd, { x: -0.85, z: 0.34, y: 0.068, len: 1.05, yaw: 18, charred: 0.68, split: true });
  fallenStake(mesh, rnd, { x: 0.28, z: -0.3, y: 0.066, len: 1.06, yaw: -12, charred: 0.64, split: true });
  fallenStake(mesh, rnd, { x: 0.92, z: 0.3, y: 0.064, len: 0.95, yaw: 38, charred: 0.7, split: true });
  fallenStake(mesh, rnd, { x: -0.22, z: 0.08, y: 0.062, len: 0.86, yaw: -42, charred: 0.66, split: false });
  fallenStake(mesh, rnd, { x: 0.44, z: 0.44, y: 0.06, len: 0.7, yaw: 74, charred: 0.74, split: false });
  // snapped spine + runner pieces lying around
  addBeam(mesh, { from: [-1.46, 0.075, -0.14], to: [-0.28, 0.08, -0.34], width: 0.14, height: 0.15, bevel: 0.02, color: woodTone(mixc(P.timberDark, P.char, 0.25), 0.68, 1.1), up: [0, 1, 0] });
  addBeam(mesh, { from: [0.12, 0.07, 0.32], to: [1.12, 0.08, 0.06], width: 0.13, height: 0.14, bevel: 0.02, color: woodTone(mixc(P.timberDark, P.timber, 0.25), 0.68, 1.1), up: [0, 1, 0] });
  addBeam(mesh, { from: [1.12, 0.06, 0.06], to: [1.44, 0.07, -0.32], width: 0.12, height: 0.13, bevel: 0.018, color: mixc(P.timberDark, P.char, 0.35), up: [0, 1, 0] });
  addBeam(mesh, { from: [-1.38, 0.06, 0.44], to: [-0.6, 0.065, 0.52], width: 0.12, height: 0.11, bevel: 0.018, color: woodTone(P.timberDark, 0.7, 1.1), up: [0, 1, 0] });
  // torn band, rope scrap, streamer rag, rivets
  addBox(mesh, { center: [-0.22, 0.055, 0.44], size: [0.54, 0.05, 0.11], bevel: 0.01, color: mixc(P.iron, P.ironRust, 0.45), basis: eulerBasis([0, 26, 4]) });
  for (let i = 0; i < 4; i += 1) addDiamond(mesh, [-0.55 + i * 0.36, 0.035, -0.36 + (i % 2) * 0.72], 0.026, mixc(P.ironLight, P.ironRust, i % 2 ? 0.42 : 0.1));
  lash(mesh, rnd, { x: 0.98, y: 0.075, z: -0.42, rx: 0.14, rz: 0.13, rotY: 18 });
  clothStrip(mesh, rnd, { x: -0.96, y: 0.16, z: 0.2, w: 0.085, h: 0.24, rotY: 48, tilt: 76, col: P.cloth, torn: 0.85, faded: 0.45 });
  // rubble stones + anchors + chips
  for (const [sx, sz, rot] of [[-1.42, 0.3, 16], [-0.55, -0.36, -14], [0.1, 0.36, 30], [0.72, -0.34, -22], [1.32, 0.24, 12], [-1.1, -0.32, 8]]) addStone(mesh, rnd, { center: [sx, 0.08, sz], size: [0.32 + rnd() * 0.13, 0.15 + rnd() * 0.05, 0.24 + rnd() * 0.08], rotY: rot, darken: 0.54 + rnd() * 0.14 });
  addStone(mesh, rnd, { center: [0.04, 0.11, -0.02], size: [0.48, 0.22, 0.34], rotY: 22, tiltX: 10, tiltZ: -10, darken: 0.58 });
  addStone(mesh, rnd, { center: [0.8, 0.1, 0.02], size: [0.42, 0.19, 0.3], rotY: -26, tiltX: -8, tiltZ: 12, darken: 0.56 });
  for (let i = 0; i < 12; i += 1) chip(mesh, rnd, -1.34 + rnd() * 2.68, -0.46 + rnd() * 0.92, { y: 0.025 + rnd() * 0.02, len: 0.16 + rnd() * 0.2, yaw: rnd() * 180, charred: 0.4 + rnd() * 0.35 });
  for (const [ax, az, ar] of [[0.18, 0.06, 0.32], [-0.72, 0.06, 0.26]]) {
    const ac = mixc(P.soot, P.ash, 0.35);
    addBlob(mesh, { center: [ax, 0.04, az], radii: [ar, 0.04, ar * 0.7], seg: LOD1 ? 5 : 7, rings: 3, color: ac, colorFn: (p, n) => scalec(ac, 0.8 + 0.35 * clamp01(n[1] * 0.5 + 0.5)), jitter: () => 0.82 + rnd() * 0.3 });
  }
  addStone(mesh, rnd, { center: [-0.34, 0.07, -0.34], size: [0.3, 0.14, 0.22], rotY: 22, darken: 0.85, color: mixc(P.soot, P.char, 0.4) });
  addStone(mesh, rnd, { center: [1.05, 0.065, -0.28], size: [0.27, 0.12, 0.2], rotY: -26, darken: 0.85, color: mixc(P.soot, P.char, 0.4) });
  mark(mesh, 'debris');
  return {
    mesh,
    colliders: [{ center: [0, 0.18, 0], size: [2.95, 0.36, 0.98] }],
    meta: { note: 'destroyed: low debris field, top surface <= 0.48 m' },
  };
}

// ================================================================ ASSET 3: barricade_cart
const CA = { resDir: 'res://assets/models/pairs/c2-defence/barricade_cart', budget: 5000, lod1Begin: 45.0 };

/** Simplified far-LOD wagon stand-in (bevel-free boxes only): bed, ribs, wheels, axle. */
function wagonLod1(mesh, rnd, { cx = 0, cz = 0, h = 1.15, charred = 0, squash = 1 }) {
  const c = mixc(mixc(P.timber, P.timberGrey, 0.3), P.char, charred * 0.4);
  const H = h * squash;
  addBox(mesh, { center: [cx, H * 0.58, cz], size: [2.75, H * 0.66, 1.04], bevel: 0, color: woodTone(c, 0.72, 1.1) });
  addBox(mesh, { center: [cx, H * 0.94, cz - 0.06], size: [2.56, H * 0.16, 0.88], bevel: 0, color: woodTone(c, 0.66, 1.04) });
  addBox(mesh, { center: [cx, H * 0.2, cz + 0.14], size: [2.6, H * 0.18, 0.8], bevel: 0, color: scalec(c, 0.78) });
  for (const dx2 of [-0.92, -0.32, 0.32, 0.92]) addBox(mesh, { center: [cx + dx2, H * 0.58, cz + 0.54], size: [0.075, H * 0.58, 0.04], bevel: 0, color: scalec(c, 0.56) });
  // dark spoked wheel discs standing at the back/underside + axle beam
  for (const sx of [-0.86, 0.86]) {
    addBox(mesh, { center: [cx + sx, H * 0.36, cz - 0.3], size: [0.7 * Math.min(1, H / 0.8), 0.7 * Math.min(1, H / 0.8), 0.18], bevel: 0, color: mixc(P.timberDark, P.iron, 0.32) });
    addBox(mesh, { center: [cx + sx, H * 0.36, cz - 0.4], size: [0.2, 0.2, 0.08], bevel: 0, color: P.ironLight });
  }
  addBox(mesh, { center: [cx, H * 0.2, cz - 0.3], size: [2.6, 0.09, 0.1], bevel: 0, color: mixc(P.timberDark, P.iron, 0.3) });
}

function cartIntact() {
  const mesh = new ColourMesh(); const rnd = rng(721);
  if (LOD1) {
    wagonLod1(mesh, rnd, { cx: 0, cz: -0.05, h: 1.2 });
    addBox(mesh, { center: [0.72, 0.44, 0.72], size: [0.62, 0.88, 0.58], bevel: 0, color: P.timberLight });
    addBox(mesh, { center: [-0.75, 0.3, 0.66], size: [0.7, 0.6, 0.45], bevel: 0, color: P.straw });
    addBox(mesh, { center: [-1.35, 0.62, -0.2], size: [0.12, 1.24, 0.12], bevel: 0, color: P.timber });
  } else {
    // overturned wagon (Prop_Wagon, rolled onto its side, long axis along X)
    wagonKit(mesh, rnd, { cx: 0, cz: 0, scale: 0.75, yaw: 90, roll: 90 });
    // two reinforcing stakes driven in front of the tilted bed
    stake(mesh, rnd, { x: -1.36, z: 0.52, h: 1.38, r: 0.088, dx: 0.05, dz: -0.06, col: mixc(P.timber, P.timberDark, 0.2), tip: 0.25 });
    stake(mesh, rnd, { x: -1.05, z: 0.58, h: 1.24, r: 0.084, dx: -0.03, dz: -0.04, col: mixc(P.timber, P.timberGrey, 0.3), tip: 0.24, split: true });
    // vertical brace stake against the high side + cross brace beam
    addBeam(mesh, { from: [1.44, 0.12, -0.56], to: [1.1, 1.5, -0.18], width: 0.1, height: 0.11, bevel: 0.02, color: woodTone(vary(P.timber, rnd, 0.08), 0.7, 1.12), up: [0, 0, 1] });
    // crates stacked at the right-front + sacks tucked at the left-front
    smallCrate(mesh, rnd, 0.76, 0, 0.78, { s: 0.6, h: 0.58, rotY: 10 });
    smallCrate(mesh, rnd, 1.24, 0, 0.52, { s: 0.48, h: 0.46, rotY: -14, col: mixc(P.timberLight, P.timber, 0.3) });
    smallCrate(mesh, rnd, 0.84, 0.58, 0.74, { s: 0.42, h: 0.4, rotY: 26, col: mixc(P.timber, P.timberGrey, 0.25) });
    addSack(mesh, rnd, -0.74, 0.0, 0.72, { s: 0.46, col: mixc(P.straw, P.timber, 0.28) });
    addSack(mesh, rnd, -1.14, 0.0, 0.66, { s: 0.4, col: mixc(mixc(P.straw, P.timber, 0.2), P.cutWood, 0.25) });
    addSack(mesh, rnd, -0.9, 0.32, 0.7, { s: 0.36, col: mixc(P.straw, P.timber, 0.35), rot: [0, 0.4, 0] });
    // iron bands over the wagon side + rope lashings
    ironBand(mesh, rnd, { y: 0.64, z: 0.585, len: 2.6, rust: 0.3, segs: 3 });
    lash(mesh, rnd, { x: 0.2, y: 0.66, z: 0.48, rx: 0.13, rz: 0.16 });
    lash(mesh, rnd, { x: -1.06, y: 0.66, z: 0.44, rx: 0.14, rz: 0.16, rotY: 12 });
    // rope coil + chock stones + splinters
    ropeCoil(mesh, rnd, { x: -0.18, z: 0.66, r: 0.17, h: 0.09 });
    for (const [sx, sz, rot] of [[-1.5, 0.24, 12], [1.48, 0.2, -16], [-0.52, 0.52, 22], [1.38, 0.9, -8]]) addStone(mesh, rnd, { center: [sx, 0.08, sz], size: [0.34 + rnd() * 0.12, 0.16, 0.26 + rnd() * 0.08], rotY: rot, darken: 0.26 });
    for (let i = 0; i < 5; i += 1) chip(mesh, rnd, -0.9 + rnd() * 2.2, 0.5 + rnd() * 0.5, { y: 0.03, yaw: rnd() * 180, charred: 0.1 });
    clothStrip(mesh, rnd, { x: 1.06, y: 1.36, z: -0.24, w: 0.075, h: 0.34, rotY: 6, col: P.clothBlue, torn: 0.2, faded: 0.15 });
  }
  mark(mesh, 'cart');
  return {
    mesh,
    colliders: [
      { center: [0, 0.8, 0], size: [3.05, 1.6, 1.35] },
      { center: [0.9, 0.42, 0.68], size: [1.0, 0.84, 0.72] },
    ],
    meta: { door_clearance: { note: 'overturned wagon barricade; blocks along X, crates/sacks on +Z shoulder' } },
  };
}

function cartUnderConstruction() {
  const mesh = new ColourMesh(); const rnd = rng(722);
  if (LOD1) {
    wagonLod1(mesh, rnd, { cx: -0.35, cz: -0.05, h: 1.0, charred: 0.1 });
    addBox(mesh, { center: [1.05, 0.3, 0.48], size: [0.62, 0.58, 0.58], bevel: 0, color: mixc(P.timberLight, P.timber, 0.25) });
    addBox(mesh, { center: [-0.75, 0.24, 0.72], size: [0.86, 0.46, 0.42], bevel: 0, color: mixc(P.straw, P.timber, 0.28) });
    addBox(mesh, { center: [0.8, 0.55, 0.74], size: [0.5, 0.95, 0.08], bevel: 0, color: P.timberLight, basis: eulerBasis([-14, 8, 4]) });
  } else {
    // wagon still upright on its wheels, angled into position (first stage of overturning)
    wagonKit(mesh, rnd, { cx: -0.35, cz: -0.05, scale: 0.68, yaw: 78, roll: 0 });
    // planks laid against the side, a crate half-made, sacks pile, tool blocks, chocks, rope coil
    for (let i = 0; i < 3; i += 1) addBox(mesh, { center: [0.55 + i * 0.12, 0.5, 0.72], size: [0.2, 1.0 - i * 0.12, 0.055], bevel: 0.012, color: vary(i % 2 ? P.timberLight : P.timberPale, rnd, 0.08), basis: eulerBasis([-14, 8 + i * 5, 4]) });
    smallCrate(mesh, rnd, 1.05, 0, 0.48, { s: 0.56, h: 0.5, rotY: -10, broken: true, col: mixc(P.timberLight, P.timber, 0.2) });
    addSack(mesh, rnd, -0.95, 0, 0.72, { s: 0.44, col: mixc(P.straw, P.timber, 0.28) });
    addSack(mesh, rnd, -0.55, 0, 0.78, { s: 0.4, col: mixc(P.straw, P.cutWood, 0.35) });
    ropeCoil(mesh, rnd, { x: -1.24, z: 0.46, r: 0.17, h: 0.09 });
    mallet(mesh, rnd, { x: 0.3, z: 0.6, yaw: 14, tilt: 60 });
    // trestle/blocking stones under the wheels + loose stones
    for (const [sx, sz, rot] of [[-1.4, -0.48, 12], [-0.55, 0.68, -8], [0.14, -0.62, 18], [1.42, -0.24, -14], [0.92, 0.78, 22]]) addStone(mesh, rnd, { center: [sx, 0.09, sz], size: [0.34 + rnd() * 0.14, 0.18, 0.26 + rnd() * 0.08], rotY: rot, darken: 0.1 });
    lash(mesh, rnd, { x: -0.3, y: 0.52, z: 0.56, rx: 0.13, rz: 0.14 });
    for (let i = 0; i < 5; i += 1) chip(mesh, rnd, -0.6 + rnd() * 2.0, 0.42 + rnd() * 0.5, { y: 0.03, yaw: rnd() * 180, charred: 0.05 });
  }
  mark(mesh, 'cart-frame');
  return {
    mesh,
    colliders: [{ center: [-0.15, 0.68, 0.12], size: [2.95, 1.36, 1.7] }],
    meta: { note: 'under construction: wagon upright and blocked, crates/sacks/planks staged in front' },
  };
}

function cartDamaged() {
  const mesh = new ColourMesh(); const rnd = rng(723);
  if (LOD1) {
    wagonLod1(mesh, rnd, { cx: 0.05, cz: -0.02, h: 1.12, charred: 0.32 });
    addBox(mesh, { center: [0.66, 0.3, 0.66], size: [0.58, 0.58, 0.56], bevel: 0, color: mixc(P.timberLight, P.timber, 0.3) });
    addBox(mesh, { center: [-0.78, 0.24, 0.68], size: [0.74, 0.44, 0.45], bevel: 0, color: mixc(P.straw, P.timber, 0.3) });
    addBox(mesh, { center: [1.18, 0.07, 0.88], size: [0.82, 0.12, 0.72], bevel: 0, color: mixc(P.timberDark, P.char, 0.15) });
    addBox(mesh, { center: [-0.35, 0.05, 0.76], size: [0.6, 0.05, 0.5], bevel: 0, color: mixc(P.straw, P.timber, 0.35) });
  } else {
    // wagon knocked askew with its top wheel smashed away (filtered out of the kit part)
    wagonKit(mesh, rnd, { cx: 0.05, cz: -0.02, scale: 0.75, yaw: 84, roll: 86, char: 0.38, filter: (c) => !(c[0] > 0.58 && c[1] < 1.38 && c[2] < -1.62 && c[2] > -3.05) });
    // snapped reinforcing stakes + leaning one
    stake(mesh, rnd, { x: -1.4, z: 0.5, h: 1.24, r: 0.088, dx: -0.14, dz: -0.16, col: mixc(P.timber, P.timberDark, 0.2), charred: 0.3, split: true, tip: 0.24 });
    stump(mesh, rnd, { x: -1.02, z: 0.58, h: 0.52, r: 0.084, charred: 0.4, dx: -0.04, dz: 0.02 });
    // broken wheel lying flat in front-right + broken rim arc
    lyingWheel(mesh, rnd, { x: 1.15, z: 0.98, y: 0.075, r: 0.44, yaw: 22, tiltCX: 6, tiltCZ: -4, broken: true, charred: 0.25 });
    // smashed crate + scattered planks; second crate survives but charred/leaning
    smallCrate(mesh, rnd, 0.62, 0, 0.72, { s: 0.56, h: 0.5, rotY: 22, broken: true, col: mixc(P.timberLight, P.timber, 0.25), darken: 0.28 });
    addBox(mesh, { center: [0.88, 0.09, 1.02], size: [0.6, 0.07, 0.24], bevel: 0.014, color: mixc(P.timberLight, P.char, 0.3), basis: eulerBasis([0, 32, 8]) });
    addBox(mesh, { center: [1.16, 0.08, 0.76], size: [0.52, 0.06, 0.2], bevel: 0.014, color: mixc(P.timber, P.char, 0.35), basis: eulerBasis([6, -24, -6]) });
    smallCrate(mesh, rnd, 1.34, 0, 0.36, { s: 0.44, h: 0.42, rotY: -12, col: mixc(P.timber, P.timberGrey, 0.3), darken: 0.3 });
    // sack torn open with grain spill, second sack slumped
    addSack(mesh, rnd, -0.78, 0, 0.7, { s: 0.42, col: mixc(P.straw, P.timber, 0.2), rot: [0.2, 0.5, 0] });
    addBlob(mesh, { center: [-0.35, 0.12, 0.78], radii: [0.34, 0.2, 0.26], seg: 7, rings: 4, color: mixc(mixc(P.straw, P.timber, 0.25), P.cutWood, 0.25), colorFn: (p, n) => scalec(mixc(P.straw, P.timber, 0.25), 0.8 + 0.3 * clamp01(n[1] * 0.5 + 0.5)), rot: [0, 0.4, 0.3], jitter: () => 0.8 + rnd() * 0.25 });
    grainSpill(mesh, rnd, { x: -0.3, z: 0.86, rx: 0.44, rz: 0.3, count: 10, y: 0.02 });
    // torn iron band + hanging strip, rope scrap, chocks/rubble/chips
    addBox(mesh, { center: [0.2, 0.72, 0.6], size: [0.72, 0.075, 0.034], bevel: 0.01, color: mixc(P.iron, P.ironRust, 0.42), basis: eulerBasis([0, 4, -22]) });
    addBox(mesh, { center: [-0.36, 0.1, 0.94], size: [0.42, 0.05, 0.11], bevel: 0.01, color: mixc(P.iron, P.ironRust, 0.48), basis: eulerBasis([0, 40, 6]) });
    lash(mesh, rnd, { x: -1.06, y: 0.66, z: 0.44, rx: 0.13, rz: 0.15, rotY: 14 });
    clothStrip(mesh, rnd, { x: 1.04, y: 1.2, z: -0.26, w: 0.08, h: 0.28, rotY: 10, col: P.clothBlue, torn: 0.75, faded: 0.35 });
    for (const [sx, sz, rot] of [[-1.44, 0.24, 12], [-0.3, 0.64, 22], [0.32, 0.42, -10], [1.36, 0.96, -22], [-0.52, 1.0, 8]]) addStone(mesh, rnd, { center: [sx, 0.08, sz], size: [0.32 + rnd() * 0.13, 0.16, 0.24 + rnd() * 0.08], rotY: rot, darken: 0.34 });
    for (let i = 0; i < 11; i += 1) chip(mesh, rnd, -1.2 + rnd() * 2.6, -0.4 + rnd() * 1.55, { y: 0.026, len: 0.18 + rnd() * 0.2, yaw: rnd() * 180, charred: 0.2 + rnd() * 0.3 });
  }
  mark(mesh, 'cart-damaged');
  return {
    mesh,
    colliders: [
      { center: [0, 0.74, 0], size: [2.95, 1.48, 1.3] },
      { center: [0.86, 0.4, 0.68], size: [1.0, 0.8, 0.76] },
    ],
    meta: { note: 'damaged: upper wheel missing, crate smashed, one sack burst with grain spill; cart body still blocks' },
  };
}

function cartDestroyed() {
  const mesh = new ColourMesh(); const rnd = rng(724);
  if (LOD1) {
    wagonLod1(mesh, rnd, { cx: 0.05, cz: -0.05, h: 1.05, charred: 0.55, squash: 0.55 });
    addBox(mesh, { center: [1.1, 0.07, 0.86], size: [0.84, 0.13, 0.64], bevel: 0, color: mixc(P.timberDark, P.char, 0.25) });
    addBox(mesh, { center: [-0.78, 0.13, 0.72], size: [0.86, 0.26, 0.48], bevel: 0, color: mixc(P.straw, P.timber, 0.35) });
    addBox(mesh, { center: [0.62, 0.2, 0.72], size: [0.5, 0.4, 0.46], bevel: 0, color: mixc(P.timber, P.char, 0.25) });
  } else {
    // smashed, crushed wagon sunk low on the ground
    wagonKit(mesh, rnd, { cx: 0.05, cz: -0.05, scale: 0.74, yaw: 96, roll: 96, squashY: 0.56, char: 0.62 });
    // burst wheel lying flat beside it
    lyingWheel(mesh, rnd, { x: 1.1, z: 0.84, y: 0.065, r: 0.44, yaw: -16, tiltCX: 4, tiltCZ: 3, broken: true, charred: 0.4 });
    // another broken wheel half leaning on the wreck
    addBox(mesh, { center: [-0.95, 0.16, 0.86], size: [0.62, 0.07, 0.3], bevel: 0.014, color: mixc(P.timber, P.char, 0.35), basis: eulerBasis([14, 28, 12]) });
    addBox(mesh, { center: [-0.72, 0.1, 0.68], size: [0.5, 0.06, 0.24], bevel: 0.012, color: mixc(P.timberDark, P.char, 0.3), basis: eulerBasis([-8, -18, -8]) });
    // smashed crates (slabs/shards) + burst sacks + grain spill
    addBox(mesh, { center: [0.72, 0.1, 0.72], size: [0.6, 0.07, 0.24], bevel: 0.014, color: mixc(P.timberLight, P.char, 0.32), basis: eulerBasis([6, 24, 8]) });
    addBox(mesh, { center: [0.95, 0.08, 0.55], size: [0.52, 0.06, 0.22], bevel: 0.012, color: mixc(P.timberLight, P.char, 0.4), basis: eulerBasis([-5, -22, 4]) });
    addBox(mesh, { center: [0.5, 0.09, 0.96], size: [0.46, 0.06, 0.2], bevel: 0.012, color: mixc(P.timber, P.char, 0.35), basis: eulerBasis([0, 68, 6]) });
    addBox(mesh, { center: [0.62, 0.28, 0.78], size: [0.42, 0.38, 0.42], bevel: 0.024, color: mixc(P.timber, P.char, 0.25), basis: eulerBasis([12, 18, -10]) });
    addSack(mesh, rnd, -0.92, 0.02, 0.68, { s: 0.42, col: mixc(mixc(P.straw, P.timber, 0.3), P.char, 0.28), rot: [0.5, 0.3, 0.25] });
    addSack(mesh, rnd, -0.48, 0.02, 0.82, { s: 0.38, col: mixc(mixc(P.straw, P.timber, 0.25), P.char, 0.2), rot: [-0.4, 0.8, 0.1] });
    addBlob(mesh, { center: [-0.72, 0.1, 0.96], radii: [0.34, 0.13, 0.24], seg: 7, rings: 4, color: mixc(mixc(P.straw, P.timber, 0.28), P.cutWood, 0.25), colorFn: (p, n) => scalec(mixc(mixc(P.straw, P.timber, 0.28), P.cutWood, 0.2), 0.78 + 0.3 * clamp01(n[1] * 0.5 + 0.5)), rot: [0, 0.2, 0.1], jitter: () => 0.8 + rnd() * 0.25 });
    grainSpill(mesh, rnd, { x: -0.68, z: 1.02, rx: 0.46, rz: 0.28, count: 10, y: 0.02 });
    // snapped stakes, bent iron bands + rivets, loose planks, rope scrap
    fallenStake(mesh, rnd, { x: -0.2, z: 0.86, y: 0.062, len: 0.95, yaw: 12, charred: 0.55, split: true });
    fallenStake(mesh, rnd, { x: -1.24, z: -0.34, y: 0.062, len: 0.9, yaw: -28, charred: 0.5, split: true });
    fallenStake(mesh, rnd, { x: 1.3, z: -0.46, y: 0.06, len: 0.82, yaw: 46, charred: 0.55, split: false });
    addBox(mesh, { center: [-0.1, 0.08, 1.0], size: [0.7, 0.06, 0.24], bevel: 0.012, color: mixc(P.timberPale, P.char, 0.45), basis: eulerBasis([0, -18, 5]) });
    addBox(mesh, { center: [0.95, 0.055, 0.98], size: [0.56, 0.045, 0.12], bevel: 0.01, color: mixc(P.iron, P.ironRust, 0.5), basis: eulerBasis([0, 28, 4]) });
    addBox(mesh, { center: [-0.34, 0.06, -0.62], size: [0.52, 0.05, 0.11], bevel: 0.01, color: mixc(P.iron, P.ironRust, 0.45), basis: eulerBasis([0, -22, 6]) });
    for (let i = 0; i < 5; i += 1) addDiamond(mesh, [-0.7 + i * 0.42, 0.04, 0.3 + (i % 2) * 0.55], 0.026, mixc(P.ironLight, P.ironRust, i % 2 ? 0.45 : 0.12));
    lash(mesh, rnd, { x: -1.18, y: 0.07, z: 0.42, rx: 0.13, rz: 0.13, rotY: 22 });
    clothStrip(mesh, rnd, { x: 1.22, y: 0.14, z: 0.56, w: 0.085, h: 0.24, rotY: 58, tilt: 78, col: P.clothBlue, torn: 0.85, faded: 0.5 });
    // graded sooty rubble + wood chips
    for (const [sx, sz, rot] of [[-1.48, 0.3, 16], [-0.82, -0.58, -12], [-0.26, 0.42, 26], [0.42, -0.56, -20], [1.06, 0.26, 14], [1.42, 0.54, -8], [0.14, 0.72, 18]]) addStone(mesh, rnd, { center: [sx, 0.08, sz], size: [0.32 + rnd() * 0.14, 0.15 + rnd() * 0.05, 0.24 + rnd() * 0.08], rotY: rot, darken: 0.54 + rnd() * 0.14 });
    addStone(mesh, rnd, { center: [0.12, 0.1, -0.62], size: [0.5, 0.22, 0.34], rotY: 24, tiltX: 8, tiltZ: -10, darken: 0.58 });
    addStone(mesh, rnd, { center: [-1.16, 0.1, 0.06], size: [0.44, 0.2, 0.3], rotY: -26, tiltX: -8, tiltZ: 12, darken: 0.56 });
    for (let i = 0; i < 14; i += 1) chip(mesh, rnd, -1.45 + rnd() * 2.9, -0.72 + rnd() * 1.55, { y: 0.025 + rnd() * 0.02, len: 0.16 + rnd() * 0.22, yaw: rnd() * 180, charred: 0.42 + rnd() * 0.3 });
    // charred beams across the crushed bed + ash patches + charcoal chunks
    addFallenBeam(mesh, rnd, [-0.85, 0.34, -0.3], [0.55, 0.62, 0.18], { darken: 0.72, w: 0.13, h: 0.14 });
    addFallenBeam(mesh, rnd, [0.15, 0.3, 0.34], [1.16, 0.56, -0.16], { darken: 0.68, w: 0.12, h: 0.13 });
    for (const [ax, az, ar] of [[-0.45, 0.42, 0.4], [0.55, 0.25, 0.34]]) {
      const ac = mixc(P.soot, P.ash, 0.35);
      addBlob(mesh, { center: [ax, 0.4, az], radii: [ar, 0.05, ar * 0.66], seg: 7, rings: 3, color: ac, colorFn: (p, n) => scalec(ac, 0.8 + 0.35 * clamp01(n[1] * 0.5 + 0.5)), jitter: () => 0.82 + rnd() * 0.3 });
    }
    addStone(mesh, rnd, { center: [-0.28, 0.09, 0.58], size: [0.34, 0.16, 0.24], rotY: 24, darken: 0.85, color: mixc(P.soot, P.char, 0.4) });
    addStone(mesh, rnd, { center: [0.88, 0.08, -0.48], size: [0.3, 0.14, 0.22], rotY: -30, darken: 0.85, color: mixc(P.soot, P.char, 0.4) });
  }
  mark(mesh, 'wreck');
  return {
    mesh,
    colliders: [{ center: [0, 0.37, 0], size: [3.05, 0.74, 1.55] }],
    meta: { note: 'destroyed: crushed wagon wreck + debris field, top surface <= 0.85 m' },
  };
}

// ================================================================ finalize
const metaBase = (extra) => ({
  pair: 'C2 Faith & defence - Wave 1 second half',
  source_pack: 'Medieval Village MegaKit (Prop_Wagon) + custom bevelled geometry',
  region_tag: 'temperate_village',
  material: 'one shared white PBR vertex-colour material (roughness 0.8, metallic 0)',
  ...extra,
});

if (ONLY !== 'cheval' && ONLY !== 'cart') {
  await finalizeAsset({
    assetId: 'barricade_stakes', name: 'Stake palisade barricade', kind: 'defence_barricade',
    resDir: ST.resDir, budget: ST.budget, lod1Begin: ST.lod1Begin,
    generator: 'aether c2-defence build_barricades (stakes)',
    states: [['under_construction', stakesUnderConstruction], ['intact', stakesIntact], ['damaged', stakesDamaged], ['destroyed', stakesDestroyed]],
    meta: metaBase({
      pivot: 'ground centre of the 3.0 x 0.6 m footprint',
      facing: '+Z (iron bands + streamer face the approach)',
      door_direction: 'n/a (barricade; blocks along X, walk around ends)',
      footprint: { width: 3.0, depth: 0.6, note: '15-stake palisade along X, ledger rails behind (-Z), foot stones; debris spill in damaged/destroyed' },
      lod: 'LOD0 full bevelled geometry; LOD1 bevel-free simplified stakes/rails/bands + reduced rubble; gltfpack -noq -kn -km -si 1.0',
    }),
  });
}
if (ONLY !== 'stakes' && ONLY !== 'cart') {
  await finalizeAsset({
    assetId: 'barricade_cheval', name: 'Cheval-de-frise barricade', kind: 'defence_barricade',
    resDir: CH.resDir, budget: CH.budget, lod1Begin: CH.lod1Begin,
    generator: 'aether c2-defence build_barricades (cheval)',
    states: [['under_construction', chevalUnderConstruction], ['intact', chevalIntact], ['damaged', chevalDamaged], ['destroyed', chevalDestroyed]],
    meta: metaBase({
      pivot: 'ground centre of the 3.0 x 1.0 m footprint',
      facing: 'symmetric in Z (crossed sharpened beams form an X in the Y-Z plane; spine runs along X)',
      door_direction: 'n/a (barricade; blocks along X, walk around ends)',
      footprint: { width: 3.0, depth: 1.0, note: '6 crossed stake pairs on a central spine at y 0.72, two ground runners at z +-0.41; debris spill in damaged/destroyed' },
      lod: 'LOD0 full bevelled crossed stakes + rope lashings + stones; LOD1 bevel-free stakes/spine/runners, reduced lashings/rubble; gltfpack -noq -kn -km -si 1.0',
    }),
  });
}
if (ONLY !== 'stakes' && ONLY !== 'cheval') {
  await finalizeAsset({
    assetId: 'barricade_cart', name: 'Overturned cart barricade', kind: 'defence_barricade',
    resDir: CA.resDir, budget: CA.budget, lod1Begin: CA.lod1Begin,
    generator: 'aether c2-defence build_barricades (cart)',
    states: [['under_construction', cartUnderConstruction], ['intact', cartIntact], ['damaged', cartDamaged], ['destroyed', cartDestroyed]],
    meta: metaBase({
      source_pack: 'Medieval Village MegaKit (Prop_Wagon, 1672 tris, rolled onto its side) + custom crates/sacks/stakes',
      pivot: 'ground centre of the 3.2 x 1.8 m footprint',
      facing: '+Z (crates and sacks sit on the +Z shoulder; wagon long axis along X)',
      door_direction: 'n/a (barricade; blocks along X, can be climbed or flanked)',
      footprint: { width: 3.2, depth: 1.8, note: 'scaled Prop_Wagon (0.75x) lying on its side across X + stakes/brace + crates + sacks; debris spill in destroyed' },
      lod: 'LOD0 full kit wagon + bevelled stakes/crates/sacks; LOD1 bevel-free wagon stand-in boxes + simplified cargo; gltfpack -noq -kn -km -si 1.0',
    }),
  });
}
