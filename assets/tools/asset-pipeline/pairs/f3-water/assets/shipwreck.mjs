// shipwreck.mjs — half-sunk broken wooden fishing boat (waterline y = 0, ~9.5 m long).
// Local "boat frame" (x bow+, z starboard+, y up) is built into a scratch mesh and tipped into the
// water by ONE basis (pitch 11° bow-up, roll 24° onto starboard, yaw 20°), then every hull-attached
// detail (sails, ropes, kelp, barnacles) is anchored in world space through B(local point).
import {
  ColourMesh, LOD, hex, mixc, scalec, clamp01, smooth, vary, linearPalette, axisAngle, xformInto,
  addBox, addBeam, addBlob, addSpike, addTube, addLathe, addRing, addPost, addRock,
  addPatina, barnacleCluster, seaweedStrand, rng, hash3, DEG, eulerBasis, applyBasis, mulBasis,
  vadd, vsub, vmul, vcross, vdot, vnorm, vlen, vlerp, rotYbasis,
} from '../lib_water.mjs';

export const PAL = {
  wood: ['#8a6a48', '#7a5c3e', '#9a7750', '#6b4f36', '#8f6f4b', '#a5825a'],
  hullTop: ['#5c7f86', '#6a8c8c', '#b08a4a', '#8a6a45'],
  weather: '#8f8a7a', woodDark: '#3c2c20', woodInner: '#5a4430', woodEnd: '#c9a878', tar: '#372e27',
  rib: ['#6b5138', '#5e4832', '#7a5f42'], keel: '#4a3828', mast: ['#8a6844', '#7a5a3a', '#9a7850'],
  iron: ['#3a3b42', '#55565f', '#2c2d33', '#6e5040'], rust: '#7a4d34',
  sail: { canvas: ['#d9d0b8', '#c9bfa4', '#e2dbc6', '#b9ae92'], stripe: '#b07f3c', stain: '#7d9187', dark: '#6f6858' },
  rope: ['#c9b07a', '#a88f5e', '#dcc696', '#8a744c'],
  crate: ['#9a7648', '#85633b', '#a8845a', '#6f5232'], barrel: ['#8a5f3a', '#77502f', '#9a6d44', '#684528'],
  algaeCols: ['#3f6b45', '#5a8a4a', '#2f5747', '#74a052', '#27473e'],
  water: '#1f3a41', waterHi: '#4a7b7c',
};
const { sail: _sail, ...PAL_FLAT } = PAL;
const P = linearPalette(PAL_FLAT);
P.sail = linearPalette(_sail);

const B_KEYS = [[-1, 0.80], [-0.82, 1.10], [-0.6, 1.32], [-0.35, 1.46], [-0.1, 1.50], [0.15, 1.46], [0.4, 1.32], [0.62, 1.08], [0.8, 0.80], [0.93, 0.48], [1.0, 0.07]];
const K_KEYS = [[-1, -0.10], [-0.82, -0.38], [-0.6, -0.56], [-0.35, -0.66], [-0.1, -0.70], [0.15, -0.70], [0.4, -0.66], [0.62, -0.54], [0.8, -0.34], [0.93, 0.0], [1.0, 0.62]];
const S_KEYS = [[-1, 1.12], [-0.82, 0.86], [-0.6, 0.76], [-0.35, 0.72], [-0.1, 0.72], [0.15, 0.76], [0.4, 0.84], [0.62, 0.98], [0.8, 1.20], [0.93, 1.55], [1.0, 2.18]];

function keyLerp(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i + 1 < keys.length; i += 1) {
    const [t0, v0] = keys[i], [t1, v1] = keys[i + 1];
    if (t <= t1) return v0 + (v1 - v0) * ((t - t0) / (t1 - t0));
  }
  return keys[keys.length - 1][1];
}
const tOfX = (x) => Math.max(-1, Math.min(1, x / 4.15));
const xOfT = (t) => t * 4.15;
const beamAt = (t) => keyLerp(B_KEYS, t);
const sheerAt = (t) => keyLerp(S_KEYS, t);
const keelAt = (t) => keyLerp(K_KEYS, t);

/** Local hull section point: t along length -1..1, side ±1, s 0 keel → 1 gunwale. */
function hullSec(t, side, s) {
  const b = beamAt(t), k = keelAt(t), sh = sheerAt(t);
  const sc = Math.max(0, Math.min(1, s));
  const y = k + (sh - k) * (0.5 * Math.pow(sc, 2.2) + 0.5 * Math.pow(sc, 1.15));
  const z = side * b * Math.pow(Math.sin(sc * Math.PI / 2), 0.8);
  return [xOfT(t), y, z];
}

function quadFacing(mesh, a, b, c, d, col, out) {
  const n = vcross(vsub(b, a), vsub(c, a));
  if (vdot(n, out) < 0) mesh.quad(a, d, c, b, col); else mesh.quad(a, b, c, d, col);
}

/** Curved boat frame rib: rectangular-section strip along local point list. */
function rib(mesh, pts, rnd, colors, hw, thick, side) {
  const n = pts.length;
  const normals = pts.map((p, k) => {
    const a = pts[Math.max(0, k - 1)], b = pts[Math.min(n - 1, k + 1)];
    const ty = b[1] - a[1], tz = b[2] - a[2];
    let ny = -tz, nz = ty;
    if (nz * (-side) < 0) { ny = -ny; nz = -nz; }
    const l = Math.hypot(ny, nz) || 1;
    return [0, ny / l, nz / l];
  });
  for (let k = 0; k + 1 < n; k += 1) {
    const P0 = pts[k], P1 = pts[k + 1], N0 = normals[k], N1 = normals[k + 1];
    const oL0 = [P0[0] - hw, P0[1], P0[2]], oR0 = [P0[0] + hw, P0[1], P0[2]];
    const oL1 = [P1[0] - hw, P1[1], P1[2]], oR1 = [P1[0] + hw, P1[1], P1[2]];
    const iL0 = vadd(oL0, vmul(N0, thick)), iR0 = vadd(oR0, vmul(N0, thick));
    const iL1 = vadd(oL1, vmul(N1, thick)), iR1 = vadd(oR1, vmul(N1, thick));
    const c = vary(colors[k % colors.length], rnd, 0.09);
    const Nin = vnorm(vadd(N0, N1)); const Nout = vmul(Nin, -1);
    quadFacing(mesh, iL0, iR0, iR1, iL1, vary(c, rnd, 0.05), Nin);
    quadFacing(mesh, oL0, oL1, oR1, oR0, scalec(c, 0.72), Nout);
    quadFacing(mesh, oL0, oL1, iL1, iL0, scalec(c, 0.84), [-1, 0, 0]);
    quadFacing(mesh, oR0, iR0, iR1, oR1, scalec(c, 0.84), [1, 0, 0]);
  }
}

const sagPts = (a, b, sag, n) => Array.from({ length: n + 1 }, (_, k) => { const t = k / n; const p = vlerp(a, b, t); p[1] -= sag * 4 * t * (1 - t); return p; });

function rope(mesh, pts, r, rnd, sides = 5) {
  addTube(mesh, { points: pts, radii: r, sides, color: P.rope[0], colorFn: (l, i) => vary(P.rope[(l + (i % 2)) % P.rope.length], rnd, 0.09), cap: true });
}

/** Tattered double-sided cloth strip hanging straight down in WORLD space from `top`. */
function clothStrip(mesh, rnd, { top, sideDir, width, len, billow = 0.18, segs = 5, ragged = true, phase = 0 }) {
  const sd = vnorm(sideDir);
  const un = vnorm([sd[0], 0, sd[2]]);
  const nrm = vcross(un, [0, 1, 0]);
  const rows = [];
  for (let k = 0; k <= segs; k += 1) {
    const t = k / segs;
    const blow = Math.sin(t * 2.9 + phase) * billow * t + Math.sin(t * 6.1 + phase * 1.7) * billow * 0.28 * t;
    let c = [top[0] + un[0] * blow + nrm[0] * 0, top[1] - len * t, top[2] + un[2] * blow];
    let hw = width * 0.5 * (1 - 0.16 * t) * (1 + (hash3(k, phase, 5) - 0.5) * 0.22);
    if (k === segs) { hw = width * 0.07; c = vadd(c, vmul(sd, (hash3(phase, 3, 1) - 0.5) * width * 0.55)); }
    const off = k > 0 && k < segs ? (hash3(k, phase, 9) - 0.5) * width * 0.18 : 0;
    rows.push({ L: vadd(c, vmul(sd, hw + off * 0.5)), R: vadd(c, vmul(sd, -(hw - off * 0.5))) });
  }
  for (let k = 0; k < segs; k += 1) {
    const t = (k + 0.5) / segs;
    let col;
    if (t < 0.44) col = P.sail.canvas[(k + Math.round(phase * 2)) % P.sail.canvas.length];
    else if (t < 0.64) col = mixc(P.sail.stripe, P.sail.canvas[1], 0.2 + 0.3 * hash3(k, phase, 1));
    else col = mixc(P.sail.stain, P.sail.canvas[2], 0.3 + 0.45 * hash3(k, phase, 2));
    col = vary(col, rnd, 0.07);
    const A = rows[k].L, B = rows[k].R, C = rows[k + 1].R, D = rows[k + 1].L;
    mesh.quad(A, B, C, D, col);
    mesh.quad(A, D, C, B, scalec(mixc(col, P.sail.dark, 0.16), 0.9));
  }
}

/** Broken crate from slats + corner posts (cheap boxes, bevelled posts) built into a scratch mesh. */
function crateMesh(src, rnd, s = 0.82) {
  const h = s / 2, p = s * 0.075;
  const tone = () => vary(P.crate[Math.floor(rnd() * P.crate.length)], rnd, 0.08);
  // bottom
  addBox(src, { center: [0, -h + 0.035, 0], size: [s, 0.07, s], bevel: 0.015, color: tone(), edgeColor: (b) => scalec(b, 1.2) });
  // corner posts
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) addBox(src, { center: [sx * (h - p), 0, sz * (h - p)], size: [p * 1.45, s, p * 1.45], bevel: 0.02, color: vary(P.crate[3], rnd, 0.08) });
  // horizontal slats on 4 sides (top row partly missing so the inside reads dark)
  const rowsY = [-h + 0.16, -h + 0.36, -h + 0.56, h - 0.11];
  for (const [ax, sg] of [[0, -1], [0, 1], [2, -1], [2, 1]]) {
    for (let r = 0; r < rowsY.length; r += 1) {
      const skip = (ax === 0 && sg > 0 && r >= 2) || (ax === 2 && sg < 0 && r === 3);
      if (skip) continue;
      const jit = (hash3(r, ax, sg + 5) - 0.5) * 0.04;
      const c = [0, rowsY[r], 0]; c[ax] = sg * (h - 0.012);
      const size = ax === 0 ? [0.04, 0.15, s - p] : [s - p, 0.15, 0.04];
      addBox(src, { center: c, size, bevel: 0, color: tone(), basis: eulerBasis([0, 0, jit * (ax === 2 ? 90 : 0)]) });
    }
  }
  // diagonal brace on the back side + one loose lid slat leaning on top
  addBox(src, { center: [0, 0.02, -(h + 0.012)], size: [s * 1.15, 0.11, 0.035], bevel: 0, color: vary(P.crate[1], rnd, 0.08), basis: eulerBasis([0, 0, 38]) });
  addBox(src, { center: [h * 0.45, h + 0.06, 0.05], size: [s * 0.82, 0.05, s * 0.42], bevel: 0, color: tone(), basis: eulerBasis([-22, 14, 8]) });
  // iron corner strap on one corner
  addBox(src, { center: [h - p, h - 0.2, h - p + 0.012], size: [p * 1.9, 0.07, 0.03], bevel: 0, color: P.iron[3] });
}

/** Bulged barrel (lathe staves + iron hoops + recessed head) built into a scratch mesh. */
function barrelMesh(src, rnd, { r = 0.35, h = 0.9, popHoops = true } = {}) {
  addLathe(src, {
    profile: [[r * 0.8, -h / 2], [r * 0.95, -h * 0.3], [r * 1.05, 0], [r * 0.95, h * 0.3], [r * 0.8, h / 2]], sides: 10,
    colFn: (t, u) => vary(P.barrel[(Math.round(u * 10) + Math.floor(t * 4)) % P.barrel.length], rnd, 0.08), capTop: false, capBottom: true,
  });
  for (const [hy, hr, col] of [[-h * 0.32, r * 0.975, P.iron[0]], [h * 0.02, r * 1.065, P.iron[1]], [h * 0.32, r * 0.975, P.rust]]) {
    addLathe(src, { profile: [[hr + 0.018, hy - 0.035], [hr + 0.022, hy], [hr + 0.018, hy + 0.035]], sides: 10, colFn: (t) => vary(col, rnd, 0.08), capTop: false, capBottom: false });
  }
  // recessed head with inner rim + 2 lid planks
  addLathe(src, { profile: [[r * 0.76, h / 2 - 0.045], [r * 0.79, h / 2 - 0.01], [r * 0.72, h / 2], [0.02, h / 2 - 0.01]], sides: 10, colFn: (t) => mixc(P.barrel[1], P.woodDark, 0.25 + 0.2 * (t > 0.5 ? 1 : 0)), capTop: false, capBottom: false });
  if (popHoops) {
    // one sprung hoop tilted off the barrel + bung plug
    addLathe(src, { profile: [[r * 0.99, -0.035], [r * 1.01, 0], [r * 0.99, 0.035]], sides: 10, colFn: () => vary(P.iron[2], rnd, 0.08), capTop: false, capBottom: false });
  }
  addBox(src, { center: [r * 0.26, h / 2 + 0.008, 0.05], size: [0.09, 0.05, 0.09], bevel: 0.012, color: P.woodEnd });
}

export function buildShipwreck(lod) {
  const rnd = rng(7301);
  const vcol = new ColourMesh();
  const hull = new ColourMesh();
  const ROLL = 24, PITCH = 11, YAW = 20;
  const M = mulBasis(rotYbasis(YAW), mulBasis(eulerBasis([ROLL, 0, 0]), eulerBasis([0, 0, PITCH])));
  const OFF = [0.0, -0.30, 0.0];
  const B = (x, y, z) => vadd(applyBasis(M, [x, y, z]), OFF);
  const hullW = (t, side, s) => { const p = hullSec(t, side, s); return B(p[0], p[1], p[2]); };

  // ═════════════════════════════════════════════════════════════════════════════════════════════
  // 1. PLANKED HULL SHELL — pre-war fishing boat: tarred bottom, oak strakes, faded teal/ochre sheer
  // ═════════════════════════════════════════════════════════════════════════════════════════════
  const NST = lod ? 8 : 14;
  const S_LIST = [0, 0.2, 0.42, 0.65, 0.85, 1.0];
  const NSTK = S_LIST.length - 1;
  const tOf = (i) => -1 + (2 * i) / (NST - 1);
  // holes: big breach on the HIGH (port) side amidships → ribs + interior + bilge water read clearly;
  // smaller sprung / shot-through holes on the low starboard bow and quarter.
  const plankOK = (side, i, k) => {
    const t = tOf(i);
    if (side < 0) {
      if (t > -0.45 && t < 0.24 && (k === 2 || (k === 1 && t > -0.26) || (k === 3 && t > -0.12))) return false;
      if (t > 0.3 && t < 0.54 && k === 0) return false;
      if (t > 0.62 && t < 0.8 && k === 1) return false;
      if (t < -0.74 && k === 4) return false;
    } else {
      if (t > 0.28 && t < 0.56 && (k === 2 || k === 3)) return false;
      if (t < -0.64 && k >= 3) return false;
      if (t > -0.36 && t < -0.2 && k === 0) return false;
      if (t > -0.5 && t < -0.3 && k === 4) return false;
    }
    return true;
  };
  const strakeCol = (k, i, side) => {
    if (k === 4) {
      const h = hash3(i, 3, side + 6);
      if (h > 0.62) return mixc(P.hullTop[0], P.weather, 0.35);
      if (h > 0.3) return mixc(P.hullTop[1], P.wood[2], 0.25);
      return h > 0.16 ? P.hullTop[2] : P.hullTop[3];
    }
    if (k === 0) return mixc(P.tar, P.wood[3], 0.38);
    return P.wood[(k + i * 2 + (side > 0 ? 1 : 0)) % 5];
  };
  const inset = (p, side) => [p[0], p[1] - 0.055, p[2] - side * 0.05];

  for (let i = 0; i + 1 < NST; i += 1) {
    const t0 = tOf(i), t1 = tOf(i + 1);
    for (const side of [-1, 1]) {
      for (let k = 0; k < NSTK; k += 1) {
        const ok0 = plankOK(side, i, k), ok1 = plankOK(side, i + 1, k);
        if (!ok0 && !ok1) continue;
        if (lod && k === 0 && i % 2 === 1) continue; // LOD1: cheaper bottom
        const s0 = S_LIST[k] + 0.012, s1 = S_LIST[k + 1] - 0.012;
        const spans = [];
        let brokenAt = null; // local x of ragged cut
        if (ok0 && ok1) spans.push([t0, t1]);
        else if (ok0) { const tb = t0 + (t1 - t0) * (0.42 + 0.3 * hash3(i, k, side + 3)); spans.push([t0, tb]); brokenAt = { t: tb, sign: 1 }; }
        else { const ta = t0 + (t1 - t0) * (0.3 + 0.28 * hash3(i, k, side + 7)); spans.push([ta, t1]); brokenAt = { t: ta, sign: -1 }; }
        for (const [ta, tb] of spans) {
          const A0 = hullSec(ta, side, s0), A1 = hullSec(tb, side, s0), B1 = hullSec(tb, side, s1), B0 = hullSec(ta, side, s1);
          const base = strakeCol(k, i, side);
          const wear = 0.22 * hash3(i * 3 + k, side + 2, 5);
          const cOut = vary(mixc(base, P.weather, wear), rnd, 0.07);
          quadFacing(hull, A0, A1, B1, B0, cOut, [0, 0.15, side]);
          if (lod) continue;
          const cIn = scalec(mixc(cOut, P.woodInner, 0.55), 0.8);
          quadFacing(hull, inset(A0, side), inset(A1, side), inset(B1, side), inset(B0, side), cIn, [0, 0.1, -side]);
          if (brokenAt) {
            const tc = brokenAt.t;
            const E0 = hullSec(tc, side, s0), E1 = hullSec(tc, side, s1);
            quadFacing(hull, E0, E1, inset(E1, side), inset(E0, side), P.woodEnd, [brokenAt.sign, 0, 0]);
            // 2 splinters poking out of the broken plank end (boat-local x)
            for (let q = 0; q < 2; q += 1) {
              const sp = hullSec(tc, side, s0 + (s1 - s0) * (0.3 + 0.45 * q));
              addSpike(hull, { at: sp, dir: [brokenAt.sign * (0.8 + rnd() * 0.5), 0.15 * (rnd() - 0.5), side * 0.25], len: 0.16 + rnd() * 0.2, r: 0.032, sides: 4, color: vary(P.woodEnd, rnd, 0.1), cap: false });
            }
          }
        }
      }
    }
  }

  // ═════════════════════════════════════════════════════════════════════════════════════════════
  // 2. RIBS (exposed frames through the breach, rib heads proud at the gunwale) + keel/stem/stern
  // ═════════════════════════════════════════════════════════════════════════════════════════════
  const RIB_S = lod ? [0.03, 0.52, 1.03] : [0.02, 0.26, 0.52, 0.78, 1.03];
  for (let i = 0; i < NST; i += (lod ? 2 : 1)) {
    const t = tOf(i);
    for (const side of [-1, 1]) {
      const pts = RIB_S.map((s) => {
        const p = hullSec(t, side, Math.min(1, s));
        const ext = s > 1 ? 0.05 + 0.13 * (hash3(i, side + 5, 2) > 0.45 ? 1 : 0) : 0;
        return [xOfT(t), p[1] - (s > 1 ? 0 : 0.045) + ext, p[2] - side * (s > 1 ? 0.02 : 0.05)];
      });
      rib(hull, pts, rnd, P.rib, lod ? 0.055 : 0.045, 0.07, side);
    }
  }
  // keel
  const nK = lod ? 4 : 8;
  for (let k = 0; k < nK; k += 1) {
    const ta = -1 + (2 * k) / nK, tb = -1 + (2 * (k + 1)) / nK;
    addBeam(hull, { from: [xOfT(ta), keelAt(ta) - 0.05, 0], to: [xOfT(tb), keelAt(tb) - 0.05, 0], width: 0.16, height: 0.24, bevel: 0.03, color: mixc(P.keel, P.tar, 0.4) });
  }
  // stem post sweeping up to the tall prow + carved prow head
  const stemPts = [
    [xOfT(0.86), keelAt(0.86) - 0.02, 0], [xOfT(0.95), keelAt(0.95) + 0.08, 0], [xOfT(1.0), sheerAt(1.0) - 0.05, 0],
    [xOfT(1.0) + 0.14, sheerAt(1.0) + 0.30, 0], [xOfT(1.0) + 0.44, sheerAt(1.0) + 0.56, 0],
  ];
  for (let k = 0; k + 1 < stemPts.length; k += 1) addBeam(hull, { from: stemPts[k], to: stemPts[k + 1], width: 0.17, height: 0.25, bevel: 0.035, color: mixc(P.keel, P.wood[2], 0.35 + 0.2 * k) });
  addBlob(hull, { center: [stemPts[4][0] + 0.06, stemPts[4][1] + 0.05, 0], radii: [0.2, 0.17, 0.16], seg: 6, rings: 4, color: mixc(P.wood[2], P.hullTop[2], 0.45) });
  addSpike(hull, { at: [stemPts[4][0] + 0.14, stemPts[4][1] + 0.12, 0], dir: [0.6, 0.55, 0], len: 0.34, r: 0.085, sides: 5, color: P.woodEnd, cap: false });
  // stern post + rudder blade on stern quarter with iron straps + tiller
  addBeam(hull, { from: [-4.1, -0.12, 0], to: [-4.2, 1.95, 0], width: 0.19, height: 0.25, bevel: 0.035, color: P.wood[3] });
  addBlob(hull, { center: [-4.22, 2.06, 0], radii: [0.17, 0.15, 0.15], seg: 6, rings: 3, color: P.wood[2] });
  addBox(hull, { center: [-4.36, 0.42, 0.16], size: [0.09, 1.6, 0.62], bevel: 0.03, color: (f) => (f.axis === 2 && f.s === 1 ? mixc(P.wood[3], P.tar, 0.4) : P.wood[3]) });
  for (const ry of [-0.2, 0.55, 1.05]) addBox(hull, { center: [-4.33, ry, 0.16], size: [0.12, 0.09, 0.68], bevel: 0.015, color: ry > 0 ? P.iron[0] : P.rust });
  addBeam(hull, { from: [-4.2, 1.62, 0], to: [-3.42, 1.68, 0.02], width: 0.075, height: 0.085, bevel: 0.02, color: P.wood[2] });
  // transom: 4 horizontal boards + broken top corner + iron straps
  const trB = beamAt(-1);
  for (let k = 0; k < 4; k += 1) {
    const y0 = 0.06 + k * 0.265;
    const wdt = (trB * 2) * (1.02 - 0.07 * k);
    const broken = k === 3;
    if (broken) {
      addBox(hull, { center: [-4.12, y0 + 0.06, -trB * 0.42], size: [0.085, 0.25, trB * 0.92], bevel: 0.02, color: vary(P.wood[4], rnd, 0.07) });
    } else {
      addBox(hull, { center: [-4.12, y0 + 0.06, 0], size: [0.085, 0.25, wdt], bevel: 0.022, color: (f) => vary(k === 0 ? mixc(P.tar, P.wood[3], 0.4) : P.wood[(k + 1) % 5], rnd, 0.06) });
    }
  }
  for (const s of [-1, 1]) addBox(hull, { center: [-4.16, 0.6, s * (trB - 0.12)], size: [0.07, 1.05, 0.14], bevel: 0.02, color: P.wood[3] });
  if (!lod) for (const ry of [0.38, 0.95]) addBox(hull, { center: [-4.175, ry, 0], size: [0.045, 0.09, trB * 1.9], bevel: 0.012, color: ry < 0.5 ? P.rust : P.iron[0] });

  // ═════════════════════════════════════════════════════════════════════════════════════════════
  // 3. GUNWALE CAP RAILS + INNER SHEER CLAMP (sprung gaps, jagged ends) + THWARTS + KNEES
  // ═════════════════════════════════════════════════════════════════════════════════════════════
  const railGap = (side, t) => (side < 0 ? (t > 0.36 && t < 0.6) : (t > -0.48 && t < -0.26));
  const G = (t, side, dy = 0.045) => [xOfT(t), sheerAt(t) + dy, side * (beamAt(t) + 0.015)];
  const nR = lod ? 4 : 8;
  for (const side of [-1, 1]) {
    for (let k = 0; k < nR; k += 1) {
      const ta = -1 + (2 * k) / nR, tb = -1 + (2 * (k + 1)) / nR, tm = (ta + tb) / 2;
      if (railGap(side, tm)) {
        if (!lod) {
          // dangling splintered rail stub at the gap edge
          addBeam(hull, { from: G(ta, side), to: [xOfT(ta) + (side < 0 ? -0.12 : 0.1), sheerAt(ta) - 0.02, side * (beamAt(ta) + 0.06)], width: 0.14, height: 0.1, bevel: 0.02, color: mixc(P.hullTop[1], P.weather, 0.4) });
          addSpike(hull, { at: G(tb, side), dir: [side < 0 ? 0.2 : -0.2, -0.25, side * 0.9], len: 0.42, r: 0.06, sides: 4, color: P.woodEnd, cap: false });
        }
        continue;
      }
      addBeam(hull, { from: G(ta, side), to: G(tb, side), width: 0.155, height: 0.11, bevel: 0.025, color: vary(mixc(P.hullTop[(k + (side > 0 ? 1 : 0)) % 2], P.weather, 0.3), rnd, 0.08) });
    }
    if (!lod) {
      // inner sheer clamp (dark stringer under the rail, skipped at breach)
      for (let k = 0; k < 6; k += 1) {
        const ta = -1 + (2 * k) / 6, tb = -1 + (2 * (k + 1)) / 6, tm = (ta + tb) / 2;
        if (side < 0 && tm > -0.45 && tm < 0.25) continue;
        addBeam(hull, { from: [xOfT(ta), sheerAt(ta) - 0.14, side * (beamAt(ta) - 0.085)], to: [xOfT(tb), sheerAt(tb) - 0.14, side * (beamAt(tb) - 0.085)], width: 0.085, height: 0.11, bevel: 0.018, color: P.woodDark });
      }
    }
  }
  // thwarts (benches) — aft bench broken on the starboard end, mast partner bench split around mast
  const benchY = (t) => (sheerAt(t) - 0.34);
  if (!lod) {
    // aft bench: port half intact, starboard half snapped short
    addBox(hull, { center: [-1.32, 0.36, -0.78], size: [0.34, 0.075, 1.28], bevel: 0.022, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(P.wood[2], P.weather, 0.35) : vary(P.wood[1], rnd, 0.08)) });
    addBox(hull, { center: [-1.32, 0.36, 0.88], size: [0.34, 0.075, 0.76], bevel: 0.022, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(P.wood[2], P.weather, 0.3) : vary(P.wood[3], rnd, 0.08)), basis: eulerBasis([0, 0, -3]) });
    for (let q = 0; q < 3; q += 1) addSpike(hull, { at: [-1.32, 0.36, 1.26], dir: [0.25 * (q - 1), 0.05, 0.9], len: 0.2 + 0.1 * q, r: 0.035, sides: 4, color: P.woodEnd, cap: false });
    // mast partner bench (two halves with a gap for the mast) + knees
    addBox(hull, { center: [0.55, 0.44, -0.82], size: [0.36, 0.08, 1.2], bevel: 0.024, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(P.wood[4], P.weather, 0.3) : vary(P.wood[2], rnd, 0.08)) });
    addBox(hull, { center: [0.55, 0.44, 0.82], size: [0.36, 0.08, 1.2], bevel: 0.024, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(P.wood[4], P.weather, 0.3) : vary(P.wood[1], rnd, 0.08)) });
    // bow thwart (half broken)
    addBox(hull, { center: [2.55, 0.82, -0.42], size: [0.3, 0.07, 0.86], bevel: 0.022, color: vary(P.wood[0], rnd, 0.08), basis: eulerBasis([0, 0, 5]) });
    for (const s of [-1, 1]) addBox(hull, { center: [-1.32, 0.14, s * 0.86], size: [0.12, 0.5, 0.14], bevel: 0.02, color: P.woodDark });
  } else {
    addBox(hull, { center: [-1.32, 0.36, 0], size: [0.34, 0.075, 2.4], bevel: 0, color: P.wood[1] });
    addBox(hull, { center: [0.55, 0.44, 0], size: [0.36, 0.08, 2.6], bevel: 0, color: P.wood[2] });
  }
  // keelson / mast step
  addBox(hull, { center: [0.55, -0.6, 0], size: [0.72, 0.15, 0.36], bevel: 0.03, color: P.woodDark });

  // ═════════════════════════════════════════════════════════════════════════════════════════════
  // 4. SNAPPED MAST (stepped on keelson, iron bands, splintered break, lashed yard)
  // ═════════════════════════════════════════════════════════════════════════════════════════════
  const mastA = [0.55, -0.6, 0.03], mastB = [0.40, 3.34, 0.06];
  addPost(hull, rnd, { a: mastA, b: mastB, r0: 0.175, r1: 0.125, sides: 8, colors: P.mast, jitter: 0.03, capStart: false, capEnd: true, capColor: P.woodEnd });
  for (const [fy, r] of [[0.16, 0.19], [0.55, 0.18], [0.84, 0.165]]) {
    const p = vlerp(mastA, mastB, fy);
    addPost(hull, rnd, { a: [p[0], p[1] - 0.045, p[2]], b: [p[0] - 0.012, p[1] + 0.045, p[2]], r0: r, r1: r, sides: 8, colors: [fy < 0.3 ? P.rust : P.iron[0], P.iron[1]], jitter: 0, capStart: false, capEnd: false });
  }
  // splintered mast break: 5 jagged shards fanning from the top
  for (let q = 0; q < (lod ? 2 : 5); q += 1) {
    const a = (q / 5) * Math.PI * 2 + 0.4;
    addSpike(hull, { at: [mastB[0] + Math.cos(a) * 0.06, mastB[1] - 0.05, mastB[2] + Math.sin(a) * 0.06], dir: [Math.cos(a) * 0.35 - 0.08, 1, Math.sin(a) * 0.35], len: 0.22 + 0.36 * hash3(q, 2, 7), r: 0.06, sides: 4, color: vary(P.woodEnd, rnd, 0.1), cap: false });
  }
  // mast partner collar + diagonal cheek
  addBox(hull, { center: [0.55, 0.5, 0], size: [0.42, 0.12, 0.42], bevel: 0.03, color: P.woodDark, basis: eulerBasis([0, 45, 0]) });
  addBeam(hull, { from: [0.52, 1.55, 0.02], to: [0.1, 0.78, -1.1], width: 0.09, height: 0.11, bevel: 0.022, color: P.wood[3] });
  // yard (spar) lashed below the break, starboard end snapped short
  const yardA = [0.44, 2.82, -1.26], yardB = [0.44, 2.96, 0.92];
  addPost(hull, rnd, { a: yardA, b: yardB, r0: 0.07, r1: 0.078, sides: 6, colors: [P.mast[2], P.mast[0]], jitter: 0.04, capStart: true, capEnd: true, capColor: P.woodEnd });
  if (!lod) {
    addSpike(hull, { at: yardB, dir: [0.1, 0.15, 1], len: 0.34, r: 0.06, sides: 4, color: P.woodEnd, cap: false });
    addSpike(hull, { at: yardB, dir: [-0.1, -0.1, 1], len: 0.22, r: 0.045, sides: 4, color: P.woodEnd, cap: false });
    for (const dy of [-0.08, 0.08]) addRing(hull, { x: 0.44, y: 2.87 + dy, z: 0.04, R: 0.2, r: 0.035, sides: 8, tube: 4, color: vary(P.rope[1], rnd, 0.08) });
  }

  // transform the whole boat-local frame into the world mesh
  xformInto(vcol, hull, M, OFF);

  // ═════════════════════════════════════════════════════════════════════════════════════════════
  // 5. FLOODED INTERIOR WATER SURFACE (inside the hull at world y = 0, visible through the breach)
  // ═════════════════════════════════════════════════════════════════════════════════════════════
  const waterMesh = new ColourMesh();
  if (!lod) {
    const yLocalForWorld0 = (x, z) => -(OFF[1] + M[1][0] * x + M[1][2] * z) / M[1][1];
    const segs = 10;
    const fs = [-0.8, -0.42, 0, 0.42, 0.8];
    const grid = [];
    for (let i = 0; i <= segs; i += 1) {
      const t = -0.9 + (1.8 * i) / segs;
      const row = [];
      for (const f of fs) {
        const z = f * beamAt(t);
        const y = yLocalForWorld0(xOfT(t), z);
        // valid only where the flooded plane (world y = 0) lies INSIDE the hull (below the local sheer)
        const ok = y < sheerAt(t) - 0.1 && y > keelAt(t) + 0.03;
        row.push(ok ? B(xOfT(t), y, z) : null);
      }
      grid.push(row);
    }
    for (let i = 0; i < segs; i += 1) for (let j = 0; j < 4; j += 1) {
      const a = grid[i][j], b = grid[i + 1][j], c = grid[i + 1][j + 1], d = grid[i][j + 1];
      if (!a || !b || !c || !d) continue;
      const n = hash3(i * 3 + j, 2, 5);
      const col = mixc(mixc(P.water, P.waterHi, 0.12 + 0.42 * n), P.algaeCols[2], 0.18 * hash3(i, j, 1));
      quadFacing(waterMesh, a, b, c, d, vary(col, rnd, 0.07), [0, 1, 0]);
    }
  }

  // ═════════════════════════════════════════════════════════════════════════════════════════════
  // 6. TATTERED SAIL STRIPS hanging in WORLD space from the tilted yard
  // ═════════════════════════════════════════════════════════════════════════════════════════════
  const yw0 = B(yardA[0], yardA[1], yardA[2]), yw1 = B(yardB[0], yardB[1], yardB[2]);
  const yardHoriz = vnorm([yw1[0] - yw0[0], 0, yw1[2] - yw0[2]]);
  const strips = lod ? [[0.3, 0.46, 1.7, 3], [0.68, 0.44, 1.5, 3]] : [[0.1, 0.4, 1.55, 5], [0.32, 0.46, 2.05, 5], [0.55, 0.38, 1.2, 4], [0.78, 0.44, 1.95, 5], [0.96, 0.24, 1.0, 3]];
  for (const [f, w, len, segs] of strips) {
    const top = vlerp(yw0, yw1, f);
    top[1] -= 0.07;
    clothStrip(vcol, rnd, { top, sideDir: yardHoriz, width: w, len, billow: 0.16 + 0.12 * hash3(f * 10, 2, 4), segs, ragged: true, phase: f * 9.1 });
  }
  // rope gaskets tying off the strips at the yard
  if (!lod) for (const f of [0.1, 0.32, 0.55, 0.78]) {
    const p = vlerp(yw0, yw1, f); p[1] -= 0.03;
    addBox(vcol, { center: p, size: [0.13, 0.1, 0.13], bevel: 0.025, color: vary(P.rope[1], rnd, 0.09), basis: M });
  }

  // ═════════════════════════════════════════════════════════════════════════════════════════════
  // 7. RIGGING ROPES (world-space catenaries): stays, shrouds, yard lifts, broken line trailing in water
  // ═════════════════════════════════════════════════════════════════════════════════════════════
  const mastTop = B(mastB[0] - 0.05, 3.05, 0.05);
  const stayB = B(stemPts[3][0], stemPts[3][1], 0.0);
  const stayS = B(-4.16, 1.82, 0.0);
  rope(vcol, sagPts(mastTop, stayB, 0.16, lod ? 4 : 8), 0.042, rnd);
  if (!lod) {
    rope(vcol, sagPts(mastTop, B(3.28, 1.42, -0.78), 0.1, 7), 0.036, rnd);
    rope(vcol, sagPts(mastTop, B(0.1, 0.78, -1.46), 0.14, 7), 0.036, rnd);
    rope(vcol, sagPts(vlerp(mastTop, stayS, 0.0), stayS, 0.35, 9), 0.04, rnd);
    rope(vcol, sagPts(B(0.42, 3.0, 0.04), yw0, 0.07, 5), 0.032, rnd);
    rope(vcol, sagPts(B(0.42, 3.0, 0.04), yw1, 0.06, 5), 0.032, rnd);
    // snapped rope: hangs from mast top, droops over the port rail and trails into the water
    const brk1 = B(0.42, 3.0, -0.04);
    const brk2 = B(0.6, 1.95, -1.25);
    const brk3 = B(1.1, 1.1, -1.55);
    const brk4 = [brk3[0] + 0.1, 0.15, brk3[2] - 0.18];
    const brk5 = [brk4[0] + 0.12, -0.35, brk4[2] - 0.12];
    rope(vcol, [brk1, vlerp(brk1, brk2, 0.5), brk2, vlerp(brk2, brk3, 0.5), brk3, brk4, brk5], 0.032, rnd);
    // knot on the yard / tail end
    addBlob(vcol, { center: brk2, radii: [0.075, 0.07, 0.075], seg: 5, rings: 3, color: P.rope[1] });
  } else {
    rope(vcol, sagPts(mastTop, B(0.1, 0.8, -1.42), 0.14, 4), 0.036, rnd);
  }

  // ═════════════════════════════════════════════════════════════════════════════════════════════
  // 8. KELP / SEAWEED STRANDS + BARNACLE CRUST (hull waterline, breach, yard end)
  // ═════════════════════════════════════════════════════════════════════════════════════════════
  if (!lod) {
    const kA = P.algaeCols;
    // strands draped over the low starboard rail & from the hull at the waterline
    for (let q = 0; q < 7; q += 1) {
      const t = -0.6 + q * 0.21 + (rnd() - 0.5) * 0.05;
      const p = hullW(t, 1, 0.94 + 0.06 * hash3(q, 3, 1));
      const len = 0.75 + 0.65 * hash3(q, 5, 2);
      seaweedStrand(vcol, rnd, { from: [p[0] + 0.05, Math.min(p[1], 0.42), p[2] + 0.06], dir: [0.08 * (rnd() - 0.5), -1, 0.08 * (rnd() - 0.5)], len, width: 0.12 + 0.05 * hash3(q, 1, 8), sway: 0.2, segs: 4, color: kA[q % 2], hi: kA[3], tip: kA[4] });
    }
    // strands trailing from the port breach (hang from the sprung planks down toward the water)
    for (let q = 0; q < 6; q += 1) {
      const t = -0.4 + q * 0.12;
      const p = hullW(t, -1, 0.95);
      seaweedStrand(vcol, rnd, { from: [p[0], p[1] - 0.03, p[2] - 0.04], dir: [0.05, -1, -0.04], len: 0.5 + 0.55 * hash3(q, 7, 4), width: 0.1, sway: 0.16, segs: 3, color: kA[1], hi: kA[3], tip: kA[4] });
    }
    // strands on the bow stem near the waterline + hanging off the low yard end
    for (let q = 0; q < 3; q += 1) {
      const p = B(4.28 + 0.06 * q, 1.15 - q * 0.3, -0.05 + 0.02 * q);
      seaweedStrand(vcol, rnd, { from: p, dir: [0.15, -1, -0.05], len: 0.9 + 0.3 * q, width: 0.14, sway: 0.22, segs: 4, color: kA[0], hi: kA[3], tip: kA[4] });
    }
    const yLow = vlerp(yw0, yw1, 0.96); yLow[1] -= 0.06;
    seaweedStrand(vcol, rnd, { from: yLow, dir: [0.05, -1, 0.05], len: 1.5, width: 0.15, sway: 0.26, segs: 5, color: kA[2], hi: kA[3], tip: kA[4] });
    for (const [f, len] of [[0.05, 1.1], [0.42, 0.8], [0.7, 0.95]]) {
      const p = B(yardA[0], yardA[1], lerpN(yardA[2], yardB[2], f)); p[1] -= 0.05;
      seaweedStrand(vcol, rnd, { from: p, dir: [0.04, -1, 0.03], len, width: 0.1, sway: 0.18, segs: 4, color: kA[1], hi: kA[3], tip: kA[4] });
    }
    // barnacle crust patches along the waterline: starboard bow, bow stem, port breach edge, stern
    for (const [t, side, s, n, sp] of [[0.42, 1, 0.96, 9, 0.34], [0.62, 1, 0.9, 7, 0.3], [0.2, 1, 0.99, 8, 0.32], [0.72, -1, 0.62, 7, 0.3], [-0.3, 1, 0.85, 6, 0.28], [0.86, 1, 0.55, 7, 0.3], [0.55, -1, 0.92, 6, 0.26]]) {
      const p = hullW(t, side, s);
      if (p[1] < -0.6) continue;
      barnacleCluster(vcol, rnd, { x: p[0], y: p[1], z: p[2], n, spread: sp, s: 0.075 });
    }
  }

  // ═════════════════════════════════════════════════════════════════════════════════════════════
  // 9. FLOATING CARGO DEBRIS — broken crate + rope coil, sprung barrel, scattered planks, oar
  // ═════════════════════════════════════════════════════════════════════════════════════════════
  // (a) broken crate half-submerged off the port quarter, rope coil on its lid
  {
    const cr = new ColourMesh();
    crateMesh(cr, rnd, 0.84);
    xformInto(vcol, cr, eulerBasis([10, 34, -16]), [-3.05, 0.02, 1.85]);
    if (!lod) {
      addRing(vcol, { x: -3.12, y: 0.5, z: 1.95, R: 0.25, r: 0.06, sides: 9, tube: 5, color: P.rope[0] });
      addRing(vcol, { x: -3.1, y: 0.585, z: 1.93, R: 0.215, r: 0.055, sides: 9, tube: 5, color: P.rope[2] });
      addRing(vcol, { x: -3.06, y: 0.66, z: 1.9, R: 0.19, r: 0.055, sides: 8, tube: 5, color: P.rope[1] });
      // rope tail drooping from the coil across the crate edge into the water + barnacles on the crate
      addTube(vcol, { points: [[-3.2, 0.6, 2.12], [-3.35, 0.42, 2.32], [-3.3, 0.1, 2.48], [-3.38, -0.3, 2.55]], radii: 0.045, sides: 5, color: P.rope[1], colorFn: (l) => vary(l % 2 ? P.rope[1] : P.rope[3], rnd, 0.08) });
      barnacleCluster(vcol, rnd, { x: -2.72, y: 0.12, z: 1.75, n: 7, spread: 0.3, s: 0.07 });
    }
  }
  // (b) sprung barrel floating on its side off the starboard bow
  {
    const br = new ColourMesh();
    barrelMesh(br, rnd, { r: 0.37, h: 0.92, popHoops: !lod });
    xformInto(vcol, br, eulerBasis([8, 25, 64]), [3.05, 0.0, 1.45]);
    if (!lod) barnacleCluster(vcol, rnd, { x: 3.05, y: 0.22, z: 1.52, n: 6, spread: 0.28, s: 0.065 });
  }
  // (c) scattered floating planks (bevelled, grain strip, splintered ends)
  if (!lod) {
    const planks = [[0.7, 0.02, 2.55, 22, 1.9], [-1.6, 0.02, 2.75, -14, 1.6], [4.0, 0.03, 0.95, 64, 1.75], [-4.3, 0.02, -0.7, -28, 1.5], [2.15, 0.03, 2.3, 8, 1.2], [-2.2, 0.02, 2.2, 52, 0.95]];
    for (let k = 0; k < planks.length; k += 1) {
      const [x, y, z, yaw, len] = planks[k];
      const base = vary(P.wood[(k + 1) % 5], rnd, 0.1);
      const Bm = eulerBasis([(hash3(k, 2, 1) - 0.5) * 6, yaw, (hash3(k, 4, 3) - 0.5) * 8]);
      addBox(vcol, { center: [x, y, z], size: [len, 0.075, 0.24], bevel: 0.022, color: (f) => (f.axis === 1 && f.s === 1 ? mixc(base, P.weather, 0.25) : f.axis === 0 && Math.abs(f.s) === 1 ? P.woodEnd : vary(base, rnd, 0.08)), basis: Bm });
      addBox(vcol, { center: [x, y + 0.04, z], size: [len * 0.72, 0.014, 0.05], bevel: 0, color: mixc(base, P.woodDark, 0.4), basis: Bm });
      // splintered broken end
      const ex = len * 0.46;
      const tip = vadd([x, y, z], applyBasis(Bm, [ex, 0, 0]));
      addSpike(vcol, { at: tip, dir: vadd(applyBasis(Bm, [1, 0, 0]), [0, 0.05, 0]), len: 0.2 + rnd() * 0.12, r: 0.05, sides: 4, color: P.woodEnd, cap: false });
    }
    // (d) broken oar drifting on the port side
    const oarDir = vnorm([1, 0.02, 0.42]);
    const o0 = [1.35, 0.035, -2.25];
    addPost(vcol, rnd, { a: o0, b: vadd(o0, vmul(oarDir, 1.5)), r0: 0.045, r1: 0.05, sides: 6, colors: [P.wood[2], P.wood[1]], jitter: 0.02 });
    const bladeC = vadd(o0, vmul(oarDir, 1.82));
    const bladeB = eulerBasis([0, -Math.atan2(oarDir[2], oarDir[0]) / DEG, 0]);
    addBox(vcol, { center: bladeC, size: [0.68, 0.045, 0.2], bevel: 0.018, color: (f) => (f.axis === 0 && f.s > 0 ? P.woodEnd : vary(P.wood[4], rnd, 0.08)), basis: bladeB, colorFn: null });
  }

  // ═════════════════════════════════════════════════════════════════════════════════════════════
  // 10. WATERLINE PATINA — algae/slime band, soaked dark submerged parts, patchy barnacle crust
  // ═════════════════════════════════════════════════════════════════════════════════════════════
  addPatina(vcol, {
    bandTop: 0.38, algae: hex('#5c8854'), algae2: hex('#3a6d57'), deep: hex('#1f3c3c'), soak: 0.72, algaeAmt: 0.56, deepY: -1.0, deepAmt: 0.66,
    crust: hex('#dad5bf'), crustMin: -0.85, crustMax: 0.48, crustScale: 1.8, crustThresh: 0.84, crustAmt: 0.84, seed: 11,
  });
  // flooded interior water surface is added AFTER the patina so it keeps its own murky water tone
  xformInto(vcol, waterMesh);

  const colliders = [
    { center: [3.3, 1.15, -0.35], size: [2.6, 2.3, 2.2], label: 'hull_bow' },
    { center: [-0.05, 0.35, 0.35], size: [1.9, 1.3, 2.6], label: 'hull_mid' },
    { center: [-3.5, 0.45, 1.45], size: [2.4, 1.1, 2.3], label: 'hull_stern' },
    { center: [0.45, 1.55, 0.57], size: [0.5, 2.9, 0.5], label: 'mast' },
    { center: [-3.05, 0.05, 1.85], size: [0.95, 0.9, 0.95], label: 'crate' },
    { center: [3.05, 0.0, 1.45], size: [0.85, 0.8, 0.85], label: 'barrel' },
  ];
  return { vcol, colliders };
}

const lerpN = (a, b, t) => a + (b - a) * t;

export const DEF = {
  key: 'shipwreck', id: 'shipwreck_boat', rootName: 'ShipwreckBoat', kind: 'water_prop',
  name: 'Half-Sunk Fishing Boat Wreck',
  budget: 8000, lod1Budget: 2500, lodDist: 75,
  build: buildShipwreck,
  meta: {
    region_tag: 'SUNLIT_WILDS', placement: 'coastal shallows near shore / sunken_citadel POI outskirts; sits at WATER_Y = -2.0',
    footprint: { width: 11.4, depth: 6.4, note: 'tilted hull ~9.4 m long along X with bow at +X; floating crate/barrel/planks extend the footprint' },
    silhouette_note: 'heavily listed broken fishing boat: tall curved prow (+2.7 m), snapped mast with tattered sail strips (+3.3 m), exposed ribs through a port-side breach, half-submerged cargo debris around it',
    orientation: 'bow +X, starboard (flooded, low) +Z; yaw 20°',
    waterline_story: 'starboard gunwale awash, starboard bilge -1.7 m under, port gunwale +0.96 m above; interior flooded to world y = 0',
    colliders_note: '6 box colliders cover the above-water hull (bow, midship, stern), mast, floating crate and barrel. Everything below y = 0 (keel, lower hull, debris undersides) is swim-through and non-colliding.',
    swim_through: ['keel', 'lower hull below y = 0', 'sail strips', 'rigging ropes', 'kelp', 'loose planks', 'oar'],
    lod_note: 'LOD1 authored: 8-station hull (no inner faces), 4 ribs, simplified mast/sails/ropes, box crate + lathe barrel',
  },
};
