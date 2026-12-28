// statue_head.mjs — drowned_statue_head: toppled colossal bearded stone king head with a broken
// crenellated crown, stern carved face with a smashed nose + brow crack, hair locks, neck and a
// half-buried plinth, tilted half under water. Built in an upright local frame, tipped by one basis
// (roll -54°, pitch -24° looking up, yaw 22°), then wrapped in world-space kelp, moss, barnacles,
// rubble and the broken nose fragment. Waterline y = 0.
import {
  ColourMesh, LOD, hex, mixc, scalec, clamp01, vary, linearPalette, xformInto, mossBlob,
  addBox, addBeam, addBlob, addSpike, addPost, addTaper, addLathe, addRock,
  addPatina, barnacleCluster, seaweedStrand, rng, hash3, DEG, eulerBasis, applyBasis, mulBasis,
  vadd, vsub, vmul, vnorm, vlerp, rotYbasis,
} from '../lib_water.mjs';

export const PAL = {
  stone: ['#625e56', '#55514a', '#6f6a60', '#494640', '#5c584f', '#403d37'],
  dark: '#22201d', pale: '#827d70', ochre: '#75603f', hair: '#524e47',
  moss: '#5f8a3c', mossDark: '#41632c', mossHi: '#83a54c',
  algae: ['#3f6b45', '#5a8a4a', '#2f5747', '#74a052', '#27473e'],
  barnacle: ['#d6d1bc', '#bdb8a2', '#e2ddc8', '#a8a38e'],
};
const P = linearPalette(PAL);
delete P.algae; P.algae = PAL.algae.map((h) => hex(h));

// tip basis: roll about Z (-54°, crown swings to +X and up), pitch about X (-24°, face looks up), yaw 22°
const TIP = mulBasis(rotYbasis(22), mulBasis(eulerBasis([-24, 0, 0]), eulerBasis([0, 0, -54])));
const OFF = [0.42, 0.79, -0.28];
const Bp = (p) => vadd(applyBasis(TIP, p), OFF);

function stoneShade(base, rnd, { light = 0.24, varyAmt = 0.07 } = {}) {
  return (c, n) => {
    const up = clamp01(n[1] * 0.5 + 0.5);
    const k = hash3(c[0] * 2.3, c[1] * 2.3, c[2] * 2.3);
    let col = mixc(base, P.pale, light * up + 0.1 * k);
    if (k > 0.8) col = mixc(col, P.ochre, 0.18);
    else if (k < 0.16) col = scalec(col, 0.85);
    return scalec(vary(col, rnd, varyAmt), 0.9 + 0.16 * up);
  };
}

export function buildStatueHead(lod) {
  const rnd = rng(7351);
  const vcol = new ColourMesh();
  const head = new ColourMesh();
  const hi = lod ? 1.4 : 1; // LOD trims resolution via explicit options below

  const blob = (center, radii, base, opt = {}) => addBlob(head, {
    center, radii, seg: opt.seg ?? 8, rings: opt.rings ?? 5, rot: opt.rot ?? [0, 0, 0], color: base,
    jitter: opt.jitter ?? ((sx, sy, sz) => 1 + 0.035 * Math.sin(sx * 3.7 + (opt.seed ?? 1)) + 0.025 * Math.cos(sz * 3.1 + sy * 2.0)),
    colorFn: opt.flat ? undefined : stoneShade(base, rnd, opt),
  });
  const beam = (from, to, width, height, base, opt = {}) => {
    const col = vary(base, rnd, 0.07);
    addBeam(head, {
      from, to, width, height, bevel: opt.bevel ?? 0.05, edgeColor: (b) => scalec(b, 1.08),
      color: (f) => (f.axis === 1 && f.s === 1 ? mixc(col, P.pale, opt.light ?? 0.2) : scalec(col, f.axis === 1 && f.s === -1 ? 0.72 : 0.9 + 0.07 * hash3(f.axis, f.s, width))),
    });
  };

  // ── CRANIUM + BACK HAIR MASS + FACE MASS
  blob([0, 0.5, -0.12], [1.02, 1.08, 1.1], hex('#5f5b53'), { seg: lod ? 9 : 13, rings: lod ? 5 : 8, seed: 1 });
  blob([0, 0.48, -0.2], [1.06, 1.0, 1.06], hex('#58544c'), { seg: lod ? 8 : 10, rings: lod ? 4 : 6, rot: [6, 0, 0], seed: 5 });
  // solid beard mass the wedge locks emerge from
  blob([0, -0.8, 0.5], [0.72, 0.42, 0.54], P.stone[3], { seg: lod ? 7 : 9, rings: lod ? 3 : 5, seed: 6, light: 0.14 });
  // sculpted hair rows around the back & sides below the crown (elongated wavy locks)
  if (!lod) for (let q = 0; q < 9; q += 1) {
    const ang = (108 + q * 18) * DEG; const rr = 0.99;
    const px = Math.sin(ang) * rr, pz = -0.1 + Math.cos(ang) * rr * 1.04;
    const c = vary(P.hair, rnd, 0.08);
    addBlob(head, { center: [px, 0.16 + 0.06 * (q % 2), pz], radii: [0.25, 0.48, 0.3], seg: 7, rings: 4, rot: [8 * Math.sin(q), -(ang / DEG) + 90, 10 * (q % 2 ? 1 : -1)], color: c, colorFn: stoneShade(c, rnd, { light: 0.22 }) });
    if (q % 2 === 0) addBlob(head, { center: [Math.sin(ang) * 0.96, -0.42, -0.1 + Math.cos(ang) * 1.0], radii: [0.22, 0.36, 0.24], seg: 6, rings: 3, rot: [0, -(ang / DEG) + 90, 0], color: scalec(c, 0.92), colorFn: stoneShade(scalec(c, 0.92), rnd, { light: 0.2 }) });
  }
  blob([0, -0.3, 0.32], [0.88, 0.86, 0.8], hex('#5c584f'), { seg: lod ? 8 : 11, rings: lod ? 4 : 7, seed: 2 });
  // cheekbones, temples
  for (const s of [-1, 1]) {
    blob([s * 0.6, -0.22, 0.72], [0.3, 0.27, 0.3], P.stone[2], { seg: lod ? 5 : 7, rings: lod ? 3 : 4, seed: 3 + s });
    if (!lod) blob([s * 0.88, 0.18, 0.42], [0.22, 0.3, 0.28], P.stone[1], { seg: 6, rings: 3, seed: 8 + s });
  }

  // ── HEAVY FROWNING BROW + DEEP-SET EYES
  for (const s of [-1, 1]) {
    beam([s * 0.84, 0.32, 0.78], [s * 0.07, 0.17, 1.0], 0.27, 0.21, P.stone[2], { bevel: 0.06, light: 0.26 });
    // eyelid ridge over each eye
    beam([s * 0.66, 0.12, 0.9], [s * 0.16, 0.06, 1.0], 0.1, 0.09, P.stone[1], { bevel: 0.03 });
  }
  blob([0, 0.2, 1.0], [0.2, 0.19, 0.16], P.stone[0], { seg: 7, rings: 4, seed: 9 });
  for (const s of [-1, 1]) {
    // dark socket recess + shadowed stone eyeball + small dark pupil (blank classical stare)
    blob([s * 0.4, 0.0, 0.9], [0.31, 0.18, 0.12], P.dark, { seg: 7, rings: 3, flat: true, jitter: () => 1 });
    blob([s * 0.4, -0.01, 0.96], [0.165, 0.11, 0.1], P.stone[3], { seg: lod ? 6 : 8, rings: 4, seed: 4 + s, light: 0.1 });
    blob([s * 0.4, -0.012, 1.035], [0.055, 0.055, 0.035], P.dark, { seg: 6, rings: 3, flat: true, jitter: () => 1 });
  }

  // ── BROKEN NOSE: surviving bridge + smashed cavity + chipped rim
  addPost(head, rnd, { a: [0, 0.16, 1.02], b: [0, -0.1, 1.25], r0: 0.2, r1: 0.14, sides: 4, colors: [P.stone[1], P.stone[3]], jitter: 0.05, capStart: false, capEnd: true, capColor: P.stone[4] });
  blob([0, -0.3, 1.07], [0.23, 0.18, 0.2], P.dark, { seg: 7, rings: 3, flat: true, jitter: () => 1 });
  if (!lod) for (const [ox, oy, oz, r] of [[-0.13, -0.17, 1.15, 0.09], [0.14, -0.16, 1.14, 0.08], [0.02, -0.12, 1.22, 0.07], [-0.03, -0.24, 1.02, 0.08]]) {
    blob([ox, oy, oz], [r, r * 0.85, r], P.pale, { seg: 5, rings: 3, seed: ox * 10, light: 0.2 });
  }
  // brow crack running from the broken nose up across the right brow
  if (!lod) {
    for (let k = 0; k < 4; k += 1) {
      const t = k / 4; const p0 = [0.08 + t * 0.36, 0.26 + t * 0.2, 1.02 - t * 0.13], p1 = [0.08 + (t + 0.25) * 0.36, 0.26 + (t + 0.25) * 0.2, 1.02 - (t + 0.25) * 0.13];
      addBeam(head, { from: [p0[0] + 0.02, p0[1], p0[2] + 0.04], to: [p1[0] + 0.02, p1[1], p1[2] + 0.04], width: 0.04, height: 0.035, bevel: 0, color: P.dark });
    }
  }

  // ── STERN DOWNTURNED MOUTH: moustache, upper/lower lips, dark bite line, chin
  for (const s of [-1, 1]) {
    beam([s * 0.06, -0.36, 1.13], [s * 0.56, -0.5, 0.92], 0.16, 0.14, P.stone[1], { bevel: 0.05 });
    addSpike(head, { at: [s * 0.55, -0.52, 0.93], dir: [s * 0.5, -0.75, 0.1], len: 0.24, r: 0.065, sides: 4, color: P.stone[4], cap: false });
    // lips sweeping down to stern corners
    beam([s * 0.38, -0.55, 0.96], [0, -0.61, 1.07], 0.11, 0.095, P.stone[0], { bevel: 0.035 });
    beam([s * 0.32, -0.69, 0.97], [0, -0.75, 1.05], 0.12, 0.11, P.stone[2], { bevel: 0.035 });
    beam([s * 0.36, -0.62, 0.975], [0, -0.68, 1.065], 0.065, 0.05, P.dark, { bevel: 0 });
  }
  blob([0, -1.0, 0.84], [0.4, 0.32, 0.32], P.stone[2], { seg: lod ? 6 : 8, rings: lod ? 4 : 5, seed: 12 });

  // ── CARVED BEARD: 2 rows + chin lock of tapered wedge locks
  const lock = (root, len, r0, tone, lean = [0, -1, 0.08]) => {
    const dir = vnorm(lean); const tip = vadd(root, vmul(dir, len));
    addTaper(head, { a: root, b: tip, r0, r1: 0.03, sides: lod ? 4 : 5, color: tone, colorFn: (t) => vary(mixc(mixc(tone, P.stone[3], 0.25), P.pale, 0.3 * t), rnd, 0.06) });
  };
  const nRow = lod ? 4 : 7;
  for (let q = 0; q < nRow; q += 1) {
    const a = -1.02 + (2.04 * q) / (nRow - 1); const ca = Math.cos(a), sa = Math.sin(a);
    const root = [sa * 0.78, -0.6 - 0.1 * ca, 0.28 + ca * 0.7];
    lock(root, 0.46 + 0.2 * ca, 0.16, P.stone[(q % 2) + 1], [sa * 0.2, -1, 0.1 + ca * 0.08]);
  }
  if (!lod) {
    for (let q = 0; q < 5; q += 1) {
      const a = -0.82 + (1.64 * q) / 4; const ca = Math.cos(a), sa = Math.sin(a);
      lock([sa * 0.6, -0.95 - 0.08 * ca, 0.45 + ca * 0.58], 0.44 + 0.16 * ca, 0.14, P.stone[(q + 1) % 2 + 2], [sa * 0.15, -1, 0.08]);
    }
    lock([0, -1.08, 1.0], 0.42, 0.13, P.stone[1], [-0.04, -1, 0.12]);
    lock([-0.22, -1.16, 0.86], 0.36, 0.115, P.stone[3], [-0.12, -1, 0.08]);
  }

  // ── EARS (one high & visible, one low toward the water)
  for (const s of [-1, 1]) {
    blob([s * 1.0, -0.02, 0.08], [0.16, 0.36, 0.26], P.stone[1], { seg: lod ? 5 : 7, rings: lod ? 3 : 4, seed: 15 + s });
    if (!lod) blob([s * 1.12, -0.02, 0.12], [0.06, 0.2, 0.13], P.dark, { seg: 6, rings: 3, rot: [0, 0, 0], flat: true, jitter: () => 1 });
  }

  // ── CRENELLATED CROWN BAND with a smashed gap + surviving teeth
  const nC = 12;
  for (let i = 0; i < nC; i += 1) {
    if (i === 2 || i === 3) continue; // smashed gap over the right brow
    if (lod && i % 2 === 1) continue;
    const ang = (i / nC) * Math.PI * 2; const sa = Math.sin(ang), ca = Math.cos(ang);
    const radial = [sa, 0, ca], tang = [ca, 0, -sa];
    const ctr = [sa * 1.0, 0.84, -0.08 + ca * 1.04];
    const tone = vary(P.stone[(i + 1) % P.stone.length], rnd, 0.07);
    addBox(head, {
      center: ctr, size: [0.18, 0.3 + 0.04 * (i % 2), 0.5], bevel: 0.04, basis: [radial, [0, 1, 0], tang],
      color: (f) => (f.axis === 1 && f.s === 1 ? mixc(tone, P.stone[2], 0.4) : vary(tone, rnd, 0.06)), edgeColor: (b) => scalec(b, 1.1),
    });
    // battlement merlons (bevelled blocks) on most kept crown blocks — one is snapped short
    if (i % 3 !== 2) {
      const mh = i === 1 ? 0.13 : 0.24 + 0.04 * (i % 2);
      const mt = vary(P.stone[(i + 3) % P.stone.length], rnd, 0.07);
      addBox(head, {
        center: [ctr[0] + radial[0] * 0.01, ctr[1] + 0.15 + mh / 2, ctr[2] + radial[2] * 0.01], size: [0.17, mh, 0.34], bevel: 0.03, basis: [radial, [0, 1, 0], tang],
        color: (f) => (f.axis === 1 && f.s === 1 ? mixc(mt, P.stone[2], 0.35) : vary(mt, rnd, 0.06)), edgeColor: (b) => scalec(b, 1.09),
      });
    }
  }
  if (!lod) {
    // chipped chunk missing from the crown gap edge
    addBlob(head, { center: [0.62, 0.8, 0.86], radii: [0.2, 0.16, 0.18], seg: 6, rings: 3, color: P.stone[4], colorFn: stoneShade(P.stone[4], rnd) });
  }

  // ── NECK + HALF-BURIED PLINTH BLOCK
  addLathe(head, { y: 0, profile: [[0.56, -1.62], [0.5, -1.42], [0.54, -1.18], [0.68, -1.02]], sides: lod ? 7 : 11, colFn: (t, u) => vary(mixc(P.stone[3], P.stone[1], t), rnd, 0.07), capTop: false, capBottom: false });
  if (!lod) addLathe(head, { y: 0, profile: [[0.545, -1.4], [0.57, -1.36], [0.545, -1.31]], sides: 11, colFn: () => P.dark, capTop: false, capBottom: false });
  addBox(head, { center: [0, -1.84, 0.05], size: [1.55, 0.44, 1.22], bevel: 0.08, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(vary(P.stone[1], rnd, 0.07), P.stone[2], 0.35) : vary(P.stone[3], rnd, 0.07)), edgeColor: (b) => scalec(b, 1.1) });
  addBox(head, { center: [0, -2.18, 0.05], size: [1.92, 0.26, 1.52], bevel: 0.08, color: (f) => vary(P.stone[4], rnd, 0.07), edgeColor: (b) => scalec(b, 1.1) });
  if (!lod) {
    // plinth moulding grooves + broken corner chunk
    for (const zz of [0.67, -0.57]) addBox(head, { center: [0, -1.84, zz], size: [1.42, 0.05, 0.04], bevel: 0, color: P.dark });
    addBlob(head, { center: [0.8, -1.76, 0.55], radii: [0.26, 0.24, 0.24], seg: 6, rings: 3, color: P.stone[5], colorFn: stoneShade(P.stone[5], rnd), rot: [18, 30, 12] });
  }
  void hi;

  // tip the whole carved head into the water
  xformInto(vcol, head, TIP, OFF);

  // ═════════════════════════════════════════════════════════════════════════════════════════════
  // WORLD-SPACE DRESSING: rubble, broken nose fragment, plinth block, kelp, moss, barnacles
  // ═════════════════════════════════════════════════════════════════════════════════════════════
  if (!lod) {
    // rubble chips scattered around the submerged plinth & face (half-submerged)
    const rub = [[-2.3, -0.16, 0.8, 0.46, 0.34, 0.4], [-1.45, -0.2, 1.85, 0.36, 0.28, 0.34], [0.2, -0.14, 2.35, 0.4, 0.3, 0.36], [1.35, -0.18, 1.9, 0.34, 0.26, 0.32], [-2.55, -0.2, -0.5, 0.4, 0.32, 0.38], [-0.9, -0.22, -1.25, 0.38, 0.3, 0.34], [0.95, -0.22, -1.1, 0.44, 0.34, 0.38], [2.0, -0.24, 0.25, 0.36, 0.28, 0.34]];
    for (let q = 0; q < rub.length; q += 1) {
      const [x, y, z, rx, ry, rz] = rub[q];
      const col = vary(P.stone[3 + (q % 2) * 2], rnd, 0.09);
      addRock(vcol, rnd, { x, z, y, rx, ry, rz, color: col, seg: 7, rings: 4, jit: 0.34, rot: [(rnd() - 0.5) * 30, rnd() * 360, (rnd() - 0.5) * 30] });
    }
    // broken plinth block half out of the water to the rear-left, with moulding step
    const pb = eulerBasis([8, 28, 10]);
    addBox(vcol, { center: [-2.25, 0.1, -0.55], size: [1.25, 0.52, 0.82], bevel: 0.07, basis: pb, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(vary(P.stone[2], rnd, 0.07), P.pale, 0.2) : vary(P.stone[3], rnd, 0.07)), edgeColor: (b) => scalec(b, 1.1) });
    addBox(vcol, { center: vadd([-2.25, 0.1, -0.55], applyBasis(pb, [0, 0.3, 0])), size: [1.0, 0.12, 0.6], bevel: 0.04, basis: pb, color: vary(P.stone[1], rnd, 0.07) });
    // smashed nose fragment lying in the shallows in front of the face
    const nb = eulerBasis([-14, 38, 24]);
    addBox(vcol, { center: [-0.55, 0.04, 2.15], size: [0.34, 0.3, 0.5], bevel: 0.06, basis: nb, color: (f) => (f.axis === 2 && f.s === 1 ? P.pale : vary(P.stone[2], rnd, 0.08)), edgeColor: (b) => scalec(b, 1.1) });
    addBlob(vcol, { center: [-0.42, 0.02, 2.45], radii: [0.14, 0.1, 0.12], seg: 5, rings: 3, color: P.stone[4] });
    // broken crown tooth chunk
    addSpike(vcol, { at: [0.45, 0.02, 2.3], dir: [0.8, 0.22, 0.5], len: 0.42, r: 0.15, sides: 4, color: vary(P.stone[1], rnd, 0.08), tipColor: P.pale, cap: true });

    // kelp strands draped from the high crown teeth, brow, moustache and beard down to the water
    const ka = P.algae;
    const kelp = (p, len, w, c) => seaweedStrand(vcol, rnd, { from: p, dir: [0.05 * (rnd() - 0.5), -1, 0.05 * (rnd() - 0.5)], len, width: w, sway: 0.2, segs: 4, color: ka[c % 2], hi: ka[3], tip: ka[4] });
    kelp(Bp([-0.9, 1.36, -0.05]), 1.9, 0.16, 0); kelp(Bp([-0.45, 1.42, 0.22]), 1.5, 0.13, 1); kelp(Bp([-0.98, 1.0, 0.32]), 1.3, 0.14, 0);
    kelp(Bp([-0.72, 1.02, -0.52]), 1.6, 0.13, 1); kelp(Bp([-1.08, 0.5, 0.15]), 1.1, 0.12, 2);
    kelp(Bp([0.2, 0.3, 1.02]), 1.0, 0.12, 1); kelp(Bp([-0.52, 0.3, 0.92]), 0.95, 0.11, 0);
    kelp(Bp([-0.76, -0.5, 0.95]), 0.75, 0.11, 2); kelp(Bp([-0.3, -1.5, 0.92]), 0.55, 0.1, 0);
    kelp(Bp([0.85, -1.42, 0.2]), 0.5, 0.1, 1);

    // moss cushions on the world-top surfaces (left crown, left cheek/brow, plinth block, rubble)
    for (const [p, rx, ry, rz, rotY] of [
      [Bp([-0.86, 1.32, -0.2]), 0.36, 0.1, 0.3, 20], [Bp([-0.5, 1.44, 0.1]), 0.3, 0.09, 0.26, -15],
      [Bp([-1.05, 0.95, 0.3]), 0.3, 0.1, 0.32, 30], [Bp([-0.98, 0.62, -0.35]), 0.34, 0.1, 0.28, 5],
      [Bp([-0.25, 0.25, 0.95]), 0.24, 0.08, 0.2, 0], [-2.15, 0.39, -0.5, 0.34, 0.09, 0.26, 24],
      [-2.4, 0.42, -0.68, 0.22, 0.08, 0.2, -12], [-2.25, 0.32, 0.82, 0.24, 0.08, 0.22, 12],
    ]) mossBlob(vcol, rnd, { x: p[0], y: p[1], z: p[2], rx, ry, rz, rotY, light: P.moss, dark: P.mossDark });

    // barnacle crust clusters on the waterline of the beard, cheek, crown band and plinth
    for (const [p, n, sp, s] of [[Bp([0.75, -0.55, 0.85]), 8, 0.32, 0.07], [Bp([0.45, -1.25, 0.72]), 7, 0.3, 0.065], [Bp([0.95, 0.2, 0.55]), 7, 0.28, 0.065], [Bp([1.02, -0.3, -0.2]), 7, 0.3, 0.065], [Bp([0.1, -1.95, 0.75]), 7, 0.3, 0.065], [[-2.0, 0.08, 1.75], 6, 0.26, 0.06]]) {
      const [px, py, pz] = p;
      barnacleCluster(vcol, rnd, { x: px, y: py, z: pz, n, spread: sp, s, colors: P.barnacle });
    }
    // sea grass tufts on the plinth block & top rubble
    for (const [x, y, z] of [[-2.3, 0.36, -0.42], [-1.5, 0.06, 1.8], [0.2, 0.1, 2.3]]) for (let q = 0; q < 4; q += 1) {
      addSpike(vcol, { at: [x + (q - 1.5) * 0.06, y, z], dir: [(q - 1.5) * 0.28, 1, (q % 2) * 0.26 - 0.13], len: 0.3 + 0.1 * (q % 2), r: 0.035, sides: 4, color: vary(P.mossHi, rnd, 0.1), cap: false });
    }
  } else {
    for (let q = 0; q < 4; q += 1) { const [x, y, z, rx, ry, rz] = [[-2.3, -0.16, 0.8, 0.44, 0.32, 0.38], [-1.45, -0.2, 1.85, 0.34, 0.26, 0.32], [0.2, -0.14, 2.35, 0.38, 0.28, 0.34], [1.35, -0.18, 1.9, 0.32, 0.24, 0.3]][q]; addRock(vcol, rnd, { x, z, y, rx, ry, rz, color: P.stone[q + 1], seg: 5, rings: 3, jit: 0.3 }); }
  }

  // ── WATERLINE PATINA: algae/slime band, dark soaked submerged stone (beard, cheek, plinth), crust
  addPatina(vcol, {
    bandTop: 0.42, algae: hex('#44724c'), algae2: hex('#2b5848'), deep: hex('#132b2b'), soak: 0.7, algaeAmt: 0.6, deepY: -0.95, deepAmt: 0.72,
    crust: hex('#c9c4af'), crustMin: -1.3, crustMax: 0.6, crustScale: 1.7, crustThresh: 0.88, crustAmt: 0.62, seed: 53,
  });

  const colliders = [
    { center: [-0.55, 1.25, 0.55], size: [2.6, 2.5, 2.3], label: 'head_main' },
    { center: [0.85, 1.55, 0.15], size: [1.3, 1.9, 1.5], label: 'crown' },
    { center: [-2.25, 0.12, -0.55], size: [1.3, 0.72, 0.9], label: 'plinth_block' },
    { center: [-0.1, 0.05, 2.2], size: [1.5, 0.5, 1.0], label: 'rubble_face' },
  ];
  return { vcol, colliders };
}

export const DEF = {
  key: 'statue', id: 'drowned_statue_head', rootName: 'DrownedStatueHead', kind: 'water_prop',
  name: 'Drowned Colossal Statue Head',
  budget: 5000, lodDist: 90,
  build: buildStatueHead,
  meta: {
    region_tag: 'SUNLIT_WILDS', placement: 'coastal shallows / sunken_citadel POI: toppled colossal statue head half under water at WATER_Y = -2.0; face looks up and toward +Z',
    footprint: { width: 5.3, depth: 4.7, note: 'toppled bust lying on its side: head + crenellated crown ~2.5 m across, plinth block + rubble + nose fragment out to r ~2.7 m' },
    silhouette_note: 'colossal bearded king head with a broken crenellated crown, heavy frowning brow, deep-set blank eyes, smashed nose baring a dark cavity + brow crack, 16 carved beard locks, hair locks, neck and half-buried plinth — tipped 54° on its side with the crown and one brow rising above the water and the beard/cheek/plinth submerged',
    waterline_story: 'half under water: submerged plinth, beard, right cheek and lower crown show dark soaked stone + algae band + barnacle crust; moss cushions + kelp drape the upper crown and brow; broken nose fragment and crown tooth lie in the shallows',
    colliders_note: '4 box colliders: head_main, crown, plinth_block, rubble_face (above-water parts). Submerged jaw/plinth underside, rubble and kelp are swim-through / non-colliding.',
    swim_through: ['submerged plinth underside', 'beard tips below y = 0', 'rubble chips', 'kelp'],
    lod_note: 'LOD1 authored: reduced blob segments, 4 lock row, alternate crown blocks, no hair locks/cracks/kelp/moss/barnacles/nose fragment; 4 rubble rocks',
  },
};
