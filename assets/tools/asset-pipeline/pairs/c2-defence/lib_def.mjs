// lib_def.mjs — shared helpers for the Pair C "Faith & defence" Wave 1 builders
// (watchtower, wall segments, gate, barricades). Built on lib_c2.mjs (copy of gate/lib_gate.mjs)
// and lib_kit.mjs (copy of gate/lib_megakit.mjs: read-only Medieval Village MegaKit loader).
//
// Qwen: palette + shape helpers live here. Keep function signatures; edit colours/shapes freely.
import fs from 'node:fs';
import path from 'node:path';
import {
  GATE_MODELS, GODOT_MODELS, LOD, writeColourGlb, readGlb, gltfpack, meshBounds, ColourMesh,
  addBox, addBeam, addSpike, addBlob, addCrystal, addTube, addPoly, addMesh,
  hex, mixc, scalec, srgb8, clampc, hash3, rng, eulerBasis, applyBasis, transpose, vadd, vsub, vmul, vlen, vnorm, vcross, vdot, vlerp, DEG,
} from './lib_c2.mjs';
import { addKit, kitTris, placement } from './lib_kit.mjs';

export {
  LOD, writeColourGlb, readGlb, gltfpack, meshBounds, ColourMesh, addBox, addBeam, addSpike, addBlob,
  addCrystal, addTube, addPoly, addMesh, hex, mixc, scalec, srgb8, clampc, hash3, rng, eulerBasis, applyBasis, transpose,
  vadd, vsub, vmul, vlen, vnorm, vcross, vdot, vlerp, DEG, addKit, kitTris, placement, path, fs,
};

// ── STYLE / PALETTE (sRGB hex → linear). Matches house_01 so the defence kit shares one family. ──
export const P = {
  timber: hex('#5b3f27'), timberDark: hex('#3a2918'), timberLight: hex('#7a5a37'), timberGrey: hex('#615a4e'), timberPale: hex('#94764c'),
  char: hex('#201a16'), charMid: hex('#382b21'), soot: hex('#14110e'), ash: hex('#383532'),
  cutWood: hex('#b8935c'), plankPale: hex('#96764c'),
  stone: [hex('#888175'), hex('#706b60'), hex('#989083'), hex('#797367'), hex('#59554c')],
  stoneMoss: hex('#546047'), stoneDark: hex('#423e37'), stoneLight: hex('#9b9486'), mortar: hex('#26221d'), step: hex('#847d71'),
  roofTile: hex('#6c3e2d'), roofTileDark: hex('#3e241c'), roofTileGrey: hex('#5b544d'), moss: hex('#4c5934'), mossLight: hex('#62703d'),
  iron: hex('#292b31'), ironLight: hex('#575b63'), ironRust: hex('#7a4a2e'),
  glass: hex('#22344a'), glassGlow: hex('#f0b24a'),
  clay: hex('#a5673f'), clayLight: hex('#c28252'), clayDark: hex('#7a4a2c'),
  cloth: hex('#8f3a32'), clothDark: hex('#5f2620'), clothBlue: hex('#3f5e86'), clothGold: hex('#c9a24a'), clothCream: hex('#d8ccb0'),
  plasterDirty: hex('#c9bb9e'), straw: hex('#c2a05a'), rope: hex('#a08a62'), water: hex('#2c3f4a'),
  ember: hex('#c9522a'),
};

// ── far-LOD switch + section stats ───────────────────────────────────────────────────────────
export let LOD1 = false;
export function setLod1(v) { LOD1 = v; LOD.simple = v; }
export const STATS = { list: [] };
export const mark = (mesh, label) => { STATS.list.push([label, mesh.tris.length]); };

// ── small helpers ────────────────────────────────────────────────────────────────────────────
export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const pick = (arr, r) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];
export const vary = (c, rnd, amt = 0.12) => scalec(c, 1 - amt + rnd() * amt * 2);

/** Faceted lathe around the Y axis at (x, y, z). profile = [[radius, y], …]. */
export function addLathe(mesh, { x = 0, y = 0, z = 0, profile, sides = 10, phase = 0, colFn, capTop = true, capBottom = true }) {
  if (LOD.simple) sides = Math.min(6, sides);
  const ring = (r, py) => Array.from({ length: sides }, (_, i) => { const a = phase + (i / sides) * Math.PI * 2; return [x + r * Math.sin(a), y + py, z + r * Math.cos(a)]; });
  const rings = profile.map(([r, py]) => ring(r, py));
  for (let b = 0; b + 1 < profile.length; b += 1) for (let i = 0; i < sides; i += 1) {
    const j = (i + 1) % sides;
    mesh.quad(rings[b][i], rings[b][j], rings[b + 1][j], rings[b + 1][i], colFn ? colFn(b, i) : P.timber);
  }
  for (let i = 1; i + 1 < sides; i += 1) {
    if (capBottom && profile[0][0] > 1e-6) mesh.tri([x, y + profile[0][1], z], rings[0][i + 1], rings[0][i], colFn ? colFn(-1, i) : P.timberDark);
    if (capTop && profile.at(-1)[0] > 1e-6) mesh.tri([x, y + profile.at(-1)[1], z], rings.at(-1)[i], rings.at(-1)[i + 1], colFn ? colFn(profile.length, i) : P.timberLight);
  }
}

/** Octahedron "diamond" (flowers, rivets, emblem studs). */
export function addDiamond(mesh, c, r, col) {
  if (LOD1) return;
  const [x, y, z] = c;
  const pts = [[x + r, y, z], [x - r, y, z], [x, y + r * 1.2, z], [x, y - r * 1.2, z], [x, y, z + r], [x, y, z - r]];
  const faces = [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [4, 3, 0], [1, 3, 4], [5, 3, 1], [0, 3, 5]];
  for (const [a, b, cc] of faces) mesh.tri(pts[a], pts[b], pts[cc], col);
}

/** One bevelled stone block. */
export function addStone(mesh, rnd, { center, size, color = null, bevel = 0.026, rotY = 0, darken = 0, tiltX = 0, tiltZ = 0 }) {
  let base = color;
  if (!base) {
    const r = rnd();
    if (darken > 0.5) base = r < 0.6 ? P.stoneDark : P.charMid;
    else if (r < 0.06 + darken * 0.14) base = mixc(P.stoneMoss, P.stoneDark, 0.4);
    else if (r < 0.10 + darken * 0.16) base = P.stoneDark;
    else base = pick(P.stone, rnd());
  }
  base = darken > 0 ? mixc(base, P.char, clamp01(darken) * 0.75) : base;
  const c = vary(base, rnd, 0.14);
  // 3-tone block: worn lighter top, mid sides, shadowed underside + bevel highlight
  const tone = ({ axis, s: sg }) => (axis === 1 ? scalec(c, sg > 0 ? 1.12 : 0.68) : c);
  addBox(mesh, { center, size, bevel, color: tone, edgeColor: scalec(c, 1.2), basis: eulerBasis([tiltX, rotY, tiltZ]) });
}

/**
 * Stone ring / block wall around a rectangle. sides: [{ name, axis:'x'|'z', len, fixed, out }] where
 * `fixed` is the wall plane coordinate (z for axis x, x for axis z) and `out` = ±1 outward sign.
 * `y0` start height, `courses`, `courseH`, `blockMin/Max`, `depth`, `protrude`, optional `skip(side, along, course)`.
 */
export function addStoneRing(mesh, rnd, { sides, y0 = 0, courses = 2, courseH = 0.24, depth = 0.25, protrude = 0.04, blockMin = 0.48, blockMax = 0.82, inset = 0.0, darken = 0, skip = null, wrap = 0.16, color = null, coreH = null, gap = 0.03, mossy = 0.1 }) {
  let count = 0;
  for (const s of sides) {
    const half = s.len / 2;
    const off0 = s.offset ?? 0;
    const a0 = -half - wrap, a1 = half + wrap;
    const cH = coreH ?? courseH * courses;
    // mortar core (dark, sits just behind the block faces so widened joints read as shadow lines)
    if (!skip || !skip(s.name, 0, -1)) {
      const core = s.axis === 'x' ? { center: [off0, y0 + cH / 2, s.fixed + s.out * -0.03], size: [a1 - a0, cH, 0.10] } : { center: [s.fixed + s.out * -0.03, y0 + cH / 2, off0], size: [0.10, cH, a1 - a0] };
      addBox(mesh, { ...core, bevel: 0, color: scalec(P.mortar, 1 - darken * 0.4) });
    }
    for (let course = 0; course < courses; course += 1) {
      const y = y0 + courseH * (course + 0.5);
      let pos = a0;
      while (pos < a1 - 0.02) {
        let w = blockMin + rnd() * (blockMax - blockMin);
        if (a1 - (pos + w) < blockMin * 0.6) w = a1 - pos;
        const centreAlong = pos + w / 2;
        pos += w + gap * (0.75 + rnd() * 0.6);
        if (skip && skip(s.name, centreAlong, course)) continue;
        const d = depth * (0.9 + rnd() * 0.2);
        // recessed/protruding blocks + occasional chipped short block
        const recessed = rnd() < 0.16;
        const outOff = protrude + (recessed ? -0.028 : (rnd() < 0.28 ? 0.035 : 0)) + rnd() * 0.025;
        const size = s.axis === 'x' ? [w - 0.012, courseH * (0.88 + rnd() * 0.1), d] : [d, courseH * (0.88 + rnd() * 0.1), w - 0.012];
        const off = s.fixed + s.out * (inset + outOff);
        const center = s.axis === 'x' ? [off0 + centreAlong, y + (rnd() - 0.5) * 0.014, off] : [off, y + (rnd() - 0.5) * 0.014, off0 + centreAlong];
        // palette pick: weathered drift per block — moss, dark, pale, mid + occasional soot/lichen
        let bc = color;
        if (!bc) {
          const hv = hash3(centreAlong * 1.63 + s.name.length * 3.1, y * 1.47 + (s.out > 0 ? 0.7 : 2.3), s.fixed * 0.9);
          const hv2 = hash3(centreAlong * 2.7, y * 2.9, 5.3);
          if (hv < mossy * (0.6 + 0.8 * (1 - course / Math.max(1, courses)))) bc = mixc(P.stoneMoss, P.stone[1], 0.35 + 0.3 * hv2);
          else if (hv < mossy + 0.15) bc = mixc(P.stoneDark, P.stone[4], 0.45);
          else if (hv < mossy + 0.34) bc = mixc(P.stone[2], P.stone[0], 0.4 + 0.4 * hv2);
          else if (hv > 0.9) bc = mixc(P.stone[3], P.soot, 0.28);
          else bc = pick(P.stone, hv2);
          if (course === 0) bc = mixc(bc, P.stone[4], 0.3);
        }
        addStone(mesh, rnd, { center, size, rotY: (rnd() - 0.5) * 3.2, darken, tiltX: (rnd() - 0.5) * 2.2, tiltZ: (rnd() - 0.5) * 1.6, color: bc });
        count += 1;
      }
    }
  }
  return count;
}

// ── kit colour grading (same family as gate house_01) ────────────────────────────────────────
export function kitColor(scorch = null, { aoHeight = 1.2, bright = 1.0, tint = null } = {}) {
  return (col, mat, c) => {
    let out = col;
    if (mat === 'MI_RoundTiles') {
      // weathered red-brown / grey roof tiles: ignore the pack's orange + pale top hue, grade per tile
      const tile = hash3(Math.floor(c[0] * 3.2 + 0.4), Math.floor(c[2] * 3.2 + 0.7), 7.7);
      const row = hash3(Math.floor((c[1] + Math.abs(c[0]) * 1.19) * 2.8), 3.3, 1.9);
      const n = hash3(c[0] * 1.7 + 1.1, c[1] * 1.7, c[2] * 1.7);
      let base = mixc(P.roofTileDark, P.roofTile, 0.3 + 0.62 * tile);
      base = mixc(base, P.roofTileGrey, 0.14 + 0.32 * row + 0.18 * n);
      base = scalec(base, 0.84 + 0.28 * n);
      if (tile > 0.88) base = mixc(base, P.roofTileDark, 0.5);
      if (hash3(Math.floor(c[0] * 1.4 + 2), 1.9, Math.floor(c[2] * 1.4 - 1)) > 0.86) base = mixc(base, P.moss, 0.4);
      out = base;
    } else if (mat === 'MI_Plaster') {
      const n = hash3(c[0] * 1.3 + 4, c[1] * 1.3, c[2] * 1.3);
      const st = hash3(Math.floor(c[0] * 2.4), 5.5, Math.floor(c[2] * 2.4 + 1.1));
      out = scalec(mixc(out, P.plasterDirty, 0.26), 0.86 + n * 0.2);
      if (st > 0.76) out = mixc(out, P.stoneDark, 0.14 + 0.18 * (st - 0.76));
      if (c[1] < 0.85) out = mixc(out, P.stoneMoss, 0.12);
    } else if (mat === 'MI_WindowGlass') {
      out = P.glass;
    } else if (mat === 'MI_WoodTrim' || mat === 'MI_WoodTrim_Wear') {
      const g = hash3(Math.floor(c[0] * 5.1), Math.floor(c[1] * 5.1), Math.floor(c[2] * 5.1));
      out = scalec(mixc(out, P.timber, 0.28), (mat === 'MI_WoodTrim' ? 0.86 : 0.82) * (0.88 + g * 0.26));
    } else if (mat === 'MI_UnevenBrick' || mat === 'MI_Brick') {
      const b = hash3(Math.floor(c[0] * 4.2), Math.floor(c[1] * 4.2), Math.floor(c[2] * 4.2));
      out = scalec(mixc(out, P.stoneDark, 0.2), 0.8 + b * 0.32);
    } else if (mat === 'MI_RockTrim') {
      // upper stone spire cap: weathered grey-brown shingle stone instead of pale raw rock
      const n = hash3(Math.floor(c[0] * 3.1), Math.floor(c[1] * 3.1), Math.floor(c[2] * 3.1));
      const rr = hash3(Math.floor(c[1] * 2.3 + 0.4), Math.floor(c[0] * 2.1), Math.floor(c[2] * 2.1));
      out = mixc(scalec(mixc(P.roofTileDark, P.roofTileGrey, 0.42 + 0.42 * rr), 0.88 + 0.24 * n), P.stone[1], 0.22);
    } else if (mat === 'MI_MetalOrnaments') {
      // weathered lead/iron roof cap: dark grey-brown, variable per tile
      const n = hash3(Math.floor(c[0] * 3.4), Math.floor(c[1] * 3.4), Math.floor(c[2] * 3.4));
      out = mixc(scalec(mixc(P.iron, P.roofTileDark, 0.42), 0.82 + 0.3 * n), P.ironRust, n > 0.78 ? 0.35 : 0.06);
    }
    const ao = 0.74 + 0.26 * smooth(0.0, aoHeight, c[1]);
    out = scalec(out, ao * bright * (0.95 + 0.09 * hash3(c[0] * 2.1, c[1] * 2.3, c[2] * 2.7)));
    if (tint) out = mixc(out, tint, 0.25);
    if (scorch) out = scorch(out, mat, c);
    return clampc(out);
  };
}
export const scorchAt = (point, radius, strength = 1) => (col, _mat, c) => {
  if (!point) return col;
  const d = vlen(vsub(c, point));
  const k = (1 - smooth(radius * 0.25, radius, d)) * strength;
  if (k <= 0) return col;
  return mixc(col, mixc(P.char, P.soot, hash3(c[0] * 5, c[1] * 5, c[2] * 5)), k * 0.92);
};

// ── reusable custom geometry ────────────────────────────────────────────────────────────────
/** Ladder between two points (foot on ground, top against wall). */
export function addLadder(mesh, { foot, top, width = 0.56, spacing = 0.32, color = P.timber, field = 1.0, tMin = 0.04, tMax = 0.96, broken = false }) {
  const d = vsub(top, foot);
  const len = vlen(d);
  const ez = vmul(d, 1 / len);
  let perp = vcross(ez, [0, 1, 0]);
  if (vlen(perp) < 1e-4) perp = [1, 0, 0];
  perp = vnorm(perp);
  const c = vary(color, rng(7), 0.05);
  const t1 = broken ? 0.55 : tMax;
  const pAt = (t, side) => vadd(vadd(foot, vmul(d, t)), vmul(perp, side * width / 2));
  for (const side of [-1, 1]) {
    if (broken && side > 0) addBeam(mesh, { from: pAt(tMin, side), to: pAt(t1, side), width: 0.065, height: 0.10, bevel: 0.014, color: scalec(c, 0.92) });
    else addBeam(mesh, { from: pAt(tMin, side), to: pAt(tMax, side), width: 0.065, height: 0.10, bevel: 0.014, color: vary(c, rng(side + 3), 0.05) });
  }
  const step = spacing / len;
  const rungs = LOD1 ? [0.25, 0.7] : Array.from({ length: Math.floor((t1 - 0.08) / step) }, (_, i) => 0.08 + i * step);
  for (const t of rungs) {
    const r = pAt(t, -width / 2 - 0.04);
    const q = pAt(t, width / 2 + 0.04);
    addBeam(mesh, { from: r, to: q, width: LOD1 ? 0.07 : 0.052, height: LOD1 ? 0.07 : 0.06, bevel: 0.012, color: vary(scalec(c, 1.08), rng(Math.round(t * 1000)), 0.07), up: [0, 0, 1] });
  }
  void field;
}

/** Horizontal banner hanging from a pole. Facing = local +Z after rotY. */
export function addBanner(mesh, { x = 0, y = 0, z = 0, rotY = 0, w = 0.86, h = 2.2, col = P.cloth, trim = P.clothGold, dark = P.clothDark, tatter = 0, emblem = true, pole = true, clothOnly = false }) {
  const M = eulerBasis([0, rotY, 0]);
  const ex = M[0], ey = [0, 1, 0], ez = M[2];
  const at = (lx, ly, lz) => [x + ex[0] * lx + ex[1] * ly + ex[2] * lz, y + ly, z + ez[0] * lx + ez[1] * ly + ez[2] * lz];
  const rnd = rng(41 + Math.round(x * 13 + z * 7));
  if (pole && !clothOnly) {
    const pc = P.timberDark;
    addBeam(mesh, { from: at(-w / 2 - 0.16, 0.04, 0.05), to: at(w / 2 + 0.16, 0.04, 0.05), width: 0.075, height: 0.075, bevel: 0.016, color: pc, up: ez });
    if (!LOD1) {
      for (const sx of [-1, 1]) {
        const tip = at(sx * (w / 2 + 0.16), 0.04, 0.05);
        addSpike(mesh, { at: tip, dir: vmul(ex, sx), len: 0.13, r: 0.055, sides: 6, color: P.iron, tipColor: P.ironLight });
        // bracket back to the wall
        addBeam(mesh, { from: at(sx * (w / 2 - 0.05), 0.04, 0.05), to: at(sx * (w / 2 - 0.05), 0.16, -0.22), width: 0.06, height: 0.07, bevel: 0.012, color: pc, up: ez });
        addBeam(mesh, { from: at(sx * (w / 2 - 0.05), 0.04, 0.05), to: at(sx * (w / 2 - 0.05), -0.28, 0.02), width: 0.05, height: 0.06, bevel: 0.012, color: pc, up: ez });
      }
    }
  }
  if (LOD1) {
    // two-sided flat quad
    const a = at(-w / 2, -0.02, 0.03), b = at(w / 2, -0.02, 0.03), c = at(w / 2, -h, 0.03), d = at(-w / 2, -h, 0.03);
    mesh.quad(d, c, b, a, col); mesh.quad(a, b, c, d, scalec(col, 0.8));
    return;
  }
  const cols = 5;
  const sw = w / cols;
  for (let i = 0; i < cols; i += 1) {
    const x0 = -w / 2 + i * sw, x1 = x0 + sw;
    const wave0 = Math.sin((i / cols) * Math.PI * 2) * 0.045;
    const wave1 = Math.sin(((i + 1) / cols) * Math.PI * 2) * 0.045;
    let b0 = h, b1 = h;
    if (tatter > 0) { b0 -= rnd() * tatter * 0.9; b1 -= rnd() * tatter * 0.9; }
    else if (i === 2) { b0 += 0.26; b1 += 0.26; } // swallowtail notch in the middle
    const shade = scalec(col, 0.9 + 0.12 * Math.sin((i + 0.5) / cols * Math.PI));
    const zf = 0.055, zb = 0.02;
    const a = at(x0, -0.02, zf + wave0), b = at(x1, -0.02, zf + wave1);
    const c = at(x1, -b1, zf + wave1 * 0.6), d = at(x0, -b0, zf + wave0 * 0.6);
    // front (+ez)
    mesh.quad(d, c, b, a, shade);
    // back side slightly darker (cloth has thickness)
    const a2 = at(x0, -0.02, zb + wave0), b2 = at(x1, -0.02, zb + wave1), c2 = at(x1, -b1, zb + wave1 * 0.6), d2 = at(x0, -b0, zb + wave0 * 0.6);
    mesh.quad(a2, b2, c2, d2, scalec(shade, 0.72));
    // bottom/edges: side stitch strip (slightly lighter) along the tail
    if (i === 0 || i === cols - 1) {
      const sx = i === 0 ? 0 : sw;
      const e0 = i === 0 ? at(x0, -0.02, zf + wave0) : at(x1, -0.02, zf + wave1);
      const e1 = i === 0 ? at(x0, -b0, zf + wave0 * 0.6) : at(x1, -b1, zf + wave1 * 0.6);
      const o = i === 0 ? -0.045 : 0.045;
      mesh.quad(e1, vadd(e1, vmul(ex, o)), vadd(e0, vmul(ex, o)), e0, scalec(trim, 0.85));
    }
    // horizontal trim bands (top + lower stripe)
    for (const [by, bh] of [[-0.10, 0.09], [-(h * 0.72), 0.07]]) {
      const q0 = at(x0, by, zf + wave0 + 0.006), q1 = at(x1, by, zf + wave1 + 0.006);
      const q2 = at(x1, by - bh, zf + wave1 + 0.006), q3 = at(x0, by - bh, zf + wave0 + 0.006);
      mesh.quad(q3, q2, q1, q0, vary(trim, rnd, 0.06));
    }
    // bottom hem
    const h0 = at(x0, -b0, zf + wave0 * 0.6 + 0.006), h1 = at(x1, -b1, zf + wave1 * 0.6 + 0.006);
    mesh.quad(vadd(h1, [0, 0.055, 0]), vadd(h1, [0, 0, 0]), vadd(h0, [0, 0, 0]), vadd(h0, [0, 0.055, 0]), scalec(trim, 0.8));
  }
  if (emblem) {
    const c = at(0, -(h * 0.36), 0.11);
    const r = Math.min(0.24, w * 0.26);
    // gold diamond + inner dark diamond
    const pts = [[r, 0], [0, r * 1.35], [-r, 0], [0, -r * 1.35]];
    for (let i = 0; i < 4; i += 1) {
      const p0 = pts[i], p1 = pts[(i + 1) % 4];
      const q = [0.62, 0.62];
      const a = vadd(c, vadd(vmul(ex, p0[0]), vmul(ey, p0[1])));
      const b = vadd(c, vadd(vmul(ex, p1[0]), vmul(ey, p1[1])));
      const a2 = vadd(c, vadd(vmul(ex, p0[0] * q[0]), vmul(ey, p0[1] * q[1])));
      const b2 = vadd(c, vadd(vmul(ex, p1[0] * q[0]), vmul(ey, p1[1] * q[1])));
      addPoly(mesh, [a, b, b2, a2], vary(trim, rnd, 0.05), ez);
    }
    addPoly(mesh, [vadd(c, vadd(vmul(ex, r * 0.62), vmul(ey, 0))), vadd(c, vadd(vmul(ex, 0), vmul(ey, r * 1.35 * 0.62))), vadd(c, vadd(vmul(ex, -r * 0.62), vmul(ey, 0))), vadd(c, vadd(vmul(ex, 0), vmul(ey, -r * 1.35 * 0.62)))], dark, ez);
  }
}

/** Wall lantern on a bracket; `facing` = outward unit axis (e.g. [0,0,1]). */
export function addLantern(mesh, x, y, z, facing = [0, 0, 1], { scale = 1 } = {}) {
  if (LOD1) return;
  const f = vnorm(facing);
  const px = -f[2], pz = f[0]; // perpendicular horizontal
  const at = (d, up) => [x + f[0] * d, y + up, z + f[2] * d];
  const s = scale;
  addBeam(mesh, { from: at(0, 0.26 * s), to: at(0.42 * s, 0.26 * s), width: 0.045 * s, height: 0.045 * s, bevel: 0.01, color: P.iron });
  addBeam(mesh, { from: at(0.05 * s, -0.02 * s), to: at(0.34 * s, 0.25 * s), width: 0.035 * s, height: 0.035 * s, bevel: 0.008, color: P.iron });
  const c = at(0.36 * s, -0.05 * s);
  addBox(mesh, { center: c, size: [0.14 * s, 0.22 * s, 0.14 * s], bevel: 0.015, color: P.glassGlow, edgeColor: hex('#ffd98a') });
  addBox(mesh, { center: [c[0], c[1] + 0.135 * s, c[2]], size: [0.20 * s, 0.05 * s, 0.20 * s], bevel: 0.014, color: P.iron });
  addBox(mesh, { center: [c[0], c[1] - 0.14 * s, c[2]], size: [0.18 * s, 0.045 * s, 0.18 * s], bevel: 0.012, color: P.iron });
  addSpike(mesh, { at: [c[0], c[1] + 0.155 * s, c[2]], dir: [0, 1, 0], len: 0.10 * s, r: 0.115 * s, sides: 4, color: P.iron, phase: Math.PI / 4 });
  void px; void pz;
}

/** Round shield hung on a wall (plane normal = local +Z after rotY). */
export function addShield(mesh, { x, y, z, rotY = 0, r = 0.42, col = P.clothBlue, boss = true, rim = P.iron }) {
  if (LOD1) return;
  const M = eulerBasis([0, rotY, 0]);
  const ex = M[0], ey = [0, 1, 0], ez = M[2];
  const at = (lx, ly, lz) => [x + ex[0] * lx + ex[2] * lz, y + ly, z + ez[0] * lx + ez[2] * lz];
  const n = 8, pts = [];
  for (let i = 0; i < n; i += 1) { const a = (i / n) * Math.PI * 2; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
  const centre = at(0, 0, 0.07 * r + 0.03);
  for (let i = 0; i < n; i += 1) {
    const a = at(pts[i][0], pts[i][1], 0.02), b = at(pts[(i + 1) % n][0], pts[(i + 1) % n][1], 0.02);
    addPoly(mesh, [centre, a, b], vary(col, rng(i * 7 + Math.round(x * 31)), 0.1), ez);
    // rim thickness
    const a2 = at(pts[i][0] * 1.08, pts[i][1] * 1.08, 0); const b2 = at(pts[(i + 1) % n][0] * 1.08, pts[(i + 1) % n][1] * 1.08, 0);
    addPoly(mesh, [a, b, b2, a2], P.iron, ez);
  }
  // backing disc (dark) so the rim has a body
  addPoly(mesh, pts.map((p) => at(p[0] * 1.08, p[1] * 1.08, -0.02)).reverse(), scalec(P.timberDark, 0.8), vmul(ez, -1));
  if (boss) {
    const bc = at(0, 0, 0.11 * r + 0.03);
    addBlob(mesh, { center: bc, radii: [r * 0.26, r * 0.26, r * 0.16], seg: 6, rings: 3, color: P.ironLight, colorFn: (p, nn) => scalec(P.ironLight, 0.75 + 0.35 * clamp01(vdot(nn, ez))) });
  }
}

/** Barrel standing at (x, z). */
export function addBarrel(mesh, rnd, x, z, { r = 0.30, h = 0.74, rot = 0, y = 0 } = {}) {
  if (LOD1) { addBox(mesh, { center: [x, y + h / 2, z], size: [r * 1.9, h, r * 1.9], bevel: 0, color: vary(P.timber, rnd, 0.06), basis: eulerBasis([0, rot, 0]) }); return; }
  const stave = [0.86, 1.0, 1.06, 1.0, 0.88];
  const ys = [0, 0.16, 0.37, 0.58, 0.74].map((v) => v * (h / 0.74));
  const base = vary(P.timber, rnd, 0.06);
  addLathe(mesh, {
    x, y, z, sides: 10, phase: rot,
    profile: stave.map((k, i) => [r * k, ys[i]]),
    colFn: (band, i) => (band < 0 ? scalec(base, 0.5) : band === 4 ? vary(base, rnd, 0.08) : vary(i % 2 ? base : scalec(base, 0.88), rnd, 0.07)),
  });
  for (const [hy, hr] of [[0.17, r * 1.01], [0.56, r * 1.03]]) addLathe(mesh, { x, y: y + hy * (h / 0.74), z, sides: 10, phase: rot, profile: [[hr + 0.012, 0], [hr + 0.012, 0.045]], colFn: (b, i) => (i % 2 ? P.iron : P.ironLight), capTop: false, capBottom: false });
  addLathe(mesh, { x, y: y + h - 0.02, z, sides: 10, phase: rot, profile: [[r * 0.86, 0.0], [r * 0.86, 0.025]], colFn: () => scalec(P.timberLight, 0.9), capTop: true, capBottom: false });
}

/** Wooden crate (bevelled box + iron-bound edges + battens). */
export function addCrate(mesh, rnd, x, y, z, { s = 0.7, rotY = 0, col = null, h = null, lodBox = true } = {}) {
  const c = vary(col ?? P.timberLight, rnd, 0.08);
  const H = h ?? s;
  const basis = eulerBasis([0, rotY, 0]);
  if (LOD1) { if (lodBox) addBox(mesh, { center: [x, y + H / 2, z], size: [s, H, s], bevel: 0, color: c, basis }); return; }
  addBox(mesh, { center: [x, y + H / 2, z], size: [s, H, s], bevel: 0.035, color: c, edgeColor: scalec(c, 1.2), basis });
  // diagonal-ish cross battens on the two side faces + dark corner strips
  const ex = basis[0], ez = basis[2];
  const at = (lx, ly, lz) => [x + ex[0] * lx + ez[0] * lz, y + H / 2 + ly, z + ex[2] * lx + ez[2] * lz];
  for (const sx of [-1, 1]) {
    addBeam(mesh, { from: at(sx * (s / 2 + 0.02), -H * 0.36, -s * 0.4), to: at(sx * (s / 2 + 0.02), H * 0.36, s * 0.4), width: 0.06, height: 0.075, bevel: 0.012, color: scalec(c, 0.78), up: ex });
    addBox(mesh, { center: at(sx * (s / 2 + 0.018), 0, 0), size: [0.035, 0.05, s * 0.96], bevel: 0.008, color: P.iron, basis });
  }
  for (const sz of [-1, 1]) addBox(mesh, { center: at(0, H * 0.43, sz * (s / 2 + 0.018)), size: [s * 0.96, 0.06, 0.035], bevel: 0.008, color: scalec(c, 0.72), basis });
}

/** Squashed sack / sandbag blob. */
export function addSack(mesh, rnd, x, y, z, { s = 0.42, col = P.straw, rot = [0, 0, 0] } = {}) {
  const c = vary(col, rnd, 0.1);
  addBlob(mesh, { center: [x, y + s * 0.34, z], radii: [s * (0.95 + rnd() * 0.15), s * 0.45, s * (0.62 + rnd() * 0.12)], seg: LOD1 ? 5 : 7, rings: 4, color: c, rot, colorFn: (p, n) => scalec(c, 0.82 + 0.28 * clamp01(n[1] * 0.5 + 0.5)), jitter: () => 0.85 + rnd() * 0.25 });
}

/** Rubble field: bevelled stones / rocks / broken tiles. */
export function addRubblePile(mesh, rnd, { cx, cz, rx, rz, count, yMax = 0.9, big = 0.36, small = 0.12, darken = 0.3, tiles = 0, yBase = 0, chips = 0 }) {
  if (LOD1) { count = Math.ceil(count * 0.45); tiles = Math.ceil(tiles * 0.45); chips = 0; }
  for (let i = 0; i < count; i += 1) {
    const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd());
    const x = cx + Math.cos(a) * rx * rr, z = cz + Math.sin(a) * rz * rr;
    const mound = Math.max(0.0, 1 - rr) * yMax;
    const s = small + rnd() * (big - small) * (0.55 + 0.45 * (1 - rr));
    const y = yBase + mound * 0.55 + s * 0.35;
    if (rnd() < 0.62) addStone(mesh, rnd, { center: [x, y, z], size: [s * (0.8 + rnd() * 0.5), s * (0.55 + rnd() * 0.35), s * (0.7 + rnd() * 0.5)], rotY: rnd() * 180, tiltX: (rnd() - 0.5) * 30, tiltZ: (rnd() - 0.5) * 30, darken });
    else {
      const c = mixc(vary(rnd() < 0.5 ? P.stone[0] : P.stone[2], rnd, 0.1), P.char, darken * 0.6);
      addBlob(mesh, { center: [x, y, z], radii: [s * 0.62, s * 0.4, s * 0.55], seg: 7, rings: 4, rot: [rnd() * 40, rnd() * 180, rnd() * 40], color: c, colorFn: (p, n) => scalec(c, 0.8 + 0.3 * clamp01(n[1] * 0.5 + 0.5)), jitter: () => 0.82 + rnd() * 0.34 });
    }
  }
  for (let i = 0; i < tiles; i += 1) {
    const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd());
    const x = cx + Math.cos(a) * rx * 1.15 * rr, z = cz + Math.sin(a) * rz * 1.15 * rr;
    const pickC = rnd();
    const c = vary(pickC < 0.42 ? P.roofTileDark : pickC < 0.75 ? P.roofTileGrey : P.roofTile, rnd, 0.14);
    addBox(mesh, { center: [x, yBase + 0.05 + rnd() * 0.08, z], size: [0.2 + rnd() * 0.1, 0.07, 0.24 + rnd() * 0.1], bevel: 0.028, color: mixc(c, P.soot, rnd() * 0.42), basis: eulerBasis([(rnd() - 0.5) * 42, rnd() * 180, (rnd() - 0.5) * 42]) });
  }
  // size gradation: two large anchor chunks at the mound heart
  if (!LOD1 && count >= 14) for (let i = 0; i < 2; i += 1) {
    const a = rnd() * Math.PI * 2, rr = rnd() * 0.42;
    addStone(mesh, rnd, { center: [cx + Math.cos(a) * rx * rr, yBase + big * 0.48, cz + Math.sin(a) * rz * rr], size: [big * (1.25 + rnd() * 0.45), big * (0.75 + rnd() * 0.35), big * (1.05 + rnd() * 0.4)], rotY: rnd() * 180, tiltX: (rnd() - 0.5) * 34, tiltZ: (rnd() - 0.5) * 34, darken: darken * 0.8, bevel: 0.04 });
  }
  // wood splinters (charred) kicked out into the rubble
  for (let i = 0; i < chips; i += 1) {
    const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd());
    const x = cx + Math.cos(a) * rx * 1.05 * rr, z = cz + Math.sin(a) * rz * 1.05 * rr;
    const c = mixc(vary(i % 2 ? P.timberDark : P.charMid, rnd, 0.1), P.char, 0.35);
    addBox(mesh, { center: [x, yBase + 0.05 + rnd() * 0.06, z], size: [0.3 + rnd() * 0.3, 0.035, 0.05 + rnd() * 0.035], bevel: 0.008, color: c, basis: eulerBasis([(rnd() - 0.5) * 24, rnd() * 180, (rnd() - 0.5) * 18]) });
  }
}

/** Fallen / leaning broken beam. */
export function addFallenBeam(mesh, rnd, from, to, { w = 0.16, h = 0.18, color = P.timberDark, darken = 0, bevel = 0.02 } = {}) {
  const c = vary(darken > 0 ? mixc(color, P.char, darken) : color, rnd, 0.07);
  addBeam(mesh, { from, to, width: w, height: h, bevel, color: c });
}

/** Ragged surviving masonry wall (destroyed states): staggered courses, broken top, soot-graded. */
export function addRuinWall(mesh, rnd, { x0, x1, z0, z1, y0 = 0, hMin = 0.45, hMax = 1.9, darken = 0.35, wallT = 0.4, col = null, seed = 0, blockL = 0.72, courseH = 0.36, axis = null }) {
  const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz) || 1;
  const alongX = axis ? axis === 'x' : Math.abs(dx) >= Math.abs(dz);
  const n = Math.max(2, Math.round(len / blockL));
  const bl = len / n;
  const baseCol = col ?? mixc(P.stone[1], P.stone[0], 0.45);
  for (let i = 0; i < n; i += 1) {
    const t = (i + 0.5) / n;
    const px = x0 + dx * t, pz = z0 + dz * t;
    const edge = Math.min(t, 1 - t) * 2;
    const h = hMin + (hMax - hMin) * (0.3 + 0.55 * hash3(px * 1.7 + seed, 2.2, pz * 1.7)) * (0.5 + 0.5 * edge);
    const nC = Math.max(1, Math.round(h / courseH));
    const ch = h / nC;
    for (let k = 0; k < nC; k += 1) {
      const y = y0 + ch * (k + 0.5);
      const w = bl * (0.86 + rnd() * 0.16) - 0.045;
      const d = wallT * (0.9 + rnd() * 0.16);
      const off = (rnd() - 0.5) * 0.055;
      const hv = hash3(px * 1.9 + seed, y * 2.1, pz * 1.9);
      const raw = hv < 0.14 ? mixc(P.stoneMoss, P.stone[1], 0.4) : hv < 0.32 ? P.stone[4] : hv < 0.56 ? P.stone[2] : pick(P.stone, rnd());
      const c = k === nC - 1 ? mixc(vary(raw, rnd, 0.16), mixc(P.soot, P.char, 0.4), 0.24 + 0.3 * hash3(px, y, pz)) : vary(raw, rnd, 0.18);
      const cc = mixc(c, P.char, clamp01(darken) * 0.58);
      const jit = [(rnd() - 0.5) * 3, (rnd() - 0.5) * 5, (rnd() - 0.5) * 3];
      if (alongX) addBox(mesh, { center: [px + (rnd() - 0.5) * 0.05, y, pz + off], size: [w, ch * 0.86, d], bevel: 0.026, color: ({ axis: ax, s: sg }) => (ax === 1 ? scalec(cc, sg > 0 ? 1.1 : 0.62) : cc), edgeColor: scalec(cc, 1.16), basis: eulerBasis(jit) });
      else addBox(mesh, { center: [px + off, y, pz + (rnd() - 0.5) * 0.05], size: [d, ch * 0.86, w], bevel: 0.026, color: ({ axis: ax, s: sg }) => (ax === 1 ? scalec(cc, sg > 0 ? 1.1 : 0.62) : cc), edgeColor: scalec(cc, 1.16), basis: eulerBasis(jit) });
    }
    if (rnd() < 0.42) addStone(mesh, rnd, { center: [px + (rnd() - 0.5) * 0.12, y0 + h + 0.06, pz + (rnd() - 0.5) * 0.12], size: [bl * 0.32, 0.17, wallT * 0.5], rotY: rnd() * 70, tiltX: (rnd() - 0.5) * 40, tiltZ: (rnd() - 0.5) * 40, darken: darken + 0.25, bevel: 0.02 });
  }
}

/** Collapsed roof sheet lying on rubble: overlapping warm tiles (roofTile/roofTileGrey) + charred battens. */
export function addTileHeap(mesh, rnd, { cx = 0, cz = 0, w = 2.0, d = 2.2, yaw = 0, rise = 0.85, yLow = 0.1, rows = 5, cols = 5, seed = 0, moss = 0.14, soot = 0.4, darken = 0 }) {
  if (LOD1) { rows = Math.max(2, Math.ceil(rows / 3)); cols = Math.max(2, Math.ceil(cols / 3)); }
  const bp = eulerBasis([0, yaw, 0]);
  const pitch = Math.atan2(rise, w);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const U = [bp[0][0] * cp, sp, bp[0][2] * cp];
  const V = [bp[2][0], 0, bp[2][2]];
  const N = vnorm(vcross(V, U));
  const ox = cx - bp[0][0] * (w / 2) * cp, oz = cz - bp[0][2] * (w / 2) * cp;
  const O = [ox, yLow, oz];
  const at = (u, v, lift = 0) => vadd(O, vadd(vmul(U, u), vadd(vmul(V, v - d / 2), vmul(N, lift))));
  const du = (w / rows) * 1.18, dv = (d / cols) * 1.2;
  const basis = [U, N, V];
  for (let i = 0; i < rows; i += 1) for (let j = 0; j < cols; j += 1) {
    const u = (i + 0.5) * (w / rows), v = (j + 0.5) * (d / cols);
    const h = hash3(i * 1.7 + seed, j * 2.3 + 0.5, seed * 0.7 + 3);
    const corner = (i === 0 || i === rows - 1) && (j === 0 || j === cols - 1);
    if ((corner && h < 0.7) || h < 0.05) continue;
    const tH = hash3(Math.floor(u * 2.6 + seed), Math.floor(v * 2.6), 4.2);
    let c = mixc(P.roofTileDark, P.roofTile, 0.3 + 0.55 * tH);
    c = mixc(c, P.roofTileGrey, 0.16 + 0.3 * h);
    if (hash3(Math.floor(u * 1.3), Math.floor(v * 1.3), 9.1 + seed) < moss) c = mixc(c, P.moss, 0.42);
    c = mixc(c, P.soot, soot * (0.22 + 0.5 * (1 - i / rows)));
    c = mixc(c, P.char, darken);
    c = scalec(c, 0.86 + 0.26 * h);
    addBox(mesh, { center: at(u + (rnd() - 0.5) * 0.04, v + (rnd() - 0.5) * 0.05, 0.05 + 0.045 * (i % 2)), size: [du, 0.06, dv], bevel: 0, color: ({ axis: ax, s: sg }) => (ax === 1 ? scalec(c, sg > 0 ? 1.2 : 0.62) : c), basis });
  }
  if (LOD1) return;
  const bat = mixc(P.timberDark, P.char, 0.68);
  for (const uf of [0.18, 0.52, 0.86]) {
    addBeam(mesh, { from: at(w * uf, 0.05, -0.055), to: at(w * uf, d - 0.05, -0.055), width: 0.085, height: 0.085, bevel: 0.012, color: vary(bat, rnd, 0.08) });
  }
  addBeam(mesh, { from: at(w + 0.1, -0.1, 0.02), to: at(w + 0.72, -0.42, 0.3), width: 0.14, height: 0.16, bevel: 0.02, color: bat });
  addSpike(mesh, { at: at(w + 0.72, -0.42, 0.3), dir: [U[0] * 0.8, 0.25, U[2] * 0.8], len: 0.3, r: 0.065, sides: 4, color: mixc(P.charMid, P.soot, 0.3) });
  for (let k = 0; k < 5; k += 1) {
    const u = 0.12 + rnd() * 0.45, v = -0.25 - rnd() * 0.5;
    const p = at(u, v, 0.03);
    p[1] = Math.max(0.04, p[1] - 0.12);
    const c = mixc(mixc(P.roofTileDark, P.roofTile, 0.3 + rnd() * 0.5), P.soot, 0.32);
    addBox(mesh, { center: p, size: [0.34 + rnd() * 0.1, 0.05, 0.3 + rnd() * 0.1], bevel: 0, color: c, basis: eulerBasis([(rnd() - 0.5) * 16, yaw + (rnd() - 0.5) * 60, (rnd() - 0.5) * 16]) });
  }
}

// ── output: GLBs, far LOD, Godot scenes, metadata ───────────────────────────────────────────
export function tscnText({ resDir, base, colliders, lod1Begin = 45.0 }) {
  const rootName = base.split('_').map((s) => s[0].toUpperCase() + s.slice(1)).join('');
  const shapes = colliders.map((c, i) => `[sub_resource type="BoxShape3D" id="BoxShape3D_${i}"]\nsize = Vector3(${c.size.map((v) => +v.toFixed(3)).join(', ')})\n`).join('\n');
  const cols = colliders.map((c, i) => `[node name="Collider${i}" type="CollisionShape3D" parent="StaticBody3D"]\ntransform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, ${c.center.map((v) => +v.toFixed(3)).join(', ')})\nshape = SubResource("BoxShape3D_${i}")\n`).join('\n');
  return `[gd_scene load_steps=${colliders.length + 3} format=3]

[ext_resource type="PackedScene" path="${resDir}/${base}_lod0.glb" id="1_lod0"]
[ext_resource type="PackedScene" path="${resDir}/${base}_lod1.glb" id="2_lod1"]

${shapes}
[node name="${rootName}" type="Node3D"]

[node name="LOD0" parent="." instance=ExtResource("1_lod0")]

[node name="LOD1" parent="." instance=ExtResource("2_lod1")]
visibility_range_begin = ${(+lod1Begin).toFixed(1)}

[node name="StaticBody3D" type="StaticBody3D" parent="."]

${cols}`;
}

/**
 * Build every state of an asset: LOD0 GLB, authored LOD1 GLB (gltfpack -noq -kn -km -si 1.0),
 * scene with box colliders, metadata JSON. `states` = [[stateName, builderFn], …]; builderFn()
 * returns { mesh, colliders, meta? }. Budget is per state (LOD0 triangles).
 */
export async function finalizeAsset({ assetId, name, kind, resDir, states, meta, budget, lod1Begin = 45.0, generator }) {
  const NO_LOD = process.argv.includes('--no-lod');
  const SHOW_STATS = process.argv.includes('--stats');
  const outL1 = path.join(GATE_MODELS, assetId);
  const outGodot = path.join(GODOT_MODELS, assetId);
  fs.mkdirSync(outL1, { recursive: true });
  fs.mkdirSync(outGodot, { recursive: true });
  const fullMeta = { asset_id: assetId, name, kind, units: 'metres, +Y up', ...meta, states: {} };
  const report = [];
  for (const [state, fn] of states) {
    STATS.list = [];
    setLod1(false);
    const built = fn();
    const mesh = built.mesh;
    for (const t of mesh.tris) for (const p of t.v) if (p[1] < 0) p[1] = 0;
    const b = meshBounds(mesh);
    if (b.min[1] < -0.05) throw new Error(`${assetId}/${state}: geometry below ground (min y ${b.min[1].toFixed(3)})`);
    if (SHOW_STATS) { let prev = 0; console.log(`  [${assetId}/${state}] ` + STATS.list.map(([l, n]) => { const d = n - prev; prev = n; return `${l}:${d}`; }).join(' ')); }
    if (mesh.tris.length > budget) throw new Error(`${assetId}/${state}: ${mesh.tris.length} tris exceeds budget ${budget}`);
    const base = `${assetId}_${state}`;
    const lod0 = path.join(outGodot, `${base}_lod0.glb`);
    const lod1 = path.join(outGodot, `${base}_lod1.glb`);
    writeColourGlb(lod0, base, [{ name: base, mesh }], { roughness: 0.8, generator });
    fs.copyFileSync(lod0, path.join(outL1, `${base}_lod0.glb`));
    let tris1 = null, lod1b = null;
    if (!NO_LOD) {
      STATS.list = [];
      setLod1(true);
      const low = fn().mesh;
      setLod1(false);
      for (const t of low.tris) for (const p of t.v) if (p[1] < 0) p[1] = 0;
      lod1b = meshBounds(low);
      const raw1 = path.join(outL1, `${base}_lod1_raw.glb`);
      writeColourGlb(raw1, base, [{ name: base, mesh: low }], { roughness: 0.8, generator: `${generator} LOD1` });
      gltfpack(raw1, lod1, 1.0);
      fs.copyFileSync(lod1, path.join(outL1, `${base}_lod1.glb`));
      const j1 = readGlb(lod1).json;
      tris1 = j1.meshes.reduce((s, m) => s + m.primitives.reduce((q, pp) => q + j1.accessors[pp.indices].count / 3, 0), 0);
    }
    const scene = tscnText({ resDir, base, colliders: built.colliders, lod1Begin });
    fs.writeFileSync(path.join(outGodot, `${base}.tscn`), scene);
    fs.copyFileSync(path.join(outGodot, `${base}.tscn`), path.join(outL1, `${base}.tscn`));
    const r3 = (v) => +v.toFixed(3);
    fullMeta.states[state] = {
      scene: `${resDir}/${base}.tscn`,
      glb_lod0: `${resDir}/${base}_lod0.glb`,
      glb_lod1: `${resDir}/${base}_lod1.glb`,
      lod1_begin_distance_m: lod1Begin,
      triangles_lod0: mesh.tris.length,
      triangles_lod1: tris1,
      triangle_budget: budget,
      bounds_min: b.min.map(r3),
      bounds_max: b.max.map(r3),
      size: b.size.map((v) => +v.toFixed(2)),
      height: +b.max[1].toFixed(2),
      colliders: built.colliders.map((c) => ({ type: 'box', center: c.center.map(r3), size: c.size.map(r3) })),
      ...(lod1b ? { lod1_bounds_max_y: +lod1b.max[1].toFixed(2) } : {}),
      ...(built.meta || {}),
    };
    report.push({ state, tris: mesh.tris.length, tris1, bounds: [b.min.map((v) => +v.toFixed(2)), b.max.map((v) => +v.toFixed(2))] });
  }
  const metaText = JSON.stringify(fullMeta, null, 2) + '\n';
  fs.writeFileSync(path.join(outGodot, `${assetId}.json`), metaText);
  fs.writeFileSync(path.join(outL1, `${assetId}.json`), metaText);
  console.log(`${assetId} built (budget ${budget}/state):`);
  for (const r of report) console.log(`  ${r.state.padEnd(19)} tris ${String(r.tris).padStart(5)}  lod1 ${String(r.tris1 ?? '-').padStart(5)}  bounds ${JSON.stringify(r.bounds)}`);
  return { fullMeta, report };
}
