// build_wave2_airfield_a.mjs — deterministic generator for Wave 2 Lane W2-G (dwarf airfield ground kit).
// Outputs 4 assets into aether/assets/models/generated/airfield_a/ (LOD0, authored LOD1, sidecar JSON).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds, rng, DEG, shade } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');
const REPO = path.resolve(PIPE, '../../..');
const FOLDER = 'airfield_a';
const RAW = path.join(REPO, '_work/generated_assets', FOLDER, 'raw');
const OUT = path.join(REPO, 'aether/assets/models/generated', FOLDER);

// Family palette (sRGB). Orange is kept within the world-prop saturation limit (<= 0.63).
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
  rubber: '#3F474C',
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

// ===========================================================================
// 1. airfield_windsock — [1.8, 4.2, 1.2] — striped horizontal windsock on a pole
// ===========================================================================
function buildWindsock(lod) {
  const p = new Part('airfield_windsock');
  const poleX = -0.58;
  const segPole = lod ? 6 : 10;

  // weathered stone ballast blocks around the pole foot
  const stones = lod ? [
    [-0.78, 0.115, -0.32, 0.44, 0.23, 0.40, 9, C.stone],
    [-0.78, 0.115, 0.34, 0.46, 0.23, 0.40, -7, C.stoneDark],
    [-0.38, 0.10, 0.00, 0.40, 0.20, 0.46, 12, C.stone],
  ] : [
    [-0.80, 0.12, -0.32, 0.44, 0.24, 0.40, 9, C.stone],
    [-0.80, 0.11, 0.34, 0.46, 0.22, 0.40, -7, C.stoneDark],
    [-0.38, 0.10, 0.00, 0.40, 0.20, 0.46, 12, C.stone],
    [-0.56, 0.08, -0.47, 0.30, 0.16, 0.24, 24, C.stoneDark],
    [-0.54, 0.075, 0.46, 0.28, 0.15, 0.26, -18, C.stone],
  ];
  for (const [x, y, z, w, h, d, ry, col] of stones) {
    box(p, [w, h, d], [x, y, z], col, [0, ry, 0], lod ? 0 : 0.03);
  }

  // tripod timber outriggers braced into the pole at y = 1.55
  const legs = lod ? [
    [[-0.84, 0.10, -0.36], [-0.62, 1.52, 0]],
    [[-0.84, 0.10, 0.36], [-0.62, 1.52, 0]],
    [[-0.28, 0.10, 0.00], [-0.56, 1.52, 0]],
  ] : [
    [[-0.84, 0.10, -0.36], [-0.71, 0.86, -0.19], [-0.58, 1.55, 0]],
    [[-0.84, 0.10, 0.36], [-0.71, 0.86, 0.19], [-0.58, 1.55, 0]],
    [[-0.28, 0.10, 0.00], [-0.43, 0.86, 0.00], [-0.58, 1.55, 0]],
  ];
  for (const pts of legs) {
    tube(p, pts, lod ? [0.052, 0.044] : [0.054, 0.050, 0.044], C.timber, lod ? 4 : 6);
  }
  // brass ferrules near the feet of the outriggers
  for (const [fx, fy, fz] of [[-0.82, 0.26, -0.34], [-0.82, 0.26, 0.34], [-0.30, 0.26, 0]]) {
    tube(p, [[fx, fy - 0.07, fz * 0.98], [fx, fy + 0.07, fz * 1.02]], 0.058, C.brass, lod ? 4 : 6);
  }

  // lower timber pole + brass joint collar + upper teal-metal pole
  tube(p, [[poleX, 0.20, 0], [poleX, 2.25, 0]], lod ? [0.10, 0.082] : [0.102, 0.086], C.timber, segPole);
  p.lathe({
    profile: [[0, -0.085], [0.112, -0.085], [0.13, -0.04], [0.13, 0.04], [0.112, 0.085], [0, 0.085]],
    seg: segPole, at: [poleX, 2.25, 0], color: C.brass,
  });
  tube(p, [[poleX, 2.32, 0], [poleX, 3.86, 0]], lod ? [0.080, 0.055] : [0.082, 0.055], C.teal, segPole);
  // teal-metal pole bands
  const bands = lod ? [[3.62, 0.068]] : [[2.82, 0.086], [3.20, 0.076], [3.58, 0.068]];
  for (const [y, r] of bands) {
    p.lathe({
      profile: [[0, -0.035], [r, -0.035], [r + 0.014, -0.02], [r + 0.014, 0.02], [r, 0.035], [0, 0.035]],
      seg: segPole, at: [poleX, y, 0], color: C.brass,
    });
  }
  // rope lashing at the outrigger join
  p.ring({ R: 0.108, section: ringRect(0.026, 0.04), seg: lod ? 8 : 12, at: [poleX, 1.55, 0], color: C.rope });
  p.ring({ R: 0.112, section: ringRect(0.022, 0.032), seg: lod ? 8 : 12, at: [poleX, 1.43, 0], color: C.rope });

  // top swivel collar, horizontal ring and finial
  p.lathe({
    profile: [[0, -0.10], [0.075, -0.10], [0.10, -0.055], [0.14, -0.02], [0.14, 0.035], [0.095, 0.068],
      [0.095, 0.12], [0.06, 0.175], [0.03, 0.225], [0, 0.26]],
    seg: segPole, at: [poleX, 3.90, 0], color: C.brass,
  });
  p.ring({ R: 0.118, section: ringRect(0.03, 0.034), seg: lod ? 8 : 12, at: [poleX, 3.93, 0], color: C.brassLight });
  p.ico({ r: 1, detail: 0, at: [poleX, 4.155, 0], scale: [0.045, 0.045, 0.045], color: C.brassLight });

  // swivel arm to the sock mouth
  tube(p, [[poleX + 0.06, 3.86, 0], [poleX + 0.20, 3.76, 0]], 0.032, C.brass, lod ? 4 : 6);

  // horizontal fat striped windsock: 4 closed tapering bands + dark open-looking tail
  const sx = [-0.40, -0.09, 0.23, 0.55, 0.86];
  const sy = [3.745, 3.725, 3.695, 3.655, 3.62];
  const sr = [0.27, 0.238, 0.21, 0.185, 0.162];
  const bandCols = [C.orange, C.linen, C.orange, C.linenDark];
  const segSock = lod ? 6 : 10;
  const sockTris = [];
  const sockCol = [];
  const loops = sx.map((x, k) => Array.from({ length: segSock }, (_, i) => {
    const a = (i / segSock) * Math.PI * 2;
    return [x, sy[k] + Math.cos(a) * sr[k], Math.sin(a) * sr[k]];
  }));
  for (let k = 0; k < 4; k += 1) {
    for (let i = 0; i < segSock; i += 1) {
      const j = (i + 1) % segSock;
      sockTris.push([loops[k][i], loops[k + 1][i], loops[k + 1][j]]);
      sockTris.push([loops[k][i], loops[k + 1][j], loops[k][j]]);
      sockCol.push(bandCols[k], bandCols[k]);
    }
  }
  // mouth cap (at pole side) and dark recessed tail cap
  for (let i = 1; i + 1 < segSock; i += 1) {
    sockTris.push([loops[0][0], loops[0][i], loops[0][i + 1]]);
    sockCol.push(C.orangeDark);
    sockTris.push([loops[4][0], loops[4][i + 1], loops[4][i]]);
    sockCol.push(C.dark);
  }
  // assemble with per-triangle colours via solid()
  const sock = new Part('tmp_sock');
  sock.solid(sockTris, ({ i }) => sockCol[i], {}, 'sock');
  p.tris.push(...sock.tris);

  // chunky seam rings between bands
  const seams = lod ? [1, 3] : [1, 2, 3];
  for (const k of seams) {
    p.ring({
      R: sr[k] + 0.008, section: ringRect(0.017, 0.022), seg: segSock, rot: [0, 0, 90],
      at: [sx[k], sy[k], 0], color: k === 1 ? C.brass : C.brassDark,
    });
  }
  // mouth collar ring
  p.ring({
    R: sr[0] + 0.012, section: ringRect(0.024, 0.032), seg: segSock, rot: [0, 0, 90],
    at: [sx[0], sy[0], 0], color: C.brass,
  });
  // dark inner tail plug to read as an open sock end
  tube(p, [[sx[4] - 0.06, sy[4], 0], [sx[4] + 0.015, sy[4], 0]], [0.125, 0.118], C.dark, segSock);

  // halyard rope sagging from swivel to a brass cleat
  if (!lod) {
    tube(p, [[-0.54, 3.88, 0.06], [-0.40, 3.30, 0.16], [-0.47, 2.62, 0.15], [-0.55, 2.06, 0.10]], 0.018, C.rope, 4);
  } else {
    tube(p, [[-0.54, 3.88, 0.06], [-0.44, 2.86, 0.15], [-0.55, 2.06, 0.10]], 0.019, C.rope, 4);
  }
  box(p, [0.10, 0.055, 0.16], [poleX - 0.09, 2.00, 0.10], C.brass, [0, 0, 0], lod ? 0 : 0.012);
  if (!lod) {
    tube(p, [[poleX - 0.10, 2.00, 0.03], [poleX - 0.12, 2.00, 0.17]], 0.022, C.rope, 5);
    // collar rivets + cleat nails
    for (let i = 0; i < 6; i += 1) {
      const a = (i * 60 + 15) * DEG;
      p.ico({ r: 0.022, detail: 0, at: [poleX + Math.cos(a) * 0.132, 2.25, Math.sin(a) * 0.132], color: C.brassDark });
    }
    for (let i = 0; i < 5; i += 1) {
      const a = (i * 72 + 30) * DEG;
      p.ico({ r: 0.02, detail: 0, at: [poleX + Math.cos(a) * 0.138, 3.94, Math.sin(a) * 0.138], color: C.brassDark });
    }
  }

  const b = finalize([p]);
  return { parts: [p], box: b };
}

// ===========================================================================
// 2. runway_edge_light — [0.45, 0.7, 0.45] — riveted marker light, amber emissive_slot
// ===========================================================================
function buildEdgeLight(lod) {
  const p = new Part('runway_edge_light');
  const seg = lod ? 7 : 10;
  const segSock = lod ? 7 : 10;

  // teal-gray base plate
  p.box({ size: [0.42, 0.075, 0.42], at: [0, 0.0375, 0], bevel: lod ? 0.012 : 0.022, color: C.teal });
  // orange paint ring around the post foot
  p.ring({
    R: 0.155, section: ringRect(lod ? 0.03 : 0.026, 0.02), seg: lod ? 8 : 12,
    at: [0, 0.086, 0], color: C.orange,
  });
  // corner bolts
  if (!lod) {
    for (const [x, z] of [[-0.165, -0.165], [0.165, -0.165], [-0.165, 0.165], [0.165, 0.165]]) {
      p.lathe({
        profile: [[0, 0.07], [0.03, 0.07], [0.03, 0.098], [0.02, 0.112], [0, 0.112]],
        seg: 6, at: [x, 0, z], color: C.brassDark,
      });
    }
  }
  // chunky post with brass collar band
  p.lathe({
    profile: lod
      ? [[0, 0], [0.105, 0], [0.115, 0.03], [0.09, 0.07], [0.09, 0.24], [0.10, 0.27], [0.10, 0.31], [0, 0.31]]
      : [[0, 0], [0.105, 0], [0.118, 0.022], [0.118, 0.062], [0.095, 0.095], [0.09, 0.16], [0.098, 0.19],
        [0.098, 0.24], [0.10, 0.27], [0.10, 0.31], [0, 0.31]],
    seg, at: [0, 0.07, 0],
    color: ({ band }) => {
      if (band <= 1) return C.tealDark;
      if (band === 2 || band === 3 || band === 6) return C.brass;
      if (band === 7) return C.brassDark;
      return C.teal;
    },
  });
  // brass cage: two rings + 4 vertical bars around the amber lens
  p.ring({ R: 0.125, section: ringRect(0.036, 0.022), seg, at: [0, 0.385, 0], color: C.brass });
  p.ring({ R: 0.125, section: ringRect(0.03, 0.02), seg, at: [0, 0.60, 0], color: C.brassDark });
  for (const [x, z] of [[-0.112, -0.112], [0.112, -0.112], [-0.112, 0.112], [0.112, 0.112]]) {
    box(p, [0.032, 0.24, 0.032], [x, 0.492, z], C.brass, [0, 0, 0], 0);
  }
  // brass cap, top at 0.70
  p.lathe({
    profile: lod
      ? [[0, 0], [0.162, 0], [0.172, 0.02], [0.105, 0.062], [0.05, 0.085], [0, 0.09]]
      : [[0, 0], [0.158, 0], [0.172, 0.018], [0.166, 0.032], [0.12, 0.052], [0.08, 0.07], [0.045, 0.083], [0, 0.09]],
    seg, at: [0, 0.61, 0],
    color: ({ band }) => (band <= 1 ? C.brassDark : C.brassLight),
  });

  // amber emissive lens — child node 'emissive_slot', pivot at lens centre
  const lens = new Part('emissive_slot', [0, 0.492, 0]);
  lens.lathe({
    profile: lod
      ? [[0, 0], [0.08, 0], [0.095, 0.03], [0.095, 0.16], [0.075, 0.21], [0, 0.21]]
      : [[0, 0], [0.082, 0], [0.096, 0.026], [0.098, 0.07], [0.096, 0.15], [0.086, 0.19], [0.072, 0.21], [0, 0.21]],
    seg: segSock, at: [0, 0.387, 0],
    color: ({ band }) => (band === 3 || band === 4 ? C.amberLight : C.amber),
  });

  const parts = [p, lens];
  const b = finalize(parts);
  return { parts, box: b };
}

// ===========================================================================
// 3. runway_strip_marker — [4.0, 0.06, 0.8] — flat painted strip with chevrons
// ===========================================================================
function buildStripMarker(lod) {
  const p = new Part('runway_strip_marker');
  // low chunky base plate (0.03 m)
  p.box({ size: [4.0, 0.03, 0.8], at: [0, 0.015, 0], bevel: lod ? 0.008 : 0.009, color: C.teal });
  // orange edge stripes
  for (const z of [-0.335, 0.335]) {
    p.box({ size: [3.86, 0.014, 0.075], at: [0, 0.035, z], bevel: lod ? 0 : 0.005, color: C.orange });
  }
  // brass end caps
  for (const x of [-1.935, 1.935]) {
    p.box({ size: [0.09, 0.022, 0.74], at: [x, 0.038, 0], bevel: lod ? 0 : 0.005, color: C.brassDark });
  }
  // chevron pictograms (pointing +X): two brass ahead, two linen behind
  const chev = [
    [1.50, C.brass], [1.00, C.brass], [-1.50, C.linen], [-1.00, C.linen],
  ];
  const bevC = 0.003;
  for (const [cx, col] of chev) {
    for (const s of [-1, 1]) {
      const cz = s * 0.155;
      const rotY = s > 0 ? -140 : 140;
      p.box({
        size: [0.40, 0.016, 0.085], at: [cx - 0.13, 0.036, s * 0.055], rot: [0, rotY, 0],
        bevel: bevC, color: col,
      });
    }
    // little brass cap block at the chevron apex
    p.box({ size: [0.07, 0.02, 0.09], at: [cx + 0.10, 0.038, 0], rot: [0, 0, 0], bevel: lod ? 0 : 0.003, color: col === C.brass ? C.brassLight : C.linenDark });
  }
  // dashed centre segments
  const dashX = lod ? [-0.42, 0.0, 0.42] : [-0.42, 0.0, 0.42];
  dashX.forEach((x, i) => {
    p.box({ size: [0.36, 0.014, 0.085], at: [x, 0.035, 0], bevel: bevC, color: i % 2 ? C.linen : C.orangeDark });
  });
  // 4 low raised bolt studs (top at 0.06 m)
  for (const [x, z] of [[-1.72, -0.25], [1.72, 0.25], [-1.72, 0.25], [1.72, -0.25]]) {
    p.lathe({
      profile: lod
        ? [[0, 0], [0.056, 0], [0.056, 0.024], [0.036, 0.03], [0, 0.03]]
        : [[0, 0], [0.058, 0], [0.058, 0.008], [0.054, 0.018], [0.038, 0.027], [0.036, 0.03], [0, 0.03]],
      seg: lod ? 4 : 6, at: [x, 0.03, z],
      color: ({ band }) => (band === 1 ? C.tealDark : C.brass),
    });
  }
  // small rivet dots along the edge stripes
  if (!lod) {
    for (let i = 0; i < 4; i += 1) {
      for (const z of [-0.335, 0.335]) {
        const x = -1.2 + i * 0.8;
        p.lathe({
          profile: [[0, 0], [0.024, 0], [0.024, 0.008], [0.014, 0.018], [0, 0.018]],
          seg: 5, at: [x, 0.042, z], color: C.brassDark,
        });
      }
    }
  }
  const b = finalize([p]);
  return { parts: [p], box: b };
}

// ===========================================================================
// 4. airfield_fuel_drums — [1.8, 1.4, 1.2] — 3 drums on pallet + hand pump
// ===========================================================================
function drum(p, { x, z, y0, r, h, seg, lod, body, band, lid, dark }) {
  const prof = lod ? [
    [0, 0], [r - 0.03, 0], [r, 0.03], [r, 0.13], [r - 0.02, 0.16], [r, 0.19],
    [r, 0.64], [r - 0.02, 0.67], [r, 0.70], [r, 0.80], [r - 0.045, 0.83], [0, 0.85],
  ] : [
    [0, 0], [r - 0.05, 0], [r - 0.015, 0.012], [r, 0.032], [r, 0.105],
    [r - 0.022, 0.125], [r + 0.014, 0.148], [r + 0.014, 0.178], [r - 0.012, 0.20],
    [r - 0.012, 0.40], [r + 0.014, 0.425], [r + 0.014, 0.455], [r - 0.022, 0.478], [r - 0.012, 0.50],
    [r - 0.012, 0.60], [r + 0.014, 0.625], [r + 0.014, 0.655], [r - 0.022, 0.678], [r, 0.70],
    [r, 0.79], [r - 0.01, 0.822], [r - 0.05, 0.842], [0, 0.85],
  ];
  const last = prof.length - 1;
  p.lathe({
    profile: prof, seg, at: [x, y0, z],
    color: ({ band: bd }) => {
      if (bd <= 1) return dark;
      if (bd >= last - 1) return lid;
      if (lod) {
        if (bd === 3 || bd === 4 || bd === 7 || bd === 8) return band;
        return body;
      }
      if (bd === 5 || bd === 6 || bd === 7 || bd === 10 || bd === 11 || bd === 12 || bd === 15 || bd === 16 || bd === 17) return band;
      if (bd === 4 || bd === 8 || bd === 9 || bd === 13 || bd === 14 || bd === 18) return shade(body, -0.12);
      return body;
    },
  });
}

function buildFuelDrums(lod) {
  const p = new Part('airfield_fuel_drums');
  const segD = lod ? 7 : 10;

  // timber pallet: 3 skids + 5 top planks
  const palX = -0.06;
  for (const x of [-0.82, -0.06, 0.70]) {
    box(p, [0.16, 0.09, 1.08], [x, 0.045, -0.02], C.timberDark, [0, 0, 0], lod ? 0 : 0.014);
  }
  const plankZ = [-0.44, -0.22, 0.0, 0.22, 0.44];
  plankZ.forEach((z, i) => {
    box(p, [1.72, 0.06, 0.19], [palX, 0.12, z], i % 2 ? C.timber : C.timberLight, [0, (i - 2) * 0.35, 0], lod ? 0.008 : 0.01);
  });
  // pallet nail heads
  if (!lod) {
    for (const x of [-0.82, 0.70]) {
      for (const z of [-0.44, 0.0, 0.44]) {
        p.ico({ r: 0.022, detail: 0, at: [x, 0.152, z], scale: [1, 0.6, 1], color: C.dark });
      }
    }
  }
  const y0 = 0.15;
  const dr = 0.29;
  const dh = 0.86;

  // 3 drums: teal-gray, orange-banded, dented linen/brass
  const drums = [
    { x: -0.42, z: 0.22, body: C.teal, band: C.brass, lid: C.tealLight, dark: C.tealDark },
    { x: 0.28, z: 0.22, body: C.orange, band: C.linen, lid: C.orangeDark, dark: C.orangeDark },
    { x: -0.07, z: -0.31, body: C.linen, band: C.brass, lid: C.brassDark, dark: C.timberDark },
  ];
  for (const d of drums) {
    drum(p, { ...d, y0, r: dr, h: dh, seg: segD, lod });
    // brass bung plug on each lid
    p.lathe({
      profile: [[0, 0], [0.045, 0], [0.045, 0.02], [0.03, 0.03], [0, 0.03]],
      seg: lod ? 5 : 6, at: [d.x + 0.14, y0 + 0.85, d.z - 0.06], color: C.brassDark,
    });
  }
  // dented patch plate on the front-right of the linen drum
  box(p, [0.20, 0.16, 0.03], [0.10, y0 + 0.50, -0.575], C.linenDark, [3, -22, 6], lod ? 0 : 0.012);
  if (!lod) {
    for (const [dx, dy] of [[-0.07, 0.05], [0.07, 0.05], [-0.07, -0.05], [0.07, -0.05]]) {
      p.ico({ r: 0.02, detail: 0, at: [0.10 + dx, y0 + 0.50 + dy, -0.596], color: C.brassDark });
    }
  }

  // shallow drip tray under the front drum
  box(p, [0.66, 0.025, 0.36], [-0.07, y0 + 0.002, -0.31], C.tealDark, [0, 0, 0], 0);
  if (!lod) {
    for (const z of [-0.48, -0.14]) box(p, [0.68, 0.05, 0.025], [-0.07, y0 + 0.03, z], C.teal, [0, 0, 0], 0.005);
    for (const x of [-0.39, 0.25]) box(p, [0.025, 0.05, 0.34], [x, y0 + 0.03, -0.31], C.teal, [0, 0, 0], 0.005);
  } else {
    box(p, [0.68, 0.05, 0.03], [-0.07, y0 + 0.03, -0.47], C.teal, [0, 0, 0], 0);
  }

  // brass hand pump on the orange drum
  const px = 0.28;
  const pz = 0.06;
  tube(p, [[px, y0 + 0.84, pz], [px, 1.27, pz]], [0.048, 0.042], C.brass, lod ? 4 : 6);
  p.lathe({
    profile: lod
      ? [[0, 0], [0.06, 0], [0.06, 0.06], [0.04, 0.09], [0, 0.09]]
      : [[0, 0], [0.07, 0], [0.07, 0.03], [0.062, 0.07], [0.04, 0.09], [0, 0.09]],
    seg: lod ? 6 : 8, at: [px, 1.26, pz], color: C.brassDark,
  });
  // pump lever + handle knob reaching right to x = 0.88
  tube(p, [[px + 0.03, 1.30, pz + 0.06], [0.64, 1.352, pz + 0.08], [0.86, 1.382, pz + 0.09]], lod ? [0.03, 0.028, 0.024] : [0.034, 0.03, 0.024], C.brass, lod ? 4 : 5);
  p.ico({ r: 0.052, detail: 0, at: [0.855, 1.375, pz + 0.09], color: C.timber, scale: [1.25, 1, 0.9] });
  if (!lod) {
    p.ico({ r: 0.032, detail: 0, at: [px - 0.02, 1.315, pz + 0.02], color: C.brassLight });
  }
  // hose from pump base curving down to a brass nozzle resting on the pallet
  const hosePts = lod
    ? [[px + 0.02, y0 + 0.90, pz - 0.02], [0.46, 0.78, -0.20], [0.60, 0.34, -0.36], [0.66, 0.20, -0.44]]
    : [[px + 0.02, y0 + 0.90, pz - 0.02], [0.40, 0.90, -0.14], [0.50, 0.66, -0.28], [0.56, 0.42, -0.38], [0.62, 0.26, -0.43], [0.66, 0.19, -0.44]];
  tube(p, hosePts, lod ? [0.038, 0.036, 0.033, 0.029] : [0.038, 0.036, 0.034, 0.032, 0.030, 0.028], C.rubber, lod ? 4 : 5);
  tube(p, [[0.65, 0.205, -0.44], [0.78, 0.165, -0.46]], [0.042, 0.026], C.brass, lod ? 4 : 6);

  // rope tie around the teal drum + knot tail down to the pallet
  p.ring({
    R: dr + 0.012, section: ringRect(0.024, 0.04), seg: lod ? 7 : 10,
    at: [-0.42, y0 + 0.60, 0.22], color: C.rope,
  });
  if (!lod) {
    p.ring({
      R: dr + 0.012, section: ringRect(0.022, 0.036), seg: 10,
      at: [-0.42, y0 + 0.52, 0.22], color: C.rope,
    });
  }
  tube(p, [[-0.16, y0 + 0.58, 0.14], [-0.02, 0.40, 0.02], [-0.14, 0.20, -0.08]], lod ? [0.026, 0.024, 0.02] : [0.026, 0.024, 0.02], C.rope, lod ? 4 : 5);
  p.ico({ r: 0.05, detail: 0, at: [-0.16, y0 + 0.585, 0.135], color: C.rope, scale: [1, 1, 1.1] });

  const b = finalize([p]);
  return { parts: [p], box: b };
}

// ===========================================================================
// Asset table + build
// ===========================================================================
const ASSETS = [
  {
    name: 'airfield_windsock',
    place: 'floor',
    solid: true,
    build: buildWindsock,
    meta: {
      wave: 2,
      lane: 'W2-G',
      theme: 'airfield',
      tags: ['airfield'],
      aether_use: 'Tall striped windsock on a stone-ballasted timber pole marking the airfield landing approach.',
    },
  },
  {
    name: 'runway_edge_light',
    place: 'floor',
    solid: false,
    build: buildEdgeLight,
    meta: {
      wave: 2,
      lane: 'W2-G',
      theme: 'airfield',
      tags: ['airfield'],
      aether_use: 'Squat riveted runway edge marker light with a caged amber lens and orange base ring.',
      emissive_slot: true,
    },
  },
  {
    name: 'runway_strip_marker',
    place: 'floor',
    solid: false,
    build: buildStripMarker,
    meta: {
      wave: 2,
      lane: 'W2-G',
      theme: 'airfield',
      tags: ['airfield'],
      aether_use: 'Flat four-metre painted runway strip marker with chevron pictograms and dashed centre line.',
    },
  },
  {
    name: 'airfield_fuel_drums',
    place: 'floor',
    solid: true,
    build: buildFuelDrums,
    meta: {
      wave: 2,
      lane: 'W2-G',
      theme: 'airfield',
      tags: ['airfield'],
      aether_use: 'Three riveted fuel drums on a timber pallet with a brass hand pump, hose, drip tray and rope tie.',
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
