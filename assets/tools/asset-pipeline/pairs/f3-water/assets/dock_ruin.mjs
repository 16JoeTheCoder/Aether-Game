// dock_ruin.mjs — broken rotten timber pier: 8 leaning posts + 2 snapped stubs, sagging stringers,
// missing / splintered / hanging planks, cross braces, rope coils, iron rings + bollards, and a crooked
// lantern post whose faceted glass lamp glows via bright vertex colour (no second material).
// Waterline y = 0; shore end at -Z, collapsed sea end at +Z; walkable deck top at y = 1.38.
import {
  ColourMesh, LOD, hex, mixc, scalec, clamp01, smooth, vary, linearPalette, mossBlob,
  addBox, addBeam, addBlob, addSpike, addTube, addLathe, addRing, addLoop, addPost,
  addPatina, barnacleCluster, rng, hash3, DEG, eulerBasis, vadd, vsub, vmul, vnorm, vlerp, rotYbasis,
} from '../lib_water.mjs';

export const PAL = {
  wood: ['#6f5638', '#5c452c', '#7d6242', '#4d3823', '#664e33', '#80664a'],
  woodDark: '#33261b', woodWet: '#3f2f22', woodEnd: '#b39266', weather: '#7d766a', mossTint: '#5a7a40',
  post: ['#4f3c2b', '#433222', '#594531', '#392b1e'], postTop: '#86725a',
  beam: ['#463524', '#3a2c1d', '#4f3d2a'], rope: ['#c2a870', '#9f8656', '#d6bf8e', '#836d46'],
  iron: ['#33343b', '#50515a', '#28292f', '#6a4c3a'], rust: '#75472e',
  moss: '#5e853a', mossDark: '#3f5a2a', algae: ['#3f6b45', '#5a8a4a', '#2f5747', '#74a052', '#27473e'],
  glass: ['#ffd76a', '#ffb43c', '#fff0b8', '#ffdc7a', '#ffc44e', '#ffcf60'], glowFrame: '#262426',
  barnacle: ['#d6d1bc', '#bdb8a2', '#e2ddc8', '#a8a38e'],
};
const P = linearPalette(PAL);
delete P.glass; P.glass = PAL.glass.map((h) => hex(h)); delete P.algae; P.algae = PAL.algae.map((h) => hex(h));

const DECK_Y = 1.38; // walkable plank top

function nail(mesh, x, y, z, s = 0.05, col = P.iron[0]) {
  // top-facing flat quad only (2 tris) — a raised dark square reads as a nail head
  mesh.quad([x - s, y, z + s], [x + s, y, z + s], [x + s, y, z - s], [x - s, y, z - s], col);
}

/** One deck plank (bevelled, varied tone, grain strips, wear, nails, optional splintered end). */
function plank(mesh, rnd, { x = 0, y = DECK_Y - 0.036, z, len = 2.7, w = 0.3, yaw = 0, pitch = 0, roll = 0, tone = 0, mossy = 0, brokenEnd = null }) {
  const base = vary(mixc(P.wood[(tone + 2) % 6], P.weather, 0.25 + 0.2 * hash3(tone, z, 3)), rnd, 0.08);
  const Bm = eulerBasis([pitch, yaw, roll]);
  addBox(mesh, {
    center: [x, y, z], size: [len, 0.075, w], bevel: 0.022, basis: Bm,
    color: (f) => {
      if (f.axis === 1 && f.s === 1) return mixc(vary(base, rnd, 0.07), P.mossTint, mossy * (0.35 + 0.3 * hash3(tone, 2, z)));
      if (f.axis === 0 && Math.abs(f.s) === 1) return P.woodEnd;
      if (f.axis === 2 && Math.abs(f.s) === 1) return mixc(base, P.woodDark, 0.35 + 0.2 * mossy);
      return scalec(base, 0.7);
    },
  });
  if (LOD.simple) return;
  // single long grain strip (dark groove) along the plank
  addBox(mesh, { center: [x, y + 0.04, z + (hash3(tone, 2, z) - 0.5) * 0.06], size: [len * (0.6 + 0.3 * hash3(tone, 5, z)), 0.014, 0.035], bevel: 0, basis: Bm, color: scalec(mixc(base, P.woodDark, 0.45), 0.9) });
  // moss / rot smear on the top near a random end
  if (mossy > 0.4) addBox(mesh, { center: [x + len * 0.28 * (hash3(tone, 5, z) > 0.5 ? 1 : -1), y + 0.041, z + (hash3(tone, 7, z) - 0.5) * w * 0.5], size: [len * 0.22, 0.012, w * 0.62], bevel: 0, basis: Bm, color: mixc(P.mossTint, P.mossDark, hash3(tone, z, 9) * 0.6) });
  // iron nails over the stringer lines (flat dark squares)
  for (const nx of [-0.82, 0.82]) if (Math.abs(nx) < len / 2 - 0.05) for (const nz of [-0.07, 0.07]) {
    const p = vadd([x, y + 0.041, z], [nx, 0, nz]);
    nail(mesh, p[0], p[1], p[2], 0.03, hash3(nx, nz, z) > 0.5 ? P.iron[0] : P.rust);
  }
  // splintered broken end at -X (brokenEnd = 'neg') or +X ('pos')
  if (brokenEnd) {
    const sg = brokenEnd === 'pos' ? 1 : -1;
    for (let q = 0; q < 3; q += 1) {
      const p = vadd([x, y, z], [sg * (len / 2 - 0.02), 0, (q - 1) * w * 0.3]);
      addSpike(mesh, { at: p, dir: [sg, (rnd() - 0.5) * 0.2, (q - 1) * 0.12], len: 0.16 + 0.16 * rnd(), r: 0.035, sides: 4, color: P.woodEnd, cap: false });
    }
  }
}

export function buildDockRuin(lod) {
  const rnd = rng(7331);
  const vcol = new ColourMesh();

  // ── POSTS: 5 bents (pairs at x = ±1.05), leaning, two snapped stubs (starboard z 2.0 & 3.75)
  const postDefs = lod
    ? [
      [[-1.05, -2.4, -4.05], [-1.1, 1.98, -4.1]], [[1.05, -2.4, -4.05], [1.02, 1.92, -4.0]],
      [[-1.05, -2.4, -2.05], [-1.2, 2.04, -2.05]], [[1.05, -2.4, -2.05], [1.06, 1.95, -1.95]],
      [[-1.05, -2.4, 0.0], [-0.98, 1.98, 0.05]], [[1.05, -2.4, 0.0], [1.1, 2.02, -0.05]],
      [[-1.05, -2.4, 2.0], [-1.12, 1.94, 2.05]], [[1.05, -2.4, 2.0], [1.06, 0.86, 2.02]],
      [[-1.05, -2.4, 3.75], [-1.3, 2.0, 3.95]],
    ]
    : [
      [[-1.05, -2.4, -4.05], [-1.12, 2.0, -4.14]], [[1.05, -2.4, -4.05], [1.03, 1.9, -3.98]],
      [[-1.05, -2.4, -2.05], [-1.24, 2.08, -2.08]], [[1.05, -2.4, -2.05], [1.08, 1.96, -1.94]],
      [[-1.05, -2.4, 0.0], [-0.96, 1.98, 0.06]], [[1.05, -2.4, 0.0], [1.12, 2.04, -0.06]],
      [[-1.05, -2.4, 2.0], [-1.14, 1.92, 2.06]], [[1.05, -2.4, 2.0], [1.06, 0.86, 2.02]],
      [[-1.05, -2.4, 3.75], [-1.32, 2.02, 3.98]], [[1.05, -2.4, 3.75], [1.02, 0.34, 3.72]],
    ];
  const stubs = new Set([7, 9]);
  for (let i = 0; i < postDefs.length; i += 1) {
    const [a, b] = postDefs[i];
    const r0 = i % 2 === 0 ? 0.165 : 0.155;
    addPost(vcol, rnd, { a, b, r0, r1: stubs.has(i) ? 0.15 : 0.13, sides: lod ? 5 : 7, colors: P.post, jitter: 0.06, capStart: false, capEnd: true, capColor: stubs.has(i) ? P.woodEnd : P.postTop });
    if (stubs.has(i)) {
      // splintered snap: jagged shards fanning from the broken top
      for (let q = 0; q < (lod ? 2 : 5); q += 1) {
        const ang = q * 1.26 + i;
        addSpike(vcol, { at: [b[0] + Math.cos(ang) * 0.05, b[1] - 0.04, b[2] + Math.sin(ang) * 0.05], dir: [Math.cos(ang) * 0.45, 1, Math.sin(ang) * 0.45], len: 0.18 + 0.3 * hash3(q, i, 7), r: 0.055, sides: 4, color: vary(P.woodEnd, rnd, 0.1), cap: false });
      }
    }
    if (!lod) {
      // waterline collar of rope on the shore-most post + iron strap under the deck line
      if (i === 0) for (const ry of [1.55, 1.69]) {
        const p = vlerp(a, b, (ry - a[1]) / (b[1] - a[1]));
        addRing(vcol, { x: p[0], y: ry, z: p[2], R: 0.185, r: 0.042, sides: 7, tube: 4, color: vary(i === 0 ? P.rope[0] : P.rope[1], rnd, 0.08) });
      }
    }
  }

  // ── STRINGERS (2 sagging rails, both snapped before the broken sea end) + hanging broken beam chunk
  const strA = [[-0.82, 1.14, -4.35], [-0.82, 1.125, -2.0], [-0.82, 1.14, 0.4], [-0.82, 1.2, 2.72]];
  const strB = [[0.82, 1.14, -4.35], [0.82, 1.115, -2.0], [0.82, 1.13, 0.2], [0.82, 1.15, 1.48]];
  if (lod) {
    addBeam(vcol, { from: strA[0], to: strA[3], width: 0.18, height: 0.24, bevel: 0, color: P.beam[0] });
    addBeam(vcol, { from: strB[0], to: strB[3], width: 0.18, height: 0.24, bevel: 0, color: P.beam[1] });
  } else {
    for (const [pts, off] of [[strA, 0], [strB, 1]]) for (let k = 0; k + 1 < pts.length; k += 1) {
      addBeam(vcol, { from: pts[k], to: pts[k + 1], width: 0.18, height: 0.24, bevel: 0.03, color: vary(P.beam[(k + off) % 3], rnd, 0.07) });
    }
  }
  if (!lod) {
    // splintered snapped ends of both stringers
    for (const [p, sg] of [[strA[3], 1], [strB[3], 1]]) for (let q = 0; q < 3; q += 1) {
      addSpike(vcol, { at: [p[0], p[1] + 0.02, p[2] - 0.05], dir: [(q - 1) * 0.22, 0.08 * (q - 1), 1], len: 0.28 + 0.12 * q, r: 0.06, sides: 4, color: P.woodEnd, cap: false });
    }
    // broken stringer chunk dangling into the water off the starboard break
    addBeam(vcol, { from: [0.84, 1.12, 1.5], to: [0.98, 0.36, 2.34], width: 0.18, height: 0.22, bevel: 0.03, color: P.beam[2] });
    addBeam(vcol, { from: [0.98, 0.36, 2.34], to: [1.06, -0.28, 2.78], width: 0.16, height: 0.2, bevel: 0.025, color: mixc(P.beam[1], P.woodWet, 0.4) });
  }

  // ── CROSS JOISTS under the planks (dark, mostly in shadow)
  const joistZ = [];
  for (let j = 0; j < 12; j += 1) joistZ.push(-4.2 + j * 0.66 + 0.05);
  joistZ.push(3.32, 3.68);
  for (let j = 0; j < joistZ.length; j += 1) {
    if (lod && j % 3 !== 0 && j < 12) continue;
    const jz = joistZ[j];
    const broken = j >= 12;
    const y = broken ? 1.08 - (j - 12) * 0.24 : 1.18 + 0.02 * Math.sin(j * 1.3);
    addBeam(vcol, {
      from: [-1.32 + (broken ? 0.12 : 0), y, jz], to: [1.32 - (broken ? 0.35 : 0), y - (broken ? 0.2 : 0.015 * Math.sin(j * 0.9)), jz + (broken ? 0.16 : 0)], width: 0.13, height: 0.15, bevel: 0, color: vary(P.beam[(j + 1) % 3], rnd, 0.08),
    });
  }

  // ── DECK PLANKS: 21 slots (missing gaps, half/spilt planks, sagging yawed planks) + collapsed end planks
  const slots = 21;
  const missing = new Set(lod ? [2, 6, 11, 15, 19] : [2, 7, 10, 14, 17]);
  const halfPlank = { 5: 'neg', 12: 'pos', 16: 'neg' }; // port (-X) or starboard (+X) half survives
  for (let i = 0; i < slots; i += 1) {
    if (lod && i % 3 === 2) continue;
    if (missing.has(i)) continue;
    const z = -4.28 + i * 0.36;
    let x = (hash3(i, 2, 4) - 0.5) * 0.08, len = 2.7, yaw = (hash3(i, 3, 1) - 0.5) * 1.8, pitch = (hash3(i, 4, 6) - 0.5) * 1.6, roll = 0, y = DECK_Y - 0.036;
    const mossy = hash3(i, 7, 2) > 0.45 ? 1 : 0.2;
    if (halfPlank[i]) {
      const sg = halfPlank[i] === 'neg' ? -1 : 1;
      len = 1.25 + 0.3 * hash3(i, 5, 3); x = sg * (1.35 - len / 2 - 0.04 * hash3(i, 6, 1));
    } else if (i === 6) { pitch += 4; roll = 2.5; y -= 0.04; }
    else if (i === 11) { yaw += 6; x += 0.09; }
    else if (i === 15) { pitch -= 3.5; y -= 0.025; }
    else if (i === 18) { yaw -= 7; roll = -3; y -= 0.05; }
    else if (i === 13) { yaw += 3; x -= 0.1; }
    plank(vcol, rnd, { x, y, z, len, yaw, pitch, roll, tone: i, mossy, brokenEnd: halfPlank[i] ? (halfPlank[i] === 'neg' ? 'pos' : 'neg') : null });
  }
  // surviving low curb boards along the deck edges (worn, one tilted)
  if (!lod) {
    addBox(vcol, { center: [-1.3, DECK_Y + 0.07, -3.22], size: [0.11, 0.14, 2.05], bevel: 0.024, basis: eulerBasis([0, 1.4, 1.5]), color: (f) => (f.axis === 1 && f.s === 1 ? mixc(P.wood[2], P.weather, 0.35) : vary(P.wood[1], rnd, 0.08)) });
    addBox(vcol, { center: [1.3, DECK_Y + 0.07, -0.82], size: [0.11, 0.14, 1.65], bevel: 0.024, basis: eulerBasis([0, -1.2, -1]), color: (f) => (f.axis === 1 && f.s === 1 ? mixc(P.wood[4], P.weather, 0.3) : vary(P.wood[3], rnd, 0.08)) });
  }
  // collapsed sea end: one plank drooping down into the water, one floating loose beside it, a split stub
  if (!lod) {
    addBox(vcol, { center: [0.38, 0.8, 3.4], size: [2.1, 0.07, 0.28], bevel: 0.022, basis: eulerBasis([-56, 4, 3]), color: (f) => (f.axis === 1 && f.s === 1 ? mixc(P.wood[2], P.weather, 0.3) : vary(P.wood[1], rnd, 0.08)) });
    addBox(vcol, { center: [0.95, 0.035, 4.14], size: [1.75, 0.07, 0.27], bevel: 0.022, basis: eulerBasis([2.5, 24, -4]), color: (f) => (f.axis === 1 && f.s === 1 ? mixc(P.wood[4], P.weather, 0.3) : vary(P.wood[0], rnd, 0.08)) });
    addBox(vcol, { center: [-0.72, 1.24, 3.16], size: [1.1, 0.075, 0.28], bevel: 0.022, basis: eulerBasis([7, -8, -2]), color: (f) => (f.axis === 1 && f.s === 1 ? mixc(P.wood[3], P.weather, 0.3) : vary(P.wood[5], rnd, 0.08)) });
  } else {
    addBox(vcol, { center: [0.38, 0.8, 3.4], size: [2.1, 0.07, 0.28], bevel: 0, basis: eulerBasis([-56, 4, 3]), color: P.wood[1] });
  }

  // ── CROSS BRACES between bents (some snapped / dangling)
  const braces = lod
    ? [[-1.05, 0.5, -4.0, -1.1, 1.2, -2.05]]
    : [
      [-1.05, 0.35, -4.0, -1.16, 1.2, -2.1], [1.05, 0.35, -4.0, 1.06, 1.2, -1.98],
      [-1.05, 1.2, -4.08, -1.2, 0.4, -2.08], [1.05, 1.2, -3.98, 1.06, 0.4, -1.95],
      [-1.05, 0.35, -2.0, -0.98, 1.2, 0.02], [1.05, 0.4, -2.0, 1.1, 1.2, -0.04],
      [-1.05, 0.4, 0.0, -1.12, 1.2, 2.02],
    ];
  for (const [x0, y0, z0, x1, y1, z1] of braces) {
    addBeam(vcol, { from: [x0, y0, z0], to: [x1, y1, z1], width: 0.11, height: 0.13, bevel: 0.022, color: vary(P.beam[(Math.round(z0) + 6) % 3], rnd, 0.08) });
  }
  if (!lod) {
    // snapped brace dangling from the port bent at z = 2 into the water
    addBeam(vcol, { from: [-1.13, 1.24, 2.04], to: [-0.72, 0.62, 2.62], width: 0.1, height: 0.12, bevel: 0.022, color: P.beam[1] });
    addBeam(vcol, { from: [-0.72, 0.62, 2.62], to: [-0.5, -0.12, 2.98], width: 0.09, height: 0.11, bevel: 0.02, color: mixc(P.beam[2], P.woodWet, 0.35) });
  }

  // ── BOLLARDS, IRON RINGS & STRAPS, COILED ROPE, MOORING LINE
  if (!lod) {
    for (const bz of [0.9, -2.3]) {
      const bx = -0.86;
      addBox(vcol, { center: [bx, DECK_Y + 0.025, bz], size: [0.36, 0.05, 0.36], bevel: 0.018, color: P.iron[0] });
      addLathe(vcol, { x: bx, y: DECK_Y + 0.05, z: bz, profile: [[0.135, 0], [0.115, 0.06], [0.1, 0.3], [0.14, 0.36], [0.15, 0.42], [0.11, 0.46]], sides: 8, colFn: (t, u) => vary(mixc(P.post[(Math.round(u * 8) + 1) % 4], P.weather, 0.2 + 0.25 * t), rnd, 0.07) });
      addRing(vcol, { x: bx, y: DECK_Y + 0.2, z: bz, R: 0.115, r: 0.03, sides: 8, tube: 4, color: P.iron[1] });
    }
    // iron mooring rings hanging from starboard posts (vertical circles)
    for (const [px, py, pz] of [[1.11, 1.72, -0.06], [-0.98, 1.7, 2.06], [1.05, 1.66, -1.96]]) {
      const pts = Array.from({ length: 9 }, (_, k) => { const a = (k / 8) * Math.PI * 2; return [px + 0.11, py - 0.12 + Math.cos(a) * 0.12, pz + Math.sin(a) * 0.12]; });
      addLoop(vcol, { points: pts.slice(0, 8), r: 0.028, sides: 5, color: P.rust });
      addBox(vcol, { center: [px + 0.02, py + 0.02, pz], size: [0.05, 0.1, 0.09], bevel: 0, color: P.iron[0] });
    }
    // deck rope coil (3 stacked turns + tail) near the mid bent
    const cx = 0.42, cz = -0.55;
    addRing(vcol, { x: cx, y: DECK_Y + 0.06, z: cz, R: 0.27, r: 0.055, sides: 9, tube: 4, color: P.rope[0] });
    addRing(vcol, { x: cx + 0.02, y: DECK_Y + 0.145, z: cz - 0.02, R: 0.235, r: 0.052, sides: 9, tube: 4, color: P.rope[2] });
    addRing(vcol, { x: cx + 0.04, y: DECK_Y + 0.225, z: cz - 0.03, R: 0.2, r: 0.05, sides: 8, tube: 4, color: P.rope[1] });
    addTube(vcol, { points: [[cx + 0.24, DECK_Y + 0.05, cz + 0.16], [cx + 0.42, DECK_Y + 0.045, cz + 0.36], [cx + 0.36, DECK_Y + 0.04, cz + 0.62], [cx + 0.18, DECK_Y + 0.035, cz + 0.74]], radii: 0.045, sides: 5, color: P.rope[1], colorFn: (l) => vary(l % 2 ? P.rope[1] : P.rope[3], rnd, 0.08) });
    // mooring line from bollard A, over the broken deck edge and down into the water
    addTube(vcol, { points: [[-0.86, DECK_Y + 0.44, 0.9], [-0.74, DECK_Y + 0.2, 1.25], [-0.4, DECK_Y + 0.05, 1.95], [0.02, DECK_Y + 0.02, 2.6], [0.22, 1.14, 3.12], [0.3, 0.62, 3.5], [0.34, 0.05, 3.74], [0.38, -0.5, 3.88]], radii: 0.046, sides: 5, color: P.rope[0], colorFn: (l) => vary(l % 2 ? P.rope[0] : P.rope[2], rnd, 0.08) });
    // moss mounds + barnacle crust along the waterline posts & plank edges
    for (const [x, y, z, rx, ry, rz] of [[-1.25, DECK_Y - 0.02, -3.55, 0.26, 0.07, 0.3], [1.2, DECK_Y - 0.02, -1.3, 0.28, 0.07, 0.32], [0.95, DECK_Y - 0.03, 0.4, 0.3, 0.07, 0.26], [-1.2, DECK_Y - 0.03, -2.1, 0.24, 0.06, 0.28], [1.15, 1.05, 1.98, 0.2, 0.14, 0.24]]) {
      mossBlob(vcol, rnd, { x, y, z, rx, ry, rz, rotY: hash3(x, z, 1) * 180, light: P.moss, dark: P.mossDark });
    }
    for (const [x, y, z, n, sp, s] of [[-1.08, 0.12, -4.05, 6, 0.3, 0.062], [1.06, 0.14, -1.98, 6, 0.28, 0.06], [-0.99, 0.14, 0.05, 6, 0.28, 0.06], [1.08, 0.14, 0.0, 5, 0.26, 0.06], [-1.12, 0.12, 2.05, 6, 0.28, 0.06], [-1.26, 0.14, 3.9, 6, 0.28, 0.062]]) {
      barnacleCluster(vcol, rnd, { x, y, z, n, spread: sp, s, colors: P.barnacle });
    }
  } else {
    addBox(vcol, { center: [-0.86, DECK_Y + 0.1, 0.9], size: [0.3, 0.26, 0.3], bevel: 0, color: P.post[0] });
  }

  // ── CROOKED LANTERN POST (starboard, z ≈ 2.55): leaning pole, crooked top bend, bracket arm, glowing lamp
  const lpBase = [1.22, -2.3, 2.52], lpMid = [0.96, 2.86, 2.6], lpTop = [0.68, 3.5, 2.64];
  addPost(vcol, rnd, { a: lpBase, b: lpMid, r0: 0.15, r1: 0.12, sides: lod ? 5 : 7, colors: P.post, jitter: 0.05, capStart: false, capEnd: true, capColor: P.postTop });
  addPost(vcol, rnd, { a: lpMid, b: lpTop, r0: 0.12, r1: 0.09, sides: lod ? 5 : 6, colors: [P.post[2], P.post[1]], jitter: 0.04, capStart: false, capEnd: true, capColor: P.postTop });
  const armFrom = [0.96, 2.74, 2.6], armTo = [0.3, 2.66, 2.62];
  addBeam(vcol, { from: armFrom, to: armTo, width: 0.075, height: 0.085, bevel: lod ? 0 : 0.02, color: P.beam[0] });
  if (!lod) {
    addBeam(vcol, { from: [0.95, 1.95, 2.59], to: [0.56, 2.68, 2.61], width: 0.05, height: 0.055, bevel: 0.014, color: P.iron[0] });
    addBeam(vcol, { from: [0.56, 2.68, 2.61], to: [0.36, 2.44, 2.62], width: 0.045, height: 0.05, bevel: 0.012, color: P.iron[0] });
    for (const ry of [2.42, 2.78]) { const p = vlerp(lpBase, lpMid, (ry - lpBase[1]) / (lpMid[1] - lpBase[1])); addRing(vcol, { x: p[0], y: ry, z: p[2], R: 0.165, r: 0.035, sides: 7, tube: 4, color: P.iron[1] }); }
    // lantern hang point (hook ring + short link) under the arm end
    addRing(vcol, { x: 0.32, y: 2.62, z: 2.62, R: 0.055, r: 0.02, sides: 6, tube: 4, color: P.iron[0] });
    addBox(vcol, { center: [0.32, 2.54, 2.62], size: [0.03, 0.12, 0.03], bevel: 0, color: P.iron[0] });
  }
  // lamp: faceted bright amber glass globe + iron cap, collar, base and 4 cage bars (pure vcol glow look)
  const lx = 0.32, lz = 2.62, ly = 2.12;
  addLathe(vcol, {
    x: lx, z: lz, y: ly,
    profile: [[0.1, -0.2], [0.165, -0.13], [0.2, -0.02], [0.2, 0.08], [0.165, 0.18], [0.1, 0.24]], sides: 8,
    colFn: (t, u) => { const fi = Math.round(u * 8) % 8; const c = P.glass[(fi + Math.floor(t * 6)) % P.glass.length]; return t < 0.14 || t > 0.86 ? mixc(c, P.glass[1], 0.5) : scalec(c, 0.86 + 0.22 * (fi % 2)); },
    capTop: false, capBottom: true,
  });
  addLathe(vcol, { x: lx, z: lz, y: ly, profile: [[0.165, 0.24], [0.21, 0.26], [0.075, 0.34], [0.035, 0.41]], sides: 8, colFn: (t) => vary(P.glowFrame, rnd, 0.1), capTop: true, capBottom: false });
  addLathe(vcol, { x: lx, z: lz, y: ly, profile: [[0.105, -0.29], [0.185, -0.24], [0.2, -0.195]], sides: 8, colFn: (t) => vary(P.glowFrame, rnd, 0.1), capTop: false, capBottom: true });
  if (!lod) for (let q = 0; q < 4; q += 1) {
    const a = (q / 4) * Math.PI * 2 + Math.PI / 4;
    addBox(vcol, { center: [lx + Math.cos(a) * 0.21, ly + 0.015, lz + Math.sin(a) * 0.21], size: [0.03, 0.42, 0.03], bevel: 0, color: P.glowFrame });
  }
  if (!lod) addRing(vcol, { x: 0.32, y: 1.78, z: 2.62, R: 0.065, r: 0.02, sides: 6, tube: 4, color: P.iron[0] });

  // ── WATERLINE PATINA: soaked dark lower piles, algae band 0..0.46, barnacle crust; lamp glow stays untouched
  addPatina(vcol, {
    bandTop: 0.46, algae: hex('#4a7850'), algae2: hex('#2f5d4c'), deep: hex('#16302f'), soak: 0.7, algaeAmt: 0.62, deepY: -1.1, deepAmt: 0.7,
    crust: hex('#d2cdb8'), crustMin: -1.3, crustMax: 0.55, crustScale: 1.9, crustThresh: 0.85, crustAmt: 0.62, seed: 37,
  });

  const colliders = [
    { center: [0, 1.29, -3.02], size: [2.72, 0.2, 2.56], label: 'deck_0' },
    { center: [0, 1.29, -0.45], size: [2.72, 0.2, 2.56], label: 'deck_1' },
    { center: [0, 1.29, 1.86], size: [2.72, 0.2, 2.1], label: 'deck_2' },
    { center: [1.02, 1.72, 2.57], size: [0.42, 3.4, 0.42], label: 'lantern_post' },
    { center: [-0.86, 1.63, 0.9], size: [0.34, 0.48, 0.34], label: 'bollard_a' },
    { center: [-0.86, 1.63, -2.3], size: [0.34, 0.48, 0.34], label: 'bollard_b' },
  ];
  return { vcol, colliders };
}

export const DEF = {
  key: 'dock', id: 'dock_ruin', rootName: 'DockRuin', kind: 'water_prop',
  name: 'Broken Rotten Timber Pier',
  budget: 5000, lodDist: 70,
  build: buildDockRuin,
  meta: {
    region_tag: 'SUNLIT_WILDS', placement: 'shoreline shallows / harbour ruin; shore end at -Z, broken sea end at +Z; place at WATER_Y = -2.0 with the -Z end against a bank',
    footprint: { width: 3.4, depth: 10.0, note: 'deck 2.7 m wide from z -4.4 to +2.9; collapsed end, hanging plank and floating plank reach z +4.3' },
    silhouette_note: 'crooked rotten timber pier on 8 leaning piles + 2 snapped stubs: gaps and half-planks in the deck, sagging stringers, dangling braces, a plank drooping into the water, rope coils, bollards, iron rings and a crooked lantern post (3.5 m) with a faceted amber lamp',
    orientation: 'pier runs along Z; shore end -Z, broken sea end +Z; deck top y = +1.38 (walkable)',
    waterline_story: 'piles descend to -2.4 m (dark soaked, algae band 0..0.46, barnacle crust); deck stands 1.38 m above water with moss/rot patches',
    emissive_note: 'pure vcol asset (1 material). The lantern lamp is bright vertex-coloured amber glass (#ffe58f / #ffc857 / #fff6d0) inside a dark iron cage — no world_glow material, renders with --vcol',
    colliders_note: '6 box colliders: 3 walkable deck slabs (top y = +1.39, contiguous from z -4.3 to +2.91), lantern post, 2 bollards. Collapsed sea end beyond z +2.9 is open (no collider); underwater piles, braces and ropes are swim-through.',
    swim_through: ['piles below y = 0', 'cross braces', 'ropes', 'hanging plank end', 'floating plank'],
    lod_note: 'LOD1 authored: 9 straight 5-sided posts, single-segment stringers, 4 joists, ~10 plain planks + hanging plank, 1 brace, box bollard, simplified lantern post + lamp',
  },
};
