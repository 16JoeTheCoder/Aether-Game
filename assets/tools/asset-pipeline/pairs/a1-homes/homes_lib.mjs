// homes_lib.mjs — parametric house builder for Pair A (Homes) Wave 1, adapted from gate/build_house_01.mjs.
// Every house is a recipe SPEC (see recipes.mjs): one or more rectangular blocks, each with 2 m wall-panel
// bays per storey, a MegaKit roof + brick gables, a door, chimneys, clutter and optional extra hooks.
// Four swap-in-place states are generated from the same SPEC: under_construction, intact, damaged, destroyed.
//
// ── WHERE QWEN EDITS (shape + material steps only) ───────────────────────────────────────────
//   * palette values ............ recipes.mjs  PALETTES / each recipe's `palette`
//   * kit colour grade .......... kitColor() below (+ per-state scorch callbacks in buildDamaged/buildDestroyed)
//   * custom shape builders ..... addStone, buildPlinth, buildPostsAndBeams, buildRoofTrim, buildChimneyTop,
//                                 addGlassPane, addFlowerBox, addLantern, addBarrel, addBench, addWoodPile,
//                                 addPot, addRubblePile, addAtticShade, addFence
//   * per-house extras .......... `extras.intact / damaged / destroyed / under` in recipes.mjs
//   * state composition ......... buildIntact, buildDamaged, buildDestroyed, buildUnderConstruction
// ── DO NOT EDIT (DeepSeek math; colliders/metadata/budgets depend on it) ─────────────────────
//   writeColourGlb / gltfpack call, tscn(), metadata writer, wallColliders(), block geometry numbers.
import fs from 'node:fs';
import path from 'node:path';
import {
  HERE as GATE_HERE, LOD, writeColourGlb, gltfpack, meshBounds, addBox, addBeam, addBlob, addSpike, addCrystal, addTube, addMesh, ColourMesh,
  hex, mixc, scalec, clampc, hash3, rng, eulerBasis, vadd, vsub, vmul, vlen, vnorm, vcross, vdot, vlerp, DEG,
} from '../../gate/lib_gate.mjs';
import { addKit, kitTris } from '../../gate/lib_megakit.mjs';

// ── outputs (Pair A owns only these folders) ─────────────────────────────────────────────────
export const PAIR_TOOLS = path.resolve(GATE_HERE, '..', 'pairs', 'a1-homes');
export const ASSETS = path.resolve(GATE_HERE, '..', '..', '..');            // .../assets
export const WORKTREE = path.resolve(ASSETS, '..');
export const L1_ROOT = path.join(ASSETS, 'models', 'pairs', 'a1-homes');
export const GODOT_ROOT = path.join(WORKTREE, 'aether', 'assets', 'models', 'pairs', 'a1-homes');
export const LOD1_BEGIN_M = 45.0;
export const TRI_BUDGET = 15000;

// ── STYLE / PALETTE (linear RGB; overridden per recipe by setPalette) ────────────────────────
export const P = {
  timber: hex('#5e4128'), timberDark: hex('#3f2c1b'), timberLight: hex('#7c5c38'), timberGrey: hex('#665c4e'),
  char: hex('#221b17'), charMid: hex('#3a2c22'), soot: hex('#16130f'),
  cutWood: hex('#b8935c'), plankPale: hex('#96764c'),
  stone: [hex('#8d8679'), hex('#7b756a'), hex('#999184'), hex('#837c70'), hex('#6b665c')],
  stoneMoss: hex('#6a7558'), stoneDark: hex('#59544c'), mortar: hex('#46413b'), step: hex('#898276'),
  roofTile: hex('#8f4230'), roofTileDark: hex('#602b20'), roofGrade: hex('#6b3326'), moss: hex('#58653a'), mossLight: hex('#6d7a42'),
  iron: hex('#33353b'), ironLight: hex('#63666d'),
  glass: hex('#22344a'), glassGlow: hex('#f0b24a'),
  clay: hex('#a5673f'), clayLight: hex('#c28252'), clayDark: hex('#7a4a2c'),
  leaf: hex('#4f7a36'), leafLight: hex('#6e9a44'), leafDark: hex('#36592a'),
  flowerA: hex('#e0c44a'), flowerB: hex('#cc5f7c'), flowerC: hex('#ece4d2'),
  cloth: hex('#a8453a'), clothBlue: hex('#3f5e86'), straw: hex('#c2a05a'),
  ash: hex('#3c3835'), plasterDirty: hex('#c9bb9e'), plasterTint: hex('#c9bb9e'), brickTint: null,
};
const BASE_KEYS = Object.keys(P);
export function setPalette(overrides) {
  // reset to defaults so one recipe's palette never leaks into the next
  for (const k of Object.keys(P)) if (!BASE_KEYS.includes(k)) delete P[k];
  Object.assign(P, JSON.parse(JSON.stringify(BASE_DEFAULTS)));
  if (overrides) Object.assign(P, overrides);
}
// deep copy of the defaults captured once at module load
const BASE_DEFAULTS = JSON.parse(JSON.stringify(P));

// ── Wave 2 static-building hooks (do not affect the Wave 1 buildState path) ─────────────────
/** Set the shared palette / far-LOD flag / kit tint for a custom (Wave 2) builder. */
export function setEnv({ palette = null, lod1 = false, tint = null } = {}) {
  LOD1 = Boolean(lod1);
  LOD.simple = LOD1;
  SPEC = null;
  STATS = null;
  PROF = null;
  CUR = null;
  TINT = null;
  setPalette(palette);
  if (tint) TINT = tint;
}
/** Replace the kit colour-grade callback used by kit()/K() (Wave 2 builders). */
export function setTint(fn) { TINT = fn; }
/** Point the shared roof/trims context helpers (makeTint bleach, roofSurfaceY…) at one block. */
export function setBlockContext(block) { setBlock(block); }

// ── build context ────────────────────────────────────────────────────────────────────────────
export let LOD1 = false;
export let STATS = null;
export let SPEC = null;
export let CUR = null;          // block currently being built
let halfW = 2, halfD = 3, floorY = 0.35, STOREYS = 1, wallTop = 3.47, ridgeRise = 3.72, ridgeTop = 7.19, roofEaveX = 2.76, roofOverZ = 3.79, roofSlope = 1.49, curLevelBase = 0.35;
export let PROF = null;
const prof = (label, m) => { if (PROF) PROF.push([label, m.tris.length]); };
export const isLod1 = () => LOD1;
export const ctx = () => ({ halfW, halfD, floorY, wallTop, ridgeTop, ridgeRise, roofEaveX, roofOverZ, STOREYS });

const mark = (label) => { if (STATS) STATS.push([label, 0]); };
function statsMark(label) { if (STATS) STATS.push([label, CURRENT_TRIS()]); }
let _meshRef = null;
const CURRENT_TRIS = () => (_meshRef ? _meshRef.tris.length : 0);

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const pick = (arr, r) => arr[Math.min(arr.length - 1, Math.floor(r * arr.length))];
const vary = (c, rnd, amt = 0.12) => scalec(c, 1 - amt + rnd() * amt * 2);
const bayCentre = (half, i) => -half + 1 + 2 * i;
const doorCentre = (block, door) => bayCentre(block.halfW, door.bay);

function setBlock(block) {
  CUR = block;
  halfW = block.halfW; halfD = block.halfD; floorY = block.floorY ?? 0.35; STOREYS = block.levels.length;
  wallTop = floorY + STOREYS * 3.12;
  ridgeRise = block.roof.rise; roofEaveX = block.roof.eaveX; roofOverZ = block.roof.overZ;
  ridgeTop = wallTop + ridgeRise; roofSlope = (ridgeRise + 0.42) / roofEaveX;
}
/** Roof tile surface height (block-local) at |x|. */
export const roofSurfaceY = (x) => ridgeTop - roofSlope * Math.abs(x);

// ── small shape helpers ──────────────────────────────────────────────────────────────────────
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
function addDiamond(mesh, c, r, col) {
  if (LOD1) return;
  const [x, y, z] = c;
  const pts = [[x + r, y, z], [x - r, y, z], [x, y + r * 1.2, z], [x, y - r * 1.2, z], [x, y, z + r], [x, y, z - r]];
  const faces = [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [4, 3, 0], [1, 3, 4], [5, 3, 1], [0, 3, 5]];
  for (const [a, b, cc] of faces) mesh.tri(pts[a], pts[b], pts[cc], col);
}

// ── kit part placement with far-LOD stand-ins ────────────────────────────────────────────────
const KIT_LOD = {
  Door_4_Round: (m, pl, ex) => { if ((pl.rotY ?? 0) === 0) addBox(m, { center: [(pl.x ?? 0) + 0.555, (pl.y ?? 0) + 1.10, (pl.z ?? 0) + 0.03], size: [1.08, 2.12, 0.08], bevel: 0, color: ex.doorCol ?? P.timberDark }); },
  Door_8_Round: (m, pl, ex) => { if ((pl.rotY ?? 0) === 0) addBox(m, { center: [(pl.x ?? 0) + 0.52, (pl.y ?? 0) + 1.10, (pl.z ?? 0) + 0.03], size: [1.12, 2.12, 0.08], bevel: 0, color: ex.doorCol ?? P.timberDark }); },
  Door_1_Round: (m, pl, ex) => { if ((pl.rotY ?? 0) === 0) addBox(m, { center: [(pl.x ?? 0) + 0.53, (pl.y ?? 0) + 1.08, (pl.z ?? 0) + 0.02], size: [1.0, 2.1, 0.06], bevel: 0, color: ex.doorCol ?? P.timberDark }); },
  DoorFrame_Round_WoodDark: () => {}, DoorFrame_Flat_WoodDark: () => {},
  Window_Wide_Round1: (m, pl) => { const r = (pl.rotY ?? 0) ? -0.02 : 0.02; addGlassPane(m, { x: pl.x ?? 0, y: (pl.y ?? 0) + 1.84, z: (pl.z ?? 0) + r, w: 0.92, h: 1.05, rotY: pl.rotY ?? 0, cols: 1, rows: 1, lodFriendly: true }); },
  Window_Thin_Round1: (m, pl) => { const r = (pl.rotY ?? 0) ? -0.02 : 0.02; addGlassPane(m, { x: pl.x ?? 0, y: (pl.y ?? 0) + 1.84, z: (pl.z ?? 0) + r, w: 0.48, h: 0.95, rotY: pl.rotY ?? 0, cols: 1, rows: 1, lodFriendly: true }); },
  Prop_Chimney: (m, pl) => addBox(m, { center: [pl.x ?? 0, (pl.y ?? 0) + 1.58, pl.z ?? 0], size: [0.92, 3.16, 0.92], bevel: 0, color: mixc(P.stone[1], P.roofTile, 0.3) }),
  Prop_Chimney2: (m, pl) => addBox(m, { center: [pl.x ?? 0, (pl.y ?? 0) + 1.5, pl.z ?? 0], size: [0.92, 3.0, 0.92], bevel: 0, color: mixc(P.stone[1], P.roofTile, 0.3) }),
  Prop_Crate: (m, pl) => addBox(m, { center: [pl.x ?? 0, (pl.y ?? 0) + 0.48, pl.z ?? 0], size: [0.98, 0.96, 0.98], bevel: 0, color: P.timber, basis: eulerBasis([0, pl.rotY ?? 0, 0]) }),
  Roof_Dormer_RoundTile: (m, pl) => addBox(m, { center: [(pl.x ?? 0) + 0.9, (pl.y ?? 0) + 1.15, (pl.z ?? 0)], size: [1.7, 2.3, 2.1], bevel: 0, color: P.timberDark, basis: eulerBasis([0, pl.rotY ?? 0, 0]) }),
  Window_Roof_Wide: () => {}, Window_Roof_Thin: () => {},
};
const SKIP_LOD_PREFIX = ['WindowShutters_'];

let TINT = null;
/** Place a kit part (local block coordinates) with far-LOD substitution. */
export function kit(mesh, name, place = {}, extra = {}) {
  if (LOD1) {
    if (SKIP_LOD_PREFIX.some((p) => name.startsWith(p))) return 0;
    if (KIT_LOD[name]) { KIT_LOD[name](mesh, place, extra); return 1; }
  }
  const { filter, ...rest } = extra;
  return addKit(mesh, name, place, { colorFn: TINT, filter, ...rest });
}
const K = kit;

// ── kit colour grading: palette-driven roof/plaster/wood grade + AO + eave shadow + noise ────
// desaturate toward luminance (kills the pack's hot orange / pink chroma)
const desat = (c, k) => { const l = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]; return mixc(c, [l, l, l], k); };
// painterly 3-tone mottle: base + dark crevice patches + worn light edges (multi-octave hash)
const mottle = (c, cDark, cLight, x, y, z, amt = 1) => {
  const d = hash3(x * 3.1 + 11, y * 3.7, z * 3.1);      // broad crevice patches
  const l = hash3(x * 7.3 + 5, y * 6.1 + 2, z * 7.3);   // fine worn-edge flecks
  let out = mixc(c, cDark, clamp01((0.42 - d) * 2.2) * 0.5 * amt);
  out = mixc(out, cLight, clamp01((l - 0.72) * 2.6) * 0.4 * amt);
  return out;
};
export function makeTint(scorch = null) {
  return (col, mat, c) => {
    let out = col;
    if (mat === 'MI_RoundTiles') {
      // kill green moss / teal / yellow sun-streaks in the pack tile texture (grade them into the weathered roof, never green)
      const green = out[1] > out[0] * 0.78 && out[1] > out[2] * 1.08;
      const teal = out[2] > out[0] * 1.02 && out[1] > out[0] * 0.78;
      const yellow = out[0] > out[2] * 1.8 && out[1] > out[2] * 1.5 && out[1] > out[0] * 0.62;
      if (green || teal) out = mixc(P.roofGrade, P.roofTileDark, 0.62);
      else if (yellow) out = mixc(P.roofTile, P.roofGrade, 0.55);
      else {
        // weathered red-brown: desaturate the hot orange, pull to palette, DEEPEN so the warm
        // studio key reads it as dark weathered brown rather than light salmon
        out = desat(out, 0.8);
        out = mixc(out, P.roofTile, 0.68);
        out = mixc(out, P.roofGrade, 0.48);
        out = scalec(out, 0.55);
      }
      // 3-tone painterly tile variation + ridge sun-bleach / eave grime
      out = mottle(out, P.roofTileDark, mixc(P.roofTile, hex('#8a7458'), 0.4), c[0] * 1.6, c[1] * 1.6, c[2] * 1.6, 0.6);
      const bleach = smooth(ridgeTop - 1.4, ridgeTop, c[1]);
      out = mixc(out, mixc(P.roofGrade, hex('#8f7c60'), 0.3), bleach * 0.12);
      const n = hash3(c[0] * 1.7, c[1] * 1.7, c[2] * 1.7);
      out = scalec(out, 0.9 + n * 0.2);
    } else if (mat === 'MI_Plaster') {
      out = mixc(out, P.plasterDirty, 0.26);
      out = mixc(out, P.plasterTint, 0.34);
      out = desat(out, 0.12);
      // layered limewash: dark damp crevices + worn pale highlights
      out = mottle(out, mixc(P.plasterDirty, P.char, 0.3), mixc(P.plasterTint, hex('#efe6d2'), 0.5), c[0] * 1.4 + 4, c[1] * 1.4, c[2] * 1.4, 1);
      const n = hash3(c[0] * 1.3 + 4, c[1] * 1.3, c[2] * 1.3);
      out = scalec(out, 0.88 + n * 0.18);
    } else if (mat === 'MI_WindowGlass') {
      out = P.glass;
    } else if (mat === 'MI_WoodTrim' || mat === 'MI_WoodTrim_Wear') {
      out = mixc(scalec(out, mat === 'MI_WoodTrim' ? 0.84 : 0.8), P.timber, 0.34);
      out = desat(out, 0.14);
      // grain: dark seams + silvered worn edges
      out = mottle(out, P.timberDark, mixc(P.timberLight, P.timberGrey, 0.5), c[0] * 2.2, c[1] * 0.7, c[2] * 2.2, 0.9);
    } else if (mat === 'MI_UnevenBrick' || mat === 'MI_Brick') {
      out = scalec(out, 0.9);
      if (P.brickTint) out = mixc(out, P.brickTint, 0.26);
      out = desat(out, 0.1);
      out = mottle(out, mixc(P.brickTint || P.stoneDark, P.char, 0.35), mixc(P.stone[2], hex('#cfc6b6'), 0.4), c[0] * 2.6, c[1] * 2.6, c[2] * 2.6, 0.9);
    } else if (mat === 'MI_RedBrick') {
      out = scalec(out, 0.86);
      if (P.brickTint) out = mixc(out, P.brickTint, 0.24);
      out = desat(out, 0.12);
      out = mottle(out, mixc(P.brickTint || P.stoneDark, P.char, 0.35), mixc(P.stone[2], hex('#cfc6b6'), 0.4), c[0] * 2.6, c[1] * 2.6, c[2] * 2.6, 0.9);
    }
    // ground-contact AO + eave shadow
    const ao = 0.72 + 0.28 * smooth(0.0, 1.2, c[1]);
    const eave = 1.0 - 0.12 * smooth(wallTop - 1.1, wallTop + 0.2, c[1]) * (1 - smooth(wallTop + 0.6, wallTop + 1.2, c[1]));
    out = scalec(out, ao * eave * (0.94 + 0.1 * hash3(c[0] * 2.1, c[1] * 2.3, c[2] * 2.7)));
    if (scorch) out = scorch(out, mat, c);
    return clampc(out);
  };
}
export function scorchAt(point, radius, strength = 1) {
  return (col, _mat, c) => {
    if (!point) return col;
    const d = vlen(vsub(c, point));
    const k = (1 - smooth(radius * 0.25, radius, d)) * strength;
    if (k <= 0) return col;
    return mixc(col, mixc(P.char, P.soot, hash3(c[0] * 5, c[1] * 5, c[2] * 5)), k * 0.92);
  };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// CUSTOM GEOMETRY (real geometry: bevelled blocks, beams, blobs)
// ═════════════════════════════════════════════════════════════════════════════════════════════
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
  addBox(mesh, { center, size, bevel, color: c, edgeColor: scalec(c, 1.16), basis: eulerBasis([tiltX, rotY, tiltZ]) });
}

/**
 * Foundation: stone courses around the current block's footprint with a dark mortar core.
 * `skip(side, along, course)` omits bays (door, breaches); `gapMask` same but used by destroyed.
 */
export function buildPlinth(mesh, rnd, { courses = 2, skip = null, darken = 0, gapMask = null, stoneMin = 0.52, stoneMax = 0.94, protrude = 0.035, depth = 0.25, charred = 0 } = {}) {
  const skipSides = CUR?.noPlinthSides ?? [];
  const sides = [
    { name: 'front', axis: 'x', len: 2 * halfW, fixed: halfD, out: 1 },
    { name: 'back', axis: 'x', len: 2 * halfW, fixed: -halfD, out: -1 },
    { name: 'right', axis: 'z', len: 2 * halfD, fixed: halfW, out: 1 },
    { name: 'left', axis: 'z', len: 2 * halfD, fixed: -halfW, out: -1 },
  ].filter((s) => !skipSides.includes(s.name));
  let count = 0;
  const h = 0.35 / courses;
  const dark = (c) => mixc(c, mixc(P.char, P.charMid, 0.3), clamp01(charred) * 0.85);
  for (const s of sides) {
    const half = s.len / 2;
    const a0 = s.axis === 'x' ? -half - 0.16 : -half + 0.30;
    const a1 = s.axis === 'x' ? half + 0.16 : half - 0.30;
    if (!skip?.core) {
      const cLen = a1 - a0, cH = h * courses;
      const core = s.axis === 'x' ? { center: [0, cH / 2, s.fixed + s.out * -0.01], size: [cLen, cH, 0.12] } : { center: [s.fixed + s.out * -0.01, cH / 2, 0], size: [0.12, cH, cLen] };
      if (!gapMask || !gapMask(s.name, 0, -1)) addBox(mesh, { ...core, bevel: 0, color: dark(scalec(P.mortar, 1 - darken * 0.4)) });
    }
    for (let course = 0; course < courses; course += 1) {
      const y = h * (course + 0.5);
      let pos = a0;
      while (pos < a1 - 0.02) {
        let w = stoneMin + rnd() * (stoneMax - stoneMin);
        if (a1 - (pos + w) < stoneMin * 0.7) w = a1 - pos;
        const centreAlong = pos + w / 2;
        pos += w + 0.012;
        if (skip && skip(s.name, centreAlong, course)) continue;
        if (gapMask && gapMask(s.name, centreAlong, course)) continue;
        const d = depth * (0.9 + rnd() * 0.2);
        const outOff = protrude + rnd() * 0.035;
        const size = s.axis === 'x' ? [w, h * (0.92 + rnd() * 0.1), d] : [d, h * (0.92 + rnd() * 0.1), w];
        const off = s.fixed + s.out * (0.02 + outOff);
        const center = s.axis === 'x' ? [centreAlong, y + (rnd() - 0.5) * 0.012, off] : [off, y + (rnd() - 0.5) * 0.012, centreAlong];
        const localDark = darken + (gapMask ? gapMask(s.name, centreAlong, course + 10) || 0 : 0);
        addStone(mesh, rnd, { center, size, rotY: (rnd() - 0.5) * 2.2, darken: Math.min(1, localDark), tiltX: (rnd() - 0.5) * 1.4 });
        count += 1;
      }
    }
  }
  return count;
}

/** Four corner posts on stone pads + belt beams at every storey top (+ mid belt) + diagonal braces. */
export function buildPostsAndBeams(mesh, rnd, { y0 = floorY, top = wallTop, posts = true, pads = true, beamSides = ['front', 'back', 'right', 'left'], braces = true, charred = 0, postTilt = {}, midBand = false, postSize = 0.30, onlyTop = false, skipCorners = [] } = {}) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    if (skipCorners.includes(`${sx},${sz}`)) continue;
    const x = sx * halfW, z = sz * halfD;
    if (pads) {
      const c = vary(P.stoneDark, rnd, 0.08);
      addBox(mesh, { center: [x, 0.20, z], size: [postSize + 0.18, 0.40, postSize + 0.18], bevel: 0, color: mixc(c, P.stone[0], 0.5), edgeColor: scalec(P.stone[2], 0.95) });
    }
    if (posts && !onlyTop) {
      const tilt = postTilt[`${sx},${sz}`] || [0, 0];
      const c = charred > 0 ? mixc(P.timber, P.char, clamp01(charred)) : vary(P.timber, rnd, 0.06);
      const h = top + 0.12 - y0;
      addBox(mesh, { center: [x, y0 + h / 2, z], size: [postSize, h, postSize], bevel: 0.03, color: c, edgeColor: scalec(c, 1.22), basis: eulerBasis([tilt[0], 0, tilt[1]]) });
    }
  }
  const bc = charred > 0 ? mixc(P.timberDark, P.char, clamp01(charred * 0.8)) : P.timberDark;
  const beamsAt = (beamY, grow = 0.15) => {
    const g = grow;
    if (beamSides.includes('front')) addBeam(mesh, { from: [-halfW - 0.16, beamY, halfD + 0.06], to: [halfW + 0.16, beamY, halfD + 0.06], width: 0.15, height: 0.20, bevel: 0.022, color: vary(bc, rnd, 0.05) });
    if (beamSides.includes('back')) addBeam(mesh, { from: [-halfW - 0.16, beamY, -halfD - 0.06], to: [halfW + 0.16, beamY, -halfD - 0.06], width: 0.15, height: 0.20, bevel: 0.022, color: vary(bc, rnd, 0.05) });
    if (beamSides.includes('right')) addBeam(mesh, { from: [halfW + 0.06, beamY, -halfD - 0.16], to: [halfW + 0.06, beamY, halfD + 0.16], width: 0.15, height: 0.20, bevel: 0.022, color: vary(bc, rnd, 0.05) });
    if (beamSides.includes('left')) addBeam(mesh, { from: [-halfW - 0.06, beamY, -halfD - 0.16], to: [-halfW - 0.06, beamY, halfD + 0.16], width: 0.15, height: 0.20, bevel: 0.022, color: vary(bc, rnd, 0.05) });
    void g;
  };
  beamsAt(top - 0.09);
  if (midBand && STOREYS > 1) { beamsAt(floorY + 3.12 - 0.03, 0.12); if (!LOD1) beamsAt(floorY + 3.12 + 0.12, 0.10); }
  if (braces && !LOD1) {
    const braceC = charred > 0 ? mixc(P.timberDark, P.char, clamp01(charred)) : P.timberDark;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      if (skipCorners.includes(`${sx},${sz}`)) continue;
      const px = sx * halfW, pz = sz * halfD;
      addBeam(mesh, { from: [px - sx * 0.16, top - 0.20, pz + sz * 0.16], to: [px - sx * 0.92, top - 0.74, pz + sz * 0.125], width: 0.11, height: 0.11, bevel: 0, color: vary(braceC, rnd, 0.05), up: [0, 0, 1] });
      addBeam(mesh, { from: [px + sx * 0.16, top - 0.20, pz - sz * 0.16], to: [px + sx * 0.125, top - 0.74, pz - sz * 0.92], width: 0.11, height: 0.11, bevel: 0, color: vary(braceC, rnd, 0.05), up: [1, 0, 0] });
    }
  }
}

/** Roof trim: bargeboards on both gables, ridge cap, gable finials, moss cushions (scaled to the block). */
export function buildRoofTrim(mesh, rnd, { barge = true, ridge = true, finial = true, moss = true, burnZ = null, mossDensity = 1, finialSize = 1 } = {}) {
  const yPeak = ridgeTop - 0.10;
  const xEave = roofEaveX - 0.08, yEave = wallTop - 0.16;
  const large = roofOverZ > 2.7;
  for (const sz of [-1, 1]) {
    const gz = sz * (halfD + (roofOverZ - halfD) - 0.05);
    if (barge) for (const sx of [-1, 1]) {
      const from = [0, yPeak, gz], to = [sx * xEave, yEave, gz];
      let col = vary(P.timberDark, rnd, 0.05);
      if (burnZ !== null) { const mid = vlerp(from, to, 0.5); const d = Math.abs(mid[2] - burnZ); col = mixc(col, P.char, clamp01(1 - d / 1.6)); }
      addBeam(mesh, { from, to, width: 0.10, height: 0.22, bevel: large ? 0 : 0.02, color: col, up: [0, 0, 1] });
    }
    if (finial) {
      const fz = gz + sz * 0.02;
      const c = mixc(P.timberDark, P.char, burnZ !== null && Math.abs(fz - burnZ) < 1.8 ? 0.6 : 0);
      addBox(mesh, { center: [0, yPeak + 0.18, fz], size: [0.16, 0.42 * finialSize, 0.14], bevel: large ? 0 : 0.03, color: c });
      addSpike(mesh, { at: [0, yPeak + 0.38 * finialSize, fz], dir: [0, 1, 0], len: 0.42 * finialSize, r: 0.085 * finialSize, sides: 6, color: c, tipColor: scalec(c, 1.25) });
      if (!LOD1 && !large) addBox(mesh, { center: [0, yPeak + 0.24, fz], size: [0.24, 0.07, 0.20], bevel: 0.02, color: scalec(c, 1.15) });
    }
  }
  const ridgeLen = 2 * roofOverZ - 0.34;
  if (ridge && LOD1) {
    addBox(mesh, { center: [0, ridgeTop - 0.04, 0], size: [0.34, 0.16, ridgeLen], bevel: 0, color: P.roofTileDark });
  } else if (ridge) {
    const n = Math.max(5, Math.round(ridgeLen / 0.92));
    const capBevel = large ? 0 : 0.045;
    for (let i = 0; i < n; i += 1) {
      const z = -(ridgeLen / 2) + (i + 0.5) * (ridgeLen / n);
      if (burnZ !== null && Math.abs(z - burnZ) < 1.15) continue;
      const c = vary(i % 2 ? P.roofTileDark : mixc(P.roofGrade, P.roofTileDark, 0.35), rnd, 0.08);
      addBox(mesh, { center: [0, ridgeTop - 0.04, z], size: [0.34, 0.17, ridgeLen / n + 0.04], bevel: capBevel, color: c, edgeColor: scalec(c, 1.2), basis: eulerBasis([0, 0, large ? 0 : (rnd() - 0.5) * 1.5]) });
    }
  }
  if (moss && !LOD1) {
    const k = mossDensity;
    const patches = [[-1.55 * k, 1.5 * k, 0.34], [-1.1 * k, -2.0 * k, 0.22], [1.5 * k, 0.6 * k, 0.30], [-1.8 * k, -0.6 * k, 0.25], [1.25 * k, -2.2 * k, 0.24], [1.85 * k, 2.3 * k, 0.2]];
    for (const [x, z, r] of patches) {
      if (Math.abs(x) > roofEaveX - 0.7 || Math.abs(z) > roofOverZ - 0.6) continue;
      if (burnZ !== null && Math.abs(z - burnZ) < 1.6 && x > 0.2) continue;
      const y = roofSurfaceY(x) + 0.045;
      const c = vary(rnd() < 0.5 ? P.moss : P.mossLight, rnd, 0.1);
      addBlob(mesh, { center: [x, y, z], radii: [r, 0.032, r * (0.7 + rnd() * 0.4)], seg: large ? 6 : 8, rings: large ? 2 : 3, color: c, colorFn: (p) => {
        const h = clamp01((p[1] - y) / 0.06 + 0.5);
        const base = mixc(mixc(P.moss, P.roofTileDark, 0.55), c, 0.28 + h * 0.55);
        const fleck = hash3(p[0] * 9.1, p[1] * 9.3, p[2] * 9.7);
        return scalec(mixc(base, P.mossLight, clamp01((fleck - 0.66) * 2.4) * 0.3), 0.74 + 0.3 * h);
      }, rot: [0, rnd() * 90, (x < 0 ? 1 : -1) * 56] });
    }
  }
}

/** Chimney cap (our bevelled stone cap + two clay pots with soot gradient) or broken ruin stump. */
/** Snapped chimney: a low stack of sooted blocks standing on the ground (same shape in LOD0 and LOD1). */
function addChimneyStump(mesh, rnd, x, z, { h = 2.1, w = 0.9 } = {}) {
  const courses = 6, ch = h / courses;
  for (let i = 0; i < courses; i += 1) {
    const s = i === courses - 1 ? w * 0.45 : i === courses - 2 ? w * 0.7 : w;
    const off = (w - s) / 2;
    addStone(mesh, rnd, { center: [x - off, ch * (i + 0.5), z - off * 0.6], size: [s, ch * 1.04, s], color: mixc(vary(P.stone[1], rnd, 0.08), P.char, 0.3 + 0.07 * i), rotY: (rnd() - 0.5) * 7 });
  }
}

export function buildChimneyTop(mesh, rnd, x, yTop, z, { ruined = false, charred = 0 } = {}) {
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
    for (let i = 0; i < 4; i += 1) addStone(mesh, rnd, { center: [x + (rnd() - 0.5) * 0.7, yTop + 0.06 + rnd() * 0.12, z + (rnd() - 0.5) * 0.7], size: [0.34 + rnd() * 0.2, 0.16, 0.3 + rnd() * 0.16], rotY: rnd() * 80, darken: 0.55 + rnd() * 0.4 });
  }
}

/** Window glass quad + timber mullions, optional glow. rotY rotates about Y (0 = facing +Z). */
export function addGlassPane(mesh, { x = 0, y = 0, z = 0, w = 0.8, h = 1.0, rotY = 0, mullions = true, glow = false, cols = 2, rows = 2, lodFriendly = false }) {
  const basis = eulerBasis([0, rotY, 0]);
  const at = (lx, ly, lz = 0) => vadd([x, y, z], vadd(vmul(basis[0], lx), vadd(vmul(basis[1], ly), vmul(basis[2], lz))));
  const gcol = glow ? P.glassGlow : P.glass;
  const a = at(-w / 2, -h / 2), b = at(w / 2, -h / 2), c = at(w / 2, h / 2), d = at(-w / 2, h / 2);
  const g1 = mixc(gcol, P.glass, 0.45), g2 = glow ? scalec(P.glassGlow, 1.05) : mixc(gcol, hex('#4a6a88'), 0.4);
  mesh.quad(a, b, c, d, g1);
  mesh.tri(a, c, d, g2 !== g1 ? g1 : g2);
  mesh.quad(b, a, d, c, scalec(g1, 0.8));
  if (mullions && !(lodFriendly && LOD1)) {
    const mc = P.timberDark;
    for (let i = 1; i < cols; i += 1) addBeam(mesh, { from: at(-w / 2 + (w * i) / cols, -h / 2, 0.025), to: at(-w / 2 + (w * i) / cols, h / 2, 0.025), width: 0.035, height: 0.05, bevel: 0, color: mc, up: basis[2] });
    for (let j = 1; j < rows; j += 1) addBeam(mesh, { from: at(-w / 2, -h / 2 + (h * j) / rows, 0.025), to: at(w / 2, -h / 2 + (h * j) / rows, 0.025), width: 0.05, height: 0.035, bevel: 0, color: mc, up: basis[2] });
  }
}

/** Flower box with foliage + flowers; `side` = 'front' (+Z, z = wall plane) or 'right' (+X, x = wall plane) or 'left'. */
export function addFlowerBox(mesh, rnd, { x = 0, y = 0, z = 0, side = 'front', w = 1.22, full = true }) {
  const b = eulerBasis([0, side === 'front' ? 0 : side === 'right' ? 90 : -90, 0]);
  const at = (lx, ly, lz) => [x + b[0][0] * lx + b[2][0] * lz, y + ly, z + b[0][2] * lx + b[2][2] * lz];
  addBox(mesh, { center: at(0, 0, 0.24), size: [w, 0.22, 0.26], bevel: 0.028, color: vary(P.timber, rnd, 0.05), basis: b });
  addBox(mesh, { center: at(0, 0.105, 0.24), size: [w - 0.1, 0.04, 0.20], bevel: 0.01, color: hex('#3a2c1e'), basis: b });
  if (LOD1 || !full) return;
  for (const sx of [-0.45 * (w / 1.22), 0.45 * (w / 1.22)]) addBeam(mesh, { from: at(sx, -0.04, 0.02), to: at(sx, -0.30, 0.20), width: 0.06, height: 0.06, bevel: 0.012, color: P.timberDark });
  const n = w > 1 ? 4 : 3;
  for (let i = 0; i < n; i += 1) {
    const fx = (i - (n - 1) / 2) * (w * 0.26);
    const c = vary(i % 2 ? P.leaf : P.leafLight, rnd, 0.12);
    addBlob(mesh, { center: at(fx, 0.20 + rnd() * 0.05, 0.25 + (rnd() - 0.5) * 0.08), radii: [0.13 + rnd() * 0.03, 0.12 + rnd() * 0.04, 0.12], seg: 6, rings: 3, color: c, colorFn: (p, nn) => scalec(c, 0.8 + 0.35 * clamp01(nn[1] * 0.5 + 0.5)) });
  }
  const nf = w > 1 ? 7 : 5;
  for (let i = 0; i < nf; i += 1) {
    const fx = (i - (nf - 1) / 2) * (w * 0.13) + (rnd() - 0.5) * 0.04;
    addDiamond(mesh, at(fx, 0.33 + rnd() * 0.07, 0.27 + (rnd() - 0.5) * 0.1), 0.035 + rnd() * 0.012, pick([P.flowerA, P.flowerB, P.flowerC, P.flowerA], rnd()));
  }
}

export function addLantern(mesh, x, y, z, side = 'front') {
  if (LOD1) return;
  const b = eulerBasis([0, side === 'front' ? 0 : side === 'right' ? 90 : -90, 0]);
  const at = (lx, ly, lz) => [x + b[0][0] * lx + b[2][0] * lz, y + ly, z + b[0][2] * lx + b[2][2] * lz];
  const L = (lx, ly, lz, size, color, bevel = 0.014, edge = null, basis = null) => addBox(mesh, { center: at(lx, ly, lz), size, bevel, color, edgeColor: edge, basis: basis ?? b });
  addBeam(mesh, { from: at(0, 0.26, 0), to: at(0, 0.26, 0.34), width: 0.045, height: 0.045, bevel: 0.01, color: P.iron, up: b[1] });
  addBeam(mesh, { from: at(0, 0.06, 0.30), to: at(0, 0.26, 0.30), width: 0.03, height: 0.03, bevel: 0.008, color: P.iron, up: b[1] });
  L(0, -0.05, 0.30, [0.13, 0.22, 0.13], P.glassGlow, 0.015, hex('#ffd98a'));
  L(0, 0.085, 0.30, [0.19, 0.045, 0.19], P.iron);
  L(0, -0.185, 0.30, [0.17, 0.04, 0.17], P.iron, 0.012);
  addSpike(mesh, { at: at(0, 0.10, 0.30), dir: [0, 1, 0], len: 0.10, r: 0.11, sides: 4, color: P.iron, phase: Math.PI / 4 });
  L(0, -0.05, 0.30, [0.155, 0.05, 0.155], P.ironLight, 0.008);
}

export function addBarrel(mesh, rnd, x, z, { r = 0.30, h = 0.74, rot = 0, y = 0 } = {}) {
  const sides = LOD1 ? 6 : 12;
  const stave = [0.86, 1.0, 1.06, 1.0, 0.88];
  const ys = [0, 0.16, 0.37, 0.58, 0.74].map((v) => v * (h / 0.74));
  const base = vary(P.timber, rnd, 0.06);
  addLathe(mesh, {
    x, y, z, sides, phase: rot,
    profile: stave.map((k, i) => [r * k, ys[i]]),
    colFn: (band, i) => (band < 0 ? scalec(base, 0.5) : band === 4 ? vary(base, rnd, 0.08) : vary(i % 2 ? base : scalec(base, 0.88), rnd, 0.7)),
  });
  if (!LOD1) for (const [hy, hr] of [[0.17, r * 1.01], [0.56, r * 1.03]]) addLathe(mesh, { x, y: y + hy * (h / 0.74), z, sides, phase: rot, profile: [[hr + 0.012, 0], [hr + 0.012, 0.045]], colFn: (b2, i) => (i % 2 ? P.iron : P.ironLight), capTop: false, capBottom: false });
  addLathe(mesh, { x, y: y + 0.72 * (h / 0.74), z, sides: LOD1 ? 6 : 12, phase: rot, profile: [[r * 0.86, 0.0], [r * 0.86, 0.025]], colFn: () => scalec(P.timberLight, 0.9), capTop: true, capBottom: false });
}

export function addBench(mesh, rnd, x, z, rotY = 0) {
  const b = eulerBasis([0, rotY, 0]);
  const at = (lx, ly, lz) => [x + b[0][0] * lx + b[2][0] * lz, ly, z + b[0][2] * lx + b[2][2] * lz];
  const tc = vary(P.timber, rnd, 0.06);
  addBox(mesh, { center: at(0, 0.46, 0), size: [0.44, 0.075, 1.5], bevel: 0.02, color: tc, basis: b });
  addBox(mesh, { center: at(0.19, 0.80, 0), size: [0.07, 0.38, 1.5], bevel: 0.02, color: vary(tc, rnd, 0.05), basis: eulerBasis([0, rotY, -8]) });
  for (const lz of [-0.62, 0.62]) addBox(mesh, { center: at(0, 0.225, lz), size: [0.36, 0.45, 0.10], bevel: 0.022, color: P.timberDark, basis: b });
}

export function addWoodPile(mesh, rnd, x, z, { logs = 7, len = 0.62, r = 0.07, axis = 'z', y = 0 } = {}) {
  if (LOD1) logs = Math.ceil(logs * 0.5);
  const sides = LOD1 ? 4 : 6;
  let placed = 0;
  for (let row = 0; placed < logs; row += 1) {
    const n = Math.min(Math.max(1, logs - row - (logs > 6 ? 2 : 1) + 1), logs - placed);
    for (let i = 0; i < n; i += 1) {
      const off = (i - (n - 1) / 2) * (r * 2.04);
      const yy = y + r + row * r * 1.72;
      const p0 = axis === 'z' ? [x + off, yy, z - len / 2] : [x - len / 2, yy, z + off];
      const p1 = axis === 'z' ? [x + off, yy, z + len / 2] : [x + len / 2, yy, z + off];
      const bark = vary(P.timberDark, rnd, 0.1);
      addTube(mesh, { points: [p0, p1], radii: r * (0.9 + rnd() * 0.16), sides, color: bark, colorFn: (l, s) => (s % 2 ? bark : scalec(bark, 1.12)), cap: true, phase: rnd() });
      placed += 1;
    }
  }
}

export function addPot(mesh, rnd, x, z, s = 1, col = P.clay) {
  if (LOD1) return;
  const c = vary(col, rnd, 0.08);
  addLathe(mesh, { x, y: 0, z, sides: 8, profile: [[0.09 * s, 0], [0.14 * s, 0.1 * s], [0.17 * s, 0.22 * s], [0.14 * s, 0.28 * s], [0.11 * s, 0.29 * s], [0.10 * s, 0.24 * s]], colFn: (b, i) => (b < 0 ? scalec(c, 0.5) : i % 2 ? c : scalec(c, 0.88)) });
}

export function addRubblePile(mesh, rnd, { cx, cz, rx, rz, count, yMax = 0.9, big = 0.36, small = 0.12, darken = 0.3, tiles = 0, grade = null, ash = false }) {
  if (LOD1) { count = Math.ceil(count * 0.46); tiles = Math.ceil(tiles * 0.5); }
  const applyG = (c, p) => clampc(grade ? grade(c, p) : c);
  if (ash && !LOD1) {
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
    // graded grey stone (darker base; soot darkening feeds off `darken`, then optional grade())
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
    if (!LOD1 && i < count * 0.26) {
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
      center: [x, ty, z], size: [0.2 + rnd() * 0.09, 0.065, 0.24 + rnd() * 0.09], bevel: 0.026,
      color: applyG(c, [x, ty, z]), edgeColor: applyG(mixc(c, P.char, 0.42), [x, ty, z]),
      basis: eulerBasis([(rnd() - 0.5) * 34, rnd() * 180, (rnd() - 0.5) * 34]),
    });
  }
}

/**
 * Collapsed roof plane: a broken slab of tiled roof leaning down from a high-edge contact point `high`
 * (resting on a surviving wall stub / rubble) along horizontal direction (dx,dz), tile-side up with the
 * weathered roof grade, charred underside and jagged broken edges, plus a few charred rafters still
 * attached underneath. Slope is clamped to 20-45 deg from horizontal. Nothing vertical, nothing floating.
 */
export function addCollapsedRoof(mesh, rnd, {
  high, dx, dz, len = 2.6, wid = 1.9, lowY = 0.20, grade = null, rows = 4, cols = 3, rafters = 3, jag = 0.34,
}) {
  const hl = Math.hypot(dx, dz) || 1;
  const d = [dx / hl, dz / hl];
  const w = [-d[1], d[0]];
  const rise = Math.max(0.05, high[1] - lowY);
  const slope = Math.max(0.34, Math.min(0.76, Math.asin(Math.max(0, Math.min(0.99, rise / len))))); // 19.5..43.5 deg
  const cS = Math.cos(slope), sS = Math.sin(slope);
  const eX = [d[0] * cS, -sS, d[1] * cS];
  const eN = [d[0] * sS, cS, d[1] * sS];
  const eZ = [w[0], 0, w[1]];
  const at = (u, v, h) => [high[0] + eX[0] * u + eZ[0] * v + eN[0] * h, high[1] + eX[1] * u + eZ[1] * v + eN[1] * h, high[2] + eX[2] * u + eZ[2] * v + eN[2] * h];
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
  // ragged cell grid: tile-topped blocks, charred sides/underside, broken missing corners
  const uStep = len / rows, vStep = wid / cols;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const cu0 = r * uStep, cv0 = -wid / 2 + c * vStep;
      let u0 = cu0, u1 = cu0 + uStep, v0 = cv0, v1 = cv0 + vStep;
      const edgeU = cu0 < 1e-4 || r === rows - 1, edgeV = c === 0 || c === cols - 1;
      if (!edgeU && !edgeV && hash3(r * 5.3 + 1, c * 7.1 + 2, 9.2) < 0.1) continue; // occasional hole in the broken slab
      if (r === rows - 1 && hash3(c * 9.7 + 3, 4.4, 1.9) < 0.22 && cols > 1) continue; // ragged low edge
      if (r === 0 && hash3(c * 6.1 + 7, 2.8, 5.4) < 0.14 && cols > 1) continue; // ragged high edge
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
        bevel: LOD1 ? 0 : 0.022, basis: [eX, eN, eZ],
        color: ({ axis, s }) => (axis === 1 && s > 0 ? topC : sideC),
        edgeColor: (base, mode) => mixc(base, P.char, mode === 'corner' ? 0.55 : 0.4),
      });
    }
  }
  // charred rafters still attached under the slab (protruding broken ends at the low edge)
  if (rafters > 0) {
    for (let k = 0; k < rafters; k += 1) {
      const v = wid * (-0.34 + (0.68 * k) / Math.max(1, rafters - 1)) + (hash3(k * 3.1, len, wid) - 0.5) * 0.16;
      const uA = 0.08 + hash3(k * 4.7, 1.2, 3.3) * 0.12;
      const uB = len + 0.1 + hash3(k * 6.1, 2.4, 5.6) * 0.16;
      const hB = -(thickness * 0.5 + 0.06);
      const cA = shadeChar(0.2, v), cB = shadeChar(len, v);
      addBeam(mesh, {
        from: at(uA, v, hB), to: at(uB, v, hB), width: 0.085, height: 0.115, bevel: LOD1 ? 0 : 0.018,
        color: mixc(cA, cB, 0.5), up: eN,
      });
    }
    if (!LOD1 && rafters >= 2) {
      // cross purlin under the rafters
      const up = len * 0.44;
      addBeam(mesh, {
        from: at(up, -wid * 0.42, -(thickness * 0.5 + 0.14)), to: at(up, wid * 0.42, -(thickness * 0.5 + 0.14)),
        width: 0.085, height: 0.105, bevel: 0.016, color: shadeChar(up, 0), up: eN,
      });
    }
  }
  return { high: at(0, 0, 0), mid: at(len * 0.5, 0, 0), low: at(len, 0, 0), dir: d, eX, eN };
}

/** Dark interior ceiling board (hides the hollow shell when the roof is open / from a breach). */
export function addAtticShade(mesh, { x0 = -halfW, x1 = halfW, z0 = -halfD, z1 = halfD, y = wallTop + 0.05, col = hex('#2a211a'), ribs = 3 } = {}) {
  const c = col;
  mesh.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], c);
  mesh.quad([x0, y - 0.03, z0], [x1, y - 0.03, z0], [x1, y - 0.03, z1], [x0, y - 0.03, z1], scalec(c, 0.6));
  for (let i = 0; i < ribs; i += 1) {
    const z = z0 + (i + 0.5) * ((z1 - z0) / ribs);
    addBeam(mesh, { from: [x0, y - 0.02, z], to: [x1, y - 0.02, z], width: 0.14, height: 0.18, bevel: 0.02, color: scalec(hex('#3a2b20'), 0.9) });
  }
}

/** Wattle/plank fence run between two points (posts + 2 rails + pickets). */
export function addFence(mesh, rnd, from, to, { posts = true, pickets = true, picketH = 0.85 } = {}) {
  const len = Math.hypot(to[0] - from[0], to[2] - from[2]);
  const n = Math.max(1, Math.round(len / 1.9));
  for (let i = 0; i <= n; i += 1) {
    const t = i / n, x = from[0] + (to[0] - from[0]) * t, z = from[2] + (to[2] - from[2]) * t;
    if (posts) addBox(mesh, { center: [x, 0.55, z], size: [0.14, 1.1, 0.14], bevel: 0, color: vary(P.timber, rnd, 0.08) });
  }
  for (const y of [0.38, 0.82]) addBeam(mesh, { from: [from[0], y, from[2]], to: [to[0], y, to[2]], width: 0.07, height: 0.09, bevel: 0, color: vary(P.timberLight, rnd, 0.08) });
  if (pickets && !LOD1) {
    const m = Math.floor(len / 0.34);
    for (let i = 0; i < m; i += 1) {
      const t = (i + 0.5) / m, x = from[0] + (to[0] - from[0]) * t, z = from[2] + (to[2] - from[2]) * t;
      const dx = (to[0] - from[0]) / len, dz = (to[2] - from[2]) / len;
      addBox(mesh, { center: [x, picketH * 0.5 + 0.05, z], size: [0.09, picketH * (0.85 + rnd() * 0.3), 0.045], bevel: 0, color: vary(P.timberGrey, rnd, 0.1), basis: eulerBasis([(rnd() - 0.5) * 5, Math.atan2(dx, dz) * 180 / Math.PI, (rnd() - 0.5) * 6]) });
    }
  }
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// SHARED WALL / WINDOW / DOOR BUILDERS (block-local coordinates)
// ═════════════════════════════════════════════════════════════════════════════════════════════
const SIDES = ['front', 'back', 'right', 'left'];
function sidePlace(block, side, bay, levelBase, token) {
  const lvl = Math.round((levelBase - (block.floorY ?? 0.35)) / 3.12);
  void lvl;
  if (side === 'front') return { x: bayCentre(block.halfW, bay), y: levelBase, z: block.halfD, rotY: 0 };
  if (side === 'back') return { x: bayCentre(block.halfW, bay), y: levelBase, z: -block.halfD, rotY: 180 };
  if (side === 'right') return { x: block.halfW, y: levelBase, z: bayCentre(block.halfD, bay), rotY: 90 };
  return { x: -block.halfW, y: levelBase, z: bayCentre(block.halfD, bay), rotY: -90 };
  void token;
}

/** Emit every wall panel of the current block's current level arrays; returns list of placed bays. */
function placeWalls(mesh, block, { skipBay = null, filterFor = null, onlyLevel = null } = {}) {
  for (let lvl = 0; lvl < block.levels.length; lvl += 1) {
    if (onlyLevel !== null && lvl !== onlyLevel) continue;
    const base = (block.floorY ?? 0.35) + lvl * 3.12;
    const sides = block.levels[lvl];
    for (const side of SIDES) {
      const arr = sides[side];
      for (let bay = 0; bay < arr.length; bay += 1) {
        const token = arr[bay];
        if (!token || token === 'none') continue;
        if (skipBay && skipBay(side, bay, lvl)) continue;
        const pl = sidePlace(block, side, bay, base, token);
        const extra = {};
        if (filterFor) { const f = filterFor(side, bay, lvl); if (f) extra.filter = f; }
        K(mesh, `Wall_${token}`, pl, extra);
      }
    }
  }
}

/** Dressing for windows + doors on the current block (kit frames on front/back, custom glass on the sides). */
function dressOpenings(mesh, block, rnd, { skipBay = null, doorState = 'shut', lantern = true } = {}) {
  const d = SPEC.dressing || {};
  const kw = { front: true, back: true, sides: false, ...(d.kitWide || {}) };
  const kt = { front: true, back: false, sides: false, ...(d.kitThin || {}) };
  for (let lvl = 0; lvl < block.levels.length; lvl += 1) {
    const base = (block.floorY ?? 0.35) + lvl * 3.12;
    const sides = block.levels[lvl];
    for (const side of ['front', 'back', 'right', 'left']) {
      const arr = sides[side];
      for (let bay = 0; bay < arr.length; bay += 1) {
        const token = arr[bay];
        if (!token || token === 'none') continue;
        if (skipBay && skipBay(side, bay, lvl)) continue;
        const pl = sidePlace(block, side, bay, base, token);
        const wide = token.includes('Window_Wide_Round');
        const thin = token.includes('Window_Thin_Round');
        if (!wide && !thin) continue;
        const cat = side === 'front' || side === 'back' ? side : 'sides';
        const lvlOk = (v) => (Array.isArray(v) ? v.includes(lvl) : Boolean(v));
        const useKit = wide ? lvlOk(kw[cat]) : lvlOk(kt[cat]);
        if (useKit) {
          K(mesh, wide ? 'Window_Wide_Round1' : 'Window_Thin_Round1', { x: pl.x, y: base, z: pl.z, rotY: pl.rotY });
          if (side === 'front') K(mesh, wide ? 'WindowShutters_Wide_Round_Open' : 'WindowShutters_Thin_Round_Open', { x: pl.x, y: base, z: pl.z, rotY: 0 });
          else if (side === 'back') K(mesh, wide ? 'WindowShutters_Wide_Round_Closed' : 'WindowShutters_Thin_Round_Closed', { x: pl.x, y: base, z: pl.z, rotY: 180 });
        } else {
          // cheap custom glass + mullions + sill (side walls, and backs of big houses)
          let gx = block.halfW + 0.02, gz = pl.z, ry = 90;
          if (side === 'front') { gx = pl.x; gz = block.halfD + 0.02; ry = 0; }
          else if (side === 'back') { gx = pl.x; gz = -block.halfD - 0.02; ry = 180; }
          else if (side === 'left') { gx = -block.halfW - 0.02; ry = -90; }
          addGlassPane(mesh, { x: gx, y: base + (wide ? 1.84 : 1.86), z: gz, w: wide ? 0.92 : 0.48, h: wide ? 1.05 : 0.95, rotY: ry, cols: wide ? 2 : 1, rows: 2 });
          const soff = wide ? 0.12 : 0.10;
          if (side === 'front') addBox(mesh, { center: [pl.x, base + (wide ? 1.28 : 1.36), block.halfD + soff], size: [wide ? 1.18 : 0.78, 0.07, 0.2], bevel: 0, color: P.timberDark });
          else if (side === 'back') addBox(mesh, { center: [pl.x, base + (wide ? 1.28 : 1.36), -block.halfD - soff], size: [wide ? 1.18 : 0.78, 0.07, 0.2], bevel: 0, color: P.timberDark });
          else { const sx = side === 'right' ? 1 : -1; addBox(mesh, { center: [sx * (block.halfW + soff), base + (wide ? 1.28 : 1.36), pl.z], size: [0.2, 0.07, wide ? 1.18 : 0.78], bevel: 0, color: P.timberDark }); }
        }
        // heavy timber frame around non-kit front windows so they don't read as bare panes
        if (!useKit && !LOD1) {
          const w = wide ? 1.04 : 0.58, hTop = base + 2.34, y0b = base + 1.26;
          const fx = side === 'front' ? 0 : side === 'back' ? 0 : side === 'right' ? block.halfW + 0.05 : -block.halfW - 0.05;
          const fz = side === 'front' ? block.halfD + 0.05 : side === 'back' ? -block.halfD - 0.05 : 0;
          const alongX = side === 'front' || side === 'back';
          const c = alongX ? pl.x : pl.z;
          const mk = (ax, ay, sx, sy) => addBox(mesh, { center: alongX ? [ax, ay, fz] : [fx, ay, ax], size: alongX ? [sx, sy, 0.13] : [0.13, sy, sx], bevel: 0, color: P.timberDark });
          mk(c - w / 2, (y0b + hTop) / 2, 0.13, hTop - y0b);
          mk(c + w / 2, (y0b + hTop) / 2, 0.13, hTop - y0b);
          mk(c, hTop + 0.03, w + 0.16, 0.12);
          mk(c, y0b - 0.02, w + 0.16, 0.1); // bottom rail closes the frame (was open sill-only)
          // dark reveal backing just behind the glass reads as a recessed opening
          const rv = alongX ? [c, (y0b + hTop) / 2, fz - 0.09] : [fx - (side === 'right' ? 0.09 : -0.09), (y0b + hTop) / 2, c];
          addBox(mesh, { center: rv, size: alongX ? [w, hTop - y0b, 0.02] : [0.02, hTop - y0b, w], bevel: 0, color: scalec(P.timberDark, 0.5) });
        }
      }
    }
    // doors (front side only; every door faces +Z)
    if (lvl === 0) for (const door of block.doors || []) {
      if (skipBay && skipBay('front', door.bay, 0)) continue;
      const dx = bayCentre(block.halfW, door.bay);
      const z = block.halfD;
      const frame = door.frame === 'flat' ? 'DoorFrame_Flat_WoodDark' : 'DoorFrame_Round_WoodDark';
      K(mesh, frame, { x: dx, y: base, z });
      const leaf = door.type === 'double' ? 'Door_8_Round' : door.type === 'peasant' ? 'Door_1_Round' : 'Door_4_Round';
      if (doorState === 'shut') {
        const half = leaf === 'Door_8_Round' ? 0.525 : leaf === 'Door_1_Round' ? 0.51 : 0.555;
        K(mesh, leaf, { x: dx - half, y: base + 0.01, z: z + 0.01 });
      } else if (doorState === 'ajar') {
        const half = leaf === 'Door_8_Round' ? 0.525 : 0.555;
        const hingeX = dx - 0.56, pivotZ = z + 0.08, ang = -38 * DEG, c = Math.cos(ang), s = Math.sin(ang);
        const fn = (p) => { const lx = p[0] - 0.05, lz = p[2]; return [hingeX + lx * c + lz * s, base + 0.02 + p[1] - 0.04 * (lx / 1.1), pivotZ - lx * s + lz * c]; };
        const sub = new ColourMesh(); addKit(sub, leaf, {}, { colorFn: TINT });
        addMesh(mesh, sub, fn);
        void half;
      }
      if (door.steps !== false) {
        addBox(mesh, { center: [dx, 0.27, z + 0.05], size: [1.46, 0.17, 0.34], bevel: 0.03, color: vary(P.stone[2], rnd, 0.05) });
        addBox(mesh, { center: [dx, 0.175, z + 0.33], size: [1.62, 0.17, 0.30], bevel: 0.03, color: vary(P.step, rnd, 0.05) });
        addBox(mesh, { center: [dx, 0.085, z + 0.58], size: [1.86, 0.17, 0.30], bevel: 0.03, color: vary(P.stone[1], rnd, 0.05) });
      }
      if (lantern && door.lantern !== false) addLantern(mesh, dx + 0.74, base + 2.02, z, 'front');
    }
  }
}

/** Door-bay skip test for plinth / roof etc. */
function frontDoorSkip(block, side, along) {
  if (side !== 'front') return false;
  return (block.doors || []).some((d) => Math.abs(along - doorCentre(block, d)) < 0.62);
}

function forEachBlock(mesh, fn) {
  for (let bi = 0; bi < SPEC.blocks.length; bi += 1) {
    const block = SPEC.blocks[bi];
    setBlock(block);
    const ox = block.offset?.[0] ?? 0, oz = block.offset?.[1] ?? 0;
    if (ox || oz) {
      const sub = new ColourMesh();
      fn(sub, block, bi);
      addMesh(mesh, sub, (p) => [p[0] + ox, p[1], p[2] + oz]);
    } else fn(mesh, block, bi);
  }
  setBlock(SPEC.blocks[0]);
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// COLLIDERS (derived from block geometry)
// ═════════════════════════════════════════════════════════════════════════════════════════════
function segsAround(a0, a1, gaps) {
  // gaps: [{c, h}] -> sorted intervals of [a0,a1] outside gaps
  const gs = [...gaps].sort((p, q) => p.c - q.c);
  const out = []; let cur = a0;
  for (const g of gs) {
    const lo = g.c - g.h, hi = g.c + g.h;
    if (lo > cur + 0.05) out.push([cur, Math.min(lo, a1)]);
    cur = Math.max(cur, hi);
  }
  if (a1 > cur + 0.05) out.push([cur, a1]);
  return out.filter(([p, q]) => q - p > 0.2);
}
/** Wall colliders for a block in world coords. gaps: {side: [{c,h}] full-height gaps}; lowGaps: [{c,h,hgt}] low stubs. */
function wallBoxes(block, { gaps = {}, lowGaps = {}, height = null } = {}) {
  const h = height ?? ((block.floorY ?? 0.35) + block.levels.length * 3.12) + 0.23;
  const ox = block.offset?.[0] ?? 0, oz = block.offset?.[1] ?? 0;
  const out = [];
  const T = 0.5;
  for (const side of SIDES) {
    const isX = side === 'front' || side === 'back';
    const len = isX ? block.halfW : block.halfD;
    const fixed = side === 'front' ? block.halfD : side === 'back' ? -block.halfD : side === 'right' ? block.halfW : -block.halfW;
    const a0 = -len - 0.25, a1 = len + 0.25;
    const gs = gaps[side] || [];
    const lgs = lowGaps[side] || [];
    for (const [p, q] of segsAround(a0, a1, gs)) {
      // also carve low gaps out of full segments
      const full = segsAround(p, q, lgs);
      for (const [u, v] of full) {
        const mid = (u + v) / 2, L = v - u;
        out.push(isX
          ? { center: [+(ox + mid).toFixed(3), +(h / 2).toFixed(3), +(oz + fixed).toFixed(3)], size: [+L.toFixed(3), +h.toFixed(3), T] }
          : { center: [+(ox + fixed).toFixed(3), +(h / 2).toFixed(3), +(oz + mid).toFixed(3)], size: [T, +h.toFixed(3), +L.toFixed(3)] });
      }
    }
    for (const g of lgs) {
      const L = 2 * g.h, hh = g.hgt ?? 1.25, mid = g.c;
      out.push(isX
        ? { center: [+(ox + mid).toFixed(3), +(hh / 2).toFixed(3), +(oz + fixed).toFixed(3)], size: [+L.toFixed(3), +hh.toFixed(3), 0.65] }
        : { center: [+(ox + fixed).toFixed(3), +(hh / 2).toFixed(3), +(oz + mid).toFixed(3)], size: [0.65, +hh.toFixed(3), +L.toFixed(3)] });
    }
  }
  return out;
}
function doorGaps(block) {
  return { front: (block.doors || []).map((d) => ({ c: bayCentre(block.halfW, d.bay), h: d.type === 'double' ? 0.66 : 0.62 })) };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// STATE: INTACT
// ═════════════════════════════════════════════════════════════════════════════════════════════
function buildIntact(mesh, rnd) {
  TINT = makeTint();
  const colliders = [];
  forEachBlock(mesh, (sub, block, bi) => {
    placeWalls(sub, block); prof(`b${bi} walls`, sub);
    // roof + gables
    K(sub, block.roof.name, { x: 0, y: wallTop, z: 0 });
    K(sub, block.gable, { x: 0, y: wallTop, z: halfD });
    K(sub, block.gable, { x: 0, y: wallTop, z: -halfD, rotY: 180 }); prof(`b${bi} roof+gables`, sub);
    dressOpenings(sub, block, rnd, { doorState: 'shut' }); prof(`b${bi} openings`, sub);
    // chimneys
    for (const ch of block.chimneys || []) {
      const chY = wallTop + Math.max(0.9, ridgeRise - 2.62);
      K(sub, ch.kit ?? 'Prop_Chimney', { x: ch.x, y: chY, z: ch.z, rotY: ch.rotY ?? 0 });
      buildChimneyTop(sub, rnd, ch.x, chY + (ch.kit === 'Prop_Chimney2' ? 3.0 : 3.18), ch.z);
    } prof(`b${bi} chimneys`, sub);
    // plinth
    const perim = 2 * (halfW + halfD);
    const courses = block.plinthCourses ?? (perim > 22 ? 1 : 2);
    buildPlinth(sub, rnd, { courses, skip: (side, along) => frontDoorSkip(block, side, along), stoneMin: block.plinthStone ? block.plinthStone[0] : (courses === 1 ? 0.85 : 0.52), stoneMax: block.plinthStone ? block.plinthStone[1] : (courses === 1 ? 1.45 : 0.94) }); prof(`b${bi} plinth`, sub);
    buildPostsAndBeams(sub, rnd, { midBand: block.midBand ?? (STOREYS > 1), braces: block.braces ?? true, skipCorners: block.skipCorners ?? [] }); prof(`b${bi} posts`, sub);
    buildRoofTrim(sub, rnd, { mossDensity: block.mossDensity ?? 1, finialSize: block.finialSize ?? 1 }); prof(`b${bi} trim`, sub);
    // flower boxes (declared in spec.dressing.flower: {block, level, side, bay})
    for (const fb of SPEC.dressing?.flower || []) {
      if ((fb.block ?? 0) !== bi) continue;
      const base = (block.floorY ?? 0.35) + (fb.level ?? 0) * 3.12;
      const pl = sidePlace(block, fb.side ?? 'front', fb.bay, base, '');
      const off = fb.side === 'right' ? [block.halfW, 0] : fb.side === 'left' ? [-block.halfW, 0] : [0, (fb.side ?? 'front') === 'front' ? block.halfD : -block.halfD];
      if (fb.side === 'front' || !fb.side) addFlowerBox(sub, rnd, { x: pl.x, y: base + 0.98, z: block.halfD, side: 'front' });
      else addFlowerBox(sub, rnd, { x: off[0], y: base + 1.16, z: pl.z, side: fb.side, w: 1.0 });
    }
    prof(`b${bi} flowers`, sub);
    // block-level extras
    SPEC.extras?.block?.(sub, rnd, block, bi);
    prof(`b${bi} block-extra`, sub);
    const wc = wallBoxes(block, { gaps: doorGaps(block) });
    colliders.push(...wc);
  });
  // house-level clutter + extras (house-local coordinates)
  addClutter(mesh, rnd, SPEC.clutter || [], SPEC); prof('clutter', mesh);
  SPEC.extras?.intact?.(mesh, rnd); prof('extras', mesh);
  return { mesh, colliders, height: 0 };
}

function addClutter(mesh, rnd, list, spec) {
  TINT = TINT || makeTint();
  for (const c of list) {
    if (c.kind === 'crate') K(mesh, 'Prop_Crate', { x: c.x, y: c.y ?? 0, z: c.z, rotY: c.rotY ?? 0 });
    else if (c.kind === 'barrel') addBarrel(mesh, rnd, c.x, c.z, { rot: c.rot ?? 0, r: c.r ?? 0.30, h: c.h ?? 0.74 });
    else if (c.kind === 'bench') addBench(mesh, rnd, c.x, c.z, c.rotY ?? 0);
    else if (c.kind === 'woodpile') addWoodPile(mesh, rnd, c.x, c.z, { logs: c.logs ?? 7, len: c.len ?? 0.66, r: c.r ?? 0.07, axis: c.axis ?? 'z' });
    else if (c.kind === 'pot') addPot(mesh, rnd, c.x, c.z, c.s ?? 0.85, c.col ?? P.clay);
    else if (c.kind === 'fence') addFence(mesh, rnd, [c.x, 0, c.z], [c.x2, 0, c.z2]);
    else if (c.kind === 'custom') c.fn(mesh, rnd);
  }
  void spec;
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// STATE: DAMAGED (roof hole + wall breach + scorching, hanging door, fallen debris)
// ═════════════════════════════════════════════════════════════════════════════════════════════
function buildDamaged(mesh, rnd) {
  const dmg = SPEC.damage;
  const hole = dmg.hole;         // block-local coords of dmg.block
  const breach = dmg.breach;     // { block, side, bay, level }
  const breathWorld = (() => {
    const b = SPEC.blocks[breach.block ?? 0];
    const o = b.offset || [0, 0];
    const base = (b.floorY ?? 0.35) + (breach.level ?? 0) * 3.12;
    if (breach.side === 'right') return [o[0] + b.halfW + 0.15, base + 1.35, o[1] + bayCentre(b.halfD, breach.bay)];
    if (breach.side === 'left') return [o[0] - b.halfW - 0.15, base + 1.35, o[1] + bayCentre(b.halfD, breach.bay)];
    if (breach.side === 'back') return [o[0] + bayCentre(b.halfW, breach.bay), base + 1.35, o[1] - b.halfD - 0.15];
    return [o[0] + bayCentre(b.halfW, breach.bay), base + 1.35, o[1] + b.halfD + 0.15];
  })();
  const holeWorld = (() => { const o = SPEC.blocks[dmg.block ?? 0].offset || [0, 0]; return [hole.x + o[0], hole.y, hole.z + o[1]]; })();
  const holeTest = (c) => {
    const dx = (c[0] - hole.x) / hole.rx, dz = (c[2] - hole.z) / hole.rz, dy = (c[1] - hole.y) / hole.ry;
    const n = (hash3(c[0] * 2.1, c[1] * 2.1, c[2] * 2.1) - 0.5) * 0.5;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) + n < 1.0;
  };
  TINT = makeTint((col, mat, c) => {
    const wp = [(CUR?.offset?.[0] ?? 0) + c[0], c[1], (CUR?.offset?.[1] ?? 0) + c[2]];
    let out = scorchAt(holeWorld, 1.9, 1)(col, mat, wp);
    out = scorchAt(breathWorld, 1.75, 0.9)(out, mat, wp);
    const dRoof = vlen(vsub(wp, holeWorld)), dB = vlen(vsub(wp, breathWorld));
    if (mat === 'MI_RoundTiles' && dRoof < 2.4) out = mixc(out, P.soot, 0.35 * (1 - smooth(0.8, 2.4, dRoof)));
    if (dB < 1.2 && mat === 'MI_Plaster') out = mixc(out, P.plasterDirty, 0.4);
    return out;
  });
  const colliders = [];
  forEachBlock(mesh, (sub, block, bi) => {
    const isHoleBlock = (dmg.block ?? 0) === bi;
    const isBreachBlock = (breach.block ?? 0) === bi;
    const skipBay = (side, bay, lvl) => isBreachBlock && lvl === (breach.level ?? 0) && side === breach.side && bay === breach.bay;
    // floor visible through the breach
    if (isBreachBlock) {
      for (let tx = -halfW + 1; tx < halfW; tx += 2) for (let tz = -halfD + 1; tz < halfD; tz += 2) K(sub, 'Floor_WoodDark', { x: tx, y: floorY, z: tz });
    }
    placeWalls(sub, block, { skipBay });
    // ragged lower stub of the breached bay instead of the panel
    if (isBreachBlock) {
      const base = floorY + (breach.level ?? 0) * 3.12;
      const pl = sidePlace(block, breach.side, breach.bay, base, '');
      const isXSide = breach.side === 'front' || breach.side === 'back';
      const along = isXSide ? pl.x : pl.z;
      const lowH = dmg.breach.stubH ?? 1.05;
      const bt = block.levels[breach.level ?? 0][breach.side][breach.bay];
      const stubName = `Wall_${bt.replace('Window_Wide_Round', 'Straight').replace('Window_Thin_Round', 'Straight').replace('Door_Round', 'Straight_Base')}`;
      K(sub, stubName, { x: pl.x, y: base, z: pl.z, rotY: pl.rotY }, { filter: (c) => { const a = isXSide ? c[0] : c[2]; return c[1] < base + lowH * (0.55 + 0.45 * hash3(a * 4.1, 1.3, 2.2)) && Math.abs(a - along) < 1.0; } });
    }
    // roof with ragged hole
    K(sub, block.roof.name, { x: 0, y: wallTop, z: 0 }, isHoleBlock ? { filter: (c) => !holeTest(c) } : {});
    K(sub, block.gable, { x: 0, y: wallTop, z: halfD }, isHoleBlock ? { filter: (c) => !(hole.x > 0.1 && hole.x < 2.2 && hole.y > wallTop + 1.4 && c[2] > halfD - 0.35) } : {});
    K(sub, block.gable, { x: 0, y: wallTop, z: -halfD, rotY: 180 }, isHoleBlock ? { filter: (c) => !(hole.x > 0.1 && hole.x < 2.2 && hole.y > wallTop + 1.4 && c[2] < -halfD + 0.35) } : {});
    if (isHoleBlock) addAtticShade(sub, { y: wallTop + 0.06, col: hex('#241c17') });
    dressOpenings(sub, block, rnd, { skipBay, doorState: 'ajar' });
    for (const ch of block.chimneys || []) {
      const chY = wallTop + Math.max(0.9, ridgeRise - 2.62);
      K(sub, ch.kit ?? 'Prop_Chimney', { x: ch.x, y: chY, z: ch.z, rotY: ch.rotY ?? 0 });
      buildChimneyTop(sub, rnd, ch.x, chY + (ch.kit === 'Prop_Chimney2' ? 3.0 : 3.18), ch.z);
    }
    const perim = 2 * (halfW + halfD);
    const courses = block.plinthCourses ?? (perim > 22 ? 1 : 2);
    buildPlinth(sub, rnd, { courses, skip: (side, along) => frontDoorSkip(block, side, along), stoneMin: block.plinthStone ? block.plinthStone[0] : (courses === 1 ? 0.85 : 0.52), stoneMax: block.plinthStone ? block.plinthStone[1] : (courses === 1 ? 1.45 : 0.94) });
    const tiltKey = breach.side === 'right' ? '1,-1' : breach.side === 'left' ? '-1,-1' : '1,-1';
    buildPostsAndBeams(sub, rnd, { postTilt: { [tiltKey]: [2.5, -2.0] }, midBand: block.midBand ?? STOREYS > 1, skipCorners: block.skipCorners ?? [] });
    buildRoofTrim(sub, rnd, { burnZ: hole.z, moss: false, finialSize: block.finialSize ?? 1 });
    for (const fb of SPEC.dressing?.flower || []) {
      if ((fb.block ?? 0) !== bi) continue;
      if (isBreachBlock && fb.side === breach.side && fb.bay === breach.bay) continue;
      const base = (block.floorY ?? 0.35) + (fb.level ?? 0) * 3.12;
      const pl = sidePlace(block, fb.side ?? 'front', fb.bay, base, '');
      if (!fb.side || fb.side === 'front') addFlowerBox(sub, rnd, { x: pl.x, y: base + 0.98, z: block.halfD, side: 'front' });
      else addFlowerBox(sub, rnd, { x: fb.side === 'right' ? block.halfW : -block.halfW, y: base + 1.16, z: pl.z, side: fb.side, w: 1.0 });
    }
    // exposed charred rafters + broken ridge around the hole (inside the hole block)
    if (isHoleBlock) {
      const burn = (p) => mixc(vary(P.timberDark, rnd, 0.06), P.char, 0.75 + 0.2 * clamp01(vlen(vsub(p, hole)) / 1.3));
      const xs = roofSurfaceY(0.01) > 0 ? null : null; void xs;
      for (const [dz, reach] of [[-0.75, Math.max(0.9, hole.x + 0.7)], [0.7, Math.max(0.8, hole.x + 0.55)]]) {
        const z = hole.z + dz; const xEnd = Math.min(roofEaveX - 0.2, reach); const yEnd = roofSurfaceY(xEnd) - 0.12;
        addBeam(sub, { from: [0.10, ridgeTop - 0.16, z], to: [xEnd, yEnd, z], width: 0.12, height: 0.16, bevel: 0.022, color: burn([xEnd, yEnd, z]) });
        addSpike(sub, { at: [xEnd, yEnd, z], dir: [0.9, -0.5, 0.05], len: 0.28, r: 0.055, sides: 4, color: P.charMid });
      }
      for (const [dz, xEnd] of [[-1.2, -Math.min(roofEaveX - 0.5, Math.max(1.2, hole.x + 0.8))]]) {
        const z = hole.z + dz; const yEnd = roofSurfaceY(xEnd) - 0.12;
        addBeam(sub, { from: [-0.08, ridgeTop - 0.16, z], to: [xEnd, yEnd, z], width: 0.12, height: 0.16, bevel: 0.022, color: burn([xEnd, yEnd, z]) });
        addSpike(sub, { at: [xEnd, yEnd, z], dir: [-0.9, -0.5, 0.05], len: 0.26, r: 0.05, sides: 4, color: P.charMid });
      }
      addSpike(sub, { at: [0, ridgeTop - 0.1, hole.z - Math.min(1.6, hole.rz)], dir: [0.05, -0.1, 1], len: 0.95, r: 0.085, sides: 6, color: P.charMid });
      addSpike(sub, { at: [0, ridgeTop - 0.1, hole.z + Math.min(1.2, hole.rz * 0.8)], dir: [-0.2, -0.2, -1], len: 0.9, r: 0.08, sides: 6, color: P.char });
      // fallen roof tiles under the hole (outside the wall on the hole side)
      addRubblePile(sub, rnd, { cx: hole.x > 0 ? halfW + 0.2 : -halfW - 0.2, cz: hole.z - 0.3, rx: 0.7, rz: 0.6, count: 3, yMax: 0.2, big: 0.2, small: 0.1, darken: 0.5, tiles: 4 });
    }
    // breach dressing: broken studs, plaster chunk, fallen stones on the breach side
    if (isBreachBlock) {
      const base = floorY + (breach.level ?? 0) * 3.12;
      const c0 = bayCentre(breach.side === 'front' || breach.side === 'back' ? halfW : halfD, breach.bay);
      const n = breach.stubH === 0 ? [] : [-1, 1];
      for (const k of n) {
        const brk = base + 0.28; const h = 1.75 - Math.abs(k) * 0.35;
        const d = breakerDir(breach.side);
        const p0 = [d.fx + d.nx * 0.06, brk, d.fz + c0 + k * 0.62]; void p0;
        const from = addAlong(d, breach.side, c0 + k * 0.62, brk, 0.06);
        const to = addAlong(d, breach.side, c0 + k * 0.62 + k * 0.06, brk + h, 0.04);
        addBeam(sub, { from, to, width: 0.11, height: 0.15, bevel: 0.018, color: mixc(P.timberDark, P.char, 0.45) });
        addSpike(sub, { at: to, dir: [0, 1, 0], len: 0.16, r: 0.05, sides: 4, color: P.charMid });
      }
      const d = breakerDir(breach.side);
      const chunk = addAlong(d, breach.side, c0, base + 0.52, 0.10);
      const rot = breach.side === 'right' || breach.side === 'left' ? [0, 90, 14] : [0, 0, 14];
      addBox(sub, { center: chunk, size: [0.16, 0.2, 0.42], bevel: 0.03, color: mixc(P.plasterDirty, P.char, 0.35), basis: eulerBasis(rot) });
      const outP = addAlong(d, breach.side, c0, 0.15, 0.75);
      addRubblePile(sub, rnd, { cx: outP[0], cz: outP[2], rx: 0.6, rz: 0.9, count: 7, yMax: 0.35, big: 0.26, small: 0.11, darken: 0.45, tiles: 0 });
      // interior broken trestle visible through the breach
      if (breach.level === 0) {
        const ip = addAlong(d, breach.side, c0, floorY + 0.74, -0.9);
        addBox(sub, { center: ip, size: breach.side === 'right' || breach.side === 'left' ? [0.62, 0.07, 1.5] : [1.5, 0.07, 0.62], bevel: 0.02, color: P.timberDark, basis: eulerBasis([0, 8, -9]) });
      }
    }
    SPEC.extras?.block?.(sub, rnd, block, bi, 'damaged');
    // colliders: walls with door gaps; breach side gets a low stub instead of the full bay
    const gaps = doorGaps(block);
    const lowGaps = {};
    if (isBreachBlock) {
      const side = breach.side;
      const bayC = bayCentre(side === 'front' || side === 'back' ? block.halfW : block.halfD, breach.bay);
      lowGaps[side] = [{ c: bayC, h: 0.98, hgt: 1.2 }];
      // full-height gaps for that bay so the full segments are split around it
      gaps[side] = [...(gaps[side] || []), { c: bayC, h: 0.98 }];
    }
    colliders.push(...wallBoxes(block, { gaps, lowGaps }));
  });
  addClutter(mesh, rnd, (SPEC.clutter || []).filter((c) => c.keepDamaged !== false), SPEC);
  SPEC.extras?.damaged?.(mesh, rnd);
  return { mesh, colliders, height: 0 };
}
function breakerDir(side) {
  if (side === 'right') return { nx: 1, nz: 0, fxInline: false, fx: 0, fz: 0 };
  if (side === 'left') return { nx: -1, nz: 0 };
  if (side === 'back') return { nx: 0, nz: -1 };
  return { nx: 0, nz: 1 };
}
/** point `out` metres outward from the wall plane at `along` and height y. */
function addAlong(d, side, along, y, out) {
  if (side === 'right') return [halfW + out, y, along];
  if (side === 'left') return [-halfW - out, y, along];
  if (side === 'back') return [along, y, -halfD - out];
  return [along, y, halfD + out];
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// STATE: DESTROYED (collapsed ruin + rubble, same footprint)
// ═════════════════════════════════════════════════════════════════════════════════════════════
function buildDestroyed(mesh, rnd) {
  // continuity: scorch intensifies at the SAME epicenters as the damaged state (roof hole + wall breach)
  const dmg = SPEC.damage || {};
  const epic = [];
  if (dmg.hole) { const o = SPEC.blocks[dmg.hole.block ?? 0].offset || [0, 0]; epic.push([dmg.hole.x + o[0], dmg.hole.y, dmg.hole.z + o[1]]); }
  if (dmg.breach) {
    const b = SPEC.blocks[dmg.breach.block ?? 0]; const o = b.offset || [0, 0]; const base = (b.floorY ?? 0.35) + (dmg.breach.level ?? 0) * 3.12;
    const bc = bayCentre(dmg.breach.side === 'front' || dmg.breach.side === 'back' ? b.halfW : b.halfD, dmg.breach.bay);
    if (dmg.breach.side === 'right') epic.push([o[0] + b.halfW + 0.15, base + 1.35, o[1] + bc]);
    else if (dmg.breach.side === 'left') epic.push([o[0] - b.halfW - 0.15, base + 1.35, o[1] + bc]);
    else if (dmg.breach.side === 'back') epic.push([o[0] + bc, base + 1.35, o[1] - b.halfD - 0.15]);
    else epic.push([o[0] + bc, base + 1.35, o[1] + b.halfD + 0.15]);
  }
  TINT = makeTint((col, _mat, c) => {
    const wp = [(CUR?.offset?.[0] ?? 0) + c[0], c[1], (CUR?.offset?.[1] ?? 0) + c[2]];
    const soot = 0.68 + 0.28 * hash3(c[0] * 1.9, c[1] * 1.4, c[2] * 1.9);
    const grad = 0.76 + 0.24 * smooth(0, 2.6, c[1]); // scorched darker toward the base
    let out = mixc(scalec(col, 0.44 * grad), mixc(P.char, P.charMid, 0.2), clamp01(soot) * 0.94);
    // ash / pale worn flecks keep 3-tone variation on the charred stubs
    const ashF = hash3(c[0] * 4.3 + 2, c[1] * 4.1, c[2] * 4.3);
    if (ashF > 0.84) out = mixc(out, mixc(P.stone[2], P.ash, 0.55), (ashF - 0.84) * 1.3 * clamp01(c[1] / 1.4));
    for (const e of epic) { const k = 1 - smooth(0.6, 3.2, vlen(vsub(wp, e))); if (k > 0) out = mixc(out, P.soot, k * 0.55); }
    return out;
  });
  const colliders = [];
  forEachBlock(mesh, (sub, block, bi) => {
    const biasDir = block.keep ?? SPEC.destroy?.keep ?? 'back_left'; // which corner survives tallest
    const biasOf = (x, z) => {
      const bx = biasDir.includes('right') ? x / halfW : -x / halfW;
      const bz = biasDir.includes('front') ? z / halfD : -z / halfD;
      return (bx + bz) / 2;
    };
    // ragged height field for surviving wall stubs
    const stubH = (x, z) => 0.4 + 0.42 * hash3(x * 1.7 + 3, 2.2, z * 1.7) + 0.3 * hash3(x * 4.3, 5.1, z * 4.3) + 0.16 * hash3(x * 9.1, 7.7, z * 9.1) + (block.stubBias ?? 1.05) * smooth(0.05, 0.95, biasOf(x, z));
    // grade for custom destroyed geometry (rubble, collapsed roof planes): soot near scorch centres, grey stone mid-tones
    const gradeC = (col, p) => {
      const wp = [(block.offset?.[0] ?? 0) + p[0], p[1], (block.offset?.[1] ?? 0) + p[2]];
      const n = hash3(p[0] * 2.7 + 1.3, p[1] * 2.9, p[2] * 2.7 + 4.1);
      const grad = 0.82 + 0.18 * smooth(0, 2.2, p[1]);
      let out = scalec(col, 0.6 * grad * (0.9 + 0.18 * n));
      out = mixc(out, mixc(P.charMid, P.soot, 0.5), 0.14 + 0.16 * n);
      const ashF = hash3(p[0] * 5.3 + 1, p[1] * 5.1, p[2] * 5.3);
      if (ashF > 0.9) out = mixc(out, mixc(P.stone[2], P.ash, 0.55), (ashF - 0.9) * 1.4);
      for (const e of epic) { const k = 1 - smooth(0.5, 3.0, vlen(vsub(wp, e))); if (k > 0) out = mixc(out, mixc(P.char, P.soot, 0.5), clamp01(k * 0.72)); }
      return out;
    };
    // walls: cut every panel by the height field (triangles clipped along the field so stubs end in ragged,
    // broken wall tops instead of full-height vertical triangular sails; field + surviving-corner logic unchanged)
    {
      const wm = new ColourMesh();
      placeWalls(wm, block);
      const field = (x, z) => floorY + stubH(x, z);
      const srcTris = [];
      for (const t of wm.tris) {
        if (LOD1) { srcTris.push(t); continue; }
        const [a, b, c] = t.v;
        const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        const area = 0.5 * Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]);
        if (area < 0.32) { srcTris.push(t); continue; }
        // subdivide big kit triangles once so the broken top edge follows the height field at ~1 m resolution
        const m01 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
        const m12 = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2, (b[2] + c[2]) / 2];
        const m20 = [(c[0] + a[0]) / 2, (c[1] + a[1]) / 2, (c[2] + a[2]) / 2];
        const col = t.c[0];
        srcTris.push({ v: [a, m01, m20], n: t.n, c: [col, col, col] }, { v: [m01, b, m12], n: t.n, c: [col, col, col] }, { v: [m20, m12, c], n: t.n, c: [col, col, col] }, { v: [m01, m12, m20], n: t.n, c: [col, col, col] });
      }
      for (const t of srcTris) {
        const pts = t.v.map((p) => ({ p, s: p[1] - field(p[0], p[2]) }));
        if (pts.every((q) => q.s > 0)) continue;
        const col = t.c[0];
        if (pts.every((q) => q.s <= 0)) { sub.tri(pts[0].p, pts[1].p, pts[2].p, col); continue; }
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
        for (let i = 1; i + 1 < outP.length; i += 1) sub.tri(outP[0], outP[i], outP[i + 1], col);
      }
    }
    // collapsed roof: large roof planes leaning 20-45 deg on the surviving stubs / rubble field (never vertical)
    if (block.remnant !== false) {
      const sx0 = biasDir.includes('left') ? -1 : 1, sz0 = biasDir.includes('back') ? -1 : 1;
      // primary plane: high edge rests against the surviving back-left wall stub top, falls toward the collapsed half
      const hx = sx0 * halfW * 0.58, hz = sz0 * halfD * 0.86;
      const highY = Math.max(0.95, Math.min(2.15, floorY + stubH(hx, hz) + 0.04));
      let d1x = -sx0 * halfW * 0.15 - hx, d1z = -sz0 * halfD * 0.1 - hz;
      const d1l = Math.hypot(d1x, d1z) || 1; d1x /= d1l; d1z /= d1l;
      const len1 = Math.min(3.5, Math.max(1.9, 0.6 * (halfW + halfD)));
      const wid1 = Math.min(2.7, Math.max(1.65, 0.82 * Math.min(halfW, halfD)));
      addCollapsedRoof(sub, rnd, {
        high: [hx, highY, hz], dx: d1x, dz: d1z, len: len1, wid: wid1, lowY: 0.24, grade: gradeC,
        rows: LOD1 ? 2 : 3, cols: LOD1 ? 1 : 3, rafters: LOD1 ? 1 : 3,
      });
      // secondary broken plane resting lower on the rubble field on the collapsed (front-right) side
      const hx2 = -sx0 * halfW * 0.12, hz2 = -sz0 * halfD * 0.04;
      const highY2 = 0.82 + 0.1 * Math.min(2, halfW);
      let d2x = -sx0 * 0.86, d2z = -sz0 * 0.52;
      const d2l = Math.hypot(d2x, d2z) || 1; d2x /= d2l; d2z /= d2l;
      const len2 = Math.min(2.1, Math.max(1.25, len1 * 0.56));
      const wid2 = Math.min(1.7, Math.max(1.0, wid1 * 0.62));
      const r2 = addCollapsedRoof(sub, rnd, {
        high: [hx2, highY2, hz2], dx: d2x, dz: d2z, len: len2, wid: wid2, lowY: 0.17, grade: gradeC,
        rows: LOD1 ? 1 : 2, cols: LOD1 ? 1 : 2, rafters: LOD1 ? 1 : 2,
      });
      // rubble propping the secondary plane + broken tiles at the primary plane's low edge
      addRubblePile(sub, rnd, { cx: hx2, cz: hz2, rx: len2 * 0.52, rz: wid2 * 0.62, count: LOD1 ? 4 : 5, yMax: 0.72, big: 0.34, small: 0.12, darken: 0.65, tiles: 2, grade: gradeC });
      addRubblePile(sub, rnd, { cx: r2.low[0], cz: r2.low[2], rx: wid2 * 0.62, rz: 0.55, count: LOD1 ? 3 : 3, yMax: 0.34, big: 0.3, small: 0.11, darken: 0.6, tiles: 3, grade: gradeC });
    }
    // chimney stump
    const stump = SPEC.destroy?.stump && (SPEC.destroy.stump.block ?? 0) === bi ? SPEC.destroy.stump : (block.chimneys?.[0] ? { x: block.chimneys[0].x, z: block.chimneys[0].z } : null);
    if (stump) {
      addChimneyStump(sub, rnd, stump.x, stump.z);
    }
    // foundation: mostly intact at the surviving corner, missing toward the collapsed corner
    const perim = 2 * (halfW + halfD);
    const courses = block.plinthCourses ?? (perim > 22 ? 1 : 2);
    buildPlinth(sub, rnd, {
      courses, darken: 0.45, stoneMin: block.plinthStone ? block.plinthStone[0] : (courses === 1 ? 0.85 : 0.52), stoneMax: block.plinthStone ? block.plinthStone[1] : (courses === 1 ? 1.45 : 0.94),
      gapMask: (side, along, course) => {
        const sxB = biasDir.includes('right') ? 1 : -1, szB = biasDir.includes('front') ? 1 : -1;
        const a = along / ((side === 'front' || side === 'back') ? halfW : halfD);
        const cb = side === 'front' ? sxB * a + szB : side === 'back' ? sxB * a - szB : side === 'right' ? sxB + szB * a : -sxB + szB * a;
        const n = hash3(along * 2.3 + (side.length * 7), course * 3.1, 4.2);
        const keepChance = smooth(-0.8, 0.8, cb);
        if (course < 0) return keepChance < 0.25;
        return n > 0.25 + 0.7 * keepChance;
      },
    });
    // charred joists
    const joistN = Math.max(2, Math.round(halfD / 1.2));
    for (let i = 0; i < joistN; i += 1) {
      const z = -halfD + 0.6 + (i + 0.5) * ((2 * halfD - 1.2) / joistN);
      if (hash3(z * 3.1, 1.1, 0.3) < 0.25) continue;
      addBeam(sub, { from: [-halfW + 0.1, floorY - 0.02, z], to: [halfW - 0.1, floorY - 0.02, z], width: 0.11, height: 0.14, bevel: 0.018, color: mixc(P.timberDark, P.char, 0.62) });
    }
    // partial floor boards at the surviving corner
    const boards = Math.min(7, Math.round(halfD * 1.4));
    for (let i = 0; i < boards; i += 1) {
      const bx = (biasDir.includes('left') ? -1 : 1) * (halfW - 0.6);
      const bz = (biasDir.includes('back') ? -1 : 1) * (halfD - 0.35 - i * 0.33);
      addBox(sub, { center: [bx + (rnd() - 0.5) * 0.2, floorY + 0.075, bz], size: [0.95 + rnd() * 0.25, 0.04, 0.30], bevel: 0.012, color: mixc(vary(P.plankPale, rnd, 0.06), P.char, 0.5), basis: eulerBasis([0, (rnd() - 0.5) * 3, (rnd() - 0.5) * 2.5]) });
    }
    // splintered uprights + fallen ridge + leaning rafters
    const charCol = () => mixc(vary(P.timberDark, rnd, 0.06), P.char, 0.78);
    const sx0 = biasDir.includes('left') ? -1 : 1, sz0 = biasDir.includes('back') ? -1 : 1;
    for (const [x, z, h, lean] of [[sx0 * halfW, sz0 * halfD * 0.78, 2.3 + halfD * 0.08, [3 * sx0, -2 * sz0]], [sx0 * (halfW - 0.9), sz0 * halfD, 2.0, [-2 * sx0, 4 * sz0]], [sx0 * (halfW * 0.2), sz0 * halfD, 1.8, [5 * sx0, -3 * sz0]]]) {
      addBox(sub, { center: [x, floorY + h / 2, z], size: [0.26, h, 0.26], bevel: 0.028, color: charCol(), basis: eulerBasis([lean[0], 0, lean[1]]) });
      addSpike(sub, { at: [x + lean[0] * 0.02, floorY + h, z], dir: [lean[0] * 0.02, 1, -lean[1] * 0.02], len: 0.34, r: 0.09, sides: 5, color: P.charMid, phase: rnd() });
    }
    addBeam(sub, { from: [-sx0 * (halfW - 0.2), 0.42, sz0 * (halfD - 0.7)], to: [sx0 * (halfW * 0.6), 1.45, -sz0 * (halfD * 0.45)], width: 0.19, height: 0.22, bevel: 0.03, color: charCol() });
    for (const [a, b] of [[[-sx0 * (halfW - 0.1), 1.15, sz0 * (halfD - 0.3)], [-sx0 * 0.2, 2.5, sz0 * (halfD * 0.25)]], [[sx0 * 0.4, 0.3, -sz0 * (halfD * 0.15)], [sx0 * (halfW * 0.9), 1.45, -sz0 * (halfD * 0.45)]], [[-sx0 * 0.3, 0.35, -sz0 * (halfD - 0.4)], [sx0 * (halfW * 0.55), 1.2, -sz0 * (halfD * 0.5)]]]) {
      addBeam(sub, { from: a, to: b, width: 0.12, height: 0.15, bevel: 0.022, color: charCol() });
    }
    // fallen front door lying flat (charred, slightly skewed) in front of the threshold, partly on rubble
    for (const dr of block.doors || []) {
      const dx = bayCentre(halfW, dr.bay);
      const leaf = dr.type === 'peasant' ? 'Door_1_Round' : dr.type === 'double' ? 'Door_8_Round' : 'Door_4_Round';
      const tmp = new ColourMesh();
      addKit(tmp, leaf, {}, { colorFn: (c) => c });
      if (!tmp.tris.length) continue;
      const bb = { mn: [1e9, 1e9, 1e9], mx: [-1e9, -1e9, -1e9] };
      for (const t of tmp.tris) for (const p of t.v) for (let k = 0; k < 3; k += 1) { bb.mn[k] = Math.min(bb.mn[k], p[k]); bb.mx[k] = Math.max(bb.mx[k], p[k]); }
      const midX = (bb.mn[0] + bb.mx[0]) / 2, midY = (bb.mn[1] + bb.mx[1]) / 2, midZ = (bb.mn[2] + bb.mx[2]) / 2;
      const cy = (90 + 13 * (sx0 > 0 ? 1 : -1)) * DEG;
      const cc = Math.cos(cy), ss = Math.sin(cy);
      const tx = dx - 0.28, tz = halfD + 0.44, ty = 0.14;
      // map: door width -> world Z, door height -> world X (lying flat parallel to the front wall), thickness -> Y
      const fn = (p) => {
        const lx = p[0] - midX, lz = p[1] - midY, thick = p[2] - midZ;
        return [tx + lx * cc + lz * ss, ty - thick + 0.07 * (lz / Math.max(0.6, (bb.mx[1] - bb.mn[1]) / 2)), tz - lx * ss + lz * cc];
      };
      const flat = new ColourMesh();
      addKit(flat, leaf, {}, { colorFn: (col, mat, c) => TINT(col, mat, fn(c)) });
      addMesh(sub, flat, fn);
    }
    // rubble field: main mound in the collapsed half + scattered piles around, roof tiles, ash
    const cxm = -sx0 * halfW * 0.2, czm = -sz0 * halfD * 0.15;
    const area = (2 * halfW) * (2 * halfD);
    const big = area > 60 ? 1.35 : area > 36 ? 1.1 : 0.9;
    const rc = (n) => Math.ceil(n * big);
    addRubblePile(sub, rnd, { cx: cxm, cz: czm, rx: halfW * 0.72, rz: halfD * 0.58, count: rc(24), yMax: 1.0 + 0.12 * halfW, big: 0.44, small: 0.16, darken: 0.55, tiles: rc(10), grade: gradeC, ash: true });
    addRubblePile(sub, rnd, { cx: sx0 * halfW * 0.5, cz: czm - sz0 * halfD * 0.25, rx: halfW * 0.42, rz: halfD * 0.34, count: rc(8), yMax: 0.5, big: 0.32, small: 0.12, darken: 0.45, tiles: rc(4), grade: gradeC });
    addRubblePile(sub, rnd, { cx: -sx0 * (halfW + 0.55), cz: -sz0 * halfD * 0.35, rx: 0.7, rz: Math.min(1.4, halfD * 0.35), count: rc(7), yMax: 0.4, big: 0.3, small: 0.1, darken: 0.55, tiles: rc(5), grade: gradeC });
    addRubblePile(sub, rnd, { cx: sx0 * halfW * 0.45, cz: -sz0 * (halfD + 0.45), rx: Math.min(1.0, halfW * 0.35), rz: 0.6, count: rc(7), yMax: 0.4, big: 0.3, small: 0.11, darken: 0.6, tiles: rc(4), grade: gradeC });
    // charred barrel staves
    for (let i = 0; i < 4; i += 1) addBeam(sub, { from: [sx0 * (halfW + 0.4) + rnd() * 0.5 - 0.25, 0.05, sz0 * halfD * 0.7 + rnd() * 0.5], to: [sx0 * (halfW + 0.9) + rnd() * 0.6 - 0.3, 0.14 + rnd() * 0.1, sz0 * halfD * 0.7 + 0.3 + rnd() * 0.5], width: 0.09, height: 0.045, bevel: 0.012, color: mixc(P.timber, P.char, 0.6) });
    SPEC.extras?.block?.(sub, rnd, block, bi, 'destroyed');
    const ox = block.offset?.[0] ?? 0, oz = block.offset?.[1] ?? 0;
    const moundW = Math.min(3.6, halfW * 1.5), moundD = Math.min(4.8, halfD * 1.2);
    colliders.push(
      { center: [+(ox + cxm).toFixed(3), 0.65, +(oz + czm).toFixed(3)], size: [+moundW.toFixed(3), 1.3, +moundD.toFixed(3)] },
      { center: [+(ox + sx0 * (halfW - 0.55)).toFixed(3), 0.75, +(oz + sz0 * (halfD - 0.6)).toFixed(3)], size: [1.9, 1.5, 1.4] },
      { center: [+(ox + sx0 * (halfW - 0.25)).toFixed(3), 0.5, +(oz + sz0 * (halfD - halfD * 0.35)).toFixed(3)], size: [0.7, 1.0, Math.min(3.6, halfD * 0.9)] },
      { center: [+(ox - sx0 * (halfW + 0.35)).toFixed(3), 0.35, +(oz - sz0 * halfD * 0.35).toFixed(3)], size: [1.1, 0.7, Math.min(2.4, halfD * 0.6)] },
    );
  });
  SPEC.extras?.destroyed?.(mesh, rnd);
  return { mesh, colliders, height: 0 };
}
// ═════════════════════════════════════════════════════════════════════════════════════════════
// STATE: UNDER CONSTRUCTION (plinth + joists + part of the frame, roof skeleton, scaffolding)
// ═════════════════════════════════════════════════════════════════════════════════════════════
function buildUnderConstruction(mesh, rnd) {
  TINT = makeTint((col, _mat, c) => {
    const ao = 0.86 + 0.14 * smooth(0, 0.8, c[1]);
    return scalec(col, ao * (1.04 + 0.06 * hash3(c[0], c[1], c[2])));
  });
  const colliders = [];
  const builtFn = SPEC.build?.walls ?? (() => false);
  forEachBlock(mesh, (sub, block, bi) => {
    TINT = makeTint((col, _mat, c) => { const ao = 0.86 + 0.14 * smooth(0, 0.8, c[1]); return scalec(col, ao * (1.04 + 0.06 * hash3(c[0], c[1], c[2]))); });
    const perim = 2 * (halfW + halfD);
    const courses = block.plinthCourses ?? (perim > 22 ? 1 : 2);
    // full foundation + threshold bed at each future door
    buildPlinth(sub, rnd, { courses, stoneMin: block.plinthStone ? block.plinthStone[0] : (courses === 1 ? 0.85 : 0.52), stoneMax: block.plinthStone ? block.plinthStone[1] : (courses === 1 ? 1.45 : 0.94) });
    for (const dr of block.doors || []) addBox(sub, { center: [bayCentre(halfW, dr.bay), 0.27, halfD + 0.05], size: [1.46, 0.17, 0.34], bevel: 0.03, color: vary(P.stone[2], rnd, 0.05) });
    // sill plates + joists + partial floor boards
    const joistC = () => vary(P.timberLight, rnd, 0.07);
    addBeam(sub, { from: [-halfW, floorY + 0.08, halfD], to: [halfW, floorY + 0.08, halfD], width: 0.16, height: 0.18, bevel: 0.022, color: joistC() });
    addBeam(sub, { from: [-halfW, floorY + 0.08, -halfD], to: [halfW, floorY + 0.08, -halfD], width: 0.16, height: 0.18, bevel: 0.022, color: joistC() });
    addBeam(sub, { from: [-halfW, floorY + 0.08, -halfD], to: [-halfW, floorY + 0.08, halfD], width: 0.16, height: 0.18, bevel: 0.022, color: joistC() });
    addBeam(sub, { from: [halfW, floorY + 0.08, -halfD], to: [halfW, floorY + 0.08, halfD], width: 0.16, height: 0.18, bevel: 0.022, color: joistC() });
    const nJ = Math.min(12, Math.max(4, Math.round((2 * halfD) / 0.85)));
    for (let i = 0; i < nJ; i += 1) {
      const z = -halfD + 0.45 + i * ((2 * halfD - 0.9) / (nJ - 1));
      addBeam(sub, { from: [-halfW - 0.05, floorY + 0.02, z], to: [halfW + 0.05, floorY + 0.02, z], width: 0.11, height: 0.15, bevel: 0.018, color: joistC() });
    }
    const nB = Math.min(10, Math.round(halfD * 2.4));
    for (let i = 0; i < nB; i += 1) {
      const z = -halfD + 0.16 + i * 0.34;
      const c = vary(i % 2 ? P.plankPale : P.timberLight, rnd, 0.07);
      addBox(sub, { center: [-halfW + halfW + (rnd() - 0.5) * 0.1, floorY + 0.105, z], size: [2 * halfW - 0.04, 0.045, 0.32], bevel: 0.014, color: c, basis: eulerBasis([0, (rnd() - 0.5) * 0.8, 0]) });
    }
    if (halfD > 2) addBox(sub, { center: [0.2, floorY + 0.12, Math.min(halfD - 0.6, 1.25)], size: [Math.min(3.8, 2 * halfW - 0.2), 0.045, 0.32], bevel: 0.014, color: vary(P.plankPale, rnd, 0.06), basis: eulerBasis([0, 4, 0]) });
    // corner posts (full height) + top plates + studs
    buildPostsAndBeams(sub, rnd, { braces: false, beamSides: [], midBand: false });
    const studC = () => vary(P.timberLight, rnd, 0.06);
    const plateY = wallTop - 0.08;
    for (const [a, b] of [[[-halfW, plateY, halfD], [halfW, plateY, halfD]], [[-halfW, plateY, -halfD], [halfW, plateY, -halfD]], [[halfW, plateY, -halfD], [halfW, plateY, halfD]], [[-halfW, plateY, -halfD], [-halfW, plateY, halfD]]]) {
      addBeam(sub, { from: a, to: b, width: 0.16, height: 0.18, bevel: 0.022, color: studC() });
    }
    if (!LOD1) for (const [a, b] of [[[-halfW, floorY + 1.55, halfD], [halfW, floorY + 1.55, halfD]], [[-halfW, floorY + 1.55, -halfD], [halfW, floorY + 1.55, -halfD]], [[halfW, floorY + 1.55, -halfD], [halfW, floorY + 1.55, halfD]], [[-halfW, floorY + 1.55, -halfD], [-halfW, floorY + 1.55, halfD]]]) {
      addBeam(sub, { from: a, to: b, width: 0.12, height: 0.14, bevel: 0.018, color: studC() });
    }
    const stud = (x, z, h = STOREYS * 3.12, y0 = floorY) => addBox(sub, { center: [x, y0 + h / 2, z], size: [0.14, h, 0.14], bevel: LOD1 ? 0 : 0.018, color: studC() });
    const doorXs = (block.doors || []).flatMap((d) => { const c = bayCentre(halfW, d.bay); return [c - 0.56, c + 0.56]; });
    // studs at bay joints on every side (skip those colliding with a door jamb set)
    for (let x = -halfW + 2; x < halfW - 0.1; x += 2) { if (!doorXs.some((d) => Math.abs(d - x) < 0.3)) { stud(x, halfD); stud(x, -halfD); } }
    for (const d of doorXs) if (Math.abs(d) < halfW + 0.05) { stud(d, halfD); }
    for (let z = -halfD + 1.5; z < halfD - 0.2; z += 2) { stud(halfW, z); stud(-halfW, z); }
    // diagonal braces on a couple of open bays (front + right)
    if (!LOD1) {
      const c0 = doorXs[0] ?? 0;
      addBeam(sub, { from: [-halfW + 0.08, floorY + 0.1, halfD], to: [Math.min(-0.12, c0 - 0.66), wallTop - 0.12, halfD], width: 0.1, height: 0.12, bevel: 0.018, color: studC() });
      addBeam(sub, { from: [halfW, floorY + 0.1, halfD - 0.1], to: [halfW, wallTop - 0.12, -halfD + 0.1], width: 0.1, height: 0.12, bevel: 0.018, color: studC() });
    }
    // some wall panels already fitted (spec.build.walls)
    for (const side of SIDES) for (let bay = 0; bay < block.levels[0][side].length; bay += 1) {
      if (!builtFn(bi, side, bay)) continue;
      const token = block.levels[0][side][bay];
      if (!token || token === 'none' || token.includes('Door')) continue;
      const pl = sidePlace(block, side, bay, floorY, token);
      K(sub, `Wall_${token}`, pl);
      // dress that window immediately (kit frame on front/back, custom glass on sides)
      const wide = token.includes('Window_Wide_Round'), thin = token.includes('Window_Thin_Round');
      if (wide || thin) {
        const frontBack = side === 'front' || side === 'back';
        if (frontBack) { K(sub, wide ? 'Window_Wide_Round1' : 'Window_Thin_Round1', { x: pl.x, y: floorY, z: pl.z, rotY: pl.rotY }); K(sub, side === 'front' ? (wide ? 'WindowShutters_Wide_Round_Open' : 'WindowShutters_Thin_Round_Open') : (wide ? 'WindowShutters_Wide_Round_Closed' : 'WindowShutters_Thin_Round_Closed'), { x: pl.x, y: floorY, z: pl.z, rotY: side === 'front' ? 0 : 180 }); }
        else { const sx = side === 'right' ? 1 : -1; addGlassPane(sub, { x: sx * (halfW + 0.02), y: floorY + 1.84, z: pl.z, w: wide ? 0.92 : 0.48, h: wide ? 1.05 : 0.95, rotY: side === 'right' ? 90 : -90, cols: wide ? 2 : 1, rows: 2 }); addBox(sub, { center: [sx * (halfW + 0.1), floorY + 1.3, pl.z], size: [0.2, 0.07, wide ? 1.18 : 0.78], bevel: 0.02, color: P.timberDark }); }
      }
    }
    // roof skeleton: ridge pole, rafter pairs, purlins, battens (+ optional tiled patch)
    const ridgeY = wallTop + ridgeRise - 0.2;
    addBeam(sub, { from: [0, ridgeY, -roofOverZ + 0.1], to: [0, ridgeY, roofOverZ - 0.1], width: 0.16, height: 0.20, bevel: 0.024, color: vary(P.timber, rnd, 0.05) });
    const xEave = roofEaveX - 0.1, yEave = wallTop - 0.15;
    const slope = (x) => ridgeY + (yEave - ridgeY) * (Math.abs(x) / xEave);
    const nR = Math.min(16, Math.max(5, Math.round((2 * roofOverZ - 0.2) / 0.82)));
    for (let i = 0; i < nR; i += 1) {
      const z = -(roofOverZ - 0.3) + i * ((2 * roofOverZ - 0.6) / (nR - 1));
      for (const sx of [-1, 1]) addBeam(sub, { from: [sx * 0.06, ridgeY - 0.06, z], to: [sx * xEave, yEave, z], width: 0.09, height: 0.13, bevel: 0.018, color: vary(P.timberLight, rnd, 0.06), up: [0, 0, 1] });
    }
    for (const frac of [0.36, 0.7]) for (const sx of [-1, 1]) {
      const x = sx * xEave * frac, y = slope(x) + 0.05;
      addBeam(sub, { from: [x, y, -roofOverZ + 0.2], to: [x, y, roofOverZ - 0.2], width: 0.08, height: 0.09, bevel: 0.012, color: vary(P.timber, rnd, 0.05) });
    }
    if (!LOD1 && halfW <= 3) for (const sx of [-1, 1]) for (let k = 1; k <= 4; k += 1) {
      const x = sx * xEave * (k * 0.2), y = slope(x) + 0.115;
      addBeam(sub, { from: [x, y, -roofOverZ + 0.25], to: [x, y, roofOverZ - 0.25], width: 0.05, height: 0.05, bevel: 0.008, color: vary(P.plankPale, rnd, 0.06) });
    }
    // tiled patch already laid (back-left corner of the roof kit)
    const patchZ = -halfD + Math.min(1.6, halfD * 0.45), patchX = Math.min(0.6, halfW * 0.4);
    if (block.tiledPatch !== false) K(sub, block.roof.name, { x: 0, y: wallTop + 0.06, z: 0 }, { filter: (c) => c[2] < patchZ && c[0] < patchX });
    // back gable truss
    for (const sx of [-1, 1]) addBeam(sub, { from: [sx * (halfW + 0.15), wallTop + 0.05, -halfD], to: [0, wallTop + ridgeRise - 0.35, -halfD], width: 0.1, height: 0.14, bevel: 0.02, color: studC(), up: [0, 0, 1] });
    addBox(sub, { center: [0, wallTop + ridgeRise * 0.38, -halfD], size: [0.12, ridgeRise * 0.72, 0.12], bevel: 0.018, color: studC() });
    SPEC.extras?.block?.(sub, rnd, block, bi, 'under');
    colliders.push(...wallBoxes(block, { gaps: doorGaps(block) }));
  });
  // scaffolding along the front (two bays wide, 3 lifts) + ladder + stacks + trestle
  const frontZ = SPEC.blocks[0].halfD;
  const scZ = frontZ + 0.9;
  const sc = (x, z, y0, h) => addBox(mesh, { center: [x, y0 + h / 2, z], size: [0.09, h, 0.09], bevel: 0.014, color: vary(P.plankPale, rnd, 0.07) });
  const hw = SPEC.scaffold?.halfW ?? Math.min(halfW + 0.25, 2.25);
  const scXs = [-hw, -hw * 0.3, hw * 0.45, hw];
  const scTop = Math.min(wallTop + 1.0, 4.7);
  for (const x of scXs) sc(x, scZ, 0.0, scTop);
  for (const y of [1.55, 3.05, scTop - 0.1].filter((v) => v < scTop + 0.01)) {
    addBeam(mesh, { from: [-hw - 0.1, y, scZ + 0.055], to: [hw + 0.1, y, scZ + 0.055], width: 0.055, height: 0.09, bevel: 0.012, color: vary(P.plankPale, rnd, 0.06) });
    addBeam(mesh, { from: [-hw - 0.1, y, scZ - 0.055], to: [hw + 0.1, y, scZ - 0.055], width: 0.055, height: 0.09, bevel: 0.012, color: vary(P.plankPale, rnd, 0.06) });
  }
  const plankN = Math.min(5, Math.round((2 * hw + 0.2) / 0.44));
  for (let i = 0; i < plankN; i += 1) addBox(mesh, { center: [-hw + 0.15 + i * ((2 * hw - 0.3) / (plankN - 1 || 1)), 3.135, scZ], size: [0.4, 0.05, 0.62], bevel: 0.012, color: vary(i % 2 ? P.plankPale : P.timberLight, rnd, 0.07) });
  addBox(mesh, { center: [-hw * 0.25, scTop - 0.015, scZ], size: [0.42, 0.05, 0.62], bevel: 0.012, color: vary(P.plankPale, rnd, 0.06) });
  addBox(mesh, { center: [-hw * 0.25 + 0.46, scTop - 0.015, scZ + 0.03], size: [0.42, 0.05, 0.62], bevel: 0.012, color: vary(P.timberLight, rnd, 0.06), basis: eulerBasis([0, 3, 0]) });
  addBeam(mesh, { from: [-hw, 0.25, scZ], to: [-hw * 0.3, 1.5, scZ], width: 0.055, height: 0.09, bevel: 0.012, color: vary(P.plankPale, rnd, 0.06), up: [0, 0, 1] });
  addBeam(mesh, { from: [hw, 0.25, scZ], to: [hw * 0.45, 1.5, scZ], width: 0.055, height: 0.09, bevel: 0.012, color: vary(P.plankPale, rnd, 0.06), up: [0, 0, 1] });
  // ladder leaning on the scaffold's left bay
  {
    const lx0 = -hw - 0.75, lx1 = -hw - 0.2, lz0 = frontZ + 1.3, lz1 = scZ + 0.02, ya = 0.02, yb = 3.08;
    for (const off of [-0.22, 0.22]) addBeam(mesh, { from: [lx0 + off, ya, lz0], to: [lx1 + off, yb, lz1], width: 0.055, height: 0.075, bevel: 0.01, color: vary(P.timber, rnd, 0.06) });
    for (let r = 1; r <= 8; r += 1) {
      const t = r / 9, px = lx0 + (lx1 - lx0) * t, py = ya + (yb - ya) * t, pz = lz0 + (lz1 - lz0) * t;
      addBeam(mesh, { from: [px - 0.22, py, pz], to: [px + 0.22, py, pz], width: 0.04, height: 0.045, bevel: 0.008, color: vary(P.timber, rnd, 0.06), up: [0, 0, 1] });
    }
  }
  // material stacks: timber on the left, bricks + mortar tub + stone pile on the right
  if (!LOD1) for (let i = 0; i < 4; i += 1) for (let j = 0; j < 2 - (i > 1 ? 1 : 0); j += 1) {
    addBeam(mesh, { from: [-hw - 0.95 + j * 0.2, 0.09 + i * 0.13, -0.6], to: [-hw - 0.35 + j * 0.2, 0.09 + i * 0.13, 1.5], width: 0.17, height: 0.115, bevel: 0.018, color: vary(i % 2 ? P.timberLight : P.plankPale, rnd, 0.07), up: [1, 0, 0] });
  }
  for (let r = 0; r < 4; r += 1) for (let k = 0; k < 3 - (r % 2); k += 1) {
    addStone(mesh, rnd, { center: [hw + 0.45 + (r % 2 ? 0.16 : 0), 0.06 + r * 0.115, -1.2 + k * 0.24], size: [0.3, 0.11, 0.22], color: mixc(P.stone[1], P.roofTile, 0.35), rotY: (rnd() - 0.5) * 8, bevel: 0.022 });
  }
  addRubblePile(mesh, rnd, { cx: hw + 0.55, cz: -2.3, rx: 0.5, rz: 0.8, count: 8, yMax: 0.42, big: 0.3, small: 0.13, darken: 0.05, tiles: 0 });
  addBarrel(mesh, rnd, hw + 0.45, -0.2, { r: 0.3, h: 0.5, rot: 0.3 });
  addLathe(mesh, { x: hw + 0.45, y: 0.5, z: -0.2, sides: 12, profile: [[0.26, 0], [0.27, 0.03]], colFn: () => hex('#9a9488'), capTop: true, capBottom: false });
  // trestle in front of the main door bay
  {
    const dx = SPEC.blocks[0].doors?.[0] ? bayCentre(SPEC.blocks[0].halfW, SPEC.blocks[0].doors[0].bay) : 0;
    addBox(mesh, { center: [dx - 0.75, 0.72, frontZ + 1.8], size: [1.5, 0.07, 0.30], bevel: 0.018, color: vary(P.plankPale, rnd, 0.06), basis: eulerBasis([0, 12, 0]) });
    addBeam(mesh, { from: [dx - 1.35, 0.02, frontZ + 1.77], to: [dx - 1.15, 0.72, frontZ + 1.8], width: 0.06, height: 0.08, bevel: 0.012, color: P.timber, up: [0, 0, 1] });
    addBeam(mesh, { from: [dx - 0.15, 0.02, frontZ + 1.77], to: [dx - 0.35, 0.72, frontZ + 1.8], width: 0.06, height: 0.08, bevel: 0.012, color: P.timber, up: [0, 0, 1] });
  }
  SPEC.extras?.under?.(mesh, rnd);
  // scaffold collider + stacks
  const scTopY = 4.5;
  colliders.push({ center: [0.15, +(scTopY / 2).toFixed(3), +(frontZ + 1.0).toFixed(3)], size: [+(2 * hw + 1.2).toFixed(3), scTopY, 0.9] });
  colliders.push({ center: [+(-hw - 0.6).toFixed(3), 0.45, 0.45], size: [0.9, 0.9, 2.3] });
  colliders.push({ center: [+(hw + 0.55).toFixed(3), 0.45, -1.6], size: [1.0, 0.9, 2.0] });
  return { mesh, colliders, height: 0 };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// PUBLIC: build one state of a SPEC
// ═════════════════════════════════════════════════════════════════════════════════════════════
export function buildState(spec, state, { lod1 = false, stats = null } = {}) {
  LOD1 = lod1; LOD.simple = lod1; SPEC = spec; STATS = null; TINT = null;
  PROF = stats ? [] : null;
  setPalette(spec.palette);
  const mesh = new ColourMesh();
  const rnd = rng((spec.seed ?? 101) + (state === 'damaged' ? 101 : state === 'destroyed' ? 202 : state === 'under_construction' ? 303 : 0));
  let res;
  if (state === 'intact') res = buildIntact(mesh, rnd);
  else if (state === 'damaged') res = buildDamaged(mesh, rnd);
  else if (state === 'destroyed') res = buildDestroyed(mesh, rnd);
  else if (state === 'under_construction') res = buildUnderConstruction(mesh, rnd);
  else throw new Error(`unknown state ${state}`);
  // clamp anything that pokes under the ground plane back to y = 0
  for (const t of mesh.tris) for (const p of t.v) if (p[1] < 0) p[1] = 0;
  const b = meshBounds(mesh);
  return { mesh, colliders: res.colliders, bounds: b, tris: mesh.tris.length };
}

export { writeColourGlb, gltfpack, meshBounds, readGlb } from '../../gate/lib_gate.mjs';
export { addBox, addBeam, addSpike, addBlob, addTube, addCrystal, eulerBasis, hex, mixc, scalec } from '../../gate/lib_gate.mjs';
void statsMark; void mark; void _meshRef; void curLevelBase; void kitTris; void addCrystal;
