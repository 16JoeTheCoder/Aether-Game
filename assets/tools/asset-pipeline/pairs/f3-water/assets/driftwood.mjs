// driftwood.mjs — driftwood_debris: floating wreckage field. Two barrels (one on its side, one
// swamped upright), a broken open crate tangled in rope, a snapped mast spar, 6 drifting planks,
// rope loops, kelp + barnacle crust. Waterline y = 0. Pure vcol.
import {
  ColourMesh, LOD, hex, mixc, scalec, vary, linearPalette, xformInto, mossBlob,
  addBox, addBeam, addBlob, addSpike, addTube, addLathe, addRing, addLoop, addPost,
  addPatina, barnacleCluster, seaweedStrand, rng, hash3, DEG, eulerBasis, vadd, vsub, vmul, vnorm, vlerp,
} from '../lib_water.mjs';

export const PAL = {
  wood: ['#6f5638', '#5c452c', '#7d6242', '#4d3823', '#664e33', '#80664a'],
  woodDark: '#2e2219', woodEnd: '#a5855c', weather: '#6b645a', mossTint: '#54753c',
  barrel: ['#75512f', '#634226', '#845c36', '#55381f'], hoop: ['#33343b', '#50515a', '#6a4c3a'],
  crate: ['#7a5c38', '#68502f', '#8a6a42', '#56412a'], rope: ['#c2a870', '#9f8656', '#d6bf8e', '#836d46'],
  moss: '#5e853a', mossDark: '#3f5a2a', algae: ['#3f6b45', '#5a8a4a', '#2f5747', '#74a052', '#27473e'],
  barnacle: ['#d6d1bc', '#bdb8a2', '#e2ddc8', '#a8a38e'],
};
const P = linearPalette(PAL);
delete P.algae; P.algae = PAL.algae.map((h) => hex(h));

export function buildDriftwood(lod) {
  const rnd = rng(7361);
  const vcol = new ColourMesh();

  // ── BARREL 1: floating on its side (tilted axis, half under water)
  {
    const tmp = new ColourMesh();
    const r = 0.36, h = 0.9;
    addLathe(tmp, { profile: [[r * 0.8, -h / 2], [r * 0.95, -h * 0.3], [r * 1.05, 0], [r * 0.95, h * 0.3], [r * 0.8, h / 2]], sides: lod ? 7 : 10, colFn: (t, u) => vary(P.barrel[(Math.round(u * 10) + Math.floor(t * 4)) % 4], rnd, 0.08), capTop: false, capBottom: true });
    for (const [hy, hr, col] of [[-h * 0.32, r * 0.975, P.hoop[0]], [h * 0.02, r * 1.065, P.hoop[1]], [h * 0.32, r * 0.975, P.hoop[2]]]) {
      addLathe(tmp, { profile: [[hr + 0.018, hy - 0.035], [hr + 0.022, hy], [hr + 0.018, hy + 0.035]], sides: lod ? 7 : 10, colFn: () => col, capTop: false, capBottom: false });
    }
    addLathe(tmp, { profile: [[r * 0.76, h / 2 - 0.045], [r * 0.79, h / 2 - 0.01], [r * 0.72, h / 2], [0.02, h / 2 - 0.01]], sides: lod ? 7 : 10, colFn: (t) => mixc(P.barrel[1], P.woodDark, 0.25 + 0.2 * (t > 0.5 ? 1 : 0)), capTop: false, capBottom: false });
    xformInto(vcol, tmp, eulerBasis([7, 32, 66]), [-1.35, 0.0, -0.72]);
  }
  // ── BARREL 2: swamped upright (bottom under water, open head at y ≈ +0.28)
  {
    const r = 0.36, h = 0.92, by = -0.64;
    addLathe(vcol, { x: 1.3, y: by, z: 0.62, profile: [[r * 0.8, 0], [r * 0.95, h * 0.2], [r * 1.05, h * 0.5], [r * 0.95, h * 0.8], [r * 0.82, h]], sides: lod ? 7 : 10, colFn: (t, u) => vary(P.barrel[(Math.round(u * 10) + Math.floor(t * 4) + 1) % 4], rnd, 0.08), capTop: false, capBottom: true });
    for (const [fy, hr, col] of [[0.18, r * 0.975, P.hoop[0]], [0.5, r * 1.065, P.hoop[1]], [0.82, r * 0.975, P.hoop[2]]]) {
      addLathe(vcol, { x: 1.3, y: by, z: 0.62, profile: [[hr + 0.018, h * fy - 0.035], [hr + 0.022, h * fy], [hr + 0.018, h * fy + 0.035]], sides: lod ? 7 : 10, colFn: () => col, capTop: false, capBottom: false });
    }
    // dark interior + head rim
    addLathe(vcol, { x: 1.3, y: by, z: 0.62, profile: [[r * 0.8, h - 0.02], [r * 0.74, h - 0.06], [0.02, h - 0.1]], sides: lod ? 6 : 9, colFn: () => mixc(P.woodDark, P.barrel[3], 0.3), capTop: false, capBottom: false });
  }
  // ── BROKEN OPEN CRATE (tumbled, half submerged), slats + posts + X-brace, rope lashing
  {
    const tmp = new ColourMesh();
    const s = 0.86, hh = s / 2, p = s * 0.075;
    const tone = () => vary(P.crate[Math.floor(rnd() * P.crate.length)], rnd, 0.08);
    addBox(tmp, { center: [0, -hh + 0.03, 0], size: [s, 0.06, s], bevel: 0.015, color: mixc(tone(), P.woodDark, 0.25) });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) addBox(tmp, { center: [sx * (hh - p), 0, sz * (hh - p)], size: [p * 1.45, s, p * 1.45], bevel: 0.02, color: vary(P.crate[3], rnd, 0.08) });
    const rowsY = [-hh + 0.16, -hh + 0.37, -hh + 0.58, hh - 0.1];
    for (const [ax, sg] of [[0, -1], [0, 1], [2, -1], [2, 1]]) {
      for (let r = 0; r < rowsY.length; r += 1) {
        const skip = (ax === 0 && sg > 0 && r >= 1) || (ax === 2 && sg < 0 && r === 3) || (ax === 2 && sg > 0 && r === 2);
        if (skip) continue;
        const c = [0, rowsY[r], 0]; c[ax] = sg * (hh - 0.012);
        addBox(tmp, { center: c, size: ax === 0 ? [0.04, 0.15, s - p] : [s - p, 0.15, 0.04], bevel: 0, color: tone(), basis: eulerBasis([0, 0, ((hash3(r, ax, sg + 5) - 0.5) * 5) * (ax === 2 ? 90 : 0)]) });
      }
    }
    addBox(tmp, { center: [0, 0.02, -(hh + 0.012)], size: [s * 1.15, 0.11, 0.035], bevel: 0, color: vary(P.crate[1], rnd, 0.08), basis: eulerBasis([0, 0, 38]) });
    if (!lod) {
      // loose lid slats tumbled half out of the open top
      addBox(tmp, { center: [hh * 0.5, hh + 0.08, -0.1], size: [s * 0.85, 0.05, s * 0.4], bevel: 0, color: tone(), basis: eulerBasis([-28, 12, 10]) });
      addBox(tmp, { center: [-hh * 0.25, hh + 0.02, hh * 0.5], size: [s * 0.7, 0.05, s * 0.36], bevel: 0, color: tone(), basis: eulerBasis([24, -18, -6]) });
      addBox(tmp, { center: [hh - p, hh - 0.18, hh - p + 0.012], size: [p * 1.9, 0.07, 0.03], bevel: 0, color: P.hoop[2] });
    }
    xformInto(vcol, tmp, eulerBasis([12, -28, -16]), [0.42, 0.04, -1.22]);
  }
  // ── SNAPPED MAST SPAR (floating, rope-wrapped, splintered broken end)
  {
    const a = [-1.55, 0.05, 1.42], b = [0.95, 0.08, 1.2];
    addPost(vcol, rnd, { a, b, r0: 0.11, r1: 0.09, sides: lod ? 5 : 7, colors: [P.wood[1], P.wood[2], P.wood[0]], jitter: 0.05, capStart: true, capEnd: true, capColor: P.woodEnd });
    if (!lod) {
      for (let q = 0; q < 3; q += 1) addSpike(vcol, { at: vadd(b, [0.02, 0, (q - 1) * 0.05]), dir: [1, (q - 1) * 0.1, (q - 0.5) * 0.12], len: 0.26 + 0.1 * q, r: 0.045, sides: 4, color: P.woodEnd, cap: false });
      for (const f of [0.3, 0.36, 0.42]) {
        const p = vlerp(a, b, f);
        addRing(vcol, { x: p[0], y: p[1], z: p[2], R: 0.135, r: 0.036, sides: 7, tube: 4, color: vary(P.rope[1], rnd, 0.08) });
      }
    }
  }
  // ── DRIFTING PLANKS
  const planks = [
    [1.9, 0.03, -0.35, 26, 1.75, 0], [-0.35, 0.025, 0.35, -18, 1.95, 1], [-2.0, 0.03, 0.28, 68, 1.45, 2],
    [0.55, 0.03, -0.2, 104, 1.3, 3], [-0.95, 0.025, 2.0, 12, 1.6, 4], [1.55, 0.03, 1.75, -52, 1.2, 5],
  ];
  for (let k = 0; k < planks.length; k += 1) {
    if (lod && k % 2 === 1) continue;
    const [x, y, z, yaw, len, ti] = planks[k];
    const base = vary(P.wood[ti % 6], rnd, 0.09);
    const Bm = eulerBasis([(hash3(k, 2, 1) - 0.5) * 7, yaw, (hash3(k, 4, 3) - 0.5) * 9]);
    addBox(vcol, { center: [x, y, z], size: [len, 0.075, 0.25], bevel: 0.022, basis: Bm, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(base, P.weather, 0.25 + 0.15 * hash3(k, 3, 7)) : f.axis === 0 && Math.abs(f.s) === 1 ? P.woodEnd : vary(base, rnd, 0.08)) });
    if (!lod) {
      addBox(vcol, { center: [x, y + 0.04, z], size: [len * 0.68, 0.014, 0.05], bevel: 0, basis: Bm, color: mixc(base, P.woodDark, 0.42) });
      const tip = vadd([x, y, z], (() => { const e = [len * 0.47, 0, 0.04]; return [Bm[0][0] * e[0] + Bm[0][1] * e[1] + Bm[0][2] * e[2], Bm[1][0] * e[0] + Bm[1][1] * e[1] + Bm[1][2] * e[2], Bm[2][0] * e[0] + Bm[2][1] * e[1] + Bm[2][2] * e[2]]; })());
      for (let q = 0; q < 2; q += 1) addSpike(vcol, { at: tip, dir: [Bm[0][0], Bm[1][0] + (q ? 0.15 : -0.1), Bm[2][0]], len: 0.16 + 0.1 * q, r: 0.04, sides: 4, color: P.woodEnd, cap: false });
    }
  }
  // ── ROPE TANGLE: loops draped over the sideways barrel, crate corner and trailing into the water
  if (!lod) {
    const rope = (pts, r = 0.042) => addTube(vcol, { points: pts, radii: r, sides: 5, color: P.rope[0], colorFn: (l) => vary(l % 2 ? P.rope[0] : P.rope[2], rnd, 0.08), cap: true });
    rope([[-1.85, 0.42, -0.55], [-1.5, 0.52, -0.78], [-1.15, 0.44, -0.72], [-0.85, 0.16, -0.95], [-0.55, 0.05, -1.15], [-0.1, 0.28, -1.32], [0.25, 0.5, -1.28], [0.62, 0.42, -1.05], [0.85, 0.12, -0.72], [0.78, -0.22, -0.5]]);
    rope([[-1.7, 0.28, -0.95], [-1.35, 0.1, -1.15], [-1.05, 0.02, -1.32], [-0.7, 0.03, -1.45]], 0.038);
    // coil hanging on the upright barrel's side
    addLoop(vcol, { points: [[1.02, 0.25, 0.42], [1.12, 0.33, 0.55], [1.24, 0.38, 0.63], [1.4, 0.34, 0.6], [1.5, 0.24, 0.48], [1.44, 0.14, 0.34], [1.3, 0.1, 0.3], [1.14, 0.14, 0.34]], r: 0.036, sides: 5, color: P.rope[1] });
    // kelp ruffled over the wreckage
    const ka = P.algae;
    for (const [x, y, z, len, c] of [[-1.7, 0.32, -0.95, 0.85, 0], [-0.2, 0.42, -1.18, 0.9, 1], [0.95, 0.12, -1.42, 0.75, 0], [1.2, 0.26, 0.85, 0.65, 2], [-0.6, 0.08, 1.35, 0.7, 1], [2.05, 0.06, -0.5, 0.6, 0]]) {
      seaweedStrand(vcol, rnd, { from: [x, y, z], dir: [0.25 * (rnd() - 0.5), -1, 0.2 * (rnd() - 0.5)], len, width: 0.13, sway: 0.22, segs: 4, color: ka[c % 2], hi: ka[3], tip: ka[4] });
    }
    // moss + barnacle patches
    for (const [x, y, z, rx, ry, rz] of [[0.2, 0.44, -1.15, 0.3, 0.09, 0.26], [-1.2, 0.3, -0.7, 0.26, 0.08, 0.22], [0.1, 0.11, 1.3, 0.3, 0.06, 0.18]]) mossBlob(vcol, rnd, { x, y, z, rx, ry, rz, rotY: hash3(x, z, 2) * 180, light: P.moss, dark: P.mossDark });
    for (const [x, y, z, n, sp, s] of [[-1.05, 0.1, -0.62, 7, 0.28, 0.062], [1.3, 0.14, 0.72, 7, 0.28, 0.062], [-0.25, 0.2, -1.45, 6, 0.26, 0.06], [0.9, 0.06, 1.2, 5, 0.24, 0.058]]) {
      barnacleCluster(vcol, rnd, { x, y, z, n, spread: sp, s, colors: P.barnacle });
    }
  }

  addPatina(vcol, {
    bandTop: 0.32, algae: hex('#44724c'), algae2: hex('#2b5848'), deep: hex('#16302f'), soak: 0.72, algaeAmt: 0.5, deepY: -0.6, deepAmt: 0.68,
    crust: hex('#cfcab5'), crustMin: -0.8, crustMax: 0.38, crustScale: 1.9, crustThresh: 0.86, crustAmt: 0.62, seed: 61,
  });

  const colliders = [
    { center: [-1.35, -0.05, -0.72], size: [1.15, 0.75, 0.9], label: 'barrel_side' },
    { center: [0.42, 0.05, -1.22], size: [1.0, 0.85, 1.0], label: 'crate' },
    { center: [1.3, -0.15, 0.62], size: [0.82, 0.85, 0.82], label: 'barrel_swamped' },
  ];
  return { vcol, colliders };
}

export const DEF = {
  key: 'debris', id: 'driftwood_debris', rootName: 'DriftwoodDebris', kind: 'water_prop',
  name: 'Floating Driftwood Debris Field',
  budget: 3000, lodDist: 45,
  build: buildDriftwood,
  meta: {
    region_tag: 'any', placement: 'open water / shoreline drift anywhere; floats at WATER_Y = -2.0 (y = 0 is the surface)',
    footprint: { width: 4.6, depth: 4.3, note: 'two barrels, broken crate, 2.5 m spar, 6 drifting planks, rope tangles out to r ~2.4 m' },
    silhouette_note: 'low floating wreckage field: sideways barrel with rope loops, swamped upright barrel, tumbled open crate with loose lid slats, snapped rope-wrapped mast spar, 6 drifting planks, kelp + barnacle crust',
    waterline_story: 'everything floats half-in: barrels/crate/planks span y -0.5..+0.5 with algae band, dark soaked undersides and barnacle patches',
    colliders_note: '3 low box colliders (sideways barrel, crate, swamped barrel); planks, spar, ropes, kelp are swim-through / non-colliding.',
    swim_through: ['planks', 'spar', 'ropes', 'kelp', 'submerged undersides'],
    lod_note: 'LOD1 authored: 7-sided barrels, plain 4-slash slats crate (no loose slats/straps), 5-sided spar, 3 plain planks, no rope/kelp/moss/barnacles',
  },
};
