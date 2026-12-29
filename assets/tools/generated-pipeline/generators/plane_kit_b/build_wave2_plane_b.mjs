// build_wave2_plane_b.mjs — Wave 2 lane W2-J "plane_kit_b" (dwarf-built plane kit, theme airfield).
// Deterministic generator: authored LOD0 + authored LOD1 per asset, packed through lod.mjs.
//   node assets/tools/generated-pipeline/generators/plane_kit_b/build_wave2_plane_b.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds, rng, DEG, shade } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');            // assets/tools/generated-pipeline
const REPO = path.resolve(PIPE, '../../..');         // repo root
const FOLDER = 'plane_kit_b';
const RAW = path.join(REPO, '_work/generated_assets', FOLDER, 'raw');
const OUT = path.join(REPO, 'aether/assets/models/generated', FOLDER);

const C = {
  brass: '#B68B46',
  brassL: '#C29A57',
  brassD: '#9A7A45',
  teal: '#395463',
  tealD: '#2F4552',
  tealL: '#4B6A7B',
  linen: '#D9C9A8',
  linenD: '#C6B592',
  linenL: '#E2D5B8',
  timber: '#6B4A32',
  timberD: '#523826',
  timberL: '#87603F',
  stone: '#8A8172',
  stoneD: '#756D60',
  orange: '#D98C58',
  iron: '#2E3740',
  leather: '#7A5B3E',
  rope: '#9A8054',
  ropeD: '#806742',
};

const addBox = (p, size, at, bevel, color, rot = [0, 0, 0], scale = [1, 1, 1]) =>
  p.box({ size, at, bevel, color, rot, scale });
const cone = (p, a, b, r0, r1, color, seg = 4) =>
  p.tube({ points: [a, b], radii: [r0, r1], seg, phase: 45, color });
const ringRect = (dr, dy) => [[-dr, -dy], [dr, -dy], [dr, dy], [-dr, dy]];

function xfP(p, { rot = [0, 0, 0], pivot = [0, 0, 0] }) {
  let [x, y, z] = [p[0] - pivot[0], p[1] - pivot[1], p[2] - pivot[2]];
  const [rx, ry, rz] = rot.map((d) => d * DEG);
  [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
  [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)];
  [x, z] = [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)];
  return [x + pivot[0], y + pivot[1], z + pivot[2]];
}

function warpPart(part, { rot = [0, 0, 0], pivot = [0, 0, 0], ground = true, centerX = false, centerZ = false } = {}) {
  for (const t of part.tris) t.v = t.v.map((p) => xfP(p, { rot, pivot }));
  const b = bounds([part]);
  const dy = ground ? -b.min[1] : 0;
  const dx = centerX ? -(b.min[0] + b.max[0]) / 2 : 0;
  const dz = centerZ ? -(b.min[2] + b.max[2]) / 2 : 0;
  if (dy || dx || dz) {
    for (const t of part.tris) t.v = t.v.map((p) => [p[0] + dx, p[1] + dy, p[2] + dz]);
  }
}

function mergePart(dst, src) {
  dst.tris.push(...src.tris);
  return dst;
}

// ===========================================================================
// 1. plane_cockpit_frame — 1.6 x 1.8 x 2.6 — open cockpit tub + canopy hoops
// ===========================================================================
function buildPlaneCockpitFrame(lod) {
  const p = new Part('plane_cockpit_frame');
  // skids + cross beams
  for (const sx of [-1, 1]) {
    addBox(p, [0.12, 0.15, 2.54], [sx * 0.44, 0.075, 0.03], lod ? 0.01 : 0.016, C.timberD);
  }
  for (const z of [-0.85, 0.10, 1.05]) {
    if (lod && z === 0.10) continue;
    addBox(p, [1.34, 0.10, 0.12], [0, 0.10, z], lod ? 0 : 0.012, C.timber);
  }
  // floor plate
  addBox(p, [1.16, 0.08, 2.12], [0, 0.19, 0], lod ? 0.01 : 0.02, C.tealD);
  // bolt tabs at base
  const tabZ = lod ? [-0.85, 1.05] : [-0.85, 0.10, 1.05];
  for (const z of tabZ) {
    for (const sx of [-1, 1]) {
      addBox(p, [0.20, 0.06, 0.18], [sx * 0.68, 0.03, z], lod ? 0 : 0.012, C.brass);
      if (!lod) p.ico({ r: 0.026, detail: 0, at: [sx * 0.72, 0.062, z], scale: [1, 0.5, 1], color: C.iron });
    }
  }
  // side walls + brass top rails + front firewall + rear panel
  for (const sx of [-1, 1]) {
    addBox(p, [0.09, 0.62, 2.14], [sx * 0.60, 0.54, 0], lod ? 0.012 : 0.02, C.teal);
    addBox(p, [0.13, 0.06, 2.18], [sx * 0.60, 0.87, 0], lod ? 0 : 0.012, C.brassD);
  }
  addBox(p, [1.28, 0.66, 0.10], [0, 0.56, -1.08], lod ? 0.012 : 0.02, C.tealD);
  addBox(p, [1.28, 0.55, 0.09], [0, 0.50, 1.08], lod ? 0.012 : 0.02, C.teal);
  addBox(p, [1.32, 0.06, 0.12], [0, 0.80, 1.08], lod ? 0 : 0.012, C.brassD);
  // side ribs, rivets, and patched panels
  if (!lod) {
    for (const sx of [-1, 1]) {
      for (const z of [-0.66, 0.0, 0.66]) {
        addBox(p, [0.055, 0.56, 0.10], [sx * 0.655, 0.54, z], 0, C.tealD);
        for (const y of [0.34, 0.74]) {
          p.ico({ r: 0.025, detail: 0, at: [sx * 0.684, y, z], scale: [0.7, 1, 1], color: C.brass });
        }
      }
      for (const z of [-0.85, -0.51, -0.17, 0.17, 0.51, 0.85]) {
        p.ico({ r: 0.025, detail: 0, at: [sx * 0.666, 0.87, z], scale: [0.7, 1, 1], color: C.brass });
      }
    }
    addBox(p, [0.03, 0.28, 0.40], [-0.65, 0.52, 0.33], 0.008, C.linen, [0, 0, 2]);
    addBox(p, [0.03, 0.30, 0.36], [0.655, 0.56, -0.36], 0.008, C.tealL, [0, 0, -3]);
    addBox(p, [0.42, 0.24, 0.03], [-0.27, 0.60, -1.14], 0.008, C.linenD, [0, 0, 4]);
    for (const [x, y] of [[-0.45, 0.69], [-0.09, 0.51], [-0.45, 0.51], [-0.09, 0.69]]) {
      p.ico({ r: 0.022, detail: 0, at: [x, y, -1.158], scale: [1, 1, 0.6], color: C.brass });
    }
  } else {
    addBox(p, [0.42, 0.24, 0.03], [-0.27, 0.60, -1.14], 0, C.linenD, [0, 0, 4]);
  }
  // bucket seat inside the tub (faces -Z)
  addBox(p, [0.56, 0.16, 0.52], [0, 0.31, 0.30], lod ? 0 : 0.012, C.tealD);
  addBox(p, [0.66, 0.10, 0.58], [0, 0.44, 0.28], lod ? 0.012 : 0.02, C.teal);
  addBox(p, [0.50, 0.12, 0.46], [0, 0.52, 0.27], lod ? 0.015 : 0.028, C.linen);
  addBox(p, [0.64, 0.58, 0.13], [0, 0.76, 0.57], lod ? 0.012 : 0.022, C.teal, [10, 0, 0]);
  addBox(p, [0.30, 0.18, 0.11], [0, 1.00, 0.60], lod ? 0.015 : 0.026, C.linen, [10, 0, 0]);
  addBox(p, [0.15, 0.10, 0.025], [0.05, 1.00, 0.54], 0, C.linenD, [10, 0, 0]);
  if (!lod) {
    for (const x of [-0.20, 0, 0.20]) {
      addBox(p, [0.06, 0.46, 0.045], [x, 0.76, 0.655], 0.008, C.tealD, [10, 0, 0]);
    }
    for (const sx of [-1, 1]) {
      addBox(p, [0.075, 0.09, 0.05], [sx * 0.225, 0.88, 0.365], 0, C.brass, [10, 0, 0]);
    }
  }
  // 5 curved brass / timber canopy hoops (open, no glass)
  const peaks = [1.38, 1.58, 1.74, 1.76, 1.63];
  const hoopZ = [-0.86, -0.43, 0.0, 0.43, 0.86];
  const hoopCol = [C.brass, C.timber, C.brass, C.timber, C.brass];
  for (let i = 0; i < 5; i += 1) {
    const pts = [];
    for (let k = 0; k <= 6; k += 1) {
      const th = (k / 6) * Math.PI;
      pts.push([-0.61 * Math.cos(th), 0.78 + (peaks[i] - 0.78) * Math.sin(th), hoopZ[i]]);
    }
    p.tube({
      points: pts, radii: i % 2 ? 0.05 : 0.047, seg: lod ? 4 : 6, phase: 45, color: hoopCol[i],
    });
  }
  // 2 longitudinal canopy stringers following the hoop line
  const railX = 0.38;
  const sinScale = Math.sqrt(1 - (railX / 0.61) ** 2);
  const railPts = hoopZ.map((z, i) => [railX, 0.78 + (peaks[i] - 0.78) * sinScale, z]);
  for (const sx of [-1, 1]) {
    if (lod) {
      p.tube({
        points: [[sx * railX, railPts[0][1], hoopZ[0]], [sx * railX, railPts[2][1], hoopZ[2]], [sx * railX, railPts[4][1], hoopZ[4]]],
        radii: 0.034, seg: 4, phase: 45, color: C.brassD,
      });
    } else {
      p.tube({
        points: railPts.map(([x, y, z]) => [sx * x, y, z]), radii: 0.034, seg: 6, phase: 45, color: C.brassD,
      });
    }
  }
  // windscreen frame only (open brass frame)
  const wsSeg = lod ? 4 : 6;
  const wsR = 0.038;
  p.tube({ points: [[-0.56, 0.86, -1.14], [0.56, 0.86, -1.14]], radii: wsR, seg: wsSeg, phase: 45, color: C.brass });
  for (const sx of [-1, 1]) {
    p.tube({ points: [[sx * 0.56, 0.86, -1.14], [sx * 0.40, 1.42, -1.20]], radii: wsR, seg: wsSeg, phase: 45, color: C.brass });
    if (!lod) {
      p.tube({ points: [[sx * 0.50, 0.89, -1.06], [sx * 0.49, 1.10, -1.16]], radii: 0.028, seg: 5, phase: 45, color: C.tealD });
    }
  }
  p.tube({ points: [[-0.40, 1.42, -1.20], [0.40, 1.42, -1.20]], radii: wsR, seg: wsSeg, phase: 45, color: C.brass });
  // instrument panel block + 3 round painted gauges (needle marks, no text)
  addBox(p, [0.78, 0.36, 0.10], [0, 1.02, -0.995], lod ? 0.012 : 0.018, C.timberD);
  addBox(p, [0.82, 0.05, 0.13], [0, 1.21, -0.995], lod ? 0 : 0.01, C.brassD);
  const gaugeX = [-0.24, 0, 0.24];
  const needles = [35, 140, -60];
  for (let i = 0; i < 3; i += 1) {
    const gx = gaugeX[i];
    const gy = 1.03;
    if (!lod) {
      p.ring({ R: 0.078, section: ringRect(0.017, 0.017), seg: 10, rot: [90, 0, 0], at: [gx, gy, -0.935], color: C.brass });
    } else {
      p.lathe({
        profile: [[0, 0], [0.075, 0], [0.075, 0.03], [0, 0.03]], seg: 8, phase: 0, rot: [90, 0, 0], at: [gx, gy, -0.955], color: C.brassD,
      });
    }
    p.lathe({
      profile: [[0, 0], [0.058, 0], [0.058, 0.02], [0, 0.02]], seg: lod ? 6 : 8, phase: 0, rot: [90, 0, 0], at: [gx, gy, -0.945],
      color: C.linenL,
    });
    const a = needles[i] * DEG;
    addBox(p, [0.012, 0.06, 0.018], [gx + Math.cos(a) * 0.022, gy + Math.sin(a) * 0.022, -0.922], 0, C.orange, [0, 0, needles[i] - 90]);
    if (!lod) p.ico({ r: 0.016, detail: 0, at: [gx, gy, -0.921], scale: [1, 1, 0.6], color: C.iron });
  }
  if (!lod) {
    for (const x of [-0.16, -0.05]) {
      addBox(p, [0.035, 0.05, 0.04], [x, 0.89, -0.93], 0, C.iron);
      p.ico({ r: 0.02, detail: 0, at: [x, 0.91, -0.915], scale: [1, 1, 0.6], color: C.brass });
    }
  }
  warpPart(p, { ground: true, centerX: true, centerZ: true });
  return { part: p, solid: true };
}

// ===========================================================================
// 2. plane_cargo_straps — 1.2 x 0.35 x 1.2 — floor tie-down kit
// ===========================================================================
function buildPlaneCargoStraps(lod) {
  const p = new Part('plane_cargo_straps');
  // runners under the planks
  for (const sx of [-1, 1]) {
    addBox(p, [0.12, 0.045, 1.14], [sx * 0.36, 0.0225, 0], 0, C.timberD);
  }
  // chunky floor planks
  const plankZ = lod ? [-0.46, 0, 0.46] : [-0.46, -0.23, 0, 0.23, 0.46];
  const plankCol = [C.timber, C.timberL, C.timber, C.timberL, C.timberD];
  const pw = lod ? 0.42 : 0.235;
  for (let i = 0; i < plankZ.length; i += 1) {
    const ci = lod ? [0, 2, 4][i] : i;
    addBox(p, [1.12, 0.065, pw], [0, 0.0775, plankZ[i]], lod ? 0.008 : 0.012, plankCol[ci]);
  }
  // teal edge straps + brass corner tacks
  for (const sx of [-1, 1]) {
    addBox(p, [0.06, 0.075, 1.17], [sx * 0.53, 0.08, 0], 0, C.tealD);
  }
  if (!lod) {
    for (const sx of [-1, 1]) {
      for (const z of [-0.5, 0.0, 0.5]) {
        p.ico({ r: 0.026, detail: 0, at: [sx * 0.53, 0.118, z], scale: [1, 0.6, 1], color: C.brass });
      }
    }
  }
  // 4 brass anchor plates + rings at the corners
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const ax = sx * 0.43;
      const az = sz * 0.45;
      addBox(p, [0.16, 0.035, 0.16], [ax, 0.1275, az], 0, C.brassD);
      p.ring({
        R: 0.078, section: ringRect(0.02, 0.022), seg: lod ? 6 : 8, at: [ax, 0.17, az], color: C.brass,
      });
    }
  }
  // 2 crossed thick straps (leather + linen) with big brass buckles
  addBox(p, [1.30, 0.038, 0.115], [0, 0.132, 0], lod ? 0 : 0.008, C.leather, [0, 45, 0]);
  addBox(p, [1.30, 0.038, 0.115], [0, 0.168, 0], lod ? 0 : 0.008, C.linenD, [0, -45, 0]);
  if (!lod) {
    for (const [x, z, y] of [[0.47, -0.47, 0.125], [-0.47, 0.47, 0.125], [0.47, 0.47, 0.16], [-0.47, -0.47, 0.16]]) {
      p.ico({ r: 0.03, detail: 0, at: [x, y + 0.02, z], scale: [1, 0.6, 1], color: C.brass });
    }
  }
  // buckles
  addBox(p, [0.18, 0.055, 0.18], [-0.325, 0.178, 0.325], lod ? 0 : 0.012, C.brass, [0, 45, 0]);
  addBox(p, [0.18, 0.055, 0.18], [0.33, 0.212, 0.33], lod ? 0 : 0.012, C.brass, [0, -45, 0]);
  addBox(p, [0.10, 0.03, 0.07], [-0.325, 0.208, 0.325], 0, C.leather, [0, 45, 0]);
  addBox(p, [0.10, 0.03, 0.07], [0.33, 0.242, 0.33], 0, C.leather, [0, -45, 0]);
  if (!lod) {
    addBox(p, [0.035, 0.045, 0.115], [-0.325, 0.19, 0.325], 0, C.brassD, [0, 45, 0]);
    addBox(p, [0.035, 0.045, 0.115], [0.33, 0.224, 0.33], 0, C.brassD, [0, -45, 0]);
  }
  // 2 wooden chocks on the right-front side (facing each other)
  const chockPoly = [[-0.12, 0], [0.12, 0], [0.12, 0.13], [-0.02, 0.13]];
  p.extrude({ poly: chockPoly, depth: 0.18, bevel: lod ? 0 : 0.012, at: [0.36, 0.10, -0.21], rot: [0, 4, 0], color: C.timberL });
  p.extrude({ poly: chockPoly, depth: 0.18, bevel: lod ? 0 : 0.012, at: [0.36, 0.10, -0.02], rot: [0, 184, 0], color: C.timber });
  if (!lod) {
    addBox(p, [0.05, 0.02, 0.14], [0.36, 0.135, -0.21], 0, C.timberD, [0, 4, -6]);
    addBox(p, [0.05, 0.02, 0.14], [0.36, 0.135, -0.02], 0, C.timberD, [0, 184, 6]);
  }
  // coil of rope (stacked loops) with loose tail + knot, left side
  const coilY = lod ? [0.14, 0.25] : [0.135, 0.185, 0.235, 0.283, 0.327];
  const coilR = lod ? [0.18, 0.165] : [0.17, 0.185, 0.175, 0.16, 0.15];
  const coilOff = lod ? [[0, 0], [0.01, 0.01]] : [[0, 0], [0.012, 0.008], [-0.01, 0.006], [0.008, -0.008], [0.0, 0.012]];
  for (let i = 0; i < coilY.length; i += 1) {
    p.ring({
      R: coilR[i], section: ringRect(0.034, 0.026), seg: lod ? 6 : 8,
      at: [-0.34 + coilOff[i][0], coilY[i], coilOff[i][1]], color: i % 2 ? C.rope : C.ropeD,
    });
  }
  p.tube({
    points: [[-0.30, 0.34, 0.075], [-0.26, 0.27, 0.155], [-0.20, 0.17, 0.145], [-0.13, 0.128, 0.10], [0.0, 0.122, 0.10]],
    radii: [0.034, 0.032, lod ? 0.028 : 0.03, 0.03, lod ? 0.026 : 0.028], seg: lod ? 4 : 5, phase: 45, color: C.rope,
  });
  p.ico({ r: 0.048, detail: 0, at: [-0.17, 0.14, 0.04], scale: [1.1, 0.9, 1], color: C.rope });
  if (!lod) {
    p.tube({
      points: [[-0.17, 0.125, 0.02], [-0.08, 0.125, 0.12], [0.02, 0.12, 0.10]],
      radii: [0.03, 0.028, 0.026], seg: 5, phase: 45, color: C.ropeD,
    });
  }
  warpPart(p, { ground: true, centerX: true, centerZ: true });
  return { part: p, solid: true };
}

// ===========================================================================
// 3. plane_wreck_tail — 3.2 x 4.0 x 1.6 — snapped tail section, tilted
// ===========================================================================
function buildPlaneWreckTail(lod) {
  const p = new Part('plane_wreck_tail');
  // vertical fin (world z = -local poly x, thickness along X)
  const finPoly = lod
    ? [[0.72, 0.80], [0.82, 2.90], [0.80, 3.74], [0.60, 4.02], [0.30, 4.14], [0.02, 4.06],
      [-0.20, 3.84], [-0.22, 0.80], [-0.02, 1.02], [0.14, 0.78], [0.34, 0.99], [0.54, 0.80]]
    : [[0.72, 0.80], [0.79, 1.70], [0.83, 2.90], [0.80, 3.72], [0.62, 4.02], [0.30, 4.14], [0.02, 4.08],
      [-0.20, 3.86], [-0.22, 0.80], [-0.06, 1.00], [0.08, 0.76], [0.22, 0.97], [0.36, 0.78], [0.54, 0.99]];
  p.extrude({
    poly: finPoly, depth: 0.20, bevel: lod ? 0.015 : 0.022, rot: [0, 90, 0],
    color: ({ c }) => (c[1] > 3.72 ? C.orange : c[1] < 1.25 ? C.tealD : C.teal),
  });
  // fin raised ribs + patched panels (both sides)
  const ribXf = lod ? 0 : 1;
  if (!lod) {
    for (const sx of [-1, 1]) {
      addBox(p, [0.035, 2.55, 0.085], [sx * 0.108, 2.02, 0.055], 0.008, C.tealD);
      addBox(p, [0.035, 0.08, 0.86], [sx * 0.108, 2.15, -0.30], 0.008, C.tealD);
      for (const [y, z] of [[1.30, -0.60], [2.10, -0.67], [2.90, -0.72], [3.45, -0.64], [1.30, 0.14], [2.10, 0.14], [2.90, 0.14]]) {
        p.ico({ r: 0.028, detail: 0, at: [sx * 0.104, y, z], scale: [0.7, 1, 1], color: C.brass });
      }
    }
    addBox(p, [0.03, 0.44, 0.40], [-0.112, 2.48, -0.16], 0.008, C.linen, [0, 0, 2]);
    addBox(p, [0.03, 0.34, 0.30], [0.112, 2.74, -0.08], 0.008, C.timberL, [0, 0, 4]);
    addBox(p, [0.03, 0.30, 0.26], [0.112, 1.72, 0.00], 0.008, C.tealL);
  } else {
    addBox(p, [0.03, 0.44, 0.40], [-0.108, 2.48, -0.16], 0.008, C.linen);
    addBox(p, [0.03, 0.34, 0.30], [0.108, 2.74, -0.08], 0.008, C.timberL, [0, 0, 4]);
    addBox(p, [0.035, 2.55, 0.085], [-0.108, 2.02, 0.055], 0.008, C.tealD);
  }
  void ribXf;
  // snapped jagged root structure: 5 ribs + 2 sledge spars
  const rootZ = lod ? [-0.46, -0.06, 0.36] : [-0.52, -0.31, -0.10, 0.11, 0.32];
  for (const z of rootZ) {
    addBox(p, [0.27, 0.64, 0.06], [0, 0.66, z], lod ? 0.008 : 0.012, z < -0.2 ? C.timber : C.timberL);
  }
  for (const y of lod ? [0.70] : [0.54, 0.80]) {
    addBox(p, [0.09, 0.075, 1.04], [0, y, -0.10], 0.008, C.tealD);
  }
  if (!lod) {
    for (const z of [-0.52, 0.32]) {
      p.ico({ r: 0.03, detail: 0, at: [-0.055, 0.78, z], scale: [0.6, 1, 1], color: C.brass });
      p.ico({ r: 0.03, detail: 0, at: [0.055, 0.78, z], scale: [0.6, 1, 1], color: C.brass });
    }
  }
  // linen-covered rudder on brass hinges (rear +Z)
  const rudPoly = lod
    ? [[-0.24, 0.95], [-0.24, 3.70], [-0.42, 3.86], [-0.64, 3.74], [-0.72, 3.35],
      [-0.72, 1.30], [-0.56, 0.94], [-0.38, 0.88]]
    : [[-0.24, 0.95], [-0.24, 3.72], [-0.36, 3.84], [-0.54, 3.86], [-0.68, 3.70], [-0.72, 3.40],
      [-0.72, 1.30], [-0.64, 1.02], [-0.48, 0.90], [-0.34, 0.92]];
  p.extrude({
    poly: rudPoly, depth: 0.16, bevel: lod ? 0.012 : 0.018, rot: [0, 90, 0],
    color: ({ c }) => (c[1] > 3.55 ? C.orange : c[1] < 1.30 ? C.linenD : C.linen),
  });
  // rudder ribs + patch
  if (!lod) {
    for (const sx of [-1, 1]) {
      for (const y of [1.55, 2.85]) {
        addBox(p, [0.03, 0.055, 0.42], [sx * 0.086, y, 0.48], 0.006, C.timber);
      }
    }
    addBox(p, [0.03, 0.42, 0.30], [-0.088, 1.90, 0.48], 0.008, C.linenD);
    addBox(p, [0.03, 0.28, 0.24], [0.088, 2.28, 0.50], 0.008, C.tealL);
  } else {
    addBox(p, [0.03, 0.38, 0.28], [-0.084, 1.90, 0.48], 0.008, C.linenD);
  }
  // 3 brass hinges
  const hingeY = lod ? [1.50, 2.95] : [1.35, 2.35, 3.35];
  for (const y of hingeY) {
    p.lathe({
      profile: [[0, -0.13], [0.055, -0.13], [0.055, 0.13], [0, 0.13]],
      seg: lod ? 6 : 8, phase: 22.5, at: [0, y, 0.225], color: C.brass,
    });
    for (const sx of [-1, 1]) {
      addBox(p, [0.025, 0.065, 0.22], [sx * 0.086, y, 0.35], 0, C.brassD);
      if (!lod) addBox(p, [0.025, 0.065, 0.14], [sx * 0.106, y, 0.12], 0, C.brassD);
    }
  }
  // horizontal stabilizer (span ~3 m)
  const stabPoly = lod
    ? [[0.55, 0.0], [0.42, 0.085], [0.10, 0.115], [-0.22, 0.07], [-0.34, 0.0], [-0.22, -0.07], [0.10, -0.10], [0.44, -0.065]]
    : [[0.55, 0.0], [0.42, 0.085], [0.20, 0.115], [-0.14, 0.10], [-0.28, 0.055], [-0.34, 0.0],
      [-0.28, -0.05], [-0.14, -0.085], [0.24, -0.095], [0.44, -0.07]];
  p.extrude({
    poly: stabPoly, depth: 2.86, bevel: lod ? 0.015 : 0.022, rot: [0, 90, 0], at: [0, 1.48, 0],
    color: ({ c }) => (c[1] < -0.02 ? C.tealD : C.teal),
  });
  // orange painted stripes near the tips + brass tip caps
  for (const sx of [-1, 1]) {
    p.extrude({
      poly: stabPoly, depth: 0.14, bevel: 0, rot: [0, 90, 0], at: [sx * 1.18, 1.48, 0], scale: [1.03, 1.03, 1], color: C.orange,
    });
    addBox(p, [0.14, 0.21, 0.82], [sx * 1.47, 1.48, -0.10], lod ? 0 : 0.018, C.brass);
  }
  // stabilizer ribs
  if (!lod) {
    for (const x of [-0.86, -0.18, 0.52]) {
      addBox(p, [0.06, 0.06, 0.58], [x, 1.605, -0.10], 0.008, C.tealD);
    }
    for (const x of [-0.52, 0.38]) {
      addBox(p, [0.06, 0.06, 0.58], [x, 1.345, -0.10], 0.008, C.tealD);
    }
  } else {
    addBox(p, [0.06, 0.06, 0.58], [-0.50, 1.605, -0.10], 0.008, C.tealD);
  }
  // bent support strut hanging from the stabilizer
  p.tube({
    points: [[0.92, 1.42, -0.06], [1.12, 1.02, 0.02], [1.20, 0.66, 0.08]],
    radii: [0.06, 0.056, 0.05], seg: lod ? 5 : 8, phase: 45, color: C.teal,
  });
  addBox(p, [0.15, 0.11, 0.16], [0.92, 1.41, -0.06], lod ? 0 : 0.012, C.brass);
  addBox(p, [0.13, 0.10, 0.14], [1.21, 0.63, 0.085], lod ? 0 : 0.012, C.brassD, [0, 0, -22]);
  if (!lod) {
    p.tube({
      points: [[1.02, 1.22, -0.02], [1.09, 1.08, 0.015]], radii: 0.072, seg: 8, phase: 45, color: C.brassD,
    });
  }
  // tilt the snapped section and ground it
  warpPart(p, { rot: [-4, 0, 7], pivot: [0, 1.8, 0], ground: true, centerX: true, centerZ: true });
  return { part: p, solid: true };
}

// ===========================================================================
// 4. plane_wreck_wing — 4.5 x 1.6 x 2.0 — bent wing resting on its torn root
// ===========================================================================
function buildPlaneWreckWing(lod) {
  const p = new Part('plane_wreck_wing');
  const prof = lod
    ? [[0.82, 0.0], [0.56, 0.16], [-0.10, 0.19], [-0.60, 0.10], [-0.86, 0.0], [-0.60, -0.10], [-0.05, -0.14], [0.55, -0.11]]
    : [[0.82, 0.0], [0.68, 0.12], [0.36, 0.20], [-0.20, 0.19], [-0.58, 0.12], [-0.80, 0.04], [-0.86, -0.01],
      [-0.80, -0.07], [-0.52, -0.12], [-0.10, -0.14], [0.40, -0.14], [0.68, -0.09]];
  const skinCol = ({ c, n }) => {
    if (Math.abs(n[2]) > 0.85) return C.tealD;
    return c[1] > 0.0 ? C.teal : C.tealD;
  };
  // ---- inner wing panel: x -2.05 .. +0.65 ----
  p.extrude({
    poly: prof, depth: 2.70, bevel: lod ? 0.015 : 0.025, rot: [0, 90, 0], at: [-0.70, 0, 0], color: skinCol,
  });
  // raised rib collars (thick ribbed wing)
  const ribInner = lod ? [-1.45, -0.20, 0.42] : [-1.55, -0.85, -0.15, 0.42];
  ribInner.forEach((x, i) => {
    p.extrude({
      poly: prof, depth: 0.065, bevel: lod ? 0 : 0.008, rot: [0, 90, 0], at: [x, 0, 0], scale: [1.035, 1.035, 1],
      color: x === -0.85 && !lod ? C.timberL : C.tealD,
    });
  });
  // torn root cross-section: 5 ribs + 2 spars (x = -2.25 .. -1.94)
  const rootRibs = lod ? [-0.50, -0.10, 0.38] : [-0.55, -0.28, 0.0, 0.28, 0.56];
  for (const z of rootRibs) {
    addBox(p, [0.30, 0.44, 0.06], [-2.09, -0.01, z], lod ? 0.01 : 0.012, z < -0.1 ? C.timber : C.timberL);
  }
  const sparY = lod ? [0.0] : [0.08, -0.08];
  for (const y of sparY) {
    addBox(p, [0.20, 0.07, 1.12], [-2.12, y, -0.05], 0.008, C.tealD);
  }
  if (!lod) {
    for (const z of [-0.55, -0.28, 0.28, 0.56]) {
      for (const y of [0.08, -0.08]) {
        p.ico({ r: 0.028, detail: 0, at: [-2.225, y, z], scale: [0.6, 1, 1], color: C.brass });
      }
    }
  } else {
    for (const z of [-0.50, 0.38]) {
      p.ico({ r: 0.03, detail: 0, at: [-2.225, 0, z], scale: [0.6, 1, 1], color: C.brass });
    }
  }
  // torn skin flaps at the root
  p.extrude({
    poly: [[-2.03, 0.15], [-1.70, 0.23], [-1.98, 0.34]], depth: 0.34, bevel: 0, at: [0, 0, -0.30], color: C.teal,
  });
  p.extrude({
    poly: [[-2.04, -0.09], [-1.72, -0.18], [-2.01, -0.30]], depth: lod ? 0.30 : 0.30, bevel: 0, at: [0, 0, 0.38], color: C.linenD,
  });
  // patched canvas / teal panels on inner top
  const patchBevel = lod ? 0 : 0.008;
  addBox(p, [0.56, 0.035, 0.42], [-1.15, 0.202, -0.12], patchBevel, C.linen, [0, 5, 0]);
  addBox(p, [0.40, 0.035, 0.34], [-0.42, 0.198, -0.22], patchBevel, C.linenD, [0, -6, 0]);
  if (!lod) {
    addBox(p, [0.46, 0.035, 0.32], [-0.62, 0.198, 0.28], patchBevel, C.tealL, [0, 3, 0]);
  }
  // twisted aileron flap on the inner trailing edge + brass hinges
  addBox(p, [1.60, 0.09, 0.30], [-0.95, -0.03, 0.93], lod ? 0 : 0.012, C.linenD, [14, 0, 5]);
  const hingeX = lod ? [-1.45, -0.45] : [-1.55, -0.95, -0.35];
  for (const x of hingeX) {
    p.lathe({
      profile: [[0, -0.07], [0.036, -0.07], [0.036, 0.07], [0, 0.07]], seg: lod ? 6 : 8, phase: 22.5,
      rot: [0, 0, 90], at: [x, 0.015, 0.815], color: C.brass,
    });
  }
  if (!lod) {
    addBox(p, [1.46, 0.035, 0.05], [-0.95, 0.035, 0.93], 0, C.timber, [14, 0, 5]);
  }
  // strut stub with brass fork plate under the wing
  addBox(p, [0.26, 0.06, 0.36], [-1.00, -0.152, -0.05], lod ? 0 : 0.01, C.brass);
  p.tube({
    points: [[-1.00, -0.16, -0.05], [-1.15, -0.32, 0.02], [-1.23, -0.41, 0.07]],
    radii: [0.088, 0.075, 0.062], seg: lod ? 5 : 8, phase: 45, color: C.teal,
  });
  addBox(p, [0.16, 0.07, 0.18], [-1.24, -0.42, 0.075], 0, C.brassD, [0, 0, -24]);
  if (!lod) {
    p.tube({
      points: [[-1.02, -0.185, -0.04], [-1.09, -0.26, 0.0]], radii: 0.098, seg: 8, phase: 45, color: C.brassD,
    });
  }

  // ---- outer wing panel bent 20° mid-span and swept 12° back ----
  const outer = new Part('outer_panel');
  outer.extrude({
    poly: prof, depth: 1.70, bevel: lod ? 0.015 : 0.025, rot: [0, 90, 0], at: [1.40, 0, 0], color: skinCol,
  });
  const ribOuter = lod ? [1.35] : [0.98, 1.58];
  for (const x of ribOuter) {
    outer.extrude({
      poly: prof, depth: 0.065, bevel: lod ? 0 : 0.008, rot: [0, 90, 0], at: [x, 0, 0], scale: [1.035, 1.035, 1], color: C.tealD,
    });
  }
  outer.extrude({
    poly: prof, depth: 0.15, bevel: 0, rot: [0, 90, 0], at: [1.95, 0, 0], scale: [1.03, 1.03, 1], color: C.orange,
  });
  outer.extrude({
    poly: prof, depth: 0.15, bevel: lod ? 0.008 : 0.014, rot: [0, 90, 0], at: [2.20, 0, 0], scale: [1.05, 1.05, 1], color: C.brass,
  });
  outer.box({ size: [0.34, 0.035, 0.30], at: [1.22, 0.202, 0.16], bevel: patchBevel, color: C.linen, rot: [0, 4, 0] });
  if (!lod) {
    outer.box({ size: [0.26, 0.035, 0.24], at: [1.62, 0.20, -0.20], bevel: 0.008, color: C.linenD, rot: [0, -5, 0] });
  }
  warpPart(outer, { rot: [0, -12, 20], pivot: [0.55, 0, 0], ground: false });
  mergePart(p, outer);
  // joint collar wrapping the bent seam
  p.extrude({
    poly: prof, depth: 0.15, bevel: lod ? 0 : 0.01, rot: [0, 90, 0], at: [0.56, 0, 0], scale: [1.042, 1.042, 1], color: C.tealD,
  });
  // rest the torn root on the ground at a slight roll
  warpPart(p, { rot: [0, 0, 8], pivot: [0, 0, 0], ground: true, centerX: true, centerZ: true });
  return { part: p, solid: true };
}

// ===========================================================================
// pack + sidecar
// ===========================================================================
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
    name: 'plane_cockpit_frame',
    parts: buildPlaneCockpitFrame,
    place: 'floor',
    solid: true,
    meta: {
      wave: 2, lane: 'W2-J', theme: 'airfield', tags: ['plane_kit', 'airfield'],
      aether_use: 'Open riveted cockpit tub with a bucket seat, three-gauge instrument panel and five open brass and timber canopy hoops.',
    },
  },
  {
    name: 'plane_cargo_straps',
    parts: buildPlaneCargoStraps,
    place: 'floor',
    solid: true,
    meta: {
      wave: 2, lane: 'W2-J', theme: 'airfield', tags: ['plane_kit', 'airfield'],
      aether_use: 'Low floor tie-down kit with planks, brass anchor rings, crossed buckled straps, rope coil and wooden chocks.',
    },
  },
  {
    name: 'plane_wreck_tail',
    parts: buildPlaneWreckTail,
    place: 'floor',
    solid: true,
    meta: {
      wave: 2, lane: 'W2-J', theme: 'airfield', tags: ['plane_kit', 'airfield'],
      aether_use: 'Snapped and tilted tail wreck with a riveted fin, linen rudder on brass hinges and a braced horizontal stabilizer.',
    },
  },
  {
    name: 'plane_wreck_wing',
    parts: buildPlaneWreckWing,
    place: 'floor',
    solid: true,
    meta: {
      wave: 2, lane: 'W2-J', theme: 'airfield', tags: ['plane_kit', 'airfield'],
      aether_use: 'Bent four-and-a-half metre wrecked wing resting on its torn root with exposed ribs, twisted flap and strut stub.',
    },
  },
];

function buildAsset(def) {
  fs.mkdirSync(RAW, { recursive: true });
  const outDir = path.join(OUT, def.name);
  fs.mkdirSync(outDir, { recursive: true });
  const raw0 = path.join(RAW, `${def.name}_raw0.glb`);
  const raw1 = path.join(RAW, `${def.name}_raw1.glb`);
  writeProp(raw0, def.name, [def.parts(0).part]);
  writeProp(raw1, def.name, [def.parts(1).part]);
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
  console.log(`${def.name}: lod0=${s0.tris} lod1=${s1.tris} (${(s1.tris / s0.tris * 100).toFixed(1)}%) size=${s0.size.map((v) => v.toFixed(2)).join('x')} min_y=${s0.min[1].toFixed(3)}`);
}

const only = process.argv.slice(2).filter((a) => !a.startsWith('-'));
for (const def of DEFS) {
  if (only.length === 0 || only.includes(def.name)) buildAsset(def);
}
