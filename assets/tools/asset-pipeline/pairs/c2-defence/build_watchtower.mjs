#!/usr/bin/env node
// build_watchtower.mjs — Pair C "Faith & defence": stone-and-timber watchtower, 4 swap states.
// Footprint 4.0 x 4.0 m (wall centre planes x = ±2, z = ±2), pivot on the ground at footprint centre,
// door + ladder + banner face +Z. One vertex-coloured mesh + one shared material per state, authored
// far LOD, box colliders that leave the doorway walkable, JSON metadata.
//
//   Usage: node assets/tools/asset-pipeline/pairs/c2-defence/build_watchtower.mjs [--no-lod] [--stats]
//
// WHERE TO EDIT (Qwen): palette/shape helpers in lib_def.mjs (P, addStoneRing, addBanner, addLadder,
//   addLantern, addShield, addShield…), kitColor()/scorchAt() calls and the geometry builders below.
// DO NOT EDIT (DeepSeek math): LAYOUT numbers, collider arrays, finalizeAsset call.
import {
  P, LOD1, setLod1, STATS, mark, finalizeAsset, addLathe, addDiamond, addStone, addStoneRing, addRubblePile, addFallenBeam, addTileHeap,
  addLadder, addBanner, addLantern, addShield, addBarrel, addCrate, addSack, kitColor, scorchAt,
  ColourMesh, addBox, addBeam, addSpike, addBlob, addPoly, addMesh,
  hex, mixc, scalec, srgb8, clampc, hash3, rng, eulerBasis, applyBasis, vadd, vsub, vmul, vlen, vnorm, vcross, smooth, clamp01, vary, pick, DEG,
  addKit, kitTris, fs, path,
} from './lib_def.mjs';

const ASSET_ID = 'watchtower';
const RES_DIR = 'res://assets/models/pairs/c2-defence/watchtower';
const BUDGET = 18000;

const L = {
  half: 2.0,          // wall centre planes x = ±2, z = ±2
  stoneH: 2.5,        // stone ground storey height (5 courses x 0.5)
  storey: 3.12,       // pack wall panel height
  get wallTop() { return this.stoneH + this.storey; },   // 5.62
  roofRise: 6.79,     // Roof_Tower_RoundTiles above wallTop
  get roofTop() { return this.wallTop + this.roofRise; }, // 12.41
  doorHalf: 0.72,
  doorH: 2.0,
  galleryOut: 0.40,   // gallery projection beyond the wall plane
  ladderX: 1.35,
};
const { half, stoneH, storey, wallTop, roofTop, doorHalf } = L;
const SIDES = [
  { name: 'front', axis: 'x', len: 2 * half, fixed: half, out: 1 },
  { name: 'back', axis: 'x', len: 2 * half, fixed: -half, out: -1 },
  { name: 'right', axis: 'z', len: 2 * half, fixed: half, out: 1 },
  { name: 'left', axis: 'z', len: 2 * half, fixed: -half, out: -1 },
];

const addKitT = (mesh, name, place, tint, filter = null) => addKit(mesh, name, place, { colorFn: tint, filter });

// ── geometry builders ────────────────────────────────────────────────────────────────────────
/** Stone ground storey: 5 courses of bevelled blocks with a mortar core; door gap on +Z. */
function addStoneBase(mesh, rnd, { courses = 5, skipFront = true, extraSkip = null, darken = 0, courseH = 0.5 } = {}) {
  addStoneRing(mesh, rnd, {
    sides: SIDES, y0: 0, courses, courseH, depth: 0.34, protrude: 0.05, blockMin: 0.95, blockMax: 1.45, wrap: 0.17, darken,
    skip: (side, along, course) => {
      if (course < 0) return false;
      if (skipFront && side === 'front' && Math.abs(along) < 0.74) return true;
      if (extraSkip && extraSkip(side, along, course)) return true;
      return false;
    },
  });
  // threshold step at the door
  addBox(mesh, { center: [0, 0.055, half + 0.34], size: [1.55, 0.11, 0.56], bevel: 0.03, color: vary(P.step, rnd, 0.05) });
  // dark interior floor so the doorway reads as a room
  addBox(mesh, { center: [0, 0.03, 0], size: [3.5, 0.06, 3.5], bevel: 0, color: hex('#2a221c') });
}

/** Door frame + open door leaf, doorway walkable (x -0.56..0.56, z = +half). */
function addDoor(mesh, rnd, tint, { open = true, charred = 0, hanging = 0 } = {}) {
  addKitT(mesh, 'DoorFrame_Round_WoodDark', { x: 0, y: 0, z: half }, tint);
  if (open) {
    // door leaf swung inward, flat against the inside of the front wall
    addBox(mesh, { center: [0.80, 1.08, half - 0.20], size: [1.06, 2.0, 0.09], bevel: 0.02, color: mixc(vary(P.timberDark, rnd, 0.06), P.char, charred), basis: eulerBasis([0, 86 - hanging, 0]) });
    for (const hy of [0.35, 1.05, 1.75]) addBox(mesh, { center: [0.80, 1.08 + hy - 1.0, half - 0.20], size: [0.98, 0.07, 0.115], bevel: 0.014, color: P.iron, basis: eulerBasis([0, 86 - hanging, 0]) });
  } else {
    addKitT(mesh, 'Door_4_Round', { x: -0.555, y: 0.01, z: half + 0.01 }, tint);
  }
}

/** Upper timber/plaster storey: 8 kit panels + corner posts, belt beams, braces. */
function addUpperStorey(mesh, rnd, tint, { panels = null, posts = true, beams = true, braces = true, charred = 0, brokenStuds = [] } = {}) {
  const want = (k) => !panels || panels.includes(k);
  const Y = stoneH;
  if (want('fl')) addKitT(mesh, 'Wall_Plaster_Window_Wide_Round', { x: -1, y: Y, z: half }, tint);
  if (want('fr')) addKitT(mesh, 'Wall_Plaster_Straight', { x: 1, y: Y, z: half }, tint);
  if (want('bl')) addKitT(mesh, 'Wall_UnevenBrick_Straight', { x: -1, y: Y, z: -half, rotY: 180 }, tint);
  if (want('br')) addKitT(mesh, 'Wall_Plaster_Window_Thin_Round', { x: 1, y: Y, z: -half, rotY: 180 }, tint);
  if (want('r1')) addKitT(mesh, 'Wall_Plaster_Straight_Base', { x: half, y: Y, z: -1, rotY: 90 }, tint);
  if (want('r2')) addKitT(mesh, 'Wall_Plaster_WoodGrid', { x: half, y: Y, z: 1, rotY: 90 }, tint);
  if (want('l1')) addKitT(mesh, 'Wall_Plaster_Straight', { x: -half, y: Y, z: -1, rotY: -90 }, tint);
  if (want('l2')) addKitT(mesh, 'Wall_Plaster_Window_Thin_Round', { x: -half, y: Y, z: 1, rotY: -90 }, tint);
  // window frames + shutters (skipped in far LOD and when the panel is absent)
  if (!LOD1) {
    if (want('fl')) { addKitT(mesh, 'Window_Wide_Round1', { x: -1, y: Y, z: half }, tint); addKitT(mesh, 'WindowShutters_Wide_Round_Open', { x: -1, y: Y, z: half }, tint); }
    if (want('br')) { addKitT(mesh, 'Window_Thin_Round1', { x: 1, y: Y, z: -half, rotY: 180 }, tint); addKitT(mesh, 'WindowShutters_Thin_Round_Closed', { x: 1, y: Y, z: -half, rotY: 180 }, tint); }
    if (want('l2')) { addKitT(mesh, 'Window_Thin_Round1', { x: -half, y: Y, z: 1, rotY: -90 }, tint); addKitT(mesh, 'WindowShutters_Thin_Round_Open', { x: -half, y: Y, z: 1, rotY: -90 }, tint); }
  }
  const pc = charred > 0 ? mixc(P.timber, P.char, clamp01(charred)) : P.timberDark;
  if (posts) for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    addBox(mesh, { center: [sx * (half + 0.05), Y + storey / 2, sz * (half + 0.05)], size: [0.26, storey + 0.1, 0.26], bevel: 0.03, color: vary(pc, rnd, 0.06), edgeColor: scalec(pc, 1.2) });
  }
  if (beams) {
    const by = wallTop - 0.10;
    for (const s of [-1, 1]) {
      addBeam(mesh, { from: [-half - 0.2, by, s * (half + 0.08)], to: [half + 0.2, by, s * (half + 0.08)], width: 0.16, height: 0.22, bevel: 0.024, color: vary(pc, rnd, 0.05) });
      addBeam(mesh, { from: [s * (half + 0.08), by, -half - 0.2], to: [s * (half + 0.08), by, half + 0.2], width: 0.16, height: 0.22, bevel: 0.024, color: vary(pc, rnd, 0.05) });
    }
  }
  if (braces && !LOD1) for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const px = sx * (half + 0.08), pz = sz * (half + 0.08);
    addBeam(mesh, { from: [px - sx * 0.16, wallTop - 0.22, pz + sz * 0.13], to: [px - sx * 0.9, wallTop - 0.76, pz + sz * 0.2], width: 0.11, height: 0.11, bevel: 0.018, color: pc, up: [0, 0, 1] });
    addBeam(mesh, { from: [px + sx * 0.13, wallTop - 0.22, pz - sz * 0.16], to: [px + sx * 0.2, wallTop - 0.76, pz - sz * 0.9], width: 0.11, height: 0.11, bevel: 0.018, color: pc, up: [1, 0, 0] });
  }
  // exposed framing studs where panels are missing (under construction / damaged)
  if (panels) {
    for (const key of ['fl', 'fr', 'bl', 'br']) {
      if (want(key)) continue;
      const front = key[0] === 'f'; const left = key[1] === 'l';
      const cx = left ? -1 : 1, cz = front ? half : -half;
      for (let i = 0; i <= 4; i += 1) {
        const x = cx - 1 + i * 0.5;
        if (front) addBox(mesh, { center: [x, Y + storey / 2, cz], size: [0.12, storey, 0.12], bevel: 0.02, color: vary(pc, rnd, 0.07) });
        else addBox(mesh, { center: [x, Y + storey / 2, cz], size: [0.12, storey, 0.12], bevel: 0.02, color: vary(pc, rnd, 0.07) });
      }
      for (const yy of [Y + 0.12, Y + storey * 0.5, Y + storey - 0.12]) addBeam(mesh, { from: [cx - 1, yy, cz], to: [cx + 1, yy, cz], width: 0.1, height: 0.12, bevel: 0.018, color: pc });
    }
    for (const key of ['r1', 'r2', 'l1', 'l2']) {
      if (want(key)) continue;
      const right = key[0] === 'r'; const back = key[1] === '1';
      const cx = right ? half : -half, cz = back ? -1 : 1;
      for (let i = 0; i <= 4; i += 1) addBox(mesh, { center: [cx, Y + storey / 2, cz - 1 + i * 0.5], size: [0.12, storey, 0.12], bevel: 0.02, color: vary(pc, rnd, 0.07) });
      for (const yy of [Y + 0.12, Y + storey * 0.5, Y + storey - 0.12]) addBeam(mesh, { from: [cx, yy, cz - 1], to: [cx, yy, cz + 1], width: 0.1, height: 0.12, bevel: 0.018, color: pc });
    }
  }
  // broken charred studs at a breach (damaged)
  for (const [bx, by, bz, bh] of brokenStuds) {
    addBox(mesh, { center: [bx, by + bh / 2, bz], size: [0.13, bh, 0.13], bevel: 0.02, color: mixc(P.timberDark, P.char, 0.6), basis: eulerBasis([7, 0, 11]) });
  }
}

/** Corbelled timber gallery ring at stoneH with railing; ladder gap on +Z at the ladder x. */
function addGallery(mesh, rnd, { gap = true, skip = {}, charred = 0 } = {}) {
  const y = stoneH;
  const out = half + L.galleryOut;
  const pc = charred > 0 ? mixc(P.timber, P.char, clamp01(charred * 0.7)) : P.timber;
  const pcl = charred > 0 ? mixc(P.timberLight, P.char, clamp01(charred * 0.6)) : P.timberLight;
  const pcD = charred > 0 ? mixc(P.timberDark, P.char, clamp01(charred)) : P.timberDark;
  // deck: three staggered plank rows per side (alternating tones), ladder gap at front x 0.92..1.78
  const rows = [
    { k: 0, o: half + 0.10, w: 0.40 }, { k: 1, o: half + 0.40, w: 0.40 }, { k: 2, o: half + L.galleryOut - 0.09, w: 0.26 },
  ];
  const sides = [
    { name: 'front', dx: 0, dz: 1, rotY: 0, segs: gap ? [[-out - 0.1, 0.92], [1.78, out + 0.1]] : [[-out - 0.1, out + 0.1]] },
    { name: 'back', dx: 0, dz: -1, rotY: 180, segs: [[-out - 0.1, out + 0.1]] },
    { name: 'right', dx: 1, dz: 0, rotY: 90, segs: [[-out - 0.1, out + 0.1]] },
    { name: 'left', dx: -1, dz: 0, rotY: -90, segs: [[-out - 0.1, out + 0.1]] },
  ];
  for (const s of sides) {
    const tx = s.dz, tz = -s.dx;
    const skipDeck = s.name !== 'front' && skip[s.name];
    let segs = s.segs;
    if (s.name === 'front' && skip.front_l) segs = [[1.78, out + 0.1]];
    if (!skipDeck) for (const r of rows) {
      if (LOD1 && r.k !== 1) continue;
      for (const [a0, a1] of segs) {
        const len = a1 - a0, mid = (a0 + a1) / 2;
        if (len < 0.15) continue;
        const col = vary(r.k % 2 ? mixc(pcl, P.plankPale, 0.35) : pc, rnd, 0.07);
        const cw = [s.dx * r.o + tx * mid, y - 0.005 + r.k * 0.006, s.dz * r.o + tz * mid];
        addBox(mesh, { center: cw, size: LOD1 ? [len, 0.1, 0.46] : [len, 0.065, r.w], bevel: LOD1 ? 0 : 0.014, color: col, edgeColor: scalec(col, 1.16), basis: eulerBasis([0, s.rotY, 0]) });
      }
    }
    if (!LOD1) {
      // joists under the deck + diagonal support brackets + exposed plank ends
      for (const po of [half + 0.13, out - 0.10]) {
        addBox(mesh, { center: [s.dx * po, y - 0.085, s.dz * po], size: [2 * out + 0.12, 0.1, 0.09], bevel: 0, color: vary(pcD, rnd, 0.06), basis: eulerBasis([0, s.rotY, 0]) });
      }
      for (const sg of [-1, 1]) {
        addBox(mesh, { center: [s.dx * out + tx * sg * (out - 0.02), y, s.dz * out + tz * sg * (out - 0.02)], size: [0.16, 0.075, 0.16], bevel: 0, color: vary(P.plankPale, rnd, 0.1), basis: eulerBasis([0, s.rotY, 0]) });
      }
      for (const t of [-1.55, -0.75, 0.05, 0.85, 1.6]) {
        addBeam(mesh, { from: [s.dx === 0 ? t : s.dx * (half + 0.02), stoneH - 0.36, s.dz === 0 ? t : s.dz * (half + 0.02)], to: [s.dx === 0 ? t : s.dx * (out - 0.04), stoneH - 0.12, s.dz === 0 ? t : s.dz * (out - 0.04)], width: 0.12, height: 0.14, bevel: 0.02, color: pcD });
      }
    }
  }
  // railing: 10 posts (corner posts taller with caps), top + mid rails, balusters
  const ry = y + 0.07, railTop = ry + 0.88, railMid = ry + 0.48;
  const rc = vary(pcD, rnd, 0.05);
  const railOff = out - 0.08;
  const postList = [
    ['bl', -railOff, -railOff], ['br', railOff, -railOff], ['fl', -railOff, railOff], ['fr', railOff, railOff],
    ['backmid', 0, -railOff], ['leftmid', -railOff, 0], ['rightmid', railOff, 0],
    ['frontL', -0.55, railOff], ['front2', 0.85, railOff], ['front3', 1.72, railOff],
  ];
  postList.forEach(([key, px, pz], i) => {
    if (skip[`post_${key}`] || skip[`post_${i}`]) return;
    const corner = key === 'bl' || key === 'br' || key === 'fl' || key === 'fr';
    const top = railTop + (corner ? 0.16 : 0.04);
    addBox(mesh, { center: [px, (ry + top) / 2, pz], size: [corner ? 0.12 : 0.095, top - ry, corner ? 0.12 : 0.095], bevel: LOD1 ? 0 : 0.018, color: corner ? rc : vary(pc, rnd, 0.07), edgeColor: scalec(rc, 1.22) });
    if (!LOD1 && corner) addBox(mesh, { center: [px, top + 0.035, pz], size: [0.17, 0.07, 0.17], bevel: 0.016, color: rc, edgeColor: scalec(rc, 1.25) });
  });
  const rails = [
    ['back', [-railOff, -railOff], [railOff, -railOff]],
    ['left', [-railOff, -railOff], [-railOff, railOff]],
    ['right', [railOff, -railOff], [railOff, railOff]],
    ['frontA', [-railOff, railOff], [0.85, railOff]],
    ['frontB', [1.78, railOff], [railOff, railOff]],
  ];
  for (const [name, a, b] of rails) {
    if (skip[`rail_${name}`]) continue;
    addBeam(mesh, { from: [a[0], railTop, a[1]], to: [b[0], railTop, b[1]], width: 0.11, height: 0.09, bevel: 0.018, color: vary(rc, rnd, 0.05) });
    if (!LOD1 && !skip[`railmid_${name}`]) {
      addBeam(mesh, { from: [a[0], railMid, a[1]], to: [b[0], railMid, b[1]], width: 0.07, height: 0.075, bevel: 0.014, color: vary(rc, rnd, 0.05) });
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const nb = Math.max(1, Math.floor(len / 0.72));
      for (let bi = 1; bi <= nb; bi += 1) {
        const t = bi / (nb + 1);
        const bx = a[0] + (b[0] - a[0]) * t, bz = a[1] + (b[1] - a[1]) * t;
        addBox(mesh, { center: [bx, (railMid + railTop) / 2, bz], size: [0.055, railTop - railMid, 0.055], bevel: 0, color: vary(pc, rnd, 0.08) });
      }
    }
  }
}

/** Roof: pack conical tiled roof (far LOD: 8-sided cone) + eave trim + iron vane. */
function addRoof(mesh, rnd, tint, { hole = null, vane = true, charredVane = 0 } = {}) {
  if (LOD1) {
    addLathe(mesh, { x: 0, y: wallTop, z: 0, sides: 8, phase: Math.PI / 8, profile: [[2.62, 0.0], [2.74, 0.16], [1.85, 1.9], [1.05, 3.55], [0.42, 5.2], [0.12, 6.0]], colFn: (band, i) => vary(i % 2 ? mixc(P.roofTile, P.roofTileGrey, 0.42) : mixc(P.roofTileDark, P.roofTileGrey, 0.48), rnd, 0.12) });
  } else if (hole) {
    addKitT(mesh, 'Roof_Tower_RoundTiles', { x: 0, y: wallTop, z: 0 }, tint, (c) => vlen(vsub(c, hole)) > 1.15 + hash3(c[0] * 3, c[1] * 3, c[2] * 3) * 0.8);
    // dark attic interior under the roof so the breach reads as a shadowed void, not the sky
    const dark = mixc(P.soot, P.char, 0.45);
    const oct = (r, yy, col) => { const pts = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; return [Math.cos(a) * r, yy, Math.sin(a) * r]; }); for (let i = 0; i < 8; i += 1) { mesh.tri([0, yy, 0], pts[i], pts[(i + 1) % 8], col); mesh.tri([0, yy, 0], pts[(i + 1) % 8], pts[i], col); } };
    oct(2.35, wallTop + 0.05, dark);
  } else {
    addKitT(mesh, 'Roof_Tower_RoundTiles', { x: 0, y: wallTop, z: 0 }, tint);
  }
  if (!LOD1 && !hole) {
    // eave fascia ring + rafter tails under the roof overhang
    addLathe(mesh, { x: 0, y: wallTop - 0.02, z: 0, sides: 16, profile: [[2.78, 0.0], [2.82, 0.05], [2.82, 0.12], [2.70, 0.14]], colFn: (b) => (b < 0 ? scalec(P.timberDark, 0.8) : b === 1 ? P.timberDark : scalec(P.roofTileDark, 0.85)), capTop: false, capBottom: false });
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const cx = Math.cos(a), sz = Math.sin(a);
      addBeam(mesh, { from: [cx * 1.95, wallTop + 0.08, sz * 1.95], to: [cx * 2.62, wallTop + 0.30, sz * 2.62], width: 0.09, height: 0.12, bevel: 0.016, color: vary(P.timberDark, rnd, 0.07), up: [0, 1, 0] });
    }
  }
  if (vane) {
    const vc = charredVane > 0 ? mixc(P.iron, P.char, charredVane) : P.iron;
    const top = LOD1 ? wallTop + 6.0 : roofTop - 0.06;
    addBeam(mesh, { from: [0, top - 0.15, 0], to: [0, top + 1.05, 0], width: 0.06, height: 0.06, bevel: 0.012, color: vc });
    if (!LOD1) {
      addBlob(mesh, { center: [0, top + 0.34, 0], radii: [0.11, 0.11, 0.11], seg: 6, rings: 4, color: P.ironLight });
      // arrow pointing +X, with two small fins
      addBeam(mesh, { from: [-0.46, top + 0.86, 0], to: [0.44, top + 0.86, 0], width: 0.055, height: 0.055, bevel: 0.01, color: vc });
      addSpike(mesh, { at: [0.44, top + 0.86, 0], dir: [1, 0, 0], len: 0.2, r: 0.075, sides: 4, color: vc, tipColor: P.ironLight, phase: Math.PI / 4 });
      addPoly(mesh, [[-0.46, top + 0.86, 0], [-0.22, top + 0.86, 0], [-0.38, top + 1.02, 0], [-0.54, top + 1.02, 0]], vc, [0, 0, 1]);
      addPoly(mesh, [[-0.36, top + 0.86, 0], [-0.14, top + 0.86, 0], [-0.26, top + 0.63, 0], [-0.48, top + 0.63, 0]], vc, [0, 0, 1]);
      // compass cross arms
      addBeam(mesh, { from: [0, top + 0.62, 0], to: [0, top + 0.62, 0.38], width: 0.04, height: 0.04, bevel: 0.008, color: vc });
    }
  }
}
/** Banner hung outside the gallery on the +Z face (between door and roof). */
function addTowerBanner(mesh, { tatter = 0, x = -0.55, y = 5.02, z = half + 0.58 } = {}) {
  if (LOD1) { addBanner(mesh, { x, y, z, w: 0.95, h: 1.5, col: P.cloth, trim: P.clothGold, dark: P.clothDark, pole: false }); return; }
  addBanner(mesh, { x, y, z, w: 0.95, h: 1.5, col: P.cloth, trim: P.clothGold, dark: P.clothDark, tatter, emblem: tatter < 0.3 });
}

function addProps(mesh, rnd, tint) {
  // barrel + crate + sack by the base (right of the door)
  addBarrel(mesh, rnd, 1.86, half + 0.62, { rot: 0.3 });
  addCrate(mesh, rnd, 2.42, 0, half + 0.48, { s: 0.62, rotY: 14 });
  addSack(mesh, rnd, 2.46, 0.62, half + 0.5, { s: 0.36 });
  addShield(mesh, { x: -1.55, y: 1.62, z: half + 0.22, r: 0.40, col: P.clothBlue });
  addShield(mesh, { x: 1.62, y: 1.66, z: half + 0.22, r: 0.36, col: P.cloth });
  addLantern(mesh, 0.86, 1.98, half + 0.2, [0, 0, 1]);
  if (!LOD1) {
    // stacked firewood against the left wall + a small crate/coil at the back-left
    for (let r = 0; r < 3; r += 1) for (let k = 0; k < 4 - (r % 2); k += 1) {
      const c = vary(k % 2 ? P.timber : P.timberLight, rnd, 0.1);
      addBox(mesh, { center: [-half - 0.34, 0.1 + r * 0.17, -0.75 + k * 0.22 + (r % 2) * 0.1], size: [0.5, 0.15, 0.19], bevel: 0.02, color: c, edgeColor: scalec(c, 1.18), basis: eulerBasis([0, (rnd() - 0.5) * 8, 0]) });
    }
    addCrate(mesh, rnd, -1.55, 0, -half - 0.62, { s: 0.54, rotY: -18 });
    addSack(mesh, rnd, -1.05, 0.0, -half - 0.52, { s: 0.38, col: mixc(P.straw, P.timber, 0.25) });
  }
  void tint;
}

// ── states ───────────────────────────────────────────────────────────────────────────────────
function buildIntact() {
  const mesh = new ColourMesh();
  const rnd = rng(301);
  const tint = kitColor();
  addStoneBase(mesh, rnd); mark(mesh, 'stone base');
  addDoor(mesh, rnd, tint, { open: true }); mark(mesh, 'door');
  addUpperStorey(mesh, rnd, tint); mark(mesh, 'upper storey');
  addGallery(mesh, rnd); mark(mesh, 'gallery');
  addRoof(mesh, rnd, tint); mark(mesh, 'roof+vane');
  addTowerBanner(mesh); mark(mesh, 'banner');
  addProps(mesh, rnd, tint); mark(mesh, 'props');
  addLadder(mesh, { foot: [L.ladderX, 0.02, half + 1.22], top: [L.ladderX, 2.72, half + 0.42], width: 0.56 }); mark(mesh, 'ladder');
  return {
    mesh,
    colliders: [
      { center: [0, wallTop / 2, -half], size: [4.5, wallTop, 0.5] },
      { center: [-half, wallTop / 2, 0], size: [0.5, wallTop, 4.5] },
      { center: [half, wallTop / 2, 0], size: [0.5, wallTop, 4.5] },
      { center: [-(half + doorHalf + 0.25) / 2 - 0.0, wallTop / 2, half], size: [half - doorHalf + 0.25, wallTop, 0.5] },
      { center: [(half + doorHalf + 0.25) / 2, wallTop / 2, half], size: [half - doorHalf + 0.25, wallTop, 0.5] },
    ],
  };
}

function buildUnderConstruction() {
  const mesh = new ColourMesh();
  const rnd = rng(302);
  const tint = kitColor();
  // stone base: 4 courses full, 5th course only on the back and left (front/right still open)
  addStoneRing(mesh, rnd, {
    sides: SIDES, y0: 0, courses: 5, courseH: 0.5, depth: 0.34, protrude: 0.05, blockMin: 0.95, blockMax: 1.45, wrap: 0.17,
    skip: (side, along, course) => {
      if (course < 0) return false;
      if (side === 'front' && Math.abs(along) < 0.74) return true;
      if (course === 4 && (side === 'front' || side === 'right')) return true;
      if (course === 3 && side === 'right' && along < -0.2) return true;
      return false;
    },
  });
  addBox(mesh, { center: [0, 0.3, 0], size: [1.7, 0.3, 1.7], bevel: 0.02, color: P.timberDark }); // material stack on the floor
  addBox(mesh, { center: [0, 0.055, half + 0.34], size: [1.55, 0.11, 0.56], bevel: 0.03, color: vary(P.step, rnd, 0.05) });
  mark(mesh, 'stone base');
  addDoor(mesh, rnd, tint, { open: true }); mark(mesh, 'door');
  // upper storey: 3 panels + corner posts + exposed stud framing on the open bays + gallery joists
  addUpperStorey(mesh, rnd, tint, { panels: ['fl', 'bl', 'l1'], posts: true, beams: true, braces: false });
  mark(mesh, 'upper storey');
  addGallery(mesh, rnd, { gap: true, skip: { front_l: true, back: false, left: true, right: true, rail_frontA: true, rail_frontB: true, rail_left: true, rail_right: true, post_fl: true, post_0: true, post_3: true } });
  mark(mesh, 'gallery frame');
  // roof skeleton: king pole + 8 rafters + 2 ring purlins
  const pc = P.timberDark;
  addBeam(mesh, { from: [0, wallTop - 0.1, 0], to: [0, roofTop - 0.5, 0], width: 0.16, height: 0.16, bevel: 0.02, color: pc });
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const cx = Math.cos(a), sz = Math.sin(a);
    const from = [cx * (half + 0.62), wallTop + 0.02, sz * (half + 0.62)];
    const to = [cx * 0.12, roofTop - 0.55, sz * 0.12];
    addBeam(mesh, { from, to, width: 0.11, height: 0.14, bevel: 0.018, color: vary(pc, rnd, 0.06) });
    if (i % 2 === 0) { const m = vadd(from, vmul(vsub(to, from), 0.5)); const p = [-sz, 0, cx]; addBeam(mesh, { from: vadd(m, vmul(p, 0.75)), to: vadd(m, vmul(p, -0.75)), width: 0.09, height: 0.1, bevel: 0.014, color: pc }); }
  }
  if (!LOD1) {
    // octagonal ring purlins tying the rafter cone together at two lifts
    for (const frac of [0.32, 0.62]) {
      const ringY = wallTop + (roofTop - 0.55 - wallTop) * frac;
      const ringR = (half + 0.62) * (1 - frac * 0.86);
      for (let i = 0; i < 8; i += 1) {
        const a0 = (i / 8) * Math.PI * 2 + Math.PI / 8, a1 = ((i + 1) / 8) * Math.PI * 2 + Math.PI / 8;
        addBeam(mesh, { from: [Math.cos(a0) * ringR, ringY, Math.sin(a0) * ringR], to: [Math.cos(a1) * ringR, ringY, Math.sin(a1) * ringR], width: 0.085, height: 0.1, bevel: 0.014, color: vary(P.timber, rnd, 0.06) });
      }
    }
    // a few roof battens spanning adjacent rafters low on the visible front-right sector
    for (let i = 0; i < 4; i += 1) {
      const t = 0.14 + i * 0.1;
      const rr = (half + 0.62) * (1 - t * 0.86), yy = wallTop + (roofTop - 0.55 - wallTop) * t;
      addBeam(mesh, { from: [Math.cos(-0.1) * rr, yy, Math.sin(-0.1) * rr], to: [Math.cos(1.5) * rr, yy, Math.sin(1.5) * rr], width: 0.055, height: 0.055, bevel: 0.01, color: vary(P.plankPale, rnd, 0.08) });
    }
  }
  mark(mesh, 'roof skeleton');
  // scaffold along the front-right + material stacks
  const sc = vary(P.timberGrey, rnd, 0.06);
  for (const [sx, sz] of [[2.35, 2.35], [2.35, 0.55], [0.55, 2.35]]) addBox(mesh, { center: [sx, 1.65, sz], size: [0.11, 3.3, 0.11], bevel: 0.018, color: vary(sc, rnd, 0.06) });
  for (const y of [1.1, 2.2]) {
    addBeam(mesh, { from: [2.35, y, 0.5], to: [2.35, y, 2.4], width: 0.09, height: 0.09, bevel: 0.014, color: sc });
    addBeam(mesh, { from: [0.5, y, 2.35], to: [2.4, y, 2.35], width: 0.09, height: 0.09, bevel: 0.014, color: sc });
  }
  addBeam(mesh, { from: [2.35, 2.24, 0.55], to: [0.55, 2.24, 2.35], width: 0.08, height: 0.08, bevel: 0.014, color: sc });
  if (!LOD1) {
    for (let i = 0; i < 4; i += 1) addBox(mesh, { center: [1.55, 2.28, 1.35 + i * 0.28], size: [1.5, 0.05, 0.24], bevel: 0.012, color: vary(P.timberLight, rnd, 0.08) });
  } else addBox(mesh, { center: [1.47, 2.28, 1.65], size: [1.55, 0.06, 1.1], bevel: 0, color: P.timberLight });
  // plank pile + loose stones at the front-left
  for (let i = 0; i < 5; i += 1) addBox(mesh, { center: [-1.75 - (LOD1 ? 0 : (i % 2) * 0.02), 0.045 + i * 0.075, half + 0.75 + (LOD1 ? 0 : (i % 3 - 1) * 0.03)], size: [2.0, 0.07, 0.3], bevel: 0.014, color: vary(i % 2 ? P.timberLight : P.timberPale, rnd, 0.08), basis: eulerBasis([0, (i % 2 ? 2 : -2), 0]) });
  if (!LOD1) for (let i = 0; i < 5; i += 1) addStone(mesh, rnd, { center: [-0.55 + rnd() * 0.4, 0.12 + (i > 2 ? 0.22 : 0), half + 0.72 + rnd() * 0.3], size: [0.36 + rnd() * 0.12, 0.22, 0.3 + rnd() * 0.1], rotY: rnd() * 90 });
  addLadder(mesh, { foot: [2.62, 0.02, 2.5], top: [2.4, 2.45, 2.38], width: 0.5, color: P.timberPale });
  addTowerBanner(mesh, { tatter: 0 });
  mark(mesh, 'scaffold+stacks');
  return {
    mesh,
    colliders: [
      { center: [0, 1.25, -half], size: [4.5, 2.5, 0.5] },
      { center: [-half, 1.25, 0], size: [0.5, 2.5, 4.5] },
      { center: [half, 1.25, 0], size: [0.5, 2.5, 4.5] },
      { center: [-(half + doorHalf + 0.25) / 2, 1.25, half], size: [half - doorHalf + 0.25, 2.5, 0.5] },
      { center: [(half + doorHalf + 0.25) / 2, 1.25, half], size: [half - doorHalf + 0.25, 2.5, 0.5] },
    ],
    meta: { door_clearance: { x_min: -0.56, x_max: 0.56, z: half, height: 2.05, walkable: true } },
  };
}

function buildDamaged() {
  const mesh = new ColourMesh();
  const rnd = rng(303);
  const hole = [1.1, wallTop + 2.1, 0.7];     // roof breach (front-right)
  const breach = [half + 0.1, stoneH + 0.7, 1.0]; // upper wall breach on the right-front bay
  const tint = kitColor((col, mat, c) => {
    const d = Math.min(vlen(vsub(c, hole)), vlen(vsub(c, breach)));
    const k = 1 - smooth(0.9, 3.6, d);
    let out = k > 0.01 ? mixc(col, mixc(P.char, P.soot, hash3(c[0] * 5, c[1] * 5, c[2] * 5)), k * 0.9) : col;
    if (mat === 'MI_RoundTiles' && vlen(vsub(c, hole)) < 2.9) out = mixc(out, P.soot, 0.35);
    return out;
  });
  addStoneBase(mesh, rnd, { extraSkip: (side, along, course) => side === 'right' && along > 0.35 && along < 1.7 && course >= 1, darken: 0.0 }); mark(mesh, 'stone base');
  addDoor(mesh, rnd, tint, { open: true, charred: 0.25 }); mark(mesh, 'door');
  addUpperStorey(mesh, rnd, tint, { panels: ['fl', 'fr', 'bl', 'br', 'l1', 'l2', 'r1'], charred: 0.25, brokenStuds: [[half, stoneH + 0.35, 0.55, 0.9], [half, stoneH + 0.45, 1.45, 1.1], [half, stoneH + 0.3, 2.6, 0.7]] });
  mark(mesh, 'upper storey');
  addGallery(mesh, rnd, { gap: true, charred: 0.3, skip: { rail_frontB: true, post_front3: true, post_fr: true, rail_right: true, railmid_right: true } }); mark(mesh, 'gallery');
  addRoof(mesh, rnd, tint, { hole, vane: true, charredVane: 0.4 });
  if (!LOD1) {
    // charred rafters poking through the torn roof hole + ridge beam stub near the breach
    const bc = () => mixc(vary(P.timberDark, rnd, 0.06), P.char, 0.72);
    for (const [dx2, dz2, len2, ry] of [[0.35, 0.55, 1.0, -0.9], [0.55, -0.35, 0.9, 0.4], [0.2, 0.9, 0.85, 2.2], [0.45, 0.1, 1.1, 1.1]]) {
      const from = [0.35, wallTop + 2.7, 0.35];
      const to = [dx2 + Math.cos(ry) * 0.55, wallTop + 2.1 + len2 * 0.12, dz2 + Math.sin(ry) * 0.45];
      addBeam(mesh, { from, to, width: 0.1, height: 0.13, bevel: 0.02, color: bc() });
      addSpike(mesh, { at: to, dir: [Math.cos(ry) * 0.6, -0.5, Math.sin(ry) * 0.6], len: 0.26, r: 0.06, sides: 4, color: P.charMid });
    }
    // torn tile stubs around the hole lip
    for (let i = 0; i < 5; i += 1) {
      const a = 0.6 + i * 1.15;
      addBox(mesh, { center: [hole[0] + Math.cos(a) * 1.35, hole[1] + 0.16 + Math.sin(a * 2) * 0.22, hole[2] + Math.sin(a) * 1.35], size: [0.34, 0.07, 0.3], bevel: 0.022, color: mixc(vary(P.roofTile, rnd, 0.12), P.soot, 0.45), basis: eulerBasis([(rnd() - 0.5) * 40, rnd() * 180, (rnd() - 0.5) * 40]) });
    }
  }
  mark(mesh, 'roof');
  addTowerBanner(mesh, { tatter: 0.55 }); mark(mesh, 'banner');
  addProps(mesh, rnd, tint); mark(mesh, 'props');
  addLadder(mesh, { foot: [L.ladderX - 0.1, 0.02, half + 1.32], top: [L.ladderX, 2.72, half + 0.42], width: 0.56, broken: true });
  mark(mesh, 'ladder');
  // rubble + fallen tiles below the breach, charred rafters
  addRubblePile(mesh, rnd, { cx: half + 0.75, cz: 1.0, rx: 1.0, rz: 1.35, count: 15, yMax: 0.55, big: 0.36, small: 0.12, darken: 0.45, tiles: 9, chips: 4 });
  addRubblePile(mesh, rnd, { cx: 1.1, cz: 0.7, rx: 0.9, rz: 0.9, count: 6, yMax: 0.3, big: 0.28, small: 0.1, darken: 0.5, tiles: 4 });
  addFallenBeam(mesh, rnd, [half + 0.3, 0.1, 0.2], [half + 1.7, 0.45, -0.6], { darken: 0.6 });
  addFallenBeam(mesh, rnd, [half + 0.25, 0.08, 1.9], [half + 1.4, 0.16, 2.9], { darken: 0.55, w: 0.13, h: 0.14 });
  mark(mesh, 'rubble');
  return {
    mesh,
    colliders: [
      { center: [0, wallTop / 2, -half], size: [4.5, wallTop, 0.5] },
      { center: [-half, wallTop / 2, 0], size: [0.5, wallTop, 4.5] },
      { center: [half, wallTop / 2, -0.55], size: [0.5, wallTop, 3.4] },
      { center: [-(half + doorHalf + 0.25) / 2, wallTop / 2, half], size: [half - doorHalf + 0.25, wallTop, 0.5] },
      { center: [(half + doorHalf + 0.25) / 2, wallTop / 2, half], size: [half - doorHalf + 0.25, wallTop, 0.5] },
    ],
    meta: { door_clearance: { x_min: -0.56, x_max: 0.56, z: half, height: 2.05, walkable: true }, roof_breach_center: hole },
  };
}

function buildDestroyed() {
  const mesh = new ColourMesh();
  const rnd = rng(304);
  const tint = kitColor((col, mat, c) => {
    const k = 0.28 + 0.42 * hash3(c[0] * 2, c[1] * 2, c[2] * 2);
    return mixc(col, mixc(P.char, P.soot, hash3(c[0] * 5, c[1] * 5, c[2] * 5)), k);
  });
  // jagged stone stump: courses 0..2 partial, taller broken corner fragment at back-left
  // ragged stump: each side keeps a core of its own height so it never reads as a closed tray
  for (const [name, coreH] of [['front', 0.5], ['back', 1.0], ['right', 0.5], ['left', 1.0]]) addStoneRing(mesh, rnd, {
    sides: SIDES.filter((sd) => sd.name === name), coreH, y0: 0, courses: 3, courseH: 0.5, depth: 0.34, protrude: 0.05, blockMin: 0.95, blockMax: 1.45, wrap: 0.17, darken: 0.38, gap: 0.04, mossy: 0.08,
    skip: (side, along, course) => {
      if (course < 0) return false;
      if (side === 'front' && Math.abs(along) < 0.74) return true;
      const h = hash3(along * 1.7 + side.length, course * 2.3, side.charCodeAt(0));
      if (course === 0) return h < 0.12;
      if (course === 1) return h < 0.7 && !(side === 'back' || (side === 'left' && along < 0.6));
      // course 2: only a broken back-left fragment remains
      return !(side === 'back' && along < -0.35) || h < 0.5;
    },
  });
  // broken corner pillar fragment (two more jagged courses at back-left)
  for (const [px, pz, yy, sx, sz] of [[-1.66, -1.66, 0.75, 0.78, 0.66], [-1.64, -1.64, 1.19, 0.76, 0.64], [-1.62, -1.62, 1.62, 0.72, 0.62], [-1.56, -1.60, 2.04, 0.58, 0.5], [-1.72, -1.5, 2.32, 0.36, 0.34]]) {
    addStone(mesh, rnd, { center: [px, yy, pz], size: [sx, 0.44, sz], rotY: (rnd() - 0.5) * 8, tiltX: (rnd() - 0.5) * 8, tiltZ: (rnd() - 0.5) * 8, darken: 0.45 });
  }
  // loose rim stones / fallen cap blocks around the stump top
  if (!LOD1) for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2 + 0.5;
    addStone(mesh, rnd, { center: [Math.cos(a) * 1.62, 0.22 + rnd() * 0.22, Math.sin(a) * 1.62], size: [0.52 + rnd() * 0.22, 0.3 + rnd() * 0.16, 0.42 + rnd() * 0.16], rotY: rnd() * 180, tiltX: (rnd() - 0.5) * 34, tiltZ: (rnd() - 0.5) * 34, darken: 0.42 });
  }
  // charred interior floor / ash bed
  addBox(mesh, { center: [0.1, 0.04, 0.1], size: [2.15, 0.08, 2.15], bevel: 0, color: mixc(P.soot, P.char, 0.55), basis: eulerBasis([0, 6, 0]) });
  if (!LOD1) for (const [px, pz, rot, len2] of [[-0.55, 0.45, 8, 1.5], [0.42, -0.5, -14, 1.3], [0.6, 0.65, 78, 1.1], [-0.65, -0.6, 96, 0.9]]) {
    addBox(mesh, { center: [px, 0.115, pz], size: [len2, 0.055, 0.24], bevel: 0.012, color: mixc(vary(P.timberDark, rnd, 0.1), P.char, 0.55), basis: eulerBasis([0, rot, 0]) });
  }
  mark(mesh, 'stone stump');
  // broken charred framing standing on the stub
  const cc = mixc(P.timberDark, P.char, 0.55);
  const stubs = [[-1.9, 2.3, -1.9, 1.25], [-1.9, 2.3, 1.85, 0.75], [1.9, 2.3, -1.9, 0.95], [1.9, 2.3, 0.2, 0.55], [-0.6, 2.3, -1.95, 0.85], [0.4, 2.3, -1.95, 0.5], [-1.95, 2.3, -0.5, 0.7], [1.2, 2.3, 1.9, 0.45]];
  for (const [sx, , sz, len] of stubs) {
    const sy = 0, sh = 1.1 + len; // posts stand on the ground
    addBox(mesh, { center: [sx, sy + sh / 2, sz], size: [0.16, sh, 0.16], bevel: 0.024, color: vary(cc, rnd, 0.08), basis: eulerBasis([(rnd() - 0.5) * 22, 0, (rnd() - 0.5) * 22]) });
    if (!LOD1) addSpike(mesh, { at: [sx, sy + sh, sz], dir: [(rnd() - 0.5) * 0.4, 1, (rnd() - 0.5) * 0.4], len: 0.22, r: 0.06, sides: 4, color: P.charMid });
  }
  // fallen upper-storey wall panel lying flat outside the stump (left side), not a standing billboard
  {
    const tmp = new ColourMesh();
    addKitT(tmp, 'Wall_Plaster_Straight', { x: 0, y: 0, z: 0 }, tint);
    const B = eulerBasis([-86, 10, 6]);
    const T = [-2.1, 0.34, 1.05];
    addMesh(mesh, tmp, (p) => { const q = applyBasis(B, p); return [T[0] + q[0], Math.max(0.04, T[1] + q[1] - 0.1), T[2] + q[2]]; });
  }
  // collapsed conical roof: tiled sheet heap at the right-rear (matches collider 2) + spill
  addTileHeap(mesh, rnd, { cx: 2.45, cz: -1.35, w: 2.0, d: 2.45, yaw: 116, rise: 0.86, yLow: 0.1, rows: 6, cols: 6, seed: 71, soot: 0.55, darken: 0.16 });
  addTileHeap(mesh, rnd, { cx: -1.75, cz: 1.8, w: 1.25, d: 1.45, yaw: -32, rise: 0.42, yLow: 0.08, rows: 3, cols: 3, seed: 43, soot: 0.62 });
  mark(mesh, 'roof heap');
  // fallen rafters / king pole + bent weather vane lying on the debris
  const rc = mixc(P.timber, P.char, 0.55);
  addFallenBeam(mesh, rnd, [-0.4, 0.35, 0.9], [2.1, 1.15, -0.7], { w: 0.14, h: 0.16, color: rc });
  addFallenBeam(mesh, rnd, [0.4, 0.2, -1.5], [2.5, 0.82, -2.1], { w: 0.12, h: 0.14, color: rc });
  addFallenBeam(mesh, rnd, [1.3, 0.16, 0.2], [3.35, 0.5, -1.2], { w: 0.11, h: 0.14, color: mixc(P.timberDark, P.char, 0.6) });
  addFallenBeam(mesh, rnd, [-1.9, 0.62, -1.35], [0.7, 0.2, -1.95], { w: 0.15, h: 0.17, color: rc });
  addBeam(mesh, { from: [1.2, 0.1, -0.35], to: [3.15, 0.18, -1.85], width: 0.055, height: 0.055, bevel: 0.012, color: mixc(P.iron, P.char, 0.35) });
  addSpike(mesh, { at: [3.15, 0.18, -1.85], dir: [0.78, 0.04, -0.6], len: 0.22, r: 0.07, sides: 4, color: mixc(P.iron, P.char, 0.3), tipColor: P.ironLight });
  // wreckage: fallen ladder, broken banner, beams, crates, rubble fields
  addLadder(mesh, { foot: [2.9, 0.08, 1.6], top: [0.7, 0.22, 3.25], width: 0.52, broken: true, color: P.charMid });
  addBanner(mesh, { x: 1.6, y: 0.14, z: 3.1, rotY: 62, w: 0.95, h: 1.0, col: mixc(P.cloth, P.char, 0.45), trim: mixc(P.clothGold, P.char, 0.4), dark: P.clothDark, tatter: 0.8, emblem: false, clothOnly: true });
  addFallenBeam(mesh, rnd, [-0.6, 0.12, 2.35], [1.3, 0.3, 3.2], { darken: 0.65, w: 0.16, h: 0.16 });
  addFallenBeam(mesh, rnd, [-2.7, 0.1, -0.4], [-1.5, 0.22, 0.95], { darken: 0.6, w: 0.14, h: 0.15 });
  addFallenBeam(mesh, rnd, [0.3, 0.1, 0.7], [-0.9, 0.42, 1.2], { darken: 0.6, w: 0.13, h: 0.14 });
  addFallenBeam(mesh, rnd, [1.2, 0.08, -2.6], [2.6, 0.2, -2.1], { darken: 0.65, w: 0.15, h: 0.15 });
  // smashed crate planks + barrel staves
  for (const [px, pz, rot, tl] of [[-2.3, 2.45, 28, 0.72], [-2.05, 2.72, -14, 0.62], [2.25, 2.35, 64, 0.58]]) {
    addBox(mesh, { center: [px, 0.1, pz], size: [tl, 0.06, 0.2], bevel: 0.014, color: mixc(vary(P.timberLight, rnd, 0.1), P.char, 0.3), basis: eulerBasis([(rnd() - 0.5) * 12, rot, (rnd() - 0.5) * 10]) });
  }
  addRubblePile(mesh, rnd, { cx: 0.0, cz: 0.0, rx: 1.7, rz: 1.7, count: 34, yMax: 0.85, big: 0.44, small: 0.13, darken: 0.42, tiles: 22, chips: 8 });
  addRubblePile(mesh, rnd, { cx: 0.05, cz: 0.05, rx: 0.95, rz: 0.95, count: 16, yMax: 0.55, big: 0.36, small: 0.11, darken: 0.5, tiles: 8, chips: 3, yBase: 0.06 });
  addRubblePile(mesh, rnd, { cx: -1.9, cz: 2.1, rx: 1.1, rz: 1.0, count: 18, yMax: 0.42, big: 0.34, small: 0.11, darken: 0.38, tiles: 12, chips: 4 });
  addRubblePile(mesh, rnd, { cx: 2.7, cz: 0.6, rx: 0.95, rz: 1.3, count: 16, yMax: 0.36, big: 0.3, small: 0.11, darken: 0.42, tiles: 12, chips: 4 });
  if (!LOD1) {
    addStone(mesh, rnd, { center: [-2.55, 0.14, 1.9], size: [0.8, 0.3, 0.5], rotY: 25, darken: 0.3 });
    addStone(mesh, rnd, { center: [2.45, 0.12, 2.55], size: [0.6, 0.26, 0.44], rotY: -40, darken: 0.35 });
  }
  mark(mesh, 'wreckage+rubble');
  return {
    mesh,
    colliders: [
      { center: [0, 0.75, 0], size: [4.5, 1.5, 4.5] },
      { center: [2.9, 0.5, -1.5], size: [2.6, 1.0, 2.8] },
    ],
  };
}

await finalizeAsset({
  assetId: ASSET_ID,
  name: 'Watchtower',
  kind: 'defence_tower',
  resDir: RES_DIR,
  budget: BUDGET,
  lod1Begin: 55.0,
  generator: 'aether c2-defence build_watchtower',
  states: [['under_construction', buildUnderConstruction], ['intact', buildIntact], ['damaged', buildDamaged], ['destroyed', buildDestroyed]],
  meta: {
    pair: 'C2 Faith & defence — Wave 1 second half',
    source_pack: 'Medieval Village MegaKit (Quaternius, CC0) + custom bevelled geometry',
    pivot: 'ground centre of the 4.0 x 4.0 m wall square (wall centre planes x = ±2.0, z = ±2.0)',
    facing: '+Z (door, ladder, banner)',
    door_direction: '+Z',
    footprint: { width: 4.0, depth: 4.0, wall_w: 4.0, wall_d: 4.0, note: 'wall centre planes; gallery overhang 0.40 m → 4.8 m, roof overhang 5.65 m diameter' },
    tile_module_m: 4.0,
    region_tag: 'temperate_village',
    region_tags_note: 'single vertex-colour material works in all biomes; primary tag matches house_01',
    material: 'one shared white PBR vertex-colour material (roughness 0.8, metallic 0)',
    door_clearance: { x_min: -0.56, x_max: 0.56, z: 2.0, height: 2.05, note: 'walkable ground-floor doorway on +Z (open in under_construction, intact, damaged; destroyed = stump blocker)' },
    ladder: { x: 1.35, foot_z: 3.22, gallery_y: 2.5, note: 'leaning ladder to the gallery ring, right of the door' },
    mount_points: { banner_top: [-0.55, 4.78, 2.50], vane_top: [0, 13.45, 0], door_center: [0, 0, 2.0] },
    lod: 'LOD0 full geometry; LOD1 authored (bevel-free boxes, dropped braces/railings/window frames, cone roof stand-in, kit panels kept) + gltfpack -noq -kn -km -si 1.0',
    tile_notes: 'gallery outer edge at ±2.40; roof eave radius 2.83; keep 2.4 m clear around the footprint for the ladder and props on +Z.',
  },
}).catch((err) => { console.error(err); process.exit(1); });
