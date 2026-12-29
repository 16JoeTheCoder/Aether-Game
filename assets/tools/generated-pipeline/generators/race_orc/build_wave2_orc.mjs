// build_wave2_orc.mjs — deterministic Wave 2 Lane W2-B (race_orc) generator.
// 7 orc war-camp floor props. Authored LOD0 + authored LOD1, packed via lod.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds, rng, DEG, shade } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');
const REPO = path.resolve(PIPE, '../../..');
const FOLDER = 'race_orc';
const RAW = path.join(REPO, '_work/generated_assets', FOLDER, 'raw');
const OUT = path.join(REPO, 'aether/assets/models/generated', FOLDER);

const C = {
  timber: '#6B4A32', timberDark: '#533827', timberLight: '#86624A',
  stone: '#8A8172', stoneDark: '#6E665A', stoneLight: '#A1998A',
  iron: '#395463', ironDark: '#2C4350', ironLight: '#526E7C',
  brass: '#B68B46', brassDark: '#957239',
  linen: '#D9C9A8', linenDark: '#C2B291', linenLight: '#E4D6BA',
  hide: '#7B5B43', hideDark: '#5F4634', hideLight: '#94745A',
  red: '#AC4A42', redDark: '#8E3B34',
  ember: '#E6885A', emberHot: '#EFA06A',
  rope: '#9A8460', bone: '#D6C6A4', boneDark: '#B8A784', ink: '#2E3338',
};

// ---------------------------------------------------------------------------
// geometry helpers
// ---------------------------------------------------------------------------
function xfP(p, { rot = [0, 0, 0], pivot = [0, 0, 0] }) {
  let [x, y, z] = [p[0] - pivot[0], p[1] - pivot[1], p[2] - pivot[2]];
  const [rx, ry, rz] = rot.map((d) => d * DEG);
  [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
  [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)];
  [x, z] = [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)];
  return [x + pivot[0], y + pivot[1], z + pivot[2]];
}
function rotTris(part, rot, pivot = [0, 0, 0]) {
  for (const t of part.tris) t.v = t.v.map((p) => xfP(p, { rot, pivot }));
}
function shiftTris(part, d) {
  for (const t of part.tris) t.v = t.v.map((v) => [v[0] + d[0], v[1] + d[1], v[2] + d[2]]);
}
function mergePart(dst, src) {
  dst.tris.push(...src.tris);
  return dst;
}
function normalizeParts(parts, { ground = true, centerX = true, centerZ = true } = {}) {
  const b = bounds(parts);
  const dx = centerX ? -(b.min[0] + b.max[0]) / 2 : 0;
  const dy = ground ? -b.min[1] : 0;
  const dz = centerZ ? -(b.min[2] + b.max[2]) / 2 : 0;
  if (dx || dy || dz) for (const pt of parts) shiftTris(pt, [dx, dy, dz]);
}
const addBox = (p, size, at, bevel, color, rot = [0, 0, 0], scale = [1, 1, 1]) =>
  p.box({ size, at, bevel, color, rot, scale });
const cone = (p, a, b, r0, r1, color, seg = 4) =>
  p.tube({ points: [a, b], radii: [r0, r1], seg, phase: 45, color });
const ringRect = (dr, dy) => [[-dr, -dy], [dr, -dy], [dr, dy], [-dr, dy]];
function starPoly(R, r, n = 5) {
  const pts = [];
  for (let i = 0; i < n * 2; i += 1) {
    const a = (90 + (i * 180) / n) * DEG;
    const rr = i % 2 ? r : R;
    pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  return pts;
}
/** Thin chunky bone tusk: tapered tube with knobby root. */
function tusk(p, pts, r0, r1, seg = 6, color = C.bone) {
  p.tube({ points: pts, radii: pts.map((_, i) => r0 + (r1 - r0) * (i / (pts.length - 1))), seg, phase: 45, color });
  p.ico({ r: r0 * 1.15, detail: 0, at: pts[0], scale: [1, 1, 1], color: C.boneDark });
}
/** Rope lashing ring around something at [x,y,z] along Y axis. */
const ropeRing = (p, R, x, y, z, sw = 0.038, sh = 0.045, seg = 8, color = C.rope, rot = [0, 0, 0]) =>
  p.ring({ R, section: ringRect(sw, sh), seg, at: [x, y, z], rot, color });

// ===========================================================================
// 1. orc_totem — [1.8, 5.0, 1.6] — 5 stacked blocks, tusks, panels, spear top
// ===========================================================================
function buildOrcTotem(lod) {
  const p = new Part('orc_totem');
  const r = rng(2101);
  // base stone ring
  const baseRocks = [
    [0.48, 0.16, -0.34, 0.36, C.stone], [-0.50, 0.15, -0.30, 0.34, C.stoneDark],
    [0.46, 0.15, 0.36, 0.35, C.stoneLight], [-0.48, 0.16, 0.36, 0.34, C.stone],
    [0.02, 0.15, -0.58, 0.28, C.stoneDark], [0.06, 0.14, 0.58, 0.30, C.stone],
  ];
  baseRocks.forEach(([x, y, z, rad, col], i) => {
    p.ico({ r: rad, detail: lod ? 0 : 1, at: [x, y, z], scale: [1.0, 0.52, 0.96], floor: -0.09, rot: [0, i * 35, 0], color: col });
  });
  // hide skirt around foot
  p.lathe({
    profile: lod ? [[0, 0.10], [0.50, 0.10], [0.54, 0.32], [0.44, 0.50], [0, 0.52]] : [[0, 0.10], [0.46, 0.10], [0.52, 0.16], [0.55, 0.34], [0.48, 0.46], [0.40, 0.54], [0, 0.55]],
    seg: lod ? 8 : 10, phase: 15, color: ({ band }) => (band % 2 ? C.hideDark : C.hide),
  });
  // 5 stacked rough carved blocks
  const blocks = [
    { y0: 0.42, y1: 1.20, w: 1.28, d: 0.84, yaw: 4, col: C.timberDark },
    { y0: 1.14, y1: 1.92, w: 1.08, d: 0.76, yaw: -6, col: C.timber },
    { y0: 1.86, y1: 2.66, w: 1.22, d: 0.82, yaw: 5, col: C.timberDark },
    { y0: 2.60, y1: 3.38, w: 0.98, d: 0.70, yaw: -4, col: C.timber },
    { y0: 3.32, y1: 4.10, w: 0.86, d: 0.62, yaw: 3, col: C.timberDark },
  ];
  const bevel = lod ? 0.02 : 0.045;
  blocks.forEach((b, bi) => {
    const { y0, y1, w, d } = b;
    const poly = lod
      ? [[-w / 2 + 0.06, y0], [w / 2, y0 + 0.04], [w / 2 - 0.06, y1], [-w / 2 + 0.05, y1]]
      : [[-w / 2 + 0.09, y0], [-w / 2 + 0.02, y0 + 0.08], [w / 2 - 0.05, y0 + 0.03], [w / 2, y0 + 0.14], [w / 2 - 0.04, y1 - 0.10], [w / 2 - 0.14, y1 - 0.02], [-w / 2 + 0.10, y1], [-w / 2 + 0.01, y1 - 0.12]];
    p.extrude({ poly, depth: d, bevel, at: [bi % 2 ? 0.01 : -0.01, 0, 0.02 * ((bi % 2) ? -1 : 1)], rot: [0, b.yaw, 0], color: b.col });
    if (!lod) {
      // hacked notch boxes + chipped corner chips
      const ny = (y0 + y1) / 2 + 0.1;
      addBox(p, [0.10, 0.14, 0.10], [w / 2 - 0.02, ny, -d / 2 + 0.18], 0, C.timberDark, [0, 0, 8]);
      p.ico({ r: 0.09, detail: 0, at: [-w / 2 + 0.05, y1 - 0.12, -d / 2 + 0.10], scale: [1, 1.1, 0.9], color: C.timberLight });
      p.ico({ r: 0.07, detail: 0, at: [w / 2 - 0.08, y0 + 0.10, d / 2 - 0.10], scale: [1.1, 0.9, 1], color: C.timberDark });
    }
  });
  // iron band straps on blocks (front + sides + back)
  const bandAt = (b, y) => {
    const { w, d } = b;
    addBox(p, [w + 0.05, 0.10, 0.07], [0, y, -d / 2 - 0.02], lod ? 0 : 0.012, C.iron);
    if (!lod) {
      addBox(p, [w + 0.05, 0.10, 0.07], [0, y, d / 2 + 0.02], 0.012, C.iron);
      addBox(p, [0.07, 0.10, d + 0.04], [-w / 2 - 0.02, y, 0], 0.012, C.ironDark);
      addBox(p, [0.07, 0.10, d + 0.04], [w / 2 + 0.02, y, 0], 0.012, C.ironDark);
    }
  };
  bandAt(blocks[0], 0.92);
  bandAt(blocks[2], 2.48);
  bandAt(blocks[3], 3.18);
  // iron rivets
  if (!lod) {
    for (const [x, y] of [[-0.36, 0.92], [0.36, 0.92], [-0.30, 2.48], [0.30, 2.48], [-0.26, 3.18], [0.26, 3.18]]) {
      p.ico({ r: 0.04, detail: 0, at: [x, y, -0.47 + (y > 1 ? 0.04 : 0)], scale: [1, 1, 0.6], color: C.brass });
    }
  } else {
    // LOD1 keeps rivet read + chipped block bits
    for (const [x, y] of [[-0.36, 0.92], [0.36, 0.92], [-0.30, 2.48], [0.30, 2.48]]) {
      p.ico({ r: 0.045, detail: 0, at: [x, y, -0.47 + (y > 1 ? 0.04 : 0)], scale: [1, 1, 0.6], color: C.brass });
    }
    for (const [x, y] of [[-0.55, 1.32], [0.52, 2.10], [-0.42, 3.72]]) {
      p.ico({ r: 0.075, detail: 0, at: [x, y, -0.36], scale: [1, 1.1, 0.8], color: C.timberLight });
    }
  }
  // huge upward tusks at mid
  for (const s of [-1, 1]) {
    tusk(p, [[s * 0.42, 2.40, 0.10], [s * 0.70, 2.50, 0.00], [s * 0.84, 2.86, -0.06], [s * 0.80, 3.32, -0.12]], 0.17, 0.028, lod ? 4 : 6, C.bone);
    // dark iron tusk collar
    p.ring({ R: 0.185, section: ringRect(0.034, 0.048), seg: lod ? 5 : 6, at: [s * 0.54, 2.43, 0.08], rot: [0, 0, s * 50], color: C.iron });
  }
  // front linen panel with red chevron + fang pictograms
  const panelZ = -0.44;
  const panelPoly = [[-0.34, 2.46], [0.32, 2.44], [0.30, 2.02], [0.34, 1.64], [0.22, 1.42], [0.10, 1.54], [0.00, 1.34], [-0.10, 1.52], [-0.24, 1.38], [-0.32, 1.66], [-0.28, 2.04]];
  p.extrude({ poly: panelPoly, depth: 0.05, bevel: lod ? 0 : 0.014, at: [0.0, 0, panelZ], rot: [0, 3, 0], color: C.linen });
  // red chevrons on panel
  addBox(p, [0.28, 0.055, 0.035], [-0.07, 2.22, panelZ - 0.04], 0, C.red, [0, 0, 30]);
  addBox(p, [0.28, 0.055, 0.035], [0.07, 2.22, panelZ - 0.04], 0, C.red, [0, 0, -30]);
  addBox(p, [0.24, 0.05, 0.035], [-0.06, 2.02, panelZ - 0.04], 0, C.red, [0, 0, -30]);
  addBox(p, [0.24, 0.05, 0.035], [0.06, 2.02, panelZ - 0.04], 0, C.red, [0, 0, 30]);
  // fang pictogram marks: two red tapered bars pointing down
  p.tube({ points: [[-0.11, 1.90, panelZ - 0.04], [-0.13, 1.62, panelZ - 0.04]], radii: [0.045, 0.012], seg: 4, phase: 45, color: C.red });
  p.tube({ points: [[0.11, 1.90, panelZ - 0.04], [0.13, 1.62, panelZ - 0.04]], radii: [0.045, 0.012], seg: 4, phase: 45, color: C.red });
  if (!lod) {
    p.ico({ r: 0.035, detail: 0, at: [-0.26, 2.36, panelZ - 0.03], scale: [1, 1, 0.6], color: C.brass });
    p.ico({ r: 0.035, detail: 0, at: [0.25, 2.34, panelZ - 0.03], scale: [1, 1, 0.6], color: C.brass });
    p.ico({ r: 0.035, detail: 0, at: [0.0, 2.42, panelZ - 0.03], scale: [1, 1, 0.6], color: C.brass });
  }
  // side hide panel on left with red bars
  p.extrude({
    poly: [[-0.28, 0.0], [0.28, 0.0], [0.30, -0.26], [0.22, -0.62], [0.08, -0.50], [0.0, -0.72], [-0.10, -0.50], [-0.24, -0.64], [-0.30, -0.28]],
    depth: 0.045, bevel: lod ? 0 : 0.012, at: [-0.60, 2.36, 0.04], rot: [0, -90, 0], color: C.hide,
  });
  addBox(p, [0.04, 0.34, 0.06], [-0.625, 2.02, 0.06], 0, C.red);
  if (!lod) addBox(p, [0.04, 0.24, 0.06], [-0.625, 2.02, -0.10], 0, C.redDark);
  // 2 hanging bone charms on right side
  for (const cz of [-0.16, 0.18]) {
    p.tube({ points: [[0.58, 2.30, cz], [0.66, 2.12, cz]], radii: 0.022, seg: 4, phase: 45, color: C.rope });
    p.tube({ points: [[0.66, 2.12, cz], [0.68, 1.86, cz], [0.66, 1.68, cz]], radii: [0.05, 0.055, 0.03], seg: lod ? 4 : 5, phase: 45, color: C.bone });
    p.ico({ r: 0.062, detail: 0, at: [0.66, 1.86, cz], scale: [1, 1, 0.9], color: C.boneDark });
  }
  // leaning iron spear head top
  p.tube({ points: [[0.06, 4.00, 0.02], [-0.02, 4.36, 0.02], [-0.12, 4.66, 0.02]], radii: [0.058, 0.05, 0.042], seg: lod ? 4 : 6, phase: 45, color: C.timberDark });
  p.extrude({
    poly: [[-0.11, 4.58], [0.10, 4.58], [0.13, 4.78], [-0.03, 5.02], [-0.17, 4.80]],
    depth: 0.085, bevel: lod ? 0 : 0.014, at: [0, 0, 0.02], rot: [0, 12, 0], color: ({ n }) => (n[0] < -0.4 ? C.ironLight : C.iron),
  });
  // skull-like carved knob on top block front (small stone/bone charm)
  p.ico({ r: 0.11, detail: lod ? 0 : 1, at: [0.0, 4.20, 0.02], scale: [1.15, 0.9, 1.0], color: C.stoneLight });
  if (!lod) {
    addBox(p, [0.13, 0.03, 0.05], [0, 4.19, -0.085], 0, C.ink, [0, 0, 0]);
    p.ico({ r: 0.065, detail: 0, at: [-0.06, 4.31, 0.02], scale: [0.8, 1.4, 0.8], color: C.bone });
    p.ico({ r: 0.065, detail: 0, at: [0.06, 4.31, 0.02], scale: [0.8, 1.4, 0.8], color: C.bone });
  }
  void r;
  normalizeParts([p]);
  return { p };
}

// ===========================================================================
// 2. orc_war_banner — [1.6, 4.0, 0.8] — torn hide banner with red fist
// ===========================================================================
function buildOrcWarBanner(lod) {
  const p = new Part('orc_war_banner');
  // pole (thick timber/bone) at x=+0.34
  p.tube({
    points: [[0.34, 0.06, 0.10], [0.32, 1.20, 0.09], [0.36, 2.40, 0.08], [0.34, 3.44, 0.07], [0.35, 3.72, 0.06]],
    radii: lod ? [0.085, 0.08, 0.075, 0.07, 0.065] : [0.088, 0.084, 0.08, 0.075, 0.07, 0.066], seg: lod ? 6 : 8, phase: 45, color: C.timberDark,
  });
  // bone spike finial reaching ~4.0
  p.tube({ points: [[0.35, 3.70, 0.06], [0.33, 3.86, 0.04], [0.29, 4.00, 0.02]], radii: [0.075, 0.052, 0.018], seg: lod ? 4 : 6, phase: 45, color: C.bone });
  p.ring({ R: 0.09, section: ringRect(0.03, 0.045), seg: lod ? 5 : 6, at: [0.35, 3.70, 0.06], color: C.iron });
  // lashed crossbar
  p.tube({ points: [[0.46, 3.46, 0.04], [-0.08, 3.45, 0.02], [-0.68, 3.42, 0.0]], radii: [0.06, 0.056, 0.05], seg: lod ? 4 : 6, phase: 45, color: C.timber });
  // rope lashing at the pole/crossbar joint
  p.ring({ R: 0.105, section: ringRect(0.038, 0.055), seg: lod ? 6 : 8, at: [0.35, 3.45, 0.06], color: C.rope });
  if (!lod) {
    p.ring({ R: 0.095, section: ringRect(0.03, 0.045), seg: 8, at: [0.35, 3.33, 0.07], color: C.rope });
    p.ring({ R: 0.09, section: ringRect(0.03, 0.045), seg: 8, at: [0.35, 3.57, 0.06], color: C.rope });
  }
  // big hide banner with torn tail edge
  const bz = -0.14;
  const bannerPoly = lod
    ? [[-0.62, 3.42], [0.20, 3.42], [0.22, 2.6], [0.18, 1.8], [0.24, 1.14], [0.08, 1.34], [-0.08, 1.04], [-0.24, 1.36], [-0.42, 1.14], [-0.58, 1.44], [-0.64, 2.4]]
    : [[-0.62, 3.42], [0.20, 3.42], [0.225, 3.05], [0.17, 2.72], [0.21, 2.38], [0.16, 2.02], [0.22, 1.72], [0.26, 1.42], [0.18, 1.12], [0.10, 1.30], [0.02, 1.04], [-0.06, 1.28], [-0.16, 1.08], [-0.24, 1.34], [-0.33, 1.12], [-0.41, 1.38], [-0.52, 1.18], [-0.58, 1.56], [-0.63, 2.05], [-0.66, 2.55], [-0.64, 3.05]];
  p.extrude({ poly: bannerPoly, depth: lod ? 0.055 : 0.065, bevel: lod ? 0 : 0.014, at: [0, 0, bz], rot: [0, 4, 0], color: ({ c }) => (c[1] < 1.55 ? C.hideDark : C.hide) });
  // fluttering fold slabs
  const fold = (poly, x, z, ry, col, bev) => p.extrude({ poly, depth: 0.035, bevel: bev, at: [x, 0, z], rot: [0, ry, 0], color: col });
  const foldPoly = [[-0.11, 3.40], [0.11, 3.40], [0.14, 2.70], [0.10, 2.02], [0.13, 1.44], [0.0, 1.58], [-0.12, 1.36], [-0.15, 2.10], [-0.12, 2.80]];
  fold(foldPoly, 0.19, -0.18, 24, C.hideLight, lod ? 0 : 0.01);
  fold(foldPoly, -0.56, -0.17, -20, C.hide, lod ? 0 : 0.01);
  if (!lod) fold(foldPoly, -0.20, -0.09, 12, C.hideDark, 0.008);
  // red fist pictogram on banner front
  const fz = bz - 0.035;
  const fx = -0.21;
  const fy = 2.48;
  addBox(p, [0.26, 0.25, 0.045], [fx, fy, fz - 0.02], 0, C.red);
  for (let i = 0; i < 4; i += 1) {
    addBox(p, [0.055, 0.17, 0.045], [fx - 0.095 + i * 0.064, fy + 0.19, fz - 0.02], 0, C.red, [0, 0, (i - 1.5) * 3]);
  }
  addBox(p, [0.11, 0.075, 0.045], [fx - 0.17, fy + 0.01, fz - 0.02], 0, C.red, [0, 0, -28]);
  addBox(p, [0.20, 0.11, 0.045], [fx, fy - 0.17, fz - 0.02], 0, C.redDark);
  if (!lod) {
    // wrist chevron + knuckle cuts
    addBox(p, [0.16, 0.035, 0.04], [fx, fy + 0.06, fz - 0.045], 0, C.redDark);
    addBox(p, [0.16, 0.035, 0.04], [fx, fy - 0.01, fz - 0.045], 0, C.redDark);
  }
  // brass grommets along banner top
  const gromZ = bz - 0.045;
  for (const gx of [-0.52, -0.20, 0.11]) {
    p.ring({ R: 0.05, section: ringRect(0.02, 0.022), seg: lod ? 5 : 8, rot: [90, 0, 0], at: [gx, 3.34, gromZ], color: C.brass });
  }
  // 2 tusk charms hanging from crossbar
  for (const [tx, ty] of [[-0.56, 3.36], [-0.04, 3.38]]) {
    p.tube({ points: [[tx, ty, 0.0], [tx, ty - 0.16, -0.02]], radii: 0.02, seg: 4, phase: 45, color: C.rope });
    p.tube({ points: [[tx, ty - 0.16, -0.02], [tx + 0.04, ty - 0.34, -0.03], [tx + 0.02, ty - 0.50, -0.03]], radii: [0.045, 0.04, 0.018], seg: lod ? 4 : 5, phase: 45, color: C.bone });
  }
  // bound stone base
  const stones = [
    [-0.10, 0.15, 0.08, 0.30, C.stone], [0.58, 0.16, -0.02, 0.28, C.stoneDark],
    [0.44, 0.15, 0.16, 0.24, C.stoneLight], [0.20, 0.14, -0.14, 0.23, C.stone],
  ];
  stones.forEach(([x, y, z, rad, col], i) => {
    p.ico({ r: rad, detail: lod ? 0 : 1, at: [x, y, z], scale: [1.05, 0.55, 0.86], floor: -0.08, rot: [0, i * 40, 0], color: col });
  });
  // rope bindings around pole + stones
  ropeRing(p, 0.24, 0.33, 0.38, 0.02, 0.04, 0.05, lod ? 6 : 8, C.rope);
  ropeRing(p, 0.26, 0.33, 0.56, 0.02, 0.04, 0.05, lod ? 6 : 8, C.rope, [4, 0, 0]);
  if (!lod) {
    ropeRing(p, 0.14, 0.34, 1.10, 0.09, 0.035, 0.04, 8, C.rope, [0, 0, 12]);
    // stitched hide patch corners
    addBox(p, [0.16, 0.14, 0.03], [0.10, 1.88, bz - 0.04], 0, C.linenDark, [0, 4, 8]);
    addBox(p, [0.12, 0.10, 0.03], [-0.46, 2.16, bz - 0.04], 0, C.linen, [0, 4, -6]);
    for (const [x, y] of [[0.05, 1.94], [0.16, 1.82], [-0.50, 2.20], [-0.42, 2.12]]) {
      addBox(p, [0.055, 0.016, 0.02], [x, y, bz - 0.06], 0, C.bone, [0, 0, 40]);
    }
    // brass studs down the pole
    for (const y of [0.86, 1.46, 2.06, 2.66]) {
      p.ico({ r: 0.035, detail: 0, at: [0.33, y, 0.02], scale: [1, 1, 0.6], color: C.brass });
    }
  }
  normalizeParts([p]);
  return { p };
}

// ===========================================================================
// 3. orc_hide_rack — [2.2, 2.2, 1.0] — A-frame timber rack with 3 stretched hides
// ===========================================================================
function buildOrcHideRack(lod) {
  const p = new Part('orc_hide_rack');
  // A-frame legs at x = +-0.86 (crossed pairs), slightly crooked
  for (const sx of [-1, 1]) {
    const x = sx * 0.86;
    p.tube({ points: [[x, 0.02, -0.36], [x + 0.02, 1.0, -0.20], [x - 0.02, 1.98, 0.0]], radii: [0.068, 0.062, 0.055], seg: lod ? 4 : 6, phase: 45, color: C.timberDark });
    p.tube({ points: [[x, 0.02, 0.36], [x - 0.02, 1.0, 0.20], [x + 0.02, 1.98, 0.0]], radii: [0.068, 0.062, 0.055], seg: lod ? 4 : 6, phase: 45, color: C.timber });
    // foot stones
    p.ico({ r: 0.15, detail: lod ? 0 : 1, at: [x, 0.08, -0.36], scale: [1.05, 0.55, 0.9], floor: -0.04, color: C.stone });
    p.ico({ r: 0.14, detail: lod ? 0 : 1, at: [x, 0.08, 0.36], scale: [1.05, 0.55, 0.9], floor: -0.04, color: C.stoneDark });
  }
  // top crossbar + lower stretcher
  p.tube({ points: [[-1.08, 2.04, 0.0], [0, 2.06, 0.02], [1.08, 2.04, 0.0]], radii: [0.075, 0.072, 0.075], seg: lod ? 6 : 8, phase: 45, color: C.timberDark });
  p.tube({ points: [[-0.90, 0.58, 0.02], [0, 0.56, 0.04], [0.90, 0.58, 0.02]], radii: [0.056, 0.052, 0.056], seg: lod ? 4 : 6, phase: 45, color: C.timber });
  // rope lashings at the A-frame joints
  for (const sx of [-1, 1]) {
    ropeRing(p, 0.105, sx * 0.86, 2.04, 0.0, 0.036, 0.05, lod ? 6 : 8, C.rope, [0, 0, sx * 8]);
    if (!lod) {
      ropeRing(p, 0.09, sx * 0.86, 1.30, 0.0, 0.03, 0.045, 8, C.rope, [20, 0, 0]);
      ropeRing(p, 0.08, sx * 0.86, 0.58, 0.02, 0.03, 0.04, 8, C.rope, [0, 0, 90]);
    }
  }
  // 3 stretched hides of different shapes / tones
  const hideA = [[-0.30, 1.86], [0.30, 1.86], [0.42, 1.70], [0.55, 1.76], [0.51, 1.46], [0.42, 1.20], [0.48, 0.96], [0.26, 0.90], [0.08, 0.98], [-0.02, 0.80], [-0.14, 0.98], [-0.34, 0.88], [-0.48, 1.00], [-0.42, 1.24], [-0.52, 1.48], [-0.44, 1.74]];
  p.extrude({ poly: hideA, depth: 0.055, bevel: lod ? 0 : 0.014, at: [-0.62, 0, -0.02], rot: [0, 2, 3], scale: [0.60, 0.96, 1], color: ({ n }) => (n[2] < -0.5 ? C.timberLight : C.hideLight) });
  const hideB = lod
    ? [[-0.34, 1.88], [0.34, 1.88], [0.48, 1.64], [0.44, 1.24], [0.50, 0.92], [0.26, 0.80], [0.04, 0.88], [-0.06, 0.70], [-0.20, 0.88], [-0.44, 0.80], [-0.52, 1.06], [-0.44, 1.36], [-0.52, 1.66]]
    : [[-0.34, 1.88], [0.34, 1.88], [0.46, 1.72], [0.56, 1.62], [0.50, 1.40], [0.44, 1.16], [0.52, 0.94], [0.38, 0.80], [0.18, 0.84], [0.04, 0.92], [-0.06, 0.72], [-0.18, 0.90], [-0.38, 0.80], [-0.52, 0.92], [-0.46, 1.14], [-0.54, 1.36], [-0.46, 1.62]];
  p.extrude({ poly: hideB, depth: lod ? 0.055 : 0.065, bevel: lod ? 0 : 0.016, at: [0.0, 0, -0.08], rot: [3, 0, -2], color: ({ n }) => (n[2] < -0.5 ? C.linen : C.linenDark) });
  const hideC = [[-0.28, 1.86], [0.28, 1.86], [0.40, 1.70], [0.52, 1.74], [0.48, 1.48], [0.38, 1.22], [0.44, 1.00], [0.22, 0.94], [0.04, 1.00], [-0.08, 0.84], [-0.18, 1.00], [-0.38, 0.92], [-0.50, 1.04], [-0.42, 1.26], [-0.50, 1.50], [-0.42, 1.72]];
  p.extrude({ poly: hideC, depth: 0.055, bevel: lod ? 0 : 0.014, at: [0.62, 0, 0.03], rot: [0, -3, -3], scale: [0.62, 0.96, 1], color: ({ n }) => (n[2] < -0.5 ? C.hide : C.hideDark) });
  // loose corner peeling forward from center hide
  const peelPoly = [[0.34, 0.92], [0.58, 0.86], [0.64, 0.68], [0.44, 0.64], [0.30, 0.74]];
  p.extrude({ poly: peelPoly, depth: 0.04, bevel: lod ? 0 : 0.01, at: [0.0, 0.0, -0.13], rot: [-20, 0, 0], color: C.linenLight });
  // patches + stitches
  addBox(p, [0.20, 0.17, 0.035], [-0.10, 1.44, -0.16], 0, C.hideLight, [0, 0, 6]);
  addBox(p, [0.15, 0.13, 0.03], [0.16, 1.20, -0.155], 0, C.linenDark, [0, 0, -9]);
  if (!lod) {
    addBox(p, [0.13, 0.11, 0.03], [0.65, 1.36, -0.055], 0, C.timberLight, [0, 0, 8]);
    addBox(p, [0.12, 0.12, 0.03], [-0.64, 1.42, -0.085], 0, C.linen, [0, 0, -5]);
    for (const [x, y, z] of [[-0.19, 1.50, -0.185], [-0.01, 1.38, -0.185], [0.10, 1.26, -0.18], [0.22, 1.14, -0.18]]) {
      addBox(p, [0.06, 0.018, 0.02], [x, y, z], 0, C.bone, [0, 0, 38]);
    }
  }
  // brass pegs on top bar
  for (const px of [-0.56, -0.16, 0.20, 0.58]) {
    p.ico({ r: 0.045, detail: 0, at: [px, 2.10, -0.07], scale: [1, 1, 0.7], color: C.brass });
  }
  // scraping tool hanging at left A-frame
  p.tube({ points: [[-0.98, 1.92, 0.0], [-1.00, 1.72, -0.02]], radii: 0.02, seg: 4, phase: 45, color: C.rope });
  p.tube({ points: [[-1.00, 1.72, -0.02], [-1.02, 1.46, -0.04]], radii: [0.038, 0.034], seg: lod ? 4 : 5, phase: 45, color: C.timberLight });
  p.extrude({ poly: [[-0.05, 0], [0.05, 0], [0.17, -0.22], [0.10, -0.30], [-0.06, -0.30], [-0.16, -0.20]], depth: 0.045, bevel: lod ? 0 : 0.01, at: [-1.03, 1.46, -0.04], rot: [0, 0, 6], color: ({ n }) => (Math.abs(n[2]) > 0.5 ? C.iron : C.ironDark) });
  if (!lod) {
    // second small hide bundle resting on lower stretcher
    p.ico({ r: 0.16, detail: 1, at: [-0.42, 0.70, 0.06], scale: [1.3, 0.75, 1.0], floor: -0.08, color: C.hide });
  }
  normalizeParts([p]);
  return { p };
}

// ===========================================================================
// 4. orc_spiked_fence — [3.2, 1.7, 0.9] — 6 sharpened stakes, lashed beams
// ===========================================================================
function buildOrcSpikedFence(lod) {
  const p = new Part('orc_spiked_fence');
  // 6 sharpened log stakes
  const stakes = [
    { x: -1.40, z: 0.02, r: 0.145, h: 1.38, leanZ: -2, leanX: 1, col: C.timberDark },
    { x: -0.86, z: -0.03, r: 0.155, h: 1.70, leanZ: 2, leanX: -2, col: C.timber, red: true },
    { x: -0.30, z: 0.04, r: 0.14, h: 1.52, leanZ: -3, leanX: 3, col: C.timberDark },
    { x: 0.28, z: -0.02, r: 0.15, h: 1.45, leanZ: 3, leanX: -1, col: C.timber, red: true },
    { x: 0.84, z: 0.03, r: 0.145, h: 1.66, leanZ: -9, leanX: 4, col: C.timberDark, bent: true },
    { x: 1.40, z: -0.02, r: 0.14, h: 1.60, leanZ: 2, leanX: 2, col: C.timber },
  ];
  const seg = lod ? 5 : 7;
  for (const s of stakes) {
    const { x, z, r, h, leanZ, leanX, col, bent, red } = s;
    // build straight in local then rotate about base foot
    const st = new Part('st');
    const midY = 1.02, topY = h - 0.26;
    if (bent) {
      st.tube({ points: [[0, -0.01, 0], [0.015, 0.62, 0.0], [-0.04, midY, 0.02], [-0.12, topY, 0.03], [-0.20, h, 0.03]], radii: lod ? [r * 0.98, r * 0.94, r * 0.9, r * 0.75, 0.02] : [r, r * 0.95, r * 0.9, r * 0.75, 0.018], seg, phase: 45, color: col });
    } else {
      st.tube({ points: [[0, -0.01, 0], [0.01, 0.66, 0.0], [-0.01, midY, 0.01], [0.01, topY, 0.0], [0.0, h, 0.0]], radii: lod ? [r * 0.98, r * 0.94, r * 0.88, r * 0.74, 0.02] : [r, r * 0.97, r * 0.9, r * 0.76, 0.018], seg, phase: 45, color: col });
    }
    // add bark chips / knots
    if (!lod) {
      st.ico({ r: 0.07, detail: 0, at: [r * 0.6, 0.34, -r * 0.5], scale: [1.3, 0.8, 0.9], color: shade(col, -0.15) });
      st.ico({ r: 0.055, detail: 0, at: [-r * 0.55, 0.86, r * 0.45], scale: [1.2, 0.9, 0.9], color: C.timberLight });
    }
    // red paint band on 2 stakes
    if (red) {
      st.tube({ points: [[0, 1.12, 0], [0, 1.24, 0]], radii: r * 1.06, seg, phase: 45, color: C.red });
      if (!lod) st.tube({ points: [[0, 1.28, 0], [0, 1.31, 0]], radii: r * 1.03, seg: 5, phase: 45, color: C.redDark });
    }
    rotTris(st, [leanX, 0, leanZ], [0, 0, 0]);
    shiftTris(st, [x, 0, z]);
    mergePart(p, st);
  }
  // 2 horizontal lashed crossbeams at back of stakes
  p.tube({ points: [[-1.54, 0.54, 0.18], [-0.30, 0.50, 0.20], [0.86, 0.53, 0.19], [1.55, 0.56, 0.18]], radii: [0.072, 0.068, 0.07, 0.066], seg: lod ? 5 : 7, phase: 45, color: C.timberDark });
  p.tube({ points: [[-1.54, 1.08, 0.17], [-0.24, 1.05, 0.19], [0.90, 1.07, 0.18], [1.55, 1.02, 0.17]], radii: [0.064, 0.06, 0.062, 0.058], seg: lod ? 5 : 7, phase: 45, color: C.timber });
  // rope lashings where beams meet stakes
  for (const [lx, ly] of [[-0.86, 0.52], [-0.86, 1.06], [0.28, 0.52], [0.28, 1.06]]) {
    if (lod && ly > 0.8) continue;
    p.ring({ R: (ly > 0.8 ? 0.145 : 0.15) + 0.07, section: ringRect(0.036, 0.045), seg: lod ? 6 : 8, at: [lx, ly, 0.0], color: C.rope, rot: [0, 0, 6] });
  }
  // iron brackets at beam ends + clamps
  for (const sx of [-1, 1]) {
    addBox(p, [0.12, 0.30, 0.24], [sx * 1.50, 0.80, 0.17], lod ? 0 : 0.014, C.iron, [0, 0, sx * 2]);
    if (!lod) {
      p.ico({ r: 0.035, detail: 0, at: [sx * 1.55, 0.92, 0.05], scale: [0.6, 1, 1], color: C.brass });
      p.ico({ r: 0.035, detail: 0, at: [sx * 1.55, 0.68, 0.05], scale: [0.6, 1, 1], color: C.brass });
    }
  }
  for (const cx of [-0.56, 0.02, 0.58]) {
    addBox(p, [0.11, 0.16, 0.075], [cx, 0.52, 0.085], 0, C.ironDark, [0, 0, 2]);
    if (!lod) addBox(p, [0.10, 0.14, 0.07], [cx, 1.06, 0.075], 0, C.iron, [0, 0, -2]);
  }
  // base dirt / stone wedges
  const wedges = [
    [-1.20, 0.13, -0.16, 0.23, C.stoneDark], [-0.56, 0.12, 0.18, 0.22, C.stone],
    [0.05, 0.14, -0.20, 0.23, C.stoneLight], [0.66, 0.12, 0.16, 0.22, C.stoneDark],
    [1.22, 0.13, -0.14, 0.22, C.stone], [-0.88, 0.10, 0.24, 0.18, C.stoneLight],
    [0.36, 0.10, -0.24, 0.18, C.stoneDark],
  ];
  wedges.forEach(([x, y, z, rad, col], i) => {
    p.ico({ r: rad, detail: lod ? 0 : 1, at: [x, y, z], scale: [1.2, 0.52, 0.95], floor: -0.07, rot: [0, i * 28, 0], color: col });
  });
  if (!lod) {
    for (const [x, z] of [[-0.24, 0.28], [0.96, -0.28], [-1.44, 0.24]]) {
      p.ico({ r: 0.09, detail: 0, floor: -0.045, at: [x, 0.05, z], scale: [1.2, 0.6, 1.0], color: C.stone });
    }
    // rope wrap at right beam end
    ropeRing(p, 0.085, 1.46, 0.56, 0.18, 0.03, 0.04, 8, C.rope, [0, 0, 90]);
  } else {
    for (const [x, z] of [[-0.24, 0.26], [0.96, -0.26], [-1.44, 0.22]]) {
      p.ico({ r: 0.085, detail: 0, floor: -0.04, at: [x, 0.05, z], scale: [1.2, 0.6, 1.0], color: C.stone });
    }
  }
  normalizeParts([p]);
  return { p };
}

// ===========================================================================
// 5. orc_forge_anvil — [1.5, 1.6, 1.2] — iron anvil, coal bed, bellows, tools
// ===========================================================================
function buildOrcForgeAnvil(lod) {
  const p = new Part('orc_forge_anvil');
  const glow = new Part('emissive_slot', [0, 0, 0]);
  // stone base slab + strapped timber block
  addBox(p, [0.84, 0.18, 0.66], [0.02, 0.09, 0.04], lod ? 0 : 0.03, C.stone, [0, 3, 0]);
  addBox(p, [0.68, 0.60, 0.52], [0.02, 0.46, 0.04], lod ? 0 : 0.028, C.timberDark, [0, -2, 0]);
  if (!lod) {
    addBox(p, [0.72, 0.07, 0.56], [0.02, 0.70, 0.04], 0.012, C.timber, [0, -2, 0]);
    addBox(p, [0.72, 0.07, 0.56], [0.02, 0.26, 0.04], 0.012, C.timberDark, [0, -2, 0]);
  }
  // iron straps wrapping the block
  for (const sx of [-0.19, 0.22]) {
    addBox(p, [0.075, 0.66, 0.57], [0.02 + sx, 0.47, 0.04], lod ? 0 : 0.012, C.iron, [0, -2, 0]);
    addBox(p, [0.085, 0.06, 0.60], [0.02 + sx, 0.70, 0.04], 0, C.ironDark, [0, -2, 0]);
  }
  // big iron anvil (side profile, horn pointing +X)
  const anvilPoly = [
    [0.26, 0.75], [0.32, 0.82], [0.24, 0.89], [0.14, 0.95], [0.10, 1.03],
    [0.34, 1.04], [0.54, 1.12], [0.56, 1.17], [0.34, 1.22], [0.12, 1.28],
    [-0.26, 1.28], [-0.34, 1.21], [-0.34, 1.05], [-0.18, 1.00], [-0.20, 0.90],
    [-0.30, 0.84], [-0.30, 0.75],
  ];
  const anvil = new Part('anvil');
  anvil.extrude({
    poly: anvilPoly, depth: 0.30, bevel: lod ? 0.018 : 0.028, at: [0.0, 0, 0.0], rot: [0, -3, 0],
    color: ({ n, c }) => (n[1] > 0.72 ? C.ironLight : c[1] > 1.0 && n[0] < -0.6 ? C.ironDark : C.iron),
  });
  rotTris(anvil, [0, 0, 2], [0.02, 0.75, 0]);
  mergePart(p, anvil);
  if (!lod) {
    // hardy hole + rivets on anvil face
    addBox(p, [0.07, 0.03, 0.07], [0.16, 1.30, -0.02], 0, C.ink);
    p.ico({ r: 0.035, detail: 0, at: [-0.26, 1.10, -0.155], scale: [1, 1, 0.6], color: C.brass });
    p.ico({ r: 0.035, detail: 0, at: [0.10, 1.10, -0.155], scale: [1, 1, 0.6], color: C.brass });
    // hammer resting across anvil horn end
    p.tube({ points: [[-0.30, 1.30, -0.06], [-0.50, 1.36, -0.14]], radii: 0.028, seg: 5, phase: 45, color: C.timberLight });
    addBox(p, [0.14, 0.11, 0.09], [-0.27, 1.31, -0.05], 0.01, C.ironDark, [0, 12, 0]);
  }
  // coal bed beside anvil on the left-front: stone crib + coal + glowing embers
  const coal = [-0.46, 0, -0.28];
  const crib = [
    [coal[0] - 0.20, 0.13, coal[2] - 0.14, 0.17, C.stoneDark], [coal[0] + 0.20, 0.13, coal[2] - 0.14, 0.16, C.stone],
    [coal[0] - 0.20, 0.13, coal[2] + 0.14, 0.16, C.stoneLight], [coal[0] + 0.20, 0.13, coal[2] + 0.14, 0.17, C.stoneDark],
    [coal[0], 0.10, coal[2] + 0.19, 0.17, C.stone], [coal[0], 0.10, coal[2] - 0.19, 0.16, C.stoneDark],
  ];
  crib.forEach(([x, y, z, rad, col], i) => {
    p.ico({ r: rad, detail: lod ? 0 : 1, at: [x, y, z], scale: [1.1, 0.62, 0.95], floor: -0.06, rot: [0, i * 33, 0], color: col });
  });
  // charcoal lumps
  for (const [dx, dy, dz, rad] of [[-0.08, 0.23, -0.02, 0.085], [0.09, 0.22, 0.06, 0.075], [-0.02, 0.21, 0.12, 0.08], [0.10, 0.21, -0.10, 0.07]]) {
    p.ico({ r: rad, detail: 0, at: [coal[0] + dx, dy, coal[2] + dz], scale: [1.1, 0.8, 1.0], color: C.ink });
  }
  // glowing ember chunks (emissive_slot)
  const embers = [
    [-0.07, 0.29, -0.03, 0.085, C.ember], [0.07, 0.28, 0.03, 0.075, C.emberHot],
    [0.0, 0.26, 0.10, 0.07, C.ember], [-0.03, 0.33, -0.08, 0.06, C.emberHot],
    [0.10, 0.25, -0.08, 0.065, C.ember], [-0.13, 0.24, 0.07, 0.06, C.emberHot],
  ];
  embers.forEach(([dx, y, dz, rad, col], i) => {
    glow.ico({ r: rad, detail: lod ? (i < 2 ? 1 : 0) : 1, at: [coal[0] + dx, y, coal[2] + dz], scale: [1.1, 0.85, 1.0], rot: [0, 30, 20], color: col });
  });
  // hand bellows at left-back
  const bx = -0.46;
  const bz = 0.33;
  addBox(p, [0.34, 0.20, 0.44], [bx, 0.11, bz], lod ? 0 : 0.02, C.timber, [0, 4, 0]);
  p.ico({ r: 0.18, detail: lod ? 0 : 1, at: [bx, 0.28, bz], scale: [0.95, 0.72, 1.15], floor: -0.10, rot: [0, 4, 0], color: C.hide });
  if (!lod) {
    // bellows ribs + straps
    for (const dz of [-0.13, 0.0, 0.13]) {
      p.ring({ R: 0.18, section: ringRect(0.022, 0.03), seg: 10, at: [bx, 0.275, bz + dz], scale: [0.95, 1.0, 1.0], rot: [0, 0, 0], color: C.timberDark });
    }
    p.ring({ R: 0.06, section: ringRect(0.025, 0.025), seg: 6, rot: [0, 0, 0], at: [bx + 0.02, 0.42, bz], color: C.iron });
  }
  // bellows nozzle pointing toward coal bed
  p.tube({ points: [[bx + 0.10, 0.26, bz - 0.20], [bx + 0.04, 0.27, bz - 0.34], [bx - 0.04, 0.27, bz - 0.46]], radii: [0.045, 0.035, 0.028], seg: lod ? 4 : 5, phase: 45, color: C.ironLight });
  // tongs leaning against the block front-right
  p.tube({ points: [[0.40, 0.03, -0.44], [0.34, 0.34, -0.36], [0.28, 0.66, -0.28]], radii: [0.024, 0.022, 0.02], seg: 4, phase: 45, color: C.ironDark });
  p.tube({ points: [[0.48, 0.03, -0.42], [0.40, 0.34, -0.35], [0.34, 0.64, -0.28]], radii: [0.024, 0.022, 0.02], seg: 4, phase: 45, color: C.ironDark });
  p.ring({ R: 0.055, section: ringRect(0.022, 0.03), seg: 6, at: [0.31, 0.66, -0.28], color: C.iron });
  // tool post back-right with hanging hammer + tongs, reaching 1.60
  p.tube({ points: [[0.60, 0.02, 0.26], [0.58, 0.86, 0.27], [0.61, 1.54, 0.25]], radii: lod ? [0.055, 0.052, 0.05, 0.045] : [0.058, 0.054, 0.05, 0.045], seg: lod ? 4 : 6, phase: 45, color: C.timberDark });
  p.ring({ R: 0.062, section: ringRect(0.025, 0.035), seg: 6, at: [0.61, 1.50, 0.25], color: C.iron });
  // hammer hanging on a peg: head + handle
  addBox(p, [0.20, 0.10, 0.12], [0.50, 1.53, 0.17], lod ? 0 : 0.012, C.ironDark, [0, 20, 4]);
  p.tube({ points: [[0.52, 1.52, 0.11], [0.52, 1.18, 0.15], [0.54, 1.10, 0.16]], radii: [0.026, 0.03, 0.034], seg: 4, phase: 45, color: C.timberLight });
  if (!lod) {
    // tongs hanging on the other side of the post
    p.tube({ points: [[0.70, 1.42, 0.27], [0.74, 1.12, 0.30]], radii: [0.02, 0.018], seg: 4, phase: 45, color: C.iron });
    p.tube({ points: [[0.72, 1.42, 0.27], [0.68, 1.10, 0.32]], radii: [0.02, 0.018], seg: 4, phase: 45, color: C.iron });
    p.ring({ R: 0.05, section: ringRect(0.02, 0.026), seg: 6, at: [0.71, 1.38, 0.27], color: C.ironDark });
    // stone chips around base
    p.ico({ r: 0.10, detail: 0, floor: -0.05, at: [-0.20, 0.055, -0.52], scale: [1.3, 0.6, 1.0], color: C.stone });
    p.ico({ r: 0.09, detail: 0, floor: -0.045, at: [0.55, 0.05, 0.50], scale: [1.2, 0.6, 1.0], color: C.stoneDark });
    // bucket-ish quench cup by the block right-front
    p.lathe({ profile: [[0, 0.02], [0.11, 0.02], [0.14, 0.08], [0.15, 0.24], [0.12, 0.24], [0.11, 0.10], [0, 0.10]], seg: 8, phase: 15, at: [0.34, 0.0, -0.46], color: C.timberLight });
    p.lathe({ profile: [[0, 0.18], [0.13, 0.18], [0.13, 0.215], [0, 0.215]], seg: 8, phase: 15, at: [0.34, 0.0, -0.46], color: C.ironLight });
  }
  normalizeParts([p, glow]);
  return { p, glow };
}

// ===========================================================================
// 6. orc_champion_post — [1.4, 2.8, 1.2] — fanged carved post, chains + hooks
// ===========================================================================
function buildOrcChampionPost(lod) {
  const p = new Part('orc_champion_post');
  // stone pile base
  const baseRocks = [
    [-0.44, 0.15, -0.22, 0.27, C.stone], [0.46, 0.15, -0.20, 0.27, C.stoneDark],
    [-0.42, 0.14, 0.22, 0.25, C.stoneLight], [0.44, 0.14, 0.20, 0.25, C.stone],
    [0.04, 0.15, -0.38, 0.24, C.stoneDark], [-0.06, 0.14, 0.33, 0.23, C.stoneLight],
  ];
  baseRocks.forEach(([x, y, z, rad, col], i) => {
    p.ico({ r: rad, detail: lod ? 0 : 1, at: [x, y, z], scale: [1.05, 0.55, 0.95], floor: -0.08, rot: [0, i * 32, 0], color: col });
  });
  // thick notched timber trunk
  p.tube({
    points: [[0.0, 0.12, 0.0], [0.03, 0.78, 0.02], [-0.03, 1.46, 0.0], [0.02, 2.02, -0.01], [0.0, 2.50, 0.0]],
    radii: lod ? [0.25, 0.235, 0.22, 0.20, 0.19] : [0.26, 0.25, 0.235, 0.225, 0.205, 0.195], seg: lod ? 6 : 8, phase: 45,
    color: ({ span }) => (span % 2 ? C.timber : C.timberDark),
  });
  // hacked notches + wood chips
  addBox(p, [0.12, 0.18, 0.16], [-0.20, 1.02, -0.08], 0, C.timberDark, [0, 0, 10]);
  addBox(p, [0.12, 0.16, 0.15], [0.22, 1.62, 0.06], 0, C.timberDark, [0, 0, -8]);
  if (!lod) {
    addBox(p, [0.10, 0.14, 0.14], [0.08, 0.72, 0.22], 0, C.timberDark, [14, 0, 0]);
    p.ico({ r: 0.07, detail: 0, at: [-0.24, 1.16, -0.04], scale: [0.9, 1.2, 1], color: C.timberLight });
    p.ico({ r: 0.06, detail: 0, at: [0.24, 1.70, 0.02], scale: [0.9, 1.1, 1], color: C.timberLight });
  }
  // red painted rings on the trunk
  p.ring({ R: 0.248, section: ringRect(0.03, 0.06), seg: lod ? 6 : 8, at: [0.03, 0.92, 0.02], color: C.red });
  p.ring({ R: 0.245, section: ringRect(0.03, 0.05), seg: lod ? 6 : 8, at: [-0.01, 1.24, 0.01], color: C.redDark });
  if (lod) {
    // one bold red band only + small second
    p.ring({ R: 0.24, section: ringRect(0.028, 0.045), seg: 6, at: [0.0, 1.56, 0.0], color: C.red });
  }
  // carved fanged face near the top (front = -Z)
  const fz = -0.215;
  // brow ridges
  addBox(p, [0.26, 0.085, 0.11], [-0.13, 2.34, fz], lod ? 0 : 0.012, C.timberDark, [0, 0, 16]);
  addBox(p, [0.26, 0.085, 0.11], [0.13, 2.34, fz], lod ? 0 : 0.012, C.timberDark, [0, 0, -16]);
  // eyes (dark sockets + red glint marks)
  p.ico({ r: 0.062, detail: 0, at: [-0.11, 2.25, fz - 0.03], scale: [1.1, 0.8, 0.6], color: C.ink });
  p.ico({ r: 0.062, detail: 0, at: [0.11, 2.25, fz - 0.03], scale: [1.1, 0.8, 0.6], color: C.ink });
  if (!lod) {
    p.ico({ r: 0.032, detail: 0, at: [-0.11, 2.25, fz - 0.07], scale: [1, 1, 0.5], color: C.red });
    p.ico({ r: 0.032, detail: 0, at: [0.11, 2.25, fz - 0.07], scale: [1, 1, 0.5], color: C.red });
  }
  // nose bridge + cheeks
  addBox(p, [0.11, 0.17, 0.13], [0, 2.15, fz - 0.01], lod ? 0 : 0.012, C.timberLight);
  addBox(p, [0.08, 0.12, 0.10], [-0.19, 2.14, fz + 0.01], 0, C.timber, [0, 0, -8]);
  addBox(p, [0.08, 0.12, 0.10], [0.19, 2.14, fz + 0.01], 0, C.timber, [0, 0, 8]);
  // upper jaw / lip ridge + dark mouth slot
  addBox(p, [0.34, 0.075, 0.12], [0, 2.06, fz], lod ? 0 : 0.012, C.timberLight);
  addBox(p, [0.28, 0.075, 0.07], [0, 2.00, fz + 0.01], 0, C.ink);
  // lower jaw
  addBox(p, [0.32, 0.11, 0.13], [0, 1.93, fz + 0.015], lod ? 0 : 0.012, C.timberDark);
  // 2 big upward tusks/fangs
  for (const s of [-1, 1]) {
    p.tube({ points: [[s * 0.12, 1.99, fz - 0.05], [s * 0.15, 2.09, fz - 0.10], [s * 0.13, 2.19, fz - 0.08]], radii: [0.05, 0.042, 0.016], seg: lod ? 4 : 5, phase: 45, color: C.bone });
    if (!lod) p.ico({ r: 0.055, detail: 0, at: [s * 0.12, 1.99, fz - 0.05], scale: [1, 0.8, 1], color: C.boneDark });
  }
  // iron cap + bolt band on top
  p.lathe({
    profile: lod ? [[0, 2.46], [0.27, 2.46], [0.27, 2.56], [0.12, 2.72], [0, 2.78]] : [[0, 2.46], [0.27, 2.46], [0.285, 2.54], [0.25, 2.60], [0.16, 2.70], [0.05, 2.78], [0, 2.80]],
    seg: lod ? 6 : 8, phase: 22.5, color: ({ band }) => (band % 2 ? C.iron : C.ironDark),
  });
  p.ring({ R: 0.255, section: ringRect(0.035, 0.05), seg: lod ? 6 : 8, at: [0, 2.48, 0], color: C.brassDark });
  if (!lod) {
    for (let i = 0; i < 4; i += 1) {
      const a = (i * 90 + 45) * DEG;
      p.ico({ r: 0.042, detail: 0, at: [Math.sin(a) * 0.26, 2.48, Math.cos(a) * 0.26], scale: [1, 1, 0.7], color: C.brass });
    }
    p.ico({ r: 0.07, detail: 0, at: [0, 2.82, 0], scale: [1.1, 0.9, 1.1], color: C.ironDark });
  }
  // 2 chains hanging from side iron rings with hook ends
  for (const side of [-1, 1]) {
    // bracket
    addBox(p, [0.18, 0.085, 0.085], [side * 0.34, 1.86, 0.0], lod ? 0 : 0.01, C.ironDark, [0, 0, side * -6]);
    // ring
    p.ring({ R: 0.10, section: ringRect(0.032, 0.035), seg: lod ? 6 : 8, rot: [90, 0, 0], at: [side * 0.52, 1.80, 0.0], color: C.iron });
    // chain links
    const nLinks = lod ? 3 : 5;
    const linkSeg = lod ? 4 : 6;
    for (let i = 0; i < nLinks; i += 1) {
      const ly = 1.69 - i * 0.095;
      const lx = side * (0.52 + Math.sin(i * 0.9) * 0.015);
      p.ring({ R: 0.058, section: ringRect(0.018, 0.03), seg: linkSeg, rot: [90, 0, i % 2 ? 0 : 90], at: [lx, ly, 0.0], scale: [1, 1.25, 1], color: i % 2 ? C.iron : C.ironDark });
    }
    // hook end
    const hy = 1.69 - nLinks * 0.095;
    p.tube({
      points: [[side * 0.52, hy + 0.03, 0.0], [side * 0.52, hy - 0.10, 0.0], [side * 0.56, hy - 0.20, 0.0], [side * 0.64, hy - 0.20, 0.0], [side * 0.66, hy - 0.12, 0.0]],
      radii: [0.035, 0.034, 0.03, 0.026, 0.012], seg: lod ? 3 : 5, phase: 45, color: C.ironLight,
    });
  }
  // red painted chevrons on trunk front below face
  addBox(p, [0.20, 0.05, 0.04], [-0.06, 1.74, -0.205], 0, C.red, [0, 0, 34]);
  addBox(p, [0.20, 0.05, 0.04], [0.06, 1.74, -0.205], 0, C.red, [0, 0, -34]);
  if (!lod) {
    addBox(p, [0.16, 0.04, 0.035], [-0.05, 1.60, -0.21], 0, C.redDark, [0, 0, 34]);
    addBox(p, [0.16, 0.04, 0.035], [0.05, 1.60, -0.21], 0, C.redDark, [0, 0, -34]);
  }
  normalizeParts([p]);
  return { p };
}

// ===========================================================================
// 7. orc_weapon_pile — [1.8, 1.5, 1.6] — shields, spears, cleavers, helm, ropes
// ===========================================================================
function buildOrcWeaponPile(lod) {
  const p = new Part('orc_weapon_pile');
  // hide mat on the ground
  const matPoly = [[-0.66, -0.70], [-0.42, -0.80], [-0.10, -0.72], [0.24, -0.82], [0.56, -0.70], [0.72, -0.42], [0.68, 0.02], [0.76, 0.36], [0.62, 0.70], [0.30, 0.80], [0.02, 0.72], [-0.30, 0.82], [-0.58, 0.70], [-0.70, 0.30], [-0.64, -0.12], [-0.74, -0.44]];
  p.extrude({ poly: matPoly, depth: 0.055, bevel: lod ? 0 : 0.014, rot: [-90, 0, 6], at: [0.0, 0.035, 0.0], color: ({ n }) => (n[1] > 0.8 ? C.hideDark : C.hide) });
  // central bundle mound (support for helm/shields)
  p.ico({ r: 0.30, detail: lod ? 0 : 1, at: [0.0, 0.20, 0.06], scale: [1.35, 0.72, 1.15], floor: -0.12, color: C.hideDark });
  if (!lod) p.ico({ r: 0.22, detail: 1, at: [-0.20, 0.42, 0.10], scale: [1.2, 0.7, 1.0], rot: [0, 35, 0], color: C.hide });
  // 3 leaning round shields (lathe discs + rim rings + brass boss)
  const shield = (cx, cy, cz, R, rot, colA, colB, rimCol) => {
    const seg = lod ? 8 : 12;
    const tmp = new Part('sh');
    tmp.lathe({
      profile: [[0, 0], [R * 0.90, 0], [R, 0.035], [R, 0.085], [R * 0.90, 0.12], [R * 0.5, 0.15], [0, 0.16]],
      seg, phase: 0,
      color: ({ side }) => (side % (seg / 2) < seg / 4 ? colA : colB),
    });
    tmp.ring({ R, section: ringRect(0.03, 0.04), seg, at: [0, 0.06, 0], rot: [0, 0, 0], color: rimCol });
    tmp.ico({ r: R * 0.24, detail: lod ? 0 : 1, at: [0, 0.15, 0], scale: [1, 0.62, 1], color: C.brass });
    if (!lod) {
      tmp.ico({ r: R * 0.07, detail: 0, at: [0, 0.21, 0], scale: [1, 0.6, 1], color: C.brassDark });
      // 4 rim rivets
      for (let i = 0; i < 4; i += 1) {
        const a = (i * 90 + 45) * DEG;
        tmp.ico({ r: 0.028, detail: 0, at: [Math.sin(a) * R * 0.94, 0.145, Math.cos(a) * R * 0.94], scale: [1, 0.7, 1], color: C.ironLight });
      }
    }
    // lathe axis Y = shield normal; rotate so front faces -Z (rx=-90), then lean/yaw
    rotTris(tmp, [-90, 0, 0], [0, 0, 0]);
    rotTris(tmp, rot, [0, 0, 0]);
    shiftTris(tmp, [cx, cy, cz]);
    mergePart(p, tmp);
  };
  // Shield 1 (front-left, leaning back-right against pile)
  shield(-0.42, 0.44, -0.18, 0.42, [-14, 24, 10], C.iron, C.red, C.brass);
  // Shield 2 (right, leaning left)
  shield(0.46, 0.52, 0.02, 0.36, [-16, -32, -14], C.timberLight, C.redDark, C.iron);
  // Shield 3 (top center, resting on mound)
  shield(0.02, 0.78, -0.02, 0.32, [-42, 8, 4], C.hideLight, C.red, C.brassDark);
  // 3 spears stuck up at angles
  const spear = (base, mid, top, tipDir, shaftCol, tassel) => {
    const seg = lod ? 4 : 6;
    p.tube({ points: [base, mid, top], radii: [0.034, 0.031, 0.028], seg, phase: 45, color: shaftCol });
    // iron head aligned along tipDir
    const tip = [top[0] + tipDir[0], top[1] + tipDir[1], top[2] + tipDir[2]];
    const dx = tipDir[0], dy = tipDir[1];
    const ang = Math.atan2(dx, dy) / DEG;
    p.extrude({
      poly: [[-0.065, 0], [0.065, 0], [0.085, 0.16], [0, 0.34], [-0.085, 0.16]],
      depth: 0.055, bevel: lod ? 0 : 0.01, at: top, rot: [0, 0, -ang], color: ({ n }) => (n[2] < -0.4 ? C.ironLight : C.iron),
    });
    addBox(p, [0.085, 0.045, 0.085], [top[0], top[1], top[2]], 0, C.ironDark, [0, 0, -ang]);
    if (tassel) {
      p.extrude({ poly: [[-0.055, 0], [0.055, 0], [0.075, -0.16], [0.02, -0.26], [-0.02, -0.14], [-0.06, -0.24], [-0.075, -0.12]], depth: 0.03, at: [top[0] - 0.02, top[1] - 0.06, top[2]], rot: [0, 14, -ang], color: C.red });
    }
    if (!lod) p.ring({ R: 0.038, section: ringRect(0.016, 0.022), seg: 6, at: mid, color: C.rope });
  };
  spear([-0.10, 0.06, 0.04], [0.04, 0.70, 0.02], [0.17, 1.16, 0.0], [0.10, 0.24], C.timberDark, false);
  spear([0.26, 0.06, 0.34], [0.42, 0.62, 0.42], [0.52, 1.06, 0.48], [0.06, 0.24], C.timber, true);
  spear([-0.34, 0.06, 0.32], [-0.48, 0.56, 0.36], [-0.58, 0.96, 0.40], [-0.08, 0.22], C.timberDark, false);
  // 2 chunky cleavers / swords stuck in the mat / leaning
  // cleaver 1 (front-left)
  p.extrude({
    poly: [[-0.02, 0.0], [0.20, 0.03], [0.28, 0.16], [0.28, 0.46], [0.20, 0.56], [0.02, 0.54], [-0.04, 0.44], [-0.04, 0.12]],
    depth: 0.065, bevel: lod ? 0 : 0.012, at: [-0.38, 0.20, -0.42], rot: [8, -18, -16], color: ({ n }) => (n[2] < -0.4 ? C.ironLight : C.iron),
  });
  p.tube({ points: [[-0.36, 0.20, -0.42], [-0.44, 0.06, -0.38]], radii: [0.038, 0.044], seg: lod ? 4 : 5, phase: 45, color: C.timberDark });
  // cleaver 2 (leaning on right shield)
  p.extrude({
    poly: [[-0.02, 0.0], [0.16, 0.02], [0.24, 0.14], [0.24, 0.38], [0.18, 0.48], [0.03, 0.46], [-0.03, 0.38], [-0.03, 0.10]],
    depth: 0.06, bevel: lod ? 0 : 0.012, at: [0.48, 0.22, -0.34], rot: [10, 22, -18], color: ({ n }) => (n[2] < -0.4 ? C.ironLight : C.iron),
  });
  p.tube({ points: [[0.49, 0.21, -0.34], [0.58, 0.06, -0.26]], radii: [0.036, 0.042], seg: lod ? 4 : 5, phase: 45, color: C.timberDark });
  // battered iron helm sitting on top of the pile
  const hx = 0.0, hy = 0.82, hz = 0.10;
  p.lathe({
    profile: lod ? [[0, 0], [0.21, 0], [0.22, 0.06], [0.18, 0.18], [0.09, 0.27], [0, 0.30]] : [[0, 0], [0.20, 0], [0.225, 0.04], [0.22, 0.10], [0.19, 0.20], [0.12, 0.27], [0.04, 0.31], [0, 0.31]],
    seg: lod ? 7 : 10, phase: 15, at: [hx, hy, hz], rot: [0, 10, 6], color: ({ band }) => (band <= 1 ? C.ironDark : C.iron),
  });
  p.ring({ R: 0.215, section: ringRect(0.028, 0.035), seg: lod ? 7 : 10, at: [hx, hy + 0.05, hz], rot: [0, 10, 6], color: C.ironLight });
  // nose guard + cheek plates
  addBox(p, [0.045, 0.17, 0.035], [hx - 0.03, hy + 0.14, hz - 0.20], 0, C.ironDark, [8, 10, 4]);
  addBox(p, [0.05, 0.14, 0.10], [hx - 0.19, hy + 0.10, hz - 0.09], 0, C.ironDark, [0, 10, 4]);
  if (!lod) {
    p.ico({ r: 0.03, detail: 0, at: [hx + 0.10, hy + 0.20, hz + 0.10], scale: [1, 0.8, 1], color: C.brass });
    p.ico({ r: 0.03, detail: 0, at: [hx - 0.12, hy + 0.24, hz + 0.02], scale: [1, 0.8, 1], color: C.brass });
    // dented lid patch
    addBox(p, [0.10, 0.03, 0.09], [hx + 0.05, hy + 0.30, hz - 0.02], 0, C.ironDark, [0, 20, 8]);
  }
  // rope bundle coil
  p.ring({ R: 0.20, section: ringRect(0.045, 0.04), seg: lod ? 8 : 10, at: [-0.34, 0.12, 0.32], color: C.rope });
  p.ring({ R: 0.17, section: ringRect(0.042, 0.04), seg: lod ? 8 : 10, at: [-0.34, 0.20, 0.32], color: C.rope });
  if (!lod) {
    p.ring({ R: 0.14, section: ringRect(0.04, 0.04), seg: 10, at: [-0.33, 0.27, 0.32], color: C.rope });
    p.tube({ points: [[-0.16, 0.12, 0.34], [-0.02, 0.07, 0.42], [0.12, 0.06, 0.36]], radii: [0.036, 0.032, 0.026], seg: 5, phase: 45, color: C.rope });
  }
  // loose arrows / bone toggle on mat
  p.tube({ points: [[0.30, 0.07, -0.42], [0.62, 0.07, -0.48]], radii: 0.025, seg: lod ? 3 : 4, phase: 45, color: C.timberLight });
  if (!lod) p.tube({ points: [[-0.62, 0.08, 0.42], [-0.30, 0.08, 0.50]], radii: [0.03, 0.02], seg: 4, phase: 45, color: C.timber });
  normalizeParts([p]);
  return { p };
}

// ---------------------------------------------------------------------------
// asset definitions
// ---------------------------------------------------------------------------
const DEFS = [
  {
    name: 'orc_totem', target: [1.8, 5.0, 1.6], solid: true, build: buildOrcTotem,
    aether_use: 'Five-metre tusked orc war totem marking the heart of an orc hold camp.',
  },
  {
    name: 'orc_war_banner', target: [1.6, 4.0, 0.8], solid: true, build: buildOrcWarBanner,
    aether_use: 'Torn hide war banner with a red fist pictogram raised over orc camps and warbands.',
  },
  {
    name: 'orc_hide_rack', target: [2.2, 2.2, 1.0], solid: true, build: buildOrcHideRack,
    aether_use: 'Rough timber A-frame rack stretching three orc hides with a hanging scraping tool.',
  },
  {
    name: 'orc_spiked_fence', target: [3.2, 1.7, 0.9], solid: true, build: buildOrcSpikedFence,
    aether_use: 'Lashed spiked-log palisade section with red paint bands guarding orc hold borders.',
  },
  {
    name: 'orc_forge_anvil', target: [1.5, 1.6, 1.2], solid: true, build: buildOrcForgeAnvil,
    aether_use: 'Orc field forge with an iron anvil, glowing ember bed, hand bellows and hanging tools.',
  },
  {
    name: 'orc_champion_post', target: [1.4, 2.8, 1.2], solid: true, build: buildOrcChampionPost,
    aether_use: 'Carved fanged champion post with hanging chains marking an orc duelling ground.',
  },
  {
    name: 'orc_weapon_pile', target: [1.8, 1.5, 1.6], solid: true, build: buildOrcWeaponPile,
    aether_use: 'Heap of round shields, spears, cleavers and a battered helm piled on a hide mat.',
  },
];

// ---------------------------------------------------------------------------
// packing / stats / sidecar (skeleton from WAVE_CONTEXT.md)
// ---------------------------------------------------------------------------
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

function buildAsset(def) {
  fs.mkdirSync(RAW, { recursive: true });
  const outDir = path.join(OUT, def.name);
  fs.mkdirSync(outDir, { recursive: true });
  const raw0 = path.join(RAW, `${def.name}_raw0.glb`);
  const raw1 = path.join(RAW, `${def.name}_raw1.glb`);
  const makeParts = (lod) => {
    const res = def.build(lod);
    const parts = [res.p];
    if (res.glow) { res.glow.name = 'emissive_slot'; res.glow.pivot = [0, 0, 0]; parts.push(res.glow); }
    return parts;
  };
  writeProp(raw0, def.name, makeParts(0));
  writeProp(raw1, def.name, makeParts(1));
  pack(raw0, outDir, def.name);
  const tmp = path.join(RAW, '_lods');
  fs.mkdirSync(tmp, { recursive: true });
  pack(raw1, tmp, `${def.name}_auth1`);
  fs.copyFileSync(path.join(tmp, `${def.name}_auth1_lod0.glb`), path.join(outDir, `${def.name}_lod1.glb`));
  const s0 = worldStats(path.join(outDir, `${def.name}_lod0.glb`));
  const s1 = worldStats(path.join(outDir, `${def.name}_lod1.glb`));
  const hasGlow = def.build(0).glow !== undefined;
  const meta = {
    aether_use: def.aether_use,
    wave: 2,
    lane: 'W2-B',
    theme: 'orc_hold',
    tags: ['race', 'orc', 'orc_hold'],
  };
  if (hasGlow) meta.emissive_slot = true;
  const sidecar = {
    id: def.name,
    size_m: s0.size.map((v) => Number(v.toFixed(2))),
    place: 'floor',
    solid: def.solid,
    tris_lod0: s0.tris,
    tris_lod1: s1.tris,
    ...meta,
  };
  fs.writeFileSync(path.join(outDir, `${def.name}.json`), JSON.stringify(sidecar, null, 2) + '\n');
  const dev = s0.size.map((v, i) => `${(((v - def.target[i]) / def.target[i]) * 100).toFixed(1)}%`).join(',');
  console.log(`${def.name}: lod0=${s0.tris} (${s1.tris} is lod1, ${(s1.tris / s0.tris * 100).toFixed(1)}%) size=${s0.size.map((v) => v.toFixed(2)).join('x')} dev=[${dev}] min_y=${s0.min[1].toFixed(3)}`);
}

const only = process.argv.slice(2).filter((a) => !a.startsWith('-'));
for (const def of DEFS) {
  if (only.length && !only.includes(def.name)) continue;
  buildAsset(def);
}
