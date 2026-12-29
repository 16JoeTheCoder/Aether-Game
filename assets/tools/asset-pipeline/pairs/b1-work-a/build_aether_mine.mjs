#!/usr/bin/env node
// build_aether_mine.mjs — Pair B (Work) Wave 1: AETHER MINE (timber mine portal set in a crystal-bearing
// rock face, dark walkable tunnel with glowing aether crystals, MegaKit brick wing walls, narrow-gauge
// rail track running out to +Z with a loaded mine cart).
// Four swap-in-place states (under_construction, intact, damaged, destroyed) + authored far LOD.
//
//   Usage:  node assets/tools/asset-pipeline/pairs/b1-work-a/build_aether_mine.mjs
//
// ── WHERE TO EDIT (Qwen: looks live here) ────────────────────────────────────────────────────
//   * PALETTE block `P` ............ rock, timber, aether crystal colours
//   * addRock / buildPortal / buildTunnel / buildWings / addCrystals / addTrackAndCart
//   * buildUnderConstruction, buildIntact, buildDamaged, buildDestroyed
// ── DO NOT EDIT (DeepSeek math) ─────────────────────────────────────────────────────────────
//   LAYOUT numbers, collider arrays, emitAsset(...) metadata, LOD pass, gltfpack.
import {
  PAL, LOD, isLod1, ColourMesh, hex, mixc, scalec, clampc, clamp01, smooth, pick, vary,
  hash3, rng, eulerBasis, DEG, vadd, vsub, vmul, vlen, vnorm, addBox, addBeam, addBlob, addSpike, addCrystal,
  addKit, kitTint, scorchAt, charTint, addLathe, addStone, addRubblePile, addBarrel, addCrystalCluster,
  addRailTrack, addMineCart, emitAsset,
} from './lib_pair.mjs';

const ASSET_ID = 'aether_mine';

// ── LAYOUT (metres; pivot on the ground at footprint centre; portal mouth + track exit face +Z) ──
const LAYOUT = {
  halfW: 3.0, halfD: 2.0,            // MegaKit retaining wings: wall planes x = ±3.65.., 6 x 4 m rect
  wingX: 2.65, wingZ: 1.25,          // centre of the two 2 m MegaKit brick panels flanking the mouth
  postX: 1.62, postZ: 1.5, postH: 3.5,
  mouthHalf: 1.28, mouthH: 2.9,
  tunnelBack: -2.3,
  trackEnd: 5.6,
  cart: [0, 0.15, 3.15],
};

// ── STYLE / PALETTE ──────────────────────────────────────────────────────────────────────────
const P = {
  ...PAL,
  rock: [hex('#5a5650'), hex('#4a4741'), hex('#6b655c'), hex('#3b3833'), hex('#524c46')],
  rockWarm: hex('#6a5a52'), tunnel: hex('#15141b'), tunnelMid: hex('#23212e'), tunnelLight: hex('#2f2c3c'),
  timberPost: hex('#5a412b'), timberDark: hex('#3c2a1b'),
  aether: [hex('#1f2f78'), hex('#3a78e8'), hex('#8ee6ff'), hex('#f4fdff')],
  aetherViolet: [hex('#311a6e'), hex('#7a45d4'), hex('#c79eff'), hex('#fbf2ff')],
  aetherGlow: hex('#8feaff'),
};

// ── helpers ──────────────────────────────────────────────────────────────────────────────────
const K = (mesh, name, place, tint, extra = {}) => addKit(mesh, name, place, { colorFn: tint, ...extra });

/** One jittered rock lump; `r` is the mean radius. */
function addRock(mesh, rnd, { x, y, z, r = 1.1, sy = 0.82, sx = 1.12, sz = 1.0, glow = 0, charred = 0, warm = 0.15, fractured = 0 }) {
  const base = pick(P.rock, rnd());
  let c = warm ? mixc(base, P.rockWarm, warm) : base;
  if (charred) c = mixc(c, P.soot, charred);
  const cy = Math.max(y, r * sy * 0.72);
  addBlob(mesh, {
    center: [x, cy, z], radii: [r * sx, r * sy, r * sz], seg: isLod1() ? 7 : 8, rings: isLod1() ? 3 : 5,
    rot: [(rnd() - 0.5) * 18, rnd() * 180, (rnd() - 0.5) * 18],
    color: c,
    colorFn: (p, n) => {
      // believable basalt: per-face tone variation (warm/cool facets) + crevice shading + grain
      const g = hash3(p[0] * 3.1, p[1] * 3.1, p[2] * 3.1);
      const fg = hash3(p[0] * 7.3 + 2.1, p[1] * 6.7, p[2] * 7.1 + 1.3);
      const facet = 0.5 + 0.5 * Math.sin(p[0] * 4.3 + p[1] * 3.7 + p[2] * 4.1);
      let o = scalec(c, 0.72 + 0.3 * clamp01(n[1] * 0.5 + 0.5) + (g - 0.5) * 0.24 + (fg - 0.5) * 0.36);
      o = mixc(o, scalec(c, 1.24), clamp01(n[1] - 0.3) * 0.5);            // warm top-side light
      o = mixc(o, scalec(c, 0.56), clamp01(0.3 - facet) * 0.45);           // crevice / facet shadow
      o = mixc(o, mixc(P.rockWarm, c, 0.35), clamp01(fg - 0.62) * 0.45);   // sun-bleached warm facets
      o = mixc(o, P.rock[3], clamp01(0.34 - fg) * 0.35);                   // cool dark faces
      o = mixc(o, P.aether[0], clamp01(-0.15 - n[1]) * (0.1 + glow * 0.35)); // subtle aether under-bounce
      return o;
    },
    jitter: () => 0.88 + rnd() * 0.22,
  });
  // chip / fracture cuts: angular broken plates + dark seams embedded on the surface
  if (fractured > 0 && !isLod1()) {
    const nChips = r >= 1.15 ? 2 : 1;
    for (let ci = 0; ci < nChips; ci += 1) {
      const th = rnd() * Math.PI * 2, ph = 0.35 + rnd() * 1.4;
      const nx = Math.sin(ph) * Math.cos(th), ny = Math.cos(ph), nz = Math.sin(ph) * Math.sin(th);
      const cs = r * (0.24 + rnd() * 0.2);
      const px = x + nx * r * sx * 0.83, py = Math.max(cs * 0.35, cy + ny * r * sy * 0.8), pz = z + nz * r * sz * 0.83;
      const chipC = scalec(mixc(mixc(P.rock[2], P.rock[1], rnd()), P.rockWarm, 0.2 + 0.35 * rnd()), 0.78 + 0.24 * rnd());
      addBox(mesh, { center: [px, py, pz], size: [cs * 1.35, cs * (0.65 + rnd() * 0.45), cs * 1.05], bevel: 0.035, color: chipC, edgeColor: clampc(scalec(chipC, 1.22)), basis: eulerBasis([(rnd() - 0.5) * 70, rnd() * 180, (rnd() - 0.5) * 70]) });
      if (rnd() < 0.72) {
        const seam = mixc(P.soot, P.rock[3], 0.4);
        addBox(mesh, { center: [px + (rnd() - 0.5) * cs, py + cs * 0.12, pz + (rnd() - 0.5) * cs], size: [cs * (1.3 + rnd() * 0.8), 0.045, 0.07 + rnd() * 0.05], bevel: 0.012, color: seam, edgeColor: P.rock[3], basis: eulerBasis([(rnd() - 0.5) * 40, rnd() * 180, (rnd() - 0.5) * 50]) });
      }
    }
  }
}

/** Tunnel interior (double-sided planes: dark floor, walls, ceiling, back wall) + timber sets and crystals. */
function buildTunnel(mesh, rnd, { crystals = true, backOpen = false, collapsed = false } = {}) {
  const x0 = -LAYOUT.mouthHalf, x1 = LAYOUT.mouthHalf, yT = LAYOUT.mouthH, zF = 1.15, zB = LAYOUT.tunnelBack;
  const quad2 = (a, b, c, d, col) => { mesh.quad(a, b, c, d, col); mesh.quad(b, a, d, c, scalec(col, 0.86)); };
  // floor (kept even when collapsed); walls/ceiling/back only when the tunnel is still open
  quad2([x0, 0.03, zB], [x1, 0.03, zB], [x1, 0.03, zF], [x0, 0.03, zF], scalec(mixc(P.tunnel, P.stoneDark, 0.4), 1.25));
  if (!collapsed) {
    quad2([x0, 0, zB], [x0, 0, zF], [x0, yT, zF], [x0, yT, zB], scalec(mixc(P.tunnelMid, P.aether[0], 0.3), 1.3));
    quad2([x1, 0, zF], [x1, 0, zB], [x1, yT, zB], [x1, yT, zF], scalec(mixc(P.tunnelMid, P.aether[0], 0.27), 1.3));
    quad2([x0, yT, zF], [x1, yT, zF], [x1, yT, zB], [x0, yT, zB], scalec(P.tunnel, 1.2));
    // back wall reads as a crystal-bearing rock face (not a flat blue slab), with shallow rock depth
    if (!backOpen) {
      quad2([x0, 0, zB], [x1, 0, zB], [x1, yT, zB], [x0, yT, zB], mixc(P.rock[3], P.aether[0], 0.08));
      addRock(mesh, rnd, { x: -0.6, y: 0.7, z: zB - 0.12, r: 0.62, sy: 0.8, sz: 0.42, glow: 0.3 });
      addRock(mesh, rnd, { x: 0.7, y: 1.5, z: zB - 0.1, r: 0.55, sy: 0.85, sz: 0.4, glow: 0.3 });
      addRock(mesh, rnd, { x: 0.05, y: 2.2, z: zB - 0.12, r: 0.6, sy: 0.7, sz: 0.4, glow: 0.25 });
    }
  }
  // timber sets inside the tunnel (tilted / broken when collapsed)
  for (const z of [-0.35, -1.35]) {
    const tilt = collapsed ? (z < -1 ? 16 : -11) : 0;
    for (const sx of [-1, 1]) addBox(mesh, { center: [sx * 1.18, 1.42, z], size: [0.2, 2.85, 0.2], bevel: 0.024, color: vary(P.timberPost, rnd, 0.07), edgeColor: scalec(P.timberPost, 1.2), basis: eulerBasis([0, 0, tilt * sx]) });
    addBox(mesh, { center: [0, collapsed ? 2.5 : 2.82, z], size: [2.75, 0.22, 0.22], bevel: 0.026, color: vary(P.timberDark, rnd, 0.07), basis: eulerBasis([0, 0, tilt]) });
  }
  if (!crystals) return;
  // glowing crystal veins inside the tunnel (aether blue + violet)
  addCrystalCluster(mesh, rnd, { x: -1.16, y: 0.85, z: -0.75, dir: [0.85, 0.3, 0.25], count: isLod1() ? 2 : 4, len: 0.62, r: 0.11, colors: P.aether, spread: 0.5 });
  addCrystalCluster(mesh, rnd, { x: 1.12, y: 1.55, z: -0.25, dir: [-0.8, 0.35, -0.1], count: isLod1() ? 2 : 3, len: 0.5, r: 0.095, colors: P.aetherViolet, spread: 0.5 });
  addCrystalCluster(mesh, rnd, { x: 0.45, y: 0.1, z: -1.65, dir: [-0.15, 1, 0.12], count: isLod1() ? 2 : 5, len: 1.0, r: 0.16, colors: P.aether, spread: 0.42 });
  addCrystalCluster(mesh, rnd, { x: -0.72, y: 0.08, z: -1.15, dir: [0.2, 1, -0.1], count: isLod1() ? 1 : 3, len: 0.5, r: 0.09, colors: P.aetherViolet, spread: 0.5 });
  addCrystalCluster(mesh, rnd, { x: 1.05, y: 0.1, z: -1.6, dir: [-0.3, 1, 0.15], count: 2, len: 0.42, r: 0.08, colors: P.aether, spread: 0.5 });
  // glow near the mouth so the opening reads crystal-lit from outside, plus a vein on the back face
  addCrystalCluster(mesh, rnd, { x: -1.05, y: 0.5, z: 0.7, dir: [0.5, 0.6, 0.6], count: isLod1() ? 1 : 3, len: 0.4, r: 0.08, colors: P.aether, spread: 0.6 });
  addCrystalCluster(mesh, rnd, { x: 0.5, y: 1.1, z: -2.05, dir: [-0.2, 0.4, 0.9], count: isLod1() ? 1 : 3, len: 0.5, r: 0.09, colors: P.aetherViolet, spread: 0.6 });
}

/** Rock face around the mouth. `full` = intact/under-construction/damaged mound; destroyed: only low flanks + rubble. */
function buildRockFace(mesh, rnd, { full = true, collapsed = false, glow = 0.2 } = {}) {
  if (full) {
    const R = (x, y, z, r, o = {}) => addRock(mesh, rnd, { x, y, z, r, glow, ...o });
    // left flank pillar
    R(-2.55, 1.05, 0.35, 1.25, { sx: 0.95, sy: 1.1 }); R(-3.45, 1.45, -0.15, 1.35, { sy: 1.3 }); R(-2.35, 2.55, 0.25, 1.2, { sx: 0.9, sy: 1.05 });
    R(-3.65, 3.15, -0.45, 1.25); R(-3.85, 0.75, 0.55, 0.85, { sy: 1.0 });
    // right flank pillar
    R(2.6, 1.0, 0.4, 1.25, { sx: 0.95, sy: 1.05 }); R(3.5, 1.5, -0.1, 1.3, { sy: 1.3 }); R(2.45, 2.6, 0.3, 1.15, { sx: 0.92, sy: 1.05 });
    R(3.7, 3.2, -0.4, 1.25); R(3.95, 0.7, 0.6, 0.8, { sy: 0.95 });
    // arch / crown over the lintel
    R(-1.65, 4.2, 0.45, 1.05, { sy: 0.85, warm: 0.25 }); R(-0.45, 4.55, 0.55, 1.05, { sy: 0.8, warm: 0.3 }); R(0.8, 4.35, 0.5, 1.0, { sy: 0.85, warm: 0.25 }); R(1.95, 4.2, 0.4, 1.05, { sy: 0.9 });
    R(-2.6, 4.55, 0.0, 1.3, { sy: 0.95 }); R(2.7, 4.65, -0.05, 1.3, { sy: 0.95 });
    R(-0.9, 5.5, -0.15, 1.35, { sy: 0.8 }); R(1.0, 5.35, -0.3, 1.3, { sy: 0.8 }); R(-2.1, 5.75, -0.5, 1.25, { sy: 0.85 });
    // back fill around the tunnel (keeps the walkable void clear)
    R(-2.7, 2.4, -1.6, 1.3); R(2.75, 2.5, -1.55, 1.3); R(0, 5.2, -1.55, 1.6, { sy: 0.95 }); R(-1.6, 4.55, -1.6, 1.35, { sy: 0.9 });
    R(1.65, 4.6, -1.6, 1.35, { sy: 0.9 }); R(-3.4, 2.3, -1.7, 1.3); R(3.45, 2.35, -1.65, 1.3);
    // rear cover: hide the tunnel back plane from behind (front reach stays behind z -2.3)
    R(0, 1.45, -2.95, 1.3, { sy: 1.15, sz: 0.5 }); R(-1.2, 2.3, -2.9, 1.0, { sy: 0.85, sz: 0.5 }); R(1.25, 2.25, -2.9, 1.0, { sy: 0.85, sz: 0.5 }); R(0, 0.5, -2.85, 0.95, { sy: 0.75, sz: 0.55 });
    R(0, 0.98, -2.98, 1.2, { sy: 1.0, sz: 0.5 });
  } else {
    // destroyed: the mound has slumped; only low flanks behind the wing stubs remain
    const R = (x, y, z, r, o = {}) => addRock(mesh, rnd, { x, y, z, r, glow: 0.05, charred: 0.14, fractured: 1, ...o });
    R(-3.2, 1.0, -0.35, 1.4, { sy: 1.15 }); R(3.25, 0.95, -0.25, 1.4, { sy: 1.15 }); R(-3.7, 2.0, -0.9, 1.45, { sy: 1.0 });
    R(3.75, 1.95, -0.85, 1.45, { sy: 1.0 }); R(-2.55, 0.55, 0.35, 0.95); R(2.6, 0.52, 0.4, 0.95); R(-2.85, 1.35, -0.55, 1.25); R(2.9, 1.3, -0.5, 1.25);
    R(0, 1.55, -1.8, 1.5, { sy: 0.9 }); R(-1.9, 1.1, -1.5, 1.15); R(1.95, 1.15, -1.45, 1.15);
    // rear cover + cave-in fill: the collapsed tunnel reads as a rock mound from every side
    R(0, 1.3, -2.9, 1.2, { sy: 0.95, sz: 0.5 }); R(-1.2, 1.8, -2.85, 1.0, { sy: 0.85, sz: 0.5 }); R(1.2, 1.8, -2.85, 1.0, { sy: 0.85, sz: 0.5 }); R(0, 0.5, -2.8, 0.95, { sy: 0.75, sz: 0.55 });
    R(0, 0.98, -2.98, 1.2, { sy: 1.0, sz: 0.5 });
    if (collapsed) {
      R(-0.7, 0.95, 0.45, 1.05, { sy: 0.95 }); R(0.55, 0.8, 0.6, 1.0, { sy: 0.95 }); R(0.0, 1.75, 0.25, 1.05, { sy: 0.9 }); R(-1.15, 0.35, 0.85, 0.6); R(1.2, 0.32, 0.9, 0.55);
      R(-0.5, 0.9, -0.2, 1.0, { sy: 0.9 }); R(0.6, 0.8, -0.9, 0.95, { sy: 0.9 }); R(0, 1.5, -1.6, 1.05, { sy: 0.85 }); R(0, 0.9, -2.1, 0.95, { sy: 0.8, sz: 0.6 });
    }
  }
}

/** Timber portal: two heavy posts on stone pads + lintel + knee braces + king post / cap beam + plank awning. */
function buildPortal(mesh, rnd, { lean = 0, lintelTilt = 0, lintelDrop = 0, posts = true, lintel = true, awning = 5, sign = true } = {}) {
  const { postX, postZ, postH } = LAYOUT;
  const pc = () => vary(P.timber, rnd, 0.07);
  for (const sx of [-1, 1]) {
    const c = vary(P.stone[1], rnd, 0.05);
    addBox(mesh, { center: [sx * postX, 0.17, postZ], size: [0.64, 0.34, 0.64], bevel: 0.045, color: c, edgeColor: P.stone[3] });
    if (!posts) continue;
    const tiltZ = sx < 0 ? lean : 0;
    addBox(mesh, { center: [sx * (postX + (tiltZ ? 0.06 : 0)), 0.34 + (postH - 0.34) / 2, postZ], size: [0.40, postH - 0.34, 0.40], bevel: 0.04, color: pc(), edgeColor: scalec(P.timber, 1.24), basis: eulerBasis([0, 0, tiltZ]) });
    // iron strap bands
    if (!isLod1()) for (const by of [1.1, 2.7]) addBox(mesh, { center: [sx * postX, by, postZ], size: [0.45, 0.09, 0.45], bevel: 0.02, color: P.iron, edgeColor: P.ironLight, basis: eulerBasis([0, 0, tiltZ]) });
  }
  if (!lintel) return;
  const yL = postH + 0.14 + lintelDrop;
  const from = [-2.08, yL + lintelTilt, postZ], to = [2.08, yL - lintelTilt, postZ];
  addBeam(mesh, { from, to, width: 0.44, height: 0.42, bevel: 0.045, color: vary(P.timberDark, rnd, 0.06), edgeColor: scalec(P.timber, 1.1), up: [0, 0, 1] });
  // iron corner straps on the lintel ends
  if (!isLod1()) for (const sx of [-1, 1]) addBox(mesh, { center: [sx * 1.9, yL - sx * lintelTilt, postZ], size: [0.14, 0.46, 0.46], bevel: 0.03, color: P.iron, edgeColor: P.ironLight });
  // knee braces + king post + cap beam + rafters
  if (lean < 3) {
    for (const sx of [-1, 1]) addBeam(mesh, { from: [sx * (postX - 0.05), postH - 0.55, postZ + 0.02], to: [sx * 0.95, yL - 0.12, postZ + 0.02], width: 0.17, height: 0.17, bevel: 0.025, color: pc(), up: [0, 0, 1] });
    addBox(mesh, { center: [0, yL + 0.62, postZ], size: [0.22, 0.82, 0.24], bevel: 0.03, color: vary(P.timber, rnd, 0.06) });
    addBeam(mesh, { from: [-1.35, yL + 1.0, postZ], to: [1.35, yL + 1.0, postZ], width: 0.24, height: 0.22, bevel: 0.03, color: vary(P.timberDark, rnd, 0.05) });
    for (const sx of [-1, 1]) addBeam(mesh, { from: [sx * 1.3, yL + 1.02, postZ], to: [sx * 2.25, yL + 0.16, postZ], width: 0.16, height: 0.18, bevel: 0.024, color: pc(), up: [0, 0, 1] });
  }
  // plank awning over the portal (tilted down toward +Z), on two purlins
  const awnA = 17 * DEG, awnY = yL + 0.42, awnZ = postZ + 0.35;
  for (let i = 0; i < awning; i += 1) {
    const lx = -1.98 + i * 0.62 + (i % 2 ? 0.03 : -0.02);
    const c = vary(i % 2 ? P.plankPale : P.timberLight, rnd, 0.07);
    addBox(mesh, { center: [lx, awnY - Math.sin(awnA) * 0.55 + (rnd() - 0.5) * 0.03, awnZ + Math.cos(awnA) * 0.55], size: [0.60, 0.075, 2.05], bevel: 0.018, color: c, edgeColor: scalec(c, 1.2), basis: eulerBasis([-17 + (rnd() - 0.5) * 3, (rnd() - 0.5) * 3, 0]) });
  }
  const zP = postZ + 0.4;
  for (const dz of [0.1, 1.15]) {
    const py = awnY - 0.1 - Math.tan(awnA) * (zP + dz - awnZ), pz = zP + dz;
    addBeam(mesh, { from: [-2.1, py, pz], to: [2.1, py, pz], width: 0.12, height: 0.15, bevel: 0.02, color: vary(P.timberDark, rnd, 0.06) });
  }
  // hanging crystal sign board above the lintel
  if (sign && !isLod1()) {
    addBox(mesh, { center: [0, yL + 0.86, postZ + 0.2], size: [1.0, 0.40, 0.07], bevel: 0.024, color: vary(P.timberLight, rnd, 0.05), edgeColor: scalec(P.timberLight, 1.2) });
    addCrystalCluster(mesh, rnd, { x: 0, y: yL + 0.86, z: postZ + 0.255, dir: [0, 0, 1], count: 3, len: 0.2, r: 0.05, colors: P.aether, spread: 0.7, sides: 4 });
  }
  // iron lantern hanging from the lintel's left end
  if (!isLod1()) {
    const lx = -1.25, ly = yL - 0.42, lz = postZ + 0.32;
    addBeam(mesh, { from: [lx, yL - 0.02, postZ + 0.1], to: [lx, ly + 0.12, lz], width: 0.04, height: 0.04, bevel: 0.008, color: P.iron });
    addBox(mesh, { center: [lx, ly, lz], size: [0.16, 0.24, 0.16], bevel: 0.02, color: P.aetherGlow, edgeColor: hex('#e8fbff') });
    addBox(mesh, { center: [lx, ly + 0.14, lz], size: [0.22, 0.05, 0.22], bevel: 0.016, color: P.iron });
    addBox(mesh, { center: [lx, ly - 0.14, lz], size: [0.2, 0.045, 0.2], bevel: 0.014, color: P.iron });
  }
}

/** MegaKit brick wing walls flanking the mouth (with plinth course + stone cap). `stub` = destroyed low stubs. */
function buildWings(mesh, rnd, tint, { stub = 0, leftBroken = false } = {}) {
  const { wingX, wingZ } = LAYOUT;
  const panels = [[-wingX, 'L'], [wingX, 'R']];
  const wt = (col, mat, c) => (mat === 'MI_UnevenBrick' ? mixc(tint(col, mat, c), P.brickDark, 0.32) : tint(col, mat, c));
  for (const [x, side] of panels) {
    if (stub) {
      K(mesh, 'Wall_UnevenBrick_Straight', { x, y: 0, z: wingZ }, wt, { filter: (c) => c[1] < stub * (0.75 + 0.5 * hash3(c[0] * 3.1, side === 'L' ? 1.3 : 7.7, c[2] * 2.7)) });
      // broken plinth bits under the stubs
      for (const dx of [-0.62, 0.1, 0.74]) addStone(mesh, rnd, { center: [x + dx, 0.15, wingZ + 0.02], size: [0.5 + rnd() * 0.24, 0.3, 0.58], rotY: (rnd() - 0.5) * 6, darken: 0.45, palette: P });
      continue;
    }
    if (side === 'L' && leftBroken) {
      K(mesh, 'Wall_UnevenBrick_Straight', { x, y: 0, z: wingZ }, wt, { filter: (c) => c[1] < 0.75 + 0.65 * hash3(c[0] * 3.7, 2.1, c[2] * 2.9) });
    } else {
      K(mesh, 'Wall_UnevenBrick_Straight', { x, y: 0, z: wingZ }, wt);
    }
    // stone plinth under the panel + cap course on top
    addBox(mesh, { center: [x, 0.15, wingZ], size: [2.14, 0.30, 0.56], bevel: 0.035, color: vary(P.stone[1], rnd, 0.06), edgeColor: P.stone[2] });
    if (!(side === 'L' && leftBroken)) addBox(mesh, { center: [x, 3.2, wingZ], size: [2.14, 0.16, 0.60], bevel: 0.035, color: mixc(vary(P.stone[2], rnd, 0.06), P.brick, 0.2), edgeColor: P.stone[3] });
    // iron ring / lantern bracket on the wing face, keeps the wall from reading flat
    if (!isLod1()) {
      addBox(mesh, { center: [x + (side === 'L' ? 0.55 : -0.55), 2.35, wingZ + 0.12], size: [0.34, 0.34, 0.1], bevel: 0.03, color: P.iron, edgeColor: P.ironLight });
      addBox(mesh, { center: [x + (side === 'L' ? 0.55 : -0.55), 2.35, wingZ + 0.18], size: [0.18, 0.18, 0.06], bevel: 0.02, color: P.ironLight });
    }
  }
}

/** Outer crystal growths on the rock flanks + mouth (intact/damaged; destroyed = spilled on ground). */
function addFlankCrystals(mesh, rnd, { amount = 3, spill = false } = {}) {
  if (spill) {
    for (const [x, z, n, col] of [[-1.55, 2.2, 4, P.aether], [-0.2, 2.65, 3, P.aetherViolet], [1.35, 2.1, 5, P.aether], [0.75, 1.85, 3, P.aetherViolet], [-1.05, 1.75, 3, P.aether]]) {
      addCrystalCluster(mesh, rnd, { x, y: 0.02, z, dir: [(rnd() - 0.5) * 0.5, 1, (rnd() - 0.5) * 0.5], count: isLod1() ? 2 : n, len: 0.36 + rnd() * 0.26, r: 0.075 + rnd() * 0.03, colors: col, spread: 0.85 });
    }
    return;
  }
  addCrystalCluster(mesh, rnd, { x: -2.0, y: 1.25, z: 1.12, dir: [-0.45, 0.55, 0.7], count: isLod1() ? 2 : amount, len: 0.62, r: 0.11, colors: P.aether, spread: 0.6 });
  addCrystalCluster(mesh, rnd, { x: 2.15, y: 2.25, z: 1.0, dir: [0.45, 0.5, 0.72], count: isLod1() ? 2 : Math.max(2, amount - 1), len: 0.55, r: 0.1, colors: P.aetherViolet, spread: 0.6 });
  addCrystalCluster(mesh, rnd, { x: -0.65, y: 4.2, z: 0.95, dir: [-0.1, 0.35, 0.93], count: isLod1() ? 1 : 3, len: 0.46, r: 0.085, colors: P.aether, spread: 0.7 });
  addCrystalCluster(mesh, rnd, { x: 1.2, y: 3.85, z: 0.98, dir: [0.15, 0.3, 0.94], count: isLod1() ? 1 : 2, len: 0.38, r: 0.075, colors: P.aetherViolet, spread: 0.7 });
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// STATE: INTACT
// ═════════════════════════════════════════════════════════════════════════════════════════════
function buildIntact() {
  const mesh = new ColourMesh(); const rnd = rng(5101);
  const tint = kitTint(P, { ao: [0.72, 1.1], matGrade: { MI_UnevenBrick: 0.88 } });
  buildRockFace(mesh, rnd, { full: true, glow: 0.22 });
  buildTunnel(mesh, rnd, { crystals: true });
  buildPortal(mesh, rnd, { awning: 5 });
  buildWings(mesh, rnd, tint);
  addFlankCrystals(mesh, rnd, { amount: 3 });
  // track out of the tunnel to +Z, loaded cart
  addRailTrack(mesh, rnd, { x: 0, z0: 0.9, z1: LAYOUT.trackEnd, palette: P });
  // short buffer stop at the end of the line (cross beam + 2 posts)
  addBox(mesh, { center: [0, 0.42, LAYOUT.trackEnd - 0.08], size: [1.02, 0.22, 0.2], bevel: 0.03, color: P.timberDark });
  for (const sx of [-1, 1]) addBox(mesh, { center: [sx * 0.42, 0.26, LAYOUT.trackEnd - 0.08], size: [0.13, 0.52, 0.13], bevel: 0.02, color: P.timber });
  addMineCart(mesh, rnd, { x: LAYOUT.cart[0], y: LAYOUT.cart[1], z: LAYOUT.cart[2], rotY: 0, load: 'crystal', palette: P });
  // site dressing: crates, barrels, lantern post, pickaxe leaning the left wing, tool bench
  K(mesh, 'Prop_Crate', { x: 3.05, y: 0, z: 2.05, rotY: 16 }, tint);
  K(mesh, 'Prop_Crate', { x: 3.72, y: 0, z: 2.45, rotY: -12 }, tint);
  addBarrel(mesh, rnd, -3.05, 2.15, { rot: 0.3, palette: P });
  addBarrel(mesh, rnd, -3.68, 2.35, { r: 0.26, h: 0.62, rot: 0.8, palette: P });
  // small ore heap beside the track (raw dark rock + 2 crystals)
  addRubblePile(mesh, rnd, { cx: -1.65, cz: 2.85, rx: 0.55, rz: 0.45, count: 7, yMax: 0.34, big: 0.24, small: 0.1, darken: 0.25, palette: P });
  addCrystalCluster(mesh, rnd, { x: -1.6, y: 0.2, z: 2.85, dir: [0.1, 1, 0.1], count: 3, len: 0.3, r: 0.065, colors: P.aether, spread: 0.7 });
  // timber stack (mine props) at the right flank
  for (let i = 0; i < 3; i += 1) for (let j = 0; j < 2 - (i > 1 ? 1 : 0); j += 1) addBeam(mesh, { from: [3.2 + j * 0.19, 0.09 + i * 0.14, 3.5], to: [4.4 + j * 0.19, 0.09 + i * 0.14, 3.3], width: 0.17, height: 0.12, bevel: 0.018, color: vary(i % 2 ? P.timberLight : P.plankPale, rnd, 0.07), up: [1, 0, 0] });
  return {
    mesh, height: 7.0,
    colliders: [
      { center: [-LAYOUT.wingX, 1.65, LAYOUT.wingZ], size: [2.14, 3.3, 0.75] },   // left brick wing
      { center: [LAYOUT.wingX, 1.65, LAYOUT.wingZ], size: [2.14, 3.3, 0.75] },    // right brick wing
      { center: [-2.9, 2.4, -0.75], size: [2.3, 4.8, 3.0] },                        // rock left mass
      { center: [2.9, 2.4, -0.75], size: [2.3, 4.8, 3.0] },                         // rock right mass
      { center: [0, 2.4, -2.45], size: [3.4, 4.8, 1.1] },                           // rock back wall (tunnel end)
      { center: [0, 0.8, LAYOUT.cart[2]], size: [1.15, 1.6, 1.45] },                // loaded mine cart
    ],
  };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// STATE: DAMAGED (left post leaning, lintel tilted, left wing breached, awning torn, cart nudged, more crystals exposed)
// ═════════════════════════════════════════════════════════════════════════════════════════════
function buildDamaged() {
  const mesh = new ColourMesh(); const rnd = rng(6202);
  const tint = kitTint(P, { ao: [0.72, 1.1], matGrade: { MI_UnevenBrick: 0.86 }, scorch: (col, mat, c) => scorchAt(P, [2.65, 2.2, 1.3], 1.9, 0.7)(col, mat, c) });
  buildRockFace(mesh, rnd, { full: true, glow: 0.18 });
  buildTunnel(mesh, rnd, { crystals: true });
  buildPortal(mesh, rnd, { lean: 7.5, lintelTilt: -2.2, lintelDrop: -0.12, awning: 3, sign: true });
  buildWings(mesh, rnd, tint, { leftBroken: true });
  addFlankCrystals(mesh, rnd, { amount: 4 });
  // track (slightly bent: skip one sleeper, lift rail near the cart) + tipped cart
  addRailTrack(mesh, rnd, { x: 0, z0: 0.9, z1: LAYOUT.trackEnd, palette: P, skip: (z) => Math.abs(z - 2.1) < 0.2 });
  addMineCart(mesh, rnd, { x: 0.18, y: LAYOUT.cart[1], z: 3.3, rotY: 8, tipped: 7, load: 'crystal', palette: P });
  // fallen awning planks + rock debris from the left wing
  for (const [x, z, ry, rx] of [[-2.3, 2.6, 22, 4], [-0.9, 2.15, -14, -3], [2.4, 2.9, 40, 12]]) addBox(mesh, { center: [x, 0.09, z], size: [0.46, 0.07, 1.75], bevel: 0.016, color: vary(P.plankPale, rnd, 0.08), basis: eulerBasis([rx, ry, 0]) });
  addRubblePile(mesh, rnd, { cx: -2.6, cz: 1.95, rx: 1.05, rz: 0.65, count: 10, yMax: 0.5, big: 0.36, small: 0.12, darken: 0.25, palette: P });
  addRock(mesh, rnd, { x: -2.15, y: 0.2, z: 1.85, r: 0.45, sy: 0.8 });
  addRock(mesh, rnd, { x: 1.95, y: 0.16, z: 2.0, r: 0.36, sy: 0.8 });
  // knocked crate + barrel on its side
  K(mesh, 'Prop_Crate', { x: 3.1, y: 0.12, z: 2.15, rotY: 28 }, tint);
  addBox(mesh, { center: [3.0, 0.2, 2.6], size: [0.7, 0.4, 0.8], bevel: 0.03, color: P.timber, basis: eulerBasis([0, 28, 22]) });
  addBarrel(mesh, rnd, -3.42, 2.55, { r: 0.28, h: 0.7, rot: 0.9, palette: P, charred: 0.2 });
  // extra exposed crystals bursting from the breached side
  addCrystalCluster(mesh, rnd, { x: -2.7, y: 0.85, z: 1.75, dir: [-0.2, 0.6, 0.75], count: isLod1() ? 2 : 4, len: 0.58, r: 0.11, colors: P.aetherViolet, spread: 0.65 });
  return {
    mesh, height: 7.0,
    colliders: [
      { center: [-LAYOUT.wingX, 1.0, LAYOUT.wingZ], size: [2.14, 2.0, 0.8] },     // left wing (breached, low stub)
      { center: [LAYOUT.wingX, 1.65, LAYOUT.wingZ], size: [2.14, 3.3, 0.75] },    // right wing intact
      { center: [-1.78, 1.6, LAYOUT.postZ + 0.05], size: [0.5, 3.2, 0.5] },      // leaning left post
      { center: [-2.9, 2.4, -0.75], size: [2.3, 4.8, 3.0] },                       // rock left mass
      { center: [2.9, 2.4, -0.75], size: [2.3, 4.8, 3.0] },                        // rock right mass
      { center: [0, 2.4, -2.45], size: [3.4, 4.8, 1.1] },                          // rock back wall
      { center: [0.18, 0.8, 3.3], size: [1.2, 1.6, 1.5] },                         // tipped cart
    ],
  };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// STATE: DESTROYED (portal collapsed, lintel across the mouth, cave-in blocks tunnel, spilled crystals, bent track, smashed cart)
// ═════════════════════════════════════════════════════════════════════════════════════════════
function buildDestroyed() {
  const mesh = new ColourMesh(); const rnd = rng(7303);
  const tint = kitTint(P, { ao: [0.78, 1.0], matGrade: { MI_UnevenBrick: 0.84 }, scorch: charTint(P, 0.5) });
  buildRockFace(mesh, rnd, { full: false, collapsed: true });
  buildTunnel(mesh, rnd, { crystals: true, backOpen: true, collapsed: true });
  // wing stubs
  buildWings(mesh, rnd, tint, { stub: 0.85 });
  // snaps: left post still standing but broken low & leaning; right post toppled forward on the ground
  addBox(mesh, { center: [-LAYOUT.postX - 0.12, 0.72, LAYOUT.postZ + 0.25], size: [0.4, 1.1, 0.4], bevel: 0.04, color: mixc(P.timber, P.char, 0.25), basis: eulerBasis([14, 0, -16]) });
  addSpike(mesh, { at: [-LAYOUT.postX - 0.25, 1.22, LAYOUT.postZ + 0.42], dir: [-0.25, 1, 0.3], len: 0.42, r: 0.15, sides: 6, color: P.charMid });
  addBox(mesh, { center: [2.15, 0.19, 2.05], size: [0.4, 0.38, 3.3], bevel: 0.04, color: mixc(P.timberDark, P.char, 0.2), basis: eulerBasis([0, 18, 0]) });
  // fallen lintel across the mouth
  addBeam(mesh, { from: [-2.15, 0.72, 1.95], to: [1.95, 1.35, 1.6], width: 0.42, height: 0.4, bevel: 0.045, color: mixc(P.timber, P.char, 0.3), up: [0, 0, 1] });
  addBeam(mesh, { from: [0.35, 1.3, 1.72], to: [1.1, 2.45, 1.25], width: 0.17, height: 0.17, bevel: 0.024, color: mixc(P.timberDark, P.char, 0.25) });
  addBeam(mesh, { from: [-1.1, 0.5, 2.4], to: [0.3, 0.62, 3.0], width: 0.17, height: 0.17, bevel: 0.024, color: mixc(P.timber, P.char, 0.25) });
  // smashed awning planks + sign board on the ground
  for (const [x, z, ry, rx] of [[-2.4, 2.75, 30, 6], [-1.2, 2.3, -18, -4], [0.9, 2.75, 52, 9], [2.6, 3.1, -40, 4], [1.6, 1.3, 12, 20]]) addBox(mesh, { center: [x, 0.1, z], size: [0.5, 0.075, 1.85], bevel: 0.018, color: mixc(vary(P.plankPale, rnd, 0.1), P.char, 0.35), basis: eulerBasis([rx, ry, 0]) });
  addBox(mesh, { center: [-0.75, 0.09, 2.55], size: [1.0, 0.07, 0.4], bevel: 0.02, color: mixc(P.timberLight, P.char, 0.3), basis: eulerBasis([0, 34, 0]) });
  // bent / broken track out front (first two metres buried under the cave-in)
  addRailTrack(mesh, rnd, { x: 0.05, z0: 2.3, z1: 4.2, palette: P, broken: true, skip: (z) => z < 2.9 });
  addRailTrack(mesh, rnd, { x: 0.35, z0: 4.2, z1: LAYOUT.trackEnd + 0.2, palette: P, liftZ: [4.2, 5.0], lift: 0.22, broken: true });
  // twisted rail + sleepers thrown aside
  addBeam(mesh, { from: [-0.1, 0.22, 4.25], to: [-0.75, 1.05, 5.3], width: 0.075, height: 0.07, bevel: 0.014, color: P.ironLight, up: [0, 1, 0] });
  for (const [x, z, ry, rz] of [[1.15, 3.5, 35, 12], [-1.3, 4.45, -28, -18], [1.7, 4.9, 64, 8]]) addBox(mesh, { center: [x, 0.08, z], size: [1.04, 0.08, 0.17], bevel: 0.018, color: mixc(P.timber, P.char, 0.3), basis: eulerBasis([0, ry, rz]) });
  // smashed cart on its side (right of the track), raw ore spilled, crystals scattered
  addMineCart(mesh, rnd, { x: 1.25, y: 0.34, z: 3.85, rotY: 34, tipped: 76, load: 'ore', palette: P });
  addRubblePile(mesh, rnd, { cx: 1.1, cz: 3.35, rx: 0.65, rz: 0.6, count: 9, yMax: 0.32, big: 0.24, small: 0.1, darken: 0.1, palette: P });
  addFlankCrystals(mesh, rnd, { spill: true });
  // glowing crystal veins along the cave-in / fracture lines (bright tip contrast on the dark rock; vcol only)
  for (const [x, y, z, n, col, dir] of [
    [-0.85, 1.05, 1.12, 3, P.aether, [0.1, 0.45, 0.9]],
    [0.62, 1.15, 1.16, 3, P.aetherViolet, [-0.2, 0.4, 0.9]],
    [0.05, 2.02, 1.0, 2, P.aether, [0.05, 0.3, 0.95]],
    [-1.28, 0.56, 1.06, 2, P.aether, [-0.35, 0.5, 0.8]],
    [1.16, 0.56, 1.06, 2, P.aetherViolet, [0.35, 0.5, 0.8]],
    [-1.92, 0.78, 0.76, 2, P.aether, [-0.15, 0.55, 0.82]],
    [1.95, 0.8, 0.7, 2, P.aetherViolet, [0.15, 0.55, 0.82]],
    [-0.35, 1.55, 1.05, 2, P.aether, [0.1, 0.45, 0.88]],
    [0.35, 0.72, 1.28, 2, P.aetherViolet, [-0.1, 0.5, 0.86]],
  ]) addCrystalCluster(mesh, rnd, { x, y, z, dir, count: isLod1() ? 1 : n, len: 0.36 + (y > 1.4 ? 0.12 : 0), r: 0.072, colors: col, spread: 0.78 });
  // rubble fields: cave-in at the mouth, spill in front, wing debris
  addRubblePile(mesh, rnd, { cx: 0.0, cz: 1.75, rx: 1.95, rz: 1.0, count: 22, yMax: 0.95, big: 0.62, small: 0.18, darken: 0.36, palette: P });
  addRubblePile(mesh, rnd, { cx: -2.55, cz: 2.15, rx: 0.95, rz: 0.75, count: 13, yMax: 0.55, big: 0.36, small: 0.12, darken: 0.34, palette: P });
  addRubblePile(mesh, rnd, { cx: 2.75, cz: 2.2, rx: 0.9, rz: 0.8, count: 12, yMax: 0.5, big: 0.34, small: 0.12, darken: 0.34, palette: P });
  addRubblePile(mesh, rnd, { cx: 0.2, cz: 4.7, rx: 1.1, rz: 0.7, count: 9, yMax: 0.3, big: 0.26, small: 0.1, darken: 0.3, palette: P });
  return {
    mesh, height: 5.4,
    colliders: [
      { center: [0, 0.9, 1.15], size: [3.5, 1.8, 2.1] },          // cave-in + fallen lintel block the mouth
      { center: [-2.9, 1.5, -0.65], size: [2.3, 3.0, 3.1] },      // left rock/flank
      { center: [2.9, 1.5, -0.65], size: [2.3, 3.0, 3.1] },       // right rock/flank
      { center: [0, 1.6, -2.45], size: [3.4, 3.2, 1.3] },         // back rock mass
      { center: [1.3, 0.55, 3.9], size: [1.6, 1.1, 2.0] },        // smashed cart wreck
    ],
  };
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// STATE: UNDER CONSTRUCTION (portal frame + king post, wings half built, rock face sparse, track half laid, no cart, scaffold)
// ═════════════════════════════════════════════════════════════════════════════════════════════
function buildUnderConstruction() {
  const mesh = new ColourMesh(); const rnd = rng(8404);
  const tint = kitTint(P, { ao: [0.82, 1.0], matGrade: { MI_UnevenBrick: 1.04 } });
  const fresh = (col, mat, c) => scalec(col, (0.9 + 0.1 * smooth(0, 0.8, c[1])) * (1.03 + 0.05 * hash3(c[0], c[1], c[2])));
  // tunnel already cut into the rock; mound only partly dressed with boulders
  buildTunnel(mesh, rnd, { crystals: true, backOpen: false });
  // sparse rock: flank pillars + some crown boulders (the rest is still bare rock face = implied)
  const R = (x, y, z, r, o = {}) => addRock(mesh, rnd, { x, y, z, r, glow: 0.15, ...o });
  R(-2.6, 1.05, 0.35, 1.25, { sx: 0.95, sy: 1.1 }); R(-3.45, 1.45, -0.15, 1.35, { sy: 1.3 }); R(-2.4, 2.6, 0.25, 1.15, { sx: 0.9 }); R(-3.7, 3.0, -0.45, 1.25);
  R(2.62, 1.0, 0.4, 1.25, { sx: 0.95, sy: 1.05 }); R(3.5, 1.5, -0.1, 1.3, { sy: 1.3 }); R(2.45, 2.62, 0.3, 1.1, { sx: 0.92 }); R(3.7, 3.2, -0.4, 1.2);
  R(-1.65, 4.2, 0.45, 1.05, { sy: 0.85 }); R(0.5, 4.5, 0.5, 1.05, { sy: 0.8 }); R(2.0, 4.25, 0.4, 1.05, { sy: 0.9 });
  // rock back fill (mass behind the tunnel, few boulders so the hill reads)
  R(-2.8, 2.5, -1.6, 1.4); R(2.85, 2.6, -1.55, 1.4); R(0, 5.0, -1.6, 1.75, { sy: 0.95 }); R(-1.7, 4.4, -1.7, 1.45); R(1.75, 4.45, -1.65, 1.45); R(-3.55, 2.4, -1.75, 1.4); R(3.6, 2.45, -1.7, 1.4);
  R(0, 1.45, -2.95, 1.3, { sy: 1.15, sz: 0.5 }); R(-1.2, 2.3, -2.9, 1.0, { sy: 0.85, sz: 0.5 }); R(1.25, 2.25, -2.9, 1.0, { sy: 0.85, sz: 0.5 }); R(0, 0.5, -2.85, 0.95, { sy: 0.75, sz: 0.55 });
  // portal: posts + pads + lintel + king-post truss, no awning yet, no sign
  buildPortal(mesh, rnd, { awning: 0, sign: false });
  // wings: left fully built (fresh brick), right = stone plinth + stud framing only
  K(mesh, 'Wall_UnevenBrick_Straight', { x: -LAYOUT.wingX, y: 0, z: LAYOUT.wingZ }, fresh);
  addBox(mesh, { center: [-LAYOUT.wingX, 0.15, LAYOUT.wingZ], size: [2.14, 0.30, 0.56], bevel: 0.035, color: vary(P.stone[2], rnd, 0.06), edgeColor: P.stone[3] });
  addBox(mesh, { center: [-LAYOUT.wingX, 3.2, LAYOUT.wingZ], size: [2.14, 0.16, 0.60], bevel: 0.035, color: mixc(vary(P.stone[1], rnd, 0.06), P.brick, 0.2), edgeColor: P.stone[3] });
  // right wing: plinth + framing studs + top plate + diagonal brace
  const wx = LAYOUT.wingX, wz = LAYOUT.wingZ, sc = () => vary(P.timberLight, rnd, 0.06);
  addBox(mesh, { center: [wx, 0.15, wz], size: [2.14, 0.30, 0.56], bevel: 0.035, color: vary(P.stone[1], rnd, 0.06), edgeColor: P.stone[2] });
  for (const dx of [-0.95, -0.3, 0.3, 0.95]) addBox(mesh, { center: [wx + dx, 1.72, wz], size: [0.15, 2.9, 0.15], bevel: 0.02, color: sc() });
  addBox(mesh, { center: [wx, 3.15, wz], size: [2.1, 0.17, 0.17], bevel: 0.02, color: sc() });
  addBeam(mesh, { from: [wx - 0.9, 0.35, wz + 0.03], to: [wx + 0.25, 3.0, wz + 0.03], width: 0.11, height: 0.11, bevel: 0.018, color: sc(), up: [0, 0, 1] });
  // scaffold in front of the right flank (2 bays, 2 lifts) + ladder on the left
  const sZ = 2.25;
  for (const x of [1.9, 2.85, 3.8]) addBox(mesh, { center: [x, 2.1, sZ], size: [0.09, 4.2, 0.09], bevel: 0.014, color: vary(P.plankPale, rnd, 0.07) });
  for (const y of [1.45, 2.85, 4.1]) for (const dz of [-0.055, 0.055]) addBeam(mesh, { from: [1.82, y, sZ + dz], to: [3.88, y, sZ + dz], width: 0.055, height: 0.09, bevel: 0.012, color: vary(P.plankPale, rnd, 0.06) });
  for (let i = 0; i < 3; i += 1) addBox(mesh, { center: [2.1 + i * 0.42, 2.94, sZ], size: [0.4, 0.05, 0.62], bevel: 0.012, color: vary(i % 2 ? P.plankPale : P.timberLight, rnd, 0.07) });
  addBeam(mesh, { from: [1.9, 0.25, sZ], to: [2.85, 1.45, sZ], width: 0.055, height: 0.09, bevel: 0.012, color: vary(P.plankPale, rnd, 0.06), up: [0, 0, 1] });
  { const lx0 = -3.6, lx1 = -2.95, lz0 = 2.15, lz1 = 1.45, ya = 0.02, yb = 3.3;
    for (const off of [-0.22, 0.22]) addBeam(mesh, { from: [lx0 + off, ya, lz0], to: [lx1 + off, yb, lz1], width: 0.055, height: 0.075, bevel: 0.01, color: vary(P.timber, rnd, 0.06) });
    for (let r = 1; r <= 8; r += 1) { const t = r / 9; addBeam(mesh, { from: [lx0 + (lx1 - lx0) * t - 0.22, ya + (yb - ya) * t, lz0 + (lz1 - lz0) * t], to: [lx0 + (lx1 - lx0) * t + 0.22, ya + (yb - ya) * t, lz0 + (lz1 - lz0) * t], width: 0.04, height: 0.045, bevel: 0.008, color: vary(P.timber, rnd, 0.06), up: [0, 0, 1] }); } }
  // track partly laid: sleepers to the end, rails only from z 3.4 outward; rail stack + crates + trestle at the side
  addRailTrack(mesh, rnd, { x: 0, z0: 0.9, z1: 3.5, palette: P, sleepersOnly: true });
  addRailTrack(mesh, rnd, { x: 0, z0: 3.5, z1: LAYOUT.trackEnd, palette: P });
  for (let i = 0; i < 4; i += 1) addBeam(mesh, { from: [2.0 + (i % 2) * 0.09, 0.045 + Math.floor(i / 2) * 0.075, 1.9], to: [2.0 + (i % 2) * 0.09, 0.045 + Math.floor(i / 2) * 0.075, 4.3 + (rnd() - 0.5) * 0.2], width: 0.07, height: 0.065, bevel: 0.012, color: i % 2 ? P.ironLight : P.ironRust, up: [0, 1, 0] });
  K(mesh, 'Prop_Crate', { x: -3.25, y: 0, z: 2.75, rotY: 12 }, fresh);
  addBarrel(mesh, rnd, 3.35, 2.8, { r: 0.3, h: 0.5, rot: 0.3, palette: P });
  addLathe(mesh, { x: 3.35, y: 0.5, z: 2.8, sides: 12, profile: [[0.26, 0], [0.27, 0.03]], colFn: () => hex('#9a9488'), capTop: true, capBottom: false });
  addBox(mesh, { center: [-1.15, 0.68, 2.55], size: [1.4, 0.07, 0.3], bevel: 0.018, color: vary(P.plankPale, rnd, 0.06), basis: eulerBasis([0, 14, 0]) });
  addBeam(mesh, { from: [-1.75, 0.02, 2.5], to: [-1.57, 0.68, 2.55], width: 0.06, height: 0.08, bevel: 0.012, color: P.timber, up: [0, 0, 1] });
  addBeam(mesh, { from: [-0.55, 0.02, 2.5], to: [-0.73, 0.68, 2.55], width: 0.06, height: 0.08, bevel: 0.012, color: P.timber, up: [0, 0, 1] });
  // timber pile
  for (let i = 0; i < 4; i += 1) for (let j = 0; j < 2 - (i > 1 ? 1 : 0); j += 1) addBeam(mesh, { from: [-4.15 + j * 0.2, 0.09 + i * 0.13, -0.5], to: [-2.2 + j * 0.2, 0.09 + i * 0.13, -0.25], width: 0.17, height: 0.115, bevel: 0.018, color: vary(i % 2 ? P.timberLight : P.plankPale, rnd, 0.07), up: [1, 0, 0] });
  return {
    mesh, height: 6.4,
    colliders: [
      { center: [-LAYOUT.wingX, 1.65, LAYOUT.wingZ], size: [2.14, 3.3, 0.75] },   // left brick wing (built)
      { center: [LAYOUT.wingX, 1.65, LAYOUT.wingZ], size: [2.1, 3.3, 0.5] },      // right wing framing
      { center: [-2.9, 2.4, -0.75], size: [2.3, 4.8, 3.0] },                        // rock left mass
      { center: [2.9, 2.4, -0.75], size: [2.3, 4.8, 3.0] },                         // rock right mass
      { center: [0, 2.4, -2.45], size: [3.4, 4.8, 1.1] },                           // rock back wall
      { center: [2.85, 1.2, 2.25], size: [2.2, 2.4, 0.9] },                         // right scaffold
    ],
  };
}

// ── emit ─────────────────────────────────────────────────────────────────────────────────────
await emitAsset({
  assetId: ASSET_ID, stateOrder: ['under_construction', 'intact', 'damaged', 'destroyed'], lodDist: 45.0, roughness: 0.80, budget: 15000,
  builders: { under_construction: buildUnderConstruction, intact: buildIntact, damaged: buildDamaged, destroyed: buildDestroyed },
  meta: {
    name: 'Aether Mine', door_direction: '+Z',
    footprint: { width: 10.4, depth: 9.7, wall_w: 6.0, wall_d: 4.0, note: 'wall rectangle 6.0 x 4.0 m (halfW 3, halfD 2) = rock face + tunnel depth; visible bounds span x about -4.6..+4.6 (rock mound + wings), z about -3.1..+5.75 (tunnel back to rail buffer stop), height about 7 m (intact).' },
    door_clearance: { x_min: -1.18, x_max: 1.18, z: 1.3, height: 2.8, note: 'walkable mine mouth between the portal posts (x = ±1.62) leading into the tunnel (x ±1.28, 2.9 m high, to z = -2.3); track runs out to +Z 5.6' },
    region_tag: 'aether_mine_quarry', role: 'aether crystal mine entrance', states_swap_in_place: true,
    identity: { mouth: { x_half: 1.28, height: 2.9, z: 1.15, tunnel_back_z: -2.3 }, portal_posts_x: 1.62, portal_lintel_y: 3.82, rock_top_m: 6.9, rails: { gauge: 0.62, z_start: 0.9, z_end: 5.6 }, cart_intact_xyz: LAYOUT.cart, wings: { x: 2.65, z: 1.25 }, crystal_palette: ['#3f7fe0', '#8fe0ff', '#8452d8', '#cdabff'] },
    source_packs: ['Medieval Village MegaKit (Quaternius, CC0): Wall_UnevenBrick_*, Prop_Crate', 'custom procedurally-authored rock, portal, tunnel, rails, cart, crystals'],
  },
});
