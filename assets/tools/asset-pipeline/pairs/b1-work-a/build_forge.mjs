#!/usr/bin/env node
// build_forge.mjs — Pair B (Work) Wave 1: FORGE (6 x 4 m brick smithy + external stone forge-chimney stack
// with glowing furnace hearth, anvil on log, quench trough, workbench, hanging anvil sign).
// Four swap-in-place states (under_construction, intact, damaged, destroyed) + authored far LOD.
//
//   Usage (from anywhere):  node assets/tools/asset-pipeline/pairs/b1-work-a/build_forge.mjs [--no-lod]
//
// ── WHERE TO EDIT (Qwen: looks live here) ────────────────────────────────────────────────────
//   * PALETTE block `P` ............ colours (sRGB hex → linear)
//   * kitTint options .............. per-state roof grade, window glow (`glass`), scorch
//   * shape builders ............... buildForgeStack, buildFurnaceMouth, buildRoofTrim, buildAnvilSign,
//                                    addQuenchTrough, addWindowBars, buildClutter
//   * state composition ............ buildUnderConstruction, buildIntact, buildDamaged, buildDestroyed
// ── DO NOT EDIT (DeepSeek math) ─────────────────────────────────────────────────────────────
//   LAYOUT numbers (footprint/pivot/metadata), collider arrays, emitAsset call, LOD pass, gltfpack.
import {
  PAL, L, LOD, isLod1, ColourMesh, hex, mixc, scalec, clampc, clamp01, smooth, pick, vary,
  hash3, rng, eulerBasis, DEG, vadd, vsub, vmul, vlen, vnorm, vlerp, addBox, addBeam, addBlob, addSpike,
  addCrystal, addTube, addKit, kitTris, addProp, kitTint, scorchAt, charTint, addLathe, addDiamond, addStone,
  addRubblePile, addBarrel, addGlassPane, addCrystalCluster, addAnvil, addAnvilLog, addRailTrack, addMineCart,
  addPipe, addVat, addPlinth, addPostsAndBeams, emitAsset,
} from './lib_pair.mjs';

const ASSET_ID = 'forge';
const NO_LOD = process.argv.includes('--no-lod');

// ── LAYOUT (metres; pivot on the ground at footprint centre; door faces +Z) ──────────────────
const LAYOUT = {
  halfW: 3.0, halfD: 2.0, floorY: 0.30, storey: 3.12,
  get wallTop() { return this.floorY + this.storey; },        // 3.42
  roofRise: 4.89, roofDrop: 0.78, roofHalfSpan: 4.12,         // MegaKit Roof_RoundTiles_6x4 extents
  roofZOff: -2.355,                                           // kit roof is modelled z -0.14..4.85
  get ridgeTop() { return this.wallTop + this.roofRise; },    // 8.31
  stackX: -3.84, stackZ: -0.10, stackTop: 10.15,              // external forge chimney
  doorX: 0.0,
};
const { halfW, halfD, floorY, wallTop, ridgeTop, roofZOff, stackX, stackZ } = LAYOUT;
const roofY = (x) => ridgeTop - ((ridgeTop - (wallTop - LAYOUT.roofDrop)) / LAYOUT.roofHalfSpan) * Math.abs(x);

// ── STYLE / PALETTE (sRGB hex → linear) ──────────────────────────────────────────────────────
const P = {
  ...PAL,
  roofTile: hex('#6b4a3a'), roofTileDark: hex('#3e2a22'),
  brick: hex('#7a4a32'), brickDark: hex('#502e1e'), brickLight: hex('#8e5a3c'),
  windowGlow: hex('#f2a23c'), forgeGlow: hex('#ffb347'), forgeCore: hex('#ffe08a'),
  coal: hex('#1b191c'), coalMid: hex('#2c292d'),
};

// ── helpers ──────────────────────────────────────────────────────────────────────────────────
const at = (p, n) => (p[0] === n[0] && p[1] === n[1] && p[2] === n[2]);
/** Add a MegaKit part; --no-lod skips nothing; heavy parts get LOD1 stand-ins inside the builders. */
const K = (mesh, name, place, tint, extra = {}) => addKit(mesh, name, place, { colorFn: tint, ...extra });
/** Author a kit part through a custom vertex transform (e.g. hanging door). */
function addKitCustom(mesh, name, fn, colorFn) {
  for (const t of kitTris(name)) {
    const [a, b, c] = t.p.map(fn);
    mesh.tri(a, b, c, colorFn(t.c, t.mat, vmul(vadd(vadd(a, b), c), 1 / 3)));
  }
}
void at;

// ── forge chimney stack (custom masonry, bevelled courses with corner quoins) ────────────────
function buildForgeStack(mesh, rnd, { top = LAYOUT.stackTop, brokenAt = null, scorch = 0, cap = true, ragged = false } = {}) {
  const H = brokenAt ?? top;
  const baseHalf = 0.80, topHalf = 0.56;
  const halfAt = (y) => baseHalf + (topHalf - baseHalf) * clamp01(y / LAYOUT.stackTop);
  const broken = !!brokenAt;
  const rag = broken && ragged;
  // dark mortar core keeps the stack watertight behind the masonry; when broken the core stops just
  // below the rim so the flue reads hollow / recessed instead of a flat capped block
  const coreH = rag ? H - 0.2 : H;
  addBox(mesh, { center: [stackX, coreH / 2, stackZ], size: [1.20, coreH, 1.20], bevel: 0, color: rag ? mixc(scalec(P.mortar, 0.82), P.soot, 0.45) : scalec(P.mortar, 0.82) });
  if (isLod1()) {
    if (rag) {
      // soot gradient dark at base / mouth → charred mid-tone at the ragged top + broken crown blocks
      const cLo = mixc(mixc(P.brickDark, P.soot, 0.68), P.charMid, 0.16);
      const cHi = mixc(mixc(P.brickDark, hex('#5c4034'), 0.32), P.soot, 0.52);
      addBox(mesh, { center: [stackX, H * 0.55 / 2, stackZ], size: [baseHalf * 2, H * 0.55, baseHalf * 2 + 0.1], bevel: 0, color: cLo });
      addBox(mesh, { center: [stackX, H * 0.55 + (H * 0.45) / 2, stackZ], size: [topHalf * 2, H * 0.45, topHalf * 2], bevel: 0, color: cHi });
      addBox(mesh, { center: [stackX - 0.28, H + 0.16, stackZ - 0.25], size: [0.46, 0.34, 0.4], bevel: 0, color: mixc(P.brickDark, P.soot, 0.5) });
      addBox(mesh, { center: [stackX + 0.22, H + 0.1, stackZ + 0.24], size: [0.38, 0.22, 0.36], bevel: 0, color: mixc(P.brickDark, P.brick, 0.3) });
    } else {
      addBox(mesh, { center: [stackX, H * 0.55 / 2, stackZ], size: [baseHalf * 2, H * 0.55, baseHalf * 2 + 0.1], bevel: 0, color: mixc(P.stone[1], P.brick, 0.35) });
      addBox(mesh, { center: [stackX, H * 0.55 + (H * 0.45) / 2, stackZ], size: [topHalf * 2, H * 0.45, topHalf * 2], bevel: 0, color: mixc(P.stone[2], P.brick, 0.35) });
    }
  } else {
    const courseH = 0.84; const n = Math.max(1, Math.round(H / courseH));
    // jittered course heights so the stack reads as laid masonry, not a striped cylinder
    const hs = []; let acc = 0;
    for (let i = 0; i < n; i += 1) { const h = (H / n) * (0.88 + 0.24 * hash3(i * 5.1, 2.2, 3.3)); hs.push(h); acc += h; }
    for (let i = 0; i < n; i += 1) hs[i] *= H / acc;
    let y0 = 0;
    for (let i = 0; i < n; i += 1) {
      const y1 = y0 + hs[i], yc = (y0 + y1) / 2, hh = y1 - y0; y0 = y1;
      const half = halfAt(yc);
      let soot; let heat;
      if (rag) {
        // destroyed stump: soot heaviest at the base / furnace-mouth side, easing toward the broken rim;
        // last course blackened at the fracture edge
        const tb = clamp01(yc / H);
        soot = scorch * (0.42 + 0.52 * smooth(0.62, 0.0, tb) + 0.18 * smooth(0.68, 1.0, tb));
        heat = clamp01(1 - yc / 2.4) * 0.12;
      } else {
        const t = clamp01(yc / top);
        soot = scorch * (0.25 + 0.75 * smooth(0.35, 1.0, t)) + (brokenAt ? 0.35 * smooth(0.6, 1, t) : 0);
        heat = clamp01(1 - yc / 2.8) * 0.4;
      }
      const courseTone = rag
        ? mixc(mixc(P.brickDark, hex('#674539'), 0.28 + 0.3 * hash3(i * 3.7, 1.1, 2.2)), P.stone[4], 0.16)
        : mixc(P.brickDark, P.brick, 0.42 + 0.16 * hash3(i * 3.7, 1.1, 2.2));
      const base = mixc(mixc(vary(courseTone, rnd, rag ? 0.05 : 0.04), P.soot, clamp01(soot) * (rag ? 0.86 : 0.85)), hex('#5e3420'), heat);
      if (rag) {
        // authored masonry bond: 2 blocks (split on X) on even courses, 3 blocks (split on Z) on odd
        // courses, each with its own tone + recessed mortar band between courses
        const blocks = i % 2 === 0 ? [[-0.25, 0.48], [0.25, 0.48]] : [[-0.32, 0.34], [0, 0.48], [0.32, 0.34]];
        for (const [fx, fw] of blocks) {
          const bc = mixc(vary(base, rnd, 0.08), P.char, 0.05 + 0.13 * rnd());
          const span = half * 2;
          const jit = (rnd() - 0.5) * 0.05;
          const size = i % 2 === 0
            ? [span * fw - 0.028, hh * 0.91, span * (0.97 + rnd() * 0.04)]
            : [span * (0.97 + rnd() * 0.04), hh * 0.91, span * fw - 0.028];
          const cx = stackX + (i % 2 === 0 ? fx * span : jit);
          const cz = stackZ + (i % 2 === 0 ? jit : fx * span);
          addBox(mesh, { center: [cx, yc, cz], size, bevel: 0.036, color: bc, edgeColor: clampc(scalec(bc, 1.1)) });
        }
        // recessed mortar band at each course joint (tone varies course to course)
        if (i < n - 1) {
          const mt = mixc(mixc(P.mortar, P.ash, 0.15 + 0.5 * hash3(i * 7.1, 2.3, 1.9)), P.soot, 0.25 + 0.35 * hash3(i * 2.7, 5.1, 3.3));
          addBox(mesh, { center: [stackX, y1 - 0.01, stackZ], size: [half * 2 - 0.035, 0.05 + 0.025 * hash3(i, 4.2, 1.1), half * 2 - 0.035], bevel: 0.008, color: mt });
        }
        // corner quoin, soot-graded to sit close in value to the courses (no candy stripe)
        const sx = i % 2 ? 1 : -1, sz = i % 4 < 2 ? 1 : -1;
        const qc = mixc(mixc(vary(mixc(P.stone[4], P.brickDark, 0.75), rnd, 0.05), P.soot, clamp01(soot) * 0.82), hex('#5e3420'), heat * 0.6);
        addBox(mesh, { center: [stackX + sx * (half - 0.11), yc, stackZ + sz * (half - 0.11)], size: [0.3, hh * 0.86, 0.3], bevel: 0.03, color: qc, edgeColor: clampc(scalec(qc, 1.08)) });
      } else {
        addBox(mesh, { center: [stackX + (rnd() - 0.5) * 0.02, yc, stackZ + (rnd() - 0.5) * 0.02], size: [half * 2 * (0.98 + rnd() * 0.03), hh * 0.93, half * 2 * (0.98 + rnd() * 0.03)], bevel: 0.038, color: base, edgeColor: clampc(scalec(base, 1.06)) });
        // corner quoins (alternating corners) close in value to the courses — no candy stripe
        const sx = i % 2 ? 1 : -1, sz = i % 4 < 2 ? 1 : -1;
        const qc = mixc(mixc(vary(mixc(P.stone[4], P.brick, 0.6), rnd, 0.04), P.soot, clamp01(soot) * 0.8), hex('#5e3420'), heat * 0.7);
        addBox(mesh, { center: [stackX + sx * (half - 0.11), yc, stackZ + sz * (half - 0.11)], size: [0.30, hh * 0.9, 0.30], bevel: 0.03, color: qc, edgeColor: clampc(scalec(qc, 1.05)) });
        if (i === n - 1 && brokenAt) {
          for (let k = 0; k < 4; k += 1) addStone(mesh, rnd, { center: [stackX + (rnd() - 0.5) * half, H + 0.05 + rnd() * 0.12, stackZ + (rnd() - 0.5) * half], size: [0.34 + rnd() * 0.2, 0.18, 0.3 + rnd() * 0.16], rotY: rnd() * 80, tiltX: (rnd() - 0.5) * 18, darken: 0.55 + rnd() * 0.4, palette: P });
        }
      }
    }
  }
  if (rag) {
    // jagged broken top course: ragged ring of half-chars / half-brick fragments around the open flue
    // (no flat cap). Two rim positions are missing, leaving notched gaps; a couple of bricks tumble in.
    const half = halfAt(H);
    const rim = [[-1, -1, 0.42], [0, -1, 0.18], [1, -1, 0.34], [-1, 0, 0.22], [1, 0, 0.28], [-1, 1, 0.38], [0, 1, 0.12], [1, 1, 0.26]];
    if (!isLod1()) for (let k = 0; k < rim.length; k += 1) {
      const [sx, sz, hh] = rim[k];
      if (k === 1 || k === 4) continue;
      const bw = 0.4 + rnd() * 0.14, bh = hh + 0.1 + rnd() * 0.1;
      const bc = mixc(mixc(P.brickDark, P.charMid, 0.25 + 0.35 * rnd()), P.soot, 0.42 + 0.32 * rnd());
      addBox(mesh, { center: [stackX + sx * (half - 0.21) + (rnd() - 0.5) * 0.07, H + bh / 2 - 0.04, stackZ + sz * (half - 0.21) + (rnd() - 0.5) * 0.07], size: [bw, bh, bw * (0.8 + rnd() * 0.15)], bevel: 0.03, color: bc, edgeColor: clampc(scalec(bc, 1.12)), basis: eulerBasis([(rnd() - 0.5) * 18, (rnd() - 0.5) * 16, (rnd() - 0.5) * 20]) });
    }
    // charred flue floor just below the rim + loose tumbling bricks / soot smears
    addBox(mesh, { center: [stackX, H - 0.19, stackZ], size: [half * 1.15, 0.04, half * 1.15], bevel: 0, color: mixc(P.soot, P.char, 0.25) });
    for (let k = 0; k < 3; k += 1) addBox(mesh, { center: [stackX + (rnd() - 0.5) * 1.15, H + 0.05 + rnd() * 0.08, stackZ + (rnd() - 0.5) * 0.8], size: [0.26 + rnd() * 0.12, 0.11, 0.18 + rnd() * 0.08], bevel: 0.02, color: mixc(P.brickDark, P.soot, 0.5 + 0.2 * rnd()), basis: eulerBasis([(rnd() - 0.5) * 44, rnd() * 180, (rnd() - 0.5) * 34]) });
    return;
  }
  addBox(mesh, { center: [stackX, H + (brokenAt ? 0.02 : 0.01), stackZ], size: [0.66, 0.06, 0.66], bevel: 0, color: P.soot });
  if (brokenAt) return;
  // corbelled crown + two clay smoke pots (soot-graded)
  addBox(mesh, { center: [stackX, H + 0.09, stackZ], size: [1.36, 0.18, 1.36], bevel: 0.04, color: mixc(vary(P.stone[1], rnd, 0.06), P.soot, 0.35 + scorch * 0.5), edgeColor: scalec(P.stone[3], 1.12) });
  addBox(mesh, { center: [stackX, H + 0.23, stackZ], size: [1.12, 0.12, 1.12], bevel: 0.03, color: mixc(vary(P.stone[2], rnd, 0.06), P.soot, 0.3 + scorch * 0.45) });
  if (cap && !isLod1()) {
    for (const [ox, oz, h, rr] of [[-0.24, 0.16, 0.62, 0.2], [0.24, -0.14, 0.5, 0.18]]) {
      const cc = mixc(P.clay, P.soot, 0.3 + rnd() * 0.25);
      addLathe(mesh, { x: stackX + ox, y: H + 0.28, z: stackZ + oz, sides: 10, profile: [[rr, 0], [rr * 1.12, 0.06], [rr * 0.84, h * 0.45], [rr * 0.98, h], [rr * 0.8, h], [rr * 0.7, h * 0.5]], colFn: (b, i) => (b < 0 ? P.soot : b === 1 ? scalec(cc, 1.12) : b === 2 ? scalec(cc, 0.92) : b === 3 ? mixc(cc, P.soot, 0.55) : b >= 4 ? P.soot : cc) });
    }
  }
  // iron reinforcement bands around the shaft
  if (!isLod1()) for (const by of [3.0, 6.2]) {
    const half = halfAt(by) + 0.03;
    addBox(mesh, { center: [stackX, by, stackZ], size: [half * 2 + 0.04, 0.09, half * 2 + 0.04], bevel: 0.02, color: P.iron, edgeColor: P.ironLight });
  }
}

/** Furnace mouth at the front of the stack: stone surround, lintel, glowing ember recess, iron grate. */
function buildFurnaceMouth(mesh, rnd, { ember = true, rubble = false } = {}) {
  const fx = stackX, fz = stackZ + 0.78; // stack front face ≈ z 0.70
  if (rubble) { return; }
  // hearth block + side piers
  addBox(mesh, { center: [fx, 0.20, fz + 0.20], size: [1.62, 0.40, 0.86], bevel: 0.04, color: vary(P.stoneDark, rnd, 0.06), edgeColor: mixc(P.stone[2], P.ember, 0.3) });
  for (const sx of [-1, 1]) addBox(mesh, { center: [fx + sx * 0.58, 1.05, fz + 0.16], size: [0.34, 1.34, 0.72], bevel: 0.035, color: mixc(vary(P.brick, rnd, 0.08), P.soot, 0.2), edgeColor: scalec(P.brickLight, 0.95) });
  // lintel + arch voussoirs
  addBox(mesh, { center: [fx, 1.86, fz + 0.20], size: [1.82, 0.30, 0.88], bevel: 0.045, color: mixc(vary(P.stone[1], rnd, 0.06), P.soot, 0.25), edgeColor: scalec(P.stone[3], 1.12) });
  if (!isLod1()) for (let i = -2; i <= 2; i += 1) {
    const a = (i / 3) * 0.62; const c = mixc(vary(i % 2 ? P.stone[2] : P.brick, rnd, 0.07), P.soot, 0.2);
    addBox(mesh, { center: [fx + Math.sin(a) * 0.52, 2.10 + Math.cos(a) * 0.12, fz + 0.42], size: [0.26, 0.2, 0.34], bevel: 0.03, color: c, edgeColor: scalec(c, 1.15), basis: eulerBasis([0, 0, -a / DEG]) });
  }
  // recess back + glowing embers
  const zBack = fz + 0.02, zFront = fz + 0.56, y0b = 0.44, y1b = 1.66, x0b = fx - 0.40, x1b = fx + 0.40;
  addBox(mesh, { center: [fx, 1.05, zBack + 0.04], size: [0.80, 1.24, 0.04], bevel: 0, color: P.soot });
  if (ember) {
    const yb = y0b + 0.02, yt = y1b - 0.06;
    const cBot = mixc(P.forgeCore, P.forgeGlow, 0.4), cMid = P.ember, cTop = P.emberDeep;
    mesh.tri([x0b, yb, zFront], [x1b, yb, zFront], [x1b, yt, zFront], [cBot, cBot, cTop]);
    mesh.tri([x0b, yb, zFront], [x1b, yt, zFront], [x0b, yt, zFront], [cBot, cTop, cTop]);
    // hot core blob + coal lumps in the fire bed
    addBlob(mesh, { center: [fx, 0.56, zFront + 0.04], radii: [0.34, 0.17, 0.16], seg: 8, rings: 4, color: P.forgeCore, colorFn: (p, n) => mixc(P.forgeCore, cMid, clamp01(0.5 - n[1] * 0.6)) });
    for (let i = 0; i < 6; i += 1) addBlob(mesh, { center: [fx - 0.32 + rnd() * 0.64, 0.50 + rnd() * 0.08, zFront + 0.02 + rnd() * 0.1], radii: [0.07 + rnd() * 0.04, 0.05, 0.07], seg: 6, rings: 3, color: mixc(P.coal, P.emberDeep, rnd() < 0.4 ? 0.55 : 0.1) });
    // glowing jamb strips on the pier inner faces (emissive-shaped recess, vcol)
    for (const sx of [-1, 1]) {
      const jx = fx + sx * 0.41;
      mesh.tri([jx, 0.5, fz + 0.2], [jx, 1.6, fz + 0.2], [jx, 1.6, fz + 0.55], mixc(cMid, cTop, 0.4));
      mesh.tri([jx, 0.5, fz + 0.2], [jx, 1.6, fz + 0.55], [jx, 0.5, fz + 0.55], cMid);
    }
    // warm light spill on the ground in front of the mouth
    const s1 = mixc(P.ember, P.soot, 0.55), s2 = mixc(P.emberDeep, P.soot, 0.82);
    mesh.tri([fx - 0.75, 0.02, fz + 0.75], [fx + 0.75, 0.02, fz + 0.75], [fx + 1.05, 0.02, fz + 1.6], s1);
    mesh.tri([fx - 0.75, 0.02, fz + 0.75], [fx + 1.05, 0.02, fz + 1.6], [fx - 1.05, 0.02, fz + 1.6], s2);
  } else {
    addBox(mesh, { center: [fx, 1.05, zFront - 0.06], size: [0.78, 1.2, 0.06], bevel: 0, color: P.soot });
  }
  // iron grate bars + poker hook
  if (!isLod1()) for (const ox of [-0.28, 0, 0.28]) addBeam(mesh, { from: [fx + ox, y0b, zFront + 0.05], to: [fx + ox, y1b, zFront + 0.05], width: 0.045, height: 0.05, bevel: 0.01, color: P.iron, up: [0, 0, 1] });
  // ash lip slab
  addBox(mesh, { center: [fx, 0.42, fz + 0.62], size: [1.5, 0.12, 0.5], bevel: 0.03, color: mixc(P.stone[0], P.soot, 0.35), edgeColor: scalec(P.stone[2], 1.05) });
}

// ── roof trim: bargeboards + finials on both gables (z = ±(halfD+0.5)), overlapping ridge caps along Z ──
function buildRoofTrim(mesh, rnd, { barge = true, ridge = true, finial = true, burnZ = null } = {}) {
  const yPeak = ridgeTop - 0.12, xEave = 3.98, yEave = wallTop - 0.20, gz = halfD + 0.52;
  for (const sz of [-1, 1]) {
    if (barge) for (const sx of [-1, 1]) {
      const from = [0, yPeak, sz * gz], to = [sx * xEave, yEave, sz * gz];
      let col = vary(P.timberDark, rnd, 0.05);
      if (burnZ !== null) { const mid = vlerp(from, to, 0.5); col = mixc(col, P.char, clamp01(1 - Math.abs(mid[2] - burnZ) / 1.8) * 0.8); }
      addBeam(mesh, { from, to, width: 0.11, height: 0.24, bevel: 0.022, color: col, up: [0, 0, 1] });
    }
    if (finial && !isLod1()) {
      const fz = sz * gz, c = mixc(P.timberDark, P.char, burnZ !== null ? 0.4 : 0);
      addBox(mesh, { center: [0, yPeak + 0.20, fz], size: [0.18, 0.46, 0.15], bevel: 0.03, color: c });
      addBox(mesh, { center: [0, yPeak + 0.26, fz], size: [0.28, 0.08, 0.22], bevel: 0.02, color: scalec(c, 1.15) });
      addSpike(mesh, { at: [0, yPeak + 0.42, fz], dir: [0, 1, 0], len: 0.44, r: 0.09, sides: 6, color: c, tipColor: scalec(c, 1.3) });
    }
  }
  if (!ridge) return;
  if (isLod1()) { addBox(mesh, { center: [0, ridgeTop - 0.05, 0], size: [0.36, 0.17, 5.0], bevel: 0, color: P.roofTileDark }); return; }
  const n = 6, z0 = -2.42, z1 = 2.42;
  for (let i = 0; i < n; i += 1) {
    const z = z0 + (i + 0.5) * ((z1 - z0) / n);
    if (burnZ !== null && Math.abs(z - burnZ) < 1.2) continue;
    const c = vary(i % 2 ? P.roofTileDark : mixc(P.roofTile, P.roofTileDark, 0.35), rnd, 0.08);
    addBox(mesh, { center: [0, ridgeTop - 0.04, z], size: [0.36, 0.17, (z1 - z0) / n + 0.05], bevel: 0.045, color: c, edgeColor: scalec(c, 1.2), basis: eulerBasis([(rnd() - 0.5) * 1.5, 0, 0]) });
  }
}

/** Hanging anvil sign above the door (timber board + iron bracket + carved anvil glyph). */
function addAnvilSign(mesh, rnd, x = 0, y = 3.02, z = halfD) {
  addBeam(mesh, { from: [x - 0.46, y + 0.22, z + 0.02], to: [x - 0.46, y + 0.22, z + 0.72], width: 0.055, height: 0.055, bevel: 0.012, color: P.iron });
  addBeam(mesh, { from: [x - 0.46, y - 0.12, z + 0.02], to: [x - 0.46, y + 0.20, z + 0.42], width: 0.04, height: 0.04, bevel: 0.01, color: P.iron });
  const bc = vary(P.timberLight, rnd, 0.05);
  addBox(mesh, { center: [x - 0.46, y - 0.06, z + 0.52], size: [0.66, 0.46, 0.06], bevel: 0.022, color: bc, edgeColor: scalec(bc, 1.2) });
  for (const sz of [-1, 1]) addBeam(mesh, { from: [x - 0.46 - 0.27 * sz * 0, y - 0.29, z + 0.50], to: [x - 0.46, y - 0.20, z + 0.52], width: 0.02, height: 0.02, bevel: 0.004, color: P.rope });
  // forged anvil glyph on the front face
  addBox(mesh, { center: [x - 0.46, y - 0.06, z + 0.556], size: [0.34, 0.12, 0.02], bevel: 0.008, color: P.iron, edgeColor: P.ironLight });
  addBox(mesh, { center: [x - 0.44, y - 0.165, z + 0.546], size: [0.22, 0.10, 0.06], bevel: 0.016, color: P.iron });
}

/** Quench trough: long timber trough with iron bands and a still water surface. */
function addQuenchTrough(mesh, rnd, x, z, rotY = 0) {
  const b = eulerBasis([0, rotY, 0]);
  const p = (lx, ly, lz) => [x + b[0][0] * lx + b[2][0] * lz, ly, z + b[0][2] * lx + b[2][2] * lz];
  const tc = vary(P.timber, rnd, 0.06);
  for (const sx of [-1, 1]) addBox(mesh, { center: p(sx * 0.26, 0.26, 0), size: [0.09, 0.52, 1.56], bevel: 0.02, color: sx > 0 ? tc : scalec(tc, 0.9), edgeColor: scalec(tc, 1.2), basis: b });
  for (const sz of [-1, 1]) addBox(mesh, { center: p(0, 0.26, sz * 0.72), size: [0.58, 0.50, 0.09], bevel: 0.02, color: scalec(tc, 0.95), basis: b });
  addBox(mesh, { center: p(0, 0.045, 0), size: [0.60, 0.09, 1.58], bevel: 0.018, color: scalec(tc, 0.8), basis: b });
  // water surface (double-sided quad so it reads from above; dark blue with a lighter highlight strip)
  const wc = P.water, wl = P.waterLight;
  const a = p(-0.20, 0.44, -0.66), bb = p(0.20, 0.44, -0.66), c = p(0.20, 0.44, 0.66), d = p(-0.20, 0.44, 0.66);
  mesh.tri(a, bb, c, [wc, wc, wl]); mesh.tri(a, c, d, [wc, wl, wc]);
  mesh.tri(bb, a, d, scalec(wc, 0.7)); mesh.tri(bb, d, c, scalec(wc, 0.7));
  if (!isLod1()) for (const sz of [-0.42, 0.42]) addBox(mesh, { center: p(0, 0.30, sz), size: [0.64, 0.06, 0.07], bevel: 0.012, color: P.iron, edgeColor: P.ironLight, basis: b });
}

/** Lightweight smith's bench: thick plank top on 4 legs + lower shelf + a hammer and tongs. */
function addSmithBench(mesh, rnd, x, z, rotY = 0) {
  const b = eulerBasis([0, rotY, 0]);
  const at = (lx, ly, lz) => [x + b[0][0] * lx + b[2][0] * lz, ly, z + b[0][2] * lx + b[2][2] * lz];
  const tc = vary(P.timber, rnd, 0.06);
  addBox(mesh, { center: at(0, 0.86, 0), size: [0.95, 0.10, 1.95], bevel: 0.028, color: tc, edgeColor: scalec(tc, 1.2), basis: b });
  for (const lx of [-0.36, 0.36]) for (const lz of [-0.82, 0.82]) addBox(mesh, { center: at(lx, 0.41, lz), size: [0.11, 0.82, 0.11], bevel: 0.02, color: P.timberDark, basis: b });
  addBox(mesh, { center: at(0, 0.22, 0), size: [0.72, 0.05, 1.62], bevel: 0.015, color: scalec(tc, 0.85), basis: b });
  if (!isLod1()) {
    // hammer: head + handle, tongs: two crossed rods
    addBox(mesh, { center: at(0.12, 0.945, 0.42), size: [0.22, 0.08, 0.10], bevel: 0.02, color: P.iron, edgeColor: P.ironLight, basis: mulB(b, eulerBasis([0, 24, 0])) });
    addBeam(mesh, { from: at(0.12, 0.93, 0.24), to: at(0.30, 0.93, 0.86), width: 0.045, height: 0.045, bevel: 0.01, color: P.timberLight });
    for (const s of [-1, 1]) addBeam(mesh, { from: at(0.05 + s * 0.05, 0.925, -0.75), to: at(0.12 - s * 0.06, 0.925, -0.2), width: 0.03, height: 0.03, bevel: 0.007, color: P.iron });
  }
}
function mulB(A, B) { return A.map((row) => [0, 1, 2].map((j) => row[0] * B[0][j] + row[1] * B[1][j] + row[2] * B[2][j])); }

/** Wrought-iron bars over a window (front face at z, centred x, y). */
function addWindowBars(mesh, { x, y, z, w = 1.1, h = 1.35, n = 4, rotY = 0, col = P.iron }) {
  if (isLod1()) return;
  const b = eulerBasis([0, rotY, 0]);
  const p = (lx, ly, lz) => [x + b[0][0] * lx + b[2][0] * lz, ly, z + b[0][2] * lx + b[2][2] * lz];
  for (let i = 0; i < n; i += 1) {
    const lx = -w / 2 + (i + 0.5) * (w / n);
    addBeam(mesh, { from: p(lx, y - h / 2, 0.05), to: p(lx, y + h / 2, 0.05), width: 0.04, height: 0.045, bevel: 0.009, color: col, up: b[2] });
  }
  for (const ly of [y]) addBeam(mesh, { from: p(-w / 2 - 0.06, ly, 0.055), to: p(w / 2 + 0.06, ly, 0.055), width: 0.04, height: 0.04, bevel: 0.008, color: col, up: b[2] });
}

// ── shared wall/roof layout for the three built states ───────────────────────────────────────
function addWalls(mesh, tint, { skip = {}, stubFilter = null } = {}) {
  const W = (name, x, y, z, extra) => { if (!skip[name + ':' + x + ':' + z]) K(mesh, name, { x, y, z, ...(extra?.place || {}) }, tint, extra?.kit || {}); };
  // front (+Z)
  W('Wall_UnevenBrick_Window_Wide_Round', -2, floorY, halfD);
  W('Wall_UnevenBrick_Door_Round', 0, floorY, halfD);
  W('Wall_UnevenBrick_Window_Wide_Round', 2, floorY, halfD);
  // back (-Z)
  W('Wall_UnevenBrick_Straight', -2, floorY, -halfD, { place: { rotY: 180 } });
  W('Wall_UnevenBrick_Window_Thin_Round', 0, floorY, -halfD, { place: { rotY: 180 } });
  W('Wall_UnevenBrick_Straight', 2, floorY, -halfD, { place: { rotY: 180 } });
  // right (+X)
  W('Wall_UnevenBrick_Straight', halfW, floorY, -1, { place: { rotY: 90 } });
  W('Wall_UnevenBrick_Window_Wide_Round', halfW, floorY, 1, { place: { rotY: 90 } });
  // left (-X)
  W('Wall_UnevenBrick_Straight', -halfW, floorY, -1, { place: { rotY: -90 } });
  W('Wall_UnevenBrick_Straight', -halfW, floorY, 1, { place: { rotY: -90 } });
  void stubFilter;
}
/** Kit window frames (LOD1 stand-in: glass panes). */
function addWindowFrames(mesh, tint, { broken = [] } = {}) {
  if (isLod1()) {
    addGlassPane(mesh, { x: -2, y: floorY + 1.86, z: halfD + 0.02, w: 0.95, h: 1.1, glow: true, palette: P, frame: false });
    if (!broken.includes('frontR')) addGlassPane(mesh, { x: 2, y: floorY + 1.86, z: halfD + 0.02, w: 0.95, h: 1.1, glow: true, palette: P, frame: false });
    addGlassPane(mesh, { x: halfW + 0.02, y: floorY + 1.86, z: 1, w: 0.95, h: 1.1, rotY: 90, glow: true, palette: P, frame: false });
    addGlassPane(mesh, { x: 0, y: floorY + 1.86, z: -halfD - 0.02, w: 0.45, h: 0.95, rotY: 180, glow: true, palette: P, frame: false });
    return;
  }
  K(mesh, 'Window_Wide_Round1', { x: -2, y: floorY, z: halfD }, tint);
  if (!broken.includes('frontR')) K(mesh, 'Window_Wide_Round1', { x: 2, y: floorY, z: halfD }, tint);
  K(mesh, 'Window_Wide_Round1', { x: halfW, y: floorY, z: 1, rotY: 90 }, tint);
  K(mesh, 'Window_Thin_Round1', { x: 0, y: floorY, z: -halfD, rotY: 180 }, tint);
}
function addFloors(mesh, tint, { x = [-2, 0, 2], z = [-1, 1] } = {}) {
  for (const tx of x) for (const tz of z) K(mesh, 'Floor_WoodDark', { x: tx, y: floorY, z: tz }, tint);
}
function addDoor(mesh, tint, { openAngle = 0, dropY = 0 } = {}) {
  if (isLod1()) {
    if (Math.abs(openAngle) > 1) return;
    addBox(mesh, { center: [LAYOUT.doorX - 0.555, floorY + 1.10, halfD + 0.03], size: [1.08, 2.12, 0.08], bevel: 0, color: P.timberDark });
    return;
  }
  K(mesh, 'DoorFrame_Round_WoodDark', { x: LAYOUT.doorX, y: floorY, z: halfD }, tint);
  if (Math.abs(openAngle) <= 0.01) { K(mesh, 'Door_4_Round', { x: LAYOUT.doorX - 0.555, y: floorY + 0.01 + dropY, z: halfD + 0.01 }, tint); return; }
  // hinge at the left edge of the opening (x = doorX - 0.56, z = halfD + 0.08), swing outward
  const hingeX = LAYOUT.doorX - 0.56, pivotZ = halfD + 0.08;
  const a = openAngle * DEG, c = Math.cos(a), s = Math.sin(a);
  const fn = (p) => {
    const lx = p[0] + 0.04, lz = p[2]; // pack door spans local x -0.04..1.07 → shift so hinge is at lx=0
    return [hingeX + lx * c + lz * s, floorY + 0.02 + p[1] + dropY, pivotZ - lx * s + lz * c];
  };
  addKitCustom(mesh, 'Door_4_Round', fn, tint);
}
/** Steps at a door centred x (custom bevelled slabs). */
function addSteps(mesh, rnd, x, zFace, { charred = 0, broken = false } = {}) {
  const cols = [P.stone[2], P.step, P.stone[1]];
  const rows = [[3.5, 0.17, 0.34, 0.05], [4.0, 0.17, 0.30, 0.33], [4.45, 0.17, 0.30, 0.58]];
  rows.forEach(([w, h, d, dz], i) => {
    if (broken && i === 2) return;
    addBox(mesh, { center: [x + (i ? (rnd() - 0.5) * 0.06 : 0), floorY - 0.30 + h * (i === 0 ? 0.86 : 0.5) + (i === 0 ? 0 : 0.085 * i), zFace + dz], size: [i === 1 ? 3.3 : 3.5 - i * 0.2, h, i === 0 ? 0.38 : d], bevel: 0.03, color: mixc(vary(cols[i], rnd, 0.05), P.char, charred * (i + 1) * 0.35) });
    void w;
  });
}
/** Wall shell + roof + trim + chimney (shared by intact / damaged with options). */
function addShell(mesh, rnd, tint, opts = {}) {
  const { damage = false, omit = [] } = opts;
  const hole = damage ? [1.75, roofY(1.75), -0.85] : null;
  const breach = [halfW + 0.1, floorY + 1.45, -1.0];
  const tint2 = damage ? kitTint(P, {
    glass: P.windowGlow, roof: true, ao: [0.72, 1.2],
    scorch: (col, mat, c) => { let o = scorchAt(P, hole, 2.3, 1)(col, mat, c); o = scorchAt(P, breach, 1.9, 0.92)(o, mat, c); return o; },
  }) : tint;
  // roof (with optional ragged hole)
  if (!omit.includes('roof')) {
    const holeR = (c) => {
      const dx = (c[0] - hole[0]) / 1.25, dy = (c[1] - hole[1]) / 1.05, dz = (c[2] - (-0.85)) / 1.45;
      const n = (hash3(c[0] * 2.1, c[1] * 2.1, c[2] * 2.1) - 0.5) * 0.55;
      return Math.sqrt(dx * dx + dy * dy + dz * dz) + n < 1.0;
    };
    K(mesh, 'Roof_RoundTiles_6x4', { x: 0, y: wallTop, z: roofZOff }, tint2, damage ? { filter: (c) => !holeR(c) } : {});
    // gables (front + back); damaged: front-right gable corner broken
    K(mesh, 'Roof_Front_Brick6', { x: 0, y: wallTop, z: halfD }, tint2);
    K(mesh, 'Roof_Front_Brick6', { x: 0, y: wallTop, z: -halfD, rotY: 180 }, tint2, damage ? { filter: (c) => !(c[0] > 0.6 && c[1] > wallTop + 1.3 && c[2] < -halfD + 0.35) } : {});
    // exposed gable timber + forged plaque so the front gable is not a flat cream triangle
    if (!isLod1()) {
      const gz = halfD + 0.07, gy = wallTop, tc = vary(P.timberDark, rnd, 0.05);
      addBeam(mesh, { from: [0, gy + 0.1, gz], to: [0, gy + 2.5, gz], width: 0.12, height: 0.1, bevel: 0, color: tc, up: [0, 0, 1] });
      for (const sx of [-1, 1]) addBeam(mesh, { from: [sx * 0.05, gy + 1.5, gz], to: [sx * 1.5, gy + 0.35, gz], width: 0.1, height: 0.09, bevel: 0, color: tc, up: [0, 0, 1] });
      addBox(mesh, { center: [0, gy + 1.62, gz + 0.03], size: [0.5, 0.6, 0.05], bevel: 0.02, color: P.iron, edgeColor: P.ironLight });
      addBox(mesh, { center: [0, gy + 1.62, gz + 0.06], size: [0.3, 0.1, 0.03], bevel: 0, color: P.ironLight });
    }
  }
  // walls
  if (!omit.includes('walls')) {
    // right wall rear bay (x = halfW, z = -1): damaged → ragged low stub
    if (damage) {
      K(mesh, 'Wall_UnevenBrick_Straight', { x: halfW, y: floorY, z: -1, rotY: 90 }, tint2, { filter: (c) => c[1] < floorY + 0.52 + 0.5 * hash3(c[2] * 4.1, 1.3, 2.2) && c[2] > -1.95 });
    }
    addWalls(mesh, tint2, { skip: damage ? { [`Wall_UnevenBrick_Straight:${halfW}:-1`]: true } : {} });
  }
  addWindowFrames(mesh, tint2, { broken: damage ? ['frontR'] : [] });
  // (interior floor tiles omitted: the shell is closed with opaque glow windows, so they are never seen)
  addDoor(mesh, tint2, damage ? { openAngle: 38 } : {});
  // chimney stack (+ furnace mouth when intact)
  if (!omit.includes('stack')) buildForgeStack(mesh, rnd, damage ? { brokenAt: 9.3, scorch: 0.6 } : {});
  if (!omit.includes('furnace')) buildFurnaceMouth(mesh, rnd, { ember: !damage });
  // plinth + posts/beams + roof trim
  addPlinth(mesh, rnd, {
    halfW, halfD, h: floorY, courses: 1, palette: P, minW: 1.05, maxW: 1.55,
    skip: (side, along) => side === 'front' && Math.abs(along - LAYOUT.doorX) < 0.72,
    darken: damage ? 0.2 : 0,
  });
  addPostsAndBeams(mesh, rnd, { halfW, halfD, y0: floorY, top: wallTop, palette: P, postTilt: damage ? { '-1,1': [1.5, -2.0] } : {}, charred: 0 });
  buildRoofTrim(mesh, rnd, damage ? { burnZ: -0.85 } : {});
  // door steps
  addSteps(mesh, rnd, LAYOUT.doorX, halfD, { charred: damage ? 0.35 : 0 });
  // iron window bars + sills on visible windows
  if (!isLod1()) {
    addWindowBars(mesh, { x: -2, y: floorY + 1.88, z: halfD + 0.10, w: 1.12, h: 1.36, n: 3 });
    if (!damage) addWindowBars(mesh, { x: 2, y: floorY + 1.88, z: halfD + 0.10, w: 1.12, h: 1.36, n: 3 });
    for (const [wx, wz] of [[-2, halfD], [2, halfD]]) {
      addBox(mesh, { center: [wx, floorY + 1.17, wz + 0.12], size: [1.4, 0.10, 0.24], bevel: 0.025, color: damage ? mixc(P.stone[1], P.char, 0.2) : P.stone[1], edgeColor: P.stone[3] });
    }
  }
  return { hole, breach, tint2 };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// STATE: INTACT
// ═════════════════════════════════════════════════════════════════════════════════════════════
function buildIntact() {
  const mesh = new ColourMesh(); const rnd = rng(1101);
  const tint = kitTint(P, { glass: P.windowGlow });
  addShell(mesh, rnd, tint, {});
  // hanging anvil sign + porch lantern
  addAnvilSign(mesh, rnd, 0.0, wallTop - 0.42, halfD);
  // forge clutter: anvil on log (front-right), quench trough + bucket, workbench along right wall
  addAnvilLog(mesh, rnd, 3.95, 2.75, { rotY: 24 });
  addQuenchTrough(mesh, rnd, 4.30, 0.85, 0);
  addProp(mesh, 'Bucket_Metal', { x: 4.15, y: 0.0, z: 2.05, rotY: 35 }, { colorFn: (c) => mixc(scalec(c, 0.82), P.iron, 0.35) });
  addSmithBench(mesh, rnd, 4.05, -0.95, 90);
  // coal heap by the furnace (left front) + coal sacks/crate
  for (let i = 0; i < (isLod1() ? 2 : 5); i += 1) addBlob(mesh, { center: [-4.9 + rnd() * 0.7, 0.10 + rnd() * 0.12, 1.45 + rnd() * 0.6], radii: [0.2 + rnd() * 0.1, 0.14, 0.2 + rnd() * 0.08], seg: 6, rings: 3, rot: [rnd() * 30, rnd() * 180, rnd() * 20], color: vary(i % 2 ? P.coal : P.coalMid, rnd, 0.2), jitter: () => 0.75 + rnd() * 0.4 });
  K(mesh, 'Prop_Crate', { x: 2.3, y: 0, z: 2.85, rotY: 14 }, tint);
  addBarrel(mesh, rnd, -1.45, 2.85, { rot: 0.3, palette: P });
  addBarrel(mesh, rnd, -1.95, 3.05, { r: 0.26, h: 0.62, rot: 0.8, palette: P });
  // firewood stack along the back-left / left rear
  for (let row = 0; row < 4; row += 1) for (let i = 0; i < 4 - (row > 2 ? 1 : 0); i += 1) {
    const off = (i - 1.5) * 0.155, y = 0.08 + row * 0.135;
    const c = mixc(vary(P.timberDark, rnd, 0.1), P.cutWood, 0.15);
    addLathe(mesh, { x: -4.35 + off, y: y, z: -1.35, sides: 6, profile: [[0.07, 0], [0.07, 0.72]], colFn: (b, i2) => (b < 0 ? P.cutWood : i2 % 2 ? c : scalec(c, 1.12)) });
  }
  return {
    mesh, height: ridgeTop + 0.9,
    colliders: [
      { center: [0, 2.0, -halfD], size: [6.5, 4.0, 0.5] },        // back wall
      { center: [-halfW, 2.0, 0], size: [0.5, 4.0, 4.5] },        // left wall
      { center: [halfW, 2.0, 0], size: [0.5, 4.0, 4.5] },         // right wall
      { center: [-1.85, 2.0, halfD], size: [2.3, 4.0, 0.5] },     // front-left of door
      { center: [1.85, 2.0, halfD], size: [2.3, 4.0, 0.5] },      // front-right of door
      { center: [stackX, 1.6, stackZ + 0.25], size: [1.7, 3.2, 2.1] }, // forge stack + furnace hearth
    ],
  };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// STATE: DAMAGED (roof hole back-right, right wall rear-bay breach, door hanging open, stack scorched + shortened)
// ═════════════════════════════════════════════════════════════════════════════════════════════
function buildDamaged() {
  const mesh = new ColourMesh(); const rnd = rng(2202);
  const tint = kitTint(P, { glass: P.windowGlow });
  const { hole, breach, tint2 } = addShell(mesh, rnd, tint, { damage: true });
  // attic shade under the roof hole (hides interior shell through the hole)
  const shY = wallTop + 0.04, shC = hex('#241c17');
  mesh.quad([-halfW, shY, halfD], [halfW, shY, halfD], [halfW, shY, -halfD], [-halfW, shY, -halfD], shC);
  mesh.quad([-halfW, shY - 0.03, -halfD], [halfW, shY - 0.03, -halfD], [halfW, shY - 0.03, halfD], [-halfW, shY - 0.03, halfD], scalec(shC, 0.6));
  for (let i = 0; i < 3; i += 1) { const z = -halfD + (i + 0.5) * (2 * halfD / 3); addBeam(mesh, { from: [-halfW, shY - 0.02, z], to: [halfW, shY - 0.02, z], width: 0.14, height: 0.18, bevel: 0.02, color: scalec(hex('#3a2b20'), 0.9) }); }
  // exposed charred rafters around the hole (ridge along Z at x=0, slope down to ±4.0)
  const burn = (p) => mixc(vary(P.timberDark, rnd, 0.06), P.char, 0.75 + 0.2 * clamp01(vlen(vsub(p, hole)) / 1.4));
  for (const [z, reach] of [[-0.25, 3.1], [-0.9, 2.0], [-1.55, 2.8]]) {
    const yE = roofY(reach) - 0.10; const xe = reach, ze = z + 0.15;
    addBeam(mesh, { from: [0.10, ridgeTop - 0.18, z], to: [xe, yE, ze], width: 0.11, height: 0.15, bevel: 0.02, color: burn([xe, yE, ze]) });
    addSpike(mesh, { at: [xe, yE, ze], dir: [0.9, -0.45, 0.08], len: 0.28, r: 0.055, sides: 4, color: P.charMid });
  }
  for (const [z, reach] of [[-0.35, 2.2], [-1.2, 2.9]]) {
    const yE = roofY(reach) - 0.10;
    addBeam(mesh, { from: [-0.08, ridgeTop - 0.18, z], to: [-reach, yE, z], width: 0.11, height: 0.15, bevel: 0.02, color: burn([-reach, yE, z]) });
    addSpike(mesh, { at: [-reach, yE, z], dir: [-0.9, -0.45, 0.05], len: 0.26, r: 0.05, sides: 4, color: P.charMid });
  }
  addSpike(mesh, { at: [0, ridgeTop - 0.12, -2.45], dir: [0.04, -0.08, 1], len: 1.25, r: 0.09, sides: 6, color: P.charMid });
  // wall breach: broken studs + plaster chunks + fallen rubble outside
  for (const [bz, h, lx] of [[-1.86, 2.5, 0], [-1.05, 1.95, 1], [-0.2, 1.35, -1]]) {
    addBeam(mesh, { from: [halfW + 0.05, floorY + 0.2, bz], to: [halfW + 0.04 + lx * 0.06, floorY + 0.2 + h, bz + lx * 0.08], width: 0.11, height: 0.15, bevel: 0.018, color: mixc(P.timberDark, P.char, 0.45) });
    addSpike(mesh, { at: [halfW + 0.04 + lx * 0.06, floorY + 0.2 + h, bz + lx * 0.08], dir: [0.05, 1, lx * 0.2], len: 0.16, r: 0.05, sides: 4, color: P.charMid });
  }
  addRubblePile(mesh, rnd, { cx: 3.85, cz: -1.0, rx: 0.75, rz: 1.25, count: 10, yMax: 0.42, big: 0.28, small: 0.11, darken: 0.5, tiles: 0, palette: P });
  addRubblePile(mesh, rnd, { cx: 2.9, cz: 1.9, rx: 0.85, rz: 0.65, count: 6, yMax: 0.22, big: 0.22, small: 0.1, darken: 0.5, tiles: 8, palette: P });
  addRubblePile(mesh, rnd, { cx: 2.55, cz: -2.6, rx: 0.8, rz: 0.55, count: 6, yMax: 0.24, big: 0.22, small: 0.1, darken: 0.5, tiles: 7, palette: P });
  // broken trestle inside visible through the breach
  addBox(mesh, { center: [0.9, floorY + 0.72, -1.05], size: [1.45, 0.07, 0.6], bevel: 0.02, color: P.timberDark, basis: eulerBasis([0, 8, -9]) });
  addBox(mesh, { center: [1.3, floorY + 0.35, -0.9], size: [0.09, 0.7, 0.5], bevel: 0.018, color: P.timberDark, basis: eulerBasis([0, 8, 4]) });
  // clutter: same kit but knocked about
  addAnvilLog(mesh, rnd, 3.95, 2.75, { rotY: 30 });
  addQuenchTrough(mesh, rnd, 4.30, 0.85, 6);
  addSmithBench(mesh, rnd, 4.05, -0.55, 84);
  K(mesh, 'Prop_Crate', { x: 2.35, y: 0.0, z: 2.85, rotY: 22 }, tint2);
  addBarrel(mesh, rnd, -1.45, 2.85, { rot: 0.3, palette: P });
  addBarrel(mesh, rnd, -1.95, 3.05, { r: 0.26, h: 0.62, rot: 0.8, palette: P, charred: 0.3 });
  for (let i = 0; i < 4; i += 1) addBlob(mesh, { center: [-4.9 + rnd() * 0.7, 0.10 + rnd() * 0.12, 1.45 + rnd() * 0.6], radii: [0.2 + rnd() * 0.1, 0.14, 0.2 + rnd() * 0.08], seg: 6, rings: 3, color: vary(i % 2 ? P.coal : P.coalMid, rnd, 0.2), jitter: () => 0.75 + rnd() * 0.4 });
  addAnvilSign(mesh, rnd, 0.0, wallTop - 0.42, halfD);
  void breach;
  return {
    mesh, height: ridgeTop + 0.9,
    colliders: [
      { center: [0, 2.0, -halfD], size: [6.5, 4.0, 0.5] },        // back wall
      { center: [-halfW, 2.0, 0], size: [0.5, 4.0, 4.5] },        // left wall
      { center: [halfW, 2.0, 1.0], size: [0.5, 4.0, 2.6] },       // right wall front bay + part
      { center: [halfW + 0.05, 1.05, -1.0], size: [0.75, 1.9, 2.0] }, // breached right rear bay: low stub blocks walking
      { center: [-1.85, 2.0, halfD], size: [2.3, 4.0, 0.5] },     // front-left of door
      { center: [1.85, 2.0, halfD], size: [2.3, 4.0, 0.5] },      // front-right of door
      { center: [stackX, 1.6, stackZ + 0.25], size: [1.7, 3.2, 2.1] }, // forge stack + furnace
    ],
  };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// STATE: DESTROYED (tall broken chimney stump survives as landmark; stubs, sagging roof remnant, rubble)
// ═════════════════════════════════════════════════════════════════════════════════════════════
/** Authored masonry wall stub: full bevelled blocks with ragged per-column tops (no half-quad sails). */
function addWallStub(mesh, rnd, x, z, rotY, h, seed) {
  const b = eulerBasis([0, rotY, 0]);
  const at = (lx, ly, lz) => [x + b[0][0] * lx + b[2][0] * lz, ly, z + b[0][2] * lx + b[2][2] * lz];
  for (let c = 0; c < 3; c += 1) {
    const lx = -0.7 + c * 0.7;
    const colH = h * (0.6 + 0.4 * hash3(seed + c * 2.3, 1.7, 3.1));
    const courses = Math.max(1, Math.round(colH / 0.3));
    let y = floorY;
    for (let k = 0; k < courses; k += 1) {
      const ch = Math.min(0.3, colH - (y - floorY));
      if (ch <= 0.02) break;
      const tone = mixc(mixc(P.brickDark, P.stone[4], 0.3 + 0.4 * hash3(seed + c + k * 1.7, 2.2, 1.1)), P.char, 0.4 + 0.3 * hash3(seed + k, 3.3, c));
      addBox(mesh, { center: at(lx + (rnd() - 0.5) * 0.04, y + ch / 2, 0), size: [0.62, ch * 0.92, 0.26], bevel: 0.025, color: tone, edgeColor: clampc(scalec(tone, 1.12)), basis: b });
      y += ch;
    }
    if (rnd() < 0.6) addBox(mesh, { center: at(lx + (rnd() - 0.5) * 0.2, y + 0.06, (rnd() - 0.5) * 0.1), size: [0.3, 0.12, 0.2], bevel: 0.02, color: mixc(P.brickDark, P.char, 0.5), basis: eulerBasis([0, rotY + (rnd() - 0.5) * 20, (rnd() - 0.5) * 10]) });
  }
}
function buildDestroyed() {
  const mesh = new ColourMesh(); const rnd = rng(3303);
  const tint = kitTint(P, { glass: P.glass, roof: true, scorch: charTint(P, 0.85), ao: [0.8, 1.0] });
  const stubH = (x, z) => 0.55 + 0.45 * hash3(x * 1.7 + 3, 2.2, z * 1.7) + 0.32 * hash3(x * 4.3, 5.1, z * 4.3) + 0.45 * smooth(1.0, 2.0, -z) + 0.3 * smooth(-1.5, -3.0, x);
  // wall stubs: authored bevelled masonry (ragged per-column tops), aligned to the intact wall bays
  addWallStub(mesh, rnd, -2, -halfD, 180, stubH(-2, -halfD) + 0.55, 1);
  addWallStub(mesh, rnd, 0, -halfD, 180, stubH(0, -halfD) + 0.1, 2);
  addWallStub(mesh, rnd, 2, -halfD, 180, stubH(2, -halfD) * 0.7, 3);
  addWallStub(mesh, rnd, -halfW, -1, -90, stubH(-halfW, -1) + 0.25, 4);
  addWallStub(mesh, rnd, -halfW, 1, -90, stubH(-halfW, 1) * 0.65, 5);
  addWallStub(mesh, rnd, -2, halfD, 0, stubH(-2, halfD) * 0.6, 6);
  addWallStub(mesh, rnd, halfW, 1, 90, stubH(halfW, 1) * 0.55, 7);
  // roof remnant: the rear-left slope has slid off and lies near-horizontal across the rubble mound
  {
    const sag = -46 * DEG, drop = -5.8, xShift = -0.75, zShift = 0.15;
    const fn = (p) => {
      const x = p[0], y = p[1], z = p[2] + roofZOff; // roof-local → centred
      const X1 = x * Math.cos(sag) - y * Math.sin(sag), Y1 = x * Math.sin(sag) + y * Math.cos(sag);
      return [X1 + xShift, wallTop + Y1 + drop, z + zShift];
    };
    const sub = new ColourMesh();
    addKit(sub, 'Roof_RoundTiles_6x4', { x: 0, y: 0, z: 0 }, {
      colorFn: (col, mat, c) => mixc(tint(col, mat, [c[0], c[1] + wallTop, c[2]]), P.char, 0.35 + 0.3 * hash3(c[0] * 3.1, c[1] * 3.1, c[2] * 3.1)),
      filter: (c) => {
        const n = hash3(c[0] * 2.1 + 7, c[1] * 2.1, c[2] * 2.1);
        const zc = c[2] + roofZOff;
        if (c[0] >= 0.15) return false;                       // only the left slope survives
        if (zc < -2.28) return false;                          // drop the end-cap trim (read as floating sails)
        return zc < 0.35 + 0.55 * n && c[0] > -3.1 - 0.6 * n;  // rear half of the left slope
      },
    });
    for (const t of sub.tris) { const v = t.v.map(fn); mesh.tri(v[0], v[1], v[2], t.c[0]); }
  }
  // charred rafters still holding the fallen roof panel up off the rubble (structural logic)
  addBeam(mesh, { from: [-2.6, 0.3, 0.6], to: [-1.2, 0.9, 0.2], width: 0.12, height: 0.15, bevel: 0.022, color: mixc(P.timberDark, P.char, 0.7) });
  addBeam(mesh, { from: [1.6, 0.3, 0.4], to: [0.6, 0.85, 0.0], width: 0.12, height: 0.15, bevel: 0.022, color: mixc(P.timberDark, P.char, 0.7) });
  // broken chimney stump (landmark) + collapsed furnace hearth rubble
  buildForgeStack(mesh, rnd, { brokenAt: 5.35, scorch: 0.85, ragged: true });
  addRubblePile(mesh, rnd, { cx: stackX + 0.5, cz: stackZ + 1.25, rx: 0.95, rz: 0.8, count: 12, yMax: 0.75, big: 0.36, small: 0.14, darken: 0.6, palette: P });
  // charred joists + broken floor boards
  for (const z of [-1.2, -0.1, 1.0]) addBeam(mesh, { from: [-halfW + 0.1, floorY - 0.02, z], to: [halfW - 0.1, floorY - 0.02, z], width: 0.11, height: 0.14, bevel: 0.018, color: mixc(P.timberDark, P.char, 0.62) });
  for (let i = 0; i < 6; i += 1) addBox(mesh, { center: [-1.6 + (rnd() - 0.5) * 0.14, floorY + 0.075, -1.72 + i * 0.32], size: [0.95 + rnd() * 0.12, 0.04, 0.29], bevel: 0.012, color: mixc(vary(P.plankPale, rnd, 0.06), P.char, 0.55), basis: eulerBasis([0, (rnd() - 0.5) * 3, (rnd() - 0.5) * 2.5]) });
  // foundation: broken plinth
  addPlinth(mesh, rnd, {
    halfW, halfD, h: floorY, courses: 1, palette: P, darken: 0.62,
    gapMask: (side, along, course) => {
      if (course < 0) return side === 'right' || side === 'front';
      const n = hash3(along * 2.3 + side.length * 7, course * 3.1, 4.2);
      if (side === 'right') return n > 0.3;
      if (side === 'front') return along > -0.4 || n > 0.6;
      if (side === 'left') return n > 0.78 && along > 0.7;
      return n > 0.86;
    },
  });
  // splintered uprights + collapsed ridge pole and rafters
  const charCol = () => mixc(vary(P.timberDark, rnd, 0.06), P.char, 0.78);
  for (const [x, z, h, lean] of [[-halfW, 1.85, 2.3, [3, -2]], [-halfW + 0.9, -halfD, 2.05, [-2, 4]], [0.3, -halfD, 1.75, [5, -3]]]) {
    addBox(mesh, { center: [x, floorY + h / 2, z], size: [0.28, h, 0.28], bevel: 0.03, color: charCol(), basis: eulerBasis([lean[0], 0, lean[1]]) });
    addSpike(mesh, { at: [x + lean[0] * 0.02, floorY + h, z], dir: [lean[0] * 0.02, 1, -lean[1] * 0.02], len: 0.36, r: 0.095, sides: 5, color: P.charMid, phase: rnd() });
  }
  addBeam(mesh, { from: [-2.0, 0.46, 1.55], to: [2.25, 1.5, -1.45], width: 0.2, height: 0.23, bevel: 0.03, color: charCol() });
  for (const [a, b] of [[[0.6, 0.3, 1.75], [2.85, 1.45, 0.5]], [[1.4, 0.32, -1.55], [3.4, 1.2, -0.2]], [[-1.2, 0.3, 0.15], [0.6, 1.0, 1.3]]]) addBeam(mesh, { from: a, to: b, width: 0.12, height: 0.15, bevel: 0.022, color: charCol() });
  // anvil toppled beside its charred log, trough smashed, door flat on the ground in front
  addLathe(mesh, { x: 3.95, y: 0, z: 2.75, sides: 12, profile: [[0.33, 0], [0.35, 0.42], [0.34, 0.46]], colFn: (b, i) => (b < 0 ? P.soot : b === 1 ? mixc(P.cutWood, P.char, 0.65) : i % 2 ? P.charMid : P.char) });
  addAnvil(mesh, { x: 4.6, y: 0.16, z: 3.35, rotY: -68, palette: P, tint: 0.4 });
  for (const [px, py, pz, ox] of [[4.25, 0.08, 0.75, 0], [4.55, 0.3, 1.15, 1], [4.0, 0.16, 1.5, 0]]) addBox(mesh, { center: [px, py, pz], size: [0.1, 0.06, ox ? 0.7 : 1.2], bevel: 0.016, color: mixc(P.timber, P.char, 0.55), basis: eulerBasis([ox ? 20 : 0, 40 + ox * 35, 8]) });
  addKitCustom(mesh, 'Door_4_Round', (p) => [p[0] - 0.3, 0.07 + p[2] + 0.13, 3.05 - p[1] + 0.0], (col, mat, c) => mixc(tint(col, mat, c), P.char, 0.4));
  // rubble fields
  addRubblePile(mesh, rnd, { cx: 0.9, cz: 0.35, rx: 2.1, rz: 1.55, count: 30, yMax: 1.05, big: 0.46, small: 0.16, darken: 0.55, tiles: 12, palette: P, ash: true });
  addRubblePile(mesh, rnd, { cx: -1.5, cz: 0.9, rx: 1.15, rz: 1.2, count: 12, yMax: 0.5, big: 0.32, small: 0.12, darken: 0.4, tiles: 5, palette: P });
  addRubblePile(mesh, rnd, { cx: 3.9, cz: -0.6, rx: 0.85, rz: 1.6, count: 14, yMax: 0.5, big: 0.34, small: 0.12, darken: 0.55, tiles: 6, palette: P });
  addRubblePile(mesh, rnd, { cx: 2.4, cz: 2.85, rx: 0.9, rz: 0.55, count: 8, yMax: 0.28, big: 0.26, small: 0.1, darken: 0.5, tiles: 6, palette: P });
  return {
    mesh, height: 6.0,
    colliders: [
      { center: [stackX, 2.2, stackZ], size: [1.9, 4.4, 1.9] },      // standing chimney stump
      { center: [0.5, 0.6, 0.35], size: [3.8, 1.2, 3.1] },           // collapsed roof + rubble mound (blocks entrance)
      { center: [-1.9, 0.75, -1.75], size: [2.2, 1.5, 1.1] },        // back-left wall stub + uprights
      { center: [-2.9, 0.5, 0.3], size: [0.6, 1.0, 3.3] },           // left wall stub
      { center: [3.6, 0.45, -0.5], size: [1.4, 0.9, 2.9] },          // right side rubble
    ],
  };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// STATE: UNDER CONSTRUCTION (plinth, joists, posts, part walls, stud framing, rafter skeleton, tiled patch, scaffold)
// ═════════════════════════════════════════════════════════════════════════════════════════════
function buildUnderConstruction() {
  const mesh = new ColourMesh(); const rnd = rng(4404);
  const tint = kitTint(P, { glass: P.glass });
  const fresh = (col, mat, c) => scalec(col, (0.86 + 0.14 * smooth(0, 0.8, c[1])) * (1.04 + 0.06 * hash3(c[0], c[1], c[2])));
  addPlinth(mesh, rnd, { halfW, halfD, h: floorY, courses: 1, palette: P, skip: (side, along) => side === 'front' && Math.abs(along - LAYOUT.doorX) < 0.72 });
  // foundation stack of the forge chimney: one course of rough blocks + mortar bed
  addBox(mesh, { center: [stackX, 0.22, stackZ + 0.35], size: [1.85, 0.44, 2.2], bevel: 0.04, color: P.mortar });
  for (let i = 0; i < (isLod1() ? 4 : 10); i += 1) addStone(mesh, rnd, { center: [stackX - 0.7 + rnd() * 1.4, 0.46, stackZ - 0.5 + rnd() * 1.9], size: [0.42 + rnd() * 0.25, 0.22 + rnd(), 0.38 + rnd() * 0.2], rotY: rnd() * 60, palette: P });
  // floor frame: sill plates + cross joists + back-half floor boards
  const jc = () => vary(P.timberLight, rnd, 0.07);
  addBeam(mesh, { from: [-halfW, floorY + 0.08, halfD], to: [halfW, floorY + 0.08, halfD], width: 0.16, height: 0.18, bevel: 0.022, color: jc() });
  addBeam(mesh, { from: [-halfW, floorY + 0.08, -halfD], to: [halfW, floorY + 0.08, -halfD], width: 0.16, height: 0.18, bevel: 0.022, color: jc() });
  addBeam(mesh, { from: [-halfW, floorY + 0.08, -halfD], to: [-halfW, floorY + 0.08, halfD], width: 0.16, height: 0.18, bevel: 0.022, color: jc() });
  addBeam(mesh, { from: [halfW, floorY + 0.08, -halfD], to: [halfW, floorY + 0.08, halfD], width: 0.16, height: 0.18, bevel: 0.022, color: jc() });
  for (let i = 0; i < 7; i += 1) { const x = -halfW + 0.4 + i * ((2 * halfW - 0.8) / 6); addBeam(mesh, { from: [x, floorY + 0.02, -halfD - 0.05], to: [x, floorY + 0.02, halfD + 0.05], width: 0.11, height: 0.15, bevel: 0.018, color: jc() }); }
  for (let i = 0; i < 8; i += 1) { const x = -halfW + 0.2 + i * 0.32; addBox(mesh, { center: [x, floorY + 0.105, -halfD + 0.95], size: [0.31, 0.045, 1.85], bevel: 0.014, color: vary(i % 2 ? P.plankPale : P.timberLight, rnd, 0.07), basis: eulerBasis([0, 0, (rnd() - 0.5) * 0.6]) }); }
  addBox(mesh, { center: [0.4, floorY + 0.12, 1.25], size: [3.6, 0.045, 0.32], bevel: 0.014, color: vary(P.plankPale, rnd, 0.06), basis: eulerBasis([0, 3, 0]) });
  // posts on pads
  addPostsAndBeams(mesh, rnd, { halfW, halfD, y0: floorY, top: wallTop, beams: [], braces: false, palette: P });
  // built walls: back-left + back-middle bay, right front bay
  K(mesh, 'Wall_UnevenBrick_Straight', { x: -2, y: floorY, z: -halfD, rotY: 180 }, tint);
  K(mesh, 'Wall_UnevenBrick_Straight', { x: 0, y: floorY, z: -halfD, rotY: 180 }, tint);
  K(mesh, 'Wall_UnevenBrick_Straight', { x: halfW, y: floorY, z: 1, rotY: 90 }, tint);
  // framing: top plates + studs + braces on open bays
  const sc = () => vary(P.timberLight, rnd, 0.06); const plateY = wallTop - 0.08;
  for (const [a, b] of [[[-halfW, plateY, halfD], [halfW, plateY, halfD]], [[-halfW, plateY, -halfD], [-0.6, plateY, -halfD]], [[halfW, plateY, -halfD], [halfW, plateY, 0]], [[-halfW, plateY, -halfD], [-halfW, plateY, halfD]]]) addBeam(mesh, { from: a, to: b, width: 0.16, height: 0.18, bevel: 0.022, color: sc() });
  addBeam(mesh, { from: [-halfW, floorY + 1.55, halfD], to: [halfW, floorY + 1.55, halfD], width: 0.12, height: 0.14, bevel: 0.018, color: sc() });
  addBeam(mesh, { from: [halfW, floorY + 1.55, -halfD], to: [halfW, floorY + 1.55, -halfD + 0.6], width: 0.12, height: 0.14, bevel: 0.018, color: sc() });
  const stud = (x, z, w = 0.14) => addBox(mesh, { center: [x, floorY + LAYOUT.storey / 2, z], size: [w, LAYOUT.storey, w], bevel: 0.018, color: sc(), basis: eulerBasis([0, w === 0.14 && Math.abs(x) === halfW ? 0 : 0, 0]) });
  for (const x of [-3, -1.2, -0.62, 0.62, 1.2, 2.0, 2.35]) stud(x, halfD);
  for (const z of [-1.35, 0.35, 2.0]) addBox(mesh, { center: [halfW, floorY + LAYOUT.storey / 2, z], size: [0.14, LAYOUT.storey, 0.14], bevel: 0.018, color: sc() });
  for (const z of [-1, 0, 1]) stud(-halfW, z);
  addBeam(mesh, { from: [-2.92, floorY + 0.1, halfD], to: [-1.2, wallTop - 0.12, halfD], width: 0.1, height: 0.12, bevel: 0.018, color: sc() });
  addBeam(mesh, { from: [2.92, floorY + 0.1, halfD], to: [0.7, wallTop - 0.12, halfD], width: 0.1, height: 0.12, bevel: 0.018, color: sc() });
  addBeam(mesh, { from: [halfW, floorY + 0.1, -1.9], to: [halfW, wallTop - 0.12, 0.3], width: 0.1, height: 0.12, bevel: 0.018, color: sc() });
  // roof skeleton: ridge along Z + 8 rafter pairs + 2 purlins per slope + battens
  const ridgeY = ridgeTop - 0.22, xEave = 4.02, yEave = wallTop - 0.24;
  addBeam(mesh, { from: [0, ridgeY, -2.5], to: [0, ridgeY, 2.5], width: 0.16, height: 0.20, bevel: 0.024, color: vary(P.timber, rnd, 0.05) });
  const slopeY = (x) => ridgeY + (yEave - ridgeY) * (Math.abs(x) / xEave);
  for (let i = 0; i < 8; i += 1) {
    const z = -2.45 + i * (4.9 / 7);
    for (const sx of [-1, 1]) addBeam(mesh, { from: [sx * 0.06, ridgeY - 0.06, z], to: [sx * xEave, yEave, z], width: 0.09, height: 0.13, bevel: 0.018, color: vary(P.timberLight, rnd, 0.06), up: [0, 0, 1] });
  }
  for (const frac of [0.34, 0.68]) for (const sx of [-1, 1]) { const x = sx * xEave * frac, y = slopeY(x) + 0.06; addBeam(mesh, { from: [x, y, -2.48], to: [x, y, 2.48], width: 0.08, height: 0.09, bevel: 0.012, color: vary(P.timber, rnd, 0.05) }); }
  for (const sx of [-1, 1]) for (let k = 1; k <= 4; k += 1) { const x = sx * xEave * k * 0.2, y = slopeY(x) + 0.125; addBeam(mesh, { from: [x, y, -2.46], to: [x, y, 2.46], width: 0.05, height: 0.05, bevel: 0.008, color: vary(P.plankPale, rnd, 0.06) }); }
  // tiled patch: back-left quarter of the roof already laid
  K(mesh, 'Roof_RoundTiles_6x4', { x: 0, y: wallTop + 0.06, z: roofZOff }, (col, mat, c) => fresh(tint(col, mat, c), mat, c), { filter: (c) => c[2] < 2.35 && c[0] < 0.4 });
  // back gable truss
  addBeam(mesh, { from: [-halfW - 0.15, wallTop + 0.05, -halfD], to: [0, ridgeY - 0.05, -halfD], width: 0.1, height: 0.14, bevel: 0.02, color: sc(), up: [0, 0, 1] });
  addBeam(mesh, { from: [halfW + 0.15, wallTop + 0.05, -halfD], to: [0, ridgeY - 0.05, -halfD], width: 0.1, height: 0.14, bevel: 0.02, color: sc(), up: [0, 0, 1] });
  addBox(mesh, { center: [0, wallTop + 1.75, -halfD], size: [0.12, 3.5, 0.12], bevel: 0.018, color: sc() });
  // scaffold along the front (3 bays, 2 lifts) + ladder
  const scZ = halfD + 0.85, post = (x, y0, h) => addBox(mesh, { center: [x, y0 + h / 2, scZ], size: [0.09, h, 0.09], bevel: 0.014, color: vary(P.plankPale, rnd, 0.07) });
  for (const x of [-2.9, -1.0, 0.9, 2.9]) post(x, 0, 5.2);
  for (const y of [1.65, 3.25, 4.95]) for (const dz of [-0.055, 0.055]) addBeam(mesh, { from: [-3.0, y, scZ + dz], to: [3.0, y, scZ + dz], width: 0.055, height: 0.09, bevel: 0.012, color: vary(P.plankPale, rnd, 0.06) });
  for (let i = 0; i < 6; i += 1) addBox(mesh, { center: [-1.9 + i * 0.44, 3.34, scZ], size: [0.4, 0.05, 0.62], bevel: 0.012, color: vary(i % 2 ? P.plankPale : P.timberLight, rnd, 0.07) });
  for (let i = 0; i < 4; i += 1) addBox(mesh, { center: [1.1 + i * 0.44, 5.04, scZ], size: [0.4, 0.05, 0.62], bevel: 0.012, color: vary(i % 2 ? P.timberLight : P.plankPale, rnd, 0.07) });
  addBeam(mesh, { from: [-2.9, 0.25, scZ], to: [-1.0, 1.65, scZ], width: 0.055, height: 0.09, bevel: 0.012, color: vary(P.plankPale, rnd, 0.06), up: [0, 0, 1] });
  addBeam(mesh, { from: [2.9, 0.25, scZ], to: [0.9, 1.65, scZ], width: 0.055, height: 0.09, bevel: 0.012, color: vary(P.plankPale, rnd, 0.06), up: [0, 0, 1] });
  { const lx0 = -3.95, lx1 = -3.3, lz0 = scZ + 0.75, lz1 = scZ + 0.05, ya = 0.02, yb = 3.3;
    for (const off of [-0.22, 0.22]) addBeam(mesh, { from: [lx0 + off, ya, lz0], to: [lx1 + off, yb, lz1], width: 0.055, height: 0.075, bevel: 0.01, color: vary(P.timber, rnd, 0.06) });
    for (let r = 1; r <= 8; r += 1) { const t = r / 9; addBeam(mesh, { from: [lx0 + (lx1 - lx0) * t - 0.22, ya + (yb - ya) * t, lz0 + (lz1 - lz0) * t], to: [lx0 + (lx1 - lx0) * t + 0.22, ya + (yb - ya) * t, lz0 + (lz1 - lz0) * t], width: 0.04, height: 0.045, bevel: 0.008, color: vary(P.timber, rnd, 0.06), up: [0, 0, 1] }); } }
  // material stacks: timber (left rear), cut stone blocks, bricks, mortar tub, barrels, trestle
  for (let i = 0; i < 4; i += 1) for (let j = 0; j < 2 - (i > 1 ? 1 : 0); j += 1) addBeam(mesh, { from: [-2.55 + j * 0.2, 0.09 + i * 0.13, -1.9], to: [-0.55 + j * 0.2, 0.09 + i * 0.13, -1.5], width: 0.17, height: 0.115, bevel: 0.018, color: vary(i % 2 ? P.timberLight : P.plankPale, rnd, 0.07), up: [1, 0, 0] });
  addRubblePile(mesh, rnd, { cx: 1.05, cz: -1.55, rx: 0.7, rz: 0.5, count: 8, yMax: 0.45, big: 0.34, small: 0.15, darken: 0.02, palette: P });
  for (let r = 0; r < 4; r += 1) for (let k = 0; k < 3 - (r % 2); k += 1) addStone(mesh, rnd, { center: [-4.6 + (r % 2 ? 0.18 : 0), 0.065 + r * 0.125, -0.5 + k * 0.26], size: [0.32, 0.12, 0.24], color: mixc(P.brick, P.brickLight, rnd() * 0.4), rotY: (rnd() - 0.5) * 8, bevel: 0.022, palette: P });
  addBarrel(mesh, rnd, 2.15, 2.7, { r: 0.3, h: 0.5, rot: 0.3, palette: P });
  addLathe(mesh, { x: 2.15, y: 0.5, z: 2.7, sides: 12, profile: [[0.26, 0], [0.27, 0.03]], colFn: () => hex('#9a9488'), capTop: true, capBottom: false });
  addBox(mesh, { center: [1.0, 0.72, halfD + 0.5], size: [1.5, 0.07, 0.3], bevel: 0.018, color: vary(P.plankPale, rnd, 0.06), basis: eulerBasis([0, 10, 0]) });
  addBeam(mesh, { from: [0.4, 0.02, halfD + 0.46], to: [0.6, 0.72, halfD + 0.5], width: 0.06, height: 0.08, bevel: 0.012, color: P.timber, up: [0, 0, 1] });
  addBeam(mesh, { from: [1.6, 0.02, halfD + 0.46], to: [1.4, 0.72, halfD + 0.5], width: 0.06, height: 0.08, bevel: 0.012, color: P.timber, up: [0, 0, 1] });
  // anvil already set on its log outside (smith is ready before the walls are)
  addAnvilLog(mesh, rnd, 3.95, 2.75, { rotY: 24 });
  return {
    mesh, height: ridgeTop,
    colliders: [
      { center: [-2.0, 2.0, -halfD], size: [2.2, 4.0, 0.5] },        // back wall (built bays)
      { center: [-halfW, 2.0, 0.3], size: [0.5, 4.0, 3.6] },        // left wall framing + stack
      { center: [stackX, 1.6, stackZ + 0.35], size: [1.85, 3.2, 2.2] }, // forge stack foundation blocks
      { center: [halfW, 2.0, 1.0], size: [0.5, 4.0, 2.4] },         // right wall front bay (built)
      { center: [halfW, 2.0, -1.3], size: [0.5, 4.0, 2.4] },        // right wall rear framing
      { center: [0.0, 1.0, halfD + 0.85], size: [6.0, 2.0, 1.0] },  // front scaffold
    ],
  };
}

// ── emit ─────────────────────────────────────────────────────────────────────────────────────
const stateOrder = NO_LOD ? ['under_construction', 'intact', 'damaged', 'destroyed'] : ['under_construction', 'intact', 'damaged', 'destroyed'];
await emitAsset({
  assetId: ASSET_ID, stateOrder, lodDist: 45.0, roughness: 0.80, budget: 15000,
  builders: { under_construction: buildUnderConstruction, intact: buildIntact, damaged: buildDamaged, destroyed: buildDestroyed },
  meta: {
    name: 'Forge', door_direction: '+Z',
    footprint: { width: 9.1, depth: 6.6, wall_w: 6.0, wall_d: 4.0, note: 'wall rectangle 6.0 x 4.0 m (halfW 3, halfD 2); bounds include the external forge stack on -X (to ~-4.7), anvil log/quench trough/workbench on +X (to ~+4.6) and the front scaffold/steps (+Z to ~+3.4). Main roof overhang 8.24 x 4.99 m.' },
    door_clearance: { x_min: -0.58, x_max: 0.58, z: 2.0, height: 2.3, note: 'walkable door opening on the +Z face, centre x=0; steps in front are 0-0.3 m high (no collider)' },
    region_tag: 'temperate_village', role: 'smithing / forging station', states_swap_in_place: true,
    identity: { chimney_stack_height_m: LAYOUT.stackTop, stack_xy: [stackX, stackZ], furnace_mouth_z: 1.3, anvil_xy: [3.95, 2.75], workbench_xy: [4.05, -0.95], quench_trough_xy: [4.30, 0.85], window_glow: '#f2a23c', forge_ember: '#ff7a2a' },
    source_packs: ['Medieval Village MegaKit (Quaternius, CC0)', 'Fantasy Props MegaKit (Quaternius, CC0): Workbench, Bucket_Metal'],
  },
});
