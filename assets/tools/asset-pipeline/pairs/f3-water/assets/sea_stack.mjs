// sea_stack.mjs — sea_stack_cluster: eroded stratified sea rock stacks with wave-cut undercut at the
// waterline, wave-cut shelf ledges, chipped strata, moss caps, guano/barnacle white crust, grass tufts,
// a tide-pool islet and scattered low rocks. Waterline y = 0.
import {
  ColourMesh, LOD, hex, mixc, scalec, clamp01, smooth, vary, linearPalette, xformInto, mossBlob,
  addBox, addBlob, addSpike, addRock, addPatina, barnacleCluster, rng, hash3, DEG, eulerBasis, vadd, vsub, vmul, vcross, vdot, vnorm, vnorm as vn,
} from '../lib_water.mjs';

export const PAL = {
  rock: ['#57524a', '#46423c', '#635c52', '#383530', '#514c45', '#6b6357'],
  ochre: '#6f5c41', seam: '#2f2c29', pale: '#8f8a7c', guano: '#c9c5b4',
  moss: '#5f8a3c', mossDark: '#43652e', mossHi: '#82a44a', grass: ['#6f9542', '#82a54c', '#5a7d36'],
  pool: '#1f4d58', poolHi: '#4a9a9a', poolRim: '#8d8776', star: '#d9764a', shell: '#e6dcc6',
  algae: ['#3f6b45', '#5a8a4a', '#2f5747', '#74a052', '#27473e'],
};
const P = linearPalette(PAL);
P.grass = PAL.grass.map((h) => hex(h));

function quadOut(mesh, a, b, c, d, col, outPt) {
  const cen = [(a[0] + b[0] + c[0] + d[0]) / 4, (a[1] + b[1] + c[1] + d[1]) / 4, (a[2] + b[2] + c[2] + d[2]) / 4];
  const n = vcross(vsub(b, a), vsub(c, a));
  if (vdot(n, vsub(cen, outPt)) < 0) mesh.quad(a, d, c, b, col); else mesh.quad(a, b, c, d, col);
}

function grassTuft(mesh, rnd, { x, y, z, n = 5, len = 0.42 }) {
  if (LOD.simple) n = 2;
  for (let q = 0; q < n; q += 1) {
    const a = (q / n) * Math.PI * 2 + rnd();
    addSpike(mesh, { at: [x + Math.cos(a) * 0.08, y, z + Math.sin(a) * 0.08], dir: [Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5], len: len * (0.75 + 0.55 * rnd()), r: 0.04, sides: 4, color: vary(P.grass[q % 3], rnd, 0.1), cap: false });
  }
}

/**
 * Stratified sea stack. prof = [[y, radiusFactor], ...] bottom → top; `ringsByLevel` kept for streaks.
 */
function addSeaStack(mesh, rnd, { x, z, H, R, sides, lean = [0, 0], seed = 1, prof, guano = 0.45, twist = 0.35, pool = null, poolMesh = null, paleTop = true }) {
  if (LOD.simple) sides = Math.max(6, Math.round(sides * 0.62));
  const rings = [];
  for (let k = 0; k < prof.length; k += 1) {
    const [yk, rfk] = prof[k];
    const lt = clamp01(yk / H);
    const cx = x + lean[0] * lt, cz = z + lean[1] * lt;
    const lev = 1 + (hash3(k * 3 + 1, seed, 7) - 0.5) * 0.17;
    const swayX = (hash3(k, seed + 3, 11) - 0.5) * 0.2, swayZ = (hash3(k, seed + 6, 13) - 0.5) * 0.2;
    const ring = [];
    for (let i = 0; i < sides; i += 1) {
      const ang = (i / sides) * Math.PI * 2 + (k % 2 ? 0.07 : -0.03);
      const groove = 1 + 0.13 * Math.sin(ang * 3 + seed * 1.1 + yk * twist) + 0.075 * Math.sin(ang * 5 + seed * 0.7 + yk * 0.2);
      const jit = 1 + (hash3(i, k, seed) - 0.5) * (LOD.simple ? 0.16 : 0.26);
      const r = R * rfk * groove * jit * lev;
      ring.push([cx + swayX + Math.cos(ang) * r, yk, cz + swayZ + Math.sin(ang) * r]);
    }
    rings.push(ring);
  }
  const axisAt = (yk) => { const lt = clamp01(yk / H); return [x + lean[0] * lt, yk - 0.6, z + lean[1] * lt]; };
  // strata sequence: dark basalt seams, grey-brown beds, ochre-tinged beds, pale weathered beds
  const strata = [P.rock[3], P.rock[0], P.rock[4], P.rock[1], P.rock[2], P.seam, P.rock[0], P.ochre, P.rock[4], P.rock[1]];
  const bed = (k) => strata[((k + seed * 3) % strata.length + strata.length) % strata.length];
  for (let k = 0; k + 1 < prof.length; k += 1) {
    const [y0, rf0] = prof[k], [y1, rf1] = prof[k + 1];
    const ym = (y0 + y1) / 2;
    const overhang = rf1 - rf0 > 0.08; // wave-cut shelf lip: top face reads sun-bleached
    const undercut = rf1 - rf0 < -0.06; // shadowed recess
    const seam = bed(k) === P.seam;
    const tone = mixc(bed(k), P.rock[(k + seed) % P.rock.length], 0.18);
    for (let i = 0; i < sides; i += 1) {
      const j = (i + 1) % sides;
      const streak = hash3(i * 2 + 1, k * 3 + seed, 5);
      let c = vary(tone, rnd, 0.055);
      if (streak > 0.8) c = mixc(c, P.ochre, 0.3);
      else if (streak < 0.14) c = scalec(c, 0.84); // dark water-stain streak
      if (seam) c = mixc(c, P.seam, 0.3);
      if (overhang) c = mixc(c, P.pale, 0.22 + 0.12 * streak);
      if (undercut) c = scalec(c, 0.78);
      const topFrac = smooth(H * 0.74, H * 1.0, ym);
      if (paleTop && topFrac > 0) c = mixc(c, mixc(P.pale, P.guano, guano), topFrac * (0.16 + 0.2 * hash3(i, k, seed + 9)));
      quadOut(mesh, rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i], c, axisAt(ym));
    }
  }
  // top: peak cap (3 rings converging to an offset apex) OR flattened tide-pool crown
  const top = prof[prof.length - 1];
  const yT = top[0], rT = R * top[1];
  const lx = x + lean[0], lz = z + lean[1];
  if (pool) {
    // raised rim ring → basin ring → water disc in poolMesh (added after patina)
    const rimY = yT + 0.16, rimR = rT * 0.7, basinY = yT - 0.2, basinR = rT * 0.46;
    const rim = [], basin = [];
    for (let i = 0; i < sides; i += 1) {
      const ang = (i / sides) * Math.PI * 2;
      const jr = 1 + (hash3(i, 3, seed + 4) - 0.5) * 0.16;
      rim.push([lx + Math.cos(ang) * rimR * jr, rimY + (hash3(i, 5, seed) - 0.5) * 0.08, lz + Math.sin(ang) * rimR * jr]);
      basin.push([lx + Math.cos(ang) * basinR * (1 + (hash3(i, 7, seed) - 0.5) * 0.14), basinY + (hash3(i, 9, seed) - 0.5) * 0.06, lz + Math.sin(ang) * basinR]);
    }
    const topRing = rings[rings.length - 1];
    for (let i = 0; i < sides; i += 1) {
      const j = (i + 1) % sides;
      quadOut(mesh, topRing[i], topRing[j], rim[j], rim[i], vary(mixc(P.poolRim, P.pale, 0.2), rnd, 0.07), [lx, yT - 0.5, lz]);
      quadOut(mesh, rim[i], rim[j], basin[j], basin[i], vary(mixc(P.seam, P.rock[0], 0.45), rnd, 0.07), [lx, yT - 0.2, lz]);
    }
    if (poolMesh) {
      const py = yT + 0.02;
      const wc = mixc(P.pool, P.poolHi, 0.25);
      for (let i = 0; i < sides; i += 1) {
        const j = (i + 1) % sides;
        const a = [lx, py, lz], b = [lx + Math.cos((i / sides) * Math.PI * 2) * basinR * 0.94, py, lz + Math.sin((i / sides) * Math.PI * 2) * basinR * 0.94], c = [lx + Math.cos(((i + 1) / sides) * Math.PI * 2) * basinR * 0.94, py, lz + Math.sin(((i + 1) / sides) * Math.PI * 2) * basinR * 0.94];
        const col = mixc(wc, P.poolHi, 0.25 + 0.35 * hash3(i, 3, seed));
        if ((b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]) < 0) poolMesh.tri(a, b, c, col); else poolMesh.tri(a, c, b, col);
      }
    }
  } else {
    // rugged crown: top ring → off-centre apex (low, craggy) + extra crown teeth poking out of the rim
    const apex = [lx + (hash3(seed, 1, 3) - 0.5) * rT * 0.8, yT + Math.max(0.22, rT * 0.55), lz + (hash3(seed, 2, 5) - 0.5) * rT * 0.8];
    const tr = rings[rings.length - 1];
    const nf = prof.length;
    for (let i = 0; i < sides; i += 1) {
      const j = (i + 1) % sides;
      const n = vcross(vsub(tr[j], tr[i]), vsub(apex, tr[i]));
      const cen = [(tr[i][0] + tr[j][0] + apex[0]) / 3, (tr[i][1] + tr[j][1] + apex[1]) / 3, (tr[i][2] + tr[j][2] + apex[2]) / 3];
      const col = vary(mixc(P.rock[(nf + seed) % P.rock.length], mixc(P.pale, P.guano, guano), 0.18 + 0.22 * hash3(i, seed, 2)), rnd, 0.07);
      if (vdot(n, vsub(cen, [lx, yT - 0.4, lz])) < 0) mesh.tri(tr[i], apex, tr[j], col); else mesh.tri(tr[i], tr[j], apex, col);
    }
    // craggy crown blocks: chunky tilted rock lumps biting into the rim to break the clean cone silhouette
    const teeth = LOD.simple ? 1 : 3;
    for (let q = 0; q < teeth; q += 1) {
      const a = (q / teeth) * Math.PI * 2 + seed * 0.9;
      const rr = Math.max(0.24, rT * 0.6);
      const cc = vary(mixc(P.rock[(q + seed) % P.rock.length], P.pale, 0.16), rnd, 0.08);
      addBlob(mesh, {
        center: [lx + Math.cos(a) * rT * 0.74, yT + 0.12 + 0.2 * hash3(q, seed, 6), lz + Math.sin(a) * rT * 0.74], radii: [rr * 1.05, 0.32 + 0.35 * hash3(q, seed, 8), rr * 0.85],
        seg: 6, rings: 3, rot: [12 * (q - 1), q * 70 + seed * 30, 9 * q - 8], jit: (sx, sy, sz) => 1 + 0.22 * Math.sin(sx * 3.1 + q) * 0.5 + 0.18 * Math.cos(sz * 2.7 + q * 1.7) * 0.4,
        color: cc, colorFn: (c, n) => scalec(mixc(cc, P.pale, 0.18 * clamp01(n[1])), 0.82 + 0.3 * clamp01(n[1] * 0.5 + 0.5)),
      });
    }
  }
  return { rings, lx, lz };
}

/** Protruding strata ledge slab (chipped, layered rock shelf) on a stack flank. */
function addLedge(mesh, rnd, { cx, cz, y, angDeg, rad, depth, h, len, toneIdx = 0, tilt = 0 }) {
  const a = angDeg * DEG;
  const rdir = [Math.cos(a), 0, Math.sin(a)], tdir = [-Math.sin(a), 0, Math.cos(a)];
  const base = vary(P.rock[(toneIdx + 1) % P.rock.length], rnd, 0.08);
  addBox(mesh, {
    center: [cx + rdir[0] * rad, y, cz + rdir[2] * rad], size: [depth, h, len], bevel: 0.06, basis: [rdir, [0, Math.cos(tilt * DEG), Math.sin(tilt * DEG)], tdir],
    color: (f) => (f.axis === 1 && f.s === 1 ? mixc(vary(base, rnd, 0.08), P.pale, 0.3) : f.axis === 1 && f.s === -1 ? scalec(base, 0.7) : vary(base, rnd, 0.08)),
    edgeColor: (b) => scalec(b, 1.1),
  });
}

export function buildSeaStack(lod) {
  const rnd = rng(7321);
  const vcol = new ColourMesh();
  const poolMesh = new ColourMesh();

  // ── STACK A (main, ~10.6 m): wave-cut waist at y = 0, stepped strata tiers, shelf lips, rugged crown
  const profA = [[-2.4, 1.32], [-1.55, 1.14], [-0.85, 1.02], [-0.32, 0.87], [0.05, 0.72], [0.48, 0.78], [0.82, 1.03], [1.25, 1.06], [1.78, 0.94], [2.12, 0.95], [2.62, 0.9], [3.02, 0.9], [3.32, 0.78], [3.75, 0.81], [4.35, 0.77], [4.68, 0.8], [5.2, 0.72], [5.78, 0.68], [6.12, 0.58], [6.55, 0.6], [7.12, 0.55], [7.45, 0.46], [7.92, 0.48], [8.4, 0.43], [8.72, 0.34], [9.15, 0.33], [9.55, 0.25], [9.88, 0.2], [10.15, 0.2]];
  addSeaStack(vcol, rnd, { x: -0.9, z: -0.25, H: 10.15, R: 2.42, sides: 13, lean: [0.75, 0.2], seed: 1, prof: profA, guano: 0.4 });
  // ── STACK B (second pillar, ~6.5 m): slimmer, stepped strata, leaning the other way
  const profB = [[-2.1, 1.28], [-1.3, 1.1], [-0.7, 0.97], [-0.22, 0.82], [0.08, 0.7], [0.48, 0.78], [0.82, 1.0], [1.2, 1.0], [1.62, 0.9], [1.95, 0.92], [2.45, 0.85], [2.9, 0.84], [3.22, 0.72], [3.62, 0.75], [4.15, 0.69], [4.48, 0.7], [4.95, 0.6], [5.32, 0.54], [5.65, 0.43], [5.95, 0.34], [6.2, 0.26], [6.4, 0.2]];
  addSeaStack(vcol, rnd, { x: 2.95, z: 1.05, H: 6.4, R: 1.72, sides: 11, lean: [-0.45, 0.15], seed: 4, prof: profB, guano: 0.42 });
  // ── ISLET C (third, ~2.1 m) with tide-pool crown at the front
  const profC = [[-2.1, 1.32], [-1.25, 1.12], [-0.6, 0.96], [-0.15, 0.86], [0.15, 0.8], [0.58, 0.88], [0.95, 1.02], [1.35, 1.0], [1.72, 0.96], [2.0, 0.9]];
  const stackC = addSeaStack(vcol, rnd, { x: 0.35, z: -2.95, H: 2.0, R: 1.86, sides: 11, lean: [0.12, -0.1], seed: 7, prof: profC, guano: 0.2, pool: true, poolMesh });
  // ── STACK D: small rock tooth guarding the rear-left
  const profD = [[-1.8, 1.25], [-1.0, 1.05], [-0.42, 0.9], [0.02, 0.76], [0.46, 0.84], [0.82, 0.9], [1.28, 0.86], [1.6, 0.74], [2.05, 0.7], [2.42, 0.56], [2.85, 0.44], [3.15, 0.32], [3.35, 0.22]];
  addSeaStack(vcol, rnd, { x: -3.75, z: 2.3, H: 3.35, R: 1.22, sides: 9, lean: [0.22, 0.1], seed: 11, prof: profD, guano: 0.32 });

  // ── CHIPPED STRATA LEDGES, BUTTRESS FINS, BOULDER SKIRTS
  if (!lod) {
    const rfAtP = (prof, y) => {
      if (y <= prof[0][0]) return prof[0][1];
      for (let k = 0; k + 1 < prof.length; k += 1) if (y >= prof[k][0] && y <= prof[k + 1][0]) return prof[k][1] + (prof[k + 1][1] - prof[k][1]) * ((y - prof[k][0]) / (prof[k + 1][0] - prof[k][0]));
      return prof[prof.length - 1][1];
    };
    const axisA = (y) => [-0.9 + 0.75 * (y / 10.15), -0.25 + 0.2 * (y / 10.15)];
    const axisB = (y) => [2.95 - 0.45 * (y / 6.4), 1.05 + 0.15 * (y / 6.4)];
    // stack A ledges at the shelf lip and mid faces + buttress fins
    for (const [ang, y, depth, h, len, ti, tilt] of [[-35, 1.02, 1.0, 0.3, 1.5, 0, 4], [42, 1.1, 0.92, 0.28, 1.3, 2, -3], [155, 3.88, 0.86, 0.26, 1.25, 1, 5], [215, 5.92, 0.8, 0.24, 1.1, 3, -4], [92, 6.42, 0.74, 0.22, 1.0, 0, 3], [255, 2.62, 0.8, 0.24, 1.15, 4, 4], [-80, 7.92, 0.62, 0.2, 0.86, 2, -5]]) {
      const [cxA, czA] = axisA(y); const rad = 2.42 * rfAtP(profA, y) * 0.94;
      addLedge(vcol, rnd, { cx: cxA, cz: czA, y, angDeg: ang, rad, depth, h, len, toneIdx: ti, tilt });
    }
    // buttress fins hugging the stack (elongated rough blobs)
    for (const [ang, y, ry, rx, rz, rot] of [[-120, 2.3, 2.2, 0.62, 0.72, [8, 30, 6]], [15, 3.4, 2.6, 0.56, 0.8, [6, 100, -8]], [170, 2.5, 1.9, 0.55, 0.65, [-6, 200, 5]]]) {
      const a = ang * DEG; const [cxA, czA] = axisA(y); const rad = 2.42 * rfAtP(profA, y) * 0.88;
      const fc = vary(P.rock[(Math.round(ang) + 30) % P.rock.length], rnd, 0.08);
      addBlob(vcol, { center: [cxA + Math.cos(a) * rad, y, czA + Math.sin(a) * rad], radii: [rx, ry, rz], seg: 7, rings: 4, rot, jit: (sx, sy, sz) => 1 + 0.2 * Math.sin(sx * 3.3 + ang) * 0.5 + 0.16 * Math.cos(sy * 4.1 + ang), color: fc, colorFn: (c, n) => scalec(fc, 0.8 + 0.3 * clamp01(n[1] * 0.5 + 0.5)) });
    }
    // stack B ledges
    for (const [ang, y, depth, h, len, ti, tilt] of [[10, 0.98, 0.8, 0.26, 1.15, 1, 4], [130, 2.6, 0.68, 0.22, 0.95, 3, -4], [250, 4.1, 0.58, 0.2, 0.8, 2, 3]]) {
      const [cxB, czB] = axisB(y); const rad = 1.72 * rfAtP(profB, y) * 0.94;
      addLedge(vcol, rnd, { cx: cxB, cz: czB, y, angDeg: ang, rad, depth, h, len, toneIdx: ti, tilt });
    }
    // stack D ledge
    addLedge(vcol, rnd, { cx: -3.75 + 0.22 * 0.5, cz: 2.3 + 0.05, y: 1.18, angDeg: 200, rad: 1.22 * rfAtP(profD, 1.18) * 0.94, depth: 0.62, h: 0.22, len: 0.85, toneIdx: 3, tilt: 4 });
    // chipped rock chunks wedged on the flanks (strata teeth / spalled blocks)
    const chips = [
      [axisA(4.1)[0], 4.1, axisA(4.1)[1], 140, 2.42 * rfAtP(profA, 4.1) * 0.97, 0.34, 0.26, 0.3],
      [axisA(5.5)[0], 5.5, axisA(5.5)[1], 10, 2.42 * rfAtP(profA, 5.5) * 0.97, 0.3, 0.24, 0.28],
      [axisA(2.95)[0], 2.95, axisA(2.95)[1], 120, 2.42 * rfAtP(profA, 2.95) * 0.98, 0.34, 0.24, 0.3],
      [axisB(2.85)[0], 2.85, axisB(2.85)[1], 320, 1.72 * rfAtP(profB, 2.85) * 0.97, 0.3, 0.22, 0.28],
      [axisB(4.8)[0], 4.8, axisB(4.8)[1], 80, 1.72 * rfAtP(profB, 4.8) * 0.97, 0.26, 0.2, 0.26],
      [-3.62, 1.95, 2.36, 250, 1.22 * rfAtP(profD, 1.95) * 0.97, 0.3, 0.22, 0.28],
    ];
    for (let q = 0; q < chips.length; q += 1) {
      const [ax, y, az, ang, rad, rx, ry, rz] = chips[q]; const a = ang * DEG;
      addRock(vcol, rnd, { x: ax + Math.cos(a) * rad, z: az + Math.sin(a) * rad, y: y - ry * 0.5, rx, ry, rz, color: vary(P.rock[(q + 1) % P.rock.length], rnd, 0.1), seg: 6, rings: 3, jit: 0.36 });
    }
  }
  // low scattered rocks at the bases (half submerged; a couple taller ones read from 60 m)
  const lows = [[-4.95, -1.1, 0.82, 0.62, 0.72], [4.75, -1.55, 0.95, 0.7, 0.8], [-2.5, -3.75, 0.7, 0.52, 0.66], [3.55, -3.35, 0.86, 0.6, 0.72], [4.95, 2.85, 0.78, 0.56, 0.66], [-4.75, 1.15, 0.55, 0.44, 0.52], [2.35, 3.25, 0.62, 0.46, 0.58], [-1.95, 2.55, 0.5, 0.36, 0.5], [1.25, 0.75, 0.44, 0.3, 0.42], [-0.25, 3.4, 0.55, 0.4, 0.5], [4.15, -0.35, 0.46, 0.36, 0.44]];
  for (let q = 0; q < lows.length; q += 1) {
    const [x, z, rx, ry, rz] = lows[q];
    const rc = vary(P.rock[(q * 2 + 1) % P.rock.length], rnd, 0.1);
    addRock(vcol, rnd, { x, z, y: -ry * 0.62, rx, ry, rz, color: rc, seg: lod && q > 3 ? 5 : 7, rings: 4, jit: 0.34, colorFn: (c, n) => scalec(mixc(rc, P.ochre, 0.18 * hash3(c[0] * 2, c[1] * 2, c[2] * 2)), 0.8 + 0.32 * clamp01(n[1] * 0.5 + 0.5)) });
  }

  // ── MOSS CAPS, GRASS TUFTS, GUANO/BARNACLE CRUST, TIDE-POOL LIFE
  if (!lod) {
    const rfAt = (prof, y) => {
      if (y <= prof[0][0]) return prof[0][1];
      for (let k = 0; k + 1 < prof.length; k += 1) if (y >= prof[k][0] && y <= prof[k + 1][0]) return prof[k][1] + (prof[k + 1][1] - prof[k][1]) * ((y - prof[k][0]) / (prof[k + 1][0] - prof[k][0]));
      return prof[prof.length - 1][1];
    };
    const SP = {
      A: { prof: profA, H: 10.15, R: 2.42, lean: [0.75, 0.2], x: -0.9, z: -0.25 },
      B: { prof: profB, H: 6.4, R: 1.72, lean: [-0.45, 0.15], x: 2.95, z: 1.05 },
      C: { prof: profC, H: 2.0, R: 1.86, lean: [0.12, -0.1], x: 0.35, z: -2.95 },
      D: { prof: profD, H: 3.35, R: 1.22, lean: [0.22, 0.1], x: -3.75, z: 2.3 },
    };
    const at = (S, y, angDeg, rfScale = 1) => {
      const lt = clamp01(y / S.H); const ax = S.x + S.lean[0] * lt, az = S.z + S.lean[1] * lt;
      const r = S.R * rfAt(S.prof, y) * rfScale; const a = angDeg * DEG;
      return [ax + Math.cos(a) * r, y, az + Math.sin(a) * r];
    };
    // moss cushions sitting on the setback shelves / ledges
    for (const [S, y, ang, rfS, rx, ry, rz] of [
      [SP.A, 0.84, -40, 0.96, 0.5, 0.14, 0.44], [SP.A, 1.84, 25, 0.93, 0.46, 0.13, 0.4], [SP.A, 1.8, 155, 0.92, 0.44, 0.12, 0.4],
      [SP.A, 3.38, 210, 0.72, 0.46, 0.14, 0.4], [SP.A, 3.42, 85, 0.7, 0.44, 0.13, 0.38], [SP.A, 6.2, 40, 0.56, 0.4, 0.12, 0.36],
      [SP.A, 7.54, 200, 0.43, 0.36, 0.11, 0.32], [SP.A, 8.8, 105, 0.31, 0.32, 0.1, 0.3],
      [SP.B, 0.86, 170, 0.94, 0.46, 0.13, 0.4], [SP.B, 1.7, 45, 0.88, 0.42, 0.12, 0.36], [SP.B, 3.3, 265, 0.7, 0.38, 0.11, 0.34],
      [SP.B, 4.54, 120, 0.66, 0.34, 0.1, 0.3], [SP.B, 6.05, 320, 0.34, 0.3, 0.1, 0.28],
      [SP.C, 1.15, 220, 0.95, 0.48, 0.12, 0.42], [SP.C, 1.76, 35, 0.9, 0.44, 0.11, 0.38],
      [SP.D, 1.68, 180, 0.72, 0.38, 0.11, 0.34], [SP.D, 2.1, 25, 0.64, 0.34, 0.1, 0.3],
      [['r', -4.9, 0.62, -1.05], 0.62, 0, 0, 0.4, 0.12, 0.34], [['r', 4.8, 0.74, -1.5], 0.7, 0, 0, 0.42, 0.12, 0.36],
    ]) {
      if (Array.isArray(S) && S[0] === 'r') { mossBlob(vcol, rnd, { x: S[1], y, z: S[3], rx: rx * 1.25, ry: ry * 1.15, rz: rz * 1.25, rotY: hash3(S[1], y, S[3]) * 180, light: P.moss, dark: P.mossDark }); continue; }
      const [px, py, pz] = at(S, y, ang, rfS);
      mossBlob(vcol, rnd, { x: px, y: py, z: pz, rx: rx * 1.25, ry: ry * 1.15, rz: rz * 1.25, rotY: ang * DEG, light: P.moss, dark: P.mossDark });
    }
    // grass tufts rooted just inside the mossy shelves + crown
    for (const [S, y, ang, rfS, len] of [
      [SP.A, 0.88, -15, 0.86, 0.46], [SP.A, 1.9, 60, 0.82, 0.44], [SP.A, 1.86, 135, 0.82, 0.4], [SP.A, 3.46, 240, 0.62, 0.44], [SP.A, 3.48, 60, 0.6, 0.4],
      [SP.A, 6.28, 70, 0.48, 0.42], [SP.A, 7.6, 170, 0.36, 0.4], [SP.A, 8.86, 130, 0.26, 0.38], [SP.A, 10.05, 10, 0.1, 0.46],
      [SP.B, 0.9, 200, 0.84, 0.42], [SP.B, 1.76, 10, 0.76, 0.4], [SP.B, 3.36, 290, 0.58, 0.4], [SP.B, 4.58, 90, 0.56, 0.38], [SP.B, 6.1, 250, 0.26, 0.4],
      [SP.C, 1.2, 190, 0.84, 0.42], [SP.C, 1.8, 60, 0.74, 0.4], [SP.C, 1.82, 300, 0.74, 0.36],
      [SP.D, 1.74, 210, 0.6, 0.38], [SP.D, 2.16, 50, 0.52, 0.36],
    ]) {
      const [px, py, pz] = at(S, y, ang, rfS);
      grassTuft(vcol, rnd, { x: px, y: py, z: pz, n: 4, len });
    }
    // guano / barnacle crust: pale lumps on the shelf lips & upper ledges + waterline barnacles on the undercut
    const crustSpots = [
      [...at(SP.A, 1.27, -50, 0.98), 8, 0.34, 0.075], [...at(SP.A, 1.27, 130, 0.98), 7, 0.3, 0.07], [...at(SP.A, 0.14, 20, 1.0), 8, 0.32, 0.06], [...at(SP.A, 0.14, 200, 1.0), 7, 0.3, 0.06],
      [...at(SP.B, 1.2, 60, 0.98), 7, 0.28, 0.07], [...at(SP.B, 0.18, 250, 1.0), 7, 0.28, 0.06],
      [...at(SP.C, 0.2, 10, 1.0), 7, 0.3, 0.06], [...at(SP.C, 0.22, 190, 1.0), 7, 0.3, 0.06],
      [...at(SP.D, 0.15, 30, 1.0), 6, 0.26, 0.065],
      [0.9, 0.75, -2.02, 6, 0.24, 0.06], [-2.35, 0.1, 0.6, 6, 0.26, 0.06],
    ];
    for (const [x, y, z, n, sp, s] of crustSpots) {
      barnacleCluster(vcol, rnd, { x, y, z, n, spread: sp, s, colors: [hex('#dcd7c2'), hex('#c3bea8'), hex('#e8e3cf'), hex('#aeaa95')] });
    }
    // tide-pool life: 5-armed starfish, shells, little anemone blobs on the rim
    {
      const px = stackC.lx, pz = stackC.lz, py = 2.0;
      for (let a = 0; a < 5; a += 1) {
        const ang = (a / 5) * Math.PI * 2 + 0.4;
        const dir = [Math.cos(ang) * 0.72, 0.22, Math.sin(ang) * 0.72];
        addSpike(vcol, { at: [px + 0.42, py, pz + 0.28], dir, len: 0.17, r: 0.045, sides: 4, color: vary(P.star, rnd, 0.08), cap: false });
      }
      addBlob(vcol, { center: [px + 0.42, py + 0.015, pz + 0.28], radii: [0.07, 0.035, 0.07], seg: 5, rings: 2, color: P.star });
      for (const [ox, oz, c] of [[-0.5, 0.35, P.shell], [-0.3, -0.55, P.star], [0.15, 0.6, P.shell]]) addBlob(vcol, { center: [px + ox, py - 0.06, pz + oz], radii: [0.1, 0.07, 0.085], seg: 5, rings: 3, color: vary(c, rnd, 0.1) });
    }
  }

  // ── WATERLINE PATINA
  addPatina(vcol, {
    bandTop: 0.42, algae: hex('#3f6e47'), algae2: hex('#2b5849'), deep: hex('#132b2c'), soak: 0.68, algaeAmt: 0.6, deepY: -1.2, deepAmt: 0.72,
    crust: hex('#cfcab5'), crustMin: -1.2, crustMax: 0.66, crustScale: 1.6, crustThresh: 0.85, crustAmt: 0.58, seed: 31,
  });
  xformInto(vcol, poolMesh); // tide-pool water keeps its own teal tone

  const colliders = [
    { center: [-0.9, 5.1, -0.25], size: [3.5, 10.2, 3.5], label: 'stack_a' },
    { center: [2.95, 3.15, 1.05], size: [2.6, 6.3, 2.6], label: 'stack_b' },
    { center: [0.4, 0.95, -2.95], size: [3.0, 1.95, 3.0], label: 'islet_c_tidepool' },
    { center: [-3.72, 1.45, 2.3], size: [1.8, 2.9, 1.8], label: 'stack_d' },
    { center: [4.75, 0.25, -1.55], size: [1.5, 0.7, 1.4], label: 'low_rock' },
  ];
  return { vcol, colliders };
}

export const DEF = {
  key: 'seastack', id: 'sea_stack_cluster', rootName: 'SeaStackCluster', kind: 'water_prop',
  name: 'Eroded Sea Stack Cluster',
  budget: 7000, lodDist: 140,
  build: buildSeaStack,
  meta: {
    region_tag: 'BASALT_CANYONS', placement: 'open water / coastal shelf in BASALT_CANYONS; sits at WATER_Y = -2.0 with submerged bases from -2.1 to -2.4 m',
    footprint: { width: 11.5, depth: 10.0, note: 'main stack A at (-0.9,-0.25) r 2.4 m; stack B at (2.95,1.05); tide-pool islet C at (0.35,-2.95); rock tooth D at (-3.75,2.3); submerged skirts + low rocks out to r ~5.6 m' },
    silhouette_note: 'stratified grey-brown sea stacks (10.6 m main + 6.5 m + 3.3 m tooth) with wave-cut undercut at the waterline, shelf lips, leaning craggy crowns, moss caps + grass tufts, guano-white upper faces and a teal tide-pool islet with starfish',
    waterline_story: 'wave-cut waist at y = 0 (radius ~1.8 m vs 2.4 m base) with undercut shadow, algae/slime band 0..0.42, barnacle crust, soaked dark bases down to -2.4 m',
    colliders_note: '5 box colliders around the above-water stack cores (stack_a, stack_b, islet_c_tidepool, stack_d, low_rock). Submerged bases (below y = 0), low boulder skirts, ledges and grass are swim-through / non-colliding.',
    swim_through: ['submerged bases below y = 0', 'low boulder skirts', 'ledge slabs', 'grass tufts'],
    lod_note: 'LOD1 authored: 62% sides, no ledges/fins/chips/moss/grass/guano/pool life; keeps tide-pool rim + pool water, low rocks (first 4 at seg 7, rest seg 5)',
  },
};
