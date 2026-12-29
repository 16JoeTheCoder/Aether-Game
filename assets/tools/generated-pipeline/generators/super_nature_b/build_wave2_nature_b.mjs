// build_wave2_nature_b.mjs — Wave 2 / Lane W2-L (super_nature_b): oversized woodland / glow super-nature.
// Deterministic: authored LOD0 + authored LOD1, packed through lod.mjs (-noq -kn -km -si 1.0).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds, rng, DEG, basisY } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');
const REPO = path.resolve(PIPE, '../../..');
const FOLDER = 'super_nature_b';
const RAW = path.join(REPO, '_work/generated_assets', FOLDER, 'raw');
const OUT = path.join(REPO, 'aether/assets/models/generated', FOLDER);

const C = {
  moss: '#5D744A',
  mossDark: '#46583A',
  mossLight: '#748C5C',
  root: '#6FA347',
  rootDark: '#4E7A34',
  rootLight: '#88B65F',
  timber: '#6B4A32',
  bark: '#4F3927',
  barkLight: '#7A5A3C',
  linen: '#D9C9A8',
  cream: '#E2D5B4',
  stipeDark: '#B9A98A',
  brass: '#B68B46',
  brassLight: '#C9A465',
  stone: '#8A8172',
  stoneDark: '#6F675B',
  stoneLight: '#A39A8A',
  teal: '#395463',
  tealLight: '#5D8496',
  tealDark: '#2E4A52',
  cyan: '#6FD3FF',
  cyanDim: '#4FA2C4',
  cyanPale: '#9ADFFF',
  red: '#C46154',
  redDark: '#A5604A',
};

// ---------------------------------------------------------------- utilities
function finalize(parts) {
  const b = bounds(parts);
  const dx = -(b.min[0] + b.max[0]) / 2;
  const dy = -b.min[1];
  const dz = -(b.min[2] + b.max[2]) / 2;
  for (const part of parts) {
    for (const t of part.tris) t.v = t.v.map((v) => [v[0] + dx, v[1] + dy, v[2] + dz]);
    if (part !== parts[0]) part.pivot = [part.pivot[0] + dx, part.pivot[1] + dy, part.pivot[2] + dz];
  }
  return parts;
}

const dirY = (yawDeg) => {
  const a = yawDeg * DEG;
  return [Math.cos(a), 0, -Math.sin(a)];
};
const norm3 = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
const blob = (p, { at, scale, rot = [0, 0, 0], basis = null, color }) => {
  p.ico({ r: 1, detail: 0, at, scale, rot, basis, color });
};

// ===========================================================================
// 1. giant_luminous_mushroom — 3.0 x 3.8 x 3.0 — cap cluster + cyan emissive_slot
// ===========================================================================
function capSpot(p, { cx, cz, ang, rr, y, normalK, size, color }) {
  const a = ang * DEG;
  const dx = Math.cos(a), dz = Math.sin(a);
  const n = norm3([dx * normalK, 1, dz * normalK]);
  blob(p, {
    at: [cx + dx * rr, y, cz + dz * rr], scale: [size, 0.07, size * 0.82],
    basis: basisY(n), color,
  });
}

function smallShroom(p, { x, z, y0, top, capR, capH, capCol, rimCol, spots, lite, segStipe = 10, segCap = 12 }) {
  const capBase = top - capH;
  const stipeH = capBase - y0;
  const prof = lite
    ? [[0, 0], [capR * 0.34, 0], [capR * 0.2, stipeH * 0.25], [capR * 0.17, stipeH * 0.74], [capR * 0.24, stipeH * 0.97], [0, stipeH]]
    : [[0, 0], [capR * 0.36, 0], [capR * 0.27, stipeH * 0.14], [capR * 0.19, stipeH * 0.5], [capR * 0.17, stipeH * 0.82], [capR * 0.24, stipeH * 0.97], [0, stipeH]];
  p.lathe({
    profile: prof, seg: segStipe, phase: 6, at: [x, y0, z],
    color: ({ band }) => (band <= 1 ? C.stipeDark : band % 2 ? C.linen : C.cream),
  });
  if (!lite) {
    p.lathe({
      profile: [[capR * 0.16, stipeH * 0.76], [capR * 0.58, stipeH * 0.68], [capR * 0.5, stipeH * 0.64], [capR * 0.16, stipeH * 0.7]],
      seg: segStipe, phase: 6, at: [x, y0, z], color: C.cream,
    });
  } else {
    p.lathe({
      profile: [[capR * 0.16, stipeH * 0.74], [capR * 0.52, stipeH * 0.67], [capR * 0.16, stipeH * 0.69]],
      seg: segStipe, phase: 6, at: [x, y0, z], color: C.cream,
    });
  }
  const capProf = lite
    ? [[0, capBase], [capR * 0.62, capBase - 0.005], [capR * 0.96, capBase + 0.02], [capR, capBase + capH * 0.28], [capR * 0.86, capBase + capH * 0.58], [capR * 0.5, capBase + capH * 0.86], [0, top]]
    : [[0, capBase], [capR * 0.55, capBase - 0.012], [capR * 0.9, capBase + 0.015], [capR, capBase + capH * 0.22], [capR * 0.96, capBase + capH * 0.46], [capR * 0.76, capBase + capH * 0.72], [capR * 0.42, capBase + capH * 0.92], [0, top]];
  p.lathe({
    profile: capProf, seg: segCap, phase: 4, at: [x, y0, z],
    color: ({ band }) => (band <= 1 ? C.mossDark : band <= 2 ? rimCol : band <= (lite ? 3 : 4) ? capCol : rimCol),
  });
  spots.forEach(([ang, rr, size, col], i) => {
    const a = ang * DEG;
    const ry = capH * Math.sqrt(Math.max(0.05, 1 - (rr / capR) * (rr / capR) * 0.86));
    capSpot(p, {
      cx: x, cz: z, ang, rr, y: y0 + capBase + capH * 0.22 + ry * 0.78,
      normalK: 0.55 + rr * 0.5, size, color: col || (i % 2 ? C.linen : C.cream),
    });
  });
}

function tinyShroom(p, { x, z, y, h, capR, capCol, lite }) {
  p.tube({ points: [[x, y, z], [x + 0.02, y + h * 0.62, z], [x, y + h * 0.72, z]], radii: [0.055, 0.045, 0.06], seg: lite ? 4 : 6, phase: 45, color: C.linen });
  const cb = y + h * 0.66, top = y + h;
  p.lathe({
    profile: lite
      ? [[0, cb], [capR * 0.92, cb + 0.02], [capR, cb + (top - cb) * 0.35], [capR * 0.55, cb + (top - cb) * 0.85], [0, top]]
      : [[0, cb], [capR * 0.7, cb - 0.005], [capR * 0.98, cb + 0.03], [capR, cb + (top - cb) * 0.35], [capR * 0.72, cb + (top - cb) * 0.78], [0, top]],
    seg: lite ? 6 : 8, phase: 0,
    color: ({ band }) => (band <= 1 ? C.mossDark : capCol),
  });
}

function buildMushroom(lod) {
  const root = new Part('giant_luminous_mushroom');
  const p = root;
  // moss + stone base clump
  p.lathe({
    profile: lod
      ? [[0, 0], [1.12, 0], [1.18, 0.1], [0.95, 0.26], [0.5, 0.36], [0, 0.38]]
      : [[0, 0], [1.1, 0], [1.2, 0.06], [1.16, 0.16], [1.0, 0.25], [0.74, 0.32], [0.4, 0.36], [0, 0.38]],
    seg: lod ? 10 : 14, phase: 10,
    color: ({ band }) => (band <= 1 ? C.mossDark : band <= 3 ? C.moss : C.mossLight),
  });
  const stones = lod
    ? [[0.92, 0.15, -0.55, 0.24, C.stone], [-0.85, 0.14, 0.5, 0.22, C.mossDark]]
    : [[0.92, 0.15, -0.55, 0.24, C.stone], [-0.86, 0.14, 0.52, 0.22, C.stoneDark], [0.35, 0.14, 0.92, 0.2, C.stoneLight], [-0.3, 0.13, -0.92, 0.19, C.mossDark], [0.62, 0.13, 0.66, 0.17, C.mossLight]];
  for (const [x, y, z, rad, col] of stones) {
    p.ico({ r: rad, detail: 0, floor: -rad * 0.55, at: [x, y, z], scale: [1.2, 0.62, 1.0], rot: [0, 30 + rad * 200, 0], color: col });
  }

  // hero mushroom: thick stipe, skirt, big spotted cap
  p.lathe({
    profile: lod
      ? [[0, 0.2], [0.44, 0.2], [0.3, 0.55], [0.24, 1.5], [0.26, 2.1], [0.22, 2.6], [0, 2.68]]
      : [[0, 0.2], [0.46, 0.2], [0.42, 0.32], [0.31, 0.62], [0.26, 1.2], [0.23, 1.9], [0.27, 2.14], [0.22, 2.5], [0.25, 2.68], [0, 2.72]],
    seg: lod ? 8 : 12, phase: 8,
    color: ({ band }) => (band <= 1 ? C.mossDark : band % 3 === 0 ? C.stipeDark : band % 3 === 1 ? C.linen : C.cream),
  });
  p.lathe({
    profile: lod
      ? [[0.21, 2.13], [0.44, 2.03], [0.2, 2.05]]
      : [[0.21, 2.16], [0.46, 2.06], [0.42, 2.0], [0.21, 2.07]],
    seg: lod ? 8 : 12, phase: 8, color: C.linen,
  });
  p.lathe({
    profile: lod
      ? [[0, 2.6], [0.8, 2.58], [1.22, 2.68], [1.2, 2.9], [0.95, 3.28], [0.55, 3.6], [0, 3.8]]
      : [[0, 2.58], [0.68, 2.57], [1.04, 2.59], [1.22, 2.65], [1.26, 2.78], [1.18, 2.94], [1.0, 3.2], [0.72, 3.48], [0.38, 3.72], [0, 3.8]],
    seg: lod ? 10 : 16, phase: 5,
    color: ({ band }) => (band <= 1 ? C.mossDark : band <= (lod ? 2 : 3) ? C.teal : band <= (lod ? 4 : 6) ? C.moss : C.mossLight),
  });
  const heroSpots = lod
    ? [[25, 0.6, 0.19], [140, 0.78, 0.21], [255, 0.5, 0.18], [330, 0.86, 0.19]]
    : [[20, 0.52, 0.19], [75, 0.32, 0.15], [125, 0.74, 0.21], [178, 0.55, 0.18], [228, 0.86, 0.19], [275, 0.4, 0.16], [320, 0.68, 0.2], [350, 0.95, 0.14], [100, 0.95, 0.13]];
  for (const [ang, rr, size] of heroSpots) {
    const a = ang * DEG;
    const ry = 1.12 * Math.sqrt(Math.max(0.05, 1 - Math.pow(rr / 1.24, 1.55)));
    capSpot(p, {
      cx: 0, cz: 0, ang, rr, y: 2.68 + 0.06 + ry * 0.86,
      normalK: 0.5 + rr * 0.55, size,
      color: (Math.round(ang) % 2) ? C.linen : C.cream,
    });
  }

  // emissive_slot child: underside glow disc + gill fins + lip ring (storm cyan)
  const em = new Part('emissive_slot', [0, 2.5, 0]);
  em.lathe({
    profile: lod
      ? [[0, 2.42], [0.7, 2.42], [1.08, 2.5], [1.04, 2.6], [0, 2.57]]
      : [[0, 2.4], [0.55, 2.41], [0.95, 2.45], [1.1, 2.53], [1.06, 2.61], [0.82, 2.6], [0, 2.57]],
    seg: lod ? 10 : 14, phase: 0,
    color: ({ band }) => (band <= 1 ? C.cyanPale : band <= 2 ? C.cyan : C.cyanDim),
  });
  em.ring({
    R: 1.03, seg: lod ? 10 : 14, at: [0, 2.52, 0],
    section: [[-0.055, -0.05], [0.055, -0.045], [0.055, 0.055], [-0.055, 0.05]],
    color: C.cyan,
  });
  if (!lod) {
    for (let k = 0; k < 9; k += 1) {
      const a = k * 40 + 12;
      const d = dirY(a);
      em.box({
        size: [0.46, 0.1, 0.035], at: [d[0] * 0.56, 2.42, d[2] * 0.56], rot: [0, a, 0], color: C.cyanDim,
      });
    }
  }

  // two smaller mushrooms
  const s1Spots = lod
    ? [[40, 0.34, 0.12], [190, 0.32, 0.11]]
    : [[35, 0.34, 0.13, C.linen], [150, 0.24, 0.11, C.cream], [260, 0.38, 0.12, C.linen], [330, 0.18, 0.09, C.cream]];
  smallShroom(p, {
    x: -0.92, z: -0.78, y0: 0.2, top: 1.95, capR: 0.64, capH: 0.56,
    capCol: C.teal, rimCol: C.tealLight, spots: s1Spots, lite: lod, segStipe: lod ? 8 : 10, segCap: lod ? 9 : 12,
  });
  const s2Spots = lod
    ? [[90, 0.3, 0.11], [250, 0.3, 0.1]]
    : [[70, 0.3, 0.12, C.linen], [175, 0.16, 0.09, C.cream], [280, 0.36, 0.11, C.linen], [345, 0.2, 0.1, C.cream]];
  smallShroom(p, {
    x: 0.74, z: 0.82, y0: 0.2, top: 1.5, capR: 0.6, capH: 0.5,
    capCol: C.moss, rimCol: C.mossLight, spots: s2Spots, lite: lod, segStipe: lod ? 8 : 10, segCap: lod ? 9 : 12,
  });

  // 3 tiny base mushrooms
  const tinies = lod
    ? [[0.5, -0.6, 0.3, 0.22, C.teal], [-0.35, 0.5, 0.26, 0.2, C.moss]]
    : [[0.5, -0.62, 0.3, 0.24, C.teal], [-0.38, 0.48, 0.26, 0.22, C.moss], [-0.05, 0.78, 0.22, 0.2, C.tealLight]];
  for (const [x, z, h, capR, col] of tinies) {
    tinyShroom(p, { x, z, y: 0.3, h, capR, capCol: col, lite: lod });
  }
  return finalize([p, em]);
}

// ===========================================================================
// 2. giant_creeper_root — 4.0 x 3.2 x 1.8 — braided root arch over 2.2 x 2.4 opening
// ===========================================================================
function archPoint(phi, shift = 0) {
  const x = 1.56 * Math.cos(phi);
  const sn = Math.max(0, Math.sin(phi));
  const y = 0.22 + 2.68 * Math.pow(sn, 0.18);
  const z = 0.18 * Math.sin(2 * phi) + shift;
  return [x, y, z];
}
function archFrame(phi) {
  const e = 0.02;
  // t increases as phi decreases
  const p0 = archPoint(phi + e), p1 = archPoint(phi - e);
  const tan = norm3([p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]]);
  const c = archPoint(phi);
  const nrm = norm3([-tan[1], tan[0], 0]); // perpendicular in XY, up/outward
  return { c, tan, nrm };
}

function flower(p, { at, normal, petalCol, centerCol, lite }) {
  const b = basisY(norm3(normal));
  const [x, y, z] = b;
  blob(p, { at, scale: [0.075, 0.06, 0.075], basis: b, color: centerCol });
  const n = 4;
  for (let k = 0; k < n; k += 1) {
    const a = (k / n) * Math.PI * 2 + 0.4;
    const puff = [Math.cos(a) * 0.128, Math.sin(a) * 0.128, 0];
    const pos = [
      at[0] + x[0] * puff[0] + y[0] * puff[1],
      at[1] + x[1] * puff[0] + y[1] * puff[1],
      at[2] + x[2] * puff[0] + y[2] * puff[1],
    ];
    if (!lite) blob(p, { at: pos, scale: [0.085, 0.055, 0.085], basis: b, color: petalCol });
    else blob(p, { at: pos, scale: [0.09, 0.055, 0.09], basis: b, color: petalCol });
  }
}

function buildCreeperRoot(lod) {
  const p = new Part('giant_creeper_root');
  const D = DEG;
  // two mossy earth mounds (elongated in Z to carry 1.8 m depth)
  for (const s of [-1, 1]) {
    p.ico({
      r: 1, detail: 1, floor: -1, at: [s * 1.58, 0.44, 0],
      scale: [0.44, 0.44, 0.9], rot: [0, s * 10, 0],
      color: s < 0 ? C.mossDark : C.moss,
    });
    // earth/stone + moss clumps on mounds
    const patches = lod
      ? [[s * 1.52, 0.7, 0.5, 0.24, s < 0 ? C.moss : C.mossLight], [s * 1.78, 0.24, 0.62, 0.18, C.stone]]
      : [[s * 1.5, 0.74, 0.5, 0.26, s < 0 ? C.moss : C.mossLight], [s * 1.78, 0.24, 0.64, 0.2, C.stone], [s * 1.66, 0.26, -0.66, 0.2, C.stoneDark], [s * 1.32, 0.7, -0.44, 0.22, C.mossDark], [s * 1.86, 0.18, -0.34, 0.16, C.rootDark]];
    for (const [x, y, z, rad, col] of patches) {
      blob(p, { at: [x, y, z], scale: [rad, rad * 0.5, rad * 1.15], color: col });
    }
  }
  // braided arch: 3 twisting root strands
  const nStrands = 3;
  const nPts = lod ? 9 : 16;
  const helixTurns = 2.3;
  const seg = lod ? 4 : 7;
  const strandCols = [C.bark, C.barkLight, C.timber];
  for (let k = 0; k < nStrands; k += 1) {
    const pts = [];
    const radii = [];
    for (let i = 0; i < nPts; i += 1) {
      const t = i / (nPts - 1);
      const phi = Math.PI * (1 - t);
      const { c, nrm } = archFrame(phi);
      const a = t * Math.PI * 2 * helixTurns + (k * Math.PI * 2) / nStrands;
      const hr = 0.155;
      const zOff = Math.sin(a) * hr * 0.7;
      pts.push([c[0] + nrm[0] * Math.cos(a) * hr, c[1] + nrm[1] * Math.cos(a) * hr, c[2] + zOff]);
      const taper = 1 + 0.28 * Math.pow(1 - t, 2) + 0.18 * Math.pow(t, 3);
      radii.push(0.125 * taper);
    }
    p.tube({ points: pts, radii, seg, phase: 45, color: strandCols[k] });
  }
  // bark ridge knobs along the arch crown
  const knobs = lod
    ? [[0.22, 0.34], [0.42, -0.32], [0.62, 0.3], [0.82, -0.28]]
    : [[0.14, 0.3], [0.26, -0.32], [0.38, 0.35], [0.5, -0.3], [0.62, 0.32], [0.74, -0.34], [0.86, 0.28]];
  for (const [t, ang] of knobs) {
    const phi = Math.PI * (1 - t);
    const { c, nrm } = archFrame(phi);
    const r = 0.3;
    blob(p, {
      at: [c[0] + nrm[0] * Math.cos(ang) * r, c[1] + nrm[1] * Math.cos(ang) * r, c[2] + Math.sin(ang) * r],
      scale: [0.17, 0.12, 0.15], rot: [20, t * 200, 10], color: t * 10 % 2 < 1 ? C.barkLight : C.bark,
    });
  }
  // root flares at both feet
  const flareDefs = lod
    ? [[-1, 0.84], [1, 0.84]]
    : [[-1, 0.86], [-1, -0.86], [-1, 0.06], [1, 0.86], [1, -0.86], [1, 0.06]];
  for (const [s, zEnd] of flareDefs) {
    const pts = [
      [s * 1.44, 0.78, zEnd * 0.12],
      [s * (zEnd > 0.3 || zEnd < -0.3 ? 1.94 : 2.0), 0.58, zEnd * 0.53],
      [s * (zEnd > 0.3 || zEnd < -0.3 ? 1.9 : 1.96), 0.05, zEnd],
    ];
    p.tube({ points: pts, radii: [0.15, 0.11, 0.045], seg: lod ? 4 : 6, phase: 45, color: s < 0 ? C.bark : C.barkLight });
  }
  // 3 hanging vine loops with leaves
  const loops = lod
    ? [[-0.5, 0.32, -0.1, 0.55], [0.25, 0.35, 0.12, 0.75]]
    : [[-0.62, 0.34, -0.14, 0.5], [0.08, 0.36, 0.1, 0.86], [0.62, 0.34, 0.24, 0.62]];
  loops.forEach(([x0, w, z0, drop], li) => {
    const xm = x0 + w * 0.5;
    const topL = archPoint(Math.acos(Math.min(1, x0 / 1.56)));
    const topR = archPoint(Math.acos(Math.min(1, (x0 + w) / 1.56)));
    const yTop = Math.min(topL[1], topR[1]) - 0.14;
    const pts = [
      [x0, yTop, z0],
      [x0 + w * 0.16, yTop - drop * 0.62, z0 + 0.06],
      [xm, yTop - drop, z0 + 0.1],
      [x0 + w * 0.84, yTop - drop * 0.66, z0 - 0.02],
      [x0 + w, yTop, z0],
    ];
    const rr = pts.map((_, i) => (i === 0 || i === pts.length - 1 ? 0.05 : i === 2 ? 0.065 : 0.055));
    p.tube({ points: pts, radii: rr, seg: lod ? 4 : 5, phase: 45, color: C.rootDark });
    // leaves along the loop
    const nLeaves = lod ? 2 : 4;
    for (let k = 0; k < nLeaves; k += 1) {
      const tt = (k + 1) / (nLeaves + 1);
      const idx = 1 + Math.min(1, Math.floor(tt * 2));
      const base = pts[idx];
      const side = k % 2 ? 1 : -1;
      blob(p, {
        at: [base[0] + side * 0.13, base[1] - 0.04 - k * 0.03, base[2] + side * 0.1],
        scale: [0.22, 0.065, 0.13], rot: [0, 40 * k + li * 30, side * 28],
        color: (k + li) % 2 ? C.root : C.rootLight,
      });
    }
  });
  // small flowers on mounds and vines
  const flDefs = lod
    ? [[-1.5, 0.66, 0.36, [0, 1, 0.1], C.linen], [1.42, 0.6, -0.44, [0, 1, -0.1], C.cream]]
    : [[-1.46, 0.68, 0.4, [-0.2, 1, 0.2], C.linen], [1.44, 0.62, -0.46, [0.2, 1, -0.2], C.cream], [-0.28, 1.7, 0.22, [0, 0.4, 1], C.linen], [0.55, 1.62, -0.2, [0, 0.4, -1], C.cream]];
  for (const [x, y, z, n, pc] of flDefs) {
    // tiny stalk
    p.tube({ points: [[x, y - 0.2, z], [x, y, z]], radii: 0.035, seg: lod ? 3 : 4, phase: 45, color: C.rootDark });
    flower(p, { at: [x, y + 0.03, z], normal: n, petalCol: pc, centerCol: C.brassLight, lite: lod });
  }
  return finalize([p]);
}

// ===========================================================================
// 3. giant_bramble — 2.5 x 2.2 x 2.5 — thorny arching canes + berries
// ===========================================================================
function buildBramble(lod) {
  const p = new Part('giant_bramble');
  // central root knot + moss mound
  p.lathe({
    profile: lod
      ? [[0, 0], [0.72, 0], [0.76, 0.08], [0.6, 0.22], [0.32, 0.3], [0, 0.32]]
      : [[0, 0], [0.72, 0], [0.8, 0.06], [0.74, 0.16], [0.58, 0.25], [0.34, 0.31], [0, 0.33]],
    seg: lod ? 8 : 12, phase: 8,
    color: ({ band }) => (band <= 1 ? C.mossDark : band <= 3 ? C.moss : C.mossLight),
  });
  // twisted root knot
  blob(p, { at: [0.04, 0.52, -0.02], scale: [0.38, 0.34, 0.36], color: C.bark });
  const knot = lod
    ? [[0.34, 0.38, 0.16, 0.24, C.barkLight], [-0.34, 0.34, 0.14, 0.22, C.timber]]
    : [[0.34, 0.4, 0.18, 0.25, C.barkLight], [-0.36, 0.34, 0.16, 0.23, C.timber], [0.1, 0.36, -0.36, 0.24, C.bark], [-0.16, 0.3, 0.38, 0.21, C.barkLight]];
  for (const [x, y, z, rad, col] of knot) {
    blob(p, { at: [x, y, z], scale: [rad, rad * 0.9, rad], rot: [0, x * 90, 20], color: col });
  }
  // surface roots
  const rootDefs = lod
    ? [[0, 0.42, 0.42, C.bark], [140, 0.42, 0.4, C.barkLight], [250, 0.4, 0.38, C.timber]]
    : [[0, 0.44, 0.44, C.bark], [90, 0.42, 0.4, C.barkLight], [175, 0.42, 0.38, C.bark], [255, 0.4, 0.4, C.timber]];
  for (const [az, r0, r1, col] of rootDefs) {
    const d = dirY(az);
    p.tube({
      points: [[d[0] * 0.18, 0.46, d[2] * 0.18], [d[0] * (r0 + r1) * 0.5, 0.16, d[2] * (r0 + r1) * 0.5], [d[0] * r1 * 1.85, 0.03, d[2] * r1 * 1.85]],
      radii: [0.13, 0.1, 0.035], seg: lod ? 4 : 6, phase: 45, color: col,
    });
  }
  // 6-7 arching canes (thick, tangled, drooping tips)
  const caneDefs = lod
    ? [
      [4, 1.04, 1.56, 0.3], [56, 0.96, 1.28, 0.46], [94, 1.0, 1.68, 0.28], [158, 0.96, 1.32, 0.44],
      [222, 1.06, 1.74, 0.26], [270, 0.98, 1.4, 0.42], [336, 1.0, 1.5, 0.34],
    ]
    : [
      [4, 1.06, 1.58, 0.28], [56, 0.96, 1.3, 0.48], [94, 1.02, 1.7, 0.26], [158, 0.97, 1.34, 0.46],
      [222, 1.08, 1.76, 0.24], [270, 0.98, 1.4, 0.44], [336, 1.02, 1.52, 0.34],
    ];
  const caneCols = [C.mossDark, C.rootDark, C.moss, C.rootDark, C.mossDark, C.root, C.mossDark];
  caneDefs.forEach(([az, R, H, droop], ci) => {
    const d = dirY(az);
    const nrm = [-d[2], 0, d[0]];
    const ts = lod ? [0, 0.34, 0.68, 1.0] : [0, 0.24, 0.48, 0.7, 0.88, 1.0];
    const ptAt = (t) => {
      const r = 0.24 + (R - 0.24) * Math.pow(t, 0.78);
      const y = 0.34 + H * Math.sin(Math.pow(t, 0.72) * Math.PI * 0.78) - droop * t * t * 0.32;
      return [d[0] * r + nrm[0] * 0.08 * Math.sin(t * 4.2 + ci), y, d[2] * r + nrm[2] * 0.08 * Math.sin(t * 4.2 + ci)];
    };
    const pts = ts.map(ptAt);
    const radii = ts.map((t) => 0.15 - 0.095 * Math.pow(t, 0.85));
    p.tube({ points: pts, radii, seg: lod ? 4 : 6, phase: 45, color: caneCols[ci % caneCols.length] });
    // thorns on the outer side of the cane
    const thornTs = lod
      ? [0.22, 0.4, 0.58, 0.74, 0.88]
      : [0.18, 0.3, 0.42, 0.54, 0.66, 0.78, 0.9];
    thornTs.forEach((t, ti) => {
      const base = ptAt(t);
      const outDir = norm3([d[0] * 0.9 + nrm[0] * (ti % 2 ? 0.4 : -0.4), 0.65 + (ti % 3) * 0.14, d[2] * 0.9 + nrm[2] * (ti % 2 ? 0.4 : -0.4)]);
      const rHere = 0.15 - 0.095 * Math.pow(t, 0.85);
      const p0 = [base[0] + outDir[0] * rHere * 0.55, base[1] + outDir[1] * rHere * 0.55, base[2] + outDir[2] * rHere * 0.55];
      const tLen = 0.2 + 0.06 * Math.sin(ci * 2 + ti);
      const p1 = [p0[0] + outDir[0] * tLen, p0[1] + outDir[1] * tLen, p0[2] + outDir[2] * tLen];
      p.tube({ points: [p0, p1], radii: [0.078, 0.008], seg: lod ? 3 : 4, phase: 45, color: (ci + ti) % 3 === 0 ? C.linen : (ci + ti) % 3 === 1 ? C.brassLight : C.stoneLight });
    });
    // leaf cluster near tip of some canes
    if (ci % 2 === 0 || ci === 3) {
      const tip = ptAt(0.96);
      const nLeaves = lod ? 2 : 3;
      for (let k = 0; k < nLeaves; k += 1) {
        const a = az + (k - 1) * 55;
        const ld = dirY(a);
        blob(p, {
          at: [tip[0] + ld[0] * 0.12, tip[1] + 0.04 - k * 0.04, tip[2] + ld[2] * 0.12],
          scale: [0.22, 0.065, 0.125], rot: [0, a, 16 + k * 12],
          color: k % 2 ? C.root : C.rootLight,
        });
      }
    }
    // 5 web-red berries attached to canes with a short fruit stalk
    if (ci === 1 || ci === 3 || ci === 4 || ci === 5 || ci === 6) {
      const t = ci === 4 ? 0.5 : 0.64;
      const bp = ptAt(t);
      const side = ci % 2 ? 1 : -1;
      const rAt = 0.15 - 0.095 * Math.pow(t, 0.85);
      const berryR = 0.12 + 0.03 * Math.sin(ci * 1.7);
      const offR = rAt + berryR * 0.5;
      const bx = bp[0] + nrm[0] * side * offR;
      const by = bp[1] + 0.02;
      const bz = bp[2] + nrm[2] * side * offR;
      p.tube({
        points: [[bp[0] + nrm[0] * side * rAt * 0.4, bp[1], bp[2] + nrm[2] * side * rAt * 0.4], [bx, by, bz]],
        radii: [0.035, 0.028], seg: lod ? 3 : 4, phase: 45, color: C.bark,
      });
      p.ico({
        r: berryR, detail: lod ? 0 : 1, at: [bx, by + berryR * 0.55, bz],
        color: ci % 2 ? C.red : C.redDark,
      });
      blob(p, { at: [bx, by + berryR * 1.05, bz], scale: [0.085, 0.035, 0.075], rot: [16, az, 0], color: C.mossDark });
    }
  });
  // broken cane stub (one snapped-off cane with a pale splintered top)
  const dStub = dirY(95);
  p.tube({ points: [[dStub[0] * 0.25, 0.32, dStub[2] * 0.25], [dStub[0] * 0.46, 0.7, dStub[2] * 0.46], [dStub[0] * 0.62, 0.94, dStub[2] * 0.62]], radii: [0.15, 0.14, 0.105], seg: lod ? 4 : 6, phase: 45, color: C.mossDark });
  const stubTip = [dStub[0] * 0.64, 0.98, dStub[2] * 0.64];
  for (let k = 0; k < (lod ? 1 : 2); k += 1) {
    p.tube({
      points: [stubTip, [stubTip[0] + dStub[0] * 0.14 + (k ? 0.1 : -0.06), stubTip[1] + 0.13, stubTip[2] + dStub[2] * 0.14]],
      radii: [0.075, 0.015], seg: lod ? 3 : 4, phase: 45, color: k ? C.linen : C.brassLight,
    });
  }
  // small ground leaves + moss/stone bits
  const groundLeaves = lod
    ? [[30, 0.62, C.root], [200, 0.66, C.rootLight]]
    : [[30, 0.62, C.root], [120, 0.68, C.rootDark], [200, 0.66, C.rootLight], [300, 0.64, C.root], [70, 0.86, C.mossLight]];
  for (const [az, rad, col] of groundLeaves) {
    const d = dirY(az);
    blob(p, { at: [d[0] * rad, 0.14, d[2] * rad], scale: [0.24, 0.065, 0.13], rot: [0, az, 14], color: col });
  }
  return finalize([p]);
}

// ===========================================================================
// 4. giant_clover_patch — 2.4 x 0.25 x 2.4 — flat non-solid clover ground cover
// ===========================================================================
function cloverLeafletPoly() {
  return [
    [0, 0], [-0.14, 0.02], [-0.2, 0.14], [-0.15, 0.27], [-0.055, 0.255], [0, 0.185],
    [0.055, 0.255], [0.15, 0.27], [0.2, 0.14], [0.14, 0.02],
  ];
}
function cloverLeafletPolyLite() {
  return [[0, 0], [-0.18, 0.08], [-0.17, 0.25], [0, 0.2], [0.17, 0.25], [0.18, 0.08]];
}

function buildCloverPatch(lod) {
  const p = new Part('giant_clover_patch');
  const r = rng(4041);
  // moss base disc (up to 0.09 m)
  p.lathe({
    profile: lod
      ? [[0, 0], [1.12, 0], [1.18, 0.045], [1.0, 0.08], [0.5, 0.09], [0, 0.09]]
      : [[0, 0], [1.12, 0], [1.19, 0.03], [1.17, 0.065], [1.02, 0.082], [0.72, 0.09], [0.36, 0.092], [0, 0.092]],
    seg: lod ? 12 : 18, phase: 6,
    color: ({ band }) => (band <= 2 ? C.mossDark : band <= 4 ? C.moss : C.mossDark),
  });
  // small moss bumps around the rim
  const bumps = lod
    ? [[0.95, 0.07, 0.35], [-0.9, 0.07, -0.5]]
    : [[0.95, 0.07, 0.35, C.mossDark], [-0.92, 0.07, -0.48, C.mossLight], [0.3, 0.075, -0.92, C.mossDark], [-0.36, 0.07, 0.92, C.mossLight], [0.78, 0.06, -0.66, C.moss]];
  for (const [x, y, z, col] of bumps) {
    p.ico({ r: 0.17, detail: 0, floor: -0.6, at: [x, y + 0.08, z], scale: [1.25, 0.5, 1.05], rot: [0, x * 120, 0], color: col || C.mossDark });
  }
  // clover clusters — 7 big chunky notched clovers (LOD1: 6)
  const clovers = lod
    ? [
      [-0.56, 0.44, 1.68, 20, C.rootLight], [0.58, 0.38, 1.64, 115, C.root], [0.52, -0.5, 1.6, 210, C.rootLight],
      [-0.52, -0.5, 1.66, 300, C.root], [0.0, 0.0, 1.72, 60, C.rootLight], [-0.62, -0.04, 1.42, 150, C.root],
    ]
    : [
      [-0.56, 0.44, 1.78, 20, C.rootLight], [0.58, 0.38, 1.74, 115, C.root], [0.52, -0.5, 1.68, 210, C.rootLight],
      [-0.52, -0.5, 1.74, 300, C.root], [0.0, 0.0, 1.82, 60, C.rootLight], [-0.64, -0.04, 1.48, 150, C.root],
      [0.22, 0.74, 1.56, 250, C.rootLight],
    ];
  const poly = lod ? cloverLeafletPolyLite() : cloverLeafletPoly();
  const depth = lod ? 0.075 : 0.068;
  for (const [cx, cz, sc, yaw, col] of clovers) {
    const cy = 0.145 + 0.025 * Math.abs(Math.sin(cx * 3 + cz));
    // stem
    p.tube({ points: [[cx * 0.88, 0.06, cz * 0.88], [cx, cy + 0.01, cz]], radii: [0.05, 0.04], seg: lod ? 4 : 5, phase: 45, color: C.rootDark });
    // hub
    blob(p, { at: [cx, cy + 0.01, cz], scale: [0.12, 0.05, 0.12], color: C.rootLight });
    for (let k = 0; k < 3; k += 1) {
      const a = (yaw + k * 120) * DEG;
      const dirx = Math.cos(a), dirz = Math.sin(a);
      const ry = Math.atan2(-dirx, -dirz) / DEG;
      const at = [cx + dirx * 0.045 * sc, cy - 0.018 - k * 0.005, cz + dirz * 0.045 * sc];
      const leafCol = k === 1 ? (col === C.root ? C.rootLight : col === C.rootLight ? C.mossLight : C.rootLight) : col;
      p.extrude({
        poly, depth, bevel: 0, at, rot: [-90 + 5, ry, 0], scale: [sc, sc, 1],
        color: leafCol,
      });
    }
  }
  // 2 small linen / brass flower puffs (top <= 0.25 m)
  const flowerDefs = [[-0.28, 0.14, 0.168], [0.34, -0.22, 0.158]];
  for (const [fx, fz, fy] of flowerDefs) {
    p.tube({ points: [[fx * 0.85, 0.06, fz * 0.85], [fx, fy, fz]], radii: [0.045, 0.034], seg: lod ? 4 : 5, phase: 45, color: C.rootDark });
    // center puff
    p.ico({ r: 0.08, detail: lod ? 0 : 1, at: [fx, fy + 0.012, fz], scale: [1, 0.68, 1], color: C.brassLight });
    const petals = lod ? 4 : 5;
    for (let k = 0; k < petals; k += 1) {
      const a = (k / petals) * 360 + 18;
      const dx = Math.cos(a * DEG), dz = Math.sin(a * DEG);
      blob(p, {
        at: [fx + dx * 0.115, fy + 0.006, fz + dz * 0.115], scale: [0.09, 0.052, 0.08],
        rot: [0, -a, 0], color: k % 2 ? C.linen : C.cream,
      });
    }
  }
  // 2 tiny mini clovers (LOD0) / 1 (LOD1)
  const minis = lod ? [[0.76, 0.34, 1.12]] : [[0.76, 0.34, 1.14], [-0.54, -0.78, 1.06]];
  for (const [mx, mz, ms] of minis) {
    const cy = 0.115;
    p.tube({ points: [[mx * 0.92, 0.06, mz * 0.92], [mx, cy, mz]], radii: [0.035, 0.028], seg: 4, phase: 45, color: C.rootDark });
    for (let k = 0; k < 3; k += 1) {
      const a = (k * 120 + mx * 90) * DEG;
      const dirx = Math.cos(a), dirz = Math.sin(a);
      const ry = Math.atan2(-dirx, -dirz) / DEG;
      p.extrude({
        poly, depth: 0.05, bevel: 0, at: [mx + dirx * 0.03 * ms, cy - 0.012, mz + dirz * 0.03 * ms],
        rot: [-90, ry, 0], scale: [ms, ms, 1], color: k % 2 ? C.mossLight : C.moss,
      });
    }
  }
  void r;
  return finalize([p]);
}

// ---------------------------------------------------------------- pipeline
function pack(rawFile, outDir, idOut, ratio = 1.0) {
  execFileSync(process.execPath, [
    path.join(PIPE, 'lod.mjs'), '--in', rawFile, '--out-dir', outDir, '--id', idOut, '--ratios', String(ratio),
  ], { stdio: 'inherit' });
}

function worldStats(file) {
  const { json } = readGlb(file);
  const nodes = json.nodes ?? [];
  const parent = new Array(nodes.length).fill(-1);
  nodes.forEach((n, i) => (n.children ?? []).forEach((c) => { parent[c] = i; }));
  const off = (i) => {
    const t = [0, 0, 0];
    for (let k = i; k >= 0; k = parent[k]) {
      const v = nodes[k].translation ?? [0, 0, 0];
      t[0] += v[0]; t[1] += v[1]; t[2] += v[2];
    }
    return t;
  };
  let tris = 0;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  nodes.forEach((n, i) => {
    if (n.mesh === undefined) return;
    const o = off(i);
    for (const prim of json.meshes[n.mesh].primitives ?? []) {
      tris += Math.round((json.accessors[prim.indices]?.count ?? 0) / 3);
      const acc = json.accessors[prim.attributes.POSITION];
      for (let c = 0; c < 3; c += 1) {
        min[c] = Math.min(min[c], acc.min[c] + o[c]);
        max[c] = Math.max(max[c], acc.max[c] + o[c]);
      }
    }
  });
  return { tris, min, max, size: [0, 1, 2].map((c) => max[c] - min[c]) };
}

const DEFS = [
  {
    name: 'giant_luminous_mushroom',
    solid: true,
    parts: buildMushroom,
    meta: {
      wave: 2, lane: 'W2-L', theme: 'wild', tags: ['super_nature', 'wild'],
      emissive_slot: true,
      aether_use: 'Giant three-mushroom cluster with spotted caps and a storm-cyan glowing gill underside for the wild woodland biome.',
    },
  },
  {
    name: 'giant_creeper_root',
    solid: true,
    parts: buildCreeperRoot,
    meta: {
      wave: 2, lane: 'W2-L', theme: 'wild', tags: ['super_nature', 'wild'],
      aether_use: 'Four-metre braided creeper root arch rising from two mossy mounds, framing a clear wild-biome passage.',
    },
  },
  {
    name: 'giant_bramble',
    solid: true,
    parts: buildBramble,
    meta: {
      wave: 2, lane: 'W2-L', theme: 'wild', tags: ['super_nature', 'wild'],
      aether_use: 'Two-and-a-half-metre tangled wild bramble bush with chunky conical thorns, web-red berries and a snapped cane.',
    },
  },
  {
    name: 'giant_clover_patch',
    solid: false,
    parts: buildCloverPatch,
    meta: {
      wave: 2, lane: 'W2-L', theme: 'wild', tags: ['super_nature', 'wild'],
      aether_use: 'Flat non-solid super-nature clover patch ground cover with chunky three-leaflet clovers and small linen flower puffs.',
    },
  },
];

function buildAsset(def) {
  fs.mkdirSync(RAW, { recursive: true });
  const outDir = path.join(OUT, def.name);
  fs.mkdirSync(outDir, { recursive: true });
  const raw0 = path.join(RAW, `${def.name}_raw0.glb`);
  const raw1 = path.join(RAW, `${def.name}_raw1.glb`);
  writeProp(raw0, def.name, def.parts(0));
  writeProp(raw1, def.name, def.parts(1));
  pack(raw0, outDir, def.name);
  const tmp = path.join(RAW, '_lods');
  fs.mkdirSync(tmp, { recursive: true });
  pack(raw1, tmp, `${def.name}_auth1`);
  fs.copyFileSync(path.join(tmp, `${def.name}_auth1_lod0.glb`), path.join(outDir, `${def.name}_lod1.glb`));
  const s0 = worldStats(path.join(outDir, `${def.name}_lod0.glb`));
  const s1 = worldStats(path.join(outDir, `${def.name}_lod1.glb`));
  const sidecar = {
    id: def.name,
    size_m: s0.size.map((v) => Number(v.toFixed(2))),
    place: 'floor',
    solid: def.solid,
    tris_lod0: s0.tris,
    tris_lod1: s1.tris,
    ...def.meta,
  };
  fs.writeFileSync(path.join(outDir, `${def.name}.json`), JSON.stringify(sidecar, null, 2) + '\n');
  console.log(`${def.name}: lod0=${s0.tris} lod1=${s1.tris} (${(s1.tris / s0.tris * 100).toFixed(1)}%) size=${s0.size.map((v) => v.toFixed(2)).join('x')} min_y=${s0.min[1].toFixed(3)}`);
}

for (const def of DEFS) buildAsset(def);
