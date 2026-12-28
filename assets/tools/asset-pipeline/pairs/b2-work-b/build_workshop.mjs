#!/usr/bin/env node
// build_workshop.mjs - Pair B (Work) Wave 1: WORKSHOP - open-fronted craftsman shed with striped
// canvas awning, long workbench + tool wall, hanging sign, grindstone, chimney, log pile.
// Four swap-in-place states: under_construction, intact, damaged, destroyed.
//   node assets/tools/asset-pipeline/pairs/b2-work-b/build_workshop.mjs [--no-lod]
//
// WHERE QWEN EDITS (looks): palette P in lib_work.mjs; STRIPES; kitColor(); buildAwning(),
//   buildWorkbench(), buildClutter(), buildSign(), and per-state composition below.
// DO NOT EDIT: LAYOUT (footprint/pivot), COLLIDERS tables, writeAsset() call.
import {
  P, LOD, ColourMesh, rng, hex, mixc, scalec, clamp01, smooth, vary, pick, lerp, hash3, vadd, vsub, vmul, vnorm, vlerp, eulerBasis,
  addBox, addBeam, addBlob, addSpike, addTube, addLathe, addStone, addPlinth, addPlankDeck, addPlank, addClothAwning, addValance, addBanner,
  addSack, addBale, addBarrel, addCrate, addProduceHeap, addBasket, addPot, addRubblePile, addAshMound, addScaffold, addLadder, addLantern,
  addLanternBracket, addGrindstone, makeKitColor, scorchAt, addRoofSlabLod, addKitLod, addKit, addFallenRoofPanel, addMasonryStub, writeAsset,
} from './lib_work.mjs';

const ASSET_ID = 'workshop';
// ── LAYOUT (metres; pivot on the ground at footprint centre; open front + awning face +Z) ─────
const halfW = 3.0, halfD = 2.0;
const floorY = 0.30, storey = 3.12, wallTop = floorY + storey;      // 3.42
const ridgeTop = wallTop + 3.72;                                     // 7.14
const roofY = (z) => wallTop - 0.1 + 3.82 * (1 - Math.min(1, Math.abs(z) / 2.76)); // approx tile surface
const ROOF = { cx: 0, cz: 0, halfSpan: 2.76, halfLen: 3.79, eaveY: wallTop - 0.1, rise: 3.82, axis: 'x', col: P.roofTileDark, gableCol: null };

// ── STYLE: awning stripes (burnt orange / cream / deep green), sign colours ────────────────────
const STRIPES = [P.clothOrange, P.clothCream, P.clothOrange, P.clothCream, P.clothGreen, P.clothCream, P.clothOrange, P.clothCream, P.clothOrange];
const AWN = { x0: -2.95, x1: 2.95, z0: halfD + 0.08, z1: halfD + 1.65, yBack: wallTop - 0.22, yFront: 2.56 };

const kitBase = makeKitColor({ wallTop, eave: 0.08, tile: 1.0 });
function K(mesh, name, place, tint = kitBase, filter = null) {
  if (LOD.simple) {
    if (place.roofLod) { addRoofSlabLod(mesh, place.roofLod === true ? ROOF : place.roofLod); return 0; }
    return addKitLod(mesh, name, place, tint, { roof: ROOF });
  }
  return addKit(mesh, name, place, { colorFn: tint, filter });
}
const bx = (mesh, cx, cy, cz, sx, sy, sz, color, bevel = 0.02, rot = [0, 0, 0], edge = null) =>
  addBox(mesh, { center: [cx, cy, cz], size: [sx, sy, sz], bevel, color, edgeColor: edge ?? scalec(color, 1.15), basis: rot ? eulerBasis(rot) : undefined });
const beam = (mesh, a, b, w, h, color, up = [0, 1, 0], bevel = 0.018) => addBeam(mesh, { from: a, to: b, width: w, height: h, bevel, color, edgeColor: scalec(color, 1.16), up });
const timber = (rnd, k = 0) => vary(mixc(P.timber, P.timberDark, k), rnd, 0.07);

// ── SHAPE: structural frame (posts, header, braces, low side walls, floor) ─────────────────────
function buildShell(mesh, rnd, { floor = true, posts = [true, true, true, true], sideLow = [true, true], kitWalls = true, plinth = true } = {}) {
  if (plinth) addPlinth(mesh, rnd, { x0: -halfW - 0.25, x1: halfW + 0.25, z0: -halfD - 0.25, z1: halfD + 0.25, courses: 2, stoneH: floorY / 2, blockW: [0.86, 0.55], depth: 0.30 });
  if (floor) addPlankDeck(mesh, rnd, { x0: -halfW + 0.06, x1: halfW - 0.06, z0: -halfD + 0.28, z1: halfD + 0.2, y: floorY + 0.025, axis: 'x', n: 9, thick: 0.05 });
  // pad stones + posts: 0 front-left, 1 front-right, 2 back-left, 3 back-right
  const pos = [[-halfW, halfD], [halfW, halfD], [-halfW, -halfD], [halfW, -halfD]];
  pos.forEach(([x, z], i) => {
    addBox(mesh, { center: [x, floorY + 0.11, z], size: [0.46, 0.22, 0.46], bevel: 0.04, color: mixc(vary(P.stoneDark, rnd, 0.08), P.stone[0], 0.5), edgeColor: scalec(P.stone[2], 0.95) });
    if (posts[i]) bx(mesh, x, (floorY + 0.2 + wallTop + 0.16) / 2, z, 0.28, wallTop + 0.16 - floorY - 0.2, 0.28, vary(P.timber, rnd, 0.06), 0.03);
  });
  // intermediate front posts + header beam + braces
  if (posts[0]) {
    for (const x of [-1.02, 1.02]) bx(mesh, x, (floorY + wallTop) / 2, halfD, 0.2, wallTop - floorY, 0.2, timber(rnd), 0.026);
    beam(mesh, [-halfW - 0.18, wallTop - 0.12, halfD], [halfW + 0.18, wallTop - 0.12, halfD], 0.2, 0.24, vary(P.timberDark, rnd, 0.05), [0, 0, 1], 0.024);
    for (const sx of [-1, 1]) {
      beam(mesh, [sx * halfW, wallTop - 0.72, halfD + 0.02], [sx * (halfW - 0.78), wallTop - 0.14, halfD + 0.02], 0.12, 0.13, timber(rnd, 0.3), [0, 0, 1]);
      beam(mesh, [sx * halfW, wallTop - 0.72, -halfD - 0.02], [sx * (halfW - 0.78), wallTop - 0.14, -halfD - 0.02], 0.12, 0.13, timber(rnd, 0.3), [0, 0, 1]);
    }
  }
  // back + side top plates
  beam(mesh, [-halfW - 0.16, wallTop - 0.1, -halfD], [halfW + 0.16, wallTop - 0.1, -halfD], 0.16, 0.2, vary(P.timberDark, rnd, 0.05));
  for (const sx of [-1, 1]) beam(mesh, [sx * (halfW + 0.04), wallTop - 0.1, -halfD - 0.16], [sx * (halfW + 0.04), wallTop - 0.1, halfD + 0.16], 0.16, 0.2, vary(P.timberDark, rnd, 0.05));
  // low plank side walls on the front bays (x = ±halfW, z 0.05..1.9)
  if (posts[0]) for (const [si, sx] of [[0, -1], [1, 1]]) {
    if (!sideLow[si]) continue;
    for (let r = 0; r < 3; r += 1) {
      const y = floorY + 0.22 + r * 0.31, c = vary(r % 2 ? P.plank : P.plankPale, rnd, 0.07);
      for (const seg of [0.04, 1.0]) bx(mesh, sx * halfW, y, seg + 0.44, 0.07, 0.28, 0.86, c, 0.016, [0, 0, (rnd() - 0.5) * 1.5]);
    }
    beam(mesh, [sx * halfW, floorY + 1.06, 0.02], [sx * halfW, floorY + 1.06, 1.86], 0.16, 0.075, vary(P.timberDark, rnd, 0.05));
    for (const z of [0.06, 0.98, 1.88]) bx(mesh, sx * halfW, floorY + 0.56, z, 0.15, 1.06, 0.12, timber(rnd), 0.02);
  }
  // kit wall panels: back 3 bays + side back bays
  if (kitWalls) {
    K(mesh, 'Wall_UnevenBrick_Window_Wide_Flat', { x: 0, y: floorY, z: -halfD, rotY: 180 });
    K(mesh, 'Wall_UnevenBrick_Straight', { x: -2, y: floorY, z: -halfD, rotY: 180 });
    K(mesh, 'Wall_UnevenBrick_Straight', { x: 2, y: floorY, z: -halfD, rotY: 180 });
  }
}
function sideKitWalls(mesh, rnd) {
  K(mesh, 'Wall_UnevenBrick_Window_Thin_Round', { x: -halfW, y: floorY, z: -1, rotY: -90 });
  K(mesh, 'Wall_UnevenBrick_Straight', { x: halfW, y: floorY, z: -1, rotY: 90 });
  K(mesh, 'Window_Thin_Round1', { x: -halfW, y: floorY, z: -1, rotY: -90 });
}
function buildRoofAndGables(mesh, rnd, { roofFilter = null, roofYOff = 0, gables = [true, true], ridge = true, moss = true } = {}) {
  const rp = { x: 0, y: wallTop + roofYOff, z: 0, rotY: 90 };
  if (roofFilter) rp.filter = roofFilter;
  rp.roofLod = roofFilter ? { ...ROOF, halfLen: 2.4, cx: -1.2, eaveY: wallTop - 0.1 + roofYOff, rise: 3.5 } : true;
  K(mesh, 'Roof_RoundTiles_4x6', rp);
  if (gables[0]) K(mesh, 'Roof_Front_Brick4', { x: -halfW, y: wallTop, z: 0, rotY: -90 });
  if (gables[1]) K(mesh, 'Roof_Front_Brick4', { x: halfW, y: wallTop, z: 0, rotY: 90 });
  if (ridge) {
    for (let i = 0; i < 6; i += 1) {
      if (roofFilter && i % 2 === 1) continue;
      const c = mixc(P.roofTile, P.roofTileDark, 0.25 + 0.4 * rnd());
      bx(mesh, -3.1 + i * 1.24, wallTop + 3.74 + roofYOff, 0, 0.86, 0.13, 0.34, c, 0.03, [0, (rnd() - 0.5) * 3, 0]);
    }
    // gable bargeboards (along the two roof slopes on each gable)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      if (gables[sx < 0 ? 0 : 1]) beam(mesh, [sx * (halfW + 0.16), wallTop - 0.06, sz * 2.7], [sx * (halfW + 0.16), ridgeTop - 0.05, sz * 0.02], 0.09, 0.2, vary(P.timberDark, rnd, 0.05), [sx, 0, 0], 0.018);
    }
  }
  if (moss) for (const [mx, mz, mr] of [[-2.1, -1.6, 0.3], [1.4, 1.9, 0.26], [-0.6, -2.0, 0.24], [2.3, -1.0, 0.2]]) {
    addBlob(mesh, { center: [mx, roofY(mz) + 0.035, mz], radii: [mr * 1.35, mr * 0.28, mr * 1.05], seg: 7, rings: 4, color: vary(P.roofMoss, rnd, 0.1), colorFn: (c, n) => scalec(mixc(P.roofMoss, P.roofTileDark, 0.3 + 0.32 * hash3(c[0] * 8, c[1] * 8, c[2] * 8)), 0.82 + 0.22 * n[1]) });
  }
}
/** Applied half-timbering on the end gables: tie beam, king post, raking braces, collar + louvred
 *  vent recess — breaks the large flat kit plaster triangle into readable framing at 60 m. */
function gableTrim(mesh, rnd, { charred = 0, vent = true } = {}) {
  if (LOD.simple) return;
  const c = () => mixc(vary(P.timber, rnd, 0.07), P.char, charred * 0.65);
  for (const sx of [-1, 1]) {
    const x = sx * (halfW + 0.04);
    bx(mesh, x, wallTop + 0.27, 0, 0.1, 0.15, 3.74, c(), 0.02);
    const k0 = wallTop + 0.34, k1 = ridgeTop - 0.34;
    bx(mesh, x, (k0 + k1) / 2, 0, 0.1, k1 - k0, 0.15, c(), 0.02);
    for (const sz of [-1, 1]) beam(mesh, [x, wallTop + 0.36, sz * 1.58], [x, ridgeTop - 1.42, sz * 0.14], 0.1, 0.12, c(), [1, 0, 0], 0.015);
    bx(mesh, x, ridgeTop - 1.2, 0, 0.085, 0.12, 1.62, c(), 0.018);
    if (vent) {
      addBox(mesh, { center: [sx * (halfW + 0.02), ridgeTop - 0.62, 0], size: [0.07, 0.44, 0.46], bevel: 0, color: mixc(P.timberDeep, P.glass, 0.35) });
      bx(mesh, sx * (halfW + 0.045), ridgeTop - 0.62, 0, 0.07, 0.055, 0.54, vary(P.timberDark, rnd, 0.06), 0.012);
    }
  }
}

// ── SHAPE: striped canvas awning over the open front ───────────────────────────────────────────
function buildAwning(mesh, rnd, { tear = null, brokenStrut = false, skipValance = [] } = {}) {
  const { x0, x1, z0, z1, yBack, yFront } = AWN;
  addClothAwning(mesh, { x0, x1, z0, z1, yBack, yFront, stripes: STRIPES, nAcross: 9, nDeep: 4, sag: 0.11, sagZ: 0.05, tear, scallopFront: 0.0, foldAmp: 0.06, folds: 5 });
  // front hem rod + valance
  const zf = z1 + 0.02, yf = yFront - 0.035;
  addValance(mesh, { x0, x1: x1 - 0.02, z: zf + 0.01, yTop: yf, drop: 0.24, stripes: STRIPES, nFlaps: 11, tip: 0.11, skipList: skipValance });
  if (!(tear && tear(0.5, 0.5))) beam(mesh, [x0 - 0.05, yFront - 0.01, z1 - 0.02], [x1 + 0.05, yFront - 0.01, z1 - 0.02], 0.055, 0.07, vary(P.timberDark, rnd, 0.05), [0, 0, 1]);
  // diagonal struts from front posts + tie rods
  for (const sx of [-1, 1]) {
    if (brokenStrut && sx > 0) {
      beam(mesh, [halfW, wallTop - 0.45, halfD + 0.02], [halfW - 0.1, wallTop - 0.85, halfD + 0.72], 0.08, 0.09, timber(rnd, 0.3), [0, 1, 0]);
    } else {
      beam(mesh, [sx * halfW, wallTop - 0.55, halfD + 0.03], [sx * (x1 + 0.02), yFront + 0.02, z1 - 0.04], 0.085, 0.1, timber(rnd, 0.2), [0, 1, 0]);
    }
  }
  // cloth tie-back cords at the back corners
  if (!LOD.simple) for (const sx of [-1, 1]) addBox(mesh, { center: [sx * (x1 - 0.04), yBack - 0.16, z0 + 0.04], size: [0.05, 0.34, 0.05], bevel: 0.012, color: P.rope });
}
/** Hanging painted sign: iron bracket on the awning front rail + wooden board with a cog emblem. */
function buildSign(mesh, rnd, { x = 2.15, y = 2.56, z = 3.68, rotZ = 0, swing = 0, fallen = false } = {}) {
  if (!fallen) {
    // bracket arm + scroll
    beam(mesh, [x, y, z - 0.06], [x, y + 0.06, z + 0.62], 0.045, 0.05, P.iron, [0, 1, 0], 0.01);
    beam(mesh, [x, y - 0.26, z - 0.02], [x, y + 0.02, z + 0.34], 0.035, 0.04, P.iron, [1, 0, 0], 0.008);
    for (const dz of [0.16, 0.52]) bx(mesh, x, y - 0.09, z + dz, 0.025, 0.16, 0.025, P.iron, 0);
  }
  // board (hangs below the arm, or lies flat on the rubble when fallen)
  const cy = fallen ? 0.24 : y - 0.36 - 0.24, cz = fallen ? z : z + 0.36;
  const B = fallen ? eulerBasis([78, 0, rotZ]) : eulerBasis([swing, 0, rotZ]);
  const at = (lx, ly, lz) => { const l = [lx, ly, lz]; return [x + B[0][0] * l[0] + B[0][1] * l[1] + B[0][2] * l[2], cy + B[1][0] * l[0] + B[1][1] * l[1] + B[1][2] * l[2], cz + B[2][0] * l[0] + B[2][1] * l[1] + B[2][2] * l[2]]; };
  addBox(mesh, { center: [x, cy, cz], size: [0.74, 0.5, 0.06], bevel: 0.025, color: vary(P.timber, rnd, 0.05), edgeColor: P.timberLight, basis: B });
  if (!LOD.simple) {
    // painted panel + cog (8 teeth) on both faces
    for (const s of [-1, 1]) {
      const off = s * 0.036;
      addBox(mesh, { center: at(0, 0, off), size: [0.62, 0.38, 0.012], bevel: 0, color: mixc(P.canvas, P.clothGreen, 0.16), basis: B });
      const r0 = 0.105, r1 = 0.148;
      for (let k = 0; k < 8; k += 1) {
        const a = (k / 8) * Math.PI * 2 + 0.2, c = Math.cos(a), sn = Math.sin(a);
        const p = [c * (r0 + 0.02), sn * (r0 + 0.02), off + s * 0.008], q = [c * (r1 + 0.02), sn * (r1 + 0.02), off + s * 0.008];
        const w = 0.036, px = -sn * w / 2, py = c * w / 2;
        const A = at(p[0] + px, p[1] + py, p[2]), Bq = at(p[0] - px, p[1] - py, p[2]), C = at(q[0] - px, q[1] - py, q[2]), D = at(q[0] + px, q[1] + py, q[2]);
        if (s > 0) mesh.quad(A, D, C, Bq, P.clothGold); else mesh.quad(A, Bq, C, D, scalec(P.clothGold, 0.85));
      }
      const ring = Array.from({ length: 8 }, (_, k) => { const a = (k / 8) * Math.PI * 2; return at(Math.cos(a) * r0, Math.sin(a) * r0, off + s * 0.008); });
      mesh.tri(ring[0], ring[1], ring[2], P.clothGold); mesh.tri(ring[0], ring[2], ring[4], P.clothGold); mesh.tri(ring[0], ring[4], ring[6], P.clothGold);
      if (s > 0) { mesh.tri(ring[0], ring[2], ring[1], P.clothGold); } // keep visible from both sides (double facet)
    }
  }
}

// ── SHAPE: long workbench + tool wall + bench clutter ──────────────────────────────────────────
function buildWorkbench(mesh, rnd, { broken = false, bare = false, items = true } = {}) {
  const topY = floorY + 0.95, zc = -1.24, d = 0.86;
  const legC = () => vary(P.timber, rnd, 0.06);
  for (const x of [-1.82, -0.62, 0.58, 1.82]) for (const sz of [-1, 1]) {
    if (broken && x > 1) continue;
    bx(mesh, x, floorY + 0.44, zc + sz * 0.34, 0.115, 0.88, 0.115, legC(), 0.02, [0, 0, (rnd() - 0.5) * 1.2]);
  }
  for (const sz of [-1, 1]) beam(mesh, [-1.88, topY - 0.13, zc + sz * 0.34], [broken ? 0.85 : 1.88, topY - 0.13, zc + sz * 0.34], 0.075, 0.15, vary(P.timberDark, rnd, 0.05), [0, 0, 1]);
  if (!LOD.simple) for (const x of [-0.62, 0.58]) beam(mesh, [x, floorY + 0.3, zc - 0.36], [x, floorY + 0.3, zc + 0.36], 0.08, 0.1, vary(P.timberDark, rnd, 0.05), [0, 1, 0]);
  // lower shelf planks + top planks
  const zPos = [-d / 2 + 0.14, 0, d / 2 - 0.14];
  zPos.forEach((dz, i) => {
    const end = broken && i === 1 ? 0.55 : 1.88;
    const c = vary(i === 1 ? P.plankPale : P.plank, rnd, 0.06);
    addBox(mesh, { center: [0, floorY + 0.32, zc + dz], size: [end * 2, 0.045, 0.26], bevel: 0.012, color: c, edgeColor: scalec(c, 1.15) });
    const bend = broken && i === 2 ? eulerBasis([0, 0, -7]) : eulerBasis([0, (rnd() - 0.5) * 0.7, 0]);
    addBox(mesh, { center: [broken && i === 1 ? -0.6 : 0, topY - 0.035, zc + dz], size: [broken && i === 1 ? 2.7 : 3.84, 0.075, 0.27], bevel: 0.018, color: vary(i === 1 ? P.plankPale : P.plank, rnd, 0.06), edgeColor: scalec(P.plankPale, 1.05), basis: bend });
  });
  if (broken) {
    // snapped right end: fallen plank + splintered leg
    addBox(mesh, { center: [1.35, floorY + 0.1, zc + 0.5], size: [1.25, 0.07, 0.27], bevel: 0.018, color: vary(P.plank, rnd, 0.06), basis: eulerBasis([0, 24, 6]) });
    beam(mesh, [1.82, floorY + 0.05, zc + 0.36], [2.15, floorY + 0.62, zc + 0.52], 0.1, 0.1, legC(), [0, 0, 1]);
  }
  if (bare) return;
  // tool wall board on the back wall with hanging tools
  if (!LOD.simple) {
    const wallZ = -halfD + 0.33, boardY = floorY + 1.66;
    bx(mesh, 0, boardY, wallZ + 0.02, 3.3, 0.72, 0.06, vary(P.timberDark, rnd, 0.05), 0.02);
    for (const x of [-1.5, 1.5]) for (const y of [boardY - 0.28, boardY + 0.28]) bx(mesh, x, y, wallZ + 0.06, 0.07, 0.07, 0.05, P.iron, 0);
    // saw: tapered blade + wooden handle
    const saw = (x) => { bx(mesh, x, boardY + 0.04, wallZ + 0.07, 0.86, 0.15, 0.02, P.ironLight, 0.008, [0, 0, 14]); bx(mesh, x - 0.42, boardY + 0.16, wallZ + 0.075, 0.2, 0.24, 0.06, P.timber, 0.025, [0, 0, 14]); };
    saw(-0.95); saw(-0.1);
    // mallet + hammer + chisels + wrench + coil of rope
    bx(mesh, 0.62, boardY + 0.1, wallZ + 0.08, 0.11, 0.52, 0.07, P.timberLight, 0.02); bx(mesh, 0.62, boardY + 0.3, wallZ + 0.09, 0.34, 0.17, 0.14, P.timber, 0.035);
    bx(mesh, 0.95, boardY + 0.08, wallZ + 0.08, 0.07, 0.46, 0.06, P.timberLight, 0.016); bx(mesh, 0.95, boardY + 0.28, wallZ + 0.09, 0.26, 0.1, 0.09, P.iron, 0.02);
    for (let k = 0; k < 4; k += 1) { bx(mesh, 1.22 + k * 0.09, boardY + 0.06 + (k % 2) * 0.04, wallZ + 0.07, 0.035, 0.3, 0.035, P.timberLight, 0.012); bx(mesh, 1.22 + k * 0.09, boardY - 0.1 + (k % 2) * 0.04, wallZ + 0.07, 0.04, 0.1, 0.025, P.ironLight, 0.006); }
    // peg rail with hanging rope coil
    for (let k = 0; k < 4; k += 1) bx(mesh, -1.4 + k * 0.9, boardY + 0.42, wallZ + 0.09, 0.05, 0.05, 0.12, P.timberLight, 0);
  }
  // bench items
  if (items) {
    // half-made barrel (open staves) + iron hoops
    addLathe(mesh, { x: 0.28, y: topY, z: zc - 0.06, sides: LOD.simple ? 8 : 12, profile: [[0.2, 0], [0.245, 0.2], [0.235, 0.42]], colFn: (b, i) => vary(i % 2 ? P.timber : mixc(P.timber, P.timberLight, 0.5), rnd, 0.08), capTop: false, bottomCol: P.timberDark });
    addLathe(mesh, { x: 0.28, y: topY + 0.23, z: zc - 0.06, sides: LOD.simple ? 8 : 12, profile: [[0.252, 0], [0.252, 0.05]], colFn: () => P.iron, capTop: false, capBottom: false });
    // carpenter's vice (iron jaws + screw + tommy bar)
    bx(mesh, 1.18, topY + 0.11, zc + 0.26, 0.24, 0.2, 0.2, P.iron, 0.025); bx(mesh, 1.18, topY + 0.11, zc + 0.08, 0.24, 0.2, 0.1, P.ironLight, 0.022);
    beam(mesh, [1.18, topY + 0.11, zc + 0.2], [1.18, topY + 0.11, zc + 0.46], 0.07, 0.07, P.ironLight, [0, 1, 0]); bx(mesh, 1.18, topY + 0.11, zc + 0.48, 0.36, 0.045, 0.045, P.ironLight, 0.012, [0, 0, 30]);
    // hand plane + mallet + chisels + shavings + oil pot
    bx(mesh, -0.72, topY + 0.055, zc + 0.1, 0.36, 0.085, 0.095, vary(P.timberLight, rnd, 0.06), 0.025, [0, 14, 0]); bx(mesh, -0.7, topY + 0.115, zc + 0.09, 0.05, 0.1, 0.11, P.ironLight, 0.012, [0, 14, -16]);
    bx(mesh, -1.2, topY + 0.045, zc + 0.2, 0.3, 0.09, 0.085, vary(P.timber, rnd, 0.06), 0.024, [0, -24, 0]);
    bx(mesh, -0.12, topY + 0.035, zc + 0.26, 0.06, 0.045, 0.34, P.timberLight, 0.016, [0, 28, 0]); bx(mesh, -0.12, topY + 0.035, zc + 0.13, 0.1, 0.06, 0.16, P.iron, 0.014, [0, 28, 0]);
    for (let k = 0; k < 4; k += 1) if (!LOD.simple) bx(mesh, -1.55 + rnd() * 0.9, topY + 0.02, zc + 0.3 - rnd() * 0.4, 0.12 + rnd() * 0.1, 0.025, 0.05, vary(P.cutWood, rnd, 0.06), 0.01, [0, rnd() * 180, 0]);
    // small oil lantern on the bench end + rolled plan
    addLantern(mesh, -1.62, topY + 0.16, zc - 0.1, { glow: true });
    addTube(mesh, { points: [[0.95, topY + 0.045, zc - 0.26], [1.35, topY + 0.045, zc - 0.3]], radii: 0.045, sides: 6, color: P.canvasDirty });
  }
  // under-bench: crate + toolbox
  addCrate(mesh, rnd, { x: -1.25, y: floorY + 0.34, z: zc + 0.02, w: 0.56, h: 0.48, d: 0.56, rotY: 4 });
  bx(mesh, 0.2, floorY + 0.46, zc + 0.02, 0.52, 0.24, 0.28, vary(P.timberDark, rnd, 0.06), 0.03); bx(mesh, 0.2, floorY + 0.6, zc + 0.02, 0.3, 0.045, 0.05, P.iron, 0.012);
}

// ── SHAPE: outdoor clutter (grindstone, logs, crates, barrels, pots, ladder) ───────────────────
function buildClutter(mesh, rnd, { full = true } = {}) {
  addGrindstone(mesh, rnd, -3.95, 1.05, 24);
  // log pile on the right side (stacked round logs along Z) + chopping block
  const logAt = (x, y, z0, z1, r, col) => addTube(mesh, { points: [[x, y, z0], [x, y + (rnd() - 0.5) * 0.04, z1]], radii: [r, r * 0.96], sides: LOD.simple ? 5 : 7, color: vary(col, rnd, 0.12) });
  const rows = [[4, 0.105], [3, 0.3], [2, 0.5], [1, 0.68]];
  for (let ri = 0; ri < rows.length; ri += 1) for (let k = 0; k < rows[ri][0]; k += 1) {
    const x = 3.72 + (k - (rows[ri][0] - 1) / 2) * 0.225 + (ri % 2) * 0.05;
    logAt(x, rows[ri][1] - 0.03, -1.55 + (rnd() - 0.5) * 0.12, 0.35 + (rnd() - 0.5) * 0.14, 0.108, mixc(P.timber, P.plank, rnd() * 0.6));
  }
  // chopping block + axe
  addLathe(mesh, { x: 3.85, y: 0, z: 1.1, sides: LOD.simple ? 7 : 10, profile: [[0.3, 0], [0.28, 0.44]], colFn: (b, i) => vary(P.timber, rnd, 0.08), topCol: P.cutWood });
  beam(mesh, [3.9, 0.46, 1.15], [3.62, 0.92, 0.98], 0.06, 0.07, P.timberLight, [0, 1, 0], 0.012);
  bx(mesh, 3.62, 0.9, 0.98, 0.3, 0.17, 0.045, P.ironLight, 0.02, [0, 20, 32]);
  // barrel + water bucket by the front-right post
  addBarrel(mesh, rnd, 3.45, 2.35, { r: 0.29, h: 0.72, rot: 0.4 });
  addLathe(mesh, { x: 2.85, y: 0, z: 2.55, sides: LOD.simple ? 7 : 10, profile: [[0.17, 0], [0.21, 0.3], [0.19, 0.32]], colFn: (b, i) => vary(b % 2 ? P.timber : P.plank, rnd, 0.08), topCol: P.glass });
  // crates left of the open front + sacks
  addCrate(mesh, rnd, { x: -3.55, y: 0, z: 2.2, w: 0.66, h: 0.6, d: 0.66, rotY: -12, slats: false });
  addCrate(mesh, rnd, { x: -3.6, y: 0.6, z: 2.22, w: 0.5, h: 0.44, d: 0.5, rotY: 8 });
  if (full) {
    addSack(mesh, rnd, { x: -2.55, y: 0, z: 2.55, s: 0.92, rotY: 20 });
    addBale(mesh, rnd, { x: -4.05, y: 0, z: -0.6, rotY: 82, w: 0.85, h: 0.46, d: 0.52 });
    // broom leaning on the post
    beam(mesh, [-2.72, 0.02, 2.32], [-2.95, 1.45, 2.08], 0.035, 0.04, P.timberLight, [0, 1, 0], 0.01);
    bx(mesh, -2.7, 0.13, 2.35, 0.3, 0.2, 0.1, P.straw, 0.04, [0, -22, 0]);
  }
}

// ── STATES ──────────────────────────────────────────────────────────────────────────────────────
function buildIntact() {
  const mesh = new ColourMesh(); const rnd = rng(1101);
  buildShell(mesh, rnd, {});
  sideKitWalls(mesh, rnd);
  buildRoofAndGables(mesh, rnd, {});
  gableTrim(mesh, rnd, {});
  // chimney rising from the back-left roof slope
  K(mesh, 'Prop_Chimney2', { x: -2.05, y: 4.62, z: -1.15 });
  bx(mesh, -2.07, 7.68, -1.15, 1.0, 0.14, 1.0, vary(P.stone[1], rnd, 0.06), 0.03);
  addLathe(mesh, { x: -2.25, y: 7.75, z: -1.15, sides: 8, profile: [[0.14, 0], [0.19, 0.1], [0.16, 0.3]], colFn: (b) => vary(P.clay, rnd, 0.07), topCol: P.clayDark });
  addLathe(mesh, { x: -1.85, y: 7.75, z: -1.1, sides: 8, profile: [[0.13, 0], [0.18, 0.1], [0.15, 0.26]], colFn: (b) => vary(P.clay, rnd, 0.07), topCol: P.clayDark });
  buildAwning(mesh, rnd, {});
  buildSign(mesh, rnd, {});
  buildWorkbench(mesh, rnd, {});
  buildClutter(mesh, rnd, { full: true });
  // awning lantern under the strut
  addLanternBracket(mesh, { x: -2.35, y: wallTop - 0.35, z: halfD + 0.5, dir: 1, reach: 0.4, drop: 0.3 });
  return {
    mesh, height: 7.9,
    colliders: [
      { center: [0, wallTop / 2, -2.0], size: [6.5, wallTop, 0.6], note: 'back wall' },
      { center: [-3.0, (wallTop + 1.0) / 2, -0.5], size: [0.45, wallTop + 1.0, 3.6], note: 'left wall + low side wall' },
      { center: [3.0, (wallTop + 1.0) / 2, -0.5], size: [0.45, wallTop + 1.0, 3.6], note: 'right wall + low side wall' },
      { center: [0, 0.8, -1.24], size: [3.9, 1.5, 0.92], note: 'workbench' },
      { center: [-3.0, wallTop / 2, 2.0], size: [0.36, wallTop, 0.36], note: 'front-left post' },
      { center: [3.0, wallTop / 2, 2.0], size: [0.36, wallTop, 0.36], note: 'front-right post' },
    ],
  };
}

function buildDamaged() {
  const mesh = new ColourMesh(); const rnd = rng(1102);
  const hole = (c) => c[2] > 0.1 && c[0] < 1.25 && c[0] > -1.6 && c[1] > wallTop + 1.0 ? true : false; // front-left roof hole
  const scorch = scorchAt([-0.2, wallTop + 2.2, 1.3], 2.6, 0.92);
  const tint = makeKitColor({ wallTop, eave: 0.08, tile: 1.0, scorch });
  const K2 = (name, place, filter) => K(mesh, name, place, tint, filter);
  // shell with right low wall smashed (posts kept) - rebuild manually so low wall can be omitted
  addPlinth(mesh, rnd, { x0: -halfW - 0.25, x1: halfW + 0.25, z0: -halfD - 0.25, z1: halfD + 0.25, courses: 2, stoneH: floorY / 2, blockW: [0.86, 0.55], depth: 0.30, darken: 0.15 });
  addPlankDeck(mesh, rnd, { x0: -halfW + 0.06, x1: halfW - 0.06, z0: -halfD + 0.28, z1: halfD + 0.2, y: floorY + 0.025, axis: 'x', n: 9, thick: 0.05, skip: (i) => i > 8 && i < 11 });
  buildShell(mesh, rnd, { floor: false, sideLow: [true, false], kitWalls: true, plinth: false });
  sideKitWalls(mesh, rnd);
  K2('Wall_UnevenBrick_Window_Wide_Flat', { x: 0, y: floorY, z: -halfD, rotY: 180 });
  K2('Wall_UnevenBrick_Straight', { x: -2, y: floorY, z: -halfD, rotY: 180 });
  K2('Wall_UnevenBrick_Straight', { x: 2, y: floorY, z: -halfD, rotY: 180 });
  // roof with ragged hole over the front-left
  K2('Roof_RoundTiles_4x6', { x: 0, y: wallTop, z: 0, rotY: 90 }, (c) => !hole(c));
  K2('Roof_Front_Brick4', { x: -halfW, y: wallTop, z: 0, rotY: -90 });
  K2('Roof_Front_Brick4', { x: halfW, y: wallTop, z: 0, rotY: 90 });
  gableTrim(mesh, rnd, { charred: 0.35, vent: false });
  // charred rafters around the hole + collapsed tiles on the floor
  for (let i = 0; i < 5; i += 1) { const x = -1.55 + i * 0.62; beam(mesh, [x, ridgeTop - 0.1, 0], [x * 0.7 - 0.2, wallTop + 0.05, 1.55], 0.085, 0.12, mixc(P.timberDark, P.char, 0.65), [0, 0, 1], 0.016); }
  beam(mesh, [-1.75, ridgeTop - 0.14, 0.02], [-0.75, wallTop + 0.2, 1.35], 0.13, 0.15, mixc(P.timberDark, P.char, 0.5), [0, 1, 0]);
  addRubblePile(mesh, rnd, { cx: -0.6, cz: 0.9, rx: 0.85, rz: 0.7, count: 5, yMax: 0.25, big: 0.3, small: 0.14, darken: 0.45, tiles: 9, y0: floorY });
  // right low side wall smashed: jagged stubs only
  for (let r = 0; r < 3; r += 1) for (const z of [0.24, 0.52, 1.62]) bx(mesh, halfW, floorY + 0.22 + r * 0.31, z, 0.07, 0.27, 0.42 + rnd() * 0.16, mixc(vary(P.plank, rnd, 0.07), P.charMid, 0.55), 0.016, [0, 0, (rnd() - 0.5) * 8]);
  addBox(mesh, { center: [3.25, 0.12, 1.0], size: [0.08, 0.2, 0.8], bevel: 0.016, color: mixc(P.plank, P.char, 0.4), basis: eulerBasis([0, 32, 0]) });
  // tattered awning: right third torn away, front edge sagging
  buildAwning(mesh, rnd, { tear: (u, v) => (u > 0.6 && hash3(u * 17, v * 13, 3.3) > 0.25 - (u - 0.6) * 2.2) || (u > 0.9), brokenStrut: true, skipValance: [7, 8, 9, 10] });
  buildSign(mesh, rnd, { rotZ: 24, swing: 8 });
  // chimney damaged: kept (kit), soot cap
  K(mesh, 'Prop_Chimney2', { x: -2.05, y: 4.62, z: -1.15 }, tint);
  // broken workbench + toppled items
  buildWorkbench(mesh, rnd, { broken: true });
  addBarrel(mesh, rnd, 1.9, -0.2, { r: 0.28, h: 0.5, rot: 0.7, broken: true });
  addCrate(mesh, rnd, { x: 2.3, y: 0.5, z: 0.7, w: 0.55, h: 0.3, d: 0.55, rotY: 28, darken: 0.4 });
  addCrate(mesh, rnd, { x: 2.1, y: 0, z: 1.35, w: 0.56, h: 0.5, d: 0.56, rotY: -18 });
  addGrindstone(mesh, rnd, -3.95, 1.05, 24, { tilt: 8 });
  // log pile half scattered
  for (let k = 0; k < 4; k += 1) addTube(mesh, { points: [[3.8 + (k - 1.5) * 0.23, 0.1, -1.4 + k * 0.1], [4.05 + (k - 1.5) * 0.23, 0.1 + (k % 2) * 0.12, -0.2 + rnd() * 0.3]], radii: 0.105, sides: 7, color: mixc(P.timber, P.plank, rnd() * 0.5) });
  addAshMound(mesh, rnd, { cx: 2.2, cz: -0.9, rx: 0.9, rz: 0.8, h: 0.1, y0: floorY + 0.03 });
  return {
    mesh, height: 7.6,
    colliders: [
      { center: [0, wallTop / 2, -2.0], size: [6.5, wallTop, 0.6], note: 'back wall' },
      { center: [-3.0, (wallTop + 1.0) / 2, -0.5], size: [0.45, wallTop + 1.0, 3.6], note: 'left wall + low side wall' },
      { center: [3.0, wallTop / 2, -1.1], size: [0.45, wallTop, 2.2], note: 'right wall rear bay (front bay smashed, walkable)' },
      { center: [-0.3, 0.85, -1.24], size: [3.3, 1.6, 0.92], note: 'broken workbench' },
      { center: [-3.0, wallTop / 2, 2.0], size: [0.36, wallTop, 0.36], note: 'front-left post' },
      { center: [3.0, wallTop / 2, 2.0], size: [0.36, wallTop, 0.36], note: 'front-right post' },
    ],
  };
}

function buildDestroyed() {
  const mesh = new ColourMesh(); const rnd = rng(1103);
  const tint = makeKitColor({ wallTop, eave: 0, tile: 1.0, scorch: (col, mat, c) => mixc(col, scalec(P.char, 0.9 + 0.3 * hash3(c[0] * 3, c[1] * 3, c[2] * 3)), 0.55) });
  // plinth with gaps: two interlocked courses of bevelled ashlar blocks (ragged footing)
  addPlinth(mesh, rnd, { x0: -halfW - 0.25, x1: halfW + 0.25, z0: -halfD - 0.25, z1: halfD + 0.25, courses: 2, stoneH: floorY / 2, blockW: [0.86, 0.55], depth: 0.30, darken: 0.35, gap: (side, along, cx, cz, course) => { const n = hash3(cx * 2.3 + 1.1, cz * 2.7 + 2.2, course * 3.1); return n > (side === 'front' || side === 'right' ? 0.35 : 0.68); } });
  // charred post stubs
  const charC = () => mixc(vary(P.timberDark, rnd, 0.08), P.char, 0.72);
  for (const [x, z, h, lean] of [[-halfW, halfD - 0.1, 1.9, [4, -3]], [-halfW, -halfD, 2.6, [-2, 3]], [halfW, -halfD, 2.2, [3, 5]], [halfW, halfD, 0.85, [-5, 2]], [-1.02, halfD, 1.2, [2, 6]]]) {
    bx(mesh, x, h / 2, z, 0.26, h, 0.26, charC(), 0.028, [lean[0], 0, lean[1]]);
    addSpike(mesh, { at: [x, h * 0.99, z], dir: [lean[0] * 0.03, 1, -lean[1] * 0.03], len: 0.34, r: 0.1, sides: 5, color: P.charMid, phase: rnd() });
  }
  // wall remnants: grounded brick masonry stubs with ragged eroded tops (no mid-air kit half-walls)
  addMasonryStub(mesh, rnd, -1.55, -halfD + 0.16, 0, 1.95, 13.1, { y0: floorY, width: 2.35, depth: 0.32, tone: 'brick' });
  addMasonryStub(mesh, rnd, -halfW + 0.16, -0.95, 90, 1.55, 37.6, { y0: floorY, width: 1.95, depth: 0.32, tone: 'brick' });
  addMasonryStub(mesh, rnd, 2.45, -halfD + 0.16, 0, 1.6, 29.4, { y0: floorY, width: 1.45, depth: 0.3, tone: 'brick' });
  // fallen roof: the back-left slope slid off the stubs and lies near-horizontal across the rubble
  // mound (auto-grounded, charred; no floating triangular sail), plus a smaller right-front chunk
  addFallenRoofPanel(mesh, rnd, tint, { name: 'Roof_RoundTiles_4x6', keep: (c) => c[0] < 0.1 && c[2] > -2.7 && c[2] < 2.5 && c[1] > -0.1, sag: -0.9, restY: 0.62, xShift: -0.1, zShift: -0.15, rotY: 90, char: 0.34, lodSlab: [5.0, 0.16, 4.0] });
  addFallenRoofPanel(mesh, rnd, tint, { name: 'Roof_RoundTiles_4x6', keep: (c) => c[0] < -0.4 && c[2] > 1.3 && c[2] < 3.05 && c[1] > 0.05, sag: -0.78, restY: 0.3, xShift: 0.15, zShift: 0.15, rotY: 90, char: 0.46, lodSlab: [1.9, 0.14, 1.8] });
  // fallen ridge beam + rafters resting on the collapsed roof / rubble
  beam(mesh, [-2.95, 0.42, 2.05], [2.55, 1.08, -1.15], 0.19, 0.21, charC(), [0, 1, 0], 0.028);
  beam(mesh, [-2.2, 1.06, -1.6], [0.7, 1.28, -0.35], 0.14, 0.16, charC());
  beam(mesh, [0.5, 0.34, 1.6], [2.65, 0.82, 0.35], 0.12, 0.15, charC());
  beam(mesh, [-1.7, 0.96, -1.85], [-0.3, 1.24, -0.55], 0.1, 0.13, charC());
  // broken workbench: charred trestle legs + fallen top boards
  for (const x of [-1.3, 0.2]) { bx(mesh, x, 0.52, -1.3, 0.12, 0.75, 0.12, charC(), 0.02, [0, 0, (rnd() - 0.5) * 10]); bx(mesh, x + 0.45, 0.3, -1.0, 0.12, 0.5, 0.12, charC(), 0.02, [12, 0, 20]); }
  bx(mesh, -0.6, 0.42, -0.75, 2.3, 0.075, 0.27, mixc(P.plank, P.char, 0.55), 0.018, [4, 14, 10]);
  bx(mesh, 0.5, 0.2, 0.1, 1.6, 0.07, 0.26, mixc(P.plank, P.char, 0.5), 0.016, [-6, -32, 4]);
  // fallen awning rail + torn cloth scraps
  beam(mesh, [-2.4, 0.16, 3.15], [1.2, 0.42, 2.4], 0.07, 0.08, charC(), [0, 1, 0], 0.014);
  addClothAwning(mesh, { x0: -2.5, x1: -0.9, z0: 1.6, z1: 3.25, yBack: 0.34, yFront: 0.16, stripes: [P.clothOrange, P.clothCream, P.clothOrange, P.clothGreen], nAcross: 8, nDeep: 3, sag: 0.065, foldAmp: 0.055, folds: 2, tear: (u, v) => hash3(u * 11, v * 9, 7.7) > 0.3, shade: 0.7 });
  addValance(mesh, { x0: 0.3, x1: 2.6, z: 2.55, yTop: 0.5, drop: 0.22, stripes: [P.clothCream, P.clothOrange], nFlaps: 6, tip: 0.1, lean: 0.45, shade: 0.7, skipList: [1, 4] });
  // toppled grindstone, broken barrel, bent sign
  addGrindstone(mesh, rnd, -3.7, 1.15, 48, { tilt: 18 });
  addBarrel(mesh, rnd, 3.3, 2.3, { r: 0.29, h: 0.5, rot: 0.9, broken: true, stave: mixc(P.timberDark, P.char, 0.4) });
  buildSign(mesh, rnd, { fallen: true, x: 2.15, z: 3.72, rotZ: 38 });
  bx(mesh, 2.05, 0.12, 4.15, 0.72, 0.06, 0.5, mixc(P.timber, P.char, 0.35), 0.03, [0, 18, 4]);
  // rubble field + ash + charred timbers
  addAshMound(mesh, rnd, { cx: 0.4, cz: 0.5, rx: 2.2, rz: 1.9, h: 0.14 });
  addRubblePile(mesh, rnd, { cx: 1.5, cz: 0.7, rx: 1.7, rz: 1.8, count: 20, yMax: 0.9, big: 0.42, small: 0.15, darken: 0.55, tiles: 20, wood: 5 });
  addRubblePile(mesh, rnd, { cx: -1.6, cz: 0.9, rx: 1.2, rz: 1.4, count: 12, yMax: 0.45, big: 0.32, small: 0.12, darken: 0.4, tiles: 8, wood: 3 });
  addRubblePile(mesh, rnd, { cx: 2.9, cz: -1.5, rx: 0.9, rz: 1.2, count: 9, yMax: 0.5, big: 0.34, small: 0.12, darken: 0.5, tiles: 6, wood: 2 });
  return {
    mesh, height: 4.6,
    colliders: [
      { center: [0.4, 0.6, 0.5], size: [3.4, 1.2, 3.6], note: 'rubble + collapsed roof mound' },
      { center: [-1.9, 0.75, -2.3], size: [2.6, 1.5, 0.9], note: 'back-left wall remnant + roof' },
      { center: [-2.6, 0.8, 1.36], size: [1.0, 1.6, 0.5], note: 'left wall stub + post' },
      { center: [2.6, 0.6, -1.9], size: [1.2, 1.2, 1.0], note: 'right-rear wall stub + rubble' },
    ],
  };
}

function buildUnderConstruction() {
  const mesh = new ColourMesh(); const rnd = rng(1104);
  const tint = makeKitColor({ wallTop, eave: 0, tile: 1.0, plaster: 1.06, wood: 0.92 });
  // foundation + sill plates + joists + back half floor boards (2-course bevelled plinth)
  addPlinth(mesh, rnd, { x0: -halfW - 0.25, x1: halfW + 0.25, z0: -halfD - 0.25, z1: halfD + 0.25, courses: 2, stoneH: floorY / 2, blockW: [0.86, 0.55], depth: 0.30 });
  const sC = () => vary(P.timberLight, rnd, 0.07);
  for (const sz of [-1, 1]) beam(mesh, [-halfW, floorY + 0.08, sz * halfD], [halfW, floorY + 0.08, sz * halfD], 0.16, 0.18, sC());
  for (const sx of [-1, 1]) beam(mesh, [sx * halfW, floorY + 0.08, -halfD], [sx * halfW, floorY + 0.08, halfD], 0.16, 0.18, sC());
  for (let i = 0; i < 11; i += 1) { const x = -halfW + 0.3 + i * 0.54; beam(mesh, [x, floorY + 0.03, -halfD], [x, floorY + 0.03, halfD], 0.1, 0.14, sC()); }
  for (let i = 0; i < 6; i += 1) addPlank(mesh, rnd, { x: 0, y: floorY + 0.125 + (rnd() - 0.5) * 0.012, z: -halfD + 0.22 + i * 0.36, len: 5.9, wid: 0.33, thick: 0.05, axis: 'x', rotY: (rnd() - 0.5) * 1.2 });
  // corner posts + header + 2 partial wall kits + stud framing
  buildShell(mesh, rnd, { floor: false, kitWalls: false, sideLow: [false, false], plinth: false });
  K(mesh, 'Wall_UnevenBrick_Straight', { x: -2, y: floorY, z: -halfD, rotY: 180 }, tint);
  K(mesh, 'Wall_UnevenBrick_Straight', { x: -halfW, y: floorY, z: -1, rotY: -90 }, tint);
  const studC = () => timber(rnd, -0.1);
  for (const x of [-1.02, 0, 1.0, 2.0]) bx(mesh, x, (floorY + wallTop) / 2, -halfD, 0.14, wallTop - floorY, 0.14, studC(), 0.02);
  for (const z of [0, 1.0]) bx(mesh, halfW, (floorY + wallTop) / 2, z, 0.14, wallTop - floorY, 0.14, studC(), 0.02);
  beam(mesh, [-halfW, wallTop - 0.15, -halfD], [halfW, wallTop - 0.15, -halfD], 0.16, 0.2, studC());
  beam(mesh, [halfW, wallTop - 0.15, -halfD], [halfW, wallTop - 0.15, halfD], 0.16, 0.2, studC());
  beam(mesh, [-halfW, wallTop - 0.15, -halfD], [-halfW, wallTop - 0.15, halfD], 0.16, 0.2, studC());
  for (const x of [-2.5, -0.5, 1.5]) bx(mesh, x, floorY + 1.5, -halfD, 0.13, 3.0, 0.13, studC(), 0.02);
  for (const z of [0.45, 1.5]) bx(mesh, halfW, floorY + 1.5, z, 0.13, 3.0, 0.13, studC(), 0.02);
  // diagonal braces on open bays
  beam(mesh, [halfW, floorY + 0.1, 1.9], [halfW, wallTop - 0.15, 0.1], 0.1, 0.11, studC());
  beam(mesh, [-0.95, floorY + 0.1, -halfD], [-2.95, wallTop - 0.2, -halfD], 0.1, 0.11, studC());
  beam(mesh, [-0.98, wallTop - 0.2, halfD], [-1.9, floorY + 0.1, halfD], 0.1, 0.11, studC());
  beam(mesh, [0.98, wallTop - 0.2, halfD], [1.9, floorY + 0.1, halfD], 0.1, 0.11, studC());
  // roof skeleton: ridge, 9 rafter pairs along X (ridge along X), purlins + battens
  const ry = ridgeTop - 0.16;
  beam(mesh, [-3.85, ry, 0], [3.85, ry, 0], 0.16, 0.2, vary(P.timber, rnd, 0.05), [0, 0, 1], 0.024);
  for (let i = 0; i < 9; i += 1) {
    const x = -3.5 + i * (7.0 / 8);
    for (const sz of [-1, 1]) beam(mesh, [x, ry - 0.05, sz * 0.05], [x, wallTop - 0.12, sz * 2.68], 0.09, 0.13, vary(P.timberLight, rnd, 0.06), [sz, 0, 0]);
  }
  for (const sz of [-1, 1]) for (const frac of [0.34, 0.68]) {
    const z = sz * 2.68 * frac, y = ry + (wallTop - 0.12 - ry) * frac + 0.05;
    beam(mesh, [-3.7, y, z], [3.7, y, z], 0.08, 0.09, vary(P.timber, rnd, 0.05));
  }
  for (const sz of [-1, 1]) for (let k = 1; k <= 3; k += 1) {
    const frac = k * 0.2, z = sz * 2.68 * frac, y = ry + (wallTop - 0.12 - ry) * frac + 0.115;
    beam(mesh, [-3.7, y, z], [3.7, y, z], 0.05, 0.05, vary(P.plankPale, rnd, 0.06), [0, 1, 0], 0.008);
  }
  // gable truss on the left end + half-laid tiles on the back-right slope
  beam(mesh, [-halfW, wallTop + 0.05, -halfD - 0.1], [-halfW, wallTop + 3.25, 0], 0.1, 0.14, studC(), [-1, 0, 0]);
  beam(mesh, [-halfW, wallTop + 0.05, halfD + 0.1], [-halfW, wallTop + 3.25, 0], 0.1, 0.14, studC(), [-1, 0, 0]);
  bx(mesh, -halfW, wallTop + 1.1, 0, 0.12, 2.2, 0.12, studC(), 0.018);
  K(mesh, 'Roof_RoundTiles_4x6', { x: 0, y: wallTop, z: 0, rotY: 90, roofLod: { ...ROOF, halfLen: 2.1, cx: 1.2, eaveY: wallTop - 0.1 } }, tint, (c) => c[2] < -0.5 && c[0] > -0.6 && c[0] < 2.7);
  // scaffold at the front-right + ladder, materials stacks, rolled awning cloth
  addScaffold(mesh, rnd, { xs: [1.15, 2.35, 3.55], z: halfD + 0.35, depth: 0.8, top: 4.5, lifts: [1.5, 3.0, 4.4], planksAt: [1] });
  addLadder(mesh, rnd, { from: [4.15, 0.02, halfD + 1.55], to: [3.55, 4.55, halfD + 0.62], width: 0.44, rungs: 9 });
  // timber stack (left), brick stack, stones, trestle with rolled cloth
  for (let i = 0; i < 4; i += 1) for (let j = 0; j < 2 - (i > 1 ? 1 : 0); j += 1) beam(mesh, [-3.95 + j * 0.19, 0.08 + i * 0.125, -1.6], [-3.1 + j * 0.19, 0.08 + i * 0.125, 0.8], 0.16, 0.115, vary(i % 2 ? P.timberLight : P.plankPale, rnd, 0.07), [1, 0, 0], 0.016);
  for (let r = 0; r < 4; r += 1) for (let k = 0; k < 3 - (r % 2); k += 1) addStone(mesh, rnd, { center: [-2.5 + (r % 2 ? 0.16 : 0), 0.06 + r * 0.115, 2.55 + k * 0.24], size: [0.3, 0.11, 0.22], color: mixc(P.stone[1], hex('#9a5a3e'), 0.35), rotY: (rnd() - 0.5) * 8, bevel: 0.022 });
  addRubblePile(mesh, rnd, { cx: -1.4, cz: 2.5, rx: 0.6, rz: 0.45, count: 6, yMax: 0.22, big: 0.26, small: 0.12, darken: 0.05, tiles: 0 });
  // awning cloth rolls + folded canvas + bucket on the unfinished workbench frame
  addTube(mesh, { points: [[-0.9, 0.09, 1.5], [0.4, 0.09, 1.55]], radii: 0.13, sides: LOD.simple ? 6 : 10, colorFn: (l, i) => (i % 3 === 0 ? P.clothOrange : i % 3 === 1 ? P.clothCream : P.clothGreen), color: P.clothCream });
  addTube(mesh, { points: [[-0.7, 0.09, 1.85], [0.55, 0.09, 1.82]], radii: 0.12, sides: LOD.simple ? 6 : 10, colorFn: (l, i) => (i % 4 === 0 ? P.clothGreen : P.clothCream), color: P.clothCream });
  // unfinished workbench: legs + apron + only one top plank
  for (const x of [-1.82, -0.62, 0.58, 1.82]) for (const sz of [-1, 1]) bx(mesh, x, floorY + 0.44, -1.24 + sz * 0.34, 0.115, 0.88, 0.115, sC(), 0.02);
  for (const sz of [-1, 1]) beam(mesh, [-1.88, floorY + 0.82, -1.24 + sz * 0.34], [1.88, floorY + 0.82, -1.24 + sz * 0.34], 0.075, 0.15, vary(P.timberDark, rnd, 0.05), [0, 0, 1]);
  addPlank(mesh, rnd, { x: 0, y: floorY + 0.915, z: -1.24, len: 3.84, wid: 0.27, thick: 0.075, axis: 'x' });
  addPlank(mesh, rnd, { x: -0.5, y: floorY + 0.92, z: -1.55, len: 2.6, wid: 0.27, thick: 0.075, axis: 'x', rotY: 2.5 });
  addCrate(mesh, rnd, { x: 2.5, y: 0, z: -1.3, w: 0.6, h: 0.55, d: 0.6, rotY: 12, color: P.plank, slats: true });
  addBarrel(mesh, rnd, -2.9, 1.65, { r: 0.28, h: 0.7, rot: 0.2 });
  return {
    mesh, height: 7.5,
    colliders: [
      { center: [-2.0, 1.9, -2.0], size: [2.6, 3.7, 0.5], note: 'back-left built wall bay' },
      { center: [-3.0, 1.9, -1.05], size: [0.5, 3.7, 2.3], note: 'left built wall bay' },
      { center: [0.9, wallTop / 2, -2.0], size: [0.4, wallTop, 0.4], note: 'back stud frame' },
      { center: [3.0, wallTop / 2, -0.5], size: [0.34, wallTop, 3.0], note: 'right stud frame' },
      { center: [2.35, 2.2, halfD + 0.7], size: [2.9, 4.5, 0.95], note: 'front-right scaffold' },
      { center: [0, wallTop / 2, halfD], size: [2.0, wallTop, 0.3], note: 'front header + centre posts' },
    ],
  };
}

writeAsset({
  assetId: ASSET_ID, title: 'Craftsman workshop (open-fronted shed)', kind: 'building', rootBase: 'Workshop',
  footprint: { width: 8.6, depth: 7.1, wall_w: 6.0, wall_d: 4.0, note: 'intact bounds 8.58 x 7.06 (x -4.42..+4.16, z -2.76..+4.30): wall centre planes 6.0 x 4.0, roof eaves z ±2.76, awning to z=+3.73, hanging sign to z=+4.30, grindstone/log pile flank to x -4.42 / +4.16' },
  doorDirection: '+Z', doorClearance: { note: 'no door: open front between the two front posts (x -2.9..+2.9, z=+2.0) above the low side walls; workbench sits inside along the back wall', region: 'front' },
  regionTag: 'temperate_village', lod1Begin: 45.0,
  paletteNote: 'burnt orange / cream / deep green striped awning, warm timber, aged plaster + uneven brick, clay roof tiles; single vertex-colour material',
  statesNote: 'intact: full shed with awning, sign, workbench, grindstone, log pile, chimney. under_construction: plinth/joists, 2 wall panels + stud framing, roof skeleton + half tiles, scaffold. damaged: roof hole front-left + charred rafters, right low side wall smashed, right awning third torn, sign askew, broken workbench. destroyed: wall stubs, sagging back-left roof remnant, fallen ridge/rafters, rubble + ash + torn cloth.',
  states: [['under_construction', buildUnderConstruction], ['intact', buildIntact], ['damaged', buildDamaged], ['destroyed', buildDestroyed]],
});
