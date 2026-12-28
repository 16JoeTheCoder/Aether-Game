#!/usr/bin/env node
// build_granary.mjs - Pair B (Work) Wave 1: GRANARY - raised storehouse on stone piers with
// timber stairs to a front (+Z) door, vented tiled roof (ridge cupola with louvred slats),
// burlap sacks, grain barrels, crates and a painted wheat-sheaf board.
// Four swap-in-place states: under_construction, intact, damaged, destroyed.
//   node assets/tools/asset-pipeline/pairs/b2-work-b/build_granary.mjs [--no-lod]
//
// WHERE QWEN EDITS: palette P + makeKitColor() options, buildCupola(), buildStairs(), buildStock(),
//   buildSheafBoard(), and per-state composition. DO NOT EDIT: LAYOUT, COLLIDERS, writeAsset() call.
import {
  P, LOD, ColourMesh, rng, hex, mixc, scalec, clamp01, vary, lerp, hash3, eulerBasis, vadd, vlen, vsub,
  addBox, addBeam, addBlob, addSpike, addTube, addLathe, addStone, addPlinth, addPlankDeck, addPlank, addSack, addBarrel, addCrate,
  addBasket, addPot, addRubblePile, addAshMound, addGrainMound, addScaffold, addLadder, addLantern, addLanternBracket,
  makeKitColor, scorchAt, addRoofSlabLod, addKitLod, addKit, addFallenRoofPanel, addMasonryStub, writeAsset,
} from './lib_work.mjs';

const ASSET_ID = 'granary';
// ── LAYOUT (metres; pivot on ground at footprint centre; door + stairs on +Z at x=+1.0) ─────────
const halfW = 2.0, halfD = 2.0;
const floorY = 0.82, storey = 3.12, wallTop = floorY + storey;      // 3.94
const ridgeTop = wallTop + 3.73;                                     // 7.67
const roofY = (x) => wallTop - 0.1 + 3.83 * (1 - Math.min(1, Math.abs(x) / 2.76));
const ROOF = { cx: 0, cz: 0, halfSpan: 2.76, halfLen: 2.75, eaveY: wallTop - 0.1, rise: 3.83, axis: 'z', col: P.roofTileDark, gableCol: null };
const DOOR_X = 1.0;
// stairs: landing at floor level z = halfD+0.02..halfD+0.46, then 5 treads descending toward +Z
const STAIR = { n: 5, rise: floorY / 5, tread: 0.255, w: 1.16, x: DOOR_X, z0: halfD + 0.44 };

const kitBase = makeKitColor({ wallTop, eave: 0.1, tile: 1.0, plaster: 1.02 });
function K(mesh, name, place, tint = kitBase, filter = null) {
  if (LOD.simple) {
    if (place.roofLod) { addRoofSlabLod(mesh, place.roofLod === true ? ROOF : place.roofLod); return 0; }
    return addKitLod(mesh, name, place, tint, { roof: ROOF });
  }
  return addKit(mesh, name, place, { colorFn: tint, filter });
}
const bx = (mesh, cx, cy, cz, sx, sy, sz, color, bevel = 0.02, rot = null, edge = null) =>
  addBox(mesh, { center: [cx, cy, cz], size: [sx, sy, sz], bevel, color, edgeColor: edge ?? scalec(color, 1.15), basis: rot ? eulerBasis(rot) : undefined });
const beam = (mesh, a, b, w, h, color, up = [0, 1, 0], bevel = 0.018) => addBeam(mesh, { from: a, to: b, width: w, height: h, bevel, color, edgeColor: scalec(color, 1.16), up });
const timber = (rnd, k = 0) => vary(mixc(P.timber, P.timberDark, k), rnd, 0.07);

// ── SHAPE: raised substructure (stone piers + cap slabs, sill beams, joists, X-braces, deck) ────
const PIERS = [[-1.82, -1.82], [0, -1.82], [1.82, -1.82], [-1.82, 0], [1.82, 0], [-1.82, 1.82], [0, 1.82], [1.82, 1.82]];
function pier(mesh, rnd, x, z, { h = 0.62, tiltX = 0, tiltZ = 0, cap = true, darken = 0 } = {}) {
  const B = eulerBasis([tiltX, 0, tiltZ]);
  // authored two-course ashlar pier: lower course split along X, upper split along Z (interlocked
  // joints over a dark mortar core), wider bevelled cap stone on top — each block slightly jittered
  const ch = h / 2;
  const tones = [P.stone[1], P.stone[3], P.stone[0], P.stone[4]];
  const blockC = (k, i) => mixc(vary(tones[(i + k * 2) % tones.length], rnd, 0.09), P.charMid, darken * 0.45);
  for (let k = 0; k < 2; k += 1) {
    const y = k * ch + ch / 2, sw = 0.60 - k * 0.03, bw = sw * 0.475;
    if (k === 0) for (const sx of [-1, 1]) addBox(mesh, { center: [x + sx * (bw / 2 + 0.008), y, z], size: [bw, ch - 0.028, sw], bevel: 0.03, color: blockC(k, sx > 0 ? 1 : 0), edgeColor: scalec(P.stone[2], 0.98), basis: B });
    else for (const sz of [-1, 1]) addBox(mesh, { center: [x, y, z + sz * (bw / 2 + 0.008)], size: [sw, ch - 0.028, bw], bevel: 0.03, color: blockC(k, sz > 0 ? 2 : 3), edgeColor: scalec(P.stone[0], 1.05), basis: B });
  }
  addBox(mesh, { center: [x, h * 0.5, z], size: [0.5, h, 0.5], bevel: 0, color: mixc(P.mortar, P.charMid, 0.4), basis: B });
  if (cap) addBox(mesh, { center: [x, h + 0.045, z], size: [0.7, 0.11, 0.7], bevel: 0.035, color: mixc(vary(P.stone[2], rnd, 0.06), P.charMid, darken * 0.4), edgeColor: scalec(P.stone[0], 1.08), basis: B });
}
function buildSubstructure(mesh, rnd, { deck = true, joists = true, braces = true, piers = 8, darken = 0, skipPiers = [] } = {}) {
  PIERS.slice(0, piers).forEach(([x, z], i) => { if (!skipPiers.includes(i)) pier(mesh, rnd, x, z, { darken }); });
  if (!joists) return;
  const y = floorY - 0.14, c = () => vary(P.timberDark, rnd, 0.06);
  for (const sz of [-1, 1]) beam(mesh, [-halfW - 0.1, y, sz * (halfD + 0.04)], [halfW + 0.1, y, sz * (halfD + 0.04)], 0.17, 0.19, c(), [0, 0, 1], 0.022);
  for (const sx of [-1, 1]) beam(mesh, [sx * (halfW + 0.04), y, -halfD - 0.1], [sx * (halfW + 0.04), y, halfD + 0.1], 0.17, 0.19, c(), [1, 0, 0], 0.022);
  for (let i = 0; i < 5; i += 1) { const x = -halfW + 0.26 + i * 0.87; beam(mesh, [x, y - 0.04, -halfD], [x, y - 0.04, halfD], 0.11, 0.15, vary(P.timber, rnd, 0.06)); }
  if (braces) {
    for (const sx of [-1, 1]) {
      beam(mesh, [sx * 1.82, 0.12, -1.82], [sx * 1.82, 0.66, 0.1], 0.09, 0.1, c(), [1, 0, 0]);
      beam(mesh, [sx * 1.82, 0.12, 1.82], [sx * 1.82, 0.66, -0.1], 0.09, 0.1, c(), [1, 0, 0]);
      beam(mesh, [sx * 1.82, 0.12, 1.82], [sx * 0.1, 0.66, 1.82], 0.09, 0.1, c(), [0, 0, 1]);
      beam(mesh, [sx * 1.82, 0.12, -1.82], [sx * 0.1, 0.66, -1.82], 0.09, 0.1, c(), [0, 0, 1]);
    }
  }
  // edge planks only: the interior deck rows are enclosed by walls (hidden geometry removed for budget)
  if (deck) addPlankDeck(mesh, rnd, { x0: -halfW - 0.06, x1: halfW + 0.06, z0: -halfD - 0.06, z1: halfD + 0.06, y: floorY, axis: 'x', n: 9, thick: 0.055, skip: (i) => i > 0 && i < 8 });
}

// ── SHAPE: walls (kit panels) ───────────────────────────────────────────────────────────────────
function buildWalls(mesh, rnd, { tint = kitBase, front = [true, true], back = [true, true], left = [true, true], right = [true, true], door = true, filters = {} } = {}) {
  // front (+Z): x=-1 window bay, x=+1 door bay
  if (front[0]) K(mesh, 'Wall_UnevenBrick_Window_Wide_Round', { x: -1, y: floorY, z: halfD }, tint, filters.frontL || null);
  if (front[1]) K(mesh, 'Wall_Plaster_Door_Round', { x: 1, y: floorY, z: halfD }, tint, filters.frontR || null);
  // back (-Z)
  if (back[0]) K(mesh, 'Wall_UnevenBrick_Straight', { x: -1, y: floorY, z: -halfD, rotY: 180 }, tint, filters.backL || null);
  if (back[1]) K(mesh, 'Wall_UnevenBrick_Straight', { x: 1, y: floorY, z: -halfD, rotY: 180 }, tint, filters.backR || null);
  // left (-X): back bay brick, front bay plaster
  if (left[0]) K(mesh, 'Wall_UnevenBrick_Straight', { x: -halfW, y: floorY, z: -1, rotY: -90 }, tint, filters.leftB || null);
  if (left[1]) K(mesh, 'Wall_Plaster_Straight', { x: -halfW, y: floorY, z: 1, rotY: -90 }, tint, filters.leftF || null);
  // right (+X)
  if (right[0]) K(mesh, 'Wall_Plaster_Straight', { x: halfW, y: floorY, z: -1, rotY: 90 }, tint, filters.rightB || null);
  if (right[1]) K(mesh, 'Wall_UnevenBrick_Straight', { x: halfW, y: floorY, z: 1, rotY: 90 }, tint, filters.rightF || null);
  if (door && front[1]) {
    K(mesh, 'Window_Wide_Round1', { x: -1, y: floorY, z: halfD }, tint, filters.frontL || null);
    if (!LOD.simple) K(mesh, 'WindowShutters_Wide_Round_Closed', { x: -1, y: floorY, z: halfD }, tint);
    K(mesh, 'DoorFrame_Round_WoodDark', { x: DOOR_X, y: floorY, z: halfD }, tint);
  }
}
/** Corner posts + belt beams wrapping the box + eave brackets. */
function buildFrameTrim(mesh, rnd, { charred = 0, brackets = true } = {}) {
  const c = () => mixc(timber(rnd, 0.25), P.char, charred * 0.75);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(mesh, sx * halfW, floorY + storey / 2, sz * halfD, 0.2, storey, 0.2, c(), 0.026);
  // sill trim at floor level + top belt beam
  for (const sz of [-1, 1]) { beam(mesh, [-halfW - 0.12, floorY + 0.09, sz * (halfD + 0.05)], [halfW + 0.12, floorY + 0.09, sz * (halfD + 0.05)], 0.12, 0.17, c(), [0, 0, 1], 0.02); beam(mesh, [-halfW - 0.14, wallTop - 0.1, sz * (halfD + 0.05)], [halfW + 0.14, wallTop - 0.1, sz * (halfD + 0.05)], 0.16, 0.2, c(), [0, 0, 1], 0.022); }
  for (const sx of [-1, 1]) { beam(mesh, [sx * (halfW + 0.05), floorY + 0.09, -halfD - 0.12], [sx * (halfW + 0.05), floorY + 0.09, halfD + 0.12], 0.12, 0.17, c(), [1, 0, 0], 0.02); beam(mesh, [sx * (halfW + 0.05), wallTop - 0.1, -halfD - 0.14], [sx * (halfW + 0.05), wallTop - 0.1, halfD + 0.14], 0.16, 0.2, c(), [0, 1, 0], 0.022); }
  // diagonal braces under the belt beam on each face
  if (!LOD.simple) for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    beam(mesh, [sx * halfW, wallTop - 0.68, sz * (halfD + 0.1)], [sx * (halfW - 0.68), wallTop - 0.16, sz * (halfD + 0.1)], 0.1, 0.12, c(), [0, 1, 0]);
    beam(mesh, [sx * (halfW + 0.1), wallTop - 0.68, sz * halfD], [sx * (halfW + 0.1), wallTop - 0.16, sz * (halfD - 0.68)], 0.1, 0.12, c(), [1, 0, 0]);
  }
  // eave brackets on the side eaves + gable bargeboards
  if (brackets && !LOD.simple) for (const sx of [-1, 1]) for (const z of [-1.6, -0.55, 0.55, 1.6]) beam(mesh, [sx * (halfW + 0.14), wallTop - 0.5, z], [sx * 2.62, wallTop - 0.22, z], 0.09, 0.11, c(), [0, 0, 1], 0.016);
  for (const sz of [-1, 1]) for (const sx of [-1, 1]) beam(mesh, [0, ridgeTop - 0.3, sz * (halfD + 0.72)], [sx * 2.66, wallTop - 0.2, sz * (halfD + 0.72)], 0.09, 0.19, c(), [0, 1, 0], 0.018);
}

// ── SHAPE: roof with ridge cupola vent ──────────────────────────────────────────────────────────
function buildRoof(mesh, rnd, { tint = kitBase, roofFilter = null, gables = [true, true], gableTint = null, ridgeCaps = true, cupola = 'full' } = {}) {
  const rp = { x: 0, y: wallTop, z: 0 };
  if (roofFilter) { rp.filter = roofFilter; rp.roofLod = { ...ROOF, halfLen: 2.0, cz: 0.6, eaveY: wallTop - 0.1 }; } else rp.roofLod = true;
  K(mesh, 'Roof_RoundTiles_4x4', rp, gableTint || tint, roofFilter);
  if (gables[0]) K(mesh, 'Roof_Front_Brick4', { x: 0, y: wallTop, z: halfD }, gableTint || tint);
  if (gables[1]) K(mesh, 'Roof_Front_Brick4', { x: 0, y: wallTop, z: -halfD, rotY: 180 }, gableTint || tint);
  if (ridgeCaps) for (let i = 0; i < 6; i += 1) {
    if (roofFilter && i < 2) continue;
    bx(mesh, 0, wallTop + 3.76, -2.1 + i * 0.84, 0.34, 0.13, 0.8, mixc(P.roofTile, P.roofTileDark, 0.3 + 0.35 * rnd()), 0.03, [0, (rnd() - 0.5) * 3, 0]);
  }
  // moss cushions on the side slopes (flat, desaturated weathered patches)
  if (!LOD.simple) for (const [mx, mz, mr] of [[1.55, -1.2, 0.28], [-1.7, 1.1, 0.3], [-1.3, -1.6, 0.22]]) addBlob(mesh, { center: [mx, roofY(mx) + 0.035, mz], radii: [mr * 1.05, mr * 0.3, mr * 1.45], seg: 7, rings: 4, color: vary(P.roofMoss, rnd, 0.1), colorFn: (c, n) => scalec(mixc(P.roofMoss, P.roofTileDark, 0.28 + 0.3 * hash3(c[0] * 9, c[1] * 9, c[2] * 9)), 0.85 + 0.22 * n[1]) });
  buildCupola(mesh, rnd, cupola);
}
/** Ridge cupola vent: 4 corner posts, louvred slat banks on 4 sides, tiled pyramid cap. */
function buildCupola(mesh, rnd, mode = 'full') {
  if (!mode) return;
  const y0 = ridgeTop - 0.42, h = 0.95, r = 0.44;
  const c = () => vary(P.timberDark, rnd, 0.06);
  // saddle box that straddles the ridge
  bx(mesh, 0, y0 + 0.05, 0, 1.06, 0.16, 1.6, vary(P.timberDark, rnd, 0.06), 0.03);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(mesh, sx * r, y0 + h / 2, sz * r, 0.1, h, 0.1, c(), 0.02);
  // louvre slats on all four sides (3 rows, tilted 28 deg)
  for (let lv = 0; lv < 3; lv += 1) {
    const y = y0 + 0.26 + lv * 0.22, col = vary(P.timberLight, rnd, 0.08);
    if (LOD.simple) { bx(mesh, 0, y, r + 0.02, 0.8, 0.1, 0.045, col, 0); bx(mesh, 0, y, -r - 0.02, 0.8, 0.1, 0.045, col, 0); bx(mesh, r + 0.02, y, 0, 0.045, 0.1, 0.8, col, 0); bx(mesh, -r - 0.02, y, 0, 0.045, 0.1, 0.8, col, 0); continue; }
    for (const s of [-1, 1]) {
      bx(mesh, 0, y, s * (r + 0.01), 0.82, 0.055, 0.09, col, 0.014, [s * 28, 0, 0]);
      bx(mesh, s * (r + 0.01), y, 0, 0.09, 0.055, 0.82, col, 0.014, [0, 0, -s * 28]);
    }
  }
  // top plate + pyramid tile cap + finial
  const topY = y0 + h + 0.04;
  bx(mesh, 0, topY, 0, 1.12, 0.1, 1.12, vary(P.timberDark, rnd, 0.05), 0.03);
  if (mode === 'full') {
    // curved segmented bell cupola (8 facets, ogee profile) instead of a flat 4-face pyramid
    addLathe(mesh, { x: 0, y: topY + 0.04, z: 0, sides: 8, profile: [[0.95, 0], [0.86, 0.1], [0.66, 0.24], [0.4, 0.38], [0.16, 0.48], [0.02, 0.56]], capTop: false, capBottom: false, colFn: (b, i) => mixc(mixc(P.roofTile, P.roofTileDark, 0.2 + 0.12 * b), P.roofTileDark, (i % 2) * 0.18) });
    addBox(mesh, { center: [0, topY + 0.015, 0], size: [1.42, 0.07, 1.42], bevel: 0.02, color: P.roofTileDark });
    addSpike(mesh, { at: [0, topY + 0.5, 0], dir: [0, 1, 0], len: 0.34, r: 0.07, sides: 5, color: P.iron });
  } else if (mode === 'frame') {
    // unfinished: posts only reach past the plate, a couple of slats, two cap rafters leaning
    bx(mesh, 0, topY + 0.26, 0, 0.08, 0.5, 0.08, c(), 0.016);
    beam(mesh, [-0.9, topY + 0.14, 0.65], [0, topY + 0.52, 0], 0.08, 0.1, c());
    beam(mesh, [0.9, topY + 0.14, -0.65], [0, topY + 0.52, 0], 0.08, 0.1, c());
  }
}

// ── SHAPE: timber stairs + landing + rail ───────────────────────────────────────────────────────
function buildStairs(mesh, rnd, { steps = 5, rails = true, broken = false, skew = 0 } = {}) {
  const { n, rise, tread, w, x, z0 } = STAIR;
  const c = () => vary(P.timber, rnd, 0.07);
  // landing deck (at floor level, just in front of the door threshold)
  addPlankDeck(mesh, rnd, { x0: x - w / 2 - 0.1, x1: x + w / 2 + 0.1, z0: halfD + 0.02, z1: z0 + 0.02, y: floorY - 0.015, axis: 'z', n: 5, thick: 0.055 });
  // landing fascia + support brackets
  beam(mesh, [x - w / 2 - 0.1, floorY - 0.11, z0 + 0.03], [x + w / 2 + 0.1, floorY - 0.11, z0 + 0.03], 0.09, 0.16, c(), [0, 0, 1]);
  for (const sx of [-1, 1]) beam(mesh, [x + sx * (w / 2 + 0.04), 0.04, z0 - 0.12], [x + sx * (w / 2 + 0.04), floorY - 0.1, z0 + 0.0], 0.09, 0.1, c(), [0, 0, 1]);
  // treads: k=0 is the highest step (just below the landing), k=n-1 the ground step
  for (let k = 0; k < steps; k += 1) {
    if (broken && (k === 1 || k === 2)) continue;
    const topY = floorY - (k + 1) * rise, zc = z0 + 0.04 + k * tread + tread / 2 + 0.03;
    const col = vary(k % 2 ? P.plank : P.plankPale, rnd, 0.07);
    if (broken && k === 3) { // hanging tread tilted off the stringer
      bx(mesh, x + 0.12, topY - 0.06, zc + 0.06, w - 0.06, 0.055, tread + 0.03, col, 0.016, [24, 8, -16]);
      continue;
    }
    addBox(mesh, { center: [x, topY - 0.03, zc], size: [w, 0.055, tread + 0.04], bevel: 0.016, color: col, edgeColor: scalec(P.plankPale, 1.05), basis: eulerBasis([0, skew * (k - 2) * 0.6, 0]) });
    // riser face (closed string look)
    addBox(mesh, { center: [x, topY - rise / 2 - 0.03, zc + tread / 2 - 0.01], size: [w - 0.04, rise - 0.02, 0.045], bevel: 0.012, color: mixc(col, P.timberDark, 0.3) });
  }
  // stringers
  if (!broken) for (const sx of [-1, 1]) beam(mesh, [x + sx * (w / 2 + 0.03), 0.06, z0 + 0.04 + steps * tread + 0.06], [x + sx * (w / 2 + 0.03), floorY - 0.1, z0 + 0.02], 0.085, 0.22, vary(P.timberDark, rnd, 0.06), [1, 0, 0]);
  else { beam(mesh, [x - w / 2 - 0.03, 0.06, z0 + 0.05 + steps * tread + 0.06], [x - w / 2 - 0.03, floorY - 0.1, z0 + 0.02], 0.085, 0.22, vary(P.timberDark, rnd, 0.06), [1, 0, 0]); beam(mesh, [x + w / 2 - 0.15, 0.08, z0 + 0.05 + steps * tread + 0.08], [x + w / 2 + 0.45, 0.12, z0 + 1.2], 0.085, 0.2, vary(P.timberDark, rnd, 0.06), [0, 0, 1]); }
  if (!rails) return;
  // newel posts with pyramid caps + sloped handrails + landing rails
  for (const sx of [-1, 1]) {
    const px = x + sx * (w / 2 + 0.1);
    bx(mesh, px, floorY + 0.42, z0 + 0.02, 0.13, 1.52, 0.13, c(), 0.024);
    addSpike(mesh, { at: [px, floorY + 1.18, z0 + 0.02], dir: [0, 1, 0], len: 0.17, r: 0.11, sides: 4, color: P.timberDark, phase: Math.PI / 4 });
    bx(mesh, px, 0.5 + (floorY - 0.1) / 2 + 0.42, z0 + 1.32, 0.11, 1.16, 0.11, c(), 0.022);
    if (!(broken && sx > 0)) {
      beam(mesh, [px, floorY + 0.74, z0 + 1.86], [px, floorY + 1.12, z0 + 0.02], 0.08, 0.09, c(), [0, 1, 0], 0.016);
      // landing side rail (to the front corner post)
      bx(mesh, px, floorY + 0.56, halfD + 0.06, 0.13, 1.16, 0.13, c(), 0.022);
      addSpike(mesh, { at: [px, floorY + 1.14, halfD + 0.06], dir: [0, 1, 0], len: 0.16, r: 0.1, sides: 4, color: P.timberDark, phase: Math.PI / 4 });
      beam(mesh, [px, floorY + 0.92, z0 + 0.02], [px, floorY + 0.92, halfD + 0.04], 0.075, 0.085, c(), [0, 1, 0], 0.016);
    } else {
      beam(mesh, [px, floorY + 0.7, z0 + 1.15], [px + 0.35, floorY - 0.2, z0 + 1.85], 0.08, 0.09, c(), [0, 1, 0], 0.016);
    }
  }
  // back landing gate rails (either side of the door landing)
  for (const sx of [-1, 1]) beam(mesh, [x + sx * (w / 2 + 0.08), floorY + 0.6, halfD + 0.04], [x + sx * (w / 2 + 0.08), floorY + 0.6, z0 + 0.02], 0.06, 0.07, c(), [0, 1, 0], 0.014);
}

// ── SHAPE: wheat-sheaf board above the door ─────────────────────────────────────────────────────
function buildSheafBoard(mesh, rnd, { x = DOOR_X, y = floorY + 2.86, z = halfD + 0.34, rotZ = 0, drop = 0 } = {}) {
  const B = eulerBasis([0, 0, rotZ]);
  addBox(mesh, { center: [x, y - drop, z], size: [0.74, 0.4, 0.055], bevel: 0.022, color: vary(P.timber, rnd, 0.05), edgeColor: P.timberLight, basis: B });
  if (LOD.simple) return;
  const at = (lx, ly, lz) => { const l = [lx, ly, lz]; return [x + B[0][0] * l[0] + B[0][1] * l[1] + B[0][2] * l[2], y - drop + B[1][0] * l[0] + B[1][1] * l[1] + B[1][2] * l[2], z + B[2][0] * l[0] + B[2][1] * l[1] + B[2][2] * l[2]]; };
  addBox(mesh, { center: at(0, 0, 0.03), size: [0.62, 0.29, 0.012], bevel: 0, color: mixc(P.canvas, P.clothGreen, 0.1), basis: B });
  // golden sheaf: 5 slanted grain ears fanning from a bound waist + band
  for (const [ang, col] of [[-42, P.wheatDark], [-21, P.wheat], [0, P.grainLight], [21, P.wheat], [42, P.wheatDark]]) {
    const a = ang * Math.PI / 180, cx = Math.sin(a) * 0.13, cy = Math.cos(a) * 0.02 - 0.04;
    addBox(mesh, { center: at(cx, cy - 0.02, 0.042), size: [0.045, 0.2, 0.012], bevel: 0, color: col, basis: eulerBasis([0, 0, rotZ + ang]) });
  }
  addBox(mesh, { center: at(0, -0.085, 0.048), size: [0.16, 0.04, 0.014], bevel: 0, color: P.clothRed, basis: B });
}

// ── SHAPE: stock (sacks, barrels, crates, grain) ────────────────────────────────────────────────
function buildStock(mesh, rnd, { full = true } = {}) {
  // pallet + stacked sacks front-left, one burst sack with grain spill near the stair foot
  for (const [px, pz] of [[-2.0, 2.3], [-1.35, 2.42], [-1.35, 2.3], [-2.0, 2.42]]) void px, pz;
  addPlankDeck(mesh, rnd, { x0: -2.75, x1: -1.25, z0: 2.15, z1: 2.85, y: 0.13, axis: 'x', n: 4, thick: 0.05 });
  for (const z of [2.2, 2.5, 2.8]) bx(mesh, -2.0, 0.05, z, 1.55, 0.09, 0.1, vary(P.timberDark, rnd, 0.06), 0.016);
  addSack(mesh, rnd, { x: -2.4, y: 0.13, z: 2.42, s: 0.95, rotY: 10 });
  addSack(mesh, rnd, { x: -1.78, y: 0.13, z: 2.48, s: 0.95, rotY: -6 });
  addSack(mesh, rnd, { x: -2.1, y: 0.13, z: 2.52, s: 0.92, rotY: 4, color: P.burlapLight });
  addSack(mesh, rnd, { x: -2.05, y: 0.78, z: 2.46, s: 0.86, rotY: 16, lying: true });
  // open sack with golden grain mound on top + spill
  addSack(mesh, rnd, { x: 2.85, y: 0, z: 1.5, s: 0.95, rotY: -20, lying: true, color: P.burlapLight });
  addGrainMound(mesh, rnd, { cx: 2.72, cz: 1.88, rx: 0.34, rz: 0.24, h: 0.11, y0: 0.0 });
  addGrainMound(mesh, rnd, { cx: 2.38, cz: 1.72, rx: 0.16, rz: 0.12, h: 0.05, y0: 0.002 });
  // barrels beside the right wall (the under-floor pair was hidden by the deck + piers, removed to
  // fund the ashlar piers)
  addBarrel(mesh, rnd, 2.72, -0.7, { r: 0.29, h: 0.74, rot: 0.6 });
  addBarrel(mesh, rnd, 2.7, -1.35, { r: 0.26, h: 0.68, rot: 0.2, stave: P.timberDark });
  // under-floor crates + crate of sacks beside the stairs (left)
  addCrate(mesh, rnd, { x: -1.15, y: 0, z: 1.3, w: 0.64, h: 0.56, d: 0.64, rotY: 6 });
  addCrate(mesh, rnd, { x: 0.75, y: 0, z: 1.35, w: 0.55, h: 0.5, d: 0.55, rotY: -8, color: P.plankPale });
  if (full) {
    addPot(mesh, rnd, -2.75, 1.5, { s: 0.95, plant: false });
    addPot(mesh, rnd, -2.55, 1.72, { s: 0.75, col: P.clayLight });
    // grain scoop + basket by the landing
    addBasket(mesh, rnd, { x: -0.35, y: 0, z: 2.5, r: 0.26, h: 0.24, kind: 'grain', count: 6 });
    // lantern bracket beside the door
    addLanternBracket(mesh, { x: 0.34, y: floorY + 2.05, z: halfD + 0.02, dir: 1, reach: 0.42, drop: 0.3 });
  }
}

// ── STATES ──────────────────────────────────────────────────────────────────────────────────────
function buildIntact() {
  const mesh = new ColourMesh(); const rnd = rng(3301);
  buildSubstructure(mesh, rnd, {});
  buildWalls(mesh, rnd, {});
  K(mesh, 'Door_4_Round', { x: DOOR_X - 0.555, y: floorY + 0.01, z: halfD + 0.01 });
  buildFrameTrim(mesh, rnd, {});
  buildRoof(mesh, rnd, {});
  buildStairs(mesh, rnd, {});
  buildStock(mesh, rnd, { full: true });
  buildSheafBoard(mesh, rnd, {});
  return {
    mesh, height: 8.7,
    colliders: [
      { center: [0, wallTop / 2, -halfD], size: [4.5, wallTop, 0.5], note: 'back wall' },
      { center: [-halfW, wallTop / 2, 0.05], size: [0.5, wallTop, 4.4], note: 'left wall' },
      { center: [halfW, wallTop / 2, 0.05], size: [0.5, wallTop, 4.4], note: 'right wall' },
      { center: [-0.95, wallTop / 2, halfD], size: [2.5, wallTop, 0.5], note: 'front-left window bay' },
      { center: [1.94, wallTop / 2, halfD], size: [0.62, wallTop, 0.5], note: 'front-right door jamb (door opening x 0.42..1.58 stays walkable)' },
      { center: [DOOR_X, floorY / 2 - 0.02, halfD + 0.25], size: [1.4, floorY - 0.04, 0.5], note: 'stair landing (walkable top at 0.80)' },
      { center: [DOOR_X, 0.2, halfD + 1.15], size: [1.36, 0.4, 1.4], note: 'stair treads' },
    ],
  };
}

function buildUnderConstruction() {
  const mesh = new ColourMesh(); const rnd = rng(3302);
  const tint = makeKitColor({ wallTop, eave: 0, tile: 1.0, plaster: 1.06, wood: 0.94 });
  // stone piers all up; sill beams + joists + half the deck boards
  buildSubstructure(mesh, rnd, { deck: false, joists: true, braces: true });
  addPlankDeck(mesh, rnd, { x0: -halfW - 0.06, x1: halfW + 0.06, z0: -halfD - 0.06, z1: 0.1, y: floorY, axis: 'x', n: 4, thick: 0.055 });
  // corner posts + 2 back wall bays + side studs + front studs around the door
  const c = () => vary(P.timberLight, rnd, 0.07);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(mesh, sx * halfW, floorY + storey / 2, sz * halfD, 0.2, storey, 0.2, c(), 0.026);
  K(mesh, 'Wall_UnevenBrick_Straight', { x: -1, y: floorY, z: -halfD, rotY: 180 }, tint);
  K(mesh, 'Wall_Plaster_Straight', { x: 1, y: floorY, z: -halfD, rotY: 180 }, tint);
  K(mesh, 'Wall_Plaster_Straight', { x: -halfW, y: floorY, z: -1, rotY: -90 }, tint);
  // top plates around
  for (const sz of [-1, 1]) beam(mesh, [-halfW - 0.12, wallTop - 0.1, sz * halfD], [halfW + 0.12, wallTop - 0.1, sz * halfD], 0.16, 0.2, c(), [0, 0, 1], 0.022);
  for (const sx of [-1, 1]) beam(mesh, [sx * halfW, wallTop - 0.1, -halfD - 0.12], [sx * halfW, wallTop - 0.1, halfD + 0.12], 0.16, 0.2, c(), [0, 1, 0], 0.022);
  // studs on open bays + door frame posts + diagonal braces
  for (const x of [-1.0, 0.0, 0.42, 1.58, 2.0]) bx(mesh, x, floorY + storey / 2, halfD, 0.14, storey, 0.14, c(), 0.02);
  for (const z of [0.0, 1.0]) { bx(mesh, -halfW, floorY + storey / 2, z, 0.14, storey, 0.14, c(), 0.02); bx(mesh, halfW, floorY + storey / 2, z, 0.14, storey, 0.14, c(), 0.02); }
  bx(mesh, halfW, floorY + storey / 2, -1.0, 0.14, storey, 0.14, c(), 0.02);
  for (const z of [-1.0, 0.0, 1.0]) bx(mesh, 0, floorY + storey / 2, halfD, 0.13, storey, 0.13, c(), 0.02);
  beam(mesh, [-1.95, floorY + 0.1, halfD], [-0.1, wallTop - 0.14, halfD], 0.1, 0.11, c());
  beam(mesh, [1.95, floorY + 0.1, -halfD], [0.1, wallTop - 0.14, -halfD], 0.1, 0.11, c());
  beam(mesh, [-halfW, floorY + 0.1, 1.9], [-halfW, wallTop - 0.14, 0.2], 0.1, 0.11, c());
  // roof skeleton: ridge along Z, 7 rafter pairs, purlins, battens
  const ry = ridgeTop - 0.16;
  beam(mesh, [0, ry, -halfD - 0.72], [0, ry, halfD + 0.72], 0.16, 0.2, vary(P.timber, rnd, 0.05), [0, 1, 0], 0.024);
  for (let i = 0; i < 7; i += 1) { const z = -halfD - 0.5 + i * ((2 * halfD + 1.0) / 6); for (const sx of [-1, 1]) beam(mesh, [sx * 0.05, ry - 0.05, z], [sx * 2.68, wallTop - 0.12, z], 0.09, 0.13, vary(P.timberLight, rnd, 0.06), [sx, 0, 0]); }
  for (const sx of [-1, 1]) for (const frac of [0.34, 0.68]) { const x = sx * 2.68 * frac, y = ry + (wallTop - 0.12 - ry) * frac + 0.05; beam(mesh, [x, y, -halfD - 0.66], [x, y, halfD + 0.66], 0.08, 0.09, vary(P.timber, rnd, 0.05), [0, 1, 0]); }
  for (const sx of [-1, 1]) for (let k = 1; k <= 3; k += 1) { const frac = k * 0.24, x = sx * 2.68 * frac, y = ry + (wallTop - 0.12 - ry) * frac + 0.115; beam(mesh, [x, y, -halfD - 0.66], [x, y, halfD + 0.66], 0.05, 0.05, vary(P.plankPale, rnd, 0.06), [0, 1, 0], 0.008); }
  // back gable truss + half-laid tile patch on the back-left slope
  beam(mesh, [-halfW - 0.1, wallTop + 0.05, -halfD], [0, wallTop + 3.25, -halfD], 0.1, 0.14, c(), [0, 1, 0]);
  beam(mesh, [halfW + 0.1, wallTop + 0.05, -halfD], [0, wallTop + 3.25, -halfD], 0.1, 0.14, c(), [0, 1, 0]);
  bx(mesh, 0, wallTop + 1.1, -halfD, 0.12, 2.2, 0.12, c(), 0.018);
  K(mesh, 'Roof_RoundTiles_4x4', { x: 0, y: wallTop, z: 0, roofLod: { ...ROOF, halfLen: 2.0, cz: -1.0, eaveY: wallTop - 0.1 } }, tint, (cf) => cf[0] < 0.2 && cf[2] < 0.6 && cf[2] > -2.6);
  // cupola frame on the ridge (posts + saddle, no cap yet)
  buildCupola(mesh, rnd, 'frame');
  // scaffold on the right side + ladder at the back
  // scaffold standing along the right side (posts at x = 2.42 and 3.24, three bays along Z)
  {
    const sx0 = halfW + 0.42, sc = () => vary(P.plankPale, rnd, 0.08);
    for (const z of [-2.0, -0.65, 0.7, 2.05]) { bx(mesh, sx0, 2.5, z, 0.085, 5.0, 0.085, sc(), 0.014); bx(mesh, sx0 + 0.82, 2.5, z, 0.085, 5.0, 0.085, sc(), 0.014); }
    for (const y of [1.6, 3.2, 4.8]) {
      for (const dx of [0, 0.82]) beam(mesh, [sx0 + dx, y, -2.14], [sx0 + dx, y, 2.19], 0.06, 0.095, sc(), [0, 1, 0], 0.012);
      for (const z of [-2.0, -0.65, 0.7, 2.05]) beam(mesh, [sx0 - 0.08, y + 0.05, z], [sx0 + 0.9, y + 0.05, z], 0.055, 0.08, sc(), [0, 1, 0], 0.01);
    }
    for (let z = -1.85; z < 1.9; z += 0.44) addPlank(mesh, rnd, { x: sx0 + 0.41, y: 3.29, z: z + 0.2, len: 0.9, wid: 0.42, thick: 0.045, axis: 'x', color: P.plankPale });
    for (const [z0, z1] of [[-2.0, -0.65], [-0.65, 0.7], [0.7, 2.05]]) { beam(mesh, [sx0, 0.25, z0], [sx0, 1.55, z1], 0.05, 0.085, sc(), [0, 0, 1], 0.012); beam(mesh, [sx0 + 0.82, 1.65, z1], [sx0 + 0.82, 3.15, z0], 0.05, 0.085, sc(), [0, 0, 1], 0.012); }
  }
  addLadder(mesh, rnd, { from: [-2.2, 0.02, -2.9], to: [-1.95, 5.0, -2.13], width: 0.44, rungs: 9 });
  // material stacks: stone blocks left, timber stack right-front, mortar tub, stack of sacks (delivered)
  for (let r = 0; r < 3; r += 1) for (let k = 0; k < 3 - (r % 2); k += 1) addStone(mesh, rnd, { center: [-2.85 + (r % 2 ? 0.18 : 0), 0.08 + r * 0.17, 0.1 + k * 0.36], size: [0.42, 0.16, 0.3], color: mixc(P.stone[1], hex('#9a6a4a'), 0.2), rotY: (rnd() - 0.5) * 8, bevel: 0.028 });
  for (let i = 0; i < 4; i += 1) for (let j = 0; j < 3 - (i > 1 ? 1 : 0); j += 1) beam(mesh, [-2.95 + j * 0.15, 0.08 + i * 0.13, -2.2], [-1.8 + j * 0.15, 0.08 + i * 0.13, -0.6], 0.125, 0.115, vary(i % 2 ? P.timberLight : P.plankPale, rnd, 0.08), [1, 0, 0], 0.016);
  addSack(mesh, rnd, { x: 2.75, y: 0, z: 2.3, s: 0.9, rotY: 12 });
  addSack(mesh, rnd, { x: 3.3, y: 0, z: 2.2, s: 0.85, rotY: -14, lying: true });
  addCrate(mesh, rnd, { x: -0.55, y: 0, z: 2.35, w: 0.58, h: 0.52, d: 0.58, rotY: 8, color: P.plank });
  addBarrel(mesh, rnd, 0.25, -1.3, { r: 0.28, h: 0.62, rot: 0.5 });
  return {
    mesh, height: 8.0,
    colliders: [
      { center: [0, wallTop / 2, -halfD], size: [4.4, wallTop, 0.5], note: 'back walls (built)' },
      { center: [-halfW, wallTop / 2, -1.0], size: [0.5, wallTop, 2.3], note: 'left back bay (built)' },
      { center: [-halfW, wallTop / 2, 1.0], size: [0.4, wallTop, 2.0], note: 'left front stud frame' },
      { center: [halfW, wallTop / 2, 0.0], size: [0.4, wallTop, 4.0], note: 'right stud frame' },
      { center: [-1.0, wallTop / 2, halfD], size: [2.2, wallTop, 0.4], note: 'front stud frame left of door' },
      { center: [2.72, 2.4, 0.1], size: [0.95, 4.8, 3.0], note: 'right-side scaffold' },
    ],
  };
}

function buildDamaged() {
  const mesh = new ColourMesh(); const rnd = rng(3303);
  const scorch = scorchAt([1.0, wallTop + 2.0, 1.2], 2.7, 0.9);
  const tint = makeKitColor({ wallTop, eave: 0.1, tile: 1.0, scorch });
  const hole = (c) => c[0] > 0.25 && c[2] > -0.4 && c[0] * 0.6 + c[2] > 0.9 + 0.4 * hash3(c[0] * 3, c[2] * 3, 1.7);
  buildSubstructure(mesh, rnd, { darken: 0.12, skipPiers: [4] });
  // right front bay breached: only lower half + ragged top
  buildWalls(mesh, rnd, {
    tint, filters: {
      frontL: (c) => c[1] < wallTop - 0.45 + 0.5 * hash3(c[0] * 2, c[1] * 2, 3.1),
      rightF: (c) => c[1] < floorY + 1.25 + 0.9 * hash3(c[2] * 3, c[1] * 3, 4.2),
      backR: (c) => c[1] < wallTop - 0.2 + 0.3 * hash3(c[0] * 3, c[1] * 3, 5.5),
    },
  });
  // door hanging open on its hinge (swung outward)
  K(mesh, 'Door_4_Round', { x: DOOR_X - 0.555, y: floorY + 0.01, z: halfD + 0.06, rotY: -62 }, tint);
  buildFrameTrim(mesh, rnd, { charred: 0.45, brackets: false });
  buildRoof(mesh, rnd, { tint, gableTint: tint, roofFilter: (c) => !hole(c), cupola: 'full' });
  // roof hole rafters (charred) + fallen tiles on the floor/ground
  for (let i = 0; i < 4; i += 1) { const z = -0.1 + i * 0.5; beam(mesh, [0, ridgeTop - 0.2, z], [1.9, wallTop + 0.12, z + 0.25], 0.09, 0.12, mixc(P.timberDark, P.char, 0.65), [0, 0, 1], 0.016); }
  addRubblePile(mesh, rnd, { cx: 1.45, cz: 1.45, rx: 0.8, rz: 0.7, count: 6, yMax: 0.3, big: 0.3, small: 0.13, darken: 0.45, tiles: 9, y0: floorY });
  addRubblePile(mesh, rnd, { cx: 2.75, cz: 1.5, rx: 0.75, rz: 0.9, count: 8, yMax: 0.45, big: 0.32, small: 0.12, darken: 0.45, tiles: 7, wood: 2 });
  // splintered studs in the right-front breach
  for (const [z, h, lz] of [[0.85, 1.9, 6], [1.3, 1.35, -8], [1.7, 0.8, 12]]) { bx(mesh, halfW - 0.05, floorY + h / 2, z, 0.13, h, 0.13, mixc(P.timberDark, P.char, 0.5), 0.02, [0, 0, lz]); addSpike(mesh, { at: [halfW - 0.05, floorY + h, z], dir: [0.02, 1, -lz * 0.02], len: 0.26, r: 0.07, sides: 5, color: P.charMid, phase: rnd() }); }
  buildStairs(mesh, rnd, { steps: 4, broken: true });
  // torn sacks + spilled grain near the stairs, tipped barrel, crate knocked off pallet
  buildStock(mesh, rnd, { full: false });
  addSack(mesh, rnd, { x: -2.2, y: 0.13, z: 2.55, s: 0.9, rotY: 42, lying: true, darken: 0.15 });
  addGrainMound(mesh, rnd, { cx: -1.5, cz: 2.85, rx: 0.5, rz: 0.3, h: 0.1, y0: 0 });
  addGrainMound(mesh, rnd, { cx: 1.5, cz: 2.45, rx: 0.42, rz: 0.28, h: 0.08, y0: 0.002 });
  addBarrel(mesh, rnd, 2.9, 0.35, { r: 0.29, h: 0.62, rot: 1.3, broken: true });
  buildSheafBoard(mesh, rnd, { rotZ: 14, drop: 0.1 });
  addAshMound(mesh, rnd, { cx: 1.2, cz: -1.1, rx: 1.0, rz: 0.8, h: 0.09, y0: floorY + 0.005 });
  return {
    mesh, height: 8.4,
    colliders: [
      { center: [0, wallTop / 2, -halfD], size: [4.5, wallTop, 0.5], note: 'back wall (charred top right)' },
      { center: [-halfW, wallTop / 2, 0.05], size: [0.5, wallTop, 4.4], note: 'left wall' },
      { center: [halfW, wallTop / 2, -0.75], size: [0.5, wallTop, 2.5], note: 'right wall rear bay (front bay breached, walkable)' },
      { center: [-0.95, wallTop / 2, halfD], size: [2.5, wallTop, 0.5], note: 'front-left window bay' },
      { center: [1.94, wallTop / 2, halfD], size: [0.62, wallTop, 0.5], note: 'front-right door jamb (door opening stays walkable)' },
      { center: [DOOR_X, 0.45, halfD + 0.75], size: [1.36, 0.9, 1.1], note: 'broken staircase' },
    ],
  };
}

function buildDestroyed() {
  const mesh = new ColourMesh(); const rnd = rng(3304);
  const tint = makeKitColor({ wallTop, eave: 0, tile: 1.0, scorch: (col, mat, c) => mixc(col, scalec(P.char, 0.9 + 0.3 * hash3(c[0] * 3, c[1] * 3, c[2] * 3)), 0.58) });
  const charC = () => mixc(vary(P.timberDark, rnd, 0.1), P.char, 0.72);
  // piers: 5 standing, 2 toppled, 1 buried; no deck — only a few broken joists across the left half
  const skip = [2, 4, 5];
  PIERS.forEach(([x, z], i) => {
    if (!skip.includes(i)) pier(mesh, rnd, x, z, { darken: 0.35, tiltX: (rnd() - 0.5) * 5 });
  });
  // toppled pier blocks
  addBox(mesh, { center: [2.55, 0.28, 1.55], size: [0.6, 0.56, 0.6], bevel: 0.045, color: mixc(P.stone[1], P.charMid, 0.25), basis: eulerBasis([62, 24, 8]) });
  addBox(mesh, { center: [2.2, 0.22, 2.05], size: [0.5, 0.44, 0.5], bevel: 0.04, color: mixc(P.stone[3], P.charMid, 0.25), basis: eulerBasis([18, 40, 70]) });
  // burning joists: left half still spanning, right half collapsed to the ground
  for (const z of [-1.55, -0.75, 0.05, 0.85]) beam(mesh, [-halfW - 0.05, floorY - 0.15, z], [0.25 + rnd() * 0.9, floorY - 0.18 - (rnd() > 0.5 ? 0.5 : 0), z + (rnd() - 0.5) * 0.25], 0.13, 0.15, charC(), [0, 1, 0], 0.02);
  beam(mesh, [0.5, 0.25, -1.9], [2.7, 0.32, -0.9], 0.13, 0.15, charC());
  beam(mesh, [0.6, 0.3, 0.3], [2.75, 0.2, 1.3], 0.13, 0.15, charC());
  for (let i = 0; i < 5; i += 1) addPlank(mesh, rnd, { x: -1.6 + i * 0.62 + rnd() * 0.1, y: floorY + (i < 3 ? 0.0 : -0.5), z: -1.2 + rnd() * 2.2, len: 1.6, wid: 0.3, thick: 0.055, axis: i % 2 ? 'z' : 'x', rotY: (rnd() - 0.5) * 30, rotZ: (rnd() - 0.5) * 8, color: mixc(P.plank, P.char, 0.55) });
  // broken joist dropped onto the rubble instead of hanging off the missing left pier
  beam(mesh, [-1.78, 0.5, 0.95], [0.65, 0.34, 0.82], 0.13, 0.15, charC(), [0, 1, 0], 0.02);
  // wall remnants: grounded brick masonry stubs with ragged eroded tops (no mid-air kit wall panels);
  // the back-left corner + left rear survive as a broken L, plus a short right-rear footing stub
  addMasonryStub(mesh, rnd, -1.15, -halfD + 0.1, 0, 1.62, 11.3, { y0: 0, width: 2.35, depth: 0.32, blockH: 0.3, tone: 'brick' });
  addMasonryStub(mesh, rnd, -halfW + 0.1, -0.95, 90, 1.38, 23.7, { y0: 0, width: 2.3, depth: 0.32, blockH: 0.3, tone: 'brick' });
  addMasonryStub(mesh, rnd, 1.62, -halfD + 0.1, 0, 0.82, 41.2, { y0: 0, width: 1.25, depth: 0.3, blockH: 0.28, tone: 'brick' });
  // fallen roof panel: the back-left slope slid off the stubs and lies near-horizontal across the
  // rubble mound (auto-grounded, charred, no vertical sail)
  addFallenRoofPanel(mesh, rnd, tint, { name: 'Roof_RoundTiles_4x4', keep: (c) => c[0] < 0.12 && c[2] > -2.45 && c[2] < 1.05 && c[1] > -0.1, sag: -0.86, restY: 0.66, xShift: -0.25, zShift: -0.2, char: 0.32, lodSlab: [2.7, 0.16, 2.5] });
  // smaller front-right roof chunk dropped across the front debris
  addFallenRoofPanel(mesh, rnd, tint, { name: 'Roof_RoundTiles_4x4', keep: (c) => c[0] < 0.02 && c[2] > 1.02 && c[2] < 2.55 && c[1] > 0.1, sag: -0.8, restY: 0.3, xShift: 0.55, zShift: 0.15, char: 0.42, lodSlab: [1.9, 0.14, 1.35] });
  // fallen ridge beam lying across the roof panel + grounded rafters bridging rubble and stubs
  beam(mesh, [-2.45, 0.98, -1.85], [2.15, 0.86, -0.45], 0.17, 0.19, charC(), [0, 1, 0], 0.026);
  beam(mesh, [-1.85, 1.18, -1.75], [0.35, 1.42, -0.35], 0.13, 0.15, charC(), [0, 1, 0], 0.022);
  beam(mesh, [-1.15, 0.62, 1.35], [1.25, 0.88, 0.25], 0.12, 0.14, charC(), [0, 1, 0], 0.022);
  beam(mesh, [1.35, 0.44, 1.45], [2.7, 0.3, -0.05], 0.11, 0.13, charC(), [0, 1, 0], 0.02);
  beam(mesh, [-0.45, 0.34, 1.55], [1.75, 0.52, 0.65], 0.1, 0.12, charC(), [0, 1, 0], 0.02);
  // toppled cupola: fallen louvre posts/slats + iron finial on the front-right rubble
  for (const [x0, z0, ax, az, len] of [[1.05, 2.05, 0.85, 0.3, 0.95], [1.35, 2.3, 0.6, -0.6, 0.9], [0.9, 2.4, -0.5, 0.55, 0.85]]) {
    beam(mesh, [x0 - ax * len * 0.5, 0.08, z0 - az * len * 0.5], [x0 + ax * len * 0.5, 0.2 + rnd() * 0.16, z0 + az * len * 0.5], 0.085, 0.1, mixc(vary(P.timberLight, rnd, 0.1), P.char, 0.4), [0, 1, 0], 0.016);
  }
  for (let k = 0; k < 5; k += 1) bx(mesh, 0.7 + rnd() * 1.15, 0.1 + rnd() * 0.12, 2.0 + rnd() * 0.55, 0.62 + rnd() * 0.2, 0.05, 0.08, mixc(P.timberLight, P.char, 0.35), 0.012, [(rnd() - 0.5) * 30, rnd() * 180, (rnd() - 0.5) * 24]);
  addSpike(mesh, { at: [2.2, 0.12, 2.2], dir: [0.8, 0.18, 0.55], len: 0.36, r: 0.065, sides: 5, color: P.iron });
  // post stubs (grounded, torn tops)
  for (const [x, z, h, lz] of [[-halfW, halfD, 1.15, 5], [-halfW + 0.05, -halfD, 1.85, -3], [halfW, -halfD, 1.35, 6], [-0.45, halfD, 0.75, 9]]) {
    bx(mesh, x, h / 2, z, 0.2, h, 0.2, charC(), 0.026, [0, 0, lz]);
    addSpike(mesh, { at: [x, h, z], dir: [0.03, 1, -lz * 0.02], len: 0.3, r: 0.085, sides: 5, color: P.charMid, phase: rnd() });
  }
  // smashed stairs: two stringers + a couple of treads
  beam(mesh, [DOOR_X - 0.6, 0.06, halfD + 1.75], [DOOR_X - 0.6, floorY - 0.15, halfD + 0.6], 0.085, 0.2, charC(), [1, 0, 0]);
  bx(mesh, DOOR_X + 0.5, 0.07, halfD + 1.1, 1.15, 0.055, 0.3, mixc(P.plank, P.char, 0.5), 0.016, [0, 16, 4]);
  bx(mesh, DOOR_X - 0.1, 0.24, halfD + 0.85, 1.1, 0.055, 0.3, mixc(P.plank, P.char, 0.5), 0.016, [14, -12, -10]);
  // burst sacks + grain heaps + broken barrels + crate
  addSack(mesh, rnd, { x: -1.85, y: 0, z: 2.4, s: 0.95, rotY: 30, lying: true, darken: 0.35 });
  addSack(mesh, rnd, { x: -2.4, y: 0, z: 2.75, s: 0.9, rotY: -24, darken: 0.4 });
  addSack(mesh, rnd, { x: 2.35, y: 0, z: 2.25, s: 0.9, lying: true, rotY: 70, darken: 0.3, color: P.burlapLight });
  addSack(mesh, rnd, { x: -0.35, y: 0, z: -1.2, s: 0.9, rotY: 15, darken: 0.45 });
  addGrainMound(mesh, rnd, { cx: -1.55, cz: 2.45, rx: 0.95, rz: 0.7, h: 0.16, y0: 0 });
  addGrainMound(mesh, rnd, { cx: 2.15, cz: 2.0, rx: 0.62, rz: 0.5, h: 0.12, y0: 0 });
  addGrainMound(mesh, rnd, { cx: 0.15, cz: 0.4, rx: 1.1, rz: 0.8, h: 0.12, y0: 0 });
  addBarrel(mesh, rnd, 2.65, -0.35, { r: 0.29, h: 0.4, broken: true, stave: mixc(P.timberDark, P.char, 0.45), rot: 0.5 });
  addCrate(mesh, rnd, { x: 1.55, y: 0.18, z: 1.75, w: 0.6, h: 0.44, d: 0.6, rotY: 28, darken: 0.55 });
  buildSheafBoard(mesh, rnd, { x: 1.15, y: 0.42, z: 2.38, rotZ: 70 });
  // ash + rubble field
  addAshMound(mesh, rnd, { cx: 0.2, cz: 0.0, rx: 2.4, rz: 2.0, h: 0.13 });
  addRubblePile(mesh, rnd, { cx: 0.9, cz: -0.4, rx: 1.8, rz: 1.7, count: 22, yMax: 0.95, big: 0.44, small: 0.15, darken: 0.58, tiles: 22, wood: 6 });
  addRubblePile(mesh, rnd, { cx: -1.5, cz: 1.1, rx: 1.2, rz: 1.4, count: 12, yMax: 0.5, big: 0.34, small: 0.12, darken: 0.42, tiles: 8, wood: 4 });
  addRubblePile(mesh, rnd, { cx: 2.6, cz: 1.0, rx: 0.95, rz: 1.1, count: 9, yMax: 0.5, big: 0.34, small: 0.12, darken: 0.5, tiles: 6, wood: 2 });
  return {
    mesh, height: 5.2,
    colliders: [
      { center: [0.5, 0.7, -0.2], size: [4.6, 1.4, 3.8], note: 'collapsed roof + rubble mound' },
      { center: [-1.9, 0.85, -2.0], size: [2.2, 1.7, 0.9], note: 'back-left wall remnant + sagging roof' },
      { center: [-2.0, 0.6, 1.3], size: [1.6, 1.2, 1.8], note: 'front-left post + grain heap' },
      { center: [2.5, 0.4, 1.6], size: [1.4, 0.8, 1.5], note: 'toppled pier + right rubble' },
    ],
  };
}

writeAsset({
  assetId: ASSET_ID, title: 'Granary (raised storehouse with vented roof)', kind: 'building', rootBase: 'Granary',
  footprint: { width: 6.2, depth: 7.1, wall_w: 4.0, wall_d: 4.0, note: 'intact bounds 6.20 x 7.10 (x -2.92..+3.28, z -2.79..+4.31): wall centre planes 4.0 x 4.0, roof eaves x ±2.76, z ±2.79, stairs to z +3.0 + grain spill, stock pallet/pots to x -2.92, barrels to x +3.01' },
  doorDirection: '+Z', doorClearance: { x_min: 0.42, x_max: 1.58, z: 2.0, floor_y: floorY, height: 2.36, note: 'door bay centre x=+1.0, reachable by the timber stairs/landing on +Z; opening kept free of colliders' },
  regionTag: 'temperate_village', lod1Begin: 45.0,
  paletteNote: 'warm plaster + uneven brick, heavy timber frame on pale stone piers, clay tile roof with ridge cupola, golden wheat/grain + burlap accents',
  statesNote: 'intact: raised storehouse on 8 capped stone piers, timber stairs + rail, full walls + closed door, vented roof cupola, palm of sacks, grain barrels, wheat-sheaf board. under_construction: piers/joists + half deck, 3 built wall panels + studs, roof skeleton + half tile patch, cupola frame, side scaffold, ladder, material stacks. damaged: roof hole front-right + charred rafters, right-front wall bay breached, door swung open, window bay charred, broken stairs (missing treads, bent rail), torn sacks with grain spill, scorched tint. destroyed: toppled piers, broken joists, wall stubs, sagging roof remnant, fallen ridge + cupola pyramid, burst sacks + grain heaps, ash + rubble.',
  states: [['under_construction', buildUnderConstruction], ['intact', buildIntact], ['damaged', buildDamaged], ['destroyed', buildDestroyed]],
});
