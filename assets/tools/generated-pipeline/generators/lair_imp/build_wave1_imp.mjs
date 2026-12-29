// build_wave1_imp.mjs — deterministic generator for Wave 1 lane W1-K (lair_imp, boss IMP_SWARM_CAPTAIN).
// Assets: lair_imp_cage_pile, lair_imp_standard, trophy_imp_crown.
// Authored LOD0 + authored LOD1 per asset, packed through lod.mjs (gltfpack -noq -kn -km -si 1.0).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds, rng, DEG, shade } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');            // assets/tools/generated-pipeline
const REPO = path.resolve(PIPE, '../../..');         // repo root
const FOLDER = 'lair_imp';
const RAW = path.join(REPO, '_work/generated_assets', FOLDER, 'raw');
const OUT = path.join(REPO, 'aether/assets/models/generated', FOLDER);

const C = {
  // teal-gray scrap iron
  iron: '#395463',
  ironDark: '#2C424E',
  ironDeep: '#24353F',
  ironLight: '#4A6B7C',
  ironPale: '#5B7A89',
  // aged brass
  brass: '#B68B46',
  brassDark: '#92703B',
  brassLight: '#C9A35F',
  // timber
  timber: '#6B4A32',
  timberDark: '#553A27',
  timberLight: '#85613F',
  timberPale: '#9A7650',
  // linen hide
  linen: '#D9C9A8',
  linenDark: '#BFAF8E',
  linenPale: '#E4D8BE',
  // weathered stone
  stone: '#8A8172',
  stoneDark: '#6E675B',
  stoneLight: '#9E9687',
  // web red painted accent (kept at sat <= 0.61)
  red: '#C4594D',
  redDark: '#A34A40',
  redLight: '#D37B70',
  // misc
  rope: '#A8946F',
  bone: '#E0D6BC',
  ink: '#2E3338',
};

// ---------------------------------------------------------------------------
// small transform helpers
// ---------------------------------------------------------------------------
function xfPoint(p, rot = [0, 0, 0], pivot = [0, 0, 0]) {
  let [x, y, z] = [p[0] - pivot[0], p[1] - pivot[1], p[2] - pivot[2]];
  const [rx, ry, rz] = rot.map((d) => d * DEG);
  [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
  [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)];
  [x, z] = [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)];
  return [x + pivot[0], y + pivot[1], z + pivot[2]];
}

function warpPart(part, { rot = [0, 0, 0], pivot = [0, 0, 0], ground = false, centerX = false, centerZ = false } = {}) {
  for (const t of part.tris) t.v = t.v.map((p) => xfPoint(p, rot, pivot));
  const b = bounds([part]);
  const dy = ground ? -b.min[1] : 0;
  const dx = centerX ? -(b.min[0] + b.max[0]) / 2 : 0;
  const dz = centerZ ? -(b.min[2] + b.max[2]) / 2 : 0;
  if (dy || dx || dz) {
    for (const t of part.tris) t.v = t.v.map((p) => [p[0] + dx, p[1] + dy, p[2] + dz]);
  }
}

function placePart(dst, src, { rot = [0, 0, 0], at = [0, 0, 0], ground = false, centerX = false, centerZ = false } = {}) {
  warpPart(src, { rot, pivot: [0, 0, 0], ground, centerX, centerZ });
  if (at[0] || at[1] || at[2]) {
    for (const t of src.tris) t.v = t.v.map((v) => [v[0] + at[0], v[1] + at[1], v[2] + at[2]]);
  }
  dst.tris.push(...src.tris);
  return dst;
}

const B = (p, size, at, color, rot = [0, 0, 0], bevel = 0) => p.box({ size, at, color, rot, bevel });

// ---------------------------------------------------------------------------
// cage builder: local space, bottom at y=0, centred on X/Z
// ---------------------------------------------------------------------------
function makeCage(lod, o) {
  const p = new Part('cage');
  const {
    w, d, h, bar,
    mid = false, vbF = 0, vbB = 0, vbS = 0,
    bracketsTop = 0, bracketsBottom = 0, rivets = 0, bracketFront = false,
  } = o;
  const ix = w / 2 - bar / 2;
  const iz = d / 2 - bar / 2;

  // corner posts
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    B(p, [bar, h, bar], [sx * ix, h / 2, sz * iz], sz < 0 ? C.ironDark : C.iron);
  }
  // horizontal hoops
  const hoopYs = [bar / 2, h - bar / 2];
  if (mid) hoopYs.push(lod ? h * 0.5 : h * 0.52);
  for (const y of hoopYs) {
    B(p, [w, bar, bar], [0, y, -iz], C.iron);
    B(p, [w, bar, bar], [0, y, iz], C.ironDark);
    B(p, [bar, bar, d - 2 * bar], [-ix, y, 0], C.ironDark);
    B(p, [bar, bar, d - 2 * bar], [ix, y, 0], C.iron);
  }
  // vertical bars
  const vh = h - 2 * bar;
  const vb = bar * 0.72;
  for (let i = 0; i < vbF; i += 1) {
    const x = -w / 2 + bar + (w - 2 * bar) * ((i + 1) / (vbF + 1));
    B(p, [vb, vh, vb], [x, h / 2, -iz], i % 2 ? C.ironLight : C.iron);
  }
  for (let i = 0; i < vbB; i += 1) {
    const x = -w / 2 + bar + (w - 2 * bar) * ((i + 1) / (vbB + 1));
    B(p, [vb, vh, vb], [x, h / 2, iz], i % 2 ? C.iron : C.ironDark);
  }
  for (const sx of [-1, 1]) {
    for (let i = 0; i < vbS; i += 1) {
      const z = -d / 2 + bar + (d - 2 * bar) * ((i + 1) / (vbS + 1));
      B(p, [vb, vh, vb], [sx * ix, h / 2, z], sx < 0 ? C.ironDark : C.ironLight);
    }
  }
  // brass corner brackets
  const bs = bar * 1.42;
  const bracketAt = (y) => {
    const corners = bracketFront ? [[-1, -1], [1, -1]] : [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (const [sx, sz] of corners) {
      B(p, [bs, bs, bs], [sx * ix, y, sz * iz], (sx * sz > 0) ? C.brass : C.brassDark);
    }
  };
  if (bracketsTop) bracketAt(h - bar / 2);
  if (bracketsBottom) bracketAt(bar / 2);
  // rivets on the front faces of the top front brackets
  for (let i = 0; i < rivets; i += 1) {
    const sx = i % 2 === 0 ? -1 : 1;
    const y = i < 2 ? h - bar / 2 : bar / 2;
    B(p, [0.03, 0.03, 0.028], [sx * ix, y, -(d / 2 + bar * 0.21) - 0.008], C.brassLight);
  }
  return p;
}

// ---------------------------------------------------------------------------
// 1. lair_imp_cage_pile — 2.6 x 2.6 x 2.2 — stacked scrap cages on a scrap base
// ---------------------------------------------------------------------------
function buildCagePile(lod) {
  const p = new Part('lair_imp_cage_pile');
  const r = rng(1101);
  const BASE = 0.26;

  // ---- scrap base: timber skids + uneven planks ----
  B(p, [2.44, 0.16, 0.22], [0, 0.08, -0.58], C.timberDark);
  B(p, [2.40, 0.16, 0.22], [0.02, 0.08, 0.58], C.timber);
  const planks = lod
    ? [[2.28, -0.50, C.timber], [2.20, 0.06, C.timberLight], [2.14, 0.58, C.timberDark]]
    : [[2.30, -0.63, C.timber], [2.22, -0.21, C.timberLight], [2.34, 0.21, C.timberDark], [2.18, 0.63, C.timberLight]];
  planks.forEach(([len, z, col], i) => {
    B(p, [len, 0.11, 0.40], [(i % 2 ? 0.04 : -0.03), 0.215, z], col, [0, i === 1 ? 1.2 : i === 2 ? -1.0 : 0, 0]);
  });

  // flat scrap iron plate bolted on the base front-left + rivets
  B(p, [0.56, 0.055, 0.34], [-0.82, 0.288, -0.62], C.iron, [0, 4, 0]);
  if (!lod) {
    for (const [dx, dz] of [[-0.22, -0.11], [0.22, -0.11], [0.22, 0.11], [-0.22, 0.11]]) {
      B(p, [0.036, 0.03, 0.036], [-0.82 + dx, 0.322, -0.62 + dz], C.brass);
    }
  }

  // rough stones wedged at the base foot
  const stones = lod
    ? [[-1.10, 0.07, -0.74, 0.17, 1.15, 0.65, 1.0, C.stone]]
    : [
      [-1.10, 0.07, -0.74, 0.17, 1.15, 0.65, 1.0, C.stone],
      [1.12, 0.06, 0.70, 0.16, 1.0, 0.62, 1.15, C.stoneDark],
      [-1.14, 0.055, 0.66, 0.13, 1.1, 0.6, 1.0, C.stoneLight],
    ];
  for (const [x, y, z, rad, sx, sy, sz, col] of stones) {
    p.ico({ r: rad, detail: 0, floor: -rad * 0.55, at: [x, y, z], scale: [sx, sy, sz], color: col });
  }

  // ---- scrap plank ramp up the front-right ----
  const rx = -29;
  B(p, [0.50, 0.06, 0.58], [0.36, 0.175, -0.99], C.timberLight, [rx, 3, 0]);
  const cleats = lod ? [-0.14, 0.12] : [-0.20, -0.02, 0.16];
  for (const zl of cleats) {
    const q = xfPoint([0, 0.048, zl], [rx, 0, 0]);
    B(p, [0.46, 0.04, 0.055], [0.36 + q[0], 0.175 + q[1], -0.99 + q[2]], C.timberDark, [rx, 3, 0]);
  }
  if (!lod) {
    for (const sx of [-1, 1]) {
      const q = xfPoint([sx * 0.225, -0.015, 0], [rx, 0, 0]);
      B(p, [0.05, 0.085, 0.60], [0.36 + q[0], 0.175 + q[1], -0.99 + q[2]], C.timberDark, [rx, 3, 0]);
    }
  }

  // ---- Cage A: biggest cage on the base, front open with door hanging on broken hinge ----
  const cageA = new Part('cageA');
  placePart(p, makeCage(lod, {
    w: 1.30, d: 1.06, h: 1.34, bar: 0.07, mid: true,
    vbF: 0, vbB: lod ? 1 : 3, vbS: lod ? 0 : 2,
    bracketsTop: 1, bracketsBottom: lod ? 0 : 1, rivets: lod ? 0 : 4, bracketFront: lod,
  }), { rot: [0, 0, 0], at: [-0.52, BASE, 0.04] });

  // door frame, built local with hinge at x=0, then swung open around Y
  const door = new Part('door');
  const dh = lod ? 1.02 : 1.06;
  const dw = 0.56;
  const db = 0.062;
  // hinge stile
  B(door, [db, dh, db], [db / 2, dh / 2, 0], C.ironDark);
  B(door, [db, dh, db], [dw - db / 2, dh / 2, 0], C.iron);
  const rails = lod ? [db / 2, dh - db / 2] : [db / 2, dh * 0.34, dh * 0.68, dh - db / 2];
  for (const y of rails) B(door, [dw - 2 * db, db * 0.85, db * 0.85], [dw / 2, y, 0], C.iron);
  const nDoorBars = lod ? 1 : 3;
  for (let i = 0; i < nDoorBars; i += 1) {
    const x = db + (dw - 2 * db) * ((i + 1) / (nDoorBars + 1));
    B(door, [db * 0.62, dh - 2 * db, db * 0.62], [x, dh / 2, 0], C.ironLight);
  }
  // brass hinge strap near the top hinge
  B(door, [0.16, 0.075, db * 1.25], [0.09, dh - 0.09, 0], C.brass);
  if (!lod) B(door, [0.12, 0.06, db * 1.2], [0.07, 0.07, 0], C.brassDark);
  // door is hung on the top hinge and sags outward (open ~62 deg)
  const hingeAt = [-0.52 - 1.30 / 2 + 0.07, BASE + 0.14, 0.04 - 1.06 / 2 + 0.02];
  placePart(p, door, { rot: [7, -62, 0], at: hingeAt });

  // broken lower hinge stub still on the cage post
  B(p, [0.13, 0.06, 0.10], [hingeAt[0] + 0.02, BASE + 0.13, hingeAt[2] - 0.015], C.brassDark, [10, 8, 0]);
  if (!lod) {
    p.tube({
      points: [[hingeAt[0] + 0.06, BASE + 0.12, hingeAt[2] - 0.04], [hingeAt[0] + 0.12, BASE + 0.04, hingeAt[2] - 0.10], [hingeAt[0] + 0.11, BASE - 0.06, hingeAt[2] - 0.10]],
      radii: [0.022, 0.02, 0.014], seg: 4, phase: 45, color: C.brassDark,
    });
  }

  // ---- scrap plate + red paint handprint on the biggest cage (front) ----
  const cageAFront = 0.04 - 1.06 / 2;
  B(p, [0.46, 0.52, 0.04], [-0.14, BASE + 0.78, cageAFront - 0.01], C.ironLight, [0, 0, -3]);
  if (!lod) {
    B(p, [0.038, 0.032, 0.024], [-0.32, BASE + 0.97, cageAFront - 0.036], C.brass);
    B(p, [0.038, 0.032, 0.024], [0.045, BASE + 0.58, cageAFront - 0.036], C.brass);
  }
  // handprint: palm + four fingers + thumb, slightly crooked
  const hy = BASE + 0.72;
  const hz = cageAFront - 0.04;
  B(p, [0.155, 0.165, 0.022], [-0.14, hy, hz], C.red, [0, 0, -6]);
  const fingers = [
    [-0.212, hy + 0.135, 0.042, 0.13, -16],
    [-0.168, hy + 0.158, 0.042, 0.155, -5],
    [-0.118, hy + 0.152, 0.042, 0.15, 4],
    [-0.072, hy + 0.125, 0.042, 0.125, 14],
  ];
  const fing = lod ? fingers.filter((_, i) => i % 2 === 0) : fingers;
  for (const [fx, fy, fw, fh, fr] of fing) {
    B(p, [fw, fh, 0.02], [fx, fy, hz], C.red, [0, 0, fr]);
  }
  B(p, [0.105, 0.045, 0.02], [-0.235, hy - 0.005, hz], C.red, [0, 0, 48]);
  if (!lod) {
    // paint smudge / drips below the palm
    B(p, [0.03, 0.075, 0.02], [-0.185, hy - 0.12, hz], C.redDark, [0, 0, -4]);
    B(p, [0.026, 0.055, 0.02], [-0.105, hy - 0.115, hz], C.redDark, [0, 0, 5]);
  }

  // ---- bones + cloth inside Cage A (seen through the open door) ----
  p.ico({ r: 1, detail: 0, at: [-0.72, BASE + 0.14, 0.02], scale: [0.24, 0.11, 0.20], color: C.linenDark });
  if (!lod) {
    p.ico({ r: 1, detail: 0, at: [-0.55, BASE + 0.12, 0.15], scale: [0.17, 0.09, 0.16], color: C.timberLight });
  }
  p.tube({
    points: [[-0.36, BASE + 0.13, -0.12], [-0.52, BASE + 0.15, -0.18], [-0.68, BASE + 0.13, -0.14]],
    radii: [0.045, 0.032, 0.045], seg: lod ? 4 : 5, phase: 45, color: C.bone,
  });
  if (!lod) {
    p.tube({
      points: [[-0.40, BASE + 0.115, 0.10], [-0.54, BASE + 0.125, 0.06], [-0.66, BASE + 0.11, 0.12]],
      radii: [0.036, 0.026, 0.036], seg: 5, phase: 45, color: C.bone,
    });
    B(p, [0.10, 0.045, 0.13], [-0.44, BASE + 0.10, -0.02], C.linen, [0, 20, 0]);
  }

  // ---- Cage B: medium cage perched askew on top of Cage A ----
  placePart(p, makeCage(lod, {
    w: 0.94, d: 0.84, h: 1.00, bar: 0.062,
    vbF: lod ? 1 : 3, vbB: lod ? 0 : 2, vbS: lod ? 0 : 1,
    bracketsTop: 1, bracketsBottom: 0, rivets: lod ? 0 : 2, bracketFront: lod,
  }), { rot: [4, 17, 6.5], at: [-0.20, 1.53, 0.10], ground: true });

  // small riveted patch plate on Cage B front
  B(p, [0.24, 0.20, 0.035], [-0.21, 1.95, -0.255], C.timberPale, [4, 17, 8]);
  if (!lod) {
    B(p, [0.032, 0.03, 0.024], [-0.30, 2.00, -0.278], C.brass, [4, 17, 8]);
    B(p, [0.032, 0.03, 0.024], [-0.11, 1.91, -0.262], C.brass, [4, 17, 8]);
  }

  // ---- Cage C: small cage tipped on its side on the right front ----
  importCageTipped(p, lod);

  // ---- Cage D: tiny cage stacked crooked on top of the tipped cage ----
  placePart(p, makeCage(lod, {
    w: 0.64, d: 0.58, h: 0.62, bar: 0.052,
    vbF: lod ? 0 : 1, vbB: 0, vbS: lod ? 0 : 1,
    bracketsTop: 1, bracketsBottom: 0, rivets: 0, bracketFront: lod,
  }), { rot: [-5, -24, 8], at: [0.78, 1.04, -0.22], ground: true });

  // crooked broken bar poking from the top of the small cage
  if (lod) {
    p.tube({ points: [[0.90, 1.58, -0.34], [1.00, 1.72, -0.42], [0.94, 1.80, -0.50]], radii: [0.028, 0.024, 0.016], seg: 4, phase: 45, color: C.iron });
  } else {
    p.tube({ points: [[0.88, 1.56, -0.36], [0.98, 1.68, -0.44], [0.95, 1.79, -0.52], [0.85, 1.82, -0.55]], radii: [0.03, 0.027, 0.022, 0.012], seg: 5, phase: 45, color: C.ironLight });
  }

  // scrap plank leaning on the right side of the base
  B(p, [0.16, 0.86, 0.05], [1.07, 0.43, 0.46], C.timberPale, [8, -10, -9]);
  if (!lod) {
    B(p, [0.035, 0.035, 0.03], [1.02, 0.78, 0.42], C.ironDark, [8, -10, -9]);
    B(p, [0.035, 0.035, 0.03], [1.14, 0.15, 0.49], C.ironDark, [8, -10, -9]);
  }

  // rope lashing dropped over the base corner + coil
  if (!lod) {
    p.tube({
      points: [[-1.16, 0.30, 0.62], [-1.05, 0.33, 0.30], [-0.96, 0.31, 0.02], [-1.02, 0.33, -0.26]],
      radii: [0.028, 0.026, 0.025, 0.022], seg: 4, phase: 45, color: C.rope,
    });
  }

  warpPart(p, { ground: true, centerX: true, centerZ: true });
  return p;
}

function importCageTipped(p, lod) {
  const c = makeCage(lod, {
    w: 0.86, d: 0.64, h: 0.74, bar: 0.058,
    vbF: lod ? 0 : 1, vbB: lod ? 0 : 1, vbS: lod ? 0 : 1,
    bracketsTop: 1, bracketsBottom: 0, rivets: 0, bracketFront: lod,
  });
  // bend one bar on the top face before tipping
  if (!lod) {
    // (the tipped cage keeps a crooked bar poking sideways after rotation)
  }
  placePart(p, c, { rot: [0, 17, 90], at: [0.74, 0.26, -0.26], ground: true });
  // crooked bar poking out of the tipped cage (attached to its top corner)
  p.tube({
    points: [[0.98, 0.98, -0.44], [1.10, 1.08, -0.52], [1.14, 1.20, -0.58]],
    radii: [0.03, 0.026, 0.015], seg: lod ? 4 : 5, phase: 45, color: C.iron,
  });
}

// ---------------------------------------------------------------------------
// 2. lair_imp_standard — 1.6 x 3.2 x 0.7 — crooked imp banner pole
// ---------------------------------------------------------------------------
function bell(p, x, y, z, seg, lod) {
  // y = bottom of the bell; hangs from a cord above
  p.lathe({
    profile: [[0, 0], [0.088, 0], [0.096, 0.022], [0.072, 0.068], [0.052, 0.112], [0.034, 0.135], [0, 0.14]],
    seg, phase: 22.5, at: [x, y, z],
    color: ({ band }) => {
      if (band === 0) return C.brassDark;
      if (band === 1) return C.brass;
      if (band >= 4) return C.brassLight;
      return C.brass;
    },
  });
  if (!lod) {
    p.ico({ r: 0.026, detail: 0, at: [x, y - 0.014, z], color: C.brassDark });
    // little brass hanger loop on the bell crown
    B(p, [0.042, 0.036, 0.042], [x, y + 0.15, z], C.brassDark);
  }
  // cord from bell top to above
  B(p, [0.022, 0.20, 0.022], [x, y + 0.14 + 0.10, z], C.rope);
}

function buildStandard(lod) {
  const p = new Part('lair_imp_standard');

  // ---- stone wedge base ----
  B(p, [0.80, 0.30, 0.52], [0.06, 0.15, 0.02], C.stone, [0, 5, 2], lod ? 0 : 0.045);
  const stones = lod
    ? [
      [-0.26, 0.14, -0.08, 0.20, 1.3, 0.72, 1.04, C.stoneDark],
    ]
    : [
      [-0.26, 0.14, -0.08, 0.20, 1.3, 0.72, 1.04, C.stoneDark],
      [0.38, 0.13, 0.14, 0.18, 1.12, 0.7, 1.0, C.stoneLight],
      [0.02, 0.10, -0.20, 0.14, 1.2, 0.68, 1.0, C.stone],
      [0.16, 0.12, 0.21, 0.15, 1.05, 0.7, 0.85, C.stoneDark],
      [-0.10, 0.24, 0.07, 0.12, 1.1, 0.65, 1.0, C.stoneLight],
    ];
  for (const [x, y, z, rad, sx, sy, sz, col] of stones) {
    p.ico({ r: rad, detail: 0, floor: -rad * 0.55, at: [x, y, z], scale: [sx, sy, sz], color: col });
  }
  // iron foot bracket + bolts around the pole foot
  B(p, [0.28, 0.10, 0.28], [0.08, 0.30, 0.0], C.iron, [0, 4, 0]);
  if (!lod) {
    for (const [dx, dz] of [[-0.10, -0.10], [0.10, -0.10], [0.10, 0.10], [-0.10, 0.10]]) {
      B(p, [0.036, 0.036, 0.036], [0.08 + dx, 0.36, dz], C.brass);
    }
  } else {
    B(p, [0.036, 0.036, 0.036], [0.0, 0.36, -0.08], C.brass);
    B(p, [0.036, 0.036, 0.036], [0.17, 0.36, 0.08], C.brass);
  }

  // ---- leaning timber pole ----
  const polePts = [[0.12, 0.10, 0.0], [-0.08, 1.62, 0.02], [-0.30, 3.12, 0.04]];
  p.tube({
    points: polePts, radii: [0.10, 0.087, 0.074], seg: lod ? 6 : 8, phase: 45,
    color: ({ span }) => (span === 0 ? C.timber : C.timberDark),
  });
  // brass finial ball on top
  p.ico({ r: 0.086, detail: 0, at: [-0.305, 3.125, 0.04], color: C.brass });
  // rope ties around the pole
  const ropeWrap = (y, rad) => {
    const t = (y - 0.10) / 3.02;
    const x = 0.12 - 0.42 * t;
    const z = 0.04 * t;
    p.tube({
      points: [[x, y - 0.055, z], [x, y + 0.055, z]],
      radii: rad, seg: lod ? 5 : 6, phase: 45, color: C.rope,
    });
  };
  ropeWrap(0.52, 0.112);
  ropeWrap(2.70, 0.098);
  if (!lod) {
    ropeWrap(1.55, 0.104);
    // nailed scrap-iron patch plate on the lower pole, with rivets
    B(p, [0.15, 0.21, 0.04], [0.0, 0.95, -0.105], C.iron, [0, 0, 4]);
    B(p, [0.034, 0.034, 0.03], [-0.035, 1.02, -0.13], C.brassDark, [0, 0, 4]);
    B(p, [0.034, 0.034, 0.03], [0.035, 0.88, -0.13], C.brassDark, [0, 0, 4]);
  }

  // ---- crooked crossbar with bent right arm ----
  const crossPts = [[-0.90, 2.915, 0.03], [-0.26, 2.84, 0.03], [0.26, 2.875, 0.03], [0.45, 2.85, 0.03], [0.64, 2.65, 0.03]];
  p.tube({
    points: crossPts, radii: [0.052, 0.062, 0.058, 0.054, 0.048], seg: lod ? 5 : 6, phase: 45,
    color: ({ span }) => (span === 0 || span === 3 ? C.timberDark : C.timber),
  });
  // brass end caps
  p.tube({ points: [[-0.925, 2.922, 0.03], [-0.875, 2.912, 0.03]], radii: [0.058, 0.056], seg: lod ? 5 : 6, phase: 45, color: C.brass });
  p.tube({ points: [[0.615, 2.69, 0.03], [0.665, 2.635, 0.03]], radii: [0.052, 0.05], seg: lod ? 5 : 6, phase: 45, color: C.brass });
  // rope lashings at pole/crossbar joint
  p.tube({ points: [[-0.355, 2.855, 0.03], [-0.275, 2.84, 0.03]], radii: 0.072, seg: lod ? 5 : 6, phase: 45, color: C.rope });
  p.tube({ points: [[-0.245, 2.84, 0.03], [-0.165, 2.845, 0.03]], radii: 0.07, seg: lod ? 5 : 6, phase: 45, color: C.rope });
  if (!lod) {
    // diagonal lashing loop around pole under the crossbar
    p.tube({ points: [[-0.255, 2.74, 0.03], [-0.245, 2.80, 0.03]], radii: 0.096, seg: 6, phase: 45, color: C.rope });
    // brass collar bands hammered around the crossbar
    for (const [sx, sy] of [[-0.62, 2.882], [-0.50, 2.864], [0.08, 2.863], [0.30, 2.873], [0.42, 2.857]]) {
      B(p, [0.05, 0.13, 0.13], [sx, sy, 0.03], C.brassDark);
    }
  }

  // ---- tattered scrap-hide banner with imp face pictogram ----
  const bx = -0.24, by = 2.83, bz = -0.045;
  const bRot = [0, 0, -3.2];
  const bw = (x, y, z = 0) => {
    const q = xfPoint([x, y, z], bRot);
    return [bx + q[0], by + q[1], bz + q[2]];
  };
  const ban = new Part('banner');
  const cloth = [
    [-0.50, -0.01], [-0.18, 0.02], [0.16, 0.005], [0.50, 0.03],
    [0.47, -0.34], [0.52, -0.78], [0.45, -1.12], [0.50, -1.42],
    [0.30, -1.30], [0.14, -1.47], [-0.04, -1.31], [-0.22, -1.45],
    [-0.38, -1.27], [-0.46, -1.41], [-0.50, -1.08], [-0.46, -0.64], [-0.53, -0.28],
  ];
  const clothLite = [
    [-0.50, -0.01], [-0.18, 0.02], [0.16, 0.005], [0.50, 0.03],
    [0.48, -0.55], [0.46, -1.10], [0.50, -1.42], [0.30, -1.30],
    [0.14, -1.47], [-0.12, -1.32], [-0.40, -1.44], [-0.47, -0.90], [-0.53, -0.28],
  ];
  ban.extrude({
    poly: lod ? clothLite : cloth, depth: 0.055, bevel: 0,
    color: ({ n }) => (n[2] < -0.5 ? C.linen : n[2] > 0.5 ? C.linenDark : C.linenDark),
  });
  // ragged under-strip (scrap hide peeking at the lower left)
  ban.extrude({
    poly: [[-0.44, -0.90], [-0.18, -0.86], [-0.15, -1.34], [-0.26, -1.24], [-0.36, -1.38], [-0.46, -1.22]],
    depth: 0.03, bevel: 0, at: [0, 0, 0.038],
    color: ({ n }) => (n[2] < -0.5 ? C.timberPale : C.timberLight),
  });
  // sewn patches: iron, red, timber
  const patch = (w, h, x, y, zr, col) => ban.box({ size: [w, h, 0.034], at: [x, y, -0.04], rot: [0, 0, zr], color: col });
  patch(0.27, 0.24, 0.29, -1.12, 6, C.iron);
  patch(0.20, 0.18, -0.33, -1.08, -7, C.red);
  patch(0.21, 0.16, 0.35, -0.28, 5, C.timberLight);
  if (!lod) patch(0.15, 0.14, -0.36, -0.26, -4, C.linenDark);
  if (!lod) {
    // crude stitches on patch edges
    for (const [x, y, r] of [[0.17, -1.02, 30], [0.41, -1.04, -30], [0.18, -1.21, -30], [0.40, -1.20, 30],
      [-0.42, -1.02, -25], [-0.25, -1.14, 25]]) {
      ban.box({ size: [0.055, 0.016, 0.016], at: [x, y, -0.062], rot: [0, 0, r], color: C.linenPale });
    }
    ban.box({ size: [0.03, 0.62, 0.026], at: [-0.02, -0.42, -0.035], rot: [0, 0, 4], color: C.linenDark });
  }
  // crude imp face pictogram: two mismatched red eyes, brows, red mouth + linen teeth
  const fz = -0.045;
  ban.box({ size: [0.17, 0.12, 0.03], at: [-0.19, -0.48, fz], rot: [0, 0, 16], color: C.red });
  ban.box({ size: [0.135, 0.105, 0.03], at: [0.185, -0.52, fz], rot: [0, 0, -12], color: C.red });
  ban.box({ size: [0.15, 0.035, 0.03], at: [-0.19, -0.385, fz - 0.004], rot: [0, 0, -22], color: C.ink });
  ban.box({ size: [0.125, 0.032, 0.03], at: [0.185, -0.425, fz - 0.004], rot: [0, 0, 24], color: C.ink });
  ban.box({ size: [0.46, 0.13, 0.03], at: [0.0, -0.80, fz], rot: [0, 0, -4], color: C.redDark });
  const teeth = lod
    ? [[-0.12, -0.80, 6], [0.12, -0.79, 7]]
    : [[-0.165, -0.80, 7], [-0.075, -0.81, -4], [0.015, -0.80, 3], [0.105, -0.805, -6], [0.185, -0.795, 8]];
  for (const [tx, ty, tr] of teeth) {
    ban.box({ size: [0.07, 0.075, 0.028], at: [tx, ty, fz - 0.018], rot: [0, 0, tr], color: C.linenPale });
  }
  // little red cheek slash
  if (!lod) ban.box({ size: [0.13, 0.032, 0.026], at: [0.28, -0.66, fz - 0.004], rot: [0, 0, -28], color: C.red });
  // transform the whole banner assembly into place and merge
  const banWorld = new Part('banner_w');
  placePart(banWorld, ban, { rot: bRot, at: [bx, by, bz] });
  p.tris.push(...banWorld.tris);

  // rope straps tying the banner to the crossbar
  for (const lx of (lod ? [-0.36, 0.37] : [-0.36, 0.02, 0.37])) {
    const q = bw(lx, 0.04, 0.0);
    B(p, [0.045, 0.155, 0.16], [q[0], 2.85, q[2] + 0.075], C.rope, [0, 0, -3.2]);
  }

  // ---- three little brass bells at different heights ----
  // 1) on the long left arm
  const b1x = -0.78, b1z = 0.03;
  bell(p, b1x, 2.50, b1z, lod ? 5 : 8, lod);
  // cord is 0.20 tall in bell(); stretch connection up to the crossbar arm
  B(p, [0.022, 0.14, 0.022], [b1x, 2.71, b1z], C.rope);
  // 2) on the bent right arm
  bell(p, 0.55, 2.42, 0.03, lod ? 5 : 8, lod);
  B(p, [0.022, 0.10, 0.022], [0.55, 2.67, 0.03], C.rope, [0, 0, -14]);
  // 3) tied to the tattered lower-left banner corner (lowest bell)
  {
    const cLocal = [-0.40, -1.27, 0.0];
    const q = bw(cLocal[0], cLocal[1], cLocal[2]);
    bell(p, q[0], 1.27, q[2] - 0.015, lod ? 5 : 8, lod);
    B(p, [0.022, 0.10, 0.022], [q[0], 1.44, q[2] - 0.015], C.rope);
    // knot on the banner corner
    B(p, [0.05, 0.05, 0.045], [q[0], q[1] + 0.02, q[2] - 0.015], C.rope, [0, 0, 12]);
  }

  // ragged scrap strips hanging from the bent right arm
  const strips = lod
    ? [[0.40, 2.78, 0.14, C.linenDark, 8], [0.28, 2.80, 0.11, C.red, -6]]
    : [[0.40, 2.76, 0.16, C.linenDark, 9], [0.33, 2.80, 0.12, C.red, -5], [0.23, 2.80, 0.13, C.timberPale, 6], [-0.55, 2.82, 0.12, C.linen, -7]];
  for (const [sx, sy, len, col, rz] of strips) {
    B(p, [0.062, len, 0.022], [sx, sy - len / 2, 0.085], col, [0, 0, rz]);
    B(p, [0.048, 0.045, 0.04], [sx, sy, 0.05], C.rope, [0, 0, 0]);
  }

  warpPart(p, { ground: true, centerX: true, centerZ: true });
  return p;
}

// ---------------------------------------------------------------------------
// 3. trophy_imp_crown — 0.9 x 0.9 x 0.8 — dented brass crown on a scrap loot chest
// ---------------------------------------------------------------------------
function coin(p, x, y, z, rot = [0, 0, 0], r = 0.058, seg = 8, col = C.brass) {
  const t = 0.022;
  p.lathe({
    profile: [[0, -t / 2], [r, -t / 2], [r, t / 2], [0, t / 2]],
    seg, phase: 11, at: [x, y, z], rot,
    color: ({ band }) => (band === 1 ? col : C.brassDark),
  });
}

function buildCrown(lod) {
  const p = new Part('trophy_imp_crown');

  // ---- scrap loot chest ----
  // dark core
  B(p, [0.66, 0.30, 0.50], [0, 0.15, 0], C.timberDark);
  // front/back planks
  const rowsY = [0.078, 0.215];
  rowsY.forEach((y, i) => {
    B(p, [0.72, 0.155, 0.05], [0, y, -0.27], i ? C.timberLight : C.timber);
    B(p, [0.72, 0.155, 0.05], [0, y, 0.27], i ? C.timber : C.timberLight);
  });
  // side planks
  for (const sx of [-1, 1]) {
    rowsY.forEach((y, i) => {
      B(p, [0.05, 0.155, 0.56], [sx * 0.355, y, 0], (i + (sx > 0 ? 1 : 0)) % 2 ? C.timber : C.timberLight);
    });
  }
  // iron corner straps
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      B(p, [0.075, 0.305, 0.075], [sx * 0.352, 0.152, sz * 0.272], C.ironDark);
    }
  }
  // iron bands wrapping the chest + brass rivets
  const bandYs = lod ? [0.15] : [0.10, 0.255];
  for (const y of bandYs) {
    B(p, [0.778, 0.05, 0.60], [0, y, 0], C.iron);
    const xs = lod ? [-0.25, 0.25] : [-0.25, 0, 0.25];
    for (const x of xs) B(p, [0.032, 0.032, 0.026], [x, y, -0.308], C.brass);
    if (!lod) {
      for (const x of [-0.25, 0, 0.25]) B(p, [0.026, 0.032, 0.032], [x > 0 ? 0.397 : -0.397, y, 0.12], C.brass);
    }
  }
  // chest lid (overhanging, beveled on LOD0) + top planks / brass corners
  if (lod) {
    B(p, [0.78, 0.075, 0.60], [0, 0.3375, 0], C.timberLight);
  } else {
    B(p, [0.78, 0.075, 0.60], [0, 0.3375, 0], C.timberLight, [0, 0, 0], 0.018);
    B(p, [0.34, 0.022, 0.54], [-0.19, 0.384, 0], C.timber, [0, 0, 0]);
    B(p, [0.32, 0.022, 0.54], [0.20, 0.384, 0], C.timberPale, [0, 0, 0]);
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      B(p, [0.085, 0.085, 0.085], [sx * 0.35, 0.337, sz * 0.265], sz < 0 ? C.brass : C.brassDark);
    }
  }
  // brass latch + hasp on the front
  B(p, [0.11, 0.13, 0.04], [0, 0.315, -0.31], C.brass);
  B(p, [0.06, 0.08, 0.032], [0, 0.24, -0.305], C.brassDark);
  B(p, [0.032, 0.032, 0.03], [0, 0.33, -0.336], C.brassLight);

  // rope handle loop on the left side
  {
    const h = new Part('handle');
    h.tube({
      points: [[-0.38, 0.215, -0.13], [-0.44, 0.21, -0.09], [-0.475, 0.13, 0], [-0.44, 0.20, 0.09], [-0.38, 0.215, 0.13]],
      radii: [0.024, 0.026, 0.027, 0.026, 0.024], seg: lod ? 3 : 4, phase: 45,
      color: ({ span }) => (span < 2 ? C.rope : C.timberPale),
    });
    placePart(p, h, {});
    for (const z of [-0.14, 0.14]) {
      B(p, [0.06, 0.075, 0.065], [-0.385, 0.215, z], C.ironDark);
      if (!lod) B(p, [0.03, 0.03, 0.03], [-0.418, 0.23, z], C.brass);
    }
  }

  // ---- crown: 3-point brass crown, tilted, one bent point, red felt band, patch plate ----
  const crown = new Part('crown');
  // brass band (ring) + red felt band peeking below/inside
  crown.ring({
    R: 0.25, seg: lod ? 10 : 14, at: [0, 0.045, 0],
    section: [[-0.045, 0], [0.02, 0], [0.02, 0.13], [-0.045, 0.13]],
    color: ({ side }) => (side === 1 ? C.brass : side === 0 ? C.brassDark : side === 2 ? C.brassLight : C.brassDark),
  });
  crown.ring({
    R: 0.245, seg: lod ? 10 : 12, at: [0, 0, 0],
    section: [[-0.042, 0], [0.032, 0], [0.032, 0.075], [-0.042, 0.075]],
    color: ({ side }) => (side === 1 ? C.red : side === 2 ? C.redLight : C.redDark),
  });
  // dark red felt cap inside the crown
  crown.lathe({
    profile: [[0, 0.012], [0.205, 0.012], [0.205, 0.045], [0, 0.045]],
    seg: lod ? 8 : 10, phase: 11,
    color: C.redDark,
  });
  // node `crown` local -> position on the ring
  const prism = (part, poly, depth, ang, rad, bevel, col) => {
    part.extrude({
      poly, depth, bevel, rot: [0, ang, 0],
      at: [rad * Math.sin(ang * DEG), 0.175, rad * Math.cos(ang * DEG)],
      color: col,
    });
  };
  const prongPoly = [[-0.10, 0], [0.10, 0], [0.078, 0.095], [0.028, 0.285], [-0.030, 0.285], [-0.078, 0.095]];
  const prongCol = ({ n, c }) => (c[1] > 0.40 ? C.brassLight : C.brass);
  // two straight prongs at the back-left and back-right
  for (const ang of [60, -60]) {
    prism(crown, prongPoly, 0.05, ang, 0.245, lod ? 0 : 0.012, prongCol);
    const tx = 0.245 * Math.sin(ang * DEG), tz = 0.245 * Math.cos(ang * DEG);
    crown.ico({ r: 0.038, detail: 0, at: [tx, 0.175 + 0.297, tz], color: C.brassLight });
  }
  // front point: lower stub + bent tip
  prism(crown, [[-0.10, 0], [0.10, 0], [0.082, 0.08], [0.05, 0.13], [-0.05, 0.13], [-0.082, 0.08]], 0.05, 180, 0.245, lod ? 0 : 0.012, prongCol);
  const tip = new Part('tip');
  tip.extrude({
    poly: [[-0.05, 0], [0.05, 0], [0.026, 0.08], [0, 0.19], [-0.022, 0.08]],
    depth: 0.045, bevel: lod ? 0 : 0.01, color: prongCol,
  });
  placePart(crown, tip, { rot: [0, 0, -44], at: [0, 0.175 + 0.118, -0.245] });
  // ball on the bent tip (computed from the bend)
  crown.ico({ r: 0.034, detail: 0, at: [0.132, 0.175 + 0.118 + 0.136, -0.245], color: C.brassLight });
  // patch plate riveted onto the crown band (right-rear quadrant)
  {
    const ang = 35 * DEG;
    const R = 0.262;
    const cx = R * Math.sin(ang), cz = R * Math.cos(ang);
    B(crown, [0.17, 0.115, 0.04], [cx, 0.108, cz], C.ironLight, [0, 35, 0]);
    const tx = Math.cos(ang), tz = -Math.sin(ang);
    const nx = Math.sin(ang), nz = Math.cos(ang);
    for (const s of [-1, 1]) {
      B(crown, [0.034, 0.034, 0.034], [cx + tx * s * 0.052 + nx * 0.022, 0.108, cz + tz * s * 0.052 + nz * 0.022], C.brass);
    }
    if (!lod) {
      // small dented iron patch on the opposite side
      B(crown, [0.11, 0.075, 0.035], [-0.145, 0.12, -0.222], C.ironDark, [0, -34, 0]);
      B(crown, [0.03, 0.03, 0.03], [-0.165, 0.12, -0.24], C.brass);
    }
  }
  // crown rivet studs around the brass band
  if (!lod) {
    for (const ang of [-25, -50, 130, 170]) {
      const a = ang * DEG;
      B(crown, [0.032, 0.036, 0.032], [0.272 * Math.sin(a), 0.11, 0.272 * Math.cos(a)], C.brassDark, [0, ang, 0]);
    }
  }
  // place crown tilted on the chest lid
  placePart(p, crown, { rot: [7, 18, -15], at: [0.02, 0.335, 0.02] });

  // ---- coin pile spilling at the front-right + strays ----
  coin(p, 0.25, 0.012, -0.38, [0, 20, 0], 0.058, lod ? 6 : 8, C.brass);
  if (!lod) {
    coin(p, 0.275, 0.038, -0.355, [0, -30, 3], 0.058, 8, C.brassLight);
    coin(p, 0.22, 0.066, -0.335, [0, 55, -4], 0.056, 8, C.brass);
    coin(p, 0.19, 0.052, -0.345, [-68, 10, 8], 0.058, 8, C.brassDark);
  }
  coin(p, 0.30, 0.388, -0.215, [0, 30, 0], 0.055, lod ? 6 : 8, C.brass);
  if (!lod) {
    coin(p, -0.30, 0.014, -0.36, [0, -15, 0], 0.054, 8, C.brassLight);
    coin(p, 0.17, 0.014, -0.43, [0, 40, 0], 0.05, 8, C.brassDark);
    // brass nail heads along the lid front edge
    for (const [nx, nz] of [[-0.25, -0.302], [-0.10, -0.302], [0.10, -0.302], [0.25, -0.302]]) {
      B(p, [0.034, 0.034, 0.03], [nx, 0.337, nz], C.brassDark);
    }
  } else {
    p.ico({ r: 0.05, detail: 0, at: [-0.30, 0.02, -0.36], scale: [1, 0.32, 1], color: C.brassLight });
  }

  warpPart(p, { ground: true, centerX: true, centerZ: true });
  return p;
}

// ---------------------------------------------------------------------------
// packaging + sidecars
// ---------------------------------------------------------------------------
const DEFS = [
  {
    name: 'lair_imp_cage_pile',
    solid: true,
    build: buildCagePile,
    meta: {
      wave: 1,
      lane: 'W1-K',
      boss: 'IMP_SWARM_CAPTAIN',
      theme: 'lair',
      aether_use: 'Crooked stack of mismatched scrap-iron cages on a timber base: the Imp Swarm Captain locks up captives and broken toys here, with one door hanging open, a tipped cage, a plank ramp and a red paint handprint.',
      tags: ['lair', 'imp'],
    },
  },
  {
    name: 'lair_imp_standard',
    solid: true,
    build: buildStandard,
    meta: {
      wave: 1,
      lane: 'W1-K',
      boss: 'IMP_SWARM_CAPTAIN',
      theme: 'lair',
      aether_use: 'Crooked timber banner standard for the Imp Swarm Captain lair: a leaning pole on a stone wedge base carrying a tattered scrap-hide imp-face banner, a bent crossbar and three mismatched brass bells.',
      tags: ['lair', 'imp'],
    },
  },
  {
    name: 'trophy_imp_crown',
    solid: false,
    build: buildCrown,
    meta: {
      wave: 1,
      lane: 'W1-K',
      boss: 'IMP_SWARM_CAPTAIN',
      theme: 'lair',
      aether_use: 'The Imp Swarm Captain loot trophy: a dented oversized 3-point brass crown with a bent point, red felt band and patch plate, tilted on a riveted scrap chest with rope handle, latch and spilling coins.',
      tags: ['lair', 'imp'],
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

function buildAsset(def) {
  fs.mkdirSync(RAW, { recursive: true });
  const outDir = path.join(OUT, def.name);
  fs.mkdirSync(outDir, { recursive: true });
  const raw0 = path.join(RAW, `${def.name}_raw0.glb`);
  const raw1 = path.join(RAW, `${def.name}_raw1.glb`);
  writeProp(raw0, def.name, [def.build(0)]);
  writeProp(raw1, def.name, [def.build(1)]);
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

const want = process.argv.slice(2);
for (const def of DEFS) {
  if (want.length && !want.includes(def.name)) continue;
  buildAsset(def);
}
