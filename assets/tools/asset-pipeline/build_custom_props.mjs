#!/usr/bin/env node
// build_custom_props.mjs — builds the 16 vertex-color gap props of GAP_ASSETS_SPEC.md.
//
// Usage (from ASSETS):  node tools/asset-pipeline/build_custom_props.mjs --all | --only <name> [--only <name>]
// Output: models/custom/<name>/<name>_raw.glb + <name>_lod0.glb (+ _lod1/_lod2 above 1200 tris).
// Convention: Y up, front/working side -Z (capture in the viewer with --yaw 180).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Part, V, norm, rng, shade, basisY, icosphere, bounds, writeProp, DEG } from './lib/props.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ASSETS = path.resolve(HERE, '..', '..');
const OUT = path.join(ASSETS, 'models', 'custom');
/** Parts that several characters wear live apart from the world props. */
const SHARED = new Set(['storm_hammer', 'storm_axe', 'storm_mantle_halo', 'prism_obelisk_shield', 'glowing_armor_plate', 'rift_crystal_cluster', 'storm_crown', 'archon_robe', 'archon_mantle', 'archon_sleeve']);

const C = {
  gun: '#3a3f4a', graphite: '#20242b', steel: '#9aa4b4', brass: '#d9a840', crimson: '#c2262e',
  cyan: '#35e0ff', violet: '#8a5cff', amber: '#ffb02e', magma: '#ff6a1a', magenta: '#ff3d9a',
  slate: '#586174',
};

/** Alternate two tones per facet so flat faces read as cut crystal / plate. */
const facets = (hex, k = 0.28) => (f) => ((f.side ?? f.i) % 2 ? hex : shade(hex, k));
const square = (w, h) => [[-w, -h], [w, -h], [w, h], [-w, h]];
const polar = (r, deg, y = 0) => [r * Math.sin(deg * DEG), y, r * Math.cos(deg * DEG)];

/** Double-ground blade between an inner spine and a cutting edge. Rows: [inner, ridge, edge], each [x, y]. */
function blade(p, rows, thick, colors) {
  const loops = rows.map(([i, m, o]) => [[...i, thick], [...m, thick * 0.62], [...o, 0], [...m, -thick * 0.62], [...i, -thick]]);
  const tris = [];
  for (let l = 0; l + 1 < loops.length; l += 1) for (let k = 0; k < 5; k += 1) {
    const n = (k + 1) % 5;
    tris.push([loops[l][k], loops[l][n], loops[l + 1][n]], [loops[l][k], loops[l + 1][n], loops[l + 1][k]]);
  }
  for (let k = 1; k < 4; k += 1) { tris.push([loops[0][0], loops[0][k + 1], loops[0][k]], [loops.at(-1)[0], loops.at(-1)[k], loops.at(-1)[k + 1]]); }
  const near = (q, a, b) => { // is the point beyond the ridge?
    let best = Infinity, out = false;
    for (const [i, m, o] of rows) for (const [c, isOut] of [[[(i[0] + m[0]) / 2, (i[1] + m[1]) / 2], false], [[(m[0] + o[0]) / 2, (m[1] + o[1]) / 2], true]]) {
      const d = Math.hypot(q[0] - c[0], q[1] - c[1]);
      if (d < best) { best = d; out = isOut; }
    }
    return out ? a : b;
  };
  p.solid(tris, (f) => near(f.c, colors[1], colors[0]), {}, 'blade');
}

const PROPS = {
  crystal_cluster() {
    const p = new Part('crystal_cluster');
    const rand = rng(11);
    const rock = () => 0.78 + rand() * 0.3;
    p.ico({ r: 1, detail: 1, radius: rock, floor: -0.15, scale: [0.74, 0.28, 0.66], at: [0, 0.042, 0], color: (f) => [C.gun, C.graphite, shade(C.gun, 0.12)][f.i % 3] });
    for (const [x, z, s] of [[0.56, 0.3, 0.15], [-0.6, -0.2, 0.17], [0.1, -0.55, 0.13], [-0.25, 0.52, 0.12]]) {
      p.ico({ r: s, detail: 0, radius: () => s * (0.75 + rand() * 0.5), floor: -s * 0.4, at: [x, s * 0.4, z], color: (f) => (f.i % 2 ? C.graphite : C.slate) });
    }
    // [x, z, height, radius, tiltX, tiltZ, body]
    const shards = [
      [0.02, 0.02, 1.66, 0.2, 2, -3, C.cyan],
      [-0.24, 0.08, 1.2, 0.15, 8, 24, C.cyan],
      [0.28, -0.02, 1.3, 0.16, -6, -25, C.cyan],
      [-0.04, -0.24, 0.98, 0.13, -28, 8, C.cyan],
      [0.08, 0.26, 0.9, 0.125, 29, -10, C.cyan],
      [-0.4, -0.16, 0.6, 0.085, -24, 40, C.magenta],
      [0.42, 0.22, 0.56, 0.08, 30, -40, C.magenta],
    ];
    for (const [x, z, h, r, tx, tz, body] of shards) {
      const tip = body === C.cyan ? C.violet : shade(C.magenta, 0.35);
      p.lathe({
        profile: [[r * 0.72, 0], [r, h * 0.45], [r * 0.9, h * 0.72], [0, h]],
        seg: 6, at: [x, 0.14, z], rot: [tx, 0, tz],
        color: (f) => {
          const base = [shade(body, -0.28), body, tip][Math.max(0, f.band)];
          return f.side % 2 ? base : shade(base, 0.3);
        },
      });
    }
    return [p];
  },

  kinetic_jump_pad() {
    const p = new Part('kinetic_jump_pad');
    const R = 1 / Math.cos(22.5 * DEG);
    p.lathe({ profile: [[R, 0], [R, 0.075], [R * 0.9, 0.14]], seg: 8, phase: 22.5, color: (f) => (f.band === 1 ? C.steel : f.band === 2 ? C.gun : shade(C.gun, -0.25)) });
    p.ring({ R: R * 0.845, section: [[-0.055, 0.12], [0.055, 0.12], [0.028, 0.18], [-0.028, 0.18]], seg: 8, a0: 22.5, a1: 382.5, color: C.steel });
    p.lathe({ profile: [[0.74, 0.13], [0.74, 0.147]], seg: 20, color: C.graphite });
    p.ring({ R: 0.66, section: [[-0.065, 0.135], [0.065, 0.135], [0.042, 0.18], [-0.042, 0.18]], seg: 22, color: (f) => (f.seg % 2 ? C.amber : shade(C.amber, -0.16)) });
    for (let i = 0; i < 6; i += 1) p.box({ size: [0.06, 0.05, 0.2], at: polar(0.66, 30 + i * 60, 0.168), rot: [0, 30 + i * 60, 0], color: C.gun });
    const chevron = [[0, 0.1], [0.3, -0.11], [0.3, -0.2], [0, 0.01], [-0.3, -0.2], [-0.3, -0.11]];
    for (const [z, hex] of [[0.14, shade(C.amber, 0.05)], [-0.06, shade(C.amber, 0.25)], [-0.26, shade(C.amber, 0.5)]]) {
      // polygon +y becomes -Z (launch direction) after the -90 degree X tilt
      p.extrude({ poly: chevron, depth: 0.07, rot: [-90, 0, 0], at: [0, 0.185, z], color: (f) => (f.n[2] > 0.9 ? hex : C.brass) });
    }
    return [p];
  },

  arc_turret() {
    const p = new Part('arc_turret');
    for (const a of [0, 120, 240]) {
      p.tube({ points: [polar(0.13, a, 0.6), polar(0.34, a, 0.46), polar(0.46, a, 0.06)], radii: [0.075, 0.068, 0.045], color: (f) => (f.span ? C.steel : C.gun) });
      p.lathe({ profile: [[0.1, 0], [0.1, 0.045], [0.06, 0.09]], seg: 6, at: polar(0.45, a), color: C.graphite });
      p.box({ size: [0.11, 0.11, 0.11], at: polar(0.34, a, 0.46), rot: [0, a, 0], color: C.brass });
    }
    p.lathe({
      profile: [[0.1, 0.4], [0.21, 0.5], [0.21, 0.6], [0.235, 0.6], [0.235, 0.66], [0.18, 0.68], [0.18, 0.86], [0.235, 0.88], [0.235, 0.94], [0.15, 0.96], [0.15, 1.06]],
      seg: 8, phase: 22.5, color: (f) => ([3, 7].includes(f.band) ? C.steel : f.band === 5 ? C.graphite : C.gun),
    });
    p.ring({ R: 0.17, section: [[-0.005, 0.745], [0.022, 0.755], [0.022, 0.785], [-0.005, 0.795]], seg: 8, a0: 22.5, a1: 382.5, color: C.cyan });

    const head = new Part('Head', [0, 1.05, 0]);
    head.lathe({ profile: [[0.19, 1.06], [0.19, 1.12]], seg: 10, color: C.steel });
    head.box({ size: [0.46, 0.36, 0.5], bevel: 0.07, at: [0, 1.31, 0.03], color: (f) => (f.n[1] > 0.9 ? shade(C.gun, 0.14) : C.gun) });
    head.box({ size: [0.34, 0.07, 0.4], bevel: 0.025, at: [0, 1.515, 0.05], color: C.steel });
    head.box({ size: [0.1, 0.03, 0.3], at: [0, 1.56, 0.06], color: C.crimson });
    head.tube({ points: [[0.14, 1.52, 0.18], [0.16, 1.7, 0.22]], radii: [0.018, 0.012], color: C.steel });
    head.ico({ r: 0.03, detail: 0, at: [0.16, 1.67, 0.216], color: C.amber });
    for (const side of [-1, 1]) {
      const x = side * 0.28;
      head.box({ size: [0.14, 0.26, 0.34], bevel: 0.04, at: [x, 1.29, 0.05], color: C.steel });
      head.tube({ points: [[x, 1.29, -0.08], [x, 1.29, -0.72]], radii: [0.048, 0.04], seg: 8, phase: 22.5, color: C.graphite });
      for (const z of [-0.24, -0.39, -0.54]) {
        head.ring({ R: 0.062, section: [[-0.02, -0.035], [0.024, -0.024], [0.024, 0.024], [-0.02, 0.035]], seg: 6, rot: [90, 0, 0], at: [x, 1.29, z], color: C.cyan });
      }
      head.tube({ points: [[x, 1.29, -0.67], [x, 1.29, -0.74]], radii: [0.062, 0.062], seg: 8, phase: 22.5, color: C.steel });
    }
    head.lathe({ profile: [[0.105, 0], [0.105, 0.035], [0.08, 0.05]], seg: 8, phase: 22.5, rot: [-90, 0, 0], at: [0, 1.33, -0.215], color: C.steel });
    head.lathe({ profile: [[0.072, 0], [0.05, 0.028], [0, 0.04]], seg: 8, phase: 22.5, rot: [-90, 0, 0], at: [0, 1.33, -0.262], color: facets(C.amber, 0.3) });
    return [p, head];
  },

  aether_capacitor() {
    const p = new Part('aether_capacitor');
    p.lathe({
      profile: [[0.45, 0], [0.45, 0.14], [0.38, 0.2], [0.34, 0.2], [0.29, 0.42], [0.35, 0.47], [0.35, 0.55], [0.26, 0.6]],
      seg: 8, phase: 22.5, color: (f) => ([1, 5].includes(f.band) ? C.steel : f.band === 4 ? shade(C.graphite, 0.12) : C.graphite),
    });
    p.ring({ R: 0.332, section: [[-0.02, 0.27], [0.022, 0.28], [0.022, 0.32], [-0.02, 0.33]], seg: 8, a0: 22.5, a1: 382.5, color: C.cyan });
    p.lathe({ profile: [[0.17, 0.58], [0.17, 0.64], [0.1, 0.68]], seg: 8, color: facets(C.cyan, 0.35) });
    for (const a of [45, 135, 225, 315]) {
      p.tube({
        points: [polar(0.24, a, 0.52), polar(0.39, a, 0.82), polar(0.42, a, 1.42), polar(0.35, a, 1.86), polar(0.17, a, 2.14)],
        radii: [0.075, 0.068, 0.062, 0.05, 0.03], color: (f) => (f.span === 3 ? C.cyan : C.steel),
      });
      p.box({ size: [0.12, 0.16, 0.12], bevel: 0.025, at: polar(0.41, a, 1.14), rot: [0, a, 0], color: C.gun });
      p.tube({ points: [polar(0.17, a, 2.13), polar(0.13, a, 2.2)], radii: [0.028, 0.006], color: C.cyan });
    }
    const core = new Part('Core', [0, 1.5, 0]);
    core.lathe({
      profile: [[0, 1.05], [0.25, 1.45], [0.27, 1.52], [0, 1.96]], seg: 6,
      color: (f) => { const h = [C.violet, shade(C.cyan, 0.6), C.cyan][f.band]; return f.side % 2 ? h : shade(h, 0.3); },
    });
    return [p, core];
  },

  repulsor_bumper() {
    const p = new Part('repulsor_bumper');
    for (const [w, h, x, y] of [[1.9, 0.2, 0, 0.11], [1.9, 0.2, 0, 1.89], [0.2, 1.62, -0.89, 1], [0.2, 1.62, 0.89, 1]]) {
      p.box({ size: [w, h, 0.22], bevel: 0.05, at: [x, y, 0], color: C.gun });
    }
    const corner = [[0, 0], [0.5, 0], [0.5, 0.16], [0.36, 0.24], [0.24, 0.24], [0.24, 0.36], [0.16, 0.5], [0, 0.5]];
    for (const [sx, sy] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
      p.extrude({ poly: corner.map(([x, y]) => [sx * (x - 1), 1 + sy * (y - 1)]), depth: 0.28, color: C.steel });
    }
    p.box({ size: [1.6, 1.6, 0.06], at: [0, 1, 0], color: C.graphite });
    for (const a of [45, 135, 225, 315]) p.box({ size: [0.09, 0.42, 0.14], at: [Math.sin(a * DEG) * 0.82, 1 + Math.cos(a * DEG) * 0.82, 0], rot: [0, 0, -a], color: C.steel });
    const disc = { rot: [90, 0, 0], at: [0, 1, 0] };
    p.ring({ ...disc, R: 0.63, section: [[-0.09, -0.07], [0, -0.115], [0.09, -0.07], [0.09, 0.07], [0, 0.115], [-0.09, 0.07]], seg: 14, color: (f) => (f.side % 2 ? shade(C.cyan, 0.3) : C.cyan) });
    p.ring({ ...disc, R: 0.38, section: [[-0.055, -0.09], [0.055, -0.09], [0.055, 0.09], [-0.055, 0.09]], seg: 14, color: (f) => (f.seg % 2 ? C.amber : shade(C.amber, 0.25)) });
    p.lathe({ ...disc, profile: [[0.31, -0.065], [0.31, 0.065]], seg: 16, color: (f) => (f.side % 2 ? '#10202c' : '#16303f') });
    p.lathe({ ...disc, profile: [[0, -0.135], [0.14, -0.065], [0.14, 0.065], [0, 0.135]], seg: 10, color: (f) => (f.side % 2 ? C.cyan : shade(C.cyan, 0.55)) });
    return [p];
  },

  targeting_pylon_top() {
    const p = new Part('targeting_pylon_top');
    p.lathe({
      profile: [[0.25, 0], [0.25, 0.07], [0.19, 0.09], [0.19, 0.14], [0.23, 0.15], [0.23, 0.19], [0.1, 0.22], [0.07, 0.3]],
      seg: 8, color: (f) => (f.band === 2 || f.band === 6 ? C.gun : C.steel),
    });
    // (radial, height) silhouette of one swept fin curling over the lens
    const fin = [[0.16, 0.11], [0.3, 0.17], [0.4, 0.4], [0.37, 0.66], [0.2, 0.9], [0.27, 0.62], [0.29, 0.42], [0.22, 0.27], [0.13, 0.21]];
    for (const a of [0, 120, 240]) {
      p.extrude({ poly: fin, depth: 0.07, rot: [0, a - 90, 0], color: (f) => (Math.abs(f.n[2]) > 0.9 ? C.gun : C.steel) });
    }
    const lens = new Part('Lens', [0, 0.45, 0]);
    lens.ico({ r: 0.17, detail: 1, at: [0, 0.45, 0], color: (f) => ['#6a5cff', C.violet, '#4d7dff', '#b49aff'][f.i % 4] });
    lens.ring({ R: 0.2, section: [[-0.022, 0], [0, -0.028], [0.028, 0], [0, 0.028]], seg: 12, at: [0, 0.45, 0], color: C.cyan });
    return [p, lens];
  },

  sky_drop_pod() {
    const p = new Part('sky_drop_pod');
    const hull = [[0.42, 0.32], [0.66, 0.56], [0.73, 0.95], [0.73, 1.75], [0.62, 2.17], [0.4, 2.42], [0.24, 2.5]];
    p.lathe({ profile: hull, seg: 12, phase: 15, color: (f) => (f.band === 2 ? C.gun : f.side % 2 ? C.graphite : shade(C.graphite, 0.1)) });
    p.lathe({ profile: [[0.24, 0.14], [0.46, 0.26], [0.47, 0.36]], seg: 12, phase: 15, color: C.steel });
    p.lathe({ profile: [[0.16, 0.09], [0.19, 0.16]], seg: 8, color: C.amber });
    for (const [r, y] of [[0.74, 0.97], [0.74, 1.75]]) p.ring({ R: r, section: [[-0.03, y - 0.045], [0.02, y - 0.035], [0.02, y + 0.035], [-0.03, y + 0.045]], seg: 12, a0: 15, a1: 375, color: C.steel });
    for (let i = 0; i < 6; i += 1) {
      const a = 15 + i * 60;
      p.tube({ points: hull.slice(1, 6).map(([r, y]) => polar(r + 0.008, a, y)), radii: 0.052, color: C.steel });
    }
    // glowing seams on facet centres (the front facet, 180 deg, carries the hatch)
    for (const a of [60, 120, 240, 300, 0]) {
      p.box({ size: [0.07, 0.6, 0.04], bevel: 0.012, at: polar(0.707, a, 1.36), rot: [0, a, 0], color: C.cyan });
    }
    p.box({ size: [0.46, 0.66, 0.08], bevel: 0.035, at: [0, 1.36, -0.715], color: C.steel });
    p.box({ size: [0.34, 0.54, 0.05], bevel: 0.015, at: [0, 1.36, -0.752], color: C.gun });
    p.box({ size: [0.22, 0.1, 0.03], bevel: 0.008, at: [0, 1.53, -0.784], color: shade(C.cyan, 0.25) });
    p.box({ size: [0.24, 0.05, 0.03], bevel: 0.006, at: [0, 1.22, -0.784], color: C.crimson });
    for (const a of [60, 180, 300]) {
      const yaw = a - 90; // local +x is radial
      p.extrude({ poly: [[0.6, 0.55], [0.8, 0.72], [0.9, 0.28], [0.74, 0.22], [0.54, 0.4]], depth: 0.1, bevel: 0.025, rot: [0, yaw, 0], color: C.gun });
      p.extrude({ poly: [[0.74, 0.22], [0.9, 0.28], [0.92, 0.0], [0.76, 0.0]], depth: 0.13, bevel: 0.025, rot: [0, yaw, 0], color: C.crimson });
    }
    const beacon = new Part('Beacon', [0, 2.5, 0]);
    beacon.lathe({ profile: [[0.27, 2.49], [0.27, 2.54], [0.21, 2.57]], seg: 12, phase: 15, color: C.steel });
    beacon.lathe({ profile: [[0.18, 2.56], [0.17, 2.66], [0.11, 2.75], [0, 2.8]], seg: 10, color: (f) => (f.side % 2 ? C.amber : shade(C.amber, 0.3)) });
    return [p, beacon];
  },

  power_core() {
    const p = new Part('power_core');
    const core = new Part('Core');
    core.ico({ r: 0.12, detail: 1, color: (f) => ['#ffd24a', C.amber, '#ffe58a'][f.i % 3] });
    const rings = [
      { R: 0.252, rot: [0, 0, 0], a: 10 },
      { R: 0.215, rot: [90, 0, 0], a: 50 },
      { R: 0.178, rot: [45, 90, 0], a: 0 },
    ];
    for (const ring of rings) {
      for (let k = 0; k < 3; k += 1) {
        const a0 = ring.a + k * 120;
        p.ring({ R: ring.R, section: [[-0.012, -0.03], [0.022, -0.018], [0.022, 0.018], [-0.012, 0.03]], seg: 5, a0, a1: a0 + 92, rot: ring.rot, color: (f) => (f.side === 1 ? shade(C.cyan, 0.2) : f.side === 3 ? '#1b8fb0' : '#5fb8d0') });
        // steel cap on the leading end of each segment
        const t = (a0 + 96) * DEG;
        const local = new Part('cap');
        local.box({ size: [0.04, 0.072, 0.05], rot: [0, a0 + 96, 0], at: [ring.R * Math.sin(t), 0, ring.R * Math.cos(t)], color: C.steel });
        p.solid(local.tris.map((tri) => tri.v), C.steel, { rot: ring.rot }, 'cap');
      }
    }
    return [p, core];
  },

  super_charge_core() {
    const p = new Part('super_charge_core');
    const rand = rng(29);
    const core = new Part('Core');
    core.ico({ r: 0.2, detail: 1, radius: () => 0.18 + rand() * 0.05, color: (f) => [C.magma, C.magma, C.amber, '#ff8a1f', '#ffd36b'][f.i % 5] });
    // slab chunks around the core, leaving windows between them
    const dirs = [[0, 1, -0.15], [0.95, 0.3, -0.2], [-0.95, 0.2, 0], [0.25, -1, 0.1], [-0.5, -0.45, -0.85], [0.55, -0.3, -0.85], [-0.4, 0.55, 0.8], [0.6, 0.1, 0.85], [-0.55, 0.8, -0.45]];
    dirs.forEach((d, i) => {
      const dir = norm(d);
      const w = i < 4 ? 0.19 : 0.15;
      p.ico({
        r: 1, detail: 0, radius: () => 0.72 + rand() * 0.5, scale: [w, 0.065, w * (0.7 + rand() * 0.3)],
        basis: basisY(dir), at: V.mul(dir, 0.285),
        // local -y faces the core: hot inner faces, amber on the steep edges, cold graphite outside
        color: (f) => (f.n[1] < -0.55 ? C.magma : f.n[1] < -0.15 ? C.amber : f.i % 3 ? C.graphite : C.gun),
      });
    });
    for (const d of [[0.9, -0.55, 0.3], [-0.8, -0.3, 0.6], [0.1, 0.35, -1]]) {
      const dir = norm(d);
      p.lathe({ profile: [[0.045, 0], [0.03, 0.09], [0, 0.17]], seg: 4, basis: basisY(dir), at: V.mul(dir, 0.18), color: facets(C.amber, 0.25) });
    }
    return [p, core];
  },

  unstable_relic() {
    const p = new Part('unstable_relic');
    const core = new Part('Core');
    core.ico({ r: 0.19, detail: 1, color: (f) => [C.magenta, '#ff6fb8', C.magenta, '#d61f7c'][f.i % 4] });
    core.ring({ R: 0.2, section: [[-0.02, -0.035], [0.025, -0.022], [0.025, 0.022], [-0.02, 0.035]], seg: 16, color: (f) => (f.seg % 4 === 0 ? '#ffe08a' : C.brass) });
    const thin = [[-0.014, -0.014], [0.014, -0.014], [0.014, 0.014], [-0.014, 0.014]];
    const rings = [
      { R: 0.27, rot: [62, 0, 28], hex: C.magenta },
      { R: 0.345, rot: [-58, 40, -22], hex: C.cyan },
    ];
    for (const ring of rings) {
      p.ring({ R: ring.R, section: thin, seg: 24, rot: ring.rot, color: (f) => (f.seg % 6 < 2 ? C.steel : ring.hex) });
      for (const a of [30, 210]) {
        const knob = new Part('knob');
        knob.ico({ r: 0.032, detail: 0, at: polar(ring.R, a), color: C.steel });
        p.solid(knob.tris.map((t) => t.v), shade(C.steel, 0.2), { rot: ring.rot }, 'knob');
      }
    }
    return [p, core];
  },

  aether_meteor() {
    const p = new Part('aether_meteor');
    const rand = rng(5);
    const { verts, faces } = icosphere(2);
    const radii = verts.map(() => 0.9 + rand() * 0.2);
    const pos = verts.map((d, i) => V.mul(d, radii[i]));
    const next = verts.map(() => new Set());
    for (const [a, b, c] of faces) for (const [i, j] of [[a, b], [b, c], [c, a]]) { next[i].add(j); next[j].add(i); }
    const hot = new Set();
    const paths = [];
    // cracks: walks along mesh edges, kept as straight as possible
    for (const seed of [[0, 0.3, -1], [0.9, 0.5, -0.3], [-0.9, -0.1, -0.4], [0.1, 1, 0.2], [0.1, -0.6, -0.8], [-0.3, 0.2, 1], [0.8, -0.3, 0.6]]) {
      const s = norm(seed);
      let at = verts.reduce((best, v, i) => (V.dot(v, s) > V.dot(verts[best], s) ? i : best), 0);
      let heading = norm(V.cross(s, [rand() - 0.5, rand() - 0.5, rand() - 0.5]));
      const walk = [at];
      for (let step = 0; step < 6; step += 1) {
        const options = [...next[at]].filter((n) => !hot.has(n) && !walk.includes(n));
        if (!options.length) break;
        const score = (n) => V.dot(norm(V.sub(verts[n], verts[at])), heading) + rand() * 0.8;
        const chosen = options.map((n) => [n, score(n)]).sort((a, b) => b[1] - a[1])[0][0];
        heading = norm(V.add(heading, norm(V.sub(verts[chosen], verts[at]))));
        at = chosen;
        walk.push(at);
      }
      walk.forEach((i) => hot.add(i));
      if (walk.length > 1) paths.push(walk);
    }
    const tones = ['#2b2f38', C.graphite, '#454b59', '#363b46'];
    p.solid(faces.map((f) => f.map((i) => pos[i])), (f) => (faces[f.i].filter((i) => hot.has(i)).length === 3 ? '#7a2c14' : tones[Math.floor(rand() * 4)]), {}, 'rock');
    for (const walk of paths) {
      const radius = walk.map((_, i) => 0.052 * (1 - (0.65 * Math.abs(i - (walk.length - 1) / 2)) / (walk.length / 2)));
      p.tube({ points: walk.map((i) => V.mul(pos[i], 1.004)), radii: radius, seg: 4, phase: 0, color: (f) => (f.span % 2 ? C.magma : C.amber) });
    }
    for (const seed of [[-0.55, 0.45, -0.75], [0.6, -0.4, -0.7], [0.75, 0.65, 0.1], [-0.7, -0.6, 0.3], [-0.1, 0.5, 0.9]]) {
      const s = norm(seed);
      const i = verts.reduce((best, v, k) => (V.dot(v, s) > V.dot(verts[best], s) ? k : best), 0);
      p.ico({ r: 0.2, detail: 0, radius: () => 0.16 + rand() * 0.07, at: V.mul(pos[i], 0.98), color: (f) => (f.i % 3 === 0 ? '#ffd36b' : f.i % 2 ? C.amber : C.magma) });
    }
    // fit to the 2.2 m diameter
    const b = bounds([p]);
    const k = 2.2 / Math.max(...b.size);
    const mid = [0, 1, 2].map((i) => (b.min[i] + b.max[i]) / 2);
    for (const t of p.tris) t.v = t.v.map((v) => V.mul(V.sub(v, mid), k));
    return [p];
  },

  siphon_spire() {
    const p = new Part('siphon_spire');
    p.lathe({
      profile: [[0.95, 0], [0.95, 0.2], [0.82, 0.28], [0.68, 0.28], [0.64, 0.62], [0.72, 0.66], [0.72, 0.76], [0.5, 0.86], [0.34, 0.86], [0.3, 1.02]],
      seg: 8, phase: 22.5,
      color: (f) => ([0, 1, 5].includes(f.band) ? C.steel : f.band === 3 ? shade(C.graphite, 0.14) : C.graphite),
    });
    for (let i = 0; i < 8; i += 1) {
      const a = i * 45;
      p.box({ size: [0.08, 0.24, 0.05], bevel: 0.012, at: polar(0.61, a, 0.45), rot: [-6, a, 0], color: C.cyan });
    }
    for (const a of [45, 135, 225, 315]) {
      p.tube({ points: [polar(0.56, a, 0.78), polar(0.6, a, 1.2), polar(0.4, a, 1.55)], radii: [0.12, 0.085, 0.03], color: (f) => (f.span ? C.brass : C.steel) });
    }
    const core = new Part('Core', [0, 2.15, 0]);
    core.lathe({
      profile: [[0, 0.92], [0.24, 1.45], [0.27, 1.75], [0.17, 2.75], [0, 3.4]], seg: 6,
      color: (f) => { const h = [shade(C.cyan, -0.3), C.cyan, C.cyan, shade(C.cyan, 0.35)][f.band]; return f.side % 2 ? h : shade(h, 0.3); },
    });
    const halo = [[-0.045, -0.025], [0.045, -0.025], [0.03, 0.035], [-0.03, 0.035]];
    for (const [R, y, rot] of [[0.62, 1.82, [10, 0, 6]], [0.46, 2.55, [-12, 0, -8]]]) {
      p.ring({ R, section: halo, seg: 24, rot, at: [0, y, 0], color: (f) => (f.seg % 4 === 0 ? '#ffe08a' : C.brass) });
    }
    for (const a of [0, 90, 180, 270]) {
      const at = polar(0.7, a + 45, a % 180 ? 2.42 : 2.14);
      p.lathe({ profile: [[0, -0.24], [0.1, 0], [0, 0.3]], seg: 4, at, rot: [0, a, 0], color: facets(C.violet, 0.3) });
    }
    return [p, core];
  },

  skyline_beacon_monolith() {
    const p = new Part('skyline_beacon_monolith');
    const rand = rng(17);
    // radius of the hex column at height y (tapers 1.2 -> 0.6)
    const taper = (y) => 1.2 - (y / 12) * 0.56;
    const levels = [0, 0.5, 1.6, 2.9, 3.2, 3.95, 4.3, 5.9, 6.3, 7.05, 7.4, 8.8, 9.4, 10.15, 10.5, 11.4, 12];
    const tones = ['#2c313c', '#414857', '#353b48', C.graphite, '#4d5566'];
    p.lathe({
      profile: levels.map((y, i) => [taper(y) * (i % 2 ? 1.0 : 0.95), y]), seg: 6, phase: 30,
      color: (f) => tones[(Math.max(0, f.band) + f.side * 2) % 5],
    });
    // cluster of broken basalt columns at the foot
    for (let i = 0; i < 7; i += 1) {
      const a = i * 51 + rand() * 18;
      const h = 0.9 + rand() * 2.4;
      const r = 0.3 + rand() * 0.12;
      p.lathe({ profile: [[r, 0], [r * 0.94, h * 0.7], [r * 0.9, h - 0.14], [r * 0.6, h]], seg: 6, phase: rand() * 60, at: polar(1.2, a), color: (f) => (f.band >= 2 ? '#586174' : tones[(i + f.side) % 5]) });
    }
    // three glowing rune bands: two thin hex rings framing raised glyphs on each face
    for (const y of [3.55, 6.65, 9.75]) {
      for (const dy of [-0.3, 0.3]) {
        const R = taper(y + dy) + 0.02;
        p.ring({ R, section: [[-0.08, y + dy - 0.07], [0.05, y + dy - 0.045], [0.05, y + dy + 0.045], [-0.08, y + dy + 0.07]], seg: 6, a0: 30, a1: 390, color: C.cyan });
      }
      for (let face = 0; face < 6; face += 1) {
        const a = 60 + face * 60; // hex face centres
        const apothem = taper(y) * Math.cos(30 * DEG) + 0.02;
        const side = [Math.cos(a * DEG), 0, -Math.sin(a * DEG)];
        for (const [offset, h, w] of [[-0.12, 0.36, 0.09], [0.12, 0.22, 0.14]]) {
          const at = V.add(polar(apothem, a, y + (offset > 0 ? (face % 2 ? 0.07 : -0.07) : 0)), V.mul(side, offset));
          p.box({ size: [w, h, 0.1], at, rot: [0, a, 0], color: shade(C.cyan, offset > 0 ? 0.4 : 0.05) });
        }
      }
    }
    for (const a of [30, 150, 270]) {
      p.tube({ points: [polar(0.5, a, 11.8), polar(0.72, a, 12.5), polar(0.45, a, 13.15)], radii: [0.17, 0.13, 0.03], color: C.steel });
    }
    const core = new Part('Core', [0, 13, 0]);
    core.lathe({ profile: [[0, 11.9], [0.48, 12.75], [0.42, 13.15], [0, 14]], seg: 6, color: (f) => (f.side % 2 ? C.violet : shade(C.violet, 0.35)) });
    return [p, core];
  },

  colossus_armor_plate() {
    const p = new Part('colossus_armor_plate');
    const outline = [[-1.2, -0.68], [-0.98, -0.9], [0.98, -0.9], [1.2, -0.68], [1.2, 0.68], [0.98, 0.9], [-0.98, 0.9], [-1.2, 0.68]];
    p.extrude({ poly: outline, depth: 0.24, bevel: 0.05, at: [0, 0, 0.055], color: (f) => (Math.abs(f.n[2]) > 0.9 ? '#2d323c' : C.graphite) });
    // steel border bars on the working face (-Z)
    for (const [w, h, x, y] of [[1.86, 0.17, 0, 0.76], [1.86, 0.17, 0, -0.76], [0.17, 1.26, -1.06, 0], [0.17, 1.26, 1.06, 0]]) {
      p.box({ size: [w, h, 0.11], bevel: 0.04, at: [x, y, -0.085], color: C.steel });
    }
    for (const [w, h, x, y] of [[1.66, 0.05, 0, 0.61], [1.66, 0.05, 0, -0.61], [0.05, 1.1, -0.91, 0], [0.05, 1.1, 0.91, 0]]) {
      p.box({ size: [w, h, 0.04], at: [x, y, -0.075], color: C.magma });
    }
    for (const s of [-1, 1]) {
      // angled reinforcement wings either side of the core
      p.extrude({ poly: [[0.36, -0.46], [0.8, -0.3], [0.8, 0.3], [0.36, 0.46], [0.48, 0]].map(([x, y]) => [x * s, y]), depth: 0.09, bevel: 0.03, at: [0, 0, -0.085], color: C.gun });
      p.box({ size: [0.26, 0.05, 0.03], bevel: 0.008, at: [s * 0.64, 0, -0.135], color: C.magma });
    }
    p.extrude({ poly: [[0, -0.55], [0.3, -0.22], [0.3, 0.22], [0, 0.55], [-0.3, 0.22], [-0.3, -0.22]], depth: 0.1, bevel: 0.035, at: [0, 0, -0.095], color: '#171a20' });
    p.extrude({ poly: [[0, -0.43], [0.12, 0], [0, 0.43], [-0.12, 0]], depth: 0.08, bevel: 0.025, at: [0, 0, -0.135], color: (f) => (f.n[2] < -0.9 ? '#ffd36b' : C.amber) });
    for (const [x, y] of [[-1.04, 0.73], [1.04, 0.73], [-1.04, -0.73], [1.04, -0.73]]) {
      p.lathe({ profile: [[0.105, 0], [0.105, 0.04], [0.05, 0.075]], seg: 6, rot: [-90, 0, 0], at: [x, y, -0.1], color: facets(C.brass, 0.25) });
    }
    return [p];
  },

  harpy_wing() {
    const body = new Part('harpy_wing');
    body.box({ size: [0.26, 0.34, 0.14], bevel: 0.045, color: C.gun });
    body.lathe({ profile: [[0, -0.14], [0.07, -0.085], [0.07, 0.085], [0, 0.14]], seg: 6, rot: [90, 0, 0], color: facets(C.magenta, 0.3) });
    const wings = [-1, 1].map((s) => {
      const wing = new Part(s < 0 ? 'WingL' : 'WingR', [s * 0.1, 0, 0]);
      const m = (pts) => pts.map(([x, y]) => [x * s, y]);
      const bone = [[0.08, 0.02], [0.55, 0.5], [1.05, 0.68], [1.58, 0.56]];
      wing.tube({ points: bone.map(([x, y]) => [x * s, y, 0]), radii: [0.09, 0.078, 0.062, 0.022], seg: 6, phase: 0, color: C.gun });
      // three primaries: slate blade + crimson tip, stepped in depth so they never share a plane
      const feathers = [
        { slate: [[0.2, 0.19], [0.54, 0.47], [0.6, 0.02], [0.46, -0.3], [0.25, -0.18]], tip: [[0.25, -0.18], [0.46, -0.3], [0.3, -0.62]], depth: 0.07 },
        { slate: [[0.55, 0.48], [1.04, 0.64], [1.12, 0.14], [1.04, -0.14], [0.72, 0.0]], tip: [[0.72, 0.0], [1.04, -0.14], [0.98, -0.52]], depth: 0.055 },
        { slate: [[1.05, 0.65], [1.55, 0.55], [1.6, 0.3], [1.42, 0.18], [1.14, 0.22]], tip: [[1.14, 0.22], [1.42, 0.18], [1.6, 0.3], [1.55, -0.06]], depth: 0.04 },
      ];
      feathers.forEach((f, i) => {
        wing.extrude({ poly: m(f.slate), depth: f.depth, bevel: 0.012, color: i === 1 ? shade(C.slate, 0.16) : C.slate });
        const tip = i === 2 ? [[1.14, 0.22], [1.42, 0.18], [1.55, -0.06]] : f.tip;
        wing.extrude({ poly: m(tip), depth: f.depth * 0.9, bevel: 0.01, color: C.crimson });
      });
      // coverts overlapping the feather roots + the magenta vein under the bone
      for (const [poly, d] of [[[[0.2, 0.2], [0.55, 0.5], [0.52, 0.18], [0.3, 0.02]], 0.11], [[[0.58, 0.48], [1.02, 0.63], [0.9, 0.34], [0.64, 0.24]], 0.095], [[[1.08, 0.62], [1.5, 0.55], [1.26, 0.4]], 0.08]]) {
        wing.extrude({ poly: m(poly), depth: d, bevel: 0.012, color: C.steel });
      }
      for (const z of [-0.064, 0.064]) {
        wing.tube({ points: [[0.18 * s, 0.11, z], [0.56 * s, 0.47, z], [1.04 * s, 0.63, z], [1.46 * s, 0.55, z * 0.55]], radii: [0.026, 0.024, 0.02, 0.008], color: C.magenta });
      }
      wing.lathe({ profile: [[0.05, 0], [0.028, 0.09], [0, 0.18]], seg: 4, basis: basisY([s, 0.12, 0]), at: [1.45 * s, 0.57, 0], color: C.steel });
      return wing;
    });
    // fit span to 3.2 m
    const b = bounds(wings);
    const k = 3.2 / b.size[0];
    for (const part of [body, ...wings]) for (const t of part.tris) t.v = t.v.map((v) => [v[0] * k, v[1] * k * 1.05, v[2]]);
    return [body, ...wings];
  },

  mirror_shield_disc() {
    const p = new Part('mirror_shield_disc');
    // shallow faceted dish: lathe axis maps to -Z
    const face = { rot: [-90, 0, 0] };
    p.lathe({
      ...face, profile: [[0.5, -0.018], [0.5, 0.004], [0.29, 0.024], [0, 0.032]], seg: 12,
      color: (f) => {
        if (f.band < 1) return C.graphite;
        const odd = (f.side + (f.band === 2 ? 1 : 0)) % 2;
        return odd ? '#3b4a68' : '#a9bcdc';
      },
    });
    p.ring({ ...face, R: 0.515, section: [[-0.035, -0.026], [0.035, -0.02], [0.035, 0.022], [0.012, 0.04], [-0.035, 0.03]], seg: 20, color: (f) => (f.seg % 5 === 0 ? '#ffe08a' : C.brass) });
    p.ring({ ...face, R: 0.125, section: [[-0.022, 0.016], [0.022, 0.016], [0.012, 0.038], [-0.012, 0.038]], seg: 12, color: C.brass });
    p.lathe({ ...face, profile: [[0.085, 0.022], [0.06, 0.04], [0, 0.044]], seg: 6, color: (f) => (f.side % 2 ? C.cyan : shade(C.cyan, 0.45)) });
    for (let i = 0; i < 3; i += 1) {
      p.ring({ ...face, R: 0.35, section: [[-0.022, 0.008], [0.022, 0.008], [0.01, 0.038], [-0.01, 0.038]], seg: 6, a0: i * 120 + 20, a1: i * 120 + 100, color: C.magenta });
      const a = i * 120 + 60;
      p.box({ ...face, size: [0.035, 0.02, 0.09], at: [Math.sin(a * DEG) * 0.415, Math.cos(a * DEG) * 0.415, -0.022], rot: [0, 0, -a], color: C.magenta });
    }
    return [p];
  },
  // ---- shared character attachments (models/shared_attachments) ----
  /** Tempest's maul: two bell mouths on one waist, wound with copper. Grip at the origin, head up +Y. */
  storm_hammer() {
    const p = new Part('storm_hammer');
    const y = 0.74;
    p.tube({ points: [[0, -0.3, 0], [0, y - 0.1, 0]], radii: 0.026, seg: 8, phase: 22.5, color: C.graphite });
    for (let i = 0; i < 9; i += 1) p.ring({ R: 0.026, section: [[-0.004, -0.016], [0.01, -0.01], [0.01, 0.01], [-0.004, 0.016]], seg: 8, at: [0, -0.2 + i * 0.05, 0], rot: [9, 0, 0], color: i % 2 ? '#4a3527' : '#5d4431' });
    p.lathe({ profile: [[0.02, -0.4], [0.05, -0.35], [0.045, -0.3], [0.03, -0.28]], seg: 6, color: facets('#8f7038', 0.2) });
    const bell = { rot: [0, 0, 90], at: [0, y, 0] };
    p.lathe({ ...bell, seg: 12, profile: [[0.13, -0.31], [0.2, -0.31], [0.205, -0.27], [0.165, -0.21], [0.13, -0.1], [0.12, 0], [0.13, 0.1], [0.165, 0.21], [0.205, 0.27], [0.2, 0.31], [0.13, 0.31]],
      color: (f) => ([0, 2, 7, 9].includes(f.band) ? '#7f8896' : [1, 8].includes(f.band) ? '#8f7038' : f.side % 2 ? C.gun : shade(C.gun, 0.12)) });
    for (const s of [-1, 1]) {
      p.lathe({ rot: [0, 0, 90], at: [s * 0.305, y, 0], seg: 12, profile: [[0.115, -0.012], [0.115, 0.012]], color: C.cyan });
      for (const x of [0.05, 0.085]) p.ring({ rot: [0, 0, 90], at: [s * x, y, 0], R: 0.128, section: [[-0.02, -0.013], [0.016, -0.009], [0.016, 0.009], [-0.02, 0.013]], seg: 12, color: '#7d4426' });
    }
    p.ring({ ...bell, R: 0.126, section: [[-0.02, -0.02], [0.012, -0.014], [0.012, 0.014], [-0.02, 0.02]], seg: 12, color: C.cyan });
    p.lathe({ profile: [[0.055, y - 0.19], [0.075, y - 0.13], [0.06, y - 0.09]], seg: 8, color: '#8f7038' });
    p.lathe({ profile: [[0.05, y + 0.1], [0.045, y + 0.16], [0.018, y + 0.18], [0, y + 0.3]], seg: 6, color: facets('#8f7038', 0.25) });
    return [p];
  },

  /** The Stormcrown: Tempest's maul reforged. One old bell mouth stays as the poll, a storm-cut blade grew out of the
   *  other side. The Crown node (second blade, circlet, spark rods) shows in Act 3. Grip at the origin, head up +Y. */
  storm_axe() {
    const gold = '#c79a3c', goldD = '#8f6a24', steel = '#8e9bab', dark = '#2c3440';
    const p = new Part('storm_axe');
    const y = 0.78;
    p.tube({ points: [[0, -0.52, 0], [0, 0.1, 0], [0, 1.02, 0]], radii: [0.026, 0.03, 0.026], seg: 8, phase: 22.5, color: (f) => (f.i % 4 < 2 ? C.graphite : '#2b2f38') });
    for (let i = 0; i < 9; i += 1) p.ring({ R: 0.03, section: [[-0.004, -0.016], [0.009, -0.01], [0.009, 0.01], [-0.004, 0.016]], seg: 8, at: [0, -0.2 + i * 0.05, 0], rot: [i % 2 ? 10 : -10, 0, 0], color: i % 2 ? '#3a2a4a' : '#4c3860' });
    for (const [h, r] of [[-0.27, 0.046], [0.27, 0.046], [0.5, 0.044]]) p.ring({ R: r - 0.008, section: [[-0.012, -0.022], [0.01, -0.012], [0.01, 0.012], [-0.012, 0.022]], seg: 8, at: [0, h, 0], color: gold });
    p.lathe({ profile: [[0, -0.72], [0.045, -0.6], [0.028, -0.52], [0.04, -0.48], [0.028, -0.45]], seg: 6, color: facets(gold, 0.2) });
    p.lathe({ profile: [[0.034, 0.32], [0.034, 0.46]], seg: 6, color: C.cyan });
    // socket block that holds blade and poll, with a lit storm core
    p.lathe({ profile: [[0.045, y - 0.24], [0.085, y - 0.17], [0.1, y], [0.085, y + 0.15], [0.05, y + 0.22]], seg: 8, phase: 22.5, color: (f) => (f.band === 0 || f.band === 3 ? gold : dark) });
    for (const z of [-1, 1]) p.lathe({ rot: [90 * z, 0, 0], at: [0, y, z * 0.085], profile: [[0.062, 0], [0.05, 0.022], [0, 0.034]], seg: 6, color: C.cyan });
    // old bell mouth as the poll
    p.lathe({ rot: [0, 0, 90], at: [0, y, 0], seg: 12, profile: [[0.07, 0.06], [0.1, 0.13], [0.15, 0.2], [0.18, 0.26], [0.175, 0.3], [0.12, 0.3]], color: (f) => ([3, 4].includes(f.band) ? gold : f.band === 5 ? C.cyan : f.side % 2 ? C.gun : shade(C.gun, 0.12)) });
    // the blade: high horn, long belly, hooked beard
    blade(p, [
      [[0.07, 0.94], [0.17, 1.12], [0.24, 1.3]],
      [[0.07, 0.92], [0.27, 1.05], [0.41, 1.15]],
      [[0.07, 0.88], [0.34, 0.95], [0.53, 0.99]],
      [[0.07, 0.81], [0.37, 0.83], [0.585, 0.82]],
      [[0.07, 0.74], [0.36, 0.7], [0.575, 0.64]],
      [[0.07, 0.68], [0.31, 0.58], [0.5, 0.47]],
      [[0.07, 0.64], [0.23, 0.5], [0.37, 0.33]],
      [[0.07, 0.62], [0.17, 0.47], [0.24, 0.27]],
    ], 0.042, [dark, steel]);
    for (const z of [-1, 1]) {
      // forked bolt let into the cheek, framed in gold
      p.extrude({ poly: [[0.1, 0.83], [0.25, 0.9], [0.23, 0.835], [0.35, 0.86], [0.2, 0.745], [0.225, 0.8], [0.1, 0.75]], depth: 0.02, bevel: 0.004, at: [0, 0, z * 0.034], color: C.cyan });
      p.tube({ points: [[0.08, 0.92, z * 0.04], [0.25, 1.0, z * 0.033], [0.32, 0.9, z * 0.031]], radii: 0.0095, seg: 4, color: gold });
      p.tube({ points: [[0.08, 0.66, z * 0.04], [0.22, 0.59, z * 0.033], [0.32, 0.72, z * 0.031]], radii: 0.0095, seg: 4, color: gold });
    }
    p.lathe({ profile: [[0.04, y + 0.2], [0.05, y + 0.25], [0.02, y + 0.29], [0, y + 0.5]], seg: 6, color: facets(gold, 0.25) });

    const crown = new Part('Crown');
    // second, smaller blade over the poll
    blade(crown, [
      [[-0.07, 0.95], [-0.15, 1.09], [-0.2, 1.24]],
      [[-0.07, 0.93], [-0.2, 1.04], [-0.34, 1.13]],
      [[-0.07, 0.92], [-0.21, 1.0], [-0.42, 1.02]],
      [[-0.07, 0.91], [-0.18, 0.96], [-0.45, 0.92]],
    ], 0.03, [goldD, steel]);
    crown.ring({ R: 0.1, section: [[-0.012, -0.02], [0.014, -0.014], [0.014, 0.014], [-0.012, 0.02]], seg: 10, at: [0, y + 0.23, 0], color: gold });
    for (let a = 0; a < 360; a += 60) {
      const at = polar(0.105, a + 30, y + 0.24), tip = polar(0.16, a + 30, y + 0.44);
      crown.tube({ points: [at, V.add(V.mul(at, 0.5), V.mul(tip, 0.5)), tip], radii: [0.018, 0.015, 0.001], seg: 4, color: gold });
      crown.ico({ r: 0.014, detail: 0, at: polar(0.118, a, y + 0.24), color: C.cyan });
    }
    for (const x of [0.62, 0.66]) crown.tube({ points: [[x - 0.12, 1.14, 0], [x - 0.02, 0.98, 0], [x, 0.8, 0], [x - 0.03, 0.62, 0], [x - 0.13, 0.42, 0]], radii: [0.001, 0.006, 0.008, 0.006, 0.001], seg: 4, color: C.cyan });
    crown.tube({ points: [[0, -0.74, 0], [0.03, -0.8, 0], [0, -0.9, 0]], radii: [0.012, 0.02, 0.001], seg: 4, color: C.cyan });
    return [p, crown];
  },

  /** Broken ring of lightning rods worn behind the head. Mount point at the origin, ring upright, facing -Z. */
  storm_mantle_halo() {
    const p = new Part('storm_mantle_halo');
    const up = { rot: [90, 0, 0], at: [0, 0.42, 0] };
    for (const [a0, a1] of [[-160, -98], [-92, -32], [-26, 26], [32, 92], [98, 160]]) p.ring({ ...up, R: 0.44, a0: a0 + 180, a1: a1 + 180, seg: 8, section: [[-0.022, -0.02], [0.022, -0.02], [0.03, 0.012], [-0.012, 0.02]], color: (f) => (f.side === 3 ? C.cyan : C.gun) });
    for (const a of [-125, -95, -62, -29, 0, 29, 62, 95, 125]) {
      const d = [Math.sin(a * DEG), Math.cos(a * DEG), 0], r = 0.6 + 0.2 * Math.cos(a * DEG) ** 2;
      const pt = (k) => [d[0] * k, 0.42 + d[1] * k, 0];
      p.tube({ points: [pt(0.41), pt(r - 0.1)], radii: [0.022, 0.011], seg: 5, color: '#8f7038' });
      p.tube({ points: [pt(r - 0.1), pt(r - 0.07), pt(r)], radii: [0.012, 0.024, 0.003], seg: 5, color: C.cyan });
    }
    p.tube({ points: [[0, -0.04, 0], [0, 0.0, 0.02]], radii: [0.06, 0.04], seg: 6, color: C.graphite });
    return [p];
  },

  /** Rift-Archon's floating ward: a cut prism held in black iron claws. Stands on the origin, 2.4 m. */
  prism_obelisk_shield() {
    const p = new Part('prism_obelisk_shield');
    p.lathe({ profile: [[0, 0.1], [0.3, 0.62], [0.36, 1.5], [0.2, 2.0], [0, 2.4]], seg: 6, color: (f) => { const h = [C.magenta, C.violet, C.cyan, shade(C.cyan, 0.4)][f.band] ?? C.violet; return f.side % 2 ? h : shade(h, 0.25); } });
    for (const a of [30, 150, 270]) {
      p.tube({ points: [polar(0.1, a, 0.0), polar(0.42, a, 0.5), polar(0.46, a, 1.2), polar(0.3, a, 1.72)], radii: [0.03, 0.07, 0.055, 0.012], color: C.graphite });
      p.box({ size: [0.1, 0.22, 0.05], bevel: 0.02, at: polar(0.49, a, 0.86), rot: [0, a, 0], color: C.magenta });
    }
    p.ring({ R: 0.43, section: [[-0.03, -0.04], [0.04, -0.02], [0.04, 0.02], [-0.03, 0.04]], seg: 12, at: [0, 0.56, 0], color: C.gun });
    return [p];
  },

  /** Breakable weakpoint plate: overlapping chitin scutes over a lit seam. Faces -Z, centred, 0.9 x 0.8 m. */
  glowing_armor_plate() {
    const p = new Part('glowing_armor_plate');
    p.extrude({ poly: [[-0.36, 0.2], [0.36, 0.2], [0.24, -0.28], [0, -0.4], [-0.24, -0.28]], depth: 0.07, bevel: 0.02, at: [0, 0, 0.03], color: C.magenta });
    [[0.27, 0.46, 0.22], [0.05, 0.4, 0.23], [-0.18, 0.3, 0.22]].forEach(([y, w, h], i) => {
      for (const s of [-1, 1]) p.extrude({ poly: [[s * 0.03, h * 0.5], [s * w, h * 0.62], [s * (w - 0.04), -h * 0.2], [s * w * 0.55, -h * 0.55], [s * 0.03, -h * 0.4]], depth: 0.1, bevel: 0.025, at: [0, y, -0.035 - i * 0.012], rot: [-8, s * 10, 0], color: (f) => (f.n[2] < -0.9 ? (i % 2 ? '#3b3145' : '#2b2434') : '#6a5a78') });
    });
    p.lathe({ rot: [-90, 0, 0], at: [0, 0.06, -0.06], profile: [[0.1, 0], [0.085, 0.05], [0, 0.1]], seg: 6, color: facets(C.magenta, 0.25) });
    return [p];
  },

  /** Growth for shoulders, backs and arenas: shards fanned from one root at the origin. */
  rift_crystal_cluster() {
    const p = new Part('rift_crystal_cluster');
    const shards = [[0, 0, 1.0, 0.12], [24, 40, 0.8, 0.1], [30, 160, 0.72, 0.09], [28, 280, 0.78, 0.095], [52, 90, 0.5, 0.075], [55, 215, 0.46, 0.07], [50, 335, 0.5, 0.07]];
    for (const [tilt, yaw, h, r] of shards) p.lathe({ rot: [tilt, yaw, 0], profile: [[r * 0.6, -0.04], [r, h * 0.4], [r * 0.8, h * 0.74], [0, h]], seg: 5, color: (f) => { const c = ['#4a2350', C.magenta, shade(C.magenta, 0.4)][Math.max(0, f.band)] ?? C.magenta; return f.side % 2 ? c : shade(c, 0.18); } });
    p.ico({ r: 0.17, detail: 1, scale: [1, 0.5, 1], color: facets('#2b2434', 0.12) });
    return [p];
  },
  // ---- the Rift-Archon's regalia. Worn upright, front +Z like the body, origin at the bone. ----
  /** Circlet with nine blades of gold and a rift shard floating in the middle. */
  storm_crown() {
    const gold = '#d2a24a', goldD = '#8f6a24', p = new Part('storm_crown');
    p.ring({ R: 0.112, section: [[-0.01, -0.022], [0.01, -0.014], [0.014, 0.016], [-0.006, 0.024]], seg: 18, color: (f) => (f.seg % 2 ? gold : shade(gold, -0.15)) });
    for (let i = 0; i < 9; i += 1) {
      const a = i * 40, h = [0.34, 0.24, 0.29, 0.19, 0.24, 0.24, 0.19, 0.29, 0.24][i];
      p.tube({ points: [polar(0.114, a, 0.0), polar(0.142, a, h * 0.45), polar(0.118, a, h)], radii: [0.02, 0.016, 0.001], seg: 4, color: (f) => (f.i % 2 ? gold : goldD) });
      p.ico({ r: 0.012, detail: 0, at: polar(0.128, a + 20, 0.0), color: C.violet });
    }
    p.lathe({ profile: [[0, 0.1], [0.036, 0.2], [0.026, 0.28], [0, 0.4]], seg: 6, color: facets(C.magenta, 0.3) });
    p.ico({ r: 0.026, detail: 0, at: [0, 0.03, 0.124], color: C.magenta });
    return [p];
  },

  /** Long torn robe that hides the legs: white panels over void cloth, gold hems. Hangs from the pelvis. */
  archon_robe() {
    const white = '#cfc8ba', gold = '#b98a35', voidc = '#2a1840', p = new Part('archon_robe');
    p.lathe({ scale: [1, 1, 0.82], seg: 20, profile: [[0.1, -1.36], [0.25, -1.1], [0.27, -0.75], [0.225, -0.35], [0.178, 0], [0.15, 0.14]], color: (f) => shade(voidc, f.side % 2 ? 0.08 : 0) });
    // ten overlapping panels, front one long and lit, each with a gold hem
    for (let i = 0; i < 10; i += 1) {
      const a = i * 36, long = i === 0 ? -1.42 : i % 2 ? -1.02 : -1.22, w = i === 0 ? 0.085 : 0.078;
      const row = (y, r, half) => [a - half, a + half].map((b) => { const q = polar(r, b, y); return [q[0], q[1], q[2] * 0.84]; });
      const rows = [[0.08, 0.17, 24], [-0.3, 0.238, 21], [-0.72, 0.292, 18], [long * 0.86, 0.315, 13], [long, 0.3, 1.2]].map(([y, r, half]) => row(y, r, half * (w / 0.078)));
      const inner = rows.map((r2) => r2.map((q) => [q[0] * 0.965, q[1], q[2] * 0.965]));
      const tris = [];
      for (let k = 0; k + 1 < rows.length; k += 1) {
        const loopA = [rows[k][0], rows[k][1], inner[k][1], inner[k][0]], loopB = [rows[k + 1][0], rows[k + 1][1], inner[k + 1][1], inner[k + 1][0]];
        for (let e = 0; e < 4; e += 1) { const n = (e + 1) % 4; tris.push([loopA[e], loopB[e], loopB[n]], [loopA[e], loopB[n], loopA[n]]); }
      }
      const cap = (r2, i2, turn) => { const q = [r2[0], r2[1], i2[1], i2[0]]; const t = [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]; tris.push(...(turn ? t.map((x) => [x[0], x[2], x[1]]) : t)); };
      cap(rows[0], inner[0], false); cap(rows.at(-1), inner.at(-1), true);
      p.solid(tris, (f) => (f.c[1] < long * 0.86 ? gold : i === 0 && f.c[1] < -0.3 && f.c[1] > -0.75 ? shade(white, 0.15) : i % 2 ? white : shade(white, -0.12)), {}, 'panel');
    }
    p.ring({ R: 0.172, scale: [1, 1, 0.86], section: [[-0.02, -0.03], [0.02, -0.026], [0.024, 0.026], [-0.02, 0.03]], seg: 20, at: [0, 0.07, 0], color: gold });
    p.lathe({ rot: [90, 0, 0], at: [0, 0.07, 0.155], seg: 8, profile: [[0.05, 0], [0.045, 0.02], [0.02, 0.026]], color: gold });
    p.lathe({ rot: [90, 0, 0], at: [0, 0.07, 0.178], seg: 6, profile: [[0.024, 0], [0, 0.02]], color: C.magenta });
    for (const y of [-0.2, -0.4, -0.6]) p.extrude({ poly: [[0, 0.06], [0.026, 0], [0, -0.06], [-0.026, 0]], depth: 0.016, at: [0, y, 0.2 + (-y) * 0.095], color: C.magenta });
    return [p];
  },

  /** High fan collar and tiered shoulder plates. Origin at spine_03. */
  archon_mantle() {
    const white = '#d8d1c4', gold = '#b98a35', voidc = '#2a1840', p = new Part('archon_mantle');
    p.ring({ R: 0.165, scale: [1.12, 1, 0.92], section: [[-0.06, 0.13], [0.04, 0.07], [0.045, 0.1], [-0.05, 0.165]], seg: 18, color: (f) => (f.side === 1 ? gold : white) });
    for (const a of [-115, -140, -165, 165, 140, 115]) { // fan behind the head
      const h = 0.62 - Math.abs(180 - Math.abs(a)) * 0.0042;
      p.extrude({ poly: [[-0.045, 0], [0.045, 0], [0.075, h * 0.62], [0, h], [-0.075, h * 0.62]], depth: 0.022, bevel: 0.006, rot: [-14, a, 0], at: polar(0.15, a, 0.1), color: (f) => (Math.abs(f.n[1]) > 0.35 ? gold : f.i % 2 ? voidc : shade(voidc, 0.08)) });
    }
    for (const s of [-1, 1]) {
      [[0.2, 0.165, 0.145, 10], [0.245, 0.125, 0.125, -8], [0.285, 0.075, 0.1, -26]].forEach(([x, y, r, tilt], k) => {
        p.lathe({ rot: [0, 0, -s * (28 - tilt)], at: [s * x, y, -0.01], scale: [1, 1, 0.9], seg: 10, profile: [[r, -0.03], [r * 1.04, -0.012], [r * 0.86, 0.035], [r * 0.4, 0.07], [0, 0.08]], color: (f) => (f.band < 1 ? gold : shade(white, k * -0.08 + (f.side % 2) * 0.05)) });
      });
      p.tube({ points: [[s * 0.2, 0.2, -0.01], [s * 0.29, 0.34, -0.03], [s * 0.3, 0.5, -0.05]], radii: [0.03, 0.022, 0.001], seg: 4, color: gold });
    }
    p.extrude({ poly: [[-0.11, 0.07], [0.11, 0.07], [0.055, -0.09], [0, -0.17], [-0.055, -0.09]], depth: 0.03, bevel: 0.008, at: [0, 0.02, 0.145], rot: [-10, 0, 0], color: (f) => (Math.abs(f.n[2]) > 0.8 ? white : gold) });
    p.lathe({ rot: [82, 0, 0], at: [0, 0.03, 0.158], seg: 6, profile: [[0.034, 0], [0.026, 0.016], [0, 0.03]], color: C.magenta });
    return [p];
  },

  /** Open bell sleeve. +Y runs towards the shoulder. */
  archon_sleeve() {
    const white = '#cfc8ba', gold = '#b98a35', p = new Part('archon_sleeve');
    p.lathe({ seg: 12, scale: [1, 1, 0.8], profile: [[0.02, -0.12], [0.13, -0.2], [0.14, -0.185], [0.095, -0.02], [0.062, 0.13], [0.05, 0.14]], color: (f) => (f.band === 1 ? gold : f.band <= 0 ? '#2a1840' : shade(white, (f.side % 2) * -0.1)) });
    return [p];
  },
};

const argv = process.argv.slice(2);
const only = [];
for (let i = 0; i < argv.length; i += 1) {
  if (argv[i] === '--only' && PROPS[argv[i + 1]]) only.push(argv[++i]);
  else if (argv[i] !== '--all') {
    console.error(`usage: build_custom_props.mjs --all | --only <name>\nnames: ${Object.keys(PROPS).join(' ')}`);
    process.exit(2);
  }
}
if (!only.length && !argv.includes('--all')) {
  console.error(`pass --all or --only <name>; names: ${Object.keys(PROPS).join(' ')}`);
  process.exit(2);
}

let failed = 0;
for (const name of only.length ? only : Object.keys(PROPS)) {
  try {
    const parts = PROPS[name]();
    const dir = SHARED.has(name) ? path.join(ASSETS, 'models', 'shared_attachments', name) : path.join(OUT, name);
    fs.mkdirSync(dir, { recursive: true });
    const raw = path.join(dir, `${name}_raw.glb`);
    writeProp(raw, name, parts);
    const tris = parts.reduce((n, p) => n + p.tris.length, 0);
    const b = bounds(parts);
    for (const i of [1, 2]) fs.rmSync(path.join(dir, `${name}_lod${i}.glb`), { force: true });
    if (tris > 1200) {
      const lod = spawnSync(process.execPath, [path.join(HERE, 'lod.mjs'), '--in', raw, '--out-dir', dir, '--id', name], { encoding: 'utf8' });
      if (lod.status !== 0) throw new Error(`lod.mjs failed:\n${lod.stdout}${lod.stderr}`);
      // LOD0 is the untouched full-detail mesh: gltfpack would strip TANGENT and gain nothing at -si 1.0
      fs.copyFileSync(raw, path.join(dir, `${name}_lod0.glb`));
    } else {
      fs.copyFileSync(raw, path.join(dir, `${name}_lod0.glb`));
    }
    const f = (a) => a.map((x) => x.toFixed(2)).join(',');
    console.log(`${name.padEnd(24)} tris=${String(tris).padStart(5)} size=${f(b.size)} min=${f(b.min)} nodes=${parts.map((p) => p.name).slice(1).join(',') || '-'}`);
  } catch (err) {
    failed += 1;
    console.error(`${name}: ${err.stack}`);
  }
}
process.exit(failed ? 1 : 0);
