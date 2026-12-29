// build_wave2_plane_a.mjs — Wave 2 lane W2-I "plane_kit_a" (dwarf-built plane kit, theme airfield).
// Deterministic generator: authored LOD0 + authored LOD1 per asset, packed through lod.mjs.
//   node assets/tools/generated-pipeline/generators/plane_kit_a/build_wave2_plane_a.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds, rng, DEG, shade } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');            // assets/tools/generated-pipeline
const REPO = path.resolve(PIPE, '../../..');         // repo root
const FOLDER = 'plane_kit_a';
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
  rope: '#A3926F',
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

function translatePart(part, d) {
  for (const t of part.tris) t.v = t.v.map((p) => [p[0] + d[0], p[1] + d[1], p[2] + d[2]]);
}

// ===========================================================================
// 1. plane_ramp — 2.0 x 1.6 x 2.6 — deployed ribbed cargo ramp
// ===========================================================================
function buildPlaneRamp(lod) {
  const p = new Part('plane_ramp');
  const ang = 28.6;
  // ---- built flat in ramp-local space (x across, y up, z along slope) ----
  addBox(p, [1.82, 0.12, 2.96], [0, 0, 0], lod ? 0.015 : 0.03, C.teal);
  // underside cross stiffeners
  for (const z of [-0.85, 0.0, 0.85]) {
    if (lod && z === 0.0) continue;
    addBox(p, [1.70, 0.085, 0.12], [0, -0.095, z], 0, C.tealD);
  }
  // 5 cross slats on top (3 in LOD1)
  const slatZ = [-1.08, -0.54, 0, 0.54, 1.08];
  const slatCol = [C.tealD, C.timber, C.tealD, C.timberL, C.tealD];
  const slatIdx = lod ? [0, 2, 4] : [0, 1, 2, 3, 4];
  for (const i of slatIdx) {
    const z = slatZ[i];
    addBox(p, [1.86, 0.075, 0.14], [0, 0.085, z], lod ? 0.01 : 0.016, slatCol[i]);
    if (!lod) {
      // ribbed ridges on each slat
      for (const dz of [-0.035, 0.035]) {
        addBox(p, [1.76, 0.026, 0.032], [0, 0.13, z + dz], 0, i % 2 ? C.timberD : C.tealD);
      }
      // brass end rivets
      for (const sx of [-1, 1]) {
        p.ico({ r: 0.03, detail: 0, at: [sx * 0.86, 0.128, z], scale: [1, 0.9, 1], color: C.brass });
      }
    }
  }
  // 2 side stringers + brass edge caps
  for (const sx of [-1, 1]) {
    addBox(p, [0.13, 0.18, 3.0], [sx * 0.91, 0.015, 0], lod ? 0.012 : 0.02, C.tealD);
    addBox(p, [0.145, 0.075, 0.4], [sx * 0.91, 0.10, -1.27], lod ? 0 : 0.014, C.brass);
    addBox(p, [0.145, 0.075, 0.4], [sx * 0.91, 0.10, 1.25], lod ? 0 : 0.014, C.brass);
    if (!lod) {
      for (const z of [-0.95, 0.95]) {
        p.ico({ r: 0.027, detail: 0, at: [sx * 0.975, 0.03, z], scale: [0.7, 1, 1], color: C.brass });
      }
    }
  }
  // brass low-end lip
  addBox(p, [1.88, 0.06, 0.11], [0, 0.035, -1.455], lod ? 0 : 0.014, C.brass);
  // linen grip strips (4 LOD0 / 2 LOD1), offset left of centre
  const stripZ = lod ? [-0.81, -0.27, 0.27, 0.81] : [-0.81, -0.27, 0.27, 0.81];
  for (const z of stripZ) {
    addBox(p, [0.94, 0.024, 0.085], [-0.36, 0.075, z], 0, z < 0 ? C.linen : C.linenD);
    if (!lod || Math.abs(z) > 0.5) {
      for (const dx of [-0.38, 0.38]) {
        addBox(p, [0.035, 0.03, 0.035], [-0.36 + dx, 0.083, z], 0, C.brass);
      }
    }
  }
  // patched panel (linen repair patch nailed over the timber slat)
  addBox(p, [0.52, 0.028, 0.15], [0.42, 0.115, 0.54], lod ? 0 : 0.008, C.linenD);
  if (!lod) {
    for (const sx of [-0.2, 0.2]) {
      p.ico({ r: 0.023, detail: 0, at: [0.42 + sx, 0.132, 0.54], scale: [1, 0.6, 1], color: C.brass });
    }
  }
  // 2 cylindrical hinge barrels at the high edge
  for (const sx of [-0.5, 0.5]) {
    const prof = lod
      ? [[0, -0.32], [0.12, -0.32], [0.12, 0.32], [0, 0.32]]
      : [[0, -0.34], [0.115, -0.34], [0.13, -0.29], [0.13, -0.12], [0.115, -0.08], [0.115, 0.08], [0.13, 0.12], [0.13, 0.29], [0.115, 0.34], [0, 0.34]];
    p.lathe({
      profile: prof, seg: lod ? 8 : 12, phase: 15, rot: [0, 0, 90], at: [sx, 0.0, 1.43],
      color: lod ? C.brass : ({ band }) => (band <= 1 || band >= 7 ? C.brassD : C.tealD),
    });
  }
  // bolt plates flanking the hinge barrels
  for (const sx of [-1, 1]) {
    addBox(p, [0.25, 0.34, 0.27], [sx * 0.85, -0.005, 1.34], 0.02, C.brassD);
    for (const dy of [-0.09, 0.09]) {
      for (const dz of [-0.07, 0.07]) {
        if (lod && dy < 0) continue;
        p.ico({ r: 0.03, detail: 0, at: [sx * 0.85, 0.165, 1.34 + dz], scale: [1, 0.7, 1], color: C.iron });
      }
    }
  }
  // side hinge gusset straps
  for (const sx of [-1, 1]) {
    addBox(p, [0.16, 0.09, 0.44], [sx * 0.80, 0.075, 1.05], lod ? 0 : 0.012, C.brassD, [0, 0, 0]);
  }
  if (lod) {
    for (const i of [0, 2, 4]) {
      for (const sx of [-1, 1]) {
        p.ico({ r: 0.03, detail: 0, at: [sx * 0.86, 0.128, slatZ[i]], scale: [1, 0.9, 1], color: C.brass });
      }
    }
    addBox(p, [0.52, 0.028, 0.15], [0.42, 0.115, 0.54], 0.008, C.linenD);
  }
  // rotate into deployed slope and ground
  warpPart(p, { rot: [-ang, 0, 0], pivot: [0, 0, 0], ground: true, centerX: true, centerZ: true });
  return { part: p, solid: true };
}

// ===========================================================================
// 2. plane_seat — 0.9 x 1.1 x 0.9 — chunky bucket seat
// ===========================================================================
function buildPlaneSeat(lod) {
  const p = new Part('plane_seat');
  // floor bolt plates + short mounting frame legs
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBox(p, [0.19, 0.05, 0.19], [sx * 0.31, 0.025, sz * 0.27], lod ? 0 : 0.012, C.brass);
      if (!lod) {
        p.ico({ r: 0.028, detail: 0, at: [sx * 0.36, 0.055, sz * 0.27], scale: [1, 0.5, 1], color: C.iron });
      }
      addBox(p, [0.10, 0.31, 0.10], [sx * 0.31, 0.20, sz * 0.27], 0.014, C.timberD);
    }
  }
  // frame stretchers
  for (const sz of [-1, 1]) {
    addBox(p, [0.70, 0.065, 0.065], [0, 0.17, sz * 0.27], lod ? 0 : 0.012, C.timberD);
  }
  if (!lod) {
    for (const sx of [-1, 1]) {
      addBox(p, [0.055, 0.055, 0.54], [sx * 0.31, 0.12, 0], 0, C.timber);
    }
  }
  // seat pan shell
  addBox(p, [0.80, 0.12, 0.72], [0, 0.40, -0.03], lod ? 0.012 : 0.026, C.teal);
  // side bolsters / shell wings
  for (const sx of [-1, 1]) {
    addBox(p, [0.095, 0.17, 0.66], [sx * 0.40, 0.47, -0.03], lod ? 0 : 0.018, C.brassD);
    addBox(p, [0.085, 0.32, 0.30], [sx * 0.385, 0.57, 0.20], lod ? 0 : 0.015, C.tealD);
    if (!lod) {
      for (const z of [-0.31, 0.25]) {
        p.ico({ r: 0.026, detail: 0, at: [sx * 0.455, 0.47, z], scale: [0.7, 1, 1], color: C.brass });
      }
    }
  }
  // backrest shell (slightly reclined) + ribbed back
  addBox(p, [0.78, 0.66, 0.15], [0, 0.72, 0.30], lod ? 0.015 : 0.03, C.teal, [10, 0, 0]);
  for (const x of [-0.22, 0, 0.22]) {
    addBox(p, [0.075, 0.52, 0.055], [x, 0.72, 0.385], lod ? 0 : 0.01, x === 0 ? C.brassD : C.tealD, [10, 0, 0]);
  }
  for (const y of [0.55, 0.89]) {
    addBox(p, [0.62, 0.055, 0.05], [0, y, 0.34 + (y - 0.72) * 0.17], lod ? 0 : 0.008, C.brassD, [10, 0, 0]);
  }
  // rivets on backrest front edges
  if (!lod) {
    for (const sx of [-1, 1]) {
      for (const y of [0.55, 0.72, 0.89]) {
        p.ico({ r: 0.028, detail: 0, at: [sx * 0.34, y, 0.225 + (y - 0.72) * 0.17], scale: [1, 1, 0.5], color: C.brass });
      }
    }
  }
  // thick linen cushion + front roll + stitched patch
  addBox(p, [0.64, 0.15, 0.58], [0, 0.515, -0.05], lod ? 0.018 : 0.04, C.linen);
  addBox(p, [0.62, 0.11, 0.14], [0, 0.495, -0.335], lod ? 0 : 0.03, C.linenD);
  addBox(p, [0.26, 0.03, 0.22], [0.08, 0.595, -0.05], 0, C.linenD);           // top patch
  if (!lod) {
    addBox(p, [0.16, 0.03, 0.18], [-0.19, 0.585, -0.17], 0, C.tealL);          // side repair patch
    for (const [x, z] of [[-0.09, 0.05], [0.25, 0.05], [0.08, -0.14], [0.08, 0.04]]) {
      p.ico({ r: 0.022, detail: 0, at: [x, 0.612, z], scale: [1, 0.5, 1], color: C.brass });
    }
  }
  // head pad (patched)
  addBox(p, [0.34, 0.22, 0.13], [0, 0.99, 0.345], lod ? 0.02 : 0.036, C.linen, [10, 0, 0]);
  addBox(p, [0.16, 0.12, 0.028], [0.05, 0.99, 0.278], 0, C.linenD, [10, 0, 0]);
  // 2 harness straps draped over the backrest + brass buckles
  for (const sx of [-1, 1]) {
    const x = sx * 0.215;
    if (!lod) {
      p.tube({
        points: [[x, 0.62, 0.20], [x, 0.86, 0.205], [x, 1.03, 0.27], [x, 1.085, 0.365], [x, 0.95, 0.445], [x, 0.60, 0.45]],
        radii: [0.038, 0.038, 0.038, 0.04, 0.038, 0.035], seg: 4, phase: 45, color: C.leather,
      });
      addBox(p, [0.115, 0.11, 0.06], [x, 0.80, 0.18], 0.014, C.brass, [10, 0, 0]);
      addBox(p, [0.05, 0.06, 0.03], [x, 0.80, 0.145], 0, C.brassD, [10, 0, 0]);
      addBox(p, [0.07, 0.05, 0.025], [x, 0.695, 0.163], 0, C.brassD, [10, 0, 0]);
    } else {
      p.tube({
        points: [[x, 0.66, 0.20], [x, 1.06, 0.36], [x, 0.62, 0.45]],
        radii: [0.038, 0.038, 0.036], seg: 4, phase: 45, color: C.leather,
      });
      addBox(p, [0.115, 0.11, 0.06], [x, 0.80, 0.18], 0.014, C.brass, [10, 0, 0]);
      addBox(p, [0.05, 0.06, 0.03], [x, 0.80, 0.145], 0, C.brassD, [10, 0, 0]);
      p.ico({ r: 0.026, detail: 0, at: [x * 1.6, 0.50, -0.30], scale: [0.8, 1, 1], color: C.brass });
    }
  }
  warpPart(p, { ground: true, centerX: true, centerZ: true });
  return { part: p, solid: true };
}

// ===========================================================================
// 3. plane_prop_engine — 1.9 x 1.9 x 0.9 — radial 3-blade engine on timber cradle
// ===========================================================================
function buildPlanePropEngine(lod) {
  const p = new Part('plane_prop_engine');
  const hy = 0.96;
  const hz = -0.30; // prop plane
  const r = rng(303);

  // ---- low timber cradle ----
  for (const sx of [-1, 1]) {
    addBox(p, [0.15, 0.12, 0.78], [sx * 0.44, 0.06, 0.04], lod ? 0.012 : 0.02, C.timberD);
  }
  for (const z of [-0.06, 0.20]) {
    addBox(p, [0.88, 0.10, 0.13], [0, 0.38, z], lod ? 0.01 : 0.016, C.timber);
    for (const sx of [-1, 1]) {
      // splayed trestle legs
      p.tube({
        points: [[sx * 0.54, 0.035, z], [sx * 0.42, 0.22, z], [sx * 0.38, 0.39, z]],
        radii: [0.058, 0.055, 0.052], seg: lod ? 4 : 6, phase: 45, color: C.timberD,
      });
      // saddle blocks cradling the cowl
      addBox(p, [0.15, 0.16, 0.15], [sx * 0.22, 0.45, z], lod ? 0 : 0.018, C.timberL);
      if (!lod) {
        addBox(p, [0.065, 0.36, 0.065], [sx * 0.5, 0.25, z], 0, C.timber, [0, 0, sx * 28]);
        p.ico({ r: 0.03, detail: 0, at: [sx * 0.40, 0.38, z - 0.075], scale: [1, 1, 0.6], color: C.brass });
      }
    }
  }
  // cross tie between skids
  addBox(p, [0.84, 0.07, 0.10], [0, 0.07, -0.26], lod ? 0 : 0.01, C.timberD);

  // ---- engine body ----
  // cooling cowl (drum behind prop)
  const cowlProf = lod
    ? [[0, 0], [0.42, 0], [0.55, 0.05], [0.55, 0.25], [0.42, 0.30], [0, 0.30]]
    : [[0, 0], [0.40, 0], [0.50, 0.015], [0.55, 0.055], [0.55, 0.235], [0.52, 0.275], [0.42, 0.30], [0, 0.30]];
  p.lathe({
    profile: cowlProf, seg: lod ? 8 : 14, phase: 12, rot: [-90, 0, 0], at: [0, hy, 0.15],
    color: ({ band }) => {
      if (band <= 1) return C.brassD;
      if (band >= (lod ? 3 : 5)) return C.tealD;
      return band % 2 ? C.teal : C.tealD;
    },
  });
  // cowl rivets on front face
  if (!lod) {
    for (let k = 0; k < 12; k += 1) {
      const a = (k * 30 + 15) * DEG;
      p.ico({ r: 0.03, detail: 0, at: [Math.cos(a) * 0.46, hy + Math.sin(a) * 0.46, -0.152], scale: [1, 1, 0.7], color: C.brass });
    }
  }
  // crankcase drum + prop shaft
  p.lathe({
    profile: lod
      ? [[0, 0], [0.2, 0], [0.25, 0.06], [0.25, 0.5], [0, 0.56]]
      : [[0, 0], [0.2, 0], [0.26, 0.05], [0.26, 0.48], [0.22, 0.54], [0.14, 0.57], [0, 0.58]],
    seg: lod ? 8 : 10, phase: 0, rot: [-90, 0, 0], at: [0, hy, 0.36],
    color: ({ band }) => (band >= (lod ? 2 : 4) ? C.tealD : C.teal),
  });
  // brass prop hub plate + nose cone
  p.lathe({
    profile: lod
      ? [[0, 0], [0.17, 0], [0.17, 0.06], [0, 0.06]]
      : [[0, 0], [0.16, 0], [0.18, 0.02], [0.18, 0.055], [0.16, 0.08], [0, 0.08]],
    seg: lod ? 8 : 12, phase: 15, rot: [-90, 0, 0], at: [0, hy, hz + 0.10],
    color: ({ band }) => (band === 0 ? C.brassD : C.brass),
  });
  p.lathe({
    profile: lod
      ? [[0, 0], [0.155, 0], [0.10, 0.07], [0, 0.14]]
      : [[0, 0], [0.15, 0], [0.165, 0.018], [0.15, 0.05], [0.11, 0.095], [0.065, 0.135], [0, 0.16]],
    seg: lod ? 8 : 12, phase: 15, rot: [-90, 0, 0], at: [0, hy, hz - 0.03],
    color: ({ band }) => (band <= 1 ? C.brassD : C.brassL),
  });
  // 3 radial cylinders with fins + rocker covers (offset 60° from blades)
  for (const deg of [30, 150, 270]) {
    const a = deg * DEG;
    const ca = Math.cos(a), sa = Math.sin(a);
    p.tube({
      points: [[ca * 0.18, hy + sa * 0.18, -0.205], [ca * 0.34, hy + sa * 0.34, -0.205], [ca * 0.50, hy + sa * 0.50, -0.205]],
      radii: [0.075, 0.085, 0.08], seg: lod ? 5 : 8, phase: 45, color: C.tealD,
    });
    if (!lod) {
      for (const rr of [0.28, 0.37]) {
        addBox(p, [0.24, 0.035, 0.18], [ca * rr, hy + sa * rr, -0.205], 0, C.tealL, [0, 0, deg - 90]);
      }
    }
    addBox(p, [0.13, 0.11, 0.16], [ca * 0.51, hy + sa * 0.51, -0.205], lod ? 0 : 0.016, C.brass, [0, 0, deg - 90]);
  }

  // ---- 3 broad laminated wooden propeller blades ----
  const bladePoly = lod
    ? [[-0.085, 0.08], [0.10, 0.08], [0.14, 0.42], [0.13, 0.72], [0.085, 0.88], [0.03, 0.96], [-0.04, 0.96], [-0.10, 0.86], [-0.135, 0.62], [-0.135, 0.32], [-0.08, 0.09]]
    : [[-0.085, 0.08], [0.10, 0.08], [0.145, 0.28], [0.155, 0.50], [0.135, 0.72], [0.09, 0.88], [0.035, 0.96], [-0.035, 0.97], [-0.085, 0.88], [-0.12, 0.72], [-0.14, 0.50], [-0.14, 0.28], [-0.08, 0.09]];
  const bladePolyS = bladePoly.map(([x, y]) => [x, y * 1.05]);
  for (const deg of [90, 210, 330]) {
    const b = new Part('blade');
    b.extrude({
      poly: bladePolyS, depth: lod ? 0.08 : 0.09, bevel: lod ? 0.016 : 0.026,
      color: ({ c }) => (c[0] > 0.035 ? C.timberL : c[0] > -0.04 ? C.timber : C.timberD),
    });
    // brass leading-edge cap
    if (!lod) {
      addBox(b, [0.04, 0.69, 0.10], [0.142, 0.50, 0], 0.01, C.brass, [0, 0, 2]);
    }
    // orange tip band
    addBox(b, [0.235, 0.085, lod ? 0.095 : 0.105], [-0.005, 0.92, 0], lod ? 0 : 0.008, C.orange);
    warpPart(b, { rot: [0, 0, deg - 90], pivot: [0, 0, 0], ground: false });
    translatePart(b, [0, hy, hz]);
    mergePart(p, b);
  }
  void r;
  warpPart(p, { ground: true, centerX: true, centerZ: true });
  return { part: p, solid: true };
}

// ===========================================================================
// 4. plane_wing_brace — 1.6 x 2.8 x 1.2 — angled wing brace strut on plinth
// ===========================================================================
function buildPlaneWingBrace(lod) {
  const p = new Part('plane_wing_brace');
  // wide stone plinth + timber bearing block (one end rests here)
  addBox(p, [0.52, 0.12, 1.14], [-0.55, 0.06, 0], lod ? 0.012 : 0.026, C.stone);
  addBox(p, [0.44, 0.20, 0.48], [-0.55, 0.21, 0], lod ? 0.01 : 0.022, C.timber, [0, 3, 0]);
  if (!lod) {
    addBox(p, [0.20, 0.10, 0.34], [-0.30, 0.055, 0.24], 0.012, C.stoneD, [0, 14, 0]); // chipped wedge
    addBox(p, [0.15, 0.09, 0.22], [-0.76, 0.05, -0.32], 0.01, C.stoneD, [0, -10, 0]);
  }
  // brass base plate + bottom fork ears + pin bolt
  addBox(p, [0.36, 0.06, 0.36], [-0.54, 0.325, 0], lod ? 0 : 0.014, C.brassD);
  for (const sz of [-1, 1]) {
    addBox(p, [0.20, 0.28, 0.065], [-0.50, 0.45, sz * 0.105], 0.014, C.brass);
  }
  p.lathe({
    profile: lod ? [[0, 0], [0.045, 0], [0.045, 0.30], [0, 0.30]] : [[0, 0], [0.042, 0], [0.05, 0.02], [0.05, 0.28], [0.042, 0.30], [0, 0.30]],
    seg: lod ? 6 : 10, phase: 22.5, rot: [90, 0, 0], at: [-0.50, 0.43, -0.15],
    color: C.iron,
  });

  // strut axis A -> B
  const A = [-0.54, 0.24, 0];
  const B = [0.74, 2.64, 0];
  const dir = [B[0] - A[0], B[1] - A[1], 0];
  const L = Math.hypot(dir[0], dir[1]);
  const u = [dir[0] / L, dir[1] / L, 0];
  const P = (t, off = 0) => [A[0] + u[0] * L * t, A[1] + u[1] * L * t, off];
  // main teal tube
  p.tube({ points: [P(0.0), P(1.0)], radii: [0.105, 0.085], seg: lod ? 6 : 10, phase: 45, color: C.teal });
  // brass ribs/collars along the strut
  const collarT = lod ? [0.06, 0.22, 0.36, 0.63, 0.76, 0.91] : [0.06, 0.19, 0.32, 0.44, 0.63, 0.76, 0.91];
  for (const t of collarT) {
    if (t > 0.42 && t < 0.58) continue; // linen wrap zone
    const a = P(t - 0.012);
    const b = P(t + 0.012);
    p.tube({
      points: [a, b], radii: [0.124 - t * 0.024, 0.124 - t * 0.024], seg: lod ? 6 : 10, phase: 45, color: C.brass,
    });
  }
  // linen wrap band mid-span + rope ties
  p.tube({ points: [P(0.44), P(0.50), P(0.56)], radii: [0.122, 0.124, 0.12], seg: lod ? 6 : 10, phase: 45, color: C.linen });
  for (const t of [0.455, 0.545]) {
    p.tube({ points: [P(t - 0.006), P(t + 0.006)], radii: [0.132, 0.132], seg: lod ? 6 : 10, phase: 45, color: C.linenD });
  }
  // orange inspection band near the top
  p.tube({ points: [P(0.735), P(0.775)], radii: [0.114, 0.112], seg: lod ? 6 : 10, phase: 45, color: C.orange });

  // top fork fitting + brass plates + pin
  addBox(p, [0.24, 0.18, 0.26], [0.70, 2.62, 0], lod ? 0 : 0.016, C.brass, [0, 0, -28]);
  for (const sz of [-1, 1]) {
    addBox(p, [0.25, 0.27, 0.06], [0.74, 2.68, sz * 0.12], 0.014, C.brassL);
    if (!lod) {
      p.ico({ r: 0.03, detail: 0, at: [0.64, 2.61, sz * 0.155], scale: [1, 1, 0.6], color: C.brassD });
      p.ico({ r: 0.03, detail: 0, at: [0.84, 2.75, sz * 0.155], scale: [1, 1, 0.6], color: C.brassD });
    }
  }
  p.lathe({
    profile: lod ? [[0, 0], [0.042, 0], [0.042, 0.32], [0, 0.32]] : [[0, 0], [0.038, 0], [0.048, 0.02], [0.048, 0.30], [0.038, 0.32], [0, 0.32]],
    seg: lod ? 6 : 10, phase: 22.5, rot: [90, 0, 0], at: [0.74, 2.73, -0.16],
    color: C.iron,
  });
  // orange inspection plate on the top fork
  addBox(p, [0.11, 0.11, 0.025], [0.74, 2.73, 0.172], 0, C.orange, [0, 0, 45]);
  // a few rivets along the plinth block
  if (!lod) {
    for (const sx of [-1, 1]) {
      for (const z of [-0.14, 0.14]) {
        p.ico({ r: 0.025, detail: 0, at: [-0.55 + sx * 0.17, 0.315, z], scale: [1, 0.8, 1], color: C.iron });
      }
    }
  }
  warpPart(p, { ground: true, centerX: true, centerZ: true });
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
    name: 'plane_ramp',
    parts: buildPlaneRamp,
    place: 'floor',
    solid: true,
    meta: {
      wave: 2, lane: 'W2-I', theme: 'airfield', tags: ['plane_kit', 'airfield'],
      aether_use: 'Dwarf-built deployed cargo ramp with ribbed slats, linen grip strips and brass hinge barrels.',
    },
  },
  {
    name: 'plane_seat',
    parts: buildPlaneSeat,
    place: 'floor',
    solid: true,
    meta: {
      wave: 2, lane: 'W2-I', theme: 'airfield', tags: ['plane_kit', 'airfield'],
      aether_use: 'Chunky riveted brass and teal-gray bucket seat with linen cushions and harness straps.',
    },
  },
  {
    name: 'plane_prop_engine',
    parts: buildPlanePropEngine,
    place: 'floor',
    solid: true,
    meta: {
      wave: 2, lane: 'W2-I', theme: 'airfield', tags: ['plane_kit', 'airfield'],
      aether_use: 'Dwarf-built radial three-blade propeller engine standing on a low timber cradle.',
    },
  },
  {
    name: 'plane_wing_brace',
    parts: buildPlaneWingBrace,
    place: 'floor',
    solid: true,
    meta: {
      wave: 2, lane: 'W2-I', theme: 'airfield', tags: ['plane_kit', 'airfield'],
      aether_use: 'Long ribbed brass and teal wing brace strut resting on a timber block and stone plinth.',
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
