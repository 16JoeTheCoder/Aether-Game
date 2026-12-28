// build_rock_arch.mjs — natural stone arch landmark (~13 m wide x ~9.4 m high, walk-through opening clear).
// Two massive chipped/strata rock legs (strata blocks + rounded stratified boulders + buttress outcrops) +
// spanning arch of non-uniform jittered interlocking slabs with proud outer cap wedges, dark undercut soffit,
// crest slabs/humps, moss/lichen drapes, hanging vines/root strands, ground boulders + tufts/flowers.
// Region: SUNLIT_WILDS. Colliders: legs only (opening walkable, ~5.6 m clear).
// Usage: node assets/tools/asset-pipeline/pairs/f2-world-b/build_rock_arch.mjs
import {
  ColourMesh, hex, mixc, scalec, addBox, addBlob, addSpike, rng, hash3, DEG, eulerBasis, applyBasis,
  vadd, vmul, vnorm, vary,
  addChip, addGroundRock, addStratRock, addMossPatch, addMossDrape, addLichen, addGrassTuft, addFlowers, addVine, addStrataBlock, addBarkTube,
  PAL_COMMON, isMain,
} from './lib_props.mjs';
import { emitAsset, reportRow } from './lib_world.mjs';

export const PAL_ARCH = PAL_COMMON;

const ARC = { cx: 0, cy: 4.75, Rx: 4.55, Ry: 3.3, th0: 169, th1: 11 };
// non-uniform voussoir cuts (fractions of the arc) so slab widths vary naturally
const CUTS = [0, 0.075, 0.17, 0.235, 0.33, 0.405, 0.5, 0.575, 0.67, 0.745, 0.84, 0.92, 1.0];

function archPoint(thetaDeg, offN = 0) {
  const t = thetaDeg * DEG;
  const P = [ARC.cx + ARC.Rx * Math.cos(t), ARC.cy + ARC.Ry * Math.sin(t), 0];
  const N = vnorm([Math.cos(t) / ARC.Rx, Math.sin(t) / ARC.Ry, 0]);
  return { P: vadd(P, vmul(N, offN)), N, T: vnorm([-ARC.Rx * Math.sin(t), ARC.Ry * Math.cos(t), 0]) };
}
function archBasis(thetaDeg, dTheta = 0, roll = 0) {
  const t = (thetaDeg + dTheta) * DEG;
  let T = vnorm([-ARC.Rx * Math.sin(t), ARC.Ry * Math.cos(t), 0]);
  const N = vnorm([Math.cos(t) / ARC.Rx, Math.sin(t) / ARC.Ry, 0]);
  if (roll) { const r = roll * DEG; const Z = [0, 0, 1]; T = vnorm(vadd(vmul(T, Math.cos(r)), vmul(Z, Math.sin(r)))); }
  return [T, N, [0, 0, 1]];
}
const slopeOf = (basis) => Math.atan2(basis[0][1], basis[0][0]);

export function buildRockArch(lod) {
  const P = PAL_ARCH; const rnd = rng(7101);
  const vcol = new ColourMesh(); const glow = new ColourMesh();
  const stoneCols = [P.stone[0], P.stone[1], P.stone[2], P.stone[3], P.stone[4], P.stone[5]];
  const warm = [P.stone[2], P.stone[5], P.ochre[1], P.ochre[0], hex('#8a7e68'), P.stone[4], P.stone[1]];
  const cool = [P.stone[0], P.stoneCool[0], P.stoneCool[1], P.stone[3], P.ochre[2], P.stone[1], P.stoneDark[1]];
  const allCols = stoneCols.concat(P.ochre, P.stoneCool);
  const mossDrape = (x, y, z, dir, w = 0.75, h = 0.7, gold = false) => addMossDrape(vcol, rnd, { x, y, z, w, h, dir, thick: 0.17, P, gold });

  // ── LEGS: stepped strata stacks + big rounded stratified boulders wrapping the corners ──
  for (const s of [-1, 1]) {
    const lx = s * 4.32;
    const stack = [
      { y: 0.74, size: [3.3, 1.56, 3.25], dx: 0.02, dz: 0.05, bands: 3, cols: cool, yaw: 5 },
      { y: 2.02, size: [2.8, 1.28, 2.6], dx: 0.12, dz: -0.1, bands: 2, cols: stoneCols, yaw: -12 },
      { y: 3.2, size: [2.96, 1.22, 2.78], dx: -0.14, dz: 0.1, bands: 2, cols: warm, yaw: 11 },
      { y: 4.32, size: [2.7, 1.24, 2.5], dx: 0.1, dz: -0.08, bands: 2, cols: stoneCols, yaw: -10 },
      { y: 5.2, size: [3.05, 0.64, 2.55], dx: -0.03, dz: 0.04, bands: 1, cols: warm, yaw: 7 },
    ];
    for (let i = 0; i < stack.length; i += 1) {
      const b = stack[i];
      addStrataBlock(vcol, rnd, {
        center: [lx + s * b.dx, b.y, b.dz],
        size: b.size, bands: lod ? 1 : b.bands, cols: b.cols,
        rot: [(rnd() - 0.5) * 5, b.yaw * s + (rnd() - 0.5) * 9, (rnd() - 0.5) * 5 + s * 1.2],
        seamCol: P.stoneDark[0], chips: lod ? 1 : 2 + (i % 2), chipCols: allCols, crack: !lod && i > 0,
        bandTilt: 3.0, step: 0.08, topIdx: i === 4 ? 5 : 2,
      });
    }
    // big rounded stratified boulders bulging off the corners (organic silhouette, not a crate stack)
    addStratRock(vcol, rnd, { x: lx + s * 1.5, y: 0, z: 0.85, rx: 1.15, ry: 1.38, rz: 1.12, cols: cool, bands: 5, moss: 0.5, P, seg: lod ? 6 : 8, rings: lod ? 3 : 5 });
    addStratRock(vcol, rnd, { x: lx - s * 0.45, y: 0.15, z: 1.62, rx: 0.98, ry: 1.12, rz: 0.66, cols: warm, bands: 4, moss: 0.35, P, seg: lod ? 6 : 8, rings: lod ? 3 : 5 });
    addStratRock(vcol, rnd, { x: lx + s * 0.7, y: 1.65, z: -1.55, rx: 0.95, ry: 1.15, rz: 0.7, cols: stoneCols, bands: 4, moss: 0.4, P, seg: lod ? 6 : 8, rings: lod ? 3 : 4 });
    addStratRock(vcol, rnd, { x: lx - s * 0.35, y: 0, z: -1.55, rx: 0.95, ry: 0.85, rz: 0.82, cols: cool, bands: 3, moss: 0.45, P, seg: lod ? 5 : 7, rings: lod ? 3 : 4, mossGold: true });
    addStratRock(vcol, rnd, { x: lx - s * 1.25, y: 2.15, z: 0.25, rx: 0.88, ry: 1.08, rz: 1.18, cols: warm, bands: 4, moss: 0.35, P, seg: lod ? 6 : 8, rings: lod ? 3 : 4 });
    addStratRock(vcol, rnd, { x: lx + s * 0.55, y: 2.85, z: 1.15, rx: 1.05, ry: 0.95, rz: 0.72, cols: stoneCols, bands: 4, moss: 0.5, P, seg: lod ? 6 : 8, rings: lod ? 3 : 4 });
    addStratRock(vcol, rnd, { x: lx - s * 0.15, y: 3.35, z: -1.35, rx: 1.15, ry: 0.9, rz: 0.78, cols: cool, bands: 4, moss: 0.4, P, seg: lod ? 6 : 8, rings: lod ? 3 : 4 });
    addStratRock(vcol, rnd, { x: lx + s * 0.2, y: 1.95, z: 1.35, rx: 1.05, ry: 0.95, rz: 0.72, cols: cool, bands: 4, moss: 0.45, P, seg: lod ? 6 : 8, rings: lod ? 3 : 4 });
    addStratRock(vcol, rnd, { x: lx + s * 0.55, y: 3.95, z: 1.1, rx: 0.98, ry: 0.8, rz: 0.66, cols: warm, bands: 3, moss: 0.5, P, seg: lod ? 5 : 7, rings: lod ? 3 : 4 });
    // dark recessed shadow block at the arch springer
    addBox(vcol, { center: [lx - s * 0.72, 5.42, 0], size: [1.55, 0.36, 2.32], bevel: 0.07, color: P.stoneDark[0] });
    if (!lod) {
      // vertical fracture slits + protruding fractured face slabs
      for (let k = 0; k < 2; k += 1) {
        const y = 1.7 + k * 1.9 + rnd() * 0.4;
        const zz = (k ? 1 : -1) * (s > 0 ? 1.52 : 1.62);
        addBox(vcol, { center: [lx + (rnd() - 0.5) * 1.1, y, zz], size: [0.075, 1.0 + 0.5 * rnd(), 0.05], bevel: 0, basis: eulerBasis([0, 0, (rnd() - 0.5) * 0.55]), color: scalec(P.stoneDark[0], 0.8) });
      }
      for (let k = 0; k < 3; k += 1) {
        const yy = 1.15 + k * 1.35 + rnd() * 0.3; const zz = (k % 2 ? -1 : 1) * (1.55 + 0.05 * k);
        addStrataBlock(vcol, rnd, {
          center: [lx + (rnd() - 0.5) * 1.45, yy, zz], size: [0.9 + 0.45 * rnd(), 0.62 + 0.28 * rnd(), 0.34],
          bands: 1, cols: [allCols[Math.floor(rnd() * allCols.length)], warm[k % 4]], rot: [(rnd() - 0.5) * 8, (rnd() - 0.5) * 24, (rnd() - 0.5) * 22],
          seamCol: null, chips: 2, chipCols: allCols, crack: false, bevel: 0.05,
        });
      }
      // moss drapes hanging over ledges + lichen crusts
      mossDrape(lx - s * 0.9, 2.62, 1.42, [0, 1], 0.72, 0.34, false);
      mossDrape(lx + s * 0.55, 4.9, 1.36, [0, 1], 0.6, 0.32, true);
      mossDrape(lx + s * 1.2, 2.75, -1.42, [0, -1], 0.62, 0.42, false);
      mossDrape(lx - s * 1.42, 1.9, 0.45, [s, 0], 0.55, 0.5, false);
      addLichen(vcol, rnd, { x: lx - s * 0.4, y: 3.0, z: 1.56, rx: 0.42, rz: 0.26, rotY: 0, P });
      addLichen(vcol, rnd, { x: lx + s * 0.5, y: 4.15, z: -1.5, rx: 0.36, rz: 0.24, rotY: 30, P });
      addLichen(vcol, rnd, { x: lx - s * 1.52, y: 2.1, z: 0.3, rx: 0.3, rz: 0.44, rotY: 70, P });
      addLichen(vcol, rnd, { x: lx + s * 0.2, y: 1.35, z: 1.62, rx: 0.34, rz: 0.2, rotY: 5, P });
    }
    addMossPatch(vcol, rnd, { x: lx - s * 0.55, y: 5.4, z: 0.5, rx: 0.85, ry: 0.22, rz: 0.62, P, seg: lod ? 5 : 8 });
  }

  // ── ARCH RING: non-uniform jittered interlocking slabs + proud outer cap wedges + undercut lips ──
  const n = CUTS.length - 1;
  for (let i = 0; i < n; i += 1) {
    const th0 = ARC.th0 - (ARC.th0 - ARC.th1) * CUTS[i];
    const th1 = ARC.th0 - (ARC.th0 - ARC.th1) * CUTS[i + 1];
    const th = (th0 + th1) / 2;
    const dTh = (th0 - th1) * DEG;
    const arcMid = Math.hypot(ARC.Rx * Math.sin(th * DEG), ARC.Ry * Math.cos(th * DEG));
    const len = arcMid * dTh * (1.04 + 0.1 * rnd());
    const haunch = Math.abs(Math.cos(th * DEG));
    const thick = 1.18 + 0.5 * haunch + (rnd() - 0.5) * 0.22;
    const depth = 2.5 + 0.45 * haunch + (rnd() - 0.5) * 0.42;
    const offN = (rnd() - 0.5) * 0.24 + (i % 2 ? 0.05 : -0.05);
    const { P: C0 } = archPoint(th, offN);
    const center = [C0[0] + (rnd() - 0.5) * 0.08, C0[1], (rnd() - 0.5) * 0.32];
    const basis = archBasis(th, (rnd() - 0.5) * 8, (rnd() - 0.5) * 6);
    const base = vary(allCols[Math.floor(rnd() * allCols.length)], rnd, 0.06);
    const top = vary(mixc(P.stone[5], warm[Math.floor(rnd() * warm.length)], 0.35 + 0.25 * rnd()), rnd, 0.05);
    addBox(vcol, {
      center, size: [len, thick, depth], bevel: 0.1, basis,
      color: (f) => {
        if (f.axis === 1 && f.s === 1) return top;
        if (f.axis === 1 && f.s === -1) return scalec(mixc(base, P.stoneDark[0], 0.6), 0.66);
        if (f.axis === 2 && f.s === 1) return hash3(i, 2, 7) > 0.6 ? vary(mixc(base, P.ochre[0], 0.35), rnd, 0.06) : vary(base, rnd, 0.07);
        if (f.axis === 2 && f.s === -1) return scalec(base, 0.76);
        return vary(hash3(i, f.s, 3) > 0.5 ? base : warm[(i + 1) % warm.length], rnd, 0.07);
      },
    });
    // proud outer cap wedge on every slab (stepped, rough outer arc; brighter sun-bleached top)
    {
      const capThick = 0.44 + 0.24 * rnd();
      const { P: C2 } = archPoint(th, offN + thick * 0.5 + capThick * 0.22);
      const capB = archBasis(th, (rnd() - 0.5) * 12, (rnd() - 0.5) * 5);
      const capCol = vary(mixc(top, allCols[Math.floor(rnd() * allCols.length)], 0.3), rnd, 0.06);
      addBox(vcol, {
        center: [C2[0], C2[1], (rnd() - 0.5) * 0.5], size: [len * (0.78 + 0.16 * rnd()), capThick, depth * (0.82 + 0.12 * rnd())], bevel: 0.09, basis: capB,
        color: (f) => (f.axis === 1 && f.s === 1 ? mixc(capCol, P.stone[4], 0.4) : f.axis === 1 ? scalec(capCol, 0.55) : vary(capCol, rnd, 0.08)),
      });
    }
    if (!lod) {
      const P3 = (x, y, z) => vadd(center, applyBasis(basis, [x, y, z]));
      // strata seam band + crack on front/back faces
      for (const zs of [1, -1]) {
        addBox(vcol, { center: P3((rnd() - 0.5) * len * 0.2, (rnd() - 0.5) * 0.35, zs * (depth / 2 + 0.006)), size: [len * 0.84, 0.08, 0.04], bevel: 0, basis: eulerBasis([0, 0, (rnd() - 0.5) * 0.25 + slopeOf(basis)]), color: scalec(P.stoneDark[0], 0.9) });
      }
      if (i % 2 === 0) addBox(vcol, { center: P3((rnd() - 0.5) * len * 0.4, (rnd() - 0.5) * 0.3, depth / 2 + 0.008), size: [0.06, thick * (0.4 + 0.3 * rnd()), 0.035], bevel: 0, basis: eulerBasis([0, 0, (rnd() - 0.5) * 0.9 + slopeOf(basis)]), color: scalec(P.stoneDark[0], 0.72) });
      // cheek chips / spalls on corners
      for (let k = 0; k < 2; k += 1) {
        const cx = (k ? 1 : -1) * len * 0.42, cy = (rnd() - 0.5) * thick * 0.4, cz = (rnd() > 0.5 ? 1 : -1) * depth * 0.47;
        const p = P3(cx, cy, cz);
        addChip(vcol, rnd, { x: p[0], y: p[1], z: p[2], s: 0.2 + 0.13 * rnd(), col: vary(allCols[Math.floor(rnd() * allCols.length)], rnd, 0.1) });
      }
    }
    // dark interlocking underside lip on alternating slabs (undercut read)
    if (i % 2 === 1 || i === 0 || i === n - 1) {
      const { P: Ci } = archPoint(th, offN - thick * 0.5 + 0.1);
      const b2 = archBasis(th, (rnd() - 0.5) * 6, 0);
      addBox(vcol, {
        center: [Ci[0], Ci[1], (rnd() - 0.5) * 0.22], size: [len * 0.82, 0.26, depth * 0.8], bevel: 0.06, basis: b2,
        color: (f) => (f.axis === 1 && f.s === -1 ? scalec(P.stoneDark[0], 0.8) : scalec(mixc(allCols[(i + 2) % allCols.length], P.stoneDark[1], 0.4), 0.82)),
      });
    }
  }

  // ── CREST: big irregular slabs + stratified humps + karst nubs (uneven ridge ~9.4 m) ──
  if (!lod) {
    const crest = [[58, 0.32, 1.9, 0.95, 2.2, 14, 9], [78, 0.52, 1.7, 1.1, 2.4, -10, -7], [98, 0.42, 2.0, 0.9, 2.15, 18, 6], [118, 0.3, 1.65, 0.8, 2.0, -16, -8], [140, 0.1, 1.35, 0.62, 1.8, 22, 10], [40, 0.08, 1.3, 0.55, 1.7, 18, -8]];
    for (let ci = 0; ci < crest.length; ci += 1) {
      const [th, lift, len, thk, dep, yaw, roll] = crest[ci];
      const { P: C } = archPoint(th, 0.38 + lift * 0.55);
      const b = archBasis(th, yaw, roll);
      const base = vary(allCols[Math.floor(rnd() * allCols.length)], rnd, 0.07);
      addBox(vcol, {
        center: [C[0], C[1] + 0.1, (rnd() - 0.5) * 0.55], size: [len, thk, dep], bevel: 0.1, basis: b,
        color: (f) => (f.axis === 1 && f.s === 1 ? vary(mixc(P.stone[5], base, 0.4), rnd, 0.05) : f.axis === 1 ? scalec(base, 0.58) : vary(base, rnd, 0.08)),
      });
      addChip(vcol, rnd, { x: C[0] + (rnd() - 0.5) * len, y: C[1] + thk * 0.35, z: (rnd() > 0.5 ? 1 : -1) * dep * 0.48, s: 0.26, col: vary(allCols[Math.floor(rnd() * allCols.length)], rnd, 0.1) });
      if (ci % 2 === 0) addMossPatch(vcol, rnd, { x: C[0], y: C[1] + 0.55, z: (rnd() - 0.5) * 0.8, rx: 0.7, ry: 0.17, rz: 0.55, P, gold: ci === 2 });
    }
    // rounded stratified hump + karst nubs breaking the ridge line
    addStratRock(vcol, rnd, { x: -0.35, y: 7.6, z: -0.3, rx: 1.1, ry: 0.75, rz: 1.0, cols: warm, bands: 3, moss: 0.5, P });
    const nubs = [[74, 0.75, 0.58, 0.6], [94, 0.85, 0.62, 0.64], [110, 0.55, 0.4, 0.48], [54, 0.4, 0.36, 0.42]];
    for (const [th, lift, h, r] of nubs) {
      const { P: C } = archPoint(th, 0.42 + lift * 0.25);
      addSpike(vcol, { at: [C[0], C[1] - 0.1, C[2] + (rnd() - 0.5) * 0.5], dir: [(rnd() - 0.5) * 0.4, 1, (rnd() - 0.5) * 0.35], len: h + 0.32, r, sides: 6, color: vary(warm[Math.floor(rnd() * warm.length)], rnd, 0.08), tipColor: P.stoneLight, cap: false });
      addChip(vcol, rnd, { x: C[0] + 0.35, y: C[1], z: C[2] + 0.3, s: 0.22, col: vary(allCols[Math.floor(rnd() * allCols.length)], rnd, 0.1) });
    }
    // front/back brow plates (layered fractured faces at the haunches + crown cheeks)
    for (const [th, zs, w, h] of [[24, 1, 1.25, 1.15], [22, -1, 1.1, 1.0], [152, 1, 1.2, 1.05], [154, -1, 1.05, 0.95], [56, 1, 1.0, 0.8], [120, -1, 1.05, 0.82], [84, 1, 0.95, 0.62], [104, -1, 0.95, 0.68]]) {
      const { P: C } = archPoint(th, -0.12);
      const b = archBasis(th, (rnd() - 0.5) * 18, (rnd() - 0.5) * 8);
      const base = vary(allCols[Math.floor(rnd() * allCols.length)], rnd, 0.07);
      addBox(vcol, {
        center: [C[0], C[1], zs * 1.6], size: [w, h, 0.44], bevel: 0.08, basis: b,
        color: (f) => (f.axis === 2 ? (f.s === zs ? vary(base, rnd, 0.07) : scalec(base, 0.66)) : vary(base, rnd, 0.08)),
      });
      addChip(vcol, rnd, { x: C[0] + w * 0.3, y: C[1] + h * 0.3, z: zs * 1.8, s: 0.22, col: vary(allCols[Math.floor(rnd() * allCols.length)], rnd, 0.1) });
    }
  }

  // ── UNDERCUT SOFFIT DRIPS + HANGING VINES / ROOT STRANDS ──
  const hang = [
    [30, 1.6, 0], [42, 1.1, 1], [56, 2.1, 0], [68, 1.2, 1], [82, 2.3, 0], [96, 1.3, 1], [110, 2.0, 0], [124, 1.2, 1], [138, 1.8, 0], [152, 1.2, 1],
  ];
  for (let hi = 0; hi < hang.length; hi += 1) {
    const [th, len, isRoot] = hang[hi];
    const { P: C } = archPoint(th, -0.5);
    const vx = C[0] + (rnd() - 0.5) * 0.55, vz = (rnd() - 0.5) * 1.0;
    const topY = C[1] - 0.1;
    if (isRoot) addVine(vcol, rnd, { x: vx, y: topY, z: vz, len: len * 0.8, sway: 0.2, r0: 0.07, r1: 0.03, col: vary(P.bark[1], rnd, 0.1), leaves: lod ? 0 : 2, P });
    else addVine(vcol, rnd, { x: vx, y: topY, z: vz, len, sway: 0.3, r0: 0.055, r1: 0.026, col: vary(P.leafDark, rnd, 0.1), leafCols: P.leaf, leaves: lod ? 1 : 4, P });
  }
  // creeping root strands down the outer leg faces (bark grain tubes)
  if (!lod) {
    for (const s of [-1, 1]) {
      for (let k = 0; k < 2; k += 1) {
        const bx = s * (4.32 + (k ? -1.15 : 1.25)); const bz = (k ? -1 : 1) * 1.62;
        addBarkTube(vcol, {
          points: [[bx, 4.75, bz * 0.72], [bx + s * 0.12, 3.6, bz * 0.96], [bx - s * 0.12, 2.4, bz * 1.04], [bx + s * 0.2, 1.1, bz * 1.08], [bx + s * 0.55, 0.12, bz * 1.12]],
          radii: [0.14, 0.13, 0.11, 0.1, 0.075], sides: 5, cols: P.bark, P, phase: k + s,
        });
      }
    }
  }

  // ── MOSS / LICHEN ON ARCH ──
  const mossSpots = [26, 48, 66, 88, 106, 126, 148, 160];
  for (let mi = 0; mi < mossSpots.length; mi += 1) {
    const th = mossSpots[mi];
    const { P: C2 } = archPoint(th, 0.52 + 0.08 * (mi % 2));
    if (mi % 2 === 0) addMossPatch(vcol, rnd, { x: C2[0], y: C2[1] + 0.2, z: (rnd() - 0.5) * 0.9, rx: 0.75 + 0.2 * rnd(), ry: 0.17, rz: 0.52, P, gold: mi % 4 === 0, seg: lod ? 5 : 7 });
    else mossDrape(C2[0] - 0.2, C2[1] + 0.1, 1.38, [0, 1], 0.66, 0.36, false);
  }
  if (!lod) for (let li = 0; li < 7; li += 1) {
    const th = 28 + li * 21; const { P: C } = archPoint(th, 0.05);
    addLichen(vcol, rnd, { x: C[0] + (rnd() - 0.5) * 0.4, y: C[1] + (rnd() - 0.5) * 0.5, z: (li % 2 ? 1 : -1) * 1.5, rx: 0.34, rz: 0.2, rotY: 0, P });
  }

  // ── GROUND: boulders, pebbles, grass, flowers outside the walking lane ──
  const rocks = [
    [-5.2, 1.7, 0.78, 0.52, 0.66], [-5.15, -1.7, 0.75, 0.46, 0.62], [5.25, 1.6, 0.78, 0.54, 0.66], [5.15, -1.65, 0.75, 0.48, 0.6],
    [-3.55, 2.3, 0.5, 0.32, 0.42], [3.6, 2.25, 0.48, 0.3, 0.4], [-3.5, -2.3, 0.55, 0.34, 0.45], [3.55, -2.2, 0.5, 0.3, 0.4],
    [-5.7, 0.2, 0.55, 0.38, 0.5], [5.7, 0.25, 0.52, 0.36, 0.48],
  ];
  for (let i = 0; i < (lod ? 6 : rocks.length); i += 1) {
    const [x, z, rx, ry, rz] = rocks[i];
    addGroundRock(vcol, rnd, { x, z, rx, ry, rz, cols: i % 2 ? cool : stoneCols, seg: lod ? 5 : 7, rings: lod ? 3 : 4 });
  }
  if (!lod) for (let i = 0; i < 14; i += 1) {
    const s = i % 2 ? 1 : -1; const x = s * (3.35 + rnd() * 2.4); const z = (rnd() > 0.5 ? 1 : -1) * (1.9 + rnd() * 1.05);
    addChip(vcol, rnd, { x, y: 0.1, z, s: 0.14 + 0.14 * rnd(), col: vary(allCols[Math.floor(rnd() * allCols.length)], rnd, 0.1) });
  }
  for (let i = 0; i < (lod ? 4 : 14); i += 1) {
    const s = i % 2 ? 1 : -1; const x = s * (3.1 + rnd() * 3.1); const z = (i % 4 < 2 ? 1 : -1) * (1.85 + rnd() * 1.15);
    addGrassTuft(vcol, rnd, { x, y: 0, z, h: 0.36 + 0.24 * rnd(), n: lod ? 3 : 6, P, spread: 1.15 });
  }
  if (!lod) {
    for (const [x, z] of [[-4.0, 2.42], [4.25, 2.32], [-5.85, -1.1], [5.85, 1.0]]) addFlowers(vcol, rnd, { x, y: 0, z, n: 4, h: 0.3, P });
    // fallen broken slabs leaning on the legs
    addStrataBlock(vcol, rnd, { center: [-5.65, 0.46, -0.4], size: [0.9, 0.46, 1.4], bands: 1, cols: [stoneCols[1], warm[0]], rot: [8, 28, 34], seamCol: P.stoneDark[0], chips: 2, chipCols: allCols, crack: false, bevel: 0.06 });
    addStrataBlock(vcol, rnd, { center: [4.9, 0.34, 2.02], size: [0.8, 0.36, 1.1], bands: 1, cols: [stoneCols[2], cool[1]], rot: [-6, -22, 12], seamCol: P.stoneDark[0], chips: 2, chipCols: allCols, crack: false, bevel: 0.05 });
  }

  const colliders = [
    { center: [-4.3, 2.72, 0], size: [2.95, 5.45, 3.15], label: 'leg_left' },
    { center: [4.3, 2.72, 0], size: [2.95, 5.45, 3.15], label: 'leg_right' },
    { center: [-5.65, 0.85, 0.8], size: [1.25, 1.7, 1.55], label: 'buttress_left' },
    { center: [5.65, 0.85, -0.8], size: [1.25, 1.7, 1.55], label: 'buttress_right' },
  ];
  return { vcol, glow, colliders };
}

const DEF = {
  id: 'rock_arch', rootName: 'RockArch', kind: 'world_object', name: 'Natural Stone Arch',
  build: buildRockArch, budget: 12000, lodDist: 75,
  meta: {
    region_tag: 'SUNLIT_WILDS', states: ['intact'],
    footprint: { width: 13.2, depth: 5.6, opening_clear_width_m: 5.6, opening_clear_height_m: 5.4, note: 'legs at x = +/-4.3 m, walk-through along Z; arch soffit centre >= 6.2 m' },
    silhouette_note: 'two massive warm-grey strata legs wrapped in rounded boulders carrying a jittered interlocking slab arch with stepped cap wedges, brow plates and an uneven mossy crest (~9.6 m); dark undercut soffit with hanging vines; reads as a chunky broken stone ring from 60 m',
    placement_note: 'walk-through axis along Z (approach +Z); place straddling paths/valleys; colliders on legs only, opening 5.6 m wide is unobstructed; also fits BASALT_CANYONS with a darker stone tint',
    clearance: { axis: 'Z', clear_half_width_m: 2.8, clear_height_m: 5.4 },
  },
};

export async function run(which = 'rock_arch') {
  if (which !== 'all' && which !== 'rock_arch') return [];
  const r = await emitAsset({ ...DEF, generator: 'aether f2-world-b build_rock_arch' });
  reportRow(r, DEF.budget);
  return [r];
}
if (isMain(import.meta.url)) run(process.argv[2] || 'rock_arch').catch((e) => { console.error(e); process.exit(1); });
