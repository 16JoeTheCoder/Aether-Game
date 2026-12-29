// lib_civic_parts.mjs - shared palette, structural shapes and output pipeline for the Pair A (Homes)
// Wave 1 second-half buildings: elder_hall, tavern, healer_hut, storehouse.
// Adapted from gate/build_house_01.mjs + gate/lib_megakit.mjs (read-only pack loading).
//
// WHERE QWEN EDITS (looks live here):
//   * PALETTE (const P below) and kitColor() (pack texture grading)
//   * the shape builders in this file (addPlankDoor, addHangingSign, addAwning, addHerbBox, addBelfry,
//     addRubblePile, buildRoofTrim, buildCornerPosts, buildPlinth, buildChimneyTop, ...)
//   * the per-building shape/composition functions in build_<asset>.mjs
// DO NOT EDIT (DeepSeek math): emitAsset(), tscn(), metadata writer, COLLIDERS arrays in the builders,
// LAYOUT numbers, gltfpack call, triangle budgets.
import fs from 'node:fs';
import path from 'node:path';
import {
  HERE, GATE_MODELS, GODOT_MODELS, LOD, writeColourGlb, gltfpack, readGlb, meshBounds, addBox, addBeam, addBlob, addSpike, addTube, ColourMesh,
  hex, mixc, scalec, clampc, hash3, rng, eulerBasis, applyBasis, vadd, vsub, vmul, vlen, vnorm, vcross, vdot, vlerp, DEG,
} from './lib_civic.mjs';
import { addKit } from './lib_civic_kit.mjs';

export { addKit, kitTris } from './lib_civic_kit.mjs';

// ---------------------------------------------------------------------------------------------
// STYLE / PALETTE (sRGB hex -> linear). Shared by all four buildings; each builder may pass a
// slightly different accent set. Qwen: push saturation/value here and in kitColor().
// ---------------------------------------------------------------------------------------------
export const P = {
  timber: hex('#5e4128'), timberDark: hex('#3f2c1b'), timberLight: hex('#7c5c38'), timberGrey: hex('#665c4e'), timberPale: hex('#8f7550'),
  char: hex('#221b17'), charMid: hex('#3a2c22'), soot: hex('#16130f'),
  cutWood: hex('#b8935c'), plankPale: hex('#96764c'),
  stone: [hex('#8d8679'), hex('#7b756a'), hex('#999184'), hex('#837c70'), hex('#6b665c')],
  stoneMoss: hex('#6a7558'), stoneDark: hex('#59544c'), mortar: hex('#46413b'), step: hex('#898276'), stoneWarm: hex('#a08a70'),
  roofTile: hex('#6e4433'), roofGrade: hex('#52332a'), roofTileDark: hex('#31201a'), moss: hex('#49513a'), mossLight: hex('#585f42'),
  iron: hex('#33353b'), ironLight: hex('#63666d'), ironRust: hex('#6e4a34'),
  glass: hex('#22344a'), glassGlow: hex('#f0b24a'), glassDim: hex('#182636'),
  clay: hex('#a5673f'), clayLight: hex('#c28252'), clayDark: hex('#7a4a2c'),
  leaf: hex('#4f7a36'), leafLight: hex('#6e9a44'), leafDark: hex('#36592a'), herb: hex('#5c8a52'), herbPale: hex('#9bb066'), herbFlower: hex('#b98bc9'),
  flowerA: hex('#e0c44a'), flowerB: hex('#cc5f7c'), flowerC: hex('#ece4d2'), flowerD: hex('#e08a3c'),
  cloth: hex('#a8453a'), clothDeep: hex('#7d2f2c'), clothBlue: hex('#3f5e86'), clothCream: hex('#d8c9a4'), clothGreen: hex('#4d7556'),
  straw: hex('#c2a05a'), sack: hex('#b59a6c'), sackDark: hex('#8e7750'), bread: hex('#c48f4f'), ale: hex('#c98a34'), parchment: hex('#e2d4b0'),
  ink: hex('#2a241d'), gold: hex('#c79a3e'), bronze: hex('#8a6a3c'), copper: hex('#9a5d3c'),
  ash: hex('#3c3835'), plasterDirty: hex('#c6b391'), plasterTint: hex('#e3d6b8'), flagPole: hex('#4a3624'), bell: hex('#b08d4a'),
};
export const STONE_KEYS = ['stoneA', 'stoneB', 'stoneC', 'stoneD', 'stoneMoss'];

// ---------------------------------------------------------------------------------------------
// small helpers shared by all builders
// ---------------------------------------------------------------------------------------------
export let STATS = null;
export const LOD1 = { on: false };
export const resetStats = (s) => { STATS = s; };
export const mark = (mesh, label) => { if (STATS) STATS.push([label, mesh.tris.length]); };
export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const pick = (arr, r) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];
export const vary = (c, rnd, amt = 0.12) => scalec(c, 1 - amt + rnd() * amt * 2);
// desaturate toward luminance (kills the pack's hot orange / pink chroma on roof tiles)
const desat = (c, k) => { const l = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]; return mixc(c, [l, l, l], k); };
// painterly 3-tone mottle: base + dark crevice patches + worn light flecks (multi-octave hash)
const mottle = (c, cDark, cLight, x, y, z, amt = 1) => {
  const d = hash3(x * 3.1 + 11, y * 3.7, z * 3.1);
  const l = hash3(x * 7.3 + 5, y * 6.1 + 2, z * 7.3);
  let out = mixc(c, cDark, clamp01((0.42 - d) * 2.2) * 0.5 * amt);
  out = mixc(out, cLight, clamp01((l - 0.72) * 2.6) * 0.4 * amt);
  return out;
};

export function addLathe(mesh, { x = 0, y = 0, z = 0, profile, sides = 10, phase = 0, colFn, capTop = true, capBottom = true, color = P.timber }) {
  if (LOD.simple) sides = Math.min(6, sides);
  const ring = (r, py) => Array.from({ length: sides }, (_, i) => { const a = phase + (i / sides) * Math.PI * 2; return [x + r * Math.sin(a), y + py, z + r * Math.cos(a)]; });
  const rings = profile.map(([r, py]) => ring(r, py));
  for (let b = 0; b + 1 < profile.length; b += 1) for (let i = 0; i < sides; i += 1) {
    const j = (i + 1) % sides;
    mesh.quad(rings[b][i], rings[b][j], rings[b + 1][j], rings[b + 1][i], colFn ? colFn(b, i) : color);
  }
  for (let i = 1; i + 1 < sides; i += 1) {
    if (capBottom && profile[0][0] > 1e-6) mesh.tri([x, y + profile[0][1], z], rings[0][i + 1], rings[0][i], colFn ? colFn(-1, i) : color);
    if (capTop && profile.at(-1)[0] > 1e-6) mesh.tri([x, y + profile.at(-1)[1], z], rings.at(-1)[i], rings.at(-1)[i + 1], colFn ? colFn(profile.length, i) : color);
  }
}
export function addDiamond(mesh, c, r, col) {
  if (LOD1.on) return;
  const [x, y, z] = c;
  const pts = [[x + r, y, z], [x - r, y, z], [x, y + r * 1.2, z], [x, y - r * 1.2, z], [x, y, z + r], [x, y, z - r]];
  const faces = [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [4, 3, 0], [1, 3, 4], [5, 3, 1], [0, 3, 5]];
  for (const [a, b, cc] of faces) mesh.tri(pts[a], pts[b], pts[cc], col);
}
/** Local point (lx, ly, lz) of a frame rotated by rotY (deg) and placed at (x, y, z). */
export function localPt(place, lx, ly, lz) {
  const b = eulerBasis([0, place.rotY ?? 0, 0]);
  return vadd([place.x ?? 0, place.y ?? 0, place.z ?? 0], vadd(vmul(b[0], lx), vadd(vmul(b[1], ly), vmul(b[2], lz))));
}

// ---------------------------------------------------------------------------------------------
// kit colour grading: moss fix + material grades + ground AO + eave shadow + optional scorch
// ---------------------------------------------------------------------------------------------
export function kitColor(L, scorch = null, opts = {}) {
  const { bright = 1.0, wallTop = L?.wallTop ?? 3.47, ridgeTop = L?.ridgeTop ?? 7.0 } = opts;
  return (col, mat, c) => {
    let out = col;
    if (mat === 'MI_RoundTiles') {
      // weathered red-brown roof language (matches a1-homes): desaturate the pack orange, pull to the
      // palette, kill green/teal/yellow streaks by grading them back into the roof (never moss), deepen
      // so the warm studio key reads dark weathered tile rather than salmon, + 3-tone painterly mottle.
      const green = out[1] > out[0] * 0.78 && out[1] > out[2] * 1.08;
      const teal = out[2] > out[0] * 1.02 && out[1] > out[0] * 0.78;
      const yellow = out[0] > out[2] * 1.8 && out[1] > out[2] * 1.5 && out[1] > out[0] * 0.62;
      if (green || teal) out = mixc(P.roofGrade, P.roofTileDark, 0.62);
      else if (yellow) out = mixc(P.roofTile, P.roofGrade, 0.55);
      else {
        out = desat(out, 0.8);
        out = mixc(out, P.roofTile, 0.68);
        out = mixc(out, P.roofGrade, 0.48);
        out = scalec(out, 0.55);
      }
      out = mottle(out, P.roofTileDark, mixc(P.roofTile, hex('#8a7458'), 0.4), c[0] * 1.6, c[1] * 1.6, c[2] * 1.6, 0.6);
      const bleach = smooth(ridgeTop - 1.4, ridgeTop, c[1]);
      out = mixc(out, mixc(P.roofGrade, hex('#8f7c60'), 0.3), bleach * 0.12);
      const n = hash3(c[0] * 1.7, c[1] * 1.7, c[2] * 1.7);
      out = scalec(out, 0.9 + n * 0.2);
    } else if (mat === 'MI_Plaster') {
      // warm limewash: damp crevices + pale worn highlights
      out = mixc(out, P.plasterDirty, 0.24);
      out = mixc(out, P.plasterTint, 0.36);
      out = desat(out, 0.1);
      out = mottle(out, mixc(P.plasterDirty, P.char, 0.28), mixc(P.plasterTint, hex('#efe6d2'), 0.5), c[0] * 1.4 + 4, c[1] * 1.4, c[2] * 1.4, 1);
      const n = hash3(c[0] * 1.3 + 4, c[1] * 1.3, c[2] * 1.3);
      out = scalec(out, 0.88 + n * 0.18);
    } else if (mat === 'MI_WindowGlass') {
      out = P.glass;
    } else if (mat === 'MI_WoodTrim' || mat === 'MI_WoodTrim_Wear') {
      out = mixc(scalec(out, mat === 'MI_WoodTrim' ? 0.84 : 0.8), P.timber, 0.34);
      out = desat(out, 0.14);
      out = mottle(out, P.timberDark, mixc(P.timberLight, P.timberGrey, 0.5), c[0] * 2.2, c[1] * 0.7, c[2] * 2.2, 0.9);
    } else if (mat === 'MI_UnevenBrick' || mat === 'MI_Brick' || mat === 'MI_RedBrick') {
      out = scalec(out, 0.86);
      if (mat === 'MI_RedBrick') out = mixc(out, P.stoneWarm, 0.18);
      out = desat(out, 0.14);
      out = mottle(out, mixc(P.stoneDark, P.char, 0.35), mixc(P.stone[2], hex('#cfc6b6'), 0.4), c[0] * 2.6, c[1] * 2.6, c[2] * 2.6, 0.9);
    } else if (mat === 'MI_RockTrim') {
      out = scalec(mixc(out, P.stone[1], 0.25), 0.88);
    } else if (mat === 'MI_MetalOrnaments') {
      out = mixc(out, P.iron, 0.5);
    } else if (mat === 'MI_Vine') {
      out = mixc(out, P.leaf, 0.35);
    }
    // ground contact AO + eave shadow
    const ao = 0.74 + 0.26 * smooth(0.0, 1.2, c[1]);
    const eave = 1.0 - 0.10 * smooth(wallTop - 1.1, wallTop + 0.2, c[1]) * (1 - smooth(wallTop + 0.6, wallTop + 1.2, c[1]));
    out = scalec(out, ao * eave * (0.95 + 0.09 * hash3(c[0] * 2.1, c[1] * 2.3, c[2] * 2.7)) * bright);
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
/** Destroyed-state kit colour callback: charred stubs, soot strongest at the same damage epicentres, ash flecks. */
export function destroyedScorch(epic = []) {
  return (col, _mat, c) => {
    const soot = 0.68 + 0.28 * hash3(c[0] * 1.9, c[1] * 1.4, c[2] * 1.9);
    const grad = 0.76 + 0.24 * smooth(0, 2.6, c[1]);
    let out = mixc(scalec(col, 0.44 * grad), mixc(P.char, P.charMid, 0.2), clamp01(soot) * 0.94);
    const ashF = hash3(c[0] * 4.3 + 2, c[1] * 4.1, c[2] * 4.3);
    if (ashF > 0.84) out = mixc(out, mixc(P.stone[2], P.ash, 0.55), (ashF - 0.84) * 1.3 * clamp01(c[1] / 1.4));
    for (const e of epic) { const k = 1 - smooth(0.6, 3.2, vlen(vsub(c, e))); if (k > 0) out = mixc(out, P.soot, k * 0.55); }
    return out;
  };
}
/** Grade for custom destroyed geometry (collapsed roof planes, rubble): soot near epicentres, grey mid-tones away. */
export function destroyedGrade(epic = []) {
  return (col, p) => {
    const n = hash3(p[0] * 2.7 + 1.3, p[1] * 2.9, p[2] * 2.7 + 4.1);
    const grad = 0.82 + 0.18 * smooth(0, 2.2, p[1]);
    let out = scalec(col, 0.6 * grad * (0.9 + 0.18 * n));
    out = mixc(out, mixc(P.charMid, P.soot, 0.5), 0.14 + 0.16 * n);
    const ashF = hash3(p[0] * 5.3 + 1, p[1] * 5.1, p[2] * 5.3);
    if (ashF > 0.9) out = mixc(out, mixc(P.stone[2], P.ash, 0.55), (ashF - 0.9) * 1.4);
    for (const e of epic) { const k = 1 - smooth(0.5, 3.0, vlen(vsub(p, e))); if (k > 0) out = mixc(out, mixc(P.char, P.soot, 0.5), clamp01(k * 0.72)); }
    return out;
  };
}

// ---------------------------------------------------------------------------------------------
// far-LOD kit substitutions (heavy pack parts -> cheap vertex-colour stand-ins)
// ---------------------------------------------------------------------------------------------
export function addKitLod(mesh, name, place, extra, tint) {
  if (LOD1.on) {
    const rx = place.rotY ?? 0;
    if (name === 'Door_4_Round' || name === 'Door_8_Round') {
      const p = localPt(place, 0.54, 1.10, 0.03);
      addBox(mesh, { center: p, size: [1.08, 2.12, 0.08], bevel: 0, color: P.timberDark, basis: eulerBasis([0, rx, 0]) });
      return 1;
    }
    if (name === 'Window_Wide_Round1') { addGlassPane(mesh, { x: place.x ?? 0, y: (place.y ?? 0) + 1.84, z: place.z ?? 0, w: 0.92, h: 1.05, rotY: rx, cols: 1, rows: 1, mullions: true }); return 1; }
    if (name === 'Window_Thin_Round1') { addGlassPane(mesh, { x: place.x ?? 0, y: (place.y ?? 0) + 1.86, z: place.z ?? 0, w: 0.48, h: 0.95, rotY: rx, cols: 1, rows: 1, mullions: true }); return 1; }
    if (name.startsWith('WindowShutters_')) {
      const p = localPt(place, 0, 1.84, 0.12);
      addBox(mesh, { center: p, size: [0.34, 1.0, 0.06], bevel: 0, color: P.timber, basis: eulerBasis([0, rx, 0]) });
      return 1;
    }
    if (name === 'Prop_Chimney') { addBox(mesh, { center: [place.x ?? 0, (place.y ?? 0) + 1.55, place.z ?? 0], size: [0.92, 3.1, 0.92], bevel: 0, color: mixc(P.stone[1], hex('#8a5a48'), 0.35) }); return 1; }
    if (name === 'Prop_Crate') { addBox(mesh, { center: [place.x ?? 0, (place.y ?? 0) + 0.52, place.z ?? 0], size: [1.0, 1.04, 1.0], bevel: 0, color: P.timberLight, basis: eulerBasis([0, rx, 0]) }); return 1; }
    if (name === 'Prop_Wagon') { addBox(mesh, { center: [place.x ?? 0, (place.y ?? 0) + 0.7, place.z ?? 0], size: [1.6, 1.2, 3.2], bevel: 0, color: P.timber, basis: eulerBasis([0, rx, 0]) }); return 1; }
  }
  return addKit(mesh, name, place, { colorFn: tint, ...extra });
}

// ---------------------------------------------------------------------------------------------
// CUSTOM GEOMETRY
// ---------------------------------------------------------------------------------------------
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
  const c = vary(base, rnd, 0.1);
  const basis = eulerBasis([tiltX, rotY, tiltZ]);
  addBox(mesh, { center, size, bevel: LOD1.on ? 0 : bevel, color: c, edgeColor: scalec(c, 1.16), basis });
}

/**
 * Stone foundation ring around the footprint (generic halfW/halfD). `courses` rows of individually
 * bevelled blocks over a dark mortar core. `skip(side, along, course)` omits bays (door, breaches).
 */
export function buildPlinth(mesh, rnd, L, { courses = 2, skip = null, darken = 0, gapMask = null, stoneMin = 0.52, stoneMax = 0.92, h = L.plinthH, depth = 0.25, protrude = 0.035, omCore = false } = {}) {
  const { halfW, halfD } = L;
  const sides = [
    { name: 'front', axis: 'x', len: 2 * halfW, fixed: halfD, out: 1 },
    { name: 'back', axis: 'x', len: 2 * halfW, fixed: -halfD, out: -1 },
    { name: 'right', axis: 'z', len: 2 * halfD, fixed: halfW, out: 1 },
    { name: 'left', axis: 'z', len: 2 * halfD, fixed: -halfW, out: -1 },
  ];
  let count = 0;
  for (const s of sides) {
    const half = s.len / 2;
    const a0 = s.axis === 'x' ? -half - 0.16 : -half + 0.30;
    const a1 = s.axis === 'x' ? half + 0.16 : half - 0.30;
    if (!omCore && !skip?.core) {
      const cLen = a1 - a0, cH = h * courses;
      const core = s.axis === 'x' ? { center: [0, cH / 2, s.fixed + s.out * -0.01], size: [cLen, cH, 0.12] } : { center: [s.fixed + s.out * -0.01, cH / 2, 0], size: [0.12, cH, cLen] };
      if (!gapMask || !gapMask(s.name, 0, -1)) addBox(mesh, { ...core, bevel: 0, color: scalec(P.mortar, 1 - darken * 0.4) });
    }
    for (let course = 0; course < courses; course += 1) {
      const y = h * (course + 0.5);
      let pos = a0;
      while (pos < a1 - 0.02) {
        let w = stoneMin + rnd() * (stoneMax - stoneMin);
        if (a1 - (pos + w) < 0.34) w = a1 - pos;
        const centreAlong = pos + w / 2;
        pos += w + 0.012;
        if (skip && skip(s.name, centreAlong, course)) continue;
        if (gapMask && gapMask(s.name, centreAlong, course)) continue;
        const d = depth * (0.9 + rnd() * 0.2);
        const outOff = protrude + rnd() * 0.035;
        const size = s.axis === 'x' ? [w, h * (0.94 + rnd() * 0.1), d] : [d, h * (0.94 + rnd() * 0.1), w];
        const off = s.fixed + s.out * (0.02 + outOff);
        const center = s.axis === 'x' ? [centreAlong, y + (rnd() - 0.5) * 0.012, off] : [off, y + (rnd() - 0.5) * 0.012, centreAlong];
        const localDark = darken + (gapMask ? gapMask(s.name, centreAlong, course + 10) || 0 : 0);
        addStone(mesh, rnd, { center, size, rotY: (rnd() - 0.5) * 2.5, darken: Math.min(1, localDark), tiltX: (rnd() - 0.5) * 1.6 });
        count += 1;
      }
    }
  }
  return count;
}

/** Corner posts on stone pads + top belt beams + diagonal braces (+ optional intermediate wall posts). */
export function buildCornerPosts(mesh, rnd, L, { y0 = L.floorY, top = L.wallTop, posts = true, pads = true, beamSides = ['front', 'back', 'right', 'left'], braces = true, charred = 0, postTilt = {}, midPosts = [], postW = 0.30, padH = 0.40, bracesUp = true } = {}) {
  const { halfW, halfD } = L;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * halfW, z = sz * halfD;
    if (pads) {
      const c = vary(P.stoneDark, rnd, 0.08);
      addBox(mesh, { center: [x, padH / 2, z], size: [postW + 0.18, padH, postW + 0.18], bevel: LOD1.on ? 0 : 0.04, color: mixc(c, P.stone[0], 0.5), edgeColor: scalec(P.stone[2], 0.95) });
    }
    if (posts) {
      const tilt = postTilt[`${sx},${sz}`] || [0, 0];
      const c = charred > 0 ? mixc(P.timber, P.char, clamp01(charred)) : vary(P.timber, rnd, 0.06);
      const h = top + 0.12 - y0;
      addBox(mesh, { center: [x, y0 + h / 2, z], size: [postW, h, postW], bevel: LOD1.on ? 0 : 0.03, color: c, edgeColor: scalec(c, 1.22), basis: eulerBasis([tilt[0], 0, tilt[1]]) });
    }
  }
  // intermediate wall posts (x,z) e.g. at bay joints along a long hall
  for (const [x, z, sxz = 0.26, szz = 0.16] of midPosts) {
    const c = charred > 0 ? mixc(P.timber, P.char, clamp01(charred)) : vary(P.timber, rnd, 0.06);
    const h = top + 0.08 - y0;
    addBox(mesh, { center: [x, y0 + h / 2, z], size: [sxz, h, szz], bevel: LOD1.on ? 0 : 0.025, color: c, edgeColor: scalec(c, 1.2) });
  }
  const beamY = top - 0.09;
  const bc = charred > 0 ? mixc(P.timberDark, P.char, clamp01(charred * 0.8)) : P.timberDark;
  const o = 0.06;
  if (beamSides.includes('front')) addBeam(mesh, { from: [-halfW - 0.16, beamY, halfD + o], to: [halfW + 0.16, beamY, halfD + o], width: 0.15, height: 0.20, bevel: LOD1.on ? 0 : 0.022, color: vary(bc, rnd, 0.05) });
  if (beamSides.includes('back')) addBeam(mesh, { from: [-halfW - 0.16, beamY, -halfD - o], to: [halfW + 0.16, beamY, -halfD - o], width: 0.15, height: 0.20, bevel: LOD1.on ? 0 : 0.022, color: vary(bc, rnd, 0.05) });
  if (beamSides.includes('right')) addBeam(mesh, { from: [halfW + o, beamY, -halfD - 0.16], to: [halfW + o, beamY, halfD + 0.16], width: 0.15, height: 0.20, bevel: LOD1.on ? 0 : 0.022, color: vary(bc, rnd, 0.05) });
  if (beamSides.includes('left')) addBeam(mesh, { from: [-halfW - o, beamY, -halfD - 0.16], to: [-halfW - o, beamY, halfD + 0.16], width: 0.15, height: 0.20, bevel: LOD1.on ? 0 : 0.022, color: vary(bc, rnd, 0.05) });
  if (braces && !LOD1.on) {
    const braceC = charred > 0 ? mixc(P.timberDark, P.char, clamp01(charred)) : P.timberDark;
    const dir = bracesUp ? 1 : 1;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const px = sx * halfW, pz = sz * halfD;
      addBeam(mesh, { from: [px - sx * 0.16, top - 0.20, pz + sz * 0.15], to: [px - sx * 0.92, top - 0.74 * dir, pz + sz * 0.115], width: 0.11, height: 0.11, bevel: 0.018, color: vary(braceC, rnd, 0.05), up: [0, 0, 1] });
      addBeam(mesh, { from: [px + sx * 0.15, top - 0.20, pz - sz * 0.16], to: [px + sx * 0.115, top - 0.74 * dir, pz - sz * 0.92], width: 0.11, height: 0.11, bevel: 0.018, color: vary(braceC, rnd, 0.05), up: [1, 0, 0] });
    }
  }
}

/** Approximate roof-tile surface height at |x|. */
export const roofSurfaceY = (L, x) => L.ridgeTop - (L.ridgeRise / L.roofOverX) * Math.abs(x);

/**
 * Roof trim: bargeboards along both gable edges, carved finials, overlapping ridge-cap blocks and
 * moss cushions on the tiles. `burn(side, z)` can return 0..1 char amount; `skipRidge(z)` drops caps.
 */
export function buildRoofTrim(mesh, rnd, L, { barge = true, ridge = true, finial = true, moss = true, burn = null, skipRidge = null, mossList = null, skipBarge = null } = {}) {
  const { wallTop, ridgeTop, halfD, roofOverX, roofOverZ } = L;
  const yPeak = ridgeTop - 0.10;
  const xEave = roofOverX - 0.08, yEave = wallTop - 0.16;
  for (const sz of [-1, 1]) {
    if (barge) for (const sx of [-1, 1]) {
      if (skipBarge && skipBarge(sz, sx)) continue;
      const from = [0, yPeak, sz * (roofOverZ - 0.06)];
      const to = [sx * xEave, yEave, sz * (roofOverZ - 0.06)];
      let col = vary(P.timberDark, rnd, 0.05);
      if (burn) { const b = burn(sz, 0); if (b > 0) col = mixc(col, P.char, clamp01(b)); }
      addBeam(mesh, { from, to, width: 0.10, height: 0.22, bevel: LOD1.on ? 0 : 0.02, color: col, up: [0, 0, 1] });
    }
    if (finial) {
      const fz = sz * (roofOverZ - 0.06);
      const b = burn ? clamp01(burn(sz, 0)) : 0;
      const c = mixc(P.timberDark, P.char, b * 0.7);
      addBox(mesh, { center: [0, yPeak + 0.18, fz], size: [0.16, 0.42, 0.14], bevel: LOD1.on ? 0 : 0.03, color: c });
      addSpike(mesh, { at: [0, yPeak + 0.38, fz], dir: [0, 1, 0], len: 0.42, r: 0.085, sides: 6, color: c, tipColor: scalec(c, 1.25) });
      if (!LOD1.on) addBox(mesh, { center: [0, yPeak + 0.24, fz], size: [0.24, 0.07, 0.20], bevel: 0.02, color: scalec(c, 1.15) });
    }
  }
  const ridgeLen = 2 * (roofOverZ - 0.15);
  if (ridge && LOD1.on) {
    addBox(mesh, { center: [0, ridgeTop - 0.04, 0], size: [0.34, 0.16, ridgeLen], bevel: 0, color: P.roofTileDark });
  } else if (ridge) {
    const n = Math.max(5, Math.round(ridgeLen / 1.0));
    for (let i = 0; i < n; i += 1) {
      const z = -(roofOverZ - 0.15) + (i + 0.5) * (ridgeLen / n);
      if (skipRidge && skipRidge(z)) continue;
      const b = burn ? clamp01(burn(0, z)) : 0;
      const c = mixc(vary(i % 2 ? P.roofTileDark : mixc(P.roofTile, P.roofTileDark, 0.35), rnd, 0.08), P.char, b * 0.8);
      addBox(mesh, { center: [0, ridgeTop - 0.04, z], size: [0.34, 0.16, ridgeLen / n + 0.04], bevel: 0.045, color: c, edgeColor: scalec(c, 1.2), basis: eulerBasis([0, 0, (rnd() - 0.5) * 1.5]) });
    }
  }
  if (moss && !LOD1.on) {
    const list = mossList ?? [[-1.7, 1.6, 0.32], [-1.2, -1.8, 0.22], [1.5, 0.4, 0.28], [1.9, -2.3, 0.24]];
    const large = (roofOverX > 3.2 || roofOverZ > 4.2);
    for (const [x, z, r] of list) {
      if (Math.abs(x) > roofOverX - 0.7 || Math.abs(z) > roofOverZ - 0.6) continue;
      const y = roofSurfaceY(L, x) + 0.04;
      const c = vary(rnd() < 0.5 ? P.moss : P.mossLight, rnd, 0.1);
      // muted graded moss patch (dark base -> moss top -> pale flecks), tucked flatter so it never reads as a green blob
      addBlob(mesh, {
        center: [x, y, z], radii: [r, 0.032, r * (0.7 + rnd() * 0.4)], seg: large ? 6 : 8, rings: large ? 2 : 3, color: c,
        colorFn: (p) => {
          const h = clamp01((p[1] - y) / 0.06 + 0.5);
          const base = mixc(mixc(P.moss, P.roofTileDark, 0.55), c, 0.28 + h * 0.55);
          const fleck = hash3(p[0] * 9.1, p[1] * 9.3, p[2] * 9.7);
          return scalec(mixc(base, P.mossLight, clamp01((fleck - 0.66) * 2.4) * 0.3), 0.74 + 0.3 * h);
        },
        rot: [0, rnd() * 90, (x < 0 ? 1 : -1) * 56],
      });
    }
  }
}

/** Chimney cap: bevelled stone cap + clay pots with soot gradient; ruined = jagged bricks. */
export function buildChimneyTop(mesh, rnd, x, yTop, z, { ruined = false, charred = 0, pots = 2 }) {
  if (LOD1.on) return;
  const stone = mixc(vary(P.stone[1], rnd, 0.08), P.char, clamp01(charred));
  if (!ruined) {
    addBox(mesh, { center: [x, yTop + 0.06, z], size: [1.06, 0.13, 1.06], bevel: 0.035, color: stone, edgeColor: scalec(stone, 1.2) });
    addBox(mesh, { center: [x, yTop + 0.15, z], size: [0.86, 0.07, 0.86], bevel: 0.025, color: scalec(stone, 0.9) });
    const spots = [[-0.22, 0.1, 0.42], [0.22, -0.12, 0.34], [0.2, 0.2, 0.28]];
    for (let i = 0; i < pots; i += 1) {
      const [ox, oz, h] = spots[i];
      const cc = mixc(P.clay, P.soot, 0.25 + rnd() * 0.3);
      addLathe(mesh, {
        x: x + ox, y: yTop + 0.17, z: z + oz, sides: 10, profile: [[0.15, 0], [0.17, 0.05], [0.13, h * 0.45], [0.15, h], [0.125, h], [0.11, h * 0.5]],
        colFn: (band) => (band < 0 ? P.soot : band === 1 ? scalec(cc, 1.12) : band === 2 ? scalec(cc, 0.92) : band === 3 ? mixc(cc, P.soot, 0.55) : band >= 4 ? P.soot : cc),
      });
    }
  } else {
    for (let i = 0; i < 4; i += 1) addStone(mesh, rnd, { center: [x + (rnd() - 0.5) * 0.7, yTop + 0.06 + rnd() * 0.12, z + (rnd() - 0.5) * 0.7], size: [0.34 + rnd() * 0.2, 0.16, 0.3 + rnd() * 0.16], rotY: rnd() * 80, darken: 0.55 + rnd() * 0.4 });
  }
}

/** Window glass pane with timber mullions (double-sided). */
export function addGlassPane(mesh, { x = 0, y = 0, z = 0, w = 0.8, h = 1.0, rotY = 0, mullions = true, glow = false, cols = 2, rows = 2, frame = false, frameCol = P.timberDark }) {
  const basis = eulerBasis([0, rotY, 0]);
  const at = (lx, ly, lz = 0) => vadd([x, y, z], vadd(vmul(basis[0], lx), vadd(vmul(basis[1], ly), vmul(basis[2], lz))));
  if (frame) {
    addBox(mesh, { center: at(0, h / 2 + 0.05, 0.0), size: [w + 0.26, 0.10, 0.14], bevel: LOD1.on ? 0 : 0.02, color: frameCol, basis });
    addBox(mesh, { center: at(0, -h / 2 - 0.06, 0.03), size: [w + 0.34, 0.09, 0.20], bevel: LOD1.on ? 0 : 0.02, color: scalec(frameCol, 1.12), basis });
    for (const sx of [-1, 1]) addBox(mesh, { center: at(sx * (w / 2 + 0.06), 0, 0.0), size: [0.11, h + 0.04, 0.13], bevel: LOD1.on ? 0 : 0.018, color: frameCol, basis });
  }
  const gcol = glow ? P.glassGlow : P.glass;
  const a = at(-w / 2, -h / 2), b = at(w / 2, -h / 2), c = at(w / 2, h / 2), d = at(-w / 2, h / 2);
  const g1 = mixc(gcol, P.glass, 0.45);
  mesh.quad(a, b, c, d, g1);
  mesh.quad(b, a, d, c, scalec(g1, 0.8));
  if (mullions && !LOD1.on) {
    const mc = P.timberDark;
    for (let i = 1; i < cols; i += 1) addBeam(mesh, { from: at(-w / 2 + (w * i) / cols, -h / 2, 0.025), to: at(-w / 2 + (w * i) / cols, h / 2, 0.025), width: 0.035, height: 0.05, bevel: 0.008, color: mc, up: basis[2] });
    for (let j = 1; j < rows; j += 1) addBeam(mesh, { from: at(-w / 2, -h / 2 + (h * j) / rows, 0.025), to: at(w / 2, -h / 2 + (h * j) / rows, 0.025), width: 0.05, height: 0.035, bevel: 0.008, color: mc, up: basis[2] });
  }
}

/** Timber window box with foliage + flowers. `out` = outward normal sign along local Z (rotY frame). */
export function buildFlowerBox(mesh, rnd, x, y, z, { rotY = 0, w = 1.22, kind = 'flower' } = {}) {
  const b = eulerBasis([0, rotY, 0]);
  const at = (lx, ly, lz) => [x + b[0][0] * lx + b[2][0] * lz, y + ly, z + b[0][2] * lx + b[2][2] * lz];
  addBox(mesh, { center: at(0, 0, 0.24), size: [w, 0.22, 0.26], bevel: LOD1.on ? 0 : 0.028, color: vary(P.timber, rnd, 0.05), basis: b });
  addBox(mesh, { center: at(0, 0.105, 0.24), size: [w - 0.1, 0.04, 0.20], bevel: LOD1.on ? 0 : 0.01, color: hex('#3a2c1e'), basis: b });
  if (LOD1.on) return;
  for (const sx of [-w * 0.37, w * 0.37]) addBeam(mesh, { from: at(sx, -0.04, 0.02), to: at(sx, -0.30, 0.20), width: 0.06, height: 0.06, bevel: 0.012, color: P.timberDark });
  const n = Math.max(3, Math.round(w / 0.29));
  const leafy = kind === 'herb';
  for (let i = 0; i < n; i += 1) {
    const fx = -w * 0.36 + (i / (n - 1)) * w * 0.72;
    const c = vary(leafy ? (i % 2 ? P.herb : P.herbPale) : (i % 2 ? P.leaf : P.leafLight), rnd, 0.12);
    const p = at(fx, 0.20 + rnd() * 0.05, 0.25 + (rnd() - 0.5) * 0.08);
    addBlob(mesh, { center: p, radii: [0.13 + rnd() * 0.03, (leafy ? 0.15 : 0.12) + rnd() * 0.05, 0.12], seg: 6, rings: 3, color: c, colorFn: (q, nn) => scalec(c, 0.8 + 0.35 * clamp01(nn[1] * 0.5 + 0.5)) });
  }
  const fp = leafy ? [P.herbFlower, P.flowerC, P.herbFlower, P.flowerA] : [P.flowerA, P.flowerB, P.flowerC, P.flowerD];
  for (let i = 0; i < Math.round(w * 6); i += 1) {
    const fx = -w * 0.40 + (i / Math.max(1, Math.round(w * 6) - 1)) * w * 0.80 + (rnd() - 0.5) * 0.05;
    addDiamond(mesh, at(fx, 0.33 + rnd() * 0.08, 0.27 + (rnd() - 0.5) * 0.1), 0.035 + rnd() * 0.012, pick(fp, rnd()));
  }
}

/** Iron wall lantern with warm glow-filled glass core. */
export function buildLantern(mesh, x, y, z, { rotY = 0 } = {}) {
  if (LOD1.on) return;
  const b = eulerBasis([0, rotY, 0]);
  const at = (lx, ly, lz) => [x + b[0][0] * lx + b[2][0] * lz, y + ly, z + b[0][2] * lx + b[2][2] * lz];
  addBeam(mesh, { from: at(0, 0.26, 0), to: at(0, 0.26, 0.34), width: 0.045, height: 0.045, bevel: 0.01, color: P.iron });
  addBeam(mesh, { from: at(0, 0.06, 0.30), to: at(0, 0.26, 0.30), width: 0.03, height: 0.03, bevel: 0.008, color: P.iron });
  const c = at(0, -0.05, 0.30);
  addBox(mesh, { center: c, size: [0.13, 0.22, 0.13], bevel: 0.015, color: P.glassGlow, edgeColor: hex('#ffd98a'), basis: b });
  addBox(mesh, { center: at(0, 0.085, 0.30), size: [0.19, 0.045, 0.19], bevel: 0.014, color: P.iron, basis: b });
  addBox(mesh, { center: at(0, -0.185, 0.30), size: [0.17, 0.04, 0.17], bevel: 0.012, color: P.iron, basis: b });
  addSpike(mesh, { at: at(0, 0.10, 0.30), dir: [0, 1, 0], len: 0.10, r: 0.11, sides: 4, color: P.iron, phase: Math.PI / 4, basisRef: b[0] });
  addBox(mesh, { center: c, size: [0.155, 0.05, 0.155], bevel: 0.008, color: P.ironLight, basis: b });
}

export function addBarrel(mesh, rnd, x, z, { r = 0.30, h = 0.74, rot = 0, base = null } = {}) {
  const stave = [0.86, 1.0, 1.06, 1.0, 0.88];
  const ys = [0, 0.16, 0.37, 0.58, 0.74];
  const bc = base ?? vary(P.timber, rnd, 0.06);
  addLathe(mesh, {
    x, y: 0, z, sides: 12, phase: rot,
    profile: stave.map((k, i) => [r * (k / 1.06), ys[i] * (h / 0.74)]),
    colFn: (band, i) => (band < 0 ? scalec(bc, 0.5) : band === 4 ? vary(bc, rnd, 0.08) : vary(i % 2 ? bc : scalec(bc, 0.88), rnd, 0.7)),
  });
  for (const [hy, hr] of [[0.17, r * 1.01], [0.56, r * 1.03]]) addLathe(mesh, { x, y: hy * (h / 0.74), z, sides: 12, phase: rot, profile: [[hr + 0.012, 0], [hr + 0.012, 0.045]], colFn: (b, i) => (i % 2 ? P.iron : P.ironLight), capTop: false, capBottom: false });
  addLathe(mesh, { x, y: 0.72 * (h / 0.74), z, sides: 12, phase: rot, profile: [[r * 0.81, 0.0], [r * 0.81, 0.025]], colFn: () => scalec(P.timberLight, 0.9), capTop: true, capBottom: false });
}

export function addBench(mesh, rnd, x, z, rotY = 0) {
  const b = eulerBasis([0, rotY, 0]);
  const at = (lx, ly, lz) => [x + b[0][0] * lx + b[2][0] * lz, ly, z + b[0][2] * lx + b[2][2] * lz];
  const tc = vary(P.timber, rnd, 0.06);
  addBox(mesh, { center: at(0, 0.46, 0), size: [0.44, 0.075, 1.5], bevel: LOD1.on ? 0 : 0.02, color: tc, basis: b });
  addBox(mesh, { center: at(0.19, 0.80, 0), size: [0.07, 0.38, 1.5], bevel: LOD1.on ? 0 : 0.02, color: vary(tc, rnd, 0.05), basis: eulerBasis([0, rotY, -8]) });
  for (const lz of [-0.62, 0.62]) addBox(mesh, { center: at(0, 0.225, lz), size: [0.36, 0.45, 0.10], bevel: LOD1.on ? 0 : 0.022, color: P.timberDark, basis: b });
}

export function addWoodPile(mesh, rnd, x, z, { logs = 7, len = 0.62, r = 0.07, axis = 'z' } = {}) {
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
      addTube(mesh, { points: [p0, p1], radii: r * (0.9 + rnd() * 0.16), sides: LOD1.on ? 5 : 6, color: bark, colorFn: (l, s) => (s % 2 ? bark : scalec(bark, 1.12)), cap: true, phase: rnd() });
      placed += 1;
    }
  }
}

export function addPot(mesh, rnd, x, z, s = 1, col = P.clay, y0 = 0) {
  if (LOD1.on) return;
  const c = vary(col, rnd, 0.08);
  addLathe(mesh, { x, y: y0, z, sides: 8, profile: [[0.09 * s, 0], [0.14 * s, 0.1 * s], [0.17 * s, 0.22 * s], [0.14 * s, 0.28 * s], [0.11 * s, 0.29 * s], [0.10 * s, 0.24 * s]], colFn: (b, i) => (b < 0 ? scalec(c, 0.5) : i % 2 ? c : scalec(c, 0.88)) });
}

export function addRubblePile(mesh, rnd, { cx, cz, rx, rz, count, yMax = 0.9, big = 0.36, small = 0.12, darken = 0.3, tiles = 0, grade = null, ash = false }) {
  if (LOD1.on) { count = Math.ceil(count * 0.46); tiles = Math.ceil(tiles * 0.5); }
  const applyG = (c, p) => clampc(grade ? grade(c, p) : c);
  if (ash && !LOD1.on) {
    // scorched-earth / ash patch under the pile, lifted just above the ground plane (no z-fighting)
    const n = 12, ring = [];
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2;
      const rr = 0.8 + 0.28 * hash3(i * 1.7 + 3, cx * 0.7, cz * 0.7);
      ring.push([cx + Math.cos(a) * rx * 1.12 * rr, 0.014, cz + Math.sin(a) * rz * 1.12 * rr]);
    }
    const c0 = applyG(mixc(P.charMid, P.soot, 0.55), [cx, 0, cz]);
    for (let i = 0; i < n; i += 1) {
      const p = ring[i], q = ring[(i + 1) % n];
      const ci = applyG(mixc(mixc(P.charMid, P.soot, 0.45), P.ash, 0.25 + 0.35 * hash3(i * 3.1, 2.2, 1.1)), [p[0], 0, p[2]]);
      mesh.tri([cx, 0.014, cz], q, p, [c0, ci, ci]);
    }
  }
  for (let i = 0; i < count; i += 1) {
    const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd());
    const x = cx + Math.cos(a) * rx * rr, z = cz + Math.sin(a) * rz * rr;
    const mound = Math.max(0.0, 1 - rr) * yMax;
    // size gradation: a few large chunks, medium blocks, many small chips toward the rim
    const roll = rnd();
    const base = roll > 0.8 ? big * (0.95 + rnd() * 0.3) : roll > 0.38 ? big * (0.52 + rnd() * 0.36) : small + rnd() * Math.max(0.02, big * 0.32 - small) * 0.75;
    const s = Math.max(0.075, base * (0.62 + 0.38 * (1 - rr)));
    const y = 0.035 + mound * 0.5 + s * 0.36;
    // grey stone mid-tone mixed toward stoneDark; soot feeds off `darken`, then optional grade()
    const pr = rnd();
    let col = pr < 0.42 ? P.stone[1] : pr < 0.72 ? P.stone[3] : pr < 0.9 ? P.stone[4] : P.stone[2];
    col = mixc(col, P.stoneDark, 0.22 + 0.28 * rnd());
    if (rnd() < darken * 0.3) col = mixc(col, P.char, 0.35);
    col = applyG(col, [x, y, z]);
    addStone(mesh, rnd, {
      center: [x, y, z], size: [s * (0.82 + rnd() * 0.5), s * (0.46 + rnd() * 0.36), s * (0.7 + rnd() * 0.5)],
      color: col, darken: 0, rotY: rnd() * 180, tiltX: (rnd() - 0.5) * 34, tiltZ: (rnd() - 0.5) * 34,
      bevel: s > 0.17 ? 0.022 : 0,
    });
    if (!LOD1.on && i < count * 0.26) {
      // small angular chips beside the larger blocks
      const cs = Math.max(0.055, small * (0.5 + rnd() * 0.55));
      const ca = rnd() * Math.PI * 2, cr = 0.14 + rnd() * 0.38;
      const chipC = [x + Math.cos(ca) * cr, 0.03 + cs * 0.28, z + Math.sin(ca) * cr];
      addStone(mesh, rnd, {
        center: chipC, size: [cs * (0.95 + rnd() * 0.5), cs * (0.5 + rnd() * 0.3), cs * (0.8 + rnd() * 0.45)],
        color: applyG(mixc(P.stone[4], P.char, 0.28 + 0.24 * rnd()), chipC), darken: 0,
        rotY: rnd() * 180, tiltX: (rnd() - 0.5) * 42, tiltZ: (rnd() - 0.5) * 42, bevel: 0,
      });
    }
  }
  for (let i = 0; i < tiles; i += 1) {
    const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd());
    const x = cx + Math.cos(a) * rx * 1.12 * rr, z = cz + Math.sin(a) * rz * 1.12 * rr;
    const ty = 0.085 + rnd() * 0.075;
    let c = mixc(vary(rnd() < 0.45 ? P.roofTileDark : P.roofGrade, rnd, 0.12), P.roofTile, rnd() * 0.28);
    c = mixc(c, P.soot, 0.18 + rnd() * 0.34);
    addBox(mesh, {
      center: [x, ty, z], size: [0.2 + rnd() * 0.09, 0.065, 0.24 + rnd() * 0.09], bevel: LOD1.on ? 0 : 0.026,
      color: applyG(c, [x, ty, z]), edgeColor: applyG(mixc(c, P.char, 0.42), [x, ty, z]),
      basis: eulerBasis([(rnd() - 0.5) * 34, rnd() * 180, (rnd() - 0.5) * 34]),
    });
  }
}

/**
 * Collapsed roof plane: a broken slab of tiled roof leaning down from a high-edge contact point `high`
 * (resting on a surviving wall stub / rubble) along horizontal direction (dx,dz), tile-side up in the
 * weathered roof grade, charred underside + jagged broken edges, with charred rafters still attached
 * underneath. Slope clamped to 20-45 deg from horizontal; nothing vertical, nothing floating.
 */
/** Snapped chimney: a low stack of sooted blocks standing on the ground (same shape in LOD0 and LOD1). */
export function addChimneyStump(mesh, rnd, x, z, { h = 2.1, w = 0.9 } = {}) {
  const courses = 6, ch = h / courses;
  for (let i = 0; i < courses; i += 1) {
    const broken = i >= courses - 2;
    const s = broken ? w * (i === courses - 1 ? 0.45 : 0.7) : w;
    const off = broken ? (w - s) / 2 : 0;
    addStone(mesh, rnd, { center: [x - off, ch * (i + 0.5), z - off * 0.6], size: [s, ch * 1.04, s], color: mixc(vary(P.stone[1], rnd, 0.08), P.char, 0.3 + 0.07 * i), rotY: (rnd() - 0.5) * 7 });
  }
}

/** A fallen beam: low end on the ground, high end no higher than the rubble mounds can carry. */
export function addFallenBeam(mesh, opts) {
  const { from, to } = opts;
  const flip = from[1] > to[1];
  const lo = flip ? to : from, hi = flip ? from : to;
  const low = [lo[0], Math.min(lo[1], 0.3), lo[2]], high = [hi[0], Math.min(hi[1], 1.15), hi[2]];
  addBeam(mesh, { ...opts, from: flip ? high : low, to: flip ? low : high });
}

export function addCollapsedRoof(mesh, rnd, {
  high, dx, dz, len = 2.6, wid = 1.9, lowY = 0.22, grade = null, rows = 4, cols = 3, rafters = 3, jag = 0.34,
}) {
  const hl = Math.hypot(dx, dz) || 1;
  const d = [dx / hl, dz / hl];
  const w = [-d[1], d[0]];
  const rise = Math.max(0.05, high[1] - lowY);
  const slope = Math.max(0.34, Math.min(0.76, Math.asin(Math.max(0, Math.min(0.99, rise / len)))));
  const cS = Math.cos(slope), sS = Math.sin(slope);
  const eX = [d[0] * cS, -sS, d[1] * cS];
  const eN = [d[0] * sS, cS, d[1] * sS];
  const eZ = [w[0], 0, w[1]];
  const at = (u, v, h) => {
    const x = high[0] + eX[0] * u + eZ[0] * v + eN[0] * h;
    const y = high[1] + eX[1] * u + eZ[1] * v + eN[1] * h;
    const z = high[2] + eX[2] * u + eZ[2] * v + eN[2] * h;
    return [x, Math.max(0.008, y), z];
  };
  const applyG = (c, p) => clampc(grade ? grade(c, p) : c);
  const thickness = 0.15;
  const shadeTile = (r, c, u, v) => {
    const t = hash3(r * 2.7 + 1.3, c * 4.1 + 5.2, len * 3.3 + wid);
    let out = mixc(P.roofTile, P.roofGrade, 0.22 + 0.4 * hash3(u * 1.9, v * 1.7, r * 2.1));
    out = mixc(out, P.roofTileDark, clamp01((0.45 - hash3(u * 3.7 + 2, v * 3.1, c * 1.9)) * 2.4) * 0.6);
    out = mixc(out, mixc(P.roofTile, hex('#8a7458'), 0.45), clamp01((hash3(u * 5.1, v * 4.7 + 3, r) - 0.72) * 3) * 0.32);
    out = mixc(out, P.soot, clamp01(t * 0.42 + 0.08 * r) * 0.42);
    return applyG(scalec(out, 0.94 + 0.2 * hash3(u * 2.3, v * 2.9, c * 3.1)), at(u, v, thickness));
  };
  const shadeChar = (u, v) => {
    const n = hash3(u * 4.1, v * 3.7, 2.2);
    let out = mixc(P.char, P.charMid, 0.2 + 0.45 * n);
    out = mixc(out, P.soot, 0.25 + 0.35 * hash3(u * 6.3, v * 2.1, 7.7));
    return applyG(out, at(u, v, -thickness * 0.5));
  };
  const uStep = len / rows, vStep = wid / cols;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const cu0 = r * uStep, cv0 = -wid / 2 + c * vStep;
      let u0 = cu0, u1 = cu0 + uStep, v0 = cv0, v1 = cv0 + vStep;
      const edgeU = cu0 < 1e-4 || r === rows - 1, edgeV = c === 0 || c === cols - 1;
      if (!edgeU && !edgeV && hash3(r * 5.3 + 1, c * 7.1 + 2, 9.2) < 0.1) continue;
      if (r === rows - 1 && hash3(c * 9.7 + 3, 4.4, 1.9) < 0.22 && cols > 1) continue;
      if (r === 0 && hash3(c * 6.1 + 7, 2.8, 5.4) < 0.14 && cols > 1) continue;
      if (edgeU) {
        const tr = jag * uStep * hash3(c * 8.3 + r, 3.1, 2.4);
        if (r === 0) u0 += tr; else u1 -= tr;
      }
      if (edgeV) {
        const tr = jag * vStep * hash3(r * 6.7 + c, 5.5, 8.1);
        if (c === 0) v0 += tr; else v1 -= tr;
      }
      if (u1 - u0 < 0.06 || v1 - v0 < 0.06) continue;
      const uc = (u0 + u1) / 2, vc = (v0 + v1) / 2;
      const tiltH = thickness * 0.5 + 0.018 * hash3(r * 3.3, c * 4.4, 1.1);
      const topC = shadeTile(r, c, uc, vc);
      const sideC = shadeChar(uc, vc);
      addBox(mesh, {
        center: at(uc, vc, tiltH), size: [u1 - u0 + (r < rows - 1 ? 0.035 : 0), thickness, v1 - v0 + 0.012],
        bevel: LOD1.on ? 0 : 0.022, basis: [eX, eN, eZ],
        color: ({ axis, s }) => (axis === 1 && s > 0 ? topC : sideC),
        edgeColor: (base, mode) => mixc(base, P.char, mode === 'corner' ? 0.55 : 0.4),
      });
    }
  }
  if (rafters > 0) {
    for (let k = 0; k < rafters; k += 1) {
      const v = wid * (-0.34 + (0.68 * k) / Math.max(1, rafters - 1)) + (hash3(k * 3.1, len, wid) - 0.5) * 0.16;
      const uA = 0.08 + hash3(k * 4.7, 1.2, 3.3) * 0.12;
      const uB = len + 0.06 + hash3(k * 6.1, 2.4, 5.6) * 0.1;
      const hB = -(thickness * 0.5 + 0.06);
      const cA = shadeChar(0.2, v), cB = shadeChar(len, v);
      addBeam(mesh, {
        from: at(uA, v, hB), to: at(uB, v, hB), width: 0.085, height: 0.115, bevel: LOD1.on ? 0 : 0.018,
        color: mixc(cA, cB, 0.5), up: eN,
      });
    }
    if (!LOD1.on && rafters >= 2) {
      const up = len * 0.44;
      addBeam(mesh, {
        from: at(up, -wid * 0.42, -(thickness * 0.5 + 0.14)), to: at(up, wid * 0.42, -(thickness * 0.5 + 0.14)),
        width: 0.085, height: 0.105, bevel: 0.016, color: shadeChar(up, 0), up: eN,
      });
    }
  }
  return { high: at(0, 0, 0), mid: at(len * 0.5, 0, 0), low: at(len, 0, 0), dir: d };
}

/**
 * Add a kit part clipped geometrically against a height field `field(x,z) -> world y` (triangles are
 * subdivided once and clipped along the field, so wall stubs end in ragged broken tops instead of
 * full-height triangular sails; the height-field values themselves are unchanged).
 */
export function addKitClipped(mesh, name, place, tint, field, { subdiv = !LOD1.on } = {}) {
  const tmp = new ColourMesh();
  addKit(tmp, name, place, { colorFn: tint });
  const src = [];
  for (const t of tmp.tris) {
    if (!subdiv) { src.push(t); continue; }
    const [a, b, c] = t.v;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const area = 0.5 * Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]);
    if (area < 0.32) { src.push(t); continue; }
    const m01 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    const m12 = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2, (b[2] + c[2]) / 2];
    const m20 = [(c[0] + a[0]) / 2, (c[1] + a[1]) / 2, (c[2] + a[2]) / 2];
    const col = t.c[0];
    src.push({ v: [a, m01, m20], n: t.n, c: [col, col, col] }, { v: [m01, b, m12], n: t.n, c: [col, col, col] }, { v: [m20, m12, c], n: t.n, c: [col, col, col] }, { v: [m01, m12, m20], n: t.n, c: [col, col, col] });
  }
  let added = 0;
  for (const t of src) {
    const pts = t.v.map((p) => ({ p, s: p[1] - field(p[0], p[2]) }));
    if (pts.every((q) => q.s > 0)) continue;
    const col = t.c[0];
    if (pts.every((q) => q.s <= 0)) { mesh.tri(pts[0].p, pts[1].p, pts[2].p, col); added += 1; continue; }
    const outP = [];
    for (let i = 0; i < 3; i += 1) {
      const A = pts[i], B = pts[(i + 1) % 3];
      if (A.s <= 0) outP.push(A.p);
      if ((A.s < 0 && B.s > 0) || (A.s > 0 && B.s < 0)) {
        const k = A.s / (A.s - B.s);
        outP.push([A.p[0] + (B.p[0] - A.p[0]) * k, A.p[1] + (B.p[1] - A.p[1]) * k, A.p[2] + (B.p[2] - A.p[2]) * k]);
      }
    }
    if (outP.length < 3) continue;
    for (let i = 1; i + 1 < outP.length; i += 1) { mesh.tri(outP[0], outP[i], outP[i + 1], col); added += 1; }
  }
  return added;
}

/** Fallen plank door lying flat on the rubble (charred, slightly skewed) centred at (x,z). */
export function addFallenPlankDoor(mesh, rnd, { x = 0, z = 0, w = 1.04, h = 2.14, yaw = 16, y = 0.16, color = null, planks = 4, strapRows = 2 } = {}) {
  const tmp = new ColourMesh();
  addPlankDoor(tmp, rnd, { x: 0, y: 0, z: 0, w, h, rotY: 0, open: 0, planks, strapRows, color: color ?? P.timberDark });
  const a = yaw * DEG, ca = Math.cos(a), sa = Math.sin(a);
  // local door: x 0..w (width), y 0..h (height), z ~0..0.18 (thickness, outward +z)
  // lay flat: width -> world X (rotated by yaw), height -> world Z (rotated by yaw), thickness -> world Y
  const fn = (p) => {
    const lx = p[0] - w / 2, lz = p[1] - h / 2, th = p[2];
    return [x + lx * ca + lz * sa, Math.max(0.02, y - th + 0.08 * (lz / Math.max(0.5, h / 2))), z - lx * sa + lz * ca];
  };
  for (const t of tmp.tris) mesh.tri(fn(t.v[0]), fn(t.v[1]), fn(t.v[2]), t.c[0]);
}

/** Dark interior ceiling board (hides the hollow shell when the roof is open). */
export function addAtticShade(mesh, { x0, x1, z0, z1, y, col = hex('#2a211a'), ribs = 3 }) {
  const c = col;
  mesh.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], c);
  mesh.quad([x0, y - 0.03, z0], [x1, y - 0.03, z0], [x1, y - 0.03, z1], [x0, y - 0.03, z1], scalec(c, 0.6));
  for (let i = 0; i < ribs; i += 1) {
    const z = z0 + (i + 0.5) * ((z1 - z0) / ribs);
    addBeam(mesh, { from: [x0, y - 0.02, z], to: [x1, y - 0.02, z], width: 0.14, height: 0.18, bevel: LOD1.on ? 0 : 0.02, color: scalec(hex('#3a2b20'), 0.9) });
  }
}

/**
 * Plank door leaf (hinged at local x = -w/2 when open != 0), vertical boards + iron straps/battens.
 * RotY = 0 faces +Z; open (deg) swings the leaf around its hinge edge towards +Z (positive) or -Z.
 */
export function addPlankDoor(mesh, rnd, { x = 0, y = 0, z = 0, w = 1.0, h = 2.15, rotY = 0, open = 0, planks = 4, color = null, strapRows = 2, studs = true, rounded = false } = {}) {
  const base = color ?? vary(P.timber, rnd, 0.05);
  const th = 0.075;
  const hinge = eulerBasis([0, rotY + open, 0]);
  const H = [x, y, z];                         // hinge point at floor, leaf extends +X from hinge
  const at = (lx, ly, lz) => vadd(H, vadd(vmul(hinge[0], lx), vadd(vmul(hinge[1], ly), vmul(hinge[2], lz))));
  const pw = w / planks;
  for (let i = 0; i < planks; i += 1) {
    const c = vary(i % 2 ? base : scalec(base, 0.9), rnd, 0.05);
    const cx = (i + 0.5) * pw;
    addBox(mesh, { center: at(cx, h / 2 + 0.03, 0.1), size: [pw - 0.012, h - (rounded && i === planks - 1 ? 0 : 0), th], bevel: LOD1.on ? 0 : 0.014, color: c, basis: hinge });
  }
  // two horizontal battens on the inside face
  for (const by of [0.45, h - 0.5]) addBox(mesh, { center: at(w / 2, by, 0.035), size: [w - 0.06, 0.13, 0.05], bevel: LOD1.on ? 0 : 0.012, color: scalec(P.timberDark, 0.95), basis: hinge });
  // iron straps + studs on the outside face
  if (!LOD1.on) {
    for (let r = 0; r < strapRows; r += 1) {
      const sy = h * (r === 0 ? 0.16 : r === 1 ? 0.84 : 0.5);
      addBox(mesh, { center: at(w * 0.5, sy, 0.142), size: [w - 0.04, 0.095, 0.028], bevel: 0.01, color: P.iron, edgeColor: P.ironLight, basis: hinge });
      if (studs) for (let k = 0; k < 3; k += 1) addBox(mesh, { center: at(w * (0.14 + k * 0.36), sy, 0.165), size: [0.05, 0.05, 0.03], bevel: 0.012, color: P.ironLight, basis: hinge });
    }
    // ring pull
    addBox(mesh, { center: at(w - 0.16, h * 0.47, 0.16), size: [0.11, 0.11, 0.035], bevel: 0.02, color: P.ironRust, edgeColor: P.gold, basis: hinge });
  }
}

/** Hanging inn/apothecary sign: iron bracket + chains + framed board with a painted emblem. */
export function addHangingSign(mesh, rnd, { x, y, z, side = 1, rotY = 0, emblem = 'mug', w = 0.86, h = 0.70, colors = null } = {}) {
  const b = eulerBasis([0, rotY, 0]);
  const at = (lx, ly, lz) => [x + b[0][0] * lx + b[2][0] * lz, y + ly, z + b[0][2] * lx + b[2][2] * lz];
  const out = side; // +1 = out along local +Z
  // bracket arm
  addBeam(mesh, { from: at(0, 0, 0), to: at(0, 0, out * (w + 0.34)), width: 0.055, height: 0.07, bevel: LOD1.on ? 0 : 0.012, color: P.iron });
  if (!LOD1.on) addBeam(mesh, { from: at(0, -0.42, 0), to: at(0, -0.03, out * 0.5), width: 0.04, height: 0.05, bevel: 0.01, color: P.iron });
  // board centre
  const cx = 0, cy = -0.16 - h / 2, cz = out * (w * 0.5 + 0.22);
  const board = eulerBasis([0, rotY + 90, 0]);
  const frameC = P.timberDark, faceC = colors?.face ?? P.parchment;
  addBox(mesh, { center: at(cx, cy, cz), size: [w, h, 0.06], bevel: LOD1.on ? 0 : 0.02, color: frameC, edgeColor: scalec(frameC, 1.25), basis: board });
  // painted face panels (both sides of the board)
  for (const s of [-1, 1]) {
    const p = at(cx, cy, cz + s * 0.034);
    addBox(mesh, { center: p, size: [w - 0.14, h - 0.14, 0.012], bevel: 0, color: faceC, basis: board });
  }
  // chains
  if (!LOD1.on) for (const off of [-w * 0.32, w * 0.32]) addBeam(mesh, { from: at(off, 0, cz), to: at(off, -0.14, cz), width: 0.022, height: 0.03, bevel: 0, color: P.iron });
  // emblem (flat relief on both faces): mug / mortar / crossed keys / shield
  const ecol = colors?.emblem ?? P.gold;
  const ez = cz;
  const emblemShapes = (s) => {
    const zz = ez + s * 0.05;
    if (emblem === 'mug') {
      addBox(mesh, { center: at(cx - 0.04, cy - 0.03, zz), size: [0.20, 0.24, 0.03], bevel: LOD1.on ? 0 : 0.012, color: colors?.emblem2 ?? P.ale, basis: board });
      addBox(mesh, { center: at(cx - 0.04, cy + 0.115, zz), size: [0.23, 0.06, 0.04], bevel: LOD1.on ? 0 : 0.012, color: P.clothCream, basis: board });
      addBox(mesh, { center: at(cx + 0.115, cy - 0.02, zz), size: [0.055, 0.15, 0.03], bevel: LOD1.on ? 0 : 0.01, color: ecol, basis: board });
      addBox(mesh, { center: at(cx + 0.155, cy + 0.045, zz), size: [0.06, 0.05, 0.03], bevel: 0, color: ecol, basis: board });
      addBox(mesh, { center: at(cx + 0.155, cy - 0.075, zz), size: [0.06, 0.05, 0.03], bevel: 0, color: ecol, basis: board });
    } else if (emblem === 'mortar') {
      // mortar bowl + pestle + leaf sprig
      addBox(mesh, { center: at(cx, cy - 0.07, zz), size: [0.26, 0.10, 0.03], bevel: LOD1.on ? 0 : 0.012, color: ecol, basis: board });
      addBox(mesh, { center: at(cx, cy + 0.015, zz), size: [0.17, 0.09, 0.03], bevel: 0, color: ecol, basis: board });
      addBox(mesh, { center: at(cx + 0.055, cy + 0.085, zz), size: [0.05, 0.19, 0.03], bevel: 0, color: P.herb, basis: eulerBasis([0, rotY + 90, 24]) });
      addBox(mesh, { center: at(cx - 0.12, cy + 0.06, zz), size: [0.10, 0.05, 0.03], bevel: 0, color: P.herb, basis: eulerBasis([0, rotY + 90, -30]) });
      addBox(mesh, { center: at(cx + 0.0, cy + 0.13, zz), size: [0.05, 0.11, 0.03], bevel: 0, color: P.herb, basis: eulerBasis([0, rotY + 90, 12]) });
    } else if (emblem === 'keys') {
      for (const k of [-1, 1]) {
        addBox(mesh, { center: at(cx + k * 0.06, cy + 0.02, zz), size: [0.045, 0.30, 0.03], bevel: 0, color: ecol, basis: eulerBasis([0, rotY + 90, k * 22]) });
        addBox(mesh, { center: at(cx + k * 0.10, cy + 0.16, zz), size: [0.11, 0.11, 0.03], bevel: LOD1.on ? 0 : 0.02, color: ecol, basis: eulerBasis([0, rotY + 90, k * 22]) });
      }
    } else { // 'shield' / 'wheat' generic emblem
      addBox(mesh, { center: at(cx, cy, zz), size: [0.22, 0.26, 0.03], bevel: LOD1.on ? 0 : 0.015, color: ecol, basis: board });
      addBox(mesh, { center: at(cx, cy, zz + s * 0.01), size: [0.08, 0.20, 0.025], bevel: 0, color: P.clothDeep, basis: board });
      addBox(mesh, { center: at(cx, cy, zz + s * 0.012), size: [0.18, 0.07, 0.025], bevel: 0, color: P.clothDeep, basis: board });
    }
  };
  emblemShapes(1); emblemShapes(-1);
}

/** Striped cloth awning sloping out from the wall, with scalloped valance. rotY = facing of the wall. */
export function addAwning(mesh, rnd, { x, y, z, rotY = 0, w = 3.0, drop = 0.95, out = 1.35, stripes = 6, colA = P.cloth, colB = P.clothCream, poles = true } = {}) {
  const b = eulerBasis([0, rotY, 0]);
  const at = (lx, ly, lz) => [x + b[0][0] * lx + b[2][0] * lz, y + ly, z + b[0][2] * lx + b[2][2] * lz];
  // frame: wall ledger + two side arms + front rail
  addBeam(mesh, { from: at(-w / 2, 0.05, 0.03), to: at(w / 2, 0.05, 0.03), width: 0.07, height: 0.09, bevel: LOD1.on ? 0 : 0.014, color: P.timberDark, up: b[2] });
  addBeam(mesh, { from: at(-w / 2 + 0.04, 0.02, 0.03), to: at(-w / 2 + 0.04, -drop + 0.06, out), width: 0.06, height: 0.08, bevel: LOD1.on ? 0 : 0.012, color: P.timberDark, up: b[0] });
  addBeam(mesh, { from: at(w / 2 - 0.04, 0.02, 0.03), to: at(w / 2 - 0.04, -drop + 0.06, out), width: 0.06, height: 0.08, bevel: LOD1.on ? 0 : 0.012, color: P.timberDark, up: b[0] });
  addBeam(mesh, { from: at(-w / 2, -drop + 0.05, out), to: at(w / 2, -drop + 0.05, out), width: 0.06, height: 0.07, bevel: LOD1.on ? 0 : 0.012, color: P.timberDark, up: b[2] });
  // cloth stripes: thin sloped panels, alternating colours, slight sag in the middle
  const sw = w / stripes;
  for (let i = 0; i < stripes; i += 1) {
    const cx = -w / 2 + (i + 0.5) * sw;
    const col = vary(i % 2 ? colA : colB, rnd, 0.05);
    const p0 = at(cx, 0.03, 0.05), p1 = at(cx, -drop + 0.02, out + 0.02);
    const mid = vmul(vadd(p0, p1), 0.5);
    const dir = vsub(p1, p0), len = vlen(dir);
    // basis: ex along X, ey = normal approx (up/out), ez along slope
    const ez = vmul(dir, 1 / len);
    let ex = b[0];
    const ey = vnorm(vcross(ez, ex)); ex = vcross(ey, ez);
    addBox(mesh, { center: mid, size: [sw * 0.97, 0.035, len], bevel: LOD1.on ? 0 : 0.012, color: col, edgeColor: scalec(col, 1.14), basis: [ex, ey, ez] });
    // scalloped valance flap hanging at the front edge
    addBox(mesh, { center: at(cx, -drop - 0.09, out + 0.03), size: [sw * 0.92, 0.20, 0.03], bevel: LOD1.on ? 0 : 0.012, color: vary(col, rnd, 0.05), basis: b });
  }
  if (poles && !LOD1.on) {
    for (const sx of [-w / 2 + 0.05, w / 2 - 0.05]) addBox(mesh, { center: at(sx, (-drop + 0.02) / 2, out + 0.01), size: [0.075, drop + 0.05, 0.075], bevel: 0.014, color: vary(P.timber, rnd, 0.05), basis: b });
  }
}

/** Raised herb planter box with soil, leafy herbs and flowers (apothecary garden). `rotY` rotates the long axis. */
export function addHerbBed(mesh, rnd, x, z, { len = 1.3, wid = 0.62, h = 0.34, rotY = 0, style = 'mixed' } = {}) {
  const b = eulerBasis([0, rotY, 0]);
  const at = (lx, ly, lz) => [x + b[0][0] * lx + b[2][0] * lz, ly, z + b[0][2] * lx + b[2][2] * lz];
  // plank frame: 2 long sides + 2 ends + corner posts + soil
  for (const sz of [-1, 1]) addBox(mesh, { center: at(0, h / 2, sz * (wid / 2 - 0.03)), size: [len, h, 0.06], bevel: LOD1.on ? 0 : 0.016, color: vary(P.timber, rnd, 0.06), basis: b });
  for (const sx of [-1, 1]) addBox(mesh, { center: at(sx * (len / 2 - 0.03), h / 2, 0), size: [0.06, h, wid], bevel: LOD1.on ? 0 : 0.016, color: vary(P.timberDark, rnd, 0.06), basis: b });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) addBox(mesh, { center: at(sx * (len / 2 - 0.03), h / 2 + 0.03, sz * (wid / 2 - 0.03)), size: [0.11, h + 0.06, 0.11], bevel: LOD1.on ? 0 : 0.018, color: P.timberDark, basis: b });
  addBox(mesh, { center: at(0, h - 0.06, 0), size: [len - 0.12, 0.07, wid - 0.12], bevel: 0, color: hex('#3b2c20'), basis: b });
  if (LOD1.on) return;
  const n = Math.round(len / 0.24);
  for (let i = 0; i < n; i += 1) {
    const lx = -len / 2 + 0.2 + (i / Math.max(1, n - 1)) * (len - 0.4);
    const lz = (rnd() - 0.5) * (wid - 0.28);
    const tall = style === 'tall' || (style === 'mixed' && i % 3 === 1);
    const c = vary(tall ? mixc(P.herb, P.leafDark, 0.3) : pick([P.herb, P.herbPale, P.leafLight, P.leaf], rnd()), rnd, 0.12);
    const p = at(lx, h + (tall ? 0.22 : 0.12) + rnd() * 0.04, lz);
    addBlob(mesh, { center: p, radii: [tall ? 0.11 : 0.145, tall ? 0.27 : 0.16, tall ? 0.11 : 0.13], seg: 6, rings: 4, color: c, colorFn: (q, nn) => scalec(c, 0.78 + 0.36 * clamp01(nn[1] * 0.5 + 0.5)) });
    // spiky herb sprigs give the bed a leafy, less blob-like outline
    if (style === 'tall' || (style === 'mixed' && i % 3 === 1)) addSpike(mesh, { at: at(lx + 0.05, h + 0.18, lz + 0.03), dir: [0.3, 1, 0.15], len: 0.2, r: 0.04, sides: 4, color: mixc(c, P.herbPale, 0.3) });
    if (i % 2 === 0) addDiamond(mesh, at(lx + 0.04, h + (tall ? 0.44 : 0.28), lz + 0.03), 0.042, pick([P.herbFlower, P.flowerA, P.flowerC, P.flowerB], rnd()));
  }
}

/** Hanging herb bundle (stems + leaf blob + twine) under an eave or beam. */
export function addHerbBundle(mesh, rnd, x, y, z) {
  if (LOD1.on) return;
  const c1 = vary(pick([P.herb, P.herbPale, P.leaf], rnd()), rnd, 0.1);
  const c2 = vary(mixc(c1, P.herbPale, 0.35), rnd, 0.1);
  // hanging twine + two overlapping tapered leaf clusters + a dangling sprig (fuller tied-bunch silhouette)
  addBeam(mesh, { from: [x, y, z], to: [x, y - 0.17, z], width: 0.024, height: 0.03, bevel: 0, color: P.straw });
  addBlob(mesh, { center: [x, y - 0.34, z], radii: [0.13, 0.21, 0.12], seg: 6, rings: 3, color: c1, colorFn: (q, nn) => scalec(c1, 0.72 + 0.42 * clamp01(nn[1] * 0.5 + 0.5)), rot: [0, rnd() * 90, 0] });
  addBlob(mesh, { center: [x + 0.025, y - 0.50, z - 0.015], radii: [0.09, 0.15, 0.085], seg: 5, rings: 2, color: c2, colorFn: (q, nn) => scalec(c2, 0.7 + 0.42 * clamp01(nn[1] * 0.5 + 0.4)), rot: [0, rnd() * 90, 0] });
  addSpike(mesh, { at: [x - 0.09, y - 0.32, z + 0.02], dir: [-0.35, -1, 0.15], len: 0.26, r: 0.045, sides: 4, color: c2 });
  addDiamond(mesh, [x, y - 0.60, z], 0.045, pick([P.herbFlower, P.flowerA, P.flowerC], rnd()));
}

/** Sack / grain sack: faceted blob with tied neck, optional stack. */
export function addSack(mesh, rnd, x, z, { s = 1, rot = 0, y = 0, col = null } = {}) {
  const c = vary(col ?? pick([P.sack, P.sackDark, P.clothCream], rnd()), rnd, 0.07);
  const r = [0.30 * s, 0.36 * s, 0.24 * s];
  addBlob(mesh, { center: [x + (rnd() - 0.5) * 0.05, y + r[1] * 0.92, z + (rnd() - 0.5) * 0.05], radii: r, seg: 7, rings: 4, rot: [0, (rot + (rnd() - 0.5) * 30) * DEG, 0], color: c, colorFn: (p, n) => scalec(c, 0.78 + 0.3 * clamp01((p[1] - y) / (2 * r[1]) + 0.3) + 0.08 * n[1]), jitter: (a, bb, cc) => 0.86 + 0.2 * hash3(a * 3 + x, bb * 3 + z, cc * 3) });
  if (!LOD1.on) {
    addBox(mesh, { center: [x, y + 2 * r[1] * 0.93 - 0.02, z], size: [0.16 * s, 0.07 * s, 0.16 * s], bevel: 0.02, color: P.straw, basis: eulerBasis([0, rot, 0]) });
    addBox(mesh, { center: [x, y + 2 * r[1] * 0.93 + 0.07 * s, z], size: [0.20 * s, 0.14 * s, 0.12 * s], bevel: 0.03, color: vary(c, rnd, 0.06), basis: eulerBasis([12, rot, 8]) });
  }
}

/** Simple trestle table with optional bench and mugs. */
export function addTable(mesh, rnd, x, z, { w = 1.9, d = 0.8, h = 0.78, rotY = 0, mugs = 2 } = {}) {
  const b = eulerBasis([0, rotY, 0]);
  const at = (lx, ly, lz) => [x + b[0][0] * lx + b[2][0] * lz, ly, z + b[0][2] * lx + b[2][2] * lz];
  const tc = vary(P.timberLight, rnd, 0.06);
  for (let i = 0; i < 3; i += 1) addBox(mesh, { center: at((i - 1) * (d / 3), h, 0), size: [d / 3 - 0.02, 0.07, w], bevel: LOD1.on ? 0 : 0.016, color: vary(tc, rnd, 0.06), basis: b });
  for (const sz of [-w * 0.34, w * 0.34]) {
    addBox(mesh, { center: at(0, h / 2 - 0.03, sz), size: [d * 0.72, 0.09, 0.09], bevel: LOD1.on ? 0 : 0.014, color: P.timberDark, basis: b });
  }
  if (!LOD1.on) for (const sz of [-w * 0.34, w * 0.34]) for (const sx of [-1, 1]) addBeam(mesh, { from: at(sx * d * 0.34, 0.02, sz), to: at(-sx * d * 0.12, h - 0.04, sz), width: 0.07, height: 0.08, bevel: 0.012, color: P.timber, up: b[2] });
  for (let m = 0; m < mugs; m += 1) {
    const p = at((m - (mugs - 1) / 2) * 0.5, h + 0.035, w * (0.12 - m * 0.2));
    addLathe(mesh, { x: p[0], y: p[1], z: p[2], sides: 7, profile: [[0.055, 0], [0.06, 0.15]], colFn: (band, i) => (i % 2 ? P.timberLight : P.timber), capTop: true, capBottom: false });
  }
}
export function addStool(mesh, rnd, x, z, rotY = 0) {
  const c = vary(P.timber, rnd, 0.06);
  addBox(mesh, { center: [x, 0.44, z], size: [0.36, 0.06, 0.36], bevel: LOD1.on ? 0 : 0.02, color: c, basis: eulerBasis([0, rotY, 0]) });
  if (LOD1.on) return;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) addBeam(mesh, { from: [x + sx * 0.19, 0.01, z + sz * 0.19], to: [x + sx * 0.13, 0.42, z + sz * 0.13], width: 0.045, height: 0.045, bevel: 0.008, color: P.timberDark });
}

/** Timber X-braced ladder leaning from (x0, z0) on the ground to (x1, z1, y1). */
export function addLadder(mesh, rnd, { x0, z0, x1, z1, y1 = 3.05, rungs = 8, halfW = 0.22, color = null } = {}) {
  const col = color ?? P.timber;
  for (const off of [-halfW, halfW]) addBeam(mesh, { from: [x0 + off, 0.02, z0], to: [x1 + off, y1, z1], width: 0.055, height: 0.075, bevel: LOD1.on ? 0 : 0.01, color: vary(col, rnd, 0.06) });
  for (let r = 1; r <= rungs; r += 1) {
    const t = r / (rungs + 1);
    const px = x0 + (x1 - x0) * t, py = 0.02 + (y1 - 0.02) * t, pz = z0 + (z1 - z0) * t;
    addBeam(mesh, { from: [px - halfW, py, pz], to: [px + halfW, py, pz], width: 0.04, height: 0.045, bevel: LOD1.on ? 0 : 0.008, color: vary(col, rnd, 0.06), up: [0, 0, 1] });
  }
}

/** Scaffolding run along a wall (x-span centred on cx) on the +Z side (or rotY). Two/three lifts + planks + ladder. */
export function addScaffold(mesh, rnd, { cx = 0, cz, halfLen = 2.0, lifts = [1.55, 3.05, 4.45], depth = 0.85, boards = true } = {}) {
  const sc = (x, z, y0, h) => addBox(mesh, { center: [x, y0 + h / 2, z], size: [0.09, h, 0.09], bevel: LOD1.on ? 0 : 0.014, color: vary(P.plankPale, rnd, 0.07) });
  const xs = [-halfLen + 0.06, -halfLen * 0.35, halfLen * 0.3, halfLen - 0.06].map((v) => cx + v);
  const top = lifts.at(-1) + 0.1;
  for (const x of xs) sc(x, cz + depth, 0.0, top);
  for (const y of lifts) {
    addBeam(mesh, { from: [cx - halfLen - 0.08, y, cz + depth + 0.055], to: [cx + halfLen + 0.08, y, cz + depth + 0.055], width: 0.055, height: 0.09, bevel: LOD1.on ? 0 : 0.012, color: vary(P.plankPale, rnd, 0.06) });
    addBeam(mesh, { from: [cx - halfLen - 0.08, y, cz + depth - 0.055], to: [cx + halfLen + 0.08, y, cz + depth - 0.055], width: 0.055, height: 0.09, bevel: LOD1.on ? 0 : 0.012, color: vary(P.plankPale, rnd, 0.06) });
    // transoms back to the wall
    for (const x of xs) addBeam(mesh, { from: [x, y, cz], to: [x, y, cz + depth], width: 0.055, height: 0.075, bevel: LOD1.on ? 0 : 0.012, color: vary(P.plankPale, rnd, 0.06), up: [0, 1, 0] });
  }
  if (boards) {
    const n = Math.round((2 * halfLen) / 0.44);
    for (const y of lifts.slice(0, 2)) for (let i = 0; i < n; i += 1) addBox(mesh, { center: [cx - halfLen + 0.24 + i * 0.44, y + 0.085, cz + depth], size: [0.4, 0.05, 0.62], bevel: LOD1.on ? 0 : 0.012, color: vary(i % 2 ? P.plankPale : P.timberLight, rnd, 0.07) });
  }
  // ledger braces
  addBeam(mesh, { from: [cx - halfLen + 0.06, 0.25, cz + depth], to: [cx - halfLen * 0.35, lifts[0] - 0.05, cz + depth], width: 0.055, height: 0.09, bevel: LOD1.on ? 0 : 0.012, color: vary(P.plankPale, rnd, 0.06), up: [0, 0, 1] });
  addBeam(mesh, { from: [cx + halfLen - 0.06, 0.25, cz + depth], to: [cx + halfLen * 0.3, lifts[0] - 0.05, cz + depth], width: 0.055, height: 0.09, bevel: LOD1.on ? 0 : 0.012, color: vary(P.plankPale, rnd, 0.06), up: [0, 0, 1] });
}

/** Stacked timber bundle lying along Z. */
export function addTimberStack(mesh, rnd, x, z, { rows = 4, cols = 2, len = 2.2, w = 0.17, h = 0.115 } = {}) {
  for (let i = 0; i < rows; i += 1) for (let j = 0; j < cols - (i > rows / 2 - 1 ? 1 : 0); j += 1) {
    addBeam(mesh, { from: [x + j * (w + 0.03), 0.09 + i * h, z - len / 2], to: [x + j * (w + 0.03), 0.09 + i * h, z + len / 2], width: w, height: h, bevel: LOD1.on ? 0 : 0.018, color: vary(i % 2 ? P.timberLight : P.plankPale, rnd, 0.07), up: [1, 0, 0] });
  }
}

/** Stacked bricks / cut stone blocks. */
export function addBlockStack(mesh, rnd, x, z, { rows = 4, cols = 3, w = 0.3, h = 0.115, d = 0.22, rotY = 0, color = null } = {}) {
  const b = eulerBasis([0, rotY, 0]);
  for (let r = 0; r < rows; r += 1) for (let k = 0; k < cols - (r % 2); k += 1) {
    const lx = (k - (cols - 1) / 2 + (r % 2 ? 0.15 : 0)) * (w + 0.035);
    const p = [x + b[0][0] * lx, 0.06 + r * h, z + b[0][2] * lx];
    addStone(mesh, rnd, { center: p, size: [w, h, d], color: color ?? mixc(P.stone[1], hex('#9a5a3e'), 0.3), rotY: rotY + (rnd() - 0.5) * 8, bevel: 0.022 });
  }
}

/** Wooden notice board (posts + framed board + pinned parchment sheets). faces +Z, rotY rotates. */
export function addNoticeBoard(mesh, rnd, x, z, { rotY = 0, w = 1.15, h = 0.78, postH = 1.75 } = {}) {
  const b = eulerBasis([0, rotY, 0]);
  const at = (lx, ly, lz) => [x + b[0][0] * lx + b[2][0] * lz, ly, z + b[0][2] * lx + b[2][2] * lz];
  for (const sx of [-w / 2, w / 2]) addBox(mesh, { center: at(sx, postH / 2, 0), size: [0.11, postH, 0.11], bevel: LOD1.on ? 0 : 0.02, color: vary(P.timberDark, rnd, 0.05), basis: b });
  addBox(mesh, { center: at(0, postH - 0.28, 0.02), size: [w + 0.2, h, 0.07], bevel: LOD1.on ? 0 : 0.02, color: vary(P.timber, rnd, 0.05), basis: b });
  // little shingle cap
  addBox(mesh, { center: at(0, postH + 0.14, 0.03), size: [w + 0.4, 0.06, 0.26], bevel: LOD1.on ? 0 : 0.015, color: P.timberDark, basis: eulerBasis([18, rotY, 0]) });
  if (LOD1.on) return;
  const sheets = [[-0.28, 0.08, 0.24, 0.30], [0.05, 0.02, 0.22, 0.34], [0.3, 0.10, 0.20, 0.24], [-0.05, -0.18, 0.28, 0.18]];
  for (const [sx, sy, sw, sh] of sheets) {
    addBox(mesh, { center: at(sx, postH - 0.28 + sy, 0.065), size: [sw, sh, 0.012], bevel: 0, color: vary(P.parchment, rnd, 0.06), basis: eulerBasis([0, rotY, (rnd() - 0.5) * 8]) });
    addBox(mesh, { center: at(sx, postH - 0.28 + sy + sh * 0.32, 0.075), size: [sw * 0.6, 0.022, 0.01], bevel: 0, color: P.ink, basis: eulerBasis([0, rotY, (rnd() - 0.5) * 4]) });
  }
}

/** Round stone bread/pizzas oven or apothecary kiln: drum + dome + flue, doorway arch with glow. */
export function addRoundKiln(mesh, rnd, x, z, { r = 0.72, h = 1.15, rotY = 0 } = {}) {
  const stoneC = () => vary(pick(P.stone, rnd()), rnd, 0.08);
  // stone drum (lathe, 12 sides, 4 courses incl. a flared base ring) — warm terracotta/fieldstone banding with soot near the dome
  const bandCols = [P.stoneDark, P.stoneWarm, P.clayDark, P.stone[1], P.clay];
  addLathe(mesh, {
    x, y: 0, z, sides: 12, phase: 0.26,
    profile: [[r * 1.08, 0], [r * 1.07, 0.13], [r * 0.97, 0.17], [r, h * 0.42], [r * 0.95, h * 0.74], [r * 0.84, h]],
    colFn: (band, i) => {
      if (band < 0) return P.mortar;
      const base = bandCols[Math.min(bandCols.length - 1, band)];
      const c = mixc(vary(base, rnd, 0.1), P.clay, 0.18 + 0.12 * (i % 2));
      return mixc(c, P.char, band === 4 ? 0.22 : 0);
    },
  });
  // dome (warm daubed clay over stone, sooty crown)
  addBlob(mesh, {
    center: [x, h, z], radii: [r * 0.9, r * 0.8, r * 0.9], seg: 10, rings: 5, floor: null, color: P.stone[1],
    colorFn: (p) => {
      const t = clamp01((p[1] - h) / (r * 0.8));
      let c = mixc(P.clay, P.clayDark, 0.25 + 0.25 * rnd());
      c = mixc(c, P.stoneWarm, rnd() > 0.7 ? 0.4 : 0.12);
      c = mixc(c, P.soot, t > 0.5 ? (t - 0.5) * 1.0 : 0);
      return vary(c, rnd, 0.08);
    }, jitter: () => 0.94 + 0.1 * rnd(),
  });
  // flue stack with clay banding + soot crown
  addLathe(mesh, { x: x - r * 0.3, y: h + r * 0.5, z: z - r * 0.2, sides: 8, profile: [[0.17, 0], [0.15, 0.35], [0.19, 0.62], [0.21, 0.76]], colFn: (band, i) => (band < 0 ? P.soot : i % 2 ? vary(P.clayLight, rnd, 0.06) : vary(P.clayDark, rnd, 0.06)) });
  // doorway arched opening (dark recess + glowing embers) on the +Z side rotated by rotY
  const b = eulerBasis([0, rotY, 0]);
  const at = (lx, ly, lz) => [x + b[0][0] * lx + b[2][0] * lz, ly, z + b[0][2] * lx + b[2][2] * lz];
  const p = at(0, h * 0.42, r * 0.86);
  addBox(mesh, { center: p, size: [0.46, 0.50, 0.14], bevel: 0.02, color: P.soot, basis: b });
  // ember bed: outer warm orange + hot yellow core so the mouth reads glowing without an emissive material
  addBox(mesh, { center: at(0, h * 0.42 - 0.14, r * 0.92), size: [0.36, 0.16, 0.05], bevel: 0, color: hex('#e08a2c'), edgeColor: hex('#ffb347'), basis: b });
  addBox(mesh, { center: at(0, h * 0.42 - 0.16, r * 0.95), size: [0.22, 0.08, 0.04], bevel: 0, color: hex('#ffd166'), basis: b });
  // stone arch ring around the opening
  for (const sx of [-1, 1]) addBox(mesh, { center: at(sx * 0.28, h * 0.42, r * 0.86), size: [0.12, 0.58, 0.21], bevel: LOD1.on ? 0 : 0.025, color: vary(P.stone[2], rnd, 0.08), basis: b });
  addBox(mesh, { center: at(0, h * 0.42 + 0.31, r * 0.86), size: [0.72, 0.13, 0.23], bevel: LOD1.on ? 0 : 0.025, color: vary(P.stoneWarm, rnd, 0.08), basis: b });
  // keystone
  addBox(mesh, { center: at(0, h * 0.42 + 0.40, r * 0.90), size: [0.18, 0.15, 0.25], bevel: 0, color: vary(P.stone[1], rnd, 0.08), basis: b });
}

/** Cloth banner hanging from a horizontal pole (pole + cloth + gold trim + emblem diamond). Faces +Z. */
export function addBanner(mesh, rnd, { x, y, z, rotY = 0, w = 0.56, h = 1.45, col = P.cloth, trim = P.gold, emblem = P.clothCream } = {}) {
  const b = eulerBasis([0, rotY, 0]);
  const at = (lx, ly, lz) => [x + b[0][0] * lx + b[2][0] * lz, y + ly, z + b[0][2] * lx + b[2][2] * lz];
  addBeam(mesh, { from: at(-w * 0.72, 0, 0.06), to: at(w * 0.72, 0, 0.06), width: 0.05, height: 0.06, bevel: LOD1.on ? 0 : 0.012, color: P.iron, up: b[2] });
  for (const sx of [-1, 1]) addBox(mesh, { center: at(sx * w * 0.7, 0, 0.02), size: [0.05, 0.05, 0.14], bevel: 0.01, color: P.iron });
  // cloth panel with a swallowtail: centre panel + two tails
  addBox(mesh, { center: at(0, -h * 0.38, 0.07), size: [w, h * 0.76, 0.035], bevel: LOD1.on ? 0 : 0.012, color: vary(col, rnd, 0.05), basis: b });
  if (!LOD1.on) {
    for (const sx of [-1, 1]) addBox(mesh, { center: at(sx * w * 0.25, -h * 0.76 - 0.12, 0.07), size: [w * 0.5, 0.30, 0.035], bevel: 0.01, color: vary(col, rnd, 0.05), basis: eulerBasis([0, rotY, sx * 14]) });
    // gold top band + emblem
    addBox(mesh, { center: at(0, -0.07, 0.095), size: [w + 0.02, 0.07, 0.03], bevel: 0.008, color: trim, basis: b });
    addDiamond(mesh, at(0, -h * 0.42, 0.10), 0.13, emblem);
    addBox(mesh, { center: at(0, -h * 0.74, 0.095), size: [w + 0.02, 0.05, 0.03], bevel: 0.008, color: trim, basis: b });
  }
}

/** Round iron-bossed shield plaque mounted on a wall (faces +Z, rotY rotates). */
export function addWallShield(mesh, rnd, { x, y, z, rotY = 0, r = 0.30, col = P.clothBlue, boss = P.ironLight, rim = P.iron } = {}) {
  const b = eulerBasis([0, rotY, 0]);
  const at = (lx, ly, lz) => [x + b[0][0] * lx + b[2][0] * lz, y + ly, z + b[0][2] * lx + b[2][2] * lz];
  const sides = LOD1.on ? 5 : 10;
  const ring = (rad, lz) => Array.from({ length: sides }, (_, i) => { const a = (i / sides) * Math.PI * 2; return at(Math.cos(a) * rad, Math.sin(a) * rad, lz); });
  const c0 = at(0, 0, 0.02), c1 = at(0, 0, 0.12), rimR = ring(r, 0.03), rimR2 = ring(r, 0.09), mid = ring(r * 0.55, 0.13);
  for (let i = 0; i < sides; i += 1) {
    const j = (i + 1) % sides;
    mesh.tri(c0, rimR[j], rimR[i], P.timberDark);
    mesh.quad(rimR[i], rimR[j], rimR2[j], rimR2[i], rim);
    mesh.quad(rimR2[i], rimR2[j], mid[j], mid[i], i % 2 ? col : scalec(col, 0.86));
    mesh.tri(c1, mid[i], mid[j], boss);
  }
}

/** Steep gable bell-cote / belfry sitting on a ridge at z: 4 posts, pyramid roof, bell. */
export function addBelfry(mesh, rnd, L, { z = 0, base = null, broken = 0 } = {}) {
  const y0 = base ?? (L.ridgeTop - 0.35);
  const hw = 0.52, ph = 1.55, roofH = 1.05;
  const c = () => vary(P.timberDark, rnd, 0.06);
  const cc = (col) => mixc(col, P.char, clamp01(broken) * 0.6);
  // sill frame + posts + head frame
  addBox(mesh, { center: [0, y0 + 0.06, z], size: [hw * 2 + 0.34, 0.14, hw * 2 + 0.34], bevel: LOD1.on ? 0 : 0.025, color: cc(vary(P.timber, rnd, 0.05)) });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) addBox(mesh, { center: [sx * hw, y0 + 0.13 + ph / 2, z + sz * hw], size: [0.15, ph, 0.15], bevel: LOD1.on ? 0 : 0.02, color: cc(c()) });
  addBox(mesh, { center: [0, y0 + 0.13 + ph + 0.05, z], size: [hw * 2 + 0.36, 0.14, hw * 2 + 0.36], bevel: LOD1.on ? 0 : 0.022, color: cc(vary(P.timberDark, rnd, 0.05)) });
  // arched brace / headstock beam carrying the bell
  addBeam(mesh, { from: [-hw + 0.05, y0 + 0.13 + ph - 0.30, z], to: [hw - 0.05, y0 + 0.13 + ph - 0.30, z], width: 0.11, height: 0.13, bevel: LOD1.on ? 0 : 0.018, color: cc(P.timberDark) });
  if (!LOD1.on) {
    // bell (lathe) + yoke + clapper
    const by = y0 + 0.13 + ph - 0.36;
    addLathe(mesh, { x: 0, y: by - 0.48, z, sides: 9, profile: [[0.20, 0], [0.17, 0.06], [0.13, 0.30], [0.09, 0.42], [0.05, 0.48]], colFn: (band, i) => (band < 0 ? hex('#2a211b') : i % 2 ? cc(P.bell) : cc(scalec(P.bell, 0.82))), capBottom: false, capTop: false });
    addBox(mesh, { center: [0, by + 0.02, z], size: [0.26, 0.09, 0.14], bevel: 0.02, color: cc(P.timberDark) });
    addBox(mesh, { center: [0, by - 0.52, z], size: [0.06, 0.10, 0.06], bevel: 0.015, color: cc(P.iron) });
  }
  // shingled pyramid roof: 3 stepped tile bands with eave overhang + soffit + corner brackets
  const ry = y0 + 0.13 + ph + 0.12, rw = hw + 0.42, rh = roofH + 0.06;
  const radAt = (t) => rw * (1 - t) + 0.11 * t;
  const yAt = (t) => ry + rh * t;
  const bandDefs = [[0.0, 0.36, 0.52], [0.36, 0.68, 0.72], [0.68, 1.0, 0.92]];
  const corner = (i, r, yy) => { const s = [[-1, -1], [1, -1], [1, 1], [-1, 1]][i]; return [s[0] * r, yy, z + s[1] * r]; };
  for (const [t0, t1, shade] of bandDefs) {
    const ra = radAt(t0) + (t0 === 0 ? 0.05 : 0.045), rb = radAt(t1);
    for (let i = 0; i < 4; i += 1) {
      const A0 = corner(i, ra, yAt(t0)), B0 = corner((i + 1) % 4, ra, yAt(t0));
      const A1 = corner(i, rb, yAt(t1)), B1 = corner((i + 1) % 4, rb, yAt(t1));
      const cell = mixc(cc(P.roofTile), cc(P.roofTileDark), 0.2 + 0.25 * (1 - shade) + 0.12 * ((i + (t0 > 0.3 ? 1 : 0)) % 2));
      const c2 = cc(mixc(cell, P.char, 0.22));
      if (LOD1.on) { mesh.quad(A0, A1, B1, B0, cell); continue; }
      // two-tone band: darker toward the lower lap edge, slightly lighter cap on top
      mesh.tri(A0, A1, B1, [c2, cell, cell]);
      mesh.tri(A0, B1, B0, [c2, cell, c2]);
    }
    if (!LOD1.on) {
      // stepped lap shadow just under the band's lower edge (thin fascia strips)
      const rF = ra + 0.012, yF = yAt(t0) - 0.035;
      for (let i = 0; i < 4; i += 1) {
        const A0 = corner(i, ra, yAt(t0)), B0 = corner((i + 1) % 4, ra, yAt(t0));
        const A0l = corner(i, rF, yF), B0l = corner((i + 1) % 4, rF, yF);
        const lc = cc(mixc(P.roofTileDark, P.char, 0.35));
        mesh.tri(A0l, A0, B0, [lc, lc, lc]);
        mesh.tri(A0l, B0, B0l, [lc, lc, lc]);
      }
    }
  }
  if (!LOD1.on) {
    // eave soffit ring (under the overhang) + a corner bracket under each of the 4 corners
    const rIn = hw + 0.1, rOut = rw + 0.045, yS = ry - 0.005;
    for (let i = 0; i < 4; i += 1) {
      const A0 = corner(i, rIn, yS), B0 = corner((i + 1) % 4, rIn, yS);
      const A1 = corner(i, rOut, yS), B1 = corner((i + 1) % 4, rOut, yS);
      mesh.quad(A1, B1, B0, A0, cc(mixc(P.timberDark, P.char, 0.25)));
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      addBeam(mesh, { from: [sx * (hw - 0.02), y0 + 0.15 + ph - 0.34, z + sz * (hw - 0.02)], to: [sx * (hw + 0.36), y0 + 0.15 + ph - 0.02, z + sz * (hw + 0.36)], width: 0.075, height: 0.09, bevel: 0.012, color: cc(vary(P.timberDark, rnd, 0.05)), up: [0, 1, 0] });
    }
  } else {
    for (let i = 0; i < 4; i += 1) {
      const A0 = corner(i, hw, ry), B0 = corner((i + 1) % 4, hw, ry);
      mesh.quad(A0, B0, [0, ry + roofH, z], [0, ry + roofH, z], cc(P.roofTileDark));
    }
  }
  // finial spike
  addSpike(mesh, { at: [0, ry + rh, z], dir: [0, 1, 0], len: 0.55, r: 0.07, sides: 5, color: cc(P.iron), tipColor: cc(P.gold) });
}

/** Stone quoin stack (alternating long/short corner blocks) at a footprint corner. */
export function addQuoins(mesh, rnd, L, { sx, sz, y0 = 0, courses = 4, h = 0.34, long = 0.62, short = 0.34, depth = 0.26, darken = 0 }) {
  for (let i = 0; i < courses; i += 1) {
    const alt = i % 2 === 0;
    const lx = alt ? long : short, lz = alt ? short : long;
    const cx = sx * (L.halfW + 0.05 - lx / 2 + 0.14), cz = sz * (L.halfD + 0.05 - lz / 2 + 0.14);
    // wrap outside the wall corner: centre the block on the corner with asymmetric sizes
    const size = [alt ? long : depth, h * 0.94, alt ? depth : long];
    const center = [sx * (L.halfW + 0.11 - (alt ? long / 2 - 0.13 : 0)), y0 + h * (i + 0.5), sz * (L.halfD + 0.11 - (alt ? 0 : long / 2 - 0.13))];
    addStone(mesh, rnd, { center, size, color: mixc(pick(P.stone, rnd()), P.stoneWarm, 0.25), darken, bevel: 0.03, rotY: (rnd() - 0.5) * 2 });
    void cx; void cz;
  }
}

/** Far-LOD roof stand-in: two plain sloped slabs from ridge to eave (replaces the 2.5k-4.3k tri kit roof). */
export function addLodRoof(mesh, L, { burn = null } = {}) {
  for (const sx of [-1, 1]) {
    const col = P.roofTileDark;
    addBeam(mesh, { from: [0, L.ridgeTop - 0.08, 0], to: [sx * (L.roofOverX - 0.04), L.wallTop - 0.30, 0], width: 0.22, height: 2 * (L.roofOverZ - 0.10), bevel: 0, color: col, up: [0, 0, 1] });
  }
  addBox(mesh, { center: [0, L.ridgeTop - 0.02, 0], size: [0.34, 0.16, 2 * (L.roofOverZ - 0.15)], bevel: 0, color: scalec(P.roofTileDark, 0.9) });
  void burn;
}
// ---------------------------------------------------------------------------------------------
// OUTPUT: GLBs (LOD0 + authored far LOD packed with gltfpack), Godot .tscn, metadata JSON
// ---------------------------------------------------------------------------------------------
export function tscn(assetId, state, colliders, folder = assetId) {
  const name = `${assetId}_${state}`;
  const rootName = `${assetId.split('_').map((s) => s[0].toUpperCase() + s.slice(1)).join('')}_${state.split('_').map((s) => s[0].toUpperCase() + s.slice(1)).join('')}`;
  const res = `res://assets/models/pairs/a2-civic/${folder}/${name}`;
  const shapes = colliders.map((c, i) => `[sub_resource type="BoxShape3D" id="BoxShape3D_${i}"]\nsize = Vector3(${c.size.map((v) => +v.toFixed(3)).join(', ')})\n`).join('\n');
  const cols = colliders.map((c, i) => `[node name="Collider${i}" type="CollisionShape3D" parent="StaticBody3D"]\ntransform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, ${c.center.map((v) => +v.toFixed(3)).join(', ')})\nshape = SubResource("BoxShape3D_${i}")\n`).join('\n');
  return `[gd_scene load_steps=${colliders.length + 3} format=3]

[ext_resource type="PackedScene" path="${res}_lod0.glb" id="1_lod0"]
[ext_resource type="PackedScene" path="${res}_lod1.glb" id="2_lod1"]

${shapes}
[node name="${rootName}" type="Node3D"]

[node name="LOD0" parent="." instance=ExtResource("1_lod0")]

[node name="LOD1" parent="." instance=ExtResource("2_lod1")]
visibility_range_begin = 45.0

[node name="StaticBody3D" type="StaticBody3D" parent="."]

${cols}`;
}

/**
 * Build every state of one building asset.
 * meta: { name, kind, region_tag, footprint:{width,depth,wall_w,wall_d,note}, door_direction,
 *         door_clearance, pivot, extra:{...} }
 * states: [['under_construction', fn], ['intact', fn], ['damaged', fn], ['destroyed', fn]]
 * Each fn() returns { mesh, colliders:[{center,size}] }.
 */
export async function emitAsset({ id, meta, states, roughness = 0.8, budget = 15000, generator = 'aether pairs/a2-civic' }) {
  const NO_LOD = process.argv.includes('--no-lod');
  const OUT_L1 = path.join(GATE_MODELS, id);
  const OUT_GODOT = path.join(GODOT_MODELS, id);
  fs.mkdirSync(OUT_L1, { recursive: true });
  fs.mkdirSync(OUT_GODOT, { recursive: true });
  const full = {
    asset_id: id,
    name: meta.name,
    kind: meta.kind ?? 'building',
    source_pack: 'Medieval Village MegaKit (Quaternius, CC0)',
    units: 'metres, +Y up, +Z = front / door side',
    pivot: meta.pivot ?? 'ground centre of the wall rectangle',
    door_direction: meta.door_direction ?? '+Z',
    footprint: meta.footprint,
    region_tag: meta.region_tag ?? 'temperate_village',
    material: `one shared white PBR vertex-colour material (roughness ${roughness}, metallic 0)`,
    door_clearance: meta.door_clearance ?? null,
    triangle_budget: budget,
    states: {},
  };
  if (meta.extra) Object.assign(full, meta.extra);
  const report = [];
  for (const [state, fn] of states) {
    STATS = [];
    const built = fn();
    const mesh = built.mesh;
    for (const t of mesh.tris) for (const p of t.v) if (p[1] < 0) p[1] = 0;
    if (process.argv.includes('--stats')) { let prev = 0; console.log(`  [${state}] ` + STATS.map(([l, n]) => { const d = n - prev; prev = n; return `${l}:${d}`; }).join(' ')); }
    const b = meshBounds(mesh);
    if (b.min[1] < -0.05) throw new Error(`${id}/${state}: geometry below ground (min y ${b.min[1]})`);
    if (mesh.tris.length > budget) throw new Error(`${id}/${state}: ${mesh.tris.length} tris exceeds budget ${budget}`);
    if (!built.colliders || built.colliders.length < 3) throw new Error(`${id}/${state}: needs box colliders`);
    const name = `${id}_${state}`;
    const lod0 = path.join(OUT_GODOT, `${name}_lod0.glb`);
    const lod1 = path.join(OUT_GODOT, `${name}_lod1.glb`);
    writeColourGlb(lod0, name, [{ name, mesh }], { roughness, generator: `${generator} ${id}` });
    fs.copyFileSync(lod0, path.join(OUT_L1, `${name}_lod0.glb`));
    let tris1 = null;
    if (!NO_LOD) {
      LOD1.on = true; LOD.simple = true;
      let low;
      try { low = fn().mesh; } finally { LOD1.on = false; LOD.simple = false; }
      for (const t of low.tris) for (const pt of t.v) if (pt[1] < 0) pt[1] = 0;
      const raw1 = path.join(OUT_L1, `${name}_lod1_raw.glb`);
      writeColourGlb(raw1, name, [{ name, mesh: low }], { roughness, generator: `${generator} LOD1` });
      gltfpack(raw1, lod1, 1.0);
      fs.copyFileSync(lod1, path.join(OUT_L1, `${name}_lod1.glb`));
      const j1 = readGlb(lod1).json;
      tris1 = j1.meshes.reduce((s, m) => s + m.primitives.reduce((q, pp) => q + j1.accessors[pp.indices].count / 3, 0), 0);
    }
    fs.writeFileSync(path.join(OUT_GODOT, `${name}.tscn`), tscn(id, state, built.colliders));
    fs.copyFileSync(path.join(OUT_GODOT, `${name}.tscn`), path.join(OUT_L1, `${name}.tscn`));
    const size = b.size.map((v) => +v.toFixed(2));
    full.states[state] = {
      scene: `res://assets/models/pairs/a2-civic/${id}/${name}.tscn`,
      glb_lod0: `res://assets/models/pairs/a2-civic/${id}/${name}_lod0.glb`,
      glb_lod1: `res://assets/models/pairs/a2-civic/${id}/${name}_lod1.glb`,
      lod1_begin_distance_m: 45.0,
      triangles_lod0: mesh.tris.length,
      triangles_lod1: tris1,
      bounds_min: b.min.map((v) => +v.toFixed(3)),
      bounds_max: b.max.map((v) => +v.toFixed(3)),
      size,
      height: +b.max[1].toFixed(2),
      colliders: built.colliders.map((c) => ({ type: 'box', center: c.center.map((v) => +v.toFixed(3)), size: c.size.map((v) => +v.toFixed(3)) })),
    };
    report.push({ state, tris: mesh.tris.length, tris1, bounds: [b.min.map((v) => +v.toFixed(2)), b.max.map((v) => +v.toFixed(2))], height: +b.max[1].toFixed(2), colliders: built.colliders.length });
  }
  full.lod = { lod0: 'full detail (authored)', lod1: 'authored stand-in (bevel-free boxes, detail dropped, heavy kit parts swapped), packed with gltfpack -noq -kn -km -si 1.0', lod1_begin_distance_m: 45.0, scene_switch: 'LOD1 node visibility_range_begin = 45.0' };
  const metaText = JSON.stringify(full, null, 2) + '\n';
  fs.writeFileSync(path.join(OUT_GODOT, `${id}.json`), metaText);
  fs.writeFileSync(path.join(OUT_L1, `${id}.json`), metaText);
  console.log(`${id} built (budget ${budget}):`);
  for (const r of report) console.log(`  ${r.state.padEnd(19)} tris ${String(r.tris).padStart(5)}  lod1 ${String(r.tris1 ?? '-').padStart(5)}  height ${String(r.height).padStart(5)}  colliders ${r.colliders}  bounds ${JSON.stringify(r.bounds)}`);
  return report;
}
