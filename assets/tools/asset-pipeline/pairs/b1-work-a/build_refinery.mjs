#!/usr/bin/env node
// build_refinery.mjs — Pair B (Work) Wave 1: AETHER REFINERY (6 x 6 m brick refinery hall with two external
// copper / iron stills on fired masonry pedestals, pipe bridges up to a roof-ridge aether-crystal converter
// at ~9.8 m, front crystal hopper, ore crates and barrels).
// Four swap-in-place states (under_construction, intact, damaged, destroyed) + authored far LOD.
//
//   Usage (from anywhere):  node assets/tools/asset-pipeline/pairs/b1-work-a/build_refinery.mjs [--no-lod]
//
// ── WHERE TO EDIT (looks live here) ───────────────────────────────────────────────────────────
//   * PALETTE block `P` ............ colours (sRGB hex → linear)
//   * kitTint options .............. per-state roof grade, window glow (`glass`), scorch
//   * shape builders ............... buildStillPedestal, addStill, addStillPipes, addConverter,
//                                    addHopper, addRoofTrim, addRefinerySign, addShell + the four states
// ── DO NOT EDIT (math / contract) ────────────────────────────────────────────────────────────
//   LAYOUT numbers, collider arrays, emitAsset call, LOD pass, gltfpack flags / lib_pair signatures.
import {
  PAL, L, LOD, isLod1, ColourMesh, hex, mixc, scalec, clampc, clamp01, smooth, pick, vary,
  hash3, rng, eulerBasis, DEG, vadd, vsub, vmul, vlen, vnorm, vlerp, addBox, addBeam, addBlob, addSpike,
  addCrystal, addTube, addKit, kitTris, addProp, kitTint, scorchAt, charTint, addLathe, addDiamond, addStone,
  addRubblePile, addBarrel, addGlassPane, addCrystalCluster, addPipe, addVat, addPlinth, addPostsAndBeams, emitAsset,
} from './lib_pair.mjs';

const ASSET_ID = 'refinery';
const NO_LOD = process.argv.includes('--no-lod');

// ── LAYOUT (metres; pivot on the ground at footprint centre; door faces +Z) ──────────────────
const LAYOUT = {
  halfW: 3.0, halfD: 3.0, floorY: 0.30, storey: 3.12,
  get wallTop() { return this.floorY + this.storey; },        // 3.42
  roofRise: 4.89, roofDrop: 0.78, roofHalfSpan: 4.12,         // MegaKit Roof_RoundTiles_6x6 extents
  roofZOff: -0.075,                                           // kit roof z -3.94..4.09 → centred on the 6 m walls
  get ridgeTop() { return this.wallTop + this.roofRise; },    // 8.31
  stillX: 3.6, stillZ: -1.2, stillR: 1.05, stillH: 6.0, stillY0: 2.05,
  hopperX: 1.95, hopperZ: 3.62,
  doorX: 0.0,
};
const { halfW, halfD, floorY, wallTop, ridgeTop, roofZOff, stillX, stillZ, stillR, stillH, stillY0, hopperX, hopperZ, doorX } = LAYOUT;
const roofY = (x) => ridgeTop - ((ridgeTop - (wallTop - LAYOUT.roofDrop)) / LAYOUT.roofHalfSpan) * Math.abs(x);

// ── STYLE / PALETTE (sRGB hex → linear) ──────────────────────────────────────────────────────
const P = {
  ...PAL,
  roofTile: hex('#5a3e32'), roofTileDark: hex('#30201a'), moss: hex('#56604c'),
  brick: hex('#7a4a32'), brickDark: hex('#502e1e'), brickLight: hex('#8e5a3c'),
  windowGlow: hex('#9fe6ff'),
  stillGlow: hex('#ffb347'), stillCore: hex('#ffe08a'),
  ember: hex('#ff7a2a'), emberDeep: hex('#c43e12'),
  aether: [hex('#1f2f78'), hex('#3a78e8'), hex('#8ee6ff'), hex('#f4fdff')],
  aetherViolet: [hex('#311a6e'), hex('#7a45d4'), hex('#c79eff'), hex('#fbf2ff')],
  aetherGlow: hex('#8feaff'),
  verdigris: hex('#4f8a7c'), verdigrisLight: hex('#73a99a'),
  signBg: hex('#2f6f66'), signCream: hex('#e0d3b4'),
  ore: [hex('#423e46'), hex('#514b55'), hex('#37343c'), hex('#2c2a31')],
};

// ── helpers ──────────────────────────────────────────────────────────────────────────────────
const K = (mesh, name, place, tint, extra = {}) => addKit(mesh, name, place, { colorFn: tint, ...extra });
function addKitCustom(mesh, name, fn, colorFn) {
  for (const t of kitTris(name)) {
    const [a, b, c] = t.p.map(fn);
    mesh.tri(a, b, c, colorFn(t.c, t.mat, vmul(vadd(vadd(a, b), c), 1 / 3)));
  }
}
function mulB(A, B) { return A.map((row) => [0, 1, 2].map((j) => row[0] * B[0][j] + row[1] * B[1][j] + row[2] * B[2][j])); }
const rotP = (B, p) => [B[0][0] * p[0] + B[0][1] * p[1] + B[0][2] * p[2], B[1][0] * p[0] + B[1][1] * p[1] + B[1][2] * p[2], B[2][0] * p[0] + B[2][1] * p[1] + B[2][2] * p[2]];
/** Build into a sub-mesh, then rotate by basis B and translate to origin (for leaning vats, fallen rings). */
function withTransform(mesh, B, origin, build) {
  const sub = new ColourMesh();
  build(sub);
  for (const t of sub.tris) {
    const v = t.v.map((p) => { const q = rotP(B, p); return [q[0] + origin[0], q[1] + origin[1], q[2] + origin[2]]; });
    mesh.tri(v[0], v[1], v[2], t.c[0]);
  }
}
const beam = (mesh, a, b, w, h, color, up = [0, 1, 0], bevel = 0.018) => addBeam(mesh, { from: a, to: b, width: w, height: h, bevel, color, up });
const timer = (rnd, k = 0) => vary(mixc(P.timber, P.timberDark, k), rnd, 0.07);

// ═════════════════════════════════════════════════════════════════════════════════════════════
// STILL PEDESTAL (fired masonry base for a vat; variants: full | stub | foot)
// ═════════════════════════════════════════════════════════════════════════════════════════════
function buildStillPedestal(mesh, rnd, x, z, { variant = 'full', glow = true, soot = 0, seed = 1 } = {}) {
  const half = 1.02, courseH = 0.62;
  const courses = variant === 'stub' ? 2 : variant === 'foot' ? 1 : 3;
  const coreTop = variant === 'stub' ? 0.95 : variant === 'foot' ? 0.55 : 2.02;
  addBox(mesh, { center: [x, coreTop / 2, z], size: [1.62, coreTop, 1.62], bevel: 0, color: mixc(P.mortar, P.soot, 0.35 + soot * 0.3) });
  for (let i = 0; i < courses; i += 1) {
    const yc = i * courseH + courseH / 2;
    const sootC = clamp01(soot + (variant === 'stub' ? 0.45 : 0) + (1 - i / 3) * 0.12);
    const courseC = (j) => {
      let t = mixc(P.brickDark, P.brick, 0.34 + 0.26 * hash3(seed + i * 3.1, j * 1.7, 2.3));
      t = mixc(t, P.stone[4], 0.18 * hash3(seed + j, i * 2.1, 4.2));
      return mixc(vary(t, rnd, 0.08), P.soot, sootC * (0.42 + 0.26 * rnd()));
    };
    if (variant === 'stub' && i === 1) {
      // ragged broken top course: 4 corner blocks of varying height
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const hh = 0.18 + 0.36 * hash3(seed + sx * 2.1, sz * 3.3, 4.7);
        const c = courseC(sx + sz * 2);
        addBox(mesh, { center: [x + sx * 0.45, i * courseH + hh / 2, z + sz * 0.45], size: [0.76, hh, 0.76], bevel: 0.03, color: c, edgeColor: clampc(scalec(c, 1.1)), basis: eulerBasis([(rnd() - 0.5) * 18, rnd() * 8, (rnd() - 0.5) * 18]) });
      }
    } else {
      const span = half * 2;
      if (i === 2) {
        // top course split in two for a visible masonry bond
        for (const s of [-1, 1]) {
          const c = courseC(s);
          addBox(mesh, { center: [x + s * span * 0.25, yc, z + (rnd() - 0.5) * 0.03], size: [span * 0.49, courseH * 0.91, span * (0.95 + rnd() * 0.05)], bevel: 0.036, color: c, edgeColor: clampc(scalec(c, 1.1)) });
        }
      } else {
        const c = courseC(i);
        addBox(mesh, { center: [x + (rnd() - 0.5) * 0.03, yc, z + (rnd() - 0.5) * 0.03], size: [span * (0.95 + rnd() * 0.05), courseH * 0.91, span * (0.95 + rnd() * 0.05)], bevel: 0.036, color: c, edgeColor: clampc(scalec(c, 1.1)) });
      }
      // corner quoin, soot-graded close in value (bevel-free so it reads as a set block)
      const sxq = i % 2 ? 1 : -1, szq = i % 4 < 2 ? 1 : -1;
      const qc = mixc(mixc(vary(mixc(P.stone[4], P.brickDark, 0.72), rnd, 0.05), P.soot, sootC * 0.55), P.brick, 0.25);
      addBox(mesh, { center: [x + sxq * (half - 0.12), yc, z + szq * (half - 0.12)], size: [0.34, courseH * 0.86, 0.34], bevel: 0, color: qc, edgeColor: clampc(scalec(qc, 1.08)) });
    }
    if (i > 0 && variant !== 'stub') {
      // recessed mortar band between courses
      const mt = mixc(mixc(P.mortar, P.ash, 0.2 + 0.4 * hash3(seed + i * 7.1, 2.3, 1.9)), P.soot, 0.35 + 0.3 * hash3(seed + i * 2.7, 5.1, 3.3));
      addBox(mesh, { center: [x, i * courseH - 0.012, z], size: [half * 2 - 0.03, 0.05, half * 2 - 0.03], bevel: 0, color: mt });
    }
  }
  // bevelled stone cap + iron collar under the vat (full / damaged pedestals)
  if (variant !== 'stub' && variant !== 'foot') {
    const capC = mixc(mixc(vary(P.stone[1], rnd, 0.05), P.brickDark, 0.22), P.soot, 0.16 + soot * 0.5);
    addBox(mesh, { center: [x, courses * courseH + 0.05, z], size: [2.14, 0.16, 2.14], bevel: 0.04, color: capC, edgeColor: scalec(P.stone[2], 1.05) });
    addBox(mesh, { center: [x, courses * courseH + 0.17, z], size: [1.82, 0.12, 1.82], bevel: 0.025, color: mixc(P.iron, P.soot, soot * 0.4), edgeColor: P.ironLight });
  }
  // firebox arch on the front (+Z) face
  if (variant !== 'foot') {
    const fz = z + half + 0.01;
    addBox(mesh, { center: [x, 0.74, fz + 0.015], size: [0.78, 0.82, 0.04], bevel: 0, color: P.soot });
    if (glow && variant !== 'stub') {
      const yb = 0.36, yt = 1.12, x0b = x - 0.36, x1b = x + 0.36, zf = fz + 0.075;
      const cBot = mixc(P.stillCore, P.stillGlow, 0.4), cMid = P.ember, cTop = P.emberDeep;
      mesh.tri([x0b, yb, zf], [x1b, yb, zf], [x1b, yt, zf], [cBot, cBot, cTop]);
      mesh.tri([x0b, yb, zf], [x1b, yt, zf], [x0b, yt, zf], [cBot, cTop, cTop]);
      addBlob(mesh, { center: [x, 0.46, zf + 0.03], radii: [0.3, 0.13, 0.12], seg: 7, rings: 4, color: P.stillCore, colorFn: (p, n) => mixc(P.stillCore, cMid, clamp01(0.5 - n[1] * 0.6)) });
      if (!isLod1()) for (const ox of [-0.2, 0.2]) addBox(mesh, { center: [x + ox, 0.74, zf + 0.02], size: [0.05, 0.76, 0.04], bevel: 0, color: P.iron });
      // warm spill on the ground in front of the firebox
      const s1 = mixc(P.ember, P.soot, 0.62), s2 = mixc(P.emberDeep, P.soot, 0.85);
      mesh.tri([x - 0.55, 0.02, fz + 0.15], [x + 0.55, 0.02, fz + 0.15], [x + 0.75, 0.02, fz + 0.85], s1);
      mesh.tri([x - 0.55, 0.02, fz + 0.15], [x + 0.75, 0.02, fz + 0.85], [x - 0.75, 0.02, fz + 0.85], s2);
    } else {
      addBox(mesh, { center: [x, 0.74, fz + 0.05], size: [0.74, 0.78, 0.05], bevel: 0, color: P.soot });
    }
    const lintC = mixc(vary(P.stone[1], rnd, 0.06), P.soot, 0.32 + soot * 0.4);
    addBox(mesh, { center: [x, 1.26, fz + 0.13], size: [1.2, 0.22, 0.3], bevel: 0.035, color: lintC, edgeColor: scalec(P.stone[3], 1.08) });
    addBox(mesh, { center: [x, 0.22, fz + 0.22], size: [1.34, 0.14, 0.48], bevel: 0.03, color: mixc(P.stoneDark, P.soot, 0.42), edgeColor: scalec(P.stone[1], 1.0) });
  }
  if (variant === 'foot') {
    for (let k = 0; k < 4; k += 1) addStone(mesh, rnd, { center: [x + (rnd() - 0.5) * 1.1, 0.09 + rnd() * 0.05, z + 0.9 + rnd() * 0.3], size: [0.3, 0.16, 0.24], color: mixc(P.brick, P.stone[4], 0.4), rotY: rnd() * 60, bevel: 0.026, palette: P });
  }
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// STILL VAT (sub-mesh so it can lean; bands, patina, nozzle, hatch, crack seams)
// ═════════════════════════════════════════════════════════════════════════════════════════════
function addStill(mesh, rnd, { x = stillX, z = stillZ, body = 'copper', variant = 'full', y0 = stillY0, h = stillH, broken = 0, tiltX = 0, tiltZ = 0, soot = 0, glow = true, pedestal = 'full', seed = 1 } = {}) {
  buildStillPedestal(mesh, rnd, x, z, { variant: pedestal, glow, soot, seed });
  const sub = new ColourMesh();
  addVat(sub, rnd, { x: 0, y: 0, z: 0, r: stillR, h, sides: 14, palette: P, body, broken, bands: false, dome: true, soot, cap: true });
  if (!isLod1()) {
    const topY = h * 1.055;
    if (!broken) {
      // copper/iron nozzle + valve flange at the dome top (reaches ~8.6 m)
      addLathe(sub, { x: 0, y: topY - 0.03, z: 0, sides: 8, profile: [[0.25, 0], [0.29, 0.08], [0.24, 0.2], [0.31, 0.26], [0.31, 0.33]], colFn: (b, i) => (b >= 3 || b === 0 ? P.iron : i % 2 ? P.copperLight : P.copper) });
    }
    const maxRingY = broken ? h * (1 - broken) - 0.2 : h * 0.9;
    // thin strap bands (2-point lathe rings: cheap, strong read) + patina drip band on copper
    const bandCol = body === 'copper' ? [P.copperDark, P.copperLight] : [P.iron, P.ironLight];
    for (const frac of [0.17, 0.62]) {
      const ry = h * frac; if (ry > maxRingY - 0.2) continue;
      addLathe(sub, { x: 0, y: ry, z: 0, sides: 14, profile: [[stillR * 1.032, 0], [stillR * 1.045, 0.09]], colFn: (b, i) => (i % 2 ? bandCol[1] : bandCol[0]), capTop: false, capBottom: false });
    }
    if (body === 'copper') {
      for (const [frac, col] of [[0.33, mixc(P.verdigris, P.copperDark, 0.4)], [0.48, P.verdigris]]) {
        const ry = h * frac; if (ry > maxRingY - 0.25) continue;
        addLathe(sub, { x: 0, y: ry, z: 0, sides: 14, profile: [[stillR * 1.012, 0], [stillR * 1.008, 0.2]], colFn: (b, i) => (i % 3 === 0 ? scalec(col, 0.82) : col), capTop: false, capBottom: false });
      }
    }
    if (!broken) {
      // sight-glass hatch on the front (+Z) of the still
      const hy = h * 0.38;
      addBox(sub, { center: [0, hy, stillR + 0.02], size: [0.42, 0.58, 0.12], bevel: 0.03, color: P.iron, edgeColor: P.ironLight });
      addBox(sub, { center: [0, hy, stillR + 0.075], size: [0.25, 0.39, 0.06], bevel: 0, color: glow ? P.aetherGlow : P.glass, edgeColor: mixc(P.aetherGlow, P.iron, 0.2) });
      addBox(sub, { center: [0, hy + 0.26, stillR + 0.09], size: [0.48, 0.06, 0.05], bevel: 0, color: P.copperLight });
    } else {
      // crack seams across the skin of a damaged / broken still
      for (let k = 0; k < 3; k += 1) {
        const cy = h * (0.14 + 0.11 * k);
        const ang = -0.55 + k * 0.42;
        const cx = Math.sin(ang) * (stillR + 0.025), cz = Math.cos(ang) * (stillR + 0.025);
        addBox(sub, { center: [cx, cy, cz], size: [0.065, 0.72 - k * 0.12, 0.05], bevel: 0.008, color: mixc(P.soot, P.copperDark, 0.35), basis: eulerBasis([(k - 1) * 8, ang / DEG, 26 - k * 18]) });
      }
    }
  }
  const B = eulerBasis([tiltX, 0, tiltZ]);
  for (const t of sub.tris) {
    const v = t.v.map((p) => { const q = rotP(B, p); return [q[0] + x, q[1] + y0, q[2] + z]; });
    mesh.tri(v[0], v[1], v[2], t.c[0]);
  }
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// PIPES + ROOF-RIDGE CRYSTAL CONVERTER
// ═════════════════════════════════════════════════════════════════════════════════════════════
function addStillPipes(mesh, rnd, { mode = 'intact' } = {}) {
  const topY = stillY0 + stillH * 1.055; // 8.38 (nozzle ~8.66)
  const yA = topY + 0.2;
  if (mode === 'intact' || mode === 'damaged') {
    // left copper feed line (intact in both states)
    addPipe(mesh, [[-stillX, yA, stillZ], [-stillX, 9.08, stillZ], [-stillX + 0.24, 9.45, stillZ + 0.06], [-stillX + 0.65, 9.6, stillZ + 0.18]], 0.135, P.copperLight, { sides: 7, flange: true, flangeColor: P.iron, colorAlt: P.copper });
    addPipe(mesh, [[-stillX + 0.65, 9.6, stillZ + 0.18], [-2.0, 9.5, stillZ + 0.48], [-1.0, 9.36, stillZ + 0.86], [-0.55, 9.33, stillZ + 1.1]], 0.125, P.copper, { sides: 7, flange: true, flangeColor: P.iron, colorAlt: P.copperLight });
    // suspension struts from converter cradle to pipes
    addBeam(mesh, { from: [-0.44, ridgeTop + 0.42, -0.2], to: [-2.0, 9.46, stillZ + 0.48], width: 0.065, height: 0.07, bevel: 0.012, color: P.copperDark });
    addBeam(mesh, { from: [0.44, ridgeTop + 0.42, -0.2], to: [2.0, 9.46, stillZ + 0.52], width: 0.07, height: 0.075, bevel: 0.012, color: P.iron });
  }
  if (mode === 'intact') {
    // right iron feed line
    addPipe(mesh, [[stillX, yA, stillZ], [stillX, 9.1, stillZ + 0.05], [stillX - 0.24, 9.48, stillZ + 0.14], [stillX - 0.68, 9.62, stillZ + 0.26]], 0.15, P.iron, { sides: 7, flange: true, flangeColor: P.ironLight, colorAlt: P.ironLight });
    addPipe(mesh, [[stillX - 0.68, 9.62, stillZ + 0.26], [2.0, 9.5, stillZ + 0.54], [1.0, 9.36, stillZ + 0.92], [0.55, 9.33, stillZ + 1.12]], 0.14, P.ironLight, { sides: 7, flange: true, flangeColor: P.iron, colorAlt: P.iron });
  } else if (mode === 'damaged') {
    // snapped right line: short torn stub rising from the broken rim of the leaning still
    addPipe(mesh, [[stillX + 0.28, 6.0, stillZ + 0.12], [stillX + 0.4, 6.45, stillZ + 0.16], [stillX + 0.44, 6.85, stillZ + 0.2]], 0.15, P.iron, { sides: 7, flange: true, flangeColor: P.ironLight, colorAlt: P.ironLight });
    addSpike(mesh, { at: [stillX + 0.44, 6.85, stillZ + 0.2], dir: [0.55, 0.75, 0.35], len: 0.32, r: 0.14, sides: 5, color: P.charMid });
    // dangling length from the converter, draped down onto the roof shingles (attached, not floating)
    addPipe(mesh, [[0.5, 9.26, -0.1], [0.75, 8.8, -0.28], [0.92, 8.1, -0.4], [1.02, 7.45, -0.48], [1.08, 6.9, -0.54]], 0.14, P.ironLight, { sides: 7, flange: true, flangeColor: P.iron, colorAlt: P.iron });
    addSpike(mesh, { at: [1.08, 6.9, -0.54], dir: [0.55, -0.6, -0.4], len: 0.28, r: 0.13, sides: 5, color: P.charMid });
    // fallen snapped section on the ground near the right front corner
    addPipe(mesh, [[2.35, 0.16, 1.55], [3.1, 0.26, 1.0], [3.85, 0.17, 0.35]], 0.14, P.ironLight, { sides: 7, flange: true, flangeColor: P.iron, colorAlt: P.iron });
  } else if (mode === 'destroyed') {
    // all feed lines down: draped over the collapsed roof panel / front rubble (clear of the tiles)
    addPipe(mesh, [[-2.0, 0.76, 2.4], [-1.0, 0.9, 1.9], [0.2, 1.04, 2.4], [1.2, 1.16, 2.6]], 0.135, P.copperLight, { sides: 7, flange: true, flangeColor: P.iron, colorAlt: P.copper });
    addPipe(mesh, [[0.3, 1.02, -1.8], [1.2, 1.14, -1.0], [2.1, 1.26, -0.2], [2.8, 1.34, 0.7]], 0.125, P.copper, { sides: 7, flange: true, flangeColor: P.iron, colorAlt: P.copperLight });
    addPipe(mesh, [[-2.5, 0.7, 1.8], [-1.8, 0.78, 1.0], [-0.9, 0.89, 0.2], [-0.2, 0.97, -0.5]], 0.15, P.iron, { sides: 7, flange: true, flangeColor: P.ironLight, colorAlt: P.ironLight });
    addPipe(mesh, [[3.2, 0.47, 2.9], [2.5, 0.72, 2.75], [1.7, 0.97, 2.5], [0.9, 1.08, 2.2]], 0.14, P.ironLight, { sides: 7, flange: true, flangeColor: P.iron, colorAlt: P.iron });
  }
}

function addConverter(mesh, rnd, { mode = 'full' } = {}) {
  const by = ridgeTop;
  if (mode === 'wreck') {
    // toppled converter cradle / coil rings on the rubble mound + twisted brackets
    withTransform(mesh, eulerBasis([74, 24, 16]), [0.5, 0.74, 0.4], (sub) => {
      addLathe(sub, { x: 0, y: 0, z: 0, sides: 14, profile: [[0.62, 0], [0.68, 0.05], [0.68, 0.12], [0.62, 0.17]], colFn: (b, i) => (i % 2 ? P.copper : P.copperDark), capTop: false, capBottom: false });
    });
    withTransform(mesh, eulerBasis([66, -32, 14]), [-0.62, 0.46, -0.5], (sub) => {
      addLathe(sub, { x: 0, y: 0, z: 0, sides: 12, profile: [[0.44, 0], [0.5, 0.04], [0.5, 0.1], [0.44, 0.14]], colFn: (b, i) => (i % 2 ? P.verdigris : P.copperDark), capTop: false, capBottom: false });
    });
    addBeam(mesh, { from: [-1.55, 0.52, 0.35], to: [0.35, 0.82, -0.55], width: 0.1, height: 0.11, bevel: 0.02, color: mixc(P.copperDark, P.char, 0.55) });
    addBeam(mesh, { from: [0.75, 0.62, -0.8], to: [1.85, 0.4, -0.25], width: 0.09, height: 0.1, bevel: 0.018, color: mixc(P.iron, P.char, 0.5) });
    addBox(mesh, { center: [0.72, 0.64, 0.85], size: [1.15, 0.26, 1.35], bevel: 0.035, color: mixc(P.copperDark, P.char, 0.45), basis: eulerBasis([14, 38, -8]) });
    return;
  }
  // straddle cradle on the ridge
  addBox(mesh, { center: [0, by + 0.15, 0], size: [1.35, 0.3, 1.55], bevel: 0.035, color: mixc(P.copperDark, P.iron, 0.35), edgeColor: P.copperLight });
  addBox(mesh, { center: [0, by + 0.35, 0], size: [0.95, 0.14, 1.1], bevel: 0.03, color: P.iron, edgeColor: P.ironLight });
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    if (mode === 'frame' && sx * sz > 0) continue; // only two posts installed in the frame state
    addBeam(mesh, { from: [sx * 0.52, by + 0.38, sz * 0.58], to: [sx * 0.34, by + 0.98, sz * 0.38], width: 0.08, height: 0.09, bevel: 0.016, color: mixc(P.copper, P.copperDark, 0.35) });
  }
  // copper coil rings
  addLathe(mesh, { x: 0, y: by + 0.9, z: 0, sides: isLod1() ? 10 : 12, profile: [[0.62, 0], [0.68, 0.05], [0.68, 0.12], [0.62, 0.17]], colFn: (b, i) => (i % 2 ? P.copperLight : P.copper), capTop: false, capBottom: false });
  if (mode === 'full') addLathe(mesh, { x: 0, y: by + 1.06, z: 0, sides: 12, profile: [[0.48, 0], [0.54, 0.04], [0.54, 0.11], [0.48, 0.15]], colFn: (b, i) => (i % 2 ? P.verdigris : P.copperDark), capTop: false, capBottom: false });
  if (mode === 'frame') {
    // raw socket ring only, no crystals / no second coil yet
    addLathe(mesh, { x: 0, y: by + 0.55, z: 0, sides: 10, profile: [[0.38, 0], [0.42, 0.04], [0.42, 0.1], [0.36, 0.12]], colFn: (b, i) => (i % 2 ? P.ironLight : P.iron), capTop: false, capBottom: false });
    return;
  }
  // crystal converter core (top ~9.8–9.95 m)
  addCrystalCluster(mesh, rnd, { x: 0, y: by + 0.55, z: 0, dir: [0, 1, 0], count: isLod1() ? 3 : 5, len: 0.98, r: 0.17, colors: P.aether, spread: 0.38 });
  addCrystalCluster(mesh, rnd, { x: 0.12, y: by + 0.72, z: -0.05, dir: [0.35, 1, 0.18], count: isLod1() ? 1 : 2, len: 0.62, r: 0.115, colors: P.aetherViolet, spread: 0.45 });
  addCrystalCluster(mesh, rnd, { x: -0.15, y: by + 0.68, z: 0.12, dir: [-0.32, 1, 0.2], count: isLod1() ? 1 : 2, len: 0.5, r: 0.1, colors: P.aether, spread: 0.5 });
  // iron braces tying the cradle down the roof slopes + thin copper condensing line to the back gable
  addBeam(mesh, { from: [0, by + 0.26, 0.55], to: [0, by + 0.06, 1.5], width: 0.07, height: 0.08, bevel: 0.014, color: P.iron });
  addBeam(mesh, { from: [0, by + 0.26, -0.55], to: [0, by + 0.06, -1.5], width: 0.07, height: 0.08, bevel: 0.014, color: P.iron });
  if (!isLod1()) addPipe(mesh, [[0, by + 0.3, -0.82], [0, by + 0.24, -1.9], [0, by + 0.12, -2.9], [0, by - 0.4, -3.75]], 0.085, P.copperDark, { sides: 6, flange: true, flangeColor: P.copper, colorAlt: P.copper });
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// FRONT CRYSTAL HOPPER (teal iron-bound funnel on timber legs, glowing ore, crate catcher)
// ═════════════════════════════════════════════════════════════════════════════════════════════
function addHopper(mesh, rnd, { x = hopperX, z = hopperZ, state = 'standing' } = {}) {
  if (state === 'collapsed') {
    // destroyed: buckled legs, toppled panels, spilled crystal load
    for (const [sx, sz, h, lz] of [[-0.55, -0.45, 0.85, 6], [0.55, -0.4, 0.65, -8], [-0.5, 0.42, 0.45, 14]]) {
      addBox(mesh, { center: [x + sx, h / 2, z + sz], size: [0.11, h, 0.11], bevel: 0.02, color: mixc(P.timberDark, P.char, 0.45), basis: eulerBasis([(rnd() - 0.5) * 10, 0, lz]) });
    }
    for (const [dx, dz, ry, rx, col] of [[-0.25, 0.65, 24, 8, mixc(P.verdigris, P.timberDark, 0.55)], [0.55, 0.35, -34, -6, mixc(P.verdigris, P.charMid, 0.4)], [-0.45, -0.35, 62, 5, mixc(P.iron, P.verdigris, 0.35)]]) {
      addBox(mesh, { center: [x + dx, 0.16 + rnd() * 0.1, z + dz], size: [1.05, 0.07, 0.68], bevel: 0.025, color: mixc(vary(col, rnd, 0.08), P.char, 0.28), basis: eulerBasis([rx, ry, (rnd() - 0.5) * 14]) });
    }
    return;
  }
  const sub = new ColourMesh(); // local ground-centre build so damaged can lean the whole bin
  const panelC = mixc(P.verdigris, P.timberDark, 0.52);
  const ironC = mixc(P.iron, P.verdigris, 0.25);
  // 4 legs + cross braces
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    addBox(sub, { center: [sx * 0.56, 0.72, sz * 0.44], size: [0.1, 1.44, 0.1], bevel: 0.02, color: vary(P.timber, rnd, 0.07) });
    addBox(sub, { center: [sx * 0.56, 0.1, sz * 0.44], size: [0.2, 0.2, 0.2], bevel: 0, color: mixc(P.stoneDark, P.charMid, 0.3) });
  }
  for (const sz of [-1, 1]) addBeam(sub, { from: [-0.54, 0.35, sz * 0.44], to: [0.54, 1.05, sz * 0.44], width: 0.055, height: 0.07, bevel: 0, color: vary(P.timberDark, rnd, 0.06), up: [0, 0, 1] });
  // funnel panels (sloped box panels, 4 sides) + rim frame
  addBox(sub, { center: [0, 1.26, 0.4], size: [1.16, 0.7, 0.06], bevel: 0.022, color: panelC, edgeColor: scalec(panelC, 1.2), basis: eulerBasis([-24, 0, 0]) });
  addBox(sub, { center: [0, 1.26, -0.4], size: [1.16, 0.7, 0.06], bevel: 0.022, color: mixc(panelC, P.timberDark, 0.2), basis: eulerBasis([24, 0, 0]) });
  addBox(sub, { center: [0.53, 1.26, 0], size: [0.06, 0.7, 0.98], bevel: 0.022, color: mixc(panelC, P.verdigris, 0.25), basis: eulerBasis([0, 0, 24]) });
  addBox(sub, { center: [-0.53, 1.26, 0], size: [0.06, 0.7, 0.98], bevel: 0.022, color: mixc(panelC, P.timberDark, 0.15), basis: eulerBasis([0, 0, -24]) });
  // iron rim + throat
  for (const [cx, cz, sx, sz] of [[0, 0.54, 1.34, 0.1], [0, -0.54, 1.34, 0.1], [0.61, 0, 0.1, 1.0], [-0.61, 0, 0.1, 1.0]]) addBox(sub, { center: [cx, 1.62, cz], size: [sx, 0.11, sz], bevel: 0.022, color: ironC, edgeColor: P.ironLight });
  addBox(sub, { center: [0, 0.9, 0], size: [0.56, 0.24, 0.5], bevel: 0.03, color: P.iron, edgeColor: P.ironLight });
  // raw crystal charge inside the bin + a catch crate below
  addCrystalCluster(sub, rnd, { x: 0, y: 1.3, z: 0, dir: [0.05, 1, 0.05], count: isLod1() ? 2 : 4, len: 0.52, r: 0.105, colors: P.aether, spread: 0.7 });
  addCrystalCluster(sub, rnd, { x: 0.12, y: 1.32, z: 0.08, dir: [-0.4, 0.9, 0.2], count: 1, len: 0.36, r: 0.08, colors: P.aetherViolet, spread: 0.6 });
  addBox(sub, { center: [0, 0.54, 0], size: [0.72, 0.46, 0.58], bevel: 0.03, color: mixc(P.plankPale, P.copperDark, 0.25), edgeColor: scalec(P.plankPale, 1.05) });
  addCrystalCluster(sub, rnd, { x: 0, y: 0.78, z: 0, dir: [0, 1, 0], count: isLod1() ? 1 : 2, len: 0.3, r: 0.07, colors: P.aether, spread: 0.8 });
  const B = state === 'damaged' ? eulerBasis([2.5, 0, -4.5]) : eulerBasis([0, 0, 0]);
  for (const t of sub.tris) {
    const v = t.v.map((p) => { const q = rotP(B, p); return [q[0] + x, q[1], q[2] + z]; });
    mesh.tri(v[0], v[1], v[2], t.c[0]);
  }
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// ROOF TRIM, GABLE PLAQUE, HANGING SIGN, WINDOWS / DOOR / STEPS
// ═════════════════════════════════════════════════════════════════════════════════════════════
function buildRoofTrim(mesh, rnd, { barge = true, ridge = true, finial = true, burnZ = null } = {}) {
  const yPeak = ridgeTop - 0.12, xEave = 3.98, yEave = wallTop - 0.20, gz = halfD + 0.62;
  for (const sz of [-1, 1]) {
    if (barge) for (const sx of [-1, 1]) {
      const from = [0, yPeak, sz * gz], to = [sx * xEave, yEave, sz * gz];
      let col = vary(P.timberDark, rnd, 0.05);
      if (burnZ !== null) { const mid = vlerp(from, to, 0.5); col = mixc(col, P.char, clamp01(1 - Math.abs(mid[2] - burnZ) / 2.2) * 0.8); }
      addBeam(mesh, { from, to, width: 0.11, height: 0.24, bevel: 0.022, color: col, up: [0, 0, 1] });
    }
    if (finial && !isLod1()) {
      const fz = sz * gz, c = mixc(P.timberDark, P.char, burnZ !== null ? 0.4 : 0);
      addBox(mesh, { center: [0, yPeak + 0.22, fz], size: [0.24, 0.46, 0.16], bevel: 0.03, color: c });
      addSpike(mesh, { at: [0, yPeak + 0.44, fz], dir: [0, 1, 0], len: 0.44, r: 0.09, sides: 6, color: c, tipColor: scalec(c, 1.3) });
    }
  }
  if (!ridge) return;
  if (isLod1()) { addBox(mesh, { center: [0, ridgeTop - 0.05, 0], size: [0.36, 0.17, 7.4], bevel: 0, color: P.roofTileDark }); return; }
  const n = 6, z0 = -3.62, z1 = 3.62;
  for (let i = 0; i < n; i += 1) {
    const z = z0 + (i + 0.5) * ((z1 - z0) / n);
    if (burnZ !== null && Math.abs(z - burnZ) < 1.35) continue;
    const c = vary(i % 2 ? P.roofTileDark : mixc(P.roofTile, P.roofTileDark, 0.35), rnd, 0.08);
    addBox(mesh, { center: [0, ridgeTop - 0.04, z], size: [0.36, 0.17, (z1 - z0) / n + 0.05], bevel: 0.045, color: c, edgeColor: scalec(c, 1.2), basis: eulerBasis([(rnd() - 0.5) * 1.5, 0, 0]) });
  }
}

/** Front gable applied timber + iron plaque with a glowing aether-diamond refinery sigil. */
function addGableTrim(mesh, rnd, { damage = false, gz = halfD + 0.08 } = {}) {
  if (isLod1()) return;
  const gy = wallTop, tc = mixc(vary(P.timberDark, rnd, 0.05), P.char, damage ? 0.35 : 0);
  addBeam(mesh, { from: [0, gy + 0.1, gz], to: [0, gy + 3.35, gz], width: 0.12, height: 0.1, bevel: 0, color: tc, up: [0, 0, 1] });
  for (const sx of [-1, 1]) {
    addBeam(mesh, { from: [sx * 0.05, gy + 2.1, gz], to: [sx * 2.1, gy + 0.35, gz], width: 0.1, height: 0.09, bevel: 0, color: tc, up: [0, 0, 1] });
    addBeam(mesh, { from: [sx * 0.05, gy + 0.95, gz], to: [sx * 1.45, gy + 0.3, gz], width: 0.085, height: 0.08, bevel: 0, color: tc, up: [0, 0, 1] });
  }
  // iron plaque + copper diamond ring with a glowing aether gem at the centre
  const pc = mixc(P.iron, P.char, damage ? 0.55 : 0.1);
  addBox(mesh, { center: [0, gy + 1.62, gz + 0.05], size: [0.72, 0.76, 0.06], bevel: 0.025, color: pc, edgeColor: P.ironLight });
  const ringC = mixc(P.copperLight, P.copper, 0.35);
  for (const s of [-1, 1]) {
    addBox(mesh, { center: [s * 0.19, gy + 1.62, gz + 0.09], size: [0.42, 0.09, 0.045], bevel: 0.015, color: ringC, basis: eulerBasis([0, 0, s * 45]) });
    addBox(mesh, { center: [0, gy + 1.62 + s * 0.2, gz + 0.09], size: [0.3, 0.085, 0.045], bevel: 0.015, color: ringC, basis: eulerBasis([0, 0, s * 45]) });
  }
  addBox(mesh, { center: [0, gy + 1.62, gz + 0.1], size: [0.2, 0.24, 0.05], bevel: 0.02, color: damage ? P.glass : P.aetherGlow, edgeColor: mixc(P.aetherGlow, P.iron, 0.25) });
}

function addRefinerySign(mesh, rnd, x = 0, y = 3.05, z = halfD) {
  // iron bracket arm + hanging board with a painted retort / crystal glyph
  const ax = x - 0.52;
  addBeam(mesh, { from: [ax, y + 0.22, z + 0.02], to: [ax, y + 0.22, z + 0.74], width: 0.055, height: 0.06, bevel: 0.012, color: P.iron });
  addBeam(mesh, { from: [ax, y - 0.12, z + 0.02], to: [ax, y + 0.2, z + 0.44], width: 0.04, height: 0.04, bevel: 0.01, color: P.iron });
  const bc = vary(P.timberLight, rnd, 0.05);
  addBox(mesh, { center: [ax, y - 0.1, z + 0.54], size: [0.72, 0.5, 0.06], bevel: 0.022, color: bc, edgeColor: scalec(bc, 1.2) });
  addBox(mesh, { center: [ax, y - 0.1, z + 0.565], size: [0.6, 0.38, 0.02], bevel: 0, color: mixc(P.signBg, P.signCream, 0.18) });
  if (!isLod1()) {
    // copper retort glyph (body + neck) + cyan crystal dot on the painted panel
    addBox(mesh, { center: [ax - 0.08, y - 0.14, z + 0.585], size: [0.2, 0.22, 0.02], bevel: 0, color: P.copperLight });
    addBox(mesh, { center: [ax + 0.05, y - 0.03, z + 0.585], size: [0.08, 0.16, 0.02], bevel: 0, color: P.copper });
    addDiamond(mesh, [ax + 0.13, y - 0.1, z + 0.59], 0.065, P.aether[2]);
    addBox(mesh, { center: [ax, y - 0.29, z + 0.6], size: [0.44, 0.03, 0.02], bevel: 0, color: P.iron });
  }
}

function addWindowBars(mesh, { x, y, z, w = 1.1, h = 1.35, n = 3, rotY = 0, col = P.iron }) {
  if (isLod1()) return;
  const b = eulerBasis([0, rotY, 0]);
  const p = (lx, ly, lz) => [x + b[0][0] * lx + b[2][0] * lz, ly, z + b[0][2] * lx + b[2][2] * lz];
  for (let i = 0; i < n; i += 1) {
    const lx = -w / 2 + (i + 0.5) * (w / n);
    addBeam(mesh, { from: p(lx, y - h / 2, 0.05), to: p(lx, y + h / 2, 0.05), width: 0.04, height: 0.045, bevel: 0, color: col, up: b[2] });
  }
  addBeam(mesh, { from: p(-w / 2 - 0.06, y, 0.055), to: p(w / 2 + 0.06, y, 0.055), width: 0.04, height: 0.04, bevel: 0, color: col, up: b[2] });
}

function addSteps(mesh, rnd, x, zFace, { charred = 0, broken = false } = {}) {
  const cols = [P.stone[2], P.step, P.stone[1]];
  const rows = [[2.35, 0.17, 0.34, 0.06], [2.05, 0.17, 0.3, 0.38]];
  rows.forEach(([, h, d, dz], i) => {
    if (broken && i === 1) return;
    addBox(mesh, { center: [x + (i ? (rnd() - 0.5) * 0.05 : 0), h * (i === 0 ? 0.86 : 0.5) + (i ? 0.09 : 0), zFace + dz], size: [rows[i][0], h, d], bevel: 0.03, color: mixc(vary(cols[i], rnd, 0.05), P.char, charred * (i + 1) * 0.35) });
  });
}

// ── shared walls / door / window layout ─────────────────────────────────────────────────────
function addWalls(mesh, tint, { skip = {} } = {}) {
  const W = (name, x, y, z, rotY = 0, kit = {}) => {
    if (skip[`${name}:${x}:${z}`]) return;
    K(mesh, name, { x, y, z, rotY }, tint, kit);
  };
  // front (+Z): wide window / door / wide window
  W('Wall_UnevenBrick_Window_Wide_Round', -2, floorY, halfD);
  W('Wall_UnevenBrick_Door_Round', 0, floorY, halfD);
  W('Wall_UnevenBrick_Straight', 2, floorY, halfD);
  // back (-Z)
  W('Wall_UnevenBrick_Straight', -2, floorY, -halfD, 180);
  W('Wall_UnevenBrick_Straight', 0, floorY, -halfD, 180);
  W('Wall_UnevenBrick_Straight', 2, floorY, -halfD, 180);
  // right (+X)
  W('Wall_UnevenBrick_Straight', halfW, floorY, -2, 90);
  W('Wall_UnevenBrick_Straight', halfW, floorY, 0, 90);
  W('Wall_UnevenBrick_Straight', halfW, floorY, 2, 90);
  // left (-X): front bay carries a window
  W('Wall_UnevenBrick_Straight', -halfW, floorY, -2, -90);
  W('Wall_UnevenBrick_Straight', -halfW, floorY, 0, -90);
  W('Wall_UnevenBrick_Window_Wide_Round', -halfW, floorY, 2, -90);
}
function addWindowFrames(mesh, tint, { broken = [] } = {}) {
  if (isLod1()) {
    if (!broken.includes('front')) addGlassPane(mesh, { x: -2, y: floorY + 1.86, z: halfD + 0.02, w: 0.95, h: 1.1, glow: true, palette: P, frame: false });
    if (!broken.includes('left')) addGlassPane(mesh, { x: -halfW - 0.02, y: floorY + 1.86, z: 2, w: 0.95, h: 1.1, rotY: -90, glow: true, palette: P, frame: false });
    return;
  }
  if (!broken.includes('front')) K(mesh, 'Window_Wide_Round1', { x: -2, y: floorY, z: halfD }, tint);
  if (!broken.includes('left')) K(mesh, 'Window_Wide_Round1', { x: -halfW, y: floorY, z: 2, rotY: -90 }, tint);
}
function addDoor(mesh, tint, { openAngle = 0, dropY = 0 } = {}) {
  if (isLod1()) {
    if (Math.abs(openAngle) > 1) return;
    addBox(mesh, { center: [doorX - 0.555, floorY + 1.10, halfD + 0.03], size: [1.08, 2.12, 0.08], bevel: 0, color: P.timberDark });
    return;
  }
  K(mesh, 'DoorFrame_Round_WoodDark', { x: doorX, y: floorY, z: halfD }, tint);
  // authored plank door (5 vertical boards + iron strap hinges + copper ring handle), rotated about its hinge
  const B = eulerBasis([0, openAngle, 0]);
  const origin = [doorX - 0.56, floorY + 0.02 + dropY, halfD + 0.08];
  withTransform(mesh, B, origin, (sub) => {
    const wood = (k) => mixc(P.timberDark, P.timber, 0.3 + 0.28 * hash3(k * 2.3, 1.7, 4.1));
    for (let k = 0; k < 5; k += 1) {
      const top = k === 2 ? 2.32 : (k === 1 || k === 3) ? 2.24 : 2.08;
      const h = top - 0.06;
      addBox(sub, { center: [0.11 + k * 0.205, 0.06 + h / 2, 0.02], size: [0.2, h, 0.055], bevel: 0.018, color: wood(k), edgeColor: scalec(wood(k), 1.2) });
    }
    for (const ly of [0.62, 1.62]) addBox(sub, { center: [0.53, ly, 0.06], size: [1.02, 0.13, 0.035], bevel: 0.02, color: P.iron, edgeColor: P.ironLight });
    for (const ly of [0.45, 1.78]) addBox(sub, { center: [0.24, ly, 0.07], size: [0.42, 0.11, 0.04], bevel: 0, color: P.iron, edgeColor: P.ironLight });
    addBox(sub, { center: [0.93, 1.06, 0.07], size: [0.1, 0.18, 0.06], bevel: 0.02, color: P.copperLight, edgeColor: P.copper });
  });
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// SHELL (walls + roof + gables + trim + plinth + posts) shared by intact / damaged
// ═════════════════════════════════════════════════════════════════════════════════════════════
function addShell(mesh, rnd, tint, { damage = false } = {}) {
  const hole = damage ? [1.9, roofY(1.9), 1.0] : null;
  const snap = [stillX, 5.2, stillZ + 0.2];
  const tint2 = damage ? kitTint(P, {
    glass: P.windowGlow, roof: true, ao: [0.72, 1.2],
    scorch: (col, mat, c) => { let o = scorchAt(P, hole, 2.5, 1)(col, mat, c); o = scorchAt(P, snap, 2.2, 0.9)(o, mat, c); return o; },
  }) : tint;
  // roof (with ragged hole on the front-right slope)
  const holeR = (c) => {
    const dx = (c[0] - hole[0]) / 1.45, dy = (c[1] - hole[1]) / 1.2, dz = (c[2] - hole[2]) / 1.65;
    const n = (hash3(c[0] * 2.1, c[1] * 2.1, c[2] * 2.1) - 0.5) * 0.55;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) + n < 1.0;
  };
  K(mesh, 'Roof_RoundTiles_6x6', { x: 0, y: wallTop, z: roofZOff }, tint2, damage ? { filter: (c) => !holeR(c) } : {});
  K(mesh, 'Roof_Front_Brick6', { x: 0, y: wallTop, z: halfD }, tint2);
  // back gable: damaged right corner broken
  K(mesh, 'Roof_Front_Brick6', { x: 0, y: wallTop, z: -halfD, rotY: 180 }, tint2, damage ? { filter: (c) => !(c[0] > 0.8 && c[1] > wallTop + 1.4 && c[2] < -halfD + 0.35) } : {});
  // front gable: damaged top-right corner missing
  if (damage) {
    // (filter is applied at the K call above for the back gable; front gable gets a broken corner plaque-side plate)
  }
  addGableTrim(mesh, rnd, { damage });
  // walls
  if (damage) {
    // right wall front bay (x=+3, z=+2): ragged low stub
    K(mesh, 'Wall_UnevenBrick_Straight', { x: halfW, y: floorY, z: 2, rotY: 90 }, tint2, { filter: (c) => c[1] < floorY + 0.66 + 0.5 * hash3(c[2] * 4.1, 1.3, 2.2) && c[2] > 0.95 });
  }
  addWalls(mesh, tint2, { skip: damage ? { [`Wall_UnevenBrick_Straight:${halfW}:2`]: true } : {} });
  addWindowFrames(mesh, tint2, { broken: damage ? ['left'] : [] });
  addDoor(mesh, tint2, damage ? { openAngle: -34 } : {});
  // plinth (skip the door threshold) + corner posts / beams / braces
  addPlinth(mesh, rnd, {
    halfW, halfD, h: floorY, courses: 1, palette: P, minW: 1.5, maxW: 2.0,
    skip: (side, along) => side === 'front' && Math.abs(along - doorX) < 0.72,
    darken: damage ? 0.22 : 0,
  });
  addPostsAndBeams(mesh, rnd, { halfW, halfD, y0: floorY, top: wallTop, palette: P, pads: false, braces: false, postTilt: damage ? { '1,1': [1.5, 2.2] } : {}, charred: damage ? 0.12 : 0 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) addBeam(mesh, { from: [sx * halfW, wallTop - 0.22, sz * halfD], to: [sx * (halfW - 0.7), wallTop - 0.74, sz * halfD], width: 0.11, height: 0.11, bevel: 0, color: mixc(P.timberDark, P.char, damage ? 0.3 : 0), up: [0, 0, 1] });
  buildRoofTrim(mesh, rnd, damage ? { burnZ: 1.0 } : {});
  addSteps(mesh, rnd, doorX, halfD, { charred: damage ? 0.35 : 0 });
  if (!isLod1()) {
    // iron window bars + stone sills on the three windows
    addWindowBars(mesh, { x: -2, y: floorY + 1.88, z: halfD + 0.10, w: 1.12, h: 1.36, n: 3 });
    if (!damage) addWindowBars(mesh, { x: -halfW - 0.10, y: floorY + 1.88, z: 2, w: 1.12, h: 1.36, n: 3, rotY: -90 });
    const sillC = damage ? mixc(P.stone[1], P.char, 0.2) : P.stone[1];
    addBox(mesh, { center: [-2, floorY + 1.17, halfD + 0.12], size: [1.4, 0.1, 0.24], bevel: 0.025, color: sillC, edgeColor: P.stone[3] });
    if (!damage) addBox(mesh, { center: [-halfW - 0.12, floorY + 1.17, 2], size: [0.24, 0.1, 1.4], bevel: 0.025, color: sillC, edgeColor: P.stone[3] });
    // pressure gauge + copper feed pipe on the blank front-right bay
    const gc = damage ? mixc(P.iron, P.char, 0.45) : P.iron;
    addBox(mesh, { center: [2, floorY + 1.95, halfD + 0.09], size: [0.52, 0.52, 0.08], bevel: 0.03, color: gc, edgeColor: P.ironLight });
    addBox(mesh, { center: [2, floorY + 1.95, halfD + 0.135], size: [0.3, 0.3, 0.04], bevel: 0, color: damage ? P.glass : P.aetherGlow, edgeColor: P.copper });
    addBox(mesh, { center: [2.42, floorY + 1.55, halfD + 0.08], size: [0.07, 1.55, 0.07], bevel: 0, color: mixc(P.copper, P.copperDark, 0.4) });
    addBox(mesh, { center: [2.2, floorY + 0.82, halfD + 0.08], size: [0.48, 0.07, 0.07], bevel: 0, color: mixc(P.copper, P.copperDark, 0.4) });
  }
  return { hole, snap, tint2 };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// SMALL PROPS: ore pile, ingot stack, crate of raw ore
// ═════════════════════════════════════════════════════════════════════════════════════════════
function addOrePile(mesh, rnd, { x, y = 0, z, s = 1, crystals = true } = {}) {
  for (let i = 0; i < (isLod1() ? 2 : 3); i += 1) {
    const a = rnd() * 6.28, rr = rnd() * 0.22 * s;
    const c = variationOre(rnd);
    addBlob(mesh, { center: [x + Math.cos(a) * rr, y + (0.1 + rnd() * 0.1) * s, z + Math.sin(a) * rr], radii: [0.19 * s, 0.14 * s, 0.17 * s], seg: 6, rings: 4, rot: [rnd() * 30, rnd() * 180, rnd() * 30], color: c, colorFn: (p, n) => scalec(mixc(c, P.aether[1], 0.14), 0.82 + 0.3 * clamp01(n[1] * 0.5 + 0.5)), jitter: () => 0.8 + rnd() * 0.35 });
  }
  if (crystals) addCrystalCluster(mesh, rnd, { x, y: y + 0.16 * s, z, dir: [0.1, 0.9, 0.2], count: isLod1() ? 1 : 2, len: 0.24 * s, r: 0.05 * s, colors: rnd() < 0.5 ? P.aether : P.aetherViolet, spread: 0.7 });
}
function variationOre(rnd) { return vary(pick(P.ore, rnd()), rnd, 0.12); }

function addIngotStack(mesh, rnd, x, z) {
  if (isLod1()) { addBox(mesh, { center: [x, 0.16, z], size: [0.62, 0.3, 0.44], bevel: 0, color: P.copper }); return; }
  for (let r = 0; r < 3; r += 1) for (let k = 0; k < 2 - (r % 2); k += 1) {
    const c = vary(mixc(P.copper, P.copperLight, 0.25 + 0.35 * rnd()), rnd, 0.08);
    addBox(mesh, { center: [x + (k - 0.25) * 0.26, 0.09 + r * 0.105, z + (rnd() - 0.5) * 0.04], size: [0.34, 0.095, 0.18], bevel: 0.02, color: c, edgeColor: scalec(P.copperLight, 1.1), basis: eulerBasis([0, (rnd() - 0.5) * 10, 0]) });
  }
}

function addOreCrate(mesh, rnd, tint, x, y, z, rotY = 0, { ore = true } = {}) {
  K(mesh, 'Prop_Crate', { x, y, z, rotY }, tint);
  if (ore) addOrePile(mesh, rnd, { x: x + Math.sin(rotY * DEG) * 0.04, y: y + 0.52, z, s: 0.72, crystals: true });
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// STATE: UNDER CONSTRUCTION (foundation, one half-height copper still, roof skeleton + tile patch,
// partial pipes / converter frame, scaffold, site stores)
// ═════════════════════════════════════════════════════════════════════════════════════════════
function buildUnderConstruction() {
  const mesh = new ColourMesh(); const rnd = rng(4401);
  const tint = kitTint(P, { glass: P.glass, roof: true });
  // plinth + floor frame: sill plates, joists, back-half deck boards
  addPlinth(mesh, rnd, { halfW, halfD, h: floorY, courses: 1, palette: P, minW: 1.5, maxW: 2.0, skip: (side, along) => side === 'front' && Math.abs(along - doorX) < 0.72 });
  const sc = () => vary(P.timberLight, rnd, 0.07);
  for (const sz of [-1, 1]) addBeam(mesh, { from: [-halfW, floorY + 0.08, sz * halfD], to: [halfW, floorY + 0.08, sz * halfD], width: 0.16, height: 0.18, bevel: 0.022, color: sc() });
  for (const sx of [-1, 1]) addBeam(mesh, { from: [sx * halfW, floorY + 0.08, -halfD], to: [sx * halfW, floorY + 0.08, halfD], width: 0.16, height: 0.18, bevel: 0.022, color: sc() });
  for (let i = 0; i < 8; i += 1) { const x = -halfW + 0.36 + i * ((2 * halfW - 0.72) / 7); addBeam(mesh, { from: [x, floorY + 0.02, -halfD - 0.05], to: [x, floorY + 0.02, halfD + 0.05], width: 0.11, height: 0.15, bevel: 0.018, color: sc() }); }
  for (let i = 0; i < 9; i += 1) addBox(mesh, { center: [-halfW + 0.22 + i * 0.32, floorY + 0.105, -halfD + 1.55], size: [0.31, 0.045, 3.0], bevel: 0.014, color: vary(i % 2 ? P.plankPale : P.timberLight, rnd, 0.07), basis: eulerBasis([0, 0, (rnd() - 0.5) * 0.6]) });
  // posts + partial walls: back wall 3 bays + left rear bay built; right + left front + front stud framed
  addPostsAndBeams(mesh, rnd, { halfW, halfD, y0: floorY, top: wallTop, palette: P, beams: ['back'], braces: false, pads: false });
  const W = (name, x, y, z, rotY = 0, kit = {}) => K(mesh, name, { x, y, z, rotY }, tint, kit);
  W('Wall_UnevenBrick_Straight', -2, floorY, -halfD, 180);
  W('Wall_UnevenBrick_Straight', 0, floorY, -halfD, 180);
  W('Wall_UnevenBrick_Straight', 2, floorY, -halfD, 180);
  W('Wall_UnevenBrick_Straight', -halfW, floorY, -2, -90);
  // stud walls: right side (z -2,0,2), left front bays (z 0,2), front bays around the door
  const st = () => vary(P.timber, rnd, 0.07);
  for (const z of [-2, 0, 2]) addBox(mesh, { center: [halfW, floorY + storeyTop() / 2, z], size: [0.14, storeyTop(), 0.14], bevel: 0.02, color: st() });
  for (const z of [0, 2]) addBox(mesh, { center: [-halfW, floorY + storeyTop() / 2, z], size: [0.14, storeyTop(), 0.14], bevel: 0.02, color: st() });
  for (const x of [-2, -0.62, 0.62, 2]) addBox(mesh, { center: [x, floorY + storeyTop() / 2, halfD], size: [0.14, storeyTop(), 0.14], bevel: 0.02, color: st() });
  for (const sz of [-1, 1]) addBeam(mesh, { from: [-halfW + 0.15, wallTop - 0.14, sz * halfD], to: [halfW - 0.15, wallTop - 0.14, sz * halfD], width: 0.16, height: 0.2, bevel: 0.02, color: st() });
  for (const sx of [-1, 1]) addBeam(mesh, { from: [sx * halfW, wallTop - 0.14, -halfD + 0.15], to: [sx * halfW, wallTop - 0.14, halfD - 0.15], width: 0.16, height: 0.2, bevel: 0.02, color: st() });
  addBeam(mesh, { from: [-halfW, floorY + 0.15, halfD], to: [-0.7, wallTop - 0.2, halfD], width: 0.1, height: 0.12, bevel: 0.018, color: st() });
  addBeam(mesh, { from: [halfW, floorY + 0.15, halfD], to: [0.7, wallTop - 0.2, halfD], width: 0.1, height: 0.12, bevel: 0.018, color: st() });
  addBeam(mesh, { from: [halfW, floorY + 0.15, -halfD + 0.15], to: [halfW, wallTop - 0.2, 0.0], width: 0.1, height: 0.12, bevel: 0.018, color: st() });
  // roof skeleton: ridge along Z, 9 rafter pairs, 2 purlins per slope, 4 battens per slope
  const ry = ridgeTop - 2.25, xEave = 4.0, yEave = wallTop - 0.26;
  addBeam(mesh, { from: [0, ry, -3.25], to: [0, ry, 3.35], width: 0.16, height: 0.2, bevel: 0.024, color: vary(P.timber, rnd, 0.05) });
  const slopeY = (x) => ry + (yEave - ry) * (Math.abs(x) / xEave);
  for (let i = 0; i < 9; i += 1) {
    const z = -3.1 + i * (6.3 / 8);
    for (const sx of [-1, 1]) addBeam(mesh, { from: [sx * 0.06, ry - 0.06, z], to: [sx * xEave, yEave, z], width: 0.09, height: 0.13, bevel: 0.018, color: vary(P.timberLight, rnd, 0.06), up: [0, 0, 1] });
  }
  for (const frac of [0.34, 0.68]) for (const sx of [-1, 1]) { const x = sx * xEave * frac, y = slopeY(x) + 0.06; addBeam(mesh, { from: [x, y, -3.2], to: [x, y, 3.25], width: 0.08, height: 0.09, bevel: 0.012, color: vary(P.timber, rnd, 0.05) }); }
  for (const sx of [-1, 1]) for (let k = 1; k <= 4; k += 1) { const x = sx * xEave * k * 0.2, y = slopeY(x) + 0.125; addBeam(mesh, { from: [x, y, -3.15], to: [x, y, 3.2], width: 0.05, height: 0.05, bevel: 0.008, color: vary(P.plankPale, rnd, 0.06) }); }
  // tiled patch on the back-left quarter of the roof
  K(mesh, 'Roof_RoundTiles_6x6', { x: 0, y: wallTop, z: roofZOff }, tint, { filter: (c) => c[2] < 0.75 && c[0] < 0.55 });
  // back gable truss
  addBeam(mesh, { from: [-halfW - 0.1, wallTop + 0.05, -halfD], to: [0, ridgeTop - 0.3, -halfD], width: 0.1, height: 0.14, bevel: 0.02, color: sc(), up: [0, 0, 1] });
  addBeam(mesh, { from: [halfW + 0.1, wallTop + 0.05, -halfD], to: [0, ridgeTop - 0.3, -halfD], width: 0.1, height: 0.14, bevel: 0.02, color: sc(), up: [0, 0, 1] });
  addBox(mesh, { center: [0, wallTop + 2.0, -halfD], size: [0.12, 3.9, 0.12], bevel: 0.018, color: sc() });
  // left still: full pedestal (not fired yet) + half-height open-top copper vat shell
  addStill(mesh, rnd, { x: -stillX, z: stillZ, body: 'copper', h: 3.0, broken: 0, soot: 0, glow: false, pedestal: 'full', seed: 4 });
  // custom half-height open shell instead of a dome: hide the cap top under a rim ring (addVat without dome/cap below)
  // (addStill above builds the pedestal + vat with dome/cap; overlay a copper rim & remove nothing — reads as a shorter still)
  // right still: foundation only (1 course + loose blocks)
  buildStillPedestal(mesh, rnd, stillX, stillZ, { variant: 'foot', glow: false, soot: 0, seed: 9 });
  // partial pipe: vertical riser from the half still + loose pipe lengths on site
  addPipe(mesh, [[-stillX, stillY0 + 3.0 * 1.055 + 0.05, stillZ], [-stillX, 6.25, stillZ], [-stillX + 0.1, 6.85, stillZ + 0.05], [-stillX + 0.35, 7.25, stillZ + 0.14]], 0.135, P.copperLight, { sides: 7, flange: true, flangeColor: P.iron, colorAlt: P.copper });
  addSpike(mesh, { at: [-stillX + 0.35, 7.25, stillZ + 0.14], dir: [0.5, 0.8, 0.25], len: 0.26, r: 0.13, sides: 5, color: P.copperDark });
  addPipe(mesh, [[-3.1, 0.12, 2.15], [-1.9, 0.12, 2.45]], 0.14, P.copper, { sides: 7, flange: true, flangeColor: P.iron, colorAlt: P.copperLight });
  addPipe(mesh, [[-3.15, 0.12, 2.55], [-2.1, 0.12, 2.85]], 0.115, P.ironLight, { sides: 7, flange: true, flangeColor: P.iron, colorAlt: P.iron });
  // converter frame on the ridge (cradle + 2 posts + 1 coil ring, no crystals yet)
  addConverter(mesh, rnd, { mode: 'frame' });
  // front scaffold (3 bays, 2 lifts) + ladder, clear of the door bay
  const scZ = halfD + 0.95, scl = () => vary(P.plankPale, rnd, 0.07);
  for (const x of [-2.9, -1.0, 0.9, 2.9]) addBox(mesh, { center: [x, 2.6, scZ], size: [0.09, 5.2, 0.09], bevel: 0.014, color: scl() });
  for (const y of [1.65, 3.25, 4.95]) for (const dz of [-0.055, 0.055]) addBeam(mesh, { from: [-3.0, y, scZ + dz], to: [3.0, y, scZ + dz], width: 0.055, height: 0.09, bevel: 0.012, color: scl() });
  for (let i = 0; i < 6; i += 1) addBox(mesh, { center: [-1.9 + i * 0.44, 3.34, scZ], size: [0.4, 0.05, 0.62], bevel: 0.012, color: vary(i % 2 ? P.plankPale : P.timberLight, rnd, 0.07) });
  for (let i = 0; i < 4; i += 1) addBox(mesh, { center: [1.1 + i * 0.44, 5.04, scZ], size: [0.4, 0.05, 0.62], bevel: 0.012, color: vary(i % 2 ? P.timberLight : P.plankPale, rnd, 0.07) });
  addBeam(mesh, { from: [-2.9, 0.25, scZ], to: [-1.0, 1.65, scZ], width: 0.055, height: 0.09, bevel: 0.012, color: scl(), up: [0, 0, 1] });
  addBeam(mesh, { from: [2.9, 0.25, scZ], to: [0.9, 1.65, scZ], width: 0.055, height: 0.09, bevel: 0.012, color: scl(), up: [0, 0, 1] });
  { const lx0 = 3.65, lx1 = 2.95, lz0 = scZ + 0.32, lz1 = scZ - 0.05, ya = 0.02, yb = 4.55;
    for (const off of [-0.22, 0.22]) addBeam(mesh, { from: [lx0 + off, ya, lz0], to: [lx1 + off, yb, lz1], width: 0.055, height: 0.075, bevel: 0.01, color: vary(P.timber, rnd, 0.06) });
    for (let r = 1; r <= 8; r += 1) { const t = r / 9; addBeam(mesh, { from: [lx0 + (lx1 - lx0) * t - 0.22, ya + (yb - ya) * t, lz0 + (lz1 - lz0) * t], to: [lx0 + (lx1 - lx0) * t + 0.22, ya + (yb - ya) * t, lz0 + (lz1 - lz0) * t], width: 0.04, height: 0.045, bevel: 0.008, color: vary(P.timber, rnd, 0.06), up: [0, 0, 1] }); } }
  // site stores: timber stack, stone blocks, brick stack, mortar tub, trestle, crates, barrels
  for (let i = 0; i < 4; i += 1) for (let j = 0; j < 2 - (i > 1 ? 1 : 0); j += 1) addBeam(mesh, { from: [-2.85 + j * 0.2, 0.09 + i * 0.13, -2.4], to: [-0.85 + j * 0.2, 0.09 + i * 0.13, -2.0], width: 0.17, height: 0.115, bevel: 0.018, color: vary(i % 2 ? P.timberLight : P.plankPale, rnd, 0.07), up: [1, 0, 0] });
  for (let r = 0; r < 4; r += 1) for (let k = 0; k < 3 - (r % 2); k += 1) addStone(mesh, rnd, { center: [1.05 + (r % 2 ? 0.18 : 0), 0.065 + r * 0.125, -2.55 + k * 0.26], size: [0.32, 0.12, 0.24], color: mixc(P.stone[1], P.stone[3], rnd() * 0.5), rotY: (rnd() - 0.5) * 8, bevel: 0.022, palette: P });
  addRubblePile(mesh, rnd, { cx: 2.75, cz: -1.9, rx: 0.7, rz: 0.55, count: 7, yMax: 0.42, big: 0.32, small: 0.14, darken: 0.05, palette: P });
  addBarrel(mesh, rnd, 2.4, 2.35, { r: 0.3, h: 0.62, rot: 0.3, palette: P });
  addOreCrate(mesh, rnd, tint, 2.0, 0, 2.85, -8, { ore: false });
  addBarrel(mesh, rnd, -2.45, 2.75, { r: 0.28, h: 0.7, rot: 0.8, palette: P });
  addBox(mesh, { center: [0.9, 0.72, halfD + 0.65], size: [1.5, 0.07, 0.3], bevel: 0.018, color: vary(P.plankPale, rnd, 0.06), basis: eulerBasis([0, 10, 0]) });
  addBeam(mesh, { from: [0.35, 0.02, halfD + 0.62], to: [0.55, 0.72, halfD + 0.65], width: 0.06, height: 0.08, bevel: 0.012, color: P.timber, up: [0, 0, 1] });
  addBeam(mesh, { from: [1.5, 0.02, halfD + 0.62], to: [1.3, 0.72, halfD + 0.65], width: 0.06, height: 0.08, bevel: 0.012, color: P.timber, up: [0, 0, 1] });
  return {
    mesh, height: ridgeTop,
    colliders: [
      { center: [0, 2.0, -halfD], size: [6.5, 4.0, 0.5] },        // back wall (built bays)
      { center: [-halfW, 2.0, -1.0], size: [0.5, 4.0, 4.3] },    // left wall (built rear bay + studs)
      { center: [-stillX, 2.8, stillZ], size: [2.4, 5.6, 2.4] }, // half-built copper still + pedestal
      { center: [stillX, 1.4, stillZ], size: [2.2, 2.8, 2.2] },  // right still foundation
      { center: [halfW, 2.0, 0.0], size: [0.5, 4.0, 5.6] },      // right stud frame
      { center: [-1.85, 2.0, halfD], size: [2.3, 4.0, 0.5] },    // front-left stud frame
      { center: [1.85, 2.0, halfD], size: [2.3, 4.0, 0.5] },     // front-right stud frame
      { center: [0.0, 1.0, halfD + 0.95], size: [6.0, 2.0, 1.0] }, // front scaffold
    ],
  };
}
function storeyTop() { return LAYOUT.storey; }

// ═════════════════════════════════════════════════════════════════════════════════════════════
// STATE: INTACT
// ═════════════════════════════════════════════════════════════════════════════════════════════
function buildIntact() {
  const mesh = new ColourMesh(); const rnd = rng(1102);
  const tint = kitTint(P, { glass: P.windowGlow });
  addShell(mesh, rnd, tint, {});
  addRefinerySign(mesh, rnd, 0, wallTop - 0.42, halfD);
  // two stills: left copper, right iron, both fired
  addStill(mesh, rnd, { x: -stillX, z: stillZ, body: 'copper', pedestal: 'full', glow: true, seed: 4 });
  addStill(mesh, rnd, { x: stillX, z: stillZ, body: 'iron', pedestal: 'full', glow: true, seed: 9 });
  addStillPipes(mesh, rnd, { mode: 'intact' });
  addConverter(mesh, rnd, { mode: 'full' });
  addHopper(mesh, rnd, { state: 'standing' });
  // ore crates + ore piles (front-left of door), barrels, ingot stack, loose ore
  addOreCrate(mesh, rnd, tint, -2.15, 0, halfD + 0.45, 12);
  addOreCrate(mesh, rnd, tint, -2.95, 0, halfD + 0.62, -10);
  addOrePile(mesh, rnd, { x: -1.55, z: halfD + 0.95, s: 1.05 });
  addIngotStack(mesh, rnd, -3.85, 2.95);
  addBarrel(mesh, rnd, -1.35, halfD + 0.55, { r: 0.29, h: 0.72, rot: 0.4, palette: P });
  addBarrel(mesh, rnd, 4.25, 1.35, { r: 0.28, h: 0.68, rot: 0.9, palette: P });
  return {
    mesh, height: ridgeTop + 1.0,
    colliders: [
      { center: [0, 2.0, -halfD], size: [6.5, 4.0, 0.5] },        // back wall
      { center: [-halfW, 2.0, 0], size: [0.5, 4.0, 6.5] },        // left wall
      { center: [halfW, 2.0, 0], size: [0.5, 4.0, 6.5] },         // right wall
      { center: [-1.85, 2.0, halfD], size: [2.3, 4.0, 0.5] },     // front-left of door
      { center: [1.85, 2.0, halfD], size: [2.3, 4.0, 0.5] },      // front-right of door
      { center: [-stillX, 4.3, stillZ], size: [2.4, 8.6, 2.4] },  // copper still + pedestal
      { center: [stillX, 4.3, stillZ], size: [2.4, 8.6, 2.4] },   // iron still + pedestal
      { center: [hopperX, 0.9, hopperZ], size: [1.35, 1.8, 1.15] }, // front crystal hopper
    ],
  };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// STATE: DAMAGED (front-right roof hole, right wall front bay breached, iron still cracked + leaning,
// right feed pipe snapped, crystal spill, smoke scorch)
// ═════════════════════════════════════════════════════════════════════════════════════════════
function buildDamaged() {
  const mesh = new ColourMesh(); const rnd = rng(2203);
  const tint = kitTint(P, { glass: P.windowGlow });
  const { hole, snap, tint2 } = addShell(mesh, rnd, tint, { damage: true });
  // attic shade under the roof hole (hides the closed-shell interior seen through the hole)
  const shY = wallTop + 0.04, shC = hex('#241c17');
  mesh.quad([-halfW, shY, halfD], [halfW, shY, halfD], [halfW, shY, -halfD], [-halfW, shY, -halfD], shC);
  mesh.quad([-halfW, shY - 0.03, -halfD], [halfW, shY - 0.03, -halfD], [halfW, shY - 0.03, halfD], [-halfW, shY - 0.03, halfD], scalec(shC, 0.6));
  for (let i = 0; i < 4; i += 1) { const z = -halfD + (i + 0.5) * (2 * halfD / 4); addBeam(mesh, { from: [-halfW, shY - 0.02, z], to: [halfW, shY - 0.02, z], width: 0.14, height: 0.18, bevel: 0.02, color: scalec(hex('#3a2b20'), 0.9) }); }
  // exposed charred rafters around the hole (ridge along Z at x=0, slope to ±4.0)
  const burn = (p) => mixc(vary(P.timberDark, rnd, 0.06), P.char, 0.75 + 0.2 * clamp01(vlen(vsub(p, hole)) / 1.5));
  for (const [z, reach] of [[0.25, 3.4], [0.85, 2.5], [1.55, 3.1], [2.2, 2.2]]) {
    const yE = roofY(reach) - 0.10; const xe = reach, ze = z + 0.12;
    addBeam(mesh, { from: [0.10, ridgeTop - 0.18, z], to: [xe, yE, ze], width: 0.11, height: 0.15, bevel: 0.02, color: burn([xe, yE, ze]) });
    addSpike(mesh, { at: [xe, yE, ze], dir: [0.9, -0.45, 0.08], len: 0.28, r: 0.055, sides: 4, color: P.charMid });
  }
  for (const [z, reach] of [[0.4, 2.4], [1.4, 3.0]]) {
    const yE = roofY(reach) - 0.10;
    addBeam(mesh, { from: [-0.08, ridgeTop - 0.18, z], to: [-reach, yE, z], width: 0.11, height: 0.15, bevel: 0.02, color: burn([-reach, yE, z]) });
    addSpike(mesh, { at: [-reach, yE, z], dir: [-0.9, -0.45, 0.05], len: 0.26, r: 0.05, sides: 4, color: P.charMid });
  }
  // wall breach: charred broken studs + rubble outside the right-front bay (x=+3, z=+2)
  for (const [bz, h, lx] of [[1.1, 2.3, 0], [1.85, 1.75, 1], [2.55, 1.2, -1]]) {
    addBeam(mesh, { from: [halfW + 0.05, floorY + 0.2, bz], to: [halfW + 0.04 + lx * 0.06, floorY + 0.2 + h, bz + lx * 0.08], width: 0.11, height: 0.15, bevel: 0.018, color: mixc(P.timberDark, P.char, 0.45) });
    addSpike(mesh, { at: [halfW + 0.04 + lx * 0.06, floorY + 0.2 + h, bz + lx * 0.08], dir: [0.05, 1, lx * 0.2], len: 0.16, r: 0.05, sides: 4, color: P.charMid });
  }
  addRubblePile(mesh, rnd, { cx: 3.85, cz: 1.95, rx: 0.8, rz: 1.15, count: 7, yMax: 0.45, big: 0.3, small: 0.12, darken: 0.5, tiles: 3, palette: P });
  addRubblePile(mesh, rnd, { cx: 2.75, cz: 2.6, rx: 1.0, rz: 0.7, count: 5, yMax: 0.26, big: 0.24, small: 0.1, darken: 0.5, tiles: 4, palette: P });
  addRubblePile(mesh, rnd, { cx: 4.05, cz: 0.1, rx: 0.8, rz: 0.85, count: 5, yMax: 0.32, big: 0.26, small: 0.1, darken: 0.5, tiles: 3, palette: P });
  // stills: left copper intact (soot-flecked), right iron cracked + leaning, firebox out
  addStill(mesh, rnd, { x: -stillX, z: stillZ, body: 'copper', pedestal: 'full', glow: true, soot: 0.14, seed: 4 });
  addStill(mesh, rnd, { x: stillX, z: stillZ, body: 'iron', pedestal: 'full', glow: false, soot: 0.5, broken: 0.33, tiltX: 3.0, tiltZ: 5.5, seed: 9 });
  // cracked copper plates / iron shards fallen off the leaning still
  for (const [px, py, pz, ry, col] of [[4.55, 0.14, 0.72, 30, P.ironRust], [4.85, 0.16, -0.25, -22, P.copperDark], [4.35, 0.11, 1.35, 58, P.iron]]) {
    addBox(mesh, { center: [px, py, pz], size: [0.55, 0.07, 0.38], bevel: 0.022, color: mixc(vary(col, rnd, 0.08), P.char, 0.25), edgeColor: scalec(col, 1.15), basis: eulerBasis([(rnd() - 0.5) * 14, ry, (rnd() - 0.5) * 16]) });
  }
  addStillPipes(mesh, rnd, { mode: 'damaged' });
  addConverter(mesh, rnd, { mode: 'full' });
  // crystal spill: spilled aether / violet clusters at the right still foot, breach, and hopper front
  for (const [cx, cy, cz, n, col, dir] of [
    [3.95, 0.04, 1.6, 2, P.aether, [0.1, 1, 0.25]], [4.45, 0.04, 2.15, 1, P.aetherViolet, [0.25, 1, 0.1]],
    [3.35, 0.04, 2.3, 2, P.aether, [-0.15, 1, 0.2]], [2.75, 0.04, 3.55, 1, P.aether, [-0.2, 1, 0.25]],
    [2.35, 0.04, 3.95, 2, P.aetherViolet, [0.15, 1, 0.4]],
  ]) addCrystalCluster(mesh, rnd, { x: cx, y: cy, z: cz, dir, count: isLod1() ? 1 : n, len: 0.3 + rnd() * 0.12, r: 0.062, colors: col, spread: 0.85 });
  // hopper leaning with a spill, crates / barrels knocked / charred, ash + scorch
  addHopper(mesh, rnd, { state: 'damaged' });
  addOrePile(mesh, rnd, { x: 2.55, z: 4.05, s: 0.85 });
  addOreCrate(mesh, rnd, tint2, -2.2, 0, halfD + 0.45, 20);
  addOreCrate(mesh, rnd, tint2, -3.0, 0, halfD + 0.65, -18);
  addBarrel(mesh, rnd, 4.3, 1.1, { r: 0.28, h: 0.55, rot: 1.2, palette: P, charred: 0.4 });
  addBlob(mesh, { center: [3.55, 0.02, 0.55], radii: [1.2, 0.09, 1.3], seg: 8, rings: 3, color: mixc(P.ash, P.soot, 0.3), colorFn: (p) => scalec(mixc(P.ash, P.soot, 0.35), 0.85 + 0.3 * hash3(p[0] * 5, p[1] * 5, p[2] * 5)), floor: 0.01 });
  void snap;
  return {
    mesh, height: ridgeTop + 1.0,
    colliders: [
      { center: [0, 2.0, -halfD], size: [6.5, 4.0, 0.5] },        // back wall (charred top right)
      { center: [-halfW, 2.0, 0], size: [0.5, 4.0, 6.5] },        // left wall
      { center: [halfW, 2.0, -1.5], size: [0.5, 4.0, 3.6] },      // right wall rear bays
      { center: [halfW + 0.05, 1.0, 2.0], size: [0.75, 1.8, 2.0] }, // breached right-front bay low stub
      { center: [-1.85, 2.0, halfD], size: [2.3, 4.0, 0.5] },     // front-left of door
      { center: [1.85, 2.0, halfD], size: [2.3, 4.0, 0.5] },      // front-right of door
      { center: [-stillX, 4.3, stillZ], size: [2.4, 8.6, 2.4] },  // copper still
      { center: [stillX + 0.1, 3.8, stillZ], size: [2.4, 7.6, 2.4] }, // cracked leaning iron still
      { center: [hopperX, 0.9, hopperZ], size: [1.35, 1.8, 1.15] }, // front hopper (leaning)
    ],
  };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// DESTROYED helpers
// ═════════════════════════════════════════════════════════════════════════════════════════════
function addWallStub(mesh, rnd, x, z, rotY, h, seed, cols = 2, y0 = floorY) {
  const b = eulerBasis([0, rotY, 0]);
  const at = (lx, ly, lz) => [x + b[0][0] * lx + b[2][0] * lz, ly, z + b[0][2] * lx + b[2][2] * lz];
  const bw = 0.72;
  for (let c = 0; c < cols; c += 1) {
    const lx = (c - (cols - 1) / 2) * bw;
    const colH = h * (0.58 + 0.42 * hash3(seed + c * 2.3, 1.7, 3.1));
    const courses = Math.max(1, Math.round(colH / 0.3));
    let y = y0;
    for (let k = 0; k < courses; k += 1) {
      const ch = Math.min(0.3, colH - (y - y0));
      if (ch <= 0.02) break;
      const tone = mixc(mixc(P.brickDark, P.stone[4], 0.25 + 0.35 * hash3(seed + c + k * 1.7, 2.2, 1.1)), P.char, 0.44 + 0.3 * hash3(seed + k, 3.3, c));
      addBox(mesh, { center: at(lx + (rnd() - 0.5) * 0.04, y + ch / 2, 0), size: [bw * 0.9, ch * 0.92, 0.26], bevel: 0.025, color: tone, edgeColor: clampc(scalec(tone, 1.12)), basis: b });
      y += ch;
    }
    if (rnd() < 0.65) addBox(mesh, { center: at(lx + (rnd() - 0.5) * 0.2, y + 0.06, (rnd() - 0.5) * 0.1), size: [0.3, 0.12, 0.2], bevel: 0.02, color: mixc(P.brickDark, P.char, 0.5), basis: eulerBasis([0, rotY + (rnd() - 0.5) * 20, (rnd() - 0.5) * 10]) });
  }
}

/** Fallen roof panel: kit roof slope transformed near-horizontal and auto-grounded on the rubble. */
function addFallenRoof(mesh, rnd, tint, { side = -1, keep = null, sag = -0.84, restY = 0.55, xShift = 0, zShift = 0, rotY = 0, char = 0.4, lodSlab = [4.5, 0.16, 4.5] } = {}) {
  if (isLod1()) { addBox(mesh, { center: [xShift, restY + 0.08, zShift], size: lodSlab, bevel: 0, color: P.roofTileDark, basis: eulerBasis([0, rotY, 0]) }); return; }
  const sub = new ColourMesh();
  addKit(sub, 'Roof_RoundTiles_6x6', { x: 0, y: 0, z: 0 }, {
    colorFn: (col, mat, c) => (mat === 'MI_WoodTrim' || mat === 'MI_WoodTrim_Wear' ? [-1, -1, -1] : mixc(tint(col, mat, c), P.char, char + 0.25 * hash3(c[0] * 3.1, c[1] * 3.1, c[2] * 3.1))),
    filter: (c) => (side < 0 ? c[0] < 0.14 : c[0] > -0.04) && (keep ? keep(c) : true),
  });
  const cs = Math.cos(sag), sn = Math.sin(sag), cy = Math.cos(rotY * DEG), sy = Math.sin(rotY * DEG);
  const tv = []; let minY = Infinity;
  for (const t of sub.tris) {
    if (t.c[0][0] < 0) continue;
    const v = t.v.map((p) => {
      const px = side < 0 ? p[0] : -p[0];
      const x1 = px * cs - p[1] * sn, y1 = px * sn + p[1] * cs, z1 = p[2];
      return [x1 * cy + z1 * sy, y1, -x1 * sy + z1 * cy];
    });
    for (const p of v) minY = Math.min(minY, p[1]);
    tv.push({ c: t.c[0], v });
  }
  const dy = restY - minY;
  for (const t of tv) mesh.tri([t.v[0][0] + xShift, t.v[0][1] + dy, t.v[0][2] + zShift], [t.v[1][0] + xShift, t.v[1][1] + dy, t.v[1][2] + zShift], [t.v[2][0] + xShift, t.v[2][1] + dy, t.v[2][2] + zShift], t.c);
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// STATE: DESTROYED (both stills reduced to ragged stumps with broken shards, collapsed roof planes
// on grounded wall stubs + rubble (no sails), fallen pipes, toppled converter, scattered crystals)
// ═════════════════════════════════════════════════════════════════════════════════════════════
function buildDestroyed() {
  const mesh = new ColourMesh(); const rnd = rng(3304);
  const tint = kitTint(P, { glass: P.glass, roof: true, scorch: charTint(P, 0.85), ao: [0.8, 1.0] });
  // broken plinth (leaves the base ring reading as ruin, gaps on the breached faces)
  addPlinth(mesh, rnd, {
    halfW, halfD, h: floorY, courses: 1, palette: P, minW: 1.5, maxW: 2.0, darken: 0.62,
    gapMask: (side, along, course) => {
      if (course < 0) return side === 'right' || side === 'front';
      const n = hash3(along * 2.3 + side.length * 7, course * 3.1, 4.2);
      if (side === 'right') return n > 0.32;
      if (side === 'front') return along > -0.4 || n > 0.62;
      if (side === 'left') return n > 0.78 && along > 0.7;
      return n > 0.86;
    },
  });
  // grounded brick masonry stubs aligned with the intact wall bays (no floating kit half-walls)
  addWallStub(mesh, rnd, -2, -halfD, 180, 2.0, 1, 3, floorY);
  addWallStub(mesh, rnd, 0, -halfD, 180, 1.1, 2, 2, floorY);
  addWallStub(mesh, rnd, -halfW, -1.0, -90, 1.75, 4, 3, floorY);
  addWallStub(mesh, rnd, -2, halfD, 0, 1.1, 6, 2, floorY);
  addWallStub(mesh, rnd, halfW, -1.6, 90, 1.65, 7, 3, floorY);
  addWallStub(mesh, rnd, halfW, 1.7, 90, 0.95, 8, 2, floorY);
  // collapsed roof planes: left slope slid off and lies near-horizontal across the rubble mound
  // (auto-grounded; charred underside); a smaller right-slope piece lies dropped across the front-left
  addFallenRoof(mesh, rnd, tint, { side: -1, keep: (c) => c[2] > -3.55 && c[2] < 3.2, sag: -0.84, restY: 0.64, xShift: -0.35, zShift: -0.12, char: 0.36, lodSlab: [6.2, 0.16, 6.5] });
  addFallenRoof(mesh, rnd, tint, { side: 1, keep: (c) => c[2] > -2.3 && c[2] < 1.7, sag: -0.74, restY: 0.34, xShift: -0.55, zShift: 0.55, rotY: 24, char: 0.46, lodSlab: [3.4, 0.14, 3.6] });
  // charred supporting rafters / ridge pole under and across the roof panels
  const charCol = () => mixc(vary(P.timberDark, rnd, 0.07), P.char, 0.78);
  addBeam(mesh, { from: [-2.4, 0.34, 2.05], to: [1.85, 1.0, -1.35], width: 0.2, height: 0.22, bevel: 0.03, color: charCol() });
  for (const [a, b] of [[[-2.1, 0.72, -1.55], [0.45, 1.02, -0.45]], [[0.55, 0.3, 1.65], [2.45, 0.78, 0.45]], [[-1.35, 0.34, 0.15], [0.55, 0.72, 1.25]], [[1.6, 0.28, 2.35], [2.55, 0.62, 1.55]]]) addBeam(mesh, { from: a, to: b, width: 0.12, height: 0.15, bevel: 0.022, color: charCol() });
  // broken joists + floor boards visible in the ruin
  for (const z of [-1.6, -0.4, 0.8, 1.9]) addBeam(mesh, { from: [-halfW + 0.15, floorY - 0.02, z], to: [halfW - 0.25, floorY - 0.02, z], width: 0.11, height: 0.14, bevel: 0.018, color: mixc(P.timberDark, P.char, 0.62) });
  for (let i = 0; i < 6; i += 1) addBox(mesh, { center: [-1.9 + (rnd() - 0.5) * 0.14, floorY + 0.08, -2.35 + i * 0.34], size: [0.95 + rnd() * 0.12, 0.04, 0.3], bevel: 0.012, color: mixc(vary(P.plankPale, rnd, 0.06), P.char, 0.55), basis: eulerBasis([0, (rnd() - 0.5) * 3, (rnd() - 0.5) * 2.5]) });
  // splintered uprights
  for (const [x, z, h, lean] of [[-halfW, 2.55, 2.1, [3, -2]], [-halfW + 0.85, -halfD, 2.0, [-2, 4]], [0.4, -halfD, 1.65, [5, -3]], [halfW, -2.2, 1.9, [-2, 3]]]) {
    addBox(mesh, { center: [x, floorY + h / 2, z], size: [0.28, h, 0.28], bevel: 0.03, color: charCol(), basis: eulerBasis([lean[0], 0, lean[1]]) });
    addSpike(mesh, { at: [x + lean[0] * 0.02, floorY + h, z], dir: [lean[0] * 0.02, 1, -lean[1] * 0.02], len: 0.36, r: 0.095, sides: 5, color: P.charMid, phase: rnd() });
  }
  // still stumps: ragged pedestals + broken vat shells leaning outward; scorched, no fireboxes
  addStill(mesh, rnd, { x: -stillX, z: stillZ, body: 'copper', pedestal: 'stub', glow: false, soot: 0.72, y0: 1.14, h: 6.0, broken: 0.68, tiltX: 0, tiltZ: -6.5, seed: 4 });
  addStill(mesh, rnd, { x: stillX, z: stillZ, body: 'iron', pedestal: 'stub', glow: false, soot: 0.72, y0: 1.08, h: 6.0, broken: 0.72, tiltX: 3.5, tiltZ: 8.5, seed: 9 });
  // torn vat shards / bent coil plates on the ground beside the stumps
  for (const [px, py, pz, ry, rx, sz, col] of [
    [-4.55, 0.16, 0.55, 28, 6, [0.95, 0.09, 0.62], P.copperDark], [-4.75, 0.13, -0.55, -34, -8, [0.72, 0.08, 0.52], P.verdigris],
    [4.7, 0.17, 0.15, -26, 9, [1.0, 0.1, 0.58], P.iron], [4.45, 0.12, 1.45, 44, -5, [0.7, 0.08, 0.5], P.ironRust],
    [-4.15, 0.11, -2.15, 58, 3, [0.62, 0.07, 0.42], P.copper],
  ]) addBox(mesh, { center: [px, py, pz], size: sz, bevel: 0.028, color: mixc(vary(col, rnd, 0.1), P.char, 0.4), edgeColor: scalec(col, 1.05), basis: eulerBasis([rx, ry, (rnd() - 0.5) * 20]) });
  // pipes on the ground + toppled converter coil rings / brackets
  addStillPipes(mesh, rnd, { mode: 'destroyed' });
  addConverter(mesh, rnd, { mode: 'wreck' });
  // crushed / overturned hopper + ore crates, barrels and a dead firebox door
  addHopper(mesh, rnd, { state: 'collapsed' });
  for (const [px, py, pz, ry] of [[-2.45, 0.12, 2.75, 20], [-2.95, 0.13, 2.35, -16]]) addBox(mesh, { center: [px, py, pz], size: [0.72, 0.2, 0.56], bevel: 0.03, color: mixc(P.plankPale, P.char, 0.5), basis: eulerBasis([0, ry, (rnd() - 0.5) * 12]) });
  addBarrel(mesh, rnd, -1.95, 2.95, { r: 0.29, h: 0.42, broken: true, stave: mixc(P.timberDark, P.char, 0.45), rot: 0.5, palette: P });
  addBarrel(mesh, rnd, 4.1, 1.35, { r: 0.28, h: 0.45, broken: true, stave: mixc(P.timberDark, P.char, 0.45), rot: 1.1, palette: P });
  // fallen hanging sign board + painted panel on the front-left rubble
  addBox(mesh, { center: [-1.75, 0.14, 2.95], size: [0.74, 0.06, 0.5], bevel: 0.022, color: mixc(P.timber, P.char, 0.42), basis: eulerBasis([4, 28, 6]) });
  addBox(mesh, { center: [-1.74, 0.18, 2.95], size: [0.58, 0.02, 0.36], bevel: 0, color: mixc(P.signBg, P.char, 0.35), basis: eulerBasis([4, 28, 6]) });
  // collapsed furnace-side debris: dead firebox door + iron chain stub
  addBox(mesh, { center: [-4.15, 0.2, 0.95], size: [0.72, 0.1, 0.56], bevel: 0.028, color: mixc(P.iron, P.char, 0.45), edgeColor: P.ironLight, basis: eulerBasis([6, 34, -8]) });
  // scattered aether crystals (spilled raw charge) across the front / rubble / still feet
  for (const [cx, cy, cz, n, col, dir] of [
    [-1.55, 0.05, 2.35, 4, P.aether, [0.1, 1, 0.25]], [-2.35, 0.05, 1.55, 3, P.aetherViolet, [-0.2, 1, 0.15]],
    [-0.55, 0.2, 2.85, 3, P.aether, [0.25, 1, 0.3]], [0.55, 0.25, 2.55, 3, P.aetherViolet, [-0.1, 1, 0.35]],
    [1.85, 0.25, 2.55, 4, P.aether, [0.2, 1, 0.3]], [2.85, 0.08, 3.15, 3, P.aether, [-0.25, 1, 0.25]],
    [4.25, 0.05, 1.95, 3, P.aetherViolet, [0.3, 1, 0.2]], [-3.85, 0.05, 1.95, 3, P.aether, [-0.25, 1, 0.3]],
    [0.15, 0.75, 0.15, 3, P.aether, [0.15, 1, 0.2]], [3.85, 0.08, -0.1, 2, P.aetherViolet, [0.25, 1, 0.1]],
  ]) addCrystalCluster(mesh, rnd, { x: cx, y: cy, z: cz, dir, count: isLod1() ? 1 : n, len: 0.3 + rnd() * 0.16, r: 0.062, colors: col, spread: 0.85 });
  // rubble fields + ash + fallen tiles (dark graded)
  addRubblePile(mesh, rnd, { cx: 0.3, cz: 0.35, rx: 2.55, rz: 2.25, count: 30, yMax: 1.0, big: 0.48, small: 0.16, darken: 0.55, tiles: 14, palette: P, ash: true });
  addRubblePile(mesh, rnd, { cx: -3.2, cz: 1.9, rx: 1.15, rz: 1.05, count: 12, yMax: 0.5, big: 0.34, small: 0.12, darken: 0.42, tiles: 6, palette: P });
  addRubblePile(mesh, rnd, { cx: 3.25, cz: 1.95, rx: 1.15, rz: 1.05, count: 12, yMax: 0.5, big: 0.34, small: 0.12, darken: 0.45, tiles: 6, palette: P });
  addRubblePile(mesh, rnd, { cx: 0.2, cz: -2.6, rx: 2.0, rz: 0.9, count: 14, yMax: 0.55, big: 0.36, small: 0.12, darken: 0.5, tiles: 7, palette: P });
  addBlob(mesh, { center: [-0.2, 0.02, 0.9], radii: [2.4, 0.13, 1.8], seg: 8, rings: 3, color: mixc(P.ash, P.soot, 0.3), colorFn: (p) => scalec(mixc(P.ash, P.soot, 0.35), 0.85 + 0.3 * hash3(p[0] * 5, p[1] * 5, p[2] * 5)), floor: 0.01 });
  return {
    mesh, height: 3.7,
    colliders: [
      { center: [0.4, 0.65, 0.3], size: [4.2, 1.3, 3.6] },         // collapsed roof + rubble mound (blocks entrance)
      { center: [-stillX, 1.5, stillZ], size: [2.5, 3.0, 2.5] },   // broken copper still stump + pedestal
      { center: [stillX, 1.4, stillZ], size: [2.5, 2.8, 2.5] },    // broken iron still stump + pedestal
      { center: [-1.9, 0.75, -halfD], size: [2.2, 1.5, 0.9] },     // back-left wall stub + roof
      { center: [-halfW + 0.1, 0.8, 1.7], size: [1.2, 1.6, 1.1] }, // left wall stub + debris
      { center: [2.3, 0.6, -1.9], size: [2.2, 1.2, 1.0] },         // right rear wall stub + rubble
      { center: [hopperX, 0.5, hopperZ], size: [1.5, 1.0, 1.2] },  // collapsed hopper wreck
    ],
  };
}

// ── emit ─────────────────────────────────────────────────────────────────────────────────────
const stateOrder = NO_LOD ? ['under_construction', 'intact', 'damaged', 'destroyed'] : ['under_construction', 'intact', 'damaged', 'destroyed'];
await emitAsset({
  assetId: ASSET_ID, stateOrder, lodDist: 45.0, roughness: 0.80, budget: 15000,
  builders: { under_construction: buildUnderConstruction, intact: buildIntact, damaged: buildDamaged, destroyed: buildDestroyed },
  meta: {
    name: 'Aether Refinery', door_direction: '+Z',
    footprint: { width: 11.5, depth: 10.4, wall_w: 6.0, wall_d: 6.0, note: 'wall rectangle 6.0 x 6.0 m (halfW 3, halfD 3); bounds include the two external stills at x ±3.6, z -1.2 (radius ~1.05 + pedestal 1.02), the front crystal hopper (x 1.95, z 3.62), steps and roof overhang (roof 8.24 x 8.03 m).' },
    door_clearance: { x_min: -0.58, x_max: 0.58, z: 3.0, height: 2.3, note: 'walkable door opening on the +Z face, centre x=0; steps in front are 0-0.3 m high (no collider)' },
    region_tag: 'temperate_village', role: 'aether crystal refining / distilling station', states_swap_in_place: true,
    identity: { still_xy: [[-stillX, stillZ], [stillX, stillZ]], still_bodies: ['copper', 'iron'], still_height_m: 8.6, converter_xy_z: [0, 9.8, 0], hopper_xy: [hopperX, hopperZ], roof_ridge_y: ridgeTop, window_glow: '#9fe6ff', still_fire_glow: '#ffb347', crystal_blue: '#8ee6ff', crystal_violet: '#c79eff' },
    source_packs: ['Medieval Village MegaKit (Quaternius, CC0)', 'Fantasy Props MegaKit (Quaternius, CC0): Prop_Crate'],
  },
});
