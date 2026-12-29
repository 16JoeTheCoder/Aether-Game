// lily_cluster.mjs — lily_reed_cluster: shallow-water plant set. 9 notched lily pads with radial veins
// (green / teal / yellow-green / olive), 3 open water-lily flowers + 1 bud (pink / white petals + gold
// heart), 3 reed clumps with slender blades, 7 cattails with brown seedheads, submerged stems.
// Waterline y = 0; everything floats at / rises from the surface. Pure vcol, clean colours.
import {
  ColourMesh, LOD, hex, mixc, scalec, clamp01, vary, linearPalette,
  addBlob, addSpike, addLathe, addTube, rng, hash3, DEG, eulerBasis, applyBasis, vadd, vsub, vmul, vcross, vdot, vnorm,
} from '../lib_water.mjs';

export const PAL = {
  padA: { center: '#3f6f42', mid: '#4f8748', rim: '#6a9a4e', rimEdge: '#8bb058', wedge: ['#4c8246', '#57904b'], vein: '#8fbb62', under: '#1d443c', under2: '#2a5a4c' },
  padB: { center: '#2e6060', mid: '#3a7c6c', rim: '#4f9278', rimEdge: '#6aa884', wedge: ['#38766a', '#428470'], vein: '#7fb896', under: '#173b3d', under2: '#235250' },
  padC: { center: '#5f8a3c', mid: '#78a244', rim: '#93b450', rimEdge: '#b0c662', wedge: ['#6f9c42', '#82ac4a'], vein: '#c2d478', under: '#254534', under2: '#36603f' },
  padD: { center: '#4a7440', mid: '#5f8a46', rim: '#7a9a4a', rimEdge: '#9aae58', wedge: ['#588444', '#68964a'], vein: '#a4bc68', under: '#1f4138', under2: '#2e5642' },
  flowerPink: { base: '#f3e4e2', mid: '#f0b6c4', tip: '#e27a9c', deep: '#c9527c' },
  flowerWhite: { base: '#eef0e6', mid: '#f6e4e6', tip: '#f0a8bc', deep: '#d47a96' },
  flowerPale: { base: '#f5e8d8', mid: '#f4cfd2', tip: '#e89ab0', deep: '#cf7694' },
  gold: ['#a8722a', '#e0a83a', '#f4d264', '#fff0a8'], stamen: '#ffe27a',
  reed: ['#385a30', '#4c7838', '#679646', '#84ae52', '#a2c462'], catStalk: ['#4a6e38', '#6a9648', '#7fa852'],
  catHead: ['#5a3d26', '#7a5432', '#96693c', '#3f2a1b'], catTip: '#c9b27a', root: ['#2f5232', '#3f6a3a', '#29462e'],
  stem: ['#3c6238', '#2f4f3a', '#4a7442'],
};
const P = linearPalette(PAL);
const convPad = (o) => ({ center: hex(o.center), mid: hex(o.mid), rim: hex(o.rim), rimEdge: hex(o.rimEdge), wedge: o.wedge.map((h) => hex(h)), vein: hex(o.vein), under: hex(o.under), under2: hex(o.under2) });
P.pads = { A: convPad(PAL.padA), B: convPad(PAL.padB), C: convPad(PAL.padC), D: convPad(PAL.padD) };
for (const k of ['flowerPink', 'flowerWhite', 'flowerPale']) P[k] = linearPalette(PAL[k]);
P.gold = PAL.gold.map((h) => hex(h));
P.reed = PAL.reed.map((h) => hex(h)); P.catStalk = PAL.catStalk.map((h) => hex(h)); P.catHead = PAL.catHead.map((h) => hex(h));
P.root = PAL.root.map((h) => hex(h)); P.stem = PAL.stem.map((h) => hex(h));

/** Quad / tri facing up (or any out direction) with optional per-vertex colours. */
function quadOut(mesh, pts, cols, out) {
  const n = vcross(vsub(pts[1], pts[0]), vsub(pts[2], pts[0]));
  const P4 = vdot(n, out) < 0 ? [pts[0], pts[3], pts[2], pts[1]] : pts;
  const C4 = vdot(n, out) < 0 ? [cols[0], cols[3], cols[2], cols[1]] : cols;
  mesh.tri(P4[0], P4[1], P4[2], [C4[0], C4[1], C4[2]]);
  mesh.tri(P4[0], P4[2], P4[3], [C4[0], C4[2], C4[3]]);
}

/** Notched lily pad (top fan + radial veins + dark underside + submerged stem). */
function lilyPad(mesh, rnd, { x, z, R, y = 0.038, notchDeg = 0, tilt = [0, 0], pal, seed = 0, stems = true, veins = true }) {
  const lod = LOD.simple;
  const Bm = eulerBasis([tilt[0], 0, tilt[1]]);
  const rotY = eulerBasis([0, notchDeg + seed * 37, 0]);
  const M = [0, 1, 2].map((r) => [0, 1, 2].map((c) => rotY[r][0] * Bm[0][c] + rotY[r][1] * Bm[1][c] + rotY[r][2] * Bm[2][c]));
  const at = (lx, ly, lz) => vadd([x, y, z], applyBasis(M, [lx, ly, lz]));
  const n = lod ? 7 : 14; const gap = 0.42;
  const a0 = gap, a1 = Math.PI * 2 - gap;
  const ring = (r, yl) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * (i / n); const rr = r * (1 + 0.035 * Math.sin(a * 3 + seed)); return at(Math.cos(a) * rr, yl, Math.sin(a) * rr); });
  const rim = ring(R, 0.0), mid = ring(R * 0.52, R * 0.055), rimLo = ring(R - 0.05, -0.012), midLo = ring(R * 0.5, -0.012);
  const cT = at(0, R * 0.075, 0), cB = at(0, 0.004, 0);
  const up = [0, 1, 0], dn = [0, -1, 0];
  for (let i = 0; i < n; i += 1) {
    const t = i % 2;
    const cIn = mixc(pal.center, pal.wedge[t], 0.4);
    const cMid = mixc(pal.wedge[t], pal.mid, 0.45);
    const cRim = mixc(pal.wedge[t], pal.rim, 0.65);
    const cEdge = mixc(pal.rim, pal.rimEdge, 0.55);
    mesh.tri(cT, mid[i + 1], mid[i], cIn);
    quadOut(mesh, [mid[i], mid[i + 1], rim[i + 1], rim[i]], [cMid, cMid, cEdge, cEdge], up);
    if (!lod) {
      // darker lower rim band + underside
      quadOut(mesh, [rim[i], rim[i + 1], rimLo[i + 1], rimLo[i]], [mixc(cEdge, pal.under, 0.45), mixc(cEdge, pal.under, 0.45), pal.under, pal.under], [Math.cos(a0 + (a1 - a0) * (i / n)), 0.3, Math.sin(a0 + (a1 - a0) * (i / n))]);
      mesh.tri(cB, midLo[i], midLo[i + 1], pal.under2);
      quadOut(mesh, [midLo[i], midLo[i + 1], rimLo[i + 1], rimLo[i]], [pal.under2, pal.under2, pal.under, pal.under], dn);
    }
  }
  if (!lod && veins) {
    // pale radial veins (raised thin strips) along every second wedge boundary
    for (let i = 1; i < n; i += 3) {
      const a = a0 + (a1 - a0) * (i / n); const ca = Math.cos(a), sa = Math.sin(a);
      const w = 0.012; const r0 = 0.12 * R, r1 = 0.9 * R;
      const pa = [ca * r0 - sa * w, R * 0.07, sa * r0 + ca * w], pb = [ca * r0 + sa * w, R * 0.07, sa * r0 - ca * w];
      const pc = [ca * r1 + sa * w, R * 0.035, sa * r1 - ca * w], pd = [ca * r1 - sa * w, R * 0.035, sa * r1 + ca * w];
      quadOut(mesh, [at(...pa), at(...pb), at(...pc), at(...pd)], [pal.vein, pal.vein, mixc(pal.vein, pal.rimEdge, 0.4), mixc(pal.vein, pal.rimEdge, 0.4)], up);
    }
  }
  if (!lod && stems) {
    // submerged stem curving down from the pad centre
    const pts = [at(0.02, -0.02, -0.02), at(0.06, -0.2, 0.04), at(0.02, -0.5, 0.08)];
    addTube(mesh, { points: pts, radii: [0.026, 0.022, 0.018], sides: 4, color: P.stem[seed % 3], colorFn: (l) => vary(P.stem[(l + seed) % 3], rnd, 0.08), cap: false });
  }
}

/** Water-lily blossom: 3 concentric rings of cupped petals + gold heart with stamens (or a closed bud). */
function waterLily(mesh, rnd, { x, y, z, size = 0.42, pal, bud = false, seed = 0 }) {
  const lod = LOD.simple;
  const c = [x, y, z];
  const petal = (ang, elevDeg, L, W, colBase, colMid, colTip) => {
    const a = ang, el = elevDeg * DEG;
    const d = [Math.sin(el) * Math.cos(a), Math.cos(el), Math.sin(el) * Math.sin(a)];
    const sd = [-Math.sin(a), 0, Math.cos(a)];
    const upv = [0, 1, 0];
    const B = vadd(c, vmul(d, 0.035));
    const S = vadd(vadd(c, vmul(d, L * 0.5)), vmul(sd, W * 0.5));
    const S2 = vsub(vadd(c, vmul(d, L * 0.5)), vmul(sd, W * 0.5));
    const M = vadd(vadd(c, vmul(d, L * 0.56)), vmul(upv, 0.03 * L));
    const T = vadd(vadd(c, vmul(d, L)), vmul(upv, 0.05 * Math.sin(el) * L));
    const tris = [[B, S, M, [colBase, colMid, colMid]], [S, T, M, [colMid, colTip, colMid]], [M, T, S2, [colMid, colTip, colMid]], [M, S2, B, [colMid, colMid, colBase]]];
    for (const [p0, p1, p2, cs] of tris) {
      mesh.tri(p0, p1, p2, cs);
      if (!lod) mesh.tri(p0, p2, p1, [scalec(cs[0], 0.86), scalec(cs[2], 0.86), scalec(cs[1], 0.86)]);
    }
  };
  if (bud) {
    // closed bud: 5 upright petals wrapped around the gold core
    const n = lod ? 3 : 5;
    for (let i = 0; i < n; i += 1) petal((i / n) * Math.PI * 2 + seed, 14 + 6 * (i % 2), size * 0.72, size * 0.44, pal.base, pal.mid, pal.deep);
    return;
  }
  const rings = lod ? [[6, 68, 1.0, 0.6]] : [[8, 74, 1.0, 0.62], [7, 48, 0.8, 0.56], [5, 24, 0.62, 0.5]];
  for (const [ri, [n, elev, lf, wf]] of rings.entries()) {
    for (let i = 0; i < n; i += 1) {
      const ang = (i / n) * Math.PI * 2 + ri * 0.4 + seed;
      const L = size * lf, W = size * wf * (elev > 60 ? 0.78 : 1.0);
      const cB = mixc(pal.base, pal.mid, 0.2 + 0.3 * ri / 2), cM = mixc(pal.mid, pal.tip, 0.25 + 0.35 * ri / 2), cT = mixc(pal.tip, ri === 2 ? pal.base : pal.deep, ri === 2 ? 0.35 : 0.1 + 0.15 * (i % 2));
      petal(ang, elev, L, W, cB, cM, cT);
    }
  }
  // gold heart: faceted disc + ring of stamens
  addLathe(mesh, { x, y: y + 0.02, z, profile: [[size * 0.2, 0], [size * 0.25, size * 0.08], [size * 0.2, size * 0.16], [size * 0.08, size * 0.2]], sides: 8, colFn: (t, u) => mixc(P.gold[(Math.round(u * 8) + Math.floor(t * 3)) % P.gold.length], P.gold[2], 0.25), capTop: true, capBottom: false });
  if (!lod) {
    const ns = 9;
    for (let i = 0; i < ns; i += 1) {
      const ang = (i / ns) * Math.PI * 2; const rr = size * 0.2;
      addSpike(mesh, { at: [x + Math.cos(ang) * rr, y + 0.09, z + Math.sin(ang) * rr], dir: [Math.cos(ang) * 0.5, 1, Math.sin(ang) * 0.5], len: size * 0.16, r: 0.014, sides: 4, color: vary(P.stamen, rnd, 0.08), cap: false });
    }
  }
}

/** Reed/cattail clump: curved slender blades, broad leaves, cattail stalks + brown seedheads, root tuft. */
function reedClump(mesh, rnd, { x, z, blades = 13, cattails = 2, height = 1.15, seed = 0, broad = 3, radius = 0.32, tuft = 3 }) {
  const lod = LOD.simple;
  const nb = lod ? 6 : blades;
  const baseY = -0.34;
  // slender blades: bent double-sided ribbon (2 segments)
  for (let b = 0; b < nb; b += 1) {
    const a = rnd() * Math.PI * 2; const rr = Math.sqrt(rnd()) * radius;
    const bx = x + Math.cos(a) * rr, bz = z + Math.sin(a) * rr;
    const h = height * (0.55 + 0.6 * rnd());
    const lean = 0.14 + 0.3 * rnd(); const la = a + (rnd() - 0.5) * 0.8;
    const dirx = Math.cos(la), dirz = Math.sin(la);
    const p0 = [bx, baseY, bz];
    const p1 = [bx + dirx * lean * h * 0.35, baseY + h * 0.58, bz + dirz * lean * h * 0.35];
    const p2 = [bx + dirx * lean * h * 0.95, baseY + h, bz + dirz * lean * h * 0.95];
    const sd = [-dirz, 0, dirx];
    const w0 = 0.045, w1 = 0.036, w2 = 0.008;
    const seg = (A, wa, B, wb, col0, col1) => {
      const pts = [vadd(A, vmul(sd, wa)), vsub(A, vmul(sd, wa)), vsub(B, vmul(sd, wb)), vadd(B, vmul(sd, wb))];
      mesh.quad(pts[0], pts[1], pts[2], pts[3], col0);
      if (!lod) mesh.quad(pts[0], pts[3], pts[2], pts[1], scalec(col0, 0.82));
      void col1;
    };
    const c0 = mixc(P.reed[1], P.reed[0], 0.4), c1 = vary(P.reed[2 + (b % 2)], rnd, 0.08), c2 = vary(P.reed[4], rnd, 0.08);
    seg(p0, w0, p1, w1, c0, c1);
    seg(p1, w1, p2, w2, c1, c2);
  }
  // broad flat leaves (3 segments, wider)
  if (!lod) for (let b = 0; b < broad; b += 1) {
    const a = rnd() * Math.PI * 2; const rr = Math.sqrt(rnd()) * radius * 0.8;
    const bx = x + Math.cos(a) * rr, bz = z + Math.sin(a) * rr;
    const h = height * (0.6 + 0.35 * rnd()); const la = a + (rnd() - 0.5) * 0.7; const dirx = Math.cos(la), dirz = Math.sin(la);
    const p0 = [bx, baseY, bz], p1 = [bx + dirx * h * 0.2, baseY + h * 0.45, bz + dirz * h * 0.2], p2 = [bx + dirx * h * 0.45, baseY + h * 0.8, bz + dirz * h * 0.45], p3 = [bx + dirx * h * 0.72, baseY + h, bz + dirz * h * 0.72];
    const sd = [-dirz, 0, dirx];
    const ws = [0.035, 0.075, 0.085, 0.02];
    for (let k = 0; k < 3; k += 1) {
      const A = k === 0 ? p0 : k === 1 ? p1 : p2, B = k === 0 ? p1 : k === 1 ? p2 : p3;
      const c0 = mixc(mixc(P.reed[1], P.reed[0], 0.3), P.reed[2 + (b % 2)], k / 3), c1 = mixc(P.reed[2 + (b % 2)], P.reed[4], (k + 1) / 3);
      const pts = [vadd(A, vmul(sd, ws[k])), vsub(A, vmul(sd, ws[k])), vsub(B, vmul(sd, ws[k + 1])), vadd(B, vmul(sd, ws[k + 1]))];
      quadOut(mesh, pts, [c0, c0, c1, c1], [0, 1, 0]);
      mesh.quad(pts[0], pts[3], pts[2], pts[1], [scalec(c0, 0.82), scalec(c1, 0.82), scalec(c1, 0.82), scalec(c0, 0.82)]);
    }
  }
  // cattails: slender stalk + brown cylindrical seedhead + pale spike tip
  const nc = lod ? 1 : cattails;
  for (let cI = 0; cI < nc; cI += 1) {
    const a = (cI / Math.max(1, nc)) * Math.PI * 2 + seed * 1.3 + rnd() * 0.5; const rr = radius * (0.25 + 0.5 * rnd());
    const bx = x + Math.cos(a) * rr, bz = z + Math.sin(a) * rr;
    const H = height * (1.12 + 0.35 * rnd()); const la = a + (rnd() - 0.5) * 0.4; const lean = 0.07 + 0.1 * rnd();
    const top = [bx + Math.cos(la) * lean * H, baseY + H, bz + Math.sin(la) * lean * H];
    const base = [bx, baseY, bz];
    const dir = vnorm(vsub(top, base));
    addTube(mesh, { points: [base, [bx + Math.cos(la) * lean * H * 0.5, baseY + H * 0.5, bz + Math.sin(la) * lean * H * 0.5], top], radii: [0.022, 0.018, 0.014], sides: lod ? 3 : 4, color: P.catStalk[0], colorFn: (l) => vary(P.catStalk[l === 0 ? 0 : 1 + (cI % 2)], rnd, 0.08), cap: false });
    // seedhead sits 0.22 m below the stalk tip
    const headC = vadd(top, vmul(dir, -0.2));
    const Mh = basisFromYLocal(dir);
    const hl = 0.24 + 0.06 * rnd();
    const tmp = new ColourMesh();
    addLathe(tmp, { profile: [[0.018, -hl / 2], [0.05, -hl * 0.38], [0.056, 0], [0.05, hl * 0.38], [0.018, hl / 2]], sides: lod ? 4 : 6, colFn: (t, u) => vary(mixc(P.catHead[(Math.round(u * 6) + cI) % 3], P.catHead[3], 0.15 + 0.2 * (t < 0.3 ? 1 : 0)), rnd, 0.08), capTop: true, capBottom: true });
    xformIntoLocal(mesh, tmp, Mh, headC);
    addSpike(mesh, { at: top, dir, len: 0.16, r: 0.014, sides: 4, color: P.catTip, cap: false });
  }
  // root tuft at / just under the surface (dark green collar blobs + short blades)
  const nr = lod ? 1 : tuft;
  for (let q = 0; q < nr; q += 1) {
    const a = q * 2.1 + seed; const rr = radius * 0.3 * q;
    addBlob(mesh, { center: [x + Math.cos(a) * rr, -0.05 + 0.03 * q, z + Math.sin(a) * rr], radii: [0.2 - 0.03 * q, 0.12, 0.18 - 0.03 * q], seg: 6, rings: 3, color: vary(P.root[q % 3], rnd, 0.1), colorFn: (c, n) => scalec(vary(P.root[q % 3], rnd, 0.06), 0.8 + 0.3 * clamp01(n[1] * 0.5 + 0.5)) });
  }
  if (!lod) for (let q = 0; q < 5; q += 1) {
    const a = rnd() * Math.PI * 2; const rr = radius * (0.3 + 0.8 * rnd());
    addSpike(mesh, { at: [x + Math.cos(a) * rr, -0.14, z + Math.sin(a) * rr], dir: [Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4], len: 0.25 + 0.2 * rnd(), r: 0.03, sides: 4, color: vary(P.reed[1], rnd, 0.1), cap: false });
  }
}

function basisFromYLocal(w) {
  const wy = vnorm(w); const rr = Math.abs(vdot(wy, [0, 1, 0])) > 0.95 ? [1, 0, 0] : [0, 1, 0];
  const u = vnorm(vcross(wy, rr)); const v = vcross(wy, u);
  return [[v[0], wy[0], u[0]], [v[1], wy[1], u[1]], [v[2], wy[2], u[2]]];
}
function xformIntoLocal(dst, src, B, offset) {
  for (const t of src.tris) {
    const v = t.v.map((p) => vadd(applyBasis(B, p), offset));
    const n = vnorm(vcross(vsub(v[1], v[0]), vsub(v[2], v[0])));
    dst.tris.push({ v, n: [n, n, n], c: t.c });
  }
}

export function buildLilyCluster(lod) {
  const rnd = rng(7341);
  const vcol = new ColourMesh();

  // ── REED / CATTAIL CLUMPS behind and beside the lily pads (rooted under water at y ≈ -0.34)
  reedClump(vcol, rnd, { x: -1.55, z: -1.15, blades: 14, cattails: 3, height: 1.28, seed: 1, broad: 3, radius: 0.34 });
  reedClump(vcol, rnd, { x: 1.02, z: -1.55, blades: 12, cattails: 2, height: 1.08, seed: 4, broad: 3, radius: 0.3 });
  reedClump(vcol, rnd, { x: 1.86, z: 0.28, blades: 10, cattails: 2, height: 0.92, seed: 7, broad: 2, radius: 0.26 });
  if (!lod) reedClump(vcol, rnd, { x: -1.72, z: 0.78, blades: 5, cattails: 0, height: 0.62, seed: 9, broad: 1, radius: 0.2, tuft: 2 });

  // ── LILY PADS: 9 notched discs in 4 palettes, varied size / tilt / notch direction
  const pads = [
    { x: -0.72, z: -0.3, R: 0.62, pal: P.pads.A, notchDeg: 25, tilt: [2.5, -2], seed: 1, y: 0.04, veins: true },
    { x: 0.28, z: -0.86, R: 0.54, pal: P.pads.B, notchDeg: 195, tilt: [-2, 2], seed: 2, y: 0.034, veins: true },
    { x: 0.95, z: -0.08, R: 0.58, pal: P.pads.C, notchDeg: 305, tilt: [1.5, 3], seed: 3, y: 0.042, veins: true },
    { x: -0.18, z: 0.42, R: 0.5, pal: P.pads.D, notchDeg: 115, tilt: [-3, -1.5], seed: 4, y: 0.05, veins: true },
    { x: -1.2, z: 0.5, R: 0.42, pal: P.pads.B, notchDeg: 250, tilt: [2, 2], seed: 5, y: 0.032, veins: false },
    { x: 0.45, z: 0.78, R: 0.46, pal: P.pads.A, notchDeg: 65, tilt: [-1.5, 2.5], seed: 6, y: 0.044, veins: true },
    { x: 1.56, z: 0.74, R: 0.38, pal: P.pads.C, notchDeg: 150, tilt: [2.5, -2.5], seed: 7, y: 0.032, veins: false },
    { x: -0.5, z: -1.28, R: 0.4, pal: P.pads.D, notchDeg: 330, tilt: [-2, -2], seed: 8, y: 0.034, veins: false },
    { x: 1.34, z: -1.02, R: 0.31, pal: P.pads.A, notchDeg: 80, tilt: [2, -3], seed: 9, y: 0.03, veins: false },
  ];
  for (const pd of pads) lilyPad(vcol, rnd, { ...pd, stems: pd.seed <= 6 });
  // one tiny half-sunk young pad + a floating pad just underwater edge
  if (!lod) lilyPad(vcol, rnd, { x: -1.55, z: -0.25, R: 0.2, y: 0.02, notchDeg: 40, tilt: [8, 10], pal: P.pads.C, seed: 11, stems: false, veins: false });

  // ── WATER-LILY FLOWERS on three pads + one closed bud
  waterLily(vcol, rnd, { x: -0.66, y: 0.055, z: -0.22, size: 0.46, pal: P.flowerPink, seed: 0.3 });
  waterLily(vcol, rnd, { x: 0.9, y: 0.06, z: -0.02, size: 0.42, pal: P.flowerWhite, seed: 1.7 });
  waterLily(vcol, rnd, { x: -0.12, y: 0.065, z: 0.46, size: 0.4, pal: P.flowerPale, seed: 2.9 });
  waterLily(vcol, rnd, { x: 0.5, y: 0.06, z: 0.84, size: 0.3, pal: P.flowerPink, bud: true, seed: 0.9 });
  // lily bud stalks peeking near the pads
  if (!lod) for (const [bx, bz, h, c] of [[1.45, 0.42, 0.36, P.flowerPink], [-1.05, -0.5, 0.3, P.flowerWhite]]) {
    addTube(vcol, { points: [[bx, -0.35, bz], [bx + 0.04, -0.08, bz + 0.03], [bx + 0.06, h, bz + 0.05]], radii: [0.014, 0.014, 0.012], sides: 4, color: P.stem[0], cap: false });
    addBlob(vcol, { center: [bx + 0.06, h + 0.08, bz + 0.05], radii: [0.055, 0.11, 0.055], seg: 5, rings: 3, color: mixc(c.base, c.tip, 0.55) });
  }

  const colliders = [
    { center: [-1.55, -0.15, -1.15], size: [1.45, 0.85, 1.25], label: 'reed_bed' },
  ];
  return { vcol, colliders };
}

export const DEF = {
  key: 'lily', id: 'lily_reed_cluster', rootName: 'LilyReedCluster', kind: 'water_prop',
  name: 'Lily Pad & Reed Cluster',
  budget: 3500, lodDist: 45,
  build: buildLilyCluster,
  meta: {
    region_tag: 'SUNLIT_WILDS', placement: 'shallow ponds, inlets and calm shoreline water; floats at WATER_Y = -2.0 (y = 0 is the surface)',
    footprint: { width: 4.9, depth: 3.6, note: 'lily pads out to r ~1.9 m; reed clumps at (-1.55,-1.15), (1.02,-1.55), (1.86,0.28) and small tuft (-1.72,0.78)' },
    silhouette_note: 'flat mosaic of 10 notched lily pads in green/teal/yellow-green/olive with pale radial veins, 3 open pink/white water-lily blossoms with gold hearts + 1 bud + 2 bud stalks, and 4 reed/cattail clumps (up to 1.5 m) with brown seedheads',
    waterline_story: 'pads float at y +0.03..+0.06 with darker submerged rims and stems to -0.5 m; reeds root at -0.34 m with dark green base collars',
    colliders_note: '1 box collider around the largest reed bed root (top y = +0.28, low enough to step over). All pads, flowers, stems, cattails are non-colliding decoration.',
    swim_through: ['lily pads', 'flowers', 'stems', 'cattail stalks', 'remaining reed clumps'],
    lod_note: 'LOD1 authored: 7-wedge pads without undersides/veins/stems, flowers = single ring of 6 petals, reeds = 6 single-sided blades + 1 cattail per clump',
  },
};
