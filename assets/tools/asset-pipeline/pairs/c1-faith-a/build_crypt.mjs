#!/usr/bin/env node
// build_crypt.mjs - Pair C Wave 2: CRYPT (stone mausoleum, gabled, heavy arched doorway + iron gate;
// 4 swap-in-place states + LOD1). Footprint ~6.0 x 7.5 m, height ~5.8 m. Budget 15 000 tris / state.
//
//   node assets/tools/asset-pipeline/pairs/c1-faith-a/build_crypt.mjs [--no-lod]
import {
  ColourMesh, P, addBox, addBeam, addBlob, addSpike, addDiamond, addCross, addRubblePile, addLathe, addStone,
  addLadder, addScaffoldX, addScaffoldZ, addSiteStacks, addRectPlinth, addSlabRoof, addButtress, addMasonryCourse,
  addWeatherStreaks, addAtticShade, addRuinWall, addSlateHeap, addMesh,
  clamp01, smooth, pick, vary, hex, mixc, scalec, hash3, rng, eulerBasis, applyBasis, vadd, vsub, vmul, vlen, DEG, setLod1, runBuilding, getLod1,
} from './lib_faith.mjs';
import {
  sootAt, pickMasonry, mBlock, addGablePrism, addGableBlocks, addUrn, addUrnShards, addBollard, addIronLantern,
  addLanternPedestal, addGateLeaf, addSlateGableRoof, mulBasis,
} from './lib_wave2.mjs';

const ASSET_ID = 'crypt';
const halfW = 2.6, halfD = 2.8;               // 5.2 x 5.6 m wall rectangle
const floorY = 0.36, wallTop = 3.30, rise = 1.75, ridge = wallTop + rise; // 5.05
const courseH = 0.42, wallT = 0.44, quoin = 0.55, blocks = 4;
const DOOR_HALF = 0.75, JAMB_W = 0.24;
const SPRING_Y = floorY + 1.82;               // 2.18 (spring line of the arch)
const ARCH_R = 0.99;                          // outer radius of masonry opening / voussoir ring
const OVX = 0.28, OVZ_F = 0.40, OVZ_B = 0.32;
const TILE_COLS = 9, TILE_ROWS = 6;
const RUN = halfW + OVX;                      // 2.88 eave half-width
const EAVE_Y = wallTop - 0.28;                // 3.02
const DROP = ridge - EAVE_Y;                  // 2.03
const Z0 = -halfD - OVZ_B, Z1 = halfD + OVZ_F;
const AREA_SOOT_DMG = [
  { point: [1.15, ridge - (1.15 / RUN) * DROP, 0.55], r: 2.5, strength: 1 },
  { point: [halfW + 0.05, 1.35, 1.75], r: 1.9, strength: 0.95 },
];
const AREA_SOOT_DEST = [
  { point: [1.1, 2.0, 0.6], r: 2.8, strength: 0.8 },
  { point: [halfW, 1.1, 1.8], r: 2.2, strength: 0.7 },
];

// ─── wall shell: masonry courses on back/left/right (addMasonryCourse skips front) ──────────
function addShell(mesh, rnd, { courses = 7, skipSide = null, darkenFn = null } = {}) {
  for (let i = 0; i < courses; i += 1) {
    const y = floorY + i * courseH, ym = y + courseH / 2;
    addMasonryCourse(mesh, rnd, {
      cx: 0, cz: 0, halfX: halfW, halfZ: halfD, y, courseH, wallT, quoin, blocks,
      bevelled: false, quoinBevel: true, splitChance: 0.06,
      darken: darkenFn ? darkenFn(ym) : 0,
      skip: (side, ymid, k) => (side === 'front' ? true : (skipSide ? skipSide(side, ymid, k) : false)),
    });
  }
}
function addWallSlabs(mesh, { skipFront = false, soot = null, h = wallTop } = {}) {
  const c = mixc(P.stone[1], P.stone[0], 0.45);
  const col = (p) => sootAt(c, p, soot);
  if (!skipFront) {
    addBox(mesh, { center: [0, h / 2, -halfD + wallT / 2], size: [2 * halfW, h, wallT], bevel: 0, color: col([0, 1.5, -halfD]) });
    addBox(mesh, { center: [-halfW + wallT / 2, h / 2, 0], size: [wallT, h, 2 * halfD], bevel: 0, color: scalec(col([-halfW, 1.5, 0]), 0.9) });
    addBox(mesh, { center: [halfW - wallT / 2, h / 2, 0], size: [wallT, h, 2 * halfD], bevel: 0, color: scalec(col([halfW, 1.5, 0]), 0.86) });
    addBox(mesh, { center: [-(halfW + DOOR_HALF + 0.12) / 2 - 0.05, h / 2, halfD - wallT / 2], size: [halfW - DOOR_HALF - 0.22, h, wallT], bevel: 0, color: col([-1.6, 1.5, halfD]) });
    addBox(mesh, { center: [(halfW + DOOR_HALF + 0.12) / 2 + 0.05, h / 2, halfD - wallT / 2], size: [halfW - DOOR_HALF - 0.22, h, wallT], bevel: 0, color: col([1.6, 1.5, halfD]) });
    addBox(mesh, { center: [0, SPRING_Y + 0.5, halfD - wallT / 2], size: [2 * DOOR_HALF + 0.6, h - SPRING_Y - 0.45, wallT], bevel: 0, color: col([0, 2.8, halfD]) });
  }
  // far-LOD masonry cues: three dark mortar band lines + lighter corner quoin strips so walls
  // never read as blank slabs at 45 m+
  const bandC = mixc(P.mortar, P.stoneDark, 0.4);
  for (const y of [floorY + 1.05, floorY + 1.89, wallTop - 0.2]) {
    addBox(mesh, { center: [0, y, -halfD - 0.012], size: [2 * halfW, 0.055, 0.03], bevel: 0, color: bandC });
    addBox(mesh, { center: [-halfW - 0.012, y, 0], size: [0.03, 0.055, 2 * halfD], bevel: 0, color: bandC });
    addBox(mesh, { center: [halfW + 0.012, y, 0], size: [0.03, 0.055, 2 * halfD], bevel: 0, color: bandC });
    if (!skipFront) {
      addBox(mesh, { center: [-(halfW + DOOR_HALF) / 2 - 0.08, y, halfD + 0.012], size: [halfW - DOOR_HALF - 0.14, 0.055, 0.03], bevel: 0, color: bandC });
      addBox(mesh, { center: [(halfW + DOOR_HALF) / 2 + 0.08, y, halfD + 0.012], size: [halfW - DOOR_HALF - 0.14, 0.055, 0.03], bevel: 0, color: bandC });
    }
  }
  const qC = mixc(P.stone[2], P.stoneLight, 0.3);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    addBox(mesh, { center: [sx * (halfW - 0.2), h / 2, sz * (halfD - 0.2)], size: [0.42, h, 0.42], bevel: 0, color: sootAt(qC, [sx * halfW, h / 2, sz * halfD], soot) });
  }
}

// ─── dark mortar backing shell (LOD0 only) so joints read and hollow never shows sky ────────
function addBacking(mesh) {
  if (getLod1()) return;
  const mc = mixc(P.mortar, P.stoneDark, 0.5);
  const h = wallTop - floorY, yc = (floorY + wallTop) / 2;
  addBox(mesh, { center: [0, yc, -halfD + wallT - 0.035], size: [2 * halfW - 0.1, h, 0.07], bevel: 0, color: mc });
  addBox(mesh, { center: [-halfW + wallT - 0.035, yc, 0], size: [0.07, h, 2 * halfD - 0.1], bevel: 0, color: scalec(mc, 0.82) });
  addBox(mesh, { center: [halfW - wallT + 0.035, yc, 0], size: [0.07, h, 2 * halfD - 0.1], bevel: 0, color: scalec(mc, 0.94) });
  // front backing panels either side of the doorway + header over the arch apex
  const fz = halfD - wallT + 0.035;
  for (const sx of [-1, 1]) addBox(mesh, { center: [sx * (1.02 + (halfW - 1.02) / 2), yc, fz], size: [halfW - 1.02, h, 0.07], bevel: 0, color: sx > 0 ? scalec(mc, 0.94) : mc });
  addBox(mesh, { center: [0, wallTop - 0.05, fz], size: [2.1, 0.10, 0.07], bevel: 0, color: mc });
  // dark interior floor slab (visible through the open gate)
  addBox(mesh, { center: [0, floorY - 0.015, 0], size: [2 * halfW - 2 * wallT + 0.1, 0.05, 2 * halfD - 2 * wallT + 0.1], bevel: 0, color: mixc(P.stoneDark, P.soot, 0.45) });
}

function frontOpenHalf(ym) {
  if (ym < SPRING_Y) return ARCH_R + 0.03;
  const dy = ym - SPRING_Y;
  return dy < ARCH_R ? Math.sqrt(Math.max(0, ARCH_R * ARCH_R - dy * dy)) : 0;
}
// ─── custom masonry front wall with arched opening (LOD0) / blocks between quoins ───────────
function addFrontMasonry(mesh, rnd, { courses = 7, soot = null, darken = 0.04, skipBlock = null } = {}) {
  if (getLod1()) return;
  const inner = halfW - quoin; // 2.05
  for (let i = 0; i < courses; i += 1) {
    const y0 = floorY + i * courseH, ym = y0 + courseH / 2;
    const open = frontOpenHalf(ym);
    for (const sx of [-1, 1]) {
      const a = sx < 0 ? -inner : open, b = sx < 0 ? -open : inner;
      const len = b - a;
      if (len < 0.16) continue;
      const n = Math.max(1, Math.round(len / 0.62));
      const bw = len / n;
      for (let k = 0; k < n; k += 1) {
        const xc = a + (k + 0.5) * bw;
        if (skipBlock && skipBlock(xc, ym, sx, k)) continue;
        const c = pickMasonry(rnd, darken, soot, [xc, ym, halfD]);
        addStone(mesh, rnd, { center: [xc + (rnd() - 0.5) * 0.02, ym, halfD - wallT / 2 - (rnd() < 0.28 ? 0.018 : 0)], size: [bw - 0.05, courseH - 0.05, wallT * (0.95 + rnd() * 0.09)], color: c, bevel: 0.024, rotY: (rnd() - 0.5) * 1.2 });
      }
    }
  }
  // capstone closing the top of the arch (above the outer arch apex 3.17)
  const cc = pickMasonry(rnd, darken, soot, [0, 3.24, halfD]);
  addBox(mesh, { center: [0, 3.235, halfD - wallT / 2 + 0.005], size: [1.16, 0.115, wallT + 0.02], bevel: 0.024, color: mixc(cc, P.stoneLight, 0.22), edgeColor: scalec(cc, 1.16) });
}

// ─── heavy arched stone doorway (jambs + 9 voussoirs + keystone) ────────────────────────────
function addDoorArch(mesh, rnd, { soot = null, darken = 0.04 } = {}) {
  if (getLod1()) {
    for (const sx of [-1, 1]) addBox(mesh, { center: [sx * (DOOR_HALF + 0.12), floorY + 0.91, halfD - 0.2], size: [0.24, 1.82, 0.46], bevel: 0, color: mixc(P.stone[1], P.stone[0], 0.4) });
    for (let i = 0; i < 3; i += 1) {
      const th = ((i + 0.5) / 3) * Math.PI;
      addBox(mesh, { center: [Math.cos(th) * 0.87, SPRING_Y + Math.sin(th) * 0.87, halfD - 0.2], size: [0.3, 0.62, 0.46], bevel: 0, color: mixc(P.stone[2], P.stone[0], 0.4), basis: eulerBasis([0, 0, th / DEG]) });
    }
    return;
  }
  const hs = [0.34, 0.36, 0.38, 0.38, 0.36];
  for (const sx of [-1, 1]) {
    let y = floorY;
    for (let k = 0; k < hs.length; k += 1) {
      const hh = hs[k], ym = y + hh / 2;
      const w = JAMB_W + (k === 0 ? 0.06 : 0) + (k === hs.length - 1 ? 0.03 : 0);
      const x = sx * (DOOR_HALF + w / 2 + (k === 0 ? 0.02 : 0));
      const c = pickMasonry(rnd, darken + (k === 0 ? 0.04 : 0), soot, [x, ym, halfD + 0.02]);
      addStone(mesh, rnd, { center: [x, ym, halfD - 0.2 + (k % 2 ? 0.02 : 0)], size: [w, hh - 0.03, 0.50], color: mixc(c, k === 0 ? P.stone[2] : c, 0.12), bevel: 0.03, rotY: (rnd() - 0.5) * 1.4 });
      y += hh;
    }
  }
  const n = 9;
  for (let i = 0; i < n; i += 1) {
    const th = ((i + 0.5) / n) * Math.PI;
    const px = Math.cos(th) * 0.87, py = SPRING_Y + Math.sin(th) * 0.87;
    const ks = i === Math.floor(n / 2);
    let c = pickMasonry(rnd, darken, soot, [px, py, halfD + 0.04]);
    c = ks ? mixc(c, P.stoneLight, 0.38) : (i % 2 ? mixc(c, P.stoneLight, 0.16) : c);
    addBox(mesh, {
      center: [px, py, halfD - 0.19], size: [ks ? 0.36 : 0.30, ks ? 0.42 : 0.35, ks ? 0.56 : 0.50], bevel: 0.032,
      color: c, edgeColor: scalec(c, 1.14), basis: eulerBasis([0, 0, th / DEG]),
    });
  }
}

// ─── carved rune / emblem plaque in the front gable (roundel) ───────────────────────────────
function addEmblemPlaque(mesh, rnd, { soot = null, chipped = false } = {}) {
  const cy = wallTop + 0.76, zf = halfD + 0.055;
  if (getLod1()) {
    addBox(mesh, { center: [0, cy, zf], size: [0.88, 0.88, 0.08], bevel: 0, color: mixc(P.stone[2], P.stoneLight, 0.25), basis: eulerBasis([0, 0, 45]) });
    addBox(mesh, { center: [0, cy, zf + 0.03], size: [0.16, 0.6, 0.08], bevel: 0, color: P.gold });
    addBox(mesh, { center: [0, cy + 0.08, zf + 0.03], size: [0.42, 0.13, 0.08], bevel: 0, color: P.gold });
    return;
  }
  const r = 0.44;
  const discC = mixc(mixc(P.stoneDark, P.slateDark, 0.45), P.char, 0.15);
  // recessed dark disc (both windings so it reads from front)
  const pts = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return [Math.cos(a) * r, cy + Math.sin(a) * r, zf - 0.01]; });
  for (let i = 0; i < 12; i += 1) { mesh.tri([0, cy, zf - 0.01], pts[i], pts[(i + 1) % 12], discC); mesh.tri([0, cy, zf - 0.01], pts[(i + 1) % 12], pts[i], scalec(discC, 0.8)); }
  // stone ring (10 wedge blocks; chipped state loses two on the lower right)
  for (let i = 0; i < 10; i += 1) {
    if (chipped && (i === 0 || i === 1)) continue;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 10;
    const c = pickMasonry(rnd, 0.05, soot, [Math.cos(a) * 0.5, cy + Math.sin(a) * 0.5, zf]);
    addBox(mesh, { center: [Math.cos(a) * 0.515, cy + Math.sin(a) * 0.515, zf - 0.01], size: [0.21, 0.17, 0.16], bevel: 0.024, color: mixc(c, P.stoneLight, 0.2), edgeColor: scalec(c, 1.18), basis: eulerBasis([0, 0, (a * 180) / Math.PI]) });
  }
  // carved rune emblem: gold/stone-light cross + chevron strokes (weathered inlay)
  const inl = mixc(P.gold, P.goldDark, 0.35);
  addBox(mesh, { center: [0, cy + 0.03, zf + 0.025], size: [0.10, 0.54, 0.07], bevel: 0.018, color: inl, edgeColor: P.goldLight });
  addBox(mesh, { center: [0, cy + 0.10, zf + 0.03], size: [0.38, 0.095, 0.07], bevel: 0.018, color: inl, edgeColor: P.goldLight });
  for (const sx of [-1, 1]) {
    addBox(mesh, { center: [sx * 0.16, cy - 0.21, zf + 0.025], size: [0.09, 0.24, 0.06], bevel: 0.012, color: mixc(P.stoneLight, P.gold, 0.35), basis: eulerBasis([0, 0, sx * 34]) });
    addBox(mesh, { center: [sx * 0.185, cy - 0.32, zf + 0.025], size: [0.075, 0.16, 0.055], bevel: 0.01, color: mixc(P.stoneLight, P.gold, 0.35), basis: eulerBasis([0, 0, -sx * 30]) });
  }
  if (chipped) {
    // dark crack across the lower disc + a fallen ring chip stub
    addBeam(mesh, { from: [-0.30, cy - 0.28, zf + 0.045], to: [0.12, cy - 0.06, zf + 0.045], width: 0.045, height: 0.03, bevel: 0, color: P.soot });
    addBeam(mesh, { from: [0.06, cy - 0.1, zf + 0.045], to: [0.34, cy + 0.08, zf + 0.045], width: 0.035, height: 0.03, bevel: 0, color: P.soot });
  }
}

// ─── slate roof + trim + gables + finial cross ──────────────────────────────────────────────
function addRoof(mesh, rnd, { hole = null, soot = null, skipRidge = null } = {}) {
  const info = addSlateGableRoof(mesh, rnd, { halfW, halfD, wallTop, ridge, ovx: OVX, ovzF: OVZ_F, ovzB: OVZ_B, tileRows: TILE_ROWS, tileCols: TILE_COLS, hole, soot, skipRidge });
  // stone cross finial at the front ridge end
  const zF = Z1 - 0.12;
  if (hole && Math.abs(zF - hole.z) < hole.rz) { /* still keep finial; hole is mid-slope */ }
  addBox(mesh, { center: [0, ridge + 0.2, zF], size: [0.30, 0.20, 0.30], bevel: 0.03, color: mixc(P.stone[2], P.stoneLight, 0.2) });
  addCross(mesh, { x: 0, y: ridge + 0.30, z: zF, h: 0.62, w: 0.36, thick: 0.11, color: mixc(P.stone[2], P.stoneLight, 0.3), edgeColor: P.stoneLight, boss: false });
  return info;
}

// ─── roof skeleton + slate patch + arch centering (UC) ──────────────────────────────────────
function addSlatePatch(mesh, rnd, { sx = -1, rStart = 0, rEnd = 3, cStart = 0, cEnd = 4, soot = null } = {}) {
  const slopeLen = Math.hypot(RUN, DROP), angDeg = Math.atan2(DROP, RUN) / DEG;
  const tileL = (Z1 - Z0) / TILE_COLS;
  const basis = eulerBasis([0, 0, sx * angDeg]);
  for (let r = rStart; r < rEnd; r += 1) {
    const t = (r + 0.5) / TILE_ROWS;
    const cx = sx * t * RUN, cy = ridge + 0.07 - t * DROP;
    for (let j = cStart; j < cEnd; j += 1) {
      const z = Z0 + (j + 0.5) * tileL;
      if (getLod1()) { if (r !== rStart || j !== cStart) continue; }
      const h = hash3(r * 2.3 + sx * 5.1, j * 1.9 + 0.7, 3.4);
      let c = mixc(P.slateDark, P.slate, 0.34 + 0.55 * h);
      c = mixc(c, P.slateLight, 0.08 + 0.24 * hash3(j * 2.1, r * 1.3, 7.7));
      if (soot) c = sootAt(c, [cx, cy, z], soot);
      addBox(mesh, { center: [cx, cy + (r % 2) * 0.03, z], size: [(slopeLen / TILE_ROWS) * 1.17, 0.062, tileL - 0.038], bevel: 0, color: ({ axis, s }) => (axis === 1 ? scalec(c, s > 0 ? 1.16 : 0.66) : c), basis });
    }
  }
}
function addRoofSkeleton(mesh, rnd) {
  const timber = (p) => vary(mixc(P.timber, P.timberLight, 0.25), rnd, 0.07);
  if (getLod1()) {
    addBox(mesh, { center: [0, ridge - 0.14, (Z0 + Z1) / 2], size: [0.18, 0.22, Z1 - Z0], bevel: 0, color: P.timber });
    for (const z of [-2.4, -0.8, 0.8, 2.4]) for (const sx of [-1, 1]) addBox(mesh, { center: [sx * RUN * 0.5, (ridge + EAVE_Y) / 2 - 0.12, z], size: [Math.hypot(RUN, DROP), 0.11, 0.11], bevel: 0, color: P.timber, basis: eulerBasis([0, 0, sx * Math.atan2(DROP, RUN) / DEG]) });
    addSlatePatch(mesh, rnd, { sx: -1, rStart: 0, rEnd: 3, cStart: 0, cEnd: 4 });
    return;
  }
  const ang = Math.atan2(DROP, RUN) / DEG;
  // ridge pole
  addBeam(mesh, { from: [0, ridge - 0.14, Z0 + 0.05], to: [0, ridge - 0.14, Z1 - 0.05], width: 0.17, height: 0.22, bevel: 0.025, color: timber() });
  // rafter pairs
  const zs = [-2.55, -1.55, -0.55, 0.45, 1.45, 2.45];
  for (const z of zs) for (const sx of [-1, 1]) {
    addBeam(mesh, { from: [sx * 0.05, ridge - 0.16, z], to: [sx * RUN, EAVE_Y + 0.02, z], width: 0.095, height: 0.135, bevel: 0.018, color: timber(), up: [0, 0, 1] });
  }
  // purlins + battens on the right slope (left slope mostly covered by the slate patch)
  for (const sx of [-1, 1]) {
    for (const frac of [0.36, 0.72]) {
      const x = sx * RUN * frac, y = ridge - frac * DROP + 0.02;
      addBeam(mesh, { from: [x, y, Z0 + 0.1], to: [x, y, Z1 - 0.1], width: 0.075, height: 0.095, bevel: 0.012, color: timber() });
    }
  }
  for (const sx of [-1, 1]) for (let k = 1; k <= 3; k += 1) {
    if (sx < 0 && k < 3) continue;
    const frac = k * 0.24, x = sx * RUN * frac, y = ridge - frac * DROP + 0.075;
    addBeam(mesh, { from: [x, y, sx < 0 ? -0.95 : Z0 + 0.1], to: [x, y, Z1 - 0.1], width: 0.05, height: 0.05, bevel: 0.008, color: vary(P.plankPale, rnd, 0.07) });
  }
  // gable trusses at front & back
  for (const sz of [-1, 1]) {
    const z = sz * halfD;
    for (const sx of [-1, 1]) addBeam(mesh, { from: [0, ridge - 0.1, z], to: [sx * (halfW + 0.08), wallTop - 0.02, z], width: 0.12, height: 0.16, bevel: 0.02, color: timber(), up: [0, 0, 1] });
    addBox(mesh, { center: [0, wallTop + 0.78, z], size: [0.13, 1.62, 0.13], bevel: 0.02, color: timber() });
    addBeam(mesh, { from: [-1.45, wallTop + 0.62, z], to: [1.45, wallTop + 0.62, z], width: 0.1, height: 0.12, bevel: 0.016, color: timber() });
  }
  // slate patch (back-left upper quadrant) + a couple of battens under it
  addSlatePatch(mesh, rnd, { sx: -1, rStart: 0, rEnd: 3, cStart: 0, cEnd: 4 });
  for (const frac of [0.14, 0.5]) {
    const x = -RUN * frac, y = ridge - frac * DROP + 0.09;
    addBeam(mesh, { from: [x, y, Z0 + 0.08], to: [x, y, Z0 + 0.1 + (Z1 - Z0) * 0.44], width: 0.05, height: 0.05, bevel: 0.008, color: vary(P.plankPale, rnd, 0.07) });
  }
}
/** Timber arch centering under the future doorway arch (UC). */
function addArchCentering(mesh, rnd) {
  const tc = () => vary(P.timberLight, rnd, 0.07);
  if (getLod1()) {
    for (const sx of [-1, 1]) addBox(mesh, { center: [sx * 0.74, floorY + 0.86, halfD - 0.2], size: [0.14, 1.72, 0.16], bevel: 0, color: P.timberLight });
    for (const sx of [-1, 1]) addBox(mesh, { center: [sx * 0.37, SPRING_Y + 0.48, halfD - 0.2], size: [0.86, 0.14, 0.16], bevel: 0, color: P.timberLight, basis: eulerBasis([0, 0, sx * 34]) });
    return;
  }
  for (const sx of [-1, 1]) {
    addBox(mesh, { center: [sx * 0.74, floorY + 0.86, halfD - 0.2], size: [0.11, 1.72, 0.13], bevel: 0.018, color: tc() });
    addBeam(mesh, { from: [sx * 0.74, floorY + 0.72, halfD - 0.2], to: [sx * 1.12, floorY + 0.02, halfD + 0.28], width: 0.085, height: 0.1, bevel: 0.014, color: tc(), up: [0, 0, 1] });
  }
  const n = 7;
  for (let i = 0; i < n; i += 1) {
    const a0 = ((i + 0.06) / n) * Math.PI, a1 = ((i + 0.94) / n) * Math.PI;
    const p0 = [Math.cos(a0) * 0.72, SPRING_Y + Math.sin(a0) * 0.72 - 0.02, halfD - 0.2];
    const p1 = [Math.cos(a1) * 0.72, SPRING_Y + Math.sin(a1) * 0.72 - 0.02, halfD - 0.2];
    addBeam(mesh, { from: p0, to: p1, width: 0.09, height: 0.13, bevel: 0.014, color: tc(), up: [0, 0, 1] });
  }
  addBeam(mesh, { from: [-0.7, floorY + 1.25, halfD - 0.2], to: [0.7, floorY + 1.25, halfD - 0.2], width: 0.085, height: 0.1, bevel: 0.014, color: tc() });
}

// ─── door leaf / steps / urns / pedestal / bollards ──────────────────────────────────────────
function addSteps(mesh, rnd, { broken = false, soot = null } = {}) {
  if (getLod1()) {
    addBox(mesh, { center: [0, 0.125, halfD + 0.2], size: [2.35, 0.25, 0.4], bevel: 0, color: mixc(P.stone[1], P.stone[2], 0.4) });
    addBox(mesh, { center: [0, 0.065, halfD + 0.54], size: [2.75, 0.13, 0.36], bevel: 0, color: mixc(P.stone[1], P.stone[0], 0.4) });
    return;
  }
  const c1 = sootAt(vary(mixc(P.stone[2], P.stone[1], 0.4), rnd, 0.06), [0, 0.2, halfD + 0.2], soot);
  if (broken) {
    // chipped front steps: left half of upper step survives + loose tread blocks
    for (let i = 0; i < 3; i += 1) addStone(mesh, rnd, { center: [-0.95 + i * 0.62, 0.125, halfD + 0.2], size: [0.58, 0.24, 0.39], color: pickMasonry(rnd, 0.12, soot, [-0.9 + i * 0.62, 0.2, halfD + 0.2]), bevel: 0.03, rotY: (rnd() - 0.5) * 3 });
    for (let i = 0; i < 2; i += 1) addBox(mesh, { center: [-0.75 + i * 1.2, 0.065, halfD + 0.54], size: [1.1, 0.13, 0.36], bevel: 0.03, color: mixc(c1, P.stone[1], 0.4), basis: eulerBasis([0, (rnd() - 0.5) * 5, 0]) });
    return;
  }
  addBox(mesh, { center: [0, 0.125, halfD + 0.2], size: [2.35, 0.25, 0.4], bevel: 0.032, color: c1, edgeColor: scalec(c1, 1.12) });
  addBox(mesh, { center: [0, 0.065, halfD + 0.54], size: [2.75, 0.13, 0.36], bevel: 0.032, color: sootAt(vary(mixc(P.step, P.stone[1], 0.4), rnd, 0.05), [0, 0.1, halfD + 0.5], soot), edgeColor: scalec(c1, 1.1) });
}
function addUrnOnPedestal(mesh, rnd, { x, z, soot = null, darken = 0.05, broken = false } = {}) {
  const c = pickMasonry(rnd, darken + 0.05, soot, [x, 0.2, z]);
  addStone(mesh, rnd, { center: [x, 0.19, z], size: [0.48, 0.38, 0.48], color: c, bevel: 0.032 });
  addBox(mesh, { center: [x, 0.40, z], size: [0.40, 0.09, 0.40], bevel: 0.025, color: mixc(c, P.stoneLight, 0.2) });
  addUrn(mesh, rnd, { x, y: 0.44, z, s: 0.98, darken: darken + 0.05, broken, soot });
}
function addDoorThreshold(mesh, rnd) {
  if (getLod1()) return;
  addBox(mesh, { center: [0, floorY - 0.02, halfD - 0.05], size: [1.5, 0.05, 0.26], bevel: 0.02, color: mixc(P.stoneDark, P.iron, 0.35) });
  addBox(mesh, { center: [0, floorY + 0.01, halfD - 0.02], size: [1.42, 0.028, 0.07], bevel: 0.008, color: P.iron, edgeColor: P.ironLight });
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
function buildIntact() {
  const mesh = new ColourMesh(); const rnd = rng(5101);
  addRectPlinth(mesh, rnd, { x0: -halfW - 0.1, x1: halfW + 0.1, z0: -halfD - 0.1, z1: halfD + 0.1, h: floorY, skip: (side, along) => side === 'front' && Math.abs(along) < 1.02, gapMask: (side, along) => side === 'front' && (along === null || Math.abs(along) < 1.02), blockW: 0.9, darken: 0.02 });
  addSteps(mesh, rnd);
  addDoorThreshold(mesh, rnd);
  addBacking(mesh);
  if (getLod1()) addWallSlabs(mesh); else { addShell(mesh, rnd); addFrontMasonry(mesh, rnd); }
  addDoorArch(mesh, rnd);
  addGableBlocks(mesh, rnd, { zFace: halfD, halfW, wallTop, rise, rows: 4, thick: wallT + 0.01, dir: 1, blockW: 0.76, seed: 1 });
  addGableBlocks(mesh, rnd, { zFace: -halfD, halfW, wallTop, rise, rows: 4, thick: wallT + 0.01, dir: -1, blockW: 0.76, seed: 2 });
  addEmblemPlaque(mesh, rnd);
  addRoof(mesh, rnd);
  // corner buttresses
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) addButtress(mesh, rnd, { x: sx * halfW, z: sz * halfD, sx, sz, h: 2.95, w: 0.56, d: 0.56 });
  if (!getLod1()) addWeatherStreaks(mesh, { halfX: halfW, halfZ: halfD, ys: [wallTop - 0.22], perFace: 2, len: 0.95, width: 0.11 });
  // iron double gate swung open inward (walkable threshold)
  addGateLeaf(mesh, rnd, { hinge: [-0.74, floorY + 0.05, halfD - 0.12], w: 0.74, h: 2.32, yaw: 84 });
  addGateLeaf(mesh, rnd, { hinge: [0.74, floorY + 0.05, halfD - 0.12], w: 0.74, h: 2.32, yaw: 96 });
  // urns on pedestals flanking the steps + lantern on its plinth (right) + low bollards
  addUrnOnPedestal(mesh, rnd, { x: -1.86, z: 3.24 });
  addUrnOnPedestal(mesh, rnd, { x: 1.86, z: 3.24 });
  addLanternPedestal(mesh, rnd, { x: 2.62, z: 3.28, h: 0.95 });
  for (const [bx, bz] of [[-1.55, 3.74], [1.55, 3.74], [-1.55, 4.12], [1.55, 4.12]]) addBollard(mesh, rnd, { x: bx, z: bz });
  // interior: two stone sarcophagi along the side aisles (out of the walkway)
  if (!getLod1()) {
    for (const sx of [-1, 1]) {
      const c = pickMasonry(rnd, 0.22, null, null);
      addBox(mesh, { center: [sx * 1.65, floorY + 0.3, -0.7], size: [0.84, 0.58, 2.1], bevel: 0.03, color: c, edgeColor: scalec(c, 1.14) });
      addBox(mesh, { center: [sx * 1.65, floorY + 0.65, -0.7], size: [0.94, 0.14, 2.24], bevel: 0.03, color: mixc(c, P.stoneLight, 0.25), edgeColor: P.stoneLight });
      addCross(mesh, { x: sx * 1.65, y: floorY + 0.72, z: -0.7, h: 0.36, w: 0.22, thick: 0.055, color: P.stone[2], edgeColor: P.stoneLight, rot: [90, 0, 0], boss: false });
    }
  } else {
    addBox(mesh, { center: [1.65, floorY + 0.35, -0.7], size: [0.84, 0.7, 2.1], bevel: 0, color: P.stone[1] });
    addBox(mesh, { center: [-1.65, floorY + 0.35, -0.7], size: [0.84, 0.7, 2.1], bevel: 0, color: P.stone[1] });
  }
  return {
    mesh,
    colliders: [
      { center: [0, 1.8, -halfD + 0.22], size: [2 * halfW + 0.12, 3.6, 0.56] },       // back wall
      { center: [-halfW + 0.16, 1.8, 0], size: [0.66, 3.6, 2 * halfD + 0.1] },        // left wall + buttresses
      { center: [halfW - 0.16, 1.8, 0], size: [0.66, 3.6, 2 * halfD + 0.1] },         // right wall
      { center: [-(halfW + 0.93) / 2, 1.8, halfD - 0.2], size: [halfW - 0.63, 3.6, 0.54] },  // front left of door (x -2.75..-0.78)
      { center: [(halfW + 0.93) / 2, 1.8, halfD - 0.2], size: [halfW - 0.63, 3.6, 0.54] },   // front right of door (x 0.78..2.75)
      { center: [1.65, 0.75, -0.7], size: [0.92, 1.5, 2.2] },                          // right sarcophagus
    ],
  };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
function buildDamaged() {
  const mesh = new ColourMesh(); const rnd = rng(5202);
  const hole = { x: 1.15, z: 0.55, rx: 1.28, rz: 1.45 };
  addRectPlinth(mesh, rnd, { x0: -halfW - 0.1, x1: halfW + 0.1, z0: -halfD - 0.1, z1: halfD + 0.1, h: floorY, skip: (side, along) => (side === 'front' && Math.abs(along) < 1.02) || (side === 'right' && Math.abs(along - 1.5) < 0.4), gapMask: (side, along) => side === 'front' && (along === null || Math.abs(along) < 1.02), blockW: 0.9, darken: 0.14 });
  addSteps(mesh, rnd, { soot: AREA_SOOT_DMG });
  addDoorThreshold(mesh, rnd);
  addBacking(mesh);
  if (getLod1()) {
    addWallSlabs(mesh, { soot: AREA_SOOT_DMG });
    // far-LOD damage cues: dark roof-hole patch (in roof helper) + crack/soot dark patch on the right face
    addBox(mesh, { center: [halfW + 0.005, 1.55, 1.85], size: [0.06, 1.9, 1.25], bevel: 0, color: mixc(P.soot, P.char, 0.35) });
    addBox(mesh, { center: [halfW - 0.4, 1.5, 1.85], size: [0.75, 1.2, 1.15], bevel: 0, color: mixc(P.stone[1], P.char, 0.45) });
  } else {
    const darkR = (y) => 0.04 + 0.2 * smooth(0.7, 2.4, y) * smooth(2.9, 1.3, y) + 0.12 * smooth(2.0, 3.1, y);
    addShell(mesh, rnd, {
      darkenFn: (ym) => 0.2 * smooth(1.0, 2.8, ym) * (0.6 + 0.4 * hash3(ym * 2.1, 4.3, 1.7)),
      skipSide: (side, ym, k) => {
        // narrow ragged crack on the front-most right wall bay (not a wide breach)
        if (side !== 'right') return false;
        if (k === 3 && ym > 0.9 && ym < 2.6) return hash3(ym * 3.1, 7.7, 1.3) > 0.3;
        if (k === 2 && ym > 1.55 && ym < 2.6) return hash3(ym * 2.7, 3.1, 5.9) > 0.5;
        return false;
      },
    });
    addFrontMasonry(mesh, rnd, {
      soot: AREA_SOOT_DMG, darken: 0.05,
      skipBlock: (xc, ym, sx, k) => sx > 0 && xc > 1.3 && ym > 0.85 && ym < 2.35 && hash3(xc * 2.1, ym * 3.3, 5.1) > 0.32,
    });
  }
  addDoorArch(mesh, rnd, { soot: AREA_SOOT_DMG });
  addGableBlocks(mesh, rnd, {
    zFace: halfD, halfW, wallTop, rise, rows: 4, thick: wallT + 0.01, dir: 1, blockW: 0.76, soot: AREA_SOOT_DMG, darken: 0.06, seed: 1,
    skip: (x, y, i, k) => getLod1() ? false : (x > 1.1 && i < 2 && hash3(x * 2.3, y * 3.1, 4.4) > 0.25),
  });
  addGableBlocks(mesh, rnd, { zFace: -halfD, halfW, wallTop, rise, rows: 4, thick: wallT + 0.01, dir: -1, blockW: 0.76, soot: AREA_SOOT_DMG, darken: 0.04, seed: 2 });
  addEmblemPlaque(mesh, rnd, { soot: AREA_SOOT_DMG, chipped: true });
  addRoof(mesh, rnd, { hole, soot: AREA_SOOT_DMG, skipRidge: (z) => Math.abs(z - hole.z) < 0.75 });
  if (!getLod1()) {
    addAtticShade(mesh, { x0: -halfW + wallT, x1: halfW - wallT, z0: -halfD + wallT, z1: halfD - wallT, y: wallTop - 0.16, col: hex('#1c1612') });
    // charred rafters exposed around the hole + snapped stubs
    const charC = (p) => sootAt(mixc(vary(mixc(P.charMid, P.timberDark, 0.3), rnd, 0.07), P.char, 0.55), p, [{ point: [hole.x, 4.2, hole.z], r: 1.9, strength: 1 }]);
    for (const z of [-0.55, 0.1, 0.75, 1.4]) {
      const xEnd = RUN * (0.72 + 0.2 * hash3(z * 2.1, 1.3, 4.4));
      const yEnd = ridge - (xEnd / RUN) * DROP;
      addBeam(mesh, { from: [0.06, ridge - 0.17, z], to: [xEnd, yEnd - 0.02, z], width: 0.095, height: 0.13, bevel: 0.018, color: charC([xEnd, yEnd, z]), up: [0, 0, 1] });
      addSpike(mesh, { at: [xEnd, yEnd - 0.02, z], dir: [0.85, -0.5, 0.05], len: 0.24, r: 0.055, sides: 4, color: P.charMid });
    }
    // 2 snapped rafter stubs on the left slope edge of the hole + one batten
    for (const z of [-0.35, 1.25]) addBeam(mesh, { from: [0.2, ridge - 0.2, z], to: [0.85, ridge - 0.62, z], width: 0.08, height: 0.11, bevel: 0.016, color: charC([0.8, ridge - 0.6, z]), up: [0, 0, 1] });
    addBox(mesh, { center: [1.35, 4.12, 0.55], size: [0.95, 0.055, 0.06], bevel: 0, color: P.char, basis: eulerBasis([0, 0, -35]) });
    // fallen wall blocks on the right side + toppled bollard
    addStone(mesh, rnd, { center: [2.42, 0.18, 1.72], size: [0.44, 0.3, 0.38], darken: 0.45, rotY: 28, tiltX: 12, tiltZ: -14, bevel: 0.035 });
    addStone(mesh, rnd, { center: [2.86, 0.14, 1.35], size: [0.34, 0.24, 0.4], darken: 0.4, rotY: -22, tiltX: -8, tiltZ: 10, bevel: 0.03 });
  }
  addButtress(mesh, rnd, { x: -halfW, z: halfD, sx: -1, sz: 1, h: 2.95, w: 0.56, d: 0.56, darken: 0.08 });
  addButtress(mesh, rnd, { x: -halfW, z: -halfD, sx: -1, sz: -1, h: 2.95, w: 0.56, d: 0.56, darken: 0.08 });
  addButtress(mesh, rnd, { x: halfW, z: -halfD, sx: 1, sz: -1, h: 2.95, w: 0.56, d: 0.56, darken: 0.18 });
  addButtress(mesh, rnd, { x: halfW, z: halfD, sx: 1, sz: 1, h: 2.72, w: 0.56, d: 0.56, darken: 0.34 });
  if (!getLod1()) addWeatherStreaks(mesh, { halfX: halfW, halfZ: halfD, ys: [wallTop - 0.22], perFace: 2, len: 1.05, width: 0.11, skip: (n) => n === 'right' });
  // gate: left leaf open, right leaf wrenched ajar outward with bent bars
  addGateLeaf(mesh, rnd, { hinge: [-0.74, floorY + 0.05, halfD - 0.12], w: 0.74, h: 2.32, yaw: 84 });
  addGateLeaf(mesh, rnd, { hinge: [0.74, floorY + 0.05, halfD - 0.12], w: 0.74, h: 2.32, yaw: 224, tilt: [0, 0, -8], bent: 1, soot: [{ point: [0.6, 1.2, 2.9], r: 1.0, strength: 0.6 }] });
  // urns: left standing, right toppled for good (lying beside its pedestal)
  addUrnOnPedestal(mesh, rnd, { x: -1.86, z: 3.24, soot: AREA_SOOT_DMG });
  addUrnOnPedestal(mesh, rnd, { x: 1.86, z: 3.24, soot: AREA_SOOT_DMG, broken: true });
  if (!getLod1()) addUrn(mesh, rnd, { x: 2.5, y: 0.33, z: 3.62, s: 0.98, tilt: [84, 24, 28], darken: 0.14, soot: AREA_SOOT_DMG }); else addBox(mesh, { center: [2.55, 0.22, 3.6], size: [0.62, 0.4, 0.36], bevel: 0, color: mixc(P.stone[2], P.char, 0.35), basis: eulerBasis([0, 24, 70]) });
  addLanternPedestal(mesh, rnd, { x: 2.62, z: 3.28, h: 0.95, darken: 0.16, soot: AREA_SOOT_DMG });
  addBollard(mesh, rnd, { x: -1.55, z: 3.74, soot: AREA_SOOT_DMG });
  addBollard(mesh, rnd, { x: 1.55, z: 3.74, soot: AREA_SOOT_DMG, darken: 0.2 });
  addBollard(mesh, rnd, { x: -1.55, z: 4.12, soot: AREA_SOOT_DMG });
  if (!getLod1()) { addBollard(mesh, rnd, { x: 1.75, z: 4.28, tilt: [84, 36, 0], soot: AREA_SOOT_DMG, darken: 0.2 }); } else addBox(mesh, { center: [1.9, 0.13, 4.35], size: [0.24, 0.24, 0.56], bevel: 0, color: P.stone[1] });
  // interior sarcophagi (one cracked lid) + rubble
  if (!getLod1()) {
    for (const sx of [-1, 1]) {
      const c = pickMasonry(rnd, 0.32, AREA_SOOT_DMG, [sx * 1.65, floorY + 0.3, -0.7]);
      addBox(mesh, { center: [sx * 1.65, floorY + 0.3, -0.7], size: [0.84, 0.58, 2.1], bevel: 0.03, color: c, edgeColor: scalec(c, 1.14) });
      addBox(mesh, { center: [sx * 1.65, floorY + 0.65, -0.7], size: [0.94, 0.14, sx > 0 ? 1.6 : 2.24], bevel: 0.03, color: mixc(c, P.stoneLight, 0.2), edgeColor: P.stoneLight, basis: eulerBasis([0, sx > 0 ? 3 : 0, sx > 0 ? 2 : 0]) });
    }
  }
  addRubblePile(mesh, rnd, { cx: 2.5, cz: 1.75, rx: 0.64, rz: 0.85, count: 9, yMax: 0.42, big: 0.32, small: 0.11, darken: 0.46, tiles: 3 });
  addRubblePile(mesh, rnd, { cx: 1.25, cz: 0.55, rx: 0.85, rz: 1.05, count: 8, yMax: 0.32, big: 0.28, small: 0.1, darken: 0.42, tiles: 7 });
  return {
    mesh,
    colliders: [
      { center: [0, 1.8, -halfD + 0.22], size: [2 * halfW + 0.12, 3.6, 0.56] },
      { center: [-halfW + 0.16, 1.8, 0], size: [0.66, 3.6, 2 * halfD + 0.1] },
      { center: [halfW - 0.16, 1.8, 0], size: [0.66, 3.6, 2 * halfD + 0.1] },
      { center: [-(halfW + 0.93) / 2, 1.8, halfD - 0.2], size: [halfW - 0.63, 3.6, 0.54] },
      { center: [(halfW + 0.93) / 2, 1.8, halfD - 0.2], size: [halfW - 0.63, 3.6, 0.54] },
      { center: [2.55, 0.36, 1.85], size: [1.3, 0.72, 1.5] },                          // rubble at the cracked right corner
    ],
  };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
function buildDestroyed() {
  const mesh = new ColourMesh(); const rnd = rng(5303);
  const S = AREA_SOOT_DEST;
  // gapped plinth
  addRectPlinth(mesh, rnd, {
    x0: -halfW - 0.1, x1: halfW + 0.1, z0: -halfD - 0.1, z1: halfD + 0.1, h: floorY, darken: 0.3, blockW: 0.9,
    gapMask: (side, along) => {
      if (along === null) return side === 'right' || side === 'front';
      const n = hash3(along * 2.3 + side.length * 7, 3.1, 4.2);
      if (side === 'right') return along > -0.4 || n > 0.4;
      if (side === 'front') return along > 0.2 || (along > -1.2 && n > 0.55);
      if (side === 'left') return along > -1.4 && n > 0.68;
      return n > 0.86;
    },
  });
  addSteps(mesh, rnd, { broken: true, soot: S });
  if (getLod1()) {
    // far-LOD: low ruin wall slabs + tall broken arch stump + grounded slate heaps + fallen lintel
    const sc = mixc(P.stone[1], P.char, 0.5);
    addBox(mesh, { center: [0, 0.85, -halfD], size: [4.9, 1.7, 0.48], bevel: 0, color: sc });
    addBox(mesh, { center: [-halfW, 0.6, -1.0], size: [0.48, 1.2, 3.2], bevel: 0, color: scalec(sc, 0.9) });
    addBox(mesh, { center: [-1.85, 0.8, halfD], size: [1.55, 1.6, 0.48], bevel: 0, color: scalec(sc, 0.94) });
    addBox(mesh, { center: [-0.82, 1.55, halfD], size: [0.42, 2.5, 0.5], bevel: 0, color: scalec(sc, 0.98) });
    addBox(mesh, { center: [-0.32, 2.62, halfD], size: [0.62, 0.34, 0.5], bevel: 0, color: scalec(sc, 0.92), basis: eulerBasis([0, 0, -28]) });
    addBox(mesh, { center: [1.75, 0.32, halfD], size: [1.5, 0.64, 0.48], bevel: 0, color: mixc(sc, P.char, 0.25) });
    addBox(mesh, { center: [halfW, 0.42, 0.45], size: [0.48, 0.84, 1.3], bevel: 0, color: mixc(sc, P.char, 0.2) });
    addBox(mesh, { center: [0.3, 0.55, 0.15], size: [3.0, 1.1, 3.4], bevel: 0, color: P.slateDark, basis: eulerBasis([10, -18, 18]) });
    addBox(mesh, { center: [1.85, 0.4, 1.5], size: [2.0, 0.8, 2.3], bevel: 0, color: scalec(P.slateDark, 0.9), basis: eulerBasis([8, 30, 14]) });
    addBox(mesh, { center: [0.4, 0.14, 3.35], size: [1.4, 0.28, 0.5], bevel: 0, color: mixc(P.stone[2], P.char, 0.35), basis: eulerBasis([0, 22, 4]) });
    addBox(mesh, { center: [-1.6, 0.12, 3.5], size: [0.8, 0.24, 0.5], bevel: 0, color: mixc(P.stone[1], P.char, 0.3), basis: eulerBasis([0, -14, 0]) });
    for (const [a, b] of [[[-1.5, 0.25, 1.0], [0.8, 0.62, -0.4]], [[0.3, 0.25, 0.4], [1.5, 0.55, -0.7]]]) addBeam(mesh, { from: a, to: b, width: 0.15, height: 0.18, bevel: 0, color: P.charMid });
    addBox(mesh, { center: [-0.82, 1.5, halfD], size: [0.42, 2.2, 0.5], bevel: 0, color: mixc(P.stone[1], P.char, 0.5) });
    return {
      mesh,
      colliders: [
        { center: [0, 0.85, -halfD + 0.2], size: [5.0, 1.7, 0.58] },
        { center: [-halfW + 0.16, 0.62, -1.05], size: [0.66, 1.24, 3.3] },
        { center: [-1.6, 0.9, halfD - 0.1], size: [2.1, 1.8, 0.58] },
        { center: [0.95, 0.6, 0.75], size: [3.4, 1.2, 3.7] },
        { center: [0.35, 0.28, 3.35], size: [2.0, 0.56, 1.3] },
      ],
    };
  }
  // ragged ruin walls (no filtered kit triangles)
  const st = { soot: S };
  addRuinWall(mesh, rnd, { x0: -2.5, x1: 2.5, z0: -halfD, z1: -halfD, hMin: 0.78, hMax: 2.2, wallT, darken: 0.5, seed: 2.3, blockL: 0.72, courseH: 0.37 });
  addRuinWall(mesh, rnd, { x0: -halfW, x1: -halfW, z0: -2.62, z1: 0.55, hMin: 0.58, hMax: 1.82, wallT, darken: 0.48, seed: 5.1, blockL: 0.72, courseH: 0.37 });
  addRuinWall(mesh, rnd, { x0: -2.55, x1: -1.02, z0: halfD, z1: halfD, hMin: 0.72, hMax: 2.05, wallT, darken: 0.52, seed: 8.4, blockL: 0.72, courseH: 0.37 });
  addRuinWall(mesh, rnd, { x0: 1.02, x1: 2.52, z0: halfD, z1: halfD, hMin: 0.34, hMax: 0.86, wallT, darken: 0.62, seed: 7.7, blockL: 0.72, courseH: 0.37 });
  addRuinWall(mesh, rnd, { x0: halfW, x1: halfW, z0: -0.15, z1: 1.15, hMin: 0.34, hMax: 0.96, wallT, darken: 0.6, seed: 4.4, blockL: 0.72, courseH: 0.37 });
  // broken arch: left jamb full height + 4 survived voussoirs curving toward the missing keystone
  {
    const hs = [0.34, 0.36, 0.38, 0.38, 0.36];
    let y = floorY;
    for (let k = 0; k < hs.length; k += 1) {
      const hh = hs[k], ym = y + hh / 2, w = JAMB_W + (k === 0 ? 0.06 : 0) + (k === hs.length - 1 ? 0.03 : 0);
      const x = -(DOOR_HALF + w / 2 + (k === 0 ? 0.02 : 0));
      addStone(mesh, rnd, { center: [x, ym, halfD - 0.2], size: [w, hh - 0.03, 0.50], color: pickMasonry(rnd, 0.34, S, [x, ym, halfD]), bevel: 0.03, rotY: (rnd() - 0.5) * 2 });
      y += hh;
    }
    for (const [th, dd] of [[168, 0], [147, 0], [125, 0], [101, -6]]) {
      const a = th * DEG;
      const px = Math.cos(a) * 0.87, py = SPRING_Y + Math.sin(a) * 0.87;
      const c = pickMasonry(rnd, 0.2, S, [px, py, halfD]);
      addBox(mesh, { center: [px, py, halfD - 0.19], size: [0.30, 0.35, 0.50], bevel: 0.032, color: mixc(c, P.stoneLight, 0.12), edgeColor: scalec(c, 1.14), basis: eulerBasis([0, 0, th + dd]) });
    }
    // bottom stub of the right jamb
    addStone(mesh, rnd, { center: [0.88, floorY + 0.17, halfD - 0.2], size: [0.28, 0.32, 0.5], color: pickMasonry(rnd, 0.4, S, [0.88, 0.5, halfD]), bevel: 0.03, tiltZ: 8 });
  }
  // fallen lintel / arch voussoirs & keystone lying in front
  for (const [px, py, pz, sx, sy, sz, ry, tx, tz, dk] of [
    [0.42, 0.2, 3.36, 0.72, 0.32, 0.5, 24, 6, -8, 0.28],
    [-0.5, 0.17, 3.72, 0.62, 0.3, 0.48, -32, -8, 6, 0.34],
    [1.22, 0.18, 3.1, 0.58, 0.3, 0.46, 12, 10, 7, 0.3],
    [0.02, 0.15, 4.06, 0.46, 0.27, 0.52, -14, -6, -10, 0.36],
    [1.68, 0.21, 2.92, 0.3, 0.44, 0.46, 8, 22, 10, 0.4],
  ]) addStone(mesh, rnd, { center: [px, py, pz], size: [sx, sy, sz], color: pickMasonry(rnd, dk + 0.14, S, [px, py, pz]), bevel: 0.04, rotY: ry, tiltX: tx, tiltZ: tz });
  // upright fallen cross finial lying on the front-left lawn
  addCross(mesh, { x: -1.72, y: 0.16, z: 3.72, h: 0.62, w: 0.36, thick: 0.11, color: mixc(P.stone[2], P.char, 0.25), edgeColor: P.stone[1], rot: [84, 28, 0], boss: false });
  // collapsed slate roof planes / heaps grounded on the rubble
  addSlateHeap(mesh, rnd, { cx: 0.3, cz: 0.2, w: 3.1, d: 3.65, yaw: -18, rise: 1.2, yLow: 0.12, rows: 6, cols: 6, seed: 31, soot: 0.52 });
  addSlateHeap(mesh, rnd, { cx: 1.78, cz: 1.48, w: 2.2, d: 2.5, yaw: 30, rise: 0.84, yLow: 0.1, rows: 5, cols: 5, seed: 37, soot: 0.58 });
  // charred beams + snapped rafters over/around the heaps
  {
    const charCol = (p) => sootAt(mixc(vary(P.timberDark, rnd, 0.07), P.char, 0.68), p, S);
    for (const [a, b] of [
      [[-1.85, 0.24, 1.15], [1.15, 0.7, -0.55]],
      [[-1.1, 0.26, -1.6], [0.25, 1.2, -0.25]],
      [[0.35, 0.24, 0.35], [1.75, 0.9, -0.85]],
      [[-0.45, 0.22, 2.0], [1.0, 0.72, 0.85]],
      [[1.05, 0.22, 2.55], [2.45, 0.6, 1.9]],
    ]) addBeam(mesh, { from: a, to: b, width: 0.13, height: 0.16, bevel: 0.022, color: charCol(b) });
    // charred stubs standing in the wall breaks
    for (const [x, z, h, lean, lz] of [[-2.52, 0.62, 1.52, 4, -3], [-1.0, -2.78, 1.4, -3, 2], [1.15, 2.76, 0.92, -4, -3], [2.55, -0.22, 0.98, 3, 4]]) {
      addBox(mesh, { center: [x, h / 2, z], size: [0.2, h, 0.2], bevel: 0.026, color: charCol([x, h, z]), basis: eulerBasis([lean, 0, lz]) });
      addSpike(mesh, { at: [x, h, z], dir: [lean * 0.03, 1, -lz * 0.03], len: 0.22, r: 0.07, sides: 5, color: P.charMid, phase: rnd() });
    }
  }
  // broken iron gate: one leaf lying flat out front, one half-leaf on the rubble + bent loose bars
  addGateLeaf(mesh, rnd, { hinge: [1.35, 0.09, 3.42], w: 0.74, h: 2.32, yaw: 26, tilt: [-88, 0, 0], bent: 1, soot: S });
  addGateLeaf(mesh, rnd, { hinge: [-1.45, 0.14, 3.62], w: 0.48, h: 2.0, yaw: -22, tilt: [-86, 0, 0], bent: 1, broken: true, soot: S });
  for (const [x0, z0, x1, z1, ry] of [[0.5, 3.75, 1.35, 4.05, 12], [-0.25, 3.2, 0.05, 3.86, -40]]) {
    addBeam(mesh, { from: [x0, 0.06, z0], to: [x1, 0.07, z1], width: 0.045, height: 0.045, bevel: 0.01, color: P.iron });
    addSpike(mesh, { at: [x1, 0.07, z1], dir: [x1 - x0, 0.02, z1 - z0], len: 0.16, r: 0.05, sides: 4, color: P.iron, phase: Math.PI / 4 });
  }
  // urn shards: left urn smashed (pedestal broken urn base), right pedestal gone to shards
  addUrnOnPedestal(mesh, rnd, { x: -1.86, z: 3.24, broken: true, darken: 0.16, soot: S });
  addUrnShards(mesh, rnd, { x: -1.5, z: 3.5, count: 4, darken: 0.2, soot: S });
  addStone(mesh, rnd, { center: [1.9, 0.16, 3.42], size: [0.56, 0.3, 0.52], color: pickMasonry(rnd, 0.36, S, [1.9, 0.2, 3.4]), bevel: 0.035, rotY: 18, tiltZ: 12 });
  addUrnShards(mesh, rnd, { x: 2.35, z: 3.55, count: 6, darken: 0.18, soot: S });
  addLanternPedestal(mesh, rnd, { x: 2.62, z: 3.28, h: 0.95, darken: 0.26, soot: S, fallen: true });
  // bollards: left pair stands, right pair toppled
  addBollard(mesh, rnd, { x: -1.55, z: 3.74, soot: S, darken: 0.18 });
  addBollard(mesh, rnd, { x: -1.55, z: 4.12, soot: S, darken: 0.2 });
  addBollard(mesh, rnd, { x: 1.7, z: 3.72, tilt: [82, 64, 0], soot: S, darken: 0.25 });
  addBollard(mesh, rnd, { x: 1.95, z: 4.38, tilt: [86, -28, 0], soot: S, darken: 0.3 });
  // graded sooty rubble with anchor chunks + slate tiles
  addRubblePile(mesh, rnd, { cx: 0.35, cz: 0.35, rx: 2.15, rz: 2.35, count: 24, yMax: 0.95, big: 0.46, small: 0.14, darken: 0.62, tiles: 14 });
  addRubblePile(mesh, rnd, { cx: 0.5, cz: 3.2, rx: 1.65, rz: 0.85, count: 13, yMax: 0.36, big: 0.34, small: 0.12, darken: 0.62, tiles: 8 });
  addRubblePile(mesh, rnd, { cx: 2.4, cz: 1.35, rx: 0.85, rz: 1.0, count: 10, yMax: 0.4, big: 0.32, small: 0.12, darken: 0.58, tiles: 6 });
  addRubblePile(mesh, rnd, { cx: -1.9, cz: -1.9, rx: 0.8, rz: 0.85, count: 7, yMax: 0.3, big: 0.3, small: 0.11, darken: 0.6, tiles: 3 });
  return {
    mesh,
    colliders: [
      { center: [0, 0.85, -halfD + 0.16], size: [5.05, 1.7, 0.6] },          // back wall stub
      { center: [-halfW + 0.16, 0.62, -1.05], size: [0.66, 1.24, 3.35] },    // left wall stub
      { center: [-1.62, 0.92, halfD - 0.1], size: [2.1, 1.84, 0.6] },        // front-left wall + broken arch
      { center: [0.95, 0.6, 0.85], size: [3.5, 1.2, 3.8] },                  // collapsed roof heaps + interior rubble
      { center: [0.25, 0.28, 3.4], size: [2.2, 0.56, 1.35] },                // fallen lintel / gate / front rubble
    ],
  };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
function buildUnderConstruction() {
  const mesh = new ColourMesh(); const rnd = rng(5404);
  addRectPlinth(mesh, rnd, { x0: -halfW - 0.1, x1: halfW + 0.1, z0: -halfD - 0.1, z1: halfD + 0.1, h: floorY, skip: (side, along) => side === 'front' && Math.abs(along) < 1.02, gapMask: (side, along) => side === 'front' && (along === null || Math.abs(along) < 1.02), blockW: 0.9 });
  addSteps(mesh, rnd);
  // partial walls: back 5 courses (to 2.46), left 3 courses (1.62), right 2 courses (1.20)
  const H = { back: floorY + 5 * courseH, left: floorY + 3 * courseH, right: floorY + 2 * courseH };
  if (getLod1()) {
    const c = mixc(P.stone[1], P.stone[0], 0.45);
    addBox(mesh, { center: [0, H.back / 2, -halfD + wallT / 2], size: [2 * halfW, H.back, wallT], bevel: 0, color: c });
    addBox(mesh, { center: [-halfW + wallT / 2, H.left / 2, 0], size: [wallT, H.left, 2 * halfD], bevel: 0, color: scalec(c, 0.92) });
    addBox(mesh, { center: [halfW - wallT / 2, H.right / 2, 0], size: [wallT, H.right, 2 * halfD], bevel: 0, color: scalec(c, 0.88) });
    addBox(mesh, { center: [-0.87, floorY + 0.54, halfD - 0.2], size: [0.28, 1.08, 0.44], bevel: 0, color: P.stone[1] });
    addBox(mesh, { center: [0.87, floorY + 0.54, halfD - 0.2], size: [0.28, 1.08, 0.44], bevel: 0, color: P.stone[1] });
  } else {
    // courses drawn per side with skip so nothing floats
    for (let i = 0; i < 5; i += 1) {
      const y = floorY + i * courseH, ym = y + courseH / 2;
      addMasonryCourse(mesh, rnd, {
        halfX: halfW, halfZ: halfD, y, courseH, wallT, quoin, blocks, bevelled: false, quoinBevel: true, skipQuoins: true, splitChance: 0.05,
        skip: (side) => side === 'front' || (side === 'left' && ym > H.left + 0.01) || (side === 'right' && ym > H.right + 0.01),
      });
    }
    // corner quoins up to the lower adjacent wall
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const hAdj = Math.min(sx > 0 ? H.right : H.left, sz > 0 ? 0 : H.back);
      const nC = Math.floor((hAdj - floorY) / courseH + 0.02);
      for (let i = 0; i < nC; i += 1) {
        const ym = floorY + i * courseH + courseH / 2, alt = i % 2 === 0;
        const lx = quoin * (alt ? 1.35 : 1.0), lz = quoin * (alt ? 1.0 : 1.35);
        const base = mixc(P.stone[2], P.stone[0], 0.5);
        const c = pickMasonry(rnd, 0.02, null, null);
        addStone(mesh, rnd, { center: [sx * (halfW - lx / 2), ym, sz * (halfD - lz / 2)], size: [lx, courseH - 0.02, lz], color: mixc(base, c, 0.3), bevel: 0.03, rotY: (rnd() - 0.5) * 1.6 });
      }
    }
    // dark mortar backing on built walls
    const mc = mixc(P.mortar, P.stoneDark, 0.5);
    addBox(mesh, { center: [0, H.back / 2, -halfD + wallT - 0.035], size: [2 * halfW - 0.1, H.back - floorY, 0.07], bevel: 0, color: mc });
    addBox(mesh, { center: [-halfW + wallT - 0.035, H.left / 2, 0], size: [0.07, H.left - floorY, 2 * halfD - 0.1], bevel: 0, color: scalec(mc, 0.82) });
    addBox(mesh, { center: [halfW - wallT + 0.035, H.right / 2, 0], size: [0.07, H.right - floorY, 2 * halfD - 0.1], bevel: 0, color: scalec(mc, 0.94) });
    // door jamb starter courses (2 blocks each side)
    for (const sx of [-1, 1]) {
      for (let k = 0; k < 2; k += 1) {
        const ym = floorY + 0.36 + k * 0.36, w = JAMB_W + (k === 0 ? 0.06 : 0);
        const x = sx * (DOOR_HALF + w / 2 + (k === 0 ? 0.02 : 0));
        addStone(mesh, rnd, { center: [x, ym, halfD - 0.2], size: [w, 0.33, 0.5], color: pickMasonry(rnd, 0.02, null, null), bevel: 0.03, rotY: (rnd() - 0.5) * 1.5 });
      }
    }
  }
  addArchCentering(mesh, rnd);
  addRoofSkeleton(mesh, rnd);
  // scaffolds front + right, ladder, arch centering braces, site material stacks
  addScaffoldX(mesh, rnd, { x0: -2.35, x1: 2.35, z: halfD + 0.72, lifts: [1.35, 2.65], top: 3.25, poles: 4, planksAt: [1.35, 2.65], depth: 0.68 });
  addScaffoldZ(mesh, rnd, { z0: -2.2, z1: 2.2, x: halfW + 0.72, lifts: [1.35, 2.65], top: 3.25, poles: 3, planksAt: [2.65], depth: 0.68 });
  addLadder(mesh, rnd, { x0: -2.95, z0: halfD + 1.12, x1: -2.1, z1: halfD + 0.8, y1: 2.65, rungs: 8 });
  if (!getLod1()) {
    addSiteStacks(mesh, rnd, { x: -2.95, z: -0.9, timber: 6, bricks: 0, stones: 0 });
    addSiteStacks(mesh, rnd, { x: 2.85, z: -1.4, timber: 0, bricks: 3, stones: 8, tub: true, trestle: [2.7, 1.9, -12] });
    // a couple of loose dressed stones awaiting the arch
    addStone(mesh, rnd, { center: [-1.05, 0.15, 3.2], size: [0.42, 0.28, 0.36], rotY: 14, darken: 0.02, bevel: 0.03 });
    addStone(mesh, rnd, { center: [-1.5, 0.14, 3.55], size: [0.36, 0.26, 0.34], rotY: -22, darken: 0.04, bevel: 0.03 });
    // hoist post + rope + slung block at the front-right corner
    addBeam(mesh, { from: [2.95, 0.05, 2.5], to: [2.95, 3.55, 2.5], width: 0.16, height: 0.16, bevel: 0.022, color: P.timber, up: [0, 0, 1] });
    addBeam(mesh, { from: [2.95, 3.4, 2.5], to: [2.0, 3.86, 2.35], width: 0.12, height: 0.15, bevel: 0.02, color: P.timberDark });
    addBeam(mesh, { from: [2.95, 2.55, 2.5], to: [2.1, 3.78, 2.37], width: 0.09, height: 0.1, bevel: 0.014, color: P.timberDark });
    addBox(mesh, { center: [2.05, 3.8, 2.36], size: [0.26, 0.26, 0.26], bevel: 0.03, color: P.iron });
    addBox(mesh, { center: [2.05, 3.1, 2.36], size: [0.055, 1.32, 0.055], bevel: 0.01, color: P.straw });
    addStone(mesh, rnd, { center: [2.05, 2.25, 2.36], size: [0.46, 0.36, 0.4], rotY: 12, darken: 0.02, bevel: 0.03 });
  }
  return {
    mesh,
    colliders: [
      { center: [0, H.back / 2, -halfD + 0.22], size: [2 * halfW + 0.12, H.back, 0.56] },     // back partial wall
      { center: [-halfW + 0.16, H.left / 2, 0], size: [0.66, H.left, 2 * halfD + 0.1] },      // left partial wall
      { center: [halfW - 0.16, H.right / 2, 0], size: [0.66, H.right, 2 * halfD + 0.1] },     // right partial wall
      { center: [0, 1.7, halfD + 0.72], size: [4.9, 3.4, 0.95] },                              // front scaffold
      { center: [halfW + 0.72, 1.7, 0], size: [0.95, 3.4, 4.5] },                              // right scaffold
    ],
  };
}

runBuilding({
  assetId: ASSET_ID,
  name: 'Stone crypt (mausoleum)',
  rootPrefix: 'Crypt',
  budget: 15000,
  lodDistance: 45,
  doorDirection: '+Z',
  footprint: { width: 6.15, depth: 7.55, wall_w: 5.2, wall_d: 5.6, note: 'masonry wall rectangle 5.2 x 5.6 m; buttresses/plinth/steps/urns/lantern/bollards push the base footprint to ~6.15 x 7.55 m; ridge 5.05 m, stone cross ~5.85 m' },
  regionTag: 'temperate_village',
  pivot: 'ground centre of the 5.2 x 5.6 m wall rectangle',
  doorClearance: { x_min: -0.75, x_max: 0.75, z: 2.8, height: 2.2, note: 'arched doorway on +Z; 1.50 m clear between jambs, clear height 2.60 m at the arch apex (2.18 m at spring), iron gate leaves are swung open inward; threshold walkable' },
  extraMeta: {
    landmark: 'local_landmark',
    silhouette: 'gabled stone mausoleum with heavy arched doorway, open iron gate, carved gold-rune roundel plaque, dark slate roof and stone cross finial (~5.9 m)',
    kit_parts_used: [],
    note: '100% custom vertex-colour geometry (no MegaKit parts); deep slate roof, varied masonry with dark mortar joints and weather streaks.',
  },
  states: [
    ['under_construction', buildUnderConstruction],
    ['intact', buildIntact],
    ['damaged', buildDamaged],
    ['destroyed', buildDestroyed],
  ],
}).catch((err) => { console.error(err); process.exit(1); });
