// build_beast_nest.mjs — beast nest (~3.8 m footprint, SUNLIT_WILDS, 1 collider).
// Woven branch/grass bowl (two crossed branch layers + rim herringbone sticks + protruding stick ends + straw
// bedding), draped hide scrap with fringe + spots, 4 speckled eggs (one cracked) + broken shell outside, scattered
// bones + rib arcs, claw-marked dirt ring, feathers, grass tufts / flowers / pebbles.
// Usage: node assets/tools/asset-pipeline/pairs/f2-world-b/build_beast_nest.mjs
import {
  ColourMesh, hex, mixc, scalec, addBox, addBlob, addSpike, addTube, rng, hash3, DEG, eulerBasis, vadd, vmul, vnorm, vary, clamp01,
  addChip, addGroundRock, addMossPatch, addGrassTuft, addFlowers, addFern, addBarkTube, addBone, addRib,
  addTriFacing, addQuadFacing, PAL_COMMON, isMain,
} from './lib_props.mjs';
import { emitAsset, reportRow, addLathe } from './lib_world.mjs';

export const PAL_NEST = {
  ...PAL_COMMON,
  twig: [hex('#6b5438'), hex('#7d6444'), hex('#584329'), hex('#8d7350')],
  straw: [hex('#b8a468'), hex('#cbb87a'), hex('#9a8752'), hex('#d9c98e')],
  egg: hex('#d3c8a6'), eggHi: hex('#e8dfc2'), eggDark: hex('#8e8366'), speck: hex('#6b5438'), speckTeal: hex('#3f6f68'),
  shell: hex('#ded4b5'), shellInner: hex('#c9bda0'),
};

const pol = (r, aDeg, y = 0) => [r * Math.cos(aDeg * DEG), y, r * Math.sin(aDeg * DEG)];

export function buildBeastNest(lod) {
  const P = PAL_NEST; const rnd = rng(7505);
  const vcol = new ColourMesh(); const glow = new ColourMesh();
  const Y = [0, 1, 0];

  // ── DIRT RING + CLAW-MARKED GOUGES ───────────────────────────────────────────────────────────────
  addBlob(vcol, { center: [0, 0.02, 0], radii: [1.95, 0.055, 1.84], seg: lod ? 7 : 11, rings: lod ? 3 : 4, floor: 0, color: vary(P.dirt, rnd, 0.06), colorFn: (c, n) => { const up = clamp01(n[1] * 0.5 + 0.5); return vary(mixc(P.earthDark, P.dirt, 0.25 + 0.65 * up), rnd, 0.07); } });
  if (!lod) {
    const gougeCol = scalec(P.earthDark, 0.62), gougeEdge = scalec(P.earth[1], 0.72);
    for (let si = 0; si < 4; si += 1) {
      const a0 = si * 90 + 32; const r0 = 1.42 + 0.06 * (si % 2); const span = 30;
      for (let k = 0; k < 3; k += 1) {
        const rr = r0 + k * 0.105;
        const pts = [-0.5, -0.17, 0.17, 0.5].map((t) => pol(rr + 0.05 * Math.cos(t * 2.4), a0 + t * span, 0.064));
        for (let i = 0; i + 1 < pts.length; i += 1) {
          const a = pts[i], b = pts[i + 1];
          const w = 0.032;
          const tan = vnorm([b[0] - a[0], 0, b[2] - a[2]]); const lat = [-tan[2], 0, tan[0]];
          const a1 = vadd(a, vmul(lat, w)), b1 = vadd(b, vmul(lat, w));
          const a2 = vadd(a, vmul(lat, -w)), b2 = vadd(b, vmul(lat, -w));
          addQuadFacing(vcol, a1, b1, b2, a2, i === 0 || i === 2 ? gougeEdge : gougeCol, Y);
          // dark inner groove
          if (i === 1) addQuadFacing(vcol, vadd(a, vmul(lat, w * 0.5)), vadd(b, vmul(lat, w * 0.5)), vadd(b, vmul(lat, -w * 0.5)), vadd(a, vmul(lat, -w * 0.5)), scalec(gougeCol, 0.6), [0, 1, 0]);
        }
      }
    }
  }

  // ── WOVEN BOWL: outer arched branches + inner crossed twigs + rim herringbone + stick ends ──
  for (let k = 0; k < 14; k += 1) {
    const a0 = k * (360 / 14) + (k % 2) * 5; const span = 52;
    const pts = []; const rad = [];
    for (let s = 0; s <= 3; s += 1) {
      const t = s / 3; const rr = 1.27 + 0.065 * Math.sin(t * Math.PI) + (k % 2) * 0.03;
      pts.push(pol(rr, a0 + t * span, 0.12 + 0.4 * Math.sin(t * Math.PI) + (k % 2) * 0.07));
      rad.push(0.105 - 0.02 * t);
    }
    addBarkTube(vcol, { points: pts, radii: rad, sides: lod ? 4 : 6, cols: P.twig, P, mossy: 0.32, ridge: 0.18, phase: k * 0.7 });
    if (!lod && k % 2 === 0) addMossPatch(vcol, rnd, { x: pts[1][0], y: pts[1][1] + 0.09, z: pts[1][2], rx: 0.2, ry: 0.05, rz: 0.16, P });
  }
  // inner thinner twigs running the other way (woven look)
  for (let k = 0; k < (lod ? 5 : 10); k += 1) {
    const a0 = 14 + k * (360 / 10); const span = -72;
    const pts = [];
    for (let s = 0; s <= 3; s += 1) {
      const t = s / 3; const rr = 1.06 + 0.1 * Math.sin(t * Math.PI) + (k % 2) * 0.05;
      pts.push(pol(rr, a0 + t * span, 0.2 + 0.26 * Math.sin(t * Math.PI) + (k % 3) * 0.03));
    }
    addBarkTube(vcol, { points: pts, radii: [0.062, 0.058, 0.054, 0.05], sides: lod ? 4 : 5, cols: [P.twig[1], P.twig[3], P.twig[0]], P, mossy: 0.2, ridge: 0.16, phase: k + 3 });
  }
  // rim herringbone sticks lying around the top edge
  for (let k = 0; k < (lod ? 6 : 11); k += 1) {
    const a = k * (360 / 11); const lean = (k % 2 ? 1 : -1);
    const p0 = pol(1.3, a - 9, 0.5 + 0.03 * (k % 2)); const p1 = pol(1.16, a + 1, 0.6 + 0.02 * (k % 2)); const p2 = pol(1.02, a + 9, 0.5 + 0.03 * (k % 2));
    addBarkTube(vcol, { points: [p0, p1, p2], radii: [0.05, 0.075, 0.05], sides: lod ? 4 : 5, cols: [P.twig[(k + lean + 4) % 4], P.twig[1], P.straw[k % 4]], P, mossy: 0.2, ridge: 0.15, phase: k });
  }
  // protruding broken stick ends poking out radially (jagged nest silhouette)
  const stickEnds = [[18, 0.42, true], [74, 0.5, false], [142, 0.44, true], [198, 0.36, false], [262, 0.48, true], [318, 0.4, false]];
  for (const [a, len, up] of stickEnds) {
    const base = pol(1.2, a, 0.46); const dir = vnorm([Math.cos(a * DEG), up ? 0.5 : 0.28, Math.sin(a * DEG)]);
    addTube(vcol, { points: [base, vadd(base, vmul(dir, len * 0.5)), vadd(base, vmul(dir, len))], radii: [0.075, 0.06, 0.032], sides: 4, color: P.twig[0], colorFn: (l, i) => vary(i % 2 ? P.twig[2] : P.twig[1], rnd, 0.08), cap: true, phase: a });
  }
  // dark inner bowl floor + straw bedding disc
  addBlob(vcol, { center: [0, 0.08, 0], radii: [1.06, 0.07, 0.98], seg: lod ? 6 : 9, rings: 3, color: P.dirtDark, colorFn: (c, n) => vary(mixc(P.dirtDark, P.earth[1], clamp01(n[1] * 0.5 + 0.5) * 0.45), rnd, 0.07) });
  addBlob(vcol, { center: [0, 0.13, 0], radii: [0.92, 0.075, 0.86], seg: lod ? 6 : 9, rings: 3, color: P.straw[1], colorFn: (c, n) => { const h = hash3(Math.round(c[0] * 5), Math.round(c[2] * 5), 2); return vary(P.straw[h > 0.66 ? 1 : h > 0.33 ? 0 : 2], rnd, 0.07); } });
  // straw strands poking around the bedding + rim (dry grass spikes)
  for (let i = 0; i < (lod ? 8 : 20); i += 1) {
    const a = i * 47 + (rnd() - 0.5) * 20; const rr = 0.45 + 0.72 * hash3(i, 2, 5);
    addSpike(vcol, { at: pol(rr, a, 0.14 + 0.08 * hash3(i, 1, 3)), dir: [Math.cos((a + 70) * DEG) * 0.7, 0.35 + 0.4 * hash3(i, 3, 1), Math.sin((a + 70) * DEG) * 0.7], len: 0.24 + 0.2 * hash3(i, 4, 2), r: 0.022, sides: 3, color: vary(P.straw[i % 4], rnd, 0.08), cap: false });
  }
  // dry grass skirt at the foot of the woven wall
  for (let i = 0; i < (lod ? 5 : 13); i += 1) {
    const a = i * 27 + 9; const rr = 1.36 + 0.14 * (i % 3) / 2;
    for (let k = 0; k < (lod ? 2 : 4); k += 1) addSpike(vcol, { at: pol(rr, a + k * 4, 0.04), dir: [Math.cos((a + 60 * k) * DEG) * 0.55, 1, Math.sin((a + 60 * k) * DEG) * 0.55], len: 0.26 + 0.16 * hash3(i, k, 2), r: 0.024, sides: 3, color: vary(P.straw[(i + k) % 4], rnd, 0.09), cap: false });
  }

  // ── HIDE SCRAP draped over the rim (front-right) with spots + torn fringe ──
  {
    const a = 38; // drape over rim at ~38 deg
    const dirR = [Math.cos(a * DEG), 0, Math.sin(a * DEG)];
    const tan = [-dirR[2], 0, dirR[0]];
    const drape = (rr, y, w, h, rotX, col) => {
      const p = [dirR[0] * rr, y, dirR[2] * rr];
      addBlob(vcol, {
        center: p, radii: [w, h, 0.08], seg: lod ? 5 : 8, rings: lod ? 3 : 4,
        rot: [0, 90 * DEG - a * DEG, rotX],
        color: col, jitter: (sx, sy, sz) => 1 + 0.14 * Math.sin(sx * 4 + sy * 3 + 1.2) + 0.08 * Math.cos(sz * 5 + sy * 2),
        colorFn: (c, n) => { const v = clamp01(n[1] * 0.5 + 0.5); let cc = mixc(P.hideDark, vary(mixc(col, P.hide[1], 0.35), rnd, 0.06), 0.35 + 0.6 * v); if (hash3(Math.round(c[0] * 9), Math.round(c[1] * 9), Math.round(c[2] * 9)) > 0.82) cc = scalec(mixc(cc, P.hideDark, 0.6), 0.85); return cc; },
      });
    };
    drape(1.33, 0.46, 0.56, 0.34, 0.5, P.hide[0]);
    drape(1.13, 0.36, 0.42, 0.3, 1.15, P.hide[1]);
    if (!lod) {
      drape(1.5, 0.16, 0.36, 0.2, 0.25, P.hide[2]);
      // torn fringe strips hanging off the outer edge
      for (let k = -2; k <= 2; k += 1) {
        const p = vadd(vmul(dirR, 1.52), vmul(tan, k * 0.14));
        addBox(vcol, { center: [p[0], 0.16, p[2]], size: [0.085, 0.26 + 0.06 * (k % 2), 0.03], bevel: 0, basis: eulerBasis([0.15, 90 * DEG - a * DEG, 0.25 * k]), color: vary(P.hideDark, rnd, 0.08) });
      }
    }
    // a second small hide scrap hanging over the back-left rim
    if (!lod) {
      const a2 = 212; const d2 = [Math.cos(a2 * DEG), 0, Math.sin(a2 * DEG)];
      addBlob(vcol, { center: [d2[0] * 1.3, 0.42, d2[2] * 1.3], radii: [0.42, 0.28, 0.08], seg: 7, rings: 4, rot: [0, 90 * DEG - a2 * DEG, -0.4], color: P.hide[2], colorFn: (c, n) => { const v = clamp01(n[1] * 0.5 + 0.5); return mixc(P.hideDark, P.hide[1], 0.3 + 0.55 * v); } });
      for (let k = -1; k <= 1; k += 1) {
        const p = vadd(vmul(d2, 1.48), vmul([-d2[2], 0, d2[0]], k * 0.13));
        addBox(vcol, { center: [p[0], 0.2, p[2]], size: [0.08, 0.22, 0.03], bevel: 0, basis: eulerBasis([0.1, 90 * DEG - a2 * DEG, 0]), color: vary(P.hideDark, rnd, 0.08) });
      }
    }
  }

  // torn hide edge flaps + dark spots + stitching (reads as ragged animal hide, not a smooth blob)
  if (!lod) {
    const a = 38; const dirR = [Math.cos(a * DEG), 0, Math.sin(a * DEG)]; const tan = [-dirR[2], 0, dirR[0]];
    for (const [k, l, d, off] of [[-0.44, 0.3, 0.26, 0.1], [0.46, 0.34, 0.24, 0.05], [0.0, 0.36, 0.2, 0.14], [-0.24, 0.24, 0.16, -0.02], [0.26, 0.26, 0.18, -0.06]]) {
      const base = vadd(vmul(dirR, 1.3 + off), vmul(tan, k)); const tipP = vadd(vadd(vmul(dirR, 1.3 + off + d * 0.55), vmul(tan, k * 1.22)), [0, -0.16, 0]);
      const p1 = [base[0], 0.62 + (k % 2) * 0.05, base[2]]; const p2 = [base[0], 0.46, base[2]];
      const c = vary(mixc(P.hideDark, P.hide[1], 0.35 + 0.2 * Math.abs(k)), rnd, 0.07);
      addTriFacing(vcol, p1, p2, tipP, c, vnorm([dirR[0] + 0.2 * k, 0.55, dirR[2]]));
      addTriFacing(vcol, p1, tipP, p2, scalec(c, 0.72), vnorm([-dirR[0], -0.2, -dirR[2]]));
    }
    for (const [k, yy, s] of [[-0.22, 0.5, 0.07], [0.18, 0.44, 0.06], [0.02, 0.34, 0.055], [0.34, 0.3, 0.05]]) {
      const p = vadd(vmul(dirR, 1.42), vmul(tan, k));
      addBlob(vcol, { center: [p[0], yy, p[2]], radii: [s, s * 1.1, 0.025], seg: 5, rings: 2, rot: [0, 90 * DEG - a * DEG, 0], color: mixc(P.hideDark, hex('#3c2c1c'), 0.5) });
    }
  }

  // ── EGGS: 4 large speckled eggs in the bowl (one cracked) ──
  const eggs = [
    { x: -0.3, z: -0.2, y: 0.36, tilt: [-0.42, 0.3, 0.3], r: [0.215, 0.285, 0.215] },
    { x: 0.28, z: -0.28, y: 0.36, tilt: [0.36, 0.4, -0.35], r: [0.205, 0.275, 0.205] },
    { x: 0.08, z: 0.3, y: 0.35, tilt: [0.32, 0.2, 0.15], r: [0.21, 0.27, 0.21] },
    { x: -0.32, z: 0.28, y: 0.33, tilt: [-0.08, 0.1, 0.55], r: [0.19, 0.24, 0.19], cracked: true },
  ];
  for (let ei = 0; ei < eggs.length; ei += 1) {
    const e = eggs[ei];
    const cy = e.y + e.r[1] * 0.42;
    if (!e.cracked) {
      addBlob(vcol, {
        center: [e.x, cy, e.z], radii: e.r, seg: lod ? 6 : 9, rings: lod ? 4 : 6, rot: e.tilt,
        colorFn: (c, n) => {
          const up = clamp01(n[1] * 0.5 + 0.5);
          let col = mixc(mixc(P.egg, P.eggHi, up), P.eggHi, 0.35 * Math.max(0, n[1]));
          // vertical shading: darker at the buried bottom
          col = scalec(col, 0.8 + 0.24 * up);
          const h = hash3(Math.round(c[0] * 23 + ei * 7), Math.round(c[1] * 19), Math.round(c[2] * 21));
          if (h > 0.86) col = mixc(col, P.speck, 0.75);
          else if (h < 0.09) col = mixc(col, P.speckTeal, 0.55);
          return col;
        },
      });
      // speckle spots (flat blobs sitting on the shell)
      if (!lod) for (let s = 0; s < 4; s += 1) {
        const a = s * 95 + ei * 40; const hl = 0.22 + 0.5 * hash3(ei, s, 3); // height fraction
        const rr = e.r[0] * Math.sqrt(Math.max(0.1, 1 - (hl * 2 - 1) ** 2 * 0.75));
        addBlob(vcol, { center: [e.x + Math.cos(a * DEG) * rr * 0.92, e.y + hl * e.r[1] * 1.55, e.z + Math.sin(a * DEG) * rr * 0.92], radii: [0.048, 0.032, 0.048], seg: 5, rings: 2, color: s % 3 === 0 ? P.speckTeal : P.speck });
      }
    } else {
      // cracked egg: lower shell half (ringed) + jagged shell rim teeth + dark interior with a hint of glow-free albumen
      addBlob(vcol, {
        center: [e.x, cy - 0.02, e.z], radii: [e.r[0], e.r[1] * 0.72, e.r[2]], seg: lod ? 6 : 9, rings: lod ? 3 : 4, rot: [e.tilt[0] * 0.5, e.tilt[1], e.tilt[2] * 0.5],
        colorFn: (c, n) => vary(mixc(P.eggDark, P.egg, clamp01(n[1] * 0.5 + 0.6)), rnd, 0.05),
      });
      // interior dark disc
      addBlob(vcol, { center: [e.x - 0.01, cy + 0.12, e.z], radii: [e.r[0] * 0.8, 0.05, e.r[2] * 0.8], seg: 7, rings: 2, color: hex('#33291e') });
      // jagged shell rim teeth around the opening
      for (let k = 0; k < (lod ? 4 : 8); k += 1) {
        const a = k * 45 + 10; const rr = e.r[0] * 0.82;
        addSpike(vcol, { at: [e.x + Math.cos(a * DEG) * rr, cy + 0.1, e.z + Math.sin(a * DEG) * rr], dir: [Math.cos(a * DEG) * 0.35, 1, Math.sin(a * DEG) * 0.35], len: 0.1 + 0.07 * (k % 2), r: 0.055, sides: 4, color: vary(P.shell, rnd, 0.05), tipColor: P.eggHi, cap: false });
      }
      if (!lod) {
        // runs of albumen / membrane inside
        addBlob(vcol, { center: [e.x, cy + 0.11, e.z], radii: [0.1, 0.035, 0.09], seg: 6, rings: 2, color: hex('#d9d2b2') });
      }
    }
  }

  // ── BROKEN SHELL HALF OUTSIDE (+ broken shards) ──
  {
    const sx = 1.66, sz = 0.72;
    if (!lod) {
      addLathe(vcol, { x: sx, z: sz, y: 0.04, profile: [[0.1, 0.0], [0.19, 0.05], [0.23, 0.14], [0.235, 0.2]], sides: 8, rot: 0, colFn: (t, a) => vary(mixc(P.shellInner, P.shell, 0.35 + 0.4 * t + 0.15 * Math.sin(a * 13)), rnd, 0.04), capTop: false, capBottom: true });
      // jagged rim teeth on the shell bowl (only partial ring — it is broken)
      for (let k = 0; k < 5; k += 1) {
        const a = 30 + k * 34; const rr = 0.225;
        addSpike(vcol, { at: [sx + Math.cos(a * DEG) * rr, 0.22, sz + Math.sin(a * DEG) * rr], dir: [Math.cos(a * DEG) * 0.25, 1, Math.sin(a * DEG) * 0.25], len: 0.08 + 0.06 * (k % 2), r: 0.05, sides: 4, color: vary(P.shell, rnd, 0.05), cap: false });
      }
      // shell shards scattered around
      for (const [x, z, r, ry] of [[1.42, 1.02, 0.075, 15], [1.86, 0.5, 0.06, 50], [1.36, 0.45, 0.05, 80]]) addBlob(vcol, { center: [x, 0.05, z], radii: [r * 1.5, 0.035, r], seg: 5, rings: 2, rot: [0.2, ry, 0.1], color: vary(P.shell, rnd, 0.06) });
    } else {
      addBlob(vcol, { center: [sx, 0.1, sz], radii: [0.22, 0.1, 0.22], seg: 6, rings: 2, color: P.shell });
    }
  }

  // ── SCATTERED BONES: longbones + rib arcs + crumbs ──
  const bones = [
    [[-1.62, 0.09, 0.62], [-1.14, 0.07, 1.02], 0.065], [[1.42, 0.08, -0.88], [1.88, 0.07, -0.42], 0.06],
    [[-0.72, 0.09, -1.66], [-0.18, 0.07, -1.82], 0.06], [[0.95, 0.62, 0.06], [1.24, 0.52, 0.22], 0.045],
  ];
  for (let i = 0; i < (lod ? 2 : bones.length); i += 1) addBone(vcol, { from: bones[i][0], to: bones[i][1], r: bones[i][2], cols: P.bone, P });
  if (!lod) {
    // small curved rib arcs leaning on the rim / on the ground
    for (const [cx, cz, ry, sc] of [[-1.5, -0.75, 20, 0.42], [0.2, 1.62, -30, 0.36]]) {
      const pts = [0, 0.33, 0.66, 1].map((t) => { const a = (t - 0.5) * 2.1; return [cx + Math.cos(ry * DEG) * Math.sin(a) * sc, 0.07 + Math.cos(a * 1.6) * sc * 0.55, cz + Math.sin(ry * DEG) * Math.sin(a) * sc]; });
      addRib(vcol, { pts, r: 0.042, cols: P.bone, P, sides: 4, dirtBase: 0.4 });
    }
    // bone crumbs
    for (let k = 0; k < 4; k += 1) addChip(vcol, rnd, { x: -1.35 + k * 0.2, y: 0.07, z: 0.9 - k * 0.12, s: 0.055, col: vary(P.bone[1], rnd, 0.08) });
    // feathers (pale V-folded quads with dark tips)
    for (const [x, z, ry, col] of [[0.72, 1.72, 25, P.egg], [1.75, -0.25, -40, P.eggHi], [-1.86, 0.05, 70, P.straw[1]]]) {
      const c = Math.cos(ry * DEG), s = Math.sin(ry * DEG);
      const a = [x, 0.075, z], b = [x + c * 0.28, 0.085, z + s * 0.28];
      const lat = [-s * 0.055, 0, c * 0.055];
      addTriFacing(vcol, a, vadd(a, lat), b, col, [0, 1, 0]); addTriFacing(vcol, a, b, vadd(a, vmul(lat, -1)), scalec(col, 0.86), [0, 1, 0]);
      addTriFacing(vcol, b, vadd(a, lat), vadd(b, lat), scalec(P.eggDark, 0.7), [0, 1, 0]);
    }
  }

  // ── OUTER DRESSING: grass tufts, flowers, pebbles ──
  for (let i = 0; i < (lod ? 3 : 9); i += 1) {
    const a = i * 40 + 16; const rr = 2.05 + 0.25 * hash3(i, 2, 4);
    addGrassTuft(vcol, rnd, { x: Math.cos(a * DEG) * rr, y: 0, z: Math.sin(a * DEG) * rr, h: 0.3 + 0.22 * rnd(), n: lod ? 3 : 5, P, spread: 1.1 });
  }
  if (!lod) {
    for (const [x, z] of [[-1.95, 1.25], [1.95, -1.35]]) addFlowers(vcol, rnd, { x, y: 0, z, n: 3, h: 0.26, P });
    for (let i = 0; i < 5; i += 1) { const a = i * 72 + 30; addChip(vcol, rnd, { x: Math.cos(a * DEG) * 2.1, y: 0.06, z: Math.sin(a * DEG) * 1.95, s: 0.09 + 0.06 * (i % 2), col: vary(P.stone[1 + (i % 4)], rnd, 0.1) }); }
  }

  const colliders = [
    { center: [0, 0.48, 0], size: [2.75, 0.96, 2.65], label: 'nest' },
  ];
  return { vcol, glow, colliders };
}

const DEF = {
  id: 'beast_nest', rootName: 'BeastNest', kind: 'world_object', name: 'Beast Nest',
  build: buildBeastNest, budget: 4000, lodDist: 55,
  meta: {
    region_tag: 'SUNLIT_WILDS', states: ['intact'],
    footprint: { width: 4.1, depth: 4.0, note: 'woven bowl r ~1.35 m (3.0 m across with stick ends), claw-marked dirt apron r ~1.95 m; eggs top ~0.72 m' },
    silhouette_note: 'low woven branch bowl (~1.35 m radius) with crossed twig walls, herringbone rim sticks and radial broken stick ends; hide scrap draped over the front rim, four large speckled eggs (one cracked) nested in straw, scattered bones, dark claw gouges in the dirt apron',
    placement_note: 'single-state placeable; SUNLIT_WILDS beast territory / nest clusters; 1 collider around the bowl (dirt apron/eggs walk-adjacent); decorative only',
  },
};

export async function run(which = 'beast_nest') {
  if (which !== 'all' && which !== 'beast_nest') return [];
  const r = await emitAsset({ ...DEF, generator: 'aether f2-world-b build_beast_nest' });
  reportRow(r, DEF.budget);
  return [r];
}
if (isMain(import.meta.url)) run(process.argv[2] || 'beast_nest').catch((e) => { console.error(e); process.exit(1); });
