// lib_faith.mjs — shared helpers for Pair C (Faith & defence) Wave 1: church, chapel, bell tower.
// Built on the gate libraries (lib_gate.mjs / lib_megakit.mjs, copied into this folder) plus
// faith-specific geometry: masonry towers, slate spires, stained-glass lancets, bells, crosses,
// pews/altar, scaffolding and the shared build pipeline (GLB -> gltfpack LOD1 -> .tscn -> JSON).
import fs from 'node:fs';
import path from 'node:path';
import {
  HERE, WORKTREE, GATE_MODELS, GODOT_MODELS, LOD, writeColourGlb, gltfpack, meshBounds, addBox, addBeam, addBlob, addSpike, addCrystal, addTube, addMesh, ColourMesh, hex, mixc, scalec, srgb8, clampc, hash3, rng, eulerBasis, applyBasis, vadd, vsub, vmul, vlen, vnorm, vcross, vdot, vlerp, DEG, readGlb,
} from './lib_gate.mjs';
import { addKit, kitTris, placement } from './lib_megakit.mjs';

export { HERE, WORKTREE, GATE_MODELS, GODOT_MODELS, LOD, writeColourGlb, gltfpack, meshBounds, addBox, addBeam, addBlob, addSpike, addCrystal, addTube, addMesh, ColourMesh, hex, mixc, scalec, srgb8, clampc, hash3, rng, eulerBasis, applyBasis, vadd, vsub, vmul, vlen, vnorm, vcross, vdot, vlerp, DEG, readGlb, addKit, kitTris, placement };

export const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const pick = (arr, r) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];
export const vary = (c, rnd, amt = 0.12) => scalec(c, 1 - amt + rnd() * amt * 2);
export const lerp = (a, b, t) => a + (b - a) * t;

// ─── STYLE / PALETTE (Qwen: edit here first) ────────────────────────────────────────────────
export const P = {
  timber: hex('#5a3d24'), timberDark: hex('#372515'), timberLight: hex('#75552f'), timberGrey: hex('#5f564a'),
  char: hex('#221b17'), charMid: hex('#3a2c22'), soot: hex('#16130f'),
  cutWood: hex('#a98551'), plankPale: hex('#8a6c44'),
  stone: [hex('#7f7869'), hex('#6d675c'), hex('#8b8375'), hex('#767064'), hex('#5f5a50')],
  stoneLight: hex('#989080'), stoneMoss: hex('#5f6a4e'), stoneDark: hex('#4e4a42'), mortar: hex('#3b3730'), step: hex('#7c7568'),
  slate: hex('#3a4351'), slateDark: hex('#242b35'), slateLight: hex('#5b6573'), slateMoss: hex('#4a5540'),
  roofTile: hex('#7a3a2a'), roofTileDark: hex('#52251b'), moss: hex('#4f5c34'), mossLight: hex('#61703c'),
  iron: hex('#2e3036'), ironLight: hex('#6a6d74'),
  gold: hex('#c9a34a'), goldLight: hex('#ecd184'), goldDark: hex('#7d6128'),
  bronze: hex('#7d5f33'), bronzeLight: hex('#b98c4c'), bronzeDark: hex('#40301c'),
  glass: hex('#22344a'), glassGlow: hex('#f0b24a'),
  clay: hex('#a5673f'), clayLight: hex('#c28252'), clayDark: hex('#7a4a2c'),
  leaf: hex('#4f7a36'), leafLight: hex('#6e9a44'), leafDark: hex('#36592a'),
  cloth: hex('#a8453a'), clothBlue: hex('#3f5e86'), clothWhite: hex('#d8d2c2'), clothGold: hex('#b8913f'), clothViolet: hex('#5d3f7a'),
  straw: hex('#c2a05a'), ash: hex('#3c3835'), plasterDirty: hex('#bfb49c'),
  candle: hex('#e8dcc0'), flame: hex('#ffcf5a'), flameCore: hex('#fff2c4'),
};
/** Layered 3-tone face grading for boxy stone/wood volumes: worn top, mid sides, dark underside. */
export const faceTones = (c, top = 1.12, bottom = 0.58) => ({ axis, s }) => (axis === 1 ? scalec(c, s > 0 ? top : bottom) : c);
// stained glass palette (sRGB -> linear): deep blue, ruby, amber, teal, violet, pale green
export const STAINED = [hex('#2f56a8'), hex('#9a2f3d'), hex('#d09a35'), hex('#2c8a8c'), hex('#6b3f96'), hex('#5c9a52')];

// ─── shared builder state flags ─────────────────────────────────────────────────────────────
export let LOD1 = false;
export const setLod1 = (v) => { LOD1 = v; };
export const getLod1 = () => LOD1;
export function localAt(x, y, z, rot = [0, 0, 0]) {
  const b = eulerBasis(rot);
  return (lx, ly, lz = 0) => [x + b[0][0] * lx + b[0][1] * ly + b[0][2] * lz, y + b[1][0] * lx + b[1][1] * ly + b[1][2] * lz, z + b[2][0] * lx + b[2][1] * ly + b[2][2] * lz];
}

// ─── kit colour grading for faith buildings (slate roof, limestone plaster, stained glass) ──
export function faithKitColor(scorch = null, opts = {}) {
  const roof = opts.roof ?? P.slate;
  const roofDark = opts.roofDark ?? P.slateDark;
  const roofMix = opts.roofMix ?? 0.72;
  return (col, mat, c) => {
    let out = col;
    if (mat === 'MI_RoundTiles') {
      if (out[1] > out[0] * 0.72 && out[1] > out[2] * 1.5) out = mixc(opts.moss ?? P.slateMoss, roofDark, 0.4);
      else out = mixc(scalec(out, 0.35), roof, Math.max(roofMix, 0.9));
      // per-tile value variation + course banding + occasional moss/grime tile
      const n = hash3(c[0] * 1.7, c[1] * 1.7, c[2] * 1.7);
      const tile = hash3(Math.floor(c[0] * 3.4), Math.floor(c[2] * 3.4), 7.7);
      const row = hash3(Math.floor((c[1] + Math.abs(c[0]) * 1.19) * 2.6), 3.3, 1.9);
      out = scalec(out, 0.66 + n * 0.42 + tile * 0.22 + row * 0.14);
      if (hash3(Math.floor(c[0] * 1.3), Math.floor(c[2] * 1.3), 9.1) > 0.87) out = mixc(out, P.slateMoss, 0.45);
      if (tile > 0.93) out = mixc(out, roofDark, 0.5);
    } else if (mat === 'MI_Plaster') {
      const n = hash3(c[0] * 1.3 + 4, c[1] * 1.3, c[2] * 1.3);
      out = scalec(mixc(out, P.plasterDirty, 0.35), 0.86 + n * 0.2);
      // rain grime streaks running down from openings/eaves
      const st = hash3(Math.floor(c[0] * 2.2) + Math.floor(c[2] * 2.2), 5.5, 1.1);
      if (st > 0.78) out = mixc(out, P.stoneDark, 0.16 + 0.2 * (st - 0.78));
      if (c[1] < 0.9) out = mixc(out, P.stoneMoss, 0.14);
    } else if (mat === 'MI_WindowGlass') {
      out = opts.glass ?? P.glass;
    } else if (mat === 'MI_WoodTrim' || mat === 'MI_WoodTrim_Wear') {
      const g = hash3(Math.floor(c[0] * 6.1), Math.floor(c[1] * 6.1), Math.floor(c[2] * 6.1));
      out = scalec(mixc(out, P.timber, 0.35), (mat === 'MI_WoodTrim' ? 0.82 : 0.78) * (0.86 + g * 0.3));
    } else if (mat === 'MI_UnevenBrick' || mat === 'MI_Brick') {
      const b = hash3(Math.floor(c[0] * 4.2), Math.floor(c[1] * 4.2), Math.floor(c[2] * 4.2));
      out = scalec(mixc(out, P.stoneDark, 0.2), 0.78 + b * 0.34);
    } else if (mat === 'MI_RockTrim') {
      out = mixc(scalec(out, 0.82), P.stone[1], 0.45);
    } else if (mat === 'MI_MetalOrnaments') {
      out = mixc(scalec(out, 0.9), P.iron, 0.5);
    }
    const ao = 0.74 + 0.26 * smooth(0.0, 1.4, c[1]);
    out = scalec(out, ao * (0.94 + 0.10 * hash3(c[0] * 2.1, c[1] * 2.3, c[2] * 2.7)));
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

// ─── generic small geometry ─────────────────────────────────────────────────────────────────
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
export function addDiamond(mesh, c, r, col, sy = 1.2) {
  if (LOD1) return;
  const [x, y, z] = c;
  const pts = [[x + r, y, z], [x - r, y, z], [x, y + r * sy, z], [x, y - r * sy, z], [x, y, z + r], [x, y, z - r]];
  const faces = [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [4, 3, 0], [1, 3, 4], [5, 3, 1], [0, 3, 5]];
  for (const [a, b, cc] of faces) mesh.tri(pts[a], pts[b], pts[cc], col);
}
/** One bevelled stone block (colour picked from the palette unless given). */
export function addStone(mesh, rnd, { center, size, color = null, bevel = 0.026, rotY = 0, darken = 0, tiltX = 0, tiltZ = 0, basis = null }) {
  let base = color;
  if (!base) {
    const r = rnd();
    if (darken > 0.5) base = r < 0.6 ? P.stoneDark : P.charMid;
    else if (r < 0.06 + darken * 0.14) base = mixc(P.stoneMoss, P.stoneDark, 0.4);
    else if (r < 0.10 + darken * 0.16) base = P.stoneDark;
    else base = pick(P.stone, rnd());
  }
  base = darken > 0 ? mixc(base, P.char, clamp01(darken) * 0.75) : base;
  const c = vary(base, rnd, 0.16);
  addBox(mesh, { center, size, bevel, color: faceTones(c), edgeColor: scalec(c, 1.1), basis: basis ?? eulerBasis([tiltX, rotY, tiltZ]) });
}
/** Rubble field: bevelled stones, jittered rock blobs and fallen slate/tile plates. */
export function addRubblePile(mesh, rnd, { cx, cz, rx, rz, count, yMax = 0.9, big = 0.36, small = 0.12, darken = 0.3, tiles = 0, tileCol = P.slate, y0 = 0 }) {
  if (LOD1) { count = Math.ceil(count * 0.5); tiles = Math.ceil(tiles * 0.6); }
  for (let i = 0; i < count; i += 1) {
    const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd());
    const x = cx + Math.cos(a) * rx * rr, z = cz + Math.sin(a) * rz * rr;
    const mound = Math.max(0.0, 1 - rr) * yMax;
    const s = small + rnd() * (big - small) * (0.55 + 0.45 * (1 - rr));
    const y = y0 + mound * 0.55 + s * 0.35;
    if (rnd() < 0.66) {
      addStone(mesh, rnd, { center: [x, y, z], size: [s * (0.8 + rnd() * 0.5), s * (0.55 + rnd() * 0.35), s * (0.7 + rnd() * 0.5)], rotY: rnd() * 180, tiltX: (rnd() - 0.5) * 30, tiltZ: (rnd() - 0.5) * 30, darken });
    } else {
      const c = mixc(vary(rnd() < 0.5 ? P.stone[0] : P.stone[2], rnd, 0.1), P.char, darken * 0.6);
      addBlob(mesh, { center: [x, y, z], radii: [s * 0.62, s * 0.4, s * 0.55], seg: 7, rings: 4, rot: [rnd() * 40, rnd() * 180, rnd() * 40], color: c, colorFn: (p, n) => scalec(c, 0.8 + 0.3 * clamp01(n[1] * 0.5 + 0.5)), jitter: () => 0.82 + rnd() * 0.34 });
    }
  }
  for (let i = 0; i < tiles; i += 1) {
    const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd());
    const x = cx + Math.cos(a) * rx * 1.15 * rr, z = cz + Math.sin(a) * rz * 1.15 * rr;
    const c = vary(rnd() < 0.4 ? scalec(tileCol, 0.75) : tileCol, rnd, 0.14);
    addBox(mesh, { center: [x, y0 + 0.05 + rnd() * 0.08, z], size: [0.2 + rnd() * 0.1, 0.07, 0.24 + rnd() * 0.1], bevel: 0.028, color: mixc(c, P.soot, rnd() * 0.4), basis: eulerBasis([(rnd() - 0.5) * 40, rnd() * 180, (rnd() - 0.5) * 40]) });
  }
  // size gradation: a couple of large angular collapse chunks anchor the mound centre
  if (!LOD1 && count >= 14) {
    for (let i = 0; i < 2; i += 1) {
      const a = rnd() * Math.PI * 2, rr = rnd() * 0.4;
      const x = cx + Math.cos(a) * rx * rr, z = cz + Math.sin(a) * rz * rr;
      const s = big * (1.5 + rnd() * 0.5);
      addStone(mesh, rnd, { center: [x, y0 + s * 0.32, z], size: [s * (0.9 + rnd() * 0.4), s * (0.6 + rnd() * 0.3), s * (0.8 + rnd() * 0.4)], rotY: rnd() * 180, tiltX: (rnd() - 0.5) * 34, tiltZ: (rnd() - 0.5) * 34, darken: darken * 0.8, bevel: 0.04 });
    }
  }
}
/** Thin dark board that hides the hollow interior under an opened roof. */
export function addAtticShade(mesh, { x0, x1, z0, z1, y, col = hex('#241c17') }) {
  if (LOD1) return;
  mesh.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], col);
  mesh.quad([x0, y - 0.03, z0], [x1, y - 0.03, z0], [x1, y - 0.03, z1], [x0, y - 0.03, z1], scalec(col, 0.6));
}

/** Rain/weather streaks: thin graded quads running down a tower face below a string course. */
export function addWeatherStreaks(mesh, { cx = 0, cz = 0, halfX, halfZ = halfX, ys, perFace = 2, len = 1.1, width = 0.12 }) {
  if (LOD1) return;
  const sides = [
    { dx: 0, dz: 1, tx: 1, tz: 0, h: halfX }, { dx: 1, dz: 0, tx: 0, tz: -1, h: halfZ },
    { dx: 0, dz: -1, tx: -1, tz: 0, h: halfX }, { dx: -1, dz: 0, tx: 0, tz: 1, h: halfZ },
  ];
  for (const s of sides) for (const y of ys) for (let k = 0; k < perFace; k += 1) {
    const t = (k + 0.5) / perFace - 0.5;
    const along = t * 1.5 * s.h;
    const px = cx + s.dx * (halfX + 0.045) + s.tx * along, pz = cz + s.dz * (halfZ + 0.045) + s.tz * along;
    const yTop = y - 0.06, yBot = yTop - len * (0.7 + 0.6 * hash3(px * 3.1, y, pz * 2.7));
    const c = mixc(P.stoneDark, P.soot, 0.35);
    const w = width * (0.7 + 0.6 * hash3(px, y * 2, pz));
    mesh.quad([px - s.tx * w, yTop, pz - s.tz * w], [px + s.tx * w, yTop, pz + s.tz * w], [px + s.tx * w * 0.6, yBot, pz + s.tz * w * 0.6], [px - s.tx * w * 0.6, yBot, pz - s.tz * w * 0.6], mixc(c, P.stone[1], 0.25));
  }
}
/**
 * Torn break faces for a lying spire segment: jagged outer→inner rim rings at both ends plus a
 * dark inner shell, so a snapped section reads as a hollow broken shell, not an open sail/panel.
 * `fn` maps local spire coords (base at y=0) into world space.
 */
export function addSpireBreakFaces(mesh, fn, { baseHalf, topHalf, height, rnd, base = true, top = true }) {
  if (LOD1) return;
  const ring = (h, y) => [[-h, -h], [h, -h], [h, h], [-h, h]].map(([lx, lz]) => fn([lx, y, lz]));
  const sootC = mixc(P.soot, P.char, 0.4);
  const shell = mixc(P.slateDark, P.soot, 0.55);
  const ends = [];
  if (base) ends.push([ring(baseHalf, 0), ring(baseHalf * 0.7, 0.05), 0]);
  if (top) ends.push([ring(topHalf, height), ring(topHalf * 0.66, height - 0.05), 1]);
  for (const [outer, inner, which] of ends) {
    for (let k = 0; k < 4; k += 1) {
      const j = (k + 1) % 4;
      // jagged rim: outer edge midpoint pushed in/out along the break plane
      const om = vmul(vadd(outer[k], outer[j]), 0.5);
      const im = vmul(vadd(inner[k], inner[j]), 0.5);
      const jag = (rnd() - 0.5) * 0.16;
      const omj = vadd(om, [0, which ? -jag : jag, 0]);
      mesh.tri(outer[k], outer[j], omj, mixc(sootC, P.slate, 0.3));
      mesh.tri(outer[k], omj, inner[k], sootC);
      mesh.tri(omj, outer[j], inner[j], sootC);
      mesh.tri(omj, inner[j], im, shell);
      mesh.tri(omj, im, inner[k], shell);
      mesh.tri(inner[k], im, inner[j], shell);
    }
  }
  // dark inner shell between the two break rings (visible through the torn ends)
  const ib = ring(baseHalf * 0.7, 0.05), it = ring(topHalf * 0.66, height - 0.05);
  for (let k = 0; k < 4; k += 1) {
    const j = (k + 1) % 4;
    mesh.quad(ib[k], ib[j], it[j], it[k], shell);
  }
  // a few splintered shingle spikes at the wide break
  if (base) for (let k = 0; k < 4; k += 1) {
    const p = ring(baseHalf, 0)[k];
    const q = fn([(rnd() - 0.5) * baseHalf, -0.18 - rnd() * 0.2, (rnd() - 0.5) * baseHalf]);
    mesh.tri(p, vadd(p, [0.05, 0, 0.05]), q, mixc(P.slateDark, P.char, 0.4));
  }
}
// ─── crosses, bells, spires ─────────────────────────────────────────────────────────────────
/** Gold/iron cross: base at (x,y,z); vertical beam to y+h, cross arm at 0.63h. `rot` = [tiltX, rotY, tiltZ]. */
export function addCross(mesh, { x = 0, y = 0, z = 0, h = 1.6, w = 0.85, thick = 0.13, color = P.gold, edgeColor = P.goldLight, rot = [0, 0, 0], boss = true }) {
  const b = eulerBasis(rot);
  const at = (lx, ly, lz) => vadd([x, y, z], vadd(vmul(b[0], lx), vadd(vmul(b[1], ly), vmul(b[2], lz))));
  addBox(mesh, { center: at(0, h / 2, 0), size: [thick, h, thick], bevel: 0.02, color, edgeColor, basis: b });
  addBox(mesh, { center: at(0, h * 0.63, 0), size: [w, thick * 0.95, thick * 0.95], bevel: 0.02, color, edgeColor, basis: b });
  if (boss && !LOD1) {
    addBox(mesh, { center: at(0, h * 0.63, 0), size: [thick * 1.5, thick * 1.5, thick * 1.3], bevel: 0.03, color: edgeColor, basis: b });
    // flared foot
    addBox(mesh, { center: at(0, 0.05, 0), size: [thick * 2.0, 0.12, thick * 2.0], bevel: 0.03, color, edgeColor, basis: b });
  }
}
/** Bronze bell hanging from (x, yTop, z); scale s=1 -> ~0.95 m tall, 0.92 m mouth. */
export function addBell(mesh, { x = 0, y = 0, z = 0, s = 1, rot = 0, tilt = [0, 0, 0] }) {
  if (LOD1) { addBox(mesh, { center: [x, y - 0.4 * s, z], size: [0.7 * s, 0.9 * s, 0.7 * s], bevel: 0, color: P.bronze }); return; }
  const sub = new ColourMesh();
  // crown at local y=0, mouth at local y=-0.88 (hangs downward)
  const prof = [[0.10, 0.0], [0.18, -0.05], [0.36, -0.12], [0.34, -0.25], [0.30, -0.43], [0.33, -0.58], [0.42, -0.72], [0.48, -0.83], [0.45, -0.88], [0.40, -0.82], [0.31, -0.62], [0.26, -0.40]];
  addLathe(sub, {
    x: 0, y: 0, z: 0, sides: 12, profile: prof, capTop: true, capBottom: true,
    colFn: (band, i) => {
      if (band < 0) return P.bronzeDark;                 // mouth interior (capBottom)
      if (band === 0) return P.bronzeLight;              // crown
      if (band === 1) return mixc(P.bronze, P.bronzeLight, 0.55);
      if (band === 2) return P.bronze;
      if (band === 5) return mixc(P.bronze, P.bronzeLight, 0.4);
      if (band >= 6 && band <= 8) return mixc(P.bronzeLight, P.goldLight, 0.4); // bright lip
      if (band >= 9) return mixc(P.bronzeDark, P.bronze, 0.55);                  // inner skirt
      return i % 2 ? P.bronze : mixc(P.bronze, P.bronzeLight, 0.25);
    },
  });
  // headstock loop + clapper
  addBox(sub, { center: [0, 0.07, 0], size: [0.34, 0.13, 0.2], bevel: 0.02, color: P.bronzeDark });
  addBox(sub, { center: [0, 0.0, 0], size: [0.2, 0.16, 0.16], bevel: 0.025, color: P.iron });
  addSpike(sub, { at: [0, 0.0, 0], dir: [0, -1, 0], len: 0.84, r: 0.075, sides: 6, color: P.bronzeDark, tipColor: P.iron });
  const fn = (p) => vadd([x, y, z], applyBasis(eulerBasis(tilt), vmul([p[0] * Math.cos(rot) + p[2] * Math.sin(rot), p[1], -p[0] * Math.sin(rot) + p[2] * Math.cos(rot)], s)));
  addMesh(mesh, sub, fn);
}
/**
 * Square shingle-roof spire (frustum rows, alternating tones, corner ribs). Base centred at (x, y0, z);
 * half-width baseHalf at y0 tapering to topHalf at y0+height. Returns apex y.
 */
export function addSpire(mesh, { x = 0, z = 0, y0, baseHalf, topHalf = 0.14, height, rows = 8, col = P.slate, colDark = P.slateDark, colLight = P.slateLight, rotY = 0, ribs = true, apex = true, rnd = null, skipRow = null }) {
  if (LOD.simple) rows = Math.max(3, Math.round(rows * 0.6));
  const b = eulerBasis([0, rotY, 0]);
  const corners = (h, y) => [[-h, -h], [h, -h], [h, h], [-h, h]].map(([lx, lz]) => [x + b[0][0] * lx + b[0][2] * lz, y, z + b[2][0] * lx + b[2][2] * lz]);
  const halfAt = (t) => baseHalf * (1 - t) + topHalf * t;
  const r = rnd || (() => 0.5);
  for (let row = 0; row < rows; row += 1) {
    if (skipRow && skipRow(row)) continue;
    const t0 = row / rows, t1 = (row + 1) / rows;
    const lip = (0.045 + (row % 2 ? 0.02 : 0)) * (1 - t0 * 0.7);
    const lo = corners(halfAt(t0) + lip, y0 + height * t0 + (row ? 0.045 : 0));
    const hi = corners(halfAt(t1), y0 + height * t1);
    for (let k = 0; k < 4; k += 1) {
      const j = (k + 1) % 4;
      const n = r();
      let c = mixc(colDark, col, 0.35 + 0.45 * n);
      if (row === 0) c = mixc(c, colLight, 0.25);
      if (row === rows - 1) c = mixc(c, colLight, 0.35);
      c = scalec(c, 0.86 + 0.26 * r());
      // main shingle band + narrow lip shadow strip
      mesh.quad(lo[k], lo[j], hi[j], hi[k], c);
      const lo2 = corners(halfAt(t0) - 0.01, y0 + height * t0 + 0.012);
      mesh.quad(lo2[j], lo2[k], lo[k], lo[j], scalec(c, 0.62));
    }
  }
  if (ribs && !LOD1) {
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p0 = vadd([x, y0, z], vadd(vmul(b[0], sx * baseHalf * 0.98), vmul(b[2], sz * baseHalf * 0.98)));
      const p1 = vadd([x, y0 + height, z], vadd(vmul(b[0], sx * topHalf), vmul(b[2], sz * topHalf)));
      addBeam(mesh, { from: p0, to: p1, width: 0.085, height: 0.085, bevel: 0.018, color: scalec(colLight, 0.92), up: [0, 1, 0] });
    }
  }
  let apexY = y0 + height;
  if (apex) {
    const top = corners(topHalf, apexY);
    const tip = [x, apexY + Math.max(0.18, topHalf * 1.4), z];
    for (let k = 0; k < 4; k += 1) mesh.tri(top[k], top[(k + 1) % 4], tip, scalec(colLight, 1.05));
    apexY = tip[1];
  }
  return apexY;
}

// ─── masonry tower pieces ───────────────────────────────────────────────────────────────────
/**
 * One masonry course of a square/rect tower: 4 corner quoins (bevelled) + `blocks` plain-faced
 * blocks per side between the quoins. `skip(side, yMid, idx)` omits blocks for breaches.
 * sides order: front(+Z), right(+X), back(-Z), left(-X).
 */
export function addMasonryCourse(mesh, rnd, { cx = 0, cz = 0, halfX, halfZ = halfX, y, courseH, wallT = 0.42, quoin = 0.5, blocks = 2, bevelled = false, skip = null, darken = 0, quoinCol = null, protrude = 0.0, skipQuoins = false, quoinBevel = true, splitChance = 0.04 }) {
  const hx = halfX, hz = halfZ;
  const yMid = y + courseH / 2;
  // quoins
  if (!skipQuoins) for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const alt = Math.round(y / courseH) % 2 === 0;
    const lx = quoin * (alt ? 1.35 : 1.0), lz = quoin * (alt ? 1.0 : 1.35);
    const base = quoinCol ?? mixc(P.stone[2], P.stone[0], 0.5);
    addStone(mesh, rnd, { center: [cx + sx * (hx - lx / 2), yMid, cz + sz * (hz - lz / 2)], size: [lx, courseH * 0.985, lz], color: base, bevel: quoinBevel ? 0.03 : 0, darken, rotY: quoinBevel ? (rnd() - 0.5) * 1.6 : 0 });
  }
  // side blocks
  const sides = [
    { name: 'front', axis: 'x', fixed: cz + hz - wallT / 2, half: hx },
    { name: 'right', axis: 'z', fixed: cx + hx - wallT / 2, half: hz },
    { name: 'back', axis: 'x', fixed: cz - hz + wallT / 2, half: hx },
    { name: 'left', axis: 'z', fixed: cx - hx + wallT / 2, half: hz },
  ];
  for (const s of sides) {
    const span = 2 * s.half - 2 * quoin;
    if (span <= 0.1) continue;
    const bw = span / blocks;
    for (let k = 0; k < blocks; k += 1) {
      const along = -s.half + quoin + (k + 0.5) * bw;
      if (skip && skip(s.name, yMid, k)) continue;
      // per-block hue/value spread: occasional mossy or soot-dark stone, wider value noise
      const r0 = rnd();
      const base = skipQuoins ? P.stoneDark : r0 < 0.08 ? mixc(P.stoneMoss, P.stone[1], 0.45) : r0 < 0.2 ? P.stoneDark : pick(P.stone, rnd());
      const c = vary(base, rnd, 0.14);
      const col = darken > 0 ? mixc(c, P.char, clamp01(darken) * 0.7) : c;
      // recessed blocks read as shadowed joints; protruding ones catch the key light
      const rec = rnd() < 0.22 ? -0.03 : 0;
      const out = protrude + rec + (rnd() < 0.3 ? 0.025 : 0);
      const d = wallT * (0.94 + rnd() * 0.1);
      const w = bw - 0.05;
      const h = courseH * (0.9 + rnd() * 0.05);
      const off = s.fixed + (s.name === 'front' || s.name === 'right' ? out : -out);
      const mk = (cx2, cz2, ww, cc) => {
        const center = s.axis === 'x' ? [cx2, yMid, off] : [off, yMid, cz2];
        const size = s.axis === 'x' ? [ww, h, d] : [d, h, ww];
        addBox(mesh, { center, size, bevel: bevelled ? 0.028 : 0, color: faceTones(cc, 1.1, 0.55), edgeColor: scalec(cc, 1.12) });
      };
      if (!LOD1 && rnd() < splitChance) {
        // split-face block: two half stones with a mortar joint between
        const gap = 0.035, hw = (w - gap) / 2;
        const a0 = along - w / 2, a1 = along + w / 2;
        if (s.axis === 'x') { mk(a0 + hw / 2, cz, hw, vary(col, rnd, 0.08)); mk(a1 - hw / 2, cz, hw, vary(col, rnd, 0.1)); }
        else { mk(cx, a0 + hw / 2, hw, vary(col, rnd, 0.08)); mk(cx, a1 - hw / 2, hw, vary(col, rnd, 0.1)); }
      } else {
        mk(s.axis === 'x' ? cx + along : cx, s.axis === 'x' ? cz : cz + along, w, col);
      }
    }
  }
}
/** Multiple courses of a masonry tower from y0 to y1. */
export function addMasonryTower(mesh, rnd, { cx = 0, cz = 0, halfX, halfZ = halfX, y0, y1, courseH = 0.44, wallT = 0.42, quoin = 0.5, blocks = 2, bevelled = false, skip = null, darkenFn = null, quoinSkip = null, quoinCol = null, quoinBevel = true, skipFn = null, splitChance = 0.04 }) {
  if (LOD1) {
    // far LOD: four plain wall slabs instead of course-by-course masonry
    const yMid = (y0 + y1) / 2, h = y1 - y0, c = mixc(P.stone[1], P.stone[0], 0.4);
    addBox(mesh, { center: [cx, yMid, cz + halfZ - wallT / 2], size: [2 * halfX, h, wallT], bevel: 0, color: c });
    addBox(mesh, { center: [cx, yMid, cz - halfZ + wallT / 2], size: [2 * halfX, h, wallT], bevel: 0, color: scalec(c, 0.92) });
    addBox(mesh, { center: [cx + halfX - wallT / 2, yMid, cz], size: [wallT, h, 2 * halfZ], bevel: 0, color: scalec(c, 0.96) });
    addBox(mesh, { center: [cx - halfX + wallT / 2, yMid, cz], size: [wallT, h, 2 * halfZ], bevel: 0, color: scalec(c, 0.9) });
    return 1;
  }
  let n = 0;
  for (let y = y0; y + 0.05 < y1; y += courseH) {
    const h = Math.min(courseH, y1 - y);
    const darken = darkenFn ? darkenFn(y + h / 2) : 0;
    addMasonryCourse(mesh, rnd, { cx, cz, halfX, halfZ, y, courseH: h, wallT, quoin, blocks, bevelled, skip: skipFn ? (side, ym, k) => skipFn(side, ym, k) || (skip ? skip(side, ym, k) : false) : skip, darken, quoinCol, skipQuoins: quoinSkip ? quoinSkip(y + h / 2) : false, quoinBevel, splitChance });
    n += 1;
  }
  return n;
}
/** Protruding bevelled string course (ring of 4 boxes) around a tower at height y. */
export function addStringCourse(mesh, rnd, { cx = 0, cz = 0, halfX, halfZ = halfX, y, h = 0.2, out = 0.14, col = null, skip = null }) {
  const c = col ?? mixc(P.stone[2], P.stoneLight, 0.35);
  const sides = [['front', [cx, y, cz + halfZ + out / 2 - 0.06], [2 * halfX + out * 2, h, out + 0.1]], ['back', [cx, y, cz - halfZ - out / 2 + 0.06], [2 * halfX + out * 2, h, out + 0.1]], ['right', [cx + halfX + out / 2 - 0.06, y, cz], [out + 0.1, h, 2 * halfZ + out * 2 - 0.02]], ['left', [cx - halfX - out / 2 + 0.06, y, cz], [out + 0.1, h, 2 * halfZ + out * 2 - 0.02]]];
  for (const [name, center, size] of sides) {
    if (skip && skip(name)) continue;
    addBox(mesh, { center, size, bevel: 0.035, color: vary(c, rnd, 0.06), edgeColor: scalec(c, 1.18) });
  }
}
/** Corner buttress: two-step bevelled pier with a sloped cap against a tower corner. dirX/dirZ = outward signs. */
export function addButtress(mesh, rnd, { x, z, sx = 1, sz = 1, h = 3.0, w = 0.55, d = 0.5, darken = 0, capTilt = true, col = null, baseY = 0 }) {
  const base = col ?? mixc(P.stone[1], P.stone[0], 0.45);
  const c = darken > 0 ? mixc(vary(base, rnd, 0.06), P.char, clamp01(darken) * 0.7) : vary(base, rnd, 0.06);
  const cx = x + sx * w * 0.28, cz = z + sz * d * 0.28;
  // lower wider step
  addBox(mesh, { center: [cx, baseY + h * 0.26, cz], size: [w * 1.12, h * 0.52, d * 1.12], bevel: 0.035, color: c, edgeColor: scalec(c, 1.15) });
  // upper step
  addBox(mesh, { center: [cx, baseY + h * 0.74, cz], size: [w * 0.92, h * 0.48, d * 0.92], bevel: 0.035, color: vary(c, rnd, 0.05), edgeColor: scalec(c, 1.15) });
  if (capTilt && !LOD1) {
    // sloped cap (wedge box tilted toward the wall)
    addBox(mesh, { center: [cx, baseY + h + 0.07, cz], size: [w * 0.95, 0.16, d * 1.05], bevel: 0.03, color: vary(c, rnd, 0.05), basis: eulerBasis([sz * 0, 0, -sx * 22]) });
  }
}

// ─── stained-glass lancet window ────────────────────────────────────────────────────────────
/**
 * Gothic lancet window placed on a wall face. (x,y,z) = centre of the glass area bottom edge on the
 * wall surface; rotY = wall outward yaw (0 = +Z, 90 = +X, -90 = -X, 180 = -Z). `broken` = 0..1
 * fraction of missing / shattered panes. `palette` = stained glass colours.
 */
export function addLancet(mesh, { x, y, z, rotY = 0, w = 0.95, h = 2.3, rows = 4, cols = 2, palette = STAINED, broken = 0, glow = 1, seed = 1, frame = true, darkFrame = false }) {
  const at = localAt(x, y, z, [0, rotY, 0]);
  const jw = 0.12, sillH = 0.14, archRise = w * 0.38;
  const glassH = h - sillH - archRise;
  const innerW = w - 2 * jw;
  const gap = 0.06;
  const cw = (innerW - (cols - 1) * gap) / cols;
  const ch = glassH / rows;
  if (LOD1) {
    // far LOD: one stained quad + arch triangle + stone sill
    const cA = mixc(palette[seed % palette.length], P.glass, 0.25), cB = mixc(cA, P.glassGlow, 0.3 * glow);
    const quad = (lz, colA, colB) => {
      mesh.quad(at(-innerW / 2, sillH, lz), at(innerW / 2, sillH, lz), at(innerW / 2, sillH + glassH, lz), at(-innerW / 2, sillH + glassH, lz), colA);
      mesh.tri(at(-innerW / 2, sillH + glassH, lz), at(innerW / 2, sillH + glassH, lz), at(0, h, lz), colB);
    };
    quad(0.015, cA, cB);
    addBox(mesh, { center: at(0, sillH * 0.5, 0.1), size: [w + 0.28, sillH * 1.15, 0.26], bevel: 0, color: P.stone[1], basis: eulerBasis([0, rotY, 0]) });
    return;
  }
  const rnd = rng(seed * 977 + 13);
  const fr = darkFrame ? mixc(P.stoneDark, P.char, 0.5) : mixc(P.stone[2], P.stone[0], 0.5);
  // sill
  addBox(mesh, { center: at(0, sillH * 0.5, 0.1), size: [w + 0.3, sillH * 1.15, 0.28], bevel: 0.03, color: vary(fr, rnd, 0.05), edgeColor: scalec(fr, 1.18), basis: eulerBasis([0, rotY, 0]) });
  if (frame) {
    // jambs
    for (const sx of [-1, 1]) addBox(mesh, { center: at(sx * (w / 2 + 0.065), sillH + (h - sillH - archRise) / 2 + 0.02, 0.06), size: [0.14, glassH + 0.1, 0.2], bevel: 0.028, color: vary(fr, rnd, 0.05), edgeColor: scalec(fr, 1.15), basis: eulerBasis([0, rotY, 0]) });
    // pointed arch: two slanted beams meeting at the apex
    for (const sx of [-1, 1]) addBeam(mesh, { from: at(sx * (w / 2 + 0.08), sillH + glassH - 0.02, 0.07), to: at(0, h + 0.04, 0.07), width: 0.16, height: 0.2, bevel: 0.026, color: vary(fr, rnd, 0.05), up: [0, 0, 1].map((_, k) => eulerBasis([0, rotY, 0])[k][2]) });
    // centre mullion + transom
    addBox(mesh, { center: at(0, sillH + glassH / 2, 0.05), size: [0.075, glassH, 0.12], bevel: 0.015, color: scalec(fr, 0.85), basis: eulerBasis([0, rotY, 0]) });
    addBox(mesh, { center: at(0, sillH + glassH * 0.5, 0.05), size: [innerW, 0.065, 0.1], bevel: 0.012, color: scalec(fr, 0.85), basis: eulerBasis([0, rotY, 0]) });
  }
  // dark stone backing (hides the wall behind the glass, reads as lead/void)
  const back = (lx0, ly0, lx1, ly1) => { mesh.quad(at(lx0, ly0, 0.004), at(lx1, ly0, 0.004), at(lx1, ly1, 0.004), at(lx0, ly1, 0.004), mixc(P.glass, P.soot, 0.55)); };
  back(-innerW / 2, sillH, innerW / 2, sillH + glassH);
  mesh.tri(at(-innerW / 2, sillH + glassH, 0.004), at(innerW / 2, sillH + glassH, 0.004), at(0, h - 0.02, 0.004), mixc(P.glass, P.soot, 0.55));
  // panes
  const cells = [];
  for (let r = 0; r < rows; r += 1) for (let c = 0; c < cols; c += 1) cells.push([r, c]);
  for (const [r, c] of cells) {
    const lx0 = -innerW / 2 + c * (cw + gap), lx1 = lx0 + cw;
    const ly0 = sillH + r * ch + 0.025, ly1 = ly0 + ch - 0.05;
    const baseCol = palette[(seed + r * 2 + c * 3 + ((r * 7 + c * 5 + seed) % 3)) % palette.length];
    const h = hash3(seed * 1.7 + r * 3.1, c * 5.3 + seed, 0.7);
    if (broken > 0 && h < broken) {
      // shattered: dark hole with a jagged shard in one corner
      mesh.quad(at(lx0, ly0, 0.012), at(lx1, ly0, 0.012), at(lx1, ly1, 0.012), at(lx0, ly1, 0.012), mixc(P.soot, P.char, 0.4));
      const mx = (lx0 + lx1) / 2 + (h - broken * 0.5) * 0.3, my = (ly0 + ly1) / 2;
      mesh.tri(at(lx0, ly0, 0.02), at(mx, my + 0.18, 0.02), at(lx0 + 0.05, ly1, 0.02), mixc(baseCol, P.soot, 0.45));
      continue;
    }
    let col = mixc(baseCol, P.soot, 0.22 + 0.25 * (1 - r / rows));
    col = mixc(col, P.glassGlow, 0.16 * glow * (0.3 + 0.7 * (r / (rows - 1 || 1))));
    col = scalec(col, 0.86 + 0.26 * hash3(seed + r * 2.3, c * 4.1, 1.9));
    // in-pane vertical gradient (lower half darker) replaces the hidden inward back-face:
    // reads as hand-painted glass with a lead came line at mid-height, net zero triangles
    const lym = (ly0 + ly1) / 2;
    mesh.quad(at(lx0, ly0, 0.02), at(lx1, ly0, 0.02), at(lx1, lym, 0.02), at(lx0, lym, 0.02), scalec(col, 0.78));
    mesh.quad(at(lx0, lym, 0.02), at(lx1, lym, 0.02), at(lx1, ly1, 0.02), at(lx0, ly1, 0.02), mixc(col, P.glassGlow, 0.1 * glow));
  }
  // arch head panes (fan of 3 small triangles)
  for (let k = 0; k < 3; k += 1) {
    const t0 = (k / 3 - 0.5) * (innerW / 1.0), t1 = ((k + 1) / 3 - 0.5) * (innerW / 1.0);
    const yb = sillH + glassH;
    const p0 = at(t0, yb, 0.018), p1 = at(t1, yb, 0.018), tip = at((t0 + t1) * 0.32, h - 0.06 - Math.abs((k - 1)) * 0.16, 0.018);
    const col = mixc(palette[(k + seed + 3) % palette.length], P.glassGlow, 0.28 * glow);
    mesh.tri(p0, p1, tip, col);
  }
}

// ─── interior / site furniture ──────────────────────────────────────────────────────────────
export function addCandle(mesh, { x, y, z, s = 1 }) {
  if (LOD1) return;
  addLathe(mesh, { x, y, z, sides: 6, profile: [[0.045 * s, 0], [0.05 * s, 0.05 * s], [0.045 * s, 0.10 * s], [0.035 * s, 0.30 * s], [0.02 * s, 0.32 * s]], colFn: (b) => (b < 0 ? P.stoneDark : b === 2 ? P.candle : mixc(P.candle, P.gold, 0.25)), capTop: false });
  addSpike(mesh, { at: [x, y + 0.31 * s, z], dir: [0, 1, 0], len: 0.13 * s, r: 0.045 * s, sides: 5, color: P.flame, tipColor: P.flameCore, cap: false });
  addDiamond(mesh, [x, y + 0.37 * s, z], 0.035 * s, P.flameCore, 1.3);
}
export function addPew(mesh, rnd, { x, z, rotY = 0, len = 2.3 }) {
  const b = eulerBasis([0, rotY, 0]);
  const at = (lx, ly, lz) => [x + b[0][0] * lx + b[2][0] * lz, ly, z + b[0][2] * lx + b[2][2] * lz];
  const tc = vary(P.timber, rnd, 0.06);
  addBox(mesh, { center: at(0, 0.46, 0), size: [len, 0.08, 0.46], bevel: 0.022, color: tc, edgeColor: scalec(tc, 1.14), basis: b });
  addBox(mesh, { center: at(0, 0.82, -0.21), size: [len, 0.52, 0.07], bevel: 0.022, color: vary(tc, rnd, 0.05), basis: eulerBasis([-7, rotY, 0]) });
  for (const lx of [-len / 2 + 0.09, len / 2 - 0.09]) addBox(mesh, { center: at(lx, 0.27, -0.02), size: [0.09, 0.54, 0.5], bevel: 0.02, color: P.timberDark, basis: b });
}
/** Stone altar with cloth runner, two candlesticks, small cross. Front faces +Z before rotY. */
export function addAltar(mesh, rnd, { x, z, rotY = 0, y = 0 }) {
  const b = eulerBasis([0, rotY, 0]);
  const at = (lx, ly, lz) => [x + b[0][0] * lx + b[2][0] * lz, y + ly, z + b[0][2] * lx + b[2][2] * lz];
  const st = mixc(P.stoneLight, P.stone[1], 0.35);
  addBox(mesh, { center: at(0, 0.12, 0), size: [2.0, 0.24, 0.95], bevel: 0.035, color: scalec(st, 0.88), edgeColor: scalec(st, 1.1), basis: b });
  addBox(mesh, { center: at(0, 0.55, 0), size: [1.72, 0.62, 0.76], bevel: 0.035, color: vary(st, rnd, 0.05), edgeColor: scalec(st, 1.14), basis: b });
  addBox(mesh, { center: at(0, 0.91, 0), size: [1.9, 0.10, 0.86], bevel: 0.03, color: mixc(st, P.stoneLight, 0.4), edgeColor: P.stoneLight, basis: b });
  // cloth runner hanging over the front
  addBox(mesh, { center: at(0, 0.85, 0.45), size: [0.62, 0.5, 0.035], bevel: 0.012, color: P.clothGold, edgeColor: P.goldLight, basis: b });
  addBox(mesh, { center: at(0, 0.955, 0), size: [0.62, 0.035, 0.82], bevel: 0.012, color: P.clothGold, basis: b });
  addBox(mesh, { center: at(0, 0.60, 0.475), size: [0.68, 0.05, 0.03], bevel: 0.01, color: P.cloth, basis: b });
  if (!LOD1) {
    for (const lx of [-0.62, 0.62]) {
      const p = at(lx, 0.96, -0.1);
      addLathe(mesh, { x: p[0], y: p[1], z: p[2], sides: 8, profile: [[0.12, 0], [0.06, 0.04], [0.045, 0.14], [0.12, 0.22], [0.05, 0.28], [0.04, 0.32]], colFn: (band) => (band < 0 ? P.goldDark : band === 3 ? P.goldLight : P.gold) });
      addCandle(mesh, { x: p[0], y: p[1] + 0.32, z: p[2], s: 1.25 });
    }
    const c = at(0, 0.96, -0.2);
    addCross(mesh, { x: c[0], y: c[1], z: c[2], h: 0.62, w: 0.32, thick: 0.06, rot: [0, rotY, 0], boss: false });
  }
}
/** Hanging cloth banner with rod, folds and emblem stripe. Faces +Z before rotY. */
export function addBanner(mesh, { x, y, z, rotY = 0, w = 0.9, h = 1.7, col = P.clothBlue, trim = P.clothGold, emblem = true, sway = 0 }) {
  const b = eulerBasis([0, rotY, 0]);
  const at = (lx, ly, lz) => [x + b[0][0] * lx + b[0][1] * ly + b[0][2] * lz, y + b[1][0] * lx + b[1][1] * ly + b[1][2] * lz, z + b[2][0] * lx + b[2][1] * ly + b[2][2] * lz];
  // rod
  addBeam(mesh, { from: at(-w / 2 - 0.12, 0, 0), to: at(w / 2 + 0.12, 0, 0), width: 0.06, height: 0.06, bevel: 0.014, color: P.iron, up: [0, 0, 1].map((_, k) => b[k][2]) });
  if (LOD1) {
    addBox(mesh, { center: at(0, -h / 2, 0.01), size: [w * 0.92, h, 0.04], bevel: 0, color: col, basis: b });
    return;
  }
  const strips = 4, sw = w / strips;
  for (let i = 0; i < strips; i += 1) {
    const lx0 = -w / 2 + i * sw, lx1 = lx0 + sw;
    const wave = (ly) => Math.sin(i * 1.1 + ly * 2.2 + sway) * 0.045;
    const c = vary(i % 2 ? col : mixc(col, P.soot, 0.16), () => 0.5, 0.0);
    const yT = -0.02, yB = -h + (i === 0 || i === strips - 1 ? 0.16 : 0);
    mesh.quad(at(lx0, yT, wave(yT) + 0.02), at(lx1, yT, wave(yT) + 0.02), at(lx1, yB, wave(yB) + 0.02), at(lx0, yB, wave(yB) + 0.02), c);
    mesh.quad(at(lx1, yT, wave(yT) - 0.01), at(lx0, yT, wave(yT) - 0.01), at(lx0, yB, wave(yB) - 0.01), at(lx1, yB, wave(yB) - 0.01), scalec(c, 0.6));
  }
  // trim bands + emblem diamond
  for (const ty of [-0.1, -h + 0.12]) mesh.quad(at(-w / 2 + 0.05, ty + 0.08, 0.075), at(w / 2 - 0.05, ty + 0.08, 0.075), at(w / 2 - 0.05, ty, 0.075), at(-w / 2 + 0.05, ty, 0.075), trim);
  if (emblem) {
    const p = at(0, -h * 0.46, 0.09);
    addBox(mesh, { center: p, size: [0.3, 0.42, 0.03], bevel: 0.02, color: trim, edgeColor: P.goldLight, basis: eulerBasis([0, rotY, 45]) });
    addBox(mesh, { center: p, size: [0.1, 0.42, 0.035], bevel: 0.0, color: col, basis: b });
    addBox(mesh, { center: p, size: [0.3, 0.1, 0.035], bevel: 0.0, color: col, basis: b });
  }
}
/** Ladder leaning from ground (x0,z0,y0) to (x1,z1,y1); climbs along mostly Z or X. */
export function addLadder(mesh, rnd, { x0, z0, x1, z1, y1, width = 0.46, rungs = 8, col = P.timber }) {
  const dx = x1 - x0, dz = z1 - z0, dl = Math.hypot(dx, dz) || 1;
  const ox = (-dz / dl) * width / 2, oz = (dx / dl) * width / 2;
  for (const s of [-1, 1]) addBeam(mesh, { from: [x0 + s * ox, 0.02, z0 + s * oz], to: [x1 + s * ox, y1, z1 + s * oz], width: 0.055, height: 0.075, bevel: 0.012, color: vary(col, rnd, 0.07), up: [0, 0, 1] });
  const nr = LOD1 ? Math.max(2, Math.round(rungs / 3)) : rungs;
  for (let r = 1; r <= nr; r += 1) {
    const t = r / (nr + 1) * (LOD1 ? 1 : 1) + (LOD1 ? 0.04 : 0);
    const px = x0 + dx * t, py = 0.02 + (y1 - 0.02) * t, pz = z0 + dz * t;
    addBeam(mesh, { from: [px - ox, py, pz - oz], to: [px + ox, py, pz + oz], width: 0.04, height: 0.045, bevel: 0.008, color: vary(col, rnd, 0.07), up: [0, 1, 0] });
  }
}
/** Scaffold lift frame along X at depth z: poles, ledgers at each lift, planks on selected lifts, braces. */
export function addScaffoldX(mesh, rnd, { x0, x1, z, lifts, top, poles = 4, planksAt = [], braces = true, depth = 0.7 }) {
  const pc = () => vary(P.plankPale, rnd, 0.08);
  const xs = Array.from({ length: poles }, (_, i) => x0 + (i * (x1 - x0)) / (poles - 1));
  for (const px of xs) for (const pz of [z - depth / 2, z + depth / 2]) addBox(mesh, { center: [px, top / 2, pz], size: [0.095, top, 0.095], bevel: 0.015, color: pc() });
  for (const y of lifts) {
    for (const pz of [z - depth / 2, z + depth / 2]) addBeam(mesh, { from: [x0 - 0.1, y, pz], to: [x1 + 0.1, y, pz], width: 0.06, height: 0.09, bevel: 0.014, color: pc() });
    // cross ties between front/back rails
    for (const px of xs) addBeam(mesh, { from: [px, y + 0.05, z - depth / 2], to: [px, y + 0.05, z + depth / 2], width: 0.055, height: 0.06, bevel: 0.012, color: pc(), up: [0, 1, 0] });
  }
  for (const y of planksAt) {
    if (LOD1 && y !== planksAt[planksAt.length - 1] && y !== planksAt[0]) continue;
    const n = Math.round((x1 - x0) / 0.46);
    for (let i = 0; i < n; i += 1) {
      if (LOD1 && i % 2) continue;
      addBox(mesh, { center: [x0 + 0.23 + i * ((x1 - x0) / n), y + 0.075, z], size: [(x1 - x0) / n - 0.03, 0.05, depth * 0.86], bevel: 0.012, color: vary(i % 2 ? P.plankPale : P.timberLight, rnd, 0.08) });
    }
  }
  if (braces && !LOD1) {
    addBeam(mesh, { from: [xs[0], 0.25, z + depth / 2 + 0.06], to: [xs[1], lifts[1] ?? 2.4, z + depth / 2 + 0.06], width: 0.055, height: 0.09, bevel: 0.012, color: pc(), up: [0, 0, 1] });
    addBeam(mesh, { from: [xs.at(-1), 0.25, z + depth / 2 + 0.06], to: [xs.at(-2), lifts[1] ?? 2.4, z + depth / 2 + 0.06], width: 0.055, height: 0.09, bevel: 0.012, color: pc(), up: [0, 0, 1] });
  }
}
/** Same scaffold but along Z at fixed x (for tower side scaffolds). */
export function addScaffoldZ(mesh, rnd, { z0, z1, x, lifts, top, poles = 3, planksAt = [], braces = true, depth = 0.7 }) {
  const pc = () => vary(P.plankPale, rnd, 0.08);
  const zs = Array.from({ length: poles }, (_, i) => z0 + (i * (z1 - z0)) / (poles - 1));
  for (const pz of zs) for (const px of [x - depth / 2, x + depth / 2]) addBox(mesh, { center: [px, top / 2, pz], size: [0.095, top, 0.095], bevel: 0.015, color: pc() });
  for (const y of lifts) {
    for (const px of [x - depth / 2, x + depth / 2]) addBeam(mesh, { from: [px, y, z0 - 0.1], to: [px, y, z1 + 0.1], width: 0.06, height: 0.09, bevel: 0.014, color: pc(), up: [0, 0, 1] });
    for (const pz of zs) addBeam(mesh, { from: [x - depth / 2, y + 0.05, pz], to: [x + depth / 2, y + 0.05, pz], width: 0.055, height: 0.06, bevel: 0.012, color: pc(), up: [0, 1, 0] });
  }
  for (const y of planksAt) {
    if (LOD1 && y !== planksAt[0]) continue;
    const n = Math.round((z1 - z0) / 0.46);
    for (let i = 0; i < n; i += 1) {
      if (LOD1 && i % 2) continue;
      addBox(mesh, { center: [x, y + 0.075, z0 + 0.23 + i * ((z1 - z0) / n)], size: [depth * 0.86, 0.05, (z1 - z0) / n - 0.03], bevel: 0.012, color: vary(i % 2 ? P.plankPale : P.timberLight, rnd, 0.08) });
    }
  }
  if (braces && !LOD1) addBeam(mesh, { from: [x + depth / 2 + 0.06, 0.25, zs[0]], to: [x + depth / 2 + 0.06, lifts[1] ?? 2.4, zs[1]], width: 0.055, height: 0.09, bevel: 0.012, color: pc(), up: [1, 0, 0] });
}
/** Site material stacks: timber bundle, brick pile, stone heap, barrel + mortar tub, trestle + plank. */
export function addSiteStacks(mesh, rnd, { x, z, timber = 0, bricks = 0, stones = 0, tub = false, trestle = null, scaffoldDepthDir = 1 }) {
  // timber bundle along Z
  for (let i = 0; i < timber; i += 1) {
    const row = i % 4, col = Math.floor(i / 4);
    const bx = x + col * 0.2, by = 0.09 + row * 0.13;
    addBeam(mesh, { from: [bx, by, z - 1.0], to: [bx + (rnd() - 0.5) * 0.05, by, z + 1.0 + (rnd() - 0.5) * 0.14], width: 0.17, height: 0.115, bevel: 0.018, color: vary(i % 2 ? P.timberLight : P.plankPale, rnd, 0.08), up: [1, 0, 0] });
  }
  // brick pile
  for (let r = 0; r < bricks; r += 1) for (let k = 0; k < 3 - (r % 2); k += 1) {
    addStone(mesh, rnd, { center: [x + 0.35 + (r % 2 ? 0.15 : 0), 0.06 + r * 0.115, z - 0.6 + k * 0.24], size: [0.3, 0.11, 0.22], color: mixc(P.stone[1], hex('#94583f'), 0.4), rotY: (rnd() - 0.5) * 8, bevel: 0.022 });
  }
  if (stones > 0) addRubblePile(mesh, rnd, { cx: x + 0.25, cz: z - 1.1, rx: 0.55, rz: 0.8, count: stones, yMax: 0.4, big: 0.3, small: 0.13, darken: 0.02, tiles: 0 });
  if (tub) {
    addLathe(mesh, { x: x - 0.35, y: 0, z: z + 1.0, sides: 10, profile: [[0.24, 0], [0.3, 0.1], [0.32, 0.42], [0.27, 0.42], [0.25, 0.1]], colFn: (b) => (b < 0 ? P.timberDark : b === 1 ? P.plankPale : P.timber), capTop: false });
    addLathe(mesh, { x: x - 0.35, y: 0.30, z: z + 1.0, sides: 10, profile: [[0.28, 0], [0.28, 0.02]], colFn: () => hex('#9a9488'), capTop: true, capBottom: false });
  }
  if (trestle) {
    const [tx, tz, rot] = trestle;
    addBox(mesh, { center: [tx, 0.72, tz], size: [1.5, 0.07, 0.3], bevel: 0.018, color: vary(P.plankPale, rnd, 0.06), basis: eulerBasis([0, rot, 0]) });
    const b = eulerBasis([0, rot, 0]);
    for (const sx of [-0.55, 0.55]) {
      const lx = sx;
      addBeam(mesh, { from: [tx + b[0][0] * lx, 0.02, tz + b[0][2] * lx], to: [tx + b[0][0] * lx * 0.8, 0.72, tz + b[0][2] * lx * 0.8], width: 0.06, height: 0.08, bevel: 0.012, color: P.timber, up: [b[2][0], 0, b[2][2]] });
    }
  }
}

// ─── rectangular stone plinth (bevelled stones + mortar core) ───────────────────────────────
export function addRectPlinth(mesh, rnd, { x0, x1, z0, z1, h = 0.42, skip = null, darken = 0, gapMask = null, blockW = 0.86, depth = 0.34 }) {
  const sides = [
    { name: 'front', axis: 'x', a0: x0, a1: x1, fixed: z1, out: 1 },
    { name: 'back', axis: 'x', a0: x0, a1: x1, fixed: z0, out: -1 },
    { name: 'right', axis: 'z', a0: z0, a1: z1, fixed: x1, out: 1 },
    { name: 'left', axis: 'z', a0: z0, a1: z1, fixed: x0, out: -1 },
  ];
  let count = 0;
  for (const s of sides) {
    const len = s.a1 - s.a0;
    const n = Math.max(1, Math.round(len / blockW));
    const bw = len / n;
    for (let i = 0; i < n; i += 1) {
      const along = s.a0 + (i + 0.5) * bw;
      if (skip && skip(s.name, along)) continue;
      if (gapMask && gapMask(s.name, along)) continue;
      const d = depth * (0.9 + rnd() * 0.2);
      const off = s.fixed + s.out * 0.06;
      const hh = h * (0.92 + rnd() * 0.14);
      const center = s.axis === 'x' ? [along, hh / 2, off] : [off, hh / 2, along];
      const size = s.axis === 'x' ? [bw - 0.02, hh, d] : [d, hh, bw - 0.02];
      addStone(mesh, rnd, { center, size, rotY: (rnd() - 0.5) * 2.2, darken, bevel: 0.035 });
      count += 1;
    }
    if (!gapMask || !gapMask(s.name, null)) {
      const mid = (s.a0 + s.a1) / 2;
      const core = s.axis === 'x' ? { center: [mid, h * 0.46, s.fixed - s.out * 0.02], size: [len, h * 0.92, 0.14] } : { center: [s.fixed - s.out * 0.02, h * 0.46, mid], size: [0.14, h * 0.92, len] };
      addBox(mesh, { ...core, bevel: 0, color: scalec(P.mortar, 1 - darken * 0.4) });
    }
  }
  return count;
}

// ─── far-LOD slab roof (cheap stand-in for the 4-5k-tri kit tiled roofs) ────────────────────
export function addSlabRoof(mesh, { cx = 0, yRidge, yEave, xEave, z0, z1, col = P.slate, colDark = P.slateDark, sides = 'both', thick = 0.24 }) {
  const dx = xEave, dy = yEave - yRidge;            // eave relative to ridge
  const len = Math.hypot(dx, dy);
  const ang = Math.atan2(-dy, dx) / DEG;           // positive: right slope descends toward +X
  const mx = cx + dx / 2, my = (yRidge + yEave) / 2, mz = (z0 + z1) / 2, d = z1 - z0;
  if (sides !== 'left') addBox(mesh, { center: [mx, my, mz], size: [len, thick, d], bevel: 0, color: col, basis: eulerBasis([0, 0, ang]) });
  if (sides !== 'right') addBox(mesh, { center: [cx - dx / 2, my, mz], size: [len, thick, d], bevel: 0, color: colDark, basis: eulerBasis([0, 0, -ang]) });
  // ridge cap
  addBox(mesh, { center: [cx, yRidge + thick * 0.2, mz], size: [0.42, 0.2, d], bevel: 0, color: colDark });
}

// ─── open belfry stage: 4 piers, parapet, lintels, louvres, headstock, bell, rope ────────────
export function addBelfry(mesh, rnd, { cx = 0, cz, half, y0, y1, bellS = 1.25, skipPiers = [], damage = 0, bell = true, quad = null }) {
  const q = quad ?? Math.max(0.62, half * 0.48);
  const bH = y1 - y0;
  const inner = half - q;
  const pierC = mixc(P.stone[1], P.stone[0], 0.5);
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    if (skipPiers.includes(`${sx},${sz}`)) continue;
    addBox(mesh, { center: [cx + sx * (half - q / 2), y0 + bH / 2, cz + sz * (half - q / 2)], size: [q, bH, q], bevel: 0.045, color: vary(pierC, rnd, 0.06), edgeColor: scalec(pierC, 1.15) });
    if (!LOD1) addBox(mesh, { center: [cx + sx * (half - q / 2), y0 + bH - 0.14, cz + sz * (half - q / 2)], size: [q + 0.16, 0.22, q + 0.16], bevel: 0.035, color: vary(P.stone[2], rnd, 0.05) });
  }
  const sides = [
    { name: 'front', dx: 0, dz: 1, rotY: 0 },
    { name: 'right', dx: 1, dz: 0, rotY: 90 },
    { name: 'back', dx: 0, dz: -1, rotY: 180 },
    { name: 'left', dx: -1, dz: 0, rotY: -90 },
  ];
  for (const s of sides) {
    if (damage >= 0.9 && s.name === 'left') continue;
    const rOff = half - 0.23;
    const px = cx + s.dx * rOff, pz = cz + s.dz * rOff;
    const span = 2 * inner + 0.1;
    const basis = eulerBasis([0, s.rotY, 0]);
    addBox(mesh, { center: [px, y0 + 0.34, pz], size: [span, 0.68, 0.42], bevel: 0.035, color: vary(mixc(P.stone[1], P.stone[0], 0.4), rnd, 0.06), edgeColor: scalec(P.stone[2], 1.1), basis });
    addBox(mesh, { center: [px, y1 - 0.23, pz], size: [span + 0.22, 0.46, 0.5], bevel: 0.04, color: vary(P.stone[2], rnd, 0.05), edgeColor: scalec(P.stoneLight, 1.05), basis });
    if (!LOD1) {
      const tx = s.dz, tz = -s.dx;
      for (const sgn of [-1, 1]) {
        const off = sgn * (inner - 0.14);
        addBox(mesh, { center: [px + tx * off, y1 - 0.56, pz + tz * off], size: [0.24, 0.24, 0.46], bevel: 0.03, color: scalec(P.stone[1], 0.95), basis });
      }
      // true pointed arch: two raking voussoir beams + keystone over the opening
      const spring = y1 - 0.78, apex = y1 - 0.44;
      for (const sgn of [-1, 1]) {
        addBeam(mesh, { from: [px + tx * sgn * (inner - 0.02), spring, pz + tz * sgn * (inner - 0.02)], to: [px, apex, pz], width: 0.15, height: 0.34, bevel: 0, color: vary(mixc(P.stone[2], P.stoneLight, 0.3), rnd, 0.06), up: [0, 0, 1].map((_, k) => basis[k][2]) });
      }
      addBox(mesh, { center: [px, apex + 0.02, pz], size: [0.2, 0.24, 0.4], bevel: 0, color: vary(P.stoneLight, rnd, 0.05), basis });
      // dark interior backing so the bell silhouette pops against shadow, not sky
      const bk = 0.34;
      mesh.quad([px - tx * inner - s.dx * bk, y0 + 0.6, pz - tz * inner - s.dz * bk], [px + tx * inner - s.dx * bk, y0 + 0.6, pz + tz * inner - s.dz * bk], [px + tx * inner - s.dx * bk, y1 - 0.4, pz + tz * inner - s.dz * bk], [px - tx * inner - s.dx * bk, y1 - 0.4, pz - tz * inner - s.dz * bk], mixc(P.soot, P.char, 0.45));
    }
    // louvre slats: two, low in the opening so the bell + arch read above them
    for (let k = 0; k < 2; k += 1) {
      if (damage > 0.3 && (s.name === 'left' || (damage > 0.6 && s.name === 'right')) && k === 1) continue;
      addBox(mesh, { center: [px - s.dx * 0.05, y0 + 0.92 + k * 0.42, pz - s.dz * 0.05], size: [span - 0.04, 0.07, 0.38], bevel: 0.02, color: vary(P.timberDark, rnd, 0.08), basis: eulerBasis([-32, s.rotY, 0]) });
    }
  }
  if (bell) {
    const hb = y0 + bH - 0.72;
    if (damage < 0.9) {
      addBeam(mesh, { from: [cx - inner - 0.1, hb, cz], to: [cx + inner + 0.1, hb, cz], width: 0.2, height: 0.24, bevel: 0.03, color: P.timberDark, up: [0, 0, 1] });
      addBeam(mesh, { from: [cx, hb + 0.12, cz - inner - 0.1], to: [cx, hb + 0.12, cz + inner + 0.1], width: 0.18, height: 0.2, bevel: 0.03, color: P.timber, up: [1, 0, 0] });
    }
    addBell(mesh, { x: cx, y: hb - (damage >= 0.9 ? 0.0 : 0.08), z: cz, s: bellS, tilt: damage >= 0.9 ? [0, 0, 16] : [0, 0, 0] });
    if (!LOD1 && damage < 0.3) {
      addBox(mesh, { center: [cx + 0.42, hb - 0.95, cz + 0.22], size: [0.05, 1.85, 0.05], bevel: 0.012, color: P.straw });
      addBox(mesh, { center: [cx + 0.42, hb - 1.9, cz + 0.22], size: [0.12, 0.16, 0.12], bevel: 0.025, color: P.clothGold });
    }
  }
}
/** Cornice slab + merlons + 4 corner pinnacles + slate spire + orb + gold cross. Returns top y. */
export function addTowerTop(mesh, rnd, { cx = 0, cz, half, yTop, spireHalf, spireH, pinnacles = true, crossH = 1.9, spireRows = 9, goldCross = true, skipRow = null, tiltPinnacles = 0 }) {
  addBox(mesh, { center: [cx, yTop + 0.11, cz], size: [2 * half + 0.36, 0.24, 2 * half + 0.36], bevel: 0.04, color: vary(mixc(P.stone[2], P.stoneLight, 0.3), rnd, 0.05), edgeColor: P.stoneLight });
  const y0 = yTop + 0.24;
  const mcol = vary(mixc(P.stone[2], P.stone[0], 0.4), rnd, 0.05);
  if (!LOD1) {
    for (const s of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      for (const along of [-half * 0.52, half * 0.52]) {
        const mx = cx + s[0] * (half + 0.02) + (s[0] === 0 ? along : 0);
        const mz = cz + s[1] * (half + 0.02) + (s[1] === 0 ? along : 0);
        addBox(mesh, { center: [mx, yTop + 0.43, mz], size: s[0] === 0 ? [0.62, 0.44, 0.26] : [0.26, 0.44, 0.62], bevel: 0.035, color: vary(mcol, rnd, 0.07), edgeColor: scalec(mcol, 1.16) });
      }
    }
  }
  if (pinnacles) for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const px = cx + sx * (spireHalf - 0.32), pz = cz + sz * (spireHalf - 0.32);
    addBox(mesh, { center: [px, y0 + 0.30, pz], size: [0.44, 0.6, 0.44], bevel: 0.035, color: vary(P.stone[2], rnd, 0.05) });
    addSpike(mesh, { at: [px, y0 + 0.58, pz], dir: [sx * tiltPinnacles * 0.3, 1, sz * tiltPinnacles * 0.3], len: 1.25, r: 0.27, sides: 4, phase: Math.PI / 4, color: P.slate, tipColor: P.slateLight });
    if (!LOD1) addDiamond(mesh, [px, y0 + 1.92, pz], 0.07, P.gold);
  }
  const apexY = addSpire(mesh, { x: cx, z: cz, y0, baseHalf: spireHalf, topHalf: 0.13, height: spireH, rows: spireRows, col: P.slate, colDark: P.slateDark, colLight: P.slateLight, rnd, skipRow });
  if (crossH > 0) {
    addDiamond(mesh, [cx, apexY + 0.1, cz], 0.16, P.gold, 1.0);
    addCross(mesh, { x: cx, y: apexY + 0.14, z: cz, h: crossH, w: crossH * 0.52, thick: 0.12, color: goldCross ? P.gold : P.iron, edgeColor: goldCross ? P.goldLight : P.ironLight });
    return apexY + 0.14 + crossH + 0.1;
  }
  return apexY;
}

// ─── output pipeline (GLBs, far LOD, .tscn, metadata) ───────────────────────────────────────
export function tscnStr({ assetId, state, rootName, colliders, lodDistance = 45 }) {
  const name = `${assetId}_${state}`;
  const shapes = colliders.map((c, i) => `[sub_resource type="BoxShape3D" id="BoxShape3D_${i}"]\nsize = Vector3(${c.size.map((v) => +v.toFixed(3)).join(', ')})\n`).join('\n');
  const cols = colliders.map((c, i) => `[node name="Collider${i}" type="CollisionShape3D" parent="StaticBody3D"]\ntransform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, ${c.center.map((v) => +v.toFixed(3)).join(', ')})\nshape = SubResource("BoxShape3D_${i}")\n`).join('\n');
  return `[gd_scene load_steps=${colliders.length + 3} format=3]

[ext_resource type="PackedScene" path="res://assets/models/pairs/c1-faith-a/${assetId}/${name}_lod0.glb" id="1_lod0"]
[ext_resource type="PackedScene" path="res://assets/models/pairs/c1-faith-a/${assetId}/${name}_lod1.glb" id="2_lod1"]

${shapes}
[node name="${rootName}" type="Node3D"]

[node name="LOD0" parent="." instance=ExtResource("1_lod0")]

[node name="LOD1" parent="." instance=ExtResource("2_lod1")]
visibility_range_begin = ${Number(lodDistance).toFixed(1)}

[node name="StaticBody3D" type="StaticBody3D" parent="."]

${cols}`;
}

/**
 * Build all four states of one asset. cfg:
 *  assetId, name, rootPrefix, budget, lodDistance, doorDirection, doorClearance, footprint, regionTag,
 *  pivot, materialNote?, extraMeta?, states: [[state, fn], ...]
 */
export async function runBuilding(cfg) {
  const { assetId, states } = cfg;
  const outL1 = path.join(GATE_MODELS, assetId);
  const outGodot = path.join(GODOT_MODELS, assetId);
  fs.mkdirSync(outL1, { recursive: true });
  fs.mkdirSync(outGodot, { recursive: true });
  const nowLod = !process.argv.includes('--no-lod');
  const meta = {
    asset_id: assetId,
    name: cfg.name,
    kind: 'building',
    family: 'faith_defence_wave1',
    pair: 'c1-faith-a',
    source_pack: 'Medieval Village MegaKit (Quaternius, CC0) + custom vertex-colour geometry',
    units: 'metres, +Y up, +Z = main entrance side',
    pivot: cfg.pivot,
    door_direction: cfg.doorDirection,
    footprint: cfg.footprint,
    region_tag: cfg.regionTag,
    material: cfg.materialNote ?? 'one shared white PBR vertex-colour material (roughness 0.8, metallic 0)',
    door_clearance: cfg.doorClearance,
    triangle_budget_per_state: cfg.budget,
    lod1_begin_distance_m: cfg.lodDistance,
    ...(cfg.extraMeta ?? {}),
    states: {},
  };
  const report = [];
  for (const [state, fn] of states) {
    setLod1(false); LOD.simple = false;
    const built = fn();
    const mesh = built.mesh;
    for (const t of mesh.tris) for (const p of t.v) if (p[1] < 0) p[1] = 0;
    const b = meshBounds(mesh);
    if (b.min[1] < -0.05) throw new Error(`${assetId}/${state}: geometry below ground (min y ${b.min[1]})`);
    const name = `${assetId}_${state}`;
    const lod0 = path.join(outGodot, `${name}_lod0.glb`);
    const lod1 = path.join(outGodot, `${name}_lod1.glb`);
    const stats = writeColourGlb(lod0, name, [{ name, mesh }], { roughness: 0.8, generator: `aether pair c1-faith-a build_${assetId}` });
    fs.copyFileSync(lod0, path.join(outL1, `${name}_lod0.glb`));
    if (mesh.tris.length > cfg.budget) console.warn(`  WARNING ${name}: ${mesh.tris.length} tris over budget ${cfg.budget}`);
    let tris1 = null;
    if (nowLod) {
      setLod1(true); LOD.simple = true;
      const low = fn().mesh;
      setLod1(false); LOD.simple = false;
      for (const t of low.tris) for (const p of t.v) if (p[1] < 0) p[1] = 0;
      const raw1 = path.join(outL1, `${name}_lod1_raw.glb`);
      writeColourGlb(raw1, name, [{ name, mesh: low }], { roughness: 0.8, generator: `aether pair c1-faith-a build_${assetId} LOD1` });
      gltfpack(raw1, lod1, 1.0);
      fs.copyFileSync(lod1, path.join(outL1, `${name}_lod1.glb`));
      const j1 = readGlb(lod1).json;
      tris1 = j1.meshes.reduce((s, m) => s + m.primitives.reduce((q, pp) => q + j1.accessors[pp.indices].count / 3, 0), 0);
    }
    const rootName = `${cfg.rootPrefix}_${state.split('_').map((s) => s[0].toUpperCase() + s.slice(1)).join('')}`;
    const scene = tscnStr({ assetId, state, rootName, colliders: built.colliders, lodDistance: cfg.lodDistance });
    fs.writeFileSync(path.join(outGodot, `${name}.tscn`), scene);
    fs.copyFileSync(path.join(outGodot, `${name}.tscn`), path.join(outL1, `${name}.tscn`));
    meta.states[state] = {
      scene: `res://assets/models/pairs/c1-faith-a/${assetId}/${name}.tscn`,
      glb_lod0: `res://assets/models/pairs/c1-faith-a/${assetId}/${name}_lod0.glb`,
      glb_lod1: `res://assets/models/pairs/c1-faith-a/${assetId}/${name}_lod1.glb`,
      lod1_begin_distance_m: cfg.lodDistance,
      triangles_lod0: mesh.tris.length,
      triangles_lod1: tris1,
      budget: cfg.budget,
      bounds_min: b.min.map((v) => +v.toFixed(3)),
      bounds_max: b.max.map((v) => +v.toFixed(3)),
      size: b.size.map((v) => +v.toFixed(2)),
      height: +b.max[1].toFixed(2),
      colliders: built.colliders.map((c) => ({ type: 'box', center: c.center, size: c.size })),
    };
    report.push({ state, tris: mesh.tris.length, tris1, bounds: [b.min.map((v) => +v.toFixed(2)), b.max.map((v) => +v.toFixed(2))] });
    void stats;
  }
  const metaText = JSON.stringify(meta, null, 2) + '\n';
  fs.writeFileSync(path.join(outGodot, `${assetId}.json`), metaText);
  fs.writeFileSync(path.join(outL1, `${assetId}.json`), metaText);
  console.log(`${assetId} built (budget ${cfg.budget}):`);
  for (const r of report) console.log(`  ${r.state.padEnd(19)} tris ${String(r.tris).padStart(5)}  lod1 ${String(r.tris1 ?? '-').padStart(5)}  bounds ${JSON.stringify(r.bounds)}`);
}

/** Return the kit part's AABB in local space (for placement checks). */
export function kitBounds(name) {
  const t = kitTris(name);
  const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (const q of t) for (const p of q.p) for (let k = 0; k < 3; k += 1) { mn[k] = Math.min(mn[k], p[k]); mx[k] = Math.max(mx[k], p[k]); }
  return { min: mn, max: mx, tris: t.length };
}
