// build_wave2_airfield_b.mjs — deterministic generator for Wave 2 Lane W2-H (dwarf airfield structures).
// Outputs 4 assets into aether/assets/models/generated/airfield_b/ (LOD0, authored LOD1, sidecar JSON).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds, rng, DEG, shade } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');
const REPO = path.resolve(PIPE, '../../..');
const FOLDER = 'airfield_b';
const RAW = path.join(REPO, '_work/generated_assets', FOLDER, 'raw');
const OUT = path.join(REPO, 'aether/assets/models/generated', FOLDER);

// Family palette (sRGB), all colours within world-prop saturation limit (<= 0.63).
const C = {
  timber: '#6B4A32',
  timberDark: '#553A27',
  timberLight: '#86603F',
  teal: '#395463',
  tealDark: '#2C424E',
  tealLight: '#48687A',
  brass: '#B68B46',
  brassLight: '#C9A15E',
  brassDark: '#9A753B',
  linen: '#D9C9A8',
  linenDark: '#BCA987',
  stone: '#8A8172',
  stoneDark: '#6E675C',
  orange: '#E68A58',
  orangeDark: '#B86E46',
  amber: '#F2C06A',
  amberLight: '#F5D08C',
  rope: '#A3936F',
  dark: '#353A40',
  iron: '#4E5A60',
};

const ringRect = (dr, dy) => [[-dr, -dy], [dr, -dy], [dr, dy], [-dr, dy]];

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

/** Ground (min_y = 0) and centre X/Z over all parts, shifting child pivots too. */
function finalize(parts, { ground = true, centerX = true, centerZ = true } = {}) {
  const b = bounds(parts);
  const dx = centerX ? -(b.min[0] + b.max[0]) / 2 : 0;
  const dz = centerZ ? -(b.min[2] + b.max[2]) / 2 : 0;
  const dy = ground ? -b.min[1] : 0;
  for (const part of parts) {
    if (dx || dy || dz) {
      for (const t of part.tris) t.v = t.v.map((v) => [v[0] + dx, v[1] + dy, v[2] + dz]);
      if (part !== parts[0]) part.pivot = [part.pivot[0] + dx, part.pivot[1] + dy, part.pivot[2] + dz];
    }
  }
  return bounds(parts);
}

function box(p, size, at, color, rot = [0, 0, 0], bevel = 0) {
  p.box({ size, at, rot, bevel, color });
}

function tube(p, points, radii, color, seg = 5, phase = 45) {
  p.tube({ points, radii, seg, phase, color });
}

/** Rectangular beam in the XY plane (constant Z): box with long axis along Y, rotated about Z. */
function beam2(p, a, b, thick, depth, color, bevel = 0, extend = 0.08) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) + extend;
  const theta = Math.atan2(-dx, dy) / DEG;
  p.box({
    size: [thick, len, depth],
    at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
    rot: [0, 0, theta], bevel, color,
  });
}

// ===========================================================================
// 1. airfield_hangar_frame — [6.0, 4.2, 3.2] — open gambrel portal frame skeleton
// ===========================================================================
function buildHangarFrame(lod) {
  const p = new Part('airfield_hangar_frame');
  const ribZ = [-1.32, -0.44, 0.44, 1.32];
  const eave = [2.55, 2.45];
  const knee = [1.15, 3.58];
  const ridge = [0.0, 4.13];

  // stone buttress feet at each rib
  for (const z of ribZ) {
    for (const s of [-1, 1]) {
      box(p, [0.54, 0.46, 0.52], [s * 2.72, 0.23, z], s > 0 ? C.stone : C.stoneDark, [0, 0, 0], lod ? 0 : 0.035);
      if (!lod) {
        // second smaller course stone + strap
        box(p, [0.42, 0.14, 0.42], [s * 2.70, 0.53, z], C.stoneDark, [0, 0, 0], 0);
      }
    }
  }

  // 4 portal ribs
  for (const z of ribZ) {
    for (const s of [-1, 1]) {
      // post
      box(p, [0.19, 2.12, 0.19], [s * 2.55, 1.42, z], C.timber, [0, 0, s * 1.5], lod ? 0.02 : 0.025);
      // iron strapping around the post base
      box(p, [0.24, 0.16, 0.24], [s * 2.55, 0.68, z], C.tealDark, [0, 0, 0], lod ? 0 : 0.012);
      // knee rafter + upper rafter (same boxes in LOD1 for silhouette)
      beam2(p, [s * eave[0], eave[1], z], [s * knee[0], knee[1], z], 0.17, 0.16, C.timber, lod ? 0.02 : 0.022, 0.14);
      beam2(p, [s * knee[0], knee[1], z], [s * ridge[0], ridge[1], z], 0.17, 0.15, C.timberLight, lod ? 0.02 : 0.022, 0.14);
      // brass joint collar at knee
      beam2(p, [s * knee[0], knee[1], z], [s * (knee[0] - 0.02), knee[1] + 0.03, z], 0.245, 0.215, C.brass, 0, 0.36);
      if (!lod) {
        // eave brass plate + knee bolts
        box(p, [0.26, 0.24, 0.22], [s * 2.53, 2.44, z], C.brassDark, [0, 0, s * 2, 0], 0);
        p.ico({ r: 0.036, detail: 0, at: [s * knee[0], knee[1], z - 0.125], scale: [1, 1, 0.5], color: C.brassLight });
        p.ico({ r: 0.036, detail: 0, at: [s * knee[0], knee[1], z + 0.125], scale: [1, 1, 0.5], color: C.brassLight });
      }
    }
    // ridge brass joint collar
    box(p, [0.40, 0.28, 0.22], [0, 4.11, z], C.brass, [0, 0, 0], lod ? 0 : 0.012);
    if (!lod) {
      p.ico({ r: 0.038, detail: 0, at: [0, 4.11, z - 0.13], scale: [1, 1, 0.5], color: C.brassLight });
    }
  }

  // 5 purlins along Z: ridge, 2 knee, 2 eave
  const purlins = [
    [0.0, 4.15, 0.17, 0.15, C.timberDark],
    [-1.15, 3.58, 0.15, 0.14, C.timber],
    [1.15, 3.58, 0.15, 0.14, C.timber],
    [-2.55, 2.47, 0.15, 0.14, C.timberDark],
    [2.55, 2.47, 0.15, 0.14, C.timberDark],
  ];
  for (const [x, y, w, h, col] of purlins) {
    box(p, [w, h, 3.2], [x, y, 0], col, [0, 0, 0], lod ? 0 : 0.015);
  }
  // brass ridge finial stub + end plates (top reaches 4.2)
  if (!lod) {
    box(p, [0.22, 0.06, 0.26], [0, 4.20, 0], C.brass, [0, 0, 0], 0);
  }

  // diagonal rope bracing on the side bays
  const sideX = 2.655;
  const bays = lod ? [[-1.32, 0.44], [0.44, 1.32]] : [[-1.32, -0.44], [-0.44, 0.44], [0.44, 1.32]];
  for (const s of [-1, 1]) {
    for (const [z0, z1] of bays) {
      tube(p, [[s * sideX, 0.72, z0], [s * sideX, 2.20, z1]], 0.03, C.rope, 4);
      if (!lod) tube(p, [[s * sideX, 2.20, z0], [s * sideX, 0.72, z1]], 0.03, C.rope, 4);
    }
  }
  // end portal cross ropes (inside the open ends, upper corners) so the arch reads braced edge-on
  if (!lod) {
    for (const z of [-1.32, 1.32]) {
      tube(p, [[-2.5, 2.35, z], [0.0, 4.05, z + 0.02]], 0.028, C.rope, 4);
      tube(p, [[2.5, 2.35, z], [0.0, 4.05, z - 0.02]], 0.028, C.rope, 4);
    }
  }

  // guy stakes + ropes at every foot
  for (const z of ribZ) {
    for (const s of [-1, 1]) {
      const sz = z + (z >= 0 ? 0.13 : -0.13);
      tube(p, [[s * 2.94, 0.0, sz], [s * 2.86, 0.34, sz]], [0.042, 0.032], C.iron, 4);
      tube(p, [[s * 2.62, 0.96, sz], [s * 2.86, 0.31, sz]], 0.022, C.rope, 4);

    }
  }

  const parts = [p];
  const b = finalize(parts);
  return { parts, box: b };
}

// ===========================================================================
// 2. airfield_tool_cart — [1.8, 1.4, 1.0] — two-wheel tool cart with shelves
// ===========================================================================
function buildToolCart(lod) {
  const p = new Part('airfield_tool_cart');
  const yLow = 0.55;
  const yHigh = 0.90;
  const wheelX = 0.26;
  const wheelY = 0.30;
  const wheelZ = 0.42;

  // shelves (upper + lower) and apron
  box(p, [1.42, 0.065, 0.64], [0.04, yLow, 0], C.timber, [0, 0, 0], lod ? 0 : 0.016);
  box(p, [1.42, 0.065, 0.64], [0.04, yHigh, 0], C.timberLight, [0, 0, 0], lod ? 0 : 0.016);
  // shelf lip rails (front & back)
  box(p, [1.44, 0.07, 0.04], [0.04, yLow - 0.05, -0.32], C.timberDark, [0, 0, 0], lod ? 0 : 0.012);
  box(p, [1.44, 0.07, 0.04], [0.04, yLow - 0.05, 0.32], C.timberDark, [0, 0, 0], lod ? 0 : 0.012);
  // orange painted stripe on the front apron
  box(p, [0.78, 0.075, 0.025], [-0.12, yLow - 0.05, -0.35], C.orange, [0, 0, 0], lod ? 0 : 0.008);

  // corner legs + brass corner brackets
  for (const x of [-0.63, 0.71]) {
    for (const z of [-0.28, 0.28]) {
      box(p, [0.08, 0.48, 0.08], [x, 0.68, z], C.timberDark, [0, 0, 0], lod ? 0 : 0.014);
      box(p, [0.11, 0.07, 0.11], [x, yHigh + 0.055, z], C.brass, [0, 0, 0], 0);
    }
  }
  // diagonal braces under the lower shelf
  beam2(p, [-0.60, 0.45, 0], [0.3, yLow - 0.05, 0], 0.06, 0.07, C.timberDark, 0, 0.06);
  beam2(p, [0.68, 0.45, 0], [-0.2, yLow - 0.05, 0], 0.06, 0.07, C.timberDark, 0, 0.06);

  // wheels: chunky spoked wheels with brass hubs
  const segRing = lod ? 8 : 10;
  for (const s of [-1, 1]) {
    const wz = s * wheelZ;
    p.ring({
      R: 0.245, section: ringRect(0.045, 0.055), seg: segRing, rot: [90, 0, 0],
      at: [wheelX, wheelY, wz], color: ({ side }) => (side === 1 || side === 3 ? C.teal : C.timberDark),
    });
    const spokes = lod ? 4 : 6;
    for (let k = 0; k < spokes; k += 1) {
      const a = (k * (360 / spokes) + 15) * DEG;
      box(p, [0.042, 0.40, 0.042], [wheelX - 0.20 * Math.sin(a), wheelY + 0.20 * Math.cos(a), wz], k % 2 ? C.timber : C.timberLight, [0, 0, k * (360 / spokes) + 15], 0);
    }
    // hub + outer brass cap
    p.lathe({
      profile: lod
        ? [[0, -0.075], [0.09, -0.075], [0.10, 0], [0.09, 0.075], [0, 0.075]]
        : [[0, -0.08], [0.085, -0.08], [0.10, -0.045], [0.10, 0.045], [0.085, 0.08], [0, 0.08]],
      seg: lod ? 6 : 8, rot: [90, 0, 0], at: [wheelX, wheelY, wz], color: C.brass,
    });
    p.lathe({
      profile: [[0, 0], [0.055, 0], [0.055, 0.02], [0.035, 0.035], [0, 0.035]],
      seg: lod ? 5 : 6, rot: [-90, 0, 0], at: [wheelX, wheelY, wz + s * 0.08], color: C.brassLight,
    });
  }
  // axle + hanger brackets
  tube(p, [[wheelX, wheelY, -wheelZ - 0.03], [wheelX, wheelY, wheelZ + 0.03]], 0.05, C.tealDark, lod ? 5 : 6);
  for (const z of [-0.30, 0.30]) {
    box(p, [0.12, 0.26, 0.07], [wheelX, 0.42, z], C.tealDark, [0, 0, 0], lod ? 0 : 0.012);
  }

  // push handle tubes + crossbar grip with rope wrap
  for (const s of [-1, 1]) {
    tube(p, [[-0.60, 0.62, s * 0.26], [-0.82, 0.94, s * 0.28], [-0.90, 1.29, s * 0.30]], 0.042, C.timber, lod ? 4 : 6);
  }
  tube(p, [[-0.90, 1.295, -0.35], [-0.90, 1.295, 0.35]], 0.046, C.timberDark, lod ? 4 : 6);
  if (!lod) {
    tube(p, [[-0.90, 1.295, -0.13], [-0.90, 1.295, 0.13]], 0.056, C.rope, 6);
    p.ico({ r: 0.05, detail: 0, at: [-0.90, 1.30, 0.34], color: C.brass });
    p.ico({ r: 0.05, detail: 0, at: [-0.90, 1.30, -0.34], color: C.brass });
  }

  // ---- shelf cargo: upper shelf (toolbox, wrench, rag) ----
  const ty = yHigh + 0.035;
  // small toolbox
  box(p, [0.38, 0.20, 0.24], [0.42, ty + 0.10, 0.02], C.teal, [0, 0, 0], lod ? 0 : 0.02);
  box(p, [0.40, 0.05, 0.26], [0.42, ty + 0.225, 0.02], C.tealDark, [0, 0, 0], lod ? 0 : 0.012);
  if (!lod) {
    box(p, [0.07, 0.07, 0.04], [0.42, ty + 0.205, -0.115], C.brass, [0, 0, 0], 0.008);
    tube(p, [[0.34, ty + 0.25, 0.02], [0.42, ty + 0.31, 0.02], [0.50, ty + 0.25, 0.02]], 0.024, C.brassDark, 5);
  }
  // wrench lying on upper shelf (front left)
  box(p, [0.42, 0.045, 0.06], [-0.10, ty + 0.03, -0.16], C.tealLight, [0, 18, 0], lod ? 0 : 0.008);
  box(p, [0.14, 0.06, 0.13], [-0.35, ty + 0.035, -0.24], C.tealLight, [0, 18, 0], lod ? 0 : 0.008);
  if (!lod) {
    box(p, [0.08, 0.05, 0.05], [-0.345, ty + 0.035, -0.25], C.tealDark, [0, 18, 0], 0);
  }
  // rag draped over the front shelf lip
  box(p, [0.30, 0.035, 0.20], [0.02, yHigh + 0.04, 0.22], C.linen, [0, -8, 2], lod ? 0 : 0.012);
  box(p, [0.26, 0.17, 0.035], [0.02, yHigh - 0.04, -0.335], C.linenDark, [5, -6, 4], lod ? 0 : 0.01);

  // ---- shelf cargo: lower shelf (hammer, oil can, rag) ----
  const ly = yLow + 0.035;
  // hammer lying diagonally
  tube(p, [[-0.30, ly + 0.035, -0.16], [0.06, ly + 0.035, 0.12]], 0.032, C.timberLight, lod ? 4 : 6);
  box(p, [0.085, 0.105, 0.20], [0.09, ly + 0.04, 0.15], C.iron, [0, 25, 0], lod ? 0 : 0.014);
  // oil can (teal body, brass spout + handle)
  if (!lod) {
    p.lathe({
      profile: [[0, 0], [0.085, 0], [0.095, 0.03], [0.095, 0.13], [0.06, 0.18], [0.035, 0.20], [0, 0.20]],
      seg: 8, at: [0.52, ly, 0.12], color: C.teal,
    });
    tube(p, [[0.50, ly + 0.17, 0.12], [0.44, ly + 0.28, 0.10]], [0.026, 0.012], C.brass, 5);
    p.ring({ R: 0.085, section: ringRect(0.018, 0.022), seg: 7, a0: -90, a1: 110, rot: [90, 0, 0], at: [0.60, ly + 0.11, 0.12], color: C.brassDark });
  } else {
    p.lathe({ profile: [[0, 0], [0.085, 0], [0.09, 0.10], [0.05, 0.18], [0, 0.18]], seg: 6, at: [0.52, ly, 0.12], color: C.teal });
    tube(p, [[0.50, ly + 0.15, 0.12], [0.44, ly + 0.26, 0.10]], 0.02, C.brass, 4);
  }
  // small linen rag on lower shelf
  box(p, [0.26, 0.04, 0.18], [-0.36, ly + 0.025, 0.13], C.linen, [0, 12, 0], lod ? 0 : 0.012);
  // orange paint mark stripe on the side of the upper shelf
  box(p, [0.30, 0.08, 0.02], [0.46, yHigh - 0.002, 0.33], C.orange, [0, 0, 0], 0);

  const parts = [p];
  const b = finalize(parts);
  return { parts, box: b };
}

// ===========================================================================
// 3. airfield_control_tower — [3.0, 6.5, 3.0] — timber control tower with lantern room
// ===========================================================================
function buildControlTower(lod) {
  const p = new Part('airfield_control_tower');

  // 4 stone pads
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      box(p, [0.54, 0.28, 0.54], [sx * 1.20, 0.14, sz * 1.20], sx * sz > 0 ? C.stone : C.stoneDark, [0, sx * sz * 4, 0], lod ? 0 : 0.035);
    }
  }
  // 4 splayed timber legs (foot at +/-1.16, head at +/-0.82 at platform)
  const foot = [1.16, 0.26];
  const head = [0.84, 4.32];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      tube(p, [[sx * foot[0], foot[1], sz * foot[0]], [sx * head[0], head[1], sz * head[0]]], [0.125, 0.098], C.timber, lod ? 4 : 5);
      // iron shoe plate at foot
      box(p, [0.32, 0.10, 0.32], [sx * 1.15, 0.30, sz * 1.15], C.tealDark, [0, 0, 0], lod ? 0 : 0.015);
    }
  }
  // girts (3 levels) + diagonals per bay on the 4 faces
  const lerp = (y) => {
    const t = (y - foot[1]) / (head[1] - foot[1]);
    return foot[0] + (head[0] - foot[0]) * t;
  };
  const girtY = lod ? [1.55, 2.55, 3.05] : [1.45, 2.55, 3.55];
  for (const y of girtY) {
    const h = lerp(y);
    for (const s of [-1, 1]) {
      tube(p, [[-h, y, s * h], [h, y, s * h]], 0.072, C.timberDark, lod ? 4 : 5);
      tube(p, [[s * h, y, -h], [s * h, y, h]], 0.072, C.timberDark, lod ? 4 : 5);
    }
  }
  // diagonal braces in the lowest bay + upper bay cross
  const braceLevels = lod ? [[0.35, 1.50], [2.62, 3.52]] : [[0.35, 1.40], [1.50, 2.50], [2.62, 3.52]];
  for (const [y0, y1] of braceLevels) {
    const h0 = lerp(y0);
    const h1 = lerp(y1);
    for (const s of [-1, 1]) {
      // front/back face: one diagonal; side faces: opposite diagonal
      tube(p, [[-h0, y0, s * h0], [h1, y1, s * h1]], 0.055, C.timber, 4);
      tube(p, [[s * h0, y0, -h0], [s * h0, y0, h0]], 0.055, C.timber, 4);
      if (!lod) {
        tube(p, [[h0, y0, s * h0], [-h1, y1, s * h1]], 0.05, C.timber, 4);
        tube(p, [[s * h0, y0, h0], [s * h0, y0, -h0]], 0.05, C.timber, 4);
      }
    }
  }
  // brass gusset plates at mid girts + bolts
  if (!lod) {
    for (const y of [1.45, 2.55, 3.55]) {
      const h = lerp(y);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        box(p, [0.18, 0.18, 0.06], [sx * h, y, sz * (h + 0.07)], C.brassDark, [0, 0, 0], 0);
        p.ico({ r: 0.03, detail: 0, at: [sx * h, y, sz * (h + 0.105)], scale: [1, 1, 0.6], color: C.brass });
      }
    }
  }

  // platform deck + under-beams + rim
  box(p, [2.40, 0.16, 2.36], [0, 4.40, 0], C.timber, [0, 0, 0], lod ? 0.02 : 0.03);
  if (!lod) {
    for (const s of [-1, 1]) {
      box(p, [2.44, 0.10, 0.12], [0, 4.29, s * 1.02], C.timberDark, [0, 0, 0], 0.015);
      box(p, [0.12, 0.10, 2.44], [s * 1.02, 4.29, 0], C.timberDark, [0, 0, 0], 0.015);
    }
    // deck plank seams
    for (let i = -1; i <= 1; i += 1) {
      box(p, [0.03, 0.012, 2.30], [i * 0.62, 4.486, 0], C.timberDark, [0, 0, 0], 0);
    }
  }
  // knee braces under the platform corners
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    tube(p, [[sx * 0.92, 4.30, sz * 0.92], [sx * 1.18, 3.72, sz * 1.18]], 0.055, C.timberDark, 4);
  }

  // platform railing: posts + top/mid rails
  const railH = 0.62;
  const railHalf = 1.14;
  for (const s of [-1, 1]) {
    for (const t of [-1, 0, 1]) {
      if (!lod || t !== -1) {
        for (const [x, z] of [[t * railHalf, s * railHalf], [s * railHalf, t * railHalf]]) {
          tube(p, [[x, 4.48, z], [x, 4.48 + railH, z]], 0.036, C.tealDark, 4);
        }
      }
    }
    tube(p, [[-railHalf, 4.48 + railH, s * railHalf], [railHalf, 4.48 + railH, s * railHalf]], 0.042, C.timberLight, lod ? 4 : 5);
    tube(p, [[s * railHalf, 4.48 + railH, -railHalf], [s * railHalf, 4.48 + railH, railHalf]], 0.042, C.timberLight, lod ? 4 : 5);
    if (!lod) {
      tube(p, [[-railHalf, 4.48 + railH * 0.5, s * railHalf], [railHalf, 4.48 + railH * 0.5, s * railHalf]], 0.032, C.timber, 4);
      tube(p, [[s * railHalf, 4.48 + railH * 0.5, -railHalf], [s * railHalf, 4.48 + railH * 0.5, railHalf]], 0.032, C.timber, 4);
    }
  }
  // brass corner rail caps
  if (!lod) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      p.ico({ r: 0.05, detail: 0, at: [sx * railHalf, 4.48 + railH + 0.035, sz * railHalf], color: C.brass });
    }
  }

  // boxed lantern room: solid lower walls, open window frames (no glass)
  const roomY = 4.48;
  const wallH = 0.44;
  const roomHalf = 0.64;
  const postHalfX = 0.60;
  const postHalfZ = 0.56;
  const topY = 5.72;
  for (const s of [-1, 1]) {
    // lower solid timber panel walls
    box(p, [1.14, wallH, 0.10], [0, roomY + wallH / 2, s * roomHalf], C.timber, [0, 0, 0], lod ? 0 : 0.02);
    box(p, [0.10, wallH, 1.14], [s * roomHalf, roomY + wallH / 2, 0], C.timber, [0, 0, 0], lod ? 0 : 0.02);
    // upper wall band under roof
    box(p, [1.16, 0.14, 0.11], [0, topY - 0.07, s * roomHalf], C.timberLight, [0, 0, 0], lod ? 0 : 0.015);
    box(p, [0.11, 0.14, 1.16], [s * roomHalf, topY - 0.07, 0], C.timberLight, [0, 0, 0], lod ? 0 : 0.015);
    // sill beam
    box(p, [1.18, 0.08, 0.14], [0, roomY + wallH + 0.04, s * roomHalf], C.timberDark, [0, 0, 0], lod ? 0 : 0.012);
    box(p, [0.14, 0.08, 1.18], [s * roomHalf, roomY + wallH + 0.04, 0], C.timberDark, [0, 0, 0], lod ? 0 : 0.012);
    // open window mullions (two per side, no glass)
    for (const off of [-0.20, 0.20]) {
      box(p, [0.055, 0.66, 0.065], [off, roomY + wallH + 0.40, s * roomHalf], C.timberDark, [0, 0, 0], 0);
      box(p, [0.065, 0.66, 0.055], [s * roomHalf, roomY + wallH + 0.40, off], C.timberDark, [0, 0, 0], 0);
    }
  }
  // corner posts of the lantern room
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    box(p, [0.11, 1.24, 0.11], [sx * postHalfX, roomY + 0.62, sz * postHalfZ], C.timberDark, [0, 0, 0], lod ? 0 : 0.018);
  }
  // amber lamp box inset inside the room (visible through the open windows)
  const lampY = roomY + wallH + 0.36;
  box(p, [0.34, 0.46, 0.34], [0, lampY, 0], C.amber, [0, 0, 0], lod ? 0 : 0.025);
  box(p, [0.40, 0.06, 0.40], [0, lampY - 0.26, 0], C.brassDark, [0, 0, 0], 0);
  box(p, [0.40, 0.06, 0.40], [0, lampY + 0.26, 0], C.brass, [0, 0, 0], 0);
  if (!lod) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      box(p, [0.035, 0.46, 0.035], [sx * 0.19, lampY, sz * 0.19], C.brassDark, [0, 0, 0], 0);
    }
  }

  // hip roof (square pyramid, eave half-width ~0.92)
  p.lathe({
    profile: lod
      ? [[0, 0], [1.30, 0], [1.12, 0.12], [0.50, 0.38], [0.08, 0.48], [0, 0.50]]
      : [[0, 0], [1.30, 0], [1.34, 0.035], [1.18, 0.10], [0.86, 0.25], [0.50, 0.39], [0.22, 0.47], [0, 0.50]],
    seg: 4, phase: 45, at: [0, 5.74, 0],
    color: ({ band }) => (band <= 1 ? C.tealDark : band <= 3 ? C.teal : C.tealLight),
  });
  // eave brass corner caps
  if (!lod) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      box(p, [0.12, 0.10, 0.12], [sx * 0.90, 5.76, sz * 0.90], C.brass, [0, 0, 0], 0.012);
    }
  }
  // roof finial + antenna mast with orange pennant and mini windsock vane (top = 6.50)
  p.lathe({
    profile: [[0, 0], [0.075, 0], [0.06, 0.05], [0.035, 0.08], [0, 0.09]],
    seg: lod ? 5 : 6, at: [0, 6.20, 0], color: C.brass,
  });
  const mastX = 0.24;
  const mastZ = 0.10;
  tube(p, [[mastX, 6.22, mastZ], [mastX, 6.50, mastZ]], [0.032, 0.022], C.brass, lod ? 4 : 5);
  p.ico({ r: 0.04, detail: 0, at: [mastX, 6.50, mastZ], scale: [1, 0.8, 1], color: C.brassLight });
  // orange pennant (triangular flag, no letters)
  p.extrude({
    poly: [[0, 0.16], [0.42, 0.06], [0, -0.04]], depth: 0.028, bevel: 0,
    at: [mastX, 6.36, mastZ], color: C.orange,
  });
  // small windsock vane on the mast, pointing -X
  const vaneX = mastX - 0.025;
  const vaneY = 6.27;
  p.ring({ R: 0.058, section: ringRect(0.014, 0.016), seg: lod ? 6 : 8, rot: [0, 0, 90], at: [vaneX, vaneY, mastZ], color: C.brass });
  const vx = [vaneX, vaneX - 0.12, vaneX - 0.26];
  const vr = [0.055, 0.046, 0.036];
  const segV = lod ? 5 : 7;
  const vt = [];
  const vc = [];
  const vl = vx.map((x, k) => Array.from({ length: segV }, (_, i) => {
    const a = (i / segV) * Math.PI * 2;
    return [x, vaneY + Math.cos(a) * vr[k], mastZ + Math.sin(a) * vr[k]];
  }));
  for (let k = 0; k < 2; k += 1) {
    for (let i = 0; i < segV; i += 1) {
      const j = (i + 1) % segV;
      vt.push([vl[k][i], vl[k + 1][i], vl[k + 1][j]], [vl[k][i], vl[k + 1][j], vl[k][j]]);
      vc.push(k === 0 ? C.orange : C.linen, k === 0 ? C.orange : C.linen);
    }
  }
  for (let i = 1; i + 1 < segV; i += 1) {
    vt.push([vl[0][0], vl[0][i], vl[0][i + 1]]); vc.push(C.orangeDark);
    vt.push([vl[2][0], vl[2][i + 1], vl[2][i]]); vc.push(C.dark);
  }
  const vane = new Part('tmp_vane');
  vane.solid(vt, ({ i }) => vc[i], {}, 'vane');
  p.tris.push(...vane.tris);

  // ladder on the +Z side, ground to platform edge
  const lx = -0.15;
  const zBot = 1.42;
  const zTop = 1.10;
  for (const dx of [-0.20, 0.20]) {
    tube(p, [[lx + dx, 0.05, zBot], [lx + dx, 4.46, zTop]], 0.042, C.tealDark, lod ? 4 : 5);
  }
  const rungs = lod ? 6 : 11;
  for (let k = 0; k < rungs; k += 1) {
    const t = (k + 0.6) / rungs;
    const y = 0.05 + t * 4.4;
    const z = zBot + (zTop - zBot) * ((y - 0.05) / 4.41);
    tube(p, [[lx - 0.22, y, z], [lx + 0.22, y, z]], 0.03, C.timberLight, 4);
  }
  // ladder stand-off brackets at platform
  if (!lod) {
    for (const dx of [-0.20, 0.20]) {
      box(p, [0.05, 0.06, 0.34], [lx + dx, 4.42, 1.25], C.brassDark, [0, 0, 0], 0);
    }
  }

  const parts = [p];
  const b = finalize(parts);
  return { parts, box: b };
}

// ===========================================================================
// 4. airfield_repair_crane — [3.4, 4.5, 2.2] — timber/iron jib crane with winch + hook
// ===========================================================================
function buildRepairCrane(lod) {
  const p = new Part('airfield_repair_crane');
  // two cross sleeper skids running along Z (2.2 m deep)
  for (const x of [-0.95, 0.80]) {
    box(p, [0.26, 0.20, 2.20], [x, 0.10, 0], x < 0 ? C.timberDark : C.timber, [0, 0, 0], lod ? 0 : 0.025);
  }
  // transverse tie beams along X joining the skids (at z = 0)
  for (const z of [-0.62, 0.62]) {
    box(p, [2.02, 0.15, 0.20], [-0.075, 0.24, z], C.timberDark, [0, 0, 0], lod ? 0 : 0.02);
  }
  // stone footings under the A-frame feet
  for (const x of [-0.95, 0.80]) {
    for (const z of [-0.62, 0.62]) {
      box(p, [0.36, 0.20, 0.36], [x, 0.30, z], C.stone, [0, 0, 0], lod ? 0 : 0.028);
    }
  }
  // A-frame legs (two parallel trusses at z = +/-0.62) meeting at the head
  const apex = [-0.10, 2.32];
  const rearFoot = [-0.95, 0.42];
  const frontFoot = [0.80, 0.42];
  const frameZ = [-0.62, 0.62];
  for (const z of frameZ) {
    beam2(p, [rearFoot[0], rearFoot[1], z], [apex[0], apex[1], z], 0.17, 0.17, C.timber, lod ? 0.02 : 0.025, 0.16);
    beam2(p, [frontFoot[0], frontFoot[1], z], [apex[0], apex[1], z], 0.17, 0.17, C.timberLight, lod ? 0.02 : 0.025, 0.16);
    // mid tie beam between the two legs
    const mx = (rearFoot[0] + apex[0]) / 2;
    const my = (rearFoot[1] + apex[1]) / 2;
    if (!lod) {
      tube(p, [[-0.90, 1.30, z], [0.68, 1.30, z]], 0.06, C.timberDark, 4);
    }
    // foot iron shoe
    box(p, [0.34, 0.14, 0.24], [rearFoot[0], 0.44, z], C.tealDark, [0, 0, 0], lod ? 0 : 0.014);
    box(p, [0.34, 0.14, 0.24], [frontFoot[0], 0.44, z], C.tealDark, [0, 0, 0], lod ? 0 : 0.014);
    void mx; void my;
  }
  // head beam across Z at the apex + brass joint plates
  box(p, [0.30, 0.26, 1.56], [apex[0], apex[1], 0], C.timberDark, [0, 0, 0], lod ? 0.02 : 0.025);
  box(p, [0.38, 0.30, 0.12], [apex[0], apex[1], frameZ[0] - 0.09], C.brass, [0, 0, 0], lod ? 0 : 0.012);
  box(p, [0.38, 0.30, 0.12], [apex[0], apex[1], frameZ[1] + 0.09], C.brass, [0, 0, 0], lod ? 0 : 0.012);
  if (!lod) {
    for (const z of [frameZ[0] - 0.16, frameZ[1] + 0.16]) {
      for (const [dx, dy] of [[-0.1, 0.06], [0.1, -0.05]]) {
        p.ico({ r: 0.038, detail: 0, at: [apex[0] + dx, apex[1] + dy, z], scale: [1, 1, 0.6], color: C.brassLight });
      }
    }
  }

  // jib arm from the head up/forward to the tip
  const tip = [1.42, 4.08];
  beam2(p, [apex[0], apex[1] + 0.02, 0], [tip[0], tip[1], 0], 0.18, 0.18, C.timber, lod ? 0.02 : 0.028, 0.14);
  // brass strap bands along the jib + bolts
  beam2(p, [0.34, 2.72, 0], [0.38, 2.79, 0], 0.25, 0.24, C.brass, 0, 0.16);
  beam2(p, [0.85, 3.50, 0], [0.89, 3.57, 0], 0.25, 0.24, C.brassDark, 0, 0.16);
  if (!lod) {
    for (const [x, y] of [[0.36, 2.76], [0.87, 3.54]]) {
      p.ico({ r: 0.036, detail: 0, at: [x, y, -0.14], scale: [1, 1, 0.5], color: C.brassLight });
      p.ico({ r: 0.036, detail: 0, at: [x, y, 0.14], scale: [1, 1, 0.5], color: C.brassLight });
    }
  }
  // jib tip brace to the head beam (short stay) + rope/tie rod
  tube(p, [[apex[0] - 0.02, apex[1] + 0.16, 0.52], [1.10, 3.82, 0.10]], 0.032, C.iron, 4);
  tube(p, [[apex[0] - 0.02, apex[1] + 0.16, -0.52], [1.10, 3.82, -0.10]], 0.032, C.iron, 4);

  // pulley wheel at the jib tip (top reaches ~4.5)
  const pul = [tip[0], 4.27, 0];
  p.ring({
    R: 0.155, section: ringRect(0.036, 0.045), seg: lod ? 8 : 12, rot: [90, 0, 0],
    at: [pul[0], pul[1], pul[2]], color: C.brass,
  });
  p.lathe({
    profile: lod
      ? [[0, -0.08], [0.07, -0.08], [0.08, 0], [0.07, 0.08], [0, 0.08]]
      : [[0, -0.085], [0.065, -0.085], [0.08, -0.05], [0.08, 0.05], [0.065, 0.085], [0, 0.085]],
    seg: lod ? 6 : 8, rot: [90, 0, 0], at: [pul[0], pul[1], pul[2]], color: C.brassDark,
  });
  for (const s of [-1, 1]) {
    p.lathe({
      profile: [[0, 0], [0.05, 0], [0.05, 0.02], [0.03, 0.034], [0, 0.034]],
      seg: lod ? 5 : 6, rot: [s > 0 ? -90 : 90, 0, 0], at: [pul[0], pul[1], pul[2] + s * 0.085], color: C.brassLight,
    });
  }
  const spokes = lod ? 2 : 4;
  for (let k = 0; k < spokes; k += 1) {
    const a = (k * (180 / spokes) + 22) * DEG;
    box(p, [0.035, 0.27, 0.035], [pul[0] - 0.11 * Math.sin(a), pul[1] + 0.11 * Math.cos(a), pul[2]], C.brassLight, [0, 0, k * (180 / spokes) + 22], 0);
  }
  // brass jib tip cheek plates
  box(p, [0.20, 0.16, 0.24], [tip[0], 4.10, 0], C.brassDark, [0, 0, 0], lod ? 0 : 0.012);

  // counterweight stay arm to the rear + stone counterweight block
  const cwX = -1.52;
  beam2(p, [apex[0] - 0.05, apex[1] - 0.04, 0], [cwX + 0.02, 2.18, 0], 0.16, 0.16, C.timberDark, lod ? 0.02 : 0.025, 0.14);
  // counterweight block hanging under the stay end
  box(p, [0.50, 0.56, 0.50], [cwX, 1.64, 0], C.stoneDark, [0, 0, 0], lod ? 0.02 : 0.04);
  box(p, [0.54, 0.10, 0.54], [cwX, 1.86, 0], C.tealDark, [0, 0, 0], lod ? 0 : 0.016);
  box(p, [0.54, 0.10, 0.54], [cwX, 1.44, 0], C.brassDark, [0, 0, 0], lod ? 0 : 0.016);
  tube(p, [[cwX + 0.06, 1.90, 0], [cwX + 0.08, 2.16, 0]], 0.045, C.iron, lod ? 4 : 5);
  if (!lod) {
    p.ico({ r: 0.045, detail: 0, at: [cwX, 1.86, -0.28], scale: [1, 1, 0.5], color: C.brass });
    p.ico({ r: 0.045, detail: 0, at: [cwX, 1.86, 0.28], scale: [1, 1, 0.5], color: C.brass });
    // brass spec plate on the counterweight face (no letters, just a round embossed mark)
    box(p, [0.22, 0.16, 0.02], [cwX, 1.63, -0.258], C.brass, [0, 0, 0], 0);
    p.ico({ r: 0.035, detail: 0, at: [cwX, 1.63, -0.272], scale: [1, 1, 0.4], color: C.brassLight });
  }

  // hand winch: drum, side frames, crank + handle, rope coils
  const wx = -0.42;
  const wy = 0.74;
  box(p, [0.44, 0.10, 0.70], [wx, 0.36, 0], C.timberDark, [0, 0, 0], lod ? 0 : 0.02);
  for (const z of [-0.24, 0.24]) {
    box(p, [0.36, 0.52, 0.07], [wx, wy, z], C.timber, [0, 0, 0], lod ? 0 : 0.018);
  }
  p.lathe({
    profile: lod
      ? [[0, -0.22], [0.12, -0.22], [0.16, -0.16], [0.16, 0.16], [0.12, 0.22], [0, 0.22]]
      : [[0, -0.22], [0.12, -0.22], [0.13, -0.19], [0.16, -0.17], [0.16, 0.17], [0.13, 0.19], [0.12, 0.22], [0, 0.22]],
    seg: lod ? 7 : 10, rot: [90, 0, 0], at: [wx, wy, 0], color: C.timberLight,
  });
  // rope coils on the drum
  for (const z of [-0.09, 0.09]) {
    p.ring({ R: 0.168, section: ringRect(0.024, 0.036), seg: lod ? 8 : 12, rot: [90, 0, 0], at: [wx, wy, z], color: C.rope });
  }
  // crank: axle, arm, wooden handle
  tube(p, [[wx, wy, 0.22], [wx, wy, 0.44]], 0.045, C.iron, lod ? 4 : 6);
  beam2(p, [wx, wy, 0.44], [wx - 0.26, wy + 0.20, 0.44], 0.065, 0.05, C.tealDark, 0, 0.04);
  tube(p, [[wx - 0.26, wy + 0.20, 0.42], [wx - 0.26, wy + 0.20, 0.58]], 0.045, C.timber, lod ? 4 : 6);
  p.ico({ r: 0.06, detail: 0, at: [wx - 0.26, wy + 0.20, 0.58], scale: [1, 1, 0.8], color: C.brass });
  // brass spec plate on the nearer winch frame
  box(p, [0.22, 0.15, 0.025], [wx, wy + 0.02, -0.285], C.brass, [0, 0, 0], lod ? 0 : 0.006);
  if (!lod) {
    p.ico({ r: 0.03, detail: 0, at: [wx - 0.075, wy + 0.06, -0.30], scale: [1, 1, 0.5], color: C.brassLight });
    p.ico({ r: 0.03, detail: 0, at: [wx + 0.075, wy - 0.02, -0.30], scale: [1, 1, 0.5], color: C.brassLight });
  }

  // hoist rope from winch drum up to the head sheave and out along the jib to the tip pulley
  tube(p, [[wx + 0.1, wy + 0.12, 0.02], [apex[0], apex[1] - 0.10, 0.03], [tip[0] - 0.12, 4.02, 0.02]], 0.026, C.rope, 4);
  // chain + big hook hanging from the pulley
  const chainX = pul[0];
  const chainTop = pul[1] - 0.17;
  const links = lod ? 3 : 5;
  for (let k = 0; k < links; k += 1) {
    const y = chainTop - 0.09 - k * 0.13;
    p.ring({
      R: 0.062, section: ringRect(0.02, 0.026), seg: lod ? 6 : 7,
      rot: k % 2 === 0 ? [90, 0, 0] : [0, 0, 90], at: [chainX, y, 0], color: C.iron,
    });
  }
  tube(p, [[chainX, chainTop, 0], [chainX, chainTop - 0.09, 0]], 0.03, C.dark, 4);
  const hookTop = chainTop - 0.09 - (links - 1) * 0.13;
  // big J hook: curved thick iron tube with a brass swivel eye and pointed tip
  const hookPts = [
    [chainX, hookTop + 0.04, 0], [chainX, hookTop - 0.12, 0], [chainX + 0.08, hookTop - 0.24, 0],
    [chainX + 0.20, hookTop - 0.25, 0], [chainX + 0.26, hookTop - 0.14, 0], [chainX + 0.20, hookTop - 0.04, 0],
  ];
  tube(p, hookPts, [0.055, 0.058, 0.06, 0.058, 0.05, 0.028], C.iron, lod ? 5 : 6);
  p.ico({ r: 0.075, detail: 0, at: [chainX, hookTop - 0.02, 0], scale: [1, 1, 0.85], color: C.brassDark });

  const parts = [p];
  const b = finalize(parts);
  return { parts, box: b };
}

// ===========================================================================
// Asset table + build
// ===========================================================================
const ASSETS = [
  {
    name: 'airfield_hangar_frame',
    place: 'floor',
    solid: true,
    build: buildHangarFrame,
    meta: {
      wave: 2,
      lane: 'W2-H',
      theme: 'airfield',
      tags: ['airfield'],
      aether_use: 'Open six-metre timber-and-iron hangar portal frame skeleton with brass joints and guy stakes.',
    },
  },
  {
    name: 'airfield_tool_cart',
    place: 'floor',
    solid: true,
    build: buildToolCart,
    meta: {
      wave: 2,
      lane: 'W2-H',
      theme: 'airfield',
      tags: ['airfield'],
      aether_use: 'Two-wheel timber tool cart loaded with a toolbox, wrench, hammer, oil can and rags.',
    },
  },
  {
    name: 'airfield_control_tower',
    place: 'floor',
    solid: true,
    build: buildControlTower,
    meta: {
      wave: 2,
      lane: 'W2-H',
      theme: 'airfield',
      tags: ['airfield'],
      aether_use: 'Timber airfield control tower with braced legs, side ladder, open lantern room and pennant mast.',
    },
  },
  {
    name: 'airfield_repair_crane',
    place: 'floor',
    solid: true,
    build: buildRepairCrane,
    meta: {
      wave: 2,
      lane: 'W2-H',
      theme: 'airfield',
      tags: ['airfield'],
      aether_use: 'Timber and iron jib crane on sleeper skids with hand winch, pulley, hanging chain hook and counterweight.',
    },
  },
];

function buildAsset(def) {
  fs.mkdirSync(RAW, { recursive: true });
  const outDir = path.join(OUT, def.name);
  fs.mkdirSync(outDir, { recursive: true });
  const raw0 = path.join(RAW, `${def.name}_raw0.glb`);
  const raw1 = path.join(RAW, `${def.name}_raw1.glb`);
  writeProp(raw0, def.name, def.build(0).parts);
  writeProp(raw1, def.name, def.build(1).parts);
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
  console.log(`${def.name}: lod0=${s0.tris} lod1=${s1.tris} (${(s1.tris / s0.tris * 100).toFixed(1)}%) size=${s0.size.map((v) => v.toFixed(2)).join('x')} min=${s0.min.map((v) => v.toFixed(3)).join(',')}`);
}

function main() {
  const only = process.argv.find((a) => a.startsWith('--only='));
  for (const def of ASSETS) {
    if (only && def.name !== only.slice(7)) continue;
    buildAsset(def);
  }
}

main();
