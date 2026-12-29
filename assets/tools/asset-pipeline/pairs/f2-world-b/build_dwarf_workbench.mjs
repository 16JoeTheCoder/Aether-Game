// build_dwarf_workbench.mjs — dwarf timber/iron workbench prop (~3.1 x 2.0 m footprint, ~1.85 m high, BASALT_CANYONS).
// Thick 3-plank top on two A-frame trestles with iron straps + pegs, lower shelf, iron vice with screw + handle,
// hammer / tongs / chisels / mallet / whetstone on the top, aether crystal lantern on an iron bracket (world_glow,
// cyan emissive factor [0.45, 0.86, 1.0]), 3-leg round stool, leaning plank + scrap-bucket pile, flagstone footing,
// wood shavings + pebbles. Colliders: 2 (workbench, stool).
// Usage: node assets/tools/asset-pipeline/pairs/f2-world-b/build_dwarf_workbench.mjs
import {
  ColourMesh, hex, mixc, scalec, addBox, addBeam, addBlob, addSpike, addTube, rng, hash3, DEG, eulerBasis, applyBasis, vadd, vmul, vnorm, vary, clamp01,
  addChip, addGroundRock, addStratRock, addGrassTuft, addPlank, addBarkTube, addShard, PAL_COMMON, isMain,
} from './lib_props.mjs';
import { emitAsset, reportRow, addLathe, addRing } from './lib_world.mjs';

export const PAL_BENCH = {
  ...PAL_COMMON,
  plankTop: [hex('#8a6a44'), hex('#775a38'), hex('#9b7a50'), hex('#6c5032'), hex('#83643f')],
  ironDark: hex('#2c2e34'),
  brass: hex('#b08a3e'), brassHi: hex('#d8b25a'),
  whet: hex('#6d6b66'),
  shaving: [hex('#cdb488'), hex('#b89a6c'), hex('#e0caa0')],
};

export function buildDwarfWorkbench(lod) {
  const P = PAL_BENCH; const rnd = rng(7707);
  const vcol = new ColourMesh(); const glow = new ColourMesh();

  // ── FLAGSTONE FOOTING + GROUND DRESSING ──────────────────────────────────────────────────────────
  for (const [x, z, w, d, ry] of [[-0.5, 0.05, 1.45, 1.15, 3], [0.85, 0.0, 1.35, 1.05, -4], [1.25, 0.62, 0.7, 0.66, 12]]) {
    addBox(vcol, { center: [x, 0.035, z], size: [w, 0.07, d], bevel: 0.03, basis: eulerBasis([0, ry, 0]), color: (f) => (f.axis === 1 && f.s === 1 ? vary(P.stone[1], rnd, 0.08) : vary(P.stone[3], rnd, 0.08)) });
  }
  addChip(vcol, rnd, { x: -1.72, y: 0.06, z: 0.42, s: 0.13, col: P.stone[1] });
  addChip(vcol, rnd, { x: 1.66, y: 0.05, z: -0.52, s: 0.11, col: P.stone[2] });

  // ── BENCH TOP: 3 thick planks along X with gaps, grain strips, nails, iron end straps ──
  const topY = 0.985; const topLen = 2.34; const plankW = 0.27; const plankT = 0.11;
  for (let k = 0; k < 3; k += 1) {
    const zc = (k - 1) * (plankW + 0.018);
    addPlank(vcol, rnd, { center: [0, topY, zc - 0.04], size: [plankW, plankT, topLen], rot: [0, 90, 0], cols: P.plankTop, P, grain: true, nails: lod ? 0 : 2, bevel: 0.028 });
  }
  if (!lod) {
    // worn front edge notch chips + iron straps across the ends
    for (const sx of [-1, 1]) {
      addBox(vcol, { center: [sx * 0.92, topY + 0.012, -0.04], size: [0.075, 0.022, 0.88], bevel: 0, color: P.iron[1] });
      for (const zz of [-0.37, -0.04, 0.3]) addBlob(vcol, { center: [sx * 0.92, topY + 0.03, zz], radii: [0.032, 0.022, 0.032], seg: 5, rings: 2, color: P.steel });
    }
    // iron corner brackets on the front edge
    for (const sx of [-1, 1]) {
      addBox(vcol, { center: [sx * 0.55, topY - 0.04, 0.42], size: [0.11, 0.09, 0.05], bevel: 0, color: P.iron[1] });
      addBox(vcol, { center: [sx * 0.55, topY - 0.01, 0.39], size: [0.11, 0.025, 0.1], bevel: 0, color: P.iron[1] });
    }
  }

  // ── TRESTLES: two A-frames at x = +/-0.86 (splayed legs, bearer, low stretcher, pegs) ──
  for (const sx of [-1, 1]) {
    const bx = sx * 0.86; const legY = 0.93;
    for (const sz of [-1, 1]) {
      addBeam(vcol, { from: [bx + sx * 0.12, 0.04, sz * 0.46], to: [bx, legY, sz * 0.22], width: 0.105, height: 0.105, bevel: sz < 0 ? 0 : 0.022, color: vary(P.wood[2], rnd, 0.06), edgeColor: P.woodLight });
      if (!lod) addBlob(vcol, { center: [bx + sx * 0.01, 0.72, sz * 0.25], radii: [0.028, 0.028, 0.028], seg: 5, rings: 2, color: P.woodEnd }); // peg head
    }
    // top bearer along Z + low stretcher along Z
    addBox(vcol, { center: [bx, legY - 0.02, -0.04], size: [0.13, 0.11, 1.02], bevel: 0.022, color: vary(P.wood[1], rnd, 0.06) });
    addBox(vcol, { center: [bx, 0.3, -0.04], size: [0.075, 0.075, 0.86], bevel: 0.016, color: vary(P.wood[0], rnd, 0.06) });
    // iron strap around each trestle top
    if (!lod) addBox(vcol, { center: [bx, legY - 0.02, -0.04], size: [0.15, 0.125, 0.09], bevel: 0.012, color: P.iron[0] });
  }
  // long stretchers along X connecting trestles + lower shelf planks
  for (const sz of [-1, 1]) addBox(vcol, { center: [0, 0.27, sz * 0.22 - 0.04], size: [1.76, 0.07, 0.08], bevel: 0.016, color: vary(P.wood[1], rnd, 0.06) });
  for (let k = 0; k < 2; k += 1) {
    addPlank(vcol, rnd, { center: [0, 0.335, (k - 0.5) * 0.3 - 0.04], size: [0.27, 0.055, 1.52], rot: [0, 90, 0], cols: [P.plankTop[1], P.plankTop[3]], P, grain: !lod, nails: 0, bevel: 0.015 });
  }
  // scrap on the lower shelf: iron offcuts + coil + small box
  if (!lod) {
    addBox(vcol, { center: [-0.55, 0.4, -0.14], size: [0.5, 0.055, 0.13], bevel: 0.012, basis: eulerBasis([0, 8, 0]), color: P.iron[1] });
    addBox(vcol, { center: [-0.42, 0.45, -0.02], size: [0.36, 0.05, 0.1], bevel: 0.012, basis: eulerBasis([0, -12, 0]), color: P.steel });
    addBox(vcol, { center: [0.42, 0.4, 0.14], size: [0.42, 0.07, 0.34], bevel: 0.02, basis: eulerBasis([0, 6, 0]), color: vary(P.wood[0], rnd, 0.06) });
    addBox(vcol, { center: [0.42, 0.44, 0.14], size: [0.44, 0.02, 0.1], bevel: 0.008, color: P.iron[0] });
    addRing(vcol, { x: 0.02, y: 0.39, z: 0.16, R: 0.15, r: 0.035, sides: 8, tube: 4, color: P.bronze ?? P.brass });
  }

  // ── IRON VICE clamped on the front-right corner (jaws + screw + handle) ──
  {
    const vx = 0.72, vy = topY + 0.075, vz = 0.36;
    addBox(vcol, { center: [vx, vy, vz - 0.06], size: [0.26, 0.14, 0.2], bevel: 0.022, color: P.iron[1] }); // fixed body
    addBox(vcol, { center: [vx, vy, vz + 0.09], size: [0.26, 0.15, 0.055], bevel: 0.016, color: P.iron[0] }); // fixed jaw
    addBox(vcol, { center: [vx, vy, vz + 0.175], size: [0.26, 0.15, 0.055], bevel: 0.016, color: P.iron[2] }); // sliding jaw
    addBox(vcol, { center: [vx, vy - 0.085, vz + 0.12], size: [0.2, 0.045, 0.24], bevel: 0.012, color: P.iron[1] }); // slide bar
    // screw + T handle protruding +Z
    addTube(vcol, { points: [[vx, vy, vz + 0.19], [vx, vy, vz + 0.38]], radii: 0.03, sides: 6, color: P.steel, colorFn: (l, i) => (i % 2 ? P.steel : P.ironHi), cap: true, phase: 0.3 });
    addBeam(vcol, { from: [vx - 0.16, vy, vz + 0.38], to: [vx + 0.16, vy, vz + 0.38], width: 0.036, height: 0.036, bevel: 0.01, color: P.iron[0] });
    addBlob(vcol, { center: [vx - 0.17, vy, vz + 0.38], radii: [0.045, 0.045, 0.045], seg: 6, rings: 3, color: P.wood[1] });
    addBlob(vcol, { center: [vx + 0.17, vy, vz + 0.38], radii: [0.045, 0.045, 0.045], seg: 6, rings: 3, color: P.wood[1] });
    addBlob(vcol, { center: [vx, vy + 0.035, vz + 0.09], radii: [0.032, 0.03, 0.032], seg: 5, rings: 2, color: P.brass });
  }

  // ── TOOLS ON THE BENCH TOP ───────────────────────────────────────────────────────────────────────
  if (!lod) {
    const ty = topY + plankT / 2;
    // hammer (handle along X, head near -X)
    addBeam(vcol, { from: [-0.82, ty + 0.035, -0.1], to: [-0.28, ty + 0.035, 0.02], width: 0.042, height: 0.042, bevel: 0.012, color: P.woodLight });
    addBox(vcol, { center: [-0.82, ty + 0.045, -0.12], size: [0.11, 0.1, 0.25], bevel: 0.022, basis: eulerBasis([0, 16, 0]), color: P.iron[1], edgeColor: P.ironHi });
    // tongs (two crossed arms + rivet)
    addBeam(vcol, { from: [-0.12, ty + 0.028, -0.28], to: [0.3, ty + 0.028, -0.16], width: 0.026, height: 0.02, bevel: 0, color: P.iron[0] });
    addBeam(vcol, { from: [-0.12, ty + 0.05, -0.16], to: [0.3, ty + 0.05, -0.28], width: 0.026, height: 0.02, bevel: 0, color: P.iron[1] });
    addBlob(vcol, { center: [0.09, ty + 0.04, -0.22], radii: [0.035, 0.02, 0.035], seg: 6, rings: 2, color: P.steel });
    // three chisels (wood handles + steel shafts) laid side by side
    for (let k = 0; k < 3; k += 1) {
      const cz = 0.08 + k * 0.09; const cx = -0.52 + k * 0.07;
      addTube(vcol, { points: [[cx, ty + 0.035, cz], [cx + 0.2, ty + 0.035, cz + 0.02]], radii: [0.036, 0.03], sides: 6, color: vary(P.wood[0], rnd, 0.08), colorFn: (l, i) => vary(i % 2 ? P.wood[1] : P.woodLight, rnd, 0.06), cap: true, phase: k });
      addBox(vcol, { center: [cx + 0.3, ty + 0.03, cz + 0.03], size: [0.2, 0.03, 0.045], bevel: 0, basis: eulerBasis([0, 8, 0]), color: k === 1 ? P.steel : P.ironHi });
      addSpike(vcol, { at: [cx + 0.4, ty + 0.03, cz + 0.04], dir: [1, 0, 0.15], len: 0.07, r: 0.026, sides: 4, color: P.steel, cap: false });
    }
    // mallet (head box + handle)
    addBox(vcol, { center: [0.3, ty + 0.075, 0.16], size: [0.13, 0.13, 0.3], bevel: 0.03, basis: eulerBasis([0, 12, 0]), color: vary(P.wood[2], rnd, 0.06) });
    addBeam(vcol, { from: [0.3, ty + 0.04, 0.1], to: [0.16, ty + 0.035, -0.2], width: 0.04, height: 0.04, bevel: 0.012, color: P.woodLight });
    // whetstone + small oil rag + wood shavings / pegs
    addBox(vcol, { center: [-0.18, ty + 0.035, 0.3], size: [0.34, 0.055, 0.13], bevel: 0.022, basis: eulerBasis([0, -8, 0]), color: P.whet });
    addBlob(vcol, { center: [0.04, ty + 0.03, 0.33], radii: [0.13, 0.035, 0.09], seg: 6, rings: 3, color: mixc(P.hide[0], P.canvasDark, 0.4) });
    for (let k = 0; k < 5; k += 1) addBlob(vcol, { center: [-0.1 + k * 0.09 + (rnd() - 0.5) * 0.05, ty + 0.02, -0.24 + (rnd() - 0.5) * 0.12], radii: [0.07, 0.018, 0.03], seg: 5, rings: 2, rot: [0, rnd() * 360, 0.2], color: vary(P.shaving[k % 3], rnd, 0.08) });
    for (let k = 0; k < 3; k += 1) addBlob(vcol, { center: [-0.95, ty + 0.03, 0.12 + k * 0.08], radii: [0.028, 0.03, 0.028], seg: 5, rings: 2, color: P.woodEnd });
  }

  // ── AETHER LAMP on an iron bracket at the back-left corner (glow: cyan crystal in a caged lantern) ──
  {
    const px = -1.06, pz = -0.36;
    addBox(vcol, { center: [px, topY + 0.44, pz], size: [0.075, 0.88, 0.075], bevel: 0.018, color: P.iron[1] }); // post rising from bench
    addBox(vcol, { center: [px, topY + 0.6, pz], size: [0.13, 0.1, 0.13], bevel: 0, color: P.iron[0] }); // clamp collar
    addBeam(vcol, { from: [px, topY + 0.86, pz], to: [px + 0.34, topY + 0.9, pz + 0.12], width: 0.055, height: 0.05, bevel: 0, color: P.iron[1] }); // swan-neck arm
    addBlob(vcol, { center: [px + 0.34, topY + 0.86, pz + 0.12], radii: [0.05, 0.05, 0.05], seg: 6, rings: 3, color: P.brass });
    // lantern body: hanging chain link, top cap, 4 cage bars, bottom cap + drip tray, finial
    const lx = px + 0.34, ly = topY + 0.58, lz = pz + 0.12;
    addTube(vcol, { points: [[lx, topY + 0.86, lz], [lx, topY + 0.76, lz]], radii: 0.018, sides: 4, color: P.iron[0], cap: false });
    addBox(vcol, { center: [lx, ly + 0.16, lz], size: [0.21, 0.06, 0.21], bevel: 0.02, color: P.iron[0] });
    addSpike(vcol, { at: [lx, ly + 0.19, lz], dir: [0, 1, 0], len: 0.09, r: 0.055, sides: 4, color: P.brass, tipColor: P.brassHi, cap: false });
    addBox(vcol, { center: [lx, ly - 0.155, lz], size: [0.23, 0.055, 0.23], bevel: 0.018, color: P.brass });
    addBox(vcol, { center: [lx, ly - 0.195, lz], size: [0.16, 0.03, 0.16], bevel: 0, color: P.iron[1] });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) addBox(vcol, { center: [lx + sx * 0.085, ly, lz + sz * 0.085], size: [0.022, 0.29, 0.022], bevel: 0, color: P.iron[1] });
    // glow crystal inside the cage + small halo mote (world_glow)
    const cols = [P.glowCyan[0], P.glowCyan[1], P.glowCyan[2], hex('#ffffff')];
    addShard(glow, { at: [lx, ly - 0.12, lz], dir: [0, 1, 0], len: 0.25, r: 0.062, sides: 5, cols, phase: 0.4, taper: 0.68, twist: 0.18 });
    addBlob(glow, { center: [lx, ly - 0.02, lz], radii: [0.055, 0.055, 0.055], seg: 5, rings: 3, color: P.glowCyan[2] });
    // warm vcol glass panes at the lantern sides (tint shells, non-emissive): 4 thin frames omitted for budget
    void cols;
  }

  // ── STOOL: 3-leg round timber stool with splayed legs + stretcher ring + worn seat ──
  {
    const sx = 1.28, sz = 0.64; const seatY = 0.5;
    addBlob(vcol, { center: [sx, seatY, sz], radii: [0.255, 0.055, 0.255], seg: lod ? 7 : 10, rings: 3, color: vary(P.wood[0], rnd, 0.05), colorFn: (c, n) => { const up = clamp01(n[1] * 0.5 + 0.5); const r = Math.hypot(c[0] - sx, c[2] - sz); return scalec(mixc(P.wood[2], mixc(P.plankTop[2], P.woodLight, 0.3), up * 0.9), 0.86 + 0.16 * (r < 0.16 ? 1.08 : 1)); } });
    for (let k = 0; k < 3; k += 1) {
      const a = k * 120 + 30; const bx = sx + Math.cos(a * DEG) * 0.21, bz = sz + Math.sin(a * DEG) * 0.21;
      const fx = sx + Math.cos(a * DEG) * 0.3, fz = sz + Math.sin(a * DEG) * 0.3;
      addBeam(vcol, { from: [fx, 0.02, fz], to: [bx, seatY - 0.03, bz], width: 0.07, height: 0.07, bevel: 0.016, color: vary(P.wood[1], rnd, 0.06), edgeColor: P.woodLight });
    }
    if (!lod) addRing(vcol, { x: sx, y: 0.19, z: sz, R: 0.26, r: 0.028, sides: 8, tube: 4, color: P.wood[2] });
  }

  // ── LEANING PLANKS + SCRAP BUCKET at the left end ───────────────────────────────────────────────
  {
    const bx = -1.32, bz = 0.6;
    // 2 planks leaning against the bench leg
    addPlank(vcol, rnd, { center: [-1.16, 0.46, 0.62], size: [0.24, 0.055, 1.14], rot: [-24, 12, 18], cols: [P.plankTop[2], P.plankTop[0]], P, grain: !lod, nails: 0, bevel: 0.016 });
    addPlank(vcol, rnd, { center: [-0.98, 0.42, 0.72], size: [0.22, 0.05, 1.04], rot: [-30, -6, 14], cols: [P.plankTop[3], P.plankTop[1]], P, grain: !lod, nails: 0, bevel: 0.016 });
    // wooden scrap bucket (open staved tub) with iron band + bolts/offcuts poking out
    addLathe(vcol, { x: bx, y: 0.05, z: bz, profile: [[0.19, 0], [0.22, 0.12], [0.245, 0.3], [0.235, 0.32]], sides: lod ? 6 : 9, colFn: (t, a) => vary(i2c(a) ? P.wood[2] : P.wood[1], rnd, 0.06), capTop: false, capBottom: true });
    addLathe(vcol, { x: bx, y: 0.05, z: bz, profile: [[0.222, 0.13], [0.232, 0.18]], sides: lod ? 6 : 9, colFn: () => P.iron[1], capTop: false, capBottom: false });
    if (!lod) {
      addLathe(vcol, { x: bx, y: 0.05, z: bz, profile: [[0.215, 0.28], [0.24, 0.31]], sides: 9, colFn: () => P.iron[0], capTop: false, capBottom: false });
      // scrap poking from the bucket: iron bar + 2 bolts + a small plank stub
      addBox(vcol, { center: [bx + 0.03, 0.36, bz - 0.02], size: [0.42, 0.045, 0.09], bevel: 0.012, basis: eulerBasis([0.2, 28, 0.5]), color: P.steel });
      addBox(vcol, { center: [bx - 0.06, 0.34, bz + 0.04], size: [0.3, 0.04, 0.07], bevel: 0.01, basis: eulerBasis([-0.3, 110, 0.35]), color: P.iron[1] });
      addBox(vcol, { center: [bx + 0.1, 0.35, bz + 0.07], size: [0.14, 0.04, 0.11], bevel: 0.012, basis: eulerBasis([0.15, 55, 0.2]), color: P.plankTop[1] });
      addBlob(vcol, { center: [bx - 0.08, 0.32, bz - 0.06], radii: [0.045, 0.04, 0.045], seg: 5, rings: 2, color: P.ironHi });
      // fallen bolts + shavings around the bucket
      for (const [dx, dz] of [[0.36, 0.14], [0.42, -0.05], [-0.32, 0.2], [0.18, 0.32]]) addBlob(vcol, { center: [bx + dx, 0.045, bz + dz], radii: [0.036, 0.032, 0.036], seg: 5, rings: 2, color: P.ironHi });
      for (let k = 0; k < 4; k += 1) addBlob(vcol, { center: [bx + 0.32 + k * 0.08, 0.03, bz + 0.24 - k * 0.04], radii: [0.07, 0.016, 0.03], seg: 5, rings: 2, rot: [0, k * 50, 0.2], color: vary(P.shaving[k % 3], rnd, 0.08) });
    }
  }

  // ── A FEW GRASS TUFTS / PEBBLES AT THE EDGES ──
  for (const [x, z] of [[-1.95, -0.15], [1.75, -0.35], [-1.7, 1.0], [1.05, 1.1]]) addGrassTuft(vcol, rnd, { x, y: 0, z, h: 0.24 + 0.12 * hash3(x, 1, z), n: lod ? 3 : 4, P, spread: 0.9 });
  if (!lod) {
    addChip(vcol, rnd, { x: 1.82, y: 0.05, z: 0.55, s: 0.1, col: P.stone[2] });
    addChip(vcol, rnd, { x: -1.78, y: 0.05, z: -0.62, s: 0.12, col: P.stone[0] });
  }

  const colliders = [
    { center: [0, 0.55, -0.04], size: [2.5, 1.1, 0.95], label: 'workbench' },
    { center: [1.28, 0.28, 0.64], size: [0.56, 0.56, 0.56], label: 'stool' },
  ];
  return { vcol, glow, colliders };
}
function i2c(a) { return Math.floor(a * 9) % 2 === 0; }

const DEF = {
  id: 'dwarf_workbench', rootName: 'DwarfWorkbench', kind: 'prop', name: 'Dwarf Aether Workbench',
  build: buildDwarfWorkbench, budget: 3500, lodDist: 45,
  glowEmissive: [0.45, 0.86, 1.0],
  meta: {
    region_tag: 'BASALT_CANYONS', states: ['intact'],
    footprint: { width: 3.5, depth: 2.1, note: 'bench top 2.34 x 0.86 m at y 0.985..1.04 (x -1.17..1.17, z -0.47..0.39); vice +0.38 z; stool (1.28, 0.64); scrap bucket + leaning planks (-1.32, 0.6); lantern top ~1.85 m' },
    silhouette_note: 'heavy timber workbench on two A-frame trestles with iron straps, 3-plank top, front-corner iron vice with screw handle, tools laid out (hammer, tongs, chisels, mallet, whetstone), cyan-glowing aether crystal lantern on a swan-neck bracket, round 3-leg stool and a scrap bucket with leaning planks',
    placement_note: 'single-state placeable; dwarf outpost / BASALT_CANYONS / village smithy dressing; colliders: workbench + stool (bucket/planks decorative); world_glow emissiveFactor [0.45, 0.86, 1.0] aether lantern crystal (cyan, 2-material cap kept)',
    interact: { lantern: 'aether crystal at (-0.72, 1.52, -0.24) - decorative glow only' },
  },
};

export async function run(which = 'dwarf_workbench') {
  if (which !== 'all' && which !== 'dwarf_workbench') return [];
  const r = await emitAsset({ ...DEF, generator: 'aether f2-world-b build_dwarf_workbench' });
  reportRow(r, DEF.budget);
  return [r];
}
if (isMain(import.meta.url)) run(process.argv[2] || 'dwarf_workbench').catch((e) => { console.error(e); process.exit(1); });
