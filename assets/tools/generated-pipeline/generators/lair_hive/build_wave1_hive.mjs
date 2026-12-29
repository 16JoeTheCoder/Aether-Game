// build_wave1_hive.mjs — deterministic Wave 1 / Lane W1-F generator: lair_hive (boss HIVE_LORD).
// Builds 7 floor assets with authored LOD0 + authored LOD1, packs through lod.mjs, writes sidecars.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds, rng, DEG, shade } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');
const REPO = path.resolve(PIPE, '../../..');
const FOLDER = 'lair_hive';
const RAW = path.join(REPO, '_work/generated_assets', FOLDER, 'raw');
const OUT = path.join(REPO, 'aether/assets/models/generated', FOLDER);

// --- palette (sRGB hex; writeProp converts to linear) ---
const C = {
  chitin: '#395463',
  chitinDark: '#2B3E4A',
  chitinDeep: '#24343F',
  chitinLight: '#4E6C7E',
  chitinPale: '#6C8998',
  stone: '#8A8172',
  stoneDark: '#6D665B',
  stoneLight: '#A2988A',
  bone: '#6B4A32',
  boneDark: '#553A27',
  boneLight: '#856347',
  linen: '#D9C9A8',
  linenDark: '#BCA987',
  resin: '#C4B18C',
  brass: '#B08A4C',
  brassDark: '#8A6838',
  pod: '#A67C45',
  podDark: '#8A6638',
  podLight: '#B98F58',
  crystal: '#B58C52',
  crystalLight: '#C9A266',
  // glow-family colours (only on emissive_slot parts)
  glowAmber: '#D9A441',
  glowDeep: '#D9953A',
  glowLight: '#E8BC63',
  glowRose: '#C95C7E',
};

// --- small geometry helpers ---
const box = (p, size, at, color, rot = [0, 0, 0], bevel = 0) =>
  p.box({ size, at, rot, bevel, color });
const tube = (p, points, radii, seg, color, phase = 45) =>
  p.tube({ points, radii, seg, phase, color });
const ico = (p, r, detail, at, color, scale = [1, 1, 1], rot = [0, 0, 0]) =>
  p.ico({ r, detail, at, scale, rot, color });
const rect = (dr, dy) => [[-dr, -dy], [dr, -dy], [dr, dy], [-dr, dy]];
const ring = (p, R, section, seg, at, color, rot = [90, 0, 0]) =>
  p.ring({ R, section, seg, at, rot, color });

/** Centered egg/pod lathe (y centered on `at`), stripe coloured. */
function pod(p, { at, r, h, seg = 10, rot = [0, 0, 0], cols = [C.pod, C.podLight], scale = [1, 1, 1] }) {
  const prof = [
    [0, -h / 2], [r * 0.58, -h * 0.42], [r * 0.92, -h * 0.18], [r, 0],
    [r * 0.90, h * 0.22], [r * 0.66, h * 0.38], [r * 0.28, h * 0.47], [0, h / 2],
  ];
  p.lathe({
    profile: prof, seg, phase: 15, at, rot, scale,
    color: ({ band }) => (band === 0 || band === 6 ? cols[1] : band % 2 ? cols[0] : shade(cols[1], -0.08)),
  });
}

/** LOD1 smaller pod: 6-point egg. */
function podLite(p, { at, r, h, seg = 6, rot = [0, 0, 0], cols = [C.pod, C.podLight], scale = [1, 1, 1] }) {
  const prof = [[0, -h / 2], [r * 0.80, -h * 0.30], [r, 0.02 * h], [r * 0.78, h * 0.30], [0, h / 2]];
  p.lathe({
    profile: prof, seg, phase: 15, at, rot, scale,
    color: ({ band }) => (band % 2 ? cols[0] : cols[1]),
  });
}

function loftProfile(r0, h, seg, at, color, tilt = [0, 0, 0]) {
  // simple stepped dome/disc helper
  return { r0, h, seg, at, color, tilt };
}

function fit(parts, { ground = true, cx = true, cz = false } = {}) {
  const b = bounds(parts);
  const dx = cx ? -(b.min[0] + b.max[0]) / 2 : 0;
  const dz = cz ? -(b.min[2] + b.max[2]) / 2 : 0;
  const dy = ground ? -b.min[1] : 0;
  parts.forEach((p, i) => {
    // root node (i = 0) MUST keep pivot [0,0,0]; children carry their pivot as node translation
    if (i > 0) p.pivot = [p.pivot[0] + dx, p.pivot[1] + dy, p.pivot[2] + dz];
    for (const t of p.tris) t.v = t.v.map((v) => [v[0] + dx, v[1] + dy, v[2] + dz]);
  });
  return parts;
}

function setPivotCenter(part) {
  const b = bounds([part]);
  part.pivot = [0, 1, 2].map((c) => (b.min[c] + b.max[c]) / 2);
  return part;
}

// ===========================================================================
// 1. lair_hive_gate — 5.2 x 4.6 x 1.6 — passable chitin arch, opening 3.0 x 3.5+
// ===========================================================================
function buildGate(lod) {
  const p = new Part('lair_hive_gate');
  const em = new Part('emissive_slot');

  // curved carapace pillars (outer edge x = 2.60)
  const pillarPath = (s) => [
    [s * 2.06, 0.50, 0.03], [s * 2.04, 1.30, 0.01], [s * 1.98, 2.45, 0.0],
    [s * 1.84, 3.40, 0.0], [s * 1.50, 3.98, 0.0],
  ];
  for (const s of [-1, 1]) {
    tube(p, pillarPath(s), [0.54, 0.49, 0.44, 0.38, 0.31], lod ? 6 : 8, s < 0 ? C.chitin : C.chitinDark);
    // flared foot lathe
    p.lathe({
      profile: lod
        ? [[0, 0], [0.55, 0], [0.48, 0.28], [0.40, 0.50]]
        : [[0, 0], [0.55, 0], [0.52, 0.14], [0.46, 0.34], [0.40, 0.50]],
      seg: lod ? 8 : 10, phase: 15, at: [s * 2.05, 0, 0],
      color: ({ band }) => (band <= 1 ? C.chitinDeep : C.chitinLight),
    });
    // ribbed knuckle rings along the pillar
    const rings = lod
      ? [[0.95, 0.47, 2.05], [1.85, 0.42, 2.00], [2.75, 0.34, 1.90]]
      : [[0.80, 0.50, 2.05], [1.35, 0.475, 2.03], [1.90, 0.445, 2.00], [2.45, 0.415, 1.96], [3.00, 0.37, 1.88], [3.45, 0.33, 1.76]];
    for (const [y, R, cx] of rings) {
      p.ring({
        R, section: rect(0.065, 0.10), seg: lod ? 6 : 8, at: [s * cx, y, 0],
        color: y % 0.9 < 0.45 ? C.chitinPale : C.chitinLight,
      });
    }
    // overlapping front carapace plates
    const plates = lod
      ? [[s * 2.03, 1.55, -0.44]]
      : [[s * 2.02, 1.15, -0.44], [s * 1.98, 2.02, -0.42], [s * 1.86, 2.88, -0.38]];
    for (const [x, y, z] of plates) {
      p.extrude({
        poly: [[-0.32, -0.34], [0.32, -0.30], [0.38, 0.10], [0.20, 0.38], [-0.15, 0.40], [-0.36, 0.12]],
        depth: 0.22, bevel: lod ? 0 : 0.04, at: [x, y, z],
        color: ({ n }) => (n[2] < -0.7 ? C.chitin : C.chitinLight),
      });
    }
    // outer shoulder horn
    tube(p, [
      [s * 2.20, 3.18, 0.0], [s * 2.38, 3.40, 0.02], [s * 2.57, 3.54, 0.02],
    ], [0.13, 0.08, 0.02], lod ? 5 : 6, C.chitinPale);
  }
  // shoulder junctions under the arch
  for (const s of [-1, 1]) ico(p, 0.33, lod ? 0 : 1, [s * 1.60, 3.92, 0], C.chitinLight, [1.1, 0.9, 1.0]);

  // arched top beam (top y ~ 4.64)
  const beamPts = [[-1.72, 3.84, 0], [-1.05, 4.16, 0], [-0.30, 4.31, 0], [0.50, 4.29, 0], [1.22, 4.10, 0], [1.78, 3.80, 0]];
  tube(p, beamPts, [0.34, 0.32, 0.30, 0.30, 0.31, 0.33], lod ? 6 : 8, C.chitin);
  // beam front rib plates
  const bplates = lod ? [[0.0, 4.18, -0.34]] : [[-0.80, 4.08, -0.32], [0.0, 4.20, -0.34], [0.80, 4.08, -0.32]];
  for (const [x, y, z] of bplates) {
    p.extrude({
      poly: [[-0.30, -0.20], [0.30, -0.22], [0.36, 0.06], [0.12, 0.26], [-0.24, 0.20]],
      depth: 0.20, bevel: lod ? 0 : 0.04, at: [x, y, z],
      color: ({ n }) => (n[2] < -0.7 ? C.chitinLight : C.chitinDark),
    });
  }
  // horn spikes on the arch crown (top y = 4.60)
  const hornSet = lod
    ? [[-0.95, 4.16, -0.06, 4.56], [0.05, 4.28, 0.0, 4.60], [1.00, 4.12, 0.06, 4.56]]
    : [[-1.15, 4.08, -0.08, 4.50], [-0.45, 4.26, -0.02, 4.60], [0.32, 4.28, 0.02, 4.60], [1.05, 4.10, 0.08, 4.52]];
  for (const [x, y, dz, ty] of hornSet) {
    tube(p, [[x, y, dz], [x + (x > 0 ? 0.09 : -0.09), (y + ty) / 2, dz], [x + (x > 0 ? 0.16 : -0.16), ty, dz - 0.04]],
      [0.15, 0.10, 0.02], lod ? 5 : 6, C.chitinPale);
  }

  // amber glowing sacs in 3 recesses + dark backing + collars
  const sacs = [[0, 4.00, -0.30, 0.22], [-1.62, 3.72, -0.32, 0.20], [1.62, 3.72, -0.32, 0.20]];
  for (const [x, y, z, r] of sacs) {
    em.ico({ r, detail: lod ? 0 : 1, at: [x, y, z], scale: [1.0, 1.08, 0.85], color: C.glowAmber });
    if (!lod) ico(p, r * 1.35, 0, [x, y, z + 0.10], C.chitinDeep, [1.0, 1.0, 0.35]);
    p.ring({
      R: r * 1.28, section: rect(0.07, 0.11), seg: lod ? 6 : 8, at: [x, y, z + 0.04],
      rot: [90, 0, 0], color: C.chitinPale,
    });
  }

  // hanging resin drips under the beam (bottom stays above 3.50)
  const drips = lod
    ? [[-0.85, 3.56], [0.20, 3.54], [1.05, 3.58]]
    : [[-1.20, 3.58], [-0.62, 3.55], [0.10, 3.56], [0.66, 3.58], [1.28, 3.62]];
  for (const [x, by] of drips) {
    tube(p, [[x, 4.00, -0.06], [x + 0.04, (4.00 + by) / 2, -0.16], [x - 0.02, by, -0.20]],
      [0.06, 0.045, 0.022], lod ? 4 : 5, x < 0 ? C.resin : C.linenDark);
  }

  // base rubble stones flanking the feet
  const rubble = lod
    ? [[-2.30, 0.22, 0.48, 0.26], [2.28, 0.20, -0.44, 0.24], [-1.95, 0.14, -0.62, 0.18], [1.92, 0.15, 0.58, 0.20]]
    : [[-2.32, 0.26, 0.46, 0.30], [2.30, 0.24, -0.42, 0.28], [-1.92, 0.18, -0.62, 0.22], [1.92, 0.18, 0.60, 0.22], [-2.12, 0.14, -0.30, 0.16], [2.10, 0.13, 0.34, 0.15], [-1.78, 0.11, 0.68, 0.13], [1.76, 0.11, -0.68, 0.13]];
  rubble.forEach(([x, y, z, r], i) => {
    ico(p, r, lod ? 0 : i < 2 ? 1 : 0, [x, y, z], i % 2 ? C.stone : C.stoneDark, [1.15, 0.72, 1.0], [0, i * 37, 0]);
  });
  // root toes from pillar feet (stay outside the opening)
  for (const s of [-1, 1]) {
    if (!lod) {
      tube(p, [[s * 2.05, 0.12, 0.24], [s * 2.28, 0.10, 0.44], [s * 2.46, 0.07, 0.56]], [0.11, 0.09, 0.06], 5, C.boneDark);
      tube(p, [[s * 2.05, 0.12, -0.24], [s * 2.30, 0.10, -0.40], [s * 2.50, 0.07, -0.50]], [0.11, 0.09, 0.06], 5, C.boneDark);
    } else {
      tube(p, [[s * 2.05, 0.12, 0.20], [s * 2.42, 0.08, 0.46]], [0.11, 0.07], 4, C.boneDark);
    }
  }
  // claw gouges (dark bars on the front plates)
  if (!lod) {
    for (const [x, y, z] of [[-2.0, 1.2, -0.56], [2.02, 2.15, -0.55], [-1.9, 2.95, -0.50]]) {
      box(p, [0.05, 0.30, 0.04], [x, y, z], C.chitinDeep, [0, 0, x < 0 ? 18 : -18]);
    }
    for (const x of [-2.34, 2.34]) box(p, [0.07, 0.07, 0.07], [x * 0.92, 0.92, -0.52], C.brass);
  }

  setPivotCenter(em);
  fit([p, em], { ground: true, cx: true, cz: false });
  return [p, em];
}

// ===========================================================================
// 2. lair_hive_pod_cluster — 2.4 x 2.2 x 2.2
// ===========================================================================
function buildPodCluster(lod) {
  const p = new Part('lair_hive_pod_cluster');
  const em = new Part('emissive_slot');
  const r = rng(2101);

  // chitin base hub
  p.lathe({
    profile: lod
      ? [[0, 0], [0.55, 0], [0.60, 0.14], [0.44, 0.32], [0, 0.38]]
      : [[0, 0], [0.52, 0], [0.62, 0.10], [0.56, 0.22], [0.44, 0.34], [0.30, 0.40], [0, 0.42]],
    seg: lod ? 6 : 10, phase: 12, at: [0, 0, 0.04],
    color: ({ band }) => (band % 2 ? C.chitinDark : C.chitin),
  });
  // cradle under the big pod
  p.lathe({
    profile: lod
      ? [[0, 0.40], [0.30, 0.42], [0.44, 0.62], [0.40, 0.78]]
      : [[0, 0.40], [0.28, 0.42], [0.42, 0.54], [0.46, 0.68], [0.40, 0.80]],
    seg: lod ? 6 : 10, phase: 20, at: [-0.10, 0, 0.05],
    color: ({ band }) => (band <= 1 ? C.chitinDeep : C.chitinLight),
  });

  // 6 pods
  const podDefs = [
    { at: [-0.10, 1.25, 0.05], r: 0.47, h: 1.16, seg: 10, rot: [0, 20, 4], cols: [C.pod, C.podLight] },
    { at: [0.66, 0.92, -0.06], r: 0.40, h: 0.98, seg: 10, rot: [0, 0, -8], cols: [C.podDark, C.pod] },
    { at: [-0.64, 0.78, 0.30], r: 0.34, h: 0.84, seg: 10, rot: [6, -14, 10], cols: [C.pod, C.podLight] },
    { at: [-0.42, 0.38, -0.66], r: 0.25, h: 0.56, seg: 8, rot: [0, 10, 4], cols: [C.podLight, C.pod] },
    { at: [0.22, 1.74, 0.40], r: 0.30, h: 0.68, seg: 10, rot: [14, 0, 6], cols: [C.pod, C.podLight] },
    { at: [0.90, 0.44, 0.52], r: 0.26, h: 0.58, seg: 8, rot: [-10, 0, -14], cols: [C.podDark, C.pod] },
  ];
  podDefs.forEach((d) => {
    if (!lod) pod(p, d);
    else podLite(p, { at: d.at, r: d.r, h: d.h, seg: d.seg >= 10 && d.h > 0.9 ? 8 : 6, rot: d.rot, cols: d.cols });
  });

  // split-open pod (hollow cup, opening toward front-up) at [0.25, 0.48, -0.62]
  const cupAt = [0.25, 0.46, -0.60];
  const cupRot = [-58, 12, 0];
  if (!lod) {
    p.lathe({
      profile: [
        [0, 0], [0.24, 0.04], [0.33, 0.18], [0.34, 0.36], [0.31, 0.48],
        [0.25, 0.48], [0.27, 0.36], [0.26, 0.20], [0.16, 0.08], [0, 0.04],
      ],
      seg: 10, phase: 10, at: cupAt, rot: cupRot,
      color: ({ band }) => (band < 4 ? C.podLight : C.podDark),
    });
  } else {
    p.lathe({
      profile: [[0, 0], [0.32, 0.08], [0.34, 0.36], [0.31, 0.48], [0.25, 0.48], [0.26, 0.16], [0, 0.04]],
      seg: 6, phase: 10, at: cupAt, rot: cupRot,
      color: ({ band }) => (band < 2 ? C.podLight : C.podDark),
    });
  }
  // inner glow core of the split pod + rim shards
  em.ico({ r: 0.21, detail: 1, at: [0.275, 0.61, -0.70], scale: [1.0, 0.95, 0.95], color: C.glowAmber });
  const shardN = lod ? 3 : 5;
  for (let i = 0; i < shardN; i += 1) {
    const a = (i / shardN) * Math.PI * 2 + 0.4;
    const bx = cupAt[0] + Math.cos(a) * 0.26, bz = cupAt[2] - 0.36 + Math.sin(a) * 0.14;
    tube(p, [[bx, 0.54 + Math.sin(a) * 0.10, bz], [bx + Math.cos(a) * 0.09, 0.68 + Math.sin(a) * 0.10, bz - 0.14]],
      [0.06, 0.015], 4, i % 2 ? C.podLight : C.chitinPale);
  }

  // emissive seams around the big pods
  const seams = [
    { at: [-0.10, 1.25, 0.05], R: 0.485, rot: [0, 0, 4], seg: 8 },
    { at: [0.66, 0.92, -0.06], R: 0.415, rot: [0, 0, -8], seg: 8 },
  ];
  for (const s of seams) {
    em.ring({ R: s.R, section: rect(0.028, 0.045), seg: s.seg, at: s.at, rot: s.rot, color: C.glowDeep });
  }

  // broken husks on the ground (2)
  const husk = (at, rot, col) => {
    if (!lod) {
      p.lathe({
        profile: [[0, 0], [0.26, 0.03], [0.32, 0.18], [0.24, 0.36], [0.10, 0.44], [0, 0.46]],
        seg: 8, phase: 20, at, rot,
        color: ({ band }) => (band <= 1 ? C.podDark : col),
      });
    } else {
      p.lathe({
        profile: [[0, 0], [0.30, 0.06], [0.28, 0.30], [0, 0.45]],
        seg: 6, phase: 20, at, rot, color: col,
      });
    }
  };
  husk([-0.55, 0.03, 0.56], [92, 25, 10], C.podDark);
  husk([0.62, 0.03, 0.72], [82, -32, -8], C.pod);
  // husk rim teeth
  const teeth = lod
    ? [[-0.42, 0.22, 0.78], [0.50, 0.24, 0.88]]
    : [[-0.42, 0.24, 0.80], [-0.65, 0.20, 0.66], [0.50, 0.26, 0.90], [0.74, 0.20, 0.78]];
  for (const [x, y, z] of teeth) tube(p, [[x, y, z], [x + 0.05, y + 0.12, z + 0.03]], [0.05, 0.012], 4, C.podLight);

  // spreading roots on the ground
  const rootN = lod ? 4 : 8;
  for (let i = 0; i < rootN; i += 1) {
    const a = (i / rootN) * Math.PI * 2 + (lod ? 0.5 : 0.22);
    const rr = 1.13 + (i % 2) * 0.05;
    const ex = Math.cos(a) * rr * 0.95, ez = Math.sin(a) * rr * 0.86;
    const mx = Math.cos(a + 0.25) * (rr * 0.55), mz = Math.sin(a + 0.25) * (rr * 0.55);
    tube(p, [[Math.cos(a) * 0.32, 0.15, Math.sin(a) * 0.32], [mx, 0.09, mz], [ex, 0.045, ez]],
      [0.15, 0.12, 0.055], lod ? 4 : 6, i % 2 ? C.boneDark : C.chitinDark);
    if (!lod) ico(p, 0.14 + r() * 0.03, 0, [mx, 0.10, mz], i % 2 ? C.chitin : C.bone, [1.2, 0.55, 1.1], [0, i * 50, 0]);
  }
  // tendrils holding the pods
  const tendrils = lod
    ? [[[0.25, 0.24, 0.16], [0.48, 0.55, 0.02], [0.58, 0.82, -0.05]], [[-0.22, 0.24, 0.16], [-0.45, 0.50, 0.28], [-0.56, 0.72, 0.30]]]
    : [
      [[0.26, 0.26, 0.18], [0.50, 0.56, 0.04], [0.60, 0.80, -0.04]],
      [[-0.22, 0.28, 0.18], [-0.46, 0.52, 0.28], [-0.58, 0.74, 0.31]],
      [[0.14, 0.36, -0.18], [0.28, 0.72, -0.10], [0.34, 0.86, 0.14]],
      [[-0.02, 0.36, 0.18], [0.10, 0.90, 0.24], [0.18, 1.30, 0.36]],
      [[0.12, 0.34, -0.20], [-0.04, 0.44, -0.50], [-0.28, 0.36, -0.64]],
    ];
  for (const pts of tendrils) tube(p, pts, [0.075, 0.055, 0.03], lod ? 4 : 5, C.chitin);

  // base chitin plates + gouges
  const plates = lod
    ? [[-0.86, 0.20, 0.42, 30]]
    : [[-0.86, 0.20, 0.42, 30], [0.86, 0.18, -0.36, -40], [0.10, 0.12, -0.64, 5], [0.78, 0.14, 0.64, 55]];
  for (const [x, y, z, yaw] of plates) {
    p.extrude({
      poly: [[-0.18, -0.12], [0.18, -0.14], [0.22, 0.08], [0.02, 0.18], [-0.20, 0.08]],
      depth: 0.10, bevel: lod ? 0 : 0.025, at: [x, y, z], rot: [-62, yaw, 0],
      color: ({ n }) => (n[1] > 0.4 ? C.chitinLight : C.chitin),
    });
  }
  if (!lod) {
    for (const [x, y, z] of [[-0.14, 1.30, -0.42], [-0.22, 1.56, -0.30]]) {
      box(p, [0.045, 0.26, 0.035], [x, y, z], C.chitinDeep, [0, 0, 24]);
    }
  }

  setPivotCenter(em);
  fit([p, em], { ground: true, cx: true, cz: true });
  return [p, em];
}

// ===========================================================================
// 3. lair_hive_pillar — 1.4 x 5.0 x 1.4 — twisted chitin pillar
// ===========================================================================
function buildPillar(lod) {
  const p = new Part('lair_hive_pillar');

  // flared root base (r = 0.70)
  p.lathe({
    profile: lod
      ? [[0, 0], [0.70, 0], [0.58, 0.22], [0.40, 0.55], [0.32, 0.85]]
      : [[0, 0], [0.70, 0], [0.66, 0.12], [0.56, 0.26], [0.46, 0.42], [0.38, 0.60], [0.31, 0.85]],
    seg: lod ? 6 : 10, phase: 18,
    color: ({ band }) => (band <= 1 ? C.chitinDeep : band % 2 ? C.chitin : C.chitinLight),
  });
  // root toes
  const toeN = lod ? 3 : 5;
  for (let i = 0; i < toeN; i += 1) {
    const a = (i / toeN) * Math.PI * 2 + 0.35;
    const c = Math.cos(a), s = Math.sin(a);
    tube(p, [[c * 0.56, 0.05, s * 0.56], [c * 0.48, 0.24, s * 0.48], [c * 0.30, 0.58, s * 0.30]],
      [0.15, 0.13, 0.09], lod ? 4 : 6, i % 2 ? C.boneDark : C.chitinDark);
  }
  // dark core column
  p.lathe({
    profile: lod
      ? [[0, 0.5], [0.30, 0.5], [0.29, 2.0], [0.28, 3.4], [0.22, 4.35], [0, 4.35]]
      : [[0, 0.5], [0.30, 0.5], [0.33, 1.0], [0.30, 1.7], [0.32, 2.4], [0.29, 3.1], [0.31, 3.9], [0.22, 4.38], [0, 4.38]],
    seg: lod ? 6 : 10, phase: 30, color: C.chitinDeep,
  });
  // 4 fused twisted stalks spiraling up
  const stalkN = 4;
  const ptsN = lod ? 5 : 7;
  for (let k = 0; k < stalkN; k += 1) {
    const phase = (k / stalkN) * Math.PI * 2 + 0.26;
    const pts = [];
    const rad = [];
    for (let i = 0; i < ptsN; i += 1) {
      const t = i / (ptsN - 1);
      const y = 0.35 + t * 3.95;
      const R = 0.23 + 0.03 * Math.sin(t * Math.PI * 2 + k);
      const a = phase + t * 5.2; // ~300 deg twist
      pts.push([Math.cos(a) * R, y, Math.sin(a) * R]);
      rad.push(0.23 - t * 0.065);
    }
    tube(p, pts, rad, lod ? 6 : 8, k % 2 ? C.chitin : C.chitinLight);
  }
  // ribbed knuckle rings around the shaft
  const knuckles = lod
    ? [[1.05, 0.42], [1.95, 0.39], [2.85, 0.35], [3.70, 0.32]]
    : [[0.95, 0.44], [1.50, 0.42], [2.05, 0.40], [2.60, 0.38], [3.15, 0.35], [3.68, 0.33], [4.08, 0.31]];
  knuckles.forEach(([y, R], i) => {
    p.ring({
      R, section: rect(0.10, 0.095), seg: lod ? 8 : 10, at: [0, y, 0], rot: [i % 2 ? 4 : -4, i * 23, i % 2 ? -3 : 3],
      color: i % 2 ? C.chitinPale : C.chitinLight,
    });
  });
  // overlapping carapace plates spiraling up
  const plateN = lod ? 4 : 8;
  for (let i = 0; i < plateN; i += 1) {
    const t = (i + 0.5) / plateN;
    const y = 0.95 + t * 3.25;
    const a = t * 5.0 + 0.4;
    const R = 0.50 - t * 0.06;
    p.extrude({
      poly: [[-0.22, -0.30], [0.22, -0.28], [0.27, 0.08], [0.10, 0.32], [-0.18, 0.26]],
      depth: 0.13, bevel: lod ? 0 : 0.03,
      at: [Math.cos(a) * R, y, Math.sin(a) * R],
      rot: [6, -a * (180 / Math.PI) + 90, 0],
      color: ({ n }) => (n[1] > 0.2 ? C.chitinLight : C.chitin),
    });
  }
  // jagged broken top crown (hollow) at y 4.26..4.76
  p.ring({
    R: 0.35, seg: lod ? 8 : 10, at: [0, 4.24, 0],
    section: [[-0.12, 0], [0.12, 0], [0.13, 0.28], [0.06, 0.48], [0, 0.32], [-0.07, 0.44], [-0.13, 0.24]],
    color: ({ side, seg }) => (side % 2 ? C.chitinLight : C.chitin),
  });
  // dark hollow plug inside crown
  p.lathe({
    profile: [[0, 4.05], [0.24, 4.05], [0.21, 4.28], [0, 4.30]],
    seg: lod ? 6 : 8, phase: 12, color: C.chitinDeep,
  });
  // jagged crown spikes (top y = 5.0)
  const spikes = lod
    ? [[[0.26, 4.62, 0.12], [0.30, 5.00, 0.16]], [[-0.28, 4.60, -0.10], [-0.24, 4.96, -0.14]], [[0.02, 4.64, -0.30], [0.04, 4.95, -0.34]]]
    : [[[0.27, 4.66, 0.14], [0.31, 5.00, 0.18]], [[-0.29, 4.64, -0.12], [-0.25, 4.97, -0.16]], [[0.04, 4.68, -0.32], [0.06, 4.99, -0.36]], [[-0.10, 4.64, 0.32], [-0.13, 4.93, 0.35]], [[0.32, 4.58, -0.16], [0.38, 4.88, -0.20]]];
  for (const [a, b] of spikes) tube(p, [a, b], [0.085, 0.02], lod ? 4 : 5, C.chitinPale);

  // 2 small side horns
  tube(p, [[0.42, 1.78, -0.10], [0.56, 2.02, -0.15], [0.64, 2.26, -0.18]], [0.11, 0.08, 0.02], lod ? 5 : 6, C.chitinPale);
  tube(p, [[-0.34, 3.05, 0.34], [-0.48, 3.28, 0.44], [-0.56, 3.50, 0.50]], [0.10, 0.075, 0.02], lod ? 5 : 6, C.chitinPale);

  // ground stones near foot
  const stones = lod
    ? [[0.52, 0.12, -0.34, 0.16], [-0.48, 0.12, 0.38, 0.15]]
    : [[0.52, 0.13, -0.34, 0.17], [-0.48, 0.12, 0.38, 0.16], [0.16, 0.10, 0.60, 0.13], [-0.34, 0.10, -0.54, 0.13]];
  for (const [x, y, z, r] of stones) ico(p, r, 0, [x, y, z], C.stoneDark, [1.1, 0.7, 1.0]);
  // claw gouges
  if (!lod) {
    for (const [x, y, z, yaw] of [[0.0, 1.25, -0.455, 4], [0.10, 2.85, -0.43, -10]]) {
      box(p, [0.05, 0.34, 0.04], [x, y, z], C.chitinDeep, [0, yaw, 12]);
    }
  }

  fit([p], { ground: true, cx: true, cz: true });
  return [p];
}

// ===========================================================================
// 4. lair_hive_sac — 1.5 x 1.8 x 1.5 — tripod pedestal + sagging egg sac
// ===========================================================================
function buildSac(lod) {
  const p = new Part('lair_hive_sac');
  const em = new Part('emissive_slot');
  const r = rng(4404);

  // tripod stalks
  const ang = [90, 210, 330];
  for (let i = 0; i < ang.length; i += 1) {
    const a = ang[i] * DEG;
    const c = Math.cos(a), s = Math.sin(a);
    const pts = [[c * 0.64, 0.05, s * 0.64], [c * 0.56, 0.28, s * 0.56], [c * 0.36, 0.52, s * 0.36], [c * 0.22, 0.66, s * 0.22]];
    tube(p, lod ? [pts[0], pts[2], pts[3]] : pts, lod ? [0.12, 0.09, 0.075] : [0.12, 0.11, 0.09, 0.075], lod ? 5 : 7, i === 0 ? C.chitinDark : C.chitin);
    // foot knuckle + toe root
    ico(p, 0.16, 0, [c * 0.60, 0.11, s * 0.60], C.chitinDeep, [1.1, 0.7, 1.1], [0, i * 40, 0]);
    if (!lod) {
      tube(p, [[c * 0.64, 0.07, s * 0.64], [c * 0.72, 0.05, s * 0.72], [c * 0.62, 0.04, s * 0.62 + 0.14 * (i % 2 ? 1 : -1)]], [0.07, 0.055, 0.035], 4, C.boneDark);
    }
  }
  // chitin plates wrapping the tripod
  const plateA = lod ? [1] : [0, 1, 2];
  for (const i of plateA) {
    const a = ang[i] * DEG;
    const c = Math.cos(a), s = Math.sin(a);
    p.extrude({
      poly: [[-0.20, -0.18], [0.20, -0.16], [0.23, 0.06], [0.05, 0.24], [-0.19, 0.14]],
      depth: 0.09, bevel: lod ? 0 : 0.025, at: [c * 0.44, 0.33, s * 0.44],
      rot: [-8, -a * (180 / Math.PI) - 90, 0],
      color: ({ n }) => (n[1] > 0.3 ? C.chitinLight : C.chitin),
    });
  }

  // main sagging sac (y 0.47..1.69)
  if (!lod) {
    p.lathe({
      profile: [[0, -0.61], [0.26, -0.59], [0.40, -0.44], [0.46, -0.20], [0.44, 0.06], [0.36, 0.32], [0.22, 0.52], [0.08, 0.60], [0, 0.61]],
      seg: 10, phase: 12, at: [0, 1.08, 0], scale: [1, 1, 0.96],
      color: ({ band }) => (band <= 1 || band >= 6 ? C.podDark : band % 2 ? C.pod : C.podLight),
    });
  } else {
    p.lathe({
      profile: [[0, -0.61], [0.36, -0.50], [0.46, -0.16], [0.42, 0.18], [0.24, 0.48], [0, 0.61]],
      seg: 8, phase: 12, at: [0, 1.08, 0], scale: [1, 1, 0.96],
      color: ({ band }) => (band <= 1 || band >= 4 ? C.podDark : C.pod),
    });
  }
  // 2 overlapping lobes
  const lobes = [
    { at: [0.20, 0.92, -0.15], sc: [0.34, 0.38, 0.30], col: C.podLight },
    { at: [-0.20, 1.22, 0.14], sc: [0.30, 0.34, 0.28], col: C.pod },
  ];
  for (const l of lobes) ico(p, 1, lod ? 0 : 1, l.at, l.col, l.sc, [0, 20, 0]);
  // small warts
  if (!lod) {
    for (const [x, y, z, rr] of [[-0.30, 0.84, -0.20, 0.09], [0.32, 1.28, 0.10, 0.08], [0.02, 1.46, -0.22, 0.075], [-0.18, 1.50, 0.18, 0.07]]) {
      ico(p, rr, 0, [x, y, z], C.podDark, [1, 1, 1]);
    }
  }

  // chitin cradle collar + claw fingers
  p.ring({
    R: 0.42, section: rect(0.07, 0.09), seg: lod ? 6 : 10, at: [0, 0.56, 0],
    color: ({ side }) => (side % 2 ? C.chitinLight : C.chitinDark),
  });
  const clawN = lod ? 2 : 3;
  for (let i = 0; i < clawN; i += 1) {
    const a = (i / clawN) * Math.PI * 2 + 0.5;
    const c = Math.cos(a), s = Math.sin(a);
    tube(p, [[c * 0.40, 0.54, s * 0.40], [c * 0.46, 0.70, s * 0.46], [c * 0.38, 0.82, s * 0.38]], [0.075, 0.065, 0.03], lod ? 4 : 5, C.chitinPale);
  }

  // 2 auxiliary sacs on root mounds
  const aux = [
    { at: [-0.50, 0.28, 0.40], r: 0.20, h: 0.44 },
    { at: [0.52, 0.26, 0.38], r: 0.19, h: 0.40 },
  ];
  for (const d of aux) {
    if (!lod) pod(p, { at: d.at, r: d.r, h: d.h, seg: 8, cols: [C.pod, C.podLight] });
    else podLite(p, { at: d.at, r: d.r, h: d.h, seg: 6, cols: [C.pod, C.podLight] });
    ico(p, d.r * 1.05, 0, [d.at[0], 0.07, d.at[2]], C.chitinDark, [1.3, 0.5, 1.25]);
  }

  // emissive amber veins on the sac + crown knot
  const veins = lod
    ? [
      [[0.0, 0.56, -0.24], [0.04, 0.88, -0.44], [-0.02, 1.28, -0.38], [0.02, 1.60, -0.14]],
      [[0.32, 0.66, -0.16], [0.42, 0.98, -0.10], [0.28, 1.36, -0.04], [0.06, 1.60, -0.02]],
    ]
    : [
      [[-0.08, 0.52, -0.26], [0.04, 0.75, -0.45], [0.0, 1.02, -0.47], [-0.05, 1.28, -0.38], [0.02, 1.52, -0.22], [0.0, 1.66, -0.10]],
      [[0.30, 0.62, -0.20], [0.44, 0.88, -0.14], [0.40, 1.16, -0.10], [0.26, 1.40, -0.05], [0.06, 1.60, -0.02]],
      [[-0.28, 0.66, -0.18], [-0.42, 0.90, -0.12], [-0.38, 1.24, -0.08], [-0.20, 1.48, -0.06]],
    ];
  for (const v of veins) {
    const radii = v.map((_, i) => (i === v.length - 1 ? 0.02 : 0.045));
    tube(em, v, radii, lod ? 3 : 4, C.glowAmber);
  }
  em.ico({ r: 0.07, detail: 0, at: [0.02, 1.69, -0.01], color: C.glowDeep });

  // drips at base + hanging mini drips
  const dripN = lod ? 2 : 4;
  for (let i = 0; i < dripN; i += 1) {
    const a = (i / dripN) * Math.PI * 2 + 1.1;
    const x = Math.cos(a) * 0.56, z = Math.sin(a) * 0.56;
    tube(p, [[x, 0.36, z], [x * 1.02, 0.22, z * 1.02], [x * 1.04, 0.08, z * 1.04]], [0.05, 0.035, 0.055], lod ? 4 : 5, C.resin);
    ico(p, 0.09, 0, [x * 1.06, 0.045, z * 1.06], C.linenDark, [1.2, 0.45, 1.1]);
  }
  // hanging drip from main sac bottom
  tube(p, [[0.10, 0.50, -0.14], [0.11, 0.36, -0.15], [0.10, 0.24, -0.15]], [0.05, 0.035, 0.06], lod ? 4 : 5, C.resin);
  if (!lod) ico(p, 0.08, 0, [0.10, 0.17, -0.15], C.linen, [1, 1.15, 1]);
  // gouges on feed stalks
  if (!lod) {
    for (const [x, y, z] of [[0.38, 0.30, 0.28], [-0.36, 0.34, 0.30]]) box(p, [0.04, 0.20, 0.035], [x, y, z], C.chitinDeep, [0, 30, 15]);
  }

  setPivotCenter(em);
  fit([p, em], { ground: true, cx: true, cz: true });
  return [p, em];
}

// ===========================================================================
// 5. lair_hive_ribcage_arch — 4.2 x 3.8 x 1.6
// ===========================================================================
function buildRibcageArch(lod) {
  const p = new Part('lair_hive_ribcage_arch');

  // two base mounds at x = ±1.72 (outer edge 2.10)
  for (const s of [-1, 1]) {
    p.lathe({
      profile: lod
        ? [[0, 0], [0.38, 0], [0.32, 0.28], [0.16, 0.52], [0, 0.58]]
        : [[0, 0], [0.38, 0], [0.37, 0.14], [0.32, 0.30], [0.24, 0.44], [0.13, 0.54], [0, 0.58]],
      seg: lod ? 6 : 10, phase: 20, at: [s * 1.72, 0, 0],
      color: ({ band }) => (band <= 1 ? C.stoneDark : band % 2 ? C.stone : C.chitin),
    });
  }
  // mound rubble stones
  const rubble = lod
    ? [[-1.58, 0.14, -0.58, 0.20], [1.60, 0.14, 0.56, 0.22], [-1.96, 0.16, 0.48, 0.22], [1.96, 0.15, -0.46, 0.20]]
    : [[-1.58, 0.15, -0.58, 0.21], [1.60, 0.15, 0.56, 0.23], [-1.96, 0.17, 0.48, 0.23], [1.95, 0.16, -0.46, 0.21], [-1.52, 0.12, 0.62, 0.16], [1.50, 0.12, -0.64, 0.17], [-2.0, 0.10, -0.20, 0.14], [1.98, 0.10, 0.22, 0.14]];
  rubble.forEach(([x, y, z, r], i) => ico(p, r, 0, [x, y, z], i % 2 ? C.stone : C.stoneDark, [1.1, 0.72, 1.05], [0, i * 33, 0]));

  // spine beam (top ~3.76) from x -1.5 to 1.5
  const spine = [[-1.50, 3.16, 0], [-0.82, 3.40, 0], [0.0, 3.48, 0], [0.82, 3.40, 0], [1.50, 3.16, 0]];
  const spineR = [0.24, 0.27, 0.28, 0.27, 0.24];
  tube(p, lod ? [spine[0], spine[1], spine[2], spine[3], spine[4]] : spine,
    lod ? spineR : spineR, lod ? 6 : 8, C.chitin);
  // spine chitin blade fins
  const fins = lod ? [0.0] : [-0.9, -0.35, 0.35, 0.9];
  for (const x of fins) {
    const yc = 3.44 - Math.abs(x) * 0.16;
    p.extrude({
      poly: [[-0.16, -0.16], [0.16, -0.16], [0.20, 0.10], [0.0, 0.34], [-0.20, 0.10]],
      depth: 0.16, bevel: lod ? 0 : 0.03, at: [x, yc, 0], rot: [0, 90, 0],
      color: ({ n }) => (n[0] > 0.3 ? C.chitinLight : C.chitinPale),
    });
  }
  // vertebrae bumps + dorsal spikes (top y <= 3.8)
  const verte = lod ? [[-0.8, 3.40], [0.0, 3.48], [0.8, 3.40]] : [[-1.2, 3.26], [-0.8, 3.40], [-0.4, 3.45], [0.0, 3.48], [0.4, 3.45], [0.8, 3.40], [1.2, 3.26]];
  verte.forEach(([x, y], i) => ico(p, 0.21, 0, [x, y + 0.02, 0], i % 2 ? C.chitinLight : C.chitin, [1.15, 0.8, 1.0], [0, i * 20, 0]));
  const dspikes = lod ? [[-0.25, 3.62, 3.80], [0.35, 3.58, 3.78]] :
    [[-0.75, 3.52, 3.72], [-0.18, 3.64, 3.80], [0.38, 3.58, 3.77], [0.95, 3.38, 3.62]];
  for (const [x, y, ty] of dspikes) tube(p, [[x, y, 0], [x + 0.04, (y + ty) / 2, 0.04], [x + 0.08, ty, 0.06]], [0.10, 0.07, 0.02], lod ? 4 : 5, C.chitinPale);

  // 7 ribs (4 from left mound, 3 from right; one short/broken)
  const ribs = [
    // left side
    { pts: [[-1.72, 0.34, -0.40], [-1.80, 1.22, -0.50], [-1.63, 2.30, -0.44], [-1.28, 3.14, -0.28], [-0.98, 3.50, -0.12]], break: false },
    { pts: [[-1.72, 0.42, -0.14], [-1.83, 1.38, -0.16], [-1.63, 2.50, -0.14], [-1.20, 3.30, -0.10], [-0.66, 3.56, -0.04]], break: false },
    { pts: [[-1.72, 0.46, 0.12], [-1.81, 1.14, 0.15], [-1.70, 1.78, 0.11], [-1.52, 2.12, 0.07]], break: true },
    { pts: [[-1.72, 0.40, 0.36], [-1.78, 1.28, 0.42], [-1.59, 2.32, 0.34], [-1.22, 3.12, 0.20], [-0.84, 3.48, 0.10]], break: false },
    // right side
    { pts: [[1.72, 0.36, -0.38], [1.82, 1.26, -0.44], [1.64, 2.38, -0.32], [1.30, 3.20, -0.16], [0.94, 3.52, -0.08]], break: false },
    { pts: [[1.72, 0.42, -0.02], [1.80, 1.40, -0.02], [1.58, 2.54, 0.0], [1.16, 3.34, 0.02], [0.62, 3.56, 0.02]], break: false },
    { pts: [[1.72, 0.40, 0.34], [1.80, 1.24, 0.38], [1.60, 2.32, 0.30], [1.22, 3.10, 0.18], [0.86, 3.46, 0.10]], break: false },
  ];
  for (const rib of ribs) {
    const src = lod && !rib.break ? rib.pts.filter((_, i) => i !== 1 || false) : rib.pts;
    const pts = lod ? (rib.break ? [src[0], src[2], src[3]] : [rib.pts[0], rib.pts[2], rib.pts[3], rib.pts[4]]) : src;
    const radii = lod
      ? pts.map((_, i) => (rib.break ? 0.16 - i * 0.04 : i === pts.length - 1 ? 0.10 : 0.165))
      : (rib.break ? [0.17, 0.15, 0.10, 0.05] : [0.16, 0.175, 0.155, 0.125, 0.10]);
    tube(p, pts, radii, lod ? 6 : 8, rib.break ? C.chitinLight : C.chitin);
    if (!lod && !rib.break) {
      // knuckle lump mid-rib
      const mid = rib.pts[2];
      ico(p, 0.215, 0, [mid[0], mid[1], mid[2]], C.chitinPale, [1.0, 1.25, 1.0]);
    } else if (lod && !rib.break) {
      const mid = rib.pts[2];
      ico(p, 0.20, 0, [mid[0], mid[1], mid[2]], C.chitinPale, [1.0, 1.2, 1.0]);
    }
  }
  // secondary short inner ribs
  const secRibs = lod
    ? [[[-1.66, 0.50, 0.02], [-1.62, 1.25, 0.0], [-1.30, 1.95, 0.0]], [[1.66, 0.50, -0.20], [1.64, 1.22, -0.18], [1.34, 1.92, -0.10]]]
    : [
      [[-1.66, 0.48, 0.02], [-1.64, 1.22, 0.0], [-1.48, 1.86, 0.0], [-1.28, 2.32, 0.0]],
      [[1.66, 0.48, -0.20], [1.66, 1.20, -0.20], [1.52, 1.84, -0.16], [1.32, 2.30, -0.10]],
      [[-1.60, 0.50, -0.52], [-1.56, 1.12, -0.58], [-1.36, 1.66, -0.52], [-1.16, 2.06, -0.46]],
      [[1.60, 0.50, 0.52], [1.56, 1.10, 0.56], [1.38, 1.60, 0.50], [1.18, 2.0, 0.44]],
    ];
  for (const pts of secRibs) tube(p, pts, pts.map((_, i) => 0.11 - i * 0.022), lod ? 4 : 6, C.chitinLight);

  // crown carapace shield at z = -0.44 and back layer
  p.extrude({
    poly: [[-0.42, -0.34], [0.42, -0.34], [0.50, 0.06], [0.28, 0.38], [0, 0.50], [-0.28, 0.38], [-0.50, 0.06]],
    depth: 0.20, bevel: lod ? 0 : 0.04, at: [0, 3.20, -0.42],
    color: ({ n }) => (n[2] < -0.7 ? C.chitin : C.chitinLight),
  });
  if (!lod) {
    p.extrude({
      poly: [[-0.32, -0.26], [0.32, -0.26], [0.38, 0.06], [0.16, 0.32], [0, 0.38], [-0.16, 0.32], [-0.38, 0.06]],
      depth: 0.16, bevel: 0.03, at: [0.02, 3.24, -0.54],
      color: ({ n }) => (n[2] < -0.7 ? C.chitinLight : C.chitinPale),
    });
    p.extrude({
      poly: [[-0.34, -0.24], [0.34, -0.24], [0.38, 0.08], [0.14, 0.34], [-0.16, 0.30], [-0.38, 0.06]],
      depth: 0.14, bevel: 0.03, at: [-0.04, 3.16, 0.38],
      color: ({ n }) => (n[2] > 0.7 ? C.chitinLight : C.chitin),
    });
  }
  // crown horn to y = 3.8
  tube(p, [[0.0, 3.56, -0.42], [0.02, 3.70, -0.46], [0.05, 3.80, -0.48]], [0.10, 0.06, 0.015], lod ? 4 : 5, C.chitinPale);

  // mound outer plates (front + back)
  const mplates = lod
    ? [[-1.78, 0.42, -0.32, 40]]
    : [[-1.78, 0.42, -0.32, 40], [1.78, 0.42, -0.32, -40], [-1.80, 0.44, 0.32, 140], [1.80, 0.44, 0.32, -140]];
  for (const [x, y, z, yaw] of mplates) {
    p.extrude({
      poly: [[-0.26, -0.22], [0.26, -0.22], [0.30, 0.06], [0.08, 0.28], [-0.24, 0.16]],
      depth: 0.12, bevel: 0.03, at: [x, y, z], rot: [0, yaw, 0],
      color: ({ n }) => (Math.abs(n[2]) > 0.6 ? C.chitinLight : C.chitin),
    });
  }
  // root tubes from mounds along ground
  const roots = lod
    ? [[-1.72, 0.10, 0.24, -1.90, 0.06, 0.66], [1.72, 0.10, -0.24, 1.90, 0.06, -0.66]]
    : [[-1.72, 0.11, 0.24, -1.92, 0.06, 0.68], [1.72, 0.11, -0.24, 1.92, 0.06, -0.68], [-1.70, 0.11, -0.30, -1.54, 0.06, -0.72], [1.70, 0.11, 0.30, 1.56, 0.06, 0.72]];
  for (const [x0, y0, z0, x1, y1, z1] of roots) {
    tube(p, [[x0, y0, z0], [(x0 + x1) / 2, 0.08, (z0 + z1) / 2], [x1, y1, z1]], [0.10, 0.08, 0.04], lod ? 4 : 5, C.boneDark);
  }

  // hanging resin strands (closed tubes with bulbs)
  const strands = lod
    ? [[-0.85, 3.22, -0.18, 2.55], [-0.15, 3.38, 0.22, 2.40], [0.55, 3.30, -0.10, 2.62], [1.02, 3.14, 0.26, 2.58]]
    : [[-1.18, 3.06, -0.20, 2.42], [-0.85, 3.24, -0.16, 2.66], [-0.42, 3.38, 0.18, 2.34], [-0.08, 3.40, -0.06, 2.72], [0.34, 3.38, 0.24, 2.45], [0.72, 3.30, -0.14, 2.60], [1.12, 3.08, 0.16, 2.86]];
  for (const [x, ty, z, by] of strands) {
    tube(p, [[x, ty, z], [x + 0.04, (ty + by) / 2, z + 0.03], [x - 0.02, by, z - 0.02]], [0.05, 0.038, 0.03], lod ? 4 : 5, C.resin);
    if (!lod) ico(p, 0.075, 0, [x - 0.02, by - 0.02, z - 0.02], C.linen, [1, 1.2, 1]);
  }
  // gouges
  if (!lod) {
    for (const [x, y, z] of [[-1.70, 0.72, -0.30], [1.74, 0.86, -0.28], [-0.9, 3.30, -0.24]]) box(p, [0.05, 0.24, 0.04], [x, y, z], C.chitinDeep, [0, 0, 22]);
  }

  fit([p], { ground: true, cx: true, cz: true });
  return [p];
}

// ===========================================================================
// 6. lair_hive_defender_throne — 2.6 x 2.8 x 2.2
// ===========================================================================
function buildThrone(lod) {
  const p = new Part('lair_hive_defender_throne');
  const bv = (size, at, color, rot = [0, 0, 0]) => p.box({ size, at, rot, bevel: lod ? 0 : 0.035, color });

  // 2-step base
  bv([2.30, 0.22, 1.85], [0, 0.11, -0.05], C.stoneDark);
  bv([1.92, 0.22, 1.50], [0, 0.33, 0.02], C.chitinDark);
  // corner stone blocks + step trim
  const blocks = lod ? [[-1.0, 0.07, -0.78], [1.0, 0.07, -0.78], [-1.0, 0.07, 0.72], [1.0, 0.07, 0.72]] :
    [[-1.0, 0.07, -0.78], [1.0, 0.07, -0.78], [-1.0, 0.07, 0.72], [1.0, 0.07, 0.72], [-0.86, 0.29, -0.62], [0.86, 0.29, -0.62]];
  for (const [x, y, z] of blocks) bv([0.32, 0.16, 0.30], [x, y, z], C.stone);
  // seat pedestal + cushion
  bv([1.15, 0.32, 0.90], [0, 0.60, -0.05], C.chitin);
  bv([1.25, 0.18, 1.00], [0, 0.85, -0.10], C.linenDark);
  if (!lod) {
    bv([1.30, 0.07, 1.04], [0, 0.74, -0.10], C.chitinPale);
    for (const s of [-1, 1]) bv([0.16, 0.30, 0.86], [s * 0.60, 0.64, -0.08], C.chitinLight);
  }

  // tall carapace backrest (top 2.42)
  p.extrude({
    poly: [[-0.74, 0.52], [-0.68, 1.35], [-0.78, 2.02], [-0.40, 2.32], [0, 2.40], [0.40, 2.32], [0.78, 2.02], [0.68, 1.35], [0.74, 0.52]],
    depth: lod ? 0.22 : 0.26, bevel: lod ? 0 : 0.05, at: [0, 0, 0.45],
    color: ({ n }) => (n[2] < -0.6 ? C.chitin : C.chitinLight),
  });
  // backrest vertical ribs (front face z ~ 0.31)
  const ribs = lod ? [[-0.46, 0.34], [0, 0.32], [0.46, 0.34]] : [[-0.44, 0.32], [0, 0.31], [0.44, 0.32]];
  for (const [x, z] of ribs) {
    tube(p, [[x, 0.62, z], [x * 0.94, 1.45, z - 0.02], [x * 0.72, 2.22, z + 0.02]], [0.075, 0.085, 0.05], lod ? 4 : 6, C.chitinPale);
  }
  // backrest side rims
  if (!lod) {
    for (const s of [-1, 1]) {
      tube(p, [[s * 0.72, 0.62, 0.40], [s * 0.76, 1.4, 0.38], [s * 0.70, 2.08, 0.38]], [0.06, 0.07, 0.05], 5, C.chitinDark);
    }
  }
  // backrest horns
  for (const s of [-1, 1]) {
    tube(p, [[s * 0.52, 2.22, 0.45], [s * 0.82, 2.44, 0.43], [s * 1.00, 2.66, 0.38]], [0.14, 0.095, 0.02], lod ? 5 : 6, C.chitinPale);
    tube(p, [[s * 0.20, 2.34, 0.45], [s * 0.28, 2.52, 0.44], [s * 0.34, 2.66, 0.42]], [0.085, 0.055, 0.015], lod ? 4 : 5, C.chitinPale);
  }
  // backrest fin plates on the back (+Z)
  const fins = lod ? [0.34, 0.64] : [0.28, 0.58, 0.70];
  for (let i = 0; i < fins.length; i += 1) {
    const y = fins[i];
    p.extrude({
      poly: [[-0.16, -0.18], [0.16, -0.18], [0.20, 0.10], [0.02, 0.30], [-0.18, 0.12]],
      depth: 0.13, bevel: lod ? 0 : 0.03, at: [(i - 1) * 0.34 * (lod ? 1 : 0.8), y + 1.1, 0.60],
      color: ({ n }) => (n[2] > 0.3 ? C.chitinLight : C.chitinDark),
    });
  }
  // shoulder carapace plates
  if (!lod) {
    for (const s of [-1, 1]) {
      p.extrude({
        poly: [[-0.22, -0.26], [0.22, -0.24], [0.28, 0.08], [0.06, 0.30], [-0.24, 0.16]],
        depth: 0.12, bevel: 0.03, at: [s * 0.78, 1.35, 0.36], rot: [0, s * 42, 0],
        color: ({ n }) => (Math.abs(n[2]) > 0.5 ? C.chitinLight : C.chitin),
      });
    }
  }

  // claw armrests
  for (const s of [-1, 1]) {
    tube(p, [[s * 0.64, 1.04, 0.42], [s * 0.78, 1.13, 0.0], [s * 0.74, 1.07, -0.48]], [0.085, 0.095, 0.08], lod ? 4 : 6, C.chitin);
    tube(p, [[s * 0.62, 0.86, -0.22], [s * 0.71, 1.03, -0.18]], [0.07, 0.06], lod ? 4 : 5, C.chitinDark);
    const claws = lod
      ? [[[s * 0.74, 1.06, -0.46], [s * 0.80, 0.94, -0.72]], [[s * 0.68, 1.02, -0.48], [s * 0.64, 0.96, -0.68]]]
      : [[[s * 0.76, 1.06, -0.46], [s * 0.84, 1.00, -0.64], [s * 0.82, 0.90, -0.78]],
        [[s * 0.74, 1.04, -0.48], [s * 0.74, 0.96, -0.68], [s * 0.72, 0.88, -0.80]],
        [[s * 0.66, 1.04, -0.48], [s * 0.60, 0.98, -0.64], [s * 0.58, 0.92, -0.74]]];
    for (const pts of claws) {
      tube(p, lod ? [[pts[0][0], pts[0][1], pts[0][2]], [pts[1][0] - s * 0.02, (pts[1][1] - 0.04), pts[1][2] - 0.08], [pts[1][0] - s * 0.04, 0.92, -0.78]] : pts,
        lod ? [0.05, 0.04, 0.02] : [0.05, 0.036, 0.022], lod ? 4 : 5, C.chitinPale);
    }
  }

  // side spike ornaments (tips at x = ±1.30)
  const sideSpikes = [[-1, 0.14, -0.62], [1, 0.14, -0.62], [-1, 0.14, 0.52], [1, 0.14, 0.52]];
  for (const [s, y, z] of sideSpikes) {
    tube(p, [[s * 1.04, y, z], [s * 1.18, y + 0.26, z + 0.05], [s * 1.30, y + 0.52, z + 0.08]], [0.11, 0.075, 0.02], lod ? 4 : 5, C.chitinPale);
  }
  if (!lod) {
    for (const s of [-1, 1]) tube(p, [[s * 0.94, 0.44, -0.72], [s * 1.02, 0.56, -0.86], [s * 1.08, 0.70, -0.94]], [0.075, 0.05, 0.015], 5, C.bone);
  }

  // rear banner pole (top y = 2.80)
  tube(p, [[0.92, 0.02, 0.92], [0.90, 1.4, 0.84], [0.86, 2.78, 0.80]], [0.07, 0.06, 0.055], lod ? 5 : 7, C.bone);
  tube(p, [[0.86, 2.74, 0.80], [0.84, 2.80, 0.79]], [0.06, 0.03], lod ? 4 : 5, C.brass);
  for (const [x, z] of [[0.92, 0.92], [0.75, 0.74]]) ico(p, 0.13, 0, [x, 0.07, z], C.stoneDark, [1.1, 0.75, 1.1]);
  // crossbar
  tube(p, [[0.90, 2.50, 0.80], [-0.34, 2.56, 0.82]], [0.055, 0.05], lod ? 4 : 6, C.boneDark);
  ico(p, 0.085, 0, [-0.34, 2.56, 0.82], C.brass, [1, 1.2, 1]);
  // rope wraps at pole/crossbar joint
  p.ring({ R: 0.085, section: rect(0.028, 0.055), seg: lod ? 6 : 8, at: [0.88, 2.52, 0.80], color: C.linenDark });
  if (!lod) p.ring({ R: 0.085, section: rect(0.028, 0.05), seg: 8, at: [0.87, 2.58, 0.80], rot: [20, 0, 12], color: C.linenDark });

  // torn linen banner at z = 0.72 (front face toward -Z)
  const bannerPoly = [
    [-0.22, 2.46], [0.72, 2.46], [0.70, 1.85], [0.64, 1.34], [0.48, 1.22], [0.38, 1.38],
    [0.24, 1.16], [0.10, 1.32], [-0.02, 1.18], [-0.14, 1.36], [-0.20, 1.90],
  ];
  const poly = lod ? bannerPoly.filter((_, i) => i !== 5 && i !== 9) : bannerPoly;
  p.extrude({ poly, depth: 0.055, bevel: lod ? 0 : 0.015, at: [0, 0, 0.72], color: C.linen });
  // teal top band
  p.box({ size: [0.93, 0.19, 0.065], at: [0.25, 2.36, 0.72], bevel: lod ? 0 : 0.015, color: C.chitin });
  // hanging loops to the crossbar
  for (const x of [0.05, 0.55]) {
    tube(p, [[x, 2.50, 0.77], [x, 2.44, 0.73]], [0.022, 0.022], 4, C.linenDark);
  }
  // amber bug-claw pictogram (no letters): body diamond + two pincers
  const pz = 0.748;
  const pzBack = 0.752;
  const picCol = C.brass;
  p.box({ size: [0.15, 0.15, 0.035], at: [0.25, 1.86, pz - 0.006], rot: [0, 0, 45], color: picCol });
  for (const s of [-1, 1]) {
    p.box({ size: [0.20, 0.055, 0.035], at: [0.25 + s * 0.19, 1.95, pz - 0.006], rot: [0, 0, s * 38], color: picCol });
    p.box({ size: [0.16, 0.05, 0.035], at: [0.25 + s * 0.23, 1.77, pz - 0.006], rot: [0, 0, -s * 42], color: picCol });
    if (!lod) p.box({ size: [0.09, 0.045, 0.035], at: [0.25 + s * 0.09, 1.68, pzBack - 0.006], rot: [0, 0, s * 55], color: picCol });
  }
  if (!lod) {
    // small cloth patch / stitched tear
    p.box({ size: [0.16, 0.13, 0.02], at: [0.10, 1.48, 0.756], rot: [0, 0, 12], color: C.linenDark });
    for (const x of [0.06, 0.56]) p.box({ size: [0.035, 0.035, 0.03], at: [x, 2.44, 0.752], color: C.brassDark });
  }

  // gouges on base front, rivets
  if (!lod) {
    for (const [x, y, z] of [[-0.5, 0.12, -0.98], [0.45, 0.30, -0.76], [0.0, 0.12, -0.98]]) {
      box(p, [0.18, 0.035, 0.03], [x, y, z], C.chitinDeep, [0, 0, 25]);
    }
    for (const s of [-1, 1]) box(p, [0.05, 0.05, 0.05], [s * 0.56, 0.42, -0.74], C.brass);
  }

  fit([p], { ground: true, cx: true, cz: true });
  return [p];
}

// ===========================================================================
// 7. trophy_hive_heart — 1.0 x 1.2 x 0.9 — chitin rib cage cradling glowing heart
// ===========================================================================
function buildTrophyHeart(lod) {
  const p = new Part('trophy_hive_heart');
  const em = new Part('emissive_slot');
  const bv = (size, at, color, rot = [0, 0, 0]) => p.box({ size, at, rot, bevel: lod ? 0 : 0.025, color });

  // stone plinth (3 steps)
  bv([0.92, 0.16, 0.84], [0, 0.08, 0], C.stoneDark);
  bv([0.72, 0.14, 0.68], [0, 0.23, 0], C.stone);
  bv([0.60, 0.12, 0.58], [0, 0.36, 0], C.stoneLight);
  // corner base blocks (width to 1.0, depth to 0.9)
  const corners = lod ? [[-0.43, 0.07, -0.37], [0.43, 0.07, 0.37]] :
    [[-0.43, 0.07, -0.37], [0.43, 0.07, -0.37], [-0.43, 0.07, 0.37], [0.43, 0.07, 0.37]];
  for (const [x, y, z] of corners) {
    p.box({ size: [0.14, 0.16, 0.16], at: [x, y, z], bevel: lod ? 0 : 0.02, color: C.stone });
  }
  // rough chips at base
  const chips = lod ? [[-0.40, 0.05, 0.30, 0.11], [0.34, 0.05, -0.38, 0.10]] :
    [[-0.40, 0.05, 0.30, 0.11], [0.34, 0.05, -0.38, 0.10], [0.44, 0.06, 0.14, 0.09], [-0.34, 0.05, -0.40, 0.085]];
  for (const [x, y, z, r] of chips) ico(p, r, 0, [x, y, z], C.stoneDark, [1.15, 0.65, 1.05], [0, 30, 0]);

  // brass plaque + pictogram on front (-Z)
  p.box({ size: [0.40, 0.16, 0.04], at: [0, 0.235, -0.35], bevel: lod ? 0 : 0.01, color: C.brass });
  if (!lod) {
    // plaque frame trim
    for (const s of [-1, 1]) {
      box(p, [0.025, 0.19, 0.03], [s * 0.215, 0.235, -0.352], C.brassDark);
    }
    box(p, [0.46, 0.025, 0.03], [0, 0.33, -0.352], C.brassDark);
    box(p, [0.46, 0.025, 0.03], [0, 0.14, -0.352], C.brassDark);
  }
  // pictogram: heart-claw mark (3 pieces)
  box(p, [0.085, 0.085, 0.022], [0, 0.245, -0.374], C.chitinDeep, [0, 0, 45]);
  for (const s of [-1, 1]) {
    box(p, [0.10, 0.03, 0.022], [s * 0.075, 0.285, -0.374], C.chitinDeep, [0, 0, s * 40]);
    if (!lod) box(p, [0.08, 0.026, 0.022], [s * 0.065, 0.192, -0.374], C.chitinDeep, [0, 0, -s * 38]);
  }

  // chitin collar ring on plinth top + collar spikes
  p.ring({
    R: 0.255, section: [[-0.06, -0.05], [0.06, -0.05], [0.085, 0.0], [0.06, 0.075], [-0.06, 0.075]],
    seg: lod ? 6 : 8, at: [0, 0.455, 0.01],
    color: ({ side }) => (side % 2 ? C.chitinLight : C.chitin),
  });
  const cspikes = lod ? [[0.24, 0.50, 0.10], [-0.24, 0.50, 0.10]] :
    [[0.24, 0.50, 0.10], [-0.24, 0.50, 0.10], [0.10, 0.50, 0.24], [-0.10, 0.50, 0.24]];
  for (const [x, y, z] of cspikes) tube(p, [[x, y, z], [x * 1.12, y + 0.10, z * 1.12]], [0.045, 0.012], lod ? 3 : 4, C.chitinPale);

  // chitin rib cage (6 curved ribs around heart) + 2 broken stubs
  const ribN = 6;
  for (let i = 0; i < ribN; i += 1) {
    const a = (i / ribN) * Math.PI * 2 + Math.PI / 6;
    const c = Math.cos(a), s = Math.sin(a);
    const pts = [
      [c * 0.28, 0.47, s * 0.28 + 0.01],
      [c * 0.35, 0.63, s * 0.35 + 0.01],
      [c * 0.36, 0.82, s * 0.36 + 0.01],
      [c * 0.24, 0.98, s * 0.24 + 0.01],
      [c * 0.08, 1.07, s * 0.08 + 0.01],
    ];
    const lite = [[pts[0], pts[2], pts[3]], [pts[0], pts[1], pts[3]]];
    const use = lod ? lite[0] : pts;
    tube(p, use, lod ? [0.055, 0.05, 0.03] : [0.05, 0.058, 0.055, 0.045, 0.028], lod ? 4 : 5, i % 2 ? C.chitin : C.chitinLight);
    if (!lod) ico(p, 0.075, 0, [pts[2][0], pts[2][1], pts[2][2]], C.chitinPale, [1.0, 1.3, 1.0]);
  }
  for (const a of [0.0, 190]) {
    const c = Math.cos(a * DEG), s = Math.sin(a * DEG);
    const pts = [[c * 0.28, 0.46, s * 0.28 + 0.01], [c * 0.34, 0.56, s * 0.34 + 0.01], [c * 0.33, 0.66, s * 0.33 + 0.01]];
    tube(p, lod ? [pts[0], pts[2]] : pts, lod ? [0.055, 0.025] : [0.055, 0.05, 0.025], lod ? 4 : 5, C.chitinLight);
  }
  // dorsal crest fin behind heart reaching y = 1.20
  p.extrude({
    poly: [[-0.15, 0.54], [0.15, 0.54], [0.13, 0.88], [0.06, 1.07], [0, 1.20], [-0.07, 1.05], [-0.13, 0.88]],
    depth: lod ? 0.08 : 0.11, bevel: lod ? 0 : 0.02, at: [0, 0, 0.17],
    color: ({ n }) => (n[2] > 0.4 ? C.chitinDark : C.chitin),
  });
  if (!lod) {
    // side chitin plates flanking collar
    for (const s of [-1, 1]) {
      p.extrude({
        poly: [[-0.12, -0.16], [0.12, -0.14], [0.16, 0.06], [0.02, 0.20], [-0.14, 0.10]],
        depth: 0.08, bevel: 0.02, at: [s * 0.30, 0.42, 0.02], rot: [0, s * 55, 0],
        color: ({ n }) => (Math.abs(n[2]) > 0.5 ? C.chitinLight : C.chitin),
      });
    }
  }

  // emissive heart: 2 top lobes + down point + glow seam ring
  const hy = 0.80;
  em.ico({ r: 0.17, detail: lod ? 1 : 1, at: [-0.105, hy + 0.06, 0.01], scale: [1.02, 1.0, 0.94], color: C.glowAmber });
  em.ico({ r: 0.17, detail: 1, at: [0.105, hy + 0.06, 0.01], scale: [1.02, 1.0, 0.94], color: C.glowRose });
  em.tube({
    points: [[0, hy - 0.02, 0.01], [0, hy - 0.14, 0.01], [0, 0.57, 0.01]],
    radii: [0.19, 0.15, 0.018], seg: lod ? 6 : 8, phase: 45,
    color: ({ span }) => (span === 0 ? C.glowRose : C.glowDeep),
  });
  em.ring({ R: 0.27, section: rect(0.026, 0.035), seg: lod ? 6 : 8, at: [0, 0.47, 0.01], color: C.glowDeep });
  if (!lod) {
    // glow seam up the crest spine
    em.tube({ points: [[0, 0.52, 0.125], [0, 0.80, 0.125], [0, 1.10, 0.115]], radii: [0.018, 0.022, 0.012], seg: 4, color: C.glowAmber });
  }

  // amber crystal shard cluster at base front-right
  const crystals = lod
    ? [[[0.31, 0.09, -0.28], [0.37, 0.32, -0.33], 0.07, C.crystal], [[0.22, 0.08, -0.31], [0.25, 0.22, -0.35], 0.045, C.crystalLight]]
    : [[[0.31, 0.09, -0.28], [0.37, 0.32, -0.33], 0.075, C.crystal], [[0.22, 0.08, -0.31], [0.25, 0.23, -0.35], 0.05, C.crystalLight], [[0.39, 0.08, -0.23], [0.45, 0.20, -0.28], 0.045, C.crystal]];
  for (const [a, b, r, col] of crystals) tube(p, [a, b], [r, r * 0.25], lod ? 4 : 5, col);

  // rivets + tool marks
  if (!lod) {
    for (const s of [-1, 1]) for (const z of [-0.30, 0.30]) ico(p, 0.032, 0, [s * 0.365, 0.30, z], C.brass, [1, 1, 1]);
    for (const [x, y, z] of [[-0.30, 0.10, 0.36], [0.12, 0.10, -0.40]]) box(p, [0.14, 0.028, 0.025], [x, y, z], C.stoneDark, [0, 0, 30]);
  }

  setPivotCenter(em);
  fit([p, em], { ground: true, cx: true, cz: true });
  return [p, em];
}

// ===========================================================================
// asset table + build/pack pipeline
// ===========================================================================
const DEFS = [
  {
    name: 'lair_hive_gate', target: [5.2, 4.6, 1.6], solid: true, emissive: true,
    aether_use: 'Passable chitin arch with glowing amber sacs framing the entrance to the Hive Lord lair.',
    tags: ['lair', 'hive', 'gate', 'arch'], parts: buildGate,
  },
  {
    name: 'lair_hive_pod_cluster', target: [2.4, 2.2, 2.2], solid: true, emissive: true,
    aether_use: 'Cluster of amber hive pods on spreading roots, one split open with glowing core.',
    tags: ['lair', 'hive', 'pods', 'cluster'], parts: buildPodCluster,
  },
  {
    name: 'lair_hive_pillar', target: [1.4, 5.0, 1.4], solid: true, emissive: false,
    aether_use: 'Five-metre twisted chitin pillar with a flared root base and broken hollow crown.',
    tags: ['lair', 'hive', 'pillar'], parts: buildPillar,
  },
  {
    name: 'lair_hive_sac', target: [1.5, 1.8, 1.5], solid: true, emissive: true,
    aether_use: 'Tripod-root pedestal holding a sagging egg sac veined with amber glow.',
    tags: ['lair', 'hive', 'sac'], parts: buildSac,
  },
  {
    name: 'lair_hive_ribcage_arch', target: [4.2, 3.8, 1.6], solid: true, emissive: false,
    aether_use: 'Ribcage arch of seven curved chitin ribs meeting a spine beam with dangling resin strands.',
    tags: ['lair', 'hive', 'ribcage', 'arch'], parts: buildRibcageArch,
  },
  {
    name: 'lair_hive_defender_throne', target: [2.6, 2.8, 2.2], solid: true, emissive: false,
    aether_use: "Hive defender's empty chitin throne with horned backrest and torn claw pictogram banner.",
    tags: ['lair', 'hive', 'throne', 'banner'], parts: buildThrone,
  },
  {
    name: 'trophy_hive_heart', target: [1.0, 1.2, 0.9], solid: false, emissive: true,
    aether_use: 'Hive Heart trophy: a glowing amber-magenta heart cradled in chitin ribs on a stone plinth.',
    tags: ['lair', 'hive', 'trophy', 'heart'], parts: buildTrophyHeart,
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
  const off = (i) => {
    const t = [0, 0, 0];
    for (let k = i; k >= 0; k = parent[k]) {
      const v = nodes[k].translation ?? [0, 0, 0];
      t[0] += v[0]; t[1] += v[1]; t[2] += v[2];
    }
    return t;
  };
  let tris = 0;
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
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
  return { tris, min, max, size: [0, 1, 2].map((c) => max[c] - min[c]), nodes: nodes.map((n) => n.name) };
}

function gateClearance(parts) {
  let minAbsX = Infinity, minYcenter = Infinity;
  for (const part of parts) {
    for (const t of part.tris) {
      for (const v of t.v) {
        if (v[1] < 3.4 && Math.abs(v[2]) < 0.9) {
          if (v[1] > 0.25 || Math.abs(v[0]) > 1.4) minAbsX = Math.min(minAbsX, Math.abs(v[0]));
        }
        if (Math.abs(v[0]) < 1.3) minYcenter = Math.min(minYcenter, v[1]);
      }
    }
  }
  return { clearWidth: 2 * minAbsX, clearHeight: minYcenter };
}

function buildAsset(def) {
  fs.mkdirSync(RAW, { recursive: true });
  const outDir = path.join(OUT, def.name);
  fs.mkdirSync(outDir, { recursive: true });
  const raw0 = path.join(RAW, `${def.name}_raw0.glb`);
  const raw1 = path.join(RAW, `${def.name}_raw1.glb`);
  const parts0 = def.parts(0);
  const parts1 = def.parts(1);
  if (def.name === 'lair_hive_gate') {
    const c = gateClearance(parts0.map((q) => ({ tris: q.tris })));
    console.log(`  gate opening clearance: width=${c.clearWidth.toFixed(2)}m height=${c.clearHeight.toFixed(2)}m`);
  }
  writeProp(raw0, def.name, parts0);
  writeProp(raw1, def.name, parts1);
  pack(raw0, outDir, def.name);
  const tmp = path.join(RAW, '_lods');
  fs.mkdirSync(tmp, { recursive: true });
  pack(raw1, tmp, `${def.name}_auth1`);
  fs.copyFileSync(path.join(tmp, `${def.name}_auth1_lod0.glb`), path.join(outDir, `${def.name}_lod1.glb`));

  const s0 = worldStats(path.join(outDir, `${def.name}_lod0.glb`));
  const s1 = worldStats(path.join(outDir, `${def.name}_lod1.glb`));
  const meta = {
    wave: 1,
    lane: 'W1-F',
    boss: 'HIVE_LORD',
    theme: 'lair',
    aether_use: def.aether_use,
    tags: def.tags,
  };
  if (def.emissive) meta.emissive_slot = true;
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
  const dev = s0.size.map((v, i) => (((v - def.target[i]) / def.target[i]) * 100).toFixed(1));
  console.log(
    `${def.name}: lod0=${s0.tris} lod1=${s1.tris} (${((s1.tris / s0.tris) * 100).toFixed(1)}%) ` +
    `size=${s0.size.map((v) => v.toFixed(2)).join('x')} dev=[${dev.join(',')}%] min_y=${s0.min[1].toFixed(3)} ` +
    `nodes=[${s0.nodes.join(',')}] l1nodes=[${s1.nodes.join(',')}]`,
  );
}

const only = process.argv.slice(2).filter((a) => !a.startsWith('-'));
for (const def of DEFS) {
  if (only.length && !only.includes(def.name)) continue;
  buildAsset(def);
}
