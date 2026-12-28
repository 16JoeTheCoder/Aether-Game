#!/usr/bin/env node
// build_church.mjs - Pair F1 (World): ruined_church landmark (dwarf village parish ruin).
// Nave 6 x 14 m on a 2 m pack grid, +Z tower stump (4 x 4 m, 4 bays high), apse on -Z with aether shrine.
// Authored ruin: surviving apse roof (filtered Roof_RoundTiles_6x14), one sagging roof bay, cut side bays
// (addStoneRun stubs), jagged tower walls (Y-filtered kit panels), scorch gradient, rubble field, buttresses.
import fs from 'node:fs';
import path from 'node:path';
import {
  PAIR_L1, PAIR_GODOT, RES_BASE, W, emitVariant, writeMeta, ColourMesh, rng, P, hex, mixc, scalec, pick, vary, clamp01, round3, hash3, smooth,
  addBox, addBeam, addBlob, addSpike, addCrystal, addTube, kit, fp, kitColor, scorchAt, addLathe, addStone, addStoneRun, addRuneStone,
  addLantern, addLanternPost, addBannerPost, addBarricade, addBarrel, addCrate, addSack, addTarp, addRubble, yawBasis, xfPoint, addLadder, eulerBasis, gradeKit, xfMerge,
} from './lib_f1.mjs';

const REGION = 'DWARF_VILLAGE';
const dirs = (id) => ({ godotDir: path.join(PAIR_GODOT, id), l1Dir: path.join(PAIR_L1, id), resBase: `${RES_BASE}/${id}` });
const foot = (st) => ({ width: +(st.bounds_max[0] - st.bounds_min[0]).toFixed(2), depth: +(st.bounds_max[2] - st.bounds_min[2]).toFixed(2), note: 'axis-aligned bounds at rotY 0 incl. roof overhang, tower + steps' });

// Colliders: 8 boxes around the surviving walls / tower / collapse heap (pivot = ground centre of nave)
const CHURCH_COLS = [
  { center: [-3.0, 1.9, -3.0], size: [0.65, 3.8, 8.0], label: 'nave_left_wall' },
  { center: [-3.0, 0.95, 4.0], size: [0.65, 1.9, 6.0], label: 'nave_left_stubs' },
  { center: [3.0, 1.9, -4.0], size: [0.65, 3.8, 6.0], label: 'nave_right_wall' },
  { center: [3.0, 0.95, 2.5], size: [0.65, 1.9, 7.0], label: 'nave_right_stubs' },
  { center: [0.0, 1.9, -7.0], size: [6.8, 3.8, 0.65], label: 'apse_wall' },
  { center: [0.0, 1.15, 7.0], size: [6.8, 2.3, 0.65], label: 'front_wall' },
  { center: [0.0, 6.4, 9.0], size: [4.5, 12.8, 4.5], label: 'tower' },
  { center: [1.4, 0.85, 2.6], size: [3.4, 1.7, 3.6], label: 'collapse_heap' },
];

function buildChurch() {
  const mesh = new ColourMesh(); const rnd = rng(6101);
  const FY = 0.36, WH = 3.12, WT = FY + WH;            // floor 0.36, wall top 3.48
  const RIDGE = WT + 4.89;                              // 6x14 round-tile roof ridge
  const AETHER = [scalec(P.aether, 0.35), scalec(P.aether, 0.62), P.aether, P.rune];
  const charred = (c) => mixc(c, mixc(P.char, P.soot, 0.45), 0.78);

  // composite scorch: fire started at the tower / front-right corner and spread into the nave collapse
  const sc1 = scorchAt([0.9, FY + 0.6, 9.4], 5.8, 0.72);
  const sc2 = scorchAt([1.9, FY + 1.1, 3.2], 6.2, 0.52);
  const sc3 = scorchAt([2.9, 0.8, 6.8], 4.4, 0.55);
  const scorch = (col, mat, c) => sc3(sc2(sc1(col, mat, c), mat, c), mat, c);
  const tint = kitColor(scorch);
  const K = (name, place, gr = null, extra = {}) => {
    const s0 = mesh.count; const r = kit(mesh, name, place, { tint, ...extra });
    if (gr) gradeKit(mesh, s0, gr);
    return r;
  };
  const WG = { moss: 0.28, grime: 0.3, repaint: 'brick' };

  // ── 1. FOUNDATION / FLOOR ─────────────────────────────────────────────────────────────────────
  // bevelled plinth strips (cheap base) + addStoneRun apron only along the visible front + apse
  const plinth = (cx, cz, sx, sz) => addBox(mesh, { center: [cx, FY / 2, cz], size: [sx, FY, sz], bevel: 0.03, color: ({ axis, s }) => (axis === 1 && s > 0 ? scalec(mixc(P.stone[2], P.step, 0.4), 0.92) : vary(P.stone[1], rnd, 0.08)), edgeColor: scalec(P.stone[2], 0.95) });
  plinth(-3.02, 0, 0.66, 14.2); plinth(3.02, 0, 0.66, 14.2);
  plinth(0, -7.02, 6.7, 0.66); plinth(0, 7.02, 6.7, 0.66);
  plinth(0, 9.0, 0.66, 4.2); plinth(-2.02, 9.0, 0.66, 4.2); plinth(2.02, 9.0, 0.66, 4.2); plinth(0, 11.02, 4.7, 0.66);
  addStoneRun(mesh, rnd, { from: [-3.32, 7.36], to: [-1.0, 7.36], h: FY, courses: 2, thick: 0.56, color: mixc(P.stone[1], P.char, 0.18) });
  addStoneRun(mesh, rnd, { from: [1.0, 7.36], to: [3.32, 7.36], h: FY, courses: 2, thick: 0.56, color: mixc(P.stone[1], P.char, 0.24), gap: (t, c) => c === 1 && t > 0.45 });
  // dark nave floor slab + flagstone aisle (some missing / tilted) + apse dais steps
  addBox(mesh, { center: [0, FY - 0.07, 0], size: [5.7, 0.12, 13.7], bevel: 0, color: P.stoneDark });
  if (!W.lod1) {
    for (let j = 0; j < 6; j += 1) for (const sx of [-1, 1]) {
      if ((j === 1 && sx > 0) || (j === 3 && sx < 0) || (j === 5 && sx > 0)) continue; // missing slabs
      const fx = sx * 0.92 + (hash3(j, sx, 3) - 0.5) * 0.1, fz = -4.6 + j * 1.62;
      const c = vary(pick(P.stone, rnd()), rnd, 0.08);
      addBox(mesh, { center: [fx, FY + 0.03, fz], size: [1.45, 0.08, 1.36], bevel: 0.035, color: (f) => (f.axis === 1 && f.s > 0 ? scalec(c, 0.9) : c), basis: eulerBasis([(hash3(j, sx, 5) - 0.5) * 4, (hash3(j, sx, 7) - 0.5) * 5, (hash3(j, sx, 9) - 0.5) * 4]) });
    }
    addBlob(mesh, { center: [2.0, FY + 0.05, -0.2], radii: [1.1, 0.06, 0.9], seg: 6, rings: 3, color: vary(P.moss, rnd, 0.1) });
    addBlob(mesh, { center: [-1.4, FY + 0.05, 5.2], radii: [0.9, 0.05, 0.8], seg: 6, rings: 3, color: vary(P.moss, rnd, 0.1) });
  }
  addBox(mesh, { center: [0, 0.44, -4.7], size: [5.3, 0.16, 3.6], bevel: 0.04, color: vary(P.stone[1], rnd, 0.07) });
  addBox(mesh, { center: [0, 0.6, -5.3], size: [3.7, 0.16, 2.6], bevel: 0.04, color: vary(P.stone[2], rnd, 0.07) });
  // offering bench at the apse dais edge
  addBox(mesh, { center: [-1.65, 0.82, -4.25], size: [1.2, 0.14, 0.5], bevel: 0.025, color: vary(P.timber, rnd, 0.08) });
  for (const sx of [-0.46, 0.46]) addBox(mesh, { center: [-1.65 + sx, 0.62, -4.25], size: [0.14, 0.34, 0.38], bevel: 0.02, color: P.timberDark });

  // ── 2. NAVE WALLS (6 x 14 m, 2 m grid) ───────────────────────────────────────────────────────
  const win = (kind, place, shutter = true) => {
    if (kind === 'thin') {
      K('Window_Thin_Round1', place);
      if (shutter && !W.lod1) K('WindowShutters_Thin_Round_Closed', place);
    } else {
      K('Window_Wide_Round1', place);
      if (shutter && !W.lod1) K('WindowShutters_Wide_Round_Closed', place);
    }
  };
  // stub wall helper: cut brick bay built from stone blocks + jagged missing top course + loose chunks
  const stub = (x1, z1, x2, z2, h, courses, seed, { soot = 0.3, thick = 0.48 } = {}) => {
    const s0 = mesh.count;
    const nc = W.lod1 ? Math.min(2, courses) : courses;
    addStoneRun(mesh, rnd, {
      from: [x1, z1], to: [x2, z2], h, thick: thick, courses: nc, soot,
      gap: (t, c) => (c >= nc - 1 && (t < 0.07 || t > 0.93 || Math.sin(t * 9.3 + seed * 1.7) > 0.22)),
    });
    gradeKit(mesh, s0, { moss: 0.3, grime: 0.32, repaint: 'brick' });
    if (!W.lod1) {
      const n = 1 + Math.round(hash3(seed, 1, 2));
      for (let i = 0; i < n; i += 1) {
        const t = 0.14 + 0.72 * hash3(seed, i, 5);
        const px = x1 + (x2 - x1) * t, pz = z1 + (z2 - z1) * t;
        addStone(mesh, rnd, { center: [px + (rnd() - 0.5) * 0.18, h + 0.1 + rnd() * 0.14, pz + (rnd() - 0.5) * 0.16], size: [0.3 + rnd() * 0.22, 0.2 + rnd() * 0.14, thick * (0.8 + rnd() * 0.3)], color: mixc(pick(P.stone, rnd()), P.char, soot * 0.6), rotY: (rnd() - 0.5) * 35, tilt: 8 });
      }
    }
  };

  // LEFT wall (x = -3, faces -X): 4 surviving bays (z -6..0) then 3 stubs stepping down toward the tower
  K('Wall_UnevenBrick_Window_Thin_Round', { x: -3, y: FY, z: -6, rotY: -90 }, WG); win('thin', { x: -3, y: FY, z: -6, rotY: -90 });
  K('Wall_UnevenBrick_Window_Wide_Round', { x: -3, y: FY, z: -4, rotY: -90 }, WG); win('wide', { x: -3, y: FY, z: -4, rotY: -90 });
  K('Wall_UnevenBrick_Straight', { x: -3, y: FY, z: -2, rotY: -90 }, WG);
  K('Wall_UnevenBrick_Window_Thin_Round', { x: -3, y: FY, z: 0, rotY: -90 }, WG); win('thin', { x: -3, y: FY, z: 0, rotY: -90 });
  // left stubs along z 1..3 (h 1.95), 3..5 (h 1.25), 5..7 (h 0.72) — line at x=-2.94
  stub(-2.94, 1.06, -2.94, 2.94, 1.95, 4, 11, { soot: 0.22 });
  stub(-2.94, 3.06, -2.94, 4.94, 1.28, 3, 12, { soot: 0.28 });
  stub(-2.94, 5.06, -2.94, 6.95, 0.74, 2, 13, { soot: 0.38 });
  // chipped wall-top blocks on surviving left bays
  if (!W.lod1) for (const zz of [-6, -4, -2, 0]) {
    addStone(mesh, rnd, { center: [-2.92, WT + 0.09, zz + (hash3(zz, 2, 3) - 0.5) * 0.9], size: [0.52, 0.18, 0.5], color: vary(P.stone[2], rnd, 0.08), rotY: (rnd() - 0.5) * 20 });
  }

  // RIGHT wall (x = +3, faces +X): 2 surviving bays near apse (z -6, -4), 5 broken stubs toward tower
  K('Wall_UnevenBrick_Window_Thin_Round', { x: 3, y: FY, z: -6, rotY: 90 }, WG); win('thin', { x: 3, y: FY, z: -6, rotY: 90 });
  stub(2.94, -4.95, 2.94, -3.05, 1.16, 3, 26, { soot: 0.26 }); // low breach so the apse aether shrine reads from +X
  stub(2.94, -2.95, 2.94, -1.05, 2.15, 4, 21, { soot: 0.25 });
  stub(2.94, -0.94, 2.94, 0.94, 1.42, 3, 22, { soot: 0.32 });
  stub(2.94, 1.05, 2.94, 2.95, 0.9, 2, 23, { soot: 0.42 });
  stub(2.94, 3.05, 2.94, 4.95, 0.62, 2, 24, { soot: 0.46 });
  stub(2.94, 5.05, 2.94, 6.95, 1.12, 3, 25, { soot: 0.5 });
  if (!W.lod1) for (const zz of [-6]) {
    addStone(mesh, rnd, { center: [2.92, WT + 0.09, zz + (hash3(zz, 5, 1) - 0.5) * 0.9], size: [0.52, 0.18, 0.5], color: vary(P.stone[2], rnd, 0.08), rotY: (rnd() - 0.5) * 20 });
  }

  // APSE wall (z = -7, faces -Z): 3 intact bays, wide window over the altar, gable intact + predicted storm damage none (apse survives)
  K('Wall_UnevenBrick_Straight', { x: -2, y: FY, z: -7, rotY: 180 }, WG);
  K('Wall_UnevenBrick_Window_Wide_Round', { x: 0, y: FY, z: -7, rotY: 180 }, WG); win('wide', { x: 0, y: FY, z: -7, rotY: 180 });
  K('Wall_UnevenBrick_Window_Thin_Round', { x: 2, y: FY, z: -7, rotY: 180 }, WG); win('thin', { x: 2, y: FY, z: -7, rotY: 180 }, false);
  // surviving apse gable (noSwap keeps it in LOD1 too); front gable only a broken wedge over the surviving left bay
  K('Roof_Front_Brick6', { x: 0, y: WT, z: -7, rotY: 180 }, { moss: 0.3, grime: 0.24, repaint: 'brick' }, { noSwap: true });
  K('Roof_Front_Brick6', { x: 0, y: WT, z: 7, rotY: 0 }, { moss: 0.25, grime: 0.3, repaint: 'brick' }, {
    noSwap: true,
    filter: (c) => c[0] < -1.02 - 0.42 * Math.sin((c[1] - WT) * 2.1 + 0.6) - 0.3 * Math.max(0, (c[1] - WT) - 1.8),
  });
  // stack of stones under the broken front gable edge
  addStone(mesh, rnd, { center: [-1.08, WT + 0.35, 7.02], size: [0.42, 0.5, 0.5], color: mixc(P.stone[1], P.char, 0.25), rotY: 8 });

  // NAVE FRONT wall (z = +7, faces +Z): left bay intact; centre + right bays cut to low stubs (tower sits beyond)
  K('Wall_UnevenBrick_Straight', { x: -2, y: FY, z: 7, rotY: 0 }, WG);
  stub(-0.95, 6.94, 0.95, 6.94, 1.52, 3, 31, { soot: 0.35 });
  stub(1.05, 6.94, 2.95, 6.94, 0.88, 2, 32, { soot: 0.44 });

  // ── 3. TOWER STUMP at +Z (4 x 4 m, 4 bays high; front z = 11, sides x = ±2, z 7..11) ──────────
  if (!W.lod1) {
    const TW = { moss: 0.26, grime: 0.3, repaint: 'brick' };
    const TWS = { moss: 0.26, grime: 0.36, repaint: 'brick' };
    const tw = (name, x, z, rotY, level, keep = 1, seed = 0, gr = TW) => {
      const y = FY + level * WH;
      let extra = {};
      if (keep < 0.999) {
        const yTop = y + keep * WH;
        extra = { filter: (c) => c[1] < yTop + 0.34 * Math.sin(c[0] * 3.1 + c[2] * 2.7 + seed) + 0.22 * Math.sin(c[0] * 1.3 - c[2] * 1.9 + seed * 2) };
      }
      K(name, { x, y, z, rotY }, gr, extra);
    };
    const twWin = (name, x, z, rotY, level, kind) => {
      const y = FY + level * WH;
      if (kind === 'thin') { K('Window_Thin_Round1', { x, y, z, rotY }); K('WindowShutters_Thin_Round_Closed', { x, y, z, rotY }); }
      else { K('Window_Wide_Round1', { x, y, z, rotY }); K('WindowShutters_Wide_Round_Closed', { x, y, z, rotY }); }
    };
    // FRONT face z = 11 (rotY 0), bays x = -1, +1
    tw('Wall_UnevenBrick_Straight', -1, 11, 0, 0); tw('Wall_UnevenBrick_Straight', 1, 11, 0, 0);
    tw('Wall_UnevenBrick_Window_Thin_Round', -1, 11, 0, 1); twWin(0, -1, 11, 0, 1, 'thin');
    tw('Wall_UnevenBrick_Straight', 1, 11, 0, 1);
    tw('Wall_UnevenBrick_Straight', -1, 11, 0, 2);
    tw('Wall_UnevenBrick_Window_Wide_Round', 1, 11, 0, 2); twWin(0, 1, 11, 0, 2, 'wide');
    tw('Wall_UnevenBrick_Straight', -1, 11, 0, 3);
    tw('Wall_UnevenBrick_Straight', 1, 11, 0, 3, 0.34, 41, TWS); // broken half wall
    // LEFT face x = -2 (rotY -90), bays z = 8, 10
    tw('Wall_UnevenBrick_Window_Thin_Round', -2, 8, -90, 0); twWin(0, -2, 8, -90, 0, 'thin');
    tw('Wall_UnevenBrick_Straight', -2, 10, -90, 0);
    tw('Wall_UnevenBrick_Straight', -2, 8, -90, 1); tw('Wall_UnevenBrick_Straight', -2, 10, -90, 1);
    tw('Wall_UnevenBrick_Straight', -2, 8, -90, 2);
    tw('Wall_UnevenBrick_Straight', -2, 10, -90, 2, 0.5, 42, TWS);
    tw('Wall_UnevenBrick_Straight', -2, 8, -90, 3, 0.72, 43, TWS);
    // RIGHT face x = +2 (rotY 90), bays z = 8, 10 — heavily collapsed (+X / +Z fire side)
    tw('Wall_UnevenBrick_Straight', 2, 8, 90, 0); tw('Wall_UnevenBrick_Straight', 2, 10, 90, 0, 1, 0, TWS);
    tw('Wall_UnevenBrick_Window_Thin_Round', 2, 8, 90, 1); twWin(0, 2, 8, 90, 1, 'thin');
    tw('Wall_UnevenBrick_Straight', 2, 10, 90, 1, 0.54, 44, TWS);
    tw('Wall_UnevenBrick_Straight', 2, 8, 90, 2, 0.44, 45, TWS);
    // INNER rear of tower z = 7 (rotY 180, faces -Z / into the nave) levels 1..3
    tw('Wall_UnevenBrick_Straight', -1, 7, 180, 1); tw('Wall_UnevenBrick_Straight', 1, 7, 180, 1);
    tw('Wall_UnevenBrick_Straight', -1, 7, 180, 2); tw('Wall_UnevenBrick_Straight', 1, 7, 180, 2, 0.46, 46, TWS);
    tw('Wall_UnevenBrick_Straight', -1, 7, 180, 3, 0.7, 47, TWS);
    // exposed broken wall cores / jagged crowns on tower tops
    const cores = [[-0.35, 11.0, FY + 4 * WH], [0.95, 11.0, FY + 3 * WH + 1.08], [-2.0, 9.15, FY + 4 * WH - 0.85], [-2.0, 10.0, FY + 2 * WH + 1.55], [2.0, 8.4, FY + 2 * WH + 1.35], [2.0, 10.0, FY + WH + 1.7], [0.2, 7.0, FY + 3 * WH + 2.1]];
    for (const [cx, cz, cy] of cores) addStone(mesh, rnd, { center: [cx + (rnd() - 0.5) * 0.2, cy + 0.06, cz], size: [0.55, 0.24, 0.5], color: mixc(pick(P.stone, rnd()), P.char, 0.3), rotY: (rnd() - 0.5) * 30, tilt: 8 });
    // stone string courses at the tower level lines (front/left/right) + proud brick/slab patches + damp streaks
    for (const by of [FY + WH + 0.06, FY + 2 * WH + 0.06]) {
      const bc = mixc(P.stone[2], P.step, 0.35);
      addBox(mesh, { center: [0.0, by, 11.1], size: [4.25, 0.17, 0.14], bevel: 0.025, color: mixc(bc, P.char, 0.2) });
      addBox(mesh, { center: [-2.1, by, 9.0], size: [0.14, 0.17, 4.25], bevel: 0.025, color: mixc(bc, P.char, 0.16) });
      addBox(mesh, { center: [2.1, by, 9.0], size: [0.14, 0.17, 4.25], bevel: 0.025, color: mixc(bc, P.char, 0.36) });
    }
    const patches = [
      // [x, y, z, w, h, faceAxis(0=x face? use rotY), tone]
      [-1.45, FY + 1.0, 11.1, 0.62, 0.34, 0, 0], [0.55, FY + 2.15, 11.1, 0.5, 0.3, 0, 1],      [-1.55, FY + 5.0, 11.1, 0.56, 0.3, 0, 1], [-1.5, FY + 10.1, 11.1, 0.52, 0.3, 0, 1],
      [-2.1, FY + 1.35, 8.4, 0.64, 0.34, 90, 0], [-2.1, FY + 2.7, 10.4, 0.55, 0.3, 90, 2], [-2.1, FY + 4.15, 8.3, 0.68, 0.34, 90, 1], 
      [-2.1, FY + 7.15, 8.6, 0.58, 0.3, 90, 2], [-2.1, FY + 10.95, 9.7, 0.5, 0.28, 90, 0],
      [2.1, FY + 0.95, 8.7, 0.6, 0.34, 90, 1], [2.1, FY + 2.05, 10.3, 0.55, 0.3, 90, 0],      [-2.92, FY + 1.15, -5.35, 0.6, 0.32, 0, 0], [2.92, FY + 1.4, -6.4, 0.5, 0.3, 0, 2],
    ];
    for (const [px, py, pz, w, h, fy, tone] of patches) {
      const base = [P.stone[0], P.stone[2], mixc(P.stone[1], P.roofTile, 0.3)][tone];
      const col = mixc(vary(base, rnd, 0.1), P.stoneDark, 0.2);
      if (fy === 0) addBox(mesh, { center: [px, py, pz], size: [w, h, 0.07], bevel: 0.022, color: col });
      else addBox(mesh, { center: [px, py, pz], size: [0.07, h, w], bevel: 0.022, color: col });
    }
    // damp / moss streaks below sills and roof line
    const streaks = [[-0.35, FY + 2.25, 11.09, 0.16, 0.75], [0.85, FY + 3.35, 11.09, 0.14, 0.9], [-1.45, FY + 6.65, 11.09, 0.15, 0.8], [-2.09, FY + 5.55, 8.35, 0.14, 0.9], [2.09, FY + 1.85, 9.4, 0.14, 0.9], [-2.92, FY + 2.5, -5.6, 0.15, 0.95], [2.92, FY + 2.55, -6.1, 0.15, 0.85]];
    for (const [sx, sy, sz, sw, sh] of streaks) {
      const sc = mixc(P.stoneDark, P.moss, 0.28 + rnd() * 0.2);
      const onX = Math.abs(sx) > 2.6 || Math.abs(sx) > 2.05;
      if (onX) addBox(mesh, { center: [sx, sy, sz], size: [0.06, sh, sw], bevel: 0, color: sc });
      else addBox(mesh, { center: [sx, sy, sz], size: [sw, sh, 0.06], bevel: 0, color: sc });
    }
    // corner chips falling from tower fronts
    for (const [cx, cz, cy] of [[-1.9, 11.02, FY + 1.1], [2.02, 9.55, FY + 1.6]]) {
      addStone(mesh, rnd, { center: [cx, cy, cz], size: [0.42, 0.34, 0.34], color: mixc(pick(P.stone, rnd()), P.char, 0.35), rotY: (rnd() - 0.5) * 30, tilt: 10 });
    }
  } else {
    // LOD1 tower: 4 stepped stone blocks (full-height left half, lower right/front)
    const add = (cx, cz, sx, sy, sz, c = P.stone[1]) => addBox(mesh, { center: [cx, FY + sy / 2, cz], size: [sx, sy, sz], bevel: 0, color: ({ axis, s }) => (axis === 1 && s > 0 ? mixc(c, P.stone[2], 0.5) : vary(c, rnd, 0.06)) });
    add(-1.0, 8.25, 2.0, 4 * WH, 2.5, P.stone[1]);                       // tall left/back block (full 4 bays)
    add(-1.0, 10.35, 2.0, 4 * WH - 0.9, 1.3, P.stone[0]);                 // front-left bay slightly lower (broken crown)
    add(1.0, 8.15, 2.0, 2.6 * WH + 0.5, 2.3, P.stone[1]);                 // back-right mid height
    add(1.0, 10.15, 2.0, 2.9 * WH + 1.0, 1.7, P.stone[2]);                // front-right taller stub (3 bays + half)
    add(2.32, 9.0, 0.55, 2 * WH + 0.85, 3.7, P.stone[0]);                  // jagged lower lip on the collapsed +X face
    add(-0.6, 9.75, 1.0, 0.55, 1.0, P.stone[2]);                           // crown block
    // LOD1 roof ridge cap + gable wedge shading (slabs already emitted)
  }
  // tower portal: arched wooden door + frame centred on x = 0 at z = 11 (+Z), one leaf ajar, scorched
  K('DoorFrame_Round_WoodDark', { x: 0, y: FY, z: 11.06, rotY: 0 }, null, { noSwap: true });
  for (let i = 0; i < 6; i += 1) {
    const px = -0.5 + i * 0.2; const broken = i === 2; const h = broken ? 1.45 : 2.24;
    addBox(mesh, { center: [px, FY + h / 2, 11.14], size: [0.195, h, 0.085], bevel: 0.02, color: charred(vary(P.timber, rnd, 0.09)) });
  }
  for (const yy of [0.55, 1.62]) addBox(mesh, { center: [0, FY + yy, 11.2], size: [1.12, 0.1, 0.05], bevel: 0.012, color: mixc(P.iron, P.char, 0.3) });
  for (const sx of [-0.14, 0.14]) addBox(mesh, { center: [sx, FY + 1.05, 11.24], size: [0.08, 0.2, 0.06], bevel: 0.02, color: mixc(P.gold, P.char, 0.3) });
  // stone portal surround blocks + steps
  for (const sx of [-1, 1]) for (let k = 0; k < 3; k += 1) addStone(mesh, rnd, { center: [sx * 0.92, FY + 0.45 + k * 0.82, 11.16], size: [0.42, 0.78, 0.5], color: mixc(P.stone[2], P.char, 0.15 + 0.1 * k), rotY: 0 });
  addBox(mesh, { center: [0, 0.31, 11.42], size: [2.5, 0.16, 0.46], bevel: 0.03, color: P.step });
  addBox(mesh, { center: [0, 0.15, 11.82], size: [2.9, 0.16, 0.46], bevel: 0.03, color: P.stone[1] });

  // timber bell frame on the shattered tower top + cracked bronze bell (left half survives)
  const bellY = FY + 4 * WH; // 12.84
  // surviving jib beam lashed to the tall left wall, cantilevering over the broken right half (open silhouette)
  addBeam(mesh, { from: [-1.78, bellY + 0.08, 9.3], to: [1.02, bellY + 0.52, 9.75], width: 0.22, height: 0.24, bevel: 0.035, color: charred(P.timberDark) });
  addBeam(mesh, { from: [-1.8, bellY + 0.08, 8.35], to: [0.15, bellY + 0.46, 9.55], width: 0.15, height: 0.17, bevel: 0.03, color: charred(P.timber) });
  addBeam(mesh, { from: [-1.82, bellY - 0.75, 9.5], to: [0.35, bellY + 0.42, 9.62], width: 0.12, height: 0.14, bevel: 0.025, color: charred(P.timber) });
  addBox(mesh, { center: [-1.78, bellY + 0.05, 9.0], size: [0.34, 0.5, 1.3], bevel: 0.04, color: charred(P.timberDark) });
  if (!W.lod1) {
    addBeam(mesh, { from: [0.1, bellY + 0.95, 8.2], to: [0.45, bellY + 1.55, 8.55], width: 0.12, height: 0.14, bevel: 0.025, color: charred(P.timber) });
    addBeam(mesh, { from: [-1.6, bellY + 0.15, 10.4], to: [-1.75, bellY + 0.85, 10.6], width: 0.11, height: 0.13, bevel: 0.02, color: charred(P.timber) });
  }
  addLathe(mesh, { x: 0.62, y: bellY - 0.85, z: 9.72, sides: W.lod1 ? 5 : 10, profile: [[0.36, 0], [0.29, 0.09], [0.23, 0.45], [0.16, 0.64], [0.09, 0.7]], colFn: (b, i) => vary(b < 2 ? P.gold : scalec(P.gold, 0.78 + 0.06 * (b % 2)), rnd, 0.08) });
  addBox(mesh, { center: [0.62, bellY + 0.15, 9.72], size: [0.11, 0.34, 0.11], bevel: 0.015, color: P.iron });
  addBlob(mesh, { center: [0.62, bellY - 1.02, 9.72], radii: [0.1, 0.13, 0.1], seg: 5, rings: 3, color: P.ironDark });
  if (!W.lod1) addBeam(mesh, { from: [0.52, bellY + 0.45, 9.72], to: [1.55, bellY - 0.05, 9.78], width: 0.055, height: 0.055, bevel: 0.012, color: P.rope }); // broken bell rope

  // ── 4. ROOF: surviving apse section (filtered kit 6x14) + one sagging roof bay ────────────────
  if (!W.lod1) {
    // jagged broken edge: keeps the apse roof from z=-7.9 up to a ragged line near z~0..2.8
    const cut = (x) => 0.85 - 0.45 * x + 0.75 * Math.sin(x * 2.1 + 0.4) + 0.45 * Math.sin(x * 0.9 - 1.0);
    K('Roof_RoundTiles_6x14', { x: 0, y: WT, z: 0 }, null, { noSwap: true, filter: (c) => c[2] < cut(c[0]) });
  } else {
    // LOD1: two sloped slabs for the apse roof (z -7.9 .. 0.3)
    const rise = 4.6, half = 3.3, ang = Math.atan2(rise, half);
    for (const s of [-1, 1]) {
      const bx = [Math.cos(ang) * s, -Math.sin(ang), 0], by = [Math.sin(ang) * s, Math.cos(ang), 0], bz = [0, 0, 1];
      addBox(mesh, { center: [s * half / 2, WT + rise / 2 + 0.22, -3.85], size: [Math.hypot(half, rise), 0.22, 8.3], bevel: 0, color: P.roofTileDark, basis: [bx, by, bz] });
    }
    addBox(mesh, { center: [0, WT + rise + 0.3, -3.85], size: [0.34, 0.2, 8.36], bevel: 0, color: mixc(P.roofTileDark, P.timberDark, 0.4) });
  }
  // sagging roof bay (z 1.95..4.45): left plane from surviving left wall top to a dropped ridge,
  // right plane steeply caved in across the nave, eave resting on the broken right wall stub
  {
    const zc = 3.2, zLen = 2.5;
    const rl = [-3.40, WT - 0.05], ridge = [-0.25, WT + 1.45], re = [2.90, 0.84];
    const addPlane = (a, b, bulk) => {
      const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
      const deg = Math.atan2(-dy, dx) / Math.PI * 180; // basis row0 = (cos, -sin) descends toward +X
      const RB = eulerBasis([0, 0, deg]);
      const cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2;
      addBox(mesh, { center: [cx, cy, zc], size: [len, bulk ? 0.14 : 0.24, zLen], bevel: bulk ? 0.03 : 0, color: ({ axis, s }) => (axis === 1 && s > 0 ? mixc(P.roofTile, P.roofTileDark, 0.25) : P.roofTileDark), basis: RB });
      const ex = RB[0], ey = RB[1];
      const at = (t, n, zoff = 0) => [cx + ex[0] * t + ey[0] * n, cy + ex[1] * t + ey[1] * n, zc + zoff];
      // tile courses along the slope + mossy edge
      const rows = bulk ? [-0.55, 0.35, 0.95] : [-0.6, 0.0, 0.55];
      for (const [ri, t] of rows.entries()) addBox(mesh, { center: at(t * len * 0.5, 0.1), size: [0.26, 0.055, zLen * (0.94 - 0.05 * ri)], bevel: 0.018, color: vary(P.roofTile, rnd, 0.14), basis: RB });
      // eave lip
      addBox(mesh, { center: at(len * 0.5 - 0.05, 0.02), size: [0.1, 0.17, zLen + 0.1], bevel: 0.025, color: P.timberDark, basis: RB });
      if (!bulk) {
        // exposed rafters under the sagging plane
        for (const zz of [-0.95, -0.3, 0.35, 1.0]) addBeam(mesh, { from: [a[0], a[1] - 0.14, zc + zz], to: [b[0], b[1] - 0.14, zc + zz], width: 0.1, height: 0.14, bevel: 0.02, color: charred(P.timberDark) });
        // small moss patch
        addBlob(mesh, { center: [a[0] * 0.55 + b[0] * 0.45 + 0.12, a[1] * 0.55 + b[1] * 0.45 + 0.14, zc - 0.5], radii: [0.42, 0.07, 0.5], seg: 6, rings: 3, color: vary(P.moss, rnd, 0.1), rot: [0, 0, deg] });
      }
    };
    addPlane(rl, ridge, false);
    addPlane(ridge, re, false);
    if (!W.lod1) {
      // ridge cap beam along Z at the dropped ridge
      addBeam(mesh, { from: [-0.25, WT + 1.55, zc - zLen / 2 - 0.06], to: [-0.25, WT + 1.55, zc + zLen / 2 + 0.02], width: 0.2, height: 0.18, bevel: 0.03, color: charred(P.timberDark) });
      // broken support post under the sagged eave
      addBox(mesh, { center: [2.86, 0.42, 4.15], size: [0.17, 0.84, 0.17], bevel: 0.025, color: charred(P.timber), basis: eulerBasis([0, 0, 7]) });
    }
  }
  // exposed roof skeleton over the collapsed bay: snapped ridge stub + 3 left rafters + fallen rafters
  if (!W.lod1) {
    addBeam(mesh, { from: [0, WT + 4.35, -6.2], to: [0.1, WT + 3.0, -1.15], width: 0.16, height: 0.2, bevel: 0.03, color: charred(P.timberDark) }); // snapped ridge beam hanging from apse gable
    for (const [zz, len] of [[-0.9, 1], [0.35, 0.75], [1.55, 0.5]]) {
      addBeam(mesh, { from: [-2.95, WT + 0.06, zz], to: [-2.95 + 2.4 * len, WT + 0.06 + 2.0 * len, zz + 0.1], width: 0.12, height: 0.15, bevel: 0.02, color: charred(P.timber) });
    }
    addBeam(mesh, { from: [2.86, 0.95, 1.05], to: [0.25, WT + 1.25, 1.72], width: 0.13, height: 0.16, bevel: 0.02, color: charred(P.timberDark) });
    addBeam(mesh, { from: [-1.6, 0.18, 1.4], to: [1.35, 0.34, 0.15], width: 0.14, height: 0.15, bevel: 0.02, color: charred(P.timberGrey) });
    addBeam(mesh, { from: [1.1, 0.2, 4.9], to: [3.0, 0.42, 5.85], width: 0.13, height: 0.14, bevel: 0.02, color: charred(P.timber) });
  }

  // ── 5. BUTTRESSES (brick piers against surviving walls + tower corners) ────────────────────────
  const buttress = (px, pz, ox, oz, h, soot = 0.2) => {
    const s0 = mesh.count;
    const n = W.lod1 ? 2 : 3;
    for (let c = 0; c < n; c += 1) {
      const k = c / n; const off = 0.3 - k * 0.08;
      addStone(mesh, rnd, { center: [px + ox * off, (h / n) * (c + 0.5), pz + oz * off], size: [0.64 - k * 0.1, (h / n) * 0.95, 0.56 - k * 0.08], color: mixc(P.stone[(c + 1) % 4], P.char, soot), rotY: Math.atan2(-oz, ox) / (Math.PI / 180) + 90, tilt: 4 });
    }
    if (!W.lod1) addStone(mesh, rnd, { center: [px + ox * 0.2, h + 0.12, pz + oz * 0.2], size: [0.52, 0.24, 0.42], color: mixc(P.stone[2], P.char, soot * 0.8), rotY: Math.atan2(-oz, ox) / (Math.PI / 180) + 90, tilt: 8 });
    gradeKit(mesh, s0, { moss: 0.26, grime: 0.3, repaint: 'brick' });
  };
  buttress(-3.36, -5.95, -1, 0, 2.65, 0.14);
  buttress(-3.36, 0.35, -1, 0, 1.55, 0.3);
  buttress(3.36, -6.35, 1, 0, 2.55, 0.22);
  buttress(3.36, -1.6, 1, 0, 1.75, 0.42);
  // tower corner piers
  buttress(-2.28, 10.9, -1, 0.6, 3.3, 0.2);
  buttress(2.28, 7.35, 1, -0.4, 2.35, 0.34);
  buttress(2.28, 10.9, 1, 0.6, 2.1, 0.42);
  // apse corner pilasters
  buttress(-3.34, -6.65, -1, -0.6, 2.3, 0.16);
  buttress(3.34, -6.65, 1, -0.6, 2.3, 0.24);

  // ── 6. APSE SANCTUARY: rune stones + aether crystals + offering jars ───────────────────────────
  const daisY = 0.68;
  addRuneStone(mesh, rnd, { x: 0.02, z: -5.15, h: 1.95, w: 0.7, rotY: 4, y: daisY, lean: 3 });
  addRuneStone(mesh, rnd, { x: -1.38, z: -5.45, h: 1.36, w: 0.54, rotY: -12, y: daisY, lean: -6, color: mixc(P.stone[1], P.stone[3], 0.4) });
  addRuneStone(mesh, rnd, { x: 1.38, z: -5.45, h: 1.3, w: 0.52, rotY: 14, y: daisY, lean: 7, color: mixc(P.stone[2], P.stone[3], 0.5) });
  const AETHER_HI = [scalec(P.aether, 0.4), P.aether, P.rune, hex('#d8f6ff')];
  addCrystal(mesh, { at: [0.7, daisY + 0.18, -5.6], dir: [0.12, 1, 0.06], len: 2.4, r: 0.35, sides: 6, colors: AETHER_HI });
  addCrystal(mesh, { at: [1.16, daisY + 0.1, -5.45], dir: [0.42, 1, 0.16], len: 1.25, r: 0.21, sides: 5, colors: AETHER_HI });
  addCrystal(mesh, { at: [0.18, daisY + 0.1, -5.55], dir: [-0.4, 1, 0.2], len: 1.05, r: 0.18, sides: 5, colors: AETHER });
  addCrystal(mesh, { at: [0.32, daisY + 0.05, -4.62], dir: [0.3, 1, 0.35], len: 0.55, r: 0.12, sides: 5, colors: AETHER });
  // offering jars (clay lathe) on the dais + bench
  for (const [jx, jz, jh] of [[1.72, -4.45, 0.46], [1.98, -4.22, 0.34], [-1.72, -5.35, 0.32]]) {
    addLathe(mesh, { x: jx, y: 0.66, z: jz, sides: W.lod1 ? 5 : 8, profile: [[0.12, 0], [0.2, jh * 0.35], [0.18, jh * 0.7], [0.11, jh]], colFn: (b) => vary(b % 2 ? P.clay : P.clayDark, rnd, 0.08) });
  }
  // ivy / moss grew on the apse wall corners (custom moss clumps; kit vines read as pale splotches in vcol)
  if (!W.lod1) {
    for (const [mx, my, mz, mr] of [[2.96, 2.2, -5.9, 0.3], [2.94, 1.5, -6.4, 0.24], [-2.95, 2.55, -6.3, 0.26], [-2.95, 1.75, -5.4, 0.22], [-1.5, 2.7, -7.08, 0.24]]) {
      addBlob(mesh, { center: [mx, my, mz], radii: [0.1 + mr * 0.2, mr * 1.5, mr], seg: 6, rings: 3, color: vary(mx > 0 ? P.moss : P.mossLight, rnd, 0.1), colorFn: (pp, n) => scalec(mixc(P.moss, P.stoneMoss, 0.35 - 0.2 * clamp01(n[1])), 0.76 + 0.34 * clamp01(n[1] * 0.5 + 0.5)) });
    }
  }

  // ── 7. RUBBLE, SCORCHED TIMBERS, MOSS, CLUTTER, LANTERN ───────────────────────────────────────
  addRubble(mesh, rnd, { cx: 1.7, cz: 2.2, rx: 2.2, rz: 3.0, count: 15, big: 0.42, small: 0.14, darken: 0.2, soot: 0.5, tiles: 30, planks: 7 });
  addRubble(mesh, rnd, { cx: 2.5, cz: 9.2, rx: 1.8, rz: 1.5, count: 8, big: 0.36, small: 0.12, darken: 0.1, soot: 0.45, tiles: 0 });
  addRubble(mesh, rnd, { cx: -3.1, cz: 3.4, rx: 1.0, rz: 2.3, count: 7, big: 0.32, small: 0.11, darken: 0.12, soot: 0.4, tiles: 0 });
  addRubble(mesh, rnd, { cx: 2.9, cz: 6.4, rx: 0.9, rz: 1.1, count: 5, big: 0.3, small: 0.1, darken: 0.1, soot: 0.42, tiles: 0 });
  if (!W.lod1) {
    // moss cushions on broken wall tops, apse roof and tower ledge
    for (const [mx, my, mz, mr] of [[-2.94, WT - 0.05, -3.0, 0.42], [-2.94, WT - 0.05, 1.4, 0.34], [2.94, WT - 0.05, -5.0, 0.36], [-0.35, WT + 1.72, -4.9, 0.4], [0.4, WT + 1.8, -6.4, 0.34], [-2.06, WT + 0.9, -2.4, 0.3], [1.66, 0.2, 5.7, 0.44], [-3.35, 1.36, 3.0, 0.3]]) {
      addBlob(mesh, { center: [mx, my + 0.08, mz], radii: [mr, 0.13, mr * 0.82], seg: 6, rings: 3, color: vary(mr > 0.36 ? P.moss : P.mossLight, rnd, 0.1), colorFn: (p, n) => scalec(mixc(P.moss, P.stoneMoss, 0.3 - 0.18 * clamp01(n[1])), 0.74 + 0.36 * clamp01(n[1] * 0.5 + 0.5)) });
    }
  }
  // lantern post + village clutter (sheltered by the surviving left wall / tower base)
  addLanternPost(mesh, rnd, -4.85, 9.9, { h: 3.05, rotY: 6, cloth: P.clothRed });
  addCrate(mesh, rnd, 4.85, 0, 6.35, { w: 0.74, h: 0.7, d: 0.7, rotY: 14, col: charred(P.plankPale) });
  addCrate(mesh, rnd, 4.72, 0, 7.22, { w: 0.52, h: 0.5, d: 0.52, rotY: -18 });
  addBarrel(mesh, rnd, 4.95, 5.35, { r: 0.29, h: 0.74, col: charred(P.timber) });
  addSack(mesh, rnd, 4.55, 4.35, { s: 0.95, rotY: 24 });
  addSack(mesh, rnd, 4.92, 3.95, { s: 0.78, rotY: -30 });
  addCrate(mesh, rnd, -4.35, 0, 4.5, { w: 0.66, h: 0.62, d: 0.66, rotY: 22 });
  addBarrel(mesh, rnd, -4.5, 3.55, { r: 0.27, h: 0.7 });
  addSack(mesh, rnd, -4.25, 2.85, { s: 0.85, rotY: 10 });
  addCrate(mesh, rnd, 2.75, 0, 10.85, { w: 0.7, h: 0.64, d: 0.68, rotY: -12, col: charred(P.plankPale) });
  addBarrel(mesh, rnd, 3.35, 10.15, { r: 0.28, h: 0.72, col: charred(P.timber) });
  // fallen rubble stones / bricks around the stubs (extra soot-dark blocks)
  if (!W.lod1) for (const [bx, bz, s] of [[3.45, 1.7, 0.34], [3.6, 3.6, 0.28], [-3.55, 4.9, 0.3], [1.2, 11.5, 0.3], [-1.35, 11.45, 0.26]]) {
    addStone(mesh, rnd, { center: [bx, 0.14 + s * 0.2, bz], size: [s, s * 0.62, s * 0.8], color: mixc(pick(P.stone, rnd()), P.char, 0.3), rotY: rnd() * 80, tilt: 14 });
  }
  // ground moss/vine spread at wall feet
  if (!W.lod1) for (const [mx, mz, mr] of [[-3.8, -5.5, 0.7], [-3.65, -1.2, 0.6], [3.75, -6.3, 0.62], [-2.4, -7.5, 0.55], [2.2, -7.55, 0.5]]) {
    addBlob(mesh, { center: [mx, 0.07, mz], radii: [mr, 0.1, mr * 0.75], seg: 6, rings: 3, color: vary(P.moss, rnd, 0.1) });
  }

  return { mesh, colliders: CHURCH_COLS };
}

async function main() {
  const d = dirs('ruined_church');
  const st = await emitVariant({ ...d, assetId: 'ruined_church', suffix: 'ruined_church_ruined', rootName: 'RuinedChurch', buildFn: buildChurch, budget: 30000, lod1Distance: 110, generator: 'aether f1-world-a build_church' });
  writeMeta('ruined_church', {
    asset_id: 'ruined_church', name: 'Ruined church (dwarf village parish ruin)', kind: 'landmark',
    source_pack: 'Medieval Village MegaKit (Quaternius, CC0) + custom bevelled geometry',
    units: 'metres, +Y up, +Z = door / apse axis (tower portal +Z, altar apse -Z)',
    pivot: 'ground centre of the 6 x 14 m nave footprint',
    door_direction: '+Z', apse_direction: '-Z',
    footprint: { ...foot(st), nave: { width: 6.0, depth: 14.0, wall_height: 3.12, grid_m: 2.0 }, tower: { width: 4.0, depth: 4.0, bays: 4, z_range: [7.0, 11.0] } },
    region_tag: REGION, region_note: 'DWARF_VILLAGE site tag; place in the SUNLIT_WILDS ring (game_config.json world.biome_rings[0], 45-250 m).',
    material: 'one shared white PBR vertex-colour material (roughness 0.82, metallic 0)',
    door_clearance: { x_min: -0.75, x_max: 0.75, z: 11.0, height: 2.3, note: 'arched tower portal on the +Z face (centre x = 0)' },
    states: { ruined: st }, budget_tris_lod0: 30000,
    ruin_story: {
      survival: 'apse (-Z) and the left (west) nave wall with 4 bays survive; apse roof section survives with a ragged broken edge; 3 aether rune stones + crystal cluster remain lit on the apse dais',
      collapse: 'fire started at the front-right tower corner and spread into the right/east nave bays; tower top and right wall cut to jagged stubs; one roof bay (z 1.95..4.45) sags into the nave, its collapsed eave resting on the broken right wall stub; 30 tiles + charred rafters scattered across the floor',
      function: 'landmark / navigation silhouette for the dwarf village: 14 m broken tower stump, surviving apse roof, bell still hanging in the broken timber bell frame',
    },
    notes: 'Landmark ruin of the dwarf village. Use kit walls on the 2 m grid, filtered roofs/tower for authored damage, addStoneRun stubs, rubble field with 30 tiles, scorch gradient, aether rune stones + crystals in the apse, buttresses, lantern post + clutter.',
  }, d.godotDir, d.l1Dir);
  console.log(`ruined_church      LOD0 ${st.triangles_lod0} / LOD1 ${st.triangles_lod1}  h=${st.height}  bounds x[${st.bounds_min[0]},${st.bounds_max[0]}] y[${st.bounds_min[1]},${st.bounds_max[1]}] z[${st.bounds_min[2]},${st.bounds_max[2]}]  cols=${st.colliders.length}`);
}
main().catch((e) => { console.error(e); process.exit(1); });
