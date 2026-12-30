// build_wave3_festival_a.mjs — deterministic generator for Wave 3 Lane W3-K (festival_a).
// Village fairground / victory-ceremony props: ring toss, scoreboard, strength bell, cheer stand.
// Usage: node assets/tools/generated-pipeline/generators/festival_a/build_wave3_festival_a.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds, rng, DEG } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');
const REPO = path.resolve(PIPE, '../../..');
const FOLDER = 'festival_a';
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

/** Flat painted disc facing -Z (extends h toward -Z from z). */
function discZ(p, x, y, z, r, h, seg, color) {
  p.lathe({ profile: [[0, 0], [r, 0], [r, h], [0, h]], seg, at: [x, y, z], rot: [-90, 0, 0], color });
}

/** n-point star polygon in XY plane (point up). */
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
// 1. festival_ring_toss — [1.4, 2.0, 1.4] — 2 m ring-toss post
// ===========================================================================
function buildRingToss(lod) {
  const p = new Part('festival_ring_toss');

  // stepped stone base + brass bands
  p.lathe({
    profile: lod
      ? [[0, 0], [0.58, 0], [0.63, 0.06], [0.62, 0.14], [0.44, 0.17], [0.42, 0.21], [0, 0.21]]
      : [[0, 0], [0.56, 0], [0.61, 0.05], [0.62, 0.10], [0.59, 0.14], [0.45, 0.16],
        [0.43, 0.20], [0.40, 0.23], [0, 0.23]],
    seg: lod ? 8 : 12, phase: 15,
    color: ({ band }) => (band <= 1 ? C.stoneDark : band % 2 ? C.stone : C.stoneLight),
  });
  p.ring({
    R: 0.62, section: rect(0.032, 0.035), seg: lod ? 8 : 12, at: [0, 0.085, 0],
    color: C.brass,
  });
  if (!lod) {
    p.ring({ R: 0.465, section: rect(0.025, 0.028), seg: 10, at: [0, 0.168, 0], color: C.brassDark });
  }

  // timber post with front grain strip + brass collars
  addBox(p, [0.22, 1.60, 0.22], [0, 1.02, 0], lod ? 0 : 0.02, C.timber);
  if (!lod) addBox(p, [0.15, 1.56, 0.03], [0, 1.02, -0.115], 0, C.timberLight);
  addBox(p, [0.27, 0.07, 0.27], [0, 0.30, 0], lod ? 0 : 0.01, C.brassDark);
  addBox(p, [0.27, 0.07, 0.27], [0, 1.66, 0], lod ? 0 : 0.01, C.brass);

  // three staggered target boards on the front (-Z)
  const boards = [
    { y: 0.78, w: 1.04, h: 0.26, col: C.timber, rz: 0.8 },
    { y: 1.21, w: 0.86, h: 0.24, col: C.plank, rz: -0.6 },
    { y: 1.60, w: 0.66, h: 0.22, col: C.timberLight, rz: 0.5 },
  ];
  for (const b of boards) {
    addBox(p, [b.w, b.h, 0.11], [0, b.y, -0.165], lod ? 0 : 0.018, b.col, [0, 0, lod ? 0 : b.rz]);
    if (!lod) {
      // brass corner brackets on the outer board corners
      for (const s of [-1, 1]) {
        addBox(p, [0.075, 0.075, 0.022], [s * (b.w / 2 - 0.045), b.y, -0.226], 0, C.brass, [0, 0, b.rz]);
      }
      // concentric painted target rings
      const z = -0.221;
      discZ(p, 0, b.y, z, 0.105, 0.016, 10, C.orange);
      discZ(p, 0, b.y, z - 0.015, 0.064, 0.012, 10, C.linen);
      discZ(p, 0, b.y, z - 0.026, 0.032, 0.012, 8, C.red);
    } else {
      discZ(p, 0, b.y, -0.221, 0.10, 0.02, 8, C.orange);
    }
  }

  // six peg arms at staggered heights
  const pegs = [
    { a: [-0.08, 1.48, 0.0], b: [-0.63, 1.53, 0.0], col: C.timberLight },
    { a: [0.08, 1.34, 0.0], b: [0.63, 1.40, 0.0], col: C.brass },
    { a: [-0.08, 1.10, 0.0], b: [-0.58, 1.06, 0.0], col: C.timberLight },
    { a: [0.08, 0.92, 0.0], b: [0.58, 0.88, 0.0], col: C.timberLight },
    { a: [0.0, 0.56, 0.05], b: [0.03, 0.56, -0.64], col: C.brass },
    { a: [0.0, 1.14, 0.05], b: [0.0, 1.14, 0.60], col: C.timberLight },
  ];
  for (const g of pegs) {
    if (lod && g.b[2] > 0.4) continue; // drop the rear peg on LOD1
    p.tube({ points: [g.a, g.b], radii: [0.055, 0.032], seg: lod ? 4 : 5, phase: 45, color: g.col });
  }

  // three rope/brass rings hanging on pegs
  const hseg = lod ? 6 : 10;
  p.ring({
    R: 0.145, section: rect(0.036, 0.04), seg: hseg, at: [-0.53, 1.43, 0.0],
    rot: [0, 0, 90], color: C.rope,
  });
  p.ring({
    R: 0.14, section: rect(0.036, 0.04), seg: hseg, at: [0.53, 1.30, 0.0],
    rot: [0, 0, 90], color: C.brass,
  });
  p.ring({
    R: 0.14, section: rect(0.036, 0.04), seg: hseg, at: [0.03, 0.47, -0.53],
    rot: [90, 0, 0], color: C.rope,
  });
  if (!lod) {
    // peg-tip / hanging knots
    for (const [x, y, z] of [[-0.58, 1.525, 0.0], [0.58, 1.395, 0.0], [0.03, 0.56, -0.58]]) {
      p.ico({ r: 0.045, detail: 0, at: [x, y, z], color: C.brassDark });
    }
  }

  // two resting rings at the base
  p.ring({
    R: 0.17, section: rect(0.042, 0.042), seg: lod ? 8 : 10, at: [-0.46, 0.065, -0.40],
    rot: [8, 22, 6], color: C.rope,
  });
  p.ring({
    R: 0.155, section: rect(0.04, 0.04), seg: lod ? 8 : 10, at: [0.43, 0.06, 0.44],
    rot: [-6, 35, 4], color: C.brass,
  });

  // pennant on top
  p.tube({ points: [[0, 1.78, 0], [0, 1.95, 0]], radii: [0.042, 0.03], seg: lod ? 4 : 5, phase: 45, color: C.brassDark });
  p.ico({ r: 0.05, detail: 0, at: [0, 1.985, 0], color: C.brass });
  p.extrude({
    poly: [[0, 0.02], [0.34, 0.12], [0, 0.20]], depth: 0.035, bevel: lod ? 0 : 0.008,
    at: [0.02, 1.76, 0], color: C.red,
  });

  if (!lod) {
    // rope lashing + moss / stone pebbles around the base
    addBox(p, [0.245, 0.045, 0.245], [0, 1.78, 0], 0, C.rope);
    const pebbles = [
      [-0.40, 0.05, 0.36, 0.075, C.moss],
      [0.36, 0.055, -0.38, 0.07, C.mossDark],
      [0.52, 0.045, 0.22, 0.065, C.stoneDark],
      [-0.24, 0.045, -0.52, 0.06, C.moss],
    ];
    for (const [x, y, z, r, col] of pebbles) {
      p.ico({ r, detail: 0, at: [x, y, z], scale: [1.25, 0.6, 1.05], rot: [0, x * 90, 0], color: col });
    }
  }
  return { part: finish(p), solid: true };
}

// ===========================================================================
// 2. festival_scoreboard — [1.8, 2.4, 0.6] — 2.4 m blank pictogram scoreboard
// ===========================================================================
function buildScoreboard(lod) {
  const p = new Part('festival_scoreboard');
  const legTilt = 4.7;
  // A-frame legs (front / rear), timber with brass shoes
  for (const sx of [-1, 1]) {
    addBox(p, [0.11, 2.08, 0.11], [sx * 0.78, 1.02, -0.155], lod ? 0 : 0.015, C.timber, [legTilt, 0, 0]);
    addBox(p, [0.11, 2.08, 0.11], [sx * 0.78, 1.02, 0.155], lod ? 0 : 0.015, C.timberDark, [-legTilt, 0, 0]);
    addBox(p, [0.15, 0.09, 0.15], [sx * 0.78, 0.045, -0.228], 0, C.brassDark);
    addBox(p, [0.15, 0.09, 0.15], [sx * 0.78, 0.045, 0.228], 0, C.brassDark);
  }
  // cross rails and stretchers
  addBox(p, [1.58, 0.09, 0.07], [0, 0.30, -0.212], lod ? 0 : 0.01, C.timberDark);
  addBox(p, [1.58, 0.09, 0.07], [0, 0.30, 0.212], 0, C.timberDark);
  for (const sx of [-1, 1]) {
    addBox(p, [0.07, 0.08, 0.44], [sx * 0.78, 0.30, 0], 0, C.timber);
    if (!lod) addBox(p, [0.07, 0.07, 0.38], [sx * 0.78, 0.76, 0], 0, C.timber);
  }
  addBox(p, [1.62, 0.10, 0.13], [0, 1.94, 0], lod ? 0 : 0.015, C.timberDark);

  // wide plank board (3 planks) at the front
  const planks = [
    { y: 1.10, h: 0.35, col: C.timber, rz: 0.5 },
    { y: 1.455, h: 0.35, col: C.plank, rz: -0.4 },
    { y: 1.81, h: 0.35, col: C.timberLight, rz: 0.3 },
  ];
  for (const b of planks) {
    addBox(p, [1.62, b.h, 0.10], [0, b.y, -0.19], lod ? 0 : 0.015, b.col, [0, 0, lod ? 0 : b.rz]);
  }
  // painted field panel on the board front
  addBox(p, [1.34, 0.86, 0.03], [0, 1.40, -0.25], lod ? 0 : 0.01, C.tealGray);
  if (!lod) {
    // cream inner pinstripe frame
    addBox(p, [1.26, 0.026, 0.016], [0, 1.80, -0.27], 0, C.linen);
    addBox(p, [1.26, 0.026, 0.016], [0, 1.00, -0.27], 0, C.linen);
    addBox(p, [0.026, 0.80, 0.016], [-0.63, 1.40, -0.27], 0, C.linen);
    addBox(p, [0.026, 0.80, 0.016], [0.63, 1.40, -0.27], 0, C.linen);
  }

  // brass corner brackets on the board
  const bz = -0.258;
  for (const sx of [-1, 1]) {
    for (const sy of [0.99, 1.81]) {
      if (lod) {
        addBox(p, [0.10, 0.10, 0.025], [sx * 0.73, sy, bz], 0, C.brass);
      } else {
        addBox(p, [0.18, 0.065, 0.025], [sx * 0.69, sy, bz], 0, C.brass, [0, 0, 0]);
        addBox(p, [0.065, 0.18, 0.025], [sx * 0.755, sy + (sy > 1.4 ? -0.06 : 0.06), bz], 0, C.brass);
      }
    }
  }

  // three peg tracks with sliding wooden bead markers
  const rows = [
    { y: 1.68, beads: [-0.38, -0.06, 0.20, 0.46] },
    { y: 1.49, beads: [-0.46, -0.22, 0.10, 0.36] },
    { y: 1.30, beads: [-0.30, 0.02, 0.26, 0.48] },
  ];
  const beadCols = [C.red, C.orange, C.linen, C.brass];
  const rowsToDraw = lod ? rows.slice(0, 2) : rows;
  for (const row of rowsToDraw) {
    addBox(p, [1.18, 0.04, 0.035], [0, row.y, -0.275], 0, C.timberDark);
    if (!lod) {
      addBox(p, [0.05, 0.065, 0.045], [-0.60, row.y, -0.275], 0, C.brassDark);
      addBox(p, [0.05, 0.065, 0.045], [0.60, row.y, -0.275], 0, C.brassDark);
    }
    const beads = lod ? row.beads.filter((_, i) => i % 2 === 0) : row.beads;
    beads.forEach((bx, i) => {
      p.ico({
        r: 0.058, detail: 0, at: [bx, row.y + 0.008, -0.30], scale: [1, 1, 0.88],
        color: beadCols[(i + (row.y > 1.6 ? 0 : row.y > 1.4 ? 1 : 2)) % 4],
      });
    });
  }

  // pictograms: star, flag, hand (no letters/digits) at the bottom of the panel
  const py = 1.09;
  const pz = -0.262;
  // star
  p.extrude({ poly: starPoly(0.125, 0.055), depth: 0.03, bevel: 0, at: [-0.44, py, pz], color: C.orange });
  // flag
  addBox(p, [0.03, 0.27, 0.028], [-0.03, py, pz], 0, C.brass);
  p.extrude({
    poly: [[0, 0.11], [0.19, 0.11], [0.13, 0.0], [0.19, -0.11], [0, -0.11]], depth: 0.028, bevel: 0,
    at: [0.0, py, pz], color: C.red,
  });
  // hand (chunky mitten)
  addBox(p, [0.16, 0.15, 0.03], [0.40, py - 0.055, pz], 0, C.linen);
  for (const fx of [-0.05, 0, 0.05]) addBox(p, [0.038, 0.10, 0.03], [0.40 + fx, py + 0.06, pz], 0, C.linen);
  addBox(p, [0.045, 0.09, 0.03], [0.50, py - 0.02, pz], 0, C.linen, [0, 0, -38]);

  // chalk tray with chalk and eraser
  addBox(p, [1.56, 0.07, 0.13], [0, 0.86, -0.235], lod ? 0 : 0.012, C.timberDark);
  addBox(p, [1.56, 0.045, 0.028], [0, 0.895, -0.295], 0, C.timberDark);
  if (!lod) {
    addBox(p, [0.10, 0.03, 0.03], [-0.34, 0.905, -0.255], 0, C.cream);
    addBox(p, [0.09, 0.03, 0.03], [-0.20, 0.905, -0.245], 0, C.red);
    addBox(p, [0.17, 0.05, 0.08], [0.42, 0.91, -0.25], 0, C.timberLight);
  }

  // bunting posts + swag across the top
  for (const sx of [-1, 1]) {
    addBox(p, [0.07, 0.36, 0.07], [sx * 0.84, 2.10, -0.03], lod ? 0 : 0.01, C.timberLight);
    p.ico({ r: 0.055, detail: 0, at: [sx * 0.84, 2.315, -0.03], color: C.brass });
  }
  const ropePts = lod
    ? [[-0.84, 2.27, -0.10], [0, 2.02, -0.10], [0.84, 2.27, -0.10]]
    : [[-0.84, 2.27, -0.10], [-0.55, 2.13, -0.10], [-0.20, 2.04, -0.10],
      [0.20, 2.04, -0.10], [0.55, 2.13, -0.10], [0.84, 2.27, -0.10]];
  p.tube({ points: ropePts, radii: 0.024, seg: lod ? 4 : 5, phase: 45, color: C.rope });
  if (!lod) {
    p.ico({ r: 0.05, detail: 0, at: [-0.83, 2.26, -0.10], color: C.rope });
    p.ico({ r: 0.05, detail: 0, at: [0.83, 2.26, -0.10], color: C.rope });
  }
  const flagColors = [C.red, C.orange, C.linen, C.brass];
  const flagN = lod ? 5 : 7;
  for (let i = 0; i < flagN; i += 1) {
    const t = (i + 0.5) / flagN;
    const x = -0.74 + t * 1.48;
    const y = 2.27 - 0.23 * (1 - Math.pow((x / 0.84), 2));
    p.extrude({
      poly: [[-0.085, 0], [0.085, 0], [0, -0.20]], depth: 0.028, bevel: lod ? 0 : 0.007,
      at: [x, y - 0.01, -0.11], color: flagColors[i % flagColors.length],
    });
  }
  return { part: finish(p), solid: true };
}

// ===========================================================================
// 3. festival_strength_bell — [2.2, 4.5, 1.8] — 4.5 m strength-bell tower
// ===========================================================================
function buildStrengthBell(lod) {
  const p = new Part('festival_strength_bell');
  // stepped stone plinth + foot blocks
  addBox(p, [2.04, 0.16, 1.70], [0, 0.08, 0], lod ? 0 : 0.04, C.stoneDark);
  addBox(p, [1.86, 0.14, 1.50], [0, 0.22, 0], lod ? 0 : 0.04, C.stone);
  for (const sx of [-1, 1]) {
    addBox(p, [0.56, 0.30, 0.86], [sx * 0.72, 0.44, 0.26], lod ? 0 : 0.045, C.stone);
  }

  // two heavy timber uprights (slight inward lean) + sleeves
  for (const sx of [-1, 1]) {
    addBox(p, [0.26, 3.72, 0.26], [sx * 0.72, 2.45, 0.26], lod ? 0 : 0.028, C.timber, [0, 0, sx * 0.8]);
    addBox(p, [0.31, 0.42, 0.31], [sx * 0.74, 0.82, 0.26], 0, C.timberDark);
    if (!lod) {
      addBox(p, [0.30, 0.06, 0.30], [sx * 0.72, 1.08, 0.26], 0, C.rope);
      addBox(p, [0.30, 0.06, 0.30], [sx * 0.73, 4.02, 0.26], 0, C.rope);
    }
    addBox(p, [0.33, 0.08, 0.33], [sx * 0.72, 4.27, 0.26], lod ? 0 : 0.012, C.brassDark);
  }

  // crossbeam + cap beam + brass finials
  addBox(p, [2.12, 0.24, 0.32], [0, 4.18, 0.26], lod ? 0 : 0.028, C.timber);
  addBox(p, [2.20, 0.10, 0.38], [0, 4.35, 0.26], lod ? 0 : 0.02, C.timberDark);
  for (const sx of [-1, 1]) {
    p.ico({ r: 0.075, detail: 0, at: [sx * 1.06, 4.43, 0.26], scale: [1, 1.15, 1], color: C.brass });
    addBox(p, [0.11, 0.48, 0.34], [sx * 0.55, 3.88, 0.26], 0, C.brassDark, [0, 0, -sx * 40]);
    if (!lod) {
      addBox(p, [0.12, 0.10, 0.34], [sx * 0.62, 4.08, 0.26], 0, C.brass);
      addBox(p, [0.10, 0.72, 0.10], [sx * 0.72, 0.92, 0.60], 0, C.timberDark, [-36, 0, 0]);
    }
  }

  // teal-gray yoke under the crossbeam
  addBox(p, [1.16, 0.18, 0.32], [0, 3.78, 0.26], lod ? 0 : 0.02, C.tealGray);
  for (const sx of [-1, 1]) {
    addBox(p, [0.10, 0.24, 0.36], [sx * 0.61, 3.78, 0.26], 0, C.brass);
    addBox(p, [0.075, 0.26, 0.09], [sx * 0.42, 3.97, 0.26], 0, C.iron);
  }
  if (!lod) {
    for (const sx of [-1, 1]) {
      addBox(p, [0.12, 0.05, 0.12], [sx * 0.42, 3.92, 0.26], 0, C.brassDark);
    }
  }

  // big brass bell
  p.lathe({
    profile: lod
      ? [[0, 0], [0.46, 0.03], [0.49, 0.22], [0.41, 0.58], [0.25, 0.88], [0.09, 1.01], [0, 1.04]]
      : [[0, 0], [0.44, 0], [0.48, 0.06], [0.50, 0.18], [0.47, 0.36], [0.42, 0.54],
        [0.34, 0.72], [0.25, 0.88], [0.15, 0.98], [0.08, 1.02], [0, 1.04]],
    seg: lod ? 12 : 14, phase: 0, at: [0, 2.66, 0.26],
    color: ({ band }) => (band <= 1 || band >= (lod ? 4 : 8) ? C.brassDark : C.brass),
  });
  // bell top hanger, clapper + clapper knob
  addBox(p, [0.18, 0.16, 0.20], [0, 3.66, 0.26], 0, C.brassDark);
  p.tube({ points: [[0, 2.66, 0.26], [0, 2.48, 0.26]], radii: [0.055, 0.036], seg: lod ? 4 : 5, phase: 45, color: C.iron });
  p.ico({ r: 0.105, detail: 0, at: [0, 2.43, 0.26], color: C.brassDark });
  p.ring({ R: 0.455, section: rect(0.028, 0.045), seg: lod ? 10 : 14, at: [0, 2.72, 0.26], color: C.brassDark });
  if (!lod) {
    p.ring({ R: 0.445, section: rect(0.022, 0.04), seg: 14, at: [0, 3.12, 0.26], color: C.brassDark });
  }

  // painted orange target-star striking plate at the front
  addBox(p, [0.86, 1.02, 0.12], [-0.16, 1.24, -0.42], lod ? 0 : 0.02, C.timber);
  addBox(p, [0.11, 0.52, 0.11], [-0.44, 0.52, -0.42], 0, C.timberDark);
  addBox(p, [0.11, 0.52, 0.11], [0.12, 0.52, -0.42], 0, C.timberDark);
  if (!lod) {
    addBox(p, [0.09, 1.02, 0.09], [-0.46, 0.80, -0.34], 0, C.timberDark);
    addBox(p, [0.09, 1.02, 0.09], [0.14, 0.80, -0.34], 0, C.timberDark);
  }
  discZ(p, -0.16, 1.28, -0.481, 0.33, 0.026, lod ? 8 : 12, C.orange);
  p.ring({ R: 0.325, section: rect(lod ? 0.045 : 0.04, 0.032), seg: lod ? 8 : 12, at: [-0.16, 1.28, -0.492], rot: [90, 0, 0], color: C.red });
  if (!lod) {
    for (const [bx, by] of [[-0.52, 0.84], [0.20, 0.84], [-0.52, 1.72], [0.20, 1.72]]) {
      addBox(p, [0.06, 0.06, 0.03], [bx, by, -0.492], 0, C.brassDark);
    }
  }
  p.extrude({
    poly: starPoly(0.185, 0.08), depth: 0.035, bevel: 0,
    at: [-0.16, 1.28, -0.508], color: C.linen,
  });

  // tall lever guide rail with sliding weight hammer + rope pull (right front)
  for (const sx of [0.62, 0.82]) {
    addBox(p, [0.05, lod ? 3.42 : 3.58, 0.06], [sx, lod ? 2.2 : 2.13, 0.09], 0, C.tealGrayLight);
  }
  addBox(p, [0.30, 0.09, 0.09], [0.72, 3.93, 0.09], 0, C.brassDark);
  addBox(p, [0.30, 0.09, 0.09], [0.72, 0.36, 0.09], 0, C.brassDark);
  addBox(p, [0.28, 0.07, 0.09], [0.72, 1.35, 0.09], 0, C.brassDark);
  if (!lod) {
    addBox(p, [0.28, 0.07, 0.09], [0.72, 2.75, 0.09], 0, C.brassDark);
    addBox(p, [0.28, 0.07, 0.09], [0.72, 0.72, 0.09], 0, C.brassDark);
  }
  // sliding weight (contrasting teal-gray body with brass bands)
  addBox(p, [0.40, 0.38, 0.28], [0.72, 2.0, -0.02], lod ? 0 : 0.02, C.tealGrayLight);
  addBox(p, [0.43, 0.055, 0.31], [0.72, 1.88, -0.02], 0, C.brass);
  addBox(p, [0.43, 0.055, 0.31], [0.72, 2.12, -0.02], 0, C.brass);
  p.ico({ r: 0.06, detail: 0, at: [0.72, 2.0, -0.18], scale: [1, 1, 0.55], color: C.brass });
  // rope lanyard + wooden handle
  p.tube({
    points: lod
      ? [[0.72, 1.82, -0.04], [0.71, 1.10, -0.06]]
      : [[0.72, 1.82, -0.04], [0.74, 1.48, -0.07], [0.70, 1.12, -0.06], [0.72, 0.88, -0.05]],
    radii: 0.03, seg: lod ? 4 : 5, phase: 45, color: C.rope,
  });
  addBox(p, [0.26, 0.065, 0.075], [0.72, 0.80, -0.05], lod ? 0 : 0.012, C.timberLight);
  if (!lod) {
    p.ico({ r: 0.055, detail: 0, at: [0.72, 0.86, -0.05], color: C.rope });
    // top pulley
    p.lathe({
      profile: [[0, 0], [0.13, 0], [0.15, 0.025], [0.15, 0.045], [0.13, 0.07], [0, 0.07]],
      seg: 10, at: [0.72, 3.98, 0.04], rot: [90, 0, 0],
      color: ({ band }) => (band === 2 ? C.brass : C.timberDark),
    });
  }
  // lower cross tie between uprights
  addBox(p, [1.32, 0.12, 0.14], [0, 0.74, 0.26], lod ? 0 : 0.015, C.timberDark);

  // bunting swag across the top beam
  const ropePts = lod
    ? [[-1.0, 4.30, 0.07], [0, 4.02, 0.07], [1.0, 4.30, 0.07]]
    : [[-1.0, 4.30, 0.07], [-0.66, 4.16, 0.07], [-0.32, 4.06, 0.07], [0, 4.02, 0.07],
      [0.32, 4.06, 0.07], [0.66, 4.16, 0.07], [1.0, 4.30, 0.07]];
  p.tube({ points: ropePts, radii: 0.032, seg: lod ? 4 : 5, phase: 45, color: C.rope });
  const flagCols = [C.red, C.orange, C.linen];
  const flagN = lod ? 7 : 9;
  for (let i = 0; i < flagN; i += 1) {
    const t = (i + 0.5) / flagN;
    const x = -0.90 + t * 1.80;
    const y = 4.30 - 0.28 * (1 - Math.pow(x / 1.0, 2));
    p.extrude({
      poly: [[-0.095, 0], [0.095, 0], [0, -0.26]], depth: 0.03, bevel: 0.007,
      at: [x, y - 0.01, 0.07], color: flagCols[i % flagCols.length],
    });
  }
  if (!lod) {
    p.ico({ r: 0.06, detail: 0, at: [-0.99, 4.29, 0.07], color: C.rope });
    p.ico({ r: 0.06, detail: 0, at: [0.99, 4.29, 0.07], color: C.rope });
    // brass bolt plates on the plinth front, rope coil on the lower tie
    for (const [bx, bz] of [[-0.78, -0.86], [0.78, -0.86], [-0.78, 0.86], [0.78, 0.86]]) {
      addBox(p, [0.10, 0.08, 0.03], [bx, 0.14, bz], 0, C.brassDark);
    }
    p.ring({ R: 0.10, section: rect(0.026, 0.03), seg: 8, at: [0.38, 0.74, 0.20], rot: [90, 0, 0], color: C.rope });
  }

  // moss at the plinth + feet
  const moss = lod
    ? [[-0.92, 0.31, 0.62, 0.09, C.moss], [0.94, 0.30, -0.55, 0.085, C.mossDark]]
    : [
      [-0.94, 0.31, 0.66, 0.09, C.moss], [0.95, 0.30, -0.56, 0.085, C.mossDark],
      [-0.96, 0.31, -0.62, 0.08, C.mossDark], [0.60, 0.31, 0.71, 0.075, C.moss],
      [-0.55, 0.05, -0.84, 0.07, C.moss], [0.45, 0.05, 0.83, 0.065, C.mossDark],
    ];
  for (const [x, y, z, r, col] of moss) {
    p.ico({ r, detail: 0, at: [x, y, z], scale: [1.3, 0.55, 1.05], rot: [0, (x + z) * 70, 0], color: col });
  }
  return { part: finish(p), solid: true };
}

// ===========================================================================
// 4. festival_cheer_stand — [4.0, 2.2, 2.2] — two-tier timber cheer stand
// ===========================================================================
function buildCheerStand(lod) {
  const p = new Part('festival_cheer_stand');
  // main bench spans x -1.95..1.72; side steps sit at the right end to x 2.05
  const benchCx = -0.115;
  const benchW = 3.67;
  const frameX = [-1.86, -0.12, 1.62];

  // ground skids + frame posts / bearers
  for (const fx of frameX) {
    addBox(p, [0.17, 0.11, 2.04], [fx, 0.055, 0], lod ? 0 : 0.015, C.timberDark);
    addBox(p, [0.12, 0.52, 0.12], [fx, 0.37, -0.80], 0, C.timber); // front post
    addBox(p, [0.12, 0.96, 0.12], [fx, 0.59, -0.04], 0, C.timberDark); // mid post
    addBox(p, [0.12, 1.90, 0.12], [fx, 1.05, 0.80], lod ? 0 : 0.012, C.timber); // tall back post
    addBox(p, [0.10, 0.10, 0.62], [fx, 0.50, -0.52], 0, C.timberDark); // lower bearer
    addBox(p, [0.10, 0.10, 0.46], [fx, 1.00, 0.24], 0, C.timberDark); // upper bearer
    if (!lod) {
      addBox(p, [0.075, 0.80, 0.075], [fx, 0.66, -0.40], 0, C.timberLight, [42, 0, 0]);
      addBox(p, [0.16, 0.08, 0.16], [fx, 0.17, 0.80], 0, C.brassDark);
      if (fx !== -0.12) addBox(p, [0.16, 0.06, 0.16], [fx, 1.36, 0.80], 0, C.rope);
    }
  }

  // lower tier: front riser + 2 seat planks
  addBox(p, [benchW, 0.42, 0.06], [benchCx, 0.30, -0.82], lod ? 0 : 0.012, C.timber);
  if (!lod) {
    addBox(p, [benchW, 0.10, 0.05], [benchCx, 0.50, -0.845], 0, C.timberDark);
    for (const bx of [-1.10, -0.12, 0.86]) addBox(p, [0.05, 0.42, 0.035], [bx, 0.30, -0.856], 0, C.plank);
  }
  addBox(p, [benchW, 0.075, 0.21], [benchCx, 0.60, -0.66], 0.008, C.timberLight, [0, 0, 0.35]);
  addBox(p, [benchW, 0.075, 0.21], [benchCx, 0.60, -0.43], 0.008, C.plank, [0, 0, -0.3]);

  // mid riser + upper tier seat planks
  addBox(p, [benchW, 0.44, 0.06], [benchCx, 0.84, -0.26], lod ? 0 : 0.012, C.plank);
  if (!lod) {
    addBox(p, [benchW, 0.09, 0.05], [benchCx, 1.04, -0.285], 0, C.timberDark);
    for (const bx of [-1.10, -0.12, 0.86]) addBox(p, [0.05, 0.44, 0.035], [bx, 0.84, -0.296], 0, C.timber);
  }
  addBox(p, [benchW, 0.075, 0.21], [benchCx, 1.10, 0.10], lod ? 0 : 0.014, C.timberLight, [0, 0, -0.3]);
  addBox(p, [benchW, 0.075, 0.21], [benchCx, 1.10, 0.33], lod ? 0 : 0.014, C.timber, [0, 0, 0.35]);
  // backrest board
  addBox(p, [benchW, 0.38, 0.06], [benchCx, 1.38, 0.52], lod ? 0 : 0.012, C.timber);
  if (!lod) {
    addBox(p, [benchW, 0.09, 0.05], [benchCx, 1.17, 0.50], 0, C.timberDark);
    for (const bx of [-1.10, -0.12, 0.86]) addBox(p, [0.05, 0.38, 0.035], [bx, 1.38, 0.556], 0, C.plank);
  }

  // back railing: top rail + mid rail + brass caps on the tall posts
  addBox(p, [benchW, 0.10, 0.10], [benchCx, 1.88, 0.80], lod ? 0 : 0.014, C.timberDark);
  addBox(p, [benchW, 0.07, 0.08], [benchCx, 1.56, 0.80], lod ? 0 : 0.01, C.timber);
  for (const fx of frameX) {
    if (lod && fx === -0.12) continue;
    p.ico({ r: 0.068, detail: 0, at: [fx, 2.06, 0.80], scale: [1, 0.95, 1], color: C.brass });
  }
  // left side rail linking back post to mid post
  addBox(p, [0.08, 0.08, 0.90], [-1.86, 1.88, 0.34], lod ? 0 : 0.01, C.timberDark);

  // side steps / ladder on the right end (open toward the front)
  const stepX = 1.90;
  for (const sx of [1.785, 2.015]) {
    addBox(p, [0.065, 1.46, 0.12], [sx, 0.56, -0.02], 0, C.timber, [38, 0, 0]);
  }
  for (let i = 0; i < 3; i += 1) {
    const y = 0.35 + i * 0.34;
    const z = -0.44 + i * 0.38;
    addBox(p, [0.36, 0.06, 0.38], [stepX, y, z], lod ? 0 : 0.012, i % 2 ? C.plank : C.timberLight);
    if (!lod) addBox(p, [0.36, 0.035, 0.045], [stepX, y + 0.03, z + 0.19], 0, C.timberDark);
  }
  if (!lod) {
    for (const sx of [1.785, 2.015]) {
      p.ico({ r: 0.05, detail: 0, at: [sx, 1.28, 0.46], color: C.brass });
    }
  }

  // brass corner brackets / bolt plates on the risers
  for (const sx of [-1.78, 1.54]) {
    addBox(p, [0.10, 0.10, 0.05], [sx, 0.52, -0.86], 0, C.brass);
    addBox(p, [0.10, 0.10, 0.05], [sx, 1.06, -0.30], 0, C.brassDark);
    if (!lod) {
      addBox(p, [0.10, 0.10, 0.05], [sx, 0.10, -0.86], 0, C.brassDark);
      addBox(p, [0.10, 0.10, 0.05], [sx, 1.46, 0.50], 0, C.brass);
    }
  }
  if (!lod) {
    addBox(p, [benchW, 0.06, 0.05], [benchCx, 0.07, -0.855], 0.01, C.timberDark);
  }

  // bunting swag tied to the back rail (visible above the backrest)
  const ropePts = lod
    ? [[-1.84, 2.0, 0.86], [0, 1.74, 0.86], [1.64, 2.0, 0.86]]
    : [[-1.84, 2.0, 0.86], [-1.22, 1.86, 0.86], [-0.62, 1.78, 0.86], [0, 1.74, 0.86],
      [0.55, 1.78, 0.86], [1.10, 1.86, 0.86], [1.64, 2.0, 0.86]];
  p.tube({ points: ropePts, radii: 0.028, seg: lod ? 4 : 5, phase: 45, color: C.rope });
  const flagCols = [C.red, C.orange, C.linen];
  const flagN = lod ? 7 : 9;
  for (let i = 0; i < flagN; i += 1) {
    const t = (i + 0.5) / flagN;
    const x = -1.78 + t * 3.32;
    const sag = 1 - Math.pow((x + 0.10) / 1.82, 2);
    const y = 2.0 - 0.27 * Math.max(0, sag);
    p.extrude({
      poly: [[-0.10, 0], [0.10, 0], [0, -0.24]], depth: 0.028, bevel: 0.006,
      at: [x, y - 0.01, 0.86], color: flagCols[i % flagCols.length],
    });
  }
  if (!lod) {
    p.ico({ r: 0.055, detail: 0, at: [-1.83, 1.98, 0.86], color: C.rope });
    p.ico({ r: 0.055, detail: 0, at: [1.63, 1.98, 0.86], color: C.rope });
  }

  // rope coil hung on the front left riser
  if (!lod) {
    p.ring({ R: 0.13, section: rect(0.028, 0.032), seg: 10, at: [-0.72, 0.40, -0.875], rot: [90, 0, 0], color: C.rope });
    p.tube({
      points: [[-0.60, 0.39, -0.885], [-0.58, 0.28, -0.90], [-0.61, 0.20, -0.895]],
      radii: [0.028, 0.024, 0.016], seg: 4, phase: 45, color: C.rope,
    });
  }

  // planter at the left end with foliage and fairground flowers
  addBox(p, [0.36, 0.34, 0.46], [-2.02, 0.17, -0.42], lod ? 0 : 0.022, C.timberDark);
  addBox(p, [0.30, 0.03, 0.40], [-2.02, 0.335, -0.42], 0, C.timberDark);
  addBox(p, [0.40, 0.06, 0.50], [-2.02, 0.03, -0.42], 0, C.brassDark);
  const foliage = lod
    ? [[-2.02, 0.42, -0.42, 0.14, C.moss]]
    : [[-2.02, 0.42, -0.44, 0.135, C.moss], [-2.08, 0.40, -0.34, 0.095, C.mossDark],
      [-1.96, 0.40, -0.50, 0.09, C.moss]];
  for (const [x, y, z, r, col] of foliage) {
    p.ico({ r, detail: 0, at: [x, y, z], scale: [1.1, 0.85, 1.15], color: col });
  }
  const flowers = lod
    ? [[-2.0, 0.52, -0.40, C.orange]]
    : [[-2.0, 0.52, -0.40, C.orange], [-2.06, 0.48, -0.30, C.red], [-1.97, 0.48, -0.51, C.linen]];
  for (const [x, y, z, col] of flowers) p.ico({ r: 0.045, detail: 0, at: [x, y, z], color: col });

  // moss at the feet
  const mossPts = lod
    ? [[-1.70, 0.07, -0.86, 0.08, C.moss], [0.72, 0.07, 0.92, 0.075, C.mossDark], [1.42, 0.07, -0.88, 0.07, C.moss]]
    : [[-1.70, 0.07, -0.86, 0.085, C.moss], [0.72, 0.07, 0.92, 0.075, C.mossDark],
      [1.42, 0.07, -0.88, 0.075, C.moss], [-0.30, 0.07, 0.93, 0.07, C.mossDark],
      [1.62, 0.07, 0.90, 0.065, C.moss]];
  for (const [x, y, z, r, col] of mossPts) {
    p.ico({ r, detail: 0, at: [x, y, z], scale: [1.35, 0.55, 1.05], rot: [0, x * 55, 0], color: col });
  }
  return { part: finish(p), solid: true };
}

// ===========================================================================
// Build / pack / sidecars
// ===========================================================================
const DEFS = [
  {
    name: 'festival_ring_toss',
    parts: buildRingToss,
    place: 'floor',
    solid: true,
    meta: {
      aether_use: 'Festival ring-toss post with staggered peg arms, painted target boards and rope/brass rings for village fairgrounds.',
      wave: 3, lane: 'W3-K', theme: 'village', tags: ['festival', 'village'],
    },
  },
  {
    name: 'festival_scoreboard',
    parts: buildScoreboard,
    place: 'floor',
    solid: true,
    meta: {
      aether_use: 'Blank fairground scoreboard with sliding wooden bead markers and star/flag/hand pictograms for village festivals.',
      wave: 3, lane: 'W3-K', theme: 'village', tags: ['festival', 'village'],
    },
  },
  {
    name: 'festival_strength_bell',
    parts: buildStrengthBell,
    place: 'floor',
    solid: true,
    meta: {
      aether_use: 'Tall fairground strength-bell tower with hanging brass bell, guide rail, sliding weight and painted orange strike plate.',
      wave: 3, lane: 'W3-K', theme: 'village', tags: ['festival', 'village'],
    },
  },
  {
    name: 'festival_cheer_stand',
    parts: buildCheerStand,
    place: 'floor',
    solid: true,
    meta: {
      aether_use: 'Two-tier timber cheer stand with railing, side steps, bunting swag and flower planter for village victory ceremonies.',
      wave: 3, lane: 'W3-K', theme: 'village', tags: ['festival', 'village'],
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
