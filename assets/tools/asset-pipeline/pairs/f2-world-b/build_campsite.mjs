// build_campsite.mjs — frontier campsite set (~6 x 6 m, SUNLIT_WILDS-agnostic region tag 'any').
// Canvas A-frame ridge tent on crossed timber poles + ridge pole, rolled door flaps, patches/seams, guy ropes +
// stakes; stone fire ring with ash bed, charred logs + ember glow, iron tripod + hanging cook pot; bedroll, crate,
// log seats, firewood stack, round shield + pennant stand, bowl/ladle, rope coil, stepping stones, grass/pebbles.
// Colliders: 4 (tent, fire ring, crate, shield stand). Glow: world_glow warm ember factor [1.0, 0.62, 0.28].
// Usage: node assets/tools/asset-pipeline/pairs/f2-world-b/build_campsite.mjs
import {
  ColourMesh, hex, mixc, scalec, addBox, addBeam, addBlob, addSpike, addTube, addPoly, rng, hash3, DEG, eulerBasis, applyBasis, vadd, vsub, vmul, vnorm, vary, clamp01, addPanel,
  addChip, addGroundRock, addMossPatch, addGrassTuft, addFern, addFlowers, addStrataBlock, addBarkTube, addBone,
  addTriFacing, addQuadFacing, PAL_COMMON, isMain,
} from './lib_props.mjs';
import { emitAsset, reportRow, addCrate, addLathe, addRing } from './lib_world.mjs';

export const PAL_CAMP = {
  ...PAL_COMMON,
  canvasTent: PAL_COMMON.canvas,
  canvasShadow: hex('#6f6450'),
  interior: hex('#231d15'),
  char: hex('#221d1a'), charHi: hex('#3a322c'),
  ash: hex('#7b766c'), ashDark: hex('#4c4842'),
  shieldWood: [hex('#8a6a42'), hex('#6f5232'), hex('#9c7a4e')],
  pennant: [hex('#9a3a2c'), hex('#7b2a20'), hex('#c9a04a')],
};

export function buildCampsite(lod) {
  const P = PAL_CAMP; const rnd = rng(7404);
  const vcol = new ColourMesh(); const glow = new ColourMesh();
  const TX = -1.1; // tent ridge centre x
  const RIDGE_Y = 2.0; const Z0 = -2.7; const Z1 = 0.42;
  const EAVE_L = -2.52; const EAVE_R = 0.32; const EAVE_Y = 0.14;
  const woodCols = P.wood; const ropeC = P.rope; const ropeD = P.ropeDark;

  // ── GROUND: packed earth patch + stepping stones ─────────────────────────────────────────────────
  addBlob(vcol, { center: [0.15, 0.02, 0.75], radii: [3.05, 0.05, 2.55], seg: lod ? 6 : 10, rings: lod ? 2 : 4, floor: 0, color: vary(P.earth[1], rnd, 0.05), colorFn: (c, n) => { const up = clamp01(n[1] * 0.5 + 0.5); return vary(mixc(P.dirtDark, P.earth[2], up * 0.85), rnd, 0.07); } });
  for (const [sx, sz, ry, rx] of [[-1.0, 0.82, 0.34, 0.42], [-0.35, 0.62, 0.3, 0.36], [0.15, 0.92, 0.28, 0.34]]) {
    addBlob(vcol, { center: [sx, 0.035, sz], radii: [rx, 0.045, ry], seg: 7, rings: 3, rot: [0, rnd() * 360, 0], color: vary(P.stone[1], rnd, 0.08), colorFn: (c, n) => { const up = clamp01(n[1] * 0.5 + 0.5); return scalec(mixc(P.stone[3], P.stone[2], up), 0.8 + 0.3 * up); } });
  }

  // ── TENT: A-frame ridge tent, ridge along Z, open entrance faces +Z ─────────────────────────────
  const slopeCanvas = (side) => {
    const xr = TX; const xe = side < 0 ? EAVE_L : EAVE_R;
    const p00 = [xr, RIDGE_Y, Z0], p10 = [xr, RIDGE_Y, Z1];
    const p01 = [xe, EAVE_Y, Z0], p11 = [xe, EAVE_Y, Z1];
    const along = lod ? 2 : 3; const across = lod ? 1 : 3;
    addPanel(vcol, {
      p00, p10, p11, p01, colTop: P.canvas[1], colBot: P.canvasDark, bulge: 0.07, across, alongSegs: along,
      colFn: (u, v) => {
        const i = Math.min(along - 1, Math.floor(u * along)), j = Math.min(across - 1, Math.floor(v * across));
        const h = hash3(i + (side > 0 ? 7 : 0), j, 4);
        let c = vary(P.canvas[(i + j * 2 + (side > 0 ? 1 : 0)) % P.canvas.length], rnd, 0.04);
        c = mixc(c, P.canvasShadow, 0.12 + 0.22 * v + 0.12 * h);
        if (j === 0) c = mixc(c, P.canvas[2], 0.25); // sun-bleached near ridge
        if (v > 0.8) c = mixc(c, P.earthDark, 0.25); // dirt-splashed skirt
        return scalec(c, 0.94 + 0.1 * h);
      },
    });
    // seam strips down the slope (2 seams) + eave mud skirt + stitched patches
    if (!lod) {
      for (const uz of [-1.35, -0.15, -2.05]) {
        const xm = xr + (xe - xr) * 0.5, ym = (RIDGE_Y + EAVE_Y) / 2 + 0.035;
        const slopeAng = Math.atan2(RIDGE_Y - EAVE_Y, xr - xe); // angle of slope in X-Y
        const yaw = Math.atan2(-(xe - xr), 0);
        addBox(vcol, { center: [xm, ym, uz], size: [0.05, 0.03, Z1 - Z0 - 0.1], bevel: 0.01, basis: eulerBasis([0, 0, side < 0 ? slopeAng : -slopeAng]), color: scalec(P.canvasDark, 0.92) });
        void yaw;
      }
      // patches (darker/lighter stitched cloth rectangles lying flush on the slope)
      const slopeLen = Math.hypot(EAVE_R - TX, RIDGE_Y - EAVE_Y);
      const angL = Math.atan2(RIDGE_Y - EAVE_Y, TX - EAVE_L) * -1; // rotation around Z putting local Y on the left slope normal
      for (const [side, v, uz, pw, ph, tone] of [[-1, 0.42, -1.85, 0.5, 0.42, P.canvasShadow], [1, 0.55, -1.2, 0.44, 0.38, P.canvas[3]], [-1, 0.68, -0.5, 0.42, 0.3, P.canvas[0]], [1, 0.32, -2.15, 0.5, 0.4, P.canvas[2]]]) {
        const xe = side < 0 ? EAVE_L : EAVE_R; const t = v;
        const px = TX + (xe - TX) * t + (side < 0 ? 0.02 : -0.02) * 0; const py = RIDGE_Y + (EAVE_Y - RIDGE_Y) * t;
        // lift slightly along slope normal
        const nx = -(RIDGE_Y - EAVE_Y) * side < 0 ? 0 : 0;
        void nx;
        const nLen = slopeLen; const normal = [-(EAVE_Y - RIDGE_Y) * (side < 0 ? 1 : -1), Math.abs(EAVE_R - TX), 0];
        void normal;
        const off = [side * 0.035, 0.035, 0];
        addBox(vcol, { center: [px + off[0], py + off[1], uz], size: [ph, 0.022, pw], bevel: 0, basis: eulerBasis([0, 0, side < 0 ? angL : -angL]), color: tone });
      }
      // dark stitch dashes around patches (tiny boxes) — a few only for budget
      for (const [side, uz, py, px] of [[-1, -1.6, 1.35, -1.9], [1, -1.0, 1.45, -0.25]]) {
        for (let k = 0; k < 3; k += 1) addBox(vcol, { center: [px + (side < 0 ? -0.05 : 0.05), py - 0.16 + k * 0.16, uz + 0.2], size: [0.02, 0.04, 0.09], bevel: 0, color: P.canvasShadow });
      }
      // hem rope along the eaves (thin tube) + mud skirt flaps
      for (const side of [-1, 1]) {
        const xe = side < 0 ? EAVE_L : EAVE_R;
        addTube(vcol, { points: [[xe, EAVE_Y + 0.02, Z0], [xe, EAVE_Y + 0.02, (Z0 + Z1) / 2], [xe, EAVE_Y + 0.02, Z1]], radii: 0.028, sides: 4, color: ropeD, cap: true, phase: 0.4 });
        for (let k = 0; k < 3; k += 1) {
          const zz = Z0 + 0.45 + k * 1.05;
          addBox(vcol, { center: [xe - side * 0.06, 0.08, zz], size: [0.04, 0.2, 0.42], bevel: 0.01, basis: eulerBasis([0, 0, side * -0.12]), color: mixc(P.canvasDark, P.earthDark, 0.45) });
        }
      }
    }
  };
  slopeCanvas(-1); slopeCanvas(1);
  // ridge cap strip + ridge pole + A-frame poles at both ends
  addBox(vcol, { center: [TX, RIDGE_Y + 0.03, (Z0 + Z1) / 2], size: [0.16, 0.07, Z1 - Z0 + 0.04], bevel: 0.025, color: mixc(P.canvas[2], P.canvasDark, 0.3) });
  addBeam(vcol, { from: [TX, RIDGE_Y + 0.02, Z0 - 0.2], to: [TX, RIDGE_Y + 0.02, Z1 + 0.24], width: 0.085, height: 0.085, bevel: 0.02, color: vary(P.wood[0], rnd, 0.06), edgeColor: P.woodLight });
  for (const [z, sgn] of [[Z1 + 0.12, 1], [Z0 - 0.06, -1]]) {
    // crossed A-frame poles poking above the ridge
    addBeam(vcol, { from: [EAVE_L - 0.06, 0.03, z], to: [TX + 0.24, RIDGE_Y + 0.32, z], width: 0.085, height: 0.085, bevel: 0.02, color: vary(P.wood[1], rnd, 0.06), edgeColor: P.woodLight });
    addBeam(vcol, { from: [EAVE_R + 0.06, 0.03, z], to: [TX - 0.24, RIDGE_Y + 0.32, z], width: 0.085, height: 0.085, bevel: 0.02, color: vary(P.wood[0], rnd, 0.06), edgeColor: P.woodLight });
    // rope lashing at the crossing
    addBox(vcol, { center: [TX, RIDGE_Y + 0.13, z], size: [0.26, 0.11, 0.15], bevel: 0.03, color: ropeD });
    addBox(vcol, { center: [TX, RIDGE_Y + 0.13, z], size: [0.3, 0.04, 0.17], bevel: 0.012, color: ropeC });
    // stone footing under each pole foot
    addGroundRock(vcol, rnd, { x: EAVE_L - 0.06, z, rx: 0.2, ry: 0.12, rz: 0.2, cols: [P.stone[1], P.stone[4]], seg: 5, rings: 3 });
    addGroundRock(vcol, rnd, { x: EAVE_R + 0.06, z, rx: 0.2, ry: 0.12, rz: 0.2, cols: [P.stone[2], P.stone[0]], seg: 5, rings: 3 });
    addChip(vcol, rnd, { x: TX + 0.27, y: RIDGE_Y + 0.35, z, s: 0.07, col: P.woodDark });
  }
  // front entrance (+Z): dark interior triangle + rolled door flaps
  {
    const zf = Z1 - 0.02; const ins = 0.22;
    const R0 = [TX, RIDGE_Y - 0.12, zf - 0.06], L0 = [EAVE_L + ins, EAVE_Y + 0.12, zf - 0.06], R1 = [EAVE_R - ins, EAVE_Y + 0.12, zf - 0.06];
    addTriFacing(vcol, R0, L0, R1, P.interior, [0, 0, 1]);
    // a hint of bedroll/floor inside the darkness
    addBlob(vcol, { center: [TX - 0.1, 0.2, zf - 0.35], radii: [0.55, 0.16, 0.35], seg: 6, rings: 3, color: scalec(P.woodDark, 0.8) });
    // rolled door flaps tied back along both door edges
    for (const side of [-1, 1]) {
      const edgeX = side < 0 ? EAVE_L + ins : EAVE_R - ins;
      const pts = [0, 0.25, 0.5, 0.75, 0.92].map((t) => [TX + (edgeX - TX) * t, RIDGE_Y - 0.1 + (EAVE_Y + 0.14 - RIDGE_Y + 0.1) * t, zf + 0.04]);
      addTube(vcol, { points: pts, radii: [0.11, 0.12, 0.115, 0.105, 0.09], sides: 6, color: vary(P.canvas[1], rnd, 0.05), colorFn: (l, i) => scalec(vary(P.canvas[(l + i) % 4], rnd, 0.05), i % 2 ? 0.86 : 1.04), phase: 0.3 });
      // rope ties around the roll
      for (const t of [0.3, 0.66]) {
        const p = [TX + (edgeX - TX) * t, RIDGE_Y - 0.1 + (EAVE_Y + 0.14 - RIDGE_Y + 0.1) * t, zf + 0.04];
        addBox(vcol, { center: p, size: [0.28, 0.055, 0.27], bevel: 0.02, basis: eulerBasis([0, 0, side < 0 ? 0.9 : -0.9]), color: ropeD });
      }
    }
  }
  // rear face (Z0): closed canvas triangle + seam + patch
  {
    const zr = Z0 - 0.02;
    const Rp = [TX, RIDGE_Y - 0.02, zr - 0.03], Lp = [EAVE_L + 0.02, EAVE_Y + 0.02, zr], Rr = [EAVE_R - 0.02, EAVE_Y + 0.02, zr];
    addTriFacing(vcol, Rp, Lp, [TX, EAVE_Y - 0.02, zr - 0.03], vary(P.canvas[1], rnd, 0.05), [0, 0, -1]);
    addTriFacing(vcol, Rp, [TX, EAVE_Y - 0.02, zr - 0.03], Rr, vary(P.canvas[0], rnd, 0.05), [0, 0, -1]);
    addBox(vcol, { center: [TX, 1.0, zr - 0.05], size: [0.045, 1.85, 0.03], bevel: 0, color: P.canvasShadow });
    if (!lod) addBox(vcol, { center: [TX + 0.42, 0.75, zr - 0.07], size: [0.5, 0.4, 0.025], bevel: 0, basis: eulerBasis([0, 0, 0.55]), color: P.canvas[3] });
  }
  // guy ropes + stakes (sides + ridge ends)
  const ropes = [
    [[EAVE_L, EAVE_Y + 0.04, -1.9], [-2.92, 0.05, -2.15]], [[EAVE_L, EAVE_Y + 0.04, -0.55], [-2.92, 0.05, -0.35]],
    [[EAVE_R, EAVE_Y + 0.04, -1.9], [0.92, 0.05, -2.15]], [[EAVE_R, EAVE_Y + 0.04, -0.55], [0.92, 0.05, -0.35]],
    [[TX, RIDGE_Y + 0.16, Z1 + 0.22], [-1.9, 0.05, 1.2]], [[TX, RIDGE_Y + 0.16, Z1 + 0.22], [-0.3, 0.05, 1.22]],
    [[TX, RIDGE_Y + 0.16, Z0 - 0.15], [TX, 0.05, -2.98]],
  ];
  for (let i = 0; i < (lod ? 4 : ropes.length); i += 1) {
    const [a, b] = ropes[i];
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.07, (a[2] + b[2]) / 2];
    addTube(vcol, { points: [a, mid, b], radii: 0.024, sides: 4, color: ropeC, colorFn: (l, k) => (k % 2 ? ropeC : ropeD), cap: false, phase: 0.2 });
    // stake (peg angled into the soil) + rope loop knot
    addBeam(vcol, { from: [b[0], b[1] + 0.16, b[2] - 0.07], to: [b[0], 0.0, b[2] + 0.09], width: 0.05, height: 0.05, bevel: 0, color: P.wood[2] });
    addBlob(vcol, { center: [b[0], b[1] + 0.09, b[2]], radii: [0.055, 0.05, 0.055], seg: 5, rings: 3, color: ropeC });
  }

  // ── FIRE RING: stone ring, ash bed, charred logs, ember glow, tripod + cook pot ─────────────────
  const FX = 0.95; const FZ = 1.3;
  // ash bed
  addBlob(vcol, { center: [FX, 0.045, FZ], radii: [0.52, 0.05, 0.52], seg: 8, rings: 3, color: P.ash, colorFn: (c, n) => vary(mixc(P.ashDark, P.ash, clamp01(n[1] * 0.5 + 0.5) * 0.8 + 0.1), rnd, 0.08) });
  // ring of 11 stones (varied sizes, warm grey with soot-dark inner faces + moss accents)
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * 360 + 8; const rr = 0.63 + 0.03 * (i % 2);
    const sx = FX + Math.cos(a * DEG) * rr, sz = FZ + Math.sin(a * DEG) * rr;
    const rx = 0.19 + 0.05 * hash3(i, 1, 2), ry = 0.15 + 0.04 * hash3(i, 2, 4), rz = 0.17 + 0.04 * hash3(i, 3, 6);
    addBlob(vcol, {
      center: [sx, ry * 0.85, sz], radii: [rx, ry, rz], seg: lod ? 5 : 6, rings: lod ? 3 : 3, rot: [0, rnd() * 360, 0], floor: 0,
      jitter: (x, y, z) => 1 + 0.16 * Math.sin(x * 3.1 + i) * 0.5 + 0.1 * Math.cos(z * 2.8 + i),
      colorFn: (c, n) => {
        const up = clamp01(n[1] * 0.5 + 0.5);
        const toC = [FX - sx, 0, FZ - sz]; const inward = clamp01(((c[0] - sx) * toC[0] + (c[2] - sz) * toC[2]) / (0.19 * 0.19));
        let col = vary(mixc(P.stone[3], P.stone[2], up * 0.8 + 0.1), rnd, 0.08);
        col = mixc(col, P.char, 0.55 * inward * (0.6 + 0.4 * i % 3 * 0.2));
        if (i % 4 === 0 && up > 0.6) col = mixc(col, P.moss[1], 0.4);
        return scalec(col, 0.78 + 0.3 * up);
      },
    });
    if (!lod && i % 4 === 0) addChip(vcol, rnd, { x: FX + Math.cos((a + 16) * DEG) * 0.86, y: 0.07, z: FZ + Math.sin((a + 16) * DEG) * 0.86, s: 0.09, col: vary(P.stone[1], rnd, 0.1) });
  }
  // charred logs: 3 leaning teepee + 1 lying log, with glowing ember cracks
  const logChar = (a, b, r, ember) => {
    addTube(vcol, { points: [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.02, (a[2] + b[2]) / 2], b], radii: [r, r * 0.95, r * 0.82], sides: lod ? 4 : 6, color: P.char, colorFn: (l, i) => { const c = i % 2 ? P.char : P.charHi; return vary(mixc(c, P.woodDark, l === 0 ? 0.35 : 0.1), rnd, 0.08); }, cap: true });
    if (ember && !lod) {
      const m = vnorm(vsub(b, a));
      for (const k of [0.3, 0.62]) {
        const p = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
        addBox(glow, { center: [p[0], p[1] + r * 0.75, p[2]], size: [r * 0.9, 0.025, r * 0.55], bevel: 0, basis: eulerBasis([0.2, Math.atan2(m[0], m[2]), 0]), color: k < 0.5 ? P.emberHot : P.ember });
      }
    }
  };
  for (let k = 0; k < (lod ? 2 : 3); k += 1) {
    const a = (k * 120 + 20) * DEG; const bx = FX + Math.cos(a) * 0.36, bz = FZ + Math.sin(a) * 0.36;
    logChar([bx, 0.08, bz], [FX - Math.cos(a) * 0.14, 0.62 + 0.06 * k, FZ - Math.sin(a) * 0.14], 0.075, true);
  }
  logChar([FX - 0.48, 0.09, FZ + 0.34], [FX + 0.44, 0.1, FZ + 0.42], 0.085, true);
  // ember bed glow: glowing coals + hot core
  const emberCols = [P.ember, P.emberHot, hex('#fff0b0')];
  for (let i = 0; i < (lod ? 2 : 7); i += 1) {
    const a = i * 52 + 15; const rr = i === 0 ? 0 : 0.3;
    addBlob(glow, { center: [FX + Math.cos(a * DEG) * rr, 0.17 + (i === 0 ? 0.07 : 0), FZ + Math.sin(a * DEG) * rr], radii: [i === 0 ? 0.3 : 0.17, 0.11, i === 0 ? 0.3 : 0.15], seg: 5, rings: 2, rot: [0, a, 0], color: i === 0 ? emberCols[2] : emberCols[i % 2] });
  }
  // tripod + hanging cook pot
  const APEX = [FX, 1.52, FZ];
  for (let k = 0; k < 3; k += 1) {
    const a = (k * 120 + 25) * DEG; const fx = FX + Math.cos(a) * 0.68, fz = FZ + Math.sin(a) * 0.68;
    addBeam(vcol, { from: [fx, 0.03, fz], to: [FX + Math.cos(a) * 0.05, 1.63, FZ + Math.sin(a) * 0.05], width: 0.045, height: 0.045, bevel: 0.012, color: P.iron[0], edgeColor: P.iron[1] });
  }
  addBlob(vcol, { center: APEX, radii: [0.08, 0.065, 0.08], seg: 5, rings: 3, color: P.iron[1] });
  // chain + hook + pot
  addTube(vcol, { points: [APEX, [FX, 1.24, FZ], [FX, 0.98, FZ]], radii: 0.016, sides: 4, color: P.iron[0], colorFn: (l) => (l % 2 ? P.iron[0] : P.ironHi), cap: false, phase: 0.5 });
  addBlob(vcol, { center: [FX, 0.95, FZ], radii: [0.05, 0.055, 0.05], seg: 5, rings: 3, color: P.iron[1] });
  addLathe(vcol, {
    x: FX, y: 0.62, z: FZ, sides: lod ? 6 : 10,
    profile: [[0.13, 0.0], [0.23, 0.07], [0.25, 0.24], [0.26, 0.33], [0.22, 0.32]],
    colFn: (t, a) => vary(mixc(P.iron[2], P.iron[1], 0.25 + 0.5 * t + 0.2 * Math.sin(a * 19)), rnd, 0.06),
    capTop: false, capBottom: true,
  });
  // pot handle arc
  const hp = []; for (let k = 0; k <= 4; k += 1) { const tt = k / 4; hp.push([FX - 0.24 * Math.cos(tt * Math.PI), 0.96 + Math.sin(tt * Math.PI) * 0.2, FZ]); }
  if (!lod) addTube(vcol, { points: hp, radii: 0.022, sides: 5, color: P.iron[0], colorFn: (l, i) => (i % 2 ? P.iron[1] : P.iron[0]), cap: false });
  if (!lod) {
    // stew surface glint inside pot + wooden ladle leaning out
    addBlob(vcol, { center: [FX, 0.945, FZ], radii: [0.2, 0.02, 0.2], seg: 7, rings: 2, color: hex('#6a5a3c') });
    addBeam(vcol, { from: [FX + 0.05, 0.95, FZ + 0.02], to: [FX + 0.33, 1.24, FZ + 0.16], width: 0.035, height: 0.035, bevel: 0.01, color: P.wood[1] });
    addBlob(vcol, { center: [FX + 0.35, 1.26, FZ + 0.17], radii: [0.075, 0.03, 0.06], seg: 5, rings: 3, rot: [20, 30, 10], color: P.woodEnd });
  }

  // ── LOG SEATS ───────────────────────────────────────────────────────────────────────────────────
  const seat = (x, z, yaw, len, r) => {
    const c = Math.cos(yaw * DEG), s = Math.sin(yaw * DEG);
    const a = [x - c * len / 2, r * 0.92, z - s * len / 2], b = [x + c * len / 2, r * 0.92, z + s * len / 2];
    addBarkTube(vcol, { points: [a, [x, r * 0.92, z], b], radii: [r * 1.02, r, r * 0.98], sides: lod ? 5 : 7, cols: P.bark, P, phase: yaw * 0.1, mossy: 0.3 });
    for (const [p, dir] of [[a, -1], [b, 1]]) {
      // pale cut-end ring discs
      addBlob(vcol, { center: [p[0] + c * 0.015 * dir, p[1], p[2] + s * 0.015 * dir], radii: [r * 0.86, r * 0.86, 0.025], seg: lod ? 5 : 7, rings: 2, rot: [Math.PI / 2, 0, yaw * DEG + Math.PI / 2], color: vary(P.woodEnd, rnd, 0.06) });
    }
    if (!lod) addMossPatch(vcol, rnd, { x: x + 0.15, y: r * 1.85, z, rx: r * 0.75, ry: 0.05, rz: len * 0.18, P, rotY: yaw });
  };
  seat(0.28, 2.42, 4, 1.3, 0.19);
  seat(2.12, 1.05, 84, 1.15, 0.18);

  // ── BEDROLL near the tent mouth ──────────────────────────────────────────────────────────────────
  {
    const bx = -0.52, bz = 0.9;
    // flat mat under + rolled blanket on top
    addBox(vcol, { center: [bx, 0.03, bz], size: [1.02, 0.04, 0.62], bevel: 0.02, basis: eulerBasis([0, 8, 0]), color: mixc(P.hide[0], P.canvas[3], 0.4) });
    addTube(vcol, { points: [[bx - 0.46, 0.17, bz - 0.15], [bx, 0.17, bz - 0.15], [bx + 0.46, 0.17, bz - 0.15]], radii: [0.145, 0.155, 0.145], sides: lod ? 5 : 7, color: P.canvas[1], colorFn: (l, i) => vary(i % 2 ? mixc(P.canvas[1], P.hide[1], 0.3) : P.canvas[3], rnd, 0.05), cap: true });
    // spiral end (dark inner dot) + 2 rope ties
    for (const s of [-1, 1]) addBlob(vcol, { center: [bx + s * 0.47, 0.17, bz - 0.15], radii: [0.02, 0.09, 0.09], seg: 6, rings: 2, color: P.canvasShadow });
    for (const s of [-0.24, 0.24]) addBox(vcol, { center: [bx + s, 0.17, bz - 0.15], size: [0.05, 0.33, 0.33], bevel: 0.02, color: ropeD });
    if (!lod) {
      // small pillow / pack bundle at one end
      addBlob(vcol, { center: [bx - 0.6, 0.12, bz + 0.08], radii: [0.24, 0.13, 0.2], seg: 6, rings: 3, rot: [0, 20, 0], color: vary(P.canvas[0], rnd, 0.06), colorFn: (c, n) => scalec(mixc(P.canvasDark, P.canvas[0], clamp01(n[1] * 0.5 + 0.5)), 0.85 + 0.2 * clamp01(n[1] * 0.5 + 0.5)) });
    }
  }

  // ── CRATE + sack + rope coil ─────────────────────────────────────────────────────────────────────
  if (!lod) addCrate(vcol, { x: -2.25, y: 0, z: 1.0, rotY: 22, scale: 0.74 });
  else addBox(vcol, { center: [-2.25, 0.36, 1.0], size: [0.8, 0.72, 0.8], bevel: 0, color: P.wood[1] });
  if (!lod) {
    // canvas provision sack leaning on the crate
    addBlob(vcol, { center: [-1.6, 0.26, 1.32], radii: [0.26, 0.3, 0.24], seg: 6, rings: 4, rot: [0, 30, 8], floor: 0, color: vary(P.canvas[3], rnd, 0.05), colorFn: (c, n) => scalec(mixc(P.canvasDark, P.canvas[1], clamp01(n[1] * 0.4 + 0.6)), 0.8 + 0.25 * clamp01(n[1] * 0.5 + 0.5)) });
    addBeam(vcol, { from: [-1.6, 0.52, 1.32], to: [-1.5, 0.66, 1.26], width: 0.13, height: 0.12, bevel: 0.03, color: P.canvas[1] });
    addBox(vcol, { center: [-1.56, 0.6, 1.3], size: [0.17, 0.045, 0.16], bevel: 0.012, basis: eulerBasis([0, 20, 0.3]), color: ropeD });
    // rope coil on the ground
    addRing(vcol, { x: -2.35, y: 0.06, z: 1.75, R: 0.27, r: 0.065, sides: 9, tube: 5, color: ropeC });
    addRing(vcol, { x: -2.35, y: 0.15, z: 1.75, R: 0.23, r: 0.06, sides: 8, tube: 5, color: ropeD });
    // bowl + spark stones near the fire
    addLathe(vcol, { x: 1.72, y: 0.03, z: 2.02, profile: [[0.08, 0], [0.16, 0.05], [0.18, 0.11]], sides: 7, colFn: (t) => vary(mixc(P.woodDark, P.wood[1], 0.4 + 0.5 * t), rnd, 0.06), capTop: false });
    addBlob(vcol, { center: [1.72, 0.115, 2.02], radii: [0.12, 0.02, 0.12], seg: 6, rings: 2, color: hex('#7a5a36') });
  }

  // ── FIREWOOD STACK ───────────────────────────────────────────────────────────────────────────────
  if (!lod) {
    const fx = 2.0, fz = 2.3;
    for (let k = 0; k < 4; k += 1) {
      const yy = 0.11 + (k < 3 ? 0 : 0.14);
      const off = k < 3 ? (k - 1) * 0.19 : -0.09;
      const a = [fx - 0.42 + off * 0.3, yy, fz + off], b = [fx + 0.4 + off * 0.3, yy + 0.02, fz + off - 0.05];
      addBarkTube(vcol, { points: [a, b], radii: 0.085 + 0.015 * (k % 2), sides: 6, cols: P.bark, P, mossy: 0.15, phase: k });
      addBlob(vcol, { center: [b[0] + 0.02, b[1], b[2] - 0.05], radii: [0.03, 0.075, 0.075], seg: 6, rings: 2, color: vary(P.woodEnd, rnd, 0.07) });
      addBlob(vcol, { center: [a[0] - 0.02, a[1], a[2]], radii: [0.03, 0.075, 0.075], seg: 6, rings: 2, color: vary(P.woodEnd, rnd, 0.07) });
    }
  } else {
    addBox(vcol, { center: [2.0, 0.15, 2.3], size: [0.85, 0.3, 0.5], bevel: 0, color: P.bark[1] });
  }

  // ── SHIELD + PENNANT STAND ───────────────────────────────────────────────────────────────────────
  {
    const px = 2.62, pz = -1.35;
    addBeam(vcol, { from: [px, 0.02, pz], to: [px, 2.32, pz], width: 0.085, height: 0.085, bevel: 0.02, color: vary(P.wood[1], rnd, 0.06), edgeColor: P.woodLight });
    addSpike(vcol, { at: [px, 2.3, pz], dir: [0, 1, 0], len: 0.2, r: 0.075, sides: 5, color: P.iron[1], tipColor: P.steel, cap: false });
    // crossbar holding the shield
    addBox(vcol, { center: [px, 1.62, pz + 0.02], size: [0.92, 0.075, 0.075], bevel: 0.02, color: vary(P.wood[0], rnd, 0.06) });
    // round wooden shield facing +Z: face disc + iron rim + boss + 4 studs + wood plank strips
    const shY = 1.56, shZ = pz + 0.16;
    addBlob(vcol, { center: [px, shY, shZ], radii: [0.38, 0.38, 0.055], seg: lod ? 8 : 10, rings: lod ? 3 : 3, rot: [Math.PI / 2, 0, 0], color: P.shieldWood[0], colorFn: (c, n) => { const rr = Math.hypot(c[0] - px, c[1] - shY) / 0.38; const stripe = Math.floor((c[1] - shY + 0.5) * 7) % 2; return scalec(vary(mixc(P.shieldWood[1], P.shieldWood[2], stripe ? 0.65 : 0.25), rnd, 0.05), 0.86 + 0.2 * (1 - rr * 0.5)); } });
    if (!lod) {
      // vertical plank seams + rim circle + boss + studs
      const rim = []; for (let k = 0; k <= 12; k += 1) { const a = (k / 12) * Math.PI * 2; rim.push([px + Math.cos(a) * 0.39, shY + Math.sin(a) * 0.39, shZ]); }
      addTube(vcol, { points: rim, radii: [0.045], sides: 5, color: P.iron[0], colorFn: (l, i) => (i % 2 ? P.iron[1] : P.iron[0]), cap: false });
      addBlob(vcol, { center: [px, shY, shZ + 0.075], radii: [0.115, 0.115, 0.075], seg: 7, rings: 3, color: P.iron[1], colorFn: (c, n) => scalec(mixc(P.iron[0], P.steel, clamp01(n[2] * 0.5 + 0.5)), 0.9 + 0.2 * clamp01(n[2])) });
      for (const sx of [-1, 1]) addBox(vcol, { center: [px + sx * 0.27, shY, shZ + 0.05], size: [0.055, 0.055, 0.03], bevel: 0.012, color: P.steel });
      // painted ochre ring
      const ringP = []; for (let k = 0; k <= 10; k += 1) { const a = (k / 10) * Math.PI * 2; ringP.push([px + Math.cos(a) * 0.2, shY + Math.sin(a) * 0.2, shZ + 0.058]); }
      addTube(vcol, { points: ringP, radii: 0.022, sides: 4, color: hex('#b98f42'), cap: false });
      // fluttering pennant hanging from the pole top
      const topY = 2.28, botY = 1.96;
      for (let s = 0; s < 3; s += 1) {
        const yy0 = topY - (topY - botY) * (s / 3), yy1 = topY - (topY - botY) * ((s + 1) / 3);
        const wz = 0.07 * (s % 2 ? -1 : 1);
        const c1 = s === 2 ? P.pennant[2] : scalec(P.pennant[s % 2], 0.95 + 0.1 * s);
        addTriFacing(vcol, [px + 0.04, yy0, pz], [px + 0.62, yy0 - 0.06, pz + 0.06 + wz], [px + 0.05, yy1, pz], c1, [0, 0, 1]);
        addTriFacing(vcol, [px + 0.04, yy0, pz], [px + 0.05, yy1, pz], [px + 0.62, yy0 - 0.06, pz + 0.06 + wz], scalec(c1, 0.8), [0, 0, -1]);
      }
    }
    // spear leaning against the pole
    addBeam(vcol, { from: [px - 0.35, 0.02, pz + 0.35], to: [px - 0.05, 1.95, pz + 0.08], width: 0.045, height: 0.045, bevel: 0.012, color: P.wood[2], edgeColor: P.woodLight });
    addSpike(vcol, { at: [px - 0.05, 1.93, pz + 0.08], dir: [0.17, 1, -0.15], len: 0.34, r: 0.065, sides: 4, color: P.steel, tipColor: hex('#d9dde2'), cap: false });
    addBlob(vcol, { center: [px - 0.35, 0.05, pz + 0.35], radii: [0.14, 0.07, 0.13], seg: 5, rings: 3, color: P.stone[1] });
  }

  // ── GROUND DRESSING: grass tufts, pebbles, tiny flowers, ferns at the back ──
  for (let i = 0; i < (lod ? 4 : 10); i += 1) {
    const a = (i / 10) * 360 + 12; const r = 2.55 + 0.35 * hash3(i, 2, 3);
    const x = Math.cos(a * DEG) * r, z = Math.sin(a * DEG) * r * 0.95;
    addGrassTuft(vcol, rnd, { x, y: 0, z, h: 0.3 + 0.22 * rnd(), n: lod ? 3 : 6, P, spread: 1.1 });
  }
  if (!lod) {
    for (let i = 0; i < 6; i += 1) {
      const a = i * 61 + 20; const r = 1.9 + 0.9 * hash3(i, 4, 1);
      addChip(vcol, rnd, { x: Math.cos(a * DEG) * r, y: 0.07, z: Math.sin(a * DEG) * r, s: 0.09 + 0.08 * hash3(i, 5, 2), col: vary(P.stone[Math.floor(rnd() * 6)], rnd, 0.1) });
    }
    for (const [x, z] of [[-2.5, -0.45], [1.45, -0.65], [2.75, 0.35], [-1.1, 2.65]]) addFlowers(vcol, rnd, { x, y: 0, z, n: 4, h: 0.28, P });
    addFern(vcol, rnd, { x: 2.55, y: 0, z: -2.3, size: 0.62, n: 4, P });
    addFern(vcol, rnd, { x: -1.9, y: 0, z: 2.5, size: 0.56, n: 4, P });
    addMossPatch(vcol, rnd, { x: -2.15, y: 0.05, z: -2.6, rx: 0.55, ry: 0.1, rz: 0.4, P });
  }

  const colliders = [
    { center: [-1.1, 1.03, -1.14], size: [3.05, 2.06, 3.3], label: 'tent' },
    { center: [0.95, 0.36, 1.3], size: [1.55, 0.72, 1.55], label: 'fire_ring' },
    { center: [-2.25, 0.36, 1.0], size: [0.86, 0.72, 0.86], label: 'crate' },
    { center: [2.62, 1.16, -1.35], size: [0.9, 2.32, 0.9], label: 'shield_stand' },
  ];
  return { vcol, glow, colliders };
}

const DEF = {
  id: 'campsite', rootName: 'Campsite', kind: 'world_object', name: 'Frontier Campsite',
  build: buildCampsite, budget: 6000, lodDist: 55,
  glowEmissive: [1.0, 0.62, 0.28],
  meta: {
    region_tag: 'any', states: ['intact'],
    footprint: { width: 6.0, depth: 6.0, note: 'tent 3.0 x 3.3 m (x -2.5..0.35, z -2.7..0.42), fire ring r 0.7 at (0.95, 1.3), crate (-2.25, 1.0), shield stand (2.62, -1.35); guy stakes to r ~3.0' },
    silhouette_note: 'off-white A-frame canvas ridge tent with crossed poles and guy ropes, warm ember fire ring under an iron tripod cook pot, log seats, crate, bedroll, shield + crimson pennant pole; reads as a lived-in camp from 60 m',
    placement_note: 'single-state placeable (+Z is the tent entrance / camp front); fits any biome; colliders: tent, fire ring, crate, shield stand (seats are low/decorative); world_glow emissiveFactor [1.0, 0.62, 0.28] embers',
    interact: { fire: 'ember bed at (0.95, 0.95) - decorative glow only; campfire state is gameplay-side' },
  },
};

export async function run(which = 'campsite') {
  if (which !== 'all' && which !== 'campsite') return [];
  const r = await emitAsset({ ...DEF, generator: 'aether f2-world-b build_campsite' });
  reportRow(r, DEF.budget);
  return [r];
}
if (isMain(import.meta.url)) run(process.argv[2] || 'campsite').catch((e) => { console.error(e); process.exit(1); });
