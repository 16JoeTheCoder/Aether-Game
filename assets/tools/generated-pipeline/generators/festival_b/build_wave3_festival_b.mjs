// build_wave3_festival_b.mjs — deterministic generator for Wave 3 Lane W3-L (festival_b).
// Village fairground props: confetti cannon, podium, flag bunting, prize shelf.
// Usage: node assets/tools/generated-pipeline/generators/festival_b/build_wave3_festival_b.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds, DEG } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');
const REPO = path.resolve(PIPE, '../../..');
const FOLDER = 'festival_b';
const RAW = path.join(REPO, '_work/generated_assets', FOLDER, 'raw');
const OUT = path.join(REPO, 'aether/assets/models/generated', FOLDER);

const C = {
  timber: '#6B4A32',
  timberDark: '#523828',
  timberLight: '#86603F',
  plank: '#775638',
  brass: '#B08A4C',
  brassDark: '#8E6E3A',
  linen: '#D9C9A8',
  linenDark: '#C4B28E',
  cream: '#E6D8B8',
  red: '#BD564D',
  redDark: '#9A4842',
  orange: '#D08A56',
  orangeLight: '#DFA16A',
  teal: '#59C2B3',
  tealDark: '#3E8E84',
  tealGray: '#395463',
  tealGrayLight: '#4A6B7A',
  stone: '#8A8172',
  stoneDark: '#6F685C',
  stoneLight: '#9C9382',
  moss: '#5D744A',
  mossDark: '#4E6340',
  rope: '#A08B66',
  iron: '#3F474E',
  ink: '#2E3338',
};

const rect = (dr, dy) => [[-dr, -dy], [dr, -dy], [dr, dy], [-dr, dy]];
const addBox = (p, size, at, bevel, color, rot = [0, 0, 0]) => p.box({ size, at, bevel, color, rot });

function discZ(p, x, y, z, r, h, seg, color) {
  p.lathe({ profile: [[0, 0], [r, 0], [r, h], [0, h]], seg, at: [x, y, z], rot: [-90, 0, 0], color });
}

function starPoly(ro, ri, n = 5) {
  const pts = [];
  for (let i = 0; i < n * 2; i += 1) {
    const a = (90 + (i * 180) / n) * DEG;
    const rr = i % 2 === 0 ? ro : ri;
    pts.push([rr * Math.cos(a), rr * Math.sin(a)]);
  }
  return pts;
}

function finish(p) {
  const b = bounds([p]);
  const dx = -(b.min[0] + b.max[0]) / 2;
  const dz = -(b.min[2] + b.max[2]) / 2;
  const dy = -b.min[1];
  for (const t of p.tris) t.v = t.v.map((v) => [v[0] + dx, v[1] + dy, v[2] + dz]);
  return p;
}

// ===========================================================================
// 1. festival_confetti_cannon — [0.9, 1.8, 1.2] — confetti cannon on carriage
// ===========================================================================
function buildConfettiCannon(lod) {
  const p = new Part('festival_confetti_cannon');
  const el = -50; // barrel elevation rotation (deg) -> points up-forward (-Z)
  const B = [0, 0.78, 0.20];
  // local +Y after rot X(el) -> (0, cos(el), sin(el))
  const axis = [0, Math.cos(el * DEG), Math.sin(el * DEG)]; // (0, 0.643, -0.766)
  const up = [0, -Math.sin(el * DEG), Math.cos(el * DEG)]; // (0, 0.766, 0.643)
  const P = (t) => [B[0] + axis[0] * t, B[1] + axis[1] * t, B[2] + axis[2] * t];

  // wheels (solid timber discs with iron tyre band + brass hubs)
  const wprof = lod
    ? [[0, 0], [0.33, 0], [0.36, 0.04], [0.36, 0.08], [0.33, 0.12], [0, 0.12]]
    : [[0, 0], [0.33, 0], [0.36, 0.035], [0.36, 0.085], [0.33, 0.12], [0, 0.12]];
  for (const s of [-1, 1]) {
    p.lathe({
      profile: wprof, seg: lod ? 9 : 12, at: [s * 0.42, 0.36, 0.10], rot: [0, 0, s * 90],
      color: ({ band }) => (band === 2 ? C.iron : band === 1 || band === 3 ? C.timberDark : C.timber),
    });
    // brass hub cap
    p.lathe({
      profile: [[0, 0], [0.085, 0], [0.10, 0.015], [0.10, 0.04], [0, 0.05]],
      seg: lod ? 6 : 8, at: [s * 0.465, 0.36, 0.10], rot: [0, 0, s * 90], color: C.brass,
    });
    if (!lod) {
      for (let k = 0; k < 4; k += 1) {
        const a = (45 + k * 90) * DEG;
        addBox(p, [0.03, 0.065, 0.065], [s * 0.425, 0.36 + 0.26 * Math.sin(a), 0.10 + 0.26 * Math.cos(a)], 0, C.brassDark);
      }
    }
  }

  // timber carriage bed, axle, front rest leg
  for (const s of [-1, 1]) {
    addBox(p, [0.10, 0.15, 0.90], [s * 0.22, 0.47, -0.03], lod ? 0 : 0.015, C.timber);
    if (!lod) addBox(p, [0.115, 0.055, 0.06], [s * 0.22, 0.50, -0.445], 0, C.brass);
  }
  addBox(p, [0.54, 0.11, 0.10], [0, 0.46, -0.41], 0, C.timberDark);
  addBox(p, [0.54, 0.11, 0.10], [0, 0.46, 0.39], 0, C.timberDark);
  addBox(p, [0.46, 0.10, 0.26], [0, 0.52, 0.08], 0, C.timberDark);
  p.tube({ points: [[-0.42, 0.36, 0.10], [0.42, 0.36, 0.10]], radii: 0.048, seg: lod ? 4 : 6, phase: 45, color: C.iron });
  addBox(p, [0.12, 0.46, 0.12], [0, 0.23, -0.43], lod ? 0 : 0.012, C.timberDark);
  addBox(p, [0.16, 0.06, 0.16], [0, 0.03, -0.43], 0, C.brassDark);

  // barrel (teal-gray body, brass breech + funnel rim, closed hollow mouth)
  p.lathe({
    profile: lod
      ? [[0, 0], [0.23, 0.03], [0.25, 0.30], [0.24, 0.62], [0.30, 0.84], [0.35, 0.97], [0.32, 1.0], [0, 0.84]]
      : [[0, 0], [0.19, 0], [0.235, 0.035], [0.255, 0.12], [0.25, 0.34], [0.235, 0.58], [0.245, 0.72],
        [0.30, 0.83], [0.35, 0.94], [0.355, 0.99], [0.32, 1.00], [0.25, 0.90], [0.15, 0.82], [0, 0.80]],
    seg: lod ? 9 : 12, at: B, rot: [el, 0, 0],
    color: ({ band }) => {
      if (lod) return band <= 1 ? C.brassDark : band >= 4 ? C.brass : C.tealGray;
      if (band <= 1) return C.brassDark;
      if (band >= 10) return C.brass;
      return band === 5 ? C.tealGrayLight : C.tealGray;
    },
  });
  // orange bands + brass funnel collar around the barrel
  const bands = lod
    ? [{ t: 0.42, R: 0.252, dr: 0.024, dy: 0.06, col: C.orange, seg: 9 }]
    : [
      { t: 0.36, R: 0.253, dr: 0.024, dy: 0.06, col: C.orange, seg: 12 },
      { t: 0.70, R: 0.243, dr: 0.024, dy: 0.055, col: C.orange, seg: 12 },
      { t: 0.86, R: 0.292, dr: 0.022, dy: 0.04, col: C.brass, seg: 12 },
    ];
  for (const bd of bands) {
    p.ring({
      R: bd.R, section: rect(bd.dr, bd.dy), seg: bd.seg, at: P(bd.t), rot: [el, 0, 0], color: bd.col,
    });
  }
  // cradle blocks + strap arcs under the barrel
  addBox(p, [0.30, 0.20, 0.14], [0, 0.64, 0.055], 0, C.timberDark);
  addBox(p, [0.28, 0.42, 0.13], [0, 0.76, -0.195], lod ? 0 : 0.012, C.timberDark);
  if (!lod) {
    p.ring({ R: 0.268, section: rect(0.024, 0.045), seg: 6, a0: 110, a1: 250, at: P(0.22), rot: [el, 0, 0], color: C.tealGrayLight });
    p.ring({ R: 0.255, section: rect(0.024, 0.045), seg: 6, a0: 110, a1: 250, at: P(0.56), rot: [el, 0, 0], color: C.tealGrayLight });
  } else {
    p.ring({ R: 0.268, section: rect(0.024, 0.045), seg: 4, a0: 120, a1: 240, at: P(0.22), rot: [el, 0, 0], color: C.tealGrayLight });
  }

  // confetti burst packed in the muzzle: closed starbursts + chunks + rosettes
  const Pb = P(0.97);
  p.extrude({
    poly: starPoly(0.30, 0.155, 12), depth: lod ? 0.14 : 0.12, bevel: 0,
    at: [Pb[0], Pb[1], Pb[2]], rot: [220, 0, 0], color: C.orangeLight,
  });
  p.extrude({
    poly: starPoly(0.21, 0.10, 8), depth: 0.10, bevel: 0,
    at: [P(1.00)[0], P(1.00)[1], P(1.00)[2]], rot: [220, 0, 0], color: C.red,
  });
  const chunks = lod
    ? [
      [0.00, 0.16, 0.12, 0.07, C.red], [0.15, 0.08, 0.08, 0.062, C.teal],
      [-0.16, 0.06, 0.09, 0.06, C.linen], [0.09, -0.12, 0.10, 0.062, C.orange],
      [-0.11, -0.12, 0.07, 0.058, C.red], [0.0, -0.04, 0.15, 0.06, C.brass],
      [0.18, -0.02, 0.05, 0.058, C.linen], [-0.18, -0.02, 0.05, 0.055, C.teal],
    ]
    : [
      [0.00, 0.17, 0.12, 0.07, C.red], [0.15, 0.10, 0.08, 0.062, C.teal],
      [-0.16, 0.08, 0.09, 0.06, C.linen], [0.10, -0.13, 0.10, 0.064, C.orange],
      [-0.12, -0.14, 0.07, 0.06, C.red], [0.21, -0.03, 0.04, 0.056, C.linen],
      [-0.21, -0.02, 0.04, 0.055, C.teal], [0.03, 0.06, 0.15, 0.066, C.brass],
      [-0.05, -0.05, 0.15, 0.06, C.orange], [0.1, 0.15, 0.05, 0.058, C.red],
      [-0.11, 0.15, 0.05, 0.055, C.linen], [0.0, -0.16, 0.06, 0.056, C.teal],
    ];
  for (const [u, v, w, r, col] of chunks) {
    const x = Pb[0] + u;
    const y = Pb[1] + up[1] * v + axis[1] * w;
    const z = Pb[2] + up[2] * v + axis[2] * w;
    p.ico({ r, detail: 0, at: [x, y, z], scale: [1, 1, 0.9], color: col });
  }
  const rosettes = lod
    ? [[0.12, 0.02, 0.14, C.linen]]
    : [[0.12, 0.02, 0.14, C.linen], [-0.10, 0.11, 0.12, C.teal], [-0.02, -0.12, 0.13, C.red]];
  for (const [u, v, w, col] of rosettes) {
    p.extrude({
      poly: starPoly(0.08, 0.038, 6), depth: 0.035, bevel: 0,
      at: [Pb[0] + u, Pb[1] + up[1] * v + axis[1] * w, Pb[2] + up[2] * v + axis[2] * w],
      rot: [220, 0, 0], color: col,
    });
  }

  // burst-star pictogram plaque on the front of the carriage
  addBox(p, [0.08, 0.08, 0.08], [0, 0.62, -0.49], 0, C.timber);
  addBox(p, [0.40, 0.32, 0.05], [0, 0.62, -0.52], lod ? 0 : 0.012, C.timberDark);
  addBox(p, [0.33, 0.25, 0.022], [0, 0.62, -0.553], 0, C.linen);
  p.extrude({
    poly: starPoly(0.125, 0.058, 8), depth: 0.028, bevel: 0,
    at: [0, 0.62, -0.572], color: C.orange,
  });
  if (!lod) {
    for (const [sx, sy] of [[-0.16, 0.74], [0.16, 0.74], [-0.16, 0.50], [0.16, 0.50]]) {
      addBox(p, [0.035, 0.035, 0.02], [sx, sy, -0.575], 0, C.brassDark);
    }
  }

  // rope pull lanyard + brass ring handle
  p.tube({
    points: lod
      ? [[0.10, 0.86, 0.34], [0.16, 0.56, 0.41]]
      : [[0.10, 0.86, 0.34], [0.16, 0.74, 0.41], [0.18, 0.56, 0.42], [0.15, 0.40, 0.39]],
    radii: 0.028, seg: lod ? 4 : 5, phase: 45, color: C.rope,
  });
  if (!lod) p.ico({ r: 0.052, detail: 0, at: [0.10, 0.86, 0.34], color: C.rope });
  p.ring({
    R: 0.085, section: rect(0.028, 0.032), seg: lod ? 6 : 8, at: [0.15, 0.31, 0.385],
    rot: [90, 0, 0], color: C.brass,
  });
  return { part: finish(p), solid: true };
}

// ===========================================================================
// 2. festival_podium — [3.0, 1.4, 2.2] — three-step podium plinth
// ===========================================================================
function buildPodium(lod) {
  const p = new Part('festival_podium');
  // base plinth
  addBox(p, [2.90, 0.22, 2.14], [0, 0.11, 0], lod ? 0 : 0.04, C.timberDark);
  // centre (tallest) block + two side blocks
  addBox(p, [1.06, 0.94, 1.34], [0, 0.69, 0.33], lod ? 0 : 0.035, C.timber);
  addBox(p, [0.92, 0.58, 1.18], [-0.99, 0.51, 0.38], lod ? 0 : 0.03, C.timber);
  addBox(p, [0.92, 0.58, 1.18], [0.99, 0.51, 0.38], lod ? 0 : 0.03, C.plank);
  // flat standable top boards
  addBox(p, [0.98, 0.035, 1.26], [0, 1.18, 0.33], lod ? 0 : 0.008, C.plank);
  addBox(p, [0.84, 0.035, 1.10], [-0.99, 0.81, 0.38], 0, C.timberLight);
  addBox(p, [0.84, 0.035, 1.10], [0.99, 0.81, 0.38], 0, C.timberLight);
  // front fascia plates (for pictograms)
  addBox(p, [0.84, 0.66, 0.06], [0, 0.72, -0.36], lod ? 0 : 0.015, C.plank);
  addBox(p, [0.70, 0.40, 0.06], [-0.99, 0.54, -0.24], lod ? 0 : 0.015, C.timberLight);
  addBox(p, [0.70, 0.40, 0.06], [0.99, 0.54, -0.24], lod ? 0 : 0.015, C.timberLight);

  // front pictograms: star (centre), flag (left), laurel (right)
  discZ(p, 0, 0.72, -0.391, 0.29, 0.02, lod ? 8 : 12, C.linen);
  if (!lod) {
    for (const s of [-1, 1]) {
      p.ring({
        R: 0.255, section: rect(0.018, 0.02), seg: 6, a0: s < 0 ? 200 : 20, a1: s < 0 ? 340 : 160,
        at: [0, 0.72, -0.418], rot: [90, 0, 0], color: C.brassDark,
      });
    }
  }
  p.extrude({ poly: starPoly(0.20, 0.09), depth: 0.03, bevel: 0, at: [0, 0.72, -0.42], color: C.orange });
  discZ(p, -0.99, 0.54, -0.271, 0.17, 0.018, lod ? 8 : 10, C.linen);
  addBox(p, [0.032, 0.25, 0.028], [-1.08, 0.54, -0.30], 0, C.brass);
  p.extrude({
    poly: [[0, 0.09], [0.17, 0.09], [0.12, 0], [0.17, -0.09], [0, -0.09]], depth: 0.026, bevel: 0,
    at: [-1.06, 0.54, -0.30], color: C.red,
  });
  discZ(p, 0.99, 0.54, -0.271, 0.17, 0.018, lod ? 8 : 10, C.linen);
  p.ring({ R: 0.115, section: rect(0.018, 0.022), seg: lod ? 4 : 6, a0: 20, a1: 160, at: [0.99, 0.55, -0.30], rot: [90, 0, 0], color: C.brassDark });
  p.ring({ R: 0.115, section: rect(0.018, 0.022), seg: lod ? 4 : 6, a0: 200, a1: 340, at: [0.99, 0.55, -0.30], rot: [90, 0, 0], color: C.brassDark });
  p.extrude({ poly: starPoly(0.065, 0.03), depth: 0.024, bevel: 0, at: [0.99, 0.55, -0.302], color: C.orange });

  // brass corner strips on the blocks + plinth brackets
  const strips = [
    // centre block vertical corners
    [-0.51, 0.72, -0.31, 0.90], [0.51, 0.72, -0.31, 0.90],
    [-0.51, 0.72, 0.98, 0.90], [0.51, 0.72, 0.98, 0.90],
    // side blocks front + back corners
    [-1.43, 0.54, -0.19, 0.56], [-0.55, 0.54, -0.19, 0.56],
    [-1.43, 0.54, 0.95, 0.56], [-0.55, 0.54, 0.95, 0.56],
    [0.55, 0.54, -0.19, 0.56], [1.43, 0.54, -0.19, 0.56],
    [0.55, 0.54, 0.95, 0.56], [1.43, 0.54, 0.95, 0.56],
  ];
  const drawStrips = lod ? strips.filter((_, i) => i % 3 === 0) : strips;
  for (const [x, y, z, h] of drawStrips) {
    addBox(p, [0.065, h, 0.065], [x, y, z], 0, C.brass);
  }
  for (const [x, z] of [[-1.41, -1.03], [1.41, -1.03], [-1.41, 1.03], [1.41, 1.03]]) {
    addBox(p, [0.16, 0.07, 0.032], [x, 0.19, z], 0, C.brass);
    if (!lod) addBox(p, [0.032, 0.07, 0.16], [x, 0.19, z], 0, C.brass);
  }
  if (!lod) {
    // brass top edge trims along the three block fronts
    addBox(p, [0.92, 0.04, 0.05], [0, 1.16, -0.39], 0, C.brass);
    addBox(p, [0.76, 0.04, 0.05], [-0.99, 0.79, -0.27], 0, C.brass);
    addBox(p, [0.76, 0.04, 0.05], [0.99, 0.79, -0.27], 0, C.brass);
    // back plank boards + horizontal battens for depth
    addBox(p, [1.06, 0.60, 0.05], [0, 0.74, 1.00], 0, C.plank);
    addBox(p, [0.84, 0.36, 0.05], [-0.99, 0.55, 0.97], 0, C.timber);
    addBox(p, [0.84, 0.36, 0.05], [0.99, 0.55, 0.97], 0, C.timber);
    addBox(p, [0.98, 0.09, 0.04], [0, 0.42, 1.035], 0, C.timberLight);
    addBox(p, [0.98, 0.09, 0.04], [0, 0.78, 1.035], 0, C.timberLight);
    addBox(p, [0.98, 0.09, 0.04], [0, 1.08, 1.035], 0, C.timberLight);
    addBox(p, [0.78, 0.075, 0.04], [-0.99, 0.52, 1.005], 0, C.timberDark);
    addBox(p, [0.78, 0.075, 0.04], [0.99, 0.52, 1.005], 0, C.timberDark);
  }

  // linen runner cloth over the front plinth apron with red trim stripes
  addBox(p, [0.92, 0.028, 0.78], [0, 0.236, -0.675], lod ? 0 : 0.008, C.linenDark);
  p.extrude({
    poly: [[-0.46, 0.23], [0.46, 0.23], [0.46, 0.06], [0.30, 0.01], [0.15, 0.06], [0, 0.01],
      [-0.15, 0.06], [-0.30, 0.01], [-0.46, 0.06]],
    depth: 0.028, bevel: 0, at: [0, 0, -1.085], color: C.linen,
  });
  for (const sx of [-0.38, 0.38]) {
    addBox(p, [0.05, 0.028, 0.78], [sx, 0.252, -0.675], 0, C.red);
    addBox(p, [0.05, 0.16, 0.012], [sx, 0.14, -1.103], 0, C.red);
  }
  if (!lod) {
    for (const sx of [-0.44, 0.44]) {
      p.ico({ r: 0.035, detail: 0, at: [sx, 0.035, -1.09], color: C.brass });
    }
  }

  // two small flags on the back corners
  for (const s of [-1, 1]) {
    p.tube({
      points: [[s * 1.32, 0.22, 0.96], [s * 1.315, 0.85, 0.96], [s * 1.31, 1.43, 0.96]],
      radii: [0.036, 0.032, 0.026], seg: lod ? 4 : 6, phase: 45, color: C.timberLight,
    });
    p.ico({ r: 0.048, detail: 0, at: [s * 1.31, 1.46, 0.96], color: C.brass });
    if (!lod) p.ico({ r: 0.045, detail: 0, at: [s * 1.32, 1.26, 0.96], color: C.rope });
    const poly = s < 0
      ? [[0, 0.09], [0, -0.09], [-0.24, -0.09], [-0.19, 0], [-0.24, 0.09]]
      : [[0, 0.09], [0, -0.09], [0.24, -0.09], [0.19, 0], [0.24, 0.09]];
    p.extrude({
      poly, depth: 0.026, bevel: lod ? 0 : 0.006, at: [s * 1.32, 1.27, 0.96],
      color: s < 0 ? C.red : C.orange,
    });
  }
  if (!lod) {
    // brass plaque tacks / rope lacing on the plinth front corners, moss at the feet
    for (const sx of [-1.26, 1.26]) {
      addBox(p, [0.09, 0.09, 0.035], [sx, 0.12, -1.06], 0, C.brassDark);
    }
    const moss = [[-1.38, 0.05, -0.92, 0.075, C.moss], [1.38, 0.05, 0.92, 0.075, C.mossDark],
      [-1.42, 0.05, 0.86, 0.065, C.mossDark], [1.42, 0.05, -0.88, 0.065, C.moss]];
    for (const [x, y, z, r, col] of moss) {
      p.ico({ r, detail: 0, at: [x, y, z], scale: [1.3, 0.55, 1.05], color: col });
    }
  }
  return { part: finish(p), solid: true };
}

// ===========================================================================
// 3. festival_flag_bunting — [6.0, 3.4, 0.5] — 6 m bunting span, non-solid
// ===========================================================================
function buildFlagBunting(lod) {
  const p = new Part('festival_flag_bunting');
  const PX = 2.83;
  // stone feet + brass plates + moss
  for (const s of [-1, 1]) {
    addBox(p, [0.56, 0.16, 0.48], [s * PX, 0.08, 0], lod ? 0 : 0.04, C.stoneDark);
    addBox(p, [0.42, 0.20, 0.38], [s * PX, 0.26, 0], lod ? 0 : 0.04, C.stone);
    addBox(p, [0.28, 0.045, 0.28], [s * PX, 0.375, 0], 0, C.brassDark);
    if (!lod) {
      addBox(p, [0.06, 0.05, 0.05], [s * (PX - 0.22), 0.17, 0.20], 0, C.brass);
      addBox(p, [0.06, 0.05, 0.05], [s * (PX + 0.22), 0.17, -0.20], 0, C.brass);
    }
  }
  // timber poles with slight inward lean, brass collars + finials
  for (const s of [-1, 1]) {
    p.tube({
      points: [[s * PX, 0.34, 0], [s * (PX - 0.015), 1.85, 0], [s * (PX - 0.03), 3.34, 0]],
      radii: [0.075, 0.064, 0.052], seg: lod ? 5 : 8, phase: 45,
      color: ({ span }) => (span === 0 ? C.timber : C.timberLight),
    });
    p.ico({ r: 0.07, detail: 0, at: [s * (PX - 0.03), 3.40, 0], scale: [1, 1.15, 1], color: C.brass });
    const collars = lod
      ? [{ y: 2.95, R: 0.07 }]
      : [{ y: 0.48, R: 0.082 }, { y: 2.95, R: 0.068 }];
    for (const c of collars) {
      const cx = s * (PX - 0.03 * ((c.y - 0.34) / 3.0));
      p.ring({
        R: c.R, section: rect(0.026, 0.07), seg: lod ? 6 : 8, at: [cx, c.y, 0],
        color: C.brass,
      });
    }
    // rope tie knot + short tail
    p.ico({ r: 0.07, detail: 0, at: [s * (PX - 0.06), 3.16, 0], scale: [1, 1.1, 0.9], color: C.rope });
    if (!lod) {
      p.tube({
        points: [[s * (PX - 0.06), 3.14, 0.03], [s * (PX - 0.05), 3.0, 0.06], [s * (PX - 0.04), 2.88, 0.05]],
        radii: [0.04, 0.034, 0.02], seg: 4, phase: 45, color: C.rope,
      });
    }
  }

  // sagging thick rope between the poles
  const ropeY = (x) => 3.16 - 0.62 * (1 - Math.pow(x / 2.76, 2));
  const ropePts = [];
  const ropeN = lod ? 8 : 13;
  for (let i = 0; i < ropeN; i += 1) {
    const x = -2.76 + (5.52 * i) / (ropeN - 1);
    ropePts.push([x, ropeY(x), 0]);
  }
  p.tube({ points: ropePts, radii: 0.048, seg: lod ? 4 : 6, phase: 45, color: C.rope });

  // 11 chunky closed-solid flags
  const shapes = lod
    ? { tri: [[-0.20, 0], [0.20, 0], [0, -0.44]], rect: [[-0.18, 0], [0.18, 0], [0.18, -0.37], [-0.18, -0.37]],
      sw: [[-0.20, 0], [0.20, 0], [0.20, -0.40], [0, -0.32], [-0.20, -0.40]] }
    : { tri: [[-0.21, 0], [0.21, 0], [0, -0.46]], rect: [[-0.19, 0], [0.19, 0], [0.19, -0.39], [-0.19, -0.39]],
      sw: [[-0.21, 0], [0.21, 0], [0.21, -0.42], [0, -0.33], [-0.21, -0.42]] };
  const pattern = [
    ['tri', C.red], ['tri', C.orange], ['rect', C.linen], ['tri', C.teal], ['sw', C.red],
    ['tri', C.orange], ['tri', C.teal], ['sw', C.linen], ['tri', C.red], ['rect', C.orange], ['tri', C.teal],
  ];
  for (let i = 0; i < 11; i += 1) {
    const x = -2.66 + i * 0.532;
    const y = ropeY(x) - 0.02;
    const [shape, col] = pattern[i];
    const rz = (i % 2 ? 1 : -1) * 2.5;
    p.extrude({
      poly: shapes[shape], depth: 0.045, bevel: lod ? 0 : 0.008,
      at: [x, y, 0], rot: [0, 0, rz], color: col,
    });
    if (!lod && i % 2 === 1) {
      p.ico({ r: 0.036, detail: 0, at: [x, ropeY(x), 0.045], color: C.rope });
    }
  }

  // central star medallion hanging below the rope
  const my = 2.10;
  p.tube({ points: [[0, 2.54, 0], [0, 2.40, 0]], radii: 0.034, seg: lod ? 4 : 5, phase: 45, color: C.rope });
  p.ico({ r: 0.055, detail: 0, at: [0, 2.54, 0], color: C.rope });
  p.ring({
    R: 0.07, section: rect(0.02, 0.026), seg: lod ? 6 : 8, at: [0, 2.35, 0], rot: [90, 0, 0],
    color: C.brass,
  });
  p.lathe({
    profile: lod
      ? [[0, -0.04], [0.22, -0.04], [0.28, 0], [0.22, 0.04], [0, 0.04]]
      : [[0, -0.045], [0.20, -0.045], [0.27, -0.02], [0.29, 0], [0.27, 0.02], [0.20, 0.045], [0, 0.045]],
    seg: lod ? 9 : 14, at: [0, my, 0], rot: [90, 0, 0],
    color: ({ band }) => (lod ? (band === 1 || band === 2 ? C.brass : C.red)
      : (band === 1 || band === 2 || band === 3 || band === 4 ? C.brass : C.red)),
  });
  p.extrude({ poly: starPoly(0.19, 0.085), depth: 0.03, bevel: 0, at: [0, my, -0.062], color: C.linen });
  p.extrude({ poly: starPoly(0.19, 0.085), depth: 0.03, bevel: 0, at: [0, my, 0.062], color: C.linen });
  if (!lod) {
    p.ico({ r: 0.042, detail: 0, at: [0, my, -0.078], color: C.brass });
    for (const s of [-1, 1]) {
      p.ring({
        R: 0.20, section: rect(0.016, 0.02), seg: 5, a0: s < 0 ? 200 : 20, a1: s < 0 ? 340 : 160,
        at: [0, my, -0.052], rot: [90, 0, 0], color: C.brassDark,
      });
    }
  }

  // moss at the stone feet
  const moss = lod
    ? [[-PX - 0.24, 0.055, 0.10, 0.08, C.moss], [PX + 0.24, 0.055, -0.10, 0.08, C.mossDark]]
    : [[-PX - 0.24, 0.055, 0.10, 0.085, C.moss], [PX + 0.24, 0.055, -0.10, 0.085, C.mossDark],
      [-PX + 0.20, 0.05, -0.14, 0.065, C.mossDark], [PX - 0.18, 0.05, 0.14, 0.065, C.moss]];
  for (const [x, y, z, r, col] of moss) {
    p.ico({ r, detail: 0, at: [x, y, z], scale: [1.3, 0.55, 1.05], rot: [0, x * 40, 0], color: col });
  }
  return { part: finish(p), solid: false };
}

// ===========================================================================
// 4. festival_prize_shelf — [1.8, 2.0, 0.6] — 2 m prize display shelf
// ===========================================================================
function trophyCup(p, { x, z, y0, s = 1, seg = 8, handles = false, band = null }) {
  const prof = [[0, 0], [0.10, 0], [0.10, 0.035], [0.042, 0.05], [0.042, 0.11],
    [0.105, 0.185], [0.125, 0.33], [0, 0.33]]
    .map(([r, y]) => [r * s, y * s]);
  p.lathe({
    profile: prof, seg, at: [x, y0, z],
    color: ({ band: b }) => (band !== null && (b === 5 || b === 6) ? band : b <= 1 ? C.brassDark : b === 6 ? C.brass : C.brass),
  });
  if (handles) {
    for (const side of [-1, 1]) {
      p.ring({
        R: 0.072 * s, section: rect(0.017 * s, 0.022 * s), seg: 5,
        a0: side < 0 ? 200 : 20, a1: side < 0 ? 340 : 160,
        at: [x, y0 + 0.225 * s, z], rot: [90, 0, 0], color: C.brass,
      });
    }
  }
}

function rosetteRibbon(p, { x, y0, z, s = 1, color, seg = 10 }) {
  const cy = y0 + 0.24 * s;
  p.lathe({
    profile: [[0, 0], [0.115 * s, 0], [0.125 * s, 0.012], [0.115 * s, 0.028], [0, 0.028]],
    seg, at: [x, cy, z], rot: [-90, 0, 0],
    color: ({ band }) => (band >= 2 ? (color === C.red ? C.orange : C.red) : color),
  });
  p.ico({ r: 0.042 * s, detail: 0, at: [x, cy, z - 0.05], color: C.brass });
  for (const side of [-1, 1]) {
    p.extrude({
      poly: [[-0.04, 0], [0.04, 0], [0.06, -0.16], [0, -0.118], [-0.06, -0.16]],
      depth: 0.022, bevel: 0, at: [x + side * 0.045 * s, y0 + 0.17 * s, z - 0.01],
      rot: [0, 0, side * 14], color,
    });
  }
}

function buildPrizeShelf(lod) {
  const p = new Part('festival_prize_shelf');
  // foot plinth + side posts
  addBox(p, [1.86, 0.09, 0.56], [0, 0.045, 0.15], lod ? 0 : 0.02, C.timber);
  for (const s of [-1, 1]) {
    addBox(p, [0.09, 1.88, 0.46], [s * 0.845, 1.03, 0.16], lod ? 0 : 0.015, C.timberDark);
    // brass foot + top corner brackets
    addBox(p, [0.12, 0.12, 0.12], [s * 0.845, 0.12, -0.05], 0, C.brass);
    addBox(p, [0.12, 0.06, 0.10], [s * 0.845, 1.95, -0.08], 0, C.brass);
    if (!lod) {
      addBox(p, [0.06, 0.12, 0.11], [s * 0.805, 1.86, -0.08], 0, C.brass);
      addBox(p, [0.06, 0.12, 0.30], [s * 0.80, 0.36, 0.20], 0, C.brassDark);
    }
  }
  // back board (3 planks) + cornice
  for (const [bx, col] of [[-0.54, C.timber], [0, C.plank], [0.54, C.timber]]) {
    addBox(p, [0.52, 1.70, 0.06], [bx, 1.03, 0.345], lod ? 0 : 0.012, col);
  }
  addBox(p, [1.84, 0.10, 0.50], [0, 1.94, 0.16], lod ? 0 : 0.02, C.timberDark);
  if (!lod) {
    // back-side battens + brass corner straps
    addBox(p, [1.64, 0.09, 0.045], [0, 0.62, 0.385], 0, C.timberDark);
    addBox(p, [1.64, 0.09, 0.045], [0, 1.28, 0.385], 0, C.timberDark);
    for (const s of [-1, 1]) {
      addBox(p, [0.14, 0.06, 0.03], [s * 0.78, 1.86, 0.39], 0, C.brass);
      addBox(p, [0.06, 0.16, 0.03], [s * 0.80, 1.80, 0.39], 0, C.brass);
    }
  }

  // three shelves with front lips + brass brackets
  const shelfY = [0.40, 0.86, 1.34];
  for (const sy of shelfY) {
    addBox(p, [1.64, 0.065, 0.42], [0, sy, 0.115], lod ? 0 : 0.012, C.timberLight);
    if (!lod) addBox(p, [1.64, 0.045, 0.03], [0, sy - 0.03, -0.105], 0, C.timberDark);
  }
  if (!lod) {
    for (const sy of shelfY) {
      for (const bx of [-0.56, 0.56]) {
        addBox(p, [0.05, 0.10, 0.05], [bx, sy - 0.08, -0.075], 0, C.brass);
      }
    }
  }

  // painted teal panel with star + laurel pictograms on the upper back board
  addBox(p, [0.98, 0.42, 0.03], [0, 1.58, 0.31], lod ? 0 : 0.012, C.tealGray);
  if (!lod) {
    addBox(p, [0.90, 0.024, 0.016], [0, 1.77, 0.292], 0, C.linen);
    addBox(p, [0.90, 0.024, 0.016], [0, 1.39, 0.292], 0, C.linen);
  }
  p.extrude({ poly: starPoly(0.145, 0.065), depth: 0.028, bevel: 0, at: [0, 1.58, 0.30], color: C.orange });
  for (const s of [-1, 1]) {
    p.ring({
      R: 0.215, section: rect(0.017, 0.02), seg: lod ? 4 : 6,
      a0: s < 0 ? 200 : 20, a1: s < 0 ? 340 : 160,
      at: [0, 1.58, 0.292], rot: [90, 0, 0], color: C.linen,
    });
  }

  // linen cloth runner draped over the middle shelf front edge (short scalloped drop)
  addBox(p, [1.32, 0.022, 0.13], [0, 0.903, -0.075], lod ? 0 : 0.006, C.linen);
  p.extrude({
    poly: [[-0.66, 0.90], [0.66, 0.90], [0.66, 0.855], [0.55, 0.805], [0.44, 0.855], [0.33, 0.805],
      [0.22, 0.855], [0.11, 0.805], [0, 0.855], [-0.11, 0.805], [-0.22, 0.855], [-0.33, 0.805],
      [-0.44, 0.855], [-0.55, 0.805], [-0.66, 0.855]],
    depth: 0.022, bevel: 0, at: [0, 0, -0.125], color: C.linen,
  });
  if (!lod) {
    for (const sx of [-0.52, 0.52]) {
      addBox(p, [0.05, 0.05, 0.014], [sx, 0.878, -0.14], 0, C.red);
    }
  }

  // prizes — top shelf (y0 = 1.3725): rosette, crown, small cup
  const topY = 1.3725;
  rosetteRibbon(p, { x: -0.48, y0: topY, z: 0.14, s: 0.95, color: C.red, seg: lod ? 8 : 10 });
  // crown
  p.extrude({
    poly: [[-0.16, 0], [-0.17, 0.15], [-0.11, 0.10], [-0.06, 0.22], [0, 0.12],
      [0.06, 0.22], [0.11, 0.10], [0.17, 0.15], [0.16, 0]],
    depth: 0.13, bevel: lod ? 0 : 0.012, at: [0, topY, 0.10], color: C.brass,
  });
  p.ico({ r: 0.036, detail: 0, at: [-0.075, topY + 0.075, 0.022], scale: [1, 1, 0.6], color: C.red });
  p.ico({ r: 0.036, detail: 0, at: [0.075, topY + 0.075, 0.022], scale: [1, 1, 0.6], color: C.teal });
  p.ico({ r: 0.04, detail: 0, at: [0, topY + 0.12, 0.022], scale: [1, 1, 0.6], color: C.red });
  trophyCup(p, { x: 0.48, z: 0.12, y0: topY, s: 0.78, seg: lod ? 6 : 8, band: C.red });

  // prizes — middle shelf (y0 = 0.8925): boxed medal, cup, small ribbon
  const midY = 0.8925;
  // boxed medal
  addBox(p, [0.34, 0.085, 0.24], [-0.28, midY + 0.0425, 0.13], lod ? 0 : 0.015, C.linen);
  addBox(p, [0.27, 0.02, 0.17], [-0.28, midY + 0.088, 0.13], 0, C.tealGray);
  if (!lod) addBox(p, [0.345, 0.024, 0.245], [-0.28, midY + 0.028, 0.13], 0, C.red);
  p.lathe({
    profile: [[0, 0], [0.075, 0], [0.085, 0.008], [0.075, 0.018], [0, 0.018]],
    seg: lod ? 8 : 10, at: [-0.28, midY + 0.098, 0.13], color: C.brass,
  });
  p.extrude({
    poly: starPoly(0.05, 0.022), depth: 0.016, bevel: 0,
    at: [-0.28, midY + 0.116, 0.13], rot: [-90, 0, 0], color: C.orange,
  });
  trophyCup(p, { x: 0.32, z: 0.12, y0: midY, s: 1.0, seg: lod ? 6 : 8, handles: true, band: C.teal });
  rosetteRibbon(p, { x: 0.66, y0: midY, z: 0.16, s: 0.72, color: C.orange, seg: 8 });

  // prizes — bottom shelf (y0 = 0.4325): big cup, rosette, small cup
  const botY = 0.4325;
  trophyCup(p, { x: -0.36, z: 0.12, y0: botY, s: 1.10, seg: lod ? 6 : 10, handles: !lod, band: C.red });
  rosetteRibbon(p, { x: 0.14, y0: botY, z: 0.15, s: 0.9, color: C.teal, seg: lod ? 8 : 10 });
  trophyCup(p, { x: 0.54, z: 0.13, y0: botY, s: 0.84, seg: lod ? 6 : 8, band: C.brass });

  // bunting swag along the top front edge
  const ropePts = lod
    ? [[-0.86, 2.00, -0.06], [0, 1.86, -0.06], [0.86, 2.00, -0.06]]
    : [[-0.86, 2.00, -0.06], [-0.58, 1.91, -0.06], [-0.28, 1.87, -0.06], [0, 1.86, -0.06],
      [0.28, 1.87, -0.06], [0.58, 1.91, -0.06], [0.86, 2.00, -0.06]];
  p.tube({ points: ropePts, radii: 0.022, seg: lod ? 4 : 5, phase: 45, color: C.rope });
  const flagCols = [C.red, C.orange, C.teal, C.linen];
  const flagN = lod ? 5 : 7;
  for (let i = 0; i < flagN; i += 1) {
    const t = (i + 0.5) / flagN;
    const x = -0.78 + t * 1.56;
    const y = 2.0 - 0.14 * (1 - Math.pow(x / 0.86, 2));
    p.extrude({
      poly: [[-0.065, 0], [0.065, 0], [0, -0.17]], depth: 0.024, bevel: lod ? 0 : 0.006,
      at: [x, y - 0.01, -0.065], color: flagCols[i % flagCols.length],
    });
  }
  return { part: finish(p), solid: true };
}

// ===========================================================================
// Build / pack / sidecars
// ===========================================================================
const DEFS = [
  {
    name: 'festival_confetti_cannon',
    parts: buildConfettiCannon,
    place: 'floor',
    solid: true,
    meta: {
      aether_use: 'Fairground confetti cannon on a two-wheel timber carriage with brass/teal barrel and packed paper burst.',
      wave: 3, lane: 'W3-L', theme: 'village', tags: ['festival', 'village'],
    },
  },
  {
    name: 'festival_podium',
    parts: buildPodium,
    place: 'floor',
    solid: true,
    meta: {
      aether_use: 'Three-step festival podium plinth with brass corner strips, pictogram fronts, linen runner and corner flags.',
      wave: 3, lane: 'W3-L', theme: 'village', tags: ['festival', 'village'],
    },
  },
  {
    name: 'festival_flag_bunting',
    parts: buildFlagBunting,
    place: 'floor',
    solid: false,
    meta: {
      aether_use: 'Six-metre fairground bunting span between two timber poles with sagging rope, eleven flags and star medallion.',
      wave: 3, lane: 'W3-L', theme: 'village', tags: ['festival', 'village'],
    },
  },
  {
    name: 'festival_prize_shelf',
    parts: buildPrizeShelf,
    place: 'floor',
    solid: true,
    meta: {
      aether_use: 'Timber prize display shelf with three shelves, pictogram back board, linen runner and chunky trophy prizes.',
      wave: 3, lane: 'W3-L', theme: 'village', tags: ['festival', 'village'],
    },
  },
];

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
  const off = (i) => { const t = [0, 0, 0]; for (let k = i; k >= 0; k = parent[k]) { const v = nodes[k].translation ?? [0, 0, 0]; t[0] += v[0]; t[1] += v[1]; t[2] += v[2]; } return t; };
  let tris = 0; const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  nodes.forEach((n, i) => {
    if (n.mesh === undefined) return;
    const o = off(i);
    for (const prim of json.meshes[n.mesh].primitives ?? []) {
      tris += Math.round((json.accessors[prim.indices]?.count ?? 0) / 3);
      const acc = json.accessors[prim.attributes.POSITION];
      for (let c = 0; c < 3; c += 1) { min[c] = Math.min(min[c], acc.min[c] + o[c]); max[c] = Math.max(max[c], acc.max[c] + o[c]); }
    }
  });
  return { tris, min, max, size: [0, 1, 2].map((c) => max[c] - min[c]) };
}

function main() {
  fs.mkdirSync(RAW, { recursive: true });
  for (const def of DEFS) {
    const outDir = path.join(OUT, def.name);
    fs.mkdirSync(outDir, { recursive: true });
    const raw0 = path.join(RAW, `${def.name}_raw0.glb`);
    const raw1 = path.join(RAW, `${def.name}_raw1.glb`);
    const authored0 = def.parts(0).part;
    const authored1 = def.parts(1).part;
    writeProp(raw0, def.name, [authored0]);
    writeProp(raw1, def.name, [authored1]);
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
      place: def.place,
      solid: def.solid,
      tris_lod0: s0.tris,
      tris_lod1: s1.tris,
      ...def.meta,
    };
    fs.writeFileSync(path.join(outDir, `${def.name}.json`), JSON.stringify(sidecar, null, 2) + '\n');
    console.log(`${def.name}: authored=${authored0.tris.length}/${authored1.tris.length} lod0=${s0.tris} lod1=${s1.tris} (${(s1.tris / s0.tris * 100).toFixed(1)}%) size=${s0.size.map((v) => v.toFixed(2)).join('x')} min_y=${s0.min[1].toFixed(3)}`);
  }
}

main();
