#!/usr/bin/env node
// build_house_01.mjs — Gate keep cottage (Medieval Village MegaKit timber/plaster cottage).
// Builds four swap-in-place states (under_construction, intact, damaged, destroyed) with the same
// footprint and pivot, one vertex-coloured mesh + one shared material per state, a far LOD
// (gltfpack -noq -kn -km -si R), Godot scenes with box colliders, and JSON metadata.
//
//   Usage (from anywhere):  node assets/tools/asset-pipeline/gate/build_house_01.mjs
//   Optional:               --no-lod   skip gltfpack (fast iteration on shape/colour)
//
// ── WHERE TO EDIT (Qwen: looks live here) ────────────────────────────────────────────────────
//   * PALETTE / COLORS ............ search "STYLE / PALETTE"
//   * kit part colour grading ..... kitColor() below
//   * custom shape builders ....... buildPlinth, buildPostsAndBeams, buildRoofTrim, buildChimney,
//                                   buildWindowDressing, buildDoorDressing, buildClutter, buildRoofMoss
//   * per-state composition ....... buildIntact, buildDamaged, buildDestroyed, buildUnderConstruction
//   * layout constants ............ LAYOUT (wall planes, floor, wall top) — keep footprint/pivot,
//                                   colliders and metadata are derived from LAYOUT.
// ── DO NOT EDIT (DeepSeek math: reruns from the script) ─────────────────────────────────────
//   writeColourGlb call, gltfpack call, scene/metadata writers, COLLIDERS tables in each state.
import fs from 'node:fs';
import path from 'node:path';
import {
  HERE, GATE_MODELS, GODOT_MODELS, LOD, writeColourGlb, gltfpack, meshBounds, addBox, addBeam, addBlob, addSpike, addCrystal, addTube, ColourMesh, hex, mixc, scalec, srgb8, clampc, hash3, rng, eulerBasis, vadd, vsub, vmul, vlen, vnorm, vcross, vdot, vlerp, DEG,
} from './lib_gate.mjs';
import { addKit, kitTris, placement } from './lib_megakit.mjs';

const ASSET_ID = 'house_01';
const NO_LOD = process.argv.includes('--no-lod');
const OUT_L1 = path.join(GATE_MODELS, ASSET_ID);
const OUT_GODOT = path.join(GODOT_MODELS, ASSET_ID);

// ── LAYOUT (metres, pivot on the ground at footprint centre, door faces +Z) ───────────────────
const LAYOUT = {
  halfW: 2.0,        // wall centre planes: x = ±halfW (2 bays of 2 m)
  halfD: 3.0,        // z = ±halfD (3 bays of 2 m)
  floorY: 0.35,      // top of the stone plinth = interior floor
  storey: 3.12,      // pack wall panel height
  get wallTop() { return this.floorY + this.storey; },   // 3.47
  ridgeRise: 3.72,   // pack roof rise above wallTop
  get ridgeTop() { return this.wallTop + this.ridgeRise; }, // 7.19
  plinthH: 0.175,    // one stone course
};
const { halfW, halfD, floorY, wallTop, ridgeTop } = LAYOUT;

// ── STYLE / PALETTE (sRGB hex → linear) ──────────────────────────────────────────────────────
const P = {
  timber: hex('#5e4128'), timberDark: hex('#3f2c1b'), timberLight: hex('#7c5c38'), timberGrey: hex('#665c4e'),
  char: hex('#221b17'), charMid: hex('#3a2c22'), soot: hex('#16130f'),
  cutWood: hex('#b8935c'), plankPale: hex('#96764c'),
  stone: [hex('#8d8679'), hex('#7b756a'), hex('#999184'), hex('#837c70'), hex('#6b665c')],
  stoneMoss: hex('#6a7558'), stoneDark: hex('#59544c'), mortar: hex('#46413b'), step: hex('#898276'),
  roofTile: hex('#7d452e'), roofTileDark: hex('#4f2a1e'), roofTileGrey: hex('#6b5648'),
  moss: hex('#4e5a35'), mossLight: hex('#5f6d40'), mossDeep: hex('#3d4a2b'),
  iron: hex('#33353b'), ironLight: hex('#63666d'),
  glass: hex('#22344a'), glassGlow: hex('#f0b24a'),
  clay: hex('#a5673f'), clayLight: hex('#c28252'), clayDark: hex('#7a4a2c'),
  leaf: hex('#4f7a36'), leafLight: hex('#6e9a44'), leafDark: hex('#36592a'),
  flowerA: hex('#e0c44a'), flowerB: hex('#cc5f7c'), flowerC: hex('#ece4d2'),
  cloth: hex('#a8453a'), clothBlue: hex('#3f5e86'), straw: hex('#c2a05a'),
  ash: hex('#3c3835'), plasterDirty: hex('#c9bb9e'),
  // burnt rubble grades for the destroyed state: dark grey -> umber -> black core
  charStoneA: hex('#332d28'), charStoneB: hex('#2a211b'), charStoneC: hex('#191614'), charStoneD: hex('#3d322a'),
  sootUmber: hex('#2c2119'),
};
const STONE_KEYS = ['stoneA', 'stoneB', 'stoneC', 'stoneD', 'stoneMoss']; // re-mapped below

// ── small helpers ────────────────────────────────────────────────────────────────────────────
let STATS = null;
/** Far-LOD pass: same composition with bevelled boxes -> plain boxes, detail pieces dropped, heavy pack parts swapped. */
let LOD1 = false;
const mark = (mesh, label) => { if (STATS) STATS.push([label, mesh.tris.length]); };
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const pick = (arr, r) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];
const vary = (c, rnd, amt = 0.12) => scalec(c, 1 - amt + rnd() * amt * 2);

function addLathe(mesh, { x = 0, y = 0, z = 0, profile, sides = 10, phase = 0, colFn, capTop = true, capBottom = true }) {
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
function addDiamond(mesh, c, r, col) {
  if (LOD1) return;
  const [x, y, z] = c;
  const pts = [[x + r, y, z], [x - r, y, z], [x, y + r * 1.2, z], [x, y - r * 1.2, z], [x, y, z + r], [x, y, z - r]];
  const faces = [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [4, 3, 0], [1, 3, 4], [5, 3, 1], [0, 3, 5]];
  for (const [a, b, cc] of faces) mesh.tri(pts[a], pts[b], pts[cc], col);
}
/** Roof tile surface height at |x| (approx: ridge at ridgeTop, eave at wallTop-0.39 at |x|=2.76). */
const roofSurfaceY = (x) => ridgeTop - 1.489 * Math.abs(x);

/** Add a kit part; in the far-LOD pass heavy parts are swapped for cheap stand-ins. */
function addKitLod(mesh, name, place, extra, tint) {
  if (LOD1) {
    if (name === 'Door_4_Round') { addBox(mesh, { center: [(place.x ?? 0) + 0.555, (place.y ?? 0) + 1.10, (place.z ?? 0) + 0.03], size: [1.08, 2.12, 0.08], bevel: 0, color: P.timberDark }); return 1; }
    if (name === 'Window_Wide_Round1') { addGlassPane(mesh, { x: place.x ?? 0, y: (place.y ?? 0) + 1.84, z: (place.z ?? 0) + 0.01, w: 0.92, h: 1.05, rotY: 0, cols: 1, rows: 1 }); return 1; }
    if (name === 'Prop_Chimney') { addBox(mesh, { center: [place.x ?? 0, (place.y ?? 0) + 1.55, place.z ?? 0], size: [0.92, 3.1, 0.92], bevel: 0, color: mixc(P.stone[1], hex('#8a5a48'), 0.35) }); return 1; }
  }
  return addKit(mesh, name, place, { colorFn: tint, ...extra });
}

// ── kit colour grading: moss fix + ground AO + noise + optional scorch callback ──────────────
function kitColor(scorch = null) {
  return (col, mat, c) => {
    let out = col;
    if (mat === 'MI_RoundTiles') {
      // Weathered red-brown grade: map the texture's luminance variation onto a dark->mid tile ramp
      // (the raw sample reads bright orange under the studio key), scatter a few grey-brown worn
      // faces and soot-darkened ones, and pull the thin green moss stripes to a deep desaturated moss.
      if (out[1] > out[0] * 0.72 && out[1] > out[2] * 1.5) {
        out = mixc(P.mossDeep, P.roofTileDark, 0.45);
      } else {
        const lum = 0.2126 * out[0] + 0.7152 * out[1] + 0.0722 * out[2];
        out = mixc(P.roofTileDark, P.roofTile, clamp01((lum - 0.05) / 0.32));
        const w = hash3(c[0] * 0.9 + 11, c[1] * 0.9, c[2] * 0.9);
        if (w > 0.84) out = mixc(out, P.roofTileGrey, 0.5);
        else if (w < 0.12) out = scalec(out, 0.78);
      }
      const n = hash3(c[0] * 1.7, c[1] * 1.7, c[2] * 1.7);
      out = scalec(out, 0.88 + n * 0.26);
    } else if (mat === 'MI_Plaster') {
      const n = hash3(c[0] * 1.3 + 4, c[1] * 1.3, c[2] * 1.3);
      out = scalec(mixc(out, P.plasterDirty, 0.22), 0.9 + n * 0.14);
    } else if (mat === 'MI_WindowGlass') {
      out = P.glass;
    } else if (mat === 'MI_WoodTrim' || mat === 'MI_WoodTrim_Wear') {
      out = scalec(out, mat === 'MI_WoodTrim' ? 0.84 : 0.8);
    } else if (mat === 'MI_UnevenBrick' || mat === 'MI_Brick') {
      out = scalec(out, 0.9);
    }
    // ground contact AO + eave shadow
    const ao = 0.74 + 0.26 * smooth(0.0, 1.2, c[1]);
    const eave = 1.0 - 0.10 * smooth(wallTop - 1.1, wallTop + 0.2, c[1]) * (1 - smooth(wallTop + 0.6, wallTop + 1.2, c[1]));
    out = scalec(out, ao * eave * (0.95 + 0.09 * hash3(c[0] * 2.1, c[1] * 2.3, c[2] * 2.7)));
    if (scorch) out = scorch(out, mat, c);
    return clampc(out);
  };
}
const scorchAt = (point, radius, strength = 1) => (col, _mat, c) => {
  if (!point) return col;
  const d = vlen(vsub(c, point));
  const k = (1 - smooth(radius * 0.25, radius, d)) * strength;
  if (k <= 0) return col;
  return mixc(col, mixc(P.char, P.soot, hash3(c[0] * 5, c[1] * 5, c[2] * 5)), k * 0.92);
};

// ═════════════════════════════════════════════════════════════════════════════════════════════
// CUSTOM GEOMETRY (all real geometry: bevelled blocks, beams, blobs)
// ═════════════════════════════════════════════════════════════════════════════════════════════

/** One bevelled stone block. */
function addStone(mesh, rnd, { center, size, color = null, bevel = 0.026, rotY = 0, darken = 0, tiltX = 0, tiltZ = 0, edgeMul = 1.16 }) {
  let base = color;
  if (!base) {
    const r = rnd();
    if (darken > 0.5) base = r < 0.6 ? P.stoneDark : P.charMid;
    else if (r < 0.06 + darken * 0.14) base = mixc(P.stoneMoss, P.stoneDark, 0.4);
    else if (r < 0.10 + darken * 0.16) base = P.stoneDark;
    else base = pick(P.stone, rnd());
  }
  base = darken > 0 ? mixc(base, P.char, clamp01(darken) * 0.75) : base;
  const c = vary(base, rnd, 0.1);
  const basis = eulerBasis([tiltX, rotY, tiltZ]);
  addBox(mesh, { center, size, bevel, color: c, edgeColor: scalec(c, edgeMul), basis });
}

/**
 * Foundation: two courses of individually bevelled stones around the whole footprint with a dark
 * mortar core. `skip(side, along, course)` lets a state omit bays (door, breaches).
 * returns stone count.
 */
function buildPlinth(mesh, rnd, { courses = 2, skip = null, darken = 0, cornerOnly = false, gapMask = null, burn = 0 } = {}) {
  const sides = [
    { name: 'front', axis: 'x', len: 2 * halfW, fixed: halfD, out: 1 },
    { name: 'back', axis: 'x', len: 2 * halfW, fixed: -halfD, out: -1 },
    { name: 'right', axis: 'z', len: 2 * halfD, fixed: halfW, out: 1 },
    { name: 'left', axis: 'z', len: 2 * halfD, fixed: -halfW, out: -1 },
  ];
  let count = 0;
  const h = LAYOUT.plinthH, depth = 0.25, protrude = 0.035;
  for (const s of sides) {
    const half = s.len / 2;
    // front/back wrap the corners (quoins), sides run between them
    const a0 = s.axis === 'x' ? -half - 0.16 : -half + 0.30;
    const a1 = s.axis === 'x' ? half + 0.16 : half - 0.30;
    // mortar core
    if (!cornerOnly && !skip?.core) {
      const cLen = a1 - a0, cH = h * courses;
      const core = s.axis === 'x' ? { center: [0, cH / 2, s.fixed + s.out * -0.01], size: [cLen, cH, 0.12] } : { center: [s.fixed + s.out * -0.01, cH / 2, 0], size: [0.12, cH, cLen] };
      if (!gapMask || !gapMask(s.name, 0, -1)) {
        addBox(mesh, { ...core, bevel: 0, color: burn > 0 ? mixc(P.charStoneC, P.soot, 0.45) : scalec(P.mortar, 1 - darken * 0.4) });
      }
    }
    for (let course = 0; course < courses; course += 1) {
      const y = h * (course + 0.5);
      let pos = a0 + (course % 2 ? -0.14 : 0.0);
      if (course % 2) pos = a0; // keep the running bond simple: alternate widths, not edges
      while (pos < a1 - 0.02) {
        let w = 0.52 + rnd() * 0.42;
        if (a1 - (pos + w) < 0.34) w = a1 - pos;
        const centreAlong = pos + w / 2;
        pos += w + 0.012;
        if (skip && skip(s.name, centreAlong, course)) continue;
        if (gapMask && gapMask(s.name, centreAlong, course)) continue;
        if (cornerOnly && Math.abs(centreAlong) < half - 0.05) continue;
        const d = depth * (0.9 + rnd() * 0.2);
        const outOff = protrude + rnd() * 0.035;
        const size = s.axis === 'x' ? [w, h * (0.94 + rnd() * 0.1), d] : [d, h * (0.94 + rnd() * 0.1), w];
        const off = s.axis === 'x' ? s.fixed + s.out * (0.02 + outOff) : s.fixed + s.out * (0.02 + outOff);
        const center = s.axis === 'x' ? [centreAlong, y + (rnd() - 0.5) * 0.012, off] : [off, y + (rnd() - 0.5) * 0.012, centreAlong];
        const localDark = darken + (gapMask ? gapMask(s.name, centreAlong, course + 10) || 0 : 0);
        if (burn > 0) {
          const r = rnd();
          const bcol = vary(mixc(r < 0.5 ? P.charStoneA : r < 0.8 ? P.charStoneB : P.charStoneD, P.charStoneC, rnd() * 0.55), rnd, 0.08);
          addStone(mesh, rnd, { center, size, color: bcol, rotY: (rnd() - 0.5) * 2.5, tiltX: (rnd() - 0.5) * 1.6, edgeMul: 1.05 });
        } else {
          addStone(mesh, rnd, { center, size, rotY: (rnd() - 0.5) * 2.5, darken: Math.min(1, localDark), tiltX: (rnd() - 0.5) * 1.6 });
        }
        count += 1;
      }
    }
  }
  return count;
}

/** Four corner posts on stone pads + top belt beams + diagonal braces. */
function buildPostsAndBeams(mesh, rnd, { y0 = floorY, top = wallTop, posts = true, pads = true, beamSides = ['front', 'back', 'right', 'left'], braces = true, charred = 0, postTilt = {} } = {}) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * halfW, z = sz * halfD;
    if (pads) {
      const c = vary(P.stoneDark, rnd, 0.08);
      addBox(mesh, { center: [x, 0.20, z], size: [0.48, 0.40, 0.48], bevel: 0.04, color: mixc(c, P.stone[0], 0.5), edgeColor: scalec(P.stone[2], 0.95) });
    }
    if (posts) {
      const tilt = postTilt[`${sx},${sz}`] || [0, 0];
      const c = charred > 0 ? mixc(P.timber, P.char, clamp01(charred)) : vary(P.timber, rnd, 0.06);
      const h = top + 0.12 - y0;
      addBox(mesh, { center: [x, y0 + h / 2, z], size: [0.30, h, 0.30], bevel: 0.03, color: c, edgeColor: scalec(c, 1.22), basis: eulerBasis([tilt[0], 0, tilt[1]]) });
    }
  }
  const beamY = top - 0.09;
  const bc = charred > 0 ? mixc(P.timberDark, P.char, clamp01(charred * 0.8)) : P.timberDark;
  if (beamSides.includes('front')) addBeam(mesh, { from: [-halfW - 0.16, beamY, halfD + 0.06], to: [halfW + 0.16, beamY, halfD + 0.06], width: 0.15, height: 0.20, bevel: 0.022, color: vary(bc, rnd, 0.05) });
  if (beamSides.includes('back')) addBeam(mesh, { from: [-halfW - 0.16, beamY, -halfD - 0.06], to: [halfW + 0.16, beamY, -halfD - 0.06], width: 0.15, height: 0.20, bevel: 0.022, color: vary(bc, rnd, 0.05) });
  if (beamSides.includes('right')) addBeam(mesh, { from: [halfW + 0.06, beamY, -halfD - 0.16], to: [halfW + 0.06, beamY, halfD + 0.16], width: 0.15, height: 0.20, bevel: 0.022, color: vary(bc, rnd, 0.05) });
  if (beamSides.includes('left')) addBeam(mesh, { from: [-halfW - 0.06, beamY, -halfD - 0.16], to: [-halfW - 0.06, beamY, halfD + 0.16], width: 0.15, height: 0.20, bevel: 0.022, color: vary(bc, rnd, 0.05) });
  if (braces && !LOD1) {
    const braceC = charred > 0 ? mixc(P.timberDark, P.char, clamp01(charred)) : P.timberDark;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const px = sx * halfW, pz = sz * halfD;
      // brace on the front/back face (runs along X)
      addBeam(mesh, { from: [px - sx * 0.16, top - 0.20, pz + sz * 0.15], to: [px - sx * 0.92, top - 0.74, pz + sz * 0.115], width: 0.11, height: 0.11, bevel: 0.018, color: vary(braceC, rnd, 0.05), up: [0, 0, 1] });
      // brace on the left/right face (runs along Z)
      addBeam(mesh, { from: [px + sx * 0.15, top - 0.20, pz - sz * 0.16], to: [px + sx * 0.115, top - 0.74, pz - sz * 0.92], width: 0.11, height: 0.11, bevel: 0.018, color: vary(braceC, rnd, 0.05), up: [1, 0, 0] });
    }
  }
}

/** Roof trim: bargeboards on both gables, ridge cap, gable finials, moss cushions and charred rafters. */
function buildRoofTrim(mesh, rnd, { barge = true, ridge = true, finial = true, moss = true, burnZ = null } = {}) {
  const yPeak = ridgeTop - 0.10;
  const xEave = 2.68, yEave = wallTop - 0.16;
  for (const sz of [-1, 1]) {
    if (barge) {
      for (const sx of [-1, 1]) {
        const from = [0, yPeak, sz * (halfD + 0.72)];
        const to = [sx * xEave, yEave, sz * (halfD + 0.72)];
        let col = vary(P.timberDark, rnd, 0.05);
        if (burnZ !== null) { const mid = vlerp(from, to, 0.5); const d = Math.abs(mid[2] - burnZ); col = mixc(col, P.char, clamp01(1 - d / 1.6)); }
        addBeam(mesh, { from, to, width: 0.10, height: 0.22, bevel: 0.02, color: col, up: [0, 0, 1] });
      }
    }
    if (finial) {
      const fz = sz * (halfD + 0.72);
      const c = mixc(P.timberDark, P.char, burnZ !== null && Math.abs(fz - burnZ) < 1.8 ? 0.6 : 0);
      addBox(mesh, { center: [0, yPeak + 0.18, fz], size: [0.16, 0.42, 0.14], bevel: 0.03, color: c });
      addSpike(mesh, { at: [0, yPeak + 0.38, fz], dir: [0, 1, 0], len: 0.42, r: 0.085, sides: 6, color: c, tipColor: scalec(c, 1.25) });
      // small carved collar
      if (!LOD1) addBox(mesh, { center: [0, yPeak + 0.24, fz], size: [0.24, 0.07, 0.20], bevel: 0.02, color: scalec(c, 1.15) });
    }
  }
  if (ridge && LOD1) {
    addBox(mesh, { center: [0, ridgeTop - 0.04, 0], size: [0.34, 0.16, 2 * halfD + 1.24], bevel: 0, color: P.roofTileDark });
  } else if (ridge) {
    // ridge cap row: short overlapping bevelled ridge blocks down the peak
    const n = 7;
    for (let i = 0; i < n; i += 1) {
      const z = -halfD - 0.62 + (i + 0.5) * ((2 * halfD + 1.24) / n);
      if (burnZ !== null && Math.abs(z - burnZ) < 1.15) continue;
      const c = vary(i % 2 ? P.roofTileDark : mixc(P.roofTile, P.roofTileDark, 0.35), rnd, 0.08);
      addBox(mesh, { center: [0, ridgeTop - 0.04, z], size: [0.34, 0.16, (2 * halfD + 1.24) / n + 0.04], bevel: 0.045, color: c, edgeColor: scalec(c, 1.2), basis: eulerBasis([0, 0, (rnd() - 0.5) * 1.5]) });
    }
  }
  if (moss && !LOD1) {
    // desaturated moss cushions tucked into the tile valleys: small, dark, clustered (not flat patches)
    const patches = [[-1.85, 1.9, 0.30], [-1.3, 2.65, 0.20], [1.6, 0.5, 0.26], [-2.05, -1.15, 0.22]];
    for (const [x, z, r] of patches) {
      if (burnZ !== null && Math.abs(z - burnZ) < 1.5 && x > 0.3) continue;
      const y = roofSurfaceY(x) + 0.02;
      const c = vary(mixc(P.mossDeep, P.moss, 0.3 + rnd() * 0.4), rnd, 0.1);
      const shade = (p) => scalec(c, 0.72 + 0.4 * clamp01((p[1] - y) / 0.06 + 0.4));
      addBlob(mesh, { center: [x, y, z], radii: [r * 0.72, 0.05, r * 0.55], seg: 8, rings: 3, color: c, colorFn: shade, rot: [0, rnd() * 90, (x < 0 ? 1 : -1) * 56] });
      // two satellite cushions so the growth reads as a cluster, not a decal
      for (const [ox, oz, k] of [[0.16, 0.1, 0.5], [-0.13, -0.12, 0.4]]) {
        const sx = x + ox * (r / 0.3), sz = z + oz * (r / 0.3);
        const sy = roofSurfaceY(sx) + 0.015;
        addBlob(mesh, { center: [sx, sy, sz], radii: [r * k, 0.035, r * k * 0.8], seg: 6, rings: 3, color: scalec(c, 0.9), colorFn: (p) => scalec(c, 0.66 + 0.4 * clamp01((p[1] - sy) / 0.05 + 0.4)), rot: [0, rnd() * 90, (x < 0 ? 1 : -1) * 50] });
      }
    }
  }
}

/** Chimney top: our own bevelled stone cap + two clay pots with soot gradient. */
function buildChimneyTop(mesh, rnd, x, yTop, z, { ruined = false, charred = 0 } = {}) {
  if (LOD1) return;
  const stone = mixc(vary(P.stone[1], rnd, 0.08), P.char, clamp01(charred));
  if (!ruined) {
    addBox(mesh, { center: [x, yTop + 0.06, z], size: [1.06, 0.13, 1.06], bevel: 0.035, color: stone, edgeColor: scalec(stone, 1.2) });
    addBox(mesh, { center: [x, yTop + 0.15, z], size: [0.86, 0.07, 0.86], bevel: 0.025, color: scalec(stone, 0.9) });
    for (const [ox, oz, h] of [[-0.22, 0.1, 0.42], [0.22, -0.12, 0.34]]) {
      const cc = mixc(P.clay, P.soot, 0.25 + rnd() * 0.3);
      addLathe(mesh, {
        x: x + ox, y: yTop + 0.17, z: z + oz, sides: 10, profile: [[0.15, 0], [0.17, 0.05], [0.13, h * 0.45], [0.15, h], [0.125, h], [0.11, h * 0.5]],
        colFn: (band, i) => (band < 0 ? P.soot : band === 1 ? scalec(cc, 1.12) : band === 2 ? scalec(cc, 0.92) : band === 3 ? mixc(cc, P.soot, 0.55) : band >= 4 ? P.soot : cc),
      });
    }
  } else {
    // broken stump: jagged blocks + a couple of loose bricks on top
    for (let i = 0; i < 4; i += 1) {
      addStone(mesh, rnd, { center: [x + (rnd() - 0.5) * 0.7, yTop + 0.05 + rnd() * 0.1, z + (rnd() - 0.5) * 0.7], size: [0.3 + rnd() * 0.16, 0.14, 0.26 + rnd() * 0.14], color: vary(mixc(P.charStoneB, P.charStoneC, rnd() * 0.6), rnd, 0.08), rotY: rnd() * 80, edgeMul: 1.04 });
    }
  }
}

/** Flower box, lantern, window glass + mullions, hanging sign. */
function addGlassPane(mesh, { x = 0, y = 0, z = 0, w = 0.8, h = 1.0, rotY = 0, mullions = true, glow = false, cols = 2, rows = 2 }) {
  const basis = eulerBasis([0, rotY, 0]);
  const at = (lx, ly, lz = 0) => vadd([x, y, z], vadd(vmul(basis[0], lx), vadd(vmul(basis[1], ly), vmul(basis[2], lz))));
  const gcol = glow ? P.glassGlow : P.glass;
  // glass quad (double sided by two faces)
  const a = at(-w / 2, -h / 2), b = at(w / 2, -h / 2), c = at(w / 2, h / 2), d = at(-w / 2, h / 2);
  const g1 = mixc(gcol, P.glass, 0.45), g2 = glow ? scalec(P.glassGlow, 1.05) : mixc(gcol, hex('#4a6a88'), 0.4);
  mesh.quad(a, b, c, d, g1);
  mesh.tri(a, c, d, g2 !== g1 ? g1 : g2);
  mesh.quad(b, a, d, c, scalec(g1, 0.8));
  if (mullions) {
    const mc = P.timberDark;
    for (let i = 1; i < cols; i += 1) addBeam(mesh, { from: at(-w / 2 + (w * i) / cols, -h / 2, 0.025), to: at(-w / 2 + (w * i) / cols, h / 2, 0.025), width: 0.035, height: 0.05, bevel: 0.008, color: mc, up: basis[2] });
    for (let j = 1; j < rows; j += 1) addBeam(mesh, { from: at(-w / 2, -h / 2 + (h * j) / rows, 0.025), to: at(w / 2, -h / 2 + (h * j) / rows, 0.025), width: 0.05, height: 0.035, bevel: 0.008, color: mc, up: basis[2] });
  }
}

/** Thick timber frame (lintel, sill, jambs) around a side window pane, in the window plane. */
function addWindowFrame(mesh, rnd, { x, y, z, w, h, rotY, frame = 0.10, depth = 0.13 }) {
  const b = eulerBasis([0, rotY, 0]);
  const at = (lx, ly, lz) => vadd([x, y, z], vadd(vmul(b[0], lx), vadd(vmul(b[1], ly), vmul(b[2], lz))));
  const c = vary(P.timber, rnd, 0.05);
  const edge = scalec(c, 1.2);
  addBox(mesh, { center: at(0, h / 2 + frame / 2, 0.03), size: [w + frame * 2.2, frame, depth], bevel: 0.022, color: scalec(c, 1.06), edgeColor: edge, basis: b });
  addBox(mesh, { center: at(0, -h / 2 - frame / 2, 0.03), size: [w + frame * 2.2, frame, depth], bevel: 0.022, color: scalec(c, 0.9), edgeColor: edge, basis: b });
  for (const sx of [-1, 1]) addBox(mesh, { center: at(sx * (w / 2 + frame / 2), 0, 0.03), size: [frame, h + frame * 0.4, depth], bevel: 0.022, color: c, edgeColor: edge, basis: b });
}

function buildFlowerBox(mesh, rnd, x, y, z) {
  // window box under the front window (wall exterior at z = halfD)
  addBox(mesh, { center: [x, y, z + 0.24], size: [1.22, 0.22, 0.26], bevel: 0.028, color: vary(P.timber, rnd, 0.05) });
  addBox(mesh, { center: [x, y + 0.105, z + 0.24], size: [1.12, 0.04, 0.20], bevel: 0.01, color: hex('#3a2c1e') });
  if (LOD1) return;
  // two diagonal brackets
  for (const sx of [-0.45, 0.45]) addBeam(mesh, { from: [x + sx, y - 0.04, z + 0.02], to: [x + sx, y - 0.30, z + 0.20], width: 0.06, height: 0.06, bevel: 0.012, color: P.timberDark });
  // foliage
  for (let i = 0; i < 4; i += 1) {
    const fx = x - 0.44 + i * 0.29;
    const c = vary(i % 2 ? P.leaf : P.leafLight, rnd, 0.12);
    addBlob(mesh, { center: [fx, y + 0.20 + rnd() * 0.05, z + 0.25 + (rnd() - 0.5) * 0.08], radii: [0.13 + rnd() * 0.03, 0.12 + rnd() * 0.04, 0.12], seg: 6, rings: 3, color: c, colorFn: (p, n) => scalec(c, 0.8 + 0.35 * clamp01(n[1] * 0.5 + 0.5)) });
  }
  // flowers
  for (let i = 0; i < 7; i += 1) {
    const fx = x - 0.46 + (i / 6) * 0.92 + (rnd() - 0.5) * 0.05;
    const fz = z + 0.27 + (rnd() - 0.5) * 0.1;
    addDiamond(mesh, [fx, y + 0.33 + rnd() * 0.07, fz], 0.035 + rnd() * 0.012, pick([P.flowerA, P.flowerB, P.flowerC, P.flowerA], rnd()));
  }
}

function buildLantern(mesh, x, y, z) {
  if (LOD1) return;
  addBeam(mesh, { from: [x, y + 0.26, z], to: [x, y + 0.26, z + 0.34], width: 0.045, height: 0.045, bevel: 0.01, color: P.iron });
  addBeam(mesh, { from: [x, y + 0.06, z + 0.30], to: [x, y + 0.26, z + 0.30], width: 0.03, height: 0.03, bevel: 0.008, color: P.iron });
  // glass core + iron cage roof/floor
  addBox(mesh, { center: [x, y - 0.05, z + 0.30], size: [0.13, 0.22, 0.13], bevel: 0.015, color: P.glassGlow, edgeColor: hex('#ffd98a') });
  addBox(mesh, { center: [x, y + 0.085, z + 0.30], size: [0.19, 0.045, 0.19], bevel: 0.014, color: P.iron });
  addBox(mesh, { center: [x, y - 0.185, z + 0.30], size: [0.17, 0.04, 0.17], bevel: 0.012, color: P.iron });
  addSpike(mesh, { at: [x, y + 0.10, z + 0.30], dir: [0, 1, 0], len: 0.10, r: 0.11, sides: 4, color: P.iron, phase: Math.PI / 4 });
  // slim dark corner bands read as the cage silhouette without 4 extra boxes
  addBox(mesh, { center: [x, y - 0.05, z + 0.30], size: [0.155, 0.05, 0.155], bevel: 0.008, color: P.ironLight });
}

function addBarrel(mesh, rnd, x, z, { r = 0.30, h = 0.74, rot = 0 } = {}) {
  const stave = [0.86, 1.0, 1.06, 1.0, 0.88];
  const ys = [0, 0.16, 0.37, 0.58, 0.74];
  const base = vary(P.timber, rnd, 0.06);
  addLathe(mesh, {
    x, y: 0, z, sides: 12, phase: rot,
    profile: stave.map((k, i) => [r * k, ys[i]]),
    colFn: (band, i) => (band < 0 ? scalec(base, 0.5) : band === 4 ? vary(base, rnd, 0.08) : vary(i % 2 ? base : scalec(base, 0.88), rnd, 0.7)),
  });
  // iron hoops
  for (const [hy, hr] of [[0.17, r * 1.01], [0.56, r * 1.03]]) addLathe(mesh, { x, y: hy, z, sides: 12, phase: rot, profile: [[hr + 0.012, 0], [hr + 0.012, 0.045]], colFn: (b, i) => (i % 2 ? P.iron : P.ironLight), capTop: false, capBottom: false });
  // lid disc
  addLathe(mesh, { x, y: 0.72, z, sides: 12, phase: rot, profile: [[r * 0.86, 0.0], [r * 0.86, 0.025]], colFn: () => scalec(P.timberLight, 0.9), capTop: true, capBottom: false });
}

function addBench(mesh, rnd, x, z, rotY = 0) {
  const b = eulerBasis([0, rotY, 0]);
  const at = (lx, ly, lz) => [x + b[0][0] * lx + b[2][0] * lz, ly, z + b[0][2] * lx + b[2][2] * lz];
  const tc = vary(P.timber, rnd, 0.06);
  addBox(mesh, { center: at(0, 0.46, 0), size: [0.44, 0.075, 1.5], bevel: 0.02, color: tc, basis: b });
  addBox(mesh, { center: at(0.19, 0.80, 0), size: [0.07, 0.38, 1.5], bevel: 0.02, color: vary(tc, rnd, 0.05), basis: eulerBasis([0, rotY, -8]) });
  for (const lz of [-0.62, 0.62]) addBox(mesh, { center: at(0, 0.225, lz), size: [0.36, 0.45, 0.10], bevel: 0.022, color: P.timberDark, basis: b });
}

function addWoodPile(mesh, rnd, x, z, { logs = 7, len = 0.62, r = 0.07, axis = 'z' } = {}) {
  let placed = 0;
  for (let row = 0; placed < logs; row += 1) {
    const n = Math.max(1, logs - row - (logs > 6 ? 2 : 1) + 1);
    const countRow = Math.min(n, logs - placed);
    for (let i = 0; i < countRow; i += 1) {
      const off = (i - (countRow - 1) / 2) * (r * 2.04);
      const y = r + row * r * 1.72;
      const p0 = axis === 'z' ? [x + off, y, z - len / 2] : [x - len / 2, y, z + off];
      const p1 = axis === 'z' ? [x + off, y, z + len / 2] : [x + len / 2, y, z + off];
      const bark = vary(P.timberDark, rnd, 0.1);
      addTube(mesh, { points: [p0, p1], radii: r * (0.9 + rnd() * 0.16), sides: 6, color: bark, colorFn: (l, s) => (s % 2 ? bark : scalec(bark, 1.12)), cap: true, phase: rnd() });
      placed += 1;
    }
  }
}

function addPot(mesh, rnd, x, z, s = 1, col = P.clay) {
  if (LOD1) return;
  const c = vary(col, rnd, 0.08);
  addLathe(mesh, { x, y: 0, z, sides: 8, profile: [[0.09 * s, 0], [0.14 * s, 0.1 * s], [0.17 * s, 0.22 * s], [0.14 * s, 0.28 * s], [0.11 * s, 0.29 * s], [0.10 * s, 0.24 * s]], colFn: (b, i) => (b < 0 ? scalec(c, 0.5) : i % 2 ? c : scalec(c, 0.88)) });
}

function addRubblePile(mesh, rnd, { cx, cz, rx, rz, count, yMax = 0.9, big = 0.36, small = 0.12, darken = 0.3, tiles = 0, burn = 0 }) {
  if (LOD1) { count = Math.ceil(count * 0.5); tiles = Math.ceil(tiles * 0.5); }
  if (burn > 0) tiles = Math.ceil(tiles * 0.75);
  const bp = [P.charStoneA, P.charStoneB, P.charStoneC, P.charStoneD];
  for (let i = 0; i < count; i += 1) {
    const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd());
    const x = cx + Math.cos(a) * rx * rr, z = cz + Math.sin(a) * rz * rr;
    const mound = Math.max(0.0, 1 - rr) * yMax;
    const s = burn > 0
      ? small * 0.85 + Math.pow(rnd(), 1.5) * (big - small) * (0.5 + 0.5 * (1 - rr))
      : small + rnd() * (big - small) * (0.55 + 0.45 * (1 - rr));
    const y = mound * 0.55 + s * 0.35;
    if (rnd() < 0.62) {
      if (burn > 0) {
        const r = rnd();
        const base = r < 0.14 ? P.charStoneD : r < 0.36 ? P.charStoneA : r < 0.74 ? P.charStoneB : P.charStoneC;
        const c = vary(mixc(base, P.soot, rnd() * 0.3), rnd, 0.07);
        addStone(mesh, rnd, { center: [x, y, z], size: [s * (0.8 + rnd() * 0.5), s * (0.5 + rnd() * 0.35), s * (0.7 + rnd() * 0.5)], color: c, rotY: rnd() * 180, tiltX: (rnd() - 0.5) * 30, tiltZ: (rnd() - 0.5) * 30, edgeMul: 1.07 });
      } else {
        addStone(mesh, rnd, { center: [x, y, z], size: [s * (0.8 + rnd() * 0.5), s * (0.55 + rnd() * 0.35), s * (0.7 + rnd() * 0.5)], rotY: rnd() * 180, tiltX: (rnd() - 0.5) * 30, tiltZ: (rnd() - 0.5) * 30, darken });
      }
    } else {
      const c = burn > 0
        ? mixc(pick([P.charStoneB, P.charStoneC, P.charStoneA], rnd()), P.soot, 0.35 + rnd() * 0.25)
        : mixc(vary(rnd() < 0.5 ? P.stone[0] : P.stone[2], rnd, 0.1), P.char, darken * 0.85);
      const rad = burn > 0 ? [s * 0.68, s * 0.42, s * 0.58] : [s * 0.62, s * 0.4, s * 0.55];
      addBlob(mesh, { center: [x, y, z], radii: rad, seg: 7, rings: 4, rot: [rnd() * 40, rnd() * 180, rnd() * 40], color: c, colorFn: (p, n) => scalec(c, 0.8 + 0.3 * clamp01(n[1] * 0.5 + 0.5)), jitter: () => 0.82 + rnd() * 0.34 });
    }
  }
  for (let i = 0; i < tiles; i += 1) {
    const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd());
    if (burn > 0) {
      const x = cx + Math.cos(a) * rx * 1.05 * rr, z = cz + Math.sin(a) * rz * 1.05 * rr;
      const r = rnd();
      const base = r < 0.12 ? mixc(P.roofTile, P.roofTileDark, 0.35) : r < 0.62 ? P.roofTileDark : mixc(P.roofTileDark, P.roofTile, 0.28);
      const c = vary(base, rnd, 0.1);
      const mound = Math.max(0, 1 - rr) * yMax;
      const ty = mound * 0.35 + 0.055 + rnd() * 0.06;
      addBox(mesh, { center: [x, ty, z], size: [0.13 + rnd() * 0.15, 0.048 + rnd() * 0.022, 0.15 + rnd() * 0.15], bevel: 0.024, color: mixc(c, P.soot, 0.3 + rnd() * 0.4), edgeColor: mixc(scalec(c, 1.06), P.soot, 0.5), basis: eulerBasis([(rnd() - 0.5) * 34, rnd() * 180, (rnd() - 0.5) * 34]) });
    } else {
      const x = cx + Math.cos(a) * rx * 1.15 * rr, z = cz + Math.sin(a) * rz * 1.15 * rr;
      const c = vary(rnd() < 0.4 ? P.roofTileDark : P.roofTile, rnd, 0.12);
      addBox(mesh, { center: [x, 0.05 + rnd() * 0.08, z], size: [0.2 + rnd() * 0.08, 0.07, 0.24 + rnd() * 0.08], bevel: 0.028, color: mixc(c, P.soot, 0.3 + rnd() * 0.45), basis: eulerBasis([(rnd() - 0.5) * 40, rnd() * 180, (rnd() - 0.5) * 40]) });
    }
  }
}

/** Dark interior ceiling board (hides the hollow shell when the roof is open / from the breach). */
function addAtticShade(mesh, { x0 = -halfW, x1 = halfW, z0 = -halfD, z1 = halfD, y = wallTop + 0.05, col = hex('#2a211a'), ribs = 3, axis = 'z' } = {}) {
  const c = col;
  // top face (seen from above through the roof hole) + underside (seen from inside through a breach)
  mesh.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], c);
  mesh.quad([x0, y - 0.03, z0], [x1, y - 0.03, z0], [x1, y - 0.03, z1], [x0, y - 0.03, z1], scalec(c, 0.6));
  for (let i = 0; i < ribs; i += 1) {
    const z = z0 + (i + 0.5) * ((z1 - z0) / ribs);
    addBeam(mesh, { from: [x0, y - 0.02, z], to: [x1, y - 0.02, z], width: 0.14, height: 0.18, bevel: 0.02, color: scalec(hex('#3a2b20'), 0.9) });
  }
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// STATE: INTACT
// ═════════════════════════════════════════════════════════════════════════════════════════════
function buildIntact() {
  const mesh = new ColourMesh();
  const rnd = rng(101);
  const tint = kitColor();
  const K = (name, place, extra = {}) => addKitLod(mesh, name, place, extra, tint);

  // --- walls: 2 bays front/back, 3 bays per side (interior floor is omitted while the door is shut) ---
  K('Wall_Plaster_Window_Wide_Round', { x: -1, y: floorY, z: halfD });          // front-left window
  K('Wall_Plaster_Door_Round', { x: 1, y: floorY, z: halfD });                  // front-right door
  K('Wall_UnevenBrick_Window_Wide_Round', { x: -1, y: floorY, z: -halfD, rotY: 180 }); // back-left window (stone)
  K('Wall_Plaster_WoodGrid', { x: 1, y: floorY, z: -halfD, rotY: 180 });        // back-right timber grid
  K('Wall_Plaster_Straight_Base', { x: halfW, y: floorY, z: -2, rotY: 90 });
  K('Wall_Plaster_Window_Wide_Round', { x: halfW, y: floorY, z: 0, rotY: 90 }); // right window
  K('Wall_Plaster_Straight', { x: halfW, y: floorY, z: 2, rotY: 90 });
  K('Wall_UnevenBrick_Straight', { x: -halfW, y: floorY, z: -2, rotY: -90 });
  K('Wall_Plaster_Straight', { x: -halfW, y: floorY, z: 0, rotY: -90 });
  K('Wall_Plaster_Window_Thin_Round', { x: -halfW, y: floorY, z: 2, rotY: -90 }); // left thin window

  mark(mesh, 'walls');
  // --- roof + gables ---
  K('Roof_RoundTiles_4x6', { x: 0, y: wallTop, z: 0 });
  K('Roof_Front_Brick4', { x: 0, y: wallTop, z: halfD });
  K('Roof_Front_Brick4', { x: 0, y: wallTop, z: -halfD, rotY: 180 });

  mark(mesh, 'roof+gables');
  // --- front window (pack frame + open shutters), back window (closed shutters) ---
  K('Window_Wide_Round1', { x: -1, y: floorY, z: halfD });
  K('WindowShutters_Wide_Round_Open', { x: -1, y: floorY, z: halfD });
  K('WindowShutters_Wide_Round_Closed', { x: -1, y: floorY, z: -halfD, rotY: 180 });
  // side windows: own glass + mullions + sill (cheap, reads well at distance)
  addGlassPane(mesh, { x: halfW + 0.02, y: floorY + 1.84, z: 0, w: 0.92, h: 1.05, rotY: 90, cols: 2, rows: 2 });
  addWindowFrame(mesh, rnd, { x: halfW + 0.02, y: floorY + 1.84, z: 0, w: 0.92, h: 1.05, rotY: 90 });
  addBox(mesh, { center: [halfW + 0.12, floorY + 1.28, 0], size: [0.2, 0.08, 1.18], bevel: 0.02, color: P.timberDark });
  addGlassPane(mesh, { x: -halfW - 0.02, y: floorY + 1.86, z: 2, w: 0.48, h: 0.95, rotY: -90, cols: 1, rows: 2 });
  addWindowFrame(mesh, rnd, { x: -halfW - 0.02, y: floorY + 1.86, z: 2, w: 0.48, h: 0.95, rotY: -90, frame: 0.085, depth: 0.12 });
  addBox(mesh, { center: [-halfW - 0.10, floorY + 1.36, 2], size: [0.2, 0.07, 0.78], bevel: 0.02, color: P.timberDark });

  mark(mesh, 'windows');
  // --- door: pack frame + worn plank door ---
  K('DoorFrame_Round_WoodDark', { x: 1, y: floorY, z: halfD });
  K('Door_4_Round', { x: 1 - 0.555, y: floorY + 0.01, z: halfD + 0.01 });
  mark(mesh, 'door');

  // --- chimney (pack shaft + our cap and pots) ---
  const chX = -1.08, chZ = -1.35, chY = wallTop + 1.12;
  K('Prop_Chimney', { x: chX, y: chY, z: chZ });
  buildChimneyTop(mesh, rnd, chX, chY + 3.18, chZ);

  mark(mesh, 'chimney');
  // --- our structural geometry ---
  buildPlinth(mesh, rnd, { courses: 2, skip: (side, along) => side === 'front' && along > 0.26 && along < 1.74 });
  mark(mesh, 'plinth');
  buildPostsAndBeams(mesh, rnd);
  mark(mesh, 'posts+beams');
  buildRoofTrim(mesh, rnd);
  mark(mesh, 'roof trim');

  // threshold + steps at the door
  addBox(mesh, { center: [1, 0.27, halfD + 0.05], size: [1.46, 0.17, 0.34], bevel: 0.03, color: vary(P.stone[2], rnd, 0.05) });
  addBox(mesh, { center: [1, 0.175, halfD + 0.33], size: [1.62, 0.17, 0.30], bevel: 0.03, color: vary(P.step, rnd, 0.05) });
  addBox(mesh, { center: [1, 0.085, halfD + 0.58], size: [1.86, 0.17, 0.30], bevel: 0.03, color: vary(P.stone[1], rnd, 0.05) });

  mark(mesh, 'steps');
  // window dressing + lantern
  buildFlowerBox(mesh, rnd, -1, floorY + 0.98, halfD);
  buildLantern(mesh, 1.74, floorY + 2.02, halfD);
  // small flower box on the right window too
  addBox(mesh, { center: [halfW + 0.20, floorY + 1.16, 0], size: [0.24, 0.2, 1.0], bevel: 0.025, color: vary(P.timber, rnd, 0.05) });
  for (let i = 0; i < 3; i += 1) {
    const c = vary(i % 2 ? P.leaf : P.leafLight, rnd, 0.1);
    addBlob(mesh, { center: [halfW + 0.21, floorY + 1.33 + rnd() * 0.04, -0.32 + i * 0.32], radii: [0.11, 0.11, 0.12], seg: 6, rings: 3, color: c, colorFn: (p, n) => scalec(c, 0.8 + 0.35 * clamp01(n[1] * 0.5 + 0.5)) });
    addDiamond(mesh, [halfW + 0.22, floorY + 1.43 + rnd() * 0.05, -0.32 + i * 0.32], 0.04, pick([P.flowerA, P.flowerB, P.flowerC], rnd()));
  }

  mark(mesh, 'window dressing');
  // --- clutter (grounded around the footprint, keeps roof/doors clear) ---
  K('Prop_Crate', { x: 2.62, y: 0.0, z: 2.55, rotY: 18 });
  addBarrel(mesh, rnd, -2.72, 2.3, { rot: 0.2 });
  addBench(mesh, rnd, 2.58, -0.25, 0);
  addWoodPile(mesh, rnd, -2.62, -1.0, { logs: 7, len: 0.66, r: 0.07, axis: 'x' });
  addPot(mesh, rnd, 0.22, 3.34, 0.85);
  addPot(mesh, rnd, 0.05, 3.56, 0.65, P.clayLight);
  // a leaning plank + shovel-ish pole by the right wall
  addBeam(mesh, { from: [2.42, 0.02, 0.9], to: [2.12, 2.05, 0.7], width: 0.05, height: 0.05, bevel: 0.01, color: vary(P.timberGrey, rnd, 0.08) });

  mark(mesh, 'clutter');
  return {
    mesh,
    height: ridgeTop + 0.72,
    colliders: [
      { center: [-1.0, 1.85, -3.0], size: [4.3, 3.7, 0.5] },   // back wall
      { center: [-2.0, 1.85, 0.0], size: [0.5, 3.7, 6.3] },    // left wall
      { center: [2.0, 1.85, 0.0], size: [0.5, 3.7, 6.3] },     // right wall
      { center: [-1.05, 1.85, 3.0], size: [2.15, 3.7, 0.5] },  // front wall, left of the door
      { center: [1.87, 1.85, 3.0], size: [0.5, 3.7, 0.5] },    // door jamb right
    ],
  };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// STATE: DAMAGED (same house, roof breach + side wall breach + scorching, hanging door)
// ═════════════════════════════════════════════════════════════════════════════════════════════
function buildDamaged() {
  const mesh = new ColourMesh();
  const rnd = rng(202);
  // damage focus points (world): roof hole at back-right, wall breach on the right side rear bay
  const hole = [1.25, wallTop + 2.05, -2.05];
  const breach = [halfW + 0.15, floorY + 1.35, -2.0];
  const tint = kitColor((col, mat, c) => {
    let out = col;
    const dRoof = vlen(vsub(c, hole));
    const dB = vlen(vsub(c, breach));
    out = scorchAt(hole, 1.9, 1)(out, mat, c);
    out = scorchAt(breach, 2.0, 1.0)(out, mat, c);
    if (mat === 'MI_RoundTiles' && dRoof < 2.8) out = mixc(out, P.soot, 0.35 * (1 - smooth(1.0, 2.8, dRoof)));
    if (dB < 1.2 && mat === 'MI_Plaster') out = mixc(out, P.plasterDirty, 0.4);
    return out;
  });
  const K = (name, place, extra = {}) => addKitLod(mesh, name, place, extra, tint);
  const holeRadius = (c) => {
    // ragged ellipsoid centred on the roof breach; hole grows toward the ridge
    const dx = (c[0] - hole[0]) / 1.22, dz = (c[2] - hole[2]) / 1.45, dy = (c[1] - hole[1]) / 1.05;
    const n = (hash3(c[0] * 2.1, c[1] * 2.1, c[2] * 2.1) - 0.5) * 0.5;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) + n < 1.0;
  };

  // floor visible through the wall breach
  for (const tx of [-1, 1]) for (const tz of [-2, 0, 2]) K('Floor_WoodDark', { x: tx, y: floorY, z: tz });

  // walls: everything intact except the right rear bay (breached)
  K('Wall_Plaster_Window_Wide_Round', { x: -1, y: floorY, z: halfD });
  K('Wall_Plaster_Door_Round', { x: 1, y: floorY, z: halfD });
  K('Wall_UnevenBrick_Window_Wide_Round', { x: -1, y: floorY, z: -halfD, rotY: 180 });
  K('Wall_Plaster_WoodGrid', { x: 1, y: floorY, z: -halfD, rotY: 180 });
  // right wall bay z=-2: only ragged lower stub + scorched splinters stay (cut by noise)
  K('Wall_Plaster_Straight_Base', { x: halfW, y: floorY, z: -2, rotY: 90 }, { filter: (c) => c[1] < floorY + 0.55 + 0.55 * hash3(c[2] * 4.1, 1.3, 2.2) && c[2] > -2.95 });
  K('Wall_Plaster_Window_Wide_Round', { x: halfW, y: floorY, z: 0, rotY: 90 });
  K('Wall_Plaster_Straight', { x: halfW, y: floorY, z: 2, rotY: 90 });
  K('Wall_UnevenBrick_Straight', { x: -halfW, y: floorY, z: -2, rotY: -90 });
  K('Wall_Plaster_Straight', { x: -halfW, y: floorY, z: 0, rotY: -90 });
  K('Wall_Plaster_Window_Thin_Round', { x: -halfW, y: floorY, z: 2, rotY: -90 });

  // roof with ragged hole
  K('Roof_RoundTiles_4x6', { x: 0, y: wallTop, z: 0 }, { filter: (c) => !holeRadius(c) });
  K('Roof_Front_Brick4', { x: 0, y: wallTop, z: halfD });
  K('Roof_Front_Brick4', { x: 0, y: wallTop, z: -halfD, rotY: 180 }, { filter: (c) => !(c[0] > 0.1 && c[0] < 1.9 && c[1] > wallTop + 1.4 && c[2] < -2.8 + 0.3) });
  addAtticShade(mesh, { y: wallTop + 0.06, col: hex('#241c17') });

  // front window intact; back window shutter closed; side windows as intact
  K('Window_Wide_Round1', { x: -1, y: floorY, z: halfD });
  K('WindowShutters_Wide_Round_Open', { x: -1, y: floorY, z: halfD });
  K('WindowShutters_Wide_Round_Closed', { x: -1, y: floorY, z: -halfD, rotY: 180 });
  addGlassPane(mesh, { x: halfW + 0.02, y: floorY + 1.84, z: 0, w: 0.92, h: 1.05, rotY: 90, cols: 2, rows: 2 });
  addWindowFrame(mesh, rnd, { x: halfW + 0.02, y: floorY + 1.84, z: 0, w: 0.92, h: 1.05, rotY: 90 });
  addBox(mesh, { center: [halfW + 0.12, floorY + 1.28, 0], size: [0.2, 0.08, 1.18], bevel: 0.02, color: P.timberDark });
  addGlassPane(mesh, { x: -halfW - 0.02, y: floorY + 1.86, z: 2, w: 0.48, h: 0.95, rotY: -90, cols: 1, rows: 2 });
  addWindowFrame(mesh, rnd, { x: -halfW - 0.02, y: floorY + 1.86, z: 2, w: 0.48, h: 0.95, rotY: -90, frame: 0.085, depth: 0.12 });
  addBox(mesh, { center: [-halfW - 0.10, floorY + 1.36, 2], size: [0.2, 0.07, 0.78], bevel: 0.02, color: P.timberDark });

  // door: hanging open on its lower hinge, swung outward ~42°
  K('DoorFrame_Round_WoodDark', { x: 1, y: floorY, z: halfD });
  {
    // hinge at left edge of door opening (x=0.44, z=halfD+0.08); rotate the pack door about it
    const hingeX = 0.44, pivotZ = halfD + 0.08;
    const ang = -42 * DEG, c = Math.cos(ang), s = Math.sin(ang);
    const local = (p) => {
      // pack door local geometry spans x -0.04..1.07 (hinge near x=0), so shift by -0.0 → hinge at local x=0
      const lx = p[0], lz = p[2];
      return [hingeX + lx * c + lz * s, floorY + 0.02 + p[1] - 0.04 * (lx / 1.1), pivotZ - lx * s + lz * c];
    };
    // addKit has no arbitrary placement fn; map kitTris through the hinge rotation
    const tris = kitTris('Door_4_Round');
    const fn = local;
    for (const t of tris) {
      const [a, b, cc] = t.p.map(fn);
      mesh.tri(a, b, cc, tint(t.c, t.mat, vmul(vadd(vadd(a, b), cc), 1 / 3)));
    }
  }

  // chimney intact
  const chX = -1.08, chZ = -1.35, chY = wallTop + 1.12;
  K('Prop_Chimney', { x: chX, y: chY, z: chZ });
  buildChimneyTop(mesh, rnd, chX, chY + 3.18, chZ);

  // plinth, posts and beams: intact except fire-damaged right rear corner
  buildPlinth(mesh, rnd, { courses: 2, skip: (side, along) => side === 'front' && along > 0.26 && along < 1.74 });
  buildPostsAndBeams(mesh, rnd, { postTilt: { '1,-1': [2.5, -2.0] } });
  buildRoofTrim(mesh, rnd, { burnZ: -2.05, moss: false });

  // threshold + steps
  addBox(mesh, { center: [1, 0.27, halfD + 0.05], size: [1.46, 0.17, 0.34], bevel: 0.03, color: vary(P.stone[2], rnd, 0.05) });
  addBox(mesh, { center: [1, 0.175, halfD + 0.33], size: [1.62, 0.17, 0.30], bevel: 0.03, color: vary(P.step, rnd, 0.05) });
  addBox(mesh, { center: [1, 0.085, halfD + 0.58], size: [1.86, 0.17, 0.30], bevel: 0.03, color: vary(P.stone[1], rnd, 0.05) });
  buildFlowerBox(mesh, rnd, -1, floorY + 0.98, halfD);
  buildLantern(mesh, 1.74, floorY + 2.02, halfD);

  // exposed charred rafters + broken ridge inside the roof hole
  const burn = (p) => mixc(vary(P.timberDark, rnd, 0.06), P.char, 0.75 + 0.2 * clamp01(vlen(vsub(p, hole)) / 1.2));
  // two surviving half rafters on the right slope, splintered ends
  for (const [z, reach] of [[-1.55, 2.35], [-2.15, 1.55], [-2.75, 2.15]]) {
    const xEnd = reach, yEnd = roofSurfaceY(xEnd) - 0.12;
    addBeam(mesh, { from: [0.10, ridgeTop - 0.16, z], to: [xEnd, yEnd, z], width: 0.12, height: 0.16, bevel: 0.022, color: burn([xEnd, yEnd, z]) });
    // splintered tip
    addSpike(mesh, { at: [xEnd, yEnd, z], dir: [0.9, -0.5, 0.05], len: 0.28, r: 0.055, sides: 4, color: P.charMid });
  }
  // a couple of rafters on the left slope kept bare near the hole
  for (const [z, xEnd] of [[-1.7, -1.6], [-2.4, -2.45]]) {
    const yEnd = roofSurfaceY(xEnd) - 0.12;
    addBeam(mesh, { from: [-0.08, ridgeTop - 0.16, z], to: [xEnd, yEnd, z], width: 0.12, height: 0.16, bevel: 0.022, color: burn([xEnd, yEnd, z]) });
    addSpike(mesh, { at: [xEnd, yEnd, z], dir: [-0.9, -0.5, 0.05], len: 0.26, r: 0.05, sides: 4, color: P.charMid });
  }
  // ridge stub broken off inside the hole + dangling charred purlin
  addSpike(mesh, { at: [0, ridgeTop - 0.1, -3.3], dir: [0.05, -0.1, 1], len: 0.95, r: 0.085, sides: 6, color: P.charMid });
  addSpike(mesh, { at: [0, ridgeTop - 0.1, -3.3], dir: [0.25, -0.25, 1], len: 1.0, r: 0.08, sides: 6, color: P.char });

  // breach on the right wall: broken studs + plaster chunk + fallen stones/roof tiles
  for (const [bz, h, lx] of [[-2.82, 2.35, 0], [-2.05, 1.85, 1], [-1.3, 1.42, -1]]) {
    addBeam(mesh, { from: [halfW + 0.06, floorY + 0.28, bz], to: [halfW + 0.04 + lx * 0.06, floorY + 0.28 + h, bz + lx * 0.1], width: 0.11, height: 0.15, bevel: 0.018, color: mixc(P.timberDark, P.char, 0.45) });
    addSpike(mesh, { at: [halfW + 0.04 + lx * 0.06, floorY + 0.28 + h, bz + lx * 0.1], dir: [0.05, 1, lx * 0.2], len: 0.16, r: 0.05, sides: 4, color: P.charMid });
  }
  addBox(mesh, { center: [halfW + 0.10, floorY + 0.52, -2.0], size: [0.16, 0.2, 0.42], bevel: 0.03, color: mixc(P.plasterDirty, P.char, 0.35), basis: eulerBasis([0, 0, 14]) });
  addRubblePile(mesh, rnd, { cx: 2.75, cz: -2.0, rx: 0.6, rz: 0.95, count: 9, yMax: 0.35, big: 0.26, small: 0.11, darken: 0.45, tiles: 0 });
  // fallen roof tiles under the hole (right-back corner outside) + a scatter along the right wall
  addRubblePile(mesh, rnd, { cx: 1.65, cz: -3.35, rx: 0.75, rz: 0.55, count: 5, yMax: 0.2, big: 0.2, small: 0.1, darken: 0.5, tiles: 9 });
  addRubblePile(mesh, rnd, { cx: 2.62, cz: -0.9, rx: 0.4, rz: 0.7, count: 0, yMax: 0.1, big: 0.2, small: 0.1, darken: 0.55, tiles: 3 });
  // splintered rafter tips poking from the hole's right rim
  for (const [sz, dir] of [[-1.35, [0.85, -0.4, 0.2]], [-2.6, [0.8, -0.5, -0.15]]]) {
    const xe = 1.75, ye = roofSurfaceY(xe) - 0.1;
    addSpike(mesh, { at: [xe, ye, sz], dir, len: 0.3, r: 0.05, sides: 4, color: P.charMid });
  }
  // interior furniture fragment visible through the breach: a broken trestle table
  addBox(mesh, { center: [0.55, floorY + 0.74, -1.95], size: [1.5, 0.07, 0.62], bevel: 0.02, color: P.timberDark, basis: eulerBasis([0, 8, -9]) });
  addBox(mesh, { center: [1.05, floorY + 0.36, -1.75], size: [0.09, 0.74, 0.5], bevel: 0.018, color: P.timberDark, basis: eulerBasis([0, 8, 4]) });

  // clutter: crate toppled, barrel still standing, bench knocked askew
  K('Prop_Crate', { x: 2.82, y: 0.36, z: 2.5, rotY: 24 });
  addBarrel(mesh, rnd, -2.72, 2.35, { rot: 0.2 });
  // toppled crate under it
  addBox(mesh, { center: [2.86, 0.18, 2.96], size: [0.7, 0.34, 0.8], bevel: 0.03, color: P.timber, basis: eulerBasis([0, 24, 0]) });
  addBench(mesh, rnd, 2.62, -0.3, 6);
  addWoodPile(mesh, rnd, -2.62, -1.0, { logs: 8, len: 0.66, r: 0.068, axis: 'x' });

  return {
    mesh,
    height: ridgeTop + 0.72,
    colliders: [
      { center: [-1.0, 1.85, -3.0], size: [4.3, 3.7, 0.5] },   // back wall
      { center: [-2.0, 1.85, 0.0], size: [0.5, 3.7, 6.3] },    // left wall
      { center: [2.0, 1.85, 1.0], size: [0.5, 3.7, 4.3] },     // right wall (front 2 bays)
      { center: [2.05, 1.1, -2.0], size: [0.7, 1.9, 1.6] },    // breached right bay: low stub blocks walking
      { center: [-1.05, 1.85, 3.0], size: [2.15, 3.7, 0.5] },  // front wall, left of the door
      { center: [1.87, 1.85, 3.0], size: [0.5, 3.7, 0.5] },    // door jamb right
    ],
  };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// STATE: DESTROYED (collapsed ruin + rubble, same footprint)
// ═════════════════════════════════════════════════════════════════════════════════════════════

/**
 * Grounded collapsed roof plane built from scratch (same weathered red-brown tile language as the
 * kit roof, but no floating kit slices): a thin charred deck slab carrying rows of rounded tile
 * ridges running down-slope with jagged broken ends/rows, plus charred rafters under it poking
 * past the high edge. `lowX/lowZ` is the centre of the ground-touching low edge; the plane rises
 * `run` metres horizontally along `ascentDeg` at `leanDeg` from horizontal; lowest vertex is
 * shifted to `groundY`.
 */
function addGroundedRoofPlane(mesh, rnd, { lowX, lowZ, run, width, leanDeg, ascentDeg, groundY = 0.03, rowW = 0.235, rowH = 0.075, sootFn = null, charSoot = 0.16, edgeJag = 0.22, rafters = 2, crossFall = 0.045 }) {
  const lean = leanDeg * DEG, asc = ascentDeg * DEG;
  const dx = Math.cos(asc), dz = Math.sin(asc);
  const wx = -dz, wz = dx;
  const L = run / Math.cos(lean);
  const sinL = Math.sin(lean), cosL = Math.cos(lean);
  const W = (u, v, h = 0) => [
    lowX + dx * u * cosL + wx * v - dx * sinL * h,
    u * sinL + v * crossFall + cosL * h,
    lowZ + dz * u * cosL + wz * v - dz * sinL * h,
  ];
  const nrm = [-dx * sinL, cosL, -dz * sinL];
  const along = [dx * cosL, sinL, dz * cosL];
  const across = [wx, 0, wz];
  const tmp = new ColourMesh();
  const emitTri = (a, b, c, col, out) => {
    if (vdot(vcross(vsub(b, a), vsub(c, a)), out) < 0) tmp.tri(a, c, b, col); else tmp.tri(a, b, c, col);
  };
  const emitQuad = (a, b, c, d, col, out) => { emitTri(a, b, c, col, out); emitTri(a, c, d, col, out); };
  const tileCol = (cen) => {
    const n = hash3(cen[0] * 2.7 + 1, cen[2] * 2.7, 7.3);
    const base = n < 0.18 ? mixc(P.roofTileDark, P.roofTileGrey, 0.4) : mixc(P.roofTileDark, P.roofTile, clamp01(0.02 + n * 0.34));
    const v = 0.72 + 0.22 * hash3(cen[0] * 5.1, cen[2] * 5.1, cen[1] * 5.1);
    let soot = charSoot + 0.24 * hash3(cen[0] * 3.3 + 2, cen[2] * 3.3, cen[1] * 3.3);
    if (sootFn) soot += 0.55 * sootFn(cen);
    return mixc(scalec(base, v), P.soot, clamp01(soot));
  };
  // charred deck slab (dark charred underside + edge, sooty tile-brown top between the ridges)
  {
    const cChar = mixc(mixc(P.char, P.soot, 0.42), P.charMid, 0.25);
    const cTop = mixc(P.charStoneB, P.roofTileDark, 0.3);
    addBeam(tmp, { from: W(0.03, 0, -0.045), to: W(L - 0.03, 0, -0.045), width: width * 0.96, height: 0.075, bevel: 0.014, color: (f) => (f.axis === 1 && f.s > 0 ? cTop : cChar), up: nrm });
  }
  // tile ridges: rows running down-slope, split into ~0.5-0.85 m lengths with jagged row ends
  const nRows = Math.max(3, Math.round(width / rowW));
  const rw = width / nRows;
  for (let i = 0; i < nRows; i += 1) {
    const edgeRow = i === 0 || i === nRows - 1 || i === 1 || i === nRows - 2;
    const vC = -width / 2 + (i + 0.5) * rw + (rnd() - 0.5) * 0.02;
    const u0 = 0.02 + rnd() * edgeJag * (edgeRow ? 1.25 : 0.7);
    const u1 = L - 0.04 - rnd() * edgeJag * (edgeRow ? 1.3 : 0.85) - (edgeRow ? edgeJag * 0.75 : 0);
    let u = u0;
    while (u < u1 - 0.12) {
      const segLen = 0.42 + rnd() * 0.44;
      const uEnd = Math.min(u1, u + segLen);
      if (uEnd - u > 0.12 && !(rnd() < 0.07 && !edgeRow)) {
        const cen = W((u + uEnd) / 2, vC, rowH * 0.5);
        const col = scalec(tileCol(cen), 0.78 + rnd() * 0.28);
        const h = rowH * (0.72 + rnd() * 0.46);
        const w = rw * 0.86 * (0.86 + rnd() * 0.22);
        const p = (uu, vv, hh) => W(uu, vC + vv, hh);
        const outL = vnorm(vadd(nrm, vmul(across, -0.8)));
        const outR = vnorm(vadd(nrm, vmul(across, 0.8)));
        emitQuad(p(u, -w / 2, 0), p(uEnd, -w / 2, 0), p(uEnd, -w * 0.22, h), p(u, -w * 0.22, h), scalec(col, 0.76), outL);
        emitQuad(p(u, -w * 0.22, h), p(uEnd, -w * 0.22, h), p(uEnd, w * 0.22, h), p(u, w * 0.22, h), scalec(col, 0.93), nrm);
        emitQuad(p(u, w * 0.22, h), p(uEnd, w * 0.22, h), p(uEnd, w / 2, 0), p(u, w / 2, 0), scalec(col, 0.84), outR);
        emitQuad(p(u, -w / 2, 0), p(u, -w * 0.22, h), p(u, w * 0.22, h), p(u, w / 2, 0), scalec(col, 0.72), vmul(along, -1));
        emitQuad(p(uEnd, -w / 2, 0), p(uEnd, -w * 0.22, h), p(uEnd, w * 0.22, h), p(uEnd, w / 2, 0), scalec(col, 0.88), along);
      }
      u = uEnd + 0.012 + rnd() * 0.014;
    }
  }
  // attached charred rafters under the deck, poking out past the high edge (no floating ends)
  for (let r = 0; r < rafters; r += 1) {
    const v = -width / 2 + (r + 0.5) * (width / rafters) + (rnd() - 0.5) * 0.12;
    const over = 0.1 + rnd() * 0.16;
    const a = W(0.02, v, -0.115), b = W(L + over, v, -0.115);
    addBeam(tmp, { from: a, to: b, width: 0.085, height: 0.11, bevel: 0.014, color: mixc(mixc(P.timberDark, P.char, 0.75), P.soot, 0.22 + rnd() * 0.25), up: nrm });
  }
  // ground the plane: shift so its lowest vertex sits at groundY
  const b = meshBounds(tmp);
  const dy = groundY - b.min[1];
  for (const t of tmp.tris) mesh.tri([t.v[0][0], t.v[0][1] + dy, t.v[0][2]], [t.v[1][0], t.v[1][1] + dy, t.v[1][2]], [t.v[2][0], t.v[2][1] + dy, t.v[2][2]], t.c[0]);
  // world accessor on the grounded plane (u along slope 0..L, v across, h normal offset)
  return { at: (u, v, h = 0) => { const p = W(u, v, h); return [p[0], p[1] + dy, p[2]]; }, L, nrm };
}

function buildDestroyed() {
  const mesh = new ColourMesh();
  const rnd = rng(303);
  const charCol = () => mixc(vary(P.timberDark, rnd, 0.06), P.char, 0.78);
  const tint = kitColor((col, mat, c) => {
    // heavy char/soot grade on the surviving stubs: dark grey -> umber -> black core, never
    // cleaner/brighter than the intact plaster; scorch intensifies at the SAME centres as damaged
    const rise = smooth(floorY + 0.1, floorY + 1.35, c[1]);
    let out = mixc(scalec(col, 0.44), mixc(P.char, P.sootUmber, 0.4), clamp01(0.9 + 0.08 * hash3(c[0] * 1.9, c[1] * 1.4, c[2] * 1.9) + 0.05 * rise) * 0.96);
    out = mixc(out, P.soot, 0.32 * clamp01(hash3(c[0] * 3.3 + 1, c[2] * 3.3, 4.1) + 0.3 * rise));
    out = scalec(out, 0.82 + 0.26 * hash3(c[0] * 6.3 + 2, c[1] * 6.1, c[2] * 6.7));
    out = scorchAt([halfW + 0.15, floorY + 1.35, -2.0], 2.2, 1)(out, mat, c);
    out = scorchAt([1.25, wallTop + 0.6, -2.05], 2.4, 0.95)(out, mat, c);
    out = scorchAt([-1.15, 1.5, -1.6], 1.35, 0.85)(out, mat, c);
    return out;
  });
  const K = (name, place, extra = {}) => addKitLod(mesh, name, place, extra, tint);
  // frozen ragged height field for the surviving wall stubs
  const stubH = (x, z) => 0.62 + 0.42 * hash3(x * 1.7 + 3, 2.2, z * 1.7) + 0.30 * hash3(x * 4.3, 5.1, z * 4.3) + 0.42 * smooth(-1.0, -3.0, z);

  // walls cut to the height field: the old centroid filter let big apex triangles poke up to 3.3 m
  // (upright plaster "tombstone" slabs), so every kit triangle is clipped at its cut height instead.
  const wallCuts = [];
  function cutWall(name, place, cutFn, dress = null, colorFn = tint, bandH = 0.42, yBase = floorY - 0.12) {
    const fn = placement(place);
    const pts = [];
    const clipY = (poly, lim, above) => {
      const out = [];
      for (let i = 0; i < poly.length; i += 1) {
        const a = poly[i], b = poly[(i + 1) % poly.length];
        const da = above ? lim - a[1] : a[1] - lim;
        const db = above ? lim - b[1] : b[1] - lim;
        if (da <= 0) out.push(a);
        if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
          const k = da / (da - db);
          out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]);
        }
      }
      return out;
    };
    for (const t of kitTris(name)) {
      const poly = t.p.map(fn);
      const cen = vmul(vadd(vadd(poly[0], poly[1]), poly[2]), 1 / 3);
      const cut = cutFn(cen);
      if (cut === null) continue;
      // clip at the height-field cut and collect the cut-edge samples
      const clippedPoly = [];
      for (let i = 0; i < poly.length; i += 1) {
        const a = poly[i], b = poly[(i + 1) % poly.length];
        const da = a[1] - cut, db = b[1] - cut;
        if (da <= 0) clippedPoly.push(a);
        if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
          const k = da / (da - db);
          const ip = [a[0] + (b[0] - a[0]) * k, cut, a[2] + (b[2] - a[2]) * k];
          clippedPoly.push(ip);
          pts.push(ip);
        }
      }
      if (clippedPoly.length < 3) continue;
      // slice into ~0.42 m horizontal bands so the soot/umber gradient varies up each panel
      const topY = Math.max(...clippedPoly.map((p) => p[1]));
      for (let ya = yBase; ya < topY; ya += bandH) {
        let strip = clipY(clippedPoly, ya, true);
        if (strip.length >= 3) strip = clipY(strip, ya + bandH, false);
        if (strip.length < 3) continue;
        for (let i = 1; i + 1 < strip.length; i += 1) {
          const p0 = strip[0], p1 = strip[i], p2 = strip[i + 1];
          const cc = vmul(vadd(vadd(p0, p1), p2), 1 / 3);
          mesh.tri(p0, p1, p2, colorFn(t.c, t.mat, cc));
        }
      }
    }
    if (dress) wallCuts.push({ place, pts, dress });
  }
  // back wall (back-left tallest, back-right plaster stub) + left wall stubs + low front/right strips
  cutWall('Wall_UnevenBrick_Straight', { x: -1, y: floorY, z: -halfD, rotY: 180 }, (c) => floorY + stubH(c[0], c[2]) + 0.25, { stones: 3, studs: 2, streaks: 2 });
  cutWall('Wall_Plaster_Straight_Base', { x: 1, y: floorY, z: -halfD, rotY: 180 }, (c) => floorY + stubH(c[0], c[2]) - 0.30, { stones: 3, studs: 2, streaks: 2 });
  cutWall('Wall_UnevenBrick_Straight', { x: -halfW, y: floorY, z: -2, rotY: -90 }, (c) => floorY + stubH(c[0], c[2]) + 0.05, { stones: 3, studs: 1, streaks: 2 });
  cutWall('Wall_Plaster_Straight', { x: -halfW, y: floorY, z: 0, rotY: -90 }, (c) => floorY + stubH(c[0], c[2]) - 0.35, { stones: 2, studs: 1, streaks: 2 });
  cutWall('Wall_Plaster_Straight', { x: -halfW, y: floorY, z: 2, rotY: -90 }, (c) => floorY + 0.35 + 0.30 * hash3(c[2] * 3.7, 1.1, 0.4), { stones: 2, studs: 0, streaks: 1 });
  cutWall('Wall_Plaster_Straight', { x: -1, y: floorY, z: halfD }, (c) => floorY + 0.30 + 0.35 * hash3(c[0] * 3.1, 2.7, 1.2), { stones: 2, studs: 0, streaks: 0 });
  cutWall('Wall_Plaster_Straight', { x: halfW, y: floorY, z: 2, rotY: 90 }, (c) => (c[2] > 1.2 ? floorY + 0.25 + 0.25 * hash3(c[2] * 4.1, 2.2, 0.7) : null), { stones: 2, studs: 0, streaks: 1 });
  mark(mesh, 'walls');

  // dress the ragged cut tops: embedded brick core + charred stud ends + soot streaks on the face
  for (const w of wallCuts) {
    const p = w.place, ry = ((p.rotY ?? 0) % 360 + 360) % 360;
    const alongX = ry === 0 || ry === 180;
    const key = (pt) => (alongX ? pt[0] : pt[2]);
    const sorted = [...w.pts].sort((a, b) => key(a) - key(b));
    const used = [];
    for (const pt of sorted) {
      if (used.some((u) => Math.hypot(u[0] - pt[0], u[2] - pt[2]) < 0.36)) continue;
      used.push(pt);
    }
    for (const pt of used.slice(0, w.dress.stones)) {
      const bc = mixc(P.charStoneC, rnd() < 0.35 ? hex('#4a281d') : P.soot, 0.35 + rnd() * 0.25);
      addStone(mesh, rnd, { center: [pt[0], pt[1] - 0.05, pt[2]], size: alongX ? [0.24, 0.1, 0.18] : [0.18, 0.1, 0.24], color: vary(bc, rnd, 0.08), rotY: (rnd() - 0.5) * 18, tiltX: (rnd() - 0.5) * 22, tiltZ: (rnd() - 0.5) * 22, edgeMul: 1.03 });
    }
    for (let k = 0; k < w.dress.studs && used.length > 0; k += 1) {
      const pt = used[Math.min(used.length - 1, Math.floor((k + 0.25) * used.length / Math.max(1, w.dress.studs)))];
      addBox(mesh, { center: [pt[0], pt[1] + 0.09, pt[2]], size: [0.1, 0.34, 0.1], bevel: 0.014, color: charCol(), basis: eulerBasis([(rnd() - 0.5) * 10, rnd() * 80, (rnd() - 0.5) * 10]) });
    }
    const inSign = alongX ? -Math.sign(p.z || 1) : -Math.sign(p.x || 1);
    const faceC = alongX ? (p.z ?? 0) + inSign * 0.30 : (p.x ?? 0) + inSign * 0.30;
    for (let k = 0; k < w.dress.streaks && used.length > 0; k += 1) {
      const pt = used[Math.min(used.length - 1, Math.floor((k + 0.5) * used.length / Math.max(1, w.dress.streaks)))];
      const h = Math.max(0.22, pt[1] - floorY - 0.06);
      const cy = floorY + h / 2;
      const c = mixc(P.soot, P.char, 0.25 + rnd() * 0.35);
      if (alongX) addBox(mesh, { center: [pt[0], cy, faceC], size: [0.19 + rnd() * 0.06, h, 0.03], bevel: 0, color: c, basis: eulerBasis([0, 0, (rnd() - 0.5) * 5]) });
      else addBox(mesh, { center: [faceC, cy, pt[2]], size: [0.03, h, 0.19 + rnd() * 0.06], bevel: 0, color: c, basis: eulerBasis([(rnd() - 0.5) * 5, 0, 0]) });
    }
  }
  mark(mesh, 'wall dress');

  // ── collapsed roof planes: 3 grounded patches from the kit roof, leaning 25-27 deg on the stubs
  // and rubble field (tile-side up, weathered red-brown rows, charred underside + attached rafters)
  const roofSoot = (c) => {
    const dHole = vlen([c[0] - 1.25, c[1] - 1.2, c[2] + 2.05]);
    const dBreach = vlen([c[0] - 2.1, c[1] - 0.7, c[2] + 2.0]);
    return Math.max(1 - smooth(0.35, 2.1, dHole), 0.9 * (1 - smooth(0.3, 1.7, dBreach)));
  };
  {
    // A — left-slope remnant: low edge on the rubble near centre, high edge leaning into the
    // surviving back-left wall corner (27 deg)
    const pA = addGroundedRoofPlane(mesh, rnd, { lowX: -0.25, lowZ: -0.68, run: 1.68, width: 2.25, leanDeg: 27, ascentDeg: -123, groundY: 0.03, sootFn: roofSoot, charSoot: 0.16, rafters: 2 });
    // B — right-slope section torn from the damage-side roof hole, lying over the rear rubble and
    // propped on broken studs at its high edge (26 deg)
    const pB = addGroundedRoofPlane(mesh, rnd, { lowX: 0.62, lowZ: -0.5, run: 1.55, width: 2.15, leanDeg: 26, ascentDeg: -70, groundY: 0.035, sootFn: roofSoot, charSoot: 0.24, edgeJag: 0.3, rafters: 2 });
    // C — smaller front-right eave section dropped over the front rubble (25 deg)
    const pC = addGroundedRoofPlane(mesh, rnd, { lowX: 2.38, lowZ: 2.62, run: 1.15, width: 1.75, leanDeg: 25, ascentDeg: -135, groundY: 0.03, sootFn: roofSoot, charSoot: 0.2, edgeJag: 0.3, rafters: 2 });
    // broken charred stubs propping the high edges on the ground/rubble (no hovering sheet):
    // B high edge (two posts), A far corner post, C centre post under the high edge
    const propStub = (pt, w = 0.13, lean = 4) => {
      const h = Math.max(0.22, pt[1] - 0.02);
      addBox(mesh, { center: [pt[0], h / 2, pt[2]], size: [w, h, w], bevel: 0.018, color: charCol(), basis: eulerBasis([lean * 0.6, rnd() * 90, lean * 0.5]) });
      addSpike(mesh, { at: [pt[0], h, pt[2]], dir: [(rnd() - 0.5) * 0.3, 1, (rnd() - 0.5) * 0.3], len: 0.18, r: w * 0.42, sides: 4, color: P.charMid, phase: rnd() });
    };
    propStub(pB.at(pB.L - 0.12, 0.72, -0.12));
    propStub(pB.at(pB.L - 0.16, -0.82, -0.12));
    propStub(pA.at(pA.L - 0.12, -0.86, -0.12));
    propStub(pC.at(pC.L - 0.12, 0.1, -0.12), 0.12, -5);
  }
  mark(mesh, 'roof planes');

  // charred roof-floor joists spanning the open ruin + partial floor boards at the back
  for (const z of [-1.9, -0.7, 0.5]) addBeam(mesh, { from: [-halfW + 0.1, floorY - 0.02, z], to: [halfW - 0.1, floorY - 0.02, z], width: 0.11, height: 0.14, bevel: 0.018, color: mixc(P.timberDark, P.char, 0.62) });
  for (let i = 0; i < 6; i += 1) addBox(mesh, { center: [-1.5 + (rnd() - 0.5) * 0.14, floorY + 0.075, -2.72 + i * 0.33], size: [0.95 + rnd() * 0.12, 0.04, 0.30], bevel: 0.012, color: mixc(vary(P.plankPale, rnd, 0.06), P.char, 0.72), basis: eulerBasis([0, (rnd() - 0.5) * 3, (rnd() - 0.5) * 2.5]) });

  // chimney stump: grounded shaft snapped off ~2.2 m up (jagged cut), broken top stones
  const chX = -1.15, chZ = -1.6, chY = 0.02, chCut = 2.22;
  cutWall('Prop_Chimney', { x: chX, y: chY, z: chZ, rotY: 0 }, (c) => chCut + 0.2 * hash3(c[0] * 5.7, 3.3, c[2] * 5.1), null, tint, 0.45, 0.0);
  buildChimneyTop(mesh, rnd, chX, chCut + 0.06, chZ, { ruined: true, charred: 0.8 });
  // broken stone base course seating the chimney on the ground
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    addStone(mesh, rnd, { center: [chX + Math.cos(a) * 0.42, 0.11, chZ + Math.sin(a) * 0.42], size: [0.34, 0.2, 0.24], color: mixc(P.charStoneB, P.charStoneC, 0.5), rotY: a * 57, edgeMul: 1.05 });
  }
  // charred brick lips poking past the snap line so the cut reads broken, not sliced
  for (const [ox, oz, h] of [[-0.3, 0.22, 0.3], [0.26, -0.3, 0.22], [0.05, 0.34, 0.16]]) {
    addStone(mesh, rnd, { center: [chX + ox, chCut + h / 2 - 0.04, chZ + oz], size: [0.2, h, 0.16], color: vary(mixc(P.charStoneC, rnd() < 0.4 ? hex('#4a2a1e') : P.charStoneD, 0.35), rnd, 0.08), rotY: (rnd() - 0.5) * 24, tiltX: (rnd() - 0.5) * 16, tiltZ: (rnd() - 0.5) * 16, edgeMul: 1.04 });
  }
  // exposed charred brick courses on the back exterior face so the outside wall is not one flat slab
  for (const [bx, by, bw, bh] of [[-1.5, 0.75, 0.3, 0.14], [-0.75, 1.15, 0.26, 0.13], [0.35, 0.95, 0.32, 0.14], [1.15, 1.25, 0.24, 0.12], [1.55, 0.7, 0.28, 0.13]]) {
    addStone(mesh, rnd, { center: [bx, by, -halfD - 0.075], size: [bw, bh, 0.12], color: vary(mixc(P.charStoneC, rnd() < 0.5 ? P.charStoneD : P.soot, 0.35), rnd, 0.1), rotY: (rnd() - 0.5) * 8, tiltX: (rnd() - 0.5) * 12, tiltZ: (rnd() - 0.5) * 16, edgeMul: 1.06 });
  }
  // chimney stump: charred streaks down its faces so the snapped shaft reads burned, not boxed
  for (const [ox, sy, sh] of [[-0.2, 1.35, 0.95], [0.22, 1.15, 0.75]]) {
    addBox(mesh, { center: [chX + ox, sy, chZ + 0.47], size: [0.2, sh, 0.025], bevel: 0, color: mixc(P.soot, P.char, 0.35 + rnd() * 0.3) });
  }
  addBox(mesh, { center: [chX + 0.47, 1.4, chZ - 0.1], size: [0.025, 0.9, 0.22], bevel: 0, color: mixc(P.soot, P.char, 0.4) });

  // foundation: mostly intact plinth, with missing stones and charred gaps
  buildPlinth(mesh, rnd, {
    courses: 2,
    darken: 0.25,
    burn: 1,
    gapMask: (side, along, course) => {
      if (course < 0) return (side === 'right' && along > -0.4) || (side === 'front' && along > 0.2); // no mortar core on the collapsed walls
      const n = hash3(along * 2.3 + (side.length * 7), course * 3.1, 4.2);
      if (side === 'right') return along > -0.6 || n > 0.35;
      if (side === 'front') return along > 0.1 || (along > -1.4 && n > 0.55);
      if (side === 'left') return n > 0.72 && along > 0.5;
      return n > 0.88;
    },
  });
  mark(mesh, 'chimney+plinth');

  // fallen charred timbers: ridge pole resting across the rubble + a broken post lying on the mound
  addBeam(mesh, { from: [-1.65, 0.16, 1.75], to: [0.45, 0.34, 0.85], width: 0.19, height: 0.22, bevel: 0.03, color: charCol() });
  addSpike(mesh, { at: [0.45, 0.34, 0.85], dir: [0.92, 0.22, -0.32], len: 0.26, r: 0.07, sides: 5, color: P.charMid });
  addBeam(mesh, { from: [-2.15, 0.12, -0.9], to: [-1.05, 0.42, 0.35], width: 0.17, height: 0.17, bevel: 0.026, color: charCol() });
  addSpike(mesh, { at: [-1.05, 0.42, 0.35], dir: [0.84, 0.26, 0.48], len: 0.22, r: 0.06, sides: 5, color: P.charMid });
  // two rafters leaning from the rubble up onto the collapsed planes
  addBeam(mesh, { from: [0.32, 0.10, 0.5], to: [-0.6, 0.62, -0.78], width: 0.11, height: 0.13, bevel: 0.02, color: charCol() });
  addBeam(mesh, { from: [2.55, 0.10, 0.9], to: [1.55, 0.52, 0.05], width: 0.11, height: 0.13, bevel: 0.02, color: charCol() });
  mark(mesh, 'timbers');

  // fallen front door lying flat on the ground in front of the threshold (not upright like a slab)
  {
    const raw = [];
    let mnY = Infinity, mnX = Infinity, mxX = -Infinity, mnZ = Infinity, mxZ = -Infinity;
    const yawA = 64 * DEG, cy = Math.cos(yawA), sy = Math.sin(yawA);
    const rot = (p) => {
      const x0 = p[0], y0 = 0.13 - p[2], z0 = p[1];                // lay flat: height runs along +z
      const yy = y0 + (z0 - 1.2) * 0.05;                            // tiny settle across the length
      return [x0 * cy + z0 * sy, yy, -x0 * sy + z0 * cy];
    };
    for (const t of kitTris('Door_4_Round')) {
      const p = t.p.map(rot);
      raw.push({ t, p });
      for (const q of p) { mnY = Math.min(mnY, q[1]); mnX = Math.min(mnX, q[0]); mxX = Math.max(mxX, q[0]); mnZ = Math.min(mnZ, q[2]); mxZ = Math.max(mxZ, q[2]); }
    }
    const tx = 0.62 - (mnX + mxX) / 2, tz = 3.02 - (mnZ + mxZ) / 2, ty = 0.02 - mnY;
    for (const { t, p } of raw) {
      const q = p.map((v) => [v[0] + tx, v[1] + ty, v[2] + tz]);
      const cen = [(q[0][0] + q[1][0] + q[2][0]) / 3, (q[0][1] + q[1][1] + q[2][1]) / 3, (q[0][2] + q[1][2] + q[2][2]) / 3];
      const base = t.mat === 'MI_MetalOrnaments' ? mixc(t.c, P.char, 0.58) : mixc(scalec(t.c, 0.44), mixc(P.char, P.sootUmber, 0.5), 0.52);
      mesh.tri(q[0], q[1], q[2], mixc(base, P.sootUmber, 0.22 * hash3(cen[0] * 3.1, cen[1] * 3.1, cen[2] * 3.1)));
    }
  }
  mark(mesh, 'door');

  // ash bed under the main scatter so the rubble reads as one graded sooty field (lifted 8 mm off
  // the ground plane so it never z-fights with the ground grid)
  addBlob(mesh, { center: [0.8, 0.05, 0.25], radii: [1.8, 0.04, 2.45], seg: 14, rings: 4, color: mixc(P.soot, P.charMid, 0.35), colorFn: (p, n) => scalec(mixc(P.soot, P.charMid, 0.35), 0.7 + 0.5 * clamp01(n[1] * 0.5 + 0.5)), jitter: () => 0.9 + rnd() * 0.26 });

  // burnt rubble field: dark grey -> umber -> black core stones with a few deep red-brown tile chips
  addRubblePile(mesh, rnd, { cx: 1.1, cz: -2.5, rx: 0.8, rz: 0.5, count: 7, yMax: 0.3, big: 0.25, small: 0.09, burn: 1, tiles: 3 });
  addRubblePile(mesh, rnd, { cx: -1.05, cz: -2.5, rx: 0.7, rz: 0.45, count: 6, yMax: 0.28, big: 0.23, small: 0.09, burn: 1, tiles: 2 });
  addRubblePile(mesh, rnd, { cx: 1.35, cz: -2.05, rx: 0.62, rz: 0.55, count: 8, yMax: 0.55, big: 0.28, small: 0.1, burn: 1, tiles: 3 });
  addRubblePile(mesh, rnd, { cx: 0.95, cz: 0.55, rx: 1.55, rz: 2.42, count: 40, yMax: 1.05, big: 0.44, small: 0.13, burn: 1, tiles: 11 });
  addRubblePile(mesh, rnd, { cx: -1.1, cz: 1.25, rx: 1.0, rz: 1.45, count: 16, yMax: 0.5, big: 0.3, small: 0.11, burn: 1, tiles: 5 });
  addRubblePile(mesh, rnd, { cx: 2.55, cz: 2.0, rx: 0.6, rz: 1.2, count: 13, yMax: 0.38, big: 0.28, small: 0.09, burn: 1, tiles: 6 });
  addRubblePile(mesh, rnd, { cx: 2.45, cz: -1.25, rx: 0.72, rz: 1.0, count: 12, yMax: 0.42, big: 0.3, small: 0.1, burn: 1, tiles: 4 });
  // debris spilling behind the surviving back wall so the ruin keeps the cottage's rear depth
  addRubblePile(mesh, rnd, { cx: -1.35, cz: -3.42, rx: 0.62, rz: 0.3, count: 5, yMax: 0.16, big: 0.2, small: 0.08, burn: 1, tiles: 3 });
  addRubblePile(mesh, rnd, { cx: 1.25, cz: -3.42, rx: 0.66, rz: 0.3, count: 5, yMax: 0.16, big: 0.2, small: 0.08, burn: 1, tiles: 3 });
  // roof debris fell under the damaged state's roof hole (back-right): tile chips + charred splinters
  addRubblePile(mesh, rnd, { cx: 1.3, cz: -2.3, rx: 0.7, rz: 0.55, count: 6, yMax: 0.26, big: 0.22, small: 0.09, burn: 1, tiles: 6 });
  // small chip/dust scatter so the ash patch between the bigger piles is not a bald decal
  addRubblePile(mesh, rnd, { cx: 0.45, cz: 0.1, rx: 0.75, rz: 0.85, count: 7, yMax: 0.1, big: 0.14, small: 0.06, burn: 1, tiles: 4 });
  // charred barrel staves
  for (let i = 0; i < 4; i += 1) addBeam(mesh, { from: [-2.55 + rnd() * 0.5, 0.06, 2.4 + rnd() * 0.5], to: [-1.7 + rnd() * 0.6, 0.14 + rnd() * 0.1, 2.7 + rnd() * 0.5], width: 0.09, height: 0.045, bevel: 0.012, color: mixc(P.timberDark, P.char, 0.72) });
  mark(mesh, 'rubble+blocks');

  return {
    mesh,
    height: 3.9,
    colliders: [
      { center: [0.35, 0.65, -0.2], size: [3.2, 1.3, 4.6] },    // collapsed roof + rubble mound
      { center: [-1.15, 0.75, -2.55], size: [1.9, 1.5, 1.2] },  // back-left wall stub + chimney
      { center: [-1.9, 0.5, -0.4], size: [0.7, 1.0, 3.6] },     // left wall stub
      { center: [2.5, 0.35, -1.6], size: [1.1, 0.7, 1.6] },     // right-rear rubble pile
    ],
  };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// STATE: UNDER CONSTRUCTION (plinth + joists + part of the frame, roof skeleton, scaffolding)
// ═════════════════════════════════════════════════════════════════════════════════════════════
function buildUnderConstruction() {
  const mesh = new ColourMesh();
  const rnd = rng(404);
  const tint = kitColor((col, mat, c) => {
    // fresh timber / bright plaster; a bit of damp rising from the plinth
    const ao = 0.86 + 0.14 * smooth(0, 0.8, c[1]);
    return scalec(col, ao * (1.04 + 0.06 * hash3(c[0], c[1], c[2])));
  });
  const K = (name, place, extra = {}) => addKitLod(mesh, name, place, extra, tint);

  // full foundation
  buildPlinth(mesh, rnd, { courses: 2 });
  // threshold stone bed at the future door
  addBox(mesh, { center: [1, 0.27, halfD + 0.05], size: [1.46, 0.17, 0.34], bevel: 0.03, color: vary(P.stone[2], rnd, 0.05) });

  // floor frame: sill plates around the perimeter + joists across X + partly laid floor boards
  const joistC = () => vary(P.timberLight, rnd, 0.07);
  addBeam(mesh, { from: [-halfW, floorY + 0.08, halfD], to: [halfW, floorY + 0.08, halfD], width: 0.16, height: 0.18, bevel: 0.022, color: joistC() });
  addBeam(mesh, { from: [-halfW, floorY + 0.08, -halfD], to: [halfW, floorY + 0.08, -halfD], width: 0.16, height: 0.18, bevel: 0.022, color: joistC() });
  addBeam(mesh, { from: [-halfW, floorY + 0.08, -halfD], to: [-halfW, floorY + 0.08, halfD], width: 0.16, height: 0.18, bevel: 0.022, color: joistC() });
  addBeam(mesh, { from: [halfW, floorY + 0.08, -halfD], to: [halfW, floorY + 0.08, halfD], width: 0.16, height: 0.18, bevel: 0.022, color: joistC() });
  for (let i = 0; i < 9; i += 1) {
    const z = -halfD + 0.45 + i * ((2 * halfD - 0.9) / 8);
    addBeam(mesh, { from: [-halfW - 0.05, floorY + 0.02, z], to: [halfW + 0.05, floorY + 0.02, z], width: 0.11, height: 0.15, bevel: 0.018, color: joistC() });
  }
  // floor boards laid over the back half (plank boards, slightly uneven)
  for (let i = 0; i < 9; i += 1) {
    const z = -halfD + 0.16 + i * 0.34;
    const c = vary(i % 2 ? P.plankPale : P.timberLight, rnd, 0.07);
    addBox(mesh, { center: [-halfW + 2.0, floorY + 0.105, z], size: [3.96, 0.045, 0.32], bevel: 0.014, color: c, basis: eulerBasis([0, (rnd() - 0.5) * 0.8, 0]) });
  }
  // two more boards being laid, askew on the joists at the front
  addBox(mesh, { center: [0.2, floorY + 0.12, 1.25], size: [3.8, 0.045, 0.32], bevel: 0.014, color: vary(P.plankPale, rnd, 0.06), basis: eulerBasis([0, 4, 0]) });

  // four corner posts + 2 bays of walls + 1 side bay; timber stud framing fills the rest
  buildPostsAndBeams(mesh, rnd, { braces: false, beamSides: [] });
  K('Wall_Plaster_Straight', { x: 1, y: floorY, z: -halfD, rotY: 180 });
  K('Wall_Plaster_Window_Wide_Round', { x: -1, y: floorY, z: -halfD, rotY: 180 });
  K('Wall_Plaster_Straight', { x: -halfW, y: floorY, z: -2, rotY: -90 });
  // framing: top plates + vertical studs + diagonal braces on the open bays
  const studC = () => vary(P.timberLight, rnd, 0.06);
  const plateY = wallTop - 0.08;
  addBeam(mesh, { from: [-halfW, plateY, halfD], to: [halfW, plateY, halfD], width: 0.16, height: 0.18, bevel: 0.022, color: studC() });
  addBeam(mesh, { from: [halfW, plateY, -halfD], to: [halfW, plateY, halfD], width: 0.16, height: 0.18, bevel: 0.022, color: studC() });
  addBeam(mesh, { from: [-halfW, plateY, -halfD], to: [-halfW, plateY, halfD], width: 0.16, height: 0.18, bevel: 0.022, color: studC() });
  addBeam(mesh, { from: [-halfW, plateY, -halfD], to: [halfW, plateY, -halfD], width: 0.16, height: 0.18, bevel: 0.022, color: studC() });
  // mid rail on the front + right side
  addBeam(mesh, { from: [-halfW, floorY + 1.55, halfD], to: [halfW, floorY + 1.55, halfD], width: 0.12, height: 0.14, bevel: 0.018, color: studC() });
  addBeam(mesh, { from: [halfW, floorY + 1.55, -halfD], to: [halfW, floorY + 1.55, halfD], width: 0.12, height: 0.14, bevel: 0.018, color: studC() });
  // front studs at bay joint, door jambs, and right-side studs
  const stud = (x, z, h = LAYOUT.storey, y0 = floorY) => addBox(mesh, { center: [x, y0 + h / 2, z], size: [0.14, h, 0.14], bevel: 0.018, color: studC() });
  stud(0, halfD); stud(-1.0, halfD); stud(0.38, halfD); stud(1.62, halfD);
  stud(halfW, -1.0); stud(halfW, 0.0); stud(halfW, 1.0);
  stud(-halfW, 0.0); stud(-halfW, 1.0); stud(-halfW, 2.0); stud(-1.0, -halfD); stud(0.0, -halfD);
  // diagonal braces on the open frame bays
  addBeam(mesh, { from: [-1.92, floorY + 0.1, halfD], to: [-0.12, wallTop - 0.12, halfD], width: 0.1, height: 0.12, bevel: 0.018, color: studC() });
  addBeam(mesh, { from: [1.92, floorY + 0.1, halfD], to: [0.12, wallTop - 0.12, halfD], width: 0.1, height: 0.12, bevel: 0.018, color: studC() });
  addBeam(mesh, { from: [halfW, floorY + 0.1, 2.9], to: [halfW, wallTop - 0.12, -2.9], width: 0.1, height: 0.12, bevel: 0.018, color: studC() });

  // roof skeleton: ridge pole, 9 rafter pairs, purlins, battens; back-left roof patch already tiled
  const ridgeY = wallTop + 3.52;
  addBeam(mesh, { from: [0, ridgeY, -halfD - 0.75], to: [0, ridgeY, halfD + 0.75], width: 0.16, height: 0.20, bevel: 0.024, color: vary(P.timber, rnd, 0.05) });
  const xEave = 2.66, yEave = wallTop - 0.15;
  const slope = (x) => ridgeY + (yEave - ridgeY) * (Math.abs(x) / xEave);
  for (let i = 0; i < 9; i += 1) {
    const z = -halfD - 0.55 + i * ((2 * halfD + 1.1) / 8);
    for (const sx of [-1, 1]) addBeam(mesh, { from: [sx * 0.06, ridgeY - 0.06, z], to: [sx * xEave, yEave, z], width: 0.09, height: 0.13, bevel: 0.018, color: vary(P.timberLight, rnd, 0.06), up: [0, 0, 1] });
  }
  // purlins + battens on both slopes (except where the tiles cover them)
  for (const frac of [0.34, 0.68]) for (const sx of [-1, 1]) {
    const x = sx * xEave * frac, y = slope(x) + 0.05;
    addBeam(mesh, { from: [x, y, -halfD - 0.66], to: [x, y, halfD + 0.66], width: 0.08, height: 0.09, bevel: 0.012, color: vary(P.timber, rnd, 0.05) });
  }
  for (const sx of [-1, 1]) for (let k = 1; k <= 4; k += 1) {
    const frac = k * 0.2;
    const x = sx * xEave * frac, y = slope(x) + 0.115;
    addBeam(mesh, { from: [x, y, -halfD - 0.66], to: [x, y, halfD + 0.66], width: 0.05, height: 0.05, bevel: 0.008, color: vary(P.plankPale, rnd, 0.06) });
  }
  // tiled patch: back-left part of the pack roof (already laid)
  K('Roof_RoundTiles_4x6', { x: 0, y: wallTop + 0.06, z: 0 }, { filter: (c) => c[2] < -1.15 && c[0] < 0.25 });
  // gable ladders / bargeboards not yet placed; one gable truss on the back
  addBeam(mesh, { from: [-halfW - 0.15, wallTop + 0.05, -halfD], to: [0, wallTop + 3.3, -halfD], width: 0.1, height: 0.14, bevel: 0.02, color: studC(), up: [0, 0, 1] });
  addBeam(mesh, { from: [halfW + 0.15, wallTop + 0.05, -halfD], to: [0, wallTop + 3.3, -halfD], width: 0.1, height: 0.14, bevel: 0.02, color: studC(), up: [0, 0, 1] });
  addBox(mesh, { center: [0, wallTop + 1.15, -halfD], size: [0.12, 2.3, 0.12], bevel: 0.018, color: studC() });

  // scaffolding on the front (two bays wide, 2 lifts) + ladder
  const sc = (x, z, y0, h) => addBox(mesh, { center: [x, y0 + h / 2, z], size: [0.09, h, 0.09], bevel: 0.014, color: vary(P.plankPale, rnd, 0.07) });
  const scZ = halfD + 0.85;
  for (const x of [-1.95, -0.55, 0.85, 2.25]) sc(x, scZ, 0.0, 4.6);
  for (const y of [1.55, 3.05, 4.45]) {
    addBeam(mesh, { from: [-2.05, y, scZ + 0.055], to: [2.35, y, scZ + 0.055], width: 0.055, height: 0.09, bevel: 0.012, color: vary(P.plankPale, rnd, 0.06) });
    addBeam(mesh, { from: [-2.05, y, scZ - 0.055], to: [2.35, y, scZ - 0.055], width: 0.055, height: 0.09, bevel: 0.012, color: vary(P.plankPale, rnd, 0.06) });
  }
  // scaffold planks on the middle lift + a couple on the top lift
  for (let i = 0; i < 4; i += 1) addBox(mesh, { center: [-1.2 + i * 0.44 + 0.65, 3.135, scZ], size: [0.4, 0.05, 0.62], bevel: 0.012, color: vary(i % 2 ? P.plankPale : P.timberLight, rnd, 0.07) });
  addBox(mesh, { center: [-0.25, 4.535, scZ], size: [0.42, 0.05, 0.62], bevel: 0.012, color: vary(P.plankPale, rnd, 0.06) });
  addBox(mesh, { center: [0.22, 4.535, scZ + 0.03], size: [0.42, 0.05, 0.62], bevel: 0.012, color: vary(P.timberLight, rnd, 0.06), basis: eulerBasis([0, 3, 0]) });
  // diagonal ledger braces
  addBeam(mesh, { from: [-1.95, 0.25, scZ], to: [-0.55, 1.5, scZ], width: 0.055, height: 0.09, bevel: 0.012, color: vary(P.plankPale, rnd, 0.06), up: [0, 0, 1] });
  addBeam(mesh, { from: [2.25, 0.25, scZ], to: [0.85, 1.5, scZ], width: 0.055, height: 0.09, bevel: 0.012, color: vary(P.plankPale, rnd, 0.06), up: [0, 0, 1] });
  // ladder leaning on the front-left scaffold bay
  {
    const lx0 = -2.95, lx1 = -2.3, lz0 = halfD + 1.25, lz1 = scZ + 0.02;
    const ya = 0.02, yb = 3.08;
    const rail = (off) => addBeam(mesh, { from: [lx0, ya, lz0 + off], to: [lx1, yb, lz1 + off], width: 0.05, height: 0.07, bevel: 0.01, color: vary(P.timber, rnd, 0.06) });
    // note: rails are offset sideways along the lean surface (X here)
    for (const off of [-0.22, 0.22]) addBeam(mesh, { from: [lx0 + off, ya, lz0], to: [lx1 + off, yb, lz1], width: 0.055, height: 0.075, bevel: 0.01, color: vary(P.timber, rnd, 0.06) });
    for (let r = 1; r <= 8; r += 1) {
      const t = r / 9;
      const px = lx0 + (lx1 - lx0) * t, py = ya + (yb - ya) * t, pz = lz0 + (lz1 - lz0) * t;
      addBeam(mesh, { from: [px - 0.22, py, pz], to: [px + 0.22, py, pz], width: 0.04, height: 0.045, bevel: 0.008, color: vary(P.timber, rnd, 0.06), up: [0, 0, 1] });
    }
    void rail;
  }

  // material stacks: timber on the left, bricks + mortar tub on the right
  for (let i = 0; i < 4; i += 1) for (let j = 0; j < 2 - (i > 1 ? 1 : 0); j += 1) {
    addBeam(mesh, { from: [-3.05 + j * 0.2, 0.09 + i * 0.13, 0.2], to: [-2.45 + j * 0.2, 0.09 + i * 0.13, 2.4], width: 0.17, height: 0.115, bevel: 0.018, color: vary(i % 2 ? P.timberLight : P.plankPale, rnd, 0.07), up: [1, 0, 0] });
  }
  // brick stack + stones pile + mortar tub + bucket
  for (let r = 0; r < 4; r += 1) for (let k = 0; k < 3 - (r % 2); k += 1) {
    addStone(mesh, rnd, { center: [2.75 + (r % 2 ? 0.16 : 0), 0.06 + r * 0.115, 0.15 + k * 0.24], size: [0.3, 0.11, 0.22], color: mixc(P.stone[1], hex('#9a5a3e'), 0.35), rotY: (rnd() - 0.5) * 8, bevel: 0.022 });
  }
  addRubblePile(mesh, rnd, { cx: 2.85, cz: -1.5, rx: 0.55, rz: 0.9, count: 9, yMax: 0.42, big: 0.3, small: 0.13, darken: 0.05, tiles: 0 });
  addBarrel(mesh, rnd, 2.62, 1.45, { r: 0.3, h: 0.5, rot: 0.3 });
  addLathe(mesh, { x: 2.62, y: 0.5, z: 1.45, sides: 12, profile: [[0.26, 0], [0.27, 0.03]], colFn: () => hex('#9a9488'), capTop: true, capBottom: false });
  // trestle + sawhorse in front of the door bay
  addBox(mesh, { center: [0.25, 0.72, halfD + 0.45], size: [1.5, 0.07, 0.30], bevel: 0.018, color: vary(P.plankPale, rnd, 0.06), basis: eulerBasis([0, 12, 0]) });
  addBeam(mesh, { from: [-0.35, 0.02, halfD + 0.42], to: [-0.15, 0.72, halfD + 0.45], width: 0.06, height: 0.08, bevel: 0.012, color: P.timber, up: [0, 0, 1] });
  addBeam(mesh, { from: [0.85, 0.02, halfD + 0.42], to: [0.65, 0.72, halfD + 0.45], width: 0.06, height: 0.08, bevel: 0.012, color: P.timber, up: [0, 0, 1] });

  return {
    mesh,
    height: wallTop + 3.62,
    colliders: [
      { center: [-1.0, 1.85, -3.0], size: [4.3, 3.7, 0.5] },   // back wall (built)
      { center: [-2.0, 1.85, -1.6], size: [0.5, 3.7, 3.6] },   // left wall (built bay + framing)
      { center: [-1.35, 1.85, 3.0], size: [1.4, 3.7, 0.5] },   // front-left framed bay
      { center: [1.87, 1.85, 3.0], size: [0.5, 3.7, 0.5] },    // front door jamb right
      { center: [2.0, 1.85, -1.5], size: [0.5, 3.7, 3.2] },    // right wall framing (rear)
      { center: [0.15, 0.9, 3.95], size: [5.2, 1.8, 0.9] },    // front scaffold (blocks walking through)
    ],
  };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// OUTPUT: GLBs, far LOD, Godot scenes, metadata
// ═════════════════════════════════════════════════════════════════════════════════════════════
function tscn(state, colliders) {
  const name = `house_01_${state}`;
  const rootName = `House01_${state.split('_').map((s) => s[0].toUpperCase() + s.slice(1)).join('')}`;
  const shapes = colliders.map((c, i) => `[sub_resource type="BoxShape3D" id="BoxShape3D_${i}"]\nsize = Vector3(${c.size.map((v) => +v.toFixed(3)).join(', ')})\n`).join('\n');
  const cols = colliders.map((c, i) => `[node name="Collider${i}" type="CollisionShape3D" parent="StaticBody3D"]\ntransform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, ${c.center.map((v) => +v.toFixed(3)).join(', ')})\nshape = SubResource("BoxShape3D_${i}")\n`).join('\n');
  return `[gd_scene load_steps=${colliders.length + 3} format=3]

[ext_resource type="PackedScene" path="res://assets/models/pairs/gate/house_01/${name}_lod0.glb" id="1_lod0"]
[ext_resource type="PackedScene" path="res://assets/models/pairs/gate/house_01/${name}_lod1.glb" id="2_lod1"]

${shapes}
[node name="${rootName}" type="Node3D"]

[node name="LOD0" parent="." instance=ExtResource("1_lod0")]

[node name="LOD1" parent="." instance=ExtResource("2_lod1")]
visibility_range_begin = 45.0

[node name="StaticBody3D" type="StaticBody3D" parent="."]

${cols}`;
}

async function main() {
  fs.mkdirSync(OUT_L1, { recursive: true });
  fs.mkdirSync(OUT_GODOT, { recursive: true });
  const states = [
    ['under_construction', buildUnderConstruction],
    ['intact', buildIntact],
    ['damaged', buildDamaged],
    ['destroyed', buildDestroyed],
  ];
  const meta = {
    asset_id: ASSET_ID,
    name: 'Gate cottage',
    kind: 'building',
    source_pack: 'Medieval Village MegaKit (Quaternius, CC0)',
    units: 'metres, +Y up, +Z = door side',
    pivot: 'ground centre of the 4 x 6 m wall rectangle',
    door_direction: '+Z',
    footprint: { width: 5.52, depth: 7.58, wall_w: 4.0, wall_d: 6.0, note: 'includes roof overhang; wall centre planes 4.0 x 6.0' },
    region_tag: 'temperate_village',
    material: 'one shared white PBR vertex-colour material (roughness 0.8, metallic 0)',
    door_clearance: { x_min: 0.42, x_max: 1.58, z: 3.0, height: 2.3, note: 'walkable opening on the +Z face, centre x=1.0' },
    states: {},
  };
  const report = [];
  for (const [state, fn] of states) {
    STATS = [];
    const built = fn();
    const mesh = built.mesh;
    // snap anything that pokes a hair under the ground plane (rubble/moss blobs) back onto y = 0
    for (const t of mesh.tris) for (const p of t.v) if (p[1] < 0) p[1] = 0;
    if (process.argv.includes('--stats')) { let prev = 0; console.log(`  [${state}] ` + STATS.map(([l, n]) => { const d = n - prev; prev = n; return `${l}:${d}`; }).join(' ')); }
    // pivot sanity: nothing under ground, footprint centred
    const b = meshBounds(mesh);
    if (b.min[1] < -0.05) {
      const low = mesh.tris.filter((t) => t.v.some((p) => p[1] < -0.02)).slice(0, 6);
      console.error(state, 'lowest tris:', JSON.stringify(low.map((t) => t.v.map((p) => p.map((x) => +x.toFixed(2))))));
      throw new Error(`${state}: geometry below ground (min y ${b.min[1]})`);
    }
    const name = `${ASSET_ID}_${state}`;
    const lod0 = path.join(OUT_GODOT, `${name}_lod0.glb`);
    const lod1 = path.join(OUT_GODOT, `${name}_lod1.glb`);
    const stats = writeColourGlb(lod0, name, [{ name, mesh }], { roughness: 0.8, generator: 'aether gate build_house_01' });
    fs.copyFileSync(lod0, path.join(OUT_L1, `${name}_lod0.glb`));
    let tris1 = null;
    if (!NO_LOD) {
      // Far LOD: authored in the builder (bevel-free boxes, detail pieces dropped, heavy pack parts
      // swapped for cheap stand-ins), written as its own vertex-colour GLB and packed by gltfpack.
      LOD1 = true; LOD.simple = true;
      const low = fn().mesh;
      LOD1 = false; LOD.simple = false;
      for (const t of low.tris) for (const pt of t.v) if (pt[1] < 0) pt[1] = 0;
      const raw1 = path.join(OUT_L1, `${name}_lod1_raw.glb`);
      writeColourGlb(raw1, name, [{ name, mesh: low }], { roughness: 0.8, generator: 'aether gate build_house_01 LOD1' });
      gltfpack(raw1, lod1, 1.0);
      fs.copyFileSync(lod1, path.join(OUT_L1, `${name}_lod1.glb`));
      const { readGlb } = await import('./lib_gate.mjs');
      const j1 = readGlb(lod1).json;
      tris1 = j1.meshes.reduce((s, m) => s + m.primitives.reduce((q, pp) => q + j1.accessors[pp.indices].count / 3, 0), 0);
    }
    fs.writeFileSync(path.join(OUT_GODOT, `${name}.tscn`), tscn(state, built.colliders));
    fs.copyFileSync(path.join(OUT_GODOT, `${name}.tscn`), path.join(OUT_L1, `${name}.tscn`));
    const size = b.size.map((v) => +v.toFixed(2));
    meta.states[state] = {
      scene: `res://assets/models/pairs/gate/house_01/${name}.tscn`,
      glb_lod0: `res://assets/models/pairs/gate/house_01/${name}_lod0.glb`,
      glb_lod1: `res://assets/models/pairs/gate/house_01/${name}_lod1.glb`,
      lod1_begin_distance_m: 45.0,
      triangles_lod0: mesh.tris.length,
      triangles_lod1: tris1,
      bounds_min: b.min.map((v) => +v.toFixed(3)),
      bounds_max: b.max.map((v) => +v.toFixed(3)),
      size,
      height: +b.max[1].toFixed(2),
      colliders: built.colliders.map((c) => ({ type: 'box', center: c.center, size: c.size })),
    };
    report.push({ state, tris: mesh.tris.length, tris1, bounds: [b.min.map((v) => +v.toFixed(2)), b.max.map((v) => +v.toFixed(2))] });
  }
  const metaText = JSON.stringify(meta, null, 2) + '\n';
  fs.writeFileSync(path.join(OUT_GODOT, `${ASSET_ID}.json`), metaText);
  fs.writeFileSync(path.join(OUT_L1, `${ASSET_ID}.json`), metaText);
  console.log('house_01 built:');
  for (const r of report) console.log(`  ${r.state.padEnd(19)} tris ${String(r.tris).padStart(5)} (budget 15000)  lod1 ${r.tris1 ?? '-'}  bounds ${JSON.stringify(r.bounds)}`);
}

main().catch((err) => { console.error(err); process.exit(1); });

