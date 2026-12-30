#!/usr/bin/env node
// build_plane.mjs — the dwarf-built cargo plane: timber, riveted brass and dark iron, teal and linen, in the
// palette of the plane kit. Vertex colour only. +Z forward, +X the plane's left, origin on the ground.
//
// Usage (from ASSETS): node tools/asset-pipeline/build_plane.mjs
//   -> models/custom_plane/dwarf_plane_lod{0,1}.glb and aether/assets/models/custom/
// Nodes under the root: Hull Wing_L Wing_R Tail Engine_L Engine_R Prop_L Prop_R Ramp Gear.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Part, writeProp, bounds, DEG } from '../generated-pipeline/lib/props.mjs';
import { readGlb, writeGlb } from './lib/glb.mjs';

const ASSETS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ASSETS, 'models', 'custom_plane');
const DEST = path.join(ASSETS, '..', 'aether', 'assets', 'models', 'custom');

const C = {
  brass: '#B68B46', brassL: '#C9A15E', brassD: '#9A7A45',
  teal: '#395463', tealD: '#2F4552', tealL: '#4B6A7B',
  linen: '#D9C9A8', linenD: '#C6B592', linenL: '#E2D5B8',
  timber: '#6B4A32', timberD: '#523826', timberL: '#87603F',
  iron: '#2E3740', ironL: '#4E5A60', leather: '#7A5B3E', orange: '#D98C58', amber: '#F2C06A',
};

let lod = 0;
// Only chunky boxes get chamfers; slivers and LOD1 stay 12 triangles.
const box = (p, size, at, color, bevel = 0.02, rot = [0, 0, 0]) => p.box({ size, at, color, rot, bevel: lod || Math.min(...size) < 0.13 ? 0 : bevel });
const tube = (p, points, radii, color, seg = 4, phase = 45) => p.tube({ points, radii, seg, phase, color });
const beam = (p, a, b, r, color, seg = 4) => tube(p, [a, b], [r, r], color, seg);
/** Rivet head (LOD0 only). */
const rivet = (p, at, color = C.brassL, r = 0.04) => {
  if (lod) return;
  const v = [[r, 0, 0], [0, r, 0], [0, 0, r], [-r, 0, 0], [0, -r, 0], [0, 0, -r]].map((a) => a.map((x) => x * 1.15));
  p.solid([[0, 1, 2], [1, 3, 2], [3, 4, 2], [4, 0, 2], [1, 0, 5], [3, 1, 5], [4, 3, 5], [0, 4, 5]].map((f) => f.map((i) => v[i])), color, { at }, 'rivet');
};
/** Surface of revolution along +Z; profile rows [radius, z]. */
const spin = (p, at, profile, seg, color, phase = 0) => p.lathe({ profile, seg, phase, at, rot: [90, 0, 0], color });
/** Surface of revolution along +X; profile rows [radius, x from centre]. */
const axle = (p, at, profile, seg, color) => p.lathe({ profile: [...profile].reverse().map(([r, x]) => [r, -x]), seg, at, rot: [0, 0, 90], color });

/** Closed solid through convex cross-sections that all have the same number of points. */
function loft(p, loops, color, xf = {}) {
  const tris = [], n = loops[0].length, band = [];
  for (let l = 0; l + 1 < loops.length; l += 1) {
    for (let i = 0; i < n; i += 1) {
      const j = (i + 1) % n;
      tris.push([loops[l][i], loops[l][j], loops[l + 1][j]], [loops[l][i], loops[l + 1][j], loops[l + 1][i]]);
      band.push({ band: l, side: i }, { band: l, side: i });
    }
  }
  for (let i = 1; i + 1 < n; i += 1) {
    tris.push([loops[0][0], loops[0][i + 1], loops[0][i]], [loops.at(-1)[0], loops.at(-1)[i], loops.at(-1)[i + 1]]);
    band.push({ band: -1, side: -1 }, { band: -1, side: -1 });
  }
  const live = tris.map((t, k) => [t, band[k]]).filter(([t]) => {
    const [a, b, c] = t, u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]);
    return Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) > 1e-9;
  });
  p.solid(live.map(([t]) => t), typeof color === 'function' ? (f) => color(live[f.i][1], f) : color, xf, 'loft');
}

// ---------------------------------------------------------------------------- hull
const POSTS = [-4.43, -3.0, -1.5, 0, 1.5, 3.0, 4.54];

function hull() {
  const p = new Part('Hull');
  // deck: eight planks, top exactly y = 1.10
  for (let i = 0; i < 8; i += 1) box(p, [0.395, 0.12, 9.1], [-1.4 + i * 0.4, 1.04, 0.05], [C.timberL, C.timber][i % 2], 0.008);
  // boat belly and keel
  const sec = (z, k = 1, lift = 0) => [[-1.78, 1.0], [-1.45, 0.66 + lift], [-0.65 * k, 0.46 + lift], [0.65 * k, 0.46 + lift], [1.45, 0.66 + lift], [1.78, 1.0]].map(([x, y]) => [x, y, z]);
  loft(p, [sec(-4.46, 0.8, 0.14), sec(-3.2), sec(3.4), sec(4.6)], ({ side }) => (side === 2 ? C.timberD : side === 5 ? C.timberD : C.teal));
  for (const sx of [-1, 1]) {
    beam(p, [sx * 1.6, 0.8, -4.3], [sx * 1.6, 0.8, 4.55], 0.055, C.brassD);
    // outer sill
    box(p, [0.14, 0.17, 9.16], [sx * 1.74, 1.04, 0.05], C.timber, 0.02);
    for (let i = 0; i + 1 < POSTS.length; i += 1) {
      const a = POSTS[i], b = POSTS[i + 1], mid = (a + b) / 2, len = b - a;
      // waist wall: teal planking with a lighter inset, brass cap rail with top at y = 2.0
      box(p, [0.08, 0.82, len - 0.04], [sx * 1.7, 1.5, mid], i % 2 ? C.teal : C.tealL, 0.012);
      if (!lod) box(p, [0.035, 0.46, len - 0.42], [sx * 1.755, 1.5, mid], i % 2 ? C.tealD : C.teal, 0.01);
      if (!lod) for (let k = 0; k < 4; k += 1) rivet(p, [sx * 1.81, 1.95, a + (k + 0.5) * len / 4]);
    }
    box(p, [0.17, 0.1, 9.14], [sx * 1.71, 1.95, 0.05], C.brass, 0.025);
    // posts up to the roof, brass shoes and knees
    for (const z of POSTS) {
      box(p, [0.11, 2.98, 0.13], [sx * 1.71, 2.56, z], C.timberD, 0.02);
      if (!lod) box(p, [0.16, 0.2, 0.19], [sx * 1.72, 2.08, z], C.brassD, 0.02);
      rivet(p, [sx * 1.81, 2.08, z], C.iron);
      rivet(p, [sx * 1.83, 1.1, z]);
      if (!lod && z < 4.5) beam(p, [sx * 1.7, 3.58, z + 0.02], [sx * 1.7, 4.0, z + 0.42], 0.04, C.timber);
      if (!lod && z > -4.4) beam(p, [sx * 1.7, 3.58, z - 0.02], [sx * 1.7, 4.0, z - 0.42], 0.04, C.timber);
    }
    // rolled side curtain with leather ties
    tube(p, [[sx * 1.86, 3.9, -4.3], [sx * 1.86, 3.9, 4.4]], [0.13, 0.13], C.linenD, lod ? 5 : 8, 0);
    for (const z of lod ? [-3.0, 0, 3.0] : [-3.7, -2.25, -0.75, 0.75, 2.25, 3.75]) box(p, [0.29, 0.29, 0.09], [sx * 1.86, 3.9, z], C.leather, 0.04);
    box(p, [0.14, 0.12, 9.2], [sx * 1.74, 4.08, 0.05], C.brassD, 0.025);
  }
  // canvas roof, underside at y >= 4.02
  const roof = (z) => [[-1.84, 4.06], [1.84, 4.06], [1.84, 4.12], [1.3, 4.25], [0, 4.33], [-1.3, 4.25], [-1.84, 4.12]].map(([x, y]) => [x, y, z]);
  loft(p, [roof(-4.5), roof(4.62)], ({ side }) => (side === 0 ? C.linenD : C.linen));
  for (const z of POSTS) {
    tube(p, [[-1.86, 4.09, z], [-1.3, 4.26, z], [0, 4.34, z], [1.3, 4.26, z], [1.86, 4.09, z]], [0.045, 0.045, 0.045, 0.045, 0.045], C.linenD);
    beam(p, [-1.72, 4.06, z], [1.72, 4.06, z], 0.05, C.timber);
  }
  beam(p, [-1.8, 4.08, 4.62], [1.8, 4.08, 4.62], 0.075, C.brass);
  beam(p, [-1.8, 4.08, -4.5], [1.8, 4.08, -4.5], 0.075, C.brass);

  // front bulkhead and open windscreen frame
  box(p, [3.42, 0.98, 0.14], [0, 1.49, 4.6], C.teal, 0.02);
  box(p, [3.56, 0.1, 0.22], [0, 2.0, 4.6], C.brass, 0.025);
  for (const x of [-0.85, 0.85]) beam(p, [x, 2.0, 4.6], [x * 0.92, 4.03, 4.52], 0.055, C.brass, 6);
  beam(p, [-1.7, 3.25, 4.55], [1.7, 3.25, 4.55], 0.04, C.brassD);
  for (let x = -1.5; x <= 1.51; x += 0.375) rivet(p, [x, 2.06, 4.66]);

  // bow: teal strakes between brass hoops
  const bow = (z, w, lo, hi) => [[-w, lo + (hi - lo) * 0.38], [-w * 0.6, lo], [w * 0.6, lo], [w, lo + (hi - lo) * 0.38], [w * 0.92, hi - 0.1], [w * 0.55, hi], [-w * 0.55, hi], [-w * 0.92, hi - 0.1]].map(([x, y]) => [x, y, z]);
  const BOW = [[4.6, 1.76, 0.46, 2.0], [5.5, 1.5, 0.6, 2.06], [6.3, 1.0, 0.85, 2.0], [6.85, 0.52, 1.1, 1.85]];
  loft(p, BOW.map((s) => bow(...s)), ({ side }) => (side === 5 ? C.linen : side === 1 ? C.timberD : side === 0 || side === 2 ? C.tealD : C.teal));
  for (const [z, w, lo, hi] of BOW.slice(1)) {
    const ring = bow(z, w + 0.025, lo - 0.025, hi + 0.025);
    for (let i = 0; i < ring.length; i += 1) {
      beam(p, ring[i], ring[(i + 1) % ring.length], 0.045, C.brass);
      rivet(p, [ring[i][0] * 1.03, ring[i][1], z + 0.04], C.brassL, 0.045);
    }
  }
  // a brass ram: brow, muzzle, curled horns
  p.ico({ r: 1, detail: lod ? 0 : 1, at: [0, 1.53, 6.86], scale: [0.4, 0.46, 0.3], color: C.brass });
  loft(p, [
    [[-0.2, 1.3, 6.95], [0.2, 1.3, 6.95], [0.23, 1.76, 6.95], [-0.23, 1.76, 6.95]],
    [[-0.13, 1.18, 7.2], [0.13, 1.18, 7.2], [0.15, 1.48, 7.2], [-0.15, 1.48, 7.2]],
  ], C.brassL);
  box(p, [0.2, 0.09, 0.05], [0, 1.41, 7.21], C.brassD, 0.015);
  for (const sx of [-1, 1]) {
    box(p, [0.09, 0.075, 0.05], [sx * 0.17, 1.65, 7.1], C.iron, 0.012);
    rivet(p, [sx * 0.07, 1.26, 7.215], C.iron, 0.03);
    const pts = [], radii = [], steps = lod ? 6 : 12;
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps, a = (100 - 400 * t) * DEG, r = 0.5 - 0.32 * t;
      pts.push([sx * (0.27 + 0.34 * Math.sin(t * Math.PI * 0.8)), 1.55 + r * Math.sin(a), 6.74 + r * Math.cos(a)]);
      radii.push(0.17 - 0.13 * t);
    }
    tube(p, pts, radii, ({ span }) => (span % 2 ? C.timberL : C.timberD), lod ? 4 : 7, 0);
    // lantern on the bow shoulder
    beam(p, [sx * 1.45, 1.9, 5.3], [sx * 1.75, 2.15, 5.3], 0.035, C.iron);
    box(p, [0.2, 0.24, 0.2], [sx * 1.8, 2.26, 5.3], C.amber, 0.04);
    box(p, [0.27, 0.07, 0.27], [sx * 1.8, 2.42, 5.3], C.brassD, 0.02);
  }

  // pilot seat: surface centre (0, 1.65, 3.5)
  box(p, [0.44, 0.08, 0.44], [0, 1.14, 3.45], C.brassD);
  box(p, [0.2, 0.38, 0.2], [0, 1.33, 3.45], C.iron);
  box(p, [0.72, 0.07, 0.66], [0, 1.53, 3.5], C.timber);
  box(p, [0.64, 0.09, 0.58], [0, 1.605, 3.5], C.leather, 0.03);
  box(p, [0.72, 0.95, 0.13], [0, 2.05, 3.13], C.timber, 0.04);
  box(p, [0.58, 0.72, 0.07], [0, 2.07, 3.22], C.leather, 0.03);
  box(p, [0.8, 0.1, 0.17], [0, 2.56, 3.13], C.brass, 0.035);
  for (const sx of [-1, 1]) {
    box(p, [0.1, 0.09, 0.5], [sx * 0.38, 1.9, 3.42], C.timberL);
    box(p, [0.08, 0.26, 0.08], [sx * 0.38, 1.72, 3.6], C.brassD);
    for (const y of [1.8, 2.1, 2.4]) rivet(p, [sx * 0.33, y, 3.2]);
  }
  // control yoke
  box(p, [0.24, 0.08, 0.24], [0, 1.14, 4.12], C.iron);
  beam(p, [0, 1.12, 4.12], [0, 2.02, 3.96], 0.045, C.ironL, 6);
  p.ring({ R: 0.21, section: [[-0.03, -0.03], [0.03, -0.03], [0.03, 0.03], [-0.03, 0.03]], seg: lod ? 7 : 14, at: [0, 2.08, 3.95], rot: [-75, 0, 0], color: C.timberD });
  beam(p, [-0.2, 2.08, 3.95], [0.2, 2.08, 3.95], 0.028, C.brass);
  // instrument board
  box(p, [1.15, 0.44, 0.1], [0, 2.24, 4.5], C.timber, 0.03);
  box(p, [1.22, 0.07, 0.16], [0, 2.48, 4.49], C.brass, 0.02);
  for (const [x, y, r] of [[-0.36, 2.25, 0.13], [0, 2.28, 0.15], [0.36, 2.25, 0.13]]) {
    spin(p, [x, y, 4.43], [[r, -0.01], [r, 0.035]], lod ? 6 : 12, C.brass);
    if (lod) continue;
    spin(p, [x, y, 4.415], [[r * 0.72, -0.005], [r * 0.72, 0.01]], lod ? 6 : 10, C.linenL);
    box(p, [0.018, r * 0.6, 0.012], [x + 0.02, y + 0.02, 4.4], C.iron, 0, [0, 0, -40]);
  }
  return p;
}

// ---------------------------------------------------------------------------- wings
const CHORD = 2.6, WZ = 0.8;
/** Airfoil section at span x: k scales the chord, th the thickness. */
function foil(x, k = 1, th = 1, y = 4.37, z = WZ, chord = CHORD) {
  return [[0.5, -0.01], [0.4, 0.09], [0.15, 0.13], [-0.2, 0.09], [-0.5, -0.02], [-0.2, -0.06], [0.15, -0.09], [0.4, -0.08]]
    .map(([u, v]) => [x, y + v * th, z + u * chord * k]);
}

function wing(sx) {
  const p = new Part(sx > 0 ? 'Wing_L' : 'Wing_R', [0, 4.37, WZ]);
  const stations = [[0, 1], [5.9, 1], [6.6, 0.98], [7.9, 0.93], [8.55, 0.84], [9.0, 0.56]];
  const colors = [C.linen, C.teal, C.linen, C.teal, C.brass];
  loft(p, stations.map(([x, k]) => foil(sx * x, k, k)), ({ band, side }) => {
    if (band < 0) return C.brassD;
    if (side === 0 || side === 7) return band === 4 ? C.brass : C.tealD; // leading edge
    if (band === 0) return side > 3 ? C.linenD : C.linen;
    return colors[band];
  });
  // ribs under the canvas show on top
  for (let x = 0.55; x < 8.6; x += lod ? 1.6 : 0.8) {
    const k = x > 7.9 ? 0.88 : x > 6.6 ? 0.95 : 1;
    const f = foil(sx * x, k, k).map(([a, y, z]) => [a, y + 0.012, z]);
    tube(p, [f[1], f[2], f[3], f[4]], [0.03, 0.03, 0.03, 0.02], C.linenD);
  }
  // brass leading rail and timber trailing spar
  beam(p, [0, 4.36, 2.1], [sx * 6.6, 4.36, 2.08], 0.045, C.brass);
  beam(p, [0, 4.35, -0.5], [sx * 6.6, 4.35, -0.47], 0.04, C.timber);
  for (let x = 0.4; x < 6.6; x += 0.62) rivet(p, [sx * x, 4.43, 1.98], C.brassL, 0.035);
  // a nailed-on repair patch
  box(p, [0.75, 0.03, 0.55], [sx * (sx > 0 ? 3.0 : 7.3), 4.49, 0.85], sx > 0 ? C.orange : C.tealL, 0.008, [0, 12, 0]);
  // struts from the hull sill to the wing
  for (const z of [0.12, 1.38]) {
    beam(p, [sx * 1.76, 1.95, z], [sx * 5.6, 4.3, z], 0.085, C.timber);
    if (!lod) box(p, [0.24, 0.3, 0.26], [sx * 1.84, 1.98, z], C.brassD, 0.04);
    if (!lod) box(p, [0.34, 0.1, 0.3], [sx * 5.58, 4.26, z], C.brass, 0.025);
    if (!lod) beam(p, [sx * 3.68, 3.13, z], [sx * 3.68, 4.3, z], 0.045, C.timberD);
    rivet(p, [sx * 1.98, 1.98, z], C.iron, 0.055);
  }
  beam(p, [sx * 3.68, 3.13, 0.12], [sx * 3.68, 3.13, 1.38], 0.055, C.brassD);
  return p;
}

// ---------------------------------------------------------------------------- engines and props
function engine(sx) {
  const x = sx * 4.3, y = 3.7;
  const p = new Part(sx > 0 ? 'Engine_L' : 'Engine_R', [x, y, 2.0]);
  const n = lod ? 7 : 14;
  spin(p, [x, y, 0], [[0.12, 0.35], [0.36, 0.9], [0.52, 1.6], [0.52, 2.2]], n, ({ band }) => (band === 0 ? C.brassD : band === 1 ? C.tealD : C.teal));
  spin(p, [x, y, 0], [[0.55, 1.58], [0.57, 1.66], [0.55, 1.74]], n, C.brass);
  spin(p, [x, y, 0], [[0.34, 2.18], [0.34, 2.68], [0.2, 2.8]], n, C.ironL);
  // seven finned cylinders
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * 360, c = Math.cos(a * DEG), s = Math.sin(a * DEG);
    const at = (r) => [x - s * r, y + c * r, 2.45];
    tube(p, [at(0.25), at(0.62)], [0.15, 0.14], C.iron, lod ? 5 : 8, 0);
    if (!lod) for (const r of [0.44, 0.54]) tube(p, [at(r), at(r + 0.045)], [0.185, 0.185], C.ironL, 8, 0);
    if (!lod) box(p, [0.17, 0.13, 0.2], at(0.66), C.brassD, 0.035, [0, 0, a]);
  }
  p.ring({ R: 0.74, section: [[-0.07, -0.13], [0.06, -0.08], [0.06, 0.08], [-0.07, 0.13]], seg: lod ? 10 : 20, at: [x, y, 2.44], rot: [90, 0, 0], color: C.brass });
  if (!lod) for (let i = 0; i < 12; i += 1) rivet(p, [x + 0.8 * Math.cos(i * 30 * DEG), y + 0.8 * Math.sin(i * 30 * DEG), 2.44]);
  // pylon to the wing and exhaust
  box(p, [0.26, 0.42, 1.2], [x, 4.16, 1.45], C.tealD, 0.04);
  box(p, [0.36, 0.09, 1.3], [x, 4.24, 1.45], C.brassD, 0.025);
  tube(p, [[x - sx * 0.35, 3.3, 2.2], [x - sx * 0.45, 3.15, 1.5], [x - sx * 0.45, 3.2, 0.7]], [0.09, 0.09, 0.11], C.ironL, lod ? 4 : 8, 0);
  return p;
}

function prop(sx) {
  const x = sx * 4.3, y = 3.7, z = 2.9;
  const p = new Part(sx > 0 ? 'Prop_L' : 'Prop_R', [x, y, z]);
  for (let i = 0; i < 3; i += 1) {
    const rot = [0, 0, i * 120 + (sx > 0 ? 0 : 60)];
    p.extrude({ poly: [[-0.09, 0.15], [0.09, 0.15], [0.18, 0.7], [0.17, 1.17], [-0.15, 1.17], [-0.13, 0.7]], depth: 0.075, bevel: lod ? 0 : 0.022, at: [x, y, z], rot, color: C.timberL });
    p.extrude({ poly: [[-0.15, 1.17], [0.17, 1.17], [0.09, 1.447], [-0.08, 1.447]], depth: 0.085, bevel: lod ? 0 : 0.022, at: [x, y, z], rot, color: C.brassL });
    if (!lod) p.extrude({ poly: [[-0.035, 0.25], [0.035, 0.25], [0.03, 1.1], [-0.03, 1.1]], depth: 0.095, at: [x, y, z], rot, color: C.timberD });
  }
  spin(p, [x, y, 0], [[0.23, 2.78], [0.23, 2.98], [0.17, 3.1], [0, 3.22]], lod ? 8 : 14, ({ band }) => (band === 0 ? C.brassD : C.brass));
  if (!lod) for (let i = 0; i < 6; i += 1) rivet(p, [x + 0.16 * Math.cos(i * 60 * DEG), y + 0.16 * Math.sin(i * 60 * DEG), 3.0], C.iron, 0.035);
  return p;
}

// ---------------------------------------------------------------------------- tail
function tail() {
  const p = new Part('Tail', [0, 4.4, -4.5]);
  // boom from the roof, rising aft; its underside clears the rear opening
  const sec = (z, y, w, h) => [[-w, y], [-w * 0.6, y - h], [w * 0.6, y - h], [w, y], [w * 0.6, y + h], [-w * 0.6, y + h]].map(([x, yy]) => [x, yy, z]);
  const BOOM = [[-3.3, 4.36, 0.66, 0.18], [-4.55, 4.52, 0.78, 0.52], [-7.2, 4.66, 0.54, 0.43], [-9.3, 4.84, 0.3, 0.3], [-10.2, 4.9, 0.12, 0.16]];
  loft(p, BOOM.map((s) => sec(...s)), ({ side }) => (side === 1 ? C.tealD : side === 4 ? C.linen : C.teal));
  for (const [z, y, w, h] of BOOM.slice(1, 4)) {
    const ring = sec(z, y, w + 0.025, h + 0.025);
    for (let i = 0; i < 6; i += 1) { beam(p, ring[i], ring[(i + 1) % 6], 0.045, C.brass); rivet(p, ring[i], C.brassL, 0.065); }
  }
  // stabiliser
  const stab = (x, k) => foil(x, k, 0.8, 4.86, -9.35 - (1 - k) * 0.5, 1.6);
  loft(p, [[-3.1, 0.55], [-2.75, 0.82], [-2.0, 0.92], [0, 1], [2.0, 0.92], [2.75, 0.82], [3.1, 0.55]].map(([x, k]) => stab(x, k)), ({ band, side }) => {
    if (band < 0) return C.brassD;
    if (side === 0 || side === 7) return C.tealD;
    return band === 0 || band === 5 ? C.brass : band === 1 || band === 4 ? C.teal : C.linen;
  });
  for (let x = -2.4; x <= 2.41; x += 0.6) if (Math.abs(x) > 0.3) beam(p, [x, 4.98, -8.95], [x, 4.95, -9.9], 0.022, C.linenD);
  // fin and rudder
  const fin = (y, z0, z1, t) => { const d = z0 - z1, a = z0 - d * 0.22, b = z1 + d * 0.2; return [[0, y, z0], [t, y, a], [t * 0.7, y, b], [0, y, z1], [-t * 0.7, y, b], [-t, y, a]]; };
  loft(p, [fin(4.95, -8.3, -10.3, 0.09), fin(5.75, -8.9, -10.48, 0.085), fin(6.05, -9.1, -10.5, 0.08), fin(6.6, -9.45, -10.45, 0.07), fin(6.9, -9.8, -10.2, 0.06)],
    ({ band, side }) => (band < 0 ? C.brassD : band === 1 ? C.linen : band === 3 ? C.brass : side === 0 || side === 5 ? C.tealD : C.teal));
  tube(p, [[0, 4.98, -8.28], [0, 5.75, -8.87], [0, 6.6, -9.43], [0, 6.92, -9.8]], [0.06, 0.055, 0.05, 0.04], C.brass);
  for (const sx of [-1, 1]) {
    if (!lod) for (const y of [5.3, 6.35]) box(p, [0.04, 0.07, 0.3], [sx * 0.09, y, -9.95], C.brassD, 0.008);
    beam(p, [sx * 1.9, 4.9, -9.4], [sx * 0.06, 5.9, -9.6], 0.028, C.ironL);
    beam(p, [sx * 1.6, 4.82, -9.3], [sx * 0.15, 4.5, -8.3], 0.04, C.timber);
  }
  spin(p, [0, 4.9, 0], [[0.04, -10.52], [0.14, -10.3], [0.12, -10.15]], lod ? 6 : 10, C.brass);
  return p;
}

// ---------------------------------------------------------------------------- ramp (modelled open)
function ramp() {
  const p = new Part('Ramp', [0, 1.1, -4.5]);
  const fall = 1.05, run = 2.8, ang = Math.atan2(fall, run) / DEG;
  const top = (z) => 1.1 + ((z + 4.5) * fall) / run;
  p.extrude({ poly: [[-4.5, 1.1], [-7.3, 0.05], [-7.3, 0.02], [-7.02, 0.02], [-4.5, 0.97]], depth: 2.9, at: [0, 0, 0], rot: [0, -90, 0], color: C.teal });
  const on = (size, x, z, color, up = 0, bevel = 0.012) => box(p, size, [x, top(z) + up, z], color, bevel, [-ang, 0, 0]);
  for (let i = 0; i < 7; i += 1) {
    const z = -4.82 - i * 0.37;
    on([2.72, 0.045, 0.13], 0, z, i % 2 ? C.timberL : C.timber, 0.022);
    for (const sx of [-1, 1]) rivet(p, [sx * 1.22, top(z) + 0.055, z], C.brassL, 0.032);
  }
  for (const sx of [-1, 1]) {
    on([0.14, 0.13, 2.9], sx * 1.43, -5.9, C.timberD, 0.03, 0.025);
    for (const z of lod ? [] : [-4.75, -5.9, -7.05]) { on([0.16, 0.16, 0.28], sx * 1.42, z, C.brass, 0.03, 0.03); rivet(p, [sx * 1.42, top(z) + 0.12, z], C.iron, 0.03); }
    axle(p, [sx * 0.95, 1.05, -4.5], [[0.075, -0.3], [0.075, 0.3]], lod ? 6 : 10, C.iron);
  }
  on([2.9, 0.035, 0.16], 0, -7.18, C.brass, 0.012);
  return p;
}

// ---------------------------------------------------------------------------- undercarriage
function wheel(p, x, z, r, w) {
  const n = lod ? 8 : 16, out = Math.sign(x);
  const tyre = lod ? [[r * 0.72, -w / 2], [r, -w / 4], [r, w / 4], [r * 0.72, w / 2]] : [[r * 0.72, -w / 2], [r * 0.93, -w / 2], [r, -w / 4], [r, w / 4], [r * 0.93, w / 2], [r * 0.72, w / 2]];
  axle(p, [x, r, z], tyre, n, C.iron);
  axle(p, [x, r, z], [[r * 0.74, -w * 0.32], [r * 0.74, w * 0.32]], n, C.timberL);
  for (const s of out ? [out] : [-1, 1]) {
    if (!lod) for (let i = 0; i < 4; i += 1) box(p, [0.04, r * 1.36, r * 0.13], [x + s * w * 0.34, r, z], C.timberD, 0.008, [i * 45, 0, 0]);
    axle(p, [x + s * w * 0.42, r, z], [[r * 0.25, -0.05], [r * 0.25, 0.05], [r * 0.12, 0.11]].map(([a, b]) => [a, s > 0 ? b : -b]).sort((a, b) => a[1] - b[1]), lod ? 6 : 10, C.brass);
    if (!lod) for (let i = 0; i < 8; i += 1) rivet(p, [x + s * w * 0.36, r + r * 0.6 * Math.cos(i * 45 * DEG + 0.39), z + r * 0.6 * Math.sin(i * 45 * DEG + 0.39)], C.brassL, 0.035);
  }
}

function gear() {
  const p = new Part('Gear', [0, 0, 0]);
  for (const sx of [-1, 1]) {
    wheel(p, sx * 2.3, -0.5, 0.62, 0.42);
    beam(p, [sx * 0.8, 0.62, -0.5], [sx * 2.3, 0.62, -0.5], 0.09, C.ironL, 6);
    beam(p, [sx * 1.6, 0.8, 0.5], [sx * 2.02, 0.64, -0.45], 0.08, C.timber);
    beam(p, [sx * 1.6, 0.8, -1.5], [sx * 2.02, 0.64, -0.55], 0.08, C.timber);
    beam(p, [sx * 1.75, 1.05, -0.5], [sx * 2.0, 0.66, -0.5], 0.095, C.brassD, 6);
    // mudguard
    const guard = lod ? [-60, 0, 60] : [-60, -30, 0, 30, 60], pts = guard.map((a) => [sx * 2.3, 0.62 + 0.74 * Math.cos(a * DEG), -0.5 + 0.74 * Math.sin(a * DEG)]);
    for (let i = 0; i + 1 < pts.length; i += 1) box(p, [0.5, 0.06, lod ? 0.76 : 0.41], pts[i].map((v, k) => (v + pts[i + 1][k]) / 2), C.teal, 0.015, [(guard[i] + guard[i + 1]) / 2, 0, 0]);
    beam(p, [sx * 1.7, 1.02, -0.5], [sx * 2.1, 1.34, -0.5], 0.04, C.brass);
  }
  wheel(p, 0, 5.4, 0.3, 0.26);
  for (const sx of [-1, 1]) beam(p, [sx * 0.19, 0.3, 5.4], [sx * 0.19, 0.68, 5.4], 0.045, C.brassD);
  beam(p, [-0.23, 0.3, 5.4], [0.23, 0.3, 5.4], 0.04, C.iron);
  box(p, [0.52, 0.12, 0.3], [0, 0.66, 5.4], C.iron, 0.03);
  return p;
}

// ---------------------------------------------------------------------------- write
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'plane_'));
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(DEST, { recursive: true });
const counts = [];
for (lod of [0, 1]) {
  const parts = [hull(), wing(1), wing(-1), tail(), engine(1), engine(-1), prop(1), prop(-1), ramp(), gear()];
  const raw = path.join(tmp, `raw${lod}.glb`);
  writeProp(raw, 'Hull', parts); // nests everything under Hull; re-root so each part hides on its own
  const { json, bin } = readGlb(raw);
  delete json.nodes[0].children;
  json.nodes.push({ name: 'dwarf_plane', children: parts.map((_, i) => i) });
  json.scenes = [{ nodes: [parts.length] }];
  writeGlb(raw, json, bin);
  const out = path.join(OUT, `dwarf_plane_lod${lod}.glb`);
  execFileSync('gltfpack', ['-i', raw, '-o', out, '-noq', '-kn', '-km', '-si', '1'], { stdio: 'inherit' });
  fs.copyFileSync(out, path.join(DEST, path.basename(out)));
  counts.push(parts.reduce((s, q) => s + q.tris.length, 0));
  console.log(`lod${lod} ${counts[lod]} tris`);
  for (const part of parts) {
    const b = bounds([part]);
    const f = (v) => v.map((x) => x.toFixed(2)).join(',');
    console.log(`  ${part.name.padEnd(9)} ${String(part.tris.length).padStart(5)}  min ${f(b.min).padEnd(20)} max ${f(b.max).padEnd(20)} pivot ${f(part.pivot)}`);
  }
}
console.log(`lod1/lod0 = ${(counts[1] / counts[0]).toFixed(3)}`);
fs.rmSync(tmp, { recursive: true });
